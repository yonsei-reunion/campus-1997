// 당구 한 경기: casual-games 의 billiards/js/main.js 를 옮긴 것. 규칙(game.js) · 물리(physics.js) · 컴퓨터(ai.js)와 당구대
// 그림(view.js)을 잇고, HUD(점수판 · 세기 막대 · 회전 · 메뉴 카드)와 조준 입력을 맡는다. 독수리당구장(src/poolhall.js)에서
// 대 앞에서 「당구 치기」를 누르면 그 대 하나로 시작한다. 종목은 대가 정한다(중대 4구 · 대대 3쿠션 · 포켓볼).
// 미니 게임 목록의 「당구」로 왔을 때만 메뉴 카드에 「종목」 줄이 있고, 고르면 poolhall.js 가 그 종목의 빈 대로 옮긴다(kinds · onKind).
//
// 조준: 당구대를 누르면 그곳을 겨누고, 끌면 수구를 중심으로 천천히 돈다(큐 시점에서는 좌우로 끈다).
// 세기: 오른쪽 막대를 아래로 당긴 만큼 세지고, 놓으면 친다. 회전: 왼쪽 아래 공에서 큐 끝이 닿을 자리를 고른다.
// 카메라 · 키: poolhall.js 가 매 프레임 placeCamera, 키는 main.js 가 key(e) 에 먼저 넘긴다.
import * as THREE from 'three';
import { BilliardsGame } from './game.js';
import { VARIANTS, VARIANT_IDS, LEVEL_IDS } from './variants.js';
import { Simulation } from './physics.js';
import { think, perturb, LEVELS } from './ai.js';
import { shortGuide, longGuide } from './guide.js';
import { legalFirst } from './rules.js';
import './billiards.css';

const MIN_SPEED = 0.15;
const KEY_TURN = (0.5 * Math.PI) / 180;
const FINE_TURN = (0.05 * Math.PI) / 180;
const DRAG_SLOP = 7;
const POOL_GROUP_COLOR = { solid: '#d4251c', stripe: '#1d4fbf' };
const SETTINGS_KEY = 'y97-billiards';
const RECORD_KEY = 'y97-billiards-records';

const NAMES = { fourball: '4구', threecushion: '3쿠션', eightball: '포켓볼' };
const LEADS = {
  fourball: '내 수구로 빨간 공 두 개를 모두 맞히면 1점. 상대 수구에 닿으면 파울입니다.',
  threecushion: '두 번째 공에 닿기 전에 쿠션을 세 번 이상 맞히고 두 공을 모두 맞히면 1점입니다.',
  eightball: '단색이나 줄무늬 중 내 무리를 모두 넣은 뒤 8번 공을 넣으면 한 판을 이깁니다.',
};
const RULES = {
  fourball: '흰 공(1P)과 노란 공(2P)이 각자의 수구입니다. 내 수구가 빨간 공 두 개에 모두 닿으면 1점을 얻고 한 번 더 칩니다. 하나만 맞히거나 아무것도 못 맞히면 차례가 넘어갑니다. 내 수구가 상대 수구에 닿으면 파울로 1점을 잃습니다(0점 아래로는 내려가지 않습니다). 목표 점수에 먼저 닿으면 이깁니다.',
  threecushion: '흰 공(1P)과 노란 공(2P)이 각자의 수구이고, 목적구는 빨간 공과 상대 수구입니다. 내 수구가 두 번째 목적구에 닿기 전까지 쿠션에 세 번 이상 닿으면 1점을 얻고 한 번 더 칩니다. 쿠션은 공을 맞히기 전이든 뒤든 상관없습니다. 감점은 없습니다.',
  eightball: '첫 샷은 브레이크입니다. 수구를 왼쪽 1/4 선 뒤 아무 데나 놓고 칩니다. 브레이크 뒤에 처음 공을 넣은 사람이 그 무리(단색 1~7 / 줄무늬 9~15)를 갖습니다. 내 공을 넣으면 계속 칩니다. 파울(수구가 빠짐 · 아무 공도 못 맞힘 · 내 무리가 아닌 공을 먼저 맞힘 · 맞힌 뒤 어떤 공도 쿠션에 닿지 않음)이면 상대가 수구를 아무 데나 옮겨 놓고 칩니다. 내 무리를 다 넣고 8번을 넣으면 이깁니다. 그 전에 8번을 넣거나, 8번을 넣으면서 파울하면 집니다.',
};
const LEVEL_NAMES = { easy: '쉬움', normal: '보통', hard: '어려움' };
const FOULS = { scratch: '스크래치! 수구가 빠졌어요', noHit: '파울: 아무 공도 못 맞혔어요', wrongBall: '파울: 다른 공을 먼저 맞혔어요', noRail: '파울: 맞힌 뒤 쿠션에 닿은 공이 없어요' };
const GROUPS = { solid: '단색', stripe: '줄무늬' };
const HINTS = {
  aim: '끌어서 조준 · 오른쪽 막대를 당겨 치기', aimKeys: '← → 조준 · ↑ ↓ 세기 · Space 치기',
  hand: '볼 인 핸드: 수구를 끌어 옮길 수 있어요', breakHand: '브레이크: 왼쪽 선 뒤로 수구를 옮길 수 있어요',
  thinking: '생각하는 중…', cpuAim: '겨누는 중…', roll: '누르면 빨리 감기', fast: '빨리 감는 중 · 누르면 보통 속도',
};

const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* (저장하지 못해도 이번 판은 된다) */ } };
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (k) => k * k * (3 - 2 * k);
const damp = (k, dt) => 1 - Math.exp(-k * dt);

function loadSettings() {
  const d = read(SETTINGS_KEY) ?? {};
  const pick = (v, list, f) => (list.includes(v) ? v : f);
  const targets = {};
  for (const [id, v] of Object.entries(VARIANTS)) targets[id] = pick(d.targets?.[id], v.targets, v.defaultTarget);
  return {
    opponent: pick(d.opponent, ['cpu', 'friend'], 'cpu'), level: pick(d.level, LEVEL_IDS, 'normal'), targets,
    guide: pick(d.guide, ['long', 'short'], 'long'), camera: pick(d.camera, ['top', 'cue'], 'top'),
    variant: pick(d.variant, VARIANT_IDS, 'fourball'),      // (마지막에 친 종목: 미니 게임 목록의 「당구」가 이 종목의 대에서 연다)
  };
}
export const lastVariant = () => loadSettings().variant;
// 컴퓨터와 둔 전적: 종목 · 실력마다 { wins, losses, bestRun }
export function loadRecords() {
  const d = read(RECORD_KEY), out = {};
  if (!d || typeof d !== 'object') return out;
  for (const [k, r] of Object.entries(d)) {
    if (r && isInt(r.wins, 0, 1e6) && isInt(r.losses, 0, 1e6) && isInt(r.bestRun, 0, 1e4)) out[k] = r;
  }
  return out;
}

// 소리: 게임의 소리(src/audio.js)의 합성 도구로 만든다(파일 없음). 공끼리는 높고 짧은 「딱」, 쿠션은 낮은 「퉁」, 큐는 나무
// 「톡」, 포켓은 「쿵 · 드르륵」. 공의 화면 위치로 좌우를 나눈다. 실내는 바깥 소리를 줄여 두므로(hush) 그만큼 키운다
export class Sfx {
  constructor(sound, hush) {
    this.s = sound;
    this.k = 1 / Math.max(0.1, hush);
    this.voices = [];
  }
  out(pan) {
    const s = this.s, ctx = s?.ctx;
    if (!ctx || ctx.state !== 'running' || !s.master) return null;
    const g = ctx.createGain();
    g.gain.value = this.k;
    let n = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); n = p; }
    n.connect(s.master);
    setTimeout(() => { try { g.disconnect(); if (n !== g) n.disconnect(); } catch { /* */ } }, 1500);
    return g;
  }
  impact(type, speed, pan = 0) {
    const ctx = this.s?.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    this.voices = this.voices.filter((t) => now - t < 0.12);
    if (this.voices.length >= 8 && type !== 'strike') return;
    const o = this.out(pan);
    if (!o) return;
    const s = this.s, t0 = now;
    if (type === 'strike') {
      const k = Math.min(1, speed / 6);
      s._tone(o, { at: t0, type: 'triangle', f: 980 - 200 * k, f1: 620, gain: 0.12 + 0.2 * k, attack: 0.001, decay: 0.05 });
      s._burst(o, { at: t0, f: 2400, q: 1.6, gain: 0.1 + 0.18 * k, attack: 0.001, decay: 0.02 });
    } else if (type === 'hit') {
      if (speed < 0.03) return;
      const k = Math.min(1, speed / 4), v = 0.05 + 0.3 * Math.sqrt(k), f = 3000 + Math.random() * 500 - 400 * k;
      s._tone(o, { at: t0, f, f1: f * 0.92, gain: v, attack: 0.0008, decay: 0.045 });
      s._tone(o, { at: t0, f: f * 0.55, gain: v * 0.45, attack: 0.0008, decay: 0.03 });
      s._burst(o, { at: t0, f: 6200, q: 1.1, gain: v * 0.8, attack: 0.0005, decay: 0.012 });
    } else if (type === 'cushion') {
      if (speed < 0.08) return;
      const k = Math.min(1, speed / 3.5);
      s._tone(o, { at: t0, f: 190, f1: 120, gain: 0.08 + 0.28 * k, attack: 0.002, decay: 0.09 });
      s._burst(o, { at: t0, f: 520, q: 0.8, gain: 0.05 + 0.16 * k, attack: 0.002, decay: 0.05, pink: true });
    } else if (type === 'pocket') {
      s._tone(o, { at: t0, f: 150, f1: 90, gain: 0.3, attack: 0.002, decay: 0.12 });
      for (let i = 1; i < 4; i++) s._tone(o, { at: t0 + 0.07 * i, f: 400 + 80 * i, gain: 0.06, attack: 0.001, decay: 0.03 });
    } else return;
    this.voices.push(now);
  }
  // 득점 · 파울 · 차례 · 이김 · 짐: 짧은 음
  cue(what, up = 0) {
    const o = this.out(0);
    if (!o) return;
    const s = this.s, t0 = s.ctx.currentTime, r = 1 + up;
    const notes = { score: [[880, 0], [1320, 0.08]], turn: [[660, 0]], foul: [[220, 0], [165, 0.12]], win: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3]], lose: [[392, 0], [330, 0.14], [262, 0.28]] }[what];
    for (const [f, d] of notes ?? []) s._tone(o, { at: t0 + d, type: what === 'foul' ? 'square' : 'sine', f: f * r, gain: what === 'foul' ? 0.035 : 0.09, attack: 0.005, hold: 0.05, decay: 0.22 });
  }
}

const HTML = `<div class="top"><button type="button" class="quit">그만 치기</button>
  <div class="versus" hidden><div class="pl" data-player="0"><i class="ball"></i><span class="name"></span><b class="score">0</b><small class="group"></small></div>
  <span class="goal"></span><div class="pl" data-player="1"><i class="ball"></i><span class="name"></span><b class="score">0</b><small class="group"></small></div></div></div>
  <p class="turn" hidden><b class="tn"></b><span class="th"></span></p>
  <div class="glow" hidden></div>
  <div class="power" hidden><div class="track" role="slider" aria-label="세기" aria-valuemin="0" aria-valuemax="100" tabindex="-1">
    <div class="fill"></div><div class="mark"></div><span class="grip">당겨서 치기</span></div></div>
  <div class="bar" hidden>
    <div class="spin" title="회전: 수구의 어디를 칠지 누르세요 (W A S D, X 가운데)"><div class="spin-ball" role="group" aria-label="회전"><i class="dot"></i></div></div>
    <div class="fine"><button type="button" class="left" title="왼쪽으로 조금 (←, Shift 는 더 조금)" aria-label="왼쪽으로 조금">◀</button>
    <button type="button" class="right" title="오른쪽으로 조금 (→, Shift 는 더 조금)" aria-label="오른쪽으로 조금">▶</button></div>
    <button type="button" class="shoot" title="표시된 세기로 치기 (Space, ↑↓ 로 세기)">치기</button>
    <button type="button" class="cam" title="시점 바꾸기 (C)">위에서</button>
    <button type="button" class="menu" title="메뉴 (Esc)">메뉴</button></div>
  <div class="toast"></div>
  <div class="card-wrap menu-card" hidden><div class="card" role="dialog" aria-label="당구">
    <h2></h2><p class="lead"></p>
    <div class="row kd" hidden><span>종목</span><div class="seg kind"></div></div>
    <div class="row"><span>상대</span><div class="seg opp"></div></div>
    <div class="row lv"><span>컴퓨터 실력</span><div class="seg level"></div></div>
    <div class="row"><span class="tl">목표 점수</span><div class="seg target"></div></div>
    <div class="row"><span>보조선</span><div class="seg guide"></div></div>
    <p class="rec"></p>
    <details class="help"><summary>규칙 · 조작법</summary><p class="rules"></p>
      <dl><dt>누르기 · 끌기</dt><dd>누른 곳을 겨누고, 끌면 수구를 중심으로 천천히 돌립니다</dd>
      <dt>오른쪽 막대</dt><dd>아래로 당긴 만큼 세게, 놓으면 칩니다</dd>
      <dt>왼쪽 아래 공</dt><dd>큐로 칠 자리 (위: 밀어치기, 아래: 끌어치기, 옆: 회전)</dd>
      <dt>← → · ↑ ↓ · Space</dt><dd>조준(Shift 는 미세) · 세기 · 치기</dd>
      <dt>W A S D · X · C · Esc</dt><dd>회전 · 회전 없애기 · 시점 · 메뉴</dd></dl></details>
    <div class="btns"><button type="button" class="go">시작 <kbd>Enter</kbd></button><button type="button" class="resume" hidden>이어서 치기</button><button type="button" class="leave">그만 치기</button></div></div></div>
  <div class="card-wrap result-card" hidden><div class="card" role="dialog" aria-label="경기 결과">
    <h2 class="rt"></h2><p class="big"></p><p class="rd"></p><p class="rec"></p>
    <div class="btns"><button type="button" class="again">한 판 더 <kbd>Enter</kbd></button><button type="button" class="look">당구대 보기</button><button type="button" class="set">설정 바꾸기</button><button type="button" class="leave">그만 치기</button></div></div></div>`;

export class Match {
  // view: view.js BilliardTable (이 경기의 대), camera · dom: 게임의 카메라와 캔버스, sound: src/audio.js Sound, hush: 실내의
  // 바깥 소리 줄임(poolhall.js), say: 알림(main.js ui.toast), onQuit: 그만 치기
  // kinds: 메뉴에서 고를 수 있는 종목 [[id, 대 이름], …] (없으면 「종목」 줄이 없다), onKind(id): 다른 종목을 골랐을 때
  constructor({ view, camera, dom, sound, hush = 1, mobile = false, onQuit, maxH = 1.6, label = '', kinds = null, onKind = null }) {
    Object.assign(this, { view, camera, dom, mobile, onQuit, maxH, label, kinds, onKind });
    this.variant = view.variant;
    this.sfx = new Sfx(sound, hush);
    this.settings = loadSettings();
    this.game = null;
    this.match = null;
    this.state = 'menu';    // menu | aim | cpu | roll | wait | done
    this.starter = 0;
    this.aim = { angle: 0, power: 0, keyPower: 0.45, side: 0, vert: 0 };
    this.pull = this.drag = this.cpu = this.hold = null;
    this.timers = [];
    this.guideDirty = false;
    this.guideAt = 0;
    this.cushionCount = 0;
    this.camState = null;
    this.saved = { fov: camera.fov, up: camera.up.clone() };
    view.makeCue();
    view.onEvents = (events) => this.onEvents(events);
    view.onShotEnd = (sim) => this.onShotEnd(sim);
    this.build();
    document.body.classList.add('billiards');
    this.openMenu();
  }

  // ---------------------------------------------------------------- DOM
  build() {
    const el = this.el = document.createElement('div');
    el.id = 'billiards';
    el.innerHTML = HTML;
    document.body.appendChild(el);
    const q = (s) => el.querySelector(s);
    this.q = q;
    this.off = [];
    const on = (t, type, fn, opt) => { t.addEventListener(type, fn, opt); this.off.push(() => t.removeEventListener(type, fn, opt)); };
    const click = (s, fn) => on(q(s), 'click', (e) => { e.stopPropagation(); e.currentTarget.blur(); fn(); });
    click('.top .quit', () => this.quit());
    click('.bar .shoot', () => this.shoot(this.aim.keyPower));
    click('.bar .cam', () => this.toggleCamera());
    click('.bar .menu', () => this.openMenu());
    click('.menu-card .go', () => this.start());
    click('.menu-card .resume', () => this.resume());
    click('.menu-card .leave', () => this.quit());
    click('.result-card .again', () => this.again());
    click('.result-card .look', () => { this.show('.result-card', false); });
    click('.result-card .set', () => this.openMenu());
    click('.result-card .leave', () => this.quit());
    // 캔버스: 조준 · 수구 옮기기 · 빨리 감기
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) on(this.dom, type, (e) => this.onPointer(type, e));
    // 세기 막대: 누른 자리에서 아래로 당긴 만큼
    const track = this.track = q('.track');
    on(track, 'pointerdown', (e) => {
      if (this.state !== 'aim') return;
      track.setPointerCapture(e.pointerId);
      this.pull = { id: e.pointerId, y0: e.clientY };
      track.classList.add('pulling');
      e.preventDefault();
    });
    on(track, 'pointermove', (e) => {
      if (!this.pull || this.pull.id !== e.pointerId) return;
      const height = track.getBoundingClientRect().height;
      this.aim.power = Math.min(1, Math.max(0, (e.clientY - this.pull.y0) / (height * 0.85)));
      this.updatePower();
      this.showAim();
    });
    on(track, 'pointerup', (e) => {
      if (!this.pull || this.pull.id !== e.pointerId) return;
      this.pull = null;
      track.classList.remove('pulling');
      const power = this.aim.power;
      if (power >= 0.02) { this.aim.keyPower = power; this.shoot(power); } else { this.aim.power = 0; this.updatePower(); this.showAim(); }
    });
    on(track, 'pointercancel', (e) => {
      if (!this.pull || this.pull.id !== e.pointerId) return;
      this.pull = null;
      this.aim.power = 0;
      track.classList.remove('pulling');
      this.updatePower();
      this.showAim();
    });
    // 회전: 공 그림에서 누른 자리
    const spinBall = q('.spin-ball');
    let spinning = null;
    const setSpinFrom = (e) => {
      const rect = spinBall.getBoundingClientRect();
      let x = (e.clientX - (rect.left + rect.width / 2)) / (rect.width * 0.32);
      let y = -(e.clientY - (rect.top + rect.height / 2)) / (rect.height * 0.32);
      const r = Math.hypot(x, y);
      if (r > 1) { x /= r; y /= r; }
      if (r < 0.15) x = y = 0;
      this.setSpin(x, y);
    };
    on(spinBall, 'pointerdown', (e) => { if (this.state !== 'aim') return; spinBall.setPointerCapture(e.pointerId); spinning = e.pointerId; setSpinFrom(e); });
    on(spinBall, 'pointermove', (e) => { if (spinning === e.pointerId) setSpinFrom(e); });
    on(spinBall, 'pointerup', () => (spinning = null));
    on(spinBall, 'pointercancel', () => (spinning = null));
    // ◀ ▶: 누르고 있으면 점점 빨리 돈다
    for (const [s, dir] of [['.fine .left', 1], ['.fine .right', -1]]) {
      const b = q(s);
      on(b, 'pointerdown', (e) => {
        if (this.state !== 'aim') return;
        b.setPointerCapture(e.pointerId);
        this.hold = { dir, t: 0 };
        this.setAngle(this.aim.angle + dir * FINE_TURN * 2);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(b, type, () => (this.hold = null));
      on(b, 'click', (e) => { e.stopPropagation(); if (e.detail === 0 && this.state === 'aim') this.setAngle(this.aim.angle + dir * KEY_TURN); });
    }
    const ro = new ResizeObserver(() => this.updateInsets());
    for (const s of ['.top', '.bar']) ro.observe(q(s));
    this.off.push(() => ro.disconnect());
    on(window, 'resize', () => this.updateInsets());
  }
  show(sel, v) { this.q(sel).hidden = !v; }
  toast(text, tone = '') {
    const t = this.q('.toast');
    t.textContent = text;
    t.dataset.tone = tone;
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
  }
  seg(sel, list, on, pick) {
    const box = this.q(sel);
    box.innerHTML = list.map(([v, name, sub]) => `<button type="button" data-v="${v}" class="${String(v) === String(on) ? 'on' : ''}">${name}${sub ? `<small>${sub}</small>` : ''}</button>`).join('');
    box.querySelectorAll('button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); pick(b.dataset.v); }));
  }

  // ---------------------------------------------------------------- 메뉴
  get v() { return this.variant; }
  isCpu(p) { return this.match?.opponent === 'cpu' && p === 1; }
  nameOf(p) { return this.match?.opponent === 'cpu' ? (p === 0 ? '나' : '컴퓨터') : `플레이어 ${p + 1}`; }
  speedOf(power) { return MIN_SPEED + power * (this.v.maxSpeed - MIN_SPEED); }
  powerOf(speed) { return Math.min(1, Math.max(0, (speed - MIN_SPEED) / (this.v.maxSpeed - MIN_SPEED))); }
  after(seconds, fn) { this.timers.push({ t: seconds, fn }); }

  renderMenu() {
    const v = this.v, S = this.settings, pool = v.kind === 'pool', id = v.id;
    this.q('.menu-card h2').textContent = `${this.label}${NAMES[id]}`;
    this.q('.menu-card .lead').textContent = LEADS[id];
    this.q('.menu-card .rules').textContent = RULES[id];
    const save = () => { write(SETTINGS_KEY, this.settings); this.renderMenu(); };
    const kinds = this.onKind && this.kinds?.length > 1 ? this.kinds : null;
    this.q('.menu-card .kd').hidden = !kinds;
    if (kinds) this.seg('.seg.kind', kinds.map(([k, table]) => [k, NAMES[k], table]), id, (k) => {
      if (k === id) return;
      S.variant = k;
      write(SETTINGS_KEY, S);
      this.onKind(k);
    });
    this.seg('.seg.opp', [['cpu', '컴퓨터', '혼자서 1:1'], ['friend', '2인 대전', '한 기기로 번갈아']], S.opponent, (o) => { S.opponent = o; save(); });
    this.q('.menu-card .lv').hidden = S.opponent !== 'cpu';
    this.seg('.seg.level', LEVEL_IDS.map((l) => [l, LEVEL_NAMES[l]]), S.level, (l) => { S.level = l; save(); });
    this.q('.menu-card .tl').textContent = pool ? '먼저 이길 판 수' : '목표 점수';
    this.seg('.seg.target', v.targets.map((n) => [n, pool ? `${n}판` : `${n}점`, pool ? `${n}판 선승` : id === 'fourball' ? `다마 ${n * 10}` : '']), S.targets[id], (n) => { S.targets[id] = +n; save(); });
    this.seg('.seg.guide', [['long', '길게', '세기 · 회전대로 쳐 본 길'], ['short', '짧게', '처음 닿는 곳까지']], S.guide, (g) => { S.guide = g; save(); });
    const r = loadRecords()[`${id}-${S.level}`];
    this.q('.menu-card .rec').textContent = S.opponent === 'cpu'
      ? (r ? `컴퓨터(${LEVEL_NAMES[S.level]})와: ${r.wins}승 ${r.losses}패 · 하이런 ${r.bestRun}` : '아직 전적이 없어요')
      : '득점하면 한 번 더, 못 하면 상대 차례';
  }
  openMenu() {
    if (this.state === 'roll') this.view.finishNow();
    const inGame = !!this.game && !this.game.over && this.state !== 'menu';
    this.menuFrom = inGame ? this.state : null;
    this.q('.menu-card .resume').hidden = !inGame;
    this.cancelInput();
    this.state = 'menu';
    this.show('.menu-card', true);
    this.show('.result-card', false);
    this.updateChrome();
    this.renderMenu();
    if (!this.game) {
      const preview = new BilliardsGame({ variant: this.v.id });
      this.view.setBalls(preview.balls);
      this.view.setAim({ cue: 0, angle: 0, visible: false });
    }
    this.q('.menu-card .go').focus({ preventScroll: true });
  }
  resume() {
    const from = this.menuFrom;
    if (!this.game || this.game.over || !from) return this.start();
    this.show('.menu-card', false);
    this.menuFrom = null;
    this.view.setBalls(this.game.balls);
    if (from === 'aim') {
      this.state = 'aim';
      this.updateChrome();
      this.updateTurn(this.game.ballInHand ? 'hand' : this.mobile ? 'aim' : 'aimKeys');
      this.showAim();
    } else if (from === 'cpu') this.prepareTurn();
    else {
      this.state = 'wait';
      this.updateChrome();
      this.updateTurn('');
      if (!this.timers.length) this.prepareTurn();
    }
  }
  start() {
    this.settings.variant = this.v.id;
    write(SETTINGS_KEY, this.settings);
    this.starter = 0;
    this.newGame();
  }
  newGame() {
    const S = this.settings;
    this.match = { opponent: S.opponent, level: S.level };
    this.timers = [];
    this.game = new BilliardsGame({ variant: this.v.id, target: S.targets[this.v.id], first: this.starter });
    this.view.setBalls(this.game.balls);
    this.show('.menu-card', false);
    this.show('.result-card', false);
    this.menuFrom = null;
    this.q('.goal').textContent = this.game.pool ? `${this.game.target}판 선승` : `${this.game.target}점 승부`;
    for (const p of [0, 1]) this.q(`.pl[data-player="${p}"] .name`).textContent = this.nameOf(p);
    this.prepareTurn();
    this.toast(`${this.nameOf(this.game.current)} 차례`, `p${this.game.current}`);
  }
  again() { this.starter = 1 - this.starter; this.newGame(); }

  // ---------------------------------------------------------------- 차례
  defaultAngle() {
    const g = this.game, cue = g.balls[g.cue];
    let targets;
    if (g.pool) {
      const onTable = g.onTable(), group = g.groups[g.current];
      targets = onTable.filter((n) => legalFirst(n, { group, isBreak: g.isBreak, onTable }));
    } else targets = this.v.id === 'fourball' ? [2, 3] : [2, 1 - g.cue];
    let best = null;
    for (const id of targets) {
      const b = g.balls[id];
      if (!b.on) continue;
      const d = Math.hypot(b.x - cue.x, b.y - cue.y);
      if (!best || d < best.d) best = { d, angle: Math.atan2(b.y - cue.y, b.x - cue.x) };
    }
    return best ? best.angle : this.aim.angle;
  }
  prepareTurn() {
    const g = this.game;
    if (!g || g.over) return;
    const human = !this.isCpu(g.current);
    this.state = human ? 'aim' : 'cpu';
    Object.assign(this.aim, { side: 0, vert: 0, power: 0, angle: this.defaultAngle() });
    this.view.setBalls(g.balls);
    this.updateSpin();
    this.updatePower();
    this.updateHud();
    this.updateChrome();
    this.showAim();
    if (human) this.updateTurn(g.ballInHand ? (g.isBreak ? 'breakHand' : 'hand') : this.mobile ? 'aim' : 'aimKeys');
    else {
      this.view.setGuide(null);
      this.updateTurn('thinking');
      this.cpu = { thinking: think(g, LEVELS[this.match.level], Math.random), elapsed: 0, plan: null, phase: 'think', t: 0 };
    }
  }
  showAim() {
    const g = this.game;
    if (!g) return;
    const { angle, power, side, vert } = this.aim;
    this.view.setAim({ cue: g.cue, angle, power, side, vert, visible: true });
    this.view.setPlacement(this.state === 'aim' && g.ballInHand ? { ...g.balls[g.cue], valid: true } : null);
    this.guideDirty = true;
  }
  currentShot(power = this.aim.power || this.aim.keyPower) {
    return { angle: this.aim.angle, speed: this.speedOf(power), side: this.aim.side, vert: this.aim.vert };
  }
  updateGuide() {
    this.guideDirty = false;
    if (this.state !== 'aim') return this.view.setGuide(null);
    const g = this.game, v = this.v, balls = g.layout();
    let guide;
    if (this.settings.guide === 'long') {
      const o = v.kind === 'pool' ? { balls: 1, after: 0.35, length: 3.5, objectLength: 0.5 } : { balls: 2, length: v.id === 'threecushion' ? 9 : 4, objectLength: 0.3 };
      guide = longGuide(g.table, balls, g.cue, this.currentShot(), o);
    } else guide = shortGuide(g.table, balls, g.cue, this.aim.angle);
    this.view.setGuide(guide);
  }
  shoot(power) {
    if (this.state !== 'aim' || power < 0.02) return;
    this.aim.power = power;
    this.fire(this.currentShot(power));
  }
  fire(shot) {
    this.cancelInput();
    this.state = 'roll';
    const g = this.game, sim = new Simulation(g.table, g.layout());
    sim.strike(g.cue, shot);
    this.view.setAim({ cue: g.cue, angle: shot.angle, power: this.powerOf(shot.speed), side: shot.side, vert: shot.vert, visible: true });
    this.view.shoot(sim);
    this.sfx.impact('strike', shot.speed, 0);
    this.cushionCount = 0;
    this.updateChrome();
    this.updateTurn('roll');
  }
  onEvents(events) {
    const sim = this.view.sim;
    for (const e of events) {
      const b = sim?.balls[e.ball ?? e.a ?? 0];
      this.sfx.impact(e.type, e.speed, b ? this.panOf(b.x, b.y) : 0);
      if (this.v.id === 'threecushion' && e.type === 'cushion' && e.ball === this.game.cue) {
        this.cushionCount++;
        this.q('.turn .th').textContent = `쿠션 ${this.cushionCount}`;
      }
    }
  }
  // 대 위 한 점이 화면의 왼쪽 · 오른쪽 어디쯤인지 (-1 ~ 1)
  panOf(x, y) {
    const w = this.dom.clientWidth || 1, p = this.view.toScreen(x, y, this.camera, w, this.dom.clientHeight || 1);
    return Math.max(-1, Math.min(1, (p.x / w) * 2 - 1)) * 0.6;
  }
  onShotEnd(sim) {
    if (this.state !== 'roll') return;
    const g = this.game, o = g.applyShot({ events: sim.events, balls: sim.snapshot() });
    this.state = 'wait';
    this.view.setBalls(g.balls);
    this.updateHud();
    this.feedback(o);
    if (o.over) this.after(1.4, () => this.finish());
    else if (o.rackOver) {
      this.after(2.2, () => {
        g.nextRack();
        this.view.setBalls(g.balls);
        this.prepareTurn();
        this.toast(`${this.nameOf(g.current)} 브레이크`, `p${g.current}`);
      });
    } else {
      const passed = o.next !== o.player;
      this.after(passed ? 0.9 : 0.5, () => {
        this.prepareTurn();
        if (passed) { this.sfx.cue('turn'); this.toast(`${this.nameOf(g.current)} 차례`, `p${g.current}`); }
      });
    }
  }
  feedback(o) {
    const g = this.game, name = this.nameOf(o.player);
    if (!g.pool) {
      if (o.scored) {
        this.sfx.cue('score', Math.min(0.4, g.runs[o.player] * 0.04));
        this.toast(g.runs[o.player] > 1 ? `${g.runs[o.player]}연속 득점!` : '득점!', 'big');
      } else if (o.foul) {
        this.sfx.cue('foul');
        this.toast(o.points < 0 ? '파울: 상대 공에 닿아 -1점' : '파울: 상대 공에 닿았어요', 'foul');
      } else if (this.v.id === 'threecushion' && o.objects === 2) this.toast(`쿠션 ${o.cushions}번 · 아까워요`);
      return;
    }
    if (o.rackOver) {
      const winner = this.nameOf(o.rackWinner);
      this.sfx.cue(o.lostOnEight ? 'foul' : 'score', o.lostOnEight ? 0 : 0.2);
      this.toast(o.lostOnEight ? `${name} 8번 실수 · ${winner} 승리` : `${winner} 이 판 승리!`, o.lostOnEight ? 'foul' : 'big');
      return;
    }
    if (o.foul) { this.sfx.cue('foul'); this.toast(FOULS[o.foul], 'foul'); }
    else if (o.assigned) { this.sfx.cue('score'); this.toast(`${name}: ${GROUPS[o.assigned]}`, `p${o.player}`); }
    else if (o.respotEight) this.toast('8번 공을 다시 놓습니다');
    else if (o.keepTurn) { this.sfx.cue('score', Math.min(0.4, g.runs[o.player] * 0.04)); this.toast('들어갔다!', 'big'); }
  }
  finish() {
    const g = this.game, [a, b] = g.scores, winner = g.winner, lines = [];
    this.state = 'done';
    let tone = `p${winner}`, title = `${this.nameOf(winner)} 승리!`;
    if (this.match.opponent === 'cpu') {
      const won = winner === 0, key = `${this.v.id}-${this.match.level}`, all = loadRecords(), old = all[key] ?? { wins: 0, losses: 0, bestRun: 0 };
      tone = won ? 'win' : 'lose';
      title = won ? '이겼어요!' : '졌어요';
      const rec = all[key] = { wins: old.wins + (won ? 1 : 0), losses: old.losses + (won ? 0 : 1), bestRun: Math.max(old.bestRun, g.bestRuns[0]) };
      write(RECORD_KEY, all);
      if (g.bestRuns[0] > old.bestRun && !g.pool) lines.push(`새 하이런 ${g.bestRuns[0]}!`);
      lines.push(`컴퓨터(${LEVEL_NAMES[this.match.level]})와: ${rec.wins}승 ${rec.losses}패 · 하이런 ${rec.bestRun}`);
      this.sfx.cue(won ? 'win' : 'lose');
    } else this.sfx.cue('win');
    this.q('.result-card .rt').textContent = title;
    this.q('.result-card').dataset.tone = tone;
    this.q('.result-card .big').textContent = `${a} : ${b}`;
    this.q('.result-card .rd').textContent = `${this.nameOf(0)} : ${this.nameOf(1)}${g.pool ? '' : ` · 하이런 ${g.bestRuns[0]} : ${g.bestRuns[1]}`}`;
    this.q('.result-card .rec').textContent = lines.join(' · ');
    this.toast(title, tone === 'lose' ? 'foul' : 'big');
    this.updateChrome();
    this.after(1.2, () => {
      if (this.state !== 'done') return;
      this.show('.result-card', true);
      this.q('.result-card .again').focus({ preventScroll: true });
    });
  }

  // ---------------------------------------------------------------- HUD
  updateHud() {
    const g = this.game;
    if (!g) return;
    for (const p of [0, 1]) {
      const el = this.q(`.pl[data-player="${p}"]`), ball = el.querySelector('.ball'), group = el.querySelector('.group');
      el.querySelector('.score').textContent = g.scores[p];
      ball.className = 'ball';
      if (g.pool) {
        const gr = g.groups[p];
        if (!gr) { ball.classList.add('none'); group.textContent = ''; continue; }
        ball.style.setProperty('--ball', POOL_GROUP_COLOR[gr]);
        if (gr === 'stripe') ball.classList.add('stripe');
        const left = g.remaining(p).length;
        if (!left) { ball.style.setProperty('--ball', '#141414'); ball.classList.remove('stripe'); }
        group.textContent = left ? `${GROUPS[gr]} ${left}` : '8번';
      } else {
        ball.style.setProperty('--ball', p === 0 ? '#f4f1e6' : '#f4c21c');
        group.textContent = '';
      }
    }
  }
  updateChrome() {
    const playing = !!this.game && this.state !== 'menu', aiming = playing && this.state === 'aim';
    this.show('.versus', playing);
    this.show('.bar', playing);
    this.q('.bar').classList.toggle('locked', !aiming);
    this.show('.power', aiming || (playing && this.state === 'cpu'));
    this.track.classList.toggle('locked', !aiming);
    const player = this.game?.current ?? 0, active = playing && this.state !== 'done';
    for (const p of [0, 1]) this.q(`.pl[data-player="${p}"]`).classList.toggle('active', active && p === player);
    this.show('.glow', active);
    this.q('.glow').dataset.player = player;
    this.q('.bar .cam').textContent = this.settings.camera === 'top' ? '위에서' : '큐 시점';
    if (!active) this.show('.turn', false);
    this.updateInsets();
  }
  updateTurn(hint) {
    if (!this.game || this.state === 'menu' || this.state === 'done') return this.show('.turn', false);
    const banner = this.q('.turn'), player = this.game.current;
    this.show('.turn', true);
    if (banner.dataset.player !== String(player)) { banner.classList.remove('swap'); void banner.offsetWidth; banner.classList.add('swap'); }
    banner.dataset.player = player;
    this.q('.turn .tn').textContent = `${this.nameOf(player)} 차례`;
    this.q('.turn .th').textContent = hint ? HINTS[hint] : '';
    this.updateInsets();
  }
  // HUD 가 가린 가장자리(px): 위에서 본 당구대가 그 사이 가운데에 오게
  updateInsets() {
    const w = innerWidth, h = innerHeight, q = (s) => this.q(s);
    let top = q('.top').getBoundingClientRect().bottom;
    if (!q('.turn').hidden) top = Math.max(top, q('.turn').getBoundingClientRect().bottom);
    const bottom = q('.bar').hidden ? 8 : h - q('.bar').getBoundingClientRect().top;
    const side = this.game && this.state !== 'menu' ? Math.min(w <= 720 ? 54 : 62, w * 0.14) : 8;
    this.insets = { top: top + 4, bottom: bottom + 2, left: side, right: side };
  }

  // ---------------------------------------------------------------- 조준 입력
  cancelInput() {
    this.pull = this.drag = this.hold = null;
    this.track?.classList.remove('pulling');
  }
  setAngle(angle) {
    this.aim.angle = wrap(angle);
    this.showAim();
  }
  ndc(e) {
    const r = this.dom.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  toTable(e) { return this.view.toTable(this.ndc(e), this.camera); }
  onPointer(type, e) {
    const g = this.game;
    if (!g || e.target !== this.dom) return;
    if (this.state === 'roll') {
      if (type === 'pointerdown') {
        this.view.speed = this.view.speed > 1 ? 1 : 3;
        this.q('.turn .th').textContent = HINTS[this.view.speed > 1 ? 'fast' : 'roll'];
      }
      return;
    }
    if (this.state !== 'aim') return;
    const cue = g.balls[g.cue], R = g.table.ballRadius;
    if (type === 'pointerdown') {
      if (this.drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
      this.dom.setPointerCapture?.(e.pointerId);
      const p = this.toTable(e), w = this.dom.clientWidth || 1, h = this.dom.clientHeight || 1;
      const grab = Math.max(2.4 * R, (26 / Math.max(1, this.view.ballPixels(this.camera, w, h))) * R);
      if (g.ballInHand && p && Math.hypot(p.x - cue.x, p.y - cue.y) < grab) { this.drag = { kind: 'place', id: e.pointerId }; return; }
      this.drag = { kind: 'aim', id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, moved: false, polar: p ? Math.atan2(p.y - cue.y, p.x - cue.x) : null };
      return;
    }
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    if (type === 'pointercancel') { this.drag = null; return; }
    if (d.kind === 'place') {
      const p = this.toTable(e);
      if (p) {
        const spot = g.canPlace(p.x, p.y) ? p : g.nearestPlace(p.x, p.y);
        if (Math.hypot(spot.x - p.x, spot.y - p.y) < 3 * R && g.placeCue(spot.x, spot.y)) { this.view.setBalls(g.balls); this.showAim(); }
        this.view.setPlacement({ ...g.balls[g.cue], valid: g.canPlace(p.x, p.y) });
      }
      if (type === 'pointerup') { this.drag = null; this.view.setPlacement({ ...g.balls[g.cue], valid: true }); }
      return;
    }
    if (type === 'pointermove') {
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > DRAG_SLOP) d.moved = true;
      if (!d.moved) return;
      if (this.settings.camera === 'cue' || d.polar === null) this.setAngle(this.aim.angle - (e.clientX - d.lastX) * 0.0022);
      else {
        const p = this.toTable(e);
        if (p && Math.hypot(p.x - cue.x, p.y - cue.y) > R) {
          const polar = Math.atan2(p.y - cue.y, p.x - cue.x);
          this.setAngle(this.aim.angle + wrap(polar - d.polar) * 0.5);
          d.polar = polar;
        }
      }
      d.lastX = e.clientX;
      return;
    }
    if (type === 'pointerup') {
      if (!d.moved) {
        const p = this.toTable(e);
        if (p && Math.hypot(p.x - cue.x, p.y - cue.y) > R) this.setAngle(Math.atan2(p.y - cue.y, p.x - cue.x));
      }
      this.drag = null;
    }
  }
  updatePower() {
    this.q('.track .fill').style.height = `${this.aim.power * 100}%`;
    this.q('.track .mark').style.top = `calc(${this.aim.keyPower * 100}% - 1px)`;
    this.track.setAttribute('aria-valuenow', String(Math.round((this.aim.power || this.aim.keyPower) * 100)));
  }
  setSpin(side, vert) {
    const a = this.aim;
    a.side = Math.max(-1, Math.min(1, side));
    a.vert = Math.max(-1, Math.min(1, vert));
    const r = Math.hypot(a.side, a.vert);
    if (r > 1) { a.side /= r; a.vert /= r; }
    this.updateSpin();
    if (this.game && this.state === 'aim') this.showAim();
  }
  updateSpin() {
    const a = this.aim;
    this.q('.spin-ball .dot').style.transform = `translate(${a.side * 16.6}px, ${-a.vert * 16.6}px)`;
    const words = [];
    if (a.vert > 0.15) words.push('밀어치기');
    if (a.vert < -0.15) words.push('끌어치기');
    if (a.side > 0.15) words.push('오른쪽 회전');
    if (a.side < -0.15) words.push('왼쪽 회전');
    this.q('.spin').title = `회전: 수구의 어디를 칠지 누르세요 (W A S D, X 가운데) — ${words.join(' · ') || '가운데'}`;
  }
  toggleCamera() {
    this.settings.camera = this.settings.camera === 'top' ? 'cue' : 'top';
    write(SETTINGS_KEY, this.settings);
    this.q('.bar .cam').textContent = this.settings.camera === 'top' ? '위에서' : '큐 시점';
  }

  // main.js 의 키보다 먼저: 이 경기의 키면 true (main.js 는 그 키를 더 보지 않는다)
  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    const enter = e.code === 'Enter' || e.code === 'NumpadEnter', t = e.target;
    if (this.state === 'menu') {
      if (enter && !t.closest?.('button, a, summary')) { e.preventDefault(); this.start(); }
      else if (e.code === 'Escape') { if (this.menuFrom) this.resume(); else this.quit(); }
      return true;
    }
    if (e.code === 'Escape') { if (!this.q('.result-card').hidden) this.show('.result-card', false); else this.openMenu(); return true; }
    if (e.code === 'KeyC') { if (!e.repeat) this.toggleCamera(); return true; }
    if (this.state === 'done') {
      if (enter && !t.closest?.('button')) { e.preventDefault(); this.again(); }
      return true;
    }
    if (this.state === 'roll' && (e.code === 'KeyF' || e.code === 'Space')) { this.view.speed = this.view.speed > 1 ? 1 : 3; e.preventDefault(); return true; }
    if (this.state !== 'aim') return true;
    const turn = e.shiftKey ? FINE_TURN : KEY_TURN, a = this.aim;
    switch (e.code) {
      case 'ArrowLeft': e.preventDefault(); this.setAngle(a.angle + turn); break;
      case 'ArrowRight': e.preventDefault(); this.setAngle(a.angle - turn); break;
      case 'ArrowUp': case 'ArrowDown':
        e.preventDefault();
        a.keyPower = Math.min(1, Math.max(0.05, a.keyPower + (e.code === 'ArrowDown' ? 0.05 : -0.05)));
        this.updatePower();
        if (this.settings.guide === 'long') this.guideDirty = true;
        break;
      case 'KeyW': this.setSpin(a.side, a.vert + 0.2); break;
      case 'KeyS': this.setSpin(a.side, a.vert - 0.2); break;
      case 'KeyA': this.setSpin(a.side - 0.2, a.vert); break;
      case 'KeyD': this.setSpin(a.side + 0.2, a.vert); break;
      case 'KeyX': this.setSpin(0, 0); break;
      case 'Space': case 'Enter': case 'NumpadEnter':
        if (t.closest?.('button, a') && !t.classList.contains('shoot')) return true;
        e.preventDefault();
        if (!e.repeat) this.shoot(a.keyPower);
        break;
      default:
    }
    return true;
  }

  // ---------------------------------------------------------------- 프레임
  runCpu(dt) {
    const c = this.cpu;
    if (this.state !== 'cpu' || !c) return;
    c.elapsed += dt;
    if (c.thinking) {
      // 한 프레임에 몇 밀리초씩만 생각해 화면이 끊기지 않게 한다
      const until = performance.now() + (this.mobile ? 6 : 8);
      while (performance.now() < until) {
        const { done, value } = c.thinking.next();
        if (done) { c.plan = value; c.thinking = null; break; }
      }
      return;
    }
    const level = LEVELS[this.match.level], g = this.game, a = this.aim;
    if (c.phase === 'think') {
      if (c.elapsed < level.think) return;
      if (c.plan.place) { g.placeCue(c.plan.place.x, c.plan.place.y); this.view.setBalls(g.balls); }
      c.phase = 'turn';
      c.t = 0;
      c.from = a.angle;
      c.to = a.angle + wrap(c.plan.shot.angle - a.angle);
      this.setSpin(c.plan.shot.side, c.plan.shot.vert);
      this.updateTurn('cpuAim');
    }
    c.t += dt;
    if (c.phase === 'turn') {
      const k = smooth(Math.min(1, c.t / 0.7));
      a.angle = c.from + (c.to - c.from) * k;
      this.view.setAim({ cue: g.cue, angle: a.angle, power: 0, side: a.side, vert: a.vert, visible: true });
      if (k >= 1) { c.phase = 'pull'; c.t = 0; }
      return;
    }
    if (c.phase === 'pull') {
      const k = smooth(Math.min(1, c.t / 0.6));
      a.power = this.powerOf(c.plan.shot.speed) * k;
      this.updatePower();
      this.view.setAim({ cue: g.cue, angle: a.angle, power: a.power, side: a.side, vert: a.vert, visible: true });
      if (c.t > 0.85) {
        const shot = perturb(c.plan.shot, level, Math.random, this.v.maxSpeed);
        this.cpu = null;
        this.fire(shot);
      }
    }
  }
  update(dt) {
    if (this.timers.length && this.state !== 'menu') {
      const due = [];
      this.timers = this.timers.filter((tm) => { tm.t -= dt; if (tm.t > 0) return true; due.push(tm.fn); return false; });
      for (const fn of due) fn();
    }
    this.runCpu(dt);
    if (this.hold && this.state === 'aim') {
      this.hold.t += dt;
      const rate = this.hold.t < 0.35 ? 0 : Math.min(10, 1 + (this.hold.t - 0.35) * 12);       // (도/초)
      if (rate) this.setAngle(this.aim.angle + this.hold.dir * ((rate * Math.PI) / 180) * dt);
    }
    if (this.guideDirty && this.state === 'aim') {
      const now = performance.now();
      if (this.settings.guide !== 'long' || now - this.guideAt > 60) { this.guideAt = now; this.updateGuide(); }
    }
    this.view.frame(dt);
  }
  // 카메라: 지금 시점의 자리로 다가간다 (poolhall.js 가 player.update 뒤에 부른다)
  placeCamera(dt, snap = false) {
    if (!this.insets) this.updateInsets();
    const cam = this.camera, w = innerWidth, h = innerHeight;
    const goal = this.view.cameraGoal(this.settings.camera, w, h, this.insets, this.maxH);
    const s = this.camState ??= { pos: goal.pos.clone(), look: goal.look.clone(), up: goal.up.clone(), fov: goal.fov };
    const k = snap ? 1 : damp(this.settings.camera === 'cue' ? 5 : 7, dt);
    s.pos.lerp(goal.pos, k);
    s.look.lerp(goal.look, k);
    s.up.lerp(goal.up, k).normalize();
    s.fov += (goal.fov - s.fov) * k;
    const m = this.view.group.matrixWorld;
    this.view.group.updateMatrixWorld();
    cam.position.copy(s.pos).applyMatrix4(m);
    cam.up.copy(s.up).transformDirection(m);
    cam.lookAt(s.look.clone().applyMatrix4(m));
    cam.fov = s.fov;
    cam.updateProjectionMatrix();
  }
  get topView() { return this.settings.camera === 'top' || (this.camState && this.camState.pos.y > this.maxH * 0.9); }

  quit() { this.onQuit?.(); }
  close() {
    this.cancelInput();
    this.view.abandon();
    this.view.dropCue();
    this.view.onEvents = this.view.onShotEnd = null;
    for (const f of this.off) f();
    this.el.remove();
    document.body.classList.remove('billiards');
    const cam = this.camera;
    cam.up.copy(this.saved.up);
    cam.fov = this.saved.fov;
    cam.updateProjectionMatrix();
  }
}

export const VARIANT_NAMES = NAMES;
