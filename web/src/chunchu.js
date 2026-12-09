// 1997년 연세춘추 기사 목록(chunchu1997.html, tools/chunchu97_page.py 가 만든 정적 페이지): 글꼴 · 모양과 찾기 칸.
// 찾기는 제목 · 기자에 낱말이 모두 든 기사만 남기고, 남은 기사가 없는 호는 숨긴다.
import '@fontsource/jua/400.css';
import '@fontsource/hahmlet/800.css';
import './home.css';
import './ranks.css';
import './chunchu.css';

const q = document.getElementById('cc-q'), n = document.getElementById('cc-n');
const issues = [...document.querySelectorAll('.cc-issue')];
const rows = issues.flatMap((s) => [...s.querySelectorAll('li')].map((li) => ({ s, li, t: li.textContent.toLowerCase() })));
const run = () => {
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const r of rows) {
    const ok = words.every((w) => r.t.includes(w));
    r.li.hidden = !ok;
    if (ok) shown++;
  }
  for (const s of issues) s.hidden = !s.querySelector('li:not([hidden])');
  n.textContent = words.length ? `${shown.toLocaleString()}건` : '';
};
q.addEventListener('input', run);
const init = new URLSearchParams(location.search).get('q');
if (init) { q.value = init; run(); }
