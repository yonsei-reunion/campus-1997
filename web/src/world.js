// Loads the Blender-built GLBs, binds shared materials, merges static geometry into
// spatial chunks, and instances vegetation / props.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry, placeMatrix, countBy, versioned } from './util.js';
import { treeMid, TREE_MID } from './treemid.js';
import { Impostor, renderImpostors, nearTreeMaterial, LOD, FADE } from './impostors.js';
import { fetchCounted } from './loading.js';
import { ev } from './gpulog.js';
import { solidAttr, toneAttr, wearAttr, modelComing } from './materials.js';

const draco = new DRACOLoader().setDecoderPath('draco/').preload();     // (the decoder comes down with the first files)
export const gltfLoader = new GLTFLoader().setDRACOLoader(draco);

// The Draco decoders let go while they have nothing to do. Each of the four workers keeps the memory its decoder
// grew to (WebAssembly memory never shrinks), for as long as the page lives: a phone's page process was 80 MB smaller
// without them (headless, 2026-12-16; an iPhone with 4 GB had its page closed while loading). A model that comes
// later (a cell of the halls, the town, a room) starts a decoder again, some 50 ms. restDecoders(): from now on.
// ... and how many of them at once (four as it comes): a phone short of memory decodes the cells that come after the
// loading screen one at a time, in one worker (20 MB each, and a cell is set in one at a time anyway: chunks.js stream)
export function decodersAtOnce(n) { draco.setWorkerLimit(n); }
let resting = 0;
export function restDecoders(ms = 3000) {
  if (resting) return;
  let idle = false;
  resting = setInterval(() => {
    const pool = draco.workerPool;
    if (!pool.length) return;
    if (pool.some((w) => w._taskLoad > 0 || Object.keys(w._callbacks).length)) { idle = false; return; }
    if (!idle) { idle = true; return; }               // (idle at two looks in a row)
    for (const w of pool) w.terminate();
    ev(`디코더 ${pool.length}개 쉼`);
    pool.length = 0;
    idle = false;
  }, ms);
}

// GLBs asked for ahead (prefetch): the loading screen's files all come down at once, and the main thread parses each
// when its turn comes, instead of every stage asking for its files only once the stage before is done
const ahead = new Map();
export function prefetch(urls, priority = 'auto') {
  for (const u of urls) {
    // (its bytes into the loading bar; on the loading screen the textures wait for it: materials.js orderDownloads)
    if (!ahead.has(u)) ahead.set(u, modelComing(fetchCounted(u, { priority }).catch(() => null)));
  }
}
// the material names in a prefetched GLB's JSON chunk: their textures can be asked for before it is parsed
export async function glbMaterials(url) {
  const buf = await ahead.get(url);
  if (!buf) return [];
  const v = new DataView(buf);
  if (v.getUint32(0, true) !== 0x46546c67) return [];        // ('glTF')
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, v.getUint32(12, true))));
  return (json.materials || []).map((m) => m.name);
}
export async function loadGLB(url) {
  const buf = await ahead.get(url);
  ahead.delete(url);
  if (buf) return gltfLoader.parseAsync(buf, THREE.LoaderUtils.extractUrlBase(url));
  return new Promise((res, rej) => gltfLoader.load(versioned(url), res, undefined, rej));
}

// A building that keeps its own shade of a shared material (the GLB names only the shared one): 연희관's rubble is
// the warm red-brown of reference/연희관_정면_2023.jpg, 언더우드관 · 스팀슨관 · 아펜젤러관's the warm brown of their 2016
// photos (stone_rubble_warm), the other stone halls' the greyer stone of 핀슨관 · 성암관
const OWN = [
  [/^lm_yeonhui/, { stone_rubble: 'stone_rubble_brown' }],
  [/^lm_(underwood|stimson|appenzeller)/, { stone_rubble: 'stone_rubble_warm' }],
];
const ownMats = (o) => OWN.find(([re]) => re.test(o.name) || re.test(o.parent?.name ?? ''))?.[1];

// Our own GLBs carry material *names*; replace them with the shared library materials.
// baked: the halls and landmarks, whose COLOR_0 is blender/bake.py's occlusion and weathering data, not a colour:
// their library materials become lib.baked() copies reading it as the attribute `bake`.
export function bindMaterials(root, lib, keepUnknown = false, baked = false) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const own = ownMats(o);                        // (the loaded materials are shared between meshes: rename nothing)
    let out = mats.map((m) => (own?.[m.name] ?? ((lib.defs[m.name] || !keepUnknown) ? m.name : null)))
      .map((n, i) => (n ? lib.get(n) : mats[i]));
    if (baked) {
      const age = o.userData.weather ?? o.parent?.userData.weather ?? 1;
      out = out.map((m) => lib.baked(m, age));
      const g = o.geometry;
      if (out.some((m) => m.userData.baked) && g.attributes.color && !g.attributes.bake) {
        g.setAttribute('bake', g.attributes.color);
        g.deleteAttribute('color');
      }
      if (g.attributes._edge) { g.setAttribute('edge', g.attributes._edge); g.deleteAttribute('_edge'); }   // (bake.py)
    }
    o.material = Array.isArray(o.material) ? out : out[0];
  });
}

// the baked attribute as Draco decodes it (16-bit normalized RGBA), so that every geometry of a bucket merges;
// white where a mesh has none
function bakeU16(a, count) {
  if (a && a.array instanceof Uint16Array && a.normalized && a.itemSize === 4) return a;
  const out = new Uint16Array(count * 4).fill(65535);
  if (a) for (let i = 0; i < count; i++) for (let c = 0; c < Math.min(4, a.itemSize); c++) out[i * 4 + c] = Math.round(a.getComponent(i, c) * 65535);
  return new THREE.BufferAttribute(out, 4, true);
}

// the distances to the arrises (blender/bake.py _edge, metres) as 16-bit normalized / 128 m (2 mm); 1 (none) where a
// mesh has none
function edgeU16(a, count) {
  if (a && a.array instanceof Uint16Array && a.normalized && a.itemSize === 4) return a;
  const out = new Uint16Array(count * 4).fill(65535);
  if (a) for (let i = 0; i < count; i++) for (let c = 0; c < Math.min(4, a.itemSize); c++) out[i * 4 + c] = Math.round(Math.min(Math.max(a.getComponent(i, c) / 128, 0), 1) * 65535);
  return new THREE.BufferAttribute(out, 4, true);
}

// an indexed geometry's triangles by the chunk their centroid falls in (x, z), each piece with only its own corners
function splitByChunk(g, chunk) {
  const idx = g.index.array, pos = g.attributes.position.array, tris = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    let x = 0, z = 0;
    for (let k = 0; k < 3; k++) { x += pos[idx[t + k] * 3]; z += pos[idx[t + k] * 3 + 2]; }
    const key = Math.floor(x / 3 / chunk) + '|' + Math.floor(z / 3 / chunk);
    if (!tris.has(key)) tris.set(key, []);
    tris.get(key).push(t);
  }
  const out = [];
  for (const [key, ts] of tris) {
    const map = new Map(), from = [], index = new Uint32Array(ts.length * 3);
    ts.forEach((t, i) => { for (let k = 0; k < 3; k++) {
      const v = idx[t + k];
      if (!map.has(v)) { map.set(v, from.length); from.push(v); }
      index[i * 3 + k] = map.get(v);
    } });
    const p = new THREE.BufferGeometry();
    for (const [n, a] of Object.entries(g.attributes)) {
      const s = a.itemSize, arr = new a.array.constructor(from.length * s);
      from.forEach((v, i) => { for (let c = 0; c < s; c++) arr[i * s + c] = a.array[v * s + c]; });
      p.setAttribute(n, new THREE.BufferAttribute(arr, s, a.normalized));
    }
    p.setIndex(new THREE.BufferAttribute(index, 1));
    out.push([key, p]);
  }
  return out;
}

// Merge every mesh under root into one mesh per (material, chunk); chunk 0: one per material. A mesh goes to the chunk
// of its middle; split: a mesh wider than two chunks is cut by triangle first (the town's kerbs and road paint are one
// mesh each from the rotary to the campus: unsplit, they were drawn wherever one stood on the campus)
// lib: the material library, to draw the plain colours with one material (MaterialLibrary.solid)
// A mesh at the origin (nearly all of the cells'): its geometry as clone() + applyMatrix4(identity) leaves it, the
// normals made unit as that does, without copying the rest (the copies and the matrix were ~0.25 s of the loading)
const IDENTITY = new THREE.Matrix4();
function placedGeometry(o) {
  const src = o.geometry, n = src.attributes.normal;
  if (!o.matrixWorld.equals(IDENTITY) || (n && (n.isInterleavedBufferAttribute || !(n.array instanceof Float32Array) || n.itemSize !== 3))) {
    const g = src.clone();
    g.applyMatrix4(o.matrixWorld);
    return g;
  }
  const g = new THREE.BufferGeometry();
  for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
  g.setIndex(src.index);
  if (n) {
    const a = n.array, u = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1], z = a[i + 2], k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      u[i] = x * k; u[i + 1] = y * k; u[i + 2] = z * k;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(u, 3, n.normalized));
  }
  return g;
}

// Town and initial load run straight through. For cells arriving during play, let the
// renderer take a turn between source meshes and between material buckets.
export function mergeStatic(root, options) {
  const steps = mergeSteps(root, options);
  let step;
  do { step = steps.next(); } while (!step.done);
  return step.value;
}

export async function mergeStaticInSlices(root, options, pause) {
  const steps = mergeSteps(root, options);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
    const wait = pause();
    if (wait) await wait;
  }
}

// families: the tiled materials of one texture set drawn as one (materials.js familyOf), baked if any of them is,
// and the two-sided plain colours with the plain ones (materials.js solidOf)
function* mergeSteps(root, { chunk = 160, castShadow = true, receiveShadow = true, name = 'static', split = false, lib = null, families = false } = {}) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  const box = new THREE.Box3(), c = new THREE.Vector3();
  const famOf = new Map(), fams = new Map();      // material -> its family; key -> { baked, edge, mat }
  if (families && lib) {
    root.traverse((o) => {
      if (!o.isMesh || famOf.has(o.material) || lib.solidOf(o.material, true)) return;
      const f = lib.familyOf(o.material);
      famOf.set(o.material, f);
      if (!f) return;
      const F = fams.get(f.key) ?? fams.set(f.key, { baked: false, edge: false, f }).get(f.key);
      F.baked ||= f.baked; F.edge ||= f.edge;
    });
    for (const F of fams.values()) F.mat = lib.family(F.f, F.baked, F.edge);
  }
  const sources = [];
  root.traverse((o) => { if (o.isMesh) sources.push(o); });
  for (const o of sources) {
    const g = placedGeometry(o);
    for (const k of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv', 'color', 'bake', 'edge'].includes(k)) g.deleteAttribute(k);
    }
    const n = g.attributes.position.count;
    const plain = lib?.solidOf(o.material, families);
    const fm = !plain && famOf.get(o.material), F = fm && fams.get(fm.key);
    const mat = plain ? lib.solid(!!o.material.userData.baked, plain.side === THREE.DoubleSide) : F ? F.mat : o.material;
    const baked = F ? F.baked : !!o.material.userData.baked;
    if (plain) g.setAttribute('solid', solidAttr(plain, n));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    if (F) {
      // (the UVs to the family's tile: its texture repeats 1 / tile a unit of UV)
      const k = fm.repeat / F.f.repeat, uv = g.attributes.uv, out = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { out[i * 2] = uv.getX(i) * k; out[i * 2 + 1] = uv.getY(i) * k; }
      g.setAttribute('uv', new THREE.BufferAttribute(out, 2));
      g.setAttribute('tone', toneAttr(fm, n));
      if (baked) g.setAttribute('wear', wearAttr(fm, n));
    }
    const bakedHere = F ? fm.baked : baked;    // (an unbaked member of a baked family: open, under no ledge, unworn)
    if (baked) g.setAttribute('bake', bakeU16(bakedHere ? g.attributes.bake : null, n));
    else if (g.attributes.bake) g.deleteAttribute('bake');
    if (baked) g.setAttribute('edge', edgeU16(!F || fm.edge ? g.attributes.edge : null, n));
    else if (g.attributes.edge) g.deleteAttribute('edge');
    if (o.material.vertexColors) {
      if (!g.attributes.color) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
      else if (g.attributes.color.itemSize === 4) {
        const c4 = g.attributes.color, c3 = new Float32Array(c4.count * 3);
        for (let i = 0; i < c4.count; i++) { c3[i * 3] = c4.getX(i); c3[i * 3 + 1] = c4.getY(i); c3[i * 3 + 2] = c4.getZ(i); }
        g.setAttribute('color', new THREE.Float32BufferAttribute(c3, 3));
      }
    } else if (g.attributes.color) g.deleteAttribute('color');
    // keep the index (mergeGeometries needs all or none indexed): the Blender meshes share ~1/3 of their corners,
    // so de-indexing would cost 1.5x the vertices on the GPU and in every pass
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    if (chunk) box.setFromBufferAttribute(g.attributes.position).getCenter(c);
    // (by material object: a building's own weathering makes a second copy of a library material, same name)
    const mk = mat.name + '#' + mat.id;
    const pieces = !chunk ? [['', g]]
      : split && Math.max(box.max.x - box.min.x, box.max.z - box.min.z) > 2 * chunk ? splitByChunk(g, chunk).map(([k, p]) => ['|' + k, p])
      : [['|' + Math.floor(c.x / chunk) + '|' + Math.floor(c.z / chunk), g]];
    for (const [ck, p] of pieces) {
      const key = mk + ck;
      if (!buckets.has(key)) buckets.set(key, { mat, geos: [] });
      buckets.get(key).geos.push(p);
    }
    yield;
  }
  const group = new THREE.Group();
  group.name = name;
  for (const [key, { mat, geos }] of buckets) {
    const merged = mergeGeometries(geos, false);
    if (!merged) { console.warn('mergeStatic: could not merge', key); continue; }
    merged.computeBoundingSphere();
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = castShadow && !mat.name.startsWith('glass');
    m.receiveShadow = receiveShadow;
    m.name = key;
    group.add(m);
    yield;
  }
  return group;
}

// An object that never moves, nor anything under it (the halls' and landmarks' cells, the placed kits): its matrices
// worked out once and left out of the frame's update. three walks the whole scene graph every frame, and
// matrixWorldAutoUpdate does not stop it at a subtree. Whatever is added under it later must stand where it was
// made (at the origin, as mergeStatic's meshes do)
const STILL = function () {};
export function holdStill(o) {
  o.updateMatrixWorld(true);
  o.updateMatrixWorld = STILL;
}

// ---------------------------------------------------------------------------- instancing
function instanced(geo, mat, capacity, castShadow) {
  const im = new THREE.InstancedMesh(geo, mat, capacity);
  im.count = 0;
  im.castShadow = castShadow;
  im.receiveShadow = true;
  im.frustumCulled = false;
  return im;
}

// the attributes a geometry has, as mergeGeometries needs them alike
const attrSig = (g) => (g.index ? 'i' : '') + Object.keys(g.attributes).sort().map((k) => {
  const a = g.attributes[k];
  return `${k}:${a.itemSize}:${a.normalized}:${a.array.constructor.name}`;
}).join(',') + '|' + Object.keys(g.morphAttributes).join(',');

// A "kit" is a loaded GLB whose meshes become InstancedMesh parts sharing one transform list.
// mat: the material the parts draw with, for each library material (the forest's near trees take their own copies)
// The meshes that draw with one material are one part (a car's tyres, rims and trim with the body's: 28 parts → 13,
// and every part is a draw call each frame), in the order of their first mesh.
export class InstancedKit {
  constructor(gltfScene, lib, capacity, { shadows = true, colors = false, mat = (m) => lib.instanced(m), name = '' } = {}) {
    this.parts = [];
    gltfScene.updateMatrixWorld(true);
    const same = new Map();          // material -> attributes -> geometries
    const order = [];
    gltfScene.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      const m = mat(o.material), sig = attrSig(g);
      const bySig = same.get(m) || same.set(m, new Map()).get(m);
      if (!bySig.has(sig)) { bySig.set(sig, []); order.push([m, sig]); }
      bySig.get(sig).push(g);
    });
    for (const [m, sig] of order) {
      const geos = same.get(m).get(sig);
      const g = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
      if (g) {
        if (g !== geos[0]) for (const q of geos) q.dispose();
        this.parts.push(instanced(g, m, capacity, shadows));
      } else for (const q of geos) this.parts.push(instanced(q, m, capacity, shadows));     // (could not merge)
    }
    if (name) for (const p of this.parts) p.name = name;        // (the kit's model: what a frame's draws are counted by)
    this.capacity = capacity;
    this.count = 0;
    this.colors = colors;
  }
  add(matrix, color) {
    if (this.count >= this.capacity) return -1;
    for (const p of this.parts) {
      p.setMatrixAt(this.count, matrix);
      if (color && ((this.colors && p.material.name === 'car_paint') || p.material.name === 'cloth')) p.setColorAt(this.count, color);
    }
    return this.count++;
  }
  set(i, matrix) {
    for (const p of this.parts) p.setMatrixAt(i, matrix);
  }
  // bounds: only for kits placed once (the forest re-commits as you walk; its parts are never frustum culled)
  commit(bounds = true) {
    for (const p of this.parts) {
      p.count = this.count;
      p.instanceMatrix.needsUpdate = true;
      if (p.instanceColor) p.instanceColor.needsUpdate = true;
      if (bounds) p.computeBoundingSphere();
    }
  }
  addTo(parent) {
    for (const p of this.parts) parent.add(p);
  }
}

// ---------------------------------------------------------------------------- view culling of the kits
// The kits placed once (shrubs, props, parked cars), the forest's near trees and impostors and the far hills' trees are
// an InstancedMesh per part over the whole campus (or the whole ring of hills), drawn whole whatever the view: never
// frustum culled, as their bounds are always in view. A KitCuller packs only the instances in view to the front of
// their buffers: those whose bounding sphere meets a frustum TURN wider than the camera's on every side and PAD metres
// out, worked out again once the camera has turned or moved past those margins (and the buffers sent again only when
// that changed what is in view). A part with none in view is hidden (three draws an InstancedMesh of count 0 too).
// A kit may have a lighter model for the instances farther than some distance, and lighter ones still for those
// farther than a second and a third distance (the parked cars).
// shadowPass(on): the full sets, from buffers of their own, for the static shadow cache (shadows.js). That pass runs
// inside the frame's render, after three has sent the culled buffers up and before it draws them, and three sends an
// InstancedMesh's buffer at most once a render: refilling the culled buffers there (and culling again after) left the
// frame drawing the first instances of the full list (shrubs and trees in view gone for a frame, others far off shown).
// whole(): the full sets in the culled buffers, until the next update() (the sun-shadow bake).
const TURN = 6 * Math.PI / 180, PAD = 2.5;
const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _c = new THREE.Vector3(), _mm = new THREE.Matrix4();

// parts sharing one transform list: one buffer for all of them (one upload), a copy of the full list to pack from
// (a buffer of its own too, for shadowPass; three makes it on the GPU only once something draws from it)
function packed(parts) {
  const M = parts[0].instanceMatrix, cap = M.count;
  for (const p of parts) p.instanceMatrix = M;
  M.setUsage(THREE.DynamicDrawUsage);
  for (const p of parts) p.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  // [the part's attribute, the full list, that list's attribute, the part]
  const colors = parts.filter((p) => p.instanceColor).map((p) => {
    const src = new Float32Array(cap * 3);
    return [p.instanceColor, src, new THREE.InstancedBufferAttribute(src, 3), p];
  });
  const all = new Float32Array(cap * 16);
  return { parts, M, all, allM: new THREE.InstancedBufferAttribute(all, 16), colors, idx: new Uint32Array(cap), shown: 0 };
}

export class KitCuller {
  constructor() {
    this.sets = [];
    this.cam = new THREE.PerspectiveCamera();
    this.frustum = new THREE.Frustum();
    this.at = new THREE.Vector3(1e9, 0, 0);
    this.q = new THREE.Quaternion();
    this.lens = '';
    this.full = true;            // every set drawn whole (until the first update)
    this.enabled = true;
    this.cover = null;           // what the town's houses hide besides (towncover.js), set by lateparts.js on phones
  }

  // parts: InstancedMeshes sharing one transform list (an InstancedKit's parts, or an impostor's mesh), the first
  // parts[0].count of it in place; bounds: their joint bounding sphere in the model frame (or the parts' boxes');
  // far: the parts of a lighter model placed alike, drawn for the instances farther than dist from the camera;
  // far2, dist2: those of a lighter one still, farther than dist2 (far3, dist3: and again); max: none drawn farther
  // than this (0: no limit;
  // the phones' parked cars).
  // Returns the set, for refill() when the list changes (the forest's as you walk)
  add(parts, { bounds = null, far = null, dist = 0, far2 = null, dist2 = 0, far3 = null, dist3 = 0, max = 0 } = {}) {
    let ks = bounds;
    if (!ks) {
      const box = new THREE.Box3();
      for (const p of parts) { if (!p.geometry.boundingBox) p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox); }
      ks = box.getBoundingSphere(new THREE.Sphere());
    }
    const cap = parts[0].instanceMatrix.count;
    const s = { near: packed(parts), far: far && packed(far), far2: far2 && packed(far2), far3: far3 && packed(far3),
      d2: dist * dist, d22: far2 ? dist2 * dist2 : Infinity, d32: far3 ? dist3 * dist3 : Infinity,
      m2: max * max, n: 0, ks, sph: new Float32Array(cap * 4),
      valid: false, dirty: false };
    this.sets.push(s);
    this.refill(s);
    return s;
  }

  // the set's list as its buffers hold it now (parts[0].count of them, just written and sent whole): drawn whole
  // until the next update() culls it
  refill(s) {
    const n = s.n = s.near.parts[0].count, { sph, ks } = s;
    for (const d of [s.near, s.far, s.far2, s.far3]) {
      if (!d) continue;
      d.all.set(d.M.array.subarray(0, n * 16));
      for (const [attr, src] of d.colors) src.set(attr.array.subarray(0, n * 3));
    }
    const all = s.near.all;
    for (let i = 0; i < n; i++) {
      _mm.fromArray(all, i * 16);
      _c.copy(ks.center).applyMatrix4(_mm);
      sph[i * 4] = _c.x; sph[i * 4 + 1] = _c.y; sph[i * 4 + 2] = _c.z;
      sph[i * 4 + 3] = ks.radius * _mm.getMaxScaleOnAxis();
    }
    const d = s.near;
    for (const p of d.parts) p.visible = true;
    this._send(d.M, n * 16);                           // (all of it: a hidden part's last range may be pending)
    this._send(d.allM, n * 16);
    for (const [attr, , allC] of d.colors) { this._send(attr, n * 3); this._send(allC, n * 3); }
    d.shown = n;
    this._hide(s.far);
    this._hide(s.far2);
    this._hide(s.far3);
    s.valid = false;
    s.dirty = true;
  }

  // camera: the view about to be drawn
  update(camera, force = false) {
    if (!this.enabled) return;
    camera.updateMatrixWorld();
    camera.matrixWorld.decompose(_p, _q, _c);
    const lens = `${camera.fov},${camera.aspect},${camera.zoom},${camera.near},${camera.far}`;
    if (!force && !this.full && lens === this.lens && _p.distanceTo(this.at) < PAD && _q.angleTo(this.q) < TURN * 0.8) {
      for (const s of this.sets) if (s.dirty) this._cull(s);     // (a list refilled since)
      return;
    }
    this.at.copy(_p);
    this.q.copy(_q);
    this.lens = lens;
    // the camera's frustum, TURN wider each way
    const c = this.cam;
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.zoom, th = tv * camera.aspect;
    const v = Math.min(Math.atan(tv) + TURN, 1.5), h = Math.min(Math.atan(th) + TURN, 1.5);
    c.fov = THREE.MathUtils.radToDeg(v * 2);
    c.aspect = Math.tan(h) / Math.tan(v);
    c.near = camera.near;
    c.far = camera.far;
    c.updateProjectionMatrix();
    _mm.multiplyMatrices(c.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(_mm);
    for (const s of this.sets) this._cull(s);
    this.full = false;
  }

  // on: every instance drawn, in the full model, from the full lists' buffers; off: back to the culled buffers as
  // they were (untouched meanwhile, so what three sent of them before the shadow pass is what the frame draws)
  shadowPass(on) {
    for (const s of this.sets) {
      const d = s.near;
      for (const p of d.parts) {
        p.instanceMatrix = on ? d.allM : d.M;
        p.count = on ? s.n : d.shown;
        p.visible = p.count > 0;
      }
      for (const [attr, , allC, p] of d.colors) p.instanceColor = on ? allC : attr;
      for (const f of [s.far, s.far2, s.far3]) if (f) for (const p of f.parts) p.visible = !on && f.shown > 0;
    }
  }

  // every instance drawn, in the full model, from the culled buffers (update() culls again)
  whole() {
    for (const s of this.sets) {
      const d = s.near, n = s.n;
      for (const p of d.parts) p.visible = true;
      this._hide(s.far);
      this._hide(s.far2);
      this._hide(s.far3);
      if (d.shown === n && !s.valid) continue;
      d.M.array.set(d.all.subarray(0, n * 16));
      for (const [attr, src] of d.colors) { attr.array.set(src.subarray(0, n * 3)); this._send(attr, n * 3); }
      this._send(d.M, n * 16);
      for (const p of d.parts) p.count = n;
      d.shown = n;
      s.valid = false;
    }
    this.full = true;
  }

  _cull(s) {
    const planes = this.frustum.planes, { sph, n, near, far, far2, far3, d2, d22, d32, m2 } = s;
    const ni = near.idx, fi = far?.idx, gi = far2?.idx, hi = far3?.idx, { x: cx, y: cy, z: cz } = this.at;
    const cover = this.cover?.on ? this.cover : null;
    s.dirty = false;
    let k = 0, f = 0, g = 0, h = 0, same = s.valid;
    for (let i = 0; i < n; i++) {
      const x = sph[i * 4], y = sph[i * 4 + 1], z = sph[i * 4 + 2], r = -(sph[i * 4 + 3] + PAD);
      let inside = true;
      for (let j = 0; j < 6; j++) {
        const { normal: nn, constant } = planes[j];
        if (nn.x * x + nn.y * y + nn.z * z + constant < r) { inside = false; break; }
      }
      if (!inside || (cover && cover.hidesBall(x, y, z, sph[i * 4 + 3]))) continue;
      const dd = (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2;
      if (m2 && dd > m2) continue;
      if (far3 && dd > d32) {
        if (hi[h] !== i) { hi[h] = i; same = false; }
        h++;
      } else if (far2 && dd > d22) {
        if (gi[g] !== i) { gi[g] = i; same = false; }
        g++;
      } else if (far && dd > d2) {
        if (fi[f] !== i) { fi[f] = i; same = false; }
        f++;
      } else {
        if (ni[k] !== i) { ni[k] = i; same = false; }
        k++;
      }
    }
    if (same && k === near.shown && (!far || f === far.shown) && (!far2 || g === far2.shown) && (!far3 || h === far3.shown)) return;
    this._pack(near, k);
    if (far) this._pack(far, f);
    if (far2) this._pack(far2, g);
    if (far3) this._pack(far3, h);
    s.valid = true;
  }

  // instances idx[0 .. k) of the full list to the front of the buffers
  _pack(d, k) {
    const dst = d.M.array, all = d.all, idx = d.idx;
    for (let j = 0; j < k; j++) { const i = idx[j]; dst.set(all.subarray(i * 16, i * 16 + 16), j * 16); }
    for (const [attr, src] of d.colors) {
      for (let j = 0; j < k; j++) { const i = idx[j]; attr.array.set(src.subarray(i * 3, i * 3 + 3), j * 3); }
      this._send(attr, k * 3);
    }
    this._send(d.M, k * 16);
    for (const p of d.parts) { p.count = k; p.visible = k > 0; }
    d.shown = k;
  }

  _hide(d) {
    if (!d) return;
    for (const p of d.parts) { p.count = 0; p.visible = false; }
    d.shown = 0;
  }

  _send(attr, len) {
    if (!len) return;                                  // (nothing drawn)
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, len);
    attr.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------- vegetation with impostor LOD
// Trees within nearDist of the LOD centre (the camera, or the ground point below a bird's-eye view) are the full
// models (those farther than TREE_MID from the camera drawn at a lighter one: treemid.js), the rest impostors lit by the
// scene (impostors.js), with a dithered cross-fade over the last FADE metres.
// culler: the KitCuller that draws only the ones in view of each (refilled as the lists change)
export class Forest {
  // mid: whether the lighter models can be made (treeMidReady)
  constructor(scene, renderer, lib, kits, trees, groundAt, culler = null, mid = false) {
    this.scene = scene;
    this.kits = kits;            // {species_variant: gltf.scene}
    this.lib = lib;
    this.items = [];             // {key, m4, x, z}: instance matrix and ground position (three XZ)
    const rnd = mulberry(42);
    for (const [sp, x, y, sc, rot] of trees) {
      const v = rnd() < 0.5 ? 0 : 1;
      const key = `${sp}_${v}`;
      if (!kits[key]) continue;
      const m4 = placeMatrix(new THREE.Matrix4(), x, groundAt(x, y) - 0.05, y, rot, sc);
      this.items.push({ key, m4, x, z: -y });
    }
    // near meshes
    this.near = {};
    this.mid = {};               // the same trees' lighter models (the culler shares the list out between the two)
    this.impostors = {};         // {key: Impostor} (its InstancedMesh: .im)
    this.culler = culler;
    this.culled = [];            // their sets in the culler
    const counts = countBy(this.items, (it) => it.key);
    for (const key of Object.keys(kits)) {
      if (!counts[key]) continue;
      const kit = new InstancedKit(kits[key], lib, counts[key], { mat: (m) => nearTreeMaterial(lib, m) });
      kit.addTo(scene);
      this.near[key] = kit;
      const imp = new Impostor(key, kits[key], counts[key]);
      scene.add(imp.im);
      this.impostors[key] = imp;
      if (!culler) continue;
      // (the impostor's quad turns to the camera round the crown centre: R across, quad.x .. quad.y up)
      const { box, quad } = imp, up = Math.max(-quad.x, quad.y);
      if (mid) {
        const far = this.mid[key] = new InstancedKit(treeMid(kits[key]), lib, counts[key], { shadows: false, mat: (m) => nearTreeMaterial(lib, m), name: `${key}_mid` });
        far.addTo(scene);
      }
      this.culled.push(culler.add(kit.parts, this.mid[key] ? { far: this.mid[key].parts, dist: TREE_MID } : {}), culler.add([imp.im], { bounds: new THREE.Sphere(new THREE.Vector3(0, box.w, 0), Math.hypot(box.x, up)) }));
    }
    this.renderImpostors(renderer);
    this.lastUpdate = new THREE.Vector3(1e9, 0, 0);
    this.lastNear = 0;
    this.nearDist = 230;
  }

  // (re)draw the impostor atlases from the tree models, e.g. after a season change swapped the leaf textures
  renderImpostors(renderer) {
    renderImpostors(renderer, Object.values(this.impostors));
  }
  // ... of these kits only (keys: species_variant), e.g. once their late textures are in (main.js)
  renderImpostorsOf(renderer, keys) {
    renderImpostors(renderer, keys.map((k) => this.impostors[k]).filter(Boolean));
  }

  update(camPos, force = false) {
    if (!force && this.nearDist === this.lastNear && camPos.distanceToSquared(this.lastUpdate) < 64) return;
    this.lastUpdate.copy(camPos);
    this.lastNear = this.nearDist;
    // (the cross-fade's centre moves with the sorting: both forms in the FADE metres inside nearDist)
    LOD.value.set(camPos.x, camPos.z, this.nearDist, FADE);
    const nearIn = this.nearDist ** 2, impOut = Math.max(0, this.nearDist - FADE) ** 2;
    for (const k in this.near) this.near[k].count = 0;
    const ic = {};
    for (const k in this.impostors) ic[k] = 0;
    for (const it of this.items) {
      const d2 = (it.x - camPos.x) ** 2 + (it.z - camPos.z) ** 2;
      if (d2 < nearIn) {
        const kit = this.near[it.key];
        this.mid[it.key]?.set(kit.count, it.m4);
        kit.set(kit.count++, it.m4);
      }
      if (d2 > impOut) this.impostors[it.key].im.setMatrixAt(ic[it.key]++, it.m4);
    }
    for (const k in this.near) this.near[k].commit(false);
    for (const k in this.impostors) {
      const { im } = this.impostors[k];
      im.count = ic[k];
      im.instanceMatrix.needsUpdate = true;
    }
    for (const s of this.culled) this.culler.refill(s);
  }
}
