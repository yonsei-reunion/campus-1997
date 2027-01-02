// Terrain (near: 5 m heightfield with PBR splat shader; far: 100 m ring with Seoul mountains)
// and the sky dome.  World frame: X = east, Y = up, Z = -north.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadTex, imageTexture, pcss, upload, packTextures, patchShader, swapGlsl, firstUrl, laterFull } from './materials.js';
import { MOBILE, mulberry, placeMatrix, versioned } from './util.js';
import { ATMOS, ATMOS_GLSL, SKY_DRIFT } from './materials.js';
import { LITTER_GLSL, litterMagnolias } from './litter.js';

// Paving of another kind than the campus's red interlocking pavers (issue #85): ground_dry.png's G and B say where
// (tools/build_campus.py, coverage at 1 m cut at one half as sharp as the screen allows), campus.json pave.ang the
// long side's direction of each. Blocks in running bond, drawn here: no texture, a few operations where they lie.
//  - G only: 상뜰's dark grey rectangular blocks, 20 x 10 cm, rows across its walks (reference/대우관_2024_정면과_상뜰.jpg)
//  - B only: red clay bricks, 20 x 10 cm, rows across the eagle's walks (2011 roadview); G and B: the same a quarter
//    turned (its east and west walks)
// kc: the colour, kn: the tangent normal (x east, y north) of the bevelled stones; returns how much of the pixel is
// of the kind (0 at the edge to the ordinary paving). kfw, pfw: fwidth of k and of p, taken outside the branch it is
// called from (derivatives are undefined in a branch some pixels of a quad do not take).
const PAVE_GLSL = `
  float paveKind(vec2 p, vec2 k, vec2 kfw, float pfw, float macro, out vec3 kc, out vec3 kn) {
    vec2 kw = max(kfw * 0.75, vec2(0.002));
    vec2 ks = smoothstep(0.5 - kw, 0.5 + kw, k);
    float brick = step(0.5, k.y);
    float a = mix(uPaveAng.x, uPaveAng.y + step(0.5, k.x) * 1.5707963, brick);
    vec2 sz = vec2(0.2, 0.1);
    float c = cos(a), s = sin(a);
    vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);           // q.x along the long side
    float row = floor(q.y / sz.y);
    q.x += mod(row, 2.0) * 0.5 * sz.x;                               // half bond
    vec2 cell = vec2(floor(q.x / sz.x), row);
    vec2 f = q - cell * sz;
    vec2 e = min(f, sz - f);                                         // metres to the joints either way
    vec2 fw = vec2(pfw);
    float fade = 1.0 - smoothstep(0.006, 0.03, pfw);                 // (far off: the joints' average shade)
    vec2 jm2 = 1.0 - smoothstep(vec2(0.003), vec2(0.003) + fw * 1.5, e);
    float jm = max(jm2.x, jm2.y) * fade;
    float h = hash12(cell + a * 17.0), h2 = hash12(cell.yx * 1.31 + 7.0);
    vec3 grey = vec3(0.058, 0.06, 0.066) * (0.8 + 0.45 * h) + vec3(0.025, 0.02, 0.016) * step(0.92, h2);
    vec3 red = mix(vec3(0.34, 0.15, 0.115), vec3(0.42, 0.22, 0.17), h2) * (0.78 + 0.4 * h);
    kc = mix(grey, red, brick) * mix(1.06, 0.86, smoothstep(0.4, 0.75, macro));
    kc = mix(kc * (1.0 - 0.07 * (1.0 - fade)), vec3(0.045, 0.043, 0.04), jm);
    // the stones' bevelled edges lean away from their middles
    vec2 bev = (1.0 - smoothstep(vec2(0.0), vec2(0.009), e)) * sign(f - sz * 0.5) * 0.55 * fade;
    kn = vec3(c * bev.x - s * bev.y, s * bev.x + c * bev.y, 1.0);
    return mix(ks.x, ks.y, brick);
  }`;

// The heights are above sea level (tools/datum.py, reference/고증/2.8.1).  Until 2026-11-15 the ground lay on
// a plane tilted against it (the 1997 photos' block: 0.052 + 0.522 x/100 + 0.248 y/100 m, inside the fine grids; fading
// to nothing 1.6 km outside them).  What a height on that plane decided is still decided there, so that it stays as
// it was: where the far hills turn to forest and where the city's blocks stand (their random draws), the town's tint
export function oldTilt(x, y) {
  const xc = Math.min(Math.max(x, -800), 800), yc = Math.min(Math.max(y, -1200), 1280);
  const t = Math.min(Math.hypot(x - xc, y - yc) / 1600, 1);
  return (0.052 + 0.522 * xc / 100 + 0.248 * yc / 100) * (1 - t * t * (3 - 2 * t));
}

export class Heightfield {
  constructor(data, half, step, n) {
    Object.assign(this, { data, half, step, n });
    this.ext = null;
    this.patches = [];
  }
  // a patch of the same 5 m ground past the grid's south edge (campus.json terrain.south, tools/sinchon_rotary.py:
  // 신촌 로터리), its top row the grid's bottom row; height() reads it there, the shaders that sample the grid do not.
  // north: past the north edge (terrain.north, tools/muak.py: 무악학사 · 북문), its bottom row the grid's top row.
  // ext stays the south one (bakedshadow.js reads it)
  setPatch(data, S, north = false) {
    const e = { data, ...S, x1: S.x0 + (S.nx - 1) * S.step, y1: S.y0 + (S.ny - 1) * S.step, north };
    this.patches.push(e);
    if (!north && !this.ext) this.ext = e;
    return e;
  }
  patchAt(x, y) {
    for (const e of this.patches) {
      if (x < e.x0 || x > e.x1) continue;
      if (e.north ? y > e.y0 && y <= e.y1 : y < e.y1) return e;
    }
    return null;
  }
  inPatch(x, y) {
    return !!this.patchAt(x, y);
  }
  // x = east, y = north (campus frame)
  height(x, y) {
    const e = this.patchAt(x, y);
    if (e) {
      const fx = Math.min(Math.max((x - e.x0) / e.step, 0), e.nx - 1.001), fy = Math.min(Math.max((y - e.y0) / e.step, 0), e.ny - 1.001);
      const i = fx | 0, j = fy | 0, ax = fx - i, ay = fy - j, d = e.data, n = e.nx;
      return d[j * n + i] * (1 - ax) * (1 - ay) + d[j * n + i + 1] * ax * (1 - ay) + d[(j + 1) * n + i] * (1 - ax) * ay + d[(j + 1) * n + i + 1] * ax * ay;
    }
    const { half, step, n, data } = this;
    let fx = (x + half) / step, fy = (y + half) / step;
    fx = Math.min(Math.max(fx, 0), n - 1.001);
    fy = Math.min(Math.max(fy, 0), n - 1.001);
    const i = fx | 0, j = fy | 0, ax = fx - i, ay = fy - j;
    const a = data[j * n + i], b = data[j * n + i + 1], c = data[(j + 1) * n + i], d = data[(j + 1) * n + i + 1];
    return a * (1 - ax) * (1 - ay) + b * ax * (1 - ay) + c * (1 - ax) * ay + d * ax * ay;
  }
}

// The height of the ground's own mesh at (x, y): the grid's and the patches' triangles (split along (i+1, j)-(i, j+1),
// as gridGeometry and makeSouthTerrain lay them), what a ray straight down would hit on them; null off the grid and the
// patches. height() above is bilinear, a few cm off it inside a cell. main.js groundAt asks this instead of casting a
// ray at the terrain's 300 k triangles tens of thousands of times while the page loads.
export function meshHeight(hf, x, y) {
  const e = hf.patchAt(x, y);
  let fx, fy, n, d;
  if (e) {
    fx = (x - e.x0) / e.step; fy = (y - e.y0) / e.step; n = e.nx; d = e.data;
    if (fx < 0 || fy < 0 || fx > e.nx - 1 || fy > e.ny - 1) return null;
    fx = Math.min(fx, e.nx - 1.000001); fy = Math.min(fy, e.ny - 1.000001);
  } else {
    fx = (x + hf.half) / hf.step; fy = (y + hf.half) / hf.step; n = hf.n; d = hf.data;
    if (fx < 0 || fy < 0 || fx > n - 1 || fy > n - 1) return null;
    fx = Math.min(fx, n - 1.000001); fy = Math.min(fy, n - 1.000001);
  }
  const i = fx | 0, j = fy | 0, ax = fx - i, ay = fy - j;
  const a = d[j * n + i], b = d[j * n + i + 1], c = d[(j + 1) * n + i], dd = d[(j + 1) * n + i + 1];
  return ax + ay <= 1 ? a + (b - a) * ax + (c - a) * ay : dd + (c - dd) * (1 - ax) + (b - dd) * (1 - ay);
}

// What the far ring's vertex colours cannot hold, drawn by the pixel: the bare rock of 북한산 and 인왕산 and the roofs and
// lanes of the town between the hills. cover: x how much of the ground is wood, y how rocky it is there.
const TOWN_MEAN = 'vec3(0.2, 0.195, 0.19)';     // (roofs and streets seen from afar, linear)
export const TOWN_GLSL = /* glsl */`
float farHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float farNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(farHash(i), farHash(i + vec2(1.0, 0.0)), f.x), mix(farHash(i + vec2(0.0, 1.0)), farHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// low houses wall to wall at campus point p (m) and height y, px metres of ground to a pixel: blocks turned their own way between
// streets, in each the roofs of single houses (grey slabs, a fifth of them red-brown tiles, a few green or blue) with
// the lanes' shade between. No house of it is one that stood there. It averages to the plain colour it replaces.
vec3 farTown(vec2 p, float px, float y) {
  const vec3 MEAN = ${TOWN_MEAN};
  // (from a walker's eye it stays plain: roofs painted on the ground are for the views from the air)
  float up = smoothstep(12.0, 45.0, cameraPosition.y - y);
  float fine = up * (1.0 - smoothstep(2.0, 9.0, px)), mid = up * (1.0 - smoothstep(20.0, 70.0, px));
  if (mid <= 0.0) return MEAN;
  vec2 w = p + 18.0 * vec2(farNoise(p / 90.0), farNoise(p / 90.0 + 40.0));       // (no street quite straight)
  vec2 b = floor(w / vec2(96.0, 78.0)), q = w - (b + 0.5) * vec2(96.0, 78.0);
  float a = (farHash(b) - 0.5) * 0.9, tone = farHash(b + 7.0);
  vec2 e = vec2(48.0, 39.0) - abs(q);
  float street = 1.0 - smoothstep(2.5, 4.5, min(e.x, e.y));
  q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
  vec2 s = q / vec2(11.5, 9.5);
  s.x += 0.5 * mod(floor(s.y), 2.0);
  vec2 c = floor(s), f = (fract(s) - 0.5) * vec2(11.5, 9.5);
  float h = farHash(c + b * 31.0), h2 = farHash(c + b * 31.0 + 11.0);
  f += (vec2(h2, h) - 0.5) * 2.4;
  vec2 g = vec2(4.9, 4.0) - vec2(h, h2) * 1.9 - abs(f);                          // inside the house's walls
  float roof = smoothstep(-0.4, 0.4, min(g.x, g.y));
  float gap = step(0.9, farHash(c * 1.7 + b * 13.0));                            // (a yard, a tree, a wider lane)
  roof *= 1.0 - gap;
  vec3 col = mix(vec3(0.16), vec3(0.46, 0.45, 0.42), h2 * h2);
  if (h < 0.17 + 0.1 * tone) col = mix(vec3(0.17, 0.1, 0.08), vec3(0.27, 0.15, 0.115), h2);
  else if (h < 0.3) col = vec3(0.13, 0.2, 0.155);
  else if (h < 0.32) col = vec3(0.15, 0.2, 0.28);
  col = mix(gap > 0.5 ? vec3(0.09, 0.13, 0.06) : vec3(0.1, 0.1, 0.105), col, roof);
  col = mix(MEAN * (0.72 + 0.56 * tone), col, fine);
  return mix(MEAN, mix(col, vec3(0.2, 0.2, 0.205), street * 0.9), mid);
}`;

// (the far ring's second hole: the patch's rectangle, x0 y0 x1 y1)
const inRect = (r, x0, y0, x1, y1) => !!r && (Array.isArray(r[0]) ? r.some((q) => inRect(q, x0, y0, x1, y1)) : x0 >= r[0] && x1 <= r[2] && y0 >= r[1] && y1 <= r[3]);

function gridGeometry(hf, { skirt = 0, hole = 0, hole2 = null, colorFn = null } = {}) {
  const { n, half, step, data } = hf;
  const pos = [], idx = [], col = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = -half + i * step, y = -half + j * step;
      const h = data[j * n + i];
      pos.push(x, h, -y);
      if (colorFn) col.push(...colorFn(x, y, h, i, j));
    }
  }
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      if (hole) {
        const x0 = -half + i * step, y0 = -half + j * step;
        if (x0 >= -hole && x0 + step <= hole && y0 >= -hole && y0 + step <= hole) continue;
        if (inRect(hole2, x0, y0, x0 + step, y0 + step)) continue;
      }
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  if (skirt) {
    // vertical skirt around the border hides cracks against the far ring
    const base = pos.length / 3;
    const ring = [];
    for (let i = 0; i < n; i++) ring.push(i);                       // south edge
    for (let j = 1; j < n; j++) ring.push(j * n + n - 1);           // east
    for (let i = n - 2; i >= 0; i--) ring.push((n - 1) * n + i);    // north
    for (let j = n - 2; j > 0; j--) ring.push(j * n);               // west
    ring.forEach((v) => {
      pos.push(pos[v * 3], pos[v * 3 + 1] - skirt, pos[v * 3 + 2]);
      if (colorFn) col.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]);
    });
    for (let k = 0; k < ring.length; k++) {
      const a = ring[k], b = ring[(k + 1) % ring.length];
      const a2 = base + k, b2 = base + (k + 1) % ring.length;
      idx.push(a, a2, b, b, a2, b2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (colorFn) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A ground mesh drawn in tiles, so that three leaves out the ones out of view: the near grid's 207 k triangles went
// to the GPU whole every frame, of which a walker's view holds 14 - 51 %. Each tile is a mesh of its own triangles
// over the mesh's own vertex buffers (no second copy on the GPU), with its own box and sphere (three's own would be
// the whole grid's). The mesh itself (the walker's rays, the BVH, the sun bake's walked surface) is no longer drawn:
// the BVH puts its index in another order (player.js bvhInWorker), the tiles' are their own.
//   cellOf(v): the grid cell [i, j] of vertex v, or null for a vertex off the grid (a skirt's lower edge);
//   nx, ny: cells across and up; cells: a tile's side in cells
export function tiled(mesh, cellOf, nx, ny, cells = 64) {
  const g = mesh.geometry, pos = g.attributes.position, src = g.index.array;
  const tx = Math.ceil(nx / cells), ty = Math.ceil(ny / cells);
  const lists = Array.from({ length: tx * ty }, () => []);
  for (let t = 0; t < src.length; t += 3) {
    let i = Infinity, j = Infinity;                     // (a triangle's cell: its vertices' lowest column and row)
    for (let k = 0; k < 3; k++) {
      const c = cellOf(src[t + k]);
      if (c) { i = Math.min(i, c[0]); j = Math.min(j, c[1]); }
    }
    lists[Math.min(ty - 1, Math.floor(j / cells)) * tx + Math.min(tx - 1, Math.floor(i / cells))].push(src[t], src[t + 1], src[t + 2]);
  }
  const group = new THREE.Group();
  group.name = mesh.name;
  const v = new THREE.Vector3();
  for (const list of lists) {
    if (!list.length) continue;
    const tg = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) tg.setAttribute(name, a);
    tg.setIndex(new THREE.BufferAttribute(pos.count > 65535 ? new Uint32Array(list) : new Uint16Array(list), 1));
    const box = new THREE.Box3();
    for (const k of list) box.expandByPoint(v.fromBufferAttribute(pos, k));
    tg.boundingBox = box;
    tg.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const tile = new THREE.Mesh(tg, mesh.material);
    tile.name = mesh.name;
    tile.receiveShadow = mesh.receiveShadow;
    tile.castShadow = mesh.castShadow;
    group.add(tile);
  }
  return group;
}
// (the near grid's: its vertices row by row, hf.n a side, then the skirt's)
export const nearTiles = (mesh, hf) => tiled(mesh, (v) => (v < hf.n * hf.n ? [v % hf.n, (v / hf.n) | 0] : null), hf.n - 1, hf.n - 1);
// (the far ring's, 3.2 km a side: a view holds a few of the 25; the patches', their skirt after the grid as the near one's)
export const farTiles = (mesh, hf) => tiled(mesh, (v) => [v % hf.n, (v / hf.n) | 0], hf.n - 1, hf.n - 1, 32);
export const patchTiles = (mesh, e) => tiled(mesh, (v) => (v < e.nx * e.ny ? [v % e.nx, (v / e.nx) | 0] : null), e.nx - 1, e.ny - 1, 32);

// The patch south of the grid (Heightfield.setPatch): the same triangles (split along (i+1, j)-(i, j+1)) in the near
// terrain's material, a skirt down its outer edges; its top row is the grid's bottom row, so no seam (the north patch:
// its bottom row the grid's top row)
export function makeSouthTerrain(hf, material, e = hf.ext) {
  const pos = [], idx = [];
  for (let j = 0; j < e.ny; j++) for (let i = 0; i < e.nx; i++) pos.push(e.x0 + i * e.step, e.data[j * e.nx + i], -(e.y0 + j * e.step));
  for (let j = 0; j < e.ny - 1; j++) for (let i = 0; i < e.nx - 1; i++) {
    const a = j * e.nx + i, b = a + 1, c = a + e.nx, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const ring = [];
  if (e.north) {
    for (let j = 0; j < e.ny - 1; j++) ring.push(j * e.nx);                  // west, south to north
    for (let i = 0; i < e.nx; i++) ring.push((e.ny - 1) * e.nx + i);         // north
    for (let j = e.ny - 2; j >= 0; j--) ring.push(j * e.nx + e.nx - 1);      // east, north to south
  } else {
    for (let j = e.ny - 1; j > 0; j--) ring.push(j * e.nx);                  // west, north to south
    for (let i = 0; i < e.nx; i++) ring.push(i);                             // south
    for (let j = 1; j < e.ny; j++) ring.push(j * e.nx + e.nx - 1);           // east
  }
  const base = pos.length / 3;
  for (const v of ring) pos.push(pos[v * 3], pos[v * 3 + 1] - 40, pos[v * 3 + 2]);
  for (let k = 0; k < ring.length - 1; k++) {
    const a = ring[k], b = ring[k + 1], a2 = base + k, b2 = base + k + 1;
    idx.push(a, a2, b, b, a2, b2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  mesh.name = e.north ? 'terrain_north' : 'terrain_south';
  return mesh;
}

// The ground's tiled textures, six packed in three (materials.js packTextures): the near terrain's shader read 18
// textures on the desktop and 17 on phones, more than the 16 every WebGL2 device has (there the ground may not be
// drawn at all); now 15 and 14. Of the normal maps only the slope (x, y) is read, of the lawn only its brightness:
//  - gdN: the lawn's normal (x, y) and the raked dirt's (z, w), both tiled every 4 m: one read for both
//  - apN: the asphalt's normal (x, y) and the pavers' (z, w)
//  - gfD: the forest floor's colour (rgb, sRGB) and the lawn's linear luminance (a; its green channel was read as a
//    noise before: the two agree to within 0.03, linear means 0.24 and 0.25)
// The library's lawn, dirt, asphalt and pavers keep the source images on the GPU, so the packs are memory on top: the
// normals at half the size (1024 px, phones 512: a 4 mm texel on the lawn, a little blur at one's feet), 28 MB on the
// desktop and 3 MB on phones with their mipmaps (the forest floor's own map, 6 MB, is let go).
// Shared with the grass blades (grass.js) and the verge (verge.js).
let packs = null;
export function groundPacks() {
  if (packs) return packs;
  const P = 'assets/textures/pbr/';
  const T = (n, srgb = true) => loadTex(P + n, { srgb });
  const xy2 = 'return vec4(tex0(uv).xy, tex1(uv).xy);';
  packs = {
    gdN: packTextures([T('leafy_grass/nor.jpg', false), T('raked_dirt/nor.jpg', false)], xy2, { scale: 0.5 }),
    apN: packTextures([T('asphalt_02/nor.jpg', false), T('patterned_concrete_pavers/nor.jpg', false)], xy2, { scale: 0.5 }),
    gfD: packTextures([T('forest_ground_04/diff.jpg'), T('leafy_grass/diff.jpg')],
      'return vec4(tex0(uv).rgb, dot(tex1(uv).rgb, vec3(0.299, 0.587, 0.114)));', { srgb: true }),
  };
  return packs;
}

// the rotary island's bed (campus.json town.island.bed: [outer radius, what grows there] from the middle out): the
// radii the dark band starts at, the white flowers start at and end at (the dark band's end where no white band
// follows it); none (zeros) without the dark band
function islandBed(bed) {
  const i = bed ? bed.findIndex((b) => b[1] === 'dark') : -1;
  if (i < 1) return [0, 0, 0];
  return [bed[i - 1][0], bed[i][0], bed[i + 1]?.[1] === 'white' ? bed[i + 1][0] : bed[i][0]];
}

// the subway's stairwells as the ground's holes (makeNearTerrain uPit*): from campus.json town.entrances [x, y, the long
// side's way, length, width, ...]: the hole runs from the open end (the top step's edge) to the middle of the wall at
// the closed end, and to the middle of each side wall (the walls are 0.2 m, blender/town.py entrances)
const PITS = 8;
function pitUniforms(ents) {
  const A = [], B = [];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < PITS; i++) {
    const e = ents[i];
    if (!e) { A.push(new THREE.Vector4(0, 0, 1, 0)); B.push(new THREE.Vector2(-1, -1)); continue; }
    const [x, y, ang, L, W] = e, c = Math.cos(ang), s = Math.sin(ang);
    A.push(new THREE.Vector4(x + 0.05 * c, y + 0.05 * s, c, s));
    B.push(new THREE.Vector2(L / 2 - 0.05, W / 2 - 0.1));
    const r = Math.hypot(L, W) / 2 + 0.5;
    x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r);
  }
  if (ents.length > PITS) console.warn('terrain: more stairwells than uPit holds', ents.length);
  return { uPitA: { value: A }, uPitB: { value: B }, uPitBox: { value: new THREE.Vector4(x0, y0, x1, y1) } };
}

// Where houses stood in 1997 on the near ground inside the ground map (campus.json houses97, tools/yeonhui97.py: read off
// the July 1997 air photos): a small map of the box round the rings, a texel every 5 m (the grid's own step), full
// inside the rings and outside their holes. The vertex shader reads it, so the ground's fragment shader has no texture
// more; not a vertex attribute, as the patches, the drapes and the kerbs' lawn draw in this material too, and a mesh
// without the attribute reads whatever value the last program left there (a grey patch on the bank by 광복관)
const HOUSE_STEP = 5;
function townShare(H) {
  if (!H) return { uHouses: { value: new THREE.Vector4(1, 1, 0, 0) }, uHouseMap: { value: null } };
  const xs = H.rings.flat().map((q) => q[0]), ys = H.rings.flat().map((q) => q[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  const w = Math.ceil((x1 - x0) / HOUSE_STEP) + 1, h = Math.ceil((y1 - y0) / HOUSE_STEP) + 1, a = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i * HOUSE_STEP, y = y0 + j * HOUSE_STEP;
    if (inRings(H.rings, x, y) && !inRings(H.holes, x, y)) a[j * w + i] = 255;
  }
  const t = new THREE.DataTexture(a, w, h, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return { uHouses: { value: new THREE.Vector4(x0, y0, x1, y1) }, uHouseMap: { value: t } };
}

export function makeNearTerrain(hf, campus, lib) {
  const g = gridGeometry(hf, { skirt: 40 });
  const S = campus.splat;
  const P = 'assets/textures/pbr/';
  const T = (n, srgb = true) => loadTex(P + n, { srgb });
  const { gdN, apN, gfD } = groundPacks();
  const uniforms = {
    uSplat: { value: loadTex('assets/textures/ground_splat.png', { srgb: false, repeat: false, mobileMax: 2048 , share: true }) },
    uPaveAng: { value: new THREE.Vector2(...(campus.pave?.ang ?? [0, 0])) },
    uRect: { value: new THREE.Vector4(S.x0, S.y0, S.x1, S.y1) },
    ...townShare(campus.houses97),
    // 신촌 로터리's own map past the campus's (tools/sinchon_rotary.py town_splat): R asphalt, G paving (B: the subway's
    // stairwells, not read: uPit below cuts them out), the rest of its rectangle the ground's own (the round island's lawn)
    uTSplat: { value: campus.tsplat ? loadTex('assets/textures/ground_splat_town.png', { srgb: false, repeat: false , share: true }) : null },
    uTRect: { value: campus.tsplat ? new THREE.Vector4(campus.tsplat.x0, campus.tsplat.y0, campus.tsplat.x1, campus.tsplat.y1) : new THREE.Vector4(0, 0, -1, -1) },
    // 무악학사 · 북문's map (tools/muak.py pack): beside the town's in the same texture; uTAtlas: the town's width and
    // height in it, the north map's left edge, width and height (fractions)
    uNRect: { value: campus.tsplat?.north ? new THREE.Vector4(...campus.tsplat.north) : new THREE.Vector4(0, 0, -1, -1) },
    uTAtlas: { value: new THREE.Vector4(...(campus.tsplat?.atlas?.slice(0, 2) ?? [1, 1]), ...(campus.tsplat?.atlas?.slice(2, 4) ?? [0, 1])) },
    uNAtlasH: { value: campus.tsplat?.atlas?.[4] ?? 1 },
    // 동문 둘레's map (tools/dongmun.py pack): beside the north map in the same texture; uEAtlas: its left edge, width
    // and height in it (fractions)
    uERect: { value: campus.tsplat?.east ? new THREE.Vector4(...campus.tsplat.east) : new THREE.Vector4(0, 0, -1, -1) },
    uEAtlas: { value: new THREE.Vector3(...(campus.tsplat?.atlas?.slice(5, 8) ?? [0, 1, 1])) },
    // 서문 밖 골목 · 성산로 서쪽's map (tools/seomunway97.py pack): under the east map in the same texture; uWAt: its left and
    // top edges, width and height in it (fractions)
    uWRect: { value: campus.tsplat?.west ? new THREE.Vector4(...campus.tsplat.west) : new THREE.Vector4(0, 0, -1, -1) },
    uWAt: { value: new THREE.Vector4(...(campus.tsplat?.west_at ?? [0, 0, 1, 1])) },
    // the subway's stairwells (campus.json town.entrances; blender/town.py entrances builds the flights under them): the
    // ground over each is cut out, the hole's rectangle in its own frame [middle x, y, cos, sin] and [half length, half
    // width]; uPitBox: the rectangle round them all (the test is skipped outside it)
    ...pitUniforms(campus.town?.entrances ?? []),
    // the rotary's round island (campus.json town.island, tools/sinchon_rotary.py BED): its middle, and the radii
    // its bed's dark band and white flowers lie between (inner dark, dark | white, outer white)
    uIsland: { value: new THREE.Vector2(...(campus.town?.island?.c ?? [0, 0])) },
    uBed: { value: new THREE.Vector3(...islandBed(campus.town?.island?.bed)) },
    aD: { value: T('asphalt_02/diff.jpg') }, pD: { value: T('patterned_concrete_pavers/diff.jpg') },
    dD: { value: T('raked_dirt/diff.jpg') },
    gdN: { value: gdN }, apN: { value: apN }, gfD: { value: gfD },
    uGrass: lib.uniforms.uGrass,
    // the month's fallen leaves (litter.js): shared with 백양로's road materials, over the same rectangle
    uLeaf: lib.uniforms.uLeaf, uPacked: lib.uniforms.uPacked, uLitter: lib.uniforms.uLitter, uLeafRect: lib.uniforms.uLeafRect, uFall: lib.uniforms.uFall,
    uMag: lib.uniforms.uMag, uMagFall: lib.uniforms.uMagFall,           // (April's magnolia petals)
  };
  uniforms.uLeafRect.value.set(S.x0, S.y0, S.x1, S.y1);
  litterMagnolias(lib.uniforms, campus.trees);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uHouses;\nuniform sampler2D uHouseMap;\nvarying vec3 vWPos;\nvarying vec3 vWNrm;\nvarying float vTown;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWNrm = normalize(mat3(modelMatrix) * objectNormal);
        vec2 hp = vec2(vWPos.x, -vWPos.z);
        vTown = 0.0;
        #ifndef VERGE_LAWN                                 // (백양로's lawn, far from them: verge.js)
        if (all(greaterThan(hp, uHouses.xy)) && all(lessThan(hp, uHouses.zw)))
          vTown = textureLod(uHouseMap, ((hp - uHouses.xy) / ${HOUSE_STEP.toFixed(1)} + 0.5) / vec2(textureSize(uHouseMap, 0)), 0.0).r;
        #endif
        `);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; varying vec3 vWNrm; varying float vTown;
        uniform sampler2D uSplat, aD, pD, dD, gdN, apN, gfD, uTSplat;
        uniform vec4 uRect, uTRect, uNRect, uERect, uWRect, uWAt, uTAtlas; uniform float uNAtlasH; uniform vec3 uEAtlas; uniform vec3 uGrass; uniform vec2 uPaveAng;
        uniform vec2 uIsland; uniform vec3 uBed;
        uniform vec4 uPitA[${PITS}]; uniform vec2 uPitB[${PITS}]; uniform vec4 uPitBox;
        vec3 gTN; float gRough;
        float gSky = 1.0;                                 // how much of the sky's light the ground here gets
        float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        ${PAVE_GLSL}
        ${TOWN_GLSL}
        ${LITTER_GLSL}`)
      .replace('#include <map_fragment>', `
        vec2 wp = vec2(vWPos.x, -vWPos.z);                 // campus x=east, y=north
        // Only what covers the pixel is read: each map in its own rectangle, a ground's textures where there is any of
        // it. The ground fills half a phone's screen, and with all of them read everywhere it was most of what the
        // frame cost there (docs/tech/성능.md 「폰의 후처리와 땅이 읽는 텍스처」). Derivatives are undefined in a branch, so they are taken here
        vec2 dwx = dFdx(wp), dwy = dFdy(wp);
        vec2 suv = vec2((wp.x - uRect.x) / (uRect.z - uRect.x), (uRect.w - wp.y) / (uRect.w - uRect.y));
        float inside = step(0.0, suv.x) * step(suv.x, 1.0) * step(0.0, suv.y) * step(suv.y, 1.0);
        if (wp.x > uPitBox.x && wp.x < uPitBox.z && wp.y > uPitBox.y && wp.y < uPitBox.w) {
          for (int i = 0; i < ${PITS}; i++) {              // (the subway's stairwells: no ground over the flights)
            vec2 pd = wp - uPitA[i].xy;
            if (abs(dot(pd, uPitA[i].zw)) < uPitB[i].x && abs(dot(pd, vec2(-uPitA[i].w, uPitA[i].z))) < uPitB[i].y) discard;
          }
        }
        vec3 sp = vec3(0.0);
        float insideT = 0.0, insideN = 0.0, insideE = 0.0, insideW = 0.0;
        #ifndef VERGE_LAWN                                // (백양로's lawn is all lawn, no map read: verge.js)
        if (inside > 0.0) {
          vec2 k = vec2(1.0, -1.0) / (uRect.zw - uRect.xy);
          sp = textureGrad(uSplat, suv, dwx * k, dwy * k).rgb;
        } else {
          vec2 tuv = vec2((wp.x - uTRect.x) / (uTRect.z - uTRect.x), (uTRect.w - wp.y) / (uTRect.w - uTRect.y));
          insideT = step(0.0, tuv.x) * step(tuv.x, 1.0) * step(0.0, tuv.y) * step(tuv.y, 1.0);
          vec2 nuv = vec2((wp.x - uNRect.x) / (uNRect.z - uNRect.x), (uNRect.w - wp.y) / (uNRect.w - uNRect.y));
          insideN = step(0.0, nuv.x) * step(nuv.x, 1.0) * step(0.0, nuv.y) * step(nuv.y, 1.0);
          vec2 euv = vec2((wp.x - uERect.x) / (uERect.z - uERect.x), (uERect.w - wp.y) / (uERect.w - uERect.y));
          insideE = step(0.0, euv.x) * step(euv.x, 1.0) * step(0.0, euv.y) * step(euv.y, 1.0);
          vec2 wuv = vec2((wp.x - uWRect.x) / (uWRect.z - uWRect.x), (uWRect.w - wp.y) / (uWRect.w - uWRect.y));
          insideW = step(0.0, wuv.x) * step(wuv.x, 1.0) * step(0.0, wuv.y) * step(wuv.y, 1.0);
          // (the four lie in one texture; where two overlap the east one is on top, then the north one)
          vec2 at = tuv * uTAtlas.xy, k = uTAtlas.xy / (uTRect.zw - uTRect.xy);
          if (insideN > 0.0) { at = vec2(uTAtlas.z + nuv.x * uTAtlas.w, nuv.y * uNAtlasH); k = vec2(uTAtlas.w, uNAtlasH) / (uNRect.zw - uNRect.xy); }
          if (insideE > 0.0) { at = vec2(uEAtlas.x + euv.x * uEAtlas.y, euv.y * uEAtlas.z); k = uEAtlas.yz / (uERect.zw - uERect.xy); }
          if (insideW > 0.0) { at = uWAt.xy + wuv * uWAt.zw; k = uWAt.zw / (uWRect.zw - uWRect.xy); }
          if (insideT + insideN + insideE + insideW > 0.0) {
            k.y = -k.y;
            sp = textureGrad(uTSplat, at, dwx * k, dwy * k).rgb;
            if (insideN + insideE + insideW == 0.0) sp.b = 0.0;
          }
        }
        #endif
        // the paving's edge: the map holds how much of each texel the asphalt and the paving cover (anti-aliased,
        // tools/build_campus.py splat_aa), so the edge is where that crosses one half: cut there as sharp as the
        // screen allows instead of blending grass into paving over a metre (the kerbs of curbs.js stand on it), and
        // the same between asphalt and paving
        float pv = sp.r + sp.g;
        float pvw = max(fwidth(pv) * 0.75, 0.002);
        float pvS = smoothstep(0.5 - pvw, 0.5 + pvw, pv);
        float ra = sp.r / max(pv, 1e-3);
        float raw = max(fwidth(ra) * 0.75, 0.002);
        float raS = smoothstep(0.5 - raw, 0.5 + raw, ra);
        sp.r = pvS * raS;
        sp.g = pvS * (1.0 - raS);
        // break up hard splat edges with a little texture-driven noise
        float macro = texture2D(dD, wp / 61.0).r;
        float n2 = texture2D(gfD, wp / 23.0).a;
        sp.b = clamp(sp.b + (macro - 0.45) * 0.25 * step(0.05, sp.b), 0.0, 1.0 - pvS);
        float wa = sp.r, wpv = sp.g, wd = sp.b;
        float wg = max(0.0, 1.0 - wa - wpv - wd);
        vec2 ug = wp / 4.0, ua = wp / 7.0, up = wp / 2.4, ud = wp / 4.0;
        float lum = wg > 0.0 ? textureGrad(gfD, ug, dwx / 4.0, dwy / 4.0).a : 0.0;
        vec3 grass = uGrass * (0.45 + 1.6 * lum) * mix(0.82, 1.15, macro) * mix(0.92, 1.06, n2);
        grass = mix(grass, grass * vec3(1.15, 1.05, 0.7), smoothstep(0.55, 0.75, macro) * 0.5);
        // asphalt: the 1997 photo's roads are even, so the texture's cracks and patches are toned down (issue #11:
        // the side road's apron next to 백양로's own asphalt mesh showed more of them)
        vec3 asph = vec3(0.0), pav = vec3(0.0), pavN = vec3(0.0, 0.0, 1.0);
        vec2 aN = vec2(0.0);
        if (wa > 0.0) {
          vec2 ax = dwx / 7.0, ay = dwy / 7.0;
          asph = mix(textureGrad(aD, ua, ax * 512.0, ay * 512.0).rgb, textureGrad(aD, ua, ax, ay).rgb, 0.55) * 0.85;     // (512: nine mips up)
          aN = textureGrad(apN, ua, ax, ay).xy * 2.0 - 1.0;
        }
        if (wpv > 0.0) {
          vec2 px = dwx / 2.4, py = dwy / 2.4;
          pav = textureGrad(pD, up, px, py).rgb * vec3(1.08, 0.94, 0.92);
          pavN.xy = textureGrad(apN, up, px, py).zw * 2.0 - 1.0;
        }
        // worn, dry lawn (the east lawn and the 화단섬 of the May 1997 photo): ground_dry.png in uLeaf's upper half (litter.js
        // MASK_GLSL), same rectangle, 1 m texels; R the dry lawn, G and B where the paving is of another kind (PAVE_GLSL),
        // A how open the sky is over it (tools/ground_sky.py: halls and crowns)
        vec3 dryK = vec3(0.0);
        if (inside > 0.0) {
          vec2 k = vec2(1.0, uPacked ? -0.5 : -1.0) / (uRect.zw - uRect.xy);
          vec4 dk = textureGrad(uLeaf, dryUV(suv), dwx * k, dwy * k);
          #ifndef VERGE_LAWN
          dryK = dk.rgb;
          #endif
          gSky = dk.a;
        }
        vec2 kfw = fwidth(dryK.gb);
        vec2 pfw2 = fwidth(wp);
        float pfw = max(pfw2.x, pfw2.y);
        if (wpv > 0.003 && dryK.g + dryK.b > 0.01) {
          vec3 kc, kn;
          float kw = paveKind(wp, dryK.gb, kfw, pfw, macro, kc, kn);
          pav = mix(pav, kc, kw);
          pavN = mix(pavN, kn, kw);
        }
        float forestMask = smoothstep(0.55, 0.7, sp.b) * (1.0 - smoothstep(0.85, 0.95, sp.b));
        vec3 dirt = vec3(0.0);
        if (wd > 0.0) {
          dirt = textureGrad(dD, ud, dwx / 4.0, dwy / 4.0).rgb;
          if (forestMask > 0.0) dirt = mix(dirt, textureGrad(gfD, wp / 5.0, dwx / 5.0, dwy / 5.0).rgb * 0.8, forestMask);
        }
        // dry lawn: the grass goes to straw, with patches of bare trodden earth where the macro noise is high
        float dry = dryK.r;
        if (dry > 0.003) {
          dry = clamp(dry * 1.5 - 0.25 + (macro - 0.5) * 0.9 + (n2 - 0.5) * 0.3, 0.0, 1.0);   // a ragged edge, green tufts
          vec3 straw = vec3(0.45, 0.37, 0.2) * (0.5 + 1.3 * lum) * mix(0.85, 1.12, n2);
          float patchy = macro + (n2 - 0.5) * 0.6 + (texture2D(dD, wp / 17.0).g - 0.45) * 0.5;
          float bare = smoothstep(0.38, 0.58, patchy) * smoothstep(0.3, 0.9, dry);
          vec3 earth = texture2D(dD, ud).rgb * vec3(1.05, 0.9, 0.74);
          vec3 worn = mix(mix(grass, straw, 0.65 + 0.3 * smoothstep(0.35, 0.6, n2)), earth, bare * 0.85);
          grass = mix(grass, worn, smoothstep(0.0, 0.6, dry));
        }
        vec3 albedo = grass * wg + asph * wa + pav * wpv + dirt * wd;
        // past the map's rectangle the near ground is the town round the campus on the low ground, as the far ring
        // paints it (makeFarTerrain), not a lawn; the hills stay green. A ragged edge 40 m wide towards the campus's
        // lawns and woods; none in the south, where the map ends in the town's own streets (tools/gate_town.py)
        vec2 outD = max(max(uRect.xy - wp, wp - uRect.zw), vec2(0.0));
        float town = max(smoothstep(0.0, 1.0, (max(outD.x, wp.y - uRect.w) + (macro - 0.5) * 30.0) / 40.0), step(wp.y, uRect.y))
          * (1.0 - smoothstep(66.0, 84.0, vWPos.y + 0.052 + 0.00522 * wp.x + 0.00248 * wp.y + (macro - 0.5) * 30.0));   // (oldTilt)
        town *= 1.0 - max(max(insideT, insideW), max(insideN, insideE));
        // inside the map: where the houses of 1997 stood (townShare), over the lawn only, so the lanes the map has stay;
        // from a walker's eye it stays the lawn it was (farTown's own rule, the same heights)
        if (vTown > 0.0) town = max(town, wg * smoothstep(0.3, 0.7, vTown + (macro - 0.5) * 0.6) * smoothstep(12.0, 45.0, cameraPosition.y - vWPos.y));
        if (town > 0.0) albedo = mix(albedo, farTown(wp, pfw, vWPos.y) * mix(0.92, 1.1, n2), town);
        // the island bed's dark band and white flowers (52158, May 1996; the pansies' yellow band is shrubs): rings
        // round its middle, their edges a touch uneven; dark leaves, then cream flowers over their leaves, speckled.
        // Only on the island (a branch the rest of the ground skips; its edge pixels weigh nothing)
        float dI = distance(wp, uIsland);
        float bw = max(fwidth(dI), 0.02);
        if (uBed.z > 0.0 && dI < uBed.z + 1.0) {
          vec2 dv = wp - uIsland;
          float rb = dI + 0.025 * sin(atan(dv.y, dv.x) * 31.0) + 0.02 * sin(atan(dv.y, dv.x) * 53.0 + 1.3);
          float bDark = smoothstep(uBed.x - bw, uBed.x + bw, rb) * (1.0 - smoothstep(uBed.y - bw, uBed.y + bw, rb));
          float bWhite = smoothstep(uBed.y - bw, uBed.y + bw, rb) * (1.0 - smoothstep(uBed.z - bw, uBed.z + bw, rb));
          // (the flowers in soft clumps among their leaves: the fine detail of two of the ground's tiled textures,
          // small, less their own blur)
          vec2 um = wp / 0.7, ud2 = wp / 0.5;
          float mot = (texture2D(gfD, um).a - texture2D(gfD, um, 4.0).a) + (texture2D(dD, ud2).g - texture2D(dD, ud2, 4.0).g);
          vec3 lv = grass * 0.7, cream = vec3(0.82, 0.81, 0.73) * mix(0.88, 1.06, n2);
          vec3 leaves = grass * vec3(0.42, 0.45, 0.4) * (1.0 + clamp(mot, -0.3, 0.3));
          vec3 petals = mix(lv, cream, smoothstep(-0.1, 0.06, mot));
          albedo = mix(albedo, leaves, bDark * wg);
          albedo = mix(albedo, petals, bWhite * wg);
        }
        // fallen leaves / petals of the month on top, flat: the ground's relief pressed down under them
        vec3 litCol;
        float litCov = litter(wp, wg, litCol);
        albedo = mix(albedo, litCol, litCov);
        diffuseColor.rgb *= albedo;
        // (only the normals' x and y are read below; the lawn's and the dirt's lie at the same 4 m tiling: one read)
        vec4 gdn = wg + wd > 0.0 ? textureGrad(gdN, ug, dwx / 4.0, dwy / 4.0) * 2.0 - 1.0 : vec4(0.0);
        gTN = vec3(gdn.xy * wg + aN * wa * 0.45 + gdn.zw * wd, 0.0) + pavN * wpv;
        gTN *= 1.0 - 0.75 * litCov;
        gRough = mix(0.98 * wg + 0.92 * wa + 0.85 * wpv + 1.0 * wd, 0.8, litCov);
      `)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      // (the sky's light only: the sun has its shadow map)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= gSky;\nreflectedLight.indirectSpecular *= gSky;')
      .replace('#include <normal_fragment_maps>', `
        vec3 nW = normalize(vWNrm + vec3(gTN.x, 0.0, -gTN.y) * 0.9);
        normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
      `);
  };
  pcss(m);
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.name = 'terrain_near';
  return mesh;
}

// Ground the 5 m grid cannot hold, drawn by meshes of their own in the near terrain's material, so they take the
// ground's shading where they lie (the splat's lawn, woods' floor and paving, the dry lawn, the fallen leaves, the
// baked sun shadow):
//  - the GLB meshes whose material is 'terrain_drape' (blender/landmarks/aud_cent.py aud_bank: the bank behind 대강당's
//    rubble wall, issue #84)
export function drapeTerrain(root, terrainMat) {
  const meshes = [];
  root.traverse((o) => {
    if (o.isMesh && o.material?.name === 'terrain_drape') { o.material = terrainMat; meshes.push(o); }
  });
  return meshes;
}

// the height of the highest of those meshes over (x, y), or -Infinity: the lawn's blades stand on them (grass.js
// drape), not buried in them (a bank's or a deck's raised lawn, 한글탑's foot)
export function drapeHeight(meshes) {
  const boxes = meshes.map((m) => {
    m.updateWorldMatrix(true, false);
    if (!m.geometry.boundsTree) m.geometry.computeBoundsTree?.();
    return new THREE.Box3().setFromObject(m);
  });
  const ray = new THREE.Raycaster(), o = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  ray.firstHitOnly = true;
  return (x, y) => {
    let best = -Infinity;
    for (let k = 0; k < meshes.length; k++) {
      const b = boxes[k];
      if (x < b.min.x || x > b.max.x || -y < b.min.z || -y > b.max.z) continue;
      ray.set(o.set(x, b.max.y + 1, -y), down);
      const h = ray.intersectObject(meshes[k], false)[0];
      if (h && h.point.y > best) best = h.point.y;
    }
    return best;
  };
}

//  - the lawn's raised edge along the kerbs (curbs.js, issue #86): where it reaches over paving (a narrow strip's far
//    side, a corner) it is cut away, so the paving there stays the ground's own; the paving's raised edge behind a
//    drive's kerb (aPave 1) the other way round: cut where it reaches over anything but the paving
export function groundLipCut(sh) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aPave;\nvarying float vPave;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPave = aPave;');
  sh.fragmentShader = swapGlsl(sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPave;'),
    'sp.g = pvS * (1.0 - raS);', 'sp.g = pvS * (1.0 - raS);\n if (vPave > 0.5 ? (pvS < 0.5 || raS > 0.5) : (pvS > 0.5)) discard;');
}

// low-frequency 0..1 noise over the far ring: where the woods start on the hills (terrain colour and canopy clumps)
const hillNoise = (x, y) => Math.sin(x * 0.013) * Math.cos(y * 0.011) * 0.5 + 0.5;

// (south: one patch's dict or a list of them, terrain.south and terrain.north)
const patchRect = (S) => S ? [S.x0, S.y0, S.x0 + (S.nx - 1) * S.step, S.y0 + (S.ny - 1) * S.step] : null;
const patchRects = (S) => (Array.isArray(S) ? S : [S]).filter(Boolean).map(patchRect);
const nearPatch = (r, x, y, m) => !!r && x > r[0] - m && x < r[2] + m && y > r[1] - m && y < r[3] + m;
const nearAny = (rs, x, y, m) => rs.some((r) => nearPatch(r, x, y, m));
// is (x, y) in one of the rings (campus.json terrain.north.clear: what is built or paved in the north patch)
function inRings(rings, x, y) {
  for (const r of rings) {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
    }
    if (c) return true;
  }
  return false;
}

// distance from (x, y) to the nearest edge of the rings (0 inside one)
function ringsDist(rings, x, y) {
  if (inRings(rings, x, y)) return 0;
  let d2 = Infinity;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const ax = r[j][0], ay = r[j][1], dx = r[i][0] - ax, dy = r[i][1] - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      d2 = Math.min(d2, (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2);
    }
  }
  return Math.sqrt(d2);
}

function farEdit(sh) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 cover;\nvarying vec2 vCover;\nvarying vec3 vFarW;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCover = cover;\nvFarW = position;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec2 vCover;\nvarying vec3 vFarW;\n${TOWN_GLSL}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 p = vec2(vFarW.x, -vFarW.z);
        vec2 fw = fwidth(p);
        float px = sqrt(max(fw.x * fw.y, 1e-6));
        if (vCover.x < 0.99 && vFarW.y > 4.0) diffuseColor.rgb += (farTown(p, px, vFarW.y) - ${TOWN_MEAN}) * (1.0 - vCover.x);
        if (vCover.y > 0.01) {
          // slabs and ribs of granite running down the slope between the trees: small, broken, greyer in the shade
          vec2 r = vec2(p.x + p.y * 0.35, vFarW.y * 1.3 + p.y * 0.25);
          float fine = 1.0 - smoothstep(10.0, 30.0, px);
          float n = farNoise(r / vec2(170.0, 230.0)) * 0.34 + farNoise(r / vec2(48.0, 90.0) + 9.0) * 0.3
            + mix(0.5, farNoise(r / vec2(19.0, 44.0)), fine) * 0.22 + mix(0.5, farNoise(r / vec2(8.0, 20.0)), fine) * 0.14;
          float at = 0.7 - 0.25 * vCover.y;
          float rock = smoothstep(at - 0.03, at + 0.05, n) * 0.85;
          vec3 stone = vec3(0.36, 0.33, 0.29) * (0.6 + 0.8 * farNoise(r / vec2(13.0, 60.0) + 3.0));
          diffuseColor.rgb = mix(diffuseColor.rgb * (0.7 + 0.6 * farNoise(p / 40.0)), stone, rock);
        }
      }`);
}

// the hills north of the campus at their own heights (data/terrain_ridge.json, tools/fetch_terrain.py): what lies in the ring
export function raiseHills(hf, { x0, y0, step, nx, ny, h }) {
  const i0 = Math.round((x0 + hf.half) / step), j0 = Math.round((y0 + hf.half) / step);
  for (let j = 0; j < ny && j0 + j < hf.n; j++) for (let i = 0; i < nx; i++) hf.data[(j0 + j) * hf.n + i0 + i] = h[j * nx + i];
}
// ridge: the same file, for what stands past the ring's north edge (백운대, 인수봉)
export function makeFarTerrain(hf, nearHalf, south = null, ridge = null) {
  const wc = new THREE.Color();
  const col = (x, y, h) => {
    // forest on the hills (안산, 인왕산, 북한산 ...), dense grey city in the valleys
    const r = Math.hypot(x, y);
    h += oldTilt(x, y);
    const n = hillNoise(x, y);
    const forest = THREE.MathUtils.smoothstep(h, 60 + n * 30, 76 + n * 30);     // (the crowns stand from 68 + 30 n)
    // (linear albedo of roofs and streets seen from afar: brighter came out a white plain under the haze)
    const city = [0.2 + n * 0.04, 0.195 + n * 0.036, 0.19 + n * 0.032];
    // sRGB forest greens converted to linear (vertex colours are linear): dark, as in the 1997 photos
    wc.setRGB(0.2 + n * 0.06, 0.3 + n * 0.06, 0.15, THREE.SRGBColorSpace);
    const wood = [wc.r, wc.g, wc.b];
    const river = h < 4 && r > 3000 ? 1 : 0;      // (Copernicus GLO-30 less 2 m: the Han 0.5 - 1 m, 여의도 and the banks 6 m and up)
    const c = city.map((v, k) => v * (1 - forest) + wood[k] * forest);
    return river ? [0.32, 0.4, 0.45] : c;
  };
  // how much wood, and how rocky: steep ground high up (안산 is wooded but for its top; 인왕산 and 비봉's ridge are bare
  // in half of the 1994 photo)
  const cover = (x, y, h, steep) => {
    const n = hillNoise(x, y), s = THREE.MathUtils.smoothstep, k = h + oldTilt(x, y);
    return [s(k, 60 + n * 30, 76 + n * 30), s(steep, 0.22, 0.6) * s(k, 130, 260) * (y < 2000 && x < 1300 ? 0.45 : 1)];
  };
  const g = gridGeometry(hf, { hole: nearHalf, hole2: patchRects(south), colorFn: col });
  const covers = (geo) => {
    const p = geo.attributes.position, nr = geo.attributes.normal, a = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ny = Math.max(nr.getY(i), 0.05);
      a.set(cover(p.getX(i), -p.getZ(i), p.getY(i), Math.sqrt(1 - Math.min(1, ny * ny)) / ny), i * 2);
    }
    geo.setAttribute('cover', new THREE.BufferAttribute(a, 2));
  };
  covers(g);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  patchShader(m, 'far', farEdit);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'terrain_far';
  mesh.receiveShadow = false;
  if (ridge) {
    const { x0, y0, step, nx, ny, h } = ridge, pos = [], rgb = [], idx = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + i * step, y = y0 + j * step, z = h[j * nx + i];
      pos.push(x, z, -y);
      rgb.push(...col(x, y, z));
    }
    const j0 = Math.round((hf.half - y0) / step);                 // (the rows before are in the ring: raiseHills)
    for (let j = j0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      if (Math.max(h[a], h[b], h[c], h[d]) > ridge.low) idx.push(a, b, c, b, d, c);     // (the plains behind: never seen)
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    rg.setIndex(idx);
    rg.computeVertexNormals();
    covers(rg);
    mesh.userData.ridge = new THREE.Mesh(rg, m);
    mesh.userData.ridge.name = 'terrain_far';
  }
  return mesh;
}

const FAR_CROWN = 1.12;        // (the far crowns' size: makeFarForest)
const litterHash = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
// a ball's corners in and out by up to `by` of the radius: the same crown turned its own way everywhere, never a dome
function lumpy(geo, by) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + by * (litterHash(p.getX(i) * 3.1 + p.getZ(i), p.getY(i) * 2.3) * 2 - 1);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  return geo;
}
// a crown is dark down among its neighbours and light on top; its leaves mottled where near enough to see
function crownEdit(sh) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vCrown;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrown = vec3(position.y, instanceMatrix[3].xz);');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vCrown;')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.42, 1.22, smoothstep(-0.25, 0.95, vCrown.x));');
}

// Forest canopy on the far hills (안산, 인왕산 …): clumps of low-poly crowns so the slopes read as woodland
// rather than a smooth green dome.
export function makeFarForest(hf, nearHalf, maxR = 3800, south = null, north = null, hfRng = hf) {
  const pr = patchRects(south);
  // the north patch keeps its woods (무악학사 · 북문: 안산's slopes), the crowns on the patch's own ground and off what
  // is built or paved there (north: { hf: the near Heightfield, rect, clear })
  const rnd = mulberry(77);
  const pts = [];
  const { n, half, step } = hf;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = -half + i * step, y = -half + j * step;
      if (Math.abs(x) < nearHalf - 50 && Math.abs(y) < nearHalf - 50) continue;
      if (nearAny(pr, x, y, -50) && !(north && nearPatch(north.rect, x, y, -50))) continue;
      const r = Math.hypot(x, y);
      if (r > maxR) continue;
      const h = hfRng.data[j * n + i] + oldTilt(x, y);           // (hfRng: the heights the draws were made on)
      if (h < 68 + hillNoise(x, y) * 30) continue;
      const k = r < 2400 ? 14 : 6;
      for (let m = 0; m < k; m++) pts.push([x + (rnd() - 0.5) * step, y + (rnd() - 0.5) * step]);
    }
  }
  // the north patch's woods (campus.json terrain.north.woods: OSM's woods round 무악학사 off the roads and halls) where
  // the hills' threshold left none, from a stream of their own (the crowns above keep their draws; from the west edge
  // the patch had when they were first drawn, terrain.north.x_rng: no woods past it)
  if (north && north.woods) {
    const rn = mulberry(78), [, y0, x1, y1] = north.rect, x0 = north.xRng ?? north.rect[0];
    for (let y = y0 + 10; y < y1; y += 20) {
      for (let x = x0 + 10; x < x1; x += 20) {
        const q = [x + (rn() - 0.5) * 16, y + (rn() - 0.5) * 16];
        if (inRings(north.woods, q[0], q[1]) && !inRings(north.clear, q[0], q[1])) pts.push(q);
      }
    }
  }
  // indexed: 42 corners a tree, not 240 (a sixth of the vertex work for the 6000; flat shaded, no uv read)
  const ico = new THREE.IcosahedronGeometry(1, 1);
  ico.deleteAttribute('uv');
  const geo = lumpy(mergeVertices(ico), 0.17);
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
  patchShader(mat, 'crowns', crownEdit);
  const im = new THREE.InstancedMesh(geo, mat, pts.length);
  const m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), c = new THREE.Color();
  pts.forEach(([x, y], i) => {
    const rr = 9 + rnd() * 8;
    sc.set(rr, rr * (0.55 + rnd() * 0.25), rr * (0.9 + rnd() * 0.2));
    const onN = north && nearPatch(north.rect, x, y, 0);
    if (onN) {
      // (drawn, not seen: the rest keep their draws).  Nor a crown that would reach the cleared ground (roads, walks,
      // halls): these low-poly domes 18 - 34 m across hung over the roads by 북문 (shrunk to fit, they still stood
      // by the road as plain domes; the patch's own trees are campus.json trees)
      // (hide: by the road from 북문, where the wood is trees of the list: tools/northroad97.py)
      const reach = Math.max(sc.x, sc.z);
      if (ringsDist(north.clear, x, y) < reach || (north.hide && ringsDist(north.hide, x, y) < reach)) sc.setScalar(1e-4);
    }
    // (a stand here and there taller and wider than its neighbours, and none on the bare rock: drawn, not seen)
    else if (sc.x > 1e-3) {
      const e = 40, dx = hf.height(x + e, y) - hf.height(x - e, y), dy = hf.height(x, y + e) - hf.height(x, y - e);
      const bare = THREE.MathUtils.smoothstep(Math.hypot(dx, dy) / (2 * e), 0.4, 0.75) * THREE.MathUtils.smoothstep(hf.height(x, y), 180, 280);
      if (litterHash(x, y) < bare * (y < 2000 && x < 1300 ? 0.3 : 0.85)) sc.setScalar(1e-4);
      // (the trees near the tops are low: 안산's summit stands almost bare in the photo of 1997)
      else sc.multiplyScalar((0.78 + 0.5 * litterHash(y, x)) * (1 - 0.45 * THREE.MathUtils.smoothstep(hf.height(x, y), 170, 270)));
    }
    im.setMatrixAt(i, placeMatrix(m4, x, (onN ? north.hf.height(x, y) + rr * 0.25 : hf.height(x, y) + sc.x * 0.25), y, rnd() * 6.28, sc));
    c.setRGB(0.16 + rnd() * 0.08, 0.26 + rnd() * 0.08, 0.11 + rnd() * 0.05, THREE.SRGBColorSpace);
    // (stands of one kind of tree lie together: broad patches lighter and yellower, or darker, than the rest)
    const st = Math.sin(x * 0.021 + Math.sin(y * 0.017) * 2.0) * Math.sin(y * 0.025 - x * 0.006);
    c.r *= 1 + 0.28 * st; c.g *= 1 + 0.16 * st;
    im.setColorAt(i, c);
  });
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere();
  im.name = 'far_forest';
  // the crowns farther than FOREST_FAR from the camera (main.js: KitCuller's far model): 20 faces, not 80, the same
  // places and shades. All of them at 20 made the hills behind the campus look faceted (#13); seen 1.5 km off and more
  // (most of what a view over the far ring draws: 480 k triangles from the gate on a phone) a crown is some ten pixels
  // Shaded smooth, from its corners' normals (round as a ball, not 20 flat facets), and a little larger: the 20 faces
  // lie farther inside the unit sphere than the 80 (their centres at 0.79, not 0.93), so the crowns looked smaller
  // and thinner on the slope
  const ico0 = new THREE.IcosahedronGeometry(FAR_CROWN, 0).deleteAttribute('uv');
  ico0.setAttribute('normal', new THREE.BufferAttribute(ico0.attributes.position.array.map((v) => v / FAR_CROWN), 3));   // (three gives detail 0 its faces' normals)
  const farMat = mat.clone();
  farMat.flatShading = false;
  const far = new THREE.InstancedMesh(lumpy(mergeVertices(ico0), 0.2), farMat, pts.length);
  patchShader(farMat, 'crowns', crownEdit);
  far.instanceMatrix.array.set(im.instanceMatrix.array);
  far.instanceColor = new THREE.InstancedBufferAttribute(im.instanceColor.array.slice(), 3);
  far.boundingSphere = im.boundingSphere;
  far.name = 'far_forest';
  im.userData.far = far;
  return im;
}

// The masts on the 안산 summit, visible above 백양로 in the 1997 aerial photo.
export function makeSummitTower(hf, near = [710, 1400]) {
  let best = [-1e9, 0, 0];
  for (let dy = -300; dy <= 300; dy += 20) {
    for (let dx = -300; dx <= 300; dx += 20) {
      const h = hf.height(near[0] + dx, near[1] + dy);
      if (h > best[0]) best = [h, near[0] + dx, near[1] + dy];
    }
  }
  const [h, x, y] = best;
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xd9dcdf, roughness: 0.6, metalness: 0.3 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x9a9fa5, roughness: 0.7 });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 2.6, 34, 4), white);
  mast.position.set(0, 17, 0);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 1.6, 8), white);
  deck.position.set(0, 24, 0);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 10, 6), white);
  top.position.set(0, 39, 0);
  const mast2 = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.4, 22, 4), white);
  mast2.position.set(14, 11, 6);
  const hut = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 8), grey);
  hut.position.set(6, 2.5, -8);
  g.add(mast, deck, top, mast2, hut);
  g.position.set(x, h - 3, -y);
  g.name = 'ansan_tower';
  return g;
}

// Distant 1990s Seoul: instanced apartment blocks scattered on the low ground of the far ring.
export function makeCity(hf, nearHalf, count = 1600, south = null, hfRng = hf) {
  const pr = patchRects(south);
  const core = (Array.isArray(south) ? south : [south]).filter(Boolean).map((S) => [S.x_rng ?? S.x0, ...patchRect(S).slice(1)]);
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#d9d6cf'; x.fillRect(0, 0, 64, 128);
  for (let r = 0; r < 16; r++) {
    for (let k = 0; k < 4; k++) {
      x.fillStyle = Math.random() < 0.2 ? '#8a8d92' : '#4f5a66';
      x.fillRect(4 + k * 15, 4 + r * 8, 10, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  const im = new THREE.InstancedMesh(geo, mat, count);
  const m4 = new THREE.Matrix4(), s = new THREE.Vector3();
  let k = 0, tries = 0;
  const rnd = mulberry(7);
  while (k < count && tries < count * 20) {
    tries++;
    const X = (rnd() * 2 - 1) * 6500, Y = (rnd() * 2 - 1) * 6500;
    if (Math.abs(X) < nearHalf + 150 && Math.abs(Y) < nearHalf + 150) continue;
    const h = hf.height(X, Y) + oldTilt(X, Y), hr = hfRng.height(X, Y) + oldTilt(X, Y);   // (hfRng: as makeFarForest)
    if (hr > 58 || hr < 6) continue;
    const apt = rnd() < 0.45;
    s.set(apt ? 14 : 10 + rnd() * 20, apt ? 25 + rnd() * 20 : 6 + rnd() * 12, apt ? 60 + rnd() * 40 : 10 + rnd() * 20);
    // (over the patches past the grid: drawn, not seen, so the rest stay; the ground west of terrain.north.x_rng came in
    // later, and the blocks beside it stay)
    if (nearAny(core, X, Y, 150) || nearAny(pr, X, Y, 30)) s.setScalar(1e-4);
    im.setMatrixAt(k++, placeMatrix(m4, X, h - 1, Y, rnd() < 0.7 ? 0.25 : rnd() * 3, s));
  }
  im.count = k;
  im.name = 'far_city';
  return im;
}

// the horizon fades into the scene's fog colour for that direction (materials.js ATMOS): seamless with far terrain.
// The photo's clouds drift with the wind (materials.js SKY_DRIFT) as a flat layer: what is seen along d is the point of
// the photo's layer uDrift upwind of there, so they cross fastest overhead and hardly move at the horizon. The sun's
// disc and glow are in the photo: the drift fades out from 60 deg off the sun to 2 deg, one bent lookup. (Over a 5 to
// 30 deg band the cloud beside the sun was torn; two lookups mixed instead of one bent showed every cloud twice.)
const SKY_FIX = [Math.cos(60 * Math.PI / 180), Math.cos(2 * Math.PI / 180)];
export function makeSky(skyMeta) {
  // (8K sky: 90 MB on the GPU -> 4K on phones; desktops show the 4K one until the 8K one is in: materials.js laterFull)
  const sky = firstUrl('assets/hdri/sky_8k.jpg', 4096);
  const tex = imageTexture(versioned(sky.first), { flipY: true, max: MOBILE ? 4096 : Infinity }, upload);
  if (sky.full) laterFull(tex, versioned(sky.full), { flipY: true });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSky: { value: tex }, uV0: { value: skyMeta.sky_v0 }, uExposure: { value: 1.0 }, uDrift: SKY_DRIFT,
      ...ATMOS },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      uniform sampler2D uSky; uniform float uV0; uniform float uExposure; uniform vec2 uDrift; varying vec3 vDir;
      ${ATMOS_GLSL}
      void main(){
        vec3 d = normalize(vDir), s = d;
        if (d.y > 1e-3) {
          float k = 1.0 - smoothstep(${SKY_FIX[0].toFixed(6)}, ${SKY_FIX[1].toFixed(6)}, dot(d, uSunW));
          vec2 p = d.xz / d.y - uDrift * k;
          s = vec3(p.x, 1.0, p.y) * inversesqrt(1.0 + dot(p, p));
        }
        float u = atan(s.z, s.x) * 0.15915494 + 0.5;
        float el = asin(clamp(s.y, -1.0, 1.0));
        float v = (el * 0.31830989 + 0.5 - uV0) / (1.0 - uV0);
        // the mip level from u's change across the pixel without its jump from 1 to 0 in the west: it drew a line up
        // the sky there, which the drift would now carry along
        vec2 gx = vec2(dFdx(u), dFdx(v)), gy = vec2(dFdy(u), dFdy(v));
        gx.x -= floor(gx.x + 0.5); gy.x -= floor(gy.x + 0.5);
        vec3 c = textureGrad(uSky, vec2(u, clamp(v, 0.002, 0.998)), gx, gy).rgb * uExposure;
        float hz = smoothstep(-0.02, 0.10, d.y);
        c = mix(y97FogColor(d), c, hz * 0.85 + 0.15 * smoothstep(0.1, 0.4, d.y));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
  });
  // the texture is sRGB; the shader works in the texture's decoded linear space
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mat);
  mesh.scale.setScalar(8000);
  // after every other opaque object: it sits on the far plane, so the depth test drops the sky pixels behind
  // buildings, trees and terrain instead of shading the whole screen first and painting over it
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  mesh.name = 'sky';
  return mesh;
}
