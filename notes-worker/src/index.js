// 캠퍼스 쪽지 (web/src/memos.js)의 쓰기 다리. DoltHub 는 브라우저가 토큰을 붙인 요청을 CORS 로 막아서
// (preflight 가 GET 만 허용하고 authorization 헤더를 받지 않음), 쓰기만 이 Worker 가 대신 한다. 읽기는 브라우저가
// DoltHub 에서 바로 한다(공개 DB, 토큰 없이).
//
// 받는 것은 둘뿐이다. SQL 은 여기서 만든다(아무 SQL 이나 넘기지 않음).
//   POST   /         { text, name, color, x, y, z, yaw, kind, place, season } → { id, created_at }
//                    (season: 붙일 때 게임의 계절, 없거나 모르는 값이면 '')
//   DELETE /<id>                                                     → { ok: true }
// 미니 게임 전체 순위(/rank/start · beat · submit)는 rank.js, 메타모아 접속자 수(cron)는 live.js.
// 토큰은 secret DOLT_TOKEN(wrangler secret put DOLT_TOKEN), DB 는 vars DOLT_DB(owner/name).
// 순위의 키는 secret RANK_KEY(P-256 개인 키 JWK: node keygen.mjs 가 만듦).
import * as Rank from './rank.js';
import * as Live from './live.js';
import { write, sqlString as lit } from './dolthub.js';
import { noteRow, insertNote } from './notes.js';

const ORIGINS = [
  /^https:\/\/yonsei-1997\.benelog\.net$/,
  /^https:\/\/yonsei-reunion\.github\.io$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];
// 한 isolate 안에서만 세는 느슨한 제한: 한 IP 가 1분에 쓰기 8번(순위: 판 열기 20번, 박동 40번, 올리기 6번)
const RATE = 8, WINDOW = 60_000;
const RATES = { note: RATE, start: 20, beat: 40, submit: 6 };
const hits = new Map();

function cors(origin) {
  const ok = origin && ORIGINS.some((r) => r.test(origin));
  return ok ? {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, DELETE, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    vary: 'origin',
  } : { vary: 'origin' };
}

const json = (body, status, head) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...head } });

function limited(ip, what = 'note') {
  const key = `${what}|${ip}`, now = Date.now(), list = (hits.get(key) || []).filter((t) => now - t < WINDOW);
  if (list.length >= RATES[what]) { hits.set(key, list); return true; }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return false;
}

async function add(env, body) {
  const row = noteRow(body);
  if (row.error) return [400, row];
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  const at = new Date().toISOString().slice(0, 19).replace('T', ' ');
  await write(env, insertNote(id, row, at));
  return [200, { id, created_at: at }];
}

export default {
  async fetch(req, env, ctx) {
    const head = cors(req.headers.get('origin'));
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    const path = new URL(req.url).pathname.replace(/\/+$/, '');
    try {
      const rm = path.match(/^\/rank\/(start|beat|submit)$/);
      if (req.method === 'POST' && rm) {
        if (limited(req.headers.get('cf-connecting-ip') || '?', rm[1])) return json({ error: '잠시 뒤에 다시 해 주세요' }, 429, head);
        let body;
        try { body = await req.json(); } catch { return json({ error: '읽을 수 없는 요청이에요' }, 400, head); }
        const [status, out] = await Rank[rm[1]]({ ...env, write: (stmt) => write(env, stmt) }, body || {}, ctx);
        return json(out, status, head);
      }
      if (req.method === 'POST' && path === '') {
        if (limited(req.headers.get('cf-connecting-ip') || '?')) return json({ error: '잠시 뒤에 다시 붙여 주세요' }, 429, head);
        let body;
        try { body = await req.json(); } catch { return json({ error: '읽을 수 없는 쪽지예요' }, 400, head); }
        const [status, out] = await add(env, body || {});
        return json(out, status, head);
      }
      const m = path.match(/^\/([0-9a-f]{12})$/);
      if (req.method === 'DELETE' && m) {
        if (limited(req.headers.get('cf-connecting-ip') || '?')) return json({ error: '잠시 뒤에 다시 해 주세요' }, 429, head);
        await write(env, `DELETE FROM notes WHERE id = ${lit(m[1])}`);
        return json({ ok: true }, 200, head);
      }
      if (req.method === 'GET' && path === '') return json({ ok: true, db: env.DOLT_DB }, 200, head);
      return json({ error: 'not found' }, 404, head);
    } catch (e) {
      return json({ error: String(e.message || e).slice(0, 200) }, 502, head);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(Live.push(env));
  },
};
