// What 활천대's pool (./fountain.js) and 청송대's brook (./brook.js) share besides the GLSL of ./ripples.js: the FFT ripples
// and the caustics (Ultra Water, ./ultra-water/), the material's common uniforms, the list of things falling in and their
// rings, and when any of it is worked out: only while the water is on screen and near, every second frame on phones.
// Each water has its own shader, mesh, place of the falling (_spawn), box for the view test (_near · _inView) and what else goes on
// every frame (_tick).
import * as THREE from 'three';
import { OceanSim, defaultOceanParams } from './ultra-water/OceanSim.js';
import { WaveCaustics } from './ultra-water/Caustics.js';

const N = 64;
export const CASCADES = [4.5, 1.5, 0.5, 0.19];    // 4.5 = 3 x 1.5 = 9 x 0.5 exactly, so the caustic tile (the three longer ones summed) tiles

// a light breeze over a few metres of fetch: fine wind ripples
const breeze = (own) => ({
  ...defaultOceanParams(),
  windSwell: 0,
  gamma: 1.5,
  shortWavesFade: 0.002,     // metres: keep the centimetre ripples the ocean preset cuts away
  capillaryFade: 0.003,
  waveScale: 1.0,
  swellScale: 0,
  timeScale: 1,
  ...own,
});

export class RippledWater {
  // wind: what of the ocean's parameters is this water's own; depth: of the caustics' bed (m); impacts: how many rings
  // the shader holds, of the radius `size` (m) at first; sunDir: towards the sun
  constructor(renderer, sunDir, { wind, depth, impacts, size, mobile = false }) {
    this.renderer = renderer;
    this.sunDir = sunDir;
    this.mobile = mobile;
    this.frame = 0;
    this.time = 0;
    this.frustum = new THREE.Frustum();
    this.m4 = new THREE.Matrix4();
    this.sim = new OceanSim(renderer, breeze(wind), { n: N, cascades: CASCADES });
    this.caustics = new WaveCaustics(renderer, this.sim, { cascades: [0, 1, 2], depth, cells: mobile ? 128 : 192, res: mobile ? 256 : 512, samples: mobile ? 0 : 4 });
    this.impacts = Array.from({ length: impacts }, () => new THREE.Vector4());      // x, z (world), age (s), amplitude (m)
    this.sizes = new Array(impacts).fill(size);
    this.life = new Array(impacts).fill(0);
  }

  // this.material: the shaders over the common uniforms (ripples.js waterPars) and the water's own. textures: what must not
  // be cloned (UniformsUtils.merge would), put in after the merge; opts: more of the material's (its name)
  _makeMaterial(scene, sun, { vertexShader, fragmentShader, uniforms, textures, ...opts }) {
    const env = scene.environment, h = env.image.height, maxMip = Math.log2(h) - 2, sl = this.sim.slope;
    this.material = new THREE.ShaderMaterial({
      ...opts,
      vertexShader,
      fragmentShader,
      lights: true,
      fog: true,
      defines: {
        ENVMAP_TYPE_CUBE_UV: '',
        CUBEUV_TEXEL_WIDTH: 1 / (3 * Math.max(Math.pow(2, maxMip), 7 * 16)),
        CUBEUV_TEXEL_HEIGHT: 1 / h,
        CUBEUV_MAX_MIP: maxMip.toFixed(1),
      },
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog, {
        uEnvI: { value: scene.environmentIntensity ?? 1 },
        uLength: { value: new THREE.Vector4(...CASCADES) },
        uCausticL: { value: this.caustics.length },
        uCausticOn: { value: 1 },
        uTime: { value: 0 },
        uSunDir: { value: this.sunDir.clone() },
        uSunColor: { value: sun.color.clone().multiplyScalar(sun.intensity) },
        uSkyColor: { value: new THREE.Color(0xcfe0ff).multiplyScalar(0.35) },
        uImpactSize: { value: this.sizes },        // (merge() copies an array: the shader keeps the sizes of this moment)
        ...uniforms,
      }]),
    });
    Object.assign(this.material.uniforms, {
      uEnvMap: { value: env },
      uSlope0: { value: sl[0] }, uSlope1: { value: sl[1] }, uSlope2: { value: sl[2] }, uSlope3: { value: sl[3] },
      uCaustics: { value: this.caustics.texture },
      uImpact: { value: this.impacts },
      ...textures,
    });
  }

  // start with a full set of rings at staggered ages, and one sim step so the slopes aren't empty
  _start(ages) {
    for (let i = 0; i < this.impacts.length; i++) this._spawn(i, Math.random() * ages);
    this._step(1 / 30);
  }

  _step(dt) {
    const r = this.renderer, prev = r.getRenderTarget();
    this.sim.update(dt);
    this.caustics.update(this.sunDir);
    r.setRenderTarget(prev);
    const u = this.material.uniforms, sl = this.sim.slope;
    u.uSlope0.value = sl[0]; u.uSlope1.value = sl[1]; u.uSlope2.value = sl[2]; u.uSlope3.value = sl[3];
  }

  // a ring of radius `size` starts at (x, z) (three coordinates), or is `age` seconds old already
  _ring(i, x, z, amp, size, life, age = 0) {
    this.impacts[i].set(x, z, age, amp);
    this.sizes[i] = size;
    this.life[i] = life;
  }

  // once per frame, before the scene is drawn
  update(dt, camera) {
    this.time += dt;
    this.material.uniforms.uTime.value = this.time;
    this._tick?.();
    if (!this._near(camera.position)) return;
    this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m4);
    if (!this._inView(this.frustum)) return;
    for (let i = 0; i < this.impacts.length; i++) {
      this.impacts[i].z += dt;
      if (this.impacts[i].z > this.life[i]) this._spawn(i);
    }
    this.frame++;
    this.simDt = (this.simDt || 0) + dt;
    if (this.mobile && this.frame % 2) return;
    this._step(this.simDt);
    this.simDt = 0;
  }
}
