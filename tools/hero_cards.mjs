// 첫 페이지(web/index.html 「캐릭터」 탭)의 주인공 열세 명: 게임의 제목 화면과 같은 초상(characters.js portraits)을
// 캠퍼스 사람들 페이지(people.html)에서 헤드리스로 그려 그림으로 두고, 이름 · 단과대 · 옷차림 · 출발할 곳을 json 으로 둔다.
// 첫 페이지는 3D 없이 열려야 해서 이 둘만 읽는다.
//   cd web && npx vite --port 5197          (다른 터미널, 아무 포트)
//   node tools/hero_cards.mjs [--port 5197]  → web/public/assets/heroes/<id>.webp, web/public/data/heroes.json
// 사람의 모델 · 옷 · 얼굴이나 characters.js 의 HERO · PEOPLE 을 고치면 다시 돌린다.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const port = arg('port', '5197');
const W = 300, H = 380;          // (the title card's 150 x 190, twice)

function findPlaywright() {
  const tries = [process.env.PLAYWRIGHT, path.join(root, 'web/'), here + '/'].filter(Boolean);
  const npx = path.join(os.homedir(), '.npm/_npx');
  if (fs.existsSync(npx)) for (const d of fs.readdirSync(npx)) tries.push(path.join(npx, d, 'node_modules/'));
  for (const t of tries) {
    try { return createRequire(t.endsWith('/') ? t : t + '/')('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found: npx playwright install chromium, or set PLAYWRIGHT=<dir>');
}

const { chromium } = findPlaywright();
const browser = await chromium.launch({ args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
await page.goto(`http://localhost:${port}/people.html`);
await page.waitForFunction(() => window.__people?.cast, null, { timeout: 300000, polling: 1000 });
const got = await page.evaluate(async ([w, h]) => {
  const { portraits, HEROES, HERO, PEOPLE } = await import('/src/characters.js');
  const pics = {};
  await portraits(window.__people.cast, HEROES, (id, bmp) => {
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    pics[id] = c.toDataURL('image/png');
  }, w, h);
  return { pics, heroes: HEROES.map((id) => ({ id, ...HERO[id], look: PEOPLE[id] })) };
}, [W, H]);
await browser.close();

const dir = path.join(root, 'web/public/assets/heroes');
fs.mkdirSync(dir, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'heroes-'));
for (const h of got.heroes) {
  const png = path.join(tmp, `${h.id}.png`);
  fs.writeFileSync(png, Buffer.from(got.pics[h.id].split(',')[1], 'base64'));
  // (WebP with its alpha: the cards' paper shows through round the figure)
  execFileSync('python3', ['-c', `from PIL import Image; Image.open(${JSON.stringify(png)}).save(${JSON.stringify(path.join(dir, h.id + '.webp'))}, quality=82, method=6)`]);
  h.img = `assets/heroes/${h.id}.webp`;
}
fs.rmSync(tmp, { recursive: true, force: true });
const out = path.join(root, 'web/public/data/heroes.json');
fs.writeFileSync(out, JSON.stringify(got.heroes, null, 1) + '\n');
console.log(`${got.heroes.length} heroes → ${path.relative(root, dir)}, ${path.relative(root, out)}`);
