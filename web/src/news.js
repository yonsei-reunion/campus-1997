// 새 소식: date-by-date release notes from data/releases.json, opened from the title card and the pause menu.
// (The first page, index.html, shows the same notes from DoltHub's copy: src/releases.js.)
// A red dot marks the buttons until the newest entry has been opened once (per browser).
import { $, safeGet, safeSet, versioned } from './util.js';
import { noteSection } from './notes.js';

export async function setupNews(onOpen = () => {}, onClose = () => {}) {
  let notes = [];
  // (behind the campus's own first files on the line: the dot and the panel can wait for them)
  try { notes = await fetch(versioned('data/releases.json'), { priority: 'low' }).then((r) => r.json()); } catch { return; }
  if (!notes.length) return;
  const latest = notes[0].date;
  const dots = document.querySelectorAll('.newsbtn i');
  const mark = () => dots.forEach((d) => { d.hidden = safeGet('y97-news') === latest; });
  mark();
  const root = $('#news'), list = root.querySelector('.list');
  list.innerHTML = '';
  // the dates as a list (the date and its short summary), each opened by a press on it: the categories, items and
  // captures under it (their pictures come only then: lazy images in a shut <details> are not fetched)
  for (const n of notes) {
    const sec = list.appendChild(noteSection(n, { src: versioned }));
    const det = document.createElement('details'), sum = document.createElement('summary');
    for (const c of [...sec.children]) if (c.tagName === 'H3' || c.classList.contains('summary')) sum.appendChild(c);
    det.append(sum, ...sec.children);
    sec.appendChild(det);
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
