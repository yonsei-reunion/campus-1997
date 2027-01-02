// What stands on the campus as instanced kits besides the trees: the shrubs, the props (lamps, benches, phone booths, the parked
// scooters …) and the parked cars with their lighter models, and what of the campus the walker goes round (the halls'
// outlines, the props, the cars, the trees, the statues). From campus.json (tools/build_campus.py).
import * as THREE from 'three';
import { InstancedKit } from './world.js';
import { shrubFar2 } from './hedges.js';
import { Colliders } from './player.js';
import { wallOf } from './hallwalls.js';
import { CAR_COLORS } from './life.js';
import { CAR_BODY } from './carmesh.js';
import { MOBILE, mulberry, countBy, placeMatrix } from './util.js';

const CAR_FAR = 20;     // parked cars farther than this from the camera: their lighter models (a fifth of the triangles)
// ... and farther than this, their lightest (440 triangles a car against 3,950): from the bird's-eye view over the gate
// some 1,170 cars were in view, 4.5 M triangles of the lighter models (#226)
const CAR_FAR2 = 60;
// ... and farther than this, the lightest made lighter still (hedges.js shrubFar2 on it: some 110 triangles): from the
// gate 1,220 cars were drawn at their lightest, 540 k triangles (docs/tech/성능.md 「성능: 로딩 · 게임 중 측정 (2026-11-27)」)
const CAR_FAR3 = 150;
// phones: no parked car drawn farther than this (the 1997 aerial scans put 506 on the campus; from the gate some 460
// were in view, 1.6 M triangles of the lighter models, most of them behind 백양로's trees)
export const CAR_MAX_MOBILE = 250;
const SHRUB_R = { topiary_cone: 0.6, azalea_red: 0.62, pine_cloud: 0.3, topiary_dome: 1.0, topiary_egg: 1.15 };   // (walls, m at scale 1; the pine: its trunk)

const SHRUB_FAR = 25;   // shrubs, hedges and flower beds farther than this: theirs (blender/shrubs.py far_version)
const SHRUB_FAR2 = MOBILE ? 50 : 80;    // and farther than this: that without its sprig cards, the body simplified (hedges.js)

const m4 = new THREE.Matrix4();

// the shrubs, hedges and flower beds: a kit to a kind, and its lighter ones. models: the kinds' and their '_far' scenes;
// counts: how many of each
export function plantShrubs({ scene, lib, campus, kitCull, groundAt, models, counts, far2 }) {
  // (and their lighter models farther than SHRUB_FAR from the camera)
  const kits = {};
  for (const k in counts) {
    for (const f of [k, k + '_far']) kits[f] = new InstancedKit(models[f], lib, counts[k], { name: f });
    if (far2) kits[k + '_far2'] = new InstancedKit(shrubFar2(models[k + '_far']), lib, counts[k], { name: k + '_far2' });
  }
  for (const [k, x, y, sc, rot] of campus.shrubs) {
    placeMatrix(m4, x, groundAt(x, y) - 0.05, y, rot, sc);
    kits[k].add(m4);
    kits[k + '_far'].add(m4);
    kits[k + '_far2']?.add(m4);
  }
  for (const k in kits) { kits[k].commit(); kits[k].addTo(scene); }
  for (const k in counts) {
    kitCull.add(kits[k].parts, { far: kits[k + '_far'].parts, dist: SHRUB_FAR, far2: kits[k + '_far2']?.parts, dist2: SHRUB_FAR2 });
  }
}

// The walker's walls, in the order they are found in again (Colliders): the halls, what the kits below add, the plants
// and the statues.
// o: { scene, lib, campus, kitCull, groundAt, P: the props' models by name, far2: the lightest of the lighter models can be
// made (hedges.js), boothFloor: Map(a payphone's entry → its floor's height; filled by banksLaid) }
// → { colliders, carSets: the parked cars' culling sets (KitCuller.add), whose reach main.js sets on phones }
export function standProps(o) {
  const colliders = new Colliders(), { campus } = o;
  for (const b of campus.buildings) colliders.addPolygon(wallOf(b));
  for (const poly of campus.colliders || []) colliders.addPolygon(poly);     // parts outside the OSM outlines (백주년기념관's front block)
  const carSets = [...placeProps(o, colliders), ...parkCars(o, colliders)];
  plantWalls(campus, colliders);
  statueWalls(campus.statues, colliders);
  return { colliders, carSets };
}

// the props: a kit to a kind → the culling sets of those that count as cars (the scooters)
function placeProps({ scene, lib, campus, kitCull, groundAt, P, boothFloor, banksLaid }, colliders) {
  const sets = [];
  const byKind = {};
  for (const pr of campus.props) (byKind[pr[0]] ||= []).push(pr);
  const rnd = mulberry(5);
  const COLLIDE = { lamp_double: 0.25, lamp_quad: 0.25, lamp_arm: 0.25, flag_white: 0.12, planter: 0.5, stone_marker: 1.0, sign_board: 0.9, guard_booth: 1.05,
    bollard: 0.12, bollard_stone: 0.14, tent_kiosk: 1.5, notice_board: 0.7, haetae: 0.95, parking_booth: 1.3, recycle_bin: 0.7 };
  // a phone booth's walls in its own frame [towards the front from, to; to the left from, to] (m from its middle)
  const BOOTH_WALLS = [[-0.5, 0.5, 0.51, 0.55], [-0.5, 0.5, -0.55, -0.51], [-0.5, -0.36, -0.55, 0.55]];
  // (the 오토바이 parked before 제1공학관: the scooter the students ride, blender/bikes.py, on its stand)
  const BIKE_PAINT = ['#b3262b', '#e6e4dc', '#1f3f8f', '#d2a81c', '#1b1b1e', '#1f6f66', '#8e9399', '#7a1f2c'];
  for (const [kind, list] of Object.entries(byKind)) {
    const src = P[kind === 'motorbike' ? 'scooter' : kind];
    if (!src) continue;
    const kit = new InstancedKit(src.scene, lib, list.length, { colors: true });
    if (kind === 'payphone') banksLaid();
    for (const pr of list) {
      const [, x, y, rot] = pr;
      // Blender models face -Y; campus rotation is the heading in the campus frame
      const col = kind === 'motorbike' ? new THREE.Color(BIKE_PAINT[Math.floor(rnd() * BIKE_PAINT.length)]) : null;
      kit.add(placeMatrix(m4, x, kind === 'payphone' ? boothFloor.get(pr) : groundAt(x, y), y, rot + (kind === 'motorbike' ? 0 : Math.PI / 2)), col);
      // a bench (1.8 m by 0.62, facing rot): three circles along its length
      if (kind === 'bench') for (const t of [-0.55, 0, 0.55]) colliders.addCircle(x - Math.sin(rot) * t, y + Math.cos(rot) * t, 0.38);
      // a glass notice board (3.8 m by 0.36): five along its length
      else if (kind === 'glass_board') for (const t of [-1.6, -0.8, 0, 0.8, 1.6]) colliders.addCircle(x - Math.sin(rot) * t, y + Math.cos(rot) * t, 0.25);
      // a phone booth (1.1 m across, 1.0 m deep: blender/props.py BOOTH_W, BOOTH_D), walked into by its open front
      // (towards rot): its two glass sides and its back, the back as deep as the phone and its shelf stand out
      else if (kind === 'payphone') {
        const fx = Math.cos(rot), fy = Math.sin(rot);
        for (const [f0, f1, s0, s1] of BOOTH_WALLS)
          colliders.addPolygon([[f0, s0], [f1, s0], [f1, s1], [f0, s1]].map(([f, t]) => [x + fx * f - fy * t, y + fy * f + fx * t]), true);
      }
      // a parked scooter (blender/bikes.py: 0.94 m behind its middle to 0.82 m before it, its body 0.5 m wide; the bars
      // and mirrors, 0.70 m, are over a walker's hips): they stand side by side, so a row of them is a wall
      else if (kind === 'motorbike') {
        const fx = Math.cos(rot), fy = Math.sin(rot);
        colliders.addPolygon([[0.82, 0.25], [-0.94, 0.25], [-0.94, -0.25], [0.82, -0.25]].map(([f, t]) => [x + fx * f - fy * t, y + fy * f + fx * t]), true);
      }
      else colliders.addCircle(x, y, COLLIDE[kind] ?? 0.55);
    }
    kit.commit();
    kit.addTo(scene);
    const set = kitCull.add(kit.parts);
    if (kind === 'motorbike') sets.push(set);        // (a car's: a phone draws none past CAR_MAX_MOBILE)
  }
  return sets;
}

// the parked cars: a kit to a model, and its three lighter ones → their culling sets
function parkCars({ scene, lib, campus, kitCull, groundAt, P, far2 }, colliders) {
  const sets = [];
  const carKits = {};
  const PARKED_COLORS = [...CAR_COLORS, '#8c8f94'];
  // (campus.json names each car's model and its colour in PARKED_COLORS: tools/build_campus.py, the cars' last pass)
  const carCount = countBy(campus.cars, (c) => c[0]);
  // (and their lighter models, blender/build.py car_*_far and car_*_far2: farther than CAR_FAR, CAR_FAR2 from the camera)
  const farKits = {}, far2Kits = {}, far3Kits = {};
  for (const [k, n] of Object.entries(carCount)) {
    carKits[k] = new InstancedKit(P['car_' + k].scene, lib, n, { colors: true });
    farKits[k] = new InstancedKit(P[`car_${k}_far`].scene, lib, n, { colors: true });
    far2Kits[k] = new InstancedKit(P[`car_${k}_far2`].scene, lib, n, { colors: true });
    if (far2) far3Kits[k] = new InstancedKit(shrubFar2(P[`car_${k}_far2`].scene), lib, n, { colors: true });
  }
  // each car stands on its four tyres: where they meet the ground (model frame, +X forward, three -Z left) ...
  const tyres = {};
  const tyresOf = (k) => tyres[k] ||= (() => {
    const sc = P['car_' + k].scene, v = new THREE.Vector3(), xs = [], zs = [];
    sc.updateMatrixWorld(true);
    sc.traverse((o) => { if (/^wheel_/.test(o.name)) { o.getWorldPosition(v); xs.push(v.x); zs.push(v.z); } });
    return xs.length ? { f: Math.max(...xs), r: Math.min(...xs), l: Math.min(...zs), rt: Math.max(...zs) } : { f: 1.4, r: -1.4, l: -0.75, rt: 0.75 };
  })();
  // ... and leans with the slope under them (pitch about its own Z, roll about its own X), so that on a drive's
  // slope or a kerb no tyre sinks into the ground and none hangs over it
  const carEuler = new THREE.Euler(0, 0, 0, 'YZX'), carQ = new THREE.Quaternion(), carP = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const parkedMatrix = (k, x, y, ang) => {
    const t = tyresOf(k), c = Math.cos(ang), s = Math.sin(ang);
    const g = (lx, lz) => groundAt(x + lx * c + lz * s, y + lx * s - lz * c);      // model (x, z) -> campus
    const fl = g(t.f, t.l), fr = g(t.f, t.rt), rl = g(t.r, t.l), rr = g(t.r, t.rt);
    const pitch = Math.max(-0.3, Math.min(0.3, Math.atan2((fl + fr - rl - rr) / 2, t.f - t.r)));
    const roll = Math.max(-0.3, Math.min(0.3, Math.atan2((fl + rl - fr - rr) / 2, t.rt - t.l)));     // + : the left side up
    const mx = (t.f + t.r) / 2, mz = (t.l + t.rt) / 2;
    const h = (fl + fr + rl + rr) / 4 - mx * Math.tan(pitch) + mz * Math.tan(roll);     // the plane under the tyres at the origin
    carQ.setFromEuler(carEuler.set(roll, ang, pitch));
    return m4.compose(carP.set(x, h, -y), carQ, ONE);
  };
  campus.cars.forEach(([k, x, y, ang, ci]) => {
    const col = new THREE.Color(PARKED_COLORS[ci % PARKED_COLORS.length]);
    parkedMatrix(k, x, y, ang);
    carKits[k].add(m4, col);
    farKits[k].add(m4, col);
    far2Kits[k].add(m4, col);
    far3Kits[k]?.add(m4, col);
    // the walker's wall: the car's body in plan. (Two circles of 1 m till 2026-12-18: between them the walker's
    // middle came 0.3 m inside a saloon's doors, and they stood half a metre out before a 티코's bumpers.)
    // thin: no hall's inside, so the camera behind the walker passes over it (player.js insideBuilding)
    const [bl, bw] = CAR_BODY[k] ?? CAR_BODY.sedan, fx = Math.cos(ang) / 2, fy = Math.sin(ang) / 2;
    colliders.addPolygon([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([f, t]) => [x + fx * f * bl - fy * t * bw, y + fy * f * bl + fx * t * bw]), true);
  });
  for (const k in carKits) {
    for (const kit of [carKits[k], farKits[k], far2Kits[k], far3Kits[k]]) { if (!kit) continue; kit.commit(); kit.addTo(scene); }
    sets.push(kitCull.add(carKits[k].parts, { far: farKits[k].parts, dist: CAR_FAR, far2: far2Kits[k].parts, dist2: CAR_FAR2,
      far3: far3Kits[k]?.parts ?? null, dist3: CAR_FAR3,
      max: MOBILE ? CAR_MAX_MOBILE : 0 }));
  }
  return sets;
}

function plantWalls(campus, colliders) {
  for (const t of campus.trees) colliders.addCircle(t[1], t[2], 0.35 * t[3]);
  // clipped shrubs: round boxwood, cones, bushes and azaleas are as wide as a person; low hedges are three overlapping circles
  for (const [k, x, y, sc, rot] of campus.shrubs) {
    if (k === 'hedge_low') {
      const c = Math.cos(rot), s = Math.sin(rot);
      colliders.addCircle(x, y, 0.42 * sc);
      colliders.addCircle(x + c * 0.55 * sc, y + s * 0.55 * sc, 0.42 * sc);
      colliders.addCircle(x - c * 0.55 * sc, y - s * 0.55 * sc, 0.42 * sc);
    } else colliders.addCircle(x, y, (SHRUB_R[k] ?? 0.72) * sc);
  }
}

function statueWalls(S, colliders) {
  colliders.addCircle(S.eagle.pos[0], S.eagle.pos[1], S.eagle.r ?? 4.2);       // the eagle's round dais (its brick ring is walked on)
  for (const [b, r] of S.eagle.groups ?? []) {   // the four groups on the dais' edge, their wedges out on the ring
    const a = b * Math.PI / 180;
    colliders.addCircle(S.eagle.pos[0] + r * Math.sin(a), S.eagle.pos[1] + r * Math.cos(a), 0.6);
  }
  colliders.addCircle(S.underwood_statue.pos[0], S.underwood_statue.pos[1], 1.64);   // the rock-faced octagon (the lawn and curb round it are walked on; blender/statues.py UW_K)
  if (S.fountain) colliders.addCircle(S.fountain.pos[0], S.fountain.pos[1], S.fountain.rim);   // 활천 basin's stone wall
  if (S.court) {                                                                     // the two hoops of the 대강당 court
    const c = Math.cos(S.court.rot), s = Math.sin(S.court.rot);
    for (const sg of [-1, 1]) {
      // portable stands (1997 aerial scans): their frames on the paving behind the boards; else posts behind the baselines
      const ds = S.court.goals === 'portable' ? [[S.court.base[0] + 0.6, 0.75], [S.court.base[1] - 0.6, 0.75]] : [[1.0, 0.3]];
      for (const [o, r] of ds) {
        const d = sg * (S.court.L / 2 + o);
        colliders.addCircle(S.court.pos[0] + c * d, S.court.pos[1] + s * d, r);
      }
    }
  }
  if (S.jokgu) {                                                                     // the net court's two posts
    const J = S.jokgu, y = J.W / 2 + J.post;
    for (const sg of [-1, 1]) colliders.addCircle(J.pos[0] - Math.sin(J.rot) * sg * y, J.pos[1] + Math.cos(J.rot) * sg * y, 0.15);
  }
  for (const [x, y, a] of S.pitch?.goals ?? []) {                                    // 대운동장's goalposts
    for (const sg of [-1, 1]) colliders.addCircle(x - Math.sin(a) * sg * 3.72, y + Math.cos(a) * sg * 3.72, 0.15);
  }
}
