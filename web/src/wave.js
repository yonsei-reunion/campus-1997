// The wave everybody gives (the clip 'emote-yes'): up in front with the elbow bent first, never out sideways on a
// straight arm, then the forearm swings. The pack's own was made by hand and lifted a straight arm to the side as high
// as the shoulder before the elbow bent; its left arm is made anew here, once for each rig as it comes (characters.js
// Cast.load), so nothing is worked out while people wave. 고증 4.13.2
import * as THREE from 'three';
import { ArmPose, Hands } from './armpose.js';

export const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

// What an arm does, as keys: [s, [out, up, forward], share of the arm's length from shoulder to wrist, the way the
// elbow points [out, up, forward]]. In the figure's own frame; `out` is the arm's own side
export const armKey = ([t, d, l, p]) => ({ t, d: new THREE.Vector3(...d).normalize(), l, p: new THREE.Vector3(...p).normalize() });

// where the keys have the arm at s (out: d, l, p), passing through them without stopping
export function along(keys, s, out) {
  let k = 0;
  while (k < keys.length - 2 && s > keys[k + 1].t) k++;
  const a = keys[k], b = keys[k + 1], h = b.t - a.t, u = Math.min(1, Math.max(0, (s - a.t) / h)), u2 = u * u, u3 = u2 * u;
  const pre = keys[k - 1], post = keys[k + 2];
  // (a hold, two keys alike, is come to and left at rest)
  const still = (x, y) => x.l === y.l && x.d.equals(y.d);
  const m0 = pre && !still(pre, a) && !still(a, b) ? (b.t - pre.t) : 0, m1 = post && !still(b, post) && !still(a, b) ? (post.t - a.t) : 0;
  const c0 = 2 * u3 - 3 * u2 + 1, c1 = 3 * u2 - 2 * u3, e0 = (u3 - 2 * u2 + u) * h, e1 = (u3 - u2) * h;
  const mix = (f) => c0 * f(a) + c1 * f(b) + (m0 ? e0 * (f(b) - f(pre)) / m0 : 0) + (m1 ? e1 * (f(post) - f(a)) / m1 : 0);
  out.d.set(mix((x) => x.d.x), mix((x) => x.d.y), mix((x) => x.d.z)).normalize();
  out.p.set(mix((x) => x.p.x), mix((x) => x.p.y), mix((x) => x.p.z)).normalize();
  out.l = mix((x) => x.l);
  return out;
}

// (before the first key and after the last: where the clip has the hand)
const WAVE = [
  [0.32, [0.30, -0.35, 0.80], 0.70, [0.6, -1, -0.3]],
  [0.68, [0.58, 0.60, 0.42], 0.72, [0.7, -1, -0.15]],
  [1.60, [0.58, 0.60, 0.42], 0.72, [0.7, -1, -0.15]],
  [1.98, [0.32, -0.35, 0.78], 0.72, [0.6, -1, -0.3]],
].map(armKey);
export const WAVE_T = 2.45;
const SWING = 12.5;                 // rad/s: two swings of the forearm a second

// `clip` (the pack's wave) with the left arm, collar, hand and fingers as WAVE has them, from the rig's scene `root` in
// its rest pose; what else it moves (the head) drawn out to the new length. The left: a carried bag is in the right
// hand (bags.js)
export function waveClip(root, clip, fps = 30) {
  const actor = { root, holder: root };
  root.updateMatrixWorld(true);
  const hands = new Hands(actor), pose = new ArmPose(actor);
  if (!pose.ok || !hands.ok || !pose.girdle.ok) return clip;
  const bones = [];
  root.traverse((o) => { if (o.isBone) bones.push({ o, q: o.quaternion.clone(), p: o.position.clone(), s: o.scale.clone() }); });
  const rest = () => { for (const { o, q, p, s } of bones) { o.quaternion.copy(q); o.position.copy(p); o.scale.copy(s); } };
  // how the clip stands before it moves
  const stand = clip.tracks.map((t) => {
    const [name, prop] = t.name.split('.');
    return { b: root.getObjectByName(name), prop, v: Array.from(t.createInterpolant().evaluate(0)) };
  }).filter((x) => x.b && x.b[x.prop]?.fromArray);
  const standing = () => { rest(); for (const x of stand) x.b[x.prop].fromArray(x.v); root.updateMatrixWorld(true); };
  standing();
  pose.measureHinge();
  const arm = pose.arms[0], side = pose.girdle.sides[0], V = () => new THREE.Vector3();
  const at = (b) => root.worldToLocal(b.getWorldPosition(V()));
  const S = at(arm.up), E = at(arm.low), K = at(arm.wrist), sg = Math.sign(S.x) || 1, len = S.distanceTo(E) + E.distanceTo(K);
  const hang = { d: K.clone().sub(S).normalize(), l: K.distanceTo(S) / len, p: new THREE.Vector3(0.2, 0, -1).normalize() };
  hang.d.x *= sg;
  const keys = [{ t: 0, ...hang }, ...WAVE, { t: WAVE_T, ...hang }];
  const n = Math.round(WAVE_T * fps) + 1, times = Float32Array.from({ length: n }, (_, k) => (WAVE_T * k) / (n - 1));
  const turned = [side.b, arm.up, arm.low, arm.wrist, ...hands.sides[0].fingers.map((f) => f.b)].map((b) => ({ b, v: new Float32Array(n * 4), last: new THREE.Quaternion() }));
  const collar = new Float32Array(n * 3);
  const facing = root.getWorldQuaternion(new THREE.Quaternion()), k = { d: V(), p: V(), l: 1 }, h = V();
  for (let i = 0; i < n; i++) {
    const s = times[i];
    pose.release();
    standing();
    along(keys, s, k);
    const up = ease((s - 0.35) / 0.35) * (1 - ease((s - 1.5) / 0.35)), w = Math.min(ease(s / 0.12), ease((WAVE_T - s) / 0.12));
    const to = k.d.multiplyScalar(k.l * len);
    to.x = sg * (to.x + 0.075 * up * Math.sin((s - 0.6) * SWING));
    k.p.x *= sg;
    pose.applyArm(0, root.localToWorld(to.add(S)), k.p.applyQuaternion(facing), w, true);
    // the palm towards whom they wave at, the hand trailing the forearm's swing, the fingers open
    h.copy(arm.wrist.getWorldPosition(V())).sub(arm.low.getWorldPosition(V())).normalize();
    h.addScaledVector(V().set(sg, 0, 0).applyQuaternion(facing), -0.22 * Math.cos((s - 0.6) * SWING)).normalize();
    const palm = V().set(0, 0, 1).applyQuaternion(facing);
    palm.addScaledVector(h, -palm.dot(h)).normalize();
    hands.grip([{ h, n: palm }, null], 0, 0, [up, 0]);
    hands.curl(0, up * hands.curlFor(0.4));
    for (const x of turned) {
      const q = x.b.quaternion;
      if (i && q.dot(x.last) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      x.last.copy(q);
      q.toArray(x.v, i * 4);
    }
    side.b.position.toArray(collar, i * 3);
  }
  pose.release();
  rest();
  root.updateMatrixWorld(true);
  const made = turned.map((x) => new THREE.QuaternionKeyframeTrack(`${x.b.name}.quaternion`, times, x.v));
  made.push(new THREE.VectorKeyframeTrack(`${side.b.name}.position`, times, collar));
  const mine = new Set(made.map((t) => t.name)), longer = WAVE_T / clip.duration;
  const kept = clip.tracks.filter((t) => !mine.has(t.name)).map((t) => t.clone().scale(longer));
  return new THREE.AnimationClip(clip.name, WAVE_T, [...kept, ...made]).optimize();
}
