// Keeping the browser answering while the loading screen does its heaviest work, and saying so when the GPU is lost.
import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { $, SERIAL } from './util.js';
import { track } from './ga.js';
import { ev } from './gpulog.js';

// A turn for the browser between two long steps: it paints the bar, takes a key, draws its own window. Not a timer:
// a tab loading in the background gets its timers held to one a second (or a minute), a message is not held.
export const breathe = () => globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => {
  const c = new MessageChannel();
  c.port1.onmessage = () => r();
  c.port2.postMessage(0);
});

// A turn in which the browser also draws a frame: the next animation frame, then a message, so that the page's next
// slice comes after that frame is painted and not inside it. A yield (breathe) lets other tasks in but does not bring a
// frame each time: Chrome puts rendering first only after it has waited 100 ms, so the loading screen's slices ran
// together into gaps of 100 – 150 ms (2026-12-01). A tab in the background draws no frames: a yield there, and when it
// is hidden while waiting for one.
export function paintTurn() {
  if (document.hidden) return breathe();
  return new Promise((r) => {
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      document.removeEventListener('visibilitychange', go);
      const c = new MessageChannel();
      c.port1.onmessage = () => r();
      c.port2.postMessage(0);
    };
    requestAnimationFrame(go);
    document.addEventListener('visibilitychange', go);
  });
}

// The scene's shader programs compiled and linked a few at a time, the browser given a turn between. Without
// KHR_parallel_shader_compile (Chrome on Linux, some GPUs elsewhere) every link runs on the GPU process's main thread,
// the one that also draws the browser's own window and its other tabs: the first frame's hundred or so links in one
// go held the whole browser (0.75 s on a desktop here, many seconds on a slow GPU) with the bar stopped where it was.
// Each slice compiles the programs of some meshes and waits for their links as the first frame would (three's
// getUniforms: the link status, the logs, the uniforms), then breathes. One mesh per material and kind of mesh: the
// rare program it misses (a variant by the object) is linked in the first frame as before. `onSlice(f)`: the share
// of the meshes done since the last call. `root` is drawn in `scene` (its lights and fog: the programs it will ask for).
// `casts(o)`: the mesh is drawn into the sun's shadow map as well (its depth program too, depthMaterial below).
// `rest`: the turn between two slices (breathe, or paintTurn on the loading screen).
export async function compileInSlices(renderer, root, camera, target, onSlice, { budget = 40, scene = root, casts = null, rest = breathe } = {}) {
  const objs = [], seen = new Set();
  root.traverse((o) => {
    if (!o.material || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
    const g = o.geometry, mats = Array.isArray(o.material) ? o.material : [o.material];
    const kind = `${+!!o.isInstancedMesh}${+!!o.instanceColor}${+!!o.isSkinnedMesh}${+!!o.isBatchedMesh}${+!!o.receiveShadow}` +
      `|${g ? Object.keys(g.attributes).join() : ''}|${g?.morphAttributes?.position?.length || 0}` +
      (casts?.(o) ? `|${o.customDepthMaterial?.uuid ?? 'd'}` : '');
    let fresh = false;
    for (const m of mats) { const k = m.uuid + kind; if (!seen.has(k)) { seen.add(k); fresh = true; } }
    if (fresh) objs.push(o);
  });
  // (three's compile walks the whole scene for its lights on every call, 1.4 ms here, 0.46 s over a load's 320 calls:
  // a stand-in that has the scene's fog and environment and walks only the lights found once)
  const lights = [];
  scene.traverseVisible((o) => { if (o.isLight) lights.push(o); });
  const lit = Object.create(scene);
  lit.traverseVisible = (f) => { for (const l of lights) f(l); };
  const linked = new Set(renderer.info.programs);
  // (the shadow pass keys its programs with the lights of the scene's own render state, set up by the frame that
  // draws it after the pass: in the first frame still empty, unless a compile of the scene has set it up)
  if (casts) renderer.compile(new THREE.Object3D(), camera, scene);
  // (... and draws without the scene's fog: three's empty scene)
  const bare = Object.create(lit);
  bare.fog = null;
  const depths = new Map();
  let t = performance.now(), done = 0;
  for (let i = 0; i < objs.length; i++) {
    const o = objs[i];
    const prev = renderer.getRenderTarget();   // (the game's frames may draw between two slices)
    renderer.setRenderTarget(target);
    renderer.compile(o, camera, lit);
    if (casts?.(o)) {
      const d = Object.create(o);              // (the mesh as the shadow pass draws it: its own depth material)
      d.children = [];
      d.visible = true;
      d.material = Array.isArray(o.material) ? o.material.map((m) => depthMaterial(o, m, depths)) : depthMaterial(o, o.material, depths);
      renderer.compile(d, camera, bare);
    }
    renderer.setRenderTarget(prev);
    for (const p of renderer.info.programs) if (!linked.has(p)) { linked.add(p); p.getUniforms(); }
    if (performance.now() - t > budget) {
      onSlice?.((i + 1 - done) / objs.length);
      done = i + 1;
      await rest();
      t = performance.now();
    }
  }
  onSlice?.((objs.length - done) / objs.length);
}

// What is set in after the loading screen (a campus cell: chunks.js, the town: lateparts.js), compiled before it is drawn:
// with KHR_parallel_shader_compile in the background, else a few links at a time between the frames (compileInSlices),
// not all in the frame that first shows it. `root` need not be in `scene` yet: drawn with the scene's lights and fog.
let lateTarget = null;
// (whether the browser compiles in the background, and may here: util.js SERIAL)
export const parallelCompile = (renderer) => !SERIAL && renderer.extensions.has('KHR_parallel_shader_compile');
export async function compileLate(renderer, root, camera, scene) {
  const warm = lateTarget ||= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  if (parallelCompile(renderer)) {
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(warm);
    const c = renderer.compileAsync(root, camera, scene);
    renderer.setRenderTarget(prev);
    await c;
    ev('늦은 컴파일 끝');
  } else await compileInSlices(renderer, root, camera, warm, null, { budget: 8, scene });
}

// groups compiled in the background, where the browser does that, while the page goes on loading; prepare(group): what has
// to be on its materials first, for the programs to be the frame's
export function compileAhead(renderer, groups, camera, scene, prepare) {
  if (!parallelCompile(renderer)) return;
  const warm = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  groups.forEach(prepare);
  renderer.setRenderTarget(warm);
  const early = groups.map((g) => renderer.compileAsync(g, camera, scene));
  renderer.setRenderTarget(null);
  Promise.all(early).catch(() => {}).finally(() => warm.dispose());
}

// The material three's shadow pass draws a mesh with (WebGLShadowMap getDepthMaterial, three r170), for its program:
// the mesh's own depth material, or a packed-depth one with the material's map when it cuts out (alphaTest), drawn
// from the side facing away from the light. A program is found by its key, so a stand-in with the same settings
// links the one the pass will use. `cache`: the stand-ins made so far, by material (kept: disposed, they would take
// their programs with them before the first frame came to them).
const DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
const AWAY = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
function depthMaterial(o, m, cache) {
  let r = o.customDepthMaterial;
  if (!r) {
    r = cache.get(m);
    if (!r) cache.set(m, r = DEPTH.clone());
  }
  r.side = m.shadowSide ?? AWAY[m.side];
  for (const k of ['visible', 'wireframe', 'alphaMap', 'alphaTest', 'map', 'clipShadows', 'clippingPlanes', 'clipIntersection',
    'displacementMap', 'displacementScale', 'displacementBias']) r[k] = m[k];
  return r;
}

// The full-screen passes' shader programs (post.js: N8AO's, the TAA's, the eye's, the bloom's, the film's), linked a
// few at a time as compileInSlices does: the first frame's links after the scene's, 70 ms of the 0.4 s it held the
// browser (N8AO's AO alone 50 ms). Their materials are found in the passes' own fields and those of their quads; a
// quad draws as a scene of its own (no lights, no fog) into a render target. three's OutputPass sets its defines
// when it draws (from the renderer's tone mapping and colour space): drawn once into the target instead.
export async function compilePasses(renderer, passes, target, { budget = 40, rest = breathe } = {}) {
  const mats = new Set(), seen = new Set();
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (v.isMaterial) { if (v.isShaderMaterial) mats.add(v); return; }
    if (v.isMesh) { walk(v.material, depth); return; }
    if (v.isObject3D || v.isTexture || v.isRenderTarget || v.isBufferGeometry || v.isWebGLRenderer || depth > 2) return;
    for (const k of Object.keys(v)) walk(v[k], depth + 1);
  };
  const prev = renderer.getRenderTarget();
  for (const p of passes) {
    if (!p.enabled) continue;
    if (!(p instanceof OutputPass)) { walk(p, 0); continue; }
    const screen = p.renderToScreen;            // (the composer sets it before each pass it draws)
    p.renderToScreen = false;
    p.render(renderer, target, { texture: null });
    p.renderToScreen = screen;
    renderer.setRenderTarget(prev);
  }
  const quad = new THREE.Mesh(new THREE.BufferGeometry());
  quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
  quad.frustumCulled = false;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const linked = new Set(renderer.info.programs);
  let t = performance.now();
  for (const m of mats) {
    quad.material = m;
    const prev = renderer.getRenderTarget();   // (the game's frames may draw between two slices)
    renderer.setRenderTarget(m.userData.toScreen ? null : target);     // (tone-mapped and encoded where it draws to the screen)
    renderer.compile(quad, cam);
    renderer.setRenderTarget(prev);
    for (const p of renderer.info.programs) if (!linked.has(p)) { linked.add(p); p.getUniforms(); }
    if (performance.now() - t > budget) { await rest(); t = performance.now(); }
  }
  quad.geometry.dispose();
}

// The scene drawn a few meshes at a time into a small target, the view's culling as the frame's: what the first frame
// would send up to the GPU as it went (each mesh's buffers, 68 MB in 3,000 calls on a desktop, and the textures it
// draws with) sent between the browser's turns instead. A stand-in scene holds the lights and one slice of the meshes
// (three draws a scene's children). The textures go up one at a time before the draw that needs them: a slice's own
// three textures took 47 ms (a person's 1280² map and its like, with their mipmaps). `step`: meshes per draw, few
// enough that one draw stays well inside the budget. The game's sun shadow pass draws only for the scene itself
// (shadows.js): its static cache is drawn ahead on its own (SunShadows.prime).
export async function drawInSlices(renderer, scene, camera, target, { budget = 40, step = 16, rest = breathe } = {}) {
  scene.updateMatrixWorld();
  const lights = [], objs = [];
  scene.traverseVisible((o) => {
    if (o.isLight) lights.push(o);
    else if (o.material && (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.layers.test(camera.layers)) objs.push(o);
  });
  const part = Object.create(scene);
  part.matrixWorldAutoUpdate = false;
  const sent = new Set();
  let t = performance.now();
  const turn = async () => { if (performance.now() - t > budget) { await rest(); t = performance.now(); } };
  for (let i = 0; i < objs.length; i += step) {
    const some = objs.slice(i, i + step);
    for (const o of some) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const k in m) {
          const v = m[k];
          if (!v?.isTexture || sent.has(v)) continue;
          sent.add(v);
          renderer.initTexture(v);         // (nothing to do for one already up)
          await turn();
        }
      }
    }
    part.children = lights.concat(some);
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(part, camera);
    renderer.setRenderTarget(prev);
    await turn();
  }
}

// The WebGL context lost (the GPU process reset: a driver's watchdog, out of video memory; phones' shadow pass did it,
// main.js): nothing would move again and the loading bar would stay where it was. While loading, one reload by itself
// (not again within two minutes, so a GPU that always fails is not reloaded over and over); otherwise a card that says
// so, with the reload under a button.
export function watchContext(canvas) {
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    const loading = !$('#loadblock')?.classList.contains('done');
    let last = 0;
    try { last = +sessionStorage.getItem('y97-lost') || 0; } catch {}
    track('gl_lost', { loading: loading ? 1 : 0, stage: loading ? $('#loadtext')?.textContent : undefined });
    window.__glLost = { t: Math.round(performance.now()), loading, gpu: window.__gpu?.line, asked: window.__gpu?.asked, ev: (window.__ev ?? []).slice(-8),
      hist: window.__gpu?.hist.slice(-5), rewrites: window.__gpu?.rewrites };       // (the device tools read it)
    if (loading && Date.now() - last > 120e3) {
      try { sessionStorage.setItem('y97-lost', String(Date.now())); } catch {}
      location.reload();
      return;
    }
    if ($('#gl-lost')) return;
    const box = document.createElement('div');
    box.id = 'gl-lost';
    box.setAttribute('role', 'alert');
    box.innerHTML = '<p><b>그래픽 카드가 화면 그리기를 멈췄어요</b><span>다른 탭이나 프로그램을 닫고 다시 불러오면 대개 이어집니다.</span></p><button type="button">다시 불러오기</button>';
    // (gpulog.js, a real phone's trial: what the context had asked for when it was lost)
    if (window.__gpu) {
      const now = performance.now();
      const last = (window.__ev ?? []).slice(-3).map(([t, n]) => `${n} ${((now - t) / 1000).toFixed(1)}초 전`).join(', ');
      box.querySelector('span').textContent += ` ${window.__gpu.line} · 직전: ${last || '없음'} · ${window.__gpu.asked}`;
    }
    box.querySelector('button').addEventListener('click', () => location.reload());
    document.body.appendChild(box);
  }, { once: true });
}
