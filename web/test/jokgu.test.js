// 족구(src/jokgu.js)의 규칙과 셈(src/jokgurules.js): 공의 바운드 · 네트 · 선 안팎, 한 랠리의 판정, 점수와 서브 차례, 컴퓨터끼리 두는 세트.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../src/jokgurules.js';
import { COURT as C, BALL, Rally } from '../src/jokgurules.js';
import { mulberry32 } from '../src/prng.js';
import { GAME_LIST, NO_RANK } from '../src/games.js';
import { readFileSync } from 'node:fs';

const fly = (b, T = 5, stop = () => false) => { const log = []; J.advance(b, T, C, (k, at) => { log.push([k, at]); return stop(k, log); }); return log; };
const kinds = (log) => log.map((q) => q[0]);

describe('코트', () => {
  test('campus.json 의 족구장과 같은 치수', () => {
    const S = JSON.parse(readFileSync(new URL('../public/data/campus.json', import.meta.url))).statues.jokgu;
    assert.deepEqual(J.courtOf(S), C);
  });
  test('선에 닿으면 안, 벗어나면 밖', () => {
    assert.ok(J.inside(C, C.half + 0.05, 0) && J.inside(C, 0.5, -C.wide - 0.05));
    assert.ok(!J.inside(C, C.half + 0.08, 0) && !J.inside(C, 0.5, C.wide + 0.08));
  });
});

describe('공', () => {
  test('겨냥한 바닥에 떨어짐(lob · drive)', () => {
    for (const [from, to] of [[{ x: -6, y: 1, z: 0.5 }, { x: 5, y: -2 }], [{ x: -1.5, y: 0, z: 1 }, { x: 6, y: 2 }]]) {
      for (const v of [J.lob(from, to, 3), J.drive(from, to, 14, C.net + BALL + 0.1)]) {
        const at = J.landing({ ...from, ...v }, C);
        assert.ok(Math.hypot(at.x - to.x, at.y - to.y) < 0.12, JSON.stringify(at));
      }
    }
  });
  test('튀면 낮아지고, 처음 높이의 절반쯤', () => {
    const b = { x: 2, y: 0, z: 2, vx: 0, vy: 0, vz: 0 };
    let top = 0;
    J.advance(b, 0.64, C);
    for (let i = 0; i < 60; i++) { J.advance(b, 1 / 60, C); top = Math.max(top, b.z); }
    assert.ok(top > 0.9 && top < 1.25, top);
  });
  test('네트: 넘음 · 스침 · 걸림 · 밑으로 · 기둥 밖', () => {
    const at = (z, y = 0) => kinds(fly({ x: -0.02, y, z, vx: 8, vy: 0, vz: 0 }, 0.02))[0];
    assert.equal(at(1.5), 'cross');
    assert.equal(at(1.12), 'tape');
    assert.equal(at(0.8), 'net');
    assert.equal(at(0.2), 'under');
    assert.equal(at(1.5, 4), 'around');
  });
  test('걸린 공은 찬 쪽에 떨어짐', () => {
    const b = { x: -1, y: 0, z: 0.7, vx: 9, vy: 0, vz: 1 };
    const log = fly(b, 2);
    assert.equal(log[0][0], 'net');
    assert.ok(log.find((q) => q[0] === 'bounce')[1].x < 0);
  });
  test('프레임 길이와 상관없이 같은 길', () => {
    const v = { x: -5, y: 1, z: 0.5, vx: 7, vy: -0.6, vz: 6 }, a = { ...v }, b = { ...v };
    for (let i = 0; i < 120; i++) J.advance(a, 1 / 60, C);
    for (let i = 0; i < 48; i++) J.advance(b, 1 / 24, C);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.06);
  });
  test('predict 는 실제 길과 같고 끝나는 바운드에서 멈춤', () => {
    const b = { x: -5, y: 0, z: 0.5, vx: 6, vy: 0, vz: 6 }, s = J.predict(b, C, 2);
    assert.equal(s.at(-1).n, 1);
    const q = { ...b };
    for (let i = 0; i < 60; i++) J.advance(q, 1 / 60, C);
    assert.ok(Math.abs(s[60].x - q.x) < 1e-6 && Math.abs(s[60].z - q.z) < 1e-6);
  });
});

describe('판정', () => {
  const served = () => { const r = new Rally(C, 0, 'a'); r.on('cross'); return r; };
  const IN = { x: 3, y: 0 }, OUT = { x: 8, y: 0 }, MINE = { x: -3, y: 0 };
  test('서브가 네트를 못 넘기거나 밖에 떨어지면 받는 쪽 점수', () => {
    let r = new Rally(C, 0, 'a'); r.on('net'); r.on('bounce', MINE);
    assert.deepEqual([r.over.winner, r.over.why], [1, 'serve']);
    r = served(); r.on('bounce', OUT);
    assert.deepEqual([r.over.winner, r.over.why], [1, 'serve']);
  });
  test('네트를 스치고 넘은 서브는 이어 감', () => {
    const r = new Rally(C, 0, 'a'); r.on('tape'); r.on('bounce', IN);
    assert.equal(r.over, null);
  });
  test('한 번은 튀겨도 되고 두 번 튀면 짐', () => {
    const r = served(); r.on('bounce', IN);
    assert.equal(r.over, null);
    r.on('bounce', OUT);
    assert.deepEqual([r.over.winner, r.over.why], [0, 'twice']);
  });
  test('세 번 안에 넘겨야 하고 사이마다 한 번 튀겨도 됨', () => {
    const r = served();
    for (const id of ['c', 'd', 'c']) { assert.ok(r.may(1, id)); assert.equal(r.on('bounce', IN), null); assert.equal(r.touch(1, id), null); }
    assert.ok(!r.may(1, 'd'));
    assert.equal(r.left(), 1);
    r.on('bounce', IN);
    assert.deepEqual([r.over.winner, r.over.why], [0, 'three']);
  });
  test('세 번째가 네트에 걸리면 네트', () => {
    const r = served(); r.touch(1, 'c'); r.touch(1, 'd'); r.touch(1, 'c'); r.on('net'); r.on('bounce', IN);
    assert.equal(r.over.why, 'net');
  });
  test('네 번째 · 잇달아 두 번 · 받은 공이 밖으로', () => {
    let r = served(); r.touch(1, 'c');
    assert.ok(!r.may(1, 'c'));
    r.touch(1, 'c'); assert.equal(r.over.why, 'double');
    r = served(); r.touch(1, 'c'); r.on('bounce', OUT);
    assert.deepEqual([r.over.winner, r.over.why], [0, 'passout']);
    r = served(); for (const id of ['c', 'd', 'c', 'd']) r.touch(1, id);
    assert.equal(r.over.why, 'three');
  });
  test('아웃은 찬 쪽이 짐, 튀기 전에 받으면 이어 감', () => {
    let r = served(); r.touch(1, 'c'); r.on('cross'); r.on('bounce', { x: -8, y: 0 });
    assert.deepEqual([r.over.winner, r.over.why], [0, 'out']);
    r = served(); r.touch(1, 'c'); r.on('cross');
    assert.equal(r.touch(0, 'a'), null);
    assert.equal(r.over, null);
  });
  test('아직 넘어오지 않은 공은 찰 수 없음, 끝난 뒤의 일은 세지 않음', () => {
    const r = new Rally(C, 0, 'a');
    assert.ok(!r.may(0, 'b') && !r.may(1, 'c'));
    r.on('under'); const o = r.over; r.on('cross'); r.on('bounce', OUT);
    assert.equal(r.over, o);
  });
  test('까닭마다 글이 있음', () => {
    for (const k of ['out', 'twice', 'net', 'under', 'around', 'three', 'double', 'passout', 'serve']) assert.ok(J.WHY[k], k);
  });
});

describe('점수', () => {
  test('11점, 10 : 10 부터 두 점 차, 15점에서 끝', () => {
    assert.equal(J.winnerOf([10, 4]), -1);
    assert.equal(J.winnerOf([11, 9]), 0);
    assert.equal(J.winnerOf([10, 11]), -1);
    assert.equal(J.winnerOf([11, 13]), 1);
    assert.equal(J.winnerOf([15, 14]), 0);
    assert.equal(J.pointFor([10, 8]), 0);
    assert.equal(J.pointFor([10, 10]), -1);
  });
  test('점수를 낸 팀이 서브, 서브권을 되찾으면 다른 사람', () => {
    let s = { team: 0, turn: [0, 0] };
    s = J.nextServe(s, 0); assert.deepEqual(s, { team: 0, turn: [0, 0] });
    s = J.nextServe(s, 1); assert.deepEqual(s, { team: 1, turn: [0, 1] });
    s = J.nextServe(s, 0); assert.deepEqual(s, { team: 0, turn: [1, 1] });
  });
});

describe('차기', () => {
  test('딱 맞게 찬 공은 겨냥 곁에, 어긋날수록 흩어짐', () => {
    const rand = mulberry32(5), from = { x: -2, y: 0.5, z: 0.7 }, shot = { kind: 'over', to: { x: 5, y: -1.5 }, speed: 12 };
    const run = (q) => { let off = 0, bad = 0; for (let i = 0; i < 400; i++) { const at = J.landing({ ...from, ...J.struck(from, shot, q, C, rand) }, C); if (!at || at.x < 0 || !J.inside(C, at.x, at.y)) bad++; else off += Math.hypot(at.x - 5, at.y + 1.5); } return { off: off / (400 - bad), bad: bad / 400 }; };
    const good = run(0), poor = run(0.9);
    assert.ok(good.off < 0.4 && good.bad < 0.01, JSON.stringify(good));
    assert.ok(poor.off > good.off * 2 && poor.bad > 0.15, JSON.stringify(poor));
  });
  test('서브의 겨냥은 네트 너머에서 엔드라인 밖까지 오감', () => {
    const d = Array.from({ length: 50 }, (_, i) => J.serveDepth(i * 0.1, C));
    assert.ok(Math.min(...d) >= J.SERVE.near && Math.max(...d) > C.half && Math.max(...d) <= C.half + J.SERVE.past);
  });
  test('가슴 · 배로는 받지 못함', () => {
    assert.equal(J.partOf(0.5), 'foot');
    assert.equal(J.partOf(1.44), null);
    assert.equal(J.partOf(1.7), 'head');
  });
  test('닿는 높이는 키에 맞춤: 1.60 m 인 사람은 머리도 다리도 낮게', () => {
    assert.equal(J.partOf(2.0), 'head');
    assert.equal(J.partOf(2.0, 1.6), null);
    assert.equal(J.partOf(1.4, 1.6), 'head');
    assert.equal(J.partOf(1.3), 'foot');
    assert.equal(J.partOf(1.3, 1.6), null);
    assert.equal(J.partOf(0.5, 1.6), 'foot');
    // 머리로 받으려 뛰는 높이의 한도가 키에 비례(전에는 1.60 m 가 0.55 m 를 뜀)
    const top = (h) => J.jumpOf(J.HEAD.hi * h / J.TALL, h);
    assert.ok(Math.abs(top(1.6) / 1.6 - top(J.TALL) / J.TALL) < 1e-9 && top(1.6) < 0.36 && top(J.TALL) < 0.4, `${top(1.6)} ${top(J.TALL)}`);
    assert.ok(J.awkward(1.9, J.FOOT.best, 1.6) < Infinity && J.awkward(2.0, J.FOOT.best, 1.6) === Infinity);
  });
  test('늦게 시작한 차기는 발을 들어 올릴 틈이 있는 공을 고름', () => {
    const s = [{ t: 0.07, x: 0, y: 0, z: 1.2 }, { t: 0.3, x: 0, y: 0, z: 0.6 }], p = { x: 0.3, y: 0 };
    assert.equal(J.contactNear(s, p, 0.06, 0.5, J.KICK).t, 0.07);
    assert.equal(J.contactNear(s, p, 0.06, 0.5, J.KICK, J.REACH, 0).t, 0.3);
    assert.equal(J.contactNear(s.slice(0, 1), p, 0.06, 0.5, J.KICK, J.REACH, 0), null);
    assert.ok(J.soonest(1.2) > 0.12 && J.soonest(0.4) === 0.06 && J.soonest(2.1) > J.soonest(1.75));
  });
  test('빈 곳: 두 상대에게서 먼 곳을 고름', () => {
    const to = J.openSpot(0, [{ x: 6, y: 2 }, { x: 5, y: 1 }], { ...J.LEVELS.hard, eye: 1 }, C, mulberry32(1));
    assert.ok(to.x > 0 && to.y < 0 && J.inside(C, to.x, to.y));
  });
});

// 그림 없이 컴퓨터 넷이 한 세트(게임과 같은 규칙 · 판단 · 흩어짐, 선수는 곧게 달리는 점)
export function playSet(levels, rand) {
  const P = [0, 1].map((t) => [0, 1].map((k) => ({ id: `${t}${k}`, team: t, k, L: levels[t], run: levels[t].run, wait: levels[t].wait, ...J.homeSpot(t, k, C) })));
  const score = [0, 0], why = {};
  let serve = { team: rand() < 0.5 ? 0 : 1, turn: [0, 0] }, shots = 0, rallies = 0;
  while (J.winnerOf(score) < 0) {
    assert.ok(++rallies < 60, '세트가 끝나지 않음');
    const T = serve.team, S = P[T][serve.turn[T]];
    for (const t of [0, 1]) for (const p of P[t]) Object.assign(p, J.homeSpot(t, p.k, C));
    Object.assign(S, J.serveSpot(T, S.k, C));
    const r = new Rally(C, T, S.id), from = { x: S.x, y: S.y, z: 0.42 };
    let b = { ...from, ...J.struck(from, { kind: 'serve', to: { x: -J.signOf(T) * 5, y: 0 }, speed: S.L.serve }, J.missOf(S.L, null, rand), C, rand) };
    for (let n = 0; !r.over; n++) {
      assert.ok(n < 400, '랠리가 끝나지 않음');
      // 네트를 넘을 때까지
      while (!r.over && (r.last === r.side ? !r.may(r.side, P[r.side].find((p) => p.id !== r.lastId).id) : false)) J.advance(b, 1 / 60, C, (k, at) => !!r.on(k, at) || k === 'cross' || k === 'tape');
      if (r.over) break;
      const t = r.side, s = J.predict(b, C, r.left()), pick = J.taker(s, P[t], t, C, r, r.touches === 2 ? J.KICK : undefined);
      const m = pick?.m, T0 = m ? m.t : 9;
      let gone = 0;
      while (!r.over && gone < T0 - 1e-6) { J.advance(b, 1 / 60, C, (k, at) => !!r.on(k, at)); gone += 1 / 60; }
      if (r.over) break;
      const p = pick.p, mate = P[t].find((q) => q !== p);
      assert.equal(r.touch(t, p.id), null);
      for (const q of P.flat()) if (q !== p) {
        const h = J.homeSpot(q.team, q.k, C), d = Math.hypot(h.x - q.x, h.y - q.y), go = Math.min(1, q.run * gone / (d || 1));
        q.x += (h.x - q.x) * go; q.y += (h.y - q.y) * go;
      }
      p.x = b.x + J.signOf(t) * 0.4; p.y = b.y;
      const shot = J.choose(t, r.touches, b, mate, P[1 - t], p.L, C, rand);
      b = { x: b.x, y: b.y, z: b.z, ...J.struck(b, shot, J.missOf(p.L, m, rand), C, rand) };
      shots++;
    }
    score[r.over.winner]++;
    why[r.over.why] = (why[r.over.why] || 0) + 1;
    serve = J.nextServe(serve, r.over.winner);
  }
  return { score, why, shots, rallies };
}
describe('컴퓨터끼리 두는 세트', () => {
  const many = (a, b, n = 60) => { const rand = mulberry32(97); let w = 0, shots = 0, rallies = 0; const why = {}; for (let i = 0; i < n; i++) { const s = playSet([a, b], rand); w += s.score[0] > s.score[1]; shots += s.shots; rallies += s.rallies; for (const k in s.why) why[k] = (why[k] || 0) + s.why[k]; } return { win: w / n, per: shots / rallies, why }; };
  test('세트가 늘 끝나고, 랠리가 이어짐', () => {
    const r = many(J.MATE, J.LEVELS.normal);
    assert.ok(r.per > 2.5 && r.per < 30, JSON.stringify(r));
  });
  test('난이도가 높을수록 상대가 더 이김', () => {
    const e = many(J.MATE, J.LEVELS.easy).win, n = many(J.MATE, J.LEVELS.normal).win, h = many(J.MATE, J.LEVELS.hard).win;
    assert.ok(e > n && n > h && e > 0.65 && h < 0.4, `${e} ${n} ${h}`);
  });
});

test('게임 목록에 족구가 있고 순위는 없음', () => {
  const g = GAME_LIST.find(([k]) => k === 'jokgu');
  assert.ok(g && g[1] === '족구' && g[2].includes('대강당') && g[3]);
  assert.ok(NO_RANK.includes('jokgu'));
});
