// People: Quaternius CC0 modular characters (blender/characters.py) driven by the shared rig clips,
// in the manner of the sim-office engine (actors.js): a holder group, an AnimationMixer per person,
// cross-faded clips, and walk/run cycles whose playback speed follows the ground speed (no foot sliding).
// The clips are motion capture fitted to the rigs (blender/mocap.py): walks of different paces (each with its
// own speed over the ground, the rig's `speeds`), a run, standing (idle, and shifting the weight, looking about, arms
// folded, talking, on the phone), sitting and sitting talking; the wave, the reach and the shake of the head are
// the pack's.  locomotion() takes the walk nearest the speed; whoever stands plays `a.stand` (life.js sets it).
import * as THREE from 'three';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { loadGLB } from './world.js';
import { pcss, windTime, imageTexture } from './materials.js';
import { HERO_BAGS, baggedGeometry } from './bags.js';
import { MOBILE, mulberry, versioned } from './util.js';
import { ev } from './gpulog.js';
import { tallOf, statureOf, kindOf } from './who.js';
import { girdleClip } from './armpose.js';
import { waveClip } from './wave.js';
import { MotionMixer, startMotion } from './motion.js';
export { play, gesturing, locomotion, turnStep } from './motion.js';

export const PEOPLE = {
  'p01': '게스 긴팔 티 · 연청바지',
  'p02': '체크 남방 · 청바지',
  'p04': '연세 점퍼 · 블랙진',
  'p03': '남색 후드티',
  'p05': '줄무늬 티 · 진청바지',
  'p06': '콤비 재킷',
  'p07': '교수님',
  'p08': '교직원',
  'p09': '연세 티 · 연청바지',
  'p10': '분홍 니트 · 통바지',
  'p11': '빨간 니트 · 청치마',
  'p12': '크림색 맨투맨 · 블랙진',
  'p13': '노란 카디건',
  'p14': '교직원',
  'p15': '줄무늬 티 · 청바지',
  'p16': '초록 남방 · 면바지',
  'p17': '청남방 · 밤색 바지',
};
export const STUDENTS = ['p01', 'p02', 'p04', 'p03', 'p05', 'p06',
  'p09', 'p10', 'p11', 'p12', 'p13'];
export const HEROES = ['p01', 'p11', 'p04', 'p09', 'p02', 'p13', 'p06', 'p10',
  'p12', 'p03', 'p15', 'p16', 'p17'];
// the thirteen you can walk as: a name of the class of 1997 (the first two from the film 건축학개론, 2012, whose first half
// is a campus of 1996), the college they are of, and the hall their walk starts at (a name of campus.json's markers
// or landmarks: places.js startPlaces); height: their own, barefoot (the model: men 1.713 m, women 1.602 m)
// short: the college as students called it (the title card's thirteen buttons have room for no more)
export const HERO = {
  'p01': { name: '승민', college: '공과대학', short: '공대', place: '제1공학관' },
  'p11': { name: '서연', college: '음악대학', short: '음대', place: '음악대학' },
  'p04': { name: '성구', college: '상경대학', short: '상경대', place: '상대신관', height: 1.80 },
  'p09': { name: '지은', college: '문과대학', short: '문과대', place: '인문관' },
  'p02': { name: '성훈', college: '이과대학', short: '이과대', place: '과학관' },
  'p13': { name: '은정', college: '사회과학대학', short: '사과대', place: '연희관' },
  'p06': { name: '준호', college: '법과대학', short: '법대', place: '광복관' },
  'p10': { name: '지영', college: '교육과학대학', short: '교과대', place: '용재관' },
  'p12': { name: '수진', college: '생활과학대학', short: '생과대', place: '가정관' },
  'p03': { name: '동현', college: '의과대학', short: '의대', place: '의과대학' },
  // (the three models from here on are nobody of the crowd: STUDENTS, the crowd's pool, stays as it was)
  'p15': { name: '혜진', college: '간호대학', short: '간호대', place: '간호대학' },
  'p16': { name: '정우', college: '신과대학', short: '신과대', place: '아펜젤러관' },
  'p17': { name: '현정', college: '치과대학', short: '치대', place: '치과대학' },
};
// a name and a college: the thirteen's, and of the others whoever has one (민수 walks in the crowd only)
export const NAMED = { ...HERO, 'p05': { name: '민수', college: '공과대학' } };
// what to call anybody (농구 시합 lists all the men): a name, or what they are
export const nameOf = (id) => NAMED[id]?.name ?? (kindOf(id) === 'prof' ? '교수님' : kindOf(id) === 'staff' ? '교직원' : id);

// Every part of a person (skin, clothes, hair ...) is a flat colour, so one vertex-coloured material serves
// everyone and each person is a single SkinnedMesh: one draw call (and one in the shadow pass) instead of 6-10.
// What a vertex is rides along as the attribute `part`: its roughness, its kind (KIND: cloth, skin, hair, or a
// hard thing: shoes, glasses, a bag) and how shut in it is by the rest of the person (blender/people/person.py
// occlude(): the hair over the brow, the chin over the throat, sleeves, hems, the legs beside each other).
// The shader makes of the flat colours what they are (PERSON_MAT.onBeforeCompile):
//  - the shut-in places are shaded (the sky's light and its mirror image all the way, the sun's less), skin warmly
//  - cloth is unevenly dyed and worn, takes a soft light at grazing angles (its fuzz), and folds: trousers stack up
//    at the ankle and crease at the knee and the crotch, tops drape. The folds are a height over the rest pose
//    (bumped), so they stay on the cloth as it moves; they fade where a fold is smaller than a pixel
//  - skin has a little sheen; in the sun, a warm band where the sun's light ends on it, and an ear with the sun behind
//    it shines red (SKIN_SUN: the model says where skin is thin, in the attribute `leg`); from very near, its
//    grain, not the same all over a face (SKIN_ZONE)
//  - hair, from near, is strands (HAIR): locks and threads running down from the crown, each a little darker or paler;
//    its gloss two bands of light round the head where the strands lie across the light, from the sun and from the
//    sky; and its hem the strands' own ends, each somewhere within the cut's raggedness of the shell's edge (the model
//    says how far a point is from that edge, in the attribute `leg`: a head has no trousers). Further off none of it
//    is worked out and the hair is the flat colour with an even shine, as it was (reference/고증 4.9.2)
//  - trousers are drawn by a leg's own coordinates (the attribute `leg`, blender/people/legs.py cut_trousers: which
//    way a point faces round the leg, and its height from the hem to the waistband): the seams down the outside and
//    the inside, the hem, the waistband, the back pockets and the front pockets' openings; and denim its wash, worn
//    pale on the front of the thigh, the knee and the seat and left dark inside the leg, behind the knee and at the
//    hem, the more the paler the jeans (WASH: dark, mid, stone-washed; khaki and slacks have the seams alone)
//  - a checked shirt (체크 남방) is the cloth of the material `Check`, drawn by where a point lies on the model at
//    rest: round the trunk and up it, or round a sleeve and along it (the sleeves begin at the shoulder joints: the
//    attribute `leg` of such a vertex is CHECK_W and where those are, mergeParts); over the shoulders, where the
//    cloth lies flat, across and back. Broad darker bands both ways, darkest where two cross, and a thin line
//    between them: a deep red on pale cloth, cream on dark
// Phones go without the folds and the strands, the bands and the ends of hair (no noise in the fragment shader there).
// The eyes, brows and mouths are a few lines drawn on one small atlas all the people share (blender/faces.py): the
// front of a face lies on its own cell, everything else on the blank cell, and the picture multiplies the vertex
// colour. So the lines keep to whatever skin a person of the crowd has, and fade into it with distance (mip maps).
// The picture's alpha is how much of that shows: the rest is the white of the eye.
// What is printed on a chest (YONSEI on a jumper and a tee, the film 건축학개론's GEUSS triangle) is drawn the same
// way, from the atlas' print cell: ink is the picture's colour times the cloth's, white lettering its alpha.
// Glasses: everybody's model has a pair, a few millimetres thin. Thinner than a pixel, they glitter on and off from
// frame to frame where nothing smooths the edges (phones have no anti-aliasing, nor TAA): so a person who wears glasses
// has the rims' geometry drawn only while the rims are RIM_PX pixels or more across (faceLod: the index puts the glasses'
// triangles last, and the draw stops short of them), and from somewhat nearer than that on the same glasses drawn on
// the face from a second atlas (faces_rims.png), which the mip maps fade evenly with distance. Who wears them, and
// which rims, rides along as the attribute `glass` (0 none, 1 thin metal, 2 dark horn; plus 4 x the person's blink
// and 64 x the wash of their jeans).
// Blinking: every few seconds (each of the BLINKS kinds of the crowd in its own time) the eyes of a face are drawn
// shut for an eighth of a second: skin over the eye's place on the cell and the lashes' line, sagging in the middle.
// By the clock of the wind; the line only from near.
// The face from near: the atlas gives a face 256 pixels, which is what a screen shows of it from about a metre; nearer
// (walking up to somebody, the first person, 「얼굴 가까이」 on the title card) the lines are only lines. So each model
// has a picture of its own, four times as fine and drawn in full (blender/faces.py draw_near: an iris, lashes, the
// brows' hairs, both lips, the shade round the eyes), and with it the face's relief and gloss (the ball of the eye, the
// lids, the lips: a normal map). They are fetched for a model only when somebody of it comes near and faces the view
// (faceLod, as each person is drawn), kept for the last few such models (NEAR.keep) and let go again; whoever is near
// is drawn with a material of that model's own, which is PERSON_MAT with those two pictures: the same shader program,
// where a uniform (uFaceIn, 0 on PERSON_MAT) lets everybody else skip the near face altogether. In the shader the two
// faces are blended by how many pixels the atlas' cell takes on the screen (NEAR.px0 .. px1), so nothing pops.
// The eyes of a near face turn to the view (GAZE, gazeOf): the eye's picture is read a little to the side.
// And a near face moves (FACE_ACT, actOf; reference/고증 4.9.9): while a line of theirs is up over their head (talk.js
// Bubbles: speaks()) the lips part and close syllable by syllable, and they smile as they greet: the corners of the
// mouth go up and out and the lower lids come up. The lips are points of the face's finer sheet (blender/people/face.py
// head_face), moved in the vertex shader by where they lie on the face's cell (the model says where its mouth is:
// faces.py mouth_frame, the uniforms uMouth and uLip); the mouth's inside and the lids are drawn. Everybody else is
// drawn with all of it at 0 (PERSON_MAT): one test of a uniform a vertex.
// On desktop the two halves of a near face differ (FACE_SIDE, uFaceSide): one brow and one corner of the mouth a little
// higher, by who it is, one corner first in a smile; and the brows go up as they speak, greet and listen (listens()).
// A brow is moved as a lid is, by reading the picture from a little further down: nothing of the head's mesh moves
// there, so nothing comes through the fringe or the glasses.
const KIND = { cloth: 0, skin: 1, hair: 2, hard: 3 };
const kindOfPart = (name) => (name === 'Skin' ? KIND.skin : /^(Hair|Bridge)/.test(name) ? KIND.hair : /Glasses|feet/.test(name) ? KIND.hard : KIND.cloth);
const SKIN_ROUGH = 0.5;
const personMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.8 });
const PERSON_MAT = personMaterial();
PERSON_MAT.name = 'person';
const FACE_BIAS = '-0.75', EYE_WHITE = '0.84, 0.83, 0.80';     // (faces.py WHITE)
const BLANK_UV = 0.9;              // the middle of the atlas' blank cell (u and v): faces.py BLANK (the last of 5 x 5)
const RIM_W = 0.0022;              // the rims' thickness in the game, m (faces.py RIM_T, scaled as the people)
const RIM_UV = 0.0032;             // the same on the atlas: RIM_T / (2 HALF) / GRID
const RIM_PX = MOBILE ? 1.2 : 0.35;   // the rims' geometry from this many pixels across (desktop: TAA resolves less)
const RIMS = ['#77736c', '#2a2420'];  // thin metal, dark horn (crowdLook picks one; the shader's drawn ones alike)
const glsl = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const RIMS_TEX = { value: null };
const BLINKS = 16;
// the eye on a cell of the atlas (blender/faces.py: a cell is 2 HALF = 15 cm of the face, the eye line TOP under its
// top): the middle of an eye from the nose, its half width and height, as fractions of the cell
const EYE_U = 0.036 / 0.15, EYE_V = 0.042 / 0.15, EYE_A = 0.021 / 0.15, EYE_B = 0.013 / 0.15;
function loadTexture(file, srgb) {
  return new Promise((res, rej) => imageTexture(versioned(PEOPLE_DIR + file), { srgb, keep: true }, (t) => {
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;               // (glTF texture coordinates: v from the top)
    t.anisotropy = 4;
    res(t);
  }, rej));
}
async function loadFaces() {
  // (without the drawn glasses the far ones are only left out: no reason to hold the people up)
  const [face, rims] = await Promise.all([loadTexture('faces.png', true), loadTexture('faces_rims.png', false).catch(() => null)]);
  PERSON_MAT.map = face;
  RIMS_TEX.value = rims;
  PERSON_MAT.needsUpdate = true;
}
// the faces asked for once, by whoever asks first (main.js asks ahead of Cast.load, among the loading screen's first
// textures: materials.js texturesFirst)
let facesAsked = null;
export const askFaces = () => (facesAsked ||= loadFaces());
const GRID_F = '5.0';                  // (faces.py GRID)
// the face from near: blended in while the atlas' cell is px0 .. px1 pixels across on the screen, asked for from `ask`
// pixels; the pictures of `keep` models are kept at a time (phones: fewer, at half the size)
// (idle: a model's pictures may go when nobody has asked for them for so long, ms; fade: a fetched face comes in over
// so long; hold: a view that wants the far face waits so long after one that wanted the near one, when two views draw
// the same person in one frame)
const NEAR = { px0: 64, px1: 128, ask: 48, keep: MOBILE ? 2 : 6, max: MOBILE ? 512 : Infinity, idle: 4000, fade: 350, hold: 150 };
const EYE_GLOSS = [0.62, 0.92];        // the relief picture's gloss from which a pixel is the eye (faces.py EYE_GLOSS)
const FACE_M = 0.14;                   // a cell's width on a face, m (faces.py 2 HALF, at the people's scale)
const NO_FACE = { value: null }, NO_NEAR = { value: 0 }, NO_GAZE = { value: new THREE.Vector2() };
// skin in the sun (reference/고증 4.9.5). scatter: the light that went into the skin and comes out a little further on,
// a warm band where the sun's light ends (of the sun's light, at its most); through: the sun behind thin skin (an
// ear: the model's `thin`, in the attribute `leg` of skin) shines through it red; pore: the height of the skin's
// grain from very near, m (desktop)
// sky (desktop): how much of the colour of the light from all round (the blue of the sky, from which fair skin in the shade
// went grey) gives way to `warm` of the same brightness
const SKIN_SKY = { k: 0.6, warm: [1.07, 0.98, 0.95] };
const SKIN_SUN = { scatter: 0.24, through: 0.32, pore: 0.000035 };
// a near face's skin is not the same all over (desktop; pZone in the shader, by the place on the face's cell). deep: how
// deep the coarse pores of the nose and the inner cheeks are, m; fine: the grain on the brow and the outer cheeks, of
// `pore` (none on lips and lids); oil: the brow's middle, the nose and the chin a little glossier, matt: the cheeks a
// little less so; wing: how thin the wings of the nose count for the sun behind them (as the ears' `thin`). calm:
// how strong the pits are (and by half as much the fine grain), by who it is
const SKIN_ZONE = { deep: 0.00007, fine: 0.7, oil: 0.20, matt: 0.14, wing: 0.7, calm: { women: 0.5, men: 1, old: 1.2 } };
const NO_NOSE = { value: new THREE.Vector2(0.55, 0) };
// fair skin in full sun: from the light `at` (the brightest channel, linear) on, what is over it counts x / (1 + x / soft)
const SKIN_KNEE = { at: 0.55, soft: 0.45 };
// the eyes turn to whoever looks at the face from near (the near face only: its picture is read a little to the side
// in the eye's opening, so the iris moves under the lids). reach: how far the iris goes to the side and up or down, m
// on the face; turn: the angle at which it is half way there, rad; out: past this angle to the side the eyes give up
// and look ahead (nobody looks out of the corner of their eye for long); quick: how fast they move, 1/s
const GAZE = { reach: [0.0028, 0.0008], turn: 0.42, out: [1.0, 1.35], eye: [0.07, 0.075], quick: 14 };
// a near face moves (reference/고증 4.9.9). All lengths are shares of the atlas' cell (15 cm of the face).
//  open: how far the lips part for the widest vowel; up: the upper lip's share of that; chin: the skin under the
//  lower lip goes down with it over so far; teeth: the upper teeth show so far under the upper lip (and so much more
//  in a full smile)
//  corner: a full smile takes the corners of the mouth so far out and up, over about `round`
//  lid: a full smile brings the lower lids up so far
//  syll: seconds a syllable; quick: how fast the mouth follows (1/s), and the smile coming and going
//  beat: now and then a near face smiles a little by itself: every so many seconds (and up to so many more, by the
//  person), for so long, so much
const FACE_ACT = { open: 0.046, up: 0.16, chin: 0.06, teeth: [0.012, 0.014], corner: [0.016, 0.017], round: 0.066, lid: 0.019,
  syll: 0.17, quick: 26, smile: [5, 2.2], beat: [10, 8, 2.6, 0.4] };
// the halves of a near face (desktop; reference/고증 4.9.9 「좌우의 차이와 눈썹」).
//  brow, corner: how much higher one side's brow and corner of the mouth lie than the other's, m, from .. to by who it
//  is; like: the share of it for those whose faces follow photographs (4.9.19)
//  lead: in a smile one corner goes so much further than the middle of the two, the other so much less; late: how fast
//  the other one follows, of the first one's pace
//  raise: how far the brows go up at most, m, and never more than `give` of the skin between brow and lid (BROW_AT); one: the higher brow's share more of it; up, down: how fast, 1/s
//  hello, start, ask, stress: how much of `raise` for a greeting, a sentence's first word, the end of a question, a
//  wide syllable now and then
//  heard: of lines listened to, this share gets a move of the brows (so much) and this share a smile (so much)
const FACE_SIDE = { brow: [0.0005, 0.0010], corner: [0.0004, 0.0009], like: 0.5, lead: 0.14, late: 0.55,
  raise: 0.0030, give: 0.45, one: 0.10, up: 15, down: 5, hello: 1, start: 0.5, ask: 0.8, stress: 0.35, heard: [0.6, 0.55, 0.7, 0.5] };
// where a brow's lower edge and the top of the upper lid (its fold) lie, down the face's cell: between them the skin
// gives way as the brow goes up. Printed by tools/brow_frame.py from the numbers the faces are drawn by
const BROW_AT = {
  p01: [0.170, 0.223], p02: [0.136, 0.221], p03: [0.146, 0.220], p04: [0.181, 0.212], p05: [0.150, 0.200], p06: [0.112, 0.201],
  p07: [0.121, 0.207], p08: [0.133, 0.222], p09: [0.128, 0.187], p10: [0.134, 0.191], p11: [0.153, 0.199], p12: [0.130, 0.176],
  p13: [0.134, 0.193], p14: [0.112, 0.198], p15: [0.123, 0.187], p16: [0.129, 0.201], p17: [0.119, 0.173] };
const LIKE = ['p01', 'p04', 'p11'];
const NO_BROW = { value: new THREE.Vector2(0.135, 0.195) };
const NO_SIDE = { value: new THREE.Vector4() };
const NO_ACT = { value: new THREE.Vector4(0, 0, 0, 0.14) }, NO_MOUTH = { value: new THREE.Vector4(0.78, 0.15, 0, 0) }, NO_LIP = { value: new THREE.Vector2(0.05, 0.03) };
const FRAMES = {};                     // model id -> { mouth: {value}, lip: {value}, cell, warm, eyes } (Cast.load: the model's `face`)
const nearFaces = new Map();           // model id -> { state: 0 loading, 1 there, -1 none; col, nor, fade, seen, since }
function loadNear(id, name, srgb) {
  return new Promise((res, rej) => imageTexture(versioned(`${PEOPLE_DIR}faces/${id}${name}.png`), { srgb, max: NEAR.max, keep: true }, (t) => {
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.flipY = false;
    t.anisotropy = 4;
    res(t);
  }, rej));
}
// the near face of a model, asked for at the time `now` (ms): fetched on the first call, null until it is there (or
// when the models kept are all in use just now)
function nearFace(id, now) {
  let f = nearFaces.get(id);
  if (f) { f.seen = now; return f.state === 1 ? f : null; }
  let kept = 0, old = null;
  for (const [k, v] of nearFaces) {
    if (v.state < 0) continue;
    kept++;
    if (v.state === 1 && now - v.seen > NEAR.idle && (!old || v.seen < nearFaces.get(old).seen)) old = k;
  }
  if (kept >= NEAR.keep) {
    if (!old) return null;
    const o = nearFaces.get(old);
    o.col.dispose(); o.nor.dispose();
    nearFaces.delete(old);
  }
  nearFaces.set(id, f = { state: 0, seen: now, since: 0, fade: { value: 0 }, col: null, nor: null });
  Promise.all([loadNear(id, '', true), loadNear(id, '_n', false)]).then(([col, nor]) => {
    if (nearFaces.get(id) !== f) { col.dispose(); nor.dispose(); return; }
    Object.assign(f, { state: 1, col, nor, since: performance.now() });
  }, () => { f.state = -1; });
  return null;
}
// the material of one person who is near (kept on their mesh): PERSON_MAT as it is (whatever was patched onto it: the
// shadows, the atmosphere) with the model's two pictures `f` and the person's own gaze and face. The same shader
// program for everybody; a material each, so that two people of one model look and speak each their own way
const nearMats = new WeakMap();        // a person's mesh -> { f, mat, gaze, act, side }
function nearMat(mesh, f) {
  let n = nearMats.get(mesh);
  if (n && n.f === f) return n;
  n?.mat.dispose();
  const m = personMaterial(), fr = FRAMES[mesh.userData.person];
  m.name = PERSON_MAT.name;
  m.map = PERSON_MAT.map;
  m.userData.base = PERSON_MAT.version;
  n = { f, mat: m, gaze: { value: new THREE.Vector2() }, act: { value: new THREE.Vector4(0, 0, 0, fr ? fr.cell : NO_ACT.value.w) }, side: { value: new THREE.Vector4() } };
  nearMats.set(mesh, n);
  m.onBeforeCompile = (sh, renderer) => {
    PERSON_MAT.onBeforeCompile(sh, renderer);
    sh.uniforms.uFaceHi = { value: f.col };
    sh.uniforms.uFaceN = { value: f.nor };
    sh.uniforms.uFaceIn = f.fade;
    sh.uniforms.uGaze = n.gaze;
    if (fr) { sh.uniforms.uFaceAct = n.act; sh.uniforms.uMouth = fr.mouth; sh.uniforms.uLip = fr.lip; if (FINE) { sh.uniforms.uNose = fr.nose; sh.uniforms.uFaceSide = n.side; sh.uniforms.uBrow = fr.brow; } }
  };
  m.customProgramCacheKey = () => PERSON_MAT.customProgramCacheKey();
  return n;
}
// a checked shirt (the material `Check`): the checks' size up the trunk (m), how many go round the trunk and round a
// sleeve, how deep the trunk's oval is for its width (the reciprocal), a band's and a thin line's share of a check
const CHECK = { pitch: 0.054, round: 16, sleeve: 6, deep: '0.66', band: 0.40, line: 0.07 };
const CHECK_W = 77;                    // the attribute `leg`'s fourth byte on such cloth (trousers: 255, anything else: 0)
const LEG_TOP = '1.25';                // (blender/people/legs.py LEG_TOP)
const FINE = !MOBILE;               // the folds of cloth and the strands of hair
// hair from near (blender/people/hair.py TIP_FAR, WISP_FAR: the attribute `leg` of a head of hair is how far a point is
// from its strand's end, how glossy the hair is there, and how far up from the hem single strands end). near: the
// strands and their ends come in between so many metres to a pixel; gloss: the bands of light between these
// (sun, sky: how bright the narrow band and the broad one are, of the light that falls on the hair)
const HAIR = { tip: 0.06, wisp: 0.04, near: [0.006, 0.02], gloss: [0.02, 0.05], sun: [0.035, 0.04], sky: [0.009, 0.012], deep: 0.22 };
// the mouth on a face's cell, for both shaders. uFaceAct: how far the lips are parted (of a cell), the smile (0 .. 1), the
// lower lids up (0 .. 1), a cell's width on the face (m); uMouth: the line between the lips: its height at the middle
// (down from the cell's top), the mouth's half width, the line's rise to the corners by t squared and by |t| cubed;
// uLip: the lower lip's height, the upper's. As blender/faces.py draws them (mouth_line, lip_edges; sheets: the
// lower lip's first row lies 0.4 of the lip's height under the line, never less than 0.8 mm for the whole lip)
const MOUTH_GLSL = `
uniform vec4 uFaceAct, uMouth;
uniform vec2 uLip;
float pLipLine( float t ) { float a = min( abs( t ), 1.0 ); return uMouth.x - a * a * ( uMouth.z + uMouth.w * a ) + 0.002667 * exp( - 25.0 * t * t ); }
float pLipLow( float t ) { return max( uLip.x * pow( max( 1e-6, 1.0 - t * t / 0.6724 ), 0.7 ), 0.005333 ); }
float pMouthGap( float t ) { return uFaceAct.x * pow( max( 1e-6, 1.0 - t * t / 0.64 ), 0.8 ) * step( abs( t ), 0.8 ); }
`;
// ---------------------------------------------------------------- the folds a pose makes (reference/고증 4.13.9)
// Where a joint is bent the cloth inside the bend is pushed together: inside the elbow, behind the knee, across the
// groin and the belly of somebody seated, out from the armpit of a raised arm. The creases lie at places of the rest
// pose, as all folds here do (vRest: they stay on the cloth); only how high they stand comes from the pose, none of
// it on a straight limb. How far a joint is bent the vertex shader reads off the bones: a bone's matrix turns the
// model's own axes from the rest pose to now, so one column of it is where the arm (x) or the leg (y) points.
// Desktop only, from near (a crease thinner than a few pixels is left out), and nothing on the skirt, which is one
// tube moved by bones of its own (4.11.1).
// What of it a vertex has to know rides in the attribute `leg`, which a top leaves empty (POSE_FOLDS.mark): the elbow
// joint's x, the shoulder joint's height over 1 m, the cloth (CLOTH); a checked shirt has the shoulder's already. On
// the skirt the fourth byte is skirtW. It goes to the fragment shader in vHairT, which only hair uses otherwise.
const CLOTH = { knit: 0.1, tee: 0.4, shirt: 0.9 };         // 0: thick, few round folds .. 1: thin, many sharp ones
const POSE_FOLDS = {
  cloth: { p01: CLOTH.tee, p02: CLOTH.tee, p03: CLOTH.knit, p04: CLOTH.knit, p05: CLOTH.tee, p06: CLOTH.shirt, p07: CLOTH.shirt, p08: CLOTH.shirt,
    p09: CLOTH.tee, p10: CLOTH.knit, p11: CLOTH.knit, p12: CLOTH.knit, p13: CLOTH.knit, p14: CLOTH.shirt, p15: CLOTH.tee, p16: CLOTH.shirt, p17: CLOTH.shirt },
  bones: { Hips: 2, Chest: 5, UpperArmL: 10, LowerArmL: 12, UpperArmR: 35, LowerArmR: 37, UpperLegL: 58, LowerLegL: 60, UpperLegR: 61, LowerLegR: 63 },
  skirtW: 204,
  far: '22.0',                         // m (at a field of view of 90°): past this no crease is wide enough to show
  // onto a model's one mesh (mergeParts); a model whose bones lie in another order goes without
  mark(root, ranges, id) {
    let mesh = null;
    root.traverse((o) => { if (o.isSkinnedMesh) mesh ??= o; });
    if (!mesh || !ranges) return;
    // (the skirt's model has bones of the skirt where the legs' are: they turn with the thighs, which is all its top asks)
    const bones = mesh.skeleton.bones, skirt = ranges.some((r) => /^Skirt/.test(r.name)), B = this.bones;
    for (const k in B) if (bones[B[k]]?.name !== k && !(skirt && /Leg/.test(k))) { console.warn('no pose folds: bone', k, 'of', id); return; }
    const at = (k) => new THREE.Vector3().setFromMatrixPosition(_hm.copy(mesh.skeleton.boneInverses[B[k]]).invert());
    const byte = (v) => Math.max(1, Math.min(255, Math.round(v * 255)));
    const top = [byte(Math.abs(at('LowerArmL').x)), byte(at('UpperArmL').y - 1), byte(this.cloth[id] ?? CLOTH.tee), 0];
    const leg = mesh.geometry.attributes.leg.array;
    for (const r of ranges) {
      if (kindOfPart(r.name) !== KIND.cloth) continue;
      for (let i = r.start * 4; i < (r.start + r.count) * 4; i += 4) {
        if (/^Skirt/.test(r.name)) { if (leg[i + 3] === 255) leg[i + 3] = this.skirtW; } else if (!leg[i + 3]) leg.set(top, i);
      }
    }
  },
};
POSE_FOLDS.vertexPars = `
#ifdef USE_SKINNING
  // where the model's axis c points now, as the bone i has turned it (a column of the bone's matrix, getBoneMatrix)
  vec3 pBoneAxis( int i, int c ) {
    int size = textureSize( boneTexture, 0 ).x, j = i * 4 + c;
    return normalize( texelFetch( boneTexture, ivec2( j % size, j / size ), 0 ).xyz );
  }
#endif`;
// vHairT on cloth: x the bend of the elbow or the knee, on its inner side; y the arm raised, or the groin; z the belly
POSE_FOLDS.vertex = `
#ifdef USE_SKINNING
  if ( part.y < 0.5 && dot( leg, vec4( 1.0 ) ) > 0.0 && abs( leg.w - 0.8 ) > 0.01
    && - ( modelViewMatrix * vec4( transformed, 1.0 ) ).z < ${POSE_FOLDS.far} * projectionMatrix[ 1 ][ 1 ] ) {
    // (the bones are read only round the places that fold, with 14 cm to spare: as long as the edges of a coarse top)
    bool pL = position.x > 0.0;
    float pAx = abs( position.x );
    if ( leg.w > 0.5 ) {
      float pH = leg.z * ${LEG_TOP};
      bool pKnee = abs( pH - 0.49 ) < 0.27, pGroin = abs( pH - 0.92 ) < 0.26;
      if ( pKnee || pGroin ) {
        vec3 pThigh = pBoneAxis( pL ? ${POSE_FOLDS.bones.UpperLegL} : ${POSE_FOLDS.bones.UpperLegR}, 1 );
        if ( pKnee ) vHairT.x = smoothstep( 0.06, 0.8, 1.0 - dot( pThigh, pBoneAxis( pL ? ${POSE_FOLDS.bones.LowerLegL} : ${POSE_FOLDS.bones.LowerLegR}, 1 ) ) );
        if ( pGroin ) vHairT.y = smoothstep( 0.12, 0.8, 1.0 - dot( pBoneAxis( ${POSE_FOLDS.bones.Hips}, 1 ), pThigh ) );
      }
    } else {
      float pElbow = leg.x + ( leg.w > 0.2 ? 0.254 : 0.0 ), pY = position.y - 1.0 - leg.y;       // (from the shoulder)
      bool pAtElbow = abs( pAx - pElbow ) < 0.29, pPit = length( vec2( pAx - 0.36 * pElbow, pY + 0.07 ) ) < 0.30;
      if ( pAtElbow || pPit ) {
        float pSide = pL ? 1.0 : - 1.0;
        vec3 pArm = pSide * pBoneAxis( pL ? ${POSE_FOLDS.bones.UpperArmL} : ${POSE_FOLDS.bones.UpperArmR}, 0 );
        if ( pAtElbow ) {
          vec3 pFore = pSide * pBoneAxis( pL ? ${POSE_FOLDS.bones.LowerArmL} : ${POSE_FOLDS.bones.LowerArmR}, 0 );
          // (the inside of the bend: the side that faces the way the forearm turns off from the upper arm)
          vec3 pIn = ( bindMatrixInverse * vec4( pFore - pArm, 0.0 ) ).xyz;
          float pInner = dot( normalize( objectNormal ), pIn / max( length( pIn ), 1e-3 ) );
          vHairT.x = smoothstep( 0.05, 0.6, 1.0 - dot( pArm, pFore ) ) * smoothstep( - 0.7, 0.4, pInner );
        }
        if ( pPit ) vHairT.y = smoothstep( 0.25, 1.0, 1.0 + dot( pArm, pBoneAxis( ${POSE_FOLDS.bones.Chest}, 1 ) ) );
      }
      if ( abs( pY + 0.37 ) < 0.25 && pAx < 0.34 ) {
        vec3 pHipY = pBoneAxis( ${POSE_FOLDS.bones.Hips}, 1 );
        vec3 pLegs = pBoneAxis( ${POSE_FOLDS.bones.UpperLegL}, 1 ) + pBoneAxis( ${POSE_FOLDS.bones.UpperLegR}, 1 );
        vHairT.z = max( smoothstep( 0.12, 0.8, 1.0 - 0.5 * dot( pHipY, pLegs ) ), smoothstep( 0.04, 0.4, 1.0 - dot( pHipY, pBoneAxis( ${POSE_FOLDS.bones.Chest}, 1 ) ) ) );
      }
    }
  }
#endif`;
POSE_FOLDS.fragmentPars = `
  float pCreased = 0.0;                // how deep in a crease of the pose a pixel lies (0 .. 1), for its shade
  // the height (m) of the folds the pose makes at p of the rest pose; px: m to a pixel; n0: noise (pDyeA; it and pFolds'
  // are there already: two of its own took 0.2 ms more for eight people)
  float pPoseFolds( vec3 p, float trousers, float px, float n0 ) {
    float ax = abs( p.x ), thin;
    vec3 a = clamp( vHairT, 0.0, 1.0 ), x = vec3( 0.0 );       // how high each of the three; across its folds (m)
    if ( trousers > 0.5 ) {
      thin = floor( vGlass / 64.0 + 0.01 ) > 0.5 ? 0.35 : 0.8;                         // (denim is thick, slacks thin)
      float h = vLeg.z * ${LEG_TOP};
      a.x *= ( 1.0 - smoothstep( 0.02, 0.13, abs( h - 0.49 ) ) ) * ( 1.0 - smoothstep( 0.25, 0.62, vLeg.x ) );
      a.y *= ( 1.0 - smoothstep( 0.03, 0.12, abs( h - 0.92 ) ) ) * smoothstep( 0.45, 0.8, vLeg.x );
      x.xy = vec2( p.y + 0.25 * ( ax - 0.09 ), p.y - 0.55 * ax );
    } else {
      bool check = vLeg.w > 0.2;
      thin = check ? ${CLOTH.shirt.toFixed(1)} : vLeg.z;
      float elbow = check ? vLeg.x + 0.254 : vLeg.x, y0 = 1.0 + vLeg.y;
      vec2 d = vec2( ax - 0.36 * elbow, p.y - y0 + 0.07 );
      float r = length( d );
      a.x *= 1.0 - smoothstep( 0.03, 0.15, abs( ax - elbow ) );
      a.y *= smoothstep( 0.025, 0.07, r ) * ( 1.0 - smoothstep( 0.07, 0.16, r ) );
      a.z *= ( 1.0 - smoothstep( 0.02, 0.11, abs( p.y - y0 + 0.37 ) ) ) * smoothstep( 0.0, 0.5, vRestN.z ) * step( ax, 0.2 );
      // (from the armpit they run out like a fan, whose seam lies where there is no cloth; few and broad over the belly)
      x = vec3( ax + 0.3 * ( p.y - y0 ), a.y > 0.0 ? 0.055 * atan( d.x + d.y, d.y - d.x ) : 0.0, ( p.y + 0.8 * p.x * p.x ) / 1.4 );
    }
    float wide = mix( 0.050, 0.030, thin );                                            // (m from fold to fold)
    a *= 1.0 - smoothstep( 0.12, 0.34, px / wide );
    if ( a.x + a.y + a.z <= 0.0 ) return 0.0;
    vec3 s = sin( 3.14159265 * ( x / wide + 2.4 * n0 ) );
    float e = mix( 0.5, 0.18, thin );                                                  // (how rounded the valleys are)
    vec3 f = sqrt( s * s + e * e );
    a *= smoothstep( - 0.35, 0.05, pFoldN );       // (no fold runs all the way across)
    pCreased = clamp( dot( a, 1.0 - f ), 0.0, 1.0 );
    return dot( a, f ) * mix( 0.0100, 0.0062, thin );
  }`;
PERSON_MAT.onBeforeCompile = (sh) => {
  sh.uniforms.uRims = RIMS_TEX;
  sh.uniforms.uBlinkT = windTime;
  sh.uniforms.uFaceHi = NO_FACE;
  sh.uniforms.uFaceN = NO_FACE;
  sh.uniforms.uFaceIn = NO_NEAR;
  sh.uniforms.uGaze = NO_GAZE;
  sh.uniforms.uFaceAct = NO_ACT;
  sh.uniforms.uMouth = NO_MOUTH;
  sh.uniforms.uLip = NO_LIP;
  if (FINE) { sh.uniforms.uNose = NO_NOSE; sh.uniforms.uFaceSide = NO_SIDE; sh.uniforms.uBrow = NO_BROW; }
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 part;\nattribute float glass;\nattribute vec4 leg;\nvarying vec3 vPart, vRest, vRestN;\nvarying float vGlass;\nvarying vec4 vLeg;' + MOUTH_GLSL + (FINE ? 'uniform vec4 uFaceSide;' : ''))
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPart = part; vGlass = glass; vLeg = leg; vRest = position; vRestN = normal;
      if ( uFaceAct.x + uFaceAct.y${FINE ? ' + abs( uFaceSide.z ) + abs( uFaceSide.w )' : ''} > 0.0 && part.y > 0.5 && part.y < 1.5 && ( uv.x < 0.6 || uv.y < 0.8 ) ) {
        // a face that moves (FACE_ACT), by where a point of the skin lies on the face's cell
        vec2 fC = fract( uv * ${GRID_F} );
        float fT = ( fC.x - 0.5 ) / uMouth.y;
        float fB = fC.y - pLipLine( fT ), fLow = pLipLow( fT ), fUnder = step( 0.2 * fLow, fB );
        // the lips part: the lower lip goes down from its upper edge on (the sheet's first row under the line: the
        // strip up to the line is the mouth's inside now) and the skin under it with it, less and less down to the
        // chin; the upper lip goes up a little
        float fDown = fUnder * ( 1.0 - smoothstep( fLow, fLow + ${FACE_ACT.chin.toFixed(3)}, fB ) );
        float fUp = ( 1.0 - fUnder ) * ( 1.0 - smoothstep( 0.5 * uLip.y, uLip.y + 0.03, - fB ) );
        float fY = pMouthGap( fT ) * ( ${FACE_ACT.up.toFixed(3)} * fUp - ${(1 - FACE_ACT.up).toFixed(3)} * fDown );
        // a smile: the corners of the mouth, and what lies round them, up and out
        vec2 fD = vec2( ( abs( fT ) - 1.0 ) * uMouth.y, fC.y - pLipLine( 1.0 ) );
        float fS = ${FINE ? '( uFaceAct.y + ( fT < 0.0 ? uFaceSide.z : uFaceSide.w ) )' : 'uFaceAct.y'} * exp( - dot( fD, fD ) / ${(FACE_ACT.round ** 2).toFixed(6)} );
        transformed.xy += vec2( sign( fT ) * ${FACE_ACT.corner[0].toFixed(4)} * fS, fY + ${FACE_ACT.corner[1].toFixed(4)} * fS ) * uFaceAct.w;
      }`);
  // which way a hair runs at a vertex (in the view's frame, moved with the head as the normal is): down the head from
  // the crown, in the plane through the head's axis; on a tied tail, which is no round of the head, simply down
  if (FINE) sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vHairT;')
    .replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>' + POSE_FOLDS.vertexPars)
    .replace('#include <skinning_vertex>', `#include <skinning_vertex>
      vHairT = vec3( 0.0 );
      if ( part.y > 1.5 && part.y < 2.5 ) {
        // A side part: shear the strand coordinates across the forehead. The derivative of the
        // same smoothstep turns the tangent for the shine. Leave the hanging lengths straight.
        float slope = 0.0;
        if ( leg.w > 0.0 && leg.w < 1.0 ) {
          vLeg.w = 1.0;
          float sweep = smoothstep( -0.045, 0.005, position.x ) * smoothstep( 0.020, 0.130, position.z );
          float t = clamp( ( position.y - 1.515 ) / 0.130, 0.0, 1.0 );
          vRest.x += 0.078 * sweep * ( smoothstep( 0.0, 1.0, t ) - 0.5 );
          slope = 0.60 * sweep * 6.0 * t * ( 1.0 - t );
        }
        vec3 hR = vec3( vRest.x, 0.0, vRest.z + 0.04 );
        hR /= max( length( hR ), 1e-4 );
        vec3 hT = cross( vec3( hR.z, slope * hR.z, - hR.x ), normal );
        if ( dot( normal, hR ) < - 0.3 && normal.y < 0.4 ) hT = - hT;   // (the inner side of hair that hangs, not the crown before the axis)
        if ( dot( hT, hT ) < 0.04 ) hT = cross( normal, cross( vec3( 0.0, - 1.0, 0.0 ), normal ) );
        #ifdef USE_SKINNING
          hT = ( skinMatrix * vec4( hT, 0.0 ) ).xyz;
        #endif
        vHairT = normalMatrix * hT;
      }${POSE_FOLDS.vertex}`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vPart, vRest, vRestN;
      varying float vGlass;
      varying vec4 vLeg;
      uniform sampler2D uRims, uFaceHi, uFaceN;
      uniform float uFaceIn;
      uniform vec2 uGaze;${MOUTH_GLSL}
      // a line of half width w about x = 0, as much of the pixel as it covers (d: x over a pixel)
      float pLine( float x, float w, float d ) { return clamp( ( w - abs( x ) ) / max( d, 1e-5 ) + 0.5, 0.0, 1.0 ) * min( 1.0, 2.0 * w / max( d, 1e-5 ) ); }
      uniform float uBlinkT;
      // checked cloth of the colour base at q (in checks; d: checks to a pixel): broad darker bands both ways, darkest
      // where two cross, a thin line between them (deep red on pale cloth, cream on dark); far off, their mean
      vec3 pPlaid( vec2 q, float d, vec3 base ) {
        vec2 c = abs( fract( q ) - 0.5 );
        vec2 band = clamp( ( ${(CHECK.band / 2).toFixed(3)} - c ) / max( d, 1e-4 ) + 0.5, 0.0, 1.0 );
        vec2 thin = clamp( ( c - ${(0.5 - CHECK.line / 2).toFixed(3)} ) / max( d, 1e-4 ) + 0.5, 0.0, 1.0 ) * min( 1.0, ${CHECK.line.toFixed(3)} / max( d, 1e-4 ) );
        float far = smoothstep( 0.35, 0.9, d );
        band = mix( band, vec2( ${CHECK.band.toFixed(3)} ), far );
        thin = mix( thin, vec2( ${CHECK.line.toFixed(3)} ), far );
        float pale = step( 0.22, dot( base, vec3( 0.3, 0.59, 0.11 ) ) );
        vec3 ink = mix( mix( base, vec3( 0.80, 0.77, 0.66 ), 0.85 ), vec3( 0.26, 0.035, 0.04 ), pale );
        vec3 col = mix( base, base * mix( vec3( 0.50, 0.52, 0.60 ), vec3( 0.46, 0.36, 0.30 ), pale ), 0.5 * ( band.x + band.y ) );
        return mix( col, ink, 0.8 * max( thin.x, thin.y ) );
      }
      ${FINE ? `
      varying vec3 vHairT;
      uniform vec4 uFaceSide;              // (how far up each brow is, of the cell: x where u < 0.5, y the other; z, w: how much more or less than uFaceAct.y each corner of the mouth smiles)
      uniform vec2 uBrow;                  // (BROW_AT)
      uniform vec2 uNose;                  // (the tip of the nose, down the face's cell; how strong this person's grain is)
      // the places of a near face (SKIN_ZONE): x how coarse the pores, y how much of the fine grain, z the wings of the
      // nose; and the gloss the place adds
      vec3 pZone = vec3( 0.0, 1.0, 0.0 );
      float pOil = 0.0;
      float pSpot( vec2 d, vec2 s ) { d /= s; return exp( - dot( d, d ) ); }
      float pHash2( vec2 p ) { vec3 q = fract( p.xyx * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
      // noise that comes round again after per cells of x (the round of a head)
      float pRing( vec2 p, float per ) {
        vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
        float x0 = mod( i.x, per ), x1 = mod( i.x + 1.0, per );
        return mix( mix( pHash2( vec2( x0, i.y ) ), pHash2( vec2( x1, i.y ) ), f.x ), mix( pHash2( vec2( x0, i.y + 1.0 ) ), pHash2( vec2( x1, i.y + 1.0 ) ), f.x ), f.y );
      }
      // strands side by side: per of them to the round of the head a hand's width from its axis (a: the place round the
      // head, 0 .. 1; s: along the strand, in cells), half as many each time the round halves towards the crown (lv: the
      // logarithm of that), so that they keep their width; even grey where they are finer than a pixel (px: of the
      // round to a pixel)
      float pStrands( float a, float s, float lv, float per, float px ) {
        float l0 = floor( lv ), fr = lv - l0, p0 = per * exp2( l0 );
        float n = mix( pRing( vec2( a * p0, s + 17.0 * l0 ), p0 ), pRing( vec2( a * p0 * 2.0, s + 17.0 * l0 + 17.0 ), p0 * 2.0 ), fr );
        return mix( n, 0.5, smoothstep( 0.45, 1.0, px * p0 * ( 1.0 + fr ) ) );
      }
      float pHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
      float pNoise( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( mix( pHash( i ), pHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( pHash( i + vec3( 0, 1, 0 ) ), pHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
                    mix( mix( pHash( i + vec3( 0, 0, 1 ) ), pHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( pHash( i + vec3( 0, 1, 1 ) ), pHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
      // Relief in metres on the rest pose. Use the cut's knee and hem heights, so a tall shoe or a
      // shorter leg doesn't leave a stack of folds floating above the cuff. The big ridges are in the mesh.
      float pFoldN = 0.0;                                       // (its noise, for pPoseFolds)
      float pFolds( vec3 p, float trousers ) {
        float ax = abs( p.x );
        float n = pNoise( p * vec3( 12.0, 6.0, 11.0 ) ) - 0.5;
        pFoldN = n;
        if ( trousers > 0.5 ) {
          float h = vLeg.z * ${LEG_TOP}, front = vLeg.x;
          float stack = ( 1.0 - smoothstep( 0.04, 0.23, h ) ) * smoothstep( 0.0, 0.04, h );
          float knee = ( 1.0 - smoothstep( 0.01, 0.14, abs( h - 0.49 ) ) ) * ( 1.0 - 0.8 * front );
          float hip = 1.0 - smoothstep( 0.01, 0.12, abs( h - 0.93 ) );
          float crease = sin( h * 83.0 + p.x * 24.0 + n * 6.0 );
          float pull = sin( ( p.y + ax * 0.34 ) * 91.0 + n * 7.0 );
          return 0.0032 * ( n + crease * ( 0.62 * stack + 0.68 * knee ) + 0.34 * hip * pull );
        }
        // Sleeves lie along X before skinning. Gather at the elbow and cuff, with the longer folds
        // hanging vertically down the trunk and shorter ones running in from the waist.
        float sleeve = smoothstep( 0.17, 0.24, ax );
        float bunch = 1.0 - smoothstep( 0.0, 0.11, min( abs( ax - 0.41 ), abs( ax - 0.58 ) ) );
        float waist = 1.0 - smoothstep( 0.0, 0.19, abs( p.y - 1.00 ) );
        float along = sleeve > 0.5 ? ax + 0.45 * p.z : p.y + 0.23 * p.x;
        float tuck = sin( 83.0 * along + 10.0 * n );
        float drape = pNoise( p * vec3( 22.0, 3.0, 19.0 ) ) - 0.5;
        float side = smoothstep( 0.0, 0.12, ax ) * ( 1.0 - smoothstep( 0.16, 0.20, ax ) );
        return 0.0032 * ( n + drape * waist * ( 1.0 - sleeve ) + tuck * ( 0.34 * waist * side + 0.48 * bunch ) );
      }${POSE_FOLDS.fragmentPars}` : ''}`)
    .replace('#include <roughnessmap_fragment>', `float roughnessFactor = vPart.x;
      float pCloth = 1.0 - step( 0.5, vPart.y ), pSkin = step( 0.5, vPart.y ) * ( 1.0 - step( 1.5, vPart.y ) );
      float pHair = step( 1.5, vPart.y ) * ( 1.0 - step( 2.5, vPart.y ) );
      roughnessFactor = mix( roughnessFactor, ${SKIN_ROUGH.toFixed(2)}, pSkin );
      roughnessFactor = mix( roughnessFactor, 0.14, pGloss${FINE ? ' + pOil' : ''} );
      ${FINE ? `
      float pHairM = length( fwidth( vRest ) );                                          // (m to a pixel)
      float pNear = 1.0 - smoothstep( 0.006, 0.02, pHairM );
      float pDyeA = pNoise( vRest * vec3( 9.0, 5.0, 9.0 ) ), pDye = pDyeA * 0.6 + pNoise( vRest * vec3( 37.0, 23.0, 37.0 ) ) * 0.4;
      diffuseColor.rgb *= mix( 1.0, mix( 0.88 + 0.22 * pDye, 0.82 + 0.34 * pDye, pJean * pWash / 3.0 ), pCloth );
      // (skin is not of one colour either: a little redder and darker in patches, from near)
      diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.03, 1.035, 1.04 ) - vec3( 0.06, 0.10, 0.11 ) * pDye, pSkin * pNear );
      // hair from near: locks and, in them, strands, each a little darker or paler and lying a little higher or lower;
      // and every strand ends where it does, within the cut's raggedness of the hem (the shell ends there)
      float pLock = 0.5, pStrand = 0.5, pFine = 0.5;
      float pHairN = pHair * ( 1.0 - smoothstep( ${HAIR.near[0]}, ${HAIR.near[1]}, pHairM ) );
      if ( pHairN > 0.0 ) {
        vec2 hR = vec2( vRest.x, vRest.z + 0.04 );
        float hr = max( length( hR ), 0.007 );
        float hA = atan( hR.x, hR.y ) * 0.15915494 + 0.5, hLv = clamp( log2( hr * 10.0 ), - 3.0, 0.99 );
        float hPx = length( fwidth( hR ) ) / hr * 0.15915494, hS = hr - vRest.y;
        pLock = pStrands( hA, hS * 5.0, hLv, 48.0, hPx );
        float hThin = pStrands( hA, hS * 13.0, hLv, 1536.0, hPx );
        pFine = 0.6 * pStrands( hA, hS * 9.0, hLv, 384.0, hPx ) + 0.4 * hThin;
        // (round the crown, where they all meet, none of it)
        float hOff = smoothstep( 0.004, 0.022, hr );
        pLock = mix( 0.5, pLock, hOff ); pFine = mix( 0.5, pFine, hOff );
        pStrand = 0.4 * pLock + 0.6 * pFine;
        if ( vLeg.w > 0.5 ) {
          // hair that hangs thins out to its ends: the longest strands reach the hem, few and thin, most end short
          // of it. At a fringe or hairline let fine strands end a little earlier to soften the edge against skin.
          float hEnd = clamp( ( 0.15 * pLock + 0.40 * pFine + 0.45 * hThin - 0.3 ) * 2.5, 0.0, 1.0 );
          float hCut = vLeg.z * ${HAIR.wisp.toFixed(3)} * pow( 1.0 - hEnd, mix( 1.65, 1.0, smoothstep( 0.25, 0.5, vLeg.z ) ) ) * pHairN;
          if ( vLeg.x * ${HAIR.tip.toFixed(3)} < hCut ) discard;
        }
        diffuseColor.rgb *= mix( 1.0, 0.66 + 0.68 * pStrand, pHairN );
        // (clipped hair: stubble, the skin between it)
        if ( vLeg.w > 0.5 && vLeg.y < 0.5 ) diffuseColor.rgb *= mix( 1.0, 0.74 + 0.52 * pNoise( vRest * 700.0 ), 1.0 - smoothstep( 0.0007, 0.0018, pHairM ) );
      }
      roughnessFactor = mix( roughnessFactor, 0.45, pHair );` : ''}`)
    // the drawn face, laid on after the vertex colour (the white of the eye is white on any skin), read most of a
    // mip level sharper than the screen asks for: thin strokes hold a little further away
    .replace('#include <map_fragment>', '')
    .replace('#include <color_fragment>', `#include <color_fragment>
      // the mouth open (FACE_ACT): between the line of the lips and the lower lip's first row the mesh is stretched by
      // the gap; of that strip the upper part is the mouth's inside, and under it the lip is read from where it was
      vec2 pFaceUv = vMapUv;
      float pMouthIn = 0.0, pTeeth = 0.0, pMouthLip = 0.0;
      vec4 drawn;${FINE ? `
      if ( ( uFaceSide.x != 0.0 || uFaceSide.y != 0.0 ) && vPart.y > 0.5 && vPart.y < 1.5 ) {
        // the brows up or down (FACE_SIDE): the skin from over the lids to the forehead is read from a little further
        // down, all of a brow by the same length, less towards the lids, the temples and the cell's top
        // (past the eye's outer corner, where the brow's tail comes down, from further down)
        vec2 bC = fract( vMapUv * ${GRID_F} );
        float bX = abs( bC.x - 0.5 ), bY = bC.y - 0.035 * smoothstep( 0.29, 0.40, bX );
        if ( bY < uBrow.y && ( vMapUv.x < 0.6 || vMapUv.y < 0.8 ) ) {
          float bW = smoothstep( 0.0, 0.060, bC.y ) * ( 1.0 - smoothstep( uBrow.x, uBrow.y, bY ) ) * ( 1.0 - smoothstep( 0.37, 0.50, bX ) );
          pFaceUv.y += bW * mix( uFaceSide.x, uFaceSide.y, smoothstep( 0.42, 0.58, bC.x ) ) / ${GRID_F};
        }
      }` : ''}
      if ( uFaceAct.x > 0.0 ) {
        vec2 fC = fract( vMapUv * ${GRID_F} );
        float fT = ( fC.x - 0.5 ) / uMouth.y;
        float fB = fC.y - pLipLine( fT ), fH = 0.4 * pLipLow( fT ), fGap = pMouthGap( fT );
        float fA = fB * ( fH + fGap ) / fH;                           // how far under the upper lip's edge a place lies now
        float fOn = step( 0.0, fB ) * step( fB, fH ) * step( 1e-5, fGap ) * step( 0.5, vPart.y ) * step( vPart.y, 1.5 )
          * ( 1.0 - step( 0.6, vMapUv.x ) * step( 0.8, vMapUv.y ) );
        pMouthIn = fOn * clamp( ( fGap - fA ) / max( fwidth( fA ), 1e-6 ) + 0.5, 0.0, 1.0 );
        pFaceUv.y += fOn * ( max( fA - fGap, 0.0 ) - fB ) / ${GRID_F};
        pMouthLip = fOn * ( 1.0 - pMouthIn );                       // (the lower lip's upper edge, turned up to the light now)
        // the upper teeth: under the upper lip, never the whole of the gap; more of them in a smile, hardly any while
        // the lips are only just apart; darker up under the lip and towards the corners
        float fTh = min( ${FACE_ACT.teeth[0].toFixed(4)} + ${FACE_ACT.teeth[1].toFixed(4)} * uFaceAct.y, 0.62 * fGap );
        // (as much of them as a pixel can show: a band of teeth lower than a pixel came out as a row of bright dots, and
        // is left dark. fPx: a pixel on the face, of the cell; by the place, not by fA, whose slope jumps at the strip's edge)
        float fPx = min( length( dFdx( vViewPosition ) ), length( dFdy( vViewPosition ) ) ) / uFaceAct.w;
        pTeeth = smoothstep( 0.8, 2.0, fTh / fPx ) * ( 1.0 - smoothstep( min( 0.75 * fTh, fTh - fPx ), fTh, fA ) ) * ( 1.0 - smoothstep( 0.38, 0.72, abs( fT ) ) )
          * min( 1.0, 0.75 * smoothstep( 0.012, 0.034, uFaceAct.x ) + 0.8 * uFaceAct.y ) * ( 0.55 + 0.45 * smoothstep( 0.0, fTh, fA ) );
        drawn = textureGrad( map, pFaceUv, dFdx( vMapUv ) * 0.5946, dFdy( vMapUv ) * 0.5946 );
      } else drawn = texture2D( map, ${FINE ? 'pFaceUv' : 'vMapUv'}, ${FACE_BIAS} );
      float pWash = floor( vGlass / 64.0 + 0.01 ), pBlink = floor( ( vGlass - 64.0 * pWash ) / 4.0 + 0.01 );
      float pGlass = vGlass - 64.0 * pWash - 4.0 * pBlink;
      float pLid = 0.0, pLash = 0.0;
      {
        // a blink: now and then (every 3 to 6 s, by the person's own count) the eyes shut for an eighth of a second
        vec2 c = fract( vMapUv * ${GRID_F} );
        vec2 e = vec2( ( abs( c.x - 0.5 ) - ${EYE_U.toFixed(4)} ) / ${EYE_A.toFixed(4)}, ( c.y - ${(EYE_V - 0.02).toFixed(4)} ) / ${EYE_B.toFixed(4)} );
        float shut = step( fract( ( uBlinkT + pBlink * 1.37 ) / ( 3.0 + 0.19 * pBlink ) ) * ( 3.0 + 0.19 * pBlink ), 0.13 );
        shut *= step( 0.5, vPart.y ) * step( vPart.y, 1.5 ) * ( 1.0 - step( 0.8, vMapUv.x ) * step( 0.8, vMapUv.y ) );      // (skin, not the blank cell)
        pLid = shut * ( 1.0 - smoothstep( 0.8, 1.0, length( e ) ) );
        pLash = ( 1.0 - smoothstep( 0.09, 0.17, abs( e.y - 0.38 + 0.30 * e.x * e.x ) ) ) * ( 1.0 - smoothstep( 0.015, 0.04, length( fwidth( c ) ) ) );     // (the line from near only)
        pLash *= step( abs( e.x ), 0.92 );
        drawn = mix( drawn, vec4( mix( vec3( 1.0 ), vec3( 0.07, 0.05, 0.05 ), pLash ), 1.0 ), pLid );
      }
      vec3 pSkinLight = diffuseColor.rgb;
      diffuseColor.rgb = mix( vec3( ${EYE_WHITE} ), diffuseColor.rgb * drawn.rgb, drawn.a );
      vec2 rimD = vec2( length( dFdx( vMapUv ) ), length( dFdy( vMapUv ) ) );
      // the face from near (only a material with a model's own pictures has uFaceIn): blended in as the atlas' cell
      // grows on the screen; its relief and gloss go to the normal and the roughness further down
      vec3 pFaceN = vec3( 0.0, 0.0, 1.0 );
      float pNearF = 0.0, pGloss = 0.0;
      if ( uFaceIn > 0.0 ) {
        float cellPx = ${(1 / 5).toFixed(2)} / max( max( rimD.x, rimD.y ), 1e-7 );
        pNearF = uFaceIn * smoothstep( ${NEAR.px0.toFixed(1)}, ${NEAR.px1.toFixed(1)}, cellPx ) * step( 0.5, vPart.y ) * step( vPart.y, 1.5 )
          * ( 1.0 - step( 0.6, vMapUv.x ) * step( 0.8, vMapUv.y ) );
        vec2 nUv = fract( pFaceUv * ${GRID_F} ), nDx = dFdx( vMapUv ) * ${GRID_F}, nDy = dFdy( vMapUv ) * ${GRID_F};
        if ( pNearF > 0.0 ) {
          // (the eye is where the gloss is the eye's: faces.py EYE_GLOSS; its colour is its own, the rest is skin's)
          vec3 nearC = textureGrad( uFaceHi, nUv, nDx, nDy ).rgb, nearN = textureGrad( uFaceN, nUv, nDx, nDy ).rgb;
          if ( uFaceAct.z > 0.0 ) {
            // a smile brings the lower lids up (FACE_ACT.lid): the skin under each eye is read from a little further
            // down, from the eye's middle to the cheek; where that place is the eye's opening too, the eye stays
            vec2 qE = vec2( ( abs( nUv.x - 0.5 ) - ${EYE_U.toFixed(4)} ) / ${EYE_A.toFixed(4)}, ( nUv.y - ${EYE_V.toFixed(4)} ) / ${EYE_B.toFixed(4)} );
            float qW = ( 1.0 - smoothstep( 0.80, 1.20, abs( qE.x ) ) ) * smoothstep( - 0.25, 0.10, qE.y ) * ( 1.0 - smoothstep( 0.45, 1.15, qE.y ) );
            vec2 qUv = nUv + vec2( 0.0, uFaceAct.z * ${FACE_ACT.lid.toFixed(4)} * qW );
            vec3 qC = textureGrad( uFaceHi, qUv, nDx, nDy ).rgb, qN = textureGrad( uFaceN, qUv, nDx, nDy ).rgb;
            float qEye = smoothstep( ${EYE_GLOSS[0].toFixed(2)}, ${EYE_GLOSS[1].toFixed(2)}, qN.z );
            nearC = mix( qC, nearC, qEye ); nearN = mix( qN, nearN, qEye );
          }
          float nearEye = smoothstep( ${EYE_GLOSS[0].toFixed(2)}, ${EYE_GLOSS[1].toFixed(2)}, nearN.z ) * ( 1.0 - pLid );
          if ( nearEye > 0.0 ) {
            // the eyes turned (uGaze, of the picture): the ball's picture is read from where it was, all of the way
            // about the iris and less towards the corners, where the white of the eye only stretches
            vec2 gE = vec2( ( abs( nUv.x - 0.5 ) - ${EYE_U.toFixed(4)} ) / ${EYE_A.toFixed(4)}, ( nUv.y - ${EYE_V.toFixed(4)} ) / ${EYE_B.toFixed(4)} );
            vec2 gUv = nUv - uGaze * ( 1.0 - smoothstep( 0.45, 1.0, length( gE ) ) );
            vec3 gC = textureGrad( uFaceHi, gUv, nDx, nDy ).rgb;
            // (only where that place is the eye's opening too: at the lids' edges the picture there is skin)
            float gIn = smoothstep( ${EYE_GLOSS[0].toFixed(2)}, ${EYE_GLOSS[1].toFixed(2)}, textureGrad( uFaceN, gUv, nDx, nDy ).z );
            nearC = mix( nearC, gC, gIn * step( 0.5, nearEye ) );
          }
          nearC = mix( nearC, mix( vec3( 0.90, 0.85, 0.84 ), vec3( 0.07, 0.05, 0.05 ), pLash ), pLid );
          diffuseColor.rgb = mix( diffuseColor.rgb, nearC * mix( pSkinLight, vec3( 1.0 ), nearEye ), pNearF );
          pFaceN.xy = ( nearN.xy * 2.0 - 1.0 ) * ( 1.0 - pLid );
          pFaceN.z = sqrt( max( 0.0, 1.0 - dot( pFaceN.xy, pFaceN.xy ) ) );
          pGloss = nearN.z * ( 1.0 - pLid ) * pNearF;${FINE ? `
          {
            vec2 zC = vec2( abs( nUv.x - 0.5 ), nUv.y ), zN = vec2( zC.x, zC.y - uNose.x );
            vec2 zE = vec2( ( zC.x - ${EYE_U.toFixed(4)} ) / ${(EYE_A * 1.15).toFixed(4)}, ( zC.y - ${EYE_V.toFixed(4)} ) / ${(EYE_B * 1.8).toFixed(4)} );
            float zT = ( nUv.x - 0.5 ) / uMouth.y, zB = nUv.y - pLipLine( zT );
            float zLip = smoothstep( - uLip.y - 0.02, - uLip.y, zB ) * ( 1.0 - smoothstep( uLip.x, uLip.x + 0.02, zB ) ) * ( 1.0 - smoothstep( 0.9, 1.1, abs( zT ) ) );
            float zBare = smoothstep( 0.75, 1.25, length( zE ) ) * ( 1.0 - zLip ) * pNearF;      // (neither lid nor lip)
            float zIn = 1.0 - smoothstep( 0.36, 0.46, max( zC.x, abs( zC.y - 0.5 ) ) );          // (none at the cell's edge)
            float zNose = pSpot( zN + vec2( 0.0, 0.03 ), vec2( 0.075, 0.12 ) );
            pZone.x = min( 1.0, zNose + 0.75 * pSpot( zN - vec2( 0.16, - 0.01 ), vec2( 0.075, 0.10 ) ) ) * zBare * uNose.y;
            pZone.y = mix( 1.0, zBare * ${SKIN_ZONE.fine.toFixed(2)} * ( 0.5 + 0.5 * uNose.y ), pNearF * zIn );
            pZone.z = pSpot( zN - vec2( 0.070, 0.0 ), vec2( 0.042, 0.050 ) ) * pNearF;
            pOil = ${SKIN_ZONE.oil.toFixed(2)} * max( pSpot( zC - vec2( 0.0, 0.10 ), vec2( 0.20, 0.07 ) ), max( pSpot( zN + vec2( 0.0, 0.06 ), vec2( 0.045, 0.16 ) ),
              pSpot( zC - vec2( 0.0, uMouth.x + uLip.x + 0.09 ), vec2( 0.09, 0.045 ) ) ) ) - ${SKIN_ZONE.matt.toFixed(2)} * pSpot( zN - vec2( 0.25, 0.0 ), vec2( 0.09, 0.14 ) );
            pOil *= zBare * zIn;
          }` : ''}
        }
      }
      if ( pMouthIn > 0.0 ) {
        // the mouth's inside: dark, and the upper teeth under the upper lip, in its shade
        diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.045, 0.014, 0.014 ), vec3( 0.38, 0.34, 0.28 ), pTeeth ), pMouthIn );
        pFaceN.xy *= 1.0 - pMouthIn; pFaceN.z = sqrt( max( 0.0, 1.0 - dot( pFaceN.xy, pFaceN.xy ) ) );
        pGloss *= 1.0 - pMouthIn;
      }
      diffuseColor.rgb *= 1.0 - 0.22 * pMouthLip; pGloss *= 1.0 - 0.7 * pMouthLip;
      // the drawn glasses: in as the rims' geometry goes (how many pixels a rim is across, from the atlas' scale here)
      float rimPx = ${RIM_UV} / max( max( rimD.x, rimD.y ), 1e-7 );
      float rim = texture2D( uRims, vMapUv ).r * step( 0.5, pGlass ) * smoothstep( ${(2 * RIM_PX).toFixed(2)}, ${RIM_PX.toFixed(2)}, rimPx );
      diffuseColor.rgb = mix( diffuseColor.rgb, pGlass > 1.5 ? ${glsl(RIMS[1])} : ${glsl(RIMS[0])}, rim );
      // (a geometry without the attribute reads 0 0 0 1; a head of hair has other things in it: HAIR)
      float pLegs = step( 0.5, vLeg.w ) * step( 0.01, vLeg.x + vLeg.y )${FINE ? ' * ( 1.0 - step( 1.5, vPart.y ) * step( vPart.y, 2.5 ) )' : ''};
      if ( vLeg.w > 0.2 && vLeg.w < 0.4 ) {
        // a checked shirt, in checks: round the trunk (evenly round an oval about its middle) and up it; over the
        // shoulders, where the cloth lies flat, across and back (a yoke); round a sleeve (about the arm's axis) and
        // along it
        float ax = abs( vRest.x ), k = ${(1 / CHECK.pitch).toFixed(3)};
        float dq = length( fwidth( vRest ) ) * k;          // (checks to a pixel)
        vec2 t = vec2( vRest.x, vRest.z - ( vLeg.z - 0.5 ) );
        vec3 base = diffuseColor.rgb;
        if ( ax > vLeg.x ) diffuseColor.rgb = pPlaid( vec2( atan( vRest.y - ( 1.0 + vLeg.y ), t.y ) * ${(CHECK.sleeve / (2 * Math.PI)).toFixed(4)}, ax * k ), dq, base );
        else diffuseColor.rgb = mix( pPlaid( vec2( 0.5 * ( atan( t.x, t.y ) + atan( t.x * ${CHECK.deep}, t.y ) ) * ${(CHECK.round / (2 * Math.PI)).toFixed(4)}, vRest.y * k ), dq, base ),
          pPlaid( vRest.xz * k, dq, base ), smoothstep( 0.55, 0.8, abs( normalize( vRestN ).y ) ) );
      }
      float pJean = pLegs * step( 0.5, pWash );
      if ( pLegs > 0.5 ) {
        // trousers, by a leg's own coordinates: a (x 1 the front, -1 the back; y 1 the outside, -1 the inside) and
        // the height h (0 the hem, 0.5 the knee, 1 the hip joint, 1.2 the waistband)
        vec2 a = normalize( vLeg.xy * 2.0 - 1.0 + 1e-4 );
        float h = vLeg.z * ${LEG_TOP};
        vec2 da = fwidth( a );
        float dh = fwidth( h );
        float below = 1.0 - smoothstep( 0.80, 0.86, h );                 // (under the crotch)
        // denim worn pale where it rubs (the front of the thigh, the knee, the seat), dark where it does not (the
        // inside of the leg, behind the knee, the hem): more of it the paler the wash
        float thigh = smoothstep( 0.0, 0.8, a.x ) * smoothstep( 0.36, 0.62, h ) * ( 1.0 - smoothstep( 0.84, 1.02, h ) ) * 0.8;
        float knee = smoothstep( 0.1, 0.9, a.x ) * exp( - pow( ( h - 0.50 ) / 0.10, 2.0 ) );
        float shin = smoothstep( 0.3, 0.95, a.x ) * smoothstep( 0.05, 0.2, h ) * ( 1.0 - smoothstep( 0.3, 0.46, h ) );
        float seat = smoothstep( 0.1, 0.8, - a.x ) * exp( - pow( ( h - 0.97 ) / 0.085, 2.0 ) ) * ( 1.0 - smoothstep( 0.45, 0.9, abs( a.y ) ) );
        float worn = max( max( thigh, knee ), max( seat * 0.8, shin * 0.3 ) );
        float dark = max( smoothstep( 0.3, 0.95, - a.y ) * below * 0.7, smoothstep( 0.3, 0.9, - a.x ) * exp( - pow( ( h - 0.50 ) / 0.07, 2.0 ) ) * 0.55 );
        dark = max( dark, ( 1.0 - smoothstep( 0.03, 0.09, h ) ) * 0.35 );
        float fade = pWash < 0.5 ? 0.0 : pWash < 1.5 ? 0.07 : pWash < 2.5 ? 0.25 : 0.55;
        // (what worn denim pales to: blue to a milky blue, black to charcoal)
        vec3 pPale = mix( vec3( 0.36, 0.37, 0.40 ), vec3( 0.60, 0.68, 0.78 ), smoothstep( 0.01, 0.04, vColor.b - vColor.r ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, pPale, fade * worn );
        diffuseColor.rgb *= 1.0 - dark * ( pWash < 0.5 ? 0.0 : 0.30 );
        // the seams down the outside and the inside, the hem, the waistband, the pockets: a dark line, on denim with
        // the paler ridge the wash leaves beside it
        float side = max( pLine( a.x, 0.035, da.x ) * step( 0.0, a.y ), pLine( a.x, 0.035, da.x ) * step( a.y, 0.0 ) * below );
        float ridge = max( pLine( a.x, 0.10, da.x ) * step( 0.0, a.y ) * 0.6, ( 1.0 - smoothstep( 0.0, 0.022, h ) ) );
        float hem = pLine( h - 0.030, 0.0035, dh ) + pLine( h - 1.105, 0.004, dh );
        vec2 pk = vec2( ( a.y - 0.06 ) / 0.50, h );                      // a back pocket: a patch with a pointed foot
        float foot = 0.865 - 0.03 * ( 1.0 - min( 1.0, abs( pk.x ) ) );
        float inPk = step( a.x, -0.2 ) * step( abs( pk.x ), 1.0 ) * step( foot, h ) * step( h, 1.015 );
        float pocket = step( a.x, -0.2 ) * max( max( pLine( abs( pk.x ) - 1.0, 0.045, da.y / 0.50 ) * step( foot, h ) * step( h, 1.015 ),
          pLine( h - 1.015, 0.004, dh ) * step( abs( pk.x ), 1.0 ) ), pLine( h - foot, 0.004, dh ) * step( abs( pk.x ), 1.0 ) );
        float scoop = pLine( h - ( 1.105 - 0.17 * smoothstep( 0.30, 0.98, a.y ) ), 0.004, dh ) * step( 0.0, a.x ) * step( 0.30, a.y );
        float line = max( max( side, min( 1.0, hem ) ), max( pocket, scoop ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, pPale, fade * 0.6 * max( ridge, inPk * 0.25 ) * ( 1.0 - line ) );
        diffuseColor.rgb *= 1.0 - line * ( pWash < 0.5 ? 0.16 : 0.34 );
      }`)
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      ${FINE ? `
      {
        // hair's gloss: every strand a thin rod, bright where it lies across the half way between the light and the
        // eye, so a band of light round the head and not a spot: a narrow one of the light's colour and, a little
        // off it, a broad one of the hair's own (the light that has been through the strand); from the sun, and a
        // softer pair from the sky overhead. Each strand's band lies a little higher or lower: the band is of threads
        float hK = pHair * ( 1.0 - smoothstep( ${HAIR.gloss[0]}, ${HAIR.gloss[1]}, pHairM ) ), hDull = hK;
        vec3 hT = vHairT - normal * dot( vHairT, normal );
        float hTl = dot( hT, hT );
        vec3 hGloss = vec3( 0.0 ), hGlow = vec3( 0.0 );
        // (not the skin under it, nor the crown's whorl, nor the strands' very ends)
        hK *= vLeg.w * vLeg.y * smoothstep( 0.05, 0.5, vLeg.x );
        if ( hK > 0.0 ) {
          hT *= inversesqrt( max( hTl, 1e-8 ) );
          hK *= mix( 0.3, 1.7, smoothstep( 0.3, 0.7, pFine ) );          // (thread by thread)
          vec3 hV = normalize( vViewPosition );
          float hSh = ( pStrand - 0.5 ) * 0.5 + ( pLock - 0.5 ) * 0.2;
          vec3 hT1 = normalize( hT + normal * ( 0.05 + hSh ) ), hT2 = normalize( hT + normal * ( - 0.20 + 1.5 * hSh ) );
          vec3 hSun = reflectedLight.directDiffuse * PI / max( material.diffuseColor, vec3( 1e-4 ) );
          vec3 hSky = reflectedLight.indirectDiffuse * PI / max( material.diffuseColor, vec3( 1e-4 ) );
          float hMax = max( vColor.r, max( vColor.g, vColor.b ) );
          vec3 hTint = mix( vColor.rgb / max( hMax, 1e-3 ), vec3( 1.0, 0.80, 0.62 ), 0.35 ) * mix( 0.5, 1.0, smoothstep( 0.0, 0.25, hMax ) );
          // (round the crown the strands run every way: there the band closes to a soft spot, as on a smooth head)
          float hTop = 1.0 - smoothstep( 0.012, 0.05, length( vec2( vRest.x, vRest.z + 0.04 ) ) );
          vec3 hSpec = vec3( 0.0 );
          #if NUM_DIR_LIGHTS > 0
            vec3 hH = normalize( directionalLights[ 0 ].direction + hV );
            float hD1 = dot( hT1, hH ), hD2 = dot( hT2, hH ), hDn = dot( normal, hH );
            hD1 = mix( 1.0 - hD1 * hD1, hDn * hDn, hTop ); hD2 = mix( 1.0 - hD2 * hD2, hDn * hDn, hTop );
            hSpec = hSun * ( ${HAIR.sun[0]} * pow( max( 0.0, hD1 ), 80.0 ) + ${HAIR.sun[1]} * hTint * pow( max( 0.0, hD2 ), 22.0 ) );
          #endif
          vec3 hU = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz + hV );
          float hU1 = dot( hT1, hU ), hU2 = dot( hT2, hU ), hUn = dot( normal, hU );
          hU1 = mix( 1.0 - hU1 * hU1, hUn * hUn, hTop ); hU2 = mix( 1.0 - hU2 * hU2, hUn * hUn, hTop );
          vec3 hRing = hSky * ( ${HAIR.sky[0]} * pow( max( 0.0, hU1 ), 44.0 ) + ${HAIR.sky[1]} * hTint * pow( max( 0.0, hU2 ), 14.0 ) );
          hRing *= smoothstep( - 0.2, 0.5, dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
          // (and the edge of a head of hair, where the light comes through it)
          float hEdge = pow( 1.0 - saturate( dot( normal, hV ) ), 3.0 );
          hGloss = hSpec * hK; hGlow = ( hRing + ( hSun + hSky ) * hTint * ( 0.03 * hEdge ) ) * hK;
        }
        // (in place of the shine of a smooth surface: a round spot of the sun, a blurred picture of the sky)
        reflectedLight.directSpecular = reflectedLight.directSpecular * ( 1.0 - hDull ) + hGloss;
        reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * ( 1.0 - hDull ) + hGlow;
      }` : ''}
      #if NUM_DIR_LIGHTS > 0
      if ( pSkin > 0.0 ) {
        // skin in the sun (SKIN_SUN): where the sun's light ends on it, a warm band (the light that went in comes out a
        // little further on); and the sun behind thin skin, an ear, shines through it. directLight is still the
        // sun's, with its shadows in its colour
        float sN = dot( normal, directLight.direction );
        vec3 sSun = directLight.color * material.diffuseColor * RECIPROCAL_PI * pSkin;
        float sBand = smoothstep( - 0.40, 0.22, sN ) * ( 1.0 - smoothstep( 0.05, 0.60, sN ) );
        reflectedLight.directDiffuse += sSun * vec3( 1.0, 0.30, 0.17 ) * ( ${SKIN_SUN.scatter.toFixed(2)} * sBand );
        float sThin = vLeg.z * step( vLeg.x + vLeg.y, 0.005 );${FINE ? `
        sThin = max( sThin, ${SKIN_ZONE.wing.toFixed(2)} * pZone.z );` : ''}
        if ( sThin > 0.0 ) {
          float sFace = dot( - directLight.direction, normalize( vViewPosition ) );          // (looking into the sun: 1)
          // (the thinnest of it only, the rim: sThin squared; and little of it unless one looks towards the sun)
          reflectedLight.directDiffuse += sSun * vec3( 1.0, 0.24, 0.13 ) * ( ${SKIN_SUN.through.toFixed(2)} * sThin * sThin * smoothstep( 0.25, - 0.35, sN ) * ( 0.15 + 0.85 * smoothstep( - 0.2, 0.8, sFace ) ) );
        }
      }
      #endif
      {
        // the shut-in places: skin shades warm (the light that gets there has been through skin), the rest grey
        // (hair: a head of it is strands with light between them, its shut-in side is dark but no black hole)
        vec3 pShade = mix( vec3( 1.0 ), mix( vec3( ${HAIR.deep.toFixed(2)} * pHair ), vec3( 0.62, 0.40, 0.33 ), pSkin ), vPart.z * mix( 1.0, 0.75, pSkin ) );
${FINE ? `        if ( pSkin > 0.0 ) {
          vec3 kS = reflectedLight.indirectDiffuse / max( material.diffuseColor, vec3( 0.02 ) );      // (SKIN_SKY)
          kS = mix( kS, dot( kS, vec3( 0.2126, 0.7152, 0.0722 ) ) * vec3( ${SKIN_SKY.warm.map((v) => v.toFixed(3)).join(', ')} ), ${SKIN_SKY.k.toFixed(2)} * pSkin );
          reflectedLight.indirectDiffuse = kS * max( material.diffuseColor, vec3( 0.02 ) );
        }
` : ''}        reflectedLight.indirectDiffuse *= pShade;
        reflectedLight.indirectSpecular *= 1.0 - vPart.z;
        reflectedLight.directDiffuse *= mix( vec3( 1.0 ), pShade, 0.4 );
        reflectedLight.directSpecular *= 1.0 - 0.6 * vPart.z;
        // the fuzz of cloth, the down of skin: a soft light where the surface turns away
        float pEdge = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
        vec3 pLit = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( material.diffuseColor, vec3( 0.05 ) );
        reflectedLight.indirectDiffuse += pLit * pEdge * ( pCloth * 0.085 * mix( vec3( 1.0 ), material.diffuseColor, 0.6 ) + pSkin * 0.035 * vec3( 1.0, 0.78, 0.68 ) );
        if ( pSkin > 0.0 ) {
          // fair skin in full sun (SKIN_KNEE): past its knee the light rises more slowly, so the brightest of a face keeps
          // its colour and its modelling instead of going to the white of the picture's top end
          vec3 kD = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
          float kL = max( kD.r, max( kD.g, kD.b ) ), kO = max( 0.0, kL - ${SKIN_KNEE.at.toFixed(2)} );
          float kK = mix( 1.0, ( kL - kO + kO / ( 1.0 + kO / ${SKIN_KNEE.soft.toFixed(2)} ) ) / max( kL, 1e-4 ), pSkin );
          reflectedLight.directDiffuse *= kK; reflectedLight.indirectDiffuse *= kK;
        }
      }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if ( uFaceIn > 0.0 ) {
        // the near face's relief, in the frame of the atlas' coordinates on the surface (no tangents on the model)
        vec3 nQ0 = dFdx( - vViewPosition ), nQ1 = dFdy( - vViewPosition );
        vec2 nS0 = dFdx( vMapUv ), nS1 = dFdy( vMapUv );
        vec3 nP1 = cross( nQ1, normal ), nP0 = cross( normal, nQ0 );
        vec3 nT = nP1 * nS0.x + nP0 * nS1.x, nB = nP1 * nS0.y + nP0 * nS1.y;
        float nDet = max( dot( nT, nT ), dot( nB, nB ) );
        float nSc = nDet == 0.0 ? 0.0 : inversesqrt( nDet );
        normal = normalize( mix( normal, normalize( nT * nSc * pFaceN.x + nB * nSc * pFaceN.y + normal * pFaceN.z ), pNearF ) );
      }`);
  // (SKIN_ALPHA: skin marks itself in the frame for post.js, which lays its ambient occlusion on it another way; on a
  // canvas, which holds no more than 1, it is 1 as ever)
  if (FINE) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      gl_FragColor.a += pSkin;`);
  if (FINE) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        float pH = ( pLock - 0.5 ) * 0.0022 * pHairN;
        if ( pCloth * pNear > 0.0 ) pH += pFolds( vRest, pLegs ) * pNear;
        // (the skin's grain, from very near: its shine is broken up, not a film's)
        float pPore = pSkin * ( 1.0 - smoothstep( 0.0003, 0.0010, pHairM ) );
        if ( pPore > 0.0 ) pH += ( pNoise( vRest * 2600.0 ) + 0.6 * pNoise( vRest * 900.0 ) - 0.8 ) * ${SKIN_SUN.pore.toFixed(6)} * pPore * pZone.y;
        // (and pits, coarse ones, on the nose and beside it: SKIN_ZONE)
        float pPitK = pZone.x * ( 1.0 - smoothstep( 0.0005, 0.0013, pHairM ) );
        if ( pPitK > 0.0 ) {
          float pPit = pPitK * smoothstep( 0.48, 0.92, pNoise( mat3( 0.80, 0.36, - 0.48, 0.0, 0.80, 0.60, 0.60, - 0.48, 0.64 ) * vRest * 1300.0 ) );
          pH -= ${SKIN_ZONE.deep.toFixed(6)} * pPit;
          diffuseColor.rgb *= 1.0 - vec3( 0.08, 0.11, 0.12 ) * pPit;
        }
        vec3 pDx = dFdx( - vViewPosition ), pDy = dFdy( - vViewPosition );
        vec3 pR1 = cross( pDy, normal ), pR2 = cross( normal, pDx );
        float pDet = dot( pDx, pR1 );
        // the folds of the pose. In the pit of a bend the model's own surface is squeezed together and turned against
        // its normals: none on such a triangle; and nowhere steeper than cloth stands, about 40 degrees
        // (the derivatives outside the branch, or dots run along its edge: within a pixel's quad it may go both ways)
        float pPose = 0.0, pSound = 0.0;
        if ( pCloth > 0.0 && vHairT.x + vHairT.y + vHairT.z > 0.0 ) {
          pPose = pPoseFolds( vRest, pLegs, pHairM, pDyeA );
          pSound = smoothstep( 0.25, 0.75, abs( pDet ) / max( length( cross( pDx, pDy ) ), 1e-20 ) )
            * ( 1.0 - smoothstep( 1.3, 2.4, pHairM / max( length( abs( pDx ) + abs( pDy ) ), 1e-9 ) ) );
          // (little light gets down into a crease; on pale cloth, whose lit side is near the brightest the picture can
          // show, that shade was lost: there it is deeper and reaches further up the crease's sides)
          float pPale = smoothstep( 0.20, 0.55, dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) );
          diffuseColor.rgb *= 1.0 - mix( 0.45 * pCreased, 0.80 * pow( pCreased, 0.7 ), pPale ) * pSound;
        }
        vec3 pFoldG = ( dFdx( pPose ) * pR1 + dFdy( pPose ) * pR2 ) * pSound;
        pFoldG *= min( 1.0, 0.9 * abs( pDet ) / max( length( pFoldG ), 1e-20 ) );
        normal = normalize( abs( pDet ) * normal - sign( pDet ) * ( dFdx( pH ) * pR1 + dFdy( pH ) * pR2 + pFoldG ) );
      }`);
};
pcss(PERSON_MAT);

// (onBeforeRender of a person's mesh) by how large the head is on the screen:
//  - who wears glasses: the rims' geometry only while it is RIM_PX pixels or more across (the glasses' triangles are
//    the index's last (dressed), the draw stops short of them otherwise)
//  - the face from near: the model's own material while a face is NEAR.ask pixels or more across and turned to the
//    view (from the next frame on: this one's is already picked), PERSON_MAT otherwise
const _vp = new THREE.Vector4(), _head = new THREE.Vector3(), _eye = new THREE.Vector3();
const _hm = new THREE.Matrix4(), _hc = new THREE.Vector3();
// where a person's eyes are turned (GAZE), as the near face's picture counts it (a share of its width; across, down):
// towards the view, as seen from the head as it is held just now; kept on the mesh and eased, so two people of one
// model each look their own way. Now and then they look ahead for a moment
function gazeOf(mesh, camera, now, out) {
  const u = mesh.userData, sk = mesh.skeleton;
  if (u.headAt === undefined) {
    u.headAt = sk ? sk.bones.findIndex((b) => b.name === 'Head') : -1;
    u.gaze = new THREE.Vector2(); u.gazeAt = now; u.gazeSeed = Math.random() * 7;
    // (the eyes, in the model as it stands at rest: over and before the head's joint)
    if (u.headAt >= 0) u.eyes = new THREE.Vector3().setFromMatrixPosition(_hm.copy(sk.boneInverses[u.headAt]).invert()).add(new THREE.Vector3(0, GAZE.eye[0], GAZE.eye[1]));
  }
  if (u.headAt < 0) return out.set(0, 0);
  // the view's place in the model at rest, as the head has moved since (the face looks along +z there)
  _hm.multiplyMatrices(sk.bones[u.headAt].matrixWorld, sk.boneInverses[u.headAt]).invert();
  _hc.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(_hm).sub(u.eyes);
  const yaw = Math.atan2(_hc.x, _hc.z), pitch = Math.atan2(_hc.y, Math.hypot(_hc.x, _hc.z));
  const t = THREE.MathUtils.clamp((Math.abs(yaw) - GAZE.out[0]) / (GAZE.out[1] - GAZE.out[0]), 0, 1);
  const k = ((now * 0.001 + u.gazeSeed) % 6.5 < 0.6 ? 0 : 1) * (1 - t * t * (3 - 2 * t));
  const gx = GAZE.reach[0] * Math.tanh(yaw / GAZE.turn) * k / FACE_M, gy = -GAZE.reach[1] * Math.tanh(pitch / GAZE.turn) * k / FACE_M;
  const a = 1 - Math.exp(-Math.min(0.1, (now - u.gazeAt) / 1000) * GAZE.quick);
  u.gazeAt = now;
  u.gaze.x += (gx - u.gaze.x) * a; u.gaze.y += (gy - u.gaze.y) * a;
  return out.copy(u.gaze);
}
// ---------------------------------------------------------------- a face that moves
// Who speaks when: talk.js Bubbles tells of every line that goes up over somebody's head (speaks), and its clock is the
// one the lines are timed by (faceClock.t, s). A person's holder (Cast.make) -> their lines to come (a dialogue's are
// all told at once) and the one being said.
const SPEECH = new WeakMap(), HOLDER = new WeakMap();
export const faceClock = { t: 0 };
export function speaks(holder, text, from, to) {
  const list = (SPEECH.get(holder) || []).filter((q) => q.to + 1 > faceClock.t);
  list.push({ text, from, to, syl: null, glad: 0 });
  SPEECH.set(holder, list);
}
// somebody listens to a line meanwhile: a near face answers it now and then with a small smile or a move of the brows
const HEARD = new WeakMap();
export function listens(holder, text, from, to) {
  const list = (HEARD.get(holder) || []).filter((q) => q.to + 1 > faceClock.t);
  list.push({ from, to, glad: gladOf(text), ask: /\?/.test(text) });
  HEARD.set(holder, list);
}
const gladOf = (text) => (/죄송|…|큰일|죽겠|안 된다/.test(text) ? 0.2 : /[!~]/.test(text) ? 0.7 : 0.45);
// a person's own share 0 .. 1 of something, by their number (no draw: nobody else's look changes); k: of what
const shareOf = (num, k) => { const v = Math.sin((num + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
// the two halves of a person's face (FACE_SIDE), by the model and the crowd's number: brow and corner are half the
// difference, signed (+: the side of u > 0.5 is higher), of the cell and of a full smile; lead: the corner that leads
function sidesOf(id, blink) {
  const num = +id.slice(1) + 17 * blink, like = LIKE.includes(id) ? FACE_SIDE.like : 1;
  const half = ([a, b], k) => (shareOf(num, k) < 0.5 ? -0.5 : 0.5) * like * (a + (b - a) * shareOf(num, k + 1));
  return { num, brow: half(FACE_SIDE.brow, 0) / FACE_M, corner: half(FACE_SIDE.corner, 2) / (FACE_ACT.corner[1] * FACE_M), lead: shareOf(num, 4) < 0.5 ? -1 : 1 };
}
// how far the mouth opens for a syllable's vowel (ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅘ ㅙ ㅚ ㅛ ㅜ ㅝ ㅞ ㅟ ㅠ ㅡ ㅢ ㅣ), of the widest; and the
// consonants the lips shut for (ㅁ ㅂ ㅃ ㅍ)
const VOWEL = [1, 0.85, 1, 0.85, 0.8, 0.7, 0.8, 0.7, 0.55, 0.9, 0.8, 0.6, 0.55, 0.4, 0.7, 0.65, 0.4, 0.4, 0.3, 0.35, 0.35];
const SHUT = [6, 7, 8, 17];
// a line as the mouth says it: [[from, to (s after the line goes up), how far open, lips shut first]] syllable by
// syllable, a short rest at a space and a longer one at a comma or a full stop; done a little before the line goes
// (a long line is spoken faster). And how glad the line is (the smile that goes with it, 0 .. 1)
function sayIt(sp) {
  const out = [], brow = [], F = FACE_SIDE;           // (brow: [from, to, how far up])
  let t = 0, first = true, wide = 0;
  if (/^[^,.!?~]{0,6}(안녕|반가|오랜만|어서)/.test(sp.text)) { brow.push([0, 2.6, F.hello]); first = false; }
  for (const ch of sp.text) {
    const c = ch.codePointAt(0);
    if (c >= 0xAC00 && c <= 0xD7A3) {
      const k = c - 0xAC00;
      out.push([t, t + 1, VOWEL[Math.floor((k % 588) / 28)], SHUT.includes(Math.floor(k / 588))]);
      if (first) brow.push([t, t + 1.8, F.start]);
      else if (out.at(-1)[2] === 1 && t - wide > 5) brow.push([t, t + 1, F.stress]);
      if (first || out.at(-1)[2] === 1 && t - wide > 5) wide = t;
      first = false;
      t += 1;
    } else if (/[A-Za-z0-9]/.test(ch)) { out.push([t, t + 0.6, 0.6, false]); t += 0.6; }
    else if (/[,.!?…~]/.test(ch)) {
      if (ch === '?') brow.push([Math.max(0, t - 2), t + 1.2, F.ask]);
      if (ch !== ',') first = true;
      t += 1.1;
    }
    else if (ch === ' ') t += 0.3;
  }
  const unit = Math.min(FACE_ACT.syll, (sp.to - sp.from - 0.3) / Math.max(t, 1));
  for (const q of out) { q[0] = 0.12 + q[0] * unit; q[1] = 0.12 + q[1] * unit; }
  for (const q of brow) { q[0] = 0.04 + q[0] * unit; q[1] = 0.04 + q[1] * unit; }
  sp.syl = out;
  sp.brow = brow;
  sp.glad = gladOf(sp.text);
}
// a person's face just now (FACE_ACT), into out (the uniform uFaceAct: the lips parted, the smile, the lower lids up);
// kept on the mesh and eased
// side (uFaceSide, desktop): the halves of the face apart, the brows up
function actOf(mesh, now, out, side, fade) {
  const u = mesh.userData, fr = FRAMES[u.person];
  if (!fr) return;
  if (u.act === undefined) u.act = { open: 0, smile: 0, late: 0, brow: 0, at: now, seed: Math.random() };
  const a = u.act, dt = Math.min(0.1, (now - a.at) / 1000);
  a.at = now;
  let open = 0, smile = 0, brow = 0;
  const own = u.sides ||= sidesOf(u.person, u.blink || 0);
  const t = faceClock.t, sp = SPEECH.get(HOLDER.get(mesh))?.find((q) => t >= q.from && t < q.to + 0.9);
  if (sp) {
    if (!sp.syl) sayIt(sp);
    const x = t - sp.from;
    for (const q of sp.syl) {
      if (x < q[0]) break;
      if (x >= q[1]) continue;
      const w = (x - q[0]) / (q[1] - q[0]);
      // (between two syllables the lips stay a little apart, unless the next one begins with them shut)
      open = q[2] * (0.3 + 0.7 * Math.sin(Math.PI * w) ** 0.7) * (q[3] ? Math.min(1, w / 0.3) : 1);
    }
    for (const q of sp.brow) if (x >= q[0] && x < q[1]) brow = Math.max(brow, q[2]);
    smile = sp.glad * fr.warm;
  } else {
    // (now and then a little smile of their own: each in their own time)
    const B = FACE_ACT.beat, per = B[0] + B[1] * a.seed;
    if ((now * 0.001 + a.seed * 97) % per < B[2]) smile = B[3] * fr.warm;
    // (and to what they hear: at a place of the line of their own, not to every line)
    const h = HEARD.get(HOLDER.get(mesh))?.find((q) => t >= q.from && t < q.to + 0.8);
    if (h) {
      const L = FACE_SIDE.heard, of = (k) => shareOf(own.num + h.from * 0.37, k), len = h.to - h.from, x = t - h.from;
      if (of(5) < L[2] && x > len * (0.3 + 0.4 * of(6))) smile = Math.max(smile, L[3] * (0.4 + h.glad) * fr.warm);
      const at = h.ask ? len - 0.2 : len * (0.25 + 0.5 * of(8));
      if (of(7) < L[0] && x > at && x < at + 0.5) brow = L[1];
    }
  }
  if (TEST.act) { open = TEST.act.open ?? open; smile = TEST.act.smile ?? smile; brow = TEST.act.brow ?? brow; }
  a.open += (open - a.open) * (1 - Math.exp(-dt * FACE_ACT.quick));
  a.smile += (smile - a.smile) * (1 - Math.exp(-dt * FACE_ACT.smile[smile > a.smile ? 0 : 1]));
  a.late += (smile - a.late) * (1 - Math.exp(-dt * FACE_ACT.smile[smile > a.late ? 0 : 1] * FACE_SIDE.late));
  a.brow += (brow - a.brow) * (1 - Math.exp(-dt * FACE_SIDE[brow > a.brow ? 'up' : 'down']));
  if (TEST.act) { a.open = open; a.smile = a.late = smile; a.brow = brow; }
  // (in a smile the lips part a little, and the mouth opens wider as it speaks)
  out.x = FACE_ACT.open * Math.min(1, a.open * (1 + 0.25 * a.smile) + 0.10 * a.smile * a.smile);
  out.y = Math.min(1, a.smile);
  out.z = Math.min(1, a.smile * fr.eyes);
  if (TEST.act && TEST.act.squint !== undefined) out.z = TEST.act.squint;
  if (!FINE) return;
  // (one corner of the mouth first and further, the other after it; one brow a little more than the other)
  const S = FACE_SIDE, up = a.brow * Math.min(S.raise / FACE_M, S.give * (fr.brow.value.y - fr.brow.value.x)), more = S.one * Math.sign(own.brow);
  const first = S.lead * a.smile, last = Math.min(a.late, a.smile + 0.2) * (1 - S.lead) - a.smile, left = own.lead < 0;
  side.set(up * (1 - more) - own.brow * fade, up * (1 + more) + own.brow * fade,
    (left ? first : last) - own.corner * fade, (left ? last : first) + own.corner * fade);
}
// (for looking at a face held still: FACE_TEST.act = { open, smile, squint, brow } of 0 .. 1, or null)
const TEST = { act: null };

function faceLod(renderer, scene, camera, geometry) {
  if (!camera.isPerspectiveCamera) return;           // (the shadow pass: as the view left it)
  renderer.getCurrentViewport(_vp);
  const e = this.matrixWorld.elements;
  _head.setFromMatrixPosition(this.matrixWorld).y += 1.5;
  _eye.setFromMatrixPosition(camera.matrixWorld).sub(_head);
  const d = Math.max(0.1, _eye.length()), k = camera.projectionMatrix.elements[5] * _vp.w / (2 * d);
  if (geometry.userData.rims) geometry.drawRange.count = RIM_W * k >= RIM_PX ? Infinity : geometry.userData.rims;
  let want = PERSON_MAT;
  const u = this.userData;
  if (FACE_M * k >= NEAR.ask && e[8] * _eye.x + e[9] * _eye.y + e[10] * _eye.z > -0.3 * d) {
    const now = performance.now(), f = nearFace(u.person, now);
    if (f) {
      const n = nearMat(this, f);
      f.fade.value = Math.min(1, (now - f.since) / NEAR.fade);
      if (n.mat.userData.base !== PERSON_MAT.version) { n.mat.userData.base = PERSON_MAT.version; n.mat.needsUpdate = true; }
      want = n.mat;
      u.nearAt = now;
      gazeOf(this, camera, now, n.gaze.value);
      actOf(this, now, n.act.value, n.side.value, f.fade.value);
    }
  } else if (this.material !== PERSON_MAT && performance.now() - u.nearAt < NEAR.hold) return;
  if (this.material !== want) this.material = want;
}

// The bounds the frustum (and shadow frustum) test uses: the rest pose sphere, grown to hold swinging arms,
// strides, gestures and the seated pose.
const POSE_SLACK = 1.35;

// where the tip of a model's nose is, down its face's cell, and how strong its skin's grain is (SKIN_ZONE)
const ELDERS = ['p07', 'p08'];         // the professor, the clerk (blender/characters.py `age`)
function noseOf(root, id, rig) {
  let z = -Infinity, v = NO_NOSE.value.x;
  root.traverse((o) => {
    if (!o.isSkinnedMesh || kindOfPart(o.material.name) !== KIND.skin || !o.geometry.attributes.uv) return;
    const p = o.geometry.attributes.position, uv = o.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      if (uv.getX(i) >= 0.8 && uv.getY(i) >= 0.8) continue;       // (the blank cell: not of the face)
      if (p.getZ(i) > z) { z = p.getZ(i); v = uv.getY(i) * 5 % 1; }
    }
  });
  return new THREE.Vector2(v, SKIN_ZONE.calm[ELDERS.includes(id) ? 'old' : rig === 'rig-women' ? 'women' : 'men']);
}
function mergeParts(root, sweptFringe) {
  const parts = [];
  root.traverse((o) => { if (o.isSkinnedMesh) parts.push(o); });
  if (!parts.length) return;
  const first = parts[0];
  // (the shoulder joint at rest, for a checked shirt)
  root.updateMatrixWorld(true);
  const joint = root.getObjectByName('UpperArmL')?.getWorldPosition(new THREE.Vector3());
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const check = joint && [byte(Math.abs(joint.x) + 0.02), byte(joint.y - 1), byte(joint.z + 0.5), CHECK_W];
  const ranges = [];                 // the vertices of each flat-coloured part, by its material's name (crowdLook)
  let at = 0;
  const geos = parts.map((m) => {
    const src = m.geometry, n = src.attributes.position.count;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', src.attributes.position);
    g.setAttribute('normal', src.attributes.normal);
    // (only the skin has texture coordinates, as normalized shorts: the other parts lie on the atlas' blank cell)
    const uv = new Float32Array(n * 2).fill(BLANK_UV), su = src.attributes.uv;
    if (su) for (let i = 0; i < n; i++) { uv[i * 2] = su.getX(i); uv[i * 2 + 1] = su.getY(i); }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    // the parts may store joints / weights in different array types: unify them so they merge
    const si = src.attributes.skinIndex, sw = src.attributes.skinWeight;
    const idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) { idx[i * 4 + k] = si.getComponent(i, k); wt[i * 4 + k] = sw.getComponent(i, k); }
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
    // the trousers' own coordinates (the model's _LEG, four bytes; only the parts with trousers have it)
    // (a head of hair has its strands' ends in the same attribute: HAIR; phones draw none of that)
    const kind = kindOfPart(m.material.name);
    const leg = new Uint8Array(n * 4), sl = kind === KIND.hair && !FINE ? null : src.attributes._leg;
    if (sl) for (let i = 0; i < n * 4; i++) leg[i] = sl.array[i];
    // (a checked shirt: where its sleeves begin, and the arms' axis: its height over 1 m, its depth + 0.5 m)
    else if (m.material.name === 'Check' && check) for (let i = 0; i < n; i++) leg.set(check, i * 4);
    // Hair shell marker (w): 0 skin, 255 straight, 128 side-swept. The vertex shader restores the shell mask.
    if (sl && kind === KIND.hair && sweptFringe) {
      for (let i = 3; i < leg.length; i += 4) if (leg[i]) leg[i] = 128;
    }
    g.setAttribute('leg', new THREE.Uint8BufferAttribute(leg, 4, true));
    ranges.push({ name: m.material.name, start: at, count: n, hex: '#' + m.material.color.getHexString(), legs: !!sl && kind === KIND.cloth });
    at += n;
    const c = m.material.color, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    // roughness, kind, occlusion (the model's _OCC, a byte; an older file has none)
    const part = new Float32Array(n * 3), so = src.attributes._occ;
    for (let i = 0; i < n; i++) { part[i * 3] = /Hair/.test(m.material.name) ? 0.55 : 0.85; part[i * 3 + 1] = kind; part[i * 3 + 2] = so ? so.getX(i) / 255 : 0; }
    g.setAttribute('part', new THREE.Float32BufferAttribute(part, 3));
    g.setIndex(src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i));
    return g;
  });
  const merged = mergeGeometries(geos, false);
  if (!merged) { console.warn('could not merge person parts', root.name); return null; }
  const mesh = new THREE.SkinnedMesh(merged, PERSON_MAT);
  mesh.name = first.name;
  mesh.position.copy(first.position); mesh.quaternion.copy(first.quaternion); mesh.scale.copy(first.scale);
  first.parent.add(mesh);
  mesh.bind(first.skeleton, first.bindMatrix);
  merged.computeBoundingSphere();
  mesh.boundingSphere = merged.boundingSphere.clone();
  mesh.boundingSphere.radius *= POSE_SLACK;
  for (const p of parts) { p.parent.remove(p); p.geometry.dispose(); }
  return ranges;
}

// ---------------------------------------------------------------- one crowd, many looks
// The crowd is drawn from 14 models, so the same burgundy shirt came by every half minute. Each person of the crowd
// takes the model's cut in colours of their own (the 1997 wardrobe of blender/characters.py: stone-washed and dark
// denim, khaki and grey slacks, white, navy, forest green, burgundy, mustard tops), a skin tone, now and then dark
// brown hair, and a height and build of their own: heights spread about the model's (men 1.713 m, women 1.602 m barefoot) by
// 3.2 %, about 5.5 cm (6 % at most), builds by a couple of per cent. Every model has a pair of thin-rimmed glasses
// (blender/characters.py): about three in ten of the crowd wear theirs, whatever they wear else (four of the eleven
// students in the anthology's photographs of 1997-2002 do: reference/고증 4.9), most professors, in metal rims or,
// one in five, dark ones. Skin: the four tones evenly, and about one in fourteen each fair or tanned. The heroes, the
// drivers and the birthday pair keep the models as they are.
// (blender/people/table.py JEANS: mid, dark 진청, light 연청, black 블랙진)
const JEANS = ['#44628f', '#1e2b4a', '#8fabcc', '#26272b'];
// how washed out a pair of trousers of this colour is: 0 not denim, 1 dark (rinsed), 2 mid, 3 pale (stone-washed);
// black denim is washed as the mid blue is, to charcoal (the shader tells by the colour what it fades to)
const WASH = { [JEANS[0]]: 2, [JEANS[1]]: 1, [JEANS[2]]: 3, [JEANS[3]]: 2 };
function washOf(hex) {
  const c = new THREE.Color(hex), d = new THREE.Color();
  for (const k in WASH) { d.set(k); if (Math.abs(c.r - d.r) + Math.abs(c.g - d.g) + Math.abs(c.b - d.b) < 0.02) return WASH[k]; }
  return 0;
}
const SKIN = ['#f0c9a4', '#e6b991', '#d9a77d', '#c99168'];
const SKIN_FAIR = '#f7ddc8', SKIN_TAN = '#b9825a';      // now and then somebody fair, or tanned (가무잡잡)
// material name -> the colours to draw from (the first is the model's own)
const LOOKS = {
  'p01': { LightBrown: ['#f1efe8', '#f1efe8', '#d8dde3', '#e9dfa8', '#a9c3de', '#2f3a55', '#9a9a96'], LightBlue: [...JEANS, '#a8946a'] },
  'p02': { Check: ['#d6c49c', '#d6c49c', '#9db4d0', '#8f2a30', '#2f5a45', '#27345a', '#e4e0d4'], LightBlue: [...JEANS, '#a8946a', '#3a3f47'] },
  'p03': { Purple: ['#23345e', '#8d8f92', '#2f5a45', '#6e2430', '#c9c3b2', '#1f1f24'], LightBlue: ['#a8946a', ...JEANS, '#3a3f47'] },
  'p04': { LightBlue: JEANS },                       // (the cheer jacket stays Yonsei blue)
  'p05': { LightBrown: ['#1f2f55', '#2f5a45', '#6e2430', '#1f2f55', '#2a2a2e', '#e4e0d4'], LightBlue: [JEANS[1], ...JEANS, '#3a3f47', '#a8946a'] },
  'p06': { Suit: ['#27304a', '#5e4634', '#4a4d52', '#8a7a5c', '#3d4a3a'], LightBlue: ['#b9a67e', ...JEANS, '#2c3550'] },
  'p07': { Suit: ['#55595f', '#2c3448', '#4a4038', '#3a3f47', '#6b6a5c'], Tie: ['#2f4a7a', '#6e2430', '#3d5a45', '#4a4a50'] },
  'p08': {},
  'p09': { White: ['#f4f1e8', '#f4f1e8', '#f3d9de', '#cfe0ee', '#e9dfa8', '#2f3a55', '#b9c9a8'], Orange: [...JEANS, '#cdb994', '#2a2a2e'] },
  'p10': { White: ['#e7a7b6', '#f0e6d2', '#a9c3de', '#c7b3dc', '#b5d6c3', '#e8c66a', '#c95a5a'], Orange: ['#19191c', '#19191c', '#2b2f3a', '#4a4d52', '#5c4233', JEANS[3], JEANS[1]] },
  'p11': { LimeGreen: ['#a3202c', '#f1ede1', '#f3d9de', '#cfe0ee', '#ecdf9e', '#2a2a2e', '#b9c9a8'] },
  'p12': { LimeGreen: ['#ece4cc', '#ece4cc', '#8d8f92', '#27345a', '#6e2430', '#2f5a45', '#f3d9de', '#a9c6e6'] },
  'p13': { Black: ['#ecdf9e', '#f3d9de', '#6f7f5a', '#8d8f92', '#2f3a55', '#e6dcc6', '#c98a8a'], Orange: [JEANS[1], ...JEANS, '#2b2f3a', '#cdb994'] },
  'p14': { Black: ['#2f3644', '#3a3f47', '#4a4038', '#5b6470'] },
};
// the parts painted on an outfit (blender/people/tops.py `paint`): the stripes and the collar of a tee, a skirt, a
// sweatshirt's ribbing; and the tee under an open shirt. Drawn from a stream of their own, after everything else
const LOOKS_MORE = {
  'p02': { LightGreen: ['#f1efe8', '#f1efe8', '#f1efe8', '#1f1f24', '#8d8f92'] },         // (the tee under the shirt)
  'p05': { Stripe: ['#1f8580', '#e9e4d6', '#d8b23a', '#7f9cc0', '#b3262e'], Stripe2: ['#d8742c', '#e9e4d6', '#8d8f92', '#c95a5a'],
    Collar: ['#ece8dc', '#ece8dc', '#1f2f55'] },
  // (the skirt is cut as denim: half of them are; the hairband shows on one in three, else it is the hair's black)
  'p11': { Skirt: [JEANS[0], JEANS[0], JEANS[2], JEANS[1], '#1f1f24', '#8a7a5c', '#6e2430', '#4a4d52'],
    Band: ['#e3c443', '#141110', '#141110', '#b3262e', '#141110', '#f1ede1'] },
  'p12': { Orange: [JEANS[3], ...JEANS, '#f0eee8', '#e3cf7a', '#2a2a2e'] },
};
// the bars and the heel tab of a pair of trainers (blender/people/table.py trainers()), from a stream of their own
const TRAINERS = { 'p01': 1, 'p04': 1, 'p09': 1, 'p13': 1 };
const BARS = ['#27345a', '#b3262e', '#2f5a45', '#1f1f24', '#8d8f92', '#1d3fa0'];
// the sides and the back clipped so short that the skin shows (blender/characters.py `fade`, FADE): how much of it in
// the upper and the lower band
const FADED = { 'p03': [0.40, 0.62] };
// stubble over skin: the hair's colour with t of the skin's, half way to grey (blender/people/kit.py hex_fade)
function fadeHex(hair, skin, t) {
  const h = parseInt(hair.slice(1), 16), s = parseInt(skin.slice(1), 16);
  const ch = [16, 8, 0].map((k) => ((h >> k) & 255) * (1 - t) + ((s >> k) & 255) * t);
  const grey = 0.3 * ch[0] + 0.59 * ch[1] + 0.11 * ch[2];
  return '#' + ch.map((v) => Math.round((v + grey) / 2).toString(16).padStart(2, '0')).join('');
}
// about one striped tee in three is plain: its stripes and collar in the tee's own colour
// (and a sweatshirt's ribbing is always the sweatshirt's colour: the model's own is a shade darker)
const PLAIN = { 'p05': ['LightBrown', ['Stripe', 'Stripe2', 'Collar'], 0.35], 'p12': ['LimeGreen', ['Rib'], 1] };
// what is printed on a chest (blender/faces.py PRINTS, blender/people/tops.py print_map): the material it lies on, how many of
// the crowd in that model wear it, and the cloth it shows on (ink on light cloth; the jumper is always Yonsei blue).
// The heroes wear theirs.
const PRINTED = { 'p01': ['LightBrown', 0.2, true], 'p04': ['Purple', 0.6, false], 'p09': ['White', 0.4, true] };
const light = (hex) => { const c = new THREE.Color(hex); return c.r + c.g + c.b > 1.2; };       // (linear light)

// the look of the n-th person of the crowd: { colors: {material: hex}, scale: [width, height], glasses }. Its own
// random stream (as bags.js crowdBag), so the crowd's paths and faces stay where they were. The drawn lines of the
// face need no colours here: they darken the skin they lie on (the brows stay the model's: dark, or a professor's grey).
export function crowdLook(id, n) {
  const r = mulberry(n * 2654435761 + 977);
  const colors = {};
  const set = LOOKS[id] || {};
  for (const k in set) colors[k] = set[k][Math.floor(r() * set[k].length)];
  const s = r();
  colors.Skin = s < 0.07 ? SKIN_FAIR : s >= 0.93 ? SKIN_TAN : SKIN[Math.floor((s - 0.07) / 0.86 * SKIN.length)];
  const h = r();
  if (id !== 'p07' && id !== 'p05' && id !== 'p12') {       // (grey hair, and the dyed brown of 1997, stay)
    colors.Hair = h < 0.74 ? '#141110' : h < 0.93 ? '#2b1f18' : '#4a3020';
  }
  const tall = 1 + 0.032 * ((r() + r() + r() - 1.5) / 0.5);            // about normal, sd 3.2 %
  const build = 1 + 0.02 * (r() + r() - 1);
  const near1 = (v) => Math.min(1.065, Math.max(0.94, v));
  const glasses = r() < (id === 'p07' ? 0.7 : 0.3);
  const blink = (n * 7 + 3) % BLINKS;                 // (no draw: the streams stay as they were)
  colors.Glasses = RIMS[r() < 0.8 ? 0 : 1];
  const r2 = mulberry(n * 40503 + 331), more = LOOKS_MORE[id] || {};
  for (const k in more) colors[k] = more[k][Math.floor(r2() * more[k].length)];
  const plain = PLAIN[id];
  if (plain && r2() < plain[2]) for (const k of plain[1]) colors[k] = colors[plain[0]];
  if (TRAINERS[id]) colors['Bar-feet'] = BARS[Math.floor(mulberry(n * 9973 + 59)() * BARS.length)];
  if (FADED[id]) {                                    // (clipped hair: this person's hair over this person's skin)
    colors.HairFade = fadeHex(colors.Hair, colors.Skin, FADED[id][0]);
    colors.HairFade2 = fadeHex(colors.Hair, colors.Skin, FADED[id][1]);
  }
  const pr = PRINTED[id];
  const print = !!pr && mulberry(n * 7919 + 101)() < pr[1] && (!pr[2] || light(colors[pr[0]]));
  return { colors, scale: [near1(tall * build), near1(tall)], glasses, blink, print };
}

// a hero's own size, [width, height] of the model's (the drivers and the crowd in the same model keep theirs):
// broader by half as much as taller
export function heroScale(id) {
  const h = HERO[id]?.height;
  if (!h) return null;
  const tall = h / statureOf(id);
  return [1 + (tall - 1) / 2, tall];
}

// the triangles of `geo` with the glasses' last: { index, bare: how many of its entries come before the glasses' },
// kept with the index it was made from. Everybody draws the one index, those without glasses short of the end.
const glassesOrder = new WeakMap();
function glassesLast(geo, ranges) {
  const part = ranges?.find((p) => p.name === 'Glasses');
  if (!part || !geo.index) return null;
  let o = glassesOrder.get(geo.index);
  if (!o) {
    const a = geo.index.array, rest = [], glass = [];
    for (let i = 0; i < a.length; i += 3) (a[i] >= part.start && a[i] < part.start + part.count ? glass : rest).push(a[i], a[i + 1], a[i + 2]);
    o = { index: new THREE.BufferAttribute(new a.constructor([...rest, ...glass]), 1), bare: rest.length };
    glassesOrder.set(geo.index, o);
  }
  return o;
}
// the attribute `glass` of a geometry of n vertices, all v: one shared buffer for each
const glassBuffers = new Map();
function glassAttribute(n, v) {
  const k = n * 256 + v;
  if (!glassBuffers.has(k)) glassBuffers.set(k, new THREE.Uint8BufferAttribute(new Uint8Array(n).fill(v), 1));
  return glassBuffers.get(k);
}

// `geo` (a person's merged geometry, or that with a bag: the person's vertices come first) as one person wears it:
// the parts named in `colors` in those colours, with the glasses or without. A geometry sharing every buffer but
// the colours; people who wear the model as it is share one.
// the texture coordinates `uv` without what is printed on the clothes: the atlas' print cell (blender/faces.py PRINT:
// the cell before the blank one) pointed at the blank cell. One buffer for each model
const unprinted = new WeakMap();
function plainUv(uv) {
  let u = unprinted.get(uv);
  if (!u) {
    u = uv.clone();
    for (let i = 0; i < u.count; i++) if (u.getX(i) >= 0.6 && u.getX(i) < 0.8 && u.getY(i) >= 0.8) u.setXY(i, BLANK_UV, BLANK_UV);
    unprinted.set(uv, u);
  }
  return u;
}
const worn = new WeakMap();        // geometry -> [without glasses, with]
function dressed(geo, ranges, colors, glasses, blink = 0, print = true) {
  if (!ranges || !geo.attributes.color) return geo;
  if (!colors) {
    const made = worn.get(geo) || worn.set(geo, []).get(geo);
    return made[+glasses] || (made[+glasses] = dressed(geo, ranges, {}, glasses));        // (blink 0)
  }
  const g = new THREE.BufferGeometry();
  for (const k in geo.attributes) if (k !== 'color') g.setAttribute(k, geo.attributes[k]);
  if (!print) g.setAttribute('uv', plainUv(geo.attributes.uv));
  const order = glassesLast(geo, ranges);
  g.setIndex(order ? order.index : geo.index);
  if (order && !glasses) g.setDrawRange(0, order.bare);
  if (order && glasses) g.userData.rims = order.bare;           // (faceLod)
  const legs = ranges.find((p) => p.legs);
  g.setAttribute('glass', glassAttribute(geo.attributes.position.count,
    (!order || !glasses ? 0 : colors.Glasses === RIMS[1] ? 2 : 1) + 4 * blink + 64 * (legs ? washOf(colors[legs.name] || legs.hex) : 0)));
  if (!Object.keys(colors).length) {
    g.setAttribute('color', geo.attributes.color);
    g.boundingSphere = geo.boundingSphere;
    g.boundingBox = geo.boundingBox;
    return g;
  }
  const col = geo.attributes.color.clone(), c = new THREE.Color();
  for (const p of ranges) {
    // (`<material>/top`: that material but for the trousers of it -- a suit's jacket and trousers are one material,
    // and the attribute `leg` says which vertices are trousers: its fourth byte, 255)
    const top = !colors[p.name] && colors[p.name + '/top'];
    if (!colors[p.name] && !top) continue;
    c.set(colors[p.name] || top);
    const leg = top && p.legs ? geo.attributes.leg.array : null;
    for (let i = p.start; i < p.start + p.count; i++) if (!leg || leg[i * 4 + 3] !== 255) col.setXYZ(i, c.r, c.g, c.b);
  }
  g.setAttribute('color', col);
  g.boundingSphere = geo.boundingSphere;
  g.boundingBox = geo.boundingBox;
  return g;
}

// ---------------------------------------------------------------- a skirt: one tube round both legs
// A skirt (blender/people/skirts.py skirt_tube) is one tube round both legs. It hangs on bones of its own, which no
// clip moves; every frame, before the skeleton's matrices are read, they are set from the two thighs:
//  - Skirt.BL / BR, the back: where its thigh's bone lies, set as the thigh and turned on about the line through the
//    hip joints, back to where the thigh further back is
//  - Skirt.FL / FR, the front: down the front of the cloth from the waistband (its hinge) to the hem (the bone
//    <name>.tip gives its length). Turned about the hinge and drawn in along its length so its end is where the
//    thigh further forward carries the hem: the front is drawn straight from the waistband to the knee (about the
//    hip joint, 13 cm lower, it stood out from the hips as a shelf when a knee came up in a run)
//  - Skirt.SL / SR and OL / OR, the cloth round the outer side of a thigh, its front share (as an F bone) and its
//    back share (as a B bone). While the thighs are less than SKIRT_OWN[0] radians apart (a walk) they go with the
//    front and the back: one tube. From SKIRT_OWN[1] on (a run) they are their thigh's alone (S turned back: as the
//    thigh itself): shared between a front and a back that far apart, the cloth cut across the thigh's round and
//    the thigh came through it. As their thigh alone in a walk, the whole turn between the front and the side fell
//    into one column of the cloth, which showed as a flap
//  - Skirt.PL / PR and QL / QR, the rows round the back of the seat (down to 11 cm under the hip joints): moved as
//    the row below them is by the B and O bones, but by a turn forward only as far as SKIRT_SEAT (P, Q). Sitting,
//    the thighs turn 88 degrees forward and the back goes under them; these rows stay round the seat (turned all
//    the way with the thighs, the skirt came to a point behind, seen from the side)
// What a thigh turns besides forward (to a side, about itself) all of them take from it, about the hip joint.
// SKIRT_EASE: radians more, forward and back, where the two thighs are level, so neither bone turns at a corner as
// the legs pass. Whatever moves the thighs (a clip, a pose of the ball game, sitting down) moves the skirt.
const SKIRT_EASE = 0.03;
const SKIRT_SEAT = [0.5, 0.9];       // (the back of the seat, its sides: alike, the side folded on itself at the hip)
const SKIRT_OWN = [0.8, 1.2];        // (a walk parts the thighs 0.8 at most, a brisk one 0.96, a run 1.6)
const _sd = new THREE.Vector3(), _sq = new THREE.Quaternion(), _sr = new THREE.Quaternion();
function skirtTube(root, meshes) {
  const bone = (n) => root.getObjectByName(n);
  if (!bone('SkirtFL')) return;
  const legs = ['L', 'R'].map((S) => ({ up: bone('UpperLeg' + S), knee: bone('LowerLeg' + S).position.clone(), F: bone('SkirtF' + S), B: bone('SkirtB' + S),
    tip: bone('SkirtF' + S + 'tip'), S: bone('SkirtS' + S), tipS: bone('SkirtS' + S + 'tip'), O: bone('SkirtO' + S),
    P: bone('SkirtP' + S), Q: bone('SkirtQ' + S) }));
  // in the frame of the bone the thighs hang from: the line through the joints (toward the left), down the thighs
  // as they stand, and forward
  const axis = legs[0].up.position.clone().sub(legs[1].up.position).normalize();
  const down = new THREE.Vector3();
  for (const l of legs) down.add(_sd.copy(l.knee).applyQuaternion(l.up.quaternion).normalize());
  down.addScaledVector(axis, -down.dot(axis)).normalize();
  const fore = new THREE.Vector3().crossVectors(down, axis);
  const turn = (l) => { _sd.copy(l.knee).applyQuaternion(l.up.quaternion); return Math.atan2(_sd.dot(fore), _sd.dot(down)); };
  for (const l of legs) {
    l.rest = turn(l);
    if (!l.tip) continue;
    // the front: from its hinge at the waistband (the bone's place) to the hem (its tip), as it stands; the hem's
    // place from the hip joint, which is how the thigh carries it
    l.q0 = l.F.quaternion.clone();
    l.w = l.F.position.clone();
    l.un = l.up.quaternion.clone().invert();
    const hem = l.tip.position.clone().applyQuaternion(l.q0).add(l.F.position);
    const side = (v) => [v.dot(fore), v.dot(down)];
    const [jf, jd] = side(_sd.copy(hem).sub(l.up.position)), [wf, wd] = side(_sd.copy(hem).sub(l.F.position));
    l.arm = Math.hypot(jf, jd); l.at = Math.atan2(jf, jd);
    l.reach = Math.hypot(wf, wd); l.hang = Math.atan2(wf, wd);
    [l.hf, l.hd] = side(_sd.copy(l.up.position).sub(l.F.position));       // (the joint from the hinge)
  }
  // a bone of the seat's rows (it lies under the hip joint at the row below them): each point of its is moved as
  // the point straight under it in that row is by the turn `q` about the hip joint, so with the rows' shares (none
  // at the hips' row, all at the row below) the rows lie on the straight span between the two. `q`: a B or O
  // bone's turn from where it lies, less what it turns forward past `most`
  for (const l of legs) for (const k of ['P', 'Q']) if (l[k]) { l[k].matrixAutoUpdate = false; l[k].updateMatrix(); l[k + '0'] = l[k].matrix.clone(); }
  const _sm = new THREE.Matrix4(), _st = new THREE.Matrix4(), _sv = new THREE.Vector3(), _sw = new THREE.Vector3();
  const seat = (l, b, m0, like, past) => {
    _sq.setFromAxisAngle(axis, Math.max(0, past)).multiply(like.quaternion).multiply(l.un);
    const e = _sm.makeRotationFromQuaternion(_sq).elements, t = _st.elements;
    // T(p) = p + (R - 1) [ (1 - d d') (p - c) + (c - j) ],  d: down, c: the bone's place, j: the hip joint
    for (let i = 0; i < 3; i++) {
      _sv.set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0);
      _sw.copy(_sv).addScaledVector(down, -_sv.dot(down));
      const x = _sw.x, y = _sw.y, z = _sw.z;
      t[i * 4] = _sv.x + (e[0] - 1) * x + e[4] * y + e[8] * z;
      t[i * 4 + 1] = _sv.y + e[1] * x + (e[5] - 1) * y + e[9] * z;
      t[i * 4 + 2] = _sv.z + e[2] * x + e[6] * y + (e[10] - 1) * z;
      t[i * 4 + 3] = 0;
    }
    _sv.setFromMatrixPosition(m0);
    _sw.copy(_sv).sub(l.up.position);
    _sw.sub(_sv.addScaledVector(down, -_sv.dot(down)));
    const x = _sw.x, y = _sw.y, z = _sw.z;
    t[12] = (e[0] - 1) * x + e[4] * y + e[8] * z;
    t[13] = e[1] * x + (e[5] - 1) * y + e[9] * z;
    t[14] = e[2] * x + e[6] * y + (e[10] - 1) * z;
    t[15] = 1;
    b.matrix.multiplyMatrices(_st, m0);
    b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
  };
  const set = (b, up, more) => {
    b.quaternion.copy(up.quaternion).premultiply(_sq.setFromAxisAngle(axis, -more));
    b.updateMatrix();
    b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
  };
  // a front bone: turned about its hinge and drawn in along its length so its tip is where a thigh turned `to`
  // would carry the hem; the thigh's turn to the side and about itself it keeps (`at`: the thigh's turn forward)
  const front = (l, b, tip, to, at) => {
    // what the thigh's turn is besides forward (to a side, about itself): about the hip joint, as the thigh's
    _sr.copy(l.up.quaternion).multiply(l.un).multiply(_sq.setFromAxisAngle(axis, at));
    let more = to;
    b.scale.y = 1;
    if (to >= 0) {
      const f = l.hf + l.arm * Math.sin(l.at + to), d = l.hd + l.arm * Math.cos(l.at + to);
      more = Math.atan2(f, d) - l.hang;
      b.scale.y = Math.hypot(f, d) / l.reach;
      b.position.copy(l.w);
    } else {
      // turned back: as the thigh itself, about the hip joint (drawn straight from the waistband the cloth would
      // cut through the thigh)
      b.position.copy(l.w).sub(l.up.position).applyQuaternion(_sq.setFromAxisAngle(axis, -to)).add(l.up.position);
    }
    b.position.sub(l.up.position).applyQuaternion(_sr).add(l.up.position);
    b.quaternion.copy(l.q0).premultiply(_sq.setFromAxisAngle(axis, -more)).premultiply(_sr);
    b.updateMatrix();
    b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
    tip.matrixWorld.multiplyMatrices(b.matrixWorld, tip.matrix);
  };
  for (const m of meshes) {
    const sk = m.skeleton, update = sk.update;
    sk.update = function () {
      const a = turn(legs[0]) - legs[0].rest, b = turn(legs[1]) - legs[1].rest;
      const mid = (a + b) / 2, half = Math.hypot((a - b) / 2, SKIRT_EASE);
      // (how far the cloth round a thigh's outer side goes with the front and the back instead of its thigh)
      const tube = 1 - THREE.MathUtils.smoothstep(2 * half, SKIRT_OWN[0], SKIRT_OWN[1]);
      legs.forEach((l, i) => {
        const at = i ? b : a;
        if (l.tip) front(l, l.F, l.tip, mid + half, at);
        else set(l.F, l.up, mid + half - at);
        if (l.S) front(l, l.S, l.tipS, at + (l.O ? tube : 0) * (mid + half - at), at);
        if (l.O) set(l.O, l.up, tube * (mid - half - at));
        set(l.B, l.up, mid - half - at);
        // (the seat's rows: as the back, but no further forward than SKIRT_SEAT)
        if (l.P) seat(l, l.P, l.P0, l.B, mid - half - SKIRT_SEAT[0]);
        if (l.Q) seat(l, l.Q, l.Q0, l.O, at + tube * (mid - half - at) - SKIRT_SEAT[1]);
      });
      update.call(this);
    };
  }
}

// The shoulders' caps (blender/people/body.py shoulder_caps): a person's bones CapL / CapR lie where the upper arms
// do, on the same collar, and hold the shoulder's round between the trunk and the sleeve. No clip moves them: every
// frame, before the skeleton's matrices are read, each is turned half as far from where it lies as its upper arm is
// (so a point of the shoulder is never shared between two bones a right angle apart, which drew it in toward the
// joint with the arms down and overhead and let it stand out as a knob between). Whatever moves the arm (a clip, the
// arms of the ball games, the collar's lift of armpose.js) moves the cap.
// The cap also swells across its length as the arm leaves where it hangs (the node's `hang`: the hanging arm's line
// in the collar's frame, where the shoulder's shape was made): points shared between bones still draw in a little
// (the cosine of a quarter of the arm's turn), and a raised arm's root looked thin where it met the trunk.
//  gain  the swell per (1 - cos) of the angle between the arm and where it hangs;  max  the most
//  lift  how far (m) the cap moves across its length, away from where the arm hangs (up, for an arm raised to the
//        side or the front): the top of the shoulder beside the joint stays with the trunk while the sleeve's top
//        turns in under it, which left a notch between hood and arm and the arm's root thinner than the arm.
//        It grows as the square of the turn and is all there by `full` (1 - cos of the turn: 1.3 is 107 degrees
//        from hanging, an arm 30 degrees above level), so a level arm has a third of it and a walking arm none
export const CAP = { gain: 0.2, max: 1.3, lift: 0.032, full: 1.3 };
const _cv = new THREE.Vector3(), _cc = new THREE.Vector3(), _half = new THREE.Quaternion();
function capTurn(cap, arm) {
  // Keep the local quaternion at rest. The normalized sum on the short arc is exactly slerp at 1/2.
  const q0 = cap.quaternion, q = arm.quaternion, s = q0.dot(q) < 0 ? -1 : 1;
  _half.set(q0.x + s * q.x, q0.y + s * q.y, q0.z + s * q.z, q0.w + s * q.w).normalize();
  cap.position.copy(arm.position);
  const h = cap.userData.hang;
  if (h) {
    _cv.set(0, 1, 0).applyQuaternion(arm.quaternion);
    const far = 1 - (_cv.x * h[0] + _cv.y * h[1] + _cv.z * h[2]);        // (0 hanging, 2 turned right round)
    const k = Math.min(CAP.max, 1 + CAP.gain * far);
    cap.scale.set(k, 1, k);
    _cc.set(0, 1, 0).applyQuaternion(_half);
    const along = _cc.x * h[0] + _cc.y * h[1] + _cc.z * h[2];
    _cv.set(along * _cc.x - h[0], along * _cc.y - h[1], along * _cc.z - h[2]);
    const len = _cv.length();
    if (len > 1e-4) cap.position.addScaledVector(_cv, CAP.lift * Math.min(1, (far / CAP.full) ** 2) / len);
  }
  cap.matrix.compose(cap.position, _half, cap.scale);
  cap.matrixWorld.multiplyMatrices(cap.parent.matrixWorld, cap.matrix);
}
// The elbows and knees (bend_joints) use the same half turn about their own pivots. Only shoulders
// have a hanging direction and need the extra lift. All three follow the final pose, including IK.
function capsOf(root) {
  const pairs = [];
  for (const side of ['L', 'R']) {
    for (const [name, limb] of [['Cap', 'UpperArm'], ['Elbow', 'LowerArm'], ['Knee', 'LowerLeg']]) {
      const cap = root.getObjectByName(name + side), bone = root.getObjectByName(limb + side);
      if (cap && bone) pairs.push([cap, bone]);
    }
  }
  return pairs;
}
export function setCaps(root) { for (const [cap, bone] of capsOf(root)) capTurn(cap, bone); }
function jointCaps(root, meshes) {
  const caps = capsOf(root);
  if (!caps.length) return;
  // Leaf bones. Both matrices are written by capTurn just before the skin is drawn.
  for (const [cap] of caps) cap.matrixAutoUpdate = cap.matrixWorldAutoUpdate = false;
  for (const sk of new Set(meshes.map((m) => m.skeleton))) {
    // Four RGBA pixels per bone. At 68 bones Three's square grows from 16x16 to 20x20. Use the
    // original array directly with four matrices per row (one if the last row would need padding).
    const cols = sk.bones.length % 4 ? 1 : 4;
    sk.boneTexture = new THREE.DataTexture(sk.boneMatrices, 4 * cols, sk.bones.length / cols, THREE.RGBAFormat, THREE.FloatType);
    const update = sk.update;
    sk.update = function () { for (const [cap, bone] of caps) capTurn(cap, bone); update.call(this); };
  }
}

// ---------------------------------------------------------------- from some way off: fewer triangles
// A person is about ten thousand triangles; past FAR_AT metres from the view they are drawn from the same corners with
// about a third of them (meshoptimizer's simplify, run on each model once as it loads): a second index over the very
// same vertices, so the colours, the face and print atlas, the trousers' seams and the skinning carry over unchanged.
// The glasses are left out of it (from there on they are the drawn ones only, faceLod), a bag's few triangles kept.
// Each person's mesh goes under a THREE.LOD with its far twin, bound to the same skeleton: three picks one per frame.
const FAR_AT = MOBILE ? 20 : 30, FAR_GIVE = 0.08;
const FAR_SHARE = 0.253, FAR_ERR = 0.01;        // (share of the triangles aimed at: about 3,000, as before the face's finer
//                                                 sheets came, blender/people/face.py head_face; error held to 1 % of the model's size)
// the model's own triangles but the glasses', simplified: { index (Uint32Array), count: the model's index length }
function farIndexOf(geo, ranges) {
  const pos = geo.attributes.position, n = pos.count, P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { P[i * 3] = pos.getX(i); P[i * 3 + 1] = pos.getY(i); P[i * 3 + 2] = pos.getZ(i); }
  const glass = ranges?.find((p) => p.name === 'Glasses'), src = geo.index.array, keep = [];
  for (let i = 0; i < src.length; i += 3) {
    if (glass && src[i] >= glass.start && src[i] < glass.start + glass.count) continue;
    keep.push(src[i], src[i + 1], src[i + 2]);
  }
  const idx = Uint32Array.from(keep);
  const [index] = MeshoptSimplifier.simplify(idx, P, 3, Math.floor(idx.length * FAR_SHARE / 3) * 3, FAR_ERR);
  return { index, count: src.length };
}
// the far index of a model's geometry or of that with a bag (the bag's triangles follow the person's: bags.js)
const farIndices = new WeakMap();
function farIndex(full, far) {
  let f = farIndices.get(full.index);
  if (!f) {
    const tail = full.index.array.subarray(far.count), n = full.attributes.position.count;
    const a = new (n > 65535 ? Uint32Array : Uint16Array)(far.index.length + tail.length);
    a.set(far.index); a.set(tail, far.index.length);
    farIndices.set(full.index, f = new THREE.BufferAttribute(a, 1));
  }
  return f;
}
// a dressed geometry's far twin: every attribute shared, the far index (people who share a look share it too)
const farTwins = new WeakMap();
function farTwin(g, full, far) {
  let f = farTwins.get(g);
  if (!f) {
    f = new THREE.BufferGeometry();
    for (const k in g.attributes) f.setAttribute(k, g.attributes[k]);
    f.setIndex(farIndex(full, far));
    f.boundingSphere = g.boundingSphere;
    f.boundingBox = g.boundingBox;
    farTwins.set(g, f);
  }
  return f;
}
// the person's mesh m (geometry g, made from `full`) under a LOD with its far twin
function withFar(m, full, far) {
  const lod = new THREE.LOD();
  lod.name = m.name + '_lod';
  lod.position.copy(m.position); lod.quaternion.copy(m.quaternion); lod.scale.copy(m.scale);
  m.parent.add(lod);
  m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1);
  lod.addLevel(m, 0);
  const f = new THREE.SkinnedMesh(farTwin(m.geometry, full, far), m.material);
  f.name = m.name + '_far';
  f.bind(m.skeleton, m.bindMatrix);
  f.boundingSphere = m.boundingSphere;
  lod.addLevel(f, FAR_AT, FAR_GIVE);
}

const PEOPLE_DIR = 'assets/models/people/', RIGS = ['rig-umc', 'rig-women'];
// the files Cast.load(ids) reads (for world.js prefetch)
export const castFiles = (ids) => [...RIGS, ...ids].map((n) => PEOPLE_DIR + n + '.glb');

// (the pack's wave made anew, wave.js; its reach: the collars lifted with the arm, armpose.js girdleClip)
const REMADE = { 'emote-yes': waveClip, 'interact-right': girdleClip };

export class Cast {
  // lateBags: make() leaves a bag's fitting for wearBag (streetlife.js: the crowd far from the gate, after the loading screen)
  constructor() { this.models = {}; this.rigs = {}; this.near = NEAR; this.nearFaces = nearFaces; this.frames = FRAMES; this.faceTest = TEST; this.lateBags = false; }      // (near, nearFaces, frames, faceTest: for looking from a console)

  async load(ids, onEach) {
    const base = PEOPLE_DIR;
    const drawn = askFaces();
    const simplifier = MeshoptSimplifier.ready.then(() => true, (e) => { console.warn('people: no far models', e); return false; });
    await Promise.all(RIGS.map(async (r) => {
      const g = await loadGLB(base + r + '.glb');
      const u = g.scene.getObjectByName(r)?.userData || {};
      let speeds = {};
      try { speeds = JSON.parse(u.speeds || '{}'); } catch { /* an older rig: the one walk */ }
      const clips = g.animations.map((c) => (REMADE[c.name] ? REMADE[c.name](g.scene, c) : c));
      this.rigs[r] = { clips, walkSpeed: +u.walk_speed || 1.2, runSpeed: +u.run_speed || 2.8, speeds };
      onEach?.();
    }));
    await Promise.all(ids.map(async (id) => {
      const g = await loadGLB(base + id + '.glb');
      let rig = 'rig-umc', glasses = false, face = null, lift = 0;
      g.scene.traverse((o) => {
        if (o.userData && typeof o.userData.rig === 'string') { rig = o.userData.rig; glasses = !!o.userData.glasses; face = o.userData.face; lift = +o.userData.lift || 0; }
      });
      // where the model's mouth is on its face's cell, and how readily it smiles (blender/faces.py mouth_frame; a
      // model without it keeps a still face)
      try {
        const [y, w, s2, s3, lip, up, cell, cheer, eyes] = JSON.parse(face);
        FRAMES[id] = { mouth: { value: new THREE.Vector4(y, w, s2, s3) }, lip: { value: new THREE.Vector2(lip, up) }, cell, warm: 0.6 + 0.8 * cheer, eyes };
        if (FINE) {
          FRAMES[id].nose = { value: noseOf(g.scene, id, rig) };
          FRAMES[id].brow = { value: BROW_AT[id] ? new THREE.Vector2(...BROW_AT[id]) : NO_BROW.value };
        }
      } catch { /* an older file */ }
      const ranges = mergeParts(g.scene, id === 'p11');
      if (FINE) POSE_FOLDS.mark(g.scene, ranges, id);
      let far = null;
      if (await simplifier) g.scene.traverse((o) => { if (o.isSkinnedMesh && o.geometry.index && !far) far = farIndexOf(o.geometry, ranges); });
      this.models[id] = { scene: g.scene, rig, ranges, glasses, far, lift };
      onEach?.();
    }));
    await drawn;
  }

  // bag: what the person carries (bags.js: merged into their one mesh), null for nothing; a hero has their own
  // look: colours, size and glasses of their own (crowdLook), null for the model as it is
  // scale: [width, height] of the model as it is (heroScale: the one you walk as)
  make(id, bag = HERO_BAGS[id] ?? null, look = null, scale = null) {
    const src = this.models[id];
    const holder = new THREE.Group();
    const root = skeletonClone(src.scene);
    const late = !!bag && this.lateBags;
    if (bag && !late) root.traverse((o) => { if (o.isSkinnedMesh) o.geometry = baggedGeometry(o, id, bag, this.stander(root, src)); });
    const meshes = [], bare = late ? new Map() : null;
    root.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
    for (const o of meshes) {
      const full = o.geometry;
      bare?.set(o, full);          // (the model's own geometry: wearBag fits the bag to it)
      o.geometry = dressed(full, src.ranges, look?.colors, look ? look.glasses : src.glasses, look?.blink, look ? look.print !== false : true);
      o.userData.person = id;
      o.userData.blink = look?.blink || 0;      // (who of the crowd it is: sidesOf)
      HOLDER.set(o, holder);
      o.onBeforeRender = faceLod;
      if (src.far && full.index) withFar(o, full, src.far);
    }
    skirtTube(root, meshes);
    jointCaps(root, meshes);
    const [wide, tall] = scale || look?.scale || [1, 1];
    holder.scale.set(wide, tall, wide);
    // frustum culled by the posed bounds above (off-screen people cost nothing, in the shadow pass too)
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // (the shoes' soles reach `lift` under the model's ground, by how high they are: blender/people/legs.py SOLE)
    root.position.y = src.lift;
    holder.add(root);
    const rig = this.rigs[src.rig];
    const mixer = new MotionMixer(root);
    const actions = {};
    for (const c of bag?.type === 'shoulder' ? this.carrying(rig, root, bag.side ?? -1) : rig.clips) actions[c.name] = mixer.clipAction(c);
    // (longer legs: longer strides at the same cadence)
    const a = { id, bag, holder, root, mixer, actions, current: null, walkSpeed: rig.walkSpeed * tall, runSpeed: rig.runSpeed * tall, after: null, tall,
      stand: 'idle', gait: null, walks: {}, runs: {}, bagLate: late ? { look, bare } : null };
    startMotion(a, rig.speeds);
    return a;
  }

  // the rig's clips for one who carries a shoulder bag on the side `side` (+1 the left): those in which that arm
  // would go back through the bag, with it kept before the bag (carryClip), made once for each side
  carrying(rig, root, side) {
    const S = side > 0 ? 'L' : 'R';
    if (!rig.carry) rig.carry = {};
    if (!rig.carry[S]) {
      const idle = rig.clips.find((c) => c.name === 'idle');
      rig.carry[S] = rig.clips.map((c) => (idle && carryClip(root, c, idle, S)) || c);
    }
    return rig.carry[S];
  }

  // (a bag is fitted to the body as it stands, the arms down: the idle's first frame, bags.js fitOf) puts the bones
  // of `root` so, and gives back what undoes it
  stander(root, src) {
    return () => {
      const m = new THREE.AnimationMixer(root), clip = this.rigs[src.rig].clips.find((c) => c.name === 'idle');
      if (clip) { m.clipAction(clip).play(); m.setTime(0); }
      root.updateMatrixWorld(true);
      setCaps(root);               // (the shoulders' caps: the bag is fitted to the bones as they stand)
      return () => { m.stopAllAction(); m.uncacheRoot(root); root.updateMatrixWorld(true); };
    };
  }

  // the bag make() left for later (lateBags) put on: the very geometry make() gives with it, the far twin's too
  wearBag(a) {
    const late = a.bagLate;
    if (!late) return;
    a.bagLate = null;
    const src = this.models[a.id], root = a.root, look = late.look, up = root.parent;
    root.parent = null;            // (fitted in the model's own frame, as make() does before the holder takes it)
    for (const [o, bare] of late.bare) {
      o.geometry = bare;
      const full = baggedGeometry(o, a.id, a.bag, this.stander(root, src));
      o.geometry = dressed(full, src.ranges, look?.colors, look ? look.glasses : src.glasses, look?.blink, look ? look.print !== false : true);
      const far = o.parent?.isLOD ? o.parent.levels[1]?.object : null;
      if (far && src.far && full.index) far.geometry = farTwin(o.geometry, full, src.far);
    }
    root.parent = up;
    root.updateMatrixWorld(true);
  }
}

// A shoulder bag hangs at the waist just behind the arm of its side as the person stands (bags.js shoulderBag): the
// arm that swung back at every step went through it. One who carries it keeps that arm before the bag, as people do
// (the bag's arm swings less, the elbow held by the bag).  The elbow is read where the bag hangs (as the bones it
// rides on, Torso and Hips, carry a point of it: from there the bag stands still), against where it is standing
// (the idle's first frame):
//  the walks and the run  its way fore and aft goes from there forward, by `swing` of its own range
//  other standing clips   no further back than there (a hand lifted in talk drew the elbow back through the bag)
// and beside the bag it comes no nearer the body than standing.  The upper arm is turned to put the elbow so, the
// forearm goes with it.
// carryClip: `clip` with the arm of the side S ('L' | 'R') so, or null where the elbow never goes behind there
const CARRY = { walks: /^(walk|sprint|run|step)/, not: /^sit/, swing: 0.45, soft: 0.012 };
function carryClip(root, clip, idle, S) {
  const track = clip.tracks.find((t) => t.name === `UpperArm${S}.quaternion`);
  const B = (n) => root.getObjectByName(n);
  const up = B('UpperArm' + S), lo = B('LowerArm' + S), torso = B('Torso'), hips = B('Hips');
  if (!track || !up || !lo || !torso || !hips || CARRY.not.test(clip.name)) return null;
  const sx = S === 'L' ? 1 : -1;
  const m = new THREE.AnimationMixer(root);
  const Q = () => new THREE.Quaternion(), P = () => new THREE.Vector3();
  // at the times of the clip c: the bones the bag rides on, the shoulder and the elbow, the arm's turn and its
  // parent's, all in the model's frame
  const sample = (c, times) => {
    m.stopAllAction();
    m.clipAction(c).play();
    return Array.from(times, (t) => {
      m.setTime(Math.min(t, c.duration - 1e-4));
      root.updateMatrixWorld(true);
      return { torso: torso.matrixWorld.clone(), hips: hips.matrixWorld.clone(), sh: up.getWorldPosition(P()), el: lo.getWorldPosition(P()),
        turn: up.getWorldQuaternion(Q()), par: up.parent.getWorldQuaternion(Q()) };
    });
  };
  const [stand] = sample(idle, [0]), keys = sample(clip, track.times);
  m.stopAllAction();
  m.uncacheRoot(root);
  root.updateMatrixWorld(true);
  // from where a point of the bag is standing to where it is at a key: the two bones' ways, half and half
  const t0 = stand.torso.clone().invert(), h0 = stand.hips.clone().invert(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
  for (const k of keys) {
    M1.multiplyMatrices(k.torso, t0);
    M2.multiplyMatrices(k.hips, h0);
    k.ride = new THREE.Matrix4().fromArray(M1.elements.map((v, i) => (v + M2.elements[i]) / 2));
    const back = k.ride.clone().invert();
    k.s = k.sh.clone().applyMatrix4(back);                 // (the shoulder and the elbow, seen from the bag standing)
    k.e = k.el.clone().applyMatrix4(back);
  }
  const z0 = stand.el.z, x0 = sx * stand.el.x, W = CARRY.soft;
  const zBack = Math.min(...keys.map((k) => k.e.z));
  if (zBack > z0 - 0.01) return null;
  const walks = CARRY.walks.test(clip.name);
  const over = (v) => W * (v > 30 ? v : Math.log1p(Math.exp(v)));          // (a smooth max(0, v W))
  const values = Float32Array.from(track.values);
  const q = Q(), last = Q(), to = P(), was = P();
  keys.forEach((k, i) => {
    const L = k.el.distanceTo(k.sh);
    const z = walks ? z0 + CARRY.swing * (k.e.z - zBack) : k.e.z + over((z0 - k.e.z) / W);
    // (beside the bag: fading out by 10 cm before it)
    const beside = 1 - THREE.MathUtils.smoothstep(z, z0 + 0.02, z0 + 0.1);
    const x = sx * (sx * k.e.x + beside * over((x0 - sx * k.e.x) / W));
    const dy2 = L * L - (x - k.s.x) ** 2 - (z - k.s.z) ** 2;
    to.set(x, k.s.y + (k.e.y > k.s.y ? 1 : -1) * Math.sqrt(Math.max(0, dy2)), z).applyMatrix4(k.ride).sub(k.sh).normalize();
    was.subVectors(k.el, k.sh).normalize();
    // the bone's turn in its parent: the arm's new turn in the model's frame, the parent's undone
    q.setFromUnitVectors(was, to).multiply(k.turn).premultiply(k.par.invert());
    if (i && q.dot(last) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    q.toArray(values, i * 4);
    last.copy(q);
  });
  return new THREE.AnimationClip(clip.name, clip.duration,
    clip.tracks.map((t) => (t === track ? new THREE.QuaternionKeyframeTrack(track.name, track.times, values) : t)));
}

// Small portraits of the heroes for the title card (idle pose, three-quarter view), drawn in the page's idle moments,
// ~20 ms of them at a time: thirteen at once were 0.24 s of the loading's main thread (2026-11-27; their own WebGL
// context compiles the shaders and takes up each person's textures anew). onOne(id, bitmap) as each is drawn (an
// ImageBitmap: a copy on the GPU, not toDataURL's PNG, which waited for the GPU to finish all the page's work, the first
// scene's 0.1 s, and then encoded); a promise of all. Where the page never rests before the start button (a fast
// network) its idle moments come after the first scene, so prime(rest) makes the context and the first portrait ahead
// with a rest between (main.js: on the loading screen; together 0.1 s, that held the first scene's frames), and hold()
// keeps the idle ones out of a stretch of work.
export function portraits(cast, ids, onOne, w = 150, h = 190) {
  const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 50 }) : (f) => setTimeout(f, 0);
  let r = null;
  const shots = [];
  const context = () => {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(w, h);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.AgXToneMapping;
  };
  const one = (id) => {
    ev(`초상화 ${id}${r ? '' : '(컨텍스트 만듦)'}`);
    if (!r) context();
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 2.2));
    const d = new THREE.DirectionalLight(0xffffff, 2.4);
    d.position.set(2, 4, 3);
    sc.add(d);
    const a = cast.make(id, undefined, null, heroScale(id));
    a.mixer.update(0.5);
    a.holder.rotation.y = 0.45;
    sc.add(a.holder);
    const top = tallOf(id) * a.tall;
    // head to knees (the whole figure was a third of the picker's narrow cards: the face and clothes too small to tell)
    const cam = new THREE.PerspectiveCamera(24, w / h, 0.1, 50);
    cam.position.set(0, top * 0.72, 3.25);
    cam.lookAt(0, top * 0.64, 0);
    // (the blink's clock as it stood before the game ran: the eyes open, as when they were drawn during the loading)
    const t = windTime.value;
    windTime.value = 0;
    r.render(sc, cam);
    windTime.value = t;
    shots.push(createImageBitmap(r.domElement).then((b) => onOne(id, b), () => {}));
  };
  const left = [...ids];
  let held = false;
  const all = new Promise((done) => {
    const some = () => {
      if (held) { idle(some); return; }
      const t0 = performance.now();
      while (left.length && (performance.now() - t0 < 20)) one(left.shift());
      if (left.length) { idle(some); return; }
      // (the copies taken, then the extra WebGL context's textures freed now, and the context itself, not when it is
      // garbage collected, a few seconds on in an idle moment: losing it waits for all its drawing on the GPU, 80 ms
      // while the first scenes' work was still there)
      Promise.all(shots).then(() => {
        r?.dispose();
        setTimeout(() => (window.requestIdleCallback || setTimeout)(() => r?.forceContextLoss()), 5000);
        done();
      });
    };
    idle(some);
  });
  // hold(true): none drawn in the page's idle moments until hold(false) (main.js: the loading's last step works in
  // slices with a frame between, and a portrait whose idle wait ran out came in between two, 50 ms on top of one)
  all.hold = (on) => { held = on; };
  all.prime = async (rest) => {
    if (!left.length) return;
    if (!r) { context(); await rest(); }
    if (left.length === ids.length) one(left.shift());
  };
  return all;
}
