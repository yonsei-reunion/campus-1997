// Where the campus's people and cars go, worked out from campus.json (tools/build_campus.py): the crowd's walks kept off
// the parked cars, who sits on the benches, the queue at the phone booths, the cars' loops with a stall spliced in.
// Plain numbers, before any of it stands in the scene (src/streetlife.js puts it there): no three.js, `npm test` reads it
// (web/test/ways.test.js). The draws here are seeded, and their order is the campus's look: a draw more or less, or one
// moved, and everybody on the benches changes.
import { closestOnSegment, polylineLength } from './plane.js';
import { mulberry32 } from './prng.js';
import { smoothstep } from './num.js';

// The crowd keeps off the parked cars and scooters and off 성산로. A walk of today's map crosses a car park of 1997 here and
// there (the parked cars are the 1997 scans': tools/cars97.py), and 백양로's own line starts 9 m out on 성산로's
// carriageway: the people walked through thirteen parked cars, and the street's cars drove through them at the
// gate. Each walk is cut to its longest stretch that keeps WALK_CLEAR off every parked car's body and off the
// carriageway (clearWalk). A footway left shorter than the 45 m a walk has to be (one that ran along a row of
// cars parked by the drive at 과학관's south-east corner) gives its place in the list to the next long footway: its place, so
// that the people of the other walks stay on theirs.
const WALK_CLEAR = 0.75;          // (people keep up to 0.4 m to a side of their line, and are half a metre wide)

// (x, y) => is that within WALK_CLEAR of a parked car or scooter, or on 성산로. bodies: carmesh.js CAR_BODY ([length, width])
export function offWalks(campus, bodies) {
  const CELL = 8, grid = new Map(), key = (i, j) => (i + 512) * 1024 + j + 512;
  // (each a box [length, width, x, y, heading]: the parked cars' bodies, and the scooters parked before 제1공학관)
  const put = (bl, bw, x, y, ang) => {
    const k = key(Math.floor(x / CELL), Math.floor(y / CELL));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push([bl, bw, x, y, ang]);
  };
  for (const [k, x, y, ang] of campus.cars || []) put(...(bodies[k] ?? bodies.sedan), x, y, ang);
  for (const [k, x, y, rot] of campus.props) if (k === 'motorbike') put(1.76, 0.5, x, y, rot);
  const road = campus.town?.road, rp = road?.pts ?? [], far = (road?.half ?? 0) + 1.0;
  const ry1 = Math.max(-Infinity, ...rp.map((q) => q[1])) + far;       // (성산로 lies south of everything walked here)
  return (x, y) => {
    const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
    for (let a = i - 1; a <= i + 1; a++) {
      for (let b = j - 1; b <= j + 1; b++) {
        for (const [bl, bw, cx, cy, ang] of grid.get(key(a, b)) ?? []) {
          const dx = x - cx, dy = y - cy, co = Math.cos(ang), si = Math.sin(ang);
          if (Math.hypot(Math.max(0, Math.abs(dx * co + dy * si) - bl / 2), Math.max(0, Math.abs(-dx * si + dy * co) - bw / 2)) < WALK_CLEAR) return true;
        }
      }
    }
    if (y < ry1) for (let q = 1; q < rp.length; q++) if (closestOnSegment(x, y, rp[q - 1][0], rp[q - 1][1], rp[q][0], rp[q][1])[2] < far) return true;
    return false;
  };
}

// (x, y) => is that within r of a line of points (is the walker on 백양로: main.js)
export const nearLine = (pts, r) => (x, y) => {
  let best = 1e9;
  for (let i = 1; i < pts.length; i++) best = Math.min(best, closestOnSegment(x, y, ...pts[i - 1], ...pts[i])[2]);
  return best < r;
};

// the longest stretch of a walk (points) that keeps clear: itself when all of it does, [] when none
export function clearWalk(pts, off) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1], n = Math.max(1, Math.ceil(len / 0.25));
  const at = (s) => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
  };
  let s0 = 0, s1 = -1, from = null, cut = false;
  for (let k = 0; k <= n; k++) {
    const s = len * k / n;
    if (off(...at(s))) { cut = true; from = null; continue; }
    from ??= s;
    if (s - from > s1 - s0) { s0 = from; s1 = s; }
  }
  if (!cut) return pts;                       // (as it was: most of them)
  if (s1 <= s0) return [];
  return [at(s0), ...pts.filter((_, i) => cum[i] > s0 + 0.01 && cum[i] < s1 - 0.01), at(s1)];
}

// the crowd's walks: sides (백양로's sidewalks, points) and the longer footways, `most` of them together
export function crowdWalks(campus, sides, off, most = 26) {
  const walks = sides.map((pts) => clearWalk(pts, off));
  const long = (pts) => pts.length > 1 && polylineLength(pts) > 45;
  const ways = campus.paths.filter((p) => p.kind === 'footway' && long(p.pts) && Math.abs(p.pts[0][0]) < 260 && p.pts[0][1] > -380 && p.pts[0][1] < 420);
  const first = most - walks.length, spare = ways.slice(first);
  for (const p of ways.slice(0, first)) {
    let pts = clearWalk(p.pts, off);
    while (!long(pts) && spare.length) pts = clearWalk(spare.shift().pts, off);
    if (long(pts)) walks.push(pts);
  }
  return walks;
}

// people on the benches (about half of them taken, one to three to a bench; a third of that on phones): a list of
// { x, y, h, heading, id? } to each bench taken. duo: the two (ids) who sit before 백주년기념관
export function benchSeats(props, groundAt, { few = false, duo = [] } = {}) {
  const seats = [];
  const rnd = mulberry32(41);
  const SLOTS = [[], [[0], [-0.45], [0.45]], [[-0.42, 0.42], [-0.55, 0.02], [-0.02, 0.55]], [[-0.6, 0, 0.6]]];
  // no more than SIT_NEAR people sitting within SIT_R m of each other (a row of full benches looked staged: 상뜰
  // before 상대신관 had eight on four benches side by side). The draws stay, so no other bench changes.
  const SIT_NEAR = 2, SIT_R = 25, sat = [];
  for (const [kind, x, y, rot] of props) {
    if (kind !== 'bench') continue;
    const r = rnd(), pick = rnd(), jit = rnd();
    let n = few ? (r < 0.82 ? 0 : r < 0.94 ? 1 : 2) : r < 0.48 ? 0 : r < 0.72 ? 1 : r < 0.92 ? 2 : 3;
    const near = sat.reduce((s, [sx, sy, k]) => s + (Math.hypot(sx - x, sy - y) < SIT_R ? k : 0), 0);
    if (near) n = Math.max(0, Math.min(n, SIT_NEAR - near));      // (a bench alone keeps its three)
    if (!n) continue;
    sat.push([x, y, n]);
    // the bench faces (cos rot, sin rot), its length runs along (-sin rot, cos rot); the seat's top is 0.43 m up
    const slots = SLOTS[n][Math.floor(pick * SLOTS[n].length)], h = groundAt(x, y) + 0.43;
    const fx = Math.cos(rot), fy = Math.sin(rot);
    seats.push(slots.map((t, k) => ({ x: x - fy * t + fx * 0.03, y: y + fx * t + fy * 0.03, h,
      heading: Math.atan2(fx, -fy) + (((jit * 7 + k * 0.37) % 1) - 0.5) * 0.22,
      ...(Math.hypot(x + 39.94, y + 182.8) < 1 && slots.length === 2 ? { id: duo[k] } : {}) })));
  }
  return seats;
}

// the queue at 학생회관's phone booths: one on the phone in two of the three, two more waiting behind the middle one. standAt: the
// floor in a booth
export function phoneLines(props, groundAt, standAt, { few = false } = {}) {
  const lines = [];
  // (the bank by 학생회관: the first booths in the list; a booth elsewhere is left free, so nobody here changes)
  const phones = props.filter((pr) => pr[0] === 'payphone');
  const booths = phones.filter((pr) => Math.hypot(pr[1] - phones[0][1], pr[2] - phones[0][2]) < 4);
  booths.forEach(([, x, y, rot], i) => {
    if (booths.length > 1 && i === booths.length - 1) return;        // (one booth free)
    const fx = Math.cos(rot), fy = Math.sin(rot), heading = Math.atan2(-fx, fy);
    const at = (d, side = 0) => { const px = x + fx * d - fy * side, py = y + fy * d + fx * side; return { x: px, y: py, h: groundAt(px, py), heading }; };
    const on = { ...at(0), h: standAt(x, y), phone: true };                         // (the one in the booth: in its middle, pager.js STAND)
    lines.push(i === Math.floor((booths.length - 1) / 2) && !few ? [on, at(1.2, 0.1), at(2.05, -0.12)] : [on]);
  });
  return lines;
}

// how far along (0 .. 1) a lane is bent out round the guard booth's island on the centre line, at s down 백양로
export function roundBooth(booth, s) {
  if (!booth) return 0;
  const a = booth.s - booth.island[3] - 1.2, b = booth.s - booth.island[2] + 1.0;         // the island, nose to tail (+ margin)
  return smoothstep(s < a ? 1 - (a - s) / 12 : s > b ? 1 - (s - b) / 12 : 1);
}

// The cars' ways (campus.json traffic TR: its comment in streetlife.js). north · south: 백양로's two lanes from the gate up, a
// point every 3 m → { loops: the loops whole, lanes: one for every stall, single: how many of the lanes come first that take
// one car each }; each { pts, lim: the speed limit at each point (m/s) }, a lane also turn: [the stall's turn-off, the
// stall, where the way out backwards ends] (indices of pts) and shared (the way out ends where the way in began)
export function carLoops(TR, north, south) {
  const n = Math.ceil((TR.s_out - 0.5) / 3), vLot = TR.v_lot ?? 2.8, loops = [], lanes = [];
  const head = north.slice(0, n), tail = south.slice(0, n).reverse(), free = Array(n).fill(Infinity);
  let single = 0;
  for (const L of TR.loops.slice().reverse()) {                              // (west first: one car to each of its stalls)
    if (L.name === 'west') single = L.stalls.length;
    loops.push({ pts: [...head, ...L.pts, ...tail], lim: [...free, ...L.v, ...free] });
    for (const st of L.stalls) {
      const k = st.a.length + st.b.length - 2, k0 = n + st.i, k1 = k0 + st.a.length - 1;
      lanes.push({
        pts: [...head, ...L.pts.slice(0, st.i + 1), ...st.a.slice(1), ...st.b.slice(1), ...L.pts.slice(st.j + 1), ...tail],
        lim: [...free, ...L.v.slice(0, st.i + 1), ...Array(k).fill(vLot), ...L.v.slice(st.j + 1), ...free],
        turn: [k0, k1, k1 + st.b.length - 1],
        shared: st.i === st.j,
      });
    }
  }
  return { loops, lanes, single };
}
