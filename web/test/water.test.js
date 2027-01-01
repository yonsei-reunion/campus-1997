// 물의 재질(src/water/surface.js): 떨어진 것이 내는 물결의 자리와 크기를 셰이더가 그때그때 읽는지
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RippledWater } from '../src/water/surface.js';

// (렌더러 없이: 재질을 만드는 데 쓰는 것만)
function water(n = 4) {
  const w = Object.create(RippledWater.prototype);
  w.sim = { slope: [0, 1, 2, 3].map(() => new THREE.Texture()) };
  w.caustics = { length: 4.5, texture: new THREE.Texture() };
  w.sunDir = new THREE.Vector3(0, 1, 0);
  w.impacts = Array.from({ length: n }, () => new THREE.Vector4());
  w.sizes = new Array(n).fill(0.06);
  w.life = new Array(n).fill(0);
  w._makeMaterial({ environment: { image: { height: 1024 } } }, new THREE.DirectionalLight(), { vertexShader: '', fragmentShader: '' });
  return w;
}

test('물결의 자리와 크기는 셰이더가 읽는 바로 그 배열이다', () => {
  const w = water(), u = w.material.uniforms;
  assert.equal(u.uImpact.value, w.impacts);
  assert.equal(u.uImpactSize.value, w.sizes);
  w._ring(2, 1, 3, 0.3, 0.5, 4.5);
  assert.equal(u.uImpactSize.value[2], 0.5);
  assert.deepEqual(u.uImpact.value[2].toArray(), [1, 3, 0, 0.3]);
});
