// 손을 정한 자리로 보내는 팔(src/armpose.js ArmPose): 놓으면 클립의 팔로 돌아오는지, 팔꿈치의 굽는 면이 팔을 따라 도는지
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ArmPose } from '../src/armpose.js';

// the arms' part of the rig: bones along their own +Y, the elbows a little bent forward
function figure() {
  const holder = new THREE.Group(), root = new THREE.Group();
  holder.add(root);
  const bone = (name, parent, at, q) => {
    const b = new THREE.Bone();
    b.name = name; b.position.set(...at); if (q) b.quaternion.copy(q);
    parent.add(b);
    return b;
  };
  const body = bone('Body', root, [0, 1, 0]), chest = bone('Chest', body, [0, 0.4, 0]);
  const down = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
  const bent = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.25);
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    const sh = bone('Shoulder' + s, chest, [0.05 * x, 0, 0]);
    const up = bone('UpperArm' + s, sh, [0.12 * x, 0, 0], down);
    bone('Wrist' + s, bone('LowerArm' + s, up, [0, 0.25, 0], bent), [0, 0.22, 0]);
  }
  holder.updateMatrixWorld(true);
  return { holder, root };
}
const quats = (p) => p.arms.flatMap((a) => [a.up.quaternion.toArray(), a.low.quaternion.toArray()]);
const near = (a, b, e = 1e-6) => a.flat().forEach((v, i) => assert.ok(Math.abs(v - b.flat()[i]) < e, `${i}: ${v} / ${b.flat()[i]}`));
const over = [new THREE.Vector3(0.2, 1.8, 0.1), new THREE.Vector3(-0.2, 1.8, 0.1)];
const poles = [new THREE.Vector3(0.6, 0, 0.8), new THREE.Vector3(-0.6, 0, 0.8)];

test('클립이 팔을 다시 쓰지 않아도(앉은 자세) 놓으면 클립의 팔로 돌아온다', () => {
  const pose = new ArmPose(figure()), clip = quats(pose);
  // the mixer writes nothing in between: each frame must start from the clip's arm, not from the last frame's
  for (let w = 1; w > 0; w -= 0.1) { pose.release(); pose.apply(over, poles, w); }
  pose.release();
  near(quats(pose), clip);
});

test('한 프레임에 두 번 보내도 클립의 팔을 잊지 않는다', () => {
  const pose = new ArmPose(figure()), clip = quats(pose);
  pose.apply(over, poles, 0.5);
  pose.apply(over, poles, 1);
  pose.release();
  near(quats(pose), clip);
});

test('우리가 돌린 뒤 믹서가 새로 쓴 팔은 그대로 둔다', () => {
  const pose = new ArmPose(figure()), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 2.5);
  pose.apply(over, poles, 1);
  pose.arms[0].up.quaternion.copy(q);
  pose.release();
  near([pose.arms[0].up.quaternion.toArray()], [q.toArray()]);
});

test('굽는 면을 지키는 팔: 손은 그 자리에, 팔꿈치의 축은 팔의 면에 수직', () => {
  const pose = new ArmPose(figure());
  pose.measureHinge();
  pose.apply(over, poles, 1, 0, true);
  const P = (b) => b.getWorldPosition(new THREE.Vector3());
  pose.arms.forEach((a, i) => {
    const s = P(a.up), e = P(a.low), w = P(a.wrist);
    assert.ok(w.distanceTo(over[i]) < 1e-3);
    const n = e.clone().sub(s).cross(w.clone().sub(e)).normalize();
    const axis = pose.hinge[i].clone().applyQuaternion(a.up.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(axis.dot(n) > 0.999, `${axis.dot(n)}`);
  });
});
