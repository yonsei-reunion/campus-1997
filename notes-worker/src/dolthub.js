// DoltHub 의 읽기 · 쓰기(쪽지 index.js 와 순위 rank.js 가 함께 씀). DB 는 vars DOLT_DB(owner/name), 쓰기 토큰은 secret
// DOLT_TOKEN. SQL 의 글 값은 web/src/dolt.js 의 sqlString 으로 싼다.
export { sqlString } from '../../web/src/dolt.js';
import { rowsOk } from '../../web/src/dolt.js';

const API = 'https://www.dolthub.com/api/v1alpha1';
const WRITE_WAIT = 20_000;

async function doltJSON(url, init) {
  const res = await fetch(url, init);
  const text = await res.text();
  if (!res.ok) throw new Error(`DoltHub ${res.status}: ${text.slice(0, 160)}`);
  try { return JSON.parse(text); } catch { throw new Error(`DoltHub: ${text.slice(0, 160)}`); }
}

// SQL 한 문장 → 줄들(공개 DB 라 토큰 없이)
export async function read(env, q) {
  const r = await doltJSON(`${API}/${env.DOLT_DB}/main?q=${encodeURIComponent(q)}`);
  if (!rowsOk(r)) throw new Error(r.query_execution_message || 'DoltHub 읽기');
  return r.rows || [];
}

// 한 문장 쓰기: 작업을 걸고, 끝날 때까지 묻는다(보통 1.5 ~ 2초)
export async function write(env, stmt) {
  const base = `${API}/${env.DOLT_DB}`, auth = { authorization: `token ${env.DOLT_TOKEN}` };
  const start = await doltJSON(`${base}/write/main/main?q=${encodeURIComponent(stmt)}`, { method: 'POST', headers: auth });
  if (!start.operation_name) throw new Error(start.query_execution_message || 'no operation');
  const until = Date.now() + WRITE_WAIT;
  for (let wait = 400; Date.now() < until; wait = Math.min(wait * 1.4, 1500)) {
    await new Promise((ok) => setTimeout(ok, wait));
    const r = await doltJSON(`${base}/write?operationName=${encodeURIComponent(start.operation_name)}`, { headers: auth });
    if (r.done) {
      const d = r.res_details || {};
      if (d.query_execution_status && d.query_execution_status !== 'Success') throw new Error(d.query_execution_message || d.query_execution_status);
      return;
    }
  }
  throw new Error(`DoltHub 작업이 ${WRITE_WAIT / 1000}초 안에 끝나지 않았어요`);
}
