// 작은 셈(num.js)과, 그 사본이 다시 생기지 않는지
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clamp, lerp, smoothstep, smoothInside, smoothBetween, wrapAngle, shuffle, pullIn } from '../src/num.js';
import { mulberry32 } from '../src/prng.js';

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');

test('num: 자르기 · 사이 값', () => {
  assert.deepEqual([-1, 0.5, 9].map((v) => clamp(v, 0, 2)), [0, 0.5, 2]);
  assert.deepEqual([0, 0.25, 1].map((u) => lerp(10, 14, u)), [10, 11, 14]);
});

test('num: 부드러운 단계 셋은 0 ~ 1 안에서 같고 밖에서 다름', () => {
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    assert.equal(smoothstep(u), smoothInside(u));
    assert.ok(Math.abs(smoothBetween(3, 7, 3 + 4 * u) - smoothstep(u)) < 1e-12);
  }
  assert.deepEqual([smoothstep(-0.5), smoothstep(1.5)], [0, 1]);
  assert.notEqual(smoothInside(1.5), 1);
  assert.deepEqual([smoothBetween(3, 7, 0), smoothBetween(3, 7, 9), smoothBetween(7, 3, 9)], [0, 1, 0]);   // (거꾸로도)
});

test('num: 각은 −π ~ π', () => {
  for (const a of [0, 1, -3, 4, 7.5, -20]) {
    const w = wrapAngle(a);
    assert.ok(Math.abs(w) <= Math.PI && Math.abs(Math.cos(w) - Math.cos(a)) < 1e-12 && Math.abs(Math.sin(w) - Math.sin(a)) < 1e-12);
  }
});

test('num: 섞기는 제자리에서, 같은 난수면 같은 차례', () => {
  const a = [1, 2, 3, 4, 5, 6, 7], b = shuffle(a, mulberry32(3));
  assert.equal(a, b);
  assert.deepEqual([...b].sort(), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(shuffle([1, 2, 3, 4, 5, 6, 7], mulberry32(3)), b);
});

test('num: 같은 셈을 파일마다 다시 적지 않음 (rankrules.js 는 일부러: num.js 머리말)', () => {
  const COPY = /(?:const|let)\s+(?:clamp|lerp|ease|smooth|smoothstep|wrap|wrapAngle|shuffle)\s*=\s*\(|function\s+(?:clamp|lerp|ease|smooth|smoothstep|wrapAngle|shuffle)\s*\(\w|function\s+ringTexture\s*\(/;
  const own = new Set(['num.js', 'rankrules.js', 'ringtexture.js']), bad = [];
  for (const f of fs.readdirSync(SRC, { recursive: true })) {
    if (!f.endsWith('.js') || own.has(f)) continue;
    fs.readFileSync(path.join(SRC, f), 'utf8').split('\n').forEach((l, i) => { if (COPY.test(l)) bad.push(`${f}:${i + 1} ${l.trim().slice(0, 80)}`); });
  }
  assert.deepEqual(bad, []);
});

test('dom: el 은 dom.js 에 하나만', () => {
  const bad = [];
  for (const f of fs.readdirSync(SRC, { recursive: true })) {
    if (!f.endsWith('.js') || f === 'dom.js') continue;
    if (/(?:const|let)\s+\w+\s*=\s*\(tag\b|function\s+\w+\s*\(tag\b/.test(fs.readFileSync(path.join(SRC, f), 'utf8'))) bad.push(f);
  }
  assert.deepEqual(bad, []);
});

test('pullIn: 첫 프레임에 벽이 없어도 그 뒤의 벽 앞에서 멈추고, 벽이 없어지면 튀지 않고 물러남', () => {
  const dt = 1 / 60;
  let d = pullIn(undefined, 3.3, dt);
  assert.equal(d, 3.3);
  d = pullIn(pullIn(d, 3.3, dt), 0.65, dt);
  assert.equal(d, 0.65);
  d = pullIn(d, 3.3, dt);
  assert.ok(d > 0.65 && d < 0.9, String(d));
  for (let i = 0; i < 240; i++) d = pullIn(d, 3.3, dt);
  assert.ok(d > 3.28 && d <= 3.3, String(d));
});
