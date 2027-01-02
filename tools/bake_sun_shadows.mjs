// Bake the campus's static sun shadow (web/src/bakedshadow.js) into web/public/assets/textures/sun_shadow.webp, and
// the height of the walked surface over the terrain it lies on (terraces, plinths, flights) into sun_ground.webp.
// sun_shadow.webp holds the town south of the campus too (정문 밖, 연세로, 신촌 로터리), coarser, in slices east of the
// campus's block (bakedshadow.js TOWN_RECT, SUN_MAP_GLSL).
// Run it after anything that casts a shadow or is walked on has changed (buildings, trees, shrubs, props, parked
// cars, the amphitheater) or the sun:
//   cd web && npm run dev          (any port; the page is opened in desktop mode: the bake uses the shadow map)
//   node tools/bake_sun_shadows.mjs [port=5197]
// Opens the game with tools/lib/game.mjs (Playwright's Chromium, one headless page at a time). Writes 8-bit grey
// values as lossless WebP (they are the source: no PNG is kept), row 0 = north.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { openGame } from './lib/game.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, '../web/public/assets/textures/sun_shadow.webp');
const OUT_GROUND = path.join(here, '../web/public/assets/textures/sun_ground.webp');
const port = process.argv[2] || '5197';

const py = path.join(here, '../.venv/bin/python'), PY = fs.existsSync(py) ? py : 'python3';
// 8-bit grey values as a lossless WebP (tools/webp_textures.py): node has no encoder of its own
function webp(w, h, data, out) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'y97-sun-')), raw = path.join(tmp, 'grey.raw');
  fs.writeFileSync(raw, data);
  const r = spawnSync(PY, [path.join(here, 'webp_textures.py'), '--grey', raw, String(w), String(h), out], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  if (r.status !== 0) { console.error(`${out} not written`); process.exit(1); }
}

// (the default wait of openGame includes the town and the far cells of the halls, which come after the loading screen)
const game = await openGame({ port, size: [800, 600], settle: 0 });
await game.season('summer', 8000);     // the leaves of May (April and October differ little)
const t0 = Date.now();
const res = await game.eval(async () => {
  const { width, height, data, lift } = await window.__y97.bakeSunMap();
  const b64 = (a) => {
    let s = '';
    for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
    return btoa(s);
  };
  return { w: width, h: height, b64: b64(data), lw: lift.width, lh: lift.height, lift: b64(lift.data) };
});
for (const e of game.shownErrors()) console.log('console', e);
await game.close();
const { w, h } = res, data = new Uint8Array(Buffer.from(res.b64, 'base64')), lift = new Uint8Array(Buffer.from(res.lift, 'base64'));
webp(w, h, data, OUT);
webp(res.lw, res.lh, lift, OUT_GROUND);
{                                                    // (and what the loading screen takes first of it)
  const f = spawnSync(PY, [path.join(here, 'first_textures.py')], { stdio: 'inherit' });
  if (f.status !== 0) console.warn('no first copies of the sun map: run python tools/first_textures.py');
}
let lit = 0, raised = 0, top = 0, full = 0;
for (const v of data) lit += v;
// (the town's slices: the columns east of the campus's 3200, the rows they fill)
let tl = 0, tn = 0;
for (let r = 0; r < h; r++) for (let c = 3200; c < w; c++) { const v = data[r * w + c]; if (v < 255) { tl += v; tn++; } }
for (const v of lift) { if (v >= 10) raised++; if (v > top) top = v; if (v === 255) full++; }
const MB = (f) => (fs.statSync(f).size / 1e6).toFixed(2);
console.log(`baked ${w}x${h} in ${((Date.now() - t0) / 1000).toFixed(0)} s, mean ${(lit / data.length / 255).toFixed(3)} -> ${OUT} (${MB(OUT)} MB)`);
console.log(`town slices: ${(tn / 1e6).toFixed(2)} M texels in some shadow, mean of those ${(tl / Math.max(1, tn) / 255).toFixed(3)}`);
// (sun_ground: 0.05 m a level, src/bakedshadow.js LIFT_STEP; 255 = 12.75 m or more)
console.log(`walked surface: ${(raised / lift.length * 100).toFixed(1)} % of the texels 0.5 m or more over the terrain, highest ${(top * 0.05).toFixed(2)} m` +
  `${full ? ` (${full} texels clipped)` : ''} -> ${OUT_GROUND} (${MB(OUT_GROUND)} MB)`);
