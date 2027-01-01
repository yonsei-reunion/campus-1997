// 캔버스의 웹 글꼴 기다리기(src/webfont.js): 글꼴이 온 뒤 한 번만 다시 그리고, 이미 있거나 끝내 안 오면 그대로 둔다
import test from 'node:test';
import assert from 'node:assert/strict';
import { onceFont } from '../src/webfont.js';

const FONT = '64px "Do Hyeon"';
const fonts = (have, load) => ({ asked: [], check() { return have; }, load(f, t) { this.asked.push([f, t]); return load(); } });

test('a font still on its way: redrawn once, after it came, for the letters asked', async () => {
  let come, n = 0;
  const f = fonts(false, () => new Promise((ok) => { come = ok; }));
  const p = onceFont(FONT, '꿰뚫는', () => n++, f);
  await Promise.resolve();
  assert.equal(n, 0);
  come([]);
  assert.equal(await p, true);
  assert.equal(n, 1);
  assert.deepEqual(f.asked, [[FONT, '꿰뚫는']]);
});

test('a font already here is not asked for again', async () => {
  let n = 0;
  const f = fonts(true, () => Promise.resolve([]));
  assert.equal(await onceFont(FONT, '연세', () => n++, f), false);
  assert.equal(n, 0);
  assert.equal(f.asked.length, 0);
});

test('a font that never comes, or a browser without the API, leaves the first drawing', async () => {
  let n = 0;
  assert.equal(await onceFont(FONT, '연세', () => n++, fonts(false, () => Promise.reject(new Error('offline')))), false);
  assert.equal(await onceFont(FONT, '연세', () => n++, undefined), false);
  assert.equal(n, 0);
});
