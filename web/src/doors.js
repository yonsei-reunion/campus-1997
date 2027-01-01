// 실내로 들어가는 문과, 쪽지가 어느 실내의 것인지. 자리는 campus.json 의 외곽선 · 집 상자에서 읽고, 적어 둔 값의 근거는 문마다
// 있다. three 를 읽지 않는다(npm test: test/doors.test.js). 들어가고 나오는 일은 src/indoors.js.
//
// 문 하나: { kind, x, y, z(묻는 자리와 그 높이), ask, name, mx, my(문 가운데), front: { a, t, n, len }, hw(문 반폭), … }
//   kind 는 INDOOR_KINDS 의 것. front 의 t 는 앞면을 따라, n 은 바깥으로.
// 실내를 하나 더하려면: INDOOR_KINDS 에 한 줄, 문을 읽는 함수와 쪽지 구역(Doors.in…), src/indoors.js 의 BUILD 에 한 줄,
//   play.html 의 단추 둘(#in-<kind>, #in-<kind>-start), src/games.js 의 INDOOR_LIST.
import { UNION_GATES, unionPart } from './studenthall-gates.js';

// zone: 쪽지의 구역(src/memos.js. 0 은 거리, 2 는 신촌역의 계단: 안팎에서 다 보임), wait: 검은 화면의 글
export const INDOOR_KINDS = {
  subway: { zone: 1, wait: '역 안을 준비하는 중…' },
  library: { zone: 3, wait: '도서관 안을 준비하는 중…' },
  auditorium: { zone: 4, wait: '대강당 안을 준비하는 중…' },
  bookshop: { zone: 5, wait: '서점 안을 준비하는 중…' },
  poolhall: { zone: 6, wait: '당구장 안을 준비하는 중…' },
  recordshop: { zone: 7, wait: '레코드 가게 안을 준비하는 중…' },
  union: { zone: 8, wait: '학생회관 안을 준비하는 중…' },
};

// 2호선 신촌역: the open end of each stairwell at the junction (campus.json town.entrances)
const subwayDoors = (campus) => (campus.town?.entrances ?? []).map((e) => {
  const u = e[3] / 2 + 0.9;
  return { kind: 'subway', e, x: e[0] + u * Math.cos(e[2]), y: e[1] + u * Math.sin(e[2]), z: e[6], ask: '신촌역 안으로 들어가시겠습니까?', name: '신촌역' };
});
// 중앙도서관's main door: the middle bay of the 백양로 front (blender/landmarks/central.py library), its glass 2.7 m in from
// the piers' face. The hall's wall to the walker is the piers' face (the footprint), so the walker is asked on the
// terrace before the door's bay. The front: the footprint's side facing east
function libraryDoor(campus) {
  const b = campus.buildings.find((q) => q.style === 'lm:library');
  if (!b) return null;
  const P = b.footprint;
  let best = null;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], c = P[(i + 1) % P.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const t = [(c[0] - a[0]) / len, (c[1] - a[1]) / len], n = [t[1], -t[0]];      // (n: outward, the footprint counter-clockwise)
    if (!best || n[0] > best.n[0]) best = { a, t, n, len };
  }
  const mx = best.a[0] + best.t[0] * best.len / 2, my = best.a[1] + best.t[1] * best.len / 2;
  return { kind: 'library', front: best, mx, my, x: mx + best.n[0] * 0.6, y: my + best.n[1] * 0.6, z: b.top_ground, hw: 2.4,
    foot: P, ask: '중앙도서관 안으로 들어가시겠습니까?', name: '중앙도서관' };
}
// 대강당's doors: the three middle bays of the 백양로 front (blender/landmarks/aud_cent.py auditorium: the gable's plane is the
// footprint's first side, south to north here; the porch ten risers over the forecourt, the flight as wide as the
// three door bays). The hall's wall to the walker is the footprint, so the walker is asked on the porch before the
// door bays. z: the porch (measured on the walked faces: the forecourt's 38.89 m + 3.5 m; campus.json has no field
// of it)
function auditoriumDoor(campus) {
  const b = campus.buildings.find((q) => q.style === 'lm:auditorium');
  if (!b) return null;
  const a = b.footprint[1], e = b.footprint[0], len = Math.hypot(e[0] - a[0], e[1] - a[1]);
  const t = [(e[0] - a[0]) / len, (e[1] - a[1]) / len], n = [-t[1], t[0]];      // (n: outward, towards 백양로)
  const mx = (a[0] + e[0]) / 2, my = (a[1] + e[1]) / 2;
  // (the hall's depth behind the front: the footprint's farthest corner, as blender/landmarks/aud_cent.py's D)
  const depth = Math.max(...b.footprint.map((p) => -((p[0] - mx) * n[0] + (p[1] - my) * n[1])));
  return { kind: 'auditorium', front: { a, t, n, len }, mx, my, x: mx + n[0] * 0.7, y: my + n[1] * 0.7, z: 42.39, hw: 5.1, depth,
    ask: '대강당 안으로 들어가시겠습니까?', name: '대강당' };
}
// 오늘의 책 (연세로13길, the ground floor's west bay of 「한성」: tools/yro97.py LANE13 한성, blender/lane13.py 'onul'):
// its glass door at the east end of the shop's opening, 3.62 - 4.42 m along the front from the house's east end. The
// front's two ends as LANE13 has them (campus.json carries the house only as a box); z: the alley before the door
function bookshopDoor(campus, heightAt) {
  if (!campus.town?.lane13) return null;
  const a = [-134.1, -523.3], e = [-142.4, -523.75], len = Math.hypot(e[0] - a[0], e[1] - a[1]);
  const t = [(e[0] - a[0]) / len, (e[1] - a[1]) / len], n = [t[1], -t[0]];      // (n: outward, over the alley)
  const mx = a[0] + t[0] * 4.02, my = a[1] + t[1] * 4.02;
  return { kind: 'bookshop', front: { a, t, n, len }, mx, my, x: mx + n[0] * 0.7, y: my + n[1] * 0.7, z: heightAt(mx + n[0] * 0.4, my + n[1] * 0.4), hw: 0.6,
    ask: '오늘의 책 안으로 들어가시겠습니까?', name: '오늘의 책' };
}
// 독수리당구장 (연세로11길 남쪽 모퉁이 집의 2층, src/poolhall.js): its street door at the south end of the house's front
// on 연세로, a straight stair up the party wall. The house: campus.json town.blocks (tools/yro97.py, y -562.4 ~ -574.5,
// four storeys); its front the block's side at u = -L/2. frame: the interior's (u inwards from the front, v along it
// southwards from the north corner); z: the walk before the door
function poolhallDoor(campus, heightAt) {
  const b = campus.town?.blocks?.find((q) => Math.abs(q[0] + 113.4) < 0.8 && Math.abs(q[1] + 568.45) < 0.8 && q[6] === 4);
  if (!b) return null;
  const [cx, cy, L, W, ang] = b, c = Math.cos(ang), s = Math.sin(ang);
  const P = (u, v) => [cx + u * c - v * s, cy + u * s + v * c];
  const a = P(-L / 2, -W / 2), t = [-s, c], n = [-c, -s];          // (t: along the front, southwards; n: outward, over 연세로)
  const dv = W - 0.8, mx = a[0] + t[0] * dv, my = a[1] + t[1] * dv;     // (the door: the stair hall's middle, 0.8 m from the south end)
  return { kind: 'poolhall', frame: { x: a[0], y: a[1], c, s }, L, W, front: { a, t, n, len: W }, mx, my, x: mx + n[0] * 0.7, y: my + n[1] * 0.7,
    z: heightAt(mx + n[0] * 0.5, my + n[1] * 0.5), hw: 0.55, ask: '독수리당구장(2층) 안으로 들어가시겠습니까?', name: '독수리당구장' };
}
// 태림레코드 (신촌 거리 동쪽 줄, 연세로4길 북쪽 모퉁이의 5층 집 1층, src/recordshop.js): its glass double door in
// the middle of the front's three bays (blender/taerim97.py: the stair up in the north one). The house:
// campus.json town.blocks (tools/yro97.py, y -761.1 ~ -770.6, five storeys, the sign 태림레코드); its front the
// block's side at u = -L/2, 2.6 m behind the row's (yro97.SETBACK). z: the walk before the door
function recordshopDoor(campus, heightAt) {
  const b = campus.town?.blocks?.find((q) => Math.abs(q[0] + 74.6) < 1.5 && Math.abs(q[1] + 765.89) < 0.8 && q[6] === 5);
  if (!b) return null;
  const [cx, cy, L, W, ang] = b, c = Math.cos(ang), s = Math.sin(ang);
  const P = (u, v) => [cx + u * c - v * s, cy + u * s + v * c];
  const a = P(-L / 2, -W / 2), t = [-s, c], n = [-c, -s];          // (a: the south corner; t: along the front, northwards; n: outward, over 연세로)
  const dv = W / 2, mx = a[0] + t[0] * dv, my = a[1] + t[1] * dv;     // (the door: recordshop.js D0 - D1)
  return { kind: 'recordshop', W, front: { a, t, n, len: W }, mx, my, x: mx + n[0] * 0.7, y: my + n[1] * 0.7,
    z: heightAt(mx + n[0] * 0.5, my + n[1] * 0.5), hw: 0.8, ask: '태림레코드 안으로 들어가시겠습니까?', name: '태림레코드' };
}
// 학생회관's doors: the glass behind the arcade at the head of the flight up to the deck (tools/union97.py: the 1997
// scans' flight and the main block's west face; blender/landmarks/central.py union). The hall's wall to the walker is the
// screen's face, so the walker is asked on the deck before it. frame: the interior's (u from the block's north end
// southwards, v inwards); z: the deck's floor
function unionDoor(campus) {
  const b = campus.buildings.find((q) => q.style === 'lm:union'), U = b?.union97;
  if (!U?.main || !U.stair) return null;
  const [sw, nw] = U.main, len = Math.hypot(nw[0] - sw[0], nw[1] - sw[1]), t = [(sw[0] - nw[0]) / len, (sw[1] - nw[1]) / len], n = [t[1], -t[0]];      // (t: southwards; n: outward, towards 백양로)
  const { a, b: e } = U.stair, u = ((a[0] + e[0]) / 2 - nw[0]) * t[0] + ((a[1] + e[1]) / 2 - nw[1]) * t[1];
  const mx = nw[0] + t[0] * u, my = nw[1] + t[1] * u;
  return { kind: 'union', frame: { x: nw[0], y: nw[1], c: t[0], s: t[1] }, u, front: { a: nw, t, n, len }, mx, my, x: mx + n[0] * 0.7, y: my + n[1] * 0.7,
    z: b.base + 0.3, hw: 2.2, ask: '학생회관 안으로 들어가시겠습니까?', name: '학생회관' };
}
// 학생회관's five doors (studenthall-gates.js, 고증 3.3.3): the one above, the two at the deck's ends (고를샘 in the annex's upper
// floor, 맛나샘 1층 in 남쪽 낮은 동's) and two from the forecourt (슬기샘 · 알뜰샘 in the annex's west face, the bank in from
// its lobby; 맛나샘 in 남쪽 낮은 동's). Each draws its own part of the hall; all are of the kind 'union'. z: where the walker stands before it
function unionDoors(main, heightAt) {
  if (!main) return [];
  const doors = UNION_GATES.map((g) => {
    const { frame: f, front, z: deck, u: du } = main, at = g.at ?? [du, 0];
    const dir = (a, e) => [a * f.c - e * f.s, a * f.s + e * f.c], n = dir(...g.n), t = [n[1], -n[0]];
    const mx = f.x + at[0] * f.c - at[1] * f.s, my = f.y + at[0] * f.s + at[1] * f.c, x = mx + n[0] * 0.7, y = my + n[1] * 0.7;
    return Object.assign(g.gate === 'main' ? main : { kind: 'union', frame: f, mx, my, x, y, front: { ...front, t, n }, z: g.low ? heightAt(x, y) : deck, hw: g.hw, ask: g.ask, name: g.name },
      { gate: g.gate, part: g.part, deck, du });
  });
  for (const m of doors) m.all = doors;
  return doors;
}

// a note inside 신촌역 (memos.js zone): under the junction (its stairs, halls and platforms: ST_BOX) and below the
// street's walk; seen from both sides on the stairs, from inside only once 2 m below the street
const ST_BOX = [-210, 15, -1005, -920];
// which way a note's paper faces (east, north): towards the walker who put it (memos.js spot: a wall note faces off
// its wall, a stake's paper back to the walker). So by a front with glass, a note not facing out was put from inside:
// a walker outside meets the front's wall first (a note on it, facing out) or puts a stake facing out; a note on a
// side wall by the glass faces along the front. below: the facing's share outwards under which it counts
function facesIn(yaw, out, below = 0.3) {
  if (!Number.isFinite(+yaw)) return false;
  return Math.sin(+yaw) * out[0] + Math.cos(+yaw) * out[1] < below;
}
// walking into a door asks as the key does: whether a walker at (x, y) heading (fx, fy) goes in at door m
export function walksInto(m, x, y, fx, fy) {
  if (m.front) {               // (on the terrace or porch at the door's bays, going in: not walking along the front)
    const { t, n } = m.front, dx = x - m.mx, dy = y - m.my, d = dx * n[0] + dy * n[1];
    return Math.abs(dx * t[0] + dy * t[1]) < m.hw && d > -0.2 && d < 1.6 && -(fx * n[0] + fy * n[1]) > 0.6;
  }
  const [ex, ey, ang, L, W] = m.e, c = Math.cos(ang), s = Math.sin(ang);
  const dx = x - ex, dy = y - ey, u = dx * c + dy * s, v = -dx * s + dy * c;
  return Math.abs(v) < W / 2 + 0.2 && u > L / 2 - 0.4 && u < L / 2 + 1.6 && fx * -c + fy * -s > 0.6;
}

export class Doors {
  // heightAt(x, y): the ground (terrain.js Heightfield.height)
  constructor(campus, heightAt) {
    this.heightAt = heightAt;
    this.subway = subwayDoors(campus);
    this.library = libraryDoor(campus);
    this.auditorium = auditoriumDoor(campus);
    this.union = unionDoor(campus);
    this.unions = unionDoors(this.union, heightAt);
    this.bookshop = bookshopDoor(campus, heightAt);
    this.poolhall = poolhallDoor(campus, heightAt);
    this.recordshop = recordshopDoor(campus, heightAt);
    this.all = [...this.subway, this.library, this.auditorium, ...this.unions, this.bookshop, this.poolhall, this.recordshop].filter(Boolean);
  }

  // the door the menu, the title card and the address (?indoor=<kind>) go in by; null where the campus has none
  main(kind) {
    return (kind === 'subway' ? this.subway.find((m) => m.e[5] === 1) ?? this.subway[0] : this[kind]) ?? null;
  }

  // the door within reach of a walker at (x, y) on height h, or null
  near(x, y, h) {
    let best = null, bd = 2.2;
    for (const m of this.all) {
      // (a wide front of doors: the nearest point of its line, not its middle only)
      const k = m.kind === 'auditorium' ? Math.max(-m.hw + 1, Math.min(m.hw - 1, (x - m.x) * m.front.t[0] + (y - m.y) * m.front.t[1])) : 0;
      const d = Math.hypot(x - m.x - (k ? k * m.front.t[0] : 0), y - m.y - (k ? k * m.front.t[1] : 0));
      if (d < bd && Math.abs(h - m.z) < (m.kind === 'subway' ? 1.5 : 1.0)) { best = m; bd = d; }
    }
    return best;
  }

  // the library's floor of a height (해발): its floors' heights as library.js floorHeight (the terrace, then 3.4 m and
  // 3.75 m storeys)
  libFloor(z) {
    const h = z - this.library.z;
    return h < 3.4 ? 1 : Math.max(2, Math.min(6, 2 + Math.floor((h - 3.4) / 3.75)));
  }

  // which interior a note { x, y, z(its top), yaw, kind: 'wall' | 'stake' } belongs to: INDOOR_KINDS' zone, 0 the streets
  zoneOf(n) {
    if (this.unionPartOf(n)) return 8;
    if (this.inLibrary(n)) return 3;
    if (this.inAuditorium(n)) return 4;
    if (this.inBookshop(n)) return 5;
    if (this.inPoolhall(n)) return 6;
    if (this.inRecordshop(n)) return 7;
    if (n.x < ST_BOX[0] || n.x > ST_BOX[1] || n.y < ST_BOX[2] || n.y > ST_BOX[3]) return 0;
    const g = this.heightAt(n.x, n.y);
    return n.z < g - 2 ? 1 : n.z < g + 0.5 ? 2 : 0;
  }

  // the door to go in by to read a note, or null: one that is read from the street (신촌역's stairs too)
  forNote(n) {
    const zone = this.zoneOf(n), kind = Object.keys(INDOOR_KINDS).find((k) => INDOOR_KINDS[k].zone === zone);
    if (!kind) return null;
    if (kind === 'union') return this.unionDoorFor(n);
    if (kind !== 'subway') return this[kind];
    let best = null, bd = Infinity;
    for (const m of this.subway) { const d = Math.hypot(m.x - n.x, m.y - n.y); if (d < bd) { bd = d; best = m; } }
    return best;
  }

  // a note inside the library (zone 3): within the hall's footprint (the piers' face). On the ground floor the arcade
  // and the doors' glass (2.7 m in) can be reached from the terrace: there (under 2.85 m in) only a note facing in
  // (put from the lobby: on the glass), from 2.5 m in one facing along too (the lobby's walls by the glass), but not
  // under 2.5 m (a pier's side, put from the terrace between the piers, faces along the front); over the terrace's
  // floor but 4 m in (steps down inside).
  // Upstairs (no walker outside comes there) the whole footprint: the reading rooms' walls and curtains are 2.4 -
  // 2.7 m in (2026-12-13: 2.85 / 2.45 m in left a quarter of the lobby's wall notes outside)
  inLibrary({ x, y, z, yaw }) {
    if (!this.library || z < this.library.z - 3) return false;
    const P = this.library.foot;
    let d = Infinity, out = null;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], c = P[(i + 1) % P.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const di = ((c[0] - a[0]) * (y - a[1]) - (c[1] - a[1]) * (x - a[0])) / len;                // (left of each side)
      if (di < d) { d = di; out = [(c[1] - a[1]) / len, -(c[0] - a[0]) / len]; }
    }
    if (d <= 0) return false;
    if (z > this.library.z + 3.4) return true;
    if (z < this.library.z + 0.3 && d < 4) return false;
    return d > 2.85 || (d > 2.5 && facesIn(yaw, out)) || (d > 0.3 && facesIn(yaw, out, -0.3));
  }

  // a note inside 대강당 (zone 4): within the hall's walls (0.35 m in from the front, the long sides and the back of the
  // hall's body, blender/landmarks/aud_cent.py auditorium: 34 m wide, this.auditorium.depth deep; the walker outside cannot come
  // there, and auditorium.js keeps every wall a note can go on further in than that)
  inAuditorium({ x, y, z, yaw }) {
    if (!this.auditorium || z < this.auditorium.z - 2.6 || z > this.auditorium.z + 11.3) return false;
    const { t, n, len } = this.auditorium.front, dx = x - this.auditorium.mx, dy = y - this.auditorium.my;
    const s = dx * t[0] + dy * t[1], d = -(dx * n[0] + dy * n[1]);
    // (a stake put from the porch stands 1.2 m before the walker, through the open doors, facing out: the street's)
    return Math.abs(s) < len / 2 - 0.35 && d > 0.35 && d < this.auditorium.depth - 0.35 && (d > 1.25 || facesIn(yaw, n));
  }

  // a note inside 독수리당구장 (zone 6): within the house's walls (its stair hall and the hall over the arcade: the
  // walker outside cannot come there). Upstairs (a note's top over 3.5 m: the hall's floor is at 3.15 m, a note from
  // the street stays under 2 m) the whole house: the hall's walls and window glass are 0.08 - 0.25 m in from its
  // outline (poolhall.js FW · NW · BW · SW), and a note on them 12 mm before that. Below, the stair hall along the
  // south wall, to the party wall: a note on a wall from the front wall's inner face (0.25 m in: one on the street
  // door's inside is 0.29 m in), a stake from 1 m in (one set from 연세로 before the door comes 0.2 - 0.9 m in: the
  // street's; inside, the walker facing the door reaches it and sticks the note on it)
  inPoolhall({ x, y, z, kind }) {
    if (!this.poolhall || z < this.poolhall.z - 0.5 || z > this.poolhall.z + 6.0) return false;
    const { frame: f, L, W } = this.poolhall, dx = x - f.x, dy = y - f.y, u = dx * f.c + dy * f.s, v = -dx * f.s + dy * f.c;
    if (z > this.poolhall.z + 3.5) return u > 0 && u < L && v > 0 && v < W;
    return u > (kind === 'wall' ? 0.25 : 1.0) && u < L - 0.4 && v > W - 1.6 && v < W - 0.1;
  }

  // a note inside 오늘의 책 (zone 5): over its floor and within its walls (bookshop.js: the bay 3.45 - 8.08 m along the
  // front from 0.08 m in, the back room behind the stair hall from 4.05 m in, 6.45 m deep), up to 5 cm past them (a
  // wall note stands 1.2 cm off its wall: 0.3 m in from them left most of the shop's wall notes outside, 2026-12-13);
  // in the first metre behind the glass only a note not facing out (facesIn: a stake put from the alley stands 1.2 m
  // before the walker, facing out: one stuck into the shop's front, 2026-12-01, is 0.42 m in)
  inBookshop({ x, y, z, yaw }) {
    if (!this.bookshop || z < this.bookshop.z || z > this.bookshop.z + 3.0) return false;
    const { a, t } = this.bookshop.front, dx = x - a[0], dy = y - a[1], u = dx * t[0] + dy * t[1], v = -dx * t[1] + dy * t[0];
    return v > 0 && v < 6.5 && u < 8.13 && (u > 3.4 || (v > 4.0 && u > 0.2)) && (v > 1.0 || facesIn(yaw, this.bookshop.front.n));
  }

  // a note inside 태림레코드 (zone 7): over its floor (recordshop.js: 0.08 - 8.4 m in from the front, from the
  // corner's wall, 0.25 m from the house's south corner, to the stair hall's, W * 2 / 3 - 0.12), up to 5 cm past
  // those walls: a note stuck on a wall or
  // its racks stands 1.2 cm off them (memos.js spot; walls 0.3 m in left every rack's notes outside, 2026-12-13);
  // in the first metre behind the glass only a note not facing out (facesIn: put from inside, on the glass, the show
  // windows, the side walls by them)
  inRecordshop({ x, y, z, yaw }) {
    if (!this.recordshop || z < this.recordshop.z || z > this.recordshop.z + 3.0) return false;
    const { a, t, n } = this.recordshop.front, dx = x - a[0], dy = y - a[1], u = -(dx * n[0] + dy * n[1]), v = dx * t[0] + dy * t[1];
    return u > 0 && u < 8.45 && v > 0.2 && v < this.recordshop.W * 2 / 3 - 0.07 && (u > 1.0 || facesIn(yaw, n));
  }

  // a note inside 학생회관 (zone 8): behind the front's glass (studenthall.js: 2 m in from the screen's face, where the
  // walker outside cannot come; a stake put from the deck stands under 1 m in), from the basement's floor to the ground
  // floor's ceiling
  // (which of its four parts: studenthall-gates.js unionPart; the main block's 1층, the annex's two floors, 남쪽 낮은 동's)
  unionPartOf(n) {
    if (!this.union) return null;
    const { frame: f, z } = this.union, dx = n.x - f.x, dy = n.y - f.y;
    return unionPart(dx * f.c + dy * f.s, -dx * f.s + dy * f.c, n.z - z, n.kind === 'stake');
  }

  // the door to go in by for a note in a part of 학생회관: of that part's, the nearest
  unionDoorFor(n) {
    const part = this.unionPartOf(n);
    return this.unions.filter((m) => m.part === part).sort((a, e) => Math.hypot(a.mx - n.x, a.my - n.y) - Math.hypot(e.mx - n.x, e.my - n.y))[0] ?? this.union;
  }
}
