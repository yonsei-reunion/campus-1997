// 새 소식은 DoltHub 의 표 releases 에만 있다(로컬에서 tools/news_db.mjs 로 씀). 첫 페이지(src/home.js), news.html, 게임 안의
// 새 소식 창(src/news.js)이 여기로 읽는다. 목록은 작은 칸만, 한 날짜의 내용은 그 날짜를 열 때 받는다.
//   releaseList()     날짜마다 { date, summary, categories, cover, cover_alt }, 새 날짜가 앞
//   releaseOne(date)  그 날짜의 { date, summary, groups } (없으면 null)
import { doltQuery } from './dolt.js';

const parse = (v, d) => { if (v == null || v === '') return d; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return d; } };

export async function releaseList(init) {
  const rows = await doltQuery('SELECT date, summary, categories, cover, cover_alt FROM releases ORDER BY date DESC', init);
  return rows.map((r) => ({ date: String(r.date), summary: parse(r.summary, []), categories: parse(r.categories, []), cover: r.cover || '', cover_alt: r.cover_alt || '' }));
}

export async function releaseOne(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const r = (await doltQuery(`SELECT date, summary, content FROM releases WHERE date = '${date}'`))[0];
  return r ? { date: String(r.date), summary: parse(r.summary, []), groups: parse(r.content, []) } : null;
}
