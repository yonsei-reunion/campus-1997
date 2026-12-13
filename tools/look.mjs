// 떠 있는 vite 의 게임을 헤드리스로 열어 한 곳을 보거나 값을 읽는다(tools/lib/game.mjs). 그때그때 Playwright
// 스크립트를 새로 쓰는 대신 쓴다. 여러 장을 정해 둔 카메라로 찍을 때는 tools/snapshots.mjs --spec.
//
//   node tools/look.mjs --port 5300 --walk 10,20,0 --out a.png          걷기: x,y[,yaw] (yaw 0 = 북쪽을 봄, 라디안)
//   node tools/look.mjs --port 5300 --bird 0,-60,0,40 --dh 30 --out b.png  하늘: x,y,tx,ty (--dh · --tdh · --fov)
//   node tools/look.mjs --port 5300 --print "__y97.player.hf.height(10, 20)"  값만 찍음(JSON)
//   node tools/look.mjs --port 5300 --run probe.mjs                     export default async (g) => { ... } 를 돌림
//
// 옵션: --season spring|summer|september|autumn · --size 1280x800 · --fpv · --dist 5.4 · --lift 0
//       --ui on|off (걷기는 on, 하늘은 off 가 기본) · --eval "<js>" (찍기 전에) · --wait <ms> (찍기 전, 4000)
//       --query ?touch (폰의 길) · --path people.html (게임이 아닌 쪽: 게임 준비를 기다리지 않음)
//       --no-lock (한 번에 한 쪽 잠금을 끔: lib/game.mjs 머리말)
// --run 의 파일은 g(lib/game.mjs 의 Game: g.page · g.eval · g.walk · g.bird · g.season · g.shot …)와
// 나머지 명령행 인자를 받는다. 돌려준 값이 있으면 JSON 으로 찍는다.
// 끝에 링크하지 못한 셰이더 수와 콘솔 오류(있으면)를 찍는다.
import path from 'path';
import { pathToFileURL } from 'url';
import { openGame } from './lib/game.mjs';

const argv = process.argv.slice(2);
const flag = (k) => argv.includes('--' + k);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const nums = (s) => s.split(',').map(Number);

const port = arg('port', process.env.Y97_PORT ?? '5197');
const [W, H] = (arg('size', '1280x800')).split('x').map(Number);
const pagePath = arg('path', 'play.html');
const game = pagePath.startsWith('play.html');

const g = await openGame({ port, path: pagePath, query: arg('query', ''), size: [W, H], lock: !flag('no-lock') });
let code = 0;
try {
  const season = arg('season');
  if (season) await g.season(season);
  const walk = arg('walk'), bird = arg('bird');
  if (walk) {
    const [x, y, yaw] = nums(walk);
    await g.walk({ x, y, yaw: Number.isFinite(yaw) ? yaw : undefined, fpv: flag('fpv'), dist: +arg('dist', 5.4), lift: +arg('lift', 0) }, 0);
  } else if (bird) {
    const [x, y, tx, ty] = nums(bird);
    const c = { x, y, tx, ty, fov: +arg('fov', 50) };
    for (const k of ['dh', 'tdh', 'h', 'th']) if (arg(k) !== undefined) c[k] = +arg(k);
    await g.bird(c, 0);
  }
  const ui = arg('ui');
  if (game && (ui !== undefined || bird)) await g.ui(ui === undefined ? false : ui === 'on');
  const ev = arg('eval');
  if (ev) await g.eval(ev);
  const run = arg('run');
  if (run) {
    const mod = await import(pathToFileURL(path.resolve(run)).href);
    const out = await mod.default(g, argv);
    if (out !== undefined) console.log(JSON.stringify(out, null, 1));
  }
  const pr = arg('print');
  if (pr) console.log(JSON.stringify(await g.eval(`(async () => (${pr}))()`), null, 1));
  const out = arg('out');
  if (out) {
    await g.wait(+arg('wait', 4000));
    await g.shot(out);
    console.log('shot', path.resolve(out));
  }
  if (game) {
    const bad = await g.failedShaders();
    if (bad) console.log('failed shader programs:', bad);
  }
  const errs = g.shownErrors();
  if (errs.length) console.log('console errors:\n' + errs.slice(0, 10).join('\n'));
} catch (e) {
  console.error(e.stack || e); code = 1;
} finally {
  await g.close();
}
process.exit(code);
