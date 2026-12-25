// 신촌의 집에 가려져 그리지 않는 것(web/src/towncover.js)이 화면에서 정말 보이지 않는 것뿐인지 본다. 동네의 집 · 캠퍼스
// 메시를 다시 만들거나 towncover.js 를 고친 뒤에 돌린다. 하나라도 어긋나면 끝 코드 1.
//   node tools/towncover_check.mjs --port <포트> [--views 300] [--seed 1]
// 1. 높이: 속이 찬 지도(solidMap)가 동네 메시를 위에서 본 높이보다 높은 집. 5칸이 넘으면 이름을 적음(가게 줄의 물러난
//    꼭대기층이면 STEPPED 에 더함)
// 2. 그림: 신촌 길의 임의 자리 · 방향에서 가림을 켠 그림과 끈 그림을 같은 순간에 그려 픽셀을 비교.
//    앞집의 이음매(한 픽셀 폭)로 뒤가 비치던 것은 따로 세고 어긋남으로 치지 않음
// 램 4 GB 아이폰의 길(작은 텍스처 모드)로 연다. 300 자리에 약 40초.
import { openGame } from './lib/game.mjs';
import { DEVICES } from './lib/device_rules.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; };
const D = DEVICES.iphone;
const g = await openGame({ port: opt('port'), size: D.size, context: { ...D.context, serviceWorkers: 'block' },
  ready: () => window.__y97?.bird && !document.querySelector('#start')?.disabled, settle: 500 });
let r;
try {
  await g.walk({ x: -147, y: -606, yaw: 0 }, 1000);
  await g.page.waitForFunction(() => window.__y97.townCover && window.__y97.townLoaded, null, { timeout: 60_000 });
  await g.wait(5000);
  r = await g.eval(async ([N, SEED]) => {
    const Y = window.__y97, R = Y.renderer, S = Y.scene, cam = Y.camera, C = Y.chunks, t = Y.townCover, K = Y.kitCull, M = t.map;
    R.setAnimationLoop(null);
    const RT = Object.getPrototypeOf(Y.post.composer.renderTarget1).constructor, V = cam.position.constructor;
    const { town } = await (await fetch('data/campus.json')).json();
    const within = (b, x, y, m) => { const dx = x - b[0], dy = y - b[1], c = Math.cos(b[4]), s = Math.sin(b[4]); return b[6] > 0 && Math.abs(dx * c + dy * s) < b[2] / 2 + m && Math.abs(dy * c - dx * s) < b[3] / 2 + m; };

    // ---- 위에서 본 높이 (동네의 재질을 잠시 높이로 바꿔 직교로 그림)
    const T = await import('/node_modules/.vite/deps/three.js');
    const mat = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float h; void main() { vec4 w = modelMatrix * vec4(position, 1.); h = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying float h; void main() { gl_FragColor = vec4(h, 0., 0., 1.); }' });
    const sc = new T.Scene();
    for (const p of await Y.townReady) p.traverse((o) => { if (!o.isMesh) return; const m = new T.Mesh(o.geometry, mat); m.matrixAutoUpdate = m.frustumCulled = false; o.updateWorldMatrix(true, false); m.matrix.copy(o.matrixWorld); sc.add(m); });
    const top = new T.OrthographicCamera(0, M.nx, M.ny, 0, 1, 500);
    top.position.set(M.x0, 300, -M.y0); top.rotation.x = -Math.PI / 2; top.updateMatrixWorld();
    const ht = new T.WebGLRenderTarget(M.nx, M.ny, { type: T.FloatType, magFilter: T.NearestFilter, minFilter: T.NearestFilter });
    R.setRenderTarget(ht); R.setClearColor(0, 0); R.autoClear = true; R.render(sc, top);
    const H = new Float32Array(M.nx * M.ny * 4), low = {};
    R.readRenderTargetPixels(ht, 0, 0, M.nx, M.ny, H);
    for (let j = 0; j < M.ny; j++) for (let i = 0; i < M.nx; i++) {
      const h = M.top[j * M.nx + i], d = h / 100 - H[(j * M.nx + i) * 4];
      if (h === -32768 || d <= 0.02) continue;
      const k = town.blocks.findIndex((b) => within(b, M.x0 + i + 0.5, M.y0 + j + 0.5, 0)), e = low[k] ??= [k, 0, 0];
      e[1]++; e[2] = Math.max(e[2], d);
    }

    // ---- 켠 그림과 끈 그림
    let q = SEED;
    const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    const w = 390, h = 664, rt = new RT(w, h), A = new Uint8Array(w * h * 4), B = new Uint8Array(w * h * 4), bad = [], tri = [0, 0];
    const draw = (buf) => { C.cull(cam); R.setRenderTarget(rt); R.info.reset(); R.render(S, cam); const n = R.info.render.triangles; R.readRenderTargetPixels(rt, 0, 0, w, h, buf); C.restore(); return n; };
    // (먼저 옆길 세 자리와 연세로, 정문 앞의 북쪽: 걷는 사람의 카메라 자리)
    const SPOTS = [[-95, -705], [-149, -713], [-147, -611], [-88, -780], [-95, -445], [-111, -432]];
    for (let n = 0; n < N;) {
      const at = SPOTS.shift(), x = at ? at[0] : -260 + rnd() * 300, y = at ? at[1] : -900 + rnd() * 420;
      if (!at && town.blocks.some((b) => within(b, x, y, 0.3))) continue;
      const z = Y.player.hf.height(x, y) + (at ? 3 : 1.6 + rnd() * 3), yaw = at ? 0 : (rnd() - 0.5) * (rnd() < 0.7 ? 1.2 : 6.28), up = at ? 0 : rnd() * 0.25 - 0.1;
      cam.position.set(x, z, -y); cam.lookAt(x - Math.sin(yaw) * 10, z + up * 10, -(y + Math.cos(yaw) * 10)); cam.updateMatrixWorld();
      Y.forest.update(cam.position, true);
      t.on = false; t.look(cam.position, true);
      if (!t.on && !at) continue;
      // (다시 계산하지 않는 0.4 m 안에서 움직인 자리로)
      cam.position.add(new V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).setLength(0.38 * rnd())); cam.updateMatrixWorld();
      // (칸은 6° 넘게 돌 때만 다시 고름: 그만큼 돌아본 채로 고른 것으로 그림)
      const e = (rnd() - 0.5) * 11.8 * Math.PI / 180;
      t.spent = -1e9;
      cam.rotateY(e); cam.updateMatrixWorld(); C.cull(cam); C.restore(); cam.rotateY(-e); cam.updateMatrixWorld();
      K.update(cam, true); t.spent = -1e9; tri[0] += draw(A);
      t.on = false; K.update(cam, true); tri[1] += draw(B);
      const off = new Uint8Array(w * h);
      for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) > 2 || Math.abs(A[i + 1] - B[i + 1]) > 2 || Math.abs(A[i + 2] - B[i + 2]) > 2) off[i / 4] = 1;
      // (한 픽셀 높이나 폭의 줄은 앞집의 1층과 벽 사이 같은 이음매의 틈으로 뒤가 비친 것: 따로 셈)
      let px = 0, slit = 0;
      for (let i = 0; i < off.length; i++) if (off[i]) { if ((off[i - w] || off[i + w]) && (off[i - 1] || off[i + 1])) px++; else slit++; }
      if (px || slit) bad.push({ x, y, z, yaw, px, slit });
      n++;
    }
    return { low: Object.values(low).filter(([, n]) => n > 5).map(([k, n, d]) => ({ k, n, d, at: town.blocks[k]?.slice(0, 2) })), bad, tri: tri.map((v) => Math.round(v / N / 1000)) };
  }, [+opt('views', 300), +opt('seed', 1)]);
} finally { await g.close(); }
for (const l of r.low) console.log(`높이: 집 ${l.k} (${l.at}) ${l.n}칸, 최대 ${l.d.toFixed(2)} m 높게 봄`);
for (const b of r.bad) console.log(`그림: ${b.x.toFixed(1)}, ${b.y.toFixed(1)} (${b.z.toFixed(1)} m, yaw ${b.yaw.toFixed(2)}) ${b.px ? `${b.px} 픽셀이 다름` : `이음매의 틈 ${b.slit} 픽셀`}`);
console.log(`삼각형 평균 ${r.tri[1]} k → ${r.tri[0]} k · 높이가 어긋난 집 ${r.low.length} · 그림이 다른 자리 ${r.bad.filter((b) => b.px).length} · 틈으로만 다른 자리 ${r.bad.filter((b) => !b.px).length}`);
process.exit(r.low.length || r.bad.some((b) => b.px) ? 1 : 0);
