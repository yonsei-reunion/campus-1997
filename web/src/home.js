// 첫 페이지(index.html): 최근 쪽지 · 새 소식 · 미니 게임 · 실내 · 게임 소개 · 캐릭터를 탭으로, 게임 시작은 play.html.
// 빨리 열리게 3D(three)도 게임 모듈도 읽지 않는다(캐릭터 탭만 그 탭을 열 때 사람 모델과 함께 읽음). 탭마다 주소가 있다:
// #notes(기본) · #news · #news/<날짜> · #games · #indoor · #about · #credits(게임 소개의 자료 출처) · #people · #people/<id>.
// 탭의 내용은 그 탭을 처음 열 때 받는다.
//   쪽지: DoltHub notes 를 새것부터(읽기만. 붙이기 · 떼기는 게임 안에서만: src/memos.js)
//   새 소식: DoltHub releases(src/releases.js, 쓰기는 로컬에서 tools/news_db.mjs)
//   캐릭터: people.html 과 같은 3D 판(src/people.js mountPeople)
import '@fontsource/jua/400.css';
import '@fontsource/hahmlet/800.css';
import './home.css';
import { doltQuery, COLORS, ago } from './dolt.js';
import { releaseList, releaseOne } from './releases.js';
import { renderItems, dateLabel, summaryList } from './notes.js';
import { mountCredits } from './credits.js';
import { GAME_LIST, INDOOR_LIST, LIB_FLOORS } from './games.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const abs = (rel) => new URL(rel, location.href).href;

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* below */ }
  const t = Object.assign(document.createElement('textarea'), { value: text });
  t.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(t); t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* none */ }
  t.remove();
  return ok;
}
function copyBtn(label, url) {
  const b = el('button', 'act', label);
  b.type = 'button';
  b.addEventListener('click', async () => {
    const ok = await copyText(abs(url));
    b.textContent = ok ? '복사했어요' : '복사하지 못했어요';
    setTimeout(() => { b.textContent = label; }, 1600);
  });
  return b;
}

// ------------------------------------------------------------------ tabs
const TABS = ['notes', 'news', 'games', 'indoor', 'about', 'people'];
const loaded = new Set();
const loaders = { notes: loadNotes, news: loadNews, games: loadGames, indoor: loadIndoor, about: loadAbout, people: loadPeople };
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  const [head, sub] = h.split('/');
  const tab = head === 'credits' ? 'about' : TABS.includes(head) ? head : 'notes';
  for (const t of TABS) {
    $(`#${t}`).hidden = t !== tab;
    const a = $(`#tab-${t}`);
    a.setAttribute('aria-selected', t === tab);
    if (t === tab) a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const ready = loaded.has(tab) ? Promise.resolve() : (loaded.add(tab), loaders[tab]());
  if (tab === 'news') ready.then(() => openDate(sub || null));
  if (head === 'credits') ready.then(() => $('#credits').scrollIntoView({ block: 'start' }));
}
addEventListener('hashchange', route);
// a tab picked: its address (a history entry), the page left where it is, or (scrolled past the bar) the panel's top
// under the bar; the browser's own jump to the panel's id would take the header out of sight
for (const t of TABS) {
  $(`#tab-${t}`).addEventListener('click', (e) => {
    e.preventDefault();
    if (location.hash !== `#${t}`) history.pushState(null, '', `#${t}`);
    route();
    const nav = $('.tabs');
    if (scrollY > nav.offsetTop) scrollTo({ top: nav.offsetTop, behavior: 'instant' });
  });
}

// ------------------------------------------------------------------ 최근 쪽지 (SNS 피드)
const PAGE = 20;
let lastNote = null;
const pin = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>';
function noteCard(n) {
  const color = COLORS[n.color] ? n.color : 'yellow';
  const card = el('article', 'post');
  card.style.setProperty('--note', COLORS[color]);
  const head = card.appendChild(el('header'));
  const name = String(n.name || '').trim();
  head.appendChild(el('span', 'avatar', name ? [...name][0] : '97'));
  const who = head.appendChild(el('div', 'who'));
  who.appendChild(el('b', '', name || '익명'));
  const meta = who.appendChild(el('span', 'meta'));
  if (n.place) { const p = meta.appendChild(el('span', 'place')); p.innerHTML = pin; p.append(n.place); }
  const t = meta.appendChild(el('time', '', ago(n.created_at)));
  t.dateTime = String(n.created_at).replace(' ', 'T') + 'Z';
  card.appendChild(el('p', 'paper', String(n.text || '')));
  const acts = card.appendChild(el('div', 'acts'));
  const url = `play.html?memo=${encodeURIComponent(n.id)}`;
  const go = acts.appendChild(el('a', 'act go', '그 자리로 가기'));
  go.href = url;
  acts.appendChild(copyBtn('주소 복사', url));
  return card;
}
async function moreNotes() {
  const feed = $('#feed'), more = $('#feed-more');
  more.disabled = true;
  // (the cursor: notes older than the last one shown; created_at and id are the database's own, checked here anyway)
  const c = lastNote && /^[\d :-]+$/.test(lastNote.created_at) && /^[0-9a-z]+$/i.test(lastNote.id)
    ? `WHERE created_at < '${lastNote.created_at}' OR (created_at = '${lastNote.created_at}' AND id < '${lastNote.id}') ` : '';
  try {
    const rows = await doltQuery(`SELECT id, text, name, color, place, created_at FROM notes ${c}ORDER BY created_at DESC, id DESC LIMIT ${PAGE}`);
    if (!lastNote) feed.textContent = '';
    if (!rows.length && !lastNote) feed.appendChild(el('p', 'status', '아직 붙은 쪽지가 없어요. 게임 안에서 첫 쪽지를 붙여 보세요.'));
    for (const r of rows) feed.appendChild(noteCard(r));
    if (rows.length) lastNote = rows[rows.length - 1];
    more.hidden = rows.length < PAGE;
  } catch {
    if (!lastNote) feed.innerHTML = '<p class="status">쪽지를 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.</p>';
  }
  more.disabled = false;
}
async function loadNotes() {
  $('#feed-more').addEventListener('click', moreNotes);
  doltQuery('SELECT COUNT(*) AS n FROM notes').then((r) => { const n = +r[0]?.n; if (n) $('#note-count').textContent = `${n.toLocaleString()}장`; }).catch(() => {});
  await moreNotes();
}

// ------------------------------------------------------------------ 새 소식 (목록 → 날짜를 누르면 펼침)
const NEWS_PAGE = 10;
let newsRows = [];
function newsRow(n) {
  const li = el('li', 'news-row');
  li.dataset.date = n.date;
  const a = li.appendChild(el('a', 'news-line'));
  a.href = `#news/${n.date}`;
  a.setAttribute('aria-expanded', 'false');
  a.appendChild(el('time', '', dateLabel(n.date)));
  if (n.summary?.length) a.appendChild(summaryList(n.summary)).classList.add('sum');   // one point a line
  const cats = a.appendChild(el('span', 'cats'));
  for (const c of n.categories || []) cats.appendChild(el('i', '', c));
  a.addEventListener('click', (e) => {         // (the open one again: shut, the address back to the list's)
    if (location.hash === `#news/${n.date}`) { e.preventDefault(); history.replaceState(null, '', '#news'); openDate(null); }
  });
  li.appendChild(el('div', 'news-body')).hidden = true;
  return li;
}
function showNews(count) {
  const list = $('#news-list');
  for (const n of newsRows.slice(list.children.length, count)) list.appendChild(newsRow(n));
  $('#news-more').hidden = list.children.length >= newsRows.length;
}
async function loadNews() {
  const list = $('#news-list');
  try { newsRows = await releaseList(); } catch { list.innerHTML = '<li class="status">소식을 불러오지 못했어요.</li>'; return; }
  list.textContent = '';
  showNews(NEWS_PAGE);
  $('#news-more').addEventListener('click', () => showNews(list.children.length + NEWS_PAGE));
}
async function openDate(date) {
  const list = $('#news-list');
  if (date && newsRows.some((n) => n.date === date) && !list.querySelector(`[data-date="${date}"]`)) {
    showNews(newsRows.findIndex((n) => n.date === date) + 1);
  }
  for (const li of list.querySelectorAll('.news-row')) {
    const on = li.dataset.date === date, body = $('.news-body', li);
    li.classList.toggle('open', on);
    $('.news-line', li).setAttribute('aria-expanded', on);
    body.hidden = !on;
    if (on && !body.dataset.done) {
      body.dataset.done = '1';
      body.appendChild(el('p', 'status', '불러오는 중…'));
      const n = await releaseOne(date).catch(() => null);
      body.textContent = '';
      if (!n) { body.appendChild(el('p', 'status', '이 날짜의 소식을 불러오지 못했어요.')); delete body.dataset.done; continue; }
      for (const g of n.groups || []) {
        const cat = body.appendChild(el('div', 'cat'));
        cat.append(el('h4', '', g.category), renderItems(g.items || []));
        for (const im of g.images || []) {
          const fig = cat.appendChild(el('figure'));
          const img = fig.appendChild(el('img'));
          img.src = im.src; img.alt = im.alt || ''; img.loading = 'lazy';
          if (im.alt) fig.appendChild(el('figcaption', '', im.alt));
        }
      }
      const foot = body.appendChild(el('p', 'news-foot'));
      const page = foot.appendChild(el('a', '', '이 날짜만 따로 보기'));
      page.href = `news.html?d=${date}`;
      foot.appendChild(copyBtn('주소 복사', `./#news/${date}`));
    }
    if (on) requestAnimationFrame(() => li.scrollIntoView({ block: 'nearest' }));
  }
}

// ------------------------------------------------------------------ 미니 게임
async function loadGames() {
  const grid = $('#game-grid');
  for (const [key, name, desc, icon] of GAME_LIST) {
    const card = grid.appendChild(el('article', 'game'));
    card.id = `game-${key}`;
    card.appendChild(el('span', 'icon', icon)).setAttribute('aria-hidden', 'true');
    card.appendChild(el('h3', '', name));
    card.appendChild(el('p', '', desc));
    const acts = card.appendChild(el('div', 'acts'));
    const go = acts.appendChild(el('a', 'act go', '바로 시작'));
    go.href = `play.html?game=${key}`;
    const rank = acts.appendChild(el('a', 'act', '순위'));
    rank.href = `ranks.html#${key}`;
    acts.appendChild(copyBtn('주소 복사', `play.html?game=${key}`));
  }
}

// ------------------------------------------------------------------ 실내
async function loadIndoor() {
  const grid = $('#indoor-grid');
  for (const [key, name, desc, icon] of INDOOR_LIST) {
    const card = grid.appendChild(el('article', 'game'));
    card.id = `indoor-${key}`;
    card.appendChild(el('span', 'icon', icon)).setAttribute('aria-hidden', 'true');
    card.appendChild(el('h3', '', name));
    card.appendChild(el('p', '', desc));
    const acts = card.appendChild(el('div', 'acts'));
    acts.appendChild(el('a', 'act go', '바로 들어가기')).href = `play.html?indoor=${key}`;
    acts.appendChild(copyBtn('주소 복사', `play.html?indoor=${key}`));
    // the library's floors: straight to one (the ground floor inside the main door, the others at the stairs)
    if (key === 'library') {
      const fl = card.appendChild(el('div', 'acts floors'));
      fl.appendChild(el('span', 'floors-k', '층으로 바로'));
      for (const [n, fname, fdesc] of LIB_FLOORS) {
        const a = fl.appendChild(el('a', 'act', `${n}층`));
        a.href = `play.html?indoor=library${n}`;
        a.title = `${fname}: ${fdesc}`;
      }
    }
  }
}

// ------------------------------------------------------------------ 게임 소개 · 자료 출처
async function loadAbout() { mountCredits($('#credits .credits-body')); }

// ------------------------------------------------------------------ 캐릭터 (people.html 과 같은 판)
async function loadPeople() {
  const box = $('#people-view');
  try { (await import('./people.js')).mountPeople(box, { prefix: '#people/', base: '#people' }); }
  catch { box.innerHTML = '<p class="status">캐릭터를 불러오지 못했어요.</p>'; }
}

route();
