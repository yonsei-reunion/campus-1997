// GLSL shared by the waters drawn with Ultra Water (https://github.com/Humpalumps/Ultra-Water, MIT; ./ultra-water/):
// 활천대's pool (./fountain.js) and 청송대's brook (./brook.js). From its OceanSurface.js: the hash and the Poisson
// draw of the glints, a value noise, and the Cauchy-Poisson rings of something falling into the water.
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
