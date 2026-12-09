"""1997년 연세춘추 기사 목록 페이지(web/chunchu1997.html)를 만든다.

자료: reference/연세춘추/1997_기사목록.tsv (연세대학교 도서관 디지털 컬렉션 「연세춘추」 1997년 폴더의 25호,
기사마다 호 · 날짜 · 면 · 순서 · 제목 · 기자 · 도서관 id). 날짜는 지면 머리에서 읽은 것.
기사 제목은 도서관의 원문 보기(그 면의 PDF)로, 호 제목은 도서관의 그 호 폴더로 잇는다.
게임 6층 신문열람대(web/src/library.js PAPERS)에 놓인 호에는 그 계절을 단다.

    python tools/chunchu97_page.py
"""
import csv
import html
import os
from collections import OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'reference', '연세춘추', '1997_기사목록.tsv')
OUT = os.path.join(ROOT, 'web', 'chunchu1997.html')

LIB = 'https://library.yonsei.ac.kr'
FOLDER0 = 8861        # 도서관 폴더 번호: 제1332호가 8861, 한 호 앞마다 1씩 큼
LAST = 1332
WEEK = '월화수목금토일'
# 게임 6층 신문열람대에 놓인 호(web/src/library.js PAPERS)
IN_GAME = {1314: '4월', 1315: '4월', 1316: '5월', 1317: '5월', 1318: '5월', 1322: '9월', 1324: '9월', 1325: '10월', 1327: '10월'}


def weekday(d):
    import datetime
    y, m, dd = map(int, d.split('-'))
    return WEEK[datetime.date(y, m, dd).weekday()]


def main():
    issues = OrderedDict()
    with open(SRC, encoding='utf-8') as f:
        for r in csv.DictReader(f, delimiter='\t'):
            no = int(r['호'])
            issues.setdefault(no, {'date': r['날짜'], 'items': []})['items'].append(r)
    total = sum(len(v['items']) for v in issues.values())
    e = html.escape

    months = OrderedDict()
    for no, v in issues.items():
        months.setdefault(int(v['date'][5:7]), no)

    out = []
    for no, v in issues.items():
        y, m, d = map(int, v['date'].split('-'))
        badge = f' <span class="cc-game" title="게임 중앙도서관 6층 신문열람대">게임 {IN_GAME[no]} 신문열람대</span>' if no in IN_GAME else ''
        out.append(f'    <section class="cc-issue" id="i{no}" data-month="{m}">')
        out.append(f'      <h2><a href="{LIB}/digicol/list/{FOLDER0 + LAST - no}" target="_blank" rel="noopener">제{no}호</a>'
                   f' <span>{m}월 {d}일 ({weekday(v["date"])})</span>{badge} <small>{len(v["items"])}건</small></h2>')
        out.append('      <ol>')
        for r in sorted(v['items'], key=lambda r: (int(r['면']), int(r['순서']))):
            by = f' <span class="by">{e(r["기자"])}</span>' if r['기자'] else ''
            out.append(f'        <li><span class="pg">{r["면"]}면</span> <a href="{LIB}/search/media/imglist/YCC{r["도서관_id"]}"'
                       f' target="_blank" rel="noopener">{e(r["제목"])}</a>{by}</li>')
        out.append('      </ol>')
        out.append('    </section>')

    nav = '\n'.join(f'      <a href="#i{no}">{m}월</a>' for m, no in months.items())
    page = f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>1997년 연세춘추 기사 목록 · 신촌 캠퍼스 1997</title>
<meta name="description" content="1997년 연세춘추 {len(issues)}호(제{min(issues)} ~ {max(issues)}호) 기사 {total:,}건의 목록. 제목을 누르면 연세대학교 도서관 디지털 컬렉션에서 그 면의 원문이 열려요." />
<meta property="og:title" content="1997년 연세춘추 기사 목록 · 신촌 캠퍼스 1997" />
<meta property="og:description" content="1997년 연세춘추 {len(issues)}호, 기사 {total:,}건. 제목을 누르면 그 면의 원문이 열려요." />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="연세대 신촌 캠퍼스 1997" />
<meta property="og:locale" content="ko_KR" />
<meta property="og:image" content="https://yonsei-1997.benelog.net/og_chunchu.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="1997년 연세춘추 1면 세 장: 4월 14일 · 5월 12일 · 9월 22일(연고전)" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23143c8c'/%3E%3Ctext x='32' y='43' font-size='30' text-anchor='middle' fill='white' font-family='sans-serif' font-weight='700'%3E97%3C/text%3E%3C/svg%3E" />
<script type="module" src="/src/ga.js"></script>
</head>
<body class="ranks-page chunchu-page">
  <!-- 이 파일은 tools/chunchu97_page.py 가 reference/연세춘추/1997_기사목록.tsv 로 만든다. 손으로 고치지 않는다 -->
  <header class="rk-top">
    <div class="rk-top-in">
      <a class="rk-home" href="./">홈</a>
      <h1>1997년 연세춘추</h1>
      <a class="start mini" href="play.html">게임 시작</a>
    </div>
  </header>
  <nav class="rk-nav" aria-label="달">
    <div class="rk-nav-in">
{nav}
    </div>
  </nav>
  <main>
    <p class="rk-lead">1997년 한 해 연세춘추 {len(issues)}호(제{min(issues)} ~ {max(issues)}호), 기사 {total:,}건의 목록이에요. 제목을 누르면 연세대학교 도서관 디지털 컬렉션에서 그 면의 원문(지면 PDF)이 새 창으로 열려요. 게임의 <a href="play.html?indoor=library6">중앙도서관 6층</a> 신문열람대에는 계절마다 그 무렵의 지면이 놓여 있어요.</p>
    <p class="cc-find"><input id="cc-q" type="search" placeholder="제목 · 기자로 찾기 (예: 연고전, 중앙도서관, 굴다리)" aria-label="기사 찾기" /> <span id="cc-n"></span></p>
{chr(10).join(out)}
  </main>
  <footer>
    <p><a href="./">홈</a> · <a href="./#indoor">실내</a> · <a href="news.html">새 소식</a> · <a href="play.html">게임 시작</a></p>
    <p class="small">기사 목록과 원문: <a href="{LIB}/digicol/list/4" target="_blank" rel="noopener">연세대학교 도서관 디지털 컬렉션 「연세춘추」</a> · 저작권 연세춘추</p>
  </footer>
  <script type="module" src="/src/chunchu.js"></script>
</body>
</html>
'''
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(page)
    print(f'{OUT}: {len(issues)}호, {total}건')


if __name__ == '__main__':
    main()
