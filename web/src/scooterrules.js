// 스쿠터 태워주기(scooter.js)의 자료와 셈: 운전하는 친구와 스쿠터, 타는 사람, 코스, 스쿠터의 움직임, 승차감, 학점. three.js 를 읽지
// 않는다(npm test: web/test/scooter.test.js). 화면 · 자세는 scooter.js · scooterpose.js.
import { LEGS } from './scooterroutes.js';
import { isWoman } from './who.js';

// ---------------------------------------------------------------- 운전하는 친구: 저마다 자기 스쿠터
// 스쿠터의 성능:
//   vmax   평지 최고 속도(km/h, 둘이 탔을 때)      pull   출발할 때의 가속(m/s²)
//   brake  브레이크를 끝까지 잡은 감속(m/s²)        grip   버티는 옆 가속도(m/s²): 굽은 길을 도는 빠르기
//   turn   가장 작게 도는 반지름(m)                agile  핸들이 말을 듣는 빠르기(1/s)
//   climb  오르막에서 남는 힘(1: 평지와 같음)       soft   노면의 충격을 거르는 정도(1: 다 거름)
//   mass   스쿠터와 운전하는 친구의 무게(kg)
// 자리(모델의 틀: x 앞, z 위, m. blender/bikes.py · blender/scooters.py 와 함께 고친다):
//   seat · back  앞 · 뒤에 앉는 곳  grip  왼손 손잡이 [x, y, z]  foot · peg  앞 · 뒤 사람의 발  axles 앞 · 뒤 바퀴 축
//   spare  꼬리에 예비 바퀴가 섰나(내릴 때 다리를 그 앞으로 넘김)
export const RIDERS = [
  { id: 'p01', bike: { name: '빨간 50 cc 스쿠터', note: '가볍고 작아서 좁은 길에 강해요. 둘이 타면 오르막에서 힘이 달려요.', model: 'scooter', color: '#b3262b',
    vmax: 47, pull: 2.7, brake: 6.2, grip: 6.3, turn: 2.0, agile: 7.5, climb: 0.62, soft: 0.35, mass: 135, buzz: 1.0,
    seat: [-0.21, 0.735], back: [-0.60, 0.75], grip3: [0.17, 0.29, 0.985], foot: [0.20, 0.13, 0.302], peg: [-0.30, 0.215, 0.33], axles: [0.59, -0.57] } },
  { id: 'p04', bike: { name: '파란 100 cc 스쿠터', note: '가속이 가장 빠르고 굽은 길에서 잘 버텨요. 서스펜션이 딱딱해서 턱을 넘으면 많이 튀어요.', model: 'scooter_sport', color: '#1f3f8f',
    vmax: 61, pull: 3.7, brake: 7.0, grip: 7.0, turn: 2.6, agile: 6.0, climb: 0.85, soft: 0.1, mass: 175, buzz: 0.82,
    seat: [-0.22, 0.758], back: [-0.63, 0.828], grip3: [0.17, 0.30, 1.0], foot: [0.21, 0.13, 0.323], peg: [-0.30, 0.225, 0.352], axles: [0.63, -0.61] } },
  { id: 'p09', bike: { name: '민트색 125 cc 스쿠터', note: '최고 속도가 가장 높고 승차감이 부드러워요. 무거워서 천천히 가속하고 크게 돌아요.', model: 'scooter_classic', color: '#7fc4b0', spare: true,
    vmax: 68, pull: 2.4, brake: 5.2, grip: 5.4, turn: 3.2, agile: 4.2, climb: 0.95, soft: 0.6, mass: 195, buzz: 0.6,
    seat: [-0.22, 0.772], back: [-0.61, 0.785], grip3: [0.16, 0.30, 0.995], foot: [0.21, 0.15, 0.302], peg: [-0.30, 0.225, 0.347], axles: [0.62, -0.60] } },
];
// 고르는 창의 막대(0 ~ 1): 세 대를 서로 비교한 값
export const BARS = [
  ['최고 속도', (b) => (b.vmax - 35) / 36], ['가속', (b) => (b.pull - 1.4) / 2.5], ['오르막', (b) => (b.climb - 0.35) / 0.65],
  ['코너링', (b) => (b.grip - 4) / 3.2 * 0.6 + (3.6 - b.turn) / 1.8 * 0.4], ['승차감', (b) => 0.3 + b.soft],
];

// ---------------------------------------------------------------- 타는 친구
// mass: 몸무게(kg, 가속과 오르막에 영향), fear: 흔들릴 때 놀라는 정도(승차감이 깎이는 배율)
export const FRIENDS = [
  { id: 'p13', mass: 50, fear: 0.75, note: '빠른 걸 좋아해요. 웬만큼 흔들려도 괜찮아요.' },
  { id: 'p12', mass: 52, fear: 1.0, note: '보통이에요. 급하게 서거나 돌면 놀라요.' },
  { id: 'p06', mass: 70, fear: 1.35, note: '멀미를 잘해요. 무거워서 가속도 조금 느려져요.' },
];
export const riderOf = (id) => RIDERS.find((r) => r.id === id);
export const friendOf = (id) => FRIENDS.find((f) => f.id === id);
// 산책하던 사람이 얻어 탈 때: 고르는 셋에 없는 사람은 몸무게만 다르고 놀라는 정도는 보통이다
export const palOf = (id) => friendOf(id) ?? { id, mass: isWoman(id) ? 52 : 68, fear: 1 };
// 얻어 탈 수 있는 스쿠터: 자기 것은 뺀다(운전할 사람이 없다)
export const ridersFor = (me) => RIDERS.filter((r) => r.id !== me);

// ---------------------------------------------------------------- 코스
// legs: 이어 달리는 구간(scooterroutes.js). to: 내려 줄 곳. par: 학점의 기준 시간(s)
export const COURSES = [
  { id: 'sangdae', name: '정문에서 상대', desc: '백양로를 올라 한경길을 지나 상대신관 앞까지. 가장 짧은 코스예요.', legs: ['sangdae'], to: '상대', par: 92 },
  { id: 'sinchon-sangdae', name: '신촌 로터리에서 상대', desc: '차가 많은 신촌 거리를 지나 굴다리 밑으로 성산로를 건너고, 백양로를 올라요.', legs: ['sinchon', 'sangdae'], to: '상대', par: 138 },
  { id: 'gate-muak', name: '정문에서 무악학사', desc: '상대를 지나 고개를 넘고 헤어핀을 돌아 학사까지. 오르막과 급커브가 있어요.', legs: ['sangdae', 'muak'], to: '무악학사', par: 184 },
  { id: 'sinchon-muak', name: '신촌 로터리에서 무악학사', desc: '신촌 거리부터 캠퍼스 북쪽 끝까지. 가장 긴 코스예요.', legs: ['sinchon', 'sangdae', 'muak'], to: '무악학사', par: 230 },
];
export const courseOf = (id) => COURSES.find((c) => c.id === id);

// 구간의 선: 점, 그 점까지의 길이
export class Line {
  constructor(pts) {
    this.pts = pts;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.length = this.cum[this.cum.length - 1];
  }
  seg(s) {
    let a = 0, b = this.cum.length - 2;
    while (a < b) { const m = (a + b + 1) >> 1; if (this.cum[m] <= s) a = m; else b = m - 1; }
    return a;
  }
  // s m 간 자리와 그 방향
  at(s) {
    s = Math.min(this.length, Math.max(0, s));
    const i = this.seg(s), [ax, ay] = this.pts[i], [bx, by] = this.pts[i + 1], l = this.cum[i + 1] - this.cum[i] || 1, u = (s - this.cum[i]) / l;
    return { x: ax + (bx - ax) * u, y: ay + (by - ay) * u, dx: (bx - ax) / l, dy: (by - ay) / l };
  }
  // (x, y) 에서 가장 가까운 선 위의 자리. 지금까지 온 s 의 앞뒤 [back, fore] m 안에서만 찾는다: 길을 가로질러 건너뛰지 못한다
  near(x, y, s, back = 25, fore = 45) {
    let best = { s, off: Infinity };
    for (let i = this.seg(Math.max(0, s - back)), e = Math.min(this.length, s + fore); i < this.pts.length - 1 && this.cum[i] <= e; i++) {
      const [ax, ay] = this.pts[i], [bx, by] = this.pts[i + 1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const u = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l2)), off = Math.hypot(ax + dx * u - x, ay + dy * u - y);
      if (off < best.off) best = { s: this.cum[i] + u * Math.sqrt(l2), off };
    }
    return best;
  }
}
// 코스의 선: 구간을 이은 하나(앞 구간의 끝과 다음 구간의 처음은 같은 점)
export const lineOf = (course) => new Line(course.legs.flatMap((k, i) => (i ? LEGS[k].slice(1) : LEGS[k])));

// ---------------------------------------------------------------- 스쿠터의 움직임
const G = 9.8;
export const KMH = 3.6;
export const REVERSE = 1.4;                       // 뒤로 밀고 갈 때의 빠르기(m/s)
export const OFF_ROAD = { grass: 0.33, dirt: 0.6 };      // 포장 밖에서 나는 최고 속도의 몫
// 한 걸음. st: { v, steer, w } (v m/s, steer -1 ~ 1 왼쪽 +, w 도는 빠르기 rad/s 왼쪽 +)을 고친다.
// inp: { gas 0 ~ 1, brake 0 ~ 1, steer -1 ~ 1 }, env: { slope 오르막 +(높이 / 거리), ground 'hard' | 'dirt' | 'grass' }, load: 탄 친구의 kg
// 돌려주는 것: { ax 앞뒤 가속도, ay 옆 가속도 }
export function step(b, st, inp, env, load, dt) {
  const heavy = b.mass / (b.mass + load) * (b.mass + 55) / b.mass;        // (성능 값은 55 kg 인 친구를 태운 것)
  const rough = OFF_ROAD[env.ground] ?? 1, top = b.vmax / KMH * rough, v0 = st.v;
  // 핸들: 빠를수록 천천히 꺾인다
  const rate = b.agile / (1 + Math.abs(st.v) * 0.045);
  st.steer += (inp.steer - st.steer) * (1 - Math.exp(-dt * rate));
  const u = Math.max(-1.2, Math.min(1.2, st.v / top));
  let a = inp.gas * b.pull * heavy * (1 - Math.min(1, u * Math.abs(u)));
  a -= G * Math.max(-0.22, Math.min(0.22, env.slope)) * (1.25 - 0.75 * b.climb) * Math.min(1, Math.abs(st.v) + inp.gas);
  if (st.v > top) a -= (st.v - top) * 2.5;                                  // (잔디 · 흙으로 들어서면)
  if (!inp.gas && st.v > 0) a -= 0.55 + 0.05 * st.v;                        // (엔진 브레이크)
  if (inp.brake && st.v > 0) a -= inp.brake * b.brake * (rough < 1 ? 0.7 : 1);
  let v = st.v + a * dt;
  if (inp.brake && st.v > 0 && v < 0) v = 0;
  else if (inp.brake && !inp.gas && st.v <= 0) v = Math.max(-REVERSE, st.v - 1.6 * dt);      // 서 있으면 발로 밀어 뒤로
  else if (!inp.gas && !inp.brake && Math.abs(v) < 0.25) v = 0;
  else if (!inp.brake && st.v < 0) v = Math.min(0, st.v + 3 * dt) + (inp.gas ? inp.gas * b.pull * dt : 0);
  st.v = v;
  // 도는 빠르기: 느릴 때는 가장 작은 반지름, 빠를 때는 버티는 옆 가속도까지
  const s = Math.abs(v), lim = Math.min(s / b.turn, b.grip * (rough < 1 ? 0.7 : 1) / Math.max(s, 0.5));
  st.w = st.steer * lim * Math.sign(v || 1);
  return { ax: dt > 0 ? (v - v0) / dt : 0, ay: v * st.w };
}
// s m 앞까지의 굽이를 보고 낼 수 있는 빠르기(m/s): 시험의 자동 운전과 화면의 굽은 길 알림
export function bendSpeed(line, s, grip, ahead = 3, span = 8) {
  const a = line.at(s + ahead), b = line.at(s + ahead + span);
  const t = Math.abs(Math.atan2(a.dx * b.dy - a.dy * b.dx, a.dx * b.dx + a.dy * b.dy));
  return t < 0.02 ? Infinity : Math.sqrt(grip * span / t);
}

// 자동 운전: 선 위 조금 앞을 보고 핸들을, 앞의 굽이와 내릴 곳을 보고 빠르기를 정한다(시험, 헤드리스 확인)
// care: 버티는 힘의 얼마까지 쓰나(0 ~ 1). 돌려주는 것: step 의 inp
export function drive(b, line, st, x, y, ang, s, care = 0.62) {
  const look = 2.6 + 0.42 * Math.max(0, st.v), p = line.at(s + look), v = Math.max(st.v, 0.5);
  const a = Math.atan2(p.y - y, p.x - x) - ang, off = Math.atan2(Math.sin(a), Math.cos(a));
  const w = 2 * v * Math.sin(off) / Math.max(1, Math.hypot(p.x - x, p.y - y)), lim = Math.min(v / b.turn, b.grip / v);
  let want = b.vmax / KMH;
  for (let d = 0; d < 34; d += 2) {
    const vb = bendSpeed(line, s + d, b.grip * care, 0, 7);
    if (vb < want) want = Math.min(want, Math.sqrt(vb * vb + 2 * b.brake * care * 0.55 * d));
  }
  want = Math.min(want, Math.sqrt(2 * b.brake * care * 0.8 * Math.max(0, line.length - s - 0.6)));
  const e = want - st.v;
  return { steer: Math.max(-1, Math.min(1, w / lim)), gas: e > 0.1 ? Math.min(1, e) : 0, brake: e < -0.6 ? Math.min(1, -e / 2.5) : line.length - s < 1 ? 1 : 0 };
}

// ---------------------------------------------------------------- 승차감
// 100 에서 시작해 급정거 · 급회전 · 턱 · 부딪힘에 깎이고, 얌전히 달리면 조금씩 돌아온다
export const RIDE = { ax: 4.6, ay: 4.4, brake: 2.4, bend: 2.2, back: 0.9, kerb: 5, hit: 6, hitV: 1.9 };
export class Comfort {
  constructor(bike, friend) { this.k = 100; this.soft = bike.soft; this.fear = friend.fear; this.hits = 0; this.kerbs = 0; this.worst = null; }
  lose(d, why) { const x = d * this.fear; this.k = Math.max(0, this.k - x); this.worst = why; return x; }
  // 매 걸음: 앞뒤 · 옆 가속도
  feel(ax, ay, dt) {
    const f = Math.max(0, Math.abs(Math.min(0, ax)) - RIDE.ax), g = Math.max(0, Math.abs(ay) - RIDE.ay);
    if (f > 0) this.lose(f * RIDE.brake * dt, 'brake');
    if (g > 0) this.lose(g * RIDE.bend * dt, 'bend');
    if (!f && !g) this.k = Math.min(100, this.k + RIDE.back * dt);
  }
  // 턱(높이 m): 스쿠터가 거르는 만큼 덜
  kerb(h, v) { this.kerbs++; return this.lose(RIDE.kerb * Math.min(2, h / 0.12) * Math.min(1.3, 0.3 + v / 10) * (1 - this.soft), 'kerb'); }
  // 부딪힘(그 방향의 빠르기 m/s)
  hit(v) { this.hits++; return this.lose(RIDE.hit + v * RIDE.hitV, 'hit'); }
}

// ---------------------------------------------------------------- 학점
// 시간 60, 승차감 40. 기준 시간 안이면 시간은 만점, 두 배 가까이 걸리면 0
export const GRADES = [[95, 'A+'], [90, 'A0'], [85, 'B+'], [80, 'B0'], [75, 'C+'], [70, 'C0'], [60, 'D+'], [50, 'D0'], [-1, 'F']];
export function score(course, time, comfort) {
  const over = Math.max(0, time / course.par - 1);
  const pts = Math.round(60 * Math.max(0, 1 - over / 0.9) + 0.4 * Math.max(0, Math.min(100, comfort)));
  return { points: pts, grade: GRADES.find(([p]) => pts >= p)[1] };
}

// ---------------------------------------------------------------- 이 브라우저의 기록: { 코스 id: [{ at, time, comfort, points, grade, rider, friend }] }
export const RECORDS = 'y97-scooter-records', KEEP = 30;
// 점수가 높은 것, 같으면 빠른 것부터
export const order = (a, b) => b.points - a.points || a.time - b.time || a.at - b.at;
export function readRecords(text) {
  let all;
  try { all = JSON.parse(text || '{}'); } catch { all = {}; }
  const out = {};
  for (const c of COURSES) out[c.id] = (Array.isArray(all?.[c.id]) ? all[c.id] : []).filter((r) => r && Number.isFinite(r.points) && Number.isFinite(r.time)).sort(order);
  return out;
}
export function addRecord(all, course, rec) {
  const list = [...(all[course] || []), rec].sort(order);
  return { all: { ...all, [course]: list.slice(0, KEEP) }, rank: list.indexOf(rec) + 1, total: list.length };
}
