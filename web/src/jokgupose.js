// 족구 (jokgu.js)의 동작, 걷고 서는 클립 위에: 발 안쪽으로 받기 · 띄우기('in': 뜬 공은 발등으로), 넘겨 차기('over': 낮은 공은
// 발등으로, 뜬 공은 무릎을 들었다가 발바닥으로 밀어), 머리로 받기('head'), 서브('serve': 두 손의 공을 놓고 튀기 전에 참). 차는 발목을
// 공이 있는 곳까지 IK 로 보내고(armpose.js twoBone), 상체를 젖히고 두 팔을 벌려 균형을 잡는다.
//
// 다리가 사람처럼 굽게:
//  - 무릎은 다리의 앞쪽으로만 나간다(선 다리는 앞, 앞으로 든 다리는 위: 몸의 오른쪽 × 다리 방향). 전에는 무릎이 가는 쪽을 몸의 앞으로
//    두어, 가슴 높이의 공을 찰 때 정강이가 허벅지 앞으로 접혔다(닿을 무렵 프레임의 82 %).
//  - 뜬 공은 다리를 거의 펴고 닿는 거리에 선다(standOf). 전에는 0.46 m 뒤에 서서 다리가 110° 접혔다.
//  - 발은 정강이에서 잰 각(flex: 발끝을 내린 각, roll: 발 안쪽을 든 각)으로 돌린다. 전에는 몸의 틀에서 정한 쪽을 보게 해서
//    정강이와 발의 각이 사람의 한계(약 110°)를 넘었다(받기의 23 ~ 26 %).
//  - 버티는 발은 차기를 시작할 때 설 자리로 한 걸음 딛고 그 자리(월드)에 박힌다. 전에는 몸이 공 뒤로 옮겨 가는 동안 두 발이
//    서 있는 클립 그대로라 땅 위를 0.6 ~ 0.75 m 끌렸다.
//  - 발이 한두 프레임에 튀지 않게: 차는 발이 빼는 자리로 가는 시간과 딛는 걸음의 시간을 거리에 맞추고(VFOOT · VSTEP), 급한 차기
//    (닿기까지 0.12 s 안쪽)는 뒤로 빼지 않는다. 몸에 대한 발의 속도가 14 m/s 를 넘는 프레임: 컴퓨터 넷의 네 세트에 57 → 1.
//
// p: 게임의 선수 { a(actor), form(ballpose.js BallForm), keep(hoopspose.js ArmKeep), h(키), leg · hipH · feet0(measure) }, X: axesOf(p).
// S(한 번의 차기): { kind, t(시작한 뒤 s), tc(공에 닿는 때), side(0 왼발 · 1 오른발), ball(공에 닿는 자리, 월드 · 헛차기는 null),
// end(끝나는 때), stand(다 차고 서는 자리 { pos 월드, yaw }), jump · up(땅을 떠나는 때) · land(내려서는 때) }
import * as THREE from 'three';
import { twoBone, aimAxis } from './armpose.js';
import { BALL } from './jokgurules.js';

export const LEAD = 0.22;                 // 누른 뒤 발이 공에 닿기까지(박자가 딱 맞을 때)
export const AFTER = 0.42;                // 닿은 뒤 발이 다시 땅에 서기까지
export const DROP = { from: 1.02, at: 0.42 };         // 서브: 손을 떠나는 높이, 발등에 맞는 높이
// 차는 자리: 공이 몸 앞 f · 차는 발 쪽 r (m). 머리는 이마 앞. 뜬 공은 더 멀리(standOf)
export const AHEAD = { in: [0.4, 0.1], over: [0.46, 0.14], head: [0.17, 0], serve: [0.5, 0.12] };
const THRU = 0.13;                        // 닿은 뒤 발이 더 나아가는 동안
const REACH = 0.9;                        // 뜬 공에 닿을 때 다리를 편 정도(엉덩이 ~ 발목 / 다리 길이)
// 발이 가는 빠르기(m/s, 가운데에서 가장 빠를 때): 차는 발이 빼는 자리까지, 딛는 발의 한 걸음. 그만큼 시간을 들인다
// (전에는 뜬 공 밑으로 0.1 s 에 1 m 를, 급한 차기의 딛는 걸음은 두 프레임에 0.3 ~ 0.6 m 를 갔음)
const VFOOT = 10, VSTEP = 6;

const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const UP = new THREE.Vector3(0, 1, 0);
const V = () => new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _ax = V(), _K = V();
// 공이 얼마나 떴나(0: 무릎 아래 ~ 1: 허리 위)
const highOf = (z) => clamp((z - 0.65) / 0.45, 0, 1);

// 서 있는 지금의 다리 길이, 엉덩이 관절의 높이, 두 발의 자리와 회전(몸의 틀). 게임이 선수를 세울 때 한 번
export function measure(p) {
  const h = p.a.holder, legs = p.form.stance.legs;
  h.updateMatrixWorld(true);
  const hq = h.getWorldQuaternion(new THREE.Quaternion()).invert(), o = h.getWorldPosition(V());
  p.feet0 = legs.map((l) => ({ at: h.worldToLocal(l.foot.getWorldPosition(V())), q: hq.clone().multiply(l.foot.getWorldQuaternion(new THREE.Quaternion())) }));
  const J = legs[1].up.getWorldPosition(V()), K = legs[1].low.getWorldPosition(V()), E = legs[1].foot.getWorldPosition(V());
  p.leg = J.distanceTo(K) + K.distanceTo(E);
  p.hipH = J.y - o.y;
}
// 높이 z 의 공을 찰 때 서는 자리 [f, r]: 뜬 공은 다리를 REACH 만큼 펴고 닿는 거리
export function standOf(p, kind, z) {
  const lo = AHEAD[kind], high = kind === 'in' || kind === 'over' ? highOf(z) : 0;
  if (!high || !p.leg) return lo;
  // (닿을 때 발목은 공에서: 넘겨 차기는 0.19 m 뒤 · 0.05 m 아래, 받기는 0.12 m 뒤 · 0.17 m 아래)
  const over = kind === 'over', dz = z - (over ? 0.05 : 0.17) - p.hipH, R = REACH * p.leg;
  return [lerp(lo[0], Math.sqrt(Math.max(0.09, R * R - dz * dz)) + (over ? 0.19 : 0.12), high), lo[1]];
}
// 뛰어내린 뒤 무릎으로 받는 깊이(m): 내려선 뒤 u 초, 뛴 높이 h
export function landDrop(h, u) {
  const k = u / 0.3;
  return k <= 0 || k >= 1 ? 0 : clamp(0.3 * h, 0.04, 0.12) * (k < 0.3 ? ease(k / 0.3) : 1 - ease((k - 0.3) / 0.7));
}

// 앞 f · 위 u 로 선 발의 회전
function facing(f, u, out) {
  const z = f.clone().normalize(), x = u.clone().cross(z).normalize(), y = z.clone().cross(x);
  return out.setFromRotationMatrix(_m.makeBasis(x, y, z));
}
// 한쪽 다리를 발목이 E(월드)에 오게. w: 클립에서 이 자세까지, k: 발의 회전
// o: { out 무릎을 바깥으로 여는 몫, flex 발끝을 내린 각(rad, 0 = 정강이와 직각), roll 발 안쪽을 든 각 } 또는 { q 발의 회전(월드) }
function legTo(p, X, side, E, o, w, k) {
  const leg = p.form.stance.legs[side], shin = p.form.stance.shin[side], sd = side === 1 ? 1 : -1;
  leg.up.updateWorldMatrix(true, true);
  leg.foot.updateWorldMatrix(true, false);
  const J = leg.up.getWorldPosition(V()), K0 = leg.low.getWorldPosition(V());
  const l1 = J.distanceTo(K0), l2 = shin.length() * l1 / leg.low.position.length();
  const to = leg.foot.getWorldPosition(V()).lerp(E, w), v = to.clone().sub(J), d = v.length(), max = (l1 + l2) * 0.985;
  if (d > max) to.copy(J).addScaledVector(v, max / d);
  // 무릎이 나가는 쪽: 다리의 앞(몸의 오른쪽 × 다리 방향)과 바깥
  const pole = X.r.clone().cross(v.normalize());
  if (pole.lengthSq() < 0.04) pole.copy(X.f);
  pole.normalize().addScaledVector(X.r, sd * (o.out || 0)).normalize();
  twoBone(J, to, l1, l2, pole, _K);
  aimAxis(leg.up, _ax.copy(leg.low.position).normalize(), _K.sub(J).normalize(), w);
  leg.low.getWorldPosition(_K);
  const s = to.clone().sub(_K).normalize();
  aimAxis(leg.low, _ax.copy(shin).normalize(), s, w);
  // 발은 Root 의 자식이라 정강이를 따라오지 않는다: 자리와 회전을 따로. 발끝은 정강이의 앞(a)에서 flex 만큼 내림
  const now = leg.foot.getWorldQuaternion(new THREE.Quaternion());
  if (o.q) now.slerp(o.q, k);
  else {
    const a = pole.addScaledVector(s, -pole.dot(s)).normalize(), c = Math.cos(o.flex || 0), n = Math.sin(o.flex || 0);
    const toe = a.clone().multiplyScalar(c).addScaledVector(s, n), top = s.clone().multiplyScalar(-c).addScaledVector(a, n);
    if (o.roll) top.applyAxisAngle(toe, sd * o.roll);
    now.slerp(facing(toe, top, _q).multiply(p.feet0[side].q), k);
  }
  leg.foot.position.copy(leg.foot.parent.worldToLocal(to));
  leg.foot.quaternion.copy(leg.foot.parent.getWorldQuaternion(_q).invert().multiply(now)).normalize();
  leg.foot.updateWorldMatrix(false, true);
}

// 딛는 발: 차기를 시작할 때의 자리(P0)에서 다 차고 설 자리(P1: 서 있는 클립의 그 발)로 [t0, t1] 에 한 걸음, 그 뒤로는 그 자리에
function stepOf(p, S, i, at = S.stand) {
  const P = (S.steps ||= [null, null]);
  if (!P[i]) {
    const foot = p.form.stance.legs[i].foot, q = new THREE.Quaternion().setFromAxisAngle(UP, at.yaw);
    _m.compose(at.pos, q, p.a.holder.scale);
    P[i] = { P0: foot.getWorldPosition(V()), q0: foot.getWorldQuaternion(new THREE.Quaternion()), P1: p.feet0[i].at.clone().applyMatrix4(_m), q1: q.multiply(p.feet0[i].q) };
  }
  return P[i];
}
function stepAt(P, t, t0, t1) {
  // (먼 걸음은 t1 을 넘겨서도 이어 간다: 급한 차기는 닿은 뒤에 딛음)
  const d = P.P0.distanceTo(P.P1), u = clamp((t - t0) / Math.max(0.03, t1 - t0, 1.5 * d / VSTEP), 0, 1), k = ease(u);
  const E = P.P0.clone().lerp(P.P1, k);
  E.y += (d < 0.05 ? 0 : Math.min(0.1, 0.03 + 0.2 * d)) * Math.sin(Math.PI * u);
  return { E, q: P.q0.clone().slerp(P.q1, k) };
}
// 딛은 발까지 다리가 닿게 엉덩이를 내릴 깊이(m)
function reachDrop(p, i, E, drop) {
  const J = p.form.stance.legs[i].up.getWorldPosition(_K), L = 0.97 * p.leg, hd = Math.hypot(J.x - E.x, J.z - E.z);
  return clamp(J.y - drop - E.y - Math.sqrt(Math.max(0, L * L - hd * hd)), 0, 0.28);
}
// 발끝을 ang 만큼 내림(뛰어오른 동안)
function toesDown(p, X, i, ang) {
  const b = p.form.stance.legs[i].foot;
  b.getWorldQuaternion(_q).premultiply(_q2.setFromAxisAngle(X.r, -ang));
  b.quaternion.copy(b.parent.getWorldQuaternion(_q2).invert().multiply(_q)).normalize();
  b.updateWorldMatrix(false, true);
}

// 두 팔을 벌려 균형: 차는 발의 반대 팔은 앞 옆으로, 같은 쪽 팔은 뒤 옆으로
function balance(p, X, side, w) {
  const { arms, A } = p.form, arm = A * p.a.tall;
  if (w <= 0.01) { arms.release(); return; }
  for (const i of [0, 1]) {
    const sd = i === 1 ? 1 : -1, near = i === side, W = arms.arms[i].up.getWorldPosition(V());
    W.addScaledVector(X.r, sd * arm * (near ? 0.62 : 0.66)).addScaledVector(UP, -arm * (near ? 0.5 : 0.36)).addScaledVector(X.f, arm * (near ? -0.3 : 0.34));
    arms.applyArm(i, W, X.r.clone().multiplyScalar(sd * 0.3).addScaledVector(UP, -1).addScaledVector(X.f, -0.5), w);
  }
}

export function poseKick(p, X, S, lift = 0) {
  const { stance } = p.form, t = S.t, tc = S.tc, sd = S.side === 1 ? 1 : -1, other = 1 - S.side;
  // (돌아오는 발은 곧바로 내려오기 시작해 천천히 선다: 전에는 든 채로 0.1 s 쯤 머물렀음)
  const back = clamp((S.end - t) / Math.max(0.05, S.end - tc - THRU), 0, 1);
  const base = Math.max(tc * 0.5, Math.min(tc, 0.1)), rise = (T) => (t < tc + THRU ? ease(t / T) : back * back);
  const out = ease((S.end - t) / 0.12);                 // (딛은 발을 클립에 돌려주는 끝)
  p.form.last = null;
  if (S.kind === 'head') {
    // 뒤로 젖혔다가 이마로 밀어냄. 뛸 때는 무릎을 굽혔다 펴며 땅을 차고, 내려서며 무릎으로 받음
    const cock = ease(t / (tc * 0.75)), snap = ease((t - tc * 0.75) / (tc * 0.25 + 0.05)), w = t < tc + THRU ? 1 : ease(back);
    const jump = S.jump > 0.02, feet = [0, 1].map((i) => stepOf(p, S, i, S.gather || S.stand));
    let drop = jump ? 0.1 * Math.min(1, S.up / 0.05) * (t < S.up ? ease(t / Math.max(S.up, 0.04)) : 1 - ease((t - S.up) / 0.1)) + landDrop(S.jump, t - S.land)
      : 0.07 * cock * (1 - snap);
    // (뛰기 전에는 땅을 떠날 자리에 두 발을 모으고, 뛰지 않으면 두 발로 설 자리까지 가볍게 뜀)
    const at = feet.map((P) => stepAt(P, t, 0, jump ? S.up : tc * 0.8)), hold = jump ? 1 - ease((t - S.up) / 0.08) : out;
    if (hold > 0.01) drop += Math.min(jump ? 0.06 : 0.28, Math.max(reachDrop(p, 0, at[0].E, drop), reachDrop(p, 1, at[1].E, drop))) * hold;
    stance.apply({ lean: (-0.32 * cock + 0.56 * snap) * w, drop });
    p.a.holder.updateMatrixWorld(true);
    for (const i of [0, 1]) {
      if (hold > 0.01) legTo(p, X, i, at[i].E, { q: at[i].q }, hold, hold);
      if (lift > 0.005) toesDown(p, X, i, 0.6 * clamp(lift / 0.1, 0, 1));
    }
    balance(p, X, 1, 0.75 * rise(base));
    return;
  }
  const B = S.ball || X.o.clone().addScaledVector(X.f, 0.5).addScaledVector(UP, 0.45), z = B.y - X.o.y;
  const high = highOf(z), over = S.kind !== 'in';
  // 닿는 자리: 안쪽 받기는 공 밑에서 발 안쪽으로(뜬 공은 발등으로), 넘겨 차기는 공 뒤에서 발등으로(뜬 공은 발바닥으로)
  const n = over ? X.f.clone().multiplyScalar(0.92).addScaledVector(UP, 0.4 * (1 - high)) : X.f.clone().multiplyScalar(0.4).addScaledVector(UP, 0.92);
  n.normalize();
  const C = B.clone().addScaledVector(n, -(BALL + (over ? 0.05 : 0.07))).addScaledVector(X.f, over ? -lerp(0.07, 0.03, high) : -0.05).addScaledVector(UP, over ? -0.05 * high : 0);
  // 뒤로 뺀 자리(뜬 공을 밀어 찰 때는 무릎을 든 자리), 차고 나서 가는 자리. 급히 차는 공(닿기까지 0.12 s 안쪽)은 빼지 않고
  // 닿는 자리로 곧장 간다(전에는 반만 덜 빼서, 0.07 ~ 0.1 s 에 뒤로 갔다가 앞으로 나오느라 발이 15 ~ 29 m/s 로 튀었음)
  const W = over ? X.o.clone().addScaledVector(X.f, lerp(-0.42, 0.16, high)).addScaledVector(X.r, sd * 0.13).addScaledVector(UP, lerp(0.34, 0.6 * p.hipH, high))
    : C.clone().addScaledVector(UP, -Math.min(0.28, Math.max(0.05, z - 0.28))).addScaledVector(X.f, -0.14);
  W.lerp(C, clamp((0.21 - tc) / 0.09, 0, 1));
  // 차는 발이 클립의 자리에서 빼는 자리로 옮겨 가는 몫: 먼 자리는 VFOOT 에 맞춰 천천히. 닿기 전에 다 가고, 급한 차기만
  // 두 프레임까지 늦게 닿는다(공은 제때 떠나고 발이 따라 나감)
  S.far ??= stance.legs[S.side].foot.getWorldPosition(_K).distanceTo(W);
  const go = rise(Math.max(base, Math.min(0.9 * tc + (0.1 * tc + 0.035) * clamp((0.16 - tc) / 0.06, 0, 1), 1.5 * S.far / VFOOT)));
  // (발등으로 찬 다리는 앞으로 펴며 올라간다: 0.34 m 만 보내면 무릎을 든 채 정강이가 늘어졌음)
  const F = C.clone().addScaledVector(n, over ? lerp(0.5, 0.1, high) : 0.14).addScaledVector(UP, over ? 0.1 * (1 - high) : 0);
  const E = V();
  let path = 1;
  if (t < tc) {
    const u = t / tc, k = clamp((u - 0.42) / 0.58, 0, 1);
    path = k * k * (over ? 1 : 2 - k);
    E.lerpVectors(W, C, path);
  } else if (t < tc + THRU) { const k = (t - tc) / THRU; E.lerpVectors(C, F, 1 - (1 - k) * (1 - k)); }
  else E.copy(F);
  // 버티는 발: 닿기 전에 설 자리로 한 걸음
  const st = stepAt(stepOf(p, S, other), t, 0, tc * 0.62);
  // 상체: 넘겨 찰 때는 뒤로 젖히고, 받을 때는 조금 숙이고 무릎을 굽힘
  const hit = t < tc ? ease(t / tc) : t < tc + THRU ? 1 : ease(back);
  const pose = over ? { lean: -(0.14 + 0.26 * high) * hit, side: sd * p.form.sx * 0.08 * high * hit, drop: 0.03 * hit }
    : { lean: 0.1 * hit, drop: 0.05 * hit, side: sd * p.form.sx * 0.07 * hit };
  pose.drop += reachDrop(p, other, st.E, pose.drop) * out;
  stance.apply(pose);
  p.a.holder.updateMatrixWorld(true);
  legTo(p, X, other, st.E, { q: st.q }, out, out);
  // 차는 발: 발등으로 찰 때는 발끝을 내리고, 발바닥으로 밀 때는 세움. 안쪽으로 받을 때는 무릎을 열고 발 안쪽을 듦
  const foot = over ? { out: 0.15 + 0.2 * high, flex: lerp(0.45, lerp(0.7, 0.05, high), path) }
    : { out: lerp(1.3, 0.35, high), flex: lerp(0.25, 0.95, high), roll: lerp(0.4, 0, high) };
  legTo(p, X, S.side, E, foot, go, go);
  balance(p, X, S.side, (over ? 0.95 : 0.8) * (t < tc ? ease(t / (tc * 0.8)) : go));
}
// 공을 기다리는 자세(클립 'b-guard' 가 없을 때): 무릎을 조금 굽히고 앞으로 숙임. more: 더 굽힐 깊이(m)
export const poseReady = (p, w, more = 0) => p.form.stance.apply({ drop: 0.06 * w + more, lean: 0.16 * w });

// ---------------------------------------------------------------- 축구공: 검은 오각형 열둘과 흰 육각형 스물
function ballTexture() {
  const W = 256, H = 128, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d'), im = g.createImageData(W, H), phi = (1 + Math.sqrt(5)) / 2;
  const five = [], six = [];
  for (const a of [-1, 1]) for (const b of [-phi, phi]) five.push([0, a, b], [a, b, 0], [b, 0, a]);
  for (const v of five) { const l = Math.hypot(...v); for (let i = 0; i < 3; i++) v[i] /= l; }
  // (육각형의 가운데는 정이십면체의 면: 서로 이웃한 꼭짓점 셋의 가운데)
  const near = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > 0.4;
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (near(five[i], five[j]) && near(five[j], five[k]) && near(five[i], five[k])) {
    const s = [0, 1, 2].map((q) => five[i][q] + five[j][q] + five[k][q]), l = Math.hypot(...s);
    six.push(s.map((q) => q / l));
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const th = (y + 0.5) / H * Math.PI, ph = (x + 0.5) / W * 2 * Math.PI, s = Math.sin(th), d = [s * Math.cos(ph), Math.cos(th), s * Math.sin(ph)];
    // (가장 가까운 두 면까지의 각: 비슷하면 솔기. 오각형이 조금 작아 그만큼 민다)
    let a = 9, b = 9, black = false;
    for (const [list, off] of [[five, 0.026], [six, -0.026]]) for (const v of list) {
      const q = Math.acos(clamp(d[0] * v[0] + d[1] * v[1] + d[2] * v[2], -1, 1)) + off;
      if (q < a) { b = a; a = q; black = list === five; } else if (q < b) b = q;
    }
    const i = 4 * (y * W + x), v = b - a < 0.035 ? 120 : black ? 26 : 236;
    im.data[i] = v; im.data[i + 1] = v; im.data[i + 2] = black ? v + 3 : v - 4; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function makeSoccerBall() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(BALL, 24, 16), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.6 }));
  m.name = 'soccerball';
  m.castShadow = true;
  return m;
}
