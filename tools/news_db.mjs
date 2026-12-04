// 새 소식은 DoltHub benelog/yonsei-1997 의 표 releases 에만 있다(저장소에 json 사본 없음). 이 도구로 로컬에서 바로 읽고 쓴다.
// 첫 페이지 「새 소식」 탭 · news.html · 게임 안 창(web/src/releases.js), 메타모아 업데이트(tools/metamoa_update.py)가 읽는다.
//
//   node tools/news_db.mjs list [N]                 날짜 · 요약 (기본 10개)
//   node tools/news_db.mjs get <날짜> <파일>         그 날짜를 고칠 파일로 받음(없는 날짜면 빈 틀). 다음 그림 번호도 알려 줌
//   node tools/news_db.mjs check <파일|날짜>         CLAUDE.md 「새 소식」 규칙 점검(날짜면 DB 의 것). 「틀림」이 있으면 종료 코드 1
//   node tools/news_db.mjs put <파일> [--force]      점검하고 그 날짜를 씀. get 한 뒤 누가 그 날짜를 고쳤으면 거절(--force 로 덮음)
//   node tools/news_db.mjs delete <날짜>
//   node tools/news_db.mjs dump <파일>               표 전체를 json 배열로(새 날짜가 앞: 백업 · 주간 영상 · 에이전트에게 건넬 때)
//
// 고칠 파일 = 한 날짜: { "_base": "<get 할 때의 updated_at>", "date", "summary": [...], "groups": [{ category, items, images }] }.
// _base 로 두 세션이 같은 날짜를 동시에 고쳐 한쪽이 지워지는 것을 막는다: put 은 DB 의 updated_at 이 _base 와 같을 때만 쓴다.
// 그림(web/public/assets/news/)은 저장소에 커밋 · push 한다. put 은 그림 파일이 로컬에 있는지만 본다.
//
// 토큰: 환경 변수 DOLT_TOKEN, 없으면 notes-worker/.dev.vars 의 DOLT_TOKEN(Worker 와 같은 값). 읽기는 토큰 없이.
// 표: date(PK) · summary · categories · content(그날의 groups) JSON, 첫 캡처 cover · cover_alt, updated_at(UTC).
// 쓰기는 DoltHub 쓰기 API 에 SQL 을 본문으로(주소에 실으면 16 KB 를 넘을 때 431). 한 문장이 약 64 KB 를 넘으면 DoltHub 앞단이
// 끊어서 큰 날짜는 groups 를 나눠 덧붙인다. 한글이 든 값은 base64 로 보낸다(쓰기의 커밋 설명이 문장을 잘라, 한글 가운데서
// 끊기면 실패함). JSON 칸은 키 순서를 바꿔 돌려주므로 get 이 다시 늘어놓는다. DoltHub 커밋이 곧 고친 이력이다.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { DATE, tidy, show, parts, checkEntry } from './news_rules.mjs';
import { sqlString as lit } from '../web/src/dolt.js';

const ROOT = new URL('../', import.meta.url).pathname;
const API = 'https://www.dolthub.com/api/v1alpha1/benelog/yonsei-1997';
const NEWS = ROOT + 'web/public/assets/news/';
const [cmd, ...rest] = process.argv.slice(2);
const flags = new Set(rest.filter((a) => a.startsWith('--')));
const args = rest.filter((a) => !a.startsWith('--'));

// ------------------------------------------------------------------ DoltHub
function token() {
  if (process.env.DOLT_TOKEN) return process.env.DOLT_TOKEN.trim();
  const f = ROOT + 'notes-worker/.dev.vars';
  const m = existsSync(f) && readFileSync(f, 'utf8').match(/^DOLT_TOKEN\s*=\s*['"]?([^'"\n]+)/m);
  if (!m) throw new Error('DOLT_TOKEN 이 없음 (환경 변수나 notes-worker/.dev.vars)');
  return m[1].trim();
}
const val = (s) => (/^[\x20-\x7e]*$/.test(String(s)) ? lit(s) : `CONVERT(FROM_BASE64('${Buffer.from(String(s), 'utf8').toString('base64')}') USING utf8mb4)`);
const parse = (v, d) => { if (v == null || v === '') return d; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return d; } };

async function read(q) {
  const r = await fetch(`${API}/main?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
  const j = await r.json();
  if (j.query_execution_status !== 'Success') throw new Error(j.query_execution_message || `DoltHub ${r.status}`);
  return j.rows || [];
}
async function write(stmt) {
  const auth = { authorization: `token ${token()}`, 'content-type': 'application/json' };
  const r0 = await fetch(`${API}/write/main/main`, { method: 'POST', headers: auth, body: JSON.stringify({ query: stmt }) });
  const start = await r0.json().catch(() => ({}));
  if (!start.operation_name) throw new Error(start.query_execution_message || `DoltHub ${r0.status}`);
  const until = Date.now() + 60_000;
  for (let wait = 500; Date.now() < until; wait = Math.min(wait * 1.4, 2000)) {
    await new Promise((ok) => setTimeout(ok, wait));
    const r = await fetch(`${API}/write?operationName=${encodeURIComponent(start.operation_name)}`, { headers: auth }).then((x) => x.json());
    if (r.done) {
      const d = r.res_details || {};
      if (d.query_execution_status && d.query_execution_status !== 'Success') throw new Error(d.query_execution_message || d.query_execution_status);
      return;
    }
  }
  throw new Error('DoltHub 작업이 60초 안에 끝나지 않음');
}
async function one(date) {
  const r = (await read(`SELECT date, summary, content, updated_at FROM releases WHERE date = ${lit(date)}`))[0];
  return r ? { date: String(r.date), summary: parse(r.summary, []), groups: parse(r.content, []), updated_at: String(r.updated_at) } : null;
}

const nextPicture = () => {
  const nums = readdirSync(NEWS).map((f) => +(f.match(/^(\d+)_/)?.[1] ?? 0));
  return Math.max(0, ...nums) + 1;
};

// ------------------------------------------------------------------ rules (CLAUDE.md 「새 소식」: news_rules.mjs)
function check(e) {
  const { bad, note, summary } = checkEntry(e, { exists: (src) => existsSync(ROOT + 'web/public/' + src) });
  if (summary) console.log(`${e.date || '?'} 요약 ${summary.items}항목 ${summary.chars}자: ${summary.text}`);
  for (const b of bad) console.log('틀림:', b);
  for (const n of note) console.log('볼 것:', n);
  return bad.length === 0;
}
const load = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (err) { console.error(`틀림: ${f} 를 json 으로 읽지 못함: ${err.message}`); process.exit(1); } };

// ------------------------------------------------------------------ commands
const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const usage = () => { console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 10).join('\n')); process.exit(1); };

if (cmd === 'list') {
  const rows = await read(`SELECT date, summary, updated_at FROM releases ORDER BY date DESC LIMIT ${Math.max(1, +args[0] || 10)}`);
  for (const r of rows) console.log(`${r.date}  ${parse(r.summary, []).join(' / ')}  (고침 ${r.updated_at} UTC)`);
} else if (cmd === 'get') {
  const [date, file] = args;
  if (!DATE.test(date || '') || !file) usage();
  const e = await one(date);
  writeFileSync(file, show(e ? { _base: e.updated_at, ...e } : { _base: '', date, summary: [], groups: [] }));
  console.log(`${e ? '받음' : '새 날짜(빈 틀)'}: ${date} → ${file}`);
  console.log(`다음 그림 번호: ${nextPicture()} (web/public/assets/news/ 의 파일 기준. 다른 세션의 커밋 안 된 그림도 셈)`);
} else if (cmd === 'check') {
  const [what] = args;
  if (!what) usage();
  const e = DATE.test(what) ? await one(what) : load(what);
  if (!e) { console.log(`틀림: ${what} 이 DB 에 없음`); process.exit(1); }
  const { updated_at, ...entry } = e;          // (the DB's own column, not the entry's)
  process.exit(check(entry) ? 0 : 1);
} else if (cmd === 'put') {
  const [file] = args;
  if (!file) usage();
  const e = load(file);
  if (!check(e)) { console.log('규칙에 맞지 않아 쓰지 않음'); process.exit(1); }
  const cur = await one(e.date);
  if (!flags.has('--force')) {
    if (e._base === undefined) { console.log('틀림: _base 가 없음. get 으로 받은 파일에 고쳐 쓴다 (덮으려면 --force)'); process.exit(1); }
    if ((cur?.updated_at ?? '') !== e._base) {
      console.log(`틀림: get 한 뒤 누가 ${e.date} 날짜를 고침 (DB ${cur?.updated_at || '없음'}, 파일 ${e._base || '새 날짜'}). 다시 get 해서 합친 뒤 put (덮으려면 --force)`);
      process.exit(1);
    }
  }
  const t = tidy(e);
  const img = t.groups.flatMap((g) => g.images || [])[0];
  const at = now();
  const [first, ...more] = parts(t.groups);
  await write('REPLACE INTO releases (date, summary, categories, cover, cover_alt, content, updated_at) VALUES ('
    + [t.date, JSON.stringify(t.summary), JSON.stringify(t.groups.map((g) => g.category)), img?.src || '', img?.alt || '', JSON.stringify(first), at].map(val).join(', ') + ')');
  for (const p of more) await write(`UPDATE releases SET content = JSON_MERGE_PRESERVE(content, ${val(JSON.stringify(p))}) WHERE date = ${lit(t.date)}`);
  // (read back: the same entry, keys aside)
  const back = await one(t.date);
  if (JSON.stringify(tidy(back)) !== JSON.stringify(tidy({ ...t, _base: undefined }))) { console.error('틀림: 써 넣은 것을 다시 읽으니 다름'); process.exit(1); }
  writeFileSync(file, show({ ...back, _base: back.updated_at }));       // (the file stays good for the next put)
  console.log(`썼음: ${t.date}${more.length ? ` (${more.length + 1}번에 나눠)` : ''}, updated_at ${back.updated_at}`);
} else if (cmd === 'delete') {
  const [date] = args;
  if (!DATE.test(date || '')) usage();
  await write(`DELETE FROM releases WHERE date = ${lit(date)}`);
  console.log(`지웠음: ${date}`);
} else if (cmd === 'dump') {
  const [file] = args;
  if (!file) usage();
  const rows = await read('SELECT date, summary, content FROM releases ORDER BY date DESC');
  writeFileSync(file, JSON.stringify(rows.map((r) => tidy({ date: String(r.date), summary: parse(r.summary, []), groups: parse(r.content, []) })), null, 2) + '\n');
  console.log(`${rows.length}개 날짜 → ${file}`);
} else usage();
