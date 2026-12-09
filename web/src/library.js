// 중앙도서관 열람실 (2026-12-09): a reading room inside the library, as reference/1997_중앙도서관_열람실.jpg shows it
// (2026 문집 「응답하라 1997!」): white square columns, rows of fluorescent tubes under the ceiling, pink curtains over
// white sheers drawn across the windows, long dark wooden desks with a partition down the middle and boards between
// the seats, wooden chairs, a grey stone floor, a framed picture on the wall between the windows. Students at the
// desks, and books, bags and boxes left on the empty seats to keep them (자리 잡기).
// Loaded only when the walker says yes to 「중앙도서관 안으로 들어가시겠습니까?」 at the main door (main.js
// enterIndoor: a dynamic import, every surface drawn here, its pictures on canvases), and drawn as a scene of its own:
// while the walker is inside, nothing of the campus is updated or drawn.
//
// Where it is (고증 3.2.3): 일반열람실 in the south-east corner of the third floor, its windows in the south end and
// the 백양로 front. The school's site (1996-11) lists 일반열람실 · 사회 · 자연과학열람실 on the third floor (612 seats),
// and the library's floor plans (2000-06) draw this room in that corner, the big 사회 · 자연과학열람실 along the west
// side round to the north, a corridor down the middle. The photo has curtained windows on two walls (a corner) with
// their sills over the desks. The extent is read off a small drawing: its walls are put on the columns' lines nearest.
//
// Coordinates: the hall's frame (indoorkit.js Builder): u along the 백양로 front from its south-east corner northwards,
// v inwards (west) from that front, h the height above the sea. The exterior (blender/landmarks.py library): the
// piers' face is the footprint, the upper floors' glass 2.52 m in, bays 6.824 m along the front (eleven) and 6.93 m
// across the ends (six), the first floor 3.4 m high and the rest 3.75 m.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Colliders } from './player.js';
import { crowdLook, play, STUDENTS } from './characters.js';
import { Builder, canvas, FONT, rnd, tex, tiles } from './indoorkit.js';

const BAY_U = (76.766 - 1.7) / 11, BAY_V = (43.28 - 1.7) / 6, PIER = 1.7;   // the exterior's bays (landmarks.py library)
const IN = 2.55;                     // the room's outer walls: the window wall's face, in from the piers' face
const STOREY = 3;                    // the floor the room is on (1: the ground floor) -- 고증 3.2.3
const SLAB = 0.25;                   // the floor's top over the exterior's floor line (the spandrel's foot)
const CEIL = 2.75;                   // the hung ceiling over the floor
const SILL = 0.95;                   // the curtains' foot over the floor (the photo: about the partitions' top)
const COL = 0.7;                     // a column's side
const DESK_L = 2.7, SEAT = 0.9, DESK_D = 0.6;    // a desk: three seats a side, 0.6 m deep each side of the partition
const TOP = 0.74;                    // the desk's top
const CHAIR_OFF = 0.36;              // a chair's middle out from the desk's edge when sat on (pushed in when not)

// the columns' lines (their middles): along u the exterior's piers inside, across v the same
const colsU = (n) => Array.from({ length: n }, (_, k) => (k + 1) * BAY_U + PIER / 2);
const colsV = (n) => Array.from({ length: n }, (_, k) => (k + 1) * BAY_V + PIER / 2);

export class Library {
  // door: main.js LIB_DOOR ({ front: { a, t, n, len }, mx, my, z }); opts: { renderer, camera, player, mobile, cast,
  // audio, season }
  constructor(door, opts) {
    this.o = opts;
    this.door = door;
    Object.assign(this, { kind: 'library', title: '중앙도서관 열람실', hush: 0.12, zone: 3, camLift: 0 });
    const { a, t } = door.front;
    this.W = 43.28;                                         // (the ends' width: the footprint's)
    this.f = { x: a[0], y: a[1], z: 0, c: t[0], s: t[1] };
    // the floor: the ground floor's (the walk at the door) and the storeys over it
    this.h0 = door.z + (STOREY > 1 ? 3.4 + (STOREY - 2) * 3.75 + SLAB : 0);
    // the room: from the south end's and the front's windows to the fourth column line northwards (25 m) and the third
    // inwards (19 m, the hall's middle: the corridor beyond); its door in the inner (west) wall, a short way of the
    // corridor beyond it
    this.U0 = IN; this.V0 = IN;
    this.CU = colsU(4); this.CV = colsV(3);
    this.U1 = this.CU[3] - COL / 2;                          // (the north wall's face: on the fourth column line)
    this.V1 = this.CV[2] - COL / 2;                          // (the inner wall's face: on the third)
    this.DW = 1.6;                                           // the door: on the walk between the third column and the
    this.DU = this.CU[2] + COL / 2 + 0.08 + this.DW / 2;     // desks' ends
    this.LOB = this.V1 + 4.2;                                // the corridor's far wall
    this.scene = new THREE.Scene();
    this.scene.name = 'library';
    this.col = new Colliders();
    this.t = 0;
    this.people = [];
    this.seats = [];
    this.build();
  }

  // campus (x, y) of a point (u, v) of the hall
  cxy(u, v) { const f = this.f; return [f.x + u * f.c - v * f.s, f.y + u * f.s + v * f.c]; }
  // the hall's (u, v) of a campus point
  uv(x, y) { const f = this.f, dx = x - f.x, dy = y - f.y; return [dx * f.c + dy * f.s, -dx * f.s + dy * f.c]; }
  // the walker's yaw (player.teleport) facing along the hall's (du, dv)
  yawFor(du, dv) { const dx = du * this.f.c - dv * this.f.s, dy = du * this.f.s + dv * this.f.c; return Math.atan2(dx, -dy) - Math.PI; }
  // a box of the plan (u0..u1, v0..v1) to the walker; thin: a thing in the room, not a wall (the camera's look over it)
  block(u0, u1, v0, v1, thin = false) {
    return this.col.addPolygon([this.cxy(u0, v0), this.cxy(u1, v0), this.cxy(u1, v1), this.cxy(u0, v1)], thin);
  }

  materials() {
    const M = {}, std = (o) => new THREE.MeshStandardMaterial(o);
    const mob = this.o.mobile, sz = mob ? 256 : 512;
    // the floor: pale grey stone tiles 40 cm, a speckle
    M.floor = std({ map: tex(tiles(2, sz, [176, 174, 168], '#9a9892', 2, 11, 1400)), roughness: 0.5 });
    M.wall = std({ color: 0xdedbd2, roughness: 0.85 });                 // painted plaster
    M.wallBlue = std({ color: 0xc9d0d2, roughness: 0.85 });             // the grey-blue wall between the far windows (the photo)
    M.column = std({ color: 0xeeeeea, roughness: 0.7 });
    M.skirt = std({ color: 0x4a4844, roughness: 0.6 });
    // the hung ceiling: 60 cm acoustic panels in a light grid
    M.ceil = std({ map: tex(canvas(sz, sz, (x, w) => {
      const r = rnd(5);
      x.fillStyle = '#9a9c9c'; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 2600; i++) { const v = 130 + r() * 40; x.fillStyle = `rgb(${v},${v},${v + 2})`; x.fillRect(r() * w, r() * w, 1.5, 1.5); }
      x.fillStyle = '#b4b6b4'; x.fillRect(0, 0, w, 5); x.fillRect(0, 0, 5, w);
    })), roughness: 0.95 });
    // the desks' dark reddish wood, its grain along u
    M.wood = std({ map: tex(canvas(sz, sz, (x, w) => {
      const r = rnd(7);
      x.fillStyle = '#5a2c1a'; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 90; i++) {
        const y = r() * w, v = r();
        x.fillStyle = v < 0.5 ? `rgba(40,16,8,${0.15 + v * 0.3})` : `rgba(120,64,36,${(v - 0.5) * 0.35})`;
        x.fillRect(0, y, w, 1 + r() * 3);
      }
    })), roughness: 0.45 });
    M.woodLight = std({ color: 0x5c3020, roughness: 0.5 });             // the chairs' wood (as dark as the desks', the photo)
    // curtains: pink drapes over the top, white sheers below (folds as stripes); the sheers lit from behind by the day
    const folds = (base, dark, alpha) => canvas(sz, 64, (x, w, h) => {
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        const g = x.createLinearGradient(i * w / 16, 0, (i + 1) * w / 16, 0);
        g.addColorStop(0, `rgba(${dark},0)`); g.addColorStop(0.5, `rgba(${dark},${alpha})`); g.addColorStop(1, `rgba(${dark},0)`);
        x.fillStyle = g; x.fillRect(i * w / 16, 0, w / 16, h);
      }
    });
    const pinkT = tex(folds('#d98a86', '120,40,40', 0.35));
    M.pink = std({ map: pinkT, roughness: 0.9, emissive: 0xffffff, emissiveMap: pinkT, emissiveIntensity: 0.25 });
    const sheerT = tex(folds('#f4f2ee', '150,150,160', 0.22));
    M.sheer = std({ map: sheerT, roughness: 0.9, emissive: 0xffffff, emissiveMap: sheerT, emissiveIntensity: mob ? 1.1 : 1.4 });
    M.frame = std({ color: 0x9a7a3a, roughness: 0.4, metalness: 0.5 });   // the picture's gilt frame
    M.picture = std({ map: tex(canvas(256, 192, (x, w, h) => {                // a landscape in oils (what it shows: not known)
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#8ea6b8'); g.addColorStop(0.55, '#c9c4a8'); g.addColorStop(0.6, '#5f6e44'); g.addColorStop(1, '#3d4630');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(60,70,50,0.8)';
      x.beginPath(); x.moveTo(0, h * 0.6); x.quadraticCurveTo(w * 0.3, h * 0.38, w * 0.55, h * 0.56); x.quadraticCurveTo(w * 0.8, h * 0.45, w, h * 0.58); x.lineTo(w, h); x.lineTo(0, h); x.fill();
    })), roughness: 0.7 });
    M.paper = std({ color: 0xf0ece0, roughness: 0.9 });
    M.label = std({ color: 0xf4f0d8, roughness: 0.6 });
    M.black = std({ color: 0x222222, roughness: 0.6 });
    M.door = std({ color: 0x6b4a32, roughness: 0.5 });
    M.lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
    M.lamp.color.setScalar(mob ? 2.2 : 3.0);                                 // (over 1 before the tone map: the tubes glow)
    // books, bags and boxes: a few colours
    M.things = ['#a8322c', '#2c4a7a', '#d8a02c', '#3c6e3c', '#e0d8c0', '#222428', '#c26a2a', '#6a4a8a']
      .map((c) => std({ color: c, roughness: 0.7 }));
    M.sign = std({ map: tex(canvas(512, 128, (x, w, h) => {
      x.fillStyle = '#f2efe6'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#1d2b4a'; x.font = `700 64px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('열 람 실', w / 2, h / 2 + 2);
    }), 1, 1), roughness: 0.6 });
    M.quiet = std({ map: tex(canvas(512, 160, (x, w, h) => {
      x.fillStyle = '#f2efe6'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#7a1e1e'; x.font = `700 70px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('정 숙', w / 2, h / 2 + 2);
    }), 1, 1), roughness: 0.6 });
    this.M = M;
    return M;
  }

  build() {
    const M = this.materials();
    const b = this.b = new Builder(this.f), wb = this.wb = new Builder(this.f);
    this.lampGeo = [];
    this.camMeshes = [];
    const { U0, U1, V0, V1, h0, DU, DW, LOB } = this, H = h0 + CEIL;
    // ---- the room's shell: the floor, the ceiling, the walls (windows on the south end and the front)
    b.floor('floor', U0, U1, V0, V1, h0, 0.8);
    b.ceil('ceil', U0, U1, V0, V1, H, 0.6);
    wb.floor('w', U0, U1, V0, V1, h0);
    this.windows(U0, V0, V1, 'u');            // the south end (the wall u = U0, across v)
    this.windows(V0, U0, U1, 'v');            // the 백양로 front (v = V0, along u)
    // the north wall (u = U1): plaster over a dark skirting, half columns on the column lines
    b.wallU('wall', V0, V1, U1, h0 + 0.1, H, -1);
    b.wallU('skirt', V0, V1, U1 - 0.01, h0, h0 + 0.1, -1);
    this.block(U1, U1 + 1, V0 - 1, V1 + 1);
    for (const cv of this.CV.slice(0, 2)) this.half(U1, cv, 'u');
    // the inner wall (v = V1) with the door
    for (const [u0, u1] of [[U0, DU - DW / 2], [DU + DW / 2, U1]]) {
      b.wallV('wall', u0, u1, V1, h0 + 0.1, H, -1);
      b.wallV('skirt', u0, u1, V1 - 0.01, h0, h0 + 0.1, -1);
    }
    b.wallV('wall', DU - DW / 2, DU + DW / 2, V1, h0 + 2.2, H, -1);   // (over the doorway)
    b.box('door', DU - DW / 2 - 0.08, DU - DW / 2, V1 - 0.02, V1 + 0.3, h0, h0 + 2.2, 'xX');
    b.box('door', DU + DW / 2, DU + DW / 2 + 0.08, V1 - 0.02, V1 + 0.3, h0, h0 + 2.2, 'xX');
    b.box('door', DU - DW / 2 - 0.08, DU + DW / 2 + 0.08, V1 - 0.02, V1 + 0.3, h0 + 2.2, h0 + 2.28, 'yz');
    this.block(U0 - 1, DU - DW / 2, V1, V1 + 0.3);
    this.block(DU + DW / 2, U1 + 1, V1, V1 + 0.3);
    for (const cu of this.CU.slice(0, 3)) this.half(V1, cu, 'v');
    b.box('column', U1 - 0.35, U1, V1 - 0.35, V1, h0 + 0.1, H, 'xy');          // (the inner corner's column)
    b.box('skirt', U1 - 0.36, U1, V1 - 0.36, V1, h0, h0 + 0.1, 'xy');
    // the corridor beyond: a short way of it, closed at its far side (the way to the stairs, where the walker came up)
    const L0 = V1 + 0.3, LU0 = DU - 2.2, LU1 = DU + 2.2;
    b.floor('floor', LU0, LU1, L0 - 0.01, LOB, h0, 0.8);
    b.ceil('ceil', LU0, LU1, L0 - 0.01, LOB, H, 0.6);
    b.floor('floor', DU - DW / 2, DU + DW / 2, V1 - 0.01, L0, h0, 0.8);    // (the doorway's sill)
    wb.floor('w', DU - DW / 2, DU + DW / 2, V1 - 0.01, L0, h0);
    wb.floor('w', LU0, LU1, L0, LOB, h0);
    for (const [u0, u1] of [[LU0, DU - DW / 2 - 0.08], [DU + DW / 2 + 0.08, LU1]]) b.wallV('wall', u0, u1, L0, h0, H, 1);   // (the room's wall, from the corridor)
    b.wallV('wall', DU - DW / 2 - 0.08, DU + DW / 2 + 0.08, L0, h0 + 2.28, H, 1);
    b.wallU('wall', L0, LOB, LU0, h0, H, 1);
    b.wallU('wall', L0, LOB, LU1, h0, H, -1);
    b.wallV('wall', LU0, LU1, LOB, h0, H, -1);
    this.block(LU0 - 1, LU0, L0, LOB + 1);
    this.block(LU1, LU1 + 1, L0, LOB + 1);
    this.block(LU0 - 1, LU1 + 1, LOB, LOB + 1);
    b.box('door', DU - 0.9, DU + 0.9, LOB - 0.04, LOB, h0, h0 + 2.2, 'y');       // the way out (a dark doorway)
    this.plate('sign', DU, L0 + 0.01, h0 + 2.5, 1.2, 0.3, 1);        // 「열람실」 over the doorway, corridor side
    this.plate('quiet', DU - DW / 2 - 1.4, V1 - 0.01, h0 + 1.8, 0.9, 0.28, -1);   // 「정숙」 beside it, inside
    // ---- the columns: white, a dark skirting; a switch plate on each (the photo)
    for (const cu of this.CU.slice(0, 3)) for (const cv of this.CV.slice(0, 2)) this.column(cu, cv);
    // ---- the lights: rows of tubes along v, 2.4 m apart
    for (let u = U0 + 1.6; u < U1 - 0.8; u += 2.4) for (let v = V0 + 1.4; v < V1 - 0.8; v += 1.9) this.lamp(u, v, H);
    for (let v = L0 + 1.0; v < LOB - 0.5; v += 2.0) this.lamp(DU, v, H);
    // ---- the desks and their chairs, a bay at a time between the columns (the walls' faces, the columns' sides)
    const r = rnd(1997);
    const edgesU = [U0, ...this.CU.slice(0, 3).flatMap((c) => [c - COL / 2, c + COL / 2]), U1];
    const edgesV = [V0, ...this.CV.slice(0, 2).flatMap((c) => [c - COL / 2, c + COL / 2]), V1];
    for (let i = 0; i + 1 < edgesU.length; i += 2) {
      for (let j = 0; j + 1 < edgesV.length; j += 2) {
        const [ua, ub] = [edgesU[i], edgesU[i + 1]], [va, vb] = [edgesV[j], edgesV[j + 1]];
        // (two rows 3.4 m apart in a bay between columns, a walk of a metre between their chairs; one in the narrower
        // bay by the front's windows)
        const cu = (ua + ub) / 2, cv = (va + vb) / 2;
        for (const d of vb - va > 5.5 ? [-1.7, 1.7] : [0]) this.desk(cu, cv + d, r);
      }
    }
    // ---- the walked faces as one mesh (not drawn), and the drawn ones
    this.walkMesh = new THREE.Mesh(wb.geometry('w'), new THREE.MeshBasicMaterial({ visible: false }));
    this.walkMesh.geometry.computeBoundsTree?.();
    const SOLID = new Set(['wall', 'wallBlue', 'column', 'ceil', 'floor', 'pink', 'sheer']);
    const mats = { ...M };
    delete mats.things;
    M.things.forEach((m, k) => { mats['thing' + k] = m; });
    for (const [m, mat] of Object.entries(mats)) {
      const g = b.geometry(m);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      mesh.name = 'library_' + m;
      this.scene.add(mesh);
      if (SOLID.has(m)) { g.computeBoundsTree?.(); this.camMeshes.push(mesh); }
    }
    if (this.lampGeo.length) {
      const mesh = new THREE.Mesh(mergeGeometries(this.lampGeo), M.lamp);
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
    }
    this.scene.add(this.walkMesh);
    // ---- light: the tubes' even light from above, the day through the sheers of the south and east windows
    this.scene.add(new THREE.HemisphereLight(0xf6f6f0, 0x9a948a, 2.0));
    const [sx, sy] = this.cxy(-30, -20), [cx, cy] = this.cxy((U0 + U1) / 2, (V0 + V1) / 2);
    const day = new THREE.DirectionalLight(0xfff2e0, 0.7);
    day.position.set(sx, h0 + 25, -sy);
    day.target.position.set(cx, h0, -cy);
    this.scene.add(day, day.target);
    this.camRay = new THREE.Raycaster();
    this.camRay.firstHitOnly = true;
  }

  // a run of windows in the wall at w (u = w across v from a to c: 'u'; v = w along u: 'v' facing +v, 'V' facing -v):
  // plaster under the sill, curtains drawn over the glass to the ceiling, pilasters at the columns' lines, and on the
  // south end a stretch of grey-blue wall with a framed picture (the photo's far wall)
  windows(w, a, c, kind) {
    const b = this.b, h0 = this.h0, H = h0 + CEIL;
    const lines = kind === 'u' ? this.CV.slice(0, 2) : this.CU.slice(0, 3);
    const P = kind === 'u' ? (s, d, h) => [w + d, s, h] : kind === 'v' ? (s, d, h) => [s, w + d, h] : (s, d, h) => [s, w - d, h];
    // a face of the wall run from s0 to s1 at depth d (into the room), heights z0..z1, material m; its picture by the
    // metre (su: metres to one picture across; fit: once over the face)
    const face = (m, s0, s1, d, z0, z1, su = 1, fit = false) => {
      const A = P(s0, d, z0), B = P(s1, d, z0), C = P(s1, d, z1), D = P(s0, d, z1);
      const [a1, a2] = fit ? [Math.abs(s1 - s0), z1 - z0] : [su, 1];
      // (facing into the room: the u-wall +u, the v-wall +v, the V-wall -v)
      if (kind === 'v') b.quad(m, B, A, D, C, a1, a2);
      else b.quad(m, A, B, C, D, a1, a2);
    };
    const F = face;
    F('skirt', a, c, 0.01, h0, h0 + 0.1);
    F('wall', a, c, 0, h0 + 0.1, h0 + SILL);
    F('wall', a, c, 0, H - 0.05, H);
    F('wall', a, c, -0.05, h0 + SILL, H - 0.05);                     // (behind the curtains and pilasters: unseen but in the gaps)
    // the curtains: one run between two pilasters (pink over the top third, the sheers below), hung 0.15 m out
    const stops = [a, ...lines.flatMap((l) => [l - COL / 2 - 0.1, l + COL / 2 + 0.1]), c];
    const blueAt = kind === 'u' ? [this.CV[0] + COL / 2 + 0.1, this.CV[1] - COL / 2 - 0.1] : null;
    for (let k = 0; k + 1 < stops.length; k += 2) {
      const [s0, s1] = [stops[k], stops[k + 1]];
      if (blueAt && Math.abs(s0 - blueAt[0]) < 0.01) {              // the picture's wall
        F('wallBlue', s0, s1, 0, h0 + SILL, H - 0.05);
        const m = (s0 + s1) / 2, pw = 1.1, ph = 0.8, pz = h0 + 1.75;
        F('frame', m - pw / 2 - 0.06, m + pw / 2 + 0.06, 0.03, pz - ph / 2 - 0.06, pz + ph / 2 + 0.06);
        F('picture', m - pw / 2, m + pw / 2, 0.045, pz - ph / 2, pz + ph / 2, 1, true);
        continue;
      }
      const zp = H - (CEIL - SILL) * 0.45;
      F('pink', s0, s1, 0.15, zp, H - 0.05, 2.4);                     // (eight folds over 2.4 m)
      F('sheer', s0, s1, 0.13, h0 + SILL - 0.08, zp + 0.02, 1.6);
      F('black', s0, s1, 0.16, H - 0.12, H - 0.05);                   // the curtain rail's box
    }
    // the pilasters at the columns' lines: half a column out of the wall
    for (const l of lines) {
      const [u0, u1, v0, v1] = kind === 'u' ? [w, w + 0.3, l - COL / 2, l + COL / 2] : kind === 'v' ? [l - COL / 2, l + COL / 2, w, w + 0.3] : [l - COL / 2, l + COL / 2, w - 0.3, w];
      b.box('column', u0, u1, v0, v1, h0 + 0.1, H, kind === 'u' ? 'XyY' : kind === 'v' ? 'xXY' : 'xXy');
      b.box('skirt', u0 - 0.01, u1 + 0.01, v0 - 0.01, v1 + 0.01, h0, h0 + 0.1, kind === 'u' ? 'XyY' : kind === 'v' ? 'xXY' : 'xXy');
    }
    // to the walker: the wall
    if (kind === 'u') this.block(w - 1, w + 0.3, this.V0 - 1, this.V1 + 1);
    else if (kind === 'v') this.block(this.U0 - 1, this.U1 + 1, w - 1, w + 0.3);
    else this.block(this.U0 - 1, this.U1 + 1, w - 0.3, w + 1);
  }

  // half a column out of a plain wall: the north wall (u = w, kind 'u', facing -u) or the inner one (v = w, 'v', -v)
  half(w, l, kind) {
    const b = this.b, h0 = this.h0, H = h0 + CEIL, c = COL / 2;
    const [u0, u1, v0, v1, f] = kind === 'u' ? [w - 0.3, w, l - c, l + c, 'xyY'] : [l - c, l + c, w - 0.3, w, 'xXy'];
    b.box('column', u0, u1, v0, v1, h0 + 0.1, H, f);
    b.box('skirt', u0 - 0.01, u1 + 0.01, v0 - 0.01, v1 + 0.01, h0, h0 + 0.1, f);
  }

  column(cu, cv) {
    const b = this.b, h0 = this.h0, H = h0 + CEIL, c = COL / 2;
    b.box('column', cu - c, cu + c, cv - c, cv + c, h0 + 0.1, H, 'xXyY');
    b.box('skirt', cu - c - 0.01, cu + c + 0.01, cv - c - 0.01, cv + c + 0.01, h0, h0 + 0.1, 'xXyY');
    b.box('label', cu + c, cu + c + 0.01, cv - 0.04, cv + 0.04, h0 + 1.15, h0 + 1.27, 'X');   // a switch plate
    this.block(cu - c, cu + c, cv - c, cv + c);
  }

  // a fluorescent fitting: a 1.2 m tube under a slim white batten on the ceiling, along v (the photo: thin bright lines)
  lamp(u, v, H) {
    const lb = new Builder(this.f);
    lb.box('l', u - 0.03, u + 0.03, v - 0.6, v + 0.6, H - 0.07, H - 0.04, 'z');
    this.lampGeo.push(lb.geometry('l'));
    this.b.box('column', u - 0.06, u + 0.06, v - 0.64, v + 0.64, H - 0.04, H - 0.005, 'xXyYz');
  }

  // a sign: a canvas on a plate (w x hh) at (u, v, h), on a wall v = const facing +v (side 1) or -v (side -1)
  // (its picture once over the plate)
  plate(m, u, v, h, w, hh, side) {
    const u0 = u - w / 2, u1 = u + w / 2, z0 = h - hh / 2, z1 = h + hh / 2;
    if (side > 0) this.b.quad(m, [u1, v, z0], [u0, v, z0], [u0, v, z1], [u1, v, z1], w, hh);
    else this.b.quad(m, [u0, v, z0], [u1, v, z0], [u1, v, z1], [u0, v, z1], w, hh);
  }

  // a desk of three seats a side along u at (cu, cv): the top, its end boards and the board down its middle, the
  // partition over the middle and the boards between the seats; a chair at each seat; somebody sitting at some, books
  // or a bag left at others, the rest empty
  desk(cu, cv, r) {
    const b = this.b, h0 = this.h0, L = DESK_L / 2, D = DESK_D;
    b.box('wood', cu - L, cu + L, cv - D, cv + D, h0 + TOP - 0.03, h0 + TOP);
    for (const e of [-L, L - 0.03]) b.box('wood', cu + e, cu + e + 0.03, cv - D + 0.02, cv + D - 0.02, h0, h0 + TOP - 0.03, 'xXyY');
    b.box('wood', cu - L + 0.03, cu + L - 0.03, cv - 0.01, cv + 0.01, h0 + 0.15, h0 + TOP - 0.03, 'yY');
    b.box('wood', cu - L, cu + L, cv - 0.015, cv + 0.015, h0 + TOP, h0 + TOP + 0.42);          // the partition
    b.box('wood', cu - L, cu + L, cv - 0.05, cv + 0.05, h0 + TOP + 0.42, h0 + TOP + 0.44);     // its cap
    for (let k = 0; k <= 3; k++) {                                     // the boards between the seats
      const u = cu - L + k * SEAT;
      const [u0, u1] = k === 0 ? [u, u + 0.025] : k === 3 ? [u - 0.025, u] : [u - 0.0125, u + 0.0125];
      for (const s of [-1, 1]) {
        const [v0, v1] = s < 0 ? [cv - 0.5, cv - 0.015] : [cv + 0.015, cv + 0.5];
        b.box('wood', u0, u1, v0, v1, h0 + TOP, h0 + TOP + 0.3, 'xXyYZ');
      }
    }
    this.block(cu - L, cu + L, cv - D, cv + D, true);
    for (let k = 0; k < 3; k++) {
      const su = cu - L + (k + 0.5) * SEAT;
      for (const s of [-1, 1]) {
        // the seat number on the partition, over the seat (the photo's small white tags)
        const lv = cv + s * 0.017;
        b.box('label', su - 0.04, su + 0.04, Math.min(lv, cv + s * 0.015), Math.max(lv, cv + s * 0.015), h0 + TOP + 0.33, h0 + TOP + 0.39, s > 0 ? 'Y' : 'y');
        const who = r();
        const sat = who < 0.32, kept = !sat && who < 0.62;
        const sv = cv + s * (D + (sat ? CHAIR_OFF : 0.24 + r() * 0.1));
        this.chair(su, sv, s, sat ? 0 : (r() - 0.5) * 0.3);
        if (sat || kept) this.things(su, cv + s * (D * 0.55), s, r, sat);
        if (sat) this.seats.push({ u: su, v: sv, s });
      }
    }
  }

  // a wooden chair at (u, v) facing the desk (towards -s along v), turned a little (rad)
  chair(u, v, s, turn) {
    const b = this.b, h0 = this.h0, w = 0.21;
    const lb = new Builder({ ...this.f });
    const [x, y] = this.cxy(u, v);
    lb.f = { x, y, z: 0, c: Math.cos(Math.atan2(this.f.s, this.f.c) + turn), s: Math.sin(Math.atan2(this.f.s, this.f.c) + turn) };
    // (in the chair's own frame: its back towards +s·v)
    lb.box('woodLight', -w, w, -w, w, h0 + 0.42, h0 + 0.45);
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lb.box('woodLight', a * w - (a > 0 ? 0.03 : 0), a * w + (a < 0 ? 0.03 : 0), c * w - (c > 0 ? 0.03 : 0), c * w + (c < 0 ? 0.03 : 0), h0, h0 + 0.42, 'xXyY');
    const bv = s * (w - 0.015);
    for (const a of [-1, 1]) lb.box('woodLight', a * w - (a > 0 ? 0.03 : 0), a * w + (a < 0 ? 0.03 : 0), bv - 0.015, bv + 0.015, h0 + 0.45, h0 + 0.86, 'xXyY');
    lb.box('woodLight', -w, w, bv - 0.015, bv + 0.015, h0 + 0.7, h0 + 0.86);
    for (const k of [-0.5, 0, 0.5]) lb.box('woodLight', k * w * 0.9 - 0.012, k * w * 0.9 + 0.012, bv - 0.01, bv + 0.01, h0 + 0.45, h0 + 0.7, 'xXyY');
    this.merge(lb);
    this.col.addCircle(x, y, 0.24);
  }

  // what is left on a desk (and its chair): an open book, a stack of books, a bag or a box; with somebody sitting there
  // the open book and maybe a pencil case
  things(u, v, s, r, sat) {
    const b = this.b, h0 = this.h0, z = h0 + TOP;
    const T = (k) => 'thing' + (k % 8);
    // an open book: two pages, a little tilted apart
    const ob = (cu, cv) => { b.box('paper', cu - 0.21, cu - 0.005, cv - 0.14, cv + 0.14, z, z + 0.015); b.box('paper', cu + 0.005, cu + 0.21, cv - 0.14, cv + 0.14, z, z + 0.015); };
    const n = r();
    if (sat || n < 0.4) ob(u + (r() - 0.5) * 0.15, v);
    if (!sat || r() < 0.5) {                                            // a stack of books at the partition
      const k = Math.floor(r() * 3) + 1;
      let zz = z;
      for (let q = 0; q < k; q++) {
        const hh = 0.025 + r() * 0.03, du = (r() - 0.5) * 0.05;
        b.box(T(Math.floor(r() * 8)), u + 0.18 + du - 0.12, u + 0.18 + du + 0.12, v - s * 0.08 - 0.09, v - s * 0.08 + 0.09, zz, zz + hh);
        zz += hh;
      }
    }
    if (!sat && n > 0.6) {                                              // a bag on the seat, or a box on the desk
      if (r() < 0.6) {
        const sv = v + s * (DESK_D * 0.45 + 0.28);
        b.box(T(5 + Math.floor(r() * 2)), u - 0.16, u + 0.16, sv - 0.1, sv + 0.1, h0 + 0.45, h0 + 0.8);
      } else b.box(T(2), u - 0.2, u + 0.2, v - 0.12, v + 0.12, z, z + 0.16);
    }
  }

  // a builder's faces into the room's (a chair turned on its own frame)
  merge(lb) {
    for (const [m, P] of lb.parts) {
      const Q = this.b.part(m), k = Q.p.length / 3;
      Q.p.push(...P.p); Q.n.push(...P.n); Q.uv.push(...P.uv);
      Q.i.push(...P.i.map((i) => i + k));
    }
  }

  // ---------------------------------------------------------------- each frame
  update(dt, player) {
    this.t += dt;
    const [u, v] = this.uv(player.pos.x, -player.pos.z);
    if (v < this.V1 - 1) this.armed = true;
    // out by the corridor's far side (the way to the stairs), once the walker has been in the room
    if (this.armed && v > this.LOB - 1.4 && Math.abs(u - this.DU) < 2.2) { this.armed = false; this.onLeave?.(); return; }
    for (const p of this.people) p.a.mixer.update(dt);
  }
  placeAt() { return '중앙도서관 열람실'; }
  prompt() { return null; }
  action() { return false; }
  // the camera behind the walker (player.js camClip): in front of the walls and ceilings between it and the head
  camClip(head, cam) {
    const d = this._cd || (this._cd = new THREE.Vector3());
    d.subVectors(cam, head);
    const L = d.length();
    if (L < 0.05) return;
    d.divideScalar(L);
    this.camRay.set(head, d);
    this.camRay.far = L + 0.3;
    const hit = this.camRay.intersectObjects(this.camMeshes, false)[0];
    if (hit) cam.copy(head).addScaledVector(d, Math.max(0.15, hit.distance - 0.35));
  }

  // students at the desks (the game's students in crowd colours), sitting facing the partition; four per frame (a
  // model takes 2 - 3 ms; a frame of the campus under the fade, many more)
  async populate() {
    const { cast } = this.o;
    if (!cast) return;
    const r = rnd(61), n = Math.min(this.seats.length, this.o.mobile ? 10 : 28);
    // the seats taken nearest the door first (seen first), then spread about the room
    const seats = this.seats.map((s) => ({ s, key: Math.hypot(s.u - this.DU, s.v - this.V1) + r() * 12 })).sort((p, q) => p.key - q.key).map((q) => q.s);
    const hip = new THREE.Vector3();
    for (let k = 0; k < n; k++) {
      const s = seats[k], id = STUDENTS[(k * 7 + 3) % STUDENTS.length];
      const a = cast.make(id, null, crowdLook(id, 500 + k));
      const [x, y] = this.cxy(s.u, s.v);
      play(a, 'sit', { fade: 0 });
      a.mixer.update(0);
      a.holder.position.set(x, 0, -y);
      a.holder.rotation.y = this.yawFor(0, -s.s) + Math.PI;           // (facing the desk: towards -s along v)
      a.holder.updateMatrixWorld(true);
      const legs = ['UpperLegL', 'UpperLegR'].map((q) => a.root.getObjectByName(q)).filter(Boolean);
      let hy = 0.29 * a.tall;
      if (legs.length) hy = legs.reduce((sum, q) => sum + q.getWorldPosition(hip).y, 0) / legs.length;
      a.holder.position.y = this.h0 + 0.45 + 0.085 - hy;
      this.scene.add(a.holder);
      this.people.push({ a });
      if (k % 4 === 3) await new Promise((res) => requestAnimationFrame(res));
    }
  }

  // ---------------------------------------------------------------- the walker in and out
  // in the corridor, facing the doorway; out on the terrace before the main door, facing out
  start() { const [x, y] = this.cxy(this.DU, this.V1 + 0.9); return { x, y, yaw: this.yawFor(0, -1) }; }
  out() {
    const { mx, my, front: { n } } = this.door;
    return { x: mx + n[0] * 1.2, y: my + n[1] * 1.2, yaw: Math.atan2(n[0], -n[1]) - Math.PI };
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { for (const k of ['map', 'emissiveMap']) o.material[k]?.dispose(); o.material.dispose(); }
    });
    for (const p of this.people) p.a.holder.parent?.remove(p.a.holder);
  }
}
