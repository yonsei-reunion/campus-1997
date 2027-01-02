// The halls and landmarks in cells (tools/split_glb.mjs: campus_buildings.glb and campus_landmarks.glb cut into a file
// for each 160 m cell, a hall whole in the cell of its centre, plus a base file of each with what has to be there
// wherever the walk starts). The loading screen waits for the base files and the cells within NEAR_R of the gate; the
// rest come down while the title card is up and as the walk goes on, the nearest to the view first, each set in once
// its textures are in and its shaders compiled.
// Without the cells (a tree whose GLBs were never split: vite.config.js splits them when it starts), the two whole
// files are the base.
import * as THREE from 'three';
import { loadGLB, prefetch, glbMaterials, bindMaterials, mergeStatic, mergeStaticInSlices } from './world.js';
import { drapeTerrain } from './terrain.js';
import { texturesReady } from './materials.js';
import { cellStandIn, FAR_IN, FAR_OUT } from './farlod.js';
import { compileLate, paintTurn } from './warmup.js';
import { ev } from './gpulog.js';
import { versioned } from './util.js';

// A phone short of memory (util.js LITE) never has the cells past its reach to make their stand-ins from: it takes
// them made already (tools/far_cells.mjs, while they match the GLBs: vite.config.js farFresh), each cell's within
// LITE_FAR of the view, shown while the cell itself is not in (liteFar)
const FAR_CELLS = __FAR_CELLS__;
const LITE_FAR = 1000;

export const NEAR_R = 250;                // m from the gate (and from wherever the walk is set down) to the cell's box
const AHEAD = 3;                          // download ahead of the one cell being assembled
const START_FILES = 6;                    // enough for 제1공학관; bound speculative requests at distant halls
const SLICE = 3;                          // ms shared by merging and preparing the far models

export async function chunkIndex(models, json) {
  try {
    const ix = await json(models + 'campus/chunks.json');
    return { ...ix, dir: models + 'campus/' };
  } catch {
    return { cell: 0, dir: models, files: ['buildings', 'landmarks'].map((kind) => ({ file: `campus_${kind}.glb`, kind, cell: null, bytes: 1 })) };
  }
}

// m on the ground from campus (x, y) to a file's box (three x, z: z = -y); a base file is everywhere
const away = (f, x, y) => (f.cell ? Math.hypot(Math.max(f.box[0] - x, 0, x - f.box[2]), Math.max(f.box[1] + y, 0, -y - f.box[3])) : 0);

// the URLs of the files within r of (x, y): before the material library is up, to ask for their bytes (the list names
// the gate, campus.json's spawn, so that this need not wait for campus.json)
export const nearUrls = (ix, [x, y], r = NEAR_R) => ix.files.filter((f) => away(f, x, y) <= r).map((f) => ix.dir + f.file);

export class CampusChunks {
  // terrainMat: the raised ground's meshes draw with it (terrain.js drapeTerrain)
  constructor(index, { lib, scene, terrainMat }) {
    this.lib = lib;
    this.scene = scene;
    this.terrainMat = terrainMat;
    this.files = index.files.map((f) => ({ ...f, url: index.dir + f.file, asked: false, p: null, in: false }));
    this.groups = {};
    this.view = new THREE.Frustum();
    this.clip = new THREE.Matrix4();
    this.hidden = [];
    this.parts = [];              // the meshes drawn in the place of some of them (towncover.js shows)
    this.cover = null;            // what the town's houses hide besides (towncover.js), set by lateparts.js on phones
    this.coverable = [];          // the scene's other big meshes to try against it (the ground's tiles, 백양로,
                                  // the banners, the town's own houses)
    this.movers = [];             // the cars that go about: { root, len }
    for (const kind of ['buildings', 'landmarks']) {
      const g = this.groups[kind] = new THREE.Group();
      g.name = kind;
      scene.add(g);
    }
    // from the base files: the walked surfaces of the flights and the amphitheater, the raised ground's meshes
    this.stairWalk = [];
    this.overWalk = [];           // the footbridges' (walk_over): the walker's only, nothing is set down on them
    this.amph = [];
    this.drapes = [];
    this.late = false;            // set in from now on: compiled and textured first, then onAdd
    this.onPrepare = null;        // (group) for each file set in late, before its shaders are compiled: their patches
    this.onAdd = null;            // (meshes) once it is in: the walker's walls, the shadows
    this.onDrop = null;           // (meshes) a cell taken out again (stream's `keep`): out of the walls, the shadows
    this.lean = false;            // the page's copies of what only the GPU reads let go once they are up (_lean)
    this.serial = false;          // ensure() sets its files in one after the other, not all at once (a phone's memory)
    this.hold = null;             // a promise stream() waits for before its next cell (lateparts.js: the town coming in)
    this.arrivals = new Set();
    this.deadline = 0;
    this.pause = () => {
      if (performance.now() < this.deadline) return null;
      return this.turn ??= paintTurn().then(() => {
        this.deadline = performance.now() + SLICE;
        this.turn = null;
      });
    };
    this.renderer = null;
    this.camera = null;
    this.left = this.files.length;
    this.allIn = new Promise((r) => { this._allIn = r; });
    this.nearIn = new Promise((r) => { this._nearIn = r; });     // every cell within stream()'s reach, the first time
    // the cells' stand-ins from far off (farlod.js): made one at a time once startFar() is called (after the loading
    // screen: the textures' means need the images), swapped in by distance in updateLod()
    this.farQueue = [];
    this.farOn = false;
    this.farBusy = false;
    this.lodOff = false;          // every cell drawn whole (tools/bake_sun_shadows.mjs)
  }

  get farDone() { return !this.farBusy && !this.farQueue.length; }

  startFar() {
    this.farOn = true;
    this._nextFar();
  }

  _nextFar() {
    if (!this.farOn || this.farBusy || !this.farQueue.length) return;
    this.farBusy = true;
    const f = this.farQueue.shift();
    (async () => {
      for (let tries = 0; tries < 20; tries++) {
        await texturesReady(f.meshes);
        try {
          const r = await cellStandIn(f.meshes, this.lib, f.file, this.pause, f.err);
          if (r) {
            this.onPrepare?.(r.group);
            this.groups[f.kind].add(r.group);
            f.far = { ...r, on: false };
          }
          return;
        } catch (e) {
          if (e.message !== 'later') throw e;
          await new Promise((ok) => setTimeout(ok, 1000));
        }
      }
    })().catch((e) => console.warn('campus cell stand-in', f.file, e))
      .finally(() => { this.farBusy = false; setTimeout(() => this._nextFar(), 0); });
  }

  // each cell drawn whole, or as its stand-in past FAR_IN m from the camera (pos: three's frame); the height over the
  // halls' roofs counts too (the bird's-eye view); a cell with its own `near` past that many (tools/split_glb.mjs)
  updateLod(pos) {
    const x = pos.x, y = -pos.z, up = Math.max(0, pos.y - 80);
    for (const f of this.files) {
      const st = f.far;
      if (!st) continue;
      const d = Math.hypot(away(f, x, y), up);
      const on = !this.lodOff && (f.near ? d > (st.on ? f.near - 4 : f.near) : st.on ? d > FAR_OUT : d > FAR_IN);
      if (on === st.on) continue;
      st.on = on;
      st.group.visible = on;
      for (const m of st.shown) m.visible = !on;
    }
  }

  get loaded() { return this.left === 0; }

  // Skip entire branches in the view pass. The cell's grid square can be much
  // smaller than its buildings. Use the union of the actual mesh bounds instead.
  cull(camera) {
    this.clip.copy(camera.projectionMatrix);
    // Leave room for post.js's subpixel jitter.
    this.clip.elements[0] *= 0.98;
    this.clip.elements[5] *= 0.98;
    this.view.setFromProjectionMatrix(this.clip.multiply(camera.matrixWorldInverse));
    for (const f of this.files) {
      if (!f.group?.visible || this.view.intersectsSphere(f.bounds)) continue;
      this._hide(f.group);
    }
    if (!this.cover?.on) return;
    this.cover.aim(camera);
    for (const list of [this.groups.buildings.children, this.groups.landmarks.children, this.coverable]) {
      for (const o of [...list]) {                // (a copy: shows() adds meshes beside these)
        if (!o.visible || o.userData.squares) continue;
        if (this.cover.hides(o, this.view)) this._hide(o);
        else {
          const part = this.cover.shows(o, this.view);
          if (part) { this._hide(o); part.visible = true; this.parts.push(part); }
        }
      }
    }
    for (const { root, len } of this.movers) {
      const p = root.position;
      if (root.visible && root.parent && this.cover.hidesBall(p.x, p.y + 1.5, p.z, len / 2 + 2)) this._hide(root);
    }
  }

  _hide(o) {
    o.visible = false;
    this.hidden.push(o);
  }

  // Static shadows include offscreen walls. Restore visibility after drawing so
  // picking, the shadow bake and other cameras see the whole campus too.
  shadowPass(on) {
    for (const g of this.hidden) g.visible = on;
  }

  restore() {
    this.shadowPass(true);
    this.hidden.length = 0;
    for (const p of this.parts) p.visible = false;
    this.parts.length = 0;
  }

  // the files within r of any of the points (campus x, y), the base ones with them
  near(points, r = NEAR_R) {
    return this.files.filter((f) => !f.cell || points.some(([x, y]) => away(f, x, y) <= r));
  }

  // world.js keeps the promises until loadGLB. Leave f.asked false so ask() still
  // starts the material lookups once the loading screen is gone.
  prefetchAt(x, y) {
    const files = this.near([[x, y]]).filter((f) => !f.asked).sort((a, b) => away(a, x, y) - away(b, x, y));
    prefetch(files.slice(0, START_FILES).map((f) => f.url), 'low');
  }

  // their bytes asked for, and their materials' textures as soon as each file's JSON is in
  ask(files, priority = 'auto') {
    const fresh = files.filter((f) => !f.asked);
    if (!fresh.length) return;
    prefetch(fresh.map((f) => f.url), priority);
    for (const f of fresh) {
      f.asked = true;
      glbMaterials(f.url).then((names) => { for (const n of names) if (this.lib.defs[n]) this.lib.get(n); });
    }
  }

  // Parse and place once. A destination need not wait for a background merge.
  load(f) {
    if (f.p) return f.p;
    this.ask([f]);
    f.p = loadGLB(f.url).then((g) => this._place(f, g)).catch((e) => console.warn('campus cell', f.file, e));
    return f.p;
  }

  // every file within r of (x, y) set in; null if they all are already, else a promise of it (the nearest first)
  ensure(x, y, r = NEAR_R) {
    const want = this.near([[x, y]], r).filter((f) => !f.in).sort((a, b) => away(a, x, y) - away(b, x, y));
    if (!want.length) return null;
    for (const f of want) f.urgent = true;
    // (a phone short of memory: each parsed and merged before the next is, the nearest first; five at once at the
    // start of a flight, with the town coming in, closed an iPhone 13's page, 2026-12-16)
    const arrival = this.serial ? want.reduce((p, f) => p.then(() => this.load(f)), Promise.resolve()) : Promise.all(want.map((f) => this.load(f)));
    this.arrivals.add(arrival);
    return arrival.finally(() => this.arrivals.delete(arrival));
  }

  // Keep downloading ahead, but start only one background parse at a time. Recheck the
  // destination after each frame: ensure() may have taken over one of those files.
  // reach: only the cells within this many m of the view, the others when the view comes that near (a phone short of
  // memory, util.js LITE: the whole campus set in is some 65 files more than the loading screen's 14, and an iPhone
  // with 4 GB that had got through the loading screen lost its page a few seconds later, 2026-12-16). A cell never
  // set in has no stand-in from afar either (farlod.js): its halls come into view at `reach`.
  // keep: a cell farther than this from the view is taken out again (_drop), and comes back when the view does. The
  // title card's camera goes up 백양로 at 3 m/s, and a walk or a flight goes anywhere: with `reach` alone the cells
  // only added up, 52 of the 77 in after 160 s of the title card, and the page of an iPhone 13 was closed there every
  // minute or two (a real device, 2026-12-16; docs/tech/성능.md 「4 GB 아이폰」).
  async stream(focus, reach = Infinity, keep = Infinity) {
    for (;;) {
      await this.pause();
      while (this.arrivals.size) await Promise.all(this.arrivals);
      if (this.hold) await this.hold;
      const [x, y] = focus();
      if (keep < Infinity) for (const f of this.files) if (f.in && f.cell && !f.far && away(f, x, y) > keep) this._drop(f);
      const left = this.files.filter((f) => !f.p);
      const next = left.filter((f) => away(f, x, y) <= reach).sort((a, b) => away(a, x, y) - away(b, x, y));
      if (!next.length) {
        this._nearIn();
        if (!left.length) return;
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      this.ask(next.slice(0, AHEAD), 'low');
      await this.load(next[0]);
    }
  }

  // A phone short of memory (util.js LITE): the cells' stand-ins from a file (tools/far_cells.mjs), one at a time,
  // the nearest first, those within LITE_FAR of the view; each shown while its cell is not in (_place, _drop). Some
  // 14 MB on the GPU when all are in, where the cells themselves are 141 MB; their arrays let go once up there (none
  // is walked or hit: the walker's walls are the cells').
  async liteFar(dir, focus) {
    if (!FAR_CELLS) return;
    let ix;
    try { ix = await (await fetch(versioned(dir + 'index.json'))).json(); } catch { return; }
    for (;;) {
      await new Promise((r) => setTimeout(r, 500));
      if (this.arrivals.size) continue;
      const [x, y] = focus();
      const next = this.files.filter((f) => !f.lite && !f.in && ix.cells[f.file] && away(f, x, y) <= LITE_FAR)
        .sort((a, b) => away(a, x, y) - away(b, x, y))[0];
      if (!next) continue;
      try {
        const buf = await (await fetch(versioned(dir + next.file.replace(/\.glb$/, '.bin')))).arrayBuffer();
        next.lite = this._liteStandIn(next, ix.cells[next.file], buf);
      } catch (e) {
        console.warn('campus cell stand-in', next.file, e);
        next.lite = new THREE.Group();          // (not asked for again)
      }
    }
  }

  _liteStandIn(f, list, buf) {
    const group = new THREE.Group();
    group.name = 'far:' + f.file;
    const gone = function () { this.array = new this.array.constructor(0); };
    for (const m of list) {
      const geo = new THREE.BufferGeometry();
      const pos = new THREE.InterleavedBuffer(new Int16Array(buf, m.pos, m.n * 4), 4);
      const nrm = new THREE.InterleavedBuffer(new Int8Array(buf, m.nrm, m.n * 4), 4);
      geo.setAttribute('position', new THREE.InterleavedBufferAttribute(pos, 3, 0, true));
      geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(nrm, 3, 0, true));
      geo.setAttribute('solid', new THREE.BufferAttribute(new Uint16Array(buf, m.solid, m.n * 4), 4, true));
      if (m.bake !== null) geo.setAttribute('bake', new THREE.BufferAttribute(new Uint8Array(buf, m.bake, m.n * 4), 4, true));
      geo.setIndex(new THREE.BufferAttribute(m.i32 ? new Uint32Array(buf, m.idx, m.ni) : new Uint16Array(buf, m.idx, m.ni), 1));
      geo.computeBoundingSphere();
      geo.computeBoundingBox();                  // (for the town's houses, towncover.js: none to be had from an array let go)
      for (const a of [pos, nrm, geo.attributes.solid, geo.attributes.bake, geo.index]) a?.onUpload(gone);
      const mesh = new THREE.Mesh(geo, this.lib.solid(m.kind === 'baked'));
      mesh.name = `far|${m.kind}|${f.file}`;
      mesh.position.set(...m.mid);
      mesh.scale.setScalar(m.half);
      group.add(mesh);
    }
    this.onPrepare?.(group);
    this.groups[f.kind].add(group);
    group.updateMatrixWorld(true);              // (the cells' groups hold still: world.js holdStill)
    group.visible = !f.in;
    ev(`칸 ${f.file} 대역`);
    return group;
  }

  // A phone short of memory (util.js LITE): of a cell's vertices the page itself reads the positions and the index
  // alone (the walker's walls: a BVH, rays), 32 of the cells' 141 MB; the normals, texture coordinates and the three
  // painted attributes (bake, edge, solid) are for the GPU. Their arrays are let go once each is up there, an empty
  // one of the same kind in its place: a ray that hits the mesh reads no normal or uv from it then (nothing asks:
  // the game takes the point and the face). A context that is lost cannot be filled again from them.
  _lean(meshes) {
    for (const m of meshes) {
      for (const [name, a] of Object.entries(m.geometry.attributes)) {
        if (name !== 'position') a.onUpload(function () { this.array = new this.array.constructor(0); });
      }
    }
  }

  // A cell taken out of the scene and its geometry let go (the GPU's buffers, and the page's arrays with their BVH
  // once nothing holds the meshes: onDrop takes them out of the walker's walls). The materials are the library's and
  // stay, with their textures. The file is asked for again when the view comes back (from the browser's cache).
  _drop(f) {
    const meshes = f.meshes ?? [];
    this.onDrop?.(meshes);
    f.group?.removeFromParent();
    for (const m of meshes) { m.geometry.boundsTree = null; m.geometry.dispose(); }
    const q = this.farQueue.indexOf(f);
    if (q >= 0) this.farQueue.splice(q, 1);
    f.group = f.meshes = f.bounds = null;
    f.in = f.urgent = false;
    if (f.lite) f.lite.visible = true;
    f.p = null;
    this.left++;
    ev(`칸 ${f.file} 치움`);
  }

  async _place(f, gltf) {
    const root = gltf.scene, lib = this.lib;
    ev(`칸 ${f.file} 병합`);
    bindMaterials(root, lib, false, true);
    for (const m of drapeTerrain(root, this.terrainMat)) this.drapes.push(m);
    root.updateMatrixWorld(true);
    const amph = [], stairs = [], over = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const names = o.name + ((o.parent && o.parent.name) || '');
      if (/walk_stairs/.test(names)) stairs.push(o);
      else if (/walk_over/.test(names)) over.push(o);
      else if (/amphitheater/.test(names)) amph.push(o);
    });
    if (this.late && (amph.length || stairs.length || over.length)) console.warn('campus cell', f.file, 'has walked surfaces: they belong in the base file');
    for (const o of stairs) { o.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); o.removeFromParent(); this.stairWalk.push(o); }
    for (const o of over) { o.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); o.removeFromParent(); this.overWalk.push(o); }
    for (const m of amph) {                  // (drawn as they are, not merged: walked on)
      const w = m.matrixWorld.clone();
      m.removeFromParent();
      m.matrix.copy(w);
      m.matrix.decompose(m.position, m.quaternion, m.scale);
      m.castShadow = m.receiveShadow = true;
      this.amph.push(m);
    }
    // a cell's file: one mesh of each material (its own cell); a base file: in 160 m cells as before
    const options = { chunk: f.cell ? 0 : 160, name: f.file, lib };
    const merged = this.late && !f.urgent
      ? await mergeStaticInSlices(root, options, () => !f.urgent && this.pause())
      : mergeStatic(root, options);
    const meshes = [...merged.children];
    if (this.lean) this._lean(meshes);
    if (this.late) {
      this.onPrepare?.(merged);
      await texturesReady([merged]);
      ev(`칸 ${f.file} 컴파일`);
      if (this.renderer) await compileLate(this.renderer, merged, this.camera, this.scene);
    }
    ev(`칸 ${f.file} 놓음`);
    if (f.cell) {
      f.group = merged;
      f.bounds = new THREE.Sphere();
      for (const m of meshes) f.bounds.union(m.geometry.boundingSphere);
      this.groups[f.kind].add(merged);
    } else {
      for (const m of meshes) this.groups[f.kind].add(m);
    }
    f.in = true;
    if (f.lite) f.lite.visible = false;
    if (f.cell) { f.meshes = meshes; this.farQueue.push(f); this._nextFar(); }
    if (this.late) this.onAdd?.(meshes);
    if (--this.left === 0) this._allIn();
  }
}
