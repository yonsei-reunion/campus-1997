// 스쿠터에 앉은 두 사람의 자세(scooter.js): 벤치에 앉는 클립 'sit' 위에 팔다리만 IK 로 옮긴다. 캐릭터의 리그 파일에는 클립을 더하지 않는다.
//  - 앞 사람: 두 손은 손잡이, 두 발은 발판. 뒷사람: 두 손은 앞 사람의 허리, 무릎을 벌려 두 발은 발걸이.
//  - 몸은 굽은 길 · 가속 · 급정거에 따라 기울고, 고개는 도는 쪽을 본다.
//  - 치마를 입은 사람은 뒷자리에 옆으로 앉는다(aside): 두 다리를 오른쪽으로 모으고 왼손만 앞 사람을 잡는다. 내릴 때도 두 발을 모아 내려선다.
//  - 스쿠터가 서면 앞 사람은 두 발을 땅에 딛고, 뒷사람은 내린다(alight): 앞 사람의 어깨를 짚고 → 오른발을 땅에 → 몸을 일으켜 왼 다리를
//    스쿠터 뒤로 넘기고 → 한 걸음 물러나 선다. 클립은 'sit' 에서 'idle' 로 넘어가고, 골반의 자리 · 두 발 · 두 손은 여기서 정한다.
// 스쿠터의 틀(그 root): +X 앞, +Y 위, −Z 왼쪽. 자리의 값은 scooterrules.js 의 bike (seat · back · grip3 · foot · peg).
import * as THREE from 'three';
import { play } from './characters.js';
import { ArmPose, Hands, twoBone, aimAxis } from './armpose.js';
import { clamp } from './util.js';
import { smoothBetween } from './num.js';

const V = () => new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _J = V(), _K = V(), _E = V(), _v = V(), _p = V(), _t = V(), _ax = V();
const THIGH = 0.085;                       // 엉덩이 관절이 자리 위로 뜨는 높이(life.js 와 같음)
const LEAN = [0.16, 0.1];                  // 앞 · 뒤 사람이 앞으로 숙이는 각
// 뒷사람의 손: 앞 사람의 엉덩이에서 [뒤로, 옆으로, 위로] (m)
const WAIST = [0.03, 0.175, 0.235];
const TOUCHED = ['Hips', 'Abdomen', 'Torso', 'Neck', 'Head', 'ShoulderL', 'ShoulderR', 'UpperArmL', 'UpperArmR', 'LowerArmL', 'LowerArmR', 'WristL', 'WristR',
  'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR', 'FootL', 'FootR'];

// 내리는 동작의 때(s): 다 물러난 때와 끝(그 뒤는 'idle' 그대로)
export const ALIGHT = { stepped: 2.5, end: 2.9 };
const FEET_DOWN = [0.02, 0.35];            // 섰을 때 앞 사람의 발: 앞으로, 옆으로(m)
const during = (t, a, b) => smoothBetween(a, b, t);
// 때마다의 자리 keys [[t, Vector3]]를 매끈하게 지난다(에르미트, 처음과 끝에서 멈춤)
function track(keys, t, out) {
  const n = keys.length;
  if (t <= keys[0][0]) return out.copy(keys[0][1]);
  if (t >= keys[n - 1][0]) return out.copy(keys[n - 1][1]);
  let i = 0;
  while (t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
  const slope = (k, c) => (k === 0 || k === n - 1 ? 0 : (keys[k + 1][1][c] - keys[k - 1][1][c]) / (keys[k + 1][0] - keys[k - 1][0]));
  for (const c of ['x', 'y', 'z']) out[c] = (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * slope(i, c) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * slope(i + 1, c);
  return out;
}

export class Sitter {
  // a: cast.make 의 사람(가방 없이)
  constructor(a) {
    this.a = a;
    this.root = null;
    const f = (n) => a.root.getObjectByName(n), h = a.holder;
    this.legs = ['L', 'R'].map((s) => ({ up: f('UpperLeg' + s), low: f('LowerLeg' + s), foot: f('Foot' + s) }));
    this.bones = TOUCHED.map(f).filter(Boolean).map((b) => ({ b, q: new THREE.Quaternion(), p: V(), on: false }));
    this.head = f('Head');
    this.skirt = false;
    a.root.traverse((o) => { if (/^Skirt/.test(o.name)) this.skirt = true; });
    this.spine = ['Abdomen', 'Torso'].map(f).filter(Boolean);
    // 서 있는 자세에서: 두 발의 회전(몸의 틀)과 무릎에서 발목까지
    play(a, 'idle', { fade: 0 });
    a.mixer.update(0);
    h.position.set(0, 0, 0); h.rotation.set(0, 0, 0);
    h.updateMatrixWorld(true);
    this.feet = this.legs.map((l) => ({ q: l.foot.getWorldQuaternion(new THREE.Quaternion()), shin: l.low.worldToLocal(l.foot.getWorldPosition(V())),
      at: l.foot.getWorldPosition(V()), ankle: l.foot.getWorldPosition(V()).y }));
    this.hipRest = this.hips(V());         // (서 있을 때 엉덩이 관절의 가운데)
    this.arms = new ArmPose(a);
    this.hands = new Hands(a);
    this.swayX = this.swayZ = this.look = 0;
    this.down = 0;                         // 앞 사람의 발이 땅에 있는 정도
    this.off = null;                       // 내리는 중: alight 의 값
  }
  hips(out) { return out.copy(this.legs[0].up.getWorldPosition(_J)).add(this.legs[1].up.getWorldPosition(_K)).multiplyScalar(0.5); }

  // 자리에 앉힌다. root: 스쿠터, back: 뒷자리. 사람은 스쿠터의 자식이 아니라 scene 에 두고 매 프레임 자리로 옮긴다
  // (그림자 · 폰의 발밑 그림자가 holder 의 자리를 월드로 읽는다)
  sit(scene, root, bike, back = false) {
    const a = this.a, h = a.holder;
    this.restore();
    Object.assign(this, { root, bike, back, off: null, down: 0, aside: back && this.skirt });
    if (h.parent !== scene) { h.removeFromParent(); scene.add(h); }
    a.stand = 'sit';
    a.seated = true;
    play(a, 'sit', { fade: 0 });
    a.mixer.update(0);
    h.rotation.order = 'YXZ';
    h.rotation.set(this.aside ? 0.03 : LEAN[+back], this.aside ? 0.2 : Math.PI / 2, 0);
    h.position.set(0, 0, 0);
    // 엉덩이 관절의 가운데를 자리 위에: 스쿠터의 틀에서 holder 의 자리(home)와 회전(turnQ)
    h.updateMatrixWorld(true);
    _E.set(0, 0, 0);
    for (const l of this.legs) _E.add(l.up.getWorldPosition(_v));
    _E.multiplyScalar(0.5);
    const [x, z] = back ? bike.back : bike.seat;
    this.home = V().set(x - _E.x, z + THIGH - _E.y, (this.aside ? 0.03 : 0) - _E.z);
    this.turnQ = h.quaternion.clone();
  }

  // 스쿠터에서 내려 world 자리 (x, y, z) 에 yaw 를 보고 선다
  stand(scene, x, y, z, yaw, clip = 'idle', fade = 0.35) {
    const h = this.a.holder;
    this.restore();
    this.root = this.off = null;
    this.a.seated = false;
    if (h.parent !== scene) { h.removeFromParent(); scene.add(h); }
    h.rotation.order = 'XYZ';
    h.position.set(x, y, z);
    h.rotation.set(0, yaw, 0);
    this.a.stand = 'idle';
    play(this.a, clip, { fade });
  }

  // 지난 프레임에 우리가 옮긴 뼈를 클립의 자리로(믹서는 값이 바뀐 뼈만 다시 쓴다)
  restore() {
    for (const k of this.bones) if (k.on) { k.b.quaternion.copy(k.q); k.b.position.copy(k.p); k.on = false; }
    this.arms.release();
    this.hands.grip(null, 0);
  }

  // 스쿠터에서 내려 spot(월드)에 yaw 를 보고 선다. driver: 앞 사람의 Sitter(어깨를 짚음), ground(x, z): 땅의 높이. update 가 이어 간다
  alight(spot, yaw, driver, ground) {
    const { root, bike } = this, [bx] = bike.back;
    root.updateMatrixWorld(true);
    const at = (x, y, z) => root.localToWorld(V().set(x, y, z));
    const plant = (x, z, i) => { const p = at(x, 0, z); p.y = ground(p.x, p.z) + this.feet[i].ankle; return p; };
    const peg = (i) => at(bike.peg[0], bike.peg[2] + this.feet[i].ankle, (i ? 1 : -1) * bike.peg[1]);
    const stand = (i) => V().copy(this.feet[i].at).applyAxisAngle(_v.set(0, 1, 0), yaw).add(spot);
    const h0 = V().set(bx, bike.back[1] + THIGH, 0), H = this.hipRest.y, r1 = plant(bx + 0.12, 0.42, 1), l1 = plant(bx - 0.10, 0.52, 0), gy = r1.y - this.feet[1].ankle;
    const hip = (x, up, z) => { const p = at(x, 0, z); p.y = gy + H * up; return p; };
    const mid = (a, b, up) => V().copy(a).lerp(b, 0.5).add(_v.set(0, up, 0));
    const r2 = stand(1), l2 = stand(0), hEnd = V().copy(this.hipRest).applyAxisAngle(_v.set(0, 1, 0), yaw).add(spot);
    const tail = bike.back[1] + this.feet[0].ankle, end = [ALIGHT.stepped, hEnd];
    // hip: 골반의 자리. feet: 발마다 자리 at, 공중에 뜬 때 air, 물러나는 걸음 step, 몸을 따라 도는 몫을 [때, 때, 몫]으로 yaw, 발끝이
    // 처지는 각 toe. turn: 몸이 도는 때. hold: 손을 놓는 때(왼손, 오른손)
    if (this.aside) {
      const l = plant(bx + 0.13, 0.50, 0), r = plant(bx - 0.05, 0.52, 1), up = hip(bx + 0.04, 0.985, 0.46);
      this.off = { hip: [[0, at(bx, h0.y, 0.03)], [0.45, at(bx + 0.01, h0.y - 0.02, 0.16)], [1.0, up], [1.3, up], [1.85, mid(up, hEnd, -0.005)], end],
        feet: [
          { at: [[0.15, this.asidePeg(0, V(), true)], [0.55, l], [1.75, l], [1.95, mid(l, l2, 0.06)], [2.15, l2]], air: [0.15, 0.55], step: [1.75, 2.15], yaw: [[1.75, 2.15, 1]], toe: 0.15 },
          { at: [[0.2, this.asidePeg(1, V(), true)], [0.62, r], [1.3, r], [1.5, mid(r, r2, 0.06)], [1.72, r2]], air: [0.2, 0.62], step: [1.3, 1.72], yaw: [[1.3, 1.72, 1]], toe: 0.15 },
        ], turn: [1.1, 2.1], hold: [[1.0, 1.4], [0.1, 0.45]], bow: 0.2 };
    } else {
      // (왼발은 꼬리 뒤로 돌려 넘긴다. 꼬리에 예비 바퀴가 선 스쿠터는 그 앞, 안장 위로)
      const over = bike.spare ? [at(bx + 0.02, tail - 0.04, -0.29), at(bx - 0.08, tail + 0.17, -0.02), at(bx - 0.08, tail - 0.04, 0.38)]
        : [at(bx - 0.06, tail - 0.12, -0.30), at(bx - 0.42, tail + 0.17, -0.02), at(bx - 0.40, tail - 0.06, 0.40)];
      this.off = { hip: [[0, at(h0.x, h0.y, 0)], [0.55, at(bx + 0.03, h0.y + 0.01, 0.09)], [1.0, hip(bx + 0.05, 0.95, 0.31)], [1.6, hip(bx + 0.02, 0.985, 0.44)], [2.0, mid(hip(bx + 0.02, 0.98, 0.44), hEnd, -0.005)], end],
        feet: [
          { at: [[0.8, peg(0)], [1.02, over[0]], [1.22, over[1]], [1.42, over[2]], [1.62, l1], [1.72, l1], [1.9, mid(l1, l2, 0.07)], [2.08, l2]], air: [0.8, 1.62], step: [1.72, 2.08], yaw: [[1.0, 1.62, 0.8], [1.72, 2.08, 0.2]], toe: 0.75 },
          { at: [[0.18, peg(1)], [0.36, at(bx + 0.16, bike.peg[2] + this.feet[1].ankle - 0.02, 0.36)], [0.55, r1], [2.02, r1], [2.22, mid(r1, r2, 0.07)], [2.42, r2]], air: [0.18, 0.55], step: [2.02, 2.42], yaw: [[0.2, 0.55, 0.35], [2.02, 2.42, 0.65]], toe: 0.25 },
        ], turn: [0.6, 1.75], hold: [[0.85, 1.3], [1.45, 1.95]], bow: 0.16 };
    }
    const face = (x, z) => { _v.set(x, 0, z).transformDirection(root.matrixWorld); return Math.atan2(_v.x, _v.z); };
    Object.assign(this.off, { t: 0, spot: V().copy(spot), yaw, driver, yaw0: this.aside ? face(0, 1) + 0.2 : face(1, 0) });
    this.idled = false;
  }
  // 옆으로 앉은 사람의 발목(스쿠터의 틀, world: 월드)
  asidePeg(i, out, world = false) {
    const { bike } = this;
    out.set(bike.back[0] + (i ? 0.05 : 0.20), bike.peg[2] + this.feet[i].ankle + (i ? 0.02 : -0.02), 0.43);
    return world ? this.root.localToWorld(out) : out;
  }

  alighting(dt) {
    const a = this.a, O = this.off, t = (O.t += dt), h = a.holder, up = _ax.set(0, 1, 0);
    if (!this.idled && t > 0.45) { this.idled = true; a.stand = 'idle'; play(a, 'idle', { fade: 0.95 }); }
    if (t > 1) a.seated = false;
    a.mixer.update(dt);
    for (const k of this.bones) { k.q.copy(k.b.quaternion); k.p.copy(k.b.position); k.on = true; }
    const turn = Math.atan2(Math.sin(O.yaw - O.yaw0), Math.cos(O.yaw - O.yaw0)), yaw = O.yaw0 + turn * during(t, ...O.turn), aside = this.aside;
    // 앞으로 숙였다가(어깨를 짚고 다리를 넘길 때) 편다
    const l0 = aside ? 0.03 : LEAN[1], lean = l0 + O.bow * during(t, 0.1, aside ? 0.6 : 0.9) - (l0 + O.bow) * (aside ? during(t, 0.6, 1.2) : during(t, 1.35, 2.1));
    h.rotation.order = 'YXZ';
    h.rotation.set(lean, yaw, 0);
    // 골반을 정한 자리에: 클립이 어디에 두었든 그만큼 holder 를 옮긴다. 끝에는 holder 가 선 자리로
    h.position.set(0, 0, 0);
    h.updateMatrixWorld(true);
    track(O.hip, t, _p).sub(this.hips(_E));
    h.position.copy(_p).lerp(O.spot, during(t, 2.1, ALIGHT.stepped));
    h.updateMatrixWorld(true);
    const free = 1 - during(t, ALIGHT.stepped, ALIGHT.end);
    this.rq ||= new THREE.Quaternion();
    this.rq.setFromAxisAngle(up, yaw - Math.PI / 2);              // (turn 의 축: +X 가 몸의 앞)
    if (this.head) this.turn(this.head, 0, 0, -1, -lean * 0.8 + 0.22 * during(t, 0.3, 0.7) * (1 - during(t, 1.3, 1.8)));      // (발밑을 봄)
    // 두 발: 공중에서는 발끝이 처지고, 땅에서는 몸이 도는 만큼만 따라 돈다
    for (let i = 0; i < 2; i++) {
      const F = O.feet[i], [a0, a1] = F.air, [s0, s1] = F.step, sd = i ? 1 : -1;
      track(F.at, t, _E);
      const fy = F.yaw.reduce((y, [u, v, k]) => y + k * turn * during(t, u, v), 0);
      const toe = F.toe * during(t, a0, a0 + 0.3 * (a1 - a0)) * (1 - during(t, a0 + 0.65 * (a1 - a0), a1));
      const heel = 0.3 * Math.sin(Math.PI * clamp((t - s0) / (s1 - s0), 0, 1));
      // 무릎: 발걸이에서는 벌리고, 왼 다리를 넘길 때는 바깥 · 아래로, 서면 앞으로. 옆으로 앉았으면 두 무릎을 모아 앞으로
      const wide = aside ? 0 : i ? 1 - during(t, 0.3, 1.0) : 1 - during(t, 1.3, 1.7);
      _p.set(1, aside ? 0.3 * (1 - during(t, 0.4, 1)) : 0.3 * wide * (i ? 1 : 1 - during(t, 0.85, 1.1) * 2), sd * ((aside ? 0.03 : 0.12) + 0.75 * wide)).applyQuaternion(this.rq);
      _q3.setFromAxisAngle(up.set(0, 1, 0), O.yaw0 + fy - sd * (aside ? 0.03 : 0.12) * (1 - during(t, s0, s1))).multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), toe + heel));
      this.leg(i, _E, _p, _q3, free);
    }
    // 두 손: 허리에서 앞 사람의 어깨로. 왼손은 다리를 넘길 때, 오른손은 땅에 다 내려선 뒤에 놓는다
    const grips = [], D = O.driver;
    for (let i = 0; i < 2; i++) {
      const w = 1 - during(t, ...O.hold[i]), sd = i ? 1 : -1;
      this.hand(i, _t);
      this.root.localToWorld(_t);
      D.arms.arms[aside ? 1 : i].up.getWorldPosition(_v);      // (옆으로 앉았으면 왼손을 앞 사람의 오른 어깨에)
      _v.y += 0.075;
      _v.addScaledVector(_E.set(-1, 0, 0).transformDirection(this.root.matrixWorld), 0.05);
      if (!aside || !i) _t.lerp(_v, during(t, 0, 0.4));
      _p.set(-0.4, -0.8, sd * 0.7).applyQuaternion(this.rq);
      this.arms.applyArm(i, _t, _p, w);
      const e = during(t, 0, 0.4), g = this.palm(i), G = { h: V().set(0.93, -0.3, 0), n: V().set(-0.25, -0.95, 0) };
      for (const k of ['h', 'n']) g[k].lerp(G[k].normalize().transformDirection(this.root.matrixWorld), aside && i ? 0 : e).normalize();
      grips.push({ ...g, w });
    }
    for (const g of grips) g.n.addScaledVector(g.h, -g.n.dot(g.h)).normalize();
    this.hands.grip(grips, 1, 0.35 * Math.max(grips[0].w, grips[1].w), grips.map((g) => g.w));
    if (t >= ALIGHT.end) this.stand(h.parent, O.spot.x, O.spot.y, O.spot.z, O.yaw);
  }

  // 뒷사람의 손: 자리(스쿠터의 틀)와 손의 방향(월드). 앞 사람의 허리 양쪽, 옆으로 앉았으면 왼손은 허리에 오른손은 무릎 위에
  hand(i, out) {
    const { bike } = this, sd = i ? 1 : -1;
    if (this.aside) return i ? out.set(bike.back[0] - 0.02, bike.back[1] + 0.215, 0.27) : out.set(bike.seat[0] - 0.09, bike.seat[1] + WAIST[2], 0.15);
    return out.set(bike.seat[0] - WAIST[0], bike.seat[1] + WAIST[2], sd * WAIST[1]);
  }
  palm(i) {
    const sd = i ? 1 : -1, M = this.root.matrixWorld, d = (x, y, z) => V().set(x, y, z).normalize().transformDirection(M);
    if (this.aside) return i ? { h: d(0.35, -0.15, 0.9), n: d(0, -1, 0) } : { h: d(0.93, -0.1, 0.2), n: d(0.1, -0.1, -1) };
    return { h: d(0.93, -0.2, -sd * 0.3), n: d(-0.3, 0, -sd * 0.95) };
  }

  // S: { steer(−1 ~ 1 왼쪽 +), ay(옆 가속도, 왼쪽으로 돌 때 +), ax(앞뒤 가속도), bump(위아래로 튄 만큼 m) }
  update(dt, S) {
    const a = this.a;
    this.restore();
    if (this.off) { this.alighting(dt); return; }
    a.mixer.update(dt);
    if (!this.root) return;
    for (const k of this.bones) { k.q.copy(k.b.quaternion); k.p.copy(k.b.position); k.on = true; }
    const { bike, back, root } = this, e = 1 - Math.exp(-dt * (back ? 5 : 8));
    // 급정거하면 앞으로, 가속하면 뒤로 쏠린다(뒷사람이 더)
    this.swayX += (clamp(-S.ax * (back ? 0.03 : 0.014), -0.12, 0.22) - this.swayX) * e;
    this.swayZ += (clamp(S.ay * (back ? 0.008 : 0.016), -0.12, 0.12) - this.swayZ) * e;
    this.look += (clamp(S.look ?? S.steer * 0.55, -1, 1) - this.look) * e * (S.look === undefined ? 1 : 0.5);
    // (서면 앞 사람의 두 발이 땅으로, 떠나면 발판으로)
    if (!back) this.down = clamp(this.down + (S.still ? dt / 0.35 : -dt / 0.45), 0, 1);
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(this.rq ||= new THREE.Quaternion());
    _E.copy(this.home).y += (S.bump || 0) * (back ? 0.9 : 0.5);
    a.holder.position.copy(root.localToWorld(_E));
    a.holder.quaternion.copy(this.rq).multiply(this.turnQ);
    a.holder.updateMatrixWorld(true);
    // 허리에서 나눠 기운다: 옆으로는 스쿠터가 기운 만큼 몸을 조금 세우는 쪽(고개는 땅과 나란히)
    for (const b of this.spine) this.turn(b, 0, 0, -1, this.swayX / 2);
    for (const b of this.spine) this.turn(b, 1, 0, 0, this.swayZ / 2);
    if (this.head) {
      this.turn(this.head, 0, 0, -1, (this.aside ? 0 : -LEAN[+back]) - this.swayX * 0.6);
      this.turn(this.head, 0, 1, 0, this.look + (this.aside ? 0.75 : 0));      // (옆으로 앉으면 고개를 앞쪽으로)
    }
    // 두 발
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, [fx, fy, fz] = back ? bike.peg : bike.foot, rest = this.feet[i];
      if (this.aside) {
        _p.set(0.1, 0.35, 1).applyQuaternion(this.rq);
        _q3.copy(this.rq).multiply(_q.setFromAxisAngle(_v.set(0, 1, 0), 0.2)).multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), 0.15));
        this.leg(i, this.asidePeg(i, _E, true), _p, _q3);
        continue;
      }
      _E.set(fx, fz + rest.ankle, sd * fy);
      _p.set(back ? 0.75 : 1, back ? 0.35 : 0.55, sd * (back ? 0.8 : 0.22));
      const k = back ? 0 : during(this.down, 0, 1);
      if (k) _E.lerp(_v.set(FEET_DOWN[0], rest.ankle, sd * FEET_DOWN[1]), k).z += sd * 0.05 * Math.sin(Math.PI * k);      // (발판 옆으로 돌아 내려감)
      _q3.copy(this.rq).multiply(_q.setFromAxisAngle(_v.set(0, 1, 0), Math.PI / 2 - sd * (back ? 0.3 : 0.12 + 0.14 * k)));
      this.leg(i, root.localToWorld(_E), _p.applyQuaternion(this.rq), _q3);
    }
    // 두 손
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1;
      if (back) this.hand(i, _t);
      else _t.set(bike.grip3[0] - 0.075, bike.grip3[2] + 0.03, sd * (bike.grip3[1] - 0.005));
      root.localToWorld(_t);
      _p.set(this.aside ? -0.1 : back ? -0.5 : -0.25, back ? -0.55 : -1, sd * (back ? 0.9 : 0.6)).applyQuaternion(this.rq);
      this.arms.applyArm(i, _t, _p, 1);
    }
    const dir = (x, y, z) => V().set(x, y, z).normalize().applyQuaternion(this.rq);
    // (손잡이: 손바닥이 아래로 감아쥠. 허리: 손끝이 앞, 손바닥이 안쪽)
    this.hands.grip([-1, 1].map((sd) => (back ? this.palm(sd > 0 ? 1 : 0) : { h: dir(0.9, -0.3, 0), n: dir(-0.3, -0.9, 0) })), 1, back ? 0.35 : 0.95);
  }

  // 뼈를 스쿠터의 틀의 축 (x, y, z) 둘레로 ang 만큼
  turn(bone, x, y, z, ang) {
    if (Math.abs(ang) < 1e-4) return;
    _q.setFromAxisAngle(_v.set(x, y, z).applyQuaternion(this.rq), ang);
    bone.getWorldQuaternion(_q2).premultiply(_q);
    bone.quaternion.copy(bone.parent.getWorldQuaternion(_q).invert().multiply(_q2)).normalize();
    bone.updateWorldMatrix(false, true);
  }

  // 다리 i 의 발목을 to(월드)에. pole: 무릎이 나가는 쪽, face: 발이 보는 쪽(월드의 회전, +Z 가 앞), w: 클립의 다리에서
  // 옮기는 정도. 발은 정강이의 자식이 아니라 따로 옮긴다
  leg(i, to, pole, face, w = 1) {
    if (w <= 0.001) return;
    const l = this.legs[i], rest = this.feet[i];
    l.up.updateWorldMatrix(true, true);
    l.up.getWorldPosition(_J); l.low.getWorldPosition(_K);
    const l1 = _J.distanceTo(_K), l2 = rest.shin.length() * l1 / l.low.position.length();
    const d = _v.copy(to).sub(_J).length(), max = (l1 + l2) * 0.985;
    if (d > max) to.copy(_J).addScaledVector(_v, max / d);
    twoBone(_J, to, l1, l2, pole, _K);
    aimAxis(l.up, _ax.copy(l.low.position).normalize(), _v.copy(_K).sub(_J).normalize(), w);
    l.low.getWorldPosition(_K);
    aimAxis(l.low, _ax.copy(rest.shin).normalize(), _v.copy(to).sub(_K).normalize(), w);
    // 발: 서 있을 때의 회전을 face 로 돌린다
    _q.copy(face).multiply(rest.q);
    l.foot.position.lerp(l.foot.parent.worldToLocal(_v.copy(to)), w);
    l.foot.quaternion.slerp(l.foot.parent.getWorldQuaternion(_q2).invert().multiply(_q).normalize(), w);
    l.foot.updateWorldMatrix(false, true);
  }
}
