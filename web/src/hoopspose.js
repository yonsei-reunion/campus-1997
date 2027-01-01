// The basketball game's own motions (농구 시합, pickup.js) over the rig's clips, in a form both the game and the 캐릭터
// page (people.js) use: the clips of the game alone (assets/models/people/hoops-*.glb: dribbling, a defender's stance
// and slide, the lay-up, the jump; blender/mocap.py HOOPS), and the arms posed by IK over them (ballpose.js's
// ArmPose · Hands): the dribble, the lay-up and the dunk, the jump for a block, the hand out for a steal, a defender's
// hands. All of it in world space, from the holder's own directions (axesOf), so a person may stand anywhere: on the
// court, or turning on a card of the page.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { aimAxis } from './armpose.js';
import { R, ON, PALM, OPEN, dribblePeriod, bounceDrop } from './ballpose.js';
import { RIM as BASKET } from './ballflight.js';
import { DIM } from './pickuprules.js';
import { versioned } from './util.js';
import { clamp, lerp, smoothstep } from './num.js';

export const HOOPS = { 'rig-umc': 'hoops-umc', 'rig-women': 'hoops-women' };
// the dunk: the take-off this far before the ring (m), the wrist of an arm straight up this far over the ring at the
// top of the jump (m); the ball stays in the hand all the way: carried up and back over the head (the feet at their
// highest `up` s after the take-off), swung forward and down into the ring from `rel` s in `slam` s. `carry` ·
// `cock` · `flush`: the hand's angle from forward (rad, in the plane of the run) at the waist, over the head and at
// the ring.
// Where the hand lets it go: the ball's centre `short` m before the ring's (inside it: the ring is 0.235 m round,
// the ball 0.12) and `sink` m under its plane, going on `drift` m/s as it drops. Not at the ring's centre and under
// it: the shoulder is half a metre under the ring and a quarter before its front, so a wrist that far in took the
// forearm through the front of the ring. Here the arm is all but straight and lies over the front of the ring, the
// wrist a hand's breadth above it.
// Then the same hand takes the front of the ring in `grab` s, in one motion with the swing as a one-handed dunker's
// does: the fingers snap down after the ball (the hand's angle to `snap`), the palm comes down and back onto the ring
// at the speed the swing ended with, and the hand turns up about the ring as the body drops under it. (Before: the
// wrist eased off from a stop, back and then down, the hand held flat: a second motion after the slam.)
// He hangs on it `hang` s, as dunkers do: the body let down
// `sag` m onto the arm and swung `swing` m on under the ring (and `dip` m lower at the bottom of the swing), before he
// lets go and comes down in `fall` s
export const DUNK = { stop: 0.48, over: 0.15, up: 0.36, rel: 0.336, slam: 0.18, grab: 0.12, hang: 0.10, fall: 0.32, sag: 0.165, dip: 0.07, swing: 0.16,
  sink: 0, short: 0.082, drift: 0.7, carry: 0.6, cock: 2.15, flush: 0.25, snap: -0.12, off: 60, offF: -0.05 };
// the dunk's times after the take-off (s) for a lay Y: the ball gone (t1), hanging (t2), letting go (t3), down (t4:
// its time in the air). Y.hang: how long he hangs (0: not at all, the ball knocked off him)
// The ring under a dunk: a sprung one, its front dips under the hand that hangs from it and shakes itself still when
// he lets go.
//  hold   degrees its front is down while he hangs (`take` s to get there, from `lead` s before the ball is through:
//         the arm comes down on its front with the ball)
//  hz, fade  the shake after: its beat, and the seconds it dies to 1/e in
//  lever  m from the hinge to the ring's front, where the hand is; root: m the hinge is out from the board's face
export const RIM = { hold: 4.5, take: 0.12, lead: 0.05, hz: 6.5, fade: 0.17, lever: 0.61, root: 0.04 };
// the ring's dip (rad, the front down) s seconds after the take-off of the dunk Y (a p.lay). A blocked dunk never
// gets to the ring
export function rimDip(Y, s) {
  if (!Y?.dunk) return 0;
  const D = dunkTimes(Y), tc = D.t1 - RIM.lead, A = RIM.hold * Math.PI / 180;
  if (!(D.hang > 0) || s <= tc) return 0;
  if (s < D.t3) return A * smoothstep((s - tc) / RIM.take);
  return A * Math.exp(-(s - D.t3) / RIM.fade) * Math.cos(2 * Math.PI * RIM.hz * (s - D.t3));
}
export function dunkTimes(Y) {
  const hang = Y?.hang ?? DUNK.hang, t1 = DUNK.rel + DUNK.slam, t2 = t1 + (hang > 0 ? DUNK.grab : 0.08), t3 = t2 + hang;
  return { hang, t1, t2, t3, t4: t3 + DUNK.fall };
}
// how far the swing under the ring has gone at s (0..1; 0 without the hang)
export const dunkSwing = (Y, s) => { const D = dunkTimes(Y); return D.hang > 0 ? smoothstep((s - D.t1) / (DUNK.grab + 0.75 * D.hang)) : 0; };
// a lay-up's take-off before the ring, its time in the air; the dunk's (with the hang)
// (top: how far up from the way to the ring the palm of a lay-up faces at the top, rad; flick: how far over level
// its fingers point once the ball is gone)
export const LAY = { stop: 0.95, TJ: 0.62, top: 0.45, flick: 0.3, slip: 1.4, twist: 0.25, dunkTJ: DUNK.rel + DUNK.slam + DUNK.grab + DUNK.hang + DUNK.fall };

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- the clips
let loading = null;
// { rig: { clips: [AnimationClip], meta: {name: {seconds, takeoff, apex, land, rise, speed}} } }, fetched once
export function loadHoops() {
  if (loading) return loading;
  const loader = new GLTFLoader(), out = {};
  loading = Promise.all(Object.entries(HOOPS).map(async ([rig, file]) => {
    try {
      const g = await loader.loadAsync(versioned(`assets/models/people/${file}.glb`));
      let meta = {};
      g.scene.traverse((q) => { if (typeof q.userData?.hoops === 'string') { try { meta = JSON.parse(q.userData.hoops); } catch { /* none */ } } });
      out[rig] = { clips: g.animations, meta };
    } catch (err) { console.warn(`hoops: no ${file}.glb`, err); out[rig] = { clips: [], meta: {} }; }
  })).then(() => out);
  return loading;
}
// the game's clips on one actor (of that rig): its actions, the lay-up's turn and travel taken off
export function addHoops(a, rig) {
  // (the neck and the head as they are before any clip: the body's rest, looking straight ahead)
  a.neckRest = ['Neck', 'Head'].map((n) => a.root.getObjectByName(n)).filter(Boolean).map((b) => ({ b, q: b.quaternion.clone() }));
  if (!rig) return;
  for (const c of rig.clips) a.actions[c.name] = a.mixer.clipAction(c);
  a.holder.updateMatrixWorld(true);
  for (const c of rig.clips) if (c.name === 'b-layup') flatClip(a, c);
}

// the shot's and the lay-up's clips: their takes turn the body 60 ~ 140 degrees as they go up and carry it along
// (the lay-up 2.6 m); here the body keeps facing where the holder faces and stays over it, the lean, the knees and the
// rise kept. Once per clip (the actors of a rig share it): the turn about the up axis and the way along the floor taken
// off Body's keys, measured from the first key; the feet and the knees' pole targets (Root's children like Body, keyed
// where the take put them) moved with the body by the same turn and shift, or they stay behind and the feet stretch
export function flatClip(a, clip) {
  if (clip.userData?.flat) return;
  const body = a.root.getObjectByName('Body');
  if (!body?.parent) return;
  clip.userData = { ...(clip.userData || {}), flat: true };
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(body.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
  const qt = clip.tracks.find((t) => t.name === 'Body.quaternion'), pt = clip.tracks.find((t) => t.name === 'Body.position');
  // per key of Body: the turn taken off (C) and where the body was (P) and is now (P2)
  const turns = [];
  if (qt) {
    const v = qt.values, inv = new THREE.Quaternion().fromArray(v, 0).invert(), q = new THREE.Quaternion(), rel = new THREE.Quaternion();
    for (let i = 0; i < v.length; i += 4) {
      q.fromArray(v, i);
      rel.copy(q).multiply(inv);
      const d = rel.x * up.x + rel.y * up.y + rel.z * up.z, tw = new THREE.Quaternion(up.x * d, up.y * d, up.z * d, rel.w).normalize().invert();
      q.premultiply(tw).toArray(v, i);
      turns.push(tw);
    }
  }
  const P = [], P2 = [];
  if (pt) {
    const v = pt.values, x0 = v[0], y0 = v[1], z0 = v[2];
    for (let i = 0; i < v.length; i += 3) {
      P.push(new THREE.Vector3(v[i], v[i + 1], v[i + 2]));
      const k = (v[i] - x0) * up.x + (v[i + 1] - y0) * up.y + (v[i + 2] - z0) * up.z;
      v[i] = x0 + up.x * k; v[i + 1] = y0 + up.y * k; v[i + 2] = z0 + up.z * k;
      P2.push(new THREE.Vector3(v[i], v[i + 1], v[i + 2]));
    }
  }
  if (!turns.length && !P.length) return;
  // the change at time t (between Body's keys)
  const at = (times, list, t, lerpFn) => {
    if (!list.length) return null;
    let i = 0;
    while (i < times.length - 1 && times[i + 1] <= t) i++;
    if (i >= list.length - 1 || t <= times[i]) return list[Math.min(i, list.length - 1)].clone();
    return lerpFn(list[i].clone(), list[i + 1], (t - times[i]) / (times[i + 1] - times[i]));
  };
  const one = new THREE.Quaternion(), zero = new THREE.Vector3();
  const change = (t) => ({
    C: at(qt?.times || [], turns, t, (x, y, u) => x.slerp(y, u)) || one,
    P: at(pt?.times || [], P, t, (x, y, u) => x.lerp(y, u)) || zero,
    P2: at(pt?.times || [], P2, t, (x, y, u) => x.lerp(y, u)) || zero,
  });
  const x = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const tr of clip.tracks) {
    const m = /^(FootL|FootR|PTL|PTR)\.(position|quaternion)$/.exec(tr.name);
    if (!m) continue;
    const v = tr.values;
    for (let k = 0; k < tr.times.length; k++) {
      const c = change(tr.times[k]);
      if (m[2] === 'position') {
        // (a point carried with the body: about where the body was, turned, to where the body is)
        x.fromArray(v, k * 3).sub(c.P).applyQuaternion(c.C).add(c.P2).toArray(v, k * 3);
      } else q.fromArray(v, k * 4).premultiply(c.C).normalize().toArray(v, k * 4);
    }
  }
}

// where the lay-up's clip is at time t of a lay-up Y ({ tg: s to the take-off, TJ: s in the air }), and how far the
// clip lifts the body by itself then (the holder goes down by it: `lift`, < 0)
export function layClipAt(m, Y, t, tall) {
  // (the dunk: up to the clip's top as the feet rise, held there through the swing and the hang, down as he falls)
  let f = (t - Y.tg) / Y.TJ;
  if (Y.dunk && t >= Y.tg) { const s = t - Y.tg, D = dunkTimes(Y); f = s < DUNK.up ? 0.5 * s / DUNK.up : s < D.t3 ? 0.5 : 0.5 + 0.5 * (s - D.t3) / DUNK.fall; }
  const time = clamp(t < Y.tg ? m.takeoff - (Y.tg - t) : lerp(m.takeoff, m.land, f), 0, m.seconds - 0.02);
  const k = clamp((time - m.takeoff) / (m.land - m.takeoff), 0, 1);
  return { time, lift: -(m.rise || 0) * tall * 4 * k * (1 - k) };
}
// the jump's clip at time t of a jump of jT s in the air (taking off at tc)
export function jumpClipAt(m, t, jT, tall, tc = 0.1) {
  const u = (t - tc) / jT;
  const time = clamp(u < 0 ? m.takeoff - (tc - t) : u < 1 ? lerp(m.takeoff, m.land, u) : m.land + (t - tc - jT), 0, m.seconds - 0.02);
  const k = clamp((time - m.takeoff) / (m.land - m.takeoff), 0, 1);
  return { time, lift: -(m.rise || 0) * tall * 4 * k * (1 - k) };
}

// ---------------------------------------------------------------- heights
// how high the wrists go, the arms straight up (the holder's height and up): the dunk's jump, a ball caught overhead
export const reachOf = (form, a) => ((form.sh[0].y + form.sh[1].y) / 2 + form.A * 0.97) * a.tall;
// the leap: the dunk's, high enough for the ball in the hand to come over the front of the ring (the models' arms
// are short, so the leap is bigger than a real one); a lay-up's, by the one's rebounding
export const dunkH = (reachW) => clamp(DIM.rimZ + DUNK.over - reachW, 0.8, 1.38);
export const layH = (reb) => 0.4 + 0.12 * reb / 100;
// the feet off the floor at u (of the time in the air): a lay-up's arc; the dunk's rise, the top through the swing,
// let down onto the arm as the hand takes the ring (lower still at the bottom of the swing), the hang, the drop
export function layZ(Y, u, dunk) {
  if (u <= 0 || u >= 1) return 0;
  if (!dunk) return Y.H * Math.sin(Math.PI * u);
  const s = u * Y.TJ, D = dunkTimes(Y);
  if (s < DUNK.up) return Y.H * Math.sin(Math.PI / 2 * s / DUNK.up);
  const low = D.hang > 0 ? DUNK.sag * smoothstep((s - D.t1) / (D.t2 - D.t1)) + DUNK.dip * dunkSwing(Y, s) : 0;
  return s < D.t3 ? Y.H - low : (Y.H - low) * (1 - ((s - D.t3) / DUNK.fall) ** 2);
}

// ---------------------------------------------------------------- the arms
// the arm and leg bones turned here after the mixer: three's mixer writes a bone only when its track's value has
// changed, so what was turned is put back to the clip's before the mixer runs again (the feet: Root's children, moved
// too)
export class ArmKeep {
  constructor(root) {
    this.list = ['ShoulderL', 'ShoulderR', 'UpperArmL', 'UpperArmR', 'LowerArmL', 'LowerArmR', 'WristL', 'WristR', 'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR', 'FootL', 'FootR', 'Neck', 'Head']
      .map((n) => root.getObjectByName(n)).filter(Boolean)
      .map((b) => ({ b, clip: b.quaternion.clone(), set: b.quaternion.clone(), pc: b.position.clone(), ps: b.position.clone(), on: false }));
    this.arms = this.list.filter(x => /^(Shoulder|UpperArm|LowerArm|Wrist)/.test(x.b.name));
  }
  // The mixer blends the legs and torso. The arms are posed after it, so carry their last
  // rotations across a gather or landing too. Keep the pose in the player's own frame.
  easeArms(seconds) {
    this.fade = { elapsed: 0, seconds };
    for (const x of this.arms) {
      (x.fromQ ||= new THREE.Quaternion()).copy(x.b.quaternion);
      (x.fromP ||= new THREE.Vector3()).copy(x.b.position);
    }
  }
  armWeight() { return this.fade ? smoothstep(this.fade.elapsed / this.fade.seconds) : 1; }
  blendArms(dt) {
    const f = this.fade;
    if (!f) return 1;
    f.elapsed += dt;
    const w = this.armWeight();
    if (w === 1) this.fade = null;
    else for (const { b, fromQ, fromP } of this.arms) {
      b.quaternion.slerp(fromQ, 1 - w);
      b.position.lerp(fromP, 1 - w);
    }
    return w;
  }
  // When a rebound goes out of reach the target can move by a whole arm in one frame.
  // The shoulders and elbows take at least 0.15 s to swing through a right angle.
  limitSwing(dt) {
    for (const { b, set } of this.arms) {
      const angle = set.angleTo(b.quaternion), max = 10 * dt;
      if (angle > max) b.quaternion.slerp(set, 1 - max / angle);
    }
  }
  restore() {
    for (const x of this.list) {
      if (x.on && x.b.quaternion.equals(x.set) && x.b.position.equals(x.ps)) { x.b.quaternion.copy(x.clip); x.b.position.copy(x.pc); }
      x.on = false;
    }
  }
  capture() { for (const x of this.list) { x.clip.copy(x.b.quaternion); x.pc.copy(x.b.position); } }
  mark() { for (const x of this.list) { x.set.copy(x.b.quaternion); x.ps.copy(x.b.position); x.on = !x.set.equals(x.clip) || !x.ps.equals(x.pc); } }
}

// the neck and the head back towards their rest by k (0..1): no longer the clip's look up at the ring
export function headRest(a, k) {
  if (k <= 1e-3 || !a.neckRest) return;
  for (const x of a.neckRest) { x.b.quaternion.slerp(x.q, k); x.b.updateWorldMatrix(false, true); }
}

// a bone turned by `ang` about a world axis through its head
const _m3 = new THREE.Matrix4(), _m4 = new THREE.Matrix4(), _q3 = new THREE.Quaternion(), _s = new THREE.Vector3();
function turnW(b, axis, ang) {
  b.getWorldQuaternion(_q);
  _q.premultiply(_q3.setFromAxisAngle(axis, ang));
  b.parent.getWorldQuaternion(_q2);
  b.quaternion.copy(_q2.invert().multiply(_q)).normalize();
  b.updateWorldMatrix(false, true);
}
// the legs in the air of a lay-up: the knee of `lead` (the side away from the take-off foot) driven up before the
// body, its shin hanging; the take-off leg (the clip's trails it far back, the shin level) under the body, the knee
// straighter. k: how far (0..1). Each foot (a child
// of Root, not of the shin) kept where it was on its shin
export function legLift(p, X, k, lead = 'R') {
  if (k <= 1e-3) return;
  legTurn(p, X, [[lead, 1.35 * k, 1.75 * k], [lead === 'R' ? 'L' : 'R', 0.3 * k, -0.7 * k]]);
}
// each leg of `legs` ([side, hip, knee] in rad): the thigh turned forward at the hip, the shin back at the knee
function legTurn(p, X, legs) {
  const R = p.a.root, axis = new THREE.Vector3().crossVectors(_v.copy(UP).negate(), X.f).normalize();   // (a leg hanging down turns forward)
  for (const [s, hip, knee] of legs) {
    const up = R.getObjectByName('UpperLeg' + s), lo = R.getObjectByName('LowerLeg' + s), ft = R.getObjectByName('Foot' + s);
    if (!up || !lo || !ft) continue;
    up.updateWorldMatrix(true, true); ft.updateWorldMatrix(true, false);
    const rel = _m3.copy(lo.matrixWorld).invert().multiply(ft.matrixWorld);
    turnW(up, axis, hip);
    turnW(lo, axis, -knee);
    // (the foot: on the shin as before)
    _m4.multiplyMatrices(lo.matrixWorld, rel);
    _m4.premultiply(_m3.copy(ft.parent.matrixWorld).invert());
    _m4.decompose(ft.position, ft.quaternion, _s);
    ft.updateWorldMatrix(false, true);
  }
}

// one hand laid as given (armpose.js Hands.grip for one side): h the way it points, n the way the palm faces (world)
export function layHand(hands, i, h, n, w, curl) {
  if (!hands.ok) return;
  hands.curl(i, curl);
  if (w <= 0.001) return;
  const sd = hands.sides[i];
  _m1.makeBasis(sd.along, sd.palm, _u.crossVectors(sd.along, sd.palm));
  _m2.makeBasis(h, n, _w.crossVectors(h, n));
  _q.setFromRotationMatrix(_m2.multiply(_m1.transpose()));
  sd.wrist.parent.getWorldQuaternion(_q2);
  _q.premultiply(_q2.invert()).normalize();
  if (w >= 0.999) sd.wrist.quaternion.copy(_q); else sd.wrist.quaternion.slerp(_q, w);
  sd.wrist.updateWorldMatrix(false, true);
}

// the holder's own directions in the world: forward (f), towards the right hand (r), and where its feet are (o)
export function axesOf(p) {
  const h = p.a.holder, rs = -p.form.sx;
  h.updateMatrixWorld(true);
  h.getWorldQuaternion(_q);
  const f = new THREE.Vector3(0, 0, 1).applyQuaternion(_q), r = new THREE.Vector3(rs, 0, 0).applyQuaternion(_q);
  f.y = 0; r.y = 0; f.normalize(); r.normalize();
  return { f, r, o: h.getWorldPosition(new THREE.Vector3()) };
}
export const at = (X, f, r, up) => new THREE.Vector3().copy(X.o).addScaledVector(X.f, f).addScaledVector(X.r, r).addScaledVector(UP, up);

// p: { a (actor), form (ballpose BallForm), h (height, m), reachW, t (s into the move), lift, ... } as the game keeps
// its players; X: axesOf(p), floor: the floor's height (world)

// The centre of a ball touching the right palm in its current pose, in world coordinates.
export function palmBall(form) {
  const hand = form.hands.sides[1];
  const q = hand.wrist.getWorldQuaternion(_q);
  return hand.wrist.getWorldPosition(new THREE.Vector3())
    .addScaledVector(_v.copy(hand.along).applyQuaternion(q), PALM)
    .addScaledVector(_v.copy(hand.palm).applyQuaternion(q), ON);
}

// the dribble: the ball down beside the right foot and up into the hand, the hand on it while it is high. p.drib: the
// bounce's phase (0..1, the ball on the floor at 0.5), p.cross: a crossover ({ t, T }) or null; sp: the speed (m/s).
// Gives the ball (world) and whether it hit the floor in this step. back (0..1): a defender right before him, the
// body turned its left shoulder to him (the caller turns the holder): lower by the knees, the left forearm up before
// the chest towards him
export function poseDribble(p, X, floor, dt, sp, back = 0) {
  p.form.last = null;
  const form = p.form;
  const period = dribblePeriod(sp), was = p.drib;
  p.drib = (p.drib + dt / period) % 1;
  const bounced = was < 0.5 && p.drib >= 0.5 && dt > 0;
  const moving = smoothstep(sp / 1.4), top = (0.5 + 0.06 * moving) * p.h;
  const drop = bounceDrop(top - R, period / 2, p.drib), zb = top - drop;
  const cr = p.cross ? Math.sin(Math.PI * clamp(p.cross.t / p.cross.T, 0, 1)) : 0;
  const fo = 0.3 + 0.14 * Math.min(1, sp / 5) + 0.08 * cr, ball = at(X, fo, 0.27 - 0.42 * cr, 0);
  ball.y = floor + zb;
  form.arms.release();
  const enter = p.gather ? p.keep.armWeight() : 1;
  form.stance.apply({ drop: (0.05 * (1 - moving) + 0.07 * back) * enter, lean: 0.1 * enter });
  p.a.holder.updateMatrixWorld(true);
  // Follow through with the fingertips, then let the wrist come back up to receive it.
  const follow = smoothstep((drop - 0.10) / 0.24);
  const [hd, n] = handAt(X, -0.12 - 0.5 * follow);
  const W = ball.clone().addScaledVector(n, -ON).addScaledVector(hd, -PALM);
  W.y += (drop - 0.2) * follow;
  form.arms.applyArm(1, W, _v.copy(X.r).multiplyScalar(0.9).addScaledVector(X.f, -0.5).addScaledVector(UP, -0.3).normalize().clone(), 1);
  layHand(form.hands, 1, hd, n, 1, OPEN);
  if (back > 0.01) {
    form.arms.applyArm(0, at(X, 0.2, -0.34, 0.69 * p.h), _v.copy(X.r).multiplyScalar(-0.5).addScaledVector(X.f, -0.4).addScaledVector(UP, -0.75).normalize().clone(), 0.9 * back);
  }
  form.hands.curl(0, 0.55 * back);
  return { ball, bounced };
}

// the lay-up: the ball up in the right hand as the jump begins, the palm under it at the waist and behind it at the
// top (facing the ring, the fingers up: the forearm turns over on the way up), let go near the top.
// p.lay: { tg, TJ, ux, uy }, p.gone / p.relT: let go (then); rimAt(back, z): the world point `back` m before the
// ring's centre (on the way the run came in), z m over the floor; held: the ball still in the hand. Gives the ball
// (world), or null once it is gone. (dunk: the dunk instead, poseDunk)
// hit: the lay-up was blocked ({ k: s ago, dir: the way the ball was sent, ball: where it is while it is held on the
// blocker's hand, side: 1 | -1 to choose the side; all world }). While it is held (BLOCK.stick) the shooter's hand
// slips round the ball's skin from behind it to its side (LAY.slip rad), then on out of its way. A hand that stood
// was swallowed by the ball pushed back onto it, and the ball went off through it
export function poseLay(p, X, rimAt, dunk, held, hit = null) {
  if (dunk) return poseDunk(p, X, rimAt, held);
  p.form.last = null;
  const form = p.form, Y = p.lay;
  const e = smoothstep(clamp((p.t - Y.tg + 0.14) / 0.3, 0, 1));
  form.arms.release();
  form.stance.apply();
  p.a.holder.updateMatrixWorld(true);
  const up = -(p.lift || 0);
  const W = at(X, lerp(0.24, 0.26, e), lerp(0.14, 0.08, e), lerp(0.62 * p.h, p.reachW, e) + up);
  // the palm: under the ball as it is gathered (the fingers forward), behind it at the top (LAY.top rad up from the
  // way to the ring, the fingers up and a little back). Between them the palm faces in, as a forearm turning over does:
  // straight from the one to the other the wrist would fold back on the forearm
  const t0 = 1.6, t1 = LAY.top, k0 = (1 - e) * (1 - e), k1 = 2 * e * (1 - e), k2 = e * e;
  const hd = X.f.clone().multiplyScalar(k0 * Math.sin(t0) + k1 * 0.7 - k2 * Math.sin(t1)).addScaledVector(UP, -k0 * Math.cos(t0) + k1 * 0.7 + k2 * Math.cos(t1)).normalize();
  const n = X.f.clone().multiplyScalar(k0 * Math.cos(t0) + k2 * Math.cos(t1)).addScaledVector(UP, k0 * Math.sin(t0) + k2 * Math.sin(t1)).addScaledVector(X.r, -k1);
  n.addScaledVector(hd, -n.dot(hd)).normalize();
  // (once the ball is gone the wrist goes over after it: the fingers from up to forward (LAY.flick rad over level),
  //  the palm down. Left where it was, the hand stood bent back on the arm all the way down)
  const rel = p.gone ? (Number.isFinite(p.relT) ? smoothstep((p.t - p.relT) / 0.18) : 1) : 0;
  if (hit) {
    // (the side the ball does not go to, or the one asked for)
    const aside = hit.side || (hit.dir.dot(X.r) > 0.15 ? -1 : 1), kb = smoothstep(hit.k / BLOCK.stick);
    const ph = Math.PI / 2 + t1 + 0.25 * kb, turn = aside * LAY.slip * kb * (_v.copy(X.f).applyAxisAngle(UP, 0.1).dot(X.r) > 0 ? 1 : -1);
    // (where the hand is round the ball: `at`, the whole turn. The hand itself turns LAY.twist of it: all of it, on
    //  a forearm that stands upright, wrung the wrist thin)
    const at0 = X.f.clone().multiplyScalar(Math.sin(ph)).addScaledVector(UP, -Math.cos(ph)).applyAxisAngle(UP, turn);
    hd.copy(X.f).multiplyScalar(Math.cos(ph)).addScaledVector(UP, Math.sin(ph)).applyAxisAngle(UP, turn * LAY.twist);
    n.copy(X.f).multiplyScalar(Math.sin(ph)).addScaledVector(UP, -Math.cos(ph)).applyAxisAngle(UP, turn * LAY.twist);
    if (hit.ball) {
      // (on the ball's skin, from behind it round to its side, while the blocker's hand holds it)
      W.copy(hit.ball).addScaledVector(at0, -(ON + 0.03 * kb)).addScaledVector(hd, -PALM);
      p.hitW = W.clone();
    } else if (p.hitW) {
      // (the ball gone: on out to that side and down, off its way)
      const go = smoothstep((hit.k - BLOCK.stick) / 0.2);
      W.copy(p.hitW).addScaledVector(X.r, aside * 0.16 * go).addScaledVector(UP, -0.1 * go);
    }
  } else if (rel > 0) {
    const ph = lerp(Math.PI / 2 + t1, LAY.flick, rel);
    hd.copy(X.f).multiplyScalar(Math.cos(ph)).addScaledVector(UP, Math.sin(ph));
    n.copy(X.f).multiplyScalar(Math.sin(ph)).addScaledVector(UP, -Math.cos(ph));
  }
  // (the right arm: up after the ball till the landing, then down by the side. The elbow: down by the ribs under the
  //  ball that is carried (forward and out there, the wrist folded back under the ball), forward once the arm is up)
  const u = (p.t - Y.tg) / Y.TJ, down = smoothstep((u - 0.68) / 0.3);
  W.lerp(at(X, 0.03, 0.25, 0.47 * p.h + up), down);
  form.arms.applyArm(1, W, _v.copy(X.f).multiplyScalar(lerp(-0.35, 0.8, e)).addScaledVector(X.r, lerp(0.4, 0.5, e)).addScaledVector(UP, lerp(-0.85, -0.2, e)).normalize().clone(), 1);
  // the other hand: up by the ball, guarding it; down by the side, the arm long, for the landing
  const sh = p.reachW - 0.97 * form.A * p.a.tall + up;
  // (as it is carried the left hand is on the ball's other side)
  const WL = at(X, lerp(0.32, 0.3, e), lerp(-0.04, -0.06, e), lerp(0.67 * p.h + up, sh + 0.08, e)).lerp(at(X, 0.03, -0.25, 0.47 * p.h + up), down);
  form.arms.applyArm(0, WL, _v.copy(X.r).multiplyScalar(-0.9).addScaledVector(UP, -0.8).normalize().clone(), 0.85);
  const side = X.f.clone().multiplyScalar(0.3).addScaledVector(UP, -1).normalize();        // (the left hand hanging, the palm in)
  layHand(form.hands, 0, UP.clone().multiplyScalar(0.6).addScaledVector(X.f, 0.8).normalize().lerp(side, down).normalize(), X.r.clone(), 0.8, 0.2);
  // (the fingers along the ball while it is held, a relaxed hand again once it is gone)
  // (… and the wrist the clip's own again as the arm comes down)
  layHand(form.hands, 1, hd, n, 1 - down, lerp(OPEN, 0.2, p.gone ? (Number.isFinite(p.relT) ? smoothstep((p.t - p.relT) / 0.25) : 1) : 0));
  // the head: off the ring once the ball is there
  headRest(p.a, 0.8 * smoothstep((u - 0.75) / 0.25));
  // the legs: the right knee up from the take-off, down again for the landing
  legLift(p, X, smoothstep(u / 0.28) * (1 - smoothstep((u - 0.62) / 0.33)));
  if (!held) return null;
  const wr = form.arms.arms[1].wrist.getWorldPosition(new THREE.Vector3());
  return wr.addScaledVector(n, ON).addScaledVector(hd, PALM);
}

const RIM_R = BASKET.r;   // (the ring's radius: ballflight.js)
// a hand in the plane of the run, `th` rad up from forward (0: along the run, pi / 2: straight up, more: back over the
// head): the way it points and the way its palm faces (the side the wrist bends to: down at 0, forward at pi / 2, up
// past that), and the ball's centre from the wrist then (along the run, up)
const handAt = (X, th) => [X.f.clone().multiplyScalar(Math.cos(th)).addScaledVector(UP, Math.sin(th)), X.f.clone().multiplyScalar(Math.sin(th)).addScaledVector(UP, -Math.cos(th))];
const ballOff = (th) => [ON * Math.sin(th) + PALM * Math.cos(th), -ON * Math.cos(th) + PALM * Math.sin(th)];

// the dunk: the right hand stays on the ball from the floor to the ring, and keeps to its forearm all the way (the
// wrist never turned over). Gathered off the dribble with the hand on top of it and behind, the left hand under; up
// past the face as the jump begins, the left hand letting go; back over the head by the top of the jump, the ball
// lying in the hand (DUNK.cock); from p.gone (the caller: at DUNK.rel) the arm swings it forward over the front of the
// ring and down into it in DUNK.slam s, the hand coming over the ball. The ball leaves the hand there, inside the ring
// (the caller lets it drop from then: `held` false). Then the hand takes the front of the ring, the fingers over it,
// and he hangs from it (the caller lets the body down and on under the ring: layZ, dunkSwing), the legs swinging
// through; lets go and comes down. p.lay.miss: the ball onto the back of the ring instead. Blocked (p.gone, not held,
// p.lay.hang 0): the same swing, the hand empty, and no hang.
// Gives the ball (world) while it is held
// the swing from over the head (B0) to the ring (B1) at k: forward first, then down
const slamAt = (B0, B1, k) => { const h = 1 - (1 - k) ** 2; return new THREE.Vector3(lerp(B0.x, B1.x, h), lerp(B0.y, B1.y, k * k), lerp(B0.z, B1.z, h)); };
export function poseDunk(p, X, rimAt, held) {
  p.form.last = null;
  const form = p.form, Y = p.lay, s = p.t - Y.tg, D = dunkTimes(Y);
  form.arms.release();
  form.stance.apply();
  p.a.holder.updateMatrixWorld(true);
  const up = -(p.lift || 0);
  // how far up (0 at the waist, 1 over the head: slowing into the wind-up), how far through the swing, how far down
  // again for the landing
  const a = smoothstep(clamp((s + 0.14) / (DUNK.rel + 0.14), 0, 1));
  const k = p.gone && Number.isFinite(p.relT) ? clamp((p.t - p.relT) / DUNK.slam, 0, 1) : p.gone ? 1 : 0;
  const after = p.gone && Number.isFinite(p.relT) ? p.t - p.relT - DUNK.slam : p.gone ? 1 : -1;
  const down = smoothstep((s - D.t3) / (DUNK.fall * 0.85));
  // (on the ring: taking it, and holding on till he lets go)
  const u = D.hang > 0 ? clamp(after / DUNK.grab, 0, 1) : 0, on = smoothstep(u), grip = on * (1 - smoothstep((s - D.t3 + 0.04) / 0.08));
  // the ball's centre: before the chest at the waist; over the head, from where the wrist of the cocked arm is (a
  // little short of straight up, and back); the way up keeps before the face
  const [c0, c1] = ballOff(DUNK.cock);
  const top = { f: -0.05 + c0, r: 0.16, y: p.reachW - 0.035 + up + c1 };
  const B0 = at(X, top.f, top.r, top.y);
  let B = at(X, lerp(0.34, top.f, a * a), lerp(0.1, top.r, a) + 0.1 * Math.sin(Math.PI * a), lerp(0.6 * p.h + up, top.y, a));
  let th = lerp(DUNK.carry, DUNK.cock, a);
  if (k > 0) {
    // the swing: forward first, then down; into the ring, or onto the back of it
    // (a miss: the hand a little higher, the ball out of it over the last of the swing: below)
    const B1 = rimAt(DUNK.short, DIM.rimZ - DUNK.sink + (Y.miss ? 0.05 : 0));
    B = slamAt(B0, B1, k);
    // (the hand comes over the ball; once it is gone, up along the arm that hangs from the ring, or flat over it)
    // (onto the ring: the fingers down after the ball first, then up along the arm that hangs from it)
    th = lerp(DUNK.cock, DUNK.flush, smoothstep(k));
    if (u > 0) th = u < 0.4 ? lerp(DUNK.flush, DUNK.snap, smoothstep(u / 0.4)) : lerp(DUNK.snap, 1.25, smoothstep((u - 0.4) / 0.6));
    else if (!(D.hang > 0)) th -= 0.3 * smoothstep(after / 0.1);
  }
  let [hd, n] = handAt(X, th);
  const W = B.clone().addScaledVector(n, -ON).addScaledVector(hd, -PALM);
  // (the palm: off the top of the ball and onto the front of the ring, fastest as it leaves the ball; the wrist behind
  // it by the hand's angle, so it comes down before the ring's front and never through it)
  if (u > 0) {
    const e = 1 - (1 - u) ** 2, n0 = handAt(X, DUNK.flush)[1];
    const P = B.clone().addScaledVector(n0, -ON).lerp(rimAt(RIM_R, DIM.rimZ - RIM.lever * Math.sin(rimDip(Y, s))), e);
    W.copy(P).addScaledVector(hd, -(PALM + 0.025 * e)).addScaledVector(n, -0.015 * e);
  }
  // (down by the side for the landing, round before the shoulder and not across the face; the hand hanging, the
  // palm in)
  W.lerp(at(X, 0.03, 0.25, 0.47 * p.h + up), down);
  if (down > 0) {
    W.addScaledVector(X.r, 0.22 * Math.sin(Math.PI * down)).addScaledVector(X.f, 0.2 * Math.sin(Math.PI * down));
    hd.lerp(X.f.clone().multiplyScalar(0.3).addScaledVector(UP, -1).normalize(), down).normalize();
    n.lerp(X.r.clone().negate(), down).addScaledVector(hd, -n.dot(hd)).normalize();
  }
  // (the elbow: back and out at the waist, out to the side over the head; behind the arm as it comes over the ring:
  // before it, the forearm lay lower over the front of the ring)
  const pole = _v.copy(X.r).multiplyScalar(0.7).addScaledVector(X.f, lerp(lerp(-0.5, 0.45, a), -0.6, smoothstep(k))).addScaledVector(UP, lerp(-0.6, 0.1, a)).normalize().clone();
  form.arms.applyArm(1, W, pole, 1);
  // (the fingers along the ball, shut round the ring, a relaxed hand again)
  layHand(form.hands, 1, hd, n, 1, lerp(lerp(OPEN, 0.2, smoothstep(after / 0.25)), 0.75, grip));
  const ball = form.arms.arms[1].wrist.getWorldPosition(new THREE.Vector3()).addScaledVector(n, ON).addScaledVector(hd, PALM);
  // (a miss: it comes out of the hand, onto the back of the ring; the arm cannot follow it there over the front)
  if (Y.miss && k > 0) ball.lerp(slamAt(B0, rimAt(-0.15, DIM.rimZ + 0.115), k), smoothstep((k - 0.5) / 0.5));
  // the other hand: under the ball's near side as it is gathered and comes up past the chest, then the arm straight
  // out to the side, a little down and back, for balance (the hand along it, the palm down); down by the side for
  // the landing
  // (from where its shoulder is, and by the chest as it leans in the air: DUNK.off degrees out from hanging along
  // the trunk. Set by the world's axes the arm stood level with a trunk that leans away from the ball's side, and
  // its top ran on straight into the neck: no corner of a shoulder. Just short of straight: a locked elbow is a
  // doll's)
  const arm = form.A * p.a.tall, g = smoothstep((s + 0.02) / 0.2), G = form.arms.girdle;
  const nL = X.r.clone().multiplyScalar(0.8).addScaledVector(UP, 0.55).addScaledVector(X.f, 0.2).normalize();
  const hL = X.f.clone().multiplyScalar(0.8).addScaledVector(UP, 0.5);
  hL.addScaledVector(nL, -hL.dot(nL)).normalize();
  const out = X.r.clone().multiplyScalar(-0.84).addScaledVector(UP, -0.52).addScaledVector(X.f, -0.15).normalize();
  if (G.ok) {
    const cq = G.chest.getWorldQuaternion(new THREE.Quaternion()), o = DUNK.off * Math.PI / 180;
    const cu = G.up.clone().applyQuaternion(cq), cf = G.fwd.clone().applyQuaternion(cq), cl = new THREE.Vector3().crossVectors(cu, cf);
    out.copy(cu).multiplyScalar(-Math.cos(o)).addScaledVector(cl, Math.sin(o)).addScaledVector(cf, DUNK.offF).normalize();
  }
  const WL = ball.clone().addScaledVector(nL, -ON).addScaledVector(hL, -PALM)
    .lerp(form.arms.arms[0].up.getWorldPosition(new THREE.Vector3()).addScaledVector(out, arm * 0.985), g).lerp(at(X, 0.03, -0.25, 0.47 * p.h + up), down);
  form.arms.applyArm(0, WL, _v.copy(X.r).multiplyScalar(-0.5).addScaledVector(UP, -0.6).addScaledVector(X.f, -0.6).normalize().clone(), 1);
  const hang = [X.f.clone().multiplyScalar(0.3).addScaledVector(UP, -1).normalize(), X.r.clone()];        // (the left hand hanging, the palm in)
  const h0 = hL.lerp(out, g).lerp(hang[0], down).normalize(), n0 = nL.lerp(_w.copy(UP).negate(), g).lerp(hang[1], down);
  layHand(form.hands, 0, h0, n0.addScaledVector(h0, -n0.dot(h0)).normalize(), 1, lerp(OPEN, 0.15, g));
  // the head: off the ring once the ball is through it
  headRest(p.a, 0.8 * smoothstep(after / 0.3));
  // the legs: the right knee up from the take-off and down again once the ball is in; hanging, both swing through
  // under him, the knees a little bent; straight for the landing
  legLift(p, X, smoothstep(s / 0.22) * (1 - smoothstep((s - D.t1 + 0.05) / 0.17)));
  const sw = D.hang > 0 ? dunkSwing(Y, s) * (1 - smoothstep((s - D.t3) / (DUNK.fall * 0.6))) : 0;
  if (sw > 1e-3) legTurn(p, X, [['R', 0.55 * sw, 0.8 * sw], ['L', 0.4 * sw, 0.5 * sw]]);
  return held ? ball : null;
}

// a block: the ball stops on the blocker's hand for `stick` s, pushed on `push` m the way it will drop, and then
// drops off it (pickup.js blocked · flyLoose). Up against a shot, his hand is out at the ball in the shooter's hand,
// `short` m short of it; in a block it closes on it over the first `close` of the stick. A ball past the reach of a
// palm laid on it: the fingers point at it (`tips` of the way), their ends `finger` m from the wrist on its skin.
export const BLOCK = { stick: 0.12, push: 0.1, short: 0.14, close: 0.35, finger: 0.15, tips: 0.9 };
// a block is one swing of the hand, the arm straight from the shoulder as a real one is: up before him (`raise` of
// the arm's length out before the shoulder, `wide` out to its side), cocked `cock` m over the ball on the way to it,
// onto it, and on through it (once the ball is off the hand, or the shot is gone past it): turned about the shoulder
// forward and down to `end` rad under level in `follow` s, the wrist snapping over `snap` rad more, the palm leading;
// then down by his side in `relax` s. The other arm goes up with it the same way, and once the ball is on the one
// hand comes down to his side (the arm `low` of its length out, nearly straight) in `drop` s
export const SWAT = { raise: 0.8, wide: 0.2, cock: 0.12, end: 0.55, snap: 0.6, follow: 0.18, relax: 0.25, low: 0.9, drop: 0.4 };
// (an arm up before him, straight, the palm forward: the swing's before the hand goes out to the ball, the other's)
function armUp(form, X, p, i, sd, W, hd, n) {
  const S0 = form.arms.arms[i].up.getWorldPosition(new THREE.Vector3()), A = form.A * (p.a.tall || 1);
  const dir = UP.clone().addScaledVector(X.f, SWAT.raise).addScaledVector(X.r, sd * SWAT.wide).normalize();
  // (a little past the arm's length: the girdle comes up and forward under a raised arm, and a target at the
  //  length from where the shoulder was bent the arm, the elbow out)
  W.copy(S0).addScaledVector(dir, A * 1.08);
  hd.copy(dir); n.copy(X.f).addScaledVector(hd, -X.f.dot(hd)).normalize();
}
// (how far a block's arms are its own, not the jump clip's: from the start of the crouch, so the clip's arms do not
//  swing in together before the face first)
const SWAT_IN = (p) => smoothstep((p.t + 0.06) / 0.12);
// (a hand down by the side `sd`: the arm hanging nearly straight, a little out and forward)
const lowHand = (form, X, i, sd, p) => form.arms.arms[i].up.getWorldPosition(new THREE.Vector3())
  .addScaledVector(UP.clone().negate().addScaledVector(X.f, 0.25).addScaledVector(X.r, sd * 0.18).normalize(), SWAT.low * form.A * (p.a.tall || 1));
// up for a block or a rebound: both arms up (the clip's arms, or these), at the ball (world) if it is near.
// block: { ball (world), w (0..1: how far the hand has gone out to it), on (0: `short` of it, 1: on it) } — the shot
// he is up against: the hand nearer the ball goes out to it, the palm at its near side, the fingers up.
// swat (a jump at a shot: pickup.js poseJump): { side (the hand, once chosen), hit: { k (s since the hand met the
// ball, or since the shot went past) } | null } — the swing (SWAT); this function
// keeps on it where the hand was as it met the ball (W0, hd0, n0)
export function poseJump(p, X, near = null, block = null, swat = null) {
  p.form.last = null;
  const form = p.form, clip = !!p.a.actions['b-jump'];
  const w = smoothstep(p.t / 0.16) * (clip ? 0.85 : 1);
  form.arms.release();
  form.stance.apply(!clip && p.t < 0.1 ? { drop: 0.12 * Math.sin(Math.PI * p.t / 0.1) } : undefined);
  p.a.holder.updateMatrixWorld(true);
  const sh = block?.w > 0 ? form.arms.arms.map((a) => a.up.getWorldPosition(new THREE.Vector3())) : null;
  // (the right hand, unless the ball is well over on his left: kept for the jump)
  if (!sh) p.bh = null;
  else if (swat?.side != null) p.bh = swat.side;
  else if (p.bh == null) p.bh = sh[0].distanceTo(block.ball) < sh[1].distanceTo(block.ball) - 0.22 ? 0 : 1;
  if (swat && swat.side == null && p.bh != null) swat.side = p.bh;
  const follow = swat?.side != null && swat.W0 && swat.hit && swat.hit.k > BLOCK.stick;
  const hand = follow ? swat.side : sh ? p.bh : -1, off = swat?.side != null ? 1 - swat.side : -1;
  for (const i of [0, 1]) {
    const sd = i === 1 ? 1 : -1;
    const W = near ? near.clone().addScaledVector(X.r, sd * 0.13) : at(X, 0.16, sd * 0.17, p.reachW - (p.lift || 0));
    const hd = UP.clone().multiplyScalar(0.94).addScaledVector(X.f, 0.34).normalize(), n = X.f.clone().multiplyScalar(0.94).addScaledVector(UP, -0.34).normalize();
    let wi = w;
    if (i === hand && follow) {
      // (the arm as it met the ball turned on about the shoulder, forward and down: the hand keeps to its side, the
      //  arm its length; the wrist snaps over the way it goes, the palm leading)
      const k = swat.hit.k - BLOCK.stick, f = smoothstep(k / SWAT.follow), g = smoothstep((k - SWAT.follow) / SWAT.relax);
      const S0 = form.arms.arms[i].up.getWorldPosition(new THREE.Vector3()), v0 = swat.W0.clone().sub(S0), L = v0.length() || 1;
      const ax = X.r.clone();
      if (v0.clone().applyAxisAngle(ax, 0.05).y > v0.y) ax.negate();
      // (and straightens as it goes: a swing is made with the arm out)
      const v = v0.clone().applyAxisAngle(ax, (Math.asin(clamp(v0.y / L, -1, 1)) + SWAT.end) * f).setLength(lerp(L, Math.max(L, 1.05 * form.A * (p.a.tall || 1)), f));
      W.copy(S0).add(v).lerp(lowHand(form, X, i, sd, p), g);
      const dir = v.normalize(), fing = dir.clone().applyAxisAngle(ax, SWAT.snap * f), palm = ax.clone().cross(fing).normalize();
      const k0 = smoothstep(k / 0.06);
      hd.copy(swat.hd0).lerp(fing, k0).lerp(UP.clone().negate().addScaledVector(X.f, 0.35), g).normalize();
      n.copy(swat.n0).lerp(palm, k0).lerp(X.r.clone().multiplyScalar(-sd), g).addScaledVector(hd, -n.dot(hd)).normalize();
      wi = SWAT_IN(p);
    } else if (i === swat?.side && !(sh && i === hand)) {
      // (on the way up, before the hand goes out to the ball)
      armUp(form, X, p, i, sd, W, hd, n);
      wi = SWAT_IN(p);
    } else if (i === off) {
      // (the other arm up with it, and down by his side, a little out and forward, once the ball is on the one hand)
      armUp(form, X, p, i, sd, W, hd, n);
      const d = smoothstep((swat.hit?.k ?? 0) / SWAT.drop);
      if (d > 0) {
        // (turned down about the shoulder, the arm out: not drawn in past the shoulder, the elbow out)
        const S0 = form.arms.arms[i].up.getWorldPosition(new THREE.Vector3()), a = W.clone().sub(S0), b = lowHand(form, X, i, sd, p).sub(S0);
        const q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize()), d);
        W.copy(S0).add(a.applyQuaternion(q).setLength(lerp(a.length(), b.length(), d)));
        hd.lerp(UP.clone().negate().addScaledVector(X.f, 0.35), d).normalize();
        n.lerp(X.r.clone().multiplyScalar(-sd), d).addScaledVector(hd, -n.dot(hd)).normalize();
      }
      wi = SWAT_IN(p);
    } else if (i === hand) {
      const bw = block.w, to = block.ball.clone().sub(sh[i]).normalize();
      const up = UP.clone().addScaledVector(to, -to.y);
      if (up.lengthSq() < 0.04) up.copy(X.f).addScaledVector(to, -X.f.dot(to));
      up.normalize();
      // (the ball further than the arm with the palm on it: the fingers out at it instead, their tips on it, the palm
      //  down. A palm kept square to the ball stopped a hand's length short of it)
      const far = clamp((sh[i].distanceTo(block.ball) - (form.A * (p.a.tall || 1) + ON)) / 0.08, 0, 1) * BLOCK.tips;
      W.lerp(block.ball.clone().addScaledVector(to, -(lerp(ON, R + BLOCK.finger, far) + BLOCK.short * (1 - block.on))).addScaledVector(up, -PALM * (1 - far)), bw);
      hd.lerp(up.clone().lerp(to, far).normalize(), bw).normalize();
      n.lerp(to.clone().lerp(up.clone().negate(), far), bw).addScaledVector(hd, -n.dot(hd)).normalize();
      if (swat) {
        // (cocked over the ball till it is on it; where it met the ball kept for the follow-through)
        W.addScaledVector(up, SWAT.cock * (1 - block.on) * bw);
        swat.W0 = W.clone(); swat.hd0 = hd.clone(); swat.n0 = n.clone();
        wi = Math.max(w, SWAT_IN(p));
      }
    }
    // (a block's arms let go to the body's own once he is down)
    if (swat?.side != null) wi *= 1 - smoothstep((p.t - 0.1 - p.jT - 0.05) / 0.35);
    // (the elbow: out and forward; in a block mostly down and a little out, so an arm bent to a ball near the head
    //  drops its elbow under the hand, not out level with the shoulder)
    const pole = swat?.side != null ? _v.copy(X.r).multiplyScalar(sd * 0.45).addScaledVector(UP, -0.9) : _v.copy(X.r).multiplyScalar(sd * 0.8).addScaledVector(X.f, 0.4);
    form.arms.applyArm(i, W, pole.normalize().clone(), wi);
    layHand(form.hands, i, hd, n, wi, 0.1);
  }
}

// a hand out at the ball (world: the one an opponent holds), or out before the body; over 0.42 s
export function poseSteal(p, X, ball = null) {
  p.form.last = null;
  const form = p.form, u = Math.sin(Math.PI * clamp(p.t / 0.42, 0, 1));
  form.arms.release();
  form.stance.apply({ drop: 0.09 * u, lean: 0.32 * u });
  p.a.holder.updateMatrixWorld(true);
  const h = ball || at(X, 0.62, 0.1, 0.55 * p.h);
  form.arms.applyArm(1, h, _v.copy(X.r).multiplyScalar(0.6).addScaledVector(UP, -0.7).normalize().clone(), u);
  layHand(form.hands, 1, X.f.clone(), UP.clone().negate(), u, 0.15);
}

// a defender's stance where the rig has no clip of it: the knees bent, the hands out
export function poseGuard(p, X) {
  p.form.last = null;
  const form = p.form;
  form.arms.release();
  form.stance.apply({ drop: 0.12, lean: 0.12 });
  p.a.holder.updateMatrixWorld(true);
  for (const i of [0, 1]) {
    const sd = i === 1 ? 1 : -1;
    form.arms.applyArm(i, at(X, 0.22, sd * 0.5, 0.6 * p.h), _v.copy(X.r).multiplyScalar(sd * 0.5).addScaledVector(UP, -0.8).normalize().clone(), 0.85);
    form.hands.curl(i, 0.1);
  }
}

// ---------------------------------------------------------------- joy
// after a basket or a win (over whatever clip plays, the arms by IK): 'pump' a fist pulled down twice ("앗싸!"),
// 'arms' both arms up, 'leap' jumps with both arms up (the caller lifts the body: joyLeap), 'clap', 'five' a high five
// at J.at (world: between the two), 'knees' (the side that lost) the hands on the knees. JOY: how long each lasts (s)
export const JOY = { pump: 1.0, arms: 1.3, leap: 2.85, clap: 1.1, five: 0.9, knees: 2.6 };
export const LEAP = { tc: 0.12, jT: 0.5, h: 0.3, period: 0.95 };
// the leap at t: where in its own jump (k, s: for the jump's clip, taking off at LEAP.tc) and the feet off the floor
export function joyLeap(t) {
  const k = t % LEAP.period, u = (k - LEAP.tc) / LEAP.jT;
  return { k, z: u > 0 && u < 1 ? LEAP.h * 4 * u * (1 - u) : 0 };
}
// Finger directions along the hand, into the palm and towards the thumb. The two rigs start with
// different bends, especially in the little finger. Keep the knuckles in place and fold the thumb
// across the closed fingers, or flatten the fingers for palm-to-palm contact.
const FIST = { fingers: [null, [0.12, 1], [-1, 0.1], [-0.25, -1]], thumb: [[0.7, 0.5, 0.5], [0.6, 0.7, -0.2], [0.35, 0.1, -1]] };
const FLAT = { fingers: [null, [1, -0.06], [1, 0], [1, 0.1]], thumb: [[0.75, 0, 0.65], [0.85, 0, 0.5], [1, 0, 0.2]] };
function shapeHand(hands, i, shape, w) {
  if (!hands.ok || w <= 0.001) return;
  const sd = hands.sides[i];
  // Solve once per hand and shape, from the rest fingers left by layHand(..., 0).
  sd.shapes ??= new Map();
  if (!sd.shapes.has(shape)) {
    const q = sd.wrist.getWorldQuaternion(_q);
    const along = sd.along.clone().applyQuaternion(q), palm = sd.palm.clone().applyQuaternion(q);
    const thumb = along.clone().cross(palm).multiplyScalar(i ? 1 : -1);
    const pose = [];
    for (const { b, rest } of sd.fingers) {
      const dir = (b.name.startsWith('Thumb') ? shape.thumb : shape.fingers)[Number(b.name.at(-2)) - 1];
      if (!dir) continue;
      const [a, p, t = 0] = dir;
      aimAxis(b, UP, _v.copy(along).multiplyScalar(a).addScaledVector(palm, p).addScaledVector(thumb, t).normalize());
      pose.push({ b, rest, to: b.quaternion.clone() });
    }
    sd.shapes.set(shape, pose);
  }
  for (const { b, rest, to } of sd.shapes.get(shape)) b.quaternion.slerpQuaternions(rest, to, w);
}

// Lift, pull sharply to the ribs, rebound into a smaller second pull. The knees and the
// opposite arm follow just after the fist. Work from the moving shoulders, even on a run.
function posePump(p, X, t, w) {
  const { arms, hands, stance, sx } = p.form, arm = p.form.A * p.a.tall;
  const lift = s => smoothstep(s / 0.24) - smoothstep((s - 0.24) / 0.15)
    + 0.82 * (smoothstep((s - 0.4) / 0.19) - smoothstep((s - 0.59) / 0.14));
  const a = lift(t), follow = lift(t - 0.035), pull = smoothstep(t / 0.24) * (1 - follow);
  stance.apply({ drop: 0.048 * pull * w, lean: (0.12 * pull - 0.04 * follow) * w, side: -sx * 0.065 * pull * w });
  p.a.holder.updateMatrixWorld(true);
  for (const i of [0, 1]) {
    const { up, low, wrist } = arms.arms[i];
    const W = up.getWorldPosition(new THREE.Vector3());
    const pole = i ? X.r.clone().multiplyScalar(0.32).addScaledVector(UP, -1).addScaledVector(X.f, -0.9 + 0.6 * a)
      : X.r.clone().multiplyScalar(-0.5).addScaledVector(X.f, -1);
    if (i) {
      W.addScaledVector(X.f, arm * (0.21 + 0.35 * a * (2 - a)))
        .addScaledVector(X.r, arm * (0.13 - 0.1 * a)).addScaledVector(UP, arm * (-0.36 + 0.47 * a));
    } else {
      W.addScaledVector(X.f, arm * (0.34 - 0.22 * follow)).addScaledVector(X.r, -0.14 * arm)
        .addScaledVector(UP, arm * (-0.73 - 0.14 * follow));
    }
    arms.applyArm(i, W, pole, w);
    // Keep the wrist in line with the forearm as the elbow swings back.
    const h = wrist.getWorldPosition(new THREE.Vector3()).sub(low.getWorldPosition(_v)).normalize();
    const n = X.r.clone().multiplyScalar(i ? -1 : 1).addScaledVector(X.f, i ? -0.55 * a : 0);
    layHand(hands, i, h, n.addScaledVector(h, -n.dot(h)).normalize(), w, i ? 0 : 0.25 * w);
    if (i) shapeHand(hands, i, FIST, w);
  }
}

// Three quick contacts with a short dwell, then a softer opening. The hands rise and
// turn towards each other as they close, one angled a little higher than the other.
function poseClap(p, X, t, w) {
  const { arms, hands, stance } = p.form, arm = p.form.A * p.a.tall;
  const beat = t < 0.39 ? 0.26 : t < 0.66 ? 0.52 : 0.8;
  const dt = t - beat;
  const close = dt < 0 ? Math.max(0, 1 + dt / 0.12) ** 1.6 : 1 - smoothstep((dt - 0.032) / 0.098);
  // Keep the clip's posture and stride. Only the arms follow each clap.
  stance.apply();
  // Solve at uniform scale so the arm lengths stay constant as they turn. Restoring the
  // player's build afterwards scales both hands and the gap between them together.
  const { holder, tall } = p.a, wide = holder.scale.x;
  holder.scale.setScalar(tall);
  holder.updateMatrixWorld(true);
  const mid = arms.arms[0].up.getWorldPosition(new THREE.Vector3()).lerp(arms.arms[1].up.getWorldPosition(_v), 0.5);
  mid.addScaledVector(X.f, arm * (0.47 + 0.09 * close)).addScaledVector(UP, arm * (-0.3 + 0.08 * close + 0.04 * Math.sin(6 * t)));
  for (const i of [0, 1]) {
    const sd = i ? 1 : -1;
    // At contact the wrists stay 54 mm apart, the palms tipped in to meet at the knuckles.
    const W = mid.clone().addScaledVector(X.r, sd * (0.027 * p.a.tall + arm * 0.28 * (1 - close)))
      .addScaledVector(UP, -sd * 0.014 * p.a.tall);
    const pole = X.r.clone().multiplyScalar(sd * (0.28 + 0.22 * close)).addScaledVector(UP, -1).addScaledVector(X.f, -0.45);
    arms.applyArm(i, W, pole, w);
    const h = X.f.clone().addScaledVector(UP, (0.86 + sd * 0.24) * w).normalize()
      .addScaledVector(X.r, -sd * (0.07 + 0.16 * (1 - close))).normalize();
    const n = X.r.clone().multiplyScalar(-sd);
    layHand(hands, i, h, n.addScaledVector(h, -n.dot(h)).normalize(), w, 0);
    shapeHand(hands, i, FLAT, w);
  }
  if (wide !== tall) {
    holder.scale.set(wide, tall, wide);
    holder.updateMatrixWorld(true);
  }
}

// Give the hands time to come up from the sides before the first pull or clap.
export const joyWeight = (J) => smoothstep(J.t / (J.kind === 'pump' || J.kind === 'clap' ? 0.2 : 0.15))
  * (1 - smoothstep((J.t - (JOY[J.kind] - 0.25)) / 0.25));
export function poseJoy(p, X, J) {
  p.form.last = null;
  const form = p.form, w = joyWeight(J), t = J.t, k = J.kind;
  form.arms.release();
  if (k === 'pump') return posePump(p, X, t, w);
  if (k === 'clap') return poseClap(p, X, t, w);
  form.stance.apply(k === 'knees' ? { drop: 0.1 * w, lean: 0.55 * w } : undefined);
  p.a.holder.updateMatrixWorld(true);
  const up = -(p.lift || 0), arm = form.A * p.a.tall, sh = p.reachW - 0.97 * arm + up;      // (the shoulders' height over the holder)
  const pole = (sd, out, down, fwd) => _v.copy(X.r).multiplyScalar(sd * out).addScaledVector(UP, -down).addScaledVector(X.f, fwd).normalize().clone();
  const set = (i, W, P, h, n, curl) => { form.arms.applyArm(i, W, P, w); layHand(form.hands, i, h.normalize(), n.normalize(), w, curl * w); };
  if (k === 'arms' || k === 'leap') {
    // a V over the head, the hands open, a little shake
    for (const i of [0, 1]) {
      const sd = i === 1 ? 1 : -1, s = 0.03 * Math.sin(t * 17 + i);
      set(i, at(X, 0.1 + s, sd * 0.3, sh + 0.86 * arm), pole(sd, 0.9, 0.2, 0.1), UP.clone().addScaledVector(X.r, sd * 0.45), X.f.clone(), 0.05);
    }
  } else if (k === 'five') {
    // the right hand up to the other's, the palm towards them; then back down
    const to = J.at ? J.at.clone() : at(X, 0.35, 0.2, sh + 0.75 * arm), d = to.clone().sub(X.o).setY(0).normalize();
    const a = smoothstep(t / 0.3) * (1 - smoothstep((t - 0.45) / 0.35));
    const W = at(X, 0.15, 0.25, sh - 0.25).lerp(to, a);
    set(1, W, pole(1, 0.7, 0.5, -0.3), UP.clone(), d.lengthSq() > 0.5 ? d : X.f.clone(), 0.05);
  } else if (k === 'knees') {
    // bent over, the hands on the knees
    for (const i of [0, 1]) {
      const sd = i === 1 ? 1 : -1;
      set(i, at(X, 0.24, sd * 0.13, 0.3 * p.h), pole(sd, 0.9, 0.2, 0.4), UP.clone().negate(), X.f.clone().negate(), 0.4);
    }
  }
}
