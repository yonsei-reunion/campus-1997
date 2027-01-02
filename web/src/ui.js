// HUD, minimap, campus map with teleport, memory cards and the stamp collection.
import { hallsOf, hallDist, groundName } from './places.js';
import { $, safeGet, safeSet, versioned, sharedBlob } from './util.js';

const FOOT = new Set(['footway', 'path', 'steps', 'pedestrian']);
// trace a campus-frame polyline through the map projection P
function trace(x, pts, P) {
  x.beginPath();
  pts.forEach(([a, b], i) => { const [u, v] = P(a, b); i ? x.lineTo(u, v) : x.moveTo(u, v); });
}

// round marker: filled, and outlined when a stroke colour is given
function dot(x, u, v, r, fill, stroke = null, lineWidth = 0) {
  x.fillStyle = fill;
  x.beginPath(); x.arc(u, v, r, 0, 7); x.fill();
  if (stroke) { x.strokeStyle = stroke; x.lineWidth = lineWidth; x.stroke(); }
}

export class UI {
  constructor(campus, opts) {
    this.c = campus;
    this.opts = opts;           // {onTeleport(x,y), onClose()}
    this.collected = new Set(JSON.parse(safeGet('y97-stamps') || '[]'));
    this.cards = campus.landmarks;
    this.current = null;
    this.spots = campus.landmarks.filter((l) => l.r);          // landmarks with a memory spot on the ground
    // the named footprints, for the place names (places.js hallAt)
    this.halls = hallsOf(campus);
    this.start = null;          // { name, d }: the hall the walk set out from (setStart)
    this.minimap = $('#minimap');
    this.minimapCtx = this.minimap.getContext('2d');
    this.spotOf = () => null;   // a place's name → { x, y, yaw }: where its walker stands (main.js)
    this.mapCanvas = this._renderMap();
    // 무악학사 · 북문's roads are in no path of campus.json: drawn from the terrain's own map of the north once it is in
    // (a few seconds on, in an idle moment: the whole map drawn again is 20 ms of 2D
    // canvas, 0.15 s when it came in while the GPU still had the first scenes' work; the walk starts far south of it)
    this._north = null;
    if (campus.tsplat?.north) {
      sharedBlob(versioned('assets/textures/ground_splat_town.png')).then((b) => createImageBitmap(b)).then((img) => {
        this._north = () => {
          this._north = null;
          this.mapCanvas = this._renderMap(img);
        };
        setTimeout(() => (window.requestIdleCallback || setTimeout)(() => this._north?.()), 4000);
      }).catch(() => {});
    }
    $('#memory .close').onclick = () => this.closeMemory();
    $('#mapview .close').onclick = () => this.toggleMap(false);
    this.updateStamps();
  }

  // ---------------------------------------------------------------- base map (1 px = 0.6 m)
  // north: the terrain's map of the north patch (terrain.js uTSplat), or null before it has come
  _renderMap(north = null) {
    // (the splat's rectangle, down to 신촌 로터리 where the town's own map reaches it: tools/sinchon_rotary.py, and up
    // to 무악학사 where the north patch's does: tools/muak.py)
    const TS = this.c.tsplat, S = { ...this.c.splat };
    if (TS) S.y0 = Math.min(S.y0, -1060);
    if (TS?.north) S.y1 = Math.max(S.y1, TS.north[3]);
    if (TS?.east) S.x1 = Math.max(S.x1, TS.east[2]);       // (동문 둘레: tools/dongmun.py)
    if (TS?.west) S.x0 = Math.min(S.x0, TS.west[0]);       // (서문 밖 골목 · 성산로 서쪽: tools/seomunway97.py)
    const k = 1 / 0.6;
    const W = Math.round((S.x1 - S.x0) * k), H = Math.round((S.y1 - S.y0) * k);
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    const P = (px, py) => [(px - S.x0) * k, (S.y1 - py) * k];
    this.toMap = P;
    x.fillStyle = '#b5cf9a'; x.fillRect(0, 0, W, H);
    // the town south of the rails (정문 밖), its houses
    const T = this.c.town;
    if (T) {
      x.fillStyle = '#cfc9bd';
      x.fillRect(0, P(0, -470)[1], W, H);
      x.fillStyle = '#b9b2a6'; x.strokeStyle = '#968e82'; x.lineWidth = 1;
      const lms = T.landmarks || [], lmb = new Set(lms.map((d) => d.block));     // (신촌 로터리's corners: their outlines)
      T.blocks.forEach((b, i) => {
        if (b[6] <= 0 || lmb.has(i)) return;
        const [cx, cy, L, Wd, a] = b, c = Math.cos(a), sn = Math.sin(a);
        trace(x, [[-L / 2, -Wd / 2], [L / 2, -Wd / 2], [L / 2, Wd / 2], [-L / 2, Wd / 2]].map(([u, v]) => [cx + u * c - v * sn, cy + u * sn + v * c]), P);
        x.closePath(); x.fill(); x.stroke();
      });
      for (const d of lms) { trace(x, d.outline, P); x.closePath(); x.fill(); x.stroke(); }
    }
    // the north patch: R asphalt, G paving, B earth (255) or the woods' floor (170), the rest lawn. It lies beside the
    // town's map in the one texture (campus.json tsplat.atlas: its left edge, width and height, as fractions), its
    // top row the north edge
    // (and 동문 둘레's map beside it, tools/dongmun.py: tsplat.east, its fractions atlas[5 .. 7])
    // (and 서문 밖's under that one: tsplat.west, west_at its left and top edges, width and height)
    const patches = north && TS ? [[TS.north, TS.atlas?.slice(2, 5)], [TS.east, TS.atlas?.slice(5, 8)],
      [TS.west, TS.west_at && [TS.west_at[0], TS.west_at[2], TS.west_at[3], TS.west_at[1]]]].filter(([r, a]) => r && a?.length >= 3) : [];
    for (const [[nx0, ny0, nx1, ny1], A] of patches) {
      const w = Math.round((nx1 - nx0) * k), h = Math.round((ny1 - ny0) * k);
      const cv2 = document.createElement('canvas');
      cv2.width = w; cv2.height = h;
      // (read back on the CPU: a GPU canvas's getImageData waits for all the GPU's work, 0.2 – 0.35 s behind the first
      // scenes' shadow passes, where the drawing itself is a few ms)
      const g = cv2.getContext('2d', { willReadFrequently: true });
      g.drawImage(north, A[0] * north.width, (A[3] || 0) * north.height, A[1] * north.width, A[2] * north.height, 0, 0, w, h);
      const im = g.getImageData(0, 0, w, h), d = im.data;
      const put = (i, r, gg, b) => { d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; };
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 127) put(i, 0x8d, 0x90, 0x96);
        else if (d[i + 1] > 127) put(i, 0xef, 0xe6, 0xd4);
        else if (d[i + 2] > 212) put(i, 0xd9, 0xc3, 0x9b);
        else if (d[i + 2] > 85) put(i, 0x9d, 0xbb, 0x84);
        else d[i + 3] = 0;
      }
      g.putImageData(im, 0, 0);
      x.drawImage(cv2, ...P(nx0, ny1));
    }
    // paths & roads
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (const p of this.c.paths) {
      x.strokeStyle = FOOT.has(p.kind) ? '#efe6d4' : '#8d9096';
      x.lineWidth = Math.max(1.2, p.w * k);
      trace(x, p.pts, P);
      x.stroke();
    }
    const R = this.c.baekyangro;
    const eCurb = R.median + R.lane + R.curb, eVerge = eCurb + (R.verge || 0);
    trace(x, R.pts, P);
    x.strokeStyle = '#8fb576'; x.lineWidth = 2 * (eVerge + R.walk + (R.strip || 0)) * k; x.stroke();   // ginkgo strip
    x.strokeStyle = '#e8dccb'; x.lineWidth = 2 * (eVerge + R.walk) * k; x.stroke();                     // sidewalks
    x.strokeStyle = '#7fa868'; x.lineWidth = 2 * eVerge * k; x.stroke();                                // boxwood verges
    x.strokeStyle = '#6f737b'; x.lineWidth = 2 * (R.median + R.lane) * k; x.stroke();                    // carriageway
    // buildings
    for (const b of this.c.buildings) {
      const lm = b.style.startsWith('lm:');
      x.fillStyle = lm ? '#f4a259' : b.style === 'city' ? '#b9b2a6' : '#e9e4da';
      x.strokeStyle = lm ? '#9c4f17' : '#857d70';
      x.lineWidth = 1;
      trace(x, b.footprint, P);
      x.closePath(); x.fill(); x.stroke();
    }
    for (const h of T?.ssnorth97?.houses || []) {             // (성산로 북쪽, 동문회관 동쪽의 집 줄: tools/ssnorth97.py)
      const [cx, cy, L, Wd, a] = h.b, c = Math.cos(a), sn = Math.sin(a);
      x.fillStyle = '#b9b2a6'; x.strokeStyle = '#857d70';
      trace(x, [[-L / 2, -Wd / 2], [L / 2, -Wd / 2], [L / 2, Wd / 2], [-L / 2, Wd / 2]].map(([u, v]) => [cx + u * c - v * sn, cy + u * sn + v * c]), P);
      x.closePath(); x.fill(); x.stroke();
    }
    // amphitheater
    const A = this.c.amphitheater;
    const [ax, ay] = P(A.cx, A.cy);
    x.fillStyle = '#c7a97c';
    x.beginPath(); x.ellipse(ax, ay, (A.arena_rx + A.rows * A.row_d) * k, (A.arena_ry + A.rows * A.row_d) * k, -A.rot, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#d9c39b';
    x.beginPath(); x.ellipse(ax, ay, A.arena_rx * k, A.arena_ry * k, -A.rot, 0, Math.PI * 2); x.fill();
    // trees
    for (const t of this.c.trees) dot(x, ...P(t[1], t[2]), 2.2 * k * t[3], 'rgba(60,110,50,.45)');
    if (T?.island) dot(x, ...P(T.island.c[0], T.island.c[1]), T.island.r * k, '#7fa868');     // 신촌 로터리's island
    // (no names here: the minimap turns with the walker and writes them upright over it)
    return cv;
  }

  drawMinimap(px, py, yaw) {
    const cv = this.minimap, x = this.minimapCtx, map = this.mapCanvas;
    // (as it was last drawn: the walker standing still, the same map and stamps)
    const was = this._mini ||= {};
    if (was.map === map && was.got === this.collected.size && Math.abs(px - was.x) < 0.03 && Math.abs(py - was.y) < 0.03
      && Math.abs(yaw - was.yaw) < 0.002) return;
    was.map = map; was.got = this.collected.size; was.x = px; was.y = py; was.yaw = yaw;
    const W = cv.width, H = cv.height;
    x.save();
    x.clearRect(0, 0, W, H);
    x.beginPath(); x.arc(W / 2, H / 2, W / 2, 0, 7); x.clip();
    const [u, v] = this.toMap(px, py);
    x.translate(W / 2, H / 2);
    x.rotate(yaw);                         // heading-up
    // only the part of the ~2000 px base map that falls inside the round window (any rotation)
    const R = W / 2 + 2;
    const sx = Math.max(0, Math.floor(u - R)), sy = Math.max(0, Math.floor(v - R));
    const sw = Math.min(map.width, Math.ceil(u + R)) - sx, sh = Math.min(map.height, Math.ceil(v + R)) - sy;
    if (sw > 0 && sh > 0) x.drawImage(map, sx, sy, sw, sh, sx - u, sy - v, sw, sh);
    // landmark markers
    for (const l of this.spots) {
      const [a, b] = this.toMap(l.pos[0], l.pos[1]);
      dot(x, a - u, b - v, 6, this.collected.has(l.id) ? '#f2c230' : '#ffffff', '#143c8c', 2);
    }
    x.restore();
    // their names upright (heading-up turns the map, not the writing), each over its marker where it is in the window
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    x.save();
    x.beginPath(); x.arc(W / 2, H / 2, W / 2, 0, 7); x.clip();
    x.font = 'bold 14px "Noto Sans KR", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const put = [];
    for (const l of this.spots) {
      const [a, b] = this.toMap(l.pos[0], l.pos[1]), dx = a - u, dy = b - v;
      const X = W / 2 + dx * c - dy * sn, Y = H / 2 + dx * sn + dy * c;
      if (Math.hypot(X - W / 2, Y - H / 2) > W / 2 + 30) continue;
      const w = x.measureText(l.name).width + 10, r = [X - w / 2, Y - 29, X + w / 2, Y - 9];
      if (put.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue;     // (one over another: the first)
      put.push(r);
      x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(X - w / 2, Y - 29, w, 20);
      x.fillStyle = '#143c8c'; x.fillText(l.name, X, Y - 14);
    }
    x.restore();
    // player arrow (always up)
    x.fillStyle = '#e63946'; x.strokeStyle = '#fff'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(W / 2, H / 2 - 10); x.lineTo(W / 2 + 7, H / 2 + 8); x.lineTo(W / 2, H / 2 + 4); x.lineTo(W / 2 - 7, H / 2 + 8); x.closePath();
    x.fill(); x.stroke();
    // north marker
    x.fillStyle = '#fff'; x.font = 'bold 13px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('N', W / 2 + Math.sin(yaw) * (W / 2 - 12), H / 2 - Math.cos(yaw) * (H / 2 - 12));
  }

  // ---------------------------------------------------------------- big map
  // The whole of the game's ground (src/mapview.js, the first page's map too): fetched when it first opens. A press on a
  // name sets the walker down where the start list does (spotOf, main.js: before its door, facing it), a press on the
  // ground there; where no walk goes it says so and stays open. It opens on the part the walker is in
  toggleMap(show, px, py, yaw = 0) {
    const el = $('#mapview');
    if (show === undefined) show = el.hidden;
    el.hidden = !show;
    if (show) this._openMap(px, py, yaw);
    else this.opts.onClose();
    return show;
  }
  async _openMap(px, py, yaw) {
    try { this._big ??= await this._makeMap(); }
    catch (e) { console.error(e); $('#mapview .map-wait').textContent = '지도를 불러오지 못했어요. 새로 고친 뒤에 다시 열어 주세요.'; return; }
    const { map, VIEWS } = this._big;
    map.clear();
    map.setMe({ x: px, y: py, yaw });
    const at = ['campus', 'town', 'west', 'east', 'north'].find((k) => { const [, x0, y0, x1, y1] = VIEWS[k]; return px > x0 && px < x1 && py > y0 && py < y1; });
    if (at) map.view(at); else map.center(px, py, 1);
    $('#mapview canvas').focus({ preventScroll: true });
  }
  async _makeMap() {
    const { createMap, VIEWS } = await import('./mapview.js');
    const map = await createMap($('#mapview .map-box'), {
      me: true,
      mark: (p) => this.collected.has(p.id),
      over: (g, { toX, toY }) => {                 // 캠퍼스 쪽지 (memos.js): small sticky notes where they hang
        g.strokeStyle = 'rgba(40,40,40,.55)'; g.lineWidth = 1;
        for (const n of this.memos?.dots() || []) {
          const X = toX(n.x), Y = toY(n.y);
          g.fillStyle = n.color; g.fillRect(X - 4, Y - 4, 8, 8); g.strokeRect(X - 4, Y - 4, 8, 8);
        }
      },
      pick: (s) => {
        if (s.stuck) { this.toast(s.poi ? `${s.name}에는 걸어갈 수 없어요` : '그쪽으로는 걸어갈 수 없어요 · 흰 길이나 캠퍼스 안을 눌러 주세요', 3000); return; }
        const q = (s.poi && this.spotOf(s.name)) || s.spot;
        this.toggleMap(false);
        this.opts.onTeleport(q.x, q.y, q.yaw);
      },
    });
    return { map, VIEWS };
  }

  // ---------------------------------------------------------------- place / prompts
  // The hall the walk set out from (main.js, the title card's 출발할 곳; null: none, or a memory spot): till the walker
  // is 3 m further from its walls than at the start, the HUD names its front and no other memory spot is offered
  // (아펜젤러관's front is inside 언더우드관's memory ground). A place with no hall of that name holds nothing
  setStart(name, x, y) {
    const d = name ? hallDist(this.halls, name, x, y) : Infinity;
    this.start = Number.isFinite(d) ? { name, d: d + 3 } : null;
  }
  fromStart(px, py) {
    const s = this.start;
    if (s && !(hallDist(this.halls, s.name, px, py) <= s.d)) this.start = null;
    return this.start?.name ?? null;
  }
  nearestLandmark(px, py) {
    let best = null, bd = 1e9;
    for (const l of this.spots) {
      const d = Math.hypot(l.pos[0] - px, l.pos[1] - py);
      if (d < l.r && d < bd) { bd = d; best = l; }
    }
    const from = best && this.fromStart(px, py);
    return from && from !== best.name ? null : best;
  }
  placeName(px, py, onRoad) {
    const from = this.fromStart(px, py);
    if (from) return `${from} 앞`;
    const l = this.nearestLandmark(px, py);
    if (l) return l.name;
    return groundName(this.c, this.halls, px, py, onRoad);
  }
  setPlace(name) {
    const el = $('#place b');
    if (el.textContent !== name) el.textContent = name;
  }
  setPrompt(text) {
    const el = $('#prompt');
    if (!text) { el.hidden = true; return; }
    el.hidden = false;
    el.querySelector('span').textContent = text;
  }
  // On a phone the look up (player.js) drops the walker to the foot of the screen, where the prompt button sits. While
  // the button would cover the walker's body it slides off to the walker's side, or fades where there is no room beside
  // it (a phone held upright). box: the walker's body on screen (Player.screenBox)
  clearWalker(box) {
    const b = this.promptEl || (this.promptEl = $('#prompt'));
    let dx = 0, fade = false;
    if (!b.hidden) {
      const text = b.textContent;
      if (text !== this._cwText || innerWidth !== this._cwW || innerHeight !== this._cwH) {
        // where the button sits when it stays (centred by the CSS), and the HUD's side edges
        this._cwText = text; this._cwW = innerWidth; this._cwH = innerHeight;
        const w = b.offsetWidth;
        this._cwHome = [innerWidth / 2 - w / 2, b.offsetTop, innerWidth / 2 + w / 2, b.offsetTop + b.offsetHeight];
        this._cwEdge = [$('#place').getBoundingClientRect().left, $('#minimap').getBoundingClientRect().right];
      }
      const [l, t, r, bt] = this._cwHome, [e0, e1] = this._cwEdge, m = this._cwDx || this._cwFade ? 14 : 4, gap = 12;
      if (box[0] < r + m && box[2] > l - m && box[1] < bt + m && box[3] > t - m) {
        if (box[2] + gap + r - l <= e1) dx = box[2] + gap - l;            // to the walker's right (the stick is left)
        else if (box[0] - gap - (r - l) >= e0) dx = box[0] - gap - r;
        else fade = true;
      }
    }
    if (Math.abs(dx - (this._cwDx || 0)) > (dx && this._cwDx ? 8 : 0)) {
      this._cwDx = dx;
      b.style.setProperty('--dx', `${Math.round(dx)}px`);
    }
    if (fade !== !!this._cwFade) { this._cwFade = fade; b.classList.toggle('faded', fade); }
  }
  toast(text, ms = 2600) {
    const el = $('#toast');
    el.textContent = text; el.hidden = false;
    clearTimeout(this._tt);
    this._tt = setTimeout(() => (el.hidden = true), ms);
  }

  // ---------------------------------------------------------------- memory cards
  openMemory(l) {
    this.current = l;
    const root = $('#memory');
    root.classList.remove('paper');
    const ph = root.querySelector('.photos');
    ph.innerHTML = '';
    for (const src of l.photo || []) {
      const f = document.createElement('figure');
      if (/_pano\./.test(src)) f.classList.add('wide');      // two-page spread joined into one panorama
      const img = document.createElement('img');
      img.src = versioned('assets/' + src);
      img.alt = l.title;
      f.appendChild(img);
      ph.appendChild(f);
    }
    root.querySelector('.year').textContent = l.year;
    root.querySelector('h2').textContent = l.title;
    root.querySelector('p').textContent = l.text;
    const credit = root.querySelector('.credit');
    credit.textContent = l.credit || '사진출처: 연세대학교 기록관 · 연세동문회보 · 연세춘추 · 동문 제공';
    credit.hidden = !(l.photo && l.photo.length);
    const link = root.querySelector('.link');         // the article the card's photograph is from (campus.json link)
    link.hidden = !l.link;
    if (l.link) { link.href = l.link.href; link.textContent = `${l.link.text} ↗`; }
    root.hidden = false;
    if (!this.collected.has(l.id)) {
      this.collected.add(l.id);
      safeSet('y97-stamps', JSON.stringify([...this.collected]));
      this.updateStamps();
      setTimeout(() => this.toast(`추억 스탬프 획득! · ${l.name}`), 300);
    }
  }
  // a paper at the library's 신문열람대 (library.js PAPERS) in the memory card's frame: the cutting whole, no stamp
  openPaper(p) {
    this.current = null;
    const root = $('#memory');
    root.classList.add('paper');
    const ph = root.querySelector('.photos');
    ph.innerHTML = '';
    // (p.pages: several whole pages one under another, the library's book at a seat)
    for (const src of p.pages ?? [p.src]) {
      const f = document.createElement('figure'), img = document.createElement('img');
      if (p.page) f.classList.add('tall');                // (a whole page: full width, the card scrolls)
      img.src = versioned('assets/' + src);
      img.alt = p.title;
      img.onload = () => f.classList.toggle('tall', !!p.page || img.naturalHeight > img.naturalWidth * 2);
      f.appendChild(img);
      ph.appendChild(f);
    }
    root.querySelector('.year').textContent = p.year ?? `연세춘추 제${p.no}호 · ${p.date}`;
    root.querySelector('h2').textContent = p.title;
    root.querySelector('p').textContent = p.text;
    const credit = root.querySelector('.credit');
    if (p.credit) credit.textContent = p.credit;
    else {
      credit.textContent = `자료: 연세춘추 (${p.from ?? '연세대학교 도서관 디지털 컬렉션'}) · `;
      const all = document.createElement('a');
      all.href = 'chunchu1997.html'; all.target = '_blank'; all.rel = 'noopener'; all.textContent = '1997년 연세춘추 기사 목록';
      credit.append(all);
    }
    credit.hidden = false;
    const link = root.querySelector('.link');            // the page in the library's viewer
    link.hidden = !p.lib;
    if (p.lib) { link.href = `https://library.yonsei.ac.kr/search/media/imglist/YCC${p.lib}`; link.textContent = '도서관 원문 보기 ↗'; }
    root.hidden = false;
  }
  closeMemory() {
    $('#memory').hidden = true;
    this.current = null;
    this.opts.onClose();
  }
  get memoryOpen() { return !$('#memory').hidden; }
  get mapOpen() { return !$('#mapview').hidden; }
  updateStamps() {
    const total = this.cards.length;
    $('#stamps b').textContent = `${this.collected.size} / ${total}`;
    if (this.collected.size === total && total) this.toast('1997년의 추억을 모두 모았습니다! 🎓', 5000);
  }
}
