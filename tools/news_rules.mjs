// 새 소식 한 날짜의 형식과 규칙(.claude/skills/news/SKILL.md 「규칙」). tools/news_db.mjs 가 읽고 쓰기 전에 이것으로 다듬고 점검한다.
// 콘솔 · 파일 · DoltHub 를 건드리지 않는다(그림 파일이 있는지는 exists 로 받음): web/test/news-rules.test.js 가 시험한다.
//
// 한 날짜: { _base?, date, summary: [...], groups: [{ category, items, images? }] }
//   items: 글 | { text, items: [...] }(묶는 항목, 세 단계까지)     images: [{ src: 'assets/news/…', alt }]

export const ORDER = ['사람', '건물', '땅 · 정원', '백양로', '시설', '추억 카드', '화면 · 조작', '걷기 · 충돌', '성능', '자료'];
export const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const SUMMARY_MAX = 100;     // 글자, 요약 모두 합쳐
const SUMMARY_ITEMS = [2, 5];
const MAX_DEPTH = 3;
const MAX_COMMAS = 3;

// ------------------------------------------------------------------ the file's shape
// keys back in the file's order (DoltHub's JSON comes back with its keys sorted)
const item = (it) => (typeof it === 'string' ? it : { text: it.text ?? '', items: (it.items || []).map(item) });
export const tidy = (e) => ({
  ...(e._base !== undefined ? { _base: e._base } : {}),
  date: e.date,
  summary: [].concat(e.summary || []),
  groups: (e.groups || []).map((g) => ({
    category: g.category, items: (g.items || []).map(item),
    ...(g.images?.length ? { images: g.images.map((im) => ({ src: im.src, alt: im.alt ?? '' })) } : {}),
  })),
});

// two-space JSON, the summary and each picture on one line (as the old releases.json was written)
export function show(e) {
  const keep = [];
  const mark = (v) => `@@keep${keep.push(v) - 1}@@`;
  const t = tidy(e);
  t.summary = mark(t.summary);
  for (const g of t.groups) if (g.images) g.images = g.images.map(mark);
  return JSON.stringify(t, null, 2).replace(/"@@keep(\d+)@@"/g, (_, i) => {
    const v = keep[+i];
    return Array.isArray(v) ? JSON.stringify(v).replace(/","/g, '", "') : `{ "src": ${JSON.stringify(v.src)}, "alt": ${JSON.stringify(v.alt)} }`;
  }) + '\n';
}

// groups cut into runs of about `limit` base64 bytes: a statement over ~64 KB is cut off by DoltHub's front
export function parts(groups, limit = 30_000) {
  const out = [[]];
  let size = 0;
  for (const g of groups) {
    const n = Buffer.byteLength(JSON.stringify(g)) * 4 / 3;
    if (size + n > limit && out.at(-1).length) { out.push([]); size = 0; }
    out.at(-1).push(g);
    size += n;
  }
  return out;
}

// ------------------------------------------------------------------ rules
// → { bad: [...] (틀림: 쓰지 않음), note: [...] (볼 것), summary: { items, chars, text } | null }
// exists(src): the picture web/public/<src> is there
export function checkEntry(e, { exists = () => true } = {}) {
  const bad = [], note = [];
  if (!DATE.test(e.date || '')) bad.push(`날짜가 YYYY-MM-DD 가 아님: ${e.date}`);
  for (const k of Object.keys(e)) if (!['_base', 'date', 'summary', 'groups'].includes(k)) bad.push(`모르는 키 ${k}${k === 'title' ? ' (title 은 쓰지 않음)' : ''}`);

  let summary = null;
  const s = e.summary;
  if (!Array.isArray(s) || !s.length) bad.push('summary 가 목록이 아님');
  else {
    const chars = s.reduce((a, x) => a + [...String(x)].length, 0);
    summary = { items: s.length, chars, text: s.join(' / ') };
    if (chars > SUMMARY_MAX) bad.push(`요약 ${chars}자 (${SUMMARY_MAX}자 안쪽으로)`);
    if (s.length < SUMMARY_ITEMS[0] || s.length > SUMMARY_ITEMS[1]) note.push(`요약 항목 ${s.length}개 (두세 개, 많아야 다섯)`);
  }

  const groups = Array.isArray(e.groups) ? e.groups : (bad.push('groups 가 목록이 아님'), []);
  const cats = groups.map((g) => g.category);
  for (const c of cats) if (!ORDER.includes(c)) bad.push(`없는 카테고리 「${c}」`);
  const known = cats.filter((c) => ORDER.includes(c));
  if (new Set(known).size !== known.length) bad.push('같은 카테고리가 두 번');
  if (known.join() !== [...known].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).join()) bad.push(`카테고리 순서 ${known.join(' → ')}`);

  const items = (tag, list, depth = 1) => {
    if (depth > MAX_DEPTH) bad.push(`${tag}: 하위 목록이 세 단계를 넘음`);
    for (const it of list || []) {
      const text = typeof it === 'string' ? it : String(it.text ?? '');
      if (typeof it !== 'string') {
        if (Object.keys(it).some((k) => k !== 'text' && k !== 'items') || !it.items?.length) bad.push(`${tag}: 묶는 항목은 text 와 items 만: ${text.slice(0, 30)}`);
        items(tag, it.items, depth + 1);
      }
      const end = text.trim(), commas = (text.match(/,/g) || []).length;
      if (/(다|요)\.?$/.test(end) || end.endsWith('.')) note.push(`${tag}: 명사형으로 끝나지 않음: …${end.slice(-24)}`);
      if (commas > MAX_COMMAS) note.push(`${tag}: 쉼표 ${commas}개 (하위 목록으로 나눌지): ${text.slice(0, 30)}…`);
      if (/#\d/.test(text)) note.push(`${tag}: 이슈 번호: ${text.slice(0, 40)}…`);
    }
  };
  for (const g of groups) {
    const tag = `「${g.category}」`;
    for (const k of Object.keys(g)) if (!['category', 'items', 'images'].includes(k)) bad.push(`${tag}: 모르는 키 ${k}`);
    if (!g.items?.length) bad.push(`${tag}: 항목이 없음`);
    items(tag, g.items);
    for (const im of g.images || []) {
      const src = String(im.src || '');
      if (!src.startsWith('assets/news/')) bad.push(`${tag}: 그림이 assets/news/ 밖: ${src}`);
      else if (!exists(src)) bad.push(`${tag}: 그림 파일 없음: ${src}`);
      if (!String(im.alt || '').trim()) bad.push(`${tag}: 캡션(alt) 없음: ${src}`);
    }
  }
  return { bad, note, summary };
}
