// 주간 새 소식 영상의 장면들 (1분 안팎). intro_page.js · intro_segments.js 뒤에 넣는다:
//   node tools/trailer/intro.mjs <출력 폴더> --segments intro_segments.js,week_segments.js
//   .venv/bin/python tools/trailer/intro_video.py <출력 폴더> trailer/week.mp4 --week
// 장면 이름은 w_ 로 시작한다. 주마다 고쳐 쓰는 곳: 장면마다의 자막, stills(새 소식의 전 · 후 그림). 제목 · 날짜와 첫 페이지는
// week_home.mjs 가 따로 찍는다(w_home: 게임 페이지가 아닌 index.html).
// 게임을 직접 찍는 장면(신촌역 안, 신촌 거리에서 오늘의 책 골목으로, 동문회관 둘레, 디카로 사진 찍기)과, 새 소식의 전 · 후
// 그림(web/public/assets/news/)을 두 장의 카드로 보여 주는 장면(stills)이 섞인다. 카드 뒤에는 그곳 하늘의 게임을 흐리게 깐다.
// 보이는 글에는 「연세로」를 쓰지 않는다(「신촌 거리」 · 「신촌 로터리」).
(() => {
  const I = window.__iv, y = window.__y97, pl = y.player, cam = y.camera;
  const { seg, show, line, key, tag, hud, toWalk, toBird, birdCam, walkCam, ensure, step, settle, ground, P, G, V, sleep, smooth, lerp, clamp, FPS, DT, $ } = I;
  const tour = I.tour;
  const g = (x, yy, dh) => [x, yy, ground(x, yy) + dh];

  const css = document.createElement('style');
  css.textContent = `
  #iv .blur { inset: 0; background: rgba(8,14,30,.58); backdrop-filter: blur(14px) saturate(.9); }
  #iv .card { overflow: hidden; border: 8px solid #fff; box-shadow: 0 12px 34px rgba(0,0,0,.5); box-sizing: content-box; background: #222; }
  #iv .card img { position: absolute; display: block; max-width: none; }
  #iv .arrow { width: 0; height: 0; border-top: 34px solid transparent; border-bottom: 34px solid transparent; border-left: 44px solid #ffe45c;
    filter: drop-shadow(0 4px 10px rgba(0,0,0,.4)); }
  #iv .postit { width: 520px; padding: 24px 36px 20px; box-sizing: border-box; color: #1b2236; box-shadow: 0 14px 30px rgba(0,0,0,.45);
    font: 400 46px/1.22 "Do Hyeon", sans-serif; transform-origin: 50% 0; }
  #iv .postit small { display: block; margin-top: 8px; text-align: right; font: 500 28px/1.2 "Noto Sans KR", sans-serif; opacity: .7; }
  #iv .capside { left: 64px; top: 330px; width: 350px; text-shadow: 0 3px 14px rgba(0,0,0,.55); }
  #iv .capside b { display: block; font: 400 68px/1.15 "Do Hyeon", sans-serif; }
  #iv .capside span { display: block; margin-top: 16px; font: 500 34px/1.4 "Noto Sans KR", sans-serif; }
  #iv .wtitle { left: 0; right: 0; top: 27%; text-align: center; text-shadow: 0 4px 24px rgba(0,0,0,.6); }
  #iv .wtitle b { display: block; font: 400 150px/1.1 "Do Hyeon", sans-serif; }
  #iv .wtitle span { display: block; margin-top: 22px; font: 400 76px/1.2 "Do Hyeon", sans-serif; color: #ffe45c; }
  #iv .wtitle small { display: inline-block; margin-top: 34px; padding: 10px 40px 12px; border-radius: 999px; background: #ffe45c; color: #1b2236;
    font: 700 48px/1.3 "Noto Sans KR", sans-serif; text-shadow: none; }
  `;
  document.head.appendChild(css);

  // ---------------------------------------------------------------- 새 소식의 전 · 후 그림을 두 장의 카드로
  // items: [{ file, a: [x, y, w, h], b: [x, y, w, h](그림 안의 두 칸), t 초, chip, name, note, bg: [x, y](뒤에 까는 하늘의 중심),
  //   memo: 쪽지 글(제보), file2 · size2: 오른쪽 칸을 다른 그림에서, arrow: false 화살표 없이(전 · 후가 아닌 짝) }].
  // 왼쪽 칸이 먼저, 오른쪽 칸이 0.7 초 뒤에 들어옴. end: 끝에 주소 화면 (초). season: 뒤에 까는 하늘의 계절
  const NEWS = 'web/public/assets/news/';
  const stills = (items, end = 0, season = undefined) => ({
    season,
    files: Object.fromEntries(items.flatMap((c, k) => [['i' + k, NEWS + c.file], ...(c.file2 ? [['j' + k, NEWS + c.file2]] : [])])),
    async init() {
      await y.townReady;
      let t = 0;
      for (const c of items) { c.t0 = t; t += c.t; }
      this.T = t;
      this.n = Math.round((t + end) * FPS);
      this.k = -1;
      toBird();
      hud('none');
    },
    async stage(k) {
      const c = items[Math.min(k, items.length - 1)];
      const [x, yy] = c.bg;
      await ensure(x, yy);
      this.bg = c.bg;
      this.at(0);
      settle(45);
    },
    at(u) {
      const [x, yy] = this.bg, a = -2.2 + u * 0.05;
      birdCam(x + Math.cos(a) * 160, yy + Math.sin(a) * 160, ground(x, yy) + 110, x, yy, ground(x, yy), 50);
    },
    // 칸 하나를 화면의 상자에 맞춤(가로 860, 세로 600 안, 가운데 cx). 쪽지가 있으면 그 밑으로 낮고 작게
    box(c, q, cx) {
      const a = q[2] / q[3], w = Math.round(Math.min(860, (c.memo ? 500 : 600) * a)), h = Math.round(w / a);
      return { x: cx - w / 2, y: (c.memo ? 548 : 470) - h / 2, w, h, s: w / q[2] };
    },
    async step(i, t) {
      let k = items.findIndex((c) => t < c.t0 + c.t);
      if (k < 0) k = items.length;
      if (k !== this.k && k < items.length) { this.k = k; await this.stage(k); }
      if (k >= items.length) this.k = k;
      const c = items[Math.min(k, items.length - 1)], u = t - c.t0;
      this.at(t - (c.t0 ?? 0));
      step();
      const o = { slide: 0, fade: 0.01 };
      show('blur', 'blur', '', t, 0, 1e9, o);
      items.forEach((c, j) => {
        const on = (a) => [t, c.t0 + a, c.t0 + c.t];
        for (const [side, q, cx, a] of [['a', c.a, 500, 0.15], ['b', c.b, 1420, 0.85]]) {
          const r = this.box(c, q, cx);
          const two = side === 'b' && c.file2, size = two ? c.size2 : c.size;
          const e = show(`${side}${j}`, 'card', `<img src="${this.data[(two ? 'j' : 'i') + j]}">`, ...on(a), { fade: 0.35, slide: 0 });
          e.style.left = `${r.x - 8}px`; e.style.top = `${r.y - 8}px`; e.style.width = `${r.w}px`; e.style.height = `${r.h}px`;
          const im = e.firstChild;
          im.style.width = `${size[0] * r.s}px`; im.style.left = `${-q[0] * r.s}px`; im.style.top = `${-q[1] * r.s}px`;
          // 오른쪽 칸은 옆에서 밀려 들어옴
          const sl = side === 'b' ? (1 - smooth((t - c.t0 - a) / 0.45)) * 60 : 0;
          e.style.transform = `translateX(${sl.toFixed(1)}px)`;
        }
        if (c.arrow !== false) {
          const ar = show('ar' + j, 'arrow', '', ...on(0.7), { fade: 0.3, slide: 0 });
          ar.style.left = '940px'; ar.style.top = `${(c.memo ? 548 : 470) - 34}px`;
        }
        show('nm' + j, 'cmp-name', `${c.name}${c.note ? `<small>${c.note}</small>` : ''}`, ...on(0.1), { fade: 0.3, slide: 12 });
        if (c.memo) {
          const pm = show('pm' + j, 'postit', `${c.memo}<small>쪽지 제보</small>`, ...on(0), { fade: 0.25, slide: 0 });
          const q = smooth((t - c.t0) / 0.5);
          pm.style.left = '700px'; pm.style.top = '26px'; pm.style.background = c.color || '#ffe45c';
          pm.style.transform = `rotate(-3deg) scale(${lerp(1.25, 1, q).toFixed(3)})`;
        }
        if (c.chip) show('ch' + j, 'chip', c.chip, ...on(0), { slide: 0, fade: 0.2 });
      });
      // 칸이 바뀌는 순간은 어둡게(장면의 처음 · 끝은 앞뒤 장면과 번지게 이으므로 덮지 않음)
      const e = show('cover', 'cover', '', 0, 0, 1, o);
      const gap = Math.min(k > 0 && k < items.length ? u : 1e9, k < items.length - 1 ? c.t - u : 1e9);
      e.style.opacity = Math.max(0, 1 - gap / 0.2).toFixed(3);
      if (end) {
        show('end', 'title end', '<b>신촌 캠퍼스 1997</b><span>1997년과 다른 곳은 그 자리에 쪽지로 알려 주세요</span><small>yonsei-1997.benelog.net</small>',
          t, this.T + 0.2, 1e9, { fade: 0.5 });
      }
      return { mark: u < DT ? 'i' + k : undefined };
    },
  });

  // ---------------------------------------------------------------- 동문회관: 성산로 위에서 앞면을 따라 날아 동쪽 끝을 돌아 뒤 강당 위로
  // 자리는 tools/alumni97.py 의 틀: 성산로 쪽 건물의 가운데 c, 긴 방향 t(북동), 안쪽 n(북서). alm(긴 방향, 안쪽, 해발)
  const ALM = { c: [401.9, -142.0], t: [0.713, 0.701], n: [-0.701, 0.713] };
  const alm = (u, v, h) => [ALM.c[0] + ALM.t[0] * u + ALM.n[0] * v, ALM.c[1] + ALM.t[1] * u + ALM.n[1] * v, h];
  seg.w_alumni = {
    n: 0,
    async init(arg) {
      await y.townReady;
      if (y.chunks.allIn) await y.chunks.allIn;
      toBird();
      hud('none');
      this.fast = arg?.fast || 1;
      const wp = arg?.wp || [
        [alm(-66, -40, 45), 14, alm(-6, 0, 43), 46], [alm(-36, -50, 43.5), 13, alm(-4, 0, 43), 48],
        [alm(0, -52, 43), 12, alm(0, 0, 43), 50], [alm(36, -46, 45.5), 13, alm(4, 2, 44), 50],
        [alm(54, -14, 57), 14, alm(2, 6, 44), 50], [alm(32, 30, 77), 13, alm(-2, 8, 43), 50],
      ];
      Object.assign(this, tour(wp));
      this.hold = 0.6;
      this.n = Math.round((this.TA + this.hold) * FPS / this.fast);
      console.log(`fly: w_alumni ${this.L.toFixed(0)} m, ${this.TA.toFixed(1)} s; T ${wp.map((_, k) => this.T(k).toFixed(1)).join(' ')}`);
      await ensure(ALM.c[0], ALM.c[1]);
      this.at(0);
      settle(90);
    },
    at(t) {
      const q = this.pose(Math.min(t, this.TA));
      birdCam(q.p[0], q.p[1], q.p[2], q.look[0], q.look[1], q.look[2], q.fov);
    },
    step(i, t) {
      t *= this.fast;
      this.at(t);
      step();
      const T = this.T;
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('chip', 'chip', '건물', t, 0, 999, { slide: 0 });
      show('c1', 'cap', '<b>동문회관을 실제 모습에 가깝게</b><span>흰 상자 5층 → 붉은 기와 맞배지붕, 아치 창의 1층, 가운데 동의 아치 유리</span>', t, 0.3, T(2.8));
      show('c2', 'cap', '<b>둘레의 땅도 한 비탈에서 세 단으로</b><span>진입 찻길과 현관 계단, 뒤 옹벽 위의 윗길과 강당</span><small>1996 ~ 1999년 항공사진</small>', t, T(3.1), 999);
    },
  };

  // 건물: 동문회관(1997년 학교 홈페이지 사진과 게임), 성산로 북쪽 집 줄(1996년 서울연구원 사진과 게임)
  seg.w_build = stills([
    { file: '692_alumni_photo.jpg', size: [1200, 316], a: [0, 0, 597, 316], b: [603, 0, 597, 316], t: 2.9, chip: '건물',
      name: '1997년 사진과 비교한 동문회관', note: '1997년 학교 홈페이지 사진과 게임', bg: [393, -133] },
    { file: '720_ssnorth_photo52263.jpg', size: [1200, 399], a: [0, 0, 597, 399], b: [603, 0, 597, 399], t: 2.7, chip: '건물',
      name: '성산로 북쪽에 1997년의 집 열다섯 채', note: '1996년 사진(서울연구원 「사진으로 본 서울」)과 게임', bg: [470, -150] },
  ]);
  // 쪽지 제보를 고친 곳 (쪽지의 글은 새 소식에 적힌 그대로, 이름은 넣지 않음)
  seg.w_tree = stills([
    { file: '672_crazy_tree.jpg', size: [1200, 355], a: [0, 0, 597, 355], b: [603, 0, 597, 355], t: 3.7, chip: '쪽지 제보를 고친 곳',
      memo: '여기 쯤 미친 나무가<br>있었는데', color: '#f3c6d8', name: '한글탑 화단의 「미친나무」', note: '4월, 한 나무에 흰 · 연분홍 · 진분홍 겹꽃', bg: [-50, -96] },
  ], 0, 'spring');
  // 끝: 주소 (제목과 첫 페이지는 week_home.mjs 가 찍는 w_home)
  seg.w_end = {
    n: Math.round(3.2 * FPS),
    async init() {
      await y.townReady;
      toBird();
      hud('none');
      await ensure(-80, -300);
      this.at(0);
      settle(60);
    },
    at(t) {
      const a = -2.2 + t * 0.05;
      birdCam(-80 + Math.cos(a) * 160, -300 + Math.sin(a) * 160, ground(-80, -300) + 110, -80, -300, ground(-80, -300), 50);
    },
    step(i, t) {
      this.at(t);
      step();
      show('blur', 'blur', '', t, 0, 1e9, { slide: 0, fade: 0.01 });
      show('end', 'title end', '<b>신촌 캠퍼스 1997</b><span>1997년과 다른 곳은 그 자리에 쪽지로 알려 주세요</span><small>yonsei-1997.benelog.net</small>', t, 0.2, 1e9, { fade: 0.5 });
    },
  };

  // ---------------------------------------------------------------- 2호선 신촌역: 금강제화 앞 출입구로 내려가 표를 사고 승강장까지
  // 서연(p11)으로 다섯 컷: 거리의 출입구(「신촌역 안으로 들어가시겠습니까?」) → 계단 → 자동발매기 → 개찰구 → 승강장의 전동차.
  // 컷마다 걷는 사람을 그 자리에 놓고 고정한 카메라로 찍는다(web/src/subway.js 의 자리: 대합실 바닥 해발 14.0, 승강장 7.73)
  const SUB_HUD = '#hud > *:not(#prompt):not(#toast), #birdpins, #tourbar, #birdbar { display: none !important; }';
  seg.w_subway = {
    n: 0,
    async init() {
      await y.townReady;
      await toWalk('p11');
      hud(SUB_HUD);
      const m = y.entrances.find((q) => q.e[5] === 1), a = m.e[2];
      const du = [Math.cos(a), Math.sin(a)], sd = [-du[1], du[0]];   // du: 출입구의 열린 끝 쪽, sd: 그 왼쪽(찻길 쪽)
      await ensure(m.x, m.y);
      const at = (u, v) => [m.x + du[0] * u + sd[0] * v, m.y + du[1] * u + sd[1] * v];
      pl.setFpv(false);
      pl.teleport(...at(3.8, 0), Math.atan2(du[0], -du[1]));
      Object.assign(this, { m, at, st: { ph: 'street', t0: 0 }, T: {} });
      this.cam(0);
      settle(60);
      key('KeyW', true);
    },
    // 거리의 컷: 계단 안쪽 끝의 지붕 밑에서, 계단 너머로 걸어오는 사람을 봄(카메라 앞에 역 표지 기둥이 없는 쪽)
    cam(u) {
      const m = this.m, k = smooth(u / 2.4);
      walkCam(P(...this.at(lerp(-6.2, -5.5, k), 0.3), m.z + 1.75), P(...this.at(3.0, 0), m.z + 0.25), 48);
    },
    // 걷는 사람을 역 안의 한 자리에(해발 h, yaw: 0 북 · π/2 서 · π 남)
    put(x, yy, h, yaw) {
      pl.pos.set(x, h, -yy);
      pl.vy = 0; pl.speed = 0;
      pl.heading = yaw + Math.PI;
      pl.actor.holder.rotation.y = pl.heading;
      pl.cam.orbit = 0;
      $('#toast').hidden = true;
      y.ui.setPrompt(null);
      if (y.post.taa) y.post.taa.reset = true;
    },
    async step(i, t) {
      const st = this.st, T = this.T;
      const go = (ph) => { st.ph = ph; st.t0 = t; T[ph] = t; };
      const u = t - st.t0;
      let cover = 0;
      if (st.ph === 'street') {
        this.cam(u);
        $('#toast').hidden = true;                                   // (걷기 시작할 때의 조작 안내)
        const asked = !$('#subway-ask').hidden;
        if (asked && st.ask == null) { st.ask = t; key('KeyW', false); }
        if (st.ask == null && u > 6) st.ask = t - 1;                 // (묻지 않으면 그냥 들어감)
        if (st.ask != null) cover = smooth((t - st.ask - 1.15) / 0.25);
        if (st.ask != null && t - st.ask > 1.4) {
          // 「예」: 역 안을 받아 지을 때까지 기다림(그동안 프레임은 저장되지 않음)
          key('KeyW', false);
          if (!$('#subway-ask').hidden) $('#subway-yes').click(); else y.enterSubway(1);
          for (let k = 0; k < 300 && !(y.subway?.active && pl.enabled); k++) await sleep(100);
          await sleep(800);
          const s = (this.s = y.subway), E = s.E, f = E.f;
          s.say = (text) => y.ui.toast(text, 1e7);
          this.w = (uu, v) => [f.x + uu * f.c - v * f.s, f.y + uu * f.s + v * f.c];
          this.sh = (uu) => f.z + s.stairH(E, uu);
          pl.setFpv(false);
          pl.teleport(...this.w(E.Lh - 0.5, 0), s.yawAlong(-1));
          this.put(pl.pos.x, -pl.pos.z, pl.pos.y, pl.heading - Math.PI);
          key('KeyW', true);
          go('stairs');
          this.stairCam();
          settle(5);
          cover = 1;
        }
      } else if (st.ph === 'stairs') {
        this.stairCam();
        cover = 1 - smooth(u / 0.25);
        if (u > 2.2) {
          key('KeyW', false);
          this.put(-104.3, -968.7, 14.0, Math.PI);
          walkCam(P(-101.7, -966.6, 15.65), P(-104.6, -971.6, 15.35), 46);
          key('KeyW', true);
          go('ticket');
          settle(4);
        }
      } else if (st.ph === 'ticket') {
        if (st.stop == null && (-pl.pos.z < -970.15 || (u > 0.6 && Math.abs(pl.speed) < 0.1))) { st.stop = t; key('KeyW', false); }
        if (st.stop != null && t - st.stop > 0.55 && !st.bought) { st.bought = true; key('KeyE', true); key('KeyE', false); }
        if (st.stop != null && t - st.stop > 1.9) {
          // (서쪽 개찰구 묶음의 북쪽 줄, 가운데 틈: 대합실이 휘어 북쪽에서 동쪽으로 3.3° 돌아 있음)
          this.put(-121.29, -957.45, 14.0, -0.058);
          walkCam(P(-123.3, -961.05, 15.75), P(-120.3, -954.65, 15.0), 55);
          key('KeyW', true);
          go('gate');
          settle(4);
        }
      } else if (st.ph === 'gate') {
        if (-pl.pos.z > -953.9 || u > 3.4) {
          key('KeyW', false);
          // (북쪽 승강장: 동쪽 개찰구 묶음의 두 계단 사이. 2호선은 오른쪽으로 다녀 북쪽 선로의 전동차는 동쪽에서 옴)
          this.put(-69.89, -952.85, 7.73, -2.18);
          this.s.trains[0].t = 3.2;                                   // (홍대입구 · 합정 방면 전동차가 막 들어서는 때)
          this.pfCam(0);
          go('platform');
          settle(4);
        }
      } else if (st.ph === 'platform') {
        this.pfCam(u);
      }
      step();
      // ---- 자막
      const e = show('cover', 'cover', '', 0, 0, 1, { slide: 0, fade: 0.01 });
      e.style.opacity = cover.toFixed(3);
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('chip', 'chip', '2호선 신촌역', t, 0, 999, { slide: 0 });
      const cap = (id, ph, next, html) => show(id, 'cap', html, T[ph] != null || ph === 'street' ? t : -1, (T[ph] ?? 0) + 0.15, T[next] != null ? T[next] - 0.05 : 999, { fade: 0.25 });
      cap('c1', 'street', 'ticket', '<b>신촌역 안으로</b><span>출입구 여덟 곳에서 <i>계단을 내려가</i></span><small>대합실 · 개찰구 · 승강장까지</small>');
      cap('c2', 'ticket', 'gate', '<b>승차권을 사고</b><span>1구간 보통권 <i>450원</i></span><small>1997년 7월의 운임</small>');
      cap('c3', 'gate', 'platform', '<b>개찰구를 지나</b><span>승차권이 없으면 막대가 돌지 않습니다</span>');
      cap('c4', 'platform', 'none', '<b>승강장으로</b><span>홍대입구 · 합정 방면 전동차가 들어옵니다</span>');
      return { done: st.ph === 'platform' && u > 4.3, note: st.ph, mark: u < DT ? st.ph : undefined };
    },
    // 계단: 내려가는 사람을 뒤 위에서 따라감(앞으로 계단참과 대합실 쪽). 밑에서 올려다보면 치마 안쪽의 어두운 면이 넓게 보인다
    stairCam() {
      const p = pl.pos, f = this.s.E.f;
      const u = (p.x - f.x) * f.c + (-p.z - f.y) * f.s;
      walkCam(P(...this.w(Math.min(u + 2.3, this.s.E.Lh + 1.1), 0.5), p.y + 2.2), P(...this.w(u - 1.7, 0), p.y + 0.45), 56);
    },
    // 승강장: 서연의 어깨 너머로, 동쪽에서 들어오는 전동차(승강장이 휘어 동쪽이 북쪽으로 올라감)
    pfCam(u) {
      const k = smooth(u / 4.3);
      walkCam(P(lerp(-74.08, -74.94, k), lerp(-950.71, -950.75, k), 9.35), P(-43.0, -952.1, 8.7), 52);
    },
  };

  // ---------------------------------------------------------------- 신촌 거리의 가게 줄 위로 굴다리까지, 골목(연세로13길)의 오늘의 책 앞으로
  // 골목의 자리는 tools/yro97.py LANE13(어귀 (-107, -519.6), 한성의 오늘의 책 칸 x -137.6 ~ -142, 앞면 y -523.6),
  // 끝의 카메라는 tools/snapshots.json screenshots/onul97
  seg.w_street = {
    n: 0,
    async init(arg) {
      await y.townReady;
      if (y.chunks.allIn) await y.chunks.allIn;
      toBird();
      hud('none');
      this.fast = arg?.fast || 1;
      const A = null, hz = (x, yy, dh) => ground(x, yy) + dh;
      // (거리 가운데 위로 굴다리 앞까지 곧게 가서, 가로수 위(땅 위 9 m)로 골목 어귀 북쪽(y -518)까지 가서 서쪽으로 꺾으며 골목 가운데로 내려감)
      const wp = [
        [g(-94.5, -690, 9.6), 40, A, 48], [g(-94.2, -640, 9.4), 46, A, 48], [g(-94.2, -590, 9.2), 42, A, 48],
        [g(-94.5, -552, 9.2), 26, [-100, -519.6, hz(-100, -519.6, 3)], 50], [g(-94.6, -534, 9.6), 15, [-112, -520, hz(-112, -520, 2)], 52],
        [g(-95.2, -521.2, 9.4), 10, [-124, -520.6, hz(-124, -521, 2)], 54], [g(-101.5, -518, 7.6), 10, [-132, -522, hz(-132, -521, 2)], 55],
        [g(-110.5, -519.3, 4.8), 11, [-137, -523, hz(-137, -521, 2.3)], 57], [g(-120, -520.6, 3.1), 9.5, [-138.8, -523.4, hz(-138, -521, 2.7)], 60],
        [g(-129, -521, 2.1), 6, [-139.5, -523.6, hz(-139, -521, 2.9)], 66], [g(-135.9, -520.3, 1.6), 2.4, [-139.7, -523.6, hz(-139.6, -521, 3.0)], 70],
      ];
      Object.assign(this, tour(wp));
      this.hold = 1.0;
      this.n = Math.round((this.TA + this.hold) * FPS / this.fast);
      console.log(`fly: w_street ${this.L.toFixed(0)} m, ${this.TA.toFixed(1)} s; T ${wp.map((_, k) => this.T(k).toFixed(1)).join(' ')}`);
      this.at(0);
      settle(90);
    },
    at(t) {
      const q = this.pose(Math.min(t, this.TA));
      birdCam(q.p[0], q.p[1], q.p[2], q.look[0], q.look[1], q.look[2], q.fov);
    },
    step(i, t) {
      t *= this.fast;
      this.at(t);
      step();
      const T = this.T;
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('chip', 'chip', '신촌 거리', t, 0, 999, { slide: 0 });
      show('c1', 'cap', '<b>신촌 거리 가게 49곳을 옛 사진대로 복원</b><span>1995 ~ 96년 사진 · 2008년 로드뷰의 벽과 창, 1997년 항공사진의 지붕 높이</span>', t, 0.3, T(3.6));
      show('c2', 'cap', '<b>오늘의 책</b><span>1996년 12월에 옮겨 간 <i>굴다리 옆 골목</i>의 자리로</span><small>1997년 3월 뉴스 화면의 간판과 유리 안의 「MEMO」 판</small>', t, T(5.4), 999);
    },
  };

  // ---------------------------------------------------------------- 디카: 언더우드관 앞에서 친구 셋과 만세, 「하나 · 둘 · 셋!」
  // 성구(p04)가 정원 길(언더우드 동상 북쪽)에 서고 「친구가 찍기」로: 친구를 한 명씩 세우고, 포즈를 만세로, 찍고, 찍은 사진을 봄
  seg.w_cam = {
    n: 0,
    async init(arg) {
      await toWalk('p04');
      hud('#toast, #birdpins, #tourbar, #birdbar { display: none !important; }');
      const H = arg?.H || [56.65, 222];
      await ensure(...H);
      pl.teleport(H[0], H[1], 0);
      settle(40);
      const dc = (this.dc = y.digicam);
      dc.open();
      dc.setMode('friend', true);
      dc.yaw = arg?.yaw ?? 2.855;                                    // (카메라가 남쪽에서 북쪽을: 뒤에 언더우드관)
      dc.dist = arg?.dist ?? 5.6;
      if (arg?.f) dc.f = arg.f;
      settle(30);
      this.did = {};
    },
    step(i, t) {
      const dc = this.dc, once = (k, at, fn) => { if (t >= at && !this.did[k]) { this.did[k] = true; fn(); } };
      once('f1', 0.5, () => dc.addFriend());
      once('f2', 0.95, () => dc.addFriend());
      once('f3', 1.4, () => dc.addFriend());
      once('pose', 2.1, () => { dc.people.setPose('mix'); dc.sync(); });      // (「제각각」: 브이 · 손 흔들기 · 만세 · 팔짱)
      once('shoot', 2.9, () => dc.shoot());
      once('review', 5.0, () => dc.review(dc.photos.length - 1));
      step();
      show('chip', 'chip', '디카', t, 0, 999, { slide: 0 });
      show('c', 'cap', '<b>디카로 사진 찍기</b><span>친구를 세우고 포즈를 골라 <i>「하나 · 둘 · 셋!」</i></span>', t, 0.3, 4.8);
      show('c2', 'capside', '<b>찍은 사진은<br>내려받기</b><span>내 눈 · 셀카<br>친구가 찍기<br>줌 28 ~ 105 mm</span>', t, 5.1, 999);
      return { done: t > 7.0 };
    },
  };
})();
