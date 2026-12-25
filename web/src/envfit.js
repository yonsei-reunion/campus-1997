import { Vector3 } from 'three';

// The light the environment throws on a face, as nine numbers a colour instead of a map to look up: what three reads of
// its PMREM map at roughness 1 (the diffuse light) is so blurred that a quadratic of the direction holds it. Fitted once
// to the 6 x 16 x 16 texels of that level, the faces that look up weighing most (it is for the ground, terrain.js).
// The error is 0.6 % on level ground and up to 4 % on a slope of 45 degrees (`worst`).
// The nine: 1, x, y, z, xy, yz, zx, x^2 - z^2, y^2 (world direction, unit).
export const ENV_TERMS = 9;
const terms = (x, y, z) => [1, x, y, z, x * y, y * z, z * x, x * x - z * z, y * y];
const FACE = [(u, v) => [1, v, u], (u, v) => [-u, 1, -v], (u, v) => [-u, v, 1], (u, v) => [-1, v, -u], (u, v) => [-u, -1, v], (u, v) => [u, v, -1]];     // (cube_uv_reflection_fragment getUV, the other way)
export const TILE = 16, LEVEL = 6;          // (three's cubeUV_minTileSize; its extra levels: roughness 1 is the sixth)

export function fitEnv(texels, width = TILE * 3) {
  const N = ENV_TERMS, A = Array.from({ length: N }, () => new Float64Array(N + 3)), at = [];
  for (let f = 0; f < 6; f++) for (let j = 1; j < TILE - 1; j++) for (let i = 1; i < TILE - 1; i++) {     // (a texel's border repeats its neighbour face)
    const u = (i - 0.5) / (TILE - 2) * 2 - 1, v = (j - 0.5) / (TILE - 2) * 2 - 1;
    const d = FACE[f](u, v), l = Math.hypot(...d), [x, y, z] = d.map((c) => c / l);
    const w = Math.max(y, 0.05) ** 4 / l ** 3, t = terms(x, y, z);
    const p = ((f > 2 ? TILE : 0) + j) * width + (f % 3) * TILE + i, c = [0, 1, 2].map((k) => texels[p * 4 + k]);
    at.push([t, c, y]);
    for (let a = 0; a < N; a++) {
      for (let b = 0; b < N; b++) A[a][b] += w * t[a] * t[b];
      for (let k = 0; k < 3; k++) A[a][N + k] += w * t[a] * c[k];
    }
  }
  for (let a = 0; a < N; a++) {                  // (Gauss - Jordan)
    let m = a;
    for (let r = a + 1; r < N; r++) if (Math.abs(A[r][a]) > Math.abs(A[m][a])) m = r;
    [A[a], A[m]] = [A[m], A[a]];
    for (let r = 0; r < N; r++) if (r !== a) {
      const q = A[r][a] / A[a][a];
      for (let b = a; b < N + 3; b++) A[r][b] -= q * A[a][b];
    }
  }
  const sh = A.map((r, a) => [0, 1, 2].map((k) => r[N + k] / r[a]));
  // the worst of the faces that look up by more than 45 degrees, as a share of the light there
  let worst = 0;
  for (const [t, c, y] of at) if (y > 0.7) for (let k = 0; k < 3; k++) worst = Math.max(worst, Math.abs(t.reduce((s, v, a) => s + v * sh[a][k], 0) / c[k] - 1));
  return { sh: sh.map((c) => new Vector3(...c)), worst };
}
