// 손으로 그려 거는 판 둘: 학생회관 앞 게시판(추억 카드 「그때 우리는」의 사진들)과 별관 서쪽 면의 한일은행 판
import * as THREE from 'three';
import { versioned, mulberry } from './util.js';
import { bankBoardOut } from './studenthall-gates.js';

// 학생회관 앞 게시판 with the 1997 photos pinned up (the memory spot whose card is 「그때 우리는」)
export function makeBoard(l, groundAt) {
  const g = new THREE.Group();
  g.userData.pin = () => Promise.resolve();
  if (!l) return g;
  const W = 1600, H = 900;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#6b5236'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#c9a877'; x.fillRect(30, 30, W - 60, H - 60);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const photos = (l.photo || []).map((p) => 'assets/' + p);
  const posters = [['대동제', '#c0392b'], ['총학생회', '#1d3f9a'], ['동아리 신입회원 모집', '#2e7d32'], ['아카라카 응원 연습', '#1d3f9a']];
  const rnd = mulberry(11);
  posters.forEach(([t, col], k) => {
    x.save();
    x.translate(120 + k * 360, 120 + (k % 2) * 380);
    x.rotate((rnd() - 0.5) * 0.08);
    x.fillStyle = '#f7f3e6'; x.fillRect(0, 0, 300, 220);
    x.fillStyle = col; x.font = 'bold 44px "Do Hyeon", sans-serif'; x.fillText(t, 20, 70);
    x.fillStyle = '#333'; x.font = '24px "Noto Sans KR", sans-serif';
    x.fillText('1997. 5. 대강당 앞', 20, 120); x.fillText('많은 참여 바랍니다', 20, 160);
    x.restore();
  });
  // The photos come down once the loading screen is over (0.8 MB the first scene does not show: the board stands
  // 400 m up 백양로) and are pinned up together, in the card's order: one upload of the canvas.
  g.userData.pin = () => Promise.all(photos.map((src) => new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.fetchPriority = 'low';
    img.src = versioned(src);
  }))).then((imgs) => {
    let k = 0;
    for (const img of imgs) {
      if (!img) continue;
      x.save();
      x.translate(160 + (k % 3) * 470, 300 + Math.floor(k / 3) * 300 - (k % 2) * 160);
      x.rotate((rnd() - 0.5) * 0.12);
      x.fillStyle = '#fff'; x.fillRect(-10, -10, 400, 290);
      x.drawImage(img, 0, 0, 380, 250);
      x.fillStyle = '#d33'; x.beginPath(); x.arc(190, -2, 9, 0, 7); x.fill();
      x.restore();
      k++;
    }
    if (k) tex.needsUpdate = true;
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.25, 0.12), [mat, mat, mat, mat, mat, new THREE.MeshStandardMaterial({ color: '#5a4a3a' })]);
  const h = groundAt(l.pos[0], l.pos[1]);
  board.position.set(l.pos[0], h + 1.85, -l.pos[1]);
  board.rotation.y = -Math.PI / 2 + 0.25;
  board.castShadow = true;
  g.add(board);
  const legGeo = new THREE.BoxGeometry(0.12, 3.0, 0.12), legMat = new THREE.MeshStandardMaterial({ color: '#4a3a2a' });
  for (const s of [-1.7, 1.7]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(s, -0.35, 0);
    board.add(leg);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 0.6), new THREE.MeshStandardMaterial({ color: '#2f4f3f' }));
  roof.position.set(0, 1.25, 0.15);
  board.add(roof);
  return g;
}

// 한일은행 연세지점's board on the annex's west face. reference/1997_학생회관.jpg has a board with a red mark at its left end
// low before the lights of that face's south end bay (its words too small to read); the bank was on that floor (고증
// 3.3.3; its door inside only), and a bank's board hung there still in 2008. Its place and size: 고증 4.5.4 「별관의 벽」
// null without the annex. small: a phone's canvas
export function makeBankBoard(campus, small) {
  const b = campus.buildings.find((q) => q.name === '학생회관 별관');
  if (!b) return null;
  const [sw, , , nw] = b.footprint, len = Math.hypot(nw[0] - sw[0], nw[1] - sw[1]), t = [(nw[0] - sw[0]) / len, (nw[1] - sw[1]) / len], n = [-t[1], t[0]];      // (n: outwards, west)
  const c = document.createElement('canvas');
  c.width = small ? 480 : 960; c.height = c.width * 4 / 15;
  const tex = new THREE.CanvasTexture(c), draw = () => { bankBoardOut(c.getContext('2d'), c.width, c.height); tex.needsUpdate = true; };
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  draw();
  document.fonts?.load('800 64px "Noto Sans KR"', '한일은행').then(draw).catch(() => {});
  const W = 1.9, H = W * 4 / 15, s = 0.3 + W / 2, edge = new THREE.MeshStandardMaterial({ color: '#cfcec4', roughness: 0.6 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.12), [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), edge]);
  board.name = 'union_bank_board';
  board.position.set(sw[0] + t[0] * s + n[0] * 0.09, b.base + 0.95, -(sw[1] + t[1] * s + n[1] * 0.09));
  board.rotation.y = Math.atan2(n[0], -n[1]);
  return board;
}
