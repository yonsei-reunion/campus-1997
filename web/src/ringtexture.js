// 미니 게임의 목표 둘레에 서는 빛기둥(원통)의 그림: 바닥에서 밝고 위로 갈수록 사라지는 흰색. 색은 재질이 준다.
import * as THREE from 'three';

// foot: 바닥의 진하기, knee: 높이의 이만큼에서 mid 로 떨어지고 거기서부터 꼭대기까지 0 으로
export function ringTexture({ foot = 0.95, knee = 0.15, mid = 0.5 } = {}) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 64;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, `rgba(255,255,255,${foot})`);
  gr.addColorStop(knee, `rgba(255,255,255,${mid})`);
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
