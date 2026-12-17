// Pictures of books without a word to read, for the interiors that have shelves of them (src/bookshop.js 오늘의 책,
// src/studenthall.js 슬기샘): the spines on a shelf and the covers of books laid flat.
import { canvas, rnd } from './indoorkit.js';

const PAL = [[226, 220, 200], [238, 234, 222], [214, 204, 178], [42, 54, 92], [150, 40, 36], [36, 70, 58], [24, 24, 28], [196, 160, 80],
  [120, 40, 60], [80, 104, 140], [230, 226, 214], [184, 88, 52], [96, 110, 84], [208, 196, 168], [60, 60, 70], [236, 236, 230]];

// books standing on the shelves: eight rows of spines, 2 m of shelf to a row; the case's back above them in shade
export const spines = (mob) => canvas(mob ? 1024 : 2048, mob ? 512 : 1024, (x, w, h) => {
  const r = rnd(19970304), rh = h / 8, pxm = w / 2.0;
  for (let row = 0; row < 8; row++) {
    const y0 = row * rh, g = x.createLinearGradient(0, y0, 0, y0 + rh);
    g.addColorStop(0, '#5e5e5a'); g.addColorStop(0.45, '#8c8c86'); g.addColorStop(1, '#a8a8a2');
    x.fillStyle = g; x.fillRect(0, y0, w, rh);
    let at = 0;
    while (at < w) {
      const bw = (0.011 + r() * r() * 0.032) * pxm;
      if (r() < 0.015) { at += bw * (2 + r() * 3); continue; }       // (a gap where a few were sold)
      // heights of a shelf of 0.35 m: most the common 22 cm, some smaller, a few big ones
      const t = r(), bh = rh * (t < 0.6 ? 0.64 + r() * 0.06 : t < 0.85 ? 0.56 + r() * 0.06 : 0.74 + r() * 0.12);
      const c = r() < 0.55 ? PAL[[0, 1, 2, 10, 13, 15][Math.floor(r() * 6)]] : PAL[Math.floor(r() * PAL.length)], k = 0.88 + r() * 0.18;
      const col = (q) => `rgb(${Math.min(255, q[0] * k) | 0},${Math.min(255, q[1] * k) | 0},${Math.min(255, q[2] * k) | 0})`;
      const yb = y0 + rh, yt = yb - bh;
      x.fillStyle = col(c); x.fillRect(at, yt, bw - 1, bh);
      // the spine's print (no letters to read): a band of colour on some, the title's characters stacked down it,
      // the author's smaller under them, the publisher's mark at the foot
      const light = c[0] + c[1] + c[2] > 420, ink = light ? 'rgba(46,44,52,0.55)' : 'rgba(238,232,214,0.6)';
      if (r() < 0.45) { const q = PAL[3 + Math.floor(r() * 9)]; x.fillStyle = `rgb(${q[0]},${q[1]},${q[2]})`; x.fillRect(at, yt + bh * (0.04 + r() * 0.1), bw - 1, bh * (0.08 + r() * 0.1)); }
      x.fillStyle = ink;
      const cw = Math.max(2, bw * 0.4), cx = at + (bw - cw) / 2, n = 3 + Math.floor(r() * 6);
      let y = yt + bh * 0.24;
      for (let i = 0; i < n && y < yb - bh * 0.3; i++) { x.fillRect(cx, y, cw, cw * 0.7); y += cw * 0.95; }
      y += cw * 0.8;
      for (let i = 0; i < 3 && y < yb - bh * 0.18; i++) { x.fillRect(cx + cw * 0.15, y, cw * 0.7, cw * 0.5); y += cw * 0.7; }
      x.fillRect(at + bw * 0.25, yb - bh * 0.09, bw * 0.5, bh * 0.04);
      x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(at + bw - 2, yt, 1, bh);
      x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(at, yt, 1, bh);
      at += bw;
    }
    const s = x.createLinearGradient(0, y0, 0, y0 + rh * 0.3);       // (the shade under the board over the row)
    s.addColorStop(0, 'rgba(0,0,0,0.42)'); s.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = s; x.fillRect(0, y0, w, rh * 0.3);
  }
});

// the tops of books laid flat: 4 x 4 covers, sz px a side
export const covers = (sz) => canvas(sz, sz, (x, w) => {
  const r = rnd(1996), c = w / 4;
  for (let i = 0; i < 16; i++) {
    const x0 = (i % 4) * c, y0 = Math.floor(i / 4) * c, q = PAL[Math.floor(r() * PAL.length)];
    x.fillStyle = `rgb(${q[0]},${q[1]},${q[2]})`; x.fillRect(x0, y0, c, c);
    const light = q[0] + q[1] + q[2] > 420;
    x.fillStyle = light ? 'rgba(40,40,50,0.8)' : 'rgba(240,236,224,0.85)';
    const k = Math.floor(r() * 3);
    if (k === 0) { x.fillRect(x0 + c * 0.15, y0 + c * 0.14, c * 0.7, c * 0.14); x.fillRect(x0 + c * 0.15, y0 + c * 0.34, c * 0.45, c * 0.06); }
    else if (k === 1) { x.fillRect(x0 + c * 0.12, y0 + c * 0.6, c * 0.76, c * 0.12); x.fillStyle = `rgba(${PAL[i][0]},${PAL[i][1]},${PAL[i][2]},0.9)`; x.fillRect(x0 + c * 0.12, y0 + c * 0.12, c * 0.76, c * 0.4); }
    else { x.fillRect(x0 + c * 0.42, y0 + c * 0.1, c * 0.12, c * 0.6); x.fillRect(x0 + c * 0.6, y0 + c * 0.1, c * 0.08, c * 0.4); }
    x.fillRect(x0 + c * 0.38, y0 + c * 0.86, c * 0.24, c * 0.04);
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.strokeRect(x0 + 0.5, y0 + 0.5, c - 1, c - 1);
  }
});
