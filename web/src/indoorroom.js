// What an interior drawn in code needs besides its own rooms (학생회관 studenthall.js · 오늘의 책 bookshop.js · 태림레코드
// recordshop.js · 독수리당구장 poolhall.js extend it): the plan's frame, faces turned the way they are wanted, boxes, walls
// with openings, the walker's walls, the outside seen through the glass, the camera kept inside.
// Coordinates: indoorkit.js Builder (u, v, h; v to the left of u, or to its right in a mirrored frame: f.k -1).
import * as THREE from 'three';
import { Colliders } from './player.js';
import { Builder } from './indoorkit.js';

export const UV1 = [0, 0, 1, 0, 1, 1, 0, 1];
const UV = { o: [0, 0], d: [1, 0], n: [0, 1] };

// What every interior does the same, those with a build of their own too (library.js · auditorium.js · subway.js): its
// frame's points and yaws, the outside drawn for its glass, the camera before the walls, its things let go of.
// It reads f · o · scene · camRay · camMeshes (and main · backCam where there is a view out), which each makes itself
export class Interior {
  // campus (x, y) of a point (u, v) of the room, and back
  cxy(u, v) { const f = this.f, w = v * (f.k ?? 1); return [f.x + u * f.c - w * f.s, f.y + u * f.s + w * f.c]; }
  uv(x, y) { const f = this.f, dx = x - f.x, dy = y - f.y; return [dx * f.c + dy * f.s, (-dx * f.s + dy * f.c) * (f.k ?? 1)]; }
  // the walker's yaw (player.teleport) facing along the room's (du, dv)
  yawFor(du, dv) { const f = this.f, w = dv * (f.k ?? 1), dx = du * f.c - w * f.s, dy = du * f.s + w * f.c; return Math.atan2(dx, -dy) - Math.PI; }
  // the outside (main) drawn into the cube from backCam, the walker left out
  renderBack() {
    const { renderer, player } = this.o;
    if (!this.backCam || !this.main) return;
    const tm = renderer.toneMapping, me = player?.actor.holder, shown = me?.visible;
    renderer.toneMapping = THREE.NoToneMapping;                 // (the scene's own linear light: tone-mapped once, by post)
    if (me) me.visible = false;
    this.backCam.update(renderer, this.main);
    if (me) me.visible = shown;
    renderer.toneMapping = tm;
    this.backN = this.mainCount();
  }
  mainCount() { let n = 0; for (const c of this.main.children) n += 1 + c.children.length; return n; }
  // the camera behind the walker (player.js camClip): pulled in at once before a wall, let out again slowly (a wall's
  // edge passing the line from the head made it jump in and out frame by frame). camGap: how far before the wall it stays
  get camGap() { return 0.35; }
  camClip(head, cam) {
    const d = this._cd ??= new THREE.Vector3();
    d.subVectors(cam, head);
    const len = d.length();
    if (len < 0.05) return;
    d.divideScalar(len);
    this.camRay.set(head, d);
    this.camRay.far = len + 0.3;
    const hit = this.camRay.intersectObjects(this.camMeshes, false)[0], want = hit ? Math.max(0.15, hit.distance - this.camGap) : len, now = performance.now();
    const dt = Math.min(0.1, (now - (this._clipT ?? now)) / 1000);
    this._clipT = now;
    this._clipL = want < (this._clipL ?? len) ? want : this._clipL + (want - this._clipL) * (1 - Math.exp(-dt * 3));
    if (this._clipL < len - 0.005) cam.copy(head).addScaledVector(d, this._clipL);
  }
  // the scene's own things let go of (dispose). The people first taken out of it: their geometry and materials are the
  // cast's, worn by those outside too, and so is the material of the sitters baked from them (bakepose.js)
  letGo(people) {
    for (const p of people) p.a.holder.removeFromParent();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      if (!o.material || o.name.endsWith('_sitters')) return;
      for (const k of ['map', 'emissiveMap']) o.material[k]?.dispose();
      o.material.dispose();
    });
  }
}

export class Room extends Interior {
  // name: the meshes' names start with it; f: the frame { x, y, z, c, s, k }; opts: indoors.js BUILD's
  constructor(name, f, opts) {
    super();
    this.name = name;
    this.f = f;
    this.o = opts;
    this.scene = new THREE.Scene();
    this.scene.name = name;
    this.col = new Colliders();
    this.b = this.newBuilder();
    this.wb = this.newBuilder();           // the faces walked on
  }
  newBuilder() { return new Builder(this.f); }
  get camGap() { return 0.25; }          // (the shops are small)
  // three's direction of the room's (du, dv, dh)
  dir(du, dv, dh) { const f = this.f, w = dv * (f.k ?? 1); return [du * f.c - w * f.s, dh, -(du * f.s + w * f.c)]; }
  _out(P, want) {
    const W = P.map((p) => this.b.w(...p)), k = W[3].every((q, i) => q === W[0][i]) ? 2 : 3;      // (a triangle: its last corner the first again)
    const e1 = [0, 1, 2].map((i) => W[1][i] - W[0][i]), e2 = [0, 1, 2].map((i) => W[k][i] - W[0][i]), d = this.dir(...want);
    return (e1[1] * e2[2] - e1[2] * e2[1]) * d[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * d[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * d[2] > 0;
  }
  // a quad of four (u, v, h) corners facing the room's way `want` (its winding turned if need be)
  // (its picture's u along P[0] → P[1], v along P[0] → P[3], su and sv metres to a picture. turnsPictures: a face whose
  // winding is turned has its picture turned with it, u along P[0] → P[3]: 독수리당구장's panels, wallpaper and terrazzo
  // are laid so)
  face(m, P, want, uvs = null, su = 1, sv = 1) {
    const tri = P[3].every((q, i) => q === P[0][i]);       // (a triangle: its last corner the first again)
    const own = !uvs && this.turnsPictures;               // (Builder.quad lays it, after the turn)
    if (!uvs && !own) { const l = (a, e) => Math.hypot(...a.map((q, i) => e[i] - q)), a = l(P[0], P[1]) / su, e = l(P[0], P[3]) / sv; uvs = [0, 0, a, 0, a, e, 0, e]; }
    if (!this._out(P, want)) {
      P = [P[0], P[3], P[2], P[1]];
      if (uvs) uvs = [uvs[0], uvs[1], uvs[6], uvs[7], uvs[4], uvs[5], uvs[2], uvs[3]];
    }
    this.b.quad(m, P[0], P[1], P[2], P[3], own ? su : 1, own ? sv : 1, [0, 0], uvs);
    if (!tri) return;
    const N = this.b.part(m).n, d = this.dir(...want), l = Math.hypot(...d);       // (no normal from a side of no length)
    for (let k = N.length - 12; k < N.length; k++) N[k] = d[k % 3] / l;
  }
  // a picture to read: corners bottom-left, bottom-right, top-right, top-left; taken right to left when they go the other
  // way round seen from `want`, so that the letters read the right way
  label(m, P, want) {
    if (!this._out(P, want)) P = [P[1], P[0], P[3], P[2]];
    this.b.quad(m, P[0], P[1], P[2], P[3], 1, 1, [0, 0], UV1);
  }
  // a box along a run { o, d, n }: s along, e out, h up; faces of 'tbfkse' (top, bottom, front +e, back -e, start, end);
  // scale: metres to a picture
  rbox(m, r, s0, s1, e0, e1, h0, h1, faces = 'tbfkse', scale = 1) {
    const P = (s, e, h) => [r.o[0] + s * r.d[0] + e * r.n[0], r.o[1] + s * r.d[1] + e * r.n[1], h], { d, n } = r;
    if (faces.includes('t')) this.face(m, [P(s0, e0, h1), P(s1, e0, h1), P(s1, e1, h1), P(s0, e1, h1)], [0, 0, 1], null, scale, scale);
    if (faces.includes('b')) this.face(m, [P(s0, e0, h0), P(s1, e0, h0), P(s1, e1, h0), P(s0, e1, h0)], [0, 0, -1], null, scale, scale);
    if (faces.includes('f')) this.face(m, [P(s0, e1, h0), P(s1, e1, h0), P(s1, e1, h1), P(s0, e1, h1)], [n[0], n[1], 0], null, scale, scale);
    if (faces.includes('k')) this.face(m, [P(s0, e0, h0), P(s1, e0, h0), P(s1, e0, h1), P(s0, e0, h1)], [-n[0], -n[1], 0], null, scale, scale);
    if (faces.includes('s')) this.face(m, [P(s0, e0, h0), P(s0, e1, h0), P(s0, e1, h1), P(s0, e0, h1)], [-d[0], -d[1], 0], null, scale, scale);
    if (faces.includes('e')) this.face(m, [P(s1, e0, h0), P(s1, e1, h0), P(s1, e1, h1), P(s1, e0, h1)], [d[0], d[1], 0], null, scale, scale);
  }
  ubox(m, u0, u1, v0, v1, h0, h1, faces = 'tbfkse', scale = 1) { this.rbox(m, UV, u0, u1, v0, v1, h0, h1, faces, scale); }
  // a wall from p to q facing `want`, with openings [from, to, head] along it
  wallRun(m, p, q, h0, h1, want, holes = [], s = 2) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), at = (t) => [p[0] + (q[0] - p[0]) * t / l, p[1] + (q[1] - p[1]) * t / l];
    const piece = (a, e, lo, hi) => e - a > 0.005 && this.face(m, [[...at(a), lo], [...at(e), lo], [...at(e), hi], [...at(a), hi]], want, null, s, s);
    let t = 0;
    for (const [a, e, head] of holes) { piece(t, a, h0, h1); piece(a, e, head, h1); t = e; }
    piece(t, l, h0, h1);
  }
  // the threshold, jambs and head of an opening through a wall between u0 and u1, along v
  sill(u0, u1, [v0, v1], h0, h1, floor = 'step', jamb = 'jamb') {
    this.face(floor, [[u0, v0, h0], [u1, v0, h0], [u1, v1, h0], [u0, v1, h0]], [0, 0, 1]);
    this.face(jamb, [[u0, v0, h1], [u1, v0, h1], [u1, v1, h1], [u0, v1, h1]], [0, 0, -1]);
    this.face(jamb, [[u0, v0, h0], [u1, v0, h0], [u1, v0, h1], [u0, v0, h1]], [0, 1, 0]);
    this.face(jamb, [[u0, v1, h0], [u1, v1, h0], [u1, v1, h1], [u0, v1, h1]], [0, -1, 0]);
  }
  // the walker's walls
  poly(col, pts) { return col.addPolygon(pts.map(([u, v]) => this.cxy(u, v)), true); }
  box(col, u0, u1, v0, v1) { return this.poly(col, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
  // a strip along (u0, v0) - (u1, v1): line() t thick and t / 2 past its ends, strip() t to either side and no longer
  line(col, u0, v0, u1, v1, t = 0.2) {
    const l = Math.hypot(u1 - u0, v1 - v0) || 1, a = (u1 - u0) / l * t / 2, b = (v1 - v0) / l * t / 2;
    return this.poly(col, [[u0 - a + b, v0 - b - a], [u1 + a + b, v1 + b - a], [u1 + a - b, v1 + b + a], [u0 - a - b, v0 - b + a]]);
  }
  strip(col, u0, v0, u1, v1, t = 0.1) {
    const du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv), nu = (-dv / l) * t, nv = (du / l) * t;
    return this.poly(col, [[u0 - nu, v0 - nv], [u1 - nu, v1 - nv], [u1 + nu, v1 + nv], [u0 + nu, v0 + nv]]);
  }

  // the parts of the builder as meshes
  meshes(M, name, solid = []) {
    const out = [];
    for (const [m, mat] of Object.entries(M)) {
      const g = this.b.geometry(m);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      mesh.name = name + m;
      if (mat.transparent) mesh.renderOrder = m === 'shade' ? 1 : 2;
      this.scene.add(mesh);
      out.push(mesh);
      if (solid.includes(m)) { g.computeBoundsTree?.(); this.camMeshes.push(mesh); }
    }
    for (const m of this.b.parts.keys()) if (!M[m]) console.warn(`${this.name}: no material ${m}`);
    return out;
  }
  // solid: the materials the camera does not go through
  finish(M, solid) {
    this.camMeshes = [];
    this.meshes(M, this.name + '_', solid);
    this.walkMesh = new THREE.Mesh(this.wb.geometry('w'), new THREE.MeshBasicMaterial({ visible: false }));
    this.walkMesh.geometry.computeBoundsTree?.();
    this.scene.add(this.walkMesh);
    this.camRay = new THREE.Raycaster();
    this.camRay.firstHitOnly = true;
  }

  // ---------------------------------------------------------------- the outside through the glass: a cube of it drawn from before the door
  // and read by the line of sight (indoors.js calls backdrop() once). Clamped: the sun's disc is past a half float's range,
  // and one Inf in TAA's history stays black for good. The glass a little dark and blue, the room's lamps a faint sheen on
  // it (glassTint: what the light is multiplied by, what is added)
  backdrop(mainScene) {
    if (!this.o.renderer) return;
    this.main = mainScene;
    this.backRT = new THREE.WebGLCubeRenderTarget(this.o.mobile ? 256 : 512, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.backCam = new THREE.CubeCamera(0.3, 2000, this.backRT);
    // (from before the door; backAt(): [x, y, z] of another spot, where the room's glass looks other ways than the door's)
    const { mx, my, z, front: { n } } = this.door, at = this.backAt?.() ?? [mx + n[0] * 1.4, my + n[1] * 1.4, z + 1.6];
    this.backCam.position.set(at[0], at[2], -at[1]);
    this.renderBack();
    const [mul, add] = this.glassTint ?? [[0.66, 0.74, 0.78], [0.025, 0.028, 0.03]];
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCube: { value: this.backRT.texture }, uMul: { value: new THREE.Vector3(...mul) }, uAdd: { value: new THREE.Vector3(...add) } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform samplerCube uCube; uniform vec3 uMul, uAdd; varying vec3 vW; void main(){ vec3 c = textureCube(uCube, normalize(vW - cameraPosition)).rgb;'
        + ' c = any(isnan(c)) ? vec3(0.0) : clamp(c, 0.0, 40.0) * uMul + uAdd; gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
    });
    const mesh = this.scene.getObjectByName(this.name + '_glass');
    if (mesh) { this.M.glassView = mat; mesh.material = mat; }
  }
  // (the campus's cells still coming in: drawn again when there are more)
  backStep(dt) {
    if (!this.main || (this._chk = (this._chk ?? 0) + dt) < 1) return;
    this._chk = 0;
    if (this.mainCount() !== this.backN) this.renderBack();
  }

  // a seated figure's hips onto a seat h over the floor at z (by where the sit clip has the thighs)
  seatDown(a, z, h) {
    a.holder.updateMatrixWorld(true);
    const legs = ['UpperLegL', 'UpperLegR'].map((q) => a.root.getObjectByName(q)).filter(Boolean);
    const hy = legs.length ? legs.reduce((s, q) => s + q.getWorldPosition(new THREE.Vector3()).y, 0) / legs.length - a.holder.position.y : 0.29 * a.tall;
    a.holder.position.y = z + h + 0.085 - hy;
  }
  // (the people's geometry and materials are shared with the cast: only the meshes named after the room and the materials
  // of M go)
  dispose() {
    const p = this.o.player;
    if (p) { p.camTop = null; p.camDistMax = null; }
    this.scene.traverse((o) => { if (o.name.startsWith(this.name) && o.geometry) o.geometry.dispose(); });
    this.walkMesh?.geometry.dispose();
    for (const m of Object.values(this.M ?? {})) { for (const k of ['map', 'emissiveMap', 'alphaMap']) m[k]?.dispose(); m.dispose(); }
    this.backRT?.dispose();
  }
}
