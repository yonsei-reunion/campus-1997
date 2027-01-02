// What 신촌's houses hide from a walker on its streets (docs/tech/성능.md 「신촌의 집에 가려진 캠퍼스」): the
// campus beyond the gate was drawn whole behind them, a million triangles of an iPhone's 1.3 M a frame.
//
// The houses are boxes (campus.json town.blocks), so a height map says where they are solid. From the camera, each of
// RAYS directions has a horizon: the steepest slope below which a line of sight ends in a house. What stands farther
// off and below the horizon over its whole width is not drawn.
//
// It must never hide a thing that shows, so everything is taken against the houses: the map is shrunk by GROW all
// round (a gap between two houses is that much wider for it, wide enough that the rays, 0.25° apart, cannot step over
// one within REACH), the camera may move SLACK (< GROW) before the horizon is worked out again, and heights lose the
// same. A block another mesh stands in for (a landmark, the church, one that went) hides nothing.
import * as THREE from 'three';

const GROW = 0.5, SLACK = 0.4, SUB = 8;             // m; m; samples a metre while the map is made
const RAYS = 1440, STEP = 0.5;
const BANDS = [60, 120, 200];                      // m: a horizon of the houses within each (what is hidden stands past it;
                                                   // nearer, a shop front set back in its box showed a tree's edge)
const REACH = BANDS.at(-1), MID = BANDS[0];
const TILE = 64;
const MAKE = 2;                                    // ms a frame for the meshes' parts (hides)
const STIR = 0.5;                                  // m: round a mesh's box, a tree's ball (what the wind stirs)
// 연세로, its side streets and 신촌 로터리's north side, with the houses REACH can meet from them (campus x, y)
export const AREA = [-330, -1000, 150, -430];
const NONE = -32768;
const TURN = Math.cos(6 * Math.PI / 180), WIDER = 0.66;      // (a phone upright sees 15° to a side: 22°)
const _dir = new THREE.Vector3(), _clip = new THREE.Matrix4();
const ROW = 8;                                      // a block's wall from here up: 연세로's rows (blender/town.py YRO_WALL)

// The rows' houses whose top storey stands back from their box (centres; tools/towncover_check.mjs names them: to be
// run again whenever the town's houses change)
const STEPPED = [[-108.5, -525.8], [-84.3, -899.6], [-76, -525.5], [-113.5, -853.1], [-109.5, -535.2]];

// {x0, y0, nx, ny, top, most (the highest of top)}: top[j * nx + i], the height (cm above the sea) up to which the metre square at (x0 + i,
// y0 + j) and GROW all round it are solid; NONE where they are not
export function solidMap(blocks, skip = new Set(), [x0, y0, x1, y1] = AREA) {
  const nx = x1 - x0, ny = y1 - y0, top = new Int16Array(nx * ny).fill(NONE);
  const m = GROW * SUB, w = TILE * SUB + 2 * m, fine = new Int16Array(w * w);
  const boxes = [];
  blocks.forEach((b, i) => {
    if (b[6] <= 0 || b[9] === 2 || skip.has(i)) return;
    const [cx, cy, L, W, a, base, lv] = b, c = Math.cos(a), s = Math.sin(a);
    const ex = (Math.abs(c) * L + Math.abs(s) * W) / 2, ey = (Math.abs(s) * L + Math.abs(c) * W) / 2;
    // (the shop rows' fronts are drawn one by one, blender/yrofront.py: up to 0.9 m lower, five of them set back above)
    const storey = b[12] ?? 3, less = b[7] < ROW ? 0 : STEPPED.some(([x, y]) => Math.abs(x - cx) < 1 && Math.abs(y - cy) < 1) ? storey + 0.2 : 1;
    boxes.push({ cx, cy, c, s, l: L / 2, w: W / 2, ex, ey, h: Math.floor((base + 0.3 + storey * lv - less) * 100) - 25 });
  });
  for (let ty = 0; ty < ny; ty += TILE) for (let tx = 0; tx < nx; tx += TILE) {
    const ox = x0 + tx - GROW, oy = y0 + ty - GROW, side = w / SUB;
    let any = false;
    fine.fill(NONE);
    for (const b of boxes) {
      if (b.cx + b.ex < ox || b.cx - b.ex > ox + side || b.cy + b.ey < oy || b.cy - b.ey > oy + side) continue;
      any = true;
      const i0 = Math.max(0, Math.floor((b.cx - b.ex - ox) * SUB)), i1 = Math.min(w - 1, Math.ceil((b.cx + b.ex - ox) * SUB));
      const j0 = Math.max(0, Math.floor((b.cy - b.ey - oy) * SUB)), j1 = Math.min(w - 1, Math.ceil((b.cy + b.ey - oy) * SUB));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dx = ox + (i + 0.5) / SUB - b.cx, dy = oy + (j + 0.5) / SUB - b.cy;
        if (Math.abs(dx * b.c + dy * b.s) > b.l || Math.abs(dy * b.c - dx * b.s) > b.w) continue;
        if (b.h > fine[j * w + i]) fine[j * w + i] = b.h;
      }
    }
    if (!any) continue;
    const n = SUB + 2 * m;
    for (let y = 0; y < TILE && ty + y < ny; y++) for (let x = 0; x < TILE && tx + x < nx; x++) {
      let h = 32767;
      for (let j = 0; j < n && h > NONE; j++) for (let i = 0; i < n; i++) h = Math.min(h, fine[(y * SUB + j) * w + x * SUB + i]);
      top[(ty + y) * nx + tx + x] = h;
    }
  }
  return { x0, y0, nx, ny, top, most: top.reduce((a, h) => Math.max(a, h), NONE) };
}

export class TownCover {
  constructor(map) {
    this.map = map;
    this.on = false;
    this.x = this.y = this.z = Infinity;             // (campus x, y; z: the height)
    this.stamp = 0;
    this.spent = 0;                                  // ms of this frame hides() has made parts for
    this.when = new Uint32Array(RAYS);               // the horizon a ray was last worked out for
    this.slope = BANDS.map(() => new Float32Array(RAYS));       // its slope with the houses within each of BANDS
    this.seen = new WeakMap();                       // hides()'s, of each mesh: { box, parts, stamp, hidden }
    this.turn = 0;                                   // aim()'s
    this.aimed = -1;
    this.dir = new THREE.Vector3();
    this.lens = [0, 0];
    this.wide = new THREE.Frustum();
    this.whole = false;                              // &skip=squares: no mesh cut for shows()
    this.making = null;                              // { o, work }: the mesh being cut for shows()
    this.split = new WeakMap();                      // shows()'s, of each mesh: squaresOf(), or null
  }

  // the camera (three's frame) of the frame to come, use: whether to hide anything at all; true if what is hidden
  // may have changed
  look(pos, use = true) {
    const x = pos.x, y = -pos.z, z = pos.y, was = this.on;
    this.spent = 0;
    if (use && was && Math.hypot(x - this.x, y - this.y, z - this.z) <= SLACK) return false;
    // (in the air over the map's houses or inside one: nothing)
    this.on = use && this._top(x, y) === NONE && x > this.map.x0 && y > this.map.y0
      && x < this.map.x0 + this.map.nx && y < this.map.y0 + this.map.ny;
    if (!this.on) return was;
    this.x = x; this.y = y; this.z = z;
    this.stamp++;
    return true;
  }

  _top(x, y) {
    const { x0, y0, nx, ny, top } = this.map, i = Math.floor(x - x0), j = Math.floor(y - y0);
    return i < 0 || j < 0 || i >= nx || j >= ny ? NONE : top[j * nx + i];
  }

  _ray(k) {
    const { x0, y0, nx, ny, top } = this.map, X = this.x - x0, Y = this.y - y0;
    const a = k * 2 * Math.PI / RAYS, c = Math.cos(a), s = Math.sin(a), z = (this.z + SLACK) * 100, most = this.map.most - z;
    let best = -Infinity, b = 0;                     // (cm a metre)
    for (let t = STEP; t <= REACH; t += t < 40 ? STEP : 2 * STEP) {
      while (t > BANDS[b]) this.slope[b++][k] = best / 100;
      if (best * t > most) break;                    // (no house is high enough to raise it from here on)
      const i = Math.floor(X + c * t), j = Math.floor(Y + s * t);
      if (i < 0 || j < 0 || i >= nx || j >= ny) break;
      const h = top[j * nx + i];
      if (h !== NONE && h - z > best * t) best = (h - z) / t;
    }
    while (b < BANDS.length) this.slope[b++][k] = best / 100;
    this.when[k] = this.stamp;
  }

  // below the horizon from azimuth a0 to a1 (radians, a1 >= a0), from `near` m on, up to the slope g
  _under(a0, a1, near, g) {
    if (near < MID + 1) return false;
    let b = BANDS.length - 1;
    while (near < BANDS[b] + 1) b--;
    const list = this.slope[b], d = RAYS / (2 * Math.PI);
    const k1 = Math.ceil(a1 * d);
    for (let k = Math.floor(a0 * d); k <= k1; k++) {
      const i = k < 0 ? k + RAYS : k >= RAYS ? k - RAYS : k;           // (a0, a1: within a turn of -π .. π)
      if (this.when[i] !== this.stamp) this._ray(i);
      if (list[i] <= g) return false;
    }
    return true;
  }

  // a ball (three's frame) wholly behind the houses
  hidesBall(x, y, z, r) {
    if (!this.on) return false;
    r += STIR;
    // (some thousands of trees a time: no Math.hypot, and the ends of its width only where its middle is hidden)
    const dx = x - this.x, dy = -z - this.y, d = Math.sqrt(dx * dx + dy * dy) - SLACK, up = y + r - this.z + SLACK;
    if (d - r < MID + 1) return false;
    const a = Math.atan2(dy, dx), g = up / (up > 0 ? d - r : d + r + 2 * SLACK);
    if (!this._under(a, a, d - r, g)) return false;
    const w = Math.asin(r / d);
    return this._under(a - w, a + w, d - r, g);
  }

  // a box (THREE.Box3, three's frame) wholly behind them
  hidesBox({ min, max }) {
    if (!this.on || !(min.x <= max.x)) return false;         // (a box of nothing: unknown)
    const { x, y } = this, y0 = -max.z, y1 = -min.z;
    const nx = Math.max(min.x - x, 0, x - max.x), ny = Math.max(y0 - y, 0, y - y1), near = Math.sqrt(nx * nx + ny * ny) - SLACK;
    if (near < MID + 1) return false;
    const mid = Math.atan2((y0 + y1) / 2 - y, (min.x + max.x) / 2 - x);
    let lo = 0, hi = 0, far = 0;
    for (const px of [min.x, max.x]) for (const py of [y0, y1]) {
      let a = Math.atan2(py - y, px - x) - mid;
      if (a > Math.PI) a -= 2 * Math.PI; else if (a < -Math.PI) a += 2 * Math.PI;
      lo = Math.min(lo, a); hi = Math.max(hi, a);
      far = Math.max(far, Math.sqrt((px - x) ** 2 + (py - y) ** 2));
    }
    const up = max.y - this.z + SLACK;
    return this._under(mid + lo, mid + hi, near, up / (up > 0 ? near : far + SLACK));
  }

  // a mesh or a group that never moves: its box, or else each of its parts (one 32 m square of the ground each: a
  // mesh right across the campus shows over a gap of the houses only where it is high enough just there)
  // view: the camera's frustum (what is out of it is left to three)
  hides(o, view) {
    if (!this.on) return false;
    let s = this.seen.get(o);
    if (!s) this.seen.set(o, s = { box: new THREE.Box3().setFromObject(o).expandByScalar(STIR), parts: null, stamp: 0, hidden: false });
    if (s.stamp === this.stamp) return s.hidden;
    if (!view.intersectsBox(s.box)) return false;
    s.hidden = this.hidesBox(s.box);
    if (!s.hidden) {
      // (the parts made for MAKE ms a frame, a mesh at the least. Till then it is drawn)
      if (!s.parts) {
        if (this.spent > MAKE) return false;
        const t = performance.now();
        s.parts = partBoxes(o);
        this.spent += performance.now() - t;
      }
      // (the part that showed is tried first the next time: it mostly shows still)
      const k = s.parts.findIndex((b) => !this.hidesBox(b));
      if (k > 0) [s.parts[0], s.parts[k]] = [s.parts[k], s.parts[0]];
      s.hidden = k < 0;
    }
    s.stamp = this.stamp;
    return s.hidden;
  }

  boxOf(o) { return this.seen.get(o).box; }          // (after hides())

  // before shows(), each frame: whether the squares are to be picked anew, for a new horizon or a view turned TURN away.
  // They are picked in a view that much wider, so that a head turned a little shows no gap
  aim(camera) {
    const e = camera.projectionMatrix.elements;
    camera.getWorldDirection(_dir);
    if (this.aimed === this.stamp && _dir.dot(this.dir) > TURN && e[0] === this.lens[0] && e[5] === this.lens[1]) return;
    this.aimed = this.stamp;
    this.dir.copy(_dir);
    this.lens = [e[0], e[5]];
    _clip.copy(camera.projectionMatrix);
    _clip.elements[0] *= WIDER; _clip.elements[5] *= WIDER;
    this.wide.setFromProjectionMatrix(_clip.multiply(camera.matrixWorldInverse));
    this.turn++;
  }

  // of a big mesh that shows only here and there (hides() was false): the mesh that draws just the squares of it that
  // show, or null for one drawn whole. It lies beside the big one, not drawn until then (chunks.js cull)
  shows(o, view) {
    if (!this.on || this.whole || !o.isMesh || !view.intersectsBox(this.seen.get(o).box)) return null;
    let s = this.split.get(o);
    if (s === undefined) {
      // (one at a time, MAKE ms a frame: the campus' biggest take some tens of ms. Till then it is drawn whole)
      this.making ??= { o, work: squaresOf(o) };
      const at = this.making;                       // (perhaps another, begun before and out of the view since)
      let got;
      do {
        if (this.spent > MAKE) return null;
        const t = performance.now();
        got = at.work.next();
        this.spent += performance.now() - t;
      } while (!got.done);
      this.making = null;
      this.split.set(at.o, got.value);
      if (at.o !== o) return null;
      s = got.value;
    }
    if (!s) return null;
    if (s.stamp !== this.turn) {
      s.stamp = this.turn;
      let n = 0, same = true;
      for (const q of s.squares) {
        const on = this.wide.intersectsBox(q.box) && !this.hidesBox(q.box);
        if (on !== q.on) { q.on = on; same = false; }
        if (on) n++;
      }
      s.some = n < s.squares.length;
      if (s.some && !same) s.fill();
    }
    return s.some ? s.mesh : null;
  }
}

// A mesh cut by the 32 m squares its triangles' middles lie in: { squares: [{ box, on }], mesh, fill() }, where mesh has
// the same vertices and an index of its own, which fill() sets to the triangles of the squares that are on, in the order
// they had (of two at one depth the first drawn shows): one draw however many show. Null for one too small to be worth
// it, in one square, or see-through. Stops after every STINT triangles or vertices, to go on in another frame
const WHOLE_MAX = 2500, STINT = 2048;
function* squaresOf(o) {
  const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count;
  if (n / 3 < WHOLE_MAX || n / 3 > PARTS_MAX || o.isInstancedMesh || o.isSkinnedMesh || !o.parent || Array.isArray(o.material)
    || o.material.transparent || (P.data ?? P).array.length === 0 || (I && !I.array.length)) return null;
  o.updateWorldMatrix(true, false);
  const Index = P.count > 65535 ? Uint32Array : Uint16Array;
  // (its own copy: the walker's BVH may put the mesh's index in another order meanwhile)
  const all = I ? new Index(I.array) : new Index(n).map((_, i) => i);
  const W = new Float32Array(P.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
    W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z;
    if (i % STINT === STINT - 1) yield;
  }
  const of = new Map(), sq = new Uint16Array(n / 3), squares = [];
  for (let t = 0; t < sq.length; t++) {
    const a = all[t * 3] * 3, b = all[t * 3 + 1] * 3, c = all[t * 3 + 2] * 3;
    const key = Math.floor((W[a] + W[b] + W[c]) / 3 / PART) * 4096 + Math.floor((W[a + 2] + W[b + 2] + W[c + 2]) / 3 / PART);
    let k = of.get(key);
    if (k === undefined) { of.set(key, k = squares.length); squares.push({ box: new THREE.Box3(), on: false }); }
    sq[t] = k;
    const { min, max } = squares[k].box;
    for (const e of [a, b, c]) {
      const x = W[e], y = W[e + 1], z = W[e + 2];
      if (x < min.x) min.x = x; if (x > max.x) max.x = x;
      if (y < min.y) min.y = y; if (y > max.y) max.y = y;
      if (z < min.z) min.z = z; if (z > max.z) max.z = z;
    }
    if (t % STINT === STINT - 1) yield;
  }
  if (squares.length < 2) return null;
  for (const q of squares) q.box.expandByScalar(STIR);
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(o.geometry.attributes)) g.setAttribute(k, a);
  g.setIndex(new THREE.BufferAttribute(new Index(n), 1).setUsage(THREE.DynamicDrawUsage));
  g.boundingBox = new THREE.Box3();
  g.boundingSphere = new THREE.Sphere();
  const mesh = new THREE.Mesh(g, o.material), back = new THREE.Matrix4().copy(o.matrixWorld).invert();
  mesh.name = o.name;
  mesh.renderOrder = o.renderOrder;
  mesh.onBeforeRender = o.onBeforeRender;
  mesh.receiveShadow = o.receiveShadow;
  mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = mesh.visible = false;
  mesh.matrix.copy(o.matrix); mesh.matrixWorld.copy(o.matrixWorld);
  mesh.raycast = () => {};
  mesh.userData.squares = true;
  o.parent.add(mesh);
  const fill = () => {
    let k = 0;
    g.boundingBox.makeEmpty();
    for (const q of squares) if (q.on) g.boundingBox.union(q.box);
    const to = g.index.array;
    for (let t = 0; t < sq.length; t++) if (squares[sq[t]].on) { to[k++] = all[t * 3]; to[k++] = all[t * 3 + 1]; to[k++] = all[t * 3 + 2]; }
    g.boundingBox.applyMatrix4(back).getBoundingSphere(g.boundingSphere);
    g.setDrawRange(0, k);
    g.index.clearUpdateRanges();
    g.index.addUpdateRange(0, k);
    g.index.needsUpdate = true;
  };
  return { squares, mesh, fill, stamp: 0, some: false };
}

// The boxes of an object's triangles by the square of the ground their boxes meet, each as wide as its square: 32 m, or a tenth
// of the object (a far hill's tile is 3.2 km across)
const PART = 32, PARTS_MAX = 60000;
export function partBoxes(o) {
  const box = new THREE.Box3().setFromObject(o), side = Math.max(PART, (box.max.x - box.min.x) / 10, (box.max.z - box.min.z) / 10);
  const cells = new Map(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let whole = false;
  o.traverse((m) => {
    if (!m.isMesh || whole) return;
    const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count;
    // (a stand-in's arrays are let go once on the GPU, chunks.js _liteStandIn: its box alone)
    if (!P.count || (P.data ?? P).array.length === 0 || (I && !I.array.length) || n / 3 > PARTS_MAX) { whole = true; return; }
    m.updateWorldMatrix(true, false);
    for (let i = 0; i + 2 < n; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, I ? I.array[i + k] : i + k).applyMatrix4(m.matrixWorld);
      const [a, b, c] = v, top = Math.max(a.y, b.y, c.y);
      const i1 = Math.floor(Math.max(a.x, b.x, c.x) / side), j1 = Math.floor(Math.max(a.z, b.z, c.z) / side), j0 = Math.floor(Math.min(a.z, b.z, c.z) / side);
      for (let x = Math.floor(Math.min(a.x, b.x, c.x) / side); x <= i1; x++) for (let z = j0; z <= j1; z++) {
        const key = x * 4096 + z, h = cells.get(key);
        if (h === undefined || h < top) cells.set(key, top);
      }
    }
  });
  if (whole) return [box];
  return [...cells].map(([key, top]) => {
    const z = ((key + 2048) % 4096 + 4096) % 4096 - 2048, x = (key - z) / 4096;
    return new THREE.Box3(new THREE.Vector3(x * side, -1e3, z * side), new THREE.Vector3((x + 1) * side, top + STIR, (z + 1) * side));
  });
}
