// 농구 시합 (the title card's game, or ./?game=pickup): a game of basketball on the court before 대강당 -- the yard
// with its two portable hoops facing each other, 20 m apart (campus.json statues.court; no lines on the asphalt in
// 1997: reference/고증/4.5). Three to six a side on the whole court, or three or four a side on one hoop (하프코트);
// twelve to pick from -- all nine men's models (the professor and a staff member too) and three of the women --
// each with a position and abilities of their own (pickuprules.js), 성구 alone dunks. Two halves; a tie goes on till the next basket.
//
// The view is one camera from 대강당's side, looking across the court towards 백양로, as the side view of the
// basketball games of the PCs of the day; you play one of your team at a time (whoever has the ball; in defence the
// one you choose). Everything else is played by the rules below (think()). The court's lines are chalked for the
// game alone (the yard had none) and go with it; the walker waits unseen, the walk's crowd keeps off.
//
// Motions: running and standing are the rig's own clips; the shot, the chest pass and the catch are ballpose.js
// (arms by IK over the clip); the dribble, the lay-up, the dunk, the jump and the reach for a steal are hoopspose.js
// (the same way, the 캐릭터 page shows them too). The clips of the game alone (assets/models/people/hoops-*.glb:
// dribbling, a defender's stance and slide, the jump: blender/mocap.py HOOPS) are fetched when a game starts and are
// not in the rig files.
//
// Loaded only when the game is opened (main.js loadPickup).
import * as THREE from 'three';
import { nameOf, heroScale, play, locomotion } from './characters.js';
import { BallForm, makeBall, R, SHOT, PASS } from './ballpose.js';
import { DUNK, LAY, RIM, rimDip, dunkTimes, dunkSwing, loadHoops, addHoops, ArmKeep, layClipAt, jumpClipAt, reachOf, dunkH, layH, layZ, axesOf, at, palmBall, poseDribble, poseLay, poseJump, poseSteal, poseGuard, JOY, LEAP, joyLeap, poseJoy, BLOCK } from './hoopspose.js';
import { aimOf, bankShot, launch, stepShot, flight, layFlight, makeOdds } from './pickupball.js';
import { tallOf, isWoman } from './who.js';
import { safeGet, safeSet, versioned } from './util.js';
import { POS, ROSTER, IDS, STATS, MODES, LENGTHS, LEVELS, GOALS, GAUGE, releaseName, SHOT_CLOCK, SPOTS, DIM, rankOf, draft, isThree, shotChance, tally } from './pickuprules.js';
import * as dunkSynth from './dunksynth.js';
import './pickup.css';

const G = 9.8;
const TEAMS = [{ name: '청팀', vest: '#1c3f94', css: 'blue' }, { name: '백팀', vest: '#f1eee4', css: 'white' }];
// the parts of each model's top (its materials' names: blender/characters.py), worn in the team's colour
// (`/top`: that material without the trousers of it, characters.js dressed: the professor's suit is one material)
const TOPS = { p01: ['LightBrown'], p02: ['Check', 'LightGreen'], p03: ['Purple'], p04: ['Purple'], p05: ['LightBrown', 'Stripe', 'Stripe2'], p06: ['Suit'],
  p07: ['Suit/top'], p08: ['Worker_Vest'], p09: ['White'], p13: ['Black'], p15: ['LimeGreen', 'Stripe'], p16: ['Green', 'LightGreen'] };
const KEY = { shoot: ['Space', 'KeyJ', 'KeyX'], pass: ['KeyK', 'KeyZ', 'Enter'], steal: ['KeyL', 'KeyC'],
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'] };
const RECORDS = 'y97-pickup-records', PREFS = 'y97-pickup-prefs';
export { IDS };       // (main.js: whose portraits the picker wants)
// the view: metres behind the near sideline and over the yard, where it looks (across the court, up), its angle (16 : 9),
// how far either side of the middle it shows without moving
// bodies: how near two may stand (m). Dribbling into a defender who stands in the way: the dribbler gives `share` of the
// way they are pushed apart (the defender hardly moves) when he means to go `into` him (cosine); kept up for `time` s
// (a team-mate's defender; the other team's: LEVELS.push) the ball is taken off him. A lay-up or a dunk that runs
// into a defender standing on the floor: the shot as if covered by `cover`, the ball knocked loose `knock` of the
// times (by the defender's ability). The one guarding the ball stands his ground `hold` m before the ring; a dunk and
// the others' lay-ups need the way to the ring open this wide to a side (`lane`)
const BODY = 0.62;
// the one with the ball and an opponent, face to face, both lean in (heads 0.35 m before the feet: the standing
// dribble, the guard's crouch): that much further apart for each one facing the other, eased in at FACE_V m/s,
// while the one with the ball stands or moves slower than FACE_SLOW and does not mean to go into the other
const FACE = 0.17, FACE_V = 3, FACE_SLOW = 1.5;
// one up for a lay-up or a dunk and one of the other team up at him (a block): the lifted knee, the leaning chest and
// the arm with the ball reach 0.3 m on, so they keep this far apart in the air (from where they are when he leaves
// the floor, out to it at FACE_V: `am` on the one who jumped)
const BODY_AIR = 0.95;
// the crouch of one guarding the ball has the head 0.35 m before the feet, the dribbler's as far: with him within `d`
// (m) the defender's back comes up by `lean` (rad) over the hips, by `more` again when they touch; the legs as the
// clip has them
const SIT = { d: 1.45, lean: 0.3, more: 0.12 };
// the dribbler with a defender right before him (pressOn), going no faster than `still` m/s (none of it `fade` m/s
// on): he turns `turn` rad to his right, the left shoulder to the defender and the ball behind his body, lower by
// the knees, the left forearm up between them (hoopspose.js poseDribble)
const PROTECT = { turn: 1.1, still: 0.8, fade: 1.2 };
const PUSH = { share: 0.85, into: 0.45, time: 0.9, cover: 0.85, knock: 0.3, hold: 1.25, lane: 0.75 };
const VIEW = { back: 6.5, up: 5.2, ly: -0.3, lz: 0.6, fov: 44, span: 8 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const J0 = (J) => J.delay > 0;          // (a joy still waiting to begin)
const DUNK_SFX = ['made/0', 'made/1', 'miss/0', 'miss/1', 'let/0', 'let/1', 'land/0', 'land/1'];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- sounds (the game's own, not through the walk's
// master: that is turned down as in any interior)
class Sfx {
  constructor(sound) { this.s = sound; this.g = null; this.bedG = null; this.bufs = new Map(); }
  get out() {
    const s = this.s;
    if (!s?.ctx || s.ctx.state !== 'running') return null;
    if (!this.g) {
      this.g = s._gain(0.9); this.g.connect(s.ctx.destination);
      // (the dunk's buffers, a few ms each: made one a frame, ahead of the first dunk)
      DUNK_SFX.forEach((k, i) => setTimeout(() => this.buf(k), 50 * (i + 1)));
    }
    this.g.gain.value = s.on ? 0.9 : 0;
    return this.g;
  }
  // a dunk sound (dunksynth.js) by its key `kind/variant`, made the first time it is asked for
  buf(key) {
    let b = this.bufs.get(key);
    if (b || !this.s?.ctx) return b;
    const ctx = this.s.ctx, sr = ctx.sampleRate, [kind, v] = key.split('/'), seed = +v + 1, D = dunkTimes();
    const ch = kind === 'made' || kind === 'miss' ? dunkSynth.slam(sr, { made: kind === 'made', hang: D.t3 - D.t1, seed })
      : kind === 'let' ? dunkSynth.release(sr, { hz: RIM.hz, fade: RIM.fade, seed }) : dunkSynth.land(sr, { seed });
    b = ctx.createBuffer(2, ch[0].length, sr);
    b.copyToChannel(ch[0], 0); b.copyToChannel(ch[1], 1);
    this.bufs.set(key, b);
    return b;
  }
  play(kind, k = 1) {
    const o = this.out; if (!o) return;
    const src = this.s.ctx.createBufferSource(), g = this.s._gain(k);
    src.buffer = this.buf(`${kind}/${Math.random() < 0.5 ? 0 : 1}`);
    src.playbackRate.value = 0.97 + 0.06 * Math.random();
    this.s._chain(src, g, o);
    src.start();
  }
  // the dunk: the hand and the ball onto the ring (the net's snap with it, made), the ring let go and rattling on its
  // stop, the feet back on the ground
  slam(made) { this.play(made ? 'made' : 'miss'); }
  letGo() { this.play('let'); }
  land(k = 1) { this.play('land', k); }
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
  // a sneaker's scuff on the asphalt (a sharp cut, a stop)
  scuff(k = 1) { const o = this.out; if (o) this.s._burst(o, { f: 2400, f1: 1500, q: 1.2, gain: 0.07 * k, attack: 0.003, decay: 0.07 }); }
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
    this.in = { x: 0, y: 0, shoot: false, shootDown: false, shootUp: false, pass: false, lob: false, steal: false };
    this.passDown = 0;
    this.prefs = { mode: 'full', n: 4, mins: 2, level: 'normal', goal: 0 };
    try { Object.assign(this.prefs, JSON.parse(safeGet(PREFS) || '{}')); } catch { /* as they are */ }
    if (!MODES[this.prefs.mode]) this.prefs.mode = 'full';
    if (!MODES[this.prefs.mode].sizes.includes(this.prefs.n)) this.prefs.n = 4;
    if (!LENGTHS.includes(this.prefs.mins)) this.prefs.mins = 2;
    if (!LEVELS[this.prefs.level]) this.prefs.level = 'normal';
    if (!GOALS.includes(this.prefs.goal)) this.prefs.goal = 0;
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
  async loadClips() { return (this.clips = await loadHoops()); }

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
    this.callsEl.hidden = false;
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
    // the street's rules (동네 농구): first to `goal` points, no clocks; on one basket the team that scores keeps the
    // ball and every restart is checked at the top (the ball to the defender and back)
    this.goal = cfg.goal || 0;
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
      this.scene.add(a.holder);
      a.holder.position.copy(this.world(0, 0, 0));
      addHoops(a, rig);
      a.mixer.update(0);
      const st = ROSTER[id], h = tallOf(id) * a.tall;
      // (their shadows: the walk's own, the sun's map or the phones' blobs)
      o.shadows?.addDynamic(a.holder);
      o.blobs?.addPerson(a);
      const p = { id, name: nameOf(id), team: t, idx: i, rank: rankOf(id), pos: st.pos, st, a, h, meta: rig.meta,
        form: new BallForm(a), keep: new ArmKeep(a.root), woman: isWoman(id),
        x: 0, y: 0, z: 0, vx: 0, vy: 0, dir: 0, state: 'free', t: 0, tr: null, cool: 0, stun: 0, posed: false,
        top: SHOT.TOP + (st.rel || 0),       // (when this one lets a jump shot go best)
        speed: (2.7 + 3.5 * st.spd / 100) * (t === 1 ? this.level.speed : 1), jumpH: 0.3 + 0.38 * st.reb / 100, reach: 1.3 * h, reachW: 1.1 * h,
        pts: 0, made: 0, tried: 0, stl: 0, rebs: 0, blk: 0,
        ai: { t: 0, plan: 'spot', until: 0, wx: 0, wy: 0, wt: 0, jumpAt: null, reb: null, cut: 0, front: 0, side: 1 }, drib: 0, freeW: 0, joy: null,
        want: { x: 0, y: 0, k: 0, face: null, out: false } };
      // (how high the wrists go, the arms straight up: the dunk's jump, a ball caught overhead)
      if (p.form.ok) { p.reachW = reachOf(p.form, a); p.reach = p.reachW + 0.22; }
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
    this.passRing = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false }));
    this.passRing.renderOrder = 3;
    this.things.add(this.passRing);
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
    if (this.rimShake) { this.rimSet(this.rimShake.sg, 0); this.rimShake = null; }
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
  // ---------------------------------------------------------------- the ring under a dunk
  // The court's hoops are part of the landmarks' merged meshes (blender/landmarks.py hoop_head): the vertices of one
  // basket's ring, its net and the bar to the board, found once by where they are, with their places at rest (the
  // mesh's own, and the court's: d m out from the board, y across, z up)
  rimVerts(sg) {
    const hit = (this.rims ||= {})[sg];
    if (hit) return hit;
    const F = this.F, W = this.world(sg * F.rimX, 0, F.rimZ), v = new THREE.Vector3(), c = new THREE.Vector3(), out = [];
    this.scene?.traverse((o) => {
      const pos = o.geometry?.attributes?.position;
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !pos || pos.isInterleavedBufferAttribute || !(pos.array instanceof Float32Array)) return;
      const geo = o.geometry;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      if (c.copy(geo.boundingSphere.center).applyMatrix4(o.matrixWorld).distanceTo(W) > geo.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() + 0.4) return;
      const idx = [], at = [];
      for (let i = 0; i < pos.count; i++) {
        const q = this.court(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)), d = (sg * F.boardX - q.x) * sg;
        if (d > RIM.root && d < RIM.root + RIM.lever + 0.06 && Math.abs(q.y) < 0.27 && q.z > F.rimZ - 0.45 && q.z < F.rimZ + 0.05) { idx.push(i); at.push(d, q.y, q.z); }
      }
      if (!idx.length) return;
      const base = new Float32Array(idx.length * 3);
      idx.forEach((i, k) => { base[3 * k] = pos.getX(i); base[3 * k + 1] = pos.getY(i); base[3 * k + 2] = pos.getZ(i); });
      out.push({ o, pos, idx, at, base, inv: new THREE.Matrix4().copy(o.matrixWorld).invert(), lo: Math.min(...idx), hi: Math.max(...idx) });
    });
    return (this.rims[sg] = out);
  }
  // that ring's front `dip` rad down about its hinge at the board (0: as it was built)
  rimSet(sg, dip) {
    const F = this.F, v = new THREE.Vector3();
    for (const M of this.rimVerts(sg)) {
      const { pos, idx, at, base } = M;
      for (let k = 0; k < idx.length; k++) {
        if (!dip) { pos.setXYZ(idx[k], base[3 * k], base[3 * k + 1], base[3 * k + 2]); continue; }
        // (the bar's first centimetres bend: its end stays on the board)
        const d = at[3 * k] - RIM.root, z = at[3 * k + 2] - F.rimZ, a = dip * clamp(d / 0.04, 0, 1), cs = Math.cos(a), sn = Math.sin(a);
        this.world(sg * (F.boardX - RIM.root - (d * cs + z * sn)), at[3 * k + 1], F.rimZ + z * cs - d * sn, v).applyMatrix4(M.inv);
        pos.setXYZ(idx[k], v.x, v.y, v.z);
      }
      pos.clearUpdateRanges?.();
      pos.addUpdateRange?.(M.lo * 3, (M.hi - M.lo + 1) * 3);
      pos.needsUpdate = true;
    }
  }
  // each frame: the ring of the last dunk, till it is still again
  rimStep() {
    const S = this.rimShake;
    if (!S) return;
    const s = this.tNow - S.t0, end = s > dunkTimes(S.Y).t3 + RIM.fade * 6 || !(S.Y.hang > 0);
    if (!S.let && S.Y.hang > 0 && s >= dunkTimes(S.Y).t3) { S.let = true; this.sfx.letGo(); }
    this.rimSet(S.sg, end ? 0 : rimDip(S.Y, s));
    if (end) this.rimShake = null;
  }
  rimRest() {
    for (const sg of Object.keys(this.rims || {})) this.rimSet(+sg, 0);
    this.rimShake = null;
    this.rims = null;
  }

  teardown() {
    this.rimRest();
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
    this.gauge.hidden = true;
    this.callsEl.hidden = true;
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
    for (const p of this.players) { Object.assign(p, { z: 0, vx: 0, vy: 0, state: 'free', t: 0, tr: null, stun: 0, cool: 0, cross: null, hung: 0 }); p.ai.reb = null; p.ai.jumpAt = null; p.ai.screen = null; }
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
    this.say(n === 1 ? `${MODES[this.cfg.mode].name} ${this.cfg.n} : ${this.cfg.n}${this.goal ? ` · ${this.goal}점 내기` : ''}` : n === 2 ? '후반' : '연장 · 먼저 넣는 팀이 이겨요', 1800);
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
    for (const p of this.players) { p.ai.t = 0.2 + Math.random() * 0.3; p.ai.plan = 'spot'; p.ai.screen = null; p.cross = null; }
  }

  // a dead ball: `kind` score | out | clock (the 24 seconds); `team` gets it. The whole court: one of them takes it
  // out of bounds (under the basket after a score, else where it went out) and passes it in; one basket: their guard
  // takes it at the top
  deadBall(kind, team, at = null) {
    const F = this.F, b = this.ball;
    if (this.phase !== 'live') return;
    this.phase = 'dead';
    for (const p of this.players) { p.ai.reb = null; p.ai.jumpAt = null; p.ai.screen = null; p.cross = null; }
    const T = this.teamsP[team];
    let spot, taker, recv = null, recvAt = null, check = null;
    if (this.half) {
      taker = T[0];
      spot = { x: F.rimX - 8.4, y: 0 };
      if (this.goal) check = this.teamsP[1 - team].find((o) => o.mark === taker) || this.teamsP[1 - team][0];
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
    this.dead = { kind, team, spot, taker, recv, recvAt, check, t: 0, stage: 'go', hold: 0 };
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
      const there = d2(D.taker, D.spot) < 0.35, set = (!D.recv || d2(D.recv, D.recvAt) < 1.2) && (!D.check || d2(D.check, this.checkAt(D)) < 0.5);
      if (D.t > (D.kind === 'score' ? 1.1 : 0.9) && ((there && set) || D.t > 4.5)) {
        if (!there) { D.taker.x = D.spot.x; D.taker.y = D.spot.y; }
        if (b.state !== 'held' || b.holder !== D.taker) { this.off = D.team; this.give(D.taker); if (D.team === 0) this.ctrl = D.recv || D.taker; }
        D.stage = 'hold';
        D.hold = 0;
      }
    } else if (D.stage === 'hold' && D.check) {
      // the check: to the defender, who has it a moment and gives it back; then play
      D.hold += dt;
      if (D.hold > 0.45) { D.stage = 'check'; this.checkPass(D.taker, D.check); this.call(D.taker, '체크'); }
    } else if (D.stage === 'check') {
      if (b.state === 'held' && b.holder === D.check) { D.stage = 'back'; D.hold = 0; }
    } else if (D.stage === 'back') {
      D.hold += dt;
      if (D.hold > 0.4 && b.holder === D.check && D.check.state !== 'pass') this.checkPass(D.check, D.taker);
      if (b.state === 'held' && b.holder === D.taker && D.hold > 0.5) { this.phase = 'live'; this.dead = null; this.sfx.whistle(); }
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
  // how: 'lob' (over the defence), or null: a chest pass, a bounce pass if someone stands in its way
  pass(p, q, sure = false, how = null) {
    if (!q || q === p) return;
    p.state = 'pass'; p.t = 0; p.to = q; p.sure = sure; p.gone = false; p.how = how;
    p.dirT = Math.atan2(q.y - p.y, q.x - p.x);
    if (p.team === 0) this.ctrl = q;
  }
  // the check before play on one basket: a sure pass that changes nobody's ball
  checkPass(p, q) {
    Object.assign(p, { state: 'pass', t: 0, to: q, sure: true, check: true, gone: false, dirT: Math.atan2(q.y - p.y, q.x - p.x) });
  }
  // where the defender stands for the check: between the one at the top and the basket
  checkAt(D) {
    const rim = this.rimOf(D.team), dx = rim.x - D.spot.x, dy = rim.y - D.spot.y, l = Math.hypot(dx, dy) || 1;
    return { x: D.spot.x + dx / l * 1.7, y: D.spot.y + dy / l * 1.7 };
  }
  // the pass leaves the hands: a chest pass, straight at the hands; a bounce pass under a defender's hands in the way
  // (slower, harder to reach); a lob over them (slower again, only one near the catch can get a hand to it). A lob
  // asked for (the key held, the AI's to a cutter) with nobody in the way goes as a chest pass. To one running: ahead
  // of them, where they will be (a lead pass)
  releasePass(p) {
    const b = this.ball, q = p.to, L = this.level, F = this.F;
    let d = d2(p, q), kind = p.how || 'chest';
    const lane = (o, ax, ay) => { const l2 = ax * ax + ay * ay || 1, s = ((o.x - b.x) * ax + (o.y - b.y) * ay) / l2; return { s, dm: Math.hypot(b.x + ax * s - o.x, b.y + ay * s - o.y) }; };
    const inWay = (s0, s1, r) => this.teamsP[1 - p.team].some((o) => { const w = lane(o, q.x - b.x, q.y - b.y); return w.s > s0 && w.s < s1 && w.dm < r; });
    if (kind === 'lob' && !inWay(0.15, 0.92, 1.3)) kind = 'chest';
    if (kind === 'chest' && !p.sure && inWay(0.2, 0.8, 1.0)) kind = d < 8.5 ? 'bounce' : 'lob';
    const sp = (10 + 7 * p.st.pas / 100) * (kind === 'bounce' ? 0.8 : 1);
    const time = (dd) => (kind === 'lob' ? 0.45 + dd / 9 : Math.max(0.16, dd / sp));
    let aim = null, T = time(d);
    const qs = Math.hypot(q.vx, q.vy);
    if (!p.sure && qs > 2.4) {
      for (let i = 0; i < 2; i++) {
        aim = { x: clamp(q.x + q.vx * T * 0.85, -F.half + 0.4, F.half - 0.4), y: clamp(q.y + q.vy * T * 0.85, -F.wide + 0.4, F.wide - 0.4) };
        d = Math.hypot(aim.x - b.x, aim.y - b.y); T = time(d);
      }
    }
    Object.assign(b, { state: 'pass', holder: null, last: p, from: { x: b.x, y: b.y, z: b.z }, to: q, T, t: 0, kind, aim, bounced: false,
      arc: kind === 'lob' ? 1.0 + 0.08 * d : 0.012 * d + (d > 9 ? 0.05 * (d - 9) : 0), cut: null });
    this.sfx.catch();
    b.check = !!p.check; p.check = false;
    if (p.sure) return;
    // who steps into its line: the nearer the line and the better at it, the likelier (a lob: only by the catch)
    const tx = aim ? aim.x : q.x, ty = aim ? aim.y : q.y;
    let best = null;
    for (const o of this.teamsP[1 - p.team]) {
      if (o.stun > 0 || o.state === 'jump') continue;
      const { s, dm } = lane(o, tx - b.x, ty - b.y);
      if (s < 0.14 || s > 0.9 || (kind === 'lob' && s < 0.78)) continue;
      const reach = o === this.ctrl ? 1.0 : 0.85;
      if (dm > reach) continue;
      const chance = (1 - dm / reach) * (0.3 + 0.5 * o.st.def / 100) * (1.2 - 0.55 * p.st.pas / 100) * (o === this.ctrl ? 1.25 : L.cut) * (kind === 'bounce' ? 0.55 : kind === 'lob' ? 0.6 : 1);
      if (Math.random() < chance && (!best || s < best.s)) best = { by: o, s };
    }
    b.cut = best;
  }
  // where a pass comes into the hands of the one it is for (court): before the chest, a bounce pass lower
  passEnd(b) {
    const q = b.to;
    return { x: q.x + Math.cos(q.dir) * 0.3, y: q.y + Math.sin(q.dir) * 0.3, z: q.z + (b.kind === 'bounce' ? 0.55 : 0.68) * q.h };
  }
  flyPass(dt) {
    const b = this.ball, q = b.to;
    b.t += dt;
    const u = Math.min(1, b.t / b.T);
    const { x: hx, y: hy, z: hz } = this.passEnd(b);
    // (a lead pass: to the spot ahead, the last of the way to the hands if they are there)
    let tx = hx, ty = hy;
    if (b.aim) { const w = Math.hypot(hx - b.aim.x, hy - b.aim.y) < 1.6 ? ease((u - 0.55) / 0.45) : 0; tx = lerp(b.aim.x, hx, w); ty = lerp(b.aim.y, hy, w); }
    b.x = lerp(b.from.x, tx, u); b.y = lerp(b.from.y, ty, u);
    if (b.kind === 'bounce') {
      const k = 0.58;
      if (u < k) b.z = lerp(b.from.z, R, (u / k) ** 1.15);
      else { const w = (u - k) / (1 - k); b.z = lerp(R, hz, w) + 0.3 * 4 * w * (1 - w); if (!b.bounced) { b.bounced = true; this.sfx.bounce(0.6); } }
    } else b.z = lerp(b.from.z, hz, u) + b.arc * 4 * u * (1 - u);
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
    if (u >= 1) {
      // (led too far: past the hands, loose)
      if (b.aim && Math.hypot(hx - b.x, hy - b.y) > 1.2) {
        const T = b.T || 0.5;
        Object.assign(b, { state: 'loose', holder: null, vx: (b.x - b.from.x) / T * 0.7, vy: (b.y - b.from.y) / T * 0.7, vz: b.kind === 'lob' ? -2 : 0.5, hold: 0, aim: null });
        this.looseStarted();
        return;
      }
      this.sfx.catch();
      if (b.check) { b.check = false; Object.assign(b, { state: 'held', holder: q, last: q }); q.state = 'hold'; q.t = 0; return; }
      this.give(q);
    }
  }

  // a block: the ball stops on the blocker's hand (BLOCK.stick s: flyLoose holds it there, animate() has his hand on
  // it), then drops off it at v ({ vx, vy, vz }: down, back the way it came). Before: it flew up and off at once, from
  // wherever it was, his hands not at it
  // (`from`: the one whose shot it was. His hand gives way to the ball: hoopspose.js poseLay `hit`)
  blocked(blocker, v, from = null) {
    const b = this.ball;
    if (from) from.hit = { t0: this.tNow, v };
    Object.assign(b, { state: 'loose', holder: null, last: blocker, vx: 0, vy: 0, vz: 0, hold: BLOCK.stick + 0.25, stick: { by: blocker, t: 0, v, x: b.x, y: b.y, z: b.z, until: this.tNow + BLOCK.stick + 0.2 } });
    this.looseStarted();
  }
  // p lets the ball go at the basket; kind: jump | layup
  shoot(p, kind, q) {
    const b = this.ball, F = this.F, rim = this.rimOf(p.team);
    const d = Math.hypot(rim.x - p.x, rim.y - p.y), out = (rim.x - p.x) * this.att[p.team], three = kind === 'jump' && isThree(out, p.y - rim.y);
    const cover = Math.max(this.coverOn(p), p.bump ? PUSH.cover : 0);
    // a hand in its way: off it, and loose
    const blocker = this.blockerOf(p);
    if (blocker && Math.random() < (kind === 'layup' ? 0.3 : 0.24) + 0.3 * blocker.st.reb / 100 - 0.15 * p.st.reb / 100) {
      blocker.blk++;
      this.count('block');
      this.say('블록!', 1100, blocker.team);
      this.sfx.catch();
      const a = Math.atan2(p.y - blocker.y, p.x - blocker.x) + (Math.random() - 0.5) * 1.6;
      this.blocked(blocker, { vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6, vz: -0.6 }, p);
      return;
    }
    // where it is aimed: in, or short / long / wide (pickupball.js); whether it goes in is the flight's. A lay-up from
    // the side goes off the board
    const chance = shotChance({ kind, d, three, st: p.st, q, cover });
    const H = { x: rim.x, y: rim.y, z: F.rimZ, s: this.att[p.team], bx: this.att[p.team] * F.boardX };
    const from = { x: b.x, y: b.y, z: b.z }, T = kind === 'layup' ? layFlight(d) : flight(d);
    const bank = kind === 'layup' && Math.abs(p.y - rim.y) / (d || 1) > 0.42 && Math.random() < 0.8 && !!bankShot(from, H, { along: 0, across: 0 }, T);
    const air = kind === 'jump' && q > 0.85 && Math.random() < 0.3;
    const made = !air && Math.random() < makeOdds(chance, bank ? 'bank' : kind);
    const aim = air ? { along: -0.75 - 0.3 * Math.random(), across: (Math.random() - 0.5) * 0.4 } : aimOf(made, kind);
    const L = launch(from, H, aim, T, bank, made), v = L.v;
    p.tried++;
    if (this.shotLog) this.shotLog.push({ from, H, v, kind, bank: L.bank, made, aim, d, T: L.T, chance, three, air });
    Object.assign(b, { state: 'shot', holder: null, last: p, vx: v.vx, vy: v.vy, vz: v.vz, touched: false,
      shot: { by: p, three, air, tf: L.T, t: 0, pts: three ? 3 : 2, kind, bank: L.bank, H, buzzer: this.clock <= 0 } });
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

  // the shot in the air: off the ring and the board (pickupball.js) till it goes through the net or drops below the
  // ring: a rebound (the 24 seconds start again if it touched the ring or the board)
  flyShot(dt) {
    const b = this.ball, S = b.shot;
    S.t += dt;
    const hit = (k, sp) => { if (sp < 0.6 || this.tNow - (this.hitT || 0) < 0.07) return; this.hitT = this.tNow; if (k === 'rim') this.sfx.rim(); else this.sfx.board(); };
    const r = stepShot(b, dt, S.H, hit);
    const what = S.three ? 'three' : S.kind;
    if (r === 'in') {
      this.count(`${what}+`);
      b.z = Math.min(b.z, S.H.z - 0.05);
      Object.assign(b, { state: 'net', vx: b.vx * 0.1, vy: b.vy * 0.1, vz: -3.2, t: 0 });
      this.scored(S);
      return;
    }
    if ((b.vz < 0 && b.z < S.H.z - 0.35) || S.t > 4) {
      this.count(`${what}-`);
      if (b.touched) this.shotClock = SHOT_CLOCK;
      Object.assign(b, { state: 'loose', hold: S.air ? 0 : 0.05, shot: null, offRim: b.touched });
    }
  }

  scored(S) {
    const t = S.by.team;
    this.score[t] += S.pts;
    S.by.pts += S.pts; S.by.made++;
    if (S.kind !== 'dunk') this.sfx.swish();          // (the dunk's net is in its slam)
    this.say(S.kind === 'dunk' ? `${S.by.name}의 덩크!` : S.three ? `${S.by.name} 3점!` : `${S.by.name} 2점`, 1500, t);
    if (S.kind === 'dunk') this.shake = 0.35;
    const mate = this.teamsP[t].filter((q) => q !== S.by).sort((a, c) => d2(a, S.by) - d2(c, S.by))[0];
    if (mate && Math.random() < 0.6) this.call(mate, S.kind === 'dunk' ? '우와!' : '나이스!');
    this.cheer(S, mate);
    if (this.goal) {
      if (this.score[t] >= this.goal) { this.endGame(); return; }
      this.deadBall('score', this.half ? t : 1 - t);          // (one basket: the team that scores keeps it)
      return;
    }
    if (this.period > 2) { this.endGame(); return; }
    if (this.clock <= 0) { this.endPeriod(); return; }
    this.deadBall('score', 1 - t);
  }

  // the joy after a basket (hoopspose.js poseJoy, over whatever they do on the way back): the scorer pumps a fist,
  // both arms up after a three or a dunk; the nearest mate within 2 m comes in for a high five, the others clap now and
  // then. (A basket that ends the game: endGame's joy instead)
  cheer(S, mate) {
    const p = S.by;
    p.joy = { kind: S.kind === 'dunk' || S.three ? 'arms' : 'pump', t: 0, delay: S.kind === 'dunk' ? 0.25 : 0.05 };
    for (const q of this.teamsP[p.team]) {
      if (q === p) continue;
      if (q === mate && d2(p, q) < 2.0) { p.joy = { kind: 'five', t: 0, delay: 0.1, with: q }; q.joy = { kind: 'five', t: 0, delay: 0.1, with: p }; }
      else if (Math.random() < 0.45) q.joy = { kind: 'clap', t: 0, delay: 0.1 + 0.3 * Math.random() };
    }
  }
  // the end: the side that won jumps with its arms up (or pumps a fist), the other bends over, the hands on the knees
  joyEnd(won) {
    for (const p of this.players) {
      const r = Math.random();
      p.joy = p.team === won ? { kind: r < 0.6 ? 'leap' : r < 0.8 ? 'arms' : 'pump', t: 0, delay: 0.15 + 0.35 * Math.random() }
        : r < 0.7 ? { kind: 'knees', t: 0, delay: 0.3 + 0.5 * Math.random() } : null;
    }
  }
  // the joy's clock: it waits for the one to be free (landed, the ball let go), stops when they have the ball again
  stepJoy(p, dt) {
    const J = p.joy;
    if (!J) return;
    const has = this.ball.holder === p && this.ball.state === 'held';
    if (has && this.state !== 'over') { p.joy = null; p.z = 0; return; }
    if (p.state !== 'free') return;
    if (J.delay > 0) { J.delay -= dt; return; }
    J.t += dt;
    if (J.kind === 'leap') p.z = joyLeap(J.t).z;
    if (J.t >= JOY[J.kind]) { p.joy = null; p.z = 0; }
  }

  flyLoose(dt) {
    const b = this.ball, F = this.F;
    b.hold = Math.max(0, (b.hold || 0) - dt);
    if (b.stick && this.tNow > b.stick.until) b.stick = null;       // (one cut short by a whistle: not taken up again)
    if (b.stick) {
      // (on the blocker's hand: pushed on a little the way it will go, then let drop)
      const K = b.stick, l = Math.hypot(K.v.vx, K.v.vy, K.v.vz) || 1;
      K.t += dt;
      const u = clamp(K.t / BLOCK.stick, 0, 1), d = BLOCK.push * u * u;
      b.x = K.x + K.v.vx / l * d; b.y = K.y + K.v.vy / l * d; b.z = K.z + K.v.vz / l * d;
      if (u >= 1) { Object.assign(b, K.v); b.stick = null; }
      return;
    }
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
      c = Math.max(c, (1 - (d - 0.3 * (o.gap || 0)) / 2) * (0.55 + 0.45 * o.st.def / 100) * front * (o.z > 0.12 ? 1.4 : 1));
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
    // (the way to the ring shut by a defender: no dunk; the others then shoot from where they are, the one you play
    // may still go up into him)
    const lane = this.clearWay(p, rim, p.team, PUSH.lane);
    if (p.st.dunk && d < 3.2 && d > 0.5 && ((sp > 1.5 && toward > 0.4) || d < 1.6) && this.coverOn(p) < 0.6 && lane) kind = 'dunk';
    else if (d < 3.3 && d > 0.5 && ((sp > 1.5 && toward > 0.4) || d < 1.7) && (lane || this.mine(p))) kind = 'layup';
    // how far from the top of the jump a release may be (s, for q = 1): wider for a good shooter of this kind of
    // shot, narrower with a hand in the face (the gauge's green and yellow)
    const skill = (isThree((rim.x - p.x) * this.att[p.team], p.y - rim.y) ? p.st.tre : p.st.sht) / 100;
    const win = 0.16 * (0.75 + 0.5 * skill) * (1 - 0.45 * this.coverOn(p)) * (this.o.mobile ? GAUGE.phone : 1);
    Object.assign(p, { t: 0, tr: null, rel: null, gone: false, bump: false, q: 0.5, win, dirT: Math.atan2(ry, rx), state: kind === 'jump' ? 'shoot' : kind });
    if (kind === 'jump') {
      // (the others play, and yours when the game plays itself: let go about the top of the jump, off by their level.
      // Mostly early, on the way up; late only a little: a ball let go on the way down, by the landing, looks wrong)
      if (!this.mine(p)) { const q = clamp(L.err * (0.4 + 0.8 * Math.random()), 0, 1); p.q = q; p.tr = clamp(p.top + (Math.random() < 0.75 ? -1 : 0.35) * q * win, 0.42, SHOT.LATE - 0.05); }
    } else {
      // (the dunk: up in front of the ring, high enough for the ball in the hand to come over the front of it; the
      // models' arms are short, so the leap is bigger than a real one)
      const stop = kind === 'dunk' ? DUNK.stop : LAY.stop, to = { x: rim.x - rx / d * stop, y: rim.y - ry / d * stop }, run = Math.max(0, d - stop);
      p.lay = { from: { x: p.x, y: p.y }, to, tg: clamp(run / (p.speed * 1.05), 0.14, 0.5), TJ: kind === 'dunk' ? LAY.dunkTJ : LAY.TJ,
        H: kind === 'dunk' ? dunkH(p.reachW) : layH(p.st.reb), ux: rx / d, uy: ry / d, dunk: kind === 'dunk', hang: DUNK.hang };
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
    Object.assign(p, { state: 'jump', t: 0, jT: T, bw: 0, swat: null });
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
    this.stolen(p, h);
  }
  // the ball off h, by p: into p's hands, or loose. why: 'push' (h dribbled into p too long), 'bump' (h went up into p)
  stolen(p, h, why = null) {
    const b = this.ball, dx = h.x - p.x, dy = h.y - p.y;
    p.stl++;
    this.count('steal');
    this.say('스틸!', 1100, p.team);
    this.sfx.catch();
    if (why && this.mine(h)) this.hint(why === 'push' ? '수비를 밀고 들어가다 공을 뺏겼어요' : '수비와 부딪혀 공을 놓쳤어요', 2200);
    if (h.state === 'shoot' || h.state === 'layup' || h.state === 'dunk' || h.state === 'pass') { h.state = 'free'; h.z = 0; h.vx = h.vy = 0; }
    h.stun = 0.35;
    h.push = 0;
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
      // (no ring to hang from: down at once)
      p.lay.hang = 0; p.lay.TJ = dunkTimes(p.lay).t4;
      blocker.blk++;
      this.say('블록!', 1100, blocker.team);
      this.blocked(blocker, { vx: -this.att[p.team] * 2.5, vy: (Math.random() - 0.5) * 3.5, vz: -0.5 });
      return;
    }
    const S = { by: p, made: Math.random() < shotChance({ kind: 'dunk', st: p.st, cover: Math.max(this.coverOn(p), p.bump ? PUSH.cover : 0) }), three: false, pts: 2, kind: 'dunk' };
    this.count(`dunk${S.made ? '+' : '-'}`);
    // the ball stays in the hand for the swing (hoopspose.js poseDunk: over the front of the ring and down into it; a
    // miss: onto the back of it), nobody's to take meanwhile; animate() puts it where the hand is
    p.lay.miss = !S.made;
    Object.assign(b, { state: 'slam', holder: null, last: p, vx: 0, vy: 0, vz: 0, slam: { S, t: 0, T: DUNK.slam } });
  }
  // the dunk's swing over: the ball leaves the hand inside the ring and drops through the net, or comes off the back
  // of the ring
  flySlam(dt) {
    const b = this.ball, M = b.slam, S = M.S, p = S.by, F = this.F, rim = this.rimOf(p.team);
    M.t = p.state === 'dunk' && p.gone ? p.t - p.relT : M.T;
    if (M.t < M.T) return;
    b.slam = null;
    this.sfx.slam(S.made);
    const u = p.lay;
    if (S.made) {
      // (from where the hand let it go: before the ring's centre, going on, hoopspose.js DUNK.short)
      Object.assign(b, { state: 'net', x: rim.x - u.ux * DUNK.short, y: rim.y - u.uy * DUNK.short, z: F.rimZ - DUNK.sink,
        vx: u.ux * DUNK.drift, vy: u.uy * DUNK.drift, vz: -5.5, t: 0, hard: true });          // (slammed down: hard on the ground)
      this.scored(S);
    } else {
      Object.assign(b, { state: 'loose', x: rim.x + u.ux * 0.15, y: rim.y + u.uy * 0.15, z: F.rimZ + 0.115,
        vx: -u.ux * 3, vy: -u.uy * 3 + (Math.random() - 0.5) * 3, vz: 4, hold: 0.2, offRim: true });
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
    this.stepJoy(p, dt);
    switch (p.state) {
      case 'hold':
        if (!has) free();
        else if (p.t > 0.2 && this.phase === 'live') free();
        break;
      case 'shoot': {
        const one = !p.woman, H = (one ? 1 : 0.55) * (0.2 + 0.24 * p.st.reb / 100), u = (p.t - SHOT.TOP) / (SHOT.TOP - 0.34);
        p.z = Math.abs(u) < 1 ? H * (1 - u * u) : 0;
        if (!has && !p.gone) { free(); break; }                       // (taken off them)
        if (p.tr === null && p.t >= SHOT.LATE) { p.tr = p.t; p.q = 1; if (this.mine(p)) this.hint('너무 늦게 놓았어요'); }
        if (p.tr !== null && !p.gone && p.t >= p.tr + SHOT.FLICK) { p.gone = true; this.shoot(p, 'jump', p.q); }
        if (p.t >= Math.max(0.95, (p.tr ?? 9) + 0.4)) { p.freeW = 1; free(0.1); }
        break;
      }
      case 'fake':
        if (!has) { free(); break; }
        if (p.t >= 0.42) free(0.15);
        break;
      case 'pass':
        if (!p.gone && !has) { free(); break; }
        if (!p.gone && p.t >= PASS.PUSH) { p.gone = true; this.releasePass(p); }
        if (p.t >= 0.5) { p.freeW = 1; free(); }
        break;
      case 'layup':
      case 'dunk': {
        const Y = p.lay, dunk = p.state === 'dunk', u = (p.t - Y.tg) / Y.TJ;
        const k = clamp(p.t / (Y.tg + (dunk ? DUNK.rel + 0.1 : Y.TJ * 0.55)), 0, 1), e = 1 - (1 - k) * (1 - k);
        // (hanging from the ring after a dunk: the body swings on under it)
        const sw = dunk ? DUNK.swing * dunkSwing(Y, p.t - Y.tg) : 0;
        const nx = lerp(Y.from.x, Y.to.x, e) + Y.ux * sw, ny = lerp(Y.from.y, Y.to.y, e) + Y.uy * sw;
        p.vx = (nx - p.x) / Math.max(dt, 1e-3); p.vy = (ny - p.y) / Math.max(dt, 1e-3);
        p.x = nx; p.y = ny;
        p.z = layZ(Y, u, p.state === 'dunk');
        if (!has && !p.gone) { p.vx = p.vy = 0; free(); break; }
        if (!p.gone && p.state === 'layup' && u >= 0.4) { p.gone = true; p.relT = p.t; this.shoot(p, 'layup', p.q); }
        if (!p.gone && dunk && p.t - Y.tg >= DUNK.rel) {
        p.gone = true; p.relT = p.t; this.dunk(p);
        if (this.rimShake) this.rimSet(this.rimShake.sg, 0);
        this.rimShake = { Y, sg: this.att[p.team], t0: this.tNow - (p.t - Y.tg) };
      }
        if (u >= 1) { if (dunk) this.sfx.land(); p.vx = p.vy = 0; free(0.15); }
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
      p.rel = p.t;
      // let go before the feet leave the floor: a rushed shot at the top of the jump (the gauge not looked at: the
      // yellow's end); later: as it was timed
      if (p.t < 0.34) { p.tr = p.top; p.q = GAUGE.rushed; this.hint('게이지를 보고 초록에서 떼 보세요'); }
      else {
        p.tr = p.t;
        p.q = Math.min(1, Math.abs(p.t - p.top) / p.win);
        if (p.q < GAUGE.green) this.hint('딱 맞게 놓았어요');
        else if (p.q > GAUGE.yellow) this.hint(p.t < p.top ? '조금 빨리 놓았어요' : '조금 늦게 놓았어요');
      }
    }
    if (p.stun > 0 || (p.state !== 'free' && p.state !== 'hold')) return;
    if (has) {
      if (I.shootDown) this.startShot(p);
      else if (I.pass) this.pass(p, this.passTarget(p), false, I.lob ? 'lob' : null);
      else if (I.steal) this.startMove(p);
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
    if (b.state === 'pass' && b.to === p) {
      if (b.aim) { W.x = b.aim.x; W.y = b.aim.y; W.k = 1.1; } else { W.x = p.x; W.y = p.y; W.k = 0; }
      W.face = b;
      return;
    }
    if (this.screening(p, dt)) return;
    ai.wt -= dt;
    if (ai.wt <= 0) {
      ai.wt = 2.2 + 3 * Math.random();
      const settled = !b.holder || (b.holder.x * s > 1.5 || this.half);
      ai.cut = settled && !this.mustClear && Math.random() < 0.34 ? 1.3 : 0;
      if (ai.cut && b.holder && b.holder.team === p.team && Math.random() < 0.35) this.call(p, '여기!', 1000, true);
      ai.wx = (Math.random() - 0.5) * 2.6; ai.wy = (Math.random() - 0.5) * 2.6;
      // or a screen for the one with the ball (a forward or a centre more often), one at a time
      const h = b.state === 'held' ? b.holder : null;
      if (!ai.cut && settled && h && h.team === p.team && h !== p && !this.mustClear && d2(p, h) < 7.5
        && !this.teamsP[p.team].some((o) => o.ai.screen) && Math.random() < 0.16 + 0.06 * p.rank) {
        const g = this.teamsP[1 - p.team].find((o) => o.mark === h);
        if (g) { ai.screen = { until: this.tNow + 2.8, side: h.y > 0 ? -1 : 1, set: false }; this.call(p, '스크린!', 1000, true); }
      }
    }
    ai.cut = Math.max(0, ai.cut - dt);
    const sp = this.spotOf(p);
    if (ai.cut > 0) { W.x = s * (F.rimX - 1.6); W.y = Math.sign(sp.y || ai.wy) * 1.2; }
    else { W.x = clamp(sp.x + ai.wx, -F.half + 0.6, F.half - 0.6); W.y = clamp(sp.y + ai.wy, -F.wide + 0.6, F.wide - 0.6); }
    W.face = b;
  }
  // a screen: beside the one guarding the ball, on the side he will be taken past; stood there a moment, then a roll
  // to the basket. True while it holds p
  screening(p, dt) {
    const b = this.ball, ai = p.ai, S = ai.screen, W = p.want;
    if (!S) return false;
    const h = b.state === 'held' ? b.holder : null, g = h && this.teamsP[1 - p.team].find((o) => o.mark === h);
    if (!h || h.team !== p.team || h === p || !g || this.tNow > S.until) { ai.screen = null; ai.cut = 1.3; ai.wt = 1.6; return false; }
    const dx = h.x - g.x, dy = h.y - g.y, l = Math.hypot(dx, dy) || 1;
    W.x = g.x - dy / l * S.side * 0.62; W.y = g.y + dx / l * S.side * 0.62;
    W.face = h;
    if (!S.set && Math.hypot(W.x - p.x, W.y - p.y) < 0.4) { S.set = true; S.until = Math.min(S.until, this.tNow + 1.6); }
    if (S.set) { W.x = p.x; W.y = p.y; W.k = 0; }
    void dt;
    return true;
  }
  // the one with the ball beats the one in front: standing, a shot faked (those near may go up for it); running, a
  // crossover (the ball to the other hand, a step the other way: the one guarding may be left behind)
  startMove(p) {
    if (p.cool > 0 || p.stun > 0 || (p.state !== 'free' && p.state !== 'hold')) return;
    const sp = Math.hypot(p.vx, p.vy), mine = this.mine(p);
    if (sp < 2.2) {
      Object.assign(p, { state: 'fake', t: 0, gone: false, dirT: Math.atan2(this.rimOf(p.team).y - p.y, this.rimOf(p.team).x - p.x) });
      this.count('fake');
      for (const o of this.teamsP[1 - p.team]) {
        if (this.mine(o) || o.state !== 'free' || o.stun > 0 || d2(o, p) > 2.4) continue;
        if (Math.random() < (0.75 - 0.45 * o.st.def / 100) * (0.6 + 0.5 * this.level.contest)) { o.ai.jumpAt = this.tNow + 0.1 + 0.1 * Math.random(); o.ai.bit = true; }
      }
      return;
    }
    const c = Math.cos(p.dir), s = Math.sin(p.dir), n = this.nearestOpp(p);
    let side = 0;
    if (mine) { const lat = -this.in.x * s + this.in.y * c; if (Math.abs(lat) > 0.2) side = Math.sign(lat); }
    if (!side) side = n.o && (-(n.o.x - p.x) * s + (n.o.y - p.y) * c) > 0 ? -1 : 1;
    p.cross = { t: 0, T: 0.38, side, c, s };
    p.cool = 0.75;
    this.sfx.scuff();
    this.count('cross');
    const o = n.o;
    if (o && n.d < 2.0 && o.stun <= 0 && o.z < 0.05 && ((o.x - p.x) * c + (o.y - p.y) * s) / (n.d || 1) > 0.1) {
      const k = (0.3 + 0.45 * p.st.spd / 100 + 0.15 * p.st.pas / 100 - 0.4 * o.st.def / 100) * (this.mine(o) ? 0.6 : 1);
      if (Math.random() < k) { o.stun = 0.55; this.count('cross+'); this.call(o, '앗!'); this.sfx.scuff(0.8); if (mine) this.hint('따돌렸어요!'); }
    }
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
      if (cover > 0.5 && !ai.faked && this.shotClock > 5 && d < 8 && Math.random() < 0.25) { ai.faked = true; this.startMove(p); return; }
      // (a three: only those who can, unless the clock is nearly out)
      const hurry = this.shotClock < 6, can = !three || p.st.tre >= 62 || hurry;
      if (can && ai.front > 0.6 && d < 8.4 && ev > (three ? 1.08 : 0.74) + 0.2 * Math.random() - 0.035 * ai.front - (hurry ? 0.25 : 0)) { this.startShot(p); return; }
      let best = null, bs = Math.min(3, open) * 0.5 + Math.max(0, 8 - d) * 0.22 + 0.45;
      for (const q of this.teamsP[p.team]) {
        if (q === p || !this.clearWay(p, q, p.team, 0.7)) continue;
        const dq = d2(q, rim), sc = Math.min(3, this.nearestOpp(q).d) * 0.5 + Math.max(0, 8 - dq) * 0.22 + Math.random() * 0.5;
        if (sc > bs) { bs = sc; best = q; }
      }
      if (best) { this.pass(p, best, false, best.ai.cut > 0 && d2(best, rim) < 3.5 && Math.random() < 0.5 ? 'lob' : null); return; }
      // (a defender up close: now and then a move on him)
      const n = this.nearestOpp(p);
      if (n.d < 1.6 && p.cool <= 0 && Math.random() < 0.3) { this.startMove(p); if (p.state !== 'free') return; }
      // to the basket if the way is clear; else, as often as not, in to where a shot is short
      ai.faked = false;
      ai.plan = lane && d > 3 && Math.random() < 0.75 ? 'drive' : d > 4.6 && Math.random() < 0.45 ? 'pull' : Math.random() < 0.5 ? 'spot' : 'side';
      ai.side = Math.random() < 0.5 ? -1 : 1;
    }
    // a screen set beside the one guarding him: off it, to the basket
    const scr = this.teamsP[p.team].find((o) => o.ai.screen?.set && d2(o, p) < 2.2);
    if (scr && ai.plan !== 'drive') { ai.plan = 'drive'; ai.t = Math.max(ai.t, 0.8); }
    // (into a defender who stands his ground: off him, to a side, before he has the ball)
    if ((p.push || 0) > 0.12 && !(ai.back > 0)) { ai.back = 0.5; ai.side = Math.random() < 0.5 ? -1 : 1; if (ai.plan === 'drive') ai.plan = 'side'; }
    if (ai.back > 0) {
      ai.back -= dt;
      const n = this.nearestOpp(p), ex = p.x - n.o.x, ey = p.y - n.o.y, el = Math.hypot(ex, ey) || 1;
      W.x = p.x + ex / el * 1.2 - ey / el * ai.side * 1.2; W.y = p.y + ey / el * 1.2 + ex / el * ai.side * 1.2;
      return;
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
    // (the one on the ball: a step off him, but no nearer the ring than PUSH.hold: there he stands his ground, up
    // against the one who comes on)
    const gap = Math.min(on ? clamp(l - PUSH.hold, 0.5, 1.0) : clamp(1.2 + 0.2 * d2(tgt, b), 1.2, 3.4), l * 0.8);
    let x = tgt.x + dx / l * gap, y = tgt.y + dy / l * gap;
    if (!on) { x += (b.x - x) * 0.12; y += (b.y - y) * 0.12; }
    if (!this.half && x * s < 0.8) x = s * 0.8;            // (nobody presses in the other half)
    W.x = x; W.y = y; W.face = h || tgt;
    if (p.state !== 'free' || p.stun > 0) return;
    if (h && b.state === 'held' && h.state === 'free' && p.cool <= 0 && d2(p, h) < 1.2 && Math.random() < L.steal * (0.5 + 0.7 * p.st.def / 100) * dt) this.startSteal(p);
    if (ai.jumpAt !== null && this.tNow >= ai.jumpAt) { ai.jumpAt = null; this.startJump(p); if (ai.bit) { ai.bit = false; this.count('fake+'); } }
  }
  thinkDead(p) {
    const D = this.dead, W = p.want, F = this.F;
    W.face = this.ball;
    if (!D) { W.x = p.x; W.y = p.y; W.k = 0; return; }
    if (p === D.taker) { W.x = D.spot.x; W.y = D.spot.y; W.k = 1.15; W.out = true; W.face = D.recv || this.rimOf(p.team); return; }
    if (p === D.recv) { W.x = D.recvAt.x; W.y = D.recvAt.y; W.face = D.taker; return; }
    if (p === D.check) { const c = this.checkAt(D); W.x = c.x; W.y = c.y; W.face = D.taker; return; }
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
    const held = p.stun > 0 || p.state === 'shoot' || p.state === 'jump' || p.state === 'steal' || p.state === 'fake' || (p.state === 'pass' && p.t < PASS.PUSH);
    if (p.state === 'layup' || p.state === 'dunk') { this.face(p, dt, user); return; }       // (step() moves them)
    if (!held) {
      if (user) { dx = this.in.x; dy = this.in.y; }
      else {
        const W = p.want, ex = W.x - p.x, ey = W.y - p.y, d = Math.hypot(ex, ey);
        if (d > 0.12) { const k = Math.min(1, d / 1.1) * (W.k ?? 1); dx = ex / d * k; dy = ey / d * k; }
      }
    }
    // (caught on a screen: a moment going round it)
    p.hung = Math.max(0, (p.hung || 0) - dt);
    const max = p.speed * (has ? 0.9 : 1) * (p.state === 'hold' ? 0.3 : 1) * (p.hung > 0 ? 0.3 : 1);
    let acc = (p.z > 0.02 ? 3 : 24) * dt, ox = 0, oy = 0;
    // the crossover: a step to the side as the ball changes hands
    if (p.cross) {
      const C = p.cross;
      C.t += dt;
      if (C.t >= C.T || !has) p.cross = null;
      else { const w = 3.4 * (1 - C.t / C.T); ox = -C.s * C.side * w; oy = C.c * C.side * w; acc *= 1.8; }
    }
    // (a hard stop or cut: the sneakers on the asphalt)
    const was = Math.hypot(p.vx, p.vy);
    p.vx += clamp(dx * max + ox - p.vx, -acc, acc);
    p.vy += clamp(dy * max + oy - p.vy, -acc, acc);
    if (was > 3.5 && p.z < 0.02 && dt > 0) { const turn = (p.vx * (p.pvx ?? p.vx) + p.vy * (p.pvy ?? p.vy)) / (was * Math.hypot(p.vx, p.vy) || 1); if (turn < 0.7 && this.tNow - (p.scuffT || 0) > 0.5) { p.scuffT = this.tNow; this.sfx.scuff(0.6); } }
    p.pvx = p.vx; p.pvy = p.vy;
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
  // nobody inside another, on the floor or in the air (a jump at a shot, a lay-up into a defender). The one going up
  // for a lay-up gives half the way (its run moved over with it), the one for a dunk none; the one dribbling into a
  // defender who stands before him hardly moves him and, kept up, has the ball taken off him (PUSH)
  apart(dt = 0) {
    const P = this.players, b = this.ball;
    const h = this.phase === 'live' && b.state === 'held' && b.holder?.state === 'free' && b.holder.z < 0.05 ? b.holder : null;
    // (one who holds it, not dribbling yet: off him too)
    const hh = !h && this.phase === 'live' && b.state === 'held' && b.holder?.state === 'hold' ? b.holder : null;
    // (where the one with the ball means to go)
    let ix = 0, iy = 0, presser = null;
    if (h) {
      if (this.mine(h)) { ix = this.in.x; iy = this.in.y; }
      else { ix = h.want.x - h.x; iy = h.want.y - h.y; const l = Math.hypot(ix, iy); if (l > 0.12) { ix /= l; iy /= l; } else ix = iy = 0; }
    }
    for (const p of P) { p.gap = 0; if (p.am && (p.state !== 'jump' || this.tNow - p.amT > 0.1)) p.am = 0; }
    const run = (p) => p.state === 'layup' || p.state === 'dunk';
    const shift = (p, x, y) => { p.x += x; p.y += y; if (run(p)) { const Y = p.lay; Y.from.x += x; Y.from.y += y; Y.to.x += x; Y.to.y += y; } };
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], c = P[j];
      const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
      if (d < 1e-4) continue;
      const air = a.z > 0.3 || c.z > 0.3;
      let min = BODY, back = null;
      // (not while he drives: going into the defender, or at a run, they meet body to body as before)
      const hf = h || hh;
      if (hf && dt > 0 && !air && (a === hf || c === hf) && a.team !== c.team && (a === hf ? c : a).state === 'free'
        && Math.hypot(hf.vx, hf.vy) < FACE_SLOW && (ix * dx + iy * dy) * (a === hf ? 1 : -1) / d <= PUSH.into) {
        const fa = Math.max(0, (Math.cos(a.dir) * dx + Math.sin(a.dir) * dy) / d), fc = Math.max(0, -(Math.cos(c.dir) * dx + Math.sin(c.dir) * dy) / d);
        min = Math.max(BODY, Math.min(BODY + FACE * (fa + fc), d + FACE_V * dt));
        // (how far he is held off the one with the ball: coverOn counts him 0.3 of that nearer, which keeps the
        //  shots' odds where they were: 12 simulated games each way)
        if (d < min) { back = a === hf ? c : a; back.gap = min - BODY; }
      } else if (dt > 0 && a.team !== c.team && ((run(a) && c.state === 'jump' && c.z > 0.05) || (run(c) && a.state === 'jump' && a.z > 0.05))) {
        const j = run(a) ? c : a;
        j.am = j.am ? Math.min(BODY_AIR, j.am + FACE_V * dt) : clamp(d, BODY, BODY_AIR);
        j.amT = this.tNow;
        min = j.am;
      }
      if (d >= min) continue;
      // (into a screen set by the other team: held up by it)
      if (!air) for (const [x, y] of [[a, c], [c, a]]) if (x.ai.screen?.set && y.team !== x.team && y.team !== this.off && !(y.hung > 0)) { y.hung = 0.6; this.count('screen'); }
      if (run(a) && run(c)) continue;
      let wa = 0.5;                                       // (how much of the way a gives; c the rest)
      // (held off the one who stands with the ball: the defender alone steps back, so the ball is no further from
      //  the basket for it)
      if (back) wa = back === a ? 1 : 0;
      else if (run(a)) wa = a.state === 'dunk' ? 0 : 0.5;
      else if (run(c)) wa = c.state === 'dunk' ? 1 : 0.5;
      else if (h && (a === h || c === h) && !air) {
        const o = a === h ? c : a, sg = a === h ? 1 : -1;
        if (o.team !== h.team && !(o.stun > 0) && o.state === 'free' && (ix * dx + iy * dy) * sg / d > PUSH.into) { presser = o; wa = a === h ? PUSH.share : 1 - PUSH.share; }
      }
      const k = (min - d) / d;
      shift(a, -dx * k * wa, -dy * k * wa);
      shift(c, dx * k * (1 - wa), dy * k * (1 - wa));
      // up for a lay-up or a dunk into a defender who stands on the floor before him: the shot spoilt, the ball
      // knocked loose now and then
      for (const [r, o, sg] of [[a, c, 1], [c, a, -1]]) {
        if (!run(r) || r.gone || r.bump || o.team === r.team || o.z > 0.05 || o.stun > 0 || o.state !== 'free') continue;
        if ((r.lay.ux * dx + r.lay.uy * dy) * sg / d < 0.3) continue;
        r.bump = true;
        this.count('bump');
        if (b.holder === r && b.state === 'held' && Math.random() < PUSH.knock * (0.5 + o.st.def / 100)) this.stolen(o, r, 'bump');
        else if (this.mine(r)) this.hint('수비와 부딪혀 슛이 흔들렸어요');
      }
    }
    for (const p of P) if (p !== h || !presser) p.push = Math.max(0, (p.push || 0) - 1.5 * dt);
    if (h && presser && dt > 0) {
      h.push = (h.push || 0) + dt;
      const lim = (presser.team === 1 ? this.level.push : PUSH.time) * (1.25 - 0.5 * presser.st.def / 100);
      if (h.push >= lim) { this.count('strip'); this.stolen(presser, h, 'push'); }
      else if (this.mine(h) && h.push > 0.3 * lim) this.hint('수비에 막혔어요. 계속 밀면 공을 뺏겨요');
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
      this.apart(dt);
      if (b.state === 'pass') this.flyPass(dt);
      else if (b.state === 'shot') this.flyShot(dt);
      else if (b.state === 'slam') this.flySlam(dt);
      else if (b.state === 'loose') this.flyLoose(dt);
      else if (b.state === 'net' || b.state === 'dead') {
        b.vz -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.z < R) { b.z = R; if (b.vz < -1.5) this.sfx.bounce(b.hard ? 0.95 : 0.5); b.hard = false; b.vz = b.vz < -1.5 ? -b.vz * 0.5 : 0; b.vx *= 0.7; b.vy *= 0.7; }
      }
    }
    for (const p of this.players) this.animate(p, dt);
    this.draw(dt);
    const I = this.in;
    I.shootDown = I.shootUp = I.pass = I.lob = I.steal = false;
  }

  // the clocks, the whistle
  rules(dt) {
    const b = this.ball;
    if (this.phase === 'ready') {
      this.readyT -= dt;
      const n = Math.ceil(this.readyT);
      if (n < this.readyN && n > 0) { this.readyN = n; this.sfx.beep(); }
      if (this.readyT <= 0) {
        this.phase = 'live'; this.sfx.whistle(); this.say('시작!', 700);
        if (this.goal && this.half) this.deadBall('start', this.off);         // (the street's way: a check first)
      }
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
    if (this.period <= 2 && !this.goal) {
      const was = this.clock;
      this.clock = Math.max(0, this.clock - dt);
      if (this.clock <= 5 && Math.ceil(was) !== Math.ceil(this.clock) && this.clock > 0) this.sfx.beep();
      if (this.clock <= 0 && b.state !== 'shot' && b.state !== 'slam') { this.endPeriod(); return; }
    }
    if ((b.state === 'held' || b.state === 'pass') && !this.goal) {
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
    this.joyEnd(a > c ? 0 : 1);
    let list = [];
    try { list = JSON.parse(safeGet(RECORDS) || '[]'); } catch { /* none */ }
    if (!Array.isArray(list)) list = [];
    list.push({ at: Date.now(), mode: cfg.mode, n: cfg.n, mins: cfg.mins, goal: this.goal, level: cfg.level, hero: cfg.hero, us: a, them: c });
    safeSet(RECORDS, JSON.stringify(list.slice(-200)));
    this.overT = setTimeout(() => { if (this.state === 'over') this.openResults(tally(list)); }, 2900);     // (after the joy)
  }

  // ---------------------------------------------------------------- poses
  axes(p) { return axesOf(p); }
  at(X, f, r, up) { return at(X, f, r, up); }
  animate(p, dt) {
    const a = p.a, b = this.ball, A = a.actions, form = p.form, has = b.holder === p && b.state === 'held';
    const sp = Math.hypot(p.vx, p.vy), c = Math.cos(p.dir), s = Math.sin(p.dir), fwd = p.vx * c + p.vy * s, lat = -p.vx * s + p.vy * c;
    const def = p.team !== this.off && this.phase === 'live' && (b.state === 'held' || b.state === 'pass');
    // (a defender's clip goes by his speed over the last tenth of a second or so: one leant on by the dribbler moves
    // in jerks, a frame at a time over the stance's limit, and he bobbed up into a walk and down again)
    const kS = 1 - Math.exp(-dt / 0.14);
    p.sv = p.sv ? [lerp(p.sv[0], p.vx, kS), lerp(p.sv[1], p.vy, kS)] : [p.vx, p.vy];
    // the dribbler with a defender right before him shields the ball (PROTECT): how much (`bk`), and how fast he
    // really goes (`av`: leant on a defender, the speed he means to go at ran his legs on the spot)
    const pr = has && p.state === 'free' && p.z < 0.05 ? this.pressOn(p) : 0;
    p.bk = p.bk == null ? pr : lerp(p.bk, pr, 1 - Math.exp(-dt / 0.15));
    if (dt > 0) {
      const av = p.lx == null ? sp : Math.min(8, Math.hypot(p.x - p.lx, p.y - p.ly) / dt);
      p.av = p.av == null ? av : lerp(p.av, av, 1 - Math.exp(-dt / 0.2));
      p.lx = p.x; p.ly = p.y;
    }
    const spd = lerp(sp, Math.min(sp, p.av ?? sp), p.bk);
    p.spd = spd;
    p.prot = p.bk * (1 - clamp(((p.av ?? 0) - PROTECT.still) / PROTECT.fade, 0, 1));
    // the clip
    let lift = 0;
    const loop = (name, rate = 1, fade = 0.18) => { a.gait = null; const act = play(a, name, { fade }); if (act) act.timeScale = rate; return act; };
    const M = p.meta || {}, J = p.joy && !(J0(p.joy)) && p.state === 'free' ? p.joy : null;
    if (J?.kind === 'leap' && A['b-jump'] && M['b-jump']) {
      // the leaps of the win: the jump's clip over each of them
      const act = loop('b-jump', 0, 0.08), c = jumpClipAt(M['b-jump'], joyLeap(J.t).k, LEAP.jT, a.tall, LEAP.tc);
      act.time = c.time; lift = c.lift;
    } else if (p.state === 'jump' && A['b-jump'] && M['b-jump']) {
      // the jump's clip, its take-off, top and landing laid on this jump's; the clip rises by itself
      const act = loop('b-jump', 0, 0.08), c = jumpClipAt(M['b-jump'], p.t, p.jT, a.tall);
      act.time = c.time; lift = c.lift;
    } else if (p.state === 'shoot' || p.state === 'jump' || p.state === 'steal' || p.state === 'hold' || p.state === 'fake' || (p.state === 'pass' && sp < 0.6)) locomotion(a, 0);
    else if ((p.state === 'layup' || p.state === 'dunk') && A['b-layup'] && M['b-layup']) {
      // the lay-up's clip: its last strides up to the take-off, then its jump over this one's time in the air
      const act = loop('b-layup', 0, 0.12), c = layClipAt(M['b-layup'], p.lay, p.t, a.tall);
      act.time = c.time; lift = c.lift;
    } else if (p.state === 'layup' || p.state === 'dunk') {
      const up = p.t > p.lay.tg;
      if (up && A['b-jump'] && M['b-jump']) { const m = M['b-jump'], act = loop('b-jump', 0, 0.12); act.time = lerp(m.takeoff, m.apex, clamp((p.t - p.lay.tg) / (p.lay.TJ * 0.5), 0, 1)); lift = -(m.rise || 0) * a.tall * (1 - (1 - clamp((p.t - p.lay.tg) / (p.lay.TJ * 0.5), 0, 1)) ** 2); }
      else locomotion(a, Math.max(2.5, sp));
    } else if (has && A['b-dribble'] && M['b-dribble']) {
      if (spd < (a.gait2 === 'stand' ? 0.6 : 0.35) && A['b-stand']) {
        a.gait2 = 'stand';
        loop('b-stand', 1, 0.25);
      } else {
        const slow = M['b-dribble'].speed * a.tall, fast = (M['b-drive']?.speed || 0) * a.tall;
        if (fast && A['b-drive'] && spd > (a.gait2 === 'drive' ? 2.6 : 3.2)) { a.gait2 = 'drive'; loop('b-drive', clamp(spd / fast, 0.6, 1.5), 0.22); }
        else { a.gait2 = 'dribble'; loop('b-dribble', clamp(spd / slow, 0.7, 2.1), 0.22); }
      }
    } else if (def && sp < 3.3 && A['b-guard']) {
      // (down in the stance till he is going 0.9 m/s, once in it: not in and out of it about 0.4)
      const sf = p.sv[0] * c + p.sv[1] * s, sl = -p.sv[0] * s + p.sv[1] * c, ss = Math.hypot(sf, sl);
      // (the one with the ball near: he stays down in the crouch, the back up over the hips as one sits back before a
      //  dribbler (SIT). The crouch's head is 0.35 m before the feet, where the dribbler's shoulder comes)
      const bh = b.state === 'held' && b.holder && b.holder.team !== p.team && b.holder.z < 0.3 ? b.holder : null;
      const dh = bh ? Math.hypot(bh.x - p.x, bh.y - p.y) || 1 : 9;
      const sit = bh ? clamp((SIT.d - dh) / 0.35, 0, 1) * (SIT.lean + SIT.more * clamp((0.9 - dh) / 0.28, 0, 1)) : 0;
      p.up = p.up == null ? sit : lerp(p.up, sit, 1 - Math.exp(-dt / 0.15));
      const side = Math.abs(sl) > Math.abs(sf) * 0.8 && Math.abs(sl) > (p.gd === 'side' ? 0.3 : 0.5), name = sl > 0 ? 'b-slide-l' : 'b-slide';
      if (side && A[name] && M[name]) { p.gd = 'side'; loop(name, clamp(Math.abs(sl) / (M[name].speed * a.tall), 0.5, 1.8), 0.2); }
      else if (ss < (p.gd === 'low' ? 0.9 : 0.4)) { p.gd = 'low'; loop('b-guard', 1, 0.3); }
      else { p.gd = 'up'; locomotion(a, sf >= -0.3 ? Math.max(ss, 0.5) : -Math.max(ss, 0.5)); }
    } else { p.gd = null; p.up = 0; locomotion(a, sp > 0.35 ? (fwd >= -0.3 ? sp : -sp) : 0); }
    // A new dribble starts in the hands. Gather the last bounce into a shot or pass,
    // and let the arms settle into the next clip after a landing.
    const motion = has && p.state === 'free' ? 'dribble' : p.state;
    const receiving = b.state === 'pass' && b.to === p && b.T - b.t < 0.45;
    if (motion !== p.motion) {
      const dribble = motion === 'dribble', gather = p.motion === 'dribble' && has;
      const landed = p.motion === 'layup' || p.motion === 'dunk' || p.motion === 'jump';
      const take = motion === 'hold' && !form.grab;
      if (dribble) p.drib = 0;
      p.gather = null;
      if (p.motion && (dribble || gather || landed || take || motion === 'jump')) {
        // Arms up as the knees straighten for a block, down more slowly after landing.
        p.keep.easeArms(motion === 'jump' || take ? 0.1 : landed ? 0.22 : 0.16);
        // The last bounce can be well below the hand. Close that gap as the hands come together.
        if (has && form.hands.ok && (dribble || gather)) p.gather = this.world(b.x, b.y, b.z).sub(palmBall(form));
      }
      p.motion = motion;
    }
    this.world(p.x, p.y, Math.max(0, p.z + lift), a.holder.position);
    p.lift = lift;       // (the clip's own rise, < 0: the holder put down by it, the body up by it; the arms' targets up by it)
    a.holder.rotation.y = this.yawOf(p.dir - PROTECT.turn * p.prot);
    p.keep.restore();
    a.mixer.update(dt);
    a.holder.updateMatrixWorld(true);
    p.keep.capture();
    // the arms and the ball over it
    let ballW = null, posed = true;
    if (!form.ok) posed = false;
    else if (p.state === 'shoot') { form.pose('shot', { t: p.t, tr: p.tr }); ballW = form.ball; }
    else if (p.state === 'pass') { form.pose('pass', { t: p.t }); ballW = form.ball; }
    // (the fake: the shot's dip and rise up to where the feet would leave the floor, and back down)
    else if (p.state === 'fake') { form.pose('shot', { t: 0.33 * Math.sin(Math.PI * clamp(p.t / 0.42, 0, 1)), tr: null }); ballW = form.ball; }
    else if (p.state === 'hold' && has) { form.pose('hold', { t: p.t }); ballW = form.ball; }
    else if (p.state === 'layup' || p.state === 'dunk') ballW = this.poseLay(p);
    else if (p.state === 'jump') this.poseJump(p, dt);
    else if (p.state === 'steal') this.poseSteal(p);
    else if (has) ballW = this.poseDribble(p, p.gather ? 0 : dt, p.spd ?? sp);
    else if (receiving) {
      // (the hands up before the chest for it, turned to where it comes from: there by 0.15 s before it is)
      const e = this.passEnd(b);
      form.pose('catch', { at: this.world(b.x, b.y, b.z), to: this.world(e.x, e.y, e.z), w: ease(Math.min((0.45 - (b.T - b.t)) / 0.3, b.t / 0.12)) });
    }
    else if (J) {
      // (a high five: the hands meet between the two, over the taller head)
      const q = J.with;
      if (J.kind === 'five' && q) J.at = this.world((p.x + q.x) / 2, (p.y + q.y) / 2, Math.max(p.h, q.h) + 0.3);
      poseJoy(p, this.axes(p), J);
    }
    else if (p.freeW > 0 && form.last) form.pose('free', { w: ease(p.freeW) });
    else if (def && sp < 3.3 && !A['b-guard']) this.poseGuard(p);
    else if (def && sp < 3.3 && p.up > 0.01) { form.last = null; form.arms.release(); form.stance.apply({ lean: -p.up }); }
    else posed = false;
    if (!posed && p.posed && form.ok) { form.rest(); for (const i of [0, 1]) form.hands.curl(i, 0); }
    p.posed = posed;
    const weight = p.keep.blendArms(dt);
    if (p.gather && ballW && weight < 1) ballW.copy(palmBall(form)).addScaledVector(p.gather, 1 - weight);
    if (weight === 1) p.gather = null;
    // Leave the actual contact pose alone when catching or blocking the ball.
    if ((motion === 'free' && !receiving && !J) || (motion === 'jump' && !b.stick && !(p.bw > 0.1))) p.keep.limitSwing(dt);
    p.keep.mark();
    if ((has || (b.state === 'slam' && b.slam.S.by === p)) && ballW) { const q = this.court(ballW); b.x = q.x; b.y = q.y; b.z = Math.max(R, q.z); }
  }
  // how much the dribbler p is pressed (0..1): one of the other team on the floor before him, in by 1.25 m, whole
  // at 0.85 m
  pressOn(p) {
    const n = this.nearestOpp(p), o = n.o;
    if (!o || o.z > 0.3) return 0;
    return (((o.x - p.x) * Math.cos(p.dir) + (o.y - p.y) * Math.sin(p.dir)) / (n.d || 1)) > 0.3 ? clamp((1.25 - n.d) / 0.4, 0, 1) : 0;
  }
  // the dribble, the lay-up and the dunk, the jump, the steal, a defender's hands: hoopspose.js
  poseDribble(p, dt, sp) {
    const r = poseDribble(p, this.axes(p), this.F.o.y, dt, sp, p.prot || 0);
    if (r.bounced) this.sfx.bounce(0.55);
    return r.ball;
  }
  poseLay(p) {
    const rim = this.rimOf(p.team), Y = p.lay, b = this.ball;
    // (his lay-up blocked: how long ago, and the way the ball was sent (world))
    let hit = null;
    if (p.hit && p.hit.t0 >= this.tNow - p.t - 1e-3) {
      const v = p.hit.v, o = this.world(p.x, p.y, 0);
      hit = { k: this.tNow - p.hit.t0, dir: this.world(p.x + v.vx, p.y + v.vy, v.vz).sub(o).normalize(), side: p.hit.side || 0, ball: b.stick && b.stick.v === v ? this.world(b.x, b.y, b.z) : null };
    }
    return poseLay(p, this.axes(p), (back, z) => this.world(rim.x - Y.ux * back, rim.y - Y.uy * back, z), p.state === 'dunk', (b.holder === p && b.state === 'held') || (b.state === 'slam' && b.slam.S.by === p), hit);
  }
  poseJump(p, dt = 0) {
    const b = this.ball, K = b.state === 'loose' && b.stick?.by === p ? b.stick : null;
    // (up against a shot: a hand out at the ball in the shooter's hand; a block: on it while it sticks there)
    const s = b.state === 'held' ? b.holder : b.state === 'slam' ? b.slam.S.by : null;
    const at = K || (s && s.team !== p.team && (s.state === 'shoot' || s.state === 'layup' || s.state === 'dunk') && this.blockerOf(s) === p);
    p.bw = lerp(p.bw || 0, at ? 1 : 0, 1 - Math.exp(-dt / 0.05));
    // (a jump at a shot: one swing of the hand, hoopspose.js SWAT. It goes on through once the ball is off the hand,
    //  or once the shot is gone past it: not back up)
    // (up at one who has the ball, near: a block from the start, one hand. The right, unless he is well over on the left)
    const X = this.axes(p), h = b.state === 'held' && b.holder?.team !== p.team && d2(b.holder, p) < 2.5 ? b.holder : null;
    if ((at || h) && !p.swat) {
      const o = at ? b : h, side = this.world(o.x, o.y, 0).sub(this.world(p.x, p.y, 0)).dot(X.r) < -0.3 ? 0 : 1;
      p.swat = { side, hit: null };
    }
    const S = p.swat;
    if (S && !S.hit && (K || (!at && S.W0))) S.hit = { t0: this.tNow - (K ? K.t : BLOCK.stick) };
    if (S?.hit) S.hit.k = this.tNow - S.hit.t0;
    const block = p.bw > 0.02 && !(S?.hit && S.hit.k > BLOCK.stick) ? { ball: this.world(b.x, b.y, b.z), w: p.bw, on: K ? ease(K.t / (BLOCK.close * BLOCK.stick)) : 0 } : null;
    poseJump(p, X, !block && !S && b.state !== 'held' && Math.hypot(b.x - p.x, b.y - p.y) < 1.3 ? this.world(b.x, b.y, b.z) : null, block, S);
  }
  poseSteal(p) {
    const b = this.ball;
    poseSteal(p, this.axes(p), b.state === 'held' && b.holder && b.holder.team !== p.team && d2(b.holder, p) < 1.7 ? this.world(b.x, b.y, Math.max(0.6, b.z)) : null);
  }
  poseGuard(p) { poseGuard(p, this.axes(p)); }

  // ---------------------------------------------------------------- what is seen
  draw(dt) {
    const o = this.o, F = this.F, b = this.ball, c = o.camera;
    this.rimStep();
    // the ball and its shadow
    this.world(b.x, b.y, b.z, this.ballMesh.position);
    if (dt > 0) { const v = Math.hypot(b.vx || 0, b.vy || 0) + (b.state === 'held' ? 3 : 0); this.ballMesh.rotateX(v * dt / R * 0.35); }
    if (this.ballBlob) { this.world(b.x, b.y, 0.03, this.ballBlob.position); this.ballBlob.scale.setScalar(0.13 / (1 + b.z * 0.25)); }
    // the ring under the one you play
    const me = this.ctrl;
    this.world(me.x, me.y, 0.03, this.ring.position);
    this.ring.visible = this.state === 'play';
    this.ring.scale.setScalar(1 + 0.06 * Math.sin(this.tNow * 6));
    // (and a thin white one under whom a pass would go now)
    const tgt = this.state === 'play' && this.phase === 'live' && !this.auto && b.state === 'held' && b.holder === me && (me.state === 'free' || me.state === 'hold') ? this.passTarget(me) : null;
    this.passRing.visible = !!tgt;
    if (tgt) this.world(tgt.x, tgt.y, 0.03, this.passRing.position);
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
    // (or anywhere on the court: { pos: [x, y, z], look: [x, y, z], fov }, the trailer's cameras)
    if (this.view?.pos) {
      const V = this.view;
      pos = this.world(...V.pos); look = this.world(...V.look); fov = V.fov ?? 40;
    } else if (this.view) {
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
    this.drawCalls();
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
    // the shot's gauge over the name, while the jump shot is on: the needle runs with the press, stops where you let go
    const G = this.gauge, shooting = on && me.state === 'shoot' && !this.auto && this.phase === 'live';
    G.hidden = !shooting;
    if (shooting) {
      if (this.gaugeWin !== me.win || this.gaugeTop !== me.top) { this.gaugeWin = me.win; this.gaugeTop = me.top; this.gaugeZones(me.win, me.top); }
      G.style.transform = `translate(${((_v.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - _v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, calc(-100% - 30px))`;
      const t = me.rel ?? me.tr ?? me.t, let_go = me.tr !== null;
      this.needle.style.left = `${(clamp(t / SHOT.LATE, 0, 1) * 100).toFixed(1)}%`;
      G.className = let_go ? (me.q < GAUGE.green ? 'good' : me.q <= GAUGE.yellow ? 'ok' : 'bad') : '';
    }
    const ck = this.goal ? `${this.goal}점` : this.period > 2 ? '연장' : `${Math.floor(Math.ceil(this.clock) / 60)}:${String(Math.ceil(this.clock) % 60).padStart(2, '0')}`;
    const sc = !this.goal && (this.phase === 'live' || this.phase === 'dead') ? String(Math.max(0, Math.ceil(this.shotClock))) : '';
    const key = `${this.score[0]}|${this.score[1]}|${ck}|${this.period}|${sc}|${this.off}`;
    if (key !== this.hudKey) {
      this.hudKey = key;
      E.s0.textContent = this.score[0]; E.s1.textContent = this.score[1];
      E.clock.textContent = ck;
      E.period.textContent = this.goal ? '먼저 내면 승리' : this.period === 1 ? '전반' : this.period === 2 ? '후반' : '먼저 넣으면 승리';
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
      E.bSteal.textContent = mine ? '페이크' : '뺏기';
      E.how.innerHTML = mine ? '<kbd>스페이스</kbd> 슛(초록에서 떼기 · 골대로 달려들며 레이업) <kbd>K</kbd> 패스(길게: 높이 띄우기) <kbd>L</kbd> 페이크(서서) · 크로스오버(달리며)' : '<kbd>스페이스</kbd> 점프 <kbd>K</kbd> 선수 바꾸기 <kbd>L</kbd> 공 뺏기';
    }
  }
  // the gauge's colours for a release window win (s, q = 1): green q < GAUGE.green, yellow to GAUGE.yellow, red after
  // (top: this shooter's best moment)
  gaugeZones(win, top) {
    const pc = (t) => `${(clamp(t, 0, SHOT.LATE) / SHOT.LATE * 100).toFixed(1)}%`, Q = (q) => q * win;
    const gr = GAUGE.green, ye = GAUGE.yellow;
    const stops = [['rgba(255,255,255,.22)', 0, 0.34], ['rgba(255,255,255,.42)', 0.34, top - Q(ye)], ['#ffd23a', top - Q(ye), top - Q(gr)],
      ['#38c96a', top - Q(gr), top + Q(gr)], ['#ffd23a', top + Q(gr), top + Q(ye)], ['#d9534a', top + Q(ye), SHOT.LATE]];
    this.gauge.style.backgroundImage = `linear-gradient(90deg, ${stops.map(([c, a, b]) => `${c} ${pc(a)} ${pc(b)}`).join(', ')})`;
  }
  // a word from a player, over the head (스크린!, 여기!, 나이스!)
  // (the calls in play -- 여기!, 스크린! -- one at a time, not on top of each other)
  call(p, text, ms = 1000, minor = false) {
    if (!this.callsEl || this.state !== 'play') return;
    if (minor && this.tNow - (this.minorT ?? -9) < 1.2) return;
    if (minor) this.minorT = this.tNow;
    let c = this.calls.find((x) => x.p === p) || this.calls.find((x) => x.until < this.tNow);
    if (!c) { const el = document.createElement('span'); this.callsEl.appendChild(el); c = { el, p: null, until: 0 }; this.calls.push(c); }
    Object.assign(c, { p, until: this.tNow + ms / 1000 });
    c.el.textContent = text;
    c.el.className = TEAMS[p.team].css;
  }
  drawCalls() {
    const cam = this.o.camera;
    for (const c of this.calls) {
      const on = c.until > this.tNow && this.state === 'play';
      if (on) {
        _w.copy(c.p.a.holder.position); _w.y += c.p.h + 0.25;
        _w.project(cam);
        c.el.style.transform = `translate(${((_w.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - _w.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
      }
      if (c.el.hidden === on) c.el.hidden = !on;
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
  // (the pass goes as the key is let go: held a while, a lob over the defence)
  press(what, down) {
    const I = this.in;
    if (what === 'shoot') { if (down) { I.shootDown = true; this.held = true; } else { I.shootUp = true; this.held = false; } }
    else if (what === 'pass') { if (down) this.passDown = performance.now(); else if (this.passDown) { I.pass = true; I.lob = performance.now() - this.passDown >= 280; this.passDown = 0; } }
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
      if (which(e.code) === 'pass' && !KEY.pass.some((c) => this.keys.has(c))) this.press('pass', false);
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
      const off = () => { b.classList.remove('on'); if (what === 'shoot' && this.held) this.press('shoot', false); if (what === 'pass') this.press('pass', false); };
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
    this.callsEl = mk('pickupcalls', '');
    this.calls = [];
    // the jump shot's timing over the one you play: the press from the left, where to let go (the top of the jump) green
    this.gauge = mk('pickupgauge', '<i></i>');
    this.needle = this.gauge.firstElementChild;
    this.touchEl = mk('pickuptouch', '<div class="pad"><i hidden></i></div><button type="button" class="b-steal">뺏기</button><button type="button" class="b-pass">패스</button><button type="button" class="b-shoot">슛</button>');
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    const q = (s) => this.hud.querySelector(s);
    this.el = { s0: q('.s0'), s1: q('.s1'), clock: q('.clock'), period: q('.period'), shot: q('.shot'), msg: q('.msg'), hint: q('.hint'), how: q('.how'),
      t0: q('.team.blue'), t1: q('.team.white'), bShoot: this.touchEl.querySelector('.b-shoot'), bPass: this.touchEl.querySelector('.b-pass'), bSteal: this.touchEl.querySelector('.b-steal') };
    const seg = (cls, name) => `<div class="row"><span>${name}</span><div class="seg ${cls}"></div></div>`;
    this.pickEl = mk('pickuppick', `<div class="card" role="dialog" aria-label="농구 시합"><h2>농구 시합</h2>
      <p class="lead"></p>
      <div class="cols"><section class="who"><h3>내 선수</h3><div class="heroes"></div><div class="stat"></div></section>
      <section class="set">${seg('mode', '코트')}${seg('size', '인원')}${seg('goal', '규칙')}${seg('mins', '전반 · 후반')}${seg('level', '난이도')}
      <h3>팀 <button type="button" class="shuffle">다시 섞기</button></h3><p class="tip">두 선수를 차례로 누르면 자리를 바꿔요(쉬는 선수와도).</p>
      <div class="teams"></div><div class="bench"></div></section></div>
      <div class="btns"><button type="button" class="go">경기 시작</button><button type="button" class="cancel">닫기</button></div></div>`);
    this.resEl = mk('pickupresult', '<div class="card" role="dialog" aria-label="경기 결과"></div>');
    const P = this.pickEl;
    P.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (e.target === P) { this.closePicker(); return; }
      if (!b || b.disabled) return;
      if (b.dataset.who) this.pickSwap(b.dataset.who);
      else if (b.dataset.id) { this.hero = b.dataset.id; this.redraft(); }
      else if (b.dataset.mode) { this.prefs.mode = b.dataset.mode; if (!MODES[this.prefs.mode].sizes.includes(this.prefs.n)) this.prefs.n = MODES[this.prefs.mode].sizes.at(-1); this.redraft(); }
      else if (b.dataset.n) { this.prefs.n = +b.dataset.n; this.redraft(); }
      else if (b.dataset.mins) { this.prefs.mins = +b.dataset.mins; this.drawPicker(); }
      else if (b.dataset.goal !== undefined) { this.prefs.goal = +b.dataset.goal; this.drawPicker(); }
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
    // (the one you walk as, again when you walk as someone else since the last time: else the one picked here before)
    const walking = this.o.hero?.();
    if (ROSTER[walking] && walking !== this.walked) this.hero = walking;
    else if (!ROSTER[this.hero]) this.hero = ROSTER[this.prefs.hero] ? this.prefs.hero : 'p04';
    this.walked = walking;
    this.pickOpen = true;
    const H = this.pickEl.querySelector('.heroes');
    H.innerHTML = IDS.map((id) => `<button type="button" data-id="${id}" title="${nameOf(id)}"><canvas width="96" height="96"></canvas><b>${nameOf(id)}</b><small>${ROSTER[id].pos}</small></button>`).join('');
    for (const id of IDS) this.drawFace(id);
    this.redraft();
    this.pickEl.hidden = false;
    this.pickEl.querySelector('.go').focus({ preventScroll: true });
  }
  // a face of the picker, from the page's portrait of them (again when one comes in late: main.js draws those who
  // are nobody to walk as when the game is first asked for)
  drawFace(id) {
    const c = this.pickEl?.querySelector(`.heroes button[data-id=${id}] canvas`), src = this.o.portrait?.(id);
    try { if (c && src?.width) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height); } } catch { /* blank */ }
  }
  closePicker(keep = false) {
    if (!this.pickOpen) return;
    this.pickOpen = false;
    this.pickEl.hidden = true;
    if (!keep) this.o.onPickClosed?.();
  }
  redraft() {
    this.teams = draft(this.hero, this.prefs.n);
    this.pickSel = null;
    this.drawPicker();
  }
  // the teams by hand: the first one pressed, then the one to change places with (in the other team, the same team or
  // resting); you stay in your team. Each team in the order of positions after (guards first: their spots, who marks whom)
  bench() { return IDS.filter((id) => !this.teams[0].includes(id) && !this.teams[1].includes(id)); }
  pickSwap(id) {
    if (id === this.hero) return;
    const a = this.pickSel;
    if (!a || a === id) { this.pickSel = a === id ? null : id; this.drawPicker(); return; }
    const where = (x) => { for (let t = 0; t < 2; t++) { const i = this.teams[t].indexOf(x); if (i >= 0) return [t, i]; } return null; };
    const A = where(a), B = where(id);
    if (!A && !B) { this.pickSel = id; this.drawPicker(); return; }
    if (A) this.teams[A[0]][A[1]] = id;
    if (B) this.teams[B[0]][B[1]] = a;
    for (const t of this.teams) t.sort((x, y) => rankOf(x) - rankOf(y) || IDS.indexOf(x) - IDS.indexOf(y));
    this.pickSel = null;
    this.drawPicker();
  }
  drawPicker() {
    const P = this.pickEl, pr = this.prefs, st = ROSTER[this.hero], q = (s) => P.querySelector(s);
    // (the faces in the teams' order, 청팀 · 백팀 · 쉬는 선수, each with its team's colour: the buttons are moved, their
    // portraits kept)
    const H = q('.heroes'), side = (id) => this.teams.findIndex((t) => t.includes(id));
    for (const id of [...this.teams[0], ...this.teams[1], ...this.bench()]) {
      const b = H.querySelector(`button[data-id=${id}]`), t = side(id);
      if (!b) continue;
      b.classList.toggle('on', id === this.hero);
      b.classList.toggle('blue', t === 0); b.classList.toggle('white', t === 1); b.classList.toggle('rest', t < 0);
      b.title = `${nameOf(id)} · ${t < 0 ? '쉬는 선수' : TEAMS[t].name}`;
      H.appendChild(b);
    }
    q('.stat').innerHTML = `<p><b>${nameOf(this.hero)}</b> ${POS[st.pos].name}${st.dunk ? ' <em>덩크 가능</em>' : ''}</p>`
      + STATS.map(([k, name]) => `<div class="bar"><span>${name}</span><i><u style="width:${st[k]}%"></u></i><b>${st[k]}</b></div>`).join('')
      + `<p class="rel">슛을 놓는 때: <b>${releaseName(st.rel || 0)}</b></p>`;
    const seg = (cls, list, on) => { q(`.seg.${cls}`).innerHTML = list.map(([attr, v, name, dis]) => `<button type="button" data-${attr}="${v}" class="${v === on ? 'on' : ''}"${dis ? ' disabled' : ''}>${name}</button>`).join(''); };
    seg('mode', Object.entries(MODES).map(([k, m]) => ['mode', k, m.name]), pr.mode);
    seg('size', MODES.full.sizes.map((n) => ['n', n, `${n} : ${n}`, !MODES[pr.mode].sizes.includes(n)]), pr.n);
    seg('goal', GOALS.map((g) => ['goal', g, g ? `${g}점 내기` : '시간제']), pr.goal);
    seg('mins', LENGTHS.map((m) => ['mins', m, `${m}분씩`, !!pr.goal]), pr.goal ? -1 : pr.mins);
    seg('level', Object.entries(LEVELS).map(([k, l]) => ['level', k, l.name]), pr.level);
    const row = (id) => `<li><button type="button" data-who="${id}" class="${id === this.hero ? 'me' : id === this.pickSel ? 'sel' : ''}"${id === this.hero ? ' disabled' : ''}>`
      + `<b>${nameOf(id)}</b><small>${POS[ROSTER[id].pos].name}${ROSTER[id].dunk ? ' · 덩크' : ''}</small></button></li>`;
    q('.teams').innerHTML = this.teams.map((t, i) => `<div class="${TEAMS[i].css}"><h4>${TEAMS[i].name}${i ? '' : ' · 우리 팀'}</h4><ul>${t.map(row).join('')}</ul></div>`).join('');
    const rest = this.bench();
    q('.bench').innerHTML = rest.length ? `<h4>쉬는 선수</h4><ul>${rest.map(row).join('')}</ul>` : '';
    q('.lead').textContent = (pr.mode === 'half'
      ? '골대 하나로 하는 하프코트예요(4 : 4 까지). 공을 뺏으면 3점 라인 밖으로 나갔다가 공격해요.'
      : '대강당 앞 농구장에서 두 팀으로 나눠 뛰어요.')
      + (pr.goal ? ` 동네 농구처럼 ${pr.goal}점을 먼저 내는 팀이 이기고, 시계는 없어요.${pr.mode === 'half' ? ' 넣은 팀이 공을 계속 갖고, 시작할 때마다 수비에게 공을 건넸다 받아요(체크).' : ''}`
        : pr.mode === 'half' ? '' : ' 전반 · 후반을 뛰어 점수가 높은 팀이 이겨요.');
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
      <p class="sub">${MODES[cfg.mode].name} ${cfg.n} : ${cfg.n} · ${this.goal ? `${this.goal}점 내기` : `전반 · 후반 ${cfg.mins}분씩`} · 난이도 ${LEVELS[cfg.level].name}${this.period > 2 ? ' · 연장' : ''}</p>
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
