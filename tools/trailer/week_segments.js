// 주간 새 소식 영상의 장면들 (1분 안쪽). intro_page.js · intro_segments.js 뒤에 넣는다:
//   node tools/trailer/intro.mjs <출력 폴더> --segments intro_segments.js,week_segments.js
//   .venv/bin/python tools/trailer/intro_video.py <출력 폴더> trailer/week.mp4 --week
// 장면 이름은 w_ 로 시작한다. 주마다 고쳐 쓰는 곳: WEEK(날짜), 장면마다의 자막, STILLS(새 소식의 전 · 후 그림).
// 게임을 직접 찍는 장면(말하는 얼굴, 챔프2 오락실 골목, 게시판에 쪽지, 연세로의 연고전 현수막)과, 새 소식의 전 · 후
// 그림(web/public/assets/news/)을 두 장의 카드로 보여 주는 장면(stills)이 섞인다. 카드 뒤에는 그곳 하늘의 게임을 흐리게 깐다.
(() => {
  const I = window.__iv, y = window.__y97, pl = y.player, cam = y.camera;
  const { seg, show, line, key, tag, hud, toWalk, toBird, birdCam, walkCam, ensure, step, settle, ground, P, G, V, sleep, smooth, lerp, clamp, FPS, DT, $ } = I;
  const tour = I.tour;
  const WEEK = '2026년 11월 23일 ~ 29일';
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
  #iv .wtitle { left: 0; right: 0; top: 27%; text-align: center; text-shadow: 0 4px 24px rgba(0,0,0,.6); }
  #iv .wtitle b { display: block; font: 400 150px/1.1 "Do Hyeon", sans-serif; }
  #iv .wtitle span { display: block; margin-top: 22px; font: 400 76px/1.2 "Do Hyeon", sans-serif; color: #ffe45c; }
  #iv .wtitle small { display: inline-block; margin-top: 34px; padding: 10px 40px 12px; border-radius: 999px; background: #ffe45c; color: #1b2236;
    font: 700 48px/1.3 "Noto Sans KR", sans-serif; text-shadow: none; }
  `;
  document.head.appendChild(css);

  // ---------------------------------------------------------------- 제목: 백양로 위 하늘에서
  seg.w_title = {
    n: Math.round(3.6 * FPS),
    season: 'september',
    async init() {
      await y.townReady;
      toBird();
      hud('none');
      await ensure(-70, -200);
      this.at(0);
      settle(90);
    },
    at(t) {
      const u = t / (this.n / FPS);
      birdCam(lerp(-150, -138, u), lerp(-520, -470, u), lerp(120, 112, u), lerp(-40, -30, u), lerp(-110, -60, u), 30, 46);
    },
    step(i, t) {
      this.at(t);
      step();
      const sh = show('shade', 'shade', '', t, 0, 99, { slide: 0, fade: 0.01 });
      sh.style.opacity = '0.45';
      show('t', 'wtitle', `<b>신촌 캠퍼스 1997</b><span>새 소식</span><small>${WEEK}</small>`, t, 0.3, 99, { fade: 0.5 });
    },
  };

  // ---------------------------------------------------------------- 인물: 다가가면 웃으며 인사하고, 말할 때 입이 움직임
  // 소개 영상의 talk 장면(독수리상 서쪽 보도의 무리)을 그대로 돌리고 자막만 바꾼다
  seg.w_people = {
    n: 0,
    season: 'september',
    async init(arg) { await seg.talk.init.call(seg.talk, arg); },
    step(i, t) {
      const r = seg.talk.step.call(seg.talk, i, t);
      for (const id of ['chip', 'c']) show(id, 'chip', '', -1, 0, 1);       // (talk 의 자막은 숨김)
      show('wchip', 'chip', '인물', t, 0, 999, { slide: 0 });
      const asked = seg.talk.st.phase === 'come' ? 1e9 : seg.talk.st.t0;
      show('cap', 'cap', '<b>사람을 더 사람답게</b><span>다가가면 <i>웃으며 인사하고</i>, 말할 때 <i>입이 움직입니다</i></span><small>얼굴의 굴곡 · 머리카락 · 코 · 턱선 · 어깨선 · 옷의 핏</small>', t, 0.3, asked - 0.1);
      return r;
    },
  };

  // ---------------------------------------------------------------- 새 소식의 전 · 후 그림을 두 장의 카드로
  // items: [{ file, a: [x, y, w, h], b: [x, y, w, h](그림 안의 두 칸), t 초, chip, name, note, bg: [x, y](뒤에 까는 하늘의 중심),
  //   memo: 쪽지 글(제보) }]. 왼쪽 칸이 먼저, 오른쪽 칸이 0.7 초 뒤에 들어옴. end: 끝에 주소 화면 (초)
  const NEWS = 'web/public/assets/news/';
  const stills = (items, end = 0) => ({
    files: Object.fromEntries(items.map((c, k) => ['i' + k, NEWS + c.file])),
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
          const e = show(`${side}${j}`, 'card', `<img src="${this.data['i' + j]}">`, ...on(a), { fade: 0.35, slide: 0 });
          e.style.left = `${r.x - 8}px`; e.style.top = `${r.y - 8}px`; e.style.width = `${r.w}px`; e.style.height = `${r.h}px`;
          const im = e.firstChild;
          im.style.width = `${c.size[0] * r.s}px`; im.style.left = `${-q[0] * r.s}px`; im.style.top = `${-q[1] * r.s}px`;
          // 오른쪽 칸은 옆에서 밀려 들어옴
          const sl = side === 'b' ? (1 - smooth((t - c.t0 - a) / 0.45)) * 60 : 0;
          e.style.transform = `translateX(${sl.toFixed(1)}px)`;
        }
        const ar = show('ar' + j, 'arrow', '', ...on(0.7), { fade: 0.3, slide: 0 });
        ar.style.left = '940px'; ar.style.top = `${(c.memo ? 548 : 470) - 34}px`;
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

  // 공중전화: 학생회관 앞 부스의 전 · 후, 아펜젤러관 남쪽 부스의 가을 사진과 게임
  seg.w_phone = stills([
    { file: '577_payphone_booth.jpg', size: [1200, 597], a: [0, 0, 597, 597], b: [603, 0, 597, 597], t: 3.1, chip: '공중전화',
      name: '하늘색 공중전화 부스', note: '학생회관 앞 · 정문 곁에 새로, 통화하는 사람은 부스 안에', bg: [-150, -60] },
    { file: '586_payphone_appenzeller.jpg', size: [1200, 457], a: [0, 0, 597, 457], b: [603, 0, 597, 457], t: 2.7, chip: '공중전화',
      name: '1990년대 가을 사진 속 부스 그대로', note: '아펜젤러관 남쪽 박공벽 곁', bg: [-20, 230] },
  ]);
  seg.w_church = stills([
    { file: '618_church_air.jpg', size: [1200, 426], a: [0, 0, 597, 426], b: [603, 0, 597, 426], t: 3.1, chip: '창천교회',
      name: '창천교회를 실제 모습으로', note: '탑 · 정면 · 현관 · 장미창', bg: [-40, -534] },
    { file: '632_church_rail_heights.jpg', size: [1024, 480], a: [0, 0, 336, 480], b: [688, 0, 336, 480], t: 2.7, chip: '창천교회',
      name: '1996년 사진과 같은 자리에서', note: '서울연구원 「사진으로 본 서울」', bg: [-40, -534] },
  ]);
  seg.w_more = stills([
    { file: '573_underwood_hall.jpg', size: [1200, 373], a: [0, 0, 597, 373], b: [603, 0, 597, 373], t: 2.4, chip: '건물 · 동상',
      name: '언더우드관을 두 층 맞배지붕으로', bg: [64, 262] },
    { file: '576_oesol_bust_shape.jpg', size: [1404, 342], a: [12, 0, 440, 342], b: [940, 0, 464, 342], t: 2.3, chip: '건물 · 동상',
      name: '외솔 흉상을 사진의 모습으로', note: '2007년 연세춘추 사진', bg: [-60, 60] },
  ]);
  // 쪽지 제보를 고친 곳 (쪽지의 글은 고증 4.10.11 · 새 소식에 적힌 그대로, 이름은 넣지 않음)
  seg.w_notes = stills([
    { file: '614_yeonhui_west_ground.jpg', size: [900, 1252], a: [0, 0, 900, 623], b: [0, 629, 900, 623], t: 3.4, chip: '쪽지 제보를 고친 곳',
      memo: '여기 지형이 부자연스러워', color: '#f3c6d8', name: '연희관 서쪽 날개 곁 땅', note: '벽 곁에만 남은 옛 높이 → 옆 찻길 높이', bg: [60, 360] },
    { file: '649_grace_annex.jpg', size: [1200, 336], a: [0, 0, 597, 336], b: [603, 0, 597, 336], t: 3.4, chip: '쪽지 제보를 고친 곳',
      memo: '이곳은 빈터가 어색한데<br>뭐가 있었을까?', color: '#bfe8d4', name: '연세로5길 모퉁이에 그레이스백화점 별관', note: '1995 · 96년 그레이스백화점 옥상 사진', bg: [-110, -770] },
    { file: '650_myeongmulgil_brothers.jpg', size: [1200, 336], a: [0, 0, 597, 336], b: [603, 0, 597, 336], t: 3.6, chip: '쪽지 제보를 고친 곳',
      memo: '수정과를 주는 고깃집<br>이름이 뭐였죠?', color: '#ffe45c', name: '명물길 어귀의 형제갈비회관', note: '재상봉 문집의 신촌 지도', bg: [-70, -740] },
  ], 3.0);

  // ---------------------------------------------------------------- 챔프2 오락실: 연세로에서 골목으로 들어가 게시판 앞까지
  // 게시판(web/src/memos.js siteBoards: 북쪽 면, 가운데 (-150.8, -564.53), 해발 20.91, 1.2 x 0.9 m)의 녹화용 쪽지. 글은 지어낸 것.
  // 가운데 줄의 가운데는 비워 둔다(w_memo 가 붙이는 자리). [가운데에서 서쪽으로 m, 종이 윗변의 해발, 글, 이름, 색]
  const BOARD = [-150.8, -564.53, 20.91];
  const NOTES = [
    [-0.46, 21.31, '상경 3반 6시 독다방 2층!', '반대표', 'yellow'], [-0.2, 21.33, '민수야 먼저 간다\n→ 신촌반점', '', 'pink'],
    [0.12, 21.30, '국문 96 종강 모임\n6:30 연희식당', '', 'mint'], [0.40, 21.31, '농구 한 판 4시\n대강당 앞 코트', '공대', 'orange'],
    [-0.42, 21.06, '영어회화 스터디\n자뎅 5시', '', 'blue'], [0.42, 21.07, '응원단 연습 끝나고\n독수리다방', '', 'mint'],
    [-0.38, 20.84, '늦어서 미안, 먼저\n들어가 있어', '', 'orange'], [0.05, 20.86, '오늘의 책 앞에서 봐', 'J', 'yellow'], [0.38, 20.85, '오락실 안에 있음', '', 'pink'],
  ];
  const boardNotes = () => {
    const now = Date.now(), stamp = (ms) => new Date(now - ms).toISOString().slice(0, 19).replace('T', ' ');
    window.__ivMemos = NOTES.map(([u, z, text, name, color], k) => ({ id: `b0a4d${k}c0ffee`, text, name, color, x: BOARD[0] - u, y: BOARD[1], z,
      yaw: 0, kind: 'wall', place: '챔프2 오락실 게시판', created_at: stamp((k + 1) * 7.1 * 3600e3) }));
    y.memos._sync(window.__ivMemos.map((r) => ({ ...r })));
    y.memos._changed();
  };
  seg.w_champ = {
    n: 0,
    async init() {
      await y.townReady;
      if (y.chunks.allIn) await y.chunks.allIn;
      toBird();
      hud('none');
      boardNotes();
      const A = null;
      const wp = [
        [[-95, -602, 32.5], 20, A, 50], [[-95, -580, 31.5], 16, [-115, -560, 24], 50],
        // (연세로 가운데 위에서 서쪽으로 꺾어 골목(yro97.CHAMP_LANE, 가운데 y -558) 가운데로 내려감)
        [[-96, -561, 30], 13, [-135, -557.5, 21], 50], [[-110, -558, 25.5], 12, [-140, -558, 21], 50], [[-132, -557.4, 22.6], 10, BOARD, 48],
        [[-145.5, -558.3, 21.6], 6.5, BOARD, 46], [[-149.9, -561.5, 21.15], 2.6, BOARD, 42], [[-150.8, -562.1, 21.05], 1.6, BOARD, 40],
      ];
      Object.assign(this, tour(wp));
      this.n = Math.round(this.TA * FPS);
      console.log(`fly: w_champ ${this.L.toFixed(0)} m, ${this.TA.toFixed(1)} s; T ${wp.map((_, k) => this.T(k).toFixed(1)).join(' ')}`);
      this.at(0);
      settle(90);
    },
    at(t) {
      const q = this.pose(Math.min(t, this.TA));
      birdCam(q.p[0], q.p[1], q.p[2], q.look[0], q.look[1], q.look[2], q.fov);
    },
    step(i, t) {
      this.at(t);
      step();
      const T = this.T;
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('chip', 'chip', '챔프2 오락실', t, 0, 999, { slide: 0 });
      show('c', 'cap', '<b>챔프2 오락실까지 걸어서</b><span>연세로에서 연세로11길 골목으로, 오락실 문 앞까지</span>', t, 0.3, T(5.4));
      tag('champ', P(-150.8, -566.5, 26.5), '챔프2 오락실', t, T(2.4), T(4.8));
    },
  };

  // ---------------------------------------------------------------- 게시판에 쪽지를 붙임
  // 게시판 앞 1.4 m 에 선 주인공의 오른쪽 어깨 뒤에서: 쪽지를 쓰고 붙이면 판에 꽂히고, 그 쪽지로 다가감
  const MEMO = { text: '재상봉 날 여기서 만나자!', name: '97 동기' };
  seg.w_memo = {
    n: 0,
    async init() {
      await toWalk('p09');
      hud('cards');
      boardNotes();
      const sx = BOARD[0] + 0.1, sy = BOARD[1] + 1.4;
      pl.teleport(sx, sy, null);
      pl.heading = 0;                                                // 남쪽(게시판)을 봄
      pl.actor.holder.rotation.y = 0;
      await ensure(sx, sy);
      this.g = ground(sx, sy);
      this.eye = P(sx + 0.75, sy + 1.55, this.g + 1.72);
      this.look = P(BOARD[0] - 0.05, BOARD[1], BOARD[2] + 0.02);
      walkCam(this.eye.clone(), this.look.clone(), 46);
      settle(60);
      this.M = y.memos;
      this.st = { phase: 'stand', t0: 0, typed: 0 };
    },
    step(i, t) {
      const M = this.M, st = this.st;
      const go = (ph) => { st.phase = ph; st.t0 = t; };
      const u = t - st.t0;
      const w = $('#memo-write'), ta = w.querySelector('textarea');
      let note = null;
      if (st.phase === 'stand' && u > 0.7) { M.openWrite(); go('write'); }
      else if (st.phase === 'write') {
        const n = clamp(Math.floor((u - 0.4) / 0.08), 0, MEMO.text.length);
        if (n !== st.typed) { st.typed = n; ta.value = MEMO.text.slice(0, n); ta.dispatchEvent(new Event('input', { bubbles: true })); }
        const done = 0.4 + MEMO.text.length * 0.08;
        if (u > done + 0.2) w.querySelector('.memo-name').value = MEMO.name;
        if (u > done + 0.6) { w.querySelector('.ok').click(); go('posted'); }
      } else if (st.phase === 'posted') {
        note = M.list.find((q) => q.text === MEMO.text);
        if (note) {
          // 붙은 쪽지로 다가감
          // (옆으로는 늦게 좁혀 주인공의 머리 곁을 비켜 감)
          const k = smooth((u - 0.3) / 1.5), e = this.eye;
          const to = new V(note.x + 0.1, note.z - 0.02, -(note.y + 0.55));
          walkCam(new V(lerp(e.x, to.x, k ** 3), lerp(e.y, to.y, k), lerp(e.z, to.z, k)), this.look.clone().lerp(new V(note.x, note.z - 0.08, -note.y), k), lerp(46, 40, k));
        }
        if (u > 2.6) go('end');
      }
      step();
      show('chip', 'chip', '챔프2 오락실', t, 0, 999, { slide: 0 });
      line('l1', '게시판을 보고 쪽지를 붙이면 <i>판에 꽂힙니다</i>', t, 0.3, st.phase === 'posted' || st.phase === 'end' ? st.t0 + 0.3 : 999);
      line('l2', '그때처럼 <i>약속을 메모지로</i>', st.phase === 'posted' || st.phase === 'end' ? t : -1, (st.phase === 'end' ? 0 : st.t0) + 0.6, 999);
      return { done: st.phase === 'end' && u > 0.4, note: st.phase };
    },
  };

  // ---------------------------------------------------------------- 9월 · 연고전: 연세로의 응원 현수막 위로
  seg.w_yongo = {
    n: 0,
    season: 'september',
    async init() {
      await y.townReady;
      if (y.chunks.allIn) await y.chunks.allIn;
      toBird();
      hud('none');
      const A = null;
      const wp = [
        [g(-95.3, -788, 3.8), 9, [-94, -700, 22], 26], [g(-95.1, -774, 6.8), 16, [-94, -690, 18], 36], [g(-95, -756, 9.4), 24, A, 44],
        [g(-94.5, -726, 9.6), 32, A, 46], [g(-94.2, -686, 9.4), 36, A, 48], [g(-94, -630, 9.3), 34, A, 48],
      ];
      Object.assign(this, tour(wp));
      this.n = Math.round(this.TA * FPS);
      console.log(`fly: w_yongo ${this.L.toFixed(0)} m, ${this.TA.toFixed(1)} s; T ${wp.map((_, k) => this.T(k).toFixed(1)).join(' ')}`);
      this.at(0);
      settle(90);
    },
    at(t) {
      const q = this.pose(Math.min(t, this.TA));
      birdCam(q.p[0], q.p[1], q.p[2], q.look[0], q.look[1], q.look[2], q.fov);
    },
    step(i, t) {
      this.at(t);
      step();
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('chip', 'chip', '새 계절', t, 0, 999, { slide: 0 });
      show('c', 'cap', '<b>9월 · 연고전</b><span>연세로 · 백양로의 응원 현수막, 정문의 대자보, 푸른 은행나무</span>', t, 0.3, this.TA - 0.2);
    },
  };
})();
