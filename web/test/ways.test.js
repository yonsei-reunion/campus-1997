// 사람과 차가 다니는 길의 셈(src/ways.js): 세운 차를 피하는 걷는 줄, 벤치와 전화 줄, 차의 고리 차로
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { offWalks, clearWalk, crowdWalks, benchSeats, phoneLines, roundBooth, carLoops, nearLine } from '../src/ways.js';

const campus = JSON.parse(fs.readFileSync(new URL('../public/data/campus.json', import.meta.url), 'utf8'));
const BODIES = { sedan: [4.4, 1.7] };
const flat = () => 0;
const step = (pts) => pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));

test('걷는 줄: 세운 차에서 떨어진 가장 긴 토막', () => {
  const off = offWalks({ cars: [['sedan', 30, 0, 0]], props: [['motorbike', 70, 0, 0]] }, BODIES);
  assert.ok(off(30, 0) && off(30, 1.5) && off(70, 0.9) && !off(30, 1.7) && !off(50, 0));
  const walk = clearWalk([[0, 0], [20, 0], [100, 0]], off);
  // (차는 27.8 ~ 32.2, 스쿠터는 69.1 ~ 70.9: 그 사이보다 0 ~ 27 이 짧고 71.6 ~ 100 도 짧다)
  assert.ok(walk[0][0] > 32.9 && walk[0][0] < 33.3 && walk.at(-1)[0] > 67.9 && walk.at(-1)[0] < 68.4, JSON.stringify(walk));
  const whole = [[0, 5], [100, 5]];
  assert.equal(clearWalk(whole, off), whole);              // (걸리지 않으면 준 그대로)
  assert.deepEqual(clearWalk([[29, 0], [31, 0]], off), []);
});

test('걷는 줄: 성산로의 차도에서 비킴', () => {
  const off = offWalks({ cars: [], props: [], town: { road: { half: 10, pts: [[-100, -400], [100, -400]] } } }, BODIES);
  assert.ok(off(0, -395) && off(0, -389.5) && !off(0, -388) && !off(0, 0));
});

test('캠퍼스: 걷는 줄은 모두 45 m 넘고 세운 차를 지나지 않음', () => {
  const off = offWalks(campus, BODIES), walks = crowdWalks(campus, [], off, 22);
  assert.equal(walks.length, 22);
  for (const w of walks) {
    const d = step(w);
    assert.ok(d.reduce((s, v) => s + v, 0) > 45);
    for (let i = 1; i < w.length; i++) for (let k = 0; k <= 8; k++) {
      const t = k / 8, x = w[i - 1][0] + (w[i][0] - w[i - 1][0]) * t, y = w[i - 1][1] + (w[i][1] - w[i - 1][1]) * t;
      // (토막의 끝은 0.25 m 걸음 안에서 찾으므로 그 안쪽만)
      if (d[i - 1] > 1 || (k > 0 && k < 8)) assert.ok(!off(x, y) || d[i - 1] * Math.min(t, 1 - t) < 0.3, `${x}, ${y}`);
    }
  }
});

test('벤치: 늘 같은 사람 수, 25 m 안에 둘까지, 짝은 백주년기념관 앞에', () => {
  const seats = benchSeats(campus.props, flat, { duo: ['p01', 'p11'] });
  assert.deepEqual(benchSeats(campus.props, flat, { duo: ['p01', 'p11'] }), seats);
  const benches = campus.props.filter((p) => p[0] === 'bench').length;
  assert.ok(seats.length > 0.2 * benches && seats.length < 0.6 * benches, `${seats.length} / ${benches}`);
  const at = seats.map((s) => [s.reduce((v, q) => v + q.x, 0) / s.length, s.reduce((v, q) => v + q.y, 0) / s.length, s.length]);
  for (const [x, y, n] of at) {
    const near = at.filter(([a, b]) => Math.hypot(a - x, b - y) < 23).reduce((v, q) => v + q[2], 0);
    assert.ok(near === n || near <= 3, `${x}, ${y}: ${near}`);       // (셋이 앉은 벤치 하나가 먼저면 그것만)
  }
  const ids = seats.flat().map((q) => q.id).filter(Boolean);
  assert.ok(ids.length === 0 || ids.join() === 'p01,p11', ids.join());
  assert.ok(benchSeats(campus.props, flat, { few: true }).flat().length < seats.flat().length / 2);
});

test('전화 줄: 부스 하나는 비고, 가운데 부스 뒤에 둘이 기다림', () => {
  const booths = [0, 1, 2].map((i) => ['payphone', i * 1.2, 0, Math.PI / 2]);
  const lines = phoneLines([...booths, ['payphone', 500, 0, 0]], flat, () => 0.1);
  assert.deepEqual(lines.map((l) => l.length), [1, 3]);
  assert.ok(lines.every((l) => l[0].phone && l[0].h === 0.1 && !l[1]?.phone));
  assert.ok(lines[1][1].y > 1 && lines[1][2].y > 2);        // (문이 열린 쪽, 북쪽으로)
  assert.deepEqual(phoneLines(booths, flat, flat, { few: true }).map((l) => l.length), [1, 1]);
  assert.deepEqual(phoneLines([], flat, flat), []);
});

test('차로: 관리 초소의 섬을 비켜 감', () => {
  const booth = { s: 50, island: [0, 0, -4, 6] };
  assert.deepEqual([0, 50, 100].map((s) => roundBooth(booth, s)), [0, 1, 0]);
  assert.ok(roundBooth(booth, 38) > 0 && roundBooth(booth, 38) < 1);
  assert.equal(roundBooth(null, 50), 0);
});

test('차로: 고리마다 칸 수만큼, 점과 제한 속도가 짝이 맞고 끊긴 데가 없음', () => {
  const TR = campus.traffic, line = (x) => Array.from({ length: 400 }, (_, i) => [x, campus.baekyangro.pts[0][1] + i * 3]);
  const { loops, lanes, single } = carLoops(TR, line(2), line(-2));
  assert.equal(loops.length, TR.loops.length);
  assert.equal(lanes.length, TR.loops.reduce((n, L) => n + L.stalls.length, 0));
  assert.equal(single, TR.loops.find((L) => L.name === 'west').stalls.length);
  for (const l of [...loops, ...lanes]) assert.equal(l.pts.length, l.lim.length);
  let k = 0;
  for (const L of TR.loops.slice().reverse()) for (const st of L.stalls) {
    const { pts, lim, turn: [a, b, c], shared } = lanes[k++];
    assert.deepEqual(pts[a], L.pts[st.i]);                  // 갈라지는 곳
    assert.deepEqual(pts[b], st.a.at(-1));                  // 칸
    assert.deepEqual(pts[c], st.b.at(-1));                  // 뒤로 나온 끝
    assert.equal(shared, st.i === st.j);
    assert.ok(lim.slice(a + 1, c + 1).every((v) => v === (TR.v_lot ?? 2.8)));
  }
});

test('길 위인가', () => {
  const on = nearLine([[0, 0], [0, 100]], 5);
  assert.ok(on(4, 50) && on(0, 104) && !on(6, 50) && !on(0, 106));
});
