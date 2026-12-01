// 새 소식: date-by-date release notes, opened from the title card and the pause menu. They live in DoltHub's table
// releases alone (src/releases.js; written with tools/news_db.mjs), the first page and news.html read the same.
// A red dot marks the buttons until the newest entry has been opened once (per browser).
import { $, safeGet, safeSet, versioned } from './util.js';
import { noteSection, dateLabel, summaryList } from './notes.js';
import { releaseList, releaseOne } from './releases.js';

export async function setupNews(onOpen = () => {}, onClose = () => {}) {
  let notes = [];
  // (behind the campus's own first files on the line: the dot and the panel can wait for them)
  try { notes = await releaseList({ priority: 'low' }); } catch { return; }
  if (!notes.length) return;
  const latest = notes[0].date;
  const dots = document.querySelectorAll('.newsbtn i');
  const mark = () => dots.forEach((d) => { d.hidden = safeGet('y97-news') === latest; });
  mark();
  const root = $('#news'), list = root.querySelector('.list');
  list.innerHTML = '';
  // the dates as a list (the date and its short summary), each opened by a press on it: the categories, items and
  // captures under it, asked for only then (one date's row of the table)
  for (const n of notes) {
    const sec = list.appendChild(document.createElement('section'));
    const det = sec.appendChild(document.createElement('details')), sum = det.appendChild(document.createElement('summary'));
    sum.appendChild(document.createElement('h3')).textContent = dateLabel(n.date);
    if (n.summary.length) sum.appendChild(summaryList(n.summary));
    det.addEventListener('toggle', async () => {
      if (!det.open || det.dataset.done) return;
      det.dataset.done = '1';
      const wait = det.appendChild(Object.assign(document.createElement('p'), { className: 'wait', textContent: '불러오는 중…' }));
      let one = null;
      try { one = await releaseOne(n.date); } catch { /* below */ }
      wait.remove();
      if (!one) { delete det.dataset.done; det.appendChild(Object.assign(document.createElement('p'), { className: 'wait', textContent: '불러오지 못했어요. 닫았다 다시 열어 보세요.' })); return; }
      det.querySelectorAll('.wait').forEach((w) => w.remove());
      det.append(...noteSection({ ...one, summary: [] }, { src: versioned }).querySelectorAll(':scope > .cat'));
    });
  }
  const close = () => { root.hidden = true; onClose(); };
  // (the buttons with the dot: other small buttons share the class for its look alone)
  [...dots].map((d) => d.parentElement).forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    b.blur();
    root.hidden = false;
    safeSet('y97-news', latest);
    mark();
    onOpen();
  }));
  root.querySelector('.close').addEventListener('click', close);
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  addEventListener('keydown', (e) => { if (!root.hidden && e.code === 'Escape') { e.stopImmediatePropagation(); close(); } }, true);
}
