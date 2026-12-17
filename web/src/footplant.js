// The feet on the ground they are over, on top of the clip's own motion: the clips walk on a level floor, so on a
// slope a planted foot stood in the ground or over it (the toes 3 cm over a road falling 1 in 5, up to 14 cm at the
// end of a step; reference/고증 4.13.8).  Each foot goes up or down by what the ground under it stands over the ground
// under the walker, a planted foot turns to the ground's slope, the leg is solved again (two bones, the knee kept on
// its side) and the hips come down by what the lower leg cannot reach.
//
// Of the one you walk as only (player.js): two rays a frame.  The other people walk the paths far from the camera.
//
// As headlook.js: the mixer writes a bone only when its track's value has changed, so release() BEFORE the mixer runs
// puts back what the clip had, update() after it moves the bones again.
import * as THREE from 'three';

//  ankle   the ankle joint: this far up from the Foot bone (on the sole) to the knee (blender/mocap.py ANKLE)
//  max     a ground further than this over or under the walker's is not stepped on (a wall's top, a drop), m
//  rate    m/s: the fastest the ground under a foot goes up or down (a kerb's edge is not a jump of the foot; a
//          slope passes whole: eased by a rate it lagged the walker's own way down a slope, 2.7 cm at 1 in 5)
//  ease    1/s: the ground's slope under a foot, and the feet let go of the ground (in the air); hips: the hips
//  reach   the furthest hip to ankle, of the leg's length (the clips: 0.9995)
//  flat    a foot this high over the clip's floor (m, the model's size) is planted and takes the ground's slope whole;
//          `air` higher, none of it
//  tilt    the steepest slope a foot takes, rad
//  still   under these (m, rad) nothing is done
export const PLANT = { ankle: 0.15, max: 0.3, rate: 4, ease: 18, hips: 12, reach: 0.9995, flat: 0.03, air: 0.11, tilt: 0.42, still: 0.002 };

const UP = new THREE.Vector3(0, 1, 0);
const _inv = new THREE.Matrix4(), _w = new THREE.Vector3(), _n = new THREE.Vector3(), _u = new THREE.Vector3();
const _pole = new THREE.Vector3(), _k = new THREE.Vector3(), _a = new THREE.Vector3(), _h = new THREE.Vector3();
const _f = new THREE.Vector3(), _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _v = new THREE.Vector3();
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _qs = new THREE.Quaternion(), _pq = new THREE.Quaternion();
const _id = new THREE.Quaternion();
const _hit = { y: 0, n: new THREE.Vector3(), level: false };

export class FootPlant {
  // a: the person (characters.js Cast.make)
  constructor(a) {
    this.holder = a.holder;
    const get = (n) => a.root.getObjectByName(n) || a.root.getObjectByName(n.replace('.', ''));
    this.body = get('Body');
    this.sides = ['L', 'R'].map((s) => ({ up: get('UpperLeg.' + s), low: get('LowerLeg.' + s), foot: get('Foot.' + s),
      d: 0, g: 0, off: 0, w: 0, n: new THREE.Vector3(0, 1, 0), ankle: new THREE.Vector3(), l1: 0, l2: 0, floor: 0,
      at: new THREE.Vector3(), to: new THREE.Vector3(), turn: new THREE.Quaternion(), tilt: new THREE.Quaternion(),
      hip: new THREE.Vector3(), knee: new THREE.Vector3(), was: new THREE.Vector3(), goal: new THREE.Vector3() }));
    this.ok = !!this.body && this.sides.every((s) => s.up && s.low && s.foot);
    this.hips = 0;
    this.on = false;
    this.kept = [];
    if (!this.ok) return;
    // (positions and turns are worked out in the holder's own space, the model's metres: the holder of the one you
    // walk as is scaled wider and taller, not by one number: characters.js heroScale)
    for (let o = this.body.parent; o && o !== this.holder; o = o.parent) {
      if (Math.abs(o.scale.x - 1) > 1e-4 || Math.abs(o.scale.y - 1) > 1e-4 || Math.abs(o.scale.z - 1) > 1e-4) this.ok = false;
    }
    if (!this.ok) return;
    // the rest pose: the leg's two lengths, the ankle in the foot's own space, the sole's height
    let sk = null;
    a.root.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o.skeleton; });
    const rest = (b) => new THREE.Matrix4().copy(sk.boneInverses[sk.bones.indexOf(b)]).invert();
    for (const s of this.sides) {
      const H = new THREE.Vector3().setFromMatrixPosition(rest(s.up)), K = new THREE.Vector3().setFromMatrixPosition(rest(s.low));
      const fm = rest(s.foot), F = new THREE.Vector3().setFromMatrixPosition(fm);
      const A = F.clone().lerp(K, PLANT.ankle);
      s.l1 = K.distanceTo(H); s.l2 = A.distanceTo(K);
      s.ankle.copy(A).applyMatrix4(fm.invert());
      s.floor = F.y + a.root.position.y;
    }
    for (const b of [this.body, ...this.sides.flatMap((s) => [s.foot, s.up, s.low])]) {
      this.kept.push({ b, q: new THREE.Quaternion(), p: new THREE.Vector3() });
    }
  }

  // call before the mixer's update
  release() {
    if (!this.on) return;
    for (const k of this.kept) { k.b.quaternion.copy(k.q); k.b.position.copy(k.p); }
    this.on = false;
  }

  // at once as the clip has it (taken by a scene of its own, or set down somewhere else)
  reset() {
    this.release();
    this.hips = 0;
    for (const s of this.sides) { s.d = 0; s.w = 0; s.n.set(0, 1, 0); }
  }

  // a bone's place and turn in the holder's space, by its parents' (no scale under the holder)
  model(b, p, q) {
    p.copy(b.position); q.copy(b.quaternion);
    for (let o = b.parent; o && o !== this.holder; o = o.parent) {
      p.applyQuaternion(o.quaternion).add(o.position);
      q.premultiply(o.quaternion);
    }
  }

  // call after the mixer's update.  ground(x, z, out): the walked ground under a spot of the world into out { y, n
  // (its normal), level (stairs: steps of level treads under a walked ramp) }, false where there is none;
  // base: the ground's height under the walker; live: false eases everything back to the clip (in the air)
  update(dt, ground, base, live = true) {
    if (!this.ok) return;
    const P = PLANT, hd = this.holder, tall = hd.scale.y || 1, k = 1 - Math.exp(-dt * P.ease);
    hd.updateWorldMatrix(true, false);
    _inv.copy(hd.matrixWorld).invert();
    let busy = Math.abs(this.hips) > P.still;
    for (const s of this.sides) {
      this.model(s.foot, s.at, s.turn);
      // the ground under the foot, in the world (under a planted foot it stays as the walker goes on down a slope)
      let on = false;
      _n.set(0, 1, 0);
      if (live) {
        _w.copy(s.at).applyMatrix4(hd.matrixWorld);
        // (not on stairs: what is walked there is a ramp over the treads, and a foot set on the ramp stands in a
        // tread or over it as before; the treads' own heights would have to be read: left as the clip has it)
        if (ground(_w.x, _w.z, _hit) && !_hit.level && Math.abs(_hit.y - base) < P.max) {
          on = true;
          s.g = s.w < 0.01 ? _hit.y : s.g + Math.max(-P.rate * dt, Math.min(P.rate * dt, _hit.y - s.g));
          _n.copy(_hit.n).transformDirection(_inv);         // (into the holder's space)
          if (_n.y < Math.cos(P.tilt)) { _v.set(_n.x, 0, _n.z).normalize(); _n.copy(_v).multiplyScalar(Math.sin(P.tilt)).addScaledVector(UP, Math.cos(P.tilt)); }
        }
      }
      if (!on) s.g = base + s.off;          // (let go: as far over the walker's ground as it was, on its way to none)
      s.off = s.g - base;
      s.w += ((on ? 1 : 0) - s.w) * k;
      s.d = s.w < 0.01 ? 0 : s.w * Math.max(-P.max, Math.min(P.max, s.g - base)) / tall;
      s.n.lerp(_n, k).normalize();
      if (Math.abs(s.d) > P.still || s.n.y < 1 - 1e-5) busy = true;
    }
    if (!busy) { this.hips = 0; return; }
    for (const kp of this.kept) { kp.q.copy(kp.b.quaternion); kp.p.copy(kp.b.position); }
    this.on = true;
    // the feet: up or down by the ground's, a planted one turned to its slope (about the bone: a point of the sole)
    let low = Infinity, high = Infinity;
    for (const s of this.sides) {
      const w = Math.min(1, Math.max(0, (P.air - (s.at.y - s.floor)) / (P.air - P.flat)));
      s.tilt.identity();
      if (w > 0 && s.n.y < 1 - 1e-5) s.tilt.setFromUnitVectors(UP, s.n).slerp(_id.identity(), 1 - w);
      this.model(s.up, _h, _q);
      this.model(s.low, _k, _q);
      s.hip.copy(_h);
      s.knee.copy(_k);
      // the ankle as the clip has it, and where it goes
      s.was.copy(s.ankle).applyQuaternion(s.turn).add(s.at);
      s.to.copy(s.at); s.to.y += s.d;
      s.goal.copy(s.was).sub(s.at).applyQuaternion(s.tilt).add(s.to);
      // how far the hips may stay up for this leg to reach its ankle
      const L = (s.l1 + s.l2) * P.reach, hor2 = (s.goal.x - _h.x) ** 2 + (s.goal.z - _h.z) ** 2;
      low = Math.min(low, s.goal.y - _h.y + Math.sqrt(Math.max(0, L * L - hor2)));
      high = Math.min(high, s.d);
    }
    // (both feet on ground over the walker's: the hips go up with them)
    const hipsTo = Math.min(low, Math.max(0, high));
    this.hips += (hipsTo - this.hips) * (1 - Math.exp(-dt * P.hips));
    if (this.hips > low + 0.03) this.hips = low + 0.03;        // (never more than 3 cm short of a leg's reach)
    // the hips' move in the Body bone's parent's space
    _pq.identity();
    for (let o = this.body.parent; o && o !== this.holder; o = o.parent) _pq.premultiply(o.quaternion);
    this.body.position.add(_v.set(0, this.hips, 0).applyQuaternion(_r.copy(_pq).invert()));
    for (const s of this.sides) {
      const H = _h.copy(s.hip); H.y += this.hips;
      const K0 = _k.copy(s.knee); K0.y += this.hips;
      const L = (s.l1 + s.l2) * P.reach;
      _u.copy(s.goal).sub(H);
      let d = _u.length();
      _u.divideScalar(d || 1);
      const A = _a.copy(s.goal);
      if (d > L) {                                   // (the hips still on their way down: the foot waits short of the ground)
        A.copy(H).addScaledVector(_u, L);
        s.to.add(_v.copy(A).sub(s.goal));
        d = L;
      }
      d = Math.max(d, Math.abs(s.l1 - s.l2) * 1.01);
      // the knee: on the side of the hip-ankle line it is on in the clip
      _pole.copy(K0).sub(H);
      _pole.addScaledVector(_u, -_pole.dot(_u));
      if (_pole.lengthSq() < 1e-8) _pole.set(0, 0, 1).addScaledVector(_u, -_u.z);      // (a straight leg: the knee forward)
      _pole.normalize();
      const along = (s.l1 * s.l1 - s.l2 * s.l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, s.l1 * s.l1 - along * along));
      const K = _f.copy(H).addScaledVector(_u, along).addScaledVector(_pole, off);
      // the two bones turned from where they point to where they have to (their own twist kept)
      this.model(s.up, _v, _q);
      _d1.copy(s.knee).sub(s.hip).normalize(); _d2.copy(K).sub(H).normalize();
      _q.premultiply(_r.setFromUnitVectors(_d1, _d2));                       // the thigh's turn in the holder's space
      this.model(s.up.parent, _v, _pq);
      s.up.quaternion.copy(_pq.invert()).multiply(_q);
      this.model(s.low, _v, _qs);                                            // (with the thigh's new turn in it)
      _d1.copy(s.was).sub(s.knee).normalize().applyQuaternion(_r);         // the shin as the thigh's turn left it
      _d2.copy(A).sub(K).normalize();
      _qs.premultiply(_r.setFromUnitVectors(_d1, _d2));
      s.low.quaternion.copy(_q.invert()).multiply(_qs);
      // the foot (a bone under the root, not under the leg)
      this.model(s.foot.parent, _v, _pq);
      _pq.invert();
      s.foot.position.copy(s.to).sub(_v).applyQuaternion(_pq);
      s.foot.quaternion.copy(_pq).multiply(s.tilt).multiply(s.turn);
    }
  }
}
