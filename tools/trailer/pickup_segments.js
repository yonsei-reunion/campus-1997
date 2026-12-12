// 농구 시합 안내 영상(약 80초)의 장면들. tools/trailer/intro_page.js 뒤에 넣는다(intro.mjs --segments pickup_segments.js).
// 순서와 자르는 곳은 pickup_video.py 가 정한다. 여기서는 장면마다 카메라 · 자막 · 게임 조작만.
// 게임(web/src/pickup.js)은 그대로 돌고, 조작하는 선수는 키(I.key)로 움직인다. 보여 줄 장면의 결과(들어가는 슛, 속는
// 수비, 크로스오버에 걸리는 수비)는 그 순간의 Math.random 을 정해 둔 값으로 바꿔 정한다(luck). 카메라는 코트 좌표
// (x 골대 쪽, y 대강당 반대쪽, z 위)로 놓는다(pickup.view: { pos, look, fov } 또는 { p, dx, dy, dz, lx, lz, fov }).
// 게임의 소리(공 튀김 · 림 · 그물 · 호루라기 …)는 녹음하지 않고 프레임마다 표시(sfx_*)로 남겨 pickup_video.py 가 합성한다.
(() => {
  const I = window.__iv, y = window.__y97;
  const { seg, show, line, key, hud, toWalk, toBird, birdCam, step, settle, smooth, lerp, clamp, FPS, DT, $ } = I;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (ok, ms = 15000) => { for (let k = 0; k < ms / 50 && !ok(); k++) await sleep(50); return ok(); };
  const untilDo = async (ok, max = 600, dt = DT) => { for (let k = 0; k < max && !ok(); k++) { step(dt); if (k % 6 === 5) await sleep(0); } return ok(); };

  // 자막: 고르는 창 옆에 둘 때의 폭
  const css = document.createElement('style');
  css.textContent = '#iv .cap.narrow { max-width: 760px; } #iv .cap.narrow span { margin-top: 0; }';
  document.head.appendChild(css);
  // 게임의 화면 요소: 걷기 화면의 것은 숨기고, 농구 시합의 HUD(점수 · 이름표 · 게이지 · 외침)는 그대로
  const WALK_OFF = '#hud > *, #toast, #birdpins, #tourbar, #birdbar { display: none !important; }';
  const PK_OFF = '#pickuphud, #pickuplabel, #pickupcalls, #pickupgauge, #pickuptouch { display: none !important; }';

  // 게임의 소리를 표시로: 소리마다 이름(과 세기)
  const EV = [];
  const hookSfx = (g) => {
    if (g.sfx.__hooked) return;
    g.sfx.__hooked = true;
    for (const k of ['bounce', 'rim', 'board', 'swish', 'catch', 'whistle', 'buzzer', 'beep', 'scuff']) {
      const f = g.sfx[k].bind(g.sfx);
      g.sfx[k] = (...a) => { EV.push(`sfx_${k}${typeof a[0] === 'number' ? '@' + a[0].toFixed(2) : a[0] === true ? '@long' : ''}`); return f(...a); };
    }
  };
  const marks = (...more) => { const m = [...EV.splice(0), ...more.filter(Boolean)]; return m.length ? m.join(',') : undefined; };
  // 정해 둔 운: fn 을 부르는 동안 Math.random 이 seq 를 차례로 돌려줌(다 쓰면 원래대로)
  const luck = (obj, name, seqOf) => {
    const f = obj[name].bind(obj);
    obj[name] = (...a) => {
      const s = seqOf(...a);
      if (!s) return f(...a);
      const R = Math.random;
      let k = 0;
      Math.random = () => (k < s.length ? s[k++] : R());
      try { return f(...a); } finally { Math.random = R; }
    };
  };
  // 때를 정한 일들: [[초, fn], …] 을 한 번씩
  const sched = (list) => { const done = new Set(); return (t) => list.forEach(([at, fn], k) => { if (t >= at && !done.has(k)) { done.add(k); fn(); } }); };

  // 경기를 엶: 걷기 화면으로 간 뒤 고른 팀으로 바로 시작(고르는 창 없이). ours / theirs: 선수 id(포지션 차례로)
  const game = async ({ hero, ours, theirs, mode = 'half', n = 3, goal = 0, level = 'easy', ready = true }) => {
    await toWalk(hero);
    $('#news .close')?.click();
    const g = await y.loadPickup();
    if (g.state !== 'off') g.stop();
    Object.assign(g.prefs, { mode, n, mins: 2, level, goal });
    g.hero = hero;
    g.teams = [ours, theirs];
    hookSfx(g);
    await g.begin();
    await waitFor(() => g.state === 'play', 30000);
    // (보여 줄 장면을 상대가 끊지 않게: 패스 길을 끊지 않고, 손을 뻗지 않음)
    g.level = { ...g.level, cut: 0, steal: 0 };
    if (ready) await untilDo(() => g.phase === 'live', 400);
    g.el.msg.hidden = true; g.msgT = 0;
    EV.length = 0;
    return g;
  };
  const who = (g, id) => g.players.find((p) => p.id === id);
  const put = (p, x, yy, dir = 0) => Object.assign(p, { x, y: yy, vx: 0, vy: 0, dir, state: 'free', t: 0, z: 0, stun: 0, cool: 0 });
  // 공을 p 에게(조작하는 선수로)
  const hand = (g, p) => { g.give(p); p.state = 'free'; g.ctrl = p; g.mustClear = false; };
  // 다른 선수들을 멀리(하프라인 쪽으로) 두고 그 자리에 세워 둠: 보여 줄 둘레를 비움
  const away = (g, keep) => g.players.forEach((p, i) => { if (!keep.includes(p)) { put(p, g.F.rimX - 11.5 - (i % 3) * 0.9, -4.5 + (i % 4) * 2.8, 0); p.stun = 1e9; } });
  // 첫 프레임의 카메라: 장면의 카메라를 놓고 두 프레임 진행(게임의 카메라는 한 프레임 늦게 놓임)
  const prime = (self) => { self.cam(0); settle(2); EV.length = 0; };
  // 그 선수의 「놓기 좋은 때」에 Space 를 뗌(다음 프레임에서 그때에 가장 가까워질 때)
  const releaseAtTop = (g, p, st) => {
    if (st.held && p.state === 'shoot' && p.tr === null && Math.abs(p.t + DT - p.top) <= DT / 2 + 1e-6) { key('Space', false); st.held = false; }
  };
  const press = (code, ms, st) => { key(code, true); st.up = st.up || []; st.up.push([code, ms]); };

  // ---------------------------------------------------------------- 1. 하늘에서 농구장으로
  seg.p_open = {
    n: Math.round(6.5 * FPS),
    async init() {
      hud(WALK_OFF + PK_OFF);
      const g = this.g = await game({ hero: 'p04', ours: ['p09', 'p13', 'p03', 'p04'], theirs: ['p01', 'p02', 'p16', 'p06'], mode: 'full', n: 4, level: 'normal' });
      g.auto = true;
      settle(150);
      prime(this);
    },
    // 백양로 쪽 높은 곳에서 대강당을 등진 코트를 내려다보며 내려와 코트 위로
    cam(t) {
      const u = smooth(t / 6.4);
      this.g.view = { pos: [lerp(-16, -4, u), lerp(34, 15, u), lerp(36, 11, u)], look: [lerp(0, 1, u), lerp(-4, -1, u), lerp(2, 0.5, u)], fov: lerp(52, 50, u) };
    },
    step(i, t) {
      this.cam(t);
      step();
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('title', 'title', '<b>농구 시합</b><span>대강당 앞 농구장에서 하는 농구 시합</span><small>신촌 캠퍼스 1997 · 미니 게임</small>', t, 0.4, 6.3, { fade: 0.5 });
      return { mark: marks() };
    },
  };

  // ---------------------------------------------------------------- 2. 고르는 창: 선수 · 팀 · 규칙
  seg.p_pick = {
    n: Math.round(13 * FPS),
    async init() {
      // (창을 오른쪽으로 줄여 두고 왼쪽에 자막)
      hud(WALK_OFF + '#pickuppick { justify-items: end !important; padding-right: 26px !important; background: rgba(10,18,28,.38) !important; } #pickuppick .card { transform: scale(.86) !important; transform-origin: right center !important; }');
      await toWalk('p04');
      $('#news .close')?.click();
      const g = this.g = await y.loadPickup();
      Object.assign(g.prefs, { mode: 'half', n: 3, mins: 2, level: 'normal', goal: 0 });
      g.hero = 'p04';
      g.openPicker();
      settle(20);
      const q = (s) => g.pickEl.querySelector(s);
      const click = (s) => q(s)?.click();
      const white = () => [...g.pickEl.querySelectorAll('.teams .white button')].map((b) => b.dataset.who);
      const bench = () => [...g.pickEl.querySelectorAll('.bench button')].map((b) => b.dataset.who);
      this.run = sched([
        [1.4, () => click('.heroes button[data-id="p09"]')],
        [5.0, () => { this.w = white()[1]; click(`button[data-who="${this.w}"]`); }],
        [6.4, () => click(`button[data-who="${bench()[0]}"]`)],
        [9.4, () => click('button[data-goal="11"]')],
        [10.8, () => click('button[data-goal="21"]')],
      ]);
    },
    step(i, t) {
      this.run(t);
      step();
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('c1', 'cap narrow', '<span>선수 열둘 가운데 한 명을 골라요</span>', t, 0.4, 4.4);
      show('c2', 'cap narrow', '<span>두 선수를 차례로 누르면 팀을 바꿔요</span>', t, 4.6, 8.6);
      show('c3', 'cap narrow', '<span>시간제, 또는 동네 농구처럼 <i>11점 · 21점 내기</i></span>', t, 8.8, 12.8);
      return { mark: marks() };
    },
  };

  // ---------------------------------------------------------------- 3. 체크로 시작(하프코트 21점 내기)
  seg.p_check = {
    n: Math.round(7 * FPS),
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p09', ours: ['p09', 'p12', 'p04'], theirs: ['p01', 'p10', 'p06'], goal: 21, ready: false });
      g.auto = true;
      await untilDo(() => g.phase === 'ready' && g.readyT < 0.5, 200);
      g.el.msg.hidden = true; g.msgT = 0;
      prime(this);
    },
    cam() { const x0 = this.g.F.rimX - 8.4; this.g.view = { pos: [x0 + 2.2, -6.4, 2.6], look: [x0 + 1.6, 0.3, 1.1], fov: 42 }; },
    step(i, t) {
      const g = this.g;
      this.cam(t);
      step();
      line('l', '수비에게 공을 건넸다 받으며 시작해요', t, 0.5, 6.8);
      return { mark: marks(), note: g.dead?.stage || g.phase };
    },
  };

  // ---------------------------------------------------------------- 4. 패스: 흰 고리, 길게 누르면 띄우는 패스
  seg.p_pass = {
    n: Math.round(10 * FPS),
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p09', ours: ['p09', 'p13', 'p04'], theirs: ['p01', 'p02', 'p06'] });
      const F = g.F, me = who(g, 'p09'), sg = who(g, 'p13'), c = who(g, 'p04');
      put(me, F.rimX - 7.6, 0.4); put(sg, F.rimX - 4.6, 4.6); put(c, F.rimX - 1.6, -2.8);
      for (const o of g.teamsP[1]) { const m = o.mark; put(o, m.x + 1.2, m.y * 0.85); }
      hand(g, me);
      this.cam = () => { g.view = null; };
      prime(this);
      const st = this.st = {};
      this.run = sched([
        [0.5, () => key('KeyD', true)], [1.3, () => key('KeyD', false)],
        [1.7, () => key('KeyK', true)], [1.8, () => key('KeyK', false)],
        // (받은 이가 막대를 위 · 아래로 돌리면 고리가 다른 동료에게)
        [3.6, () => key('KeyS', true)], [4.6, () => key('KeyS', false)], [4.8, () => key('KeyW', true)],
        [5.5, () => key('KeyK', true)], [5.6, () => { key('KeyK', false); key('KeyW', false); }],
        // 띄우는 패스: 골 밑으로 달려드는 동료에게(0.45 s 누름)
        [6.4, () => { const b = g.ball.holder; const m = g.teamsP[0].filter((p) => p !== b).sort((p, q) => q.x - p.x)[0]; if (m) { m.ai.cut = 2.5; m.ai.wt = 3; this.cutter = m; } }],
        [7.0, () => key('KeyD', true)], [7.1, () => key('KeyK', true)], [7.55, () => { key('KeyK', false); key('KeyD', false); }],
      ]);
      void st;
    },
    step(i, t) {
      this.run(t);
      step();
      line('l1', '방향키로 움직이고 <i>K</i> 로 패스', t, 0.3, 3.2);
      line('l2', '<i>흰 고리</i>가 공을 받을 동료예요', t, 3.4, 6.4);
      line('l3', '<i>K</i> 를 길게 누르면 높이 띄우는 패스', t, 6.6, 9.9);
      return { mark: marks(), note: `${this.g.ball.state} ${this.g.ball.kind || ''}` };
    },
  };

  // ---------------------------------------------------------------- 5. 점프슛과 게이지: 지은(올라가며 빨리) · 성구(꼭대기에서) · 수비가 붙은 슛
  // k: 0 지은, 1 성구, 2 수비가 붙은 지은. 0.5 s 에 Space 를 누르고 그 선수의 「놓기 좋은 때」에 뗌(들어가는 슛)
  const shotSeg = (k, cap) => ({
    n: Math.round(3.7 * FPS),
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p09', ours: ['p09', 'p13', 'p04'], theirs: ['p01', 'p02', 'p06'] });
      g.level = { ...g.level, contest: 0 };
      // 들어가는 슛: 막는 손이 있으면 그 운부터(막지 못함), 그다음 들어갈 슛 · 겨냥점
      luck(g, 'shoot', (p) => (g.blockerOf(p) ? [0.99, 0.0, 0.45, 0.5] : [0.0, 0.45, 0.5]));
      const F = g.F, me = who(g, k === 1 ? 'p04' : 'p09');
      away(g, [me]);
      put(me, F.rimX - (k === 1 ? 4.6 : 5.2), k === 1 ? -1.4 : 1.2);
      me.dir = Math.atan2(-me.y, F.rimX - me.x);
      if (k === 2) { const d = g.teamsP[1].find((o) => o.mark === me) || g.teamsP[1][0]; put(d, me.x + 0.95, me.y * 0.8, Math.PI); this.def = d; }
      hand(g, me);
      this.me = me; this.x0 = me.x; this.y0 = me.y;
      if (this.def) this.def.stun = 0;
      this.st = { held: false };
      prime(this);
    },
    cam() { this.g.view = { pos: [this.x0 + 2.2, this.y0 - 7.2, 2.0], look: [this.x0 + 2.4, this.y0, 1.9], fov: 44 }; },
    step(i, t) {
      const g = this.g, me = this.me, st = this.st;
      if (!st.held && !st.did && t >= 0.5) { key('Space', true); st.held = true; st.did = true; }
      releaseAtTop(g, me, st);
      if (this.def && t < 0.5) { this.def.x = me.x + 0.95; this.def.y = me.y * 0.8; this.def.vx = this.def.vy = 0; }
      this.cam(t);
      step();
      line('l', cap, t, 0.2, 3.6);
      return { mark: marks(), note: `${me.name} ${me.state} t ${me.t.toFixed(2)} top ${me.top.toFixed(2)} q ${me.q?.toFixed(2)} ${g.ball.state}` };
    },
  });
  seg.p_shot1 = shotSeg(0, '<i>Space</i> 를 누르고 있다가 게이지가 <i>초록</i>일 때 떼요');
  seg.p_shot2 = shotSeg(1, '가드는 올라가며 빨리, 센터는 꼭대기에서 놓아요');
  seg.p_shot3 = shotSeg(2, '수비가 붙으면 초록 칸이 좁아져요');

  // ---------------------------------------------------------------- 6. 림 · 백보드에 맞고 튐(길게 빗나가는 슛)
  seg.p_rim = {
    n: Math.round(5.5 * FPS),
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p13', ours: ['p09', 'p13', 'p04'], theirs: ['p01', 'p02', 'p06'] });
      g.level = { ...g.level, contest: 0 };
      // 빗나갈 슛, 길게(뒤 림 · 백보드), 한가운데 줄로
      luck(g, 'shoot', () => [0.99, 0.5, 0.15, 0.5]);
      const F = g.F, me = who(g, 'p13');
      away(g, [me]);
      put(me, F.rimX - 5.6, 1.6);
      me.dir = Math.atan2(-me.y, F.rimX - me.x);
      hand(g, me);
      this.me = me;
      this.go = sched([[0.2, () => g.startShot(me)]]);
      prime(this);
    },
    cam() { const F = this.g.F; this.g.view = { pos: [F.rimX - 1.7, -4.6, 3.0], look: [F.rimX - 0.4, 0, 2.85], fov: 40 }; },
    step(i, t) {
      const g = this.g;
      this.go(t);
      this.cam(t);
      step();
      line('l', '공이 림과 백보드에 맞고 튀어요', t, 0.4, 5.3);
      return { mark: marks(), note: `${g.ball.state} z ${g.ball.z.toFixed(2)}` };
    },
  };

  // ---------------------------------------------------------------- 7. 서서 L: 슛 페이크(속아 뛰어오른 수비 옆으로)
  seg.p_fake = {
    n: Math.round(5 * FPS),
    cam() { const me = this.me; this.cx = this.cx == null ? me.x : lerp(this.cx, me.x, 0.08); this.g.view = { pos: [this.cx + 1.4, this.y0 - 6.6, 2.2], look: [this.cx + 1.2, this.y0, 1.2], fov: 44 }; },
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p09', ours: ['p09', 'p13', 'p04'], theirs: ['p01', 'p02', 'p06'] });
      // 곁의 수비가 속음
      luck(g, 'startMove', () => [0.0, 0.5, 0.0, 0.5, 0.0, 0.5]);
      const F = g.F, me = who(g, 'p09'), d = g.teamsP[1].find((o) => o.mark === me);
      away(g, [me, d]);
      put(me, F.rimX - 6.2, 2.0, 0);
      put(d, F.rimX - 5.1, 1.7, Math.PI);
      hand(g, me);
      this.me = me; this.x0 = me.x; this.y0 = me.y;
      prime(this);
      this.run = sched([
        [0.9, () => { key('KeyL', true); key('KeyL', false); }],
        [1.45, () => key('KeyD', true)], [1.5, () => key('KeyS', true)], [1.9, () => key('KeyS', false)], [3.3, () => key('KeyD', false)],
      ]);
    },
    step(i, t) {
      const g = this.g, me = this.me;
      this.run(t);
      this.cam(t);
      step();
      line('l', '서서 <i>L</i>: 슛 페이크', t, 0.3, 4.8);
      return { mark: marks(), note: `${me.state}` };
    },
  };

  // ---------------------------------------------------------------- 8. 달리며 L: 크로스오버(앞의 수비가 발이 묶임)
  seg.p_cross = {
    n: Math.round(5 * FPS),
    cam() { const me = this.me; this.cx = this.cx == null ? me.x : lerp(this.cx, me.x, 0.1); this.g.view = { pos: [this.cx + 1.0, this.y0 - 6.8, 2.4], look: [this.cx + 1.2, this.y0, 1.1], fov: 46 }; },
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p09', ours: ['p09', 'p13', 'p04'], theirs: ['p01', 'p02', 'p06'] });
      luck(g, 'startMove', () => [0.0]);
      const F = g.F, me = who(g, 'p09'), d = g.teamsP[1].find((o) => o.mark === me);
      away(g, [me, d]);
      put(me, F.rimX - 10.2, -0.8, 0);
      put(d, F.rimX - 7.2, -0.6, Math.PI);
      hand(g, me);
      this.me = me; this.y0 = me.y;
      prime(this);
      this.run = sched([[0.1, () => key('KeyD', true)], [1.05, () => { key('KeyL', true); key('KeyL', false); }], [3.6, () => key('KeyD', false)]]);
    },
    step(i, t) {
      const g = this.g, me = this.me;
      this.run(t);
      this.cam(t);
      step();
      line('l', '달리며 <i>L</i>: 크로스오버', t, 0.3, 4.8);
      return { mark: marks(), note: `${me.cross ? 'cross' : ''} stun ${g.players.filter((p) => p.stun > 0).length}` };
    },
  };

  // ---------------------------------------------------------------- 9. 동료의 스크린
  seg.p_screen = {
    n: Math.round(6 * FPS),
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p09', ours: ['p09', 'p13', 'p04'], theirs: ['p01', 'p02', 'p06'] });
      const F = g.F, me = who(g, 'p09'), c = who(g, 'p04'), d = g.teamsP[1].find((o) => o.mark === me);
      away(g, [me, c, d]);
      put(me, F.rimX - 7.6, -2.4, 0);
      put(d, F.rimX - 6.6, -2.0, Math.PI);
      // 성구가 수비의 백양로 쪽(+y) 곁에 서 있음(스크린이 선 채로 시작)
      const dx = me.x - d.x, dy = me.y - d.y, l = Math.hypot(dx, dy);
      put(c, d.x + dy / l * 0.62, d.y - dx / l * 0.62, Math.PI);
      c.ai.screen = { until: g.tNow + 3.2, side: -1, set: true };
      hand(g, me);
      this.me = me; this.c = c; this.d = d;
      prime(this);
      this.run = sched([
        [0.2, () => g.call(c, '스크린!')],
        [0.9, () => { key('KeyD', true); key('KeyW', true); }], [1.7, () => key('KeyW', false)], [3.6, () => key('KeyD', false)],
      ]);
    },
    cam() { const me = this.me; this.cx = this.cx == null ? me.x : lerp(this.cx, me.x, 0.06); this.g.view = { pos: [this.cx + 1.6, -8.6, 4.0], look: [this.cx + 1.8, -0.6, 0.9], fov: 44 }; },
    step(i, t) {
      this.run(t);
      this.cam(t);
      step();
      line('l', '동료가 스크린을 걸어 줘요', t, 0.3, 5.8);
      return { mark: marks(), note: `hung ${this.d.hung?.toFixed(2)} set ${!!this.c.ai.screen?.set}` };
    },
  };

  // ---------------------------------------------------------------- 10. 레이업(옆에서: 백보드)
  seg.p_layup = {
    n: Math.round(5 * FPS),
    cam() { const F = this.g.F; this.g.view = { pos: [F.rimX - 0.4, -6.6, 2.3], look: [F.rimX - 2.0, -0.8, 1.9], fov: 46 }; },
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p03', ours: ['p09', 'p03', 'p04'], theirs: ['p01', 'p02', 'p06'] });
      g.level = { ...g.level, contest: 0 };
      // 백보드로, 들어갈 슛, 겨냥점
      luck(g, 'shoot', (p) => { const r = g.rimOf(p.team), d = Math.hypot(r.x - p.x, r.y - p.y) || 1, side = Math.abs(p.y - r.y) / d > 0.42; return [...(g.blockerOf(p) ? [0.99] : []), ...(side ? [0.1] : []), 0.0, 0.45, 0.5]; });
      const F = g.F, me = who(g, 'p03');
      away(g, [me]);
      put(me, F.rimX - 5.0, -4.2, Math.atan2(4.2, 5.0));
      hand(g, me);
      this.me = me;
      this.st = {};
      prime(this);
      this.run = sched([[0.2, () => { key('KeyD', true); key('KeyW', true); }]]);
    },
    step(i, t) {
      const g = this.g, F = g.F, me = this.me;
      this.run(t);
      const d = Math.hypot(F.rimX - me.x, me.y);
      if (!this.st.shot && me.state === 'free' && t > 0.6 && d < 2.9) { this.st.shot = true; key('Space', true); key('Space', false); key('KeyD', false); key('KeyW', false); }
      this.cam(t);
      step();
      line('l', '골대로 달려들며 <i>Space</i>: 레이업', t, 0.3, 4.8);
      return { mark: marks(), note: `${me.state} d ${d.toFixed(1)} ${g.ball.state}` };
    },
  };

  // ---------------------------------------------------------------- 11. 성구의 덩크: 골대 밑에서 올려다보며 도는 느린 화면
  // 달려드는 동안은 보통 빠르기, 뛰어오르면 0.3 배로 느리게(덩크가 들어가고 0.5 s 뒤까지), 착지 뒤 보통 빠르기로
  const dunkSetup = async (self) => {
    hud(WALK_OFF);
    const g = self.g = await game({ hero: 'p04', ours: ['p09', 'p13', 'p04'], theirs: ['p01', 'p02', 'p06'] });
    luck(g, 'dunk', () => [0.0, 0.0]);
    const F = g.F, me = who(g, 'p04');
    away(g, [me]);
    put(me, F.rimX - 8.2, -2.6, Math.atan2(2.6, 8.2));
    hand(g, me);
    self.me = me;
    self.st = {};
    prime(self);
  };
  const dunkDrive = (self, t) => {
    const g = self.g, F = g.F, me = self.me, st = self.st;
    const d = Math.hypot(F.rimX - me.x, me.y);
    if (!st.run && t > 0.3) { st.run = true; key('KeyD', true); key('KeyW', true); }
    if (st.run && !st.w && me.y > -0.6) { st.w = true; key('KeyW', false); }
    if (!st.shot && me.state === 'free' && d < 2.9) { st.shot = t; key('Space', true); key('Space', false); key('KeyD', false); key('KeyW', false); }
    if (st.shot && !st.scored && g.ball.state === 'net') st.scored = t;
    return d;
  };
  seg.p_dunk = {
    n: Math.round(10 * FPS),
    async init() { await dunkSetup(this); },
    // 카메라: 달려드는 동안은 옆 앞에서 낮게 따라가고, 뛰어오르면 성구와 림 사이를 가운데로 반지름 2.7 m 를 돌며 올려다봄
    cam() {
      const g = this.g, F = g.F, me = this.me, st = this.st || {};
      if (!st.shot) { g.view = { pos: [me.x + 2.6, me.y - 3.0, 0.8], look: [me.x + 0.4, me.y, 1.5], fov: 50 }; return; }
      if (!st.c) st.c = [lerp(me.x, F.rimX, 0.5), me.y * 0.5];
      const e = smooth(st.u), a = lerp(-2.35, -0.95, e), r = 2.7;
      g.view = { pos: [st.c[0] + Math.cos(a) * r, st.c[1] + Math.sin(a) * r, lerp(0.6, 1.0, e)], look: [st.c[0], st.c[1], lerp(2.0, 2.75, e)], fov: 54 };
    },
    step(i, t) {
      const g = this.g, me = this.me, st = this.st;
      const d = dunkDrive(this, t);
      const slow = st.shot && (!st.scored || t - st.scored < 0.55) ? 0.3 : 1;
      if (st.shot) st.u = Math.min(1, (st.u || 0) + DT * slow / 1.5);
      this.cam(t);
      step(DT * slow);
      line('l', '덩크는 <i>성구</i>만 할 수 있어요', t, 0.3, st.shot ? st.shot + 0.2 : 99);
      const done = st.scored && t - st.scored > 1.6;
      return { mark: marks(st.shot && !this.mk1 && (this.mk1 = 1) ? 'jump' : null, st.scored && !this.mk2 && (this.mk2 = 1) ? 'dunk' : null), done, note: `d ${d.toFixed(1)} ${me.state} ${g.ball.state} x${slow}` };
    },
  };
  seg.p_dunk2 = {
    n: Math.round(5.5 * FPS),
    async init() { await dunkSetup(this); },
    cam() { this.g.view = null; },   // (게임의 카메라 그대로: 옆줄 밖)
    step(i, t) {
      const g = this.g, st = this.st;
      dunkDrive(this, t);
      step();
      line('l', '앞이 비었을 때 골대로 달려들며 <i>Space</i>', t, 0.3, 5.3);
      return { mark: marks(st.scored && !this.mk && (this.mk = 1) ? 'dunk' : null), note: `${this.me.state} ${g.ball.state}` };
    },
  };

  // ---------------------------------------------------------------- 12. 끝: 대강당 앞 농구장 위로 올라가며 → 제목과 주소
  seg.p_end = {
    n: Math.round(7.5 * FPS),
    async init() {
      hud(WALK_OFF + PK_OFF);
      const g = this.g = await game({ hero: 'p04', ours: ['p09', 'p13', 'p03', 'p04'], theirs: ['p01', 'p02', 'p16', 'p06'], mode: 'full', n: 4, level: 'normal' });
      g.auto = true;
      settle(120);
      prime(this);
    },
    // 옆줄 밖(대강당 계단 앞)에서 곧게 올라가며 코트를 내려다봄
    cam(t) { const u = smooth(t / 7.5); this.g.view = { pos: [lerp(0, -3, u), lerp(-12, -12.5, u), lerp(5.2, 34, u)], look: [0, lerp(-0.3, 3, u), lerp(0.6, 0, u)], fov: 48 }; },
    step(i, t) {
      this.cam(t);
      step();
      show('shade', 'shade', '', t, 3.2, 999, { slide: 0, fade: 0.6 });
      line('l', '게임에서 <i>「농구 시합」</i>을 눌러 보세요', t, 0.3, 3.4);
      show('end', 'title', '<b>농구 시합</b><span>신촌 캠퍼스 1997 · 미니 게임</span><small>yonsei-1997.benelog.net</small>', t, 3.6, 99, { fade: 0.6 });
      return { mark: marks() };
    },
  };
  void toBird; void birdCam;
})();
