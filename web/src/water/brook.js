// 청송대 개울's water (reference/고증/3.23.1_청송대_개울.md), rendered with Ultra Water as 활천대's pool is
// (https://github.com/Humpalumps/Ultra-Water, MIT; ./ultra-water/, ./fountain.js).
//
// The water's sheet is the landmarks' own mesh (blender/landmarks/north.py stream(): material 'stream_water', level across
// its width, stepping down with the ground); here it takes this material in place of the library's flat one:
//  - OceanSim: the same FFT ripples as the pool's (64², cascades 4.5 m to 19 cm, a light breeze), read in the
//    brook's own coordinates (metres down its line, metres across) and carried downstream: two copies of the field,
//    each sliding with the current for a few seconds and fading into the other (a flow map of one direction), faster
//    in the middle than along the banks, faster where the water drops, nearly still in the pool at its head and in
//    the pond by the road.
//  - WaveCaustics on the bed, carried along the same way.
//  - From the pool's shader: slope + slope-variance roughness, the geometric specular AA, the roughness-aware
//    Fresnel, the GGX sun with its glints, Beer-Lambert absorption, the Cauchy-Poisson rings (here: the two pipes'
//    water falling into the pond by the road), the aerated white water (here: where the water drops fast).
// The bed is not the mesh under the water but a dish traced through the refracted view ray: a few centimetres deep at
// the banks, DEPTH in the middle, deeper in the pool at the head and in the pond; the bed's own texture (the
// library's 'stream_bed').
// The wood's shade: the real-time shadow map near the view and the baked sun map (bakedshadow.js) beyond it and on
// phones, as the ground's; in the shade the sky's mirror image is darkened to the crowns over the brook.
// Where a vertex is along the brook is worked out here from campus.json's line (tools/stream97.py; rounded as
// blender/landmarks/north.py stream() rounds it), so the GLB carries nothing for this.
// Cost: the sim and the caustics run only while the brook is on screen and within SIM_DIST of the camera (every
// second frame on phones).
import * as THREE from 'three';
import { globalPatch } from '../materials.js';
import { SUN_MAP_GLSL } from '../bakedshadow.js';
import { RippledWater } from './surface.js';
import { waterPars, NORMAL_GLSL, LIGHT_GLSL, FRESNEL_GLSL, SUN_SPEC_GLSL, END_GLSL } from './ripples.js';

const MATERIAL = 'stream_water';
const SIM_DIST = 60;                       // metres from the nearest of the brook: beyond it the ripples freeze
const IMPACTS = 6;
const DEPTH = 0.11;                        // metres of water in the middle of the brook (shown; the mesh has 5 cm)
const POOL_DEPTH = 0.3;                    // and in the pool at the head and the pond
const CYCLE = 2.6;                         // seconds a copy of the ripples rides the current before it fades out
const BIN = 0.5;                           // metres along the line: the sections blender lays the water in

const WIND = { windSpeed: 2.4, windDirection: 0, fetchKm: 0.03, spreadBlend: 0.85, choppiness: 0.5 };

const VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 aFlow;          // downstream (x, z; world), metres down the line, metres across it
attribute vec3 aRun;           // the current (m/s), white water (0 .. 1), the water's half width (m)
varying vec3 vWorld;
varying vec4 vFlow;
varying vec3 vRun;
void main() {
  vec3 transformedNormal = normalMatrix * vec3(0.0, 1.0, 0.0);
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorld = worldPosition.xyz;
  vFlow = aFlow;
  vRun = aRun;
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  #include <shadowmap_vertex>
  #include <fog_vertex>
}`;

const FRAG = /* glsl */`
${waterPars(IMPACTS)}
uniform sampler2D uBedMap;
uniform vec3 uBedTint, uCrowns;
uniform float uBedTile;
uniform vec4 uLook;             // the wet bed's share of its dry colour, the caustics' contrast, the bed's wobble, the ripples' size
uniform sampler2D uSunMap;
uniform vec4 uSunRect;
varying vec4 vFlow;
varying vec3 vRun;

${SUN_MAP_GLSL}

// the ripples' slopes (xy) and their second moments (zw) at q: metres down the line, metres across
vec4 ripples(vec2 q) {
  vec4 s0 = texture(uSlope0, q / uLength.x), s1 = texture(uSlope1, q / uLength.y);
  vec4 s2 = texture(uSlope2, q / uLength.z), s3 = texture(uSlope3, q / uLength.w);
  return vec4(s0.xy + s1.xy + s2.xy + s3.xy,
              max(s0.zw - s0.xy * s0.xy, 0.0) + max(s1.zw - s1.xy * s1.xy, 0.0) + max(s2.zw - s2.xy * s2.xy, 0.0) + max(s3.zw - s3.xy * s3.xy, 0.0));
}

void main() {
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec2 xz = vWorld.xz;
  vec2 fwXZ = fwidth(xz);
  float fw = max(max(fwXZ.x, fwXZ.y), 1e-4);
  vec2 down = normalize(vFlow.xy), across = vec2(down.y, -down.x);
  float half_ = max(vRun.z, 0.05);
  float e = clamp(vFlow.w / half_, -1.0, 1.0), e2 = e * e;
  float pool = smoothstep(1.25, 2.0, half_);                    // the pool at the head, the pond: wide, level, still
  float churnV = vRun.y;

  // --- the ripples, carried by the current: two copies, each riding it for CYCLE seconds, cross-faded -------------
  float run = vRun.x * (1.0 - 0.55 * e2);
  float ph = uTime / ${CYCLE.toFixed(2)};
  float p0 = fract(ph), p1 = fract(ph + 0.5);
  float w0 = 1.0 - abs(2.0 * p0 - 1.0), w1 = 1.0 - w0;
  vec2 q = vFlow.zw;
  vec2 qa = q - vec2(run * ${CYCLE.toFixed(2)} * (p0 - 0.5), 0.0);
  vec2 qb = q - vec2(run * ${CYCLE.toFixed(2)} * (p1 - 0.5), 0.0) + vec2(1.37, 0.71);
  vec4 ra = ripples(qa), rb = ripples(qb);
  float wn = 1.0 / sqrt(w0 * w0 + w1 * w1);                     // (two unlike fields: their sum keeps its size)
  // rougher where the water runs fast and drops, glassy in the pool
  float stir = uLook.w * mix(0.55 + 0.5 * clamp(vRun.x, 0.0, 1.6) + 1.1 * churnV, 0.4, pool);
  vec2 sl = (ra.xy * w0 + rb.xy * w1) * wn * stir;
  vec2 variance = (ra.zw * w0 * w0 + rb.zw * w1 * w1) * wn * wn * stir * stir;
  vec2 slope = down * sl.x + across * sl.y;
  vec3 imp = impactWaves(xz, 2.0 / fw);
  slope += imp.yz;
  ${NORMAL_GLSL}
  // --- the sun here: the shadow map near the view, the baked map of the campus beyond it and on phones -----------
  float shadow = 1.0, bakedW = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow dls = directionalLightShadows[0];
    shadow = getShadow(directionalShadowMap[0], dls.shadowMapSize, dls.shadowIntensity, dls.shadowBias, dls.shadowRadius, vDirectionalShadowCoord[0]);
    vec3 sc = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
    vec2 ed = min(sc.xy, 1.0 - sc.xy);
    float inMap = smoothstep(0.0, 0.04, min(ed.x, ed.y)) * step(sc.z, 1.0);
    bakedW = 1.0 - inMap * (1.0 - smoothstep(110.0, 150.0, dist));
  #endif
  vec2 cp = vec2(vWorld.x, -vWorld.z);
  float baked = sunMapAt(cp, dFdx(cp), dFdy(cp));
  shadow = min(shadow, mix(1.0, baked, bakedW));
  vec3 sun = uSunColor * shadow;
  ${LIGHT_GLSL}
  // --- under the surface: the bed through the refracted view ray ----------------------------------------------------
  float depth = mix(${DEPTH.toFixed(3)} * (1.0 - 0.8 * e2) + 0.015, ${POOL_DEPTH.toFixed(3)} * (1.0 - 0.7 * e2 * e2) + 0.03, pool);
  vec3 T = refract(-V, Nrm, 1.0 / 1.33);
  if (T.y > -0.3) T = normalize(vec3(T.x, -0.3, T.z));
  float t = depth / -T.y;
  vec2 Q = xz + T.xz * t * uLook.z;                              // (the bed's wobble under the ripples, shown larger)
  vec3 rs = refract(-uSunDir, vec3(0.0, 1.0, 0.0), 1.0 / 1.33);   // the sun under flat water
  // wet silt and gravel: the bed's texture, darker in the hollows between the pebbles
  vec3 albedo = texture(uBedMap, Q / uBedTile).rgb * uBedTint;
  float peb = vnoise(Q * 9.0) * 0.6 + vnoise(Q * 23.0) * 0.4;
  albedo *= uLook.x * (0.75 + 0.5 * peb);
  // the caustics ride the current with the ripples that cast them
  float lodC = log2(max(fw * 256.0 / uCausticL, 1.0));
  vec2 off = T.xz * t + rs.xz / rs.y * depth;                     // (from the bed's point back to where its sunlight came in)
  vec2 offQ = vec2(dot(off, down), dot(off, across));
  float c0 = textureLod(uCaustics, (qa + offQ) / uCausticL, lodC).r, c1 = textureLod(uCaustics, (qb + offQ) / uCausticL, lodC).r;
  float caustic = max(0.0, 1.0 + (c0 * w0 + c1 * w1 - 1.0) * uLook.y * uCausticOn * clamp(depth / 0.12, 0.0, 1.0) * mix(1.0, 0.5, churnV));
  float sunIn = max(-rs.y, 0.0) * 0.97;                          // 0.97: Fresnel loss going in
  vec3 bedCol = albedo * (sun * sunIn * caustic + ambient * 0.7) / PI;
  // Beer-Lambert along the path down and (roughly) back up, towards an in-scatter colour lit like the water
  float path = t + depth;
  vec3 Tr = exp(-uAbsorb * path);
  vec3 inscatter = uScatter * (ambient * 0.6 + sun * max(uSunDir.y, 0.0) * 0.4) / PI;
  vec3 body = bedCol * Tr + inscatter * (1.0 - Tr);

  // white water where it drops fast: foam torn along the current, flickering; and all along the brook a few flecks
  // of foam riding it (what shows a clear water's run)
  float streak = vnoise(vec2(qa.x * 2.2, qa.y * 13.0)) * w0 + vnoise(vec2(qb.x * 2.2, qb.y * 13.0)) * w1;
  float fine = vnoise(q * 37.0 + vec2(-uTime * 2.6, uTime * 0.9));
  float churn = churnV * smoothstep(0.5, 0.78, streak * 0.8 + fine * 0.4);
  float fleck = vnoise(vec2(qa.x * 2.6, qa.y * 24.0)) * w0 + vnoise(vec2(qb.x * 2.6, qb.y * 24.0)) * w1;
  churn = max(churn, (1.0 - pool) * 0.2 * smoothstep(0.66, 0.9, fleck * 0.85 + fine * 0.15));
  body = mix(body, vec3(0.82, 0.86, 0.86) * (sun * max(uSunDir.y, 0.0) + ambient) / PI, churn * 0.75);

  ${FRESNEL_GLSL}
  // reflection: the sky (the pre-filtered environment) by roughness, and in it the wood's crowns over the brook
  // (more of them in the shade, and towards the horizon the trunks and the far crowns), the sky in the gaps
  vec3 R = reflect(-V, Nrm);
  R.y = abs(R.y);
  vec3 refl = textureCubeUV(uEnvMap, R, sqrt(alpha)).rgb * uEnvI;
  vec2 cu = R.xz / max(R.y, 0.12);
  float leaf = vnoise(xz * 0.35 + cu * 1.7) * 0.6 + vnoise(xz * 0.9 + cu * 4.3) * 0.4;
  float cover = max(mix(0.72, 0.38, smoothstep(0.15, 0.85, baked)), 0.8 - 0.8 * smoothstep(0.0, 0.4, R.y));
  refl = mix(uCrowns * (ambient + sun * 0.5) / PI, refl, smoothstep(cover - 0.12, cover + 0.12, leaf));

  ${SUN_SPEC_GLSL}
  ${END_GLSL}
}`;

// the line as blender/landmarks/north.py stream() rounds it (Chaikin, twice), campus metres
function rounded(pts) {
  let p = pts.map((q) => [q[0], q[1]]);
  for (let k = 0; k < 2; k++) {
    const q = [p[0]];
    for (let i = 0; i + 1 < p.length; i++) {
      const [ax, ay] = p[i], [bx, by] = p[i + 1];
      q.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}

export class BrookWater extends RippledWater {
  // S: campus.stream ({pts, half, pool, culvert, pond, …}: tools/stream97.py); lib: MaterialLibrary; sun: the
  // DirectionalLight; sunDir: towards it; sunMap: bakedshadow.js SunMap
  constructor(renderer, scene, S, lib, sun, sunDir, sunMap, { mobile = false } = {}) {
    super(renderer, sunDir, { wind: WIND, depth: 0.2, impacts: IMPACTS, size: 0.05, mobile });
    this.S = S;
    this.meshes = new Set();

    // the line: points, arc lengths, and a box round it for the view test
    this.pts = rounded(S.pts);
    this.arc = [0];
    for (let i = 1; i < this.pts.length; i++) this.arc.push(this.arc[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]));
    this.box = new THREE.Box3();

    const bedM = lib.get('stream_bed');
    // the two pipes' water into the pond (S.culvert: the path over the pipes at `at`, the water's way `flow`; the
    // wall's face is half the path's width + 0.15 m down it, blender/landmarks/north.py stream)
    const C = S.culvert;
    this.falls = [];
    if (C) {
      const [fx, fy] = C.flow, fl = Math.hypot(fx, fy), dx = fx / fl, dy = fy / fl;
      const d = C.path / 2 + 0.15 + 0.32, gap = C.gap / 2;
      this.falls = [-1, 1].map((sg) => [C.at[0] + dx * d - dy * sg * gap, C.at[1] + dy * d + dx * sg * gap]);
    }
    this._makeMaterial(scene, sun, {
      name: MATERIAL,                            // (main.js steppedOver: the walker's walls leave the brook out by this)
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uBedTint: { value: bedM.color.clone() },
        uBedTile: { value: lib.defs.stream_bed?.tile ?? 1.6 },
        uCrowns: { value: new THREE.Color(0.16, 0.19, 0.09) },       // the wood over the brook, mirrored
        uAbsorb: { value: new THREE.Vector3(2.6, 1.3, 1.9) },       // hill water, a little brown-green (per metre: far more than
                                                                    // water's own, for a bed this shallow to show its depth)
        uLook: { value: new THREE.Vector4(0.55, 1.8, 2.5, 1.3) },
        uScatter: { value: new THREE.Color(0.07, 0.1, 0.07) },
      },
      // (uSunMap · uSunRect: the SunMap's own, whose map comes in later)
      textures: { uBedMap: { value: bedM.map }, uSunMap: sunMap.uniforms.uSunMap, uSunRect: sunMap.uniforms.uSunRect },
    });
    globalPatch(this.material);

    this._start(1.4);
  }

  // where (x, y) is on the line: [metres down it, metres across, downstream x, y]; before the first point and past
  // the last one the line runs on straight
  _along(x, y) {
    const P = this.pts, A = this.arc;
    let best = Infinity, out = null;
    for (let i = 0; i + 1 < P.length; i++) {
      const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay;
      const len = A[i + 1] - A[i];
      let t = ((x - ax) * dx + (y - ay) * dy) / (len * len);
      if (!(i === 0 && t < 0) && !(i === P.length - 2 && t > 1)) t = Math.min(1, Math.max(0, t));
      const cx = ax + dx * t, cy = ay + dy * t, d = (x - cx) ** 2 + (y - cy) ** 2;
      if (d < best) { best = d; out = [A[i] + len * t, ((x - cx) * -dy + (y - cy) * dx) / len, dx / len, dy / len]; }
    }
    return out;
  }

  // The water's meshes among those just set into the scene (main.js, lateparts.js: the landmarks' cells as they come in): this
  // material on them, and for each vertex where it is on the brook, how fast the water runs there and how white.
  adopt(meshes) {
    for (const o of meshes) {
      if (!o.isMesh || this.meshes.has(o) || o.material?.name !== MATERIAL) continue;
      const g = o.geometry, pos = g.attributes.position, n = pos.count;
      o.updateWorldMatrix(true, false);
      const v = new THREE.Vector3(), at = [], lev = new Map(), wid = new Map();
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        this.box.expandByPoint(v);
        const a = this._along(v.x, -v.z), b = Math.round(a[0] / BIN);
        at.push(a);
        lev.set(b, Math.min(lev.get(b) ?? Infinity, v.y));
        wid.set(b, Math.max(wid.get(b) ?? 0, Math.abs(a[1])));
      }
      // the water's fall per metre at a section: over 1.5 m either side (the sheet steps down with the 5 m ground)
      const level = (b) => { for (let k = 0; k < 40; k++) { const z = lev.get(b - k) ?? lev.get(b + k); if (z !== undefined) return z; } return 0; };
      const drop = (b) => Math.max(0, (level(b - 3) - level(b + 3)) / (6 * BIN));
      const flow = new Float32Array(n * 4), run = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const [s, w, tx, ty] = at[i], b = Math.round(s / BIN);
        const half = Math.max(0.2, ((wid.get(b - 1) ?? 0) + (wid.get(b) ?? 0) + (wid.get(b + 1) ?? 0)) / ((wid.has(b - 1) ? 1 : 0) + (wid.has(b) ? 1 : 0) + (wid.has(b + 1) ? 1 : 0) || 1));
        const d = (drop(b - 1) + 2 * drop(b) + drop(b + 1)) / 4;
        // (a wide place is a slow one: the same water through it)
        const speed = (0.22 + 1.9 * Math.sqrt(d)) * Math.min(1, (this.S.half ?? 0.85) / half) ** 1.5;
        flow.set([tx, -ty, s, w], i * 4);                       // (three: z = -north)
        run.set([speed, Math.min(0.8, Math.max(0, (d - 0.14) / 0.3)), half], i * 3);
      }
      g.setAttribute('aFlow', new THREE.BufferAttribute(flow, 4));
      g.setAttribute('aRun', new THREE.BufferAttribute(run, 3));
      o.material = this.material;
      o.castShadow = false;
      o.receiveShadow = true;
      this.meshes.add(o);
    }
  }

  // (a cell taken out again on a phone short of memory)
  drop(meshes) { for (const o of meshes) this.meshes.delete(o); }

  _spawn(i, age = 0) {
    if (!this.falls.length) return;
    const [x, y] = this.falls[i % this.falls.length];
    const a = Math.random() * Math.PI * 2, r = Math.random() * 0.12;
    this._ring(i, x + Math.cos(a) * r, -(y + Math.sin(a) * r), 0.0035 * (0.7 + 0.6 * Math.random()), 0.06, 1.1 + Math.random() * 0.7, age);
  }

  _near(at) { return !!this.meshes.size && this.box.distanceToPoint(at) <= SIM_DIST; }
  _inView(frustum) { return frustum.intersectsBox(this.box); }
}
