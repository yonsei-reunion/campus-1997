// 중앙도서관 안의 소리 (#312, 고증 3.2.3). Inside, main.js plays the campus's sound (audio.js Sound) at 12 % through its
// master (enterIndoor: hush) and calls no Sound.update; this is the hall's own, made the same way (noise and a few
// oscillators, nothing recorded) in the game's audio context, into its own output: not through the hushed master, so
// it carries a copy of the master's volume, high-pass and limiter (audio.js start).
//  - your footsteps (the same foot-down test as audio.js _steps) on the stone tiles: a harder, brighter heel than
//    the paving's outside; on a stair's treads a lower knock and the toe on the nosing
//  - the room's answer: a convolver with a made-up response (a hung ceiling of acoustic panels: about 1 s, darker as it
//    dies; 0.6 s and one channel on phones), more of it in the corridor, the lobby and the stair wells, less in the stacks
//  - all the time: the fluorescent tubes' hum (60 Hz mains: 120 Hz and its overtones) and the air handling's low rush
//  - the people of this floor in the walker's room (library.js populate: their models' places): now and then a page
//    turned, a pencil, a chair pushed back, a book put down or slid off a shelf, a cough, a newspaper, a date stamp
//  - by its room (heard in it, or muffled through its door from close by): 복사실's copiers, 휴게실's vending machines,
//    간이매점's fridge, 솟을샘's dishes and voices; a lift's chime now and then by the lifts (chime(u, v): the lift
//    doors' code calls it, and then the chimes are only its)
// Placed sounds go through PannerNodes (audio.js _panner); the listener is the camera (audio.js update is not called
// inside, so update() sets it). The sound designs are guesses: no recording of the hall is known.
const VOLUME = 0.9;                        // (audio.js VOLUME: the same loudness as outside before the hush)
const STEP = 1.25;                         // the footsteps' level (matched to audio.js step 'hard': see #312)
const EVENT_R = 12;                        // the people heard: in the walker's room, this close
const EVENT = 1.6;                         // their sounds' level (a page turned at 2 m: some 10 dB over the room's hum)
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const inBox = (b, u, v) => u > b[0] && u < b[1] && v > b[2] && v < b[3];
// (the distance from a point to a box of the plan, 0 inside)
const boxDist = (b, u, v) => Math.hypot(Math.max(b[0] - u, 0, u - b[1]), Math.max(b[2] - v, 0, v - b[3]));

// the room's answer by what the walker stands in: how much of the reverb (a send into the convolver, its response at
// unit energy)
const WET = { well: 0.75, core: 0.6, lobby: 0.62, study: 0.45, tables: 0.45, hangul: 0.42, reference: 0.4, loan: 0.5, news: 0.55,
  stacks: 0.3, theses: 0.28, periodicals: 0.32, copy: 0.4, bags: 0.35, lounge: 0.48, shop: 0.42, cafeteria: 0.45 };
// what the people in a room are heard doing, with weights
const DOINGS = {
  desk: [['page', 4], ['pencil', 2.5], ['chair', 1.2], ['book', 1], ['cough', 1.2], ['zip', 0.5]],
  stacks: [['slide', 4], ['page', 3], ['book', 1], ['cough', 1]],
  news: [['paper', 5], ['page', 1.5], ['cough', 1]],
  loan: [['stamp', 3], ['page', 1.5], ['book', 2], ['cough', 0.5]],
  rest: [['cough', 1], ['chair', 1], ['zip', 1]],
  canteen: [['dish', 6], ['chair', 1.5], ['cough', 0.5]],
};
const DOING_OF = { study: 'desk', tables: 'desk', hangul: 'desk', reference: 'desk', theses: 'stacks', stacks: 'stacks',
  periodicals: 'news', news: 'news', loan: 'loan', copy: 'loan', bags: 'loan', lounge: 'rest', shop: 'rest', cafeteria: 'canteen' };

// noise buffers and the room's responses, one set per audio context (a new floor is a new LibrarySound)
const CACHE = new WeakMap();
function noise(ctx, seconds, pink) {
  const n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (!pink) { d[i] = w; continue; }
    b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913;
    d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22;
  }
  return buf;
}
// a room's impulse response: a few early reflections (floor, the low ceiling, near walls), then a noise tail falling
// 60 dB in rt seconds that gets darker as it falls (the acoustic ceiling and the books take the highs first); scaled
// to unit energy, so the send's gain is the reverb's level against the dry sound
function roomResponse(ctx, rt, channels) {
  const sr = ctx.sampleRate, n = Math.floor(sr * rt * 1.05), pre = Math.floor(sr * 0.007);
  const buf = ctx.createBuffer(channels, n, sr);
  let energy = 0;
  for (let c = 0; c < channels; c++) {
    const d = buf.getChannelData(c);
    for (let k = 0; k < 12; k++) {
      const t = rand(0.003, 0.05), i = Math.floor(t * sr);
      d[i] += (Math.random() < 0.5 ? -1 : 1) * 0.55 * Math.exp(-t * 30);
    }
    let lp = 0;
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sr, a = 0.2 + 0.68 * Math.min(1, t / rt);
      lp = a * lp + (1 - a) * (Math.random() * 2 - 1);
      d[i] += lp * Math.sqrt((1 + a) / (1 - a)) * Math.exp(-6.91 * t / rt) * Math.min(1, t / 0.025) * 0.35;
    }
    for (let i = 0; i < n; i++) energy += d[i] * d[i];
  }
  const k = 1 / Math.sqrt(energy / channels);
  for (let c = 0; c < channels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] *= k; }
  return buf;
}
function buffers(ctx, mobile) {
  let C = CACHE.get(ctx);
  if (!C) CACHE.set(ctx, (C = { white: noise(ctx, 2, false), pink: noise(ctx, 3, true) }));
  const key = mobile ? 'irM' : 'ir';
  if (!C[key]) C[key] = mobile ? roomResponse(ctx, 0.6, 1) : roomResponse(ctx, 1.0, 2);
  return C;
}

export class LibrarySound {
  // lib: library.js Library (its o.audio: the game's Sound, o.camera, o.mobile; its plan: boxes, people, seats, lifts)
  constructor(lib) {
    this.lib = lib;
    this.mobile = !!lib.o?.mobile;
    this.out = null;                       // (made on the first update with the sound running and on)
    this.dead = false;
    this.stats = { steps: 0, events: 0, chimes: 0, copies: 0, vends: 0, dishes: 0 };      // (for the tests)
    this.srcs = [];                        // what plays all the time: stopped in dispose
    this.places = [];
    this.feet = null; this.stepActor = null;
    this.nextEvent = rand(1, 4); this.nextChime = rand(8, 30); this.extChime = false;
    this.near = []; this.nearT = 0; this.placeT = 0;
  }

  // ---------------------------------------------------------------- the chain
  _start(ctx) {
    this.ctx = ctx;
    const B = buffers(ctx, this.mobile);
    this.white = B.white; this.pink = B.pink;
    // out: the master's copy (audio.js start): volume, nothing under 35 Hz, the limiter
    this.out = this._gain(0);
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -9; lim.ratio.value = 10; lim.attack.value = 0.003; lim.release.value = 0.2;
    this.tap = ctx.createAnalyser();
    this.tap.fftSize = 2048;
    this._chain(this.out, this._filter('highpass', 35, 0.7), lim);
    lim.connect(this.tap); lim.connect(ctx.destination);
    this.lim = lim;
    // dry and the room: everything goes into dry and (by the room's share) into the convolver
    this.dry = this._gain(1);
    this.dry.connect(this.out);
    this.send = this._gain(0.5);
    const cv = (this.verb = ctx.createConvolver());
    cv.normalize = false;
    cv.channelCount = 1; cv.channelCountMode = 'explicit';           // (one input channel: one or two convolutions)
    cv.buffer = this.mobile ? B.irM : B.ir;
    this._chain(this.send, cv, this.out);
    this.out.gain.setValueAtTime(0, ctx.currentTime);
    this.out.gain.setTargetAtTime(VOLUME, ctx.currentTime, 0.3);
    this.onNow = true;
    this._beds();
    this._places();
  }

  _gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  _filter(type, f, q = 0.7) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  _chain(...n) { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[n.length - 1]; }
  _loop(buf, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf; s.loop = true; s.playbackRate.value = rate;
    s.start(0, Math.random() * buf.duration);
    this.srcs.push(s);
    return s;
  }
  _osc(type, f) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = f;
    o.start();
    this.srcs.push(o);
    return o;
  }
  // into the room: dry and the reverb's send
  _room(node) { node.connect(this.dry); node.connect(this.send); return node; }
  // a point of the hall (u, v; h over the floor): what goes into it is heard from there (audio.js _panner)
  _panner(u, v, h, ref = 2, rolloff = 1.2) {
    const p = this.ctx.createPanner();
    p.panningModel = 'equalpower'; p.distanceModel = 'inverse';
    p.refDistance = ref; p.rolloffFactor = rolloff; p.maxDistance = 200;
    this._place(p, u, v, h);
    return this._room(p);
  }
  _place(p, u, v, h) {
    const [x, y] = this.lib.cxy(u, v), z = this.lib.h0 + h;
    if (p.positionX) { p.positionX.value = x; p.positionY.value = z; p.positionZ.value = -y; } else p.setPosition(x, z, -y);
  }
  // a three position (a person's holder) as a panner
  _pannerAt(pos, h, ref = 2, rolloff = 1.2) {
    const p = this.ctx.createPanner();
    p.panningModel = 'equalpower'; p.distanceModel = 'inverse';
    p.refDistance = ref; p.rolloffFactor = rolloff; p.maxDistance = 200;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y + h; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y + h, pos.z);
    return this._room(p);
  }

  // a burst of noise through a filter with an attack / decay envelope (audio.js _burst; decay: the time to fall 40 dB)
  _burst(out, { at, type = 'bandpass', f = 1000, q = 0.8, f1 = null, gain = 0.2, attack = 0.004, decay = 0.08, pink = false }) {
    const ctx = this.ctx, src = ctx.createBufferSource();
    src.buffer = pink ? this.pink : this.white;
    src.loop = true;                     // (a long burst: the pour)
    const fl = this._filter(type, f, q), g = this._gain(0);
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, at + attack + decay);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(Math.max(1e-5, gain * 0.01), at + attack + decay);
    g.gain.linearRampToValueAtTime(0, at + attack + decay + 0.012);
    this._chain(src, fl, g, out);
    src.start(at, Math.random() * (src.buffer.duration - 1));
    src.stop(at + attack + decay + 0.03);
  }
  // a tone with a glide and an attack / hold / decay envelope (audio.js _tone)
  _tone(out, { at, type = 'sine', f = 440, f1 = null, gain = 0.2, attack = 0.005, decay = 0.1, hold = 0 }) {
    const o = this.ctx.createOscillator(), g = this._gain(0);
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, at + attack + hold + decay);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + attack);
    if (hold) g.gain.setValueAtTime(gain, at + attack + hold);
    g.gain.exponentialRampToValueAtTime(Math.max(1e-5, gain * 0.01), at + attack + hold + decay);
    g.gain.linearRampToValueAtTime(0, at + attack + hold + decay + 0.012);
    this._chain(o, g, out);
    o.start(at);
    o.stop(at + attack + hold + decay + 0.03);
    return o;
  }

  // ---------------------------------------------------------------- what plays all the time
  _beds() {
    // the tubes' hum: 120 Hz (60 Hz mains) and its overtones, the third a little sharp of the ballasts' buzz; the air
    // handling: low rush. 6층 has no windows: the air a little louder
    const hum = (this.humG = this._gain(0));
    for (const [f, g] of [[120, 1], [240, 0.55], [360, 0.4], [480, 0.18], [720, 0.08]]) this._chain(this._osc('sine', f * rand(0.999, 1.001)), this._gain(g), hum);
    hum.connect(this.dry);
    const air = (this.airG = this._gain(0));
    this._chain(this._loop(this.pink, 0.8), this._filter('highpass', 45, 0.5), this._filter('lowpass', 380, 0.5), air);
    this._chain(this._loop(this.white, 0.7), this._filter('bandpass', 1400, 0.4), this._gain(0.05), air);   // (the vents' hiss)
    this._room(air);
    const t = this.ctx.currentTime, six = this.lib.floor === 6;
    this.humG.gain.setTargetAtTime(0.0026, t, 0.5);
    this.airG.gain.setTargetAtTime(six ? 0.04 : 0.03, t, 0.5);
  }

  // the rooms' machines and voices (by library.js's own formulas for where the things stand: copyRoom, lounge, shop,
  // cafeteria)
  _places() {
    const lib = this.lib, rooms = [...new Set((lib.boxes || []).map((o) => o.room).filter(Boolean))];
    for (const r of rooms) {
      const bx = r.boxes?.[0];
      if (!bx) continue;
      const [u0, u1, v0, v1] = bx;
      if (r.kind === 'copy') {
        const at = [];
        for (let u = u0 + 1.5; u < u1 - 1.0; u += 1.8) at.push([u, v1 - 0.45]);
        const P = this._place0(r, (u0 + u1) / 2, v1 - 0.45, 0.8, 3);
        // the copiers' fans and a mains hum, a pass now and then (copy())
        this._chain(this._loop(this.pink, 0.9), this._filter('bandpass', 520, 0.7), this._gain(0.11), P.in);
        this._chain(this._osc('sawtooth', 60), this._filter('lowpass', 260, 0.7), this._gain(0.012), P.in);
        Object.assign(P, { kind: 'copy', at, next: rand(1, 3) });
      } else if (r.kind === 'lounge') {
        const P = this._place0(r, u0 + 0.4, Math.min(Math.max(10.4, v0 + 1), v1 - 1), 1.0, 2.5);
        this._chain(this._osc('sine', 120), this._gain(0.025), P.in);                  // the cooling's compressor
        this._chain(this._osc('sawtooth', 60), this._filter('lowpass', 180, 0.7), this._gain(0.01), P.in);
        this._chain(this._loop(this.pink, 0.6), this._filter('bandpass', 300, 0.8), this._gain(0.04), P.in);
        Object.assign(P, { kind: 'vend', next: rand(6, 20) });
      } else if (r.kind === 'shop') {
        const P = this._place0(r, u0 + 0.5, v0 + 0.45, 1.0, 2);
        this._chain(this._osc('sine', 120), this._gain(0.015), P.in);                  // the drinks' fridge
        this._chain(this._loop(this.pink, 0.5), this._filter('bandpass', 250, 0.8), this._gain(0.035), P.in);
        P.kind = 'fridge';
      } else if (r.kind === 'cafeteria') {
        // voices: bands of noise in a speech's formants, each swelling at a syllable's rate, low and muffled
        const P = this._place0(r, (u0 + u1) / 2, (v0 + v1) / 2, 1.3, 6);
        const voice = this._chain(this._gain(1), this._filter('lowpass', 2200, 0.6));
        voice.connect(P.in);
        for (const [f, q, rate, g] of [[480, 1.3, 3.7, 0.14], [1050, 1.5, 4.6, 0.09], [2300, 1.6, 5.3, 0.04], [700, 1.2, 2.9, 0.1]]) {
          const am = this._gain(g * 0.5);
          const lfo = this._osc('sine', rate * rand(0.9, 1.1)), depth = this._gain(g * 0.45);
          this._chain(lfo, depth, am.gain);
          this._chain(this._loop(this.pink, rand(0.8, 1.2)), this._filter('bandpass', f, q), am, voice);
        }
        const counter = [u1 - 1.4, (v0 + v1) / 2];
        Object.assign(P, { kind: 'canteen', counter, next: rand(0.5, 2) });
      }
    }
  }
  // a place: its sound into a gain (heard in the room, else muffled through the door: low-passed and quieter) and a panner
  _place0(room, u, v, h, ref) {
    const g = this._gain(0), lp = this._filter('lowpass', 8000, 0.6), pan = this._panner(u, v, h, ref, 1.0);
    const inn = this._gain(1);
    this._chain(inn, g, lp, pan);
    const P = { room, u, v, h, g, lp, in: inn, pan, heard: 0 };
    this.places.push(P);
    return P;
  }

  // ---------------------------------------------------------------- every frame
  update(dt, player) {
    const snd = this.lib.o?.audio, ctx = snd?.ctx;
    if (!ctx || this.dead) return;
    if (!this.out) {
      if (!snd.on || ctx.state !== 'running') return;
      this._start(ctx);
    }
    const now = ctx.currentTime;
    if (!!snd.on !== this.onNow) { this.onNow = !!snd.on; this.out.gain.setTargetAtTime(this.onNow ? VOLUME : 0, now, 0.08); }
    if (!this.onNow || ctx.state !== 'running') return;
    this._listener(ctx);
    const lib = this.lib, [u, v] = lib.uv(player.pos.x, -player.pos.z);
    const box = (lib.boxes || []).find((o) => inBox(o.b, u, v)) ?? null;
    this.box = box;
    const kind = box?.well ? 'well' : box?.room?.kind ?? 'core';
    this.send.gain.setTargetAtTime(WET[kind] ?? 0.45, now, 0.4);
    this._steps(dt, player, box);
    // the people round: who is in the walker's room and near (twice a second)
    if ((this.nearT -= dt) <= 0) { this.nearT = 0.5; this._nearPeople(player, box); }
    if ((this.nextEvent -= dt) <= 0) {
      const n = this.near.length;
      if (!n) this.nextEvent = 1;
      else {
        this.nextEvent = rand(4, 16) / Math.min(1.3, Math.max(0.5, n / 4));
        this._doing(pick(this.near));
      }
    }
    // the rooms' machines (ten times a second: in or out of their room)
    if ((this.placeT -= dt) <= 0) {
      this.placeT = 0.1;
      for (const P of this.places) {
        const d = Math.min(...P.room.boxes.map((b) => boxDist(b, u, v)));
        const inside = d === 0, heard = inside ? 1 : Math.max(0, 0.35 * (1 - d / 8));
        P.heard = heard;
        P.g.gain.setTargetAtTime(heard, now, 0.3);
        P.lp.frequency.setTargetAtTime(inside ? 9000 : 700, now, 0.2);
      }
    }
    for (const P of this.places) {
      if (P.next === undefined || (P.next -= dt) > 0) continue;
      if (P.kind === 'copy') { P.next = rand(3.5, 7); if (P.heard > 0.02) this.copy(P); }
      else if (P.kind === 'vend') { P.next = rand(18, 45); if (P.heard > 0.02) this.vend(P); }
      else if (P.kind === 'canteen') { P.next = rand(0.5, 2.6); if (P.heard > 0.02) this.dishAt(P); }
    }
    // the lifts: now and then one comes (unless the lifts' own code rings them)
    if (!this.extChime && (this.nextChime -= dt) <= 0) {
      this.nextChime = rand(25, 70);
      const lf = (lib.lifts || []).filter((q) => Math.hypot(q.u - u, q.v - v) < 12);
      if (lf.length) { const q = pick(lf); this._chime(q.u, q.v); }
    }
  }

  // the listener: the camera (audio.js update)
  _listener(ctx) {
    const cam = this.lib.o?.camera;
    if (!cam) return;
    const e = cam.matrixWorld.elements, L = ctx.listener;
    const px = e[12], py = e[13], pz = e[14];
    let fx = -e[8], fy = -e[9], fz = -e[10];
    const n = Math.hypot(fx, fy, fz) || 1;
    fx /= n; fy /= n; fz /= n;
    if (L.positionX) {
      L.positionX.value = px; L.positionY.value = py; L.positionZ.value = pz;
      L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz;
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(px, py, pz); L.setOrientation(fx, fy, fz, 0, 1, 0); }
  }

  // ---------------------------------------------------------------- footsteps
  // (audio.js _steps: a foot comes down when its bone is back near the lowest it goes in the cycle after a lift)
  _steps(dt, pl, box) {
    const a = pl.actor;
    if (!a?.root) return;
    if (a !== this.stepActor) {
      this.stepActor = a;
      this.feet = ['FootL', 'FootR'].map((n) => ({ bone: a.root.getObjectByName(n), min: 1e9, down: true }));
    }
    const sp = Math.abs(pl.speed);
    if (sp > 0.4 && !pl.scripted) {
      for (const f of this.feet) {
        if (!f.bone) continue;
        f.bone.updateWorldMatrix(true, false);
        const fy = f.bone.matrixWorld.elements[13] - pl.pos.y;
        f.min = Math.min(f.min + dt * 0.01, fy);
        if (f.down) { if (fy > f.min + 0.06) f.down = false; }
        else if (fy < f.min + 0.025) {
          f.down = true;
          // (library.js build: the lobby and the lift halls are terrazzo, the rest stone tiles)
          this.step(box?.well ? 'stair' : box?.room?.kind === 'lobby' || box?.hall ? 'terrazzo' : 'tile', sp > 3.4 ? 1 : 0.62);
        }
      }
    } else if (this.feet) for (const f of this.feet) f.down = true;
  }

  // one of your footsteps (not placed: under the camera, as audio.js step), w its weight (a run lands harder)
  step(kind, w) {
    if (!this.out || !this.onNow) return;
    this.stats.steps++;
    const t0 = this.ctx.currentTime, v = rand(0.88, 1.12), g = STEP * w;
    const both = this._room(this._gain(1));
    if (kind === 'stair') {
      // the heel on a tread: a lower, hollow knock, the toe's scuff on the nosing just after
      this._tone(both, { at: t0, f: 165 * v, f1: 92, gain: 0.2 * g, attack: 0.002, decay: 0.075 });
      this._burst(both, { at: t0, f: 2100 * v, q: 1.1, gain: 0.42 * g, attack: 0.001, decay: 0.035 });
      this._burst(both, { at: t0 + 0.05, f: 3400 * v, q: 0.8, gain: 0.12 * g, attack: 0.006, decay: 0.05 });
    } else {
      // the heel's click on stone tiles: sharp, a short knock under it, the sole's small scuff after
      const b = kind === 'terrazzo' ? 1.08 : 1;
      this._burst(both, { at: t0, f: 2700 * v * b, q: 1.4, gain: 0.62 * g, attack: 0.001, decay: 0.03 });
      this._burst(both, { at: t0, type: 'highpass', f: 5200, q: 0.7, gain: 0.14 * g, attack: 0.001, decay: 0.014 });
      this._tone(both, { at: t0, f: 220 * v, f1: 120, gain: 0.2 * g, attack: 0.002, decay: 0.05 });
      this._burst(both, { at: t0 + 0.045, f: 3800 * v, q: 0.8, gain: 0.07 * g, attack: 0.012, decay: 0.06 });
    }
  }

  // ---------------------------------------------------------------- the people
  _nearPeople(pl, box) {
    const lib = this.lib, sp = box?.sp ?? 'core', near = [];
    const x0 = pl.pos.x, z0 = pl.pos.z;
    const add = (pos, h) => {
      if ((pos.x - x0) ** 2 + (pos.z - z0) ** 2 > EVENT_R * EVENT_R) return;
      const [u, v] = lib.uv(pos.x, -pos.z), o = (lib.boxes || []).find((q) => inBox(q.b, u, v));
      if (!o || o.sp !== sp) return;
      const doing = DOINGS[DOING_OF[o.room?.kind] ?? (o.room ? 'desk' : '')];
      if (doing) near.push({ pos, h, doing });
    };
    const people = lib.people || [];
    for (const p of people) { const hp = p.a?.holder?.position; if (hp) add(hp, 0.9); }
    if (!people.length) {                            // (no people built: their seats)
      for (const s of lib.seats || []) {
        const [x, y] = lib.cxy(s.u, s.v);
        add({ x, y: lib.h0, z: -y }, 0.9);
      }
    }
    this.near = near;
  }

  _doing(who) {
    const D = who.doing, sum = D.reduce((s, d) => s + d[1], 0);
    let k = Math.random() * sum, what = D[0][0];
    for (const [w, n] of D) { if ((k -= n) <= 0) { what = w; break; } }
    this.stats.events++;
    const t = this.ctx.currentTime + 0.02;
    const out = this._gain(EVENT);
    out.connect(this._pannerAt(who.pos, what === 'chair' ? 0.2 : who.h, 1.5, 1.1));
    this[what]?.(out, t);
  }

  page(out, t) {                         // a page turned: the sheet's swish, its snap as it lands
    this._burst(out, { at: t, f: 3200, f1: 1700, q: 0.6, gain: 0.16, attack: 0.07, decay: 0.2 });
    this._burst(out, { at: t + 0.2, type: 'highpass', f: 2600, gain: 0.08, attack: 0.002, decay: 0.03 });
  }
  pencil(out, t) {                       // a few strokes of a pencil (or a ball pen) on paper over the desk
    const n = 4 + Math.floor(Math.random() * 7);
    for (let i = 0, at = t; i < n; i++, at += rand(0.07, 0.17)) {
      this._burst(out, { at, f: rand(4200, 6500), q: 2.2, gain: rand(0.07, 0.14), attack: 0.008, decay: rand(0.04, 0.09) });
    }
  }
  chair(out, t) {                        // a chair pushed back on the stone: the legs' stick-slip, then it settles
    const dur = rand(0.18, 0.4), f = rand(75, 130);
    const bp = this._filter('bandpass', rand(700, 1300), 1.6);
    bp.connect(out);
    this._tone(bp, { at: t, type: 'sawtooth', f, f1: f * rand(1.2, 1.6), gain: 0.18, attack: 0.03, hold: dur, decay: 0.08 });
    this._burst(out, { at: t, f: 1600, q: 0.9, gain: 0.08, attack: 0.03, decay: dur + 0.05 });
    this._tone(out, { at: t + dur + 0.1, f: 130, f1: 80, gain: 0.12, attack: 0.002, decay: 0.05 });
  }
  book(out, t) {                         // a book put down on the desk
    this._tone(out, { at: t, f: 150, f1: 75, gain: 0.13, attack: 0.002, decay: 0.08 });
    this._burst(out, { at: t, type: 'lowpass', f: 1100, gain: 0.15, attack: 0.001, decay: 0.05 });
  }
  slide(out, t) {                        // a book slid off (or back onto) a shelf: the scrape, the hand's tap
    const dur = rand(0.2, 0.4);
    this._burst(out, { at: t, f: 1900, f1: 1300, q: 0.8, gain: 0.12, attack: 0.06, decay: dur });
    this._tone(out, { at: t + dur, f: 180, f1: 100, gain: 0.12, attack: 0.002, decay: 0.05 });
  }
  cough(out, t) {                        // a cough held back: one or two, low and muffled
    const n = Math.random() < 0.6 ? 1 : 2, f0 = rand(170, 260);
    const lp = this._filter('lowpass', 1800, 0.7);
    lp.connect(out);
    for (let i = 0; i < n; i++) {
      const at = t + i * rand(0.28, 0.4);
      this._burst(lp, { at, type: 'bandpass', f: rand(450, 700), f1: 300, q: 0.9, gain: 0.35, attack: 0.012, decay: 0.2, pink: true });
      this._tone(lp, { at, type: 'sawtooth', f: f0, f1: f0 * 0.8, gain: 0.05, attack: 0.01, decay: 0.12 });
    }
  }
  zip(out, t) {                          // a bag's zip
    const dur = rand(0.35, 0.7), n = Math.floor(dur / 0.012);
    for (let i = 0; i < n; i += 2) this._burst(out, { at: t + i * 0.012, f: rand(3000, 4500), q: 3, gain: 0.05, attack: 0.001, decay: 0.012 });
  }
  paper(out, t) {                        // a newspaper's big sheets turned and folded
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0, at = t; i < n; i++, at += rand(0.15, 0.35)) {
      this._burst(out, { at, f: rand(1800, 2600), f1: 1100, q: 0.5, gain: 0.16, attack: 0.04, decay: rand(0.18, 0.3) });
      this._burst(out, { at: at + 0.05, type: 'highpass', f: 4200, gain: 0.05, attack: 0.002, decay: 0.02 });
    }
  }
  stamp(out, t) {                        // the date stamp: on the pad, onto the card
    for (const at of [t, t + rand(0.35, 0.6)]) {
      this._tone(out, { at, f: 120, f1: 65, gain: 0.12, attack: 0.002, decay: 0.06 });
      this._burst(out, { at, type: 'lowpass', f: 1500, gain: 0.1, attack: 0.001, decay: 0.03 });
    }
  }
  dish(out, t) {                         // a spoon or chopsticks on a steel tray, a tray put down
    if (Math.random() < 0.3) {
      this._tone(out, { at: t, f: 260, f1: 180, gain: 0.12, attack: 0.002, decay: 0.08 });
      this._burst(out, { at: t, f: 1200, q: 0.8, gain: 0.12, attack: 0.001, decay: 0.05 });
    }
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0, at = t; i < n; i++, at += rand(0.08, 0.25)) {
      const f = rand(1900, 3300), g = rand(0.025, 0.05);
      for (const [k, a, d] of [[1, 1, 0.22], [2.76, 0.5, 0.12], [5.4, 0.25, 0.06]]) this._tone(out, { at, f: f * k, gain: g * a, attack: 0.001, decay: d });
    }
  }

  // ---------------------------------------------------------------- the rooms' machines
  // a place's one-off sound at (u, v, h): as loud and as muffled as the place is heard now
  _placed(P, u, v, h) {
    const mf = this._filter('lowpass', P.heard < 1 ? 700 : 9000, 0.6);
    this._chain(mf, this._gain(P.heard), this._panner(u, v, h, 1.5, 1.1));
    return mf;
  }
  // 솟을샘: a tray or a spoon at one of the room's seats, or at the counter
  dishAt(P) {
    this.stats.dishes++;
    const seats = (this.lib.seats || []).filter((s) => P.room.boxes.some((b) => inBox(b, s.u, s.v)));
    const [u, v] = Math.random() < 0.3 || !seats.length ? P.counter : (({ u, v }) => [u, v])(pick(seats));
    this.dish(this._placed(P, u, v, 0.8), this.ctx.currentTime + 0.02);
  }
  // a copy (at one of the copiers): the lamp's carriage out and back under the motor's whine, the sheet out with a clack
  copy(P) {
    this.stats.copies++;
    const [u, v] = pick(P.at), t = this.ctx.currentTime + 0.02, mf = this._placed(P, u, v, 0.9);
    const go = 0.9, back = 0.55;
    this._tone(mf, { at: t, type: 'sawtooth', f: 85, f1: 110, gain: 0.03, attack: 0.08, hold: go + back, decay: 0.15 });
    this._burst(mf, { at: t, f: 700, f1: 1500, q: 1.2, gain: 0.1, attack: 0.15, decay: go });
    this._burst(mf, { at: t + go, f: 1500, f1: 800, q: 1.2, gain: 0.09, attack: 0.05, decay: back });
    this._burst(mf, { at: t + go + back + 0.25, type: 'bandpass', f: 1800, q: 0.9, gain: 0.12, attack: 0.001, decay: 0.04 });
    this._tone(mf, { at: t + go + back + 0.25, f: 200, f1: 120, gain: 0.08, attack: 0.002, decay: 0.05 });
  }
  // a cup of coffee from the machine: coins in, the cup drops, the pour
  vend(P) {
    this.stats.vends++;
    const t = this.ctx.currentTime + 0.02, mf = this._placed(P, P.u, P.v, 1.0);
    let at = t;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++, at += rand(0.5, 0.9)) {      // 100원 동전
      for (const [k, a] of [[1, 1], [2.3, 0.5]]) this._tone(mf, { at, f: 3400 * k * rand(0.97, 1.03), gain: 0.04 * a, attack: 0.001, decay: 0.08 });
      this._burst(mf, { at: at + 0.06, f: 2500, q: 1.5, gain: 0.04, attack: 0.001, decay: 0.15 });
    }
    at += 1.0;
    this._burst(mf, { at, f: 2400, q: 1.0, gain: 0.08, attack: 0.001, decay: 0.04 });                  // the cup
    this._tone(mf, { at: at + 0.3, type: 'sawtooth', f: 95, gain: 0.03, attack: 0.05, hold: 2.6, decay: 0.2 });
    this._burst(mf, { at: at + 0.5, f: 1600, q: 0.6, gain: 0.05, attack: 0.3, decay: 2.4 });          // the pour
  }

  // a lift's arrival (u, v of the hall, by its doors): one soft electronic chime. Called from outside (the lifts'
  // doors), the random ones stop
  chime(u, v) {
    this.extChime = true;
    this._chime(u, v);
  }
  _chime(u, v) {
    if (!this.out || !this.onNow || this.ctx.state !== 'running') return;
    this.stats.chimes++;
    const t = this.ctx.currentTime + 0.02, out = this._panner(u, v, 2.4, 2.5, 1.0);
    for (const [f, at] of [[1318.5, 0], [1046.5, 0.42]]) {          // 딩-동 (E6, C6)
      for (const [k, a, d] of [[1, 1, 1.1], [2, 0.25, 0.5], [3, 0.08, 0.3]]) this._tone(out, { at: t + at, f: f * k, gain: 0.1 * a, attack: 0.004, decay: d });
    }
  }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    if (!this.out) return;
    const ctx = this.ctx, t = ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.linearRampToValueAtTime(0, t + 0.12);
    for (const s of this.srcs) { try { s.stop(t + 0.15); } catch { /* stopped */ } }
    this.srcs = [];
    const out = this.out, lim = this.lim;
    setTimeout(() => { try { out.disconnect(); lim.disconnect(); } catch { /* gone */ } }, 400);
  }
}
