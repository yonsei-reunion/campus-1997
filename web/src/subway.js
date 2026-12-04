// 2호선 신촌역 안 (2026-12-05): the stairs down from one of the junction's entrances (campus.json town.entrances), a
// passage, the concourse (매표소, 승차권 자동발매기, the gates) and the stairs down to its side platform, the trains of
// both ways coming in and going out; the walker goes as far as the gates (GATES_OPEN). Loaded only when the walker
// says yes to 「신촌역 안으로 들어가시겠습니까?」
// (main.js enterSubway: a dynamic import, no file of its own beyond this code: every surface is drawn here, its
// pictures on canvases), and drawn as a scene of its own: while the walker is inside, nothing of the campus or the
// streets is updated or drawn (main.js frame), so it costs the walk outside nothing.
//
// The 1997 station (고증 4.10.13): opened 1984-05-22, under 신촌로 at the junction; two side platforms on two tracks, one
// way each (no crossing over inside the gates), so the north corners' stairs (1 - 4, 8) go to the platform for 이대 ·
// 시청 (외선순환, left-hand running: the north track eastwards) and the south ones' (5 - 7) to the one for 홍대입구 ·
// 합정 (내선순환). No platform doors then (2009), magnetic tickets through tripod gates. The layout below is the
// usual shallow cut-and-cover station of the line (concourse B1, platform B2), not the plan of 신촌역 itself.
//
// Coordinates: built straight in the world (three: x east, y up, z = -north), from the entrance's own frame: u along
// its long side towards the open end, v to the left, h over the walk at the open end. The walker goes down the flight
// towards -u.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Colliders } from './player.js';
import { crowdLook, play, STUDENTS } from './characters.js';

const RISE = 0.165, TREAD = 0.30;          // the flights' steps (m)
const FLIGHT = 20, LANDING = 1.6;          // risers a flight down from the street, the landing between two flights
const B1 = -2 * FLIGHT * RISE;             // the concourse floor under the walk (-6.6 m)
const CEIL = 2.7;                          // the passage's ceiling over its floor; the concourse's: CEIL_HALL
const CEIL_HALL = 3.1;
const PF_FLIGHT = 19;
const B2 = B1 - 2 * PF_FLIGHT * RISE;      // the platform's floor (-12.9 m)
const PF_W = 5.0, PF_LEN = 200, TRACK_W = 4.2, PF_H = 1.1;   // platform width, length, a track's bed, platform over the rail
const CAR = 19.5, CARS = 10;               // 2호선's ten cars
// the gates stay shut to the walker (no ticket: 2026-12-05, the user's word): the concourse is walked up to them, the
// platform and its trains stand beyond (heard, not reached). true: the gaps are open and the platform is peopled
const GATES_OPEN = false;
const SOUTH = new Set([5, 6, 7]);          // the stairs on the south corners (tools/sinchon_rotary.py EXITS)
const FONT = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

// ---------------------------------------------------------------- canvas pictures
function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function tex(c, rx = 1, ry = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// a small random generator (the same pictures every time)
function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// tiles: n x n per picture, a grout of g px, the face colour varied a little
function tiles(n, size, face, grout, g, seed, speck = 0) {
  return canvas(size, size, (x, w) => {
    const r = rnd(seed), s = w / n;
    x.fillStyle = grout; x.fillRect(0, 0, w, w);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const k = (r() - 0.5) * 10;
      x.fillStyle = `rgb(${face[0] + k},${face[1] + k},${face[2] + k})`;
      x.fillRect(i * s + g / 2, j * s + g / 2, s - g, s - g);
    }
    for (let i = 0; i < speck; i++) {             // terrazzo's chips
      const v = 60 + r() * 120;
      x.fillStyle = `rgba(${v},${v},${v * 0.95},0.55)`;
      x.fillRect(r() * w, r() * w, 1 + r() * 2.5, 1 + r() * 2.5);
    }
  });
}

// a sign board: lines [{t, size, color, x?, align?, y}] on a ground colour, an optional band
function board(w, h, bg, items, band = null) {
  return canvas(w, h, (x) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    if (band) { x.fillStyle = band.color; x.fillRect(band.x ?? 0, band.y ?? 0, band.w ?? w, band.h); }
    for (const it of items) {
      if (it.circle) {
        x.fillStyle = it.circle; x.beginPath(); x.arc(it.x, it.y, it.r, 0, Math.PI * 2); x.fill();
        continue;
      }
      x.fillStyle = it.color ?? '#111';
      x.font = `${it.weight ?? 700} ${it.size}px ${FONT}`;
      x.textAlign = it.align ?? 'center';
      x.textBaseline = 'middle';
      x.fillText(it.t, it.x ?? w / 2, it.y);
    }
  });
}

// ---------------------------------------------------------------- geometry
// One buffer per material, built in the world from the entrance's (u, v, h)
class Builder {
  constructor(frame) {
    this.f = frame;
    this.parts = new Map();
  }
  w(u, v, h) {
    const { x, y, z, c, s } = this.f;
    return [x + u * c - v * s, z + h, -(y + u * s + v * c)];
  }
  part(m) {
    if (!this.parts.has(m)) this.parts.set(m, { p: [], n: [], uv: [], i: [] });
    return this.parts.get(m);
  }
  // a quad of four (u, v, h) corners (counter-clockwise seen from the front), uv in metres along its two sides
  quad(m, a, b, c, d, su = 1, sv = 1, uv0 = [0, 0]) {
    const P = this.part(m), A = this.w(...a), B = this.w(...b), C = this.w(...c), D = this.w(...d);
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
    const lu = Math.hypot(...e1), lv = Math.hypot(...e2), k = P.p.length / 3;
    P.p.push(...A, ...B, ...C, ...D);
    for (let q = 0; q < 4; q++) P.n.push(...n);
    const [u0, v0] = uv0;
    P.uv.push(u0, v0, u0 + lu / su, v0, u0 + lu / su, v0 + lv / sv, u0, v0 + lv / sv);
    P.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // an axis box in (u, v, h); faces: which to make (default all six)
  box(m, u0, u1, v0, v1, h0, h1, faces = 'xXyYzZ', s = 1) {
    if (faces.includes('Z')) this.quad(m, [u0, v0, h1], [u1, v0, h1], [u1, v1, h1], [u0, v1, h1], s, s);
    if (faces.includes('z')) this.quad(m, [u0, v1, h0], [u1, v1, h0], [u1, v0, h0], [u0, v0, h0], s, s);
    if (faces.includes('X')) this.quad(m, [u1, v0, h0], [u1, v1, h0], [u1, v1, h1], [u1, v0, h1], s, s);
    if (faces.includes('x')) this.quad(m, [u0, v1, h0], [u0, v0, h0], [u0, v0, h1], [u0, v1, h1], s, s);
    if (faces.includes('y')) this.quad(m, [u0, v0, h0], [u1, v0, h0], [u1, v0, h1], [u0, v0, h1], s, s);
    if (faces.includes('Y')) this.quad(m, [u1, v1, h0], [u0, v1, h0], [u0, v1, h1], [u1, v1, h1], s, s);
  }
  // a wall seen from inside a room: the face towards +v (side 1) or -v (side -1) of the line v = v0 from u0 to u1
  wallV(m, u0, u1, v0, h0, h1, side, s = 1) {
    if (side > 0) this.quad(m, [u1, v0, h0], [u0, v0, h0], [u0, v0, h1], [u1, v0, h1], s, s);
    else this.quad(m, [u0, v0, h0], [u1, v0, h0], [u1, v0, h1], [u0, v0, h1], s, s);
  }
  // a wall strip along u at v from ua (heights a0 - a1) to ub (b0 - b1), ua < ub: its face towards side (+1: +v)
  strip(m, ua, ub, v, a0, a1, b0, b1, side, s = 1) {
    if (side > 0) this.quad(m, [ub, v, b0], [ua, v, a0], [ua, v, a1], [ub, v, b1], s, s);
    else this.quad(m, [ua, v, a0], [ub, v, b0], [ub, v, b1], [ua, v, a1], s, s);
  }
  wallU(m, v0, v1, u0, h0, h1, side, s = 1) {
    if (side > 0) this.quad(m, [u0, v0, h0], [u0, v1, h0], [u0, v1, h1], [u0, v0, h1], s, s);
    else this.quad(m, [u0, v1, h0], [u0, v0, h0], [u0, v0, h1], [u0, v1, h1], s, s);
  }
  // a ceiling sloping from h0 at u0 to h1 at u1 (its face down)
  slope(m, u0, h0, u1, h1, v0, v1, s = 1) {
    if (u0 > u1) [u0, h0, u1, h1] = [u1, h1, u0, h0];
    this.quad(m, [u0, v1, h0], [u1, v1, h1], [u1, v0, h1], [u0, v0, h0], s, s);
  }
  floor(m, u0, u1, v0, v1, h, s = 1) { this.quad(m, [u0, v0, h], [u1, v0, h], [u1, v1, h], [u0, v1, h], s, s); }
  ceil(m, u0, u1, v0, v1, h, s = 1) { this.quad(m, [u0, v1, h], [u1, v1, h], [u1, v0, h], [u0, v0, h], s, s); }
  geometry(m) {
    const P = this.parts.get(m);
    if (!P || !P.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(P.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(P.uv, 2));
    g.setIndex(P.i);
    return g;
  }
}

// ---------------------------------------------------------------- the station
export class Subway {
  // ent: campus.json town.entrances row; opts: { renderer, camera, player, mobile }
  constructor(ent, opts) {
    const [ex, ey, ang, L, W, no, ez] = ent;
    this.ent = ent;
    this.no = no;
    this.o = opts;
    this.south = SOUTH.has(no);
    this.frame = { x: ex, y: ey, z: ez, c: Math.cos(ang), s: Math.sin(ang) };
    this.Lh = L / 2;
    this.W = W;
    this.scene = new THREE.Scene();
    this.scene.name = 'subway';
    // the walker's walls are flat (no height), and the passage and the concourse lie under the walk at the top: the
    // walk's own walls (colTop: its far edges, the hole's hip walls) hold only while the walker is up there, the
    // station's (col) only below (update swaps the walker's)
    this.col = new Colliders();
    this.colTop = new Colliders();
    this.t = 0;
    this.trains = [];
    this.lamps = [];
    this.people = [];
    this.build();
  }

  // campus (x, y) of a point (u, v)
  cxy(u, v) { const f = this.frame; return [f.x + u * f.c - v * f.s, f.y + u * f.s + v * f.c]; }
  // a wall to the walker: a thin box along (u0, v0) - (u1, v1); col: the station's walls or the walk's at the top
  wall(u0, v0, u1, v1, t = 0.1, col = this.col) {
    const du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv) || 1, nu = -dv / l * t, nv = du / l * t;
    col.addPolygon([this.cxy(u0 - nu, v0 - nv), this.cxy(u1 - nu, v1 - nv), this.cxy(u1 + nu, v1 + nv), this.cxy(u0 + nu, v0 + nv)]);
  }

  materials() {
    const M = {}, std = (o) => new THREE.MeshStandardMaterial(o);
    const mob = this.o.mobile, sz = mob ? 256 : 512;
    M.wall = std({ map: tex(tiles(8, sz, [236, 232, 220], '#b9b4a8', 3, 1)), roughness: 0.32 });            // 15 cm glazed tiles
    M.wallLow = std({ map: tex(tiles(4, sz, [92, 120, 104], '#6c7a70', 4, 2)), roughness: 0.3 });          // the dado's green tiles
    M.floor = std({ map: tex(tiles(2, sz, [168, 166, 158], '#8e8c86', 3, 3, 900)), roughness: 0.55 });     // terrazzo 30 cm... (two per m: 50 cm)
    M.stair = std({ map: tex(canvas(sz, sz, (x, w) => {
      const r = rnd(4);
      x.fillStyle = '#9d9a92'; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 1500; i++) { const v = 120 + r() * 70; x.fillStyle = `rgba(${v},${v},${v},0.5)`; x.fillRect(r() * w, r() * w, 2, 2); }
      x.fillStyle = '#4a4a46'; x.fillRect(0, w * 0.86, w, w * 0.14);               // the nosing's dark strip
      for (let k = 0; k < 24; k++) { x.fillStyle = '#383834'; x.fillRect(k * w / 24, w * 0.88, w / 48, w * 0.1); }
    })), roughness: 0.7 });
    M.riser = std({ color: 0x8c8a84, roughness: 0.8 });
    M.ceil = std({ map: tex(tiles(1, sz, [226, 226, 220], '#9a9a94', 6, 5)), roughness: 0.8 });            // 60 cm panels
    M.paver = std({ map: tex(tiles(4, sz, [150, 146, 138], '#77746e', 5, 6)), roughness: 0.85 });
    M.concrete = std({ color: 0x9a978f, roughness: 0.9 });
    M.coping = std({ color: 0xb9b8b4, roughness: 0.8 });
    M.white = std({ color: 0xe8e8e2, roughness: 0.6 });
    M.black = std({ color: 0x181818, roughness: 0.6 });
    M.metal = std({ color: 0xb8bcc0, roughness: 0.35, metalness: 0.8 });
    M.rail = std({ color: 0x8c8f92, roughness: 0.3, metalness: 0.9 });
    M.dark = std({ color: 0x34322e, roughness: 0.95 });
    M.tunnel = std({ color: 0x55534d, roughness: 0.95 });
    M.sleeper = std({ color: 0x6d6a64, roughness: 0.9 });
    M.yellow = std({ color: 0xd8b432, roughness: 0.6 });
    M.cabinet = std({ color: 0xc9c2b0, roughness: 0.5 });
    M.glass = std({ color: 0x9fb4b8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35 });
    M.booth = std({ color: 0x6f6a5f, roughness: 0.6 });
    M.lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
    M.lamp.color.setScalar(this.o.mobile ? 2.2 : 3.0);                 // (over 1 before the tone map: the tubes glow)
    this.M = M;
    return M;
  }

  build() {
    const M = this.materials(), b = new Builder(this.frame), Lh = this.Lh, wi = this.W - 0.4, hw = wi / 2;
    this.b = b;
    // ---- the walk round the stairwell at the top, as the street has it (its pictures behind: this.backdrop)
    const R = 7;
    b.floor('paver', Lh, Lh + R, -this.W / 2 - R, this.W / 2 + R, 0, 1);
    b.floor('paver', -Lh - R, Lh, this.W / 2, this.W / 2 + R, 0, 1);
    b.floor('paver', -Lh - R, Lh, -this.W / 2 - R, -this.W / 2, 0, 1);
    b.floor('paver', -Lh - R, -Lh, -this.W / 2, this.W / 2, 0, 1);
    // the stairwell's walls to the hip over the walk, on down as the flights' side walls; the closed end
    // (as the street's model, blender/town.py entrances: stone slabs outside under a coping, the tiles inside)
    for (const sg of [-1, 1]) {
      const vo = sg * this.W / 2, vi = sg * hw;
      b.box('concrete', -Lh, Lh, Math.min(vo, vi), Math.max(vo, vi), 0, 1.0, sg > 0 ? 'XY' : 'Xy');
      b.box('coping', -Lh - 0.03, Lh + 0.03, Math.min(vo, vi) - 0.04, Math.max(vo, vi) + 0.04, 1.0, 1.1);
    }
    b.box('concrete', -Lh - 0.2, -Lh, -this.W / 2, this.W / 2, 0, 1.0, 'x');
    b.wallU('wall', -hw, hw, -Lh, 0, 1.0, 1, 0.6);
    b.box('coping', -Lh - 0.24, -Lh + 0.04, -this.W / 2 - 0.04, this.W / 2 + 0.04, 1.0, 1.1);
    // the canopy of 1997 (where the scans have one) or the sign pole
    const e = this.ent;
    if (e.length > 9 && e[9]) {
      const [RL, RW, rh] = e.slice(7, 10);
      b.box('white', -RL / 2, RL / 2, -RW / 2, RW / 2, rh - 0.28, rh);
      for (const u of [-Lh + 0.1, 0, Lh - 0.1]) for (const v of [-this.W / 2 + 0.1, this.W / 2 - 0.1]) b.box('white', u - 0.08, u + 0.08, v - 0.08, v + 0.08, 1.1, rh - 0.28, 'xXyY');
      b.box('black', RL / 2 - 1.8, RL / 2 - 0.8, -0.5, 0.5, rh, rh + 1.1, 'ZxXyY');
    } else {
      b.box('metal', Lh - 0.24, Lh - 0.16, this.W / 2 + 0.31, this.W / 2 + 0.39, 0, 2.8, 'xXyY');
      b.box('green', Lh - 0.45, Lh + 0.05, this.W / 2 + 0.27, this.W / 2 + 0.43, 2.7, 3.2);
      M.green = new THREE.MeshStandardMaterial({ color: 0x2f9a48, roughness: 0.5 });
    }
    // walls at the top: the walk ends at its picture's distance
    const T_ = this.colTop;
    this.wall(Lh + R, -this.W / 2 - R, Lh + R, this.W / 2 + R, 0.1, T_);
    this.wall(-Lh - R, -this.W / 2 - R, -Lh - R, this.W / 2 + R, 0.1, T_);
    this.wall(-Lh - R, this.W / 2 + R, Lh + R, this.W / 2 + R, 0.1, T_);
    this.wall(-Lh - R, -this.W / 2 - R, Lh + R, -this.W / 2 - R, 0.1, T_);
    // (round the hole on the walk: its long walls and its closed end)
    this.wall(-Lh, this.W / 2, Lh, this.W / 2, 0.25, T_);
    this.wall(-Lh, -this.W / 2, Lh, -this.W / 2, 0.25, T_);
    this.wall(-Lh - 0.1, -this.W / 2, -Lh - 0.1, this.W / 2, 0.25, T_);
    // ---- the flights: from the open end towards -u, a landing between
    const walk = [];                                   // the walked faces (a ramp over each flight: smooth on the feet)
    const W_ = (u0, u1, h0, h1, v0 = -hw, v1 = hw) => walk.push([u0, u1, h0, h1, v0, v1]);
    let u = Lh, h = 0;
    const flight = (n, v0, v1) => {
      for (let i = 0; i < n; i++) {
        const ua = u - (i + 1) * TREAD, ub = u - i * TREAD, hh = h - (i + 1) * RISE;
        b.floor('stair', ua, ub, v0, v1, hh, TREAD);
        b.quad('riser', [ub, v1, hh], [ub, v0, hh], [ub, v0, hh + RISE], [ub, v1, hh + RISE]);
      }
      W_(u - n * TREAD, u, h - n * RISE, h, v0, v1);
      u -= n * TREAD; h -= n * RISE;
    };
    const top = u;
    flight(FLIGHT, -hw, hw);
    b.floor('floor', u - LANDING, u, -hw, hw, h, 0.5); W_(u - LANDING, u, h, h); u -= LANDING;
    flight(FLIGHT, -hw, hw);
    const ub = u;                                       // the foot of the stairs (B1)
    // the stair's side walls: tiles from the flights' line up to the ceiling; the ceiling under the walk past the hole
    const slab = -0.6, cTop = slab, cFoot = B1 + CEIL;
    // (under the walk the ceiling slopes down with the flights, from the slab at the hole's closed end to the passage's)
    const ceilAt = (uu) => (uu >= -Lh ? 0 : cTop + (cFoot - cTop) * Math.min(1, (-Lh - uu) / (-Lh - ub)));
    const wallTop = (uu) => (uu >= -Lh ? 1.0 : ceilAt(uu));        // (in the open hole: up to the hip wall's coping)
    for (const sg of [-1, 1]) {
      // (in strips along u: the floor under the wall steps down with the flights)
      for (let uu = top; uu > ub + 0.01; uu -= 0.6) {
        const u1 = Math.max(ub, uu - 0.6), fa = this.stairH(u1, top, ub), fb = this.stairH(uu, top, ub);
        b.strip('wall', u1, uu, sg * hw, fa - 0.3, wallTop(u1), fb - 0.3, wallTop(uu), -sg, 0.6);
        if (u1 < -Lh) b.strip('wallLow', u1, uu, sg * (hw - 0.01), fa - 0.3, fa + 1.0, fb - 0.3, fb + 1.0, -sg, 0.6);
      }
      this.wall(ub, sg * hw, Lh, sg * hw);
    }
    b.slope('ceil', -Lh, cTop, ub, cFoot, -hw, hw, 0.6);
    b.wallU('wall', -hw, hw, -Lh, slab, 0, 1, 0.6);       // (the slab's edge seen from the flight: tiled as the wall over it)
    // handrails along both side walls
    for (const sg of [-1, 1]) {
      const v = sg * (hw - 0.06);
      b.quad('metal', [top, v, 0.9], [ub, v, B1 + 0.9], [ub, v, B1 + 0.95], [top, v, 0.95]);
      b.quad('metal', [ub, v, B1 + 0.9], [top, v, 0.9], [top, v, 0.95], [ub, v, B1 + 0.95]);
    }
    this.lampsAlong(-Lh - 0.8, ub, 0, (uu) => ceilAt(uu) - 0.02);
    // ---- the passage to the concourse
    const PW = 2.4, P0 = ub, P1 = ub - 10;
    b.floor('floor', P1, P0, -PW, PW, B1, 0.5); W_(P1, P0, B1, B1, -PW, PW);
    b.ceil('ceil', P1, P0, -PW, PW, B1 + CEIL, 0.6);
    for (const sg of [-1, 1]) {
      b.wallV('wall', P1, P0, sg * PW, B1, B1 + CEIL, -sg, 0.6);
      b.wallV('wallLow', P1, P0, sg * (PW - 0.01), B1, B1 + 1.0, -sg, 0.6);
      b.wallU('wall', Math.min(sg * hw, sg * PW), Math.max(sg * hw, sg * PW), P0, B1, B1 + CEIL, -1, 0.6);
      this.wall(P1, sg * PW, P0, sg * PW);
      this.wall(P0, sg * Math.min(hw, PW), P0, sg * Math.max(hw, PW));
    }
    this.lampsAlong(P0 - 1.5, P1, 0, () => B1 + CEIL - 0.02);
    // ---- the concourse: H0 its near wall, the gates at GU, the stairs down to the platform from SU
    const H0 = P1, HL = 26, HV = 10, H1 = H0 - HL, GU = H0 - 15;
    b.floor('floor', H1, H0, -HV, HV, B1, 0.5); W_(H1, H0, B1, B1, -HV, HV);
    b.ceil('ceil', H1, H0, -HV, HV, B1 + CEIL_HALL, 0.6);
    for (const sg of [-1, 1]) {
      b.wallV('wall', H1, H0, sg * HV, B1, B1 + CEIL_HALL, -sg, 0.6);
      b.wallV('wallLow', H1, H0, sg * (HV - 0.01), B1, B1 + 1.2, -sg, 0.6);
      b.wallU('wall', Math.min(sg * PW, sg * HV), Math.max(sg * PW, sg * HV), H0, B1, B1 + CEIL_HALL, -1, 0.6);
      b.wallU('wall', Math.min(sg * PW, sg * HV), Math.max(sg * PW, sg * HV), H0, B1 + CEIL, B1 + CEIL_HALL, -1, 0.6);
      this.wall(H1, sg * HV, H0, sg * HV);
      this.wall(H0, sg * PW, H0, sg * HV);
    }
    b.wallU('wall', -PW, PW, H0, B1 + CEIL, B1 + CEIL_HALL, -1, 0.6);
    // columns in two rows
    for (const cu of [H0 - 6, H0 - 20]) for (const cv of [-4.5, 4.5]) {
      b.box('wall', cu - 0.35, cu + 0.35, cv - 0.35, cv + 0.35, B1, B1 + CEIL_HALL, 'xXyY', 0.6);
      this.col.addPolygon([this.cxy(cu - 0.4, cv - 0.4), this.cxy(cu + 0.4, cv - 0.4), this.cxy(cu + 0.4, cv + 0.4), this.cxy(cu - 0.4, cv + 0.4)]);
    }
    for (let k = 0; k < 4; k++) for (const cv of [-6.5, -2, 2, 6.5]) this.lamp(H0 - 3 - k * 6.5, cv, B1 + CEIL_HALL - 0.02);
    // 매표소: a booth against the +v wall, windows towards the hall
    const TB0 = H0 - 11, TB1 = H0 - 3, TV = HV - 3.2;
    b.box('booth', TB0, TB1, TV, HV, B1, B1 + 1.05, 'xXy');
    b.box('glass', TB0, TB1, TV + 0.02, TV + 0.06, B1 + 1.05, B1 + 2.3, 'y');
    b.box('booth', TB0, TB1, TV, HV, B1 + 2.3, B1 + CEIL_HALL, 'xXyz');
    for (let k = 0; k <= 4; k++) b.box('metal', TB0 + k * (TB1 - TB0) / 4 - 0.03, TB0 + k * (TB1 - TB0) / 4 + 0.03, TV, TV + 0.08, B1 + 1.05, B1 + 2.3, 'xXy');
    b.box('cabinet', TB0, TB1, TV - 0.35, TV, B1 + 1.0, B1 + 1.06);       // (the counter's ledge)
    this.col.addPolygon([this.cxy(TB0, TV - 0.3), this.cxy(TB1, TV - 0.3), this.cxy(TB1, HV), this.cxy(TB0, HV)]);
    this.sign(board(1024, 160, '#1d3f73', [{ t: '매 표 소', size: 92, color: '#fff', y: 84 }]), (TB0 + TB1) / 2, TV - 0.02, B1 + 2.65, 2.6, 0.4, Math.PI / 2 + Math.PI);
    // 승차권 자동발매기: three against the -v wall
    for (let k = 0; k < 3; k++) {
      const cu = H0 - 4 - k * 1.3;
      b.box('cabinet', cu - 0.5, cu + 0.5, -HV, -HV + 0.6, B1, B1 + 1.7, 'xXYZ');
      b.box('black', cu - 0.32, cu + 0.32, -HV + 0.6, -HV + 0.61, B1 + 1.05, B1 + 1.45, 'Y');
      this.col.addPolygon([this.cxy(cu - 0.5, -HV), this.cxy(cu + 0.5, -HV), this.cxy(cu + 0.5, -HV + 0.65), this.cxy(cu - 0.5, -HV + 0.65)]);
    }
    this.sign(board(1024, 160, '#1d3f73', [{ t: '승차권 자동발매기', size: 76, color: '#fff', y: 84 }]), H0 - 5.3, -HV + 0.02, B1 + 2.4, 3.2, 0.5, Math.PI / 2);
    // the gates across the hall: cabinets with tripod arms, gaps to walk through
    const gates = 9, gap = 0.85, cab = 0.3, span = gates * cab + (gates - 1) * gap, gv0 = -span / 2;
    for (let k = 0; k < gates; k++) {
      const v0 = gv0 + k * (cab + gap);
      b.box('cabinet', GU - 0.7, GU + 0.7, v0, v0 + cab, B1, B1 + 0.95);
      b.box('black', GU + 0.2, GU + 0.5, v0 + 0.02, v0 + cab - 0.02, B1 + 0.95, B1 + 0.96, 'Z');
      this.col.addPolygon([this.cxy(GU - 0.7, v0), this.cxy(GU + 0.7, v0), this.cxy(GU + 0.7, v0 + cab), this.cxy(GU - 0.7, v0 + cab)]);
      if (k < gates - 1) {                               // the tripod's one arm across the gap, the other two down
        const vb = v0 + cab;
        b.box('metal', GU - 0.02, GU + 0.02, vb, vb + 0.5, B1 + 0.86, B1 + 0.9);
        if (!GATES_OPEN) this.wall(GU, vb, GU, vb + gap, 0.06);          // (the arm does not turn: no ticket)
      }
    }
    for (const sg of [-1, 1]) {                         // rails from the end gates to the walls
      const va = sg * (span / 2), vb = sg * HV;
      b.box('metal', GU - 0.03, GU + 0.03, Math.min(va, vb), Math.max(va, vb), B1 + 0.95, B1 + 1.0);
      for (let vv = Math.min(va, vb); vv <= Math.max(va, vb); vv += 1.0) b.box('metal', GU - 0.025, GU + 0.025, vv - 0.025, vv + 0.025, B1, B1 + 0.95, 'xXyY');
      this.wall(GU, va, GU, vb, 0.06);
    }
    const way = this.south ? ['홍대입구 · 합정 방면', '(내선순환)'] : ['이대 · 시청 방면', '(외선순환)'];
    this.sign(board(1536, 192, '#1d3f73', [{ circle: '#2f9a48', x: 110, y: 96, r: 62 }, { t: '2', size: 88, color: '#fff', x: 110, y: 100 },
      { t: '타는 곳', size: 80, color: '#fff', x: 220, align: 'left', y: 96 }, { t: way[0], size: 66, color: '#fff', x: 1490, align: 'right', y: 80 },
      { t: way[1], size: 38, color: '#cfd8e6', x: 1490, align: 'right', y: 146 }]), GU + 3, 0, B1 + CEIL_HALL - 0.45, 4.2, 0.52, 0, true);
    this.sign(board(1536, 192, '#1d3f73', [{ t: '나가는 곳', size: 80, color: '#fff', x: 120, align: 'left', y: 96 },
      { t: `${this.no}번 출구`, size: 74, color: '#ffd23c', x: 1420, align: 'right', y: 96 }]), GU - 3, 0, B1 + CEIL_HALL - 0.45, 4.2, 0.52, Math.PI, true);
    // ---- the stairs down to the platform: from the paid side's far end, through an opening in the end wall
    const SW = 2.2, SU = H1 + 4;
    b.wallU('wall', -HV, -SW, H1, B1, B1 + CEIL_HALL, 1, 0.6);
    b.wallU('wall', SW, HV, H1, B1, B1 + CEIL_HALL, 1, 0.6);
    b.wallU('wall', -SW, SW, H1, B1 + CEIL, B1 + CEIL_HALL, 1, 0.6);
    this.wall(H1, -HV, H1, -SW); this.wall(H1, SW, H1, HV);
    // a balustrade round the opening in the floor (u from SU down to H1), its flight below
    u = SU; h = B1;
    const ptop = u;
    for (const sg of [-1, 1]) {
      b.box('metal', H1, SU, sg * SW - 0.03, sg * SW + 0.03, B1 + 0.95, B1 + 1.0);
      b.box('glass', H1, SU, sg * SW - 0.01, sg * SW + 0.01, B1 + 0.1, B1 + 0.95, 'yY');
      this.wall(H1, sg * SW, SU, sg * SW, 0.05);
    }
    // (the hall's floor stops at the opening: cut it out of the walked faces and draw the hole's edge)
    walk.pop(); W_(SU, H0, B1, B1, -HV, HV); W_(H1, SU, B1, B1, SW, HV); W_(H1, SU, B1, B1, -HV, -SW);
    flight(PF_FLIGHT, -SW, SW);
    b.floor('floor', u - LANDING, u, -SW, SW, h, 0.5); W_(u - LANDING, u, h, h, -SW, SW); u -= LANDING;
    flight(PF_FLIGHT, -SW, SW);
    const pb = u;
    const PC = B2 + 3.4;
    const ceil2 = (uu) => (uu >= H1 ? B1 - 0.02 : B1 + CEIL + (PC - B1 - CEIL) * Math.min(1, (H1 - uu) / (H1 - pb)));
    for (const sg of [-1, 1]) {
      for (let uu = ptop; uu > pb + 0.01; uu -= 0.6) {
        const u1 = Math.max(pb, uu - 0.6), fa = this.stairH2(u1, ptop, pb), fb = this.stairH2(uu, ptop, pb);
        b.strip('wall', u1, uu, sg * SW, fa - 0.3, ceil2(u1), fb - 0.3, ceil2(uu), -sg, 0.6);
        b.strip('wallLow', u1, uu, sg * (SW - 0.01), fa - 0.3, fa + 1.0, fb - 0.3, fb + 1.0, -sg, 0.6);
      }
      b.quad('metal', [ptop, sg * (SW - 0.06), B1 + 0.9], [pb, sg * (SW - 0.06), B2 + 0.9], [pb, sg * (SW - 0.06), B2 + 0.95], [ptop, sg * (SW - 0.06), B1 + 0.95]);
      b.quad('metal', [pb, sg * (SW - 0.06), B2 + 0.9], [ptop, sg * (SW - 0.06), B1 + 0.9], [ptop, sg * (SW - 0.06), B1 + 0.95], [pb, sg * (SW - 0.06), B2 + 0.95]);
      this.wall(pb, sg * SW, ptop, sg * SW);
    }
    b.slope('ceil', H1, B1 + CEIL, pb, PC, -SW, SW, 0.6);
    b.quad('concrete', [ptop, -SW, B1], [ptop, SW, B1], [ptop, SW, B1 - 0.5], [ptop, -SW, B1 - 0.5]);   // (the hole's edge)
    this.lampsAlong(H1 - 1, pb, 0, (uu) => ceil2(uu) - 0.02);
    // ---- the platform: along v, its back wall at the stair's foot (u = pb), its edge at PU
    const PB = pb, PU = PB - PF_W, PVh = PF_LEN / 2;
    b.floor('floor', PU, PB, -PVh, PVh, B2, 0.5); W_(PU, PB, B2, B2, -PVh, PVh);
    b.box('yellow', PU, PU + 0.4, -PVh, PVh, B2, B2 + 0.005, 'Z');
    b.ceil('ceil', PU - 2 * TRACK_W - PF_W - 0.6, PB, -PVh, PVh, PC, 0.6);
    for (const sg of [-1, 1]) {
      b.wallU('wall', Math.min(sg * SW, sg * PVh), Math.max(sg * SW, sg * PVh), PB, B2, PC, -1, 0.6);
      b.wallU('wallLow', Math.min(sg * SW, sg * PVh), Math.max(sg * SW, sg * PVh), PB - 0.01, B2, B2 + 1.2, -1, 0.6);
      this.wall(PB, sg * SW, PB, sg * PVh);
    }
    this.wall(PU, -PVh, PU, PVh, 0.08);                // (the edge: the walker stays on the platform)
    this.wall(PU, -PVh, PB, -PVh); this.wall(PU, PVh, PB, PVh);
    for (const sg of [-1, 1]) b.wallV('wall', PU - 2 * TRACK_W - PF_W - 0.6, PB, sg * PVh, B2 - PF_H - 0.3, PC, sg > 0 ? -1 : 1, 0.6);
    // the platform's front face down to the track, the two tracks (a column row between), the far platform
    b.wallU('concrete', -PVh, PVh, PU, B2 - PF_H - 0.2, B2, -1, 1);
    const T1 = PU - TRACK_W / 2, T2 = PU - TRACK_W * 1.5 - 0.6, FU = PU - 2 * TRACK_W - 0.6, rb = B2 - PF_H;
    b.floor('dark', FU, PU, -PVh, PVh, rb - 0.2, 1);
    for (const tc of [T1, T2]) {
      for (let vv = -PVh; vv < PVh; vv += 0.6) b.box('sleeper', tc - 1.25, tc + 1.25, vv, vv + 0.24, rb - 0.2, rb - 0.06, 'ZxX');
      for (const g of [-0.7175, 0.7175]) b.box('rail', tc + g - 0.035, tc + g + 0.035, -PVh, PVh, rb - 0.06, rb + 0.1, 'ZxX');
    }
    for (let vv = -PVh + 5; vv < PVh; vv += 5) b.box('wall', PU - TRACK_W - 0.55, PU - TRACK_W - 0.05, vv - 0.25, vv + 0.25, rb - 0.2, PC, 'xXyY', 0.6);
    b.floor('floor', FU - PF_W, FU, -PVh, PVh, B2, 0.5);
    b.box('yellow', FU - 0.4, FU, -PVh, PVh, B2, B2 + 0.005, 'Z');
    b.wallU('concrete', -PVh, PVh, FU, B2 - PF_H - 0.2, B2, 1, 1);
    b.wallU('wall', -PVh, PVh, FU - PF_W, B2, PC, 1, 0.6);
    b.wallU('wallLow', -PVh, PVh, FU - PF_W + 0.01, B2, B2 + 1.2, 1, 0.6);
    // the tunnels' mouths at both ends, dark
    for (const sg of [-1, 1]) b.wallV('tunnel', FU, PU, sg * (PVh + 30), rb - 0.2, PC, sg > 0 ? -1 : 1, 1);
    for (const sg of [-1, 1]) {
      b.floor('dark', FU, PU, Math.min(sg * PVh, sg * (PVh + 30)), Math.max(sg * PVh, sg * (PVh + 30)), rb - 0.2, 1);
      b.ceil('tunnel', FU, PU, Math.min(sg * PVh, sg * (PVh + 30)), Math.max(sg * PVh, sg * (PVh + 30)), rb + 4.6, 1);
      b.wallU('tunnel', Math.min(sg * PVh, sg * (PVh + 30)), Math.max(sg * PVh, sg * (PVh + 30)), PU, rb - 0.2, rb + 4.6, -1, 1);
      b.wallU('tunnel', Math.min(sg * PVh, sg * (PVh + 30)), Math.max(sg * PVh, sg * (PVh + 30)), FU, rb - 0.2, rb + 4.6, 1, 1);
    }
    for (let vv = -PVh + 4; vv < PVh; vv += 8) { this.lamp(PB - 1.5, vv, PC - 0.02); this.lamp(FU - 1.5, vv, PC - 0.02); this.lamp(PU - TRACK_W - 0.3, vv + 4, PC - 0.02); }
    // the station's name boards along both back walls, the way signs over the platform
    const name = (sideNear) => {
      const [l, r] = sideNear ? ['홍대입구', '이대'] : ['이대', '홍대입구'];
      return board(1536, 384, '#f4f4ee', [{ t: '신 촌', size: 150, y: 150 }, { t: 'Sinchon', size: 58, weight: 500, color: '#333', y: 262 },
        { t: `← ${l}`, size: 54, color: '#fff', x: 60, align: 'left', y: 340 }, { t: `${r} →`, size: 54, color: '#fff', x: 1476, align: 'right', y: 340 }],
      { color: '#2f9a48', y: 306, h: 78 });
    };
    // (the near platform's trains run towards +v: north side eastwards, south side westwards; the names follow)
    const nearName = name(this.south), farName = name(!this.south);
    for (let vv = -PVh + 20; vv < PVh - 10; vv += 30) {
      if (Math.abs(vv) < SW + 2) continue;
      this.sign(nearName, PB - 0.03, vv, B2 + 2.0, 3.2, 0.8, Math.PI);
      this.sign(farName, FU - PF_W + 0.03, vv, B2 + 2.0, 3.2, 0.8, 0);
    }
    this.sign(board(1536, 192, '#1d3f73', [{ circle: '#2f9a48', x: 110, y: 96, r: 62 }, { t: '2', size: 88, color: '#fff', x: 110, y: 100 },
      { t: way[0], size: 70, color: '#fff', x: 220, align: 'left', y: 96 }]), PU + 2.2, 30, PC - 0.4, 4.0, 0.5, Math.PI / 2, true);
    const out = board(1536, 192, '#1d3f73', [{ t: '나가는 곳', size: 80, color: '#fff', x: 120, align: 'left', y: 96 }, { t: `${this.no}번 출구`, size: 74, color: '#ffd23c', x: 1420, align: 'right', y: 96 }]);
    this.sign(out, PU + 2.5, 7, PC - 0.4, 4.0, 0.5, Math.PI / 2, true);
    this.sign(out, PU + 2.5, -7, PC - 0.4, 4.0, 0.5, -Math.PI / 2, true);
    // ---- the walked faces as one mesh (not drawn), and the drawn ones
    const wb = new Builder(this.frame);
    for (const [u0, u1, h0, h1, v0, v1] of walk) {
      if (h0 === h1) wb.floor('w', u0, u1, v0, v1, h0);
      else wb.quad('w', [u0, v0, h0], [u1, v0, h1], [u1, v1, h1], [u0, v1, h0]);    // (h0 at u0: the lower end)
    }
    wb.floor('w', Lh, Lh + R, -this.W / 2 - R, this.W / 2 + R, 0);
    wb.floor('w', -Lh + 0.3, Lh, this.W / 2, this.W / 2 + R, 0);
    wb.floor('w', -Lh + 0.3, Lh, -this.W / 2 - R, -this.W / 2, 0);
    this.walkMesh = new THREE.Mesh(wb.geometry('w'), new THREE.MeshBasicMaterial({ visible: false }));
    this.walkMesh.geometry.computeBoundsTree?.();
    for (const [m, mat] of Object.entries(M)) {
      const g = b.geometry(m);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      mesh.name = 'subway_' + m;
      this.scene.add(mesh);
    }
    if (this.lampGeo.length) {
      const g = mergeGeometries(this.lampGeo);
      const mesh = new THREE.Mesh(g, M.lamp);
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
    }
    this.scene.add(this.walkMesh);
    // ---- light: the tubes' even light from above, a little from the street down the stairwell
    const hemi = new THREE.HemisphereLight(0xf4f6ff, 0xa9a397, 2.2);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 0.9);
    key.position.set(...b.w(5, 3, 30));
    key.target.position.set(...b.w(0, 0, 0));
    this.scene.add(key, key.target);
    // (the daylight down the open stairwell: from under the canopy, weak enough for the pale tiles beside it to keep
    // their joints: 160 at the walk's height washed the walls white, 2026-12-05)
    this.day = new THREE.PointLight(0xfff4e0, 30, 14, 1.6);
    this.day.position.set(...b.w(this.Lh - 2.5, 0, 2.0));
    this.scene.add(this.day);
    // ---- where things are, for the walker and the trains
    this.top = { u: Lh + 0.9 };
    this.spots = { landing: Lh - FLIGHT * TREAD - LANDING / 2, foot: ub - 1.2, hall: H0 - 3 };
    this.pf = { PU, PB, T1, T2, rb, PVh };
    this.makeTrains();
  }

  // the flights' surface under u (the street flights), for the walls' foot
  stairH(u, top, ub) {
    const d = top - u, f = FLIGHT * TREAD;
    if (d <= 0) return 0;
    if (d < f) return -d / TREAD * RISE;
    if (d < f + LANDING) return -FLIGHT * RISE;
    return Math.max(B1, -FLIGHT * RISE - (d - f - LANDING) / TREAD * RISE);
  }
  stairH2(u, top, pb) {
    const d = top - u, f = PF_FLIGHT * TREAD;
    if (d <= 0) return B1;
    if (d < f) return B1 - d / TREAD * RISE;
    if (d < f + LANDING) return B1 - PF_FLIGHT * RISE;
    return Math.max(B2, B1 - PF_FLIGHT * RISE - (d - f - LANDING) / TREAD * RISE);
  }

  // a fluorescent fitting: a 1.2 m tube in a white box under the ceiling at h
  lamp(u, v, h, along = true) {
    this.lampGeo ||= [];
    const b = new Builder(this.frame);
    const [du, dv] = along ? [0.6, 0.08] : [0.08, 0.6];
    b.box('l', u - du, u + du, v - dv, v + dv, h - 0.06, h, 'z');
    this.lampGeo.push(b.geometry('l'));
    this.b.box('white', u - du - 0.05, u + du + 0.05, v - dv - 0.07, v + dv + 0.07, h - 0.05, h, 'xXyY');
  }
  lampsAlong(u0, u1, v, hAt) {
    this.lampGeo ||= [];
    for (let u = u0; u > u1; u -= 3.2) { const h = hAt(u); if (h !== null) this.lamp(u, v, h, false); }
  }

  // a sign: a canvas on a board w x h m at (u, v, h), facing yaw (0: towards +u); hung: from the ceiling on two rods,
  // both faces
  sign(cv, u, v, h, w, hh, yaw, hung = false) {
    const t = tex(cv);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 });
    const g = new THREE.PlaneGeometry(w, hh);
    const mk = (ry) => {
      const m = new THREE.Mesh(g, mat);
      const [x, y, z] = this.b.w(u, v, h);
      m.position.set(x, y, z);
      m.rotation.set(0, Math.atan2(this.frame.s, this.frame.c) + yaw + ry + Math.PI / 2, 0, 'YXZ');
      m.updateMatrix(); m.matrixAutoUpdate = false;
      this.scene.add(m);
    };
    mk(0);
    if (hung) {
      mk(Math.PI);
      for (const d of [-w / 3, w / 3]) {
        const cu = u - Math.sin(yaw) * d, cvv = v + Math.cos(yaw) * d;
        this.b.box('metal', cu - 0.02, cu + 0.02, cvv - 0.02, cvv + 0.02, h + hh / 2, h + hh / 2 + 0.6, 'xXyY');
      }
    }
  }

  // ---- the trains: ten stainless cars with the line's green band; one for each track, coming in, stopping, leaving
  makeTrains() {
    const side = canvas(this.o.mobile ? 512 : 1024, 128, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#c9ccce'); g.addColorStop(0.5, '#e2e4e5'); g.addColorStop(1, '#a9adb0');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let i = 0; i < w; i += 6) { x.fillStyle = 'rgba(0,0,0,0.05)'; x.fillRect(i, 0, 2, h); }    // the corrugation
      x.fillStyle = '#2f9a48'; x.fillRect(0, h * 0.66, w, h * 0.09);                              // the green band
      const doors = 4, dw = w / doors;
      for (let k = 0; k < doors; k++) {
        const c = dw * (k + 0.5);
        x.fillStyle = '#9ea2a5'; x.fillRect(c - w * 0.028, h * 0.08, w * 0.056, h * 0.86);          // a door pair
        x.fillStyle = '#20262a'; x.fillRect(c - w * 0.022, h * 0.18, w * 0.017, h * 0.3); x.fillRect(c + w * 0.005, h * 0.18, w * 0.017, h * 0.3);
        if (k < doors) { x.fillStyle = '#20262a'; x.fillRect(c + w * 0.045, h * 0.17, dw - w * 0.09, h * 0.36); }   // windows
      }
    });
    const sideMat = new THREE.MeshStandardMaterial({ map: tex(side), roughness: 0.35, metalness: 0.55 });
    const endMat = new THREE.MeshStandardMaterial({ color: 0xbfc3c6, roughness: 0.4, metalness: 0.5 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x8d9194, roughness: 0.5, metalness: 0.4 });
    const { PU, T1, T2, rb, PVh } = this.pf;
    const mk = (tc, dir) => {
      const b = new Builder(this.frame);
      const half = CARS * CAR / 2, Wd = 1.56, h0 = rb + 0.15, h1 = rb + 3.7;
      for (let k = 0; k < CARS; k++) {
        const v0 = -half + k * CAR + 0.25, v1 = v0 + CAR - 0.5;
        b.quad('s', [tc + Wd, v0, h0], [tc + Wd, v1, h0], [tc + Wd, v1, h1], [tc + Wd, v0, h1], 1, 1);
        b.quad('s', [tc - Wd, v1, h0], [tc - Wd, v0, h0], [tc - Wd, v0, h1], [tc - Wd, v1, h1], 1, 1);
        b.box('r', tc - Wd, tc + Wd, v0, v1, h1, h1 + 0.15, 'Z');
        b.box('e', tc - Wd, tc + Wd, v0, v1, h0, h1, 'yY');
        b.box('e', tc - 0.6, tc + 0.6, v1, v1 + 0.5, h0 + 0.5, h1 - 0.4, 'xX');      // (the gangway)
      }
      // the side picture once along each car: uv u over a car's length
      const sg = b.geometry('s'), uv = sg.attributes.uv;
      for (let q = 0; q < uv.count; q += 4) { uv.setXY(q, 0, 0); uv.setXY(q + 1, 1, 0); uv.setXY(q + 2, 1, 1); uv.setXY(q + 3, 0, 1); }
      const grp = new THREE.Group();
      grp.add(new THREE.Mesh(sg, sideMat), new THREE.Mesh(b.geometry('r'), roofMat), new THREE.Mesh(b.geometry('e'), endMat));
      this.scene.add(grp);
      // its travel along v (world: the frame's v axis), from the dark mouth to its stop and on out
      const ax = new THREE.Vector3(-this.frame.s, 0, -this.frame.c);
      return { grp, ax, dir, pos: -dir * 1e4, state: 'away', t: 0 };
    };
    // the near track (T1) one way, the far track (T2) the other
    this.trains.push(mk(T1, 1), mk(T2, -1));
    this.trains[0].t = 18; this.trains[1].t = 58;
    this.trainLen = CARS * CAR;
  }

  updateTrains(dt) {
    const L = this.trainLen, P = this.pf.PVh, OUT = P + L + 40, CYCLE = 85, IN = 14, STOP = 22, GO = 16;
    for (const tr of this.trains) {
      tr.t = (tr.t + dt) % CYCLE;
      const t = tr.t;
      let s;                                                    // the train's middle along v, in its own direction
      if (t < IN) { const f = t / IN; s = -OUT * (1 - f) * (1 - f); }                 // coming in, braking to a stop
      else if (t < IN + STOP) s = 0;
      else if (t < IN + STOP + GO) { const f = (t - IN - STOP) / GO; s = OUT * f * f; }
      else s = OUT * 2;                                          // (gone: out of the station)
      tr.speed = Math.abs(s - (tr.s ?? s)) / Math.max(dt, 1e-3);
      tr.s = s;
      const off = tr.dir * s;
      tr.grp.position.copy(tr.ax).multiplyScalar(off);
      tr.grp.visible = Math.abs(s) < OUT * 1.5;
    }
  }

  // ---------------------------------------------------------------- each frame
  // the trains; the walker's way out: back up at the top of the stairs (once it has been down), onLeave
  update(dt, player) {
    this.t += dt;
    this.updateTrains(dt);
    const f = this.frame, dx = player.pos.x - f.x, dy = -player.pos.z - f.y;
    const u = dx * f.c + dy * f.s, h = player.pos.y - f.z;
    player.col = h > -1.2 ? this.colTop : this.col;      // (the walk's walls at the top, the station's below)
    if (h < -1.5) this.armed = true;
    if (this.armed && h > -0.3 && u > this.Lh + 0.2) { this.armed = false; this.onLeave?.(); }
    // the daylight down the stairwell fades as one goes down (and the street's picture with it: the eye adapts)
    this.sky?.position.copy(this.o.camera.position);
    for (const p of this.people) p.a.mixer.update(dt);
    this.rumble(dt);
  }

  // people waiting on the platform (the game's students in crowd colours), standing about facing the track; a few
  // per frame (a model takes some milliseconds)
  async populate() {
    const { cast } = this.o;
    if (!cast || !GATES_OPEN) return;                   // (none is seen from this side of the gates)
    const r = rnd(97 + this.no), { PU, PB, PVh } = this.pf, n = this.o.mobile ? 6 : 10;
    const { c, s } = this.frame, face = Math.atan2(-c, s);
    for (let k = 0; k < n; k++) {
      const id = STUDENTS[(k * 5 + this.no) % STUDENTS.length];
      const a = cast.make(id, null, crowdLook(id, 300 + k + this.no * 20));
      const v = (r() - 0.5) * (PVh * 1.4), u = PU + 1.0 + r() * (PF_W - 2.2);
      if (Math.abs(v) < 4) continue;                    // (clear of the stairs' foot)
      const [x, y] = this.cxy(u, v);
      a.holder.position.set(x, this.frame.z + B2, -y);
      a.holder.rotation.y = face + (r() - 0.5) * 1.2;
      play(a, 'idle', { fade: 0 });
      a.mixer.update(r() * 3);
      this.scene.add(a.holder);
      this.col.addCircle(x, y, 0.3);
      this.people.push({ a });
      await new Promise((res) => requestAnimationFrame(res));
    }
  }

  // the trains heard: a low rumble by how fast and how near they run (the game's own sound context)
  rumble(dt) {
    const snd = this.o.audio, ctx = snd?.ctx;
    if (!ctx || ctx.state !== 'running' || !snd.on) return;
    if (!this.rg) {
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }   // brown noise
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
      this.rg = ctx.createGain(); this.rg.gain.value = 0;
      src.connect(lp); lp.connect(this.rg); this.rg.connect(ctx.destination); src.start();
      this.rsrc = src;
    }
    let v = 0;
    const deep = Math.min(1, Math.max(0, -(this.o.camera.position.y - this.frame.z) / 12));
    for (const tr of this.trains) if (tr.grp.visible) v += Math.min(1, (tr.speed ?? 0) / 18) * (0.4 + 0.6 * deep);
    this.rg.gain.setTargetAtTime(Math.min(0.9, v * 0.7), ctx.currentTime, 0.3);
  }

  // ---------------------------------------------------------------- the street's view up the stairwell
  // the streets round the entrance drawn once into a cube (the walker's eyes at the top of the stairs), the sky of the
  // station's scene: the walk round the hole is drawn here, beyond it the picture
  backdrop(mainScene) {
    const { renderer } = this.o, size = this.o.mobile ? 256 : 512;
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    const cam = new THREE.CubeCamera(0.5, 3000, rt);
    cam.position.set(...this.b.w(this.Lh + 0.9, 0, 1.6));
    const tm = renderer.toneMapping, me = this.o.player?.actor.holder, shown = me?.visible;
    renderer.toneMapping = THREE.NoToneMapping;                 // (the scene's own linear light: tone-mapped once, by post)
    if (me) me.visible = false;                                 // (not the walker itself, standing there)
    cam.update(renderer, mainScene);
    if (me) me.visible = shown;
    renderer.toneMapping = tm;
    // (a sphere round the eye, 60 m out and drawn as a surface: the HQ path's N8AO leaves scene.background out and
    // treats whatever stays on the far plane as nothing, black)
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCube: { value: rt.texture } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // (clamped: the sun's disc is past a half float's range, and one Inf in TAA's history stays black for good)
      fragmentShader: 'uniform samplerCube uCube; varying vec3 vDir; void main(){ vec3 c = textureCube(uCube, normalize(vDir)).rgb;'
        + ' c = any(isnan(c)) ? vec3(0.0) : clamp(c, 0.0, 40.0); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
      side: THREE.BackSide, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat);
    this.sky.scale.setScalar(60);
    this.sky.renderOrder = 10;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    this.rt = rt;
  }

  // ---------------------------------------------------------------- the walker in and out
  // where the walker stands at the top (outside the open end, facing in) and where it is set back on the street
  topSpot() { const [x, y] = this.cxy(this.Lh + 0.9, 0); return { x, y }; }
  streetSpot() { const [x, y] = this.cxy(this.Lh + 1.6, 0); return { x, y }; }
  goalAt(u, v) { const [x, y] = this.cxy(u, v); return { x, z: -y, r: 0.4 }; }
  // the walker's yaw (player.teleport) to face along -u (down the flight) or +u (out)
  yawAlong(dirU) { const { c, s } = this.frame; return Math.atan2(dirU * c, -dirU * s) - Math.PI; }

  dispose() {
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { for (const k of ['map', 'emissiveMap']) o.material[k]?.dispose(); o.material.dispose(); }
    });
    this.rt?.dispose();
    try { this.rsrc?.stop(); this.rg?.disconnect(); } catch { /* gone */ }
    for (const p of this.people) p.a.holder.parent?.remove(p.a.holder);
  }
}

// how deep under the walk the walker is (for the light and the sound): 0 at the top, 1 at the concourse
export const depthOf = (h) => Math.min(1, Math.max(0, -h / 6.6));
export { B1, B2 };
