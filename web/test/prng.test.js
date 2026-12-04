// 씨앗 난수(src/prng.js). 한때 여섯 군데에 따로 있던 두 가지 적기(util.js 의 부호 있는 것, rankrules.js ·
// timetables.js 의 부호 없는 것)와 비트까지 같은 값을 내야 한다: 캠퍼스의 모습, 순위 서버가 낸 문제, 오늘의 시간표가
// 그 값으로 정해져 있다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, hexSeed } from '../src/prng.js';
import { todaySet } from '../src/timetables.js';

function legacySigned(a) {            // (util.js mulberry, cheersong · cheersynth · decals_paint rng)
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function legacyUnsigned(seed) {       // (rankrules.js rng, timetables.js todaySet)
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test('옛 두 적기와 같은 줄', () => {
  for (const seed of [0, 1, 7, 42, -5, 2 ** 31 - 1, 2 ** 31, 2 ** 32 - 1, 0x0123abcd, 20261205, 1.7]) {
    const m = mulberry32(seed), a = legacySigned(seed), b = legacyUnsigned(seed);
    for (let i = 0; i < 50; i++) {
      const v = m();
      assert.equal(v, a(), `seed ${seed} #${i}`);
      assert.equal(v, b(), `seed ${seed} #${i}`);
      assert.ok(v >= 0 && v < 1);
    }
  }
});

test('고정 씨앗의 값', () => {
  const m = mulberry32(7);
  assert.deepEqual([m(), m(), m()], [0.011704753153026104, 0.06195825757458806, 0.97690763277933]);
});

test('16진수 씨앗', () => {
  assert.equal(hexSeed('0123abcdffff'), 0x0123abcd);
  assert.equal(hexSeed('ffffffff'), 2 ** 32 - 1);
});

test('오늘의 시간표: 날짜마다 같은 건물 넷', () => {
  assert.deepEqual(todaySet('20261205').classes.map((c) => c[1]), ['상대신관', '인문관', '상대별관', '용재관']);
  assert.deepEqual(todaySet('19970301').classes.map((c) => c[1]), ['가정관', '용재관', '광복관', '경영학교실단']);
  assert.deepEqual(todaySet('20270101').classes.map((c) => c[1]), ['경영학교실단', '교육관', '아펜젤러관', '인문관']);
});
