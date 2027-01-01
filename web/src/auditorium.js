// 대강당 안 (2026-12-10): the lobby, the hall's two floors of seats and the stage, drawn as a scene of its own (indoors.js
// enter: a dynamic import after 「대강당 안으로 들어가시겠습니까?」, every surface drawn here, its pictures on
// canvases; while the walker is inside nothing of the campus is updated or drawn).
//
// What it is built from (고증 3.7.1):
// - the film of the cheering rally of 1997-09-25 in the hall (seen, not kept): a balcony round three sides -- deep and
//   steep at the back, its parapet a plain plastered band with a round clock in the middle, a narrow gallery along
//   either side wall where people stand in one row; under the back balcony a flat ceiling with two rows of oblong
//   lamps; the side walls above the galleries: broad pilasters, three tall narrow windows between each two, up to the
//   ceiling; a flat ceiling crossed by beams, round lamps let into it, a box hung from it over the back balcony; the
//   stage: a plain rectangular opening in a plastered wall, a dark valance with a scalloped hem, dark legs, a wooden
//   floor with a straight front about as high as a standing person's shoulder, on its back wall two stepped recesses
// - 연세춘추 1997-06-02 · 1994-03-28 (photos of chapel in the hall, seen, not kept): the stage as set for chapel
//   (chapel(): the white pulpit, the chairs in white covers, the pale curtains and the cross, the piano)
// - 연세춘추 2005-01-01: before the works of 2005 the hall had 2,294 wooden seats (1,677 theatre seats after), the stage
//   2.7 m shorter
// - the exterior (blender/landmarks/aud_cent.py auditorium): the front of 34 m, five bays of 3.72 m between two towers of 7.72 m
//   (their tall windows: the stairs), glass doors in the three middle bays 2.45 m high, a grilled window in each outer
//   bay; rooms behind the front's tall windows on the second and third floors
// Guessed (no source of before 2005; 고증 3.7.1 「남은 한계」): the lobby and the stairs, the depths of the lobby, hall and
// stage, the floor's fall, the seats' rows, aisles and shape, how the balcony is come to; of the stage's chapel set the
// cross (the 1994 picture only), the piano and the left end's curtain. Nothing is written, and the rally's banners,
// curtain and loudspeakers are left out.
//
// Coordinates (indoorkit.js Builder): u along the front from its north end southwards, v inwards (east) from the
// front (the footprint's side: the gable's plane), h over the lobby's floor (the porch: doors.js auditoriumDoor.z). The
// walker's walls are 2D, and the balcony lies over the back rows, the third floor's passage over the lobby: three sets
// (col0 the ground floor and the stage, colMid the stairs between, col2 the third floor, balcony and galleries),
// chosen each frame by where the walker is and how high (update).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Colliders } from './player.js';
import { crowdLook, play, STUDENTS } from './characters.js';
import { Builder, canvas, rnd, tex, tiles } from './indoorkit.js';
import { bake } from './bakepose.js';

const WALL = 2.2;                    // the hall's side walls: their inner faces in from the footprint's sides
const V0 = 0.7;                      // the front wall's inner face
const VL = 7.2;                      // the wall between the lobby and the hall
const VS = 36.8;                     // the stage's front
const TOWER = 7.72;                  // a tower's inner wall (landmarks/aud_cent.py T)
const BAY = 3.72;                    // the front's bays
const LOBBY_H = 3.0, HALL_H = 11.0;  // ceilings
const V_R0 = 8.7, V_R1 = 33.9, DROP = 2.2;       // the floor falls from the back aisle to the stage's front
const STAGE_H = 1.25, OPEN_W = 9.5, OPEN_H = 7.2;   // the stage over the floor before it; its opening's half width, height
const STAGE_W = 12.0;                // the stage's half width (wings behind the opening's sides)
const BAL_V = 19.25, BAL_H = 3.0, F3 = 6.5, BAL_ROWS = 13, BAL_PITCH = 0.8;   // the balcony's front, its front row's floor, the third floor
const BAL_F = 0.35;                  // the front row's floor goes on this far to the parapet (room for the knees)
const BAL_R = (F3 - BAL_H) / BAL_ROWS;
const SOFFIT = 2.7;                  // the ceiling under the balcony
const GAL_W = 1.5, GAL_V = 31.0;     // the side galleries: width, how far towards the stage
const PARAPET = 0.85;
const PITCH = 0.76, SEAT_W = 0.46;   // the ground floor's rows, a seat's width
const CROSS = [20.3, 21.7];          // the aisle across the ground floor's seats
const MAIN = [9, 10, 11, 10, 9], UPPER = [17, 19, 17];      // seats to a row in each block
const WIN_V0 = 8.2, WIN_BAY = 4.6, WIN_BAYS = 5;            // the side walls' bays of windows
const RISE = 0.1625, TREAD = 0.3, FLIGHT = 10;               // the towers' stairs: four flights of ten risers
const SV_A = 5.5, SV_B = SV_A - (FLIGHT - 1) * TREAD;        // a flight runs between the two landings' edges
const S_OUT = 4.2, S_SPINE = [5.8, 6.0];                     // the stair hall's outer wall, the wall between its flights
const CORR_V = 3.9;                  // the third floor's passage: from here to the hall's wall
const DOORS_1 = 1.8, DOORS_3 = 1.6;  // doorways' widths: lobby to hall, passage to balcony

const floorH = (v) => (v <= V_R0 ? 0 : v >= V_R1 ? -DROP : -DROP * (v - V_R0) / (V_R1 - V_R0));
const balH = (k) => BAL_H + k * BAL_R;                       // the balcony's row k (0: the front)
// [a, b] less the gaps [[g0, g1], …]
function pieces(a, b, gaps) {
  const out = [];
  let at = a;
  for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (g0 > at) out.push([at, Math.min(g0, b)]);
    at = Math.max(at, g1);
  }
  if (at < b) out.push([at, b]);
  return out;
}
const UV1 = [0, 0, 1, 0, 1, 1, 0, 1];

export class Auditorium {
  // door: doors.js auditoriumDoor ({ front: { a, t, n, len }, z, depth }); opts: { renderer, camera, player, mobile, cast }
  constructor(door, opts) {
    this.o = opts;
    this.door = door;
    Object.assign(this, { kind: 'auditorium', title: '대강당', hush: 0.1, zone: 4, camLift: 0 });
    const { a, t, len } = door.front;
    // (the front's a is its south end and t goes north: the frame from the north end southwards, so that v goes in)
    this.f = { x: a[0] + t[0] * len, y: a[1] + t[1] * len, z: door.z, c: -t[0], s: -t[1] };
    const W = this.W = len;
    Object.assign(this, { UC: W / 2, UA: WALL, UB: W - WALL, VE: door.depth - 0.7 });
    this.scene = new THREE.Scene();
    this.scene.name = 'auditorium';
    this.col0 = new Colliders();
    this.colMid = new Colliders();
    this.col2 = new Colliders();
    this.col = this.col0;
    this.t = 0;
    this.people = [];
    this.seats = [];
    this.build();
  }

  // campus (x, y) of a point (u, v) of the hall, and back
  cxy(u, v) { const f = this.f; return [f.x + u * f.c - v * f.s, f.y + u * f.s + v * f.c]; }
  uv(x, y) { const f = this.f, dx = x - f.x, dy = y - f.y; return [dx * f.c + dy * f.s, -dx * f.s + dy * f.c]; }
  // the walker's yaw (player.teleport) facing along the hall's (du, dv)
  yawFor(du, dv) { const dx = du * this.f.c - dv * this.f.s, dy = du * this.f.s + dv * this.f.c; return Math.atan2(dx, -dy) - Math.PI; }
  // a wall to the walker along (u0, v0) - (u1, v1), into each of the sets
  wall(cols, u0, v0, u1, v1, t = 0.1) {
    const du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv) || 1, nu = -dv / l * t, nv = du / l * t;
    const pts = [this.cxy(u0 - nu, v0 - nv), this.cxy(u1 - nu, v1 - nv), this.cxy(u1 + nu, v1 + nv), this.cxy(u0 + nu, v0 + nv)];
    for (const c of cols) c.addPolygon(pts);
  }
  // a block of seats to the walker (the rows are too close to walk between)
  block(col, u0, u1, v0, v1) { col.addPolygon([this.cxy(u0, v0), this.cxy(u1, v0), this.cxy(u1, v1), this.cxy(u0, v1)], true); }

  // ---------------------------------------------------------------- pictures
  materials() {
    const M = {}, std = (o) => new THREE.MeshStandardMaterial(o);
    const mob = this.o.mobile, sz = mob ? 256 : 512;
    const glow = (map, k = 1) => std({ color: 0x000000, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: k, roughness: 1 });
    M.wall = std({ color: 0xd9d6cd, roughness: 0.9 });                 // plaster, a pale warm grey (the film's side walls)
    M.wallDim = std({ color: 0xb4b1a8, roughness: 0.9 });              // the same under the balcony and the galleries
    M.pier = std({ color: 0xcfccc3, roughness: 0.9 });                 // pilasters, beams
    M.fin = std({ color: 0x98a0aa, roughness: 0.9 });                  // the fins between the windows: blue-grey against the light (the film)
    M.ceil = std({ color: 0xe2e0d8, roughness: 0.95 });
    M.ceilDim = std({ color: 0xa9a79f, roughness: 0.95 });
    M.parapet = std({ color: 0xe6e3da, roughness: 0.85 });
    M.dark = std({ color: 0x2a2826, roughness: 0.9 });                 // the stage's own walls and loft
    M.step = std({ color: 0x8f8a80, roughness: 0.8 });                 // the balcony's steps, the stairs: bare cement
    // the hall's floor: a dark red-brown sheet (the film, where the stage's light does not reach)
    M.floor = std({ map: tex(tiles(1, sz, [104, 60, 50], '#5c342c', 0, 21, 1800)), roughness: 0.6 });
    M.terrazzo = std({ map: tex(tiles(2, sz, [170, 164, 152], '#7a7468', 3, 13, 5000)), roughness: 0.4 });
    // wood: the seats (dark varnish), the stage's boards (lighter, along the front)
    const grain = (base, lines, n, seed, boards = 0) => canvas(sz, sz, (x, w) => {
      const r = rnd(seed);
      x.fillStyle = base; x.fillRect(0, 0, w, w);
      for (let i = 0; i < n; i++) {
        const v = r();
        x.fillStyle = v < 0.5 ? `rgba(${lines[0]},${0.12 + v * 0.3})` : `rgba(${lines[1]},${(v - 0.5) * 0.4})`;
        x.fillRect(0, r() * w, w, 1 + r() * 3);
      }
      for (let i = 0; i < boards; i++) { x.fillStyle = 'rgba(40,24,12,0.55)'; x.fillRect(0, (i / boards) * w, w, 2); }
    });
    M.wood = std({ map: tex(grain('#5b3420', ['38,18,8', '130,78,44'], 90, 7)), roughness: 0.45 });
    M.stage = std({ map: tex(grain('#8a5f38', ['60,36,16', '176,128,80'], 70, 9, 8)), roughness: 0.5 });
    M.doorWood = std({ map: tex(canvas(128, 256, (x, w, h) => {
      x.fillStyle = '#6a4226'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#3c2412'; x.lineWidth = 3;
      x.strokeRect(2, 2, w / 2 - 3, h - 4); x.strokeRect(w / 2 + 1, 2, w / 2 - 3, h - 4);
      for (const k of [0, 1]) { x.strokeRect(k * w / 2 + 12, 16, w / 2 - 24, h * 0.42); x.strokeRect(k * w / 2 + 12, h * 0.52, w / 2 - 24, h * 0.42); }
    })), roughness: 0.6 });
    // a seat's back: a board with a rounded top (the film: rows of round-topped backs), cut out of its picture
    M.back = std({ map: tex(canvas(64, 64, (x, w) => {
      x.clearRect(0, 0, w, w);
      x.fillStyle = '#5b3420';
      x.beginPath(); x.moveTo(3, w); x.lineTo(3, 20); x.quadraticCurveTo(3, 2, w / 2, 2); x.quadraticCurveTo(w - 3, 2, w - 3, 20); x.lineTo(w - 3, w); x.closePath(); x.fill();
      const r = rnd(3);
      for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(30,14,6,${0.1 + r() * 0.2})`; x.fillRect(4 + r() * (w - 8), 4, 1.5, w); }
      x.globalCompositeOperation = 'destination-in';
      x.fillStyle = '#000';
      x.beginPath(); x.moveTo(3, w); x.lineTo(3, 20); x.quadraticCurveTo(3, 2, w / 2, 2); x.quadraticCurveTo(w - 3, 2, w - 3, 20); x.lineTo(w - 3, w); x.closePath(); x.fill();
    })), roughness: 0.45, alphaTest: 0.5 });
    M.iron = std({ color: 0x2b2a2c, roughness: 0.6, metalness: 0.3 });
    // the stage as set for chapel (chapel()): the white pulpit and its dark round badge, the chairs' white covers,
    // the pale curtains of the back wall, the cross in its burst of rays, the upright piano
    M.pulpit = std({ color: 0xe9e5d9, roughness: 0.6 });
    M.pulpitFoot = std({ color: 0x2a2622, roughness: 0.9 });
    M.badge = std({ map: tex(canvas(128, 128, (x, w) => {
      x.clearRect(0, 0, w, w);
      x.fillStyle = '#1d2540'; x.beginPath(); x.arc(64, 64, 62, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#59607a'; x.lineWidth = 4; x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.stroke();
    })), roughness: 0.6, alphaTest: 0.5 });
    M.cover = std({ color: 0xeeebe2, roughness: 0.95 });
    M.micHead = std({ color: 0x8d9094, roughness: 0.45, metalness: 0.5 });
    M.drape = std({ map: tex(canvas(sz, 64, (x, w, h) => {
      for (let i = 0; i < w; i += 2) { const k = 0.5 + 0.5 * Math.sin(i / w * Math.PI * 2 * 10); x.fillStyle = `rgb(${206 + k * 34},${200 + k * 34},${186 + k * 36})`; x.fillRect(i, 0, 2, h); }
    })), roughness: 0.95 });
    M.cross = std({ map: tex(canvas(352, 512, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      const cx = w / 2, cy = 163, yb = 191;
      for (let i = 0; i < 48; i++) {                  // the burst: bright rays long and short by turns, shade between
        const t = i / 48 * Math.PI * 2, r1 = i % 2 ? 130 : 162, dt = Math.PI / 48;
        for (const [k, col] of [[1, '#a9a290'], [0.5, '#fffbee']]) {
          x.fillStyle = col;
          x.beginPath(); x.moveTo(cx + Math.cos(t - dt * k) * 50, cy + Math.sin(t - dt * k) * 50);
          x.lineTo(cx + Math.cos(t) * r1, cy + Math.sin(t) * r1); x.lineTo(cx + Math.cos(t + dt * k) * 50, cy + Math.sin(t + dt * k) * 50); x.closePath(); x.fill();
        }
      }
      x.fillStyle = '#33261b';
      x.fillRect(cx - 6, 24, 12, 464); x.fillRect(cx - 108, yb - 6, 216, 12);
      x.fillStyle = '#f4efe2'; x.beginPath(); x.arc(cx, yb + 6, 40, 0, Math.PI); x.closePath(); x.fill();     // the half round under the arms
      x.strokeStyle = '#33261b'; x.lineWidth = 3; x.beginPath(); x.arc(cx, yb + 6, 40, 0, Math.PI); x.stroke();
    })), roughness: 0.8, alphaTest: 0.5 });
    M.piano = std({ color: 0x141315, roughness: 0.25 });
    M.keys = std({ color: 0xe8e6de, roughness: 0.4 });
    M.sheet = std({ color: 0xf2f0e8, roughness: 0.9 });
    // the stage's cloths: dark blue, pleated; the valance's hem scalloped (the film)
    const cloth = (scallop) => canvas(sz, sz / 2, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      for (let i = 0; i < w; i += 2) { const k = 0.5 + 0.5 * Math.sin(i / w * Math.PI * 2 * 20); x.fillStyle = `rgb(${18 + k * 16},${22 + k * 18},${44 + k * 30})`; x.fillRect(i, 0, 2, h); }
      if (!scallop) return;
      x.globalCompositeOperation = 'destination-out';
      const n = 12, rw = w / n / 2;
      for (let i = 0; i < n; i++) { x.beginPath(); x.ellipse((i + 0.5) * w / n, h, rw * 0.94, h * 0.2, 0, Math.PI, 0); x.fill(); }
    });
    M.cloth = std({ map: tex(cloth(false)), roughness: 0.95 });
    M.valance = std({ map: tex(cloth(true)), roughness: 0.95, alphaTest: 0.5 });
    // light: the side walls' tall windows (daylight through ground glass), the lobby's glass, lamps
    M.win = glow(tex(canvas(32, 256, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#f4f8fb'); g.addColorStop(1, '#c6d2dc');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(70,80,90,0.55)';
      for (let i = 1; i < 8; i++) x.fillRect(0, i * h / 8 - 1, w, 2);         // glazing bars
    })), 1.5);
    M.glass = glow(tex(canvas(256, 256, (x, w, h) => {
      x.fillStyle = '#dfe9ee'; x.fillRect(0, 0, w, h);
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(150,170,160,0.5)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = '#8a6a2a';                                               // brass frames: four leaves, a transom
      for (let i = 0; i <= 4; i++) x.fillRect(Math.min(w - 5, i * w / 4 - 2), 0, 5, h);
      x.fillRect(0, 0, w, 5); x.fillRect(0, h * 0.2, w, 5); x.fillRect(0, h - 5, w, 5);
    })), 1.1);
    M.grille = glow(tex(canvas(256, 128, (x, w, h) => {
      x.fillStyle = '#cfdadd'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#3d4a44'; x.lineWidth = 3;
      for (let i = -h; i < w + h; i += 22) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke(); x.beginPath(); x.moveTo(i + h, 0); x.lineTo(i, h); x.stroke(); }
    })), 0.9);
    const disc = (round) => canvas(64, 64, (x, w) => {
      x.clearRect(0, 0, w, w);
      x.fillStyle = '#fff6df';
      if (round) { x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 2, 0, Math.PI * 2); x.fill(); } else x.fillRect(0, 0, w, w);
    });
    M.lamp = std({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex(disc(true)), map: tex(disc(true)), emissiveIntensity: 1.6, alphaTest: 0.5 });
    M.tube = glow(tex(disc(false)), 1.5);
    // the clock on the balcony's parapet (the film: a round face in the middle)
    M.clock = std({ map: tex(canvas(128, 128, (x, w) => {
      x.clearRect(0, 0, w, w);
      x.fillStyle = '#3a3836'; x.beginPath(); x.arc(64, 64, 62, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#f1eee4'; x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#222'; x.lineCap = 'round';
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.lineWidth = i % 3 ? 2 : 4; x.beginPath(); x.moveTo(64 + Math.sin(a) * 44, 64 - Math.cos(a) * 44); x.lineTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50); x.stroke(); }
      x.lineWidth = 5; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + 24, 64 - 14); x.stroke();          // ten past two
      x.lineWidth = 3; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + 36, 64 - 21); x.stroke();
    })), roughness: 0.6, alphaTest: 0.5 });
    this.M = M;
    return M;
  }

  // ---------------------------------------------------------------- the whole
  build() {
    const M = this.materials();
    const b = this.b = new Builder(this.f), wb = this.wb = new Builder(this.f);
    this.lobby();
    for (const mir of [false, true]) this.tower(mir);
    this.passage();
    this.hall();
    this.balcony();
    this.sideWalls();
    this.stage();
    this.mainSeats();
    this.balconySeats();
    this.walkMesh = new THREE.Mesh(wb.geometry('w'), new THREE.MeshBasicMaterial({ visible: false }));
    this.walkMesh.geometry.computeBoundsTree?.();
    // (what the camera behind the walker stays in front of, and a note sticks to: walls, floors, ceilings; not seats)
    const SOLID = new Set(['wall', 'wallDim', 'pier', 'fin', 'ceil', 'ceilDim', 'parapet', 'dark', 'step', 'floor', 'terrazzo', 'stage', 'doorWood', 'win', 'glass', 'grille']);
    this.camMeshes = [];
    for (const [m, mat] of Object.entries(M)) {
      const g = b.geometry(m);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      mesh.name = 'auditorium_' + m;
      this.scene.add(mesh);
      if (SOLID.has(m)) { g.computeBoundsTree?.(); this.camMeshes.push(mesh); }
    }
    this.scene.add(this.walkMesh);
    // light: the lamps' even light from above and the day through the side windows (no shadow maps: the parts under
    // the balcony and the galleries have their own darker plaster)
    this.scene.add(new THREE.HemisphereLight(0xf3f1ea, 0x7a746c, 1.15));
    const [sx, sy] = this.cxy(this.UC, 12), [tx, ty] = this.cxy(this.UC, 30);
    const day = new THREE.DirectionalLight(0xfff4e4, 0.5);
    day.position.set(sx, this.f.z + 30, -sy);
    day.target.position.set(tx, this.f.z, -ty);
    this.scene.add(day, day.target);
    this.camRay = new THREE.Raycaster();
    this.camRay.firstHitOnly = true;
  }

  // doorways through the wall v = VL: [middle u, …] at ±6.2 m of the middle and the middle itself
  doorsAt(w) { return [this.UC - 6.2, this.UC, this.UC + 6.2].map((c) => [c - w / 2, c + w / 2]); }

  // ---------------------------------------------------------------- the lobby (the ground floor behind the doors)
  lobby() {
    const { b, wb, W, UC } = this, T0 = TOWER, T1 = W - TOWER;
    b.floor('terrazzo', T0, T1, V0, VL, 0, 1.2);
    b.ceil('ceil', T0, T1, V0, VL, LOBBY_H, 2);
    wb.floor('w', T0, T1, V0, VL, 0);
    // the front: glass doors in the three middle bays, a grilled window in each outer one, plaster between and over
    const gaps = [];
    for (let k = -2; k <= 2; k++) {
      const c = UC + k * BAY, a = c - BAY / 2 + 0.43, e = c + BAY / 2 - 0.43, door = Math.abs(k) < 2;
      gaps.push([a, e]);
      const z0 = door ? 0 : 0.7;
      b.quad(door ? 'glass' : 'grille', [e, V0, z0], [a, V0, z0], [a, V0, 2.45], [e, V0, 2.45], 1, 1, null, UV1);
      if (!door) b.wallV('wall', a, e, V0, 0, z0, 1, 2);
      b.wallV('wall', a, e, V0, 2.45, LOBBY_H, 1, 2);
    }
    for (const [a, e] of pieces(T0, T1, gaps)) b.wallV('wall', a, e, V0, 0, LOBBY_H, 1, 2);
    // the back: three doorways into the hall
    const doors = this.doorsAt(DOORS_1);
    for (const [a, e] of pieces(T0, T1, doors)) b.wallV('wall', a, e, VL, 0, LOBBY_H, -1, 2);
    for (const [a, e] of doors) { b.wallV('wall', a, e, VL, 2.2, LOBBY_H, -1, 2); this.frame(a, e, 0, 2.2); }
    // the ends: the towers' walls, a doorway to each stair
    for (const [u, side] of [[T0, 1], [T1, -1]]) {
      b.wallU('wall', V0, SV_A, u, 0, LOBBY_H, side, 2);
      b.wallU('wall', SV_A, VL, u, 2.3, LOBBY_H, side, 2);
    }
    // lamps: oblong, two rows
    for (let u = T0 + 2.3; u < T1 - 1; u += 3.6) for (const v of [2.6, 5.3]) b.quad('tube', [u - 0.6, v + 0.15, LOBBY_H - 0.01], [u + 0.6, v + 0.15, LOBBY_H - 0.01], [u + 0.6, v - 0.15, LOBBY_H - 0.01], [u - 0.6, v - 0.15, LOBBY_H - 0.01], 1, 1, null, UV1);
    this.wall([this.col0], T0, V0, T1, V0);
    for (const [a, e] of pieces(this.UA, this.UB, doors)) this.wall([this.col0], a, VL, e, VL);
  }
  // a doorway's frame in the wall v = VL: dark wood posts and head, seen from both sides
  frame(a, e, h0, h1) {
    const b = this.b, t = 0.07, d = 0.09;
    b.box('wood', a, a + t, VL - d, VL + d, h0, h1, 'XyY');
    b.box('wood', e - t, e, VL - d, VL + d, h0, h1, 'xyY');
    b.box('wood', a, e, VL - d, VL + d, h1 - t, h1, 'zyY');
  }

  // ---------------------------------------------------------------- a tower's stairs (north; the south one mirrored)
  // Four flights of ten risers between two landings: A by the lobby (the ground, the second and the third floors),
  // B under the tower's tall window (the half floors). Odd flights (the first, the third) go up from A to B along the
  // lobby's side of the spine wall, even ones back from B to A along the outer side.
  tower(mir) {
    const { b, wb, W } = this;
    const R = (a, c) => (mir ? [W - c, W - a] : [a, c]), U = (u) => (mir ? W - u : u), sd = (s) => (mir ? -s : s);
    const wallU = (m, v0, v1, u, h0, h1, side, s = 2) => b.wallU(m, v0, v1, U(u), h0, h1, sd(side), s);
    const wallV = (m, u0, u1, v, h0, h1, side, s = 2) => b.wallV(m, ...R(u0, u1), v, h0, h1, side, s);
    const TOP = F3 + LOBBY_H;
    const S1 = [S_SPINE[1], TOWER], S2 = [S_OUT, S_SPINE[0]];
    // the hall's own walls (inside faces)
    wallU('wall', V0, VL, S_OUT, 0, TOP, 1);
    wallV('wall', S_OUT, TOWER, VL, 0, TOP, -1);
    wallU('wall', V0, SV_A, TOWER, 0, TOP, -1);
    wallU('wall', SV_A, VL, TOWER, 2.3, F3, -1);
    wallU('wall', SV_A, VL, TOWER, F3 + 2.3, TOP, -1);
    wallU('doorWood', SV_A + 0.25, VL - 0.25, TOWER - 0.01, RISE * 20, RISE * 20 + 2.1, -1, 1.2);      // the second floor: a shut door
    // the front wall and the tower's tall window over landing B (landmarks/aud_cent.py: 1.28 m wide, from 1.17 m up)
    const wa = 4.4, we = 5.4;
    wallV('wall', S_OUT, wa, V0, 0, TOP, 1);
    wallV('wall', we, TOWER, V0, 0, TOP, 1);
    wallV('wall', wa, we, V0, 0, 1.17, 1);
    { const [a, e] = R(wa, we); b.quad('win', [e, V0, 1.17], [a, V0, 1.17], [a, V0, TOP], [e, V0, TOP], 1, 1, null, UV1); }
    b.ceil('ceil', ...R(S_OUT, TOWER), V0, VL, TOP, 2);
    // the spine wall between the flights
    b.box('wall', ...R(...S_SPINE), SV_B, SV_A, 0, TOP, 'xXyY', 2);
    // landings: A at 0, 3.25, 6.5; B at 1.625, 4.875
    b.floor('terrazzo', ...R(S_OUT, TOWER), SV_A, VL, 0, 1.2);
    wb.floor('w', ...R(S_OUT, TOWER), SV_A, VL, 0);
    for (const k of [1, 2]) {
      const h = k * 2 * FLIGHT * RISE;
      b.floor('step', ...R(S_OUT, TOWER), SV_A, VL, h, 1.2);
      b.ceil('ceilDim', ...R(S_OUT, TOWER), SV_A, VL, h - 0.2, 2);
      wallV('step', S_OUT, TOWER, SV_A, h - 0.2, h, -1);
      wb.floor('w', ...R(S_OUT, TOWER), SV_A, VL, h);
    }
    for (const k of [0, 1]) {
      const h = (k * 2 + 1) * FLIGHT * RISE;
      b.floor('step', ...R(S_OUT, TOWER), V0, SV_B, h, 1.2);
      b.ceil('ceilDim', ...R(S_OUT, TOWER), V0, SV_B, h - 0.2, 2);
      wallV('step', S_OUT, TOWER, SV_B, h - 0.2, h, 1);
      wb.floor('w', ...R(S_OUT, TOWER), V0, SV_B, h);
    }
    // the flights
    for (let n = 0; n < 4; n++) {
      const up = n % 2 === 0, [ua, ue] = R(...(up ? S1 : S2)), h0 = n * FLIGHT * RISE, h1 = h0 + FLIGHT * RISE;
      for (let i = 0; i < FLIGHT; i++) {
        const v = up ? SV_A - i * TREAD : SV_B + i * TREAD, hr = h0 + i * RISE;
        b.wallV('step', ua, ue, v, hr, hr + RISE, up ? 1 : -1, 1.2);
        if (i < FLIGHT - 1) b.floor('step', ua, ue, up ? v - TREAD : v, up ? v : v + TREAD, hr + RISE, 1.2);
      }
      // (walked: a slope from the first riser to the last)
      const [ha, he] = up ? [h1, h0] : [h0, h1];
      wb.quad('w', [ua, SV_B, ha], [ue, SV_B, ha], [ue, SV_A, he], [ua, SV_A, he]);
      if (n) b.quad('ceilDim', [ua, SV_A, he - 0.24], [ue, SV_A, he - 0.24], [ue, SV_B, ha - 0.24], [ua, SV_B, ha - 0.24], 2, 2);
    }
    // the ground floor: shut under the second flight; the third: a parapet where the stairs would go on up
    wallV('wall', ...S2, SV_A, 0, 2 * FLIGHT * RISE - 0.2, 1);
    b.box('parapet', ...R(...S1), SV_A - 0.12, SV_A, F3, F3 + 1.0, 'yYZ', 2);
    // to the walker: the hall's walls and the spine at every height; the way in from the lobby on the ground floor,
    // from the passage on the third, shut between
    const all = [this.col0, this.colMid, this.col2];
    this.wall(all, U(S_OUT), V0, U(S_OUT), VL);
    this.wall(all, U(S_OUT), V0, U(TOWER), V0);
    this.wall(all, U(S_OUT), VL, U(TOWER), VL);
    this.wall(all, U(TOWER), V0, U(TOWER), SV_A);
    this.wall(all, U((S_SPINE[0] + S_SPINE[1]) / 2), SV_B, U((S_SPINE[0] + S_SPINE[1]) / 2), SV_A);
    this.wall([this.colMid], U(TOWER), SV_A, U(TOWER), VL);
    this.wall([this.col0], U(S2[0]), SV_A, U(S2[1]), SV_A);
    this.wall([this.col2], U(S1[0]), SV_A, U(S1[1]), SV_A);
  }

  // ---------------------------------------------------------------- the third floor's passage behind the balcony
  passage() {
    const { b, wb, W } = this, T0 = TOWER, T1 = W - TOWER, H = F3 + LOBBY_H - 0.2;
    b.floor('terrazzo', T0, T1, CORR_V, VL, F3, 1.2);
    b.ceil('ceil', T0, T1, CORR_V, VL, H, 2);
    wb.floor('w', T0, T1, CORR_V, VL, F3);
    b.wallV('wall', T0, T1, CORR_V, F3, H, 1, 2);
    // (the rooms behind the front's tall windows: shut doors, no names -- none is known)
    for (let k = -2; k <= 2; k++) { const c = this.UC + k * BAY; b.wallV('doorWood', c - 0.5, c + 0.5, CORR_V + 0.01, F3, F3 + 2.1, 1, 1); }
    const doors = this.doorsAt(DOORS_3);
    for (const [a, e] of pieces(T0, T1, doors)) b.wallV('wall', a, e, VL, F3, H, -1, 2);
    for (const [a, e] of doors) { b.wallV('wall', a, e, VL, F3 + 2.1, H, -1, 2); this.frame(a, e, F3, F3 + 2.1); }
    for (const [u, side] of [[T0, 1], [T1, -1]]) {
      b.wallU('wall', CORR_V, SV_A, u, F3, H, side, 2);
      b.wallU('wall', SV_A, VL, u, F3 + 2.3, H, side, 2);
    }
    for (let u = T0 + 2.3; u < T1 - 1; u += 3.6) b.quad('tube', [u - 0.6, 5.7, H - 0.01], [u + 0.6, 5.7, H - 0.01], [u + 0.6, 5.4, H - 0.01], [u - 0.6, 5.4, H - 0.01], 1, 1, null, UV1);
    this.wall([this.col2], T0, CORR_V, T1, CORR_V);
    for (const [a, e] of pieces(this.UA, this.UB, doors)) this.wall([this.col2], a, VL, e, VL);
  }

  // ---------------------------------------------------------------- the hall: floor, ceiling, back wall
  hall() {
    const { b, wb, UA, UB, UC } = this;
    // the floor: level by the back wall, falling to the level before the stage
    for (const [m, B] of [['floor', b], ['w', wb]]) {
      B.quad(m, [UA, VL, 0], [UB, VL, 0], [UB, V_R0, 0], [UA, V_R0, 0], 2, 2);
      B.quad(m, [UA, V_R0, 0], [UB, V_R0, 0], [UB, V_R1, -DROP], [UA, V_R1, -DROP], 2, 2);
      B.quad(m, [UA, V_R1, -DROP], [UB, V_R1, -DROP], [UB, VS, -DROP], [UA, VS, -DROP], 2, 2);
    }
    // the ceiling: flat, a beam across at every pilaster of the side walls, round lamps let in between (the film)
    b.ceil('ceil', UA, UB, VL, VS, HALL_H, 2);
    for (let k = 0; k <= WIN_BAYS + 1; k++) {
      const v = Math.min(VS - 0.4, WIN_V0 + k * WIN_BAY);
      b.box('pier', UA, UB, v - 0.3, v + 0.3, HALL_H - 0.45, HALL_H, 'yYz', 2);
      if (k > WIN_BAYS) break;
      const vm = Math.min(VS - 1.2, v + WIN_BAY / 2);
      for (let j = 0; j < 6; j++) {
        const u = UA + (UB - UA) * (j + 0.5) / 6, r = 0.28, h = HALL_H - 0.01;
        b.quad('lamp', [u - r, vm + r, h], [u + r, vm + r, h], [u + r, vm - r, h], [u - r, vm - r, h], 1, 1, null, UV1);
      }
    }
    // the back wall: under the balcony the doorways from the lobby; over it the doorways from the third floor
    const d1 = this.doorsAt(DOORS_1), d3 = this.doorsAt(DOORS_3);
    for (const [a, e] of pieces(UA, UB, d1)) b.wallV('wallDim', a, e, VL, 0, SOFFIT, 1, 2);
    for (const [a, e] of d1) b.wallV('wallDim', a, e, VL, 2.2, SOFFIT, 1, 2);
    for (const [a, e] of pieces(UA, UB, d3)) b.wallV('wall', a, e, VL, F3, HALL_H, 1, 2);
    for (const [a, e] of d3) b.wallV('wall', a, e, VL, F3 + 2.1, HALL_H, 1, 2);
    // the box hung from the ceiling over the back of the balcony (the film; what it held is not known), two dark
    // openings in its face
    const bx = [UC - 2.6, UC + 2.6, VL, VL + 2.4, 8.9, HALL_H];
    b.box('parapet', ...bx, 'xXYz', 2);
    for (const s of [-1, 1]) b.wallV('dark', UC + s * 1.2 - 0.35, UC + s * 1.2 + 0.35, bx[3] + 0.01, 9.5, 9.9, 1);
    // to the walker: the side walls (the ground floor's from the back wall to the stage; upstairs to the galleries'
    // ends), the stage's front
    for (const u of [UA, UB]) { this.wall([this.col0], u, VL, u, VS); this.wall([this.col2], u, VL, u, GAL_V); }
    this.wall([this.col0], UA, VS, UB, VS);
  }

  // ---------------------------------------------------------------- the balcony and the side galleries
  balcony() {
    const { b, wb, UA, UB, UC } = this, G0 = UA + GAL_W, G1 = UB - GAL_W, back = BAL_V - BAL_F - BAL_ROWS * BAL_PITCH;
    // the back aisle on the third floor, then the rows' steps down to the front
    b.floor('step', UA, UB, VL, back, F3, 1.5);
    wb.floor('w', UA, UB, VL, back, F3);
    for (let k = 0; k < BAL_ROWS; k++) {
      const v0 = BAL_V - BAL_F - (k + 1) * BAL_PITCH, v1 = k ? v0 + BAL_PITCH : BAL_V, h = balH(k);
      b.floor('step', UA, UB, v0, v1, h, 1.5);
      b.wallV('step', UA, UB, v0, h, h + BAL_R, 1, 1.5);
      wb.floor('w', UA, UB, v0, v1, h);
    }
    // the ceiling under it: flat, two rows of oblong lamps (the film)
    b.ceil('ceilDim', UA, UB, VL, BAL_V, SOFFIT, 2);
    for (const v of [BAL_V - 3.2, BAL_V - 6.8]) for (let j = 0; j < 6; j++) {
      const u = UA + (UB - UA) * (j + 0.5) / 6;
      b.quad('tube', [u - 0.75, v + 0.18, SOFFIT - 0.01], [u + 0.75, v + 0.18, SOFFIT - 0.01], [u + 0.75, v - 0.18, SOFFIT - 0.01], [u - 0.75, v - 0.18, SOFFIT - 0.01], 1, 1, null, UV1);
    }
    // the parapet: a plain band from the ceiling below to a rail's height over the front row; the clock in its middle
    const top = BAL_H + PARAPET;
    b.wallV('parapet', G0, G1, BAL_V, SOFFIT, top, 1, 2);
    b.wallV('parapet', G0, G1, BAL_V - 0.12, BAL_H, top, -1, 2);
    b.floor('parapet', G0, G1, BAL_V - 0.12, BAL_V, top, 2);
    b.quad('clock', [UC + 0.42, BAL_V + 0.02, SOFFIT + 0.18], [UC - 0.42, BAL_V + 0.02, SOFFIT + 0.18], [UC - 0.42, BAL_V + 0.02, SOFFIT + 1.02], [UC + 0.42, BAL_V + 0.02, SOFFIT + 1.02], 1, 1, null, UV1);
    this.wall([this.col2], G0, BAL_V, G1, BAL_V);
    // the galleries along the side walls, from the balcony's front corners towards the stage
    for (const mir of [false, true]) {
      const [u0, u1] = mir ? [G1, UB] : [UA, G0], gu = mir ? G1 : G0, out = mir ? -1 : 1;
      b.floor('step', u0, u1, BAL_V, GAL_V, BAL_H, 1.5);
      wb.floor('w', u0, u1, BAL_V, GAL_V, BAL_H);
      b.ceil('ceilDim', u0, u1, BAL_V, GAL_V, SOFFIT - 0.1, 2);
      b.wallU('parapet', BAL_V, GAL_V, gu, SOFFIT - 0.1, top, out, 2);
      b.wallU('parapet', BAL_V, GAL_V, gu - out * 0.12, BAL_H, top, -out, 2);
      b.floor('parapet', Math.min(gu, gu - out * 0.12), Math.max(gu, gu - out * 0.12), BAL_V, GAL_V, top, 2);
      b.wallV('parapet', u0, u1, GAL_V, SOFFIT - 0.1, top, 1, 2);
      b.wallV('parapet', u0, u1, GAL_V - 0.12, BAL_H, top, -1, 2);
      b.floor('parapet', u0, u1, GAL_V - 0.12, GAL_V, top, 2);
      this.wall([this.col2], gu, BAL_V, gu, GAL_V);
      this.wall([this.col2], u0, GAL_V, u1, GAL_V);
    }
  }

  // ---------------------------------------------------------------- the side walls: plaster, and over the galleries
  // broad pilasters with three tall narrow windows between each two, up to the ceiling's beams (the film)
  sideWalls() {
    const { b, UA, UB } = this;
    for (const mir of [false, true]) {
      const u = mir ? UB : UA, s = mir ? -1 : 1, win = [];
      const X = (d) => u + s * d, R = (a, c) => (a < c ? [a, c] : [c, a]);
      for (let k = 0; k <= WIN_BAYS; k++) {
        const v = WIN_V0 + k * WIN_BAY;
        b.box('pier', ...R(X(0), X(0.3)), v - 0.45, v + 0.45, BAL_H, HALL_H - 0.45, mir ? 'xyY' : 'XyY', 2);
        if (k === WIN_BAYS) break;
        // three windows 0.5 m wide, a fin between: the bay's 3.7 m between the pilasters
        for (let j = 0; j < 3; j++) {
          const c = v + 0.45 + 3.7 * (j + 0.5) / 3;
          win.push([c - 0.27, c + 0.27]);
          const q = [[X(0.02), c - 0.27, BAL_H + 0.3], [X(0.02), c + 0.27, BAL_H + 0.3], [X(0.02), c + 0.27, HALL_H - 0.75], [X(0.02), c - 0.27, HALL_H - 0.75]];
          if (mir) b.quad('win', q[1], q[0], q[3], q[2], 1, 1, null, UV1); else b.quad('win', ...q, 1, 1, null, UV1);
          if (j < 2) { const f = v + 0.45 + 3.7 * (j + 1) / 3; b.box('fin', ...R(X(0), X(0.22)), f - 0.2, f + 0.2, BAL_H + 0.3, HALL_H - 0.75, mir ? 'xyY' : 'XyY', 2); }
        }
      }
      // the wall itself: dim under the galleries' level, light above
      b.wallU('wallDim', VL, VS, u, -DROP, BAL_H, s, 2);
      b.wallU('wall', VL, VS, u, BAL_H, HALL_H, s, 2);
    }
  }

  // ---------------------------------------------------------------- the stage
  stage() {
    const { b, UA, UB, UC, VE } = this, SH = -DROP + STAGE_H, top = SH + OPEN_H, a = UC - OPEN_W, e = UC + OPEN_W;
    // the wall round the opening, the stage's front under it (boards)
    b.wallV('wall', UA, a, VS, -DROP, HALL_H, -1, 2);
    b.wallV('wall', e, UB, VS, -DROP, HALL_H, -1, 2);
    b.wallV('wall', a, e, VS, top, HALL_H, -1, 2);
    b.wallV('wood', a, e, VS, -DROP, SH, -1, 1.5);
    b.box('pier', a, e, VS - 0.06, VS, SH - 0.06, SH, 'yzZ', 2);                  // the floor's edge
    // the opening's reveals, the stage's floor, walls and loft
    b.wallU('wall', VS, VS + 0.5, a, SH, top, 1, 2);
    b.wallU('wall', VS, VS + 0.5, e, SH, top, -1, 2);
    b.ceil('wall', a, e, VS, VS + 0.5, top, 2);
    b.quad('stage', [UC - STAGE_W, VS, SH], [UC + STAGE_W, VS, SH], [UC + STAGE_W, VE, SH], [UC - STAGE_W, VE, SH], 3, 1.6);
    b.wallU('dark', VS, VE, UC - STAGE_W, SH, 9.5, 1, 2);
    b.wallU('dark', VS, VE, UC + STAGE_W, SH, 9.5, -1, 2);
    b.ceil('dark', UC - STAGE_W, UC + STAGE_W, VS, VE, 9.5, 2);
    b.wallV('dark', UC - STAGE_W, a, VS + 0.5, SH, 9.5, 1, 2);                    // (behind the opening's sides)
    b.wallV('dark', e, UC + STAGE_W, VS + 0.5, SH, 9.5, 1, 2);
    // the cloths: the valance (scalloped hem) and a leg at either side
    b.quad('valance', [a, VS + 0.7, top - 1.5], [e, VS + 0.7, top - 1.5], [e, VS + 0.7, top + 0.3], [a, VS + 0.7, top + 0.3], 1, 1, null, [0, 0, 4, 0, 4, 1, 0, 1]);
    for (const [u0, u1] of [[a - 0.4, a + 1.5], [e - 1.5, e + 0.4]]) b.quad('cloth', [u0, VS + 0.9, SH], [u1, VS + 0.9, SH], [u1, VS + 0.9, top + 0.3], [u0, VS + 0.9, top + 0.3], 1.2, 4);
    this.chapel();
    // the back wall: plaster, a stepped recess either side of the middle (the film)
    const VB = VE, niches = [];
    for (const s of [-1, 1]) niches.push([UC + s * 5.6 - 2.9, UC + s * 5.6 + 2.9]);
    for (const [p, q] of pieces(UC - STAGE_W, UC + STAGE_W, niches)) b.wallV('wall', p, q, VB, SH, 9.5, -1, 2);
    for (const [p, q] of niches) {
      b.wallV('wall', p, q, VB, SH, SH + 0.5, -1, 2);
      b.wallV('wall', p, q, VB, SH + 5.3, 9.5, -1, 2);
      let [u0, u1, h0, h1, v] = [p, q, SH + 0.5, SH + 5.3, VB];
      for (let k = 0; k < 3; k++) {                     // three steps in: each a frame 0.28 m wide, 0.12 m deep
        const d = 0.12, t = 0.28, last = k === 2;
        b.wallU('wall', v, v + d, u0, h0, h1, 1, 2); b.wallU('wall', v, v + d, u1, h0, h1, -1, 2);
        b.floor('wall', u0, u1, v, v + d, h0, 2); b.ceil('wall', u0, u1, v, v + d, h1, 2);
        v += d;
        if (last) { b.wallV('wallDim', u0, u1, v, h0, h1, -1, 2); break; }
        b.wallV('wall', u0, u0 + t, v, h0, h1, -1, 2); b.wallV('wall', u1 - t, u1, v, h0, h1, -1, 2);
        b.wallV('wall', u0 + t, u1 - t, v, h0, h0 + t, -1, 2); b.wallV('wall', u0 + t, u1 - t, v, h1 - t, h1, -1, 2);
        u0 += t; u1 -= t; h0 += t; h1 -= t;
      }
    }
  }

  // ---------------------------------------------------------------- the stage set for chapel
  // a bar of n sides from a to b (points (u, v, h)), r thick
  rod(m, a, b, r, n = 6) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, k = d.map((q) => q / l);
    const x = Math.abs(k[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    let e1 = [k[1] * x[2] - k[2] * x[1], k[2] * x[0] - k[0] * x[2], k[0] * x[1] - k[1] * x[0]];
    const l1 = Math.hypot(...e1); e1 = e1.map((q) => q / l1);
    const e2 = [k[1] * e1[2] - k[2] * e1[1], k[2] * e1[0] - k[0] * e1[2], k[0] * e1[1] - k[1] * e1[0]];
    const ring = (o, i) => { const t = i / n * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r; return [o[0] + e1[0] * c + e2[0] * s, o[1] + e1[1] * c + e2[1] * s, o[2] + e1[2] * c + e2[2] * s]; };
    for (let i = 0; i < n; i++) this.b.quad(m, ring(a, i), ring(a, i + 1), ring(b, i + 1), ring(b, i), 1, 1);
  }
  // a microphone on the end of a bar from a towards b: its body along the bar, a round head
  mic(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, at = (t) => a.map((q, i) => q + d[i] / l * t);
    this.rod('iron', at(0), at(0.13), 0.016, 6);
    this.rod('micHead', at(0.13), at(0.19), 0.028, 8);
    this.b.quad('micHead', ...[0, 1, 2, 3].map((i) => { const q = at(0.19); const t = i / 4 * Math.PI * 2; return [q[0] + Math.cos(t) * 0.028, q[1], q[2] + Math.sin(t) * 0.028]; }).reverse(), 1, 1);
  }
  // The stage as it was set for chapel (연세춘추 1997-06-02 10면: the hall seen from the back of the ground floor
  // during the common prayer; 1994-03-28 7면: the pulpit from in front. Seen, not stored: reference/고증/3.7.1).
  // u: the hall's north is the audience's left.
  // - the pulpit: three white boxes side by side near the stage's front, about 4 m across and 1 m high, a dark round
  //   badge on the middle one's front (its pattern cannot be read), a low white reading desk on it; two slim
  //   microphones on the desk (1994)
  // - a row of chairs in white covers at the back on the left, facing the hall; one more behind the pulpit (1994)
  // - pale pleated curtains before the plain parts of the back wall (between the two recesses, and at the right end;
  //   the left end as its mirror), and on the middle one, high up, a thin dark cross in a burst of rays, a pale
  //   half round under its arms (1994; the 1997 picture is cut below it)
  // - at the right, a dark upright box a shoulder high with a white sheet on it: taken for an upright piano
  chapel() {
    const { b, UC, VE } = this, SH = -DROP + STAGE_H;
    const v0 = VS + 1.3, D = 0.55, H = 0.98;
    for (const [p, q] of [[UC - 2.0, UC - 0.76], [UC - 0.75, UC + 0.75], [UC + 0.76, UC + 2.0]]) {
      b.box('pulpit', p, q, v0, v0 + D, SH + 0.03, SH + H, 'xXyYZ', 1);
      b.box('pulpitFoot', p + 0.03, q - 0.03, v0 + 0.03, v0 + D - 0.03, SH, SH + 0.03, 'xXyY', 1);       // (a dark gap under each)
    }
    b.quad('badge', [UC - 0.19, v0 - 0.006, SH + 0.3], [UC + 0.19, v0 - 0.006, SH + 0.3], [UC + 0.19, v0 - 0.006, SH + 0.68], [UC - 0.19, v0 - 0.006, SH + 0.68], 1, 1, null, UV1);
    // the reading desk: a white box on the middle one, its top sloping to the speaker
    const d0 = v0 + 0.06, d1 = v0 + 0.5, a = UC - 0.6, e = UC + 0.6, t0 = SH + H + 0.28, t1 = SH + H + 0.16;
    b.box('pulpit', a, e, d0, d1, SH + H, t1, 'xXY', 1);
    b.quad('pulpit', [a, d0, SH + H], [e, d0, SH + H], [e, d0, t0], [a, d0, t0], 1, 1);
    b.quad('pulpit', [a, d0, t0], [e, d0, t0], [e, d1, t1], [a, d1, t1], 1, 1);
    for (const s of [-1, 1]) {
      const u = s < 0 ? a : e, q = [[u, d0, t1], [u, d1, t1], [u, d1, t1], [u, d0, t0]];
      b.quad('pulpit', ...(s > 0 ? q : [q[1], q[0], q[3], q[3]]), 1, 1);
    }
    for (const s of [-1, 1]) {                       // two slim microphones: a neck out of the desk, bent to the speaker
      const n0 = [UC + s * 0.14, d0 + 0.1, t0 - 0.03], n1 = [UC + s * 0.13, d0 + 0.12, t0 + 0.2], n2 = [UC + s * 0.1, d0 + 0.26, t0 + 0.3];
      this.rod('iron', n0, n1, 0.008); this.rod('iron', n1, n2, 0.008);
      this.mic(n2, [n2[0] - s * 0.01, n2[1] + 0.2, n2[2] + 0.06]);
    }
    // chairs in white covers: a row at the back on the left, one behind the pulpit
    for (let i = 0; i < 7; i++) this.stageChair(UC - 8.0 + i * 0.62, VS + 6.4, SH);
    this.stageChair(UC - 0.95, VS + 3.3, SH);
    // the back wall's curtains, a hand off the floor, and the cross on the middle one
    const vc = VE - 0.25;
    for (const [p, q] of [[UC - 2.7, UC + 2.7], [UC + 8.5, UC + STAGE_W], [UC - STAGE_W, UC - 8.5]])
      b.quad('drape', [p, vc, SH + 0.25], [q, vc, SH + 0.25], [q, vc, 9.5], [p, vc, 9.5], 1.5, 4);
    b.quad('cross', [UC - 1.3, vc - 0.12, SH + 1.95], [UC + 1.3, vc - 0.12, SH + 1.95], [UC + 1.3, vc - 0.12, SH + 5.73], [UC - 1.3, vc - 0.12, SH + 5.73], 1, 1, null, UV1);
    // the upright piano at the right, its back to the hall's left: the case, the keys' shelf, a stool, a sheet on top
    const pu = UC + 6.5, pv = VS + 1.9;
    b.box('piano', pu, pu + 0.38, pv, pv + 1.5, SH, SH + 1.25, 'xXyYZ', 1);
    b.box('piano', pu + 0.38, pu + 0.66, pv, pv + 1.5, SH + 0.6, SH + 0.74, 'XyYzZ', 1);
    b.box('keys', pu + 0.42, pu + 0.64, pv + 0.06, pv + 1.44, SH + 0.74, SH + 0.745, 'Z', 1);
    for (const v of [pv, pv + 1.42]) b.box('piano', pu + 0.38, pu + 0.62, v, v + 0.08, SH, SH + 0.6, 'XyY', 1);
    b.box('piano', pu + 0.95, pu + 1.3, pv + 0.5, pv + 1.0, SH + 0.44, SH + 0.5, 'xXyYzZ', 1);
    for (const u of [pu + 0.97, pu + 1.24]) for (const v of [pv + 0.52, pv + 0.94]) b.box('piano', u, u + 0.04, v, v + 0.04, SH, SH + 0.44, 'xXyY', 1);
    for (const sd of [1, -1]) {                       // (a sheet leaning on the top, seen from both sides)
      const q = [[pu + 0.1, pv + 0.5, SH + 1.25], [pu + 0.1, pv + 0.82, SH + 1.25], [pu + 0.2, pv + 0.82, SH + 1.56], [pu + 0.2, pv + 0.5, SH + 1.56]];
      b.quad('sheet', ...(sd > 0 ? q : q.reverse()), 1, 1);
    }
  }
  // a chair of the stage: dark wood, a white cover over its back and seat (the 1997 picture)
  stageChair(c, vb, h) {
    const b = this.b, a = c - 0.25, e = c + 0.25;
    for (const u of [a, e - 0.04]) for (const v of [vb - 0.48, vb - 0.04]) b.box('wood', u, u + 0.04, v, v + 0.04, h, h + 0.42, 'xXyY', 1);
    b.box('wood', a, e, vb - 0.48, vb, h + 0.42, h + 0.44, 'xXyYz', 1);
    b.box('cover', a - 0.005, e + 0.005, vb - 0.485, vb + 0.005, h + 0.44, h + 0.5, 'xXyYZ', 1);
    b.box('cover', a - 0.005, e + 0.005, vb - 0.07, vb + 0.005, h + 0.5, h + 0.98, 'xXyYZ', 1);
  }

  // ---------------------------------------------------------------- seats
  // One wooden seat: a board back with a rounded top, the seat down; rows share a rail under the seats and a standard
  // at each end. (u0: the block's start; n seats; vb: the row's back line; h: its floor)
  row(u0, n, vb, h) {
    const b = this.b, u1 = u0 + n * SEAT_W;
    for (let i = 0; i < n; i++) {
      const c = u0 + (i + 0.5) * SEAT_W, a = c - 0.21, e = c + 0.21;
      b.quad('back', [e, vb + 0.07, h + 0.4], [a, vb + 0.07, h + 0.4], [a, vb + 0.03, h + 0.88], [e, vb + 0.03, h + 0.88], 1, 1, null, UV1);
      b.quad('back', [a, vb + 0.05, h + 0.4], [e, vb + 0.05, h + 0.4], [e, vb + 0.01, h + 0.88], [a, vb + 0.01, h + 0.88], 1, 1, null, UV1);
      b.box('wood', a, e, vb + 0.08, vb + 0.5, h + 0.39, h + 0.43, 'ZY', 1);
      this.seats.push({ u: c, v: vb + 0.3, h });
    }
    b.box('iron', u0, u1, vb + 0.2, vb + 0.26, h, h + 0.39, 'yY', 1);
    for (const u of [u0 - 0.04, u1]) b.box('wood', u, u + 0.04, vb, vb + 0.5, h, h + 0.62, 'xXyYZ', 1);
  }
  // blocks of a row: [[first u, seats], …] from the seats to a block, the side aisles and the inner aisles between
  blocks(list, side) {
    const { UA, UB } = this, seats = list.reduce((s, n) => s + n, 0);
    const inner = (UB - UA - 2 * side - seats * SEAT_W) / (list.length - 1), out = [];
    let u = UA + side;
    for (const n of list) { out.push([u, n]); u += n * SEAT_W + inner; }
    return out;
  }
  mainSeats() {
    const B = this.blocks(MAIN, 1.3);
    const groups = [[V_R0 + 0.15, CROSS[0]], [CROSS[1] + 0.15, V_R1 - 0.6]];
    this.mainRows = 0;
    for (const [v0, v1] of groups) {
      const n = Math.floor((v1 - v0 - 0.5) / PITCH) + 1;
      for (let i = 0; i < n; i++) { const vb = v0 + i * PITCH; for (const [u, k] of B) this.row(u, k, vb, floorH(vb + 0.5)); }
      for (const [u, k] of B) this.block(this.col0, u - 0.04, u + k * SEAT_W + 0.04, v0 - 0.02, v0 + (n - 1) * PITCH + 0.52);
      this.mainRows += n;
    }
  }
  balconySeats() {
    const B = this.blocks(UPPER, GAL_W);
    for (let k = 0; k < BAL_ROWS; k++) {
      const vb = BAL_V - BAL_F - (k + 1) * BAL_PITCH + 0.1;
      for (const [u, n] of B) this.row(u, n, vb, balH(k));
    }
    for (const [u, n] of B) this.block(this.col2, u - 0.04, u + n * SEAT_W + 0.04, BAL_V - BAL_F - BAL_ROWS * BAL_PITCH + 0.08, BAL_V - 0.12);
  }

  // the walker's walls at (u, v), its feet h over the lobby's floor
  colAt(u, v, h) {
    const stair = v < VL && (u < TOWER || u > this.W - TOWER);
    return stair ? (h < 0.9 ? this.col0 : h > F3 - 0.9 ? this.col2 : this.colMid) : h > 1.8 ? this.col2 : this.col0;
  }
  // where the walker is set down for a note (indoors.js _arrive: `at` is 1.8 m before it, at the note's height): the
  // aisles are narrower than that, so the nearest spot of that floor it can walk on from, not one among the seats
  arrive(at) {
    const down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3();
    const ground = (x, y) => {
      this.camRay.set(from.set(x, at.z + 0.3, -y), down);
      this.camRay.far = 14;
      const g = this.camRay.intersectObject(this.walkMesh, false)[0];
      return g ? g.point.y : null;
    };
    // (the floor the note is over: under a point just before it -- `at` itself may be past a gallery's parapet or
    // on the other flight of a stair)
    const g0 = ground(at.x - Math.sin(at.yaw) * 1.4, at.y + Math.cos(at.yaw) * 1.4) ?? ground(at.x, at.y);
    if (g0 === null) return { ...this.start(), z: this.f.z };
    // rings outwards, the nearest first: clear of the walls and seats of that floor, on a floor of about that height
    for (let r = 0; r <= 4; r += 0.2) {
      const n = r ? Math.ceil(r * 12) : 1;
      for (let k = 0; k < n; k++) {
        const x = at.x + r * Math.cos(k / n * Math.PI * 2), y = at.y + r * Math.sin(k / n * Math.PI * 2), g = ground(x, y);
        if (g === null || Math.abs(g - g0) > 0.9) continue;
        const [u, v] = this.uv(x, y);
        if (this.colAt(u, v, g - this.f.z).clear(x, y, 0.36)) return { ...at, x, y, z: g + 0.4 };
      }
    }
    return { ...this.start(), z: this.f.z };
  }

  // ---------------------------------------------------------------- each frame
  update(dt, player) {
    this.t += dt;
    const [u, v] = this.uv(player.pos.x, -player.pos.z), h = player.pos.y - this.f.z;
    // the walker's walls by where it is: in a tower's stair hall by its height (the ground floor's way in, the shut
    // second floor, the third floor's way out); elsewhere the ground floor's or the balcony's
    player.col = this.colAt(u, v, h);
    // the camera behind the walker: under the low ceilings (the lobby, the stairs, the passage, under the balcony and
    // the galleries) kept low and near, free in the hall
    const low = v < VL || (h < 1.8 && (v < BAL_V + 1 || u < this.UA + GAL_W + 1 || u > this.UB - GAL_W - 1));
    player.camTop = low ? 2.25 : null;
    player.camDistMax = low ? 3.4 : null;
    // out by the front doors, once the walker has been further in
    if (v > 3.4 || h > 1) this.outArmed = true;
    if (this.outArmed && h < 0.5 && v < V0 + 0.8 && Math.abs(u - this.UC) < BAY * 1.5) { this.outArmed = false; this.onLeave?.(); return; }
    for (const p of this.people) p.a.mixer.update(dt);
  }
  // the place's name at (x, y campus, z 해발: the walker's feet), for the HUD and a note put there
  placeAt(x, y, z) {
    const [u, v] = this.uv(x, y), h = z - this.f.z;
    if (v < VL) return u < TOWER || u > this.W - TOWER ? '대강당 계단' : h > 3 ? '대강당 3층 복도' : '대강당 로비';
    if (h > 1.8) return v > BAL_V ? '대강당 2층 옆 객석' : '대강당 2층 객석';
    return v > V_R1 ? '대강당 무대 앞' : '대강당 1층 객석';
  }
  prompt() { return null; }
  action() { return false; }
  // the camera behind the walker (player.js camClip): in front of the walls and ceilings between it and the head;
  // pulled in at once, let out again slowly (a wall's edge passing the line made it jump in and out)
  camClip(head, cam) {
    const d = this._cd || (this._cd = new THREE.Vector3());
    d.subVectors(cam, head);
    const len = d.length();
    if (len < 0.05) return;
    d.divideScalar(len);
    this.camRay.set(head, d);
    this.camRay.far = len + 0.3;
    const hit = this.camRay.intersectObjects(this.camMeshes, false)[0];
    const want = hit ? Math.max(0.15, hit.distance - 0.35) : len, now = performance.now();
    const dt = Math.min(0.1, (now - (this._clipT ?? now)) / 1000);
    this._clipT = now;
    this._clipL = want < (this._clipL ?? len) ? want : this._clipL + (want - this._clipL) * (1 - Math.exp(-dt * 3));
    if (this._clipL < len - 0.005) cam.copy(head).addScaledVector(d, this._clipL);
  }

  // ---------------------------------------------------------------- people
  // A few sit in the seats, looking at the stage: some of the game's students sat down, each frozen into a mesh (their
  // far model's), copied to seats here and there as one mesh a look (library.js fillSeats). Clothes: the game's season
  async populate() {
    const { cast } = this.o;
    if (!cast || !this.seats.length) return;
    const r = rnd(1958), mob = this.o.mobile, n = mob ? 28 : 110, nv = mob ? 4 : 9, looks = [];
    const [x0, y0] = this.cxy(10, 10), yaw = this.yawFor(0, 1) + Math.PI;
    for (let k = 0; k < nv; k++) {
      const id = STUDENTS[(k * 5 + 2) % STUDENTS.length];
      const a = cast.make(id, null, crowdLook(id, 1300 + k));
      play(a, 'sit', { fade: 0 });
      a.mixer.update(r() * 2);
      a.holder.position.set(x0, this.f.z, -y0);
      a.holder.rotation.y = yaw;
      a.holder.updateMatrixWorld(true);
      // the hips onto the seat (by where the sit clip has the thighs)
      const legs = ['UpperLegL', 'UpperLegR'].map((q) => a.root.getObjectByName(q)).filter(Boolean);
      let hy = 0.29 * a.tall;
      if (legs.length) hy = legs.reduce((s, q) => s + q.getWorldPosition(new THREE.Vector3()).y, 0) / legs.length - a.holder.position.y;
      a.holder.position.y = this.f.z + 0.43 + 0.085 - hy;
      a.mixer.update(0);
      a.holder.updateMatrixWorld(true);
      const baked = bake(a);
      if (baked) looks.push({ ...baked, seats: [] });
      if (k % 3 === 2) await new Promise((res) => requestAnimationFrame(res));
    }
    if (!looks.length) return;
    // which seats: more towards the front and the middle of the ground floor, some on the balcony; no two the same
    const taken = new Set();
    for (let k = 0; k < n * 4 && taken.size < n; k++) {
      const i = Math.floor(r() * this.seats.length), q = this.seats[i];
      const keep = q.h > 1 ? 0.35 : 0.45 + 0.55 * (q.v - V_R0) / (V_R1 - V_R0);
      if (r() < keep) taken.add(i);
    }
    [...taken].forEach((i, k) => looks[k % looks.length].seats.push(this.seats[i]));
    const M = new THREE.Matrix4();
    for (const lk of looks) {
      if (!lk.seats.length) { lk.geo.dispose(); continue; }
      const geos = lk.seats.map((q) => {
        const [x, y] = this.cxy(q.u, q.v);
        return lk.geo.clone().applyMatrix4(M.makeTranslation(x - x0, q.h, -y + y0));
      });
      const g = mergeGeometries(geos);
      geos.forEach((q) => q.dispose());
      lk.geo.dispose();
      if (!g) continue;
      const mesh = new THREE.Mesh(g, lk.material);
      mesh.name = 'auditorium_sitters';
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
    }
  }

  // ---------------------------------------------------------------- the walker in and out
  // in: inside the middle doors, facing the hall
  start() {
    const [x, y] = this.cxy(this.UC, V0 + 1.9);
    return { x, y, z: this.f.z, yaw: this.yawFor(0, 1) };
  }
  // out: on the porch before the doors, the hall behind
  out() {
    const { mx, my, front: { n } } = this.door;
    return { x: mx + n[0] * 1.3, y: my + n[1] * 1.3, yaw: Math.atan2(n[0], -n[1]) - Math.PI };
  }

  dispose() {
    const p = this.o.player;
    if (p) { p.camTop = null; p.camDistMax = null; }
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.name.startsWith('auditorium_') && o.name !== 'auditorium_sitters') { for (const k of ['map', 'emissiveMap']) o.material[k]?.dispose(); o.material.dispose(); }
    });
    for (const q of this.people) q.a.holder.parent?.remove(q.a.holder);
  }
}
