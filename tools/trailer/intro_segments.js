// 소개 영상의 장면들 (tools/trailer/intro_page.js 뒤에 넣는다). 장면 이름 = 출력 폴더 이름.
// 순서와 자르는 곳은 intro_video.py 가 정한다. 여기서는 장면마다 카메라 · 자막 · 게임 조작만.
(() => {
  const I = window.__iv, y = window.__y97, pl = y.player, cam = y.camera;
  const { seg, show, line, key, tag, hud, toWalk, toBird, birdCam, walkCam, season, ensure, spline, step, settle, ground, P, G, V, sleep, smooth, lerp, clamp, FPS, DT, $ } = I;
  const mix = (a, b, u) => a.map((v, k) => lerp(v, b[k], u));

  // ---------------------------------------------------------------- 신촌 로터리에서 상대신관까지 한 번에 (날아가기 → 걷기)
  // 그랜드백화점을 보며 시작해 금강제화 · 홍익문고 사이로 연세로에 들어서고, 연세로11길의 챔프2 오락실 메모지 게시판 앞까지
  // 내려갔다가, 골목 위로 올라 창천교회를 보고 철길 위의 하늘에서 경의선 철길과 신촌역의 자리를 짚는다. 굴다리 · 정문을 지나
  // 백양로로 들어와 활천대 · 독수리상(한 바퀴) · 연세한글탑 · 과학관의 천문대를 거쳐, 언더우드관 정원의 언더우드 동상
  // 둘레를 반 바퀴 돌고 언더우드관 · 연희관을 지나 상대신관 앞에 내려앉으면 성구(상경대학)의 걷는 화면이 된다. 카메라는
  // 내려온 끝에서 게임의 카메라(player.js behindCamera)와 같은 자리 · 시야각이라, 놓아주면 그대로 이어진다.
  // 길은 점들을 지나는 구심 Catmull-Rom 곡선 하나. 점마다 [자리(해발), 빠르기 m/s, 볼 곳(없으면 길의 앞쪽), 시야각]이고
  // 점 사이에서는 부드럽게 섞는다. 자막 · 이름표의 때는 점 번호로 적는다(T(i): i 번째 점을 지나는 때).
  // fly 는 구간마다 이름을 두어(K.board 등) 점을 더하거나 빼도 다른 구간의 때가 밀리지 않는다.
  // 점들을 지나는 길 하나: wp = [[자리 [x, y, 해발], 빠르기 m/s, 볼 곳 [x, y, 해발] | null(길의 앞쪽 땅) | { lv, la }(la m 앞을
  // 길의 높이 + lv 로), 시야각], ...]. 구심 Catmull-Rom 곡선을 빠르기에 따라 지나고, 볼 곳 · 시야각은 점 사이에서 부드럽게
  // 섞는다. 돌려주는 것: L 길이, TA 걸리는 시간, pose(t) → { p, look, fov }, T(i) i 번째 점(소수도 됨)을 지나는 때
  const tour = (wp) => {
    const o = {};
    const N = wp.length - 1, P = wp.map((w) => w[0]);
    // 구심 Catmull-Rom: 점 사이 거리가 크게 달라도(게시판 앞 2 m, 철길 70 m) 곡선이 넘치지 않음
    const sub = (a, b) => a.map((v, k) => v - b[k]), dist = (a, b) => Math.hypot(...sub(a, b));
    const cr = (i, f) => {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(N, i + 2)];
      const t1 = Math.max(1e-3, Math.sqrt(dist(p0, p1))), t2 = t1 + Math.max(1e-3, Math.sqrt(dist(p1, p2))), t3 = t2 + Math.max(1e-3, Math.sqrt(dist(p2, p3)));
      const t = lerp(t1, t2, f), L2 = (a, b, ta, tb) => a.map((v, k) => (v * (tb - t) + b[k] * (t - ta)) / (tb - ta));
      const a1 = L2(p0, p1, 0, t1), a2 = L2(p1, p2, t1, t2), a3 = L2(p2, p3, t2, t3), b1 = L2(a1, a2, 0, t2), b2 = L2(a2, a3, t1, t3);
      return L2(b1, b2, t1, t2);
    };
    const M = 80, P3 = [], S = [0];
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) P3.push(cr(i, j / M));
    P3.push(P[N]);
    for (let k = 1; k < P3.length; k++) S.push(S[k - 1] + dist(P3[k], P3[k - 1]));
    o.L = S[S.length - 1];
    const W = wp.map((_, i) => S[i * M]);                          // 점마다의 길이
    const find = (d) => { let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= d) a = m; else b = m; } return a; };
    const END = P3.length - 1, tail = sub(P3[END], P3[END - 8]).map((v) => v / Math.max(1e-6, dist(P3[END], P3[END - 8])));
    // (길의 끝을 지난 길이는 마지막 방향으로 곧게: 끝에서도 앞을 보게)
    o.along = (d) => { if (d > o.L) return P3[END].map((v, k) => v + tail[k] * (d - o.L)); d = clamp(d, 0, o.L); const a = find(d), f = (d - S[a]) / Math.max(1e-6, S[a + 1] - S[a]); return mix(P3[a], P3[Math.min(P3.length - 1, a + 1)], f); };
    const segAt = (d) => { let i = Math.min(N - 1, Math.floor(find(d) / M)); return [i, clamp((d - W[i]) / Math.max(1e-6, W[i + 1] - W[i]), 0, 1)]; };
    // 빠르기를 따라 프레임마다의 길이
    const D = [0];
    while (D[D.length - 1] < o.L - 0.02 && D.length < 30000) { const d = D[D.length - 1], [i, f] = segAt(d); D.push(d + Math.max(0.3, lerp(wp[i][1], wp[i + 1][1], smooth(f))) * DT); }
    o.NA = D.length;
    o.TA = o.NA / FPS;                                       // 날아가는 시간
    o.dist = (t) => { const f = clamp(t * FPS, 0, o.NA - 1), k = Math.min(o.NA - 2, Math.floor(f)); return Math.min(o.L, lerp(D[k], D[k + 1], f - k)); };
    // i 번째 점(소수도 됨)을 지나는 때 (s)
    o.T = (i) => { const k = Math.min(N - 1, Math.floor(i)), d = lerp(W[k], W[k + 1], i - k); let a = 0, b = D.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (D[m] <= d) a = m; else b = m; } return a / FPS; };
    const target = (w, d) => {
      const q = w[2];
      if (Array.isArray(q)) return q;
      const a = o.along(d + (q?.la ?? 80));
      return q ? [a[0], a[1], a[2] + q.lv] : [a[0], a[1], ground(a[0], a[1]) + 2];
    };
    o.pose = (t) => {
      const d = o.dist(t), [i, f] = segAt(d), u = smooth(f);
      return { p: o.along(d), look: mix(target(wp[i], d), target(wp[i + 1], d), u), fov: lerp(wp[i][3], wp[i + 1][3], u) };
    };
    return o;
  };
  I.tour = tour;                                                     // (주간 영상 week_segments.js 도 씀)
  const EAGLE = [-67.95, -161.78];
  const ROAD = [0.242, 0.970];                                       // 백양로의 방향(북쪽으로)
  const FLY = { C: 3.6, D: 4.4 };                                    // 내려오기 · 걷기 (s)
  // 챔프2 오락실의 게시판(web/src/memos.js siteBoards: 북쪽 면, 가운데 (-150.8, -564.53), 해발 20.91, 1.2 x 0.9 m)에 붙일
  // 녹화용 쪽지. 글은 지어낸 것(실제 쪽지를 넣지 않는다). [가운데에서 서쪽으로 m, 종이 윗변의 해발, 글, 이름, 색]
  const BOARD = [-150.8, -564.53, 20.91];
  const BOARD_NOTES = [
    [-0.46, 21.31, '상경 3반 6시 독다방 2층!', '반대표', 'yellow'], [-0.26, 21.33, '민수야 먼저 간다\n→ 신촌반점', '', 'pink'],
    [-0.05, 21.30, '국문 96 종강 모임\n6:30 연희식당', '', 'mint'], [0.17, 21.32, '지혜야 30분 기다렸다..\n삐삐 쳐!', '', 'blue'],
    [0.40, 21.31, '농구 한 판 4시\n대강당 앞 코트', '공대', 'orange'], [-0.37, 21.09, '영어회화 스터디\n자뎅 5시', '', 'blue'],
    [-0.15, 21.11, '오늘의 책 앞에서 봐', 'J', 'yellow'], [0.08, 21.10, '응원단 연습 끝나고\n독수리다방', '', 'mint'],
    [0.31, 21.08, '연고전 같이 갈 사람!', '사회 2반', 'pink'], [-0.44, 20.87, '늦어서 미안, 먼저\n들어가 있어', '', 'orange'],
    [-0.02, 20.89, '97 신입생 환영회\n7시 상아탑분식', '', 'yellow'], [0.36, 20.86, '오락실 안에 있음', '', 'mint'],
  ];
  seg.fly = {
    n: 0,
    async init(arg) {
      await y.townReady;
      if (y.chunks.allIn) await y.chunks.allIn;
      toBird();
      hud('none');
      this.fast = arg?.fast || 1;                                    // (구도 확인용: N 배 빠르게, 프레임을 건너뜀)
      // 게시판의 쪽지
      const now = Date.now(), stamp = (ms) => new Date(now - ms).toISOString().slice(0, 19).replace('T', ' ');
      window.__ivMemos = BOARD_NOTES.map(([u, z, text, name, color], k) => ({ id: `b0a4d${k}c0ffee`, text, name, color, x: BOARD[0] - u, y: BOARD[1], z,
        yaw: 0, kind: 'wall', place: '챔프2 오락실 게시판', created_at: stamp((k + 1) * 7.1 * 3600e3) }));
      y.memos._sync(window.__ivMemos.map((r) => ({ ...r })));
      y.memos._changed();
      const E = EAGLE, gE = ground(...E);
      this.eye = [E[0], E[1], gE + 10.4];                            // 독수리의 몸(단 0.4 + 탑신 8.5 m 위)
      const R = 14, eh = gE + 10;
      const g = (x, yy, dh) => [x, yy, ground(x, yy) + dh];
      const GRAND = [-168, -992, 44], KUM = [-126, -902, 28], HONG = [-81.6, -903, 31], STN = [419, -496, 37.5], CHURCH = [-40, -534, 48], RAIL = [150, -474, 36], UNDER = [-96, -481, 29],
        GATE = [-105, -396, 27], FOUNT = [-79.45, -205.03, 30.6], HAN = [-63.5, -111, 36.2], DOME = [-224.7, 19.2, 79], UW = [64, 262, 56],
        YH = [92, 362, 66], SANG = [120, 472, 78];
      Object.assign(this, { GRAND, KUM, HONG, STN, CHURCH, GATE, FOUNT, HAN, DOME, UW, YH, SANG });
      const A = null;                                                // 길의 앞쪽을 봄
      // 언더우드 동상(campus.json statues.underwood_statue: 남쪽을 봄): 앞쪽 f, 서쪽 w 의 틀에서 둘레를 돎
      const ST = [49.8, 198.2], gS = ground(...ST), STAT = [ST[0], ST[1], gS + 4.0];      // (동상의 가슴 높이)
      const ring = (deg, r, dh) => { const a = deg * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a); return [ST[0] + r * (-0.242 * c - 0.970 * sn), ST[1] + r * (-0.970 * c + 0.242 * sn), gS + dh]; };
      Object.assign(this, { STAT });
      // 구간마다 이름을 붙임: K.<이름> = 그 구간의 첫 점의 번호(자막 · 이름표 · 자르는 곳의 때를 T(K.board + 2) 처럼 적음)
      const wp = [], K = (this.K = {});
      const add = (name, ...pts) => { K[name] = wp.length; wp.push(...pts); };
      // 신촌 로터리: 그랜드백화점, 금강제화 · 홍익문고 사이로
      add('start', [[-52, -1068, 60], 6, GRAND, 50], [[-66, -1022, 54], 16, GRAND, 50], [[-88, -968, 47], 24, KUM, 50], [[-97, -925, 44], 24, HONG, 50]);
      add('yro', [[-97, -880, 42], 30, A, 50], [[-96, -800, 36], 38, A, 50], [[-95, -700, 31], 38, A, 50], [[-96, -625, 29], 28, A, 50]);
      // 연세로11길로 내려가 챔프2 오락실의 게시판 앞까지
      // (오락실 앞 길 가운데에 1997년 7월의 흰 차가 서 있어(cars97.LANE_CARS) 그 동쪽 끝과 모퉁이 전봇대 사이로 듦)
      add('lane', [[-97, -566, 27.5], 16, [-125, -557.5, 21], 50], [[-113, -557.6, 24.8], 11, [-140, -558, 21], 50], [[-132, -557.4, 22.6], 10, BOARD, 48]);
      add('board', [[-145.5, -558.3, 21.6], 3.4, BOARD, 46], [[-148.9, -561.5, 21.2], 1.1, BOARD, 42], [[-150.9, -562.2, 21.0], 0.5, BOARD, 40],
        [[-152.0, -560.8, 22.4], 1.3, BOARD, 42]);
      // 골목 위로 올라 창천교회를 보고, 철길 위의 하늘에서 경의선 철길과 그 동쪽 끝의 신촌역을 짚음
      add('rise', [[-150.5, -558.2, 25.5], 6, [-126, -548, 26], 48], [[-146, -556.5, 34], 11, [-80, -540, 40], 50], [[-136, -548, 50], 13, CHURCH, 50]);
      add('rail', [[-122, -536, 62], 12, [-10, -500, 40], 48], [[-108, -530, 69], 9, RAIL, 42], [[-99, -527, 70], 6, STN, 36], [[-95, -522, 66], 8, STN, 38]);
      // 굴다리(연세로가 철길 밑을 지나는 곳)를 내려다보며 넘어 정문으로
      add('under', [[-94, -512, 54], 12, UNDER, 46], [[-95, -492, 42], 18, GATE, 50], [g(-98, -440, 14), 24, A, 50]);
      add('gate', [g(-102, -398, 11), 26, A, 50], [g(-96, -340, 12), 34, A, 50]);
      // 백양로: 활천대, 독수리상을 한 바퀴(동쪽에서 들어가 시계 반대로)
      add('road', [g(-84, -275, 13), 28, FOUNT, 48], [g(-68, -228, 11), 18, FOUNT, 46], [g(-58, -198, 10), 13, FOUNT, 46], [[-54.5, -178, eh], 10, this.eye, 46]);
      add('eagle', ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => { const a = k * Math.PI / 4; return [[E[0] + Math.cos(a) * R, E[1] + Math.sin(a) * R, eh + 0.6 * Math.sin(a / 2)], 10, this.eye, 46]; }));
      // 연세한글탑, 중앙도서관 위로 올라 과학관의 천문대
      add('han', [g(-54.5, -142, 9.5), 12, HAN, 46], [g(-52, -122, 9.5), 9.5, HAN, 46], [g(-55, -103, 9.5), 9.5, HAN, 46], [[-70, -100, 50], 16, HAN, 48]);
      add('dome', [[-115, -88, 68], 30, DOME, 48], [[-155, -45, 86], 36, DOME, 46], [[-178, -12, 92], 22, DOME, 44], [[-186, 20, 92], 14, DOME, 44],
        [[-192, 52, 92], 14, DOME, 44], [[-170, 92, 94], 24, [-120, 120, 70], 48]);
      // 언더우드관의 정원으로 내려가 언더우드 동상의 둘레를 반 바퀴(서쪽 → 앞 → 동쪽), 정원 길을 따라 언더우드관으로
      add('garden', [[-120, 130, 86], 48, A, 50], [[-40, 165, 72], 46, STAT, 50], [[12, 180, 58], 26, STAT, 48]);
      add('statue', [ring(80, 13, 6.5), 10, STAT, 44], [ring(46, 7.5, 5.0), 4.5, STAT, 38], [ring(12, 5.6, 4.5), 1.8, STAT, 34], [ring(-22, 5.6, 4.5), 1.8, STAT, 34],
        [ring(-62, 8, 5.2), 4, STAT, 40]);
      add('uw', [[61, 208, gS + 9], 9, UW, 48], [[58, 228, gS + 13], 13, UW, 50]);
      add('yh', [[60, 246, 68], 14, YH, 50], [[74, 268, 84], 18, YH, 50], [[80, 305, 84], 22, YH, 50], [[86, 338, 88], 18, YH, 50]);
      add('sang', [[92, 372, 99], 18, SANG, 50], [[104, 408, 94], 16, SANG, 48], [[110, 428, 84], 7, SANG, 46]);
      this.names = Object.entries(K).sort((p, q) => p[1] - q[1]);
      Object.assign(this, tour(wp));
      this.n = Math.round((this.TA + FLY.C + FLY.D) * FPS / this.fast);
      console.log(`fly: ${wp.length} points, ${this.L.toFixed(0)} m, ${this.TA.toFixed(1)} s in the air; ${this.names.map(([k, v]) => `${k} ${this.T(v).toFixed(1)}`).join(' ')}`);
      this.at(0);
      settle(60);
      return this.n;
    },
    // 게임의 카메라가 성구 뒤에 놓는 자리(player.js behindCamera: dist 5.4, 올려 본 각 0.36)
    behind() {
      const p = pl.pos, h = pl.heading, el = 0.36, dist = pl.cam.dist;
      const back = dist * Math.cos(el), high = 1.25 + dist * Math.sin(el);
      return { pos: new V(p.x - Math.sin(h) * back, p.y + high, p.z - Math.cos(h) * back), look: new V(p.x + Math.sin(h) * 1.2, p.y + 1.45, p.z + Math.cos(h) * 1.2) };
    },
    at(t) {
      const q = this.pose(Math.min(t, this.TA));
      birdCam(q.p[0], q.p[1], q.p[2], q.look[0], q.look[1], q.look[2], q.fov);
      return q;
    },
    async step(i, t) {
      t *= this.fast;
      const TA = this.TA, T = this.T;
      if (t < TA) { this.at(t); step(); }
      else {
        if (!this.walking) {
          // 걷기 화면으로: 성구를 상대신관 현관에서 22 m 물러난 자리에 세움(카메라는 날던 자리 그대로 이어 받음)
          this.walking = true;
          const q = this.pose(TA);
          this.from = { pos: P(...q.p), look: P(...q.look), fov: q.fov };
          await toWalk('p04', '상대신관');
          hud('none');
          const h0 = pl.heading, fx = Math.sin(h0), fz = Math.cos(h0);     // 건물 쪽
          pl.teleport(pl.pos.x - fx * 22, -(pl.pos.z - fz * 22), null);
          pl.heading = h0;
          pl.actor.holder.rotation.y = pl.heading;
          await ensure(pl.x, pl.y);
          walkCam(this.from.pos.clone(), this.from.look.clone(), this.from.fov);
          settle(20);
          this.to = this.behind();
        }
        const u = (t - TA) / FLY.C;
        if (u < 1) {
          const k = smooth(u);
          walkCam(this.from.pos.clone().lerp(this.to.pos, k), this.from.look.clone().lerp(this.to.look, k), lerp(this.from.fov, 66, k));
        } else if (pl.camOverride) {
          pl.camOverride = null;                                     // 게임의 카메라로(같은 자리에서 이어짐)
          I.fov(66);
        }
        if (u > 1.08 && !this.go) { this.go = true; key('KeyW', true); }
        step();
      }
      const K = this.K;
      show('scrim', 'scrim', '', t, 0, 9999, { slide: 0 });
      show('title', 'cap', '<b>신촌 캠퍼스 1997</b><span>1997년의 연세대학교 신촌 캠퍼스를 걷는 웹 3D 게임</span>', t, 0.5, T(K.start + 3.6));
      const tg = (id, p, text, a, b) => tag(id, P(...p), text, t < TA ? t : -1, T(a), T(b));
      tg('grand', [-168, -992, 60], '그랜드백화점', K.start, K.start + 2.2);
      tg('grace', [-186, -885, 79], '그레이스백화점', K.start + 0.6, K.start + 3.2);
      tg('kum', [-126, -903, 36], '금강제화', K.start + 1.6, K.yro + 0.1);
      tg('hongik', [-83.1, -909.3, 41], '홍익문고', K.start + 2.4, K.yro + 0.3);
      line('yro', '신촌 로터리에서 <i>연세로</i>를 따라', t, T(K.yro + 0.2), T(K.lane + 0.6));
      show('champ', 'cap', '<b>챔프2 오락실의 게시판</b><span>약속 장소를 메모지로 붙여 두던 곳,<br>게임에서는 쪽지를 붙입니다</span>', t, T(K.lane + 1.6), T(K.rise + 0.2));
      tg('church', [-47.0, -535.2, 71], '창천교회', K.rise + 1.2, K.rail + 1.3);
      show('rail', 'cap', '<b>경의선 철길과 신촌역</b><span>연세로를 가로지르는 철길, 그 동쪽 끝의 신촌역</span>', t, T(K.rail + 0.5), T(K.under - 0.3));
      tg('railway', [70, -477.5, 40], '경의선 철길', K.rail + 0.9, K.under - 0.2);
      tg('stn', [421, -497, 46], '신촌역', K.rail + 1.3, K.under - 0.2);
      tg('under', [-96, -484, 37], '굴다리', K.under - 0.4, K.under + 1.1);
      tg('gate', [-105.05, -395.96, 34], '정문', K.under + 1.3, K.gate + 0.4);
      line('road', '굴다리와 <i>정문</i>을 지나 <i>백양로</i>로', t, T(K.under + 1.2), T(K.road + 0.4));
      tg('fount', [-79.45, -205.03, 33.2], '활천대', K.road + 0.2, K.eagle + 0.4);
      show('eagle', 'cap', '<b>독수리상</b><span>높은 기둥 위에서 정문 쪽 백양로를 내려다보는</span>', t, T(K.eagle + 0.2), T(K.eagle + 8.2));
      tg('fount2', [-79.45, -205.03, 33.2], '활천대', K.eagle + 1.6, K.eagle + 4.6);
      tg('han', [-63.5, -111, 40.6], '연세한글탑', K.han - 0.4, K.han + 3.4);
      tg('dome', [-224.7, 19.2, 85], '과학관의 천문대', K.dome + 0.2, K.dome + 5.2);
      show('ust', 'cap', '<b>언더우드 동상</b><span>언더우드관 앞 정원에서 두 팔 벌려 맞이하는</span>', t, T(K.statue - 0.6), T(K.statue + 4.4));
      tg('uw', [66, 266, 73], '언더우드관', K.uw + 0.4, K.yh + 0.6);
      tg('yh', [92, 369, 84], '연희관', K.yh + 1.6, K.sang + 0.4);
      tg('sang', [122, 476, 96], '상대신관', K.sang + 0.6, K.sang + 2);
      const t3 = TA + FLY.C;
      show('hero', 'cap', '<b>성구 <i style="font-size:.62em">상경대학</i></b><span>주인공이 되어 1997년의 캠퍼스를 걷습니다</span>', t, t3 - 0.6, t3 + FLY.D);
      if (i === this.n - 1) key('KeyW', false);
      // 구간에 들어서는 때를 남김(intro_video.py 의 짧은 판이 그 때로 자름), 내려앉기 시작하는 때는 land
      const was = this.sec;
      this.sec = t >= TA ? 'land' : this.names.filter(([, v]) => t >= T(v)).pop()?.[0];
      return { mark: this.sec !== was ? this.sec : undefined };
    },
  };

  // ---------------------------------------------------------------- 구도 보기 (영상에는 넣지 않음, --seg look)
  //   --arg '{"cams":[{"x":-70,"y":-262,"h":4,"tx":-50,"ty":-180,"th":6,"fov":46,"g":1,"season":"autumn"}]}'
  // 카메라마다 한 장. g: 높이를 그 자리의 땅 위로 침. walk: 걷는 화면의 카메라로(사람 · 말풍선이 보임)
  seg.look = {
    n: 1,
    extra: true,
    async init(arg) {
      await y.townReady;
      this.cams = arg?.cams || [];
      this.n = this.cams.length;
      hud('none');
    },
    async step(i) {
      const c = this.cams[i];
      await season(c.season ?? 'summer');
      const h = c.g ? ground(c.x, c.y) + c.h : c.h, th = c.g ? ground(c.tx, c.ty) + c.th : c.th;
      if (c.walk) {
        await toWalk();
        hud('none');
        pl.teleport(c.px ?? c.x, c.py ?? c.y, null);
        pl.actor.holder.visible = !!c.hero;
        await ensure(c.x, c.y);
        walkCam(P(c.x, c.y, h), P(c.tx, c.ty, th), c.fov ?? 46);
      } else {
        toBird();
        await ensure(c.tx, c.ty);
        await ensure(c.x, c.y);
        birdCam(c.x, c.y, h, c.tx, c.ty, th, c.fov ?? 46);
      }
      settle(c.settle ?? 60);
      await sleep(c.wait ?? 0);
      step();
    },
  };

  // ---------------------------------------------------------------- 썸네일: 5월의 언더우드관 (영상에는 넣지 않음, --seg thumb)
  // tools/snapshots.json anthology/underwood(언더우드 동상 뒤에서 정원 축을 따라)를 조금 높고 넓게
  seg.thumb = {
    n: 1,
    extra: true,
    season: 'summer',                                                // 5월 · 신록
    async init() {
      toBird();
      hud('none');
      const g = ground(48.4, 192.7), q = { x: 47.6, y: 186.5, h: g + 11, tx: 60.25, ty: 239.9, th: ground(60.25, 239.9) + 3, fov: 56 };
      await ensure(q.tx, q.ty);
      await ensure(q.x, q.y);
      birdCam(q.x, q.y, q.h, q.tx, q.ty, q.th, q.fov);
      settle(90);
    },
    step(i, t) {
      step();
      show('scrim', 'scrim', '', 1, 0, 9, { slide: 0, fade: 0.01 });
      show('title', 'cap', '<b>신촌 캠퍼스 1997</b><span>1997년의 연세대학교를 다시 걷는 웹 3D 게임</span>', 1, 0, 9, { slide: 0, fade: 0.01 });
    },
  };

  // ---------------------------------------------------------------- 정문 동쪽 담의 대자보
  // 담은 정문의 틀(u: 정문 줄을 따라 동쪽, v: 북쪽)에서 u 12.2 ~ 20.1, v -0.4 ~ -3.3 (web/src/posters.js WALL)
  const GATE = { pos: [-105.05, -395.96], rot: -0.24434609527920614 };
  const gate = (u, v) => [GATE.pos[0] + u * Math.cos(GATE.rot) - v * Math.sin(GATE.rot), GATE.pos[1] + u * Math.sin(GATE.rot) + v * Math.cos(GATE.rot)];
  seg.posters = {
    n: 6 * FPS,
    async init() {
      await toWalk();
      hud('none');
      await ensure(...GATE.pos);
      pl.teleport(...gate(4, -16), null);
      pl.actor.holder.visible = false;
      this.at(0);
      settle(60);
    },
    at(t) {
      const u = smooth(t / (this.n / FPS));
      const a = gate(lerp(13.5, 17.2, u), lerp(-10.5, -8.2, u)), b = gate(lerp(15.2, 18.6, u), -3.3);
      walkCam(G(a[0], a[1], 1.55), G(b[0], b[1], 1.5), 44);
    },
    step(i, t) {
      this.at(t);
      step();
      show('scrim', 'scrim', '', t, 0, 99, { slide: 0 });
      show('c', 'cap', '<b>정문 담의 대자보</b><span>1997년 그 계절의 이야기를 붓글씨로</span>', t, 0.4, 5.7);
    },
  };

  // ---------------------------------------------------------------- 4월: 벚꽃잎이 흩날림
  // 한 번에 이어지는 카메라: 벚꽃잎 카펫이 가장 짙은 벚나무 줄(스팀슨관 서쪽 길가) 아래의 보도를 넓게 보다가, 낮게 내려가며
  // 망원으로 당겨 봄(꽃잎이 3 cm 라 넓은 화면에서는 거의 보이지 않는다)
  seg.spring = {
    n: 7.6 * FPS,
    season: 'spring',
    tele: 21,
    async init(arg) {
      if (arg?.tele) this.tele = arg.tele;
      await toWalk();
      hud('none');
      await ensure(-14, 150);
      pl.teleport(-14, 150, null);
      pl.actor.holder.visible = false;
      this.at(0);
      settle(90);
    },
    at(t) {
      const T = this.n / FPS, z = smooth(t / (T * 0.62)), w = 0.8 * z + 0.2 * (t / T);       // 당기기, 자리(당긴 뒤에도 천천히 나아감)
      walkCam(G(lerp(-15, -10.6, w), lerp(150.4, 148.9, w), lerp(1.35, 0.85, z)), G(lerp(10, 9, z), lerp(142, 137.6, z), lerp(2.0, 1.25, z)),
        42 * Math.pow(this.tele / 42, z));
    },
    step(i, t) {
      this.at(t);
      step();
      show('scrim', 'scrim', '', t, 0, 99, { slide: 0 });
      show('c', 'cap', '<b>4월, 벚꽃</b><span>꽃잎이 바람에 흩날리는 봄의 캠퍼스</span>', t, 0.4, 7.3);
    },
  };

  // ---------------------------------------------------------------- 네 계절: 백양로 북쪽 끝의 한 자리에서 4월 → 5월 → 9월 → 10월
  // 벚나무 줄과 은행나무, 길 끝의 언더우드관이 함께 보이는 자리(백양로 삼거리 남쪽 50 m, 길 위 5 m). 계절이 바뀌는 때마다
  // mark(s1 · s2 · s3)를 남기고, 카메라는 그때 S4_XF 프레임만큼 되돌아가 다시 지난다: intro_video.py 가 그 프레임들을
  // 겹쳐 번지게 이으면(CLIPS 의 넷째 값 = S4_XF) 같은 화면에서 계절만 바뀐다
  const SEASON4 = [['spring', '4월 · 벚꽃'], ['summer', '5월 · 신록'], ['september', '9월 · 연고전'], ['autumn', '10월 · 단풍']];
  const S4_T = 4.2, S4_XF = 30;
  seg.seasons = {
    n: Math.round(SEASON4.length * S4_T * FPS),
    season: 'spring',
    async init() {
      toBird();
      hud('none');
      await ensure(30, 200);
      await ensure(22, 90);
      this.k = 0;
      this.g0 = ground(22, 90);
      this.g1 = ground(30, 200);
      this.at(0);
      settle(90);
    },
    // c: 카메라의 때(프레임). 천천히 다가감
    at(c) {
      const u = c / (this.n - (SEASON4.length - 1) * S4_XF);
      birdCam(lerp(21.5, 23, u), lerp(84, 95, u), this.g0 + lerp(5.6, 5.0, u), 30, 200, this.g1 + 8, lerp(50, 46, u));
    },
    async step(i) {
      const M = Math.round(S4_T * FPS), k = Math.min(SEASON4.length - 1, Math.floor(i / M));
      let mark;
      if (k !== this.k) { this.k = k; await season(SEASON4[k][0]); mark = 's' + k; }
      this.at(i - k * S4_XF);
      step();
      const o = { slide: 0, fade: 0.01 };
      show('scrim', 'scrim', '', 1, 0, 9, o);
      show('chip', 'chip', '네 계절', 1, 0, 9, o);
      SEASON4.forEach(([, name], j) => show('s' + j, 'cap', `<b>${name}</b><span>계절을 바꾸면 나무와 현수막, 사람들의 이야기가 달라집니다</span>`, j === k ? 1 : -1, 0, 9, o));
      return { mark };
    },
  };

  // ---------------------------------------------------------------- 연세로의 가게 줄을 걷는 눈높이로
  // 서쪽 보도(벽에서 2.2 m)를 북쪽으로 걸으며 서쪽 줄의 간판을 보고, 찻길을 건너 동쪽 보도에서 동쪽 줄의 간판을 본다.
  // 가게 이름은 재상봉 문집의 그림 지도에서 옮긴 것(reference/고증/4.10.8 「간판」), 세로 간판은 1996년 사진에서 읽은 것
  seg.shops = {
    n: 0,
    async init(arg) {
      await y.townReady;
      if (y.chunks.allIn) await y.chunks.allIn;
      toBird();
      hud('none');
      this.fast = arg?.fast || 1;
      const g = (x, yy, dh = 1.7) => [x, yy, ground(x, yy) + dh];
      const Wf = (yy) => g(-104.4, yy, 2.9), Ef = (yy) => g(-82.1, yy, 2.9);     // 서쪽 · 동쪽 줄의 이름 판 높이
      const wp = [
        [g(-102.2, -716), 5, Wf(-702), 58], [g(-102.2, -700), 7, Wf(-686), 58], [g(-102.2, -680), 7, Wf(-666), 58], [g(-102.2, -660), 7, Wf(-646), 58],
        // (찻길은 차 지붕 위로 건넘: 길 위 4.2 m)
        [g(-101.4, -648), 7, Wf(-633), 58], [g(-97, -638, 4.2), 8, Ef(-617), 58], [g(-91.5, -628, 4.2), 8, Ef(-610), 58], [g(-87.6, -616), 6.5, Ef(-603), 58],
        [g(-87.6, -604), 6.5, Ef(-591), 58], [g(-87.6, -593), 5, Ef(-580), 58], [g(-88, -585), 3, [-47, -535, 44], 56],
      ];
      Object.assign(this, tour(wp));
      // 카메라가 지나는 자리(1.8 m 안)에 선 사람은 그리지 않음(life.js 의 보이는 범위 검사에 얹음)
      const tc = y.townCrowd, view = tc?.view;
      if (view) tc.view = { intersectsSphere: (sp) => view.intersectsSphere(sp) && sp.center.distanceTo(cam.position) > 1.8 };
      this.n = Math.round(this.TA * FPS / this.fast);
      console.log(`fly: shops ${this.L.toFixed(0)} m, ${this.TA.toFixed(1)} s; T ${wp.map((_, k) => this.T(k).toFixed(1)).join(' ')}`);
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
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('c', 'cap', '<b>연세로의 가게들</b><span>재상봉 문집의 그림 지도와 1996년 사진에서 읽은 이름을 간판으로</span>', t, 0.4, this.TA - 0.3);
    },
  };

  // ---------------------------------------------------------------- 9월: 연세로와 백양로의 연고전 현수막 위로
  // (연고전은 1997년 9월 26 ~ 27일, 은행잎이 푸를 때: reference/고증/4.10.9. 장면 이름 autumn 은 그대로 둠)
  // 연세춘추 「제2백양로의 파란물결」(1997.9)의 자리(연세로 y -785 건널목, 눈높이, 망원)에서 시작해 현수막 위로 떠올라
  // 연세로의 여덟 장(tools/yongo97.py)을 넘고, 굴다리와 정문을 지나 백양로의 넉 장(s 160 ~ 250 m)과 은행나무 위로
  seg.autumn = {
    n: 0,
    season: 'september',
    async init(arg) {
      await y.townReady;
      if (y.chunks.allIn) await y.chunks.allIn;
      toBird();
      hud('none');
      this.fast = arg?.fast || 1;
      const g = (x, yy, dh) => [x, yy, ground(x, yy) + dh];
      const FAR = [-92.6, -690, ground(-94, -690) + 6.2], A = null;
      const wp = [
        [g(-95.35, -787.5, 1.7), 1.3, FAR, 10.5], [g(-95.3, -784.5, 1.8), 1.8, FAR, 10.5], [g(-95.2, -778, 4.2), 7, [-94, -700, 23], 20],
        [g(-95, -764, 9.4), 15, A, 36], [g(-94.5, -738, 9.6), 28, A, 46], [g(-94.2, -700, 9.4), 40, A, 48], [g(-94, -650, 9.2), 44, A, 48],
        [g(-94, -600, 9.4), 44, A, 48], [g(-94, -552, 10.5), 46, A, 48], [[-94, -512, 40], 52, A, 48], [[-95, -480, 43.5], 58, A, 48],
        [g(-99, -440, 15), 60, A, 48], [g(-102, -398, 11.5), 54, A, 48], [g(-96, -340, 10), 44, A, 48], [g(-84, -296, 9.5), 32, A, 48],
        [g(-73.5, -273, 9.3), 27, A, 48], [g(-65.7, -244, 9.3), 27, A, 48], [g(-58.5, -215, 9.3), 27, A, 48], [g(-50.7, -186, 9.6), 24, A, 48],
        [g(-44, -160, 11), 16, A, 48], [g(-39, -140, 12.5), 8, A, 48],
      ];
      Object.assign(this, tour(wp));
      this.n = Math.round(this.TA * FPS / this.fast);
      console.log(`fly: autumn ${this.L.toFixed(0)} m, ${this.TA.toFixed(1)} s; T ${wp.map((_, k) => this.T(k).toFixed(1)).join(' ')}`);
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
      show('c1', 'cap', '<b>연세로의 연고전 현수막</b><span>연세춘추 「제2백양로의 파란물결」(1997년)의 그 자리에서</span>', t, 0.4, T(8.6));
      show('c2', 'cap', '<b>9월, 연고전</b><span>푸른 은행나무 아래 백양로의 응원 현수막</span>', t, T(12.2), this.TA - 0.3);
    },
  };

  // ---------------------------------------------------------------- 9월: 다가가면 인사하고, 말하는 얼굴
  // 독수리상 서쪽 보도에 서서 이야기하는 무리(main.js groups 의 (-87.5, -178.6))에 걷는 사람의 눈으로 다가간다. 3 m 안에서는
  // 가까운 얼굴(characters.js NEAR)이 되어 입 · 눈웃음이 움직인다. 인사와 연고전 대화는 게임의 말풍선 · 말하는 얼굴
  // 그대로(life.js converse)이고, 글은 talk.js 의 9월 대화(FRIENDS.september · HELLO)에서 고른 것
  const TALK = { hello: '어, 안녕!', ask: '연고전 같이 갈 거지?', yes: '당연하지!' };
  seg.talk = {
    n: 0,
    season: 'september',
    async init() {
      await toWalk('p09');
      hud('bubbles');
      const C = [-87.5, -178.6];
      await ensure(...C);
      const cw = y.crowd;
      const grp = cw.groups.slice().sort((a, b) => Math.hypot(a.people[0].x - C[0], a.people[0].y - C[1]) - Math.hypot(b.people[0].x - C[0], b.people[0].y - C[1]))[0];
      const st = grp.people.filter((p) => p.kind === 'student'), two = (st.length >= 2 ? st : grp.people).slice(0, 2);
      const [A, B] = two;
      grp.next = Infinity; grp.greetAfter = Infinity;                // (게임이 스스로 거는 말은 쉼)
      // 두 사람의 가운데에서 무리의 바깥쪽으로: 다가가면 둘 다 이쪽으로 돌아선다(life.js: 2.6 m 안)
      const mid = [(A.x + B.x) / 2, (A.y + B.y) / 2], cx = grp.people.reduce((q, p) => q + p.x, 0) / grp.people.length, cy = grp.people.reduce((q, p) => q + p.y, 0) / grp.people.length;
      let nx = -(B.y - A.y), ny = B.x - A.x;
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl; ny /= nl;
      if (grp.people.length > 2 && nx * (mid[0] - cx) + ny * (mid[1] - cy) < 0) { nx = -nx; ny = -ny; }
      const eye = (p) => new V(p.a.holder.position.x, p.a.holder.position.y + p.top - 0.115, p.a.holder.position.z);
      const at = (d) => [mid[0] + nx * d, mid[1] + ny * d];
      Object.assign(this, { cw, grp, A, B, mid, eye, at });
      // 게임의 시계(말풍선 · 입의 때)
      const bub = cw.bubbles, up = bub.update.bind(bub);
      bub.update = (t, v) => { this.clock = t; return up(t, v); };
      pl.actor.holder.visible = false;
      // 가까운 얼굴의 그림을 미리 받게, 두 사람의 얼굴 앞에 잠깐씩 섬
      for (const p of [A, B, A]) {
        pl.teleport(...at(1.4), null);
        walkCam(P(...at(1.4), eye(p).y), eye(p), 30);
        settle(30);
        await sleep(900);
      }
      this.go(0);
      settle(75);
      await sleep(300);
      this.st = { phase: 'come', t0: 0 };
    },
    // u: 0 멀리(3.9 m) → 1 가까이(1.45 m). 걷는 사람(보이지 않음)도 그 자리에
    go(u, look = null, f = null) {
      const d = lerp(3.9, 1.45, u), q = this.at(d), h = lerp(this.eye(this.A).y, (this.eye(this.A).y + this.eye(this.B).y) / 2, 0.5) + 0.02;
      pl.teleport(q[0], q[1], null);
      const m = P(this.mid[0], this.mid[1], h - 0.06);
      walkCam(P(q[0], q[1], h), look ?? m, f ?? lerp(44, 40, u));
    },
    step(i, t) {
      const st = this.st, marks = [], A = this.A, B = this.B;
      const go = (ph) => { st.phase = ph; st.t0 = t; marks.push(ph); };
      const u = t - st.t0, dur = (s) => Math.min(3.6, Math.max(2, 1.3 + s.length * 0.09));
      const eA = this.eye(A), eB = this.eye(B), m = eA.clone().lerp(eB, 0.5);
      if (st.phase === 'come') {
        // 다가가며 인사를 받음
        this.go(smooth(t / 2.6));
        if (t > 1.2 && !st.hi) { st.hi = true; this.cw.converse([A], [{ who: 0, text: TALK.hello, wave: true }], this.clock + 0.05); }
        if (t > 3.3) { go('ask'); this.cw.converse([A, B], [{ who: 0, text: TALK.ask }, { who: 1, text: TALK.yes }], this.clock + 0.15); st.end = dur(TALK.ask) + 0.3 + dur(TALK.yes) + 0.5; }
      } else {
        // 말하는 사람의 얼굴로: 묻는 사람 → 답하는 사람
        const w = smooth((u - dur(TALK.ask) + 0.25) / 0.9), k = smooth(u / 0.9);
        const face = eA.clone().lerp(eB, w);
        face.y -= 0.065;                                             // (눈이 아니라 코 아래를 봄: 얼굴이 자막 위로)
        this.go(1, m.clone().lerp(face, k), lerp(40, 27, k));
        if (u > st.end) go('end');
      }
      step();
      show('chip', 'chip', '9월 · 연고전', t, 0, 999, { slide: 0 });
      // 가까이에서는 말풍선이 화면 위로 나가, 하는 말을 자막으로
      const asked = st.phase === 'come' ? 1e9 : st.t0, said = asked + dur(TALK.ask) + 0.15;
      line('c', '다가가면 <i>인사하고 웃으며</i>, 그 계절의 이야기를 나눕니다', t, 0.4, asked - 0.1);
      line('q', `「${TALK.ask}」`, t, asked + 0.15, said - 0.1, { fade: 0.2 });
      line('a', `「${TALK.yes}」`, t, said + 0.1, 999, { fade: 0.2 });
      return { mark: marks.join(',') || undefined, done: st.phase === 'end' || t > 30, note: st.phase };
    },
  };

  // ---------------------------------------------------------------- 1997 필름 감성: 필름 효과와 날짜 표시를 켜는 순간
  // 9월의 백양로 동쪽 보도를 걷는 성구의 뒤에서(게임의 카메라 그대로). 2.4 초에 설정의 「1997 필름 감성」을 켬
  seg.film = {
    n: Math.round(6.6 * FPS),
    season: 'september',
    async init() {
      await toWalk('p04');
      hud('#hud > *:not(#datestamp):not(#bubbles), #toast, #birdpins, #tourbar, #birdbar { display: none !important; }');
      const n = ROAD, at = (s) => [-76.3 + n[0] * s, -318 + n[1] * s];
      await ensure(...at(60));
      pl.teleport(...at(26), null);
      pl.heading = Math.atan2(n[0], -n[1]);
      pl.actor.holder.rotation.y = pl.heading;
      key('KeyW', true);
      settle(75);
    },
    step(i, t) {
      const T0 = 2.4;
      if (t >= T0 && !this.on) { this.on = true; const c = $('#opt-film'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }
      if (this.on) y.post.film.uniforms.uFilm.value = smooth((t - T0) / 0.5);      // (0.5 초에 걸쳐 번짐)
      step();
      if (i === this.n - 1) key('KeyW', false);
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('c', 'cap', '<b>1997 필름 감성</b><span>필름 효과를 켜면 날짜가 찍힌 그날의 사진처럼</span>', t, 0.4, 999);
    },
  };

  // ---------------------------------------------------------------- 주인공 열세 명, 저마다의 단과대 앞에서
  // back: 출발지(현관 앞)에서 건물 반대쪽으로 물러선 거리 m. at · to: 따로 정한 자리와 등 뒤에 둘 건물 쪽의 점
  const HEROES = [
    { id: 'p01', name: '승민', college: '공과대학', place: '제1공학관', back: 12 },
    { id: 'p11', name: '서연', college: '음악대학', place: '음악대학', back: 12 },
    { id: 'p04', name: '성구', college: '상경대학', place: '상대신관', back: 22, lh: 3.5 },
    { id: 'p09', name: '지은', college: '문과대학', place: '인문관', back: 7 },
    { id: 'p02', name: '성훈', college: '이과대학', place: '과학관', back: 12 },
    { id: 'p13', name: '은정', college: '사회과학대학', place: '연희관', back: 12 },
    { id: 'p06', name: '준호', college: '법과대학', place: '광복관', back: 2, dist: 6, fov: 50, lh: 4 },
    { id: 'p10', name: '지영', college: '교육과학대학', place: '용재관', at: [62, 131], to: [98, 116], fov: 50, lh: 4.5 },
    { id: 'p12', name: '수진', college: '생활과학대학', place: '가정관', back: 12 },
    { id: 'p03', name: '동현', college: '의과대학', place: '의과대학', back: 30, dist: 6, fov: 50, lh: 4 },
    { id: 'p15', name: '혜진', college: '간호대학', place: '간호대학', at: [396, -18], to: [360, -32], dist: 6, fov: 50, lh: 4.5 },
    { id: 'p16', name: '정우', college: '신과대학', place: '아펜젤러관', back: 12 },
    { id: 'p17', name: '현정', college: '치과대학', place: '치과대학', back: 12 },
  ];
  const HERO_T = 2.3, PICK_T = 3.2;
  seg.heroes = {
    n: Math.round((PICK_T + HEROES.length * HERO_T) * FPS),
    async init(arg) {
      // (제목 화면의 카드는 CSS 화면 720 보다 길다: 줄여서 다 보이게)
      hud(`#hud > *, #toast, #birdpins, #tourbar, #birdbar { display: none !important; } #intro .intro-frame { zoom: .76; margin-bottom: 60px; }`);
      this.k = -1;
      this.list = arg?.only ? HEROES.filter((h) => arg.only.includes(h.id)).map((h) => ({ ...h, ...(arg.set || {}) })) : HEROES;
      this.n = Math.round((PICK_T + this.list.length * HERO_T) * FPS);
    },
    // k 번째 주인공을 제 단과대 앞에 세움
    async stage(k) {
      const h = this.list[k];
      await toWalk(h.id);
      if (h.at) { pl.teleport(h.at[0], h.at[1], null); pl.heading = Math.atan2(h.to[0] - h.at[0], -(h.to[1] - h.at[1])); }
      const h0 = pl.heading, fx = Math.sin(h0), fz = Math.cos(h0);       // 건물 쪽
      if (h.back) pl.teleport(pl.pos.x - fx * h.back, -(pl.pos.z - fz * h.back), null);
      pl.heading = h0 + Math.PI;                                         // 건물을 등짐
      pl.actor.holder.rotation.y = pl.heading;
      await ensure(pl.x, pl.y);
      const p = pl.pos.clone(), dist = h.dist ?? 5, side = 0.9;
      this.shot = (u) => {
        const d = dist - 0.45 * u;
        // (주인공은 화면 오른쪽에, 자막은 왼쪽 아래에)
        walkCam(new V(p.x - fx * d + fz * side, p.y + 1.3, p.z - fz * d - fx * side), new V(p.x + fx * 6 + fz * 1.5, p.y + (h.lh ?? 3.2), p.z + fz * 6 - fx * 1.5), h.fov ?? 46);
      };
      this.shot(0);
      settle(40);
    },
    async step(i, t) {
      if (t < PICK_T) {
        // 제목 화면의 주인공 고르기
        if (i === 0) { if ($('#intro').hidden) y.toTitle(); $('#hero-pick button[data-id=p01]').click(); settle(20); }
        const pick = HEROES[Math.min(HEROES.length - 1, Math.floor((t - 0.5) / ((PICK_T - 0.8) / HEROES.length)))];
        if (t > 0.5 && pick && this.picked !== pick.id) { this.picked = pick.id; $(`#hero-pick button[data-id=${pick.id}]`).click(); }
        step();
        line('pick', '주인공은 <i>단과대마다 한 명</i>, 모두 열세 명', t, 0.3, PICK_T - 0.2);
        return;
      }
      line('pick', '', t, 0, 0);
      const k = Math.min(this.list.length - 1, Math.floor((t - PICK_T) / HERO_T)), u = (t - PICK_T - k * HERO_T) / HERO_T;
      if (k !== this.k) { this.k = k; await this.stage(k); }
      this.shot(u);
      step();
      const h = this.list[k], t0 = PICK_T + k * HERO_T;
      show('scrim', 'scrim', '', t, PICK_T, 999, { slide: 0, fade: 0.01 });
      show('h' + k, 'cap', `<b>${h.name} <i style="font-size:.62em">${h.college}</i></b><span>${h.place} 앞에서 출발</span>`, t, t0 + 0.04, t0 + HERO_T - 0.16, { fade: 0.16, slide: 10 });
      show('chip', 'chip', '주인공 열세 명', t, PICK_T, 999, { slide: 0, fade: 0.2 });
      return { mark: u < DT / HERO_T ? h.id : undefined };
    },
  };

  // ---------------------------------------------------------------- 추억 카드: 그곳의 옛 사진 (web/src/ui.js openMemory)
  // 백양로(campus.json landmarks 의 baekyangro: 가운데 (-82, -300), 반지름 26 m)의 바깥에서 걸어 들어가면 안내 버튼이 뜨고,
  // E 를 누르면 「그때의 백양로」 카드가 열리며 추억 수집이 0 / 21 → 1 / 21 이 된다. 게임의 화면 요소 그대로
  seg.cards = {
    n: 0,
    async init() {
      await toWalk('p12');
      hud('#hud > #place, #hud > #hudbtns, #hud > #blabels, #hud > #datestamp, #birdpins, #tourbar, #birdbar { display: none !important; }');
      y.ui.collected.clear();
      try { localStorage.removeItem('y97-stamps'); } catch { /* 저장을 못 쓰는 곳 */ }
      y.ui.updateStamps();
      const n = ROAD, at = (d) => [-82 - n[0] * d + 5.6, -300 - n[1] * d - 1.4];      // 가운데에서 남쪽으로 d m, 동쪽 보도
      await ensure(-82, -300);
      pl.teleport(...at(30.5), null);
      pl.heading = Math.atan2(n[0], -n[1]);
      pl.actor.holder.rotation.y = pl.heading;
      this.st = { phase: 'walk', t0: 0 };
      settle(75);
      $('#toast').hidden = true;                                     // (출발 안내)
      key('KeyW', true);
    },
    async step(i, t) {
      const st = this.st, marks = [], u = t - st.t0;
      const go = (ph) => { st.phase = ph; st.t0 = t; marks.push(ph); };
      const prompt = $('#prompt'), mem = $('#memory');
      if (st.phase === 'walk' && !prompt.hidden) go('prompt');
      else if (st.phase === 'prompt' && u > 1.5) {
        key('KeyW', false);
        key('KeyE', true); key('KeyE', false);
        // (사진을 다 받을 때까지 기다림: 그동안은 찍지 않음)
        for (let k = 0; k < 100 && (mem.hidden || [...mem.querySelectorAll('img')].some((im) => !im.complete)); k++) await sleep(50);
        await sleep(450);                                            // (「추억 스탬프 획득!」이 뜰 때까지)
        go('card');
      } else if (st.phase === 'card' && u > 5.2) { key('KeyE', true); key('KeyE', false); key('KeyW', true); go('close'); }
      else if (st.phase === 'close' && u > 1.3) {
        key('KeyW', false);
        try { localStorage.removeItem('y97-stamps'); } catch { /* 저장을 못 쓰는 곳 */ }      // (뒤 장면에 「1 / 21」이 남지 않게)
        go('end');
      }
      step();
      show('chip', 'chip', '추억 카드', t, 0, 999, { slide: 0 });
      const say = { walk: '건물과 길 앞에서 <span class="key">E</span> 를 누르면', card: '<i>그곳의 옛 사진</i>과 이야기가 열립니다 · 스물한 곳의 추억 수집', close: '스물한 곳을 다니며 <i>추억 스탬프</i>를 모읍니다' };
      const now = st.phase === 'prompt' ? 'walk' : st.phase;
      for (const k of ['walk', 'card', 'close']) {
        if (now === k && this.on !== k) { this.on = k; this.onT = t; }
        const e = line('k-' + k, say[k], this.on === k && now === k ? t : -1, (this.onT ?? 0) + 0.1, 999);
        e.style.bottom = k === 'card' ? '26px' : '290px';            // (카드의 글 아래에, 걷는 동안은 게임의 안내 버튼 위에)
      }
      return { mark: marks.join(',') || undefined, done: st.phase === 'end' || t > 40, note: st.phase };
    },
  };

  // ---------------------------------------------------------------- 활천대: 생일인 친구를 분수에 (web/src/birthday.js)
  // tools/trailer/birthday.mjs 의 장면에서 사진 전환을 뺀 것. 상태가 바뀔 때마다 mark 를 남겨 intro_video.py 가 자른다
  seg.birthday = {
    n: 0,
    async init() {
      await toWalk('p01', '활천대');
      hud('bubbles');
      const bd = (this.bd = y.birthday);
      bd.reset();
      bd.noCamera = true;
      const F = bd.F, C = bd.C, h0 = F.h;
      const R = (a, r, dh) => { const t = a * Math.PI / 180; return new V(C.x + Math.cos(t) * r, h0 + dh, C.z - Math.sin(t) * r); };
      const at = (base, rad, tan, dh) => base.clone().addScaledVector(bd.rad, rad).addScaledVector(bd.tan, tan).setY(h0 + dh);
      const S = bd.spot, M = bd.mid;
      this.SHOT = {
        approach: { pos: at(S, 4.4, 0.0, 1.6), look: at(S, -0.6, 0.7, 1.05), fov: 50 },
        side: { pos: at(M, 3.7, 0.35, 1.45), look: at(M, -0.9, 0.1, 0.8), fov: 44 },
        throw: { pos: at(M, 4.3, 0.9, 1.75), look: at(M, -1.9, 0.1, 0.9), fov: 46 },
        water: { pos: at(S, 2.9, 0.15, 2.25), look: at(bd.land, 0, 0, 0.75), fov: 46 },
        back: { pos: at(S, 4.0, 0.2, 1.6), look: at(S, -0.6, 0.1, 1.05), fov: 44 },
        sky: { pos: new V(-79.85, h0 + 15, 235.43), look: new V(-79.45, h0, 201.43), fov: 46 },
      };
      const hero = (this.hero = pl.actor);
      this.route = [R(-40, 5.6, 0), at(S, 0.55, 2.7, 0)];
      const start = R(-25, 8.5, 0);
      pl.teleport(start.x, -start.z, 0);
      hero.heading = Math.atan2(this.route[0].x - start.x, this.route[0].z - start.z);
      pl.heading = hero.heading;
      hero.holder.rotation.y = hero.heading;
      pl.scripted = true;
      const g = this.SHOT.approach;
      this.cam = { pos: g.pos.clone(), look: g.look.clone(), fov: g.fov, vp: new V(), vl: new V(), vf: 0 };
      this.st = { leg: 0, said: null, acted: null, slow: 1, last: '', T: 0 };
      walkCam(this.cam.pos, this.cam.look, this.cam.fov);
      settle(45);
    },
    spring(goal, w, h) {
      const c = this.cam, a = new V();
      a.copy(goal.pos).sub(c.pos).multiplyScalar(w * w).addScaledVector(c.vp, -2 * w);
      c.vp.addScaledVector(a, h); c.pos.addScaledVector(c.vp, h);
      a.copy(goal.look).sub(c.look).multiplyScalar(w * w).addScaledVector(c.vl, -2 * w);
      c.vl.addScaledVector(a, h); c.look.addScaledVector(c.vl, h);
      c.vf += ((goal.fov - c.fov) * w * w - 2 * w * c.vf) * h; c.fov += c.vf * h;
    },
    step(i, t) {
      const bd = this.bd, st = this.st, hero = this.hero, SHOT = this.SHOT;
      // 놓기 직전부터 물보라가 가라앉을 때까지는 게임의 시간을 늦춤
      let want = 1;
      if ((bd.state === 'swing' && bd.st > 1.86) || bd.state === 'fly' || (bd.state === 'water' && bd.st < 0.55)) want = 0.45;
      st.slow += (want - st.slow) * (want < st.slow ? 0.35 : 0.12);
      const dt = st.slow / FPS;
      if (!st.acted) {
        const wp = this.route[Math.min(st.leg, 1)];
        if (bd.walk(hero, wp, dt, 1.55) || (st.leg < 1 && hero.holder.position.distanceTo(wp) < 0.5)) st.leg++;
        if (st.leg > 1) bd.turn(hero, Math.atan2(bd.b.holder.position.x - hero.holder.position.x, bd.b.holder.position.z - hero.holder.position.z), dt, 5);
        hero.holder.position.y = pl.groundAt(hero.holder.position.x, hero.holder.position.z) ?? hero.holder.position.y;
        pl.heading = hero.heading;
        hero.mixer.update(dt);
      }
      const marks = [];
      if (bd.said && st.said === null) { st.said = t; marks.push('said'); }
      if (st.said !== null && !st.acted && t >= st.said + 2.0) { st.acted = bd.action() ? t : null; if (st.acted) marks.push('action'); }
      if (bd.state !== st.last) { marks.push(bd.state); st.last = bd.state; }
      let goal;
      if (!st.acted) goal = SHOT.approach;
      else {
        const s = bd.state;
        goal = s === 'gather' || s === 'take' || s === 'lift' ? SHOT.side
          : s === 'swing' ? (bd.st > 1.7 ? SHOT.throw : SHOT.side)
          : s === 'fly' ? SHOT.throw
          : s === 'water' ? (bd.st > 0.9 ? SHOT.water : SHOT.throw)
          : s === 'stand' || s === 'wade' ? SHOT.water
          : s === 'climb' || (s === 'back' && bd.st < 3.0) ? SHOT.back
          : SHOT.sky;
      }
      this.spring(goal, goal === SHOT.sky ? 1.1 : 3.2, DT);
      walkCam(this.cam.pos, this.cam.look, this.cam.fov);
      step(dt);
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('chip', 'chip', '활천대', t, 0, 999, { slide: 0 });
      show('c', 'cap', '<b>생일인 친구는 분수에</b><span>독수리상 옆 활천대에 다가가면 생일 축하가 시작됩니다</span>', t, 0.3, 999);
      const done = (bd.state === 'back' && bd.st > 2.6) || bd.state === 'rest' || t > 60;
      return { mark: marks.join(',') || undefined, done, note: `${bd.state} ${bd.st.toFixed(2)}` };
    },
  };

  // ---------------------------------------------------------------- 대강당 앞 농구장: 공을 주워 슛 (web/src/hoops.js)
  seg.court = {
    n: 0,
    async init() {
      await toWalk('p01', '농구장');
      hud('play');
      await y.loadBall();
      const B = (this.B = y.ball);
      const b = B.balls.find((q) => q.state === 'ground') || B.balls[0];
      const c = new V(42.03, 0, -60.45);                              // 코트 가운데
      const hoop = B.hoops.slice().sort((p, q) => p.rim.distanceTo(pl.pos) - q.rim.distanceTo(pl.pos))[0];
      const d = new V(c.x - hoop.rim.x, 0, c.z - hoop.rim.z).normalize();
      const put = (o, r, side = 0) => { const x = hoop.rim.x + d.x * r - d.z * side, z = hoop.rim.z + d.z * r + d.x * side; return [x, z, pl.groundAt(x, z, 400) ?? pl.pos.y]; };
      const [bx, bz, bg] = put(0, 4.4);
      b.pos.set(bx, bg + (b.pos.y - (pl.groundAt(b.pos.x, b.pos.z, 400) ?? b.pos.y)), bz);
      b.vel?.set(0, 0, 0);
      const [px, pz] = put(0, 6.3);
      pl.teleport(px, -pz, Math.atan2(hoop.rim.x - px, hoop.rim.z - pz) - Math.PI);
      this.hoop = hoop;
      // 주인공의 오른쪽 뒤에서 골대까지
      const [cx, cz, cg] = put(0, 8.9, 2.5);
      this.camA = { pos: new V(cx, cg + 1.75, cz), look: new V(hoop.rim.x + d.x * 3.0, hoop.rim.y - 1.0, hoop.rim.z + d.z * 3.0) };
      walkCam(this.camA.pos, this.camA.look, 46);
      this.st = { phase: 'near', t0: 0 };
      settle(60);
    },
    step(i, t) {
      const B = this.B, st = this.st, marks = [];
      const go = (ph) => { st.phase = ph; st.t0 = t; marks.push(ph); };
      if (st.phase === 'near' && t > 1.3) { B.action(); go('pick'); }
      else if (st.phase === 'pick' && B.mine && !B.pick && t > st.t0 + 0.4) go('hold');
      else if (st.phase === 'hold' && t > st.t0 + 0.9) { B.press(); go('press'); }
      else if (st.phase === 'press' && B.shot && B.shot.tr === null && B.shot.t >= 0.62 - DT * 0.5) { B.letGo(); go('shot'); }
      else if (st.phase === 'shot' && t > st.t0 + 3.4) go('end');
      walkCam(this.camA.pos, this.camA.look, 46);
      step();
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('chip', 'chip', '대강당 앞 농구장', t, 0, 999, { slide: 0 });
      show('c', 'cap', '<b>공을 주워 슛</b><span>꾹 눌렀다가 막대가<br>초록 칸에 올 때 떼기</span>', t, 0.3, 999);
      return { mark: marks.join(',') || undefined, done: st.phase === 'end' || t > 30, note: st.phase };
    },
  };

  // ---------------------------------------------------------------- 캠퍼스 쪽지 (web/src/memos.js)
  // 녹화용 쪽지: 실제 서버에 닿지 않는다(intro.mjs 가 가로챔). 글은 지어낸 것
  const MEMO_TEXT = '재상봉 때 여기서 다시 만나요!', MEMO_NAME = '문과97';
  const MEMO_LIST = [
    { text: '잔디밭에서 짜장면 시켜 먹던 날, 기억나?', name: '상경97', color: 'mint', at: [-60, -150], place: '독수리상' },
    { text: '도서관 4층 창가 자리는 아직 그대로일까', name: '이과97', color: 'blue', at: [-30, -80], place: '중앙도서관' },
    { text: '농구 한 판 하고 갑니다', name: '공대97', color: 'orange', at: [45, 52], place: '농구장' },
    { text: '아카라카 때 노천극장에서 목이 다 쉬었지', name: '사과97', color: 'pink', at: [170, 80], place: '노천극장' },
    { text: '정문 앞에서 기다린다던 그 친구, 잘 지내니?', name: '', color: 'yellow', at: [-108, -380], place: '정문' },
  ];
  seg.memo = {
    n: 0,
    async init() {
      await toWalk('p09', '중앙도서관');
      hud('cards');
      // 도서관 쪽으로 걸어 들어가 기둥 앞 3 m 안에(쪽지가 벽 · 기둥에 붙는 거리)
      const h = pl.heading;
      pl.teleport(pl.pos.x + Math.sin(h) * 9.5, -(pl.pos.z + Math.cos(h) * 9.5), null);
      const M = (this.M = y.memos);
      const now = Date.now();
      const stamp = (ms) => new Date(now - ms).toISOString().slice(0, 19).replace('T', ' ');
      window.__ivMemos = MEMO_LIST.map((m, k) => ({ id: `feed${k}c0ffee`, text: m.text, name: m.name, color: m.color, x: m.at[0], y: m.at[1], z: ground(m.at[0], m.at[1]) + 1.3,
        yaw: 0.4 * k, kind: 'stake', place: m.place, created_at: stamp((k + 1) * 5.3 * 3600e3) }));
      M._sync(window.__ivMemos.map((r) => ({ ...r })));
      M._changed();
      this.st = { phase: 'stand', t0: 0, typed: 0 };
      settle(60);
    },
    step(i, t) {
      const M = this.M, st = this.st, marks = [];
      const go = (ph) => { st.phase = ph; st.t0 = t; marks.push(ph); };
      const u = t - st.t0;
      const w = $('#memo-write'), ta = w.querySelector('textarea');
      if (st.phase === 'stand' && u > 1.4) { M.openWrite(); go('write'); }
      else if (st.phase === 'write') {
        // 한 글자씩
        const n = clamp(Math.floor((u - 0.7) / 0.13), 0, MEMO_TEXT.length);
        if (n !== st.typed) { st.typed = n; ta.value = MEMO_TEXT.slice(0, n); ta.dispatchEvent(new Event('input', { bubbles: true })); }
        if (u > 0.7 + MEMO_TEXT.length * 0.13 + 0.3) w.querySelector('.memo-name').value = MEMO_NAME;
        if (u > 0.7 + MEMO_TEXT.length * 0.13 + 1.1) { w.querySelector('.ok').click(); go('posted'); }
      } else if (st.phase === 'posted' && u > 0.5 && u <= 2.6) {
        // 붙은 쪽지로 다가감
        const n = M.list.find((q) => q.text === MEMO_TEXT);
        if (n) {
          const fx = Math.sin(n.yaw), fy = Math.cos(n.yaw), k = smooth((u - 0.5) / 1.3);
          const from = this.from ?? (this.from = { pos: cam.position.clone(), look: new V(n.x, n.z - 0.2, -n.y) });
          const to = new V(n.x + fx * 1.5 - fy * 0.45, n.z + 0.05, -(n.y + fy * 1.5 + fx * 0.45));
          walkCam(from.pos.clone().lerp(to, k), new V(n.x, n.z - 0.2, -n.y), 46);
        }
      } else if (st.phase === 'posted' && u > 2.6) {
        const n = M.list.find((q) => q.text === MEMO_TEXT);
        if (n) M.read(n);
        go('read');
      } else if (st.phase === 'read' && u > 2.8) { M.closeAll(); M.openList(); go('list'); }
      else if (st.phase === 'list' && u > 3.6) go('end');
      step();
      show('chip', 'chip', '캠퍼스 쪽지', t, 0, 999, { slide: 0 });
      const say = { stand: '<span class="key">N</span> 을 누르면 <i>그 자리에 쪽지</i>를 남깁니다', write: '<span class="key">N</span> 을 누르면 <i>그 자리에 쪽지</i>를 남깁니다',
        posted: '앞의 벽이나 기둥에 <i>포스트잇처럼</i> 붙습니다', read: '누구나 쓰고, <i>누구나 읽습니다</i>', list: '쪽지 목록에서 읽고, <i>붙은 곳으로</i> 갑니다' };
      for (const k of ['stand', 'posted', 'read', 'list']) {
        const on = st.phase === k || (k === 'stand' && st.phase === 'write');
        if (on && this.on !== k) { this.on = k; this.onT = t; }
        line('m-' + k, say[k], this.on === k ? t : -1, (this.onT ?? 0) + 0.1, 999);
      }
      return { mark: marks.join(',') || undefined, done: st.phase === 'end' || t > 40, note: st.phase };
    },
  };

  // ---------------------------------------------------------------- 미니 게임 일곱 가지
  // 게임마다 제목 화면에서 그 버튼을 눌러 시작한다(실제 들어가는 길 그대로). begin: 찍기 전의 준비(코스 창이 뜰 때까지,
  // 카운트다운을 넘길 때까지 프레임을 저장하지 않고 진행), tick(u): 그 게임의 u 초째에 할 조작
  const untilDo = async (ok, max = 600) => { for (let k = 0; k < max && !ok(); k++) { step(); if (k % 6 === 5) await sleep(0); } return ok(); };
  const shown = (sel) => { const e = $(sel); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; };
  const waitFor = async (ok, ms = 8000) => { for (let k = 0; k < ms / 50 && !ok(); k++) await sleep(50); return ok(); };
  const GAME_T = 3.5;
  const GAMES = [
    { key: 'shoot', name: '농구 1분 슛 게임', sub: '1분 동안 몇 골을<br>넣는지 겨루기',
      async begin() { $('#shoot-start').click(); await waitFor(() => !!y.shootout); await untilDo(() => y.shootout?.state === 'play' && !!y.ball?.mine && !y.ball?.pick); },
      tick(u) {
        const B = y.ball;
        if (!B) return;
        if (B.mine && !B.shot && u > (this.next ?? 0.25)) { B.press(); this.next = u + 1.3; }
        else if (B.shot && B.shot.tr === null && B.shot.t >= 0.62 - DT * 0.5) B.letGo();
      } },
    { key: 'run', name: '캠퍼스 달리기', sub: '코스를 골라<br>달리며 기록 겨루기',
      async begin() { $('#run-start').click(); await waitFor(() => shown('#racepick')); settle(8); },
      async tick(u) {
        if (u > 1.2 && !this.go) { this.go = true; $('#racepick button').click(); await waitFor(() => $('#intro').hidden && y.race?.on, 8000); await untilDo(() => y.race.state === 'play'); key('KeyW', true); }
      },
      end() { key('KeyW', false); } },
    { key: 'photo', name: '이곳은 어디?', sub: '옛 사진을 찍은<br>자리를 찾아가기',
      async begin() { $('#photo-start').click(); await waitFor(() => shown('#pqhud') || !!y.quiz?.on); settle(20); },
      tick(u) { if (u > 0.3 && !this.go) { this.go = true; key('ArrowRight', true); } if (u > 1.9 && this.go === true) { this.go = 2; key('ArrowRight', false); key('KeyW', true); } },
      end() { key('ArrowRight', false); key('KeyW', false); } },
    { key: 'pager', name: '삐삐 호출', sub: '삐삐가 울리면<br>공중전화로 달려가기',
      async begin() { $('#pager-start').click(); await waitFor(() => shown('#pagerhud')); settle(20); },
      tick(u) { if (u > 1.3 && !this.go) { this.go = true; key('ShiftLeft', true); key('KeyW', true); } },
      end() { key('KeyW', false); key('ShiftLeft', false); } },
    { key: 'cheer', name: '연고전 응원 연습', sub: '아카라카 구호와<br>응원가에 맞춰',
      async begin() { $('#cheer-start').click(); await waitFor(() => shown('#cheerpick')); settle(8); },
      async tick(u) {
        if (u > 1.0 && !this.go) {
          this.go = true;
          $('#cheerpick button').click();
          await waitFor(() => $('#intro').hidden && y.cheer?.state === 'count', 10000);
          y.cheer.auto = true;
          await untilDo(() => y.cheer.state === 'play' && (y.cheer.presses?.length ?? 0) >= 2, 900);      // 첫 박자를 칠 때까지
        }
      },
      async end() { I.season.now = null; } },
    { key: 'class', name: '강의실 찾기', sub: '쉬는 시간 안에<br>다음 수업 건물로',
      async begin() { $('#class-start').click(); await waitFor(() => shown('#classpick')); settle(8); },
      async tick(u) {
        if (u > 1.3 && !this.go) { this.go = true; document.querySelectorAll('#classpick button')[2].click(); await waitFor(() => $('#intro').hidden && y.lecture?.state === 'count', 8000); await untilDo(() => y.lecture.state === 'play'); key('KeyW', true); }
      },
      end() { key('KeyW', false); } },
    { key: 'bday', name: '생일 축하', sub: '친구 넷을 찾아<br>활천대로 데려오기',
      // (활천대 앞은 생일 장면이 이미 보여 줌) 친구 넷을 다 데려온 때로: 백양로 동쪽 보도를 북쪽으로 뛰는 주인공과
      // 그 발자취를 따라 뛰는 친구 넷을 동쪽 생울타리 위 앞에서 비스듬히 따라가며(줄이 겹치지 않게. 서쪽 화단은 관목이 가림)
      async begin() {
        $('#bday-start').click();
        await waitFor(() => shown('#bdayhud') && y.bday?.state === 'play');
        settle(10);
        const B = y.bday, n = ROAD, s0 = 32, at = (s) => [-76.3 + n[0] * s, -318 + n[1] * s];
        await ensure(...at(s0 + 25));
        pl.teleport(...at(s0), null);
        pl.heading = Math.atan2(n[0], -n[1]);
        pl.actor.holder.rotation.y = pl.heading;
        // 발자취: 주인공 뒤로 곧게 7 m, 친구는 그 위에 줄지어(bdaygame.js GAP0 1.1 · GAP 0.95)
        B.trail.reset(G(...at(s0 - 7)));
        for (let d = -6.75; d < 0; d += 0.25) B.trail.push(G(...at(s0 + d)));
        B.trail.push(pl.pos);
        B.friends.forEach((f, k) => {
          f.got = true; f.order = k; f.w = 1; f.a.stand = 'idle';
          f.s = B.trail.head - 1.1 - k * 0.95;
          B.trail.at(f.s, f.a.holder.position);
        });
        B.drawHud(true);
        key('ShiftLeft', true); key('KeyW', true);
        await untilDo(() => false, 36);                              // 뛰는 빠르기에 오를 때까지
      },
      tick(u) {
        const B = y.bday, n = ROAD, p = pl.pos, f = new V(n[0], 0, -n[1]), w = new V(-n[1], 0, -n[0]);     // 앞 · 서쪽(-w: 동쪽)
        walkCam(p.clone().addScaledVector(f, 4.0).addScaledVector(w, -3.3).setY(p.y + 2.2), p.clone().addScaledVector(f, -2.4).setY(p.y + 0.9), 44);
        if (u > 0.5 && !this.said) { this.said = true; const q = B.friends[1]; B.say(q.a.holder, q.top, '분수에 빠뜨리러 가자!', B.t); }
      },
      end() { key('ShiftLeft', false); key('KeyW', false); pl.camOverride = null; } },
  ];
  seg.games = {
    n: Math.round(GAMES.length * GAME_T * FPS),
    async init(arg) {
      hud('#hud > #place, #toast, #birdpins, #tourbar, #birdbar { display: none !important; }');
      this.list = arg?.only ? GAMES.filter((g) => arg.only.includes(g.key)) : GAMES;
      this.n = Math.round(this.list.length * GAME_T * FPS);
      this.k = -1;
      $('#news .close')?.click();
    },
    async step(i, t) {
      const k = Math.min(this.list.length - 1, Math.floor(t / GAME_T)), u = t - k * GAME_T;
      if (k !== this.k) {
        if (this.k >= 0) await this.list[this.k].end?.();
        this.k = k;
        if ($('#intro').hidden) { y.toTitle(); await sleep(150); }
        if (I.season.now === null) await season('summer');
        await this.list[k].begin();
      }
      const g = this.list[k];
      await g.tick(u);
      step();
      const t0 = k * GAME_T;
      show('scrim', 'scrim', '', t, 0, 999, { slide: 0 });
      show('chip', 'chip', '미니 게임 일곱 가지', t, 0, 999, { slide: 0 });
      show('g' + k, 'cap', `<b>${g.name}</b><span>${g.sub}</span>`, t, t0 + 0.04, t0 + GAME_T - 0.14, { fade: 0.16, slide: 10 });
      return { mark: u < DT ? g.key : undefined, note: g.key };
    },
  };

  // ---------------------------------------------------------------- 항공 사진에서 게임으로: 같은 시점에서 겹쳐 넘김
  // 1999년 봄 백양로 항공 사진 위에 같은 시점의 게임이 번져 나온다. 카메라는 tools/snapshots.json 의 compare/baekyangro
  // (게임의 「백양로 정면 시점」, birdseye.js). 창은 사진의 비율이고 사진을 그 창 위에 꼭 맞게 덮었다가 걷어 낸다
  const AERIAL = { file: 'docs/compare/baekyangro_photo.jpg', size: [1413, 900], cam: { x: -106.87, y: -396.83, h: 44.69, tx: 54.38, ty: 181.1, th: 2.17, fov: 33.06 },
    T: 8.6, photo: 2.4, mix: 2.4 };                                  // 길이, 사진만 보이는 때, 번지는 때 (s)
  seg.aerial = {
    n: Math.round(AERIAL.T * FPS),
    files: { road: AERIAL.file },
    async init() {
      toBird();
      hud('none');
      const q = AERIAL.cam, a = AERIAL.size[0] / AERIAL.size[1], h = 760, w = Math.round(h * a);
      await ensure(q.tx, q.ty);
      await ensure(q.x, q.y);
      const r = (this.r = { x: 960 - w / 2, y: 56, w, h });
      cam.aspect = r.w / r.h;
      cam.setViewOffset(r.w, r.h, -r.x, -r.y, 1920, 1080);
      cam.near = 1;
      birdCam(q.x, q.y, q.h, q.tx, q.ty, q.th, q.fov);
      settle(75);
    },
    step(i, t) {
      step();
      const r = this.r, o = { slide: 0, fade: 0.01 };
      const put = (e, b = 8) => { e.style.left = `${r.x - b}px`; e.style.top = `${r.y - b}px`; e.style.width = `${r.w}px`; e.style.height = `${r.h}px`; };
      put(show('win', 'cmp-win', '', 1, 0, 9, o));
      const k = smooth((t - AERIAL.photo) / AERIAL.mix);            // 0 사진 → 1 게임
      const ph = show('ph', 'cmp-photo', '', 1, 0, 9, o);
      if (!ph.style.backgroundImage) { ph.style.backgroundImage = `url(${this.data.road})`; ph.style.boxShadow = 'none'; }
      put(ph);
      ph.style.opacity = (1 - k).toFixed(3);
      const lab = (id, html, on) => { const e = show(id, 'cmp-lab', html, 1, 0, 9, o); e.style.left = '960px'; e.style.top = `${r.y + r.h + 24}px`; e.style.opacity = on.toFixed(3); };
      lab('lp', '<b>사진</b>1999년 봄 항공 사진', 1 - smooth((t - AERIAL.photo) / 0.8));
      lab('lg', '<b>게임</b>같은 시점 · 「백양로 정면 시점」', smooth((t - AERIAL.photo - AERIAL.mix + 0.8) / 0.8));
      show('nm', 'cmp-name', '백양로<small>항공 사진에서 게임으로</small>', 1, 0, 9, o).style.bottom = '34px';
      show('chip', 'chip', '사진과 게임', 1, 0, 9, o);
    },
  };

  // ---------------------------------------------------------------- 사진과 게임: 같은 시점에서 나란히
  // 왼쪽에 사진, 오른쪽에 같은 크기의 창으로 게임. 게임의 카메라는 사진에 맞춘 것(tools/snapshots.json 의 compare/*,
  // 독수리상 · 용재 동상 · 연세로의 현수막은 여기서 맞춤)이고, 창이 사진과 같은 비율이라 창 안에 사진의 화면이 그대로 들어간다.
  // (백양로 항공 사진은 앞 장면 seg.aerial 이 겹쳐 넘기며 보여 줌)
  const EAGLE_C = [-67.95, -161.78], YJ = [-38.26, -27.34];
  const CMP = [
    { key: 'eagle', name: '독수리상', note: '1970년, 학생들의 모금으로 세운 연세의 상징', photo: '1971년 · 공유마당', file: 'reference/1971_독수리상_공유마당.jpg', size: [1254, 1600], t: 5.5,
      // 동쪽 조금 남쪽 42 m 에서, 기둥을 화면 왼쪽에 두고
      cam: () => { const a = -12 * Math.PI / 180, D = 42, g = ground(...EAGLE_C), d = [-Math.cos(a), -Math.sin(a)], r = [d[1], -d[0]];
        return { x: EAGLE_C[0] - d[0] * D, y: EAGLE_C[1] - d[1] * D, h: ground(EAGLE_C[0] - d[0] * D, EAGLE_C[1] - d[1] * D) + 1.6, tx: EAGLE_C[0] + r[0] * 5.0, ty: EAGLE_C[1] + r[1] * 5.0, th: g + 5.2, fov: 27 }; } },
    { key: 'uw', name: '언더우드 동상', note: '언더우드관 앞 정원에서 두 팔 벌려 맞이하는', photo: '2009년 · Wikimedia Commons', file: 'docs/compare/underwood_statue_photo.jpg', size: [717, 1365], t: 5.5, season: 'spring',
      cam: () => ({ x: 51.38, y: 190.97, h: 44.5, tx: 49.19, ty: 200.6, th: 46.11, fov: 34.13 }) },
    { key: 'yj', name: '용재 동상', note: '중앙도서관 앞, 초대 총장 용재 백낙준', photo: '2007년 · 연세춘추', file: 'reference/연세춘추/2007-03-24_10503_874_2738_5018.jpg', size: [290, 436], t: 5.5, season: 'spring',
      // 동상은 남쪽(방위 195°)을 봄: 정면 조금 서쪽 15 m 에서 망원으로 올려다봄
      cam: () => { const f = [-0.259, -0.966], w = [-0.966, 0.259], g = ground(...YJ), x = YJ[0] + f[0] * 15 + w[0] * 3.2, yy = YJ[1] + f[1] * 15 + w[1] * 3.2;
        return { x, y: yy, h: ground(x, yy) + 1.5, tx: YJ[0], ty: YJ[1], th: g + 2.35, fov: 19.2 }; } },
    // tools/snapshots.json compare/underwood · compare/stimson (2016년 사진: 건물과 정원은 1997년과 같음)
    { key: 'uwh', name: '언더우드관', photo: '2016년 · Wikimedia Commons', file: 'docs/compare/underwood_photo.jpg', size: [900, 600], t: 3.4,
      cam: () => ({ x: 48.99, y: 210.58, h: 44.98, tx: 65.85, ty: 267.61, th: 52.9, fov: 47.53 }) },
    { key: 'stim', name: '스팀슨관', photo: '2016년 · Wikimedia Commons', file: 'docs/compare/stimson_photo.jpg', size: [900, 600], t: 3.4,
      cam: () => ({ x: 75, y: 212.8, h: ground(75, 212.8) + 5, tx: 24.5, ty: 226.5, th: ground(24.5, 226.5) + 5, fov: 45 }) },
    { key: 'gate', name: '정문', photo: '1996년 8월 · 서울연구원', file: 'docs/compare/gate_photo.jpg', size: [1350, 903], t: 3.4, near: 38,
      cam: () => ({ x: -128.06, y: -468.52, h: 31.76, tx: -112.42, ty: -394.14, th: 29.92, fov: 18.54 }) },
    { key: 'lib', name: '중앙도서관', photo: '1997년', file: 'docs/compare/library_photo.jpg', size: [1340, 904], t: 3.4,
      cam: () => ({ x: -16.84, y: 4.96, h: ground(-16.84, 4.96) + 1.6, tx: -60.0, ty: -13.66, th: 44.51, fov: 39.2 }) },
    { key: 'hwal', name: '활천대', photo: '2009년 · 연세춘추', file: 'docs/compare/hwalcheon_photo.jpg', size: [1050, 700], t: 3.4,
      cam: () => ({ x: -74.5, y: -218.83, h: ground(-74.5, -218.83) + 1.6, tx: -81.02, ty: -189.55, th: ground(-81.02, -189.55) + 3.93, fov: 36.1 }) },    // 연세로의 연고전 현수막(tools/yongo97.py): y -785 건널목, 가운데 줄에서 0.9 m 서쪽, 눈높이에서 북쪽으로 망원
    { key: 'yongo', name: '연세로의 연고전 현수막', note: '「제2백양로의 파란물결」, 신촌 상점들이 건 응원 현수막', photo: '1997년 9월 · 연세춘추', file: 'docs/compare/yongo_banner_photo.jpg', size: [1004, 574], t: 5.5, season: 'september',
      cam: () => { const h = ground(-95.35, -785) + 1.6; return { x: -95.35, y: -785, h, tx: -92.14, ty: -685, th: h + 4.52, fov: 9.02 }; } },
  ];
  seg.compare = {
    files: Object.fromEntries(CMP.map((c) => [c.key, c.file])),
    async init(arg) {
      this.list = arg?.only ? CMP.filter((c) => arg.only.includes(c.key)) : CMP;
      let t = 0;
      for (const c of this.list) { c.t0 = t; t += c.t; }
      this.n = Math.round(t * FPS);
      this.k = -1;
      toBird();
      hud('none');
    },
    // 사진 · 창의 자리(1920 × 1080 의 화소): 사진의 비율로, 두 칸에 같은 크기
    rects(c) {
      const a = c.size[0] / c.size[1], bw = 860, bh = 670;
      const w = Math.round(Math.min(bw, bh * a)), h = Math.round(w / a), cy = 478;
      return { photo: { x: 500 - w / 2, y: cy - h / 2, w, h }, win: { x: 1420 - w / 2, y: cy - h / 2, w, h } };
    },
    async stage(k) {
      const c = this.list[k];
      I.clear();
      await season(c.season ?? 'summer');
      const q = c.cam();
      await ensure(q.tx, q.ty);
      await ensure(q.x, q.y);
      const r = (this.r = this.rects(c));
      // 창 안에 사진의 화면이 들어가게: 창을 온 화면으로 삼고 캔버스가 그 둘레까지 그린다
      cam.aspect = r.win.w / r.win.h;
      cam.setViewOffset(r.win.w, r.win.h, -r.win.x, -r.win.y, 1920, 1080);
      delete cam.near;
      if (c.near) Object.defineProperty(cam, 'near', { get: () => c.near, set: () => {}, configurable: true });
      else cam.near = 1;
      birdCam(q.x, q.y, q.h, q.tx, q.ty, q.th, q.fov);
      settle(45);
    },
    async step(i, t) {
      let k = this.list.findIndex((c) => t < c.t0 + c.t);
      if (k < 0) k = this.list.length - 1;
      if (k !== this.k) { this.k = k; await this.stage(k); }
      const c = this.list[k], r = this.r, u = t - c.t0;
      step();
      const o = { slide: 0, fade: 0.01 };
      const put = (e, q, b = 8) => { e.style.left = `${q.x - b}px`; e.style.top = `${q.y - b}px`; e.style.width = `${q.w}px`; e.style.height = `${q.h}px`; };
      put(show('win', 'cmp-win', '', t, 0, 1e9, o), r.win);
      const ph = show('ph' + k, 'cmp-photo', '', t, c.t0, c.t0 + c.t, o);
      if (!ph.style.backgroundImage) ph.style.backgroundImage = `url(${this.data[c.key]})`;
      put(ph, r.photo);
      const lab = (id, html, x) => { const e = show(id + k, 'cmp-lab', html, t, c.t0, c.t0 + c.t, o); e.style.left = `${x}px`; e.style.top = `${r.win.y + r.win.h + 26}px`; };
      lab('lp', `<b>사진</b>${c.photo}`, 500);
      lab('lg', '<b>게임</b>같은 시점', 1420);
      show('nm' + k, 'cmp-name', `${c.name}${c.note ? `<small>${c.note}</small>` : ''}`, t, c.t0, c.t0 + c.t, o);
      show('chip', 'chip', '사진과 게임', t, 0, 1e9, o);
      // 바뀌는 순간은 어둡게 덮음
      const e = show('cover', 'cover', '', 0, 0, 1, o);
      e.style.opacity = Math.max(0, 1 - Math.min(u, c.t - u) / 0.22).toFixed(3);
      return { mark: u < DT ? c.key : undefined, note: c.key };
    },
  };

  // ---------------------------------------------------------------- 폰 화면: 터치 조작으로 걷기 (?touch)
  // 폰의 화면 요소(왼쪽 아래의 스틱, 폰용 버튼)로 띄운 게임을 0.78 배로 줄여 폰 모양의 틀 안에 두고, 손가락 둘을 흉내
  // 낸다: 왼쪽 엄지가 스틱을 밀어 걷다가 끝까지 밀어 뛰고(web/src/touch.js), 오른쪽 손가락이 화면을 끌어 둘러본다
  const PHONE = { s: 0.78, oy: 0.4 };                                // 줄인 비, 줄이는 중심의 높이(화면 높이의 비)
  seg.phone = {
    n: Math.round(8.2 * FPS),
    query: '?touch',
    async init() {
      try { localStorage.removeItem('y97-stamps'); } catch { /* 저장을 못 쓰는 곳 */ }
      await toWalk('p11');
      y.ui.collected.clear();
      y.ui.updateStamps();
      hud('#toast, #birdpins, #tourbar, #birdbar { display: none !important; }');
      const n = ROAD, at = (s) => [-76.3 + n[0] * s, -318 + n[1] * s];
      await ensure(...at(110));
      pl.teleport(...at(96), null);                                  // 백양로 동쪽 보도, 활천대 앞
      pl.heading = Math.atan2(n[0], -n[1]);
      pl.actor.holder.rotation.y = pl.heading;
      // 게임(body)만 줄이고 자막 층은 그 밖에 둠
      const iv = $('#iv');
      document.documentElement.appendChild(iv);
      document.documentElement.style.background = '#0b1020';
      document.body.style.transformOrigin = `50% ${PHONE.oy * 100}%`;
      document.body.style.transform = `scale(${PHONE.s})`;
      const fcss = document.createElement('style');
      fcss.textContent = `.ivfinger { position: fixed; z-index: 2147483000; width: 58px; height: 58px; margin: -29px 0 0 -29px; border-radius: 50%; pointer-events: none;
        background: rgba(255,255,255,.38); border: 3px solid rgba(255,255,255,.9); box-shadow: 0 2px 10px rgba(0,0,0,.35); display: none; }
        #iv .phone { border: 30px solid #0d0f14; border-radius: 74px; box-shadow: 0 0 0 4000px #0b1020, 0 0 0 3px #3a3f4a inset; box-sizing: content-box; }
        #iv .phone::before { content: ""; position: absolute; left: -22px; top: 50%; width: 10px; height: 10px; margin-top: -5px; border-radius: 50%; background: #2a2e38; }`;
      document.head.appendChild(fcss);
      this.fingers = [0, 1].map(() => { const e = document.createElement('div'); e.className = 'ivfinger'; document.body.appendChild(e); return e; });
      this.dom = y.renderer.domElement;
      settle(75);
    },
    // k 번째 손가락을 화면 (x, y) 에 대거나(type: pointerdown · pointermove) 뗌(pointerup)
    touch(k, type, x, yy) {
      this.dom.dispatchEvent(new PointerEvent(type, { pointerId: 41 + k, pointerType: 'touch', isPrimary: k === 0, clientX: x, clientY: yy, bubbles: true, cancelable: true }));
      const e = this.fingers[k];
      e.style.display = type === 'pointerup' ? 'none' : 'block';
      e.style.left = `${x}px`; e.style.top = `${yy}px`;
    },
    step(i, t) {
      // 왼쪽 엄지: 0.7 초에 대고 위로 밀어 걷다가(26 px), 3 초부터 끝까지(50 px) 밀어 뜀
      const sx = 196, sy = 520;
      if (t >= 0.7 && !this.a) { this.a = 1; this.touch(0, 'pointerdown', sx, sy); }
      if (this.a === 1) this.touch(0, 'pointermove', sx + 4 * smooth((t - 3) / 0.8), sy - lerp(26 * smooth((t - 0.7) / 0.5), 52, smooth((t - 3) / 0.6)));
      // 오른쪽 손가락: 4.2 초에 대고 왼쪽으로 천천히 끌어 둘러봄
      const cx = 940 - 190 * smooth((t - 4.4) / 2.6), cy = 330 - 24 * smooth((t - 4.4) / 2.6);
      if (t >= 4.2 && !this.b) { this.b = 1; this.touch(1, 'pointerdown', cx, cy); }
      else if (this.b === 1 && t < 7.4) this.touch(1, 'pointermove', cx, cy);
      else if (this.b === 1) { this.b = 2; this.touch(1, 'pointerup', cx, cy); }
      if (i === this.n - 1 && this.a === 1) { this.a = 2; this.touch(0, 'pointerup', sx, sy); }
      step();
      const o = { slide: 0, fade: 0.01 }, S = PHONE.s, W = 1920, H = 1080, oy = PHONE.oy * H;
      const e = show('phone', 'phone', '', 1, 0, 9, o);
      e.style.left = `${W / 2 - W * S / 2 - 30}px`; e.style.top = `${oy - oy * S - 30}px`; e.style.width = `${W * S}px`; e.style.height = `${H * S}px`;
      line('p', '설치 없이 <i>폰과 PC의 브라우저</i>에서 · 폰에서는 터치로 걷습니다', t, 0.4, 999).style.bottom = '22px';
    },
  };

  // ---------------------------------------------------------------- 참고한 자료의 양 · 출처 · 제보 · Thanks to
  // 캠퍼스 위를 천천히 도는 화면 위에 글. 숫자는 README 「고증」의 통계와 같게 둔다(고치면 함께 고침)
  const STATS = { total: 341, gb: 4.6, repo: [286, 69], aerial: [34, 4.3], maps: [9, 21, 190] };
  const PAGES = [
    { t: 12.5, chip: '고증에 참고한 자료', html: (n, g) => `<h1>사진과 지도 <i>${n}점</i>, 약 <i>${g} GB</i></h1>
      <ul>
        <li><b>저장소의 사진 ${STATS.repo[0]}장 · ${STATS.repo[1]} MB</b><small>재상봉 기념문집 · 옛 학교 홈페이지 · 연세춘추 · 공개 라이선스 사진</small></li>
        <li><b>항공사진 ${STATS.aerial[0]}장 · 약 ${STATS.aerial[1]} GB</b><small>국토지리정보원 1996 ~ 1999년 촬영분 (보며 측정만 함)</small></li>
        <li><b>1:5,000 수치지형도 ${STATS.maps[0]}도엽 ${STATS.maps[1]}판 · 약 ${STATS.maps[2]} MB</b><small>보며 측정만 함</small></li>
        <li><b>로드뷰 · 스카이뷰 · 거리뷰</b><small>카카오맵 2008 ~ 2011년, 네이버 2010년 촬영분을 화면으로 보며 측정</small></li>
      </ul>` },
    { t: 10.5, chip: '자료 출처', html: () => `<div class="cols">
        <div><h2>사진 · 기록</h2>연세대학교 재상봉 25주년 기념문집 (2019 ~ 2026년)<br>2026년 문집 「응답하라 1997!」<br>연세대학교 기록관 · 연세동문회보 · 연세춘추<br>교육97 김연희 · 상경97 김태봉 동문<br>1996 ~ 2000년의 연세대학교 홈페이지 (웨이백 머신)<br>서울연구원 「사진으로 본 서울」 · Wikimedia Commons<br>동문들이 보내 준 사진과 기억</div>
        <div><h2>측정 · 지도</h2>국토지리정보원 국토정보플랫폼<br>카카오맵 로드뷰 · 스카이뷰, 네이버 거리뷰<br>OpenStreetMap · Copernicus DEM
          <h2 style="margin-top:26px">3D 모형 · 움직임</h2>Poly Haven · Quaternius<br>Blender Human Base Meshes<br>100STYLE · ACCAD · CMU 모션 캡처<br>three.js · Ultra Water</div>
      </div><p class="foot">파일마다의 출처는 게임의 「자료 출처 · 고마운 분들」 창과 GitHub 저장소의 README · reference 폴더에 있습니다</p>` },
    { t: 9, chip: '자료 제보', html: () => `<h1>1997년과 <i>다른 곳</i>을 알려 주세요</h1><p>기억나는 모습이나 사진과 함께 보내 주시면 하나씩 확인해서 고칩니다</p>
      <ul>
        <li><b>게임 안 쪽지</b><small>다른 곳 앞에서 <span class="key">N</span> 키나 「쪽지」 버튼으로 그 자리에 붙이기</small></li>
        <li><b>메일</b><small>benelog@gmail.com</small></li>
        <li><b>GitHub 이슈</b><small>github.com/yonsei-reunion/campus-1997/issues</small></li>
      </ul>` },
    { t: 6, mid: true, html: () => `<h2 style="margin-top:0">Thanks to</h2><p>사진과 기억을 나눠 주신<br>아카라카북클럽(ABC) 회원 여러분</p><h2>Special Thanks to</h2><p>이중윤</p>` },
    { t: 7.5, end: true, html: () => '' },
  ];
  seg.info = {
    async init(arg) {
      this.list = arg?.only ? PAGES.filter((_, k) => arg.only.includes(k)) : PAGES;
      let t = 0;
      for (const p of this.list) { p.t0 = t; t += p.t; }
      this.n = Math.round(t * FPS);
      toBird();
      hud('none');
      this.at(0);
      settle(60);
    },
    at(t) {
      // 백양로 위를 남쪽에서 북쪽으로 천천히, 조금씩 돌며
      const u = t / (this.n / FPS), a = lerp(-1.95, -1.25, u), R = lerp(430, 360, u), cx = -20, cy = 0;
      birdCam(cx + Math.cos(a) * R, cy + Math.sin(a) * R, lerp(250, 200, u), cx, cy + 40, 40, 40);
    },
    step(i, t) {
      this.at(t);
      step();
      const T = this.n / FPS;
      const last = this.list[this.list.length - 1];
      // 끝 화면에서는 어둠을 걷음
      const sh = show('shade', 'shade', '', t, 0, 1e9, { slide: 0, fade: 0.01 });
      sh.style.opacity = last.end ? lerp(1, 0.35, smooth((t - last.t0 + 0.4) / 1.2)).toFixed(3) : '1';
      this.list.forEach((p, k) => {
        if (p.end) {
          show('end', 'title end', '<b>신촌 캠퍼스 1997</b><span>1997년의 연세대학교를 다시 걷습니다 · 설치 없이 폰과 PC의 브라우저에서</span><small>yonsei-1997.benelog.net</small>', t, p.t0 + 0.3, T + 9, { fade: 0.6 });
          return;
        }
        if (p.chip) show('chip' + k, 'chip', p.chip, t, p.t0 + 0.15, p.t0 + p.t - 0.15, { slide: 0 });
        let html = p.html(STATS.total, STATS.gb.toFixed(1));
        const e = show('pg' + k, p.mid ? 'pg mid' : 'pg', html, t, p.t0 + 0.2, p.t0 + p.t - 0.2, { fade: 0.45 });
        if (k === 0 && p.chip === '고증에 참고한 자료') {
          // 숫자가 올라감
          const q = smooth((t - p.t0 - 0.4) / 1.8), is = e.querySelectorAll('h1 i');
          if (is.length === 2) { is[0].textContent = `${Math.round(STATS.total * q)}점`; is[1].textContent = `${(STATS.gb * q).toFixed(1)} GB`; }
        }
        // 목록은 한 줄씩
        e.querySelectorAll('li').forEach((li, j) => {
          const q = smooth((t - p.t0 - 1.0 - j * 0.7) / 0.45);
          li.style.opacity = q.toFixed(3);
          li.style.transform = `translateY(${((1 - q) * 14).toFixed(1)}px)`;
        });
      });
      // (끝 화면에 들어서는 때: intro_video.py 의 짧은 판이 여기부터 씀)
      const was = this.ended;
      this.ended = !!last.end && t >= last.t0;
      return { mark: this.ended && !was ? 'end' : undefined };
    },
  };
})();
