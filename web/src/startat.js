// 지도에서 고른 자리의 주소. 첫 페이지의 「지도」 탭(src/maptab.js)이 만들고 게임(src/main.js 의 출발 창)이 읽는다. 가져오는 것 없음.
//   play.html?place=<이름>       출발할 곳(src/places.js)에 있는 곳: 그 목록이 세우는 자리(문 앞, 건물을 봄)에서
//   play.html?at=<x>,<y>[,<yaw>] 그 밖의 아무 자리: 캠퍼스 좌표(m), yaw 는 보는 쪽(Player.teleport 의 것. 없으면 게임이 정함)
const FAR = 2000;         // m: 이보다 먼 좌표는 잘못 적은 주소로 본다

export const placeUrl = (name) => `play.html?place=${encodeURIComponent(name)}`;
export const atUrl = (x, y, yaw = null) => `play.html?at=${[x, y].map((v) => +v.toFixed(1)).join(',')}${yaw === null ? '' : `,${+yaw.toFixed(2)}`}`;

// 「x,y」 · 「x,y,yaw」 → { x, y, yaw } (yaw 없으면 null), 아니면 null
export function parseAt(s) {
  const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(-?\d+(?:\.\d+)?))?$/.exec(s ?? '');
  if (!m) return null;
  const x = +m[1], y = +m[2];
  return Math.abs(x) > FAR || Math.abs(y) > FAR ? null : { x, y, yaw: m[3] === undefined ? null : +m[3] };
}
