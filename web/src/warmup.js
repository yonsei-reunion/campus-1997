// Keeping the browser answering while the loading screen does its heaviest work, and saying so when the GPU is lost.
import { $ } from './util.js';

// A turn for the browser between two long steps: it paints the bar, takes a key, draws its own window. Not a timer:
// a tab loading in the background gets its timers held to one a second (or a minute), a message is not held.
export const breathe = () => globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => {
  const c = new MessageChannel();
  c.port1.onmessage = () => r();
  c.port2.postMessage(0);
});

// The scene's shader programs compiled and linked a few at a time, the browser given a turn between. Without
// KHR_parallel_shader_compile (Chrome on Linux, some GPUs elsewhere) every link runs on the GPU process's main thread,
// the one that also draws the browser's own window and its other tabs: the first frame's hundred or so links in one
// go held the whole browser (0.75 s on a desktop here, many seconds on a slow GPU) with the bar stopped where it was.
// Each slice compiles the programs of some meshes and waits for their links as the first frame would (three's
// getUniforms: the link status, the logs, the uniforms), then breathes. One mesh per material and kind of mesh: the
// rare program it misses (a variant by the object) is linked in the first frame as before. `onSlice(f)`: the share
// of the meshes done since the last call. `root` is drawn in `scene` (its lights and fog: the programs it will ask for).
export async function compileInSlices(renderer, root, camera, target, onSlice, { budget = 40, scene = root } = {}) {
  const objs = [], seen = new Set();
  root.traverse((o) => {
    if (!o.material || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
    const g = o.geometry, mats = Array.isArray(o.material) ? o.material : [o.material];
    const kind = `${+!!o.isInstancedMesh}${+!!o.instanceColor}${+!!o.isSkinnedMesh}${+!!o.isBatchedMesh}${+!!o.receiveShadow}` +
      `|${g ? Object.keys(g.attributes).join() : ''}|${g?.morphAttributes?.position?.length || 0}`;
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
  let t = performance.now(), done = 0;
  for (let i = 0; i < objs.length; i++) {
    const prev = renderer.getRenderTarget();   // (the game's frames may draw between two slices)
    renderer.setRenderTarget(target);
    renderer.compile(objs[i], camera, lit);
    renderer.setRenderTarget(prev);
    for (const p of renderer.info.programs) if (!linked.has(p)) { linked.add(p); p.getUniforms(); }
    if (performance.now() - t > budget) {
      onSlice?.((i + 1 - done) / objs.length);
      done = i + 1;
      await breathe();
      t = performance.now();
    }
  }
  onSlice?.((objs.length - done) / objs.length);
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
    box.querySelector('button').addEventListener('click', () => location.reload());
    document.body.appendChild(box);
  }, { once: true });
}
