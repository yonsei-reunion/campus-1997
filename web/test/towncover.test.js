import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { solidMap, TownCover, partBoxes } from '../src/towncover.js';
import { mulberry32 as mulberry } from '../src/prng.js';

// [cx, cy, L, W, angle, base, storeys, wall, roof, hip, shop, tank]
const house = (cx, cy, L, W, lv, a = 0) => [cx, cy, L, W, a, 0, lv, 0, 0, 0, 0, 0];
const AREA = [-100, -100, 100, 100];
const cover = (blocks, skip) => new TownCover(solidMap(blocks, skip, AREA));
const eye = (c, x = 0, y = 0, z = 2) => { c.on = false; c.look(new THREE.Vector3(x, z, -y)); return c; };
const ball = (c, x, y, z, r = 1) => c.hidesBall(x, z, -y, r);

test('집 뒤에 있는 것만 가려짐', () => {
  const c = eye(cover([house(0, 20, 30, 10, 3)]));          // 9.3 m high, its front 15 m away
  assert.equal(ball(c, 0, 90, 5), true);
  assert.equal(ball(c, 0, 90, 60), false, '지붕 위로 보임');
  assert.equal(ball(c, 90, 90, 5), false, '집의 옆');
  assert.equal(ball(c, 0, -90, 5), false, '등 뒤');
  assert.equal(ball(c, 0, 40, 5), false, '60 m 안쪽은 판정하지 않음');
});

test('집 사이의 좁은 틈으로 보이는 것은 가려지지 않음', () => {
  for (const gap of [0.4, 1, 3]) {
    const c = eye(cover([house(-20 - gap / 2, 25, 40, 10, 5), house(20 + gap / 2, 25, 40, 10, 5)]));
    assert.equal(ball(c, 0, 90, 5), false, `${gap} m`);
    assert.equal(ball(c, 40, 90, 5), true);
  }
});

test('사라진 집 · 교회 · 따로 그리는 집은 아무것도 가리지 않음', () => {
  const gone = house(0, 20, 30, 10, -3), church = house(0, 20, 30, 10, 3);
  church[9] = 2;
  for (const c of [cover([gone]), cover([church]), cover([house(0, 20, 30, 10, 3)], new Set([0]))]) assert.equal(ball(eye(c), 0, 90, 5), false);
});

test('조금 움직이면 그대로 쓰고, 집 안이나 자료 밖에서는 끔', () => {
  const c = eye(cover([house(0, 20, 30, 10, 3)]));
  assert.equal(c.look(new THREE.Vector3(0.3, 2, 0)), false);
  assert.equal(c.look(new THREE.Vector3(0.5, 2, 0)), true);
  c.look(new THREE.Vector3(0, 2, -20));
  assert.equal(c.on, false);
  assert.equal(c.look(new THREE.Vector3(500, 2, 0)), false);
  assert.equal(c.on, false);
});

test('넓은 메시는 32 m 칸마다 판정하고, 빈 배열의 메시는 가려졌다고 하지 않음', () => {
  const c = eye(cover([house(0, 20, 60, 10, 3)])), view = { intersectsBox: () => true };
  const slab = (...boxes) => { const g = new THREE.Group(); for (const [x, y, h] of boxes) { const m = new THREE.Mesh(new THREE.BoxGeometry(4, h, 4)); m.position.set(x, h / 2, -y); g.add(m); } return g; };
  assert.equal(c.hides(slab([0, 90, 5]), view), true);
  assert.equal(c.hides(slab([0, 90, 5], [80, -70, 5]), view), false);
  assert.ok(partBoxes(slab([10, 80, 5], [80, 80, 7])).length >= 2);
  const none = new THREE.Mesh(new THREE.BufferGeometry());
  none.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
  assert.equal(c.hides(none, view), false);
});

// The real houses: a line of sight to a point of whatever is said to be hidden must meet a house, from wherever the
// camera may have moved to since
test('가려졌다고 한 것으로 가는 눈길은 모두 신촌의 집에 막힘', () => {
  const { town } = JSON.parse(fs.readFileSync(new URL('../public/data/campus.json', import.meta.url), 'utf8'));
  const skip = new Set(town.landmarks.map((d) => d.block)), c = new TownCover(solidMap(town.blocks, skip)), rnd = mulberry(7);
  const real = town.blocks.filter((b, i) => b[6] > 0 && b[9] !== 2 && !skip.has(i));
  const near = (x, y) => real.filter((b) => (b[0] - x) ** 2 + (b[1] - y) ** 2 < 260 ** 2);
  const blocked = (list, p, q) => list.some((b) => {
    const C = Math.cos(b[4]), S = Math.sin(b[4]), h = b[5] + 0.3 + (b[12] ?? 3) * b[6];
    const loc = ([x, y]) => [(x - b[0]) * C + (y - b[1]) * S, (y - b[1]) * C - (x - b[0]) * S];
    const a = loc(p), e = loc(q);
    let t0 = 0, t1 = 1;
    for (const [k, half] of [[0, b[2] / 2], [1, b[3] / 2]]) {
      const d = e[k] - a[k];
      if (Math.abs(d) < 1e-9) { if (Math.abs(a[k]) > half) return false; continue; }
      const u = (-half - a[k]) / d, v = (half - a[k]) / d;
      t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
    }
    return t0 < t1 && Math.min(p[2] + (q[2] - p[2]) * t0, p[2] + (q[2] - p[2]) * t1) < h;
  });
  let hidden = 0;
  for (let n = 0; n < 60; n++) {
    const x = -250 + rnd() * 280, y = -900 + rnd() * 400, z = 20 + rnd() * 6;
    c.on = false; c.look(new THREE.Vector3(x, z, -y));
    if (!c.on) continue;
    const list = near(x, y);
    for (let k = 0; k < 60; k++) {
      const a = rnd() * Math.PI, d = 70 + rnd() * 600, r = 0.5 + rnd() * 8, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d, Z = 20 + rnd() * 30;
      if (!ball(c, X, Y, Z, r)) continue;
      hidden++;
      const m = [0.22, 0.22, 0.22].map((v) => (rnd() * 2 - 1) * v), side = (rnd() * 2 - 1) * r, up = Math.sqrt(r * r - side * side) * (rnd() * 2 - 1);
      assert.ok(blocked(list, [x + m[0], y + m[1], z + m[2]], [X - Math.sin(a) * side, Y + Math.cos(a) * side, Z + up]), `${[x, y, z, X, Y, Z, r].map((v) => v.toFixed(1))}`);
    }
  }
  assert.ok(hidden > 300, `${hidden}`);
});
