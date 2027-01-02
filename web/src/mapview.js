// 1997년 캠퍼스와 신촌 거리의 지도 한 장: 웹 지도처럼 끌기 · 휠 · 두 손가락 · 단추로 보고, 장소를 찾고, 누른 자리를 고른다.
// 첫 페이지의 「지도」 탭(src/maptab.js)과 게임의 지도(M: src/ui.js)가 함께 쓴다. three 를 읽지 않는다.
// - 자료는 빌드 때 뽑은 virtual:web-map(tools/webmap.mjs). 서문 밖 · 동문 · 무악학사 · 신촌 로터리까지 게임의 땅 전체
// - 이름표(추억 카드의 자리 · 건물 · 실내 · 신촌의 가게)나 땅을 누르면 pick 을 부른다. 걸을 수 없는 곳은 게임과 같은 셈
//   (src/walkarea.js)으로 가까운 길로 옮기거나 stuck 으로 알린다
// - 땅 · 건물은 보이는 곳보다 넓은 캔버스에 미리 그려 두고, 끄는 동안은 그것을 옮기기만 한다. 이름표는 배율마다 자리를 한 번
//   정한다(앞선 것부터. 추억 카드의 자리가 아닌 건물의 이름은 확대했을 때)
import './mapview.css';
import { closestOnSegment, pointInPoly } from './plane.js';
import { hallsOf, groundName } from './places.js';
import { WalkArea } from './walkarea.js';
import { INDOOR_LIST } from './games.js';

// ------------------------------------------------------------------ 모양
const C = {
  lawn: '#dcebc9', wood: '#cce2b6', earth: '#efe5cd', town: '#f4f1ea', pave: '#f7f5f0', road: '#ffffff', edge: '#d3cec3', big: '#ffeeb0', bigEdge: '#e9c978',
  water: '#a9d3f2', house: '#e6e1d8', houseEdge: '#d2cbbf', hall: '#ead9bd', hallEdge: '#c9b28a', med: '#f2d9d4', medEdge: '#d9ada5', store: '#d9dff0', storeEdge: '#aab5d6',
  rail: '#8b8f98', line2: '#1ea84b', zebra: '#ded8ca', text: '#2c3440', road_text: '#8a7a50',
};
// 이름표의 갈래: [바탕색, 그림(24 × 24 의 SVG 길), 카드에 적는 말]
export const KINDS = {
  star: ['#b5195c', 'M12 4l2.4 5 5.4.7-4 3.8 1 5.5-4.8-2.7L7.200 19l1-5.500-4-3.800 5.400-.7z', '캠퍼스 명소'],
  hall: ['#5b78b0', 'M5 19V9l7-4 7 4v10h-5v-5h-4v5z', '캠퍼스 건물'],
  book: ['#8a6a3f', 'M4 6c3-1 6-.6 8 1 2-1.600 5-2 8-1v12c-3-1-6-.6-8 1-2-1.600-5-2-8-1z', '책이 있는 곳'],
  med: ['#d6604d', 'M10 5h4v5h5v4h-5v5h-4v-5H5v-4h5z', '의료원'],
  home: ['#7d8a5c', 'M4 12l8-7 8 7h-2v7H6v-7z', '기숙사 · 사택'],
  sport: ['#e08a1e', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 2.200v11.600A6 6 0 0 1 11 6.200zm2 0a6 6 0 0 1 0 11.600z', '운동하는 곳'],
  tree: ['#4b9440', 'M12 3l6 8h-3l4 6h-5.500v4h-3v-4H5l4-6H6z', '숲 · 나무'],
  gate: ['#143c8c', 'M4 5h16v3h-2v11h-3V8H9v11H6V8H4z', '문'],
  church: ['#7a5ea8', 'M11 3h2v3h3v2h-3v3l5 3v6h-4v-4h-4v4H6v-6l5-3V8H8V6h3z', '교회 · 예배당'],
  shop: ['#4668c4', 'M6 8h3a3 3 0 0 1 6 0h3l1 11H5zm4.500 0h3a1.500 1.500 0 0 0-3 0z', '신촌의 가게'],
  cafe: ['#a0693a', 'M5 7h12v2h2a2 2 0 0 1 0 6h-2.300A5 5 0 0 1 12 18h-2a5 5 0 0 1-5-5zm12 4v2h1.500a1 1 0 0 0 0-2z', '다방'],
  game: ['#6a4fc0', 'M7 8h10a5 5 0 0 1 0 9c-1.500 0-2.500-1-3.500-2h-3c-1 1-2 2-3.500 2a5 5 0 0 1 0-9zm0 2v1.500H5.500v1.500H7V14.500h1.500V13H10v-1.500H8.500V10z', '놀 곳'],
  music: ['#c0397a', 'M9 5l10-2v12a3 3 0 1 1-2-2.800V7l-6 1.200V17a3 3 0 1 1-2-2.800z', '레코드 가게'],
  rail: ['#6b7280', 'M7 4h10a2 2 0 0 1 2 2v8a3 3 0 0 1-3 3l2 3h-2.500l-1.300-2H9.800l-1.300 2H6l2-3a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2zm0 3v4h10V7z', '기차역'],
  subway: ['#1ea84b', '', '지하철역'],
};
// 이름 → 갈래 (여기 없으면 건물)
const KIND_OF = [
  [/신촌역/, 'subway'], [/^(정문|서문|동문|북문)$/, 'gate'], [/루스채플/, 'church'], [/도서관$/, 'book'],
  [/의과대학|의료원|병원|진료소|의학|병동|간호|치과|제중관/, 'med'], [/학사( .*)?$|사택|총장공관|행란사/, 'home'],
  [/농구장|족구장|운동장|체육관/, 'sport'], [/청송대|미친나무/, 'tree'], [/백화점|금강제화|홍익문고|외환은행/, 'shop'],
  [/백양로|독수리상|활천대|동상|흉상|게시판|노천극장|음대 계단|정자각|광혜원|천문대|신촌 로터리/, 'star'],
];
const kindOf = (name) => KIND_OF.find(([re]) => re.test(name))?.[1] ?? 'hall';
// 이름표가 붐빌 때 먼저 자리를 얻는 곳
const FIRST = ['정문', '중앙도서관', '학생회관', '언더우드관', '대강당', '독수리상', '백주년기념관', '노천극장', '신촌역 (2호선)', '신촌 로터리', '상대신관', '백양로',
  '그레이스백화점', '그랜드백화점', '오늘의 책', '독수리다방'];
// 실내가 있는 곳: INDOOR_LIST 의 key → 지도의 이름
const INDOOR = { subway: '신촌역 (2호선)', library: '중앙도서관', auditorium: '대강당', union: '학생회관' };
// 위쪽 단추의 화면: [이름, x0, y0, x1, y1] (캠퍼스 좌표)
export const VIEWS = {
  campus: ['캠퍼스', -320, -450, 400, 520], town: ['신촌 거리', -270, -1060, 110, -440], west: ['서문 밖', -650, -290, -330, 50],
  east: ['동문 · 기숙사', 420, 60, 780, 370], north: ['북문 · 무악학사', -90, 840, 300, 1260], all: ['전체', -660, -1150, 770, 1270],
};
const NAMES = 0.62;                  // 건물 이름이 나오는 배율
const MIN = 0.16, MAX = 9;          // 화면 1 px 에 대한 배율(px/m)
const PAD = 0.3;                    // 미리 그려 두는 둘레(화면의 몫)
const FONT = "'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', system-ui, sans-serif";

// 0.1 m 정수의 차이들(tools/webmap.mjs pack) → [[x, y], …]
export function unpack(a) {
  const out = [];
  for (let i = 0, x = 0, y = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; out.push([x / 10, y / 10]); }
  return out;
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// box: 지도가 들어갈 빈 상자(.map-box). 단추 · 찾는 칸은 여기서 만든다
//   pick(s): 고른 곳 { x, y(핀 자리), name, kind, poi, stuck(걸을 수 없음), moved(가까운 길로 옮김), spot: { x, y, yaw } }
//   over(g, { toX, toY }): 이름표 위에 더 그릴 것, mark(poi): 그 이름표에 금색 점(모은 스탬프), me: 내 자리로 가는 단추를 둠
export async function createMap(box, { pick, over = null, mark = null, me = false }) {
  const D = (await import('virtual:web-map')).default;
  box.textContent = '';
  const cv = box.appendChild(el('canvas', 'map-canvas')), cx = cv.getContext('2d');
  cv.tabIndex = 0; cv.setAttribute('role', 'application');
  cv.setAttribute('aria-label', '1997년 캠퍼스와 신촌 거리의 지도. 방향키로 옮기고 + − 로 확대 · 축소해요');
  const button = (parent, cls, text, label, fn) => {
    const b = parent.appendChild(el('button', cls, text));
    b.type = 'button'; if (label) { b.setAttribute('aria-label', label); b.title = label; }
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    return b;
  };
  const top = box.appendChild(el('div', 'map-top')), search = top.appendChild(el('div', 'map-search'));
  const find = search.appendChild(Object.assign(el('input'), { type: 'search', placeholder: '장소 찾기', autocomplete: 'off' })), found = search.appendChild(el('ul', 'map-found'));
  find.setAttribute('aria-label', '장소 찾기'); found.hidden = true;
  const chips = top.appendChild(el('div', 'map-chips'));
  for (const [k, [name]] of Object.entries(VIEWS)) button(chips, '', name, null, () => fly(fit(k)));
  const zoom = box.appendChild(el('div', 'map-zoom'));
  button(zoom, 'zoom-in', '+', '확대', () => zoomBtn(1.7));
  button(zoom, 'zoom-out', '−', '축소', () => zoomBtn(1 / 1.7));
  if (me) button(zoom, 'zoom-me', '◎', '지금 있는 곳', () => { if (here) fly({ x: here.x, y: here.y, s: Math.max(1.2, V.s) }); });
  const bar = box.appendChild(el('div', 'map-scale'));
  bar.setAttribute('aria-hidden', 'true');
  let here = null;                 // 걷는 사람 { x, y, yaw } (게임)

  // ---------------------------------------------------------------- 자료 → 그릴 길 (북쪽이 위: y 를 뒤집어 둠)
  const add = (path, pts, close = true) => { pts.forEach(([x, y], i) => (i ? path.lineTo(x, -y) : path.moveTo(x, -y))); if (close) path.closePath(); return path; };
  const shape = (list) => list.reduce((p, a) => add(p, unpack(a)), new Path2D());
  const line = (a) => add(new Path2D(), unpack(a), false);
  const ground = Object.fromEntries(Object.entries(D.ground).map(([k, v]) => [k, shape(v)]));
  const { open, holes, limit } = D;
  // 성산로 남쪽의 동네: 연석의 선을 두 끝에서 길이 가던 쪽(북동: 동문 조각의 남쪽을 지나, 북서)으로 늘려서
  const south = add(new Path2D(), [...limit, [775, 139], [12775, 11600], [12775, -9000], [-12000, -9000], [limit[0][0] - 11000, limit[0][1] + 12100]]);
  const streets = [...open, ...holes].reduce((p, a) => add(p, a), new Path2D());
  const roads = D.roads.map((r) => ({ ...r, path: line(r.pts), line: unpack(r.pts) }));
  const halls = hallsOf({ buildings: D.halls.map(([name, , fp]) => ({ name, footprint: unpack(fp) })) });
  const hallShape = [0, 1].map((m) => shape(D.halls.filter((h) => h[1] === m).map((h) => h[2])));
  const houses = shape(D.houses), stores = shape(D.stores), church = shape([D.church]), zebra = shape(D.zebra), steps = D.steps.map((s) => ({ w: s.w, path: line(s.pts) }));
  const rails = D.rail.map(line), subway = line(D.subway), stream = line(D.stream), pond = shape([D.pond]), pitch = D.pitch.map(line), axis = unpack(D.axis);

  const area = new WalkArea({ town: { limit }, walk_open: open, walk_holes: holes, spawn: D.spawn, terrain: D.terrain }, (x, y) => [x, y]);
  const indoorOf = new Map(INDOOR_LIST.map(([key, name]) => [INDOOR[key] ?? name, key]));
  // 이름표: 추억 카드의 자리, 이름 있는 건물 · 곳, 그 밖(webmap.mjs extra: 출발할 곳의 목록에 없어 좌표로 감)
  const seen = new Set(), pois = [];
  for (const [list, rank] of [[D.spots, 1], [D.extra, 2], [D.markers, 3]]) {
    for (const p of list) {
      if (seen.has(p.name)) continue;
      seen.add(p.name);
      const first = FIRST.indexOf(p.name);
      pois.push({ ...p, kind: p.kind ?? kindOf(p.name), listed: list !== D.extra, indoor: p.indoor ?? indoorOf.get(p.name) ?? null,
        rank: first >= 0 ? first / 100 : rank });
    }
  }
  pois.sort((a, b) => a.rank - b.rank);
  const icons = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v[1] && new Path2D(v[1])]));

  // 길 이름(1997년의 이름: 고증 4.10 「길 이름」). 선의 몫 f 의 자리에 그 기울기로, 서 있는 길은 글자를 세로로 쌓아서
  const along = (pts, f) => {
    const seg = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]));
    let d = seg.reduce((a, b) => a + b, 0) * f, i = 0;
    while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
    const [a, b] = [pts[i], pts[i + 1]], t = d / (seg[i] || 1);
    let ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, ang };
  };
  const arm = (w, west) => roads.find((r) => Math.abs(r.w - w) < 0.1 && (west === undefined || (r.line.at(-1)[0] < r.line[0][0]) === west))?.line;
  const roadNames = [['성산로', roads[0].line, [0.22, 0.47, 0.74]], ['양화로', arm(28, true), [0.55]], ['신촌로', arm(28, false), [0.5]], ['신촌로', arm(17, true) ?? arm(17.1, true), [0.5]],
    ['서강로', arm(15.5), [0.6]], ['신촌 거리', roads.findLast((r) => r.w === 13)?.line, [0.3, 0.72]]].filter((r) => r[1]).flatMap(([t, pts, fs]) => fs.map((f) => ({ t, ...along(pts, f) })));

  // ---------------------------------------------------------------- 보는 곳: 가운데 (x, y) 와 배율 s (px/m)
  let W = 0, H = 0, dpr = 1, raf = 0, settle = 0, anim = 0;
  const V = { x: 0, y: 0, s: 0.7 };
  const toX = (x) => W / 2 + (x - V.x) * V.s, toY = (y) => H / 2 - (y - V.y) * V.s;
  const fromPx = (u, v) => [V.x + (u - W / 2) / V.s, V.y - (v - H / 2) / V.s];
  const bound = () => { V.s = Math.min(MAX, Math.max(MIN, V.s)); V.x = Math.min(740, Math.max(-640, V.x)); V.y = Math.min(1250, Math.max(-1150, V.y)); };
  const fit = (key) => { const [, x0, y0, x1, y1] = VIEWS[key]; return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, s: Math.min(W / (x1 - x0), H / (y1 - y0)) }; };
  const draw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); };
  const zoomAt = (u, v, f) => {
    const [x, y] = fromPx(u, v);
    V.s = Math.min(MAX, Math.max(MIN, V.s * f));
    V.x = x - (u - W / 2) / V.s; V.y = y + (v - H / 2) / V.s;
    bound(); draw();
  };
  // (단추로 옮겨 가기: 0.35초에 걸쳐. 움직임을 줄이라는 설정이면 바로)
  const fly = (to) => {
    cancelAnimationFrame(anim);
    const from = { ...V }, t0 = performance.now(), ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 350;
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - k) ** 3;
      V.x = from.x + (to.x - from.x) * e; V.y = from.y + (to.y - from.y) * e; V.s = from.s * (to.s / from.s) ** e;
      bound(); paint();
      if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  };

  // ---------------------------------------------------------------- 땅과 건물
  const base = document.createElement('canvas'), bx = base.getContext('2d'), B = { x: 0, y: 0, s: 0, w: 0, h: 0 };
  function paintBase() {
    const w = Math.round(W * (1 + PAD * 2)), h = Math.round(H * (1 + PAD * 2)), s = V.s;
    if (base.width !== Math.round(w * dpr) || base.height !== Math.round(h * dpr)) { base.width = Math.round(w * dpr); base.height = Math.round(h * dpr); }
    Object.assign(B, { x: V.x, y: V.y, s, w, h });
    const g = bx, px = 1 / s;                 // px: 화면 1 px 의 폭(m)
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = C.lawn; g.fillRect(0, 0, base.width, base.height);
    g.setTransform(s * dpr, 0, 0, s * dpr, (w / 2 - V.x * s) * dpr, (h / 2 + V.y * s) * dpr);
    g.lineJoin = 'round'; g.lineCap = 'butt';
    const fill = (p, c) => { g.fillStyle = c; g.fill(p, 'evenodd'); };
    const edge = (p, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.stroke(p); };
    fill(south, C.town);
    fill(ground.wood, C.wood); fill(ground.earth, C.earth); fill(ground.city, C.town);
    for (const p of pitch) edge(p, '#fffaf0', 0.5);
    edge(stream, C.water, 1.9); fill(pond, C.water);
    edge(ground.pave, C.edge, 1.4 * px); fill(ground.pave, C.pave);
    edge(ground.road, C.edge, 1.8 * px); fill(ground.road, C.road);
    // 노천극장: 객석 · 마당
    const [tx, ty, rx, ry, seats, end] = D.theatre, e = end * Math.PI / 180;
    g.strokeStyle = C.edge; g.lineWidth = px;
    g.beginPath(); g.ellipse(tx, -ty, rx + seats, ry + seats, 0, -e, e); g.ellipse(tx, -ty, rx, ry, 0, e, -e, true); g.closePath(); g.fillStyle = '#e6d6b6'; g.fill(); g.stroke();
    g.beginPath(); g.ellipse(tx, -ty, rx, ry, 0, 0, 7); g.fillStyle = C.earth; g.fill(); g.stroke();
    // 정문 밖의 길: 걸을 수 있는 골목 · 보도, 그 위에 큰길의 차도
    edge(streets, C.edge, 1.8 * px); fill(streets, C.road);
    for (const r of roads) edge(r.path, r.main ? C.bigEdge : C.edge, r.w + 2 * px);
    for (const r of roads) edge(r.path, r.main ? C.big : C.road, r.w);
    const [ix, iy, ir] = D.island;
    g.beginPath(); g.arc(ix, -iy, ir, 0, 7); g.fillStyle = C.lawn; g.fill(); g.strokeStyle = C.bigEdge; g.lineWidth = px; g.stroke();
    if (s > 2.4) fill(zebra, C.zebra);
    if (s > 0.9) for (const t of steps) { g.setLineDash([0.35, 0.45]); edge(t.path, '#b9b1a2', t.w); g.setLineDash([]); }
    const [fx, fy, fr] = D.fountain;
    g.beginPath(); g.arc(fx, -fy, fr, 0, 7); g.fillStyle = C.water; g.fill();
    // 경의선: 검은 선 위의 흰 토막
    for (const r of rails) { edge(r, C.rail, Math.max(1.6, 3 * px)); g.setLineDash([7 * px, 7 * px]); edge(r, '#fff', Math.max(0.9, 1.6 * px)); g.setLineDash([]); }
    // 건물
    const hair = s > 0.45 ? px : 0.5 * px;
    fill(houses, C.house); edge(houses, C.houseEdge, hair);
    fill(church, '#dcd3ea'); edge(church, '#b5a5d0', px);
    fill(stores, C.store); edge(stores, C.storeEdge, px);
    hallShape.forEach((p, m) => { g.fillStyle = m ? C.med : C.hall; g.fill(p, 'nonzero'); edge(p, m ? C.medEdge : C.hallEdge, px); });
    g.globalAlpha = 0.75; edge(subway, C.line2, 5 * px); g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- 이름표
  // 배율마다 한 번: 앞선 것부터 오른쪽 · 왼쪽 · 아래 · 위의 빈 데에, 없으면 숨김(추억 카드의 자리는 그림만). 좌표는 땅에서의 px
  const L = { s: 0, put: [] };
  const wide = new Map(), width = (t, font) => { const k = font + t; if (!wide.has(k)) { cx.font = font; wide.set(k, cx.measureText(t).width); } return wide.get(k); };
  function layout() {
    L.s = V.s; L.put = [];
    const taken = [], free = (r) => !taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    if (V.s > 0.3) {
      for (const r of roadNames) {
        const n = r.t.length * 13 / 2, up = Math.abs(r.ang) > 1.1, a = up ? 8 : Math.abs(Math.cos(r.ang)) * n + 7, b = up ? n + 2 : Math.abs(Math.sin(r.ang)) * n + 7;
        taken.push([r.x * V.s - a, -r.y * V.s - b, r.x * V.s + a, -r.y * V.s + b]);
      }
    }
    // (먼저 적을 곳들은 그림의 자리부터 다 잡아 둠: 앞선 것의 이름이 뒤의 그림을 덮지 않게)
    const dots = new Map();
    for (const p of pois) {
      if (p.rank >= 1) break;
      const X = p.pos[0] * V.s, Y = -p.pos[1] * V.s, dot = [X - 11, Y - 11, X + 11, Y + 11];
      if (free(dot)) { taken.push(dot); dots.set(p, dot); }
    }
    for (const p of pois) {
      if (p.rank >= 3 && V.s < NAMES) continue;
      if (p.rank >= 1 && V.s < 0.26) continue;
      const big = p.rank < 1, R = big ? 11 : p.rank < 3 ? 10 : 8, font = `${big ? 700 : 600} ${big ? 13 : 12}px ${FONT}`, w = width(p.name, font), X = p.pos[0] * V.s, Y = -p.pos[1] * V.s;
      const dot = [X - R, Y - R, X + R, Y + R];
      if (big ? !dots.has(p) : !free(dot)) continue;
      const tries = [[X + R + 3, Y - 8, 'left'], [X - R - 3 - w, Y - 8, 'left'], [X - w / 2, Y + R + 1, 'left'], [X - w / 2, Y - R - 17, 'left']];
      const t = tries.find(([a, b]) => free([a - 2, b, a + w + 2, b + 16]));
      if (!t && p.rank >= 2) continue;
      if (!big) taken.push(dot);
      if (t) taken.push([t[0] - 2, t[1], t[0] + w + 2, t[1] + 16]);
      L.put.push({ p, R, font, w, tx: t ? t[0] - X : null, ty: t ? t[1] - Y : null });
    }
  }
  // (안으로 들어갈 수 있는 곳은 빨간 테두리, 추억 카드를 본 곳은 금색 점)
  function badge(g, { kind, indoor }, X, Y, R) {
    if (indoor) { g.beginPath(); g.arc(X, Y, R + 3, 0, 7); g.fillStyle = '#e02535'; g.fill(); }
    g.beginPath(); g.arc(X, Y, R, 0, 7); g.fillStyle = KINDS[kind][0]; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff';
    if (!icons[kind]) { g.font = `800 ${Math.round(R * 1.35)}px ${FONT}`; g.textAlign = 'center'; g.fillText('2', X, Y + R * 0.48); g.textAlign = 'left'; return; }
    const k = R * 1.5 / 24;
    g.save(); g.translate(X - 12 * k, Y - 12 * k); g.scale(k, k); g.fill(icons[kind], 'evenodd'); g.restore();
  }

  let sel = null;                   // 고른 곳(핀)
  function paint() {
    if (!W || !H) return;
    // 미리 그린 것이 화면을 덮지 못하거나 배율이 많이 달라졌으면 바로, 조금 달라졌으면 손을 뗀 뒤에 다시
    const k = V.s / B.s, out = Math.abs(V.x - B.x) * V.s > (B.w * k - W) / 2 || Math.abs(V.y - B.y) * V.s > (B.h * k - H) / 2;
    if (!B.s || out || k > 2 || k < 0.7 || B.w !== Math.round(W * (1 + PAD * 2))) paintBase();
    else if (V.s !== B.s) { clearTimeout(settle); settle = setTimeout(() => { paintBase(); draw(); }, 130); }
    const q = V.s / B.s;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(base, W / 2 + (B.x - V.x) * V.s - B.w * q / 2, H / 2 - (B.y - V.y) * V.s - B.h * q / 2, B.w * q, B.h * q);
    cx.lineJoin = 'round'; cx.textBaseline = 'alphabetic'; cx.textAlign = 'center';
    // 길 이름
    if (V.s > 0.3) {
      cx.font = `600 12px ${FONT}`; cx.strokeStyle = 'rgba(255, 255, 255, .9)'; cx.lineWidth = 3; cx.fillStyle = C.road_text;
      for (const r of roadNames) {
        const X = toX(r.x), Y = toY(r.y);
        if (X < -60 || Y < -60 || X > W + 60 || Y > H + 60) continue;
        cx.save(); cx.translate(X, Y);
        if (Math.abs(r.ang) > 1.1) [...r.t].forEach((c, i) => { const v = (i - (r.t.length - 1) / 2) * 14 + 4; cx.strokeText(c, 0, v); cx.fillText(c, 0, v); });
        else { cx.rotate(r.ang); cx.strokeText(r.t, 0, 4); cx.fillText(r.t, 0, 4); }
        cx.restore();
      }
    }
    cx.textAlign = 'left';
    if (L.s !== V.s) layout();
    for (const { p, R, font, w, tx, ty } of L.put) {
      const X = toX(p.pos[0]), Y = toY(p.pos[1]);
      if (X < -w - 20 || Y < -30 || X > W + w + 20 || Y > H + 30) continue;
      badge(cx, p, X, Y, R);
      if (mark?.(p)) { cx.beginPath(); cx.arc(X + R * 0.75, Y - R * 0.75, 4.5, 0, 7); cx.fillStyle = '#f2c230'; cx.fill(); cx.lineWidth = 1.5; cx.strokeStyle = '#fff'; cx.stroke(); }
      if (tx === null) continue;
      cx.font = font; cx.lineWidth = 3.5; cx.strokeStyle = 'rgba(255, 255, 255, .95)'; cx.fillStyle = p === sel?.poi ? '#d51528' : p.rank < 3 ? C.text : '#566072';
      cx.strokeText(p.name, X + tx, Y + ty + 12.5); cx.fillText(p.name, X + tx, Y + ty + 12.5);
    }
    over?.(cx, { toX, toY });
    if (here) meAt(toX(here.x), toY(here.y));
    if (sel) pinAt(toX(sel.x), toY(sel.y));
    scale();
  }
  function pinAt(X, Y) {
    cx.fillStyle = 'rgba(0, 0, 0, .22)'; cx.beginPath(); cx.ellipse(X, Y, 7, 3, 0, 0, 7); cx.fill();
    cx.save(); cx.translate(X, Y);
    cx.beginPath(); cx.moveTo(0, 0); cx.bezierCurveTo(-4, -10, -14, -16, -14, -27); cx.arc(0, -27, 14, Math.PI, 0); cx.bezierCurveTo(14, -16, 4, -10, 0, 0);
    cx.fillStyle = sel.stuck ? '#7b828d' : '#e02535'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = '#fff'; cx.stroke();
    cx.beginPath(); cx.arc(0, -27, 5.5, 0, 7); cx.fillStyle = '#fff'; cx.fill();
    cx.restore();
  }
  // 걷는 사람: 파란 점과 보는 쪽(yaw: 0 이 북쪽, 시계 반대쪽이 +)
  function meAt(X, Y) {
    cx.save(); cx.translate(X, Y); cx.rotate(-here.yaw);
    cx.beginPath(); cx.moveTo(0, -21); cx.lineTo(8, -8); cx.lineTo(-8, -8); cx.closePath(); cx.fillStyle = '#1668e3'; cx.fill();
    cx.beginPath(); cx.arc(0, 0, 9, 0, 7); cx.fill(); cx.lineWidth = 3; cx.strokeStyle = '#fff'; cx.stroke();
    cx.restore();
  }
  function scale() {
    const m = [5, 10, 20, 50, 100, 200, 500].find((v) => v * V.s >= 46) ?? 500;
    bar.style.width = `${Math.round(m * V.s)}px`;
    if (bar.textContent !== `${m}m`) bar.textContent = `${m}m`;
  }

  // ---------------------------------------------------------------- 고르기
  const nameAt = (x, y) => {
    const near = D.spots.filter((l) => l.r && Math.hypot(l.pos[0] - x, l.pos[1] - y) < l.r).sort((a, b) => Math.hypot(a.pos[0] - x, a.pos[1] - y) - Math.hypot(b.pos[0] - x, b.pos[1] - y))[0];
    if (near) return near.name;
    const road = axis.some((b, i) => i && closestOnSegment(x, y, ...axis[i - 1], ...b)[2] < 10);
    return groundName({ walk_open: open, markers: D.markers }, halls, x, y, road);
  };
  // 이름표를 고름: 세울 자리는 문 앞(stand)이나 그 자리에서 가장 가까운 걸을 수 있는 곳, 그곳을 보고
  const facing = (x, y, [px, py]) => (Math.hypot(px - x, py - y) > 1.5 ? Math.atan2(-(px - x), py - y) : null);
  function pickPoi(p) {
    let stuck = false;
    const [x, y] = area.landAt(...(p.stand ?? p.pos), () => { stuck = true; });
    choose({ x: p.pos[0], y: p.pos[1], name: p.name, kind: p.kind, poi: p, stuck: stuck && !p.listed, spot: { x, y, yaw: facing(x, y, p.pos) } });
  }
  function pickAt(x0, y0) {
    let stuck = false;
    const [x, y] = area.landAt(x0, y0, () => { stuck = true; });
    if (stuck) choose({ x: x0, y: y0, name: '걸어갈 수 없는 곳', stuck });
    else choose({ x, y, name: nameAt(x, y), moved: Math.hypot(x - x0, y - y0) > 3, spot: { x, y, yaw: null } });
  }
  function choose(s) { sel = s; draw(); pick(s); }
  function pickPx(u, v) {
    // 그림 · 이름을 누른 것(위에 그린 것이 뒤에 있으므로 뒤에서부터), 이름 있는 건물 안, 그 밖의 땅
    const hit = L.put.findLast(({ p, R, w, tx, ty }) => {
      const dx = u - toX(p.pos[0]), dy = v - toY(p.pos[1]);
      return Math.hypot(dx, dy) < R + 4 || (tx !== null && dx > tx - 2 && dx < tx + w + 2 && dy > ty - 1 && dy < ty + 17);
    });
    if (hit) { pickPoi(hit.p); return; }
    const [x, y] = fromPx(u, v), hall = halls.find((h) => pointInPoly(x, y, h.footprint)), p = hall && pois.find((q) => q.name === hall.name);
    if (p) pickPoi(p); else pickAt(x, y);
  }
  // ---------------------------------------------------------------- 손 · 마우스 · 키
  const ptrs = new Map(), at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let moved = 0, pinch = 0;
  cv.addEventListener('wheel', (e) => { e.preventDefault(); cancelAnimationFrame(anim); zoomAt(...at(e), Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0018))); }, { passive: false });
  cv.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    cancelAnimationFrame(anim);
    ptrs.set(e.pointerId, at(e));
    try { cv.setPointerCapture(e.pointerId); } catch { /* (흉내 낸 이벤트) */ }
    if (ptrs.size === 1) moved = 0; else { const [p, q] = [...ptrs.values()]; pinch = Math.hypot(p[0] - q[0], p[1] - q[1]); moved = 99; }
  });
  cv.addEventListener('pointermove', (e) => {
    const was = ptrs.get(e.pointerId), now = at(e);
    if (!was) { if (e.pointerType === 'mouse') cv.style.cursor = L.put.some(({ p, R }) => Math.hypot(now[0] - toX(p.pos[0]), now[1] - toY(p.pos[1])) < R + 4) ? 'pointer' : ''; return; }
    const mid = (k) => [...ptrs.values()].reduce((s, p) => s + p[k], 0) / ptrs.size, m0 = [mid(0), mid(1)];
    ptrs.set(e.pointerId, now);
    const m1 = [mid(0), mid(1)];
    moved += Math.hypot(now[0] - was[0], now[1] - was[1]);
    if (moved < 6) return;
    V.x -= (m1[0] - m0[0]) / V.s; V.y += (m1[1] - m0[1]) / V.s;
    if (ptrs.size === 2) {
      const [p, q] = [...ptrs.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (pinch) zoomAt(...m1, d / pinch);
      pinch = d;
    }
    bound(); draw();
  });
  const up = (e) => {
    if (!ptrs.delete(e.pointerId)) return;
    pinch = 0;
    if (e.type === 'pointerup' && !ptrs.size && moved < 6) pickPx(...at(e));
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  const zoomBtn = (f) => fly({ ...V, s: Math.min(MAX, Math.max(MIN, V.s * f)) });
  cv.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (d) { V.x += d[0] * 70 / V.s; V.y += d[1] * 70 / V.s; bound(); draw(); }
    else if (e.key === '+' || e.key === '=') zoomBtn(1.7);
    else if (e.key === '-') zoomBtn(1 / 1.7);
    else return;
    e.preventDefault(); e.stopPropagation();
  });

  // ---------------------------------------------------------------- 장소 찾기
  const flat = (t) => t.replace(/[\s·()]/g, '').toLowerCase();
  const go = (p) => { find.value = ''; list(); find.blur(); fly({ x: p.pos[0], y: p.pos[1], s: Math.max(1.4, V.s) }); pickPoi(p); };
  const matches = () => { const q = flat(find.value); return q ? pois.filter((p) => flat(p.name).includes(q)).sort((a, b) => flat(a.name).indexOf(q) - flat(b.name).indexOf(q)).slice(0, 8) : []; };
  function list() {
    const m = matches();
    found.textContent = '';
    found.hidden = !find.value.trim();
    for (const p of m) {
      const b = found.appendChild(el('li')).appendChild(el('button', '', p.name));
      b.type = 'button'; b.appendChild(el('small', '', KINDS[p.kind][2]));
      b.addEventListener('click', () => go(p));
    }
    if (!m.length) found.appendChild(el('li', 'none', '찾는 곳이 없어요'));
  }
  find.addEventListener('input', list);
  find.addEventListener('keydown', (e) => {
    if (e.isComposing) return;                 // (한글을 맞추는 중의 Enter)
    if (e.key === 'Enter') { e.preventDefault(); const [p] = matches(); if (p) go(p); }
    if (e.key === 'Escape') { if (find.value) { find.value = ''; list(); } else cv.focus({ preventScroll: true }); }
  });

  // ---------------------------------------------------------------- 크기
  let then = () => Object.assign(V, fit('campus'));       // (상자의 크기를 알게 되면 처음 볼 곳으로)
  function size() {
    const r = box.getBoundingClientRect();
    if (!r.width || !r.height) return;
    W = Math.round(box.clientWidth); H = Math.round(box.clientHeight); dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (then) { const f = then; then = null; f(); bound(); }
    paint();
  }
  new ResizeObserver(size).observe(box);
  const look = (f) => { cancelAnimationFrame(anim); then = f; size(); };
  size();
  return {
    pois, draw,
    // 볼 곳을 바로 바꿈: 화면 이름(VIEWS)이나, (x, y) 를 가운데로 적어도 배율 s
    view: (key) => look(() => Object.assign(V, fit(key))),
    center: (x, y, s = 1.4) => look(() => Object.assign(V, { x, y, s: Math.max(s, V.s) })),
    clear() { sel = null; draw(); },
    setMe(p) { here = p; draw(); },
    // 이름이나 좌표로 고름(pick 을 부름). 그런 이름이 없으면 false
    pickName(name) { const p = pois.find((q) => q.name === name); if (p) pickPoi(p); return !!p; },
    pickAt,
  };
}
