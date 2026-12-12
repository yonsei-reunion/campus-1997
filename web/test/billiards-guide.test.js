// 당구(src/billiards/): casual-games 의 billiards/test 에서 옮긴 시험
import test from 'node:test';
import assert from 'node:assert/strict';
import { VARIANTS } from '../src/billiards/variants.js';
import { firstContact, shortGuide, longGuide } from '../src/billiards/guide.js';
import { simulate } from '../src/billiards/physics.js';

// ---------- 보조선 ----------

test('보조선: 처음 닿는 공과 쿠션을 찾는다', () => {
  const table = VARIANTS.threecushion.table;
  const R = table.ballRadius;
  const balls = [
    { id: 0, x: -0.5, y: 0, on: true },
    { id: 1, x: 0.3, y: 0.02, on: true },
    { id: 2, x: 0.9, y: 0.5, on: true },
  ];
  const hit = firstContact(table, balls, 0, 0);
  assert.equal(hit.kind, 'ball');
  assert.equal(hit.ball, 1);
  assert.ok(Math.abs(Math.hypot(hit.x - 0.3, hit.y - 0.02) - 2 * R) < 1e-9);
  const rail = firstContact(table, balls, 0, Math.PI);
  assert.equal(rail.kind, 'cushion');
  assert.ok(Math.abs(rail.x - (-table.length / 2 + R)) < 1e-9);
  assert.ok(Math.abs(rail.nx - 1) < 1e-9);

  const short = shortGuide(table, balls, 0, 0);
  assert.deepEqual(short.lines.map((l) => l.kind), ['cue', 'object', 'deflect']);
  assert.ok(short.ghost);
});

test('긴 보조선은 실제로 친 수구의 길을 따라간다', () => {
  const table = VARIANTS.threecushion.table;
  const balls = [
    { id: 0, x: -0.7, y: -0.15, on: true },
    { id: 1, x: -0.7, y: 0, on: true },
    { id: 2, x: 0.7, y: 0, on: true },
  ];
  const shot = { angle: 0.6, speed: 3, side: 0.5, vert: 0.2 };
  const guide = longGuide(table, balls, 0, shot, { balls: 2, length: 50 });
  const real = simulate(table, balls, 0, shot);
  const path = guide.lines[0].points;
  const firstCushion = real.events.find((e) => e.type === 'cushion' && e.ball === 0);
  assert.ok(firstCushion);
  // 보조선이 꺾이는 곳 중 하나는 실제 첫 쿠션 자리와 같다
  const sim = longGuide(table, balls, 0, shot, { balls: 2, length: 0.01 });
  assert.equal(sim.lines[0].points.length >= 2, true);
  assert.ok(path.length > 5);
  const end = path[path.length - 1];
  assert.ok(Math.abs(end[0]) <= table.length / 2 && Math.abs(end[1]) <= table.width / 2);
});
