// 새 소식을 DoltHub 의 표 releases 에서 읽는다(tools/releases_dolt.mjs 가 data/releases.json 을 옮겨 둠). DoltHub 가
// 안 되면 data/releases.json 을 읽는다. 첫 페이지(src/home.js)와 news.html 이 쓴다(게임 안의 창은 releases.json 그대로).
//   releaseList()     날짜마다 { date, summary, categories, cover, cover_alt }, 새 날짜가 앞
//   releaseOne(date)  그 날짜의 { date, summary, groups } (없으면 null)
import { doltQuery } from './dolt.js';

const parse = (v, d) => { if (v == null || v === '') return d; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return d; } };

let local = null;
const fromJson = () => (local ??= fetch('data/releases.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }));
const brief = (n) => {
  const img = (n.groups || []).flatMap((g) => g.images || [])[0];
  return { date: n.date, summary: [].concat(n.summary || []), categories: (n.groups || []).map((g) => g.category), cover: img?.src || '', cover_alt: img?.alt || '' };
};

export async function releaseList() {
  try {
    const rows = await doltQuery('SELECT date, summary, categories, cover, cover_alt FROM releases ORDER BY date DESC');
    if (!rows.length) throw new Error('empty');
    return rows.map((r) => ({ date: String(r.date), summary: parse(r.summary, []), categories: parse(r.categories, []), cover: r.cover || '', cover_alt: r.cover_alt || '' }));
  } catch {
    return (await fromJson()).map(brief);
  }
}

export async function releaseOne(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  try {
    const r = (await doltQuery(`SELECT date, summary, content FROM releases WHERE date = '${date}'`))[0];
    if (r) return { date: String(r.date), summary: parse(r.summary, []), groups: parse(r.content, []) };
  } catch { /* the file below */ }
  try { return (await fromJson()).find((n) => n.date === date) || null; } catch { return null; }
}
