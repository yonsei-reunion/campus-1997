// 새 소식(web/public/data/releases.json)을 DoltHub benelog/yonsei-1997 의 표 releases 에 옮긴다.
// 첫 페이지(web/index.html 「새 소식」 탭)와 news.html 이 이 표를 읽는다(web/src/releases.js, 안 되면 releases.json).
//
//   node tools/releases_dolt.mjs           바뀐 날짜만 다시 쓰고, json 에 없는 날짜는 지움
//   node tools/releases_dolt.mjs --all     모든 날짜를 다시 씀
//   node tools/releases_dolt.mjs --dry     무엇을 쓸지만 보여 줌
//
// 토큰: 환경 변수 DOLT_TOKEN, 없으면 notes-worker/.dev.vars 의 DOLT_TOKEN. push 하면 Actions(releases.yml)가 돌린다.
// 표의 한 줄 = releases.json 의 한 날짜: date, summary · categories · content(그날의 groups) JSON, 첫 캡처(cover),
// sha(그 날짜 항목의 해시: 바뀐 날짜만 다시 쓰려고). 쓰기는 DoltHub 의 쓰기 API 에 SQL 을 본문으로 보낸다
// (주소에 실으면 16 KB 를 넘는 날짜가 431 로 막힘).
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const ROOT = new URL('../', import.meta.url).pathname;
const DB = 'benelog/yonsei-1997';
const API = `https://www.dolthub.com/api/v1alpha1/${DB}`;
const args = new Set(process.argv.slice(2));

function token() {
  if (process.env.DOLT_TOKEN) return process.env.DOLT_TOKEN.trim();
  const f = ROOT + 'notes-worker/.dev.vars';
  const m = existsSync(f) && readFileSync(f, 'utf8').match(/^DOLT_TOKEN\s*=\s*['"]?([^'"\n]+)/m);
  return m ? m[1].trim() : '';
}

const lit = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
// a value with letters past ASCII, as base64: the write API makes the commit's description of the statement cut to a
// length, and a cut through a Korean letter fails the commit (Incorrect string value … for column 'description')
const val = (s) => (/^[\x20-\x7e]*$/.test(String(s)) ? lit(s) : `CONVERT(FROM_BASE64('${Buffer.from(String(s), 'utf8').toString('base64')}') USING utf8mb4)`);

async function read(q) {
  const r = await fetch(`${API}/main?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
  const j = await r.json();
  if (j.query_execution_status !== 'Success') throw new Error(j.query_execution_message || `DoltHub ${r.status}`);
  return j.rows || [];
}

async function write(tok, stmt) {
  const auth = { authorization: `token ${tok}`, 'content-type': 'application/json' };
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

const CREATE = `CREATE TABLE IF NOT EXISTS releases (
  date varchar(10) NOT NULL PRIMARY KEY,
  summary json NOT NULL,
  categories json NOT NULL,
  cover varchar(200) NOT NULL DEFAULT '',
  cover_alt varchar(400) NOT NULL DEFAULT '',
  content json NOT NULL,
  sha char(12) NOT NULL,
  updated_at datetime NOT NULL
)`;

const notes = JSON.parse(readFileSync(ROOT + 'web/public/data/releases.json', 'utf8'));
const rowOf = (n) => {
  const groups = n.groups || [];
  const img = groups.flatMap((g) => g.images || [])[0];
  const body = JSON.stringify({ summary: [].concat(n.summary || []), groups });
  return {
    date: n.date,
    summary: JSON.stringify([].concat(n.summary || [])),
    categories: JSON.stringify(groups.map((g) => g.category)),
    cover: img?.src || '', cover_alt: img?.alt || '',
    content: JSON.stringify(groups),
    sha: createHash('sha1').update(body).digest('hex').slice(0, 12),
  };
};

const tok = token();
if (!tok && !args.has('--dry')) { console.error('DOLT_TOKEN 이 없음 (환경 변수나 notes-worker/.dev.vars)'); process.exit(args.has('--soft') ? 0 : 1); }

let have = new Map();
try { have = new Map((await read('SELECT date, sha FROM releases')).map((r) => [String(r.date), String(r.sha)])); }
catch (e) {
  if (!/not found|doesn't exist|no such table/i.test(String(e.message))) throw e;
  console.log('표 releases 를 만듦');
  if (!args.has('--dry')) await write(tok, CREATE);
}

const rows = notes.map(rowOf);
const todo = rows.filter((r) => args.has('--all') || have.get(r.date) !== r.sha);
const gone = [...have.keys()].filter((d) => !rows.some((r) => r.date === d));
console.log(`날짜 ${rows.length}개 · 쓸 것 ${todo.length} · 지울 것 ${gone.length}`);
if (args.has('--dry')) { for (const r of todo) console.log('  쓸 것', r.date, r.sha); for (const d of gone) console.log('  지울 것', d); process.exit(0); }

const at = new Date().toISOString().slice(0, 19).replace('T', ' ');
// a statement past about 64 KB is reset by DoltHub's proxy: a big date's groups go in parts, the first with the row,
// the rest appended (JSON_MERGE_PRESERVE of two arrays: one array of both)
const PART = 30_000;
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
for (const r of todo) {
  const [first, ...rest] = parts(JSON.parse(r.content));
  // (the sha last: a row cut short by a failure has none, and the next run writes it again)
  await write(tok, 'REPLACE INTO releases (date, summary, categories, cover, cover_alt, content, sha, updated_at) VALUES ('
    + [r.date, r.summary, r.categories, r.cover, r.cover_alt, JSON.stringify(first), rest.length ? '' : r.sha, at].map(val).join(', ') + ')');
  for (const [i, p] of rest.entries()) {
    await write(tok, `UPDATE releases SET content = JSON_MERGE_PRESERVE(content, ${val(JSON.stringify(p))})`
      + (i === rest.length - 1 ? `, sha = ${lit(r.sha)}` : '') + ` WHERE date = ${lit(r.date)}`);
  }
  console.log('  썼음', r.date, rest.length ? `(${rest.length + 1}번에 나눠)` : '');
}
if (gone.length) {
  await write(tok, `DELETE FROM releases WHERE date IN (${gone.map(lit).join(', ')})`);
  console.log('  지웠음', gone.join(', '));
}
