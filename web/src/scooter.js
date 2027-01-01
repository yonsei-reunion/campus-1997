// 스쿠터 태워주기 (?game=scooter): 친구를 스쿠터 뒤에 태워 신촌 로터리나 정문에서 상대와 무악학사까지 데려다준다. 운전하는 친구
// 셋이 저마다 다른 스쿠터를 탄다(성능: scooterrules.js RIDERS). 첫 화면에서 열면 태울 친구도 고르고, 산책하다가 열면 걷던 사람이
// 얻어 탄다: 누구의 스쿠터를 탈지만 고르고(자기 것은 없음), 내린 자리에서 이어 걷는다. 두 사람의 자세: scooterpose.js.
//
// 캠퍼스는 평소 그대로다: 차가 돌고 사람이 걷는다. 스쿠터를 Traffic 의 차 목록에 손님(guest)으로 넣어, 길을 건너려던 사람은
// 기다리고 뒤의 차는 서고 초소의 차단기는 올라간다. 부딪히면 스쿠터가 서고 친구가 놀란다(승차감이 깎임). 다치는 사람은 없다.
//
// 걷기와 같은 충돌 · 땅을 쓴다(player.js Colliders · pushFromWalls · groundAt): 앞 · 뒤 두 원을 밀어내고, 두 바퀴 축의 땅으로 높이와
// 앞뒤 기울기를 정한다. 걷는 사람은 그동안 보이지 않고 스쿠터를 따라다닌다.
//
// 게임을 열 때만 받는다(minigames.js): 이 파일과 규칙 · 코스 · 자세 · CSS, 스쿠터 모델 둘(props/scooter_*.glb).
import * as THREE from 'three';
import { nameOf, heroScale, play } from './characters.js';
import { Sitter, ALIGHT } from './scooterpose.js';
import { RIDERS, FRIENDS, COURSES, BARS, KMH, RECORDS, riderOf, friendOf, palOf, ridersFor, courseOf, lineOf, step, drive, bendSpeed, Comfort, score, readRecords, addRecord } from './scooterrules.js';
import { loadGLB } from './world.js';
import { lapTime } from './clock.js';
import { clamp, safeGet, safeSet, wrapAngle } from './util.js';
import './scooter.css';

const KEY = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], gas: ['ArrowUp', 'KeyW'], brake: ['ArrowDown', 'KeyS', 'Space'] };
const PREFS = 'y97-scooter-prefs';
const COUNT = 3;
const HALF = 0.5, R_BODY = 0.36;           // 앞 · 뒤 충돌 원: 가운데에서의 거리, 반지름
const STEP_MAX = 0.24, KERB = 0.085;       // 오르지 못하는 턱, 덜컹하는 턱(m)
const ZONE = 5.5, STOP_V = 0.8;            // 내려 줄 곳의 반지름, 멈춘 것으로 보는 빠르기
const OFF = 16, OFF_T = 2.5;               // 길에서 이만큼 벗어난 채 이만큼 지나면 돌아오는 법을 알림
const ARROWS = 11, GAP = 6;
const HIT_COOL = 0.7, AHEAD = 170;
const UP = new THREE.Vector3(0, 1, 0), GOLD = new THREE.Color(0xffa812), HOT = new THREE.Color(0xff4a2a), PALE = new THREE.Color(1, 1, 0.9);
const _v = new THREE.Vector3(), _o = new THREE.Object3D(), _c = new THREE.Color();

// 타는 친구의 말
const SAY = {
  go: ['꽉 잡았어, 출발!', '늦었어, 부탁해!', '가자!'], hit: ['으악!', '조심해!', '깜짝이야!'], brake: ['어이쿠!', '살살 서 줘!'], bend: ['으아, 기운다!', '천천히 돌아!'],
  kerb: ['아야!', '덜컹!'], fast: ['시원하다!', '빠르다!'], hill: ['힘내라, 스쿠터!', '오르막이다!'], bye: ['고마워!', '덕분에 안 늦었어!', '최고야, 고마워!'], sick: ['속이 안 좋아…', '다음엔 걸어갈래…'],
};
const pick = (l) => l[Math.floor(Math.random() * l.length)];

// ---------------------------------------------------------------- 소리: 엔진(2행정의 떨림), 급정거, 부딪힘, 경적
class Engine {
  constructor(sound) { this.s = sound; this.n = null; }
  get ctx() { const c = this.s?.ctx; return c && c.state === 'running' ? c : null; }
  start(buzz) {
    this.stop();
    this.buzz = buzz;
    const ctx = this.ctx;
    if (!ctx) return;
    const g = this.s._gain(0), f = this.s._filter('lowpass', 900, 0.8), a = ctx.createOscillator(), b = ctx.createOscillator(), bg = this.s._gain(0.5);
    a.type = 'sawtooth'; b.type = 'square';
    a.connect(f); b.connect(bg); bg.connect(f); f.connect(g); g.connect(this.s.master);
    a.start(); b.start();
    this.n = { g, f, a, b };
  }
  set(gas, u) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.n) { this.start(this.buzz ?? 1); if (!this.n) return; }
    // (무단 변속: 출발하면 회전이 곧 오르고 그 뒤로는 천천히)
    const t = ctx.currentTime, rpm = 0.16 + 0.5 * gas * Math.min(1, 0.35 + 3 * u) + 0.4 * u, hz = (46 + 118 * rpm) * this.buzz * (1 + 0.012 * Math.sin(t * 23));
    this.n.a.frequency.setTargetAtTime(hz, t, 0.07);
    this.n.b.frequency.setTargetAtTime(hz / 2, t, 0.07);
    this.n.f.frequency.setTargetAtTime(420 + 1500 * rpm, t, 0.1);
    this.n.g.gain.setTargetAtTime(0.045 + 0.075 * rpm, t, 0.08);
  }
  quiet() { if (this.n && this.ctx) this.n.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); }
  stop() {
    const n = this.n, ctx = this.s?.ctx;
    this.n = null;
    if (!n || !ctx) return;
    n.g.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    n.a.stop(ctx.currentTime + 0.8); n.b.stop(ctx.currentTime + 0.8);
  }
  hit(k) { if (!this.ctx) return; const m = this.s.master; this.s._tone(m, { f: 130, f1: 60, gain: 0.35 * k, attack: 0.002, decay: 0.16 }); this.s._burst(m, { f: 1500, q: 0.7, gain: 0.35 * k, attack: 0.001, decay: 0.09 }); }
  kerb() { if (this.ctx) this.s._tone(this.s.master, { f: 105, f1: 62, gain: 0.24, attack: 0.002, decay: 0.09 }); }
  squeal() { if (this.ctx) this.s._burst(this.s.master, { f: 2300, f1: 1700, q: 9, gain: 0.12, attack: 0.02, decay: 0.22 }); }
  horn() { if (this.ctx) for (const f of [440, 554]) this.s._tone(this.s.master, { type: 'square', f, gain: 0.05, attack: 0.008, hold: 0.22, decay: 0.05 }); }
}

function ringTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 64;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function signTexture(text) {
  const c = document.createElement('canvas'), g0 = c.getContext('2d'), font = '800 60px "Noto Sans KR", sans-serif';
  g0.font = font;
  c.width = Math.ceil(g0.measureText(text).width) + 72; c.height = 104;
  const g = c.getContext('2d');
  g.fillStyle = '#143c8c'; g.beginPath(); g.roundRect(4, 4, c.width - 8, 96, 48); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, 55);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { t, w: c.width / 104 };
}
// 바닥의 화살표(−z 가 앞)
function arrowGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 1.15); s.lineTo(1.05, -0.1); s.lineTo(1.05, -1.0); s.lineTo(0, 0.25); s.lineTo(-1.05, -1.0); s.lineTo(-1.05, -0.1); s.closePath();
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
}

export class Scooter {
  // o: minigames.js _courtOpts 의 것 + { traffic, street(town.js: 신촌 거리 · 성산로의 차), groundAt(x, y), base(늘 있는 50 cc 모델의 scene), dress(scene): 재질을 게임의 것으로 }
  constructor(o) {
    this.o = o;
    this.state = 'off';               // off | loading | count | ride | over
    this.pickOpen = this.resultsOpen = false;
    this.walking = false;             // 산책하다가 열었나: 걷던 사람이 얻어 탐
    this.auto = 0;                    // (헤드리스 확인: 0 이 아니면 그만큼의 힘으로 스스로 달림)
    this.view = null;                 // (헤드리스 확인: { back, side, up, look } 스쿠터를 보는 자리)
    this.models = {};
    this.people = new Map();
    this.keys = new Set();
    this.held = new Set();
    this.pad = { id: null, x0: 0, x: 0 };
    this.engine = new Engine(o.sound);
    this.sel = { rider: 'p01', friend: 'p13', course: 'sangdae' };
    try { Object.assign(this.sel, JSON.parse(safeGet(PREFS) || '{}')); } catch { /* 처음 그대로 */ }
    if (!riderOf(this.sel.rider)) this.sel.rider = 'p01';
    if (!friendOf(this.sel.friend)) this.sel.friend = 'p13';
    if (!courseOf(this.sel.course)) this.sel.course = 'sangdae';
    this.dom();
    this.listen();
  }
  get on() { return this.state !== 'off'; }
  get active() { return this.on && !this.pickOpen && !this.resultsOpen; }
  get busy() { return this.pickOpen || this.resultsOpen || this.state === 'loading'; }

  // ---------------------------------------------------------------- 시작과 끝
  async begin() {
    if (this.on) return;
    const o = this.o, pl = o.player;
    this.state = 'loading';
    this.closePicker(true);
    safeSet(PREFS, JSON.stringify(this.sel));
    o.sound?.start?.();
    const fading = o.fade(true, '스쿠터에 시동을 거는 중…');
    try {
      this.rider = riderOf(this.sel.rider);
      this.bike = this.rider.bike;
      this.course = courseOf(this.sel.course);
      this.friend = palOf(this.walking ? o.hero() : this.sel.friend);
      this.line = lineOf(this.course);
      const a = this.line.at(0);
      const [root] = await Promise.all([this.model(this.bike), o.ensure?.(a.x, a.y), fading]);
      await o.onStart?.();
      this.root = root;
      Object.assign(pl, { enabled: false, scripted: true, hideBody: true, speed: 0 });
      pl.keys.clear();
      pl.actor.holder.visible = false;
      this.hero = pl.actor;
      this.build();
    } catch (err) {
      console.error(err);
      this.teardown();
      this.state = 'off';
      await o.fade(false);
      o.onFail?.(err);
      return;
    }
    this.cam0 = o.camera.fov;
    o.onBegin?.(this);
    document.body.classList.add('scooter');
    this.hud.hidden = false;
    this.touchEl.hidden = !o.mobile;
    this.runId = {};
    this.state = 'count';
    this.clock = COUNT;
    this.shown = 0;
    this.engine.start(this.bike.buzz);
    this.draw(0);
    await new Promise((r) => requestAnimationFrame(r));
    await o.fade(false);
  }
  // (헤드리스 확인: { rider, friend, course, walking })
  start({ walking = false, ...cfg } = {}) { this.walking = walking; Object.assign(this.sel, cfg); return this.begin(); }

  // 앞길의 건물을 미리 세운다(스쿠터는 걷기보다 빨리 닿는다). 코스 전체를 한꺼번에 부르지 않고 AHEAD m 앞의 칸만 하나씩:
  // 메모리가 적은 폰은 먼 칸을 도로 내린다(chunks.js)
  ahead() {
    if (this.coming || !this.o.ensure) return;
    const p = this.line.at(this.s + AHEAD), w = this.o.ensure(p.x, p.y);
    if (w) this.coming = w.catch(() => null).finally(() => { this.coming = null; });
  }

  // 스쿠터 모델: 도장은 그 스쿠터의 색, 서 있을 때의 받침은 숨긴다. 한 번 받은 것은 그 페이지에서 다시 쓴다
  async model(bike) {
    const o = this.o;
    if (this.models[bike.model]) return this.models[bike.model];
    let root;
    if (bike.model === 'scooter' && o.base) root = o.base.clone(true);
    else { root = (await loadGLB(`assets/models/props/${bike.model}.glb`)).scene; }
    o.dress?.(root);
    const wheels = [], brake = [];
    root.traverse((m) => {
      if (/^wheel_/.test(m.name)) wheels.push(m);
      if (m.name === 'stand') m.visible = false;
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      if (m.material.name === 'car_paint') { m.material = m.material.clone(); m.material.color = new THREE.Color(bike.color); }
      if (m.material.name === 'light_red') { m.material = m.material.clone(); brake.push(m.material); }
    });
    root.rotation.order = 'YZX';
    root.updateMatrixWorld(true);
    root.userData = { wheels, front: wheels.find((w) => w.name === 'wheel_F'), brake, radius: new THREE.Box3().setFromObject(wheels[0]).getSize(_v).y / 2 };
    for (const w of wheels) w.rotation.order = 'YXZ';
    o.shadows?.addDynamic(root, 2);
    // 다른 차 · 걷는 사람이 보는 이 스쿠터(life.js Traffic · Crowd.carAhead · BoothGates)
    root.userData.car = { guest: true, kind: 'scooter', bike: true, root, x: 0, y: 0, hx: 1, hy: 0, v: 0, s: 99, len: 1.75, away: 0 };
    o.blobs?.addCar(root.userData.car);
    return (this.models[bike.model] = root);
  }
  person(id) {
    let s = this.people.get(id);
    if (!s) {
      const a = this.o.cast.make(id, null, null, heroScale(id));        // (가방 없이)
      this.o.shadows?.addDynamic(a.holder);
      this.o.blobs?.addPerson(a);
      this.people.set(id, s = new Sitter(a));
      s.id = id;
    }
    return s;
  }

  build() {
    const o = this.o;
    this.things = new THREE.Group();
    this.things.name = 'scooter_game';
    o.scene.add(this.things);
    o.scene.add(this.root);
    this.car = this.root.userData.car;
    if (!o.traffic.cars.includes(this.car)) o.traffic.cars.push(this.car);
    this.driver = this.person(this.rider.id);
    this.driver.sit(o.scene, this.root, this.bike);
    // 바닥의 화살표, 내려 줄 곳
    const flat = { transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    this.arrows = new THREE.InstancedMesh(arrowGeometry(), new THREE.MeshBasicMaterial(flat), ARROWS);
    this.arrows.frustumCulled = false;
    this.arrows.renderOrder = 4;
    for (let i = 0; i < ARROWS; i++) this.arrows.setColorAt(i, GOLD);
    this.ring = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(ZONE - 1.3, ZONE - 1.3, 2.2, 48, 1, true), new THREE.MeshBasicMaterial({ map: ringTexture(), color: 0x57d6ff, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
    wall.position.y = 1.05; wall.renderOrder = 5;
    const disc = new THREE.Mesh(new THREE.RingGeometry(ZONE - 1.6, ZONE - 1.3, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...flat, color: 0x57d6ff, opacity: 0.9 }));
    disc.position.y = 0.07;
    this.sign = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, fog: false, toneMapped: false }));
    this.sign.position.y = 3.5; this.sign.renderOrder = 6;
    this.ring.add(wall, disc, this.sign);
    this.things.add(this.arrows, this.ring);
    // 셈
    this.st = { v: 0, steer: 0, w: 0 };
    this.time = this.s = 0;
    this.heights = new Map();
    this.comfort = new Comfort(this.bike, this.friend);
    this.log = [];                    // (헤드리스 확인: 부딪힘 · 턱 · 돌려놓기 { what, x, y, v, t })
    this.stats = { hits: 0, kerbs: 0, resets: 0, vmax: 0 };
    this.cam = { a: null, pos: new THREE.Vector3(), look: new THREE.Vector3(), d: 4.6, shake: 0 };
    this.bump = this.bumpV = this.pitch = this.roll = 0;
    this.sayT = this.msgT = this.calm = 0;
    this.pal = this.person(this.friend.id);
    this.pal.sit(o.scene, this.root, this.bike, true);
    this.gone = false;
    const e = this.line.at(this.line.length), h = o.groundAt(e.x, e.y), { t, w } = signTexture(this.course.to);
    this.end = { ...e, h };
    this.ring.position.set(e.x, h, -e.y);
    this.sign.material.map = t;
    this.sign.scale.set(1.15 * w, 1.15, 1);
    this.put(0);
    this.signals(true);
  }

  // 선의 s m 자리에 세워 둔다(출발, 길로 돌아오기)
  put(s) {
    const p = this.line.at(s), o = this.o;
    this.s = s;
    this.x = p.x; this.y = p.y;
    this.a = Math.atan2(p.dy, p.dx);
    Object.assign(this.st, { v: 0, steer: 0, w: 0 });
    this.feet = o.groundAt(p.x, p.y);
    const [f, r] = this.bike.axles, c = Math.cos(this.a), n = Math.sin(this.a), pl = o.player;
    this.gf = pl.groundAt(this.x + c * f, -(this.y + n * f), null, this.feet) ?? this.feet;
    this.gr = pl.groundAt(this.x + c * r, -(this.y + n * r), null, this.feet) ?? this.feet;
    this.pitch = Math.atan2(this.gf - this.gr, f - r);
    this.roll = this.bump = this.bumpV = 0;
    this.vy = 0;
    this.offT = this.wrongT = this.hitT = 0;
    this.slopes = [Math.tan(this.pitch), Math.tan(this.pitch)];
    this.cam.a = null;
    this.ax = this.ay = 0;
    // (그 자리에 있던 차는 잠시 뒤 정문에서 다시 들어온다: life.js Traffic 의 away)
    for (const c of o.traffic.cars) if (!c.guest && !(c.away > 0) && Math.hypot(c.x - this.x, c.y - this.y) < 6) { c.away = 4; c.root.visible = false; c.parkT = 0; c.parked = false; if (c.lane.user === c) c.lane.user = null; c.inDet = false; }
    this.clearStreet();
    this.pose(0);
  }

  // 신촌 거리 · 성산로에서 그 자리에 있던 차는 제 차로의 빈 곳으로 옮긴다
  clearStreet() {
    const cars = this.o.street?.cars ?? [];
    for (const c of cars) {
      if (Math.hypot(c.x - this.x, c.y - this.y) > c.len / 2 + 5) continue;
      for (let s = c.lane.length - 1; s > 0; s -= 9) {
        const p = c.lane.at(s);
        if (Math.hypot(p.x - this.x, p.y - this.y) < 40 || cars.some((q) => q !== c && Math.hypot(q.x - p.x, q.y - p.y) < (q.len + c.len) / 2 + 3)) continue;
        Object.assign(c, { s, x: p.x, y: p.y, v: 0 });
        break;
      }
    }
  }
  // 신호는 스쿠터에 맞춘다: 신촌 거리를 달리는 동안 그 거리의 신호(1)는 푸른 불, 성산로(2)는 스쿠터가 다가오면 붉은 불. 신호에 걸리고
  // 안 걸리고로 기록이 갈리지 않는다
  signals(first = false) {
    const S = this.o.street, G = S?.groups;
    if (!G?.[2] || this.y > -390) return;
    if (this.y < -500) { if (S.light(1, 0) !== 2 || G[1].t % G[1].cyc > G[1].green[0] - 1) { if (first || S.light(1, 0) === 0) G[1].t = 0; else G[1].t = G[1].green[0] - 1; } }
    if (this.y > -540) {
      const g = G[2], t = g.t % g.cyc, amber = g.green[0], cross = amber + S.amber + S.red;      // (성산로의 푸른 불 → 노란 불 → 모두 붉은 불 → 건너는 때)
      if (t < amber) g.t = amber; else if (t > cross + 2) g.t = cross + 2;
    }
  }

  stop() {
    this.closePicker();
    if (this.state === 'off' || this.state === 'loading') return;
    const o = this.o;
    this.closeResults();
    this.state = 'off';
    this.runId = null;
    for (const el of [this.hud, this.touchEl, this.call]) el.hidden = true;
    document.body.classList.remove('scooter');
    o.camera.fov = this.cam0;
    o.camera.updateProjectionMatrix();
    this.teardown();
    o.onQuit?.(this);
    this.release();
  }
  teardown() {
    const o = this.o, pl = o.player;
    this.engine.stop();
    const h = this.gone && this.pal?.a.holder, got = h && { x: h.position.x, z: h.position.z, yaw: h.rotation.y };
    const i = o.traffic.cars.indexOf(this.car);
    if (i >= 0) o.traffic.cars.splice(i, 1);
    this.root?.parent?.remove(this.root);
    for (const p of this.people.values()) { p.restore(); p.a.holder.parent?.remove(p.a.holder); }
    if (this.things) {
      this.things.traverse((m) => { if (m.isMesh || m.isSprite) { if (m.isMesh) m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); m.dispose?.(); } });
      this.things.parent?.remove(this.things);
      this.things = null;
    }
    if (this.hero) this.hero.holder.visible = true;
    this.hero = null;
    // (내린 자리에서, 내리기 전이면 스쿠터를 세운 자리에서 이어 걷는다)
    if (this.walking && got) pl.teleport(got.x, -got.z, got.yaw - Math.PI);
    else if (this.x !== undefined) { const [x, y] = pl.col.walkOut(this.x, this.y); pl.teleport(x, y, Math.PI / 2 * -1 + this.a); }
    Object.assign(pl, { scripted: false, hideBody: false, camOverride: null });
    this.root = null;
  }

  // ---------------------------------------------------------------- 매 프레임
  update(dt, t, paused) {
    if (!this.on || this.state === 'loading') return;
    if (this.paused !== paused) { this.paused = paused; this.release(); if (paused) this.engine.quiet(); }
    this.t = t;
    if (t > (this.aheadT || 0) || t < (this.aheadT || 0) - 2) { this.aheadT = t + 1; this.ahead(); }
    if (!paused) this.tick(dt);
    this.draw(paused ? 0 : dt);
  }

  input() {
    if (this.auto) return drive(this.bike, this.line, this.st, this.x, this.y, this.a, this.s, this.auto);
    const has = (w) => KEY[w].some((c) => this.keys.has(c)) || this.held.has(w);
    let steer = (has('left') ? 1 : 0) - (has('right') ? 1 : 0);
    if (this.pad.id !== null) steer = clamp(-(this.pad.x - this.pad.x0) / 52, -1, 1);
    return { steer, gas: has('gas') ? 1 : 0, brake: has('brake') ? 1 : 0 };
  }

  tick(dt) {
    if (this.state === 'count') {
      this.clock -= dt;
      const n = Math.ceil(this.clock);
      if (n !== this.shown && n > 0) { this.shown = n; this.big(String(n)); this.o.sound?.cue('beep'); }
      this.engine.set(0, 0);
      if (this.clock <= 0) { this.state = 'ride'; this.big('출발!'); this.o.sound?.cue('go'); this.talk('go'); }
      this.settle(dt);
      return;
    }
    if (this.state === 'ride') {
      this.time += dt;
      const inp = this.input();
      this.signals();
      this.ride(inp, dt);
      this.engine.set(inp.gas, Math.abs(this.st.v) / (this.bike.vmax / KMH));
      this.judge(inp, dt);
    } else {
      // (내리는 동안 · 끝난 뒤: 서 있는다)
      if (!this.resultsOpen) this.engine.set(0, 0);
      this.settle(dt);
      this.overT += dt;
      if (this.state === 'over' && !this.thanked && this.overT > ALIGHT.end + 0.1) {
        this.thanked = true;
        this.talk(this.comfort.k < 35 ? 'sick' : 'bye', true);
        if (this.comfort.k >= 35 && this.pal.a.actions['emote-yes']) play(this.pal.a, 'emote-yes', { once: true });
      }
      if (this.state === 'over' && this.overT > ALIGHT.end + 2.6 && !this.resultsOpen) this.openResults();    // (once they have waved: wave.js)
    }
  }
  settle(dt) { this.ax = this.ay = 0; this.st.v = 0; this.st.steer *= Math.exp(-dt * 6); this.springs(dt); this.pose(dt); }

  // 한 프레임을 0.3 m 보다 짧은 걸음으로 나눠 간다
  ride(inp, dt) {
    const o = this.o, pl = o.player, b = this.bike, st = this.st, load = this.friend.mass;
    const n = clamp(Math.ceil(Math.abs(st.v) * dt / 0.3), 1, 5), d = dt / n, [af, ar] = b.axles;
    const off = this.near?.off ?? 0;
    let ground = 'hard';
    if (off > 3.6 && o.sound?.ground) ground = o.sound.surface(this.x, this.y, this.feet);
    const env = { slope: Math.tan(this.pitch), ground };
    let ax = 0, ay = 0;
    for (let k = 0; k < n; k++) {
      const q = step(b, st, inp, env, load, d);
      ax += q.ax / n; ay += q.ay / n;
      this.a = wrapAngle(this.a + st.w * d);
      const c = Math.cos(this.a), s = Math.sin(this.a);
      let x = this.x + c * st.v * d, y = this.y + s * st.v * d;
      // 앞 · 뒤 원을 벽 · 나무 · 사람 · 차 밖으로
      const fx = x + c * HALF, fy = y + s * HALF, bx = x - c * HALF, by = y - s * HALF;
      let [gx, gy] = pl.col.resolve(fx, fy, R_BODY, pl.movers);
      const [hx, hy] = pl.col.resolve(bx, by, R_BODY, pl.movers);
      if (k === n - 1 && pl.walls.length) { const [wx, wz] = pl.pushFromWalls(gx, this.feet, -gy); gx = wx; gy = -wz; }
      const p1x = gx - fx, p1y = gy - fy, p2x = hx - bx, p2y = hy - by, l1 = Math.hypot(p1x, p1y), l2 = Math.hypot(p2x, p2y);
      if (l1 > 1e-4 || l2 > 1e-4) {
        const px = l1 > l2 ? p1x : p2x, py = l1 > l2 ? p1y : p2y, l = Math.max(l1, l2), nx = px / l, ny = py / l;
        x += px; y += py;
        this.a = wrapAngle(this.a + clamp((-s * p1x + c * p1y) - (-s * p2x + c * p2y), -0.12, 0.12));
        // (앞차에 닿으면 그 차와의 속도 차이만큼만: 그 차의 빠르기까지 줄어든다)
        const cv = this.carSpeed(x + c * HALF, y + s * HALF, c, s), vn = -(c * nx + s * ny) * (st.v - cv);
        if (vn > 0.05) { this.bang(vn); st.v = cv + (st.v - cv - Math.sign(st.v - cv) * vn) * (vn > 1.5 ? 0.55 : 0.97); }
      }
      // 두 바퀴 밑의 땅. 오르지 못할 턱이나 걷는 땅의 끝이면 가지 않는다
      const F = this.wheel(0, x + c * af, y + s * af, c, s), B = this.wheel(1, x + c * ar, y + s * ar, c, s);
      const f = F.h, r = B.h, ds = st.v * d;
      // (턱: 두 자리의 땅의 기울기로는 설명되지 않는 높이. 가파른 비탈은 턱이 아니다)
      const jump = (w, h0) => { const dh = w.h - h0, a = w.k0 * ds, b = w.k * ds; return dh - clamp(dh, Math.min(a, b) - 0.01, Math.max(a, b) + 0.01); };
      const df = f === null ? 9 : jump(F, this.gf), dr = r === null ? 9 : jump(B, this.gr), dir = st.v >= 0 ? df : dr;
      if (f === null || r === null || dir > STEP_MAX) { this.bang(Math.abs(st.v)); st.v *= -0.12; continue; }
      for (const h of [df, dr]) if (Math.abs(h) > KERB && Math.abs(h) < 1) {
        if (h > 0) st.v *= 0.86;
        this.bumpV += clamp(h, -0.2, 0.2) * 9;
        if (this.kerbT > 0) continue;
        this.kerbT = 0.35;
        this.stats.kerbs++;
        this.log.push({ what: 'kerb', x, y, v: st.v, t: this.time, h });
        this.comfort.kerb(Math.abs(h), Math.abs(st.v));
        this.engine.kerb();
        this.talk('kerb');
      }
      this.gf = f; this.gr = r; this.x = x; this.y = y;
      this.slopes = [F.k, B.k];
    }
    this.ax = ax; this.ay = ay;
    this.stats.vmax = Math.max(this.stats.vmax, st.v);
    this.comfort.feel(ax, ay, dt);
    if (inp.brake && ax < -4.8 && st.v > 5 && !(this.squealT > 0)) { this.engine.squeal(); this.squealT = 0.6; }
    for (const k of ['kerbT', 'hitT', 'squealT']) this[k] = Math.max(0, (this[k] || 0) - dt);
    this.springs(dt);
    this.pose(dt);
  }
  // (x, y) 에 닿은 차가 (c, s) 쪽으로 가는 빠르기(차가 아니면 0)
  carSpeed(x, y, c, s) {
    for (const l of [this.o.traffic.cars, this.o.street?.cars ?? []]) for (const o of l) {
      if (o.guest || o.away > 0 || (o.x - x) ** 2 + (o.y - y) ** 2 > (o.len / 2 + 1.4) ** 2) continue;
      return Math.max(0, o.v * (o.back ? -1 : 1) * ((o.hx ?? o.dx) * c + (o.hy ?? o.dy) * s));      // (dx · dy: town.js)
    }
    return 0;
  }
  // 바퀴 i 밑의 땅: 높이 h (걷는 땅이 없으면 null), 가는 쪽 (c, s) 의 기울기 k, 앞 걸음의 기울기 k0
  wheel(i, x, y, c, s) {
    // (광선은 그 바퀴가 지금 딛은 높이에서 시작한다: 비탈의 발치에서는 앞바퀴 자리가 가운데보다 0.5 m 넘게 높다)
    const pl = this.o.player, H = this.hitG ||= { y: 0, n: new THREE.Vector3(), level: false }, k0 = this.slopes?.[i] ?? 0, from = i ? this.gr : this.gf;
    pl.pos.y = from;
    if (pl.groundHit(x, -y, H)) return { h: H.y, k: H.n.y > 0.3 ? clamp(-(H.n.x * c - H.n.z * s) / H.n.y, -1, 1) : 0, k0 };
    return { h: pl.groundAt(x, -y, null, from), k: 0, k0 };
  }
  bang(v) {
    if (v < 1.2 || this.hitT > 0) return;
    this.hitT = HIT_COOL;
    this.stats.hits++;
    this.log.push({ what: 'hit', x: this.x, y: this.y, v, t: this.time });
    this.comfort.hit(v);
    this.cam.shake = Math.min(0.35, 0.06 + v * 0.03);
    this.engine.hit(clamp(v / 9, 0.35, 1));
    this.talk('hit', true);
  }
  // 높이 · 앞뒤 기울기는 두 바퀴의 땅을 따라, 옆 기울기는 도는 힘만큼. 턱을 넘으면 튄다
  springs(dt) {
    const [f, r] = this.bike.axles, y = (this.gf * -r + this.gr * f) / (f - r), e = 1 - Math.exp(-dt * 16);
    if (y >= this.feet - 0.02) { this.feet += (y - this.feet) * (1 - Math.exp(-dt * 24)); this.vy = 0; }
    else { this.vy = (this.vy || 0) - 14 * dt; this.feet = Math.max(y, this.feet + this.vy * dt - (this.feet - y) * e * 0.6); }
    this.pitch += (Math.atan2(this.gf - this.gr, f - r) - this.pitch) * e;
    const lean = clamp(-Math.atan((this.st.v * this.st.w) / 9.8), -0.6, 0.6);
    this.roll += (lean - this.roll) * (1 - Math.exp(-dt * 9));
    const soft = 0.6 + this.bike.soft;
    this.bumpV += (-this.bump * 190 - this.bumpV * 11 * soft) * dt;
    this.bump = clamp(this.bump + this.bumpV * dt, -0.05, 0.09);
  }

  // 스쿠터와 두 사람을 지금 자리에
  pose(dt) {
    const R = this.root, U = R.userData, st = this.st, pl = this.o.player;
    R.position.set(this.x, this.feet + Math.max(0, this.bump * 0.6), -this.y);
    R.rotation.set(this.roll, this.a, this.pitch + clamp(this.ax * 0.004, -0.04, 0.03));
    for (const w of U.wheels) w.rotation.z -= st.v * dt / U.radius;
    if (U.front) U.front.rotation.y = st.steer * clamp(0.5 - Math.abs(st.v) * 0.03, 0.06, 0.5);
    for (const m of U.brake) m.emissiveIntensity = this.ax < -1.2 || Math.abs(st.v) < 0.1 ? 3 : 0.35;
    const S = { steer: st.steer, ay: this.ay, ax: this.ax, bump: this.bump, still: Math.abs(st.v) < 0.6 };
    if (this.gone) S.look = this.overT > 0.9 ? -0.95 : -0.35;      // (운전하는 친구가 내리는 사람을 돌아봄)
    this.driver.update(dt, S);
    this.pal.update(dt, S);
    const c = this.car;
    c.x = this.x; c.y = this.y; c.hx = Math.cos(this.a); c.hy = Math.sin(this.a); c.v = Math.max(0, st.v);
    pl.pos.set(this.x, this.feet, -this.y);
    pl.heading = this.a + Math.PI / 2;             // (three 의 앞 (sin h, cos h) = 캠퍼스 (cos a, −sin a))
    pl.cam.orbit = 0;
  }

  // 코스를 따라가는지, 다 왔는지
  judge(inp, dt) {
    const st = this.st, n = this.near = this.line.near(this.x, this.y, this.s);
    if (n.off < OFF) this.s = n.s;
    const p = this.line.at(this.s), c = Math.cos(this.a), s = Math.sin(this.a);
    this.offT = n.off > OFF ? this.offT + dt : 0;
    this.wrongT = n.off < OFF && c * p.dx + s * p.dy < -0.5 && st.v > 2 ? this.wrongT + dt : 0;
    if (this.offT > OFF_T) this.msg(`길에서 벗어났어요 · ${this.o.mobile ? '「길로」' : 'R'}를 누르면 돌아가요`, 0.3);
    else if (this.wrongT > 1.2) this.msg('반대쪽으로 가고 있어요', 0.3);
    const left = Math.hypot(this.x - this.end.x, this.y - this.end.y);
    if (left < ZONE && this.line.length - this.s < ZONE + 2) {
      if (Math.abs(st.v) < STOP_V) { this.arrive(); return; }
      this.msg('여기예요! 멈춰 주세요', 0.2);
    }
    // 친구의 말: 놀라거나(승차감이 깎일 때), 시원하거나
    if (this.ay > 5.2 || this.ay < -5.2) this.talk('bend');
    else if (this.ax < -5 && st.v > 4) this.talk('brake');
    else if (st.v > 13.5 && (this.calm += dt) > 2.5) { this.calm = -20; this.talk('fast'); }
    else if (this.pitch > 0.075 && st.v < 9 && inp.gas) this.talk('hill');
  }
  back() {
    if (this.state !== 'ride') return;
    this.stats.resets++;
    this.log.push({ what: 'reset', x: this.x, y: this.y, v: 0, t: this.time });
    this.put(this.s);
    this.msg('길로 돌아왔어요', 1.2);
  }

  arrive() {
    const o = this.o;
    this.st.v = 0;
    this.release();
    o.sound?.cue('buzzer');
    this.big('도착!');
    // 길가(오른쪽)로 내려선다: 뒷자리 옆 한 걸음 떨어진 곳
    const c = Math.cos(this.a), s = Math.sin(this.a), fwd = this.bike.back[0] + 0.1, side = 1.02;
    let x = this.x + c * fwd + s * side, y = this.y + s * fwd - c * side;
    [x, y] = o.player.col.resolve(x, y, 0.32);
    const g = (gx, gz) => o.player.groundAt(gx, gz, null, this.feet + 0.1) ?? this.feet;
    this.pal.alight(_v.set(x, g(x, -y), -y).clone(), Math.atan2(this.x + c * 0.1 - x, y - this.y - s * 0.1), this.driver, g);
    this.gone = true;
    this.thanked = false;
    this.overT = 0;
    this.state = 'over';
    this.ring.visible = this.arrows.visible = false;
  }

  // ---------------------------------------------------------------- 보이는 것
  draw(dt) {
    this.camera(dt);
    this.guide();
    this.drawHud(dt);
  }
  camera(dt) {
    const o = this.o, C = o.camera, K = this.cam, over = this.gone ? 1 : 0, pl = o.player, v = Math.abs(this.st.v), u = clamp(v / 18, 0, 1);
    if (K.a === null) { K.a = this.a; K.side = 0; K.d = 4.5; K.fast = true; K.feet = this.feet; }
    K.a = wrapAngle(K.a + wrapAngle(this.a - K.a) * (1 - Math.exp(-dt * (2.6 + 2.6 * u))));
    K.d += (4.3 + 1.5 * u - 0.5 * over - K.d) * (1 - Math.exp(-dt * 2.5));
    K.side += (0.75 * over - K.side) * (1 - Math.exp(-dt * 1.6));      // (내릴 때는 왼쪽 뒤로 돌아 두 사람을 봄)
    K.feet += (this.feet - K.feet) * (1 - Math.exp(-dt * 10));
    K.shake = Math.max(0, K.shake - dt * 0.6);
    const c = Math.cos(K.a - K.side), s = Math.sin(K.a - K.side), sh = K.shake * 0.35, up = 2.15 + 0.25 * u;
    const pos = K.pos.set(this.x - c * K.d + (Math.random() - 0.5) * sh, K.feet + up + (Math.random() - 0.5) * sh, -(this.y - s * K.d));
    // (건물 안으로 들어가지 않게 당기고, 땅 위로)
    for (let i = 1; i <= 8; i++) {
      const q = _v.set(this.x, K.feet + 1.6, -this.y).lerp(pos, i / 8);
      if (pl.col.insideBuilding(q.x, -q.z)) { pos.lerpVectors(q.set(this.x, K.feet + 1.6, -this.y), pos, Math.max(0.15, (i - 1.5) / 8)); pos.y += 0.5; break; }
    }
    const g = pl.hf.height(pos.x, -pos.z) + 0.7;
    if (pos.y < g) pos.y = g;
    const ld = 3.2 * (1 - K.side), look = K.look.set(this.x + c * ld, K.feet + 1.15 + ld * Math.tan(this.pitch) * 0.6, -(this.y + s * ld));
    let fov = this.cam0 + 9 * u * u;
    if (C.aspect < 1) fov = Math.max(fov, 62);
    if (this.view) {
      const V = this.view, ca = Math.cos(this.a), sa = Math.sin(this.a);
      pos.set(this.x - ca * (V.back ?? 0) + sa * (V.side ?? 0), this.feet + (V.up ?? 1.3), -(this.y - sa * (V.back ?? 0) - ca * (V.side ?? 0)));
      look.set(this.x + ca * (V.fwd ?? 0), this.feet + (V.look ?? 0.8), -(this.y + sa * (V.fwd ?? 0)));
      fov = V.fov ?? 40;
    }
    pl.camOverride = { pos, look, k: 1 };
    C.position.copy(pos);
    C.lookAt(look);
    pl.cam.set.copy(pos);
    if (Math.abs(C.fov - fov) > 0.01) { C.fov = fov; C.updateProjectionMatrix(); }
  }

  // 앞길의 화살표: 선을 따라 GAP m 마다 땅에 붙은 채, 지금 빠르기로는 돌기 어려운 굽이 앞에서는 붉게
  guide() {
    const M = this.arrows, L = this.line;
    if (!M.visible) return;
    const k0 = Math.ceil((this.s + 5) / GAP), t = this.t || 0, v = this.st.v, moved = k0 !== this.k0 || this.kLine !== L;
    let n = 0;
    for (let i = 0; i < ARROWS; i++) {
      const k = k0 + i, s = k * GAP;
      if (s > L.length - 3) break;
      if (moved) {
        const p = L.at(s);
        let h = this.heights.get(k);
        if (!h) { const g = this.o.groundAt; this.heights.set(k, h = [g(p.x, p.y), g(p.x + p.dx * 0.6, p.y + p.dy * 0.6), g(p.x - p.dx * 0.6, p.y - p.dy * 0.6)]); }
        _o.position.set(p.x, Math.max(h[0], (h[1] + h[2]) / 2) + 0.07, -p.y);
        _o.rotation.set(Math.atan2(h[1] - h[2], 1.2), Math.atan2(-p.dx, p.dy), 0, 'YXZ');
        _o.updateMatrix();
        M.setMatrixAt(i, _o.matrix);
      }
      const d = s - this.s, vb = bendSpeed(L, s, this.bike.grip * 0.7, -3, 7), hot = vb * vb + 2 * this.bike.brake * 0.45 * Math.max(0, d - 4) < v * v;
      const f = 0.5 + 0.5 * Math.cos(k * 0.9 - t * 6);
      M.setColorAt(i, _c.copy(hot ? HOT : GOLD).lerp(PALE, hot ? 0 : f * 0.6).multiplyScalar(0.8 + 0.3 * f));
      n++;
    }
    this.k0 = k0; this.kLine = L;
    M.count = n;
    if (moved) M.instanceMatrix.needsUpdate = true;
    M.instanceColor.needsUpdate = true;
    this.ring.children[0].rotation.y = t * 0.5;
    // (팻말은 멀리서 찾는 것: 다가가면 흐려진다)
    this.sign.material.opacity = clamp((Math.hypot(this.x - this.end.x, this.y - this.end.y) - 9) / 8, 0, 1);
  }

  talk(what, now = false) {
    const t = this.t || 0;
    if (!now && t < (this.sayNext || 0)) return;
    this.sayNext = t + (what === 'hit' ? 2 : 4.5);
    this.call.textContent = pick(SAY[what]);
    this.callA = this.pal.a;
    this.callT = t + 1.7;
  }
  big(text) {
    const el = this.el.big;
    el.textContent = text;
    el.classList.toggle('small', text.length > 3);
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    this.bigT = performance.now() + (text.length > 1 ? 1200 : 900);
  }
  msg(text, secs) {
    const m = this.el.msg;
    if (m.textContent !== text) m.textContent = text;
    m.hidden = false;
    this.msgT = performance.now() + secs * 1000;
  }
  drawHud() {
    const E = this.el, set = (el, s) => { if (el.textContent !== s) el.textContent = s; }, now = performance.now();
    set(E.time, lapTime(this.time, 1));
    set(E.speed, String(Math.round(Math.abs(this.st.v) * KMH)));
    const k = Math.round(this.comfort.k);
    set(E.ride, `${k}`);
    E.bar.style.width = `${k}%`;
    E.bar.className = k > 66 ? '' : k > 33 ? 'mid' : 'low';
    set(E.who, `${nameOf(this.friend.id)}의 승차감`);
    set(E.to, this.course.to);
    set(E.left, `${Math.max(0, Math.round(this.line.length - this.s))} m`);
    if (E.big.textContent && now > this.bigT) E.big.textContent = '';
    if (!E.msg.hidden && now > this.msgT) E.msg.hidden = true;
    if (!E.how.hidden && this.time > 7) E.how.hidden = true;
    const on = this.callT > (this.t || 0) && !!this.callA?.holder.parent;
    if (on) {
      const h = this.callA.holder, seated = !!this.callA.seated;
      _v.copy(h.position); _v.y += (seated ? 1.05 : 1.75) * h.scale.y + 0.2;
      _v.project(this.o.camera);
      this.call.style.transform = `translate(${((_v.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - _v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
    }
    if (this.call.hidden === on) this.call.hidden = !on;
  }

  // ---------------------------------------------------------------- 입력
  release() { this.keys.clear(); this.held.clear(); this.pad.id = null; this.knob.hidden = true; this.touchEl.querySelectorAll('.on').forEach((b) => b.classList.remove('on')); }
  listen() {
    addEventListener('keydown', (e) => {
      if (this.pickOpen) { if (e.code === 'Escape') { e.stopImmediatePropagation(); this.closePicker(); } return; }
      if (this.resultsOpen) { if (e.code === 'Escape') { e.stopImmediatePropagation(); this.stop(); } return; }
      if (!this.on || this.state === 'loading' || this.paused || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (Object.values(KEY).some((l) => l.includes(e.code))) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyR') this.back();
      if (e.code === 'KeyH') this.engine.horn();
    }, true);
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
    const T = this.touchEl, pad = T.querySelector('.pad'), P = this.pad;
    const move = (e) => { P.x = e.clientX; const d = clamp(P.x - P.x0, -52, 52); this.knob.style.transform = `translate(${(P.x0 + d).toFixed(0)}px, ${P.y0.toFixed(0)}px)`; };
    pad.addEventListener('pointerdown', (e) => {
      if (P.id !== null) return;
      e.preventDefault();
      pad.setPointerCapture?.(e.pointerId);
      Object.assign(P, { id: e.pointerId, x0: e.clientX, y0: e.clientY });
      this.knob.hidden = false;
      move(e);
    });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === P.id) move(e); });
    const up = (e) => { if (e.pointerId === P.id) { P.id = null; this.knob.hidden = true; } };
    pad.addEventListener('pointerup', up);
    pad.addEventListener('pointercancel', up);
    for (const [cls, what] of [['.b-gas', 'gas'], ['.b-brake', 'brake']]) {
      const b = T.querySelector(cls);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('on'); this.held.add(what); });
      const off = () => { b.classList.remove('on'); this.held.delete(what); };
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    T.querySelector('.b-back').addEventListener('click', () => this.back());
    T.querySelector('.b-horn').addEventListener('pointerdown', (e) => { e.preventDefault(); this.engine.horn(); });
  }

  // ---------------------------------------------------------------- 창
  dom() {
    const mk = (id, html) => { const el = document.createElement('div'); el.id = id; el.hidden = true; el.innerHTML = html; document.body.appendChild(el); return el; };
    this.hud = mk('scooterhud', `<div class="bar"><div class="time"><small>시간</small><b>0:00.0</b></div>
      <div class="speed"><small>속도</small><b>0</b><i>km/h</i></div>
      <div class="ride"><small class="who">승차감</small><b>100</b><u><i></i></u></div>
      <div class="to"><small>상대</small><b>0 m</b></div></div>
      <p class="msg" hidden></p><div class="big"></div>
      <p class="how"><kbd>↑</kbd>가속 <kbd>↓</kbd>브레이크 <kbd>← →</kbd>방향 <kbd>H</kbd>경적 <kbd>R</kbd>길로 돌아오기 <kbd>Esc</kbd>메뉴</p>`);
    const q = (s) => this.hud.querySelector(s);
    this.el = { time: q('.time b'), speed: q('.speed b'), ride: q('.ride b'), bar: q('.ride u i'), who: q('.who'), to: q('.to small'), left: q('.to b'), msg: q('.msg'), big: q('.big'), how: q('.how') };
    this.call = mk('scootercall', '');
    this.touchEl = mk('scootertouch', `<div class="pad"><span>◀ 방향 ▶</span></div><i class="knob" hidden></i>
      <button type="button" class="b-back">길로</button><button type="button" class="b-horn">빵빵</button><button type="button" class="b-brake">브레이크</button><button type="button" class="b-gas">가속</button>`);
    this.knob = this.touchEl.querySelector('.knob');
    this.pickEl = mk('scooterpick', `<div class="card" role="dialog" aria-label="스쿠터 태워주기"><h2>스쿠터 태워주기</h2>
      <p class="lead"></p>
      <section><h3 class="whose"></h3><div class="riders"></div></section>
      <section class="who"><h3>태울 친구</h3><div class="friends"></div></section>
      <section><h3>코스</h3><div class="courses"></div></section>
      <div class="btns"><button type="button" class="go">출발하기</button><button type="button" class="close">닫기</button></div></div>`);
    this.pickEl.addEventListener('click', (e) => {
      if (e.target === this.pickEl) { this.closePicker(); return; }
      const b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('go')) this.begin();
      else if (b.classList.contains('close')) this.closePicker();
      else for (const k of ['rider', 'friend', 'course']) if (b.dataset[k]) { this.sel[k] = b.dataset[k]; this.marks(); }
    });
    this.resEl = mk('scooterresult', '<div class="card" role="dialog" aria-label="스쿠터 태워주기 결과"></div>');
    this.resEl.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('quit')) this.stop();
      else { const again = b.classList.contains('again'); this.stop(); if (again) this.begin(); else { this.o.player.enabled = false; this.openPicker({ walking: this.walking }); } }
    });
  }
  // walking: 산책하다가 열었나(minigames.js _openCourt)
  openPicker({ walking = false } = {}) {
    if (this.on || this.pickOpen) return;
    this.pickOpen = true;
    this.walking = walking;
    const riders = walking ? ridersFor(this.o.hero()) : RIDERS;
    if (!riders.some((r) => r.id === this.sel.rider)) this.sel.rider = riders[0].id;
    const P = this.pickEl, best = readRecords(safeGet(RECORDS));
    const face = (id) => `<canvas width="96" height="96" data-face="${id}"></canvas>`;
    P.querySelector('.who').hidden = walking;
    P.querySelector('.lead').textContent = walking ? '친구의 스쿠터 뒤에 얻어 타고 가요. 급하게 서거나 부딪히면 깜짝 놀라요. 시간과 승차감으로 학점이 나와요.'
      : '친구를 뒤에 태우고 데려다줘요. 급하게 서거나 부딪히면 친구가 놀라요. 시간과 승차감으로 학점이 나와요.';
    P.querySelector('.whose').textContent = walking ? '누구의 스쿠터를 얻어 탈까요?' : '운전하는 친구와 스쿠터';
    P.querySelector('.riders').innerHTML = riders.map((r) => `<button type="button" data-rider="${r.id}">${face(r.id)}<b>${nameOf(r.id)}</b><strong style="--c:${r.bike.color}">${r.bike.name}</strong>
      <span class="stats">${BARS.map(([n, f]) => `<span>${n}<i><u style="width:${Math.round(100 * clamp(f(r.bike), 0.05, 1))}%"></u></i></span>`).join('')}</span><small>${r.bike.note}</small></button>`).join('');
    P.querySelector('.friends').innerHTML = FRIENDS.map((f) => `<button type="button" data-friend="${f.id}">${face(f.id)}<span><b>${nameOf(f.id)}</b><small>${f.note}</small></span></button>`).join('');
    P.querySelector('.courses').innerHTML = COURSES.map((c) => { const r = best[c.id][0]; return `<button type="button" data-course="${c.id}"><b>${c.name}</b><small>${c.desc}</small><em>약 ${(lineOf(c).length / 1000).toFixed(1)} km${r ? ` · 내 최고 ${r.grade} (${lapTime(r.time, 1)})` : ''}</em></button>`; }).join('');
    P.querySelectorAll('canvas[data-face]').forEach((c) => {
      const src = this.o.portrait?.(c.dataset.face);
      try { if (src?.width) { const w = src.width; c.getContext('2d').drawImage(src, w * 0.22, 0, w * 0.56, w * 0.56, 0, 0, 96, 96); } } catch { /* 빈 얼굴 */ }
    });
    this.marks();
    P.hidden = false;
    P.querySelector('.go').focus({ preventScroll: true });
  }
  marks() {
    for (const k of ['rider', 'friend', 'course']) this.pickEl.querySelectorAll(`button[data-${k}]`).forEach((b) => { const on = b.dataset[k] === this.sel[k]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }
  closePicker(keep = false) {
    if (!this.pickOpen) return;
    this.pickOpen = false;
    this.pickEl.hidden = true;
    if (!keep) this.o.onPickClosed?.();
  }
  openResults() {
    const comfort = Math.round(this.comfort.k), time = Math.round(this.time * 10) / 10;
    const { points, grade } = score(this.course, time, comfort);
    const rec = { at: Date.now(), name: this.course.name, time, comfort, points, grade, rider: this.rider.id, friend: this.friend.id };
    const { all, rank, total } = addRecord(readRecords(safeGet(RECORDS)), this.course.id, rec);
    safeSet(RECORDS, JSON.stringify(all));
    this.result = { ...rec, rank, hits: this.stats.hits };
    this.resultsOpen = true;
    this.engine.quiet();
    this.resEl.firstElementChild.innerHTML = `<h2>${this.course.name}</h2><p class="grade">${grade}</p>
      <p class="sub">${lapTime(time, 1)} · 승차감 ${comfort} · ${points}점</p>
      <p class="sub small">최고 속도 ${Math.round(this.stats.vmax * KMH)} km/h · 부딪힘 ${this.stats.hits}번 · 덜컹한 턱 ${this.stats.kerbs}번</p>
      <p class="rec">${rank === 1 ? (total > 1 ? '내 새 기록!' : '첫 기록!') : `내 기록 ${rank}번째 (${total}번 가운데)`}</p>
      <ol>${all[this.course.id].slice(0, 5).map((r) => `<li class="${r === rec ? 'me' : ''}"><b>${r.grade}</b><span>${nameOf(r.rider)} · ${nameOf(r.friend)}</span><span>${lapTime(r.time, 1)} · 승차감 ${r.comfort}</span></li>`).join('')}</ol>
      <div class="btns"><button type="button" class="again">한 번 더</button><button type="button" class="pick">스쿠터 · 코스 다시 고르기</button><button type="button" class="quit">그만하기</button></div>`;
    this.resEl.hidden = false;
    this.resEl.querySelector('.again').focus({ preventScroll: true });
  }
  closeResults() { this.resultsOpen = false; this.resEl.hidden = true; }
}
