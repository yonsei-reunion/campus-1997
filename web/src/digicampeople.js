// The people in a photo (digicam.js): the friends who come to stand in it, and everybody's pose. Friends are heroes
// of the cast other than the one walked as (characters.js HEROES), made once and kept for the next photo. Where they
// stand: in a row beside the walker, facing the camera (the selfie, a friend taking it), or a few metres ahead
// of the eyes where the walker looks (the walker's own eyes). The poses are the clips the rigs have (standing,
// arms folded) and arms laid by two-bone IK over them (armpose.js ArmPose): a V sign, a wave, both arms up. The
// selfie's own right hand holds the camera out (the hand just behind it, out of the frame).
// Nobody poses quite as the next one does (Poser.v: four numbers from the person's id): which hand makes the V and
// how high, how wide and how high the arms go up - four pairs of arms straight up, all alike, were a drill, not a
// photo of friends. 「제각각」 gives each their own pose (MIX, by their place in the row), and the row itself is not
// ruled: each stands a few centimetres before or behind it and a few degrees off the camera (LOOSE).
// A raised hand goes up on the side where nobody stands (Poser.open: the ends of the row) - a wave over the next
// one's head covered their face - and between two neighbours stays narrow, before the shoulder. The hand itself is
// stood up on the wrist (the clip's wrist left it hanging from a raised forearm).
// update() runs after the walker's mixer and before the frame is drawn.

import * as THREE from 'three';
import { HEROES, HERO, heroScale, play, speaks, faceClock } from './characters.js';
import { ArmPose, Hands, aimAxis } from './armpose.js';

export const MAX_FRIENDS = 4;
export const POSES = [
  { id: 'natural', name: '자연스럽게' },
  { id: 'v', name: '브이' },
  { id: 'wave', name: '손 흔들기' },
  { id: 'up', name: '만세' },
  { id: 'fold', name: '팔짱' },
  { id: 'mix', name: '제각각' },
];
const MIX = ['wave', 'v', 'up', 'fold'];    // 「제각각」: the friends' poses by their place (the walker: a V)
const LOOSE = { depth: 0.07, yaw: 0.10 };  // m before / behind the row, radians off the camera, at most
const GAP = 0.62;                  // m between two in a row, shoulder to shoulder
const AHEAD = 3.4;                 // m: the row before the walker's eyes
const BLEND = 0.35;                // s: a pose coming in
const NATURAL = ['idle', 'idle-shift', 'idle', 'idle-fold'];     // the friends' own way of standing, by their place
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion();
const _T = new THREE.Vector3(), _H = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0);

// one person's pose over their clip: the clip, then the arms and the fingers
class Poser {
  constructor(a) {
    this.a = a;
    this.arm = new ArmPose(a);
    this.hands = new Hands(a);
    a.holder.updateMatrixWorld(true);
    const f = (n) => a.root.getObjectByName(n);
    this.bones = ['L', 'R'].map((s) => ({ up: f('UpperArm' + s), wrist: f('Wrist' + s) }));
    this.sL = Math.sign(a.holder.worldToLocal(this.bones[0].up.getWorldPosition(_v)).x) || 1;
    this.pose = null; this.w = 0; this.t = 0;
    this.curled = [false, false];      // (fingers set by hand here: back to rest once when let go)
    this.wrists = [null, null];        // (a wrist turned here: the clip's own turn, to give back)
    this.open = 0;                     // the side nobody stands on (holder-local x: 1, -1), 0: somebody on both
    // (four numbers 0..1 of this person's own, the same every time)
    let h = 2166136261;
    for (const c of String(a.id || '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    this.v = [0, 1, 2, 3].map((k) => { h = Math.imul(h ^ (h >>> 15), 2246822519 + k * 2); h ^= h >>> 13; return (h >>> 0) / 4294967296; });
  }

  set(pose) { if (pose !== this.pose) { this.pose = pose; this.w = 0; } }

  // after the mixer. hold: a world point the right hand holds out to (the selfie's camera), or null
  apply(dt, hold = null) {
    const a = this.a, hd = a.holder, p = this.pose;
    this.t += dt;
    this.w = Math.min(1, this.w + dt / BLEND);
    const w = this.w * this.w * (3 - 2 * this.w);
    this.arm.release();                         // (the collars as the clip has them, before the shoulders are read)
    const arms = p === 'v' || p === 'wave' || p === 'up';
    if (!this.arm.ok || (!arms && !hold)) { for (let i = 0; i < 2; i++) { this.curl(i, 0, 0); this.wrist(i, false); } return; }
    hd.updateMatrixWorld(true);
    const hq = hd.getWorldQuaternion(_q);
    // the hand that poses: the right one (the left for one in three), or the left while the right holds the camera;
    // one in four makes the V with both
    const [r0, r1, r2, r3] = this.v;
    const out = this.open ? (this.open === this.sL ? 0 : 1) : -1;       // (the arm on the open side)
    const free = hold ? 0 : out >= 0 ? out : r0 < 0.34 ? 0 : 1, both = !hold && r3 > 0.75;
    for (let i = 0; i < 2; i++) {
      const sg = i === 0 ? this.sL : -this.sL;            // (holder-local x of this side)
      if (i === 1 && hold) {
        // the camera held out: the hand a little behind it, the elbow out and down
        this.arm.applyArm(1, _T.copy(hold), _H.set(sg, -1, -0.3).normalize().applyQuaternion(hq), 1);
        this.curl(1, 0.55, 0.55);
        continue;
      }
      const sh = hd.worldToLocal(this.bones[i].up.getWorldPosition(_v));
      let on = false;
      const wide = i === out;                             // (room to that side)
      if (p === 'up') {
        // (up and out, the elbows a little bent and out: one arm higher than the other)
        const d = (i ? r1 : 1 - r1) * 0.05;
        _T.set(sh.x + sg * ((wide ? 0.20 : 0.13) + 0.07 * r0), sh.y + 0.37 + 0.04 * r2 + d, sh.z + 0.05); _H.set(sg, -0.35, -0.3); on = true;
      } else if ((i === free || both) && p === 'v') {
        // (the wrist at the shoulder's height: the hand stands on it, the fingers beside the cheek, not before the face)
        _T.set(sh.x + sg * (0.14 + 0.05 * r1), sh.y + 0.01 + 0.07 * (i ? r2 : 1 - r2), sh.z + 0.17); _H.set(sg, -0.8, -0.2); on = true;
      } else if (i === free && p === 'wave') {
        const sw = Math.sin(this.t * 7 + r1 * 6);
        if (wide) _T.set(sh.x + sg * (0.25 + 0.07 * sw), sh.y + 0.15 + 0.06 * r2, sh.z + 0.12);
        else _T.set(sh.x + sg * (0.08 + 0.05 * sw), sh.y + 0.12 + 0.05 * r2, sh.z + 0.24);
        _H.set(sg, -0.6, -0.2); on = true;
      }
      if (!on) { this.curl(i, 0, 0); this.wrist(i, false); continue; }
      hd.localToWorld(_T);
      this.arm.applyArm(i, _T, _H.normalize().applyQuaternion(hq), w);
      this.wrist(i, true, p === 'up' ? 0.35 : 0.8, w);
      if (p === 'v') this.curl(i, 0, w);              // (index and middle up, the rest closed)
      else this.curl(i, 0, 0);
    }
  }

  // the hand of arm i stood up: its length along the forearm's way, `up` of the way on to straight up
  wrist(i, on, up = 0, w = 1) {
    const arm = this.arm.arms[i], b = arm.wrist;
    if (!on) {
      if (this.wrists[i]) { b.quaternion.copy(this.wrists[i]); this.wrists[i] = null; }
      return;
    }
    if (!this.wrists[i]) this.wrists[i] = b.quaternion.clone();
    else b.quaternion.copy(this.wrists[i]);              // (from the clip's turn each frame, not from ours of the last)
    b.getWorldPosition(_w).sub(arm.low.getWorldPosition(_v)).normalize();
    _w.lerp(_UP, up).normalize();
    aimAxis(b, _UP, _w, w);
  }

  // the fingers of hand i: the index and middle `two` of the way shut, the ring, little finger and thumb `rest`
  curl(i, two, rest) {
    const sd = this.hands.ok && this.hands.sides[i];
    if (!sd || (!two && !rest && !this.curled[i])) return;
    this.curled[i] = !!(two || rest);
    for (const g of sd.fingers) {
      const c = /^(Index|Middle)/.test(g.b.name) ? two : rest;
      g.b.quaternion.copy(g.rest);
      if (c) g.b.quaternion.multiply(_q.setFromAxisAngle(g.axis, g.a * c));
    }
  }
}

export class PhotoPeople {
  // groundAt(x, y): the walked ground's height at campus (x, y); inside(x, y): in a building
  constructor({ scene, cast, player, shadows, blobs, groundAt, inside }) {
    Object.assign(this, { scene, cast, player, shadows, blobs, groundAt, inside });
    this.actors = {};              // id -> { a, poser }
    this.ids = [];                 // the friends standing, in order
    this.pose = 'natural';
    this.anchor = null;            // the walker's eyes: { x, z (three), rx, rz (the row's way), fx, fz (facing them) }
    this.heroPoser = null;
  }

  get count() { return this.ids.length; }
  names() { return this.ids.map((id) => HERO[id].name); }
  poseName() { return POSES.find((p) => p.id === this.pose).name; }

  // heroes not walked as and not standing yet, in the cast's order (the first after the walker's own)
  pool() {
    const me = this.player.actor.id, i = Math.max(0, HEROES.indexOf(me));
    return [...HEROES.slice(i + 1), ...HEROES.slice(0, i)].filter((id) => id !== me && !this.ids.includes(id));
  }
  // a friend not in the photo, to hold the camera (the selfie and the walker's eyes need nobody)
  photographer() { return this.pool()[0] || null; }

  add() {
    if (this.ids.length >= MAX_FRIENDS) return null;
    const pool = this.pool().filter((id) => id !== this.holderId);
    const id = pool[0];
    if (!id) return null;
    let e = this.actors[id];
    if (!e) {
      const a = this.cast.make(id, undefined, null, heroScale(id));
      this.shadows?.addDynamic(a.holder);
      this.blobs?.addPerson(a);
      a.mixer.update(0.01);
      e = this.actors[id] = { a, poser: new Poser(a) };
    }
    this.ids.push(id);
    this.scene.add(e.a.holder);
    this.restyle();
    return HERO[id].name;
  }

  remove() {
    const id = this.ids.pop();
    if (!id) return null;
    const a = this.actors[id].a;
    if (a.holder.parent) this.scene.remove(a.holder);
    return HERO[id].name;
  }

  clear() {
    while (this.ids.length) this.remove();
    this.anchor = null;
    this.setHero(false);
  }

  setPose(id) { this.pose = id; this.restyle(); }
  nextPose() { const i = POSES.findIndex((p) => p.id === this.pose); this.setPose(POSES[(i + 1) % POSES.length].id); return this.poseName(); }

  // the clips for the pose: natural (each their own), arms folded, or standing under the arms' IK
  restyle() {
    const mix = this.pose === 'mix';
    this.ids.forEach((id, k) => {
      const { a, poser } = this.actors[id];
      const pose = mix ? MIX[k % MIX.length] : this.pose;
      const clip = pose === 'fold' ? 'idle-fold' : pose === 'natural' ? NATURAL[(k + 1) % NATURAL.length] : 'idle';
      a.stand = clip;
      play(a, clip, { fade: 0.4 });
      poser.set(pose);
    });
    if (this.heroPoser) {
      const a = this.player.actor;
      a.stand = this.pose === 'fold' ? 'idle-fold' : 'idle';
      this.heroPoser.set(mix ? 'v' : this.pose);
    }
  }

  // the walker in the photo (the selfie, a friend taking it): posed too; off: back to standing as before
  setHero(on) {
    const a = this.player.actor;
    if (on) {
      if (!this.heroPoser || this.heroPoser.a !== a) this.heroPoser = new Poser(a);
      this.restyle();
    } else if (this.heroPoser) {
      for (let i = 0; i < 2; i++) { this.heroPoser.curl(i, 0, 0); this.heroPoser.wrist(i, false); }
      this.heroPoser = null;
      a.stand = 'idle';
    }
  }

  // the walker's eyes: the row stands AHEAD m before them where they look (yaw: the way, three: forward (sin, cos))
  placeAhead(eye, yaw) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let d = AHEAD;
    // (not in a wall: closer, down to 1.5 m)
    while (d > 1.5 && this.inside(eye.x + fx * d, -(eye.z + fz * d))) d -= 0.3;
    this.anchor = { x: eye.x + fx * d, z: eye.z + fz * d, rx: -fz, rz: fx };
  }

  // every frame after the walker's update. mode: 'eye' | 'selfie' | 'friend'; cam: the camera's place (three);
  // hold: the selfie's hand point
  update(dt, mode, cam, hold) {
    const P = this.player.pos;
    const n = this.ids.length;
    // the row: beside the walker (alternately to either side, out from the middle) or before the eyes (centred)
    let ox, oz, rx, rz, back = 0;
    if (mode === 'eye') {
      if (!this.anchor) this.placeAhead(cam, Math.atan2(cam.x - P.x, cam.z - P.z) || 0);
      ({ x: ox, z: oz, rx, rz } = this.anchor);
    } else {
      let ux = cam.x - P.x, uz = cam.z - P.z;
      const l = Math.hypot(ux, uz) || 1;
      ux /= l; uz /= l;
      ox = P.x; oz = P.z; rx = -uz; rz = ux;
      back = mode === 'selfie' ? 0.32 : 0.08;
      ox -= ux * back; oz -= uz * back;
    }
    // (places along the row, in gaps: the walker's own is 0 when in it)
    const at = (k) => (mode === 'eye' ? k - (n - 1) / 2 : (k % 2 ? -1 : 1) * (Math.floor(k / 2) + 1));
    const all = this.ids.map((_, k) => at(k));
    if (mode !== 'eye') all.push(0);
    const lo = Math.min(...all), hi = Math.max(...all);
    // (the row runs toward the holder's own -x: facing the camera, their +x is the other way)
    const openOf = (u) => (all.length < 2 ? 0 : u === hi ? -1 : u === lo ? 1 : 0);
    if (this.heroPoser) this.heroPoser.open = mode === 'eye' ? 0 : openOf(0);
    this.ids.forEach((id, k) => {
      const { a, poser } = this.actors[id];
      // (the selfie: nearer together, leaning in to the one holding it)
      const gap = mode === 'selfie' ? 0.5 : GAP;
      const s = at(k) * gap;
      poser.open = openOf(at(k));
      // (a little before or behind the row, a little off the camera: each their own way)
      const off = (poser.v[1] - 0.5) * 2 * LOOSE.depth;
      const x = ox + rx * s - rz * off, z = oz + rz * s + rx * off;
      const h = this.groundAt(x, -z);
      a.holder.position.set(x, h, z);
      a.holder.rotation.y = Math.atan2(cam.x - x, cam.z - z) + (poser.v[2] - 0.5) * 2 * LOOSE.yaw;
      a.mixer.update(dt);
      poser.apply(dt);
    });
    if (this.heroPoser && mode !== 'eye') this.heroPoser.apply(dt, mode === 'selfie' ? hold : null);
  }

  // everybody in the photo smiles (characters.js: a line of no words but a glad one moves the near face)
  smile(hero) {
    const t = faceClock.t;
    for (const id of this.ids) speaks(this.actors[id].a.holder, '~', t, t + 2.5);
    if (hero) speaks(this.player.actor.holder, '~', t, t + 2.5);
  }
}
