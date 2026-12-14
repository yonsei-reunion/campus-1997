import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SunShadows } from '../src/shadows.js';

function cachedShadows() {
  const sun = new THREE.DirectionalLight();
  sun.position.set(0, 10, 0);
  sun.updateMatrixWorld();
  sun.shadow.updateMatrices(sun);
  const renderer = { shadowMap: { enabled: true } };
  const shadows = new SunShadows(renderer, new THREE.Scene(), sun);
  shadows.cache = {};
  shadows.dirty = false;
  return shadows;
}

function wall(x) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(x, 0, 0));
  m.castShadow = true;
  return m;
}

test('해가 보는 범위 밖에서만 건물이 들어오면 고정 그림자를 재사용', () => {
  const shadows = cachedShadows();
  const glass = wall(0);
  glass.castShadow = false;
  shadows.added([wall(20), glass]);
  assert.equal(shadows.dirty, false);
  // The shadow camera ends at x = 5. A wall straddling the edge still casts.
  shadows.added([wall(20), wall(5.25)]);
  assert.equal(shadows.dirty, true);
  shadows.added([wall(30)]);
  assert.equal(shadows.dirty, true);
});

test('거리로 거르지 않는 메시와 실시간 그림자를 끈 경우', () => {
  const shadows = cachedShadows();
  const m = wall(20);
  m.frustumCulled = false;
  shadows.renderer.shadowMap.enabled = false;
  shadows.added([m]);
  assert.equal(shadows.dirty, false);
  shadows.renderer.shadowMap.enabled = true;
  shadows.added([m]);
  assert.equal(shadows.dirty, true);
});

test('움직이는 그림자는 범위 안에 있고 화면에 켜 둔 사람과 차만 순회', () => {
  const shadows = cachedShadows();
  shadows.sun.shadow.map = { width: 128, height: 128 };
  shadows.span = 64;
  shadows._blit = () => {};
  const parent = new THREE.Group(), off = new THREE.Group();
  shadows.scene.add(parent, off);
  off.visible = false;
  const near = wall(0), far = wall(0), hidden = wall(0), removed = wall(0);
  far.position.x = 80;
  parent.add(near, far);
  off.add(hidden);
  for (const root of [near, far, hidden, removed]) shadows.addDynamic(root);
  const draws = [];
  shadows._draw = (camera, group) => draws.push([...group.children]);
  shadows._dynamic(new THREE.Vector3());
  assert.deepEqual(draws[0], [near]);
  assert.equal(near.parent, parent);
  shadows._dynamic(new THREE.Vector3(80, 0, 0));
  assert.deepEqual(draws[1], [far]);
});
