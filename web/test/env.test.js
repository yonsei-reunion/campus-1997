// 폰의 땅의 환경광(web/src/envfit.js): 환경 맵의 가장 흐린 층을 계수 9개로 맞추는 식
import test from 'node:test';
import assert from 'node:assert/strict';
import { fitEnv, ENV_TERMS } from '../src/envfit.js';


// three 의 cube_uv_reflection_fragment 의 getFace · getUV 를 옮긴 것: 방향 → 그 층(48 x 32)의 화소
function texel([x, y, z]) {
  const a = [x, y, z].map(Math.abs);
  const f = a[0] > a[2] ? (a[0] > a[1] ? (x > 0 ? 0 : 3) : (y > 0 ? 1 : 4)) : (a[2] > a[1] ? (z > 0 ? 2 : 5) : (y > 0 ? 1 : 4));
  const [p, q] = [[z / a[0], y / a[0]], [-x / a[1], -z / a[1]], [-x / a[2], y / a[2]], [-z / a[0], y / a[0]], [-x / a[1], z / a[1]], [x / a[2], y / a[2]]][f];
  const at = (v) => Math.min(14, Math.max(1, Math.round((v + 1) / 2 * 14 + 0.5)));
  return ((f > 2 ? 16 : 0) + at(q)) * 48 + (f % 3) * 16 + at(p);
}
const value = (sh, [x, y, z], k) => [1, x, y, z, x * y, y * z, z * x, x * x - z * z, y * y].reduce((s, t, i) => s + t * sh[i].getComponent(k), 0);

test('환경광의 계수: 위를 보는 면의 값을 되돌려 줌', () => {
  const light = ([x, y, z], k) => 0.4 + 0.1 * k + 0.2 * y + 0.1 * x * y - 0.07 * z + 0.05 * (x * x - z * z);
  const texels = new Float32Array(48 * 32 * 4), n = [];
  const filled = new Set();
  const face = [(u, v) => [1, v, u], (u, v) => [-u, 1, -v], (u, v) => [-u, v, 1], (u, v) => [-1, v, -u], (u, v) => [-u, -1, v], (u, v) => [u, v, -1]];
  face.forEach((to) => {
    for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) {
      const d = to((i + 0.5) / 7 - 1, (j + 0.5) / 7 - 1), l = Math.hypot(...d), w = d.map((c) => c / l), p = texel(w);
      assert.ok(!filled.has(p), '한 화소에 한 방향');
      filled.add(p);
      for (let k = 0; k < 3; k++) texels[p * 4 + k] = light(w, k);
      n.push(w);
    }
  });
  const { sh, worst } = fitEnv(texels);
  assert.equal(sh.length, ENV_TERMS);
  assert.ok(worst < 1e-4, `가장 큰 오차 ${worst}`);
  for (const w of n) for (let k = 0; k < 3; k++) assert.ok(Math.abs(value(sh, w, k) - light(w, k)) < 1e-4);
});

test('환경광의 계수: 화소를 돌려받지 못하면(모두 0) 쓰지 않음', () => {
  const { worst } = fitEnv(new Float32Array(48 * 32 * 4));
  assert.ok(!(worst < 0.05));                   // (env.js readEnv 가 보는 조건)
});
