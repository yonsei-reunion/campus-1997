// 첫 페이지(index.html)의 「지도」 탭: 지도(src/mapview.js)에서 고른 곳의 카드를 띄우고, 「여기서 걷기 시작」으로 게임을 그
// 자리에서 연다. 출발할 곳의 목록(src/places.js)에 있는 이름은 play.html?place=<이름>(문 앞에서), 그 밖의 자리는
// ?at=<x>,<y>(src/startat.js). 주소: #map/<이름> · #map/<x>,<y> (고른 곳)
import { createMap, KINDS } from './mapview.js';
import { INDOOR_LIST } from './games.js';
import { placeUrl, atUrl, parseAt } from './startat.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export async function mountMap(root, { copyBtn }) {
  const box = root.querySelector('.map-box'), info = el('div', 'map-card');
  info.setAttribute('role', 'status');
  const [map, cards] = await Promise.all([createMap(box, { pick: show }), import('virtual:memory-cards').then((m) => m.default).catch(() => [])]);
  box.appendChild(info).hidden = true;
  let key = null;                   // 고른 곳의 주소(#map/ 뒤)

  function show(s) {
    const { x, y, yaw } = s.spot ?? {}, url = s.poi?.listed ? placeUrl(s.name) : s.stuck ? null : atUrl(x, y, yaw);
    const card = s.poi?.id && cards.find((c) => c.id === s.poi.id), indoor = s.poi?.indoor && INDOOR_LIST.find(([k]) => k === s.poi.indoor);
    key = s.poi ? s.name : s.stuck ? null : `${x.toFixed(1)},${y.toFixed(1)}`;
    info.hidden = false;
    info.textContent = '';
    if (card?.shot) { const im = info.appendChild(el('img', 'map-shot')); im.src = card.shot; im.alt = ''; }
    const body = info.appendChild(el('div', 'map-body'));
    body.appendChild(el('h3', '', s.name));
    if (s.poi || !s.stuck) body.appendChild(el('p', 'map-kind', s.poi ? KINDS[s.kind][2] : '지도에서 누른 자리'));
    if (s.stuck) body.appendChild(el('p', 'map-note', s.poi ? '게임에서는 여기까지 걸어갈 수 없어요.' : '게임에서는 이쪽으로 걸어갈 수 없어요. 흰 길이나 캠퍼스 안을 눌러 보세요.'));
    else if (s.moved) body.appendChild(el('p', 'map-note', '가장 가까운 길로 옮겼어요.'));
    const acts = body.appendChild(el('div', 'acts'));
    if (url) acts.appendChild(el('a', 'act go walk', '여기서 걷기 시작')).href = url;
    if (indoor) acts.appendChild(el('a', 'act', '안으로 들어가기')).href = `play.html?indoor=${indoor[0]}`;
    if (card) acts.appendChild(el('a', 'act', '추억 카드')).href = `#cards/${card.id}`;
    if (url) acts.appendChild(copyBtn('주소 복사', url));
    const x0 = info.appendChild(el('button', 'map-close', '✕'));
    x0.type = 'button'; x0.setAttribute('aria-label', '닫기');
    x0.addEventListener('click', clear);
    if (!root.hidden) history.replaceState(null, '', key ? `#map/${encodeURIComponent(key)}` : '#map');
  }
  function clear() {
    key = null; info.hidden = true; map.clear();
    if (location.hash.startsWith('#map/')) history.replaceState(null, '', '#map');
  }
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !info.hidden && e.target.tagName !== 'INPUT') clear(); });

  return {
    open(sub) {
      if (!sub) { if (!info.hidden) clear(); return; }
      if (sub === key) return;
      const p = map.pois.find((q) => q.name === sub), a = p ? null : parseAt(sub);
      if (!p && !a) { history.replaceState(null, '', '#map'); return; }
      const [x, y] = p ? p.pos : [a.x, a.y];
      map.center(x, y);
      if (p) map.pickName(sub); else map.pickAt(x, y);
    },
  };
}
