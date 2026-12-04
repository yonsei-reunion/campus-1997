// 시간 표시(src/clock.js). 달리기 · 강의실 찾기 · 삐삐 · 사진 찾기 · 생일 축하 · 순위표 · 내 기록이 따로 들고 있던
// 아홉 벌의 「분:초」를 하나로 모은 것이라, 그때의 모양을 그대로 낸다(분의 경계만 고침).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lapTime, countdown, elapsed } from '../src/clock.js';

// (the old copies: race.js fmt, timetable.js fmt, rankrules.js mmss)
const oldLap = (s, d) => { const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r.toFixed(d).padStart(d ? 3 + d : 2, '0')}`; };

test('기록: 소수 자리', () => {
  assert.equal(lapTime(75.5, 2), '1:15.50');
  assert.equal(lapTime(9.04, 2), '0:09.04');
  assert.equal(lapTime(130.2), '2:10.2');
  assert.equal(lapTime(61, 1), '1:01.0');
  assert.equal(lapTime(3600, 1), '60:00.0');
});

test('옛 모양과 같음(반올림해도 분이 넘지 않는 값)', () => {
  for (let s = 0; s < 400; s += 0.37) for (const d of [1, 2]) {
    if (+(s % 60).toFixed(d) >= 60) continue;
    assert.equal(lapTime(s, d), oldLap(s, d), `${s} / ${d}`);
  }
});

test('분의 경계: 0:60.00 이 아니라 1:00.00', () => {
  assert.equal(oldLap(59.996, 2), '0:60.00');
  assert.equal(lapTime(59.996, 2), '1:00.00');
  assert.equal(lapTime(119.97, 1), '2:00.0');
});

test('남은 시간: 올림, 0 아래는 0:00', () => {
  assert.equal(countdown(9.2), '0:10');
  assert.equal(countdown(60), '1:00');
  assert.equal(countdown(59.01), '1:00');
  assert.equal(countdown(0), '0:00');
  assert.equal(countdown(-3), '0:00');
  assert.equal(countdown(125), '2:05');
});

test('지난 시간: 내림, 0 아래는 0:00', () => {
  assert.equal(elapsed(9.8), '0:09');
  assert.equal(elapsed(61.99), '1:01');
  assert.equal(elapsed(-1), '0:00');
  assert.equal(elapsed(300), '5:00');
});
