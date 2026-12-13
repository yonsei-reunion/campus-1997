#!/usr/bin/env python3
"""이슈의 할 일과 근거를 한 화면에 모은다(/issue 스킬의 1단계).

  python3 .claude/skills/issue/brief.py <번호|URL> [<번호> …]

이슈마다 찍는 것:
  - 제목 · 상태 · 라벨 · 댓글 수
  - 할 일: 본문의 체크하지 않은 줄(- [ ])과 「지금」 줄, 마지막 「남은 일 · 남은 것」 절(댓글이 앞섬)
  - 본문 · 댓글이 가리키는 reference/ 파일(저장소에 있는지)과 「절 이름」
  - 「남은 한계」 표에서 이 이슈를 이슈 칸에 둔 줄
  - 본문 · 댓글에 나온 다른 이슈 번호
본문과 댓글 전체는 따로 읽는다: gh issue view <번호> --comments
"""
import json
import re
import subprocess
import sys
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
REPO = 'yonsei-reunion/campus-1997'


def gh_issue(n):
    out = subprocess.run(['gh', 'issue', 'view', str(n), '--repo', REPO, '--json',
                          'number,title,state,labels,body,comments,url'],
                         capture_output=True, text=True, cwd=ROOT)
    if out.returncode:
        sys.exit(out.stderr.strip())
    return json.loads(out.stdout)


def section(text, heads=('남은 일', '남은 것')):
    """마지막 「남은 일」 제목(## · ### · 굵은 글씨) 아래부터 다음 같은 급 제목 전까지"""
    lines = text.splitlines()
    found = None
    for i, l in enumerate(lines):
        m = re.match(r'^(#{1,4})\s*(.*)$', l) or re.match(r'^(\*\*)(.*?)\*\*\s*:?\s*$', l)
        if m and any(h in m.group(2) for h in heads):
            found = (i, m.group(1))
    if not found:
        return None
    i, lvl = found
    out = []
    for l in lines[i + 1:]:
        m = re.match(r'^(#{1,4})\s', l)
        if m and lvl.startswith('#') and len(m.group(1)) <= len(lvl):
            break
        out.append(l)
    return '\n'.join(out).strip()


def refs(text):
    """reference/ 를 가리키는 링크 → (경로, 「절 이름」 또는 '')"""
    found = []
    for m in re.finditer(r'blob/main/(reference/[^)\s#]+)(?:#[^)\s]*)?\)?\s*(「[^」]+」)?', text):
        p = urllib.parse.unquote(m.group(1))
        found.append((p, m.group(2) or ''))
    for m in re.finditer(r'(?<![/\w])(reference/[^\s)`」]+\.md)', text):
        found.append((m.group(1), ''))
    for m in re.finditer(r'고증(?:\.md)?\s*(\d+(?:\.\d+)+)', text):
        found.append(('고증 ' + m.group(1), ''))
    seen, out = set(), []
    for p, s in found:
        if (p, s) not in seen:
            seen.add((p, s)); out.append((p, s))
    named = {p for p, s in out if s}
    return [(p, s) for p, s in out if s or p not in named]


def gojeung_file(num):
    hits = sorted((ROOT / 'reference/고증').glob(f'{num}_*.md'))
    return hits[0].relative_to(ROOT).as_posix() if hits else None


def limit_rows(n):
    rows = []
    pat = re.compile(rf'(issues/{n}\)|#{n}\b)')
    for p in sorted((ROOT / 'reference/고증').glob('*.md')):
        if p.name == '남은_한계.md':
            continue
        for l in p.read_text(encoding='utf-8').splitlines():
            if l.startswith('|') and pat.search(l):
                cells = [c.strip() for c in l.strip('|').split('|')]
                rows.append((p.relative_to(ROOT).as_posix(), cells[0][:80]))
    return rows


def main(args):
    if not args:
        sys.exit(__doc__)
    for a in args:
        n = re.search(r'(\d+)\s*$', a.rstrip('/')).group(1)
        d = gh_issue(n)
        labels = ', '.join(l['name'] for l in d['labels']) or '-'
        print(f"=== #{d['number']} {d['title']}\n{d['state']} · 라벨 {labels} · 댓글 {len(d['comments'])} · {d['url']}")
        body = d['body'] or ''
        todo = [l.strip() for l in body.splitlines() if re.match(r'\s*[-*] \[ \]', l)]
        now = [l.strip() for l in body.splitlines() if '「지금」' in l or re.match(r'\s*[-*]?\s*\**지금\**\s*[:：]', l)]
        if todo:
            print('\n-- 본문의 체크하지 않은 줄'); print('\n'.join(todo))
        if now:
            print('\n-- 본문의 「지금」 줄'); print('\n'.join(now))
        last = None
        for c in reversed(d['comments']):
            s = section(c['body'])
            if s:
                last = (c['createdAt'][:10], s); break
        if not last:
            s = section(body)
            if s:
                last = ('본문', s)
        if last:
            print(f'\n-- 마지막 「남은 일」 ({last[0]})'); print(last[1])
        elif not todo:
            print('\n-- 「남은 일」 절도 체크 목록도 없음: 본문 전체가 할 일')
        texts = body + '\n' + '\n'.join(c['body'] for c in d['comments'])
        rs = refs(texts)
        if rs:
            print('\n-- 가리키는 자료')
            for p, s in rs:
                if p.startswith('고증 '):
                    f = gojeung_file(p[3:])
                    print(f"  {p} → {f or '(파일 없음)'}")
                else:
                    ok = (ROOT / p).exists()
                    print(f"  {p} {s}{'' if ok else '  (저장소에 없음)'}")
        lr = limit_rows(n)
        if lr:
            print(f'\n-- 「남은 한계」에서 이 이슈를 가리키는 줄 ({len(lr)})')
            for f, item in lr:
                print(f'  {f}: {item}')
        others = sorted({int(x) for x in re.findall(r'(?:#|issues/)(\d{2,4})\b', texts)} - {int(n)})
        if others:
            print('\n-- 함께 나온 이슈: ' + ' '.join(f'#{x}' for x in others))
        print()


if __name__ == '__main__':
    main(sys.argv[1:])
