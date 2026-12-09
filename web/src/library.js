// 중앙도서관 안 (2026-12-09): one floor of the library at a time, drawn as a scene of its own (main.js enterIndoor:
// a dynamic import after 「중앙도서관 안으로 들어가시겠습니까?」, every surface drawn here, its pictures on canvases;
// while the walker is inside nothing of the campus is updated or drawn). Up or down the stairs, or by the lift, the
// floor is built anew (main.js switchFloor: under the black of the fade), so that the walker's walls (2D colliders)
// are only ever one floor's.
//
// The rooms (고증 3.2.3): which rooms there were from the school's site (1996-11: rooms and seats per floor) and its
// 「중앙도서관층별현황도」 (1997-05); where their walls go from the library's floor plans (2000-06, h1 - h6), read onto the
// columns' lines nearest. Every floor has the same middle: a corridor along the hall from the third column line to
// the eighth, and behind it at either end a stair and two lifts (the plans' two cores); the rooms round it.
// - 1층: the lobby inside the main door (출입 확인: a line of gates, the card catalogue), 일반열람실 (south), 한글방
// - 2층: 인문과학열람실 (open stacks round the south end and the back, 대출계), 일반열람실 (tables, no partitions: the
//   1999 연세춘추), 가방보관소, 복사실
// - 3층: 일반열람실 in the south-east corner (the 1997 photo: reference/1997_중앙도서관_열람실.jpg), 일반열람실 beside it,
//   사회 · 자연과학열람실 (stacks), 대출계
// - 4층: 참고열람실 (참고도서 · 학위논문 · 연속간행물 · 신문)
// - 5층: 대학원열람실 (귀중본열람실 · 교수열람실 shut)
// - 6층: three 일반열람실, 신문열람대, 휴게실, 간이매점, 솟을샘 (식당). Behind the attic band of the front (no windows:
//   the arches have five storeys of glass under them, 고증 3.2). The papers on the 신문열람대 are the 연세춘추 of the
//   season's weeks (PAPERS), each read close up at its stand
//
// Coordinates: the hall's frame (indoorkit.js Builder): u along the 백양로 front from its south-east corner northwards,
// v inwards (west) from that front, h the height above the sea. The exterior (blender/landmarks.py library): the
// piers' face is the footprint, the upper floors' glass 2.52 m in, bays 6.824 m along the front (eleven) and 6.93 m
// across the ends (six), the first floor 3.4 m high and the rest 3.75 m.
import * as THREE from 'three';
import { Colliders } from './player.js';
import { crowdLook, play, STUDENTS } from './characters.js';
import { Builder, canvas, FONT, rnd, tex, tiles } from './indoorkit.js';
import { PAGES } from './papers97.js';
import { versioned } from './util.js';

const L = 76.766, W = 43.28, PIER = 1.7;                 // the footprint (landmarks.py library)
const BAY_U = (L - PIER) / 11, BAY_V = (W - PIER) / 6;   // the exterior's bays
const IN = 2.55, PU = L - IN, PV = W - IN;               // the outer walls' faces: the windows', in from the piers' face
const SLAB = 0.25;                   // an upper floor's top over the exterior's floor line (the spandrel's foot)
const SILL = 0.95;                   // the curtains' foot over the floor (the photo: about the partitions' top)
const COL = 0.7, C2 = COL / 2;       // a column's side
const DESK_L = 2.7, SEAT = 0.9, DESK_D = 0.6;    // a desk: three seats a side, 0.6 m deep each side of the partition
const TOP = 0.74;                    // the desk's top
const CHAIR_OFF = 0.36;              // a chair's middle out from the desk's edge when sat on (pushed in when not)
const RISE = 0.165;                  // a stair's riser

// the columns' lines (their middles): along u the exterior's piers inside, across v the same
const colU = (k) => k * BAY_U + PIER / 2, colV = (k) => k * BAY_V + PIER / 2;
const CU = Array.from({ length: 10 }, (_, k) => colU(k + 1)), CV = Array.from({ length: 5 }, (_, k) => colV(k + 1));
// the plan's lines (on the columns' faces): the corner rooms to the fourth column line along the front, the middle
// block (the corridor and the cores) from the third to the eighth; across, the front rooms to the third line (the
// hall's middle), the corridor 3.2 m, the cores behind it to 32.4 m, the back rooms from there to the back wall
const U_S = colU(4) - C2, U_N = L - U_S;                 // the corner rooms' inner walls
const U_C0 = colU(3) - C2, U_C1 = L - U_C0;              // the corridor's ends
const U_K0 = colU(4) + C2, U_K1 = L - U_K0;              // the middle between the cores
const U_W = colU(6) - C2;                                // the front middle split in two (3층 · 6층)
const V_C = colV(3) - C2, V_K = 24.5, V_B = 32.4;
// a core (A south, B north, its mirror): the lifts' wall, the stairs' well (a flight up and a flight down side by side,
// rising away from the corridor)
const E_A = 23.2, V_WELL = 29.4, UP_A = [24.7, 26.55], DN_A = [26.65, U_K0], LIFTS = [25.75, 28.05];
const mir = ([a, c]) => [L - c, L - a];
const SLOT = {
  FS: [IN, U_S, IN, V_C], FM: [U_S, U_N, IN, V_C], FN: [U_N, PU, IN, V_C],
  FMW: [U_S, U_W, IN, V_C], FME: [U_W, U_N, IN, V_C],
  SE: [IN, U_C0, V_C, V_B], NE: [U_C1, PU, V_C, V_B],
  BS: [IN, U_K0, V_B, PV], BM: [U_K0, U_K1, V_B, PV], BN: [U_K1, PU, V_B, PV],
  KM: [U_K0, U_K1, V_K, V_B], KMW: [U_K0, L / 2, V_K, V_B], KME: [L / 2, U_K1, V_K, V_B],
};
const DOOR_FS = 22.55, DOOR_FN = L - DOOR_FS, DOOR_END = (V_C + V_K) / 2;

// The floors. A room: its boxes (SLOT), what fills it (kind), its doors to the corridor ([axis, line, middle]: 'v' a
// door in the wall v = line, 'u' in u = line), its windows' look (win; the floor's when not given); core: part of the
// corridor's space (no wall between). shut: rooms not built, a closed door with its name on the corridor's side.
// The names: the 1996 list (고증 3.2.3 「층별 배치」); 2000's rooms not in it are left out (1층 전자정보실, 5층
// 루즈벨트기념도서실, 4층 정보서비스)
export const FLOORS = {
  1: { ceil: 3.0, win: 'low', rooms: [
    { id: 'lobby', name: '로비', kind: 'lobby', core: true, boxes: [SLOT.FM], win: 'glass' },
    { id: 'r1', name: '일반열람실', kind: 'study', boxes: [SLOT.FS, SLOT.SE, SLOT.BS], doors: [['u', U_C0, DOOR_END]] },
    { id: 'hg', name: '한글방', kind: 'hangul', boxes: [SLOT.KM], doors: [['v', V_K, 35.0]] },
  ], shut: [['v', V_C, 51.6, '관장실'], ['u', U_N, 18.2, '부관장실'], ['u', U_C1, DOOR_END, '사서과']] },
  2: { rooms: [
    { id: 'hum', name: '인문과학열람실', kind: 'stacks', loan: true, boxes: [SLOT.FS, SLOT.SE, SLOT.BS, SLOT.BM, SLOT.BN, SLOT.NE],
      doors: [['u', U_C0, DOOR_END], ['u', U_C1, DOOR_END]] },
    { id: 'r2', name: '일반열람실', kind: 'tables', boxes: [SLOT.FM, SLOT.FN], doors: [['v', V_C, 31.0], ['v', V_C, DOOR_FN]] },
    { id: 'bag', name: '가방보관소', kind: 'bags', boxes: [SLOT.KMW], doors: [['v', V_K, 31.2]] },
    { id: 'cp', name: '복사실', kind: 'copy', boxes: [SLOT.KME], doors: [['v', V_K, 45.6]] },
  ] },
  3: { rooms: [
    { id: 'r3', name: '일반열람실', kind: 'study', picture: true, boxes: [SLOT.FS], doors: [['v', V_C, DOOR_FS]] },
    { id: 'r3b', name: '일반열람실', kind: 'study', boxes: [SLOT.FMW], doors: [['v', V_C, 29.35]] },
    { id: 'soc', name: '사회 · 자연과학열람실', kind: 'stacks', boxes: [SLOT.SE, SLOT.BS, SLOT.BM, SLOT.BN, SLOT.NE, SLOT.FN],
      doors: [['u', U_C0, DOOR_END], ['u', U_C1, DOOR_END], ['v', V_C, DOOR_FN]] },
    { id: 'loan', name: '대출계', kind: 'loan', core: true, boxes: [SLOT.KM] },
  ], shut: [['v', V_C, 45.2, '작업실']] },
  4: { rooms: [
    { id: 'ref', name: '참고열람실', sub: '참고도서', kind: 'reference', boxes: [SLOT.FS, SLOT.SE], doors: [['u', U_C0, DOOR_END], ['v', V_C, DOOR_FS]] },
    { id: 'th', name: '참고열람실', sub: '학위논문', kind: 'theses', boxes: [SLOT.FM], doors: [['v', V_C, 31.0]] },
    { id: 'per', name: '참고열람실', sub: '연속간행물 · 신문', kind: 'periodicals', boxes: [SLOT.BS, SLOT.BM, SLOT.BN, SLOT.NE, SLOT.FN],
      doors: [['u', U_C1, DOOR_END], ['v', V_C, DOOR_FN]] },
  ] },
  5: { rooms: [
    { id: 'grad', name: '대학원열람실', kind: 'study', boxes: [SLOT.FM, SLOT.FN], doors: [['v', V_C, 31.0], ['v', V_C, DOOR_FN]] },
  ], shut: [['u', U_C0, DOOR_END, '귀중본열람실'], ['v', V_C, DOOR_FS, '교수열람실']] },
  6: { win: 'plain', rooms: [
    { id: 'r6a', name: '일반열람실', kind: 'study', boxes: [SLOT.FS, SLOT.SE, SLOT.BS], doors: [['u', U_C0, DOOR_END], ['v', V_C, DOOR_FS]] },
    { id: 'r6b', name: '일반열람실', kind: 'study', boxes: [SLOT.BM], doors: [['v', V_B, L / 2]] },
    { id: 'r6c', name: '일반열람실', kind: 'study', boxes: [SLOT.FN], doors: [['v', V_C, DOOR_FN]] },
    { id: 'rest', name: '휴게실', kind: 'lounge', boxes: [SLOT.FMW], doors: [['v', V_C, 29.35], ['v', V_C, 37.6]] },
    { id: 'shop', name: '간이매점', kind: 'shop', boxes: [SLOT.FME], doors: [['v', V_C, 45.2]] },
    { id: 'sos', name: '솟을샘', kind: 'cafeteria', boxes: [SLOT.NE, SLOT.BN], doors: [['u', U_C1, DOOR_END]] },
    { id: 'news', name: '신문열람대', kind: 'news', core: true, boxes: [SLOT.KM] },
  ] },
};
// 6층 신문열람대: the 연세춘추 of the season's weeks, each issue no later than the season's day (materials.js SEASONS:
// 4.15, 5.21, 9.25, 10.28): whole pages from the library's scans (연세대학교 도서관 디지털 컬렉션 「연세춘추」, 1997년
// 제1308 ~ 1332호; reference/연세춘추/1997-*), the newest issue first. A weekly of Mondays: 4.14, 5.19, 9.22 and 10.13 are
// the last before each day (no issue 10.20 · 10.27). 9.29's pages (after the 연고전 of 9.26 - 27) are October's. The
// cartoon is a cutting from the 2025 재상봉 기념문집 (29쪽). What else lay on the stands (the dailies) is not known.
// page: a whole page (the stand shows its top, folded); lib: the article's id in the library (its 원문 viewer).
// A stand a page (2026-12-10: sixteen stands had two to four pages between them, the same page up to eight times): the
// pages written out here first, then the rest of the season's issue in page order (MORE), then the issue before it
// from its front page (spring 4.7, summer 5.12: those issues have twelve pages). The rest's titles and what else is
// on the page are from the library's list of articles (papers97.js, tools/chunchu97_papers.py).
export const PAPERS = {
  spring: [
    { src: 'papers/1315_01.jpg', page: true, no: 1315, date: '1997. 4. 14', title: '한총련 탈퇴 여부 두고 파문 확산', lib: '000000029685',
      text: '4월 14일 호 1면. 「인간띠 잇기」 공청회, 원주캠 교양영어 교재 논란, 수강신청 철회 기간.' },
    { src: 'papers/1315_06.jpg', page: true, no: 1315, date: '1997. 4. 14', title: '굴다리 넘어서기 (6면 기획탐구)', lib: '000000029064',
      text: '신촌과 대학 사이의 관계를 다룬 기획: 굴다리 너머 신촌 상인과의 인터뷰, 설문조사 「여가생활과 음주문화」.' },
  ],
  summer: [
    { src: 'papers/1318_01.jpg', page: true, no: 1318, date: '1997. 5. 19', title: '5 · 18 17주기 기념집회 열려', lib: '000000029264',
      text: '5월 19일 호 1면. 원주캠퍼스 백운 대동제, 여름 계절학기 일정 발표.' },
    { src: 'papers/1316_01.jpg', page: true, no: 1316, date: '1997. 5. 5', title: '개교 1백12주년 무악대동제 개최', lib: '000000029091',
      text: '5월 5일 호 1면. 학생회관 앞 4 · 19 정신 계승 마라톤 사진, 97년도 동문의 달 행사.' },
  ],
  september: [
    { src: 'papers/1324_01.jpg', page: true, no: 1324, date: '1997. 9. 22', title: '4만 연고인의 당당한 함성', lib: '000000029411',
      text: '연고전(26 ~ 27일)을 앞둔 9월 22일 호 1면. 제2백양로에 걸린 응원 현수막 사진과 체육제 · 교류 행사 안내.' },
    { src: 'papers/1322_01.jpg', page: true, no: 1322, date: '1997. 9. 1', title: '96학번 등록금 차액 사용방안 확정', lib: '000000030203',
      text: '2학기 첫 호 1면. 「ID카드, 도서관 대출증으로 사용 가능」과 「중앙도서관, 오늘부터 24시간 개방」이 함께 실렸어요.' },
  ],
  autumn: [
    { src: 'papers/1327_01.jpg', page: true, no: 1327, date: '1997. 10. 13', title: '총투표로 한총련 탈퇴 여부 결정', lib: '000000029748',
      text: '10월 13일 호 1면. 총학이 대강당 앞 우레탄 공사를 추진하지 않기로 한 기사, 종합관 안전진단 현장답사.' },
    { src: 'papers/1325_15.jpg', page: true, no: 1325, date: '1997. 9. 29', title: '97 정기 연고전 3승 1패로 고대에 압승', lib: '000000029641',
      text: '연고전 뒤 9월 29일 호 15면. 27일 마지막 경기인 축구에서 2 대 1로 이겼어요.' },
    { src: 'papers/1325_06.jpg', page: true, no: 1325, date: '1997. 9. 29', title: "'97 연고인의 축제 (6면 연고제 특집)", lib: '000000029543',
      text: '연고제 이틀 동안의 경기와 응원을 사진으로 모은 면.' },
    { src: 'papers/9710_cartoon.jpg', from: '2025 재상봉 기념문집', no: 1327, date: '1997. 10. 13', title: '연돌이와 세순이 (199)',
      text: '연세춘추의 네 칸 만화(이재용). 전산실 자리를 차지하고 채팅하는 학생 이야기예요.' },
  ],
};
const pagesOf = (no, list) => list.map((pg) => `${no}_${String(pg).padStart(2, '0')}`);
const MORE = {
  spring: [...pagesOf(1315, [2, 3, 4, 5, 7, 8, 9, 10, 11, 12]), ...pagesOf(1314, [1, 2, 3, 4])],
  summer: [...pagesOf(1318, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]), ...pagesOf(1317, [1, 2, 3])],
  september: pagesOf(1324, [2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16]),
  autumn: pagesOf(1327, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]),
};
for (const [season, keys] of Object.entries(MORE)) {
  for (const k of keys) {
    const p = PAGES[k];
    if (!p) continue;
    PAPERS[season].push({ src: `papers/${k}.jpg`, page: true, no: p.no, date: p.date, lib: p.lib, text: p.text,
      title: p.pg > 1 ? `${p.title} (${p.pg}면)` : p.title });
  }
}
const PAPER_LOOKS = 16;                  // the stands' papers: a material each, stand k shows the season's (k % 16) % n-th
// what a stand shows of a page: its top, cut to the sheet beforehand (papers/t/, 768 x 454); a cutting is drawn whole
const standSrc = (p) => (p.page ? p.src.replace('papers/', 'papers/t/') : p.src);
const paperImgs = new Map();             // the cuttings, loaded once (floors are built anew)
function paperImg(src) {
  if (!paperImgs.has(src)) {
    const img = new Image();
    paperImgs.set(src, new Promise((res) => { img.onload = () => res(img); img.onerror = () => res(null); }));
    img.src = versioned('assets/' + src);
  }
  return paperImgs.get(src);
}

export const TOP_FLOOR = 6;
// the floor of a height (해발) inside the hall: the terrace at z0 (the ground floor's floor)
export function floorOf(z, z0) {
  const h = z - z0;
  return h < 3.4 ? 1 : Math.max(2, Math.min(TOP_FLOOR, 2 + Math.floor((h - 3.4) / 3.75)));
}
export function floorHeight(n, z0) { return z0 + (n > 1 ? 3.4 + (n - 2) * 3.75 + SLAB : 0); }

const inBox = (b, u, v) => u > b[0] && u < b[1] && v > b[2] && v < b[3];

export class Library {
  // door: main.js LIB_DOOR ({ front: { a, t, n, len }, mx, my, z }); opts: { renderer, camera, player, mobile, cast,
  // audio, season }; floor: which; where: how the walker comes ('door' the main door, 'A-up' · 'A-down' · 'A-lift' and
  // the same at B: by the stairs or a lift of that core)
  constructor(door, opts, floor = 1, where = null) {
    this.o = opts;
    this.door = door;
    this.floor = floor;
    this.where = where ?? (floor === 1 ? 'door' : 'A-lift');
    const F = this.F = FLOORS[floor];
    Object.assign(this, { kind: 'library', title: `중앙도서관 ${floor}층`, hush: 0.12, zone: 3, camLift: 0 });
    const { a, t } = door.front;
    this.f = { x: a[0], y: a[1], z: 0, c: t[0], s: t[1] };
    this.h0 = floorHeight(floor, door.z);
    this.ceil = F.ceil ?? 2.75;
    this.win = F.win ?? 'curtain';
    this.scene = new THREE.Scene();
    this.scene.name = `library_${floor}`;
    this.col = new Colliders();
    this.t = 0;
    this.people = [];
    this.seats = [];
    this.paperStands = [];
    this.stands = [];
    this.gates = [];
    this.lifts = [];
    this.plates = new Map();
    this.armed = false;
    this.build();
    this.setSeason(opts.season);
  }

  // the season's papers onto the stands' looks, a page each (main.js setSeason, also while inside)
  setSeason(v) {
    this.season = PAPERS[v] ? v : 'summer';
    const list = PAPERS[this.season], tok = (this._paperTok = (this._paperTok ?? 0) + 1);
    for (let j = 0; j < PAPER_LOOKS; j++) {
      const m = this.M?.['paper' + j];
      if (!m) continue;
      paperImg(standSrc(list[j % list.length])).then((img) => {
        if (tok !== this._paperTok) return;
        const c = m.map.image, x = c.getContext('2d'), w = c.width, h = c.height;
        x.fillStyle = '#e8e4d8'; x.fillRect(0, 0, w, h);
        const p = list[j % list.length];
        if (img && p.page) {                             // a whole page: its top across the sheet (folded)
          x.drawImage(img, 0, 0, w, h);
        } else if (img) {                                // a cutting whole on the sheet (a tall strip stands in the middle)
          const k = Math.min((w - 16) / img.width, (h - 16) / img.height), iw = img.width * k, ih = img.height * k;
          x.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
        }
        m.map.needsUpdate = true;
      });
    }
  }
  // the stand whose paper the walker stands at (on its reader's side), and that paper
  paperNear(player) {
    if (!this.paperStands.length || Math.abs(player.pos.y - this.h0) > 0.5) return null;
    const [u, v] = this.uv(player.pos.x, -player.pos.z);
    const s = this.paperStands.find((q) => Math.abs(u - q.u) < 0.75 && v - q.v > 0.25 && v - q.v < 1.4);
    if (!s) return null;
    const list = PAPERS[this.season];
    return list[s.look % list.length];
  }

  // campus (x, y) of a point (u, v) of the hall
  cxy(u, v) { const f = this.f; return [f.x + u * f.c - v * f.s, f.y + u * f.s + v * f.c]; }
  // the hall's (u, v) of a campus point
  uv(x, y) { const f = this.f, dx = x - f.x, dy = y - f.y; return [dx * f.c + dy * f.s, -dx * f.s + dy * f.c]; }
  // the walker's yaw (player.teleport) facing along the hall's (du, dv)
  yawFor(du, dv) { const dx = du * this.f.c - dv * this.f.s, dy = du * this.f.s + dv * this.f.c; return Math.atan2(dx, -dy) - Math.PI; }
  // a box of the plan (u0..u1, v0..v1) to the walker; thin: a thing in the room, not a wall (the camera's look over it)
  block(u0, u1, v0, v1, thin = false) {
    return this.col.addPolygon([this.cxy(u0, v0), this.cxy(u1, v0), this.cxy(u1, v1), this.cxy(u0, v1)], thin);
  }
  // a note of this floor (its top's height): main.js memos.enter
  holds(z) { return z > this.h0 - 0.6 && z < this.h0 + this.ceil + 0.6; }

  // ---------------------------------------------------------------- the plan
  // the spaces: the corridor's (the corridor, the stair halls and wells, and the rooms open to it) and each room's;
  // every box { b, sp, room, name, hall, well, core }
  plan() {
    const boxes = [], rooms = this.F.rooms;
    const core = (b, name, x = {}) => boxes.push({ b, sp: 'core', room: null, name, ...x });
    core([U_C0, U_C1, V_C, V_K], '복도');
    for (const k of ['A', 'B']) {
      const m = k === 'A' ? (r) => r : mir;
      core([...m([E_A, U_K0]), V_K, V_WELL], '계단 · 승강기', { hall: k });
      core([...m(UP_A), V_WELL, V_B], '계단', { well: 'up', core: k });
      core([...m(DN_A), V_WELL, V_B], '계단', { well: 'down', core: k });
    }
    for (const r of rooms) for (const b of r.boxes) boxes.push({ b, sp: r.core ? 'core' : r.id, room: r, name: r.name });
    this.boxes = boxes;
    // the doors: [axis, line, middle, width, room]
    this.doors = [];
    for (const r of rooms) for (const [ax, at, c, w = 1.6] of r.doors ?? []) this.doors.push({ ax, at, c, w, room: r });
  }
  // the box a point is in (the first: the core's before the rooms'), or null
  boxAt(u, v) { return this.boxes.find((o) => inBox(o.b, u, v)) ?? null; }

  materials() {
    const M = {}, std = (o) => new THREE.MeshStandardMaterial(o);
    const mob = this.o.mobile, sz = mob ? 256 : 512;
    // the floor: pale grey stone tiles 40 cm, a speckle; the lobby's terrazzo
    M.floor = std({ map: tex(tiles(2, sz, [176, 174, 168], '#9a9892', 2, 11, 1400)), roughness: 0.5 });
    M.terrazzo = std({ map: tex(tiles(1, sz, [196, 190, 178], '#8a8478', 3, 13, 5000)), roughness: 0.35 });
    M.stair = std({ map: tex(tiles(1, sz, [150, 146, 138], '#6a665e', 4, 17, 2000)), roughness: 0.55 });
    M.wall = std({ color: 0xdedbd2, roughness: 0.85 });                 // painted plaster
    M.wallBlue = std({ color: 0xc9d0d2, roughness: 0.85 });             // the grey-blue wall between the far windows (the photo)
    M.column = std({ color: 0xeeeeea, roughness: 0.7 });
    M.skirt = std({ color: 0x4a4844, roughness: 0.6 });
    // the hung ceiling: 60 cm acoustic panels in a light grid
    M.ceil = std({ map: tex(canvas(sz, sz, (x, w) => {
      const r = rnd(5);
      x.fillStyle = '#9a9c9c'; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 2600; i++) { const v = 130 + r() * 40; x.fillStyle = `rgb(${v},${v},${v + 2})`; x.fillRect(r() * w, r() * w, 1.5, 1.5); }
      x.fillStyle = '#b4b6b4'; x.fillRect(0, 0, w, 5); x.fillRect(0, 0, 5, w);
    })), roughness: 0.95 });
    M.well = std({ color: 0x8a8984, roughness: 0.9 });                  // the stair well's walls and soffits
    // the desks' dark reddish wood, its grain along u
    M.wood = std({ map: tex(canvas(sz, sz, (x, w) => {
      const r = rnd(7);
      x.fillStyle = '#5a2c1a'; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 90; i++) {
        const y = r() * w, v = r();
        x.fillStyle = v < 0.5 ? `rgba(40,16,8,${0.15 + v * 0.3})` : `rgba(120,64,36,${(v - 0.5) * 0.35})`;
        x.fillRect(0, y, w, 1 + r() * 3);
      }
    })), roughness: 0.45 });
    M.woodLight = std({ color: 0x5c3020, roughness: 0.5 });             // the chairs' wood (as dark as the desks', the photo)
    M.oak = std({ color: 0x9a6a3e, roughness: 0.55 });                  // counters, catalogue cabinets, cubbies
    M.laminate = std({ color: 0xd8d2c2, roughness: 0.5 });              // the open tables' and the canteen's tops
    M.steel = std({ color: 0x9fa4a6, roughness: 0.45, metalness: 0.4 }); // the stacks' frames
    M.metal = std({ color: 0xb8bcbe, roughness: 0.3, metalness: 0.7 });  // handrails, gates, the lifts' frames
    M.liftDoor = std({ color: 0xa9aeb0, roughness: 0.25, metalness: 0.8 });
    M.vinyl = std({ color: 0x3d5a4a, roughness: 0.6 });                 // benches
    M.beige = std({ color: 0xd9d0b8, roughness: 0.55 });                 // copiers, terminals, vending machines
    M.screen = std({ color: 0x0c1a10, roughness: 0.2, emissive: 0x1d4a26, emissiveIntensity: 0.8 });
    M.cabinet = std({ color: 0xc8ccc8, roughness: 0.4 });               // the gates' cabinets
    // curtains: pink drapes over the top, white sheers below (folds as stripes); the sheers lit from behind by the day
    const folds = (base, dark, alpha) => canvas(sz, 64, (x, w, h) => {
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        const g = x.createLinearGradient(i * w / 16, 0, (i + 1) * w / 16, 0);
        g.addColorStop(0, `rgba(${dark},0)`); g.addColorStop(0.5, `rgba(${dark},${alpha})`); g.addColorStop(1, `rgba(${dark},0)`);
        x.fillStyle = g; x.fillRect(i * w / 16, 0, w / 16, h);
      }
    });
    const pinkT = tex(folds('#d98a86', '120,40,40', 0.35));
    M.pink = std({ map: pinkT, roughness: 0.9, emissive: 0xffffff, emissiveMap: pinkT, emissiveIntensity: 0.25 });
    const sheerT = tex(folds('#f4f2ee', '150,150,160', 0.22));
    M.sheer = std({ map: sheerT, roughness: 0.9, emissive: 0xffffff, emissiveMap: sheerT, emissiveIntensity: mob ? 1.1 : 1.4 });
    // the lobby's glass front: the day beyond (bright, a little blue), bronze frames
    M.glass = new THREE.MeshBasicMaterial({ color: 0xffffff });
    M.glass.color.setRGB(mob ? 1.6 : 2.0, mob ? 1.7 : 2.1, mob ? 1.8 : 2.3);
    M.bronze = std({ color: 0x5a4632, roughness: 0.4, metalness: 0.6 });
    M.frame = std({ color: 0x9a7a3a, roughness: 0.4, metalness: 0.5 });   // the picture's gilt frame
    M.picture = std({ map: tex(canvas(256, 192, (x, w, h) => {                // a landscape in oils (what it shows: not known)
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#8ea6b8'); g.addColorStop(0.55, '#c9c4a8'); g.addColorStop(0.6, '#5f6e44'); g.addColorStop(1, '#3d4630');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(60,70,50,0.8)';
      x.beginPath(); x.moveTo(0, h * 0.6); x.quadraticCurveTo(w * 0.3, h * 0.38, w * 0.55, h * 0.56); x.quadraticCurveTo(w * 0.8, h * 0.45, w, h * 0.58); x.lineTo(w, h); x.lineTo(0, h); x.fill();
    })), roughness: 0.7 });
    M.paper = std({ color: 0xf0ece0, roughness: 0.9 });
    M.label = std({ color: 0xf4f0d8, roughness: 0.6 });
    M.black = std({ color: 0x222222, roughness: 0.6 });
    M.door = std({ color: 0x6b4a32, roughness: 0.5 });
    M.lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
    M.lamp.color.setScalar(mob ? 2.2 : 3.0);                                 // (over 1 before the tone map: the tubes glow)
    // books, bags and boxes: a few colours
    M.things = ['#a8322c', '#2c4a7a', '#d8a02c', '#3c6e3c', '#e0d8c0', '#222428', '#c26a2a', '#6a4a8a']
      .map((c) => std({ color: c, roughness: 0.7 }));
    // the stacks' books: shelves of spines (a picture 1 m wide, 2.1 m high: seven shelves)
    const spines = (seed, rows, mags = false) => canvas(256, 512, (x, w, h) => {
      const r = rnd(seed), rh = h / rows;
      x.fillStyle = '#2a2622'; x.fillRect(0, 0, w, h);
      const cols = ['#7a2a24', '#24365a', '#3a5a34', '#6a5a3a', '#2a2a2a', '#8a7a5a', '#5a2a4a', '#c8b890', '#9a4a2a', '#3a4a6a'];
      for (let k = 0; k < rows; k++) {
        const y0 = k * rh + 6, y1 = (k + 1) * rh - 8;
        x.fillStyle = '#8a8e90'; x.fillRect(0, (k + 1) * rh - 8, w, 8);         // the shelf's edge
        if (mags) {                                                               // covers face out, leaning
          for (let u = 4; u < w - 30; u += 44 + r() * 8) {
            x.fillStyle = cols[Math.floor(r() * cols.length)]; x.fillRect(u, y0 + 10, 38, y1 - y0 - 10);
            x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(u + 4, y0 + 16, 30, 6);
          }
          continue;
        }
        for (let u = 0; u < w;) {
          const bw = 5 + r() * 9, bh = (y1 - y0) * (0.72 + r() * 0.28);
          if (r() < 0.06) { u += bw * 2; continue; }                              // a gap: a book out
          x.fillStyle = cols[Math.floor(r() * cols.length)]; x.fillRect(u, y1 - bh, bw - 1, bh);
          if (r() < 0.5) { x.fillStyle = 'rgba(230,210,150,0.6)'; x.fillRect(u + 1, y1 - bh * 0.8, bw - 3, 2); }
          u += bw;
        }
      }
    });
    M.books = std({ map: tex(spines(31, 7)), roughness: 0.8 });
    M.mags = std({ map: tex(spines(37, 5, true)), roughness: 0.7 });
    // the card catalogue: rows of small drawers, brass pulls and card holders
    M.drawers = std({ map: tex(canvas(128, 128, (x, w, h) => {
      x.fillStyle = '#8a5a32'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        x.fillStyle = '#a06c3e'; x.fillRect(i * 32 + 2, j * 32 + 2, 28, 28);
        x.fillStyle = '#efe6c8'; x.fillRect(i * 32 + 9, j * 32 + 7, 14, 6);
        x.fillStyle = '#c8a84a'; x.fillRect(i * 32 + 13, j * 32 + 18, 6, 4);
      }
    })), roughness: 0.5 });
    // the bags' cubbies: a grid of open boxes, bags in some
    M.cubby = std({ map: tex(canvas(256, 512, (x, w, h) => {
      const r = rnd(41), cols = ['#2c3a5a', '#6a2a24', '#222', '#3a5a3a', '#8a6a3a', '#5a5a6a'];
      x.fillStyle = '#9a6a3e'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) {
        x.fillStyle = '#2e241c'; x.fillRect(i * 64 + 4, j * 73 + 4, 56, 65);
        if (r() < 0.6) { x.fillStyle = cols[Math.floor(r() * cols.length)]; x.fillRect(i * 64 + 10 + r() * 6, j * 73 + 22, 40, 47); }
      }
    })), roughness: 0.6 });
    // a newspaper on a stand (4층's): columns of grey lines (no names: what papers they were is not known)
    M.newspaper = std({ map: tex(canvas(256, 192, (x, w, h) => {
      const r = rnd(53);
      x.fillStyle = '#e8e4d8'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#333'; x.fillRect(12, 10, w * 0.6, 14);
      for (let c = 0; c < 5; c++) for (let y = 34; y < h - 8; y += 6) if (r() > 0.04) { x.fillStyle = `rgba(40,40,40,${0.35 + r() * 0.2})`; x.fillRect(12 + c * 47, y, 40, 2); }
      x.fillStyle = '#777'; x.fillRect(150, 40, 90, 60);
    })), roughness: 0.9 });
    // the 신문열람대's papers (6층): a sheet with the season's cutting on it (drawn in setSeason)
    if (this.F.rooms.some((q) => q.kind === 'news')) {
      for (let j = 0; j < PAPER_LOOKS; j++) {
        const c = canvas(mob ? 384 : 768, mob ? 227 : 454, (x, w, h) => { x.fillStyle = '#e8e4d8'; x.fillRect(0, 0, w, h); });
        const t = tex(c);
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        M['paper' + j] = std({ map: t, roughness: 0.9 });
      }
    }
    // vending machines: a lit front, cups and buttons (no names)
    M.vend = std({ map: tex(canvas(128, 256, (x, w, h) => {
      x.fillStyle = '#d9d0b8'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#7a2a1a'; x.fillRect(8, 10, w - 16, 110);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { x.fillStyle = '#f2e8d0'; x.fillRect(16 + i * 34, 22 + j * 32, 26, 24); }
      x.fillStyle = '#333'; x.fillRect(30, 150, 68, 40); x.fillStyle = '#222'; x.fillRect(40, 205, 48, 34);
    }), 1, 1), roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.12 });
    this.M = M;
    return M;
  }

  // a sign: a canvas board with a room's name (cached by text), white on dark blue
  plateMat(text, small = false) {
    const k = text + (small ? '|s' : '');
    if (!this.plates.has(k)) {
      const n = [...text].length, w = Math.max(256, Math.min(1024, 96 + n * 60));
      const c = canvas(w, 128, (x, cw, ch) => {
        x.fillStyle = '#1d2b4a'; x.fillRect(0, 0, cw, ch);
        x.fillStyle = '#f2efe6'; x.font = `700 ${small ? 52 : 60}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(text, cw / 2, ch / 2 + 3);
      });
      const m = new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.6 });
      m.userData.aspect = w / 128;
      this.plates.set(k, m);
      this.M['plate:' + k] = m;
    }
    return 'plate:' + k;
  }

  build() {
    this.plan();
    const M = this.materials();
    const b = this.b = new Builder(this.f), wb = this.wb = new Builder(this.f);
    this.camMeshes = [];
    const h0 = this.h0, H = h0 + this.ceil;
    this.keep = [];                      // the ways in front of doors and gates: kept clear of desks and shelves
    for (const d of this.doors) {
      const [a, c] = [d.c - d.w / 2, d.c + d.w / 2];
      this.keep.push(d.ax === 'v' ? [a, c, d.at - 1.3, d.at + 1.3] : [d.at - 1.3, d.at + 1.3, a, c]);
    }
    // ---- floors, ceilings, the walked faces
    for (const o of this.boxes) {
      const [u0, u1, v0, v1] = o.b;
      if (o.well) { b.ceil('well', u0, u1, v0, v1, o.well === 'up' ? h0 + 4.6 : H); continue; }
      const fm = o.room?.kind === 'lobby' || o.hall ? 'terrazzo' : 'floor';
      b.flat(fm, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], h0, fm === 'floor' ? 0.8 : 1.2);
      b.flat('ceil', [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], H, 0.6, false);
      wb.floor('w', u0, u1, v0, v1, h0);
      for (let u = u0 + 1.6; u < u1 - 0.8; u += 2.4) for (let v = v0 + 1.4; v < v1 - 0.8; v += 1.9) this.lamp(u, v, H);
    }
    // ---- the walls: every side of every box, cut where other boxes meet it
    for (const o of this.boxes) this.sides(o);
    this.doorFrames();
    for (const [ax, at, c, name] of this.F.shut ?? []) this.shutDoor(ax, at, c, name);
    // ---- the columns: white, a dark skirting; a switch plate on each (the photo)
    for (const cu of CU) for (const cv of CV) this.column(cu, cv);
    // ---- the cores: stairs and lifts
    for (const k of ['A', 'B']) this.core(k);
    // ---- the rooms' things
    const r = rnd(1997 + this.floor);
    for (const room of this.F.rooms) this.fill(room, r);
    // ---- the walked faces as one mesh (not drawn), and the drawn ones
    this.walkMesh = new THREE.Mesh(wb.geometry('w'), new THREE.MeshBasicMaterial({ visible: false }));
    this.walkMesh.geometry.computeBoundsTree?.();
    const SOLID = new Set(['wall', 'wallBlue', 'column', 'ceil', 'floor', 'terrazzo', 'pink', 'sheer', 'well', 'glass']);
    const mats = { ...M };
    delete mats.things;
    M.things.forEach((m, k) => { mats['thing' + k] = m; });
    for (const [m, mat] of Object.entries(mats)) {
      const g = b.geometry(m);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      mesh.name = 'library_' + m;
      this.scene.add(mesh);
      if (SOLID.has(m)) { g.computeBoundsTree?.(); this.camMeshes.push(mesh); }
    }
    this.scene.add(this.walkMesh);
    this.makeGateArms();
    // ---- light: the tubes' even light from above; the day through the sheers (not on the sixth floor: no windows)
    this.scene.add(new THREE.HemisphereLight(0xf6f6f0, 0x9a948a, this.win === 'plain' ? 2.2 : 2.0));
    if (this.win !== 'plain') {
      const [sx, sy] = this.cxy(-30, -20), [cx, cy] = this.cxy(L / 2, W / 2);
      const day = new THREE.DirectionalLight(0xfff2e0, 0.7);
      day.position.set(sx, h0 + 25, -sy);
      day.target.position.set(cx, h0, -cy);
      this.scene.add(day, day.target);
    }
    this.camRay = new THREE.Raycaster();
    this.camRay.firstHitOnly = true;
  }

  // ---------------------------------------------------------------- walls
  // The four sides of a box. Each is cut at the other boxes' edges and the doors' and each piece is: open (another box
  // of the same space beyond it), a partition (another space's: a wall, or a doorway), or the outside (the hall's
  // outer wall: its windows; or a wall onto what is not built: the lift shafts, shut rooms)
  sides(o) {
    const [u0, u1, v0, v1] = o.b;
    const h0 = this.h0, H = h0 + this.ceil;
    const top = o.well === 'up' ? h0 + 4.6 : H, bot = o.well === 'down' ? h0 - 2.3 : h0;
    for (const [kind, w, a, c] of [['u', u0, v0, v1], ['U', u1, v0, v1], ['v', v0, u0, u1], ['V', v1, u0, u1]]) {
      const alongU = kind === 'v' || kind === 'V', sgn = kind === 'u' || kind === 'v' ? 1 : -1;
      const out = (s) => (alongU ? [s, w - sgn * 0.05] : [w - sgn * 0.05, s]);
      const cuts = new Set([a, c]);
      for (const q of this.boxes) for (const e of alongU ? [q.b[0], q.b[1]] : [q.b[2], q.b[3]]) if (e > a && e < c) cuts.add(e);
      const doors = this.doors.filter((d) => (d.ax === 'v') === alongU && Math.abs(d.at - w) < 0.01);
      for (const d of doors) for (const e of [d.c - d.w / 2, d.c + d.w / 2]) if (e > a && e < c) cuts.add(e);
      const cs = [...cuts].sort((p, q) => p - q);
      // classify, then join neighbours of a kind
      const runs = [];
      for (let i = 0; i + 1 < cs.length; i++) {
        const s0 = cs[i], s1 = cs[i + 1], m = (s0 + s1) / 2, [pu, pv] = out(m);
        const hit = this.boxes.find((q) => q !== o && inBox(q.b, pu, pv));
        let k;
        if (!hit) k = 'out';
        else if (hit.sp !== o.sp) k = doors.some((d) => m > d.c - d.w / 2 && m < d.c + d.w / 2) ? 'door' : 'part';
        else if (o.well) k = kind === 'v' && hit.hall ? 'open' : 'out';         // (a well opens onto its hall only)
        else if (hit.well) k = o.hall && kind === 'V' ? 'open' : 'out';
        else k = 'open';
        if (runs.length && runs.at(-1).k === k && k !== 'door') runs.at(-1).s1 = s1;
        else runs.push({ k, s0, s1 });
      }
      for (const { k, s0, s1 } of runs) {
        if (k === 'open') {
          // the well's mouth: the soffit over it (up) or the floor's edge under it (down)
          if (o.well === 'up') this.wall('well', kind, w, s0, s1, H, top);
          else if (o.well === 'down') this.wall('well', kind, w, s0, s1, bot, h0);
          continue;
        }
        if (k === 'door') { this.wall('wall', kind, w, s0, s1, h0 + 2.2, H); continue; }
        const perim = !o.well && !o.hall && (Math.abs(w - IN) < 0.01 || Math.abs(w - PU) < 0.01 || Math.abs(w - PV) < 0.01);
        const win = o.room?.win ?? this.win;
        if (perim && win !== 'plain' && this.win !== 'plain') this.windows(kind, w, s0, s1, win === 'curtain' && !['study', 'tables'].includes(o.room?.kind) ? 'sheer' : win, o.room);
        else {
          this.wall(o.well ? 'well' : 'wall', kind, w, s0, s1, o.well ? bot : h0 + 0.1, top);
          if (!o.well) this.wall('skirt', kind, w, s0, s1, h0, h0 + 0.1, 0.01);
        }
        // to the walker: the wall's thickness behind its face
        const t = 0.15;
        if (alongU) this.block(s0, s1, sgn > 0 ? w - t : w, sgn > 0 ? w : w + t);
        else this.block(sgn > 0 ? w - t : w, sgn > 0 ? w : w + t, s0, s1);
      }
    }
  }
  // a wall's face at w (kind: 'u' the line u = w facing +u, 'U' facing -u, 'v' · 'V' the same across v) from s0 to s1,
  // heights z0 - z1, d in front of the line
  wall(m, kind, w, s0, s1, z0, z1, d = 0) {
    if (z1 - z0 < 0.005 || s1 - s0 < 0.005) return;
    const b = this.b;
    if (kind === 'u') b.wallU(m, s0, s1, w + d, z0, z1, 1);
    else if (kind === 'U') b.wallU(m, s0, s1, w - d, z0, z1, -1);
    else if (kind === 'v') b.wallV(m, s0, s1, w + d, z0, z1, 1);
    else b.wallV(m, s0, s1, w - d, z0, z1, -1);
  }

  // a run of windows in the outer wall at w from a to c (kind as wall()): plaster under the sill, curtains drawn over
  // the glass to the ceiling (style 'curtain': pink over white sheers; 'sheer': the sheers alone; 'low': the ground
  // floor's, sills a foot over the floor; 'glass': the lobby's front, the day through it), pilasters at the columns'
  // lines; with a picture: on the south end a stretch of grey-blue wall and a framed picture (the photo's far wall)
  windows(kind, w, a, c, style, room) {
    const b = this.b, h0 = this.h0, H = h0 + this.ceil;
    const sill = style === 'low' ? 0.3 : SILL;
    const across = kind === 'u' || kind === 'U';
    const lines = (across ? CV : CU).filter((l) => l > a - C2 + 0.01 && l < c + C2 - 0.01);
    const P = kind === 'u' ? (s, d, h) => [w + d, s, h] : kind === 'U' ? (s, d, h) => [w - d, s, h] : kind === 'v' ? (s, d, h) => [s, w + d, h] : (s, d, h) => [s, w - d, h];
    // a face of the run from s0 to s1 at depth d (into the room), heights z0..z1, material m; its picture by the
    // metre (su: metres to one picture across; fit: once over the face)
    const F = (m, s0, s1, d, z0, z1, su = 1, fit = false) => {
      s0 = Math.max(a, s0); s1 = Math.min(c, s1);
      if (s1 - s0 < 0.01) return;
      const A = P(s0, d, z0), B = P(s1, d, z0), C = P(s1, d, z1), D = P(s0, d, z1);
      const [a1, a2] = fit ? [Math.abs(s1 - s0), z1 - z0] : [su, 1];
      if (kind === 'v' || kind === 'U') b.quad(m, B, A, D, C, a1, a2);
      else b.quad(m, A, B, C, D, a1, a2);
    };
    F('skirt', a, c, 0.01, h0, h0 + 0.1);
    if (style === 'glass') {
      // the bays between the pilasters: a bronze sill, glass to 2.8 m, the wall over; doors in the middle bay
      F('bronze', a, c, 0, h0 + 0.1, h0 + 0.2);
      F('glass', a, c, -0.05, h0 + 0.2, h0 + 2.8);
      F('bronze', a, c, 0, h0 + 2.8, h0 + 2.9);
      F('wall', a, c, 0, h0 + 2.9, H);
      for (let s = a + 1.0; s < c - 0.3; s += 1.0) F('bronze', s - 0.03, s + 0.03, 0.01, h0 + 0.2, h0 + 2.8);
      F('bronze', a, c, 0.01, h0 + 2.2, h0 + 2.26);
    } else {
      F('wall', a, c, 0, h0 + 0.1, h0 + sill);
      F('wall', a, c, 0, H - 0.05, H);
      F('wall', a, c, -0.05, h0 + sill, H - 0.05);                    // (behind the curtains and pilasters: unseen but in the gaps)
      const stops = [a, ...lines.flatMap((l) => [l - C2 - 0.1, l + C2 + 0.1]), c];
      const blueAt = room?.picture && kind === 'u' ? [CV[0] + C2 + 0.1, CV[1] - C2 - 0.1] : null;
      for (let k = 0; k + 1 < stops.length; k += 2) {
        const [s0, s1] = [stops[k], stops[k + 1]];
        if (s1 - s0 < 0.05) continue;
        if (blueAt && Math.abs(s0 - blueAt[0]) < 0.01) {              // the picture's wall
          F('wallBlue', s0, s1, 0, h0 + SILL, H - 0.05);
          const m = (s0 + s1) / 2, pw = 1.1, ph = 0.8, pz = h0 + 1.75;
          F('frame', m - pw / 2 - 0.06, m + pw / 2 + 0.06, 0.03, pz - ph / 2 - 0.06, pz + ph / 2 + 0.06);
          F('picture', m - pw / 2, m + pw / 2, 0.045, pz - ph / 2, pz + ph / 2, 1, true);
          continue;
        }
        if (style === 'sheer') F('sheer', s0, s1, 0.13, h0 + sill - 0.08, H - 0.05, 1.6);
        else {
          const zp = H - (this.ceil - sill) * 0.45;
          F('pink', s0, s1, 0.15, zp, H - 0.05, 2.4);                     // (eight folds over 2.4 m)
          F('sheer', s0, s1, 0.13, h0 + sill - 0.08, zp + 0.02, 1.6);
        }
        F('black', s0, s1, 0.16, H - 0.12, H - 0.05);                   // the curtain rail's box
      }
    }
    // the pilasters at the columns' lines: half a column out of the wall (cut at the run's ends)
    for (const l of lines) {
      const p0 = Math.max(a, l - C2), p1 = Math.min(c, l + C2);
      const e0 = p0 > l - C2 + 0.001 ? '' : across ? 'y' : 'x', e1 = p1 < l + C2 - 0.001 ? '' : across ? 'Y' : 'X';
      const [bu0, bu1, bv0, bv1, f] = kind === 'u' ? [w, w + 0.3, p0, p1, 'X' + e0 + e1] : kind === 'U' ? [w - 0.3, w, p0, p1, 'x' + e0 + e1]
        : kind === 'v' ? [p0, p1, w, w + 0.3, 'Y' + e0 + e1] : [p0, p1, w - 0.3, w, 'y' + e0 + e1];
      b.box('column', bu0, bu1, bv0, bv1, h0 + 0.1, H, f);
      b.box('skirt', bu0 - (across ? 0.01 : 0), bu1 + (across ? 0.01 : 0), bv0 - (across ? 0 : 0.01), bv1 + (across ? 0 : 0.01), h0, h0 + 0.1, f);
    }
  }

  // the doorways' frames (a jamb each side, a head) and the room's name over it on the corridor's side
  doorFrames() {
    const b = this.b, h0 = this.h0;
    for (const d of this.doors) {
      const [a, c] = [d.c - d.w / 2, d.c + d.w / 2];
      // which side is the corridor's: the room's boxes are on the other
      const into = (s) => (d.ax === 'v' ? [d.c, d.at + s * 0.3] : [d.at + s * 0.3, d.c]);
      const side = this.boxes.some((o) => o.room === d.room && !d.room.core && inBox(o.b, ...into(1))) ? -1 : 1;
      if (d.ax === 'v') {
        b.box('door', a - 0.08, a, d.at - 0.12, d.at + 0.12, h0, h0 + 2.2, 'xXyY');
        b.box('door', c, c + 0.08, d.at - 0.12, d.at + 0.12, h0, h0 + 2.2, 'xXyY');
        b.box('door', a - 0.08, c + 0.08, d.at - 0.12, d.at + 0.12, h0 + 2.2, h0 + 2.28, 'yYz');
      } else {
        b.box('door', d.at - 0.12, d.at + 0.12, a - 0.08, a, h0, h0 + 2.2, 'xXyY');
        b.box('door', d.at - 0.12, d.at + 0.12, c, c + 0.08, h0, h0 + 2.2, 'xXyY');
        b.box('door', d.at - 0.12, d.at + 0.12, a - 0.08, c + 0.08, h0 + 2.2, h0 + 2.28, 'xXz');
      }
      const name = d.room.sub ?? d.room.name;
      this.plate(this.plateMat(name), d.ax, d.at + side * 0.13, d.c, h0 + 2.5, 0.3, side);
      if (d.room.kind === 'study') this.plate(this.plateMat('정 숙', true), d.ax, d.at - side * 0.01, d.c + (d.ax === 'v' ? -1.6 : 1.6), h0 + 1.8, 0.24, -side);
    }
  }
  // a shut room's door on the corridor's side: a wooden door, its frame, its name over it
  shutDoor(ax, at, c, name) {
    const b = this.b, h0 = this.h0;
    const pt = (s) => (ax === 'v' ? [c, at + s * 0.3] : [at + s * 0.3, c]);
    const side = this.boxes.some((o) => inBox(o.b, ...pt(1))) ? 1 : -1;       // (towards the built space)
    const d = side * 0.03;
    if (ax === 'v') {
      b.box('door', c - 0.55, c + 0.55, Math.min(at, at + d), Math.max(at, at + d), h0, h0 + 2.15, side > 0 ? 'xXYZ' : 'xXyZ');
      b.box('metal', c + 0.36, c + 0.44, at + side * 0.03, at + side * 0.06, h0 + 1.0, h0 + 1.06);
    } else {
      b.box('door', Math.min(at, at + d), Math.max(at, at + d), c - 0.55, c + 0.55, h0, h0 + 2.15, side > 0 ? 'XyYZ' : 'xyYZ');
      b.box('metal', at + side * 0.03, at + side * 0.06, c + 0.36, c + 0.44, h0 + 1.0, h0 + 1.06);
    }
    this.plate(this.plateMat(name), ax, at + side * 0.01, c, h0 + 2.45, 0.28, side);
  }
  // a sign: a canvas board hh high (its width by its picture) at (line at, along c, height h) on a wall across v
  // (ax 'v': the wall v = at) or u ('u'), facing side (+1: towards +v or +u)
  plate(m, ax, at, c, h, hh, side) {
    const w = hh * (this.M[m]?.userData.aspect ?? 4), z0 = h - hh / 2, z1 = h + hh / 2, a = c - w / 2, e = c + w / 2;
    const b = this.b;
    if (ax === 'v') {
      if (side > 0) b.quad(m, [e, at, z0], [a, at, z0], [a, at, z1], [e, at, z1], w, hh);
      else b.quad(m, [a, at, z0], [e, at, z0], [e, at, z1], [a, at, z1], w, hh);
    } else if (side > 0) b.quad(m, [at, a, z0], [at, e, z0], [at, e, z1], [at, a, z1], w, hh);
    else b.quad(m, [at, e, z0], [at, a, z0], [at, a, z1], [at, e, z1], w, hh);
  }

  // a column at (cu, cv): drawn by the box its middle is in (cut to that box); a face drawn where the space is in
  // front of it
  column(cu, cv) {
    const o = this.boxes.find((q) => !q.well && inBox(q.b, cu, cv));
    if (!o) return;
    const b = this.b, h0 = this.h0, H = h0 + this.ceil;
    const u0 = Math.max(o.b[0], cu - C2), u1 = Math.min(o.b[1], cu + C2), v0 = Math.max(o.b[2], cv - C2), v1 = Math.min(o.b[3], cv + C2);
    if (u1 - u0 < 0.05 || v1 - v0 < 0.05) return;
    const seen = (u, v) => this.boxes.some((q) => q.sp === o.sp && !q.well && inBox(q.b, u, v));
    let f = '';
    if (seen(u0 - 0.03, (v0 + v1) / 2)) f += 'x';
    if (seen(u1 + 0.03, (v0 + v1) / 2)) f += 'X';
    if (seen((u0 + u1) / 2, v0 - 0.03)) f += 'y';
    if (seen((u0 + u1) / 2, v1 + 0.03)) f += 'Y';
    if (!f) return;
    b.box('column', u0, u1, v0, v1, h0 + 0.1, H, f);
    b.box('skirt', u0 - 0.01, u1 + 0.01, v0 - 0.01, v1 + 0.01, h0, h0 + 0.1, f);
    if (f.includes('X') && u1 - u0 > 0.6) b.box('label', u1, u1 + 0.01, cv - 0.04, cv + 0.04, h0 + 1.15, h0 + 1.27, 'X');   // a switch plate
    this.block(u0, u1, v0, v1);
  }

  // a fluorescent fitting: a 1.2 m tube under a slim white batten on the ceiling, along v (the photo: thin bright lines)
  lamp(u, v, H) {
    this.b.box('lamp', u - 0.03, u + 0.03, v - 0.6, v + 0.6, H - 0.07, H - 0.04, 'z');
    this.b.box('column', u - 0.06, u + 0.06, v - 0.64, v + 0.64, H - 0.04, H - 0.005, 'xXyYz');
  }

  // ---------------------------------------------------------------- the cores: two lifts and a stair
  // The stair: a flight up and a flight down side by side, rising away from the corridor; walked a few steps the
  // walker is on the next floor (update: under the fade). The ground floor's flight down (지하: not built) and the top
  // floor's flight up (옥상) are shut by a grille. The lifts: two doors in the side wall, a floor indicator over each
  core(k) {
    const b = this.b, wb = this.wb, h0 = this.h0, H = h0 + this.ceil;
    const m = k === 'A' ? (u) => u : (u) => L - u, mr = k === 'A' ? (r) => r : mir;
    const run = (V_B - V_WELL) / 11;
    for (const [dir, span] of [['up', mr(UP_A)], ['down', mr(DN_A)]]) {
      const [ua, ub] = span, s = dir === 'up' ? 1 : -1;
      for (let i = 0; i < 11; i++) {
        const va = V_WELL + i * run, vb = va + run, z = h0 + s * (i + 1) * RISE;
        if (s > 0) b.box('stair', ua, ub, va, vb, z - RISE, z, 'Zy');
        else { b.box('stair', ua, ub, va, vb, z - 0.02, z, 'Z'); b.wallV('stair', ua, ub, va, z, z + RISE, 1); }
      }
      const zEnd = h0 + s * 11 * RISE;
      wb.quad('w', [ua, V_WELL, h0], [ub, V_WELL, h0], [ub, V_B, zEnd], [ua, V_B, zEnd]);
      // handrails along both sides, 0.9 m over the nosings
      for (const u of [ua + 0.06, ub - 0.06]) this.rail(u, V_WELL + 0.1, h0 + 0.9 + s * 0.05, V_B - 0.05, zEnd + 0.9);
      const shut = (dir === 'down' && this.floor === 1) || (dir === 'up' && this.floor === TOP_FLOOR);
      if (shut) {                       // a grille across the flight's mouth
        b.box('black', ua, ub, V_WELL - 0.04, V_WELL - 0.02, h0, h0 + 2.1, 'yY');
        for (let u = ua + 0.1; u < ub; u += 0.12) b.box('metal', u - 0.012, u + 0.012, V_WELL - 0.06, V_WELL - 0.04, h0, h0 + 2.1, 'xXy');
        this.block(ua, ub, V_WELL - 0.1, V_WELL + 0.2);
        this.plate(this.plateMat(dir === 'up' ? '옥상' : '지하', true), 'v', V_WELL - 0.07, (ua + ub) / 2, h0 + 1.6, 0.22, -1);
      }
    }
    // the floor's number on the wall beside the well (the lifts' side)
    const [wa, wc] = mr([E_A, UP_A[0]]);
    const nm = this.plateMat(`${this.floor}층`);
    this.plate(nm, 'v', V_WELL - 0.01, (wa + wc) / 2, h0 + 1.9, 0.36, -1);
    // the lifts: in the side wall u = E_A (facing the hall)
    const uw = m(E_A), side = k === 'A' ? 1 : -1;
    for (const lv of LIFTS) {
      const fu0 = Math.min(uw, uw + side * 0.06), fu1 = Math.max(uw, uw + side * 0.06);
      b.box('metal', fu0, fu1, lv - 0.68, lv - 0.55, h0, h0 + 2.3, 'xXyY');
      b.box('metal', fu0, fu1, lv + 0.55, lv + 0.68, h0, h0 + 2.3, 'xXyY');
      b.box('metal', fu0, fu1, lv - 0.68, lv + 0.68, h0 + 2.18, h0 + 2.3, side > 0 ? 'Xz' : 'xz');
      const du = uw + side * 0.02;
      b.box('liftDoor', Math.min(uw, du), Math.max(uw, du), lv - 0.55, lv - 0.005, h0, h0 + 2.18, side > 0 ? 'X' : 'x');
      b.box('liftDoor', Math.min(uw, du), Math.max(uw, du), lv + 0.005, lv + 0.55, h0, h0 + 2.18, side > 0 ? 'X' : 'x');
      b.box('black', Math.min(uw, du) - 0.001, Math.max(uw, du) + 0.001, lv - 0.005, lv + 0.005, h0, h0 + 2.18, side > 0 ? 'X' : 'x');
      // the indicator: the floors' numbers, this one lit
      this.plate(this.liftMat(), 'u', uw + side * 0.02, lv, h0 + 2.5, 0.16, side);
      this.lifts.push({ k, u: uw + side * 0.9, v: lv });
    }
    // the call button between the doors
    const bu = uw + side * 0.02;
    b.box('metal', Math.min(uw, bu), Math.max(uw, bu), (LIFTS[0] + LIFTS[1]) / 2 - 0.06, (LIFTS[0] + LIFTS[1]) / 2 + 0.06, h0 + 1.0, h0 + 1.25, side > 0 ? 'X' : 'x');
    // a directory of the floors on a stand by the lifts (the 1996 list)
    this.directory(k);
  }
  liftMat() {
    if (!this.M.lift) {
      this.M.lift = new THREE.MeshBasicMaterial({ map: tex(canvas(512, 96, (x, w, h) => {
        x.fillStyle = '#141414'; x.fillRect(0, 0, w, h);
        x.font = `700 56px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
        for (let n = 1; n <= TOP_FLOOR; n++) { x.fillStyle = n === this.floor ? '#ffb43a' : '#5a5040'; x.fillText(String(n), (n - 0.5) * w / TOP_FLOOR, h / 2 + 3); }
      })) });
      this.M.lift.userData.aspect = 512 / 96;
    }
    return 'lift';
  }
  // the 층별 안내 board: each floor and its rooms (the school's list of 1996)
  directory(k) {
    if (!this.M.dir) {
      const lines = [['6층', '일반열람실 · 신문열람실 · 간이매점 · 솟을샘 · 휴게실'], ['5층', '귀중본열람실 · 교수열람실 · 대학원열람실'],
        ['4층', '참고열람실 (참고도서 · 연속간행물 · 신문 · 학위논문)'], ['3층', '일반열람실 · 사회 · 자연과학열람실 · 대출계'],
        ['2층', '일반열람실 · 인문과학열람실 · 대출계 · 복사실 · 가방보관소'], ['1층', '일반열람실 · 한글방 · 사무실'], ['지하', '일반열람실 · 소리도서실']];
      this.M.dir = new THREE.MeshStandardMaterial({ map: tex(canvas(512, 640, (x, w, h) => {
        x.fillStyle = '#1d2b4a'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#f2efe6'; x.font = `700 40px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText('층 별 안 내', w / 2, 44);
        x.fillRect(30, 80, w - 60, 3);
        lines.forEach(([f, t], i) => {
          const y = 120 + i * 74;
          x.fillStyle = f === `${this.floor}층` ? '#ffd27a' : '#f2efe6';
          x.font = `700 32px ${FONT}`; x.textAlign = 'left'; x.fillText(f, 30, y);
          x.font = `500 20px ${FONT}`;
          const words = t.split(' '), rows = [''];
          for (const wd of words) { if (x.measureText(rows.at(-1) + ' ' + wd).width > 370) rows.push(''); rows[rows.length - 1] += (rows.at(-1) ? ' ' : '') + wd; }
          rows.forEach((r2, j) => x.fillText(r2, 110, y - (rows.length - 1) * 12 + j * 24));
        });
      })), roughness: 0.6 });
      this.M.dir.userData.aspect = 512 / 640;
    }
    // (on the corridor's back wall beside the lifts' shaft, facing the corridor)
    const c = k === 'A' ? (U_C0 + E_A) / 2 : L - (U_C0 + E_A) / 2;
    this.plate('dir', 'v', V_K - 0.02, c, this.h0 + 1.45, 1.1, -1);
  }
  // a handrail along v from (va, ha) to (vb, hb) at u: a thin sloping bar
  rail(u, va, ha, vb, hb) {
    const b = this.b, r = 0.025;
    b.quad('metal', [u - r, va, ha + r], [u + r, va, ha + r], [u + r, vb, hb + r], [u - r, vb, hb + r]);
    b.quad('metal', [u + r, va, ha - r], [u - r, va, ha - r], [u - r, vb, hb - r], [u + r, vb, hb - r]);
    b.quad('metal', [u + r, va, ha - r], [u + r, vb, hb - r], [u + r, vb, hb + r], [u + r, va, ha + r]);
    b.quad('metal', [u - r, vb, hb - r], [u - r, va, ha - r], [u - r, va, ha + r], [u - r, vb, hb + r]);
  }

  // ---------------------------------------------------------------- the rooms' things
  // a box's cells: the floor between the columns (the columns' squares and the box's edges)
  cells(bx) {
    const [u0, u1, v0, v1] = bx;
    const gaps = (a, c, lines) => {
      const out = [];
      let s = a;
      for (const l of lines) {
        if (l + C2 <= a || l - C2 >= c) continue;
        if (l - C2 > s + 0.5) out.push([s, l - C2]);
        s = Math.max(s, l + C2);
      }
      if (c > s + 0.5) out.push([s, c]);
      return out;
    };
    const res = [];
    for (const [ua, ub] of gaps(u0, u1, CU)) for (const [va, vb] of gaps(v0, v1, CV)) res.push([ua, ub, va, vb]);
    return res;
  }
  clear(u0, u1, v0, v1) { return !this.keep.some((k) => u1 > k[0] && u0 < k[1] && v1 > k[2] && v0 < k[3]); }
  // on the hall's outer wall (a window's side)
  outer(c) { return c[0] - IN < 0.01 || PU - c[1] < 0.01 || c[2] - IN < 0.01 || PV - c[3] < 0.01; }

  fill(room, r) {
    const kind = room.kind;
    const cells = room.boxes.flatMap((bx) => this.cells(bx));
    // desks of three seats a side along u: one a cell's width, two rows in a deep cell (a walk of a metre between
    // their chairs), one in a shallow one
    const desks = (c, plain) => {
      const cu = (c[0] + c[1]) / 2, cv = (c[2] + c[3]) / 2, dv = c[3] - c[2];
      if (c[1] - c[0] < DESK_L + 0.4 || dv < 2.6) return;
      for (const d of dv > 5.5 ? [-1.7, 1.7] : [0]) {
        if (this.clear(cu - DESK_L / 2, cu + DESK_L / 2, cv + d - 1.2, cv + d + 1.2)) this.desk(cu, cv + d, r, plain);
      }
    };
    if (kind === 'study' || kind === 'tables') for (const c of cells) desks(c, kind === 'tables');
    else if (['stacks', 'reference', 'theses', 'periodicals'].includes(kind)) {
      const H = kind === 'reference' ? 1.5 : kind === 'periodicals' ? 1.6 : 2.1, gap = kind === 'theses' ? 1.35 : 1.7;
      let stands = kind === 'periodicals';
      for (const c of cells) {
        if (room.loan && Math.abs(c[1] - U_C0) < 0.01 && c[2] < V_K && c[3] > V_K) { this.loanDesk(c, r); continue; }
        if (this.outer(c) || (kind === 'reference' && r() < 0.35)) { desks(c, true); continue; }
        if (stands && c[3] - c[2] > 4 && c[1] - c[0] > 5) { this.newsStands(c, r, 2); stands = false; continue; }
        this.stacks(c, H, gap, kind === 'periodicals' ? 'mags' : 'books', r);
      }
    } else if (kind === 'lobby') this.lobby(room, r);
    else if (kind === 'loan') this.loanCounter(room.boxes[0], r);
    else if (kind === 'bags') this.bags(room.boxes[0]);
    else if (kind === 'copy') this.copyRoom(room.boxes[0]);
    else if (kind === 'hangul') this.hangul(room.boxes[0], r);
    else if (kind === 'news') { for (const c of cells) this.newsStands(c, r, 2, true); }
    else if (kind === 'lounge') this.lounge(room.boxes[0], r);
    else if (kind === 'shop') this.shop(room.boxes[0], r);
    else if (kind === 'cafeteria') this.cafeteria(room, cells, r);
  }

  // a desk of three seats a side along u at (cu, cv): the top, its end boards and the board down its middle, the
  // partition over the middle and the boards between the seats; a chair at each seat; somebody sitting at some, books
  // or a bag left at others, the rest empty. plain: an open table (no partition, no boards)
  desk(cu, cv, r, plain = false) {
    const b = this.b, h0 = this.h0, L2 = DESK_L / 2, D = DESK_D;
    b.box(plain ? 'laminate' : 'wood', cu - L2, cu + L2, cv - D, cv + D, h0 + TOP - 0.03, h0 + TOP);
    for (const e of [-L2, L2 - 0.03]) b.box('wood', cu + e, cu + e + 0.03, cv - D + 0.02, cv + D - 0.02, h0, h0 + TOP - 0.03, 'xXyY');
    b.box('wood', cu - L2 + 0.03, cu + L2 - 0.03, cv - 0.01, cv + 0.01, h0 + 0.15, h0 + TOP - 0.03, 'yY');
    if (!plain) {
      b.box('wood', cu - L2, cu + L2, cv - 0.015, cv + 0.015, h0 + TOP, h0 + TOP + 0.42);          // the partition
      b.box('wood', cu - L2, cu + L2, cv - 0.05, cv + 0.05, h0 + TOP + 0.42, h0 + TOP + 0.44);     // its cap
      for (let k = 0; k <= 3; k++) {                                     // the boards between the seats
        const u = cu - L2 + k * SEAT;
        const [u0, u1] = k === 0 ? [u, u + 0.025] : k === 3 ? [u - 0.025, u] : [u - 0.0125, u + 0.0125];
        for (const s of [-1, 1]) {
          const [v0, v1] = s < 0 ? [cv - 0.5, cv - 0.015] : [cv + 0.015, cv + 0.5];
          b.box('wood', u0, u1, v0, v1, h0 + TOP, h0 + TOP + 0.3, 'xXyYZ');
        }
      }
    }
    this.block(cu - L2, cu + L2, cv - D, cv + D, true);
    for (let k = 0; k < 3; k++) {
      const su = cu - L2 + (k + 0.5) * SEAT;
      for (const s of [-1, 1]) {
        // the seat number on the partition, over the seat (the photo's small white tags)
        if (!plain) {
          const lv = cv + s * 0.017;
          b.box('label', su - 0.04, su + 0.04, Math.min(lv, cv + s * 0.015), Math.max(lv, cv + s * 0.015), h0 + TOP + 0.33, h0 + TOP + 0.39, s > 0 ? 'Y' : 'y');
        }
        const who = r();
        const sat = who < 0.32, kept = !sat && who < 0.62;
        const sv = cv + s * (D + (sat ? CHAIR_OFF : 0.24 + r() * 0.1));
        this.chair(su, sv, s, sat ? 0 : (r() - 0.5) * 0.3);
        if (sat || kept) this.things(su, cv + s * (D * 0.55), s, r, sat);
        if (sat) this.seats.push({ u: su, v: sv, s });
      }
    }
  }

  // a wooden chair at (u, v) facing the desk (towards -s along v), turned a little (rad)
  chair(u, v, s, turn, m = 'woodLight') {
    const h0 = this.h0, w = 0.21;
    const lb = new Builder({ ...this.f });
    const [x, y] = this.cxy(u, v);
    lb.f = { x, y, z: 0, c: Math.cos(Math.atan2(this.f.s, this.f.c) + turn), s: Math.sin(Math.atan2(this.f.s, this.f.c) + turn) };
    // (in the chair's own frame: its back towards +s·v)
    lb.box(m, -w, w, -w, w, h0 + 0.42, h0 + 0.45);
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lb.box(m, a * w - (a > 0 ? 0.03 : 0), a * w + (a < 0 ? 0.03 : 0), c * w - (c > 0 ? 0.03 : 0), c * w + (c < 0 ? 0.03 : 0), h0, h0 + 0.42, 'xXyY');
    const bv = s * (w - 0.015);
    for (const a of [-1, 1]) lb.box(m, a * w - (a > 0 ? 0.03 : 0), a * w + (a < 0 ? 0.03 : 0), bv - 0.015, bv + 0.015, h0 + 0.45, h0 + 0.86, 'xXyY');
    lb.box(m, -w, w, bv - 0.015, bv + 0.015, h0 + 0.7, h0 + 0.86);
    for (const k of [-0.5, 0, 0.5]) lb.box(m, k * w * 0.9 - 0.012, k * w * 0.9 + 0.012, bv - 0.01, bv + 0.01, h0 + 0.45, h0 + 0.7, 'xXyY');
    this.merge(lb);
    this.col.addCircle(x, y, 0.24);
  }

  // what is left on a desk (and its chair): an open book, a stack of books, a bag or a box; with somebody sitting there
  // the open book and maybe a pencil case
  things(u, v, s, r, sat) {
    const b = this.b, h0 = this.h0, z = h0 + TOP;
    const T = (k) => 'thing' + (k % 8);
    // an open book: two pages, a little tilted apart
    const ob = (cu, cv) => { b.box('paper', cu - 0.21, cu - 0.005, cv - 0.14, cv + 0.14, z, z + 0.015); b.box('paper', cu + 0.005, cu + 0.21, cv - 0.14, cv + 0.14, z, z + 0.015); };
    const n = r();
    if (sat || n < 0.4) ob(u + (r() - 0.5) * 0.15, v);
    if (!sat || r() < 0.5) {                                            // a stack of books at the partition
      const k = Math.floor(r() * 3) + 1;
      let zz = z;
      for (let q = 0; q < k; q++) {
        const hh = 0.025 + r() * 0.03, du = (r() - 0.5) * 0.05;
        b.box(T(Math.floor(r() * 8)), u + 0.18 + du - 0.12, u + 0.18 + du + 0.12, v - s * 0.08 - 0.09, v - s * 0.08 + 0.09, zz, zz + hh);
        zz += hh;
      }
    }
    if (!sat && n > 0.6) {                                              // a bag on the seat, or a box on the desk
      if (r() < 0.6) {
        const sv = v + s * (DESK_D * 0.45 + 0.28);
        b.box(T(5 + Math.floor(r() * 2)), u - 0.16, u + 0.16, sv - 0.1, sv + 0.1, h0 + 0.45, h0 + 0.8);
      } else b.box(T(2), u - 0.2, u + 0.2, v - 0.12, v + 0.12, z, z + 0.16);
    }
  }

  // rows of double-faced shelves along v in a cell (gap: middle to middle), H high: books both sides, steel ends
  stacks(c, H, gap, m, r) {
    const b = this.b, h0 = this.h0;
    const n = Math.floor((c[1] - c[0] - 0.9) / gap);
    if (n < 1) return;
    const u0 = (c[0] + c[1]) / 2 - (n - 1) * gap / 2, v0 = c[2] + 0.85, v1 = c[3] - 0.85;
    if (v1 - v0 < 1.2) return;
    for (let k = 0; k < n; k++) {
      const u = u0 + k * gap, a = u - 0.27, e = u + 0.27;
      if (!this.clear(a, e, v0, v1)) continue;
      b.quad(m, [a, v1, h0 + 0.08], [a, v0, h0 + 0.08], [a, v0, h0 + H], [a, v1, h0 + H], 1, H);
      b.quad(m, [e, v0, h0 + 0.08], [e, v1, h0 + 0.08], [e, v1, h0 + H], [e, v0, h0 + H], 1, H);
      b.box('steel', a, e, v0 - 0.03, v1 + 0.03, h0 + H, h0 + H + 0.03, 'xXyYZ');
      b.box('steel', a, e, v0 - 0.03, v0, h0, h0 + H, 'xXy');
      b.box('steel', a, e, v1, v1 + 0.03, h0, h0 + H, 'xXY');
      b.box('steel', a - 0.01, e + 0.01, v0, v1, h0, h0 + 0.08, 'xX');
      this.block(a, e, v0 - 0.03, v1 + 0.03, true);
      // somebody looking for a book in some aisles
      if (r() < 0.12) { const sd = r() < 0.5 ? -1 : 1; this.stands.push({ u: u + sd * gap / 2, v: v0 + 0.6 + r() * (v1 - v0 - 1.2), du: -sd, dv: 0 }); }
    }
  }

  // a shelf along u against a wall at v (its back), its books facing s along v, H high
  wallShelf(a, e, v, s, H, m) {
    const b = this.b, h0 = this.h0, f = v + s * 0.35, [v0, v1] = s > 0 ? [v, f] : [f, v];
    if (s > 0) b.quad(m, [e, f, h0 + 0.08], [a, f, h0 + 0.08], [a, f, h0 + H], [e, f, h0 + H], 1, H);
    else b.quad(m, [a, f, h0 + 0.08], [e, f, h0 + 0.08], [e, f, h0 + H], [a, f, h0 + H], 1, H);
    b.box('steel', a, e, v0, v1, h0 + H, h0 + H + 0.03, 'xXyYZ');
    b.box('steel', a - 0.03, a, v0, v1, h0, h0 + H, 'xyY');
    b.box('steel', e, e + 0.03, v0, v1, h0, h0 + H, 'XyY');
    b.box('steel', a, e, v0, v1, h0, h0 + 0.08, s > 0 ? 'Y' : 'y');
    this.block(a - 0.03, e + 0.03, v0, v1, true);
  }

  // the newspapers: slanted stands in rows along u (a paper on each), readers standing at some. real: the season's
  // 연세춘추 on them (PAPERS: a page each, readable at the stand), else grey columns
  newsStands(c, r, rows, real = false) {
    const b = this.b, h0 = this.h0;
    const vs = rows === 2 && c[3] - c[2] > 4.4 ? [c[2] + (c[3] - c[2]) * 0.3, c[2] + (c[3] - c[2]) * 0.7] : [(c[2] + c[3]) / 2];
    for (const v of vs) {
      for (let u = c[0] + 1.0; u < c[1] - 0.8; u += 1.5) {
        if (!this.clear(u - 0.6, u + 0.6, v - 0.5, v + 0.5)) continue;
        b.box('oak', u - 0.04, u + 0.04, v - 0.04, v + 0.04, h0, h0 + 1.05, 'xXyY');
        b.box('oak', u - 0.35, u + 0.35, v - 0.3, v + 0.3, h0, h0 + 0.04, 'xXyYZ');
        // the slanted top, the paper on it facing -v (a reader on that side)
        b.quad('oak', [u + 0.6, v + 0.32, h0 + 1.0], [u - 0.6, v + 0.32, h0 + 1.0], [u - 0.6, v - 0.32, h0 + 1.25], [u + 0.6, v - 0.32, h0 + 1.25]);
        b.quad('oak', [u - 0.6, v + 0.32, h0 + 0.99], [u + 0.6, v + 0.32, h0 + 0.99], [u + 0.6, v - 0.32, h0 + 1.24], [u - 0.6, v - 0.32, h0 + 1.24]);
        const look = real ? this.paperStands.length % PAPER_LOOKS : -1;
        b.quad(real ? 'paper' + look : 'newspaper', [u + 0.55, v + 0.3, h0 + 1.015], [u - 0.55, v + 0.3, h0 + 1.015], [u - 0.55, v - 0.3, h0 + 1.26], [u + 0.55, v - 0.3, h0 + 1.26], 1.1, 0.65);
        if (real) this.paperStands.push({ u, v, look });
        this.block(u - 0.6, u + 0.6, v - 0.33, v + 0.33, true);
        if (r() < 0.35) this.stands.push({ u, v: v + 0.75, du: 0, dv: -1 });
      }
    }
  }

  // 대출계: a counter across the cell, a returns shelf behind it, staff behind
  loanDesk(c, r) {
    const b = this.b, h0 = this.h0, v = c[2] + (c[3] - c[2]) * 0.55, u0 = c[0] + 0.8, u1 = c[1] - 1.6;
    b.box('oak', u0, u1, v - 0.35, v + 0.35, h0, h0 + 1.0);
    b.box('laminate', u0 - 0.03, u1 + 0.03, v - 0.4, v + 0.38, h0 + 1.0, h0 + 1.03);
    this.block(u0, u1, v - 0.35, v + 0.35, true);
    this.wallShelf(u0, u1, v + 1.8, -1, 1.5, 'books');
    this.stands.push({ u: (u0 + u1) / 2, v: v + 0.75, du: 0, dv: -1, staff: true });
    this.plate(this.plateMat('대출계', true), 'v', v - 0.36, (u0 + u1) / 2, h0 + 0.65, 0.22, -1);
  }
  // the 대출계 open to the corridor (3층): a long counter facing it, shelves behind, the catalogue's cabinets before it
  loanCounter(bx, r) {
    const b = this.b, h0 = this.h0, v = V_K + 2.0, u0 = bx[0] + 3.5, u1 = bx[1] - 3.5;
    b.box('oak', u0, u1, v - 0.35, v + 0.35, h0, h0 + 1.0);
    b.box('laminate', u0 - 0.03, u1 + 0.03, v - 0.4, v + 0.38, h0 + 1.0, h0 + 1.03);
    this.block(u0, u1, v - 0.35, v + 0.35, true);
    for (const u of [u0 + 2, (u0 + u1) / 2, u1 - 2]) this.stands.push({ u, v: v + 0.8, du: 0, dv: -1, staff: true });
    this.terminal((u0 + u1) / 2 - 1.2, v, h0 + 1.03, -1);
    this.terminal((u0 + u1) / 2 + 1.2, v, h0 + 1.03, -1);
    this.wallShelf(bx[0] + 0.6, CU[4] - C2 - 0.2, bx[3], -1, 1.8, 'books');
    this.wallShelf(CU[5] + C2 + 0.2, bx[1] - 0.6, bx[3], -1, 1.8, 'books');
    // the plate over the counter, hung from the ceiling
    const pm = this.plateMat('대출계');
    this.plate(pm, 'v', v - 0.5, (u0 + u1) / 2, h0 + this.ceil - 0.35, 0.34, -1);
  }
  // a terminal (a beige box, a green screen) on a top at z, its screen facing s along v
  terminal(u, v, z, s) {
    const b = this.b;
    b.box('beige', u - 0.2, u + 0.2, v - 0.2, v + 0.2, z, z + 0.36);
    const sv = v + s * 0.201;
    if (s < 0) b.quad('screen', [u - 0.15, sv, z + 0.08], [u + 0.15, sv, z + 0.08], [u + 0.15, sv, z + 0.3], [u - 0.15, sv, z + 0.3]);
    else b.quad('screen', [u + 0.15, sv, z + 0.08], [u - 0.15, sv, z + 0.08], [u - 0.15, sv, z + 0.3], [u + 0.15, sv, z + 0.3]);
  }

  // 가방보관소: a counter inside the door, cubbies round the walls and in a row down the middle
  bags(bx) {
    const b = this.b, h0 = this.h0, [u0, u1, v0, v1] = bx;
    const cub = (a, e, va, vb, faces) => {
      if (faces.includes('x')) b.quad('cubby', [a, vb, h0], [a, va, h0], [a, va, h0 + 2.0], [a, vb, h0 + 2.0], 1, 2);
      if (faces.includes('X')) b.quad('cubby', [e, va, h0], [e, vb, h0], [e, vb, h0 + 2.0], [e, va, h0 + 2.0], 1, 2);
      if (faces.includes('y')) b.quad('cubby', [a, va, h0], [e, va, h0], [e, va, h0 + 2.0], [a, va, h0 + 2.0], 1, 2);
      if (faces.includes('V')) b.quad('cubby', [e, vb, h0], [a, vb, h0], [a, vb, h0 + 2.0], [e, vb, h0 + 2.0], 1, 2);
      b.box('oak', a, e, va, vb, h0 + 2.0, h0 + 2.03, 'Z');
      this.block(a, e, va, vb, true);
    };
    cub(u0 + 0.8, u1 - 0.8, v1 - 0.45, v1, 'y');                         // along the back wall
    cub(u0 + 2.5, u1 - 2.5, (v0 + v1) / 2 + 0.6, (v0 + v1) / 2 + 1.05, 'yV');
    const v = v0 + 1.6;
    b.box('oak', u0 + 0.4, u1 - 3.0, v - 0.3, v + 0.3, h0, h0 + 1.0);
    b.box('laminate', u0 + 0.37, u1 - 2.97, v - 0.33, v + 0.33, h0 + 1.0, h0 + 1.03);
    this.block(u0 + 0.4, u1 - 3.0, v - 0.3, v + 0.3, true);
    this.stands.push({ u: (u0 + u1) / 2 - 1.5, v: v + 0.7, du: 0, dv: -1, staff: true });
  }
  // 복사실: copiers along the back wall, a counter by the door, boxes of paper
  copyRoom(bx) {
    const b = this.b, h0 = this.h0, [u0, u1, v0, v1] = bx;
    for (let u = u0 + 1.5; u < u1 - 1.0; u += 1.8) {
      b.box('beige', u - 0.55, u + 0.55, v1 - 0.8, v1 - 0.1, h0, h0 + 0.95);
      b.box('black', u - 0.45, u + 0.45, v1 - 0.75, v1 - 0.25, h0 + 0.95, h0 + 1.0, 'xXyYZ');
      this.block(u - 0.55, u + 0.55, v1 - 0.8, v1 - 0.1, true);
    }
    for (const u of [u0 + 1.0, u0 + 1.5]) b.box('paper', u - 0.2, u + 0.2, v1 - 2.0, v1 - 1.7, h0, h0 + 0.28);
    const v = v0 + 2.2;
    b.box('oak', u0 + 2.0, u1 - 0.4, v - 0.3, v + 0.3, h0, h0 + 1.0);
    b.box('laminate', u0 + 1.97, u1 - 0.37, v - 0.33, v + 0.33, h0 + 1.0, h0 + 1.03);
    this.block(u0 + 2.0, u1 - 0.4, v - 0.3, v + 0.3, true);
    this.stands.push({ u: (u0 + u1) / 2 + 1.0, v: v + 0.7, du: 0, dv: -1, staff: true });
  }
  // 한글방: magazines on slanted racks along the back wall, tables with the catalogue's terminals (목록 단말기)
  hangul(bx, r) {
    const [u0, u1, v0, v1] = bx;
    this.wallShelf(u0 + 0.8, CU[4] - C2 - 0.2, v1, -1, 1.6, 'mags');
    this.wallShelf(CU[4] + C2 + 0.2, CU[5] - C2 - 0.2, v1, -1, 1.6, 'mags');
    this.wallShelf(CU[5] + C2 + 0.2, u1 - 0.8, v1, -1, 1.6, 'mags');
    for (const c of this.cells([u0, u1, v0, v1 - 1.6])) {
      const cu = (c[0] + c[1]) / 2, cv = (c[2] + c[3]) / 2;
      if (c[1] - c[0] < 3.2 || !this.clear(cu - 1.6, cu + 1.6, cv - 1.2, cv + 1.2)) continue;
      this.desk(cu, cv, r, true);
      this.terminal(cu - 0.9, cv, this.h0 + TOP, -1);
      this.terminal(cu + 0.9, cv, this.h0 + TOP, 1);
    }
  }
  // the lobby: inside the main door a line of gates (출입 확인: the 출입대출증 at a gate), the card catalogue's cabinets
  // beyond (1996: 로비에 카드목록), a desk by the gates
  lobby(room, r) {
    const b = this.b, h0 = this.h0, [u0, u1] = room.boxes[0];
    const gv = this.GV = 11.0, n = 5, cab = 0.3, gap = 0.85, span = n * cab + (n - 1) * gap, g0 = L / 2 - span / 2;
    for (let k = 0; k < n; k++) {
      const x0 = g0 + k * (cab + gap);
      b.box('cabinet', x0, x0 + cab, gv - 0.6, gv + 0.6, h0, h0 + 0.95);
      b.box('black', x0 + 0.02, x0 + cab - 0.02, gv - 0.45, gv - 0.2, h0 + 0.95, h0 + 0.96, 'Z');
      this.block(x0, x0 + cab, gv - 0.6, gv + 0.6);
      if (k < n - 1) this.gates.push({ u: x0 + cab + gap / 2, ua: x0 + cab, gap, o: this.block(x0 + cab, x0 + cab + gap, gv - 0.03, gv + 0.03, true), open: false, t: 0 });
    }
    // rails from the end gates to the walls, a desk on the inside by the south rail
    const rail = (a, e) => {
      b.box('metal', a, e, gv - 0.03, gv + 0.03, h0 + 0.95, h0 + 1.0);
      for (let u = a; u <= e; u += 1.0) b.box('metal', u - 0.025, u + 0.025, gv - 0.025, gv + 0.025, h0, h0 + 0.95, 'xXyY');
      this.block(a, e, gv - 0.05, gv + 0.05);
    };
    rail(u0, g0);
    rail(g0 + span, u1);
    b.box('oak', g0 - 3.6, g0 - 1.0, gv + 0.8, gv + 1.5, h0, h0 + 0.85);
    b.box('laminate', g0 - 3.63, g0 - 0.97, gv + 0.77, gv + 1.53, h0 + 0.85, h0 + 0.88);
    this.block(g0 - 3.6, g0 - 1.0, gv + 0.8, gv + 1.5, true);
    this.chair(g0 - 2.3, gv + 2.0, 1, 0);
    this.keep.push([g0 - 0.5, g0 + span + 0.5, gv - 2.0, gv + 2.0], [L / 2 - 3, L / 2 + 3, IN, gv]);
    // the card catalogue: two runs of cabinets (1.3 m, drawers all round), the walk to the corridor between them
    const cat = (a, e, v) => {
      b.quad('drawers', [a, v - 0.3, h0], [e, v - 0.3, h0], [e, v - 0.3, h0 + 1.3], [a, v - 0.3, h0 + 1.3], 0.5, 0.5);
      b.quad('drawers', [e, v + 0.3, h0], [a, v + 0.3, h0], [a, v + 0.3, h0 + 1.3], [e, v + 0.3, h0 + 1.3], 0.5, 0.5);
      b.box('oak', a, e, v - 0.32, v + 0.32, h0 + 1.3, h0 + 1.34);
      b.box('oak', a, e, v - 0.3, v + 0.3, h0, h0 + 1.3, 'xX');
      this.block(a, e, v - 0.3, v + 0.3, true);
    };
    for (const v of [15.6, 18.4]) { cat(u0 + 1.6, CU[4] - C2 - 0.6, v); cat(CU[5] + C2 + 0.6, u1 - 1.6, v); }
    // a bench either side of the door, inside
    for (const u of [u0 + 1.5, u1 - 4.5]) { b.box('vinyl', u, u + 3, IN + 0.6, IN + 1.05, h0 + 0.3, h0 + 0.45); b.box('steel', u + 0.1, u + 2.9, IN + 0.65, IN + 1.0, h0, h0 + 0.3, 'xXyY'); this.block(u, u + 3, IN + 0.6, IN + 1.05, true); }
  }
  makeGateArms() {
    if (!this.gates.length) return;
    const g = new THREE.BoxGeometry(0.5, 0.04, 0.04).translate(0.25, 0, 0), ang = Math.atan2(this.f.s, this.f.c);
    for (const gt of this.gates) {
      const pivot = new THREE.Group(), [x, y] = this.cxy(gt.ua, this.GV);
      pivot.position.set(x, this.h0 + 0.88, -y);
      pivot.rotation.y = ang;
      const m = new THREE.Mesh(g, this.M.metal);
      pivot.add(m);
      this.scene.add(pivot);
      gt.mesh = m;
    }
  }
  // 휴게실: vending machines against the south wall, in each bay a low table between two benches
  lounge(bx, r) {
    const b = this.b, h0 = this.h0, [u0] = bx;
    for (const v of [9.4, 10.4, 11.4]) {                       // (facing +u, between the columns)
      b.box('beige', u0, u0 + 0.75, v - 0.45, v + 0.45, h0, h0 + 1.8, 'yYZ');
      b.quad('vend', [u0 + 0.75, v - 0.45, h0], [u0 + 0.75, v + 0.45, h0], [u0 + 0.75, v + 0.45, h0 + 1.8], [u0 + 0.75, v - 0.45, h0 + 1.8], 0.9, 1.8);
      this.block(u0, u0 + 0.75, v - 0.45, v + 0.45);
    }
    // a bench along u at v, its back towards s (the sitter facing -s)
    const bench = (a, e, v, s) => {
      b.box('vinyl', a, e, v - 0.22, v + 0.22, h0 + 0.3, h0 + 0.45);
      b.box('vinyl', a, e, v + s * 0.22 - 0.04, v + s * 0.22 + 0.04, h0 + 0.45, h0 + 0.85, 'xXyYZ');
      b.box('steel', a + 0.1, e - 0.1, v - 0.18, v + 0.18, h0, h0 + 0.3, 'xXyY');
      this.block(a, e, v - 0.26, v + 0.26, true);
      for (let u = a + 0.5; u < e - 0.3; u += 1.1) if (r() < 0.4) this.seats.push({ u, v: v - s * 0.05, s, bench: true });
    };
    for (const c of this.cells(bx)) {
      const cu = (c[0] + c[1]) / 2, cv = (c[2] + c[3]) / 2;
      if (c[1] - c[0] < 3.4 || c[3] - c[2] < 3.4 || !this.clear(cu - 1.6, cu + 1.6, cv - 1.4, cv + 1.4)) continue;
      b.box('laminate', cu - 0.8, cu + 0.8, cv - 0.35, cv + 0.35, h0 + 0.42, h0 + 0.45);
      b.box('steel', cu - 0.05, cu + 0.05, cv - 0.05, cv + 0.05, h0, h0 + 0.42, 'xXyY');
      this.block(cu - 0.8, cu + 0.8, cv - 0.35, cv + 0.35, true);
      bench(cu - 1.4, cu + 1.4, cv - 1.05, -1);
      bench(cu - 1.4, cu + 1.4, cv + 1.05, 1);
    }
  }
  // 간이매점: a counter, shelves of snacks behind, a fridge, a few small tables
  shop(bx, r) {
    const b = this.b, h0 = this.h0, [u0, u1, v0, v1] = bx;
    const v = v0 + 2.6;
    b.box('oak', u0 + 0.8, u1 - 0.8, v - 0.35, v + 0.35, h0, h0 + 0.95);
    b.box('laminate', u0 + 0.77, u1 - 0.77, v - 0.38, v + 0.38, h0 + 0.95, h0 + 0.98);
    this.block(u0 + 0.8, u1 - 0.8, v - 0.35, v + 0.35, true);
    this.wallShelf(u0 + 1.0, u1 - 1.0, IN, 1, 1.6, 'mags');
    b.box('wall', u0 + 0.1, u0 + 0.9, IN + 0.1, IN + 0.8, h0, h0 + 1.9);
    b.quad('glass', [u0 + 0.9, IN + 0.15, h0 + 0.3], [u0 + 0.9, IN + 0.75, h0 + 0.3], [u0 + 0.9, IN + 0.75, h0 + 1.8], [u0 + 0.9, IN + 0.15, h0 + 1.8]);
    this.stands.push({ u: (u0 + u1) / 2, v: v - 0.75, du: 0, dv: 1, staff: true });
    for (let u = u0 + 1.5; u < u1 - 1.0; u += 2.4) this.smallTable(u, v + 3.4, r);
  }
  // a small square table, a chair each side along v
  smallTable(u, v, r) {
    const b = this.b, h0 = this.h0;
    if (!this.clear(u - 0.45, u + 0.45, v - 1.0, v + 1.0)) return;
    b.box('laminate', u - 0.4, u + 0.4, v - 0.4, v + 0.4, h0 + 0.71, h0 + 0.74);
    b.box('steel', u - 0.04, u + 0.04, v - 0.04, v + 0.04, h0, h0 + 0.71, 'xXyY');
    this.block(u - 0.4, u + 0.4, v - 0.4, v + 0.4, true);
    for (const s of [-1, 1]) {
      const sat = r() < 0.4, sv = v + s * (0.4 + (sat ? CHAIR_OFF : 0.28));
      this.chair(u, sv, s, sat ? 0 : (r() - 0.5) * 0.3, 'steel');
      if (sat) this.seats.push({ u, v: sv, s });
    }
  }
  // 솟을샘 (식당): a serving counter along the end wall, long tables in rows
  cafeteria(room, cells, r) {
    const b = this.b, h0 = this.h0;
    const u = PU - 1.4, va = V_C + 1.0, vb = V_B - 1.0;
    b.box('steel', u - 0.4, u + 0.4, va, vb, h0, h0 + 0.9);
    b.box('metal', u - 0.75, u - 0.45, va, vb, h0 + 0.85, h0 + 0.88);
    this.block(u - 0.4, u + 0.4, va, vb, true);
    for (const v of [va + 1.5, (va + vb) / 2, vb - 1.5]) this.stands.push({ u: u + 0.8, v, du: -1, dv: 0, staff: true });
    this.plate(this.plateMat('솟을샘'), 'u', PU - 0.01, (V_C + V_B) / 2, h0 + 2.3, 0.4, -1);
    for (const c of cells) {
      if (c[1] > u - 1.4 && c[2] < V_B) continue;                    // (the counter's cells)
      const cu = (c[0] + c[1]) / 2, cv = (c[2] + c[3]) / 2;
      if (c[1] - c[0] < 3.2 || c[3] - c[2] < 2.6) continue;
      for (const d of c[3] - c[2] > 5.5 ? [-1.5, 1.5] : [0]) if (this.clear(cu - 1.6, cu + 1.6, cv + d - 1.2, cv + d + 1.2)) this.canteenTable(cu, cv + d, r);
    }
  }
  canteenTable(cu, cv, r) {
    const b = this.b, h0 = this.h0, L2 = 1.2, D = 0.4;
    b.box('laminate', cu - L2, cu + L2, cv - D, cv + D, h0 + 0.71, h0 + 0.74);
    for (const e of [-L2 + 0.1, L2 - 0.1]) b.box('steel', cu + e - 0.03, cu + e + 0.03, cv - 0.03, cv + 0.03, h0, h0 + 0.71, 'xXyY');
    this.block(cu - L2, cu + L2, cv - D, cv + D, true);
    for (const k of [-0.6, 0.6]) for (const s of [-1, 1]) {
      const sat = r() < 0.3, sv = cv + s * (D + (sat ? CHAIR_OFF : 0.26));
      this.chair(cu + k, sv, s, sat ? 0 : (r() - 0.5) * 0.3, 'steel');
      if (sat) { this.seats.push({ u: cu + k, v: sv, s }); this.b.box('paper', cu + k - 0.18, cu + k + 0.18, cv + s * 0.2 - 0.13, cv + s * 0.2 + 0.13, h0 + 0.74, h0 + 0.76); }
    }
  }

  // a builder's faces into the room's (a chair turned on its own frame)
  merge(lb) {
    for (const [m, P] of lb.parts) {
      const Q = this.b.part(m), k = Q.p.length / 3;
      Q.p.push(...P.p); Q.n.push(...P.n); Q.uv.push(...P.uv);
      Q.i.push(...P.i.map((i) => i + k));
    }
  }

  // ---------------------------------------------------------------- each frame
  update(dt, player) {
    this.t += dt;
    const [u, v] = this.uv(player.pos.x, -player.pos.z), h = player.pos.y - this.h0;
    if (this.switching) return;
    // the stairs: a few steps up or down a flight and the walker is on the next floor (armed once it has been off them)
    const well = this.boxes.find((o) => o.well && inBox(o.b, u, v));
    if (!well) this.armed = true;
    else if (this.armed && ((well.well === 'up' && h > 0.9) || (well.well === 'down' && h < -0.9))) {
      this.switching = true;
      this.onFloor?.(this.floor + (well.well === 'up' ? 1 : -1), `${well.core}-${well.well}`);
      return;
    }
    // out by the main door, once the walker has been past the bench
    if (this.floor === 1) {
      if (v > IN + 3) this.outArmed = true;
      if (this.outArmed && v < IN + 1.1 && Math.abs(u - L / 2) < 2.6) { this.outArmed = false; this.switching = true; this.onLeave?.(); return; }
      this.updateGates(dt, u, v, h);
    }
    for (const p of this.people) p.a.mixer.update(dt);
  }
  // a gate opens as the walker comes up to it from either side; from the door's side it shows its card first
  updateGates(dt, u, v, h) {
    for (const g of this.gates) {
      const rel = v - this.GV, near = Math.abs(h) < 0.6 && Math.abs(u - g.u) < 0.55 && Math.abs(rel) < 0.95;
      if (near && !g.open) {
        g.open = true; g.t = 0;
        if (rel < 0 && this.t - (this.cardSaid ?? -9) > 6) { this.cardSaid = this.t; this.say?.('출입대출증(학생증)을 보이고 들어가요'); }
      }
      if (g.open) {
        g.t += dt;
        if (!near && g.t > 0.8 && (Math.abs(rel) > 1.1 || Math.abs(u - g.u) > 1.0)) g.open = false;
      }
      g.o.off = g.open;
      const want = g.open ? -1.35 : 0;
      g.mesh.rotation.z += (want - g.mesh.rotation.z) * Math.min(1, dt * 10);
    }
  }
  // the lift within reach, or null
  liftNear(player) {
    const [u, v] = this.uv(player.pos.x, -player.pos.z);
    if (Math.abs(player.pos.y - this.h0) > 0.5) return null;
    return this.lifts.find((q) => Math.abs(u - q.u) < 1.0 && Math.abs(v - q.v) < 0.7) ?? null;
  }
  // the place's name at (x, y campus, z: the walker's feet), for the HUD and a note put there
  placeAt(x, y) {
    const [u, v] = this.uv(x, y), o = this.boxAt(u, v);
    const what = o?.room ? (o.room.sub ? `${o.room.name} (${o.room.sub})` : o.room.name) : o?.name ?? '';
    return `중앙도서관 ${this.floor}층${what ? ' ' + what : ''}`;
  }
  prompt(player, mobile) {
    if (this.liftNear(player)) return `승강기 · ${mobile ? '눌러서 ' : ''}층 고르기`;
    return this.paperNear(player) ? `연세춘추 · ${mobile ? '눌러서 ' : ''}읽기` : null;
  }
  action(player) {
    const p = !this.liftNear(player) && this.paperNear(player);
    if (p) { this.read?.(p); return !!this.read; }
    const q = this.liftNear(player);
    if (!q || !this.pick) return false;
    const opts = [];
    for (let n = 1; n <= TOP_FLOOR; n++) if (n !== this.floor) opts.push({ label: n === 1 ? '1층 (로비)' : `${n}층`, value: n });
    this.pick('몇 층으로 갈까요?', opts).then((n) => { if (n) { this.switching = true; this.onFloor?.(n, `${q.k}-lift`); } });
    return true;
  }
  // the camera behind the walker (player.js camClip): in front of the walls and ceilings between it and the head
  camClip(head, cam) {
    const d = this._cd || (this._cd = new THREE.Vector3());
    d.subVectors(cam, head);
    const len = d.length();
    if (len < 0.05) return;
    d.divideScalar(len);
    this.camRay.set(head, d);
    this.camRay.far = len + 0.3;
    const hit = this.camRay.intersectObjects(this.camMeshes, false)[0];
    if (hit) cam.copy(head).addScaledVector(d, Math.max(0.15, hit.distance - 0.35));
  }

  // students at the desks (the game's students in crowd colours), sitting facing the desk, and a few standing at the
  // shelves, the papers and behind the counters; four per frame (a model takes 2 - 3 ms; a frame of the campus under
  // the fade, many more)
  async populate() {
    const { cast } = this.o;
    if (!cast) return;
    const r = rnd(61 + this.floor), mob = this.o.mobile;
    const n = Math.min(this.seats.length, mob ? 10 : 28), m = Math.min(this.stands.length, mob ? 3 : 8);
    // the seats taken nearest where the walker comes in first (seen first), then spread about the floor
    const [eu, ev] = this.uv(...Object.values(this.startAt()).slice(0, 2));
    const seats = this.seats.map((s) => ({ s, key: Math.hypot(s.u - eu, s.v - ev) * 0.5 + r() * 30 })).sort((p, q) => p.key - q.key).map((q) => q.s);
    const stands = this.stands.map((s) => ({ s, key: (s.staff ? 0 : 20) + r() * 30 })).sort((p, q) => p.key - q.key).map((q) => q.s);
    const hip = new THREE.Vector3();
    for (let k = 0; k < n + m; k++) {
      const sit = k < n, s = sit ? seats[k] : stands[k - n], id = STUDENTS[(k * 7 + 3 + this.floor) % STUDENTS.length];
      const a = cast.make(id, null, crowdLook(id, 500 + k + this.floor * 40));
      const [x, y] = this.cxy(s.u, s.v);
      play(a, sit ? 'sit' : 'idle', { fade: 0 });
      a.mixer.update(sit ? 0 : r() * 3);
      a.holder.position.set(x, this.h0, -y);
      a.holder.rotation.y = sit ? this.yawFor(0, -s.s) + Math.PI : this.yawFor(s.du, s.dv) + Math.PI;
      if (sit) {
        a.holder.updateMatrixWorld(true);
        const legs = ['UpperLegL', 'UpperLegR'].map((q) => a.root.getObjectByName(q)).filter(Boolean);
        let hy = 0.29 * a.tall;
        if (legs.length) hy = legs.reduce((sum, q) => sum + q.getWorldPosition(hip).y, 0) / legs.length - this.h0;
        a.holder.position.y = this.h0 + 0.45 + 0.085 - hy;
      } else this.col.addCircle(x, y, 0.28);
      this.scene.add(a.holder);
      this.people.push({ a });
      if (k % 4 === 3) await new Promise((res) => requestAnimationFrame(res));
    }
  }

  // ---------------------------------------------------------------- the walker in and out
  // where the walker comes in: inside the main door facing in; at a stair's top or foot (facing the corridor); out of
  // a lift (facing the hall)
  startAt() {
    const [k, how] = (this.where || 'door').split('-');
    let u, v, du, dv;
    if (k === 'door' || !how) { u = L / 2; v = IN + 2.2; du = 0; dv = 1; }
    else if (how === 'lift') { u = E_A + 1.0; v = LIFTS[0]; du = 1; dv = 0; }
    else { u = (UP_A[1] + DN_A[0]) / 2; v = V_WELL - 1.1; du = 0; dv = -1; }
    if (k === 'B') { u = L - u; du = -du; }
    const [x, y] = this.cxy(u, v);
    return { x, y, z: this.h0, yaw: this.yawFor(du, dv) };
  }
  start() { return this.startAt(); }
  out() {
    const { mx, my, front: { n } } = this.door;
    return { x: mx + n[0] * 1.2, y: my + n[1] * 1.2, yaw: Math.atan2(n[0], -n[1]) - Math.PI };
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { for (const k of ['map', 'emissiveMap']) o.material[k]?.dispose(); o.material.dispose(); }
    });
    for (const p of this.people) p.a.holder.parent?.remove(p.a.holder);
  }
}
