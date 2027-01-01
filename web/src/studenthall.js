// 학생회관 안 (2026-12-17): 따로 그린 장면(indoors.js enter: 문 앞에서 「… 안으로 들어가시겠습니까?」 뒤에 불러옴; 안에
// 있는 동안 캠퍼스는 그리지 않음). 모든 면을 여기서 그린다. 들어간 문에 따라 네 부분 가운데 하나만 그린다
// (studenthall-gates.js, 고증 3.3.3: 1997년에 다닌 동문의 기억과 뒤의 사진 · 기사로 정한 자리)
// - 'main': 본동 1층의 현관 홀 · 보람샘 · 하얀샘(매점), 그 남쪽 남쪽 낮은 동 위층의 「맛나샘 1층」(뒤의 부를샘)
// - 'gorul': 별관 2층의 고를샘(덱의 북쪽 끝에서)
// - 'shops': 별관 1층의 한일은행 연세지점, 슬기샘(서점)과 알뜰샘(닫힌 문). 앞마당에서 가게 문으로 들어가 로비에서 저마다의
//   문으로(은행 문은 안에만: 동문의 기억)
// - 'matna': 남쪽 낮은 동 아래층의 맛나샘(지하 식당). 앞마당에서
//
// 고증 3.3.1. 사진에서 옮긴 것:
// - 학교 홈페이지 「교내시설」의 사진(1997년 5월 저장, reference/학교홈페이지/Html_School_Facility_*.jpg)
//   하얀샘(5: 1996-11 저장 「생활협동조합」 쪽이 「하얀샘」 제목 바로 밑에 실은 사진): 크림색 벽 · 아래쪽이 짙은 회색인 네모
//   기둥, 검은 의자 넷이 한 줄인 긴 식탁, 흰 천장의 형광등, 안쪽 벽의 흰 간판(붉은 밑줄, 「후라이드치킨」)과 매점 칸, 음료
//   냉장고 둘, 화분, 기둥에 붙은 주황 벽보, 벽시계
//   서점(8): 모서리가 둥근 ㄷ자 계산대, 책장을 두른 기둥, 벽을 두른 책장, 흰 낮은 진열대, 나무 잡지꽂이
//   보람샘(2): 옅은 나무 판의 앞면, 붙인 글자, 유리 낀 두 짝 문. 자판기(3): 빨강 하나 · 크림색 셋
// - 이중윤 동문의 2001년 사진 「오늘의 메뉴」 안내판(reference/동문_이중윤/2001_맛나샘_오늘의_메뉴_안내판.jpg)
// - 자리: 맛나샘은 지하 식당과 「맛나샘 1층」 두 곳(연세춘추 2000-10 「맛나샘 1층 '부를샘'으로 개칭」, 서울신문 1997-05-09),
//   보람샘은 1층(뒤의 기록). 하얀샘은 「학생회관 1층(맛나샘 1층 식당 옆)」(학교 홈페이지 2002-02): 홀 남쪽 방이 하얀샘,
//   그 남쪽 남쪽 낮은 동의 위층이 맛나샘 1층(지금 부를샘의 자리: 덱 남쪽 끝의 문), 그 아래층이 지하 식당
// - 메뉴 설렁탕 · 식판 · 퇴식구: 연세춘추 1997-09-29 10면. 슬기샘 앞 할인 판매: 1997-05-26 11면
// - 한일은행 연세지점(별관 1층): 학교 홈페이지 1996-11 「학생회관에 … 은행과 우체국」, 2000-06 「지하층에는 … 우체국, 은행」,
//   연세춘추 1997-03-03 15면 · 1997-09-01 1면(ID카드). 간판은 1996년 6월 신촌지점의 것(서울연구원 52204)에서
// - 고를샘(별관 2층): 이름은 서울신문 1997-05-09(구내식당 맛나샘 · 고를샘 · 학생식당). 학교 홈페이지 2002-02 「식당과 매점」:
//   「학생회관 1층(대강당 쪽)」, 카페테리아식(주요리 3 · 부요리 4 · 김치 1 · 국 2 · 밥 1 · 부식 1 에서 골라 담음)
// - 별관: 고를샘이 2층, 은행 · 슬기샘 · 알뜰샘이 1층(동문의 기억). 2008년 8월 로드뷰의 1층 서쪽 면에 「슬기샘 ◎ 알뜰샘」 ·
//   「우리은행」 판, 1997년 사진의 같은 자리(남쪽 끝 칸)에 붉은 표의 판
// 짐작: 방의 크기와 배치, 문의 자리, 배식대, 사진에서 읽지 못한 글자(비워 둠)
//
// Coordinates (indoorkit.js Builder): u along the 백양로 front from the main block's north end southwards, v inwards
// (east) from the screen's face, h over the ground floor (the deck: doors.js unionDoor.z). The glass is 2 m in from the
// screen (blender/landmarks/central.py union), the door at the head of the flight up to the deck. 별관 lies north of the main
// block (u < 0), 남쪽 낮은 동 south of it (u > 61); both stand out west of its face (v < 0). The bank and 슬기샘 are drawn
// in frames of their own turned into the annex (BANKF, SHOPF: within()); 'matna' has its floor at h 0 (the frame's z
// lowered by a storey).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Colliders } from './player.js';
import { crowdLook, locomotion, play, STUDENTS } from './characters.js';
import { ArmPose } from './armpose.js';
import { bake } from './bakepose.js';
import { covers, spines } from './bookpics.js';
import { coverUrl, inkOf, namesOf } from './books97.js';
import { TEXTS } from './texts97.js';
import { FONT, board, canvas, rnd, tex, tiles } from './indoorkit.js';
import { hallLight } from './studenthall-light.js';
import { Room, UV1 } from './indoorroom.js';
import { AN, AS, AW, B1, NAVY, SN, SS, SW, bankBoard, bankMark, unionPart } from './studenthall-gates.js';

const G = 2.0;                              // the glass of the front
const CE = 2.85, CB = B1 + 2.7;             // the ground floor's hung ceiling; the lower floor's (B1: studenthall-gates.js)
const HALL = [21, 33.4, G, 24.5];           // the hall: u0, u1, v0, v1
const CAF = [33.6, 50.4, G, 24.5];          // 하얀샘 (the photo's room), up to the stalls' counters; the stalls behind them to BACK
const BACK = 54.0;
const CDOOR = [4.4, 7.6], CDOOR_H = 2.3;    // the way from the hall into 하얀샘 (along v)
// 맛나샘: the two floors of 남쪽 낮은 동 (연세춘추 of October 2000: 「맛나샘 1층」 and 「맛나샘 지하 식당」; the upper one's door at
// the deck's south end: a photo of the 2020s, the canopy before it in the scans of July 1997; the school's pages of 2002:
// 하얀샘 beside 「맛나샘 1층 식당」). One plan for both floors; guessed: the lower one's door, the rooms' size and all in them
// what the three halls serve: the rows of 연세춘추's weekly table (reference/연세춘추/1998-03-30_주간_식단표_조각.jpg: 맛나샘 지하
// soups and stews, 맛나샘 1층 one-dish meals, 고를샘 three dishes to choose from; its Monday's, the day of the dish it
// recommends) -- and 설렁탕, the one dish known of 1997 (연세춘추 1997-09-29), a soup: 맛나샘 지하's here
const MENU = { low: ['설렁탕', '오뎅찌개'], up: ['불고기비빔밥', '비후까스'], pick: ['비엔나야채볶음', '마파두부', '참치까스'] };
const MAT = [SN, SS, SW, 24.5];
const MPASS = [3.0, 6.2], MPASS_H = 2.4;    // the way to the upper one through 하얀샘's south wall, west of the stalls (along v)
const MDECK = [-4.7, -1.5], MWEST = [69.4, 71.8], MDOOR_H = 2.3;      // the upper one's door from the deck (along v), the lower one's from the forecourt (along u)
const MCOLS = [[67.9, 0.15], [67.9, 8.25], [67.9, 16.35], [74.9, 0.15], [74.9, 8.25], [74.9, 16.35]];
const MTU = [63.5, 66.4, 69.5, 72.4, 76.3]; // its tables' middles
const MTV = [-3.9, -1.2, 1.5, 4.2, 6.9, 9.6, 12.3, 15.0, 17.7];      // (the rows: TV, on to the west glass)
// 별관 1층: the lobby inside the door of 슬기샘 · 알뜰샘 (FOY, PORCH: its strip to the door), 슬기샘 behind it. These and the
// bank's are numbers of their own frames (SHOPF, BANKF)
const FOY = [24, 33.4, 17.6, 24.5], PORCH = 20.8;
const EDOOR = [19.85, 22.25], EDOOR_H = 2.3;      // the door from the forecourt, in the wall u = PORCH (along v)
const SHOP = [33.6, 54.0, 4.0, 24.5];       // 슬기샘
const SDOOR = [19.4, 22.2], SDOOR_H = 2.2;
const GIFT = [14.6, 20.8, 4.6, 10.4], GDOOR = [6.4, 8.6];       // 보람샘
const COLS = [[42.0, 8.25], [42.0, 16.35], [49.0, 8.25], [49.0, 16.35]], CW = 0.38;   // the columns (하얀샘; 슬기샘 in its own frame), half their width
const TU = [37.5, 40.4, 43.6, 46.5], TV = [4.2, 6.9, 9.6, 12.3, 15.0, 17.7];   // the tables' middles
const TL = 1.0, TD = 0.4, TOP = 0.73, SEATS = [-0.75, -0.25, 0.25, 0.75], CH = 0.62;   // a table's half length and depth; a chair's middle from the table's
const SERVE = [64.9, 74.3, 21.6, 22.3];     // 맛나샘's serving counter
const RET = [62.3, 64.1];                   // 퇴식구, in the wall v = SERVE[3]
const KW = SERVE[3];                        // the east wall of the three rooms with tables (the kitchens behind it)
const FRY = [8.2, 15.2], SNACK = [16.1, 20.4];      // 하얀샘's two stalls in its south wall (along v)
const EAT = 16;                             // seconds to finish a tray
const CTR = [37.4, 41.6, 14.6, 18.0];       // 슬기샘's counter (its outer sides)
// 한일은행 연세지점 (its name, that it was on the annex's ground floor and the board are from the sources; that its door
// was inside only, none to the forecourt: one who studied there in 1997. The room's size and all in it guessed). In its
// own frame (BANKF): its front (v = 17.4 … BFRONT) is the annex's west face, at its south end; its north wall (u =
// BANK[1]) the lobby's south one
const BANK = [17.0, 30.4, 5.0, 17.4], BFRONT = 17.6;
const BWIN = [17.6, 23.5];                  // the window in the front, under the board outside (along u)
const BIN = [13.8, 15.4], BIN_H = 2.1;      // its door from the lobby, in the north wall (along v)
const TELLER = [17.0, 27.6, 9.4, 10.1];     // the counter along u (the staff on its -v side), its return to the west wall at u 27.0 - 27.6
const TELLERS = [19.0, 21.2, 23.4, 25.6];   // the windows' middles
const ATM = [27.9, 30.1, 5.0, 5.75];        // the cash machines along the west wall
const SOFAS = [[23.9, 25.7, 17.4], [25.9, 27.7, 17.4], [27.9, 29.7, 17.4], [24.6, 26.4, 14.3], [26.8, 28.6, 14.3]];   // u0, u1, the back's far side (v): facing -v
const SLIPS = [20.4, 22.0, 13.0, 13.6];     // the desk to write slips at

// 고를샘 (its name of 1997, 「1층(대강당 쪽)」, 203평 and the dishes one chooses along a line from the school's pages of 2002; that
// it was the annex's upper floor, level with the deck: one who studied there in 1997. Guessed: the door at the deck's
// north end, the line along the kitchen's wall and all that stands in it)
const GOR = [AN, AS, AW, 24.5];             // the room: the annex's upper floor, glass to the west and the north
const GDR = [-5.5, -2.7], GDR_H = 2.3;      // its door from the deck, in the south wall (along v)
const GLINE = [-24.4, -15.4, 21.6, 22.3];   // the line's counter: one comes in at its south end (u1) and pays at the north one
const GRET = [-27.5, -25.7];                // its 퇴식구, in the wall v = GLINE[3]
const GTU = [-26.4, -23.5, -20.3, -17.4, -14.2, -11.3];      // the tables' middles (the rows: MTV)
const GCOLS = [-21.9, -15.8, -9.2].flatMap((u) => [0.15, 8.25, 16.35].map((v) => [u, v]));
const WELLS = 9, DISH = (i) => GLINE[1] - 1.6 - i * 0.6;      // the line's wells (three mains, four sides, kimchi, one more), then rice and two soups in pots
const inMat = (u) => u > MAT[0] - 0.3;
// the frames of the two shops on the annex's ground floor: a spot (u, v) of theirs in the hall's frame is
// (o[0] + u·c - v·s, o[1] + u·s + v·c). BANKF: turned half round, its front on the west face, its far (u 17) end at the
// south wall. SHOPF: a quarter, its u eastwards: the door's strip at the west face, 슬기샘 behind the bank
const BANKF = { o: [AS + BANK[0], AW + BFRONT], c: -1, s: 0 };
const SHOPF = { o: [AS + SHOP[2], AW - PORCH], c: 0, s: 1 };
const toSub = (F, u, v) => { const du = u - F.o[0], dv = v - F.o[1]; return [du * F.c + dv * F.s, -du * F.s + dv * F.c]; };
const fromSub = (F, u, v) => [F.o[0] + u * F.c - v * F.s, F.o[1] + u * F.s + v * F.c];
const BIN_S = BIN.map((v) => toSub(SHOPF, ...fromSub(BANKF, BANK[1], v))[0]).sort((a, b) => a - b);      // the bank's door along the lobby's wall (SHOPF's u)

// those walking about (guessed): to and fro between two stops, standing a while at each. pts: the way in (u, v), h: the
// floor, face: which way they stand at the first and the last stop, wait: for how long (s)
const ROUNDS = [
  { part: 'main', h: 0, pts: [[22.75, 15.0], [23.5, 12.4], [26.8, 9.6], [30.6, 6.2], [33.5, 5.7], [35.2, 5.55], [49.2, 5.55], [50.6, 4.6], [61.3, 4.6], [61.9, 6.4], [61.9, 19.9], [64.5, 20.7]], face: [[-1, 0], [0.6, 1]], wait: [7, 6] },      // the drinks machines - 맛나샘 1층's serving counter
  { part: 'main', h: 0, pts: [[27.2, 3.5], [29.6, 5.9], [33.5, 6.4], [35.6, 6.6], [35.6, 19.7], [47.9, 19.9], [49.5, 19.1]], face: [[0, -1], [1, 0]], wait: [4, 8] },                        // the door - the snacks
  { part: 'shops', F: 'shop', h: B1, pts: [[35.7, 20.9], [42.9, 20.1], [47.9, 20.1]], face: [[-1, 0.3], [0, -1]], wait: [6, 9] },                                                           // 슬기샘: the door - the stands
  { part: 'gorul', h: 0, pts: [[-7.3, -4.4], [-7.5, 19.6], [-13.6, 20.5], [-14.9, 20.75]], face: [[1, 0.3], [-0.3, 1]], wait: [5, 7] },                                                     // 고를샘: the door - the line
  { part: 'matna', h: 0, pts: [[70.2, -5.0], [61.9, -5.2], [61.9, 19.9], [64.5, 20.7]], face: [[0.2, -1], [0.6, 1]], wait: [5, 6] },                                                        // 맛나샘: the door - the serving counter
];
const STROLL = 1.15;
const X_COLS = 6, X_ROWS = 4;               // the course books' covers (texts97.js) in one picture

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _y = new THREE.Vector3(0, 1, 0);
function bend(bone, axis, angle) {          // (library.js bendWorld)
  if (!bone || !angle) return;
  bone.parent.getWorldQuaternion(_p);
  _q.setFromAxisAngle(axis, angle);
  bone.quaternion.premultiply(_p.clone().invert().multiply(_q).multiply(_p));
  bone.updateWorldMatrix(false, true);
}
const SPINE = ['Abdomen', 'Torso', 'Chest', 'Neck', 'Head'];

export class StudentHall extends Room {
  // door: doors.js unionDoor ({ frame: { x, y, c, s }, u, mx, my, front: { t, n }, z }); opts: { renderer, camera, player,
  // mobile, cast, audio, season, openShop(): 슬기샘의 책 창 (main.js) }
  // door: one of doors.js unionDoors ({ gate, part, frame: { x, y, c, s }, deck: the deck's floor, du: the main door's u,
  // mx, my, front: { t, n }, z, all: the doors }); opts: { renderer, camera, player, mobile, cast, audio, season,
  // openShop(): 슬기샘의 책 창 (main.js) }
  constructor(door, opts) {
    const part = door.part ?? 'main';
    // ('matna': the lower floor of 남쪽 낮은 동 drawn at h 0, the frame a storey under the deck)
    super('studenthall', { ...door.frame, z: door.deck + (part === 'matna' ? B1 : 0) }, opts);
    this.door = door; this.part = part;
    Object.assign(this, { kind: 'union', title: door.name ?? '학생회관', hush: 0.15, zone: 8, camLift: 0 });
    this.DU = door.du;
    this.FH = part === 'shops' ? B1 : 0;                   // the floor walked on, over the frame's z
    this.up = this.down = this.col;                        // (one floor to a part)
    this.people = []; this.sitters = []; this.seats = []; this.seats2 = []; this.seats3 = []; this.free = [];
    this.walkers = []; this.movers = [];
    this.tray = null;                                      // { g, f: how much is left (1 .. 0) } while the walker has one
    // the ways out: at: the door's middle on the wall's inner face, n: inwards, hw: half its width
    const sub = (F, u, v, du, dv) => ({ at: fromSub(F, u, v), n: [du * F.c - dv * F.s, du * F.s + dv * F.c] });
    this.exits = {
      main: [{ gate: 'main', at: [this.DU, G], n: [0, 1], hw: 1.35 }, { gate: 'matna1', at: [MAT[0], (MDECK[0] + MDECK[1]) / 2], n: [1, 0], hw: 1.5 }],
      gorul: [{ gate: 'gorul', at: [GOR[1], (GDR[0] + GDR[1]) / 2], n: [-1, 0], hw: 1.3 }],
      shops: [{ gate: 'shops', ...sub(SHOPF, PORCH, (EDOOR[0] + EDOOR[1]) / 2, 1, 0), hw: 1.15 }],
      matna: [{ gate: 'matna', at: [(MWEST[0] + MWEST[1]) / 2, MAT[2]], n: [0, 1], hw: 1.15 }],
    }[part];
    this.build();
  }
  // the bank and 슬기샘 are written in frames of their own (BANKF, SHOPF): while fn runs, the builders, cxy() and the
  // walker's walls take (u, v) as that frame's. Not across a wait (the frame is the room's own, turned for the while)
  within(F, fn) {
    const f = this.f, was = { x: f.x, y: f.y, c: f.c, s: f.s }, [x, y] = this.cxy(...F.o);
    Object.assign(f, { x, y, c: F.c * was.c - F.s * was.s, s: F.c * was.s + F.s * was.c });
    this.sub = F;
    try { return fn(); } finally { Object.assign(f, was); this.sub = null; }
  }

  // ---------------------------------------------------------------- pictures
  materials() {
    const M = {}, std = (o) => new THREE.MeshStandardMaterial(o);
    const mob = this.o.mobile, sz = mob ? 256 : 512;
    const pic = (w, h, draw, o = {}) => std({ roughness: 0.7, map: tex(canvas(mob ? w / 2 : w, mob ? h / 2 : h, (x, cw, ch) => { x.scale(cw / w, ch / h); draw(x, w, h); })), ...o });
    M.wall = std({ color: 0xe9e4d0, roughness: 0.92 });
    M.stairWall = M.wall.clone();
    M.ceil = std({ roughness: 0.95, emissive: 0x6a6a66, map: tex(tiles(2, sz, [244, 244, 240], '#cfcfc8', 2, 11, 900)) });
    M.floor = std({ roughness: 0.38, map: tex(tiles(4, sz, [214, 208, 190], '#b3ab98', 2, 1997, 1600)) });
    M.floorB = std({ roughness: 0.38, map: tex(tiles(4, sz, [212, 214, 208], '#b2b4ae', 2, 1996, 1600)) });
    M.dark = std({ color: 0x4a4e52, roughness: 0.7 });               // the columns' foot
    M.step = std({ roughness: 0.6, map: tex(tiles(1, 256, [150, 146, 136], '#86827a', 1, 5, 900)) });
    M.nosing = std({ color: 0x3c3a36, roughness: 0.6 });
    M.rail = std({ color: 0x5a3c26, roughness: 0.5 });
    M.jamb = std({ color: 0x2c2e32, roughness: 0.6 });
    M.steel = std({ color: 0xc2c6ca, roughness: 0.3, metalness: 0.65 });
    M.top = std({ color: 0x9aa5ad, roughness: 0.36 });                // the tables' formica
    M.seat = std({ color: 0x24282c, roughness: 0.34 });
    M.chrome = std({ color: 0xd4dbdd, roughness: 0.25, metalness: 0.28 });
    M.grey = std({ color: 0xa3a9a9, roughness: 0.6 });               // the stalls' counters
    M.white = std({ color: 0xe6e8e6, roughness: 0.7 });              // 슬기샘's shelves and low cases
    M.pale = std({ color: 0xb4c0c6, roughness: 0.55 });              // its counter
    M.paleTop = std({ color: 0xcdd6da, roughness: 0.45 });
    M.brown = std({ color: 0x6a5444, roughness: 0.6 });
    M.glass = new THREE.MeshBasicMaterial({ color: 0x2c3840 });       // (backdrop(): the campus seen through it)
    M.pane = std({ color: 0xbfd0d4, roughness: 0.1, transparent: true, opacity: 0.22, depthWrite: false });
    M.shade = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      map: tex(canvas(64, 64, (x, w) => {                    // (a soft patch under the tables and cases)
        for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(24,20,12,0.05)'; x.beginPath(); x.roundRect(i, i, w - 2 * i, w - 2 * i, 14 - i * 0.8); x.fill(); }
      })) });
    M.lamp = std({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: 3.6, emissiveMap: tex(canvas(64, 256, (x, w, h) => {
      x.fillStyle = '#747a78'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#ffffff'; x.fillRect(w * 0.14, 6, w * 0.28, h - 12); x.fillRect(w * 0.58, 6, w * 0.28, h - 12);
    })) });
    // pale wood: 보람샘's front (its grain upright), the magazine rack, the vending machines' wall (darker, M.panel)
    const grain = (a, b, seed) => canvas(256, 256, (x, w, h) => {
      const r = rnd(seed);
      x.fillStyle = a; x.fillRect(0, 0, w, h);
      x.strokeStyle = b;
      for (let i = 0; i < 90; i++) {
        const u = r() * w, s = (r() - 0.5) * 8;
        x.globalAlpha = 0.08 + r() * 0.22; x.lineWidth = 0.6 + r() * 1.6;
        x.beginPath(); x.moveTo(u, 0); x.bezierCurveTo(u + s, h * 0.3, u - s, h * 0.7, u, h); x.stroke();
      }
      x.globalAlpha = 1;
    });
    M.wood = std({ roughness: 0.5, map: tex(grain('#d3a468', '#8a5a2a', 3)) });
    M.giftFloor = std({ roughness: 0.65, map: tex(tiles(4, sz, [97, 109, 98], '#535954', 2, 14, 1600)) });
    M.woodEdge = std({ color: 0x9a6a38, roughness: 0.5 });
    M.panel = std({ roughness: 0.55, map: tex(grain('#6e4a34', '#2e1a10', 4)) });
    // ---- words (only those read in a photograph or a paper of the time)
    M.gift = std({ roughness: 0.6, transparent: true, map: tex(canvas(1024, 256, (x, w, h) => {       // 「보람샘」: letters cut out and set on the wood
      x.clearRect(0, 0, w, h); x.font = `700 130px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      [...'보람샘'].forEach((c, i) => { x.fillStyle = 'rgba(40,20,5,0.45)'; x.fillText(c, w * (0.2 + i * 0.3) + 5, h / 2 + 6); x.fillStyle = '#7a4a1e'; x.fillText(c, w * (0.2 + i * 0.3), h / 2); });
    })) });
    const plate = (t, bg, fg, w = 768) => std({ roughness: 0.6, map: tex(board(mob ? w / 2 : w, mob ? 96 : 192, bg, [{ t, size: mob ? 58 : 116, color: fg, y: mob ? 50 : 100 }])) });
    M.signM = plate('맛나샘', '#efdcb8', '#2a2018');                  // (the wooden name tags of the 2001 board, large)
    M.signS = plate('슬기샘', '#2f5f9e', '#ffffff');                  // (the photo's hanging signs: blue on white, not read)
    M.signA = plate('알뜰샘', '#ffffff', '#2b3f8c');
    M.signR = plate('퇴식구', '#ffffff', '#1f3b63');
    M.signH = plate('하얀샘', '#efdcb8', '#2a2018');
    M.signW = plate('조합원 한마디', '#ffffff', '#1f3b63', 1024);       // (the box at each shop's door: the co-op's pages of 1997)
    M.stall = (() => {                                              // the stalls' boards: white, an orange-red line under
      const s = (t, side) => pic(1024, 160, (x, w, h) => {
        x.fillStyle = '#f4f2ea'; x.fillRect(0, 0, w, h); x.fillStyle = '#e2512e'; x.fillRect(0, h - 22, w, 22);
        x.fillStyle = '#1c1c20'; x.font = `800 92px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'center';
        x.fillText(t, w * side, h * 0.46);
      });
      M.stallF = s('후라이드치킨', 0.42);
      return s('과자', 0.32);
    })();
    M.menu = pic(512, 1400, (x, w, h) => this.drawMenu(x, w, h));
    M.green = std({ color: 0x0f4238, roughness: 0.6 });
    this.posterCv = canvas(256, 352, () => {});
    M.poster = std({ roughness: 0.8, map: tex(this.posterCv) });
    M.saleSign = plate('대학출판물 · 원서 할인 판매', '#fbf6e2', '#b3261e', 1536);
    // ---- goods
    M.books = std({ roughness: 0.75, map: tex(spines(mob)) });
    M.covers = std({ roughness: 0.6, map: tex(covers(sz)) });
    // the course books on the table by the counter (texts97.js): the name, who wrote it and the publisher on a plain cover,
    // the cover's picture over it as it comes in (bookshop.js drawTitles · drawCovers)
    this.textCv = canvas(X_COLS * (mob ? 96 : 192), X_ROWS * (mob ? 128 : 256), () => {});
    M.texts = std({ roughness: 0.6, map: tex(this.textCv) });
    M.snacks = pic(1024, 512, (x, w, h) => {                        // bags of snacks on dark shelves
      const r = rnd(21), C = ['#d8742a', '#e0a53a', '#b5362c', '#8c4a24', '#e6c64e', '#4a7a4e', '#c9502e'];
      x.fillStyle = '#2a2320'; x.fillRect(0, 0, w, h);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 18; i++) {
        const bw = w / 18, bh = h / 4, x0 = i * bw, y0 = j * bh;
        x.fillStyle = C[Math.floor(r() * C.length)]; x.beginPath(); x.roundRect(x0 + 4, y0 + 22 + r() * 8, bw - 8, bh - 36, 8); x.fill();
        x.fillStyle = 'rgba(255,245,220,0.75)'; x.fillRect(x0 + 12, y0 + 46 + r() * 10, bw - 24, 14);
        x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(x0 + 8, y0 + 34, 6, bh - 58);
      }
      for (let j = 1; j <= 4; j++) { x.fillStyle = '#6b5f55'; x.fillRect(0, j * h / 4 - 10, w, 10); }
    });
    const cooler = (head) => pic(512, 1024, (x, w, h) => {          // a drinks cooler: its header, cans and bottles behind the glass
      const r = rnd(head.length * 7), C = ['#c23a30', '#e6e2d6', '#2a5a9c', '#e08a2a', '#3c7a4a', '#b8c4cc', '#6a3a22'];
      x.fillStyle = head; x.fillRect(0, 0, w, h);
      x.fillStyle = '#dfe8ea'; x.fillRect(34, 190, w - 68, h - 320);
      for (let j = 0; j < 5; j++) for (let i = 0; i < 11; i++) {
        const y = 190 + (j + 1) * (h - 320) / 5;
        x.fillStyle = C[Math.floor(r() * C.length)]; x.fillRect(42 + i * 39, y - 92, 31, 84);
        x.fillStyle = 'rgba(255,255,255,0.4)'; x.fillRect(46 + i * 39, y - 88, 6, 76);
      }
      x.fillStyle = 'rgba(255,255,255,0.85)'; x.beginPath(); x.ellipse(w / 2, 95, 150, 46, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#c8ced2'; x.lineWidth = 12; x.strokeRect(34, 190, w - 68, h - 320);
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(34, h - 100, w - 68, 60);
    }, { roughness: 0.35 });
    M.coolB = cooler('#1f3f8f'); M.coolR = cooler('#b5241e');
    const vend = (body, art, accent, style) => pic(512, 1024, (x, w, h) => {
      x.fillStyle = body; x.fillRect(0, 0, w, h);
      // Illuminated illustrated panel, two rows of switches and the coin slot.
      const sky = x.createLinearGradient(0, 0, 390, 320);
      sky.addColorStop(0, art); sky.addColorStop(1, accent);
      x.fillStyle = sky; x.fillRect(24, 34, 464, 302);
      x.save(); x.beginPath(); x.rect(24, 34, 464, 302); x.clip();
      x.fillStyle = '#ffffff2b';
      for (let i = 0; i < 7; i++) {
        x.beginPath(); x.moveTo(0, 90 + i * 38); x.lineTo(512, 0 + i * 38); x.lineTo(512, 16 + i * 38); x.fill();
      }
      x.translate(style % 2 ? 189 : 316, 204); x.rotate(style % 2 ? 0.13 : -0.12);
      const oval = (u, v, a, b, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(u, v, a, b, 0, 0, 2 * Math.PI); x.fill(); };
      oval(0, 66, 146, 40, '#351b1677'); oval(0, 58, 146, 40, '#eae5d8'); oval(0, 58, 113, 26, '#b7aa94');
      oval(86, 0, 49, 38, '#fffaf0'); oval(86, 0, 33, 24, accent);
      const china = x.createLinearGradient(-96, 0, 96, 0);
      china.addColorStop(0, '#b8ab98'); china.addColorStop(0.4, '#fffff9'); china.addColorStop(1, '#b9a68c');
      x.fillStyle = china; x.beginPath(); x.moveTo(-98, -42); x.bezierCurveTo(-90, 103, 90, 103, 98, -42); x.fill();
      oval(0, -42, 98, 36, '#fffcf6'); oval(0, -40, 89, 28, '#906444'); oval(0, -37, 85, 24, style < 2 ? '#462418' : '#bc8344');
      x.strokeStyle = '#fff8e9aa'; x.lineWidth = 7;
      for (const u of [-28, 6, 38]) { x.beginPath(); x.moveTo(u, -74); x.bezierCurveTo(u - 42, -110, u + 28, -108, u - 4, -146); x.stroke(); }
      x.restore();
      x.fillStyle = '#212126'; x.fillRect(24, 348, 464, 164);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) {
        const a = 41 + i * 52, b = 364 + j * 71;
        x.fillStyle = '#ece6cf'; x.fillRect(a, b, 40, 26);
        x.fillStyle = j ? '#448895' : '#bf4734'; x.fillRect(a, b, 40, 8);
        x.fillStyle = '#9e9d94'; x.fillRect(a + 3, b + 31, 34, 19);
        x.fillStyle = '#d8ed88'; x.fillRect(a + 15, b + 34, 10, 5);
      }
      x.fillStyle = '#080f0d'; x.fillRect(407, 365, 65, 34);
      x.fillStyle = '#bababa'; x.fillRect(410, 415, 58, 45);
      x.fillStyle = '#111'; x.fillRect(436, 421, 6, 32);
      x.strokeStyle = '#2f2a2466'; x.lineWidth = 4; x.strokeRect(3, 3, w - 6, h - 6); x.strokeRect(20, 525, 472, 456);
      x.fillStyle = '#282728'; x.fillRect(0, 988, w, 36);
      for (let i = 0; i < 7; i++) x.fillRect(54, 865 + i * 11, 120, 4);
    }, { roughness: 0.4 });
    M.vendR = vend('#b8372c', '#eea562', '#b51d14', 0);
    M.vendC = vend('#e4ddc6', '#eec675', '#772d0c', 1);
    M.vendG = vend('#e4ddc6', '#eaddaa', '#126c59', 2);
    M.vendSide = std({ color: 0xcfc8b2, roughness: 0.5 });
    M.mag = pic(512, 256, (x, w, h) => {                            // magazines face out, without words
      const r = rnd(8);
      x.fillStyle = '#3a2a1e'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) { const u = i * w / 6 + 6, c = `hsl(${r() * 360} ${30 + r() * 40}% ${45 + r() * 30}%)`; x.fillStyle = c; x.fillRect(u, 16, w / 6 - 12, h - 26); x.fillStyle = 'rgba(255,255,255,0.8)'; x.fillRect(u + 8, 26, w / 6 - 28, 26); x.fillStyle = 'rgba(40,30,30,0.35)'; x.beginPath(); x.ellipse(u + w / 12 - 6, 150, 22, 44, 0, 0, 7); x.fill(); }
    });
    // 보람샘: framed souvenir plates, mugs and folded tops. The windows and the
    // shelves inside share the same picture, with real shelf edges in front.
    M.goods = pic(1024, 1024, (x, w, h) => {
      const r = rnd(5), navy = '#19396e', ivory = '#fffdf5', gold = '#c9a364';
      const stripe = (u, v, w, h, c) => { x.fillStyle = c; x.fillRect(u, v, w, h); };
      const ring = (u, v, rad, color, width) => {
        x.strokeStyle = color; x.lineWidth = width;
        x.beginPath(); x.arc(u, v, rad, 0, 2 * Math.PI); x.stroke();
      };
      for (let j = 0; j < 4; j++) {
        const y = j * 256, base = y + 230, g = x.createLinearGradient(0, y, 0, base);
        g.addColorStop(0, '#806340'); g.addColorStop(0.55, '#ead8b8'); g.addColorStop(1, '#bd9d73');
        stripe(0, y, w, 256, g);
        stripe(0, base - 18, w, 18, '#dec69c');
        stripe(0, base, w, 26, '#946a40');
        const count = [5, 7, 4, 4][j];
        for (let i = 0; i < count; i++) {
          const u = (i + 0.5) * w / count;
          x.save(); x.translate(u, base - 5);
          x.shadowColor = '#38231399'; x.shadowOffsetY = 4; x.shadowBlur = 9;
          if (j === 0) {
            stripe(-46, -14, 92, 14, '#55351d');
            ring(0, -88, 46, ivory, 80);
            x.shadowColor = 'transparent';
            ring(0, -88, 80, gold, 4); ring(0, -88, 60, navy, 3); ring(0, -88, 42, navy, 26);
            ring(0, -88, 16, gold, 8);
          } else if (j === 1) {
            const body = i % 3 ? ivory : navy, ink = body === ivory ? navy : ivory;
            ring(43, -49, 26, body, 10);
            stripe(-46, -106, 92, 106, body);
            x.shadowColor = 'transparent';
            stripe(-46, -102, 92, 4, gold); ring(0, -53, 20, ink, 7); ring(0, -53, 9, ink, 4);
            const shine = x.createLinearGradient(-46, 0, 46, 0);
            shine.addColorStop(0, '#1c130e65'); shine.addColorStop(0.38, '#ffffff30'); shine.addColorStop(1, '#1c130e55');
            stripe(-46, -106, 92, 106, shine);
          } else {
            const n = 3 + Math.floor(4 * r());
            for (let k = 0; k < n; k++) {
              const dx = r() * 14 - 7, dy = -30 - 30 * k;
              x.fillStyle = [navy, '#b6b3ae', '#783438', ivory, '#244f48'][(i + j + Math.floor(k / 3)) % 5];
              x.beginPath(); x.roundRect(dx - 105, dy, 210, 30, 13); x.fill();
              stripe(dx - 92, dy + 4, 178, 4, '#ffffff44'); stripe(dx + 40, dy + 7, 20, 15, '#eee3cc');
            }
          }
          x.restore();
        }
      }
    });
    M.notices = pic(1024, 300, (x, w, h) => {                       // sheets pinned on cork, without words
      const r = rnd(77), C = ['#f6f3ea', '#f2e7b8', '#dbe8f2', '#f3d7cf', '#f6f3ea', '#e2efd8'];
      x.fillStyle = '#b98d5c'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '70,40,15' : '240,215,170'},0.25)`; x.fillRect(r() * w, r() * h, 2, 2); }
      for (let u = 14; u < w - 70;) {
        const pw = 60 + r() * 60, ph = pw * (1.2 + r() * 0.3), y = 12 + r() * Math.max(4, h - ph - 24);
        x.save(); x.translate(u + pw / 2, y + ph / 2); x.rotate((r() - 0.5) * 0.06);
        x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(-pw / 2 + 2, -ph / 2 + 3, pw, ph); x.fillStyle = C[Math.floor(r() * C.length)]; x.fillRect(-pw / 2, -ph / 2, pw, ph);
        x.fillStyle = 'rgba(40,40,60,0.75)'; x.fillRect(-pw * 0.36, -ph * 0.4, pw * (0.5 + r() * 0.22), ph * 0.07);
        x.fillStyle = 'rgba(60,60,70,0.4)'; for (let j = 0; j < 9; j++) x.fillRect(-pw * 0.38, -ph * 0.24 + j * ph * 0.07, pw * (0.4 + r() * 0.36), 2);
        x.fillStyle = '#c23a30'; x.beginPath(); x.arc(0, -ph / 2 + 6, 3.5, 0, 7); x.fill(); x.restore();
        u += pw + 4 + r() * 18;
      }
    });
    M.clock = std({ roughness: 0.5, map: tex(canvas(128, 128, (x, w) => {
      x.fillStyle = '#2a2a2c'; x.beginPath(); x.arc(64, 64, 63, 0, 7); x.fill(); x.fillStyle = '#f2f2ee'; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.fill();
      x.strokeStyle = '#1c1c1e'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.lineWidth = i % 3 ? 2 : 4; x.beginPath(); x.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); x.lineTo(64 + Math.cos(a) * 51, 64 + Math.sin(a) * 51); x.stroke(); }
      x.lineWidth = 5; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + 12, 64 - 28); x.stroke(); x.lineWidth = 3; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + 8, 64 + 44); x.stroke();     // (half past twelve)
    })), alphaTest: 0.5 });
    M.leaf = std({ side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.7, map: tex(canvas(256, 256, (x, w) => {
      x.clearRect(0, 0, w, w);
      const r = rnd(5);
      for (let i = 0; i < 46; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.8, l = 40 + r() * 130, cx = w / 2 + Math.cos(a) * l * 0.62, cy = w - 12 + Math.sin(a) * l;
        x.fillStyle = `rgb(${34 + r() * 30},${78 + r() * 52},${34 + r() * 26})`;
        x.save(); x.translate(cx, cy); x.rotate(a + Math.PI / 2); x.beginPath(); x.ellipse(0, 0, 9 + r() * 5, 34 + r() * 16, 0, 0, 7); x.fill(); x.restore();
      }
    })) });
    M.pot = std({ color: 0xb9b4a8, roughness: 0.8 });
    M.food = std({ color: 0xffffff, roughness: 0.6, map: tex(canvas(256, 64, (x) => {         // the serving wells: rice, kimchi, radish, greens
      ['#f3efe2', '#b8402a', '#e6d9b4', '#4c6a34'].forEach((c, i) => { x.fillStyle = c; x.fillRect(i * 64, 0, 64, 64); const r = rnd(i + 1); for (let k = 0; k < 120; k++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '60,20,0'},0.16)`; x.fillRect(i * 64 + r() * 60, r() * 60, 5, 4); } });
    })) });
    // 고를샘's wells: three mains, four sides, kimchi, one more (their kinds are not known: plain colours)
    M.food9 = std({ color: 0xffffff, roughness: 0.6, map: tex(canvas(576, 64, (x) => {
      ['#a8622a', '#b8402a', '#e0b848', '#4c6a34', '#e6d9b4', '#3a2a22', '#c98a4a', '#b23a22', '#d9c48a'].forEach((c, i) => { x.fillStyle = c; x.fillRect(i * 64, 0, 64, 64); const r = rnd(i + 31); for (let k = 0; k < 120; k++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '60,20,0'},0.16)`; x.fillRect(i * 64 + r() * 60, r() * 60, 5, 4); } });
    })) });
    M.main1 = std({ color: 0xa8622a, roughness: 0.8 }); M.main2 = std({ color: 0xb8402a, roughness: 0.5 }); M.main3 = std({ color: 0xe0b848, roughness: 0.6 });
    M.side1 = std({ color: 0x4c6a34, roughness: 0.7 }); M.side2 = std({ color: 0xe6d9b4, roughness: 0.7 }); M.side3 = std({ color: 0x3a2a22, roughness: 0.5 }); M.side4 = std({ color: 0xc98a4a, roughness: 0.6 });
    M.soup2 = std({ color: 0xa8793a, roughness: 0.3 });
    M.kitchen = std({ roughness: 0.4, map: tex(tiles(5, sz, [232, 236, 232], '#b9beba', 3, 4)) });
    M.signBlank = std({ roughness: 0.6, map: tex(canvas(256, 64, (x, w, h) => { x.fillStyle = '#eef2f4'; x.fillRect(0, 0, w, h); x.fillStyle = '#2f5f9e'; x.fillRect(0, h - 14, w, 14); })) });
    M.stallRed = std({ color: 0xb9281f, roughness: 0.5 });
    M.chicken = std({ color: 0xa8622a, roughness: 0.85 });
    M.pages = pic(128, 128, (x) => {
      x.fillStyle = '#eee9db'; x.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 4) { x.fillStyle = '#cfc9b944'; x.fillRect(0, y, 128, 1); }
      x.fillStyle = '#756e64'; x.fillRect(0, 120, 128, 8);
    });
    M.till = std({ color: 0xd2ccb8, roughness: 0.6 });
    M.bowl = std({ color: 0xeeeeea, roughness: 0.35, side: THREE.DoubleSide });
    // 불고기비빔밥 from above: rice under shreds of radish, greens, carrot and the meat in the middle
    M.bibim = std({ roughness: 0.7, map: tex(canvas(128, 128, (x, w) => {
      x.fillStyle = '#f1ecdf'; x.fillRect(0, 0, w, w);
      const R = rnd(31);
      for (const [col, a0] of [['#e9e4d2', 0], ['#4f7a34', 1.26], ['#d9772c', 2.51], ['#3f6a2c', 3.77], ['#e3c98a', 5.03]]) {
        x.strokeStyle = col; x.lineWidth = 3;
        for (let i = 0; i < 26; i++) { const a = a0 + R() * 1.1, r = 18 + R() * 40, cx = 64 + Math.cos(a) * r, cy = 64 + Math.sin(a) * r, t = R() * 6.3; x.beginPath(); x.moveTo(cx - Math.cos(t) * 7, cy - Math.sin(t) * 7); x.lineTo(cx + Math.cos(t) * 7, cy + Math.sin(t) * 7); x.stroke(); }
      }
      x.fillStyle = '#6a3a22'; for (let i = 0; i < 40; i++) { const a = R() * 6.3, r = R() * 17; x.fillRect(64 + Math.cos(a) * r - 3, 64 + Math.sin(a) * r - 2, 6, 4); }
    })) });
    M.soup = std({ color: 0xe9e2d0, roughness: 0.25 });
    M.rice = std({ color: 0xf6f4ec, roughness: 0.85 });
    M.kimchi = std({ color: 0xb23a22, roughness: 0.5 });
    M.radish = std({ color: 0xd8663a, roughness: 0.4 });
    // ---- fittings every such hall had (guessed: none of them is in the photographs but the ceiling's small heads)
    M.red = std({ color: 0xb3221c, roughness: 0.45 });
    M.hose = std({ color: 0x1c1c1e, roughness: 0.7 });
    M.exit = (() => {                                              // an exit light: the running figure and the door, without words
      const t = tex(canvas(256, 96, (x, w, h) => {
        x.fillStyle = '#17804a'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#f4fbf4'; x.fillRect(150, 14, 62, 70); x.fillStyle = '#17804a'; x.fillRect(158, 22, 46, 62);
        x.strokeStyle = '#f4fbf4'; x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round';
        x.beginPath(); x.arc(112, 24, 9, 0, 7); x.fillStyle = '#f4fbf4'; x.fill();
        x.beginPath(); x.moveTo(104, 38); x.lineTo(92, 58); x.lineTo(110, 66); x.lineTo(104, 84); x.stroke();     // trunk, the leg ahead
        x.beginPath(); x.moveTo(92, 58); x.lineTo(72, 66); x.lineTo(60, 84); x.stroke();                           // the leg behind
        x.beginPath(); x.moveTo(104, 40); x.lineTo(126, 46); x.lineTo(138, 38); x.stroke();                        // the arm ahead
        x.beginPath(); x.moveTo(102, 40); x.lineTo(84, 38); x.lineTo(74, 48); x.stroke();
      }));
      return std({ roughness: 0.4, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55 });
    })();
    // ---- 한일은행 연세지점. Its mark and colours after 신촌지점's board of June 1996 (studenthall-gates.js bankBoard: the board
    // itself hangs outside, noticeboard.js). The branch's name from the school's pages of 1996 and 연세춘추 1997-03-03.
    // Everything else in the room is guessed
    const mark = bankMark;
    const lit = (c, k = 0.3) => { const t = tex(c); return std({ roughness: 0.5, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k }); };
    M.bankBranch = plate('연세지점', '#f3f1ea', NAVY);
    M.bankSign = lit(canvas(1024, 128, (x, w, h) => bankBoard(x, w, h, FONT)), 0.3);      // over its door in the lobby
    M.bankHead = lit(canvas(1024, 128, (x, w, h) => { x.fillStyle = NAVY; x.fillRect(0, 0, w, h); x.fillStyle = '#f3f1ea'; x.fillRect(0, 0, 150, h); mark(x, 75, 76, 50); x.fillStyle = '#e2512e'; x.fillRect(150, h - 16, w - 150, 16); }), 0.25);
    M.navy = std({ color: 0x1b2552, roughness: 0.5 });
    M.ivory = std({ color: 0xe6dfcc, roughness: 0.6 });
    M.sofa = std({ color: 0x7a4a32, roughness: 0.42 });
    M.atm = pic(512, 1024, (x, w, h) => {                           // a cash machine's front: the mark, a screen, the keys, the slots (no words)
      x.fillStyle = '#dcd6c4'; x.fillRect(0, 0, w, h);
      x.fillStyle = NAVY; x.fillRect(0, 0, w, 150); x.fillStyle = '#f3f1ea'; x.fillRect(196, 20, 120, 110); mark(x, 256, 88, 44);
      x.fillStyle = '#3a3d42'; x.fillRect(40, 190, w - 80, 400);
      const g = x.createLinearGradient(0, 230, 0, 480); g.addColorStop(0, '#2c5f8a'); g.addColorStop(1, '#1d3f63');
      x.fillStyle = g; x.beginPath(); x.roundRect(86, 226, 250, 200, 16); x.fill();
      x.fillStyle = 'rgba(220,240,255,0.6)'; for (let j = 0; j < 4; j++) x.fillRect(110, 262 + j * 38, 150 + (j * 37) % 50, 9);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { x.fillStyle = j === 3 && i !== 1 ? (i ? '#3f7a4a' : '#b3392c') : '#cfd1cc'; x.fillRect(362 + i * 30, 240 + j * 44, 24, 34); }
      x.fillStyle = '#15171a'; x.fillRect(96, 470, 170, 14); x.fillRect(96, 520, 300, 30);       // the card's slot, the notes'
      x.fillStyle = '#9aa0a2'; x.fillRect(90, 464, 182, 4); x.fillRect(90, 514, 312, 4);
      x.fillStyle = '#c9c2ae'; x.fillRect(0, 640, w, 6); x.strokeStyle = 'rgba(60,50,40,0.35)'; x.lineWidth = 4; x.strokeRect(3, 3, w - 6, h - 6); x.strokeRect(30, 690, w - 60, 290);
      x.fillStyle = '#2a2826'; x.fillRect(0, 996, w, 28);
    }, { roughness: 0.45 });
    M.crt = (() => { const t = tex(canvas(128, 96, (x, w, h) => { x.fillStyle = '#0c1410'; x.fillRect(0, 0, w, h); x.fillStyle = '#5fd68a'; for (let j = 0; j < 7; j++) x.fillRect(10, 10 + j * 11, 40 + (j * 53) % 60, 4); })); return std({ roughness: 0.3, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.7 }); })();
    M.slips = pic(256, 64, (x, w, h) => {                           // the slips in their pigeonholes: pale colours, ruled, without words
      x.fillStyle = '#5a4634'; x.fillRect(0, 0, w, h);
      ['#f4f0e2', '#f3d9de', '#d9e8f2', '#e9efcf', '#f4f0e2', '#f6e3b8'].forEach((c, i) => { x.fillStyle = c; x.fillRect(4 + i * 42, 8, 36, h - 14); x.fillStyle = 'rgba(40,50,90,0.4)'; for (let j = 0; j < 4; j++) x.fillRect(8 + i * 42, 16 + j * 10, 28, 2); });
    });
    this.M = M;
    this.drawPoster();
    this.drawTexts();
    const words = TEXTS.map((b) => b.t + namesOf(b) + b.pub).join('');
    if (words) Promise.all(['700', '500'].map((w) => document.fonts?.load(`${w} 64px "Noto Sans KR"`, words))).then(() => { if (!this.gone) this.drawTexts(); }).catch(() => {});
    return M;
  }
  drawTexts() {
    const cv = this.textCv, x = cv.getContext('2d'), cw = cv.width / X_COLS, ch = cv.height / X_ROWS;
    // (broken between words; a word too long for a line, between its letters)
    const lines = (text, maxW) => {
      const o = []; let l = '';
      o.cut = false;
      for (const word of text.split(' ')) {
        const t = l ? l + ' ' + word : word;
        if (x.measureText(t).width <= maxW) { l = t; continue; }
        if (l) o.push(l);
        l = '';
        for (const c of [...word]) { if (x.measureText(l + c).width > maxW && l) { o.push(l); l = c; o.cut = true; } else l += c; }
      }
      if (l) o.push(l);
      return o;
    };
    this.art ??= {};
    TEXTS.slice(0, X_COLS * X_ROWS).forEach((b, i) => {
      const x0 = (i % X_COLS) * cw, y0 = Math.floor(i / X_COLS) * ch, [bg, fg] = inkOf(b.id), pad = cw * 0.1;
      x.fillStyle = bg; x.fillRect(x0, y0, cw, ch);
      x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(x0, y0, cw * 0.035, ch);                // (the spine's side)
      x.fillStyle = fg; x.textAlign = 'left'; x.textBaseline = 'top';
      let size = ch * 0.105, L = [];
      for (; size > ch * 0.055; size *= 0.92) { x.font = `700 ${Math.round(size)}px ${FONT}`; L = lines(b.t, cw - pad * 2); if (L.length <= 4 && !L.cut) break; }
      L.slice(0, 5).forEach((l, k) => x.fillText(l, x0 + pad, y0 + ch * 0.1 + k * size * 1.2));
      const y1 = y0 + ch * 0.1 + Math.min(5, L.length) * size * 1.2 + ch * 0.04;
      x.font = `500 ${Math.round(ch * 0.055)}px ${FONT}`;
      lines(namesOf(b), cw - pad * 2).slice(0, 2).forEach((l, k) => { if (y1 + (k + 1) * ch * 0.07 < y0 + ch * 0.84) x.fillText(l, x0 + pad, y1 + k * ch * 0.07); });
      x.fillRect(x0 + pad, y0 + ch * 0.87, cw - pad * 2, Math.max(1, ch * 0.006));
      if (b.pub) { x.font = `500 ${Math.round(ch * 0.048)}px ${FONT}`; x.fillText(b.pub, x0 + pad, y0 + ch * 0.895); }
      const put = (img) => {
        const iw = img.naturalWidth, ih = img.naturalHeight, k = Math.min(iw / cw, ih / ch), sw = cw * k, sh = ch * k;
        if (!iw || !ih) return;
        x.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x0, y0, cw, ch);
        x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(x0, y0, cw * 0.035, ch);
      };
      const url = coverUrl(b, cw);
      if (this.art[b.id]?.complete) put(this.art[b.id]);
      else if (url && !this.art[b.id]) {
        const img = this.art[b.id] = new Image();
        img.crossOrigin = 'anonymous'; img.referrerPolicy = 'no-referrer';
        img.onload = () => { if (!this.gone) { put(img); this.M.texts.map.needsUpdate = true; } };
        img.src = url;
      }
    });
    if (this.M?.texts) this.M.texts.map.needsUpdate = true;
  }
  // 「오늘의 메뉴」 (이중윤 동문's photo of 2001): a green head, a cream board; two green plates of the hours, a wooden
  // tag and a light blue frame to each dining hall. The photo's dishes cannot be read: the halls and their dishes are
  // MENU's (연세춘추's table of the week of 1998-03-30 and 설렁탕 of 1997-09-29). The maker's mark of 2001 (the firm
  // was LG유통 in 1997) is left out
  drawMenu(x, w, h) {
    x.fillStyle = '#eee9da'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#0f4238'; x.fillRect(0, 0, w, 130);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#eef4ee'; x.font = `700 66px ${FONT}`; x.fillText('오늘의 메뉴', w / 2, 68);
    const hours = (y, a, b) => {
      x.fillStyle = '#4f8a4a'; x.fillRect(96, y, 350, 120); x.fillStyle = '#f2f7ee'; x.font = `700 33px ${FONT}`;
      x.textAlign = 'left'; x.fillText('시간', 114, y + 34); x.fillText('안내', 114, y + 88); x.textAlign = 'right'; x.fillText(a, 430, y + 34); x.fillText(b, 430, y + 88); x.textAlign = 'center';
    };
    // (name: a line or two on the wooden tag; dishes: their names over the plates, each plate's food in its colour)
    const sheet = (y, name, dishes) => {
      x.fillStyle = '#e8cf9c'; x.fillRect(40, y + 10, 74, 150); x.fillStyle = '#c8642e'; x.fillRect(40, y + 6, 74, 10);
      x.fillStyle = '#2a2018';
      name.forEach((line, k) => { const s = [...line], z = Math.min(34, 132 / s.length); x.font = `700 ${z}px ${FONT}`; s.forEach((c, i) => x.fillText(c, 77 + (k - (name.length - 1) / 2) * 35, y + 88 + (i - (s.length - 1) / 2) * z * 1.04)); });
      x.fillStyle = '#7fc4c8'; x.fillRect(136, y, 300, 220); x.fillStyle = '#fbfbf8'; x.fillRect(148, y + 12, 276, 196);
      x.fillStyle = '#26305e';
      dishes.forEach(([dish], i) => { let z = dishes.length > 2 ? 30 : 38; x.font = `800 ${z}px ${FONT}`; z = Math.min(z, z * 256 / x.measureText(dish).width); x.font = `800 ${z}px ${FONT}`; x.fillText(dish, 286, y + (dishes.length > 2 ? 34 : 44) + i * (dishes.length > 2 ? 33 : 42)); });
      const n = dishes.length, cy = y + (n > 2 ? 160 : 162), rx = n > 2 ? 40 : 52;
      dishes.forEach(([, col], i) => {
        const cx = 286 + (i - (n - 1) / 2) * (n > 2 ? 90 : 124);
        x.fillStyle = '#8a8f98'; x.beginPath(); x.ellipse(cx, cy, rx, rx * 0.62, 0, 0, 7); x.fill();
        x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy - 3, rx * 0.8, rx * 0.47, 0, 0, 7); x.fill();
        x.fillStyle = '#5c8a3c'; for (let j = 0; j < 5; j++) x.fillRect(cx - rx * 0.4 + j * rx * 0.17, cy - 9 + (j * 13) % 12, 5, 3);
      });
    };
    hours(146, '08:20-15:00', '16:00-18:30');
    sheet(290, ['맛나샘', '지하'], MENU.low.map((d) => [d, '#f1ebdc']));
    hours(560, '11:00-14:00', '16:00-18:30');
    sheet(704, ['맛나샘', '1층'], [[MENU.up[0], '#b98a52'], [MENU.up[1], '#a8622a']]);
    sheet(1000, ['고를샘'], MENU.pick.map((d, i) => [d, ['#a8622a', '#b8402a', '#e0b848'][i]]));
  }
  // the orange bill on a column (the photo's words cannot be read): from the summer on, what the students' union put up in
  // the dining halls in May 1997 (서울신문 1997-05-09)
  drawPoster() {
    const x = this.posterCv.getContext('2d'), w = 256, h = 352, on = this.o.season !== 'spring';
    x.fillStyle = '#e9a52c'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (on) { x.fillStyle = '#1e1a16'; x.font = `900 38px ${FONT}`; x.fillText('음식쓰레기를', w / 2, 66); x.fillText('줄입시다', w / 2, 116); }
    else { x.fillStyle = '#1e1a16'; x.fillRect(30, 44, w - 60, 38); x.fillRect(58, 96, w - 116, 34); }
    x.fillStyle = '#fbf8ee'; x.fillRect(30, 170, 92, 110); x.fillRect(134, 170, 92, 110);
    x.fillStyle = 'rgba(40,40,40,0.5)'; for (let j = 0; j < 7; j++) for (const u of [40, 144]) x.fillRect(u, 184 + j * 12, 72 - (j * 17) % 30, 4);
    if (on) { x.fillStyle = '#1e1a16'; x.font = `700 20px ${FONT}`; x.fillText('연세대학교 총학생회', w / 2, 318); }
    this.M.poster.map.needsUpdate = true;
  }
  setSeason(v) {
    this.o.season = v;
    this.drawPoster();
    const on = v === 'summer';                 // (5월 26일 ~ 6월 5일)
    for (const m of this.sale ?? []) m.visible = on && !(m.name.endsWith('_shade') && this.lightMap?.shaded);
    if (this.saleCol) this.saleCol.off = !on;
    this.lightMap?.bake();
  }
  // left out of the shade drawn from above (studenthall-light.js): glass, the painted patches, the walker
  shadeHide(o) { return o === this.o.player?.actor.holder || o === this.tray?.g || this.walkers.some((w) => w.a.holder === o) || /_(shade|pane|glass|leaf|lamp|blob)$/.test(o.name); }

  // ---------------------------------------------------------------- the whole
  build() {
    const M = this.materials(), part = this.part;
    this.fixtures = [];
    // (the plan the light and the shade are drawn on: studenthall-light.js)
    let plan;
    if (part === 'main') {
      this.hall(); this.gift(); this.dining(); this.stalls(); this.serving(false);
      plan = { glass: G, wing: [MAT[0] - 0.1, SW], shut: [GIFT[0] - 0.2, HALL[0] - 0.05], shut2: [CAF[1], MAT[0]], start: 13.5, width: 67, v0: SW - 1.2, depth: 33, gift: true };
    } else if (part === 'gorul') {
      this.gorul();
      plan = { glass: AW, start: AN - 1, width: AS - AN + 2, v0: AW - 1, depth: 34 };
    } else if (part === 'shops') {
      this.within(BANKF, () => this.bank());
      this.within(SHOPF, () => { this.foyer(); this.shop(); });
      plan = { glass: AW, start: AN - 1, width: AS - AN + 2, v0: AW - 1, depth: 35.5 };
    } else {
      this.serving(true);
      plan = { glass: SW, start: SN - 1, width: SS - SN + 2, v0: SW - 1.2, depth: 33 };
    }
    this.fittings();
    this.lightMap = hallLight(this, { basement: B1, ceiling: CE, lowerCeiling: CB, ...plan });
    this.finish(M, ['wall', 'stairWall', 'ceil', 'floor', 'giftFloor', 'floorB', 'glass', 'wood', 'panel', 'step', 'books', 'dark', 'white']);
    // the sale before 슬기샘, in meshes of its own (setSeason)
    const kept = this.b;
    this.b = this.newBuilder();
    if (part === 'shops') this.within(SHOPF, () => this.saleTable());
    this.sale = this.meshes(M, 'studenthall_sale_');
    this.b = kept;
    this.setSeason(this.o.season);
    // (the patches painted under things: only where the shade cannot be drawn from above)
    if (this.lightMap.shaded) this.scene.traverse((o) => { if (o.name.endsWith('_shade')) o.visible = false; });
    this.lightMap.bake();
    // under the walker's feet (the rest of the shade is drawn once: studenthall-light.js)
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2), M.shade);
    this.blob.name = 'studenthall_blob'; this.blob.renderOrder = 1; this.blob.visible = false;
    this.scene.add(this.blob);
    // (kept low: with more of it the whole room sat at the top of the tone curve, where the shade under things and the
    // lamps' glints on the floor could not be told from the lit floor)
    this.scene.add(new THREE.HemisphereLight(0xfdfdf8, 0xd6d2c8, 0.95));
    const [sx, sy] = this.cxy(this.DU, -4), [tx, ty] = this.cxy(this.DU, 6), day = new THREE.DirectionalLight(0xe8eef4, 0.16);
    day.position.set(sx, this.f.z + 3, -sy); day.target.position.set(tx, this.f.z, -ty);
    this.scene.add(day, day.target);
  }
  lamps(u0, u1, v0, v1, h, pu = 2.9, pv = 2.7, skip = null) {
    const nu = Math.max(1, Math.round((u1 - u0) / pu)), nv = Math.max(1, Math.round((v1 - v0) / pv));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const u = u0 + (i + 0.5) * (u1 - u0) / nu, v = v0 + (j + 0.5) * (v1 - v0) / nv;
      if (skip?.(u, v)) continue;
      this.fixtures.push(this.sub ? [...fromSub(this.sub, u, v), h] : [u, v, h]);       // (in the hall's frame: the light's plan)
      this.ubox('white', u - 0.163, u + 0.163, v - 0.635, v + 0.635, h - 0.03, h, 'bfkse');
      this.face('lamp', [[u - 0.15, v - 0.62, h - 0.032], [u + 0.15, v - 0.62, h - 0.032], [u + 0.15, v + 0.62, h - 0.032], [u - 0.15, v + 0.62, h - 0.032]], [0, 0, -1], UV1);
      // a sprinkler head between this lamp and the next ones (the photos: small dark heads on the ceiling)
      const a = u + (u1 - u0) / nu / 2, e = v + (v1 - v0) / nv / 2;
      if (i + 1 < nu && j + 1 < nv && !skip?.(a, e)) {
        this.disc('chrome', a, e, 0.034, h - 0.012, h, false, 8, 1);
        this.disc('jamb', a, e, 0.016, h - 0.05, h - 0.012, false, 6, 1.6);
      }
    }
  }
  // an upright round plate (a hanging sign, a clock's back) facing ±n, its middle at (u, v, h)
  plate(m, u, v, h, R, n, N = 16) {
    const t = [-n[1], n[0]], P = (i) => { const a = 2 * Math.PI * i / N; return [u + t[0] * Math.cos(a) * R, v + t[1] * Math.cos(a) * R, h + Math.sin(a) * R]; };
    for (const s of [1, -1]) for (let i = 0; i < N; i++) this.face(m, [[u + s * n[0] * 0.006, v + s * n[1] * 0.006, h], P(i).map((q, k) => q + (k < 2 ? s * n[k] * 0.006 : 0)), P(i + 1).map((q, k) => q + (k < 2 ? s * n[k] * 0.006 : 0)), [u + s * n[0] * 0.006, v + s * n[1] * 0.006, h]], [s * n[0], s * n[1], 0]);
  }
  // ---------------------------------------------------------------- fittings (guessed, but for the heads on the ceiling and the switch on a column)
  fittings() {
    const up = this.col, part = this.part;
    // fire extinguishers standing by the walls
    const ext = (u, v, h = 0) => {
      this.disc('red', u, v, 0.068, h + 0.012, h + 0.4, false, 10, 1);
      this.disc('red', u, v, 0.04, h + 0.4, h + 0.455, false, 8, 1.7);
      this.disc('hose', u, v, 0.075, h, h + 0.012, false, 10, 1);
      this.ubox('hose', u - 0.045, u + 0.045, v - 0.012, v + 0.012, h + 0.455, h + 0.5);
      this.ubox('hose', u + 0.05, u + 0.075, v - 0.012, v + 0.012, h + 0.1, h + 0.47, 'fkse');
      up.addCircle(...this.cxy(u, v), 0.12);
    };
    // exit lights over the ways out (P: its two ends, read from the side n)
    const exit = (P, n) => {
      const [a, e] = P, d = [e[0] - a[0], e[1] - a[1]], l = Math.hypot(...d), t = [d[0] / l, d[1] / l];
      const C = (s, w, h) => [a[0] + t[0] * s - n[0] * w, a[1] + t[1] * s - n[1] * w, h];
      this.label('exit', [C(0, 0, a[2]), C(l, 0, a[2]), C(l, 0, a[2] + 0.135), C(0, 0, a[2] + 0.135)], [...n, 0]);
      this.rbox('white', { o: [a[0] - n[0] * 0.05, a[1] - n[1] * 0.05], d: t, n }, -0.012, l + 0.012, 0, 0.049, a[2] - 0.012, a[2] + 0.147, 'tbkse');
    };
    // a switch plate on each column (the photo: a small pale plate on the left column)
    const plates = (cols) => {
      for (const [u, v] of cols) {
        this.ubox('white', u - 0.04, u + 0.04, v + CW, v + CW + 0.008, 1.2, 1.32, 'ftbse');
        this.ubox('grey', u - 0.012, u + 0.012, v + CW + 0.008, v + CW + 0.012, 1.235, 1.285, 'f');
      }
    };
    const mats = () => {         // 맛나샘 (either floor)
      ext(MAT[0] + 0.16, 8.4); ext(MAT[1] - 0.16, 19.6);
      plates(MCOLS);
    };
    if (part === 'main') {
      ext(26.0, HALL[3] - 0.14); ext(HALL[0] + 0.16, 22.6); ext(CAF[0] + 0.16, 8.4); ext(CAF[0] + 0.16, 20.6);
      mats();
      // over the front's door, on the way out of 하얀샘 and of 맛나샘 1층 (to 하얀샘, to the deck)
      exit([[this.DU + 0.18, G + 0.1, 2.3], [this.DU - 0.18, G + 0.1, 2.3]], [0, 1]);
      exit([[CAF[0] + 0.07, (CDOOR[0] + CDOOR[1]) / 2 - 0.18, 2.4], [CAF[0] + 0.07, (CDOOR[0] + CDOOR[1]) / 2 + 0.18, 2.4]], [1, 0]);
      exit([[MAT[0] + 0.07, (MPASS[0] + MPASS[1]) / 2 - 0.18, MPASS_H + 0.12], [MAT[0] + 0.07, (MPASS[0] + MPASS[1]) / 2 + 0.18, MPASS_H + 0.12]], [1, 0]);
      exit([[MAT[0] + 0.07, (MDECK[0] + MDECK[1]) / 2 - 0.18, MDOOR_H + 0.12], [MAT[0] + 0.07, (MDECK[0] + MDECK[1]) / 2 + 0.18, MDOOR_H + 0.12]], [1, 0]);
      // a bin for the paper cups beside the drinks machines, a mat inside the door
      const [bu, bv] = [HALL[0] + 0.3, 11.1];
      this.disc('grey', bu, bv, 0.17, 0, 0.6, false, 12, 0.86); this.disc('hose', bu, bv, 0.12, 0, 0.602, true, 12);
      up.addCircle(...this.cxy(bu, bv), 0.2);
      this.ubox('dark', this.DU - 1.25, this.DU + 1.25, G + 0.2, G + 1.5, 0, 0.008, 't');
      plates([[24.4, 10.4], [24.4, 18.2], ...COLS]);
    } else if (part === 'gorul') {
      ext(GOR[1] - 0.16, 3.0); ext(GOR[0] + 0.3, GLINE[2] - 0.6);
      const m = (GDR[0] + GDR[1]) / 2;
      exit([[GOR[1] - 0.1, m + 0.18, GDR_H + 0.12], [GOR[1] - 0.1, m - 0.18, GDR_H + 0.12]], [-1, 0]);
      plates(GCOLS);
    } else if (part === 'matna') {
      mats();
      const m = (MWEST[0] + MWEST[1]) / 2;
      exit([[m - 0.18, MAT[2] + 0.1, 2.28], [m + 0.18, MAT[2] + 0.1, 2.28]], [0, 1]);
    } else {
      this.within(SHOPF, () => {
        ext(SHOP[0] + 0.16, SDOOR[1] + 0.5, B1); ext(FOY[1] - 0.16, FOY[2] + 0.3, B1);
        // on the way out of 슬기샘, over the door to the forecourt
        exit([[SHOP[0] + 0.07, (SDOOR[0] + SDOOR[1]) / 2 - 0.18, B1 + 2.3], [SHOP[0] + 0.07, (SDOOR[0] + SDOOR[1]) / 2 + 0.18, B1 + 2.3]], [1, 0]);
        const m = (EDOOR[0] + EDOOR[1]) / 2;
        exit([[PORCH + 0.1, m - 0.18, B1 + 2.24], [PORCH + 0.1, m + 0.18, B1 + 2.24]], [1, 0]);
        // the round sign hung in 슬기샘 (the photo: a white disc over the counter's far side; its words not read)
        this.plate('white', 40.6, 12.9, CB - 0.5, 0.21, [1, 0]);
        for (const s of [-1, 1]) this.ubox('steel', 40.596, 40.604, 12.9 + s * 0.09 - 0.004, 12.9 + s * 0.09 + 0.004, CB - 0.3, CB, 'fkse');
      });
      this.within(BANKF, () => {
        ext(BANK[1] - 0.16, 10.8, B1);
        const m = (BIN[0] + BIN[1]) / 2;
        exit([[BANK[1] - 0.07, m + 0.18, B1 + BIN_H + 0.08], [BANK[1] - 0.07, m - 0.18, B1 + BIN_H + 0.08]], [-1, 0]);
      });
    }
  }
  shade(u0, u1, v0, v1, h, m = 0.18) { this.face('shade', [[u0 - m, v0 - m, h + 0.004], [u1 + m, v0 - m, h + 0.004], [u1 + m, v1 + m, h + 0.004], [u0 - m, v1 + m, h + 0.004]], [0, 0, 1], UV1); }

  // ---------------------------------------------------------------- the hall on the ground floor
  hall() {
    const { b, wb, DU } = this, [U0, U1, V0, V1] = HALL;
    b.flat('floor', [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], 0, 1.6); wb.floor('w', U0, U1, V0, V1, 0);
    b.flat('ceil', [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], CE, 1.2, false);
    this.lamps(U0, U1, V0 + 0.4, V1, CE, 3.1, 3.2);
    // walls: north (보람샘's front stands before it: gift()), east, south (the way into 하얀샘)
    this.wallRun('wall', [U0, V0], [U0, GIFT[2]], 0, CE, [1, 0, 0]);
    this.wallRun('wall', [U0, GIFT[3]], [U0, V1], 0, CE, [1, 0, 0]);
    this.wallRun('wall', [U0, V1], [U1, V1], 0, CE, [0, -1, 0]);
    this.wallRun('wall', [U1, V0], [U1, V1], 0, CE, [-1, 0, 0], [[CDOOR[0] - V0, CDOOR[1] - V0, CDOOR_H]]);
    this.sill(U1, CAF[0], CDOOR, 0, CDOOR_H);
    wb.floor('w', U1 - 0.05, CAF[0] + 0.05, ...CDOOR, 0);
    this.label('signH', [[U1 - 0.04, CDOOR[0] + 0.8, 2.4], [U1 - 0.04, CDOOR[1] - 0.8, 2.4], [U1 - 0.04, CDOOR[1] - 0.8, 2.76], [U1 - 0.04, CDOOR[0] + 0.8, 2.76]], [-1, 0, 0]);
    // 「조합원 한마디」: the box for members' notes by the shop's door (its words from the co-op's pages; its look guessed)
    const wv = CDOOR[0] - 0.75;
    this.ubox('white', U1 - 0.16, U1, wv - 0.17, wv + 0.17, 1.02, 1.36, 'tbfks'); this.ubox('jamb', U1 - 0.162, U1 - 0.16, wv - 0.1, wv + 0.1, 1.3, 1.315, 's');
    this.label('signW', [[U1 - 0.163, wv - 0.15, 1.08], [U1 - 0.163, wv + 0.15, 1.08], [U1 - 0.163, wv + 0.15, 1.2], [U1 - 0.163, wv - 0.15, 1.2]], [-1, 0, 0]);
    // the front: glass from wall to wall, the double door in the middle
    this.front(U0, U1, 0, [DU - 1.2, DU + 1.2]);
    // the shut steel doors at the far end (what was behind them is not known)
    for (const u of [24.2, 27.4]) {
      this.ubox('jamb', u - 1, u + 1, V1 - 0.05, V1, 0, 2.2, 'ksetf');
      for (const sign of [-1, 1]) {
        const x = u + sign * 0.47, handle = u + sign * 0.12;
        this.ubox('grey', x - 0.45, x + 0.45, V1 - 0.07, V1 - 0.05, 0.02, 2.12, 'kse');
        this.ubox('steel', x - 0.43, x + 0.43, V1 - 0.075, V1 - 0.07, 0.04, 0.22, 'k');
        this.ubox('chrome', handle - 0.016, handle + 0.016, V1 - 0.15, V1 - 0.12, 0.82, 1.21);
        for (const z of [0.84, 1.16]) this.ubox('steel', handle - 0.012, handle + 0.012, V1 - 0.12, V1 - 0.07, z, z + 0.025);
      }
    }
    // Skirting ends at the door frames and the stair opening.
    for (const [a, e] of [[U0, 23.2], [25.2, 26.4], [28.4, U1]]) this.ubox('dark', a, e, V1 - 0.02, V1, 0, 0.11, 'tk');
    for (const [a, e] of [[V0, CDOOR[0]], [CDOOR[1], V1]]) this.ubox('dark', U1 - 0.02, U1, a, e, 0, 0.11, 'tskf');
    this.ubox('dark', U0, U0 + 0.03, GIFT[3], V1, 0, 0.11, 'tfe');
    // the drinks machines along the north wall (the photo: one red, the others cream, a dark wood-panelled wall behind)
    const v = 12.0;
    this.face('panel', [[U0 + 0.02, v - 0.6, 0], [U0 + 0.02, v + 5.2, 0], [U0 + 0.02, v + 5.2, CE], [U0 + 0.02, v - 0.6, CE]], [1, 0, 0], null, 1.2, 2.4);
    for (let i = 0; i < 4; i++) {
      const a = v + i * 1.02, m = ['vendR', 'vendC', 'vendG', 'vendC'][i];
      this.ubox('vendSide', U0 + 0.05, U0 + 0.8, a, a + 0.98, 0, 1.85, 'tfk');
      this.label(m, [[U0 + 0.8, a, 0], [U0 + 0.8, a + 0.98, 0], [U0 + 0.8, a + 0.98, 1.85], [U0 + 0.8, a, 1.85]], [1, 0, 0]);
      this.ubox('jamb', U0 + 0.8, U0 + 0.84, a + 0.41, a + 0.67, 0.56, 0.84);
      this.ubox('seat', U0 + 0.84, U0 + 0.845, a + 0.435, a + 0.645, 0.6, 0.815, 'e');
      this.ubox('steel', U0 + 0.84, U0 + 0.865, a + 0.42, a + 0.66, 0.58, 0.6);
    }
    this.shade(U0 + 0.05, U0 + 0.8, v, v + 4.06, 0);
    this.box(this.up, U0, U0 + 0.82, v - 0.02, v + 4.08);
    this.VEND = [U0 + 0.8, v, v + 4.06];
    // 「오늘의 메뉴」 of the three dining halls by the way south (하얀샘, 맛나샘 beyond it), facing the door: 0.62 m wide,
    // 1.78 m high on a dark green foot
    const mu = U1 - 0.5, mv = CDOOR[1] + 0.75;
    this.ubox('green', mu - 0.42, mu + 0.42, mv - 0.28, mv + 0.28, 0, 0.16, 'tfkse');
    this.ubox('green', mu - 0.33, mu + 0.33, mv - 0.08, mv + 0.08, 0.16, 1.86, 'tfkse');
    this.label('menu', [[mu - 0.31, mv - 0.085, 0.17], [mu + 0.31, mv - 0.085, 0.17], [mu + 0.31, mv - 0.085, 1.85], [mu - 0.31, mv - 0.085, 1.85]], [0, -1, 0]);
    this.box(this.up, mu - 0.42, mu + 0.42, mv - 0.28, mv + 0.28);
    this.shade(mu - 0.42, mu + 0.42, mv - 0.28, mv + 0.28, 0);
    this.MENU = [mu, mv];
    for (const q of [[24.4, 10.4], [24.4, 18.2]]) this.column(...q, 0, CE, this.up);
    // a notice board by the machines (papers without words), benches before it and between the columns (guessed)
    this.ubox('woodEdge', U0, U0 + 0.05, 17.4, 21.2, 0.9, 2.05, 'tbefk'); this.label('notices', [[U0 + 0.052, 17.46, 0.96], [U0 + 0.052, 21.14, 0.96], [U0 + 0.052, 21.14, 1.99], [U0 + 0.052, 17.46, 1.99]], [1, 0, 0]);
    this.BENCH = [[24.2, 24.6, 13.2, 15.4], [28.4, 28.8, 13.2, 15.4], [28.4, 28.8, 16.4, 18.6]];
    for (const [a, e, p, q] of this.BENCH) {
      for (let k = 0; k < 3; k++) this.ubox('wood', a + k * 0.14, a + k * 0.14 + 0.12, p, q, 0.4, 0.44, 'tbfkse');
      for (const w of [p + 0.2, q - 0.24]) { this.ubox('jamb', a + 0.02, a + 0.06, w, w + 0.04, 0, 0.4, 'fkse'); this.ubox('jamb', e - 0.06, e - 0.02, w, w + 0.04, 0, 0.4, 'fkse'); this.ubox('jamb', a + 0.02, e - 0.02, w, w + 0.04, 0.36, 0.4, 'fkb'); }
      this.box(this.up, a, e, p, q); this.shade(a, e, p, q, 0);
    }
    // to the walker
    const c = this.up;
    this.line(c, U0, V0, U1, V0); this.line(c, U0, V1, U1, V1);
    this.line(c, U0, V0, U0, GDOOR[0]); this.line(c, U0, GDOOR[1], U0, V1);
    this.line(c, 33.5, V0, 33.5, CDOOR[0]); this.line(c, 33.5, CDOOR[1], 33.5, V1);
  }
  // the glass of the front from inside between u0 and u1: door: the double door's two ends
  front(u0, u1, sill, door) { this.glassWall({ o: [u0, G], d: [1, 0], n: [0, 1] }, u1 - u0, 0, sill, 2.6, door && [door[0] - u0, door[1] - u0], CE); }
  // glass from inside along a run { o, d, n: into the room }, len long, over the floor h0: from the sill up to top, the
  // wall over it up to h1 (all over h0); door: the double door's two ends along the run. The outside through it: backdrop()
  glassWall(r, len, h0, sill, top, door = null, h1 = CE) {
    const P = (s, h) => [r.o[0] + s * r.d[0], r.o[1] + s * r.d[1], h0 + h], n3 = [r.n[0], r.n[1], 0];
    const g = (a, e, lo, hi) => this.face('glass', [P(a, lo), P(e, lo), P(e, hi), P(a, hi)], n3);
    this.face('wall', [P(0, top), P(len, top), P(len, h1), P(0, h1)], n3);
    const cuts = (door ? [[0, door[0]], [door[1], len]] : [[0, len]]).filter(([a, e]) => e - a > 0.05);
    for (const [a, e] of cuts) {
      if (sill) this.rbox('wall', r, a, e, 0, 0.18, h0, h0 + sill, 'tfse');
      const k = Math.max(1, Math.round((e - a) / 1.7)), w = (e - a) / k;
      for (let i = 0; i < k; i++) g(a + i * w + 0.03, a + (i + 1) * w - 0.03, sill, top);
      for (let i = 0; i <= k; i++) this.rbox('jamb', r, a + i * w - 0.03, a + i * w + 0.03, 0, 0.07, h0 + sill, h0 + top, 'fse');
      this.rbox('jamb', r, a, e, 0, 0.07, h0 + sill, h0 + sill + 0.06, 'tf'); this.rbox('jamb', r, a, e, 0, 0.07, h0 + top - 0.06, h0 + top, 'bf');
    }
    if (!door) return;
    const m = (door[0] + door[1]) / 2;
    g(door[0], m - 0.02, 0, 2.12); g(m + 0.02, door[1], 0, 2.12); g(door[0], door[1], 2.18, top);
    this.rbox('jamb', r, door[0], door[1], 0, 0.08, h0 + 2.12, h0 + 2.18, 'bf'); this.rbox('jamb', r, m - 0.02, m + 0.02, 0, 0.06, h0, h0 + 2.12, 'fse');
    for (const s of [-1, 1]) this.rbox('steel', r, m + s * 0.12 - 0.015, m + s * 0.12 + 0.015, 0.06, 0.1, h0 + 0.8, h0 + 1.35, 'fse');
  }
  // a glazed double door shut in an opening of a wall: along a run { o, d, n: into the room }, w wide, head high over h0
  doorGlass(r, w, h0, head) {
    const P = (s, h) => [r.o[0] + s * r.d[0], r.o[1] + s * r.d[1], h0 + h], n3 = [r.n[0], r.n[1], 0], m = w / 2;
    for (const [a, e] of [[0.04, m - 0.02], [m + 0.02, w - 0.04]]) this.face('glass', [P(a, 0), P(e, 0), P(e, head - 0.05), P(a, head - 0.05)], n3);
    this.rbox('jamb', r, 0, 0.04, 0, 0.07, h0, h0 + head, 'fe'); this.rbox('jamb', r, w - 0.04, w, 0, 0.07, h0, h0 + head, 'fs');
    this.rbox('jamb', r, 0, w, 0, 0.07, h0 + head - 0.05, h0 + head, 'bf'); this.rbox('jamb', r, m - 0.02, m + 0.02, 0, 0.06, h0, h0 + head, 'fse');
    for (const s of [-1, 1]) this.rbox('steel', r, m + s * 0.12 - 0.015, m + s * 0.12 + 0.015, 0.06, 0.1, h0 + 0.8, h0 + 1.35, 'fse');
  }

  // ---------------------------------------------------------------- 보람샘: the pale wooden front, its leaves open, a small shop behind
  gift() {
    const { b, wb } = this, [u0, u1, v0, v1] = GIFT, F = HALL[0] + 0.12, DH = 2.05;
    const M2 = [v0 + 0.02, v1 - 0.02];
    // the front: panels beside the door, over it the broad board with the letters, a thin dark groove between
    this.wallRun('wood', [F, M2[0]], [F, M2[1]], 0, CE, [1, 0, 0], [[GDOOR[0] - M2[0], GDOOR[1] - M2[0], DH]], 1.1);
    for (const v of M2) this.ubox('wood', HALL[0], F, v - 0.01, v + 0.01, 0, CE, 'fk');
    this.ubox('woodEdge', F, F + 0.015, ...M2, DH + 0.14, DH + 0.165, 'tbe');
    this.label('gift', [[F + 0.02, 6.2, 2.28], [F + 0.02, 8.8, 2.28], [F + 0.02, 8.8, 2.8], [F + 0.02, 6.2, 2.8]], [1, 0, 0]);
    for (const [a, e] of [[v0 + 0.5, GDOOR[0] - 0.3], [GDOOR[1] + 0.3, v1 - 0.5]]) {          // a framed pane each side
      this.ubox('woodEdge', F, F + 0.03, a, e, 1.0, 2.0, 'tbefk'); this.label('goods', [[F + 0.032, a + 0.06, 1.06], [F + 0.032, e - 0.06, 1.06], [F + 0.032, e - 0.06, 1.94], [F + 0.032, a + 0.06, 1.94]], [1, 0, 0]);
    }
    // the two leaves, open into the hall: three lights high and low, a row of small squares between
    for (const [v, s] of [[GDOOR[0], -1], [GDOOR[1], 1]]) {
      const a = F + 0.02, e = F + 1.06, t = 0.04, va = v + (s < 0 ? -t : 0), vb = va + t;
      for (const [p, q] of [[a, a + 0.1], [a + 0.33, a + 0.39], [a + 0.65, a + 0.71], [e - 0.1, e]]) this.ubox('wood', p, q, va, vb, 0.02, DH, 'fkset');
      for (const [p, q] of [[0.02, 0.18], [0.86, 0.92], [1.06, 1.12], [DH - 0.1, DH]]) this.ubox('wood', a, e, va, vb, p, q, 'fktb');
      this.ubox('steel', e - 0.08, e - 0.055, va - 0.045, vb + 0.045, 0.88, 1.06);
      this.ubox('pane', a + 0.1, e - 0.1, v - 0.004 + s * 0.02, v + 0.004 + s * 0.02, 0.18, DH - 0.1, 'f');
      this.box(this.up, a, e, va, vb);
    }
    // the room
    b.flat('giftFloor', [[u0, v0], [HALL[0], v0], [HALL[0], v1], [u0, v1]], 0, 1.6); wb.floor('w', u0, HALL[0] + 0.1, v0, v1, 0);
    b.flat('ceil', [[u0, v0], [F, v0], [F, v1], [u0, v1]], CE, 1.2, false);
    this.lamps(u0, u1, v0, v1, CE, 3, 3);
    this.wallRun('wall', [u0, v0], [u0, v1], 0, CE, [1, 0, 0]);
    this.wallRun('wall', [u0, v0], [F, v0], 0, CE, [0, 1, 0]); this.wallRun('wall', [u0, v1], [F, v1], 0, CE, [0, -1, 0]);
    this.wallRun('wall', [F - 0.1, v0], [F - 0.1, v1], 0, CE, [-1, 0, 0], [[GDOOR[0] - v0, GDOOR[1] - v0, DH]]);
    this.sill(F - 0.1, F, GDOOR, 0, DH);
    for (const [p, q, n] of [[[u0 + 0.3, v0 + 0.4], [u0 + 0.3, v1 - 0.4], [1, 0, 0]], [[u0 + 0.6, v0 + 0.3], [u1 - 0.9, v0 + 0.3], [0, 1, 0]], [[u0 + 0.6, v1 - 0.3], [u1 - 0.9, v1 - 0.3], [0, -1, 0]]]) {
      this.face('goods', [[...p, 0.1], [...q, 0.1], [...q, 2.0], [...p, 2.0]], n, null, 1.9, 1.9);
      const lo = [Math.min(p[0], q[0]), Math.min(p[1], q[1])], hi = [Math.max(p[0], q[0]), Math.max(p[1], q[1])];
      const B = [lo[0] - (n[0] ? 0.3 : 0), hi[0], lo[1] - (n[1] > 0 ? 0.3 : 0), hi[1] + (n[1] < 0 ? 0.3 : 0)];
      const run = { o: p, d: n[0] ? [0, 1] : [1, 0], n };
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (let i = 0; i <= 4; i++) {
        const z = 0.1 + i * 1.9 / 4;
        this.rbox('woodEdge', run, 0, length, -0.3, 0.025, z - 0.035, z, 'tfb');
      }
      for (let i = 0; i <= 3; i++) {
        const t = i * length / 3;
        this.rbox('wood', run, t - 0.018, t + 0.018, -0.3, 0.028, 0, 2.0, 'fse');
      }
      this.rbox('woodEdge', run, 0, length, -0.3, 0, 0, 0.07, 'fse');
      this.box(this.up, ...B);
    }
    // the counter inside, at the right of the door
    this.ubox('wood', 18.9, 20.2, 8.9, 9.4, 0, 0.9, 'fkse'); this.ubox('white', 18.87, 20.23, 8.87, 9.43, 0.9, 0.93, 'tfkse');
    this.register(19.2, 9.16, 0.93, -1);
    this.box(this.up, 18.9, 20.2, 8.9, 9.4);
    const c = this.up;
    this.line(c, u0, v0, HALL[0], v0); this.line(c, u0, v1, HALL[0], v1); this.line(c, u0, v0, u0, v1);
  }

  // ---------------------------------------------------------------- 별관 1층: the lobby inside the door of 슬기샘 · 알뜰샘 (in SHOPF: u
  // eastwards from the west face, v northwards). The door from the forecourt at its west end, 슬기샘's at its east end,
  // 알뜰샘's (shut) in its north wall. That the two shops shared one door: the board 「슬기샘 ◎ 알뜰샘」 over a door of the
  // annex's west face in the roadview of August 2008; the lobby's size and the doors' places are guessed
  foyer() {
    const { b, wb } = this, [U0, U1, V0, V1] = FOY, P = PORCH, c = this.col;
    b.flat('floorB', [[P, V0], [U1, V0], [U1, V1], [P, V1]], B1, 1.6); wb.floor('w', P, U1, V0, V1, B1);
    b.flat('ceil', [[P, V0], [U1, V0], [U1, V1], [P, V1]], CB, 1.2, false);
    this.lamps(P + 0.4, U1, V0 + 0.3, V1 - 0.3, CB, 3, 3);
    // south: the wall to the bank, its door (drawn with the bank's) and board over it
    this.wallRun('wall', [P, V0], [U1, V0], B1, CB, [0, 1, 0], [[BIN_S[0] - P, BIN_S[1] - P, B1 + BIN_H]]);
    const bm = (BIN_S[0] + BIN_S[1]) / 2;
    this.label('bankSign', [[bm - 1.0, V0 + 0.034, B1 + 2.22], [bm + 1.0, V0 + 0.034, B1 + 2.22], [bm + 1.0, V0 + 0.034, B1 + 2.47], [bm - 1.0, V0 + 0.034, B1 + 2.47]], [0, 1, 0]);
    this.ubox('white', bm - 1.02, bm + 1.02, V0, V0 + 0.03, B1 + 2.2, B1 + 2.49, 'tbfse');
    // north: 알뜰샘's door (shut), its name over it
    this.wallRun('wall', [P, V1], [U1, V1], B1, CB, [0, -1, 0]);
    const a0 = U0 + 2.6, a1 = U0 + 5.0, am = (a0 + a1) / 2;
    this.ubox('jamb', a0, a1, V1 - 0.05, V1, B1, B1 + 2.1, 'kset'); this.ubox('pane', a0 + 0.1, a1 - 0.1, V1 - 0.06, V1 - 0.05, B1 + 0.9, B1 + 2.0, 'k');
    this.ubox('steel', am - 0.015, am + 0.015, V1 - 0.1, V1 - 0.05, B1 + 0.85, B1 + 1.3, 'kse');
    this.label('signA', [[a0 + 0.4, V1 - 0.03, B1 + 2.2], [a1 - 0.4, V1 - 0.03, B1 + 2.2], [a1 - 0.4, V1 - 0.03, B1 + 2.6], [a0 + 0.4, V1 - 0.03, B1 + 2.6]], [0, -1, 0]);
    // east: 슬기샘's door
    this.wallRun('wall', [U1, V0], [U1, V1], B1, CB, [-1, 0, 0], [[SDOOR[0] - V0, SDOOR[1] - V0, B1 + SDOOR_H]]);
    this.sill(U1, SHOP[0], SDOOR, B1, B1 + SDOOR_H);
    wb.floor('w', U1 - 0.05, SHOP[0] + 0.05, ...SDOOR, B1);
    this.label('signS', [[U1 - 0.03, SDOOR[0] + 0.5, CB - 0.45], [U1 - 0.03, SDOOR[1] - 0.5, CB - 0.45], [U1 - 0.03, SDOOR[1] - 0.5, CB - 0.05], [U1 - 0.03, SDOOR[0] + 0.5, CB - 0.05]], [-1, 0, 0]);
    // west: glass from wall to wall, the door from the forecourt in it
    this.glassWall({ o: [P, V0], d: [0, 1], n: [1, 0] }, V1 - V0, B1, 0, 2.45, [EDOOR[0] - V0, EDOOR[1] - V0], CB - B1);
    this.ubox('dark', P + 0.3, P + 1.6, EDOOR[0] + 0.1, EDOOR[1] - 0.1, B1, B1 + 0.008, 't');       // (a mat inside it)
    for (const [a, e] of [[P + 0.2, a0], [a1, U1]]) this.ubox('dark', a, e, V1 - 0.02, V1, B1, B1 + 0.11, 'tk');
    for (const [a, e] of [[P + 0.2, BIN_S[0]], [BIN_S[1], U1]]) this.ubox('dark', a, e, V0, V0 + 0.02, B1, B1 + 0.11, 'tf');
    this.line(c, P, V0, BIN_S[0], V0); this.line(c, BIN_S[1], V0, U1, V0); this.line(c, P, V1, U1, V1); this.line(c, P, V0, P, V1);
    this.line(c, 33.5, SDOOR[1], 33.5, V1);
  }
  // the sale before 슬기샘 (생협: 26 May - 5 June 1997, university presses' books and foreign ones)
  saleTable() {
    const u0 = 25.4, u1 = 28.6, v0 = 18.6, v1 = 19.6, t = B1 + 0.78;
    this.ubox('white', u0, u1, v0, v1, B1 + 0.04, t, 'tfkse');
    this.piles(u0, u1, v0, v1, t, rnd(26));
    this.label('saleSign', [[u0 + 0.2, v1 + 0.005, B1 + 0.36], [u1 - 0.2, v1 + 0.005, B1 + 0.36], [u1 - 0.2, v1 + 0.005, B1 + 0.71], [u0 + 0.2, v1 + 0.005, B1 + 0.71]], [0, 1, 0]);
    this.shade(u0, u1, v0, v1, B1);
    this.saleCol = this.box(this.down, u0, u1, v0, v1);
    this.SALE = [u0, u1, v0, v1];
  }

  // ---------------------------------------------------------------- 하얀샘: the room and its tables (the photo), the way on to 맛나샘
  dining() {
    const { b, wb } = this, [U0, U1, V0, V1] = CAF, VW = KW;
    b.flat('floor', [[U0, V0], [BACK, V0], [BACK, V1], [U0, V1]], 0, 1.6); wb.floor('w', U0, U1, V0, VW, 0);
    b.flat('ceil', [[U0, V0], [BACK, V0], [BACK, V1], [U0, V1]], CE, 1.2, false);
    this.lamps(U1, BACK, 8.2, 20.4, CE, 3, 3);
    this.lamps(U0 + 0.3, U1, V0 + 0.4, V1, CE, 2.9, 2.7, (u, v) => COLS.some((c) => Math.abs(c[0] - u) < 0.6 && Math.abs(c[1] - v) < 1.0));
    this.wallRun('wall', [U0, V0], [U0, V1], 0, CE, [1, 0, 0], [[CDOOR[0] - V0, CDOOR[1] - V0, CDOOR_H]]);
    this.front(U0, BACK, 0.9, null);
    // a dark band along the walls, as the columns' foot
    this.ubox('dark', U0, U0 + 0.012, V0 + 0.2, CDOOR[0], 0, 0.95, 'et'); this.ubox('dark', U0, U0 + 0.012, CDOOR[1], VW, 0, 0.95, 'et');
    for (const [u, v] of COLS) this.column(u, v, 0, CE, this.up);
    const [cu, cv] = COLS[0];                                    // (the photo: the bill on the near column, a pipe beside it)
    this.label('poster', [[cu - CW - 0.01, cv - 0.22, 1.15], [cu - CW - 0.01, cv + 0.22, 1.15], [cu - CW - 0.01, cv + 0.22, 1.76], [cu - CW - 0.01, cv - 0.22, 1.76]], [-1, 0, 0]);
    this.disc('chrome', cu, cv - CW - 0.05, 0.037, 0, CE, false, 10, 1);
    for (const h of [0.25, 1.05, 2.55]) {
      this.disc('steel', cu, cv - CW - 0.05, 0.044, h, h + 0.025);
      this.ubox('steel', cu - 0.015, cu + 0.015, cv - CW - 0.05, cv - CW, h, h + 0.025);
    }
    // the tables: pale tops on steel legs, four black chairs a side
    const r = rnd(1997);
    for (const v of TV) for (const u of TU) this.table(u, v, this.seats, r);
    this.plant(48.9, 12.4, 0, 1.7, this.up);
    // the east wall (the photo's left: a plain cream wall, a dark frame on it and a dark bench under that)
    this.wallRun('wall', [U0, VW], [U1, VW], 0, CE, [0, -1, 0]);
    this.ubox('dark', U0, U1 - 0.7, VW - 0.012, VW, 0, 0.95, 'kt');
    this.ubox('jamb', 39.2, 40.8, VW - 0.04, VW, 1.35, 2.25, 'tbkse'); this.ubox('seat', 39.26, 40.74, VW - 0.045, VW - 0.04, 1.41, 2.19, 'k');
    this.HBENCH = [38.4, 41.6, VW - 0.5, VW];
    { const [a, e, p, q] = this.HBENCH;
      this.ubox('seat', a, e, p, q, 0.3, 0.44, 'tkse'); this.ubox('seat', a, e, q - 0.1, q, 0.44, 0.8, 'tkse'); this.ubox('jamb', a + 0.05, e - 0.05, p + 0.04, q, 0, 0.3, 'kse');
      this.box(this.up, a, e, p, q); this.shade(a, e, p, q, 0); }
    // the way on to 맛나샘 through the south wall, west of the stalls: its floor, walls, a lamp, the name over it
    const S = U1, [p0, p1] = MPASS;
    b.flat('floor', [[S, p0], [MAT[0], p0], [MAT[0], p1], [S, p1]], 0, 1.6); wb.floor('w', S - 0.05, MAT[0] + 0.05, p0, p1, 0);
    b.flat('ceil', [[S, p0], [MAT[0], p0], [MAT[0], p1], [S, p1]], MPASS_H, 1.2, false);
    this.wallRun('wall', [S, p0], [MAT[0], p0], 0, MPASS_H, [0, 1, 0]); this.wallRun('wall', [S, p1], [MAT[0], p1], 0, MPASS_H, [0, -1, 0]);
    this.lamps(S + 0.5, MAT[0] - 0.5, p0 + 0.3, p1 - 0.3, MPASS_H, 4, 4);
    this.label('signM', [[S - 0.04, p0 + 0.8, MPASS_H + 0.05], [S - 0.04, p1 - 0.8, MPASS_H + 0.05], [S - 0.04, p1 - 0.8, MPASS_H + 0.4], [S - 0.04, p0 + 0.8, MPASS_H + 0.4]], [-1, 0, 0]);
    const c = this.up;
    this.line(c, U0, V0, BACK, V0); this.line(c, U0, VW, U1, VW); this.line(c, U1, V0, U1, p0); this.line(c, U1, p1, U1, VW);
    this.line(c, U1, p0 - 0.1, MAT[0], p0 - 0.1); this.line(c, U1, p1 + 0.1, MAT[0], p1 + 0.1);
  }
  // a table at (u, v) with its eight chairs; their seats into `seats` (r: each seat's place in the order they are taken)
  table(u, v, seats, r) {
    this.ubox('top', u - TL, u + TL, v - TD, v + TD, TOP - 0.03, TOP, 't'); this.ubox('steel', u - TL, u + TL, v - TD, v + TD, TOP - 0.035, TOP - 0.002, 'fkseb');
    for (const s of [-1, 1]) {
      for (const q of [-1, 1]) this.ubox('steel', u + s * 0.86 - 0.016, u + s * 0.86 + 0.016, v + q * 0.3 - 0.016, v + q * 0.3 + 0.016, 0, TOP - 0.03, 'fkse');
      for (const k of SEATS) { this.chair(u + k, v + s * CH, s); seats.push({ u: u + k, v: v + s * CH, s, key: r(), caf: seats === this.seats, gor: seats === this.seats2 }); }
    }
    this.shade(u - TL, u + TL, v - CH - 0.1, v + CH + 0.1, 0, 0.3);
    this.box(this.up, u - TL, u + TL, v - CH - 0.18, v + CH + 0.18);
  }
  // a chair at (u, v), its back on the side s (+1: +v)
  chair(u, v, s) {
    const w = 0.2, t = 0.011, B = (m, u0, u1, a, e, h0, h1, f) => this.ubox(m, u0, u1, Math.min(v + s * a, v + s * e), Math.max(v + s * a, v + s * e), h0, h1, f);
    B('seat', u - w, u + w, -0.2, 0.17, 0.42, 0.455, 'tfkse');
    // Vinyl back, clipped corners and the bright tube framing the top.
    B('seat', u - w, u + w, 0.17, 0.205, 0.55, 0.785, 'bfkse');
    const point = (x, a, z) => [u + x, v + s * a, z];
    for (const [a, n] of [[0.17, -s], [0.205, s]]) {
      this.face('seat', [point(-w, a, 0.785), point(w, a, 0.785), point(0.15, a, 0.84), point(-0.15, a, 0.84)], [0, n, 0]);
    }
    for (const side of [-1, 1]) {
      this.face('chrome', [point(side * w, 0.17, 0.785), point(side * w, 0.205, 0.785),
        point(side * 0.15, 0.205, 0.84), point(side * 0.15, 0.17, 0.84)], [side, 0, 1]);
      const x = u + side * w;
      B('chrome', x - t, x + t, 0.168, 0.207, 0.55, 0.785, 'tfkse');
    }
    B('chrome', u - 0.15, u + 0.15, 0.168, 0.207, 0.835, 0.844, 'tfkse');
    for (const k of [-w + 0.02, w - 0.02]) { B('steel', u + k - t, u + k + t, 0.16, 0.16 + 2 * t, 0, 0.56, 'fkse'); B('steel', u + k - t, u + k + t, -0.18, -0.18 + 2 * t, 0, 0.42, 'fkse'); }
  }
  column(u, v, h0, h1, col) {
    this.ubox('wall', u - CW, u + CW, v - CW, v + CW, h0 + 0.95, h1, 'fkse'); this.ubox('dark', u - CW - 0.01, u + CW + 0.01, v - CW - 0.01, v + CW + 0.01, h0, h0 + 0.95, 'tfkse');
    this.shade(u - CW, u + CW, v - CW, v + CW, h0, 0.32);
    this.box(col, u - CW, u + CW, v - CW, v + CW);
  }
  plant(u, v, h, size, col) {
    this.ubox('pot', u - 0.2, u + 0.2, v - 0.2, v + 0.2, h, h + 0.4, 'tfkse');
    this.ubox('brown', u - 0.185, u + 0.185, v - 0.185, v + 0.185, h + 0.4, h + 0.41, 't');
    this.ubox('pot', u - 0.215, u + 0.215, v - 0.215, v + 0.215, h + 0.335, h + 0.397);
    const w = size * 0.5;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 4, c = Math.cos(a) * w, s = Math.sin(a) * w;
      this.b.quad('leaf', [u - c, v - s, h + 0.3], [u + c, v + s, h + 0.3], [u + c, v + s, h + 0.3 + size], [u - c, v - s, h + 0.3 + size], 1, 1, null, UV1);
    }
    this.shade(u - 0.22, u + 0.22, v - 0.22, v + 0.22, h);
    col.addCircle(...this.cxy(u, v), 0.3);
  }

  // ---------------------------------------------------------------- the far wall: two stalls under their boards, the drinks coolers
  stalls() {
    const S = CAF[1], VW = KW, piers = [[G, FRY[0]], [FRY[1], SNACK[0]], [SNACK[1], VW]], open = [[...FRY, 'stallF'], [...SNACK, 'stall']], H = 0.95;
    for (const [a, e] of piers) this.wallRun('wall', [S, a], [S, e], 0, CE, [-1, 0, 0], a === G ? [[MPASS[0] - G, MPASS[1] - G, MPASS_H]] : []);
    for (const [a, e, sign] of open) {
      this.face('wall', [[S, a, 2.72], [S, e, 2.72], [S, e, CE], [S, a, CE]], [-1, 0, 0]);
      this.label(sign, [[S - 0.06, a, 2.15], [S - 0.06, e, 2.15], [S - 0.06, e, 2.72], [S - 0.06, a, 2.72]], [-1, 0, 0]);
      this.ubox('white', S - 0.06, S, a, e, 2.15, 2.72, 'tbfk');
      this.ubox('grey', S - 0.02, S + 0.55, a, e, 0, H - 0.03, 's'); this.ubox('top', S - 0.06, S + 0.55, a, e, H - 0.03, H, 'tbse');
      for (const [v, w] of [[a, 1], [e, -1]]) this.face('wall', [[S, v, 0], [BACK, v, 0], [BACK, v, CE], [S, v, CE]], [0, w, 0]);
      this.face('wall', [[BACK, a, 0], [BACK, e, 0], [BACK, e, CE], [BACK, a, CE]], [-1, 0, 0]);
    }
    const [c0, c1] = open[1], [f0, f1] = open[0];
    // the snacks on dark shelves, a red wire stand of them on the counter
    this.label('snacks', [[BACK - 0.3, c0 + 0.2, 0.9], [BACK - 0.3, c1 - 0.2, 0.9], [BACK - 0.3, c1 - 0.2, 2.1], [BACK - 0.3, c0 + 0.2, 2.1]], [-1, 0, 0]);
    this.label('snacks', [[S - 0.5, c0 + 0.3, 0.35], [S - 0.5, c0 + 1.7, 0.35], [S - 0.34, c0 + 1.7, 1.15], [S - 0.34, c0 + 0.3, 1.15]], [-1, 0, 0.2]);
    for (const v of [c0 + 0.26, c0 + 1.7]) this.ubox('stallRed', S - 0.54, S - 0.1, v, v + 0.04, 0, 1.2, 'tfkse');
    this.ubox('stallRed', S - 0.54, S - 0.1, c0 + 0.26, c0 + 1.74, 0.28, 0.32, 'tbs'); this.ubox('stallRed', S - 0.36, S - 0.1, c0 + 0.26, c0 + 1.74, 1.16, 1.2, 'tbse');
    this.box(this.up, S - 0.55, S, c0 + 0.24, c0 + 1.76);
    // the fryers under a steel hood, trays of chicken behind a glass
    this.ubox('steel', BACK - 0.8, BACK, f0 + 0.5, f1 - 0.6, 0, 0.9, 'ts'); this.ubox('steel', BACK - 1.0, BACK, f0 + 0.4, f1 - 2.4, 1.75, 2.15, 'bskf');
    for (let i = 0; i < 3; i++) this.ubox('seat', BACK - 0.7, BACK - 0.2, f0 + 0.9 + i * 0.9, f0 + 1.5 + i * 0.9, 0.9, 0.905, 't');
    this.ubox('pane', S + 0.1, S + 0.105, f0 + 1.2, f0 + 3.2, H, H + 0.4, 's'); this.ubox('steel', S + 0.1, S + 0.5, f0 + 1.2, f0 + 3.2, H, H + 0.05, 'tsfk');
    this.ubox('chicken', S + 0.16, S + 0.44, f0 + 1.3, f0 + 3.1, H + 0.05, H + 0.13, 'tsfk');
    // the clock on the pier right of them (the photo), the coolers on the one at the left, a grey counter before them
    this.label('clock', [[S - 0.02, 7.1, 2.0], [S - 0.02, 7.6, 2.0], [S - 0.02, 7.6, 2.5], [S - 0.02, 7.1, 2.5]], [-1, 0, 0]);
    for (const [v, m] of [[20.5, 'coolR'], [21.35, 'coolB']]) {
      this.ubox('white', S - 0.7, S, v, v + 0.8, 0, 1.95, 'tfk');
      this.label(m, [[S - 0.7, v, 0], [S - 0.7, v + 0.8, 0], [S - 0.7, v + 0.8, 1.95], [S - 0.7, v, 1.95]], [-1, 0, 0]);
    }
    this.box(this.up, S - 0.72, S, 20.5, VW);
    this.shade(S - 0.7, S, 20.5, VW, 0);
  }
  // ---------------------------------------------------------------- 맛나샘: a floor of 남쪽 낮은 동, its tables, the serving counter and
  // 퇴식구 along the east side. low: the lower floor (「맛나샘 지하 식당」, in from the forecourt by a door in the west glass);
  // else the upper one (「맛나샘 1층」, in from the deck's south end and from 하얀샘). From the sources: the two halls and
  // their names (연세춘추 of October 2000 and 1999), the upper one's door (a photo of the 2020s; the canopy before it in the
  // scans of 1997), two rows of windows on the west face (the scans). No picture of either is known: the lower one's
  // door, the size and all in them are guessed, the tables and chairs those of 하얀샘's photo
  serving(low) {
    const [a, e, v0, v1] = SERVE, H = 0.88, top = 2.2, { b, wb } = this, [U0, U1, V0, V1] = MAT, c = this.up;
    b.flat('floor', [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], 0, 1.6); wb.floor('w', U0, U1, V0, v1, 0);
    b.flat('ceil', [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], CE, 1.2, false);
    this.lamps(U0 + 0.3, U1 - 0.2, V0 + 0.4, V1, CE, 2.9, 2.7, (u, v) => MCOLS.some((q) => Math.abs(q[0] - u) < 0.6 && Math.abs(q[1] - v) < 1.0));
    // the north wall: (upper) the door from the deck, the way from 하얀샘
    const ways = low ? [] : [[...MDECK, MDOOR_H], [...MPASS, MPASS_H]], walls = [V0, ...ways.flatMap(([p, q]) => [p, q]), v1];
    this.wallRun('wall', [U0, V0], [U0, v1], 0, CE, [1, 0, 0], ways.map(([p, q, h]) => [p - V0, q - V0, h]));
    if (!low) this.doorGlass({ o: [U0, MDECK[0]], d: [0, 1], n: [1, 0] }, MDECK[1] - MDECK[0], 0, MDOOR_H);
    this.wallRun('wall', [U1, V0], [U1, v1], 0, CE, [-1, 0, 0]);
    // the west: a band of windows; the lower floor's door in it
    this.glassWall({ o: [U0, V0], d: [1, 0], n: [0, 1] }, U1 - U0, 0, 0.9, 2.6, low ? [MWEST[0] - U0, MWEST[1] - U0] : null);
    if (low) this.ubox('dark', MWEST[0] + 0.1, MWEST[1] - 0.1, V0 + 0.2, V0 + 1.5, 0, 0.008, 't');
    for (let i = 0; i < walls.length; i += 2) this.ubox('dark', U0, U0 + 0.012, walls[i] + (i ? 0 : 0.2), walls[i + 1], 0, 0.95, 'et');
    this.ubox('dark', U1 - 0.012, U1, V0 + 0.2, v1, 0, 0.95, 'st');
    for (const [u, v] of MCOLS) this.column(u, v, 0, CE, c);
    // (the students' union's bill of May 1997 hung in the three dining halls: 서울신문 1997-05-09)
    const [cu, cv] = MCOLS[1];
    this.label('poster', [[cu - CW - 0.011, cv - 0.22, 1.15], [cu - CW - 0.011, cv + 0.22, 1.15], [cu - CW - 0.011, cv + 0.22, 1.76], [cu - CW - 0.011, cv - 0.22, 1.76]], [-1, 0, 0]);
    // (no table before the door)
    const r = rnd(1996), clear = low ? (u, v) => v < -3 && Math.abs(u - (MWEST[0] + MWEST[1]) / 2) < 2.6 : (u, v) => u < MTU[0] + 0.1 && v < 0.5;
    for (const v of MTV) for (const u of MTU) if (!clear(u, v)) this.table(u, v, this.seats3, r);
    this.line(c, U0, V0, U1, V0); this.line(c, U0, v1, U1, v1); this.line(c, U1, V0, U1, v1);
    this.line(c, U0, V0, U0, low ? v1 : MPASS[0]); if (!low) this.line(c, U0, MPASS[1], U0, v1);
    const wall = (p, q, h0 = 0, h1 = CE) => this.wallRun('wall', [p, v1], [q, v1], h0, h1, [0, -1, 0]);
    wall(U0, RET[0]); wall(RET[0], RET[1], 0, 0.9); wall(RET[0], RET[1], 1.75, CE); wall(RET[1], a); wall(a, e, top); wall(e, U1);
    // the kitchen behind: white tiles, steel
    for (const [p, q] of [[a, e], [RET[0], RET[1]]]) {
      this.face('kitchen', [[p, V1, 0], [q, V1, 0], [q, V1, CE], [p, V1, CE]], [0, -1, 0], null, 1, 1);
      for (const [u, w] of [[p, 1], [q, -1]]) this.face('kitchen', [[u, v1, 0], [u, V1, 0], [u, V1, CE], [u, v1, CE]], [w, 0, 0], null, 1, 1);
    }
    this.ubox('steel', a + 0.4, e - 0.4, V1 - 0.7, V1, 0, 0.9, 'tk');
    // Lidded pots on the workbench, handles and a shelf of bowls above.
    const back = V1 - 0.37;
    this.ubox('steel', a + 0.4, e - 0.4, back, V1, 1.65, 1.69);
    for (let i = 0; i < 4; i++) {
      const u = a + 1.4 + i * 2.1;
      this.disc('steel', u, back, 0.29, 0.9, 1.28, false, 16, 0.95);
      this.disc('chrome', u, back, 0.31, 1.27, 1.31);
      this.disc('jamb', u, back, 0.05, 1.31, 1.36);
      this.ubox('chrome', u - 0.36, u + 0.36, back - 0.035, back + 0.035, 1.2, 1.23);
      this.ubox('steel', u - 0.02, u + 0.02, V1 - 0.04, V1, 1.43, 1.65);
      for (let j = 0; j < 3; j++) this.bowls(u + (j - 1) * 0.22, back + 0.15, 1.69, 3 + (i + j) % 4);
    }
    // the counter: a grey front, a steel top with the wells, a glass over it, the rail the trays slide on
    this.ubox('grey', a, e, v0, v1, 0.08, H - 0.04, 'kse'); this.ubox('dark', a + 0.02, e - 0.02, v0 + 0.05, v1, 0, 0.08, 'kse'); this.ubox('steel', a - 0.02, e + 0.02, v0, v1, H - 0.04, H, 'tkse');
    for (let i = 0; i <= 8; i++) {
      const u = a + 0.02 + i * (e - a - 0.04) / 8;
      this.ubox('chrome', u - 0.015, u + 0.015, v0 - 0.28, v0, H - 0.11, H - 0.08);
      if (i > 0 && i < 8) this.ubox('steel', u - 0.006, u + 0.006, v0 - 0.003, v0, 0.08, H - 0.04, 'k');
    }
    for (const k of [0, 0.09, 0.18]) this.ubox('steel', a, e, v0 - 0.28 + k, v0 - 0.255 + k, H - 0.08, H - 0.06, 'tbk');
    for (let i = 0; i < 4; i++) {
      const u = a + 3.2 + i * 1.5;
      this.ubox('chrome', u - 0.57, u + 0.57, v0 + 0.18, v1 - 0.06, H, H + 0.018, 'tfkse');
      b.quad('food', [u - 0.55, v0 + 0.2, H + 0.02], [u + 0.55, v0 + 0.2, H + 0.02], [u + 0.55, v1 - 0.08, H + 0.02], [u - 0.55, v1 - 0.08, H + 0.02], 1, 1, null, [i / 4, 0, (i + 1) / 4, 0, (i + 1) / 4, 1, i / 4, 1]);
    }
    this.ubox('chrome', a + 2.4, e - 0.2, v0 + 0.085, v0 + 0.13, H + 0.48, H + 0.51);
    this.ubox('pane', a + 2.4, e - 0.2, v0 + 0.1, v0 + 0.105, H + 0.12, H + 0.5, 'k');
    for (let u = a + 2.4; u <= e - 0.1; u += 2.2) this.ubox('steel', u - 0.015, u + 0.015, v0 + 0.09, v0 + 0.12, H, H + 0.5, 'kse');
    for (let i = 0; i < 2; i++) for (let j = 0; j < 9; j++) this.ubox('steel', a + 0.15 + i * 0.6, a + 0.6 + i * 0.6, v0 + 0.18, v0 + 0.52, H + j * 0.022, H + j * 0.022 + 0.016, 'tkse');       // the trays
    for (let i = 0; i < 3; i++) this.bowls(a + 1.54 + i * 0.24, v0 + 0.34, H, 6 + i);
    this.box(this.up, a, e, v0 - 0.25, v1);
    this.shade(a, e, v0 - 0.1, v1, 0);
    // 퇴식구
    this.ubox('steel', RET[0], RET[1], v1 - 0.35, V1, 0.86, 0.9, 'tbkse');
    this.label('signR', [[RET[0] + 0.1, v1 - 0.02, 1.85], [RET[1] - 0.1, v1 - 0.02, 1.85], [RET[1] - 0.1, v1 - 0.02, 2.25], [RET[0] + 0.1, v1 - 0.02, 2.25]], [0, -1, 0]);
    for (let j = 0; j < 4; j++) this.ubox('steel', RET[0] + 0.3, RET[0] + 0.75, v1 + 0.2, v1 + 0.54, 0.9 + j * 0.03, 0.92 + j * 0.03, 'tkse');
    this.box(this.up, RET[0], RET[1], v1 - 0.35, v1);
  }

  // ---------------------------------------------------------------- 고를샘: the annex's upper floor. The dishes one chooses along a
  // line, the tables, 퇴식구. From the sources: its name (1997); the annex was the dining hall added in 1991 and opened as
  // a cafeteria (연세춘추 1991-03-11 · 04-08; the air photos of 1989 - 90), the lounge of 2002 was built 「고를샘 위」
  // (연세춘추 2001-09-03); 「1층(대강당 쪽)」, 203평 and three mains, four sides, kimchi, two soups, rice and one more to choose
  // from (the school's pages of 2002); the upper floor's bands of windows, its floor level with the deck (the photo of
  // 1997). Guessed: the door at the deck's north end, the line along the kitchen's wall, the till at its end; the tables
  // and chairs are those of 하얀샘's photo
  gorul() {
    const { b, wb } = this, [U0, U1, V0, V1] = GOR, [a, e, v0, v1] = GLINE, c = this.up, H = 0.88, top = 2.2, GW = 2.0;
    b.flat('floor', [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], 0, 1.6); wb.floor('w', U0, U1, V0, v1, 0);
    b.flat('ceil', [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], CE, 1.2, false);
    this.lamps(U0 + 0.3, U1 - 0.2, V0 + 0.4, V1, CE, 2.9, 2.7, (u, v) => GCOLS.some((q) => Math.abs(q[0] - u) < 0.6 && Math.abs(q[1] - v) < 1.0));
    // glass to the west and the north; the south wall's west end glass too, the door from the deck in it
    this.glassWall({ o: [U0, V0], d: [1, 0], n: [0, 1] }, U1 - U0, 0, 0.9, 2.6);
    this.glassWall({ o: [U0, V0], d: [0, 1], n: [1, 0] }, v1 - V0, 0, 0.9, 2.6);
    this.glassWall({ o: [U1, V0], d: [0, 1], n: [-1, 0] }, GW - V0, 0, 0.9, 2.6, [GDR[0] - V0, GDR[1] - V0]);
    this.wallRun('wall', [U1, GW], [U1, v1], 0, CE, [-1, 0, 0]);
    this.ubox('dark', U1 - 0.012, U1, GW, v1, 0, 0.95, 'st');
    this.ubox('dark', U1 - 1.5, U1 - 0.2, GDR[0] + 0.1, GDR[1] - 0.1, 0, 0.008, 't');       // (a mat inside the door)
    for (const [u, v] of GCOLS) this.column(u, v, 0, CE, c);
    // (the students' union's bill of May 1997 was put up in this hall too: 서울신문 1997-05-09)
    const [cu, cv] = GCOLS[6];
    this.label('poster', [[cu + CW + 0.011, cv + 0.22, 1.15], [cu + CW + 0.011, cv - 0.22, 1.15], [cu + CW + 0.011, cv - 0.22, 1.76], [cu + CW + 0.011, cv + 0.22, 1.76]], [1, 0, 0]);
    const r = rnd(1998);
    for (const v of MTV) for (const u of GTU) this.table(u, v, this.seats2, r);

    // the kitchen's wall: 퇴식구 at its north end, then the line's long opening; white tiles and steel behind
    const wall = (p, q, h0 = 0, h1 = CE) => this.wallRun('wall', [p, v1], [q, v1], h0, h1, [0, -1, 0]);
    wall(U0, GRET[0]); wall(GRET[0], GRET[1], 0, 0.9); wall(GRET[0], GRET[1], 1.75, CE); wall(GRET[1], a); wall(a, e, top); wall(e, U1);
    for (const [p, q] of [[a, e], [GRET[0], GRET[1]]]) {
      this.face('kitchen', [[p, V1, 0], [q, V1, 0], [q, V1, CE], [p, V1, CE]], [0, -1, 0], null, 1, 1);
      for (const [u, w] of [[p, 1], [q, -1]]) this.face('kitchen', [[u, v1, 0], [u, V1, 0], [u, V1, CE], [u, v1, CE]], [w, 0, 0], null, 1, 1);
    }
    const back = V1 - 0.37;
    this.ubox('steel', a + 0.4, e - 0.4, V1 - 0.7, V1, 0, 0.9, 'tk');
    this.ubox('steel', a + 0.4, e - 0.4, back, V1, 1.65, 1.69);
    for (let i = 0; i < 4; i++) {
      const u = a + 1.3 + i * 2.1;
      this.disc('steel', u, back, 0.29, 0.9, 1.28, false, 16, 0.95);
      this.disc('chrome', u, back, 0.31, 1.27, 1.31);
      this.disc('jamb', u, back, 0.05, 1.31, 1.36);
      this.ubox('chrome', u - 0.36, u + 0.36, back - 0.035, back + 0.035, 1.2, 1.23);
      this.ubox('steel', u - 0.02, u + 0.02, V1 - 0.04, V1, 1.43, 1.65);
      for (let j = 0; j < 3; j++) this.bowls(u + (j - 1) * 0.22, back + 0.15, 1.69, 3 + (i + j) % 4);
    }
    // the line: a grey front, a steel top, the rail the trays slide on; from its south end the trays, the wells under a
    // glass, rice and the two soups in pots, the till
    this.ubox('grey', a, e, v0, v1, 0.08, H - 0.04, 'kse'); this.ubox('dark', a + 0.02, e - 0.02, v0 + 0.05, v1, 0, 0.08, 'kse'); this.ubox('steel', a - 0.02, e + 0.02, v0, v1, H - 0.04, H, 'tkse');
    for (let i = 0; i <= 12; i++) {
      const u = a + 0.02 + i * (e - a - 0.04) / 12;
      this.ubox('chrome', u - 0.015, u + 0.015, v0 - 0.28, v0, H - 0.11, H - 0.08);
      if (i > 0 && i < 12) this.ubox('steel', u - 0.006, u + 0.006, v0 - 0.003, v0, 0.08, H - 0.04, 'k');
    }
    for (const k of [0, 0.09, 0.18]) this.ubox('steel', a, e, v0 - 0.28 + k, v0 - 0.255 + k, H - 0.08, H - 0.06, 'tbk');
    for (let i = 0; i < 2; i++) for (let j = 0; j < 9; j++) this.ubox('steel', e - 0.6 - i * 0.6, e - 0.15 - i * 0.6, v0 + 0.18, v0 + 0.52, H + j * 0.022, H + j * 0.022 + 0.016, 'tkse');
    for (let i = 0; i < WELLS; i++) {
      const u = DISH(i);
      this.ubox('chrome', u - 0.27, u + 0.27, v0 + 0.18, v1 - 0.06, H, H + 0.018, 'tfkse');
      b.quad('food9', [u - 0.25, v0 + 0.2, H + 0.02], [u + 0.25, v0 + 0.2, H + 0.02], [u + 0.25, v1 - 0.08, H + 0.02], [u - 0.25, v1 - 0.08, H + 0.02], 1, 1, null, [i / WELLS, 0, (i + 1) / WELLS, 0, (i + 1) / WELLS, 1, i / WELLS, 1]);
    }
    const g0 = DISH(WELLS - 1) - 0.32, g1 = DISH(0) + 0.32;
    this.ubox('chrome', g0, g1, v0 + 0.085, v0 + 0.13, H + 0.48, H + 0.51);
    this.ubox('pane', g0, g1, v0 + 0.1, v0 + 0.105, H + 0.12, H + 0.5, 'k');
    for (let i = 0; i <= 3; i++) { const u = g0 + i * (g1 - g0) / 3; this.ubox('steel', u - 0.015, u + 0.015, v0 + 0.09, v0 + 0.12, H, H + 0.5, 'kse'); }
    for (const [i, m] of [[WELLS, 'rice'], [WELLS + 1, 'soup'], [WELLS + 2, 'soup2']]) {
      const u = DISH(i), v = v0 + 0.3;
      this.disc(m === 'rice' ? 'white' : 'steel', u, v, 0.2, H, H + 0.16, false, 14, 0.92); this.disc(m, u, v, 0.172, 0, H + 0.163, true, 14);
      this.bowls(u + 0.3, v0 + 0.56, H, 5 + i % 3);
    }
    this.register(a + 0.36, v0 + 0.36, H, -1);
    this.box(c, a, e, v0 - 0.25, v1);
    this.shade(a, e, v0 - 0.1, v1, 0);
    // 퇴식구
    this.ubox('steel', GRET[0], GRET[1], v1 - 0.35, V1, 0.86, 0.9, 'tbkse');
    this.label('signR', [[GRET[0] + 0.1, v1 - 0.02, 1.85], [GRET[1] - 0.1, v1 - 0.02, 1.85], [GRET[1] - 0.1, v1 - 0.02, 2.25], [GRET[0] + 0.1, v1 - 0.02, 2.25]], [0, -1, 0]);
    for (let j = 0; j < 4; j++) this.ubox('steel', GRET[0] + 0.3, GRET[0] + 0.75, v1 + 0.2, v1 + 0.54, 0.9 + j * 0.03, 0.92 + j * 0.03, 'tkse');
    this.box(c, GRET[0], GRET[1], v1 - 0.35, v1);
    // the walker's walls
    this.line(c, U0 - 0.1, V0, U0 - 0.1, V1); this.line(c, U0, V0 - 0.1, U1, V0 - 0.1); this.line(c, U1 + 0.1, V0, U1 + 0.1, V1); this.line(c, U0, v1, U1, v1);
  }

  bowls(u, v, h, count) {
    for (let i = 0; i < count; i++) this.disc('white', u, v, 0.09, h + i * 0.033, h + i * 0.033 + 0.06);
    this.disc('grey', u, v, 0.08, 0, h + (count - 1) * 0.033 + 0.061, true);
  }

  // ---------------------------------------------------------------- 슬기샘
  shop() {
    const { b, wb } = this, [U0, U1, V0, V1] = SHOP, r = rnd(626), c = this.down;
    this.rr = r;
    b.flat('floorB', [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], B1, 1.6); wb.floor('w', U0, U1, V0, V1, B1);
    b.flat('ceil', [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], CB, 1.2, false);
    this.lamps(U0 + 0.3, U1 - 0.3, V0 + 0.3, V1 - 0.3, CB, 2.9, 2.7, (u, v) => COLS.some((q) => Math.abs(q[0] - u) < 0.7 && Math.abs(q[1] - v) < 1.1));
    for (const [u, v] of [[38.5, 12.6], [45.5, 12.6], [51.6, 18], [45.5, 21.4], [38.5, 21.4], [45.5, 5.6]]) this.ubox('dark', u - 0.2, u + 0.2, v - 0.2, v + 0.2, CB - 0.015, CB - 0.01, 'b');      // air vents
    this.wallRun('wall', [U0, V0], [U0, V1], B1, CB, [1, 0, 0], [[SDOOR[0] - V0, SDOOR[1] - V0, B1 + SDOOR_H]]);
    this.wallRun('wall', [U1, V0], [U1, V1], B1, CB, [-1, 0, 0]);
    this.wallRun('wall', [U0, V0], [U1, V0], B1, CB, [0, 1, 0]); this.wallRun('wall', [U0, V1], [U1, V1], B1, CB, [0, -1, 0]);
    this.line(c, U0, V0, U1, V0); this.line(c, U0, V1, U1, V1); this.line(c, U1, V0, U1, V1); this.line(c, 33.5, V0, 33.5, SDOOR[0]);
    // shelves round the walls
    this.cases = [];
    this.rack([U0, V0 + 0.35], [0, 1], [1, 0], SDOOR[0] - 0.9 - V0 - 0.35);
    this.rack([U0 + 0.35, V0], [1, 0], [0, 1], U1 - U0 - 0.7);
    this.rack([U1, V0 + 0.35], [0, 1], [-1, 0], V1 - V0 - 0.7);
    this.rack([36.2, V1], [1, 0], [0, -1], U1 - 0.35 - 36.2);
    // each column with shelves about it, a white head over them
    for (const [u, v] of COLS) {
      const d = 0.28, w = CW + 0.02;
      this.ubox('white', u - w, u + w, v - w, v + w, B1, CB, 'fkse');
      for (const [o, t, n] of [[[u - w, v - w], [1, 0], [0, -1]], [[u - w, v + w], [1, 0], [0, 1]], [[u - w, v - w], [0, 1], [-1, 0]], [[u + w, v - w], [0, 1], [1, 0]]]) this.rack(o, t, n, 2 * w, d, 6, false);
      this.box(c, u - w - d, u + w + d, v - w - d, v + w + d);
    }
    // stands back to back across the room's far half, white low cases with books lying on them by the counter
    for (const v of [6.4, 10.6, 14.2, 18.8, 21.4]) {
      const a = 43.6, e = 47.4;
      for (const n of [1, -1]) this.rack([a, v], [1, 0], [0, n], e - a, 0.26, 4, false);
      this.ubox('white', a - 0.03, a, v - 0.26, v + 0.26, B1, B1 + 1.45, 'tfkse'); this.ubox('white', e, e + 0.03, v - 0.26, v + 0.26, B1, B1 + 1.45, 'tfkse');
      this.ubox('white', a, e, v - 0.26, v + 0.26, B1 + 1.42, B1 + 1.45, 't');
      this.box(c, a - 0.04, e + 0.04, v - 0.28, v + 0.28); this.shade(a, e, v - 0.26, v + 0.26, B1);
    }
    this.TABLES = [[36.6, 40.2, 6.0, 7.0], [36.6, 40.2, 9.0, 10.0], [36.6, 40.2, 11.9, 12.7], [50.4, 51.4, 6.2, 11.0], [50.4, 51.4, 13.0, 18.0]];
    for (const [u0, u1, v0, v1] of this.TABLES) {
      const t = B1 + 0.78;
      this.ubox('white', u0, u1, v0, v1, B1 + 0.06, t, 'tfkse'); this.ubox('dark', u0 + 0.03, u1 - 0.03, v0 + 0.03, v1 - 0.03, B1, B1 + 0.06, 'fkse');
      this.piles(u0, u1, v0, v1, t, r, v0 === 11.9);            // (the table nearest the counter: the course books)
      this.box(c, u0 - 0.02, u1 + 0.02, v0 - 0.02, v1 + 0.02); this.shade(u0, u1, v0, v1, B1);
    }
    this.counter();
    // the signs hung from the ceiling (the photo: one blue on white, one red; their words cannot be read: plain)
    for (const [m, u, v, w] of [['signBlank', 44.0, 16.2, 0.7], ['stallRed', 44.0, 12.0, 0.4], ['signBlank', 39.0, 8.0, 0.7]]) {
      this.ubox(m, u - 0.012, u + 0.012, v - w, v + w, CB - 0.55, CB - 0.28, 'tbfkse');
      for (const s of [-1, 1]) this.ubox('steel', u - 0.004, u + 0.004, v + s * w * 0.8 - 0.004, v + s * w * 0.8 + 0.004, CB - 0.28, CB, 'fkse');
    }
    // low cases of books standing, between the counter and the stands
    for (const [a, e, v] of [[43.6, 47.4, 4.95], [49.2, 53.2, 20.0], [49.2, 53.2, 22.2]]) {
      for (const n of [1, -1]) this.rack([a, v], [1, 0], [0, n], e - a, 0.26, 3, false);
      this.ubox('white', a - 0.03, a, v - 0.26, v + 0.26, B1, B1 + 1.12, 'tfkse'); this.ubox('white', e, e + 0.03, v - 0.26, v + 0.26, B1, B1 + 1.12, 'tfkse');
      this.box(c, a - 0.04, e + 0.04, v - 0.28, v + 0.28); this.shade(a, e, v - 0.26, v + 0.26, B1);
    }
    // the wooden stand of magazines by the door (the photo's right corner)
    const mu = 35.1, m0 = 22.9, m1 = 24.3;
    for (let k = 0; k < 3; k++) {
      const a = B1 + 0.25 + k * 0.42, u = mu + 0.45 - k * 0.15;
      this.label('mag', [[u, m0 + 0.04, a], [u, m1 - 0.04, a], [u - 0.14, m1 - 0.04, a + 0.36], [u - 0.14, m0 + 0.04, a + 0.36]], [1, 0, 0.3]);
      this.ubox('wood', u - 0.02, u + 0.04, m0, m1, a - 0.04, a + 0.07, 'tbe');
    }
    for (const v of [m0 - 0.03, m1]) this.ubox('wood', mu - 0.05, mu + 0.5, v, v + 0.03, B1, B1 + 1.5, 'tfkse');
    this.box(c, mu - 0.1, mu + 0.52, m0 - 0.04, m1 + 0.04);
    this.plant(35.0, 18.0, B1, 1.1, c); this.plant(43.0, 12.4, B1, 1.1, c);
  }
  // ---------------------------------------------------------------- 한일은행 연세지점 (별관 1층, in BANKF): the name and the place (the
  // south end of the annex's ground floor, in from the lobby behind the forecourt's door) are from the sources (the file's
  // head); the room's size and all that stands in it are guessed. Its board hangs outside (noticeboard.js)
  bank() {
    const { b, wb } = this, [U0, U1, V0, V1] = BANK, c = this.down, F = BFRONT, H = B1, top = B1 + BIN_H;
    b.flat('floorB', [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], H, 1.6); wb.floor('w', U0, U1, V0, V1, H);
    b.flat('ceil', [[U0, V0], [U1, V0], [U1, V1], [U0, V1]], CB, 1.2, false);
    this.lamps(U0 + 0.2, U1 - 0.2, V0 + 0.3, V1 - 0.3, CB, 2.7, 3.1);
    this.wallRun('wall', [U0, V0], [U0, V1], H, CB, [1, 0, 0]);
    this.wallRun('wall', [U0, V0], [U1, V0], H, CB, [0, 1, 0]);
    this.ubox('dark', BWIN[1], U1, V1 - 0.02, V1, H, H + 0.11, 'tk');
    this.ubox('dark', U0, U0 + 0.02, TELLER[3] + 0.04, V1, H, H + 0.11, 'te');
    // the front (the annex's west face): a window; the forecourt through it (backdrop())
    const wtop = B1 + 2.1;
    this.wallRun('wall', [U0, V1], [U1, V1], H, CB, [0, -1, 0], [[BWIN[0] - U0, BWIN[1] - U0, wtop]]);
    this.face('glass', [[BWIN[0], F, H + 0.9], [BWIN[1], F, H + 0.9], [BWIN[1], F, wtop], [BWIN[0], F, wtop]], [0, -1, 0]);
    this.ubox('wall', BWIN[0], BWIN[1], V1, F, H, H + 0.9, 'fk'); this.ubox('paleTop', BWIN[0], BWIN[1], V1 - 0.03, F + 0.03, H + 0.9, H + 0.93, 'tfk');
    {
      const [a, e, lo] = [...BWIN, H + 0.93];
      this.face('jamb', [[a, V1, wtop], [e, V1, wtop], [e, F, wtop], [a, F, wtop]], [0, 0, -1]);
      this.face('jamb', [[a, V1, lo], [a, F, lo], [a, F, wtop], [a, V1, wtop]], [1, 0, 0]); this.face('jamb', [[e, V1, lo], [e, F, lo], [e, F, wtop], [e, V1, wtop]], [-1, 0, 0]);
    }
    const mid = (V1 + F) / 2, n = 4, w = (BWIN[1] - BWIN[0]) / n;
    for (let i = 0; i < n; i++) this.ubox('pane', BWIN[0] + i * w + 0.03, BWIN[0] + (i + 1) * w - 0.03, mid - 0.004, mid + 0.004, H + 0.93, wtop, 'fk');
    for (let i = 1; i < n; i++) this.ubox('chrome', BWIN[0] + i * w - 0.03, BWIN[0] + i * w + 0.03, mid - 0.03, mid + 0.03, H + 0.93, wtop, 'fkse');
    // the north wall: the door from the lobby (its board over it on the lobby's side: foyer())
    this.wallRun('wall', [U1, V0], [U1, V1], H, CB, [-1, 0, 0], [[BIN[0] - V0, BIN[1] - V0, top]]);
    for (const [a, e] of [[V0, BIN[0]], [BIN[1], V1]]) this.ubox('dark', U1 - 0.02, U1, a, e, H, H + 0.11, 'ts');
    this.sill(U1, U1 + 0.2, BIN, H, top);                  // (through to the lobby's wall, 0.2 m north)
    wb.floor('w', U1 - 0.05, U1 + 0.25, ...BIN, H);
    // (its two glass leaves stand open into the room)
    for (const v of BIN) {
      const s = v === BIN[0] ? -1 : 1, a = Math.min(v + s * 0.01, v + s * 0.05), e = Math.max(v + s * 0.01, v + s * 0.05), q = v + s * 0.05;
      const B = (m, u0, u1, h0, h1) => this.ubox(m, u0, u1, a, e, h0, h1);
      B('chrome', U1 - 0.8, U1 - 0.74, H + 0.02, top - 0.02); B('chrome', U1 - 0.06, U1, H + 0.02, top - 0.02);
      B('chrome', U1 - 0.8, U1, H + 0.02, H + 0.2); B('chrome', U1 - 0.8, U1, top - 0.1, top - 0.02);
      this.ubox('pane', U1 - 0.74, U1 - 0.06, (a + e) / 2 - 0.004, (a + e) / 2 + 0.004, H + 0.2, top - 0.1, 'fk');
      this.ubox('steel', U1 - 0.72, U1 - 0.69, Math.min(q, q + s * 0.05), Math.max(q, q + s * 0.05), H + 0.85, H + 1.3);
      this.line(c, U1 - 0.8, v + s * 0.03, U1, v + s * 0.03, 0.08);
    }
    this.ubox('dark', U1 - 1.3, U1 - 0.1, BIN[0] + 0.1, BIN[1] - 0.1, H, H + 0.008, 't');
    // (the branch's name inside, over the door and its exit light)
    this.label('bankBranch', [[U1 - 0.012, BIN[1] - 0.2, top + 0.28], [U1 - 0.012, BIN[0] + 0.2, top + 0.28], [U1 - 0.012, BIN[0] + 0.2, top + 0.55], [U1 - 0.012, BIN[1] - 0.2, top + 0.55]], [-1, 0, 0]);
    // the walker's walls
    this.line(c, U0, V0, U1, V0); this.line(c, U0, V0, U0, V1); this.line(c, U1, V0, U1, BIN[0]); this.line(c, U1, BIN[1], U1, V1);
    this.line(c, U0, V1 + 0.1, U1 + 0.2, V1 + 0.1);

    // the counter: an ivory front with a navy line, a ledge at 1.05 m, the tellers' desk behind at 0.74 m; its return to
    // the west wall shuts the staff's side
    const [c0, c1, d0, d1] = TELLER, R0 = 27.0;
    this.ubox('ivory', c0, c1, d1 - 0.06, d1, H, H + 1.02, 'fk'); this.ubox('navy', c0, c1, d1, d1 + 0.004, H + 0.78, H + 0.86, 'f');
    this.ubox('paleTop', c0, c1 + 0.03, d1 - 0.26, d1 + 0.04, H + 1.02, H + 1.05, 'tbfke');
    this.ubox('paleTop', c0, R0, d0 - 0.35, d1 - 0.06, H + 0.71, H + 0.74, 'tbk');
    this.ubox('ivory', R0, c1, V0, d1 - 0.06, H, H + 1.02, 'se'); this.ubox('navy', c1, c1 + 0.004, V0, d1, H + 0.78, H + 0.86, 'e');
    this.ubox('paleTop', R0 - 0.03, c1 + 0.03, V0, d1 - 0.26, H + 1.02, H + 1.05, 'tbse');
    this.ubox('dark', c0, c1, d1, d1 + 0.012, H, H + 0.1, 'f'); this.ubox('dark', c1, c1 + 0.012, V0, d1, H, H + 0.1, 'e');
    this.box(c, c0, c1, d0, d1 + 0.04); this.box(c, R0, c1 + 0.03, V0, d1);
    this.shade(c0, c1, d0, d1, H); this.shade(R0, c1, V0, d1, H);
    for (const [i, u] of TELLERS.entries()) {
      this.ubox('navy', u - 0.42, u - 0.4, d1 - 0.2, d1 - 0.02, H + 1.05, H + 1.4, 'tfkse');       // a low screen's post each side
      this.ubox('navy', u + 0.4, u + 0.42, d1 - 0.2, d1 - 0.02, H + 1.05, H + 1.4, 'tfkse');
      this.ubox('pane', u - 0.4, u + 0.4, d1 - 0.112, d1 - 0.104, H + 1.12, H + 1.4, 'fk');
      this.ubox('white', u - 0.16, u + 0.16, d1 - 0.07, d1 + 0.02, H + 1.05, H + 1.062);               // a tray for the slips and the change
      this.terminal(u + 0.62, d0 + 0.22, H + 0.74);
      this.officeChair(u, d0 - 0.68, H, -1);
      if (i < 3) this.ubox('pages', u - 0.3, u - 0.08, d0 - 0.2, d0 + 0.1, H + 0.74, H + 0.75 + i * 0.012, 'tfkse');
    }
    // behind them: three desks with their screens, steel cabinets along the west wall
    this.BDESKS = [19.6, 22.4, 25.2];
    for (const u of this.BDESKS) {
      this.ubox('paleTop', u - 0.7, u + 0.7, 6.55, 7.25, H + 0.71, H + 0.74, 'tbfkse'); this.ubox('grey', u - 0.68, u + 0.68, 7.2, 7.23, H + 0.1, H + 0.71, 'fk');
      for (const q of [u - 0.68, u + 0.64]) this.ubox('grey', q, q + 0.04, 6.57, 7.23, H, H + 0.71, 'se');
      this.ubox('grey', u + 0.25, u + 0.64, 6.57, 7.2, H + 0.12, H + 0.71, 'sk');
      this.terminal(u - 0.3, 6.98, H + 0.74);
      this.officeChair(u, 6.12, H, -1);
      this.shade(u - 0.7, u + 0.7, 6.55, 7.25, H);
    }
    for (let k = 0; k < 9; k++) {
      const a = 17.3 + k * 1.02;
      this.ubox('grey', a, a + 0.98, V0 + 0.02, V0 + 0.44, H, H + 1.8, 'tfse');
      this.ubox('dark', a + 0.485, a + 0.495, V0 + 0.44, V0 + 0.443, H + 0.06, H + 1.76, 'f');
      for (const q of [0.4, 0.56]) this.ubox('steel', a + q, a + q + 0.02, V0 + 0.44, V0 + 0.455, H + 0.95, H + 1.05);
    }
    // the cash machines by the west wall south of the counter's return, a lit head over them
    const [a0, a1, m0, m1] = ATM, mw = (a1 - a0) / 3;
    for (let k = 0; k < 3; k++) {
      const a = a0 + k * mw + 0.02, e = a0 + (k + 1) * mw - 0.02;
      this.ubox('ivory', a, e, m0 + 0.02, m1, H, H + 1.6, 'tse');
      this.label('atm', [[a, m1, H], [e, m1, H], [e, m1, H + 1.6], [a, m1, H + 1.6]], [0, 1, 0]);
      this.ubox('steel', a + 0.1, e - 0.1, m1, m1 + 0.09, H + 0.74, H + 0.76);
    }
    this.label('bankHead', [[a0, V0 + 0.03, H + 1.92], [a1, V0 + 0.03, H + 1.92], [a1, V0 + 0.03, H + 2.2], [a0, V0 + 0.03, H + 2.2]], [0, 1, 0]);
    this.ubox('white', a0 - 0.02, a1 + 0.02, V0, V0 + 0.03, H + 1.9, H + 2.22, 'tbse');
    this.box(c, a0, a1, m0, m1 + 0.04); this.shade(a0, a1, m0, m1, H);
    // those waiting: vinyl benches along the east wall and a row before them, facing the counter
    for (const [a, e, vb] of SOFAS) {
      this.ubox('sofa', a, e, vb - 0.72, vb - 0.14, H + 0.16, H + 0.42, 'tfkse'); this.ubox('sofa', a, e, vb - 0.16, vb, H + 0.16, H + 0.82, 'tfkse');
      for (const q of [a + 0.08, e - 0.12]) this.ubox('chrome', q, q + 0.04, vb - 0.66, vb - 0.04, H, H + 0.16, 'fkse');
      this.box(c, a, e, vb - 0.72, vb); this.shade(a, e, vb - 0.72, vb, H);
    }
    // the desk to write slips at: a sloping top each side of a ridge of pigeonholes, pens on it
    const [s0, s1, t0, t1] = SLIPS, tm = (t0 + t1) / 2;
    for (const q of [s0 + 0.04, s1 - 0.1]) this.ubox('grey', q, q + 0.06, t0 + 0.06, t1 - 0.06, H, H + 0.98, 'fkse');
    this.ubox('paleTop', s0, s1, t0, t1, H + 0.98, H + 1.02, 'tbfkse');
    this.ubox('brown', s0 + 0.05, s1 - 0.05, tm - 0.07, tm + 0.07, H + 1.02, H + 1.2, 'tse');
    for (const [v, nv] of [[tm - 0.071, -1], [tm + 0.071, 1]]) this.label('slips', [[s0 + 0.05, v, H + 1.02], [s1 - 0.05, v, H + 1.02], [s1 - 0.05, v, H + 1.2], [s0 + 0.05, v, H + 1.2]], [0, nv, 0]);
    for (const [u, v] of [[s0 + 0.4, t0 + 0.12], [s1 - 0.4, t1 - 0.12]]) { this.disc('navy', u, v, 0.035, H + 1.02, H + 1.1); this.ubox('jamb', u - 0.004, u + 0.004, v - 0.004, v + 0.004, H + 1.1, H + 1.2); }
    this.box(c, s0, s1, t0, t1); this.shade(s0, s1, t0, t1, H);
    // a clock and a board of notices on the north wall, plants
    this.label('clock', [[U0 + 0.02, 12.2, H + 1.95], [U0 + 0.02, 12.7, H + 1.95], [U0 + 0.02, 12.7, H + 2.45], [U0 + 0.02, 12.2, H + 2.45]], [1, 0, 0]);
    this.ubox('woodEdge', U0, U0 + 0.04, 13.4, 15.8, H + 1.0, H + 1.9, 'tbefk'); this.label('notices', [[U0 + 0.042, 13.46, H + 1.06], [U0 + 0.042, 15.74, H + 1.06], [U0 + 0.042, 15.74, H + 1.84], [U0 + 0.042, 13.46, H + 1.84]], [1, 0, 0]);
    this.plant(U0 + 0.45, 10.75, H, 1.3, c); this.plant(U1 - 0.45, V1 - 0.45, H, 1.2, c); this.plant(U1 - 0.45, 9.9, H, 1.3, c);
  }
  // a screen on a desk, its face towards -v (the one sitting behind the counter), a keyboard before it
  terminal(u, v, h) {
    this.ubox('till', u - 0.19, u + 0.19, v - 0.18, v + 0.2, h + 0.05, h + 0.36, 'tfkse'); this.ubox('till', u - 0.12, u + 0.12, v - 0.1, v + 0.12, h, h + 0.05, 'fkse');
    this.label('crt', [[u - 0.15, v - 0.182, h + 0.09], [u + 0.15, v - 0.182, h + 0.09], [u + 0.15, v - 0.182, h + 0.32], [u - 0.15, v - 0.182, h + 0.32]], [0, -1, 0]);
    this.ubox('till', u - 0.2, u + 0.2, v - 0.42, v - 0.27, h, h + 0.025, 'tfkse');
  }
  // an office chair at (u, v) on the floor h, its back on the side s (+1: +v)
  officeChair(u, v, h, s) {
    const B = (m, a, e, p, q, h0, h1, f) => this.ubox(m, u + a, u + e, Math.min(v + s * p, v + s * q), Math.max(v + s * p, v + s * q), h + h0, h + h1, f);
    B('seat', -0.22, 0.22, -0.22, 0.2, 0.4, 0.455, 'tbfkse'); B('seat', -0.2, 0.2, 0.2, 0.25, 0.56, 0.92, 'tbfkse');
    B('steel', -0.02, 0.02, 0.2, 0.23, 0.44, 0.58, 'fkse'); B('steel', -0.025, 0.025, -0.025, 0.025, 0.06, 0.4, 'fkse');
    B('steel', -0.26, 0.26, -0.025, 0.025, 0.03, 0.06, 'tfkse'); B('steel', -0.025, 0.025, -0.26, 0.26, 0.03, 0.06, 'tfkse');
  }
  // a bookcase along a wall or a stand's side: o its start on the wall's face, d along, n into the room; rows of spines
  rack(o, d, n, len, depth = 0.28, rows = 6, solid = true) {
    const q = { o, d, n }, P = 0.1, pitch = 0.335, H = B1 + P + rows * pitch + 0.02, bays = Math.max(1, Math.round(len / 1.0)), bw = len / bays, r = this.rr;
    this.rbox('white', q, 0, len, 0, depth, B1, B1 + P, 'f'); this.rbox('white', q, 0, len, 0, depth, H - 0.02, H, 'tbf');
    for (let k = 0; k <= bays; k++) this.rbox('white', q, Math.max(0, k * bw - 0.012), Math.min(len, k * bw + 0.012), 0, depth, B1 + P, H, 'fse');
    for (let k = 0; k < bays; k++) for (let j = 0; j < rows; j++) {
      const s0 = k * bw + 0.012, s1 = (k + 1) * bw - 0.012, h0 = B1 + P + j * pitch, h1 = h0 + pitch - 0.018, e = depth - 0.05;
      this.rbox('white', q, s0, s1, 0, depth, h0 - 0.018, h0, 'tf');
      const row = Math.floor(r() * 8), off = r(), w = (s1 - s0) / 2, at = (s, h) => [o[0] + s * d[0] + e * n[0], o[1] + s * d[1] + e * n[1], h];
      this.face('books', [at(s0, h0), at(s1, h0), at(s1, h1), at(s0, h1)], [n[0], n[1], 0], [off, 1 - (row + 1) / 8, off + w, 1 - (row + 1) / 8, off + w, 1 - row / 8, off, 1 - row / 8]);
    }
    if (solid) this.poly(this.down, [[0, -0.05], [len, -0.05], [len, depth + 0.02], [0, depth + 0.02]].map(([s, e]) => [o[0] + s * d[0] + e * n[0], o[1] + s * d[1] + e * n[1]]));
    this.cases.push({ o, d, n, len, depth });
  }
  // books lying in piles on a table's top
  // (texts: the tops are the course books of texts97.js, one after the other)
  piles(u0, u1, v0, v1, t, r, texts = false) {
    const nu = Math.floor((u1 - u0 - 0.06) / 0.25), nv = Math.floor((v1 - v0 - 0.06) / 0.31), nt = Math.min(TEXTS.length, X_COLS * X_ROWS);
    let n = 0;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      if (r() < 0.06) continue;
      const cu = u0 + 0.04 + (i + 0.5) * (u1 - u0 - 0.08) / nu, cv = v0 + 0.04 + (j + 0.5) * (v1 - v0 - 0.08) / nv, a = 0.08 + r() * 0.02, e = 0.11 + r() * 0.02, h = t + 0.03 + r() * 0.12;
      const k = Math.floor(r() * 16), x = (k % 4) / 4, y = 1 - Math.floor(k / 4) / 4;
      if (texts && nt) {
        const q = n++ % nt, tx = (q % X_COLS) / X_COLS, ty = 1 - Math.floor(q / X_COLS) / X_ROWS;
        this.face('texts', [[cu - a, cv - e, h], [cu + a, cv - e, h], [cu + a, cv + e, h], [cu - a, cv + e, h]], [0, 0, 1], [tx, ty - 1 / X_ROWS, tx + 1 / X_COLS, ty - 1 / X_ROWS, tx + 1 / X_COLS, ty, tx, ty]);
      } else this.face('covers', [[cu - a, cv - e, h], [cu + a, cv - e, h], [cu + a, cv + e, h], [cu - a, cv + e, h]], [0, 0, 1], [x, y - 0.25, x + 0.25, y - 0.25, x + 0.25, y, x, y]);
      const copies = Math.round((h - t) / 0.028);
      for (const [p, q] of [[[a, -e], [a, e]], [[a, e], [-a, e]], [[-a, -e], [a, -e]]]) {
        const P = ([du, dv], z) => [cu + du, cv + dv, z];
        this.b.quad('pages', P(p, t), P(q, t), P(q, h), P(p, h), 1, (h - t) / copies);
      }
      // Turn the jacket down over the spine on one side of each stack.
      for (let j = 0; j < copies; j++) {
        const z = t + (h - t) * j / copies, end = t + (h - t) * (j + 1) / copies;
        this.face('covers', [[cu - a - 0.001, cv - e, z], [cu - a - 0.001, cv + e, z],
          [cu - a - 0.001, cv + e, end], [cu - a - 0.001, cv - e, end]], [-1, 0, 0],
          [x, y - 0.25, x, y, x + 0.04, y, x + 0.04, y - 0.25]);
      }
    }
  }
  // the counter: U-shaped, open to the far side, the corner by the door rounded; a screen and the till on it
  counter() {
    const [u0, u1, v0, v1] = CTR, W = 0.55, H = B1 + 0.98, R = 0.7, N = 6;
    // the outer line from the open end along -v's side … : (u1, v0) → (u0, v0) → (u0, v1 - R) ~ (u0 + R, v1) → (u1, v1)
    const out = [[u1, v0], [u0, v0]], inn = [[u1, v0 + W], [u0 + W, v0 + W]];
    for (let i = 0; i <= N; i++) {
      const a = Math.PI + (i / N) * -Math.PI / 2, c = [u0 + R, v1 - R];
      out.push([c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R]); inn.push([c[0] + Math.cos(a) * (R - W), c[1] + Math.sin(a) * (R - W)]);
    }
    out.push([u1, v1]); inn.push([u1, v1 - W]);
    for (let i = 0; i + 1 < out.length; i++) {
      const a = out[i], e = out[i + 1], p = inn[i], q = inn[i + 1], d = [e[0] - a[0], e[1] - a[1]], l = Math.hypot(...d) || 1, n = [-d[1] / l, d[0] / l];
      const o = (a[0] + e[0]) / 2 * 1 - (p[0] + q[0]) / 2, w = (a[1] + e[1]) / 2 - (p[1] + q[1]) / 2, m = n[0] * o + n[1] * w > 0 ? n : [-n[0], -n[1]];
      this.face('pale', [[...a, B1], [...e, B1], [...e, H - 0.05], [...a, H - 0.05]], [...m, 0]);
      this.face('brown', [[...a, H - 0.05], [...e, H - 0.05], [...e, H], [...a, H]], [...m, 0]);
      this.face('brown', [[...p, B1], [...q, B1], [...q, H], [...p, H]], [-m[0], -m[1], 0]);
      this.face('paleTop', [[...a, H], [...e, H], [...q, H], [...p, H]], [0, 0, 1]);
      this.poly(this.down, [a, e, q, p]);
    }
    for (const [a, e] of [[v0, v0 + W], [v1 - W, v1]]) this.face('pale', [[u1, a, B1], [u1, e, B1], [u1, e, H], [u1, a, H]], [1, 0, 0]);
    this.line(this.down, u1 - 0.05, v0, u1 - 0.05, v1);                         // (the staff's side)
    this.shade(u0, u1, v0, v1, B1);
    // the till and a screen (슬기샘's books were on a computer from 1996-03), papers
    this.register(u0 + 1.58, v1 - 0.28, H);
    const u = u0 + 0.28, v = v0 + 1.06;
    this.ubox('till', u - 0.14, u + 0.14, v - 0.15, v + 0.15, H, H + 0.06);
    this.ubox('till', u - 0.21, u + 0.11, v - 0.15, v + 0.15, H + 0.09, H + 0.37);
    this.ubox('till', u + 0.06, u + 0.19, v - 0.2, v + 0.2, H + 0.06, H + 0.41);
    this.ubox('seat', u + 0.19, u + 0.195, v - 0.16, v + 0.16, H + 0.12, H + 0.37, 'e');
    for (let j = 0; j < 6; j++) this.ubox('dark', u - 0.212, u - 0.21, v - 0.1, v + 0.1, H + 0.23 + j * 0.016, H + 0.236 + j * 0.016, 's');
    // Receipt rolls, a pen cup, books put down by the till and on the corner.
    for (const a of [0.47, 0.57]) this.disc('white', u0 + a, v1 - 0.26, 0.044, H, H + 0.085, false, 10, 1);
    this.disc('brown', u, v + 0.52, 0.052, H, H + 0.12);
    for (let i = 0; i < 5; i++) {
      const x = u + (i - 2) * 0.014, y = v + 0.54 - i % 3 * 0.02;
      this.ubox(i % 2 ? 'stallRed' : 'jamb', x, x + 0.009, y, y + 0.009, H + 0.12, H + 0.19 + i % 3 * 0.014);
    }
    this.piles(u0 + 0.09, u0 + 0.47, v1 - 1.28, v1 - 0.48, H, rnd(12));
    this.piles(u0 + 2.12, u0 + 3.12, v1 - 0.48, v1 - 0.06, H, rnd(38));
    this.piles(u0 + 0.08, u0 + 0.78, v0 + 0.07, v0 + 0.48, H, rnd(5));
  }
  // Cash drawer, keys facing the cashier and a raised customer display.
  register(u, v, h, sign = 1) {
    const run = { o: [0, v], d: [1, 0], n: [0, sign] };
    const box = (m, ...bounds) => this.rbox(m, run, ...bounds);
    box('till', u - 0.21, u + 0.21, -0.19, 0.19, h, h + 0.1);
    box('jamb', u - 0.19, u + 0.19, -0.195, -0.19, h + 0.02, h + 0.08);
    box('till', u - 0.19, u + 0.19, -0.16, 0.15, h + 0.1, h + 0.17);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
      const a = u - 0.17 + i * 0.043, b = -0.14 + j * 0.04;
      box(i === 7 ? 'stallRed' : j === 3 ? 'grey' : 'white', a, a + 0.034, b, b + 0.032, h + 0.17, h + 0.18);
    }
    box('dark', u - 0.025, u + 0.025, 0.08, 0.13, h + 0.17, h + 0.32);
    box('till', u - 0.15, u + 0.15, 0.07, 0.145, h + 0.31, h + 0.43);
    box('green', u - 0.13, u + 0.13, 0.145, 0.15, h + 0.33, h + 0.41, 'f');
  }

  // ---------------------------------------------------------------- people
  // a figure sitting on a chair: the hips on its seat, then bent a little over the tray, the right hand with the spoon
  // between the bowl and the mouth (k: 0 at the bowl, 1 at the mouth)
  seatAt(a, q) {
    const [x, y] = this.cxy(q.u, q.v);
    a.holder.position.set(x, this.f.z, -y);
    a.holder.rotation.y = this.yawFor(0, -q.s) + Math.PI;
    this.seatDown(a, this.f.z, 0.455);
  }
  eatPose(p, k) {
    const a = p.a, bones = p.bones ??= SPINE.map((n) => a.root.getObjectByName(n)).filter(Boolean);
    // (a bone left as this bent it is put back first: the mixer writes only what changes; library.js posture)
    p.st ??= new Map();
    for (const b of bones) { const st = p.st.get(b); if (st && b.quaternion.equals(st.out)) b.quaternion.copy(st.base); }
    for (const b of bones) { const st = p.st.get(b) ?? { base: new THREE.Quaternion(), out: new THREE.Quaternion() }; st.base.copy(b.quaternion); p.st.set(b, st); }
    a.holder.updateMatrixWorld(true);
    const ry = a.holder.rotation.y, fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), left = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
    for (const n of ['Abdomen', 'Torso', 'Chest']) bend(a.root.getObjectByName(n), left, p.lean / 3);
    bend(a.root.getObjectByName('Neck'), left, p.head * (1 - k * 0.5) * 0.4); bend(a.root.getObjectByName('Head'), left, p.head * (1 - k * 0.5) * 0.6);
    a.holder.updateMatrixWorld(true);
    const mouth = a.root.getObjectByName('Head').getWorldPosition(new THREE.Vector3()).addScaledVector(fwd, 0.25).addScaledVector(left, -0.1);
    const base = a.holder.position.clone().setY(this.f.z + TOP + 0.05);
    const bowl = base.clone().addScaledVector(fwd, 0.42).addScaledVector(left, -0.14).add(_v.set(0, 0.06, 0)), rest = base.clone().addScaledVector(fwd, 0.36).addScaledVector(left, 0.2);
    const R = bowl.lerp(mouth.add(_v.set(0, -0.1, 0)), k), down = new THREE.Vector3(0, -1, 0);
    (p.arms ??= new ArmPose(a)).apply([rest, R], [left.clone().addScaledVector(down, 0.5).normalize(), left.clone().negate().addScaledVector(down, 0.6).normalize()], 1);
    for (const b of bones) p.st.get(b).out.copy(b.quaternion);
  }
  async populate() {
    const { cast, mobile: mob } = this.o, part = this.part;
    if (!cast) { this.free = [...this.seats, ...this.seats2, ...this.seats3]; return; }
    const r = rnd(1997), next = () => new Promise((res) => requestAnimationFrame(res));
    // 맛나샘: a few who move (those nearest the serving counter's end), the others frozen; 하얀샘 and 고를샘: all of them frozen
    const seats = [...this.seats3].sort((p, q) => p.key - q.key), near = seats.filter((q) => q.u < 71 && q.v > 2 && q.v < 16).slice(0, mob ? 4 : 9), rest = seats.filter((q) => !near.includes(q));
    const seats1 = [...this.seats].sort((p, q) => p.key - q.key), baked1 = seats1.slice(0, mob ? 10 : 34);
    const seats2 = [...this.seats2].sort((p, q) => p.key - q.key), baked2 = seats2.slice(0, mob ? 20 : 70);
    const baked3 = rest.slice(0, mob ? 18 : this.part === 'main' ? 44 : 60), baked = [...baked3, ...baked1, ...baked2];
    this.free = [...rest.slice(baked3.length), ...seats1.slice(baked1.length), ...seats2.slice(baked2.length)];
    let k = 0;
    const look = (id, n) => cast.make(id, null, crowdLook(id, n));
    // a spot and a way to face of a room drawn in its own frame, in the hall's
    const spot = (F, u, v) => (F ? fromSub(F, u, v) : [u, v]), way = (F, du, dv) => (F ? [du * F.c - dv * F.s, du * F.s + dv * F.c] : [du, dv]);
    for (const q of near) {
      const id = STUDENTS[(k * 7 + 3) % STUDENTS.length], a = look(id, 3300 + k), p = { a, sit: q, lean: 0.1 + r() * 0.1, head: 0.16 + r() * 0.14, t: r() * 6, w: 4 + r() * 3 };
      play(a, 'sit', { fade: 0 }); a.mixer.update(r() * 2);
      this.seatAt(a, q); this.eatPose(p, 0);
      this.scene.add(a.holder); this.people.push(p); k++;
      await next();
    }
    // those standing: [u, v, the way they face (du, dv), who], F: the frame they are given in
    const serve = [[SERVE[0] + 1.2, SERVE[2] - 0.75, 0.15, 1], [SERVE[0] + 2.1, SERVE[2] - 0.8, -1, 0.2], [SERVE[0] + 5.2, 23.1, 0, -1]];       // before 맛나샘's serving counter, behind it
    const pick = (list, keep) => (mob ? list.filter((q, i) => keep.includes(i)) : list);
    const stand = {
      // 하얀샘's stall, 보람샘, the hall
      main: [[null, pick([...serve, [52.0, 12.4, -1, 0], [16.6, 7.4, -1, 0.2], [19.5, 9.75, 0, -1], [22.1, 19.0, -1, 0.2], [22.2, 13.4, -1, 0], [30.0, 8.3, 0.4, 1], [30.5, 9.2, -0.2, -1]], [0, 2, 3, 6, 8])]],
      matna: [[null, pick(serve, [0, 2])]],
      // 고를샘: at the till, behind the line, along it
      gorul: [[null, pick([[GLINE[0] + 0.36, GLINE[3] + 0.55, 0, -1], [DISH(1), GLINE[2] - 0.72, 0.1, 1], [DISH(4) + 0.1, GLINE[3] + 0.6, 0, -1], [DISH(6), GLINE[2] - 0.75, -0.2, 1], [DISH(10) + 0.1, GLINE[2] - 0.72, 0, 1]], [0, 1])]],
      // 슬기샘; the bank: at the counter, a cash machine and the slips' desk
      shops: [[SHOPF, pick([[39.6, 16.4, -0.4, 1], [48.2, 12.4, 1, 0.1], [38.4, 8.0, 0, 1], [46, 23.6, 0, 1], [49.6, 18.9, 0.3, 1], [40.6, 5.0, 0.1, -1], [38.6, 18.5, 0, -1, 'p11'], [42.3, 13.6, -0.6, -1], [48.4, 9.2, 0.2, 1], [45, 12.2, 0, -1], [52.3, 9.6, -1, 0], [36.3, 5.0, -0.2, -1]], [0, 6])],
        [BANKF, pick([[TELLERS[1] + 0.05, TELLER[3] + 0.62, 0, -1], [TELLERS[3] - 0.1, TELLER[3] + 0.6, 0.1, -1], [ATM[0] + 0.37, ATM[3] + 0.62, 0, -1], [SLIPS[0] + 0.5, SLIPS[3] + 0.5, 0.1, -1]], [0])]],
    }[part];
    const kept = this.b, h = this.FH;
    this.b = this.newBuilder();
    for (const [F, list] of stand) for (const [lu, lv, du, dv, who] of list) {
      const [u, v] = spot(F, lu, lv), d = way(F, du, dv);
      this.shade(u - 0.14, u + 0.14, v - 0.14, v + 0.14, h, 0.24);
      const id = who ?? STUDENTS[(k * 5 + 2) % STUDENTS.length], a = look(id, 3400 + k), [x, y] = this.cxy(u, v);
      play(a, 'idle', { fade: 0 }); a.mixer.update(r() * 3);
      a.holder.position.set(x, this.f.z + h, -y); a.holder.rotation.y = this.yawFor(...d) + Math.PI;
      this.col.addCircle(x, y, 0.28);
      this.scene.add(a.holder); this.people.push({ a }); k++;
      await next();
    }
    for (const [n, q0] of ROUNDS.filter((q) => q.part === part).entries()) {
      if (mob && n) break;
      const F = q0.F === 'shop' ? SHOPF : null, q = { ...q0, pts: q0.pts.map((p) => spot(F, ...p)), face: q0.face.map((d) => way(F, ...d)) };
      const id = STUDENTS[(k * 5 + 4) % STUDENTS.length], a = look(id, 3600 + k), blob = this.blob.clone();
      a.stand = 'idle';
      play(a, 'idle', { fade: 0 });
      blob.name = 'studenthall_blob'; blob.visible = true;
      this.scene.add(a.holder, blob);
      this.walkers.push({ a, q, blob, i: 0, dir: 1, at: [...q.pts[0]], d: [...q.face[0]], v: 0, pause: 1 + r() * q.wait[0], m: { x: 0, y: 0, r: 0.3 } });
      k++;
      await next();
    }
    // the bank: the tellers and those waiting sit, frozen
    const sat = part !== 'shops' ? [] : [...[0, 1, 3].map((i) => [TELLERS[i], TELLER[2] - 0.68, 1, i === 3 ? 'p08' : 'p14']), [this.BDESKS[1], 6.12, 1, 'p08'], [SOFAS[0][0] + 0.5, SOFAS[0][2] - 0.43, -1], [SOFAS[4][0] + 1.2, SOFAS[4][2] - 0.43, -1], [SOFAS[2][0] + 1.3, SOFAS[2][2] - 0.43, -1]];
    for (const [n, [lu, lv, dv, who]] of (mob ? sat.slice(0, 3) : sat).entries()) {
      const id = who ?? STUDENTS[(k * 5 + 3) % STUDENTS.length], a = look(id, 3800 + k + n), [x, y] = this.cxy(...spot(BANKF, lu, lv));
      play(a, 'sit', { fade: 0 }); a.mixer.update(r() * 2);
      a.holder.position.set(x, this.f.z + B1, -y); a.holder.rotation.y = this.yawFor(...way(BANKF, 0, dv)) + Math.PI;
      this.seatDown(a, this.f.z + B1, who ? 0.455 : 0.42); a.mixer.update(0);
      a.holder.updateMatrixWorld(true);
      const g = bake(a, 1);
      if (g) {
        const mesh = new THREE.Mesh(g.geo, this.lightMap.shaded ? this.lightMap.person(g.material) : g.material);
        mesh.name = 'studenthall_sitters'; mesh.matrixAutoUpdate = false;
        this.scene.add(mesh); this.sitters.push(mesh);
      }
      k++;
      await next();
    }
    const patches = this.meshes(this.M, 'studenthall_people_');
    if (this.lightMap.shaded) for (const m of patches) m.visible = false;
    this.b = kept;
    if (baked.length) await this.fill(baked, r, mob ? 4 : 9);
    this.trays([...near, ...baked]);
    this.lightMap.bake();                     // (with those sitting and standing)
  }
  // those walking: on along the way, turning as they go; standing at its ends; waiting while the walker is in the way
  stroll(dt, player, pu, pv, ph) {
    this.movers.length = 0;
    for (const w of this.walkers) {
      const { a, q, at, d } = w, ends = [0, q.pts.length - 1];
      let want = d;
      if (w.pause > 0) {
        w.pause -= dt; w.v = 0;
        want = q.face[w.i ? 1 : 0];
        if (w.pause <= 0) w.dir = w.i ? -1 : 1;
      } else {
        const t = q.pts[w.i + w.dir], du = t[0] - at[0], dv = t[1] - at[1], l = Math.hypot(du, dv) || 1e-6;
        want = [du / l, dv / l];
        const tu = pu - at[0], tv = pv - at[1], inWay = Math.abs(ph - q.h) < 1 && Math.hypot(tu, tv) < 0.85 && tu * d[0] + tv * d[1] > 0;
        const turned = d[0] * want[0] + d[1] * want[1];
        w.v += ((inWay || turned < 0.3 ? 0 : STROLL) - w.v) * Math.min(1, dt * 5);
        const step = Math.min(l, w.v * dt);
        at[0] += want[0] * step; at[1] += want[1] * step;
        if (l - step < 0.04) {
          w.i += w.dir;
          if (ends.includes(w.i)) w.pause = q.wait[w.i ? 1 : 0] * (0.7 + Math.random() * 0.6);
        }
      }
      // (turned at 3.5 rad/s; from straight behind, round by the left)
      const cr = d[0] * want[1] - d[1] * want[0], dot = d[0] * want[0] + d[1] * want[1], ang = Math.atan2(dot < -0.999 ? 1 : cr, dot), turn = Math.sign(ang) * Math.min(Math.abs(ang), dt * 3.5);
      const c = Math.cos(turn), sn = Math.sin(turn);
      [d[0], d[1]] = [d[0] * c - d[1] * sn, d[0] * sn + d[1] * c];
      const [x, y] = this.cxy(at[0], at[1]);
      a.holder.position.set(x, this.f.z + q.h, -y);
      a.holder.rotation.y = this.yawFor(d[0], d[1]) + Math.PI;
      locomotion(a, w.v);
      a.mixer.update(dt);
      w.blob.position.set(x, this.f.z + q.h + 0.012, -y);
      if (Math.abs(ph - q.h) < 1) { w.m.x = x; w.m.y = y; this.movers.push(w.m); }
    }
    player.movers = this.movers;
  }
  // the others at the tables: a few of them sat down and frozen, copied to the seats (library.js fillSeats)
  async fill(seats, r, n) {
    const looks = [], home = seats[0];
    for (let k = 0; k < n; k++) {
      const id = STUDENTS[(k * 5 + 1) % STUDENTS.length], a = this.o.cast.make(id, null, crowdLook(id, 3500 + k));
      play(a, 'sit', { fade: 0 }); a.mixer.update(r() * 2);
      this.seatAt(a, home); a.mixer.update(0);
      this.eatPose({ a, lean: 0.08 + r() * 0.12, head: 0.14 + r() * 0.16 }, [0, 0.2, 0.6, 0, 1, 0.15][k % 6]);
      a.holder.updateMatrixWorld(true);
      const g = bake(a, this.o.mobile ? 1 / 3 : 1);
      if (g) looks.push({ ...g, at: a.holder.matrixWorld.clone(), seats: [] });
      if (k % 3 === 2) await new Promise((res) => requestAnimationFrame(res));
    }
    if (!looks.length) return;
    seats.forEach((q, k) => looks[k % looks.length].seats.push(q));
    const inv = new THREE.Matrix4(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    for (const lk of looks) {
      inv.copy(lk.at).invert();
      const geos = lk.seats.map((q) => {
        const [x, y] = this.cxy(q.u, q.v);
        return lk.geo.clone().applyMatrix4(M.compose(new THREE.Vector3(x, lk.at.elements[13], -y), Q.setFromAxisAngle(_y, this.yawFor(0, -q.s) + Math.PI), one).multiply(inv));
      });
      const g = geos.length ? mergeGeometries(geos) : null;
      geos.forEach((q) => q.dispose()); lk.geo.dispose();
      if (!g) continue;
      const mesh = new THREE.Mesh(g, this.lightMap.shaded ? this.lightMap.person(lk.material) : lk.material);
      mesh.name = 'studenthall_sitters'; mesh.matrixAutoUpdate = false;
      this.scene.add(mesh); this.sitters.push(mesh);
    }
  }
  // the trays before them
  trays(seats) {
    const kept = this.b;
    this.b = this.newBuilder();
    const r = rnd(8);
    for (const q of seats) {
      const v = q.v - q.s * 0.45, h = TOP, d = -q.s, C = (m, u, w, a, e, h0, h1, f = 'tfkse') => this.ubox(m, q.u + u - a, q.u + u + a, v + w * d - e, v + w * d + e, h0, h1, f);
      if (q.caf) {                              // 하얀샘: a paper cup or a can, now and then a small dish (what was on them is not known)
        const k = r(), su = -q.s;
        this.disc(k < 0.8 ? 'white' : 'red', q.u + su * 0.1, v + 0.02 * d, k < 0.8 ? 0.034 : 0.03, h, h + (k < 0.8 ? 0.085 : 0.115), false, 8, k < 0.8 ? 0.78 : 1);
        if (r() < 0.45) { this.disc('white', q.u - su * 0.08, v - 0.03 * d, 0.075, h, h + 0.014, false, 10, 0.8); this.disc(r() < 0.5 ? 'main1' : 'main2', q.u - su * 0.08, v - 0.03 * d, 0.05, h + 0.014, h + 0.03, false, 8, 0.9); }
        continue;
      }
      C('steel', 0, 0, 0.2, 0.14, h + 0.002, h + 0.02);
      for (const x of [0.176, 0.186]) C('chrome', d * x, 0, 0.003, 0.112, h + 0.02, h + 0.025);
      C('chrome', 0, 0, 0.003, 0.095, h + 0.02, h + 0.026);
      const su = -q.s;                          // (the sitter's right hand is towards u = -s · …: the bowl on that side)
      this.disc('white', q.u + su * 0.09, v + 0.02 * d, 0.078, h + 0.02, h + 0.085); this.disc(r() < 0.75 ? 'soup' : 'white', q.u + su * 0.09, v + 0.02 * d, 0.07, 0, h + 0.087 - r() * 0.001, true);
      this.disc('white', q.u - su * 0.09, v - 0.03 * d, 0.055, h + 0.02, h + 0.06); this.disc('rice', q.u - su * 0.09, v - 0.03 * d, 0.048, 0, h + 0.065, true);
      this.disc('kimchi', q.u - su * 0.1, v + 0.08 * d, 0.035, 0, h + 0.026, true);
      if (q.gor) this.disc('main' + (1 + Math.floor(r() * 3)), q.u, v - 0.088 * d, 0.04, h + 0.02, h + 0.045, false, 8, 0.85);       // (고를샘: a main dish)
    }
    this.meshes(this.M, 'studenthall_trays_');
    this.b = kept;
  }
  // an upright round thing (its side from h0 to h1 and top), or its top alone
  disc(m, u, v, R, h0, h1, flat = false, N = 10, foot = 0.7) {
    const P = (i, h, k = 1) => [u + Math.cos(2 * Math.PI * i / N) * R * k, v + Math.sin(2 * Math.PI * i / N) * R * k, h];
    for (let i = 0; i < N; i++) {
      this.face(m, [[u, v, h1], P(i, h1), P(i + 1, h1), [u, v, h1]], [0, 0, 1]);
      const a = 2 * Math.PI * (i + 0.5) / N;
      if (!flat) this.face(m, [P(i, h0, foot), P(i + 1, h0, foot), P(i + 1, h1), P(i, h1)], [Math.cos(a), Math.sin(a), -0.1]);
    }
  }

  // ---------------------------------------------------------------- a tray of one's own
  // pick: 고를샘's (one of the three mains, two of the four sides, one of the two soups). 맛나샘 1층's (the main part's):
  // 불고기비빔밥 in the broad bowl, a clear soup in the small one
  takeTray(pick = false) {
    const bibim = !pick && this.part === 'main';
    const g = new THREE.Group(), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, this.M[m]); o.position.set(x, y, z); g.add(o); return o; };
    // (the group: x to the carrier's left, z ahead, y up)
    add(new THREE.BoxGeometry(0.4, 0.016, 0.29), 'steel', 0, 0.008, 0);
    for (const [x, z, w, d] of [[0, 0.139, 0.4, 0.012], [0, -0.139, 0.4, 0.012], [0.194, 0, 0.012, 0.29], [-0.194, 0, 0.012, 0.29], [0, 0.035, 0.376, 0.008], [0.035, 0.09, 0.008, 0.1]]) add(new THREE.BoxGeometry(w, 0.012, d), 'steel', x, 0.02, z);
    add(new THREE.CylinderGeometry(0.08, 0.055, 0.065, 20, 1, true), 'white', -0.09, 0.048, -0.05).material = this.M.bowl;
    add(new THREE.CylinderGeometry(0.055, 0.055, 0.004, 20), 'white', -0.09, 0.018, -0.05);
    const soup = add(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), bibim ? 'bibim' : pick && Math.random() < 0.5 ? 'soup2' : 'soup', -0.09, 0.07, -0.05);
    add(new THREE.CylinderGeometry(0.058, 0.04, 0.045, 18, 1, true), 'white', 0.09, 0.038, -0.05).material = this.M.bowl;
    const rice = add(new THREE.SphereGeometry(0.053, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 'rice', 0.09, 0.045, -0.05);
    if (bibim) { rice.geometry.scale(0.92, 0.12, 0.92); rice.material = this.M.soup; rice.position.y = 0.052; }
    const kimchi = add(new THREE.SphereGeometry(0.04, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 'kimchi', 0.12, 0.015, 0.088), radish = add(new THREE.SphereGeometry(0.038, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), 'radish', -0.03, 0.015, 0.088);
    for (const s of [0, 1]) add(new THREE.BoxGeometry(0.005, 0.004, 0.21), 'steel', -0.175 - s * 0.009 + 0.01, 0.03, -0.02);
    const more = [];
    let main = 0;
    if (pick) {
      const n = Math.floor(Math.random() * 4), k = (n + 1 + Math.floor(Math.random() * 3)) % 4;
      radish.material = this.M['side' + (n + 1)];
      main = Math.floor(Math.random() * 3);
      more.push(add(new THREE.SphereGeometry(0.052, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 'main' + (1 + main), 0.045, 0.015, 0.085));
      more.push(add(new THREE.SphereGeometry(0.032, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 'side' + (k + 1), -0.115, 0.015, 0.09));
      kimchi.position.x = 0.145; radish.position.x = -0.04;
    }
    this.tray = { g, f: 1, soup, rice, kimchi, radish, more, pick, main };
    this.level();
    this.scene.add(g);
    this.clink(0.5);
  }
  // what is left on it
  level() {
    const { f, soup, rice, kimchi, radish } = this.tray, y = 0.024 + 0.05 * f, R = 0.055 + (y - 0.016) / 0.065 * 0.023;
    soup.position.y = y; soup.scale.setScalar(R); soup.visible = f > 0.02;
    rice.scale.set(0.5 + 0.5 * f, Math.max(0.01, 0.8 * f), 0.5 + 0.5 * f); rice.visible = f > 0.05;
    kimchi.scale.set(0.4 + 0.6 * f, Math.max(0.01, 0.5 * f), 0.4 + 0.6 * f); radish.scale.copy(kimchi.scale); kimchi.visible = radish.visible = f > 0.12;
    for (const m of this.tray.more) { m.scale.set(0.4 + 0.6 * f, Math.max(0.01, 0.6 * f), 0.4 + 0.6 * f); m.visible = f > 0.08; }
  }
  dropTray() {
    if (!this.tray) return;
    this.tray.g.removeFromParent();
    this.tray.g.traverse((o) => o.geometry?.dispose());
    this.tray = null;
    this.arms?.release();
  }
  carry(player) {
    const a = player.actor, h = player.heading, g = this.tray.g, fwd = _f.set(Math.sin(h), 0, Math.cos(h)), left = _l.set(Math.cos(h), 0, -Math.sin(h));
    g.position.copy(player.pos).addScaledVector(fwd, 0.36).setY(player.pos.y + 1.0);
    g.rotation.y = h;
    if (this.arms?.actor !== a) this.arms = new ArmPose(a);
    const hand = (s) => g.position.clone().addScaledVector(left, s * 0.205).addScaledVector(fwd, -0.07).add(_v.set(0, -0.005, 0)), pole = (s) => left.clone().multiplyScalar(s * 0.6).add(_v.set(0, -0.8, 0)).normalize();
    this.arms.apply([hand(1), hand(-1)], [pole(1), pole(-1)], 1);
  }

  // ---------------------------------------------------------------- sitting down (library.js sitDown): the view at a sitter's eyes
  freeNear(u, v) {
    let best = null, bd = 0.95;
    for (const q of this.free) { const d = Math.hypot(u - q.u, v - q.v); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  sitDown(player, q) {
    this.sitting = { q };
    const [x, y] = this.cxy(q.u, q.v);
    player.scripted = true; player.hideBody = true; player.speed = 0;
    player.pos.set(x, this.f.z, -y);
    player.heading = this.yawFor(0, -q.s);
    player.cam.orbit = 0;
    player.keys?.clear();
    this.sitKeys = false;
    if (this.tray) {
      const [tx, ty] = this.cxy(q.u, q.v - q.s * 0.45);
      this.arms?.release();
      this.tray.g.position.set(tx, this.f.z + TOP, -ty);
      this.tray.g.rotation.y = this.yawFor(0, -q.s) + Math.PI;
      this.clink(0.5);
    }
  }
  standUp(player) {
    const q = this.sitting.q;
    this.sitting = null;
    player.scripted = false; player.hideBody = false;
    const [x, y] = this.cxy(q.u, q.v + q.s * 0.62);
    player.teleport(x, y, player.heading + player.cam.orbit);
    player.pos.y = this.f.z;
    player.cam.orbit = 0; player.cam.ready = false;
  }
  sitView(player) {
    const cam = this.o.camera, q = this.sitting.q, k = this.tray ? 0.12 : 0, [x, y] = this.cxy(q.u, q.v - q.s * k), eye = this.f.z + 1.17;
    const a = player.heading + player.cam.orbit + Math.PI, pitch = (this.tray ? -0.72 : -0.3) - Math.max(-0.6, Math.min(0.9, player.cam.lift ?? 0)) * 0.5;
    cam.position.set(x, eye, -y);
    cam.lookAt(x + Math.sin(a) * Math.cos(pitch), eye + Math.sin(pitch), -y + Math.cos(a) * Math.cos(pitch));
    player.cam.set?.copy(cam.position);
  }

  // ---------------------------------------------------------------- sounds: dishes now and then, the drinks machine (audio.js _tone · _burst)
  out97() {
    const s = this.o.audio, ctx = s?.ctx;
    if (!ctx || ctx.state !== 'running' || !s.master) return null;
    const g = ctx.createGain();
    g.gain.value = 1 / this.hush; g.connect(s.master);
    setTimeout(() => { try { g.disconnect(); } catch { /* */ } }, 2500);
    return g;
  }
  clink(k = 0.2) {
    const o = this.out97(), s = this.o.audio;
    if (!o) return;
    const at = s.ctx.currentTime, n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) { const f = 2300 + Math.random() * 2400, t = at + i * (0.05 + Math.random() * 0.1); s._tone(o, { at: t, f, f1: f * 0.98, gain: 0.05 * k, attack: 0.001, decay: 0.12 }); s._burst(o, { at: t, f: f * 1.4, q: 1.2, gain: 0.05 * k, attack: 0.001, decay: 0.02 }); }
  }
  brew() {
    const o = this.out97(), s = this.o.audio;
    if (!o) return;
    const at = s.ctx.currentTime;
    s._tone(o, { at, f: 300, f1: 220, gain: 0.12, attack: 0.002, decay: 0.07 }); s._burst(o, { at: at + 0.35, f: 900, q: 0.8, gain: 0.06, attack: 0.002, decay: 0.05 });
    for (let i = 0; i < 12; i++) s._burst(o, { at: at + 0.6 + i * 0.1, f: 2600 - i * 60, q: 0.6, gain: 0.02, attack: 0.02, decay: 0.12 });
  }

  // a cash machine: the keys, the notes counted, the drawer
  cash() {
    const o = this.out97(), s = this.o.audio;
    if (!o) return;
    const at = s.ctx.currentTime;
    for (let i = 0; i < 4; i++) s._tone(o, { at: at + i * 0.16, f: 1320, f1: 1320, gain: 0.05, attack: 0.002, decay: 0.06 });
    for (let i = 0; i < 9; i++) s._burst(o, { at: at + 0.9 + i * 0.07, f: 1800, q: 1.4, gain: 0.035, attack: 0.002, decay: 0.03 });
    s._tone(o, { at: at + 1.7, f: 180, f1: 120, gain: 0.1, attack: 0.004, decay: 0.12 });
    s._tone(o, { at: at + 1.95, f: 1760, f1: 1760, gain: 0.05, attack: 0.002, decay: 0.2 });
  }

  // ---------------------------------------------------------------- each frame
  where(player) { const [u, v] = this.uv(player.pos.x, -player.pos.z); return [u, v, player.pos.y - this.f.z]; }
  update(dt, player) {
    const [u, v, h] = this.where(player);
    player.col = this.col;
    this.blob.visible = !this.sitting && !player.hideBody;
    this.blob.position.set(player.pos.x, player.pos.y + 0.012, player.pos.z);
    player.camTop = 2.25; player.camDistMax = 2.9;
    for (const p of this.people) {
      p.a.mixer.update(dt);
      if (!p.sit) continue;
      p.t += dt;                                           // (a spoonful every few seconds: up in 0.7 s, down in 0.7 s)
      const c = p.t % p.w, k = c < 0.7 ? c / 0.7 : c < 1.1 ? 1 : c < 1.8 ? (1.8 - c) / 0.7 : 0;
      this.eatPose(p, k * k * (3 - 2 * k));
    }
    this.stroll(dt, player, u, v, h);
    if (this.part !== 'shops' && (this.part !== 'main' || u > CAF[0] - 1)) { this.noise = (this.noise ?? 1) - dt; if (this.noise < 0) { this.noise = 0.5 + Math.random() * 2.2; this.clink(0.06 + Math.random() * 0.12); } }
    if (this.sitting) {
      const walk = player.keys && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some((k) => player.keys.has(k)) || player.stick?.length?.() > 0.4;
      if (walk && !this.sitKeys) { this.standUp(player); return; }
      this.sitKeys = walk;
      const T = this.tray;
      if (T && T.f > 0) {
        T.f = Math.max(0, T.f - dt / EAT); this.level();
        T.s = (T.s ?? 1.2) - dt; if (T.s < 0) { T.s = 1.2 + Math.random(); this.clink(0.22); }
      }
      this.sitView(player);
      return;
    }
    if (this.tray) {
      if (this.part === 'main' && u < MAT[0] - 0.4) { this.dropTray(); this.say?.('식판은 식당에 두고 나왔어요', 2200); } else this.carry(player);
    }
    // out by a door, once the walker has been further in
    for (const x of this.exits) {
      const d = (u - x.at[0]) * x.n[0] + (v - x.at[1]) * x.n[1], t = Math.abs((u - x.at[0]) * x.n[1] - (v - x.at[1]) * x.n[0]);
      if (d > 1.7) x.armed = true;
      else if (x.armed && d < 0.55 && d > -0.6 && t < x.hw) { x.armed = false; this.onLeave?.(x.gate); return; }
    }
    this.backStep(dt);
  }
  placeAt(x, y) {
    const [u, v] = this.uv(x, y), part = this.part;
    if (part === 'shops') {
      const B = toSub(BANKF, u, v), S = toSub(SHOPF, u, v);
      return B[0] < BANK[1] + 0.1 && B[1] > BANK[2] ? '한일은행 연세지점' : S[0] > SHOP[0] ? '슬기샘' : '학생회관 별관 1층';
    }
    if (part === 'gorul') return '고를샘';
    if (part === 'matna') return '맛나샘';
    return inMat(u) ? '맛나샘 1층' : u > CAF[0] ? '하얀샘' : u > HALL[0] ? '학생회관' : '보람샘';
  }
  // what is within reach: 'serve' 'pick' 'return' 'seat' 'vend' 'fry' 'snack' 'word' 'books' 'sale' 'cash' 'teller'
  near(player) {
    const [u, v] = this.where(player), part = this.part;
    const reach = (p, a, e, c, d, r) => Math.hypot(Math.max(a - p[0], 0, p[0] - e), Math.max(c - p[1], 0, p[1] - d)) < r, box = (...q) => reach([u, v], ...q);
    if (part === 'shops') {
      const B = toSub(BANKF, u, v), S = toSub(SHOPF, u, v);
      if (B[0] < BANK[1] && B[1] > BANK[2] && B[1] < BANK[3]) return reach(B, ...ATM, 1.25) ? 'cash' : reach(B, TELLER[0], TELLER[1], TELLER[3], TELLER[3], 1.1) ? 'teller' : null;
      if (this.sale[0]?.visible && reach(S, ...this.SALE, 0.9)) return 'sale';
      return S[0] > SHOP[0] && (this.TABLES.some((q) => reach(S, ...q, 0.8)) || this.cases.some((c) => { const du = S[0] - c.o[0], dv = S[1] - c.o[1], s = du * c.d[0] + dv * c.d[1], e = du * c.n[0] + dv * c.n[1]; return s > -0.1 && s < c.len + 0.1 && e > 0 && e < c.depth + 0.8; })) ? 'books' : null;
    }
    if (part === 'gorul') {
      if (this.tray && box(GRET[0], GRET[1], GLINE[3] - 0.35, GLINE[3], 1.35)) return 'return';
      if (!this.tray && box(GLINE[0], GLINE[1], GLINE[2] - 0.25, GLINE[3], 0.95)) return 'pick';
      return this.freeNear(u, v) ? 'seat' : null;
    }
    if (part === 'matna' || inMat(u)) {
      if (this.tray && box(RET[0], RET[1], SERVE[3] - 0.35, SERVE[3], 1.35)) return 'return';
      if (!this.tray && box(SERVE[0], SERVE[1], SERVE[2] - 0.25, SERVE[3], 0.95)) return 'serve';
      return this.freeNear(u, v) ? 'seat' : null;
    }
    if (u > CAF[0]) {
      if (box(CAF[1] - 0.1, CAF[1], FRY[0], FRY[1], 1.0)) return 'fry';
      if (box(CAF[1] - 0.7, CAF[1], SNACK[0], KW, 1.0)) return 'snack';
      return this.freeNear(u, v) ? 'seat' : null;
    }
    const [vu, v0, v1] = this.VEND;
    if (u > HALL[0] && box(HALL[1] - 0.16, HALL[1], CDOOR[0] - 0.92, CDOOR[0] - 0.58, 0.9)) return 'word';
    return u > HALL[0] && box(HALL[0], vu, v0, v1, 0.9) ? 'vend' : null;
  }
  prompt(player, mobile) {
    const tap = mobile ? '눌러서 ' : '';
    if (this.sitting) return !this.tray ? `${tap}일어나기` : this.tray.f > 0 ? `먹는 중… · ${tap}그만 먹고 일어나기` : `다 먹었어요 · ${tap}식판 들고 일어나기`;
    return { serve: `배식대 · ${tap}${this.dish()} 받기`, pick: `고를샘 배식대 · ${tap}반찬 골라 담기`, return: `퇴식구 · ${tap}식판 반납하기`, seat: this.tray ? `빈자리 · ${tap}앉아서 먹기` : `빈자리 · ${tap}앉기`,
      vend: `자판기 · ${tap}커피 뽑기`, fry: `하얀샘 · ${tap}후라이드치킨 사기`, snack: `하얀샘 매점 · ${tap}과자와 음료수 사기`, word: `조합원 한마디 · ${tap}살펴보기`, books: `슬기샘 · ${tap}책 살펴보기`, sale: `할인 판매대 · ${tap}책 살펴보기`,
      cash: `현금지급기 · ${tap}만 원 찾기`, teller: `한일은행 창구 · ${tap}물어보기` }[this.near(player)] ?? null;
  }
  // the dish of this part's 맛나샘: 설렁탕 below, 불고기비빔밥 above (MENU)
  dish() { return this.part === 'matna' ? MENU.low[0] : MENU.up[0]; }
  action(player) {
    if (this.sitting) { this.standUp(player); return true; }
    const k = this.near(player);
    if (k === 'serve') { this.takeTray(); this.say?.(`${this.dish()}을 받았어요 · 빈자리에 앉아서 먹어요`, 2600); }
    else if (k === 'pick') { this.takeTray(true); this.say?.(`${MENU.pick[this.tray.main]}${this.tray.main === 1 ? '와' : '과'} 반찬, 국을 골라 담았어요 · 빈자리에 앉아서 먹어요`, 2800); }
    else if (k === 'return') {
      const f = this.tray.f;
      this.dropTray(); this.clink(0.6);
      this.say?.(f <= 0 ? '남김없이 먹었어요 · 1997년 5월 축제 때는 남기지 않은 학생에게 요구르트를 줬어요' : '잔반을 남겼어요 · 다음에는 먹을 만큼만 덜어요', 4200);
    } else if (k === 'seat') this.sitDown(player, this.freeNear(...this.where(player)));
    else if (k === 'vend') { this.brew(); this.say?.('따뜻한 커피 한 잔을 뽑았어요', 2200); }
    // 하얀샘 (the co-op's pages of 1996 - 97): run by the students' union from 16 October 1983, snacks in place of a meal,
    // biscuits, ice cream and drinks; cakes to order a day ahead; a box for members' words at each shop's door
    else if (k === 'fry') { this.clink(0.3); this.say?.('후라이드치킨을 샀어요 · 하얀샘은 식사 대신 먹을 분식과 과자, 아이스크림, 음료수를 팔았어요', 4200); }
    else if (k === 'snack') { this.clink(0.3); this.say?.('과자와 음료수를 샀어요 · 하얀샘은 1983년 10월 총학생회가 직영으로 시작한 학생회관 매점이에요', 4200); }
    else if (k === 'word') this.say?.('생협 매장 입구마다 불편한 점을 적어 넣는 「조합원 한마디」 함이 있었어요', 3600);
    else if (k === 'books' || k === 'sale') this.o.openShop?.();
    else if (k === 'cash') {
      // 연세춘추 1997-03-03 15면: the students' card that was to be a cash card too was put off; 1997-09-01 1면: from the
      // autumn term the ID card, a cash card already, also lends books
      const t = this.o.season;
      this.cash();
      this.say?.(t === 'spring' ? '현금카드로 만 원을 찾았어요 · 학생증과 현금카드를 합친 ID카드는 1997년 3월에 발급이 미뤄졌어요'
        : t === 'summer' ? '현금카드로 만 원을 찾았어요' : 'ID카드로 만 원을 찾았어요 · 1997년 2학기부터 이 카드가 현금카드에 더해 도서관 대출증으로도 쓰였어요', 4200);
    } else if (k === 'teller') this.say?.('등록금과 생협 출자금(한 구좌 5천 원)은 이 한일은행 연세지점에 냈어요', 3600);
    else return false;
    return true;
  }
  // set down for a note: the nearest spot of the part's floor one can stand on
  arrive(at) {
    const col = this.col, h = this.FH, part = this.part, within = (p, [a, e, c, d]) => p[0] > a && p[0] < e && p[1] > c && p[1] < d;
    const inside = (u, v) => {
      if (part === 'gorul') return within([u, v], [GOR[0], GOR[1], GOR[2], GLINE[2]]);
      if (part === 'matna') return within([u, v], [MAT[0], MAT[1], MAT[2], KW]);
      if (part === 'shops') {
        const B = toSub(BANKF, u, v), S = toSub(SHOPF, u, v);
        return within(B, [BANK[0], BANK[1], TELLER[3], BANK[3]]) || within(S, [PORCH, FOY[1], FOY[2], FOY[3]]) || within(S, SHOP);
      }
      return within([u, v], HALL) || within([u, v], [CAF[0], CAF[1], G, KW]) || (u >= CAF[1] && u <= MAT[0] && v > MPASS[0] + 0.3 && v < MPASS[1] - 0.3)
        || within([u, v], [MAT[0], MAT[1], MAT[2], KW]) || within([u, v], GIFT);
    };
    for (let r = 0; r <= 4; r += 0.15) {
      const n = r ? Math.ceil(r * 14) : 1;
      for (let k = 0; k < n; k++) {
        const x = at.x + r * Math.cos(k / n * Math.PI * 2), y = at.y + r * Math.sin(k / n * Math.PI * 2);
        if (inside(...this.uv(x, y)) && col.clear(x, y, 0.32)) return { ...at, x, y, z: this.f.z + h + 0.4 };
      }
    }
    return { ...this.start(), z: this.f.z + h };
  }
  // (a note of another part of the hall is not shown in this one: indoors.js _mount)
  holds(z, n) {
    if (!n) return true;
    const [u, v] = this.uv(n.x, n.y);
    return unionPart(u, v, n.z - this.door.deck, n.kind === 'stake') === this.part;
  }
  // 고를샘's glass looks west, north and south: the outside for it from off the annex's north-west corner at the upper
  // floor's height (from before its door the annex's own south wall would fill the windows to the north)
  backAt() { return this.part === 'gorul' ? [...this.cxy(AN - 3, AW - 5), this.f.z + 1.6] : null; }
  // inside the door the walker came in by
  start() {
    const x = this.exits.find((q) => q.gate === this.door.gate) ?? this.exits[0], [px, py] = this.cxy(x.at[0] + x.n[0] * 1.0, x.at[1] + x.n[1] * 1.0);
    return { x: px, y: py, z: this.f.z + this.FH, yaw: this.yawFor(x.n[0] + 0.25 * x.n[1], x.n[1] - 0.25 * x.n[0]) };
  }
  // out before the door the walker left by (gate: update(); else the one it came in by)
  out(gate) {
    const { mx, my, front: { n } } = this.door.all?.find((q) => q.gate === gate) ?? this.door;
    return { x: mx + n[0] * 1.3, y: my + n[1] * 1.3, yaw: Math.atan2(n[0], -n[1]) - Math.PI };
  }
  dispose() {
    const p = this.o.player;
    if (this.sitting && p) { p.scripted = false; p.hideBody = false; this.sitting = null; }
    this.dropTray();
    this.gone = true;
    this.lightMap.dispose();
    super.dispose();
    for (const q of [...this.people, ...this.walkers]) q.a.holder.parent?.remove(q.a.holder);
  }
}
const _f = new THREE.Vector3(), _l = new THREE.Vector3();
