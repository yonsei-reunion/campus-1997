// 오늘의 책's notice boards for notes (the form of src/memos.js siteBoards: the face's middle, width, height, yaw, name).
// A module of its own without three or css, so the tests read it (test/books97.test.js). reference/고증/4.10.12.2
// 오늘의 책's two boards (door: doors.js bookshopDoor; the shop's frame as src/bookshop.js: u along the front from the
// house's east end westwards, v inwards from the front's outer face, h over the floor, 0.12 m over the alley):
// - the 「MEMO」 board behind the wide pane, read from the alley (the front's picture, tools/make_textures.py lane13:
//   0.225 - 0.365 of the opening 3.62 - 7.83 m, its cork under the word from 1.18 to 1.64 m): a note put from the
//   alley goes on the glass before it (the street's note: zone 0)
// - the cork board on the wall by the door inside (bookshop.js room: the east wall, v 0.45 - 1.15 m, h 1.1 - 1.75 m):
//   a note put from inside goes on it (the shop's note: zone 5)
// zone: where the walker must be to pin a note on it (memos.inside: 0 the streets, 5 inside the shop)
export function onulBoards(door) {
  if (!door?.front) return [];
  const { a, t, n } = door.front, z = door.z + 0.12;
  const at = (u, v) => [a[0] + t[0] * u - n[0] * v, a[1] + t[1] * u - n[1] * v];
  const [mx, my] = at(3.62 + 0.295 * (7.83 - 3.62), 0.08), [cx, cy] = at(3.47, 0.8);     // (the glass is 0.08 m in: blender/lane13.py)
  return [
    { x: mx, y: my, z: z + 1.41, w: 0.59, h: 0.46, yaw: Math.atan2(n[0], n[1]), name: '오늘의 책 메모판', zone: 0 },
    { x: cx, y: cy, z: z + 1.425, w: 0.7, h: 0.65, yaw: Math.atan2(t[0], t[1]), name: '오늘의 책 메모판', zone: 5 },
  ];
}
