// TECH_NOTE.md 의 모듈 표가 web/src 와 맞는지, 코드와 문서가 절 이름으로 가리키는 곳이 있는지
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), SRC = path.join(ROOT, 'web/src');
const NOTES = ['TECH_NOTE.md', 'docs/tech/성능.md', 'docs/tech/실내.md'];
const text = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('TECH_NOTE: 「모듈」 표와 web/src 의 파일이 맞음', () => {
  const t = text('TECH_NOTE.md'), at = t.indexOf('\n### 모듈'), table = t.slice(at, t.indexOf('\n## ', at)).split('\n').filter((l) => l.startsWith('| `'));
  const first = table.flatMap((l) => [...l.split(' | ')[0].matchAll(/`([^`]+)`/g)].map((m) => m[1]));        // (첫 칸: 그 줄이 맡은 파일)
  const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 100 && first.length > 100);
  assert.deepEqual(files.filter((f) => !first.includes(f)), [], '표에 없는 모듈');
  assert.deepEqual(first.filter((f) => !fs.existsSync(path.join(SRC, f))), [], '파일이 없는 이름');
  assert.deepEqual(first.filter((f, i) => first.indexOf(f) !== i), [], '두 번 적은 이름');
});

// (Worker 배포는 저장소의 일부만 받는다: 있는 파일만 본다)
function* sources(dir, deep = true) {
  for (const e of fs.existsSync(path.join(ROOT, dir)) ? fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }) : []) {
    const f = path.posix.join(dir, e.name);
    if (e.isDirectory()) { if (deep && !/node_modules|worktrees|__pycache__/.test(e.name)) yield* sources(f); } else if (/\.(js|mjs|py|sh|md|json)$/.test(e.name)) yield f;
  }
}

test('TECH_NOTE: 절 이름으로 가리키는 곳이 모두 있음', () => {
  const heads = Object.fromEntries(NOTES.map((f) => [f, text(f).split('\n').filter((l) => /^#{2,5} /.test(l)).map((l) => l.replace(/^#+ /, ''))]));
  const REF = /(TECH_NOTE(?:\.md)?|docs\/tech\/(?:성능|실내)\.md)`?\)?(?:\s|\/\/|#|\*)*(?:의 )?「([^」]*)」/g, bad = [];
  let n = 0;
  for (const f of [...sources('.', false), ...['web/src', 'web/test', 'tools', 'blender', 'docs', 'reference', '.claude', '.github'].flatMap((d) => [...sources(d)])]) {
    for (const [, note, name] of text(f).matchAll(REF)) {
      const want = name.replace(/\s*\n\s*(?:\/\/|#|\*)?\s*/g, ' ').trim();
      if (want === '…') continue;
      n++;
      if (!heads[note.startsWith('TECH') ? 'TECH_NOTE.md' : note].some((h) => h.startsWith(want))) bad.push(`${f}: ${note} 「${want}」`);
    }
  }
  assert.ok(n > 20);
  assert.deepEqual(bad, []);
});
