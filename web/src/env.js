// The environment light's picture (assets/hdri/env_1k_nosun.hdr, blender/sky_bake.py) for three's PMREMGenerator. It
// comes as a lossless WebP of the same bytes (tools/first_textures.py: 0.44 MB, where the .hdr is 1.0 MB gzipped), read
// back on a canvas; the .hdr itself where there is no fresh copy or the browser fails at it.
import * as THREE from 'three';
import { versioned, FIRST_COPIES } from './util.js';
import { fitEnv, TILE, LEVEL } from './envfit.js';

const HDR = 'assets/hdri/env_1k_nosun.hdr';

async function picture(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const src = URL.createObjectURL(await r.blob());
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, c.width, c.height);
  } finally { URL.revokeObjectURL(src); }
}

// {width, height, data: half floats} of the WebP's pixels: red, green, blue in its upper half, the exponent they share
// in the lower (exp0 + grey / step: rounded, so that a browser that stirs a canvas's last bits leaves it as it is);
// the same numbers as three's RGBELoader makes of the .hdr. Throws where they are not the picture's (a browser that gives
// random or white pixels against fingerprinting): the .hdr then
export function fromRgbe({ width, height, data }, [exp0, step]) {
  const n = width * (height >> 1), out = new Uint16Array(n * 4), one = THREE.DataUtils.toHalfFloat(1), half = [];
  for (let i = 0, p = 0, q = n * 4; i < n; i++, p += 4, q += 4) {
    const k = Math.round(data[q] / step);
    if (k * step > 255 || Math.abs(data[q] - k * step) > 3) throw new Error('the canvas does not give its pixels back');
    const h = half[k] ??= Uint16Array.from({ length: 256 }, (_, v) => THREE.DataUtils.toHalfFloat(Math.min(v * (2 ** (exp0 + k - 128) / 255), 65504)));
    out[p] = h[data[p]];
    out[p + 1] = h[data[p + 1]];
    out[p + 2] = h[data[p + 2]];
    out[p + 3] = one;
  }
  return { width, height: height >> 1, data: out };
}

export async function loadEnv() {
  const c = FIRST_COPIES[HDR];
  if (c) {
    try {
      const { width, height, data } = fromRgbe(await picture(versioned(c.copy)), c.exp);
      const t = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
      t.colorSpace = THREE.LinearSRGBColorSpace;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.flipY = true;
      t.needsUpdate = true;
      return t;
    } catch (e) { console.warn('the environment light from its .hdr:', e?.message ?? e); }
  }
  const { RGBELoader } = await import('three/addons/loaders/RGBELoader.js');
  return new RGBELoader().loadAsync(versioned(HDR));
}

// fitEnv's nine numbers (envfit.js) of the map PMREMGenerator made, or null where the browser does not give its texels back
export function readEnv(renderer, rt) {
  try {
    const W = TILE * 3, H = TILE * 2, half = new Uint16Array(W * H * 4);
    // (the level's place in the map, as bilinearCubeUV finds it: the map is four of its largest faces high, then the small ones')
    renderer.readRenderTargetPixels(rt, LEVEL * W, rt.height - 4 * TILE, W, H, half);
    const { sh, worst } = fitEnv(Float32Array.from(half, THREE.DataUtils.fromHalfFloat));
    if (worst < 0.05 && sh[0].lengthSq() + sh[8].lengthSq() > 0) return sh;
    console.warn('the environment light as nine numbers does not fit:', worst);
  } catch (e) { console.warn('the environment light as nine numbers:', e?.message ?? e); }
  return null;
}
