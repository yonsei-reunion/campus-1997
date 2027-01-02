// What comes in after the loading screen: the halls' and landmarks' cells the nearest first (src/chunks.js), the textures at
// their full size, the town outside the gate (campus_town.glb); and, on a phone short of memory, the cells and the town
// taken out again when the view has left them. main.js calls it once, the loop already running.
import * as THREE from 'three';
import { texturesReady, upgradeTextures, globalPatch } from './materials.js';
import { loading } from './loading.js';
import { ev } from './gpulog.js';
import { loadGLB, holdStill } from './world.js';
import { solidMap, TownCover } from './towncover.js';
import { lazyBVH } from './player.js';
import { addTown } from './town.js';
import { compileLate } from './warmup.js';
import { $, MOBILE, LITE, SKIP } from './util.js';

// m: the halls' cells a phone short of memory sets in round the view (as far as the loading screen's own, chunks.js
// NEAR_R), and how far from it one is kept before it is taken out again (chunks.js stream). In the middle of the
// campus the cells within 250 m are 62 MB of vertices, within 350 m 87 MB, within 450 m 100 MB, of 141 MB in all
const LITE_REACH = 250, LITE_KEEP = 330;
const LITE_TOWN = 300;                  // m north of the gate: nearer than this (or south of it) such a phone takes the town in
const LITE_TOWN_KEEP = 380;             // ... and farther than this it takes it out again

// o: { renderer, scene, camera, campus, lib, chunks, kitCull, shadows, sunMap, forest, terrain, brookWater, player, indoors, bird,
//   traffic, street, models: the models' folder,
//   late: { cover: the town's cover (towncover.js) once it is in, town: is the town in }, written here, read by main.js,
//   steppedOver(mesh): not a wall to the walker, farScenery(mesh): the far hills and the sky, share(root): one program for
//   materials that could (main.js), festivalBanner(): the season's banner among the town's,
//   coverable: the campus's own meshes that the town's houses may hide }
export function bringRest({ renderer, scene, camera, campus, lib, chunks, kitCull, shadows, sunMap, forest, terrain, brookWater, player, indoors, bird,
  traffic, street, models, late, steppedOver, farScenery, share, festivalBanner, coverable }) {
  const at = () => { const f = bird.active ? bird.focus : camera.position; return [f.x, -f.z]; };        // (where the view is, campus x, y)
  const cellsIn = LITE ? chunks.nearIn : chunks.allIn;
  // the rest of the halls and landmarks, the nearest to the view first (src/chunks.js); each set in once its
  // textures are in and its shaders compiled: then the walker's walls, the sun's shadows and the atmosphere take it
  chunks.renderer = renderer;
  chunks.camera = camera;
  chunks.late = true;
  chunks.onPrepare = (g) => {
    g.traverse((o) => { for (const m of [].concat(o.material || [])) globalPatch(m); });
    sunMap.patchScene(g, farScenery);
    share(g);
  };
  chunks.onAdd = (meshes) => {
    for (const o of meshes) {
      if (steppedOver(o)) continue;
      lazyBVH(o);
      player.walls.push(o);
    }
    brookWater?.adopt(meshes);
    shadows.added(meshes);
  };
  // (a cell taken out again on a phone short of memory: out of the walls, the outdoor ones too while a room is entered)
  chunks.onDrop = (meshes) => {
    const gone = new Set(meshes);
    for (const walls of new Set([player.walls, indoors.saved?.walls])) {
      if (!walls) continue;
      let n = 0;
      for (const o of walls) if (!gone.has(o)) walls[n++] = o;
      walls.length = n;
    }
    brookWater?.drop(meshes);
    shadows.added(meshes);
  };
  // (a phone short of memory: the cells round the view only, chunks.js stream)
  if (!SKIP.has('stream')) chunks.stream(at, LITE ? LITE_REACH : Infinity, LITE ? LITE_KEEP : Infinity);
  // (a phone short of memory sets in only the cells within LITE_REACH, and takes the others' stand-ins made already)
  if (!LITE) chunks.startFar();
  else if (!SKIP.has('far')) chunks.liteFar(models + 'far/', at);
  // what never moves out of the frame's matrix update (world.js holdStill): the cells' two groups (their meshes and
  // stand-ins stand at the origin) and the kits' parts (they move their instances, never themselves)
  for (const g of Object.values(chunks.groups)) holdStill(g);
  for (const st of kitCull.sets) for (const d of [st.near, st.far, st.far2, st.far3]) if (d) for (const m of d.parts) if (m.parent === scene) holdStill(m);
  // then the big textures at full size, where the loading screen had their smaller copies (materials.js laterFull)
  // (and the late textures: the far trees' impostors drawn again with their leaves, the shadows with them)
  cellsIn.then(() => (SKIP.has('late') ? null : upgradeTextures())).then(() => {
    const shows = (root, names) => { let y = false; root.traverse((o) => { if (o.isMesh && names.has(o.material?.name)) y = true; }); return y; };
    const kinds = Object.keys(forest.impostors).filter((k) => shows(forest.kits[k], lib.lateNames));
    if (kinds.length) forest.renderImpostorsOf(renderer, kinds);
    shadows.invalidate();
  });
  // the town beyond the gate: its houses, 신촌 로터리's landmarks and signs, the bridge (campus_town.glb, 1.3 MB), down
  // while the title card is up rather than on the loading screen (2026-11-16). __y97.townLoaded: for the tools that
  // shoot or bake (tools/snapshots.mjs, tools/bake_sun_shadows.mjs)
  window.__y97.townLoaded = !campus.town;
  // (set in once its textures are in and its shaders compiled, as a late campus cell is: set in at once, the first
  // look south linked its seven programs in one frame, a 90 - 120 ms gap)
  const loadTown = () => (window.__y97.townReady ??= loadGLB(models + 'campus_town.glb').then(async (g) => {
    ev('동네 받음');
    const hold = new THREE.Group();
    addTown(hold, g, lib, terrain.material);
    for (const o of hold.children) sunMap.patchScene(o, farScenery);
    share(hold);
    await texturesReady([hold]);
    await compileLate(renderer, hold, camera, scene);
    const parts = [...hold.children];
    for (const o of parts) scene.add(o);
    festivalBanner();
    if (MOBILE && !SKIP.has('cover')) {
      if (!late.cover) {
        const { blocks, landmarks = [] } = campus.town;
        kitCull.cover = chunks.cover = late.cover = new TownCover(solidMap(blocks, new Set(landmarks.map((d) => d.block))));
        late.cover.whole = SKIP.has('squares');
        chunks.movers = [...traffic.cars, ...(street?.cars ?? [])];
      }
      const town = [];
      for (const o of parts) o.traverse((m) => { if (m.isMesh) town.push(m); });
      chunks.coverable = [...coverable, ...town];
      late.town = true;
    }
    return parts;
  }).catch((e) => console.warn('no campus_town.glb:', e)).finally(() => { window.__y97.townLoaded = true; }));
  // (what comes after the loading screen is in: a page that the browser closes before this died of it, loading.js)
  if (!campus.town) cellsIn.then(() => loading.settled());
  else if (!LITE) Promise.all([loadTown(), cellsIn]).then(() => loading.settled());
  else {
    // A phone short of memory: the town not behind the title card (an iPhone with 4 GB had its page closed there,
    // seconds after the loading screen, 2026-12-16) but once the walk or the flight is under way and within LITE_TOWN
    // of the gate. Its houses come into view then, as a late cell's halls do.
    // Taken out again past LITE_TOWN_KEEP (its 27 MB of vertices were the largest part a long tour added, and an
    // iPhone 13's page was closed 4.5 minutes into one: docs/tech/성능.md 「4 GB 아이폰」), and in again when the view comes
    // back (the file from the browser's cache).
    cellsIn.then(() => loading.settled());
    let town = null;                       // its parts in the scene
    setInterval(() => {
      if (!$('#intro').hidden) return;
      const north = at()[1] - campus.spawn.pos[1];
      if (town && north > LITE_TOWN_KEEP) {
        for (const g of town) { g.removeFromParent(); g.traverse((o) => o.geometry?.dispose()); }
        town = null;
        late.town = false;
        chunks.coverable = [];
        window.__y97.townReady = null;
        ev('동네 치움');
        return;
      }
      // (not while the cells a walk or a flight was set down among still come in, and no cell while the town does)
      if (town || window.__y97.townReady || north > LITE_TOWN || chunks.arrivals.size) return;
      chunks.hold = loadTown().then((parts) => { town = parts ?? null; }).finally(() => { chunks.hold = null; });
    }, 1000);
  }
}
