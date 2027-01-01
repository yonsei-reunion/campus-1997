// 활천대 fountain water, rendered with Ultra Water (https://github.com/Humpalumps/Ultra-Water, MIT; ./ultra-water/).
//
// Ultra Water is an ocean renderer; the fountain's pool is 8.9 m across and 30 cm deep, so only the parts that scale
// down are used:
//  - OceanSim: the Tessendorf FFT with capillary-gravity dispersion, at 64² and with cascades of 4.5 m to 19 cm,
//    driven by a light breeze over a few metres of fetch, so the basin carries fine wind ripples.
//  - WaveCaustics: area-ratio splatting of the three longer cascades onto the basin floor depth.
//  - From OceanSurface's water shader: slope + slope-variance (LEAN) roughness from the cascades' mips, Kaplanyan
//    geometric specular AA, Lagarde's roughness-aware Fresnel, the GGX sun with its alpha floor, the facet-count
//    glints, Beer-Lambert absorption, and the Cauchy-Poisson impact rings (here: the jet falling back).
// The basin under the water (concrete floor, the field-stone wall's inner face, the stone island) is ray-traced in the
// same shader through the refracted view ray, so it bends with the ripples and takes the caustics and the shadows of
// the wall and the island; the scene's sun shadow map (when shadows are on) darkens the surface and the floor.
// The pool's sizes come with campus.statues.fountain (tools/build_campus.py FOUNTAIN): heights there are over the
// flagstones round it, here over the pool's floor.
// Cost: the sim and caustics run only while the fountain is on screen and within SIM_DIST of the camera (every
// second frame on phones); otherwise the surface keeps its last state and only the shader runs, on the few pixels the
// basin covers.
import * as THREE from 'three';
import { patchShader } from '../materials.js';
import { RippledWater } from './surface.js';
import { waterPars, NORMAL_GLSL, LIGHT_GLSL, FRESNEL_GLSL, SUN_SPEC_GLSL, END_GLSL } from './ripples.js';

const COL_R = 0.45, COL_TOP = 3.04;        // the carved cross column (its shadow: a cylinder that wide), its top over
                                           // the flagstones (blender/landmarks/central.py FOUNTAIN_COL)
const CURTAIN_R = 1.05;                    // where the jet's fall meets the water (FOUNTAIN_CURTAIN)
const SIM_DIST = 70;                       // metres: beyond this the ripples freeze (too small to see move)
const IMPACTS = 16;

const WIND = { windSpeed: 2.6, windDirection: 35, fetchKm: 0.04, spreadBlend: 0.6, choppiness: 0.6 };

const VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>
varying vec3 vWorld;
void main() {
  vec3 transformedNormal = normalMatrix * vec3(0.0, 1.0, 0.0);
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorld = worldPosition.xyz;
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  #include <shadowmap_vertex>
  #include <fog_vertex>
}`;

const frag = ({ WATER_Z, PED_R, RIM_H, PLINTH_H, COL_H }) => /* glsl */`
${waterPars(IMPACTS)}
uniform vec3 uCenter;          // basin centre at the floor (world)
uniform float uR;
uniform sampler2D uFloorMap, uWallMap;
uniform vec3 uFloorTint, uWallTint;
uniform vec4 uJets;            // -, landing radius of the jet's falling curtain, -, -

#define WATER_Z ${WATER_Z.toFixed(3)}
#define PED_R ${PED_R.toFixed(3)}
#define RIM_H ${RIM_H.toFixed(3)}

// --- basin geometry (local: centre of the floor at the origin, y up) ---------------------------------------------
// distance along the ray from p (inside radius R) to where it leaves radius R
float exitCircle(vec2 p, vec2 d, float R) {
  float a = dot(d, d), b = dot(p, d), c = dot(p, p) - R * R;
  return a < 1e-8 ? 1e9 : (-b + sqrt(max(b * b - a * c, 0.0))) / a;
}
// distance along the ray from p (outside radius R) to where it enters radius R (1e9: misses)
float enterCircle(vec2 p, vec2 d, float R) {
  float a = dot(d, d), b = dot(p, d), c = dot(p, p) - R * R;
  float disc = b * b - a * c;
  if (a < 1e-8 || disc < 0.0) return 1e9;
  float t = (-b - sqrt(disc)) / a;
  return t > 0.0 ? t : 1e9;
}
// shadow of the granite rim and the pedestal on a point q under water, for the refracted sun ray rs (pointing down)
float basinShadow(vec3 q, vec3 rs, vec3 sun) {
  vec3 up = -rs;
  float tS = (WATER_Z - q.y) / up.y;                  // to the surface
  // under water: the inner wall and the pedestal foot
  if (exitCircle(q.xz, up.xz, uR) < tS) return 0.0;
  if (length(q.xz) > PED_R && enterCircle(q.xz, up.xz, PED_R) < tS) return 0.0;
  // above: the wall (up to RIM_H at radius uR), the island and the column on it
  vec3 e = q + up * tS;
  float tR = exitCircle(e.xz, sun.xz, uR);
  if (WATER_Z + sun.y * tR < RIM_H) return 0.0;
  float tP = enterCircle(e.xz, sun.xz, PED_R);
  if (tP < 1e8 && WATER_Z + sun.y * tP < ${PLINTH_H.toFixed(3)}) return 0.0;
  float tP2 = enterCircle(e.xz, sun.xz, ${COL_R.toFixed(3)});
  if (tP2 < 1e8 && WATER_Z + sun.y * tP2 < ${COL_H.toFixed(3)}) return 0.0;
  return 1.0;
}

void main() {
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec2 xz = vWorld.xz;
  vec2 lp = xz - uCenter.xz;                // local horizontal position
  float rr = length(lp);
  vec2 fwXZ = fwidth(xz);
  float fw = max(max(fwXZ.x, fwXZ.y), 1e-4);

  // --- surface: slopes + slope variance from the four cascades ---------------------------------------------------
  // the water is stirred most around the ring where the jet falls back, calmest at the outer wall
  float stir = 0.45 + 0.9 * exp(-pow((rr - uJets.y) / 0.6, 2.0));
  vec4 s0 = texture(uSlope0, xz / uLength.x), s1 = texture(uSlope1, xz / uLength.y);
  vec4 s2 = texture(uSlope2, xz / uLength.z), s3 = texture(uSlope3, xz / uLength.w);
  vec2 slope = (s0.xy + s1.xy + s2.xy + s3.xy) * stir;
  vec2 variance = (max(s0.zw - s0.xy * s0.xy, 0.0) + max(s1.zw - s1.xy * s1.xy, 0.0)
                 + max(s2.zw - s2.xy * s2.xy, 0.0) + max(s3.zw - s3.xy * s3.xy, 0.0)) * stir * stir;
  vec3 imp = impactWaves(xz, 2.0 / fw);
  slope += imp.yz;
  ${NORMAL_GLSL}
  float shadow = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow dls = directionalLightShadows[0];
    shadow = getShadow(directionalShadowMap[0], dls.shadowMapSize, dls.shadowIntensity, dls.shadowBias, dls.shadowRadius, vDirectionalShadowCoord[0]);
  #endif
  vec3 sun = uSunColor * shadow;
  ${LIGHT_GLSL}
  // --- under the surface: ray-trace the basin through the refracted view ray --------------------------------------
  vec3 P = vec3(lp.x, WATER_Z, lp.y);
  vec3 T = refract(-V, Nrm, 1.0 / 1.33);
  if (T.y > -0.02) T = normalize(vec3(T.x, -0.02, T.z));
  float tF = P.y / -T.y;                              // floor
  float tW = exitCircle(P.xz, T.xz, uR);              // inner wall
  float tP = rr > PED_R ? enterCircle(P.xz, T.xz, PED_R) : 1e9;   // pedestal foot
  float t = min(tF, min(tW, tP));
  vec3 Q = P + T * t;
  vec3 rs = refract(-uSunDir, vec3(0.0, 1.0, 0.0), 1.0 / 1.33);   // the sun under flat water
  vec3 albedo, nQ;
  if (t == tF) {
    albedo = texture(uFloorMap, Q.xz / 3.0).rgb * uFloorTint;
    nQ = vec3(0.0, 1.0, 0.0);
  } else {
    vec2 radial = normalize(Q.xz);
    nQ = t == tW ? vec3(-radial.x, 0.0, -radial.y) : vec3(radial.x, 0.0, radial.y);
    float u = atan(Q.z, Q.x) * (t == tW ? uR : PED_R);
    albedo = texture(uWallMap, vec2(u, Q.y) / 3.2).rgb * uWallTint;      // (stone_rubble_brown's tile)
  }
  float depthQ = WATER_Z - Q.y;
  // caustics registered at the surface entry point of the sun ray through Q
  vec2 entry = Q.xz + uCenter.xz + rs.xz / rs.y * depthQ;
  float lodC = log2(max(fw * 256.0 / uCausticL, 1.0));
  float caustic = mix(1.0, textureLod(uCaustics, entry / uCausticL, lodC).r, uCausticOn * clamp(depthQ / 0.2, 0.0, 1.0));
  float sunIn = max(dot(nQ, -rs), 0.0) * basinShadow(Q, rs, uSunDir) * 0.97;    // 0.97: Fresnel loss going in
  vec3 floorCol = albedo * (sun * sunIn * caustic + ambient * 0.75) / PI;
  // Beer-Lambert along the path down and (roughly) back up, towards an in-scatter colour lit like the water
  float path = t + depthQ;
  vec3 Tr = exp(-uAbsorb * path);
  vec3 inscatter = uScatter * (ambient * 0.6 + sun * max(uSunDir.y, 0.0) * 0.4) / PI;
  vec3 body = floorCol * Tr + inscatter * (1.0 - Tr);

  // aerated water where the jet comes down: churned, whitish, flickering patches
  float churn = exp(-pow((rr - uJets.y) / 0.28, 2.0)) * 0.55;
  churn *= smoothstep(0.35, 0.75, vnoise(lp * 7.0 + vec2(uTime * 1.7, -uTime * 1.3)) * 0.6 + vnoise(lp * 19.0 - uTime * 2.3) * 0.5);
  body = mix(body, vec3(0.85, 0.9, 0.92) * (sun * max(uSunDir.y, 0.0) + ambient) / PI, churn * 0.7);

  ${FRESNEL_GLSL}
  // reflection: the sky (the pre-filtered environment) by roughness; the rim hides the low sky near the wall
  vec3 R = reflect(-V, Nrm);
  R.y = abs(R.y);
  vec3 refl = textureCubeUV(uEnvMap, R, sqrt(alpha)).rgb * uEnvI;
  float tRim = exitCircle(P.xz, R.xz, uR);
  float hRim = WATER_Z + R.y * tRim;
  refl = mix(refl, uWallTint * 0.35 * (ambient + sun * 0.3) / PI, step(hRim, RIM_H) * 0.8);

  ${SUN_SPEC_GLSL}
  ${END_GLSL}
}`;

export class FountainWater extends RippledWater {
  // F: campus.statues.fountain ({pos, r, island, wall, water, floor, isle, rot, h}); lib: MaterialLibrary; sun: the
  // DirectionalLight; sunDir: towards it
  constructor(renderer, scene, F, lib, sun, sunDir, { mobile = false } = {}) {
    super(renderer, sunDir, { wind: WIND, depth: F.water - F.floor, impacts: IMPACTS, size: 0.06, mobile });
    this.F = F;
    const fl = F.floor;                    // the pool's floor under the flagstones; the shader's heights are over it
    this.B = { WATER_Z: F.water - fl, PED_R: F.island, RIM_H: F.wall - fl, PLINTH_H: F.isle - fl, COL_H: COL_TOP - fl };
    this.center = new THREE.Vector3(F.pos[0], F.h + fl, -F.pos[1]);
    this.sphere = new THREE.Sphere(this.center.clone().setY(F.h + F.water), F.r + 0.5);
    const floorM = lib.get('concrete_dark'), wallM = lib.get('stone_rubble_brown');
    // the jet out of the column's top falls back round it into the pool (blender/landmarks/central.py); no jets on the rim
    this.curtainR = CURTAIN_R;
    this._flowSpray(lib.get('water_spray'));
    this._makeMaterial(scene, sun, {
      vertexShader: VERT,
      fragmentShader: frag(this.B),
      uniforms: {
        uCenter: { value: this.center },
        uR: { value: F.r },
        uFloorTint: { value: floorM.color.clone() },
        uWallTint: { value: wallM.color.clone() },
        uAbsorb: { value: new THREE.Vector3(1.3, 0.5, 0.42) },     // a little green-blue, city fountain water
        uScatter: { value: new THREE.Color(0.05, 0.12, 0.13) },
        uJets: { value: new THREE.Vector4(0, this.curtainR, 0, 0) },
      },
      textures: { uFloorMap: { value: floorM.map }, uWallMap: { value: wallM.map } },
    });

    // a flat ring between the island and the wall, at the water level
    const geo = new THREE.RingGeometry(this.B.PED_R - 0.01, F.r + 0.01, 120, 1);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.name = 'fountain_water';
    this.mesh.position.set(this.center.x, F.h + F.water, this.center.z);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    scene.add(this.mesh);

    this._start(1.6);
  }

  _spawn(i, age = 0) {
    // the jet's falling curtain: anywhere round its ring
    const a = Math.random() * Math.PI * 2, r = this.curtainR + (Math.random() - 0.5) * 0.3, amp = 0.005, size = 0.09;
    // blender's local frame (x, y) -> three (x, -z)
    this._ring(i, this.center.x + Math.cos(a) * r, this.center.z - Math.sin(a) * r, amp * (0.7 + 0.6 * Math.random()), size, 1.2 + Math.random() * 0.8, age);
  }

  // something big falling in at (x, z) (three coordinates): a few strong rings from round the spot, staggered, that
  // outlive the jet's small ones (birthday.js: a student thrown in on their birthday)
  splash(x, z, amp = 0.3, size = 0.5) {
    this.pending = this.pending || [];
    for (let k = 0; k < 4; k++) {
      const a = Math.random() * Math.PI * 2, r = k ? 0.25 + Math.random() * 0.35 : 0;
      this.pending.push({ at: this.time + k * 0.12, x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, amp: amp * (k ? 0.45 : 1), size: size * (k ? 0.6 : 1) });
    }
  }

  _startPending() {
    for (let k = this.pending.length - 1; k >= 0; k--) {
      const p = this.pending[k];
      if (this.time < p.at) continue;
      const i = (this._big = ((this._big ?? -1) + 1) % IMPACTS);
      this._ring(i, p.x, p.z, p.amp, p.size, 4.5);
      this.pending.splice(k, 1);
    }
  }

  // The jets and the falling curtain are static meshes sharing the 'water_spray' material; instead of a fixed white
  // sheet, break it into streaks that run down (and up the central jet) at their own speeds, with gaps and
  // bright lumps of water, so it reads as flowing water.  Pattern is in world space: angle round the basin + height.
  _flowSpray(m) {
    if (!m) return;
    this.sprayT = { value: 0 };
    const cx = this.center.x, cz = this.center.z, cy = this.center.y, t = this.sprayT;
    patchShader(m, 'spray', (sh) => {       // stacked on the library's own patches (the atmosphere)
      sh.uniforms.uSprayT = t;
      sh.uniforms.uSprayC = { value: new THREE.Vector3(cx, cy, cz) };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSprayW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvSprayW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vSprayW; uniform float uSprayT; uniform vec3 uSprayC;
float sprH(float n) { return fract(sin(n * 127.1) * 43758.5453); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 rel = vSprayW.xz - uSprayC.xz;
  float hy = vSprayW.y - uSprayC.y;       // height over the basin floor
  float ang = atan(rel.y, rel.x), rad = length(rel);
  float cell = floor(ang * 26.0 + rad * 9.0);
  float h = sprH(cell), h2 = sprH(cell + 31.7);
  float spd = 2.6 + 2.2 * h2;
  // the central jet runs up out of the column's top; everything else (the curtain, the arching jets) runs down
  float ph = hy * (1.1 + 0.8 * h) + (hy > ${this.B.COL_H.toFixed(2)} && rad < 0.3 ? 1.0 : -1.0) * uSprayT * spd * 0.5 + h * 9.0;
  float lump = smoothstep(0.35, 0.9, fract(ph));
  float fr = fract(ang * 26.0 + rad * 9.0);
  float thread = smoothstep(0.12, 0.5, fr) * smoothstep(0.95, 0.55, fr);
  float gap = step(0.25, h);
  diffuseColor.a *= clamp((0.12 + 0.95 * lump) * (0.35 + 0.65 * thread) * gap + 0.04, 0.0, 1.0);
}`);
    });
    m.needsUpdate = true;
  }

  _near(at) { return at.distanceTo(this.sphere.center) <= SIM_DIST; }
  _inView(frustum) { return frustum.intersectsSphere(this.sphere); }

  _tick() {
    if (this.sprayT) this.sprayT.value = this.time;
    if (this.pending?.length) this._startPending();
  }
}
