// Playback shared by the player, the crowd and the character viewer.
import * as THREE from 'three';

export function startMotion(a, speeds) {
  const { actions, tall, mixer } = a;
  // the walks, slowest first: clip -> its speed over the ground at this person's size
  for (const n of WALKS) if (actions[n] && speeds[n]) a.walks[n] = speeds[n] * tall;
  if (!Object.keys(a.walks).length) a.walks.walk = a.walkSpeed;
  for (const n of RUNS) if (actions[n] && speeds[n]) a.runs[n] = speeds[n] * tall;
  if (!Object.keys(a.runs).length && actions.sprint) a.runs.sprint = a.runSpeed;
  mixer.addEventListener('finished', ({ action }) => {
    if (a.current === action) play(a, a.after || a.stand, { fade: 0.3 });
  });
  play(a, 'idle', { fade: 0 });
}

// Three's crossFadeFrom always fades the last action from full weight. A second change halfway
// through a stride would bring a barely visible pose straight to the front. Keep all the poses
// on screen at their current weights and ease the whole mixture towards the new one.
export class MotionMixer extends THREE.AnimationMixer {
  blend = null;

  stopAllAction() {
    this.blend = null;
    return super.stopAllAction();
  }

  update(dt) {
    const b = this.blend;
    if (b) {
      b.elapsed += dt * this.timeScale;
      const t = Math.min(1, b.elapsed / b.duration);
      const left = 1 - t * t * (3 - 2 * t);
      let weight = 1;
      for (const { action, start } of b.out) {
        if (t === 1) action.stop();
        else {
          action.setEffectiveWeight(start * left);
          weight -= start * left;
        }
      }
      b.to.setEffectiveWeight(Math.max(0, weight));
      if (t === 1) this.blend = null;
    }
    return super.update(dt);
  }
}

export function play(a, name, opts = {}) {
  const act = a.actions[name] || a.actions.idle;
  if (!act) return null;
  const fade = opts.fade ?? 0.25;
  if (a.current === act && !opts.once && (fade || !a.mixer.blend)) return act;
  const out = [];
  let weight = 1;
  for (const action of Object.values(a.actions)) {
    if (action === act || !action.isScheduled()) continue;
    const start = action.getEffectiveWeight();
    if (!fade || start <= 0) action.stop();
    else {
      out.push({ action, start });
      weight -= start;
    }
  }
  // Reversing a fade resumes the outgoing clip right where it is.
  if (!act.isScheduled() || opts.once || act.loop === THREE.LoopOnce) act.reset();
  act.setLoop(opts.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
  act.clampWhenFinished = !!opts.once;
  act.timeScale = opts.speed ?? 1;
  act.enabled = true;
  act.setEffectiveWeight(Math.max(0, weight));
  act.play();
  a.mixer.blend = out.length ? { to: act, out, duration: fade, elapsed: 0 } : null;
  a.current = act;
  a.after = opts.once ? opts.then || null : null;
  return act;
}

export const gesturing = (a) => a.current && a.current.loop === THREE.LoopOnce && a.current.isRunning();

const WALKS = ['step', 'walk-slow', 'walk', 'walk-fast', 'walk-brisk'];
// the runs: 'sprint' a jog (2.9 m/s), 'run' a run (4.6 m/s on the men's rig: the walker's 6.2 m/s at 1.4 times, not
// the jog's 2.1 times; blender/mocap.py STRIDE_RUN)
const RUNS = ['sprint', 'run'];
// where in its cycle a clip has the left foot come down as the others do at their start ('run' starts on the right)
const PHASE = { run: 0.5 };
const STANDS = /^(idle|talk|phone)/;
// the clip follows the ground speed: by the clip's measured foot speed, so feet do not slide.  Of the walks the one
// whose own pace is nearest is played (kept until the speed is a quarter off it, so that it does not flicker between
// two), and a walk or the run comes in at the stride the one before had reached (the cycles start on the same foot).
// Standing: the clip `a.stand`; from one standing clip to another slowly (the feet stand differently in each).
export function locomotion(a, speed, runThreshold = 3.6) {
  if (gesturing(a)) return;
  // Settle on both feet as the last few centimetres of a stop ease out.
  if (Math.abs(speed) < (a.gait ? 0.12 : 0.18)) {
    a.gait = null;
    play(a, a.stand, { fade: a.current && STANDS.test(a.current.getClip().name) ? 0.9 : 0.2 });
    return;
  }
  const v = Math.abs(speed);
  const gaits = v > runThreshold && Object.keys(a.runs).length ? a.runs : a.walks;
  let name = gaits[a.gait] ? a.gait : null;
  if (!name || v > gaits[name] * 1.28 || v < gaits[name] * 0.78) {
    name = null;
    for (const n in gaits) if (!name || Math.abs(Math.log(v / gaits[n])) < Math.abs(Math.log(v / gaits[name]))) name = n;
    a.gait = name;
  }
  stride(a, name, speed / gaits[name]);
}
// turning on the spot: short steps round ('step': the slow walk's steps at 0.4 of their length, blender/mocap.py), or
// the slow walk slowly on a rig without it
export function turnStep(a) {
  if (gesturing(a)) return;
  if (!a.actions.step) { locomotion(a, 0.45); return; }
  a.gait = null;
  stride(a, 'step', 1.25);
}

// Match footfalls throughout a change of pace, even when a stop is interrupted. The clips
// have different lengths, so the same fraction of a cycle must pass in each one per frame.
const MOVING = /^(walk|sprint|run|step)/;
function stride(a, name, rate) {
  const act = play(a, name, { fade: 0.14 });
  act.timeScale = rate;
  const b = a.mixer.blend;
  if (!b) return;
  const duration = act.getClip().duration;
  let aligned = false;
  for (const { action } of b.out) {
    const clip = action.getClip();
    if (!MOVING.test(clip.name)) continue;
    if (!aligned) {
      const phase = action.time / clip.duration - (PHASE[clip.name] || 0) + (PHASE[name] || 0);
      act.time = (phase - Math.floor(phase)) * duration;
      aligned = true;
    }
    action.timeScale = rate * clip.duration / duration;
  }
}
