// 농구 시합 안내 영상(약 85초)의 장면들. tools/trailer/intro_page.js 뒤에 넣는다(intro.mjs --segments pickup_segments.js).
// 순서와 자르는 곳은 pickup_video.py 가 정한다. 여기서는 장면마다 카메라 · 자막 · 게임 조작만.
// 게임(web/src/pickup.js)은 그대로 돌고, 조작하는 선수는 키(I.key)로 움직인다. 보여 줄 장면의 결과(들어가는 슛, 속는
// 수비, 크로스오버에 걸리는 수비)는 그 순간의 Math.random 을 정해 둔 값으로 바꿔 정한다(luck). 카메라는 코트 좌표
// (x 골대 쪽, y 대강당 반대쪽, z 위)로 놓는다(pickup.view: { pos, look, fov } 또는 { p, dx, dy, dz, lx, lz, fov }).
// 선수: 우리 팀은 승민(p01, 조작하는 가드) · 은정(p13) · 동현(p03) · 성구(p04), 상대는 민수(p05) · 성훈(p02) · 정우(p16) · 준호(p06).
// 여자는 은정 한 명(동료), 조작하는 선수는 모두 남자.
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
    // (the dunk's: slam@1 a made one, slam@0 a miss; letGo the ring let go; land the feet down)
    for (const k of ['bounce', 'rim', 'board', 'swish', 'catch', 'whistle', 'buzzer', 'beep', 'scuff', 'slam', 'letGo', 'land']) {
      const f = g.sfx[k].bind(g.sfx);
      g.sfx[k] = (...a) => { EV.push(`sfx_${k}${k === 'slam' ? '@' + (a[0] ? 1 : 0) : typeof a[0] === 'number' ? '@' + a[0].toFixed(2) : a[0] === true ? '@long' : ''}`); return f(...a); };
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
  // 다른 선수들을 멀리(하프라인 쪽 두 구석으로) 두고 그 자리에 세워 둠: 보여 줄 둘레를 비움. 우리 선수와 그를 맡은
  // 상대를 1.6 m 떼어 한 구석에 한 쌍씩(같은 자리에 둘을 놓으면 몸이 겹쳐 보임)
  const away = (g, keep) => {
    const out = g.players.filter((p) => !keep.includes(p)), x0 = g.F.rimX - 9.5, done = new Set();
    const spots = [[x0, -5.0], [x0, 5.0], [x0 + 3.2, -5.0], [x0 + 3.2, 5.0]];
    const stand = (p, x, yy, dir) => { put(p, x, yy, dir); p.stun = 1e9; };
    let k = 0;
    for (const p of out.filter((q) => q.team === 0)) {
      const [x, yy] = spots[k++], m = out.find((q) => q.team === 1 && q.mark === p);
      stand(p, x, yy, 0);
      if (m) { done.add(m); stand(m, x + 1.6, yy, Math.PI); }
    }
    for (const m of out) if (m.team === 1 && !done.has(m)) { const [x, yy] = spots[k++]; stand(m, x + 1.6, yy, Math.PI); }
  };
  // 첫 프레임의 카메라: 장면의 카메라를 놓고 두 프레임 진행(게임의 카메라는 한 프레임 늦게 놓임)
  const prime = (self) => { self.cam(0); settle(2); EV.length = 0; };
  // 그 선수의 「놓기 좋은 때」에 Space 를 뗌(다음 프레임에서 그때에 가장 가까워질 때)
  const releaseAtTop = (g, p, st) => {
    if (st.held && p.state === 'shoot' && p.tr === null && Math.abs(p.t + DT - p.top) <= DT / 2 + 1e-6) { key('Space', false); st.held = false; }
  };
  // 들어가는 슛 · 덩크의 운. 값의 차례: 막는 손(막지 못함) → 옆에서 뜬 레이업의 백보드 → 들어갈 슛 → 겨냥점
  const makeIt = (g) => {
    luck(g, 'shoot', (p, kind) => { const r = g.rimOf(p.team), d = Math.hypot(r.x - p.x, r.y - p.y) || 1, side = kind === 'layup' && Math.abs(p.y - r.y) / d > 0.42; return [...(g.blockerOf(p) ? [0.99] : []), ...(side ? [0.1] : []), 0.0, 0.45, 0.5]; });
    luck(g, 'dunk', (p) => (g.blockerOf(p) ? [0.99, 0.0, 0.0] : [0.0, 0.0]));
  };
  // Space 를 누른 뒤(st.held): 점프슛이면 놓기 좋은 때에 떼고, 레이업 · 덩크면 바로 뗌(수비와 부딪혀 공을 놓치는
  // 판정은 이미 난 것으로 해 둠)
  const finish = (g, p, st) => {
    if (!st.held) return;
    if (p.state === 'shoot') releaseAtTop(g, p, st);
    else if (p.state === 'layup' || p.state === 'dunk') { key('Space', false); st.held = false; p.bump = true; }
  };
  const press = (code, ms, st) => { key(code, true); st.up = st.up || []; st.up.push([code, ms]); };

  // ---------------------------------------------------------------- 1. 도입: 성구의 블록 → 속공 드리블 → 덩크 → 대강당 앞 농구장
  // 풀코트 4 : 4 의 한 장면. 상대 가드가 탑에서 크로스오버로 우리 가드를 따돌리고 골 밑으로 달려들어 레이업을 올리면
  // 성구가 도움 수비로 뛰어올라 쳐 내고(블록), 튄 공을 잡아 반대쪽 골대까지 몰고 가 덩크. 성구는 키로 움직인다(수비 때
  // Space 는 점프, 공을 잡으면 방향키와 Space). 상대 가드의 돌파는 그 선수의 think 를 바꿔 정하고, 블록 · 크로스오버 ·
  // 덩크의 결과는 luck 으로 정한다. 블록에 튄 공은 성구 앞쪽으로 뜨게 빠르기를 고쳐 놓고, 공을 잡은 뒤 상대는 잠깐 늦게
  // (stun) · 조금 느리게 따라온다. 덩크 뒤에는 경기를 자동으로 이어 가며 카메라가 백양로 쪽 하늘로 물러난다.
  const OPEN = {
    drive: 0.35,           // 돌파를 시작하는 때(초)
    help: [0.72, -0.42],   // 성구가 도움 수비로 서는 자리(우리 골대에서 중앙선 쪽 · 옆)
    lead: 0.2,             // 레이업의 발이 뜨기 몇 초 전에 성구가 뛰는가
    pop: [1.9, -0.4, 0.2], // 성구의 손에 걸린 공이 손을 떠나는 빠르기(중앙선 쪽 · 옆 · 위, m/s): 앞에 떨어짐
    stuck: 0.16,           // 공이 손에 걸려 있는 동안의 느린 화면(배)
    swing: 2.0,            // 블록을 당겨 보던 자리에서 성구 앞의 자리로 카메라가 옮겨 가는 시간(초)
    fall: 1.3,             // 블록 뒤 손과 공을 당겨 보는 시간(장면의 초: 걸린 공이 손을 떠나 떨어지기 시작할 때까지)
    lag: 0.8, slowBy: 0.74, // 공을 뺏긴 상대가 멈칫하는 시간(초)과 따라오는 빠르기의 배
    lane: -0.5,            // 몰고 가는 줄(y)
    hang: 0.8,              // 덩크가 들어간 뒤 느린 화면을 이어 가는 시간(장면의 초: 림에 매달렸다 손을 놓을 때까지)
    out: 6.8,              // 덩크 뒤 카메라가 물러나는 시간(초)
  };
  const MSG_ONLY = '#pickuphud .bar, #pickuphud .how, #pickuphud .hint, #pickuplabel, #pickupgauge, #pickuptouch { display: none !important; }';
  seg.p_open = {
    n: Math.round(40 * FPS),
    async init(arg) {
      const O = this.O = { ...OPEN, ...(arg || {}) };
      hud(WALK_OFF + MSG_ONLY);
      const g = this.g = await game({ hero: 'p04', ours: ['p01', 'p13', 'p03', 'p04'], theirs: ['p05', 'p02', 'p16', 'p06'], mode: 'full', n: 4, level: 'normal' });
      const F = g.F, me = this.me = who(g, 'p04'), drv = this.drv = who(g, 'p05'), grd = this.grd = drv.mark;
      const st = this.st = { stage: 'set', keys: {}, ev: [] };
      const rimA = { x: -F.rimX, y: 0 };                      // (우리가 지키는 골대)
      // 상대는 공격 자리에, 가드는 탑에서 공을 들고. 우리는 저마다 맡은 선수와 골대 사이
      for (const o of g.teamsP[1]) { const s = g.spotOf(o); put(o, s.x, s.y, Math.PI); o.ai.wt = 9; o.ai.cut = 0; }
      put(drv, rimA.x + 8.3, 0.5, Math.PI);
      for (const p of g.teamsP[0]) {
        const m = p.mark, dx = rimA.x - m.x, dy = rimA.y - m.y, l = Math.hypot(dx, dy) || 1, gap = p === grd ? 2.1 : Math.min(1.5, l * 0.6);
        put(p, m.x + dx / l * gap, m.y + dy / l * gap, Math.atan2(-dy, -dx));
        p.x0 = p.x; p.y0 = p.y;
      }
      g.give(drv); drv.state = 'free'; g.ctrl = me;
      // 돌파하는 가드와 제자리를 지키는 우리 선수들: think 를 대신함(블록까지). 튄 공은 성구만 쫓음
      const think = g.think.bind(g);
      g.think = (p, dt) => {
        const W = p.want, pre = st.stage === 'set' || st.stage === 'drive' || st.stage === 'lay';
        if (pre && g.phase === 'live') {
          if (p === drv) {
            // (크로스오버로 비킨 쪽으로 우리 가드를 돌아 지난 뒤 골대로)
            // (가드의 옆 1.5 m 를 겨눠 비스듬히: 지나칠 때 두 사람의 몸 · 팔이 겹치지 않게 0.85 m 넘게 떨어짐)
            const go = st.stage !== 'set', round = st.side && p.x > grd.x - 0.3;
            Object.assign(W, { x: !go ? p.x : round ? grd.x - 0.9 : rimA.x + 0.9, y: !go ? p.y : round ? grd.y + st.side * 1.5 : 0, k: go ? 1 : 0, face: null, out: false });
            return undefined;
          }
          // (가드는 크로스오버에 걸릴 때까지 두 걸음 떨어진 제자리: 돌파하는 선수가 비켜 갈 자리가 남음)
          if (p.team === 0 && (p !== grd || !st.crossed)) { Object.assign(W, { x: p.x0, y: p.y0, k: 1, face: p === me ? g.ball : p.mark, out: false }); return undefined; }
          if (p.team === 1) { p.ai.wt = 9; p.ai.cut = 0; }
        }
        if (st.stage === 'loose' && p !== me) p.ai.reb = null;
        // (성구가 공을 몰고 갈 때 동료는 저마다 옆 차선에서 조금 뒤따름: 성구와 같은 선을 뛰면 화면에서 겹쳐 보임)
        if ((st.stage === 'break' || st.stage === 'dunk') && g.phase === 'live' && p.team === 0 && p !== me && st.lanes?.has(p)) {
          const [dy, back] = st.lanes.get(p), lim = F.wide - 0.7;
          Object.assign(W, { x: Math.min(me.x - back, F.rimX - 4.5), y: Math.max(-lim, Math.min(lim, O.lane + dy)), k: 1, face: null, out: false });
          return undefined;
        }
        // (튄 공을 성구가 잡을 때까지 다른 우리 선수는 제자리: 성구 앞에서 물러나는 카메라 앞을 지나가지 않게)
        if (st.stage === 'loose' && g.phase === 'live' && p.team === 0 && p !== me && p !== grd) { Object.assign(W, { x: p.x0, y: p.y0, k: 1, face: g.ball, out: false }); return undefined; }
        return think(p, dt);
      };
      luck(g, 'startMove', (p) => (p === drv ? [0.0] : null));                               // (크로스오버에 우리 가드가 걸림)
      luck(g, 'startShot', (p) => (p === drv ? Array(12).fill(0.99) : null));               // (다른 수비는 뛰지 않음)
      luck(g, 'shoot', (p) => (p === drv ? [0.0, 0.5] : null));                             // (성구의 손에 걸림)
      luck(g, 'dunk', () => (g.blockerOf(me) ? [0.99, 0.0, 0.0] : [0.0, 0.0]));             // (들어가는 덩크)
      this.rimA = rimA;
      prime(this);
    },
    steer(dx, dy, dead = 0.3) {
      const K = this.st.keys, want = { KeyD: dx > dead, KeyA: dx < -dead, KeyW: dy > dead, KeyS: dy < -dead };
      for (const k of Object.keys(want)) if (!!K[k] !== want[k]) { key(k, want[k]); K[k] = want[k]; }
    },
    cam() {
      const g = this.g, F = g.F, me = this.me, drv = this.drv, st = this.st, A = this.rimA, C = st.cam || (st.cam = {});
      const ease = (cur, to, k) => (cur ? cur.map((v, i) => lerp(v, to[i], k)) : to);
      if (st.stage === 'set' || st.stage === 'drive' || st.stage === 'lay' || (st.stage === 'loose' && st.sinceBlock < this.O.fall)) {
        // 1) 골 밑 옆에 낮게 서서 달려드는 가드를 따라 돌아봄. 성구가 뛰어오르면 공과 막는 손을 당겨 봄(공이 손에
        //    걸렸다 떨어지는 순간)
        const up = st.stage === 'lay' || st.stage === 'loose', b = g.ball, tight = up && st.jumped;
        const off = st.stage === 'loose' && !b.stick;
        if (tight && !off) C.at = [b.x, b.y, b.z - 0.12];
        const to = tight && off && C.at ? [lerp(C.at[0], b.x, 0.5), lerp(C.at[1], b.y, 0.5), lerp(C.at[2], b.z - 0.12, 0.5)] : tight ? C.at : up ? [lerp(drv.x, me.x, 0.5), lerp(drv.y, me.y, 0.5), 2.2] : [drv.x - 0.6, drv.y, 1.25];
        // (당겨 볼 때는 카메라가 선 사람들의 머리 위(2.35 m)로 올라감: 곁에 선 우리 가드가 화면을 가리지 않게)
        C.pz = lerp(C.pz ?? 0.95, tight ? 2.35 : 0.95, 0.1);
        const pos = [A.x + 3.3, -2.9, C.pz], far = Math.hypot(drv.x - pos[0], drv.y - pos[1]);
        C.look = ease(C.look, to, up ? 0.2 : 0.3);
        // (멀리 탑에 있을 때는 당겨 보고, 다가오면 넓게)
        C.fov = lerp(C.fov ?? 34, tight ? 27 : up ? 56 : clamp(56 - (far - 3) * 7, 34, 56), tight ? 0.12 : 0.2);
        C.pos = pos;
        g.view = { pos, look: C.look, fov: C.fov };
        return;
      }
      if (st.stage === 'loose' || st.stage === 'break') {
        // 2) 성구의 앞(백양로 쪽)에서 낮게 물러나며: 뒤따르는 수비가 함께 보임. 블록을 당겨 보던 자리에서 화면을
        //    끊지 않고 이 자리로 옮겨 감(O.swing 초 동안, 코트 가운데 쪽으로 조금 돌아서)
        const px = Math.min(me.x + 4.4, F.rimX + 0.1), to = [px, me.y + 2.3, 0.9], at = [me.x - 0.2, me.y, 1.3];
        if (!C.lead) C.lead = { pos: C.pos, look: C.look, fov: C.fov ?? 52, t: 0, cur: null, lk: null };
        const L = C.lead;
        L.t += DT;
        L.cur = ease(L.cur, to, 0.16);
        L.lk = ease(L.lk, at, 0.25);
        const u = smooth(Math.min(1, L.t / this.O.swing));
        const mid = [lerp(L.pos[0], L.cur[0], 0.5) + 1.1, lerp(L.pos[1], L.cur[1], 0.5), lerp(L.pos[2], L.cur[2], 0.5) + 0.2];
        C.pos = u < 1 ? I.spline([L.pos, mid, L.cur], u) : L.cur;
        C.look = L.look.map((v, k) => lerp(v, L.lk[k], u));
        g.view = { pos: C.pos, look: C.look, fov: lerp(L.fov, 52, u) };
        return;
      }
      if (st.stage === 'dunk') {
        // 3) 뛰어오르면 림 옆 위(백양로 쪽, 림보다 높게)로 올라가 날아드는 성구와 림을 봄(느린 화면). 서 있는 선수들의
        //    머리 위라 가리지 않고, 뒤로 대강당이 보임
        if (!C.d) C.d = { pos: C.pos, look: C.look };
        const e = smooth(Math.min(1, (st.u || 0) / 0.55)), w = st.u || 0;
        C.pos = [lerp(C.d.pos[0], F.rimX - 0.15 - 0.5 * w, e), lerp(C.d.pos[1], 2.3 + 0.4 * w, e), lerp(C.d.pos[2], 3.4 + 0.2 * w, e)];
        C.look = [lerp(C.d.look[0], F.rimX - 0.5, e), lerp(C.d.look[1], 0, e), lerp(C.d.look[2], 2.9, e)];
        g.view = { pos: C.pos, look: C.look, fov: 54 };
        return;
      }
      // 4) 백양로 쪽 하늘로 물러나며 대강당 앞 농구장 전체를
      if (!C.out) C.out = { pos: C.pos, look: C.look };
      const u = smooth((st.outT || 0) / this.O.out), v = smooth(Math.min(1, (st.outT || 0) / (this.O.out * 0.7)));
      const pos = I.spline([C.out.pos, [4, 9, 7.5], [-4, 17, 13], [-16, 34, 36]], u);
      g.view = { pos, look: [lerp(C.out.look[0], 0, v), lerp(C.out.look[1], -4, v), lerp(C.out.look[2], 2, v)], fov: lerp(54, 52, u) };
    },
    step(i, t) {
      const g = this.g, F = g.F, me = this.me, drv = this.drv, st = this.st, b = g.ball, A = this.rimA, O = this.O, ev = [];
      let slow = 1;
      if (st.stage !== 'out') g.ctrl = me;
      if (st.stage === 'set' && t >= O.drive) st.stage = 'drive';
      if (st.stage === 'drive') {
        const sp = Math.hypot(drv.vx, drv.vy), d = Math.hypot(A.x - drv.x, drv.y);
        if (!st.crossed && sp > 3 && Math.hypot(this.grd.x - drv.x, this.grd.y - drv.y) < 1.75) { st.crossed = true; g.startMove(drv); st.side = drv.cross ? Math.sign(drv.cross.c * drv.cross.side) || 1 : 1; if (!(this.grd.stun > 0)) { this.grd.stun = 0.55; g.call(this.grd, '앗!'); } ev.push('ev_cross'); }
        // (성구: 가드가 따돌리고 들어오면 맡은 선수 곁에서 골대 앞으로)
        if (st.crossed) this.steer(A.x + O.help[0] - me.x, O.help[1] - me.y, 0.12);
        // (성구가 길을 막고 서 있으면 AI 는 레이업을 하지 않는다: 이 장면에서만 길이 빈 것으로 보고, 부딪혀 공을 놓치는
        //  판정(bump)은 이미 난 것으로 해 둔다)
        if (drv.state === 'free' && d < 3.2 && sp > 1.6) {
          const way = g.clearWay;
          g.clearWay = () => true;
          const ok = g.startShot(drv);
          g.clearWay = way;
          if (ok) { drv.bump = true; st.stage = 'lay'; ev.push(`ev_lay_${drv.state}`); }
        }
      } else if (st.stage === 'lay') {
        this.steer(0, 0);
        if (!st.jumped && drv.lay && drv.t >= drv.lay.tg - O.lead) { st.jumped = true; key('Space', true); key('Space', false); ev.push('ev_jump'); }
        if (st.jumped) slow = 0.35;
      } else if (st.stage === 'loose') {
        st.sinceBlock += DT;
        if (b.stick) slow = O.stuck;
        else if (st.sinceBlock < O.fall + 0.15) slow = 0.35;
        // (따돌려진 우리 가드는 카메라 바로 앞에 있음: 손과 공을 당겨 보는 동안 서 있게 해 화면을 가리지 않게)
        if (st.sinceBlock < O.fall) this.grd.stun = Math.max(this.grd.stun, 0.1);
        const tt = 0.3;
        // (튄 공 곁의 다른 선수는 손을 대지 못함: 성구가 잡음)
        for (const p of g.players) if (p !== me && Math.hypot(p.x - b.x, p.y - b.y) < 1.6) p.stun = Math.max(p.stun, 0.12);
        this.steer(b.x + b.vx * tt - me.x, b.y + b.vy * tt - me.y, 0.2);
      } else if (st.stage === 'break') {
        const d = Math.hypot(F.rimX - me.x, me.y);
        this.steer(1, O.lane - me.y, 0.45);
        if (me.state === 'free' && d < 2.9) { st.stage = 'dunk'; st.shot = t; st.u = 0; this.steer(0, 0); key('Space', true); key('Space', false); ev.push('jump'); }
      } else if (st.stage === 'dunk') {
        slow = !st.scored || t - st.scored < O.hang ? 0.3 : 1;
        st.u = Math.min(1, st.u + DT * slow / 1.5);
      } else if (st.stage === 'out') st.outT += DT;
      this.cam(t);
      step(DT * slow);
      // 한 프레임 뒤: 넘어가는 때
      if (st.stage === 'lay' && b.state === 'loose') {
        st.stage = 'loose'; st.sinceBlock = 0; st.blockT = t; ev.push('block');
        // (막힌 손은 카메라 쪽(슛하는 선수의 왼쪽)으로 공을 돌아 나옴: 반대쪽이면 공 뒤에 가려 보이지 않음)
        if (drv.hit) drv.hit.side = -1;
        // (손에 걸린 공이 손을 떠날 때의 빠르기: 게임은 걸려 있는 동안 b.stick.v 에 두었다가 씀)
        Object.assign(b.stick ? b.stick.v : b, { vx: O.pop[0], vy: O.pop[1], vz: O.pop[2] });
      } else if (st.stage === 'lay' && b.state !== 'held') { st.stage = 'fail'; ev.push(`ev_noblock_${b.state}`); }
      if (st.stage === 'loose' && b.state === 'held') {
        if (b.holder === me) {
          st.stage = 'break'; ev.push('ev_catch');
          // (차선: 지금 선 자리의 옆 순서대로, 카메라 반대쪽(-y)에 둘 · 카메라 쪽 바깥에 하나)
          const mates = g.teamsP[0].filter((p) => p !== me).sort((a, c) => a.y - c.y), LN = [[-5.0, 2.6], [-2.9, 1.9], [3.9, 2.8]];
          st.lanes = new Map(mates.map((p, k) => [p, LN[k]]));
          // (뒤처지면 화면에서 성구의 몸 뒤로 모여 보임: 속공을 함께 달려 두세 걸음 뒤를 지킴)
          for (const p of mates) p.speed = Math.max(p.speed, me.speed * 1.12);
          for (const o of g.teamsP[1]) { o.stun = Math.max(o.stun, O.lag + (o === drv ? 0.5 : 0)); o.speed *= O.slowBy; }
        } else { st.stage = 'fail'; ev.push(`ev_lost_${b.holder?.id}`); }
      }
      if (st.stage === 'dunk' && !st.said) { st.said = true; ev.push(`ev_shot_${me.state}`); }
      if (st.stage === 'dunk' && !st.scored && b.state === 'net') { st.scored = t; ev.push('dunk'); }
      if (st.stage === 'dunk' && st.scored && t - st.scored >= O.hang) { st.stage = 'out'; st.outT = 0; g.auto = true; hud(WALK_OFF + PK_OFF); ev.push('ev_out'); }
      if (st.stage === 'dunk' && !st.scored && t - st.shot > 6) { st.stage = 'fail'; ev.push(`ev_nodunk_${me.state}_${b.state}`); }
      // 성구의 이름과 기록: 블록한 때와 덩크가 들어간 때부터 2초쯤(제목이 나오기 전에 사라짐)
      show('k1', 'cap', '<b>성구 <i>블록 +1</i></b>', st.blockT === undefined ? -1 : t, st.blockT ?? 0, (st.blockT ?? 0) + 2.2, { fade: 0.25 });
      show('k2', 'cap', '<b>성구 <i>득점 +2</i></b>', st.scored ? t : -1, st.scored || 0, (st.scored || 0) + 2.0, { fade: 0.25 });
      const ot = st.stage === 'out' ? st.outT : -1;
      show('scrim', 'shade', '', ot, 1.6, 999, { slide: 0, fade: 1.0 }).style.background = 'rgba(8,14,30,.24)';
      show('title', 'title', '<b>농구 시합</b><span>대강당 앞 농구장에서 하는 농구 시합</span><small>신촌 캠퍼스 1997 · 미니 게임</small>', ot, 1.8, 999, { fade: 0.5 });
      const done = (st.stage === 'out' && st.outT >= O.out) || st.stage === 'fail';
      return { mark: marks(...ev), done, note: `${st.stage} me ${me.x.toFixed(1)},${me.y.toFixed(1)} ${me.state} ball ${b.state} x${slow}` };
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
        [1.4, () => click('.heroes button[data-id="p01"]')],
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
      const g = this.g = await game({ hero: 'p01', ours: ['p01', 'p03', 'p04'], theirs: ['p05', 'p02', 'p06'], goal: 21, ready: false });
      g.auto = true;
      // (끝에 우리 선수의 점프슛 하나: 들어가는 슛)
      luck(g, 'shoot', (p) => (g.blockerOf(p) ? [0.99, 0.0, 0.45, 0.5] : [0.0, 0.45, 0.5]));
      await untilDo(() => g.phase === 'ready' && g.readyT < 0.5, 200);
      g.el.msg.hidden = true; g.msgT = 0;
      prime(this);
    },
    cam() { const x0 = this.g.F.rimX - 8.4; this.g.view = { pos: [x0 + 2.2, -6.4, 2.6], look: [x0 + 1.6, 0.3, 1.1], fov: 42 }; },
    step(i, t) {
      const g = this.g;
      // 4.7초 뒤 공을 가진 우리 선수가 그 자리에서 점프슛(골대 3.6 m 밖: 레이업이 되지 않게)
      const h = g.ball.state === 'held' ? g.ball.holder : null;
      if (!this.shot && t >= 4.7 && h && h.team === 0 && h.state === 'free' && Math.hypot(g.rimOf(0).x - h.x, h.y) > 3.6 && g.startShot(h)) this.shot = h;
      // 이 장면의 점프슛은 점프 꼭대기(0.62 s) 바로 전에 공이 손을 떠나게(누른 뒤 0.5 s 에 놓기 시작, 0.09 s 뒤에 떠남)
      for (const p of g.players) if (p.state === 'shoot' && p.tr !== null && !p.gone) p.tr = Math.min(p.tr, 0.5);
      this.cam(t);
      step();
      line('l', '수비에게 공을 건넸다 받으며 시작해요', t, 0.5, 6.8);
      return { mark: marks(...(this.shot && !this.said ? (this.said = true, [`ev_shot_${this.shot.id}_${this.shot.state}`]) : [])), note: g.dead?.stage || g.phase };
    },
  };

  // ---------------------------------------------------------------- 4. 패스: 흰 고리, 길게 누르면 띄우는 패스
  seg.p_pass = {
    n: Math.round(11.3 * FPS),
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p01', ours: ['p01', 'p13', 'p04'], theirs: ['p05', 'p02', 'p06'] });
      const F = g.F, me = who(g, 'p01'), sg = who(g, 'p13'), c = who(g, 'p04');
      put(me, F.rimX - 7.6, 0.4); put(sg, F.rimX - 4.6, 4.6); put(c, F.rimX - 1.6, -2.8);
      for (const o of g.teamsP[1]) { const m = o.mark; put(o, m.x + 1.2, m.y * 0.85); }
      hand(g, me);
      makeIt(g);
      const st = this.st = {};
      // 둘째 패스는 성구 아닌 동료에게, 띄우는 패스는 성구에게(성구가 골 밑에서 받아 바로 슛)
      const pt = g.passTarget.bind(g);
      g.passTarget = (p) => { const m = pt(p); if (st.lob && p !== c) return c; return st.second && m === c ? g.teamsP[0].find((o) => o !== p && o !== c) || m : m; };
      this.cam = () => { g.view = null; };
      prime(this);
      this.run = sched([
        [0.5, () => key('KeyD', true)], [1.3, () => key('KeyD', false)],
        [1.7, () => key('KeyK', true)], [1.8, () => key('KeyK', false)],
        // (받은 이가 막대를 위 · 아래로 돌리면 고리가 다른 동료에게)
        [3.6, () => key('KeyS', true)], [4.6, () => key('KeyS', false)], [4.8, () => key('KeyW', true)],
        [5.4, () => { st.second = true; }],
        [5.5, () => key('KeyK', true)], [5.6, () => { key('KeyK', false); key('KeyW', false); }], [5.9, () => { st.second = false; }],
        // 띄우는 패스: 골 밑으로 달려드는 동료에게(0.45 s 누름)
        [6.4, () => { const b = g.ball.holder; const m = b !== c ? c : g.teamsP[0].filter((p) => p !== b).sort((p, q) => q.x - p.x)[0]; if (m) { m.ai.cut = 2.5; m.ai.wt = 3; this.cutter = m; st.lob = true; } }],
        [7.0, () => key('KeyD', true)], [7.1, () => key('KeyK', true)], [7.55, () => { st.from = g.ball.holder; key('KeyK', false); key('KeyD', false); }],
      ]);
      void st;
    },
    step(i, t) {
      this.run(t);
      // 띄운 패스를 받은 우리 선수는 받자마자 슛(고리가 가리킨 동료가 받으므로 찍을 때마다 다를 수 있음)
      const g = this.g, b = g.ball, st = this.st;
      if (!st.fin && t > 7.6 && st.from && b.state === 'held' && b.holder.team === 0 && b.holder !== st.from && b.holder.state === 'free') { st.c = b.holder; key('Space', true); st.fin = st.held = true; }
      const c = st.c;
      if (c) finish(g, c, st);
      step();
      line('l1', '방향키로 움직이고 <i>K</i> 로 패스', t, 0.3, 3.2);
      line('l2', '<i>흰 고리</i>가 공을 받을 동료예요', t, 3.4, 6.4);
      line('l3', '<i>K</i> 를 길게 누르면 높이 띄우는 패스', t, 6.6, 11.1);
      return { mark: marks(...(st.fin && !st.said ? (st.said = true, [`ev_fin_${c.id}_${c.state}`]) : [])), note: `${this.g.ball.state} ${this.g.ball.kind || ''}` };
    },
  };

  // ---------------------------------------------------------------- 5. 점프슛과 게이지: 승민의 슛 · 수비가 붙은 슛
  // k: 0 승민, 1 성구(지금은 안 씀), 2 수비가 붙은 승민. 0.5 s 에 Space 를 누르고 그 선수의 「놓기 좋은 때」에 뗌(들어가는 슛)
  const shotSeg = (k, cap) => ({
    n: Math.round(3.7 * FPS),
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p01', ours: ['p01', 'p13', 'p04'], theirs: ['p05', 'p02', 'p06'] });
      g.level = { ...g.level, contest: 0 };
      // 들어가는 슛: 막는 손이 있으면 그 운부터(막지 못함), 그다음 들어갈 슛 · 겨냥점
      luck(g, 'shoot', (p) => (g.blockerOf(p) ? [0.99, 0.0, 0.45, 0.5] : [0.0, 0.45, 0.5]));
      const F = g.F, me = who(g, k === 1 ? 'p04' : 'p01');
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
  seg.p_shot3 = shotSeg(2, '수비가 붙으면 초록 칸이 좁아져요');

  // ---------------------------------------------------------------- 7. 서서 L: 슛 페이크(속아 뛰어오른 수비 옆으로 두 걸음 나와 점프슛)
  seg.p_fake = {
    n: Math.round(5 * FPS),
    cam() { const me = this.me, to = me.x + (this.st.did ? 1.7 : 0); this.cx = this.cx == null ? to : lerp(this.cx, to, 0.08); this.g.view = { pos: [this.cx + 1.4, this.y0 - 6.6, 2.2], look: [this.cx + 1.2, this.y0, 1.2], fov: 44 }; },
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p01', ours: ['p01', 'p13', 'p04'], theirs: ['p05', 'p02', 'p06'] });
      // 곁의 수비가 속음
      luck(g, 'startMove', () => [0.0, 0.5, 0.0, 0.5, 0.0, 0.5]);
      makeIt(g);
      const F = g.F, me = who(g, 'p01'), d = g.teamsP[1].find((o) => o.mark === me);
      away(g, [me, d]);
      // (수비는 골대 쪽(+y)에 서므로, 페이크 뒤의 두 걸음(D+S)은 수비에게서 멀어지며 카메라 쪽으로 나옴)
      put(me, F.rimX - 6.2, -2.0, 0);
      put(d, F.rimX - 5.1, -1.7, Math.PI);
      hand(g, me);
      me.state = 'hold'; me.t = 0;
      this.me = me; this.x0 = me.x; this.y0 = me.y;
      this.st = {};
      prime(this);
      this.run = sched([
        [0.9, () => { key('KeyL', true); key('KeyL', false); }],
        // (속은 수비는 내려와서 다시 뛰지 않음)
        [1.4, () => { g.level = { ...g.level, contest: 0 }; }],
        [1.45, () => key('KeyD', true)], [1.5, () => key('KeyS', true)], [1.9, () => key('KeyS', false)],
      ]);
    },
    step(i, t) {
      const g = this.g, me = this.me, st = this.st;
      // (공을 들고 서서 시작: 드리블하다 페이크하고 다시 드리블하면 더블 드리블)
      if (t < 0.9 && me.state !== 'fake') { me.state = 'hold'; me.t = 0; }
      this.run(t);
      if (!st.did && t >= 2.05 && me.state === 'free') { st.did = st.held = true; key('KeyD', false); key('KeyS', false); key('Space', true); }
      finish(g, me, st);
      this.cam(t);
      step();
      line('l', '서서 <i>L</i>: 슛 페이크', t, 0.3, 4.8);
      return { mark: marks(...(st.did && !st.said ? (st.said = true, [`ev_fin_${me.state}`]) : [])), note: `${me.state}` };
    },
  };

  // ---------------------------------------------------------------- 8. 달리며 L: 크로스오버(앞의 수비가 발이 묶임, 그대로 달려들어 레이업)
  seg.p_cross = {
    n: Math.round(5 * FPS),
    cam() { const me = this.me; this.cx = this.cx == null ? me.x : lerp(this.cx, me.x, 0.1); this.g.view = { pos: [this.cx + 1.0, this.y0 - 6.8, 2.4], look: [this.cx + 1.2, this.y0, 1.1], fov: 46 }; },
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p01', ours: ['p01', 'p13', 'p04'], theirs: ['p05', 'p02', 'p06'] });
      luck(g, 'startMove', () => [0.0]);
      makeIt(g);
      g.level = { ...g.level, contest: 0 };
      const F = g.F, me = who(g, 'p01'), d = g.teamsP[1].find((o) => o.mark === me);
      away(g, [me, d]);
      put(me, F.rimX - 10.2, -0.8, 0);
      // (반코트에서 공 가진 선수는 골대에서 8.3 m 보다 뒤에 서지 못함: 수비를 그 2.7 m 앞에)
      put(d, F.rimX - 5.6, -0.6, Math.PI);
      hand(g, me);
      this.me = me; this.d = d; this.y0 = me.y;
      const st = this.st = {};
      // 수비는 크로스오버에 걸릴 때까지 제자리(세 걸음 앞): 몸을 대고 밀지 않고, 닿기 전에 방향을 바꿔 옆으로 지남
      const think = g.think.bind(g), at = { x: d.x, y: d.y };
      g.think = (p, dt) => {
        if (p === d && !st.crossed && g.phase === 'live') { Object.assign(p.want, { x: at.x, y: at.y, k: 1, face: me, out: false }); return undefined; }
        return think(p, dt);
      };
      prime(this);
      this.run = sched([[0.1, () => key('KeyD', true)]]);
    },
    step(i, t) {
      const g = this.g, me = this.me, d = this.d, st = this.st;
      this.run(t);
      // (크로스오버는 수비 쪽 반대(-y)로 비킴: 그쪽으로 비스듬히 달려 수비 옆 1 m 밖으로 지난 뒤 골대로)
      if (!st.crossed && Math.hypot(me.vx, me.vy) > 3 && Math.hypot(d.x - me.x, d.y - me.y) < 1.8) { st.crossed = st.wide = true; st.tc = t; key('KeyL', true); key('KeyL', false); key('KeyS', true); }
      // (걸린 수비는 1초 서 있다가 뒤따라옴: 레이업하는 선수 곁에 바짝 붙어 달리지 않게)
      if (st.tc != null && !st.late && t > st.tc + 0.1) { st.late = true; d.stun = Math.max(d.stun, 1.0); }
      if (st.wide && me.x > d.x + 0.2) { st.wide = false; st.in = true; }
      // (지난 뒤에는 골대를 향해: 골대로 달려들어야 레이업)
      if (st.in && !st.did) { const dx = g.F.rimX - me.x, dy = -me.y, l = Math.hypot(dx, dy) || 1; for (const [k, on] of [['KeyD', dx / l > 0.3], ['KeyW', dy / l > 0.3], ['KeyS', dy / l < -0.3]]) if (!!st['k' + k] !== on || (k === 'KeyS' && !st.kSet)) { key(k, on); st['k' + k] = on; } st.kSet = true; }
      if (!st.did && t > 1.2 && me.state === 'free' && Math.hypot(g.F.rimX - me.x, me.y) < 2.9) { st.did = st.held = true; key('Space', true); for (const k of ['KeyD', 'KeyS', 'KeyW']) key(k, false); }
      finish(g, me, st);
      this.cam(t);
      step();
      line('l', '달리며 <i>L</i>: 크로스오버', t, 0.3, 4.8);
      return { mark: marks(...(st.did && !st.said ? (st.said = true, [`ev_fin_${me.state}`]) : [])), note: `${me.cross ? 'cross' : ''} stun ${g.players.filter((p) => p.stun > 0).length}` };
    },
  };

  // ---------------------------------------------------------------- 9. 동료의 스크린(스크린을 돌아 나와 3점슛)
  seg.p_screen = {
    n: Math.round(5.4 * FPS),
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p01', ours: ['p01', 'p13', 'p04'], theirs: ['p05', 'p02', 'p06'] });
      makeIt(g);
      g.level = { ...g.level, contest: 0 };
      const F = g.F, me = who(g, 'p01'), c = who(g, 'p04'), d = g.teamsP[1].find((o) => o.mark === me);
      away(g, [me, c, d]);
      put(me, F.rimX - 7.6, -2.4, 0);
      put(d, F.rimX - 6.6, -2.0, Math.PI);
      // 성구가 수비의 백양로 쪽(+y) 곁에 서 있음(스크린이 선 채로 시작)
      const dx = me.x - d.x, dy = me.y - d.y, l = Math.hypot(dx, dy);
      put(c, d.x + dy / l * 0.62, d.y - dx / l * 0.62, Math.PI);
      c.ai.screen = { until: g.tNow + 3.2, side: -1, set: true };
      hand(g, me);
      this.me = me; this.c = c; this.d = d;
      this.st = {};
      prime(this);
      // (3점 라인 밖에서 스크린의 바깥쪽(+y)으로 돌아 나옴: 따라오던 수비가 성구에게 걸림)
      this.run = sched([
        [0.2, () => g.call(c, '스크린!')],
        [0.9, () => key('KeyW', true)],
      ]);
    },
    cam() { const me = this.me, to = me.x + (this.st.did ? 2.6 : 0); this.cx = this.cx == null ? to : lerp(this.cx, to, 0.06); this.g.view = { pos: [this.cx + 1.6, -8.6, 4.0], look: [this.cx + 1.8, -0.6, 0.9], fov: 44 }; },
    step(i, t) {
      const g = this.g, me = this.me, st = this.st;
      this.run(t);
      if (!st.did && t >= 1.55 && me.state === 'free') { st.did = st.held = true; key('KeyW', false); key('Space', true); }
      finish(g, me, st);
      this.cam(t);
      step();
      line('l', '동료가 스크린을 걸어 줘요', t, 0.3, 5.2);
      return { mark: marks(...(st.did && !st.said ? (st.said = true, [`ev_fin_${me.state}_${Math.hypot(g.F.rimX - me.x, me.y).toFixed(1)}`]) : [])), note: `hung ${this.d.hung?.toFixed(2)} set ${!!this.c.ai.screen?.set}` };
    },
  };

  // ---------------------------------------------------------------- 10. 레이업(옆에서: 백보드)
  seg.p_layup = {
    n: Math.round(5 * FPS),
    cam() { const F = this.g.F; this.g.view = { pos: [F.rimX - 0.4, -6.6, 2.3], look: [F.rimX - 2.0, -0.8, 1.9], fov: 46 }; },
    async init() {
      hud(WALK_OFF);
      const g = this.g = await game({ hero: 'p03', ours: ['p01', 'p03', 'p04'], theirs: ['p05', 'p02', 'p06'] });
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

  // ---------------------------------------------------------------- 11. 끝: 대강당 앞 농구장 위로 올라가며 → 제목과 주소
  seg.p_end = {
    n: Math.round(7.5 * FPS),
    async init() {
      hud(WALK_OFF + PK_OFF);
      const g = this.g = await game({ hero: 'p04', ours: ['p01', 'p13', 'p03', 'p04'], theirs: ['p05', 'p02', 'p16', 'p06'], mode: 'full', n: 4, level: 'normal' });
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
