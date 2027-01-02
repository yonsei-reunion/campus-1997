// What the windows near the walker mirror: a small cube of the surroundings (materials.js windowGlass reads it within
// PROBE_FAR m of the camera), on the desktop's high-quality path alone. A cube a frame would cost six more scenes; this one
// is taken again only when the walker has gone STEP m from where the last was taken (or after STALE s: the season, the
// cells that came in), one face every third frame, so that a frame draws at most one small extra view of what stands
// within REACH m. The finished cube is then eased into the one on the glass over FADE frames: no jump from one place to
// the next. People, cars, the grass and the walker are left out (they would stand still in the glass).
// Measured with tools/probe_cost.mjs: TECH_NOTE.md 「렌더링」 (유리에 비치는 둘레).
import * as THREE from 'three';
import { GLASS_PROBE } from './materials.js';
import { DYNAMIC_LAYER } from './shadows.js';

const SIZE = 128, STEP = 5, STALE = 20, FADE = 12, REACH = 110, SKIP_FRAMES = 3;
// (small or far enough not to be made out in a window)
const LEFT_OUT = new Set(['grass', 'curbs', 'curb_lawn', 'far_forest', 'terrain_far', 'terrain_ridge', 'city']);

const dyn = new WeakMap();
function moves(o) {
  let v = dyn.get(o);
  if (v === undefined) {
    v = LEFT_OUT.has(o.name);
    if (!v) { let n = 0; o.traverse((c) => { if (n++ < 400 && c.isMesh && c.layers.isEnabled(DYNAMIC_LAYER)) v = true; }); }
    dyn.set(o, v);
  }
  return v;
}

export class GlassProbe {
  constructor(renderer, scene, chunks, shadows) {
    Object.assign(this, { renderer, scene, chunks, shadows, face: -1, fade: 0, t: 0, wait: 0, n: 0, on: true });
    const o = { type: THREE.HalfFloatType, generateMipmaps: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
    this.taken = new THREE.WebGLCubeRenderTarget(SIZE, o);             // the one being drawn, a face at a time
    this.shown = new THREE.WebGLCubeRenderTarget(SIZE, { ...o, depthBuffer: false });   // the one on the glass
    this.cube = new THREE.CubeCamera(0.5, REACH, this.taken);
    this.at = new THREE.Vector3(1e9, 0, 0);
    // (the new cube over the old one, face by face: a triangle over the view, its blend the step of the easing)
    this.mix = new THREE.ShaderMaterial({
      uniforms: { uCube: { value: this.taken.texture }, uInv: { value: new THREE.Matrix4() }, uK: { value: 1 } },
      vertexShader: 'varying vec3 vD; uniform mat4 uInv; void main(){ vD = (uInv * vec4(position.xy, 1.0, 1.0)).xyz; gl_Position = vec4(position.xy, 0.5, 1.0); }',
      fragmentShader: 'uniform samplerCube uCube; uniform float uK; varying vec3 vD; void main(){ vec3 c = textureCube(uCube, vD).rgb;'
        + ' gl_FragColor = vec4(any(isnan(c)) ? vec3(0.0) : clamp(c, 0.0, 20.0), uK); }',
      transparent: true, depthTest: false, depthWrite: false,
    });
    const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(tri, this.mix);
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene().add(this.quad);
    GLASS_PROBE.uProbe.value = this.shown.texture;
    this.K = GLASS_PROBE.uProbeK;
  }

  // once a frame before the scene is drawn. on: the walk is going on the high-quality path
  update(camera, dt, on) {
    if (!on || !this.on) { GLASS_PROBE.uProbeK.value = 0; this.at.x = 1e9; this.face = -1; this.fade = 0; return; }
    this.t += dt;
    if (this.fade > 0) { this.ease(); return; }
    if (this.face < 0) {
      if (camera.position.distanceTo(this.at) < STEP && this.t < STALE) return;
      this.first = this.at.x > 1e8;
      this.at.copy(camera.position);
      this.t = 0;
      this.face = 0;
      this.cube.position.copy(this.at);
      if (this.cube.coordinateSystem !== this.renderer.coordinateSystem) {
        this.cube.coordinateSystem = this.renderer.coordinateSystem;
        this.cube.updateCoordinateSystem();
      }
      this.cube.updateMatrixWorld(true);
      this.wait = 0;
    }
    if (this.wait-- > 0) return;
    this.wait = SKIP_FRAMES - 1;
    this.draw(this.face++);
    if (this.face === 6) { this.face = -1; this.fade = this.first ? 1 : FADE; }
  }

  draw(i) {
    const { renderer, scene, chunks } = this, cam = this.cube.children[i];
    const hid = [], tm = renderer.toneMapping, rt = renderer.getRenderTarget(), clear = renderer.autoClear;
    for (const o of scene.children) if (o.visible && moves(o)) { o.visible = false; hid.push(o); }
    // (the sun's shadow map as the last frame left it: shadows.js draws into it in the next render of the scene, which is the
    // frame's own, and would hand the target back here at the cube's first face)
    const due = this.shadows.pending;
    this.shadows.pending = null;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.autoClear = true;
    // (the matrices are the last frame's: three would else walk the whole scene for them once more, half the cost of a face)
    const walk = scene.matrixWorldAutoUpdate;
    scene.matrixWorldAutoUpdate = false;
    chunks?.cull(cam);
    try {
      renderer.setRenderTarget(this.taken, i);
      renderer.render(scene, cam);
    } finally {
      chunks?.restore();
      for (const o of hid) o.visible = true;
      renderer.setRenderTarget(rt);
      renderer.toneMapping = tm;
      renderer.autoClear = clear;
      this.shadows.pending = due;
      scene.matrixWorldAutoUpdate = walk;
    }
    this.n++;
  }

  // a step of the easing: the new cube laid over the shown one so that after the last step it is all there is
  ease() {
    const { renderer, mix } = this, rt = renderer.getRenderTarget(), clear = renderer.autoClear;
    mix.uniforms.uK.value = 1 / this.fade;
    renderer.autoClear = false;
    for (let i = 0; i < 6; i++) {
      const c = this.cube.children[i];
      mix.uniforms.uInv.value.copy(c.matrixWorld).setPosition(0, 0, 0).multiply(c.projectionMatrixInverse);
      renderer.setRenderTarget(this.shown, i);
      renderer.render(this.quadScene, c);
    }
    renderer.setRenderTarget(rt);
    renderer.autoClear = clear;
    const k = 1 / this.fade;
    GLASS_PROBE.uProbeAt.value.lerp(this.at, k);
    if (this.first) GLASS_PROBE.uProbeAt.value.copy(this.at);
    GLASS_PROBE.uProbeK.value = 1;
    this.fade--;
  }
}
