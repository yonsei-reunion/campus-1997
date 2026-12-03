// 디카 (the HUD's 「사진 찍기」, P): the walker stops where they stand and looks through a digital camera. The view
// is the walker's eyes (their body hidden); a drag or the arrow keys look round, the wheel, a pinch, Z / X or the
// ＋ － buttons zoom (28 - 105 mm, as a 35 mm camera's lens), the frame turns upright (R), a rule-of-thirds grid (G)
// and the orange date stamp of the season ('97 5 21, T) come and go. Space, Enter or the shutter button takes the
// frame as it is drawn: the game's own canvas, cut to the viewfinder's frame right after the frame is drawn
// (afterDraw: the canvas keeps no copy of its picture past that task), stamped, made a JPEG. The photos of this visit
// stay in the page (not saved anywhere): the thumbnail opens them one by one to download, share or throw away.
// Esc or P puts the camera away; the walker then faces where the camera last looked.

import { clamp, wrapAngle } from './util.js';
import './digicam.css';

const F_MIN = 28, F_MAX = 105, F0 = 35;      // mm, a 35 mm camera's lens (a 3.75 x zoom, as the digital cameras of the day)
const SIDE_S = 24, SIDE_L = 36;              // mm: the 35 mm frame's short and long sides (the photo is 4:3: cut from it)
const PITCH = 1.35;                          // rad: as far up or down as the camera tips
const TURN = 1.0;                            // rad / s: the arrow keys at 35 mm (slower zoomed in)
const KEEP = 40;                             // photos kept in the page (the oldest go)
const DEG = 180 / Math.PI;

// the season's date stamp ('97 5 21) as a file name's 19970521
const fileDate = (d) => {
  const [y, m, day] = d.replace("'", '').split(/\s+/).map(Number);
  return `${1900 + y}${String(m).padStart(2, '0')}${String(day).padStart(2, '0')}`;
};

export class DigiCam {
  // canOpen(): the walk is free for it (no game, card or map); place(x, y): the place's name; date(): the season's
  // stamp; onOpen / onClose: the walk stops and goes on; keys(e): a key the camera leaves to the game (seasons, film)
  constructor({ player, camera, canvas, sound, toast, canOpen, place, date, onOpen, onClose, keys }) {
    Object.assign(this, { player, camera, canvas, sound, toast, canOpen, place, date, onOpen, onClose, passKey: keys });
    this.on = false;
    this.photos = [];                // { url, blob, name, w, h }
    this.shown = -1;                 // the photo open in the review (-1: none)
    this.f = F0;
    this.tall = false;
    this.grid = false;
    this.stamp = true;
    this.yaw = 0; this.pitch = 0;
    this.want = false;               // a shot to take after the next frame is drawn
    this.count = 0;
    this.ptrs = new Map();
    this.held = new Set();
    this.rect = { x: 0, y: 0, w: 1, h: 1 };
    addEventListener('keydown', (e) => this.onKey(e));
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    addEventListener('resize', () => { if (this.on) this.layout(); });
  }

  get reviewing() { return this.shown >= 0; }

  // ---------------------------------------------------------------- the camera's page parts (made on first use)
  build() {
    if (this.root) return;
    const root = this.root = document.createElement('div');
    root.id = 'digicam';
    root.hidden = true;
    root.innerHTML = `
      <i class="dc-safe"></i>
      <div class="dc-frame">
        <div class="dc-grid"></div>
        <i class="dc-c tl"></i><i class="dc-c tr"></i><i class="dc-c bl"></i><i class="dc-c br"></i>
        <div class="dc-focus"></div>
        <div class="dc-top"><span class="dc-rec">● 디카</span><span class="dc-place"></span><span class="dc-count"></span></div>
        <div class="dc-zoom"><b></b><span class="dc-bar"><i></i></span></div>
        <div class="dc-stamp"></div>
        <div class="dc-flash"></div>
      </div>
      <div class="dc-ctl">
        <button type="button" class="dc-shutter" title="찍기 (Space · Enter)" aria-label="찍기"><span></span></button>
        <button type="button" class="dc-thumb" title="찍은 사진 보기 · 내려받기" aria-label="찍은 사진 보기" hidden><img alt="" /><b></b></button>
        <div class="dc-zoombtns">
          <button type="button" data-act="in" title="당겨 찍기 (X · 휠)" aria-label="당겨 찍기">＋</button>
          <button type="button" data-act="out" title="넓게 찍기 (Z · 휠)" aria-label="넓게 찍기">－</button>
        </div>
        <button type="button" data-act="tall" title="가로 · 세로 사진 (R)">세로</button>
        <button type="button" data-act="grid" title="삼분할 격자 (G)">격자</button>
        <button type="button" data-act="stamp" title="날짜 찍기 (T)">날짜</button>
        <button type="button" data-act="close" class="dc-close" title="카메라 넣기 (Esc · P)">닫기</button>
      </div>
      <p class="dc-keys"><span class="pc-only">끌기 · 방향키로 둘러보기 · 휠 · Z X 로 줌 · <kbd>Space</kbd> 찍기 · <kbd>Esc</kbd> 닫기</span><span class="touch-only">끌어서 둘러보고 두 손가락으로 줌</span></p>
      <div class="dc-review" hidden>
        <figure><img alt="찍은 사진" /><figcaption></figcaption></figure>
        <div class="dc-rbtns">
          <button type="button" data-act="prev" aria-label="이전 사진">◀</button>
          <a class="dc-down" download>내려받기</a>
          <button type="button" data-act="share" hidden>보내기</button>
          <button type="button" data-act="del">지우기</button>
          <button type="button" data-act="next" aria-label="다음 사진">▶</button>
          <button type="button" data-act="back" class="dc-back">계속 찍기</button>
        </div>
        <p class="dc-note">찍은 사진은 이 페이지에만 있어요 · 내려받지 않으면 페이지를 닫을 때 사라져요</p>
      </div>`;
    document.body.appendChild(root);
    const $ = (s) => root.querySelector(s);
    this.el = {
      safe: $('.dc-safe'), frame: $('.dc-frame'), place: $('.dc-place'), count: $('.dc-count'), zoom: $('.dc-zoom b'), bar: $('.dc-bar i'),
      stamp: $('.dc-stamp'), flash: $('.dc-flash'), thumb: $('.dc-thumb'), thumbImg: $('.dc-thumb img'), thumbN: $('.dc-thumb b'),
      review: $('.dc-review'), rimg: $('.dc-review img'), rcap: $('.dc-review figcaption'), down: $('.dc-down'),
      share: $('[data-act=share]'), tall: $('[data-act=tall]'), grid: $('[data-act=grid]'), stampBtn: $('[data-act=stamp]'),
    };
    // buttons
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      e.stopPropagation();
      b.blur();
      if (b.classList.contains('dc-shutter')) this.shoot();
      else if (b.classList.contains('dc-thumb')) this.review(this.photos.length - 1);
      else this.act(b.dataset.act);
    });
    // the zoom buttons zoom while held
    for (const b of root.querySelectorAll('[data-act=in], [data-act=out]')) {
      const dir = b.dataset.act === 'in' ? 1 : -1;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.zoomHold = dir; this.zoomBy(dir > 0 ? 1.06 : 1 / 1.06); });
      for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, () => { this.zoomHold = 0; });
    }
    // looking round: a drag anywhere but the buttons; two fingers zoom
    root.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a, .dc-review')) return;
      e.preventDefault();
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.pinch = this.ptrs.size === 2 ? this.spread() : 0;
      try { root.setPointerCapture(e.pointerId); } catch { /* gone already */ }
    });
    root.addEventListener('pointermove', (e) => {
      const p = this.ptrs.get(e.pointerId);
      if (!p) return;
      if (this.ptrs.size === 2) {
        p.x = e.clientX; p.y = e.clientY;
        const s = this.spread();
        if (this.pinch > 10 && s > 10) this.zoomBy(s / this.pinch);
        this.pinch = s;
        return;
      }
      // (the finer the narrower the lens: the frame's picture moves with the finger at any zoom)
      const k = this.radPerPx();
      this.yaw -= (e.clientX - p.x) * k;
      this.pitch = clamp(this.pitch - (e.clientY - p.y) * k, -PITCH, PITCH);
      p.x = e.clientX; p.y = e.clientY;
    });
    const up = (e) => { if (this.ptrs.delete(e.pointerId)) this.pinch = 0; };
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    root.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.reviewing) return;
      this.zoomBy(e.deltaY < 0 ? 1.08 : 1 / 1.08);
    }, { passive: false });
    if (!navigator.canShare) this.el.share.remove();
  }

  spread() {
    const [a, b] = [...this.ptrs.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  // ---------------------------------------------------------------- open / close
  toggle() { if (this.on) this.close(); else this.open(); }

  open() {
    if (this.on) return;
    if (!this.canOpen()) return;
    this.build();
    const pl = this.player, cam = this.camera;
    this.on = true;
    this.onOpen?.();
    pl.speed = 0;
    // the camera starts the way the view looked, level
    const d = cam.getWorldDirection(cam.position.clone());
    this.yaw = Math.atan2(d.x, d.z);
    this.pitch = 0;
    this.fov0 = cam.fov;
    this.fpT0 = pl.cam.fpT;
    pl.hideBody = true;
    this.root.hidden = false;
    document.body.classList.add('digicam');
    this.el.place.textContent = this.place(pl.x, pl.y);
    this.el.stamp.textContent = this.date();
    this.sync();
    this.layout();
    this.update(0);
  }

  close() {
    if (!this.on) return;
    if (this.reviewing) this.closeReview();
    const pl = this.player, cam = this.camera;
    this.on = false;
    this.want = false;
    this.ptrs.clear();
    this.held.clear();
    this.zoomHold = 0;
    this.root.hidden = true;
    document.body.classList.remove('digicam');
    cam.fov = this.fov0;
    cam.updateProjectionMatrix();
    // the walker turns to where the camera looked; the view goes on from the eyes (first person) or comes back out
    // behind them
    pl.camOverride = null;
    pl.hideBody = false;
    pl.heading = this.yaw;
    pl.actor.holder.rotation.y = this.yaw;
    pl.cam.orbit = 0;
    pl.cam.lift = 0;
    pl.cam.eyeY = null;
    if (pl.fpv) pl.cam.fp = 1;
    pl.cam.fpT = this.fpT0;
    this.onClose?.();
  }

  // ---------------------------------------------------------------- the viewfinder
  // the frame: the largest 4:3 (or 3:4) box beside the buttons (a column on the right; a row under it on a tall screen)
  layout() {
    const W = innerWidth, H = innerHeight, upright = H > W * 1.05;
    // (the safe area's insets: a probe padded by them, since the custom properties hold env() unresolved)
    const cs = getComputedStyle(this.el.safe), px = (v) => parseFloat(v) || 0;
    const st = px(cs.paddingTop), sb = px(cs.paddingBottom), sl = px(cs.paddingLeft), sr = px(cs.paddingRight);
    this.root.classList.toggle('upright', upright);
    const a = this.tall ? 3 / 4 : 4 / 3, m = 14;
    let x0 = sl + m, y0 = st + m, x1 = W - sr - m, y1 = H - sb - m;
    if (upright) y1 -= 132; else x1 -= 96;
    const aw = x1 - x0, ah = y1 - y0;
    const w = Math.min(aw, ah * a), h = w / a;
    const r = this.rect = { x: x0 + (aw - w) / 2, y: y0 + (ah - h) / 2, w, h };
    Object.assign(this.el.frame.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${w}px`, height: `${h}px` });
    this.el.frame.style.setProperty('--fs', `${Math.max(14, Math.round(Math.min(w, h) * 0.05))}px`);
  }

  // the camera's vertical field for the lens f: the frame's upright side (24 mm, upright 36) seen through f mm,
  // spread over the whole screen (the frame is a part of it)
  fov() {
    const side = this.tall ? SIDE_L : SIDE_S;
    const t = (side / 2) / this.f / (this.rect.h / innerHeight);
    return 2 * Math.atan(t) * DEG;
  }
  radPerPx() { return (Math.tan(this.camera.fov / DEG / 2) * 2 / innerHeight) * 1.1; }

  zoomBy(k) { this.f = clamp(this.f * k, F_MIN, F_MAX); this.sync(); }

  sync() {
    const e = this.el;
    e.zoom.textContent = `${Math.round(this.f)} mm`;
    e.bar.style.width = `${(100 * Math.log(this.f / F_MIN)) / Math.log(F_MAX / F_MIN)}%`;
    e.frame.classList.toggle('grid', this.grid);
    e.frame.classList.toggle('stamped', this.stamp);
    e.tall.textContent = this.tall ? '가로' : '세로';
    e.grid.classList.toggle('on', this.grid);
    e.stampBtn.classList.toggle('on', this.stamp);
    const n = this.photos.length;
    e.count.textContent = n ? `${n}장` : '';
    e.thumb.hidden = !n;
    if (n) { e.thumbImg.src = this.photos[n - 1].url; e.thumbN.textContent = n; }
  }

  act(what) {
    switch (what) {
      case 'in': case 'out': break;          // (pointerdown: zoomBy)
      case 'tall': this.tall = !this.tall; this.layout(); this.sync(); break;
      case 'grid': this.grid = !this.grid; this.sync(); break;
      case 'stamp': this.stamp = !this.stamp; this.sync(); break;
      case 'close': this.close(); break;
      case 'prev': this.review(this.shown - 1); break;
      case 'next': this.review(this.shown + 1); break;
      case 'del': this.remove(); break;
      case 'share': this.share(); break;
      case 'back': this.closeReview(); break;
      default:
    }
  }

  // (the camera's listener comes before main.js's: a key it takes goes no further, so the Esc that puts it away does
  // not also open the menu)
  onKey(e) {
    if (e.code === 'KeyP' && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
      if (this.on) { e.preventDefault(); e.stopImmediatePropagation(); this.close(); return; }
      if (this.canOpen()) { e.preventDefault(); e.stopImmediatePropagation(); this.open(); }
      return;
    }
    if (!this.on) return;
    e.stopImmediatePropagation();
    if (/Arrow|Space|Page(Up|Down)/.test(e.code)) e.preventDefault();
    if (this.reviewing) {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') this.closeReview();
      else if (e.code === 'ArrowLeft') this.review(this.shown - 1);
      else if (e.code === 'ArrowRight') this.review(this.shown + 1);
      else if (e.code === 'Delete' || e.code === 'Backspace') this.remove();
      return;
    }
    this.held.add(e.code);
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'Enter') this.shoot();
    else if (e.code === 'Escape') this.close();
    else if (e.code === 'KeyR') this.act('tall');
    else if (e.code === 'KeyG') this.act('grid');
    else if (e.code === 'KeyT') this.act('stamp');
    else this.passKey?.(e);
  }

  // every frame, before the walker's update: the view from the eyes, the way the camera looks
  update(dt) {
    if (!this.on) return;
    const pl = this.player, cam = this.camera, k = this.held;
    if (!this.reviewing && dt) {
      const turn = TURN * (this.camera.fov / 66) * dt;
      const l = k.has('ArrowLeft') || k.has('KeyA'), r = k.has('ArrowRight') || k.has('KeyD');
      const u = k.has('ArrowUp') || k.has('KeyW') || k.has('PageUp'), d = k.has('ArrowDown') || k.has('KeyS') || k.has('PageDown');
      this.yaw += (l - r) * turn;
      this.pitch = clamp(this.pitch + (u - d) * turn, -PITCH, PITCH);
      const z = (k.has('KeyX') || k.has('Equal') || k.has('NumpadAdd') ? 1 : 0) - (k.has('KeyZ') || k.has('Minus') || k.has('NumpadSubtract') ? 1 : 0)
        || this.zoomHold || 0;
      if (z) this.zoomBy(Math.exp(z * 0.9 * dt));
    }
    this.yaw = wrapAngle(this.yaw);
    const date = this.date();          // (the season changed with 1 - 4: the stamp shown goes with it)
    if (this.el.stamp.textContent !== date) this.el.stamp.textContent = date;
    pl.speed = 0;
    const p = pl.pos, eyeY = p.y + pl.eyeH;
    const cp = Math.cos(this.pitch), dir = [Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp];
    // (a hand's width ahead of the eyes: the hair and the face's front out of the near plane)
    const o = pl.camOverride ||= { pos: cam.position.clone(), look: cam.position.clone(), k: 1 };
    o.pos.set(p.x + dir[0] * 0.12, eyeY, p.z + dir[2] * 0.12);
    o.look.set(o.pos.x + dir[0] * 10, o.pos.y + dir[1] * 10, o.pos.z + dir[2] * 10);
    o.k = 1;
    const fov = this.fov();
    if (Math.abs(cam.fov - fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  // ---------------------------------------------------------------- the shot
  shoot() {
    if (!this.on || this.reviewing || this.want) return;
    this.want = true;
    this.sound?.shutter();
    const f = this.el.flash;
    f.classList.remove('go');
    void f.offsetWidth;
    f.classList.add('go');
  }

  // right after the frame is drawn (main.js frame): the canvas's picture inside the viewfinder, to a JPEG
  afterDraw() {
    if (!this.want) return;
    this.want = false;
    const c = this.canvas, b = c.getBoundingClientRect(), r = this.rect;
    const sx = c.width / b.width, sy = c.height / b.height;
    const x = Math.max(0, Math.round((r.x - b.left) * sx)), y = Math.max(0, Math.round((r.y - b.top) * sy));
    const w = Math.min(c.width - x, Math.round(r.w * sx)), h = Math.min(c.height - y, Math.round(r.h * sy));
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const g = out.getContext('2d');
    g.drawImage(c, x, y, w, h, 0, 0, w, h);
    if (this.stamp) drawStamp(g, w, h, this.date());
    const place = this.place(this.player.x, this.player.y), date = this.date();
    const n = ++this.count;
    const name = `신촌1997_${fileDate(date)}_${place.replace(/[\s·/\\:*?"<>|]+/g, '')}_${String(n).padStart(2, '0')}.jpg`;
    out.toBlob((blob) => {
      if (!blob) { this.toast('사진을 만들지 못했어요'); return; }
      this.photos.push({ url: URL.createObjectURL(blob), blob, name, w, h, place, date, f: Math.round(this.f) });
      while (this.photos.length > KEEP) URL.revokeObjectURL(this.photos.shift().url);
      this.sync();
      const t = this.el.thumb;
      t.classList.remove('pop');
      void t.offsetWidth;
      t.classList.add('pop');
    }, 'image/jpeg', 0.92);
  }

  // ---------------------------------------------------------------- the photos taken
  review(i) {
    const n = this.photos.length;
    if (!n) { this.closeReview(); return; }
    i = (i + n) % n;
    this.shown = i;
    const p = this.photos[i], e = this.el;
    e.review.hidden = false;
    this.root.classList.add('reviewing');
    e.rimg.src = p.url;
    e.rcap.textContent = `${i + 1} / ${n} · ${p.place} · ${p.f} mm · ${p.w} × ${p.h}`;
    e.down.href = p.url;
    e.down.download = p.name;
    for (const s of ['[data-act=prev]', '[data-act=next]']) this.root.querySelector(s).disabled = n < 2;
  }

  closeReview() {
    this.shown = -1;
    if (!this.el) return;
    this.el.review.hidden = true;
    this.root.classList.remove('reviewing');
  }

  remove() {
    if (!this.reviewing) return;
    const [p] = this.photos.splice(this.shown, 1);
    URL.revokeObjectURL(p.url);
    this.sync();
    if (this.photos.length) this.review(Math.min(this.shown, this.photos.length - 1));
    else this.closeReview();
  }

  async share() {
    const p = this.photos[this.shown];
    if (!p) return;
    const file = new File([p.blob], p.name, { type: 'image/jpeg' });
    if (!navigator.canShare?.({ files: [file] })) { this.toast('이 브라우저에서는 보낼 수 없어요 · 내려받기를 눌러요'); return; }
    try { await navigator.share({ files: [file], title: '신촌 캠퍼스 1997' }); } catch { /* cancelled */ }
  }
}

// the date in the corner, as the cameras of the day printed it: orange seven-segment-like figures with a glow
function drawStamp(g, w, h, text) {
  const s = Math.max(14, Math.round(Math.min(w, h) * 0.05));
  g.save();
  g.font = `700 ${s}px "DSEG7 Classic", "Courier New", ui-monospace, monospace`;
  g.textAlign = 'right';
  g.textBaseline = 'alphabetic';
  const x = w - s * 1.1, y = h - s * 0.9;
  g.shadowColor = 'rgba(255, 120, 20, .85)';
  g.shadowBlur = s * 0.35;
  g.fillStyle = '#ffa12e';
  g.fillText(text, x, y);
  g.shadowBlur = 0;
  g.fillStyle = '#ffb44f';
  g.fillText(text, x, y);
  g.restore();
}
