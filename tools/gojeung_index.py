#!/usr/bin/env python3
"""고증 목차 점검과 「남은 한계」 모음 쪽 만들기.

    python tools/gojeung_index.py           # 점검하고 reference/고증/남은_한계.md 를 다시 씀
    python tools/gojeung_index.py --check   # 쓰지 않고 점검만(모음 쪽이 낡았으면 1로 끝남)

- 목차(reference/고증.md)의 표가 reference/고증/ 의 모든 주제 파일을 한 줄씩 가리키는지,
  표의 링크가 있는 파일인지 본다.
- 40 KB 를 넘는 주제 파일을 알린다(reference/고증.md 「적기」: 30 KB 를 크게 넘으면 하위 절로 나눔).
- 주제 파일 끝 `## 남은 한계` 표의 첫 칸(항목 이름)을 목차의 장 · 묶음 순서대로 모아
  reference/고증/남은_한계.md 에 쓴다. 이 쪽은 손으로 고치지 않는다.
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(ROOT, 'reference')
DIR = os.path.join(REF, '고증')
INDEX = os.path.join(REF, '고증.md')
LIMITS = os.path.join(DIR, '남은_한계.md')
# 목차 표에 줄을 두지 않는 모음 쪽
PAGES = {'남은_한계.md', '장소로_찾기.md'}
WARN_BYTES = 40_000

ROW = re.compile(r'^\|\s*([^|]+?)\s*\|\s*\[`([^`]+)`\]\(고증/([^)]+)\)\s*\|')


def read_index():
    """목차의 (장, 묶음, 절, 파일) 목록."""
    rows, h2, h3 = [], None, None
    for line in open(INDEX, encoding='utf-8'):
        if line.startswith('## '):
            h2, h3 = line[3:].strip(), None
        elif line.startswith('### '):
            h3 = line[4:].strip()
        m = ROW.match(line)
        if m:
            rows.append((h2, h3, m.group(1), m.group(3)))
    return rows


def limit_items(path):
    text = open(path, encoding='utf-8').read()
    m = re.search(r'^## 남은 한계\s*$', text, re.M)
    if not m:
        return []
    items = []
    seen_head = 0
    for line in text[m.end():].split('\n'):
        if line.startswith('## '):
            break
        if not line.startswith('|'):
            continue
        seen_head += 1
        if seen_head <= 2:  # 표 머리와 구분 줄
            continue
        items.append(line.split('|')[1].strip())
    return items


def topic(name):
    num, _, rest = name[:-3].partition('_')
    return num, rest.replace('_', ' ')


def build_limits(rows):
    out = [
        '# 남은 한계 (모음)',
        '',
        '[목차](../고증.md)',
        '',
        '주제 파일 끝 「남은 한계」 표에 있는 항목의 이름을 목차의 순서대로 모은 쪽입니다.',
        '실제 땅 · 건물 · 풍경이 자료와 맞는지만 두고, 창작인 사람(캐릭터)은 두지 않습니다.',
        '이슈 칸에 열린 이슈가 있는 항목은 그 이슈에서 자료를 찾는 중입니다. 값 · 자료 · 이슈는 그 파일의 표에 있습니다.',
        '',
        '이 쪽은 `python tools/gojeung_index.py` 가 주제 파일의 표에서 만듭니다. 손으로 고치지 않습니다.',
    ]
    last2 = last3 = object()
    count = 0
    for h2, h3, _sec, name in rows:
        items = limit_items(os.path.join(DIR, name))
        if not items:
            continue
        if h2 != last2:
            out += ['', f'## {h2}']
            last2, last3 = h2, object()
        if h3 != last3 and h3:
            out += ['', f'### {h3}']
            last3 = h3
        if out[-1].startswith('#'):
            out.append('')
        num, title = topic(name)
        out.append(f'- [{num} {title}]({name})')
        out += [f'  - {it}' for it in items]
        count += len(items)
    return '\n'.join(out) + '\n', count


def main():
    check_only = '--check' in sys.argv
    rows = read_index()
    listed = [r[3] for r in rows]
    files = sorted(f for f in os.listdir(DIR) if f.endswith('.md') and f not in PAGES)
    bad = False
    for f in files:
        if f not in listed:
            print(f'목차 표에 없음: 고증/{f}')
            bad = True
    for f in listed:
        if not os.path.exists(os.path.join(DIR, f)):
            print(f'목차 표의 링크가 없는 파일: 고증/{f}')
            bad = True
    dup = {f for f in listed if listed.count(f) > 1}
    for f in sorted(dup):
        print(f'목차 표에 두 번: 고증/{f}')
        bad = True
    for f in files:
        size = os.path.getsize(os.path.join(DIR, f))
        if size > WARN_BYTES:
            print(f'큼({size // 1000} KB, 하위 절로 나눌 것): 고증/{f}')

    text, count = build_limits(rows)
    old = open(LIMITS, encoding='utf-8').read() if os.path.exists(LIMITS) else ''
    if old != text:
        if check_only:
            print('남은_한계.md 가 주제 파일의 표와 다름: python tools/gojeung_index.py 로 다시 씀')
            bad = True
        else:
            open(LIMITS, 'w', encoding='utf-8').write(text)
            print(f'다시 씀: reference/고증/남은_한계.md ({count} 항목)')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
