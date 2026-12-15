// What the game's WebGL context has asked the GPU for, in bytes by kind: a tally for a real phone, where the browser
// says nothing of the GPU's memory and a page that asks for too much loses its context or is closed (TECH_NOTE.md
// 「4 GB 아이폰」). On with &gpulog in the address (util.js GPULOG), never otherwise: every bind goes through a wrapper.
// The sizes are what was asked for (a texture's levels by its format, a buffer's bytes, a renderbuffer's samples), not
// what the driver takes. window.__gpu: { tex, buf, rb: MB now; peak: the most at once; n: [textures, buffers] }.
export function tallyGpu(canvas) {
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
  };
  const bpp = (f) => bytesOf[f] ?? 4;
  const sum = { tex: 0, buf: 0, rb: 0, peak: 0 };
  const tex = new Map(), buf = new Map(), rb = new Map();       // object -> bytes
  const at = {};                                                 // binding point -> object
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
  on('texStorage2D', (target, levels, f, w, h) => set(tex, 'tex', at[target], w * h * bpp(f) * faces(target) * levelsOf(at[target], levels)));
  on('texStorage3D', (target, levels, f, w, h, d) => set(tex, 'tex', at[target], w * h * d * bpp(f) * levelsOf(at[target], levels)));
  on('texImage2D', (target, level, f, ...r) => {
    if (level !== 0) return;
    const src = r.length >= 5 ? { width: r[0], height: r[1] } : r[2];
    const w = src?.width ?? src?.videoWidth ?? 0, h = src?.height ?? src?.videoHeight ?? 0;
    const o = boundTex(target), cube = target !== gl.TEXTURE_2D;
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
  const mb = (n) => Math.round(n / 1048576);
  window.__gpu = {
    get tex() { return mb(sum.tex); }, get buf() { return mb(sum.buf); }, get rb() { return mb(sum.rb); },
    get peak() { return mb(sum.peak); }, get n() { return [tex.size, buf.size]; },
    get line() { return `GPU ${mb(sum.tex + sum.buf + sum.rb)} MB(텍스처 ${mb(sum.tex)} · 버퍼 ${mb(sum.buf)} · 렌더버퍼 ${mb(sum.rb)})`; },
    // the largest textures: [MB, how many of that size]
    get top() { const by = {}; for (const n of tex.values()) { const k = (n / 1048576).toFixed(1); by[k] = (by[k] ?? 0) + 1; } return Object.entries(by).map(([k, n]) => [+k, n]).sort((a, b) => b[0] * b[1] - a[0] * a[1]).slice(0, 8); },
  };
}
