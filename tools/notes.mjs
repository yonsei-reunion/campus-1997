// 게임의 쪽지(web/src/memos.js: 공개 DoltHub DB benelog/yonsei-1997 의 표 notes)를 읽고, 붙은 자리를 찍고,
// 고친 뒤 그 곁에 답글 쪽지를 단다. 순서는 /game-notes 스킬(.claude/skills/game-notes/SKILL.md).
//
//   node tools/notes.mjs list [--limit 15] [--since 2026-12-01] [--all] [--json]
//        최근 쪽지. 운영자(이름 「아키텍트」)의 쪽지는 빼고(--all 이면 넣음), 곁(4 m 안)에 그 뒤 단 답글이 있으면 표시
//   node tools/notes.mjs show <id>                   한 장의 모든 칸, 걷는 사람이 섰던 자리, 곁의 쪽지
//   node tools/notes.mjs shoot <id…> --port N [--out <폴더>] [--tag before] [--season summer]
//        쪽지마다 둘을 찍음: <id>_walk(붙인 사람이 섰던 자리에서 쪽지를 봄) · <id>_bird(쪽지 뒤 위에서 내려다봄)
//        계절은 쪽지를 붙일 때의 계절(없으면 여름). 떠 있는 vite 가 필요(tools/vite.sh start)
//   node tools/notes.mjs reply <id> "<글>" [--dry] [--own]  그 쪽지 곁(옆 0.9 m)에 「아키텍트」 분홍 말뚝 쪽지를 붙임
//        「아키텍트」 이름의 쪽지에는 달지 않음(답글에 다시 다는 실수). 운영자가 지적으로 붙인 쪽지면 --own
//   node tools/notes.mjs delete <id>                 잘못 단 답글을 뗌(「아키텍트」 쪽지만)
//
// 자리: x 동쪽, y 북쪽(캠퍼스 m), z 해발(쪽지 종이의 위 끝), yaw 는 쪽지가 보는 쪽 (sin yaw, cos yaw).
// 말뚝 쪽지는 걷는 사람 1.2 m 앞에 서고 종이가 그 사람을 본다. 벽 쪽지는 벽의 바깥 방향을 본다. 그래서 둘 다
// 「쪽지 + d·(sin yaw, cos yaw)」에 서서 player.teleport(x, y, π − yaw) 하면 쪽지를 마주 본다.
// 말뚝의 높이는 게임이 지금 땅에 맞춰 다시 앉히므로(3 m 안), 답글의 z 는 원래 쪽지에서 어림한다.
// 읽기는 DoltHub 에서 바로(토큰 없음), 쓰기 · 떼기는 쪽지 Worker(notes-worker/, memos.js 의 WRITE)로 한다.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const DB = 'https://www.dolthub.com/api/v1alpha1/benelog/yonsei-1997/main';
const WRITE = /WRITE = .*?'(https:[^']+)'/.exec(fs.readFileSync(path.join(root, 'web/src/memos.js'), 'utf8'))[1];
const ORIGIN = 'https://yonsei-1997.benelog.net';
const UA = 'Mozilla/5.0 (y97 tools/notes.mjs)';        // (Cloudflare 가 node 의 기본 UA 를 막음: 1010)
const OWNER = '아키텍트', OWNER_COLOR = 'pink';
const MAX_TEXT = 100;
const STAKE = 1.3;                                      // m: 말뚝 쪽지 종이의 위 끝이 땅 위로 (memos.js STAKE)

const argv = process.argv.slice(2);
const cmd = argv[0];
const flag = (k) => argv.includes('--' + k);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const positional = () => {
  const out = [];
  for (let i = 1; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { if (!['all', 'json', 'dry', 'own'].includes(argv[i].slice(2))) i++; continue; }
    out.push(argv[i]);
  }
  return out;
};

const lit = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
async function sql(q) {
  const r = await fetch(`${DB}?q=${encodeURIComponent(q)}`, { headers: { 'user-agent': UA } });
  const d = await r.json();
  if (d.query_execution_status !== 'Success') throw new Error(`DoltHub: ${d.query_execution_status} ${d.query_execution_message ?? ''}`);
  return (d.rows ?? []).map((r) => ({ ...r, x: +r.x, y: +r.y, z: +r.z, yaw: +r.yaw }));
}
const one = async (id) => {
  if (!/^[0-9a-z-]+$/i.test(id)) throw new Error(`id 가 이상함: ${id}`);
  const [r] = await sql(`SELECT * FROM notes WHERE id = ${lit(id)}`);
  if (!r) throw new Error(`쪽지 ${id} 가 없음`);
  return r;
};

// DoltHub 의 created_at 은 UTC: 한국 시각을 곁에 적는다
const kst = (t) => new Date(t.replace(' ', 'T') + 'Z').toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(0, 16);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// 걷는 사람이 쪽지를 마주 보며 서는 자리(쪽지에서 d m 앞)와 teleport 의 yaw
const standAt = (n, d) => ({ x: n.x + d * Math.sin(n.yaw), y: n.y + d * Math.cos(n.yaw), yaw: Math.PI - n.yaw });
const oneLine = (s) => s.replace(/\s*\n\s*/g, ' / ');

async function list() {
  const limit = +arg('limit', 15), since = arg('since');
  const where = [since ? `created_at >= ${lit(since)}` : '', flag('all') ? '' : `name <> ${lit(OWNER)}`].filter(Boolean);
  const rows = await sql(`SELECT * FROM notes ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT ${limit}`);
  const owner = await sql(`SELECT * FROM notes WHERE name = ${lit(OWNER)} ORDER BY created_at DESC LIMIT 200`);
  for (const r of rows) {
    r.replies = r.name === OWNER ? [] : owner.filter((o) => o.created_at > r.created_at && dist(o, r) < 4).map((o) => o.id);
  }
  if (flag('json')) { console.log(JSON.stringify(rows, null, 1)); return; }
  for (const r of rows) {
    const who = r.name || '(이름 없음)';
    const rep = r.replies.length ? `  [답글 ${r.replies.join(', ')}]` : '';
    console.log(`${r.id}  ${kst(r.created_at)} KST  ${r.kind}  ${r.season || '-'}  ${r.place || '-'}  (${r.x.toFixed(1)}, ${r.y.toFixed(1)}, ${r.z.toFixed(1)})  ${who}${rep}`);
    console.log(`    ${oneLine(r.text)}`);
  }
}

async function show() {
  const n = await one(positional()[0]);
  const near = (await sql(`SELECT * FROM notes WHERE x BETWEEN ${n.x - 15} AND ${n.x + 15} AND y BETWEEN ${n.y - 15} AND ${n.y + 15} AND id <> ${lit(n.id)} ORDER BY created_at`));
  const w = standAt(n, n.kind === 'stake' ? 1.2 : 1.0);
  console.log(JSON.stringify({ ...n, created_kst: kst(n.created_at) }, null, 1));
  console.log(`붙인 사람이 선 자리: (${w.x.toFixed(2)}, ${w.y.toFixed(2)}), 쪽지를 보는 yaw ${w.yaw.toFixed(4)}` +
    (n.kind === 'stake' ? `, 땅 높이 어림 해발 ${(n.z - STAKE).toFixed(2)} m` : ''));
  console.log(`  node tools/look.mjs --port <포트> --walk ${w.x.toFixed(2)},${w.y.toFixed(2)},${w.yaw.toFixed(4)} --season ${n.season || 'summer'} --out <파일>`);
  if (near.length) {
    console.log('15 m 안의 다른 쪽지:');
    for (const o of near) console.log(`  ${o.id}  ${kst(o.created_at)}  ${dist(o, n).toFixed(1)} m  ${o.name || '(이름 없음)'}: ${oneLine(o.text).slice(0, 60)}`);
  }
}

async function shoot() {
  const ids = positional();
  if (!ids.length) throw new Error('찍을 쪽지 id 를 주세요');
  const port = arg('port', process.env.Y97_PORT);
  if (!port) throw new Error('--port 가 필요함 (tools/vite.sh start)');
  const out = path.resolve(arg('out', '.'));
  const tag = arg('tag') ? '_' + arg('tag') : '';
  const notes = [];
  for (const id of ids) notes.push(await one(id));
  const { openGame } = await import('./lib/game.mjs');
  const g = await openGame({ port, query: arg('query', ''), size: [1280, 800] });
  try {
    let season = null;
    for (const n of notes) {
      const s = arg('season', n.season || 'summer');
      if (s !== season) { await g.season(s); season = s; }
      const w = standAt(n, 1.8);
      await g.walk({ x: w.x, y: w.y, yaw: w.yaw, dist: 4.5, lift: 0.2 }, 0);
      await g.ui(true);
      await g.wait(5000);
      const f1 = path.join(out, `${n.id}_walk${tag}.png`);
      await g.shot(f1);
      const b = standAt(n, 14);
      await g.bird({ x: b.x, y: b.y, dh: 9, tx: n.x, ty: n.y, tdh: 0, fov: 50 }, 0);
      await g.ui(false);
      await g.wait(5000);
      const f2 = path.join(out, `${n.id}_bird${tag}.png`);
      await g.shot(f2);
      console.log(`${n.id}  ${n.place || '-'}: ${oneLine(n.text).slice(0, 50)}\n  ${f1}\n  ${f2}`);
    }
    const errs = g.shownErrors();
    if (errs.length) console.log('console errors:\n' + errs.slice(0, 10).join('\n'));
  } finally {
    await g.close();
  }
}

async function post(method, url, body) {
  const r = await fetch(url, {
    method, headers: { 'content-type': 'application/json', origin: ORIGIN, 'user-agent': UA },
    body: body ? JSON.stringify(body) : undefined,
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`쪽지 Worker ${r.status}: ${t.slice(0, 200)}`);
  return JSON.parse(t);
}

async function reply() {
  const [id, text] = positional();
  if (!id || !text) throw new Error('reply <id> "<글>"');
  const clean = text.trim();
  if ([...clean].length > MAX_TEXT) throw new Error(`글이 ${[...clean].length}자: 쪽지는 ${MAX_TEXT}자까지`);
  const n = await one(id);
  if (n.name === OWNER && !flag('own')) throw new Error(`${id} 는 「${OWNER}」 쪽지: 답글은 사용자 쪽지에 단다(운영자가 지적으로 붙인 쪽지면 --own)`);
  // 쪽지 곁 0.9 m(보는 쪽에서 오른쪽)에 같은 쪽을 보는 말뚝. 벽 쪽지면 벽에서 1 m 떨어져 선다
  const f = [Math.sin(n.yaw), Math.cos(n.yaw)], side = [f[1], -f[0]];
  const out = n.kind === 'stake' ? 0 : 1.0;
  const x = n.x + side[0] * 0.9 + f[0] * out, y = n.y + side[1] * 0.9 + f[1] * out;
  const ground = n.kind === 'stake' ? n.z - STAKE : n.z - 1.5;        // (벽 쪽지는 눈높이쯤에 붙음)
  const body = { text: clean, name: OWNER, color: OWNER_COLOR, x: +x.toFixed(3), y: +y.toFixed(3), z: +(ground + STAKE).toFixed(3),
    yaw: +n.yaw.toFixed(4), kind: 'stake', place: n.place || '', season: n.season || '' };
  console.log(JSON.stringify(body, null, 1));
  if (flag('dry')) { console.log('(--dry: 붙이지 않음)'); return; }
  const r = await post('POST', WRITE, body);
  console.log(`붙임: ${r.id} (${r.created_at})`);
}

async function del() {
  const id = positional()[0];
  const n = await one(id);
  if (n.name !== OWNER) throw new Error(`${id} 는 「${n.name || '이름 없음'}」의 쪽지: 이 도구는 「${OWNER}」 쪽지만 뗀다`);
  await post('DELETE', `${WRITE.replace(/\/$/, '')}/${id}`);
  console.log(`뗌: ${id} (${oneLine(n.text).slice(0, 40)})`);
}

const cmds = { list, show, shoot, reply, delete: del };
if (!cmds[cmd]) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(0, 18).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(2);
}
try { await cmds[cmd](); } catch (e) { console.error(e.message); process.exit(1); }
