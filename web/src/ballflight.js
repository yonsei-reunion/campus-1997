// 농구공이 날아가는 길: 대강당 앞 농구장의 두 놀이, 농구 시합(pickup.js)과 걷다가 하는 슛 · 1분 슛 게임(hoops.js)이 함께
// 쓴다. 공의 비행, 림 · 백보드에 부딪힘, 그물을 지나 들어감(stepShot)과 그 상수(중력, 공 반지름, 림 · 백보드 치수)는
// 여기 한 곳에만 둔다(ballpose.js R · G, pickuprules.js DIM 도 여기서 받음). three.js 없이 코트 좌표(x 코트 길이, y 폭,
// z 코트 위 높이, m)로만 셈한다(node 시험: test/pickup.test.js).
//
// 농구 시합의 겨냥점(aim): 림 한가운데에서 슛 줄을 따라(along, +: 뒤쪽) · 가로질러(across) 몇 cm. 들어갈 슛은 림 안쪽(조금
// 길어도 뒤 림 · 백보드에 맞고 들어감), 빗나갈 슛은 짧게 · 길게 · 옆으로. 실제로 들어가는지는 공이 날아가며 정해서,
// 들어갈 슛이 림을 돌고 나오기도 하고 빗나갈 슛이 림을 맞고 들어가기도 한다. 그래서 들어갈 슛을 고르는 확률을 그만큼
// 고쳐(makeOdds) 전체로는 shotChance(pickuprules.js)대로 들어간다.
// 1분 슛 게임의 겨냥점은 놓은 때(q)로 정한다(missOf).

export const G = 9.8;
export const BALL = 0.12;                 // 공의 반지름 (ballpose.js 는 R 로 받음)
// 림: 반지름, 고리 굵기(반지름), 높이(z), 한가운데가 코트 끝에서 들어온 거리(코트 x = ±(L/2 - in))
export const RIM = { r: 0.235, tube: 0.01, z: 3.05, in: 1.575 };
// 백보드: 앞면이 코트 끝에서 1.2 m(림 한가운데 뒤 0.375 m), 폭 1.8 m, 아래 끝 2.9 m · 위 끝 3.95 m
export const BOARD = { half: 0.9, lo: 2.9, hi: 3.95, in: 1.2 };
const E_BOARD = 0.55, E_RIM = 0.5, RIM_SLIDE = 0.85;

// 슛이 날아가는 시간(s): 높이 던져 가파르게 떨어지게(두 놀이 모두). 레이업은 0.65 ~ 0.75 s
export const flight = (d) => Math.min(2.0, 0.95 + 0.07 * d);
export const layFlight = (d) => 0.65 + 0.05 * Math.min(2, d);

// 겨냥점 하나: 들어갈 슛(made) · 빗나갈 슛. rand 는 0 ~ 1
// (레이업은 가까이서 가파르게 떨어져 조금 빗나가도 들어가므로 빗나갈 슛을 더 크게)
export function aimOf(made, kind = 'jump', rand = Math.random) {
  const u = (a, b) => a + (b - a) * rand();
  if (made) return { along: u(-0.05, 0.09), across: u(-0.05, 0.05) };
  const k = rand(), w = kind === 'layup' ? 1.5 : 1;
  if (k < 0.35) return { along: -w * u(0.14, 0.32), across: u(-0.05, 0.05) };      // 짧게: 앞 림
  if (k < 0.7) return { along: w * u(0.2, 0.42), across: u(-0.06, 0.06) };         // 길게: 뒤 림 · 백보드
  return { along: u(-0.06, 0.12), across: (rand() < 0.5 ? -1 : 1) * w * u(0.17, 0.32) };  // 옆으로
}

// 슛 줄의 단위 벡터: 쏘는 자리에서 림으로(수평), 그 왼쪽
function frame(from, h) {
  const dx = h.x - from.x, dy = h.y - from.y, d = Math.hypot(dx, dy) || 1;
  return { d, ux: dx / d, uy: dy / d, nx: -dy / d, ny: dx / d };
}

// from 에서 T 초 뒤 겨냥점에 닿는 속도. h: { x, y, z (림 높이), s (골대 쪽: +1 · -1), bx (백보드 면의 x) }
export function aimShot(from, h, aim, T) {
  const f = frame(from, h);
  const tx = h.x + f.ux * aim.along + f.nx * aim.across, ty = h.y + f.uy * aim.along + f.ny * aim.across;
  return { vx: (tx - from.x) / T, vy: (ty - from.y) / T, vz: (h.z - from.z + 0.5 * G * T * T) / T };
}

// 백보드를 맞혀 넣는 슛(레이업): 공은 백보드에서 x 쪽 빠르기만 E_BOARD 배로 줄어 튄다. 맞는 높이 · 자리가 백보드 안이
// 아니면 null
export function bankShot(from, h, aim, T) {
  const f = frame(from, h);
  const tx = h.x + f.ux * aim.along + f.nx * aim.across, ty = h.y + f.uy * aim.along + f.ny * aim.across;
  const cx = h.bx - h.s * BALL;                      // (공의 한가운데가 백보드에 닿는 x)
  const d1 = (cx - from.x) * h.s, d2 = (cx - tx) * h.s;
  if (d1 <= 0.05 || d2 <= 0) return null;
  const V = (d1 + d2 / E_BOARD) / T, t1 = d1 / V;
  const vz = (h.z - from.z + 0.5 * G * T * T) / T, vy = (ty - from.y) / T;
  const zHit = from.z + vz * t1 - 0.5 * G * t1 * t1, yHit = from.y + vy * t1;
  if (zHit < BOARD.lo + BALL || zHit > BOARD.hi - BALL || Math.abs(yHit - h.y) > BOARD.half - BALL) return null;
  return { vx: h.s * V, vy, vz, zHit };
}

// 공 b ({ x, y, z, vx, vy, vz }) 를 dt 초 움직임(잘게 나눠). 림 한가운데를 아래로 지나면 'in'. hit(kind, speed): 'rim' · 'board'
// 에 맞을 때(소리). b.touched: 림이나 백보드에 맞았는가(공격 제한 시간 · 리바운드)
export function stepShot(b, dt, h, hit = () => {}) {
  const n = Math.max(1, Math.ceil(dt / 0.004)), s = dt / n;
  for (let i = 0; i < n; i++) {
    const z0 = b.z, x0 = b.x;
    fall(b, s);
    // 백보드: 앞면을 지나 들어가면 되튐
    const cx = h.bx - h.s * BALL;
    if ((x0 - cx) * h.s <= 0 && (b.x - cx) * h.s > 0 && b.vx * h.s > 0 && Math.abs(b.y - h.y) < BOARD.half && b.z > BOARD.lo - BALL * 0.5 && b.z < BOARD.hi + BALL * 0.5) {
      b.x = cx - (b.x - cx) * E_BOARD;
      b.vx = -b.vx * E_BOARD;
      b.touched = true;
      hit('board', Math.abs(b.vx) / E_BOARD);
    }
    // 림: 고리에서 가장 가까운 점이 공을 밀어냄
    const dx = b.x - h.x, dy = b.y - h.y, dh = Math.hypot(dx, dy);
    const ex = dh > 1e-6 ? dx / dh : 1, ey = dh > 1e-6 ? dy / dh : 0;
    const px = h.x + ex * RIM.r, py = h.y + ey * RIM.r;
    let mx = b.x - px, my = b.y - py, mz = b.z - h.z;
    const dist = Math.hypot(mx, my, mz), reach = BALL + RIM.tube;
    if (dist < reach && dist > 1e-6) {
      mx /= dist; my /= dist; mz /= dist;
      const vn = b.vx * mx + b.vy * my + b.vz * mz;
      if (vn < 0) {
        b.vx -= (1 + E_RIM) * vn * mx; b.vy -= (1 + E_RIM) * vn * my; b.vz -= (1 + E_RIM) * vn * mz;
        // (고리를 따라 미끄러지는 쪽도 조금 줄어듦)
        b.vx *= RIM_SLIDE; b.vy *= RIM_SLIDE; b.vz = b.vz > 0 ? b.vz * RIM_SLIDE : b.vz;
        b.touched = true;
        if (vn < -0.4) hit('rim', -vn);
      }
      b.x = px + mx * (reach + 0.002); b.y = py + my * (reach + 0.002); b.z = h.z + mz * (reach + 0.002);
    }
    // 그물: 림 높이를 아래로, 한가운데 가까이 지나면 들어감
    if (z0 >= h.z && b.z < h.z && b.vz < 0 && Math.hypot(b.x - h.x, b.y - h.y) < RIM.r - BALL * 0.6) return 'in';
  }
  return null;
}

// 공을 중력만으로 dt 초 움직임(림 · 백보드에서 먼 공: 리바운드 · 그물을 지난 공)
export function fall(b, dt) {
  b.vz -= G * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
}

// 1분 슛 게임(hoops.js)이 공을 움직이는 간격(s): 프레임과 상관없이 늘 같아야 림 · 백보드에서 튀는 모양이 기기마다 같다
export const HOOPS_STEP = 1 / 300;

// 공이 끝날 때까지 날려 봄(시험 · 확률 맞추기): 'in' | 'out'. dt: 한 번에 움직이는 시간(stepShot 이 4 ms 넘으면 나눔)
export function simulate(from, h, v, maxT = 4, dt = 1 / 120) {
  const b = { ...from, ...v, touched: false };
  for (let t = 0; t < maxT; t += dt) {
    if (stepShot(b, dt, h) === 'in') return 'in';
    if (b.vz < 0 && b.z < h.z - 0.6) return 'out';
  }
  return 'out';
}

// 슛을 던지는 속도: 들어갈 슛(made)은 미리 날려 보고, 림 밑에 걸리거나 림을 돌고 나오면(골대 바로 밑에서 낮게 놓은
// 레이업 등) 더 높은 포물선 · 다른 길(백보드 ↔ 바로)로 다시 고름. { v, T, bank }
export function launch(from, h, aim, T, bank, made) {
  let first = null;
  for (const [bk, k] of [[bank, 1], [bank, 1.25], [!bank, 1], [!bank, 1.25], [bank, 1.5]]) {
    const TT = T * k, b = bk ? bankShot(from, h, aim, TT) : null, v = b || aimShot(from, h, aim, TT);
    first ||= { v, T: TT, bank: !!b };
    if (!made || simulate(from, h, v) === 'in') return { v, T: TT, bank: !!b };
  }
  return first;
}

// 들어갈 슛(launch 로 고른 길) · 빗나갈 슛을 실제로 날렸을 때 들어가는 비율(a · m: test/pickup.test.js 가 측정한 값). 그래서 들어갈 슛을 고르는 확률은
// (p - m) / (a - m) 으로 고쳐야 전체가 p 가 됨
export const ODDS = { jump: { a: 1, m: 0.05 }, layup: { a: 1, m: 0.1 }, bank: { a: 1, m: 0.03 } };
export function makeOdds(p, kind) {
  const o = ODDS[kind] || ODDS.jump;
  return Math.min(1, Math.max(0, (p - o.m) / (o.a - o.m)));
}

// 1분 슛 게임(hoops.js)의 겨냥점 [along, across](m): 점프 꼭대기에서 q 창 늦게(- 이르게) 놓은 슛이 d m 밖에서 림
// 한가운데를 얼마나 벗어나 떨어지나. 창 안은 들어가고, 조금 벗어나면 림에 맞고(들어가기도 함), 더 벗어나면 빗나가고
// 옆으로도 퍼진다. 이른 슛은 늦은 슛이 길어지는 것보다 덜 짧아진다(뒤 림 · 백보드가 긴 슛을 그물로 떨어뜨려서).
// sh: 2026-12-15 까지 hoops.js 에 따로 있던 비행(공 한가운데가 백보드 면까지 들어감, 림이 1 cm 더 멀리서 밀어냄)에서 이
// 비행(stepShot, hoops.js 는 HOOPS_STEP 간격)으로 오며 q · 거리마다 넣는 확률이 전과 같게 옮긴 값(들어가는 경계가 짧은 쪽
// 3 ~ 3.5 cm, 긴 쪽 1 ~ 4 cm 달라짐: test/pickup.test.js 「1분 슛 게임」)
export function missOf(q, d, rand = Math.random) {
  const a = Math.abs(q), r = () => rand() - 0.5;
  const k = q < 0 ? [-0.028, -0.2] : [0.05, 0.34];
  const sh = (q < 0 ? -(0.025 + 0.0007 * d) : 0.0036 - 0.0038 * d) * Math.min(1, a);
  if (a <= 1) return [k[0] * a + sh + 0.008 * r(), 0.02 * r()];
  return [k[0] + sh + k[1] * Math.min(4, a - 1) + 0.03 * r(), 2 * (0.015 + 0.06 * Math.min(3, a - 1) + 0.0015 * d) * r()];
}
