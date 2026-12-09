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
// - 1층: the lobby inside the main door (출입조사대: staff looked at each pass, the card catalogue), 일반열람실 (south),
//   한글방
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
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { crowdLook, locomotion, play, STUDENTS, turnStep } from './characters.js';
import { ArmPose } from './armpose.js';
import { Builder, canvas, FONT, rnd, tex, tiles } from './indoorkit.js';
import { PAGES } from './papers97.js';
import { LibrarySound } from './libsound.js';
import { versioned } from './util.js';

const L = 76.766, W = 43.28, PIER = 1.7;                 // the footprint (landmarks.py library)
const BAY_U = (L - PIER) / 11, BAY_V = (W - PIER) / 6;   // the exterior's bays
const IN = 2.55, PU = L - IN, PV = W - IN;               // the outer walls' faces: the windows', in from the piers' face
const SLAB = 0.25;                   // an upper floor's top over the exterior's floor line (the spandrel's foot)
const SILL = 0.95;                   // the curtains' foot over the floor (the photo: about the partitions' top)
const COL = 0.7, C2 = COL / 2;       // a column's side
const DESK_L = 2.7, SEAT = 0.9, DESK_D = 0.6;    // a desk: three seats a side, 0.6 m deep each side of the partition
const TOP = 0.74;                    // the desk's top
const ELBOW = 0.045;                  // a forearm's half-thickness at the elbow (over a desk the elbow's joint no lower)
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
// (one lift to a core: two in all, 「1층과 6층을 연결하는 엘리베이터」 두 대, 연세춘추 1997-11-03 7면)
const E_A = 23.2, V_WELL = 29.4, UP_A = [24.7, 26.55], DN_A = [26.65, U_K0], LIFTS = [26.6];
// a lift's car behind its doorway (no photo: a guess): depth and width inside, height, the wall round the doorway
const CAR_D = 1.5, CAR_W = 1.6, CAR_H = 2.4, CAR_T = 0.15;
const mir = ([a, c]) => [L - c, L - a];
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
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

// ---------------------------------------------------------------- seated postures (library.js posture)
// lean: the back's bend forward (rad, shared down the spine), head: the neck and head bent on, tilt: the head to one
// side; hands(at, a, fwd, left): where the two wrists go, at(u, d) a point on the desk's top u along the desk from the
// seat's middle, d in from its edge
const POSE = {
  write: { lean: 0.32, head: 0.42, hands: (at) => [at(-0.16, 0.2), at(0.12, 0.16)] },
  read: { lean: 0.22, head: 0.38, hands: (at) => [at(-0.17, 0.18), at(0.17, 0.18)] },
  chin: { lean: 0.26, head: 0.05, tilt: 0.12, hands: (at, a, fwd) => {
    const h = a.root.getObjectByName('Head').getWorldPosition(new THREE.Vector3());
    return [at(-0.14, 0.2), h.addScaledVector(fwd, 0.1).add(new THREE.Vector3(0, -0.13, 0))];
  } },
  sleep: { lean: 0.62, head: 0.6, hands: (at) => [at(-0.1, 0.2).add(new THREE.Vector3(0, 0.05, 0)), at(0.1, 0.2).add(new THREE.Vector3(0, 0.05, 0))] },
};
const POSES = ['write', 'read', 'read', 'write', 'chin', 'sleep', 'upright'];
const SPINE = ['Abdomen', 'Torso', 'Chest', 'Neck', 'Head'];
const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _l = new THREE.Vector3(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3();
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion();
// a bone turned by angle about a world axis (its parents' world matrices current; its own and its children's after)
function bendWorld(bone, axis, angle) {
  if (!bone || !angle) return;
  bone.parent.getWorldQuaternion(_pq);
  _q.setFromAxisAngle(axis, angle);
  // parent⁻¹ · turn · parent · own
  bone.quaternion.premultiply(_pq.clone().invert().multiply(_q).multiply(_pq));
  bone.updateWorldMatrix(false, true);
}
// a posed person as one still mesh in world space: its far model's (or the full one's) triangles, skinned by the bones
// as they are now. Returns { geo, material } (the material shared with the model)
function bake(a) {
  let src = null;
  a.root.traverse((o) => { if (o.isSkinnedMesh && (!src || o.name.endsWith('_far'))) src = o; });
  if (!src) return null;
  src.skeleton.update();
  const g = src.geometry, pos = g.attributes.position, nor = g.attributes.normal, n = pos.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new THREE.Vector3(), w = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  const bm = src.skeleton.boneMatrices, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const B = new THREE.Matrix4(), acc = new THREE.Matrix4(), T = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    acc.elements.fill(0);
    for (let k = 0; k < 4; k++) {
      const wt = sw.getComponent(i, k);
      if (!wt) continue;
      B.fromArray(bm, si.getComponent(i, k) * 16);
      for (let e = 0; e < 16; e++) acc.elements[e] += B.elements[e] * wt;
    }
    T.multiplyMatrices(src.bindMatrixInverse, acc).multiply(src.bindMatrix).premultiply(src.matrixWorld);
    v.fromBufferAttribute(pos, i).applyMatrix4(T);
    P.set([v.x, v.y, v.z], i * 3);
    if (nor) { w.fromBufferAttribute(nor, i).applyMatrix3(nm.getNormalMatrix(T)).normalize(); N.set([w.x, w.y, w.z], i * 3); }
  }
  // fewer triangles again (a seat at least a few metres off: about a third of the far model's), then only the
  // vertices they use
  let idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
  try { [idx] = MeshoptSimplifier.simplify(idx, P, 3, Math.floor(idx.length / 9) * 3, 0.02); } catch { /* as it is */ }
  const map = new Int32Array(n).fill(-1), keep = [];
  for (const i of idx) if (map[i] < 0) { map[i] = keep.length; keep.push(i); }
  const pick = (A, sz) => { const O = new A.constructor(keep.length * sz); keep.forEach((i, j) => { for (let c = 0; c < sz; c++) O[j * sz + c] = A[i * sz + c]; }); return O; };
  const out = new THREE.BufferGeometry();
  for (const k in g.attributes) {
    if (k === 'skinIndex' || k === 'skinWeight') continue;
    const at = g.attributes[k], sz = at.itemSize;
    if (k === 'position' || k === 'normal') { out.setAttribute(k, new THREE.BufferAttribute(pick(k === 'position' ? P : N, 3), 3)); continue; }
    const O = new (at.isInterleavedBufferAttribute ? Float32Array : at.array.constructor)(keep.length * sz);   // (interleaved: read by item)
    keep.forEach((i, j) => { for (let c = 0; c < sz; c++) O[j * sz + c] = at.getComponent(i, c); });
    out.setAttribute(k, new THREE.BufferAttribute(O, sz, at.normalized));
  }
  out.setIndex(Array.from(idx, (i) => map[i]));
  return { geo: out, material: src.material };
}

// ---------------------------------------------------------------- the book taken out at a seat (library.js sitDown)
// A Book on C (Al Kelley · Ira Pohl, 김명호 역, 한국어판 4판, 홍릉과학출판사): its cover and its nine pages of contents,
// scanned and reduced (web/public/assets/books/abookonc/; nothing of the text itself). The edition is of June 2000, later
// than the game's 1997: the user's choice (고증 3.2.3). Spreads: the contents start on a right-hand page
const BOOK = 'assets/books/abookonc/', BOOK_W = 0.19, BOOK_H = 0.25, BOOK_T = 0.018;
const SPREADS = [[null, 'toc1'], ['toc2', 'toc3'], ['toc4', 'toc5'], ['toc6', 'toc7'], ['toc8', 'toc9']];
const bookTex = new Map();
function bookMap(name, flip) {
  const k = name + (flip ? '|f' : '');
  if (!bookTex.has(k)) {
    const t = new THREE.TextureLoader().load(versioned(BOOK + name + '.jpg'));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (flip) { t.center.set(0.5, 0.5); t.rotation = Math.PI; }
    bookTex.set(k, t);
  }
  return bookTex.get(k);
}

export const TOP_FLOOR = 6;
// the floor of a height (해발) inside the hall: the terrace at z0 (the ground floor's floor)
export function floorOf(z, z0) {
  const h = z - z0;
  return h < 3.4 ? 1 : Math.max(2, Math.min(TOP_FLOOR, 2 + Math.floor((h - 3.4) / 3.75)));
}
export function floorHeight(n, z0) { return z0 + (n > 1 ? 3.4 + (n - 2) * 3.75 + SLAB : 0); }

const inBox = (b, u, v) => u > b[0] && u < b[1] && v > b[2] && v < b[3];

// the reading rooms' floor (the 1997 photo): n x n slabs of mid-grey stone a picture, each a little lighter or darker,
// a granite's mottle of dark and pale grains, soft stains where feet and chairs go, thin dark joints
const FLOOR_S = 2.4;                     // metres to the picture (4 slabs of 60 cm)
function slabs(size, n, seed) {
  return canvas(size, size, (x, w) => {
    const r = rnd(seed), s = w / n, k = w / 1024;
    x.fillStyle = '#5e5c58'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const t = (r() - 0.5) * 14;
      x.fillStyle = `rgb(${122 + t},${121 + t},${117 + t})`;
      x.fillRect(i * s + k, j * s + k, s - 2 * k, s - 2 * k);
    }
    for (let i = 0; i < 26000 * k * k; i++) {                         // the grains
      const v = r() < 0.55 ? 70 + r() * 40 : 170 + r() * 50, a = 0.25 + r() * 0.35;
      x.fillStyle = `rgba(${v},${v},${v * 0.97},${a})`;
      x.fillRect(r() * w, r() * w, (1 + r() * 2.2) * k, (1 + r() * 2.2) * k);
    }
    for (let i = 0; i < 26; i++) {                                    // stains: soft, darker
      const cx = r() * w, cy = r() * w, rr = (30 + r() * 120) * k;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, rr);
      g.addColorStop(0, `rgba(60,56,50,${0.07 + r() * 0.1})`); g.addColorStop(1, 'rgba(60,56,50,0)');
      x.fillStyle = g; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
    x.fillStyle = 'rgba(70,68,64,0.9)';                              // the joints, over the stains
    for (let i = 0; i <= n; i++) { x.fillRect(i * s - k, 0, 2 * k, w); x.fillRect(0, i * s - k, w, 2 * k); }
  });
}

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
    // the camera behind the walker: half a metre under the ceiling at most, 3.4 m back at most (player.js camTop)
    this.camTop = (F.ceil ?? 2.75) - 0.5;
    this.camDistMax = 3.4;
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
    this.sitters = [];                   // the frozen people at the far seats (fillSeats)
    this.walking = [];                   // those walking the rows (walkers)
    this.seats = [];
    this.free = [];                      // empty seats (no books left on them): to sit at
    this.paperStands = [];
    this.stands = [];
    this.lifts = [];
    this.plates = new Map();
    this.armed = false;
    this.build();
    this.setSeason(opts.season);
    this.sound97 = new LibrarySound(this);          // (its own sounds: footsteps, the room's hum, people, the lift's bell)
    if (/-lift$/.test(this.where)) {                // (come up or down by lift: in its car, out of its doors: landStep)
      const q = this.lifts.find((l) => l.k === this.where[0]);
      if (q) this.landing = { q, t: 0 };
    }
  }

  // the season's papers onto the stands' looks, a page each (main.js setSeason, also while inside)
  setSeason(v) {
    if (this.backCam && v !== this.season) for (const ms of [1500, 5000]) setTimeout(() => this.active && this.renderBack(), ms);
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
    (this.occl ??= []).push([u0, u1, v0, v1, thin]);            // (shadePlan: their shade on the floor)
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
    // the floor: mid-grey stone slabs 60 cm (the photo: about two shoes' length a slab), a granite mottle, stains, thin
    // dark joints (FLOOR_S metres to a picture of 4 x 4); the lobby's terrazzo (no photo: a little lighter, warmer)
    M.floor = std({ map: tex(slabs(mob ? 512 : 1024, 4, 11)), roughness: 0.42 });
    M.terrazzo = std({ map: tex(tiles(1, sz, [168, 162, 150], '#7a7468', 3, 13, 5000)), roughness: 0.35 });
    M.stair = std({ map: tex(tiles(1, sz, [150, 146, 138], '#6a665e', 4, 17, 2000)), roughness: 0.55 });
    M.wall = std({ color: 0xdedbd2, roughness: 0.85 });                 // painted plaster
    M.wallBlue = std({ color: 0xc9d0d2, roughness: 0.85 });             // the grey-blue wall between the far windows (the photo)
    M.column = std({ color: 0xeeeeea, roughness: 0.7 });
    M.skirt = std({ color: 0x4a4844, roughness: 0.6 });
    // the hung ceiling: 60 cm acoustic panels in a light grid; dark between the tubes (the photo), lit round them by
    // the floor's shade map (shadePlan: its glow)
    M.ceil = std({ map: tex(canvas(sz, sz, (x, w) => {
      const r = rnd(5);
      x.fillStyle = '#8a8c8c'; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 2600; i++) { const v = 112 + r() * 40; x.fillStyle = `rgb(${v},${v},${v + 2})`; x.fillRect(r() * w, r() * w, 1.5, 1.5); }
      x.fillStyle = '#a2a4a2'; x.fillRect(0, 0, w, 5); x.fillRect(0, 0, 5, w);
    })), roughness: 0.95 });
    M.batten = std({ color: 0xc8cac6, roughness: 0.6 });               // the tubes' slim channel
    M.well = std({ color: 0x8a8984, roughness: 0.9 });                  // the stair well's walls and soffits
    // the desks' dark reddish wood, its grain along u, varnished (the photo: the tubes and the white pages shine in the
    // partitions and tops: a cube of the room, probe()); worn: the fronts' edges, the varnish rubbed through in patches
    const grain = (worn) => canvas(sz, sz, (x, w) => {
      const r = rnd(7);
      x.fillStyle = '#5a2c1a'; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 90; i++) {
        const y = r() * w, v = r();
        x.fillStyle = v < 0.5 ? `rgba(40,16,8,${0.15 + v * 0.3})` : `rgba(120,64,36,${(v - 0.5) * 0.35})`;
        x.fillRect(0, y, w, 1 + r() * 3);
      }
      if (!worn) return;
      for (let i = 0; i < 40; i++) {                                  // rubbed through: lighter, orange, along the edge
        const cx = r() * w, cy = w * (0.55 + r() * 0.45), rw = w * (0.03 + r() * 0.1), rh = w * (0.02 + r() * 0.06);
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, rw);
        g.addColorStop(0, `rgba(176,104,52,${0.35 + r() * 0.3})`); g.addColorStop(1, 'rgba(176,104,52,0)');
        x.fillStyle = g; x.save(); x.translate(cx, cy); x.scale(1, rh / rw); x.translate(-cx, -cy);
        x.beginPath(); x.arc(cx, cy, rw, 0, Math.PI * 2); x.fill(); x.restore();
      }
    });
    M.wood = std({ map: tex(grain(false)), roughness: mob ? 0.3 : 0.24, envMapIntensity: 0.9 });
    M.woodWorn = std({ map: tex(grain(true)), roughness: 0.4, envMapIntensity: 0.6 });
    M.woodLight = std({ color: 0x5c3020, roughness: 0.38 });           // the chairs' wood (as dark as the desks', the photo)
    M.oak = std({ color: 0x9a6a3e, roughness: 0.55 });                  // counters, catalogue cabinets, cubbies
    M.laminate = std({ color: 0xd8d2c2, roughness: 0.5 });              // the open tables' and the canteen's tops
    M.steel = std({ color: 0x9fa4a6, roughness: 0.45, metalness: 0.4 }); // the stacks' frames
    M.metal = std({ color: 0xb8bcbe, roughness: 0.3, metalness: 0.7 });  // handrails, rails, the lifts' frames
    M.liftDoor = std({ color: 0xa9aeb0, roughness: 0.25, metalness: 0.8 });
    // the lift's car seen through its open doors (no photo: a guess): brushed steel panels, a handrail, its light
    M.liftCar = std({ map: tex(canvas(128, 256, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#d8dcd8'); g.addColorStop(1, '#8a8e8c');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(60,60,60,0.5)'; for (const u of [w / 3, (2 * w) / 3]) x.fillRect(u - 1, 0, 2, h * 0.9);
      x.fillStyle = '#5a5e60'; x.fillRect(0, h * 0.58, w, 5);
      x.fillStyle = '#3a3a38'; x.fillRect(0, h * 0.9, w, h * 0.1);
    }), 1, 1), roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.25 });
    // inside the car (no photo: a guess): a dark rubber floor, a lit ceiling panel; liftClip: the doorway to the
    // camera behind the walker (camClip), not drawn
    M.liftFloor = std({ map: tex(canvas(64, 64, (x, w, h) => {
      x.fillStyle = '#45423e'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#3a3734'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) x.fillRect(i * 8 + 2, j * 8 + 2, 4, 4);
    }), 1, 1), roughness: 0.8 });
    M.liftLight = new THREE.MeshBasicMaterial({ map: tex(canvas(128, 128, (x, w, h) => {
      x.fillStyle = '#8a8c88'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#fbf8ee'; x.fillRect(10, 10, w - 20, h - 20);
      x.fillStyle = 'rgba(150,150,140,0.5)'; for (const s of [w / 3, (2 * w) / 3]) { x.fillRect(s - 1, 10, 2, h - 20); x.fillRect(10, s - 1, w - 20, 2); }
    }), 1, 1) });
    M.liftClip = new THREE.MeshBasicMaterial({ visible: false });
    M.vinyl = std({ color: 0x3d5a4a, roughness: 0.6 });                 // benches
    M.beige = std({ color: 0xd9d0b8, roughness: 0.55 });                 // copiers, terminals, vending machines
    M.screen = std({ color: 0x0c1a10, roughness: 0.2, emissive: 0x1d4a26, emissiveIntensity: 0.8 });
    // curtains: pink drapes over the top, white sheers below, each width of them drawn on its own (folds of uneven
    // width and depth); the sheers lit from behind by the day, one width brighter than the next (the photo). Behind
    // them the dark glass and its mullions (seen in the gaps), between the drapes and the sheers the window's dark
    // frame band
    const folds = (base, dark, alpha, seed, n) => canvas(sz, 64, (x, w, h) => {
      const r = rnd(seed);
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      let s = 0;
      while (s < w) {
        const fw = (w / n) * (0.55 + r() * 0.9), a = alpha * (0.5 + r() * 0.8);
        const g = x.createLinearGradient(s, 0, s + fw, 0);
        g.addColorStop(0, `rgba(${dark},0)`); g.addColorStop(0.35 + r() * 0.3, `rgba(${dark},${a})`); g.addColorStop(1, `rgba(${dark},0)`);
        x.fillStyle = g; x.fillRect(s, 0, fw, h);
        s += fw;
      }
      const e = x.createLinearGradient(0, 0, w, 0);                    // the width's two hems: a deeper fold
      e.addColorStop(0, `rgba(${dark},${alpha * 1.4})`); e.addColorStop(0.04, `rgba(${dark},0)`);
      e.addColorStop(0.96, `rgba(${dark},0)`); e.addColorStop(1, `rgba(${dark},${alpha * 1.4})`);
      x.fillStyle = e; x.fillRect(0, 0, w, h);
    });
    const pinkT = tex(folds('#d98a86', '120,40,40', 0.38, 3, 12));
    M.pink = std({ map: pinkT, roughness: 0.9, emissive: 0xffffff, emissiveMap: pinkT, emissiveIntensity: 0.25 });
    for (let k = 0; k < 3; k++) {
      const t = tex(folds('#f4f2ee', '140,140,152', 0.3, 17 + k * 6, 9));
      M['sheer' + k] = std({ map: t, roughness: 0.9, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: (mob ? 1.1 : 1.4) * [0.82, 1.0, 1.16][k] });
    }
    M.pane = std({ color: 0x3a4248, roughness: 0.2, metalness: 0.3, emissive: 0x8a9aa6, emissiveIntensity: 0.18 });   // the glass, the day dim through it
    M.frameDark = std({ color: 0x2e2a26, roughness: 0.5 });           // the windows' frames and mullions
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
    this.keep = [];                      // the ways in front of doors and the check: kept clear of desks and shelves
    for (const d of this.doors) {
      const [a, c] = [d.c - d.w / 2, d.c + d.w / 2];
      this.keep.push(d.ax === 'v' ? [a, c, d.at - 1.3, d.at + 1.3] : [d.at - 1.3, d.at + 1.3, a, c]);
    }
    // ---- floors, ceilings, the walked faces
    for (const o of this.boxes) {
      const [u0, u1, v0, v1] = o.b;
      if (o.well) { b.ceil('well', u0, u1, v0, v1, o.well === 'up' ? h0 + 4.6 : H); continue; }
      const fm = o.room?.kind === 'lobby' || o.hall ? 'terrazzo' : 'floor';
      b.flat(fm, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], h0, fm === 'floor' ? FLOOR_S : 1.2);
      b.flat('ceil', [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], H, 0.6, false);
      wb.floor('w', u0, u1, v0, v1, h0);
    }
    this.lamps(H);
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
    const SOLID = new Set(['wall', 'wallBlue', 'column', 'ceil', 'floor', 'terrazzo', 'pink', 'sheer0', 'sheer1', 'sheer2', 'pane', 'well', 'glass', 'liftClip']);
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
    // ---- light: the tubes' even light from above, the day through the sheers (not on the sixth floor: no windows);
    // the light's falling off between the rows of tubes and the shade under the things, on a map of the floor
    // (shadePlan: no shadow maps, no more draw calls)
    this.scene.add(new THREE.HemisphereLight(0xf6f6f0, 0x8a847a, this.win === 'plain' ? 1.35 : 1.25));
    this.shadePlan();
    this.probe();
    if (this.win !== 'plain') {
      const [sx, sy] = this.cxy(-30, -20), [cx, cy] = this.cxy(L / 2, W / 2);
      const day = new THREE.DirectionalLight(0xfff2e0, 0.45);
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
      // the lifts' wall (a core's hall, u = E_A or its mirror): open over each lift's doorway (the car behind it: core)
      const liftWall = o.hall && !alongU && (Math.abs(w - E_A) < 0.01 || Math.abs(w - (L - E_A)) < 0.01);
      if (liftWall) for (const lv of LIFTS) for (const e of [lv - 0.55, lv + 0.55]) if (e > a && e < c) cuts.add(e);
      const cs = [...cuts].sort((p, q) => p - q);
      // classify, then join neighbours of a kind
      const runs = [];
      for (let i = 0; i + 1 < cs.length; i++) {
        const s0 = cs[i], s1 = cs[i + 1], m = (s0 + s1) / 2, [pu, pv] = out(m);
        const hit = this.boxes.find((q) => q !== o && inBox(q.b, pu, pv));
        let k;
        if (liftWall && LIFTS.some((lv) => Math.abs(m - lv) < 0.55)) k = 'lift';
        else if (!hit) k = 'out';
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
        if (k === 'lift') {                // (the wall over the doorway; the walker kept out by the wall's thickness still)
          this.wall('wall', kind, w, s0, s1, h0 + 2.18, H);
          this.block(sgn > 0 ? w - 0.15 : w, sgn > 0 ? w : w + 0.15, s0, s1);
          continue;
        }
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
    // a level face (facing down) of the run from s0 to s1, from depth d0 to d1, at height z
    const flatF = (m, s0, s1, d0, d1, z) => {
      s0 = Math.max(a, s0); s1 = Math.min(c, s1);
      if (s1 - s0 < 0.01) return;
      const A = P(s0, d0, z), B = P(s1, d0, z), C = P(s1, d1, z), D = P(s0, d1, z);
      const e1 = [B[0] - A[0], B[1] - A[1]], e2 = [D[0] - A[0], D[1] - A[1]];
      if (e1[0] * e2[1] - e1[1] * e2[0] < 0) b.quad(m, A, B, C, D);     // (wound to face down)
      else b.quad(m, A, D, C, B);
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
      // behind the curtains (seen in their gaps): the dark glass from the spandrel's top, the exterior's mullions
      // (landmarks.py library: the upper floors' glass split every 1.41 m along the fronts, 1.43 m across the ends)
      F('pane', a, c, -0.05, h0 + sill, H - 0.05);
      const n = across ? 27 : 51, st = ((across ? W : L) - 4.8) / n;
      const mull = Array.from({ length: n }, (_, k) => 2.4 + (k + 0.5) * st).filter((m) => m > a + 0.05 && m < c - 0.05);
      for (const m of mull) F('frameDark', m - 0.04, m + 0.04, -0.03, h0 + sill, H - 0.05);
      const r = (this.winR ??= rnd(77 + this.floor));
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
        // the sheers: a width to each light of the glass, each hung on its own (its folds, how bright the day is
        // through it), now and then drawn a hand's width off its neighbour (the dark glass and a mullion between)
        const zp = style === 'sheer' ? H - 0.05 : H - (this.ceil - sill) * 0.45, zs = style === 'sheer' ? H - 0.05 : zp - 0.1;
        const cuts = [s0, ...mull.filter((m) => m > s0 + 0.3 && m < s1 - 0.3), s1];
        for (let q = 0; q + 1 < cuts.length; q++) {
          let p0 = cuts[q], p1 = cuts[q + 1];
          const g = r();
          if (g < 0.22) p1 -= 0.05 + r() * 0.1;
          else if (g < 0.36) p0 += 0.04 + r() * 0.08;
          F('sheer' + Math.floor(r() * 3), p0, p1, 0.13 + r() * 0.02, h0 + sill - 0.08, zs, 1.6, false);
        }
        if (style !== 'sheer') {
          F('frameDark', s0, s1, 0.08, zs - 0.01, zp + 0.01);           // the window's frame band between the two
          F('pink', s0, s1, 0.15, zp, H - 0.17, 2.4);                    // (eight folds over 2.4 m)
        }
        // the curtain box: the ceiling's step over the curtains (its face and its underside)
        F('wall', s0, s1, 0.24, H - 0.17, H);
        flatF('wall', s0, s1, 0, 0.24, H - 0.17);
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

  // The tubes (the photo): bare fluorescent tubes, two to a fitting under a slim channel, in lines parallel to the
  // south end's wall (along v), the lines close (four to a bay of the front, 1.71 m) and their fittings end to end
  // with a short gap (four to a bay across, 1.73 m). One grid over the whole floor, so that the lines run on through
  // the rooms; a box too narrow for the grid (the corridor) gets one line of its own down its middle
  lamps(H) {
    const rows = [], cols = [];
    for (let k = 0; k < 11; k++) for (let j = 0; j < 4; j++) rows.push(colU(k) + BAY_U * (j + 0.5) / 4);
    for (let k = 0; k < 6; k++) for (let j = 0; j < 4; j++) cols.push(colV(k) + BAY_V * (j + 0.5) / 4);
    this.lampAt = [];
    for (const o of this.boxes) {
      if (o.well) continue;
      const [u0, u1, v0, v1] = o.b;
      let vs = cols.filter((v) => v - 0.62 > v0 + 0.1 && v + 0.62 < v1 - 0.1);
      if (!vs.length && v1 - v0 > 1.6) vs = [(v0 + v1) / 2];
      for (const u of rows) {
        if (u < u0 + 0.3 || u > u1 - 0.3) continue;
        for (const v of vs) if (this.boxAt(u, v) === o) this.lamp(u, v, H);
      }
    }
  }
  // a fitting: a 1.24 m channel 6 cm wide on the ceiling, two bare tubes (2.6 cm) under it, along v
  lamp(u, v, H) {
    const b = this.b;
    b.box('batten', u - 0.03, u + 0.03, v - 0.62, v + 0.62, H - 0.045, H - 0.005, 'xXyYz');
    for (const d of [-0.02, 0.02]) b.box('lamp', u + d - 0.013, u + d + 0.013, v - 0.6, v + 0.6, H - 0.075, H - 0.049, 'xXz');
    this.lampAt.push([u, v]);
  }

  // ---------------------------------------------------------------- light and shade (no shadow maps)
  // A map of the floor (u along the front, v in; 10 px a metre, 5 on a phone): r the floor's shade (the tubes' light
  // falling off between the lines and towards the walls, the dark under and round desks, chairs, shelves and counters,
  // the walls' and columns' feet), g the tubes' light alone (walls and things: with a darkening of their own by
  // height), b the ceiling's glow round each fitting. Stored halved (0.5 = as lit). Every material of the room but the
  // tubes, the glass and the signs reads it by where it is (materials: shade())
  shadePlan() {
    const px = this.o.mobile ? 5 : 10, nu = Math.ceil(L * px), nv = Math.ceil(W * px), N = nu * nv;
    const open = new Float32Array(N), occ = new Float32Array(N), lit = new Float32Array(N), glow = new Float32Array(N);
    const fill = (A, u0, u1, v0, v1, val, max = false) => {
      const i0 = Math.max(0, Math.floor(u0 * px)), i1 = Math.min(nu, Math.ceil(u1 * px)), j0 = Math.max(0, Math.floor(v0 * px)), j1 = Math.min(nv, Math.ceil(v1 * px));
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const q = j * nu + i; A[q] = max ? Math.max(A[q], val) : val; }
    };
    for (const o of this.boxes) if (!o.well) fill(open, ...o.b, 1);
    for (const cu of CU) for (const cv of CV) fill(open, cu - C2, cu + C2, cv - C2, cv + C2, 0);
    for (const [u0, u1, v0, v1, thin] of this.occl ?? []) if (thin) fill(occ, u0, u1, v0, v1, 1, true);
    for (const [u, v, r] of this.chairsAt ?? []) fill(occ, u - r, u + r, v - r, v + r, 0.7, true);
    // a separable box blur, twice (near a gaussian of radius r metres)
    const blur = (A, r) => {
      const R = Math.max(1, Math.round(r * px)), T = new Float32Array(N), O = Float32Array.from(A), n = 2 * R + 1;
      for (let pass = 0; pass < 2; pass++) {
        for (let j = 0; j < nv; j++) {
          let acc = 0;
          for (let i = -R; i <= R; i++) acc += O[j * nu + Math.min(nu - 1, Math.max(0, i))];
          for (let i = 0; i < nu; i++) {
            T[j * nu + i] = acc / n;
            acc += O[j * nu + Math.min(nu - 1, i + R + 1)] - O[j * nu + Math.max(0, i - R)];
          }
        }
        for (let i = 0; i < nu; i++) {
          let acc = 0;
          for (let j = -R; j <= R; j++) acc += T[Math.min(nv - 1, Math.max(0, j)) * nu + i];
          for (let j = 0; j < nv; j++) {
            O[j * nu + i] = acc / n;
            acc += T[Math.min(nv - 1, j + R + 1) * nu + i] - T[Math.max(0, j - R) * nu + i];
          }
        }
      }
      return O;
    };
    // the tubes: each a line 1.2 m along v; its light on the floor 2.75 m under it (a soft fall-off), its glow on the
    // ceiling (tight round it, a wider halo)
    const R = 3.6, g2 = (d) => 1 / (1 + (d / 1.7) ** 2) ** 1.5;
    for (const [lu, lv] of this.lampAt ?? []) {
      const i0 = Math.max(0, Math.floor((lu - R) * px)), i1 = Math.min(nu - 1, Math.ceil((lu + R) * px));
      const j0 = Math.max(0, Math.floor((lv - R) * px)), j1 = Math.min(nv - 1, Math.ceil((lv + R) * px));
      for (let j = j0; j <= j1; j++) {
        const v = (j + 0.5) / px, dv = Math.max(0, Math.abs(v - lv) - 0.6);
        for (let i = i0; i <= i1; i++) {
          const du = (i + 0.5) / px - lu, d = Math.hypot(du, dv), q = j * nu + i;
          lit[q] += g2(d);
          if (d < 1.6) glow[q] += Math.exp(-((d / 0.22) ** 2)) * 0.7 + Math.exp(-((d / 0.8) ** 2)) * 0.35;
        }
      }
    }
    // the light as a share of a full room's (the middle of a big reading room: about 3.3 tubes' worth)
    let ref = 0;
    { const s = lit.filter((q) => q > 0).sort(); ref = s[Math.floor(s.length * 0.9)] || 1; }
    const near = blur(occ, 0.12), wide = blur(occ, 0.45), wall = blur(open, 0.28);
    const out = new Uint8Array(N * 4);
    for (let q = 0; q < N; q++) {
      const l = Math.min(1.2, 0.22 + 0.88 * Math.pow(lit[q] / ref, 0.9));
      const ao = (1 - 0.6 * Math.min(1, near[q])) * (1 - 0.4 * Math.min(1, wide[q])) * (1 - 0.7 * Math.max(0, 1 - wall[q] * 1.25));
      out[q * 4] = Math.round(Math.min(1, (l * ao) / 2) * 255);
      out[q * 4 + 1] = Math.round(Math.min(1, l / 2) * 255);
      out[q * 4 + 2] = Math.round(Math.min(1, glow[q]) * 255);
      out[q * 4 + 3] = 255;
    }
    const t = new THREE.DataTexture(out, nu, nv, THREE.RGBAFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.shadeTex = t;
    this.shadeU = {
      uShade: { value: t }, uFrame: { value: new THREE.Vector4(this.f.x, this.f.y, this.f.c, this.f.s) },
      uSize: { value: new THREE.Vector2(nu / px, nv / px) }, uH: { value: new THREE.Vector2(this.h0, this.ceil) },
    };
    const FLOOR = ['floor', 'terrazzo', 'stair'], WALL = ['wall', 'wallBlue', 'column', 'skirt', 'well', 'door', 'picture', 'frame', 'pink', 'frameDark'];
    const SKIP = /^(lamp|glass|screen|lift|dir|plate:|sheer|pane|paper\d)/;
    for (const [k, m] of Object.entries(this.M)) {
      if (k === 'things') { for (const q of m) this.shade(q, 'THING'); continue; }
      if (!m?.isMeshStandardMaterial || SKIP.test(k)) continue;
      this.shade(m, FLOOR.includes(k) ? 'FLOOR' : WALL.includes(k) ? 'WALL' : k === 'ceil' ? 'CEIL' : 'THING');
    }
  }
  // ---------------------------------------------------------------- the lobby's glass front (1층)
  // What is outside the door (the terrace, 백양로, the eagle's side) drawn into a cube from the terrace in front of the
  // door at eye height, and read through the lobby's glass by the line of sight (main.js enterIndoor · switchFloor).
  // Drawn again when the campus round it has come in since (the cells stream in: a walk set down far away) and after a
  // change of season. The upper floors' curtains are drawn (the photo): no view there
  backdrop(mainScene) {
    if (this.floor !== 1 || !this.o.renderer) return;
    this.main = mainScene;
    const size = this.o.mobile ? 256 : 512;
    this.backRT = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.backCam = new THREE.CubeCamera(0.3, 3000, this.backRT);
    const { mx, my, z, front: { n } } = this.door;
    this.backCam.position.set(mx + n[0] * 0.6, z + 1.6, -(my + n[1] * 0.6));
    this.renderBack();
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCube: { value: this.backRT.texture } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      // (clamped: the sun's disc is past a half float's range, and one Inf in TAA's history stays black for good;
      // the glass a little dark and bronze)
      fragmentShader: 'uniform samplerCube uCube; varying vec3 vW; void main(){ vec3 c = textureCube(uCube, normalize(vW - cameraPosition)).rgb;'
        + ' c = any(isnan(c)) ? vec3(0.0) : clamp(c, 0.0, 40.0) * vec3(0.8, 0.76, 0.7); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
    });
    const mesh = this.scene.getObjectByName('library_glass');
    if (mesh) { this.M.glassView = mat; mesh.material = mat; }
  }
  renderBack() {
    const { renderer, player } = this.o;
    if (!this.backCam || !this.main) return;
    const tm = renderer.toneMapping, me = player?.actor.holder, shown = me?.visible;
    renderer.toneMapping = THREE.NoToneMapping;                 // (the scene's own linear light: tone-mapped once, by post)
    if (me) me.visible = false;
    this.backCam.update(renderer, this.main);
    if (me) me.visible = shown;
    renderer.toneMapping = tm;
    this.backN = this.mainCount();
  }
  // (the campus's cells come into groups of the scene: its children and theirs counted)
  mainCount() { let n = 0; for (const c of this.main.children) n += 1 + c.children.length; return n; }

  // the room seen once from the middle of a reading room (or the corridor), into a cube: the varnished desks and
  // chairs and the polished floor reflect it (the tubes' lines on the tops and partitions). Not on a phone: there the
  // lower roughness alone
  probe() {
    const { renderer } = this.o;
    if (this.o.mobile || !renderer) return;
    const room = this.boxes.find((o) => o.room?.kind === 'study') ?? this.boxes.find((o) => o.room) ?? this.boxes[0];
    const [u0, u1, v0, v1] = room.b, [x, y] = this.cxy((u0 + u1) / 2, (v0 + v1) / 2);
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
    const cam = new THREE.CubeCamera(0.1, 120, rt);
    cam.position.set(x, this.h0 + 1.5, -y);
    const tm = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;                 // (the scene's own linear light: tone-mapped once, by post)
    cam.update(renderer, this.scene);
    renderer.toneMapping = tm;
    for (const [k, i] of [['wood', 0.9], ['woodWorn', 0.6], ['woodLight', 0.5], ['floor', 0.22], ['terrazzo', 0.3], ['laminate', 0.4]]) {
      const m = this.M[k];
      if (!m) continue;
      m.envMap = rt.texture;
      m.envMapIntensity = i;
      m.needsUpdate = true;
    }
    this.rt = rt;
  }
  // a material of the room reading the shade map by where it is (mode: FLOOR, WALL, CEIL, THING)
  shade(m, mode) {
    const U = this.shadeU;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvPW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPW; uniform sampler2D uShade; uniform vec4 uFrame; uniform vec2 uSize, uH;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 dd = vec2(vPW.x - uFrame.x, -vPW.z - uFrame.y);
          vec4 sh4 = texture2D(uShade, vec2(dd.x * uFrame.z + dd.y * uFrame.w, -dd.x * uFrame.w + dd.y * uFrame.z) / uSize);
          float hh = vPW.y - uH.x;
          float shadeK = ${{
            FLOOR: 'sh4.r * 2.0',
            WALL: 'sh4.g * 2.0 * (1.0 - 0.38 * exp(-max(hh, 0.0) / 0.22)) * (1.0 - 0.3 * smoothstep(uH.y - 1.0, uH.y, hh))',
            CEIL: '0.34 + 1.5 * sh4.b',
            THING: 'sh4.g * 2.0 * mix(0.5, 1.0, smoothstep(0.0, 0.85, hh))',
          }[mode]};`)
        // (on all the light, the reflections too: a shade is a shade of the polished floor's and the desks' gloss)
        .replace('#include <opaque_fragment>', 'outgoingLight *= shadeK;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'libshade' + mode;
  }

  // ---------------------------------------------------------------- the cores: a lift and a stair
  // The stair: a flight up and a flight down side by side, rising away from the corridor; walked a few steps the
  // walker is on the next floor (update: under the fade). The ground floor's flight down (지하: not built) and the top
  // floor's flight up (옥상) are shut by a grille. The lift: a door in the side wall, a floor indicator over it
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
      // the car behind the doorway (walked into on a ride)
      this.car(uw, lv, side);
      // the two leaves: meshes of their own, sliding apart along the wall (liftDoors)
      const leaves = [-1, 1].map((e) => {
        const lb = new Builder(this.f), du = uw + side * 0.02, [va, vb] = e < 0 ? [lv - 0.55, lv - 0.003] : [lv + 0.003, lv + 0.55];
        lb.box('liftDoor', Math.min(uw + side * 0.01, du), Math.max(uw + side * 0.01, du), va, vb, h0, h0 + 2.18, 'xXyY');
        const mesh = new THREE.Mesh(lb.geometry('liftDoor'), this.M.liftDoor);
        mesh.name = 'library_liftdoor';
        this.scene.add(mesh);
        // (along +v in the world)
        const [x0, y0] = this.cxy(0, 0), [x1, y1] = this.cxy(0, 1);
        return { mesh, e, dir: new THREE.Vector3(x1 - x0, 0, -(y1 - y0)) };
      });
      // the indicator: the floors' numbers, the lift's floor lit (liftShow)
      this.plate(this.liftMat(), 'u', uw + side * 0.02, lv, h0 + 2.5, 0.16, side);
      this.lifts.push({ k, u: uw + side * 0.9, v: lv, leaves, open: 0 });
    }
    // the call button beside the door (towards the corridor)
    const bu = uw + side * 0.02, bv = LIFTS[0] - 1.0;
    b.box('metal', Math.min(uw, bu), Math.max(uw, bu), bv - 0.06, bv + 0.06, h0 + 1.0, h0 + 1.25, side > 0 ? 'X' : 'x');
    // a directory of the floors on a stand by the lifts (the 1996 list)
    this.directory(k);
  }
  // a lift's car behind the doorway in the wall u = uw (side: the hall's way, +1 +u): CAR_D deep, CAR_W wide (no photo:
  // the 1990s' usual car for about fifteen people), the wall CAR_T thick round its doorway; inside over the doors the
  // floors' numbers again (the same picture as the hall's: one count), a panel of buttons beside them
  car(uw, lv, side) {
    const b = this.b, h0 = this.h0, top = h0 + CAR_H, dz = h0 + 2.18;
    const uf = uw - side * CAR_T, ub = uw - side * (CAR_T + CAR_D), v0 = lv - CAR_W / 2, v1 = lv + CAR_W / 2;
    const [ua, uc] = [Math.min(ub, uw), Math.max(ub, uw)], [ia, ic] = [Math.min(ub, uf), Math.max(ub, uf)];
    b.floor('liftFloor', ua, uc, lv - 0.55, lv + 0.55, h0, 0.5);              // (the sill under the doorway too)
    b.floor('liftFloor', ia, ic, v0, v1, h0, 0.5);
    this.wb.floor('w', ua, uc, lv - 0.55, lv + 0.55, h0);                   // (walked: the walker stands in it on a ride)
    this.wb.floor('w', ia, ic, v0, v1, h0);
    b.ceil('liftLight', ia, ic, v0, v1, top, CAR_D);
    // the back wall (facing the doorway) and the sides (facing in): the panels' picture once over each
    b.quad('liftCar', ...(side > 0 ? [[ub, v0, h0], [ub, v1, h0], [ub, v1, top], [ub, v0, top]] : [[ub, v1, h0], [ub, v0, h0], [ub, v0, top], [ub, v1, top]]), CAR_W, CAR_H);
    b.quad('liftCar', [ic, v0, h0], [ia, v0, h0], [ia, v0, top], [ic, v0, top], CAR_D, CAR_H);
    b.quad('liftCar', [ia, v1, h0], [ic, v1, h0], [ic, v1, top], [ia, v1, top], CAR_D, CAR_H);
    // the front wall inside (facing in), each side of the doorway and over it
    for (const [a0, a1, z0] of [[v0, lv - 0.55, h0], [lv + 0.55, v1, h0], [lv - 0.55, lv + 0.55, dz]]) b.wallU('liftDoor', a0, a1, uf, z0, top, -side);
    // the doorway's sides and head through the wall
    const [ra, rc] = [Math.min(uf, uw), Math.max(uf, uw)];
    b.wallV('liftDoor', ra, rc, lv - 0.55, h0, dz, 1);
    b.wallV('liftDoor', ra, rc, lv + 0.55, h0, dz, -1);
    b.ceil('liftDoor', ra, rc, lv - 0.55, lv + 0.55, dz);
    // (to the camera behind the walker: a face across the doorway, so that it stays in the hall)
    b.wallU('liftClip', lv - 0.55, lv + 0.55, uw, h0, dz, side);
    this.plate(this.liftMat(), 'u', uf - side * 0.005, lv, h0 + 2.29, 0.13, -side);
    this.plate(this.liftPanel(), 'u', uf - side * 0.005, lv + 0.55 + 0.12, h0 + 1.25, 0.42, -side);
  }
  // the buttons in the car: the floors in two columns, 열림 · 닫힘 under them
  liftPanel() {
    if (!this.M.liftPanel) {
      this.M.liftPanel = new THREE.MeshStandardMaterial({ map: tex(canvas(96, 288, (x, w, h) => {
        x.fillStyle = '#9a9e9e'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#7e8282'; x.fillRect(4, 4, w - 8, h - 8);
        x.textAlign = 'center'; x.textBaseline = 'middle';
        const btn = (cx, cy, t) => {
          x.fillStyle = '#d8dcdc'; x.beginPath(); x.arc(cx, cy, 15, 0, Math.PI * 2); x.fill();
          x.fillStyle = '#2a2a2a'; x.font = `700 ${t.length > 1 ? 11 : 16}px ${FONT}`; x.fillText(t, cx, cy + 1);
        };
        for (let n = 1; n <= TOP_FLOOR; n++) btn(n % 2 ? 28 : 68, 210 - Math.floor((n - 1) / 2) * 44, String(n));
        btn(28, 254, '열림'); btn(68, 254, '닫힘');
      })), roughness: 0.4, metalness: 0.5 });
      this.M.liftPanel.userData.aspect = 96 / 288;
    }
    return 'liftPanel';
  }
  // the indicator over the lifts' doors: the floors' numbers, the one the car is at lit (one picture for both: they
  // go together here). liftShow(n): another floor lit
  liftMat() {
    if (!this.M.lift) {
      const c = canvas(512, 96, () => {});
      this.M.lift = new THREE.MeshBasicMaterial({ map: tex(c) });
      this.M.lift.userData.aspect = 512 / 96;
      this.liftShow(this.floor);
    }
    return 'lift';
  }
  liftShow(at) {
    const t = this.M.lift?.map;
    if (!t) return;
    const x = t.image.getContext('2d'), w = t.image.width, h = t.image.height;
    x.fillStyle = '#141414'; x.fillRect(0, 0, w, h);
    x.font = `700 56px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let n = 1; n <= TOP_FLOOR; n++) { x.fillStyle = n === at ? '#ffb43a' : '#5a5040'; x.fillText(String(n), (n - 0.5) * w / TOP_FLOOR, h / 2 + 3); }
    t.needsUpdate = true;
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

  // a desk of three seats a side along u at (cu, cv), as the 1997 photo's: the top on four square legs, an apron under
  // its edges (the front ones worn), a board down its middle under the top; the partition over the middle, a panel to
  // each seat, and the boards between the seats sloping from the partition's top down towards the sitter; a chair at
  // each seat; somebody sitting at most, books or a bag left at some (자리 잡기), a few empty. plain: an open table (no
  // partition, no boards)
  desk(cu, cv, r, plain = false) {
    const b = this.b, h0 = this.h0, L2 = DESK_L / 2, D = DESK_D, t = h0 + TOP, wood = plain ? 'laminate' : 'wood';
    b.box(wood, cu - L2, cu + L2, cv - D, cv + D, t - 0.03, t);
    if (plain) b.box('steel', cu - L2, cu + L2, cv - D, cv + D, t - 0.032, t - 0.03, 'z');
    const lg = 0.06, li = 0.03;                                           // the legs: 6 cm, 3 cm in from the corners
    for (const a of [-1, 1]) for (const e of [-1, 1]) {
      const lu = cu + a * (L2 - li - lg / 2), lv = cv + e * (D - li - lg / 2);
      b.box(plain ? 'oak' : 'wood', lu - lg / 2, lu + lg / 2, lv - lg / 2, lv + lg / 2, h0, t - 0.03, 'xXyY');
    }
    const ap = t - 0.13;                                                  // the aprons: 10 cm under the top
    for (const e of [-1, 1]) {
      const v = cv + e * (D - li - 0.01);
      b.box(plain ? 'oak' : 'woodWorn', cu - L2 + li + lg, cu + L2 - li - lg, v - 0.01, v + 0.01, ap, t - 0.03, e > 0 ? 'Yz' : 'yz');
    }
    for (const a of [-1, 1]) {
      const u = cu + a * (L2 - li - 0.01);
      b.box(plain ? 'oak' : 'wood', u - 0.01, u + 0.01, cv - D + li + lg, cv + D - li - lg, ap, t - 0.03, a > 0 ? 'Xz' : 'xz');
    }
    b.box(plain ? 'oak' : 'wood', cu - L2 + li + lg, cu + L2 - li - lg, cv - 0.01, cv + 0.01, h0 + 0.3, ap, 'yY');
    if (!plain) {
      // the partition: a panel to each seat (a hair's gap between), 42 cm over the top, a seat number over each seat
      // (the photo's small white tags)
      for (let k = 0; k < 3; k++) {
        const u0 = cu - L2 + k * SEAT + 0.004, u1 = u0 + SEAT - 0.008;
        b.box('wood', u0, u1, cv - 0.015, cv + 0.015, t, t + 0.42, 'xXyYZ');
      }
      // the boards between the seats (and at the ends): from the partition's top sloping down to 30 cm over the top
      // 45 cm out towards the sitter, then straight down
      for (let k = 0; k <= 3; k++) {
        const u = cu - L2 + k * SEAT, [u0, u1] = k === 0 ? [u, u + 0.02] : k === 3 ? [u - 0.02, u] : [u - 0.01, u + 0.01];
        for (const s of [-1, 1]) {
          const va = cv + s * 0.015, vb = cv + s * 0.45, za = t + 0.42, zb = t + 0.3;
          const side = (uu, f) => (f * s > 0 ? b.quad('wood', [uu, va, t], [uu, vb, t], [uu, vb, zb], [uu, va, za])
            : b.quad('wood', [uu, vb, t], [uu, va, t], [uu, va, za], [uu, vb, zb]));
          side(u1, 1); side(u0, -1);
          if (s > 0) b.quad('wood', [u0, va, za], [u1, va, za], [u1, vb, zb], [u0, vb, zb]);       // the sloping edge
          else b.quad('wood', [u1, va, za], [u0, va, za], [u0, vb, zb], [u1, vb, zb]);
          b.box('wood', u0, u1, Math.min(vb, vb + s * 0.001), Math.max(vb, vb + s * 0.001), t, zb, s > 0 ? 'Y' : 'y');
        }
      }
    }
    this.block(cu - L2, cu + L2, cv - D, cv + D, true);
    for (let k = 0; k < 3; k++) {
      const su = cu - L2 + (k + 0.5) * SEAT;
      for (const s of [-1, 1]) {
        if (!plain) {
          const lv = cv + s * 0.017;
          b.box('label', su - 0.04, su + 0.04, Math.min(lv, cv + s * 0.015), Math.max(lv, cv + s * 0.015), t + 0.33, t + 0.39, s > 0 ? 'Y' : 'y');
        }
        const who = r();
        const sat = who < 0.66, kept = !sat && who < 0.84;
        const sv = cv + s * (D + (sat ? CHAIR_OFF : 0.24 + r() * 0.1));
        this.chair(su, sv, s, sat ? 0 : (r() - 0.5) * 0.3);
        if (sat || kept) this.things(su, cv + s * (D * 0.55), s, r, sat, plain, sv);
        if (sat) this.seats.push({ u: su, v: sv, s, desk: [cu, cv] });
        else if (!kept && !plain) this.free.push({ u: su, v: cv + s * (D + CHAIR_OFF), s });
      }
    }
  }

  // a wooden chair at (u, v) facing the desk (towards -s along v), turned a little (rad), as the photo's: four legs
  // with rails between them low down, the back legs going on up into the back, two rails across the back
  chair(u, v, s, turn, m = 'woodLight') {
    const h0 = this.h0, w = 0.21, lw = 0.03;
    const lb = new Builder({ ...this.f });
    const [x, y] = this.cxy(u, v);
    lb.f = { x, y, z: 0, c: Math.cos(Math.atan2(this.f.s, this.f.c) + turn), s: Math.sin(Math.atan2(this.f.s, this.f.c) + turn) };
    // (in the chair's own frame: its back towards +s·v)
    lb.box(m, -w, w, -w, w, h0 + 0.42, h0 + 0.45);
    const leg = (a, c, top) => lb.box(m, a * w - (a > 0 ? lw : 0), a * w + (a < 0 ? lw : 0), c * w - (c > 0 ? lw : 0), c * w + (c < 0 ? lw : 0), h0, top, 'xXyY');
    for (const a of [-1, 1]) { leg(a, -s, h0 + 0.42); leg(a, s, h0 + 0.86); }
    // the rails low down: along the sides and across the front
    for (const a of [-1, 1]) lb.box(m, a * w - (a > 0 ? 0.02 : 0), a * w + (a < 0 ? 0.02 : 0), -w + lw, w - lw, h0 + 0.14, h0 + 0.17, 'xXZz');
    lb.box(m, -w + lw, w - lw, -s * w - 0.01, -s * w + 0.01, h0 + 0.2, h0 + 0.23, 'yYZz');
    // the back: two rails across between the back legs
    const bv = s * (w - lw / 2);
    lb.box(m, -w + lw, w - lw, bv - 0.012, bv + 0.012, h0 + 0.76, h0 + 0.85, 'yYZz');
    lb.box(m, -w + lw, w - lw, bv - 0.012, bv + 0.012, h0 + 0.58, h0 + 0.64, 'yYZz');
    this.merge(lb);
    this.col.addCircle(x, y, 0.24);
    (this.chairsAt ??= []).push([u, v, 0.22]);
  }

  // what is on a desk and round its seat (the 1997 photo; 연세춘추 2000-03-20 · 04-17: seats kept overnight by books
  // left open and a file stuck on the partition). (u, v): the seat's middle on the top, s: the sitter's side, cvh: the
  // chair's line. With somebody there: an open book or one on a book stand, books stood against the partition, a
  // pencil case, a paper cup, a bag at their feet or on the chair's back, a coat over it, a shopping bag. Kept (nobody
  // there): books open or piled, a bag on the seat, a tall box at the partition (the photo's yellow one) or a file
  // stuck on it. No words on covers or boxes (none readable in the photo)
  things(u, v, s, r, sat, plain = false, cvh = v + s * (DESK_D * 0.45 + CHAIR_OFF)) {
    const b = this.b, h0 = this.h0, z = h0 + TOP, pv = v - s * DESK_D * 0.55;            // pv: the partition's line
    const T = (k) => 'thing' + (k % 8), pick = (ks) => T(ks[Math.floor(r() * ks.length)]);
    const at = (dv) => pv + s * dv;                                                        // dv out from the partition
    const box = (m, u0, u1, d0, d1, z0, z1, f) => b.box(m, u0, u1, Math.min(at(d0), at(d1)), Math.max(at(d0), at(d1)), z0, z1, f);
    // an open book: its cover a little larger, two pages a little tilted apart
    const ob = (cu, cv, zz = z) => {
      box(pick([0, 1, 3, 5, 7]), cu - 0.22, cu + 0.22, cv - 0.15, cv + 0.15, zz, zz + 0.006);
      box('paper', cu - 0.21, cu - 0.005, cv - 0.14, cv + 0.14, zz + 0.006, zz + 0.02);
      box('paper', cu + 0.005, cu + 0.21, cv - 0.14, cv + 0.14, zz + 0.006, zz + 0.02);
    };
    // books stood up against the partition, spines to the sitter, from one end of the seat
    const row = () => {
      const n = 3 + Math.floor(r() * 6), dir = r() < 0.5 ? -1 : 1;
      let e = u - dir * 0.4;
      for (let q = 0; q < n; q++) {
        const th = 0.015 + r() * 0.03, hh = 0.19 + r() * 0.08, dd = 0.13 + r() * 0.07;
        box(pick([0, 1, 2, 3, 4, 5, 6, 7]), Math.min(e, e + dir * th), Math.max(e, e + dir * th), 0.02, 0.02 + dd, z, z + hh);
        e += dir * (th + 0.002);
      }
    };
    // a pile of books
    const pile = () => {
      let zz = z;
      for (let q = Math.floor(r() * 3) + 1; q > 0; q--) {
        const hh = 0.025 + r() * 0.03, du = (r() - 0.5) * 0.05;
        box(T(Math.floor(r() * 8)), u + 0.18 + du - 0.12, u + 0.18 + du + 0.12, 0.04, 0.22, zz, zz + hh);
        zz += hh;
      }
    };
    const cs = (r() - 0.5) * 0.4;
    if (sat) {
      if (r() < 0.15) {                                    // a book stand: a board leaning back, its foot on a ledge
        const c0 = u + cs * 0.3, d0 = 0.3, d1 = 0.12, z1 = z + 0.24;
        const A = [c0 - 0.16, at(d0), z + 0.02], B = [c0 + 0.16, at(d0), z + 0.02], C = [c0 + 0.16, at(d1), z1], D = [c0 - 0.16, at(d1), z1];
        if (s > 0) b.quad('oak', B, A, D, C); else b.quad('oak', A, B, C, D);
        box('oak', c0 - 0.16, c0 + 0.16, d0 - 0.005, d0 + 0.03, z, z + 0.035);
        const P2 = (p, k) => [p[0], p[1] + s * 0.006 * k, p[2] + 0.004 * k];
        if (s > 0) b.quad('paper', P2(B, 1), P2(A, 1), P2(D, 1), P2(C, 1)); else b.quad('paper', P2(A, 1), P2(B, 1), P2(C, 1), P2(D, 1));
      } else ob(u + cs * 0.4, 0.33);
      if (r() < 0.6) row();
      if (r() < 0.5) box(pick([0, 1, 5, 7, 2]), u + 0.22, u + 0.42, 0.42, 0.48, z, z + 0.045);          // a pencil case
      if (r() < 0.25) this.cup(u - 0.3 + r() * 0.08, at(0.12), z);
    } else {
      if (r() < 0.4) ob(u + cs * 0.4, 0.33); else pile();
      if (r() < 0.6) row();
      const k = r();
      if (!plain && k < 0.18) box(T(2), u - 0.18, u + 0.18, 0.02, 0.26, z, z + 0.5);                    // a tall box at the partition
      else if (!plain && k < 0.34) box(pick([4, 2, 6, 1]), u - 0.12, u + 0.12, 0.015, 0.03, z + 0.08, z + 0.39, s > 0 ? 'xXYZ' : 'xXyZ');   // a file stuck on the partition
      else if (k < 0.6) {                                  // a bag left on the seat
        const sv = cvh;
        b.box(pick([5, 1, 6]), u - 0.16, u + 0.16, sv - 0.1, sv + 0.1, h0 + 0.45, h0 + 0.8);
      }
      if (r() < 0.3) box(pick([0, 1, 5, 7, 2]), u + 0.22, u + 0.42, 0.42, 0.48, z, z + 0.045);
    }
    // round the chair: a bag at the feet (under the desk's edge, not in the walk behind), one hung on the chair's back,
    // a coat over it, a shopping bag on the floor beside it
    const fv = v + s * (DESK_D * 0.45 - 0.12), back = cvh + s * 0.21;
    if (sat && r() < 0.45) {
      const bu = u + (r() < 0.5 ? -1 : 1) * 0.3;
      b.box(pick([5, 1, 0, 7]), bu - 0.14, bu + 0.14, fv - 0.08, fv + 0.08, h0, h0 + 0.34);
    } else if (r() < 0.25) b.box(pick([5, 1, 6, 3]), u - 0.14, u + 0.14, Math.min(back, back + s * 0.12), Math.max(back, back + s * 0.12), h0 + 0.42, h0 + 0.76);
    if (r() < 0.18) {                                      // a coat over the back: down both its faces from the top rail
      const m = pick([5, 1, 4, 0]);
      b.box(m, u - 0.23, u + 0.23, Math.min(back - s * 0.04, back + s * 0.05), Math.max(back - s * 0.04, back + s * 0.05), h0 + 0.84, h0 + 0.89, 'xXyYZ');
      b.box(m, u - 0.23, u + 0.23, Math.min(back + s * 0.035, back + s * 0.05), Math.max(back + s * 0.035, back + s * 0.05), h0 + 0.5, h0 + 0.85, 'xXyY');
      b.box(m, u - 0.23, u + 0.23, Math.min(back - s * 0.04, back - s * 0.025), Math.max(back - s * 0.04, back - s * 0.025), h0 + 0.62, h0 + 0.85, 'xXyY');
    }
    if (r() < 0.08) {                                      // a shopping bag (the photo's green one), its handles up
      const bu = u + (r() < 0.5 ? -1 : 1) * 0.42, m = pick([3, 4, 0]);
      b.box(m, bu - 0.05, bu + 0.05, fv - 0.13, fv + 0.13, h0, h0 + 0.3);
      for (const e of [-0.06, 0.06]) b.box(m, bu - 0.004, bu + 0.004, fv + e - 0.03, fv + e + 0.03, h0 + 0.3, h0 + 0.38, 'xX');
    }
  }
  // a paper cup on a top at z: a six-sided cup 9 cm high, narrower at its foot, its coffee showing
  cup(u, v, z) {
    const b = this.b, n = 6, r0 = 0.028, r1 = 0.036, h = 0.09;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
      b.quad('paper', [u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), z], [u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), z],
        [u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), z + h], [u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), z + h]);
    }
    const top = Array.from({ length: n }, (_, k) => [u + r1 * 0.92 * Math.cos((k / n) * Math.PI * 2), v + r1 * 0.92 * Math.sin((k / n) * Math.PI * 2), z + h - 0.012]);
    for (let k = 1; k + 1 < n; k++) b.quad('thing6', top[0], top[k], top[k + 1], top[k + 1]);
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
  // the lobby: inside the main door the 출입조사대 (1997: staff at a desk looked at each pass -- 연세춘추 1997-09-01 8면;
  // the ID-card gates were only to come in December, 12-01 19면): a desk either side of the way in, rails from them to
  // the walls so that everyone goes by them; the card catalogue's cabinets beyond (1996: 로비에 카드목록). Where the
  // desks stood and how they looked is not known: a guess
  lobby(room, r) {
    const b = this.b, h0 = this.h0, [u0, u1] = room.boxes[0];
    const gv = this.GV = 11.0, way = 2.4, g0 = L / 2 - way / 2, g1 = L / 2 + way / 2;
    // the desks: a top on a front panel, facing the way (their staff behind, on the far side of the way's edge)
    for (const [a, e, s] of [[g0 - 2.2, g0, -1], [g1, g1 + 2.2, 1]]) {
      b.box('oak', a, e, gv - 0.35, gv + 0.35, h0, h0 + 0.74);
      b.box('laminate', a - 0.03, e + 0.03, gv - 0.4, gv + 0.4, h0 + 0.74, h0 + 0.77);
      this.block(a, e, gv - 0.35, gv + 0.35, true);
      const su = s < 0 ? a + 0.7 : e - 0.7;
      this.chair(su, gv + 0.75, 1, 0);
      this.stands.push({ u: s < 0 ? e - 0.45 : a + 0.45, v: gv + 0.75, du: -s, dv: 0, staff: true });
      b.box('paper', su - 0.2, su + 0.2, gv - 0.1, gv + 0.18, h0 + 0.77, h0 + 0.79);          // a register open on it
    }
    const rail = (a, e) => {
      b.box('metal', a, e, gv - 0.03, gv + 0.03, h0 + 0.95, h0 + 1.0);
      for (let u = a; u <= e; u += 1.0) b.box('metal', u - 0.025, u + 0.025, gv - 0.025, gv + 0.025, h0, h0 + 0.95, 'xXyY');
      this.block(a, e, gv - 0.05, gv + 0.05);
    };
    rail(u0, g0 - 2.2);
    rail(g1 + 2.2, u1);
    this.checkWay = [g0, g1];
    this.keep.push([g0 - 2.5, g1 + 2.5, gv - 2.0, gv + 2.0], [L / 2 - 3, L / 2 + 3, IN, gv]);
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
    this.sound97?.update(dt, player);
    if (this.sitting) {
      const walk = [...(player.keys ?? [])].some((k) => /^(Key[WASD]|Arrow(Up|Down))$/.test(k));
      if (walk && !this.sitKeys) this.standUp(player);                        // (a key to walk: up again)
      else { this.sitKeys = walk; this.sitView(player); }
    }
    if (this.ride?.fired && !this.switching) { this.ride = null; this.release(player); player.enabled = true; }    // (the switch failed: on this floor still)
    if (this.book) this.bookStep(dt);
    if (this.ride && !this.switching) this.rideStep(dt, player);
    if (this.landing) this.landStep(dt, player);
    if (this.arrive != null && (this.arrive -= dt) < 1.2) {              // come by lift: its doors shut behind
      const q = this.lifts.find((l) => l.k === this.where[0]);
      if (q) this.doorsTo(q, Math.max(0, this.arrive / 1.2));
      if (this.arrive <= 0) this.arrive = null;
    }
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
      if (this.backCam && (this.backT = (this.backT ?? 2) - dt) < 0) {      // (more of the campus come in: the view again)
        this.backT = 2;
        if (this.mainCount() !== this.backN) this.renderBack();
      }
      if (v > IN + 3) this.outArmed = true;
      if (this.outArmed && v < IN + 1.1 && Math.abs(u - L / 2) < 2.6) { this.outArmed = false; this.switching = true; this.onLeave?.(); return; }
      this.updateCheck(u, v, h);
    }
    // a walker running by the seats: the near ones look up (and back down a few seconds later)
    const ran = Math.abs(player.speed) > 3.4;
    for (const p of this.people) {
      p.a.mixer.update(dt);
      if (!p.seat) continue;
      if (ran && Math.hypot(p.a.holder.position.x - player.pos.x, p.a.holder.position.z - player.pos.z) < 5) p.lookT = 2.5 + Math.random();
      p.lookT = Math.max(0, (p.lookT ?? 0) - dt);
      p.look += ((p.lookT > 0 ? 1 : 0) - p.look) * Math.min(1, dt * 4);
      if (p.look < 0.01) p.look = 0;
      this.posture(p);
    }
    for (const w of this.walking) this.stepWalker(w, dt);
  }
  // going in past the 출입조사대: the pass shown (the spring term's 도서출입대출증; from September the ID card that is
  // the student card too: 연세춘추 1997-09-01 1면)
  updateCheck(u, v, h) {
    if (!this.checkWay || Math.abs(h) > 0.6) return;
    const [a, e] = this.checkWay, side = v < this.GV ? -1 : 1, was = this.checkSide;
    this.checkSide = side;
    if (was === -1 && side === 1 && u > a - 0.3 && u < e + 0.3 && this.t - (this.cardSaid ?? -9) > 6) {
      this.cardSaid = this.t;
      const late = this.season === 'september' || this.season === 'autumn';
      this.say?.(late ? '출입조사대에서 학생증(ID카드)을 보여 주고 들어가요' : '출입조사대에서 도서출입대출증을 보여 주고 들어가요');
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
  // ---------------------------------------------------------------- the book at the seat
  // Out of the bag onto the desk in front of the sitter (0 - 0.6 s, up from the lap), then opened at the contents
  // (0.8 - 1.4 s). Two halves on a spine: the right a block with its page on top; the left a block hinged at the
  // spine, its page on top and the cover underneath (folded over the right half: the cover up, the book shut). A
  // turned page is a leaf of its own swinging over the spine
  bookOut(q) {
    this.bookAway(true);
    const g = new THREE.Group(), [x0, y0] = this.cxy(q.u, q.v), [x1, y1] = this.cxy(q.u, q.v - q.s);
    g.rotation.y = Math.atan2(x1 - x0, -(y1 - y0));                 // (its +z away from the sitter, +x to their left)
    const edge = new THREE.MeshStandardMaterial({ color: 0xece6d6, roughness: 0.9 });
    const cover = new THREE.MeshStandardMaterial({ map: bookMap('cover'), roughness: 0.55 });
    const back = new THREE.MeshStandardMaterial({ color: 0x2c3e8a, roughness: 0.6 });
    const page = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const box = new THREE.BoxGeometry(BOOK_W, BOOK_T, BOOK_H);
    const right = page(), left = page();
    const R = new THREE.Mesh(box, [edge, edge, right, back, edge, edge]);
    R.position.set(-BOOK_W / 2, BOOK_T / 2, 0);
    const hinge = new THREE.Group();
    hinge.position.y = BOOK_T;
    const Lm = new THREE.Mesh(box, [edge, edge, left, cover, edge, edge]);
    Lm.position.set(BOOK_W / 2, -BOOK_T / 2, 0);
    hinge.add(Lm);
    hinge.rotation.z = Math.PI;                                         // (shut)
    // the leaf turned: its front lies on the right half, its back lands on the left
    const leaf = new THREE.Group(), lf = page(), lb = page();
    leaf.position.y = BOOK_T + 0.0008;
    leaf.add(new THREE.Mesh(new THREE.PlaneGeometry(BOOK_W, BOOK_H).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(-BOOK_W / 2, 0, 0), lf));
    leaf.add(new THREE.Mesh(new THREE.PlaneGeometry(BOOK_W, BOOK_H).rotateX(Math.PI / 2).translate(-BOOK_W / 2, 0, 0), lb));
    leaf.visible = false;
    g.add(R, hinge, leaf);
    this.scene.add(g);
    const [ex, ey] = this.cxy(q.u, q.v - q.s * (CHAIR_OFF + 0.17)), [lx, ly] = this.cxy(q.u + 0.12 * q.s, q.v - q.s * 0.05);
    this.book = { g, hinge, leaf, mats: { right, left, lf, lb }, mesh: [box, ...leaf.children.map((m) => m.geometry)], own: [edge, cover, back, right, left, lf, lb],
      t: 0, at: 0, flip: null, from: new THREE.Vector3(lx, this.h0 + 0.62, -ly), to: new THREE.Vector3(ex, this.h0 + TOP, -ey), away: false };
    g.position.copy(this.book.from);
    this.showSpread(0);
    if (!this.bookSaid) { this.bookSaid = true; this.say?.(`A Book on C 를 꺼냈어요 · ${this.o.mobile ? '화면 양옆을 눌러' : '← → 로'} 넘기고 ${this.o.mobile ? '가운데를 눌러' : 'Space 로'} 크게 봐요`, 3500); }
    // a tap on the screen's left or right half (not a drag) turns back or on
    const el = this.o.renderer?.domElement;
    if (el) {
      let down = null;
      const pd = (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
      const pu = (e) => {
        if (!down || !this.sitting || this.reading()) return;
        const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), quick = performance.now() - down.t < 350;
        down = null;
        if (!(moved < 8 && quick)) return;
        const third = (e.clientX / el.clientWidth) * 3;               // (the left third back, the right on, the middle: read)
        if (third < 1) this.bookTurn(-1); else if (third > 2) this.bookTurn(1); else this.bookRead();
      };
      // ← →: back or on, Space: the spread close up (on the key going down: a quick tap is over before a frame could
      // see it held)
      const kd = (e) => {
        if (e.repeat || !this.sitting || this.reading()) return;
        if (/^Arrow(Left|Right)$/.test(e.code)) this.bookTurn(e.code === 'ArrowRight' ? 1 : -1);
        else if (e.code === 'Space') { e.preventDefault(); this.bookRead(); }
      };
      el.addEventListener('pointerdown', pd);
      el.addEventListener('pointerup', pu);
      addEventListener('keydown', kd);
      this.book.off = () => { el.removeEventListener('pointerdown', pd); el.removeEventListener('pointerup', pu); removeEventListener('keydown', kd); };
    }
  }
  // the spread k on the open pages (a page with no picture: blank paper)
  showSpread(k) {
    const B = this.book, [l, r] = SPREADS[k];
    B.at = k;
    for (const [m, name] of [[B.mats.left, l], [B.mats.right, r]]) { m.map = name ? bookMap(name, true) : null; m.needsUpdate = true; }
  }
  bookTurn(dir) {
    const B = this.book;
    if (!B || B.away || B.flip || B.t < 1.4) return;
    const k = B.at + dir;
    if (k < 0 || k >= SPREADS.length) return;
    // forward: the right page lifts and lands on the left (the next spread's right page under it); back: the other way
    const [l0, r0] = SPREADS[B.at], [l1, r1] = SPREADS[k], set = (m, n) => { m.map = n ? bookMap(n, true) : null; m.needsUpdate = true; };
    if (dir > 0) { set(B.mats.lf, r0); set(B.mats.lb, l1); set(B.mats.right, r1); }
    else { set(B.mats.lf, r1); set(B.mats.lb, l0); set(B.mats.left, l1); }
    B.flip = { dir, k, t: 0 };
    B.leaf.rotation.z = dir > 0 ? 0 : Math.PI;
    B.leaf.visible = true;
  }
  bookStep(dt) {
    const B = this.book, e = (x) => x * x * (3 - 2 * x);
    B.t += dt * (B.away ? -2.2 : 1);
    if (B.away && B.t <= 0) { this.bookAway(true); return; }
    // up from the lap in an arc, onto the desk
    const m = e(Math.min(1, Math.max(0, B.t / 0.6)));
    B.g.position.lerpVectors(B.from, B.to, m);
    B.g.position.y += Math.sin(m * Math.PI) * 0.12;
    // open (or shut on the way back into the bag)
    B.hinge.rotation.z = Math.PI * (1 - e(Math.min(1, Math.max(0, (B.t - 0.8) / 0.6))));
    if (B.flip) {
      const f = B.flip;
      f.t += dt / 0.45;
      const a = e(Math.min(1, f.t));
      B.leaf.rotation.z = f.dir > 0 ? Math.PI * a : Math.PI * (1 - a);
      B.leaf.position.y = BOOK_T + 0.0008 + Math.sin(a * Math.PI) * 0.01;
      if (f.t >= 1) { B.leaf.visible = false; B.flip = null; this.showSpread(f.k); }
    }
  }
  // the open spread close up, in the reader the 6층 papers use (main.js read → ui.openPaper)
  reading() { return document.querySelector('#memory')?.hidden === false; }
  bookRead() {
    const B = this.book;
    if (!B || B.away || B.t < 1.4) return;
    const pages = SPREADS[B.at].filter(Boolean).map((n) => BOOK.replace('assets/', '') + n + '.jpg');
    this.read?.({ pages, src: pages[0], page: true, title: 'A Book on C 목차',
      year: `Al Kelley · Ira Pohl 원저, 김명호 역 · 한국어판 4판 · 목차 ${B.at + 1} / ${SPREADS.length}`,
      text: '앉은 자리에서 꺼내 펴 본 C 교재. 표지와 목차만 실었어요. 이 판은 2000년에 나온 책이에요.',
      credit: '자료: A Book on C 한국어판 4판(홍릉과학출판사, 2000)의 표지 · 목차 스캔' });
  }
  // put away (shut, back down to the lap, gone); now: at once
  bookAway(now = false) {
    const B = this.book;
    if (!B) return;
    if (!now) { B.away = true; B.flip = null; B.leaf.visible = false; B.t = Math.min(B.t, 1.4); return; }
    B.off?.();
    B.g.removeFromParent();
    for (const g of B.mesh) g.dispose();
    for (const m of B.own) m.dispose();
    this.book = null;
  }

  // an empty seat within reach (no books left on it): where the sitter's middle goes
  freeNear(player) {
    if (!this.free.length || Math.abs(player.pos.y - this.h0) > 0.5) return null;
    const [u, v] = this.uv(player.pos.x, -player.pos.z);
    let best = null, bd = 0.75;
    for (const q of this.free) { const d = Math.hypot(u - q.u, v - q.v); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  prompt(player, mobile) {
    const tap = mobile ? '눌러서 ' : '';
    if (this.ride || this.landing) return null;
    if (this.sitting) return mobile ? '눌러서 일어나기 · 화면 양옆을 눌러 넘기기 · 가운데를 눌러 크게 보기' : '일어나기 · ← → 책장 넘기기 · Space 크게 보기';
    if (this.liftNear(player)) return `승강기 · ${tap}층 고르기`;
    if (this.paperNear(player)) return `연세춘추 · ${tap}읽기`;
    return this.freeNear(player) ? `빈자리 · ${tap}앉기` : null;
  }
  action(player) {
    if (this.ride || this.landing) return true;
    if (this.sitting) { this.standUp(player); return true; }
    const p = !this.liftNear(player) && this.paperNear(player);
    if (p) { this.read?.(p); return !!this.read; }
    const q = this.liftNear(player);
    if (!q) {
      const f = this.freeNear(player);
      if (f) { this.sitDown(player, f); return true; }
      return false;
    }
    if (!this.pick) return false;
    const opts = [];
    for (let n = 1; n <= TOP_FLOOR; n++) if (n !== this.floor) opts.push({ label: n === 1 ? '1층 (로비)' : `${n}층`, value: n });
    this.pick('몇 층으로 갈까요?', opts).then((n) => {
      if (!n) return;
      // the ride: the doors open, the walker steps in, they shut, the numbers over them count to that floor; then the
      // floor is built anew under the black (main.js switchFloor) and the doors there open on it
      player.enabled = false;
      player.speed = 0;
      player.scripted = true;
      player.keys?.clear();
      this.ride = { q, n, t: 0, at: this.floor, phase: 'in', i: 0 };
      this.sound97?.chime(q.u, q.v);
      this.hallCam(q, player);
    });
    return true;
  }
  // The lift's ride. Away (ride): the doors open, the walker walks in and turns round, the view cut to the car's back
  // corner; the doors shut, the numbers over them (in the car as in the hall: one picture) count a floor every 0.8 s,
  // then the floor is switched (main.js switchFloor, under the black). Come (landing, on the next floor): in the car
  // the doors open, the walker walks out and turns to the corridor, the view behind the walker again; the doors shut
  // behind
  liftGeo(q) {
    const side = q.k === 'A' ? 1 : -1, uw = q.u - side * 0.9;
    return { side, uw, stand: [uw - side * (CAR_T + CAR_D * 0.45), q.v - 0.25] };
  }
  // the view from the car's back corner over the walker's shoulder: the doors and the numbers over them
  carCam(q, player) {
    const { side, uw } = this.liftGeo(q), h0 = this.h0;
    const [px, py] = this.cxy(uw - side * (CAR_T + CAR_D - 0.14), q.v + CAR_W / 2 - 0.16), [lx, ly] = this.cxy(uw + side * 0.3, q.v - 0.1);
    player.camOverride = { pos: new THREE.Vector3(px, h0 + 1.95, -py), look: new THREE.Vector3(lx, h0 + 1.5, -ly), k: 1 };
  }
  // walking in: the view glides (player.js camOverride, no k) to a still one in the hall, the doorway ahead. The camera
  // behind the walker was clipped by the wall over the doorway as the head went under it (its top 2.18 m, the camera
  // about 2.2 m up): pulled in and let out frame by frame, the view shook
  hallCam(q, player) {
    const { side, uw } = this.liftGeo(q), h0 = this.h0;
    const [px, py] = this.cxy(uw + side * 3.0, q.v + 1.1), [lx, ly] = this.cxy(uw - side * 0.6, q.v);
    player.camOverride = { pos: new THREE.Vector3(px, h0 + 1.85, -py), look: new THREE.Vector3(lx, h0 + 1.2, -ly) };
  }
  // the walker a step on to (u, v) at a walk, facing the way; true when there
  stepTo(player, dt, u, v, speed = 1.1) {
    const [x, y] = this.cxy(u, v), dx = x - player.pos.x, dz = -y - player.pos.z, d = Math.hypot(dx, dz), a = player.actor;
    if (d < 0.03) return true;
    player.heading += wrapA(Math.atan2(dx, dz) - player.heading) * Math.min(1, dt * 8);
    const st = Math.min(d, speed * dt);
    player.pos.x += (dx / d) * st;
    player.pos.z += (dz / d) * st;
    a.holder.rotation.y = player.heading;
    locomotion(a, speed);
    a.mixer.update(dt);
    return false;
  }
  // round on the spot to yaw (short steps); true when there
  turnTo(player, dt, yaw) {
    const d = wrapA(yaw - player.heading), a = player.actor;
    player.heading += Math.abs(d) < 0.04 ? d : d * Math.min(1, dt * 5);
    a.holder.rotation.y = player.heading;
    if (Math.abs(d) < 0.04) locomotion(a, 0);
    else turnStep(a);
    a.mixer.update(dt);
    return Math.abs(d) < 0.04;
  }
  stand(player, dt) { locomotion(player.actor, 0); player.actor.mixer.update(dt); }
  // the walker's own again (the view behind it straight in its place)
  release(player) {
    player.scripted = false;
    player.camOverride = null;
    player.cam.orbit = 0;
    player.cam.ready = false;
  }
  rideStep(dt, player) {
    const R = this.ride, q = R.q, { side, uw, stand } = this.liftGeo(q);
    R.t += dt;
    if (R.phase === 'in') {
      this.doorsTo(q, Math.min(1, R.t / 0.8));
      const path = [[uw + side * 0.45, q.v], stand];
      if (R.t < 0.3) this.stand(player, dt);
      else if (this.stepTo(player, dt, ...path[R.i]) && ++R.i === path.length) { R.phase = 'turn'; this.carCam(q, player); }
    } else if (R.phase === 'turn') {
      if (this.turnTo(player, dt, this.yawFor(side, 0) + Math.PI)) { R.phase = 'go'; R.t0 = R.t; }
    } else {
      this.stand(player, dt);
      const t = R.t - R.t0;
      this.doorsTo(q, Math.max(0, Math.min(1, 1 - (t - 0.2) / 0.8)));
      if (t > 1.3) {
        const steps = Math.abs(R.n - R.at), k = Math.min(steps, Math.floor((t - 1.3) / 0.8));
        this.liftShow(R.at + Math.sign(R.n - R.at) * k);
        if (k >= steps && t > 1.3 + steps * 0.8 + 0.4 && !this.switching) {
          this.switching = R.fired = true;
          this.onFloor?.(R.n, `${q.k}-lift`);
        }
      }
    }
  }
  landStep(dt, player) {
    const G = this.landing, q = G.q, { side, uw, stand } = this.liftGeo(q);
    if (G.t === 0) {
      // (set down in the car by start(): else, a note's spot, nothing to do but have the doors shut)
      const [x, y] = this.cxy(...stand);
      if (Math.hypot(player.pos.x - x, player.pos.z + y) > 0.5) { this.landing = null; return; }
      player.scripted = true;
      player.heading = this.yawFor(side, 0) + Math.PI;           // (player.teleport's yaw + π)
      player.actor.holder.rotation.y = player.heading;
      this.carCam(q, player);
      this.doorsTo(q, 0);
      G.i = 0;
    }
    G.t += dt;
    if (G.t > 0.25 && !G.chimed) { G.chimed = true; this.sound97?.chime(q.u, q.v); }
    this.doorsTo(q, Math.max(0, Math.min(1, (G.t - 0.4) / 0.8)));
    const path = [[uw + side * 0.5, q.v], [uw + side * 1.0, q.v - 0.5]];
    if (G.t < 1.0) this.stand(player, dt);
    else if (G.i < path.length) { if (this.stepTo(player, dt, ...path[G.i])) G.i++; }
    else if (this.turnTo(player, dt, this.yawFor(0, -1) + Math.PI)) {
      this.landing = null;
      this.release(player);
      this.arrive = 1.8;                               // (the doors shut behind: update)
    }
  }
  // a lift's doors w of the way open
  doorsTo(q, w) {
    q.open = w;
    for (const l of q.leaves) l.mesh.position.copy(l.dir).multiplyScalar(l.e * 0.52 * w);
  }
  // sitting down at an empty seat: the view at a sitter's eyes (the walker not drawn), turned with the drag; E or a
  // key to walk gets up
  sitDown(player, q) {
    this.sitting = { q, fpv: player.fpv };
    const [x, y] = this.cxy(q.u, q.v);
    player.scripted = true;
    player.hideBody = true;
    player.speed = 0;
    player.pos.set(x, this.h0, -y);
    player.heading = this.yawFor(0, -q.s);
    player.cam.orbit = 0;
    player.keys?.clear();
    this.sitKeys = false;
    this.bookOut(q);
  }
  standUp(player) {
    const q = this.sitting.q;
    this.sitting = null;
    this.bookAway();
    player.scripted = false;
    player.hideBody = false;
    const [x, y] = this.cxy(q.u, q.v + q.s * 0.35);                 // (out behind the chair)
    player.teleport(x, y, player.heading + player.cam.orbit);
    player.pos.y = this.h0;
    player.cam.orbit = 0;
    player.cam.ready = false;
  }
  // the view while sitting (after the walker's own update: its camera put at the eyes)
  // (with the book open: leant in over it, 0.2 m forward and 7 cm down, looking down at the pages)
  sitView(player) {
    const cam = this.o.camera, q = this.sitting.q, B = this.book;
    const lean = B && !B.away ? Math.min(1, Math.max(0, (B.t - 0.8) / 0.6)) : 0, k = lean * lean * (3 - 2 * lean);
    const [x, y] = this.cxy(q.u, q.v - q.s * 0.2 * k), eye = this.h0 + 1.17 - 0.07 * k;
    const a = player.heading + player.cam.orbit + Math.PI, pitch = -0.55 - 0.42 * k - Math.max(-0.6, Math.min(0.9, player.cam.lift ?? 0)) * 0.5;
    cam.position.set(x, eye, -y);
    cam.lookAt(x + Math.sin(a) * Math.cos(pitch), eye + Math.sin(pitch), -y + Math.cos(a) * Math.cos(pitch));
    player.cam.set?.copy(cam.position);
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
    // pulled in at once (never behind a wall), let out again slowly: a wall's edge passing the line from the head
    // made the camera jump in and out frame by frame
    const want = hit ? Math.max(0.15, hit.distance - 0.35) : len, now = performance.now();
    const dt = Math.min(0.1, (now - (this._clipT ?? now)) / 1000);
    this._clipT = now;
    this._clipL = want < (this._clipL ?? len) ? want : this._clipL + (want - this._clipL) * (1 - Math.exp(-dt * 3));
    if (this._clipL < len - 0.005) cam.copy(head).addScaledVector(d, this._clipL);
  }

  // ---------------------------------------------------------------- people
  // The 1997 photo: the room nearly full, a student with a backpack walking down a row. The seats taken nearest where
  // the walker comes in have a person of the game's own (moving: the sit clip, a posture of the seat's own over it --
  // writing, reading, chin in hand, asleep on the desk; heads turned to a walker running by); the rest of the taken
  // seats have frozen copies of a few such people (POSE baked into a mesh: one draw a look, no bones), and a few walk
  // the rows between the desks, back and forth, a bag on their backs. The staff and the readers at shelves and papers
  // stand as before. Clothes: the game's season (the students' own looks)
  async populate() {
    const { cast } = this.o;
    if (!cast) return;
    const r = rnd(61 + this.floor), mob = this.o.mobile;
    const n = Math.min(this.seats.length, mob ? 8 : 22), m = Math.min(this.stands.length, mob ? 3 : 8);
    const [eu, ev] = this.uv(...Object.values(this.startAt()).slice(0, 2));
    const seats = this.seats.map((q) => ({ s: q, key: Math.hypot(q.u - eu, q.v - ev) * 0.5 + r() * 30 })).sort((p, q) => p.key - q.key).map((q) => q.s);
    const stands = this.stands.map((q) => ({ s: q, key: (q.staff ? 0 : 20) + r() * 30 })).sort((p, q) => p.key - q.key).map((q) => q.s);
    for (let k = 0; k < n + m; k++) {
      const sit = k < n, q = sit ? seats[k] : stands[k - n], id = STUDENTS[(k * 7 + 3 + this.floor) % STUDENTS.length];
      const a = cast.make(id, null, crowdLook(id, 500 + k + this.floor * 40));
      const [x, y] = this.cxy(q.u, q.v);
      play(a, sit ? 'sit' : 'idle', { fade: 0 });
      a.mixer.update(sit ? r() * 2 : r() * 3);
      a.holder.position.set(x, this.h0, -y);
      a.holder.rotation.y = sit ? this.yawFor(0, -q.s) + Math.PI : this.yawFor(q.du, q.dv) + Math.PI;
      const p = { a, seat: sit ? q : null };
      if (sit) {
        this.seatDown(a);
        p.pose = POSES[Math.floor(r() * POSES.length)];
        if (!q.desk) p.pose = 'upright';
        p.arms = new ArmPose(a);
        p.look = 0;
        this.posture(p);
      } else this.col.addCircle(x, y, 0.28);
      this.scene.add(a.holder);
      this.people.push(p);
      if (k % 4 === 3) await new Promise((res) => requestAnimationFrame(res));
    }
    await this.fillSeats(seats.slice(n), r);
    await this.walkers(r);
  }
  // a seated person's hips onto the chair (by where the sit clip has their thighs)
  seatDown(a) {
    a.holder.updateMatrixWorld(true);
    const legs = ['UpperLegL', 'UpperLegR'].map((q) => a.root.getObjectByName(q)).filter(Boolean);
    let hy = 0.29 * a.tall;
    if (legs.length) hy = legs.reduce((sum, q) => sum + q.getWorldPosition(_v).y, 0) / legs.length - a.holder.position.y;
    a.holder.position.y = this.h0 + 0.45 + 0.085 - hy;
  }
  // a seated person's posture over the sit clip (after the mixer, every frame): the back bent over the desk, the head
  // down to the work, the hands on the top (two-bone reach, armpose.js), one turned to a walker running by (p.look)
  posture(p) {
    const a = p.a, q = p.seat;
    // (the mixer writes a bone only when the clip's value changes: a bone left as this bent it last frame is put back
    // first, or the bends would pile up frame on frame)
    const bones = p.bones ??= SPINE.map((n) => a.root.getObjectByName(n)).filter(Boolean);
    p.st ??= new Map();
    for (const b of bones) { const st = p.st.get(b); if (st && b.quaternion.equals(st.out)) b.quaternion.copy(st.base); }
    for (const b of bones) { const st = p.st.get(b) ?? { base: new THREE.Quaternion(), out: new THREE.Quaternion() }; st.base.copy(b.quaternion); p.st.set(b, st); }
    a.root.updateMatrixWorld(true);
    this.bend(p);
    for (const b of bones) p.st.get(b).out.copy(b.quaternion);
  }
  bend(p) {
    const a = p.a, q = p.seat;
    if (!q || p.pose === 'upright') { if (p.look) this.turnHead(p); return; }
    const P = POSE[p.pose], [x0, y0] = this.cxy(q.u, q.v), [x1, y1] = this.cxy(q.u, q.v - q.s);
    const fwd = _f.set(x1 - x0, 0, -(y1 - y0)).normalize(), left = _l.set(0, 1, 0).cross(fwd).normalize();
    for (const [bn, w] of [['Abdomen', 0.3], ['Torso', 0.35], ['Chest', 0.35]]) bendWorld(a.root.getObjectByName(bn), left, P.lean * w);
    bendWorld(a.root.getObjectByName('Neck'), left, P.head * 0.4);
    bendWorld(a.root.getObjectByName('Head'), left, P.head * 0.6);
    if (P.tilt) bendWorld(a.root.getObjectByName('Head'), fwd, P.tilt);
    a.holder.updateMatrixWorld(true);
    // the desk's edge in front of the seat, and points on its top from there
    // (u: towards the sitter's right)
    const edge = this.h0 + TOP, du = (u, d) => { const [x, y] = this.cxy(q.u - u * q.s, q.v - q.s * (CHAIR_OFF + d)); return new THREE.Vector3(x, edge, -y); };
    const side = (k) => _s.copy(left).multiplyScalar(k);
    const down = _d.set(0, -1, 0);
    // the hands on the top (their wrists an arm's half-thickness over it), the elbows out to the sides more than down;
    // then an elbow still within ELBOW of the top while over the desk is lifted (the hands with it), so that no
    // forearm sinks into the top
    const hands = P.hands(du, a, fwd, left).map((h) => (h.y < edge + 0.1 ? h.add(_u.set(0, 0.028, 0)) : h));
    const poles = [side(1).addScaledVector(down, 0.35).normalize().clone(), side(-1).addScaledVector(down, 0.35).normalize().clone()];
    p.arms.apply(hands, poles, 1);
    for (let k = 0; k < 2; k++) {
      const low = ['L', 'R'].map((sd) => {
        const e = a.root.getObjectByName('LowerArm' + sd)?.getWorldPosition(_v);
        if (!e) return 0;
        const [, ev] = this.uv(e.x, -e.z), into = (q.v - ev) * q.s - CHAIR_OFF;      // (how far in over the desk's edge)
        return into > -0.02 ? Math.max(0, edge + ELBOW - e.y) : 0;
      });
      if (!low[0] && !low[1]) break;
      low.forEach((d, i) => { if (d && hands[i].y < edge + 0.1) hands[i].y += d; });
      p.arms.apply(hands, poles, 1);
    }
    if (p.look) this.turnHead(p);
  }
  // the head turned to the walker (who ran past): w of the way, as far as the neck goes
  turnHead(p) {
    const a = p.a, head = a.root.getObjectByName('Head'), me = this.o.player?.pos;
    if (!head || !me) return;
    head.getWorldPosition(_v);
    const want = Math.atan2(me.x - _v.x, me.z - _v.z), q2 = head.getWorldQuaternion(new THREE.Quaternion());
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q2), now = Math.atan2(f.x, f.z);
    let d = want - now;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    d = Math.max(-1.1, Math.min(1.1, d)) * p.look;
    bendWorld(a.root.getObjectByName('Neck'), _u.set(0, 1, 0), d * 0.45);
    bendWorld(head, _u.set(0, 1, 0), d * 0.55);
  }

  // the taken seats beyond the moving people: a few people sat down and posed, each frozen into a mesh (their far
  // model's: fewer triangles), then copied to the seats as one mesh a look
  async fillSeats(rest, r) {
    const { cast } = this.o, mob = this.o.mobile;
    rest = rest.slice(0, mob ? 40 : 200);
    if (!rest.length) return;
    const nv = Math.min(rest.length, mob ? 5 : 12), looks = [];
    for (let k = 0; k < nv; k++) {
      const id = STUDENTS[(k * 5 + 1 + this.floor * 3) % STUDENTS.length];
      const a = cast.make(id, null, crowdLook(id, 900 + k + this.floor * 40));
      play(a, 'sit', { fade: 0 });
      a.mixer.update(r() * 2);
      a.holder.position.set(0, 0, 0);
      a.holder.rotation.y = 0;
      a.holder.updateMatrixWorld(true);
      const pose = POSES[k % POSES.length], [x, y] = this.cxy(10, 10), q = { u: 10, v: 10, s: 1, desk: true };
      // posed at a seat of the hall facing -v, then taken back to the holder's frame at the origin
      a.holder.position.set(x, this.h0, -y);
      a.holder.rotation.y = this.yawFor(0, -1) + Math.PI;
      this.seatDown(a);
      a.mixer.update(0);
      this.posture({ a, seat: q, pose, arms: new ArmPose(a) });
      a.holder.updateMatrixWorld(true);
      const baked = bake(a);
      if (baked) looks.push({ ...baked, at: a.holder.matrixWorld.clone(), seats: [] });
      if (k % 3 === 2) await new Promise((res) => requestAnimationFrame(res));
    }
    if (!looks.length) return;
    rest.forEach((q, k) => looks[k % looks.length].seats.push(q));
    const toLocal = new THREE.Matrix4(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
    for (const lk of looks) {
      toLocal.copy(lk.at).invert();
      const geos = lk.seats.map((q) => {
        const [x, y] = this.cxy(q.u, q.v);
        Q.setFromAxisAngle(_u.set(0, 1, 0), this.yawFor(0, -q.s) + Math.PI);
        M.compose(_v.set(x, lk.at.elements[13], -y), Q, S).multiply(toLocal);
        return lk.geo.clone().applyMatrix4(M);
      });
      const g = mergeGeometries(geos);
      geos.forEach((q) => q.dispose());
      lk.geo.dispose();
      if (!g) continue;
      const mesh = new THREE.Mesh(g, lk.material);
      mesh.name = 'library_sitters';
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
      this.sitters.push(mesh);
    }
  }

  // a few walking the rows between the desks of the reading rooms (a deep cell's two rows of desks have a walk down
  // its middle), a bag on their backs
  async walkers(r) {
    const { cast } = this.o, rows = [];
    for (const room of this.F.rooms) {
      if (room.kind !== 'study') continue;
      for (const bx of room.boxes) {
        const vs = new Set();
        for (const c of this.cells(bx)) if (c[3] - c[2] > 5.5) vs.add(((c[2] + c[3]) / 2).toFixed(2));
        for (const v of vs) if (bx[1] - bx[0] > 8) rows.push({ v: +v, u0: bx[0] + 1.0, u1: bx[1] - 1.0 });
      }
    }
    const n = Math.min(rows.length, this.o.mobile ? 1 : 3);
    for (let k = 0; k < n; k++) {
      const row = rows[Math.floor(r() * rows.length)], id = STUDENTS[(k * 3 + 5 + this.floor) % STUDENTS.length];
      const a = cast.make(id, { type: 'backpack', color: ['#1b1b1e', '#2c3a5a', '#5a2a24'][k % 3], size: 1 }, crowdLook(id, 700 + k + this.floor * 40));
      const w = { a, row, u: row.u0 + r() * (row.u1 - row.u0), dir: r() < 0.5 ? -1 : 1, wait: 0, speed: 1.15 + r() * 0.2 };
      this.scene.add(a.holder);
      this.walking.push(w);
      this.stepWalker(w, 0);
    }
  }
  stepWalker(w, dt) {
    const me = this.o.player?.pos;
    let go = w.speed;
    if (w.wait > 0) { w.wait -= dt; go = 0; }
    else {
      const [x, y] = this.cxy(w.u + w.dir * 0.9, w.row.v);
      if (me && Math.hypot(me.x - x, -me.z - y) < 0.7) go = 0;                  // (the walker in the way: waits)
      w.u += w.dir * go * dt;
      if (w.u > w.row.u1 || w.u < w.row.u0) { w.u = Math.max(w.row.u0, Math.min(w.row.u1, w.u)); w.dir = -w.dir; w.wait = 1 + Math.random() * 3; go = 0; }
    }
    const [x, y] = this.cxy(w.u, w.row.v);
    w.a.holder.position.set(x, this.h0, -y);
    w.a.holder.rotation.y = this.yawFor(w.dir, 0) + Math.PI;
    locomotion(w.a, go);
    w.a.mixer.update(dt);
  }

  // ---------------------------------------------------------------- the walker in and out
  // where the walker comes in: inside the main door facing in; at a stair's top or foot (facing the corridor); out of
  // a lift (facing the hall)
  startAt() {
    const [k, how] = (this.where || 'door').split('-');
    let u, v, du, dv;
    if (k === 'door' || !how) { u = L / 2; v = IN + 2.2; du = 0; dv = 1; }
    else if (how === 'lift') { u = E_A - (CAR_T + CAR_D * 0.45); v = LIFTS[0] - 0.25; du = 1; dv = 0; }    // (in the car: landStep)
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
    this.sound97?.dispose();
    if (this.sitting && this.o.player) { this.o.player.scripted = false; this.o.player.hideBody = false; this.sitting = null; }
    if (this.landing?.t > 0 && this.o.player) this.release(this.o.player);     // (left mid-way out of a lift)
    this.bookAway(true);   // (left by the menu or a note while sitting)
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { for (const k of ['map', 'emissiveMap']) o.material[k]?.dispose(); o.material.dispose(); }
    });
    this.rt?.dispose();
    this.backRT?.dispose();
    this.shadeTex?.dispose();
    for (const p of [...this.people, ...this.walking]) p.a.holder.parent?.remove(p.a.holder);
  }
}
