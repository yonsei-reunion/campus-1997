// A posed person frozen into a mesh (the interiors' far seats: src/library.js 열람실, src/auditorium.js 객석): one draw
// for all the copies of a look, no bones.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

// a posed person as one still mesh in world space: its far model's (or the full one's) triangles, skinned by the bones
// as they are now. Returns { geo, material } (the material shared with the model)
// (part: how much of those triangles to keep; 1: all, for seats one sits down next to)
export function bake(a, part = 1 / 3) {
  let src = null;
  a.root.traverse((o) => { if (o.isSkinnedMesh && (!src || o.name.endsWith('_far'))) src = o; });
  if (!src) return null;
  src.skeleton.update();
  const g = src.geometry, pos = g.attributes.position, nor = g.attributes.normal, n = pos.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new THREE.Vector3(), w = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  const bm = src.skeleton.boneMatrices, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const B = new THREE.Matrix4(), acc = new THREE.Matrix4(), T = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    acc.elements.fill(0);
    for (let k = 0; k < 4; k++) {
      const wt = sw.getComponent(i, k);
      if (!wt) continue;
      B.fromArray(bm, si.getComponent(i, k) * 16);
      for (let e = 0; e < 16; e++) acc.elements[e] += B.elements[e] * wt;
    }
    T.multiplyMatrices(src.bindMatrixInverse, acc).multiply(src.bindMatrix).premultiply(src.matrixWorld);
    v.fromBufferAttribute(pos, i).applyMatrix4(T);
    P.set([v.x, v.y, v.z], i * 3);
    if (nor) { w.fromBufferAttribute(nor, i).applyMatrix3(nm.getNormalMatrix(T)).normalize(); N.set([w.x, w.y, w.z], i * 3); }
  }
  // fewer triangles again (a seat at least a few metres off: about a third of the far model's), then only the
  // vertices they use
  let idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
  if (part < 1) try { [idx] = MeshoptSimplifier.simplify(idx, P, 3, Math.floor(idx.length * part / 3) * 3, 0.02); } catch { /* as it is */ }
  const map = new Int32Array(n).fill(-1), keep = [];
  for (const i of idx) if (map[i] < 0) { map[i] = keep.length; keep.push(i); }
  const pick = (A, sz) => { const O = new A.constructor(keep.length * sz); keep.forEach((i, j) => { for (let c = 0; c < sz; c++) O[j * sz + c] = A[i * sz + c]; }); return O; };
  const out = new THREE.BufferGeometry();
  for (const k in g.attributes) {
    if (k === 'skinIndex' || k === 'skinWeight') continue;
    const at = g.attributes[k], sz = at.itemSize;
    if (k === 'position' || k === 'normal') { out.setAttribute(k, new THREE.BufferAttribute(pick(k === 'position' ? P : N, 3), 3)); continue; }
    const O = new (at.isInterleavedBufferAttribute ? Float32Array : at.array.constructor)(keep.length * sz);   // (interleaved: read by item)
    keep.forEach((i, j) => { for (let c = 0; c < sz; c++) O[j * sz + c] = at.getComponent(i, c); });
    out.setAttribute(k, new THREE.BufferAttribute(O, sz, at.normalized));
  }
  out.setIndex(Array.from(idx, (i) => map[i]));
  return { geo: out, material: src.material };
}
