// 첫 페이지(index.html)의 「테이프」 탭: 게임의 태림레코드에서 파는 가요 · 팝 테이프(data/tapes.json)를 갈래 · 앨범별로 바로 듣는다.
// 게임에서는 사야 카세트 플레이어(src/tapes.js Cassette)로 듣지만, 여기서는 사지 않고 앨범을 누르면 곧 튼다.
// - 소리: 게임과 같은 YouTube 공식 플레이어(IFrame API), 같은 곡별 영상. 퍼 가기를 막은 곡(y)은 건너뛰고 「YouTube ↗」
//   링크를 달고, 다른 녹음으로 트는 곡은 그 말(n)을 적고, 여러 곡이 든 영상은 그 곡의 시작 초(o)부터 튼다
// - 앨범 순서대로 A면 → B면, 마지막 곡이 끝나면 멈춘다. 플레이어는 YouTube 의 규칙대로 가리지 않고 200 × 200 px 로 보인다
// - 주소: #tapes/<앨범 id>(그 앨범을 열어 둠. 누른 때만 곧 틂). 다른 탭으로 가면 멈춘다
import { loadTapes, coverUrl, ytApi, ink, mmss, esc, ytUrl, GENRES } from './tapes.js';

export async function mountTapes(root) {
  const $ = (s) => root.querySelector(s);
  const tapes = await loadTapes();
  $('#tape-count').textContent = tapes.length ? `${tapes.length}장` : '';
  const grid = $('#tape-grid'), now = $('#tape-now');
  if (!tapes.length) { grid.innerHTML = '<p class="status">테이프 목록을 불러오지 못했어요.</p>'; return { open() {}, stop() {} }; }

  const tile = (t) => {
    const [bg, fg] = ink(t.id);
    const art = t.c ? `<img src="${coverUrl(t, 240)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
    return `<a class="tape-tile" href="#tapes/${t.id}" data-id="${t.id}" style="--bg:${bg};--fg:${fg}">
      <span class="art">${art}<i>${esc(t.artist)}<br>${esc(t.album)}</i></span>
      <b>${esc(t.artist)}</b><span class="sub">${esc(t.album)}</span><small>${esc(t.no)} · ${esc(t.released.replace('-', '. '))}</small></a>`;
  };
  grid.innerHTML = GENRES.map(([g, name]) => {
    const list = tapes.filter((t) => (t.g ?? '') === g);
    return list.length ? `<h3 class="tape-sec">${name} <small>${list.length}장</small></h3>${list.map(tile).join('')}` : '';
  }).join('');

  let tape = null, list = [], k = -1, yt = null, want = false, chk = 0;
  const cur = () => list[k];
  const msg = (text) => { $('.tn-msg').textContent = text || ''; };
  const setWant = (v) => { want = v; $('.tn-play').textContent = v ? '❚❚' : '▶'; $('.tn-play').setAttribute('aria-label', v ? '멈춤' : '재생'); };

  async function ensure() {
    if (yt) return;
    const YT = await ytApi();
    await new Promise((res) => {
      yt = new YT.Player($('#tape-yt'), {
        width: 200, height: 200, host: 'https://www.youtube-nocookie.com',
        playerVars: { playsinline: 1, rel: 0, iv_load_policy: 3 },
        events: {
          onReady: res,
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.ENDED) step(1, true);
            else if (e.data === YT.PlayerState.PLAYING) { setWant(true); msg(''); }
            else if (e.data === YT.PlayerState.PAUSED) setWant(false);
          },
          // 101 · 150: 퍼 간 플레이어에서 막힌 곡, 100: 없어진 영상 → 표시하고 다음 곡
          onError: () => { const t = cur(); if (t) { t.y = 1; draw(); } msg(`「${t?.t ?? '이 곡'}」은 YouTube 에서만 들을 수 있어 넘어가요`); if (want) step(1, true); },
        },
      });
    });
  }
  // i 번째 곡부터(막힌 곡이면 dir 쪽의 다음 곡) 불러 틀거나(play) 불러만 둠
  async function load(i, dir = 1, play = want) {
    while (i >= 0 && i < list.length && list[i].y) i += dir;
    if (i < 0 || i >= list.length) {                       // 앨범 끝: 멈추고 처음 곡으로
      if (dir > 0 && k >= 0) { setWant(false); yt?.stopVideo?.(); msg('앨범이 끝났어요'); }
      k = list.findIndex((t) => !t.y); show(); return;
    }
    k = i; show();
    try { await ensure(); } catch { msg('YouTube 플레이어를 불러오지 못했어요'); return; }
    const q = { videoId: list[k].v, startSeconds: list[k].o || 0 };
    if (play) {
      yt.loadVideoById(q); setWant(true);
      clearTimeout(chk);
      chk = setTimeout(() => { const s = yt.getPlayerState?.(); if (want && (s === -1 || s === 5)) { setWant(false); msg('▶ 단추를 눌러 틀어요'); } }, 4000);
    } else yt.cueVideoById(q);
  }
  const step = (d, play = want) => load(k + d, d, play);
  function draw() {
    const rows = (side) => `<div><b>${side.toUpperCase()}면</b><ol>${list.map((x, i) => [x, i]).filter(([x]) => x.side === side).map(([x, i]) =>
      `<li data-i="${i}"${x.y ? ' class="yt"' : ''}><button type="button"${x.y ? ' disabled' : ''}><span>${esc(x.t)}</span>${x.n ? `<small>${esc(x.n)}</small>` : ''}</button>${x.y ? `<a href="${ytUrl(x.v)}" target="_blank" rel="noopener">YouTube ↗</a>` : `<i>${mmss(x.s)}</i>`}</li>`).join('')}</ol></div>`;
    $('.tn-list').innerHTML = rows('a') + rows('b');
    show();
  }
  function show() {
    for (const li of root.querySelectorAll('.tn-list li')) li.classList.toggle('now', +li.dataset.i === k);
    const t = cur();
    $('.tn-track').textContent = t ? `${t.side.toUpperCase()}면 ${t.n0} · ${t.t}${t.n ? ` (${t.n})` : ''}` : '';
  }
  setInterval(() => {
    const t = cur();
    if (!yt || !t || now.hidden) return;
    const el = Math.max(0, (yt.getCurrentTime?.() ?? 0) - (t.o || 0));
    $('.tn-fill').style.width = `${Math.min(100, (el / t.s) * 100)}%`;
    $('.tn-time').textContent = `${mmss(el)} / ${mmss(t.s)}`;
  }, 500);

  $('.tn-play').addEventListener('click', async () => {
    if (!tape) return;
    if (want) { yt?.pauseVideo(); setWant(false); return; }
    const d = yt?.getVideoData?.(), t = cur();
    if (t && d?.video_id === t.v && yt.getPlayerState() !== 5) { yt.playVideo(); setWant(true); } else load(Math.max(k, 0), 1, true);
  });
  $('.tn-next').addEventListener('click', () => step(1));
  $('.tn-prev').addEventListener('click', () => {
    const t = cur();
    if (t && yt && (yt.getCurrentTime?.() ?? 0) > (t.o || 0) + 3) yt.seekTo(t.o || 0, true);
    else if (k > 0) step(-1);
  });
  $('.tn-list').addEventListener('click', (e) => {
    const b = e.target.closest('li[data-i] button');
    if (b) load(+b.closest('li').dataset.i, 1, true);
  });
  grid.addEventListener('click', (e) => {
    const a = e.target.closest('.tape-tile');
    if (!a) return;
    e.preventDefault();
    if (location.hash !== `#tapes/${a.dataset.id}`) history.pushState(null, '', `#tapes/${a.dataset.id}`);
    open(a.dataset.id, true);
  });

  // 앨범을 연다(play: 누른 때, 첫 곡부터 곧 틂). id 가 없으면 열린 앨범을 그대로 둠
  function open(id, play = false) {
    const t = tapes.find((q) => q.id === id);
    if (!t) return;
    for (const a of grid.querySelectorAll('.tape-tile')) a.classList.toggle('on', a.dataset.id === id);
    if (t !== tape) {
      tape = t;
      list = [...t.a.map((x, i) => ({ ...x, side: 'a', n0: i + 1 })), ...t.b.map((x, i) => ({ ...x, side: 'b', n0: i + 1 }))];
      k = -1;
      const [bg, fg] = ink(t.id);
      const head = $('.tn-head');
      head.style.setProperty('--bg', bg); head.style.setProperty('--fg', fg);
      head.innerHTML = `${t.c ? `<img src="${coverUrl(t, 160)}" alt="${esc(t.artist)} 「${esc(t.album)}」 표지" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
        <div><b>${esc(t.artist)}</b><span>${esc(t.album)}</span><small>${esc(t.no)} · ${esc(t.released.replace('-', '. '))} · ${t.a.length + t.b.length}곡</small></div>`;
      now.hidden = false;
      msg('');
      draw();
      load(0, 1, play);
    } else if (play && !want) load(Math.max(k, 0), 1, true);
    const bar = document.querySelector('.tabs');
    const top = now.getBoundingClientRect().top + scrollY - (bar?.offsetHeight ?? 0) - 8;
    if (play && Math.abs(scrollY - top) > 40) scrollTo({ top, behavior: 'smooth' });
  }
  return { open, stop() { if (want) { yt?.pauseVideo(); setWant(false); } } };
}
