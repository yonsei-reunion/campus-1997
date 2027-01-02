// 대강당 앞마당의 두 경기, 농구 시합(pickup.js)과 족구(jokgu.js)가 함께 쓰는 것: 두 팀의 이름 · 색과 윗옷, 소리(공 · 호루라기), 코트 좌표와 화면 글(외침 · 알림 · 도움말), 움직이는 키와 폰의 가상 스틱, 선수 고르는 창을 여닫기와 그 얼굴. 경기마다 다른 것(규칙 · 공 · 선수의
// 판단 · 동작 · 카메라)은 저마다의 파일에 있다. 모양은 courtgame.css (두 경기의 창 · 점수판 · 버튼)
import * as THREE from 'three';
import { nameOf } from './characters.js';
import { ROSTER, IDS } from './pickuprules.js';
import './courtgame.css';

const UP = new THREE.Vector3(0, 1, 0), _w = new THREE.Vector3();
export const TEAMS = [{ name: '청팀', vest: '#1c3f94', css: 'blue' }, { name: '백팀', vest: '#f1eee4', css: 'white' }];
// the keys that move you (what the others do is each game's own: wireKeys)
const MOVE = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'] };
// the parts of each model's top (its materials' names: blender/characters.py), worn in the team's colour
// (`/top`: that material without the trousers of it, characters.js dressed: the professor's suit is one material)
export const TOPS = { p01: ['LightBrown'], p02: ['Check', 'LightGreen'], p03: ['Purple'], p04: ['Purple'], p05: ['LightBrown', 'Stripe', 'Stripe2'], p06: ['Suit'],
  p07: ['Suit/top'], p08: ['Worker_Vest'], p09: ['White'], p13: ['Black'], p15: ['LimeGreen', 'Stripe'], p16: ['Green', 'LightGreen'] };

// ---------------------------------------------------------------- sounds (the game's own, not through the walk's
// master: that is turned down as in any interior)
export class CourtSfx {
  constructor(sound) { this.s = sound; this.g = null; }
  get out() {
    const s = this.s;
    if (!s?.ctx || s.ctx.state !== 'running') return null;
    if (!this.g) {
      this.g = s._gain(0.9); this.g.connect(s.ctx.destination);
      this.opened();
    }
    this.g.gain.value = s.on ? 0.9 : 0;
    return this.g;
  }
  opened() {}        // (the first sound: what a game wants made ahead)
  bounce(k = 1) {
    const o = this.out; if (!o) return;
    this.s._tone(o, { f: 210, f1: 95, gain: 0.32 * k, attack: 0.002, decay: 0.11 });
    this.s._burst(o, { f: 1400, q: 0.7, gain: 0.16 * k, attack: 0.001, decay: 0.025 });
  }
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

// F (the court's frame): o its middle on the ground, ex along it, ey across it (unit, world). A game has its own begin,
// stop, state, paused, resultsOpen, keys (a Set), in, stick, prefs, hero and elements (pickEl, touchEl, callsEl, el)
export class CourtGame {
  constructor(o) { this.o = o; }
  // court (X along it from the south stand to the north one, Y across towards 백양로, Z up) to the world
  world(x, y, z, out = new THREE.Vector3()) {
    const F = this.F;
    return out.copy(F.o).addScaledVector(F.ex, x).addScaledVector(F.ey, y).addScaledVector(UP, z);
  }
  court(v) { const F = this.F, dx = v.x - F.o.x, dz = v.z - F.o.z; return { x: dx * F.ex.x + dz * F.ex.z, y: dx * F.ey.x + dz * F.ey.z, z: v.y - F.o.y }; }
  // a holder's rotation.y facing along the court's angle a (cos a along X, sin a along Y)
  yawOf(a) { const F = this.F, c = Math.cos(a), s = Math.sin(a); return Math.atan2(F.ex.x * c + F.ey.x * s, F.ex.z * c + F.ey.z * s); }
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
  // the way you push: the keys, or the stick while a finger is on it
  readInput() {
    const I = this.in, K = this.keys, on = (list) => list.some((c) => K.has(c));
    let x = (on(MOVE.right) ? 1 : 0) - (on(MOVE.left) ? 1 : 0), y = (on(MOVE.up) ? 1 : 0) - (on(MOVE.down) ? 1 : 0);
    if (this.stick.id !== null) { x = this.stick.x; y = this.stick.y; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    I.x = x; I.y = y;
  }
  // keys: { what: [codes] } beside the ones that move you; press(what, down) as the first of a list goes down and the
  // last is let go. Esc closes the picker and the results, and a field being written in keeps its keys
  wireKeys(keys, press) {
    const all = [...Object.values(keys), ...Object.values(MOVE)], which = (c) => Object.keys(keys).find((k) => keys[k].includes(c));
    addEventListener('keydown', (e) => {
      if (this.pickOpen) { if (e.code === 'Escape') { e.preventDefault(); this.closePicker(); } return; }
      if (this.resultsOpen) { if (e.code === 'Escape') this.stop(); return; }
      if (this.state !== 'play' || this.paused || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const c = e.code;
      if (all.some((l) => l.includes(c))) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(c);
      const w = which(c);
      if (w) press(w, true);
    });
    addEventListener('keyup', (e) => {
      if (!this.keys.delete(e.code)) return;
      const w = which(e.code);
      if (w && !keys[w].some((c) => this.keys.has(c))) press(w, false);
    });
  }
  // fingers: the left of the screen is the stick
  wireStick() {
    const pad = this.touchEl.querySelector('.pad'), knob = pad.querySelector('i'), S = this.stick;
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
  }
  // the picker. Each game's own: deal() (the teams for this.hero, drawn: a new deal each time, or the last one kept) and
  // faceNote(id) (what stands under a name)
  openPicker() {
    if (this.state !== 'off' || this.pickOpen) return;
    // (the one you walk as, again when you walk as someone else since the last time: else the one picked here before)
    const walking = this.o.hero?.();
    if (ROSTER[walking] && walking !== this.walked) this.hero = walking;
    else if (!ROSTER[this.hero]) this.hero = ROSTER[this.prefs.hero] ? this.prefs.hero : 'p04';   // (족구 keeps no hero in its prefs)
    this.walked = walking;
    this.pickOpen = true;
    this.pickEl.querySelector('.heroes').innerHTML = IDS.map((id) => `<button type="button" data-id="${id}"><canvas width="96" height="96"></canvas><b>${nameOf(id)}</b>${this.faceNote(id)}</button>`).join('');
    for (const id of IDS) this.drawFace(id);
    this.deal();
    this.pickEl.hidden = false;
    this.pickEl.querySelector('.go').focus({ preventScroll: true });
  }
  faceNote() { return ''; }
  closePicker(keep = false) {
    if (!this.pickOpen) return;
    this.pickOpen = false;
    this.pickEl.hidden = true;
    if (!keep) this.o.onPickClosed?.();
  }
  // a face of the picker, from the page's portrait of them (again when one comes in late: main.js draws those who
  // are nobody to walk as when the game is first asked for)
  drawFace(id) {
    const c = this.pickEl?.querySelector(`.heroes button[data-id=${id}] canvas`), src = this.o.portrait?.(id);
    try { if (c && src?.width) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height); } } catch { /* blank */ }
  }
}
