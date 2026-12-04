// Worker 의 순위 경로(notes-worker/src/rank.js) 전체: 판 열쇠 → 박동과 영수증 → 봉투 → 제출. 브라우저 쪽은
// rank.js 의 Run 이 하는 일을 rankwire.js 로 그대로 한다(같은 파일을 읽으므로 형식이 어긋나지 않는지가 여기서 드러남).
// DoltHub 는 가짜 fetch · env.write 로, 시계는 Date.now 를 바꿔 끼워 흉내 낸다.
import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as Rank from '../../notes-worker/src/rank.js';
import { seal, chainStart, chainNext, ticketBody } from '../src/rankwire.js';
import { courseOf } from '../src/courses.js';
import { TOP } from '../src/rankrules.js';
import { Walker } from './helpers/walker.js';

const BOARD = 'race:baekyang';
let env, writes, top, clock;
const realNow = Date.now, realFetch = globalThis.fetch;

before(async () => {
  const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  writes = [];
  env = { RANK_KEY: JSON.stringify(jwk), DOLT_DB: 'test/db', write: async (s) => { writes.push(s); } };
  Date.now = () => clock;
  globalThis.fetch = async () => new Response(JSON.stringify({ query_execution_status: 'Success', rows: top }));
});
after(() => { Date.now = realNow; globalThis.fetch = realFetch; });
beforeEach(() => { writes.length = 0; top = []; clock = 1_800_000_000_000; });

const ctx = { waitUntil: (p) => p };

// a run along the whole course
function raceLog() {
  const c = courseOf('baekyang'), w = new Walker({ x: c.gates[0][0], y: c.gates[0][1] });
  w.ev('go');
  for (let k = 1; k < c.gates.length; k++) w.walkPath([...(c.legs?.[k - 1] || []), c.gates[k]], 5).ev('g', k);
  return w.log;
}

// what the browser does (rank.js Run): open, beat every 8 s of the round's clock while the real clock goes along
// (rate: real seconds per second of the round's clock), the last beat (f 3) at the end
async function play(log, { rate = 1, every = 8 } = {}) {
  const [status, opened] = await Rank.start(env, { board: BOARD });
  assert.equal(status, 200);
  const t0 = clock, beats = [];
  let h = await chainStart(ticketBody(opened.ticket).sid), sent = 0, k = 0;
  const end = log[log.length - 1][0];
  const beatAt = async (g, f) => {
    const n = log.filter((e) => e[0] <= g).length;
    h = await chainNext(h, log.slice(sent, n));
    sent = n;
    clock = t0 + g * 1000 * rate;
    const x = { k: ++k, n, g, h, f };
    const [s, r] = await Rank.beat(env, { ticket: opened.ticket, ...x });
    assert.equal(s, 200, r.error);
    beats.push({ ...x, ts: r.ts, r: r.r });
  };
  for (let g = every; g < end; g += every) await beatAt(g, 0);
  await beatAt(end, 3);
  return { opened, beats };
}

const submit = async (opened, payload) => Rank.submit(env, await seal({ ticket: opened.ticket, name: '연세', hero: 'p01', ...payload }, opened.pub), ctx);

describe('순위 서버: 정상 판', () => {
  test('열쇠 → 박동 → 봉한 기록 → 1위로 들어가 DB 에 한 줄', async () => {
    const log = raceLog(), { opened, beats } = await play(log);
    const [status, out] = await submit(opened, { beats, log });
    assert.equal(status, 200, out.error);
    assert.equal(out.rank, 1);
    assert.equal(out.top.length, 1);
    assert.equal(writes.length, 1);
    assert.match(writes[0], /^INSERT INTO scores .*'race:baekyang', '연세'/);
    assert.ok(writes[0].includes(`'${ticketBody(opened.ticket).sid}'`));
  });

  test('30위가 다 찬 순위표에 못 들면 넣지 않고 30위 값을 알려 줌', async () => {
    const log = raceLog(), { opened, beats } = await play(log);
    top = Array.from({ length: TOP }, (_, i) => ({ sid: `s${i}`, sort: i, value: i / 100, created_at: '' }));
    const [status, out] = await submit(opened, { beats, log });
    assert.equal(status, 200);
    assert.equal(out.rank, null);
    assert.equal(out.cut, (TOP - 1) / 100);
    assert.equal(writes.length, 0);
  });

  test('들면 넣고 31위부터 지움', async () => {
    const log = raceLog(), { opened, beats } = await play(log);
    top = Array.from({ length: TOP }, (_, i) => ({ sid: `s${i}`, sort: 1e9 + i, value: 999, created_at: '' }));
    const [status, out] = await submit(opened, { beats, log });
    assert.equal(out.rank, 1, out.error);
    assert.equal(status, 200);
    assert.equal(out.top.length, TOP);
    assert.equal(writes.length, 2);
    assert.match(writes[1], /^DELETE FROM scores WHERE board = 'race:baekyang' AND sid NOT IN/);
  });
});

describe('순위 서버: 거절', () => {
  test('모르는 순위표로는 열쇠를 주지 않음', async () => {
    assert.equal((await Rank.start(env, { board: 'race:moon' }))[0], 400);
  });

  test('박동 뒤에 기록을 고침', async () => {
    const log = raceLog(), { opened, beats } = await play(log);
    const forged = structuredClone(log);
    forged[10][2] += 0.5;
    assert.deepEqual(await submit(opened, { beats, log: forged }), [422, { error: '순위에 올릴 수 없는 판이에요 (기록이 맡긴 것과 달라요)' }]);
  });

  test('판의 시계가 실제 시계보다 빠름(빨리 감기)', async () => {
    const log = raceLog(), { opened, beats } = await play(log, { rate: 0.5 });
    const [status, out] = await submit(opened, { beats, log });
    assert.equal(status, 422);
    assert.match(out.error, /판의 시계가 빨라요/);
  });

  test('판의 시계가 너무 느림(느린 화면으로 시간 벌기)', async () => {
    const log = raceLog(), { opened, beats } = await play(log, { rate: 2.5 });
    const [, out] = await submit(opened, { beats, log });
    assert.match(out.error, /판의 시계가 너무 느려요/);
  });

  test('박동 사이가 12.5 s 를 넘음', async () => {
    const log = raceLog(), { opened, beats } = await play(log, { every: 13 });
    const [, out] = await submit(opened, { beats, log });
    assert.match(out.error, /박동 사이가 길어요/);
  });

  test('영수증을 지어냄', async () => {
    const log = raceLog(), { opened, beats } = await play(log);
    beats[1] = { ...beats[1], r: beats[0].r };
    const [, out] = await submit(opened, { beats, log });
    assert.match(out.error, /영수증이 맞지 않아요/);
  });

  test('끝 박동 없이 냄', async () => {
    const log = raceLog(), { opened, beats } = await play(log);
    const [, out] = await submit(opened, { beats: beats.slice(0, -1), log });
    assert.match(out.error, /끝 박동이 없어요/);
  });

  test('이미 올린 판', async () => {
    const log = raceLog(), { opened, beats } = await play(log);
    top = [{ sid: ticketBody(opened.ticket).sid, sort: 1, value: 1 }];
    assert.equal((await submit(opened, { beats, log }))[0], 409);
  });

  test('이름 · 봉투', async () => {
    const log = raceLog(), { opened, beats } = await play(log);
    assert.equal((await submit(opened, { beats, log, name: '   ' }))[0], 400);
    assert.equal((await submit(opened, { beats, log, name: '가'.repeat(13) }))[0], 400);
    assert.deepEqual(await Rank.submit(env, { e: 'x', iv: 'y', c: 'z' }, ctx), [400, { error: '기록을 열 수 없어요' }]);
  });

  test('3시간 지난 열쇠', async () => {
    const log = raceLog(), { opened, beats } = await play(log);
    clock += 3 * 3600_000 + 1;
    assert.equal((await submit(opened, { beats, log }))[0], 400);
  });

  test('판정에서 걸림(점수는 서버가 다시 셈)', async () => {
    const log = raceLog();
    log.splice(-1, 0, [log.at(-1)[0], 'p', 0, 0]);       // a point far off the course, just before the finish
    const { opened, beats } = await play(log);
    const [status, out] = await submit(opened, { beats, log });
    assert.equal(status, 422);
    assert.match(out.error, /뛰는 것보다 빨라요|코스를 벗어났어요/);
  });
});
