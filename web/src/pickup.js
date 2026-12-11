// 농구 시합 (the title card's game, or ./?game=pickup): a game of basketball on the court before 대강당 -- the yard
// with its two portable hoops facing each other, 20 m apart (campus.json statues.court; no lines on the asphalt in
// 1997: reference/고증/4.5). Three to six a side on the whole court, or three or four a side on one hoop (하프코트);
// the twelve you can walk as other than 서연 (her skirt), each with a position and abilities of their own
// (pickuprules.js), 성구 alone dunks. Two halves; a tie goes on till the next basket.
//
// The view is one camera from 대강당's side, looking across the court towards 백양로, as the side view of the
// basketball games of the PCs of the day; you play one of your team at a time (whoever has the ball; in defence the
// one you choose). Everything else is played by the rules below (think()). The court's lines are chalked for the
// game alone (the yard had none) and go with it; the walker waits unseen, the walk's crowd keeps off.
//
// Motions: running and standing are the rig's own clips; the shot, the chest pass and the catch are ballpose.js
// (arms by IK over the clip); the dribble, the lay-up, the dunk, the jump and the reach for a steal are posed here the
// same way. The clips of the game alone (assets/models/people/hoops-*.glb: dribbling, a defender's stance and slide,
// the jump: blender/mocap.py HOOPS) are fetched when a game starts and are not in the rig files.
//
// Loaded only when the game is opened (main.js loadPickup).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HERO, heroScale, play, locomotion } from './characters.js';
import { BallForm, makeBall, R, SHOT, PASS } from './ballpose.js';
import { tallOf, isWoman } from './who.js';
import { safeGet, safeSet, versioned } from './util.js';
import { POS, ROSTER, IDS, STATS, MODES, LENGTHS, LEVELS, SHOT_CLOCK, SPOTS, DIM, rankOf, draft, isThree, shotChance, tally } from './pickuprules.js';
import './pickup.css';

const G = 9.8;
const TEAMS = [{ name: '청팀', vest: '#1c3f94', css: 'blue' }, { name: '백팀', vest: '#f1eee4', css: 'white' }];
// the parts of each model's top (its materials' names: blender/characters.py), worn in the team's colour
const TOPS = { p01: ['LightBrown'], p02: ['Check', 'LightGreen'], p03: ['Purple'], p04: ['Purple'], p06: ['Suit'], p09: ['White'], p10: ['White'],
  p12: ['LimeGreen', 'Rib'], p13: ['Black'], p15: ['LimeGreen', 'Stripe'], p16: ['Green', 'LightGreen'], p17: ['Black'] };
const KEY = { shoot: ['Space', 'KeyJ', 'KeyX'], pass: ['KeyK', 'KeyZ', 'Enter'], steal: ['KeyL', 'KeyC'],
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'] };
const RECORDS = 'y97-pickup-records', PREFS = 'y97-pickup-prefs';
const HOOPS = { 'rig-umc': 'hoops-umc', 'rig-women': 'hoops-women' };
// the view: metres behind the near sideline and over the yard, where it looks (across the court, up), its angle (16 : 9),
// how far either side of the middle it shows without moving
const VIEW = { back: 6.5, up: 5.2, ly: -0.3, lz: 0.6, fov: 44, span: 8 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- sounds (the game's own, not through the walk's
// master: that is turned down as in any interior)
class Sfx {
  constructor(sound) { this.s = sound; this.g = null; this.bedG = null; }
  get out() {
    const s = this.s;
    if (!s?.ctx || s.ctx.state !== 'running') return null;
    if (!this.g) { this.g = s._gain(0.9); this.g.connect(s.ctx.destination); }
    this.g.gain.value = s.on ? 0.9 : 0;
    return this.g;
  }
  bounce(k = 1) {
    const o = this.out; if (!o) return;
    this.s._tone(o, { f: 210, f1: 95, gain: 0.32 * k, attack: 0.002, decay: 0.11 });
    this.s._burst(o, { f: 1400, q: 0.7, gain: 0.16 * k, attack: 0.001, decay: 0.025 });
  }
  rim() {
    const o = this.out; if (!o) return;
    for (const [f, g, d] of [[412, 0.22, 0.22], [1096, 0.14, 0.3], [2314, 0.07, 0.16]]) this.s._tone(o, { f, gain: g, attack: 0.001, decay: d });
  }
  board() { const o = this.out; if (o) this.s._tone(o, { f: 170, f1: 110, gain: 0.4, attack: 0.002, decay: 0.14 }); }
  swish() { const o = this.out; if (o) this.s._burst(o, { f: 5200, f1: 2600, q: 0.8, gain: 0.3, attack: 0.02, decay: 0.2 }); }
  catch() { const o = this.out; if (o) this.s._burst(o, { f: 900, q: 0.6, gain: 0.2, attack: 0.001, decay: 0.04 }); }
  whistle(long = false) {
    const o = this.out; if (!o) return;
    const t0 = this.s.ctx.currentTime, n = long ? 9 : 5;
    for (let i = 0; i < n; i++) this.s._tone(o, { at: t0 + i * 0.045, type: 'square', f: i % 2 ? 2870 : 2750, gain: 0.05, attack: 0.004, hold: 0.03, decay: 0.03 });
  }
  buzzer() {
    const o = this.out; if (!o) return;
    for (const f of [196, 198.5]) this.s._tone(o, { type: 'sawtooth', f, gain: 0.07, attack: 0.01, hold: 0.85, decay: 0.12 });
  }
  beep(hi = false) { const o = this.out; if (o) this.s._tone(o, { type: 'square', f: hi ? 1320 : 880, gain: 0.05, attack: 0.004, hold: hi ? 0.3 : 0.1, decay: 0.05 }); }
}

// the arm bones turned here after the mixer: three's mixer writes a bone only when its track's value has changed, so
// what was turned is put back to the clip's before the mixer runs again
class ArmKeep {
  constructor(root) {
    this.list = ['UpperArmL', 'UpperArmR', 'LowerArmL', 'LowerArmR', 'WristL', 'WristR'].map((n) => root.getObjectByName(n)).filter(Boolean)
      .map((b) => ({ b, clip: b.quaternion.clone(), set: b.quaternion.clone(), on: false }));
  }
  restore() { for (const x of this.list) { if (x.on && x.b.quaternion.equals(x.set)) x.b.quaternion.copy(x.clip); x.on = false; } }
  capture() { for (const x of this.list) x.clip.copy(x.b.quaternion); }
  mark() { for (const x of this.list) { x.set.copy(x.b.quaternion); x.on = !x.set.equals(x.clip); } }
}

// one hand laid as given (armpose.js Hands.grip for one side): h the way it points, n the way the palm faces (world)
function layHand(hands, i, h, n, w, curl) {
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

export class Pickup {
  // o: { scene, camera, player, cast, sound, mobile, court (campus.json statues.court), shadows, blobs, crowd,
  //      ensure: (x, y) => Promise | null (the halls round the court built: chunks.js), hero: () => id,
  //      portrait: (id) => canvas | null, fade: (on, text) => Promise, onStart: async () => void (under the black:
  //      the walk's other things let go of), onBegin: (game) => void, onQuit: (game) => void, onFail: (err) => void }
  constructor(o) {
    this.o = o;
    this.state = 'off';               // off | loading | play | over
    this.pickOpen = false;
    this.resultsOpen = false;
    this.auto = false;                // (headless checks: your team plays by itself too)
    this.sfx = new Sfx(o.sound);
    this.clips = null;                // { rig: { clips: [AnimationClip], meta: {name: {...}} } }, once fetched
    this.keys = new Set();
    this.hidden = new Set();          // the walk's people kept out of sight meanwhile
    this.held = false;
    this.paused = false;
    this.players = [];
    this.in = { x: 0, y: 0, shoot: false, shootDown: false, shootUp: false, pass: false, steal: false };
    this.prefs = { mode: 'full', n: 4, mins: 2, level: 'normal' };
    try { Object.assign(this.prefs, JSON.parse(safeGet(PREFS) || '{}')); } catch { /* as they are */ }
    if (!MODES[this.prefs.mode]) this.prefs.mode = 'full';
    if (!MODES[this.prefs.mode].sizes.includes(this.prefs.n)) this.prefs.n = 4;
    if (!LENGTHS.includes(this.prefs.mins)) this.prefs.mins = 2;
    if (!LEVELS[this.prefs.level]) this.prefs.level = 'normal';
    this.dom();
    this.listen();
  }

  get on() { return this.state !== 'off'; }
  get active() { return this.state === 'play' || this.state === 'over'; }
  get busy() { return this.pickOpen || this.resultsOpen || this.state === 'loading'; }

  // ---------------------------------------------------------------- the court's frame
  // court (X along it from the south stand to the north one, Y across towards 백양로, Z up) to the world
  world(x, y, z, out = new THREE.Vector3()) {
    const F = this.F;
    return out.copy(F.o).addScaledVector(F.ex, x).addScaledVector(F.ey, y).addScaledVector(UP, z);
  }
  court(v) { const F = this.F, dx = v.x - F.o.x, dz = v.z - F.o.z; return { x: dx * F.ex.x + dz * F.ex.z, y: dx * F.ey.x + dz * F.ey.z, z: v.y - F.o.y }; }
  // a holder's rotation.y facing along the court's angle a (cos a along X, sin a along Y)
  yawOf(a) { const F = this.F, c = Math.cos(a), s = Math.sin(a); return Math.atan2(F.ex.x * c + F.ey.x * s, F.ex.z * c + F.ey.z * s); }
  // the one the keys move (not while the game plays itself: headless checks)
  mine(p) { return p === this.ctrl && !this.auto; }
  count(k) { this.counts[k] = (this.counts[k] || 0) + 1; }
  rimOf(team) { return { x: this.att[team] * this.F.rimX, y: 0 }; }

  // ---------------------------------------------------------------- the clips of the game alone
  async loadClips() {
    if (this.clips) return this.clips;
    const out = {}, loader = new GLTFLoader();
    await Promise.all(Object.entries(HOOPS).map(async ([rig, file]) => {
      try {
        const g = await loader.loadAsync(versioned(`assets/models/people/${file}.glb`));
        let meta = {};
        g.scene.traverse((q) => { if (typeof q.userData?.hoops === 'string') { try { meta = JSON.parse(q.userData.hoops); } catch { /* none */ } } });
        out[rig] = { clips: g.animations, meta };
      } catch (err) { console.warn(`pickup: no ${file}.glb`, err); out[rig] = { clips: [], meta: {} }; }
    }));
    return (this.clips = out);
  }

  // ---------------------------------------------------------------- a game
  async begin() {
    if (this.state !== 'off') return;
    const o = this.o, cfg = { ...this.prefs, hero: this.hero, teams: this.teams };
    this.cfg = cfg;
    this.state = 'loading';
    this.closePicker(true);
    safeSet(PREFS, JSON.stringify(this.prefs));
    o.sound?.start?.();
    const fading = o.fade(true, '농구장에 모이는 중…');
    try {
      const C = o.court, c = Math.cos(C.rot), s = Math.sin(C.rot);
      const [clips] = await Promise.all([this.loadClips(), o.ensure?.(C.pos[0], C.pos[1])]);
      await fading;
      await o.onStart?.();
      // the court's frame (three: campus (x, y) at (x, h, -y)): X along the hoops' line, +Y away from 대강당 (the
      // camera's side is -Y), the yard's level under its middle. Its width: the level asphalt between the foot of
      // 대강당's flight and the paving's edge on 백양로's side (12 m; the hoops stand 20.18 m apart baseline to baseline)
      const pl = o.player;
      const floor = pl.groundAt(C.pos[0], -C.pos[1], 1000) ?? C.h;
      this.scene = o.scene;
      this.F = { o: new THREE.Vector3(C.pos[0], floor, -C.pos[1]), ex: new THREE.Vector3(c, 0, -s), ey: new THREE.Vector3(-s, 0, -c),
        half: C.L / 2, wide: Math.min(C.W / 2, 6), rimX: C.L / 2 - DIM.rimIn, boardX: C.L / 2 - 1.2, rimZ: DIM.rimZ, rimR: 0.235, three: DIM.three };
      // the walker: on the court, unseen, the view not theirs
      pl.teleport(C.pos[0], C.pos[1]);
      Object.assign(pl, { enabled: false, scripted: true, hideBody: true, speed: 0 });
      pl.keys.clear();
      this.build(clips);
    } catch (err) {
      console.error(err);
      this.teardown();
      this.state = 'off';
      await o.fade(false);
      o.onFail?.(err);
      return;
    }
    this.cam0 = { fov: o.camera.fov };
    o.onBegin?.(this);
    this.state = 'play';
    document.body.classList.add('pickup');
    this.hud.hidden = false;
    this.touchEl.hidden = !o.mobile;
    this.startPeriod(1, true);
    this.frame(0);
    await new Promise((r) => requestAnimationFrame(r));
    await o.fade(false);
  }

  build(clips) {
    const o = this.o, cfg = this.cfg, F = this.F;
    this.level = LEVELS[cfg.level];
    this.half = cfg.mode === 'half';
    this.att = this.half ? [1, 1] : [1, -1];
    this.score = [0, 0];
    this.counts = {};                 // what happened how often (headless checks)
    this.players = [];
    this.teamsP = [[], []];
    this.things = new THREE.Group();
    this.things.name = 'pickup';
    this.scene.add(this.things);
    for (let t = 0; t < 2; t++) cfg.teams[t].forEach((id, i) => {
      const src = o.cast.models[id];
      const colors = {};
      for (const k of TOPS[id] || []) colors[k] = TEAMS[t].vest;
      const a = o.cast.make(id, null, { colors, glasses: !!src.glasses, blink: (i * 5 + t * 3) % 12, print: false }, heroScale(id));
      a.stand = 'idle';
      const rig = clips[src.rig] || { clips: [], meta: {} };
      for (const c of rig.clips) a.actions[c.name] = a.mixer.clipAction(c);
      this.scene.add(a.holder);
      a.holder.position.copy(this.world(0, 0, 0));
      a.holder.updateMatrixWorld(true);
      a.mixer.update(0);
      const st = ROSTER[id], h = tallOf(id) * a.tall;
      // (their shadows: the walk's own, the sun's map or the phones' blobs)
      o.shadows?.addDynamic(a.holder);
      o.blobs?.addPerson(a);
      const p = { id, name: HERO[id]?.name ?? id, team: t, idx: i, rank: rankOf(id), pos: st.pos, st, a, h, meta: rig.meta,
        form: new BallForm(a), keep: new ArmKeep(a.root), woman: isWoman(id),
        x: 0, y: 0, z: 0, vx: 0, vy: 0, dir: 0, state: 'free', t: 0, tr: null, cool: 0, stun: 0, posed: false,
        speed: (2.7 + 3.5 * st.spd / 100) * (t === 1 ? this.level.speed : 1), jumpH: 0.3 + 0.38 * st.reb / 100, reach: 1.3 * h, reachW: 1.1 * h,
        pts: 0, made: 0, tried: 0, stl: 0, rebs: 0, blk: 0,
        ai: { t: 0, plan: 'spot', until: 0, wx: 0, wy: 0, wt: 0, jumpAt: null, reb: null, cut: 0, front: 0, side: 1 }, drib: 0, freeW: 0,
        want: { x: 0, y: 0, k: 0, face: null, out: false } };
      // (how high the wrists go, the arms straight up: the dunk's jump, a ball caught overhead)
      if (p.form.ok) { p.reachW = ((p.form.sh[0].y + p.form.sh[1].y) / 2 + p.form.A * 0.97) * a.tall; p.reach = p.reachW + 0.22; }
      this.players.push(p);
      this.teamsP[t].push(p);
    });
    // who guards whom: the same place in the order of positions
    for (let t = 0; t < 2; t++) this.teamsP[t].forEach((p, i) => { p.mark = this.teamsP[1 - t][i]; });
    // the ball (its shadow: the sun's map, or on a phone a spot under it), the ring under the one you play
    this.ballMesh = makeBall();
    this.things.add(this.ballMesh);
    this.ballBlob = null;
    if (o.mobile || !o.shadows) {
      this.ballBlob = new THREE.Mesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
      this.ballBlob.renderOrder = 2;
      this.things.add(this.ballBlob);
    } else o.shadows.addDynamic(this.ballMesh, 1.2);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.95, depthWrite: false }));
    this.ring.renderOrder = 3;
    this.things.add(this.ring);
    this.things.add(this.lines());
    this.ball = { state: 'dead', x: 0, y: 0, z: R, vx: 0, vy: 0, vz: 0, holder: null, last: null, spin: 0 };
    this.ctrl = this.teamsP[0].find((p) => p.id === cfg.hero) || this.teamsP[0][0];
    this.off = 0;
    this.period = 1;
    this.clock = cfg.mins * 60;
    this.shotClock = SHOT_CLOCK;
    this.phase = 'dead';
    this.dead = null;
    this.mustClear = false;
    this.camX = this.half ? 4.5 : 0;
    this.shake = 0;
    this.msgT = 0;
    this.tNow = 0;
  }

  // the court's lines, chalked for the game (the yard has none): the sidelines and baselines, the middle line and its
  // circle, each hoop's lane and free-throw circle, the three-point line (6.25 m: cut off by the sidelines of this
  // narrow court). One basket: that half alone
  lines() {
    const F = this.F, pos = [], hl = F.half, hw = F.wide, lw = 0.06, z = 0.02;
    const line = (x0, y0, x1, y1) => {
      const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy) || 1, ox = -dy / n * lw / 2, oy = dx / n * lw / 2;
      const q = [[x0 + ox, y0 + oy], [x0 - ox, y0 - oy], [x1 - ox, y1 - oy], [x1 + ox, y1 + oy]].map(([x, y]) => this.world(x, y, z));
      for (const i of [0, 1, 2, 0, 2, 3]) pos.push(q[i].x, q[i].y, q[i].z);
    };
    const arc = (cx, cy, r, a0, a1, seg, keep = () => true) => {
      for (let k = 0; k < seg; k++) {
        const b0 = a0 + (a1 - a0) * k / seg, b1 = a0 + (a1 - a0) * (k + 1) / seg;
        const p = [cx + r * Math.cos(b0), cy + r * Math.sin(b0)], q = [cx + r * Math.cos(b1), cy + r * Math.sin(b1)];
        if (keep(...p) && keep(...q)) line(...p, ...q);
      }
    };
    const x0 = this.half ? 0 : -hl;
    line(x0, -hw, hl, -hw); line(hl, -hw, hl, hw); line(hl, hw, x0, hw); line(x0, hw, x0, -hw);
    if (!this.half) line(0, -hw, 0, hw);
    arc(0, 0, 1.8, this.half ? -Math.PI / 2 : 0, this.half ? Math.PI / 2 : 2 * Math.PI, this.half ? 16 : 32);
    for (const sg of this.half ? [1] : [-1, 1]) {
      const bx = sg * hl, ft = bx - sg * 5.8, hx = sg * F.rimX, inside = (x, y) => Math.abs(y) <= hw && Math.abs(x) <= hl;
      line(bx, -3.0, ft, -1.8); line(bx, 3.0, ft, 1.8); line(ft, -1.8, ft, 1.8);
      arc(ft, 0, 1.8, sg > 0 ? Math.PI / 2 : -Math.PI / 2, sg > 0 ? 3 * Math.PI / 2 : Math.PI / 2, 16);
      arc(hx, 0, F.three, sg > 0 ? Math.PI / 2 : -Math.PI / 2, sg > 0 ? 3 * Math.PI / 2 : Math.PI / 2, 40, inside);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf2efe6, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    m.name = 'pickup_lines';
    m.renderOrder = 1;
    return m;
  }

  // the players and the game's things off the court
  clearGame() {
    for (const p of this.players || []) { p.form?.rest(); p.a.mixer.stopAllAction(); p.a.holder.parent?.remove(p.a.holder); }
    this.players = [];
    if (this.things) {
      this.things.traverse((q) => { if (q.isMesh) { q.geometry.dispose(); q.material.dispose(); } });
      this.things.parent?.remove(this.things);
      this.things = null;
    }
  }
  teardown() {
    this.clearGame();
    for (const hd of this.hidden) hd.visible = true;
    this.hidden.clear();
    const pl = this.o.player;
    Object.assign(pl, { scripted: false, hideBody: false, camOverride: null });
    this.scene = null;
  }
  // the walk's crowd: those who wander onto the court are not seen till the game is over
  clearCrowd() {
    const F = this.F, r2 = (F.half + 5) ** 2;
    for (const p of this.o.crowd?.people ?? []) {
      const hd = p.a?.holder;
      if (!hd) continue;
      const near = (hd.position.x - F.o.x) ** 2 + (hd.position.z - F.o.z) ** 2 < r2;
      if (near && hd.visible) { hd.visible = false; this.hidden.add(hd); }
      else if (!near && this.hidden.has(hd)) { hd.visible = true; this.hidden.delete(hd); }
    }
  }

  // let go of the game: back to the walk (main.js onQuit)
  stop() {
    this.closePicker();
    if (this.state === 'off' || this.state === 'loading') return;
    const o = this.o;
    this.closeResults();
    this.hud.hidden = true;
    this.touchEl.hidden = true;
    this.label.hidden = true;
    document.body.classList.remove('pickup');
    this.state = 'off';
    if (this.cam0) { o.camera.fov = this.cam0.fov; o.camera.updateProjectionMatrix(); }
    this.teardown();
    o.onQuit?.(this);
    this.keys.clear();
  }

  // ---------------------------------------------------------------- periods, dead balls
  // everybody set down for the start of a half: the team with the ball about its guard, the other between them and
  // its basket
  startPeriod(n, first = false) {
    this.period = n;
    this.clock = n > 2 ? 0 : this.cfg.mins * 60;
    if (!this.half && n === 2) this.att = [-1, 1];
    const team = n % 2 ? 0 : 1;                           // (you first, they after the break; then you again)
    this.off = team;
    const F = this.F, N = this.cfg.n, ball = this.ball;
    for (const p of this.players) { Object.assign(p, { z: 0, vx: 0, vy: 0, state: 'free', t: 0, tr: null, stun: 0, cool: 0 }); p.ai.reb = null; p.ai.jumpAt = null; }
    const s = this.att[team];
    if (this.half) {
      this.teamsP[team].forEach((p, i) => { const sp = this.spotOf(p); p.x = sp.x; p.y = sp.y; });
    } else {
      this.teamsP[team].forEach((p, i) => { p.x = -s * (i ? 2.2 + 1.3 * i : 0.9); p.y = i ? (i % 2 ? -1 : 1) * (1.8 + 1.1 * i) : 0; });
    }
    for (const p of this.teamsP[1 - team]) {
      const m = p.mark, rim = this.rimOf(team), dx = rim.x - m.x, dy = rim.y - m.y, l = Math.hypot(dx, dy) || 1, g = this.half ? 1.3 : 3.2;
      p.x = m.x + dx / l * g; p.y = m.y + dy / l * g;
    }
    for (const p of this.players) { const r = this.rimOf(team), to = p.team === team ? r : p.mark; p.dir = Math.atan2(to.y - p.y, to.x - p.x); }
    const g = this.teamsP[team][0];
    this.give(g);
    ball.last = g;
    this.mustClear = false;
    this.shotClock = SHOT_CLOCK;
    this.phase = 'ready';
    this.readyT = first ? 2.6 : 2.0;
    this.readyN = 3;
    this.say(n === 1 ? `${MODES[this.cfg.mode].name} ${this.cfg.n} : ${this.cfg.n}` : n === 2 ? '후반' : '연장 · 먼저 넣는 팀이 이겨요', 1800);
    this.pickCtrl();
  }

  // the ball into a player's hands
  give(p) {
    const b = this.ball, was = this.off;
    b.state = 'held'; b.holder = p; b.last = p; b.catchBy = null;
    p.state = 'hold'; p.t = 0;
    if (p.team !== was) this.turnover(p.team, true);
    this.off = p.team;
    for (const q of this.players) q.ai.reb = null;
    if (p.team === 0) this.ctrl = p;
    else if (was === 0) this.pickCtrl();
  }
  // the other team's ball
  turnover(team, live) {
    this.off = team;
    this.shotClock = SHOT_CLOCK;
    if (this.half && live) this.mustClear = true;
    for (const p of this.players) { p.ai.t = 0.2 + Math.random() * 0.3; p.ai.plan = 'spot'; }
  }

  // a dead ball: `kind` score | out | clock (the 24 seconds); `team` gets it. The whole court: one of them takes it
  // out of bounds (under the basket after a score, else where it went out) and passes it in; one basket: their guard
  // takes it at the top
  deadBall(kind, team, at = null) {
    const F = this.F, b = this.ball;
    if (this.phase !== 'live') return;
    this.phase = 'dead';
    for (const p of this.players) { p.ai.reb = null; p.ai.jumpAt = null; }
    const T = this.teamsP[team];
    let spot, taker, recv = null, recvAt = null;
    if (this.half) {
      taker = T[0];
      spot = { x: F.rimX - 8.4, y: 0 };
    } else if (kind === 'score') {
      const s = -this.att[team];                    // (their own basket's end)
      spot = { x: s * (F.half + 0.7), y: (b.y > 0 ? 1 : -1) * 1.7 };
      taker = [...T].sort((p, q) => d2(p, spot) - d2(q, spot)).find((p) => p !== T[0]) || T[0];
      recv = T[0] === taker ? T[1] : T[0];
      recvAt = { x: s * (F.half - 4.6), y: -spot.y * 1.2 };
    } else {
      const p = at || b;
      const side = Math.abs(p.y) / F.wide > Math.abs(p.x) / F.half;
      spot = side ? { x: clamp(p.x, -F.half + 1, F.half - 1), y: Math.sign(p.y || 1) * (F.wide + 0.6) }
        : { x: Math.sign(p.x || 1) * (F.half + 0.7), y: clamp(p.y, -F.wide + 1, F.wide - 1) || 1.5 };
      if (!side && Math.abs(spot.y) < 1.5) spot.y = 1.7 * Math.sign(spot.y || 1);     // (not behind the board)
      taker = [...T].sort((p2, q) => d2(p2, spot) - d2(q, spot))[0];
      recv = [...T].filter((q) => q !== taker).sort((p2, q) => d2(p2, spot) - d2(q, spot))[0];
      recvAt = { x: clamp(spot.x - Math.sign(spot.x) * (side ? 0 : 4), -F.half + 1.5, F.half - 1.5), y: clamp(spot.y - Math.sign(spot.y) * (side ? 4 : 0), -F.wide + 1.5, F.wide - 1.5) };
    }
    this.dead = { kind, team, spot, taker, recv, recvAt, t: 0, stage: 'go', hold: 0 };
    this.off = team;
    this.shotClock = SHOT_CLOCK;
    this.mustClear = false;
    b.catchBy = null;
    if (team === 0) this.ctrl = recv || taker; else this.pickCtrl();
  }

  runDead(dt) {
    const D = this.dead, b = this.ball;
    D.t += dt;
    if (D.stage === 'go') {
      const there = d2(D.taker, D.spot) < 0.35, set = !D.recv || d2(D.recv, D.recvAt) < 1.2;
      if (D.t > (D.kind === 'score' ? 1.1 : 0.9) && ((there && set) || D.t > 4.5)) {
        if (!there) { D.taker.x = D.spot.x; D.taker.y = D.spot.y; }
        if (b.state !== 'held' || b.holder !== D.taker) { this.off = D.team; this.give(D.taker); if (D.team === 0) this.ctrl = D.recv || D.taker; }
        D.stage = 'hold';
        D.hold = 0;
      }
    } else if (D.stage === 'hold') {
      D.hold += dt;
      if (D.hold > 0.45) {
        this.phase = 'live';
        this.dead = null;
        if (D.recv) this.pass(D.taker, D.recv, true);
        else this.sfx.whistle();
      }
    }
  }

  // ---------------------------------------------------------------- the ball
  // a pass from p to q (sure: it cannot be cut off -- the pass in from out of bounds)
  pass(p, q, sure = false) {
    if (!q || q === p) return;
    p.state = 'pass'; p.t = 0; p.to = q; p.sure = sure;
    p.dirT = Math.atan2(q.y - p.y, q.x - p.x);
    if (p.team === 0) this.ctrl = q;
  }
  releasePass(p) {
    const b = this.ball, q = p.to, L = this.level;
    const d = d2(p, q), sp = 10 + 7 * p.st.pas / 100;
    Object.assign(b, { state: 'pass', holder: null, last: p, from: { x: b.x, y: b.y, z: b.z }, to: q, T: Math.max(0.16, d / sp), t: 0, arc: 0.03 * d + (d > 9 ? 0.06 * (d - 9) : 0), cut: null });
    this.sfx.catch();
    if (p.sure) return;
    // who steps into its line: the nearer the line and the better at it, the likelier
    let best = null;
    for (const o of this.teamsP[1 - p.team]) {
      if (o.stun > 0 || o.state === 'jump') continue;
      const ax = q.x - b.x, ay = q.y - b.y, l2 = ax * ax + ay * ay || 1;
      const s = ((o.x - b.x) * ax + (o.y - b.y) * ay) / l2;
      if (s < 0.14 || s > 0.9) continue;
      const dm = Math.hypot(b.x + ax * s - o.x, b.y + ay * s - o.y), reach = o === this.ctrl ? 1.0 : 0.85;
      if (dm > reach) continue;
      const chance = (1 - dm / reach) * (0.3 + 0.5 * o.st.def / 100) * (1.2 - 0.55 * p.st.pas / 100) * (o === this.ctrl ? 1.25 : L.cut);
      if (Math.random() < chance && (!best || s < best.s)) best = { by: o, s };
    }
    b.cut = best;
  }
  flyPass(dt) {
    const b = this.ball, q = b.to;
    b.t += dt;
    const u = Math.min(1, b.t / b.T);
    const hx = q.x + Math.cos(q.dir) * 0.3, hy = q.y + Math.sin(q.dir) * 0.3, hz = q.z + 0.68 * q.h;
    b.x = lerp(b.from.x, hx, u); b.y = lerp(b.from.y, hy, u); b.z = lerp(b.from.z, hz, u) + b.arc * 4 * u * (1 - u);
    if (b.cut && u >= b.cut.s) {
      const o = b.cut.by;
      b.cut = null;
      if (Math.hypot(o.x - b.x, o.y - b.y) < 1.3 && o.stun <= 0) {
        o.stl++;
        this.count('cut');
        this.say('가로채기!', 1100, o.team);
        this.sfx.catch();
        this.give(o);
        return;
      }
    }
    if (u >= 1) { this.sfx.catch(); this.give(q); }
  }

  // p lets the ball go at the basket; kind: jump | layup
  shoot(p, kind, q) {
    const b = this.ball, F = this.F, rim = this.rimOf(p.team);
    const d = Math.hypot(rim.x - p.x, rim.y - p.y), out = (rim.x - p.x) * this.att[p.team], three = kind === 'jump' && isThree(out, p.y - rim.y);
    const cover = this.coverOn(p);
    // a hand in its way: off it, and loose
    const blocker = this.blockerOf(p);
    if (blocker && Math.random() < (kind === 'layup' ? 0.3 : 0.24) + 0.3 * blocker.st.reb / 100 - 0.15 * p.st.reb / 100) {
      blocker.blk++;
      this.count('block');
      this.say('블록!', 1100, blocker.team);
      this.sfx.catch();
      const a = Math.atan2(p.y - blocker.y, p.x - blocker.x) + (Math.random() - 0.5) * 1.6;
      Object.assign(b, { state: 'loose', holder: null, last: blocker, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, vz: 2.5, hold: 0.25 });
      this.looseStarted();
      return;
    }
    const chance = shotChance({ kind, d, three, st: p.st, q, cover });
    const made = Math.random() < chance;
    p.tried++;
    this.count(`${three ? 'three' : kind}${made ? '+' : '-'}`);
    let tx = rim.x, ty = rim.y, tz = F.rimZ + (made ? 0.02 : 0.05), air = false;
    if (!made) {
      air = q > 0.85 && Math.random() < 0.3;
      const a = Math.random() * Math.PI * 2, r = air ? 0.75 : F.rimR + (Math.random() < 0.5 ? 0.02 : -0.03);
      tx += Math.cos(a) * r; ty += Math.sin(a) * r;
      if (air) { const k = (d - 0.7) / d; tx = p.x + (rim.x - p.x) * k; ty = p.y + (rim.y - p.y) * k; tz = F.rimZ - 0.25; }
    }
    const dd = Math.hypot(tx - b.x, ty - b.y);
    const tf = kind === 'layup' ? 0.38 + 0.1 * dd : clamp(0.62 + 0.1 * dd, 0.7, 1.7);
    Object.assign(b, { state: 'shot', holder: null, last: p, vx: (tx - b.x) / tf, vy: (ty - b.y) / tf, vz: (tz - b.z + 0.5 * G * tf * tf) / tf,
      shot: { by: p, made, three, air, tf, t: 0, pts: three ? 3 : 2, kind, buzzer: this.clock <= 0 } });
    this.looseStarted(true);
  }
  // a shot or a loose ball: who goes for it (the two of each team nearest the basket, or the ball); the one you play
  // is the nearest of yours
  looseStarted(shot = false) {
    const b = this.ball;
    const at = shot ? this.rimOf(b.shot.by.team) : b;
    for (let t = 0; t < 2; t++) {
      const order = [...this.teamsP[t]].filter((p) => p !== b.shot?.by || !shot).sort((p, q) => d2(p, at) - d2(q, at));
      order.forEach((p, i) => { p.ai.reb = i < Math.min(2, this.cfg.n - 1) ? i + 1 : null; });
    }
    if (shot && b.last.team === 0) return;            // (the shooter stays yours until it comes down)
    this.pickCtrl(at);
  }

  flyShot(dt) {
    const b = this.ball, S = b.shot, F = this.F;
    S.t += dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= G * dt;
    if (S.t < S.tf) return;
    const rim = this.rimOf(S.by.team);
    if (S.made) {
      b.x = rim.x; b.y = rim.y; b.z = F.rimZ - 0.05;
      Object.assign(b, { state: 'net', vx: b.vx * 0.1, vy: b.vy * 0.1, vz: -3.2, t: 0 });
      this.scored(S);
      return;
    }
    if (S.air) { b.state = 'loose'; b.hold = 0; b.shot = null; return; }
    // off the ring: up and away from it
    this.sfx.rim();
    this.shotClock = SHOT_CLOCK;
    const a = Math.atan2(b.y - rim.y, b.x - rim.x) + (Math.random() - 0.5) * 1.2;
    const back = this.att[S.by.team] * Math.cos(a) > 0.2;          // (towards the board: it comes back off it)
    const sp = 1.2 + Math.random() * 2.2, ang = back ? Math.PI - a : a;
    Object.assign(b, { state: 'loose', vx: Math.cos(ang) * sp, vy: Math.sin(a) * sp, vz: 2.2 + Math.random() * 2.4, hold: 0.12, shot: null, offRim: true });
    if (back) this.sfx.board();
  }

  scored(S) {
    const t = S.by.team;
    this.score[t] += S.pts;
    S.by.pts += S.pts; S.by.made++;
    this.sfx.swish();
    this.say(S.kind === 'dunk' ? `${S.by.name}의 덩크!` : S.three ? `${S.by.name} 3점!` : `${S.by.name} 2점`, 1500, t);
    if (S.kind === 'dunk') this.shake = 0.35;
    if (this.period > 2) { this.endGame(); return; }
    if (this.clock <= 0) { this.endPeriod(); return; }
    this.deadBall('score', 1 - t);
  }

  flyLoose(dt) {
    const b = this.ball, F = this.F;
    b.hold = Math.max(0, (b.hold || 0) - dt);
    b.vz -= G * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    // the boards
    for (const s of [-1, 1]) {
      const bx = s * F.boardX;
      if (Math.abs(b.y) < 0.92 && b.z > 2.85 && b.z < 4.0 && (b.x - bx) * s > -R && (b.x - bx) * s < 0.2 && b.vx * s > 0) { b.x = bx - s * R; b.vx *= -0.55; this.sfx.board(); }
    }
    if (b.z < R) {
      b.z = R;
      if (Math.abs(b.vz) > 0.9) this.sfx.bounce(Math.min(1, Math.abs(b.vz) / 6));
      b.vz = Math.abs(b.vz) > 0.9 ? -b.vz * 0.68 : 0;
      b.vx *= 0.82; b.vy *= 0.82;
      // down outside the lines: the other team's
      // (one basket: the far half is out too, a step past the centre line: nobody goes there for it)
      if (this.phase === 'live' && (Math.abs(b.x) > F.half + R || Math.abs(b.y) > F.wide + R || (this.half && b.x < -1))) { this.out(); return; }
    }
    if (b.z <= R + 0.001) { const v = Math.hypot(b.vx, b.vy), k = Math.max(0, v - 1.4 * dt) / (v || 1); b.vx *= k; b.vy *= k; }
    if (b.hold > 0 || this.phase !== 'live') return;
    // whoever reaches it first has it
    let best = null, bd = 1e9;
    for (const p of this.players) {
      if (p.stun > 0 || p.state === 'steal' || p.state === 'shoot' || p.state === 'pass') continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y), reach = p.reach + p.z + 0.05;
      if (d > 0.62 + (p.z > 0.05 ? 0.12 : 0) || b.z > reach) continue;
      const k = d + (p === b.last ? 0.25 : 0) + (b.offRim && p.team === b.last?.team ? 0.1 : 0);
      if (k < bd) { bd = k; best = p; }
    }
    if (!best) return;
    if (b.offRim) { best.rebs++; this.count(best.team === b.last?.team ? 'reb-off' : 'reb-def'); if (best.z > 0.1) this.say('리바운드', 800, best.team); }
    b.offRim = false;
    this.sfx.catch();
    this.give(best);
  }
  out() {
    const b = this.ball, team = b.last ? 1 - b.last.team : this.off;
    this.sfx.whistle();
    this.count('out');
    this.say(`아웃 · ${TEAMS[team].name} 공`, 1300, team);
    b.offRim = false;
    const at = { x: b.x, y: b.y };
    b.state = 'dead'; b.vx = b.vy = b.vz = 0;
    this.deadBall('out', team, at);
  }

  // how far a shot by p is covered (0 ~ 1): those of the other team close by, more if between p and the basket, more
  // again if they are up in the air
  coverOn(p) {
    const rim = this.rimOf(p.team), rx = rim.x - p.x, ry = rim.y - p.y, rl = Math.hypot(rx, ry) || 1;
    let c = 0;
    for (const o of this.teamsP[1 - p.team]) {
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy);
      if (d > 2 || o.stun > 0) continue;
      const front = (dx * rx + dy * ry) / (rl * (d || 1)) > 0.2 ? 1 : 0.45;
      c = Math.max(c, (1 - d / 2) * (0.55 + 0.45 * o.st.def / 100) * front * (o.z > 0.12 ? 1.4 : 1));
    }
    return Math.min(1, c);
  }
  blockerOf(p) {
    const rim = this.rimOf(p.team), rx = rim.x - p.x, ry = rim.y - p.y, rl = Math.hypot(rx, ry) || 1;
    let best = null;
    for (const o of this.teamsP[1 - p.team]) {
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy);
      if (o.state !== 'jump' || o.z < 0.15 || d > 1.15) continue;
      if ((dx * rx + dy * ry) / (rl * (d || 1)) < 0.1 && d > 0.5) continue;
      if (!best || d < d2(best, p)) best = o;
    }
    return best;
  }

  // ---------------------------------------------------------------- what a player does
  startShot(p) {
    const rim = this.rimOf(p.team), rx = rim.x - p.x, ry = rim.y - p.y, d = Math.hypot(rx, ry) || 1, L = this.level;
    if (this.mustClear) { if (p === this.ctrl) this.hint('3점 라인 밖으로 나갔다가 들어오세요'); return false; }
    const sp = Math.hypot(p.vx, p.vy), toward = sp > 0.5 ? (p.vx * rx + p.vy * ry) / (sp * d) : 0;
    let kind = 'jump';
    // (성구's dunk: a run at the ring with the way open; a defender on him makes it a lay-up)
    if (p.st.dunk && d < 3.2 && d > 0.5 && ((sp > 1.5 && toward > 0.4) || d < 1.6) && this.coverOn(p) < 0.6) kind = 'dunk';
    else if (d < 3.3 && d > 0.5 && ((sp > 1.5 && toward > 0.4) || d < 1.7)) kind = 'layup';
    Object.assign(p, { t: 0, tr: null, gone: false, q: 0.5, dirT: Math.atan2(ry, rx), state: kind === 'jump' ? 'shoot' : kind });
    if (kind === 'jump') {
      // (the others play: let go about the top of the jump, off by their level)
      if (p !== this.ctrl) { const q = clamp(L.err * (0.4 + 0.8 * Math.random()), 0, 1); p.q = q; p.tr = SHOT.TOP + (Math.random() < 0.5 ? -1 : 1) * q * 0.16; }
    } else {
      const stop = kind === 'dunk' ? 0.4 : 0.95, to = { x: rim.x - rx / d * stop, y: rim.y - ry / d * stop }, run = Math.max(0, d - stop);
      p.lay = { from: { x: p.x, y: p.y }, to, tg: clamp(run / (p.speed * 1.05), 0.14, 0.5), TJ: kind === 'dunk' ? 0.78 : 0.62,
        H: kind === 'dunk' ? clamp(this.F.rimZ + 0.12 - p.reachW, 0.6, 1.1) : 0.4 + 0.12 * p.st.reb / 100 };
      p.q = p === this.ctrl ? 0.3 : L.err * 0.6;
    }
    // those near go up with it, by their level
    for (const o of this.teamsP[1 - p.team]) {
      if (this.mine(o) || d2(o, p) > 2.4 || o.state !== 'free') continue;
      if (Math.random() < L.contest * (0.55 + 0.45 * o.st.def / 100)) o.ai.jumpAt = this.tNow + (kind === 'jump' ? 0.28 + 0.22 * Math.random() : (p.lay.tg || 0) + 0.02 + 0.12 * Math.random());
    }
    return true;
  }
  startJump(p) {
    if (p.state !== 'free' || p.cool > 0 || p.stun > 0) return;
    const T = 2 * Math.sqrt(2 * p.jumpH / G);
    Object.assign(p, { state: 'jump', t: 0, jT: T });
    p.vx *= 0.5; p.vy *= 0.5;
  }
  startSteal(p) {
    if (p.state !== 'free' || p.cool > 0 || p.stun > 0) return;
    Object.assign(p, { state: 'steal', t: 0, gone: false });
  }
  trySteal(p) {
    const b = this.ball, h = b.holder;
    const miss = () => { p.stun = 0.28; };
    if (!h || h.team === p.team || b.state !== 'held' || this.phase !== 'live') return miss();
    const dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy);
    if (d > 1.3 || (dx * Math.cos(p.dir) + dy * Math.sin(p.dir)) / (d || 1) < 0.2) return miss();
    let chance = 0.12 + 0.22 * p.st.def / 100 - 0.14 * h.st.pas / 100;
    if (h.state !== 'free') chance *= 0.4;                 // (the ball up in both hands)
    if (p === this.ctrl) chance *= 1.35;
    if (Math.random() > chance) return miss();
    p.stl++;
    this.count('steal');
    this.say('스틸!', 1100, p.team);
    this.sfx.catch();
    if (h.state === 'shoot' || h.state === 'layup' || h.state === 'dunk' || h.state === 'pass') { h.state = 'free'; h.z = 0; }
    h.stun = 0.35;
    if (Math.random() < 0.55) { this.give(p); return; }
    const a = Math.atan2(-dy, -dx) + (Math.random() - 0.5) * 1.8;
    Object.assign(b, { state: 'loose', holder: null, last: p, vx: Math.cos(a) * 3.2, vy: Math.sin(a) * 3.2, vz: 1.6, hold: 0.2 });
    this.looseStarted();
  }
  dunk(p) {
    const b = this.ball, rim = this.rimOf(p.team), F = this.F;
    p.tried++;
    const blocker = this.blockerOf(p);
    if (blocker && Math.random() < 0.16 + 0.24 * blocker.st.reb / 100) {
      blocker.blk++;
      this.say('블록!', 1100, blocker.team);
      Object.assign(b, { state: 'loose', holder: null, last: blocker, vx: -this.att[p.team] * 3.5, vy: (Math.random() - 0.5) * 5, vz: 2, hold: 0.25 });
      this.looseStarted();
      return;
    }
    const S = { by: p, made: Math.random() < shotChance({ kind: 'dunk', st: p.st, cover: this.coverOn(p) }), three: false, pts: 2, kind: 'dunk' };
    this.count(`dunk${S.made ? '+' : '-'}`);
    b.holder = null; b.last = p;
    b.x = rim.x; b.y = rim.y;
    if (S.made) {
      b.z = F.rimZ - 0.05;
      Object.assign(b, { state: 'net', vx: 0, vy: 0, vz: -6, t: 0 });
      this.sfx.rim();
      this.scored(S);
    } else {
      this.sfx.rim();
      b.z = F.rimZ + 0.15;
      Object.assign(b, { state: 'loose', vx: -this.att[p.team] * 2.5, vy: (Math.random() - 0.5) * 3, vz: 4, hold: 0.2, offRim: true });
      this.shotClock = SHOT_CLOCK;
      this.looseStarted();
    }
  }

  // the states that run their course
  step(p, dt) {
    const b = this.ball, has = b.holder === p && b.state === 'held';
    p.t += dt;
    p.cool = Math.max(0, p.cool - dt);
    p.stun = Math.max(0, p.stun - dt);
    p.freeW = Math.max(0, p.freeW - dt / 0.22);
    const free = (cool = 0) => { p.state = 'free'; p.t = 0; p.z = 0; p.cool = cool; p.dirT = null; };
    switch (p.state) {
      case 'hold':
        if (!has) free();
        else if (p.t > 0.2 && this.phase === 'live') free();
        break;
      case 'shoot': {
        const one = !p.woman, H = (one ? 1 : 0.55) * (0.2 + 0.24 * p.st.reb / 100), u = (p.t - SHOT.TOP) / (SHOT.TOP - 0.34);
        p.z = Math.abs(u) < 1 ? H * (1 - u * u) : 0;
        if (!has && !p.gone) { free(); break; }                       // (taken off them)
        if (p.tr === null && p.t >= SHOT.LATE) { p.tr = p.t; p.q = 1; if (p === this.ctrl) this.hint('너무 늦게 놓았어요'); }
        if (p.tr !== null && !p.gone && p.t >= p.tr + SHOT.FLICK) { p.gone = true; this.shoot(p, 'jump', p.q); }
        if (p.t >= Math.max(0.95, (p.tr ?? 9) + 0.4)) { p.freeW = 1; free(0.1); }
        break;
      }
      case 'pass':
        if (!p.gone && !has) { free(); break; }
        if (!p.gone && p.t >= PASS.PUSH) { p.gone = true; this.releasePass(p); }
        if (p.t >= 0.5) { p.freeW = 1; free(); }
        break;
      case 'layup':
      case 'dunk': {
        const Y = p.lay, u = (p.t - Y.tg) / Y.TJ, k = clamp(p.t / (Y.tg + Y.TJ * 0.55), 0, 1), e = 1 - (1 - k) * (1 - k);
        const nx = lerp(Y.from.x, Y.to.x, e), ny = lerp(Y.from.y, Y.to.y, e);
        p.vx = (nx - p.x) / Math.max(dt, 1e-3); p.vy = (ny - p.y) / Math.max(dt, 1e-3);
        p.x = nx; p.y = ny;
        if (p.state === 'layup') p.z = u > 0 && u < 1 ? Y.H * Math.sin(Math.PI * u) : 0;
        else p.z = u <= 0 || u >= 1 ? 0 : u < 0.45 ? Y.H * Math.sin(Math.PI / 2 * u / 0.45) : u < 0.62 ? Y.H : Y.H * (1 - ((u - 0.62) / 0.38) ** 2);
        if (!has && !p.gone) { p.vx = p.vy = 0; free(); break; }
        if (!p.gone && p.state === 'layup' && u >= 0.4) { p.gone = true; this.shoot(p, 'layup', p.q); }
        if (!p.gone && p.state === 'dunk' && u >= 0.47) { p.gone = true; this.dunk(p); }
        if (u >= 1) { p.vx = p.vy = 0; free(0.15); }
        break;
      }
      case 'jump': {
        const tc = 0.1, u = (p.t - tc) / p.jT;
        p.z = u > 0 && u < 1 ? p.jumpH * 4 * u * (1 - u) : 0;
        if (u >= 1 && p.t >= tc + p.jT + 0.12) free(0.3);
        break;
      }
      case 'steal':
        if (!p.gone && p.t >= 0.16) { p.gone = true; this.trySteal(p); }
        if (p.t >= 0.42) free(0.35);
        break;
      default:
    }
  }

  // ---------------------------------------------------------------- the one you play
  // the nearest of your team to `at` (the ball)
  pickCtrl(at = this.ball, skip = null) {
    let best = null;
    for (const p of this.teamsP[0]) if (p !== skip && (!best || d2(p, at) < d2(best, at))) best = p;
    if (best) this.ctrl = best;
  }
  user(p) {
    const I = this.in, b = this.ball, has = b.holder === p && b.state === 'held';
    if (p.state === 'shoot' && p.tr === null && (I.shootUp || !this.held)) {
      // let go before the feet leave the floor: an ordinary shot at the top of the jump; later: as it was timed
      if (p.t < 0.34) { p.tr = SHOT.TOP; p.q = 0.5; }
      else {
        p.tr = p.t;
        p.q = Math.min(1, Math.abs(p.t - SHOT.TOP) / 0.16);
        if (p.q < 0.22) this.hint('딱 맞게 놓았어요');
        else if (p.q > 0.6) this.hint(p.t < SHOT.TOP ? '조금 빨리 놓았어요' : '조금 늦게 놓았어요');
      }
    }
    if (p.stun > 0 || (p.state !== 'free' && p.state !== 'hold')) return;
    if (has) {
      if (I.shootDown) this.startShot(p);
      else if (I.pass) this.pass(p, this.passTarget(p));
      return;
    }
    if (I.pass) { this.pickCtrl(b, p); return; }
    if (I.shootDown) this.startJump(p);
    else if (I.steal && this.off !== p.team) this.startSteal(p);
  }
  // whom a pass goes to: the one of your team the stick points at, or with the stick let go the nearest
  passTarget(p) {
    const I = this.in, l = Math.hypot(I.x, I.y);
    let best = null, bs = -1e9;
    for (const q of this.teamsP[p.team]) {
      if (q === p) continue;
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
      const s = l > 0.3 ? (dx * I.x + dy * I.y) / (d * l) * 10 - d * 0.12 : -d;
      if (s > bs) { bs = s; best = q; }
    }
    return best;
  }

  // ---------------------------------------------------------------- how the others play
  spotOf(p) {
    const [out, lat] = SPOTS[this.cfg.n][p.idx];
    return { x: this.att[p.team] * (this.F.rimX - out), y: lat * this.F.wide / DIM.wide };
  }
  nearestOpp(p) {
    let o = null, d = 1e9;
    for (const q of this.teamsP[1 - p.team]) { const k = d2(p, q); if (k < d) { d = k; o = q; } }
    return { o, d };
  }
  // nobody of the other team within r of the way from a to c
  clearWay(a, c, team, r) {
    const ax = c.x - a.x, ay = c.y - a.y, l2 = ax * ax + ay * ay || 1;
    for (const o of this.teamsP[1 - team]) {
      const s = ((o.x - a.x) * ax + (o.y - a.y) * ay) / l2;
      if (s > 0.08 && s < 0.95 && Math.hypot(a.x + ax * s - o.x, a.y + ay * s - o.y) < r) return false;
    }
    return true;
  }
  think(p, dt) {
    const b = this.ball, W = p.want, ai = p.ai, F = this.F;
    W.k = 1; W.face = null; W.out = false;
    if (this.phase !== 'live') return this.thinkDead(p);
    // a shot in the air, a loose ball: the ones sent for it
    if ((b.state === 'shot' || b.state === 'loose') && ai.reb) {
      if (b.state === 'shot') {
        // (the defenders inside, between the others and the basket)
        const own = p.team === b.shot.by.team, r = own ? 2.5 : 1.9;
        const rim = this.rimOf(b.shot.by.team), s = this.att[b.shot.by.team], a = (ai.reb === 1 ? -0.7 : 0.7) + (own ? 0.3 : -0.3);
        W.x = rim.x - s * Math.cos(a) * r; W.y = rim.y + Math.sin(a) * r;
      } else {
        // (where it comes down to their hands)
        const dz = b.z - Math.min(b.z, p.reach - 0.2), tt = b.z > R + 0.05 ? (b.vz + Math.sqrt(b.vz * b.vz + 2 * G * dz)) / G : clamp(d2(p, b) / 6, 0, 0.5);
        W.x = b.x + b.vx * tt; W.y = b.y + b.vy * tt;
        if (p.state === 'free' && p.cool <= 0 && b.z > p.reach - 0.05 && b.vz < 1 && d2(p, b) < 1.0 && b.z < p.reach + p.jumpH + 0.3) this.startJump(p);
      }
      W.face = b;
      return;
    }
    if (p.team === this.off) { if (b.holder === p && b.state === 'held') this.thinkBall(p, dt); else this.thinkOff(p, dt); }
    else this.thinkDef(p, dt);
  }
  // without the ball: about one's spot, now and then a cut to the basket
  thinkOff(p, dt) {
    const b = this.ball, W = p.want, ai = p.ai, F = this.F, s = this.att[p.team];
    if (b.state === 'pass' && b.to === p) { W.x = p.x; W.y = p.y; W.k = 0; W.face = b; return; }
    ai.wt -= dt;
    if (ai.wt <= 0) {
      ai.wt = 2.2 + 3 * Math.random();
      const settled = !b.holder || (b.holder.x * s > 1.5 || this.half);
      ai.cut = settled && !this.mustClear && Math.random() < 0.34 ? 1.3 : 0;
      ai.wx = (Math.random() - 0.5) * 2.6; ai.wy = (Math.random() - 0.5) * 2.6;
    }
    ai.cut = Math.max(0, ai.cut - dt);
    const sp = this.spotOf(p);
    if (ai.cut > 0) { W.x = s * (F.rimX - 1.6); W.y = Math.sign(sp.y || ai.wy) * 1.2; }
    else { W.x = clamp(sp.x + ai.wx, -F.half + 0.6, F.half - 0.6); W.y = clamp(sp.y + ai.wy, -F.wide + 0.6, F.wide - 0.6); }
    W.face = b;
  }
  // with the ball
  thinkBall(p, dt) {
    const ai = p.ai, L = this.level, rim = this.rimOf(p.team), s = this.att[p.team], F = this.F, W = p.want;
    const d = d2(p, rim), out = (rim.x - p.x) * s;
    const sp = this.spotOf(p);
    W.x = sp.x; W.y = sp.y;
    if (p.state !== 'free') return;
    if (this.mustClear) { W.x = s * (F.rimX - 7.3); W.y = clamp(p.y, -3, 3); return; }
    if (!this.half && p.x * s < 0.6) {
      // up the court, round whoever stands in the way
      W.x = s * 2.6; W.y = clamp(p.y * 0.6, -3, 3);
      const n = this.nearestOpp(p);
      if (n.d < 2.2 && (n.o.x - p.x) * s > 0) W.y = clamp(p.y + (p.y >= n.o.y ? 3 : -3), -F.wide + 1, F.wide - 1);
      ai.front = 0;
      return;
    }
    ai.front += dt;
    ai.t -= dt;
    if (ai.t <= 0) {
      ai.t = L.think * (0.7 + 0.6 * Math.random());
      const cover = this.coverOn(p), open = this.nearestOpp(p).d, three = isThree(out, p.y - rim.y);
      const pj = shotChance({ kind: 'jump', d, three, st: p.st, q: L.err * 0.8, cover }), ev = pj * (three ? 3 : 2);
      const lane = this.clearWay(p, rim, p.team, 1.1);
      if (this.shotClock < 3 || (this.period <= 2 && this.clock < 2.5)) { this.startShot(p); return; }
      if (d < 3.4 && (lane || cover < 0.35)) { this.startShot(p); return; }
      // (a three: only those who can, unless the clock is nearly out)
      const hurry = this.shotClock < 6, can = !three || p.st.tre >= 62 || hurry;
      if (can && ai.front > 0.6 && d < 8.4 && ev > (three ? 1.08 : 0.74) + 0.2 * Math.random() - 0.035 * ai.front - (hurry ? 0.25 : 0)) { this.startShot(p); return; }
      let best = null, bs = Math.min(3, open) * 0.5 + Math.max(0, 8 - d) * 0.22 + 0.45;
      for (const q of this.teamsP[p.team]) {
        if (q === p || !this.clearWay(p, q, p.team, 0.7)) continue;
        const dq = d2(q, rim), sc = Math.min(3, this.nearestOpp(q).d) * 0.5 + Math.max(0, 8 - dq) * 0.22 + Math.random() * 0.5;
        if (sc > bs) { bs = sc; best = q; }
      }
      if (best) { this.pass(p, best); return; }
      // to the basket if the way is clear; else, as often as not, in to where a shot is short
      ai.plan = lane && d > 3 && Math.random() < 0.75 ? 'drive' : d > 4.6 && Math.random() < 0.45 ? 'pull' : Math.random() < 0.5 ? 'spot' : 'side';
      ai.side = Math.random() < 0.5 ? -1 : 1;
    }
    if (ai.plan === 'drive') { W.x = rim.x - s * 0.9; W.y = rim.y; }
    else if (ai.plan === 'pull') { const k = 3.9 / (d || 1); W.x = rim.x + (p.x - rim.x) * k; W.y = rim.y + (p.y - rim.y) * k; }
    else if (ai.plan === 'side') { W.x = sp.x; W.y = clamp(p.y + ai.side * 3, -F.wide + 1, F.wide - 1); }
    else { W.x = sp.x + ai.wx * 0.5; W.y = sp.y + ai.wy * 0.5; }
  }
  // the other team has it: between one's man and the basket, nearer the one with the ball
  thinkDef(p, dt) {
    const b = this.ball, L = this.level, W = p.want, ai = p.ai, F = this.F;
    const rim = this.rimOf(1 - p.team), s = this.att[1 - p.team];
    const h = b.holder && b.holder.team !== p.team ? b.holder : b.state === 'pass' && b.to?.team !== p.team ? b.to : null;
    const tgt = h && this.helper === p ? h : p.mark, on = tgt === h;
    const dx = rim.x - tgt.x, dy = rim.y - tgt.y, l = Math.hypot(dx, dy) || 1;
    const gap = Math.min(on ? 1.0 : clamp(1.2 + 0.2 * d2(tgt, b), 1.2, 3.4), l * 0.8);
    let x = tgt.x + dx / l * gap, y = tgt.y + dy / l * gap;
    if (!on) { x += (b.x - x) * 0.12; y += (b.y - y) * 0.12; }
    if (!this.half && x * s < 0.8) x = s * 0.8;            // (nobody presses in the other half)
    W.x = x; W.y = y; W.face = h || tgt;
    if (p.state !== 'free' || p.stun > 0) return;
    if (h && b.state === 'held' && h.state === 'free' && p.cool <= 0 && d2(p, h) < 1.2 && Math.random() < L.steal * (0.5 + 0.7 * p.st.def / 100) * dt) this.startSteal(p);
    if (ai.jumpAt !== null && this.tNow >= ai.jumpAt) { ai.jumpAt = null; this.startJump(p); }
  }
  thinkDead(p) {
    const D = this.dead, W = p.want, F = this.F;
    W.face = this.ball;
    if (!D) { W.x = p.x; W.y = p.y; W.k = 0; return; }
    if (p === D.taker) { W.x = D.spot.x; W.y = D.spot.y; W.k = 1.15; W.out = true; W.face = D.recv || this.rimOf(p.team); return; }
    if (p === D.recv) { W.x = D.recvAt.x; W.y = D.recvAt.y; W.face = D.taker; return; }
    if (p.team === D.team) { const sp = this.spotOf(p); W.x = sp.x; W.y = sp.y; return; }
    const rim = this.rimOf(D.team), m = p.mark, dx = rim.x - m.x, dy = rim.y - m.y, l = Math.hypot(dx, dy) || 1, g = Math.min(2.2, l * 0.7), s = this.att[D.team];
    W.x = m.x + dx / l * g; W.y = m.y + dy / l * g;
    if (!this.half && W.x * s < 0.8) W.x = s * 0.8;
    W.x = clamp(W.x, -F.half + 0.5, F.half - 0.5);
  }

  // ---------------------------------------------------------------- moving
  move(p, dt) {
    const F = this.F, b = this.ball, has = b.holder === p && b.state === 'held';
    let dx = 0, dy = 0;
    const user = p === this.ctrl && this.phase === 'live' && !this.auto;
    const held = p.stun > 0 || p.state === 'shoot' || p.state === 'jump' || p.state === 'steal' || (p.state === 'pass' && p.t < PASS.PUSH);
    if (p.state === 'layup' || p.state === 'dunk') { this.face(p, dt, user); return; }       // (step() moves them)
    if (!held) {
      if (user) { dx = this.in.x; dy = this.in.y; }
      else {
        const W = p.want, ex = W.x - p.x, ey = W.y - p.y, d = Math.hypot(ex, ey);
        if (d > 0.12) { const k = Math.min(1, d / 1.1) * (W.k ?? 1); dx = ex / d * k; dy = ey / d * k; }
      }
    }
    const max = p.speed * (has ? 0.9 : 1) * (p.state === 'hold' ? 0.3 : 1), acc = (p.z > 0.02 ? 3 : 24) * dt;
    p.vx += clamp(dx * max - p.vx, -acc, acc);
    p.vy += clamp(dy * max - p.vy, -acc, acc);
    p.x += p.vx * dt; p.y += p.vy * dt;
    // the lines for the one with the ball; a step more for the rest (대강당's steps on one side, the kerb on the other)
    const inX = has ? F.half - 0.2 : F.half + (p.want.out && !user ? 0.75 : 0.5), inY = has ? F.wide - 0.2 : F.wide + (p.want.out && !user ? 0.8 : 0.5);
    if (Math.abs(p.x) > inX) { p.x = Math.sign(p.x) * inX; p.vx = 0; }
    if (Math.abs(p.y) > inY) { p.y = Math.sign(p.y) * inY; p.vy = 0; }
    if (this.half && p.x < (has ? 0.2 : -1.2)) { p.x = has ? 0.2 : -1.2; p.vx = 0; }
    if (Math.abs(p.x) > F.half + 0.15 && Math.abs(p.y) < 1.1) p.y = Math.sign(p.y || 1) * 1.1;      // (round the hoop's stand)
    this.face(p, dt, user);
  }
  face(p, dt, user) {
    const b = this.ball, sp = Math.hypot(p.vx, p.vy), has = b.holder === p && b.state === 'held';
    const def = p.team !== this.off && (b.state === 'held' || b.state === 'pass');
    let t = null;
    if (p.dirT != null && p.state !== 'free' && p.state !== 'hold') t = p.dirT;
    else if (sp > (def ? 3.3 : 0.7)) t = Math.atan2(p.vy, p.vx);
    else {
      const to = def ? (user ? b : p.want.face || b) : has ? this.rimOf(p.team) : sp > 0.7 ? null : p.want.face || b;
      if (to && (Math.abs(to.x - p.x) > 0.05 || Math.abs(to.y - p.y) > 0.05)) t = Math.atan2(to.y - p.y, to.x - p.x);
    }
    if (t !== null) p.dir += clamp(wrap(t - p.dir), -13 * dt, 13 * dt);
  }
  apart() {
    const P = this.players;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], c = P[j];
      if (a.z > 0.3 || c.z > 0.3) continue;
      const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
      if (d >= 0.62 || d < 1e-4) continue;
      const k = (0.62 - d) / 2 / d, la = a.state === 'layup' || a.state === 'dunk' ? 0 : 1, lc = c.state === 'layup' || c.state === 'dunk' ? 0 : 1;
      a.x -= dx * k * la; a.y -= dy * k * la; c.x += dx * k * lc; c.y += dy * k * lc;
    }
  }

  // ---------------------------------------------------------------- a frame
  // (main.js: each frame while the game is on, in place of the walk's)
  update(dt, t, paused) {
    if (!this.active) return;
    this.paused = paused;
    if (this.manual) return;          // (headless checks step it themselves: frame(dt))
    this.frame(paused || this.resultsOpen || this.state === 'over' ? (this.state === 'over' && !paused ? dt : 0) : dt);
  }
  frame(dt) {
    const b = this.ball, over = this.state === 'over';
    this.tNow += dt;
    this.readInput();
    if (dt > 0 && !over) this.rules(dt);
    if (dt > 0) {
      // who steps in when the one with the ball is past his man
      this.helper = null;
      const h = b.state === 'held' ? b.holder : null;
      if (h && this.phase === 'live') {
        const rim = this.rimOf(h.team), m = this.teamsP[1 - h.team].find((o) => o.mark === h);
        if (m && d2(h, rim) < 4.5 && d2(m, rim) > d2(h, rim) + 0.3) {
          for (const o of this.teamsP[1 - h.team]) if (o !== m && !this.mine(o) && (!this.helper || d2(o, rim) < d2(this.helper, rim))) this.helper = o;
        }
      }
      for (const p of this.players) {
        this.step(p, dt);
        const mine = p === this.ctrl && this.phase === 'live' && !over && !this.auto;
        if (mine) this.user(p); else if (!over) this.think(p, dt); else { p.want.x = p.x; p.want.y = p.y; p.want.k = 0; }
        this.move(p, dt);
      }
      this.apart();
      if (b.state === 'pass') this.flyPass(dt);
      else if (b.state === 'shot') this.flyShot(dt);
      else if (b.state === 'loose') this.flyLoose(dt);
      else if (b.state === 'net' || b.state === 'dead') {
        b.vz -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.z < R) { b.z = R; if (b.vz < -1.5) this.sfx.bounce(0.5); b.vz = b.vz < -1.5 ? -b.vz * 0.5 : 0; b.vx *= 0.7; b.vy *= 0.7; }
      }
    }
    for (const p of this.players) this.animate(p, dt);
    this.draw(dt);
    const I = this.in;
    I.shootDown = I.shootUp = I.pass = I.steal = false;
  }

  // the clocks, the whistle
  rules(dt) {
    const b = this.ball;
    if (this.phase === 'ready') {
      this.readyT -= dt;
      const n = Math.ceil(this.readyT);
      if (n < this.readyN && n > 0) { this.readyN = n; this.sfx.beep(); }
      if (this.readyT <= 0) { this.phase = 'live'; this.sfx.whistle(); this.say('시작!', 700); }
      return;
    }
    if (this.phase === 'dead') { this.runDead(dt); return; }
    if (this.phase === 'break') {
      this.breakT -= dt;
      if (this.breakT <= 0 && !this.breaking) {
        this.breaking = true;
        const next = this.period + 1;
        this.o.fade(true).then(() => { if (this.state === 'play') { this.startPeriod(next); this.frame(0); } return this.o.fade(false); }).finally(() => { this.breaking = false; });
      }
      return;
    }
    if (this.phase !== 'live') return;
    if (this.period <= 2) {
      const was = this.clock;
      this.clock = Math.max(0, this.clock - dt);
      if (this.clock <= 5 && Math.ceil(was) !== Math.ceil(this.clock) && this.clock > 0) this.sfx.beep();
      if (this.clock <= 0 && b.state !== 'shot') { this.endPeriod(); return; }
    }
    if (b.state === 'held' || b.state === 'pass') {
      this.shotClock -= dt;
      if (this.shotClock <= 0) {
        this.sfx.whistle();
        this.count('clock');
        this.say(`${SHOT_CLOCK}초 안에 못 쐈어요 · ${TEAMS[1 - this.off].name} 공`, 1500, 1 - this.off);
        const p = b.holder || b.to;
        if (p && p.state !== 'free') { p.state = 'free'; p.z = 0; }
        Object.assign(b, { state: 'dead', holder: null, vx: 0, vy: 0, vz: 0 });
        this.deadBall('clock', 1 - this.off, { x: b.x, y: b.y });
        return;
      }
    }
    // one basket: the ball out past the three-point line before the attack
    if (this.mustClear && b.state === 'held') {
      const rim = this.rimOf(this.off), h = b.holder;
      if (isThree((rim.x - h.x) * this.att[this.off], h.y - rim.y)) this.mustClear = false;
    }
  }
  endPeriod() {
    this.sfx.buzzer();
    const [a, c] = this.score;
    if (this.period === 1) { this.phase = 'break'; this.breakT = 2.4; this.say(`전반 끝 · ${a} : ${c}`, 2200); return; }
    if (a === c) { this.phase = 'break'; this.breakT = 2.4; this.say(`${a} : ${c} 동점 · 연장`, 2200); return; }
    this.endGame();
  }
  endGame() {
    if (this.state !== 'play') return;
    this.state = 'over';
    this.phase = 'over';
    const [a, c] = this.score, cfg = this.cfg;
    this.say(a > c ? '이겼어요!' : '졌어요', 2200, a > c ? 0 : 1);
    let list = [];
    try { list = JSON.parse(safeGet(RECORDS) || '[]'); } catch { /* none */ }
    if (!Array.isArray(list)) list = [];
    list.push({ at: Date.now(), mode: cfg.mode, n: cfg.n, mins: cfg.mins, level: cfg.level, hero: cfg.hero, us: a, them: c });
    safeSet(RECORDS, JSON.stringify(list.slice(-200)));
    this.overT = setTimeout(() => { if (this.state === 'over') this.openResults(tally(list)); }, 1900);
  }

  // ---------------------------------------------------------------- poses
  // the holder's own directions in the world: forward, towards the right hand, and where its feet are
  axes(p) {
    const h = p.a.holder, yaw = h.rotation.y, rs = -p.form.sx;
    return { f: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), r: new THREE.Vector3(rs * Math.cos(yaw), 0, -rs * Math.sin(yaw)), o: h.position };
  }
  at(X, f, r, up) { return new THREE.Vector3().copy(X.o).addScaledVector(X.f, f).addScaledVector(X.r, r).addScaledVector(UP, up); }
  animate(p, dt) {
    const a = p.a, b = this.ball, A = a.actions, form = p.form, has = b.holder === p && b.state === 'held';
    const sp = Math.hypot(p.vx, p.vy), c = Math.cos(p.dir), s = Math.sin(p.dir), fwd = p.vx * c + p.vy * s, lat = -p.vx * s + p.vy * c;
    const def = p.team !== this.off && this.phase === 'live' && (b.state === 'held' || b.state === 'pass');
    // the clip
    let lift = 0;
    const loop = (name, rate = 1, fade = 0.18) => { a.gait = null; const act = play(a, name, { fade }); if (act) act.timeScale = rate; return act; };
    const M = p.meta || {};
    if (p.state === 'jump' && A['b-jump'] && M['b-jump']) {
      // the jump's clip, its take-off, top and landing laid on this jump's; the clip rises by itself
      const m = M['b-jump'], tc = 0.1, u = (p.t - tc) / p.jT;
      const act = loop('b-jump', 0, 0.08);
      act.time = clamp(u < 0 ? m.takeoff - (tc - p.t) : u < 1 ? lerp(m.takeoff, m.land, u) : m.land + (p.t - tc - p.jT), 0, m.seconds - 0.02);
      const k = clamp((act.time - m.takeoff) / (m.land - m.takeoff), 0, 1);
      lift = -(m.rise || 0) * a.tall * 4 * k * (1 - k);
    } else if (p.state === 'shoot' || p.state === 'jump' || p.state === 'steal' || p.state === 'hold' || (p.state === 'pass' && sp < 0.6)) locomotion(a, 0);
    else if (p.state === 'layup' || p.state === 'dunk') {
      const up = p.t > p.lay.tg;
      if (up && A['b-jump'] && M['b-jump']) { const m = M['b-jump'], act = loop('b-jump', 0, 0.12); act.time = lerp(m.takeoff, m.apex, clamp((p.t - p.lay.tg) / (p.lay.TJ * 0.5), 0, 1)); lift = -(m.rise || 0) * a.tall * (1 - (1 - clamp((p.t - p.lay.tg) / (p.lay.TJ * 0.5), 0, 1)) ** 2); }
      else locomotion(a, Math.max(2.5, sp));
    } else if (has && A['b-dribble'] && M['b-dribble']) {
      if (sp < 0.45 && A['b-stand']) loop('b-stand', 1, 0.25);
      else {
        const slow = M['b-dribble'].speed * a.tall, fast = (M['b-drive']?.speed || 0) * a.tall;
        if (fast && A['b-drive'] && sp > (a.gait2 === 'drive' ? 2.6 : 3.2)) { a.gait2 = 'drive'; loop('b-drive', clamp(sp / fast, 0.6, 1.5), 0.22); }
        else { a.gait2 = 'dribble'; loop('b-dribble', clamp(sp / slow, 0.7, 2.1), 0.22); }
      }
    } else if (def && sp < 3.3 && A['b-guard']) {
      const side = Math.abs(lat) > Math.abs(fwd) * 0.8 && Math.abs(lat) > 0.5, name = lat > 0 ? 'b-slide-l' : 'b-slide';
      if (sp < 0.4) loop('b-guard', 1, 0.3);
      else if (side && A[name] && M[name]) loop(name, clamp(Math.abs(lat) / (M[name].speed * a.tall), 0.5, 1.8), 0.2);
      else locomotion(a, fwd >= -0.3 ? Math.max(sp, 0.5) : -Math.max(sp, 0.5));
    } else locomotion(a, sp > 0.35 ? (fwd >= -0.3 ? sp : -sp) : 0);
    this.world(p.x, p.y, Math.max(0, p.z + lift), a.holder.position);
    a.holder.rotation.y = this.yawOf(p.dir);
    p.keep.restore();
    a.mixer.update(dt);
    a.holder.updateMatrixWorld(true);
    p.keep.capture();
    // the arms and the ball over it
    let ballW = null, posed = true;
    if (!form.ok) posed = false;
    else if (p.state === 'shoot') { form.pose('shot', { t: p.t, tr: p.tr }); ballW = form.ball; }
    else if (p.state === 'pass') { form.pose('pass', { t: p.t }); ballW = form.ball; }
    else if (p.state === 'hold' && has) { form.pose('hold'); ballW = form.ball; }
    else if (p.state === 'layup' || p.state === 'dunk') ballW = this.poseLay(p);
    else if (p.state === 'jump') this.poseJump(p);
    else if (p.state === 'steal') this.poseSteal(p);
    else if (has) ballW = this.poseDribble(p, dt, sp);
    else if (b.state === 'pass' && b.to === p && b.T - b.t < 0.3) form.pose('catch', { at: this.world(b.x, b.y, b.z), w: ease(1 - (b.T - b.t) / 0.3) });
    else if (def && sp < 3.3 && !A['b-guard']) this.poseGuard(p);
    else if (p.freeW > 0 && form.last) form.pose('free', { w: ease(p.freeW) });
    else posed = false;
    if (!posed && p.posed && form.ok) { form.rest(); for (const i of [0, 1]) form.hands.curl(i, 0); }
    p.posed = posed;
    p.keep.mark();
    if (has && ballW) { const q = this.court(ballW); b.x = q.x; b.y = q.y; b.z = Math.max(R, q.z); }
  }
  // the dribble: the ball down beside the right foot and up into the hand, the hand on it while it is high
  poseDribble(p, dt, sp) {
    p.form.last = null;
    const form = p.form, X = this.axes(p), floor = this.F.o.y;
    const period = 0.6 - 0.12 * Math.min(1, sp / 6), was = p.drib;
    p.drib = (p.drib + dt / period) % 1;
    if (was < 0.5 && p.drib >= 0.5 && dt > 0) this.sfx.bounce(0.55);
    const top = (sp < 0.5 ? 0.5 : 0.56) * p.h, u = Math.abs(2 * p.drib - 1), zb = R + (top - R) * Math.pow(u, 0.75);
    const fo = 0.3 + 0.14 * Math.min(1, sp / 5), ball = this.at(X, fo, 0.27, 0);
    ball.y = floor + zb;
    form.arms.release();
    form.stance.apply(sp < 0.5 ? { drop: 0.05, lean: 0.1 } : { lean: 0.1 });
    p.a.holder.updateMatrixWorld(true);
    const hz = Math.max(zb, top - 0.22), W = ball.clone();
    W.y = floor + hz + R + 0.012;
    W.addScaledVector(X.f, -0.075);
    form.arms.applyArm(1, W, _v.copy(X.r).multiplyScalar(0.9).addScaledVector(X.f, -0.5).addScaledVector(UP, -0.3).normalize().clone(), 1);
    const t = 0.35, hd = X.f.clone().multiplyScalar(Math.cos(t)).addScaledVector(UP, -Math.sin(t)), n = UP.clone().multiplyScalar(-Math.cos(t)).addScaledVector(X.f, -Math.sin(t));
    layHand(form.hands, 1, hd, n, 1, 0.2);
    return ball;
  }
  // the lay-up and the dunk: the ball up in the right hand as the jump begins
  poseLay(p) {
    p.form.last = null;
    const form = p.form, X = this.axes(p), b = this.ball, Y = p.lay, dunk = p.state === 'dunk';
    const e = ease(clamp((p.t - Y.tg + 0.14) / 0.3, 0, 1));
    form.arms.release();
    form.stance.apply();
    p.a.holder.updateMatrixWorld(true);
    let W = this.at(X, lerp(0.24, dunk ? 0.3 : 0.26, e), lerp(0.14, 0.08, e), lerp(0.62 * p.h, p.reachW, e));
    if (dunk && e > 0.5) { const rim = this.rimOf(p.team), R3 = this.world(rim.x, rim.y, this.F.rimZ + 0.16); W.lerp(R3, (e - 0.5) * 2); }
    if (p.gone && dunk) W = this.at(X, 0.3, 0.08, p.reachW - 0.12);       // (the wrist down through the ring)
    form.arms.applyArm(1, W, _v.copy(X.f).multiplyScalar(0.8).addScaledVector(X.r, 0.5).addScaledVector(UP, -0.2).normalize().clone(), 1);
    form.arms.applyArm(0, this.at(X, 0.2, -0.24, (0.6 + 0.2 * e) * p.h), _v.copy(X.r).multiplyScalar(-0.9).addScaledVector(UP, -1).normalize().clone(), 0.8);
    // the palm: under the ball; the dunk's behind and over it
    const t = dunk ? 0.5 : lerp(1.2, 1.35, e), sg = dunk ? -1 : 1;
    const n = X.f.clone().multiplyScalar(Math.cos(t)).addScaledVector(UP, sg * Math.sin(t));
    const hd = X.f.clone().multiplyScalar(Math.sin(t)).addScaledVector(UP, -sg * Math.cos(t));
    layHand(form.hands, 1, hd, n, 1, 0.2);
    form.hands.curl(0, 0.2);
    if (b.holder !== p || b.state !== 'held') return null;
    const wr = form.arms.arms[1].wrist.getWorldPosition(new THREE.Vector3());
    return wr.addScaledVector(n, R + 0.012).addScaledVector(hd, 0.075);
  }
  // up for a block or a rebound: both arms up (the clip's arms, or these), at the ball if it is near
  poseJump(p) {
    p.form.last = null;
    const form = p.form, X = this.axes(p), b = this.ball;
    const w = ease(p.t / 0.16) * (p.a.actions['b-jump'] ? 0.85 : 1);
    form.arms.release();
    form.stance.apply(!p.a.actions['b-jump'] && p.t < 0.1 ? { drop: 0.12 * Math.sin(Math.PI * p.t / 0.1) } : undefined);
    p.a.holder.updateMatrixWorld(true);
    const near = b.state !== 'held' && Math.hypot(b.x - p.x, b.y - p.y) < 1.3 ? this.world(b.x, b.y, b.z) : null;
    for (const i of [0, 1]) {
      const sd = i === 1 ? 1 : -1;
      const W = near ? near.clone().addScaledVector(X.r, sd * 0.13) : this.at(X, 0.16, sd * 0.17, p.reachW);
      form.arms.applyArm(i, W, _v.copy(X.r).multiplyScalar(sd * 0.8).addScaledVector(X.f, 0.4).normalize().clone(), w);
      layHand(form.hands, i, UP.clone().multiplyScalar(0.94).addScaledVector(X.f, 0.34).normalize(), X.f.clone().multiplyScalar(0.94).addScaledVector(UP, -0.34).normalize(), w, 0.1);
    }
  }
  // a hand out at the ball
  poseSteal(p) {
    p.form.last = null;
    const form = p.form, X = this.axes(p), b = this.ball, u = Math.sin(Math.PI * clamp(p.t / 0.42, 0, 1));
    form.arms.release();
    form.stance.apply({ drop: 0.09 * u, lean: 0.32 * u });
    p.a.holder.updateMatrixWorld(true);
    const h = b.state === 'held' && b.holder && b.holder.team !== p.team && d2(b.holder, p) < 1.7 ? this.world(b.x, b.y, Math.max(0.6, b.z)) : this.at(X, 0.62, 0.1, 0.55 * p.h);
    form.arms.applyArm(1, h, _v.copy(X.r).multiplyScalar(0.6).addScaledVector(UP, -0.7).normalize().clone(), u);
    layHand(form.hands, 1, X.f.clone(), UP.clone().negate(), u, 0.15);
  }
  // a defender's stance where the rig has no clip of it: the knees bent, the hands out
  poseGuard(p) {
    p.form.last = null;
    const form = p.form, X = this.axes(p);
    form.arms.release();
    form.stance.apply({ drop: 0.12, lean: 0.12 });
    p.a.holder.updateMatrixWorld(true);
    for (const i of [0, 1]) {
      const sd = i === 1 ? 1 : -1;
      form.arms.applyArm(i, this.at(X, 0.22, sd * 0.5, 0.6 * p.h), _v.copy(X.r).multiplyScalar(sd * 0.5).addScaledVector(UP, -0.8).normalize().clone(), 0.85);
      form.hands.curl(i, 0.1);
    }
  }

  // ---------------------------------------------------------------- what is seen
  draw(dt) {
    const o = this.o, F = this.F, b = this.ball, c = o.camera;
    // the ball and its shadow
    this.world(b.x, b.y, b.z, this.ballMesh.position);
    if (dt > 0) { const v = Math.hypot(b.vx || 0, b.vy || 0) + (b.state === 'held' ? 3 : 0); this.ballMesh.rotateX(v * dt / R * 0.35); }
    if (this.ballBlob) { this.world(b.x, b.y, 0.03, this.ballBlob.position); this.ballBlob.scale.setScalar(0.13 / (1 + b.z * 0.25)); }
    // the ring under the one you play
    const me = this.ctrl;
    this.world(me.x, me.y, 0.03, this.ring.position);
    this.ring.visible = this.state === 'play';
    this.ring.scale.setScalar(1 + 0.06 * Math.sin(this.tNow * 6));
    if (this.tNow - (this.crowdAt ?? -1) > 0.25) { this.crowdAt = this.tNow; this.clearCrowd(); }
    // the camera: from 대강당's side, across the court; along it with the ball (the walk's rig places it: player.js
    // camOverride, a frame later)
    const vf = c.aspect >= 1.6 ? VIEW.fov : clamp(2 * Math.atan(Math.tan(VIEW.fov * Math.PI / 360) * 16 / 9 / c.aspect) * 180 / Math.PI, VIEW.fov, 95);
    const reach = Math.max(0, F.half - VIEW.span), focus = this.half ? clamp(lerp(F.half / 2, b.x, 0.5), F.half / 2 - 1.5, F.half / 2 + 1.5) : clamp(b.x * 0.7, -reach, reach);
    this.camX += (focus - this.camX) * (dt > 0 ? 1 - Math.exp(-dt * 3) : 1);
    this.shake = Math.max(0, this.shake - dt);
    const sh = this.shake * 0.25;
    let fov = vf, pos = this.world(this.camX + (Math.random() - 0.5) * sh, -F.wide - VIEW.back, VIEW.up + (Math.random() - 0.5) * sh);
    let look = this.world(this.camX + (b.x - this.camX) * 0.1, VIEW.ly, VIEW.lz);
    // (headless checks, the news' pictures: close on one player. view: { p, dx, dy, dz, lx, lz, fov })
    if (this.view) {
      const V = this.view, p = V.p || this.ctrl;
      pos = this.world(p.x + (V.dx ?? 0), p.y + (V.dy ?? -4.5), V.dz ?? 1.5);
      look = this.world(p.x + (V.lx ?? 0), p.y, V.lz ?? 1.15);
      fov = V.fov ?? 40;
    }
    o.player.camOverride = { pos, look, k: 1 };
    if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
    this.drawHud();
  }
  drawHud() {
    const o = this.o, c = o.camera, me = this.ctrl, E = this.el;
    // the name over the one you play
    _v.copy(me.a.holder.position); _v.y += me.h + 0.32;
    _v.project(c);
    const on = this.state === 'play' && _v.z < 1;
    this.label.hidden = !on;
    if (on) {
      this.label.style.transform = `translate(${((_v.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - _v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
      const txt = `${me.name} · ${POS[me.pos].name}`;
      if (this.label.textContent !== txt) this.label.textContent = txt;
    }
    const ck = this.period > 2 ? '연장' : `${Math.floor(Math.ceil(this.clock) / 60)}:${String(Math.ceil(this.clock) % 60).padStart(2, '0')}`;
    const sc = this.phase === 'live' || this.phase === 'dead' ? String(Math.max(0, Math.ceil(this.shotClock))) : '';
    const key = `${this.score[0]}|${this.score[1]}|${ck}|${this.period}|${sc}|${this.off}`;
    if (key !== this.hudKey) {
      this.hudKey = key;
      E.s0.textContent = this.score[0]; E.s1.textContent = this.score[1];
      E.clock.textContent = ck;
      E.period.textContent = this.period === 1 ? '전반' : this.period === 2 ? '후반' : '먼저 넣으면 승리';
      E.shot.textContent = sc;
      E.shot.classList.toggle('low', this.shotClock <= 5);
      E.t0.classList.toggle('has', this.off === 0); E.t1.classList.toggle('has', this.off === 1);
    }
    if (this.msgT && performance.now() > this.msgT) { this.msgT = 0; E.msg.hidden = true; }
    if (this.hintT && performance.now() > this.hintT) { this.hintT = 0; E.hint.hidden = true; }
    // what the keys do now
    const b = this.ball, mine = b.holder === me && b.state === 'held';
    const mode = mine ? 'off' : 'def';
    if (mode !== this.keyMode) {
      this.keyMode = mode;
      E.bShoot.textContent = mine ? '슛' : '점프';
      E.bPass.textContent = mine ? '패스' : '선수 바꾸기';
      E.bSteal.hidden = mine;
      E.how.innerHTML = mine ? '<kbd>스페이스</kbd> 슛(누르고 있다가 가장 높이 떴을 때 떼기) <kbd>K</kbd> 패스' : '<kbd>스페이스</kbd> 점프 <kbd>K</kbd> 선수 바꾸기 <kbd>L</kbd> 공 뺏기';
    }
  }
  say(text, ms = 1300, team = null) {
    const m = this.el.msg;
    m.textContent = text;
    m.className = team === null ? 'msg' : `msg ${TEAMS[team].css}`;
    m.hidden = false;
    this.msgT = performance.now() + ms;
  }
  hint(text, ms = 1400) {
    const m = this.el.hint;
    m.textContent = text;
    m.hidden = false;
    this.hintT = performance.now() + ms;
  }

  // ---------------------------------------------------------------- keys, fingers
  readInput() {
    const I = this.in, K = this.keys, on = (list) => list.some((c) => K.has(c));
    let x = (on(KEY.right) ? 1 : 0) - (on(KEY.left) ? 1 : 0), y = (on(KEY.up) ? 1 : 0) - (on(KEY.down) ? 1 : 0);
    if (this.stick.id !== null) { x = this.stick.x; y = this.stick.y; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    I.x = x; I.y = y;
  }
  press(what, down) {
    const I = this.in;
    if (what === 'shoot') { if (down) { I.shootDown = true; this.held = true; } else { I.shootUp = true; this.held = false; } }
    else if (down) I[what] = true;
  }
  listen() {
    const which = (c) => (KEY.shoot.includes(c) ? 'shoot' : KEY.pass.includes(c) ? 'pass' : KEY.steal.includes(c) ? 'steal' : null);
    addEventListener('keydown', (e) => {
      if (this.pickOpen) { if (e.code === 'Escape') { e.preventDefault(); this.closePicker(); } return; }
      if (this.resultsOpen) { if (e.code === 'Escape') this.stop(); return; }
      if (this.state !== 'play' || this.paused || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const c = e.code;
      if (Object.values(KEY).some((l) => l.includes(c))) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(c);
      const w = which(c);
      if (w) this.press(w, true);
    });
    addEventListener('keyup', (e) => {
      if (!this.keys.delete(e.code)) return;
      if (which(e.code) === 'shoot' && !KEY.shoot.some((c) => this.keys.has(c))) this.press('shoot', false);
    });
    addEventListener('blur', () => { this.keys.clear(); if (this.held) this.press('shoot', false); });
    // fingers: the left of the screen is the stick, three buttons on the right
    const T = this.touchEl, pad = T.querySelector('.pad'), knob = pad.querySelector('i'), S = this.stick;
    const moveTo = (e) => {
      const dx = e.clientX - S.ox, dy = e.clientY - S.oy, l = Math.hypot(dx, dy), k = l > 46 ? 46 / l : 1;
      S.x = dx * k / 46; S.y = -dy * k / 46;
      knob.style.transform = `translate(${(S.ox + dx * k).toFixed(0)}px, ${(S.oy + dy * k).toFixed(0)}px)`;
    };
    pad.addEventListener('pointerdown', (e) => {
      if (S.id !== null) return;
      e.preventDefault();
      pad.setPointerCapture?.(e.pointerId);
      Object.assign(S, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
      knob.hidden = false;
      moveTo(e);
    });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === S.id) moveTo(e); });
    const up = (e) => { if (e.pointerId !== S.id) return; S.id = null; S.x = S.y = 0; knob.hidden = true; };
    pad.addEventListener('pointerup', up);
    pad.addEventListener('pointercancel', up);
    for (const [cls, what] of [['.b-shoot', 'shoot'], ['.b-pass', 'pass'], ['.b-steal', 'steal']]) {
      const b = T.querySelector(cls);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('on'); this.press(what, true); });
      const off = () => { b.classList.remove('on'); if (what === 'shoot' && this.held) this.press('shoot', false); };
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  // ---------------------------------------------------------------- the page's parts
  dom() {
    const mk = (id, html) => { const el = document.createElement('div'); el.id = id; el.hidden = true; el.innerHTML = html; document.body.appendChild(el); return el; };
    this.hud = mk('pickuphud', `<div class="bar"><div class="team blue"><small>${TEAMS[0].name} · 우리</small><b class="s0">0</b></div>
      <div class="mid"><small class="period">전반</small><b class="clock">0:00</b><i class="shot" title="공격 제한 시간"></i></div>
      <div class="team white"><small>${TEAMS[1].name}</small><b class="s1">0</b></div></div>
      <p class="msg" hidden></p><p class="hint" hidden></p><p class="how"></p>`);
    this.label = mk('pickuplabel', '');
    this.touchEl = mk('pickuptouch', '<div class="pad"><i hidden></i></div><button type="button" class="b-steal">뺏기</button><button type="button" class="b-pass">패스</button><button type="button" class="b-shoot">슛</button>');
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    const q = (s) => this.hud.querySelector(s);
    this.el = { s0: q('.s0'), s1: q('.s1'), clock: q('.clock'), period: q('.period'), shot: q('.shot'), msg: q('.msg'), hint: q('.hint'), how: q('.how'),
      t0: q('.team.blue'), t1: q('.team.white'), bShoot: this.touchEl.querySelector('.b-shoot'), bPass: this.touchEl.querySelector('.b-pass'), bSteal: this.touchEl.querySelector('.b-steal') };
    const seg = (cls, name) => `<div class="row"><span>${name}</span><div class="seg ${cls}"></div></div>`;
    this.pickEl = mk('pickuppick', `<div class="card" role="dialog" aria-label="농구 시합"><h2>농구 시합</h2>
      <p class="lead"></p>
      <div class="cols"><section class="who"><h3>내 선수</h3><div class="heroes"></div><div class="stat"></div></section>
      <section class="set">${seg('mode', '코트')}${seg('size', '인원')}${seg('mins', '전반 · 후반')}${seg('level', '상대 솜씨')}
      <h3>팀 <button type="button" class="shuffle">다시 섞기</button></h3><div class="teams"></div></section></div>
      <div class="btns"><button type="button" class="go">경기 시작</button><button type="button" class="cancel">닫기</button></div></div>`);
    this.resEl = mk('pickupresult', '<div class="card" role="dialog" aria-label="경기 결과"></div>');
    const P = this.pickEl;
    P.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (e.target === P) { this.closePicker(); return; }
      if (!b || b.disabled) return;
      if (b.dataset.id) { this.hero = b.dataset.id; this.redraft(); }
      else if (b.dataset.mode) { this.prefs.mode = b.dataset.mode; if (!MODES[this.prefs.mode].sizes.includes(this.prefs.n)) this.prefs.n = MODES[this.prefs.mode].sizes.at(-1); this.redraft(); }
      else if (b.dataset.n) { this.prefs.n = +b.dataset.n; this.redraft(); }
      else if (b.dataset.mins) { this.prefs.mins = +b.dataset.mins; this.drawPicker(); }
      else if (b.dataset.level) { this.prefs.level = b.dataset.level; this.drawPicker(); }
      else if (b.classList.contains('shuffle')) this.redraft();
      else if (b.classList.contains('cancel')) this.closePicker();
      else if (b.classList.contains('go')) this.begin();
    });
    this.resEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('again')) this.again();
      else if (b.classList.contains('pick')) { this.stop(); this.openPicker(); }
      else if (b.classList.contains('quit')) this.stop();
    });
  }

  // ---------------------------------------------------------------- choosing: who, the court, how many, how long
  openPicker() {
    if (this.state !== 'off' || this.pickOpen) return;
    const walking = this.o.hero?.();
    if (!ROSTER[this.hero]) this.hero = ROSTER[walking] ? walking : ROSTER[this.prefs.hero] ? this.prefs.hero : 'p04';
    this.pickOpen = true;
    const H = this.pickEl.querySelector('.heroes');
    H.innerHTML = IDS.map((id) => `<button type="button" data-id="${id}" title="${HERO[id]?.name ?? id}"><canvas width="96" height="96"></canvas><b>${HERO[id]?.name ?? id}</b><small>${ROSTER[id].pos}</small></button>`).join('');
    for (const b of H.querySelectorAll('button')) {
      const src = this.o.portrait?.(b.dataset.id), c = b.querySelector('canvas');
      try { if (src?.width) c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); } catch { /* blank */ }
    }
    this.redraft();
    this.pickEl.hidden = false;
    this.pickEl.querySelector('.go').focus({ preventScroll: true });
  }
  closePicker(keep = false) {
    if (!this.pickOpen) return;
    this.pickOpen = false;
    this.pickEl.hidden = true;
    if (!keep) this.o.onPickClosed?.();
  }
  redraft() {
    this.teams = draft(this.hero, this.prefs.n);
    this.drawPicker();
  }
  drawPicker() {
    const P = this.pickEl, pr = this.prefs, st = ROSTER[this.hero], q = (s) => P.querySelector(s);
    for (const b of P.querySelectorAll('.heroes button')) b.classList.toggle('on', b.dataset.id === this.hero);
    q('.stat').innerHTML = `<p><b>${HERO[this.hero]?.name ?? this.hero}</b> ${POS[st.pos].name}${st.dunk ? ' <em>덩크 가능</em>' : ''}</p>`
      + STATS.map(([k, name]) => `<div class="bar"><span>${name}</span><i><u style="width:${st[k]}%"></u></i><b>${st[k]}</b></div>`).join('')
      + '<p class="note">서연은 치마 차림이라 이 경기는 쉬어요.</p>';
    const seg = (cls, list, on) => { q(`.seg.${cls}`).innerHTML = list.map(([attr, v, name, dis]) => `<button type="button" data-${attr}="${v}" class="${v === on ? 'on' : ''}"${dis ? ' disabled' : ''}>${name}</button>`).join(''); };
    seg('mode', Object.entries(MODES).map(([k, m]) => ['mode', k, m.name]), pr.mode);
    seg('size', MODES.full.sizes.map((n) => ['n', n, `${n} : ${n}`, !MODES[pr.mode].sizes.includes(n)]), pr.n);
    seg('mins', LENGTHS.map((m) => ['mins', m, `${m}분씩`]), pr.mins);
    seg('level', Object.entries(LEVELS).map(([k, l]) => ['level', k, l.name]), pr.level);
    const row = (id) => `<li class="${id === this.hero ? 'me' : ''}"><b>${HERO[id]?.name ?? id}</b><small>${POS[ROSTER[id].pos].name}${ROSTER[id].dunk ? ' · 덩크' : ''}</small></li>`;
    q('.teams').innerHTML = this.teams.map((t, i) => `<div class="${TEAMS[i].css}"><h4>${TEAMS[i].name}${i ? '' : ' · 우리 팀'}</h4><ul>${t.map(row).join('')}</ul></div>`).join('');
    q('.lead').textContent = pr.mode === 'half'
      ? '골대 하나로 하는 하프코트예요(4 : 4 까지). 공을 뺏으면 3점 라인 밖으로 나갔다가 공격해요.'
      : '대강당 앞 농구장에서 두 팀으로 나눠 뛰어요. 전반 · 후반을 뛰어 점수가 높은 팀이 이겨요.';
  }
  // (headless checks, ./?game=pickup&…: straight into a game)
  start(cfg = {}) {
    Object.assign(this.prefs, Object.fromEntries(Object.entries(cfg).filter(([k]) => k in this.prefs)));
    if (!MODES[this.prefs.mode].sizes.includes(this.prefs.n)) this.prefs.n = MODES[this.prefs.mode].sizes.at(-1);
    this.hero = ROSTER[cfg.hero] ? cfg.hero : ROSTER[this.hero] ? this.hero : 'p04';
    this.teams = draft(this.hero, this.prefs.n);
    return this.begin();
  }

  // ---------------------------------------------------------------- the result
  openResults(rec) {
    const cfg = this.cfg, [a, c] = this.score, won = a > c;
    const row = (p) => `<tr class="${p === this.teamsP[0].find((x) => x.id === cfg.hero) ? 'me' : ''}"><th>${p.name}<small>${p.pos}</small></th><td>${p.pts}</td><td>${p.made}/${p.tried}</td><td>${p.rebs}</td><td>${p.stl}</td><td>${p.blk}</td></tr>`;
    const table = (t) => `<table class="${TEAMS[t].css}"><thead><tr><th>${TEAMS[t].name}${t ? '' : ' · 우리 팀'}</th><td>득점</td><td>슛</td><td>리바운드</td><td>스틸</td><td>블록</td></tr></thead><tbody>${this.teamsP[t].map(row).join('')}</tbody></table>`;
    this.resEl.firstElementChild.innerHTML = `<h2>${won ? '이겼어요!' : '졌어요'}</h2><p class="big ${won ? '' : 'lost'}">${a} : ${c}</p>
      <p class="sub">${MODES[cfg.mode].name} ${cfg.n} : ${cfg.n} · 전반 · 후반 ${cfg.mins}분씩 · 상대 솜씨 ${LEVELS[cfg.level].name}${this.period > 2 ? ' · 연장' : ''}</p>
      ${table(0)}${table(1)}<p class="rec">이 브라우저의 전적 ${rec.win}승 ${rec.lose}패</p>
      <div class="btns"><button type="button" class="again">한 판 더</button><button type="button" class="pick">선수 · 코트 다시 고르기</button><button type="button" class="quit">그만하기</button></div>`;
    this.resultsOpen = true;
    this.resEl.hidden = false;
    this.resEl.querySelector('.again').focus({ preventScroll: true });
  }
  closeResults() {
    clearTimeout(this.overT);
    this.resultsOpen = false;
    this.resEl.hidden = true;
  }
  // the same teams again
  async again() {
    if (this.state !== 'over') return;
    this.closeResults();
    await this.o.fade(true);
    if (this.state !== 'over') return;
    this.clearGame();
    this.build(this.clips);
    this.state = 'play';
    this.startPeriod(1, true);
    this.frame(0);
    await this.o.fade(false);
  }
}
