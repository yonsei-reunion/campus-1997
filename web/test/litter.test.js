import test from 'node:test';
import assert from 'node:assert/strict';
import { createLitter, FALL } from '../src/litter.js';

function setup() {
  const requests = [], packs = [];
  let finish;
  const spring = new Promise((resolve) => { finish = resolve; });
  const litter = createLitter(
    (url) => { const file = url.split('/').pop(); requests.push(file); return file; },
    (sources) => { packs.push(sources); return 'packed'; },
    (file) => file === 'litter_petals.png' ? spring : Promise.resolve(),
  );
  return { ...litter, requests, packs, finish };
}

test('여름과 9월에는 잔디와 포장에 쓰는 지도만 받음', () => {
  const { setSeason, uniforms, requests, packs } = setup();
  for (const month of ['summer', 'september']) {
    setSeason(month);
    assert.equal(uniforms.uLeaf.value, 'ground_dry.png');
    assert.equal(uniforms.uPacked.value, false);
    assert.deepEqual(uniforms.uFall.value.toArray(), FALL[month]);
  }
  assert.deepEqual(requests, ['ground_dry.png']);
  assert.deepEqual(packs, []);
});

test('뒤늦게 받은 봄 꽃잎이 가을 낙엽을 덮지 않음', async () => {
  const { setSeason, uniforms, requests, packs, finish } = setup();
  setSeason('spring');
  assert.equal(uniforms.uLeaf.value, 'ground_dry.png');
  assert.deepEqual(requests, ['ground_dry.png', 'ground_leaves.png', 'litter_petals.png']);
  setSeason('autumn');
  await new Promise(setImmediate);
  finish();
  await new Promise(setImmediate);
  assert.deepEqual(packs, [['ground_leaves.png', 'ground_dry.png']]);
  assert.equal(uniforms.uLeaf.value, 'packed');
  assert.equal(uniforms.uPacked.value, true);
  assert.equal(uniforms.uLitter.value, 'litter_ginkgo.png');
  assert.deepEqual(uniforms.uFall.value.toArray(), FALL.autumn);
  setSeason('summer');
  assert.deepEqual(uniforms.uFall.value.toArray(), FALL.summer);
  assert.equal(uniforms.uLeaf.value, 'packed');
});
