"""게임 6층 신문열람대에 올릴 1997년 연세춘추 면을 만든다.

자료: 연세대학교 도서관 디지털 컬렉션 「연세춘추」의 면 PDF(한 면이 4473 x 6157 JPEG 하나).
받는 법은 reference/고증/3.2.3 「신문열람대의 신문」. PDF 에 든 그림은 받은 그대로
reference/연세춘추/<날짜>_제<호>호_<면>면.jpg 에도 둔다(이 도구는 거기에 쓰지 않음).

    python tools/chunchu97_papers.py [<받은 PDF 폴더>]

- PDF 폴더를 주면 그 안의 <호>_<면>.pdf 에서 그림을 꺼내 게임이 읽는 사본을 만든다:
  web/public/assets/papers/<호>_<면>.jpg (너비 1700 px, 읽기 창에서 한 면 전체)
- 폴더가 없어도 늘 하는 일:
  - web/public/assets/papers/t/<이름>.jpg: 신문대 위에 보이는 윗부분(768 x 454). 면 사본마다 하나
  - web/src/papers97.js: 면마다 호 · 날짜 · 제목(그 면의 첫 기사) · 도서관 id · 함께 실린 기사
    (reference/연세춘추/1997_기사목록.tsv 에서). 손으로 고치지 않는다
"""
import csv
import glob
import json
import os
import re
import subprocess
import sys
import tempfile

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TSV = os.path.join(ROOT, 'reference', '연세춘추', '1997_기사목록.tsv')
OUT = os.path.join(ROOT, 'web', 'public', 'assets', 'papers')
JS = os.path.join(ROOT, 'web', 'src', 'papers97.js')
PAGE_W = 1700                 # 읽기 창의 면
TW, TH = 768, 454             # 신문대의 종이(library.js 의 캔버스와 같은 비율)
Image.MAX_IMAGE_PIXELS = None


def from_pdfs(folder):
    for pdf in sorted(glob.glob(os.path.join(folder, '*.pdf'))):
        name = os.path.splitext(os.path.basename(pdf))[0]
        if not re.fullmatch(r'\d{4}_\d\d', name):
            continue
        out = os.path.join(OUT, name + '.jpg')
        if os.path.exists(out):
            continue
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(['pdfimages', '-j', pdf, os.path.join(tmp, 'p')], check=True)
            src = sorted(glob.glob(os.path.join(tmp, 'p-*.jpg')))
            if len(src) != 1:
                sys.exit(f'{pdf}: 그림이 {len(src)}개')
            im = Image.open(src[0]).convert('RGB')
            im = im.resize((PAGE_W, round(im.height * PAGE_W / im.width)), Image.LANCZOS)
            im.save(out, quality=80, optimize=True, progressive=True)
        print('면', name, os.path.getsize(out) // 1024, 'KB')


def thumbs():
    os.makedirs(os.path.join(OUT, 't'), exist_ok=True)
    for f in sorted(glob.glob(os.path.join(OUT, '*.jpg'))):
        name = os.path.basename(f)
        if not re.fullmatch(r'\d{4}_\d\d\.jpg', name):
            continue                               # (오린 조각은 신문대에도 그대로 올림)
        out = os.path.join(OUT, 't', name)
        if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(f):
            continue
        im = Image.open(f).convert('RGB')
        top = im.crop((0, 0, im.width, round(im.width * TH / TW))).resize((TW, TH), Image.LANCZOS)
        top.save(out, quality=78, optimize=True, progressive=True)


def pages_js():
    rows = {}
    with open(TSV, encoding='utf-8') as f:
        for r in csv.DictReader(f, delimiter='\t'):
            rows.setdefault((int(r['호']), int(r['면'])), []).append(r)
    pages = {}
    for f in sorted(glob.glob(os.path.join(OUT, '*.jpg'))):
        m = re.fullmatch(r'(\d{4})_(\d\d)\.jpg', os.path.basename(f))
        if not m:
            continue
        no, pg = int(m[1]), int(m[2])
        items = sorted(rows.get((no, pg), []), key=lambda r: int(r['순서']))
        if not items:
            sys.exit(f'{m[0]}: 기사 목록에 없는 면')
        y, mo, d = map(int, items[0]['날짜'].split('-'))
        rest = [r['제목'] for r in items[1:4]]
        text = f'{mo}월 {d}일 호 {pg}면.'
        if rest:
            text += ' 함께 실린 기사: ' + ', '.join(f'「{t}」' for t in rest) + ('.' if len(items) <= 4 else ' 등.')
        pages[f'{no}_{pg:02d}'] = {
            'no': no, 'pg': pg, 'date': f'{y}. {mo}. {d}', 'title': items[0]['제목'], 'lib': items[0]['도서관_id'], 'text': text}
    with open(JS, 'w', encoding='utf-8') as f:
        f.write('// 6층 신문열람대의 연세춘추 면(web/public/assets/papers/<호>_<면>.jpg)마다의 호 · 날짜 · 첫 기사 · 도서관 id.\n')
        f.write('// tools/chunchu97_papers.py 가 reference/연세춘추/1997_기사목록.tsv 로 만든다. 손으로 고치지 않는다\n')
        f.write('export const PAGES = {\n')
        for k, v in pages.items():
            f.write(f"  '{k}': {json.dumps(v, ensure_ascii=False)},\n")
        f.write('};\n')
    print('papers97.js:', len(pages), '면')


if __name__ == '__main__':
    if len(sys.argv) > 1:
        from_pdfs(sys.argv[1])
    thumbs()
    pages_js()
