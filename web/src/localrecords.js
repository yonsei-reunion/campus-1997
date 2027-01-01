// 이 브라우저에 남기는 미니 게임 기록(localStorage): 읽기 · 더하기 · 순위. 게임마다 열쇠 · 순서 · 남기는 개수만 준다.
// three 를 읽지 않는다(npm test: test/localrecords.test.js). 기록 하나는 { at(ms), … } 이고 순서가 읽는 값이 모두 수여야 한다.
//   const { records, addRecord } = recordList({ key, max, order: byScore });     한 줄로 쌓는 게임
//   const { records, addRecord } = recordBook({ key, max, order: byTime });      코스 · 시간표 · 곡마다 따로(첫 인자가 그 id)
// addRecord 는 { rank(1 부터), total } 을 돌려준다.
function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
function write(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* (저장을 막은 브라우저) */ } }

// order: [견주는 함수, 그것이 읽는 값들]. 같으면 먼저 한 판이 앞
export const byScore = [(a, b) => b.score - a.score || a.at - b.at, ['score']];
export const byTime = [(a, b) => a.time - b.time || a.at - b.at, ['time']];
export const byLateThenTime = [(a, b) => a.late - b.late || a.time - b.time || a.at - b.at, ['time', 'late']];

const sorted = (list, [cmp, fields]) => (Array.isArray(list) ? list : []).filter((r) => r && fields.every((f) => Number.isFinite(r[f]))).sort(cmp);
const placed = (list, rec) => ({ rank: list.indexOf(rec) + 1, total: list.length });

export function recordList({ key, max, order }) {
  const records = () => sorted(read(key), order);
  const addRecord = (rec) => {
    const list = [...records(), rec].sort(order[0]);
    write(key, list.slice(0, max));
    return placed(list, rec);
  };
  return { records, addRecord };
}

// tidy(all): what else to throw away when a record is written (지난날의 시간표)
export function recordBook({ key, max, order, tidy = null }) {
  const all = () => { const v = read(key); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
  const records = (id) => sorted(all()[id], order);
  const addRecord = (id, rec) => {
    const book = all(), list = [...records(id), rec].sort(order[0]);
    book[id] = list.slice(0, max);
    tidy?.(book);
    write(key, book);
    return placed(list, rec);
  };
  return { records, addRecord };
}

// 「12/31」
export const day = (ms) => { const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()}`; };
