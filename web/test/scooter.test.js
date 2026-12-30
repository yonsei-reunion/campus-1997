// 스쿠터 태워주기: 자료(scooterrules.js · scooterroutes.js)와 셈
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RIDERS, FRIENDS, COURSES, BARS, RIDE, Line, lineOf, lengthOf, friendsFor, step, drive, Comfort, score, readRecords, addRecord } from '../src/scooterrules.js';
import { GAME_LIST, NO_RANK } from '../src/games.js';

const bikeOf = (id) => RIDERS.find((r) => r.id === id).bike;
// 평지에서 똑바로: secs 초 동안 inp 로 달린 상태
const run = (b, inp, secs, { slope = 0, ground = 'hard', load = 55, v = 0 } = {}) => {
  const st = { v, steer: 0, w: 0 };
  let last = { ax: 0, ay: 0 };
  for (let i = 0; i < secs * 60; i++) last = step(b, st, { gas: 0, brake: 0, steer: 0, ...inp }, { slope, ground }, load, 1 / 60);
  return { ...st, ...last };
};
// 자동 운전으로 구간을 끝까지
function ride(b, line, friend, care) {
  const p = line.at(0), st = { v: 0, steer: 0, w: 0 }, c = new Comfort(b, friend);
  let { x, y } = p, a = Math.atan2(p.dy, p.dx), s = 0, t = 0, off = 0;
  while (t < 300 && !(line.length - s < 4 && st.v < 0.8)) {
    const q = step(b, st, drive(b, line, st, x, y, a, s, care), { slope: 0.02, ground: 'hard' }, friend.mass, 1 / 60);
    a += st.w / 60; x += Math.cos(a) * st.v / 60; y += Math.sin(a) * st.v / 60; t += 1 / 60;
    c.feel(q.ax, q.ay, 1 / 60);
    const n = line.near(x, y, s);
    s = n.s; off = Math.max(off, n.off);
  }
  return { t, off, k: c.k };
}

test('스쿠터: 게임 목록에 있고 전체 순위는 없음', () => {
  assert.equal(GAME_LIST.find(([k]) => k === 'scooter')?.[1], '스쿠터 태워주기');
  assert.ok(NO_RANK.includes('scooter'));
});

test('스쿠터: 운전하는 친구와 타는 친구는 겹치지 않고, 스쿠터는 저마다 다름', () => {
  const ids = [...RIDERS, ...FRIENDS].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const k of ['model', 'vmax', 'pull', 'brake', 'grip', 'turn', 'climb', 'soft']) assert.equal(new Set(RIDERS.map((r) => r.bike[k])).size, RIDERS.length, k);
  for (const { bike } of RIDERS) {
    assert.ok(fs.existsSync(new URL(`../public/assets/models/props/${bike.model}.glb`, import.meta.url)), bike.model);
    for (const [name, f] of BARS) assert.ok(f(bike) > 0 && f(bike) <= 1, `${bike.name} ${name}`);
  }
});

test('스쿠터: 코스는 둘에서 셋, 구간이 이어지고 급히 꺾이지 않음', () => {
  assert.ok(COURSES.length >= 2 && COURSES.length <= 3);
  for (const c of COURSES) {
    assert.ok(lengthOf(c) > 800, c.id);
    let end = null;
    for (const l of c.legs) {
      const line = lineOf(l.key), a = line.at(0);
      if (end) assert.ok(Math.hypot(a.x - end.x, a.y - end.y) < 1, `${c.id}: 구간 사이`);
      end = line.at(line.length);
      for (let s = 2; s < line.length - 2; s++) {
        const p = line.at(s - 2), q = line.at(s + 2);
        assert.ok(p.dx * q.dx + p.dy * q.dy > 0.3, `${c.id} ${l.key} ${s} m`);
      }
    }
  }
});

test('스쿠터: 태우는 차례', () => {
  const both = COURSES.find((c) => c.legs.length === 2);
  for (const f of FRIENDS) {
    const l = friendsFor(both, f.id);
    assert.equal(l[0].id, f.id);
    assert.notEqual(l[1].id, f.id);
  }
});

test('선: 길을 가로질러 건너뛰지 못함', () => {
  const u = new Line([[0, 0], [100, 0], [100, 10], [0, 10]]);
  assert.equal(u.length, 210);
  assert.ok(u.near(20, 9, 20).s < 70);          // (되돌아오는 길이 9 m 옆이어도 가던 길의 자리)
  assert.deepEqual([u.at(105).x, u.at(105).y], [100, 5]);
});

test('움직임: 최고 속도 · 오르막 · 무게 · 포장 밖', () => {
  for (const { bike: b } of RIDERS) {
    const top = run(b, { gas: 1 }, 40).v * 3.6;
    assert.ok(Math.abs(top - b.vmax) < 2, `${b.name} ${top}`);
    assert.ok(run(b, { gas: 1 }, 40, { slope: 0.1 }).v * 3.6 < top - 2);
    assert.ok(run(b, { gas: 1 }, 6, { slope: 0.6 }).v > 0.5, '가파른 비탈에서도 갇히지 않음');
    assert.ok(run(b, { gas: 1 }, 3, { load: 70 }).v < run(b, { gas: 1 }, 3, { load: 50 }).v);
    assert.ok(run(b, { gas: 1 }, 40, { ground: 'grass' }).v < top / 3.6 * 0.5);
    assert.equal(run(b, { brake: 1 }, 1, { v: 3 }).v <= 0, true);
    assert.ok(run(b, { brake: 1 }, 6).v >= -1.5, '뒤로는 걷는 빠르기');
  }
  // 12 % 오르막에서 남는 최고 속도의 몫
  const keep = (id) => run(bikeOf(id), { gas: 1 }, 40, { slope: 0.12 }).v / run(bikeOf(id), { gas: 1 }, 40).v;
  assert.ok(keep('p01') < keep('p09') && keep('p01') < keep('p04'), '50 cc 가 오르막에서 가장 많이 느려짐');
});

test('움직임: 버티는 옆 가속도와 가장 작은 반지름', () => {
  for (const { bike: b } of RIDERS) {
    const fast = run(b, { gas: 1, steer: 1 }, 20);
    assert.ok(Math.abs(fast.ay) <= b.grip + 0.01);
    const st = { v: 1, steer: 1, w: 0 };
    step(b, st, { gas: 0.3, brake: 0, steer: 1 }, { slope: 0, ground: 'hard' }, 55, 1 / 60);
    assert.ok(Math.abs(st.v / st.w - b.turn) < 0.3);
  }
});

test('승차감: 얌전히 가면 그대로, 부딪히거나 턱을 넘으면 깎임', () => {
  const [, blue, mint] = RIDERS.map((r) => r.bike), [brave, , sick] = FRIENDS;
  const a = new Comfort(blue, brave), b = new Comfort(blue, sick), c = new Comfort(mint, sick);
  for (const x of [a, b, c]) x.feel(-RIDE.ax + 0.1, RIDE.ay - 0.1, 1);
  assert.equal(a.k, 100);
  assert.ok(a.hit(5) < b.hit(5), '멀미하는 친구가 더 놀람');
  assert.ok(b.kerb(0.15, 8) > c.kerb(0.15, 8), '딱딱한 스쿠터가 더 튐');
  for (let i = 0; i < 40; i++) b.hit(9);
  assert.equal(b.k, 0);
});

test('학점: 기준 시간 안에 얌전히 가면 A+, 늦거나 놀라게 하면 내려감', () => {
  const [c] = COURSES;
  assert.equal(score(c, c.par - 5, 100).grade, 'A+');
  assert.ok(score(c, c.par * 1.3, 100).points < 85);
  assert.ok(score(c, c.par, 40).points < 80);
  assert.equal(score(c, c.par * 4, 0).grade, 'F');
});

test('세 스쿠터 모두 어느 코스든 자동 운전으로 차로를 지키며 A 를 받을 수 있음', () => {
  for (const c of COURSES) for (const { bike } of RIDERS) {
    let t = 0, k = 0;
    for (const l of c.legs) { const r = ride(bike, lineOf(l.key), FRIENDS[1], 0.7); assert.ok(r.off < 1.2, `${c.id} ${bike.name} ${r.off}`); t += r.t; k += r.k / c.legs.length; }
    assert.ok(score(c, t, k).points >= 90, `${c.id} ${bike.name} ${t.toFixed(0)} s ${k.toFixed(0)}`);
  }
});

test('기록: 점수 순, 망가진 값은 버림', () => {
  assert.deepEqual(readRecords('엉망').sangdae, []);
  assert.deepEqual(readRecords('{"sangdae":[null,{"points":"x"}]}').sangdae, []);
  const a = { points: 90, time: 95, at: 1 }, b = { points: 90, time: 90, at: 2 }, c = { points: 99, time: 99, at: 3 };
  let all = {}, r;
  for (const x of [a, b, c]) { r = addRecord(all, 'sangdae', x); all = r.all; }
  assert.deepEqual(all.sangdae, [c, b, a]);
  assert.equal(r.rank, 1);
  assert.deepEqual(readRecords(JSON.stringify(all)).sangdae, [c, b, a]);
});
