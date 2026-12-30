// 스쿠터에 앉은 두 사람의 자세(scooter.js): 벤치에 앉는 클립 'sit' 위에 팔다리만 IK 로 옮긴다. 이 게임에 나오는 여섯 명에게만
// 쓰고, 캐릭터의 리그 파일에는 클립을 더하지 않는다.
//  - 앞 사람: 두 손은 손잡이, 두 발은 발판. 뒷사람: 두 손은 앞 사람의 허리, 무릎을 벌려 두 발은 발걸이.
//  - 몸은 굽은 길 · 가속 · 급정거에 따라 기울고, 고개는 도는 쪽을 본다.
// 스쿠터의 틀(그 root): +X 앞, +Y 위, −Z 왼쪽. 자리의 값은 scooterrules.js 의 bike (seat · back · grip3 · foot · peg).
import * as THREE from 'three';
import { play } from './characters.js';
import { ArmPose, Hands, twoBone, aimAxis } from './armpose.js';
import { clamp } from './util.js';

const V = () => new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _J = V(), _K = V(), _E = V(), _v = V(), _p = V(), _t = V(), _ax = V();
const THIGH = 0.085;                       // 엉덩이 관절이 자리 위로 뜨는 높이(life.js 와 같음)
const LEAN = [0.16, 0.1];                  // 앞 · 뒤 사람이 앞으로 숙이는 각
// 뒷사람의 손: 앞 사람의 엉덩이에서 [뒤로, 옆으로, 위로] (m)
const WAIST = [0.03, 0.175, 0.235];
const TOUCHED = ['Hips', 'Abdomen', 'Torso', 'Neck', 'Head', 'ShoulderL', 'ShoulderR', 'UpperArmL', 'UpperArmR', 'LowerArmL', 'LowerArmR', 'WristL', 'WristR',
  'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR', 'FootL', 'FootR'];

export class Sitter {
  // a: cast.make 의 사람(가방 없이)
  constructor(a) {
    this.a = a;
    this.root = null;
    const f = (n) => a.root.getObjectByName(n), h = a.holder;
    this.legs = ['L', 'R'].map((s) => ({ up: f('UpperLeg' + s), low: f('LowerLeg' + s), foot: f('Foot' + s) }));
    this.bones = TOUCHED.map(f).filter(Boolean).map((b) => ({ b, q: new THREE.Quaternion(), p: V(), on: false }));
    this.head = f('Head');
    this.spine = ['Abdomen', 'Torso'].map(f).filter(Boolean);
    // 서 있는 자세에서: 두 발의 회전(몸의 틀)과 무릎에서 발목까지
    play(a, 'idle', { fade: 0 });
    a.mixer.update(0);
    h.position.set(0, 0, 0); h.rotation.set(0, 0, 0);
    h.updateMatrixWorld(true);
    this.feet = this.legs.map((l) => ({ q: l.foot.getWorldQuaternion(new THREE.Quaternion()), shin: l.low.worldToLocal(l.foot.getWorldPosition(V())),
      ankle: l.foot.getWorldPosition(V()).y }));
    this.arms = new ArmPose(a);
    this.hands = new Hands(a);
    this.swayX = this.swayZ = this.look = 0;
  }

  // 자리에 앉힌다. root: 스쿠터, back: 뒷자리. 사람은 스쿠터의 자식이 아니라 scene 에 두고 매 프레임 자리로 옮긴다
  // (그림자 · 폰의 발밑 그림자가 holder 의 자리를 월드로 읽는다)
  sit(scene, root, bike, back = false) {
    const a = this.a, h = a.holder;
    this.restore();
    Object.assign(this, { root, bike, back });
    if (h.parent !== scene) { h.removeFromParent(); scene.add(h); }
    a.stand = 'sit';
    a.seated = true;
    play(a, 'sit', { fade: 0 });
    a.mixer.update(0);
    h.rotation.order = 'YXZ';
    h.rotation.set(LEAN[+back], Math.PI / 2, 0);
    h.position.set(0, 0, 0);
    // 엉덩이 관절의 가운데를 자리 위에: 스쿠터의 틀에서 holder 의 자리(home)와 회전(turnQ)
    h.updateMatrixWorld(true);
    _E.set(0, 0, 0);
    for (const l of this.legs) _E.add(l.up.getWorldPosition(_v));
    _E.multiplyScalar(0.5);
    const [x, z] = back ? bike.back : bike.seat;
    this.home = V().set(x - _E.x, z + THIGH - _E.y, -_E.z);
    this.turnQ = h.quaternion.clone();
  }

  // 스쿠터에서 내려 world 자리 (x, y, z) 에 yaw 를 보고 선다
  stand(scene, x, y, z, yaw, clip = 'idle', fade = 0.35) {
    const h = this.a.holder;
    this.restore();
    this.root = null;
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

  // S: { steer(−1 ~ 1 왼쪽 +), ay(옆 가속도, 왼쪽으로 돌 때 +), ax(앞뒤 가속도), bump(위아래로 튄 만큼 m) }
  update(dt, S) {
    const a = this.a;
    this.restore();
    a.mixer.update(dt);
    if (!this.root) return;
    for (const k of this.bones) { k.q.copy(k.b.quaternion); k.p.copy(k.b.position); k.on = true; }
    const { bike, back, root } = this, e = 1 - Math.exp(-dt * (back ? 5 : 8));
    // 급정거하면 앞으로, 가속하면 뒤로 쏠린다(뒷사람이 더)
    this.swayX += (clamp(-S.ax * (back ? 0.03 : 0.014), -0.12, 0.22) - this.swayX) * e;
    this.swayZ += (clamp(S.ay * (back ? 0.008 : 0.016), -0.12, 0.12) - this.swayZ) * e;
    this.look += (clamp(S.steer * 0.55, -0.5, 0.5) - this.look) * e;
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
      this.turn(this.head, 0, 0, -1, -LEAN[+back] - this.swayX * 0.6);
      this.turn(this.head, 0, 1, 0, this.look);
    }
    // 두 발
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, [fx, fy, fz] = back ? bike.peg : bike.foot, rest = this.feet[i];
      _E.set(fx, fz + rest.ankle, sd * fy);
      _p.set(back ? 0.75 : 1, back ? 0.35 : 0.55, sd * (back ? 0.8 : 0.22));
      this.leg(i, root.localToWorld(_E), _p.applyQuaternion(this.rq), back ? 0.3 : 0.12);
    }
    // 두 손
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1;
      if (back) _t.set(bike.seat[0] - WAIST[0], bike.seat[1] + WAIST[2], sd * WAIST[1]);
      else _t.set(bike.grip3[0] - 0.075, bike.grip3[2] + 0.03, sd * (bike.grip3[1] - 0.005));
      root.localToWorld(_t);
      _p.set(back ? -0.5 : -0.25, back ? -0.55 : -1, sd * (back ? 0.9 : 0.6)).applyQuaternion(this.rq);
      this.arms.applyArm(i, _t, _p, 1);
    }
    const dir = (x, y, z) => V().set(x, y, z).normalize().applyQuaternion(this.rq);
    // (손잡이: 손바닥이 아래로 감아쥠. 허리: 손끝이 앞, 손바닥이 안쪽)
    this.hands.grip([-1, 1].map((sd) => (back ? { h: dir(0.93, -0.2, -sd * 0.3), n: dir(-0.3 * sd * sd, 0, -sd * 0.95) } : { h: dir(0.9, -0.3, 0), n: dir(-0.3, -0.9, 0) })), 1, back ? 0.35 : 0.95);
  }

  // 뼈를 스쿠터의 틀의 축 (x, y, z) 둘레로 ang 만큼
  turn(bone, x, y, z, ang) {
    if (Math.abs(ang) < 1e-4) return;
    _q.setFromAxisAngle(_v.set(x, y, z).applyQuaternion(this.rq), ang);
    bone.getWorldQuaternion(_q2).premultiply(_q);
    bone.quaternion.copy(bone.parent.getWorldQuaternion(_q).invert().multiply(_q2)).normalize();
    bone.updateWorldMatrix(false, true);
  }

  // 다리 i 의 발목을 to(월드)에. pole: 무릎이 나가는 쪽, out: 발끝을 바깥으로 연 각. 발은 정강이의 자식이 아니라 따로 옮긴다
  leg(i, to, pole, out) {
    const l = this.legs[i], rest = this.feet[i];
    l.up.updateWorldMatrix(true, true);
    l.up.getWorldPosition(_J); l.low.getWorldPosition(_K);
    const l1 = _J.distanceTo(_K), l2 = rest.shin.length() * l1 / l.low.position.length();
    const d = _v.copy(to).sub(_J).length(), max = (l1 + l2) * 0.985;
    if (d > max) to.copy(_J).addScaledVector(_v, max / d);
    twoBone(_J, to, l1, l2, pole, _K);
    aimAxis(l.up, _ax.copy(l.low.position).normalize(), _v.copy(_K).sub(_J).normalize());
    l.low.getWorldPosition(_K);
    aimAxis(l.low, _ax.copy(rest.shin).normalize(), _v.copy(to).sub(_K).normalize());
    // 발: 발판 위에 평평하게 앞을 본다(서 있을 때의 회전을 스쿠터의 앞으로 돌림)
    _q.copy(this.rq).multiply(_q2.setFromAxisAngle(_v.set(0, 1, 0), Math.PI / 2 + (i ? -out : out))).multiply(rest.q);
    l.foot.position.copy(l.foot.parent.worldToLocal(_E.copy(to)));
    l.foot.quaternion.copy(l.foot.parent.getWorldQuaternion(_q2).invert().multiply(_q)).normalize();
    l.foot.updateWorldMatrix(false, true);
  }
}
