// GLSL shared by the waters drawn with Ultra Water (https://github.com/Humpalumps/Ultra-Water, MIT; ./ultra-water/):
// 활천대's pool (./fountain.js) and 청송대's brook (./brook.js). From its OceanSurface.js: the hash and the Poisson
// draw of the glints, a value noise, and the Cauchy-Poisson rings of something falling into the water (rippleGLSL); and the
// steps of the two main()s that are the same: the declarations (waterPars), the normal and its roughness, the light,
// Fresnel, the sun's reflection with its glints, the end. What is under the water, its shadows and its mirror image
// are each water's own.
// n: how many impacts the shader holds (uniform vec4 uImpact[n]: x, z (world), age (s), amplitude (m); uniform float
// uImpactSize[n]: the splash's radius, m)
export const rippleGLSL = (n) => /* glsl */`
// --- Ultra Water (OceanSurface.js): hash, Poisson draw, impact rings ---------------------------------------------
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float poisson(float lam, float u) {
  if (lam > 12.0) return max(0.0, floor(lam + sqrt(lam) * (u - 0.5) * 3.4 + 0.5));
  float k = 0.0, p = exp(-lam), s = p;
  for (int i = 0; i < 24; i++) { if (u <= s) break; k += 1.0; p *= lam / k; s += p; }
  return k;
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
// Ripple rings from objects hitting the water (Cauchy-Poisson): by stationary phase a
// point impulse gives local wavenumber k = g t^2 / (4 r^2) at radius r and phase k r, so
// long waves race ahead and short ones trail inside. A splash of radius L excites
// ~ (kL)^2 exp(-(kL)^2); kMax band-limits to what the pixel can show.
// Returns (height, dh/dx, dh/dz).
vec3 impactWaves(vec2 xz, float kMax) {
  vec3 o = vec3(0.0);
  for (int i = 0; i < ${n}; i++) {
    vec4 e = uImpact[i];
    if (e.w <= 0.0) continue;
    vec2 dv = xz - e.xy;
    float r = length(dv) + 1e-3, L = uImpactSize[i];
    float k = 9.81 * e.z * e.z / (4.0 * r * r);
    float kl2 = k * k * L * L;
    float amp = e.w * 2.72 * kl2 * exp(-kl2 - k * k / (kMax * kMax) - 0.9 * e.z) * L / (L + r);
    float ph = k * r;
    o.x += amp * cos(ph);
    o.yz += dv / r * (amp * k * sin(ph));
  }
  return o;
}
`;

// the fragment shader's head: three's chunks, the uniforms surface.js sets, the functions above
export const waterPars = (n) => /* glsl */`
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <cube_uv_reflection_fragment>

uniform sampler2D uEnvMap;
uniform float uEnvI;
uniform sampler2D uSlope0, uSlope1, uSlope2, uSlope3;
uniform vec4 uLength;
uniform sampler2D uCaustics;
uniform float uCausticL, uCausticOn;
uniform float uTime;
uniform vec3 uSunDir, uSunColor, uSkyColor;
uniform vec3 uAbsorb, uScatter;
uniform vec4 uImpact[${n}];      // x, z (world), age (s), amplitude (m)
uniform float uImpactSize[${n}];
varying vec3 vWorld;
${rippleGLSL(n)}`;

// slope, variance, V -> Nrm, alpha (and alpha2), NoV
export const NORMAL_GLSL = /* glsl */`
  vec3 Nrm = normalize(vec3(-slope.x, 1.0, -slope.y));
  // geometric specular AA (Kaplanyan): normal change across the pixel adds variance
  vec3 dndx = dFdx(Nrm), dndy = dFdy(Nrm);
  float geoVar = min(0.25 * (dot(dndx, dndx) + dot(dndy, dndy)), 0.18);
  float alpha2 = 0.0004 + variance.x + variance.y + geoVar;
  float alpha = sqrt(alpha2);
  float NoV = max(dot(Nrm, V), 1e-4);
`;

// sun (its colour, in shadow or not) -> sun under the clouds, ambient
export const LIGHT_GLSL = /* glsl */`
  #if defined( Y97_ATMOS ) && defined( USE_FOG )
    sun *= y97Cloud(vWorld);     // the drifting cloud shadows (materials.js globalPatch)
  #endif
  // irradiance from the sky (pre-filtered environment, as three's getIBLIrradiance) and the hemisphere light
  vec3 ambient = PI * textureCubeUV(uEnvMap, vec3(0.0, 1.0, 0.0), 1.0).rgb * uEnvI + uSkyColor;
`;

// alpha, NoV -> F (and F0)
export const FRESNEL_GLSL = /* glsl */`
  // Fresnel with roughness-aware F90 (Lagarde) so the rough parts don't go white
  const float F0 = 0.02;
  float F90 = max(1.0 - 0.7 * sqrt(alpha), F0);
  float F = F0 + (F90 - F0) * pow(1.0 - NoV, 5.0);
`;

// Nrm, V, NoV, alpha, F0, sun, xz, fw -> spec
export const SUN_SPEC_GLSL = /* glsl */`
  // sun specular: GGX, alpha floored so the sun acts as a small area light
  vec3 L = uSunDir;
  float NoL = max(dot(Nrm, L), 0.0);
  float aS = max(alpha, 0.015);
  float aS2 = aS * aS;
  vec3 H = normalize(L + V);
  float NoH = max(dot(Nrm, H), 0.0);
  float dd = NoH * NoH * (aS2 - 1.0) + 1.0;
  float D = aS2 / (PI * dd * dd);
  float vis = 0.5 / (NoL * sqrt(NoV * NoV * (1.0 - aS2) + aS2) + NoV * sqrt(NoL * NoL * (1.0 - aS2) + aS2) + 1e-5);
  float Fs = F0 + (1.0 - F0) * pow(1.0 - max(dot(V, H), 0.0), 5.0);
  vec3 spec = sun * (PI * D * vis * Fs * NoL);
  // glitter (Ultra Water): the lobe as a finite number of facets per pixel-sized cell, twinkling
  if (dot(spec, vec3(1.0)) > 0.02) {
    const float FACETS = 6e4;   // per m^2 (calibration knob)
    float lf = log2(fw) + 1.0;
    float l0 = floor(lf);
    float per = FACETS * D * NoH * 6.8e-5 / (4.0 * max(dot(V, H), 0.05));
    float m = 0.0;
    for (int j = 0; j < 2; j++) {
      float l = l0 + float(j), sz = exp2(l);
      vec2 cell = floor(xz / sz);
      float lam = per * sz * sz;
      float tt = uTime * 3.0 + hash12(cell + l * 17.17) * 64.0, it = floor(tt);
      float n0 = poisson(lam, clamp(hash12(cell * 1.31 + it * 3.7), 1e-4, 0.9999));
      float n1 = poisson(lam, clamp(hash12(cell * 1.31 + (it + 1.0) * 3.7), 1e-4, 0.9999));
      m += (j == 0 ? 1.0 - (lf - l0) : lf - l0) * min(mix(n0, n1, smoothstep(0.0, 1.0, tt - it)) / max(lam, 1e-4), 30.0);
    }
    spec *= mix(1.0, m, 0.8);
  }
`;

// body, refl, F, churn, spec -> the colour
export const END_GLSL = /* glsl */`
  vec3 col = body * (1.0 - F) + refl * F * (1.0 - churn * 0.6) + spec;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
`;
