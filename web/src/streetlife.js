// The people and the cars of the walk, put into the scene: the campus's crowd (the walks, the benches, the phone booths'
// queue), 연세로's own, their bags, the cars round their loops, the scooters, 성산로's street and the booth's arms. Where
// each goes is worked out in src/ways.js; how they move in src/life.js and src/town.js.
import * as THREE from 'three';
import { Path, Crowd, Traffic, BoothGates } from './life.js';
import { Street } from './town.js';
import { STUDENTS } from './characters.js';
import { Bubbles } from './talk.js';
import { CAR_BODY } from './carmesh.js';
import { offWalks, crowdWalks, benchSeats, phoneLines, roundBooth, carLoops } from './ways.js';
import { $, MOBILE, safeGet } from './util.js';

// o: { scene, camera, campus, cast, shadows, P: the props' models by name, groundAt, standAt: a booth's floor inside its
// walls, season, town: the town's ground is in (성산로 has its cars) }
// → center: 백양로's line, eWalk: m from it to the sidewalks' inner edge; crowd · townCrowd (null without a town) ·
// townCrowdNear(the view's focus); lateBags · wearBags(ms); traffic, walkers: whom the cars wait for, gates, street (null),
// heard: the cars the sound hears
export function streetLife({ scene, camera, campus, cast, shadows, P, groundAt, standAt, season, town }) {
  const R = campus.baekyangro;
  const center = new Path(R.pts, groundAt);
  const eWalk = R.median + R.lane + R.curb + (R.verge || 0);      // inner edge of the sidewalk
  const off = offWalks(campus, CAR_BODY);
  const sides = [eWalk + R.walk * 0.4, eWalk + R.walk * 0.68, -(eWalk + R.walk * 0.4), -(eWalk + R.walk * 0.68)].map((d) => center.offset(d));
  const paths = crowdWalks(campus, sides, off).map((pts) => new Path(pts, groundAt));
  // (the one in 언더우드관's garden stands on the path that runs east-south-east from the statue: (58, 200), where it
  // was, is the round shrub inside a hedged bed)
  // (the fourth field: the place, for what they talk about there: talk.js PLACE; the one at (-96, -400) waits at 정문)
  const groups = [[-42.6, -37.9], [-53.6, -65.4], [3, -58], [-2, -92], [-96, -400, 'gate'], [60, 195.6], [-48.2, -25.5], [12, -30], [-20, 30], [110, 150], [-87.5, -178.6]]
    .map(([x, y, where]) => [x, y, groundAt(x, y), where]);
  // the bench before 백주년기념관 seats 승민 and 서연 (the hero's own place goes to someone else, so no one sits twice)
  const savedHero = safeGet('y97-hero');
  const duo = ['p01', 'p11'].filter((id) => id !== savedHero);
  for (const id of ['p09', 'p10', 'p12']) if (duo.length < 2) duo.push(id);
  const seats = benchSeats(campus.props, groundAt, { few: MOBILE, duo }), lines = phoneLines(campus.props, groundAt, standAt, { few: MOBILE });
  cast.lateBags = true;             // (the bags fitted further down: the near ones there, the rest after the loading)
  const crowd = new Crowd(scene, cast, [...STUDENTS, ...STUDENTS, 'p07', 'p08', 'p14'], paths, groups, MOBILE ? 40 : 110, 3, { seats, lines });
  for (const p of crowd.people) shadows.addDynamic(p.a.holder);
  // small talk over their heads; what they say follows the month (crowd.season)
  crowd.season = season;
  crowd.bubbles = new Bubbles($('#bubbles'), camera);
  // 연세로's two sidewalks to 신촌 로터리 (campus.json town.walks): a crowd of their own, its own random stream; six
  // walking on a phone. The walker is pushed out of them as out of the campus's people (their movers, in frame).
  // Updated only while the view is within reach of them (life.js Crowd: 190 m), and once more after, to take them
  // out of the scene.
  // 신촌 로터리 (tools/sinchon_rotary.py town.waiting): standing about in front of 홍익문고 and 그레이스백화점 and at
  // the two bus stops, alone (looking out for someone) or in twos and threes; fewer on the phone
  const rotWait = campus.town?.waiting;
  const rotGroups = rotWait ? rotWait.groups.filter((g, i) => !MOBILE || i % 3 === 0).map(([x, y]) => [x, y, groundAt(x, y)]) : [];
  const rotLines = rotWait ? rotWait.singles.filter((s, i) => !MOBILE || i % 4 === 0)
    .map(([x, y, fx, fy]) => [{ x, y, h: groundAt(x, y), heading: Math.atan2(fx, -fy) }]) : [];
  const townCrowd = campus.town?.walks ? new Crowd(scene, cast, [...STUDENTS, ...STUDENTS, 'p08', 'p14'],
    campus.town.walks.map((w) => new Path(w, groundAt)), rotGroups, MOBILE ? 6 : 30, 11, { lines: rotLines }) : null;
  let townCrowdNear = () => false;
  if (townCrowd) {
    for (const p of townCrowd.people) shadows.addDynamic(p.a.holder);
    townCrowd.season = season;
    townCrowd.bubbles = crowd.bubbles;
    townCrowd.shown = true;
    const pts = [...campus.town.walks.flat(), ...rotGroups, ...(rotWait?.singles ?? [])], reach = 200;
    const x0 = Math.min(...pts.map((q) => q[0])) - reach, x1 = Math.max(...pts.map((q) => q[0])) + reach;
    const y0 = Math.min(...pts.map((q) => q[1])) - reach, y1 = Math.max(...pts.map((q) => q[1])) + reach;
    townCrowdNear = (f) => f.x > x0 && f.x < x1 && -f.z > y0 && -f.z < y1;
  }
  // The crowd's bags (bags.js, fitted to each body) were ~0.7 s of the loading screen: those within BAG_NEAR of the
  // gate, where the walk and the title's drift begin, are fitted here; the rest after the loading, the nearest first,
  // a few ms of each frame (wearBags, in frame). The same geometry either way (characters.js wearBag)
  cast.lateBags = false;
  const lateBags = [];
  {
    const BAG_NEAR = 120, [sx, sy] = campus.spawn.pos, q = new THREE.Vector2();
    for (const c of [crowd, townCrowd]) {
      for (const p of c?.people ?? []) {
        if (!p.a.bagLate) continue;
        const at = p.path ? p.path.at(p.s, q) : q.set(p.x, p.y), d = Math.hypot(at.x - sx, at.y - sy);
        if (d < BAG_NEAR) cast.wearBag(p.a); else lateBags.push([d, p.a]);
      }
    }
    lateBags.sort((a, b) => b[0] - a[0]);        // (popped from the end: the nearest first)
  }
  const wearBags = (ms) => {
    const t0 = performance.now();
    while (lateBags.length && performance.now() - t0 < ms) cast.wearBag(lateBags.pop()[1]);
  };
  // one lane each way on the 1997 two-lane road (right-hand traffic); both bend out 0.5 m round the guard booth's
  // island on the centre line (tools/build_campus.py BOOTH: 1.7 m across), the mirrors 0.3 - 0.4 m clear of its kerb
  // and inside the carriageway's
  // The cars' ways are three loops (campus.json traffic, tools/build_campus.py TRAFFIC): up 백양로's northbound lane and,
  // at the 삼거리 before 언더우드관, right up the east fork past 용재관 and round 성암관 and 대우관 별관 to the car park
  // behind 대우관, or off that road at the fork east of 한경길 and round its two lanes, or left up the drive past 스팀슨관 and round the island there down to the stalls beside 핀슨관; into
  // a stall, out again after a while, and back down the roads' other side into the southbound lane.  (An alumnus
  // remembers no cars on the drives right beside 언더우드관 and 연희관, where the 2008 roadview's car went.)  One lane
  // for every free stall: the loop with the way into that stall and the way out backwards spliced in (life.js Traffic).
  const lanes = [], bikeLanes = [];                // bikeLanes: the loops whole, no stall: the scooters' (life.js Traffic.addBikes)
  let single = 0;
  {
    // the lanes share their way out and back and each loop's stretch before its stalls, point for point: the ground
    // there asked once for the lanes' heights every 2 m (Path)
    const memo = new Map();
    const once = (x, y) => {
      const k = x + ',' + y;
      let h = memo.get(k);
      if (h === undefined) memo.set(k, h = groundAt(x, y));
      return h;
    };
    const out = R.median + R.lane * 0.5;
    const north = center.offset((s) => -(out + 0.5 * roundBooth(R.booth, s)));            // (a point every 3 m)
    const south = center.offset((s) => out + 0.5 * roundBooth(R.booth, s));
    if (campus.traffic) {
      const ways = carLoops(campus.traffic, north, south);
      const lay = ({ pts, lim }) => Object.assign(new Path(pts, once).setLimits(lim).setTracks(), { loop: true });      // (its two ends side by side at the gate)
      single = ways.single;
      bikeLanes.push(...ways.loops.map(lay));
      for (const w of ways.lanes) {
        // the stall's turn-off, the stall (stop there for a while) and where the way out backwards ends (stop, then on)
        const lane = lay(w), [s0, s1, s2] = w.turn.map((k) => lane.cum[k]);
        lane.det = [s0, s2];
        lane.rev = [s1, s2];
        lane.stops = [{ s: s1, park: true }, { s: s2 }];
        lane.shared = w.shared;     // (the way out ends where the way in began: a car may pass the stall by)
        lanes.push(lane);
      }
    } else lanes.push(new Path(north, once), new Path(south.reverse(), once));
    for (const l of [...lanes, ...bikeLanes]) l.heightFn = groundAt;       // (the tracks: asked as the cars go)
  }
  // (more of them: the loop is nearly twice the two lanes' length and slow off 백양로, which still carries a few
  // fewer than it did)
  const runKinds = ['sedan', 'sedan2', 'hatch', 'tico', 'taxi', 'van'];
  const traffic = new Traffic(scene, Object.fromEntries(runKinds.map((k) => [k, P['car_' + k]])), lanes,
    campus.traffic ? (MOBILE ? 18 : 26) : 14, cast, STUDENTS.concat(['p07', 'p08', 'p14']), 9, single,
    Object.fromEntries(runKinds.map((k) => [k, [P[`car_${k}_far`], P[`car_${k}_far2`]]])));      // (their looks from off)
  if (P.scooter) traffic.addBikes(scene, P.scooter, bikeLanes, MOBILE ? 3 : 5, cast, ['p01', 'p02', 'p04', 'p03', 'p01', 'p09', 'p13']);
  for (const c of traffic.cars) shadows.addDynamic(c.root, c.len / 2 + 1.5);
  crowd.cars = traffic.cars;          // (the walkers wait for a car across their way: life.js Crowd.carAhead)
  const walkers = crowd.people.filter((p) => p.path);        // (the cars wait for them: life.js Traffic)
  const gates = new BoothGates(scene, P.barrier_arm, R.booth, groundAt, shadows);
  // 성산로's cars and city buses (src/town.js); the sound hears them with 백양로's
  const street = campus.town && town ? new Street(scene, campus.town, P, groundAt, { shadows }) : null;
  const heard = { cars: street ? traffic.cars.concat(street.cars) : traffic.cars };
  return { center, eWalk, crowd, townCrowd, townCrowdNear, lateBags, wearBags, traffic, walkers, gates, street, heard };
}
