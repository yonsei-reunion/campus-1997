// 족구 (첫 화면의 미니 게임, ./?game=jokgu): 대강당 앞 윗단의 족구장(campus.json statues.jokgu, 1997년 7월 항공사진의 자리: 고증 4.5)에서
// 컴퓨터가 맡은 팀과 2 : 2, 11점 한 세트. 한 명을 내가, 나머지 셋(같은 편 하나, 상대 둘)을 컴퓨터가 움직인다.
//
// 공 · 판정 · 컴퓨터의 선택은 jokgurules.js(그림 없이 시험됨), 동작은 jokgupose.js, 농구 시합과 같이 쓰는 것(팀 조끼, 코트 좌표, 화면 글,
// 가상 스틱, 소리)은 courtgame.js 에 있고 여기는 진행이다: 서브 → 랠리 → 점수, 누가 공을 맡을지(plan), 누른 때로 정하는 어긋남(q),
// 달리기, 카메라, 화면 글. 보는 쪽은 백양로 쪽에서 대강당을 향해, 네트를 옆에서: 왼쪽(x < 0)이 우리 팀.
//
// 하는 법: 공을 찰 자리(주황 고리)로 달려가 바깥 고리가 줄어 겹칠 때 누른다. 「받기 · 띄우기」는 같은 편에게, 「차 넘기기」는 상대
// 코트로(방향키를 누른 쪽). 서브는 누르고 있는 동안 겨냥이 멀어졌다 돌아오고, 떼면 찬다.
//
// 걷는 사람들은 경기하는 동안 코트 둘레로 들어오지 않는다(life.js Crowd.keepOff). minigames.js 가 열 때만 받는다.
import * as THREE from 'three';
import { nameOf, heroScale, play, locomotion, turnStep } from './characters.js';
import { BallForm } from './ballpose.js';
import { loadHoops, addHoops, ArmKeep, axesOf, reachOf, JOY, joyLeap, poseJoy } from './hoopspose.js';
import { tallOf, isWoman } from './who.js';
import { safeGet, safeSet } from './util.js';
import { ROSTER, IDS, tally } from './pickuprules.js';
import { TEAMS, TOPS, CourtSfx, CourtGame } from './courtgame.js';
import { G, BALL, GOAL, TOUCHES, REACH, KICK, FOOT, LEVELS, MATE, WHY, Rally, courtOf, signOf, inside, advance, predict, struck, strain, missOf, contactNear, jumpOf,
  taker, choose, passTo, openSpot, winnerOf, pointFor, nextServe, serveSpot, homeSpot, serveDepth } from './jokgurules.js';
import { LEAD, AFTER, DROP, AHEAD, measure, standOf, landDrop, poseKick, poseReady, makeSoccerBall } from './jokgupose.js';
import './jokgu.css';

const KEY = { in: ['Space', 'KeyJ', 'KeyX'], over: ['KeyK', 'KeyZ', 'Enter'],
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'] };
const RECORDS = 'y97-jokgu-records', PREFS = 'y97-jokgu-prefs';
// 카메라: 가까운 옆줄에서 뒤로 back, 마당 위 up (m), 보는 곳의 안쪽 ly · 높이 lz, 화각(16 : 9), 공을 따라 옆으로 가는 몫
// (세로로 든 폰은 코트가 다 안 들어와 내 선수와 공을 따라감: tall)
const VIEW = { back: 10.2, up: 4.5, ly: 0.2, lz: 1.15, fov: 45, follow: 0.12, tall: [0.65, 0.3] };
const RUN = 4.7;                          // 내가 움직이는 선수의 빠르기(m/s)
const OUT = { x: 3, y: 1.9 };             // 코트 밖으로 나갈 수 있는 거리(엔드라인 뒤 · 옆줄 밖)
const BODY = 0.6;                         // 같은 편 둘이 이보다 가까이 서지 않음
// 걷는 클립을 빨리 돌리지 않고 뛰는 클립으로 넘어가는 빠르기(m/s): 뛰던 사람은 RUN_AT[0] 까지 뛰고, 걷던 사람은 RUN_AT[1] 부터 뜀.
// (컴퓨터의 3.0 ~ 3.6 m/s 는 characters.js 의 기본값 3.6 아래라 빠른 걸음 클립이 1.25 ~ 2.5배로 돌았음)
const RUN_AT = [2.2, 2.5];
// 몸을 돌리는 빠르기(rad/s): 움직일 때, 서 있을 때(발을 떼며 돎: TURN.step 보다 빨리 돌면 제자리걸음 클립), 차는 동안(닿기까지 고르게 볼 때)
const TURN = { move: 8, stand: 4.5, step: 1.0, kick: 9 };
const SHIFT = 7.5;                        // 차는 동안 몸이 공 뒤 자리로 옮겨 가는 가장 큰 빠르기(m/s)
const MY_KICK = 13;                       // 내가 차 넘기는 공의 빠르기(m/s)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const _v = new THREE.Vector3();
export { IDS };       // (main.js: 고르는 창에 얼굴이 있어야 하는 사람들)

class Sfx extends CourtSfx {
  // 발 · 머리에 맞는 소리, 네트, 흰 띠
  kick(k = 1) {
    const o = this.out; if (!o) return;
    this.s._tone(o, { f: 165, f1: 68, gain: 0.5 * k, attack: 0.002, decay: 0.1 });
    this.s._burst(o, { f: 950, q: 0.7, gain: 0.3 * k, attack: 0.001, decay: 0.035 });
  }
  head() { const o = this.out; if (!o) return; this.s._tone(o, { f: 240, f1: 130, gain: 0.35, attack: 0.002, decay: 0.07 }); }
  net() { const o = this.out; if (o) this.s._burst(o, { f: 2600, f1: 900, q: 0.6, gain: 0.22, attack: 0.004, decay: 0.16 }); }
}

export class Jokgu extends CourtGame {
  // o: { scene, camera, player, cast, sound, mobile, court(campus.json statues.jokgu), shadows, blobs, crowd, ensure, hero, portrait,
  //      fade, onStart, onBegin, onQuit, onFail, onPickClosed } (pickup.js 와 같음: minigames.js _courtOpts)
  constructor(o) {
    super(o);
    this.state = 'off';               // off | loading | play | over
    this.pickOpen = false;
    this.resultsOpen = false;
    this.auto = false;                // (헤드리스 확인: 내 선수도 스스로)
    this.sfx = new Sfx(o.sound);
    this.C = courtOf(o.court);
    this.keys = new Set();
    this.paused = false;
    this.players = [];
    this.in = { x: 0, y: 0, down: null, up: null };
    this.held = null;                 // 누르고 있는 버튼('in' | 'over')
    this.prefs = { level: 'normal' };
    try { Object.assign(this.prefs, JSON.parse(safeGet(PREFS) || '{}')); } catch { /* 그대로 */ }
    if (!LEVELS[this.prefs.level]) this.prefs.level = 'normal';
    this.dom();
    this.listen();
  }
  get on() { return this.state !== 'off'; }
  get active() { return this.state === 'play' || this.state === 'over'; }
  get busy() { return this.pickOpen || this.resultsOpen || this.state === 'loading'; }
  mine(p) { return p === this.me && !this.auto; }
  count(k) { this.counts[k] = (this.counts[k] || 0) + 1; }

  // ---------------------------------------------------------------- 시작 · 끝
  async begin() {
    if (this.state !== 'off') return;
    const o = this.o;
    this.cfg = { level: this.prefs.level, hero: this.hero, teams: this.teams };
    this.state = 'loading';
    this.closePicker(true);
    safeSet(PREFS, JSON.stringify(this.prefs));
    o.sound?.start?.();
    const fading = o.fade(true, '족구장에 모이는 중…');
    try {
      const J = o.court, c = Math.cos(J.rot), s = Math.sin(J.rot);
      const [clips] = await Promise.all([loadHoops(), o.ensure?.(J.pos[0], J.pos[1])]);
      this.clips = clips;
      await fading;
      await o.onStart?.();
      // 코트의 틀(three 는 캠퍼스 (x, y) 가 (x, 높이, -y)): 화면 오른쪽이 +x 가 되게 코트의 긴 축(북북동)을 거꾸로, +y 는 대강당 쪽
      const pl = o.player, floor = pl.groundAt(J.pos[0], -J.pos[1], 1000) ?? J.h;
      this.scene = o.scene;
      this.F = { o: new THREE.Vector3(J.pos[0], floor, -J.pos[1]), ex: new THREE.Vector3(-c, 0, s), ey: new THREE.Vector3(s, 0, c) };
      o.crowd?.keepOff({ x: J.pos[0], y: J.pos[1], r: this.C.half + OUT.x + 2 });
      pl.teleport(J.pos[0], J.pos[1]);
      Object.assign(pl, { enabled: false, scripted: true, hideBody: true, speed: 0 });
      pl.keys.clear();
      this.build();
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
    document.body.classList.add('jokgu');
    this.hud.hidden = false;
    this.callsEl.hidden = false;
    this.touchEl.hidden = !o.mobile;
    this.openSet();
    this.frame(0);
    await new Promise((r) => requestAnimationFrame(r));
    await o.fade(false);
  }

  build() {
    const o = this.o, cfg = this.cfg;
    this.level = LEVELS[cfg.level];
    this.score = [0, 0];
    this.counts = {};
    this.log = [];                    // 점수마다 { winner, why, kicks } (헤드리스 확인)
    this.players = [];
    this.teamsP = [[], []];
    this.things = new THREE.Group();
    this.things.name = 'jokgu';
    this.scene.add(this.things);
    for (let t = 0; t < 2; t++) cfg.teams[t].forEach((id, k) => {
      const src = o.cast.models[id], colors = {}, L = t ? this.level : MATE;
      for (const m of TOPS[id] || []) colors[m] = TEAMS[t].vest;
      const a = o.cast.make(id, null, { colors, glasses: !!src.glasses, blink: (k * 5 + t * 3) % 12, print: false }, heroScale(id));
      a.stand = 'idle';
      const rig = this.clips[src.rig] || { clips: [], meta: {} };
      this.scene.add(a.holder);
      a.holder.position.copy(this.world(0, 0, 0));
      addHoops(a, rig);
      a.mixer.update(0);
      o.shadows?.addDynamic(a.holder);
      o.blobs?.addPerson(a);
      const form = new BallForm(a);
      const p = { id, name: nameOf(id), team: t, k, a, h: tallOf(id) * a.tall, form, keep: new ArmKeep(a.root), woman: isWoman(id), meta: rig.meta || {}, L, run: L.run, wait: L.wait,
        x: 0, y: 0, z: 0, vx: 0, vy: 0, dir: t ? Math.PI : 0, sw: null, joy: null, cool: 0, want: { x: 0, y: 0, k: 0 }, kills: 0, aces: 0, errs: 0, reachW: 0 };
      if (form.ok) { p.reachW = reachOf(form, a); measure(p); }
      this.players.push(p);
      this.teamsP[t].push(p);
    });
    this.me = this.teamsP[0].find((p) => p.id === cfg.hero) || this.teamsP[0][0];
    this.me.run = RUN;
    // 공과 그림자(폰은 발밑의 점), 내 선수의 고리, 공이 떨어질 점, 찰 자리와 박자의 고리, 겨냥
    this.ballMesh = makeSoccerBall();
    this.things.add(this.ballMesh);
    const flat = (geo, color, opacity, order) => {
      const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
      m.renderOrder = order;
      this.things.add(m);
      return m;
    };
    // (공 바로 밑의 그림자는 해 그림자와 따로 늘 둔다: 옆에서 보는 화면에서 공의 깊이를 이것으로 읽음)
    this.spot = flat(new THREE.CircleGeometry(1, 20), 0x000000, 0.34, 2);
    if (!o.mobile && o.shadows) o.shadows.addDynamic(this.ballMesh, 1.2);
    this.ring = flat(new THREE.RingGeometry(0.4, 0.47, 28), 0xffd23a, 0.9, 3);
    this.land = flat(new THREE.RingGeometry(0.06, 0.2, 24), 0xffffff, 0.9, 3);
    this.goal = flat(new THREE.RingGeometry(0.27, 0.38, 32), 0xff8a1e, 0.95, 3);
    this.beat = flat(new THREE.RingGeometry(0.92, 1, 48), 0xffffff, 0.9, 3);
    this.aim = flat(new THREE.RingGeometry(0.26, 0.4, 28), 0xe4572e, 0.95, 3);
    this.ball = { state: 'held', x: 0, y: 0, z: 1, vx: 0, vy: 0, vz: 0 };
    this.camX = 0;
    this.tNow = 0;
    this.msgT = this.hintT = 0;
    this.hudKey = this.howKey = null;
  }
  clearGame() {
    for (const p of this.players) { p.form?.rest(); p.a.mixer.stopAllAction(); p.a.holder.parent?.remove(p.a.holder); }
    this.players = [];
    if (this.things) {
      this.things.traverse((q) => { if (q.isMesh) { q.geometry.dispose(); q.material.map?.dispose(); q.material.dispose(); } });
      this.things.parent?.remove(this.things);
      this.things = null;
    }
  }
  teardown() {
    this.clearGame();
    // (걷는 사람은 네트 안이 아니라 가까운 옆줄 밖에서 이어 걷는다)
    if (this.F) { const at = this.world(0, -this.C.wide - 1.6, 0); this.o.player.teleport(at.x, -at.z); }
    this.o.crowd?.keepOff(null);
    Object.assign(this.o.player, { scripted: false, hideBody: false, camOverride: null });
    this.scene = null;
  }
  stop() {
    this.closePicker();
    if (this.state === 'off' || this.state === 'loading') return;
    const o = this.o;
    this.closeResults();
    for (const el of [this.hud, this.touchEl, this.label, this.callsEl]) el.hidden = true;
    document.body.classList.remove('jokgu');
    this.state = 'off';
    if (this.cam0) { o.camera.fov = this.cam0.fov; o.camera.updateProjectionMatrix(); }
    this.teardown();
    o.onQuit?.(this);
    this.keys.clear();
    this.held = null;
  }

  // ---------------------------------------------------------------- 서브 · 점수
  openSet() {
    this.serve = { team: Math.random() < 0.5 ? 0 : 1, turn: [this.me.k, 0] };
    this.say(`2 : 2 · ${GOAL}점 먼저`, 1800);
    this.setServe(1.6);
    // (첫 서브는 그 자리에서)
    for (const p of this.players) Object.assign(p, this.spotOf(p));
  }
  // 다음 서브: 제자리로 걸어가서, 서브하는 사람이 공을 든다
  setServe(wait = 0.5) {
    this.server = this.teamsP[this.serve.team][this.serve.turn[this.serve.team]];
    this.phase = 'ready';
    this.readyT = wait;
    this.phaseT = 0;
    this.charge = null;
    this.held = null;
    this.plan = null;
    this.samples = null;
    this.rally = null;
    for (const p of this.players) p.sw = null;
    Object.assign(this.ball, { state: 'held', vx: 0, vy: 0, vz: 0 });
    const pt = pointFor(this.score);
    if (pt >= 0) this.say(`${TEAMS[pt].name} 세트 포인트`, 1400, pt);
  }
  spotOf(p) { return p === this.server && this.phase !== 'live' ? serveSpot(p.team, p.k, this.C) : homeSpot(p.team, p.k, this.C); }
  // 서브를 찬다: 손에서 놓고 발등에 맞기까지 떨어지는 시간
  startServe(p, to, speed, q) {
    const tc = Math.sqrt(2 * (DROP.from - DROP.at) / G);
    this.phase = 'live';
    this.rally = new Rally(this.C, p.team, p.id);
    this.kicks = 0;
    this.sent = null;
    this.charge = null;
    this.startSwing(p, 'serve', { t: tc, x: p.x + Math.cos(p.dir) * AHEAD.serve[0], y: p.y + Math.sin(p.dir) * AHEAD.serve[0], z: DROP.at }, { kind: 'serve', to, speed }, q);
    Object.assign(this.ball, { state: 'drop', x: p.sw.B.x, y: p.sw.B.y, z: DROP.from });
  }
  endRally() {
    const O = this.rally.over, won = O.winner;
    // (넘긴 공을 상대가 건드리지 못했거나 첫 번에 받다 놓치면 넘긴 사람의 득점, 아니면 마지막에 찬 사람의 실수)
    const kill = O.last === won || (this.rally.touches <= 1 && this.rally.side !== won && this.sent && this.sent.team === won), ace = kill && this.rally.crossed === 1;
    const by = kill ? this.sent : this.players.find((p) => p.id === O.by);
    this.score[won]++;
    this.ball.state = 'dead';
    this.phase = 'point';
    this.pointT = 2.0;
    this.plan = null;
    this.samples = null;
    this.held = null;
    if (by) by[ace ? 'aces' : kill ? 'kills' : 'errs']++;
    this.count(ace ? 'ace' : kill ? 'kill' : O.why);
    this.log.push({ winner: won, why: O.why, kicks: this.kicks, by: O.by });
    this.sfx.whistle();
    this.say(`${ace ? '서브 득점' : WHY[O.why]} · ${TEAMS[won].name} 1점`, 1700, won);
    for (const p of this.teamsP[won]) p.joy = { kind: p === by && kill ? 'pump' : 'clap', t: 0, delay: 0.15 + 0.25 * Math.random() };
    this.serve = nextServe(this.serve, won);
  }
  endSet(won) {
    if (this.state !== 'play') return;
    this.state = 'over';
    this.sfx.whistle(true);
    const [a, b] = this.score, cfg = this.cfg;
    this.say(won === 0 ? '이겼어요!' : '졌어요', 2200, won);
    for (const p of this.players) p.joy = p.team === won ? { kind: Math.random() < 0.6 ? 'leap' : 'arms', t: 0, delay: 0.15 + 0.35 * Math.random() } : { kind: 'knees', t: 0, delay: 0.3 };
    let list = [];
    try { list = JSON.parse(safeGet(RECORDS) || '[]'); } catch { /* 없음 */ }
    if (!Array.isArray(list)) list = [];
    list.push({ at: Date.now(), level: cfg.level, hero: cfg.hero, us: a, them: b });
    safeSet(RECORDS, JSON.stringify(list.slice(-200)));
    this.overT = setTimeout(() => { if (this.state === 'over') this.openResults(tally(list)); }, 2600);
  }

  // ---------------------------------------------------------------- 누가 이 공을 맡을까
  // 공의 길이 바뀔 때마다(차거나, 네트를 스치거나 걸리면): 갈 길(samples)과 받을 사람(plan: { p, at 만날 때, m, n 몇 번째, team })
  replan() {
    const b = this.ball, C = this.C, R = this.rally;
    let s = predict(b, C, 2), team = R.side, n = R.touches + 1, who = R;
    if (s.cross) { team = 1 - R.side; n = 1; who = { may: () => true }; s.splice(0, s.cross); }       // (넘어가는 공은 받을 편이 차는 순간부터 본다)
    else if (R.serving) s = [];
    else if (R.left() !== 2) s = predict(b, C, R.left());
    this.samples = s;
    this.sampT = this.ballT ?? this.tNow;        // (공이 지금 있는 때: 한 프레임 안에서 찼으면 그 순간)
    this.plan = null;
    // 처음 바닥에 닿을 자리(아직 튀기 전이면), 밖이면 아웃
    const hit = s.find((q, i) => i && q.n > s[i - 1].n);
    this.landAt = hit ? { x: hit.x, y: hit.y, t: hit.t, out: !inside(C, hit.x, hit.y) } : null;
    if (!s.length) return;
    const best = n >= TOUCHES ? KICK : FOOT.best, ps = this.teamsP[team];
    const pick = taker(s, ps, team, C, who, best);
    if (!pick) return;
    const p = pick.p, farOut = who !== R && hit && (Math.abs(hit.x) > C.half + 0.3 || Math.abs(hit.y) > C.wide + 0.3);
    this.plan = { p, team, n, best, m: pick.m, at: pick.m ? this.sampT + pick.m.t : null, from: this.tNow, leave: false, q: null };
    // 컴퓨터는 나갈 공을 (눈이 좋을수록) 그냥 보낸다
    if (farOut && Math.random() < 0.35 + 0.6 * p.L.eye && !this.mine(p)) { this.plan.leave = true; this.call(p, '아웃!', 900); }
    else if (!this.mine(p) && this.mine(ps[1 - p.k]) && n === 1) this.call(p, '마이!', 700, true);
  }

  // ---------------------------------------------------------------- 차기
  // m: 공에 닿을 때(s, 지금부터)와 자리(null: 헛차기)
  startSwing(p, kind, m, shot, q) {
    const type = m?.part === 'head' ? 'head' : kind, [f, r] = m ? standOf(p, type, m.z) : AHEAD[type], s0 = signOf(p.team);
    const tc = m ? Math.max(0.05, m.t) : LEAD, B = m ? { x: m.x, y: m.y, z: m.z } : null;
    let dir = p.dir, side = 1, to = null;
    if (kind === 'serve') dir = p.dir;
    else if (m) {
      // 보낼 쪽을 보고(제 뒤로 보내는 공은 네트 쪽을 반쯤), 공이 차는 발 앞에 오게 발을 옮긴다
      const out = Math.atan2(shot.to.y - m.y, shot.to.x - m.x), net = p.team ? Math.PI : 0;
      dir = net + clamp(wrap(out - net), -1.25, 1.25);
      // (닿기까지 돌 수 있는 만큼만 돈다: 급한 차기는 보던 쪽에서 조금만. 전에는 0.07 s 에도 1 rad 넘게 돌았음)
      dir = p.dir + clamp(wrap(dir - p.dir), -TURN.kick * tc, TURN.kick * tc);
      const c = Math.cos(dir), s = Math.sin(dir), lat = -(-(m.x - p.x) * s + (m.y - p.y) * c);      // (+: 오른쪽)
      side = type === 'head' || lat > -0.12 ? 1 : 0;
      const sd = side ? 1 : -1;
      to = { x: m.x - c * f - s * r * sd, y: m.y - s * f + c * r * sd };
      if (to.x * s0 < 0.3) to.x = 0.3 * s0;
      // (차는 동안 몸이 옮겨 가는 빠르기는 SHIFT 까지: 더 먼 공은 다리를 뻗어 닿음)
      const D = Math.hypot(to.x - p.x, to.y - p.y), k = Math.min(1, SHIFT * tc / (D || 1e-6));
      to.x = p.x + (to.x - p.x) * k; to.y = p.y + (to.y - p.y) * k;
    } else side = 1;
    // (머리로: 땅을 떠나는 때 up, 공에 닿을 때가 가장 높고, 내려서는 때 land)
    const jump = type === 'head' ? jumpOf(m.z, p.h) : 0, fall = Math.sqrt(2 * jump / G);
    p.sw = { kind: type, t: 0, tc, at: this.tNow + tc, end: tc + AFTER, side, B, ball: B ? this.world(B.x, B.y, B.z) : null, shot, q, from: { x: p.x, y: p.y }, to, dir0: p.dir, dir,
      v0: { x: p.vx, y: p.vy }, stand: { pos: this.world(to ? to.x : p.x, to ? to.y : p.y, 0), yaw: this.yawOf(dir) },
      jump, up: tc - Math.min(0.75 * tc, 0.9 * fall), land: tc + fall, gone: false };
    // (뛰기 전에 두 발을 모으는 자리: 땅을 떠날 때 몸이 있는 곳)
    if (jump > 0.02) { const S = p.sw, u = S.up / tc, at = this.swingAt(S, u); S.gather = { pos: this.world(at.x, at.y, 0), yaw: this.yawOf(S.dir0 + wrap(S.dir - S.dir0) * ease(u * 1.4)) }; }
    p.land = null;
    p.vx = p.vy = 0;
  }
  // 차는 동안 몸의 자리(u: 0 시작 ~ 1 닿을 때). 공 뒤 자리까지 달려오던 빠르기에서 이어 가서 닿을 때 선다
  // (전에는 멈췄다가 다시 미끄러져 갔음)
  swingAt(S, u) {
    if (!S.to) return S.from;
    const ax = S.to.x - S.from.x, ay = S.to.y - S.from.y, D = Math.hypot(ax, ay) || 1e-6, v = clamp((S.v0.x * ax + S.v0.y * ay) / D, 0, 3 * D / S.tc) * S.tc;
    const k = (D * u * u * (3 - 2 * u) + v * u * (1 - u) * (1 - u)) / D;
    return { x: S.from.x + ax * k, y: S.from.y + ay * k };
  }
  // 공에 닿는 순간
  strike(p) {
    const S = p.sw, b = this.ball, R = this.rally;
    S.gone = true;
    if (S.kind === 'serve') {
      if (b.state !== 'drop') return;
    } else {
      if (b.state !== 'live' || !S.B || !R || R.over || !R.may(p.team, p.id) || Math.hypot(b.x - S.B.x, b.y - S.B.y, b.z - S.B.z) > 0.6) return;
      R.touch(p.team, p.id);
      p.touched = this.tNow;
    }
    const from = { x: S.B.x, y: S.B.y, z: S.B.z }, v = struck(from, S.shot, S.q, this.C);
    this.ball = { state: 'live', ...from, vx: v.vx, vy: v.vy, vz: v.vz, rest: 0 };
    this.kicks++;
    if (S.shot.kind !== 'pass') this.sent = p;                 // (넘겨 보낸 사람)
    this.lastShot = { ...S.shot, q: S.q, from, by: p.id, part: S.kind };
    if (S.kind === 'head') this.sfx.head(); else this.sfx.kick(S.shot.kind === 'pass' ? 0.55 : 1);
    this.replan();
  }
  // 내가 누른 때로: 좋은 때(contact)보다 LEAD 앞에 누르면 q 가 0, 어긋날수록 크다
  press(what) {
    const p = this.me, R = this.rally, b = this.ball;
    if (p.sw && p.sw.t < p.sw.end - 0.12) return;
    if (p.cool > 0) return;
    const el = this.tNow - this.sampT, n = this.plan?.team === 0 ? this.plan.n : 0, over = what === 'over' || n >= TOUCHES;
    const can = b.state === 'live' && R && !R.over && this.samples?.length && n && !(R.side === 0 && !R.may(0, p.id));
    const mineSide = can ? this.samples.filter((s) => s.x < -0.1) : [];
    const best = over ? KICK : FOOT.best;
    const ideal = can ? contactNear(mineSide, p, el, el + 0.62, best) : null;
    // (늦게 눌렀으면 발을 들어 올릴 틈이 있는 조금 뒤의 낮은 공을 찬다. 그런 공이 없을 때만 급히 참: 전에는 가슴 높이의 공도
    //  0.07 s 에 찼음)
    const m = ideal && (contactNear(mineSide, p, el + 0.06, el + 0.5, best, REACH, el) || contactNear(mineSide, p, el + 0.06, el + 0.5, best));
    if (!m) {
      // 헛차기
      this.startSwing(p, over ? 'over' : 'in', null, null, 1);
      p.cool = 0.25;
      if (can) this.hint(this.samples.some((s) => s.t > el && Math.hypot(s.x - p.x, s.y - p.y) < REACH) ? '너무 빨라요 · 고리가 겹칠 때 눌러요' : '주황 고리까지 달려가서 차요');
      this.count('whiff');
      return;
    }
    const late = LEAD - (ideal.t - el), off = clamp((Math.abs(late) - 0.05) / 0.3, 0, 1);
    const q = clamp(0.06 + 0.7 * off * this.level.help + 0.22 * Math.min(1, m.c) + 0.45 * strain(m), 0, 1);
    this.hint(off < 0.2 ? '딱 맞았어요' : late < 0 ? '조금 빨랐어요' : '조금 늦었어요', 800);
    const I = this.in, mate = this.teamsP[0][1 - p.k];
    let shot;
    if (over) {
      const aimed = Math.hypot(I.x, I.y) > 0.3;
      const to = aimed ? { x: clamp(4.6 + I.x * 2.2, 1.6, this.C.half - 0.35), y: I.y * (this.C.wide - 0.6) } : openSpot(0, this.teamsP[1], { edge: 1.1, eye: 0.5 }, this.C);
      shot = { kind: 'over', to, speed: what === 'in' ? 8.5 : MY_KICK };
    } else shot = passTo(0, n, m, mate, this.C);
    this.startSwing(p, over ? 'over' : 'in', { ...m, t: m.t - el }, shot, q);
  }

  // ---------------------------------------------------------------- 컴퓨터 선수
  think(p) {
    const P = this.plan, b = this.ball, W = p.want, s0 = signOf(p.team), C = this.C;
    W.k = 1; W.face = null;
    if (p.sw && p.sw.t < p.sw.end) { W.x = p.x; W.y = p.y; return; }
    if (this.phase !== 'live') { const h = this.spotOf(p); W.x = h.x; W.y = h.y; W.k = this.phase === 'point' ? (this.pointT < 1.1 ? 0.5 : 0) : 0.6; return; }
    if (P && P.p === p && P.m && !P.leave) {
      const tl = P.at - this.tNow;
      if (this.tNow - P.from < p.wait) return;
      // 공 뒤에 선다(네트 쪽을 보고)
      W.x = P.m.x + s0 * this.standoff(p, P); W.y = P.m.y;
      // (내 선수는 눌러야만 찬다: press. 전에는 닿는 거리에 서 있으면 여기서 컴퓨터가 대신 찼음)
      if (this.mine(p)) return;
      if (tl <= LEAD && b.state === 'live' && (this.rally.side !== p.team || this.rally.may(p.team, p.id))) {
        // (달려오는 중이면 닿을 무렵 닿는 거리에 들 때 미리 차기 시작한다: 몸은 차는 동안 이어 간다. 전에는 닿는 거리에 든 뒤에야
        //  시작해서, 늦게 온 공은 0.05 ~ 0.1 s 에 몸이 1.5 m 를 옮겨 갔음)
        const near = Math.hypot(P.m.x - p.x, P.m.y - p.y), soon = Math.hypot(p.vx, p.vy) > 0.5 * p.run ? p.run * 0.8 * Math.max(0, tl - 0.05) : 0;
        if (near - soon < REACH + 0.25 && tl > 0.03) {
          const mate = this.teamsP[p.team][1 - p.k], shot = choose(p.team, P.n, P.m, mate, this.teamsP[1 - p.team], p.L, C);
          this.startSwing(p, shot.kind === 'pass' ? 'in' : 'over', { ...P.m, t: tl }, shot, missOf(p.L, P.m));
        } else if (tl <= 0.03) P.m = null;
      }
      return;
    }
    // 맡지 않은 사람: 같은 편이 찰 차례면 이어 찰 자리로, 상대 공이면 제자리로
    const h = homeSpot(p.team, p.k, C);
    if (P && P.team === p.team && P.n < TOUCHES) { W.x = s0 * (P.n === 1 ? 3.0 : 2.8); W.y = clamp(p.y * 0.5 + h.y * 0.5, -C.wide + 0.6, C.wide - 0.6); W.k = 0.75; }
    else if (P && P.team === p.team) { W.x = s0 * 4.4; W.y = h.y; W.k = 0.7; }
    else { W.x = h.x; W.y = h.y; W.k = 0.85; }
  }
  // 맡은 공 뒤에 서는 거리: 넘겨 찰 차례의 뜬 공은 다리를 펴고 닿는 만큼 멀리
  standoff(p, P) { return P.m.part === 'head' ? AHEAD.head[0] : standOf(p, P.best === KICK ? 'over' : 'in', P.m.z)[0]; }
  // 서브: 컴퓨터는 자리를 잡고 한 박자 쉬었다 찬다. 나는 누르고 있다가 뗀다
  serving(dt) {
    const p = this.server, s = -signOf(p.team), C = this.C, I = this.in;
    if (!this.mine(p)) {
      if (this.phaseT > 0.9) this.startServe(p, { x: s * lerp(3.2, C.half - p.L.edge * 0.7, Math.random()), y: (Math.random() * 2 - 1) * (C.wide - 0.9) }, p.L.serve, missOf(p.L) * 0.7);
      return;
    }
    if (this.held && this.charge === null) this.charge = 0;
    else if (this.charge !== null) {
      this.charge += dt;
      if (!this.held || I.up) this.startServe(p, { x: s * serveDepth(this.charge, C), y: I.y * (C.wide - 0.7) }, 10.5, 0.12);
    }
  }

  // ---------------------------------------------------------------- 움직임
  step(p, dt) {
    p.cool = Math.max(0, p.cool - dt);
    const J = p.joy, S = p.sw;
    if (J) {
      if (J.delay > 0) J.delay -= dt;
      else { J.t += dt; p.z = J.kind === 'leap' ? joyLeap(J.t).z : 0; if (J.t >= JOY[J.kind]) { p.joy = null; p.z = 0; } }
      if (this.phase === 'live' && this.state === 'play') { p.joy = null; p.z = 0; }
    }
    if (S) {
      S.t += dt;
      const u = clamp(S.t / S.tc, 0, 1);
      if (S.to) { const at = this.swingAt(S, u); p.vx = (at.x - p.x) / Math.max(dt, 1e-3); p.vy = (at.y - p.y) / Math.max(dt, 1e-3); p.x = at.x; p.y = at.y; }
      if (u >= 1) p.vx = p.vy = 0;
      p.dir = S.dir0 + wrap(S.dir - S.dir0) * ease(u * 1.4);
      // (머리로: 무릎을 굽혔다가 up 에 땅을 떠나 공에 닿을 때가 가장 높고, 그 뒤로는 떨어진다.
      //  전에는 닿는 때를 꼭대기로 한 포물선뿐이라 시작하는 프레임에 몸이 11 ~ 20 cm 솟았음)
      p.z = S.jump <= 0.02 || S.t < S.up ? 0 : S.t < S.tc ? S.jump * (1 - (1 - (S.t - S.up) / (S.tc - S.up)) ** 2) : Math.max(0, S.jump - 0.5 * G * (S.t - S.tc) ** 2);
      if (S.t >= S.end) { if (S.jump > 0.02) p.land = { t: this.tNow - (S.t - S.land), h: S.jump }; p.sw = null; p.z = 0; }
      return;
    }
    this.move(p, dt);
  }
  move(p, dt) {
    const s0 = signOf(p.team), C = this.C, user = this.mine(p) && this.phase === 'live';
    let dx = 0, dy = 0;
    if (user) {
      dx = this.in.x; dy = this.in.y;
      // 내가 맡은 공이면 그 자리 쪽으로 이끈다: 누른 쪽이 대강 맞으면 거기로 곧장 가서 서고, 손을 놓고 있어도 한두 걸음은 다가간다
      const P = this.plan;
      if (P?.p === p && P.m && this.tNow < P.at) {
        const ex = P.m.x + s0 * this.standoff(p, P) - p.x, ey = P.m.y - p.y, d = Math.hypot(ex, ey) || 1e-6, l = Math.hypot(dx, dy);
        if (l < 0.2) { if (d < 1.4) { const k = Math.min(0.7, d / 0.4); dx = ex / d * k; dy = ey / d * k; } }
        else if (d < 0.15 || (dx * ex + dy * ey) / (l * d) > 0.35) { const k = Math.min(l, d / 0.35); dx = ex / d * k; dy = ey / d * k; }
      }
    } else {
      const W = p.want, ex = W.x - p.x, ey = W.y - p.y, d = Math.hypot(ex, ey);
      if (d > 0.08) { const k = Math.min(1, d / 0.5) * (W.k ?? 1); dx = ex / d * k; dy = ey / d * k; }
    }
    const acc = 22 * dt, was = Math.hypot(p.vx, p.vy);
    p.vx += clamp(dx * p.run - p.vx, -acc, acc);
    p.vy += clamp(dy * p.run - p.vy, -acc, acc);
    if (was > 3.4 && dt > 0 && Math.hypot(p.vx, p.vy) < was * 0.75 && this.tNow - (p.scuffT || 0) > 0.6) { p.scuffT = this.tNow; this.sfx.scuff(0.8); }
    p.x += p.vx * dt; p.y += p.vy * dt;
    const x0 = p.x * s0;
    if (x0 < 0.35) { p.x = 0.35 * s0; p.vx = 0; }
    if (x0 > C.half + OUT.x) { p.x = (C.half + OUT.x) * s0; p.vx = 0; }
    if (Math.abs(p.y) > C.wide + OUT.y) { p.y = Math.sign(p.y) * (C.wide + OUT.y); p.vy = 0; }
    // 뛸 때는 가는 쪽, 서 있으면 공(서브할 때는 네트 너머)을 본다. 그 사이로 움직일 때는 가는 쪽 · 그 옆 · 그 뒤 가운데 공에 가장
    // 가까운 쪽으로 몸을 둔다: 걸음이 앞 · 옆 · 뒤 가운데 하나라 비스듬히 미끄러지지 않는다(전에는 늘 공을 보고 앞으로 걷는 클립)
    const sp = Math.hypot(p.vx, p.vy), b = this.ball;
    const ball = Math.hypot(b.x - p.x, b.y - p.y) > 0.4 ? Math.atan2(b.y - p.y, b.x - p.x) : p.dir;
    let t;
    if (p === this.server && this.phase === 'ready' && sp < 0.6) { t = this.mine(p) ? Math.atan2(this.in.y * 2.6, 7) * 0.9 + (p.team ? Math.PI : 0) : p.team ? Math.PI : 0; p.quad = null; }
    else if (sp > 2.6) { t = Math.atan2(p.vy, p.vx); p.quad = 0; }
    else if (sp > 0.5) {
      const mv = Math.atan2(p.vy, p.vx), off = (q) => Math.abs(wrap(mv + q * Math.PI / 2 - ball));
      let q = p.quad ?? 0;
      for (const k of [0, 1, -1, 2]) if (off(k) < off(q) - 0.3) q = k;
      p.quad = q;
      // (옆걸음 클립은 정확히 옆이 아니라 10 ~ 16° 앞으로 간다: 그만큼 몸을 덜 돌려 클립이 가는 쪽을 실제로 가는 쪽에 맞춤)
      const d = q & 1 ? p.meta[q > 0 ? 'b-slide' : 'b-slide-l']?.dir : null;
      t = mv + q * (Math.PI / 2 - (d ? Math.atan2(-d[1], Math.abs(d[0])) : 0));
    } else { t = ball; p.quad = null; }
    const rate = (sp > 0.5 ? TURN.move : TURN.stand) * dt;
    p.dir += clamp(wrap(t - p.dir), -rate, rate);
  }
  // 같은 편 둘이 겹치지 않게: 공을 맡은 쪽(과 나)은 그대로, 다른 쪽이 비킨다
  apart() {
    for (const T of this.teamsP) {
      const [a, b] = T, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
      if (d >= BODY) continue;
      const stay = (p) => (p.sw ? 2 : 0) + (this.mine(p) ? 1 : 0) + (this.plan?.p === p ? 1 : 0), k = stay(a) === stay(b) ? 0.5 : stay(a) > stay(b) ? 0 : 1, g = BODY - d;
      a.x -= dx / d * g * k; a.y -= dy / d * g * k;
      b.x += dx / d * g * (1 - k); b.y += dy / d * g * (1 - k);
    }
  }

  // ---------------------------------------------------------------- 공
  ballStep(dt) {
    const b = this.ball, end = this.tNow;
    let now = end - dt;
    // 이 프레임 안에 공에 닿는 차기: 그 순간까지 보내고, 차고, 나머지를 보낸다
    const hits = this.players.filter((p) => p.sw && !p.sw.gone && p.sw.at <= end + 1e-9).sort((p, q) => p.sw.at - q.sw.at);
    for (const p of hits) {
      const to = Math.max(now, p.sw.at);
      this.fly(to - now);
      now = this.ballT = to;
      this.strike(p);
    }
    this.fly(end - now);
    this.ballT = end;
  }
  fly(dt) {
    const b = this.ball;
    if (dt <= 0) return;
    if (b.state === 'drop') {
      const S = this.server.sw;
      if (S) b.z = DROP.from - 0.5 * G * S.t * S.t;
      return;
    }
    if (b.state !== 'live' && b.state !== 'dead') return;
    advance(b, dt, this.C, (kind, at) => {
      if (kind === 'bounce') this.sfx.bounce(clamp(Math.abs(b.vz) / 5, 0.15, 1));
      if (kind === 'net' || kind === 'tape') this.sfx.net();
      if (b.state !== 'live' || !this.rally) return false;
      this.rally.on(kind, at);
      if (kind === 'bounce') this.dust = { x: at.x, y: at.y, t: this.tNow };
      if (this.rally.over) { this.endRally(); return false; }
      if (kind === 'net' || kind === 'tape') this.changed = true;
      return false;
    });
    if (this.changed) { this.changed = false; if (this.ball.state === 'live') this.replan(); }
  }

  // ---------------------------------------------------------------- 한 프레임
  update(dt, t, paused) {
    if (!this.active) return;
    this.paused = paused;
    if (this.manual) return;          // (헤드리스 확인이 스스로 돌림: frame(dt))
    this.frame(paused || this.resultsOpen ? 0 : dt);
  }
  frame(dt) {
    this.tNow += dt;
    this.readInput();
    if (dt > 0) {
      const over = this.state === 'over';
      this.phaseT += dt;
      if (!over) this.rules(dt);
      if (!over && this.phase === 'live' && this.in.down && !this.auto) this.press(this.in.down);
      for (const p of this.players) {
        if (over) { p.want.x = p.x; p.want.y = p.y; p.want.k = 0; } else this.think(p);
        this.step(p, dt);
      }
      this.apart();
      this.ballStep(dt);
    }
    for (const p of this.players) this.animate(p, dt);
    this.draw(dt);
    this.in.down = this.in.up = null;
  }
  rules(dt) {
    if (this.phase === 'ready') {
      this.readyT -= dt;
      const set = this.players.every((p) => d2(p, this.spotOf(p)) < 0.35);
      if (!set && this.phaseT < 3) { this.in.down = null; return; }
      if (!set) for (const p of this.players) Object.assign(p, this.spotOf(p));
      if (this.readyT > 0) { this.in.down = null; this.phaseT = Math.min(this.phaseT, 0.4); return; }
      this.serving(dt);
    } else if (this.phase === 'point') {
      this.pointT -= dt;
      if (this.pointT > 0) return;
      const won = winnerOf(this.score);
      if (won >= 0) this.endSet(won); else this.setServe();
    }
  }

  // ---------------------------------------------------------------- 자세
  animate(p, dt) {
    const a = p.a, A = a.actions, S = p.sw, form = p.form, sp = Math.hypot(p.vx, p.vy), c = Math.cos(p.dir), s = Math.sin(p.dir), fwd = p.vx * c + p.vy * s;
    const J = p.joy && !(p.joy.delay > 0) && !S ? p.joy : null;
    const holds = p === this.server && this.ball.state === 'held' && this.phase === 'ready';
    // 서서 몸을 돌리는 동안은 제자리걸음(전에는 두 발이 딛은 채로 함께 돌았음)
    const side = -p.vx * s + p.vy * c, turn = dt > 0 ? Math.abs(wrap(p.dir - (p.dirWas ?? p.dir))) / dt : 0;
    p.dirWas = p.dir;
    p.turnT = turn > TURN.step ? 0.25 : Math.max(0, (p.turnT || 0) - dt);
    const turning = !S && !J && sp < 0.35 && p.turnT > 0;
    // (공을 기다리는 사람은 낮은 자세: 도는 동안에도 무릎을 굽힌 채)
    const ready = this.phase === 'live' && !S && !J && sp < (p.low ? 0.9 : 0.5) && (p.team !== this.plan?.team || this.plan?.p === p), alert = ready && !turning;
    const slide = side > 0 ? 'b-slide-l' : 'b-slide', M = p.meta[slide];
    // (옆으로 갈 때는 옆걸음 클립: 농구 시합이 수비에 쓰는 것. 뒤로 갈 때는 걷는 클립을 거꾸로)
    const sideways = !S && !J && A[slide] && M?.speed && Math.abs(side) > Math.abs(fwd) * 1.2 && Math.abs(side) > (p.gait === 'side' ? 0.3 : 0.5);
    if (alert && A['b-guard'] && !p.woman) { if (!p.low) { a.gait = null; } p.low = true; p.gait = null; const act = play(a, 'b-guard', { fade: 0.3 }); if (act) act.timeScale = 1; }
    else if (turning) { p.low = false; p.gait = null; turnStep(a); }
    else if (sideways) { p.low = false; p.gait = 'side'; a.gait = null; const act = play(a, slide, { fade: 0.2 }); if (act) act.timeScale = clamp(sp / (M.speed * a.tall), 0.4, 1.8); }
    else {
      p.low = false; p.gait = null;
      const v = S && (S.kind === 'head' || S.t > S.tc * 0.5) ? 0 : sp > 0.35 ? (fwd >= -0.3 ? sp : -sp) : 0;
      locomotion(a, v, v < 0 ? Infinity : RUN_AT[a.runs[a.gait] ? 0 : 1]);
    }
    this.world(p.x, p.y, Math.max(0, p.z), a.holder.position);
    a.holder.rotation.y = this.yawOf(p.dir);
    p.keep.restore();
    a.mixer.update(dt);
    a.holder.updateMatrixWorld(true);
    p.keep.capture();
    // (머리로 받고 내려선 뒤: 차기가 끝난 다음에도 무릎이 마저 펴짐)
    const land = p.land && !S ? landDrop(p.land.h, this.tNow - p.land.t) : 0;
    if (p.land && this.tNow - p.land.t > 0.3) p.land = null;
    let posed = true;
    if (!form.ok) posed = false;
    else if (S) {
      const X = axesOf(p);
      poseKick(p, X, S, p.z);
    } else if (holds) { form.pose('hold'); const q = this.court(form.ball); Object.assign(this.ball, { x: q.x, y: q.y, z: q.z }); }
    else if (J) poseJoy(p, axesOf(p), J);
    else if ((alert && !p.low) || (turning && ready)) { form.arms.release(); poseReady(p, 1, land); }
    else if (land > 0.002) { form.arms.release(); form.stance.apply({ drop: land }); }
    else posed = false;
    if (!posed && p.posed && form.ok) { form.rest(); p.keep.easeArms(0.2); }
    if (posed && !p.posed) p.keep.easeArms(0.12);
    p.posed = posed;
    p.keep.blendArms(dt);
    p.keep.mark();
  }

  // ---------------------------------------------------------------- 보이는 것
  draw(dt) {
    const o = this.o, b = this.ball, c = o.camera, C = this.C, me = this.me, live = this.phase === 'live' && this.state === 'play';
    this.world(b.x, b.y, b.z, this.ballMesh.position);
    if (dt > 0 && b.state !== 'held') { const v = Math.hypot(b.vx, b.vy); if (v > 0.1) this.ballMesh.rotateOnWorldAxis(_v.copy(this.F.ex).multiplyScalar(-b.vy / v).addScaledVector(this.F.ey, b.vx / v), v * dt / BALL * 0.3); }
    const put = (m, x, y, on, r = 1) => { m.visible = on; if (on) { this.world(x, y, 0.035, m.position); m.scale.setScalar(r); } };
    put(this.spot, b.x, b.y, b.state !== 'held', 0.15 / (1 + Math.max(0, b.z) * 0.16));
    put(this.ring, me.x, me.y, this.state === 'play');
    // 공이 떨어질 점(밖이면 빨강), 내가 찰 자리와 박자의 고리
    const el = this.tNow - this.sampT, L = live && b.state === 'live' ? this.landAt : null, P = this.plan, my = live && P && this.mine(P.p) && b.state === 'live';
    put(this.land, L?.x, L?.y, !!L && L.t > el);
    if (L) this.land.material.color.set(L.out ? 0xff4a3a : 0xffffff);
    let at = null, left = 0;
    if (my && P.m && this.tNow < P.at + 0.25) {
      const s = this.samples.filter((q) => q.x < -0.1), near = contactNear(s, me, el, el + 1.4, P.best);
      at = near && near.c < 1.2 ? near : P.m;
      left = (at === near ? near.t - el : P.at - this.tNow) - LEAD;
      if (me.sw) at = null;
    }
    put(this.goal, at?.x, at?.y, !!at);
    put(this.beat, at?.x, at?.y, !!at && left > -0.14, 0.38 + Math.max(0, left) * 1.5);
    if (at) { const good = Math.abs(left) < 0.075; this.beat.material.color.set(good ? 0x38c96a : 0xffffff); this.goal.material.color.set(good ? 0x38c96a : 0xff8a1e); }
    // 겨냥: 서브를 누르고 있는 동안, 넘겨 찰 차례에 방향을 누르면
    const sv = this.charge !== null && this.phase === 'ready', I = this.in, want = my && P.n >= 2 && Math.hypot(I.x, I.y) > 0.3 && !me.sw;
    put(this.aim, sv ? serveDepth(this.charge, C) : clamp(4.6 + I.x * 2.2, 1.6, C.half - 0.35), sv ? I.y * (C.wide - 0.7) : I.y * (C.wide - 0.6), sv || want);
    if (sv) this.aim.material.color.set(serveDepth(this.charge, C) > C.half ? 0xff4a3a : 0x38c96a); else this.aim.material.color.set(0xe4572e);
    // 카메라: 백양로 쪽에서 네트를 옆으로, 공을 조금 따라
    const wide = clamp(2 * Math.atan(Math.tan(VIEW.fov * Math.PI / 360) * 16 / 9 / c.aspect) * 180 / Math.PI, 36, 92),
      bx = clamp(b.x, -C.half - 2, C.half + 2), focus = c.aspect < 1 ? me.x * VIEW.tall[0] + bx * VIEW.tall[1] : bx * VIEW.follow;
    this.camX += (focus - this.camX) * (dt > 0 ? 1 - Math.exp(-dt * 2.5) : 1);
    let pos = this.world(this.camX, -C.wide - VIEW.back, VIEW.up), look = this.world(this.camX * 1.15, VIEW.ly, VIEW.lz), fov = wide;
    if (this.view) { const V = this.view, p = V.p || me; pos = V.pos ? this.world(...V.pos) : this.world(p.x + (V.dx ?? 0), p.y + (V.dy ?? -4), V.dz ?? 1.4); look = V.look ? this.world(...V.look) : this.world(p.x, p.y, V.lz ?? 0.9); fov = V.fov ?? 40; }
    o.player.camOverride = { pos, look, k: 1 };
    if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
    this.drawHud();
  }
  drawHud() {
    const c = this.o.camera, me = this.me, E = this.el, R = this.rally;
    this.drawCalls();
    _v.copy(me.a.holder.position); _v.y += me.h + 0.3;
    _v.project(c);
    const on = this.state === 'play' && _v.z < 1;
    this.label.hidden = !on;
    if (on) {
      this.label.style.transform = `translate(${((_v.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - _v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
      const my = this.phase === 'live' && this.plan?.p === me, txt = this.phase === 'ready' && this.server === me ? `${me.name} · 서브` : my ? `${me.name} · 내 공!` : me.name;
      if (this.label.textContent !== txt) this.label.textContent = txt;
    }
    const n = R && this.phase === 'live' && !R.serving ? R.touches : 0, side = R && !R.serving ? R.side : this.serve.team;
    const key = `${this.score}|${this.serve.team}|${n}|${side}`;
    if (key !== this.hudKey) {
      this.hudKey = key;
      E.s0.textContent = this.score[0]; E.s1.textContent = this.score[1];
      E.t0.classList.toggle('has', this.serve.team === 0); E.t1.classList.toggle('has', this.serve.team === 1);
      E.touches.classList.toggle('them', side === 1);
      [...E.touches.children].forEach((q, i) => q.classList.toggle('on', i < n));
    }
    if (this.msgT && performance.now() > this.msgT) { this.msgT = 0; E.msg.hidden = true; }
    if (this.hintT && performance.now() > this.hintT) { this.hintT = 0; E.hint.hidden = true; }
    const how = this.phase === 'ready' && this.mine(this.server) ? 'serve' : 'play';
    if (how !== this.howKey) {
      this.howKey = how;
      E.bIn.textContent = how === 'serve' ? '서브' : '받기 · 띄우기';
      E.bOver.hidden = how === 'serve';
      E.how.innerHTML = how === 'serve' ? '<kbd>스페이스</kbd> 누르고 있다가 초록일 때 떼면 서브 <kbd>↑ ↓</kbd> 겨냥' : '<kbd>방향키</kbd> 주황 고리로 달리기 <kbd>스페이스</kbd> 받기 · 띄우기(같은 편에게) <kbd>K</kbd> 차 넘기기(방향키로 겨냥)';
    }
  }

  // ---------------------------------------------------------------- 키 · 손가락
  readInput() {
    const I = this.in, K = this.keys, on = (list) => list.some((c) => K.has(c));
    let x = (on(KEY.right) ? 1 : 0) - (on(KEY.left) ? 1 : 0), y = (on(KEY.up) ? 1 : 0) - (on(KEY.down) ? 1 : 0);
    if (this.stick.id !== null) { x = this.stick.x; y = this.stick.y; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    I.x = x; I.y = y;
  }
  hold(what, down) {
    if (down) { this.held = what; this.in.down = what; } else if (this.held === what) { this.held = null; this.in.up = what; }
  }
  listen() {
    const which = (c) => (KEY.in.includes(c) ? 'in' : KEY.over.includes(c) ? 'over' : null);
    addEventListener('keydown', (e) => {
      if (this.pickOpen) { if (e.code === 'Escape') { e.preventDefault(); this.closePicker(); } return; }
      if (this.resultsOpen) { if (e.code === 'Escape') this.stop(); return; }
      if (this.state !== 'play' || this.paused || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const c = e.code;
      if (Object.values(KEY).some((l) => l.includes(c))) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(c);
      const w = which(c);
      if (w) this.hold(w, true);
    });
    addEventListener('keyup', (e) => {
      if (!this.keys.delete(e.code)) return;
      const w = which(e.code);
      if (w && !KEY[w].some((c) => this.keys.has(c))) this.hold(w, false);
    });
    addEventListener('blur', () => { this.keys.clear(); if (this.held) this.hold(this.held, false); });
    this.wireStick();
    for (const [cls, what] of [['.b-shoot', 'over'], ['.b-pass', 'in']]) {
      const b = this.touchEl.querySelector(cls);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('on'); this.hold(what, true); });
      const off = () => { b.classList.remove('on'); this.hold(what, false); };
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  // ---------------------------------------------------------------- 화면의 창
  dom() {
    const mk = (id, html) => { const el = document.createElement('div'); el.id = id; el.hidden = true; el.innerHTML = html; document.body.appendChild(el); return el; };
    this.hud = mk('jokguhud', `<div class="bar"><div class="team blue"><small>${TEAMS[0].name} · 우리</small><b class="s0">0</b></div>
      <div class="mid"><small>족구</small><b>${GOAL}점 내기</b><p class="touches" title="세 번 안에 넘겨요"><i></i><i></i><i></i></p></div>
      <div class="team white"><small>${TEAMS[1].name}</small><b class="s1">0</b></div></div>
      <p class="msg" hidden></p><p class="hint" hidden></p><p class="how"></p>`);
    this.label = mk('jokgulabel', '');
    this.callsEl = mk('jokgucalls', '');
    this.calls = [];
    this.touchEl = mk('jokgutouch', '<div class="pad"><i hidden></i></div><button type="button" class="b-pass">받기 · 띄우기</button><button type="button" class="b-shoot">차 넘기기</button>');
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    const q = (s) => this.hud.querySelector(s);
    this.el = { s0: q('.s0'), s1: q('.s1'), msg: q('.msg'), hint: q('.hint'), how: q('.how'), touches: q('.touches'), t0: q('.team.blue'), t1: q('.team.white'),
      bIn: this.touchEl.querySelector('.b-pass'), bOver: this.touchEl.querySelector('.b-shoot') };
    this.pickEl = mk('jokgupick', `<div class="card" role="dialog" aria-label="족구"><h2>족구</h2>
      <p class="lead">대강당 앞 족구장에서 2 : 2 로 겨뤄요. 발(무릎 아래)과 머리만 쓰고, 세 번 안에 상대 코트로 넘겨요. 찰 때마다 그 앞에 한 번은 튀겨도 되고, 한 사람이 잇달아 두 번 찰 수는 없어요. ${GOAL}점을 먼저 내면 이겨요(10 : 10 이면 두 점 차).</p>
      <section class="who"><h3>내 선수</h3><div class="heroes"></div></section>
      <section class="set"><h3>팀 <button type="button" class="shuffle">다시 섞기</button></h3><div class="teams"></div>
      <div class="row" style="margin-top:10px"><span>난이도</span><div class="seg level"></div></div></section>
      <div class="btns"><button type="button" class="go">경기 시작</button><button type="button" class="cancel">닫기</button></div></div>`);
    this.resEl = mk('jokguresult', '<div class="card" role="dialog" aria-label="경기 결과"></div>');
    this.pickEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (e.target === this.pickEl) { this.closePicker(); return; }
      if (!b || b.disabled) return;
      if (b.dataset.id) { this.hero = b.dataset.id; this.draft(); this.drawPicker(); }
      else if (b.dataset.level) { this.prefs.level = b.dataset.level; this.drawPicker(); }
      else if (b.classList.contains('shuffle')) { this.draft(); this.drawPicker(); }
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
  // 고른 선수와, 나머지에서 아무나 셋
  draft() {
    const rest = IDS.filter((id) => id !== this.hero).map((id) => [Math.random(), id]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
    this.teams = [[this.hero, rest[0]], [rest[1], rest[2]]];
  }
  openPicker() {
    if (this.state !== 'off' || this.pickOpen) return;
    const walking = this.o.hero?.();
    if (ROSTER[walking] && walking !== this.walked) this.hero = walking;
    else if (!ROSTER[this.hero]) this.hero = 'p04';
    this.walked = walking;
    this.pickOpen = true;
    this.pickEl.querySelector('.heroes').innerHTML = IDS.map((id) => `<button type="button" data-id="${id}"><canvas width="96" height="96"></canvas><b>${nameOf(id)}</b></button>`).join('');
    for (const id of IDS) this.drawFace(id);
    if (!this.teams || this.teams[0][0] !== this.hero) this.draft();
    this.drawPicker();
    this.pickEl.hidden = false;
    this.pickEl.querySelector('.go').focus({ preventScroll: true });
  }
  closePicker(keep = false) {
    if (!this.pickOpen) return;
    this.pickOpen = false;
    this.pickEl.hidden = true;
    if (!keep) this.o.onPickClosed?.();
  }
  drawPicker() {
    const P = this.pickEl, q = (s) => P.querySelector(s);
    for (const b of P.querySelectorAll('.heroes button')) {
      const t = this.teams.findIndex((l) => l.includes(b.dataset.id));
      b.classList.toggle('on', b.dataset.id === this.hero);
      b.classList.toggle('blue', t === 0); b.classList.toggle('white', t === 1); b.classList.toggle('rest', t < 0);
      b.title = `${nameOf(b.dataset.id)} · ${t < 0 ? '쉬는 선수' : TEAMS[t].name}`;
    }
    q('.teams').innerHTML = this.teams.map((l, t) => `<div class="${TEAMS[t].css}"><h4>${TEAMS[t].name}${t ? ' · 컴퓨터' : ' · 우리 팀'}</h4><ul>${l.map((id, k) => `<li><b>${nameOf(id)}</b><small>${t === 0 && k === 0 ? '나' : '컴퓨터'}</small></li>`).join('')}</ul></div>`).join('');
    q('.seg.level').innerHTML = Object.entries(LEVELS).map(([k, l]) => `<button type="button" data-level="${k}" class="${k === this.prefs.level ? 'on' : ''}">${l.name}</button>`).join('');
  }
  // (헤드리스 확인: 바로 시작)
  start(cfg = {}) {
    if (LEVELS[cfg.level]) this.prefs.level = cfg.level;
    this.hero = ROSTER[cfg.hero] ? cfg.hero : ROSTER[this.hero] ? this.hero : 'p04';
    if (cfg.teams) this.teams = cfg.teams; else this.draft();
    return this.begin();
  }
  openResults(rec) {
    const [a, b] = this.score, won = a > b;
    const row = (p) => `<tr class="${p === this.me ? 'me' : ''}"><th>${p.name}</th><td>${p.kills}</td><td>${p.aces}</td><td>${p.errs}</td></tr>`;
    const table = (t) => `<table class="${TEAMS[t].css}"><thead><tr><th>${TEAMS[t].name}${t ? '' : ' · 우리 팀'}</th><td>공격 득점</td><td>서브 득점</td><td>실수</td></tr></thead><tbody>${this.teamsP[t].map(row).join('')}</tbody></table>`;
    this.resEl.firstElementChild.innerHTML = `<h2>${won ? '이겼어요!' : '졌어요'}</h2><p class="big ${won ? '' : 'lost'}">${a} : ${b}</p>
      <p class="sub">2 : 2 · ${GOAL}점 한 세트 · 난이도 ${LEVELS[this.cfg.level].name}</p>${table(0)}${table(1)}
      <p class="rec">이 브라우저의 전적 ${rec.win}승 ${rec.lose}패</p>
      <div class="btns"><button type="button" class="again">한 판 더</button><button type="button" class="pick">선수 · 난이도 다시 고르기</button><button type="button" class="quit">그만하기</button></div>`;
    this.resultsOpen = true;
    this.resEl.hidden = false;
    this.resEl.querySelector('.again').focus({ preventScroll: true });
  }
  closeResults() {
    clearTimeout(this.overT);
    this.resultsOpen = false;
    this.resEl.hidden = true;
  }
  async again() {
    if (this.state !== 'over') return;
    this.closeResults();
    await this.o.fade(true);
    if (this.state !== 'over') return;
    this.clearGame();
    this.build();
    this.state = 'play';
    this.openSet();
    this.frame(0);
    await this.o.fade(false);
  }
}
