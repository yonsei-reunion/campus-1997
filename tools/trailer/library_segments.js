// 중앙도서관 홍보 영상의 장면들 (60초 안팎). intro_page.js · intro_segments.js 뒤에 넣는다:
//   node tools/trailer/intro.mjs <출력 폴더> --segments intro_segments.js,library_segments.js
//   .venv/bin/python tools/trailer/intro_video.py <출력 폴더> trailer/library.mp4 --library
// 장면 이름은 l_ 로 시작한다. 하늘에서 도서관으로 내려와 성구(p04)가 현관으로 걸어 들어가고(「중앙도서관 안으로
// 들어가시겠습니까?」), 1층 로비의 출입조사대 · 층별 안내판 · 한글방, 2층 서가 · 복사실, 3층 열람실(1997년 사진의
// 카메라), 빈자리에 앉아 A Book on C,
// 승강기로 6층, 6층 신문열람대의 연세춘추, 끝 화면. 도서관 안의 자리는 web/src/library.js 의 틀(u: 백양로 쪽 앞면을 따라
// 남동 모서리에서 북쪽으로, v: 앞면에서 안쪽으로, 높이는 그 층의 바닥 위)로 적는다. 장면마다 페이지를 새로 불러오므로
// 층마다 도서관에 다시 들어간다.
(() => {
  const I = window.__iv, y = window.__y97, pl = y.player;
  const { seg, show, line, key, hud, toWalk, toBird, birdCam, walkCam, ensure, step, settle, ground, P, V, sleep, smooth, lerp, FPS, DT, $ } = I;
  const tour = I.tour;
  const mix = (a, b, u) => a.map((v, k) => lerp(v, b[k], u));

  // 도서관 안: 안내 글(#toast)과 누르기 안내(#prompt)만 남김
  const LIB_HUD = '#hud > *:not(#prompt):not(#toast), #birdpins, #tourbar, #birdbar { display: none !important; }';
  const LIB_HUD_QUIET = '#hud > *:not(#toast), #birdpins, #tourbar, #birdbar { display: none !important; }';
  const LH = 76.766 / 2;                                             // 도서관 앞면의 가운데(u)

  // 성구로 그 층에 들어감(1층은 정문 안, 다른 층은 승강기에서 내리는 자리). keep: 승강기에서 내리는 걸음을 그대로 둠
  const intoLib = async (floor, keep = false) => {
    await toWalk('p04');
    hud(LIB_HUD);
    pl.setFpv(false);
    y.enterLibrary(null, floor);
    for (let k = 0; k < 900 && !(y.library?.active && y.library.floor === floor && pl.enabled); k++) await sleep(100);
    const L = y.library;
    if (!L) throw new Error('library not entered');
    for (let k = 0; k < 200 && !L.people.length; k++) await sleep(100);
    for (let k = 0; k < 40 && $('#fade').style.opacity !== '0'; k++) await sleep(100);
    await sleep(600);
    L.say = (text) => y.ui.toast(text, 1e7);                         // (알림 글: 실제 시간으로 사라지지 않게, 컷에서 지움)
    if (!keep && L.landing) { L.landing = null; L.release(pl); }
    return L;
  };
  // 걷는 사람을 그 층의 (u, v)에, (du, dv) 쪽을 보게
  const put = (L, u, v, du, dv) => {
    const [x, yy] = L.cxy(u, v);
    pl.pos.set(x, L.h0, -yy);
    pl.vy = 0; pl.speed = 0;
    pl.heading = L.yawFor(du, dv) + Math.PI;                         // (player.teleport 의 yaw + π)
    pl.actor.holder.rotation.y = pl.heading;
    pl.cam.orbit = 0;
    pl.cam.ready = false;
    $('#toast').hidden = true;
    y.ui.setPrompt(null);
    if (y.post.taa) y.post.taa.reset = true;
  };
  // 그 층의 고정 카메라: [u, v, 바닥 위 높이] 에서 [u, v, 높이] 를 봄
  const camAt = (L, [u, v, h], [lu, lv, lh], f) => {
    const [x, yy] = L.cxy(u, v), [lx, ly] = L.cxy(lu, lv);
    walkCam(P(x, yy, L.h0 + h), P(lx, ly, L.h0 + lh), f);
  };
  const scrim = (t) => show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
  const cover = (v) => { const e = show('cover', 'cover', '', 0, 0, 1, { slide: 0, fade: 0.01 }); e.style.opacity = v.toFixed(3); };

  // ---------------------------------------------------------------- 하늘에서 중앙도서관으로, 성구가 현관으로 걸어 들어감
  // 백양로 동쪽 하늘에서 도서관의 앞면(백양로 쪽)을 보며 내려와 현관 앞 테라스에 내려앉고, 성구의 걷는 화면이 되어 현관으로.
  // 「중앙도서관 안으로 들어가시겠습니까?」가 뜨면 끝(안은 다음 장면)
  const FLY = { C: 1.0 };
  seg.l_fly = {
    n: 0,
    async init(arg) {
      await y.townReady;
      if (y.chunks.allIn) await y.chunks.allIn;
      toBird();
      hud('none');
      this.fast = arg?.fast || 1;
      const D = y.libDoor, n = D.front.n, tt = D.front.t, z = D.z;
      const at = (a, b, h) => [D.mx + n[0] * a + tt[0] * b, D.my + n[1] * a + tt[1] * b, z + h];
      Object.assign(this, { D, at });
      const C = at(-21.6, 0, 12), DOOR = at(0, 0, 3.2);
      const wp = [
        [at(120, -70, 66), 34, C, 50], [at(62, -24, 34), 34, C, 48], [at(26, -5, 11), 18, at(-10, 0, 8), 48], [at(12, 0, 4.5), 7, DOOR, 50],
      ];
      Object.assign(this, tour(wp));
      this.st = { ph: 'fly' };
      this.n = 0;
      console.log(`fly: library ${this.L.toFixed(0)} m, ${this.TA.toFixed(1)} s in the air`);
      await ensure(D.mx, D.my);
      this.air(0);
      settle(60);
    },
    air(t) {
      const q = this.pose(Math.min(t, this.TA));
      birdCam(q.p[0], q.p[1], q.p[2], q.look[0], q.look[1], q.look[2], q.fov);
      return q;
    },
    // 게임의 카메라가 걷는 사람 뒤에 놓는 자리(player.js behindCamera: 올려 본 각 0.36)
    behind() {
      const p = pl.pos, h = pl.heading, el = 0.36, dist = pl.cam.dist;
      const back = dist * Math.cos(el), high = 1.25 + dist * Math.sin(el);
      return { pos: new V(p.x - Math.sin(h) * back, p.y + high, p.z - Math.cos(h) * back), look: new V(p.x + Math.sin(h) * 1.2, p.y + 1.45, p.z + Math.cos(h) * 1.2) };
    },
    async step(i, t) {
      t *= this.fast;
      const st = this.st, TA = this.TA;
      let done = false;
      if (t < TA) { this.air(t); step(); }
      else {
        if (!st.walk) {
          // 걷기 화면으로: 성구를 현관 앞 3.8 m 에 현관을 보게 세움(카메라는 날던 자리 그대로 이어 받음)
          st.walk = t;
          const q = this.pose(TA);
          this.from = { pos: P(...q.p), look: P(...q.look), fov: q.fov };
          await toWalk('p04');
          hud('none');
          const n = this.D.front.n, [x, yy] = this.at(3.8, 0, 0);
          pl.setFpv(false);
          pl.teleport(x, yy, Math.atan2(-n[0], n[1]) - Math.PI);
          await ensure(x, yy);
          walkCam(this.from.pos.clone(), this.from.look.clone(), this.from.fov);
          settle(20);
          this.to = this.behind();
        }
        const u = (t - st.walk) / FLY.C;
        if (u < 1) {
          const k = smooth(u);
          walkCam(this.from.pos.clone().lerp(this.to.pos, k), this.from.look.clone().lerp(this.to.look, k), lerp(this.from.fov, 66, k));
        } else if (pl.camOverride) { pl.camOverride = null; I.fov(66); }
        if (u > 0.6 && !st.go) { st.go = true; key('KeyW', true); }
        $('#toast').hidden = true;
        const asked = !$('#subway-ask').hidden;
        if (asked && st.ask == null) { st.ask = t; key('KeyW', false); hud(LIB_HUD); }
        if (st.ask == null && u > 5) st.ask = t;
        done = st.ask != null && t - st.ask > 0.9;
        step();
      }
      scrim(t);
      show('c1', 'cap', '<b>연세대학교 중앙도서관</b><span>1997년의 도서관 안을 걸어 봅니다</span>', t, 0.5, TA - 0.6);
      show('c2', 'cap', '<b>성구 <i style="font-size:.62em">상경대학</i></b><span>현관으로 걸어 들어갑니다</span>', t, TA + 0.3, 999);
      if (done) key('KeyW', false);
      return { done, mark: t >= TA && !this.landed ? ((this.landed = true), 'land') : undefined };
    },
  };

  // ---------------------------------------------------------------- 1층: 로비의 출입조사대, 층별 안내판, 한글방
  // 컷 셋: 로비(0 ~ 5 초, 걸어 들어오며 출입조사대를 지남), 승강기 옆 복도 벽의 층별 안내(1996년 목록, 그 층이 노랗게),
  // 한글방(잡지 서가 · 단말기 책상)
  const LOBBY = { A: 5.0, B: 7.5, C: 10.2 };
  seg.l_lobby = {
    n: Math.round(LOBBY.C * FPS),
    async init() {
      const L = (this.L = await intoLib(1));
      put(L, LH, 4.2, 0, 1);
      camAt(L, [LH + 2.3, 17.0, 2.0], [LH - 0.4, 6.0, 1.0], 54);
      settle(6);
      this.st = {};
    },
    step(i, t) {
      const L = this.L, st = this.st;
      if (t > 0.3 && !st.go) { st.go = true; key('KeyW', true); }
      const [, v] = L.uv(pl.pos.x, -pl.pos.z);
      if (st.go && !st.dir && v > 13.6) key('KeyW', false);
      if (t >= LOBBY.A && !st.dir) {
        // 층별 안내판(남쪽 승강기 옆, 복도 쪽 벽 v 24.5, 가운데 u 22.1, 높이 1.45 m)을 보는 사람의 어깨 너머
        st.dir = true;
        key('KeyW', false);
        hud(LIB_HUD_QUIET);
        put(L, 21.5, 23.2, -0.35, 1);
        camAt(L, [23.4, 21.3, 1.75], [22.0, 24.5, 1.35], 44);
      }
      if (st.dir) { const k = smooth((t - LOBBY.A) / (LOBBY.B - LOBBY.A)); if (t < LOBBY.B) camAt(L, [lerp(23.4, 23.0, k), lerp(21.3, 21.7, k), 1.75], [22.0, 24.5, 1.35], 44); }
      if (t >= LOBBY.B && !st.hg) { st.hg = true; put(L, LH, 23.0, 0, -1); pl.actor.holder.visible = false; }
      if (st.hg) {
        // 한글방: 문 안쪽에서 책상과 단말기, 뒤 벽의 잡지 서가
        const k = smooth((t - LOBBY.B) / (LOBBY.C - LOBBY.B));
        camAt(L, [lerp(33.0, 34.0, k), 25.1, 1.85], [lerp(40.5, 41.3, k), 30.6, 0.9], 56);
      }
      step();
      scrim(t);
      show('c1', 'cap', '<b>1층 로비</b><span>직원이 출입증을 보던 <i>출입조사대</i></span><small>1997년 연세춘추 기사</small>', t, 0.3, LOBBY.A - 0.05);
      show('c2', 'cap', '<b>층별 안내</b><span>지하 ~ 6층의 방, 1996년 학교 홈페이지의 목록대로</span>', t, LOBBY.A + 0.15, LOBBY.B - 0.05);
      show('c3', 'cap', '<b>한글방</b><span>잡지 서가와 단말기 책상</span>', t, LOBBY.B + 0.15, 999);
      if (i === this.n - 1) key('KeyW', false);
    },
  };

  // ---------------------------------------------------------------- 2층: 인문과학열람실의 서가, 복사실
  const STACKS = { A: 3.6, B: 6.2 };
  seg.l_stacks = {
    n: Math.round(STACKS.B * FPS),
    async init() {
      const L = (this.L = await intoLib(2));
      hud(LIB_HUD_QUIET);
      put(L, LH, 23.0, 0, -1);                                       // (걷는 사람은 화면 밖, 계단 앞에)
      pl.actor.holder.visible = false;
      settle(4);
      this.st = {};
    },
    step(i, t) {
      const L = this.L, st = this.st;
      if (t < STACKS.A) {
        const k = smooth(t / STACKS.A);
        camAt(L, [lerp(7.4, 7.9, k), lerp(21.2, 19.6, k), 1.65], [lerp(14.6, 15.4, k), lerp(8.8, 8.0, k), 1.15], 58);
      } else {
        if (!st.copy) { st.copy = true; put(L, 43.4, 25.6, 0, 1); pl.actor.holder.visible = true; }
        // 복사실(2층 가운데 북쪽, 문 u 45.6): 접수대 앞에 선 사람, 뒤 벽의 복사기
        const k = smooth((t - STACKS.A) / (STACKS.B - STACKS.A));
        camAt(L, [lerp(47.6, 47.2, k), 24.9, 1.9], [41.8, 30.8, 0.95], 56);
      }
      step();
      scrim(t);
      show('c1', 'cap', '<b>2층 인문과학열람실</b><span>서가와 책상, 책을 읽는 사람들</span>', t, 0.3, STACKS.A - 0.05);
      show('c2', 'cap', '<b>복사실</b><span>접수대와 복사기</span>', t, STACKS.A + 0.15, 999);
    },
  };

  // ---------------------------------------------------------------- 3층 일반열람실: 1997년 사진의 자리에서
  seg.l_room = {
    n: Math.round(5.5 * FPS),
    async init() {
      const L = (this.L = await intoLib(3));
      hud(LIB_HUD_QUIET);
      put(L, 24.0, 26.6, 1, 0);
      pl.actor.holder.visible = false;
      settle(4);
    },
    step(i, t) {
      const k = smooth(t / 5.5);
      camAt(this.L, [lerp(23.6, 21.6, k), lerp(18.2, 16.4, k), lerp(2.15, 1.9, k)], [lerp(6.0, 7.0, k), lerp(4.0, 4.6, k), 0.6], 62);
      step();
      scrim(t);
      show('c1', 'cap', '<b>3층 일반열람실</b><span>1997년 사진에 맞춘 칸막이 책상과 형광등</span>', t, 0.3, 999);
    },
  };

  // ---------------------------------------------------------------- 빈자리에 앉아 A Book on C 를 꺼내 펴고, 넘기고, 크게 봄
  // 3층 열람실(1997년 사진의 방)의 빈자리: 0.9 초에 앉음(앉은 눈높이: library.js sitView, 꺼내 펴기), 3.9 초에 한 장
  // 넘기기, 5.9 초에 크게 보기(게임의 창)
  seg.l_book = {
    n: Math.round(8.6 * FPS),
    async init() {
      const L = (this.L = await intoLib(3));
      hud(LIB_HUD_QUIET);
      // 사진의 방(남쪽 끝, u < 27.8, v < 21.3)의 빈자리 가운데 창에서 먼 자리
      const q = L.free.filter((s) => s.u > 9 && s.u < 26 && s.v > 6 && s.v < 19).sort((a, b) => b.v - a.v)[0] ?? L.free[0];
      this.q = q;
      put(L, q.u + 0.75, q.v + q.s * 0.55, -1, 0);
      // 앉기 전: 옆에서 걷는 사람과 빈 의자를 봄
      camAt(L, [q.u + 2.6, q.v + q.s * 2.2, 1.75], [q.u, q.v - q.s * 0.4, 0.85], 54);
      settle(6);
      this.st = {};
    },
    step(i, t) {
      const L = this.L, st = this.st;
      if (t > 0.9 && !st.sat) {
        st.sat = true;
        pl.camOverride = null;
        I.fov(66);
        L.sitDown(pl, this.q);
        $('#toast').hidden = true;
      }
      if (t > 3.9 && !st.turn) { st.turn = true; L.bookTurn(1); }
      if (t > 5.9 && !st.read) { st.read = true; L.bookRead(); }
      step();
      scrim(t);
      show('c1', 'cap', '<b>빈자리에 앉으면</b><span>가방에서 <i>A Book on C</i>를 꺼내 펴 봅니다</span>', t, 0.3, 5.8);
      line('c2', '책장을 넘기고 <i>크게</i> 봅니다', t, 6.2, 999);
    },
  };

  // ---------------------------------------------------------------- 승강기로 6층까지: 칸에 걸어 들어가 칸 안에서 숫자를 봄
  seg.l_lift = {
    n: 0,
    async init() {
      const L = (this.L = await intoLib(3));
      const q = L.lifts.find((l) => l.k === 'A');
      this.q = q;
      put(L, q.u + 0.35, q.v + 0.25, -1, 0);
      settle(30);
      L.pick = async () => 6;
      this.st = {};
    },
    step(i, t) {
      const L = this.L, st = this.st;
      if (t > 0.5 && !st.go) { st.go = true; L.action(pl); }
      step();
      scrim(t);
      show('c1', 'cap', '<b>승강기로 6층까지</b><span>칸 안에서 문 위의 숫자가 바뀝니다</span>', t, 0.4, 999);
      return { done: L.switching || t > 14, note: L.ride?.phase };
    },
  };

  // ---------------------------------------------------------------- 6층: 승강기에서 내려 신문열람대의 연세춘추를 읽음
  seg.l_news = {
    n: 0,
    async init() {
      const L = (this.L = await intoLib(6, true));
      hud(LIB_HUD);
      // 그 계절 첫 면이 놓인 신문대(paperNear: 읽는 쪽은 v 가 큰 쪽 0.25 ~ 1.4 m)
      const S = L.paperStands;
      this.stand = S.find((s) => s.look === 0) ?? S[0];
      this.st = { ph: 'land', t0: 0 };
    },
    step(i, t) {
      const L = this.L, st = this.st, u = t - st.t0;
      if (st.ph === 'land' && (!L.landing && u > 1.0 || u > 5)) {
        // 신문대 앞으로(컷)
        const s = this.stand;
        put(L, s.u, s.v + 0.75, 0, -1);
        camAt(L, [s.u + 0.95, s.v + 2.55, 1.9], [s.u - 0.1, s.v, 1.05], 50);
        st.ph = 'stand'; st.t0 = st.tc = t;
      } else if (st.ph === 'stand' && u > 2.0) {
        L.read(L.paperNear(pl));
        st.ph = 'read'; st.t0 = st.tr = t;
      }
      if (st.ph === 'land') $('#toast').hidden = true;                // (들어올 때의 조작 안내)
      step();
      scrim(t);
      show('c1', 'cap', '<b>6층 신문열람대</b><span>1997년 그 계절의 <i>연세춘추</i></span>', st.tc != null ? t : -1, (st.tc ?? 0) + 0.2, (st.tr ?? 999) - 0.1);
      line('c2', '한 면 전체를 읽습니다 · 연세대학교 도서관 디지털 컬렉션', st.tr != null ? t : -1, (st.tr ?? 0) + 0.3, 999);
      return { done: st.ph === 'read' && u > 3.8, note: st.ph, mark: u < DT ? st.ph : undefined };
    },
  };

  // ---------------------------------------------------------------- 끝 화면: 도서관 위 하늘을 흐리게, 주소
  seg.l_end = {
    n: Math.round(3.6 * FPS),
    async init() {
      await y.townReady;
      toBird();
      hud('none');
      const D = y.libDoor;
      this.c = [D.mx - D.front.n[0] * 21.6, D.my - D.front.n[1] * 21.6];
      await ensure(...this.c);
      this.at(0);
      settle(60);
    },
    at(t) {
      const [x, yy] = this.c, a = -0.4 + t * 0.05;
      birdCam(x + Math.cos(a) * 150, yy + Math.sin(a) * 150, ground(x, yy) + 100, x, yy, ground(x, yy), 50);
    },
    step(i, t) {
      this.at(t);
      step();
      show('blur', 'blur', '', t, 0, 1e9, { slide: 0, fade: 0.01 });
      show('end', 'title end', '<b>신촌 캠퍼스 1997</b><span>중앙도서관 1 ~ 6층을 걸어 보세요</span><small>yonsei-1997.benelog.net</small>', t, 0.2, 1e9, { fade: 0.5 });
    },
  };
  void mix; void cover;

  const css = document.createElement('style');
  css.textContent = '#iv .blur { inset: 0; background: rgba(8,14,30,.58); backdrop-filter: blur(14px) saturate(.9); }';
  document.head.appendChild(css);
})();
