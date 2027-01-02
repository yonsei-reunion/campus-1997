// The campus cells' stand-ins from far off (web/src/farlod.js), made by the game itself and written out for a phone
// short of memory (web/src/util.js LITE). Such a phone sets in only the cells within 250 m of the view, so it never
// had them to make the stand-ins from: the halls past 250 m were not drawn (docs/tech/성능.md 「4 GB 아이폰」). Now it
// takes each cell's stand-in from here, smaller on the GPU than the 24 MB the desktop makes:
//   position  int16 x 3 (+ pad), round the mesh's middle at one scale for all three axes (the normals stay as they are)
//   normal    int8 x 4 · solid uint16 x 4 (colour, roughness and metalness: farlod.js) · bake uint8 x 4 (baked ones)
//   index     uint16 (uint32 past 65535 vertices)
// web/public/assets/models/far/<cell file>.bin, and far/index.json: the meshes of each with their offsets, and the
// sha1 of the two GLBs the cells are cut from (web/vite.config.js offers the stand-ins only while they match).
//
// Run it after the halls or landmarks change (after blender/build.py and before or after bake_sun_shadows.mjs):
//   tools/vite.sh start          (the port it prints)
//   node tools/far_cells.mjs <port>
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { openGame, ROOT } from './lib/game.mjs';

const port = process.argv[2] || '5197';
const OUT = path.join(ROOT, 'web/public/assets/models/far');
const sha1 = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');

const g = await openGame({ port, settle: 1000 });
try {
  await g.page.waitForFunction(() => window.__y97.campusLoaded, null, { timeout: 600_000, polling: 1000 });
  const cells = await g.eval(() => {
    const out = [];
    for (const f of window.__y97.chunks.files) {
      if (!f.far) continue;
      const meshes = [];
      for (const m of f.far.group.children) {
        const a = m.geometry.attributes;
        meshes.push({ kind: m.name.split('|')[1], pos: [...a.position.array], nrm: [...a.normal.array], solid: [...a.solid.array],
          bake: a.bake ? [...a.bake.array] : null, idx: [...m.geometry.index.array] });
      }
      out.push({ file: f.file, kind: f.kind, meshes });
    }
    return out;
  });
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const index = { src: {}, cells: {} };
  for (const kind of ['buildings', 'landmarks']) index.src[kind] = sha1(path.join(ROOT, `web/public/assets/models/campus_${kind}.glb`));
  let total = 0, verts = 0;
  for (const c of cells) {
    const parts = [], list = [];
    let off = 0;
    const put = (arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); parts.push(b); const at = off; off += b.length; const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; } return at; };
    for (const m of c.meshes) {
      const n = m.pos.length / 3;
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < m.pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], m.pos[i]); hi[k] = Math.max(hi[k], m.pos[i]); }
      const mid = lo.map((v, k) => (v + hi[k]) / 2), half = Math.max(...hi.map((v, k) => (v - lo[k]) / 2), 1e-3);
      const pos = new Int16Array(n * 4), nrm = new Int8Array(n * 4);
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) {
          pos[i * 4 + k] = Math.round(((m.pos[i * 3 + k] - mid[k]) / half) * 32767);
          nrm[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, m.nrm[i * 3 + k])) * 127);
        }
      }
      const solid = Uint16Array.from(m.solid);
      const bake = m.bake ? Uint8Array.from(m.bake, (v) => Math.round(v / 257)) : null;
      const idx = n > 65535 ? Uint32Array.from(m.idx) : Uint16Array.from(m.idx);
      list.push({ kind: m.kind, n, ni: idx.length, i32: n > 65535 ? 1 : 0, mid: mid.map((v) => +v.toFixed(4)), half: +half.toFixed(5),
        pos: put(pos), nrm: put(nrm), solid: put(solid), bake: bake ? put(bake) : null, idx: put(idx) });
      verts += n;
    }
    const body = Buffer.concat(parts);
    fs.writeFileSync(path.join(OUT, c.file.replace(/\.glb$/, '.bin')), body);
    index.cells[c.file] = list;
    total += body.length;
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index) + '\n');
  console.log(`${cells.length} cells, ${verts} vertices, ${(total / 1048576).toFixed(1)} MB -> ${path.relative(ROOT, OUT)}`);
} finally {
  await g.close();
}
