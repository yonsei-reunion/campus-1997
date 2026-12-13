// 실내 네 곳(대강당 · 독수리당구장 · 태림레코드 · 오늘의 책)을 소개하는 영상의 장면들 (80초 안팎). 자막에 곳의 수를
// 적지 않는다(실내는 더 늘어남: 사용자 2026-12-14). intro_page.js ·
// intro_segments.js 뒤에 넣는다:
//   node tools/trailer/intro.mjs <출력 폴더> --segments intro_segments.js,places_segments.js
//   .venv/bin/python tools/trailer/intro_video.py <출력 폴더> trailer/places.mp4 --places
// 장면 이름은 v_ 로 시작한다. 하늘에서 그 자리들을 짚고(v_open), 곳마다 바깥(v_*_out: 하늘의 카메라로 문 앞까지)과
// 안(v_*_in: 고정 카메라 컷 + 그곳에서 하는 일), 끝 화면(v_end). 안의 자리는 그 실내 모듈의 틀(u, v, 바닥 위 h)로 적는다:
// web/src/auditorium.js · poolhall.js · recordshop.js · bookshop.js 의 머리말.
// 구도를 한 장씩 볼 때: --seg v_look --arg '{"kind":"poolhall","cams":[[u,v,h, lu,lv,lh, fov], …]}'
//   (kind 가 없으면 바깥: [x,y,해발, tx,ty,해발, fov])
(() => {
  const I = window.__iv, y = window.__y97, pl = y.player;
  const { seg, show, line, key, hud, toWalk, toBird, birdCam, walkCam, ensure, step, settle, ground, P, sleep, smooth, lerp, FPS, $ } = I;

  // 안: 게임의 화면 요소는 알림 글(#toast)만
  const IN_HUD = '#hud > *:not(#toast), #birdpins, #tourbar, #birdbar { display: none !important; }';
  // 안 + 게임 화면 오른쪽의 버튼들(「카세트」가 그 안에)
  const BTN_HUD = '#hud > *:not(#toast):not(#hudside), #hudside > *:not(#hudbtns), #birdpins, #tourbar, #birdbar { display: none !important; }';
  const ENTER = { auditorium: 'enterAuditorium', poolhall: 'enterPoolhall', recordshop: 'enterRecordshop', bookshop: 'enterBookshop' };
  const DOOR = { auditorium: 'audDoor', poolhall: 'poolDoor', recordshop: 'recDoor', bookshop: 'onulDoor' };

  // 주인공 hero 로 그 실내에 들어감(문 안쪽에 섬)
  const into = async (kind, hero = 'p04') => {
    await toWalk(hero);
    hud(IN_HUD);
    pl.setFpv(false);
    y[ENTER[kind]](null);
    for (let k = 0; k < 900 && !(y[kind]?.active && pl.enabled); k++) await sleep(100);
    const L = y[kind];
    if (!L) throw new Error(`${kind} not entered`);
    for (let k = 0; k < 40 && $('#fade').style.opacity !== '0'; k++) await sleep(100);
    await sleep(600);
    L.say = (text) => y.ui.toast(text, 1e7);
    $('#toast').hidden = true;
    return L;
  };
  // 걷는 사람을 (u, v) 의 바닥(바닥 위 h 근처에서 찾음)에, (du, dv) 쪽을 보게
  const put = (L, u, v, du, dv, h = 0) => {
    const [x, yy] = L.cxy(u, v);
    pl.pos.set(x, L.f.z + h, -yy);
    const g = pl.groundAt(x, -yy, L.f.z + h + 0.5);
    if (g !== null) pl.pos.y = g;
    pl.vy = 0; pl.speed = 0;
    pl.heading = L.yawFor(du, dv) + Math.PI;                         // (player.teleport 의 yaw + π)
    pl.actor.holder.rotation.y = pl.heading;
    pl.cam.orbit = 0;
    pl.cam.ready = false;
    $('#toast').hidden = true;
    y.ui.setPrompt(null);
    if (y.post.taa) y.post.taa.reset = true;
  };
  // 그 실내의 고정 카메라: [u, v, 바닥 위 h] 에서 [u, v, h] 를 봄
  const camAt = (L, [u, v, h], [lu, lv, lh], f) => {
    const [x, yy] = L.cxy(u, v), [lx, ly] = L.cxy(lu, lv);
    walkCam(P(x, yy, L.f.z + h), P(lx, ly, L.f.z + lh), f);
  };
  // 두 카메라 사이를 k(0 ~ 1)로
  const mixCam = (L, a, b, k) => camAt(L, a.slice(0, 3).map((q, j) => lerp(q, b[j], k)), a.slice(3, 6).map((q, j) => lerp(q, b[j + 3], k)), lerp(a[6], b[6], k));
  // 창의 그림(표지)이 다 올 때까지 기다림(그동안 게임은 멈춰 있고 프레임도 저장되지 않음)
  const pics = async (sel) => {
    for (let k = 0; k < 100; k++) {
      await sleep(100);
      const im = [...document.querySelectorAll(`${sel} img`)];
      if (im.length && im.every((q) => q.complete)) break;
    }
  };
  const scrim = (t) => show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
  // 문 앞의 한 점: 문의 가운데에서 바깥(n)으로 a, 앞면을 따라(t) b, 문 앞 땅(z) 위 h
  const at = (D, a, b, h) => [D.mx + D.front.n[0] * a + D.front.t[0] * b, D.my + D.front.n[1] * a + D.front.t[1] * b, D.z + h];

  // ---------------------------------------------------------------- 구도 보기
  seg.v_look = {
    n: 1, extra: true,
    async init(arg) {
      this.arg = arg;
      this.n = arg.cams.length;
      if (arg.kind) { this.L = await into(arg.kind, arg.hero); if (arg.put) put(this.L, ...arg.put); else pl.actor.holder.visible = false; }
      else { toBird(); hud('none'); const c = arg.cams[0]; await ensure(c[0], c[1]); }
      settle(20);
    },
    step(i) {
      const c = this.arg.cams[i];
      if (this.L) camAt(this.L, c.slice(0, 3), c.slice(3, 6), c[6]);
      else birdCam(c[0], c[1], c[2], c[3], c[4], c[5], c[6]);
      settle(8);
    },
  };

  // ---------------------------------------------------------------- 처음: 하늘에서 네 곳의 자리
  // 네 문의 가운데를 남서쪽 하늘에서 보며 천천히 돌고, 곳마다 이름표
  const NAMES = [['auditorium', '대강당'], ['poolhall', '독수리당구장'], ['recordshop', '태림레코드'], ['bookshop', '오늘의 책']];
  seg.v_open = {
    n: Math.round(5.0 * FPS),
    async init() {
      await y.townReady;
      if (y.chunks.allIn) await y.chunks.allIn;
      toBird();
      hud('none');
      const ds = NAMES.map(([k]) => y[DOOR[k]]);
      this.c = [ds.reduce((s, d) => s + d.mx, 0) / 4, ds.reduce((s, d) => s + d.my, 0) / 4];
      this.r = Math.max(...ds.map((d) => Math.hypot(d.mx - this.c[0], d.my - this.c[1])));
      this.pins = ds.map((d) => P(d.mx, d.my, d.z + (d.kind === 'bookshop' ? 46 : d.kind === 'recordshop' ? 62 : 6)));    // (서점은 당구장과 가까워 이름표를 위로)
      console.log('fly: doors ' + ds.map((d) => `${d.kind} ${d.mx.toFixed(1)},${d.my.toFixed(1)},${d.z.toFixed(1)} n ${d.front.n.map((q) => q.toFixed(2))}`).join(' | '));
      await ensure(...this.c);
      this.cam(0);
      settle(60);
    },
    cam(t) {
      const [x, yy] = this.c, a = -1.8 + t * 0.03, d = this.r * 1.2, g = ground(x, yy);
      birdCam(x + Math.cos(a) * d, yy + Math.sin(a) * d, g + this.r * 0.72, x, yy - this.r * 0.1, g, 50);
    },
    step(i, t) {
      this.cam(t);
      step();
      scrim(t);
      NAMES.forEach(([, name], k) => I.tag('pin' + k, this.pins[k], name, t, 0.9 + k * 0.25, 999));
      show('c1', 'cap', '<b>건물 안으로 들어가 보기</b><span>이번에는 대강당 · 독수리당구장 · 태림레코드 · 오늘의 책</span>', t, 0.3, 999);
    },
  };

  // ---------------------------------------------------------------- 바깥: 하늘의 카메라로 문 앞까지 다가감
  // from · to: [a, b, h] (문 앞의 점, at), look: [a, b, h], 시간 T
  const outside = (kind, { from, to, look, look2 = look, fov = 50, T = 3.6, title, sub }) => ({
    n: Math.round(T * FPS),
    async init() {
      await y.townReady;
      if (y.chunks.allIn) await y.chunks.allIn;
      toBird();
      hud('none');
      this.D = y[DOOR[kind]];
      await ensure(this.D.mx, this.D.my);
      this.cam(0);
      settle(60);
    },
    cam(t) {
      const k = smooth(t / T), D = this.D;
      const p = at(D, ...from.map((q, j) => lerp(q, to[j], k))), l = at(D, ...look.map((q, j) => lerp(q, look2[j], k)));
      birdCam(p[0], p[1], p[2], l[0], l[1], l[2], fov);
    },
    step(i, t) {
      this.cam(t);
      step();
      scrim(t);
      show('c1', 'cap', `<b>${title}</b><span>${sub}</span>`, t, 0.3, 999);
    },
  });

  // ---------------------------------------------------------------- 대강당
  seg.v_aud_out = outside('auditorium', {
    from: [62, -14, 16], to: [34, -6, 6], look: [-10, 0, 9], look2: [-6, 0, 7], fov: 48,
    title: '대강당', sub: '백양로 끝, 채플과 응원제가 열리던 곳',
  });
  // 컷 셋: 1층 객석 뒤에서 무대로, 무대 앞에서 채플 때의 무대, 2층 발코니 맨 뒤에서
  const AUD = { A: 4.4, B: 8.6, C: 13.0 };
  seg.v_aud_in = {
    n: Math.round(AUD.C * FPS),
    async init() {
      const L = (this.L = await into('auditorium', 'p03'));
      put(L, L.UC, 3.0, 0, 1);
      pl.actor.holder.visible = false;
      const C = L.UC;
      this.cams = [
        [[C + 1.6, 16.8, 1.2, C, 37, 1.2, 62], [C + 1.2, 20.6, 0.6, C, 37, 0.9, 60]],
        [[C - 7.5, 31.6, 0.2, C, 38.5, 0.9, 56], [C - 5.5, 32.6, 0.1, C, 38.5, 0.9, 54]],
        [[C + 4.0, 9.4, 7.7, C, 37, -0.6, 58], [C + 2.0, 9.4, 7.6, C, 34, -1.0, 56]],
      ];
      this.at(0);
      settle(10);
    },
    at(t) {
      const L = this.L, [a, b] = t < AUD.A ? [0, 0] : t < AUD.B ? [1, AUD.A] : [2, AUD.B], e = [AUD.A, AUD.B, AUD.C][a];
      mixCam(L, ...this.cams[a], smooth((t - b) / (e - b)));
    },
    step(i, t) {
      this.at(t);
      step();
      scrim(t);
      show('c1', 'cap', '<b>1층 · 2층 객석</b><span>1997년 9월 응원제 영상을 보고 지은 객석과 발코니</span>', t, 0.3, AUD.A - 0.05);
      show('c2', 'cap', '<b>채플 때의 무대</b><span>흰 강대상과 의자 (1994 · 1997년 연세춘추 사진)</span>', t, AUD.A + 0.15, AUD.B - 0.05);
      show('c3', 'cap', '<b>2층 발코니 맨 뒤에서</b><span>2005년 공사 전의 나무 의자 객석</span>', t, AUD.B + 0.15, 999);
    },
  };

  // ---------------------------------------------------------------- 독수리당구장
  seg.v_pool_out = outside('poolhall', {
    from: [22, -1, 5.0], to: [11, -3, 4.2], look: [0, -3, 4.4], fov: 52,
    title: '독수리당구장', sub: '신촌 거리 서쪽 골목 모퉁이 집 2층 (문집 그림 지도)',
  });
  // 컷 둘: 창가 모서리에서 본 홀(대 다섯), 빈 대대에서 3쿠션 한 경기(메뉴 → 시작 → 한 번 침)
  const POOL = { A: 4.2, GO: 6.2, HIT: 9.0, MENU: 12.2, END: 16.2 };
  seg.v_pool_in = {
    n: Math.round(POOL.END * FPS),
    async init() {
      const L = (this.L = await into('poolhall', 'p04'));
      const t = (this.table = L.tables.find((q) => q.k === 'threecushion') ?? L.tables.find((q) => !q.busy));
      put(L, t.u - t.ex.x - 0.5, t.v, 1, 0, 3.15);
      pl.actor.holder.visible = false;
      this.cams = [[0.75, 0.7, 3.15 + 2.1, 10.5, 6.5, 3.15 + 0.6, 60], [0.9, 1.4, 3.15 + 2.0, 10.5, 7.5, 3.15 + 0.6, 58]];
      mixCam(L, ...this.cams, 0);
      settle(10);
      this.st = {};
    },
    step(i, t) {
      const L = this.L, st = this.st;
      if (t < POOL.A) mixCam(L, ...this.cams, smooth(t / POOL.A));
      else if (!st.play) {
        st.play = true;
        pl.camOverride = null;
        pl.actor.holder.visible = true;
        L.standAt(this.table);
        L.play(this.table);
      }
      if (st.play && t >= POOL.GO && !st.go) {
        st.go = true;
        $('#billiards .menu-card .go')?.click();
        const m = L.playing?.match;
        if (m && m.settings.camera !== 'cue') m.toggleCamera();         // (큐 뒤에서 겨누는 시점)
      }
      if (st.go && t >= POOL.HIT && !st.hit) {
        const m = L.playing?.match;
        if (m?.state === 'aim') { st.hit = true; m.shoot(0.62); }
      }
      step();
      scrim(t);
      show('c1', 'cap', '<b>당구대 다섯</b><span>중대 셋 · 대대 · 포켓볼 대</span>', t, 0.3, POOL.A - 0.05);
      line('c2', '빈 대 앞에서 <i>당구 한 경기</i> · 3쿠션 · 4구 · 포켓볼', t, POOL.A + 0.3, POOL.MENU - 0.05);
      line('c3', '게임 메뉴의 「미니 게임」과 첫 페이지의 <i>「미니 게임」 탭</i>에서도 바로 시작해요', t, POOL.MENU + 0.15, 999);
    },
  };

  // ---------------------------------------------------------------- 태림레코드
  seg.v_rec_out = outside('recordshop', {
    from: [24, -1, 10.5], to: [13, -3, 3.6], look: [0, 0, 4.4], look2: [0, 0, 2.6], fov: 50,
    title: '태림레코드', sub: '신촌 거리 동쪽 줄 모퉁이 집 1층의 음반 가게',
  });
  // 컷 둘: 문 안쪽에서 본 가게(뒷벽의 「가요 신보」), 「가요 신보」 앞에서 테이프 고르기(진열대 → 한 장 → 사기)
  const REC = { A: 4.4, OPEN: 5.0, PICK: 7.6, BUY: 10.4, ANY: 12.4, TAB: 15.6, END: 19.4 };
  seg.v_rec_in = {
    n: Math.round(REC.END * FPS),
    async init() {
      const L = (this.L = await into('recordshop', 'p01'));
      const mid = (L.NEW[0] + L.NEW[1]) / 2;
      put(L, 7.0, mid, 1, 0);
      this.cams = [[0.7, L.HW + 0.45, 1.95, 8.4, mid + 1.0, 1.1, 62], [1.5, L.HW + 0.6, 1.85, 8.4, mid + 0.6, 1.1, 56]];
      mixCam(L, ...this.cams, 0);
      settle(10);
      this.st = {};
      localStorage.removeItem('y97-tapes');
    },
    async step(i, t) {
      const L = this.L, st = this.st;
      if (t < REC.A) mixCam(L, ...this.cams, smooth(t / REC.A));
      else if (!st.near) {
        st.near = true;
        const mid = (L.NEW[0] + L.NEW[1]) / 2;
        camAt(L, [5.4, mid + 1.4, 1.75], [8.4, mid - 0.3, 1.15], 52);
      }
      if (t >= REC.OPEN && !st.open) { st.open = true; L.o.openShop?.(); await pics('#tapeshop'); }
      if (t >= REC.PICK && !st.pick) {
        const b = $('#tapeshop .tp-case');
        if (b) { st.pick = true; b.click(); }
      }
      if (t >= REC.BUY && !st.buy) {
        const b = $('#tapeshop .tp-buy');
        if (b) { st.buy = true; b.click(); const h = $('#tapeshop header b')?.textContent ?? ''; y.ui.toast(`${h} 테이프를 샀어요`, 1e7); }
      }
      if (t >= REC.ANY && !st.any) {
        // 창을 닫고 화면 오른쪽의 버튼(「카세트」)을 보이며 산 사람이 문 쪽으로 걸어 나감
        st.any = true;
        y.tapeShop.close();
        $('#toast').hidden = true;
        hud(BTN_HUD);
        $('#tapebtn').style.boxShadow = '0 0 0 4px #ffe45c';         // (「카세트」를 짚음)
        const mid = (L.NEW[0] + L.NEW[1]) / 2;
        put(L, 6.2, mid + 0.3, -1, 0.15);
        pl.camOverride = null;
        I.fov(66);
        pl.enabled = true;
        key('KeyW', true);
      }
      if (st.any && !st.stop && (t > REC.ANY + 2.4 || L.uv(pl.pos.x, -pl.pos.z)[0] < 2.2)) { st.stop = true; key('KeyW', false); }
      step();
      scrim(t);
      show('c1', 'cap', '<b>벽을 두른 테이프 진열장</b><span>뒷벽 가운데에 「가요 신보」</span>', t, 0.3, REC.A - 0.05);
      line('c2', '1997년 여름까지 나온 <i>가요 테이프 스무 장</i>을 골라 사요', t, REC.OPEN + 0.3, REC.ANY - 0.05);
      line('c3', '산 테이프는 캠퍼스 <i>어디서나</i> 화면의 「카세트」로 들어요', t, REC.ANY + 0.15, REC.TAB - 0.05);
      line('c4', '모든 앨범은 첫 페이지의 <i>「테이프」 탭</i>에서도 들을 수 있어요', t, REC.TAB + 0.15, 999);
    },
  };

  // ---------------------------------------------------------------- 오늘의 책
  seg.v_onul_out = outside('bookshop', {
    from: [3.0, 7.8, 2.9], to: [3.2, 5.4, 2.0], look: [0.3, -1.5, 2.0], look2: [0.3, -1.0, 1.7], fov: 58,
    title: '오늘의 책', sub: '1996년 12월 굴다리 건너 첫 골목으로 옮긴 사회과학 서점',
  });
  // 컷 둘: 문 옆에서 본 가게(흰 서가와 평대), 평대 앞에서 평대의 책 보기(목록 → 한 권)
  const ONUL = { A: 4.4, OPEN: 5.0, PICK: 8.4, END: 13.6 };
  seg.v_onul_in = {
    n: Math.round(ONUL.END * FPS),
    async init() {
      const L = (this.L = await into('bookshop', 'p13'));
      put(L, 5.75, 1.25, 0, 1);
      this.cams = [[7.6, 0.5, 2.0, 5.0, 5.2, 0.85, 62], [7.3, 0.9, 1.9, 4.6, 5.4, 0.8, 58]];
      mixCam(L, ...this.cams, 0);
      settle(10);
      this.st = {};
      localStorage.removeItem('y97-books');
    },
    async step(i, t) {
      const L = this.L, st = this.st;
      if (t < ONUL.A) mixCam(L, ...this.cams, smooth(t / ONUL.A));
      else if (!st.near) { st.near = true; camAt(L, [7.2, 0.6, 1.8], [5.6, 2.6, 0.85], 52); }
      if (t >= ONUL.OPEN && !st.open) { st.open = true; L.o.openShop?.(); await pics('#booktable'); }
      if (t >= ONUL.PICK && !st.pick) {
        const b = $('#booktable .bs-book[data-id="sommer"]') ?? $('#booktable .bs-book');
        if (b) { st.pick = true; b.click(); }
      }
      step();
      scrim(t);
      show('c1', 'cap', '<b>흰 서가와 평대</b><span>1997년 3월 KBS 뉴스 화면대로</span>', t, 0.3, ONUL.A - 0.05);
      line('c2', '평대에는 <i>1997년 연세춘추에 나온 책</i> · 살펴보고 사요', t, ONUL.OPEN + 0.3, 999);
    },
  };

  // ---------------------------------------------------------------- 끝 화면: 신촌 위 하늘을 흐리게, 주소
  seg.v_end = {
    n: Math.round(3.8 * FPS),
    async init() {
      await y.townReady;
      toBird();
      hud('none');
      const ds = NAMES.map(([k]) => y[DOOR[k]]);
      this.c = [ds.reduce((s, d) => s + d.mx, 0) / 4, ds.reduce((s, d) => s + d.my, 0) / 4];
      await ensure(...this.c);
      this.at(0);
      settle(60);
    },
    at(t) {
      const [x, yy] = this.c, a = -0.4 + t * 0.05, g = ground(x, yy);
      birdCam(x + Math.cos(a) * 260, yy + Math.sin(a) * 260, g + 170, x, yy, g, 50);
    },
    step(i, t) {
      this.at(t);
      step();
      show('blur', 'blur', '', t, 0, 1e9, { slide: 0, fade: 0.01 });
      show('end', 'title end', '<b>신촌 캠퍼스 1997</b><span>중앙도서관 · 신촌역 안도, 첫 페이지의 「실내」 탭에서 바로 들어가요</span><small>yonsei-1997.benelog.net</small>', t, 0.2, 1e9, { fade: 0.5 });
    },
  };

  const css = document.createElement('style');
  css.textContent = '#iv .blur { inset: 0; background: rgba(8,14,30,.58); backdrop-filter: blur(14px) saturate(.9); }'
    // (테이프 · 평대의 창: 아래 자막과 겹치지 않게 조금 줄여 위로)
    + '#tapeshop .tp-panel, #booktable .bs-panel { transform: scale(.84); transform-origin: 50% 6%; }';
  document.head.appendChild(css);
})();
