// The render scale (the renderer's pixel ratio), stepped down where the frames come slowly and the pixels are why.
// A laptop's built-in GPU on a high-density screen drew the walk at 13 frames a second at the usual 1.5 and at 26 at
// 1.0 (2560 x 1440, docs/tech/성능.md 「성능: 받는 양 · 게임 중 측정 (2026-11-28)」); where the CPU is the limit, a smaller
// picture is no faster.
//   - frame(on) is called once per drawn frame; on: the walk or the tour is going (not the title card, not paused,
//     not a hidden tab, not the trailer's hand-stepped frames)
//   - the frame times of WINDOW ms at a time give one number, the mean of all but the slowest tenth (trimmedMean); two
//     slow windows in a row (slower than `slow` ms a frame) step the scale down once
//   - slow: 28 ms, under about 36 frames a second (scaleRules). A computer had 40 ms and the median until 2026-12-23: a
//     built-in GPU that keeps to every second beat of a 60 Hz screen (33 ms) never came to it and stayed at 30 frames a
//     second, where a smaller picture draws faster (docs/tech/성능.md 「성능: 컴퓨터의 자동 배율 기준」)
//   - computers step 1.25, 1.0, 0.75 (0.8 until then: on that GPU 0.75 gained 8 % more and looked the same)
//   - phones: one step, straight to 1.0. A warm Pixel 10 Pro XL gained less than the test asks from 1.25 and the step
//     was undone; at 42 °C it walked 백양로 at 40 frames a second at 1.5 and 43 at 1.0, and the step came where it fell
//     to 34 - 36 (28.0 -> 24.8 ms, kept). A cool one draws 60 at either and never steps (docs/tech/성능.md 「성능: 폰의 텍스처
//     메모리 · 자동 배율」)
//   - the next full window is the test: unless it is faster than before (under x GAIN), the step is undone and the
//     scale left alone from then on (the pixels were not the limit: the CPU is, or the screen is held to 30
//     frames a second to save power); else it stays, and the watch goes on
//   - never back up by itself: a view that had to come down would only swing between the two
const WINDOW = 2500, GAIN = 0.9, WAIT = 5000;
// what each kind of device goes by. mobile: phones and tablets (main.js MOBILE)
export const scaleRules = (mobile) => (mobile
  ? { slow: 28, steps: [1] }
  : { slow: 28, steps: [1.25, 1, 0.75] });
// frames come on the screen's beat (16.7, 33.3 ms ...): the median of a window is one beat or the next, so the window's
// measure is the mean of its frames but the slowest tenth (a cell coming in, a collection)
const trimmedMean = (a) => {           // (a: sorted)
  const n = Math.max(1, Math.floor(a.length * 0.9));
  let s = 0;
  for (let i = 0; i < n; i++) s += a[i];
  return s / n;
};

export class AutoScale {
  // start: the scale the page begins with; rules: scaleRules() (slow: ms a frame, steps: the scales below start it may
  // go to); apply(scale): sets it; told(scale): after a step that stayed
  constructor(start, { slow, steps }, apply, told = () => {}) {
    this.slowMs = slow;
    this.levels = [start, ...steps.filter((v) => v < start - 0.05)];
    this.i = 0;
    this.apply = apply;
    this.told = told;
    this.dts = [];
    this.span = 0;          // ms in the window so far
    this.slow = 0;          // slow windows in a row
    this.test = null;       // the window's measure before a step being tried
    this.skip = 0;          // windows left out (the first after the walk begins or a step: the resize, the history)
    this.done = this.levels.length < 2;
    this.last = 0;
    this.since = 0;         // ms watched since the walk went on
    this.log = [];          // [seconds watched, ms a frame, scale]: for the tools (window.__y97.autoScale)
  }
  get scale() { return this.levels[this.i]; }
  frame(on, now = performance.now()) {
    if (this.done) return;
    const dt = now - this.last;
    this.last = now;
    if (!on || dt > 500) { this.dts.length = 0; this.span = 0; if (!on) { this.slow = 0; this.since = 0; } return; }
    this.since += dt;
    if (this.since < WAIT) return;                    // (the walk just begun: its cells and shaders still coming)
    this.dts.push(dt);
    this.span += dt;
    if (this.span < WINDOW) return;
    this.dts.sort((a, b) => a - b);
    const ms = trimmedMean(this.dts);
    this.dts.length = 0;
    this.span = 0;
    this.log.push([Math.round(this.since / 1000), +ms.toFixed(1), this.scale]);
    if (this.skip > 0) { this.skip--; return; }
    if (this.test !== null) {
      if (ms > this.test * GAIN) {                   // no faster: back, and no more
        this.i--;
        this.apply(this.scale);
        this.done = true;
      } else {
        this.told(this.scale);
        if (this.i === this.levels.length - 1) this.done = true;
      }
      this.test = null;
      this.slow = 0;
      return;
    }
    if (ms <= this.slowMs) { this.slow = 0; return; }
    if (++this.slow < 2) return;
    this.test = ms;
    this.i++;
    this.apply(this.scale);
    this.skip = 1;
  }
}
