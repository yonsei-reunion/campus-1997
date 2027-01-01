// 활천대 앞 생일 축하: two students stand on the flagstones south of the basin. Come up to them and one says
// 「나 오늘 생일이야!」; press E (or tap the prompt) and you and the friend say 「축하해!」, take the birthday student
// by the raised wrists and by the ankles, swing them 「하나, 둘, 셋!」 and drop them in the pool, as was done on
// campus fountains on birthdays. The birthday student goes along with it (arms up all the way in), sits up in the
// water, climbs out over the wall dripping and stands where they were, wet for a while.
//
// No clip in the rig holds a person up or bends down (characters.js: idle, walk, sprint, sit, emote-yes / no,
// interact-right), so the carry is built here over 'idle':
// - the birthday student: the body placed by the hips and tipped back, the legs bent by two-bone IK to where the soles
//   should be (on the flagstones until you have the ankles, then up with your hands), the arms up to the friend's hands
// - the two carriers: hands by two-bone IK (armpose.js ArmPose) on the wrists / the ankles, and the body brought to
//   where the hands reach on planted feet (armpose.js Stance: squat, lean, sway). The rig's arms are short (0.39 m
//   shoulder to wrist), so you squat right down and take the legs below the knee (any lower and your head would be in
//   their trousers), and your hands slide down to the ankles as you stand up with them, while the friend, holding the
//   wrists, steps back as the body is laid over; in the swing both sway from the hips, the feet where they are, and
//   lean back as the body comes up to their chests.
// - the throw: the last swing is a heave that ends at the speed the body flies off with, so nothing jumps at letting go
import * as THREE from 'three';
import { play, locomotion, gesturing } from './characters.js';
import { ArmPose, Stance, Hands, aimAxis, twoBone } from './armpose.js';
import { armKey, along } from './wave.js';
import { lineTime } from './talk.js';
import { wrapAngle } from './util.js';
import { tallOf } from './who.js';
import { G } from './ballflight.js';
import { smoothstep } from './num.js';

const BDAY = 'p03', FRIEND = 'p06';   // not among the heroes, so you never meet yourself
const SPOT_A = -105 * Math.PI / 180;              // where they stand: bearing from the basin's centre (campus, from east)
const SPOT_R = 5.3;                               // on the flagstones (wall's outer face 4.75, flagstones to 5.85)
const LAND_R = 2.6;                               // where the birthday student comes down in the pool
const SAY_NEAR = 6.5, OFFER_NEAR = 4.6, RESET_FAR = 16;
const PITCH = 1.13;                               // carried: tipped back this far (rad) from upright
const CARRY_H = 0.55;                             // hips over the flagstones while carried (they sag between the hands)
const LEG_OUT = 0.73, LEG_UP = 0.28;              // carried: the soles from the hips, towards the feet's end and up
const HERO_AT = 0.96, FRIEND_AT = -0.70;         // where you squat for the legs / the friend takes the wrists (m along
                                                  // the line of the carry from where the birthday student stands)
const CARRY_AT = -0.17;                           // the hips there once carried: your hands reach the ankles with easy arms
const FRIEND_GAP = 0.34, HERO_GAP = 0.36, GAP_UP = 0.12;   // a carrier's shoulders to what they hold, along the ground (m), and how
                                                  // much further for hands coming up to the chest (the throw)
const HOLD_LOW = 0.75, HOLD_TAKE = 0.2;           // your hands on the shins, from the knee (0) to the foot (1): carrying, and
                                                  // where you take hold (the calves: at the ankles of someone standing your
                                                  // head would be in their thighs); they slide down as the legs come up
const TIP = 0.14, TIP_AT = 0.85;                  // pulled back on their heels by the friend as you come down (rad, from when)
const WRIST_MAX = 72 * Math.PI / 180;             // a hand bent further than this on its forearm turns on what it holds
const PALM_TURN = 9;                              // a hand changing its hold turns over this fast (rad/s)
const LEAN_BACK = 0.3;                            // how far (rad) a carrier leans back from hands too close to them
const PALM = 0.08;                                // wrist to the middle of the palm
const TAKE_T = 1.6, LIFT_T = 1.5;                 // taking hold (s), laying over and lifting (s)
const RAISE_T = 1.0;                              // their arms from their sides, up in front and over to the friend (s)
const SQUAT_AT = 0.55;                           // you go down for the ankles once their hands are past your head (s)
const REACH_AT = 0.55, REACH_T = 0.8;             // the friend's hands up to the wrists: from when, and how long (s)
const ARM_BACK = new THREE.Vector3(0.09, 0.47, -0.34);   // the wrists from the shoulders once up and back (own frame)
const SWING_T = 0.8, SWING_A = 0.32;              // one swing (s) and how far out / in it goes (m)
const HEAVE_T = 0.42, HEAVE_X = 0.38, HEAVE_Y = 0.42;   // the last swing in: how long, and where they let go (in, up)
const FLY_T = 0.8;                                // in the air (s)
const REST = { drop: 0, lean: 0, side: 0, sway: 0, fwd: 0 };
const smootherstep = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (10 - 15 * u + 6 * u * u));   // (starts and stops softer)
const height = tallOf;

// The arms in the pool, as keys (wave.js armKey)
// in the pool (from the splash; the first key is where the arms were in the air): they flop out on the water, come
// down beside the hips to push the body up to sitting, go up in front with the elbows bent and open overhead
// (「아~ 시원하다!」), and come down the same way to where the clip has them
const IN_WATER = [
  [0.24, [0.80, 0.48, 0.28], 0.96, [0.1, -0.4, -1]],
  [0.60, [0.90, -0.35, 0.12], 0.94, [0.2, -0.2, -1]],
  [0.92, [0.36, -0.92, 0.10], 0.95, [0.35, 0, -1]],
  [1.24, [0.30, -0.20, 0.90], 0.78, [0.6, -1, -0.1]],
  [1.60, [0.42, 0.88, 0.24], 0.98, [0.8, -0.2, 0.6]],
  [2.40, [0.42, 0.88, 0.24], 0.98, [0.8, -0.2, 0.6]],
  [2.80, [0.34, -0.10, 0.90], 0.78, [0.6, -1, 0]],
  [3.20, [0.24, -0.80, 0.50], 0.88, [0.4, -0.4, -1]],
].map(armKey);
const CHEER = [1.5, 2.5], WATER_DOWN = [2.75, 3.25];   // arms up there: they pump; when they are left to the clip
const _at = { d: new THREE.Vector3(), p: new THREE.Vector3(), l: 1 };

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _X = new THREE.Vector3(1, 0, 0), _Y = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1);

// the hips' place in the holder's frame for a clip (sampled once from the model)
function sampleHips(a, clip) {
  a.mixer.stopAllAction();
  const act = a.actions[clip];
  act.reset(); act.setLoop(THREE.LoopRepeat, Infinity); act.setEffectiveWeight(1); act.play();
  a.mixer.update(0.4);
  a.holder.updateMatrixWorld(true);
  const p = a.root.getObjectByName('Hips').getWorldPosition(new THREE.Vector3());
  a.holder.worldToLocal(p);
  a.mixer.stopAllAction();
  a.current = null;
  play(a, 'idle', { fade: 0 });
  return p;
}

// a carrier's reach in 'idle' (world metres): shoulder to palm, half the shoulders' width, the shoulders' height over
// the feet and how far forward of them, and the spine (hips to shoulders)
function reachOf(a) {
  a.holder.updateMatrixWorld(true);
  const p = (n) => a.root.getObjectByName(n).getWorldPosition(new THREE.Vector3());
  const s = p('UpperArmL'), e = p('LowerArmL'), w = p('WristL'), s2 = p('UpperArmR');
  const mid = s.clone().add(s2).multiplyScalar(0.5).sub(a.holder.position);
  const fwd = mid.x * Math.sin(a.holder.rotation.y) + mid.z * Math.cos(a.holder.rotation.y);
  return { arm: s.distanceTo(e) + e.distanceTo(w) + PALM, half: s.distanceTo(s2) / 2, h: mid.y, fwd,
    spine: mid.y + a.holder.position.y - p('Hips').y };
}

// --------------------------------------------------------------- droplets
// The splash: a few hundred drops thrown up and out round where the body went in, falling back to the water.
class Splash {
  constructor(scene, n = 420) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 4);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), grd = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.75)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = grd; x.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(c);
    this.mat = new THREE.PointsMaterial({ size: 0.1, map, vertexColors: true, transparent: true, depthWrite: false,
      color: new THREE.Color(0.86, 0.92, 0.96).multiplyScalar(2.2) });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.name = 'birthday_splash';
    scene.add(this.points);
    this.water = 0;
    this.active = 0;
  }

  // at (x, z) on the water at height y; dir: the way the body was going (xz, unit), throws the drops further that way
  burst(x, y, z, dir) {
    this.water = y;
    for (let i = 0; i < this.n; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.15 + Math.random() * 0.45;
      const crown = i < this.n * 0.7;
      const out = crown ? 1.0 + Math.random() * 2.4 : 0.2 + Math.random() * 1.0;
      const up = crown ? 2.0 + Math.random() * 2.8 : 3.4 + Math.random() * 2.6;
      const vx = Math.cos(a) * out + dir.x * 0.9, vz = Math.sin(a) * out + dir.z * 0.9;
      this.pos.set([x + Math.cos(a) * r, y + 0.05, z + Math.sin(a) * r], i * 3);
      this.vel.set([vx, up, vz], i * 3);
      this.life[i] = 1;
      this.col.set([1, 1, 1, 0.9], i * 4);
    }
    this.active = this.n;
    this.points.visible = true;
  }

  update(dt) {
    if (!this.active) return;
    let live = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      const k = i * 3;
      this.vel[k + 1] -= G * dt;
      this.vel[k] *= 1 - 0.6 * dt; this.vel[k + 2] *= 1 - 0.6 * dt;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      if (this.pos[k + 1] < this.water && this.vel[k + 1] < 0) { this.life[i] = 0; this.col[i * 4 + 3] = 0; this.pos[k + 1] = -1e4; continue; }
      live++;
    }
    this.active = live;
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    if (!live) this.points.visible = false;
  }
}

// --------------------------------------------------------------- the scene
export class Birthday {
  // F: campus.statues.fountain; water: FountainWater (or null); bubbles: talk.js Bubbles
  constructor({ scene, cast, player, F, water, bubbles, ui, shadows, blobs, mobile = false }) {
    Object.assign(this, { scene, player, F, water, bubbles, ui, mobile });
    const C = (this.C = new THREE.Vector3(F.pos[0], F.h, -F.pos[1]));
    // radial (out from the basin) and tangent (counter-clockwise round it) directions at the spot, three coordinates
    this.rad = new THREE.Vector3(Math.cos(SPOT_A), 0, -Math.sin(SPOT_A));
    this.tan = new THREE.Vector3(-Math.sin(SPOT_A), 0, -Math.cos(SPOT_A));
    this.spot = C.clone().addScaledVector(this.rad, SPOT_R);
    // where the friend (behind the birthday student) and you (at their feet) take hold, and where the hips are once
    // they are carried; they come down in the pool straight in from there
    this.headEnd = this.spot.clone().addScaledVector(this.tan, FRIEND_AT);
    this.feetEnd = this.spot.clone().addScaledVector(this.tan, HERO_AT);
    this.mid = this.spot.clone().addScaledVector(this.tan, CARRY_AT);
    this.friendHome = this.spot.clone().addScaledVector(this.tan, -1.05).addScaledVector(this.rad, 0.15);
    this.land = C.clone().addScaledVector(this.rad, LAND_R).addScaledVector(this.tan, CARRY_AT).setY(F.h + F.water);
    this.floorY = F.h + F.floor;

    this.b = cast.make(BDAY, null);
    this.f = cast.make(FRIEND, null);
    this.hipSit = sampleHips(this.b, 'sit');
    this.hipIdle = sampleHips(this.b, 'idle');
    this.bones = {
      knees: ['LowerLegL', 'LowerLegR'].map((n) => this.b.root.getObjectByName(n)),
      feet: ['FootL', 'FootR'].map((n) => this.b.root.getObjectByName(n)),
      wrists: ['WristL', 'WristR'].map((n) => this.b.root.getObjectByName(n)),
      thighs: ['UpperLegL', 'UpperLegR'].map((n) => this.b.root.getObjectByName(n)),
      head: this.b.root.getObjectByName('Head'),
    };
    // the feet's rest pose (sampleHips has left the model in it): no clip drives their rotation while sitting or
    // standing, so what legsTo gives them would stay (and be saved by the mixer as their rest when a walk starts);
    // they go back to it every frame. And where each foot sits on its shin at rest (offset and turn in the shin's
    // frame), for legsTo to carry it along
    this.footRest = this.bones.feet.map((x) => ({ p: x.position.clone(), q: x.quaternion.clone() }));
    this.b.holder.updateMatrixWorld(true);
    this.footOnShin = [0, 1].map((i) => {
      const knee = this.bones.knees[i], foot = this.bones.feet[i];
      const kq = knee.getWorldQuaternion(new THREE.Quaternion()).invert();
      const off = foot.getWorldPosition(new THREE.Vector3()).sub(knee.getWorldPosition(new THREE.Vector3()));
      return { off: off.applyQuaternion(kq), rel: kq.clone().multiply(foot.getWorldQuaternion(new THREE.Quaternion())) };
    });
    for (const a of [this.b, this.f]) {
      scene.add(a.holder);
      shadows?.addDynamic(a.holder);
      blobs?.addPerson(a);
      a.mixer.setTime(Math.random() * 2);
    }
    this.bTop = height(BDAY); this.fTop = height(FRIEND);
    this.anchor = new THREE.Object3D();     // over the carried student's head, for their speech bubbles
    scene.add(this.anchor);
    this.bPose = new ArmPose(this.b);
    this.fPose = new ArmPose(this.f);
    this.fR = reachOf(this.f);
    this.hPose = new ArmPose(player.actor);
    for (const p of [this.bPose, this.fPose, this.hPose]) p.measureHinge();
    this.sideL = Math.sign(this.b.holder.worldToLocal(this.bPose.arms[0].up.getWorldPosition(new THREE.Vector3())).x) || 1;
    this.waves = [];            // who waves next, and when: { a, at, rate }
    this.armAt = [0, 1].map(() => ({ v: new THREE.Vector3(), p: new THREE.Vector3() }));   // their wrists from the shoulders, elbows
    const shin = this.footOnShin.map((x) => x.off);
    this.kneeAxis = this.bones.knees.map((k) => k.position.clone().normalize());
    this.legSide = this.bones.thighs.map((x) => Math.sign(this.b.holder.worldToLocal(x.getWorldPosition(new THREE.Vector3())).x) || 1);
    this.fStance = new Stance(this.f, shin);
    this.hStance = new Stance(player.actor, shin);
    this.fSt = { ...REST }; this.hSt = { ...REST };
    this.bHands = new Hands(this.b);
    this.fHands = new Hands(this.f);
    this.hHands = new Hands(player.actor);
    this.elbows = ['LowerArmL', 'LowerArmR'].map((n) => this.b.root.getObjectByName(n));
    this.makeWettable();
    this.splash = new Splash(scene, mobile ? 260 : 600);
    this.state = 'idle';
    this.st = 0;                // seconds in the state
    this.said = false;          // 「나 오늘 생일이야!」 heard on this visit
    this.wet = 0;
    this.fW = this.hW = 0;      // the friend's / your hands on the body (0..1)
    this.armsUp = 0;
    this.legW = 0;              // the birthday student's legs: ours (1) or the clip's (0)
    this.reset();
  }

  // both back where they stand, dry, chatting
  reset() {
    this.state = 'idle'; this.st = 0; this.said = false;
    this.setWet(0);
    this.place(this.b, this.spot, this.headingTo(this.spot, this.friendHome));
    this.place(this.f, this.friendHome, this.headingTo(this.friendHome, this.spot));
    this.b.holder.quaternion.setFromAxisAngle(_Y, this.b.holder.rotation.y);
    play(this.b, 'idle', { fade: 0 });
    play(this.f, 'idle', { fade: 0 });
    this.fW = this.hW = 0; this.armsUp = 0; this.legW = 0;
    this.hold = HOLD_TAKE;
    this.fT = this.hT = this.follow = null;
    this.p0 = null;
    this.waves.length = 0;
    Object.assign(this.fSt, REST); Object.assign(this.hSt, REST);
    this.fStance.apply(); this.hStance.apply();
    this.bPose.release(); this.fPose.release(); this.hPose.release();
    this.bHands.grip(null, 0); this.fHands.grip(null, 0); this.hHands.grip(null, 0);
  }

  place(a, p, heading) {
    a.holder.position.copy(p);
    a.heading = heading;
    a.holder.rotation.set(0, heading, 0);
  }

  headingTo(from, to) { return Math.atan2(to.x - from.x, to.z - from.z); }

  // turn a standing person towards a heading, smoothly
  turn(a, want, dt, rate = 6) {
    a.heading = (a.heading ?? a.holder.rotation.y) + wrapAngle(want - (a.heading ?? a.holder.rotation.y)) * (1 - Math.exp(-dt * rate));
    a.holder.rotation.set(0, a.heading, 0);
  }

  // walk towards p (flat), turning to face the way; true when there (within 4 cm)
  walk(a, p, dt, speed = 1.25) {
    const h = a.holder.position, dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz);
    if (d < 0.04) { locomotion(a, 0); return true; }
    const want = Math.atan2(dx, dz);
    this.turn(a, want, dt, 9);
    const s = Math.min(speed, d / dt);
    const go = Math.max(0, Math.cos(wrapAngle(want - a.heading)));      // turn first, then step
    h.x += Math.sin(a.heading) * s * go * dt;
    h.z += Math.cos(a.heading) * s * go * dt;
    locomotion(a, s * go > 0.05 ? Math.max(0.6, s * go) : 0);
    return false;
  }

  // the carried student's clothes go dark and a little glossy when wet: their own copy of the merged mesh's colours
  makeWettable() {
    this.b.root.traverse((o) => {
      if (!o.isSkinnedMesh || this.mesh) return;
      o.geometry = o.geometry.clone();
      this.mesh = o;
    });
    if (!this.mesh) return;
    const g = this.mesh.geometry, c = g.attributes.color.array, r = g.attributes.part?.array;      // (part: roughness, kind, occlusion)
    this.col0 = Float32Array.from(c);
    this.rough0 = r ? Float32Array.from(r) : null;
    // skin stays (warm, light); the rest (clothes, shoes, hair) darkens
    this.wetK = new Float32Array(c.length / 3);
    for (let i = 0; i < this.wetK.length; i++) {
      const R = c[i * 3], Gg = c[i * 3 + 1], B = c[i * 3 + 2];
      const skin = R > 0.25 && R > Gg * 1.2 && Gg > B * 1.15 && R - B > 0.12;
      this.wetK[i] = skin ? 0.08 : 1;
    }
  }

  setWet(w) {
    this.wet = w;
    if (!this.mesh) return;
    const g = this.mesh.geometry, c = g.attributes.color.array, r = g.attributes.part?.array;
    for (let i = 0; i < this.wetK.length; i++) {
      const k = 1 - 0.45 * w * this.wetK[i];
      c[i * 3] = this.col0[i * 3] * k; c[i * 3 + 1] = this.col0[i * 3 + 1] * k; c[i * 3 + 2] = this.col0[i * 3 + 2] * k;
      if (r) r[i * 3] = this.rough0[i * 3] - (this.rough0[i * 3] - 0.4) * w * this.wetK[i];
    }
    g.attributes.color.needsUpdate = true;
    if (r) g.attributes.part.needsUpdate = true;
  }

  // circles the walker collides with (appended to out)
  movers(px, py, out) {
    if (Math.abs(this.spot.x - px) > 10 || Math.abs(-this.spot.z - py) > 10) return out;
    for (const a of [this.b, this.f]) {
      if (this.state !== 'idle' && this.state !== 'rest') continue;
      const c = (a.circle ||= { x: 0, y: 0, r: 0.3 });
      c.x = a.holder.position.x; c.y = -a.holder.position.z;
      out.push(c);
    }
    return out;
  }

  distTo(p) { const q = this.player.pos; return Math.hypot(q.x - p.x, q.z - p.z); }

  // text for the E prompt
  prompt() {
    if (this.state !== 'idle' || !this.said || this.distTo(this.b.holder.position) > OFFER_NEAR) return null;
    return `${this.mobile ? '눌러서 ' : ''}생일 축하해 주기`;
  }

  // E / tap: start the celebration (true when it did)
  action() {
    if (!this.prompt()) return false;
    this.go('gather');
    const pl = this.player;
    pl.scripted = true;
    pl.enabled = false;
    pl.keys.clear();
    this.hero = pl.actor;
    this.hTop = height(this.hero.id);
    if (this.hPose.actor !== this.hero) { this.hHands.grip(null, 0); this.hPose.setActor(this.hero); this.hStance.setActor(this.hero); this.hHands.setActor(this.hero); this.hPose.measureHinge(); }
    this.hR = reachOf(this.hero);
    this.hero.heading = pl.heading;
    // the camera stands back on the lawn, side on to the carry: you and the friend left and right, the pool beyond
    if (!this.noCamera) {
      this.camPos = this.mid.clone().addScaledVector(this.rad, 4.2).addScaledVector(this.tan, 0.6).setY(this.F.h + 1.7);
      this.camLook = this.mid.clone().addScaledVector(this.rad, -1.1).setY(this.F.h + 0.75);
      pl.camOverride = { pos: this.camPos, look: this.camLook };
    }
    const t = this.t;
    this.say(this.hero.holder, this.hTop, '축하해!', t + 0.1);
    this.say(this.f.holder, this.fTop, '축하해!', t + 0.1);
    return true;
  }

  go(state) { this.state = state; this.st = 0; }

  say(holder, top, text, from, dur = lineTime(text)) { this.bubbles?.add(holder, top, text, from, from + dur); }

  // the carried student's hips are at `hips` (world), tipped back `pitch` from upright, facing `yaw`, rolled `roll`
  // (about their own forward axis); `hip` is where the hips sit in the holder's frame for the clip playing
  carry(hips, yaw, pitch, roll, hip) {
    const h = this.b.holder;
    _q.setFromAxisAngle(_Y, yaw);
    _q2.setFromAxisAngle(_Z, roll); _q.multiply(_q2);
    _q2.setFromAxisAngle(_X, -pitch); _q.multiply(_q2);
    h.quaternion.copy(_q);
    h.position.copy(hip).applyQuaternion(_q).negate().add(hips);
  }

  // active: walking (not the title card or the bird's-eye view); focus: what the view centres on (main.js)
  update(dt, t, active, focus = this.player.pos) {
    this.t = t; this.dt = dt;
    const pl = this.player, b = this.b, f = this.f, F = this.F;
    const far = this.distTo(this.spot);
    this.splash.update(dt);
    if (this.wet > 0 && (this.state === 'rest' || this.state === 'idle')) this.setWet(Math.max(0, this.wet - dt / 90));
    // far from the view: out of the scene, nothing to do (the mixers rest too)
    const visible = Math.hypot(focus.x - this.spot.x, focus.z - this.spot.z) < 190;
    for (const a of [b, f]) {
      if (visible && !a.holder.parent) this.scene.add(a.holder);
      else if (!visible && a.holder.parent) this.scene.remove(a.holder);
    }
    if (!visible && this.state === 'idle') return;
    this.bones.feet.forEach((x, i) => { x.position.copy(this.footRest[i].p); x.quaternion.copy(this.footRest[i].q); });
    if (pl.scripted && this.state !== 'idle' && this.state !== 'rest' && (far > 12 || pl.actor !== this.hero)) { this.abort(); return; }
    this.st += dt;
    let s = this.st;
    const tanYaw = Math.atan2(this.tan.x, this.tan.z);

    switch (this.state) {
      case 'idle': {
        // chatting; turn to you as you come up, and tell you
        const near = active && far < SAY_NEAR;
        this.turn(b, near ? this.headingTo(b.holder.position, pl.pos) : this.headingTo(b.holder.position, f.holder.position), dt);
        this.turn(f, near ? this.headingTo(f.holder.position, pl.pos) : this.headingTo(f.holder.position, b.holder.position), dt);
        if (near && !this.said) {
          this.said = true;
          this.say(b.holder, this.bTop, '나 오늘 생일이야!', t + 0.3);
          this.wave(b, t + 0.3);
        }
        if (!active || far > RESET_FAR) this.said = false;
        break;
      }
      case 'gather': {
        // you and the friend take your places at their feet and behind them; they turn round, puzzled
        const hDone = this.walk(this.hero, this.feetEnd, dt, 1.4);
        if (hDone) this.turn(this.hero, tanYaw + Math.PI, dt, 8);
        const fDone = this.walk(f, this.headEnd, dt, 1.0);
        if (fDone) this.turn(f, tanYaw, dt, 8);
        this.turn(b, tanYaw, dt, 4);
        const ready = hDone && fDone && Math.abs(wrapAngle(this.hero.heading - tanYaw - Math.PI)) < 0.1 && Math.abs(wrapAngle(f.heading - tanYaw)) < 0.1;
        if (ready && s > 2.2 && !gesturing(b)) {
          this.go('take');
          this.say(this.anchor, this.bTop, '살살 던져~!', t + 0.4, 1.4);
          this.yaw0 = b.heading;
          b.holder.updateMatrixWorld(true);
          this.stand = this.bones.feet.map((x) => x.getWorldPosition(new THREE.Vector3()));
          // their arms as the clip has them now (own frame): the shoulder to the wrist, and the arm's length
          this.arm0 = this.armsOf(b, this.bPose);
          this.fArm0 = this.armsOf(f, this.fPose);
          this.hips0 = this.hipIdle.clone().applyAxisAngle(_Y, tanYaw).add(this.spot);
          this.hips1 = this.mid.clone().setY(F.h + CARRY_H);
          this.hR = reachOf(this.hero);
        }
        break;
      }
      case 'take': {
        // their arms go up in front of them and on over their head, back to the friend's hands (who reaches for
        // the wrists once they are over); you squat down to their ankles
        this.tip = TIP * smootherstep((s - TIP_AT) / 0.6);
        this.pose(this.tipped(_v), this.yaw0 + wrapAngle(tanYaw - this.yaw0) * smoothstep(s / 0.3), this.tip, 0, 0);
        this.armsUp = smoothstep(s / 0.15);
        this.legW = smoothstep(s / 0.3);
        this.fW = smoothstep((s - REACH_AT - 0.45 * REACH_T) / (0.55 * REACH_T));      // (the hands closing; the arms: reachUp)
        this.hW = smoothstep((s - SQUAT_AT - 0.35) / 0.5);
        if (s > TAKE_T) this.go('lift');
        break;
      }
      case 'lift': {
        // laid over backwards as you stand up with the ankles: the hips sink between the two pairs of hands, and the
        // friend steps back with the wrists
        const u = smoothstep(s / LIFT_T);
        this.pose(this.tipped(_v).lerp(this.hips1, u), tanYaw, this.tip + (PITCH - this.tip) * u, 0, smoothstep(s / (LIFT_T - 0.15)));
        this.hold = HOLD_TAKE + (HOLD_LOW - HOLD_TAKE) * smoothstep((s - 0.3) / 0.9);
        if (s > LIFT_T + 0.25) { this.go('swing'); this.counted = 0; }
        break;
      }
      case 'swing': {
        // 하나, 둘, 셋: out and in over the wall; from the third swing out, a heave in and up that ends at the
        // speed they fly off with
        const w = 2 * Math.PI / SWING_T, tH = 2.25 * SWING_T;
        const at = (x, up) => new THREE.Vector3().copy(this.mid).addScaledVector(this.rad, -x).setY(F.h + CARRY_H + up);
        let hips, roll;
        if (s < tH) {
          const amp = SWING_A * (0.7 + 0.3 * Math.min(1, s / (2 * SWING_T)));
          const x = -amp * Math.sin(w * s);                       // + towards the pool: back first
          hips = at(x, 0.9 * x * x + 0.04 * s);
          roll = -0.25 * x;
          this.dip = 0.05 * (1 - (x / SWING_A) ** 2);           // knees give as the weight comes through the bottom
        } else {
          if (!this.p0) {
            this.pB = at(-SWING_A, 0.9 * SWING_A * SWING_A + 0.04 * tH);
            this.p0 = at(HEAVE_X, HEAVE_Y);
            this.v0 = new THREE.Vector3((this.land.x - this.p0.x) / FLY_T,
              (this.land.y + 0.12 - this.p0.y + 0.5 * G * FLY_T * FLY_T) / FLY_T, (this.land.z - this.p0.z) / FLY_T);
          }
          const k = Math.min(1, (s - tH) / HEAVE_T), k2 = k * k, k3 = k2 * k;
          hips = this.pB.clone().multiplyScalar(2 * k3 - 3 * k2 + 1).addScaledVector(this.p0, 3 * k2 - 2 * k3)
            .addScaledVector(this.v0, (k3 - k2) * HEAVE_T);
          roll = 0.25 * SWING_A + (-0.25 * HEAVE_X - 0.25 * SWING_A) * smoothstep(k);
          this.dip = 0.1 * Math.sin(Math.PI * Math.min(1, k * 1.6)) * (1 - k);   // down into the heave, up with it
        }
        this.pose(hips, tanYaw, PITCH, roll, 1);
        const peaks = [0.75 * SWING_T, 1.75 * SWING_T, tH + HEAVE_T];   // 「하나」「둘」 at the swings in, 「셋」 as they let go
        if (this.counted < 3 && s >= peaks[this.counted] - 0.12) {
          const word = ['하나!', '둘!', '셋!'][this.counted];
          this.say(f.holder, this.fTop, word, t, 0.75);
          this.say(this.hero.holder, this.hTop, word, t, 0.75);
          this.counted++;
        }
        if (s >= tH + HEAVE_T) {
          this.go('fly');
          this.releaseHands();
        }
        break;
      }
      case 'fly': {
        const hips = _v.copy(this.p0).addScaledVector(this.v0, s);
        hips.y -= 0.5 * G * s * s;
        const u = smoothstep(s / 0.7);
        this.pose(hips, tanYaw + 0.35 * u, PITCH + 0.55 * u, -0.25 * HEAVE_X + 0.5 * u, 1);
        this.armsUp = 1;
        if (hips.y <= this.land.y + 0.12) {
          this.go('water');
          this.p0 = null;
          play(b, 'sit', { fade: 0.25 });
          this.hit = hips.clone();
          const dir = this.v0.clone().setY(0).normalize();
          this.splash.burst(hips.x, this.land.y, hips.z, dir);
          this.onSplash?.(hips);        // (audio.js)
          this.water?.splash(hips.x, hips.z, 0.3, 0.5);        // (0.3 m: as steep as the jet's rings, and wider)
          this.setWet(1);
          this.say(this.anchor, this.bTop, '아~ 시원하다!', t + 0.55);
          this.say(f.holder, this.fTop, '생일 축하해~!', t + 1.5);
          this.say(this.hero.holder, this.hTop, '생일 축하해~!', t + 1.5);
          this.wave(f, t + 1.45);
          this.wave(this.hero, t + 1.7, 0.9);
          const len = this.arm0[0].len;
          this.inWater = this.armAt.map((x, i) => {
            const d = x.v.clone(), p = x.p.clone(), sg = this.armSide(i);
            d.x *= sg; p.x *= sg;
            return [{ t: 0, d: d.normalize(), l: Math.min(1, x.v.length() / len), p }, ...IN_WATER];
          });
        }
        break;
      }
      case 'water': {
        // down onto the pool's floor, then sitting up facing the two of you
        const sink = smoothstep(s / 0.3), up = smoothstep((s - 0.25) / 0.8);
        const hips = _v.copy(this.hit).setY(this.land.y + 0.12 + (this.floorY + this.hipSit.y * 0.4 - this.land.y - 0.12) * sink);
        const out = Math.atan2(this.rad.x, this.rad.z);
        const yaw = tanYaw + 0.35 + wrapAngle(out - tanYaw - 0.35) * up;
        // (the legs go from ours to the 'sit' clip's under the splash)
        this.pose(hips, yaw, (PITCH + 0.55) * (1 - up) + 0.12 * up, 0.25 * (1 - up), 1, _w.copy(this.hipIdle).lerp(this.hipSit, Math.min(1, s / 0.25)));
        this.legW = 1 - smoothstep(s / 0.25);
        this.armsUp = 1 - smoothstep((s - WATER_DOWN[0]) / (WATER_DOWN[1] - WATER_DOWN[0]));
        if (s > 3.4) {
          this.go('stand');
          this.armsUp = 0;
          play(b, 'idle', { fade: 0.6 });
          this.from = { hips: hips.clone(), yaw };
        }
        break;
      }
      case 'stand': {
        const u = smoothstep(s / 0.7);
        const hips = _v.copy(this.from.hips).setY(this.from.hips.y + (this.floorY + this.hipIdle.y - this.from.hips.y) * u);
        const hip = _w.copy(this.hipSit).lerp(this.hipIdle, smoothstep(s / 0.6));
        this.carry(hips, this.from.yaw, 0.12 * (1 - u), 0, hip);
        if (s > 0.75) {
          this.go('wade');
          b.heading = this.from.yaw;
          b.holder.quaternion.setFromAxisAngle(_Y, b.heading);
          b.holder.position.set(hips.x - this.hipIdle.x, this.floorY, hips.z - this.hipIdle.z);
          const r = this.C.clone().setY(0), p = b.holder.position.clone().setY(0);
          this.wadeTo = this.C.clone().addScaledVector(p.sub(r).normalize(), F.r - 0.3).setY(this.floorY);
        }
        break;
      }
      case 'wade': {
        b.holder.position.y = this.floorY;
        if (this.walk(b, this.wadeTo, dt, 0.9)) {
          this.go('climb');
          this.climbFrom = b.holder.position.clone();
          const d = this.climbFrom.clone().sub(this.C).setY(0).normalize();
          this.climbTo = this.C.clone().addScaledVector(d, this.F.rim + 0.45).setY(F.h);
        }
        break;
      }
      case 'climb': {
        // a step up onto the wall and down onto the flagstones
        const u = smoothstep(s / 0.9);
        b.holder.position.lerpVectors(this.climbFrom, this.climbTo, u);
        b.holder.position.y += Math.sin(Math.PI * Math.min(1, s / 0.9)) * 0.42;
        locomotion(b, 0.7);
        if (s > 0.9) {
          this.go('back');
          this.say(b.holder, this.bTop, '고마워!', t + 0.6);
        }
        break;
      }
      case 'back': {
        const there = this.walk(b, this.spot, dt, 1.1);
        b.holder.position.y = F.h;
        if (there) this.turn(b, this.headingTo(b.holder.position, this.hero.holder.position), dt, 6);
        if (there && s > 2.4) this.finish();
        break;
      }
      case 'rest': {
        // back to chatting once you have gone (and come back another time)
        this.turn(b, this.headingTo(b.holder.position, f.holder.position), dt, 3);
        this.turn(f, this.headingTo(f.holder.position, b.holder.position), dt, 3);
        if (!active || far > RESET_FAR) { this.state = 'idle'; this.said = false; }
        break;
      }
    }

    const st = this.state, holding = st === 'take' || st === 'lift' || st === 'swing';
    s = this.st;                // (the state may have just changed)
    if (st === 'water' && s > 0.4) {
      // turn to watch the pool
      this.turn(f, this.headingTo(f.holder.position, b.holder.position), dt, 3);
      this.turn(this.hero, this.headingTo(this.hero.holder.position, b.holder.position), dt, 3);
    }
    if (!holding) {
      this.fPose.palm = this.hPose.palm = null;
      // let go: the arms come down
      const k = Math.min(1, dt * 4);
      this.fW -= this.fW * k; this.hW -= this.hW * k;
      if (this.follow && this.fT) {
        // (on with the body they let go of, slowing)
        for (const p of [...this.fT, ...this.hT]) p.addScaledVector(this.follow, dt);
        this.follow.multiplyScalar(Math.exp(-dt * 14));
      }
    }
    // the friend backs away with the wrists as the body is laid over (before the mixers: it sets the walk)
    if (st === 'lift') this.backWith(f, dt);
    else if (holding) locomotion(f, 0);
    if (holding) locomotion(this.hero, 0);

    this.startWaves(t);
    // animate (the walker's own mixer too while the scene has it), then our poses on top
    if (visible) { b.mixer.update(dt); f.mixer.update(dt); }
    if (pl.scripted && this.hero) {
      pl.heading = this.hero.heading ?? pl.heading;
      this.hero.mixer.update(dt);
    }
    // (the collars and the arms as the clips have them, before the shoulders are read)
    this.bPose.release(); this.fPose.release(); this.hPose.release();
    b.holder.updateMatrixWorld(true);
    if (this.legW > 0.001) this.legsTo();
    if (this.armsUp > 0.01) this.cheerArms(t, dt, holding);
    // the carriers: bodies to where the hands reach on planted feet, then the hands round the wrists / the ankles
    const raw = holding ? this.grips() : null;
    const a = 1 - Math.exp(-dt * (holding ? 30 : 5));
    const settle = (cur, want) => { for (const k in cur) cur[k] += (want[k] - cur[k]) * a; };
    settle(this.fSt, !holding ? REST : st === 'lift' ? { ...REST, lean: this.leanFor(raw.f[0].p.y - f.holder.position.y) } : this.crouchTo(f, this.fR, raw.f.map((g) => g.p), st === 'take' ? this.fW : 1));
    this.fStance.apply(this.fSt);
    if (this.hero) {
      settle(this.hSt, holding ? this.crouchTo(this.hero, this.hR, raw.h.map((g) => g.p), st === 'take' ? smoothstep((s - SQUAT_AT) / 0.75) : 1) : REST);
      this.hStance.apply(this.hSt);
    }
    if (holding) {
      this.fG = this.match(f, this.fPose, raw.f);
      this.hG = this.match(this.hero, this.hPose, raw.h);
      this.fH = this.fG.map((g, i) => this.elbowFor(f, this.fPose, i, g.w));
      this.hH = this.hints(this.hero, this.hPose);
      this.easeWrists(this.fPose, this.fG, this.fH);
      this.easeWrists(this.hPose, this.hG, this.hH);
      this.fT = this.fG.map((g) => g.w);
      this.hT = this.hG.map((g) => g.w);
    }
    if (this.fT && (st === 'take' || this.fW > 0.01 || this.hW > 0.01)) {
      if (st === 'take') this.reachUp(s); else this.fPose.apply(this.fT, this.fH, this.fW, 0, true);
      this.fHands.grip(this.fG, this.fW);
      if (this.hero) { this.hPose.apply(this.hT, this.hH, this.hW, 0, true); this.hHands.grip(this.hG, this.hW); }
    } else if (this.fT) {
      // (once: the fingers are the clips' again, a wave opens them)
      this.fHands.grip(null, 0);
      if (this.hero) this.hHands.grip(null, 0);
      this.fT = null;
    }
    // held by the wrists, their own hands close loosely; open again in the air
    const loose = this.fW > 0.01 ? 0.6 * this.fW : 0;
    if (loose || this.bLoose) for (let i = 0; i < 2; i++) this.bHands.curl(i, loose);
    this.bLoose = loose;
    // the bubble anchor: over the head
    const head = this.bones.head.getWorldPosition(_v);
    this.anchor.position.set(head.x, head.y + 0.2 - this.bTop, head.z);
  }

  // the birthday student's body: hips at `hips` (world), facing `yaw`, tipped back `pitch`, rolled `roll`; u: the
  // soles from where they stood (0) to where they are carried (1)
  pose(hips, yaw, pitch, roll, u, hip = this.hipIdle) {
    this.carry(hips, yaw, pitch, roll, hip);
    (this.bp ||= { hips: new THREE.Vector3() }).hips.copy(hips);
    Object.assign(this.bp, { yaw, roll, u });
    if (this.state !== 'water') this.legW = Math.max(this.legW, 0.001);
  }

  // their hips once tipped back by this.tip about the heels (out)
  tipped(out) {
    const h = this.hips0.y - this.F.h;
    return out.copy(this.hips0).addScaledVector(this.tan, -h * Math.sin(this.tip)).setY(this.F.h + h * Math.cos(this.tip));
  }

  // the legs by two-bone IK to the soles' places, knees the way the body faces (up, once it is tipped back). The
  // rig's feet are IK controls under Root, not children of the shins: each foot is put on the end of its shin as at
  // rest, or the skin would stretch from the knee to where the clip left the foot
  legsTo() {
    const bn = this.bones, { hips, yaw, roll, u } = this.bp, w = this.legW;
    const fr = new THREE.Quaternion().setFromAxisAngle(_Y, yaw).multiply(_q2.setFromAxisAngle(_Z, roll));
    const pole = new THREE.Vector3(0, 0, 1).applyQuaternion(this.b.holder.quaternion);
    const J = new THREE.Vector3(), K = new THREE.Vector3(), E = new THREE.Vector3(), kq = new THREE.Quaternion(), fq = new THREE.Quaternion();
    for (let i = 0; i < 2; i++) {
      const thigh = bn.thighs[i], knee = bn.knees[i], foot = bn.feet[i], { off, rel } = this.footOnShin[i];
      E.set(this.legSide[i] * 0.1, LEG_UP, LEG_OUT).applyQuaternion(fr).add(hips);
      E.lerpVectors(this.stand[i], E, u);
      thigh.getWorldPosition(J); knee.getWorldPosition(K);
      const l1 = J.distanceTo(K), l2 = off.length() * l1 / knee.position.length();
      twoBone(J, E, l1, l2, pole, K);
      aimAxis(thigh, this.kneeAxis[i], K.sub(J).normalize(), w);
      knee.getWorldPosition(K);
      aimAxis(knee, _w.copy(off).normalize(), E.sub(K).normalize(), w);
      knee.getWorldQuaternion(kq);
      foot.position.copy(foot.parent.worldToLocal(_w.copy(off).applyQuaternion(kq).add(K)));
      foot.parent.getWorldQuaternion(fq);
      foot.quaternion.copy(fq.invert().multiply(kq.multiply(rel)));   // (kq is spent here)
      foot.updateWorldMatrix(false, true);
    }
  }

  // what the hands close round on the carried body: the friend's the raised wrists (just below the hands), yours the
  // shins (this.hold). Each: a point on the limb's axis, the axis and the limb's radius
  grips() {
    const bn = this.bones, P = (o) => o.getWorldPosition(new THREE.Vector3());
    return {
      f: [0, 1].map((i) => {
        const p = P(bn.wrists[i]), axis = p.clone().sub(P(this.elbows[i])).normalize();
        return { p: p.addScaledVector(axis, -0.03), axis, r: 0.035 };
      }),
      h: [0, 1].map((i) => {
        const k = P(bn.knees[i]), e = P(bn.feet[i]);
        return { p: k.clone().lerp(e, this.hold), axis: e.sub(k).normalize(), r: 0.05 };
      }),
    };
  }

  // how far a carrier leans forward for hands at height y over their feet: a little for a carry at the waist, well
  // over for the legs of someone standing (the squat does the rest)
  leanFor(y) { return 0.15 * smoothstep((1.35 - y) / 0.4) + 0.6 * smoothstep((0.9 - y) / 0.5); }

  // the stance (armpose.js Stance) that brings carrier a's hands to the two points T on planted feet, k of the way:
  // lean by the height, hips towards the points (forward and across), and as deep a squat as the arms still need
  crouchTo(a, R, T, k) {
    const p = a.holder.position, yaw = a.heading, fx = Math.sin(yaw), fz = Math.cos(yaw), sx = fz, sz = -fx;
    const mx = (T[0].x + T[1].x) / 2 - p.x, my = (T[0].y + T[1].y) / 2 - p.y, mz = (T[0].z + T[1].z) / 2 - p.z;
    const along = mx * fx + mz * fz, lat = mx * sx + mz * sz;
    const mine = R === this.hR, take = this.state === 'take';
    let lean = this.leanFor(my), out = R.fwd + R.spine * Math.sin(lean);
    const sway = THREE.MathUtils.clamp(0.6 * lat, -0.18, 0.18);
    const side = THREE.MathUtils.clamp(0.8 * (lat - sway) / R.spine, -0.35, 0.35);
    const l = Math.abs(lat - sway - R.spine * Math.sin(side)) + Math.max(0, T[0].distanceTo(T[1]) / 2 - R.half);
    // the arms further out than they would hang, or they fold up; what the hips cannot make up the back does, leaning
    // away from hands that come in close (the throw)
    const gap = (mine ? HERO_GAP : take ? 0.3 : FRIEND_GAP) + (take ? 0 : GAP_UP * smoothstep((my - 0.85) / 0.3));
    const off = along - gap - out, fwd = THREE.MathUtils.clamp(off, -0.12, 0.12);
    if (off < fwd) {
      lean = Math.max(-LEAN_BACK, lean + (off - fwd) / R.spine);
      out = R.fwd + R.spine * Math.sin(lean);
    }
    const hz = along - out - fwd, reach = 0.93 * R.arm;
    const top = R.h - R.spine * (1 - Math.cos(lean));
    const dip = this.state === 'swing' ? this.dip || 0 : 0;
    const drop = THREE.MathUtils.clamp(top - my - Math.sqrt(Math.max(0.01, reach * reach - hz * hz - l * l)), 0, 0.68) + dip;
    return { drop: drop * k, lean: lean * k, side: side * k, sway: sway * k, fwd: fwd * k };
  }

  // the friend, holding the wrists, steps back to where the hands reach them with easy arms (facing the same way)
  backWith(a, dt) {
    const T = this.bones.wrists.map((x) => x.getWorldPosition(new THREE.Vector3())), R = this.fR, p = a.holder.position;
    const mx = (T[0].x + T[1].x) / 2, my = (T[0].y + T[1].y) / 2 - p.y, mz = (T[0].z + T[1].z) / 2;
    const lean = this.leanFor(my), dy = R.h - R.spine * (1 - Math.cos(lean)) - my, reach = 0.93 * R.arm;
    const hz = Math.min(FRIEND_GAP, Math.sqrt(Math.max(0.01, reach * reach - dy * dy)));
    const want = (mx - this.spot.x) * this.tan.x + (mz - this.spot.z) * this.tan.z - hz - R.fwd - R.spine * Math.sin(lean);
    const now = (p.x - this.spot.x) * this.tan.x + (p.z - this.spot.z) * this.tan.z;
    const go = THREE.MathUtils.clamp(want - now, -1.6 * dt, 0.4 * dt);      // (a little in again, were the arms to come up short)
    p.addScaledVector(this.tan, go);
    const v = go / Math.max(dt, 1e-4);
    locomotion(a, Math.abs(v) > 0.08 ? Math.sign(v) * Math.max(0.5, Math.abs(v)) : 0);
  }

  // the carrier's two hands (L, R) on the two grips, uncrossed. Each hand lies across its limb, outside it with the
  // palm in (towards the other hand; palm down when the two are one above the other), so the curled fingers hook
  // under. The further the arm comes along the limb, the more the hand lies along it, as far as a wrist bends: w where the wrist goes, h the way the hand points, n the way the palm faces
  match(a, pose, two) {
    a.holder.updateMatrixWorld(true);
    const x = (p) => a.holder.worldToLocal(p.clone()).x;
    const sh = pose.arms.map((arm) => arm.up.getWorldPosition(new THREE.Vector3()));
    const [p, q] = (x(two[0].p) > x(two[1].p)) === (x(sh[0]) > x(sh[1])) ? two : [two[1], two[0]];
    const held = (pose.palm ||= [null, null]);
    const one = (g, o, s, i) => {
      const h = g.p.clone().sub(s).normalize(), c = h.dot(g.axis);
      h.addScaledVector(g.axis, -c).normalize();
      const n = new THREE.Vector3().crossVectors(g.axis, h);
      h.addScaledVector(g.axis, 0.9 * c).normalize();
      if (n.dot(_v.copy(o.p).sub(g.p).normalize()) - 0.5 * n.y < 0) n.negate();
      // (from how it held a frame ago: no turning over in the swing, and no faster than a hand turns)
      if (held[i]) {
        if (this.state === 'swing' && n.dot(held[i]) < 0) n.negate();
        const was = held[i].addScaledVector(h, -held[i].dot(h)).normalize();
        const a = Math.atan2(_w.crossVectors(was, n).dot(h), was.dot(n)), most = PALM_TURN * this.dt;
        if (Math.abs(a) > most) n.copy(was).applyAxisAngle(h, Math.sign(a) * most);
      }
      held[i] = n.clone();
      return { w: g.p.clone().addScaledVector(n, -g.r).addScaledVector(h, -PALM), h, n, g };
    };
    return [one(p, q, sh[0], 0), one(q, p, sh[1], 1)];
  }

  // hands that would bend further on their forearms than a wrist goes, turned towards the forearm on what they hold (G:
  // match's, H: the elbows' poles). The wrist moves with the hand, and the elbow with it: three rounds
  easeWrists(pose, G, H) {
    const S = new THREE.Vector3(), E = new THREE.Vector3(), K = new THREE.Vector3(), ax = new THREE.Vector3();
    G.forEach((x, i) => {
      const arm = pose.arms[i];
      arm.up.getWorldPosition(S); arm.low.getWorldPosition(E); arm.wrist.getWorldPosition(K);
      const l1 = S.distanceTo(E), l2 = E.distanceTo(K);
      for (let k = 0; k < 3; k++) {
        twoBone(S, x.w, l1, l2, H[i], E);
        const fore = K.copy(x.w).sub(E).normalize(), a = fore.angleTo(x.h) - WRIST_MAX;
        if (a <= 0) break;
        _q.setFromAxisAngle(ax.crossVectors(x.h, fore).normalize(), a);
        x.h.applyQuaternion(_q); x.n.applyQuaternion(_q);
        x.w.copy(x.g.p).addScaledVector(x.n, -x.g.r).addScaledVector(x.h, -PALM);
      }
    });
  }

  // elbows down, out and a little back
  hints(a, pose) {
    const sideW = new THREE.Vector3(1, 0, 0).applyQuaternion(a.holder.quaternion), back = new THREE.Vector3(0, 0, -1).applyQuaternion(a.holder.quaternion);
    const sL = Math.sign(a.holder.worldToLocal(pose.arms[0].up.getWorldPosition(new THREE.Vector3())).x) || 1;
    return [1, -1].map((g) => new THREE.Vector3(0, -1, 0).addScaledVector(sideW, g * sL * 0.7).addScaledVector(back, 0.35));
  }

  // let go: the hands follow through towards the pool as the arms come down
  releaseHands() {
    this.fT = this.fT.map((p) => p.clone());
    this.hT = this.hT.map((p) => p.clone());
    this.follow = this.v0.clone();
  }

  // +1 when arm i (0 = L) is on the figure's own +x side, else -1 (one rig: the same for all three)
  armSide(i) { return i ? -this.sideL : this.sideL; }

  // a person's arms now, in their own frame: the wrist from the shoulder, and the arm's length
  armsOf(a, pose) {
    a.holder.updateMatrixWorld(true);
    return pose.arms.map((arm) => {
      const [sh, el, w] = [arm.up, arm.low, arm.wrist].map((x) => a.holder.worldToLocal(x.getWorldPosition(new THREE.Vector3())));
      return { w: w.clone().sub(sh), len: sh.distanceTo(el) + el.distanceTo(w) };
    });
  }

  // an arm going up from w0 to w1 (wrists from the shoulder, own frame), a of the way: round the shoulder the way an
  // arm goes up, in front of the body (a straight line, or the bones' own turns, would take it out sideways or up behind
  // the back). The elbow gives a little on the way; it points behind the arm as it goes: back, down, then forward
  swingUp(w0, w1, len, a, sg, loc, pole) {
    const A0 = Math.atan2(w0.z, -w0.y);
    let A1 = Math.atan2(w1.z, -w1.y);
    if (A1 < A0) A1 += 2 * Math.PI;
    const A = A0 + (A1 - A0) * a, bow = Math.sin(Math.PI * a);
    const r = (Math.hypot(w0.y, w0.z) * (1 - a) + Math.min(len, Math.hypot(w1.y, w1.z)) * a) * (1 - 0.07 * bow);
    loc.set(w0.x + (w1.x - w0.x) * a + sg * 0.03 * bow, -r * Math.cos(A), r * Math.sin(A));
    return pole.set(sg * (0.25 + 0.35 * a), -Math.sin(A), -Math.cos(A)).normalize();
  }

  // the way carrier a's elbow points for a hand at p (world): behind the arm, and out
  elbowFor(a, pose, i, p) {
    const h = a.holder, v = h.worldToLocal(p.clone()).sub(h.worldToLocal(pose.arms[i].up.getWorldPosition(new THREE.Vector3())));
    const A = Math.atan2(v.z, -v.y);
    return new THREE.Vector3(this.armSide(i) * 0.6, -Math.sin(A), -Math.cos(A)).normalize().applyQuaternion(h.quaternion);
  }

  // the friend's hands up to the wrists over their own head, one a little before the other
  reachUp(s) {
    const pose = this.fPose, h = this.f.holder;
    for (let i = 0; i < 2; i++) {
      const u = (s - REACH_AT - 0.06 * i) / REACH_T;
      const sh = h.worldToLocal(pose.arms[i].up.getWorldPosition(new THREE.Vector3()));
      const to = h.worldToLocal(this.fT[i].clone()).sub(sh), loc = new THREE.Vector3(), pole = new THREE.Vector3();
      this.swingUp(this.fArm0[i].w, to, this.fArm0[i].len, smootherstep(u), this.armSide(i), loc, pole);
      pose.applyArm(i, h.localToWorld(loc.add(sh)), pole.applyQuaternion(h.quaternion), smoothstep(u / 0.15), true);
    }
  }

  // the carried student's arms (in their own frame): raised in front of them and over their head to the friend's hands,
  // straight out while held, flung about a little once let go, and in the pool as IN_WATER has them
  cheerArms(t, dt, held) {
    const pose = this.bPose, h = this.b.holder, st = this.state, s = this.st;
    if (!pose.ok) return;
    for (let i = 0; i < 2; i++) {
      const sg = this.armSide(i), ph = i * 1.9, at = this.armAt[i], len = this.arm0[i].len;
      const sh = h.worldToLocal(pose.arms[i].up.getWorldPosition(new THREE.Vector3()));
      if (st === 'take') {
        // (the second arm a little after the first)
        this.swingUp(this.arm0[i].w, _v.copy(ARM_BACK).setX(sg * ARM_BACK.x), len, smootherstep((s - 0.05 * i) / RAISE_T), sg, at.v, at.p);
      } else if (st === 'water') {
        // one arm a little ahead of the other, and not quite as high
        const k = along(this.inWater[i], s - 0.08 * i * smoothstep(s / 0.5), _at);
        const on = smoothstep((s - CHEER[0]) / 0.2) * (1 - smoothstep((s - CHEER[1] + 0.3) / 0.3));
        const l = len * (k.l - 0.01 - on * 0.09 * (0.5 - 0.5 * Math.cos((s - CHEER[0]) * 13 + 0.5 * i)));
        at.v.copy(k.d).multiplyScalar(l);
        at.v.x += on * 0.04 * i; at.v.y -= on * 0.03 * i;
        at.v.x *= sg;
        at.p.copy(k.p); at.p.x *= sg;
      } else {
        // (eased towards, so that nothing jumps where one part of the scene hands over to the next)
        if (held) {
          const up = st === 'lift' ? smoothstep(s / LIFT_T) : 1;       // up and back, then straight out
          _v.set(sg * (ARM_BACK.x + 0.12 * up), ARM_BACK.y + 0.09 * up, ARM_BACK.z + 0.37 * up);
        } else _v.set(sg * (0.24 + 0.07 * Math.sin(t * 7 + ph)), 0.46 + 0.04 * Math.sin(t * 6.3 + ph), 0.12 + 0.12 * Math.cos(t * 7 + ph));
        const k = 1 - Math.exp(-dt * 14);
        at.v.lerp(_v.setLength(Math.min(len, _v.length())), k);
        at.p.lerp(_v.set(sg * 0.6, 0, 0.8), k);
      }
      pose.applyArm(i, h.localToWorld(at.v.clone().add(sh)), at.p.clone().applyQuaternion(h.quaternion), this.armsUp, true);
    }
  }

  // somebody waves (wave.js) from `at` on
  wave(a, at, rate = 1) { this.waves.push({ a, at, rate }); }

  startWaves(t) {
    this.waves = this.waves.filter(({ a, at, rate }) => {
      if (t < at) return true;
      play(a, 'emote-yes', { once: true, fade: 0.25, speed: rate });
      return false;
    });
  }

  finish() {
    this.go('rest');
    const pl = this.player;
    this.waves.length = 0;
    Object.assign(this.hSt, REST); Object.assign(this.fSt, REST);
    this.hStance.apply(); this.fStance.apply();
    this.hHands.grip(null, 0); this.fHands.grip(null, 0); this.bHands.grip(null, 0);
    pl.scripted = false;
    pl.camOverride = null;
    pl.speed = 0;
    pl.heading = this.hero.heading;
    pl.pos.y = this.F.h;
    const open = this.ui?.memoryOpen || this.ui?.mapOpen || !document.getElementById('pause')?.hidden;
    if (!open) pl.enabled = true;
    play(this.hero, 'idle', { fade: 0.3 });
  }

  // the walker taken elsewhere mid-scene (the map, a memory spot): let go of them and start over
  abort() {
    const pl = this.player;
    pl.scripted = false;
    pl.camOverride = null;
    play(pl.actor, 'idle', { fade: 0 });
    this.reset();
  }
}
