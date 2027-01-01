// 캠퍼스 사람들 (people.html): every model of the cast on one page, without the campus. One renderer draws each
// person into the rectangle of their card (a scissored viewport over the page), so seventeen people cost one WebGL
// context. Drag turns them all (or the chips: front, right, back, left), other chips pick the clip everybody plays,
// a click opens one person large from the four sides at once; there the looks the crowd gives that model
// (characters.js crowdLook) can be tried on; a hero's card has the link to walk as them. people.html#<id> opens that
// person. mountPeople() builds it all into a box (people.html's page; the first page's old #people/<id> addresses come here).
// 슛 and 패스 are the basketball games' motions (ballpose.js, loaded when one is picked): each person catches a pass
// and shoots as they do on the court (the men one-handed, the women the two-handed set shot), or picks a ball up off
// the ground and chest-passes it as the friend in the 1-minute game does. 드리블 ~ 블록 are 농구 시합's own (pickup.js):
// its clips (hoops-*.glb) and the arms over them (hoopspose.js), loaded when one is picked; the lay-up and the dunk go
// up at a ring before the person, without the run up to it (the clip's strides on the spot).
import * as THREE from 'three';
import { Cast, PEOPLE, STUDENTS, HEROES, HERO, NAMED, heroScale, crowdLook, play, speaks, faceClock } from './characters.js';
import { lineTime } from './talk.js';
import { HERO_BAGS, crowdBag } from './bags.js';
import { windTime } from './materials.js';
import { isWoman, kindOf, tallOf } from './who.js';
import './people.css';
import { smoothstep } from './num.js';

// the thirteen you can walk as first (by their names and colleges), then the others
const IDS = [...HEROES, ...Object.keys(PEOPLE).filter((id) => !HEROES.includes(id))];
const title = (id) => (NAMED[id] ? `${NAMED[id].name} [${NAMED[id].college}]` : kind(id));
const sub = (id) => (!HERO[id] && NAMED[id] ? kind(id) : '');
const kind = (id) => (STUDENTS.includes(id) ? (isWoman(id) ? '여학생' : '남학생') : kindOf(id) === 'prof' ? '교수님' : '교직원');
// the clips to show: [label, clip, once, ball motion (over the clip)]
const MOVES = [['서 있기', 'idle'], ['둘러보기', 'idle-look'], ['팔짱', 'idle-fold'], ['이야기', 'talk'], ['전화', 'phone'],
  ['인사', 'emote-yes', true], ['걷기', 'walk'], ['뛰기', 'run'], ['앉기', 'sit'], ['슛', 'idle', false, 'shoot'], ['패스', 'idle', false, 'pass'],
  ['드리블', 'idle', false, 'dribble'], ['드리블 달리기', 'idle', false, 'drive'], ['수비', 'idle', false, 'guard'], ['가로채기', 'idle', false, 'steal'],
  ['레이업', 'idle', false, 'layup'], ['덩크', 'idle', false, 'dunk'], ['블록', 'idle', false, 'block'],
  ['주먹 불끈', 'idle', false, 'pump'], ['박수', 'idle', false, 'clap'], ['만세 점프', 'idle', false, 'leap'], ['아쉬움', 'idle', false, 'knees']];
// 농구 시합's motions (hoopspose.js), those of them that go up at a ring, and the joy after a basket or a win (and
// the side that lost)
const JOYS = new Set(['pump', 'clap', 'leap', 'knees']);
const HOOP = new Set(['dribble', 'drive', 'guard', 'steal', 'layup', 'dunk', 'block', ...JOYS]), AT_RING = new Set(['layup', 'dunk']);
let BP = null;                           // ballpose.js, once a ball motion is picked
let HP = null, RIGS = null;              // hoopspose.js and the game's clips, once one of its motions is picked
// the sides to look from: the person turned by this much (0: facing the view; their left is +x)
const SIDES = [['앞', 0], ['오른쪽', Math.PI / 2], ['뒤', Math.PI], ['왼쪽', -Math.PI / 2]];
const SEAT = 0.43, THIGH = 0.085;       // a bench's seat and the hips over it (life.js)
const GAP = 12;                          // metres between two people in the one scene: each alone in their view
// 「승민으로 걷기」, 「준호로 걷기」 (받침이 있으면 으로, 없거나 ㄹ이면 로)
const withRo = (name) => { const j = (name.charCodeAt(name.length - 1) - 0xac00) % 28; return name + (j > 0 && j !== 8 ? '으로' : '로'); };
const MARKUP = `
  <div class="bar">
    <div class="chips" id="moves" role="radiogroup" aria-label="동작"></div>
    <div class="chips" id="sides" role="group" aria-label="보는 방향"></div>
    <label class="opt"><input type="checkbox" id="spin" checked /> 천천히 돌리기</label>
    <label class="opt"><input type="checkbox" id="bags" /> 가방</label>
  </div>
  <p class="hint">앞 · 오른쪽 · 뒤 · 왼쪽을 누르거나 좌우로 끌어 돌려 봅니다. 한 사람을 누르면 네 방향을 한 번에 크게 보고, 군중 속에서 입는 다른 옷차림도 볼 수 있습니다. 이름이 있는 열세 명은 게임에서 주인공으로 고를 수 있고, 자기 단과대 앞에서 산책을 시작합니다. 「슛」과 「패스」는 농구장과 1분 슛 게임의 동작입니다: 남자는 한 손 슛, 여자는 두 손 세트슛을 쏘고, 「패스」는 게임에서 공을 건네주는 친구의 동작(공 줍기 · 체스트 패스)입니다. 「드리블」부터 「아쉬움」까지는 농구 시합의 동작입니다: 레이업 · 덩크는 사람 앞의 골대로 뛰어오르고(달려오는 길은 빼고 제자리에서), 덩크는 게임에서는 성구만 합니다. 「주먹 불끈」 · 「박수」는 골을 넣은 뒤, 「만세 점프」 · 「아쉬움」은 시합이 끝난 뒤의 동작입니다.</p>
  <p id="status">사람들을 불러오는 중…</p>
  <div id="grid"></div>
  <div id="zoom" hidden>
    <article>
      <div class="views">
        <div class="stage one" hidden></div>
        <div class="stage q" data-yaw="0"><span>앞</span></div>
        <div class="stage q" data-yaw="0.5"><span>오른쪽</span></div>
        <div class="stage q" data-yaw="1"><span>뒤</span></div>
        <div class="stage q" data-yaw="-0.5"><span>왼쪽</span></div>
      </div>
      <div class="cap">
        <div><b></b><small></small></div>
        <div class="btns">
          <a class="walk" hidden></a>
          <button type="button" class="face">얼굴 가까이</button>
          <button type="button" class="mode">한 방향으로 크게</button>
          <button type="button" class="other">다른 옷차림</button>
          <button type="button" class="own" hidden>원래 옷차림</button>
          <button type="button" class="close">닫기</button>
        </div>
      </div>
    </article>
  </div>`;

// root: the box to fill; prefix: the address of an opened person before their id ('#' → people.html#p04), base: the
// address with nobody opened ('' → people.html, '#people' → the first page's tab)
export function mountPeople(root, { prefix = '#', base = '' } = {}) {
  const $ = (s) => root.querySelector(s);
  root.classList.add('people-view');
  root.innerHTML = MARKUP;
  const canvas = document.body.appendChild(Object.assign(document.createElement('canvas'), { className: 'people-gl' }));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);

  // the soft shade under a person, and the box they sit on
  const blob = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    r.addColorStop(0, 'rgba(40,36,30,.42)'); r.addColorStop(1, 'rgba(40,36,30,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false });
    const geo = new THREE.PlaneGeometry(1.1, 0.8).rotateX(-Math.PI / 2);
    return () => new THREE.Mesh(geo, m);
  })();
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x8a7458, roughness: 0.9 });
  const benchGeo = new THREE.BoxGeometry(0.62, SEAT, 0.42).translate(0, SEAT / 2, 0);

  const cast = new Cast();
  const slots = [];              // { id, el, x, a, pivot, bench, look }
  const query = new URLSearchParams(location.search), rate = Math.min(1, Math.max(0.05, +query.get('slow') || 1));
  let move = MOVES[0], yaw = 0.4, yawTo = null, spin = true, bags = false, dragUntil = 0, zoom = null, four = true, face = false;
  const _v = new THREE.Vector3();

  function dress(slot) {
    const { id } = slot;
    if (slot.a) { slot.pivot.remove(slot.a.holder); slot.a.mixer.stopAllAction(); }
    const n = slot.look;
    const bag = !bags || move[1] === 'sit' ? null : n == null ? HERO_BAGS[id] ?? crowdBag(id, 7) : crowdBag(id, n);
    slot.a = cast.make(id, bag, n == null ? null : crowdLook(id, n), n == null ? heroScale(id) : null);
    slot.pivot.add(slot.a.holder);
    pose(slot);
  }
  // 이야기 and 인사: the person says a line as people of the campus do (no bubble here: the mouth moves and they smile,
  // seen from near: 「얼굴 가까이」), one after another, each in their own time
  const LINES = ['어, 안녕! 어디 가?', '밥 먹었어? 학관 갈래?', '이따 독다방에서 볼래?', '수업 끝났어? 같이 가자!', '오랜만이다! 잘 지냈어?'];
  function chat(slot) {
    const hi = move[1] === 'emote-yes', t = faceClock.t;
    if (!(hi || move[1] === 'talk') || t < slot.sayAfter) return;
    const n = slots.indexOf(slot), text = hi ? '안녕!' : LINES[(n + slot.said++) % LINES.length], dur = lineTime(text);
    speaks(slot.a.holder, text, t + 0.2, t + 0.2 + dur);
    slot.sayAfter = hi ? Infinity : t + dur + 0.8 + (n % 5) * 0.3;
  }
  function pose(slot) {
    const a = slot.a, [, clip, once, ball] = move;
    slot.sayAfter = 0; slot.said = 0;
    a.holder.position.y = 0;
    a.holder.position.z = 0;
    slot.bench.visible = clip === 'sit';
    slot.form?.rest();
    slot.form = null;
    if (slot.ball) slot.ball.visible = false;
    if (slot.hoop) slot.hoop.visible = false;
    if (HOOP.has(ball) && BP && HP) { hoopPose(slot); return; }
    if (ball && BP) {
      play(a, 'idle', { fade: 0 });
      a.mixer.update(0.3);
      slot.form = new BP.BallForm(a);
      if (!slot.ball) { slot.ball = BP.makeBall(); slot.pivot.add(slot.ball); }
      slot.bt = 0;
      return;
    }
    if (once) play(a, clip, { once: true, then: 'idle', fade: 0.2 });
    else play(a, a.actions[clip] ? clip : 'idle', { fade: 0.3 });
    if (clip === 'sit') {
      // the hips THIGH over the seat, as the game seats people (life.js)
      a.mixer.update(1);
      a.holder.updateMatrixWorld(true);
      const legs = ['UpperLegL', 'UpperLegR'].map((b) => a.root.getObjectByName(b)).filter(Boolean);
      const hip = legs.length ? legs.reduce((s, b) => s + b.getWorldPosition(_v).y, 0) / legs.length : 0.29 * a.tall;
      a.holder.position.y = SEAT + THIGH - hip;
    }
  }
  // the ball motions, looped: catch a pass from the right, hold, shoot (let go at the top of the jump); or pick a ball up
  // off the ground, hold it and chest-pass it forward. The ball hangs on the pivot (it turns with the person)
  const SHOOT_T = 3.0, PASS_T = 2.7;
  let ballAt = null;                       // (window.__people.ballAt: hold every ball motion at this time, for looking at a pose)
  const _w = new THREE.Vector3(), _l = new THREE.Vector3();
  function ballStep(slot, dt) {
    const f = slot.form, a = slot.a, b = slot.ball, pv = slot.pivot;
    if (!f || !b) return;
    const { SHOT, PASS, PICK, hopAt, R, G } = BP;
    pv.updateMatrixWorld(true);
    const kind = move[3], T = kind === 'shoot' ? SHOOT_T : PASS_T;
    if (ballAt !== null) { slot.bt = ballAt; slot.flying = null; dt = 0; }
    slot.bt = (slot.bt + dt) % T;
    const u = slot.bt;
    const toWorld = (v) => pv.localToWorld(_w.copy(v));
    const put = (world) => b.position.copy(pv.worldToLocal(_l.copy(world)));
    a.holder.position.y = 0;
    a.holder.position.z = 0;
    b.visible = true; b.scale.setScalar(1);
    if (kind === 'shoot') {
      const CATCH = 0.45, HOLD = 0.5, t = u - CATCH - HOLD, tr = SHOT.TOP;
      if (u < CATCH) {
        // the pass coming in from the right, at the chest
        const k = u / CATCH, to = pv.worldToLocal(f.holdPoint(0, 1.6, new THREE.Vector3()));
        b.position.set(-f.sx * 2.6, 1.15, 1.6).lerp(to, k);
        b.position.y += 0.15 * 4 * k * (1 - k);
        f.pose('catch', { at: toWorld(b.position), w: Math.min(1, k * 2.2) });
        slot.flying = null;
      } else if (u < CATCH + HOLD) {
        f.pose('hold', { w: 1, t: u - CATCH });
        put(f.ball);
      } else if (!slot.flying) {
        a.holder.position.y = hopAt(f.one, t);
        f.pose('shot', { t, tr, w: 1 });
        if (f.ball) put(f.ball);
        else {
          // let go: towards a rim 4.2 m ahead, 3.05 m up (out of the picture)
          const p0 = pv.worldToLocal(f.from.clone()), Tf = 1.05;
          slot.flying = { p0, v: new THREE.Vector3(-p0.x / Tf, (3.05 - p0.y + 0.5 * G * Tf * Tf) / Tf, (4.2 - p0.z) / Tf), t: 0 };
        }
      }
      if (slot.flying) {
        const fl = slot.flying;
        fl.t += dt;
        b.position.copy(fl.p0).addScaledVector(fl.v, fl.t);
        b.position.y -= 0.5 * G * fl.t * fl.t;
        b.rotation.x -= dt * 8;
        if (t < tr + SHOT.FLICK + SHOT.FOLLOW) { a.holder.position.y = hopAt(f.one, t); f.pose('shot', { t, tr, w: 1 }); }
        else f.pose('free', { w: Math.max(0, 1 - (t - tr - SHOT.FLICK - SHOT.FOLLOW) / 0.3) });
      }
    } else {
      const HOLD = 0.35, t = u - PICK.UP - HOLD;
      const ground = toWorld(f.K.ground);
      if (u < PICK.UP) {
        f.pose('pick', { t: u, at: ground, w: 1 });
        if (f.ball) put(f.ball); else put(ground);
        slot.flying = null;
      } else if (u < PICK.UP + HOLD) {
        f.pose('hold', { w: 1 });
        put(f.ball);
      } else if (!slot.flying) {
        f.pose('pass', { t, w: 1 });
        if (f.ball) put(f.ball);
        else {
          const p0 = pv.worldToLocal(f.from.clone()), Tf = 0.55;
          slot.flying = { p0, v: new THREE.Vector3(0, 0.4 / Tf + 0.5 * G * Tf, 4 / Tf), t: 0 };
        }
      }
      if (slot.flying) {
        const fl = slot.flying;
        fl.t += dt;
        b.position.copy(fl.p0).addScaledVector(fl.v, fl.t);
        b.position.y -= 0.5 * G * fl.t * fl.t;
        if (t < PASS.FOLLOW) f.pose('pass', { t, w: 1 });
        else f.pose('free', { w: Math.max(0, 1 - (t - PASS.FOLLOW) / 0.3) });
        // the next ball on the ground, growing in
        const back = T - u;
        if (back < 0.35) { b.position.copy(pv.worldToLocal(_l.copy(ground))); b.scale.setScalar(Math.max(0.01, 1 - back / 0.35)); }
        else if (fl.t > 0.6) b.visible = false;
      }
    }
  }

  // ---------------------------------------------------------------- 농구 시합's motions (hoopspose.js)
  // the person as the game keeps a player (p), the clips of the game added to the actor, the ball and (the lay-up,
  // the dunk) a ring before them: the ring's centre RING_D m ahead, its board behind it (see-through: the view from
  // the front looks through it)
  const RIM_Z = 3.05, BOARD = 0.375;
  const hoopMats = { rim: new THREE.MeshStandardMaterial({ color: 0xd2541c, roughness: 0.5, metalness: 0.3 }),
    net: new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.6 }),
    board: new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }) };
  function makeHoop() {
    const g = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.011, 8, 32).rotateX(Math.PI / 2), hoopMats.rim);
    rim.position.y = RIM_Z;
    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.16, 0.4, 12, 3, true), hoopMats.net);
    net.position.y = RIM_Z - 0.2;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.05), hoopMats.board);
    board.position.set(0, 3.425, BOARD);
    // (the ring and its net hinge at the board: a dunk's hand pulls the front down, hoopspose.js rimDip)
    const ring = new THREE.Group();
    ring.position.set(0, RIM_Z, BOARD);
    rim.position.set(0, 0, -BOARD);
    net.position.set(0, -0.2, -BOARD);
    ring.add(rim, net);
    g.add(ring, board);
    g.ring = ring;
    return g;
  }
  function hoopPose(slot) {
    const a = slot.a, kind = move[3], src = cast.models[slot.id];
    play(a, 'idle', { fade: 0 });
    a.mixer.update(0.3);
    const form = new BP.BallForm(a);
    if (!a.hoops) { HP.addHoops(a, RIGS[src?.rig]); a.hoops = true; }
    slot.form = form;
    slot.keep = new HP.ArmKeep(a.root);
    const meta = RIGS[src?.rig]?.meta || {}, h = tallOf(slot.id) * a.tall, reachW = form.ok ? HP.reachOf(form, a) : 1.1 * h;
    const dunk = kind === 'dunk', jumpH = 0.5;
    slot.hp = { a, form, h, reachW, meta, t: 0, z: 0, lift: 0, drib: 0, cross: null, gone: false, relT: 0, jT: 2 * Math.sqrt(2 * jumpH / BP.G), jumpH,
      lay: AT_RING.has(kind) ? { tg: 0.42, TJ: dunk ? HP.LAY.dunkTJ : HP.LAY.TJ, H: dunk ? HP.dunkH(reachW) : HP.layH(60), ux: 0, uy: 1, dunk, hang: HP.DUNK.hang } : null,
      stop: dunk ? HP.DUNK.stop : HP.LAY.stop };
    if (!slot.ball) { slot.ball = BP.makeBall(); slot.pivot.add(slot.ball); }
    if (AT_RING.has(kind)) {
      if (!slot.hoop) { slot.hoop = makeHoop(); slot.pivot.add(slot.hoop); }
      slot.hoop.position.z = slot.hp.stop;
      slot.hoop.visible = true;
    }
    // the clip under it: one that runs by itself, or one the step sets the time of (time scale 0)
    const A = a.actions, name = { dribble: 'b-stand', drive: 'b-dribble', guard: 'b-guard', steal: 'b-guard', layup: 'b-layup', dunk: 'b-layup', block: 'b-jump', leap: 'b-jump' }[kind];
    slot.hp.clip = A[name] && (meta[name] || !AT_RING.has(kind) && kind !== 'block' && kind !== 'leap') ? name : null;
    // (at once, not by a fade: a held time steps the mixer by 0, and a fade would stay where it began)
    const act = play(a, slot.hp.clip || 'idle', { fade: 0 });
    for (const x of Object.values(a.actions)) if (x !== act) x.stop();
    if (act) { act.stopFading(); act.enabled = true; act.setEffectiveWeight(1); }
    if (act && (AT_RING.has(kind) || kind === 'block' || kind === 'leap') && slot.hp.clip) act.timeScale = 0;
    slot.bt = 0;
    slot.flying = null;
  }
  // one step of the motion, looped: the clip, the feet off the floor, the arms and the ball
  function hoopStep(slot, dt) {
    const p = slot.hp, a = p.a, b = slot.ball, pv = slot.pivot, kind = move[3], { G, R } = BP;
    const T = AT_RING.has(kind) ? p.lay.tg + p.lay.TJ + 1.0 : kind === 'block' ? 0.1 + p.jT + 0.9 : kind === 'steal' ? 1.3 : JOYS.has(kind) ? HP.JOY[kind] + 0.5 : 1e9;
    if (ballAt !== null) { slot.bt = ballAt; dt = 0; }
    slot.bt = (slot.bt + dt) % T;
    pv.updateMatrixWorld(true);
    const act = p.clip ? a.actions[p.clip] : null, local = (w) => pv.worldToLocal(w.clone());
    // the body at time t: the clip's time, the feet off the floor, the holder put down by the clip's own rise
    const body = (t, dtm) => {
      p.t = t;
      let lift = 0, z = 0;
      if (AT_RING.has(kind)) {
        z = HP.layZ(p.lay, (t - p.lay.tg) / p.lay.TJ, kind === 'dunk');
        if (act && p.meta[p.clip]) { const c = HP.layClipAt(p.meta[p.clip], p.lay, t, a.tall); act.time = c.time; lift = c.lift; }
      } else if (kind === 'leap') {
        const L = HP.joyLeap(Math.min(t, HP.JOY.leap));
        z = L.z;
        if (act && p.meta[p.clip]) { const c = HP.jumpClipAt(p.meta[p.clip], L.k, HP.LEAP.jT, a.tall, HP.LEAP.tc); act.time = c.time; lift = c.lift; }
      } else if (kind === 'block') {
        const u = (t - 0.1) / p.jT;
        z = u > 0 && u < 1 ? p.jumpH * 4 * u * (1 - u) : 0;
        if (act && p.meta[p.clip]) { const c = HP.jumpClipAt(p.meta[p.clip], t, p.jT, a.tall); act.time = c.time; lift = c.lift; }
        // (down: up out of the landing's crouch and into standing, not held in the clip's last frame)
        const idle = a.actions.idle, u2 = (t - 0.1 - p.jT - 0.1) / 0.45, s = u2 <= 0 ? 0 : u2 >= 1 ? 1 : u2 * u2 * (3 - 2 * u2);
        if (act && idle && idle !== act) {
          if (s > 0) { if (!idle.isRunning()) idle.play(); idle.enabled = true; idle.timeScale = 0; idle.time = 0; idle.setEffectiveWeight(s); }
          else idle.stop();
          act.setEffectiveWeight(1 - s);
        }
      }
      a.holder.position.y = Math.max(0, z + lift);
      // (hanging from the ring after the dunk: the body swings on under it)
      a.holder.position.z = kind === 'dunk' ? HP.DUNK.swing * HP.dunkSwing(p.lay, t - p.lay.tg) : 0;
      p.z = z;
      p.lift = lift;
      slot.keep.restore();
      a.mixer.update(dtm);
      a.holder.updateMatrixWorld(true);
      slot.keep.capture();
    };
    // (the lay-up, the dunk: where the ball left the hand, from the pose at that time, if this step went past it)
    const dunk = kind === 'dunk', relT = p.lay ? p.lay.tg + (dunk ? HP.DUNK.rel : p.lay.TJ * 0.4) : Infinity;
    const rimAt = (back, zz) => pv.localToWorld(new THREE.Vector3(0, zz, p.stop - back));
    if (slot.bt < relT) slot.flying = null;
    else if (!slot.flying && p.form.ok) {
      body(relT, 0);
      p.gone = false;
      slot.flying = { p0: local(HP.poseLay(p, HP.axesOf(p), rimAt, dunk, true)) };
      slot.keep.mark();
    }
    p.gone = slot.bt >= relT; p.relT = relT;
    body(slot.bt, dt);
    const X = HP.axesOf(p);
    b.visible = kind !== 'guard' && kind !== 'steal' && kind !== 'block' && !JOYS.has(kind);
    b.scale.setScalar(1);
    if (!p.form.ok) { slot.keep.mark(); return; }
    if (kind === 'dribble' || kind === 'drive') {
      // (the bounce's phase from the time, so a held time shows it too)
      const sp = kind === 'drive' ? (p.meta['b-dribble']?.speed || 2.5) * a.tall : 0;
      p.drib = (p.t / BP.dribblePeriod(sp)) % 1;
      b.position.copy(local(HP.poseDribble(p, X, pv.getWorldPosition(new THREE.Vector3()).y, 0, sp).ball));
    } else if (kind === 'guard') { if (!p.clip) HP.poseGuard(p, X); else p.form.rest(); }
    else if (kind === 'steal') HP.poseSteal(p, X, null);
    else if (kind === 'block') {
      // (a shot coming up before him: the right hand swings at it at the top of the jump, as in 농구 시합 (pickup.js
      //  poseJump), and it drops off forward)
      const { stick, close } = HP.BLOCK, tc = 0.1 + p.jT / 2 - 0.05, k = p.t - tc;
      // (before his right shoulder, out in front: where a right hand goes up to)
      const rl = pv.worldToLocal(X.o.clone().add(X.r)).sub(pv.worldToLocal(X.o.clone()));
      const L0 = new THREE.Vector3(0, p.reachW + 0.4, 0.9).addScaledVector(rl, 0.22), dl = new THREE.Vector3(0, -0.45, 1).normalize();
      let bl;
      if (k < 0) bl = new THREE.Vector3(0, 1.9, 2.2).lerp(L0, smoothstep(1 + k / 0.45));
      else if (k < stick) bl = L0.clone().addScaledVector(dl, 0.1 * (k / stick) ** 2);
      else { const f = k - stick; bl = L0.clone().addScaledVector(dl, 0.1 + 2.5 * f); bl.y = Math.max(R, bl.y - 0.5 * G * f * f); }
      b.position.copy(bl);
      b.visible = true;
      if (!slot.swat || p.t < slot.swatT) slot.swat = { side: 1, hit: null };
      slot.swatT = p.t;
      const S = slot.swat, bw = pv.localToWorld(bl.clone());
      if (k >= 0) S.hit = { k };
      HP.poseJump(p, X, null, k > stick && S.W0 ? null : { ball: bw, w: smoothstep((p.t - 0.1) / 0.15), on: k > 0 ? smoothstep(k / (close * stick)) : 0 }, S);
    }
    else if (JOYS.has(kind)) { if (p.t < HP.JOY[kind]) HP.poseJoy(p, X, { kind, t: p.t }); else p.form.rest(); }
    else {
      // the lay-up, the dunk: let go at the top (the dunk: slammed through the ring), the ball through the net and down
      const ring = new THREE.Vector3(0, RIM_Z, p.stop);
      // (the dunk's ball stays in the hand through the swing, into the ring)
      const held = HP.poseLay(p, X, rimAt, dunk, dunk ? p.t < relT + HP.DUNK.slam : !p.gone);
      if (slot.hoop?.ring) slot.hoop.ring.rotation.x = -HP.rimDip(p.lay, p.t - p.lay.tg);
      if (held) b.position.copy(local(held));
      else if (slot.flying) {
        const fl = { t: p.t - relT }, p0 = slot.flying.p0;
        if (dunk) {
          const k = fl.t - HP.DUNK.slam, z0 = RIM_Z - HP.DUNK.sink;
          b.position.set(0, Math.max(R, z0 - 5.5 * k - 0.5 * G * k * k), p.stop - HP.DUNK.short + HP.DUNK.drift * Math.min(k, 0.5));
        } else {
          const Tf = 0.5, v = ring.clone().sub(p0).divideScalar(Tf);
          v.y += 0.5 * G * Tf;
          const k = Math.min(fl.t, Tf);
          b.position.copy(p0).addScaledVector(v, k);
          b.position.y -= 0.5 * G * k * k;
          if (fl.t > Tf) { const k2 = fl.t - Tf; b.position.y = Math.max(R, RIM_Z - 2.2 * k2 - 0.5 * G * k2 * k2); }
        }
        b.rotation.x = -fl.t * 6;
        // (the next ball: back in the hand as the loop starts again; out of sight once it is down)
        if (b.position.y <= R + 1e-3 && fl.t > 0.9) b.visible = false;
      }
    }
    slot.keep.mark();
  }

  function addSlot(id, el, look = null) {
    const pivot = new THREE.Group();
    const slot = { id, el, x: slots.length * GAP, a: null, pivot, bench: new THREE.Mesh(benchGeo, benchMat), look };
    pivot.position.x = slot.x;
    slot.bench.position.z = -0.06;
    pivot.add(blob(), slot.bench);
    scene.add(pivot);
    slots.push(slot);
    dress(slot);
    return slot;
  }

  async function setMove(m) {
    if (m[3] && !BP) BP = await import('./ballpose.js');
    if (HOOP.has(m[3]) && !RIGS) { HP = await import('./hoopspose.js'); RIGS = await HP.loadHoops(); }
    move = m;
    root.querySelectorAll('#moves button').forEach((b) => { b.classList.toggle('on', b.textContent === m[0]); b.setAttribute('aria-checked', b.textContent === m[0]); });
    // (a seated person carries no bag: dress() sees to it either way)
    for (const s of slots) if (bags) dress(s); else pose(s);
  }

  // ---------------------------------------------------------------- the page
  for (const m of MOVES) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = m[0]; b.setAttribute('role', 'radio');
    b.addEventListener('click', () => setMove(m));
    $('#moves').appendChild(b);
  }
  const setSpin = (on) => { spin = on; $('#spin').checked = on; };
  for (const [label, to] of SIDES) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.addEventListener('click', () => { setSpin(false); yawTo = to; });
    $('#sides').appendChild(b);
  }
  $('#spin').addEventListener('change', (e) => { spin = e.target.checked; yawTo = null; });
  $('#bags').addEventListener('change', (e) => { bags = e.target.checked; for (const s of slots) dress(s); });

  // drag on a person: everybody turns; a press without a drag opens that person
  function turnable(el, onTap) {
    let x0 = null, moved = 0;
    el.addEventListener('pointerdown', (e) => { x0 = e.clientX; moved = 0; el.setPointerCapture?.(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0;
      x0 = e.clientX; moved += Math.abs(dx);
      yaw += dx * 0.012; yawTo = null;
      dragUntil = performance.now() + 2500;
    });
    const up = (e) => { if (x0 !== null && moved < 5 && e.type === 'pointerup') onTap?.(); x0 = null; };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  const bar = $('.bar'), views = $('#zoom .views');
  const zoomEl = $('#zoom'), zoomStage = zoomEl.querySelector('.stage.one'), quarters = [...zoomEl.querySelectorAll('.stage.q')];
  function setFour(on) {
    four = on;
    zoomStage.hidden = on;
    for (const q of quarters) q.hidden = !on;
    zoomEl.querySelector('.mode').textContent = on ? '한 방향으로 크게' : '네 방향 한 번에';
  }
  zoomEl.querySelector('.mode').addEventListener('click', () => setFour(!four));
  function setFace(on) { face = on; zoomEl.querySelector('.face').textContent = on ? '온몸 보기' : '얼굴 가까이'; }
  zoomEl.querySelector('.face').addEventListener('click', () => setFace(!face));
  function openZoom(id, push = true) {
    if (!PEOPLE[id] || !cast.models[id]) return;
    if (!zoom) zoom = addSlot(id, zoomStage);
    zoom.id = id; zoom.look = null;
    dress(zoom);
    zoomEl.querySelector('b').textContent = title(id);
    zoomEl.querySelector('small').textContent = [sub(id), HERO[id] ? `${HERO[id].place}에서 산책을 시작하는 주인공` : ''].filter(Boolean).join(' · ');
    zoomEl.querySelector('.own').hidden = true;
    zoomEl.hidden = false;
    const walk = zoomEl.querySelector('.walk');
    walk.hidden = !HERO[id];
    if (HERO[id]) { walk.textContent = `${withRo(HERO[id].name)} 걷기`; walk.href = `play.html?hero=${id}`; }
    if (push && location.hash !== prefix + id) history.replaceState(null, '', prefix + id);
  }
  // (the address back to the list's; not when the address has gone elsewhere: the first page's other tabs)
  function closeZoom(address = true) {
    zoomEl.hidden = true;
    if (address) history.replaceState(null, '', location.pathname + location.search + base);
  }
  const idOf = () => (location.hash.startsWith(prefix) ? location.hash.slice(prefix.length) : '');
  zoomEl.querySelector('.close').addEventListener('click', () => closeZoom());
  zoomEl.addEventListener('click', (e) => { if (e.target === zoomEl) closeZoom(); });
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && !zoomEl.hidden) closeZoom(); });
  zoomEl.querySelector('.other').addEventListener('click', () => {
    zoom.look = zoom.look == null ? 1 + Math.floor(Math.random() * 40) : zoom.look + 1;
    dress(zoom);
    zoomEl.querySelector('.own').hidden = false;
  });
  zoomEl.querySelector('.own').addEventListener('click', (e) => { zoom.look = null; dress(zoom); e.target.hidden = true; });
  turnable(zoomStage);
  for (const q of quarters) q.addEventListener('click', () => { yaw = +q.dataset.yaw * Math.PI; yawTo = null; setSpin(false); setFour(false); });
  addEventListener('hashchange', () => { const id = idOf(); if (PEOPLE[id]) openZoom(id, false); else if (!zoomEl.hidden) closeZoom(location.hash.startsWith(prefix)); });

  // ---------------------------------------------------------------- drawing
  // (the page's width, not innerWidth: a phone's browser widens that to whatever sticks out of the page, and a canvas
  //  as wide as it would then hold it there)
  function fit() {
    const w = document.documentElement.clientWidth, h = innerHeight;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    // (the canvas scrolls with the page between two frames, so the people do not lag behind their cards)
    canvas.style.transform = `translate(${scrollX}px, ${scrollY}px)`;
  }
  // top, bottom: the part of the window people may be drawn in (the canvas lies over the page: under the bar of moves,
  // or within the opened person's views)
  function draw(slot, el, top0, bottom0) {
    const r = el.getBoundingClientRect(), H = innerHeight, y0 = Math.max(r.top, top0), y1 = Math.min(r.bottom, bottom0);
    if (y1 - y0 < 1 || r.right < 0 || r.left > document.documentElement.clientWidth || r.width < 2) return;
    renderer.setViewport(r.left, H - r.bottom, r.width, r.height);
    renderer.setScissor(r.left, H - y1, r.width, y1 - y0);
    camera.aspect = r.width / r.height;
    // the whole person in view: 2.1 m of height at the person's place, or less of it across a narrow card; from near
    // (the opened person only) the head and the shoulders
    const near = face && slot === zoom;
    const top = tallOf(slot.id) * slot.a.tall + slot.a.holder.position.y - (move[1] === 'sit' ? 0.42 * slot.a.tall : 0);
    const ring = AT_RING.has(move[3]);
    const tall = near ? 0.62 : ring ? 4.1 : move[3] ? 2.6 : 2.1, wide = near ? 0.5 : ring ? 2.0 : move[3] ? 1.4 : /^(walk|sprint|run|sit|emote)/.test(move[1]) ? 1.25 : 0.92;
    const d = Math.max(tall, wide / camera.aspect) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const y = near ? top - 0.2 : ring ? 1.95 : move[3] ? 1.15 : 0.9;
    camera.position.set(slot.x, y + (near ? 0.02 : 0.12), d);
    camera.lookAt(slot.x, y, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  const clock = new THREE.Clock();
  let shown = true;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.1);
    // (the box out of sight, the first page's other tab: nothing drawn, the canvas left clear)
    if (!root.offsetParent) {
      if (shown) { renderer.setScissorTest(false); renderer.clear(); shown = false; }
      return;
    }
    shown = true;
    windTime.value += dt;                       // (the blink's clock)
    faceClock.t += dt;                          // (and the clock of what people say)
    if (yawTo !== null) {
      const d = Math.atan2(Math.sin(yawTo - yaw), Math.cos(yawTo - yaw));       // (the short way round)
      yaw += d * (1 - Math.exp(-dt * 9));
      if (Math.abs(d) < 1e-3) { yaw = yawTo; yawTo = null; }
    } else if (spin && performance.now() > dragUntil) yaw += dt * 0.35;
    fit();
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    const open = !zoomEl.hidden, within = (open ? views : bar).getBoundingClientRect();
    const y0 = Math.max(0, open ? within.top : within.bottom), y1 = open ? Math.min(innerHeight, within.bottom) : innerHeight;
    for (const s of slots) {
      if ((s === zoom) !== open) continue;
      if (HOOP.has(move[3]) && s.hp) hoopStep(s, dt * rate);
      else {
        s.a.mixer.update(dt);
        chat(s);
        if (move[3]) ballStep(s, dt);
      }
      if (s === zoom && four) {
        for (const q of quarters) { s.pivot.rotation.y = +q.dataset.yaw * Math.PI; draw(s, q, y0, y1); }
        continue;
      }
      s.pivot.rotation.y = yaw;
      draw(s, s.el, y0, y1);
    }
  }

  (async () => {
    const status = $('#status');
    let done = 0;
    try { await cast.load(IDS, () => { status.textContent = `사람들을 불러오는 중… ${Math.round(100 * ++done / (IDS.length + 2))}%`; }); }
    catch (e) { status.textContent = '사람들을 불러오지 못했습니다.'; console.error(e); return; }
    status.remove();
    const grid = $('#grid');
    for (const id of IDS) {
      const card = document.createElement('figure');
      card.className = 'card'; card.id = 'card-' + id;
      card.innerHTML = '<div class="stage"></div><figcaption><b></b><small></small></figcaption>';
      card.querySelector('b').textContent = title(id);
      card.querySelector('small').textContent = sub(id);
      if (HERO[id]) card.querySelector('b').insertAdjacentHTML('beforeend', '<em>주인공</em>');
      grid.appendChild(card);
      turnable(card.querySelector('.stage'), () => openZoom(id));
      addSlot(id, card.querySelector('.stage'));
    }
    // (people.html?move=덩크&slow=0.3#p04: that move from the start, the game's motions at that rate, one person opened)
    setMove(MOVES.find((m) => m[0] === query.get('move')) || MOVES[0]);
    if (PEOPLE[idOf()]) openZoom(idOf(), false);
    window.__people = { slots, cast, scene, renderer, setMove, MOVES, openZoom, setFour, setFace, set yaw(v) { yaw = v; yawTo = null; }, set spin(v) { setSpin(v); },
      set ballAt(v) { ballAt = v; } };
    frame();
  })();
}
