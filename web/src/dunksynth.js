// The dunk's sounds, made once as buffers in plain JS (no Web Audio here, so node can render and measure them): a
// steel ring and the portable hoop's frame (landmarks/grounds.py portable_hoops: frame, weight box, arm, board, ring, net) as
// sets of modes, each a two-pole resonator, struck by short noise bursts. Hard metal on metal makes a short bright
// burst, a hand or the ball a longer, darker one.
//
//  slam(made)  the hand and the ball come down on the ring's front: the ring clangs, the board and the frame thump;
//              made, the net snaps under the ball; the hand on the ring damps its ringing, and while he hangs the
//              ring's spring creaks faintly
//  release()   he lets go: the ring springs back onto its stop and rattles there at its beat (hoopspose.js RIM.hz,
//              dying as RIM.fade), the frame hums along
//  land()      both feet back on the asphalt, a few hundredths of a second apart
//
// Each returns [left, right] Float32Arrays at sr, peak-normalized to the level the caller plays them at. seed picks a
// variant, so two dunks in a row are not the same sound.

const rng = (seed) => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// the ring's flexural modes (Hz, seconds to 1/e, level): inharmonic, the clang's body round 0.6 and 1.1 kHz
const RING = [[236, 0.16, 0.35], [612, 0.2, 1], [1134, 0.16, 0.75], [1748, 0.12, 0.5], [2492, 0.09, 0.34],
  [3361, 0.06, 0.22], [4380, 0.04, 0.13], [5610, 0.03, 0.07]];
// the board (a plank) and the frame under it: a dull knock and a low boom
const BOARD = [[96, 0.11, 1], [148, 0.08, 0.7], [312, 0.045, 0.45], [530, 0.025, 0.25]];
const FRAME = [[58, 0.3, 1], [83, 0.2, 0.5], [171, 0.12, 0.25]];
// a body coming down on its soles: chest / legs, the rubber on the asphalt
const BODY = [[64, 0.06, 1], [118, 0.04, 0.55], [240, 0.025, 0.25]];

// a bank of resonators; strike() adds an excitation into one channel's input
class Bank {
  constructor(modes, sr, n, { detune = 0.0007, spread = 0.04 } = {}, r) {
    this.sr = sr; this.n = n;
    this.modes = modes.map(([f, tau, a]) => [0, 1].map((ch) => {
      const fc = f * (1 + (ch ? detune : -detune) * (0.5 + r())), w = 2 * Math.PI * fc / sr;
      return { w, tau, a: a * (1 + (ch ? spread : -spread) * (r() - 0.5)) };
    }));
    this.x = [new Float32Array(n), new Float32Array(n)];
    this.damp = null;               // (t) → factor on every mode's tau (a hand on the ring)
  }
  strike(at, k, { len = 0.003, dark = 0, r }) {
    // (one blow: the same burst into both channels, the width is only in the modes)
    const i0 = Math.round(at * this.sr), m = Math.max(2, Math.round(len * this.sr));
    let lp = 0;
    for (let i = 0; i < m && i0 + i < this.n; i++) {
      const e = Math.exp(-4 * i / m), v = (r() * 2 - 1) * e;
      lp += (v - lp) * (1 - dark);
      this.x[0][i0 + i] += k * lp; this.x[1][i0 + i] += k * lp;
    }
  }
  // into out at `gain` times its own peak (so the gains of the parts are their levels against each other)
  render(out, gain = 1) {
    const tmp = [new Float32Array(this.n), new Float32Array(this.n)];
    for (let ch = 0; ch < 2; ch++) {
      const x = this.x[ch], y = tmp[ch];
      for (const modes of this.modes) {
        const { w, tau, a } = modes[ch], c = 2 * Math.cos(w), g = a * Math.sin(w);
        let y1 = 0, y2 = 0, rr = Math.exp(-1 / (tau * this.sr)), step = 256;
        for (let i = 0; i < this.n; i++) {
          if (this.damp && i % step === 0) rr = Math.exp(-1 / (tau * this.damp(i / this.sr) * this.sr));
          const v = c * rr * y1 - rr * rr * y2 + g * x[i];
          y2 = y1; y1 = v; y[i] += v;
        }
      }
    }
    let m = 0;
    for (const c of tmp) for (let i = 0; i < this.n; i++) m = Math.max(m, Math.abs(c[i]));
    const k = m > 0 ? gain / m : 0;
    for (let ch = 0; ch < 2; ch++) for (let i = 0; i < this.n; i++) out[ch][i] += k * tmp[ch][i];
  }
}

// a band of noise (state-variable filter) under an envelope env(t) → 0..1, added into out
function noise(out, sr, r, { at = 0, len, f, q = 1, f1 = f, gain, env }) {
  const i0 = Math.round(at * sr), n = Math.min(out[0].length - i0, Math.round(len * sr));
  // (mostly one source: a third of the noise its own in each channel)
  let lo = 0, bd = 0, lo2 = 0, bd2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, fc = f * Math.pow(f1 / f, i / n), F = 2 * Math.sin(Math.PI * Math.min(fc, sr / 6) / sr);
    const v = r() * 2 - 1, u = r() * 2 - 1, hi = v - lo - bd / q, hi2 = u - lo2 - bd2 / q;
    bd += F * hi; lo += F * bd; bd2 += F * hi2; lo2 += F * bd2;
    const e = gain * env(t);
    out[0][i0 + i] += e * (bd + 0.35 * bd2); out[1][i0 + i] += e * (bd - 0.35 * bd2);
  }
}

const blank = (sr, len) => [new Float32Array(Math.round(len * sr)), new Float32Array(Math.round(len * sr))];
function norm(out, peak) {
  let m = 0;
  for (const c of out) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i]));
  const k = m > 0 ? peak / m : 0;
  for (const c of out) for (let i = 0; i < c.length; i++) c[i] *= k;
  // (a few ms of fade at the end: no click where the buffer stops)
  const f = Math.min(c0len(out), 256);
  for (const c of out) for (let i = 0; i < f; i++) c[c.length - 1 - i] *= i / f;
  return out;
}
const c0len = (out) => out[0].length;

// hang: seconds from the slam till he lets go (hoopspose.js dunkTimes t3 − t1); 0 for none
export function slam(sr, { made = true, hang = 0.22, seed = 1, peak = 0.78 } = {}) {
  const r = rng(seed * 7919 + (made ? 1 : 2)), len = 0.75, out = blank(sr, len);
  const n = out[0].length;
  // the ring: the hand's slap first (dark, 6 ms), the ball's rubber, the ring onto its stop (bright, 1.5 ms)
  const ring = new Bank(RING, sr, n, {}, r);
  ring.strike(0, 0.55, { len: 0.006, dark: 0.75, r });
  ring.strike(0.004 + 0.004 * r(), made ? 0.35 : 0.7, { len: 0.01, dark: 0.85, r });
  ring.strike(0.012 + 0.006 * r(), 0.9, { len: 0.0015, dark: 0.1, r });
  // (the hand round the ring damps it to a dull ring a few hundredths in; let go, it rings free again: release())
  ring.damp = (t) => (hang > 0 && t > 0.035 ? (t < hang ? 0.22 : 1) : 1);
  ring.render(out, 1);
  // the board and the frame, struck through the ring's bracket
  const board = new Bank(BOARD, sr, n, { detune: 0.01 }, r);
  board.strike(0.006, 1, { len: 0.012, dark: 0.9, r });
  board.render(out, 0.7);
  const frame = new Bank(FRAME, sr, n, { detune: 0.02 }, r);
  frame.strike(0.01, 1, { len: 0.02, dark: 0.95, r });
  frame.render(out, 0.45);
  if (made) {
    // the net under the ball: a whip of the cords (high, falling), their body, and the knots ticking against each other
    const at = 0.03 + 0.01 * r();
    noise(out, sr, r, { at, len: 0.2, f: 6500, f1: 3200, q: 0.8, gain: 0.35, env: (t) => Math.min(1, t / 0.006) * Math.exp(-t / 0.045) });
    noise(out, sr, r, { at: at + 0.005, len: 0.22, f: 1900, f1: 1300, q: 1.1, gain: 0.18, env: (t) => Math.min(1, t / 0.01) * Math.exp(-t / 0.06) });
    for (let k = 0; k < 9; k++) {
      const t = at + 0.01 + 0.13 * r() ** 1.6;
      noise(out, sr, r, { at: t, len: 0.006, f: 3000 + 3000 * r(), q: 2, gain: 0.15 * (0.4 + r()), env: (u) => Math.exp(-u / 0.0012) });
    }
  }
  // the ring's spring while he hangs: stick-slip ticks, faint
  if (hang > 0) {
    const creak = new Bank([[880, 0.03, 1], [1530, 0.02, 0.6]], sr, n, { detune: 0.01 }, r);
    for (let t = 0.06; t < hang; t += 0.012 + 0.012 * r()) creak.strike(t, 0.05 + 0.04 * r(), { len: 0.001, dark: 0.3, r });
    creak.render(out, 0.06);
  }
  return norm(out, peak);
}

export function release(sr, { hz = 6.5, fade = 0.17, seed = 1, peak = 0.42 } = {}) {
  const r = rng(seed * 104729 + 3), len = 0.95, out = blank(sr, len), n = out[0].length;
  const ring = new Bank(RING, sr, n, {}, r), frame = new Bank(FRAME, sr, n, { detune: 0.02 }, r);
  // (back up onto its stop, then once each beat while it shakes itself still)
  for (let k = 0, t = 0; k < 6; k++, t = (k - 0.15 * r()) / hz) {
    const a = Math.exp(-t / fade) * (k ? 0.9 : 1);
    if (a < 0.03) break;
    ring.strike(t, a, { len: 0.0018 + 0.001 * r(), dark: 0.15 + 0.2 * r(), r });
    frame.strike(t + 0.002, 0.8 * a, { len: 0.015, dark: 0.93, r });
  }
  ring.render(out, 1);
  frame.render(out, 0.5);
  return norm(out, peak);
}

export function land(sr, { seed = 1, peak = 0.36 } = {}) {
  const r = rng(seed * 15485863 + 5), len = 0.35, out = blank(sr, len), n = out[0].length;
  const body = new Bank(BODY, sr, n, { detune: 0.02 }, r);
  const gap = 0.018 + 0.03 * r();
  for (const [t, k] of [[0, 1], [gap, 0.75]]) {
    body.strike(t, k, { len: 0.012, dark: 0.93, r });
    // (the soles' slap and a short scuff)
    noise(out, sr, r, { at: t, len: 0.05, f: 1600, q: 0.9, gain: 0.6 * k, env: (u) => Math.min(1, u / 0.002) * Math.exp(-u / 0.012) });
    noise(out, sr, r, { at: t + 0.02, len: 0.09, f: 2600, f1: 1700, q: 1.3, gain: 0.08 * k, env: (u) => Math.min(1, u / 0.01) * Math.exp(-u / 0.025) });
  }
  body.render(out, 0.9);
  return norm(out, peak);
}
