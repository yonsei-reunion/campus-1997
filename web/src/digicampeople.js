// The people in a photo (digicam.js): the friends who come to stand in it, and everybody's pose. Friends are heroes
// of the cast other than the one walked as (characters.js HEROES), made once and kept for the next photo. Where they
// stand: in a row beside the walker, facing the camera (the selfie, a friend taking it), or a few metres ahead
// of the eyes where the walker looks (the walker's own eyes). The poses are the clips the rigs have (standing,
// arms folded) and arms laid by two-bone IK over them (armpose.js ArmPose): a V sign, a wave, both arms up. The
// selfie's own right hand holds the camera out (the hand just behind it, out of the frame).
// update() runs after the walker's mixer and before the frame is drawn.

import * as THREE from 'three';
import { HEROES, HERO, heroScale, play, speaks, faceClock } from './characters.js';
import { ArmPose, Hands } from './armpose.js';

export const MAX_FRIENDS = 4;
export const POSES = [
  { id: 'natural', name: '자연스럽게' },
  { id: 'v', name: '브이' },
  { id: 'wave', name: '손 흔들기' },
  { id: 'up', name: '만세' },
  { id: 'fold', name: '팔짱' },
];
const GAP = 0.62;                  // m between two in a row, shoulder to shoulder
const AHEAD = 3.4;                 // m: the row before the walker's eyes
const BLEND = 0.35;                // s: a pose coming in
const NATURAL = ['idle', 'idle-shift', 'idle', 'idle-fold'];     // the friends' own way of standing, by their place
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion();
const _T = new THREE.Vector3(), _H = new THREE.Vector3();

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
  }

  set(pose) { if (pose !== this.pose) { this.pose = pose; this.w = 0; } }

  // after the mixer. hold: a world point the right hand holds out to (the selfie's camera), or null
  apply(dt, hold = null) {
    const a = this.a, hd = a.holder, p = this.pose;
    this.t += dt;
    this.w = Math.min(1, this.w + dt / BLEND);
    const w = this.w * this.w * (3 - 2 * this.w);
    const arms = p === 'v' || p === 'wave' || p === 'up';
    if (!this.arm.ok || (!arms && !hold)) { this.curl(0, 0, 0); this.curl(1, 0, 0); return; }
    hd.updateMatrixWorld(true);
    const hq = hd.getWorldQuaternion(_q);
    // the hand that poses: the right one, or the left while the right holds the camera
    const free = hold ? 0 : 1;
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
      if (p === 'up') { _T.set(sh.x + sg * 0.08, sh.y + 0.46, sh.z + 0.06); _H.set(sg, 0, -0.2); on = true; }
      else if (i === free && p === 'v') { _T.set(sh.x + sg * 0.13, sh.y + 0.3, sh.z + 0.12); _H.set(sg, -0.8, -0.2); on = true; }      // (beside the face, not before it)
      else if (i === free && p === 'wave') {
        _T.set(sh.x + sg * (0.24 + 0.08 * Math.sin(this.t * 7)), sh.y + 0.34, sh.z + 0.08); _H.set(sg, -0.6, -0.2); on = true;
      }
      if (!on) { this.curl(i, 0, 0); continue; }
      hd.localToWorld(_T);
      this.arm.applyArm(i, _T, _H.normalize().applyQuaternion(hq), w);
      if (p === 'v') this.curl(i, 0, w);              // (index and middle up, the rest closed)
      else this.curl(i, 0, 0);
    }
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
    this.ids.forEach((id, k) => {
      const { a, poser } = this.actors[id];
      const clip = this.pose === 'fold' ? 'idle-fold' : this.pose === 'natural' ? NATURAL[(k + 1) % NATURAL.length] : 'idle';
      a.stand = clip;
      play(a, clip, { fade: 0.4 });
      poser.set(this.pose);
    });
    if (this.heroPoser) {
      const a = this.player.actor;
      a.stand = this.pose === 'fold' ? 'idle-fold' : 'idle';
      this.heroPoser.set(this.pose);
    }
  }

  // the walker in the photo (the selfie, a friend taking it): posed too; off: back to standing as before
  setHero(on) {
    const a = this.player.actor;
    if (on) {
      if (!this.heroPoser || this.heroPoser.a !== a) this.heroPoser = new Poser(a);
      this.restyle();
    } else if (this.heroPoser) {
      this.heroPoser.curl(0, 0, 0); this.heroPoser.curl(1, 0, 0);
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
    this.ids.forEach((id, k) => {
      const { a, poser } = this.actors[id];
      // (the selfie: nearer together, leaning in to the one holding it)
      const gap = mode === 'selfie' ? 0.5 : GAP;
      const s = mode === 'eye' ? (k - (n - 1) / 2) * gap : (k % 2 ? -1 : 1) * (Math.floor(k / 2) + 1) * gap;
      const x = ox + rx * s, z = oz + rz * s;
      const h = this.groundAt(x, -z);
      a.holder.position.set(x, h, z);
      a.holder.rotation.y = Math.atan2(cam.x - x, cam.z - z);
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
