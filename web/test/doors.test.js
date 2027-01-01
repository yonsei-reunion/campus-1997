// 실내의 문과 쪽지 구역(src/doors.js), 내려놓는 자리(src/walkarea.js), 건물의 걷기 벽(src/hallwalls.js):
// 지금 campus.json 으로 본다. 땅 높이는 게임의 것(data/terrain_*.bin)이 아니라 평평한 땅으로 둔다.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Doors, INDOOR_KINDS, walksInto } from '../src/doors.js';
import { WalkArea } from '../src/walkarea.js';
import { wallOf, minAreaRect, clearEntrances } from '../src/hallwalls.js';
import { pointInPoly } from '../src/plane.js';
import { INDOOR_LIST } from '../src/games.js';

const campus = JSON.parse(readFileSync(new URL('../public/data/campus.json', import.meta.url)));
const page = readFileSync(new URL('../play.html', import.meta.url), 'utf8');
const GROUND = 20, doors = new Doors(campus, () => GROUND);
const SINGLE = ['library', 'auditorium', 'bookshop', 'poolhall', 'recordshop'];
// a note d m in from door m's front (out: facing the street), its top h over the door's floor
const note = (m, d, h, { out = false, kind = 'wall' } = {}) => {
  const [nx, ny] = m.front.n, s = out ? 1 : -1;
  return { x: m.mx - nx * d, y: m.my - ny * d, z: m.z + h, yaw: Math.atan2(nx * s, ny * s), kind };
};

describe('실내의 문', () => {
  test('campus.json 에서 모두 찾는다. 단추와 목록도 종류마다 있다', () => {
    assert.ok(doors.subway.length);
    assert.equal(doors.unions.length, 5);
    assert.deepEqual(INDOOR_LIST.map(([k]) => k).sort(), Object.keys(INDOOR_KINDS).sort());
    for (const k of Object.keys(INDOOR_KINDS)) {
      const m = doors.main(k);
      assert.equal(m?.kind, k);
      assert.ok([m.x, m.y, m.z].every(Number.isFinite), k);
      for (const id of [`in-${k}`, `in-${k}-start`]) assert.ok(page.includes(`id="${id}"`), id);
    }
    assert.equal(new Set(Object.values(INDOOR_KINDS).map((v) => v.zone)).size, Object.keys(INDOOR_KINDS).length);
  });
  test('없는 캠퍼스에서는 null', () => {
    const none = new Doors({ buildings: [] }, () => 0);
    assert.deepEqual(none.all, []);
    for (const k of Object.keys(INDOOR_KINDS)) assert.equal(none.main(k), null);
    assert.equal(none.zoneOf({ x: 0, y: 0, z: 0, yaw: 0, kind: 'wall' }), 0);
  });
  test('문 앞에 서면 그 문을 묻고, 안쪽을 보고 걸을 때만 저절로 묻는다', () => {
    for (const m of doors.all) {
      assert.equal(doors.near(m.x, m.y, m.z), m, m.name);
      assert.equal(doors.near(m.x, m.y, m.z + 4), null, m.name);
      if (!m.front) continue;
      const [nx, ny] = m.front.n, [tx, ty] = m.front.t;
      assert.ok(walksInto(m, m.x, m.y, -nx, -ny), m.name);
      for (const [fx, fy] of [[nx, ny], [tx, ty]]) assert.ok(!walksInto(m, m.x, m.y, fx, fy), m.name);
    }
  });
});

describe('쪽지의 구역', () => {
  test('안에 붙인 쪽지는 그 실내, 그 문으로 읽으러 간다', () => {
    for (const k of SINGLE) {
      const n = note(doors[k], k === 'library' || k === 'auditorium' ? 6 : 3, 1.3);
      assert.equal(doors.zoneOf(n), INDOOR_KINDS[k].zone, k);
      assert.equal(doors.forNote(n), doors[k]);
    }
    for (const m of doors.unions) {
      const n = note(m, 6, 1.3);
      if (m.part === 'shops' || m.part === 'matna') n.z = m.deck - 3.5 + 1.3;      // (앞마당의 문: 높이를 땅에서 읽는다)
      assert.equal(doors.zoneOf(n), 8, m.name);
      assert.equal(doors.forNote(n).part, m.part, m.name);
    }
  });
  test('거리에서 문 앞에 꽂은 말뚝 · 바깥을 보는 쪽지는 거리의 것', () => {
    for (const k of SINGLE) for (const d of [-1.5, -0.4, 0.2]) {
      const n = note(doors[k], d, 1.3, { out: true, kind: 'stake' });
      assert.equal(doors.zoneOf(n), 0, `${k} ${d}`);
      assert.equal(doors.forNote(n), null);
    }
  });
  test('신촌역: 2 m 아래는 안, 계단은 안팎 모두(거리에서 읽음)', () => {
    const e = doors.subway[0], at = (dz) => ({ x: e.x, y: e.y, z: GROUND + dz, yaw: 0, kind: 'wall' });
    assert.deepEqual([-5, -1, 2].map((dz) => doors.zoneOf(at(dz))), [1, 2, 0]);
    assert.equal(doors.forNote(at(-5)), e);
    assert.equal(doors.forNote(at(-1)), null);
  });
  test('도서관의 층', () => {
    const z = doors.library.z;
    assert.deepEqual([0, 3.3, 3.5, 7.2, 11, 15, 18.5, 40].map((h) => doors.libFloor(z + h)), [1, 1, 2, 3, 4, 5, 6, 6]);
  });
});

describe('내려놓는 자리', () => {
  const area = new WalkArea(campus, (x, y) => [x, y]), spawn = campus.spawn.pos;
  test('걸을 수 있는 땅은 그대로, 너머는 가장 가까운 안쪽으로', () => {
    assert.deepEqual(area.landAt(10, 100), [10, 100, null]);
    const h = campus.terrain.near.half, [x, y] = area.landAt(h + 500, 0);
    assert.deepEqual([x, y], [h - 3, 0]);
  });
  test('정문 밖은 열린 길로만. 먼 곳은 정문으로 돌리고 알린다', () => {
    let told = 0;
    const [x, y, yaw] = area.landAt(doors.subway[0].x + 8, doors.subway[0].y + 8, () => told++);
    assert.ok(!area.beyondGate(x, y) && yaw === null && told === 0);
    const far = [];
    for (let i = -6; i <= 6; i++) far.push(area.landAt(i * 100, spawn[1] - 900, () => told++));
    assert.ok(told > 0);
    for (const [fx, fy] of far) assert.ok(!area.beyondGate(fx, fy));
    assert.ok(far.some((p) => p[0] === spawn[0] && p[1] === spawn[1] && p[2] === campus.spawn.yaw));
  });
});

describe('건물의 걷기 벽', () => {
  test('가장 작은 직사각형은 외곽선을 모두 담는다', () => {
    const L = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 8], [0, 8]], r = minAreaRect(L);
    assert.equal(r.length, 4);
    for (const p of [[2, 7], [9, 1], [9, 7]]) assert.ok(pointInPoly(...p, r));
    const t = L.map(([x, y]) => [x * 0.6 - y * 0.8, x * 0.8 + y * 0.6]), q = minAreaRect(t);
    const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) / 2);
    assert.ok(Math.abs(area(q) - area(r)) < 1e-9);
  });
  test('건물마다 벽이 있다', () => { for (const b of campus.buildings) assert.ok(wallOf(b).length >= 3 && wallOf(b).flat().every(Number.isFinite), b.name); });
  test('계단 위의 관목은 옆으로, 낮은 울타리는 치운다. 계단 옆 화단의 것은 둔다', () => {
    const zone = { o: [0, 0], u: [1, 0], v: [0, 1], hw: 2, len: 5 };
    const shrubs = [['box_round', 0.5, 2, 1, 0], ['hedge_low', 0, 3, 1, 0], ['box_round', 0, 2, 1, 0, 1], ['box_round', 30, 2, 1, 0]];
    clearEntrances(shrubs, [zone]);
    assert.deepEqual(shrubs.map((s) => s[1]), [2.97, 0, 30]);
  });
});
