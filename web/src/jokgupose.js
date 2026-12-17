// 족구 (jokgu.js)의 동작, 걷고 서는 클립 위에: 발 안쪽으로 받기 · 띄우기('in'), 넘겨 차기('over': 낮은 공은 발등으로, 뜬 공은
// 다리를 옆으로 높이 들어), 머리로 받기('head'), 서브('serve': 두 손의 공을 놓고 튀기 전에 참). 차는 발목을 공이 있는 곳까지
// IK 로 보내고(armpose.js twoBone), 상체를 젖히고 두 팔을 벌려 균형을 잡는다.
//
// p: 게임의 선수 { a(actor), form(ballpose.js BallForm), keep(hoopspose.js ArmKeep), h(키) }, X: axesOf(p).
// S(한 번의 차기): { kind, t(시작한 뒤 s), tc(공에 닿는 때), side(0 왼발 · 1 오른발), ball(공에 닿는 자리, 월드 · 헛차기는 null),
// end(끝나는 때) }
import * as THREE from 'three';
import { twoBone, aimAxis } from './armpose.js';
import { BALL } from './jokgurules.js';

export const LEAD = 0.22;                 // 누른 뒤 발이 공에 닿기까지(박자가 딱 맞을 때)
export const AFTER = 0.42;                // 닿은 뒤 발이 다시 땅에 서기까지
export const DROP = { from: 1.02, at: 0.42 };         // 서브: 손을 떠나는 높이, 발등에 맞는 높이
const THRU = 0.13;                        // 닿은 뒤 발이 더 나아가는 동안

const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const UP = new THREE.Vector3(0, 1, 0);
const V = () => new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _ax = V(), _K = V();

// 앞 f · 위 u 로 선 발의 회전
function facing(f, u, out) {
  const z = f.clone().normalize(), x = u.clone().cross(z).normalize(), y = z.clone().cross(x);
  return out.setFromRotationMatrix(_m.makeBasis(x, y, z));
}
// 한쪽 다리를 발목이 E(월드)에 오게. pole: 무릎이 굽는 쪽, toe · top: 발끝과 발등이 향하는 쪽, w: 클립에서 이 자세까지, k: 발의 회전
function legTo(p, X, side, E, pole, toe, top, w, k) {
  const leg = p.form.stance.legs[side], shin = p.form.stance.shin[side];
  leg.up.updateWorldMatrix(true, true);
  leg.foot.updateWorldMatrix(true, false);
  const J = leg.up.getWorldPosition(V()), K0 = leg.low.getWorldPosition(V());
  const l1 = J.distanceTo(K0), l2 = shin.length() * l1 / leg.low.position.length();
  const to = leg.foot.getWorldPosition(V()).lerp(E, w), v = to.clone().sub(J), d = v.length(), max = (l1 + l2) * 0.985;
  if (d > max) to.copy(J).addScaledVector(v, max / d);
  twoBone(J, to, l1, l2, pole, _K);
  aimAxis(leg.up, _ax.copy(leg.low.position).normalize(), _K.sub(J).normalize(), w);
  leg.low.getWorldPosition(_K);
  aimAxis(leg.low, _ax.copy(shin).normalize(), to.clone().sub(_K).normalize(), w);
  // 발은 Root 의 자식이라 정강이를 따라오지 않는다: 자리와 회전을 따로
  const now = leg.foot.getWorldQuaternion(new THREE.Quaternion());
  const want = facing(toe, top, _q).multiply(facing(X.f, UP, _q2).invert()).multiply(now);
  now.slerp(want, k);
  leg.foot.position.copy(leg.foot.parent.worldToLocal(to));
  leg.foot.quaternion.copy(leg.foot.parent.getWorldQuaternion(_q).invert().multiply(now)).normalize();
  leg.foot.updateWorldMatrix(false, true);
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
  const { stance } = p.form, t = S.t, tc = S.tc, sd = S.side === 1 ? 1 : -1;
  const back = clamp((S.end - t) / Math.max(0.05, S.end - tc - THRU), 0, 1);        // (1 → 0: 발이 돌아오는 동안)
  const go = t < tc ? ease(t / (tc * 0.5)) : t < tc + THRU ? 1 : ease(back);
  p.form.last = null;
  if (S.kind === 'head') {
    // 뒤로 젖혔다가 이마로 밀어냄
    const cock = ease(t / (tc * 0.75)), snap = ease((t - tc * 0.75) / (tc * 0.25 + 0.05)), w = t < tc + THRU ? 1 : ease(back);
    stance.apply({ lean: (-0.32 * cock + 0.56 * snap) * w, drop: 0.07 * cock * (1 - snap) * (lift > 0.01 ? 0 : 1) });
    p.a.holder.updateMatrixWorld(true);
    balance(p, X, 1, 0.75 * go);
    return;
  }
  const B = S.ball || X.o.clone().addScaledVector(X.f, 0.5).addScaledVector(UP, 0.45), z = B.y - X.o.y;
  const high = clamp((z - 0.65) / 0.45, 0, 1), over = S.kind !== 'in';
  // 닿는 자리: 안쪽 받기는 공 밑에서 발 안쪽으로, 넘겨 차기는 공 뒤에서 발등으로(높은 공은 다리를 옆으로 돌려)
  const n = over ? X.f.clone().multiplyScalar(0.92).addScaledVector(UP, 0.4 * (1 - high)) : X.f.clone().multiplyScalar(0.4).addScaledVector(UP, 0.92);
  n.normalize();
  const C = B.clone().addScaledVector(n, -(BALL + (over ? 0.05 : 0.07))).addScaledVector(X.f, over ? -0.07 : -0.05);
  const toe = over ? X.f.clone().multiplyScalar(0.8).addScaledVector(UP, -0.55 * (1 - high)).addScaledVector(X.r, -sd * 0.5 * high)
    : X.f.clone().multiplyScalar(0.8).addScaledVector(X.r, sd * 0.5);
  const top = over ? UP.clone().addScaledVector(X.f, 0.6).addScaledVector(X.r, sd * 0.9 * high) : X.r.clone().multiplyScalar(sd * 0.85).addScaledVector(UP, 0.55);
  const pole = over ? X.f.clone().addScaledVector(X.r, sd * (0.15 + 0.9 * high)).addScaledVector(UP, 0.3) : X.r.clone().multiplyScalar(sd).addScaledVector(X.f, 0.75);
  // 뒤로 뺀 자리, 차고 나서 가는 자리
  const W = over ? X.o.clone().addScaledVector(X.f, -0.42).addScaledVector(X.r, sd * (0.13 + 0.2 * high)).addScaledVector(UP, 0.34 + 0.2 * high)
    : C.clone().addScaledVector(UP, -Math.min(0.28, Math.max(0.05, z - 0.28))).addScaledVector(X.f, -0.14);
  const F = C.clone().addScaledVector(n, over ? 0.34 : 0.14).addScaledVector(UP, over ? 0.16 * (1 - high) : 0);
  const E = V();
  if (t < tc) {
    const u = t / tc, k = clamp((u - 0.42) / 0.58, 0, 1);
    E.lerpVectors(W, C, k * k * (over ? 1 : 2 - k));
  } else if (t < tc + THRU) { const k = (t - tc) / THRU; E.lerpVectors(C, F, 1 - (1 - k) * (1 - k)); }
  else E.copy(F);
  // 상체: 넘겨 찰 때는 뒤로 젖히고 높은 공이면 반대쪽으로 기울임, 받을 때는 조금 숙이고 무릎을 굽힘
  const hit = t < tc ? ease(t / tc) : t < tc + THRU ? 1 : ease(back);
  stance.apply(over ? { lean: -(0.14 + 0.26 * high) * hit, side: -sd * p.form.sx * -0.3 * high * hit, drop: 0.03 * hit }
    : { lean: 0.1 * hit, drop: 0.05 * hit, side: sd * p.form.sx * 0.07 * hit });
  p.a.holder.updateMatrixWorld(true);
  legTo(p, X, S.side, E, pole.normalize(), toe.normalize(), top.normalize(), go, go * ease(t / (tc * 0.8)));
  balance(p, X, S.side, (over ? 0.95 : 0.8) * (t < tc ? ease(t / (tc * 0.8)) : go));
}
// 공을 기다리는 자세(클립 'b-guard' 가 없을 때): 무릎을 조금 굽히고 앞으로 숙임
export const poseReady = (p, w) => p.form.stance.apply({ drop: 0.06 * w, lean: 0.16 * w });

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
