// 미니 게임 순위(ranks.html): 판마다 30위까지 남는 DoltHub 표 scores(쓰기는 notes-worker/src/rank.js)를 한 번에 읽어
// 게임마다(src/games.js 의 순서) · 판마다(달리기의 코스, 응원의 빠르기, 강의실 찾기의 시간표) 보인다. 판의 이름과
// 기록의 모양은 게임과 같은 src/rankrules.js 가 정한다(three 를 읽지 않음). 게임의 메뉴 · 첫 페이지가 새 탭으로 연다.
// 주소: ranks.html#<게임>(shoot · run · photo · pager · cheer · class · bday).
import '@fontsource/jua/400.css';
import '@fontsource/hahmlet/800.css';
import './home.css';
import './ranks.css';
import { READ } from './dolt.js';
import { GAME_LIST } from './games.js';
import { parseBoard, boardTitle, showValue, showDetail, TOP } from './rankrules.js';
import { COURSES } from './courses.js';
import { CHARTS } from './cheercharts.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const parse = (s) => { try { return JSON.parse(s || '{}'); } catch { return {}; } };
// created_at(UTC) → 이 브라우저의 날짜
const day = (s) => { const d = new Date(`${String(s || '').replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()}`; };
const SHOW = 10;                         // 판마다 처음에 보이는 줄
const GAME_OF = { race: 'run' };         // (rankrules 의 게임 이름 → games.js 의 키)
// 판의 순서: 달리기는 코스, 응원은 빠르기의 순서, 강의실 찾기는 가장 최근 기록부터
const ORDER = { race: (b) => COURSES.findIndex((c) => c.id === b.course), cheer: (b) => CHARTS.findIndex((c) => c.id === b.chart) };

async function readAll() {
  const q = 'SELECT board, sid, name, sort, value, detail, created_at FROM scores ORDER BY board, sort, created_at';
  const res = await fetch(`${READ}?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
  const j = await res.json();
  if (j.query_execution_status !== 'Success' && j.query_execution_status !== 'RowLimit') throw new Error(j.query_execution_message || `DoltHub ${res.status}`);
  return j.rows || [];
}

function boardCard(board, game, rows) {
  const card = el('div', 'rk-board');
  const h = card.appendChild(el('h3', '', parseBoard(board).game === 'shoot' || rows.single ? '전체 순위' : boardTitle(board).replace(/^[^·]+· /, '')));
  h.appendChild(el('small', '', `${rows.length}명`));
  const ol = card.appendChild(el('ol'));
  rows.forEach((r, i) => {
    const d = parse(r.detail), li = ol.appendChild(el('li'));
    if (i >= SHOW) li.hidden = true;
    li.append(el('span', 'n', `${i + 1}`), el('span', 'w', r.name), el('span', 'v', showValue(game, +r.value, d)),
      el('span', 'd', [showDetail(game, d), day(r.created_at)].filter(Boolean).join(' · ')));
  });
  if (rows.length > SHOW) {
    const more = card.appendChild(el('button', 'more', `${TOP}위까지 모두 보기`));
    more.type = 'button';
    more.addEventListener('click', () => { ol.querySelectorAll('li[hidden]').forEach((li) => { li.hidden = false; }); more.remove(); });
  }
  return card;
}

async function main() {
  $('.rk-lead').textContent = $('.rk-lead').textContent.replace('{TOP}', TOP);
  const nav = $('#rk-nav'), box = $('#rk-games');
  let rows;
  try { rows = await readAll(); } catch { box.innerHTML = '<p class="status">순위를 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.</p>'; return; }
  // 판마다 모으고, 판을 게임마다
  const boards = new Map();
  for (const r of rows) {
    const b = parseBoard(r.board);
    if (!b) continue;
    if (!boards.has(r.board)) boards.set(r.board, { b, rows: [], last: '' });
    const e = boards.get(r.board);
    e.rows.push(r);
    if (String(r.created_at) > e.last) e.last = String(r.created_at);
  }
  box.textContent = '';
  for (const [key, name, desc, icon] of GAME_LIST) {
    const mine = [...boards.entries()].filter(([, e]) => (GAME_OF[e.b.game] || e.b.game) === key);
    const order = ORDER[mine[0]?.[1].b.game];
    mine.sort(([, a], [, b]) => (order ? order(a.b) - order(b.b) : b.last.localeCompare(a.last)));
    const total = mine.reduce((s, [, e]) => s + e.rows.length, 0);
    const a = nav.appendChild(el('a'));
    a.href = `#${key}`;
    a.append(`${icon} ${name} `, el('small', '', total ? `${total}` : '–'));
    const sec = box.appendChild(el('section', 'rk-game'));
    sec.id = key;
    const head = sec.appendChild(el('div', 'rk-head'));
    const h2 = head.appendChild(el('h2'));
    h2.append(el('span', 'icon', icon), name);
    head.appendChild(el('p', '', desc));
    const go = head.appendChild(el('a', 'act go', '이 게임 하기'));
    go.href = `play.html?game=${key}`;
    if (!mine.length) { sec.appendChild(el('p', 'rk-empty', '아직 올린 기록이 없어요. 첫 기록을 올려 보세요.')); continue; }
    const grid = sec.appendChild(el('div', 'rk-boards'));
    for (const [board, e] of mine) {
      e.rows.single = mine.length === 1 && !['race', 'cheer', 'class'].includes(e.b.game);
      grid.appendChild(boardCard(board, e.b.game, e.rows));
    }
    if (['race', 'cheer', 'class'].includes(mine[0][1].b.game)) sec.appendChild(el('p', 'rk-quiet', `${key === 'run' ? '코스' : key === 'cheer' ? '빠르기' : '시간표'}마다 따로 겨뤄요. 기록이 있는 판만 보여요.`));
  }
  const at = location.hash.slice(1);
  if (at && document.getElementById(at)) requestAnimationFrame(() => document.getElementById(at).scrollIntoView({ block: 'start' }));
}
main();
