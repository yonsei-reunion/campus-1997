// 족구 (src/jokgu.js)의 규칙과 셈: 코트 치수, 공이 날아가고 튀고 네트에 걸리는 길, 한 랠리의 판정, 점수와 서브 차례, 찬 공의
// 겨냥과 빗나감, 컴퓨터 선수의 판단. three.js 를 읽지 않는다(web/test/jokgu.test.js 가 그대로 읽음).
//
// 규칙의 근거: reference/고증/4.5_농구장과_대강당_앞.md 「족구의 규칙」. 1990년대 학생들이 하던 규칙의 글은 찾지 못해 지금
// 규칙(대한민국족구협회 경기규칙)을 따른다. 무릎 아래와 머리만, 세 번 안에 넘기고 그 사이마다 한 번까지 튀겨도 된다, 서브는
// 엔드라인 뒤에서 손에서 놓은 공을 튀기 전에 차고 네트를 맞고 넘어가도 이어 감, 누가 서브했든 이긴 쪽이 1점, 선에 닿으면 안.
// 이 게임만의 것: 2 : 2, 11점 한 세트(10 : 10 부터 두 점 차, 길어야 15점), 한 사람이 잇달아 두 번 차지 않음, 점수를 낸 팀이 서브.
//
// 코트 좌표(m): x 코트 길이(네트 0, 우리 팀은 x < 0, 상대는 x > 0), y 폭(+: 화면 안쪽), z 바닥 위 높이. 공의 자리는 한가운데.
import { G } from './ballflight.js';

export { G };
export const BALL = 0.11;                 // 축구공의 반지름(족구 전용 공은 1997년 8월에야 나옴)
export const STEP = 1 / 240;              // 공의 셈 한 걸음(s): 프레임과 상관없이 같은 길
const UP_KEEP = 0.72, ALONG_KEEP = 0.8;   // 아스팔트에 튈 때 남는 빠르기(위로, 앞으로)
const TOUCH = 0.03;                       // 공이 눌리며 닿는 자리의 반지름: 선에 이만큼 걸치면 안
export const GOAL = 11, CAP = 15;         // 한 세트의 점수, 듀스가 길어져도 여기서 끝
export const TOUCHES = 3;

// campus.json statues.jokgu (L · W 는 선 가운데끼리, net [아래, 위], post 옆줄에서 기둥까지)
export const courtOf = (J) => ({ half: J.L / 2, wide: J.W / 2, line: 0.05, foot: J.net[0], net: J.net[1], post: J.post });
export const COURT = courtOf({ L: 14.4, W: 6.65, net: [0.4, 1.1], post: 0.3 });

export const inside = (C, x, y) => Math.abs(x) <= C.half + C.line / 2 + TOUCH && Math.abs(y) <= C.wide + C.line / 2 + TOUCH;
export const sideOf = (x) => (x < 0 ? 0 : 1);
export const signOf = (team) => (team === 0 ? -1 : 1);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
// 가운데에 몰린 흔들림(-1 ~ 1 안팎)
export const wobble = (rand) => (rand() + rand() + rand() - 1.5) / 0.9;

// ---------------------------------------------------------------- 공
// 공을 dt 만큼 보낸다. 일어난 일마다 on(kind, at): 'bounce'(바닥), 'cross'(네트를 넘음), 'tape'(위 끝을 스치고 넘음),
// 'net'(네트에 걸려 떨어짐), 'under'(네트 밑으로), 'around'(기둥 밖으로),
// 'roll'(더 튀지 않고 구름). on 이 true 를 돌려주면 거기서 멈춘다
export function advance(b, dt, C, on = () => false) {
  b.rest = (b.rest || 0) + dt;
  while (b.rest >= STEP - 1e-9) {
    b.rest -= STEP;
    if (stepBall(b, C, on)) { b.rest = 0; return true; }
  }
  return false;
}
function stepBall(b, C, on) {
  const x0 = b.x, y0 = b.y, z0 = b.z;
  b.x += b.vx * STEP; b.y += b.vy * STEP;
  b.z += b.vz * STEP - 0.5 * G * STEP * STEP;
  b.vz -= G * STEP;
  if (x0 !== 0 && (b.x === 0 || (x0 < 0) !== (b.x < 0)) && b.x !== x0) {
    const k = x0 / (x0 - b.x), y = lerp(y0, b.y, k), z = lerp(z0, b.z, k), at = { x: 0, y, z };
    if (b.x === 0) b.x = Math.sign(b.vx) * 1e-6;
    if (Math.abs(y) > C.wide + C.post) { if (on('around', at)) return true; }
    else if (z >= C.net + BALL * 0.75) { if (on('cross', at)) return true; }
    else if (z >= C.net - 0.02) {
      // 흰 띠를 스침: 느려져 바로 너머에 떨어짐
      b.vx *= 0.42; b.vy *= 0.7; b.vz = Math.max(0.9, b.vz * 0.3);
      if (on('tape', at)) return true;
    } else if (z > C.foot - BALL * 0.6) {
      b.x = Math.sign(x0) * 0.02; b.vx *= -0.1; b.vy *= 0.35; b.vz = Math.min(0.5, b.vz * 0.4);
      if (on('net', at)) return true;
    } else if (on('under', at)) return true;
  }
  if (b.z < BALL && b.vz < 0) {
    b.z = BALL;
    b.vz = b.vz < -0.7 ? -b.vz * UP_KEEP : 0;
    b.vx *= ALONG_KEEP; b.vy *= ALONG_KEEP;
    if (b.vz > 0) { b.roll = false; if (on('bounce', { x: b.x, y: b.y, z: BALL })) return true; }
    else if (!b.roll) { b.roll = true; if (on('roll', { x: b.x, y: b.y, z: BALL })) return true; }
  }
  return false;
}

// 공이 갈 길: 1/60 s 마다 { t, x, y, z, vz, v: 빠르기, n: 이제부터 튄 횟수 }. left 번째로 튀면(더는 살릴 수 없음) 끝난다
export function predict(b, C, left = 2, T = 4) {
  const q = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz }, out = [];
  let n = 0, over = false, cross = 0;
  const on = (kind) => {
    if (kind === 'bounce') return (over = ++n >= left);
    if (kind === 'cross' || kind === 'tape') { cross = out.length; return false; }
    return (over = true);
  };
  for (let t = 0; t <= T && !over; t += 1 / 60) {
    out.push({ t, x: q.x, y: q.y, z: q.z, vz: q.vz, v: Math.hypot(q.vx, q.vy, q.vz), n });
    advance(q, 1 / 60, C, on);
  }
  out.cross = cross;
  return out;
}
// 처음 바닥에 닿는 자리(네트에 걸리면 null)
export function landing(b, C) {
  const q = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz };
  let at = null;
  advance(q, 6, C, (kind, p) => { if (kind === 'bounce' || kind === 'roll') at = p; return kind !== 'cross' && kind !== 'tape'; });
  return at;
}

// ---------------------------------------------------------------- 차 보내기
// from 에서 to(바닥)로 꼭대기가 apex(m) 인 포물선
export function lob(from, to, apex) {
  const top = Math.max(apex, from.z + 0.05), vz = Math.sqrt(2 * G * (top - from.z)), T = vz / G + Math.sqrt(2 * (top - BALL) / G);
  return { vx: (to.x - from.x) / T, vy: (to.y - from.y) / T, vz, T };
}
// 네트를 높이 over(m, 공 가운데) 이상으로 넘겨 to 에 떨어지는 가장 빠른 길: speed(m/s, 수평)부터 늦춰 가며 찾는다
export function drive(from, to, speed, over) {
  const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1e-6, k = -from.x / dx;
  for (let s = speed; s > 2; s -= 0.25) {
    const T = d / s, vz = (BALL - from.z + 0.5 * G * T * T) / T, t = T * k;
    if (!(k > 0 && k < 1) || from.z + vz * t - 0.5 * G * t * t >= over) return { vx: dx / T, vy: dy / T, vz, T };
  }
  return lob(from, to, 3.5);
}
// 찬 공의 처음 속도. shot: { kind: 'pass'(같은 편에게) | 'over'(넘겨 차기) | 'serve', to: {x, y}, apex | speed }
// q: 박자와 자리가 어긋난 정도(0 딱 맞음 … 1 많이). 어긋날수록 겨냥이 흩어지고, 넘겨 차기는 느려지고 낮게 깔려 네트에 걸린다
export const SPREAD = { pass: [0.35, 9], over: [0.35, 3], serve: [0.25, 1.1] };
export function struck(from, shot, q, C, rand = Math.random) {
  const [a, w] = SPREAD[shot.kind], r = a + w * q * q, to = { x: shot.to.x + wobble(rand) * r, y: shot.to.y + wobble(rand) * r * 0.7 };
  if (shot.kind === 'pass') return lob(from, to, Math.max(1.6, shot.apex + wobble(rand) * (0.1 + 0.9 * q)));
  // (같은 편 코트 안으로 짧아지지 않게)
  const s = Math.sign(shot.to.x);
  if (to.x * s < 0.5) to.x = 0.5 * s;
  const v = drive(from, to, shot.speed * (1 - 0.3 * q), C.net + BALL + 0.09);
  v.vz -= Math.max(0, q - 0.4) * rand() * 5;
  return v;
}

// ---------------------------------------------------------------- 한 랠리의 판정
// 까닭의 글. 진 쪽에서 본 말
export const WHY = {
  out: '아웃', twice: '두 번 튐', net: '네트를 못 넘김', under: '네트 밑으로 지나감', around: '기둥 밖으로 넘어감',
  three: '세 번 안에 못 넘김', double: '한 사람이 잇달아 두 번 참', passout: '받은 공이 코트 밖으로', serve: '서브 실패',
};
export class Rally {
  // server: 서브하는 팀(0 우리, 1 상대), id: 그 선수
  constructor(C, server, id) {
    this.C = C;
    this.side = server;                   // 공이 있는 쪽
    this.touches = 1;                     // 그쪽이 찬 횟수(서브가 첫 번)
    this.bounces = 0;                     // 마지막으로 찬 뒤(나 넘어온 뒤) 튄 횟수
    this.last = server; this.lastId = id; // 마지막으로 찬 팀 · 선수
    this.server = server;
    this.serving = true;                  // 서브가 아직 넘어가지 않음
    this.crossed = 0;                     // 네트를 넘은 횟수
    this.over = null;                     // { winner, why, by: 마지막으로 찬 선수 }
  }
  lose(team, why) { return this.over || (this.over = { winner: 1 - team, why, by: this.lastId, last: this.last }); }
  // 이 선수가 지금 차도 되는가(제 쪽에 온 공이고, 바로 앞에 찬 사람이 아님)
  may(team, id) { return !this.over && !this.serving && team === this.side && this.touches < TOUCHES && !(this.last === team && this.lastId === id); }
  touch(team, id) {
    if (this.over) return this.over;
    if (this.serving) return this.lose(this.server, 'serve');
    if (team !== this.side) return null;                    // (아직 넘어오지 않은 공은 건드리지 못함)
    if (this.last === team && this.lastId === id) return this.lose(team, 'double');
    if (++this.touches > TOUCHES) return this.lose(team, 'three');
    this.bounces = 0;
    this.last = team; this.lastId = id;
    return null;
  }
  // advance() 의 일
  on(kind, at) {
    if (this.over) return this.over;
    const T = this.side;
    if (kind === 'cross' || kind === 'tape') {
      this.side = 1 - T; this.touches = 0; this.bounces = 0; this.serving = false; this.crossed++;
      return null;
    }
    if (kind === 'around' || kind === 'under') return this.lose(T, this.serving ? 'serve' : kind);
    if (kind === 'net') { this.netted = true; return null; }          // (제 쪽에 떨어지기 전에 더 찰 수 있음)
    if (kind === 'roll') this.bounces = 1;                            // (구르는 공은 두 번째로 튄 것과 같음)
    else if (kind !== 'bounce') return null;
    if (this.last === T) {
      // 제 편이 찬 공이 제 쪽에 튐: 같은 편에게 보낸 공
      if (this.serving) return this.lose(T, 'serve');
      if (this.touches >= TOUCHES) return this.lose(T, this.netted ? 'net' : 'three');
      if (!inside(this.C, at.x, at.y)) return this.lose(T, 'passout');
    } else if (this.bounces === 0 && !inside(this.C, at.x, at.y)) return this.lose(this.last, this.crossed === 1 ? 'serve' : 'out');
    if (++this.bounces >= 2) return this.lose(T, this.netted && this.last === T ? 'net' : 'twice');
    return null;
  }
  // 이제부터 몇 번째 바운드에서 끝나는가(predict 의 left)
  left() { return this.last === this.side && this.touches >= TOUCHES ? 1 : 2 - this.bounces; }
}

// ---------------------------------------------------------------- 점수 · 서브 차례
export function winnerOf(score, goal = GOAL, cap = CAP) {
  const [a, b] = score, hi = Math.max(a, b);
  return (hi >= goal && Math.abs(a - b) >= 2) || hi >= cap ? (a > b ? 0 : 1) : -1;
}
// 세트 포인트인 팀(-1: 없음)
export const pointFor = (score) => [0, 1].find((t) => winnerOf([score[0] + (t === 0), score[1] + (t === 1)]) === t) ?? -1;
// 점수를 낸 팀이 서브. 서브권을 되찾으면 다른 사람이 찬다. turn: [팀 0 의 서브할 사람, 팀 1 의] (0 · 1)
export function nextServe(serve, winner) {
  const turn = [...serve.turn];
  if (winner !== serve.team) turn[winner] = 1 - turn[winner];
  return { team: winner, turn };
}

// ---------------------------------------------------------------- 공을 만나는 자리
// 발은 무릎 높이 안팎이 받기에 가장 좋고(best), 넘겨 찰 때는 다리를 높이 들어 가슴 앞까지(KICK: 네트보다 높이 떠야 곧게 감),
// 그 위로 가슴 · 목에 오는 공은 받지 못함, 머리는 이마 높이(뛰면 더 위).
// 다리를 들어 닿는 높이(FOOT.hi)와 머리의 높이(HEAD)는 키가 TALL 인 사람의 것이고, 다른 키는 그 비로 맞춘다(h: 선 키, m).
// 전에는 누구나 같아서 1.60 m 인 여자 선수가 2.12 m 의 공까지 0.55 m 를 뛰어 머리로 받았다(남자는 0.39 m 까지)
export const FOOT = { lo: 0.13, hi: 1.38, best: 0.5 }, HEAD = { lo: 1.5, hi: 2.12, best: 1.72 };
export const KICK = 1.2, TALL = 1.765;
export function partOf(z, h = TALL) {
  const k = h / TALL;
  return z >= FOOT.lo && z <= FOOT.hi * k ? 'foot' : z >= HEAD.lo * k && z <= HEAD.hi * k ? 'head' : null;
}
// 머리로 받을 때 뛰어오르는 높이(m)
export const jumpOf = (z, h = TALL) => Math.max(0, z - 0.98 * h);
// 그 높이에서 차기가 얼마나 불편한가(0 편함, Infinity 못 참). best: 발로 차기 좋은 높이(넘겨 차기 KICK 은
// 높이 떴을 때가 좋고, 머리로 내리꽂을 수 있으면 더 좋음)
export function awkward(z, best = FOOT.best, h = TALL) {
  const p = partOf(z, h), k = h / TALL;
  return p === 'foot' ? Math.abs(z - best) : p !== 'head' ? Infinity : best === KICK ? (HEAD.hi * k - z) * 0.6 : 0.35 + Math.abs(z - HEAD.best * k);
}
// 그 높이의 공에 발 · 머리를 대기까지 적어도 걸리는 시간(s): 발은 10 m/s 쯤으로 들어 올리고, 머리는 뛰어올라야 함
export const soonest = (z, h = TALL) => 0.06 + (partOf(z, h) === 'head' ? 0.35 * jumpOf(z, h) : Math.max(0, z - 0.45) / 10);
// 길 samples 에서 지금 p { x, y, h } 에 선 사람이 [t0, t1] 안에 차기 가장 좋은 때. reach: 한 걸음 내디뎌 닿는 거리,
// now: 차기를 시작하는 때(주면 그때부터 soonest 안에 닿지 못하는 높이는 뺌)
export const REACH = 1.0;
export function contactNear(samples, p, t0, t1, best = FOOT.best, reach = REACH, now = null) {
  let hit = null;
  for (const s of samples) {
    if (s.t < t0 || s.t > t1) continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d > reach || (now !== null && s.t - now < soonest(s.z, p.h) - 1e-9)) continue;
    const c = awkward(s.z, best, p.h) + Math.max(0, d - 0.45) * 0.9;
    if (c < Infinity && (!hit || c < hit.c)) hit = { ...s, d, c, part: partOf(s.z, p.h) };
  }
  return hit;
}
// 그 사람(p { x, y, h })이 뛰어가 차기 가장 좋은 때와 자리. team 은 제 쪽(네트를 넘지 못함), delay: 움직이기까지의 틈(s)
export function meet(samples, p, team, C, speed, { delay = 0, best = FOOT.best, early = 0.12 } = {}) {
  const s0 = signOf(team);
  let hit = null;
  for (const s of samples) {
    if (s.x * s0 < 0.15 || s.x * s0 > C.half + 3.2 || Math.abs(s.y) > C.wide + 2.2) continue;
    const need = Math.max(0, Math.hypot(s.x - p.x, s.y - p.y) - 0.5), have = speed * Math.max(0, s.t - delay);
    if (need > have || s.t < 0.12) continue;
    const c = awkward(s.z, best, p.h) + early * s.t * (best === KICK ? 0.3 : 1) + (have - need < 0.4 ? 0.25 : 0);
    if (c < Infinity && (!hit || c < hit.c)) hit = { ...s, c, part: partOf(s.z, p.h) };
  }
  return hit;
}

// 받기 어려운 공: 빠른 공, 겨우 따라잡은 공(need 달려갈 거리 / have 달릴 수 있는 거리). 어긋남(q)에 더한다
export const strain = (m, need = 0, have = 1) => clamp((m.v - 5.5) / 12, 0, 0.7) + clamp((need / Math.max(have, 0.01) - 0.55) * 0.8, 0, 0.36);

// ---------------------------------------------------------------- 컴퓨터 선수
// 난이도(상대 팀): run 달리기(m/s), wait 공이 떠난 뒤 움직이기까지(s), err 박자 · 자리의 어긋남(표준 편차쯤), kick 넘겨 차기의
// 빠르기(m/s), serve 서브의 빠르기, edge 선에서 얼마나 안쪽을 겨냥하는가(m), eye 가장 빈 곳을 고를 확률, help 내 박자가 어긋난 것을
// 얼마나 치는가. 같은 편은 늘 MATE. 게임 안에서 컴퓨터 넷이 둔 세트(난이도마다 여덟): 한 세트 4 ~ 5분, 우리 팀이 이김 88 · 50 · 25 %
export const LEVELS = {
  easy: { name: '쉬움', run: 3.0, wait: 0.42, err: 0.78, kick: 9.5, serve: 8.5, edge: 1.5, eye: 0.25, help: 0.6 },
  normal: { name: '보통', run: 3.5, wait: 0.32, err: 0.66, kick: 12, serve: 10, edge: 1.0, eye: 0.6, help: 0.85 },
  hard: { name: '어려움', run: 4.1, wait: 0.22, err: 0.56, kick: 14.5, serve: 11.5, edge: 0.75, eye: 0.9, help: 1 },
};
export const MATE = { name: '우리 팀', run: 3.6, wait: 0.3, err: 0.66, kick: 12, serve: 10, edge: 0.9, eye: 0.6 };
// 이번 차기의 어긋남(struck 의 q). m: 공을 만나는 때(meet)
export const missOf = (L, m = null, rand = Math.random) => clamp(Math.abs(wobble(rand)) * L.err * 1.6 + (m ? strain(m, m.need, m.have) : 0), 0, 1);

// 상대 코트의 겨냥할 곳: 상대 둘(others)에게서 먼 곳. eye 의 확률로 가장 먼 곳, 아니면 아무 데나
export function openSpot(team, others, L, C, rand = Math.random) {
  const s = -signOf(team), list = [];
  for (const d of [0.3, 0.55, 0.8, 1]) for (const w of [-1, -0.5, 0, 0.5, 1]) {
    const x = s * lerp(1.6, C.half - L.edge, d), y = w * (C.wide - L.edge * 0.8);
    list.push({ x, y, far: Math.min(...others.map((p) => Math.hypot(p.x - x, p.y - y))) });
  }
  if (rand() >= L.eye) return list[Math.floor(rand() * list.length)];
  return list.reduce((a, b) => (b.far > a.far ? b : a));
}
// 찰 때 무엇을 할까. n: 이번이 몇 번째로 차는 것인가(1 ~ 3), from: 공을 만나는 자리, mate: 같은 편, others: 상대 둘
export function choose(team, n, from, mate, others, L, C, rand = Math.random) {
  const s = signOf(team), deep = from.x * s;
  // 세 번째, 또는 두 번째인데 네트에 붙어 좋은 공: 넘겨 찬다
  const now = n >= TOUCHES || (n === 2 && deep < 2.6 && from.z > 0.9 && rand() < L.eye * 0.35);
  if (now) {
    const to = openSpot(team, others, L, C, rand), far = clamp((deep - 3) / 6, 0, 1);
    return { kind: 'over', to, speed: lerp(L.kick, L.kick * 0.8, far) };
  }
  return passTo(team, n, from, mate, C);
}
// 같은 편에게: 첫 번째는 네트 가까이 띄워 주고, 두 번째는 차 넘기기 좋게 더 높이 세운다(한 번 튀겨 찬다)
export function passTo(team, n, from, mate, C) {
  const s = signOf(team), y = clamp(mate.y * 0.75, -C.wide + 0.8, C.wide - 0.8);
  return n === 1 ? { kind: 'pass', to: { x: s * 2.6, y }, apex: 2.7 } : { kind: 'pass', to: { x: s * 1.5, y }, apex: 3.2 };
}
// 넘어온 공 · 같은 편이 보낸 공을 누가 찰까: 찰 수 있는 사람 가운데 편하게 닿는 쪽. players: [{ id, x, y, h, run, wait }]
export function taker(samples, players, team, C, rally, best) {
  let pick = null;
  for (const p of players) {
    if (!rally.may(team, p.id)) continue;
    const m = meet(samples, p, team, C, p.run, { delay: p.wait, best });
    const c = m ? m.c + 0.06 * Math.hypot(m.x - p.x, m.y - p.y) : 50 + Math.hypot((samples.at(-1)?.x ?? 0) - p.x, (samples.at(-1)?.y ?? 0) - p.y);
    if (!pick || c < pick.c) pick = { p, m, c };
  }
  return pick;
}

// 서브하는 자리(엔드라인 뒤, 옆줄의 연장선 안), 받는 편이 서는 자리
export const serveSpot = (team, k, C) => ({ x: signOf(team) * (C.half + 0.75), y: (k ? -1 : 1) * 1.1 });
export const homeSpot = (team, k, C) => ({ x: signOf(team) * (C.half - 1.3), y: (k ? -1 : 1) * C.wide * 0.5 });
// 누르고 있는 동안 서브의 겨냥이 네트 너머에서 엔드라인 쪽으로 갔다가 돌아온다: u 초 뒤의 거리(m, 네트에서)
export const SERVE = { near: 2.2, past: 0.7, time: 1.1 };
export function serveDepth(u, C) {
  const k = (u / SERVE.time) % 2, w = k <= 1 ? k : 2 - k;
  return lerp(SERVE.near, C.half + SERVE.past, w);
}
