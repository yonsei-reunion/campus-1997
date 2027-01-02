import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

// Build number appended to every data / model / texture / photo URL (src/util.js versioned()): GitHub Pages serves
// them with a 10-minute cache, so a new deploy would otherwise mix fresh code with stale assets for a while.
function buildId() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 8);
  try { return execSync('git rev-parse --short=8 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* not a git checkout */ }
  return Date.now().toString(36);
}

// The halls and landmarks in 160 m cells (tools/split_glb.mjs; gitignored): made again here when they are older than
// the two whole GLBs (a fresh checkout, GitHub Actions, a rebuild while no Blender export ran the split). The whole
// files stay in public/ for the tools that read them, but are not deployed (no page asks for them).
const { splitAll, stale } = await import('../tools/split_glb.mjs');
if (stale()) await splitAll();
const WHOLE = ['assets/models/campus_buildings.glb', 'assets/models/campus_landmarks.glb'];
let outDir = '';

// A content hash per file of public/data and public/assets (but the news pages' pictures), so a deploy changes the URL
// (src/util.js versioned()) only of the files that changed, and the browser and the service worker (public/sw.js) keep
// the rest. A .png or .jpg with a .webp beside it made for that very file (tools/webp_textures.py records its sha1:
// the leaf atlases, the baked sun maps, the PBR maps) is served as the .webp; one rewritten since falls back to itself.
function assetHashes() {
  const pub = new URL('./public/', import.meta.url).pathname;
  let made = {};
  try { made = JSON.parse(readFileSync(new URL('../tools/webp_sources.json', import.meta.url), 'utf8')); } catch { /* none yet */ }
  const sha1 = (b) => createHash('sha1').update(b).digest('hex');
  const out = {};
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      const key = relative(pub, p).split(sep).join('/');
      if (e.isDirectory()) { if (key !== 'assets/news') walk(p); continue; }
      if (WHOLE.includes(key)) continue;
      if (key.endsWith('.webp') && (existsSync(p.slice(0, -5) + '.png') || existsSync(p.slice(0, -5) + '.jpg'))) continue;   // (under its source's name)
      let file = p, body = readFileSync(p);
      if (/\.(png|jpg)$/.test(key) && made[key] && existsSync(p.slice(0, -4) + '.webp') && made[key] === sha1(body)) {
        file = p.slice(0, -4) + '.webp';
        body = readFileSync(file);
      }
      const h = sha1(body).slice(0, 10);
      out[key] = file === p ? h : `${h}:webp`;
    }
  };
  for (const d of ['data', 'assets']) walk(join(pub, d));
  return out;
}

// Phones' copies of the big textures (tools/mobile_textures.py): source -> [[copy, its longest side], ...] (largest
// first), for the sources the copies were made from as they are now (src/util.js phoneCopy)
function phoneCopies() {
  const pub = new URL('./public/', import.meta.url).pathname;
  let rec = {};
  try { rec = JSON.parse(readFileSync(new URL('../tools/mobile_sources.json', import.meta.url), 'utf8')); } catch { /* none yet */ }
  const out = {};
  for (const [rk, [copy, size, sha]] of Object.entries(rec)) {
    const key = rk.replace(/@\d+$/, '');            // ("<source>@512": a second copy)
    if (!existsSync(join(pub, key)) || !existsSync(join(pub, copy))) continue;
    if (createHash('sha1').update(readFileSync(join(pub, key))).digest('hex') !== sha) continue;
    (out[key] ??= []).push([copy, size]);
    out[key].sort((a, b) => b[1] - a[1]);
  }
  return out;
}

// The GPU-compressed copies for a phone short of memory (tools/lite_textures.py): source -> [its KTX2, sRGB, flipped],
// for the sources the copies were made from as they are now (src/materials.js ktxCopy). A source served as its WebP
// (assetHashes) is named so too, as the game asks for it then.
function liteCopies() {
  const pub = new URL('./public/', import.meta.url).pathname;
  let rec = {};
  try { rec = JSON.parse(readFileSync(new URL('../tools/lite_sources.json', import.meta.url), 'utf8')); } catch { /* none yet */ }
  const out = {};
  for (const [key, [ktx, , , srgb, flip, sha]] of Object.entries(rec)) {
    if (!existsSync(join(pub, key)) || !existsSync(join(pub, ktx))) continue;
    if (createHash('sha1').update(readFileSync(join(pub, key))).digest('hex') !== sha) continue;
    out[key] = [ktx, srgb ? 1 : 0, flip ? 1 : 0];
  }
  return out;
}

// ... and those for the other phones (the same tool): its KTX2, sRGB, flipped, the image's mean colour
function phoneKtx() {
  const pub = new URL('./public/', import.meta.url).pathname;
  let rec = {};
  try { rec = JSON.parse(readFileSync(new URL('../tools/phone_ktx_sources.json', import.meta.url), 'utf8')); } catch { /* none yet */ }
  const out = {};
  for (const [key, [ktx, , , srgb, flip, sha, mean]] of Object.entries(rec)) {
    if (!existsSync(join(pub, key)) || !existsSync(join(pub, ktx))) continue;
    if (createHash('sha1').update(readFileSync(join(pub, key))).digest('hex') !== sha) continue;
    out[key] = [ktx, srgb ? 1 : 0, flip ? 1 : 0, mean];
  }
  return out;
}

// The smaller files the loading screen takes first (tools/first_textures.py): source -> its copies and what the game
// needs to read them, for the sources they were made from as they are now (src/util.js FIRST_COPIES)
function firstCopies() {
  const pub = new URL('./public/', import.meta.url).pathname;
  let rec = {};
  try { rec = JSON.parse(readFileSync(new URL('../tools/first_sources.json', import.meta.url), 'utf8')); } catch { /* none yet */ }
  const out = {};
  for (const [key, { sha, ...c }] of Object.entries(rec)) {
    if (!existsSync(join(pub, key)) || createHash('sha1').update(readFileSync(join(pub, key))).digest('hex') !== sha) continue;
    if (Object.values(c).every((f) => typeof f !== 'string' || existsSync(join(pub, f)))) out[key] = c;
  }
  return out;
}
const FIRST_COPIES = firstCopies(), ENV = 'assets/hdri/env_1k_nosun.hdr';

// The cells' stand-ins for a phone short of memory (tools/far_cells.mjs): offered only while the two GLBs the cells
// are cut from are the ones they were made from (src/chunks.js liteFar)
function farFresh() {
  try {
    const ix = JSON.parse(readFileSync(new URL('./public/assets/models/far/index.json', import.meta.url), 'utf8'));
    return ['buildings', 'landmarks'].every((k) => createHash('sha1')
      .update(readFileSync(new URL(`./public/assets/models/campus_${k}.glb`, import.meta.url))).digest('hex') === ix.src[k]);
  } catch { return false; }
}

// The first files main.js asks for (src/main.js main()), named in play.html (the game) so that they come down beside the scripts
// rather than after them: main.js fetches the same URLs (src/util.js versioned()) and takes these answers.
const FIRST = ['data/campus.json', 'data/materials.json', 'data/sky.json', 'data/entrances.json', 'data/terrain_near.bin',
  'data/terrain_far.bin', 'data/terrain_south.bin', 'data/terrain_north.bin', 'assets/models/campus/chunks.json',
  'assets/models/campus/landmarks_base.glb', 'assets/models/campus/buildings_base.glb', 'assets/models/baekyangro.glb',
  'assets/models/campus_town_ground.glb', FIRST_COPIES[ENV]?.copy ?? ENV];

// 추억 카드(campus.json 의 landmarks)에서 첫 페이지의 「추억 카드」 탭(src/home.js loadCards)이 쓰는 것만 뽑은 모듈:
// 첫 페이지가 2 MB 인 campus.json 을 받지 않게. 사진 주소는 게임이 받는 주소 그대로(src/util.js versioned 와 같은 규칙)
const CARDS = 'virtual:memory-cards';
function memoryCards(url) {
  const file = new URL('./public/data/campus.json', import.meta.url).pathname;
  return {
    name: 'memory-cards',
    resolveId(id) { return id === CARDS ? `\0${CARDS}` : null; },
    load(id) {
      if (id !== `\0${CARDS}`) return null;
      this.addWatchFile(file);
      const cards = JSON.parse(readFileSync(file, 'utf8')).landmarks.map((l) => ({
        id: l.id, name: l.name, title: l.title, text: l.text,
        photo: (l.photo || []).map((src) => url(`assets/${src}`)), credit: l.credit, link: l.link,
        // (타일의 그림: 그 자리의 게임 화면, tools/snapshots.json 의 cards/<id> 가 찍음)
        shot: existsSync(new URL(`./public/assets/cards/${l.id}.jpg`, import.meta.url)) ? url(`assets/cards/${l.id}.jpg`) : undefined,
      }));
      return `export default ${JSON.stringify(cards)};`;
    },
  };
}

// 지도(src/mapview.js: 첫 페이지의 「지도」 탭과 게임의 지도)가 그리는 땅 · 길 · 건물 · 이름: 게임의 자료에서 뽑음(tools/webmap.mjs, 1초쯤)
const WEB_MAP = 'virtual:web-map';
function webMapModule() {
  const at = (f) => new URL(f, import.meta.url).pathname;
  const game = at('./public/data/campus.json'), full = at('../data/campus.json'), tex = at('./public/assets/textures');
  return {
    name: 'web-map',
    resolveId(id) { return id === WEB_MAP ? `\0${WEB_MAP}` : null; },
    async load(id) {
      if (id !== `\0${WEB_MAP}`) return null;
      for (const f of [game, full, `${tex}/ground_splat.png`, `${tex}/ground_splat_town.png`]) this.addWatchFile(f);
      const { webMap } = await import('../tools/webmap.mjs'), read = (f) => JSON.parse(readFileSync(f, 'utf8'));
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(webMap(read(game), read(full), tex)))});`;
    },
  };
}

export default defineConfig(({ command }) => {
  const hashes = command === 'serve' ? {} : assetHashes();
  const build = command === 'serve' ? 'dev' : buildId();
  const versioned = (key) => {
    if (build === 'dev') return key;
    const h = hashes[key];
    return `${h?.endsWith(':webp') ? key.slice(0, -4) + '.webp' : key}?v=${h ? h.split(':')[0] : build}`;
  };
  return {
    base: './',
    plugins: [memoryCards(versioned), webMapModule(), {
      name: 'drop-whole-halls',
      apply: 'build',
      writeBundle(out) { outDir = out.dir; },
      closeBundle() { for (const f of WHOLE) rmSync(join(outDir, f), { force: true }); },
    }, {
      // @fontsource's faces name a .woff after each .woff2: every browser that runs the game (WebGL 2) reads woff2, so
      // the second source only doubles the style sheet the page waits for (and the build's font files)
      name: 'woff2-only',
      enforce: 'pre',
      transform(code, id) {
        if (!/@fontsource[\\/].*\.css(\?|$)/.test(id)) return null;
        return { code: code.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, ''), map: null };
      },
    }, {
      name: 'preload-first',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(html, ctx) {
          if (!/(^|\/)play\.html$/.test(ctx.filename)) return html;
          return FIRST.filter((f) => hashes[f] && !hashes[f].includes(':')).map((f) => ({
            tag: 'link', injectTo: 'head',
            attrs: { rel: 'preload', as: 'fetch', crossorigin: 'anonymous', href: `${f}?v=${hashes[f]}` },
          }));
        },
      },
    }],
    server: { port: 5197 },
    build: {
      chunkSizeWarningLimit: 2000,
      assetsInlineLimit: 0,
      // the first page (index.html: notes, news, mini games, about, the heroes; no 3D, so it opens at once), the game
      // (play.html; its chunk keeps the name main, which src/util.js looks for), the 새 소식 page (src/notes.js), the
      // 캠퍼스 사람들 page (the cast alone, src/people.js) and the mini games' ranking page (src/ranks.js)
      rollupOptions: { input: { home: 'index.html', main: 'play.html', news: 'news.html', people: 'people.html', ranks: 'ranks.html', chunchu: 'chunchu1997.html' } },
    },
    define: {
      __BUILD__: JSON.stringify(build),
      __ASSETS__: JSON.stringify(hashes),
      __FIRST_COPIES__: JSON.stringify(FIRST_COPIES),
      __PHONE__: JSON.stringify(phoneCopies()),
      __LITE_KTX__: JSON.stringify(liteCopies()),
      __PHONE_KTX__: JSON.stringify(phoneKtx()),
      __FAR_CELLS__: JSON.stringify(farFresh()),
    },
  };
});
