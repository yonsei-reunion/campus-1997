// 자동 배율(src/autoscale.js): 언제 내리고, 언제 되돌리고, 언제 그대로 두는지. 시계는 시험이 넘긴다
import test from 'node:test';
import assert from 'node:assert/strict';
import { AutoScale, scaleRules } from '../src/autoscale.js';

// ms(scale, 프레임 번호): 그 배율에서 한 프레임에 걸리는 시간. seconds 동안 걷고 적용한 배율들을 돌려준다
function walk(start, mobile, ms, seconds = 90) {
  const set = [], told = [];
  const a = new AutoScale(start, scaleRules(mobile), (r) => set.push(r), (r) => told.push(r));
  let now = 1000;
  a.frame(true, now);
  for (let i = 0, end = now + seconds * 1000; now < end; i++) { now += ms(a.scale, i); a.frame(true, now); }
  return { a, set, told };
}
const BEAT = 1000 / 60;
// 화면의 박자에 맞춰 오는 프레임: 평균이 want ms 가 되도록 16.7 과 33.3 ms 를 섞음
const onBeat = (want) => { let owed = 0; return () => { owed += want; const n = Math.max(1, Math.round(owed / BEAT)); owed -= n * BEAT; return n * BEAT; }; };

test('컴퓨터: 60 fps 로 도는 화면은 어느 배율에서 시작해도 그대로', () => {
  for (const s of [1, 1.25, 1.5]) assert.deepEqual(walk(s, false, () => BEAT).set, []);
});

test('컴퓨터: 60 fps 에 가끔 긴 프레임(열에 하나 80 ms)이 섞여도 그대로', () => {
  assert.deepEqual(walk(1, false, (s, i) => (i % 11 ? BEAT : 80)).set, []);
});

test('컴퓨터: 약 40 fps(16.7 과 33.3 ms 가 반씩)는 그대로', () => {
  assert.deepEqual(walk(1, false, onBeat(25)).set, []);
});

test('컴퓨터: 내장 GPU 의 30 fps(33 ms)는 내려가고, 빨라지면 남음', () => {
  const fast = onBeat(25);
  const { a, set, told } = walk(1, false, (s) => (s === 1 ? 2 * BEAT : fast()));
  assert.deepEqual(set, [0.75]);
  assert.deepEqual(told, [0.75]);
  assert.equal(a.scale, 0.75);
});

test('컴퓨터: 화소 수에 비례해 느린 GPU 는 1.5 에서 충분히 빨라질 때까지만 내려감', () => {
  const by = (full) => walk(1.5, false, (s) => full * (s / 1.5) ** 2).set;
  assert.deepEqual(by(80), [1.25, 1, 0.75]);
  assert.deepEqual(by(33), [1.25]);
});

test('컴퓨터: 30 fps 로 묶인 화면(절전)은 한 번 내려 보고 되돌린 뒤 건드리지 않음', () => {
  for (const s of [1, 1.5]) {
    const { a, set, told } = walk(s, false, () => 2 * BEAT, 600);
    assert.deepEqual(set, [s === 1 ? 0.75 : 1.25, s]);
    assert.deepEqual(told, []);
    assert.equal(a.scale, s);
  }
});

test('컴퓨터: CPU 가 한계라 조금(10 % 이하)만 빨라지면 되돌리고 그만둠', () => {
  const { a, set, told } = walk(1, false, (s) => (s === 1 ? 45 : 42), 600);
  assert.deepEqual(set, [0.75, 1]);
  assert.deepEqual(told, []);
  assert.equal(a.done, true);
});

test('폰: 28 ms 를 넘으면 1.5 → 1.0 한 단계, 그 아래로는 가지 않음', () => {
  assert.deepEqual(scaleRules(true), { slow: 28, steps: [1] });
  assert.deepEqual(walk(1.5, true, (s) => (s === 1.5 ? 29 : 25)).set, [1]);
  assert.deepEqual(walk(1.5, true, (s) => (s === 1.5 ? 60 : 40), 600).set, [1]);
  assert.deepEqual(walk(1.5, true, () => 27.4).set, []);
  assert.deepEqual(walk(1.5, true, (s) => (s === 1.5 ? 29 : 28)).set, [1, 1.5]);      // 10 % 에 못 미치면 되돌림
  assert.deepEqual(walk(1, true, () => 60).set, []);                                   // 배율 1.0 인 폰은 내릴 곳이 없음
});

test('걷기 시작한 뒤 5초와, 한 번만 느린 창은 세지 않음', () => {
  assert.deepEqual(walk(1, false, (s, i) => (i < 60 ? 80 : BEAT)).set, []);            // 처음 4.8초만 느림
  let t = 0;
  assert.deepEqual(walk(1, false, () => { const d = t > 10_000 && t < 12_000 ? 50 : BEAT; t += d; return d; }).set, []);
});

test('멈춘 동안(메뉴 · 숨은 탭)은 세지 않고, 느린 창을 이어 세지도 않음', () => {
  const set = [];
  const a = new AutoScale(1, scaleRules(false), (r) => set.push(r));
  let now = 0;
  const run = (on, ms, dt) => { for (const end = now + ms; now < end;) { now += dt; a.frame(on, now); } };
  run(false, 60_000, 50);
  assert.deepEqual(a.log, []);
  for (let k = 0; k < 5; k++) { run(true, 8000, 50); run(false, 1000, 50); }            // 느린 창 하나씩만
  assert.deepEqual(set, []);
  run(true, 12_000, 50);
  assert.deepEqual(set, [0.75]);
});
