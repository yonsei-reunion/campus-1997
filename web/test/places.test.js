// 추억 자리가 아닌 곳의 이름(places.js groundName: 게임의 「지금 여기」와 지도)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groundName, hallsOf } from '../src/places.js';

const campus = JSON.parse(readFileSync(new URL('../public/data/campus.json', import.meta.url)));
const halls = hallsOf(campus), name = (x, y) => groundName(campus, halls, x, y);

describe('지금 여기', () => {
  test('서울외국인학교: 운동장과 1997년의 건물 둘레', () => {
    for (const [x, y] of [[-92.7, 607.6], [-170, 645], [-150, 690], [-62, 726], [-125, 500], [-51, 480], [5, 640], [101, 635]]) {
      assert.equal(name(x, y), '서울외국인학교', `${x}, ${y}`);
    }
  });
  test('학교 밖은 전과 같음', () => {
    for (const [x, y] of [[-199, 578], [-67, 806], [142, 631], [398.5, 127.7], [39, 440], [122, 515], [60, 520]]) {
      assert.notEqual(name(x, y), '서울외국인학교', `${x}, ${y}`);
    }
  });
  test('새천년관 공사장', () => {
    for (const [x, y] of [[398.5, 127.7], [376.6, 161], [404, 90]]) assert.equal(name(x, y), '새천년관 (공사중)', `${x}, ${y}`);
    assert.ok(campus.markers.some((m) => m.name === '새천년관 (공사중)'));
  });
  test('이름 있는 건물은 학교 범위에 들지 않음', () => {
    for (const h of halls) assert.notEqual(name(h.cx, h.cy), '서울외국인학교', h.name);
  });
});
