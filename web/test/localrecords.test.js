// 이 브라우저의 미니 게임 기록(src/localrecords.js): 순서 · 순위 · 남기는 개수, 깨진 저장값
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { recordList, recordBook, byScore, byTime, byLateThenTime } from '../src/localrecords.js';

let store;
beforeEach(() => {
  store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
});

test('점수가 높은 순, 같으면 먼저 한 판이 앞. 순위는 1부터', () => {
  const { records, addRecord } = recordList({ key: 'k', max: 50, order: byScore });
  assert.deepEqual(addRecord({ score: 5, at: 1 }), { rank: 1, total: 1 });
  assert.deepEqual(addRecord({ score: 9, at: 2 }), { rank: 1, total: 2 });
  assert.deepEqual(addRecord({ score: 5, at: 3 }), { rank: 3, total: 3 });
  assert.deepEqual(records().map((r) => r.at), [2, 1, 3]);
});

test('max 를 넘으면 아래를 버리되, 방금 한 판의 순위는 알려 준다', () => {
  const { records, addRecord } = recordList({ key: 'k', max: 2, order: byTime });
  addRecord({ time: 10, at: 1 }); addRecord({ time: 20, at: 2 });
  assert.deepEqual(addRecord({ time: 30, at: 3 }), { rank: 3, total: 3 });
  assert.deepEqual(records().map((r) => r.time), [10, 20]);
});

test('코스마다 따로 쌓고, 지각이 적은 것 먼저. tidy 는 쓸 때 돈다', () => {
  const { records, addRecord } = recordBook({ key: 'k', max: 5, order: byLateThenTime, tidy: (all) => { delete all.old; } });
  store.k = JSON.stringify({ old: [{ time: 1, late: 0, at: 1 }], a: [{ time: 50, late: 0, at: 1 }] });
  assert.equal(records('old').length, 1);
  assert.deepEqual(addRecord('a', { time: 40, late: 1, at: 2 }), { rank: 2, total: 2 });
  assert.deepEqual(addRecord('b', { time: 40, late: 1, at: 3 }), { rank: 1, total: 1 });
  assert.deepEqual(Object.keys(JSON.parse(store.k)), ['a', 'b']);
});

test('깨진 값 · 모양이 다른 값 · 막힌 저장소에서도 빈 목록', () => {
  const list = recordList({ key: 'k', max: 5, order: byScore }), book = recordBook({ key: 'k', max: 5, order: byScore });
  for (const v of ['{', 'null', '3', '"x"', '{"a":1}', '[null,{"score":"7"},{}]']) {
    store.k = v;
    assert.deepEqual(list.records(), []);
    assert.deepEqual(book.records('a'), []);
  }
  store.k = '[1]';
  assert.deepEqual(book.addRecord('a', { score: 1, at: 1 }), { rank: 1, total: 1 });
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(list.addRecord({ score: 1, at: 1 }), { rank: 1, total: 1 });
});
