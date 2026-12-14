import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G, R, bounceDrop, dribblePeriod } from '../src/ballpose.js';
import { MotionMixer, startMotion, play, locomotion, turnStep } from '../src/motion.js';

function actor() {
  const root = new THREE.Group(), mixer = new MotionMixer(root), actions = {};
  for (const [name, duration, x] of [
    ['idle', 2, 0], ['step', 1.3, 1], ['walk', 1, 2], ['run', 0.7, 3], ['wave', 0.5, 4], ['talk', 1, 5],
  ]) {
    const track = new THREE.NumberKeyframeTrack('.position[x]', [0, duration], [x, x + 0.5]);
    actions[name] = mixer.clipAction(new THREE.AnimationClip(name, duration, [track]));
  }
  const a = { mixer, actions, root, stand: 'idle', tall: 1, walks: {}, runs: {} };
  startMotion(a, { step: 0.3, walk: 1.3, run: 4.5 });
  mixer.update(0);
  return a;
}

const active = a => Object.values(a.actions).filter(x => x.isScheduled());
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('출발 · 달리기 · 정지를 연달아 바꿔도 보이던 자세에서 이어짐', () => {
  const a = actor();
  for (const speed of [1, 5, 0, 0.3, 1.2, 0, 1.4, 0]) {
    const x = a.root.position.x;
    locomotion(a, speed);
    a.mixer.update(0);
    near(a.root.position.x, x);
    a.mixer.update(0.04);
    near(active(a).reduce((sum, act) => sum + act.getEffectiveWeight(), 0), 1);
  }
  a.mixer.update(0.5);
  assert.deepEqual(active(a).map(x => x.getClip().name), ['idle']);
});

test('걸음과 달리기를 섞는 동안에도 같은 쪽 발을 디딤', () => {
  const a = actor();
  locomotion(a, 1.3);
  a.mixer.update(0.4);
  locomotion(a, 5);
  const phase = act => act.time / act.getClip().duration;
  for (let i = 0; i < 6; i++) {
    a.mixer.update(0.02);
    near((phase(a.actions.run) + 0.5) % 1, phase(a.actions.walk));
  }
  turnStep(a);
  a.mixer.update(0.04);
  near(phase(a.actions.step), phase(a.actions.walk));
  locomotion(a, -1.3);
  a.mixer.update(0.2);
  near(a.current.timeScale, -1);
});

test('인사가 끝나면 다음 동작으로 넘어가고, 중단된 인사가 새 동작을 끊지 않음', () => {
  const a = actor();
  play(a, 'wave', { once: true, then: 'talk' });
  a.mixer.update(0.4);
  locomotion(a, 1.3);
  assert.equal(a.current, a.actions.wave);
  a.mixer.update(0.12);
  assert.equal(a.current, a.actions.talk);
  play(a, 'wave', { once: true });
  a.mixer.update(0.4);
  play(a, 'walk', { fade: 0.3 });
  a.mixer.update(0.15);
  assert.equal(a.current, a.actions.walk);
  play(a, 'idle', { fade: 0 });
  a.mixer.update(0);
  assert.equal(active(a).length, 1);
  near(a.root.position.x, 0);
});

test('드리블은 손에서 부드럽게 방향을 바꾸고 반 주기에 바닥에 닿음', () => {
  for (const speed of [0, 0.5, 3, 6]) {
    const half = dribblePeriod(speed) / 2;
    const height = (speed ? 0.96 : 0.8) - R;
    const y = t => height + R - bounceDrop(height, half, t / (2 * half));
    near(y(0), height + R);
    near(y(half), R);
    near(y(2 * half), y(0));
    const h = 1e-4, t = half * 0.7;
    near(y(h), y(0));
    near(y(t), y(2 * half - t));
    near((2 * y(t) - y(t - h) - y(t + h)) / (h * h), G);
    for (let i = 0; i < 60; i++) assert.ok(y(i * half / 60) > y((i + 1) * half / 60));
  }
});
