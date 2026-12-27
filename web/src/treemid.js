// The trees' lighter model, for those farther than TREE_MID from the camera (world.js Forest, KitCuller `far`): nearer
// than that, and in every shadow, a tree is its full model; beyond Forest.nearDist an impostor.
// A tree spent some three times as many triangles on its wood as on its leaves: tubes of five and eight sides down to
// the twigs, most of them inside the crown and under a pixel thick from here. The wood is simplified within BARK_ERR
// metres (thin twigs fall away whole: 'Prune'); of the leaf cards KEEP are kept, grown so that they cover as much.
// Made when the trees load (some milliseconds a tree), from the models as they are: nothing more to download.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

export const TREE_MID = 55;
const BARK_ERR = 0.05, KEEP = 0.62;

export const treeMidReady = MeshoptSimplifier.ready.then(() => true, (e) => { console.warn('trees: no lighter models', e); return false; });

const positions = (geo) => {
  const pos = geo.attributes.position, P = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { P[i * 3] = pos.getX(i); P[i * 3 + 1] = pos.getY(i); P[i * 3 + 2] = pos.getZ(i); }
  return P;
};

// the geometry with these triangles only, and only the corners they use
function take(geo, index) {
  const map = new Map(), idx = new Uint32Array(index.length);
  for (let i = 0; i < index.length; i++) {
    let j = map.get(index[i]);
    if (j === undefined) map.set(index[i], j = map.size);
    idx[i] = j;
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) {
    const out = new a.array.constructor(map.size * a.itemSize), b = new THREE.BufferAttribute(out, a.itemSize, a.normalized);
    for (const [from, to] of map) for (let c = 0; c < a.itemSize; c++) b.setComponent(to, c, a.getComponent(from, c));
    g.setAttribute(k, b);
  }
  g.setIndex(new THREE.BufferAttribute(map.size > 65535 ? idx : Uint16Array.from(idx), 1));
  return g;
}

function wood(geo) {
  const P = positions(geo), n = P.length / 3, first = new Map(), src = geo.index.array, idx = new Uint32Array(src.length);
  const same = new Uint32Array(n);                       // (the corners the model splits at its seams, by place)
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(P[i * 3] * 1e3)},${Math.round(P[i * 3 + 1] * 1e3)},${Math.round(P[i * 3 + 2] * 1e3)}`;
    if (!first.has(k)) first.set(k, i);
    same[i] = first.get(k);
  }
  for (let i = 0; i < src.length; i++) idx[i] = same[src[i]];
  return take(geo, MeshoptSimplifier.simplify(idx, P, 3, 0, BARK_ERR, ['ErrorAbsolute', 'Prune'])[0]);
}

function leaves(geo) {
  const P = positions(geo), src = geo.index.array, root = new Uint32Array(P.length / 3).map((_, i) => i);
  const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let i = 0; i < src.length; i += 3) { root[find(src[i + 1])] = find(src[i]); root[find(src[i + 2])] = find(src[i]); }
  const cards = new Map();                               // a card's corners and triangles
  for (let i = 0; i < src.length; i += 3) {
    const r = find(src[i]);
    if (!cards.has(r)) cards.set(r, { at: new Set(), tri: [] });
    const c = cards.get(r);
    for (let j = 0; j < 3; j++) { c.at.add(src[i + j]); c.tri.push(src[i + j]); }
  }
  // which go: every so many of them along a curve through the crown (by height, then round it), so none leaves a hole
  const list = [...cards.values()].map((c) => {
    c.mid = [0, 1, 2].map((k) => [...c.at].reduce((s, i) => s + P[i * 3 + k], 0) / c.at.size);
    return c;
  });
  let y0 = Infinity, y1 = -Infinity;
  for (const c of list) { y0 = Math.min(y0, c.mid[1]); y1 = Math.max(y1, c.mid[1]); }
  const key = (c) => Math.floor((c.mid[1] - y0) / (y1 - y0 + 1e-6) * 7) * 10 + Math.atan2(c.mid[2], c.mid[0]);
  list.sort((a, b) => key(a) - key(b));
  const index = [], grow = Math.sqrt(1 / KEEP), pos = geo.attributes.position.clone();
  list.forEach((c, i) => {
    if (Math.floor((i + 1) * KEEP) === Math.floor(i * KEEP)) return;
    index.push(...c.tri);
    for (const v of c.at) for (let k = 0; k < 3; k++) pos.setComponent(v, k, c.mid[k] + (P[v * 3 + k] - c.mid[k]) * grow);
  });
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, k === 'position' ? pos : a);
  return take(g, index);
}

export function treeMid(scene) {
  const out = new THREE.Group();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry.index) return;
    const geo = o.geometry.clone();
    if (geo.attributes.position.array.constructor !== Float32Array || geo.attributes.position.normalized) geo.setAttribute('position', new THREE.BufferAttribute(positions(geo), 3));
    geo.applyMatrix4(o.matrixWorld);
    const m = new THREE.Mesh(o.material.name.startsWith('leaf_') ? leaves(geo) : wood(geo), o.material);
    m.name = o.name;
    out.add(m);
  });
  return out;
}
