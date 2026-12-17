// 새 소식 한 날짜의 형식 · 규칙(tools/news_rules.mjs: .claude/skills/news/SKILL.md 「규칙」).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { checkEntry, tidy, show, parts, ORDER } from '../../tools/news_rules.mjs';

const good = () => ({
  _base: '2026-12-05 00:00:00',
  date: '2026-12-05',
  summary: ['큰 변화 하나', '큰 변화 둘'],
  groups: [
    { category: '건물', items: ['짧은 항목', { text: '묶는 항목', items: ['벽: 붉은 벽돌', '현관: 다섯 단 → 열여섯 단'] }],
      images: [{ src: 'assets/news/01_a.jpg', alt: '캡션' }] },
    { category: '성능', items: ['로딩 34 → 27 MB'] },
  ],
});

describe('checkEntry', () => {
  test('규칙에 맞는 날짜', () => {
    const r = checkEntry(good());
    assert.deepEqual(r.bad, []);
    assert.deepEqual(r.note, []);
    assert.deepEqual(r.summary, { items: 2, chars: 13, text: '큰 변화 하나 / 큰 변화 둘' });
  });

  test('틀림: 쓰지 않음', () => {
    const cases = [
      [{ date: '2026-12-5' }, '날짜가 YYYY-MM-DD 가 아님: 2026-12-5'],
      [{ title: '제목' }, '모르는 키 title (title 은 쓰지 않음)'],
      [{ summary: [] }, 'summary 가 목록이 아님'],
      [{ summary: ['가'.repeat(60), '나'.repeat(41)] }, '요약 101자 (100자 안쪽으로)'],
      [{ groups: [{ category: '날씨', items: ['x'] }] }, '없는 카테고리 「날씨」'],
      [{ groups: [{ category: '성능', items: ['x'] }, { category: '건물', items: ['y'] }] }, '카테고리 순서 성능 → 건물'],
      [{ groups: [{ category: '건물', items: ['x'] }, { category: '건물', items: ['y'] }] }, '같은 카테고리가 두 번'],
      [{ groups: [{ category: '건물', items: [] }] }, '「건물」: 항목이 없음'],
      [{ groups: [{ category: '건물', items: [{ text: '묶음', items: [] }] }] }, '「건물」: 묶는 항목은 text 와 items 만: 묶음'],
      [{ groups: [{ category: '건물', items: ['x'], images: [{ src: 'docs/a.jpg', alt: 'a' }] }] }, '「건물」: 그림이 assets/news/ 밖: docs/a.jpg'],
      [{ groups: [{ category: '건물', items: ['x'], images: [{ src: 'assets/news/a.jpg', alt: ' ' }] }] }, '「건물」: 캡션(alt) 없음: assets/news/a.jpg'],
    ];
    for (const [patch, why] of cases) assert.ok(checkEntry({ ...good(), ...patch }).bad.includes(why), why);
  });

  test('세 단계를 넘는 하위 목록', () => {
    const deep = { text: '1', items: [{ text: '2', items: [{ text: '3', items: ['4'] }] }] };
    assert.ok(checkEntry({ ...good(), groups: [{ category: '건물', items: [deep] }] }).bad.includes('「건물」: 하위 목록이 세 단계를 넘음'));
  });

  test('그림 파일이 없음(exists 로 봄)', () => {
    const r = checkEntry(good(), { exists: () => false });
    assert.deepEqual(r.bad, ['「건물」: 그림 파일 없음: assets/news/01_a.jpg']);
  });

  test('볼 것: 쓰기는 하지만 문장을 다시 봄', () => {
    const e = { ...good(), summary: ['하나'], groups: [{ category: '건물', items: ['벽을 고쳤다', '가, 나, 다, 라, 마', '#12 고침'] }] };
    const { bad, note } = checkEntry(e);
    assert.deepEqual(bad, []);
    assert.deepEqual(note, [
      '요약 항목 1개 (두세 개, 많아야 다섯)',
      '「건물」: 명사형으로 끝나지 않음: …벽을 고쳤다',
      '「건물」: 쉼표 4개 (하위 목록으로 나눌지): 가, 나, 다, 라, 마…',
      '「건물」: 이슈 번호: #12 고침…',
    ]);
  });

  test('카테고리 목록은 news 스킬 「규칙」의 열 개', () => {
    assert.equal(ORDER.length, 10);
    assert.equal(ORDER[0], '사람');
    assert.equal(ORDER.at(-1), '자료');
  });
});

describe('파일 모양', () => {
  test('tidy: DoltHub 가 바꾼 키 순서를 되돌리고 빈 그림 목록은 뺌', () => {
    const sorted = { summary: ['a'], groups: [{ items: [{ items: ['y'], text: 'x' }], images: [], category: '건물' }], date: '2026-01-01' };
    const t = tidy(sorted);
    assert.deepEqual(Object.keys(t), ['date', 'summary', 'groups']);
    assert.deepEqual(Object.keys(t.groups[0]), ['category', 'items']);
    assert.deepEqual(Object.keys(t.groups[0].items[0]), ['text', 'items']);
  });

  test('show: 요약과 그림은 한 줄씩, 되읽으면 같은 날짜', () => {
    const out = show(good());
    assert.match(out, /"summary": \["큰 변화 하나", "큰 변화 둘"\],/);
    assert.match(out, /\{ "src": "assets\/news\/01_a.jpg", "alt": "캡션" \}/);
    assert.deepEqual(JSON.parse(out), tidy(good()));
  });

  test('parts: 한 문장에 실을 만큼씩 나눔', () => {
    const g = (n) => ({ category: '건물', items: ['가'.repeat(n)] });
    assert.equal(parts([g(10), g(10)]).length, 1);
    const cut = parts([g(4000), g(4000), g(4000)], 40_000);     // (한 묶음 약 16 KB: 한글 한 자 3바이트, base64 로 4/3)
    assert.equal(cut.length, 2);
    assert.equal(cut.flat().length, 3);
    assert.equal(parts([g(20000)], 1000).length, 1, '한 묶음은 쪼개지 않음');
  });
});
