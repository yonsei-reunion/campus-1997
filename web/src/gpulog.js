// What the game's WebGL context has asked the GPU for, in bytes by kind: a tally for a real phone, where the browser
// says nothing of the GPU's memory and a page that asks for too much loses its context or is closed (docs/tech/성능.md
// 「4 GB 아이폰」). On with &gpulog in the address (util.js GPULOG), never otherwise: every bind goes through a wrapper.
// The sizes are what was asked for (a texture's levels by its format, a buffer's bytes, a renderbuffer's samples), not
// what the driver takes. window.__gpu: { tex, buf, rb: MB now; peak: the most at once; n: [textures, buffers] }.
// ... and what the game was doing: ev(name) keeps the last things done with their time ([ms, name], window.__ev), for the
// card of a lost context (warmup.js) to say what came just before. Nothing when the tally is off.
export function ev(name) {
  const list = window.__ev;
  if (!list) return;
  list.push([Math.round(performance.now()), name]);
  if (list.length > 40) list.shift();
  store();
}

// ... and for a page the phone closes under the game (no card can say it then): the last things done kept in
// sessionStorage with the time, at every one of them and every second; the load that follows shows them on a line at
// the top of the screen (「닫히기 전」). A page that leaves by itself, or goes out of view, takes the record away.
const EV_KEY = 'y97-ev';
function store() {
  if (document.hidden) return;
  const now = performance.now();
  try {
    sessionStorage.setItem(EV_KEY, JSON.stringify({ ev: window.__ev.slice(-6).map(([t, n]) => [n, Math.round(now - t)]),
      up: Math.round(now / 1000), gpu: window.__gpu?.line, asked: window.__gpu?.asked }));
  } catch { /* blocked */ }
}
function before() {
  let was = null;
  try { was = JSON.parse(sessionStorage.getItem(EV_KEY)); sessionStorage.removeItem(EV_KEY); } catch { /* blocked, or none */ }
  const drop = () => { try { sessionStorage.removeItem(EV_KEY); } catch { /* blocked */ } };
  addEventListener('pagehide', drop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); });
  setInterval(store, 1000);
  if (!was?.ev) return;
  window.__evBefore = was;
  const line = document.createElement('div');
  line.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;padding:3px 6px;font:11px/1.35 monospace;color:#fff;background:#000c;pointer-events:none';
  line.textContent = `닫히기 전(${was.up}초째): ${was.ev.map(([n, ago]) => `${n} ${(ago / 1000).toFixed(1)}초 전`).join(', ')} · ${was.gpu ?? ''} · ${was.asked ?? ''}`;
  const put = () => document.body.append(line);
  if (document.body) put(); else addEventListener('DOMContentLoaded', put);
}

// A trial of how much more a phone takes (&hog=gpu | buf | cpu, with &gpulog): from 15 s after the loading screen, 32 MB
// more every 6 s of textures or vertex buffers in the game's context, or of arrays in the page, all written to so
// that they are really held. The amount is on a line at the top of the screen, in the list ev() keeps (so on the card
// of a lost context), and in sessionStorage: a page the phone closed says at its next load how far it had come, and
// does not start again. &hog=cpu:64 takes 64 MB at a time.
export function hog(asked, renderer) {
  const [kind, stepAsked] = asked.split(':'), step = +stepAsked || 32;
  const line = document.createElement('div');
  line.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;padding:2px 6px;font:12px monospace;color:#fff;background:#000a;pointer-events:none';
  document.body.append(line);
  let before = null;
  try { before = sessionStorage.getItem('y97-hog'); } catch { /* blocked */ }
  if (before) {
    line.textContent = `지난번: ${before} 에서 닫힘`;
    try { sessionStorage.removeItem('y97-hog'); } catch { /* blocked */ }
    return;
  }
  const gl = renderer.getContext(), held = [];
  const noise = (n) => { const a = new Uint8Array(n); let x = 12345 + held.length; for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) >>> 0; a[i] = x >>> 16; } return a; };
  let total = 0;
  const more = () => {
    if (gl.isContextLost()) { line.textContent += ' · 컨텍스트 잃음'; return; }
    for (let left = step; left > 0; left -= 16) {
      if (kind === 'cpu') held.push(noise(16 << 20));
      else if (kind === 'buf') {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, noise(16 << 20), gl.STATIC_DRAW);
        held.push(b);
      } else {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 2048, 2048);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2048, 2048, gl.RGBA, gl.UNSIGNED_BYTE, noise(16 << 20));
        held.push(t);
      }
    }
    if (kind !== 'cpu') renderer.resetState();
    total += step;
    const text = `더미 ${kind} +${total} MB`;
    line.textContent = `${text} · ${window.__gpu?.line ?? ''}`;
    ev(text);
    try { sessionStorage.setItem('y97-hog', `${text} (${window.__gpu?.line ?? ''})`); } catch { /* blocked */ }
    if (total < 1600) setTimeout(more, 6000);
  };
  line.textContent = `더미 ${kind}: 15초 뒤부터 6초마다 +${step} MB`;
  setTimeout(more, 15000);
}

export function tallyGpu(canvas) {
  window.__ev = [];
  before();
  // (a lost context holds nothing: the count starts again, after the card of the loss has read it)
  canvas.addEventListener('webglcontextlost', () => setTimeout(() => window.__gpu?.reset(), 0));
  const getContext = canvas.getContext;
  let done = false;
  canvas.getContext = function (kind, ...rest) {
    const gl = getContext.call(this, kind, ...rest);
    if (gl && !done && /^webgl/.test(kind)) { done = true; wrap(gl); }
    return gl;
  };
}

function wrap(gl) {
  const bytesOf = {
    [gl.R8]: 1, [gl.RG8]: 2, [gl.RGB8]: 4, [gl.RGBA8]: 4, [gl.SRGB8]: 4, [gl.SRGB8_ALPHA8]: 4, [gl.R16F]: 2, [gl.RG16F]: 4,
    [gl.RGB16F]: 8, [gl.RGBA16F]: 8, [gl.R32F]: 4, [gl.RG32F]: 8, [gl.RGBA32F]: 16, [gl.R11F_G11F_B10F]: 4,
    [gl.DEPTH_COMPONENT16]: 2, [gl.DEPTH_COMPONENT24]: 4, [gl.DEPTH_COMPONENT32F]: 4, [gl.DEPTH24_STENCIL8]: 4,
    [gl.DEPTH32F_STENCIL8]: 8, [gl.RGBA]: 4, [gl.RGB]: 4, [gl.LUMINANCE]: 1, [gl.ALPHA]: 1,
    // GPU-compressed (materials.js loadKtx): ETC1 / ETC2 RGB, S3TC DXT1 half a byte a pixel; ETC2 with alpha, ASTC
    // 4x4, BC7, DXT3 / 5 one byte
    0x8D64: 0.5, 0x9274: 0.5, 0x9275: 0.5, 0x9276: 0.5, 0x9277: 0.5, 0x9278: 1, 0x9279: 1, 0x93B0: 1, 0x93D0: 1,
    0x8E8C: 1, 0x8E8D: 1, 0x83F0: 0.5, 0x83F1: 0.5, 0x83F2: 1, 0x83F3: 1, 0x8C4C: 0.5, 0x8C4D: 0.5, 0x8C4E: 1, 0x8C4F: 1,
  };
  const bpp = (f) => bytesOf[f] ?? 4;
  const sum = { tex: 0, buf: 0, rb: 0, peak: 0 };
  const tex = new Map(), buf = new Map(), rb = new Map();       // object -> bytes
  const at = {};                                                 // binding point -> object
  const dims = new WeakMap();                                    // texture -> 'w×h format' (a tool's breakdown)
  const set = (map, kind, o, n) => {
    if (!o) return;
    sum[kind] += n - (map.get(o) ?? 0);
    map.set(o, n);
    sum.peak = Math.max(sum.peak, sum.tex + sum.buf + sum.rb);
  };
  const drop = (map, kind, o) => { if (map.has(o)) { sum[kind] -= map.get(o); map.delete(o); } };
  const on = (name, f) => {
    const was = gl[name];
    if (typeof was !== 'function') return;
    gl[name] = function (...a) { try { f(...a); } catch { /* the tally never stops a call */ } return was.apply(this, a); };
  };
  const faces = (target) => (target === gl.TEXTURE_CUBE_MAP ? 6 : 1);
  const boundTex = (target) => at[target >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && target <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z ? gl.TEXTURE_CUBE_MAP : target];
  on('bindTexture', (target, o) => { at[target] = o; });
  // (storage made with its levels has them counted: generateMipmap adds nothing then)
  const levelsOf = (o, levels) => { if (o && levels > 1) o.__mips = true; return levels > 1 ? 4 / 3 : 1; };
  on('texStorage2D', (target, levels, f, w, h) => dims.set(at[target], `${w}×${h} ${f.toString(16)} L${levels}`));
  on('texStorage2D', (target, levels, f, w, h) => set(tex, 'tex', at[target], w * h * bpp(f) * faces(target) * levelsOf(at[target], levels)));
  on('texStorage3D', (target, levels, f, w, h, d) => set(tex, 'tex', at[target], w * h * d * bpp(f) * levelsOf(at[target], levels)));
  on('texImage2D', (target, level, f, ...r) => {
    if (level !== 0) return;
    const src = r.length >= 5 ? { width: r[0], height: r[1] } : r[2];
    const w = src?.width ?? src?.videoWidth ?? 0, h = src?.height ?? src?.videoHeight ?? 0;
    const o = boundTex(target), cube = target !== gl.TEXTURE_2D;
    if (o) dims.set(o, `${w}×${h} ${f.toString(16)}${cube ? ' cube' : ''}`);
    set(tex, 'tex', o, cube ? (tex.get(o) ?? 0) + w * h * bpp(f) : w * h * bpp(f));
  });
  on('generateMipmap', (target) => { const o = at[target]; if (o && tex.has(o) && !o.__mips) { o.__mips = true; set(tex, 'tex', o, tex.get(o) * 4 / 3); } });
  on('deleteTexture', (o) => drop(tex, 'tex', o));
  on('bindBuffer', (target, o) => { at[`b${target}`] = o; });
  on('bufferData', (target, data) => set(buf, 'buf', at[`b${target}`], typeof data === 'number' ? data : data?.byteLength ?? 0));
  on('deleteBuffer', (o) => drop(buf, 'buf', o));
  on('bindRenderbuffer', (target, o) => { at.rb = o; });
  on('renderbufferStorage', (target, f, w, h) => set(rb, 'rb', at.rb, w * h * bpp(f)));
  on('renderbufferStorageMultisample', (target, samples, f, w, h) => set(rb, 'rb', at.rb, w * h * bpp(f) * Math.max(1, samples)));
  on('deleteRenderbuffer', (o) => drop(rb, 'rb', o));
  // What is sent up again while the game draws (a buffer's or a texture's contents written over: the instances' places,
  // the people's bones): bytes and calls a second, with the frames drawn. A phone's GPU keeps what a frame still
  // draws from, so each rewrite of a buffer in use is a copy until that frame is done.
  const churn = { bufB: 0, bufN: 0, texB: 0, texN: 0, draws: 0, frames: 0, big: new Map() };
  const sizeOf = (d) => (typeof d === 'number' ? d : d?.byteLength ?? (d?.width ?? 0) * (d?.height ?? 0) * 4);
  on('bufferSubData', (target, offset, data, srcOffset, length) => {
    const n = length ? length * (data?.BYTES_PER_ELEMENT ?? 1) : sizeOf(data);
    churn.bufB += n; churn.bufN++;
    const o = at[`b${target}`], whole = buf.get(o) ?? 0;
    churn.big.set(whole, (churn.big.get(whole) ?? 0) + 1);       // (by the size of the buffer written into)
  });
  on('texSubImage2D', (target, level, x, y, ...r) => {
    if (level !== 0) return;
    const n = r.length >= 5 ? r[0] * r[1] * 4 : sizeOf(r[2]);
    churn.texB += n; churn.texN++;
  });
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) on(name, () => { churn.draws++; });
  // The calls that can wait on the GPU side, timed: the last one (still open if the context went while it waited), the
  // slow ones (over 50 ms), the programs linked, and the page's own stalls (a frame over 300 ms late).
  const calls = { open: null, last: null, slow: [], programs: 0, stalls: [] };
  for (const name of ['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getShaderInfoLog',
    'getUniformLocation', 'getActiveUniform', 'getActiveAttrib', 'getError', 'readPixels', 'finish', 'flush', 'checkFramebufferStatus',
    'clientWaitSync', 'getSyncParameter', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'generateMipmap', 'bufferData', 'bufferSubData',
    'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'getParameter', 'blitFramebuffer']) {
    const was = gl[name];
    if (typeof was !== 'function') continue;
    gl[name] = function (...a) {
      const t0 = performance.now();
      calls.open = [name, t0];
      try { return was.apply(this, a); } finally {
        const d = performance.now() - t0;
        calls.open = null;
        calls.last = [name, t0, d];
        if (d > 50) { calls.slow.push([Math.round(t0), name, Math.round(d)]); if (calls.slow.length > 12) calls.slow.shift(); }
      }
    };
  }
  on('linkProgram', () => { calls.programs++; });
  let tickAt = performance.now();
  const hist = [];                                               // [s, tex MB, buf MB, rewritten buffer MB/s, calls/s, rewritten texture MB/s, calls/s, draws/s, frames/s]
  const tick = () => {
    const now = performance.now();
    if (now - tickAt > 300) { calls.stalls.push([Math.round(tickAt), Math.round(now - tickAt)]); if (calls.stalls.length > 12) calls.stalls.shift(); }
    tickAt = now;
    churn.frames++;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  let bigLast = [];
  setInterval(() => {
    const m1 = (n) => +(n / 1048576).toFixed(1);
    hist.push([Math.round(performance.now() / 1000), Math.round(sum.tex / 1048576), Math.round(sum.buf / 1048576), m1(churn.bufB), churn.bufN, m1(churn.texB), churn.texN, churn.draws, churn.frames]);
    if (hist.length > 180) hist.shift();
    bigLast = [...churn.big].sort((a, b) => b[0] * b[1] - a[0] * a[1]).slice(0, 6).map(([size, n]) => [Math.round(size / 1024), n]);
    churn.bufB = churn.bufN = churn.texB = churn.texN = churn.draws = churn.frames = 0;
    churn.big.clear();
  }, 1000);
  const mb = (n) => Math.round(n / 1048576);
  window.__gpu = {
    get tex() { return mb(sum.tex); }, get buf() { return mb(sum.buf); }, get rb() { return mb(sum.rb); },
    get peak() { return mb(sum.peak); }, get n() { return [tex.size, buf.size]; },
    get hist() { return hist; },
    reset() { tex.clear(); buf.clear(); rb.clear(); sum.tex = sum.buf = sum.rb = 0; },
    get calls() { return calls; },
    // what the GPU side was asked last, for the card of a lost context
    get asked() {
      const now = performance.now(), s = (ms) => (ms / 1000).toFixed(1);
      const c = calls.open ? `${calls.open[0]} 를 ${s(now - calls.open[1])}초째 기다리던 중` :
        calls.last ? `마지막 ${calls.last[0]} ${Math.round(calls.last[2])} ms(${s(now - calls.last[1])}초 전)` : '호출 없음';
      const slow = calls.slow.filter(([t]) => now - t < 20000).slice(-4).map(([t, n, d]) => `${n} ${d} ms(${s(now - t)}초 전)`).join(', ');
      const stall = calls.stalls.filter(([t]) => now - t < 20000).slice(-3).map(([t, d]) => `${d} ms(${s(now - t)}초 전)`).join(', ');
      return `프로그램 ${calls.programs} · ${c} · 느린 호출: ${slow || '없음'} · 화면 멈춤: ${stall || '없음'}`;
    },
    // the last second's rewrites by buffer: [the buffer's KB, times written]
    get rewrites() { return bigLast; },
    // bytes asked for one GL texture or buffer (a tool's breakdown by name: renderer.properties' __webglTexture)
    bytes(o) { return tex.get(o) ?? buf.get(o) ?? 0; },
    get textures() { return [...tex].map(([o, b]) => [o, b, dims.get(o) ?? '']); },
    get buffers() { return [...buf]; },
    get line() { return `GPU ${mb(sum.tex + sum.buf + sum.rb)} MB(텍스처 ${mb(sum.tex)} · 버퍼 ${mb(sum.buf)} · 렌더버퍼 ${mb(sum.rb)})`; },
    // the largest textures: [MB, how many of that size]
    get top() { const by = {}; for (const n of tex.values()) { const k = (n / 1048576).toFixed(1); by[k] = (by[k] ?? 0) + 1; } return Object.entries(by).map(([k, n]) => [+k, n]).sort((a, b) => b[0] * b[1] - a[0] * a[1]).slice(0, 8); },
  };
}
