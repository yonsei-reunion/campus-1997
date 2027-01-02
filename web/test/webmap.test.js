// 지도(src/mapview.js)의 자료 뽑기(tools/webmap.mjs)와 지도에서 고른 자리의 주소(src/startat.js)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { outlines, simplify, pack, webMap } from '../../tools/webmap.mjs';
import { placeUrl, atUrl, parseAt } from '../src/startat.js';
import { WalkArea } from '../src/walkarea.js';
import { INDOOR_LIST } from '../src/games.js';

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const unpack = (a) => { const out = []; for (let i = 0, x = 0, y = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; out.push([x / 10, y / 10]); } return out; };
const grid = (rows) => outlines((i, j) => rows[j][i] === '#', rows[0].length, rows.length);

describe('칸의 윤곽선', () => {
  test('한 칸은 고리 하나, 구멍은 고리 하나 더', () => {
    assert.equal(grid(['#']).length, 1);
    assert.equal(grid(['#'])[0].length, 4);
    assert.equal(grid(['###', '# #', '###']).length, 2);
  });
  test('대각으로만 닿은 칸은 따로', () => assert.equal(grid(['# ', ' #']).length, 2));
  test('곧은 선의 가운데 점은 줄고, 꺾인 점은 남음', () => {
    assert.deepEqual(simplify([[0, 0], [1, 0], [2, 0.1], [3, 0]], 0.3), [[0, 0], [3, 0]]);
    assert.equal(simplify([[0, 0], [1, 2], [3, 0]], 0.3).length, 3);
  });
  test('0.1 m 정수의 차이로 묶고 되돌림', () => assert.deepEqual(unpack(pack([[1.23, -4], [1.24, -4], [-2, 7.5]])), [[1.2, -4], [-2, 7.5]]));
});

describe('자리의 주소', () => {
  test('만든 주소를 게임이 읽음', () => {
    const q = (u) => new URL(u, 'https://x.y/').searchParams;
    assert.equal(q(placeUrl('안·이비인후과병원')).get('place'), '안·이비인후과병원');
    assert.deepEqual(parseAt(q(atUrl(-152.46, 30)).get('at')), { x: -152.5, y: 30, yaw: null });
    assert.deepEqual(parseAt(q(atUrl(1, 2, -1.571)).get('at')), { x: 1, y: 2, yaw: -1.57 });
  });
  test('좌표가 아닌 것', () => { for (const s of [null, '', '1', '1,', 'a,b', '1,2,3,4', '99999,0', '1e9,2', 'NaN,1']) assert.equal(parseAt(s), null, String(s)); });
});

describe('게임의 자료에서 뽑은 지도', () => {
  const campus = read('../public/data/campus.json');
  const M = webMap(campus, read('../../data/campus.json'), new URL('../public/assets/textures', import.meta.url).pathname);
  test('서문 밖 · 동문 · 무악학사까지 찻길이 있음', () => {
    const pts = M.ground.road.flatMap(unpack), some = (x0, y0, x1, y1) => pts.some(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1);
    assert.ok(some(-600, -150, -400, 0), '서문 밖'); assert.ok(some(640, 200, 720, 300), '동문'); assert.ok(some(0, 900, 250, 1200), '무악학사');
  });
  test('실내가 있는 곳이 모두 지도에 있음', () => {
    const names = new Set([...M.spots, ...M.markers, ...M.extra].map((p) => p.name));
    for (const [key, name] of INDOOR_LIST) assert.ok(names.has(name) || (key === 'subway' && names.has('신촌역 (2호선)')), name);
  });
  test('어디를 눌러도 게임과 같은 자리로 옮김', () => {
    const same = (x, y) => [x, y];
    const game = new WalkArea(campus, same);
    const map = new WalkArea({ town: { limit: M.limit }, walk_open: M.open, walk_holes: M.holes, spawn: M.spawn, terrain: M.terrain }, same);
    for (let x = -700; x <= 760; x += 20) for (let y = -1150; y <= 1250; y += 20) {
      assert.deepEqual(map.landAt(x, y), game.landAt(x, y), `${x}, ${y}`);
    }
  });
});
