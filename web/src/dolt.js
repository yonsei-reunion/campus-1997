// DoltHub benelog/yonsei-1997 의 공개 읽기(토큰 없이, 브라우저에서 바로)와 쪽지의 작은 도우미. 첫 페이지(src/home.js)와
// news.html 이 게임 없이 읽을 수 있게 가져오는 것이 없다. 쓰기는 notes-worker(쪽지) · tools/news_db.mjs(새 소식, 로컬에서).
export const READ = 'https://www.dolthub.com/api/v1alpha1/benelog/yonsei-1997/main';

// SQL 의 글 값: 작은따옴표로 싸고, 역슬래시와 작은따옴표를 겹쳐 씀(MySQL 방식). 쪽지 · 순위의 Worker 와
// tools/news_db.mjs 도 이것을 쓴다
export const sqlString = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;

// DoltHub 읽기 API 의 답이 줄을 담았는지(RowLimit: 한도까지 자른 줄도 줄이다)
export const rowsOk = (j) => j?.query_execution_status === 'Success' || j?.query_execution_status === 'RowLimit';

// SQL 한 문장 → 줄들. 실패하면 던진다
export async function doltQuery(sql, init = {}) {
  const r = await fetch(`${READ}?q=${encodeURIComponent(sql)}`, { cache: 'no-store', ...init });
  const j = await r.json().catch(() => null);
  if (!rowsOk(j)) throw new Error(j?.query_execution_message || `DoltHub ${r.status}`);
  return j.rows || [];
}

// 쪽지 종이의 색
export const COLORS = { yellow: '#ffef7a', pink: '#ffbdd3', mint: '#bdf0d9', blue: '#bfdcff', orange: '#ffd08f' };

// created_at(UTC, 'YYYY-MM-DD hh:mm:ss') → 「방금」 · 「3분 전」 · 「11월 2일」
const at = (s) => new Date(String(s).replace(' ', 'T') + 'Z');
export function ago(s) {
  const d = at(s), sec = (Date.now() - d) / 1000;
  if (!(sec >= 0)) return '';
  if (sec < 60) return '방금';
  if (sec < 3600) return `${Math.floor(sec / 60)}분 전`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}시간 전`;
  if (sec < 7 * 86400) return `${Math.floor(sec / 86400)}일 전`;
  const y = d.getFullYear() !== new Date().getFullYear() ? `${d.getFullYear()}년 ` : '';
  return `${y}${d.getMonth() + 1}월 ${d.getDate()}일`;
}
