// 출발할 곳 (title card): the memory spots and every named building (in AREAS below), each with where the walker stands and which way
// it faces.  A building's walker stands a few metres past the foot of its widest entrance flight, looking at the door
// (data/entrances.json: o at the door, v out along the flight, len its run); one without a flight steps out of its
// footprint to face the nearest wall.  A memory spot keeps its own ground (the card opens there), looking at its
// building's door, unless the door is close enough to still be inside the spot.
import { pointInPoly } from './plane.js';

const segDist = ([x, y], [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
const polyDist = (p, poly) => (pointInPoly(p[0], p[1], poly) ? 0 : Math.min(...poly.map((a, i) => segDist(p, poly[i ? i - 1 : poly.length - 1], a))));
const yawTo = (dx, dy) => Math.atan2(-dx, dy);          // Player.teleport's yaw: the walker then faces (-sin yaw, cos yaw)

// the HUD's hall name off the memory spots (ui.js placeName, and startPlaces below): the hall whose wall is nearest,
// of those whose footprint's centre is within 45 m or whose wall is within 20 m. By the centre alone a long hall lost
// its own front to a small neighbour's (인문관's east door, 33 m from 한경관's centre, 41 m from its own).
// halls: [{ name, footprint, cx, cy }], one per footprint
export const hallsOf = (campus) => campus.buildings.filter((b) => b.name).map((b) => {
  const n = b.footprint.length;
  const [cx, cy] = b.footprint.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
  return { name: b.name, footprint: b.footprint, cx, cy };
});
export function hallAt(halls, x, y) {
  let best = null, bd = 1e9;
  for (const h of halls) {
    if (Math.abs(h.cx - x) > 150 || Math.abs(h.cy - y) > 150) continue;
    const e = polyDist([x, y], h.footprint);
    if (e < bd && (e < 20 || Math.hypot(h.cx - x, h.cy - y) < 45)) { bd = e; best = h.name; }
  }
  return best;
}
// grounds with a name of their own on the HUD and the map: [name, outline]
// 서울외국인학교, next to the campus on the north. Today's outline (OSM way 369559507) less what
// holds none of the school's halls of 1997 (고증 2.8.2): the south-west corner, the arm up the north hill, the houses on the east
const SFS = [[-206.7, 722.6], [-230.4, 684], [-228.3, 638.8], [-223.2, 622.2], [-204.4, 617.9], [-175.8, 562.5], [-171.5, 542.3],
  [-165, 520], [-155, 498], [-148, 448.6], [-70.3, 476.2], [17.8, 489.4], [14.4, 598.2], [80.4, 607], [121, 614], [121, 655],
  [113, 671], [99.1, 717.5], [79.3, 735.6], [17.8, 719.1], [-41, 728], [-83, 728], [-94.1, 716.9], [-112.8, 713.6], [-170.6, 723.6]];
// 새천년관's building site of 1997, north of 알렌관 (tools/east97.py SITE97)
const MILLENNIUM = [[363, 130], [366, 142], [364, 152], [366, 168], [378, 170], [385, 165], [392, 152], [398, 160], [408, 160], [412, 148], [418, 135],
  [421, 118], [429, 112], [430, 95], [430, 75], [428, 60], [420, 54], [413, 62], [410, 70], [398, 76], [385, 79], [372, 80], [366, 84], [363, 100]];
const GROUNDS = [['서울외국인학교', SFS], ['새천년관 (공사중)', MILLENNIUM]];
// what a spot away from the memory spots is called (the HUD's 「지금 여기」, ui.js placeName, and the first page's map,
// maptab.js). c: { walk_open, markers } as in campus.json
export function groundName(c, halls, x, y, onRoad = false) {
  if (c.walk_open && y < -470) {           // past the gate's crossing: 신촌 (연세로: no name of 1997 found) and 신촌 로터리 (its buildings' fronts)
    let tm = null, td = 35;
    for (const m of c.markers || []) {
      if (m.pos[1] > -470) continue;
      const d = Math.hypot(m.pos[0] - x, m.pos[1] - y);
      if (d < td) { td = d; tm = m; }
    }
    if (tm) return tm.name === '신촌 로터리' ? tm.name : `${tm.name} 앞`;
    return y > -925 ? '신촌' : '신촌 로터리';
  }
  if (onRoad) return '백양로';
  const ground = GROUNDS.find(([, poly]) => pointInPoly(x, y, poly));
  if (ground) return ground[0];
  const hall = hallAt(halls, x, y);
  return hall ? `${hall} 앞` : '신촌 캠퍼스';
}
// how far x, y is from the nearest wall of the hall called name (Infinity: no such hall)
export const hallDist = (halls, name, x, y) => Math.min(...halls.filter((h) => h.name === name).map((h) => polyDist([x, y], h.footprint)));
// a building whose flights give on a court too narrow to stand back in (의과대학: between its two halls, a wall 6 m
// before the door): where to stand instead, and the point of its wall to face. 의과대학: on the lawn across the road
// from the long hall's north-west side, 16 m out, looking down its front (7.6 m out, the wall filled the view).
// 용재관 (a memory spot without a flight of its own): on the walk south-west of its west front, inside the spot,
// facing the porch with the notice board (from the spot's own middle the walker stood by the road, back to the hall)
// 북문 is no hall but two frames the loop road runs between (고증 3.21: the gap's middle (15, 915), the road in from
// the east): on that road 10 m inside them, facing the gap. 무악학사's name stands in the middle of its first hall,
// between wings the walker could not get out from: on the bend of the road before the two halls (its 1997 line,
// 고증 3.21 「1학사 남쪽 굽은 길」), facing the court
// between them
const STAND = { 의과대학: { at: [146.8, -291.9], face: [133.5, -328.0] }, 용재관: { at: [66.0, 112.0], face: [84.0, 118.0] },
  북문: { at: [25.5, 918.0], face: [15.0, 915.0] }, 무악학사: { at: [141.0, 1156.6], face: [133.5, 1176.0] } };
// the places 350 - 600 m north of the campus (campus.json markers): the tour pins them as it does the memory spots (main.js)
export const NORTH = ['북문', '무악학사'];

// the title card's list in areas, in the order a walk up from the gate meets them (main.js: one optgroup each, names in
// 가나다 order, the memory spots starred). A name in none of them goes under 그 밖, last
export const AREAS = [
  ['정문 · 백양로', ['정문', '백양로', '독수리상', '활천대', '백주년기념관', '연세대학교 박물관']],
  ['가운데: 도서관 · 학생회관 · 대강당', ['중앙도서관', '용재 동상', '미친나무', '학생회관', '루스채플', '대강당',
    '음대 계단', '음악대학', '학생회관 앞 게시판', '농구장', '족구장']],
  ['북쪽: 언더우드관 둘레', ['언더우드관', '스팀슨관', '아펜젤러관', '용재관', '외솔 흉상', '노천극장', '청송대', '논지당', '핀슨관',
    '한경관', '경영학교실단', '광복관', '연합신학대학원', '언더우드가 사택', '인문관', '종합관', '청경관', '교육관',
    '제2인문관 (공사중)', '연희관', '성암관', '상대신관', '상대별관', '가정관']],
  ['서쪽: 공대 · 이과대 · 운동장', ['제1공학관', '제2공학관', '제3공학관 (공사중)', '공학원 (공사중)', '과학관', '과학관 천문대', '연구관',
    '장기원 기념관', '체육관', '체육교육관', '대운동장', '학군단', '서문']],
  ['남동쪽: 세브란스 · 의료원', ['광혜원', '수경원 정자각', '제중관', '의과대학', '의료원 종합관', '의학도서관', '외래진료소',
    '임상의학연구센터', '안·이비인후과병원', '심장혈관병원', '특별병동', '재활병원', '간호학관', '간호대학', '치과대학',
    '치과대학병원', '동문회관', '행란사', '선우학사']],
  ['동쪽: 기숙사 · 한국어학당', ['한국어학당', '알렌관', '새천년관 (공사중)', '어린이생활지도연구원', '국제학사', '미우학사', '제중학사',
    '법현학사', '대학사택', '총장공관', '동문']],
  ['북문 · 무악학사', ['북문', '무악학사', '무악학사 3 · 4학사 (공사중)', '농업개발원', '우유처리장']],
  ['캠퍼스 밖: 신촌', ['신촌 로터리', '신촌역 (2호선)', '그랜드백화점', '그레이스백화점', '금강제화', '외환은행', '홍익문고']],
];
export const OTHER_AREA = '그 밖';
const areaOf = new Map(AREAS.flatMap(([a, names]) => names.map((n) => [n, a])));

// → [{ name, group, memory, x, y, yaw, front }] (group: its AREAS name; memory: a memory spot; front: standing at the
// door); resolve(x, y, r) pushes a circle out of the colliders
export function startPlaces(campus, zones, resolve) {
  const named = campus.buildings.filter((b) => b.name);
  // each flight belongs to the named footprint it sits on (within 6 m: the big landmark flights stand off the shell)
  const door = new Map();
  for (const z of zones) {
    let best = null, bd = 6;
    for (const b of named) {
      const d = polyDist(z.o, b.footprint);
      if (d < bd) { bd = d; best = b.name; }
    }
    if (best && !(door.get(best)?.hw >= z.hw)) door.set(best, z);
  }
  const centre = new Map();
  for (const b of named) {
    const n = b.footprint.length;
    if (!centre.has(b.name)) centre.set(b.name, b.footprint.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]));
  }
  // the name the HUD gives a spot (ui.js placeName: a memory spot's ground, else hallAt)
  const spotsR = campus.landmarks.filter((l) => l.r), halls = hallsOf(campus);
  const hudName = (x, y) => {
    let best = null, bd = 1e9;
    for (const l of spotsR) { const d = Math.hypot(l.pos[0] - x, l.pos[1] - y); if (d < l.r && d < bd) { bd = d; best = l.name; } }
    return best || hallAt(halls, x, y);
  };
  // 10 m out from the steps, where the walk's first view takes in the hall's front (4 m out, under a porch or between
  // pilotis, it was the door alone); 4 m when something stands in the way out there, or (a memory spot's door, name)
  // when out there the HUD would name a neighbour and 4 m out the spot itself. A hall's own name needs no such step
  // back: the HUD holds it while the walker stays by the hall (ui.js setStart)
  const atDoor = (z, fars = [10, 4], name = null) => {
    const spot = (far) => {
      const d = z.len + far, gx = z.o[0] + z.v[0] * d, gy = z.o[1] + z.v[1] * d;
      const [x, y] = resolve(gx, gy, 0.6);
      return { x, y, yaw: yawTo(-z.v[0], -z.v[1]), front: true, off: Math.hypot(x - gx, y - gy) };
    };
    for (const far of fars) {
      const p = spot(far);
      if (far > 4 && p.off > 0.5) continue;
      if (far > 4 && name && hudName(p.x, p.y) !== name) { const q = spot(4); if (hudName(q.x, q.y) === name) continue; }
      delete p.off;
      return p;
    }
  };
  // out of whatever stands at pos (a footprint) and 3 m back from it, facing it; on open ground, facing faceTo (a
  // memory spot's own face, campus.json, when no hall is its) or, with nothing to face (a statue, a fountain), 8 m back
  // down the campus axis (the way up from the gate), facing pos
  const ahead = [-Math.sin(campus.spawn.yaw), Math.cos(campus.spawn.yaw)];
  const near = (pos, faceTo) => {
    let [x, y] = resolve(pos[0], pos[1], 0.6);
    let dx = pos[0] - x, dy = pos[1] - y, d = Math.hypot(dx, dy);
    if (d > 0.5) [x, y] = resolve(x - dx / d * 3, y - dy / d * 3, 0.6);
    else if (faceTo) { dx = faceTo[0] - x; dy = faceTo[1] - y; d = Math.hypot(dx, dy); }
    else {
      [x, y] = resolve(pos[0] - ahead[0] * 8, pos[1] - ahead[1] * 8, 0.6);
      dx = pos[0] - x; dy = pos[1] - y; d = Math.hypot(dx, dy);
    }
    return { x, y, yaw: d > 0.5 ? yawTo(dx, dy) : campus.spawn.yaw, front: false };
  };
  const stand = (s) => ({ x: s.at[0], y: s.at[1], yaw: yawTo(s.face[0] - s.at[0], s.face[1] - s.at[1]), front: false });
  const out = [];
  for (const l of campus.landmarks) {
    if (!l.r || l.id === 'gate') continue;         // 정문: the walker's own spawn, the picker's default
    const z = door.get(l.name), within = (q) => q && Math.hypot(q.x - l.pos[0], q.y - l.pos[1]) < l.r ? q : null;
    const at = z && (within(atDoor(z, [10, 4], l.name)) || within(atDoor(z, [4])));
    const s = STAND[l.name];
    const p = s ? stand(s) : at || near(l.pos, z ? z.o : centre.get(l.name) ?? l.face);
    out.push({ name: l.name, group: areaOf.get(l.name) ?? OTHER_AREA, memory: true, ...p });
  }
  const taken = new Set(campus.landmarks.map((l) => l.name));
  const bld = (campus.markers || []).filter((m) => !taken.has(m.name)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  for (const m of bld) {
    const z = door.get(m.name), s = STAND[m.name];
    const p = s ? stand(s) : z ? atDoor(z) : near(m.pos, null);
    out.push({ name: m.name, group: areaOf.get(m.name) ?? OTHER_AREA, memory: false, ...p });
  }
  return out;
}
