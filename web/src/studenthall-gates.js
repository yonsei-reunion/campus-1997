// 학생회관의 문과 동(고증 3.3.3): 본동 · 별관 · 남쪽 낮은 동의 어느 문으로 들어가면 어느 부분이 그려지는지. main.js(문 앞에서
// 묻기 · 쪽지 구역)와 studenthall.js(안)가 함께 쓴다. 좌표는 studenthall.js 의 것: u 는 본동 북쪽 끝에서 남쪽으로, v 는
// 본동 서쪽 면(뾰족창 스크린)에서 안쪽(동쪽)으로, h 는 1층 바닥(덱) 위.
//
// - 본동 1층(part 'main'): 현관 홀 · 보람샘 · 하얀샘, 그 남쪽 남쪽 낮은 동 위층의 「맛나샘 1층」
// - 별관 2층('gorul'): 고를샘. 덱의 북쪽 끝에서 들어감
// - 별관 1층('shops'): 한일은행 연세지점, 슬기샘 · 알뜰샘. 앞마당에서 가게 문으로
// - 남쪽 낮은 동 아래층('matna'): 맛나샘(지하 식당). 앞마당에서
export const B1 = -3.5;                     // the lower floors (the forecourt's level) under the deck's
export const AW = -7.5, AS = -5.9, AN = -28.0;      // 별관: its west glass (inside), its south and north walls
export const SW = -6.3, SN = 61.1, SS = 79.5;       // 남쪽 낮은 동: its west glass (inside), the dining room's north and south walls
// at: the door's middle on the wall's outer line, n: outwards; low: at the forecourt's level. Each stands at a door of
// the model outside: the shops' the annex's own in the middle of its west face (campus.json entry), the others the
// doors blender/landmarks.py union() lays on the walls (union_door: 고를샘's at the end of the bridge from the deck,
// 맛나샘 1층's at the deck's south end, the bank's under its board, 맛나샘's in the south wing's west face)
export const UNION_GATES = [
  { gate: 'main', part: 'main', n: [0, -1], hw: 2.2, ask: '학생회관 안으로 들어가시겠습니까?', name: '학생회관' },       // (at: the head of the flight, main.js)
  { gate: 'gorul', part: 'gorul', at: [-3.3, -4.1], n: [1, 0], hw: 1.4, ask: '고를샘 안으로 들어가시겠습니까?', name: '고를샘' },
  { gate: 'matna1', part: 'main', at: [60.9, -3.8], n: [-1, 0], hw: 1.6, ask: '맛나샘 1층 안으로 들어가시겠습니까?', name: '맛나샘 1층' },
  { gate: 'bank', part: 'shops', at: [-5.6, -8.0], n: [0, -1], hw: 1.9, low: true, ask: '한일은행 연세지점 안으로 들어가시겠습니까?', name: '한일은행 연세지점' },
  { gate: 'shops', part: 'shops', at: [-14.7, -8.15], n: [0, -1], hw: 1.5, low: true, ask: '슬기샘 · 알뜰샘 안으로 들어가시겠습니까?', name: '슬기샘 · 알뜰샘' },
  { gate: 'matna', part: 'matna', at: [70.6, -6.6], n: [0, -1], hw: 1.3, low: true, ask: '맛나샘 안으로 들어가시겠습니까?', name: '맛나샘' },
];
// which part a spot (u, v, h) lies in, or null: within the walls' inner faces (a note on a wall stands 12 mm before
// it). stake: a note on a stake, which one standing outside before a wall sets up to 0.9 m behind it: by the faces one
// can walk up to (the forecourt's, the deck's ends) it counts as inside from 1 m in. East of the kitchens' walls
// (v 22.3) no walker comes; the annex's own east wall stands at v 23.3 - 24
export function unionPart(u, v, h, stake = false) {
  const m = stake ? 1.0 : 0;
  if (h > -0.9 && h < 3.0) {
    if (u > AN + m && u < AS && v > AW + m && v < 23.2) return 'gorul';
    if (u > 14.5 && u < SN && v > 1.9 && v < 24.6) return 'main';
    if (u >= SN + m && u < SS && v > SW + m && v < 24.6) return 'main';
    return null;
  }
  if (h > B1 - 0.1 && h <= -0.6) {
    if (u > AN + m && u < AS && v > AW + m && v < 25.8) return 'shops';
    if (u > SN && u < SS && v > SW + m && v < 24.6) return 'matna';
  }
  return null;
}

// 한일은행's board, drawn after 신촌지점's of June 1996 (서울연구원 52204: reference/1996_신촌로터리_한일은행_앞_외환은행_옥상에서.jpg):
// a white panel with the orange-red mark (five petals over a dark stem), a navy one with the name in white round
// letters and 「HANIL BANK」 small. x: a canvas's 2d context of w x h (8 : 1)
export const NAVY = '#1b2552';
export function bankMark(x, cx, cy, R) {
  x.fillStyle = '#e2512e';
  for (const a of [-80, -40, 0, 40, 80]) { x.save(); x.translate(cx, cy); x.rotate(a * Math.PI / 180); x.beginPath(); x.ellipse(0, -R * 0.62, R * 0.17, R * 0.36, 0, 0, 7); x.fill(); x.restore(); }
  x.fillStyle = '#2a2a30'; x.fillRect(cx - R * 0.07, cy + R * 0.02, R * 0.14, R * 0.78);
}
export function bankBoard(x, w, h, font = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif') {
  x.save(); x.scale(w / 2048, h / 256);
  x.fillStyle = '#f3f1ea'; x.fillRect(0, 0, 400, 256); bankMark(x, 200, 150, 100);
  x.fillStyle = NAVY; x.fillRect(400, 0, 1648, 256);
  x.fillStyle = '#f6f6f2'; x.textBaseline = 'middle'; x.textAlign = 'left';
  x.font = `800 176px ${font}`; [...'한일은행'].forEach((c, i) => x.fillText(c, 470 + i * 262, 134));
  x.font = `700 54px ${font}`; x.fillText('HANIL', 1560, 96); x.fillText('BANK', 1560, 162);
  x.restore();
}
