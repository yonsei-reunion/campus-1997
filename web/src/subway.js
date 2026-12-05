// 2호선 신촌역 안 (2026-12-05): one station under the junction for all eight entrances (campus.json town.entrances).
// Each corner's two stairs come down to a small hall of their own, a passage from there to the concourse under the
// middle of the junction (매표소, 승차권 자동발매기, the exit map), two lines of gates, and beyond each the stairs down to
// its side platform, the trains of both ways coming in and going out. Loaded only when the walker says yes to
// 「신촌역 안으로 들어가시겠습니까?」; the walker comes out by whichever stairs it goes up.
// (main.js enterSubway: a dynamic import, no file of its own beyond this code: every surface is drawn here, its
// pictures on canvases), and drawn as a scene of its own: while the walker is inside, nothing of the campus or the
// streets is updated or drawn (main.js frame), so it costs the walk outside nothing.
//
// The 1997 station (고증 4.10.13): opened 1984-05-22, under 신촌로 at the junction; two side platforms on two tracks, one
// way each (no crossing over inside the gates), so the north gates go to the platform for 이대 · 시청 (외선순환,
// left-hand running: the north track eastwards) and the south ones to the one for 홍대입구 · 합정 (내선순환). No platform
// doors then (2009), magnetic tickets through tripod gates, bought at the machines or the booth (1구간 보통권: 400원,
// 450원 from 1997-07-04). The layout is the usual shallow cut-and-cover station of the line (concourse B1, platform
// B2), not the plan of 신촌역 itself.
//
// Coordinates: three's (x east, y up, z = -north), drawn through a frame: (u, v, h) → the world (Builder.w). The world
// frame has u = x, v = y (campus), h = the height above sea; an entrance's frame has u along its long side towards its
// open end, v to the left, h over the walk at the open end (its stairs go down towards -u).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Colliders } from './player.js';
import { crowdLook, play, STUDENTS } from './characters.js';

const RISE = 0.165, TREAD = 0.30;          // the flights' steps (m)
const FLIGHT = 20, LANDING = 1.6;          // risers of the first flight down from the street (as the street's model), the landing
const CEIL = 2.7, CEIL_HALL = 3.1;         // the passages' ceiling over their floor; the concourse's
const HALL = 14.0;                         // the concourse's floor (m above the sea; the walks over it 19.2 - 21.4)
const PF_FLIGHT = 19;
const B2 = HALL - 2 * PF_FLIGHT * RISE;    // the platforms' floor (7.7 m)
const PC = B2 + 3.4;                       // the platforms' ceiling
const PF_W = 6.0, TRACK_W = 4.2, PF_H = 1.1;   // a platform's width, a track's bed, platform over the rail
const PF_X0 = -197, PF_X1 = 3, PF_YC = -960;   // the platforms along x (200 m), the middle of the two tracks
const CAR = 19.5, CARS = 10;               // 2호선's ten cars
const SW = 1.3;                            // half the width of the stairs down to a platform
// the concourse (world x, y) and its two paid sides (north, south): between PAID_X, behind the gates at GATE_N / GATE_S
const HX0 = -130, HX1 = -64, HY0 = -972, HY1 = -948;
const PAID_X = [-112, -82], GATE_N = -956, GATE_S = -964;
// the corners: their two stairs, how far under the higher walk their small hall lies, where its passage comes into
// the concourse. 'line': the two stairs come down head-on, the hall between them (a passage out of its side);
// 'hub': they come down at an angle, into a hall of the given box (world x0, x1, y0, y1)
const CORNERS = [
  { ex: [1, 2], kind: 'line', depth: 6.6, mouth: [-117.9, HY1], label: ['신촌 로터리 · 금강제화', '연세대학교'] },
  { ex: [3, 4], kind: 'line', depth: 6.0, mouth: [-78.2, HY1], label: ['신촌 로터리 · 홍익문고', '연세대학교'] },
  { ex: [5, 6], kind: 'hub', depth: 6.6, box: [-46.6, -40.6, -985.3, -979.5], mouth: [HX1, -967], label: ['신촌로', ''] },
  { ex: [7, 8], kind: 'hub', depth: 6.2, box: [-155.6, -148.4, -975.35, -969.0], mouth: [HX0, -967], label: ['그랜드백화점', ''] },
];
const FONT = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const NAVY = '#1d3f73', GREEN = '#2f9a48', AMBER = '#ffd23c';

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
// a navy way sign: an arrow (or none) on the left, a big line and a small one
function waySign(big, small = '', arrow = '↑', numColor = AMBER) {
  const items = [];
  if (arrow) items.push({ t: arrow, size: 120, color: '#fff', x: 110, y: 100 });
  const x0 = arrow ? 220 : 80;
  items.push({ t: big, size: small ? 74 : 84, color: numColor, x: x0, align: 'left', y: small ? 74 : 98 });
  if (small) items.push({ t: small, size: 46, color: '#dfe6f0', x: x0, align: 'left', y: 146 });
  return board(1536, 192, NAVY, items);
}

// ---------------------------------------------------------------- geometry
// One buffer per material, drawn through the frame f (set as the parts go: a part may hold faces of many frames)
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
  // a quad of four (u, v, h) corners (counter-clockwise seen from the front), uv in metres along its two sides (or
  // given: uvs, four pairs)
  quad(m, a, b, c, d, su = 1, sv = 1, uv0 = [0, 0], uvs = null) {
    const P = this.part(m), A = this.w(...a), B = this.w(...b), C = this.w(...c), D = this.w(...d);
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
    const lu = Math.hypot(...e1), lv = Math.hypot(...e2), k = P.p.length / 3;
    P.p.push(...A, ...B, ...C, ...D);
    for (let q = 0; q < 4; q++) P.n.push(...n);
    if (uvs) P.uv.push(...uvs);
    else {
      const [u0, v0] = uv0;
      P.uv.push(u0, v0, u0 + lu / su, v0, u0 + lu / su, v0 + lv / sv, u0, v0 + lv / sv);
    }
    P.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // a level quad with its picture laid by the world's (x, y): faces drawn over one another match (floors and
  // ceilings of rooms that overlap); up: facing up (a floor) or down (a ceiling)
  flat(m, pts, h, s, up = true) {
    const W = pts.map(([u, v, hh]) => { const q = this.w(u, v, hh ?? h); return [q[0] / s, -q[2] / s]; });
    const o = up ? [0, 1, 2, 3] : [3, 2, 1, 0];
    const P = o.map((i) => [pts[i][0], pts[i][1], pts[i][2] ?? h]);
    this.quad(m, P[0], P[1], P[2], P[3], 1, 1, null, o.flatMap((i) => W[i]));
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
  // a wall strip along u at v from ua (heights a0 - a1) to ub (b0 - b1), ua < ub: its face towards side (+1: +v); its
  // picture laid by (u, h), so that the strips of a sloping wall carry one even grid of tiles
  strip(m, ua, ub, v, a0, a1, b0, b1, side, s = 1) {
    if (side > 0) this.quad(m, [ub, v, b0], [ua, v, a0], [ua, v, a1], [ub, v, b1], s, s, null, [-ub / s, b0 / s, -ua / s, a0 / s, -ua / s, a1 / s, -ub / s, b1 / s]);
    else this.quad(m, [ua, v, a0], [ub, v, b0], [ub, v, b1], [ua, v, a1], s, s, null, [ua / s, a0 / s, ub / s, b0 / s, ub / s, b1 / s, ua / s, a1 / s]);
  }
  wallU(m, v0, v1, u0, h0, h1, side, s = 1) {
    if (side > 0) this.quad(m, [u0, v0, h0], [u0, v1, h0], [u0, v1, h1], [u0, v0, h1], s, s);
    else this.quad(m, [u0, v1, h0], [u0, v0, h0], [u0, v0, h1], [u0, v1, h1], s, s);
  }
  // a wall between two points (u, v) of the plan, bottom za / zb, top ta / tb at its ends; its face to the left of
  // the way from a to b (rooms are counter-clockwise: the inside)
  wallAB(m, a, b, za, zb, ta, tb, s = 1) {
    this.quad(m, [b[0], b[1], zb], [a[0], a[1], za], [a[0], a[1], ta], [b[0], b[1], tb], s, s);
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

// ---------------------------------------------------------------- the plan at the concourse's level
// Rooms as boxes on the plan (world x, y), any way turned: a centre c, its long axis a (unit), n = a turned left,
// half its length hl and width hw; a floor at z0 at its -a end and z1 at its +a end, level for f0 / f1 m at each end
// (a passage's ramp between two levels); its ceiling ceil over the floor. Walls are drawn round each room where its
// side does not open into another room (the rooms overlap where they join), see Subway.roomWalls
function room(c, ang, hl, hw, o = {}) {
  const a = [Math.cos(ang), Math.sin(ang)];
  return { c, a, n: [-a[1], a[0]], hl, hw, z0: o.z0, z1: o.z1 ?? o.z0, f0: o.f0 ?? 0, f1: o.f1 ?? 0, ceil: o.ceil ?? CEIL,
    draw: o.draw ?? true, floor: o.floor ?? true, name: o.name ?? '' };
}
function roomAB(p, q, hw, o = {}) {
  const d = [q[0] - p[0], q[1] - p[1]], L = Math.hypot(...d);
  return room([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], Math.atan2(d[1], d[0]), L / 2, hw, o);
}
const local = (r, x, y) => { const dx = x - r.c[0], dy = y - r.c[1]; return [dx * r.a[0] + dy * r.a[1], dx * r.n[0] + dy * r.n[1]]; };
const inRoom = (r, x, y, e = 1e-4) => { const [s, t] = local(r, x, y); return Math.abs(s) <= r.hl + e && Math.abs(t) <= r.hw + e; };
const at = (r, s, t) => [r.c[0] + s * r.a[0] + t * r.n[0], r.c[1] + s * r.a[1] + t * r.n[1]];
function floorAt(r, x, y) {
  if (r.z0 === r.z1) return r.z0;
  const [s] = local(r, x, y), s0 = -r.hl + r.f0, s1 = r.hl - r.f1;
  const t = Math.min(1, Math.max(0, (s - s0) / Math.max(1e-6, s1 - s0)));
  return r.z0 + (r.z1 - r.z0) * t;
}
const cornersOf = (r) => [at(r, -r.hl, -r.hw), at(r, r.hl, -r.hw), at(r, r.hl, r.hw), at(r, -r.hl, r.hw)];
// where segment p-q crosses segment a-b: its parameter along p-q, or null
function cross(p, q, a, b) {
  const r = [q[0] - p[0], q[1] - p[1]], s = [b[0] - a[0], b[1] - a[1]], d = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(d) < 1e-9) return null;
  const w = [a[0] - p[0], a[1] - p[1]], t = (w[0] * s[1] - w[1] * s[0]) / d, u = (w[0] * r[1] - w[1] * r[0]) / d;
  return t > 1e-6 && t < 1 - 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 ? t : null;
}
// a box (x0, x1, y0, y1) less the boxes in holes, as boxes (a grid at their edges)
function minus(bx, holes) {
  const xs = [...new Set([bx[0], bx[1], ...holes.flatMap((h) => [h[0], h[1]]).filter((x) => x > bx[0] && x < bx[1])])].sort((p, q) => p - q);
  const ys = [...new Set([bx[2], bx[3], ...holes.flatMap((h) => [h[2], h[3]]).filter((y) => y > bx[2] && y < bx[3])])].sort((p, q) => p - q);
  const out = [];
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const mx = (xs[i] + xs[i + 1]) / 2, my = (ys[j] + ys[j + 1]) / 2;
    if (!holes.some((h) => mx > h[0] && mx < h[1] && my > h[2] && my < h[3])) out.push([xs[i], xs[i + 1], ys[j], ys[j + 1]]);
  }
  return out;
}

// ---------------------------------------------------------------- the stairs from the street, worked out
// For each entrance: its frame, the half length and width of its hole, the corner's level at the foot, the second
// flight's risers (the first is always FLIGHT at RISE: the street's model has those), the foot's u
function stairOf(e, lvl) {
  const [ex, ey, ang, L, W, no, ez] = e;
  const drop = ez - lvl, n2 = Math.max(4, Math.round((drop - FLIGHT * RISE) / RISE)), r2 = (drop - FLIGHT * RISE) / n2;
  const Lh = L / 2, hw = (W - 0.4) / 2, ub = Lh - FLIGHT * TREAD - LANDING - n2 * TREAD;
  return { e, no, f: { x: ex, y: ey, z: ez, c: Math.cos(ang), s: Math.sin(ang) }, ang, L, W, Lh, hw, drop, n2, r2, ub, lvl };
}
// the plan: the stairs, the rooms (corner halls, passages, the concourse), the passages' mouths
export function stationPlan(entrances) {
  const byNo = new Map(entrances.map((e) => [e[5], e]));
  const stairs = [], rooms = [], mouths = [];
  for (const cn of CORNERS) {
    const es = cn.ex.map((no) => byNo.get(no)).filter(Boolean);
    if (es.length < 2) continue;
    const lvl = Math.max(...es.map((e) => e[6])) - cn.depth;
    const S = es.map((e) => stairOf(e, lvl));
    const feet = S.map((s) => [s.f.x + s.ub * s.f.c, s.f.y + s.ub * s.f.s]);
    // each stair's own room in front of its foot (its sides as the flight's): its foot as a room too (not drawn)
    for (const s of S) {
      s.room = room([s.f.x + (s.ub + s.Lh) / 2 * s.f.c, s.f.y + (s.ub + s.Lh) / 2 * s.f.s], s.ang, (s.Lh - s.ub) / 2, s.hw, { z0: lvl, draw: false, name: `stair${s.no}` });
      rooms.push(s.room);
      stairs.push(s);
    }
    let hub, p0;
    if (cn.kind === 'line') {
      // the hall between the two feet, along the first stair; the passage out of its side, straight on
      const A = S[0], ax = [-A.f.c, -A.f.s];                 // (from A's foot towards B's)
      const sB = (feet[1][0] - feet[0][0]) * ax[0] + (feet[1][1] - feet[0][1]) * ax[1];
      const tB = (feet[1][0] - feet[0][0]) * -ax[1] + (feet[1][1] - feet[0][1]) * ax[0];
      const half = Math.max(A.hw, S[1].hw) + 2.2;
      const c = [feet[0][0] + ax[0] * sB / 2 - ax[1] * tB / 2, feet[0][1] + ax[1] * sB / 2 + ax[0] * tB / 2];
      hub = room(c, Math.atan2(ax[1], ax[0]), sB / 2, half, { z0: lvl, name: `hall${cn.ex.join('')}` });
      p0 = c;
      for (const s of S) rooms.push(room([s.f.x + (s.ub - 0.3) * s.f.c, s.f.y + (s.ub - 0.3) * s.f.s], s.ang, 0.3, s.hw, { z0: lvl, name: `foot${s.no}` }));
    } else {
      const [x0, x1, y0, y1] = cn.box;
      hub = room([(x0 + x1) / 2, (y0 + y1) / 2], 0, (x1 - x0) / 2, (y1 - y0) / 2, { z0: lvl, name: `hall${cn.ex.join('')}` });
      p0 = hub.c;
      // (each stair's foot carried on into the hall: their feet are turned to the hall's sides)
      for (const s of S) rooms.push(room([s.f.x + (s.ub - 0.8) * s.f.c, s.f.y + (s.ub - 0.8) * s.f.s], s.ang, 0.8, s.hw, { z0: lvl, name: `foot${s.no}` }));
    }
    rooms.push(hub);
    // the passage: from the hall's middle to a metre inside the concourse's wall at the mouth, level where it lies in
    // either room, a ramp between
    const m = cn.mouth, inward = m[1] === HY1 ? [0, -1] : m[0] === HX1 ? [-1, 0] : m[0] === HX0 ? [1, 0] : [0, 1];
    const p1 = [m[0] + inward[0] * 1.0, m[1] + inward[1] * 1.0];
    const hw = cn.kind === 'line' ? 1.6 : 1.8;
    const pass = roomAB(p0, p1, hw, { z0: lvl, z1: HALL, name: `pass${cn.ex.join('')}` });
    const out = (r, s) => !inRoom(r, ...at(pass, s, -hw), 0) && !inRoom(r, ...at(pass, s, hw), 0);
    let f0 = 0; while (f0 < 2 * pass.hl && !out(hub, -pass.hl + f0)) f0 += 0.1;
    pass.f0 = f0 + 0.4;
    pass.f1 = 1.0 / Math.max(0.3, Math.abs(pass.a[0] * inward[0] + pass.a[1] * inward[1])) + 0.4;
    rooms.push(pass);
    mouths.push({ cn, m, inward, pass, hub, S, lvl });
  }
  const hall = room([(HX0 + HX1) / 2, (HY0 + HY1) / 2], 0, (HX1 - HX0) / 2, (HY1 - HY0) / 2, { z0: HALL, ceil: CEIL_HALL, floor: false, name: 'hall' });
  rooms.push(hall);
  return { stairs, rooms, mouths, hall };
}

// ---------------------------------------------------------------- the station
export class Subway {
  // entrances: campus.json town.entrances; no: the one walked down; opts: { renderer, camera, player, mobile, cast,
  // audio, season, map: { kerbs, marks } }
  constructor(entrances, no, opts) {
    this.o = opts;
    this.plan = stationPlan(entrances);
    this.S = this.plan.stairs;
    this.E = this.S.find((s) => s.no === no) ?? this.S[0];      // (the stairs walked down)
    this.no = this.E.no;
    this.world = { x: 0, y: 0, z: 0, c: 1, s: 0 };
    this.f = this.E.f;
    this.scene = new THREE.Scene();
    this.scene.name = 'subway';
    // the walker's walls are flat (no height): the walk round the hole at the top (colTop), the stairs, passages and
    // the concourse (col), the platforms and the lower stairs (colPf); update swaps the walker's by its height
    this.col = new Colliders();
    this.colTop = new Colliders();
    this.colPf = new Colliders();
    this.t = 0;
    this.trains = [];
    this.people = [];
    this.gates = [];
    this.machines = [];
    this.ticket = 'none';            // 'none' → 'have' (bought) → 'in' (through the gates) → 'none' (taken at the way out)
    this.fare = opts.season === 'spring' ? 400 : 450;          // (1구간 보통권: 450원 from 1997-07-04)
    this.build();
  }

  // the frame faces are drawn and walls set through
  at(f) { this.f = f; this.b.f = f; this.wb.f = f; }
  // campus (x, y) of a point (u, v) of the frame
  cxy(u, v, f = this.f) { return [f.x + u * f.c - v * f.s, f.y + u * f.s + v * f.c]; }
  // a wall to the walker: a thin box along (u0, v0) - (u1, v1) of the frame; into col
  wall(u0, v0, u1, v1, t = 0.1, col = this.col) {
    const du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv) || 1, nu = -dv / l * t, nv = du / l * t;
    return col.addPolygon([this.cxy(u0 - nu, v0 - nv), this.cxy(u1 - nu, v1 - nv), this.cxy(u1 + nu, v1 + nv), this.cxy(u0 + nu, v0 + nv)]);
  }
  // a walked face (not drawn): level, or sloping from h0 at u0 to h1 at u1
  walkFace(u0, u1, h0, h1, v0, v1) {
    if (h0 === h1) this.wb.floor('w', u0, u1, v0, v1, h0);
    else this.wb.quad('w', [u0, v0, h0], [u1, v0, h1], [u1, v1, h1], [u0, v1, h0]);
  }

  materials() {
    const M = {}, std = (o) => new THREE.MeshStandardMaterial(o);
    const mob = this.o.mobile, sz = mob ? 256 : 512;
    M.wall = std({ map: tex(tiles(8, sz, [236, 232, 220], '#b9b4a8', 3, 1)), roughness: 0.32 });            // 15 cm glazed tiles
    M.wallLow = std({ map: tex(tiles(4, sz, [92, 120, 104], '#6c7a70', 4, 2)), roughness: 0.3 });          // the dado's green tiles
    M.floor = std({ map: tex(tiles(2, sz, [168, 166, 158], '#8e8c86', 3, 3, 900)), roughness: 0.55 });     // terrazzo, 50 cm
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
    M.green = std({ color: 0x2f9a48, roughness: 0.5 });
    M.lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
    M.lamp.color.setScalar(this.o.mobile ? 2.2 : 3.0);                 // (over 1 before the tone map: the tubes glow)
    this.M = M;
    return M;
  }

  build() {
    const M = this.materials();
    this.b = new Builder(this.world);
    this.wb = new Builder(this.world);
    this.lampGeo = [];
    this.camMeshes = [];
    for (const S of this.S) this.streetStairs(S, S === this.E);
    this.at(this.world);
    this.roomWalls();
    this.concourse();
    this.platforms();
    // ---- the walked faces as one mesh (not drawn), and the drawn ones
    this.walkMesh = new THREE.Mesh(this.wb.geometry('w'), new THREE.MeshBasicMaterial({ visible: false }));
    this.walkMesh.geometry.computeBoundsTree?.();
    const SOLID = new Set(['wall', 'wallLow', 'floor', 'stair', 'riser', 'ceil', 'paver', 'concrete', 'coping', 'booth', 'cabinet', 'tunnel', 'dark']);
    for (const [m, mat] of Object.entries(M)) {
      const g = this.b.geometry(m);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      mesh.name = 'subway_' + m;
      this.scene.add(mesh);
      if (SOLID.has(m)) { g.computeBoundsTree?.(); this.camMeshes.push(mesh); }
    }
    if (this.lampGeo.length) {
      const mesh = new THREE.Mesh(mergeGeometries(this.lampGeo), M.lamp);
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
    }
    this.scene.add(this.walkMesh);
    // ---- light: the tubes' even light from above, a little from the street down the stairwell walked down
    this.scene.add(new THREE.HemisphereLight(0xf4f6ff, 0xa9a397, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 0.9);
    key.position.set(-90, HALL + 40, 950);
    key.target.position.set(-97, HALL, 960);
    this.scene.add(key, key.target);
    // (the daylight down the open stairwell: weak enough for the pale tiles beside it to keep their joints: 160 at
    // the walk's height washed the walls white, 2026-12-05)
    this.day = new THREE.PointLight(0xfff4e0, 30, 14, 1.6);
    this.at(this.E.f);
    this.day.position.set(...this.b.w(this.E.Lh - 2.5, 0, 2.0));
    this.at(this.world);
    this.scene.add(this.day);
    this.makeTrains();
    this.makeGateArms();
    this.camRay = new THREE.Raycaster();
    this.camRay.firstHitOnly = true;
  }

  // ---------------------------------------------------------------- one entrance's stairs
  // in the entrance's frame: the walk round the hole (all of it only for the stairs walked down: the others are left
  // before their top), the hip walls, the canopy, two flights to the corner's hall, the walls, the ceiling, the rails
  streetStairs(S, entered) {
    this.at(S.f);
    const b = this.b, { Lh, W, hw, ub } = S, e = S.e;
    const R = entered ? 7 : 2.5;
    b.floor('paver', Lh, Lh + R, -W / 2 - R, W / 2 + R, 0, 1);
    b.floor('paver', -Lh - R, Lh, W / 2, W / 2 + R, 0, 1);
    b.floor('paver', -Lh - R, Lh, -W / 2 - R, -W / 2, 0, 1);
    b.floor('paver', -Lh - R, -Lh, -W / 2, W / 2, 0, 1);
    // the stairwell's walls to the hip over the walk, on down as the flights' side walls; the closed end
    // (as the street's model, blender/town.py entrances: stone slabs outside under a coping, the tiles inside)
    for (const sg of [-1, 1]) {
      const vo = sg * W / 2, vi = sg * hw;
      b.box('concrete', -Lh, Lh, Math.min(vo, vi), Math.max(vo, vi), 0, 1.0, sg > 0 ? 'XY' : 'Xy');
      b.box('coping', -Lh - 0.03, Lh + 0.03, Math.min(vo, vi) - 0.04, Math.max(vo, vi) + 0.04, 1.0, 1.1);
    }
    b.box('concrete', -Lh - 0.2, -Lh, -W / 2, W / 2, 0, 1.0, 'x');
    b.wallU('wall', -hw, hw, -Lh, 0, 1.0, 1, 0.6);
    b.box('coping', -Lh - 0.24, -Lh + 0.04, -W / 2 - 0.04, W / 2 + 0.04, 1.0, 1.1);
    // the canopy of 1997 (where the scans have one) or the sign pole
    if (e.length > 9 && e[9]) {
      const [RL, RW, rh] = e.slice(7, 10);
      b.box('white', -RL / 2, RL / 2, -RW / 2, RW / 2, rh - 0.28, rh);
      for (const u of [-Lh + 0.1, 0, Lh - 0.1]) for (const v of [-W / 2 + 0.1, W / 2 - 0.1]) b.box('white', u - 0.08, u + 0.08, v - 0.08, v + 0.08, 1.1, rh - 0.28, 'xXyY');
      b.box('black', RL / 2 - 1.8, RL / 2 - 0.8, -0.5, 0.5, rh, rh + 1.1, 'ZxXyY');
    } else {
      b.box('metal', Lh - 0.24, Lh - 0.16, W / 2 + 0.31, W / 2 + 0.39, 0, 2.8, 'xXyY');
      b.box('green', Lh - 0.45, Lh + 0.05, W / 2 + 0.27, W / 2 + 0.43, 2.7, 3.2);
    }
    if (entered) {
      // walls at the top: the walk ends at its picture's distance; round the hole: its long walls and closed end
      const T_ = this.colTop;
      this.wall(Lh + R, -W / 2 - R, Lh + R, W / 2 + R, 0.1, T_);
      this.wall(-Lh - R, -W / 2 - R, -Lh - R, W / 2 + R, 0.1, T_);
      this.wall(-Lh - R, W / 2 + R, Lh + R, W / 2 + R, 0.1, T_);
      this.wall(-Lh - R, -W / 2 - R, Lh + R, -W / 2 - R, 0.1, T_);
      this.wall(-Lh, W / 2, Lh, W / 2, 0.25, T_);
      this.wall(-Lh, -W / 2, Lh, -W / 2, 0.25, T_);
      this.wall(-Lh - 0.1, -W / 2, -Lh - 0.1, W / 2, 0.25, T_);
      this.walkFace(Lh, Lh + R, 0, 0, -W / 2 - R, W / 2 + R);
      this.walkFace(-Lh + 0.3, Lh, 0, 0, W / 2, W / 2 + R);
      this.walkFace(-Lh + 0.3, Lh, 0, 0, -W / 2 - R, -W / 2);
    }
    // ---- the flights: from the open end towards -u, a landing between (a ramp over each flight: smooth on the feet)
    let u = Lh, h = 0;
    const flight = (n, rise) => {
      for (let i = 0; i < n; i++) {
        const ua = u - (i + 1) * TREAD, ubb = u - i * TREAD, hh = h - (i + 1) * rise;
        b.floor('stair', ua, ubb, -hw, hw, hh, TREAD);
        b.quad('riser', [ubb, hw, hh], [ubb, -hw, hh], [ubb, -hw, hh + rise], [ubb, hw, hh + rise]);
      }
      this.walkFace(u - n * TREAD, u, h - n * rise, h, -hw, hw);
      u -= n * TREAD; h -= n * rise;
    };
    flight(FLIGHT, RISE);
    b.floor('floor', u - LANDING, u, -hw, hw, h, 0.5); this.walkFace(u - LANDING, u, h, h, -hw, hw); u -= LANDING;
    flight(S.n2, S.r2);
    // the side walls: tiles from the flights' line up to the ceiling; the ceiling under the walk past the hole slopes
    // down with the flights, from the slab at the hole's closed end to the corner hall's
    const slab = -0.6, cFoot = -S.drop + CEIL;
    const ceilAt = (uu) => (uu >= -Lh ? 0 : slab + (cFoot - slab) * Math.min(1, (-Lh - uu) / (-Lh - ub)));
    const wallTop = (uu) => (uu >= -Lh ? 1.0 : ceilAt(uu));        // (in the open hole: up to the hip wall's coping)
    for (const sg of [-1, 1]) {
      // (in strips along u: the floor under the wall steps down with the flights)
      for (let uu = Lh; uu > ub + 0.01; uu -= 0.6) {
        const u1 = Math.max(ub, uu - 0.6), fa = this.stairH(S, u1), fb = this.stairH(S, uu);
        b.strip('wall', u1, uu, sg * hw, fa - 0.3, wallTop(u1), fb - 0.3, wallTop(uu), -sg, 0.6);
        if (u1 < -Lh) b.strip('wallLow', u1, uu, sg * (hw - 0.01), fa - 0.3, fa + 1.0, fb - 0.3, fb + 1.0, -sg, 0.6);
      }
      this.wall(ub, sg * hw, Lh, sg * hw);
    }
    b.slope('ceil', -Lh, slab, ub, cFoot, -hw, hw, 0.6);
    b.wallU('wall', -hw, hw, -Lh, slab, 0, 1, 0.6);       // (the slab's edge seen from the flight: tiled as the wall over it)
    for (const sg of [-1, 1]) {                         // handrails along both side walls
      const v = sg * (hw - 0.06);
      b.quad('metal', [Lh, v, 0.9], [ub, v, -S.drop + 0.9], [ub, v, -S.drop + 0.95], [Lh, v, 0.95]);
      b.quad('metal', [ub, v, -S.drop + 0.9], [Lh, v, 0.9], [Lh, v, 0.95], [ub, v, -S.drop + 0.95]);
    }
    this.lampsAlong(-Lh - 0.8, ub, 0, (uu) => ceilAt(uu) - 0.02);
    // its number over the foot, for the walker in the corner's hall
    this.sign(waySign(`${S.no}번 출구`, '', '↑'), ub - 0.15, 0, -S.drop + CEIL - 0.3, Math.min(2.6, 2 * hw - 0.2), 0.33, Math.PI, true, false);
    if (entered) {
      this.top = { u: Lh + 0.9 };
      this.spots = { landing: Lh - FLIGHT * TREAD - LANDING / 2, foot: ub - 1.2 };
    }
  }

  // the street flights' surface under u, over the walk at the top (for the walls' foot)
  stairH(S, u) {
    const d = S.Lh - u, f = FLIGHT * TREAD;
    if (d <= 0) return 0;
    if (d < f) return -d / TREAD * RISE;
    if (d < f + LANDING) return -FLIGHT * RISE;
    return Math.max(-S.drop, -FLIGHT * RISE - (d - f - LANDING) / TREAD * S.r2);
  }

  // ---------------------------------------------------------------- the rooms' floors, ceilings and walls
  roomWalls() {
    const b = this.b, rooms = this.plan.rooms;
    for (const R of rooms) {
      if (!R.draw) continue;
      // floor and ceiling (in three along a ramp), the picture laid by the world
      const ss = R.z0 === R.z1 ? [-R.hl, R.hl] : [-R.hl, -R.hl + R.f0, R.hl - R.f1, R.hl];
      for (let i = 0; i + 1 < ss.length; i++) {
        const [s0, s1] = [ss[i], ss[i + 1]];
        if (s1 - s0 < 1e-3) continue;
        const P = [at(R, s0, -R.hw), at(R, s1, -R.hw), at(R, s1, R.hw), at(R, s0, R.hw)];
        const H = P.map((p) => floorAt(R, ...p));
        if (R.floor) {
          b.flat('floor', P.map((p, k) => [p[0], p[1], H[k]]), 0, 0.5, true);
          this.walkFace0(P, H);
        }
        b.flat('ceil', P.map((p, k) => [p[0], p[1], H[k] + R.ceil]), 0, 0.6, false);
      }
      // lamps down its middle
      if (R.name !== 'hall') for (let s = -R.hl + 1.2; s < R.hl - 0.8; s += 3.2) {
        const p = at(R, s, 0);
        this.lampW(p[0], p[1], floorAt(R, ...p) + R.ceil - 0.02, Math.atan2(R.n[1], R.n[0]));
      }
      // walls: each side cut where another room's sides cross it; a piece whose outside is in another room is open
      // (a lintel down to that room's ceiling if it is lower), the rest is wall
      const C = cornersOf(R);
      for (let k = 0; k < 4; k++) {
        const A = C[k], B = C[(k + 1) % 4], d = [B[0] - A[0], B[1] - A[1]], L = Math.hypot(...d), out = [d[1] / L, -d[0] / L];
        const ts = [0, 1];
        for (const Q of rooms) {
          if (Q === R) continue;
          const D = cornersOf(Q);
          for (let j = 0; j < 4; j++) { const t = cross(A, B, D[j], D[(j + 1) % 4]); if (t !== null) ts.push(t); }
        }
        if (k % 2 === 0 && R.z0 !== R.z1) for (const s of [-R.hl + R.f0, R.hl - R.f1]) ts.push(k === 0 ? (s + R.hl) / (2 * R.hl) : (R.hl - s) / (2 * R.hl));
        ts.sort((p, q) => p - q);
        for (let i = 0; i + 1 < ts.length; i++) {
          const ta = ts[i], tb = ts[i + 1];
          if ((tb - ta) * L < 0.01) continue;
          const pa = [A[0] + d[0] * ta, A[1] + d[1] * ta], pb = [A[0] + d[0] * tb, A[1] + d[1] * tb];
          const m = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2], q = [m[0] + out[0] * 0.05, m[1] + out[1] * 0.05];
          const fa = floorAt(R, ...pa), fb = floorAt(R, ...pb);
          const nb = rooms.filter((Q) => Q !== R && inRoom(Q, ...q, 0));
          if (!nb.length) {
            b.wallAB('wall', pa, pb, fa, fb, fa + R.ceil, fb + R.ceil, 0.6);
            const ia = [pa[0] - out[0] * 0.01, pa[1] - out[1] * 0.01], ib = [pb[0] - out[0] * 0.01, pb[1] - out[1] * 0.01];
            b.wallAB('wallLow', ia, ib, fa, fb, fa + 1.1, fb + 1.1, 0.6);
            this.wallW(pa, pb);
          } else {
            const nc = Math.min(...nb.map((Q) => floorAt(Q, ...q) + Q.ceil));
            if (nc < (fa + fb) / 2 + R.ceil - 0.02) b.wallAB('wall', pa, pb, nc, nc, fa + R.ceil, fb + R.ceil, 0.6);
          }
        }
      }
    }
  }
  // a walked face of four plan points at their heights
  walkFace0(P, H) {
    this.wb.quad('w', [P[0][0], P[0][1], H[0]], [P[1][0], P[1][1], H[1]], [P[2][0], P[2][1], H[2]], [P[3][0], P[3][1], H[3]]);
  }
  // a wall to the walker between two world points (into col, or the one given)
  wallW(p, q, t = 0.1, col = this.col) {
    const f = this.f;
    this.f = this.world;
    const o = this.wall(p[0], p[1], q[0], q[1], t, col);
    this.f = f;
    return o;
  }

  // ---------------------------------------------------------------- the concourse
  concourse() {
    const b = this.b, H = HALL, CH = HALL + CEIL_HALL;
    const holes = this.pfStairs = [
      // the stairs down to each platform: (top x, its middle y, its way down: -1 west, +1 east, the platform)
      { x: -90, y: PF_YC + TRACK_W + 0.3 + PF_W - SW, dir: -1, side: 'N' },
      { x: -104, y: PF_YC - TRACK_W - 0.3 - PF_W + SW, dir: 1, side: 'S' },
    ];
    const OPEN = 6;                                     // the hole in the floor over the top of each flight
    const holeBox = (s) => [Math.min(s.x, s.x + s.dir * OPEN), Math.max(s.x, s.x + s.dir * OPEN), s.y - SW, s.y + SW];
    for (const [x0, x1, y0, y1] of minus([HX0, HX1, HY0, HY1], holes.map(holeBox))) {
      b.flat('floor', [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], H, 0.5, true);
      this.wb.floor('w', x0, x1, y0, y1, H);
    }
    // columns down the middle
    for (const cx of [-121, -104, -90, -73]) {
      b.box('wall', cx - 0.35, cx + 0.35, PF_YC - 0.35, PF_YC + 0.35, H, CH, 'xXyY', 0.6);
      this.col.addPolygon([[cx - 0.4, PF_YC - 0.4], [cx + 0.4, PF_YC - 0.4], [cx + 0.4, PF_YC + 0.4], [cx - 0.4, PF_YC + 0.4]]);
    }
    for (let x = HX0 + 3; x < HX1 - 1; x += 6.5) for (const y of [HY0 + 2.5, PF_YC - 2, PF_YC + 2, HY1 - 2.5]) this.lampW(x, y, CH - 0.02, 0);
    // ---- the gates: two lines across the paid sides, each a row of cabinets with tripod arms, rails to the walls
    const gates = 9, gap = 0.85, cab = 0.3, span = gates * cab + (gates - 1) * gap, gx0 = -97 - span / 2;
    for (const [gy, side] of [[GATE_N, 1], [GATE_S, -1]]) {
      for (let k = 0; k < gates; k++) {
        const x0 = gx0 + k * (cab + gap);
        b.box('cabinet', x0, x0 + cab, gy - 0.7, gy + 0.7, H, H + 0.95);
        b.box('black', x0 + 0.02, x0 + cab - 0.02, gy - side * 0.5, gy - side * 0.2, H + 0.95, H + 0.96, 'Z');    // (the slot, on the way in)
        this.col.addPolygon([[x0, gy - 0.7], [x0 + cab, gy - 0.7], [x0 + cab, gy + 0.7], [x0, gy + 0.7]]);
        if (k < gates - 1) {
          const xa = x0 + cab, o = this.wallW([xa, gy], [xa + gap, gy], 0.06);
          this.gates.push({ x: xa + gap / 2, y: gy, side, xa, o, open: 0, t: 0 });
        }
      }
      // rails from the end gates to the paid side's fences, and the fences to the concourse's wall
      const yw = side > 0 ? HY1 : HY0;
      const rail = (p, q) => {
        const [x0, x1] = [Math.min(p[0], q[0]), Math.max(p[0], q[0])], [y0, y1] = [Math.min(p[1], q[1]), Math.max(p[1], q[1])];
        b.box('metal', x0 - 0.03, x1 + 0.03, y0 - 0.03, y1 + 0.03, H + 0.95, H + 1.0);
        const L = Math.hypot(x1 - x0, y1 - y0);
        for (let s = 0; s <= L; s += 1.0) { const x = x0 + (x1 - x0) * s / L, y = y0 + (y1 - y0) * s / L; b.box('metal', x - 0.025, x + 0.025, y - 0.025, y + 0.025, H, H + 0.95, 'xXyY'); }
        this.wallW(p, q, 0.06);
      };
      rail([gx0, gy], [PAID_X[0], gy]);
      rail([gx0 + span, gy], [PAID_X[1], gy]);
      rail([PAID_X[0], gy], [PAID_X[0], yw]);
      rail([PAID_X[1], gy], [PAID_X[1], yw]);
      // over the gates: the way in on the free side, the way out on the paid side
      const way = side > 0 ? ['이대 · 시청 방면', '외선순환'] : ['홍대입구 · 합정 방면', '내선순환'];
      const inSign = board(1536, 192, NAVY, [{ circle: GREEN, x: 110, y: 96, r: 62 }, { t: '2', size: 88, color: '#fff', x: 110, y: 100 },
        { t: '타는 곳', size: 80, color: '#fff', x: 220, align: 'left', y: 96 }, { t: way[0], size: 66, color: '#fff', x: 1490, align: 'right', y: 80 },
        { t: `(${way[1]})`, size: 38, color: '#cfd8e6', x: 1490, align: 'right', y: 146 }]);
      this.sign(inSign, -97, gy - side * 2.2, CH - 0.45, 4.2, 0.52, side > 0 ? -Math.PI / 2 : Math.PI / 2);
      this.sign(waySign('나가는 곳', '1 ~ 8번 출구', ''), -97, gy + side * 2.2, CH - 0.45, 4.2, 0.52, side > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    // ---- 매표소: a booth against the south wall at the east end, windows towards the hall
    const TB0 = -80, TB1 = -73, TV = HY0 + 3.2;
    b.box('booth', TB0, TB1, HY0, TV, H, H + 1.05, 'xXY');
    b.box('glass', TB0, TB1, TV - 0.06, TV - 0.02, H + 1.05, H + 2.3, 'Y');
    b.box('booth', TB0, TB1, HY0, TV, H + 2.3, CH, 'xXYz');
    for (let k = 0; k <= 4; k++) { const x = TB0 + k * (TB1 - TB0) / 4; b.box('metal', x - 0.03, x + 0.03, TV - 0.08, TV, H + 1.05, H + 2.3, 'xXY'); }
    b.box('cabinet', TB0, TB1, TV, TV + 0.35, H + 1.0, H + 1.06);       // (the counter's ledge)
    this.col.addPolygon([[TB0, HY0], [TB1, HY0], [TB1, TV + 0.3], [TB0, TV + 0.3]]);
    this.sign(board(1024, 160, NAVY, [{ t: '매 표 소', size: 92, color: '#fff', y: 84 }]), (TB0 + TB1) / 2, TV + 0.02, H + 2.65, 2.6, 0.4, Math.PI / 2);
    for (let k = 0; k < 3; k++) this.machines.push({ x: TB0 + 1.2 + k * 2.3, y: TV + 0.9, what: '매표소' });
    // 승차권 자동발매기: three at the west end, two beside the booth, against the south wall; the fares over them
    const machine = (cx) => {
      b.box('cabinet', cx - 0.5, cx + 0.5, HY0, HY0 + 0.6, H, H + 1.7, 'xXYZ');
      b.box('black', cx - 0.32, cx + 0.32, HY0 + 0.6, HY0 + 0.61, H + 1.05, H + 1.45, 'Y');
      b.box('yellow', cx - 0.3, cx + 0.3, HY0 + 0.6, HY0 + 0.612, H + 0.75, H + 0.85, 'Y');      // (the coin and note slots)
      this.col.addPolygon([[cx - 0.5, HY0], [cx + 0.5, HY0], [cx + 0.5, HY0 + 0.65], [cx - 0.5, HY0 + 0.65]]);
      this.machines.push({ x: cx, y: HY0 + 1.2, what: '자동발매기' });
    };
    for (const cx of [-126.5, -125.2, -123.9, -70.6, -69.3]) machine(cx);
    const fares = board(1536, 288, NAVY, [{ t: '승차권 자동발매기', size: 76, color: '#fff', x: 80, align: 'left', y: 80 },
      { t: '보통권', size: 50, color: '#dfe6f0', x: 80, align: 'left', y: 200 }, { t: `1구간  ${this.fare}원`, size: 72, color: AMBER, x: 1460, align: 'right', y: 200 }]);
    this.sign(fares, -125.2, HY0 + 0.02, H + 2.45, 3.2, 0.6, Math.PI / 2);
    this.sign(fares, -69.95, HY0 + 0.02, H + 2.45, 2.6, 0.49, Math.PI / 2);
    // ---- the passages' mouths: the exits' numbers over each, seen from the concourse; the way back in the corner's
    // hall; the exit map on the north wall at both ends
    for (const mo of this.plan.mouths) {
      const [p, q] = [mo.pass.a, mo.inward], cnr = mo.cn, dir = Math.atan2(p[1], p[0]);
      const mx = mo.m[0] + q[0] * 2.4, my = mo.m[1] + q[1] * 2.4;
      this.sign(waySign(`${cnr.ex.join(' · ')}번 출구`, cnr.label.filter(Boolean).join(' · ')), mx, my, CH - 0.45, 3.6, 0.45, dir, true);
      const s = -mo.pass.hl + mo.pass.f0 + 1.0, [bx, by] = at(mo.pass, s, 0);
      this.sign(waySign('타는 곳 · 매표소', '2호선', '↑', '#fff'), bx, by, floorAt(mo.pass, bx, by) + CEIL - 0.35, 2.8, 0.35, dir + Math.PI, true);
    }
    const map = this.mapBoard();
    if (map) {
      for (const x of [-126.4, -67.6]) this.sign(map(x, HY1), x, HY1 - 0.03, H + 1.75, 2.4, 1.8, -Math.PI / 2);
    }
    // ---- the stairs down to the platforms
    for (const s of holes) this.platformStairs(s, OPEN);
  }

  // the exit map (출구 안내도): the junction's roads (the cars' lanes, broad), the eight exits, a few buildings, where it
  // hangs (현위치)
  mapBoard() {
    const mp = this.o.map;
    if (!mp?.lanes?.length) return null;
    const X0 = -195, X1 = -5, Y0 = -1035, Y1 = -905, k = 6, mx = 30, top = 120, Wc = 1200, Hc = top + (Y1 - Y0) * k + 30;
    const P = (x, y) => [mx + (x - X0) * k, top + (Y1 - y) * k];
    return (hx, hy) => canvas(Wc, Hc, (c) => {
      c.fillStyle = '#f4f2ea'; c.fillRect(0, 0, Wc, Hc);
      c.fillStyle = NAVY; c.fillRect(0, 0, Wc, top - 14);
      c.fillStyle = '#fff'; c.font = `700 64px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left';
      c.fillText('출구 안내', 40, (top - 14) / 2);
      c.textAlign = 'right'; c.font = `500 40px ${FONT}`; c.fillText('신촌역  Sinchon', Wc - 40, (top - 14) / 2);
      c.save(); c.beginPath(); c.rect(mx, top, (X1 - X0) * k, (Y1 - Y0) * k); c.clip();
      c.strokeStyle = '#b9b7b0'; c.lineWidth = 6.5 * k; c.lineCap = c.lineJoin = 'round';
      for (const ln of mp.lanes) {
        if (ln.kind && ln.kind !== 'car') continue;
        c.beginPath();
        ln.pts.forEach(([x, y], i) => { const [px, py] = P(x, y); if (i) c.lineTo(px, py); else c.moveTo(px, py); });
        c.stroke();
      }
      c.fillStyle = '#333'; c.font = `700 34px ${FONT}`; c.textAlign = 'center';
      for (const m of mp.marks ?? []) { const [px, py] = P(m.x, m.y); c.fillText(m.name, px, py); }
      for (const S of this.S) {
        const [px, py] = P(S.f.x, S.f.y);
        c.fillStyle = GREEN; c.beginPath(); c.arc(px, py, 24, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fff'; c.font = `700 32px ${FONT}`; c.fillText(String(S.no), px, py + 2);
      }
      const [hx2, hy2] = P(hx, hy);
      c.fillStyle = '#d63a2f'; c.beginPath(); c.arc(hx2, hy2, 16, 0, Math.PI * 2); c.fill();
      c.font = `700 30px ${FONT}`; c.fillText('현위치', hx2, hy2 + 38);
      c.restore();
    });
  }

  // one stair down to a platform (s: top x, middle y, the way down along x, which side): in a frame of its own with
  // -u its way down, the hole over its top in the concourse's floor ringed by a balustrade, under the floor its own
  // sloping ceiling down to the platform; on the platform a box of walls round it against the back wall
  platformStairs(s, OPEN) {
    const f = { x: s.x, y: s.y, z: HALL, c: -s.dir, s: 0 };     // (u: against the way down; v: north for N, south for S)
    this.at(f);
    const b = this.b;
    let u = 0, h = 0;
    const flight = (n) => {
      for (let i = 0; i < n; i++) {
        const ua = u - (i + 1) * TREAD, ubb = u - i * TREAD, hh = h - (i + 1) * RISE;
        b.floor('stair', ua, ubb, -SW, SW, hh, TREAD);
        b.quad('riser', [ubb, SW, hh], [ubb, -SW, hh], [ubb, -SW, hh + RISE], [ubb, SW, hh + RISE]);
      }
      this.walkFace(u - n * TREAD, u, h - n * RISE, h, -SW, SW);
      u -= n * TREAD; h -= n * RISE;
    };
    flight(PF_FLIGHT);
    b.floor('floor', u - LANDING, u, -SW, SW, h, 0.5); this.walkFace(u - LANDING, u, h, h, -SW, SW); u -= LANDING;
    flight(PF_FLIGHT);
    const pb = u, low = B2 - HALL, pc = PC - HALL;
    const H2 = (uu) => {                                // the flight's surface under u
      const d = -uu, fl = PF_FLIGHT * TREAD;
      if (d <= 0) return 0;
      if (d < fl) return -d / TREAD * RISE;
      if (d < fl + LANDING) return -PF_FLIGHT * RISE;
      return Math.max(low, -PF_FLIGHT * RISE - (d - fl - LANDING) / TREAD * RISE);
    };
    const ceilAt = (uu) => (uu >= -OPEN ? 0 : -0.3 + (pc + 0.3) * Math.min(1, (-OPEN - uu) / (-OPEN - pb)));
    const wallTop = (uu) => (uu >= -OPEN ? 0 : ceilAt(uu));
    // the side towards the track (-SW): where the flight is low over the platform a parapet PAR over the nosings
    // (green tiles on the flight's side, a coping, the platform's tiles on its outer face, PT thick), open above it to
    // the platform's ceiling, and from there the hole's side up to the flight's ceiling; higher up a full wall
    const PAR = 1.0, PT = 0.15;
    const pTop = (q) => Math.min(H2(q) + PAR, pc);
    for (const sg of [-1, 1]) {
      const step = sg > 0 ? 0.6 : 0.3;
      for (let uu = 0; uu > pb + 0.01; uu -= step) {
        const u1 = Math.max(pb, uu - step), fa = H2(u1), fb = H2(uu);
        const low2 = sg < 0 && H2((u1 + uu) / 2) + PAR < pc;          // (the parapet here)
        if (!low2) {
          b.strip('wall', u1, uu, sg * SW, fa - 0.3, wallTop(u1), fb - 0.3, wallTop(uu), -sg, 0.6);
          b.strip('wallLow', u1, uu, sg * (SW - 0.01), fa - 0.3, fa + 1.0, fb - 0.3, fb + 1.0, -sg, 0.6);
        } else {
          b.strip('wallLow', u1, uu, -SW, fa - 0.3, fa + PAR, fb - 0.3, fb + PAR, 1, 0.6);
          b.quad('coping', [u1, -SW - PT - 0.03, fa + PAR + 0.05], [uu, -SW - PT - 0.03, fb + PAR + 0.05], [uu, -SW + 0.03, fb + PAR + 0.05], [u1, -SW + 0.03, fa + PAR + 0.05]);
          b.strip('coping', u1, uu, -SW - PT - 0.03, fa + PAR - 0.02, fa + PAR + 0.05, fb + PAR - 0.02, fb + PAR + 0.05, -1, 1);
          b.strip('coping', u1, uu, -SW + 0.03, fa + PAR - 0.02, fa + PAR + 0.05, fb + PAR - 0.02, fb + PAR + 0.05, 1, 1);
          b.strip('wall', u1, uu, -SW, pc, wallTop(u1), pc, wallTop(uu), 1, 0.6);
          b.strip('wall', u1, uu, -SW, pc, wallTop(u1), pc, wallTop(uu), -1, 0.6);
        }
        if (sg < 0) {                                  // (the outer face, down to the platform)
          b.strip('wall', u1, uu, -SW - PT, low, pTop(u1), low, pTop(uu), -1, 0.6);
          b.strip('wallLow', u1, uu, -SW - PT - 0.01, low, Math.min(low + 1.2, pTop(u1)), low, Math.min(low + 1.2, pTop(uu)), -1, 0.6);
        }
      }
      b.quad('metal', [0, sg * (SW - 0.06), 0.9], [pb, sg * (SW - 0.06), low + 0.9], [pb, sg * (SW - 0.06), low + 0.95], [0, sg * (SW - 0.06), 0.95]);
      b.quad('metal', [pb, sg * (SW - 0.06), low + 0.9], [0, sg * (SW - 0.06), 0.9], [0, sg * (SW - 0.06), 0.95], [pb, sg * (SW - 0.06), low + 0.95]);
      // the balustrade along the hole (the concourse's walls) and the flight's side walls (the platform's)
      b.box('metal', -OPEN, 0, sg * SW - 0.03, sg * SW + 0.03, 0.95, 1.0);
      b.box('glass', -OPEN, 0, sg * SW - 0.01, sg * SW + 0.01, 0.1, 0.95, 'yY');
      this.wall(-OPEN, sg * SW, 0, sg * SW, 0.05);
      this.wall(pb, sg * (SW + (sg < 0 ? PT / 2 : 0)), 0, sg * (SW + (sg < 0 ? PT / 2 : 0)), 0.1 + (sg < 0 ? PT / 2 : 0), this.colPf);
    }
    b.box('metal', -OPEN - 0.03, -OPEN + 0.03, -SW, SW, 0.95, 1.0);
    b.box('glass', -OPEN - 0.01, -OPEN + 0.01, -SW, SW, 0.1, 0.95, 'xX');
    this.wall(-OPEN, -SW, -OPEN, SW, 0.05);
    b.slope('ceil', -OPEN, -0.3, pb, pc, -SW, SW, 0.6);
    b.wallU('concrete', -SW, SW, -OPEN, -0.3, 0, -1, 1);           // (the hole's far edge, the floor's thickness)
    this.lampsAlong(-OPEN - 1, pb, 0, (uu) => ceilAt(uu) - 0.02);
    // on the platform: the flight's top end closed down to the floor (its side: the parapet above), the walker's wall
    b.wallU('wallLow', -SW - PT, -SW, pb, low, pTop(pb), -1, 0.6);   // (the parapet's end at the foot)
    b.wallU('wall', -SW - PT, SW, 0, low, pc, 1, 0.6);
    this.wall(0, -SW - PT, 0, SW, 0.1, this.colPf);
    this.at(this.world);
    s.foot = this.cxy(pb, 0, f);
    s.box = [Math.min(s.x, s.foot[0]), Math.max(s.x, s.foot[0]), s.y - SW, s.y + SW];
  }

  // ---------------------------------------------------------------- the platforms
  platforms() {
    const b = this.b, X0 = PF_X0, X1 = PF_X1, yc = PF_YC, rb = B2 - PF_H;
    const yN0 = yc + 0.3 + TRACK_W, yN1 = yN0 + PF_W, yS0 = yc - 0.3 - TRACK_W, yS1 = yS0 - PF_W;
    const tN = yc + 0.3 + TRACK_W / 2, tS = yc - 0.3 - TRACK_W / 2;
    const boxes = this.pfStairs.map((s) => s.box);
    for (const [y0, y1] of [[yN0, yN1], [yS1, yS0]]) {
      for (const [x0, x1, yy0, yy1] of minus([X0, X1, y0, y1], boxes)) {
        b.flat('floor', [[x0, yy0], [x1, yy0], [x1, yy1], [x0, yy1]], B2, 0.5, true);
        this.wb.floor('w', x0, x1, yy0, yy1, B2);
      }
    }
    b.box('yellow', X0, X1, yN0, yN0 + 0.4, B2, B2 + 0.005, 'Z');
    b.box('yellow', X0, X1, yS0 - 0.4, yS0, B2, B2 + 0.005, 'Z');
    for (const [x0, x1, y0, y1] of minus([X0, X1, yS1, yN1], boxes)) b.flat('ceil', [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], PC, 0.6, false);
    // the back walls, the ends of the platforms; the walker's walls there: the back walls, the edges, the ends
    b.wallV('wall', X0, X1, yN1, B2, PC, -1, 0.6); b.wallV('wallLow', X0, X1, yN1 - 0.01, B2, B2 + 1.2, -1, 0.6);
    b.wallV('wall', X0, X1, yS1, B2, PC, 1, 0.6); b.wallV('wallLow', X0, X1, yS1 + 0.01, B2, B2 + 1.2, 1, 0.6);
    for (const [y0, y1] of [[yN0, yN1], [yS1, yS0]]) {
      b.wallU('wall', y0, y1, X0, B2, PC, 1, 0.6); b.wallU('wall', y0, y1, X1, B2, PC, -1, 0.6);
      this.wallW([X0, y0], [X0, y1], 0.1, this.colPf); this.wallW([X1, y0], [X1, y1], 0.1, this.colPf);
    }
    this.wallW([X0, yN1], [X1, yN1], 0.1, this.colPf); this.wallW([X0, yS1], [X1, yS1], 0.1, this.colPf);
    this.wallW([X0, yN0], [X1, yN0], 0.08, this.colPf); this.wallW([X0, yS0], [X1, yS0], 0.08, this.colPf);
    // the platforms' front faces down to the track, the tracks (a column row between), the tunnels' mouths
    const T0 = X0 - 30, T1 = X1 + 30, th = rb + 4.6;
    b.wallV('concrete', X0, X1, yN0, rb - 0.2, B2, -1, 1);
    b.wallV('concrete', X0, X1, yS0, rb - 0.2, B2, 1, 1);
    b.floor('dark', T0, T1, yS0, yN0, rb - 0.2, 1);
    for (const tc of [tN, tS]) {
      for (let x = T0; x < T1; x += 0.6) b.box('sleeper', x, x + 0.24, tc - 1.25, tc + 1.25, rb - 0.2, rb - 0.06, 'ZyY');
      for (const g of [-0.7175, 0.7175]) b.box('rail', T0, T1, tc + g - 0.035, tc + g + 0.035, rb - 0.06, rb + 0.1, 'ZyY');
    }
    for (let x = X0 + 5; x < X1; x += 5) b.box('wall', x - 0.25, x + 0.25, yc - 0.25, yc + 0.25, rb - 0.2, PC, 'xXyY', 0.6);
    for (const [xe, sg] of [[X0, 1], [X1, -1]]) {
      b.wallU('wall', yS0, yN0, xe, th, PC, sg, 0.6);
      const [xa, xb] = sg > 0 ? [T0, X0] : [X1, T1];
      b.ceil('tunnel', xa, xb, yS0, yN0, th, 1);
      b.wallV('tunnel', xa, xb, yN0, rb - 0.2, th, -1, 1);
      b.wallV('tunnel', xa, xb, yS0, rb - 0.2, th, 1, 1);
      b.wallU('tunnel', yS0, yN0, sg > 0 ? T0 : T1, rb - 0.2, th, sg, 1);
    }
    for (let x = X0 + 4; x < X1; x += 8) { this.lampW(x, yN1 - 1.5, PC - 0.02, 0); this.lampW(x, yS1 + 1.5, PC - 0.02, 0); this.lampW(x + 4, yc, PC - 0.02, 0); }
    // the station's name boards along both back walls (the next stations: the north track runs east, to 이대)
    const name = (l, r) => board(1536, 384, '#f4f4ee', [{ t: '신 촌', size: 150, y: 150 }, { t: 'Sinchon', size: 58, weight: 500, color: '#333', y: 262 },
      { t: `← ${l}`, size: 54, color: '#fff', x: 60, align: 'left', y: 340 }, { t: `${r} →`, size: 54, color: '#fff', x: 1476, align: 'right', y: 340 }],
    { color: GREEN, y: 306, h: 78 });
    const nName = name('홍대입구', '이대'), sName = name('이대', '홍대입구');
    for (let x = X0 + 15; x < X1 - 10; x += 30) {
      if (boxes.some((bx) => x > bx[0] - 3 && x < bx[1] + 3)) continue;
      this.sign(nName, x, yN1 - 0.03, B2 + 2.0, 3.2, 0.8, -Math.PI / 2);
      this.sign(sName, x, yS1 + 0.03, B2 + 2.0, 3.2, 0.8, Math.PI / 2);
    }
    // the way out over each platform, both faces, pointing at its stairs
    for (const s of this.pfStairs) {
      const y = s.side === 'N' ? yN0 + 1.8 : yS0 - 1.8;
      for (const d of [-1, 1]) {
        const x = s.foot[0] - s.dir * 8 * (d > 0 ? 1 : 0) + d * 10;
        this.sign(waySign('나가는 곳 · 매표소', '1 ~ 8번 출구', ''), x, y, PC - 0.4, 4.0, 0.5, d > 0 ? 0 : Math.PI, true);
      }
    }
    this.pf = { yN0, yN1, yS0, yS1, tN, tS, rb };
  }

  // a fluorescent fitting: a 1.2 m tube in a white box under the ceiling at h (world x, y; turned ang)
  lampW(x, y, h, ang) {
    const f = this.f;
    this.at({ x, y, z: 0, c: Math.cos(ang), s: Math.sin(ang) });
    const b = new Builder(this.f);
    b.box('l', -0.6, 0.6, -0.08, 0.08, h - 0.06, h, 'z');
    this.lampGeo.push(b.geometry('l'));
    this.b.box('white', -0.65, 0.65, -0.15, 0.15, h - 0.05, h, 'xXyY');
    this.at(f);
  }
  // along u of the present frame, across it
  lampsAlong(u0, u1, v, hAt) {
    for (let u = u0; u > u1; u -= 3.2) {
      const h = hAt(u);
      if (h === null) continue;
      const [x, y] = this.cxy(u, v);
      this.lampW(x, y, this.f.z + h, Math.atan2(this.f.s, this.f.c) + Math.PI / 2);
    }
  }

  // a sign: a canvas on a board w x h m at (u, v, h) of the present frame, facing yaw (0: towards +u); hung: from the
  // ceiling on two rods; both: its picture on both faces (else its back is a plain board)
  sign(cv, u, v, h, w, hh, yaw, hung = false, both = hung) {
    const t = tex(cv);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 });
    const g = new THREE.PlaneGeometry(w, hh);
    const [x, y, z] = this.b.w(u, v, h);
    const ry0 = Math.atan2(this.f.s, this.f.c) + yaw + Math.PI / 2;
    const mk = (ry) => {
      const m = new THREE.Mesh(g, mat);
      m.position.set(x, y, z);
      m.rotation.set(0, ry0 + ry, 0, 'YXZ');
      m.translateZ(0.005);
      m.updateMatrix(); m.matrixAutoUpdate = false;
      this.scene.add(m);
    };
    mk(0);
    if (hung && !both) {
      const m = new THREE.Mesh(g, this.M.booth);
      m.position.set(x, y, z);
      m.rotation.set(0, ry0 + Math.PI, 0, 'YXZ');
      m.translateZ(0.005);
      m.updateMatrix(); m.matrixAutoUpdate = false;
      this.scene.add(m);
    }
    if (hung) {
      if (both) mk(Math.PI);
      for (const d of [-w / 3, w / 3]) {
        const cu = u - Math.sin(yaw) * d, cvv = v + Math.cos(yaw) * d;
        this.b.box('metal', cu - 0.02, cu + 0.02, cvv - 0.02, cvv + 0.02, h + hh / 2, h + hh / 2 + 0.6, 'xXyY');
      }
    }
  }

  // ---- the gates' arms: one each, turned down while its gate lets the walker through
  makeGateArms() {
    const g = new THREE.BoxGeometry(0.5, 0.04, 0.04).translate(0.25, 0, 0);
    for (const gt of this.gates) {
      const m = new THREE.Mesh(g, this.M.metal);
      m.position.set(gt.xa, HALL + 0.88, -gt.y);
      this.scene.add(m);
      gt.mesh = m;
    }
  }

  // ---- the trains: ten stainless cars with the line's green band; one on each track, coming in, stopping, leaving
  makeTrains() {
    const side = canvas(this.o.mobile ? 512 : 1024, 128, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#c9ccce'); g.addColorStop(0.5, '#e2e4e5'); g.addColorStop(1, '#a9adb0');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let i = 0; i < w; i += 6) { x.fillStyle = 'rgba(0,0,0,0.05)'; x.fillRect(i, 0, 2, h); }    // the corrugation
      x.fillStyle = GREEN; x.fillRect(0, h * 0.66, w, h * 0.09);                                   // the green band
      const doors = 4, dw = w / doors;
      for (let k = 0; k < doors; k++) {
        const c = dw * (k + 0.5);
        x.fillStyle = '#9ea2a5'; x.fillRect(c - w * 0.028, h * 0.08, w * 0.056, h * 0.86);          // a door pair
        x.fillStyle = '#20262a'; x.fillRect(c - w * 0.022, h * 0.18, w * 0.017, h * 0.3); x.fillRect(c + w * 0.005, h * 0.18, w * 0.017, h * 0.3);
        x.fillStyle = '#20262a'; x.fillRect(c + w * 0.045, h * 0.17, dw - w * 0.09, h * 0.36);      // windows
      }
    });
    const sideMat = new THREE.MeshStandardMaterial({ map: tex(side), roughness: 0.35, metalness: 0.55 });
    const endMat = new THREE.MeshStandardMaterial({ color: 0xbfc3c6, roughness: 0.4, metalness: 0.5 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x8d9194, roughness: 0.5, metalness: 0.4 });
    const { tN, tS, rb } = this.pf, xm = (PF_X0 + PF_X1) / 2;
    const mk = (tc, dir) => {
      const b = new Builder(this.world);
      const half = CARS * CAR / 2, Wd = 1.56, h0 = rb + 0.15, h1 = rb + 3.7;
      for (let k = 0; k < CARS; k++) {
        const x0 = xm - half + k * CAR + 0.25, x1 = x0 + CAR - 0.5;
        b.box('s', x0, x1, tc - Wd, tc + Wd, h0, h1, 'yY');
        b.box('r', x0, x1, tc - Wd, tc + Wd, h1, h1 + 0.15, 'Z');
        b.box('e', x0, x1, tc - Wd, tc + Wd, h0, h1, 'xX');
        b.box('e', x1, x1 + 0.5, tc - 0.6, tc + 0.6, h0 + 0.5, h1 - 0.4, 'yY');      // (the gangway)
      }
      // the side picture once along each car
      const sg = b.geometry('s'), uv = sg.attributes.uv;
      for (let q = 0; q < uv.count; q += 4) { uv.setXY(q, 0, 0); uv.setXY(q + 1, 1, 0); uv.setXY(q + 2, 1, 1); uv.setXY(q + 3, 0, 1); }
      const grp = new THREE.Group();
      grp.add(new THREE.Mesh(sg, sideMat), new THREE.Mesh(b.geometry('r'), roofMat), new THREE.Mesh(b.geometry('e'), endMat));
      this.scene.add(grp);
      return { grp, ax: new THREE.Vector3(1, 0, 0), dir, pos: -dir * 1e4, state: 'away', t: 0 };
    };
    // the north track eastwards (외선, to 이대), the south one westwards (내선, to 홍대입구)
    this.trains.push(mk(tN, 1), mk(tS, -1));
    this.trains[0].t = 18; this.trains[1].t = 58;
    this.trainLen = CARS * CAR;
  }

  updateTrains(dt) {
    const L = this.trainLen, P = (PF_X1 - PF_X0) / 2, OUT = P + L + 40, CYCLE = 85, IN = 14, STOP = 22, GO = 16;
    for (const tr of this.trains) {
      tr.t = (tr.t + dt) % CYCLE;
      const t = tr.t;
      let s;                                                    // the train's middle along x, in its own direction
      if (t < IN) { const f = t / IN; s = -OUT * (1 - f) * (1 - f); }                 // coming in, braking to a stop
      else if (t < IN + STOP) s = 0;
      else if (t < IN + STOP + GO) { const f = (t - IN - STOP) / GO; s = OUT * f * f; }
      else s = OUT * 2;                                          // (gone: out of the station)
      tr.speed = Math.abs(s - (tr.s ?? s)) / Math.max(dt, 1e-3);
      tr.s = s;
      tr.grp.position.copy(tr.ax).multiplyScalar(tr.dir * s);
      tr.grp.visible = Math.abs(s) < OUT * 1.5;
    }
  }

  // ---------------------------------------------------------------- each frame
  // which walls the walker meets (by its height and where it is), the ways out at the top of every stairs, the gates
  update(dt, player) {
    this.t += dt;
    this.updateTrains(dt);
    const x = player.pos.x, y = -player.pos.z, z = player.pos.y, E = this.E;
    const lu = (S) => { const dx = x - S.f.x, dy = y - S.f.y; return [dx * S.f.c + dy * S.f.s, -dx * S.f.s + dy * S.f.c, z - S.f.z]; };
    const [u, v, h] = lu(E);
    const nearTop = Math.abs(u) < E.Lh + 8 && Math.abs(v) < E.W / 2 + 8;
    player.col = h > -1.2 && nearTop ? this.colTop : z < HALL - 1.2 ? this.colPf : this.col;
    if (h < -1.5) this.armed = true;
    if (this.armed && h > -0.3 && u > E.Lh + 0.2) { this.armed = false; this.onLeave?.(E.no); return; }
    for (const S of this.S) {                          // (up any other stairs: out near its top, before the walk round it shows)
      if (S === E) continue;
      const [su, sv, sh] = lu(S);
      if (Math.abs(sv) < S.hw + 0.4 && su > S.ub && su < S.Lh + 1 && sh > -2.0) { this.onLeave?.(S.no); return; }
    }
    this.updateGates(dt, x, y, z);
    this.sky?.position.copy(this.o.camera.position);
    for (const p of this.people) p.a.mixer.update(dt);
    this.rumble(dt);
  }

  // A gate lets the walker through from the free side with a ticket (taken in: 'in'), from the paid side always (the
  // ticket kept by the gate at the way out); without one it stays shut and says so
  updateGates(dt, x, y, z) {
    const onHall = Math.abs(z - HALL) < 0.6;
    for (const g of this.gates) {
      const rel = (y - g.y) * g.side, near = onHall && Math.abs(x - g.x) < 0.55 && Math.abs(rel) < 0.95;
      if (near && !g.open) {
        if (rel > 0) { g.open = true; if (this.ticket === 'in') { this.ticket = 'none'; this.say?.('승차권을 넣고 나왔어요'); } }
        else if (this.ticket === 'have') { g.open = true; this.ticket = 'in'; this.say?.('승차권을 넣었어요 · 지나가세요'); }
        else if (this.ticket === 'in') g.open = true;
        else if (this.t - (this.shutSaid ?? -9) > 4) { this.shutSaid = this.t; this.say?.(`승차권이 있어야 지나갈 수 있어요 · 자동발매기나 매표소에서 사세요`, 3200); }
        if (g.open) g.t = 0;
      }
      if (g.open) {
        g.t += dt;
        if (!near && g.t > 0.8 && (Math.abs(rel) > 1.1 || Math.abs(x - g.x) > 1.0)) g.open = false;
      }
      g.o.off = g.open;
      const want = g.open ? -1.35 : 0;
      g.mesh.rotation.z += (want - g.mesh.rotation.z) * Math.min(1, dt * 10);
    }
  }

  // the machine or booth window within reach (on the concourse's free side), or null
  machineNear(player) {
    const x = player.pos.x, y = -player.pos.z;
    if (Math.abs(player.pos.y - HALL) > 0.6) return null;
    let best = null, bd = 1.3;
    for (const m of this.machines) { const d = Math.hypot(x - m.x, y - m.y); if (d < bd) { bd = d; best = m; } }
    return best;
  }
  // the place's name at (x, y campus, z 해발: the walker's feet), for a note put there (src/memos.js)
  placeAt(x, y, z) {
    if (z < HALL - 1.2) return z < B2 + 1.2 ? `신촌역 승강장 (${y > PF_YC ? '이대 · 시청' : '홍대입구 · 합정'} 방면)` : '신촌역 승강장 계단';
    if (Math.abs(z - HALL) < 0.6 && x > HX0 && x < HX1 && y > HY0 && y < HY1) return '신촌역 대합실';
    let best = null, bd = Infinity;
    for (const S of this.S) { const d = Math.hypot(x - S.f.x, y - S.f.y); if (d < bd) { bd = d; best = S; } }
    return best ? `신촌역 ${best.no}번 출구 쪽` : '신촌역';
  }
  // on the paid side of the gates (the platforms, their stairs, the concourse past the gates)
  paidAt(x, y, z) {
    if (z < HALL - 1.2) return true;
    return Math.abs(z - HALL) < 0.6 && x > PAID_X[0] && x < PAID_X[1] && (y > GATE_N || y < GATE_S);
  }
  // the prompt for the walker where it stands (main.js frame), and what its key does (main.js openNearby)
  prompt(player, mobile) {
    const m = this.machineNear(player);
    return m ? `${m.what} · ${mobile ? '눌러서 ' : ''}승차권 사기` : null;
  }
  action(player) {
    const m = this.machineNear(player);
    if (!m) return false;
    if (this.ticket === 'have') this.say?.('승차권이 이미 있어요 · 개찰구로 가세요');
    else if (this.ticket === 'in') this.say?.('승차권은 개찰구 안에 있어요');
    else { this.ticket = 'have'; this.say?.(`1구간 보통권 한 장을 샀어요 (${this.fare}원)`, 3000); }
    return true;
  }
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

  // people waiting on both platforms (the game's students in crowd colours), standing about facing the track; a few
  // per frame (a model takes some milliseconds)
  async populate() {
    const { cast } = this.o;
    if (!cast) return;
    const r = rnd(97 + this.no), { yN0, yN1, yS0, yS1 } = this.pf, n = this.o.mobile ? 6 : 12;
    for (let k = 0; k < n; k++) {
      const north = k % 2 === 0;
      const id = STUDENTS[(k * 5 + this.no) % STUDENTS.length];
      const x = PF_X0 + 20 + r() * (PF_X1 - PF_X0 - 40);
      const y = north ? yN0 + 1.0 + r() * (yN1 - yN0 - 2.0) : yS0 - 1.0 - r() * (yS0 - yS1 - 2.0);
      if (this.pfStairs.some((s) => x > s.box[0] - 3 && x < s.box[1] + 1 && y > s.box[2] - 1 && y < s.box[3] + 1)) continue;
      const a = cast.make(id, null, crowdLook(id, 300 + k + this.no * 20));
      a.holder.position.set(x, B2, -y);
      a.holder.rotation.y = (north ? 0 : Math.PI) + (r() - 0.5) * 1.2;      // (facing the track)
      play(a, 'idle', { fade: 0 });
      a.mixer.update(r() * 3);
      this.scene.add(a.holder);
      this.colPf.addCircle(x, y, 0.3);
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
    const deep = Math.min(1, Math.max(0, (HALL + 1 - this.o.camera.position.y) / 7));
    for (const tr of this.trains) if (tr.grp.visible) v += Math.min(1, (tr.speed ?? 0) / 18) * (0.3 + 0.7 * deep);
    this.rg.gain.setTargetAtTime(Math.min(0.9, v * 0.7), ctx.currentTime, 0.3);
  }

  // ---------------------------------------------------------------- the street's view up the stairwells
  // the streets round the entrance walked down drawn once into a cube (the walker's eyes at the top of the stairs),
  // the sky of the station's scene: the walk round the hole is drawn here, beyond it the picture
  backdrop(mainScene) {
    const { renderer } = this.o, size = this.o.mobile ? 256 : 512;
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    const cam = new THREE.CubeCamera(0.5, 3000, rt);
    this.at(this.E.f);
    cam.position.set(...this.b.w(this.E.Lh + 0.9, 0, 1.6));
    this.at(this.world);
    const tm = renderer.toneMapping, me = this.o.player?.actor.holder, shown = me?.visible;
    renderer.toneMapping = THREE.NoToneMapping;                 // (the scene's own linear light: tone-mapped once, by post)
    if (me) me.visible = false;                                 // (not the walker itself, standing there)
    cam.update(renderer, mainScene);
    if (me) me.visible = shown;
    renderer.toneMapping = tm;
    // (a sphere round the eye drawn as a surface: the HQ path's N8AO leaves scene.background out and treats whatever
    // stays on the far plane as nothing, black; 450 m out: past the platforms' far ends from anywhere inside)
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCube: { value: rt.texture } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // (clamped: the sun's disc is past a half float's range, and one Inf in TAA's history stays black for good)
      fragmentShader: 'uniform samplerCube uCube; varying vec3 vDir; void main(){ vec3 c = textureCube(uCube, normalize(vDir)).rgb;'
        + ' c = any(isnan(c)) ? vec3(0.0) : clamp(c, 0.0, 40.0); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
      side: THREE.BackSide, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat);
    this.sky.scale.setScalar(450);
    this.sky.renderOrder = 10;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    this.rt = rt;
  }

  // ---------------------------------------------------------------- the walker in and out
  stairs(no) { return this.S.find((s) => s.no === no) ?? this.E; }
  // where the walker stands at the top (outside the open end, facing in) and where it is set back on the street
  topSpot() { const [x, y] = this.cxy(this.E.Lh + 0.9, 0, this.E.f); return { x, y }; }
  streetSpot(no = this.no) { const S = this.stairs(no), [x, y] = this.cxy(S.Lh + 1.6, 0, S.f); return { x, y }; }
  goalAt(u, v) { const [x, y] = this.cxy(u, v, this.E.f); return { x, z: -y, r: 0.4 }; }
  // the walker's yaw (player.teleport) to face along -u (down the flight) or +u (out) of the stairs no
  yawAlong(dirU, no = this.no) { const { c, s } = this.stairs(no).f; return Math.atan2(dirU * c, -dirU * s) - Math.PI; }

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

export { B2, HALL };
