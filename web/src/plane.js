// 캠퍼스 평면의 셈. three 를 읽지 않는다.
import { clamp } from './num.js';

// (x, y) 가 다각형 p([[x, y], …]) 안인가
export function pointInPoly(x, y, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function polylineLength(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

// closest point to (x, y) on the segment a-b: [qx, qy, distance]
export function closestOnSegment(x, y, ax, ay, bx, by) {
  const ex = bx - ax, ey = by - ay;
  const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
  const qx = ax + ex * t, qy = ay + ey * t;
  return [qx, qy, Math.hypot(x - qx, y - qy)];
}
