// Shared PBR material library, built from data/materials.json (same file Blender uses).
import * as THREE from 'three';
import { MOBILE, LITE, SKIP, GPULOG, versioned, mulberry, phoneCopy, smallCopy, sharedBlob } from './util.js';
import { ev } from './gpulog.js';
import { LITTER_MATS, createLitter, litterEdit } from './litter.js';
import { wallTone, edgeWear } from './walltone.js';
import { shrubTexture, hedgeMaps, hedgeEdit, HEDGE_KEY, SHRUB_LEAVES, cardEdit, CARD_KEY } from './hedges.js';
import { kerbJointEdit } from './kerbjoints.js';

const texLoader = new THREE.TextureLoader();
const cache = new Map();
const pending = new Set();
// the tiled copies of a texture still loading, bumped when its image arrives. Not in userData: Texture.copy (clone)
// copies userData through JSON, which would serialise every waiting copy, image and all (a data URL each time)
const waiting = new WeakMap();
const loading = new WeakMap();         // texture -> its image coming (a tiled copy: its base's)
// textures asked for and in so far: the loading bar's share of them (loading.js, set up by main.js)
export const texCount = { asked: 0, done: 0, onChange: null };
const texIn = () => { texCount.done++; texCount.onChange?.(); };
// The renderer, once main.js has one: each texture goes up to the GPU as soon as its image is in, while the rest still
// come down, not all at the first frame (there decoding the campus's hundred images held the page for 2 s)
let gpu = null, gpuIn;
const gpuReady = new Promise((r) => (gpuIn = r));
export function uploadEarly(renderer) { gpu = renderer; gpuIn(renderer); transcoderEarly(); }
// A phone short of memory (util.js LITE) lets a texture's image go once it is up on the GPU: the page kept 134 MB of
// them there at the title card and 152 MB in a walk (headless, 2026-12-16), and an iPhone 13 has some 250 MB to spare
// in all at that card (docs/tech/성능.md 「4 GB 아이폰」). Not all of them: a pack's sources are read again when the pack is
// drawn, a texture with tiled copies may have one go up on its own later, and the people's textures go up once more
// in each of the small views that draw a person with their own WebGL context (imageTexture's `keep`: the title card's
// portraits came out dark without). 41 to 62 of 114 to 135 images go, 56 to 74 MB. A lost context cannot be filled
// again from them: such a phone loads the page again (warmup.js watchContext).
const keepImage = new WeakSet();
const LET_GO = LITE || SKIP.has('bitmaps');
export function upload(t) {
  gpu?.initTexture(t);
  if (!LET_GO || !gpu || keepImage.has(t) || copiesOf.get(t)?.length || waiting.get(t)?.length) return;
  if (t.image?.close) t.image.close();
  else if (t.isCompressedTexture && t.userData.ktx) letGoLevels(t);
}

// Desktops: the big textures that have a phone's copy (tools/mobile_textures.py: the close ground and walls, the sky)
// come as that copy first, so the loading screen waits for 6 MB of them instead of 17 MB, and the full images come
// after it, once every cell of the halls is in (lateparts.js: upgradeTextures): each texture's image is swapped in place,
// its tiled copies (tiled) and the packs drawn from it (packTextures) with it.
const later = [];                       // { t, url (versioned), srgb, flipY, max, done }
const copiesOf = new WeakMap();         // texture -> its tiled copies
const packsOf = new WeakMap();          // texture -> the packs to draw again when its full image is in
export function laterFull(t, url, { srgb = true, flipY = false, max = Infinity } = {}) {
  const e = { t, url, srgb, flipY, max, done: false };
  later.push(e);
  return e;
}
// The file a texture ends with: on a phone its copy; on a desktop the full image, but of a roughness map its 512 copy
// for good (at 1920 x 1080 nobody tells it from the full one, close up and against the sun). Not two of them, of large
// tiles, whose detail against the sun is in that map: the asphalt's stones (7 m a tile) went dull, the scratches of the
// worn concrete (5 m) went (docs/tech/성능.md 「성능: 데스크톱의 거칠기 맵」).
const SMALL_FOR_GOOD = /\/pbr\/(?!asphalt_02\/|concrete_floor_worn_001\/)\w+\/rough\.jpg$/;
const lastUrl = (url, mobileMax) => (MOBILE ? phoneCopy(url, mobileMax) : (SMALL_FOR_GOOD.test(url) && smallCopy(url)) || url);
// the file it shows first, and the one that takes its place later (null: none does)
export function firstUrl(url, mobileMax) {
  const last = lastUrl(url, mobileMax), first = (!MOBILE && smallCopy(url)) || last;
  return { first, full: first === last ? null : last };
}
let upgraded = null, allFull = false;
export const texturesFull = () => !later.length || allFull;
// the full images, one at a time and a frame or two apart (each upload is ~10 to 40 ms on the main thread, the 8K sky
// more): a promise of all of them in
export function upgradeTextures() {
  if (upgraded) return upgraded;
  upgraded = (async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    // Space out the GPU uploads, but let the next download run during those two frames.
    let gap = null;
    for (const e of later) {
      if (e.done) continue;                     // (a late texture asked for since by what does wait: loadTex)
      e.done = true;
      const { t, url, srgb, flipY, max } = e;
      const nt = await new Promise((r) => imageTexture(url, { srgb, flipY, max }, r, () => r(null)));
      if (!nt) continue;
      if (gap) await gap;
      ev(`늦은 텍스처 ${url.replace(/\?.*/, '').split('/').slice(-2).join('/')}`);
      const old = t.image;
      // (let go on the GPU first: three keeps a texture's storage at the size it was made, and writes a new image of
      // another size into it, which WebGL refuses)
      t.dispose();
      for (const c of copiesOf.get(t) || []) c.dispose();
      takeImage(t, nt);
      t.needsUpdate = true;
      for (const c of copiesOf.get(t) || []) { sameAs(c, t); c.needsUpdate = true; }
      for (const draw of packsOf.get(t) || []) draw();      // (it lets its sources go on the GPU: uploaded after)
      upload(t);
      old?.close?.();
      gap = frame();
    }
    if (gap) await gap;
    lateKeys.clear();
    allFull = true;
  })();
  return upgraded;
}

// One texture from the channels of several, drawn on the GPU once they are in (mipmapped, tiled). For a shader that
// would read more textures than a device has units: WebGL2 promises 16, and many Android phones and the browsers on
// Windows and macOS give no more. srcs: textures (loadTex); glsl: the body of `vec4 pack(vec2 uv)`, reading source i
// with tex<i>(uv) (GLSL 3); srgb: the RGB is colour (stored as sRGB; the alpha stays linear); scale: the size, of the
// largest source's (each source read at the mip level that fits); rows: the height times this many (sources stacked
// one above the other, the glsl placing them). The sources are let go after, but where another
// material shows the same image (the library's lawn, dirt, asphalt and pavers) that one stays on the GPU: the packed
// texture is memory on top.
export function packTextures(srcs, glsl, { srgb = false, scale = 1, rows = 1 } = {}) {
  const rt = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8,
    colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
  });
  for (const s of srcs) keepImage.add(s);
  const draw = (renderer) => {
    const w = Math.max(1, Math.round(Math.max(...srcs.map((s) => s.image?.width || 1)) * scale));
    const h = Math.max(1, Math.round(Math.max(...srcs.map((s) => s.image?.height || 1)) * scale)) * rows;
    rt.setSize(w, h);
    const lod = (s) => Math.max(0, Math.log2((s.image?.width || 1) / w)).toFixed(3);
    const mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: Object.fromEntries(srcs.map((s, i) => [`s${i}`, { value: s }])),
      vertexShader: 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `precision highp float;
        ${srcs.map((s, i) => `uniform sampler2D s${i}; vec4 tex${i}(vec2 uv) { return textureLod(s${i}, uv, ${lod(s)}); }`).join('\n')}
        in vec2 vUv; out vec4 o;
        vec4 pack(vec2 uv) { ${glsl} }
        void main() { o = pack(vUv); }`,
      depthTest: false, depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    const scene = new THREE.Scene().add(quad);
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(scene, new THREE.Camera());
    renderer.setRenderTarget(prev);
    quad.geometry.dispose();
    mat.dispose();
    for (const s of srcs) if (!s.userData.stub) s.dispose();       // (a compressed one let go: it stays, refill)
  };
  const pr = Promise.all([gpuReady, ...srcs.map((s) => loading.get(s))]).then(([renderer]) => {
    draw(renderer);
    pending.delete(pr);
    for (const s of srcs) { if (!packsOf.has(s)) packsOf.set(s, []); packsOf.get(s).push(() => draw(renderer)); }
  });
  pending.add(pr);
  loading.set(rt.texture, pr);
  return rt.texture;
}

// every texture asked for so far, or (objects) only those the materials under them use
export function texturesReady(objects) {
  if (!objects) return Promise.all([...pending]);
  const ps = new Set();
  for (const root of objects) {
    root.traverse((o) => {
      for (const m of [o.material ?? []].flat()) for (const v of Object.values(m)) if (v?.isTexture && loading.has(v)) ps.add(loading.get(v));
    });
  }
  return Promise.all(ps);
}

// Phones: the whole 2K texture set is ~1 GB of GPU memory with mipmaps -> upload smaller copies.
const MOBILE_MAX_TEX = 1024;

// downscale an image so its longest side is at most `max` (returns the image itself if it already fits)
export function shrinkImage(img, max) {
  const w = img && img.width, h = img && img.height;
  if (!w || !h || Math.max(w, h) <= max) return img;
  const s = max / Math.max(w, h);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * s));
  c.height = Math.max(1, Math.round(h * s));
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

// Images decoded off the main thread: an <img> is decoded where WebGL first uploads it, on the main thread (the ~80
// uploads of 「건물을 세우는 중」 held the page for ~2 s), an ImageBitmap before it comes. Not in Safari before 17
// nor Firefox before 98 (no createImageBitmap options there: the same test as three's GLTFLoader).
const BITMAPS = (() => {
  if (typeof createImageBitmap === 'undefined') return false;
  const ua = navigator.userAgent;
  const safari = /^((?!chrome|android).)*safari/i.test(ua) && +(ua.match(/Version\/(\d+)/)?.[1] ?? 0);
  const firefox = ua.includes('Firefox') && +(ua.match(/Firefox\/(\d+)/)?.[1] ?? 0);
  return !(safari && safari < 17) && !(firefox && firefox < 98);
})();

// The image of url as an ImageBitmap, fetched and decoded in decode.worker.js (decoding a blob on the page waits for
// its main thread to read it in, held by the loading's long steps); on the page where no worker starts, for a map
// that other parts also read on the CPU (share: util.js sharedBlob), and again for those a dead worker had.
let decoder;                     // the worker (null: none)
const decoding = new Map();      // id -> { res, again }
let decodeId = 0;
async function decodeHere(url, share, opts, max, size) {
  const b = await (share ? sharedBlob(url) : fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.blob(); }));
  let img = await createImageBitmap(b, opts);
  if (size || Math.max(img.width, img.height) > max) {          // (made smaller, or drawn up to size, off the main thread too)
    const s = max / Math.max(img.width, img.height);
    const [w, h] = size ?? [Math.max(1, Math.round(img.width * s)), Math.max(1, Math.round(img.height * s))];
    const to = await createImageBitmap(img, { resizeWidth: w, resizeHeight: h, resizeQuality: size ? 'medium' : 'high' });
    img.close();
    img = to;
  }
  return img;
}
// A phone decodes a few images at a time. Let go together (letGo below: every texture that waited for the models),
// some sixty images were decoded at once, each at its file's size before it is made smaller (4 to 16 MB, the baked
// sun map 60 MB), and sent up to the GPU as they came: on an iPhone with 4 GB the browser closed the page right
// there, at 「필름을 끼우는 중」, with the smaller textures of LITE as without them (2026-12-16). In turns, the page
// holds a few of them at a time; a desktop decodes them all at once as before.
const TURNS = !MOBILE ? Infinity : LITE ? 2 : 4;
let decodingNow = 0;
const turns = [];                // the waiting decodes: () => void
function decode(url, share, opts, max, size) {
  if (decodingNow >= TURNS) return new Promise((res, rej) => turns.push(() => decode(url, share, opts, max, size).then(res, rej)));
  decodingNow++;
  const p = decodeNow(url, share, opts, max, size);
  const next = () => { decodingNow--; turns.shift()?.(); };
  p.then(next, next);
  return p;
}
function decodeNow(url, share, opts, max, size) {
  if (decoder === undefined) {
    try {
      decoder = new Worker(new URL('./decode.worker.js', import.meta.url), { type: 'module' });
      decoder.onmessage = ({ data }) => {
        const d = decoding.get(data.id);
        decoding.delete(data.id);
        if (data.error) d.rej(new Error(data.error)); else d.res(data.img);
      };
      decoder.onerror = () => {
        decoder = null;
        for (const d of decoding.values()) d.again();
        decoding.clear();
      };
    } catch { decoder = null; }
  }
  if (share || !decoder) return decodeHere(url, share, opts, max, size);
  return new Promise((res, rej) => {
    const id = decodeId++;
    decoding.set(id, { res, rej, again: () => decodeHere(url, share, opts, max, size).then(res, rej) });
    decoder.postMessage({ id, url: new URL(url, location.href).href, opts, max, size });
  });
}

// The order the loading screen's files come down in (main.js orderDownloads): the models, then the textures a step
// of the loading waits for (texturesFirst: the trees' leaves and bark, which their impostors are drawn from, and the
// people's faces), then the other textures, which only the first scene needs. All asked for at once, those last ones
// came down among the rest and the steps from the trees on (0.7 s of the main thread, then the shaders' 1.3 s) could
// not start before the last byte of the 35 MB was in. The others wait here, on the page, till no model and no first
// texture is on its way: a wait that hangs on downloads alone, never on a step of main.js. Maps that are read on the
// CPU too (share) are not held.
let ordered = false, modelsLeft = 0, firstsLeft = 0, firstDepth = 0;
const heldBack = [];                    // the other textures' turns: () => void
function letGo() {
  if (ordered && (modelsLeft || firstsLeft)) return;
  for (const go of heldBack.splice(0)) go();
}
export function orderDownloads(on) { ordered = on; letGo(); }
// ask(): the textures it asks for (in its own turn, not after an await) come before the others
export function texturesFirst(ask) { firstDepth++; try { return ask(); } finally { firstDepth--; } }
// p: a model's download (it never rejects: world.js prefetch). Counted from now till it is in; what its end asks for
// first (main.js: a tree's materials, read from the file before it is parsed) is asked before the others are let go
export function modelComing(p) {
  if (!ordered) return p;
  modelsLeft++;
  p.then(() => { modelsLeft--; setTimeout(letGo); });
  return p;
}

// A phone short of memory (util.js LITE): what a phone shows at 1024 px (the walls' and ground's maps, the leaves, the
// statues, the near faces) at 512, the sky at 2048, the baked sun map at 2048 (its file is 3968 x 4000: 60 MB in the
// page and 80 MB on the GPU as it is). The other data maps (the ground's kinds, the people's atlas) as a phone has them.
// Of the page's memory this is 357 -> 105 MB of images (headless, 2026-12-16), and as much again on the GPU.
const LITE_RELIEF = /\/(nor|rough)(_\d+)?\.\w+(\?|$)/;
function liteMax(url, max) {
  // (the walls' and ground's normal and roughness maps at 256: a third of the textures on the GPU are these)
  if (LITE_RELIEF.test(url)) return Math.min(max, 256);
  if (max <= 1024) return Math.min(max, 512);
  if (max === 4096) return 2048;                       // (the sky: terrain.js makeSky)
  return /\/sun_shadow\.\w+(\?|$)/.test(url) ? 2048 : max;
}

// A texture whose image comes from url (already versioned), at most `max` on its longest side (else full size).
// An ImageBitmap carries its own orientation and colour handling (WebGL's unpack flags do not apply to it): flipped
// and colour-managed here as three would have the <img> uploaded, the alpha never premultiplied.
// keep: its image stays in the page after it is up (upload above: another WebGL context will take it too).
// size: [w, h] the image is drawn up to (canPaste browsers only: bakedshadow.js).
export function imageTexture(url, { srgb = true, flipY = false, max = Infinity, share = false, keep = false, size = null } = {}, onLoad, onError) {
  if (LITE) max = liteMax(url, max);
  if (GPULOG) (window.__texAsked ??= []).push({ url, srgb, flipY, max, share, keep });
  const [ktx, mean] = (!keep && ktxCopy(url, srgb, flipY)) || [];
  if (!BITMAPS && !ktx) {
    return texLoader.load(url, (t) => {
      if (max < Infinity) { t.image = shrinkImage(t.image, max); t.needsUpdate = true; }
      onLoad?.(t);
    }, undefined, onError);
  }
  const t = new THREE.Texture();
  t.flipY = false;
  if (keep) keepImage.add(t);
  t.userData.url = url;                 // (tools/loadbudget.mjs: which files a part of the scene shows)
  const opts = { imageOrientation: flipY ? 'flipY' : 'none', premultiplyAlpha: 'none',
    colorSpaceConversion: srgb ? 'default' : 'none' };
  // (its turn among the loading screen's downloads: above)
  const first = ordered && !share && firstDepth > 0;
  if (first) firstsLeft++;
  const wait = ordered && !share && !first && (modelsLeft || firstsLeft) ? new Promise((go) => heldBack.push(go)) : null;
  if (ktx) Object.assign(t.userData, { ktx, max, mean });
  const plain = () => decode(url, share, opts, max, size);
  // (no compressed one after all, its transcoder blocked or failing: the image)
  const get = !ktx ? plain : () => loadKtx(ktx).catch(() => {
    delete t.userData.ktx;
    return BITMAPS ? plain() : texLoader.loadAsync(url).then((p) => shrinkImage(p.image, max));
  });
  const image = wait ? wait.then(get) : get();
  image.then((img) => {
    if (img.isCompressedTexture) compressedInto(t, img, max);
    else t.image = img;
    t.needsUpdate = true;
    onLoad?.(t);
  }).catch((e) => { console.warn('texture not loaded:', e?.message ?? e); onError?.(e); })
    .finally(() => { if (first) { firstsLeft--; letGo(); } });
  return t;
}

// The image of src (a texture imageTexture made, itself never sent up) into t, which is up on the GPU, from texel x, y on:
// t's storage and the texture stay as they are. rows: that many rows a frame, so that a big one does not hold a frame
// (null: all at once); the smaller levels are made once, after the last.
export const canPaste = BITMAPS;
export async function paste(t, src, x = 0, y = 0, rows = null) {
  const { width: w, height: h } = src.image, step = rows ?? h, mips = t.generateMipmaps;
  for (let r = 0; r < h; r += step) {
    if (r) await new Promise((ok) => requestAnimationFrame(ok));
    const to = Math.min(h, r + step);
    t.generateMipmaps = mips && to === h;
    gpu.copyTextureToTexture(src, t, new THREE.Box2(new THREE.Vector2(0, r), new THREE.Vector2(w, to)), new THREE.Vector2(x, y + r));
    t.generateMipmaps = mips;
  }
}

// A phone short of memory (util.js LITE) takes a texture GPU-compressed where there is a KTX2 copy of its file
// (tools/lite_textures.py): ETC2 or ASTC on an iPhone, a quarter to an eighth of the memory of the image (4 bytes a
// pixel) at the same size. An iPhone 13 closed the page in a long tour with 251 MB of textures asked of the GPU, the
// largest part of it (docs/tech/성능.md 「4 GB 아이폰」). The copy is made at the size LITE draws that texture down to, and
// flipped and in the colour space it is asked for; asked for another way, the image comes as before. The texture
// stays the same object (the materials, its tiled copies and the packs hold it): compressedInto makes it a compressed
// one when the file is in.
// The other phones take some kinds so, at the size they had the image: the leaves and green shrubs, the roughness
// maps, the statues' ORM, the town's signs (which and why: tools/lite_textures.py PHONE, docs/tech/성능.md 「성능: 폰의 압축
// 텍스처」). They keep the levels in the page (upload lets go in LITE alone), so nothing is fetched twice there.
const KTX = SKIP.has('ktx') ? {} : LITE ? __LITE_KTX__ : MOBILE ? __PHONE_KTX__ : {};
// [the copy's URL, the image's mean colour (farlod.js texMean; not in LITE's)] or null
function ktxCopy(url, srgb, flipY) {
  const key = url.split('?')[0].replace(/^\.\//, '');
  const e = KTX[key] ?? (key.endsWith('.webp') ? KTX[key.slice(0, -5) + '.jpg'] ?? KTX[key.slice(0, -5) + '.png'] : null);
  return e && !!e[1] === srgb && !!e[2] === flipY ? [versioned(e[0]), e[3]] : null;
}
let ktxLoader = null;
function ktxReady() {
  return (ktxLoader ??= Promise.all([import('three/examples/jsm/loaders/KTX2Loader.js'), gpuReady]).then(([{ KTX2Loader }, renderer]) => {
    // (one worker for a phone short of memory, where the files come one or two at a time)
    const l = new KTX2Loader().setTranscoderPath('assets/basis/').setWorkerLimit(LITE ? 1 : TURNS);
    l.detectSupport(renderer);
    return l;
  }));
}
// The other phones: the transcoder (0.3 MB) asked for with the first files, not once the first of them is in, and its
// workers let go when they have had nothing to do for 3 s, as the models' decoders are (world.js restDecoders; a
// texture that comes later starts one again)
function transcoderEarly() {
  if (!LITE && Object.keys(KTX).length) ktxReady().then((l) => l.init()).catch(() => { /* (imageTexture falls back) */ });
}
let ktxBusy = 0, ktxRest = 0;
function loadKtx(url) {
  const p = ktxReady().then((l) => l.loadAsync(url));
  if (LITE) return p;
  ktxBusy++;
  clearTimeout(ktxRest);
  const done = () => {
    if (--ktxBusy) return;
    ktxRest = setTimeout(() => ktxLoader.then((l) => { if (!ktxBusy) l.workerPool.dispose(); }), 3000);
  };
  p.then(done, done);
  return p;
}
// t (a texture made for an image) as the compressed texture c, its larger levels left out past `max`; its tiled
// copies, made before, take it the same way (loadTex)
const COMPRESSED = ['mipmaps', 'format', 'type', 'generateMipmaps', 'minFilter'];
function compressedInto(t, c, max = Infinity) {
  let mips = c.mipmaps;
  while (mips.length > 1 && Math.max(mips[0].width, mips[0].height) > max) mips = mips.slice(1);
  Object.setPrototypeOf(t, THREE.CompressedTexture.prototype);      // (its clones are made compressed too)
  t.isCompressedTexture = true;
  t.mipmaps = mips;
  t.image = { width: mips[0].width, height: mips[0].height };
  t.format = c.format;
  t.type = c.type;
  t.generateMipmaps = false;
  t.flipY = false;                                                  // (flipped in the file when asked: ktxCopy)
  t.minFilter = mips.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
}
// t takes the image (or the compressed levels) of nt, a texture imageTexture made for the same file
function takeImage(t, nt) {
  if (!nt.isCompressedTexture) { t.image = nt.image; return; }
  compressedInto(t, nt);
  Object.assign(t.userData, { ktx: nt.userData.ktx, max: nt.userData.max, mean: nt.userData.mean });
}
// A compressed texture's levels let go once it is up (upload above), but for its smallest (8 px and less). Should
// three send it up again (disposed: a pack's sources, a shop left; a copy with other settings), those make a whole
// texture, blurred, and the file comes again (refill). With no levels at all three threw there and the game stopped
// drawing (an iPhone 13 at the change to autumn: litter.js packs ground_dry and lets it go, 2026-12-16).
function letGoLevels(t) {
  const k = t.mipmaps.findIndex((m) => Math.max(m.width, m.height) <= 8);
  t.mipmaps = t.mipmaps.slice(k >= 0 ? k : t.mipmaps.length - 1);
  t.userData.stub = true;
  t.onUpdate = refill;
}
function refill(t) {
  if (!t.userData.stub || t.userData.refilling) return;
  t.userData.refilling = true;
  loadKtx(t.userData.ktx).then((c) => {
    compressedInto(t, c, t.userData.max);
    t.userData.stub = t.userData.refilling = false;
    t.onUpdate = null;
    t.dispose();                       // (three's storage is the stub's size)
    t.needsUpdate = true;
  }, () => { t.userData.refilling = false; });
}
function sameAs(copy, t) {
  if (!t.isCompressedTexture || copy.isCompressedTexture) return;
  Object.setPrototypeOf(copy, THREE.CompressedTexture.prototype);
  copy.isCompressedTexture = true;
  for (const k of COMPRESSED) copy[k] = t[k];
  if (t.userData.mean) copy.userData.mean = t.userData.mean;       // (made before a late one had its own)
}

// NOTE: flipY=false everywhere -> matches glTF UV convention (v=0 at the top of the image)
// share: a map that other parts also read on the CPU (util.js sharedBlob: one download for all)
// late: a texture nothing on the loading screen waits for (texturesLate below; the clipped shrubs' normal maps)
export function loadTex(url, { srgb = true, repeat = true, flipY = false, mobileMax = MOBILE_MAX_TEX, share = false, late = false } = {}) {
  const key = url + srgb + flipY;
  if ((late || lateDepth > 0) && !upgraded && !cache.has(key)) {
    const t = new THREE.Texture(standIn(url, srgb));
    const full = versioned(lastUrl(url, mobileMax));
    t.userData.url = full;
    lateKeys.set(key, { e: laterFull(t, full, { srgb, flipY, max: MOBILE ? mobileMax : Infinity }), share });
    t.flipY = false;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.needsUpdate = true;
    cache.set(key, t);
  } else if (!late && !lateDepth && lateKeys.has(key)) {
    // (asked for again by something that does wait for it: its image now, as any other's)
    const { e, share: sh } = lateKeys.get(key);
    lateKeys.delete(key);
    e.done = true;
    let done;
    const pr = new Promise((r) => (done = r));
    pending.add(pr);
    loading.set(e.t, pr);
    imageTexture(e.url, { srgb, flipY, max: e.max, share: sh }, (nt) => {
      e.t.dispose();
      takeImage(e.t, nt);
      e.t.needsUpdate = true;
      upload(e.t);
      pending.delete(pr); done();
    }, () => { pending.delete(pr); done(); });
  }
  if (!cache.has(key)) {
    let done;
    const pr = new Promise((r) => (done = r));
    pending.add(pr);
    texCount.asked++;
    const { first, full } = firstUrl(url, mobileMax);
    const t = imageTexture(versioned(first), { srgb, flipY, max: MOBILE ? mobileMax : Infinity, share }, (tx) => {
      // clones share the image Source but keep their own version -> bump them once data exists
      for (const c of waiting.get(tx) || []) { sameAs(c, tx); c.needsUpdate = true; }
      waiting.delete(tx);
      upload(tx);
      pending.delete(pr); done(); texIn();
    }, () => { pending.delete(pr); done(); texIn(); });
    waiting.set(t, []);
    loading.set(t, pr);
    if (full) laterFull(t, versioned(full), { srgb, flipY });
    t.flipY = BITMAPS ? false : flipY;        // (a bitmap comes flipped already)
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    cache.set(key, t);
  }
  return cache.get(key);
}

// Textures of what stands only far from the start (main.js LATE_R: two kinds of tree, three of shrub bed, 용재 좌상)
// and the clipped shrubs' normal maps: the loading screen neither asks for nor waits for them (2.2 MB, 2026-12-04).
// Each is a 1 x 1 stand-in till upgradeTextures brings its image (after the start button, once every cell is in):
// a colour map grey and see-through (a leaf card cut away, a solid face grey under its tint), a normal map flat, any
// other data map white. The material, and so its shader, is the same from the first frame. ask(): the materials it
// makes (in its own turn) take their textures so. Asked for again by something that waits for it, a texture comes at
// once (loadTex).
let lateDepth = 0;
const lateKeys = new Map();             // loadTex key -> { e: its entry in later, share }, till its image is asked for
export function texturesLate(ask) { lateDepth++; try { return ask(); } finally { lateDepth--; } }
const standIns = {};
function standIn(url, srgb) {
  const kind = srgb ? 'colour' : /(^|[/_])nor(_\w+)?\.\w+$/.test(url) ? 'normal' : 'data';
  if (!standIns[kind]) {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const g = c.getContext('2d');
    g.fillStyle = { colour: 'rgba(128,128,128,0.3)', normal: 'rgb(128,128,255)', data: '#fff' }[kind];
    g.fillRect(0, 0, 1, 1);
    standIns[kind] = c;
  }
  return standIns[kind];
}

function tiled(url, tile, srgb) {
  const base = loadTex(url, { srgb });
  const v = base.source.version;
  const t = base.clone();                         // shares the image Source
  t.onUpdate = base.onUpdate;                     // (a compressed one's levels let go: refill)
  base.source.version = v;                        // (the copy marked it changed: it would go up to the GPU again)
  loading.set(t, loading.get(base));
  t.repeat.set(1 / tile, 1 / tile);
  waiting.get(base)?.push(t);                     // (until its image is in)
  if (!copiesOf.has(base)) copiesOf.set(base, []);
  copiesOf.get(base).push(t);                     // (and again when its full image comes: laterFull)
  return t;
}

export const SEASONS = {
  spring: { short: '4월 · 벚꽃', grass: [0.17, 0.25, 0.075], date: "'97 4 15" },
  summer: { short: '5월 · 신록', grass: [0.13, 0.22, 0.06], date: "'97 5 21" },
  // 연고전 (26 - 27 September 1997: 연세춘추 「지난 27일 … 축구경기에서 2-1」) came a month before the leaves turned
  // (Seoul's 북한산: first colour about 13 October, the peak in the last days of the month; 1997 ran 4 - 5 days late):
  // the cheer banners hang under green trees (reference/1997_제2백양로_연고전현수막.jpg), reference/고증/4.10.9
  september: { short: '9월 · 연고전', grass: [0.15, 0.215, 0.062], date: "'97 9 25" },
  autumn: { short: '10월 · 단풍', grass: [0.21, 0.2, 0.08], date: "'97 10 28" },
};
// the months in the year's order (the pickers, the keys 1 - 4, the tour's 계절 button)
export const SEASON_ORDER = ['spring', 'summer', 'september', 'autumn'];
// late September's broadleaves: May's leaf, grown darker and duller over the summer (the 1997 photo of 연세로)
const _late = new THREE.Color(0.8, 0.87, 0.68);
for (const s of Object.values(SEASONS)) s.label = `1997년 ${s.short}`;

// species -> available seasonal atlas suffixes
const LEAF_VARIANTS = {
  ginkgo: ['spring', 'autumn'], zelkova: ['spring', 'autumn'], cherry: ['spring', 'autumn'],
  maple: ['spring', 'autumn'], oak: ['spring', 'autumn'], pine: [], ivy: ['spring', 'autumn'], boxwood: [],
  azalea: ['summer'], azalea_red: [], magnolia: ['spring', 'autumn'], poplar: ['spring', 'autumn'], tulip: ['spring', 'autumn'], peach: ['spring', 'autumn'], pansy: [],
  summerbed: [],
};

export function leafUrl(species, season, young = false) {
  const v = LEAF_VARIANTS[species] || [];
  // young trees (1997's lawn planting) still wear April's light, sparse leaves in May
  if (young && season === 'summer' && v.includes('spring')) return `assets/textures/leaf_${species}_spring.png`;
  // 영산홍 · 철쭉 · 진달래: their bloom and their leaves by the month (hedges.js)
  if (species.startsWith('azalea')) return `assets/textures/leaf_${shrubTexture(species, season)}.png`;
  if (v.includes(season)) return `assets/textures/leaf_${species}_${season}.png`;
  return `assets/textures/leaf_${species}.png`;
}

// ---------------------------------------------------------------------------- shader patches
// A material's shader edits stack (one no longer replaces another), and the program cache key names them all: by
// default three keys a program by onBeforeCompile's source text, which is the same for every material with one kind
// of patch whatever values it bakes in (the bark's foliage glow 0 and the leaves' 0.05 could share one program).
const PATCHES = new WeakMap();
export function patchShader(m, key, edit) {
  if (!PATCHES.has(m)) PATCHES.set(m, []);
  const list = PATCHES.get(m);
  // once per material: an instanced copy shares its original's list, a baked copy replays the original's edits (its
  // entry's key names them all)
  // (but for the baked sun shadow's, which a copy takes again as its own, last: a copy made after its original had it
  // would else carry it in the middle and link a second program for the same shader)
  if (list.some((p) => p.key.split('|').includes(key) && !(p.replayed && key === 'sun1'))) return;
  list.push({ key, edit });
  m.onBeforeCompile = (sh) => { for (const p of list) p.edit(sh); };
  m.customProgramCacheKey = () => list.map((p) => p.key).join('|');
}

// one of our own shader lines for another, in an edit laid over another edit (three's '#include' chunks stay put, ours
// get rewritten): a plain replace() that no longer finds its line does nothing and says nothing (백양로's lawn read the
// ground maps it was to leave out for a week). An error in the console, which `npm run test:devices` counts
export function swapGlsl(src, from, to) {
  if (!src.includes(from)) console.error('shader edit: line not found:', from);
  return src.replace(from, to);
}

// the same, for a material that may carry a hand-written onBeforeCompile (terrain's, people's): that one becomes the
// first edit of the stack instead of being replaced
export function patchShaderOwn(m, key, edit) {
  if (!PATCHES.has(m) && Object.hasOwn(m, 'onBeforeCompile')) patchShader(m, m.customProgramCacheKey(), m.onBeforeCompile);
  patchShader(m, key, edit);
}

// replace the diffuse map read: `body` gets the texel in sampledDiffuseColor and applies it to diffuseColor
function patchMap(m, key, uniforms, decl, body) {
  patchShader(m, key, (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${decl}`)
      .replace('#include <map_fragment>', `vec4 sampledDiffuseColor = texture2D( map, vMapUv );${body}`);
  });
}

// ---------------------------------------------------------------------------- wind
// One clock for everything the wind stirs (leaves, branches, the banners' cloth, life.js): main.js sets it every frame.
export const windTime = { value: 0 };

// The static shadow map (shadows.js) is drawn once with nothing displaced (three's shadow pass does not run
// onBeforeCompile either), so a vertex the wind moved looks its shadow up where it rests: a leaf keeps its own light
// and shade instead of swaying in and out of its own shadow. `windW`: the world-space offset the vertex shader added.
export const restShadow = (vs) => vs.replace('#include <shadowmap_vertex>', `
  #ifdef USE_SHADOWMAP
    worldPosition.xyz -= windW;
  #endif
  #include <shadowmap_vertex>
  #ifdef USE_SHADOWMAP
    worldPosition.xyz += windW;
  #endif`);

// Wind in the instanced plants (trees, shrubs; their impostors are rendered from the plain meshes and stay still; the
// ivy merged into the halls has its own, wallWind below): the whole plant leans downwind by the square of the height
// above its foot (h^2/(h^2+60): trunks barely move, crown tips 10-20 cm), two slow sines whose phase runs downwind
// with the plant's position (a gust travels along the 백양로 ginkgo row, neighbours out of step), under a slow gust swell.
// Leaves (flutter: metres) also flutter on their own, shrubs hardly (smoothstep on the height).
function sway(m, flutter) {
  patchShader(m, `sway${flutter}`, (sh) => {
    sh.uniforms.uWindT = windTime;
    sh.vertexShader = restShadow(sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uWindT;
        vec3 windSway(vec3 o, vec3 r) {
          const vec2 dir = vec2(0.92, -0.38);                     // towards the east-north-east (three xz)
          float h = max(r.y, 0.0), t = uWindT;
          float along = dot(o.xz, dir);
          float ph = along * 0.2 + sin(o.x * 0.37 + o.z * 0.53) * 1.6;
          float gust = 0.7 + 0.3 * sin(t * 0.21 - along * 0.01);
          float bend = 0.22 * h * h / (h * h + 60.0) * gust;
          float s = 0.7 * sin(t * 1.1 - ph) + 0.3 * sin(t * 2.3 - ph * 1.7 + 1.3);   // downwind
          float c = 0.3 * sin(t * 1.7 - ph * 0.8 + 2.1);                            // across
          vec3 w = vec3(dir.x * s - dir.y * c, 0.0, dir.y * s + dir.x * c) * bend;
          ${flutter > 0 ? `float f = dot(r, vec3(1.7, 1.1, 2.3)) + ph;
          w += vec3(sin(t * 4.3 + f), 0.5 * sin(t * 3.7 + f * 1.3), sin(t * 5.1 + f * 0.8 + 1.0))
            * (${flutter.toFixed(3)} * smoothstep(0.3, 5.0, h) * gust);` : ''}
          return w;
        }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 windW = vec3(0.0);
        #ifdef USE_INSTANCING
        {
          mat3 im = mat3(instanceMatrix);                         // a turn about the vertical and a uniform scale
          windW = windSway(instanceMatrix[3].xyz, im * position);
          transformed += transpose(im) * windW / dot(im[0], im[0]);
        }
        #endif`));
  });
}

// Wind in the ivy merged into the stone halls, which has no instance to take a height and a phase from: each corner
// of a leaf card carries them (blender/landmarks/kit.py ivy_patch, in the baked attribute): bake.r the card's phase,
// 1 - bake.g how far the corner hangs below the card's stalk (m) times how loose the card is. The lower corners lift
// off the wall and swing along it, 3-5 cm at the tips of the cards, under the trees' slow gust swell, a gust running
// downwind across the wall in a wave; nothing moves where the attribute is white (a mesh without it).
const WALL_WIND = /* glsl */`
{
  float ivW = 1.0 - bake.g;
  if (ivW > 0.0) {
    const vec2 dir = vec2(0.92, -0.38);
    float t = uWindT, ph = bake.r * 6.2832;
    vec3 n = normalize(objectNormal);
    vec3 side = cross(vec3(0.0, 1.0, 0.0), n);
    side = dot(side, side) > 1e-4 ? normalize(side) : vec3(1.0, 0.0, 0.0);
    vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
    float along = dot(wp.xz, dir);
    float gust = (0.7 + 0.3 * sin(t * 0.21 - along * 0.01)) * (0.75 + 0.25 * sin(t * 1.3 - along * 0.35));
    float sp = 1.0 + 0.25 * fract(bake.r * 7.13);                 // cards out of step in speed too
    float lift = 0.6 * sin(t * 3.9 * sp + ph) + 0.4 * sin(t * 6.3 * sp + ph * 2.0 + 1.0);
    float swing = sin(t * 2.7 * sp + ph * 1.7);
    vec3 ivD = (n * lift * 0.8 + side * swing * 0.5) * (ivW * 0.06 * gust);
    transformed += ivD;
    windW += mat3(modelMatrix) * ivD;
  }
}`;

function wallWind(m) {
  patchShader(m, 'wallWind', (sh) => {
    sh.uniforms.uWindT = windTime;
    let vs = sh.vertexShader;
    if (!vs.includes('attribute vec4 bake;')) vs = vs.replace('#include <common>', '#include <common>\nattribute vec4 bake;');
    if (!vs.includes('uniform float uWindT;')) vs = vs.replace('#include <common>', '#include <common>\nuniform float uWindT;');
    if (!vs.includes('vec3 windW')) vs = restShadow(vs.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 windW = vec3(0.0);'));
    sh.vertexShader = vs.replace('#include <project_vertex>', `${WALL_WIND}\n#include <project_vertex>`);
  });
}

// Foliage: a touch of glow so canopies don't go black (the sky's light through the leaves; the sun's is backlight
// below), and a dithered fade close to the camera so the third-person camera never looks through a wall of leaves or
// a trunk; the wind (sway).
// With TAA on (post.js) the dither runs through its thresholds frame by frame, so the history blends it into a smooth
// fade instead of a fixed screen-door pattern; 0 otherwise (a still pattern does not crawl).
export const DITHER = { value: 0 };
function foliage(m, glow = 0.09, flutter = 0.03) {
  sway(m, flutter);
  patchShader(m, `foliage${glow}`, (sh) => {
    sh.uniforms.uDither = DITHER;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDither;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        {
          float camD = length(vViewPosition);
          float keep = smoothstep(1.2, 3.4, camD);
          vec2 q = floor(gl_FragCoord.xy);
          float dither = fract(dot(q, vec2(0.0671, 0.00584)) * 52.98 + uDither);
          if (keep < 0.999 && dither > keep) discard;
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
       totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(3)};`);
  });
}

// Leaves: the sunlight through a leaf, seen from its shaded side. A leaf card lit from behind (the sun on the other
// side of the face that is seen) passes on a share of it, more saturated, mostly forward: strongest looking towards
// the sun through the canopy. The face is the card's own, from screen derivatives (the leaf normals are bent to the
// crown's sphere, and one side of a card reads them flipped).
// The light is the sun as three's light loop left it (directLight after the loop: the shadow map or the baked sun
// shadow, and the cloud over the pixel already in its colour), so a leaf in the shade of a hall stays dark. Inside a
// crown the leaves in front pass some of it on, scattered: in the shadow map, the depth of the crown between the leaf
// and the sun (to the first caster along the ray, one tap) fades it out over a few metres, so the underside of a
// canopy glows faintly and a leaf a hall shades from metres away does not. Without the map (phones, and beyond its
// edge) the crown's normal stands in: the farther the leaf is round the crown from the sun, the less reaches it.
// The leaves' even glow (foliage) is what is left for the sky's light: LEAF_GLOW. The impostor renders (world.js: no
// fog, a light of their own, cards seen from every side later) keep the glow the leaves had before, LEAF_GLOW_FLAT,
// so the far trees stay as bright as the near ones on average.
// uBacklight: x diffuse share, y forward share, z exponent of the forward lobe, w falloff round the crown (no map);
// uBacklightIn: x share scattered on through the crown, y its falloff (m).
const LEAF_GLOW = 0.05, LEAF_GLOW_FLAT = 0.09;
// how dark the leaves are against a white wall, by season: [leaf cards, clipped hedges]. Between the film photos of the
// 1990s (darker) and the digital ones of 2016 (lighter): TECH_NOTE.md 「렌더링」 (잎과 명암의 기준). April's new leaves stay light
const LEAF_TONE = { spring: [0.9, 0.88], summer: [0.75, 0.85], september: [0.72, 0.82], autumn: [0.88, 0.88] };
const leafTone = (c, season, hedge) => c.multiplyScalar(LEAF_TONE[season][hedge ? 1 : 0]);
export const BACKLIGHT = { lobe: { value: new THREE.Vector4(0.3, 1.2, 4, 3) }, through: { value: new THREE.Vector2(0.8, 3) } };
function backlight(m) {
  patchShader(m, 'backlight', (sh) => {
    sh.uniforms.uBacklight = BACKLIGHT.lobe;
    sh.uniforms.uBacklightIn = BACKLIGHT.through;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec4 uBacklight;
        uniform vec2 uBacklightIn;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];   // (the vertex shader's: map depth per metre)
        #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 blL = directLight.direction;
          vec3 blF = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) );
          blF = dot( blF, geometryViewDir ) < 0.0 ? - blF : blF;
          float blW = saturate( - dot( blF, blL ) )
            * ( uBacklight.x + uBacklight.y * pow( saturate( - dot( geometryViewDir, blL ) ), uBacklight.z ) );
          vec3 blSun = directLight.color * exp( - uBacklight.w * saturate( - dot( normalize( vNormal ), blL ) ) );
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          vec3 blSc = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
          vec2 blE = min( blSc.xy, 1.0 - blSc.xy );
          float blIn = smoothstep( 0.0, 0.04, min( blE.x, blE.y ) ) * step( blSc.z, 1.0 );
          if ( blIn > 0.0 ) {
            mat4 blM = directionalShadowMatrix[ 0 ];
            float blGap = max( 0.0, blSc.z - unpackRGBAToDepth( texture2D( directionalShadowMap[ 0 ], blSc.xy ) ) )
              / length( vec3( blM[ 0 ][ 2 ], blM[ 1 ][ 2 ], blM[ 2 ][ 2 ] ) );
            vec3 blOpen = directionalLights[ 0 ].color;          // the sun before the shadow map
            #if defined( USE_FOG ) && defined( Y97_ATMOS )
            blOpen *= y97CloudHere();
            #endif
            #ifdef SUN_MODE
            blOpen *= bakedSun;
            #endif
            blSun = mix( blSun, max( directLight.color, blOpen * uBacklightIn.x * exp( - blGap / uBacklightIn.y ) ), blIn );
          }
          #endif
          vec3 blC = diffuseColor.rgb;
          blC *= mix( vec3( 1.0 ), blC / max( max( blC.r, blC.g ), max( blC.b, 1e-4 ) ), 0.5 );
          reflectedLight.directDiffuse += blSun * BRDF_Lambert( blC ) * blW;
        }
        #endif
        #ifndef USE_FOG
        totalEmissiveRadiance += diffuseColor.rgb * ${(LEAF_GLOW_FLAT - LEAF_GLOW).toFixed(3)};
        #endif`);
  });
}

// Window glass (materials.json `rooms`): a room behind every pane, the sky over it by Fresnel. Blender gives window
// glass pane UVs (blender/common.py pane_uv): the whole part names a pane (a random number per window), the fraction
// runs across it, and v from 32 marks a hall behind tall glazing. Each pane takes a cell of the room atlas
// (tools/make_window_atlas.py: rows 0-2 rooms, row 3 halls), lit like a surface just behind the glass, or by its own
// light where the lights are on. The glass reflects the environment by Fresnel (ior 1.5, both faces of a pane: F0 ~
// 0.08), every pane tilted a hair and bowed a little so that neighbours mirror a different patch of sky and a line bends
// across each. three ignores envMapIntensity with scene.environment, so the glass scales its own IBL radiance.
// What stands across from a window hides the low sky it would mirror. Far off, and on phones everywhere, that is a made-up
// skyline (roofs and crowns by the bearing) the mirrored ray falls under or clears; within PROBE_FAR m of the camera on
// the desktop's high-quality path it is the real thing, a small cube of the surroundings taken at the walker's place
// (glassprobe.js GLASS_PROBE). The dark rooms' pictures shift behind the frame as one walks by (PARALLAX).
// A sash window (u from 64: the generic halls' ordinary windows; its room is picked from u - 64 mod 24) has, in one of
// OPEN_P, a sash slid open: on the half the pane's hash names, under the transom (v fraction < TRANSOM), there is no
// glass -- no reflection, the room dim and untinted behind the opening, which blender/windows.py sets back into the
// room. Blender picks the same windows with the same hash (blender/common.py SASH, OPEN_P, TRANSOM, pane_open).
// v < 0: a dark opening with neither glass nor room (an air conditioner's fan behind its grille).
// a room pane's cell: dark rooms, blinds and pale green curtains (학생회관) more often; 8, 13, 15 have the lights on
const ROOM_CELLS = '0, 0, 0, 1, 1, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10, 11';
// the surroundings' cube and what it takes to read it: glassprobe.js fills them in (uProbeK 0: none yet)
export const GLASS_PROBE = { uProbe: { value: null }, uProbeAt: { value: new THREE.Vector3() }, uProbeK: { value: 0 } };
export const PROBE_NEAR = 26, PROBE_FAR = 40;           // m from the camera: the cube's picture whole, gone
export const PROBE = !MOBILE && !SKIP.has('probe');
function windowGlass(d) {
  const m = new THREE.MeshPhysicalMaterial({
    map: loadTex('assets/textures/' + d.rooms, { repeat: false }),
    roughness: d.rough ?? 0.05,
    metalness: 0,
    ior: 1.5,
  });
  // both faces of the pane reflect (F0 0.04 each); the back face's light crosses the tinted glass (학생회관's green).
  // A coated (heat-reflecting) glass mirrors more, `f0` square on, in its own tint (대강당's pale green panes)
  const t = new THREE.Color(...(d.tint || [0.66, 0.69, 0.69]));
  const tm = Math.max(t.r, t.g, t.b);
  const f0 = d.f0 ?? 0.08;
  if (d.f0) m.specularColor.setRGB(t.r / tm, t.g / tm, t.b / tm).multiplyScalar(f0 / 0.04);
  else m.specularColor.setRGB(1 + t.r / tm, 1 + t.g / tm, 1 + t.b / tm);
  const u = {
    uRoomTint: { value: t },                       // what the (dusty) glass lets through
    uRoomLit: { value: d.lit ?? 0.45 },            // a room with the lights on
    uGlassEnv: { value: d.env ?? 2.0 },            // the reflection, x scene.environmentIntensity
    uRoomOpen: { value: 0.3 },                     // the room through an open sash (no glass, in the shade inside)
    uGlassF0: { value: f0 },                       // reflectance square on
  };
  m.userData.rooms = u;                            // (to tune from the console)
  patchShader(m, d.f0 ? 'roomsC' : 'rooms', (sh) => {
    Object.assign(sh.uniforms, u);
    if (PROBE) { Object.assign(sh.uniforms, GLASS_PROBE); sh.defines = { ...sh.defines, GLASS_PROBED: '' }; }
    if (d.f0) sh.defines = { ...sh.defines, GLASS_COATED: '' };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uRoomTint;
        uniform float uRoomLit, uGlassEnv, uRoomOpen, uGlassF0;
        const int ROOM_CELLS[16] = int[16](${ROOM_CELLS});
        const float SASH_U = 64.0, OPEN_P = 0.07, TRANSOM = 0.715, PARALLAX = 0.1;
        #ifdef GLASS_PROBED
        uniform samplerCube uProbe;
        uniform vec3 uProbeAt;
        uniform float uProbeK;
        #endif
        uint paneMix(uint n) { n ^= n >> 16; n *= 0x7feb352du; n ^= n >> 15; n *= 0x846ca68bu; n ^= n >> 16; return n; }
        float paneHash(vec2 p, uint k) {
          uvec2 q = uvec2(ivec2(p) + 4096);
          return float(paneMix(q.x * 1973u + q.y * 9277u + k * 26699u) >> 8) / 16777216.0;
        }
        float skyHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
        // how much of the sky a mirrored ray r (world, y up) from p sees over what stands across: blocks of roofs and
        // rounder crowns by the bearing, their tops 6 to 25 degrees up; \`soft\`: the ray's spread over a pixel
        float skyline(vec3 r, vec3 p, float soft) {
          float a = atan(r.z, r.x) * 7.0 + dot(p.xz, vec2(0.021, -0.017));
          float i = floor(a), f = a - i;
          float roof = mix(0.1, 0.36, skyHash(i)) * step(0.12, abs(f - skyHash(i + 31.0)));
          float b = a * 2.3, j = floor(b), g = b - j - 0.5;
          float crown = mix(0.1, 0.3, skyHash(j + 7.0)) * sqrt(max(0.0, 1.0 - 3.2 * g * g));
          return smoothstep(-soft, soft, r.y - max(max(roof, crown), 0.07));
        }`)
      .replace('#include <map_fragment>', `
        vec2 paneUv = vec2(vMapUv.x, 1.0 - vMapUv.y);              // (glTF flips v)
        vec2 pane = floor(paneUv), fp = fract(paneUv);
        bool paneDark = paneUv.y < 0.0;
        float paneOpen = paneDark || (pane.x > SASH_U - 0.5 && pane.y < 31.5 && paneHash(pane, 7u) < OPEN_P
          && (paneHash(pane, 8u) < 0.5 ? fp.x < 0.5 : fp.x > 0.5) && fp.y < TRANSOM) ? 1.0 : 0.0;
        vec2 roomPane = pane.x > SASH_U - 0.5 ? vec2(mod(pane.x - SASH_U, 24.0), pane.y) : pane;
        int cell = pane.y > 31.5 ? 12 + int(paneHash(roomPane, 1u) * 4.0) : ROOM_CELLS[int(paneHash(roomPane, 1u) * 16.0)];
        if (paneHash(roomPane, 2u) < 0.5) fp.x = 1.0 - fp.x;            // mirrored rooms: twice the variety
        vec2 cuv = (vec2(float(cell % 4), float(cell / 4)) + 0.02 + vec2(fp.x, 1.0 - fp.y) * 0.96) * 0.25;
        // (a room, not a curtain or a blind at the glass: seen from aside its picture shifts behind the frame)
        vec2 bow = fp - 0.5;
        if (cell < 2 || cell == 8 || cell > 11) {
          vec3 eyeV = normalize(vViewPosition), dpx = dFdx(vViewPosition), dpy = dFdy(vViewPosition);
          vec2 dux = dFdx(paneUv), duy = dFdy(paneUv);
          float det = dux.x * duy.y - duy.x * dux.y;
          vec3 pT = (dpx * duy.y - dpy * dux.y) * sign(det), pB = (dpy * dux.x - dpx * duy.x) * sign(det);
          vec2 slant = vec2(dot(eyeV, pT) / max(length(pT), 1e-6), dot(eyeV, pB) / max(length(pB), 1e-6))
            / max(abs(dot(eyeV, normalize(vNormal))), 0.35);
          slant.x *= paneHash(roomPane, 2u) < 0.5 ? -1.0 : 1.0;
          fp = clamp(0.5 + bow * (1.0 - 2.0 * PARALLAX) + clamp(slant, -1.0, 1.0) * PARALLAX, 0.0, 1.0);
          cuv = (vec2(float(cell % 4), float(cell / 4)) + 0.02 + vec2(fp.x, 1.0 - fp.y) * 0.96) * 0.25;
        }
        // gradients of the continuous uv: no mip seam where the fraction wraps between two panes of one face
        vec3 room = textureGrad(map, cuv, dFdx(paneUv) * 0.24, dFdy(paneUv) * 0.24).rgb;
        room *= mix(uRoomTint, vec3(uRoomOpen), paneOpen) * (0.75 + 0.5 * paneHash(roomPane, 3u));
        if (paneDark) room = vec3(0.012);
        float glassF = (1.0 - paneOpen) * (uGlassF0 + (1.0 - uGlassF0) * pow(1.0 - saturate(abs(dot(normalize(vNormal), normalize(vViewPosition)))), 5.0));
        float roomOn = !paneDark && (cell == 8 || cell == 13 || cell == 15) ? 1.0 : 0.0;
        diffuseColor.rgb = room * (1.0 - roomOn) * (1.0 - glassF);
        vec3 roomGlow = room * roomOn * uRoomLit * (1.0 - glassF);
        vec3 paneTilt = (vec3(paneHash(roomPane, 4u), paneHash(roomPane, 5u), paneHash(roomPane, 6u)) - 0.5) * 0.05;
        // (float glass in its frame: bowed in or out by a few millimetres)
        paneTilt += (vec3(bow.x, bow.y, -bow.x)) * (paneHash(roomPane, 9u) - 0.5) * 0.016;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + mat3(viewMatrix) * paneTilt);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += roomGlow;`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.specularColor *= 1.0 - paneOpen;                  // (no glass: neither the sun's nor the sky's gleam)
        material.specularF90 *= 1.0 - paneOpen;`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        // the HDRI's horizon is open haze; across from a window there are roofs and trees
        vec3 glassR = (vec4(reflect(-geometryViewDir, geometryNormal), 0.0) * viewMatrix).xyz;
        vec3 glassP = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
        vec3 glassSky = radiance * uGlassEnv;
        radiance = glassSky * mix(vec3(0.27, 0.27, 0.26), vec3(1.0), skyline(glassR, glassP, clamp(length(fwidth(glassR)) * 1.5, 0.012, 0.3)));
        #ifdef GLASS_PROBED
        float probeW = uProbeK * (1.0 - smoothstep(${PROBE_NEAR.toFixed(1)}, ${PROBE_FAR.toFixed(1)}, length(vViewPosition)));
        if (probeW > 0.0) {
          // (the ray from the window's own place: what it meets is taken to be a street's width off, the sky ever farther:
          // gradually, or the picture smears between the two)
          float probeUp = 1.0 - clamp(glassR.y, 0.0, 0.93);
          vec3 probeR = glassR * 18.0 / (probeUp * probeUp) + (glassP - uProbeAt) * 0.6;
          radiance = mix(radiance, min(textureLod(uProbe, probeR, 0.0).rgb, vec3(6.0)) * 1.3, probeW);
        }
        #endif`);
  });
  return m;
}

// The clear panes one looks in through (the shop fronts of 연세로, the halls' glazed doors: `glass_door`, blended over what
// stands behind): near the camera the surroundings' cube over them by Fresnel, covering as much of the inside as it
// reflects.  Beyond PROBE_FAR m, and where there is no cube, they are as they were
function paneProbe(sh) {
  Object.assign(sh.uniforms, GLASS_PROBE);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      uniform samplerCube uProbe;
      uniform vec3 uProbeAt;
      uniform float uProbeK;`)
    .replace('#include <opaque_fragment>', `{
        float probeW = uProbeK * (1.0 - smoothstep(${PROBE_NEAR.toFixed(1)}, ${PROBE_FAR.toFixed(1)}, length(vViewPosition)));
        if (probeW > 0.0) {
          vec3 eyeV = normalize(vViewPosition), pR = (vec4(reflect(-eyeV, normal), 0.0) * viewMatrix).xyz;
          vec3 pP = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
          float pUp = 1.0 - clamp(pR.y, 0.0, 0.93);
          vec3 pC = min(textureLod(uProbe, pR * 18.0 / (pUp * pUp) + (pP - uProbeAt) * 0.6, 0.0).rgb, vec3(6.0));
          float pF = probeW * (0.08 + 0.92 * pow(1.0 - saturate(abs(dot(normal, eyeV))), 5.0));
          float pA = diffuseColor.a + pF * (1.0 - diffuseColor.a);
          outgoingLight = (outgoingLight * diffuseColor.a * (1.0 - pF) + pC * 1.2 * pF) / pA;
          diffuseColor.a = pA;
        }
      }
      #include <opaque_fragment>`);
}

// Halls and landmarks: the per-corner data blender/bake.py writes (attribute `bake`, RGBA; a mesh without it reads
// white, i.e. open and under no ledge):
//   R  ambient occlusion by the buildings within 10 m -> only the light from the sky and the ground (hemisphere,
//      environment) is taken away, never the sun: the arcade of 중앙도서관, the pilotis of 학생회관 and the deep porch
//      of 백주년기념관 go dim in their own shade, and stay lit where the sun reaches into them
//   G  depth under the ledge above in fade lengths / 16, B position along that ledge (u + 8) / 16
// -> weathering: soil splashed up the foot of the walls (their height over the terrain the walker sees: setTerrain),
// rain streaks down from sills, copings and bands, grime on the faces that look up, scaled by the material's
// `weather` (materials.json) and the building's age (GLB extras `weather`: 대우관 was new in 1996); the streaks
// by the material's `streak` too (default 1: render and concrete; the 1990s photos show them faint on glazed
// tiles and stone panels and none to see on rubble and granite, reference/고증.md 3.19)
const BAKE_VERT = /* glsl */`
attribute vec4 bake;
uniform sampler2D uTerrain;
uniform vec3 uTerrainGrid;
varying vec4 vBake;
varying vec3 vBakeW;
varying float vBakeH;
float bkGround(vec2 p) {
  vec2 f = clamp((p + uTerrainGrid.x) / uTerrainGrid.y, vec2(0.0), vec2(uTerrainGrid.z - 1.001));
  ivec2 i = ivec2(f);
  vec2 a = f - vec2(i);
  float h00 = texelFetch(uTerrain, i, 0).r, h10 = texelFetch(uTerrain, i + ivec2(1, 0), 0).r;
  float h01 = texelFetch(uTerrain, i + ivec2(0, 1), 0).r, h11 = texelFetch(uTerrain, i + ivec2(1, 1), 0).r;
  // (the two triangles of each cell, as terrain.js draws them)
  return a.x + a.y <= 1.0 ? h00 + (h10 - h00) * a.x + (h01 - h00) * a.y
                          : h11 + (h01 - h11) * (1.0 - a.x) + (h10 - h11) * (1.0 - a.y);
}`;
const BAKE_FRAG = /* glsl */`
varying vec4 vBake;
varying vec3 vBakeW;
varying float vBakeH;
uniform float uBakeAO;
uniform float uWeather, uStreak;
float bkHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float bkNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bkHash(i), bkHash(i + vec3(1, 0, 0)), f.x), mix(bkHash(i + vec3(0, 1, 0)), bkHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(bkHash(i + vec3(0, 0, 1)), bkHash(i + vec3(1, 0, 1)), f.x), mix(bkHash(i + vec3(0, 1, 1)), bkHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;
// (world y is up: three's frame of the campus)
const BAKE_WEATHER = /* glsl */`
#ifdef BAKE_WEATHER
#ifdef BAKE_LITE
  #define bkDetail(p) 0.5
#else
  #define bkDetail(p) bkNoise(p)
#endif
{
  vec3 wN = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
  vec3 P = vBakeW + vec3(0.0, 2.0, 0.0);         // (the noise as laid on the datum 2.0 m over today's sea-level one)
  float wall = 1.0 - smoothstep(0.35, 0.7, abs(wN.y));
  // soil splashed up the foot of the walls: darker and yellower, its top ragged
  float h = vBakeH, base = 0.0;
  if (h < 1.4) {
    float nb = bkNoise(P * vec3(1.1, 0.4, 1.1)) * 0.65 + bkDetail(P * 4.0) * 0.35;
    base = pow(1.0 - smoothstep(0.0, 0.35 + 0.9 * nb, h), 1.3) * wall;
  }
  // rain streaks down from the ledge above: a film under its whole width and darker columns, each running its own
  // length
  float dl = vBake.g * 16.0, ul = vBake.b * 16.0 - 8.0, streak = 0.0;
  if (dl < 1.0 && abs(ul) < 1.05) {
    float c1 = bkNoise(vec3(P.x * 5.0, P.y * 0.18, P.z * 5.0));
    float c2 = bkDetail(vec3(P.x * 14.0, P.y * 0.4, P.z * 14.0));
    float run = 1.0 - smoothstep(0.0, 0.45 + 0.55 * c1, dl);
    streak = (1.0 - smoothstep(0.7, 1.05, abs(ul))) * sqrt(run)
           * (0.55 + 0.45 * smoothstep(0.25, 0.65, c1 * 0.6 + c2 * 0.4)) * wall;
  }
  // grime where water stands and dust settles: sill tops, copings, ledges
  float up = 0.0;
  if (wN.y > 0.6) up = smoothstep(0.6, 0.9, wN.y) * smoothstep(0.35, 0.75, bkNoise(P * 1.9) * 0.6 + bkDetail(P * 7.0) * 0.4);
  // and broad uneven weathering, more of it in the corners the rain and the sun do not reach
  float broad = bkNoise(P * vec3(0.3, 0.8, 0.3)) - 0.5;
  float grime = clamp(up * 0.6 + broad * 0.18 + (1.0 - vBake.r) * 0.2, 0.0, 1.0);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.58, 0.53, 0.46), base * uWeather);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.44, 0.43, 0.42), streak * uWeather * uStreak);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.7, 0.69, 0.66), grime * uWeather);
}
#endif`;
// what aomap_fragment does with an AO map, with the baked value: the indirect light only
const BAKE_AO = /* glsl */`
{
  float bkAO = 1.0 - uBakeAO * (1.0 - vBake.r);
  reflectedLight.indirectDiffuse *= bkAO;
  // (a coated glass mirrors the sky over the walker, which neither the porch below nor the shallow reveals hide)
  #if defined( USE_ENVMAP ) && defined( STANDARD ) && !defined( GLASS_COATED )
    float bkNV = saturate( dot( geometryNormal, geometryViewDir ) );
    reflectedLight.indirectSpecular *= computeSpecularOcclusion( bkNV, bkAO, material.roughness );
  #endif
}`;

// the first entry of a copy's stack: the original's edits, looked up at compile time, without those the copy has made
// itself (applied once, from its own entry). Its key leaves them out too: one the original takes after the copy has
// (main.js's baked sun shadow on both) would otherwise key the same program twice, 'atmos|bake|sun1' compiled before
// and 'atmos|sun1|bake|sun1' after, and link it twice
function replay(m, v) {
  const mine = () => PATCHES.get(v).slice(1).map((p) => p.key);
  const theirs = () => { const own = mine(); return (PATCHES.get(m) || []).filter((p) => !own.includes(p.key)); };
  return { replayed: true, get key() { return theirs().map((p) => p.key).join('|'); }, edit: (sh) => { for (const p of theirs()) p.edit(sh); } };
}

// a copy of a library material for meshes with the baked attribute (white where one has none), with the original's
// shader edits looked up at compile time first: also those made later (the season's, the baked sun shadow's)
function bakedCopy(m) {
  const v = m.clone();
  if (v.map === WHITE_MAP) v.map = null;      // (oneProgram's, given to the original: not the copy's own programs)
  v.userData = { ...m.userData, baked: true };
  v.defaultAttributeValues = { bake: [1, 1, 1, 1] };
  // (one the copy was given itself as well, by whichever came first - the baked sun shadow's, from main.js - is not
  // replayed from the original)
  PATCHES.set(v, [replay(m, v)]);
  if (!PATCHES.has(m)) PATCHES.set(m, []);
  return v;
}

// a copy of a material that takes shader edits of its own (patchShader on it) after the original's, looked up at
// compile time as bakedCopy's are (impostors.js: the forest's near trees)
export function derivedCopy(m) {
  const v = m.clone();
  PATCHES.set(v, [replay(m, v)]);
  if (!PATCHES.has(m)) PATCHES.set(m, []);
  return v;
}

function bakeShade(m, uniforms, weather) {
  patchShader(m, weather ? 'bakeW' : 'bake', (sh) => {
    Object.assign(sh.uniforms, uniforms);
    if (weather) sh.defines = { ...sh.defines, BAKE_WEATHER: '', ...(MOBILE ? { BAKE_LITE: '' } : {}) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>${BAKE_VERT}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vBake = bake;
        vBakeW = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vBakeH = vBakeW.y - bkGround(vec2(vBakeW.x, -vBakeW.z));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>${BAKE_FRAG}`)
      .replace('#include <lights_physical_fragment>', `${BAKE_WEATHER}\n#include <lights_physical_fragment>`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>${BAKE_AO}`);
  });
}

// the plain colours' attribute: linear rgb, and roughness and metalness 8 bits each in the fourth (16-bit normalized)
const SOLID_KEYS = new Set(['_doc', 'color', 'rough', 'metal']);
export function solidAttr(m, count) {
  const out = new Uint16Array(count * 4);
  const r = Math.round(m.color.r * 65535), g = Math.round(m.color.g * 65535), b = Math.round(m.color.b * 65535);
  const rm = Math.round(m.roughness * 255) * 256 + Math.round(m.metalness * 255);
  for (let i = 0; i < count; i++) { out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b; out[i * 4 + 3] = rm; }
  return new THREE.BufferAttribute(out, 4, true);
}
const solidEdit = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 solid;\nvarying vec4 vSolid;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSolid = solid;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec4 vSolid;')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vSolid.rgb;')
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float slRM = floor( vSolid.a * 65535.0 + 0.5 );
      roughnessFactor *= floor( slRM / 256.0 ) / 255.0;`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor *= mod( slRM, 256.0 ) / 255.0;`);
};

// The tiled materials of one texture set (white_square_tiles: yro_tile, tile_white, tile_grand …) differ in their
// tint, their tile and `sat`, and in their baked copies' weathering and streaks: the attribute `tone` carries the tint
// (/ TONE_MAX) and sat, `wear` the weathering (/ 2) and the streaks, each corner its own, and the UVs are scaled to the
// family's tile (world.js mergeStatic `families`). What else a definition may change (`nor`, whether it has `weather`:
// the walls' tone) is in the family's key; the ones whose shader does more (recolor, contrast, joints, litter, bark)
// stay as they are. Only the town's for now: farlod.js's stand-ins of the campus cells read a material's own colour.
const TONE_MAX = 4;
const FAMILY_SKIP = ['recolor', 'contrast', 'joints', 'at'];
export function toneAttr(f, count) {
  const out = new Uint16Array(count * 4);
  const q = (v) => Math.round(Math.min(Math.max(v, 0), 1) * 65535);
  const r = q(f.tint.r / TONE_MAX), g = q(f.tint.g / TONE_MAX), b = q(f.tint.b / TONE_MAX), s = q(f.sat);
  for (let i = 0; i < count; i++) { out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b; out[i * 4 + 3] = s; }
  return new THREE.BufferAttribute(out, 4, true);
}
export function wearAttr(f, count) {
  const out = new Uint8Array(count * 2);
  const w = Math.round(Math.min(f.weather / 2, 1) * 255), s = Math.round(Math.min(f.streak, 1) * 255);
  for (let i = 0; i < count; i++) { out[i * 2] = w; out[i * 2 + 1] = s; }
  return new THREE.BufferAttribute(out, 2, true);
}
const toneEdit = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 tone;\nvarying vec4 vTone;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone = tone;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec4 vTone;')
    .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `vec4 diffuseColor = vec4( diffuse * vTone.rgb * ${TONE_MAX.toFixed(1)}, opacity );`)
    .replace('#include <map_fragment>', `vec4 sampledDiffuseColor = texture2D( map, vMapUv );
      float lumT = dot(sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      sampledDiffuseColor.rgb = mix(vec3(lumT), sampledDiffuseColor.rgb, vTone.a);
      diffuseColor *= sampledDiffuseColor;`);
};
// (the baked copy's weathering and streaks from the corner, and none of the weathering's work where it has none: the
// family's unbaked members, the landmarks)
const wearEdit = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 wear;\nvarying vec2 vWear;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = wear;');
  sh.fragmentShader = sh.fragmentShader
    .replace('uniform float uWeather, uStreak;', 'varying vec2 vWear;\n#define uWeather (vWear.x * 2.0)\n#define uStreak vWear.y')
    .replace('#endif\n{\n  vec3 wN', '#endif\nif (uWeather > 0.0) {\n  vec3 wN');
};

export class MaterialLibrary {
  constructor(defs) {
    this.defs = defs;
    this.mats = new Map();
    this.instancedMats = new Map();
    this.bakedMats = new Map();
    this.leafMats = [];
    this.season = 'summer';
    this.uniforms = { uGrass: { value: new THREE.Color(...SEASONS.summer.grass) }, uWindT: windTime, uBakeAO: { value: 1.0 },
      uTerrain: { value: null }, uTerrainGrid: { value: new THREE.Vector3(0, 1, 1) } };
    this.litter = createLitter(loadTex, packTextures, (t) => loading.get(t));
    Object.assign(this.uniforms, this.litter.uniforms);     // the month's fallen leaves (litter.js)
    this.setTerrain({ data: new Float32Array(4).fill(-1e4), half: 0, step: 1, n: 2 });
  }

  // the near terrain's heights (web/src/terrain.js Heightfield) for the baked materials: how high each wall is
  setTerrain(hf) {
    const t = new THREE.DataTexture(hf.data, hf.n, hf.n, THREE.RedFormat, THREE.FloatType);
    t.needsUpdate = true;
    this.uniforms.uTerrain.value = t;
    this.uniforms.uTerrainGrid.value.set(hf.half, hf.step, hf.n);
  }

  // The halls' and landmarks' copy of a library material, reading their baked attribute (see BAKE_VERT above);
  // age scales the material's weathering (a building's GLB extras). It keeps the original's name and its shader
  // edits, also those made later. The leaves (ivy) take no shade from it but their wind (wallLeaf).
  baked(m, age = 1, worn = false) {
    if (this.mats.get(m.name) !== m || !m.isMeshStandardMaterial) return m;
    if (m.vertexColors) return this.leafMats.includes(m) ? this.wallLeaf(m) : m;
    const key = `${m.name}|${age}`;
    let v = this.bakedMats.get(key);
    if (!v) {
      v = bakedCopy(m);
      const weather = (this.defs[m.name]?.weather ?? 0) * age;       // (worn: the weathering's program even at 0)
      const { uBakeAO, uTerrain, uTerrainGrid } = this.uniforms;
      v.userData.uWeather = { value: weather };
      const uStreak = { value: this.defs[m.name]?.streak ?? 1 };
      bakeShade(v, { uBakeAO, uTerrain, uTerrainGrid, uWeather: v.userData.uWeather, uStreak }, weather > 0 || worn);
      const edge = edgeWear(this.defs[m.name]);               // worn arrises (walltone.js)
      if (edge) { patchShader(v, edge.key, edge.edit); v.defaultAttributeValues.edge = edge.none; }
      this.bakedMats.set(key, v);
    }
    return v;
  }

  // A tiled material drawn by a mesh that is neither instanced nor baked (one kerb, a few steps): the baked copy's
  // program with nothing to show for it (the attributes read open and unworn, no weathering), instead of one of its own.
  // Only for the program: the picture is the same.
  unbaked(m) {
    const d = this.defs[m.name];
    if (this.mats.get(m.name) !== m || !d?.tex || d.family || d.joints || LITTER_MATS.has(m.name) || m.name.startsWith('bark')) return m;
    return this.baked(m, 0, d.weather > 0);
  }

  // The plain colours (frame_silver, metal, trim_black …: a colour, a roughness and a metalness, no texture) merged
  // into the halls, the landmarks and the town (world.js mergeStatic) draw with one material for all of them, reading
  // each corner's colour, roughness and metalness from the attribute `solid` (solidAttr): one draw call a cell where
  // there were some seven. The library's own copies differ by those three values only (get() gives the plain ones
  // no shader edit of their own; the scene-wide ones, the baked sun shadow's, reach this one alike), so the frame
  // comes out the same. baked: the halls' copy, with the baked shade (no weathering: none of these has any).
  // double: the two-sided ones too (the town's awnings and banners), drawn with a two-sided copy
  solidOf(m, double = false) {
    const d = this.defs[m.name], orig = this.mats.get(m.name);
    if (!d || !orig || m.name.startsWith('glass') || Object.keys(d).some((k) => !SOLID_KEYS.has(k) && !(double && k === 'side'))) return null;
    if (m !== orig && !(m.userData.baked && !m.userData.wallLeaf && !(m.userData.uWeather?.value > 0))) return null;
    if (orig.side !== THREE.FrontSide && !(double && orig.side === THREE.DoubleSide)) return null;
    if (orig.transparent || orig.vertexColors || orig.isMeshPhysicalMaterial) return null;
    return orig;
  }
  solid(baked, double = false) {
    const key = (baked ? 'solid|baked' : 'solid') + (double ? '|double' : '');
    let v = this.bakedMats.get(key);
    if (!v) {
      const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: double ? THREE.DoubleSide : THREE.FrontSide });
      m.name = 'solid';
      v = globalPatch(pcss(m));
      patchShader(v, 'solid', solidEdit);
      if (baked) {
        v = bakedCopy(m);
        v.userData.uWeather = { value: 0 };
        const { uBakeAO, uTerrain, uTerrainGrid } = this.uniforms;
        bakeShade(v, { uBakeAO, uTerrain, uTerrainGrid, uWeather: v.userData.uWeather, uStreak: { value: 1 } }, false);
      }
      this.bakedMats.set(key, v);
    }
    return v;
  }

  // A tiled material's family (see toneAttr above): its key and what its corners carry, or null. m: the library
  // material or its baked copy (the halls' and the town's)
  familyOf(m) {
    const d = this.defs[m.name], orig = this.mats.get(m.name);
    if (!d || !d.tex || !orig || !orig.map || FAMILY_SKIP.some((k) => k in d) || m.name.startsWith('bark') || LITTER_MATS.has(m.name)) return null;
    if (orig.transparent || orig.vertexColors || orig.isMeshPhysicalMaterial) return null;
    const baked = m !== orig;
    if (baked && (!m.userData.baked || m.userData.wallLeaf || !m.userData.uWeather)) return null;
    return {
      key: `${d.tex}|${d.weather !== undefined ? 'w' : ''}|${d.nor ?? 0.9}`, def: d,
      tint: orig.color, sat: d.sat ?? 1, repeat: orig.map.repeat.x, baked,
      weather: baked ? m.userData.uWeather.value : 0, streak: baked ? d.streak ?? 1 : 1,
      edge: baked && d.weather > 0,          // (the worn arrises: walltone.js edgeWear)
    };
  }
  // the one material of a family: f, a member's familyOf; baked if any member is, with the worn arrises if any has them
  family(f, baked, edge) {
    const name = `family_${f.key}`;
    if (!this.defs[name]) {
      const d = { ...f.def, tint: [1, 1, 1] };
      delete d.sat; delete d.streak; delete d._doc;
      d.family = true;
      this.defs[name] = d;
    }
    let m = this.mats.get(name);
    if (!m) { m = this.make(name); patchShader(m, 'tone', toneEdit); }
    if (!baked) return m;
    const key = `${name}|${edge ? 'e' : ''}`;
    let v = this.bakedMats.get(key);
    if (!v) {
      // (as baked() makes one, the weathering and the streaks from the corner: wearEdit)
      v = bakedCopy(m);
      v.userData.uWeather = { value: edge ? 1 : 0 };
      const { uBakeAO, uTerrain, uTerrainGrid } = this.uniforms;
      bakeShade(v, { uBakeAO, uTerrain, uTerrainGrid, uWeather: v.userData.uWeather, uStreak: { value: 1 } }, edge);
      const e = edge && edgeWear({ tex: f.def.tex, weather: 1 });
      if (e) { patchShader(v, e.key, e.edit); v.defaultAttributeValues.edge = e.none; }
      patchShader(v, 'wear', wearEdit);
      this.bakedMats.set(key, v);
    }
    return v;
  }

  // The leaves merged into the halls (the ivy): their baked attribute is the wind of each corner (WALL_WIND), not a
  // colour, so the copy drops the vertex colours; it follows the season's leaf textures like the original
  wallLeaf(m) {
    const key = `${m.name}|wall`;
    let v = this.bakedMats.get(key);
    if (!v) {
      v = bakedCopy(m);
      v.vertexColors = false;
      v.userData.wallLeaf = true;      // (its bake is wind, not shade: no SUN_WALL, bakedshadow.js)
      wallWind(v);
      // (bake.b: the leaves nearer the wall in the shade of those in front of them)
      patchShader(v, 'wallShade', (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vIvShade;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIvShade = bake.b;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vIvShade;')
          .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vIvShade;');
      });
      this.leafMats.push(v);
      this.bakedMats.set(key, v);
    }
    return v;
  }

  // three keeps one compiled-program slot per material. One drawn both by plain meshes and by InstancedMeshes (the
  // metal of a building's railings and of the instanced lamps, the parked and the moving cars' parts) has its program
  // looked up again at every switch between the two, many times a frame. Instanced kits (world.js) draw with their
  // own copy, kept in step with the original (the season's leaf textures).
  instanced(m) {
    if (this.mats.get(m.name) !== m) return pcss(m);    // not a library material (a prop's own)
    let v = this.instancedMats.get(m);
    if (!v) {
      v = m.clone();
      v.onBeforeCompile = m.onBeforeCompile;            // (clone() keeps neither)
      v.customProgramCacheKey = m.customProgramCacheKey;
      // the copy shares the original's patch list: a patch added to either later (the baked sun shadow's, from
      // main.js) lands once in the shared list instead of once there and once more on the copy
      if (PATCHES.has(m)) PATCHES.set(v, PATCHES.get(m));
      this.instancedMats.set(m, v);
      if (this.leafMats.includes(m)) this.leafMats.push(v);
    }
    return v;
  }

  // What stands only farther than r m from (x, y) takes its textures late (texturesLate): the materials named in
  // `names` (main.js: those of far trees' and shrubs' models only) and those whose definition says where they stand
  // (`at`: a statue's bronze)
  setLate(names, [x, y] = this.lateFrom ?? [0, 0], r = this.lateR ?? Infinity) {
    this.lateNames = names;
    this.lateFrom = [x, y];
    this.lateR = r;
  }
  isLate(name) {
    const at = this.defs[name]?.at;
    return !!this.lateNames?.has(name) || (!!at && Math.hypot(at[0] - this.lateFrom[0], at[1] - this.lateFrom[1]) > this.lateR);
  }

  get(name) {
    if (this.mats.has(name)) return this.mats.get(name);
    return this.isLate(name) ? texturesLate(() => this.make(name)) : this.make(name);
  }

  make(name) {
    const d = this.defs[name];
    let m;
    if (!d) {
      m = new THREE.MeshStandardMaterial({ color: 0xff00ff });
      console.warn('unknown material', name);
    } else if (d.tex) {
      const base = `assets/textures/pbr/${d.tex}/`;
      m = new THREE.MeshStandardMaterial({
        map: tiled(base + 'diff.jpg', d.tile, true),
        normalMap: tiled(base + 'nor.jpg', d.tile, false),
        roughnessMap: tiled(base + 'rough.jpg', d.tile, false),
        roughness: 1.0,
        color: new THREE.Color(...(d.tint || [1, 1, 1])),
        side: THREE.DoubleSide,
      });
      m.normalScale.set(d.nor ?? 0.9, d.nor ?? 0.9);
      // The edits of the texture's colour: one shader for all that have any of them and for those that have none, told
      // apart by uniforms, so they link one program (docs/tech/성능.md 「성능: 시작 전에 링크하는 프로그램」). Not for a family
      // (toneEdit reads the map itself), the kerbs' joints or the bark, which are programs of their own anyway
      if (LITTER_MATS.has(name)) {
        // tone a texture's detail down towards its own average colour (the 1997 roads' even asphalt)
        patchMap(m, 'contrast', { uContrast: { value: d.contrast ?? 1 } }, 'uniform float uContrast;', `
          if (uContrast < 1.0) sampledDiffuseColor.rgb = mix(texture2D( map, vMapUv, 9.0 ).rgb, sampledDiffuseColor.rgb, uContrast);
          diffuseColor *= sampledDiffuseColor;`);
      } else if (!d.family && !d.joints && !name.startsWith('bark')) {
        // sat: grey down a warm photo texture (e.g. the 1997 granite / concrete of 공학관, 중앙도서관, 백주년기념관);
        // recolor: the grass, which keeps the texture's detail and takes its hue from the seasonal colour
        patchMap(m, 'sat', { uSat: { value: d.sat ?? 1 }, uRecolor: { value: d.recolor ? 1 : 0 }, uGrass: this.uniforms.uGrass },
          'uniform float uSat, uRecolor; uniform vec3 uGrass;', `
          float lumS = dot(sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          if (uRecolor > 0.0) diffuseColor.rgb = uGrass * (0.45 + 1.6 * lumS);
          else {
            sampledDiffuseColor.rgb = mix(vec3(lumS), sampledDiffuseColor.rgb, uSat);
            diffuseColor *= sampledDiffuseColor;
          }`);
      }
      if (name.startsWith('bark')) foliage(m, 0.0, 0);         // trunks and branches bend with the leaves, no flutter
      if (LITTER_MATS.has(name)) patchShader(m, 'litter', litterEdit(this.uniforms));
      if (d.joints) patchShader(m, 'kerbJoints', kerbJointEdit(d.joints));      // (kerbjoints.js)
      const wall = wallTone(name, d, ATMOS.uCloudTex);         // walls: broad and per-panel tone, no repeat
      if (wall) patchShader(m, wall.key, wall.edit);
    } else if (d.maps) {
      // a sculpted bronze (blender/sculpt.py): its own unwrapped colour, normal and occlusion / roughness / metalness
      const base = `assets/textures/${d.maps}_`;
      const orm = loadTex(base + 'orm.jpg', { srgb: false, repeat: false });
      m = new THREE.MeshStandardMaterial({
        map: loadTex(base + 'col.jpg', { repeat: false }),
        normalMap: loadTex(base + 'nor.jpg', { srgb: false, repeat: false }),
        aoMap: orm, roughnessMap: orm, metalnessMap: orm,
        roughness: 1.0, metalness: 1.0,
      });
      // the map is baked with green towards the top of the image (OpenGL, as glTF); the shader builds its tangent
      // frame from the UV's derivatives, whose v runs down the image (three's GLTFLoader flips y the same way)
      m.normalScale.set(1, -1);
    } else if (d.leaf) {
      const species = d.leaf;
      const hedge = d.opaque && hedgeMaps(species, this.season);   // a clipped shrub's body (hedges.js)
      m = new THREE.MeshStandardMaterial({
        map: loadTex(hedge ? hedge.map : leafUrl(species, this.season, !!d.young), { repeat: !!d.opaque }),
        alphaTest: d.opaque ? 0 : 0.42,
        transparent: false,
        side: THREE.DoubleSide,
        roughness: 0.82,
        vertexColors: true,
        color: leafTone(new THREE.Color(...(d.tint || [1, 1, 1])), this.season ?? 'summer', d.opaque),
      });
      m.userData.species = species;
      m.userData.opaque = !!d.opaque;
      m.userData.young = !!d.young;
      m.userData.tint = d.tint || [1, 1, 1];
      m.userData.tintAutumn = d.tintAutumn || m.userData.tint;
      // (a clipped hedge's solid body does not flutter, nor does the sun shine through it)
      foliage(m, d.opaque ? LEAF_GLOW_FLAT : LEAF_GLOW, d.opaque ? 0 : 0.03);
      if (!d.opaque) {
        backlight(m);
        if (SHRUB_LEAVES.has(species)) patchShader(m, CARD_KEY, cardEdit);    // (a shrub's sprigs: hedges.js)
      } else {
        m.userData.hedge = true;
        if (hedge.normal) m.normalMap = loadTex(hedge.normal, { srgb: false, late: true });
        patchShader(m, HEDGE_KEY, hedgeEdit(species));
      }
      this.leafMats.push(m);
    } else if (d.rooms) {
      m = windowGlass(d);
    } else if (d.image) {
      m = new THREE.MeshStandardMaterial({ map: loadTex('assets/textures/' + d.image, { repeat: !!d.repeat }), roughness: d.rough ?? 0.6 });
      if (d.emissiveMap) {
        m.emissiveMap = m.map;
        m.emissive = new THREE.Color(0.35, 0.35, 0.35);
      }
      if (d.cut) m.alphaTest = d.cut;                 // (boards whose words stand on a wall: the rest cut away)
      if (d.bump) { m.bumpMap = m.map; m.bumpScale = d.bump; }   // (a photographed skin: its light grains stand out a little)
    } else {
      const P = d.clearcoat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
      m = new P({
        color: new THREE.Color(...(d.color || [0.8, 0.8, 0.8])),
        roughness: d.rough ?? 0.8,
        metalness: d.metal ?? 0,
        side: d.side === 'double' ? THREE.DoubleSide : THREE.FrontSide,
      });
      if (d.clearcoat) { m.clearcoat = d.clearcoat; m.clearcoatRoughness = d.clearcoatRough ?? 0.08; }
      if (d.opacity !== undefined) { m.transparent = true; m.opacity = d.opacity; m.depthWrite = false; }
      // a see-through sheet with both sides showing (a wire fence, a goal's net: flat faces, one side in view): drawn
      // once. three draws such a material twice, back faces then front, switching its side each time, which also
      // makes it look its program up twice per mesh every frame
      if (d.opacity !== undefined && d.side === 'double' && d.sheet) m.forceSinglePass = true;
      if (d.emissive) {
        m.emissive = new THREE.Color(...d.emissive);
        m.emissiveIntensity = d.emissiveIntensity ?? 1;
      }
      if (name.startsWith('glass')) {
        m.metalness = 0.35;
        m.envMapIntensity = d.env ?? 1.5;
        if (PROBE && name === 'glass_door') patchShader(m, 'paneProbe', paneProbe);
      }
    }
    pcss(m);
    m.name = name;
    globalPatch(m);
    this.mats.set(name, m);
    return m;
  }

  setSeason(season) {
    this.season = season;
    this.uniforms.uGrass.value.setRGB(...SEASONS[season].grass);
    this.litter.setSeason(season);                      // the month's fallen leaves or petals
    for (const m of this.leafMats) {
      if (m.userData.hedge) {
        const h = hedgeMaps(m.userData.species, season);
        m.map = loadTex(h.map);
        if (m.normalMap) m.normalMap = loadTex(h.normal, { srgb: false, late: true });
      } else m.map = loadTex(leafUrl(m.userData.species, season, m.userData.young), { repeat: m.userData.opaque });
      leafTone(m.color.setRGB(...(season === 'autumn' ? m.userData.tintAutumn : m.userData.tint)), season, m.userData.opaque);
      if (season === 'september' && LEAF_VARIANTS[m.userData.species]?.includes('autumn')) m.color.multiply(_late);
      m.needsUpdate = true;
    }
  }
}

// ---------------------------------------------------------------------------- fewer programs
// Every program costs the loading screen its link (some 25 ms here, several times that on a phone), and many materials
// had one of their own only for lacking something: a picture, the PCSS lookup, the baked sun shadow. What is lacking is
// given here in a form that changes nothing (a white picture, the lookup and the shadow switched off by their
// uniforms), so that they link the same program: docs/tech/성능.md 「성능: 시작 전에 링크하는 프로그램」.
export const WHITE_MAP = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
WHITE_MAP.colorSpace = THREE.SRGBColorSpace;
WHITE_MAP.name = 'white';
WHITE_MAP.needsUpdate = true;
export const hasPicture = (m) => !!m.map && m.map !== WHITE_MAP;
const PLAIN_EDITS = ['pcss', 'atmos', 'sun1'];
const PCSS_OFF = { value: new THREE.Vector4() };          // (x 0: three's own soft shadow, as these had)

// a plain opaque material of the main scene, after the passes that give the scene's materials the baked sun shadow and
// the atmosphere (one they passed by gets the shadow switched off): sunOff(m) adds it (bakedshadow.js SunMap.patchOff).
export function oneProgram(m, sunOff) {
  if (!m?.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.transparent || m.vertexColors || m.flatShading) return;
  const list = PATCHES.get(m);
  if (!list?.some((p) => p.key === 'atmos') || list.some((p) => !PLAIN_EDITS.includes(p.key))) return;
  if (!m.map && !m.normalMap && !m.roughnessMap && !m.emissiveMap && !m.alphaMap && !m.bumpMap && !(m.alphaTest > 0)) {
    m.map = WHITE_MAP;
    m.needsUpdate = true;
  }
  if (list.length === PLAIN_EDITS.length) return;
  pcss(m, PCSS_OFF);
  sunOff(m);
  list.sort((a, b) => PLAIN_EDITS.indexOf(a.key) - PLAIN_EDITS.indexOf(b.key));     // (one order, one key)
  m.needsUpdate = true;
}

// ---------------------------------------------------------------------------- contact-hardening sun shadows (PCSS)
// The sun is a disc 0.53° across, so a shadow's penumbra widens with the gap between what casts it and what it falls
// on: sharp at a walker's feet and the foot of a trunk, softer under a high canopy or off a roof edge. three's
// webgl_shadowmap_pcss example (blocker search -> penumbra estimate -> filter of that radius), for the sun's
// orthographic shadow camera: map depth is linear, so the penumbra radius is just the blocker-receiver gap along the
// light times tan(0.265°). Taps compare against the receiver's own plane (slope from screen derivatives), so the
// search disc, wider than the old PCF kernel, does not find the ground itself on sloped and grazing-lit faces; the
// filter's taps are bilinear so the penumbra stays smooth without noise. Desktop HQ only (updatePcss, from main.js);
// the static shadow cache (shadows.js) keeps the same depth map, so it works unchanged.
export const PCSS = {
  sunDeg: 0.53,       // the sun's angular diameter
  reach: 45,          // farthest blocker considered, metres along the light (the tallest halls and trees, sun at ~48°)
  minTexels: 0.5,     // smallest filter radius: below this the map's texels would show as steps
  uniform: { value: new THREE.Vector4() },  // x: radius (uv) per unit of map depth (0: off), y: search radius (uv),
};                                          // z: smallest radius (uv), w: largest |d depth / d uv| of a receiver plane

const vogel = (n) => Array.from({ length: n }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / n), a = i * 2.39996323;
  return `vec2(${(r * Math.cos(a)).toFixed(4)}, ${(r * Math.sin(a)).toFixed(4)})`;
}).join(', ');

// Fetches per pixel: 4 + PCSS_RING to find the blockers (the old PCFSoft kernel read 16), and only in a penumbra
// 4 * PCSS_TAPS more for the filter (its centre tap reuses the search's four texels).
const PCSS_RING = 8, PCSS_TAPS = 6;
const PCSS_CHUNK = THREE.ShaderChunk.shadowmap_pars_fragment.replace('float getShadow(', 'float getShadowPCF(') + /* glsl */`
#ifdef USE_SHADOWMAP
  uniform vec4 uPcss;
  const vec2 PCSS_RING[ ${PCSS_RING} ] = vec2[]( ${vogel(PCSS_RING)} );
  const vec2 PCSS_TAPS[ ${PCSS_TAPS} ] = vec2[]( ${vogel(PCSS_TAPS)} );
  // depth test of one point, bilinear over the four texels round it
  float pcssTap( sampler2D map, vec2 size, vec2 uv, float z ) {
    vec2 t = uv * size - 0.5, f = fract( t ), e = 1.0 / size, b = ( floor( t ) + 0.5 ) * e;
    vec4 s = step( vec4( z ), vec4(
      unpackRGBAToDepth( texture2D( map, b ) ), unpackRGBAToDepth( texture2D( map, b + vec2( e.x, 0.0 ) ) ),
      unpackRGBAToDepth( texture2D( map, b + vec2( 0.0, e.y ) ) ), unpackRGBAToDepth( texture2D( map, b + e ) ) ) );
    return mix( mix( s.x, s.y, f.x ), mix( s.z, s.w, f.x ), f.y );
  }
  float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius,
    vec4 shadowCoord ) {
    if ( uPcss.x <= 0.0 ) {
      return getShadowPCF( shadowMap, shadowMapSize, shadowIntensity, shadowBias, shadowRadius, shadowCoord );
    }
    vec3 c = shadowCoord.xyz / shadowCoord.w;
    c.z += shadowBias;
    // the receiver's plane in the map: depth change per uv (clamped for grazing faces and leaf cards seen edge-on)
    vec3 cx = dFdx( c ), cy = dFdy( c );
    float det = cx.x * cy.y - cx.y * cy.x;
    vec2 dz = abs( det ) > 1e-14 ? vec2( cy.y * cx.z - cx.y * cy.z, cx.x * cy.z - cy.x * cx.z ) / det : vec2( 0.0 );
    dz = clamp( dz, - uPcss.w, uPcss.w );
    if ( c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0 ) return 1.0;
    // 1. blockers: the mean depth of what is nearer the sun, in the four texels round the point (so thin casters, a
    // pole or a leg, are never stepped over) and on a ring out to the widest penumbra
    vec2 t = c.xy * shadowMapSize - 0.5, f = fract( t ), e = 1.0 / shadowMapSize, b = ( floor( t ) + 0.5 ) * e;
    vec4 d4 = vec4(
      unpackRGBAToDepth( texture2D( shadowMap, b ) ), unpackRGBAToDepth( texture2D( shadowMap, b + vec2( e.x, 0.0 ) ) ),
      unpackRGBAToDepth( texture2D( shadowMap, b + vec2( 0.0, e.y ) ) ), unpackRGBAToDepth( texture2D( shadowMap, b + e ) ) );
    vec4 blk = vec4( lessThan( d4, vec4( c.z ) ) );
    float sum = dot( blk, d4 ), n = dot( blk, vec4( 1.0 ) );
    for ( int i = 0; i < ${PCSS_RING}; i ++ ) {
      vec2 o = PCSS_RING[ i ] * uPcss.y;
      float d = unpackRGBAToDepth( texture2D( shadowMap, c.xy + o ) );
      if ( d < c.z + dot( dz, o ) ) { sum += d; n += 1.0; }
    }
    if ( n == 0.0 ) return 1.0;
    if ( n == ${4 + PCSS_RING}.0 ) return 1.0 - shadowIntensity;
    // 2. penumbra radius from the gap (similar triangles with the sun's disc), 3. filter over it: the four texels
    // above as the centre tap, and a disc of taps round it
    float r = clamp( ( c.z - sum / n ) * uPcss.x, uPcss.z, uPcss.y );
    vec4 s = 1.0 - blk;
    float lit = mix( mix( s.x, s.y, f.x ), mix( s.z, s.w, f.x ), f.y );
    for ( int i = 0; i < ${PCSS_TAPS}; i ++ ) {
      vec2 o = PCSS_TAPS[ i ] * r;
      lit += pcssTap( shadowMap, shadowMapSize, c.xy + o, c.z + dot( dz, o ) );
    }
    return mix( 1.0, lit / ${PCSS_TAPS + 1}.0, shadowIntensity );
  }
#endif
`;

// give a material the PCSS shadow lookup (once; a hand-written onBeforeCompile, as terrain's and people's, is kept
// as the first edit). Returns the material.
export function pcss(m, uniform = PCSS.uniform) {
  if (PATCHES.get(m)?.some((p) => p.key === 'pcss')) return m;
  patchShaderOwn(m, 'pcss', (sh) => {
    sh.uniforms.uPcss = uniform;
    sh.fragmentShader = sh.fragmentShader.replace('#include <shadowmap_pars_fragment>', PCSS_CHUNK);
  });
  return m;
}

// per frame: the light's current frustum (it widens in the bird's-eye view) and map size; on: desktop HQ
export function updatePcss(light, on) {
  const u = PCSS.uniform.value, sh = light.shadow, cam = sh.camera;
  if (!on) { u.x = 0; return; }
  const w = cam.right - cam.left, depth = cam.far - cam.near, k = Math.tan(PCSS.sunDeg * Math.PI / 360) / w;
  u.set(k * depth, k * PCSS.reach, PCSS.minTexels / sh.mapSize.x, 4 * w / depth);
}

// ---------------------------------------------------------------------------- atmosphere: cloud shadows, height fog
// One set of uniforms shared by every material in the scene (globalPatch), updated once a frame from main.js:
//  - cloud shadows (#16): only the sunlight is dimmed under clouds drifting over the campus. A tileable
//    two-channel fBm texture is read twice where the sun ray through the pixel meets the cloud layer (so walls and
//    hillsides get the shadow of the cloud above them): a rotated 1.7 km tile that gathers the clouds into clusters
//    and clear gaps and bends the second read, a 480 m tile of cloud shapes; no 480 m repeat shows from the air.
//    A light factor, not a caster: independent of the (cached) shadow maps, and on phones too.
//  - height fog (#17): replaces three's uniform FogExp2. The haze thins with height (its extinction integrated along
//    the view ray from the camera's height to the pixel's), so the city in the valleys is hazy and the summits clearer,
//    and a high view looks down through thinner air. Its colour is the sky photo's horizon (makeSky blends to the same
//    y97FogColor): bright and warm towards the sun, a darker blue-grey away from it.
const CLOUD_TILE = 480, CLOUD_TILE_B = 1730;             // metres
const CLOUD_WIND = new THREE.Vector2(4.4, -2.6);         // m/s in three's XZ (z = -north): from the west-south-west
const CLOUD_WIND_B = new THREE.Vector2(3.1, -2.2);       // the large tile lags behind: the cloud shapes slowly change
export const ATMOS = {
  uCloudTex: { value: null },
  // 1/tiles, strength (share of the sunlight a cloud takes: thin fair-weather clouds), threshold (~1/3 of sky cloudy)
  uCloud: { value: new THREE.Vector4(1 / CLOUD_TILE, 1 / CLOUD_TILE_B, 0.4, 0.62) },
  uCloudOff: { value: new THREE.Vector4() },             // drift of the two tiles, in texture units
  uSunW: { value: new THREE.Vector3(0, 1, 0) },          // towards the sun, world
  // extinction at height 0 (1/m: from the campus ~28 % haze over 안산 1.7 km off, ~65 % on the hills 7 km off, as
  // in the May 1997 photo of 백양로; ~7 % over the campus seen from 200 m up), its falloff with height (1/m)
  uFogH: { value: new THREE.Vector2(2.5e-4 * Math.exp(-2.0 / 550), 1 / 550) },   // (height 0 was 2.0 m lower before the sea-level datum)
  uFogAway: { value: new THREE.Color().setRGB(0.27, 0.3, 0.39) },   // linear: the horizon away from the sun
  uFogSun: { value: new THREE.Color().setRGB(0.69, 0.68, 0.66) },   // and round the sun's azimuth (warmer)
  uFogGlow: { value: new THREE.Color().setRGB(0.22, 0.17, 0.1) },   // forward scattering close to the sun
};

// GLSL shared by the patched materials and the sky dome
export const ATMOS_GLSL = /* glsl */`
#define Y97_ATMOS
#define Y97_CLOUD_H 1498.0
uniform sampler2D uCloudTex;
uniform vec4 uCloud, uCloudOff;
uniform vec3 uSunW;
uniform vec2 uFogH;
uniform vec3 uFogAway, uFogSun, uFogGlow;
// factor on the sun's direct light at world point p
float y97Cloud(vec3 p) {
  vec2 q = p.xz + uSunW.xz * ((Y97_CLOUD_H - p.y) / uSunW.y);
  vec2 b = texture2D(uCloudTex, mat2(0.8, 0.6, -0.6, 0.8) * q * uCloud.y + uCloudOff.zw).rg - 0.5;
  float a = texture2D(uCloudTex, q * uCloud.x + uCloudOff.xy + b * 0.15).r;
  return 1.0 - uCloud.z * smoothstep(uCloud.w - 0.1, uCloud.w + 0.1, a + b.y);
}
// in-scattered colour seen along unit direction dir (world): the horizon of the sky photo
vec3 y97FogColor(vec3 dir) {
  float s = dot(dir, uSunW);
  float w = clamp((1.0 + s) * 0.6, 0.0, 1.0);
  return mix(uFogAway, uFogSun, w * w * w) + uFogGlow * pow(max(s, 0.0), 12.0);
}
// share of the fog colour over rel = pixel - camera (world): extinction uFogH.x * exp(-uFogH.y * height), integrated
float y97FogAmount(vec3 rel) {
  float x = uFogH.y * rel.y;
  float f = abs(x) > 1e-4 ? (1.0 - exp(-x)) / x : 1.0 - 0.5 * x;
  return 1.0 - exp(-uFogH.x * exp(-uFogH.y * cameraPosition.y) * length(rel) * f);
}
`;

const ATMOS_DONE = new WeakSet();
const DEFAULT_OBC = THREE.Material.prototype.onBeforeCompile;
function atmosEdit(sh) {
  if (sh.fragmentShader.includes('Y97_ATMOS')) return;     // (once, whatever wraps whom)
  Object.assign(sh.uniforms, ATMOS);
  // world position from the view-space one every material has here (instancing, skinning, morphs included)
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vY97World;')
    .replace('#include <fog_vertex>', '#include <fog_vertex>\nvY97World = (mvPosition.xyz - viewMatrix[3].xyz) * mat3(viewMatrix);');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vY97World;\n${ATMOS_GLSL}`)
    // The cloud factor rides on the sun's colour wherever three's light loop (or a patched copy of it) fetches it: all
    // of the sun, since the environment map has no sun in it (main.js). A wrapper + macro, so the chunks stay
    // untouched. Only in the fogged main scene: the impostor and portrait renders (no fog) must not bake a cloud in.
    .replace('#include <lights_pars_begin>', `#include <lights_pars_begin>
#ifdef USE_FOG
float y97CloudPx = -1.0;
float y97CloudHere() { if (y97CloudPx < 0.0) y97CloudPx = y97Cloud(vY97World); return y97CloudPx; }
#if NUM_DIR_LIGHTS > 0
void y97DirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
  getDirectionalLightInfo( directionalLight, light );
  light.color *= y97CloudHere();
}
#define getDirectionalLightInfo y97DirectionalLightInfo
#endif
#endif`)
    .replace('#include <fog_fragment>', `#ifdef USE_FOG
{
  vec3 fogRel = vY97World - cameraPosition;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, y97FogColor(normalize(fogRel)), y97FogAmount(fogRel));
}
#endif`);
}

// Give a material the shared atmosphere (cloud shadows + height fog). Safe to call more than once and on any material;
// an onBeforeCompile set by hand before (terrain, people, banners) stays, as the first edit of the stack.
export function globalPatch(m) {
  if (!m || ATMOS_DONE.has(m) || m.fog === false || m.isRawShaderMaterial) return m;
  if (m.isShaderMaterial ? !m.vertexShader.includes('#include <fog_vertex>') || !m.fragmentShader.includes('#include <fog_fragment>')
    : !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshBasicMaterial || m.isMeshToonMaterial)) return m;
  ATMOS_DONE.add(m);
  if (/(^|\|)atmos(\||$)/.test(m.customProgramCacheKey())) return m;   // a library material's instanced copy
  if (!PATCHES.has(m) && m.onBeforeCompile !== DEFAULT_OBC) {
    const own = m.onBeforeCompile;
    PATCHES.set(m, [{ key: `own${hashString(own.toString())}`, edit: own }]);
  }
  patchShader(m, 'atmos', atmosEdit);
  m.needsUpdate = true;
  return m;
}

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

// sunDir: unit vector towards the sun (world)
export function setupAtmosphere(sunDir) {
  ATMOS.uSunW.value.copy(sunDir);
  ATMOS.uCloudTex.value = cloudTexture();
}

// The clouds of the sky photo (terrain.js makeSky) drift with the same wind. The photo cannot scroll on for ever (its
// sun and the glow round it stay put, a cloud carried far from the sun would keep the bright rim the sun gave it, one
// from the horizon would come overhead stretched), so its cloud layer swings to and fro along the wind: SKY_SWING
// either way (layer height 1: ~14 deg overhead), at an even ~4.7 deg a minute overhead but for a minute at each turn
// (the shadows' clouds at 1.5 km cross 12 deg a minute there): 5 minutes downwind from the start, then back for 7,
// downwind again for 7, and so on. The cloud shadows on the ground keep step with it (their tiles can run back): the
// same way at its rate, ~1.17 times CLOUD_WIND for most of a sweep, so that on average they go as fast as the wind.
export const SKY_DRIFT = { value: new THREE.Vector2() };   // how far the photo's clouds moved: three's XZ, height 1
const SKY_SWING = 0.25, SKY_PERIOD = 840;                  // s
let skyT = SKY_PERIOD * 7 / 8;                             // upwind of the photo, moving downwind at full speed

// once a frame: the clouds drift (offsets wrapped to [0, 1) texture units: no precision loss over a long session)
export function updateAtmosphere(dt) {
  skyT = (skyT + dt) % SKY_PERIOD;
  // a triangle wave with rounded turns
  const ph = skyT * 2 * Math.PI / SKY_PERIOD, sn = Math.sin(ph), A96 = Math.asin(0.96);
  const swing = Math.asin(0.96 * sn) / A96;
  SKY_DRIFT.value.copy(CLOUD_WIND).normalize().multiplyScalar(SKY_SWING * swing);
  // the shadows' time: dt times the swing's rate over its mean rate (4 / SKY_PERIOD: there and back, 2 each way)
  const sdt = dt * (0.96 * Math.cos(ph) / Math.sqrt(1 - 0.9216 * sn * sn) / A96) * Math.PI / 2;
  const o = ATMOS.uCloudOff.value;
  // the large tile is read rotated (the mat2 in y97Cloud): its drift in its own axes
  const bx = 0.8 * CLOUD_WIND_B.x - 0.6 * CLOUD_WIND_B.y, by = 0.6 * CLOUD_WIND_B.x + 0.8 * CLOUD_WIND_B.y;
  o.x -= CLOUD_WIND.x * sdt / CLOUD_TILE; o.y -= CLOUD_WIND.y * sdt / CLOUD_TILE;
  o.z -= bx * sdt / CLOUD_TILE_B; o.w -= by * sdt / CLOUD_TILE_B;
  o.set(o.x - Math.floor(o.x), o.y - Math.floor(o.y), o.z - Math.floor(o.z), o.w - Math.floor(o.w));
}

// 256² tileable fBm of periodic gradient noise (4 octaves, 3 to 24 cells across), two independent channels, each
// scaled to mean 0.5 and spread 0.18 (so the threshold in uCloud sets the share of sky that is cloud)
function cloudTexture(N = 256) {
  const rnd = mulberry(1997);
  const octaves = [3, 6, 12, 24];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const data = new Uint8Array(N * N * 2);
  const v = new Float32Array(N * N);
  for (let ch = 0; ch < 2; ch++) {
    const grads = octaves.map((p) => Float32Array.from({ length: p * p }, () => rnd() * Math.PI * 2));
    let s1 = 0, s2 = 0;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        let sum = 0, amp = 1;
        octaves.forEach((p, o) => {
          const x = (i / N) * p, y = (j / N) * p;
          const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
          const g = (cx, cy, dx, dy) => { const a = grads[o][(cy % p) * p + (cx % p)]; return Math.cos(a) * dx + Math.sin(a) * dy; };
          const u = fade(fx), w = fade(fy);
          const n0 = g(x0, y0, fx, fy) * (1 - u) + g(x0 + 1, y0, fx - 1, fy) * u;
          const n1 = g(x0, y0 + 1, fx, fy - 1) * (1 - u) + g(x0 + 1, y0 + 1, fx - 1, fy - 1) * u;
          sum += amp * (n0 * (1 - w) + n1 * w);
          amp *= 0.5;
        });
        v[j * N + i] = sum;
        s1 += sum; s2 += sum * sum;
      }
    }
    const mean = s1 / (N * N), sd = Math.sqrt(s2 / (N * N) - mean * mean);
    for (let k = 0; k < N * N; k++) data[k * 2 + ch] = Math.round(THREE.MathUtils.clamp(0.5 + ((v[k] - mean) / sd) * 0.18, 0, 1) * 255);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
