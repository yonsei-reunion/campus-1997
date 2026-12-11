// The head turned to what a person looks at, over the clip's own motion: the eyes' way is taken by the head, the neck
// and a little by the chest (the shoulders come round a few degrees with a look far to the side, as a person's do),
// eased in and out (a spring without overshoot: the head neither snaps round nor drifts at one speed).
//
// The mixer writes a bone only when its track's value has changed, so a turn left in the bone would go on top of the
// next frame's: release() BEFORE the mixer runs puts back what the clip had (the mixer then writes over it, or leaves
// what is still the clip's value), update() after it turns the bones again.  Whatever else poses these bones after
// update() (armpose.js Stance: the head of one who holds a ball) finds ours as its clip's and goes on top for a frame.
import * as THREE from 'three';

//  max    the furthest to either side, rad (beyond it the body has to turn: life.js)
//  share  of the turn: chest, neck, head (together 1)
//  w      the spring's rate, 1/s (a turn of 60 degrees takes about half a second)
//  nod    the furthest down / up, rad; the neck's share of it
export const LOOK = { max: 1.2, share: [0.16, 0.32, 0.52], w: 8.5, nod: [0.45, 0.4], neck: 0.4, still: 0.003 };
const NAMES = ['Chest', 'Neck', 'Head'];
const UP = new THREE.Vector3(0, 1, 0);
const _pq = new THREE.Quaternion(), _r = new THREE.Quaternion(), _t = new THREE.Quaternion(), _x = new THREE.Vector3();

export class HeadLook {
  // root: the person's skeleton root (characters.js Cast.make: a.root); top: its holder (turned to the heading)
  constructor(root, top) {
    this.top = top;
    this.parts = NAMES.map((n, i) => ({ b: root.getObjectByName(n), share: LOOK.share[i], clip: new THREE.Quaternion(), on: false }));
    this.ok = this.parts.every((p) => p.b);
    this.yaw = 0; this.vy = 0; this.pitch = 0; this.vp = 0;
  }

  // call before the mixer's update
  release() {
    if (!this.ok) return;
    for (const p of this.parts) {
      if (!p.on) continue;
      p.b.quaternion.copy(p.clip);
      p.on = false;
    }
  }

  // at once as the clip has it (somebody far off, or taken by a scene of its own); before the mixer runs, or after a
  // release()
  reset() { this.release(); this.yaw = this.vy = this.pitch = this.vp = 0; }

  // the body came round by d rad (to the left) under a look that stays on what it was on: the head keeps its way
  // (somebody turning to face you does not sweep the eyes past you and back)
  turned(d) { if (this.yaw || this.vy) this.yaw = Math.max(-LOOK.max, Math.min(LOOK.max, this.yaw - d)); }

  // call after the mixer's update: the look eased towards yawTo (rad to the person's left of where the body faces)
  // and pitchTo (rad down), and the bones turned by where it has got to
  update(dt, yawTo = 0, pitchTo = 0) {
    if (!this.ok) return;
    const w = LOOK.w, h = Math.min(dt, 0.05);
    yawTo = Math.max(-LOOK.max, Math.min(LOOK.max, yawTo));
    pitchTo = Math.max(-LOOK.nod[1], Math.min(LOOK.nod[0], pitchTo));
    this.vy += (w * w * (yawTo - this.yaw) - 2 * w * this.vy) * h;
    this.yaw += this.vy * h;
    this.vp += (w * w * (pitchTo - this.pitch) - 2 * w * this.vp) * h;
    this.pitch += this.vp * h;
    if (Math.abs(this.yaw) < LOOK.still && Math.abs(this.pitch) < LOOK.still && !yawTo && !pitchTo) {
      this.yaw = this.vy = this.pitch = this.vp = 0;
      return;
    }
    // (the nod about the axis across the way the head has come to face)
    const face = this.top.rotation.y + this.yaw;
    _x.set(Math.cos(face), 0, -Math.sin(face));
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i], b = p.b;
      p.clip.copy(b.quaternion);
      // the turn of everything above the bone, as the bones stand now (ours of this frame in them)
      _pq.identity();
      for (let o = b.parent; o; o = o.parent) { _pq.premultiply(o.quaternion); if (o === this.top) break; }
      _r.setFromAxisAngle(UP, this.yaw * p.share);
      if (i) _r.premultiply(_t.setFromAxisAngle(_x, this.pitch * (i === 1 ? LOOK.neck : 1 - LOOK.neck)));
      // in the bone's parent's frame: parent^-1 · turn · parent · bone
      b.quaternion.premultiply(_pq).premultiply(_r).premultiply(_pq.invert());
      p.on = true;
    }
  }
}
