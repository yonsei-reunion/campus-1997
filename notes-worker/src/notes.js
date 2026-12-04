// 쪽지 한 장의 규칙: 받은 값을 다듬고 검사해 표 notes 에 넣을 문장을 만든다(index.js 의 POST /).
// 아무 SQL 이나 받지 않고, 값은 여기서 범위를 보고 싼다.
import { sqlString as lit } from './dolthub.js';
import { cleanText } from './text.js';

export const COLORS = new Set(['yellow', 'pink', 'mint', 'blue', 'orange']);
export const KINDS = new Set(['wall', 'stake']);
export const SEASONS = new Set(['spring', 'summer', 'september', 'autumn']);
export const MAX_TEXT = 100, MAX_NAME = 12, MAX_PLACE = 40;

const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);

// 받은 쪽지 → 표 notes 에 넣을 칸들(id · created_at 빼고) 또는 { error }. 모르는 색 · 종류 · 계절은 기본값으로
export function noteRow(body) {
  const text = cleanText(body.text, MAX_TEXT, true), name = cleanText(body.name ?? '', MAX_NAME), place = cleanText(body.place ?? '', MAX_PLACE);
  if (!text) return { error: text === null ? `쪽지는 ${MAX_TEXT}자까지 쓸 수 있어요` : '빈 쪽지예요' };
  if (name === null) return { error: `이름은 ${MAX_NAME}자까지예요` };
  const x = num(body.x, -3000, 3000), y = num(body.y, -3000, 3000), z = num(body.z, -100, 400), yaw = num(body.yaw, -10, 10);
  if (x === null || y === null || z === null || yaw === null) return { error: '붙일 자리가 이상해요' };
  return {
    text, name, place: place || '', x, y, z, yaw,
    color: COLORS.has(body.color) ? body.color : 'yellow',
    kind: KINDS.has(body.kind) ? body.kind : 'wall',
    season: SEASONS.has(body.season) ? body.season : '',
  };
}

export const insertNote = (id, r, at) => 'INSERT INTO notes (id, text, name, color, x, y, z, yaw, kind, place, season, created_at) VALUES ('
  + [lit(id), lit(r.text), lit(r.name), lit(r.color), r.x.toFixed(3), r.y.toFixed(3), r.z.toFixed(3), r.yaw.toFixed(4), lit(r.kind), lit(r.place), lit(r.season), lit(at)].join(', ') + ')';

