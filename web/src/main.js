import '@fontsource/noto-sans-kr/400.css';
import '@fontsource/noto-sans-kr/700.css';
import '@fontsource/jua/400.css';
import '@fontsource/hahmlet/800.css';
import '@fontsource/do-hyeon/400.css';
import './onepage.js';           // (first: the games left behind in the back button's memory go before this one asks for any)
import * as THREE from 'three';
import { loadEnv } from './env.js';
import { MaterialLibrary, SEASONS, SEASON_ORDER, texturesReady, texCount, updatePcss, PROBE, uploadEarly, upgradeTextures, texturesFull } from './materials.js';
import { orderDownloads, texturesFirst } from './materials.js';
import { loading, fetchCounted } from './loading.js';
import { tallyGpu, ev, hog } from './gpulog.js';
import { ATMOS, globalPatch, oneProgram, setupAtmosphere, updateAtmosphere } from './materials.js';
import { Heightfield, makeNearTerrain, makeSouthTerrain, makeFarTerrain, makeFarForest, makeSummitTower, makeCity, raiseHills, makeSky, drapeHeight, meshHeight, nearTiles, farTiles, patchTiles } from './terrain.js';
import { loadGLB, prefetch, glbMaterials, bindMaterials, InstancedKit, KitCuller, Forest, holdStill, restDecoders, decodersAtOnce } from './world.js';
import { chunkIndex, nearUrls, CampusChunks } from './chunks.js';
import { solidMap, TownCover } from './towncover.js';
import { Grass } from './grass.js';
import { shrubFar2, far2Ready } from './hedges.js';
import { treeMidReady } from './treemid.js';
import { treeSeason } from './impostors.js';
import { Fall } from './fall.js';
import { FALL } from './litter.js';
import { Player, Colliders, lazyBVH, bvhInWorker } from './player.js';
import { wallOf, clearEntrances } from './hallwalls.js';
import { WalkArea } from './walkarea.js';
import { Doors, INDOOR_KINDS } from './doors.js';
import { Indoors } from './indoors.js';
import { MiniGames } from './minigames.js';
import { makeBoard, makeBankBoard } from './noticeboard.js';
import { UI } from './ui.js';
import { Post } from './post.js';
import { Path, makeBanners, Crowd, Traffic, BoothGates, CAR_COLORS } from './life.js';
import { makeGatePosters } from './posters.js';
import { Cast, PEOPLE, STUDENTS, HEROES, HERO, heroScale, portraits, castFiles, askFaces, play } from './characters.js';
import { BirdsEye } from './birdseye.js';
import { SunShadows, DYNAMIC_LAYER } from './shadows.js';
import { GlassProbe } from './glassprobe.js';
import { TouchControls } from './touch.js';
import { AutoScale, scaleRules } from './autoscale.js';
import { Memos, siteBoards } from './memos.js';
import { onulBoards } from './onulboards.js';
import { WalkLabels } from './labels.js';
import { Bubbles } from './talk.js';
import { FountainWater } from './water/fountain.js';
import { BrookWater } from './water/brook.js';
import { Birthday } from './birthday.js';
import { startPlaces, NORTH, AREAS, OTHER_AREA } from './places.js';
import { SunMap, bakeSunMap } from './bakedshadow.js';
import { Blobs } from './blobs.js';
import { Birds } from './birds.js';
import { flagWind } from './flags.js';
import { Decals } from './decals.js';
import { Curbs } from './curbs.js';
import { Verge } from './verge.js';
import { Sound, VOLUME } from './audio.js';
import { addTown, Street } from './town.js';
import { CAR_BODY } from './carmesh.js';
import { compileInSlices, compileLate, compilePasses, drawInSlices, paintTurn, watchContext, parallelCompile } from './warmup.js';
import { GAME_LIST, GAME_SEASON, INDOOR_LIST, LIB_FLOORS } from './games.js';
import { DigiCam } from './digicam.js';
import { Cassette, TapeShop } from './tapes.js';
import { BookTable } from './books.js';
import { pickBooks } from './books97.js';
import { ago } from './dolt.js';
import { $, MOBILE, LITE, SKIP, GPULOG, HOG, DEVTEST, newerDeploy, safeGet, safeSet, copyButton, gameUrl, GAMES, mulberry, countBy, polylineLength, closestOnSegment, placeMatrix } from './util.js';

const canvas = $('#view');
// ./?game=<key> (src/games.js): the start card of that mini game (quick, below)
const GAME_PARAM = new URLSearchParams(location.search).get('game');
// a friend's bag of books (?indoor=bookshop&books=<id>.<id>…, src/books.js bagUrl): read before the address is tidied
const BAG_PARAM = pickBooks(new URLSearchParams(location.search).get('books'));
// 자료 출처 · 고마운 분들 · 새 소식 · 캠퍼스 사람들: the first page alone (its tabs), the title card's 「홈」 and the menu's link
// go there; ./play.html?credits (the address the game's own card had) opens that tab
if (new URLSearchParams(location.search).has('credits')) location.replace('./#credits');
// the title card's tabs (캠퍼스 산책 · 미니 게임 · 실내 · 조작법): one panel at a time, arrow keys between the tabs
const introTabs = [...document.querySelectorAll('.intro-tabs [role=tab]')];
const showTab = (tab, focus = false) => {
  for (const t of introTabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    $(`#${t.getAttribute('aria-controls')}`).hidden = !on;
  }
  if (focus) tab.focus();
};
for (const t of introTabs) {
  t.addEventListener('click', () => showTab(t));
  t.addEventListener('keydown', (e) => {
    const shown = introTabs.filter((x) => x.offsetParent);
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    showTab(shown[(shown.indexOf(t) + d + shown.length) % shown.length], true);
  });
}
showTab($('#tab-walk'));
// the address without that parameter (kept in place: a reload or a shared link does not do it again)
const dropParam = (key) => {
  const q = new URLSearchParams(location.search);
  if (!q.has(key)) return;
  q.delete(key);
  const rest = q.toString().replace(/=(&|$)/g, '$1');
  history.replaceState(history.state, '', location.pathname + (rest ? `?${rest}` : '') + location.hash);
};
// ./play.html?hero=p04: the first page's 「이 친구로 걷기」 (index.html 캐릭터 탭) picks the hero, kept as if picked here;
// the address loses it, so a reload or a shared link of the walk does not pick it again over a later choice
{
  const q = new URLSearchParams(location.search), h = q.get('hero');
  if (q.has('hero')) {
    if (HEROES.includes(h)) safeSet('y97-hero', h);
    dropParam('hero');
  }
}
let season = safeGet('y97-season');
if (!SEASONS[season]) season = 'summer';
const NOBODY = { x: 1e9, y: 1e9 };       // the player before the walk starts: nobody in the way
// The weights of main()'s steps together: a weight is the hundredths of a second the step before the call takes on a
// desktop (window.__y97.loading.state.marks after a load says; the 90 or so models of trees, shrubs, props and people
// are 1 each, the town outside the gate 20, and the first frames after the last call 190).
const STEPS = 960;

// ------------------------------------------------------------------ progress
// the bar, its percentage and the cards beside it: loading.js. The data files' bytes are counted as they come down.
const progress = (label, weight) => loading.step(label, weight);
// ... and a turn for the browser after it, a frame drawn in it (warmup.js paintTurn): the steps from the trees to the
// shadows ran as one 0.55 s task on a desktop, several seconds on a slow one, with the bar and the browser stopped
const stage = (label, weight) => { progress(label, weight); return paintTurn(); };
// the 「필름」 step's slices: about SLICE ms of work each, a frame drawn between two (40 ms with a yield between left gaps
// of 100 – 150 ms; 20 ms with a frame, 50 – 70 ms, the step as long; 10 ms was 0.1 s longer and no smoother)
const SLICE = 20;
const json = (u) => fetchCounted(u).then((b) => JSON.parse(new TextDecoder().decode(b)));
const MODELS = 'assets/models/';
const CARS = ['sedan', 'sedan2', 'hatch', 'tico', 'taxi', 'van'];
const PROPS = ['lamp_double', 'lamp_quad', 'lamp_arm', 'flag_white', 'planter', 'stone_marker', 'sign_board', 'scooter',
  ...CARS.flatMap((k) => [`car_${k}`, `car_${k}_far`, `car_${k}_far2`]), 'payphone', 'bench', 'recycle_bin', 'guard_booth', 'barrier_arm', 'bollard', 'bollard_stone',
  'tent_kiosk', 'notice_board', 'haetae', 'parking_booth', 'bus', 'glass_board'];
const CAR_FAR = 20;     // parked cars farther than this from the camera: their lighter models (a fifth of the triangles)
// ... and farther than this, their lightest (440 triangles a car against 3,950): from the bird's-eye view over the gate
// some 1,170 cars were in view, 4.5 M triangles of the lighter models (#226)
const CAR_FAR2 = 60;
// ... and farther than this, the lightest made lighter still (hedges.js shrubFar2 on it: some 110 triangles): from the
// gate 1,220 cars were drawn at their lightest, 540 k triangles (TECH_NOTE 「성능: 로딩 · 게임 중 측정 (2026-11-27)」)
const CAR_FAR3 = 150;
// phones: no parked car drawn farther than this (the 1997 aerial scans put 506 on the campus; from the gate some 460
// were in view, 1.6 M triangles of the lighter models, most of them behind 백양로's trees)
const CAR_MAX_MOBILE = 250;
// m: the halls' cells a phone short of memory sets in round the view (as far as the loading screen's own, chunks.js
// NEAR_R), and how far from it one is kept before it is taken out again (chunks.js stream). In the middle of the
// campus the cells within 250 m are 62 MB of vertices, within 350 m 87 MB, within 450 m 100 MB, of 141 MB in all
const LITE_REACH = 250, LITE_KEEP = 330;
const LITE_TOWN = 300;                  // m north of the gate: nearer than this (or south of it) such a phone takes the town in
const LITE_TOWN_KEEP = 380;             // ... and farther than this it takes it out again
const SHRUB_R = { topiary_cone: 0.6, azalea_red: 0.62, pine_cloud: 0.3, topiary_dome: 1.0, topiary_egg: 1.15 };   // (walls, m at scale 1; the pine: its trunk)
const FOREST_FAR = 1500;  // the far hills' crowns farther than this: 20 faces (terrain.js makeFarForest)
const SHRUB_FAR = 25;   // shrubs, hedges and flower beds farther than this: theirs (blender/shrubs.py far_version)
const SHRUB_FAR2 = MOBILE ? 50 : 80;    // and farther than this: that without its sprig cards, the body simplified (hedges.js)
// the vegetation campus.json plants: two models of each tree species, one of each shrub (and its lighter one, _far)
const treeFile = (sp, v) => `veg/${sp}_${v}.glb`, shrubFile = (k) => `veg/${k}.glb`;
const treeFiles = (campus) => [...new Set(campus.trees.map((t) => t[0]))].flatMap((sp) => [treeFile(sp, 0), treeFile(sp, 1)]);
const vegFiles = (campus) => treeFiles(campus)
  .concat([...new Set(campus.shrubs.map((s) => s[0]))].flatMap((k) => [shrubFile(k), shrubFile(k + '_far')]));
const bin = (u) => fetchCounted(u).then((b) => new Float32Array(b));
// What stands only farther than this from the start (campus.json spawn) takes its textures after the start button
// (materials.js texturesLate): 2026-12-04 the tulip trees and magnolias (500 m and more), the pansy and summer beds
// and the violet azaleas, 용재 좌상 (368 m: materials.json `at`). Its own textures only: a material that something
// nearer shows too comes as before.
const LATE_R = 300;
// the vegetation's models with what each plants: [file, 'tree' | 'shrub', key]
const vegModels = (campus) => [...new Set(campus.trees.map((t) => t[0]))].flatMap((sp) => [0, 1].map((v) => [treeFile(sp, v), 'tree', sp]))
  .concat([...new Set(campus.shrubs.map((s) => s[0]))].flatMap((k) => [k, k + '_far'].map((f) => [shrubFile(f), 'shrub', k])));
// the material names of those models (list: [[file, kind, key, names]]) that only models standing farther than r
// from (x, y) show
function farOnlyMaterials(list, campus, [x, y], r) {
  const near = {};
  for (const [kind, rows] of [['tree', campus.trees], ['shrub', campus.shrubs]]) {
    for (const [k, px, py] of rows) if (Math.hypot(px - x, py - y) <= r) near[kind + k] = true;
  }
  const far = new Set(), keep = new Set();
  for (const [, kind, key, names] of list) for (const n of names) (near[kind + key] ? keep : far).add(n);
  return new Set([...far].filter((n) => !keep.has(n)));
}

function seasonButtons(v) {
  document.querySelectorAll('[data-season]').forEach((b) => b.classList.toggle('on', b.dataset.season === v));
}
seasonButtons(season);
// the menu's 조작법: the title card's own list of keys (and of fingers on a phone)
$('#pause .howto').append(...[...document.querySelectorAll('#intro .keys, #intro .keys-touch')].map((e) => e.cloneNode(true)));
// 캠퍼스 쪽지 (src/memos.js): the list from the title card at once, the notes in the scene once the walker is in
const memos = new Memos();
memos.load();
memos.openFromUrl();          // (./?memos: the list at once; ./?memo=<id>: the start card, quick below)
// each mini game's address, picked from a list, to copy and send (the title card and the menu)
for (const [pick, text, copy] of [['#game-url-pick', '#shoot-url', '#shoot-copy'], ['#game-url-pause', '#game-url-pause-text', '#game-copy-pause']]) {
  const sel = $(pick);
  for (const [k, name] of Object.entries(GAMES)) sel.appendChild(new Option(name, k));
  sel.value = GAMES[GAME_PARAM] ? GAME_PARAM : Object.keys(GAMES)[0];        // (목록의 첫 게임: src/games.js 순서)
  const show = () => { $(text).textContent = gameUrl(sel.value); };
  sel.addEventListener('change', show);
  show();
  copyButton($(copy), () => gameUrl(sel.value));
}
// ./?memo=<id> (the first page's 「그 자리로 가기」), ./?game=<key> (its 「바로 시작」) and ./?card=<id> (a memory card's
// 「그 자리로 가기」: the walk starts at that card's spot): a start card instead of the whole
// title card (#intro.quick, style.css): what is waiting, then who and which view, and the season unless the note (the
// season it was put in) or the game (games.js GAME_SEASON) says it. Its button goes once the campus is in (main);
// 「출발할 곳 · 다른 게임 고르기」 leaves it for the whole card. Either way the address loses the parameter.
const quick = (() => {
  const q = new URLSearchParams(location.search);
  const memo = q.get('memo'), game = GAMES[GAME_PARAM] ? GAME_PARAM : null, tour = memo === null && !game && q.has('tour');
  const ik = q.get('indoor') ?? '', lf = /^library([1-6])$/.exec(ik);
  const indoor = memo === null && !game && !tour ? (lf ? ik : INDOOR_LIST.find(([k]) => k === ik)?.[0] ?? null) : null;
  const cardId = memo === null && !game && !tour && !indoor ? q.get('card') : null;
  if (memo === null && !game && !tour && !indoor && cardId === null) return null;
  const intro = $('#intro'), card = $('#quick'), row = $('#quick-go-row');
  const when = $('#when-ask'), whenHTML = when.innerHTML, ask = $('#hero-ask'), askText = ask.textContent;
  const [kick, title, desc] = ['.quick-kicker', '.quick-title', '.quick-desc'].map((k) => card.querySelector(k));
  const it = { memo, game, tour, indoor, card: cardId, place: null, note: null, season: null, ready: Promise.resolve(), label: game ? '시작하기' : tour ? '날아서 둘러보기' : indoor ? '들어가기' : '그 자리로 가기' };
  const fix = (s, why) => {
    it.season = s;
    intro.classList.add('season-fixed');
    when.innerHTML = `${game ? '어떻게 해 볼까요?' : '어떻게 걸어 볼까요?'} <small class="hint">${why}: ${SEASONS[s].short}</small>`;
  };
  intro.classList.add('quick');
  card.hidden = row.hidden = false;
  if (tour) {
    kick.textContent = '캠퍼스 둘러보기';
    title.textContent = '날아서 둘러보기';
    desc.textContent = '정문에서 출발해 1997년 캠퍼스의 명소 스물두 곳을 하늘에서 차례로 보여 줘요. 언제든 멈추고 직접 날거나, 내려가 걸을 수 있어요.';
    when.innerHTML = '언제 둘러볼까요? <small class="hint">계절 · 시점</small>';
    ask.textContent = '내려가 걸을 때 누구로 걸을까요?';
  } else if (indoor) {
    const fl = lf && LIB_FLOORS.find(([n]) => n === +lf[1]);
    const [, name, text] = fl ? [indoor, `중앙도서관 ${fl[1]}`, fl[2]] : INDOOR_LIST.find(([k]) => k === indoor);
    kick.textContent = '실내';
    title.textContent = name;
    desc.textContent = text;
    when.innerHTML = '언제 가 볼까요? <small class="hint">계절 · 시점</small>';
  } else if (game) {
    const [, name, text] = GAME_LIST.find(([k]) => k === game);
    kick.textContent = '미니 게임';
    title.textContent = name;
    desc.textContent = text;
    ask.textContent = '누구로 해 볼까요?';
    if (GAME_SEASON[game]) fix(GAME_SEASON[game], '이 게임의 계절');
    else when.innerHTML = '언제 해 볼까요? <small class="hint">계절 · 시점</small>';
  } else if (cardId !== null) {
    kick.textContent = '추억 카드가 있는 곳으로';
    title.textContent = '추억 카드를 찾는 중…';
    when.innerHTML = '언제 걸어 볼까요? <small class="hint">계절 · 시점</small>';
    // (main() calls this once campus.json is in: the landmark of that id, or none)
    it.found = (l) => {
      it.place = l ?? null;
      if (!l) {
        title.textContent = '찾는 추억 카드가 없어요';
        desc.textContent = '아래 「출발할 곳 · 다른 게임 고르기」에서 걸을 곳을 골라 보세요';
        $('#quick-go').hidden = true;
        return;
      }
      title.textContent = l.name;
      desc.textContent = `「${l.title}」 카드가 있는 자리에서 걷기 시작해요. 도착해서 ${MOBILE ? '「추억 보기」 버튼' : 'E 키'}를 누르면 카드가 열려요.`;
    };
  } else {
    kick.textContent = '쪽지가 붙은 곳으로';
    title.textContent = '쪽지를 찾는 중…';
    it.ready = memos.note(memo).then((n) => {
      it.note = n;
      if (!n) {
        title.textContent = '찾는 쪽지는 바람에 날아갔어요';
        desc.textContent = '아래 「출발할 곳 · 다른 게임 고르기」에서 걸을 곳을 골라 보세요';
        $('#quick-go').hidden = true;
        return;
      }
      title.textContent = n.place || '캠퍼스 어딘가';
      desc.textContent = `“${n.text}”`;
      desc.appendChild(Object.assign(document.createElement('small'), { textContent: [n.name, ago(n.created_at)].filter(Boolean).join(' · ') }));
      if (SEASONS[n.season]) fix(n.season, '쪽지를 붙인 계절');
      else when.innerHTML = '언제 걸어 볼까요? <small class="hint">계절 · 시점</small>';
    });
  }
  it.leave = () => {
    intro.classList.remove('quick', 'season-fixed');
    card.hidden = row.hidden = true;
    when.innerHTML = whenHTML;
    ask.textContent = askText;
    dropParam(game ? 'game' : tour ? 'tour' : indoor ? 'indoor' : cardId !== null ? 'card' : 'memo');
  };
  $('#quick-full').addEventListener('click', (e) => { e.currentTarget.blur(); it.leave(); $('#intro .intro-card').scrollTop = 0; });
  return it;
})();

async function main() {
  loading.expect(STEPS);
  texCount.onChange = () => loading.textures(texCount.asked, texCount.done);
  // every model of the loading screen asked for at once (world.js prefetch), the vegetation once campus.json names it;
  // the halls first (the cells of them round the gate, src/chunks.js), the rest at low priority. The environment map
  // comes down with the data. The textures come after the models, those a step below waits for first (materials.js
  // orderDownloads).
  orderDownloads(true);
  if (MOBILE) restDecoders();     // (a phone's memory: the model decoders let go whenever they have nothing to do)
  const halls = ['baekyangro.glb', 'campus_town_ground.glb'].map((f) => MODELS + f);
  prefetch(halls);
  prefetch([...PROPS.map((n) => `${MODELS}props/${n}.glb`), ...castFiles(Object.keys(PEOPLE))], 'low');
  const envHdr = loadEnv();
  const [campus, matDefs, skyMeta, nearData, farData, entrances, southData, northData, ridge, cells] = await Promise.all([
    json('data/campus.json').then((c) => {
      prefetch(vegFiles(c).map((f) => MODELS + f), 'low');
      quick?.found?.(c.landmarks.find((l) => l.id === quick.card));        // (./?card=<id>: the start card names the spot)
      return c;
    }),
    json('data/materials.json'), json('data/sky.json'),
    bin('data/terrain_near.bin'), bin('data/terrain_far.bin'),
    json('data/entrances.json').catch(() => ({ entrances: [] })),
    bin('data/terrain_south.bin').catch(() => null),        // 신촌 로터리: the patch south of the grid
    bin('data/terrain_north.bin').catch(() => null),        // 무악학사 · 북문: the patch north of it
    json('data/terrain_ridge.json').catch(() => null),       // 백운대 and its neighbours past the far ring's north edge
    // (the cells round the gate asked for as soon as the list is in: it names the gate too)
    chunkIndex(MODELS, json).then((ix) => { if (ix.spawn) prefetch(nearUrls(ix, ix.spawn)); return ix; }),
  ]);
  progress('지형 데이터를 펼치는 중…', 60);

  // ---------------------------------------------------------------- renderer / scene
  if (DEVTEST) import('./devtest.js');
  if (GPULOG) tallyGpu(canvas);      // (a real phone's trial: what the context asks the GPU for, gpulog.js)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  watchContext(canvas);           // (the GPU lost: a reload, not a page that stays where it was)
  const scale0 = Math.min(devicePixelRatio, 1.5);       // (and down from there where the frames are slow: autoScale below)
  renderer.setPixelRatio(scale0);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;        // (with post.js TONE: middle grey about where 1.05 had it, the whites higher)
  // Phones: no shadow maps. On a Pixel 10 (PowerVR DXT) the shadow pass crashes Chrome's GPU process
  // (SIGSEGV in the driver's LoadTextureState -> WebGL context lost -> white screen) at any map size.
  renderer.shadowMap.enabled = !MOBILE;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  uploadEarly(renderer);          // (each texture to the GPU as it comes)

  const scene = new THREE.Scene();
  // switches fog on (USE_FOG) for every material; what they draw is the height fog of materials.js ATMOS (globalPatch)
  const fogColor = new THREE.Color(0xc4cfd8);
  scene.fog = new THREE.FogExp2(fogColor, 0.0003);
  const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.1, 17000);

  const lib = new MaterialLibrary(matDefs);
  lib.setSeason(season);
  treeSeason(season);
  lib.setLate(new Set(), campus.spawn.pos, LATE_R);       // (the statues' bronze by where it stands: materials.json at)
  // the halls' textures asked for as soon as their files are in, not once they are parsed and merged
  for (const u of halls) glbMaterials(u).then((names) => { for (const n of names) if (lib.defs[n]) lib.get(n); });
  // ... and the trees' (their impostors are drawn from them) and the people's faces before every other texture: the
  // steps from the trees to the shadows wait for these, and can then work while the rest still comes down. Once every
  // vegetation model is in, so that what only far ones show is known first (LATE_R)
  texturesFirst(askFaces).catch(() => {});      // (Cast.load reports it)
  const vegNames = Promise.all(vegModels(campus).map(([f, kind, key]) => glbMaterials(MODELS + f).then((names) => [f, kind, key, names])))
    .then((list) => {
      lib.setLate(farOnlyMaterials(list, campus, campus.spawn.pos, LATE_R));
      texturesFirst(() => { for (const [, kind, , names] of list) if (kind === 'tree') for (const n of names) if (lib.defs[n]) lib.get(n); });
      return list;
    });
  const chunks = new CampusChunks(cells, { lib, scene });
  chunks.lean = chunks.serial = LITE;
  const nearCells = chunks.near([campus.spawn.pos]);
  chunks.ask(nearCells);

  // Environment lighting from the CC0 Poly Haven HDRI (same sky as the backdrop) with its sun's disc taken out
  // (blender/sky_bake.py): left in, the disc was ~70 % of the light an upward face got from the environment, and as
  // no shadow map stops the environment, the shade under trees and buildings was lit by the sun all the same.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const hdr = await envHdr;
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  hdr.dispose();               // (the HDR and the generator's blur target: 10 MB on the GPU, read only for this)
  pmrem.dispose();
  scene.environmentIntensity = 0.75;
  progress('하늘을 칠하는 중…', 5);

  // sun direction from the HDRI's brightest texel (three equirect convention)
  const phi = (skyMeta.sun_u - 0.5) * Math.PI * 2, el = (skyMeta.sun_v - 0.5) * Math.PI;
  const sunDir = new THREE.Vector3(Math.cos(el) * Math.cos(phi), Math.sin(el), Math.cos(el) * Math.sin(phi)).normalize();
  // The disc's light shines from the DirectionalLight instead, so the shadow maps (on phones the baked sun shadow)
  // and the clouds take all of the sun. sky.json sun_E is what the disc threw on a face turned to it (linear); three's
  // PMREM had spread it over a lobe narrower than the cosine law, so that an upward face got only ~70 % of it: 0.7
  // keeps the sunlit ground as bright as it was. 3.1 -> 3.9: what the hemisphere light below no longer gives a floor.
  const sunRGB = new THREE.Color(0xfff1dc).multiplyScalar(3.9)
    .add(new THREE.Color().fromArray(skyMeta.sun_E).multiplyScalar(scene.environmentIntensity * 0.7));
  const sunI = Math.max(sunRGB.r, sunRGB.g, sunRGB.b);
  const sun = new THREE.DirectionalLight(sunRGB.clone().multiplyScalar(1 / sunI), sunI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const SH = 125;
  Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 10, far: 900 });
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.05;
  // where the sun stands (shadows.js moves it along with the shadow frustum; phones, which draw no shadow maps, had
  // three's default overhead light: the ground got all of the sun and no wall any)
  sun.position.copy(sunDir).multiplyScalar(420);
  scene.add(sun, sun.target);
  // static casters cached, only people and cars redrawn each frame (src/shadows.js)
  const shadows = new SunShadows(renderer, scene, sun, sunDir);
  // The hemisphere light is the light the sunlit paving and lawns throw back: walls facing away from the sun (the
  // fronts of 학생회관, 대강당 and 백주년기념관 on 백양로 face west, the sun is in the south-east) stay a light grey as
  // in the photos instead of a dark blue-grey, and soffits and porch ceilings see the ground. Its sky side is back to
  // a faint fill (the sky itself is the environment's): shade on the ground keeps only the sky's light, as dark as in
  // the photos. A wall (half sky side, half ground side) gets what it got before.
  const hemiSky = new THREE.Color(0xcfe0ff).multiplyScalar(0.35);
  const hemiGround = new THREE.Color(0xcfe0ff).add(new THREE.Color(0xc4b090)).multiplyScalar(1.25).sub(hemiSky);
  scene.add(new THREE.HemisphereLight(hemiSky, hemiGround, 1));

  setupAtmosphere(sunDir);        // cloud shadows and the fog's sun side
  const sky = makeSky(skyMeta);
  sky.material.uniforms.uExposure.value = 1.25;
  scene.add(sky);

  // ---------------------------------------------------------------- terrain
  const T = campus.terrain;
  const hfNear = new Heightfield(nearData, T.near.half, T.near.step, T.near.n);
  if (T.south && southData) hfNear.setPatch(southData, T.south);
  const northPatch = T.north && northData ? hfNear.setPatch(northData, T.north, true) : null;
  lib.setTerrain(hfNear);
  const hfFar = new Heightfield(farData, T.far.half, T.far.step, T.far.n);
  // the far ring as it was where the town's ground went onto the survey (tools/town97.py far_ring): the far forest and
  // city decide on these heights, so that their draws stay as they were
  let hfFarRng = hfFar;
  if (T.far.rng) {
    const { i0, j0, nx, ny, h } = T.far.rng, d = farData.slice();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) d[(j0 + j) * T.far.n + i0 + i] = h[j * nx + i];
    hfFarRng = new Heightfield(d, T.far.half, T.far.step, T.far.n);
  }
  if (ridge) raiseHills(hfFar, ridge);           // (after the copy: the draws stay as they were)
  // the campus's static sun shadow baked into one texture (src/bakedshadow.js): the phones' only sun shadow, the
  // desktop's beyond the shadow map; on the terrain here, on every other lit material once the scene is built.
  // Phones also take the halls' and landmarks' own baked shadow on their walls and roofs (blender/bake.py).
  const sunMap = new SunMap(hfNear, { walls: !renderer.shadowMap.enabled }).load();
  const terrain = makeNearTerrain(hfNear, campus, lib);
  sunMap.patch(terrain.material, 0);
  // (drawn in tiles, the ones out of view left out; `terrain` itself is the walker's and the rays' mesh, not drawn)
  const terrainTiles = nearTiles(terrain, hfNear);
  scene.add(terrainTiles);
  holdStill(terrainTiles);
  const terrainSouth = hfNear.ext ? makeSouthTerrain(hfNear, terrain.material) : null;   // (신촌 로터리)
  const terrainNorth = northPatch ? makeSouthTerrain(hfNear, terrain.material, northPatch) : null;   // (무악학사 · 북문)
  const patchGround = [[terrainSouth, hfNear.ext], [terrainNorth, northPatch]].filter(([m]) => m).map(([m, e]) => patchTiles(m, e));
  for (const t of patchGround) { scene.add(t); holdStill(t); }
  const groundBVH = bvhInWorker([terrain, terrainSouth, terrainNorth]);     // (the walker's ground rays: in by the Player)
  const grass = new Grass(renderer, scene, lib, hfNear, campus, sun);     // blades on the lawn round the camera
  // No airborne petals or leaves in summer or September. Start their mask request
  // alongside the terrain's when they are first needed (sharedBlob).
  let fall;
  function setFall(month) {
    if (fall) fall.setSeason(month);
    else if (FALL[month].some(Boolean)) fall = new Fall(renderer, scene, lib, hfNear, campus, sunMap);
  }
  setFall(season);
  const patches = [hfNear.ext && T.south, northPatch && T.north].filter(Boolean);
  const farMesh = makeFarTerrain(hfFar, T.near.half, patches, ridge);
  const farTerrain = farTiles(farMesh, hfFar);
  if (farMesh.userData.ridge) scene.add(farMesh.userData.ridge);
  const city = makeCity(hfFar, T.near.half, 1600, patches, hfFarRng);
  scene.add(farTerrain, city);
  // the kits placed for good, the forest and the far hills' trees, drawn only where in view (world.js); whole into
  // the shadow cache
  const kitCull = new KitCuller();
  // (phones: what 신촌's houses hide of the campus is not drawn from its streets, once the town is in: towncover.js)
  let townCover = null, townIn = false;
  shadows.wholeSets = (on) => { kitCull.shadowPass(on); chunks.shadowPass(on); };
  const farForest = makeFarForest(hfFar, T.near.half, 3800, patches, northPatch &&
    { hf: hfNear, rect: [northPatch.x0, northPatch.y0, northPatch.x1, northPatch.y1], clear: T.north.clear || [], woods: T.north.woods || [], xRng: T.north.x_rng },
    hfFarRng);
  kitCull.add([city]);
  kitCull.add([farForest], { far: [farForest.userData.far], dist: FOREST_FAR });
  scene.add(farForest, farForest.userData.far);
  scene.add(makeSummitTower(hfFar));
  progress('백양로를 까는 중…', 20);

  // ---------------------------------------------------------------- GLB assets
  const load = async (u, label, weight) => { const g = await loadGLB(MODELS + u); progress(label, weight); return g; };
  // the halls and landmarks round the gate (src/chunks.js; the rest come after the loading screen)
  chunks.terrainMat = terrain.material;
  const cellW = 230 / nearCells.reduce((a, f) => a + f.bytes, 0);
  const cellsIn = Promise.all(nearCells.map((f) => chunks.load(f).then(() => progress(f.kind === 'buildings' ? '건물을 세우는 중…' : '언더우드관에 담쟁이를 심는 중…', f.bytes * cellW))));
  const [road, townG] = await Promise.all([
    load('baekyangro.glb', '백양로에 차선을 긋는 중…', 115),
    // 정문 밖 (src/town.js): here only the banks the walker and the trees stand on; the town's houses, landmarks and
    // signs (campus_town.glb) come after the loading screen (the end of main)
    load('campus_town_ground.glb', '굴다리 너머 신촌에 불을 켜는 중…', 20).catch(() => null),
  ]);
  await cellsIn;
  const drapes = chunks.drapes;          // 대강당 앞 둑: the ground's own material (src/terrain.js drapeTerrain)
  bindMaterials(road.scene, lib);
  const verge = new Verge(road.scene, campus);        // 백양로's verge and planting strip: lawn (src/verge.js)
  // 정문 밖: 성산로, the railway's bank and the town beyond; the banks' trees stand on the banks' own meshes
  const townBanks = townG && campus.town ? addTown(scene, townG, lib, terrain.material) : [];
  grass.verge = verge;

  // walkable surfaces: terrain + road + amphitheater terraces
  const walkables = [terrain];
  const amph = chunks.amph;
  // the smoothed surface of every entrance flight (blender/landmarks.py walk_mesh; the procedural halls' front steps
  // are in the buildings' base file): invisible, only walked on
  const stairWalk = chunks.stairWalk;
  const roadMeshes = [];
  road.scene.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; roadMeshes.push(o); } });
  scene.add(road.scene);
  road.scene.updateMatrixWorld(true);
  for (const m of [...roadMeshes, ...amph, ...stairWalk, ...townBanks]) walkables.push(m);
  if (terrainSouth) walkables.push(terrainSouth);
  if (terrainNorth) walkables.push(terrainNorth);
  for (const m of walkables) if (!m.geometry.userData.lazyBVH) m.geometry.computeBoundsTree();

  const amphGroup = new THREE.Group();
  for (const m of amph) amphGroup.add(m);
  scene.add(amphGroup);
  // 활천 water: Ultra Water FFT ripples, caustics and the jet's rings (src/water/fountain.js)
  const fountainWater = campus.statues.fountain ? new FountainWater(renderer, scene, campus.statues.fountain, lib, sun, sunDir, { mobile: MOBILE }) : null;
  // 청송대 개울's water, the same way (src/water/brook.js): on the landmarks' own sheet of water, as its cell comes in
  const brookWater = campus.stream ? new BrookWater(renderer, scene, campus.stream, lib, sun, sunDir, sunMap, { mobile: MOBILE }) : null;
  progress('건물을 정리하는 중…', 70);

  const ray = new THREE.Raycaster();
  ray.firstHitOnly = true;
  const DOWN = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3();
  // (only the surfaces whose box is over the point: the trees, shrubs, props, cars and every walker's and car's path
  // ask this tens of thousands of times while the page loads)
  // The ground's own meshes (the near grid and the patches south and north of it) by their triangles' height
  // (terrain.js meshHeight), no ray: the highest of it and the other surfaces is what the ray from above hit first
  const walkBox = new Map(), under = [];
  const grounds = new Set([terrain, terrainSouth, terrainNorth]);
  const others = walkables.filter((m) => !grounds.has(m));
  const groundAt = (x, y) => {
    under.length = 0;
    for (const m of others) {
      let b = walkBox.get(m);
      if (!b) walkBox.set(m, b = new THREE.Box3().setFromObject(m));
      if (x >= b.min.x && x <= b.max.x && -y >= b.min.z && -y <= b.max.z) under.push(m);
    }
    let top = null;
    if (under.length) {
      ray.set(from.set(x, 600, -y), DOWN);
      const h = ray.intersectObjects(under, false);
      if (h.length) top = h[0].point.y;
    }
    const g = meshHeight(hfNear, x, y);
    if (g === null) return top ?? hfNear.height(x, y);
    return top === null ? g : Math.max(top, g);
  };
  // the phone booths: a bank of them (booths within 1.5 m of each other, as by 학생회관 and the gate) stands on one footing
  // at the mean of the ground under their middles, their roofs in one line; set one by one on the ground under each,
  // the bank stepped down the slope before 학생회관 (blender/props.py payphone_booth: the footing reaches 0.4 m down)
  const boothFloor = new Map();
  const banksLaid = () => {
    if (boothFloor.size) return;
    const phones = campus.props.filter((pr) => pr[0] === 'payphone');
    const bank = phones.map((_, i) => i);
    const root = (i) => (bank[i] === i ? i : (bank[i] = root(bank[i])));
    phones.forEach((p, i) => phones.forEach((q, j) => { if (j > i && Math.hypot(p[1] - q[1], p[2] - q[2]) < 1.5) bank[root(j)] = root(i); }));
    const sum = new Map();
    phones.forEach((p, i) => { const s = sum.get(root(i)) || [0, 0]; s[0] += groundAt(p[1], p[2]); s[1]++; sum.set(root(i), s); });
    phones.forEach((p, i) => { const [z, n] = sum.get(root(i)); boothFloor.set(p, z / n); });
  };
  // (where a caller stands: the booth's floor inside its walls, the ground elsewhere)
  const standAt = (x, y) => {
    banksLaid();
    for (const [p, z] of boothFloor) {
      const dx = x - p[1], dy = y - p[2], c = Math.cos(p[3]), s = Math.sin(p[3]);
      if (Math.abs(dx * c + dy * s) < 0.5 && Math.abs(-dx * s + dy * c) < 0.55) return z;
    }
    return groundAt(x, y);
  };

  // ---------------------------------------------------------------- vegetation
  // trees, shrubs and props parsed (and their textures asked for) together, the cast alongside (placed further down)
  const cast = new Cast();                  // Quaternius CC0 people (blender/characters.py)
  const castLoaded = cast.load(Object.keys(PEOPLE), () => progress('사람들이 모여드는 중…'));
  const kits = {};
  const species = [...new Set(campus.trees.map((t) => t[0]))];      // ginkgo, zelkova, …, zelkova_young, metasequoia
  clearEntrances(campus.shrubs, entrances.entrances || []);
  const shrubScenes = {};
  const shrubCounts = countBy(campus.shrubs, (s) => s[0]);
  const P = {};
  await Promise.all([
    ...species.flatMap((sp) => [0, 1].map(async (v) => {
      const g = await load(treeFile(sp, v), '나무를 심는 중…');
      await vegNames;                       // (what only far models show: late, above)
      bindMaterials(g.scene, lib);
      kits[`${sp}_${v}`] = g.scene;
    })),
    ...Object.keys(shrubCounts).flatMap((k) => [k, k + '_far']).map(async (k) => {
      const g = await load(shrubFile(k), '회양목을 다듬는 중…');
      await vegNames;
      bindMaterials(g.scene, lib);
      shrubScenes[k] = g.scene;
    }),
    ...PROPS.map(async (n) => {
      const g = await load(`props/${n}.glb`, '공중전화를 놓는 중…');
      bindMaterials(g.scene, lib, true);
      P[n] = g;
    }),
  ]);
  await texturesReady(Object.values(kits));     // the impostors are drawn from the tree models: their leaves and bark
  const forest = new Forest(scene, renderer, lib, kits, campus.trees, groundAt, kitCull, !SKIP.has('treemid') && await treeMidReady);
  // (and their lighter models farther than SHRUB_FAR from the camera)
  const shrubKits = {};
  const far2 = await far2Ready;
  for (const k in shrubCounts) {
    for (const f of [k, k + '_far']) shrubKits[f] = new InstancedKit(shrubScenes[f], lib, shrubCounts[k], { name: f });
    if (far2) shrubKits[k + '_far2'] = new InstancedKit(shrubFar2(shrubScenes[k + '_far']), lib, shrubCounts[k], { name: k + '_far2' });
  }
  const m4 = new THREE.Matrix4();
  for (const [k, x, y, sc, rot] of campus.shrubs) {
    placeMatrix(m4, x, groundAt(x, y) - 0.05, y, rot, sc);
    shrubKits[k].add(m4);
    shrubKits[k + '_far'].add(m4);
    shrubKits[k + '_far2']?.add(m4);
  }
  for (const k in shrubKits) { shrubKits[k].commit(); shrubKits[k].addTo(scene); }
  for (const k in shrubCounts) {
    kitCull.add(shrubKits[k].parts, { far: shrubKits[k + '_far'].parts, dist: SHRUB_FAR, far2: shrubKits[k + '_far2']?.parts, dist2: SHRUB_FAR2 });
  }

  // ---------------------------------------------------------------- props
  await stage('가로등과 벤치를 놓는 중…', 16);
  const colliders = new Colliders();
  for (const b of campus.buildings) colliders.addPolygon(wallOf(b));
  for (const poly of campus.colliders || []) colliders.addPolygon(poly);     // parts outside the OSM outlines (백주년기념관's front block)
  const carSets = [];                // the parked cars' culling sets (KitCuller.add): their reach on phones
  {
    const byKind = {};
    for (const pr of campus.props) (byKind[pr[0]] ||= []).push(pr);
    const rnd = mulberry(5);
    const COLLIDE = { lamp_double: 0.25, lamp_quad: 0.25, lamp_arm: 0.25, flag_white: 0.12, planter: 0.5, stone_marker: 1.0, sign_board: 0.9, guard_booth: 1.05,
      bollard: 0.12, bollard_stone: 0.14, tent_kiosk: 1.5, notice_board: 0.7, haetae: 0.95, parking_booth: 1.3, recycle_bin: 0.7 };
    // a phone booth's walls in its own frame [towards the front from, to; to the left from, to] (m from its middle)
    const BOOTH_WALLS = [[-0.5, 0.5, 0.51, 0.55], [-0.5, 0.5, -0.55, -0.51], [-0.5, -0.36, -0.55, 0.55]];
    // (the 오토바이 parked before 제1공학관: the scooter the students ride, blender/bikes.py, on its stand)
    const BIKE_PAINT = ['#b3262b', '#e6e4dc', '#1f3f8f', '#d2a81c', '#1b1b1e', '#1f6f66', '#8e9399', '#7a1f2c'];
    for (const [kind, list] of Object.entries(byKind)) {
      const src = P[kind === 'motorbike' ? 'scooter' : kind];
      if (!src) continue;
      const kit = new InstancedKit(src.scene, lib, list.length, { colors: true });
      if (kind === 'payphone') banksLaid();
      for (const pr of list) {
        const [, x, y, rot] = pr;
        // Blender models face -Y; campus rotation is the heading in the campus frame
        const col = kind === 'motorbike' ? new THREE.Color(BIKE_PAINT[Math.floor(rnd() * BIKE_PAINT.length)]) : null;
        kit.add(placeMatrix(m4, x, kind === 'payphone' ? boothFloor.get(pr) : groundAt(x, y), y, rot + (kind === 'motorbike' ? 0 : Math.PI / 2)), col);
        // a bench (1.8 m by 0.62, facing rot): three circles along its length
        if (kind === 'bench') for (const t of [-0.55, 0, 0.55]) colliders.addCircle(x - Math.sin(rot) * t, y + Math.cos(rot) * t, 0.38);
        // a glass notice board (3.8 m by 0.36): five along its length
        else if (kind === 'glass_board') for (const t of [-1.6, -0.8, 0, 0.8, 1.6]) colliders.addCircle(x - Math.sin(rot) * t, y + Math.cos(rot) * t, 0.25);
        // a phone booth (1.1 m across, 1.0 m deep: blender/props.py BOOTH_W, BOOTH_D), walked into by its open front
        // (towards rot): its two glass sides and its back, the back as deep as the phone and its shelf stand out
        else if (kind === 'payphone') {
          const fx = Math.cos(rot), fy = Math.sin(rot);
          for (const [f0, f1, s0, s1] of BOOTH_WALLS)
            colliders.addPolygon([[f0, s0], [f1, s0], [f1, s1], [f0, s1]].map(([f, t]) => [x + fx * f - fy * t, y + fy * f + fx * t]), true);
        }
        // a parked scooter (blender/bikes.py: 0.94 m behind its middle to 0.82 m before it, its body 0.5 m wide; the bars
        // and mirrors, 0.70 m, are over a walker's hips): they stand side by side, so a row of them is a wall
        else if (kind === 'motorbike') {
          const fx = Math.cos(rot), fy = Math.sin(rot);
          colliders.addPolygon([[0.82, 0.25], [-0.94, 0.25], [-0.94, -0.25], [0.82, -0.25]].map(([f, t]) => [x + fx * f - fy * t, y + fy * f + fx * t]), true);
        }
        else colliders.addCircle(x, y, COLLIDE[kind] ?? 0.55);
      }
      kit.commit();
      kit.addTo(scene);
      const set = kitCull.add(kit.parts);
      if (kind === 'motorbike') carSets.push(set);        // (a car's: a phone draws none past CAR_MAX_MOBILE)
    }
    // parked cars
    const carKits = {};
    const PARKED_COLORS = [...CAR_COLORS, '#8c8f94'];
    // (campus.json names each car's model and its colour in PARKED_COLORS: tools/build_campus.py, the cars' last pass)
    const carCount = countBy(campus.cars, (c) => c[0]);
    // (and their lighter models, blender/build.py car_*_far and car_*_far2: farther than CAR_FAR, CAR_FAR2 from the camera)
    const farKits = {}, far2Kits = {}, far3Kits = {};
    for (const [k, n] of Object.entries(carCount)) {
      carKits[k] = new InstancedKit(P['car_' + k].scene, lib, n, { colors: true });
      farKits[k] = new InstancedKit(P[`car_${k}_far`].scene, lib, n, { colors: true });
      far2Kits[k] = new InstancedKit(P[`car_${k}_far2`].scene, lib, n, { colors: true });
      if (far2) far3Kits[k] = new InstancedKit(shrubFar2(P[`car_${k}_far2`].scene), lib, n, { colors: true });
    }
    // each car stands on its four tyres: where they meet the ground (model frame, +X forward, three -Z left) ...
    const tyres = {};
    const tyresOf = (k) => tyres[k] ||= (() => {
      const sc = P['car_' + k].scene, v = new THREE.Vector3(), xs = [], zs = [];
      sc.updateMatrixWorld(true);
      sc.traverse((o) => { if (/^wheel_/.test(o.name)) { o.getWorldPosition(v); xs.push(v.x); zs.push(v.z); } });
      return xs.length ? { f: Math.max(...xs), r: Math.min(...xs), l: Math.min(...zs), rt: Math.max(...zs) } : { f: 1.4, r: -1.4, l: -0.75, rt: 0.75 };
    })();
    // ... and leans with the slope under them (pitch about its own Z, roll about its own X), so that on a drive's
    // slope or a kerb no tyre sinks into the ground and none hangs over it
    const carEuler = new THREE.Euler(0, 0, 0, 'YZX'), carQ = new THREE.Quaternion(), carP = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
    const parkedMatrix = (k, x, y, ang) => {
      const t = tyresOf(k), c = Math.cos(ang), s = Math.sin(ang);
      const g = (lx, lz) => groundAt(x + lx * c + lz * s, y + lx * s - lz * c);      // model (x, z) -> campus
      const fl = g(t.f, t.l), fr = g(t.f, t.rt), rl = g(t.r, t.l), rr = g(t.r, t.rt);
      const pitch = Math.max(-0.3, Math.min(0.3, Math.atan2((fl + fr - rl - rr) / 2, t.f - t.r)));
      const roll = Math.max(-0.3, Math.min(0.3, Math.atan2((fl + rl - fr - rr) / 2, t.rt - t.l)));     // + : the left side up
      const mx = (t.f + t.r) / 2, mz = (t.l + t.rt) / 2;
      const h = (fl + fr + rl + rr) / 4 - mx * Math.tan(pitch) + mz * Math.tan(roll);     // the plane under the tyres at the origin
      carQ.setFromEuler(carEuler.set(roll, ang, pitch));
      return m4.compose(carP.set(x, h, -y), carQ, ONE);
    };
    campus.cars.forEach(([k, x, y, ang, ci]) => {
      const col = new THREE.Color(PARKED_COLORS[ci % PARKED_COLORS.length]);
      parkedMatrix(k, x, y, ang);
      carKits[k].add(m4, col);
      farKits[k].add(m4, col);
      far2Kits[k].add(m4, col);
      far3Kits[k]?.add(m4, col);
      // the walker's wall: the car's body in plan. (Two circles of 1 m till 2026-12-18: between them the walker's
      // middle came 0.3 m inside a saloon's doors, and they stood half a metre out before a 티코's bumpers.)
      // thin: no hall's inside, so the camera behind the walker passes over it (player.js insideBuilding)
      const [bl, bw] = CAR_BODY[k] ?? CAR_BODY.sedan, fx = Math.cos(ang) / 2, fy = Math.sin(ang) / 2;
      colliders.addPolygon([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([f, t]) => [x + fx * f * bl - fy * t * bw, y + fy * f * bl + fx * t * bw]), true);
    });
    for (const k in carKits) {
      for (const kit of [carKits[k], farKits[k], far2Kits[k], far3Kits[k]]) { if (!kit) continue; kit.commit(); kit.addTo(scene); }
      carSets.push(kitCull.add(carKits[k].parts, { far: farKits[k].parts, dist: CAR_FAR, far2: far2Kits[k].parts, dist2: CAR_FAR2,
        far3: far3Kits[k]?.parts ?? null, dist3: CAR_FAR3,
        max: MOBILE ? CAR_MAX_MOBILE : 0 }));
    }
  }
  for (const t of campus.trees) colliders.addCircle(t[1], t[2], 0.35 * t[3]);
  // clipped shrubs: round boxwood, cones, bushes and azaleas are as wide as a person; low hedges are three overlapping circles
  for (const [k, x, y, sc, rot] of campus.shrubs) {
    if (k === 'hedge_low') {
      const c = Math.cos(rot), s = Math.sin(rot);
      colliders.addCircle(x, y, 0.42 * sc);
      colliders.addCircle(x + c * 0.55 * sc, y + s * 0.55 * sc, 0.42 * sc);
      colliders.addCircle(x - c * 0.55 * sc, y - s * 0.55 * sc, 0.42 * sc);
    } else colliders.addCircle(x, y, (SHRUB_R[k] ?? 0.72) * sc);
  }
  const S = campus.statues;
  colliders.addCircle(S.eagle.pos[0], S.eagle.pos[1], S.eagle.r ?? 4.2);       // the eagle's round dais (its brick ring is walked on)
  for (const [b, r] of S.eagle.groups ?? []) {   // the four groups on the dais' edge, their wedges out on the ring
    const a = b * Math.PI / 180;
    colliders.addCircle(S.eagle.pos[0] + r * Math.sin(a), S.eagle.pos[1] + r * Math.cos(a), 0.6);
  }
  colliders.addCircle(S.underwood_statue.pos[0], S.underwood_statue.pos[1], 1.64);   // the rock-faced octagon (the lawn and curb round it are walked on; blender/statues.py UW_K)
  if (S.fountain) colliders.addCircle(S.fountain.pos[0], S.fountain.pos[1], S.fountain.rim);   // 활천 basin's stone wall
  if (S.court) {                                                                     // the two hoops of the 대강당 court
    const c = Math.cos(S.court.rot), s = Math.sin(S.court.rot);
    for (const sg of [-1, 1]) {
      // portable stands (1997 aerial scans): their frames on the paving behind the boards; else posts behind the baselines
      const ds = S.court.goals === 'portable' ? [[S.court.base[0] + 0.6, 0.75], [S.court.base[1] - 0.6, 0.75]] : [[1.0, 0.3]];
      for (const [o, r] of ds) {
        const d = sg * (S.court.L / 2 + o);
        colliders.addCircle(S.court.pos[0] + c * d, S.court.pos[1] + s * d, r);
      }
    }
  }
  if (S.jokgu) {                                                                     // the net court's two posts
    const J = S.jokgu, y = J.W / 2 + J.post;
    for (const sg of [-1, 1]) colliders.addCircle(J.pos[0] - Math.sin(J.rot) * sg * y, J.pos[1] + Math.cos(J.rot) * sg * y, 0.15);
  }
  for (const [x, y, a] of S.pitch?.goals ?? []) {                                    // 대운동장's goalposts
    for (const sg of [-1, 1]) colliders.addCircle(x - Math.sin(a) * sg * 3.72, y + Math.cos(a) * sg * 3.72, 0.15);
  }
  const banners = makeBanners(campus.banners, lib);
  flagWind(lib);                    // the white flag's cloth stirs in the wind too (src/flags.js)
  scene.add(banners);
  const posters = makeGatePosters(campus.statues.gate, groundAt);     // 정문 흰 담의 대자보 (src/posters.js)
  posters.userData.setSeason(season);
  scene.add(posters);
  const board = makeBoard(campus.landmarks.find((l) => l.id === 'events'), groundAt);
  let boardIn = false;                       // its photos pinned up (after the loading screen: makeBoard)
  scene.add(board);
  const decals = new Decals(scene, campus.decals || [], walkables, hfNear, sunMap);   // manholes, oil, patches (src/decals.js)
  const drapeAt = drapeHeight(drapes);                 // the raised ground's meshes (the terraces' decks, the banks)
  const curbs = new Curbs(scene, campus.curbs || [], hfNear, walkables.slice(1), lib,     // kerbs along the paving (src/curbs.js)
    { lawn: campus.curb_lawn, ground: terrain.material, drape: drapeAt });
  await castLoaded;

  // The halls' and landmarks' shaders (most of the frame's programs) compiled in the background while the crowd and
  // the cars are made, where the browser can (KHR_parallel_shader_compile): they held the first frame some 1.8 s
  // after the textures (TECH_NOTE 「성능: 로딩 · 게임 중 측정 (2026-11-27)」). Patched first as the cells set in later
  // are (chunks.js onPrepare: the library's materials have the atmosphere's already), so that the programs are the
  // frame's; the scene's own compile below takes them as they are
  if (parallelCompile(renderer)) {
    const warm0 = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const groups = Object.values(chunks.groups);
    for (const g of groups) sunMap.patchScene(g);
    renderer.setRenderTarget(warm0);
    const early = groups.map((g) => renderer.compileAsync(g, camera, scene));
    renderer.setRenderTarget(null);
    Promise.all(early).catch(() => {}).finally(() => warm0.dispose());
  }

  // ---------------------------------------------------------------- life
  await stage('학생들이 등교하는 중…', 40);
  const R = campus.baekyangro;
  const center = new Path(R.pts, groundAt);
  const eWalk = R.median + R.lane + R.curb + (R.verge || 0);      // inner edge of the sidewalk
  // The crowd keeps off the parked cars and scooters and off 성산로. A walk of today's map crosses a car park of 1997 here and
  // there (the parked cars are the 1997 scans': tools/cars97.py), and 백양로's own line starts 9 m out on 성산로's
  // carriageway: the people walked through thirteen parked cars, and the street's cars drove through them at the
  // gate. Each walk is cut to its longest stretch that keeps WALK_CLEAR off every parked car's body and off the
  // carriageway (clearWalk). A footway left shorter than the 45 m a walk has to be (one that ran along a row of
  // cars parked by the drive at 과학관's south-east corner) gives its place in the list to the next long footway: its place, so
  // that the people of the other walks stay on theirs.
  const WALK_CLEAR = 0.75;          // (people keep up to 0.4 m to a side of their line, and are half a metre wide)
  const offWalk = (() => {
    const CELL = 8, grid = new Map(), key = (i, j) => (i + 512) * 1024 + j + 512;
    // (each a box [length, width, x, y, heading]: the parked cars' bodies, and the scooters parked before 제1공학관)
    const put = (bl, bw, x, y, ang) => {
      const k = key(Math.floor(x / CELL), Math.floor(y / CELL));
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push([bl, bw, x, y, ang]);
    };
    for (const [k, x, y, ang] of campus.cars || []) put(...(CAR_BODY[k] ?? CAR_BODY.sedan), x, y, ang);
    for (const [k, x, y, rot] of campus.props) if (k === 'motorbike') put(1.76, 0.5, x, y, rot);
    const road = campus.town?.road, rp = road?.pts ?? [], far = (road?.half ?? 0) + 1.0;
    const ry1 = Math.max(-Infinity, ...rp.map((q) => q[1])) + far;       // (성산로 lies south of everything walked here)
    return (x, y) => {
      const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
      for (let a = i - 1; a <= i + 1; a++) {
        for (let b = j - 1; b <= j + 1; b++) {
          for (const [bl, bw, cx, cy, ang] of grid.get(key(a, b)) ?? []) {
            const dx = x - cx, dy = y - cy, co = Math.cos(ang), si = Math.sin(ang);
            if (Math.hypot(Math.max(0, Math.abs(dx * co + dy * si) - bl / 2), Math.max(0, Math.abs(-dx * si + dy * co) - bw / 2)) < WALK_CLEAR) return true;
          }
        }
      }
      if (y < ry1) for (let q = 1; q < rp.length; q++) if (closestOnSegment(x, y, rp[q - 1][0], rp[q - 1][1], rp[q][0], rp[q][1])[2] < far) return true;
      return false;
    };
  })();
  const clearWalk = (pts) => {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = cum[cum.length - 1], n = Math.max(1, Math.ceil(len / 0.25));
    const at = (s) => {
      let i = 1;
      while (i < cum.length - 1 && cum[i] < s) i++;
      const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
    };
    let s0 = 0, s1 = -1, from = null, cut = false;
    for (let k = 0; k <= n; k++) {
      const s = len * k / n;
      if (offWalk(...at(s))) { cut = true; from = null; continue; }
      from ??= s;
      if (s - from > s1 - s0) { s0 = from; s1 = s; }
    }
    if (!cut) return pts;                       // (as it was: most of them)
    if (s1 <= s0) return [];
    return [at(s0), ...pts.filter((_, i) => cum[i] > s0 + 0.01 && cum[i] < s1 - 0.01), at(s1)];
  };
  const paths = [];
  for (const off of [eWalk + R.walk * 0.4, eWalk + R.walk * 0.68, -(eWalk + R.walk * 0.4), -(eWalk + R.walk * 0.68)]) paths.push(new Path(clearWalk(center.offset(off)), groundAt));
  {
    const long = (pts) => pts.length > 1 && polylineLength(pts) > 45;
    const walks = campus.paths.filter((p) => p.kind === 'footway' && long(p.pts) && Math.abs(p.pts[0][0]) < 260 && p.pts[0][1] > -380 && p.pts[0][1] < 420);
    const first = 26 - paths.length, spare = walks.slice(first);
    for (const p of walks.slice(0, first)) {
      let pts = clearWalk(p.pts);
      while (!long(pts) && spare.length) pts = clearWalk(spare.shift().pts);
      if (long(pts)) paths.push(new Path(pts, groundAt));
    }
  }
  // (the one in 언더우드관's garden stands on the path that runs east-south-east from the statue: (58, 200), where it
  // was, is the round shrub inside a hedged bed)
  // (the fourth field: the place, for what they talk about there: talk.js PLACE; the one at (-96, -400) waits at 정문)
  const groups = [[-42.6, -37.9], [-53.6, -65.4], [3, -58], [-2, -92], [-96, -400, 'gate'], [60, 195.6], [-48.2, -25.5], [12, -30], [-20, 30], [110, 150], [-87.5, -178.6]]
    .map(([x, y, where]) => [x, y, groundAt(x, y), where]);
  // people on the benches (about half of them taken, one to three to a bench; a third of that on phones) and the
  // queue at 학생회관's phone booths: one on the phone in two of the three, two more waiting behind the middle one
  const seats = [], lines = [];
  // the bench before 백주년기념관 seats 승민 and 서연 (the hero's own place goes to someone else, so no one sits twice)
  const savedHero = safeGet('y97-hero');
  const duo = ['p01', 'p11'].filter((id) => id !== savedHero);
  for (const id of ['p09', 'p10', 'p12']) if (duo.length < 2) duo.push(id);
  {
    const rnd = mulberry(41);
    const SLOTS = [[], [[0], [-0.45], [0.45]], [[-0.42, 0.42], [-0.55, 0.02], [-0.02, 0.55]], [[-0.6, 0, 0.6]]];
    // no more than SIT_NEAR people sitting within SIT_R m of each other (a row of full benches looked staged: 상뜰
    // before 상대신관 had eight on four benches side by side). The draws stay, so no other bench changes.
    const SIT_NEAR = 2, SIT_R = 25, sat = [];
    for (const [kind, x, y, rot] of campus.props) {
      if (kind !== 'bench') continue;
      const r = rnd(), pick = rnd(), jit = rnd();
      let n = MOBILE ? (r < 0.82 ? 0 : r < 0.94 ? 1 : 2) : r < 0.48 ? 0 : r < 0.72 ? 1 : r < 0.92 ? 2 : 3;
      const near = sat.reduce((s, [sx, sy, k]) => s + (Math.hypot(sx - x, sy - y) < SIT_R ? k : 0), 0);
      if (near) n = Math.max(0, Math.min(n, SIT_NEAR - near));      // (a bench alone keeps its three)
      if (!n) continue;
      sat.push([x, y, n]);
      // the bench faces (cos rot, sin rot), its length runs along (-sin rot, cos rot); the seat's top is 0.43 m up
      const slots = SLOTS[n][Math.floor(pick * SLOTS[n].length)], h = groundAt(x, y) + 0.43;
      const fx = Math.cos(rot), fy = Math.sin(rot);
      seats.push(slots.map((t, k) => ({ x: x - fy * t + fx * 0.03, y: y + fx * t + fy * 0.03, h,
        heading: Math.atan2(fx, -fy) + (((jit * 7 + k * 0.37) % 1) - 0.5) * 0.22,
        ...(Math.hypot(x + 39.94, y + 182.8) < 1 && slots.length === 2 ? { id: duo[k] } : {}) })));
    }
    // (the bank by 학생회관: the first booths in the list; a booth elsewhere is left free, so nobody here changes)
    const phones = campus.props.filter((pr) => pr[0] === 'payphone');
    const booths = phones.filter((pr) => Math.hypot(pr[1] - phones[0][1], pr[2] - phones[0][2]) < 4);
    booths.forEach(([, x, y, rot], i) => {
      if (booths.length > 1 && i === booths.length - 1) return;        // (one booth free)
      const fx = Math.cos(rot), fy = Math.sin(rot), heading = Math.atan2(-fx, fy);
      const at = (d, side = 0) => { const px = x + fx * d - fy * side, py = y + fy * d + fx * side; return { x: px, y: py, h: groundAt(px, py), heading }; };
      const on = { ...at(0), h: standAt(x, y), phone: true };                         // (the one in the booth: in its middle, pager.js STAND)
      lines.push(i === Math.floor((booths.length - 1) / 2) && !MOBILE ? [on, at(1.2, 0.1), at(2.05, -0.12)] : [on]);
    });
  }
  cast.lateBags = true;             // (the bags fitted further down: the near ones there, the rest after the loading)
  const crowd = new Crowd(scene, cast, [...STUDENTS, ...STUDENTS, 'p07', 'p08', 'p14'], paths, groups, MOBILE ? 40 : 110, 3, { seats, lines });
  for (const p of crowd.people) shadows.addDynamic(p.a.holder);
  // small talk over their heads; what they say follows the month (crowd.season)
  crowd.season = season;
  crowd.bubbles = new Bubbles($('#bubbles'), camera);
  // 연세로's two sidewalks to 신촌 로터리 (campus.json town.walks): a crowd of their own, its own random stream; six
  // walking on a phone. The walker is pushed out of them as out of the campus's people (their movers, in frame).
  // Updated only while the view is within reach of them (life.js Crowd: 190 m), and once more after, to take them
  // out of the scene.
  // 신촌 로터리 (tools/sinchon_rotary.py town.waiting): standing about in front of 홍익문고 and 그레이스백화점 and at
  // the two bus stops, alone (looking out for someone) or in twos and threes; fewer on the phone
  const rotWait = campus.town?.waiting;
  const rotGroups = rotWait ? rotWait.groups.filter((g, i) => !MOBILE || i % 3 === 0).map(([x, y]) => [x, y, groundAt(x, y)]) : [];
  const rotLines = rotWait ? rotWait.singles.filter((s, i) => !MOBILE || i % 4 === 0)
    .map(([x, y, fx, fy]) => [{ x, y, h: groundAt(x, y), heading: Math.atan2(fx, -fy) }]) : [];
  const townCrowd = campus.town?.walks ? new Crowd(scene, cast, [...STUDENTS, ...STUDENTS, 'p08', 'p14'],
    campus.town.walks.map((w) => new Path(w, groundAt)), rotGroups, MOBILE ? 6 : 30, 11, { lines: rotLines }) : null;
  let townCrowdNear = () => false;
  if (townCrowd) {
    for (const p of townCrowd.people) shadows.addDynamic(p.a.holder);
    townCrowd.season = season;
    townCrowd.bubbles = crowd.bubbles;
    townCrowd.shown = true;
    const pts = [...campus.town.walks.flat(), ...rotGroups, ...(rotWait?.singles ?? [])], reach = 200;
    const x0 = Math.min(...pts.map((q) => q[0])) - reach, x1 = Math.max(...pts.map((q) => q[0])) + reach;
    const y0 = Math.min(...pts.map((q) => q[1])) - reach, y1 = Math.max(...pts.map((q) => q[1])) + reach;
    townCrowdNear = (f) => f.x > x0 && f.x < x1 && -f.z > y0 && -f.z < y1;
  }
  // The crowd's bags (bags.js, fitted to each body) were ~0.7 s of the loading screen: those within BAG_NEAR of the
  // gate, where the walk and the title's drift begin, are fitted here; the rest after the loading, the nearest first,
  // a few ms of each frame (wearBags, in frame). The same geometry either way (characters.js wearBag)
  cast.lateBags = false;
  const lateBags = [];
  {
    const BAG_NEAR = 120, [sx, sy] = campus.spawn.pos, q = new THREE.Vector2();
    for (const c of [crowd, townCrowd]) {
      for (const p of c?.people ?? []) {
        if (!p.a.bagLate) continue;
        const at = p.path ? p.path.at(p.s, q) : q.set(p.x, p.y), d = Math.hypot(at.x - sx, at.y - sy);
        if (d < BAG_NEAR) cast.wearBag(p.a); else lateBags.push([d, p.a]);
      }
    }
    lateBags.sort((a, b) => b[0] - a[0]);        // (popped from the end: the nearest first)
  }
  const wearBags = (ms) => {
    const t0 = performance.now();
    while (lateBags.length && performance.now() - t0 < ms) cast.wearBag(lateBags.pop()[1]);
  };
  const lanes = [];
  // one lane each way on the 1997 two-lane road (right-hand traffic); both bend out 0.5 m round the guard booth's
  // island on the centre line (tools/build_campus.py BOOTH: 1.7 m across), the mirrors 0.3 - 0.4 m clear of its kerb
  // and inside the carriageway's
  const bo = R.booth;
  const roundBooth = (s) => {
    if (!bo) return 0;
    const a = bo.s - bo.island[3] - 1.2, b = bo.s - bo.island[2] + 1.0;         // the island, nose to tail (+ margin)
    const t = s < a ? 1 - (a - s) / 12 : s > b ? 1 - (s - b) / 12 : 1;
    const u = Math.min(1, Math.max(0, t));
    return u * u * (3 - 2 * u);
  };
  // The cars' ways are three loops (campus.json traffic, tools/build_campus.py TRAFFIC): up 백양로's northbound lane and,
  // at the 삼거리 before 언더우드관, right up the east fork past 용재관 and round 성암관 and 대우관 별관 to the car park
  // behind 대우관, or off that road at the fork east of 한경길 and round its two lanes, or left up the drive past 스팀슨관 and round the island there down to the stalls beside 핀슨관; into
  // a stall, out again after a while, and back down the roads' other side into the southbound lane.  (An alumnus
  // remembers no cars on the drives right beside 언더우드관 and 연희관, where the 2008 roadview's car went.)  One lane
  // for every free stall: the loop with the way into that stall and the way out backwards spliced in (life.js Traffic).
  let westLanes = 0;
  const groundAt0 = groundAt;
  const bikeLanes = [];                // the loops whole, no stall: the scooters' (life.js Traffic.addBikes)
  {
    // the lanes share their way out and back and each loop's stretch before its stalls, point for point: the ground
    // there asked once for the lanes' heights every 2 m (Path)
    const memo = new Map();
    const groundAt = (x, y) => {
      const k = x + ',' + y;
      let h = memo.get(k);
      if (h === undefined) memo.set(k, h = groundAt0(x, y));
      return h;
    };
    const off = R.median + R.lane * 0.5, TR = campus.traffic;
    const north = center.offset((s) => -(off + 0.5 * roundBooth(s)));            // (a point every 3 m)
    const south = center.offset((s) => off + 0.5 * roundBooth(s));
    if (TR) {
      const n = Math.ceil((TR.s_out - 0.5) / 3), vLot = TR.v_lot ?? 2.8;
      const head = north.slice(0, n), tail = south.slice(0, n).reverse(), free = Array(n).fill(Infinity);
      for (const L of TR.loops.slice().reverse()) {                              // (west first: one car to each of its stalls)
        if (L.name === 'west') westLanes = L.stalls.length;
        {
          const lane = new Path([...head, ...L.pts, ...tail], groundAt).setLimits([...free, ...L.v, ...free]).setTracks();
          lane.loop = true;
          bikeLanes.push(lane);
        }
        for (const st of L.stalls) {
          const k = st.a.length + st.b.length - 2;
          const pts = [...head, ...L.pts.slice(0, st.i + 1), ...st.a.slice(1), ...st.b.slice(1), ...L.pts.slice(st.j + 1), ...tail];
          const lim = [...free, ...L.v.slice(0, st.i + 1), ...Array(k).fill(vLot), ...L.v.slice(st.j + 1), ...free];
          const lane = new Path(pts, groundAt).setLimits(lim).setTracks();
          lane.loop = true;                // (its two ends side by side at the gate)
          const k0 = n + st.i, k1 = k0 + st.a.length - 1, k2 = k1 + st.b.length - 1;
          // the stall's turn-off, the stall (stop there for a while) and where the way out backwards ends (stop, then on)
          lane.det = [lane.cum[k0], lane.cum[k2]];
          lane.rev = [lane.cum[k1], lane.cum[k2]];
          lane.stops = [{ s: lane.cum[k1], park: true }, { s: lane.cum[k2] }];
          lane.shared = st.i === st.j;     // (the way out ends where the way in began: a car may pass the stall by)
          lanes.push(lane);
        }
      }
    } else {
      lanes.push(new Path(north, groundAt));
      lanes.push(new Path(south.reverse(), groundAt));
    }
    memo.clear();
    for (const l of [...lanes, ...bikeLanes]) l.heightFn = groundAt0;       // (the tracks: asked as the cars go)
  }
  // (more of them: the loop is nearly twice the two lanes' length and slow off 백양로, which still carries a few
  // fewer than it did)
  const runKinds = ['sedan', 'sedan2', 'hatch', 'tico', 'taxi', 'van'];
  const traffic = new Traffic(scene, Object.fromEntries(runKinds.map((k) => [k, P['car_' + k]])), lanes,
    campus.traffic ? (MOBILE ? 18 : 26) : 14, cast, STUDENTS.concat(['p07', 'p08', 'p14']), 9, westLanes,
    Object.fromEntries(runKinds.map((k) => [k, [P[`car_${k}_far`], P[`car_${k}_far2`]]])));      // (their looks from off)
  if (P.scooter) traffic.addBikes(scene, P.scooter, bikeLanes, MOBILE ? 3 : 5, cast, ['p01', 'p02', 'p04', 'p03', 'p01', 'p09', 'p13']);
  for (const c of traffic.cars) shadows.addDynamic(c.root, c.len / 2 + 1.5);
  crowd.cars = traffic.cars;          // (the walkers wait for a car across their way: life.js Crowd.carAhead)
  const walkers = crowd.people.filter((p) => p.path);        // (the cars wait for them: life.js Traffic)
  const gates = new BoothGates(scene, P.barrier_arm, R.booth, groundAt, shadows);
  // 성산로's cars and city buses (src/town.js); the sound hears them with 백양로's
  const street = campus.town && townG ? new Street(scene, campus.town, P, groundAt, { shadows }) : null;
  const heard = { cars: street ? traffic.cars.concat(street.cars) : traffic.cars };

  // ---------------------------------------------------------------- player / UI / post
  await stage('가방을 메는 중…', 36);
  let heroId = safeGet('y97-hero');
  if (!HEROES.includes(heroId)) heroId = HEROES[0];
  const hero = cast.make(heroId, undefined, null, heroScale(heroId));
  scene.add(hero.holder);
  shadows.addDynamic(hero.holder);
  await groundBVH;
  const player = new Player(camera, canvas, colliders, walkables, hfNear, hero);
  grass.lift = player.lift = (x, y, deck) => curbs.lift(x, y, deck);     // the lawn raised along the kerbs
  player.deckWalk = new Set(stairWalk);                // (the decks' walked faces are with the flights': on them, deck)
  grass.drape = drapeAt;                               // and the blades on the raised ground's meshes
  // (the stones, bed and water of 청송대's brook are stepped over, not walls: blender/landmarks.py stream. By their
  // materials: the cells' meshes are merged by material, tools/split_glb.mjs)
  const steppedOver = (o) => /^stream_/.test(o.material?.name ?? '');
  for (const name of ['buildings', 'landmarks']) {      // walls for the walker: BVHs built when first needed (player.js lazyBVH), shared with the bird's-eye roof picking
    scene.getObjectByName(name)?.traverse((o) => { if (o.isMesh && !steppedOver(o)) { lazyBVH(o); player.walls.push(o); } });
  }
  scene.getObjectByName('landmarks')?.traverse((o) => brookWater?.adopt([o]));
  player.teleport(campus.spawn.pos[0], campus.spawn.pos[1], campus.spawn.yaw);
  // (and never in a pocket no walker gets out of: a garden's parterre, the gaps of a planting, inside a hall's walls;
  // Colliders.walkOut). Nor under a roof: the first face of the halls and landmarks straight down from above, more than
  // a storey over the walked surface there (inside walls the outlines miss; a porch or an arcade too, which only moves
  // the walker out from under it)
  const roofRay = new THREE.Raycaster();
  roofRay.firstHitOnly = true;
  const underRoof = (x, y) => {
    roofRay.set(from.set(x, 900, -y), DOWN);
    const h = roofRay.intersectObjects(player.walls, false)[0];
    return !!h && h.point.y > (player.groundAt(x, -y, 400) ?? hfNear.height(x, y)) + 2.2;
  };
  const walkOut = (x, y) => colliders.walkOut(x, y, undefined, underRoof);
  const walkArea = new WalkArea(campus, walkOut);
  const landAt = (x, y) => walkArea.landAt(x, y, () => setTimeout(() => ui.toast('그쪽으로는 걸어갈 수 없어요 · 정문에서 걸어요', 3500), 0));   // (after the start's own)
  // the halls round a spot far from the gate may not be in yet (src/chunks.js): waited for, and said so
  const hallsIn = async (x, y) => {
    const wait = chunks.ensure(x, y);
    if (wait) { ui.toast('그쪽 건물을 세우는 중이에요…', 60000); await wait; ui.toast('', 1); }
  };
  // the view has jumped: the trees' detail for it at once
  const lookAnew = () => forest.update(camera.position, true);
  const post = new Post(renderer, scene, camera);
  const ui = new UI(campus, {
    onTeleport: async (x, y, facing = null) => {         // (facing: a place of the map's inset, its walker's yaw)
      if (bird.active) leaveBird();
      await hallsIn(x, y);                      // (the walls, the roofs over the walk)
      const [lx, ly, yaw] = landAt(x, y);
      player.teleport(lx, ly, yaw ?? facing);
      lookAnew();
      resume();
    },
    onClose: () => resume(),
  });
  // the tour, a memory card or the map over the walk: closed
  const closeCards = () => {
    if (bird.active) leaveBird();
    if (ui.memoryOpen) ui.closeMemory();
    if (ui.mapOpen) ui.toggleMap(false);
  };
  // 대강당 앞 농구장 (src/hoops.js): loaded when the walk or the view comes near the court, or for the 1-minute game
  let ball = null, ballLoad = null, ballMiss = false;      // (ballMiss: hoops.js not fetched, not asked again on the way past the court)
  // the interiors and the mini games (host, below)
  let indoors = null, games = null;
  // hero picker on the title card (portraits rendered from the real models, characters.js portraits: drawn in the
  // page's idle moments, the one picked first)
  const pickEl = $('#hero-pick');
  const pickHero = (id) => {
    heroId = id;
    safeSet('y97-hero', id);
    pickEl.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
    if (player.actor.id !== id) { const a = cast.make(id, undefined, null, heroScale(id)); scene.add(a.holder); shadows.addDynamic(a.holder); player.setActor(a); }
    heroPlace(id);
    $('#hero-who').textContent = `${HERO[id].name} · ${HERO[id].college}`;
    // (the walk on: picked from the menu's 캐릭터 tab; 「승민으로」 · 「준호로」)
    const n = HERO[id].name, j = (n.charCodeAt(n.length - 1) - 0xac00) % 28;
    if ($('#intro').hidden) ui.toast(`${n}${j > 0 && j !== 8 ? '으로' : '로'} 걸어요`);
  };
  let heroPlace = () => {};          // (the places come further down: the walk starts at the hero's own college)
  for (const id of HEROES) {
    const b = document.createElement('button');
    b.dataset.id = id;
    b.title = HERO[id].college;
    b.innerHTML = `<canvas width="150" height="190"></canvas><span><b>${HERO[id].name}</b>${HERO[id].short}</span>`;
    b.addEventListener('click', () => pickHero(id));
    pickEl.appendChild(b);
  }
  pickHero(heroId);
  let portraitsIn = false;
  // (util.js SKIP: a trial without them)
  const heroPics = SKIP.has('portraits') ? Object.assign(Promise.resolve(), { hold() {}, prime: async () => {} }) : portraits(cast, [heroId, ...HEROES.filter((id) => id !== heroId)], (id, bmp) => {
    const c = pickEl.querySelector(`button[data-id=${id}] canvas`), g = c.getContext('bitmaprenderer');
    if (g) g.transferFromImageBitmap(bmp);
    else { c.getContext('2d').drawImage(bmp, 0, 0); bmp.close(); }
    games?.face(id);                  // (농구 시합's picker draws from these: one that came in after it was opened)
  });
  heroPics.finally(() => { portraitsIn = true; });
  // (a phone shows the heroes in one row that scrolls sideways, style.css: the one picked in sight, the fade gone at the end)
  const pickEnd = () => pickEl.classList.toggle('end', pickEl.scrollLeft + pickEl.clientWidth >= pickEl.scrollWidth - 2);
  pickEl.addEventListener('scroll', pickEnd, { passive: true });
  const onBtn = pickEl.querySelector('button.on');
  if (onBtn && pickEl.scrollWidth > pickEl.clientWidth) pickEl.scrollLeft = onBtn.offsetLeft - pickEl.offsetLeft - 4;
  pickEnd();
  // 「크게 보기」: the hero picked, large (src/herozoom.js, loaded on the first press); its arrows pick the next one
  $('#hero-zoom').disabled = false;
  $('#hero-zoom').addEventListener('click', (e) => {
    e.currentTarget.blur();
    import('./herozoom.js').then(({ openHeroZoom }) => openHeroZoom({ cast, ids: HEROES, id: heroId, onPick: pickHero }));
  });
  // the picker (its label line too) moves to the menu's 캐릭터 tab while the walk is on, and back for the title card
  const heroLabel = $('#hero-who').parentElement;
  const heroTo = (inMenu) => {
    if (inMenu) { if (pickEl.parentElement.id !== 'mpanel-hero') $('#mpanel-hero').append(heroLabel, pickEl); }
    else if (pickEl.parentElement.id === 'mpanel-hero') { $('#quick-go-row').before(heroLabel, pickEl); pickEl.querySelectorAll('button').forEach((b) => { b.disabled = false; }); }
  };
  // the menu's tabs (계절 · 화면 · 캐릭터 · 미니 게임 · 실내 · 조작법): one panel at a time, 계절 · 화면 first, then the last one
  // picked (kept in localStorage; a mini game on: its tab, for the way out of it); arrow keys between the tabs
  const menuTabs = [...document.querySelectorAll('.menu-tabs [role=tab]')];
  const menuKeys = menuTabs.map((t) => t.id.slice(5));
  let menuLast = menuKeys.includes(safeGet('y97-menu-tab')) ? safeGet('y97-menu-tab') : 'view';
  const menuPick = (key) => { menuLast = key; safeSet('y97-menu-tab', key); };
  const menuTab = (key = null, focus = false) => {
    key ||= menuLast;
    for (const t of menuTabs) {
      const on = t.id === `mtab-${key}`;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      $(`#${t.getAttribute('aria-controls')}`).hidden = !on;
      if (on && focus) t.focus();
    }
  };
  for (const t of menuTabs) {
    const key = t.id.slice(5);
    t.addEventListener('click', (e) => { e.stopPropagation(); menuPick(key); menuTab(key); });
    t.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const next = menuTabs[(menuTabs.indexOf(t) + d + menuTabs.length) % menuTabs.length].id.slice(5);
      menuPick(next);
      menuTab(next, true);
    });
  }
  // ---------------------------------------------------------------- baked sun shadows, blob shadows
  await stage('그림자를 드리우는 중…', 42);
  const FAR_SCENERY = /^(sky|terrain_far|far_city|far_forest|ansan_tower)$/;
  const farScenery = (o) => { for (let p = o; p; p = p.parent) if (FAR_SCENERY.test(p.name)) return true; return false; };
  sunMap.patchScene(scene, farScenery);
  // materials that differ only in lacking a picture, the PCSS or this shadow made to link one program (materials.js
  // oneProgram), after these passes. sharePatch: for what is made later (the ball, the notes)
  const sunOff = (m) => sunMap.patchOff(m);
  const share = (root) => root.traverse((o) => {
    if (!o.isMesh || (o.instanceColor && farScenery(o))) return;       // (the far hills' trees: a program that none shares)
    if (!o.isInstancedMesh && !Array.isArray(o.material)) {
      const m = lib.unbaked(o.material);
      if (m !== o.material) { sunMap.patch(m); o.material = m; }
    }
    for (const m of [].concat(o.material)) oneProgram(m, sunOff);
  });
  const sharePatch = (m) => { globalPatch(m); if (m) oneProgram(m, sunOff); return m; };
  // phones: a soft dark patch under each person, moving car and the ball (src/blobs.js); the shadow map has them here
  const blobs = renderer.shadowMap.enabled ? null : new Blobs(scene, hfNear, sunMap);
  if (blobs) {
    for (const p of crowd.people) blobs.addPerson(p.a);
    for (const p of townCrowd?.people ?? []) blobs.addPerson(p.a);
    for (const c of heard.cars) blobs.addCar(c);
    blobs.hero = () => player.actor;
  }
  // 활천대 앞 생일 축하: two students on the flagstones; you and the friend throw the birthday one in (src/birthday.js)
  const birthday = S.fountain ? new Birthday({ scene, cast, player, F: S.fountain, water: fountainWater, bubbles: crowd.bubbles, ui, shadows, blobs, mobile: MOBILE }) : null;
  // where to start walking (title card): 정문, the memory spots, then every named building at its front door
  // (신촌's buildings: on the nearest walk open to the walker, facing them; none further than that)
  const places = startPlaces(campus, entrances.entrances || [], (x, y, r) => colliders.resolve(x, y, r))
    .map((p) => {
      if (!walkArea.beyondGate(p.x, p.y)) return p;
      const q = walkArea.nearestOpen(p.x, p.y, 45);
      return q && { ...p, x: q[0], y: q[1], yaw: Math.atan2(-(p.x - q[0]), p.y - q[1]), front: false };
    })
    .filter(Boolean);
  const placeEl = $('#place-pick');
  // one group per area (places.js AREAS), names in 가나다 order, ★ the memory spots; 정문 (value '') heads the first
  placeEl.title = '★ 추억 카드가 있는 곳';
  const gate = placeEl.querySelector('option[value=""]');
  for (const area of [...AREAS.map(([a]) => a), OTHER_AREA]) {
    const og = Object.assign(document.createElement('optgroup'), { label: area });
    if (area === AREAS[0][0] && gate) { gate.textContent = '정문 ★'; og.appendChild(gate); }
    places.map((p, i) => [p, i]).filter(([p]) => p.group === area).sort(([a], [b]) => a.name.localeCompare(b.name, 'ko'))
      .forEach(([p, i]) => og.appendChild(new Option(p.memory ? `${p.name} ★` : p.name, i)));
    if (og.children.length) placeEl.appendChild(og);
  }
  heroPlace = (id) => { const i = places.findIndex((p) => p.name === HERO[id]?.place); placeEl.value = i < 0 ? '' : i; };
  heroPlace(heroId);
  // 북문 · 무악학사 (places.js NORTH): past the map's sheet, so the map has them in an inset, and the tour pins them as
  // it does the memory spots (seen from over the campus, not only from close by)
  const north = NORTH.map((name) => {
    const m = (campus.markers || []).find((q) => q.name === name), p = places.find((q) => q.name === name);
    return m && p && { id: `north-${name}`, name, pos: m.pos, x: p.x, y: p.y, yaw: p.yaw };
  }).filter(Boolean);
  ui.north = north;
  // 신촌's places (places.js AREAS' last): pinned on the map's 신촌 sheet at their building, a press there sets the walker
  // down where the start list does (the walk before it, facing it)
  const townArea = AREAS[AREAS.length - 1][0];
  ui.town = places.filter((p) => p.group === townArea).map((p) => {
    const m = (campus.markers || []).find((q) => q.name === p.name);
    return { id: `town-${p.name}`, name: p.name, pos: m ? m.pos : [p.x, p.y], x: p.x, y: p.y, yaw: p.yaw };
  });

  // 연세로's 신촌문화축제 banner (May 1996, campus_town.glb's banner_yonseiro) comes down in September, when 연고전's
  // blue cloths hang there (life.js makeBanners, tools/yongo97.py); its two poles stay
  const festivalBanner = () => scene.traverse((o) => {
    for (const m of [o.material].flat()) if (m?.name === 'banner_yonseiro') m.visible = season !== 'september';
  });
  const setSeason = (v) => {
    season = v;
    festivalBanner();
    crowd.season = v;
    if (townCrowd) townCrowd.season = v;
    safeSet('y97-season', v);
    lib.setSeason(v);
    treeSeason(v);
    indoors.here?.setSeason?.(v);
    setFall(v);
    banners.userData.setSeason(v);
    posters.userData.setSeason(v);
    seasonButtons(v);
    $('#datestamp').textContent = SEASONS[v].date;
    bird.labels({ seasonLabel: SEASONS[v].short });
    // impostor textures and the cached tree shadows come from the leaf textures -> refresh after they load
    shadows.invalidate();
    texturesReady().then(() => { forest.renderImpostors(renderer); shadows.invalidate(); });
    ui.toast(SEASONS[v].label);
  };
  $('#datestamp').textContent = SEASONS[season].date;
  document.querySelectorAll('[data-season]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); setSeason(b.dataset.season); }));

  // ---------------------------------------------------------------- input / states
  let started = false, paused = false;
  const unpause = () => { paused = false; $('#pause').hidden = true; };
  const resume = () => {
    if (!started || ui.memoryOpen || ui.mapOpen) return;
    unpause();
    if (!bird.active) player.enabled = true;              // (the tour: the walker stays parked)
  };
  const pause = () => {
    if (!started || ui.memoryOpen || ui.mapOpen) return;
    paused = true;
    player.enabled = false;
    games.menu();
    const playing = games.on();
    $('#bird-pause').hidden = playing;
    indoors.menu(playing);
    // the hero: the title card's picker in the 캐릭터 tab, not while a mini game is on
    heroTo(true);
    pickEl.querySelectorAll('button[data-id]').forEach((b) => { b.disabled = playing; });
    $('#hero-busy').hidden = !playing;
    menuTab(playing ? 'games' : null);
    $('#pause').hidden = false;
    $('#resume').focus({ preventScroll: true });        // (keys: Enter goes on, Shift+Tab to the buttons above it)
  };
  const startWalk = (where = null, msg = null) => {
    if (started) return;
    started = true;
    $('#intro').hidden = true;
    $('#hud').hidden = false;
    if (MOBILE) $('#touch').hidden = false;
    resume();
    const how = MOBILE ? '화면 왼쪽을 누른 채 밀어서 걸어요' : 'W A S D 로 보는 쪽 앞 · 옆 · 뒤로 걷고, 마우스를 끌거나 ← → 로 방향을 바꿔요';
    ui.toast(msg || `${how} · ${where ? `${where}에서 출발해요` : '정문에서 백양로를 따라 걸어 보세요'}`, 5000);
  };
  let arriving = false;
  $('#start').addEventListener('click', async () => {
    if (arriving) return;
    const p = places[placeEl.value];         // '' → 정문 (the walker stands at the spawn: at first, and after toTitle)
    // (the halls round a place far from the gate may not be in yet: src/chunks.js)
    const wait = chunks.ensure(...(p ? [p.x, p.y] : campus.spawn.pos));
    if (wait) {
      arriving = true;
      $('#start').disabled = true;
      ui.toast('그쪽 건물을 세우는 중이에요…', 60000);
      await wait;
      $('#start').disabled = false;
      arriving = false;
    }
    if (p) { player.teleport(...walkOut(p.x, p.y), p.yaw); lookAnew(); }
    ui.setStart(p && !p.memory ? p.name : null, player.x, player.y);      // (the HUD names the hall set out from)
    startWalk(p ? (p.front ? `${p.name} 앞` : p.name) : null);
  });
  // the title card again without loading the page anew (the browser's back from a mini game started there, the tour's
  // way back when it was entered from there; the walk itself has no button for it: the menu picks who, when and the
  // game, the map where). Whatever is under way is let go of (the game, the tour, a card, a shot, the
  // birthday scene, the keys and fingers held) and the walker stands idle at the gate as when the page came up
  const toTitle = () => {
    if (!started && !bird.active) return;
    indoors.leave(true);
    digicam.close();
    games.stop();                        // (their onQuit go on with the walk: stopped below)
    started = false;
    paused = false;
    ui.setStart(null);
    if (ui.memoryOpen) ui.closeMemory();
    if (ui.mapOpen) ui.toggleMap(false);
    memos.closeAll();
    if (bird.active) leaveBird();            // (not started: it leaves for the title card)
    if (player.scripted) birthday?.abort();
    ball?.drop();
    shotBy = null;
    touch.reset();
    player.keys.clear();
    player.stick.set(0, 0);
    player.enabled = false;
    player.speed = 0;
    player.teleport(campus.spawn.pos[0], campus.spawn.pos[1], campus.spawn.yaw);
    player.showBody(true);
    play(player.actor, 'idle', { fade: 0 });
    player.actor.mixer.update(0.3);
    ui.setPrompt(null);
    for (const id of ['#pause', '#hud', '#touch', '#toast']) $(id).hidden = true;
    heroTo(false);
    $('#intro').hidden = false;
    games.records();
    lookAnew();
  };
  $('#resume').addEventListener('click', resume);
  const setFilm = (v) => { $('#opt-film').checked = v; post.setFilm(v); document.body.classList.toggle('film', v); bird.labels({ filmOn: v }); };
  const toggleFilm = () => setFilm(!$('#opt-film').checked);
  $('#opt-film').addEventListener('change', (e) => setFilm(e.target.checked));
  $('#opt-hq').addEventListener('change', (e) => { post.setHQ(e.target.checked); sun.shadow.mapSize.set(e.target.checked ? 4096 : 2048, e.target.checked ? 4096 : 2048); sun.shadow.map?.dispose(); sun.shadow.map = null; shadows.invalidate(); });
  // first person (src/player.js): V, the HUD button, the wheel or a pinch on past the closest view; remembered
  // the edge of the walked world (past the near grid and the two patches): a word on why the hill goes no further
  // (a note on 안산 at the north patch's corner: 「여기가 세상의 끝인가요!」), not more than once in 20 s
  let edgeSaid = -Infinity;
  player.onEdge = () => {
    const t = performance.now();
    if (t - edgeSaid < 20000) return;
    edgeSaid = t;
    ui.toast('여기가 걸을 수 있는 땅의 끝이에요 · 그 너머는 멀리 보이는 풍경이에요', 3500);
  };
  player.onView = (first) => {
    safeSet('y97-view', first ? 'first' : 'third');
    $('#viewbtn span').textContent = first ? '3인칭' : '1인칭';
    document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', (b.dataset.view === 'first') === first));
    if (started) ui.toast(first ? '1인칭 시점' : '3인칭 시점');
  };
  // (the game's address may say which: ./?game=shoot&view=first)
  const viewParam = new URLSearchParams(location.search).get('view');
  player.setFpv(viewParam ? viewParam === 'first' : safeGet('y97-view') === 'first');
  document.querySelectorAll('[data-view]').forEach((b) => {
    b.classList.toggle('on', (b.dataset.view === 'first') === player.fpv);
    b.addEventListener('click', (e) => { e.stopPropagation(); player.setFpv(b.dataset.view === 'first'); });
  });
  // ---------------------------------------------------------------- 실내 (the doors: src/doors.js, in and out: src/indoors.js)
  const doors = new Doors(campus, (x, y) => hfNear.height(x, y));
  const bankBoard = doors.union && makeBankBoard(campus, MOBILE);
  if (bankBoard) scene.add(bankBoard);
  // the interiors on the map, each with its picture of the 실내 list (games.js): a press there sets the walker down
  // before the door, facing it, within reach of its prompt. 중앙도서관 · 대강당 · 학생회관 are memory spots of the campus sheet and
  // 신촌역 is on the 신촌 sheet already (its marker is exit 2); the shops are no named buildings, so they come in here
  {
    const before = (m, n) => {
      const [x, y] = colliders.resolve(m.x + n[0] * 1.1, m.y + n[1] * 1.1, 0.6);
      return { x, y, yaw: Math.atan2(n[0], -n[1]) };
    };
    const icon = (kind) => INDOOR_LIST.find(([k]) => k === kind)?.[3] ?? '';
    const shops = [doors.bookshop, doors.poolhall, doors.recordshop].filter(Boolean)
      .map((m) => ({ id: `town-${m.kind}`, name: m.name, pos: [m.mx, m.my], indoor: icon(m.kind), ...before(m, m.front.n) }));
    const ex = doors.subway.find((m) => m.e[5] === 2);
    const town = ui.town.map((p) => (ex && p.name === '신촌역 (2호선)'
      ? { ...p, indoor: icon('subway'), ...before(ex, [Math.cos(ex.e[2]), Math.sin(ex.e[2])]) } : p));
    ui.indoor = new Map([doors.library, doors.auditorium, doors.union].filter(Boolean).map((m) => [m.name, { indoor: icon(m.kind), ...before(m, m.front.n) }]));
    // (these first: where names crowd, theirs are the ones placed)
    ui.town = [...shops, ...town].sort((a, b) => !!b.indoor - !!a.indoor);
  }
  // a page left open over a deploy: the code of an interior or a mini game (each named after this deploy's main script)
  // is gone from the server. Then the new deploy is loaded at that one's start card (q: indoor=… / game=…)
  const reloadFresh = async (q) => {
    if (!(await newerDeploy())) return false;
    ui.toast('게임이 새로 올라와서 다시 불러와요', 4000);
    setTimeout(() => { location.href = `play.html?${q}`; }, 1500);
    return true;
  };
  const openNearby = () => {
    if (indoors.busy) return;
    if (ui.memoryOpen) { ui.closeMemory(); return; }      // (a memory card; inside, a paper being read at the library's stands)
    if (indoors.here) {                                   // (a note within reach, else the interior's own: a ticket at a machine)
      const m = memos.nearest(player.x, player.y, player.pos.y);
      if (m) memos.read(m); else indoors.here.action(player);
      return;
    }
    if (games.on()) return;     // (the game: the key is the shot, shotDown)
    if (ball && !bird.active && ball.action()) { ui.setPrompt(ball.prompt()); return; }
    if (birthday && !bird.active && birthday.action()) { ui.setPrompt(null); return; }
    const m = !bird.active && memos.nearest(player.x, player.y, player.pos.y);      // (a note within reach first)
    if (m) { memos.read(m); return; }
    const en = !bird.active && indoors.near();
    if (en) { indoors.ask(en); return; }
    const l = ui.nearestLandmark(player.x, player.y);
    if (l) { player.enabled = false; ui.openMemory(l); }
  };
  const toggleMap = () => {
    if (!started || games.on() || indoors.here || indoors.busy) return;
    if (ui.mapOpen) { ui.toggleMap(false); return; }
    player.enabled = false;
    ui.toggleMap(true, player.x, player.y);
  };

  // ---------------------------------------------------------------- 캠퍼스 둘러보기 (bird's-eye tour, blender-free: src/birdseye.js)
  const pickRay = new THREE.Raycaster();
  pickRay.firstHitOnly = true;
  const downRay = new THREE.Raycaster();
  downRay.firstHitOnly = true;
  const roofs = [...walkables, ...player.walls];     // ground and the building / landmark meshes (BVHs built above)
  const surfaceAt = (x, y) => {
    downRay.set(from.set(x, 900, -y), DOWN);
    const h = downRay.intersectObjects(roofs, false)[0];
    return h ? h.point.y : -1e9;
  };
  const birds = new Birds(scene, { groundAt, surfaceAt, colliders, forest, sunMap, mobile: MOBILE });   // 까치 · 비둘기 (src/birds.js)
  // sound (src/audio.js): synthesized, started by the first click of the title card
  const sound = new Sound({ camera, campus, hf: hfNear });
  birds.onTakeOff = (b) => sound.flap(b.x, b.h + 0.3, -b.y);
  // (the ball is fetched also when the walker comes near the court: a failure there is quiet, the game tells it: minigames.js)
  const loadBall = () => (ballLoad ||= !S.court ? Promise.resolve(null) : import('./hoops.js').then(({ Basketball }) => {
    ball = new Basketball({ scene, player, ui, court: S.court, hf: hfNear, shadows, mobile: MOBILE, patch: sharePatch });
    ball.onSound = (what, p, k) => sound.ball(what, p, k);
    if (blobs) blobs.ball = ball;
    return ball;
  }).catch((err) => { ballLoad = null; ballMiss = true; console.error(err); return null; }));
  // the shot: held down with the ball in hand and let go (hoops.js), by E, Space or the prompt button; `by` says which,
  // so only that one coming up shoots
  let shotBy = null;
  const shotDown = (by) => {
    if (!ball?.mine || ball.shot || bird.active || !player.enabled || !ball.press()) return false;
    shotBy = by;
    ui.setPrompt(ball.prompt());
    return true;
  };
  const shotUp = (by) => { if (by && by === shotBy) { shotBy = null; ball?.letGo(); ui.setPrompt(ball?.prompt()); } };
  // what the interiors (src/indoors.js) and the mini games (src/minigames.js) are given: the scene and everybody in it,
  // the cards over the walk, and the walk's own state and ways (the getters: made further down)
  const host = {
    campus, doors, scene, renderer, camera, player, cast, crowd, townCrowd, traffic, street, shadows, blobs, sound, ui, memos, post, lib, chunks, birthday, places,
    mobile: MOBILE, groundAt, standAt, landAt, sharePatch, setSeason, scooterModel: P.scooter?.scene, loadBall, ball: () => ball,
    season: () => season, hero: () => heroId, started: () => started, walking: () => started && !paused,
    startWalk, resume, unpause, toTitle, closeCards, hallsIn, lookAnew, reloadFresh,
    openBooks: (shared, shop) => openBookTable(shared, shop), openTapes: () => openTapeShop(),
    get touch() { return touch; }, get digicam() { return digicam; }, get indoors() { return indoors; }, get games() { return games; },
  };
  indoors = new Indoors(host);
  games = new MiniGames(host);
  if (birthday) birthday.onSplash = (p) => sound.splash(p);
  $('#opt-sound').checked = sound.on;
  $('#opt-sound').addEventListener('change', (e) => { sound.setOn(e.target.checked); indoors.volume(e.target.checked ? VOLUME : 0); });
  for (const id of ['#start', '#tour-start', '#quick-go']) $(id).addEventListener('click', () => sound.start());
  const SEASON_KEYS = Object.fromEntries(SEASON_ORDER.map((s, i) => [`Digit${i + 1}`, s]));
  // the tour may go over all the detailed ground: the near grid and the patches beside it (terrain.south: 신촌 로터리)
  const tourBounds = (() => {
    const h = T.near.half, b = { x0: -h, x1: h, y0: -h, y1: h };
    for (const P of Object.values(T)) {
      if (!P || P === T.near || !(P.nx && P.ny && P.step && P.x0 !== undefined)) continue;
      b.x0 = Math.min(b.x0, P.x0); b.y0 = Math.min(b.y0, P.y0);
      b.x1 = Math.max(b.x1, P.x0 + (P.nx - 1) * P.step); b.y1 = Math.max(b.y1, P.y0 + (P.ny - 1) * P.step);
    }
    return b;
  })();
  const bird = new BirdsEye({
    camera, dom: canvas, landmarks: [...campus.landmarks, ...north], markers: (campus.markers || []).filter((m) => !NORTH.includes(m.name)),
    heightAt: (x, y) => hfNear.height(x, y),
    groundAt,
    surfaceAt,
    bounds: tourBounds,
    pickGround: (nx, ny) => {
      pickRay.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const h = pickRay.intersectObjects(walkables, false)[0];
      return h ? [h.point.x, -h.point.z] : null;
    },
    onWalkHere: (x, y, l) => {
      // a pin's walker stands where the start list puts it: before the door, facing it (a building's tag sits inside
      // its footprint, a memory spot's pin in the middle of its ground: the parterres before 언더우드관, the azaleas
      // round 용재관, the eagle's dais); 정문: the walk's own start
      const p = l && (l.id === 'gate' ? { x: campus.spawn.pos[0], y: campus.spawn.pos[1], yaw: campus.spawn.yaw } : places.find((q) => q.name === l.name));
      if (!p) [x, y] = colliders.resolve(x, y, 0.6);
      const fromTitle = !started;
      leaveBird();
      const [lx, ly, yaw] = landAt(p ? p.x : x, p ? p.y : y);            // (신촌: on the nearest open walk)
      if (fromTitle) startWalk(ui.placeName(lx, ly, false));
      player.teleport(lx, ly, yaw ?? p?.yaw ?? null);
      player.cam.ready = false;
      lookAnew();
    },
    onMemory: (l) => { player.enabled = false; ui.openMemory(l); },
    // the guided flight: the halls round the next place first (src/chunks.js), and no flying on under the memory card
    onGuideTo: (x, y) => chunks.ensure(x, y),
    held: () => ui.memoryOpen,
    onAction: (what) => {
      if (what === 'back') leaveBird();
      else if (what === 'shoot') games.open('shoot');
      else if (what === 'film') toggleFilm();
      else if (what === 'season') setSeason(SEASON_ORDER[(SEASON_ORDER.indexOf(season) + 1) % SEASON_ORDER.length]);
    },
  });
  // guide: the guided flight (the title card's 「날아서 둘러보기」, ./play.html?tour) rather than free flight
  const enterBird = (guide = false) => {
    if (bird.active || games.on() || indoors.here || indoors.busy) return;
    if (ui.memoryOpen) ui.closeMemory();
    if (ui.mapOpen) ui.toggleMap(false);
    unpause();
    player.enabled = false;
    touch.reset();
    bird.labels({ seasonLabel: SEASONS[season].short, filmOn: $('#opt-film').checked });
    if (started) {
      const d = camera.getWorldDirection(new THREE.Vector3());
      bird.enter({ x: player.x, y: player.y, yaw: Math.atan2(d.x, -d.z), player: { x: player.x, y: player.y }, guide });
    } else {
      $('#intro').hidden = true;
      $('#hud').hidden = false;
      bird.enter({ player: null, guide });
    }
    ui.setPrompt(null);
    if (guide) ui.toast(`안내 비행 · 명소 ${bird.stops.length}곳을 차례로 날아가요. ${MOBILE ? '화면을 밀면' : '화면을 끌거나 키를 누르면'} 멈추고 직접 날 수 있어요`, 6000);
    else ui.toast(MOBILE ? '캠퍼스 위로 날아가기 · 한 손가락으로 밀고 두 손가락으로 확대·회전, 이름표를 누르면 그곳으로 가요'
      : '캠퍼스 위로 날아가기 · 방향키(WASD)로 날고 이름표를 누르면 그곳으로 가요', 4000);
  };
  const leaveBird = () => {
    if (!bird.active) return;
    if (ui.memoryOpen) ui.closeMemory();
    bird.exit();
    forest.nearDist = 230;
    if (started) {
      // swoop back down behind the walker from where the tour camera is now
      player.cam.pos.copy(camera.position);
      player.cam.look.copy(bird.focus);
      player.cam.ready = true;
      player.enabled = true;
      lastPlace = -1;
    } else {
      $('#hud').hidden = true;
      $('#intro').hidden = false;
    }
    lookAnew();
  };
  const toggleBird = () => (bird.active ? leaveBird() : enterBird());
  $('#birdbtn').addEventListener('click', (e) => { e.stopPropagation(); toggleBird(); e.currentTarget.blur(); });
  $('#tour-start').addEventListener('click', () => enterBird(true));

  // ---------------------------------------------------------------- 캠퍼스 쪽지 (src/memos.js)
  // N or the HUD's 「쪽지」: a note where the walker stands; E (or a tap on it) reads one; the title and settings cards'
  // 「캠퍼스 쪽지」: the list, and from it a note's place. Its cards stop the walker; the settings card stays under them
  const memoFree = () => started && !paused && !bird.active && !games.on() && !games.busy() && !ui.memoryOpen && !ui.mapOpen && !indoors.busy;
  memos.attach({
    zone: (n) => doors.zoneOf(n),
    scene, camera, player, canvas, walls: player.walls, patch: sharePatch,
    // (챔프2 오락실's board for notes and 오늘의 책's two: a note there is pinned on it)
    boards: [...siteBoards(campus.town?.sites), ...onulBoards(doors.bookshop)],
    season: () => season,                            // (kept with a new note: ./?memo=<id> goes back to it)
    placeAt: (x, y) => ui.placeName(x, y, onRoad(x, y)),
    toast: (t, ms) => ui.toast(t, ms),
    canPick: memoFree,
    onOpen: () => { player.enabled = false; },
    onClose: () => { if (!paused) resume(); },
    // walk to a note: 2.6 m before it and a little to its right (the walker's head off it in the third person),
    // facing it
    onGo: async (n) => {
      if (games.on()) { ui.toast('미니 게임 중에는 쪽지로 갈 수 없어요'); return; }
      closeCards();
      const fx = Math.sin(n.yaw), fy = Math.cos(n.yaw), side = player.fpv ? 0 : 0.8, hello = '쪽지가 붙은 곳으로 왔어요 · E 키나 쪽지를 눌러 읽어요';
      // inside 신촌역 (down the stairs nearest it), the library …: the interior's code comes then, set down straight
      // before it, 1.8 m off (the passages and the rows of desks are narrow)
      const door = doors.forNote(n);
      if (door) {
        if (indoors.busy) return;
        const x = n.x + fx * 1.8, y = n.y + fy * 1.8;
        if (!started) startWalk(null, hello); else unpause();
        await indoors.toNote(door, n, { x, y, z: n.z, yaw: Math.atan2(-(n.x - x), n.y - y) });
        return;
      }
      const x = n.x + fx * 2.6 - fy * side, y = n.y + fy * 2.6 + fx * side;
      await indoors.leave(true);
      await hallsIn(x, y);
      const [lx, ly] = landAt(x, y);
      const yaw = Math.atan2(-(n.x - lx), n.y - ly);
      if (!started) startWalk(null, hello);
      else { unpause(); ui.toast('쪽지가 붙은 곳으로 왔어요'); }
      player.teleport(lx, ly, yaw);
      player.cam.lift = 0;
      lookAnew();
      resume();
    },
  });
  ui.memos = memos;
  const writeMemo = () => { if (memoFree()) memos.openWrite(); };
  // the list from the walk itself (L or the HUD's 「쪽지 목록」), not only from the title and settings cards
  const listMemos = () => { if (memoFree()) memos.openList(); };
  // ---------------------------------------------------------------- 디카 (src/digicam.js)
  // P or the HUD's 「사진 찍기」: the walker stops and looks through a camera; the photos to download. Its own keys
  // (main.js's keydown leaves them to it), but for the seasons and the film, which change the picture
  const digicam = new DigiCam({
    player, camera, canvas, sound, scene, cast, shadows, blobs, groundAt,
    inside: (x, y) => player.col.insideBuilding(x, y),
    toast: (t, ms) => ui.toast(t, ms),
    canOpen: () => memoFree() && !memos.open && !indoors.here,     // (not inside 신촌역 or the library)
    place: (x, y) => ui.placeName(x, y, onRoad(x, y)),
    date: () => SEASONS[season].date,
    onOpen: () => { player.enabled = false; touch.reset(); player.keys.clear(); player.stick.set(0, 0); ui.setPrompt(null); },
    onClose: () => resume(),
    keys: (e) => { if (SEASON_KEYS[e.code]) setSeason(SEASON_KEYS[e.code]); else if (e.code === 'KeyF') toggleFilm(); },
  });
  $('#camerabtn').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); digicam.open(); });
  // ---------------------------------------------------------------- 카세트테이프 (src/tapes.js)
  // 태림레코드의 진열대(recordshop.js action: 「테이프 고르기」)에서 고르고 사고, HUD 의 「카세트」로 듣는다. 소리는
  // YouTube 의 플레이어: 도는 동안 게임 소리를 줄인다(audio.js duck)
  const cassette = new Cassette({
    toast: (t, ms) => ui.toast(t, ms),
    onPlaying: (on) => { sound.duck(on ? 0.35 : 1); $('#tapebtn').classList.toggle('on', on); },
    goShop: doors.recordshop ? () => { if (indoors.here?.kind !== 'recordshop') indoors.go(doors.recordshop); } : null,
  });
  const tapeShop = new TapeShop({
    onBuy: (t) => ui.toast(`${t.artist} 「${t.album}」 테이프를 샀어요`, 2200),
    onListen: (t) => cassette.open(t),
    onClose: () => { player.enabled = started && !paused && !indoors.busy; },
  });
  const openTapeShop = () => {
    player.enabled = false; player.keys.clear(); touch.reset(); player.stick.set(0, 0); ui.setPrompt(null);
    tapeShop.open();
  };
  // ---------------------------------------------------------------- 오늘의 책 평대 (src/books.js)
  // 가게 안 평대 앞(bookshop.js action: 「평대의 책 보기」)에서 연세춘추에 나온 책을 살펴보고 산다. 주소에 실려 온 친구의
  // 책가방(?indoor=bookshop&books=…)은 들어서면 바로 열린다
  const bookTable = new BookTable({
    season: () => season,
    onBuy: (b) => ui.toast(`「${b.t}」을 샀어요 · 책가방에 넣었어요`, 2200),
    onClose: () => { player.enabled = started && !paused && !indoors.busy; },
  });
  // (shop: 학생회관의 슬기샘에서 열면 그 이름)
  const openBookTable = (shared = null, shop = null) => {
    if (!['bookshop', 'union'].includes(indoors.here?.kind) || indoors.busy) return;
    player.enabled = false; player.keys.clear(); touch.reset(); player.stick.set(0, 0); ui.setPrompt(null);
    bookTable.open(shared, shop);
  };
  $('#tapebtn').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); if (cassette.on) cassette.close(); else cassette.open(); });
  $('#memolistbtn').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); listMemos(); });
  $('#memobtn').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); writeMemo(); });
  $('#memo-pause').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); memos.openList(); });
  $('#bird-pause').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); enterBird(); });
  // (others' notes: the list again now and then while walking; the ones gone blow away)
  setInterval(() => { if (started && !document.hidden && !memos.open) memos.load(); }, 300_000);

  addEventListener('keydown', (e) => {
    if (bird.active) {
      // the tour's own keys live in birdseye.js; here only leaving it and the game-wide season keys
      if (ui.memoryOpen) { if (e.code === 'Escape' || e.code === 'Enter') ui.closeMemory(); return; }
      if (e.code === 'KeyB' || e.code === 'Escape') leaveBird();
      else if (SEASON_KEYS[e.code]) setSeason(SEASON_KEYS[e.code]);
      return;
    }
    if (!started || memos.open || digicam.on || tapeShop.on || bookTable.on || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (indoors.here?.keys?.(e)) return;                  // (당구를 치는 중: 그 경기의 키, src/billiards/match.js)
    const shootout = games.get('shoot');
    if (shootout?.resultsOpen) { if (e.code === 'Escape') shootout.stop(); return; }
    if (games.busy()) return;           // (their Escape: the games' own)
    // (농구 시합, 족구 and the scooter have their own keys: here only the settings card)
    if (games.active()) { if (e.code === 'Escape') { if (paused) resume(); else pause(); } return; }
    // (the settings card is open: Enter is its focused button's, and no card opens behind it)
    if (paused && (e.code === 'Enter' || e.code === 'KeyE' || e.code === 'KeyM')) return;
    if (e.code === 'KeyB' && !ui.memoryOpen) { enterBird(); return; }
    if ((e.code === 'KeyE' || e.code === 'Space') && !e.repeat && shotDown(e.code)) return;
    if (e.code === 'KeyE' || e.code === 'Enter') openNearby();
    else if (e.code === 'KeyM') toggleMap();
    else if (e.code === 'KeyN' && !e.repeat) { e.preventDefault(); writeMemo(); }
    else if (e.code === 'KeyL' && !e.repeat) { e.preventDefault(); listMemos(); }
    else if (e.code === 'KeyF') toggleFilm();
    else if (e.code === 'KeyV' && !e.repeat) player.setFpv(!player.fpv);
    else if (SEASON_KEYS[e.code]) setSeason(SEASON_KEYS[e.code]);
    else if (e.code === 'Escape') {
      if (ui.memoryOpen) ui.closeMemory();
      else if (ui.mapOpen) ui.toggleMap(false);
      else if (paused) resume(); else pause();
    }
  });
  addEventListener('keyup', (e) => shotUp(e.code));
  addEventListener('blur', () => shotUp(shotBy));
  const walkLabels = new WalkLabels(campus.markers || [], camera, $('#blabels'));
  // HUD buttons (the only way in on a phone: no keys there)
  const touch = new TouchControls(player, canvas, $('#stick'));
  const tap = (sel, fn) => $(sel).addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); fn(); });
  // the prompt: a tap does what E does; with the ball in hand it is the shot, held down and let go (shotDown)
  let swallow = false;
  $('#prompt').addEventListener('pointerdown', (e) => { if (shotDown('p' + e.pointerId)) { swallow = true; e.preventDefault(); } });
  addEventListener('pointerup', (e) => shotUp('p' + e.pointerId));
  addEventListener('pointercancel', (e) => shotUp('p' + e.pointerId));
  tap('#prompt', () => { if (swallow) swallow = false; else openNearby(); });
  tap('#minimap', toggleMap);
  tap('#mapbtn', toggleMap);
  tap('#menubtn', pause);
  tap('#viewbtn', () => player.setFpv(!player.fpv));

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight);          // CSS pixels: EffectComposer applies the pixel ratio itself
  });

  // ---------------------------------------------------------------- atmosphere (materials.js ATMOS)
  // every material in the scene gets the drifting cloud shadows and the height fog: the library's (patched as they
  // are made) and the rest, made here and there (terrain, far hills, city, impostors, people, banners, the fountain)
  scene.traverse((o) => { for (const m of [].concat(o.material || [])) globalPatch(m); });
  share(scene);
  verge.attach(terrain.material);          // (after these passes: its material replays the terrain's edits)
  const cloudK = ATMOS.uCloud.value.z;
  addEventListener('keydown', (e) => {        // C: cloud shadows off / on (no option for it in the settings card)
    if (e.code !== 'KeyC' || e.repeat || (!started && !bird.active) || indoors.here?.playing || ui.memoryOpen || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const on = ATMOS.uCloud.value.z === 0;
    ATMOS.uCloud.value.z = on ? cloudK : 0;
    ui.toast(on ? '구름 그림자 켬' : '구름 그림자 끔');
  });

  // ---------------------------------------------------------------- loop
  const clock = new THREE.Clock();
  let tAcc = 0, lastPlace = 0;
  const onRoad = (x, y) => {
    // distance to 백양로 centre line
    let best = 1e9;
    for (let i = 1; i < R.pts.length; i++) {
      const [ax, ay] = R.pts[i - 1], [bx, by] = R.pts[i];
      best = Math.min(best, closestOnSegment(x, y, ax, ay, bx, by)[2]);
    }
    return best < eWalk + R.walk + 1;
  };
  let viewW = 0, viewH = 0;        // 0: size once on the first frame too
  let fixedDt = 0, recording = false;  // trailer recording: the loop is stepped by hand at a fixed frame time
  const crowdView = new THREE.Frustum(), crowdViewM = new THREE.Matrix4();
  crowd.view = crowdView;
  if (townCrowd) townCrowd.view = crowdView;
  // the render scale, down a step where the walk's frames are slow and a smaller picture is faster (autoscale.js):
  // computers by 1.25, 1.0, 0.75, phones once, to 1.0 (TECH_NOTE.md)
  const autoScale = new AutoScale(scale0, scaleRules(MOBILE), (r) => {
    renderer.setPixelRatio(r);
    post.composer.setPixelRatio(r);
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight);
  }, () => { if (!autoScale.said) ui.toast('화면이 느려서 해상도를 낮췄어요', 3500); autoScale.said = true; });      // (once)
  const frame = () => {
    if (!recording) autoScale.frame((started || bird.active) && !paused && !document.hidden);
    if (lateBags.length) wearBags(4);
    // a window resized while the tab was in the background may never send 'resize': check every frame
    if (!recording && (innerWidth !== viewW || innerHeight !== viewH)) { viewW = innerWidth; viewH = innerHeight; dispatchEvent(new Event('resize')); }
    const dt = fixedDt || Math.min(0.05, clock.getDelta());
    tAcc += dt;
    // inside 신촌역 (subway.js) or the library (library.js): the walker and the interior's scene, nothing of the campus
    // or the streets
    const indoor = indoors.here;
    if (indoor?.active) {
      glassProbe?.update(camera, dt, false);
      if (started) {
        player.update(dt);
        if (player.goal?.there) {
          player.goal = indoor.goals.shift() ?? null;
          if (!player.goal) { player.enabled = !paused; player.cam.lift = 0; }
        }
        indoor.update(dt, player);
        if (indoors.here && tAcc - lastPlace > 0.25) {
          lastPlace = tAcc;
          const m = !memos.open && memos.nearest(player.x, player.y, player.pos.y);
          ui.setPrompt(ui.memoryOpen || memos.open || bookTable.on || tapeShop.on ? null : m ? `쪽지 · ${MOBILE ? '눌러서 ' : ''}읽기` : indoor.prompt(player, MOBILE));
          if (indoor.kind !== 'subway') ui.setPlace(indoor.placeAt(player.x, player.y, player.pos.y));
        }
      }
      memos.update(dt, tAcc);
      if (!dryRun) post.draw(tAcc);
      return;
    }
    if (started) {
      crowd.movers(player.x, player.y, player.movers);
      traffic.movers(player.x, player.y, player.movers);
      street?.movers(player.x, player.y, player.movers);
      if (townCrowd?.shown) townCrowd.movers(player.x, player.y, player.movers, true);
      birthday?.movers(player.x, player.y, player.movers);
      games.get('shoot')?.movers(player.x, player.y, player.movers);
      digicam.update(dt);
      player.update(dt);
      digicam.afterUpdate(dt);       // (after the walker's clip: the friends in the photo, everybody's pose)
    }
    let span = SH;
    if (bird.active) {
      bird.update(dt, player);
      // wider shadows and more full-detail trees the higher up the view is
      span = bird.cur.dist > 260 ? 340 : bird.cur.dist > 90 ? 220 : SH;
      forest.nearDist = bird.cur.dist > 150 ? 330 : 230;
    }
    // what the shadows, tree LOD and crowd culling centre on: the camera, or the ground point below a bird's-eye view
    const focus = bird.active ? bird.focus : camera.position;
    if (!started && !bird.active) {
      // slow cinematic drift along 백양로 behind the title card
      const s = (tAcc * 3.2) % (center.length - 60) + 20;
      const p = center.at(s), d = center.dir(s);
      camera.position.set(p.x - d.y * 4, center.h(s) + 9 + Math.sin(tAcc * 0.2) * 2, -(p.y + d.x * 4));
      camera.lookAt(p.x + d.x * 40, center.h(s + 40) + 6, -(p.y + d.y * 40));
    }
    sky.position.copy(camera.position);
    updateAtmosphere(dt);
    forest.update(focus);
    grass.update(camera.position, tAcc);
    fall?.update(camera);
    camera.updateMatrixWorld();         // (the crowd's view: who is out of it skips their bones, life.js VIEW_PAD)
    crowdView.setFromProjectionMatrix(crowdViewM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    crowd.update(dt, tAcc, started ? player : NOBODY, focus);
    if (townCrowd && (townCrowd.shown || townCrowdNear(focus))) {
      townCrowd.update(dt, tAcc, started ? player : NOBODY, focus);
      townCrowd.shown = townCrowd.people.some((p) => p.a.holder.parent);
    }
    birthday?.update(dt, tAcc, started && !bird.active, focus);
    crowd.bubbles.update(tAcc, started && !bird.active);
    birds.update(dt, tAcc, started ? player : NOBODY, crowd.people, focus);
    traffic.update(dt, started ? player : NOBODY, focus, walkers, camera.position);
    street?.update(dt, focus, started ? player : null, camera);
    gates.update(dt, traffic);
    fountainWater?.update(dt, camera);
    brookWater?.update(dt, camera);
    lib.uniforms.uWindT.value = tAcc;     // the wind in the leaves, branches and banners (materials.js sway)
    if (!ballLoad && !ballMiss && S.court && (focus.x - S.court.pos[0]) ** 2 + (focus.z + S.court.pos[1]) ** 2 < 150 * 150) loadBall();
    ball?.update(dt, tAcc, started && !bird.active);
    games.update(dt, tAcc, paused || ui.memoryOpen || ui.mapOpen);
    blobs?.update(camera.position);
    memos.update(dt, tAcc);
    sound.update(dt, tAcc, { player, walking: started && !bird.active, crowd, traffic: heard, birds, season });
    decals.update(camera.position);
    curbs.update(camera.position);
    // the shadow frustum follows the view in texel-snapped steps; people and cars are redrawn into it every frame
    shadows.update(focus, bird.active ? focus.y : camera.position.y - 10, span);
    if (MOBILE) for (const s of carSets) s.m2 = bird.active ? 0 : CAR_MAX_MOBILE ** 2;   // (the tour shows them all)
    kitCull.update(camera, !!townCover?.look(camera.position, townIn && started && !bird.active));
    chunks.updateLod(camera.position);      // (the far cells' stand-ins: farlod.js)
    updatePcss(sun, post.hq);    // contact-hardening shadows on the desktop HQ path only
    if (bird.active) {
      ui.drawMinimap(bird.cur.x, bird.cur.y, bird.mapYaw);
      if (tAcc - lastPlace > 0.25) {
        lastPlace = tAcc;
        ui.setPlace(`하늘에서 · ${ui.placeName(bird.cur.x, bird.cur.y, onRoad(bird.cur.x, bird.cur.y))}`);
      }
    } else if (started) {
      ui.drawMinimap(player.x, player.y, player.yaw);
      walkLabels.update(dt, player.x, player.y);
      if (!bird.active && tAcc - lastPlace > 0.25) {
        lastPlace = tAcc;
        const l = ui.nearestLandmark(player.x, player.y);
        ui.setPlace(ui.placeName(player.x, player.y, onRoad(player.x, player.y)));
        const game = games.on(), busy = game || !!ball?.pick;      // (picking up the ball: no other prompt meanwhile)
        const bp = game && !games.get('shoot')?.on ? null : busy ? ball.prompt() : ball?.prompt() || birthday?.prompt();
        const m = !game && !busy && !memos.open && memos.nearest(player.x, player.y, player.pos.y);
        // (a door walked into asks even with a note near it: 오늘의 책's front has one a metre from the door; the prompt
        // and E keep the note first)
        const en = !game && !busy && !indoors.busy && indoors.near();
        indoors.approach(en || null);
        ui.setPrompt(bp ? bp : m ? `쪽지 · ${MOBILE ? '눌러서 ' : ''}읽기` : en ? `${en.name} · ${MOBILE ? '눌러서 ' : ''}들어가기`
          : l && !busy && !ui.memoryOpen ? `${l.name} · ${MOBILE ? '눌러서 ' : ''}추억 보기` : null);
      }
      if (MOBILE) ui.clearWalker(player.screenBox(camera));     // the prompt button off the walker (phones)
    }
    if (dryRun) return;
    // a shot (src/digicam.js) where the walk is drawn below the screen's own pixels (phones: 1): that one frame at the
    // screen's density, up to 2, so the photo is not the size of a CSS pixel grid. Not with TAA (a new size starts
    // its history over: the frame would come out unsmoothed); the desktops draw at their density already
    const shotR = digicam.want && !post.taaOn ? Math.min(devicePixelRatio, 2) : 0, r0 = renderer.getPixelRatio();
    const sizeR = (r) => { renderer.setPixelRatio(r); post.composer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); };
    if (shotR > r0 + 0.01) sizeR(shotR);
    glassProbe?.update(camera, dt, post.hq && started && !bird.active && autoScale.i === 0);     // (what the near windows mirror; not where the frames come slowly)
    chunks.cull(camera);
    // (util.js SKIP 'post', a trial: the scene straight to the screen)
    try { if (SKIP.has('post')) { renderer.setRenderTarget(null); renderer.render(scene, camera); } else post.draw(tAcc); } finally { chunks.restore(); }
    digicam.afterDraw();            // (a shot: the picture just drawn, before the browser lets it go)
    if (shotR > r0 + 0.01) sizeR(r0);
  };
  const glassProbe = PROBE ? new GlassProbe(renderer, scene, chunks, shadows) : null;
  let dryRun = false;               // (frame() without its drawing: the first frame's view set up ahead, below)
  // The first frame's work done ahead while the page still answers: the scene's shaders compiled for the target
  // post.js draws the scene into (no tone mapping there), in the background where the browser can
  // (KHR_parallel_shader_compile), then every texture in (each went up to the GPU as it came, materials.js upload).
  // Held a desktop's first frame for 3 s, after the start button had come on.
  // The shaders first: a program is made from what maps a material has, not from their pictures, so on a slow line
  // they are compiled while the last textures still come down (they waited for the textures before: the same
  // programs, 1.3 s later).
  orderDownloads(false);            // (every model is parsed by now: nothing left to put before a texture)
  // The title camera starts at the gate, the walk at the chosen hero's hall. Overlap just the
  // missing bytes with the shader links. No parsing or textures added to the loading screen.
  const startAt = quick ? (quick.place && places.find((p) => p.memory && p.name === quick.place.name)) : places[placeEl.value];
  if (startAt) chunks.prefetchAt(startAt.x, startAt.y);
  await stage('필름을 끼우는 중…', 8);
  const warm = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const parallel = parallelCompile(renderer);
  ev(`컴파일 시작(${parallel ? '한꺼번에' : '몇 개씩'})`);
  // (what the sun's shadow pass draws: its depth programs as well, warmup.js)
  const casts = renderer.shadowMap.enabled ? (o) => o.castShadow || o.layers.isEnabled(DYNAMIC_LAYER) : null;
  // (a frame drawn between two slices, warmup.js paintTurn; the title card's portraits wait till the first scene, their
  // first one drawn below)
  const rest = paintTurn;
  heroPics.hold(true);
  if (parallel) {
    renderer.setRenderTarget(warm);
    const compiled = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await compiled;
    if (casts) await compileInSlices(renderer, scene, camera, warm, null, { casts, budget: SLICE, rest });
  } else {
    // (the links a few at a time, not all in the first frame: warmup.js; their time out of the first frames' 190)
    await compileInSlices(renderer, scene, camera, warm, (f) => progress('', 90 * f), { casts, budget: SLICE, rest });
  }
  // the full-screen passes' programs, and the lawn's light measured (grass.js), out of the first frame too
  await compilePasses(renderer, post.composer.passes, warm, { budget: SLICE, rest });
  // (the title card's portraits in the page's idle moments while the textures come, as before)
  heroPics.hold(false);
  ev('컴파일 끝');
  progress('햇살을 고르는 중…');
  await texturesReady();
  ev('텍스처 다 옴');
  heroPics.hold(true);
  grass.calibrate();
  await rest();
  // ... and what it sends up to the GPU (the meshes' buffers, the textures they draw with) for the view it will show:
  // a frame without its drawing (the title's view, the trees' and kits' detail for it, the bags), then the scene
  // drawn a few meshes at a time into the small target, and the sun's static shadow cache for that view (shadows.js:
  // the first frame's largest part on a desktop)
  dryRun = true;
  frame();
  dryRun = false;
  await rest();
  await drawInSlices(renderer, scene, camera, warm, { budget: SLICE, rest });
  ev('장면 올림');
  await shadows.prime(camera, warm, rest, { budget: SLICE });
  // (the title card's portraits: their own context and the first one, which the page's first idle moment, right after
  // the first scene, would otherwise bring)
  await heroPics.prime(rest);
  await rest();
  progress('첫 장면을 그리는 중…', parallel ? 20 : 5);
  loading.coast(MOBILE ? 6 : 2.5);
  warm.dispose();
  renderer.setAnimationLoop(frame);
  heroPics.hold(false);
  post.setSize(innerWidth, innerHeight);          // CSS pixels: EffectComposer applies the pixel ratio itself
  // offline trailer recording (used from the browser console / automation): fixed-size frames, stepped by hand
  const record = {
    start(w = 1920, h = 1080) {
      recording = true;
      renderer.setAnimationLoop(null);
      renderer.setPixelRatio(1);
      post.composer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      post.setSize(w, h);
    },
    step(dt = 1 / 30) { fixedDt = dt; frame(); fixedDt = 0; },
    stop() {
      recording = false;
      renderer.setPixelRatio(autoScale.scale);
      post.composer.setPixelRatio(renderer.getPixelRatio());
      viewW = viewH = 0;
      clock.getDelta();
      renderer.setAnimationLoop(frame);
    },
  };
  window.__y97 = { lite: LITE, mobile: MOBILE,      // (the device tools say which path the page took: .claude/skills/device-test/bs.mjs)
    // the interiors: the doors, the ways in and out (the one the walker is in, by its kind: below, __y97.library)
    doors, indoors,
    enterSubway: (no) => indoors.enter(doors.subway.find((m) => m.e[5] === no) ?? doors.subway[0]), entrances: doors.subway,
    enterLibrary: (at, floor) => indoors.enter(doors.library, at, floor), libDoor: doors.library,
    libFloor: (n, where) => (indoors.here?.kind === 'library' ? indoors.toFloor(n, where) : indoors.enter(doors.library, null, n)),
    enterAuditorium: (at) => indoors.enter(doors.auditorium, at), audDoor: doors.auditorium,
    enterUnion: (at, gate) => indoors.enter(doors.unions.find((m) => m.gate === gate) ?? doors.union, at), unionDoor: doors.union, unionDoors: doors.unions,
    enterBookshop: (at) => indoors.enter(doors.bookshop, at), onulDoor: doors.bookshop,
    enterPoolhall: (at) => indoors.enter(doors.poolhall, at), poolDoor: doors.poolhall, startBilliards: games.billiards,
    enterRecordshop: (at) => indoors.enter(doors.recordshop, at), recDoor: doors.recordshop, cassette, tapeShop, bookTable, memos,
    leaveIndoor: (now, no) => indoors.leave(now, no), leaveSubway: (now, no) => indoors.leave(now, no),
    scene, camera, player, renderer, forest, ui, lib, setSeason, crowd, townCrowd, cast, traffic, street, bird, toggleBird, shadows, fountainWater, brookWater,
    startWalk, enterBird, leaveBird, toTitle, record, digicam, birthday, post, grass, glassProbe, sunMap, blobs, curbs, verge, sound, birds, landAt, places,
    get ball() { return ball; }, loadBall,
    // the mini games: each of them once it is loaded (__y97.race …), and its code asked for
    games, startShoot: () => games.open('shoot'), ...Object.fromEntries(Object.entries({ loadRace: 'run', loadLecture: 'class', loadPickup: 'pickup', loadJokgu: 'jokgu', loadScooter: 'scooter', loadBday: 'bday' })
      .map(([name, key]) => [name, () => games.load(key)])),
    // tools/bake_sun_shadows.mjs (desktop path: it draws with the shadow map; the page needs reloading afterwards)
    // (the kits whole for it: it draws them from above, tile by tile)
    bakeSunMap: async () => {
      kitCull.whole();
      kitCull.enabled = false;
      chunks.lodOff = true;                // (the cells' own meshes, not their far stand-ins)
      chunks.updateLod(camera.position);
      crowd.view = null;                   // (the people stay as the bake hides them, life.js VIEW_PAD)
      if (townCrowd) townCrowd.view = null;
      try {
        return await bakeSunMap({ renderer, scene, sun, sunDir, shadows, forest, hf: hfNear, walk: walkables, hide: [banners, ...(ball?.balls.map((b) => b.mesh) ?? [])], skip: farScenery });
      } finally {
        kitCull.enabled = true;
        chunks.lodOff = false;
        crowd.view = crowdView;
        if (townCrowd) townCrowd.view = crowdView;
      }
    },
    kitCull, chunks, get townCover() { return townCover; }, autoScale,
    // every cell of the halls and landmarks in (src/chunks.js), the textures at full size (materials.js laterFull),
    // the late bags, the heroes' portraits and the board's photos: the tools that shoot or bake wait for it
    get campusLoaded() { return chunks.loaded && chunks.farDone && texturesFull() && !lateBags.length && portraitsIn && boardIn; } };
  for (const k of Object.keys(INDOOR_KINDS)) Object.defineProperty(window.__y97, k, { get: () => (indoors.here?.kind === k ? indoors.here : null) });
  for (const [name, key] of Object.entries({ shootout: 'shoot', race: 'run', quiz: 'photo', pager: 'pager', cheer: 'cheer', pickup: 'pickup', jokgu: 'jokgu', scooter: 'scooter', lecture: 'class', bday: 'bday' })) {
    Object.defineProperty(window.__y97, name, { get: () => games.get(key) });
  }
  window.__y97.atmos = ATMOS;
  window.__y97.loading = loading;

  // ready once the first frames are drawn (the shadow map's and the post passes' shaders are compiled there)
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  placeEl.disabled = false;
  loading.done('1997년, 백양로에 도착했습니다.');
  ev('로딩 끝');
  if (LITE) decodersAtOnce(1);
  if (HOG) hog(HOG, renderer);
  for (const id of ['#start', '#tour-start']) $(id).disabled = false;
  games.ready();
  document.querySelectorAll('#panel-indoor button').forEach((b) => { b.disabled = false; });
  // the start card's button (quick, at the top): the season it says, the parameter dropped, then the note's spot or the game
  if (quick) {
    const go = $('#quick-go');
    go.textContent = quick.label;
    go.disabled = false;
    go.addEventListener('click', async () => {
      if (started) return;
      go.disabled = true;
      await quick.ready;
      go.disabled = false;
      if (quick.memo !== null && !quick.note) return;
      if (quick.card !== null && !quick.place) return;
      if (quick.season && quick.season !== season) setSeason(quick.season);
      const { note, game, tour, indoor, place } = quick;
      quick.leave();
      if (note) memos.go(note);
      else if (place) {            // (a memory card's spot: the title card's 출발할 곳 picked for it; 정문 is the list's first)
        const i = places.findIndex((p) => p.memory && p.name === place.name);
        placeEl.value = i < 0 ? '' : i;
        $('#start').click();
      }
      else if (tour) $('#tour-start').click();
      else if (indoor) {
        sound.start(); startWalk();
        const lf = /^library(\d)?$/.exec(indoor);
        const went = indoors.go(doors.main(lf ? 'library' : indoor) ?? doors.main('subway'), null, lf?.[1] ? +lf[1] : null);
        // (a friend's bag of books in the address: the table's card at once, theirs first)
        if (indoor === 'bookshop' && BAG_PARAM.length) went.then(() => openBookTable(BAG_PARAM));
      }
      else $(`#${game}-start`).click();
    });
  }
  board.userData.pin().then(() => { boardIn = true; });
  window.__y97.sunFull = false;
  Promise.resolve(sunMap.full()).then(() => { window.__y97.sunFull = true; });      // (the baked shadows' full map: bakedshadow.js)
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
  if (!SKIP.has('stream')) chunks.stream(() => { const f = bird.active ? bird.focus : camera.position; return [f.x, -f.z]; }, LITE ? LITE_REACH : Infinity, LITE ? LITE_KEEP : Infinity);
  // (a phone short of memory sets in only the cells within LITE_REACH, and takes the others' stand-ins made already)
  if (!LITE) chunks.startFar();
  else if (!SKIP.has('far')) chunks.liteFar(MODELS + 'far/', () => { const f = bird.active ? bird.focus : camera.position; return [f.x, -f.z]; });
  // what never moves out of the frame's matrix update (world.js holdStill): the cells' two groups (their meshes and
  // stand-ins stand at the origin) and the kits' parts (they move their instances, never themselves)
  for (const g of Object.values(chunks.groups)) holdStill(g);
  for (const st of kitCull.sets) for (const d of [st.near, st.far, st.far2, st.far3]) if (d) for (const m of d.parts) if (m.parent === scene) holdStill(m);
  // then the big textures at full size, where the loading screen had their smaller copies (materials.js laterFull)
  // (and the late textures: the far trees' impostors drawn again with their leaves, the shadows with them)
  (LITE ? chunks.nearIn : chunks.allIn).then(() => (SKIP.has('late') ? null : upgradeTextures())).then(() => {
    const shows = (root, names) => { let y = false; root.traverse((o) => { if (o.isMesh && names.has(o.material?.name)) y = true; }); return y; };
    const late = Object.keys(forest.impostors).filter((k) => shows(forest.kits[k], lib.lateNames));
    if (late.length) forest.renderImpostorsOf(renderer, late);
    shadows.invalidate();
  });
  // the town beyond the gate: its houses, 신촌 로터리's landmarks and signs, the bridge (campus_town.glb, 1.3 MB), down
  // while the title card is up rather than on the loading screen (2026-11-16). __y97.townLoaded: for the tools that
  // shoot or bake (tools/snapshots.mjs, tools/bake_sun_shadows.mjs)
  window.__y97.townLoaded = !campus.town;
  const cellsIn2 = LITE ? chunks.nearIn : chunks.allIn;
  // (set in once its textures are in and its shaders compiled, as a late campus cell is: set in at once, the first
  // look south linked its seven programs in one frame, a 90 - 120 ms gap)
  const loadTown = () => (window.__y97.townReady ??= loadGLB(MODELS + 'campus_town.glb').then(async (g) => {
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
      if (!townCover) {
        const { blocks, landmarks = [] } = campus.town;
        kitCull.cover = chunks.cover = townCover = new TownCover(solidMap(blocks, new Set(landmarks.map((d) => d.block))));
        townCover.whole = SKIP.has('squares');
        chunks.movers = [...traffic.cars, ...(street?.cars ?? [])];
      }
      const town = [];
      for (const o of parts) o.traverse((m) => { if (m.isMesh) town.push(m); });
      chunks.coverable = [...terrainTiles.children, ...patchGround.flatMap((t) => t.children), ...farTerrain.children, ...roadMeshes, ...amph,
        ...banners.children, ...posters.children, board, ...town];
      townIn = true;
    }
    return parts;
  }).catch((e) => console.warn('no campus_town.glb:', e)).finally(() => { window.__y97.townLoaded = true; }));
  // (what comes after the loading screen is in: a page that the browser closes before this died of it, loading.js)
  if (!campus.town) cellsIn2.then(() => loading.settled());
  else if (!LITE) Promise.all([loadTown(), cellsIn2]).then(() => loading.settled());
  else {
    // A phone short of memory: the town not behind the title card (an iPhone with 4 GB had its page closed there,
    // seconds after the loading screen, 2026-12-16) but once the walk or the flight is under way and within LITE_TOWN
    // of the gate. Its houses come into view then, as a late cell's halls do.
    // Taken out again past LITE_TOWN_KEEP (its 27 MB of vertices were the largest part a long tour added, and an
    // iPhone 13's page was closed 4.5 minutes into one: TECH_NOTE.md 「4 GB 아이폰」), and in again when the view comes
    // back (the file from the browser's cache).
    cellsIn2.then(() => loading.settled());
    let town = null;                       // its parts in the scene
    setInterval(() => {
      if (!$('#intro').hidden) return;
      const f = bird.active ? bird.focus : camera.position, north = -f.z - campus.spawn.pos[1];
      if (town && north > LITE_TOWN_KEEP) {
        for (const g of town) { g.removeFromParent(); g.traverse((o) => o.geometry?.dispose()); }
        town = null;
        townIn = false;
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

main().catch((e) => {
  console.error(e);
  loading.fail('불러오기 실패: ' + e.message);
});
