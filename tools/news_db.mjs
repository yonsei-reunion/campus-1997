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

const ROOT = new URL('../', import.meta.url).pathname;
const API = 'https://www.dolthub.com/api/v1alpha1/benelog/yonsei-1997';
const NEWS = ROOT + 'web/public/assets/news/';
const ORDER = ['사람', '건물', '땅 · 정원', '백양로', '시설', '추억 카드', '화면 · 조작', '걷기 · 충돌', '성능', '자료'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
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
const lit = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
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

// ------------------------------------------------------------------ the file's shape
// keys back in the file's order (DoltHub's JSON comes back with its keys sorted)
const item = (it) => (typeof it === 'string' ? it : { text: it.text ?? '', items: (it.items || []).map(item) });
const tidy = (e) => ({
  ...(e._base !== undefined ? { _base: e._base } : {}),
  date: e.date,
  summary: [].concat(e.summary || []),
  groups: (e.groups || []).map((g) => ({
    category: g.category, items: (g.items || []).map(item),
    ...(g.images?.length ? { images: g.images.map((im) => ({ src: im.src, alt: im.alt ?? '' })) } : {}),
  })),
});
// two-space JSON, the summary and each picture on one line (as the old releases.json was written)
function show(e) {
  const keep = [];
  const mark = (v) => `@@keep${keep.push(v) - 1}@@`;
  const t = tidy(e);
  t.summary = mark(t.summary);
  for (const g of t.groups) if (g.images) g.images = g.images.map(mark);
  return JSON.stringify(t, null, 2).replace(/"@@keep(\d+)@@"/g, (_, i) => {
    const v = keep[+i];
    return Array.isArray(v) ? JSON.stringify(v).replace(/","/g, '", "') : `{ "src": ${JSON.stringify(v.src)}, "alt": ${JSON.stringify(v.alt)} }`;
  }) + '\n';
}
const nextPicture = () => {
  const nums = readdirSync(NEWS).map((f) => +(f.match(/^(\d+)_/)?.[1] ?? 0));
  return Math.max(0, ...nums) + 1;
};

// ------------------------------------------------------------------ rules (CLAUDE.md 「새 소식」)
function check(e) {
  const bad = [], note = [];
  const d = e.date || '?';
  if (!DATE.test(e.date || '')) bad.push(`날짜가 YYYY-MM-DD 가 아님: ${e.date}`);
  for (const k of Object.keys(e)) if (!['_base', 'date', 'summary', 'groups'].includes(k)) bad.push(`모르는 키 ${k}${k === 'title' ? ' (title 은 쓰지 않음)' : ''}`);
  const s = e.summary;
  if (!Array.isArray(s) || !s.length) bad.push('summary 가 목록이 아님');
  else {
    const n = s.reduce((a, x) => a + [...String(x)].length, 0);
    console.log(`${d} 요약 ${s.length}항목 ${n}자: ${s.join(' / ')}`);
    if (n > 100) bad.push(`요약 ${n}자 (100자 안쪽으로)`);
    if (s.length < 2 || s.length > 5) note.push(`요약 항목 ${s.length}개 (두세 개, 많아야 다섯)`);
  }
  const groups = Array.isArray(e.groups) ? e.groups : (bad.push('groups 가 목록이 아님'), []);
  const cats = groups.map((g) => g.category);
  for (const c of cats) if (!ORDER.includes(c)) bad.push(`없는 카테고리 「${c}」`);
  const known = cats.filter((c) => ORDER.includes(c));
  if (new Set(known).size !== known.length) bad.push('같은 카테고리가 두 번');
  if (known.join() !== [...known].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).join()) bad.push(`카테고리 순서 ${known.join(' → ')}`);
  const items = (tag, list, depth = 1) => {
    if (depth > 3) bad.push(`${tag}: 하위 목록이 세 단계를 넘음`);
    for (const it of list || []) {
      const text = typeof it === 'string' ? it : String(it.text ?? '');
      if (typeof it !== 'string') {
        if (Object.keys(it).some((k) => k !== 'text' && k !== 'items') || !it.items?.length) bad.push(`${tag}: 묶는 항목은 text 와 items 만: ${text.slice(0, 30)}`);
        items(tag, it.items, depth + 1);
      }
      if (/(다|요)\.?$/.test(text.trim()) || text.trim().endsWith('.')) note.push(`${tag}: 명사형으로 끝나지 않음: …${text.trim().slice(-24)}`);
      if ((text.match(/,/g) || []).length > 3) note.push(`${tag}: 쉼표 ${(text.match(/,/g) || []).length}개 (하위 목록으로 나눌지): ${text.slice(0, 30)}…`);
      if (/#\d/.test(text)) note.push(`${tag}: 이슈 번호: ${text.slice(0, 40)}…`);
    }
  };
  for (const g of groups) {
    const tag = `「${g.category}」`;
    for (const k of Object.keys(g)) if (!['category', 'items', 'images'].includes(k)) bad.push(`${tag}: 모르는 키 ${k}`);
    if (!g.items?.length) bad.push(`${tag}: 항목이 없음`);
    items(tag, g.items);
    for (const im of g.images || []) {
      const src = String(im.src || '');
      if (!src.startsWith('assets/news/')) bad.push(`${tag}: 그림이 assets/news/ 밖: ${src}`);
      else if (!existsSync(ROOT + 'web/public/' + src)) bad.push(`${tag}: 그림 파일 없음: ${src}`);
      if (!String(im.alt || '').trim()) bad.push(`${tag}: 캡션(alt) 없음: ${src}`);
    }
  }
  for (const b of bad) console.log('틀림:', b);
  for (const n of note) console.log('볼 것:', n);
  return bad.length === 0;
}
const load = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (err) { console.error(`틀림: ${f} 를 json 으로 읽지 못함: ${err.message}`); process.exit(1); } };

// ------------------------------------------------------------------ commands
const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const PART = 30_000;           // (base64 bytes of groups per statement)
const parts = (groups) => {
  const out = [[]];
  let size = 0;
  for (const g of groups) {
    const n = Buffer.byteLength(JSON.stringify(g)) * 4 / 3;
    if (size + n > PART && out.at(-1).length) { out.push([]); size = 0; }
    out.at(-1).push(g);
    size += n;
  }
  return out;
};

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
  process.exit(check(e) ? 0 : 1);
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
