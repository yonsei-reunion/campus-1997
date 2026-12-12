"""태림레코드의 테이프(web/public/data/tapes.json): 1997년 7월까지 나온 가요 앨범 스무 장과 그 곡의 YouTube 영상.

게임(src/tapes.js)은 산 테이프를 카세트 플레이어에서 YouTube 의 공식 플레이어(IFrame API)로 튼다. 영상은
음반사 · 가수가 올린 것만 쓴다: YouTube Music 의 앨범(자동 생성 「- Topic」 채널의 음원)이 먼저, 그 곡이 퍼 가기를
막아 두었으면 ALT 의 공식 영상(음반사 · 가수 · 방송사 채널)으로. 그것도 없으면 곡은 속지에 남기고 "y": 1(YouTube 에서만:
게임은 건너뛰고 속지에 YouTube 링크를 단다).

앨범 표지("c"): YouTube Music 앨범 쪽의 표지 그림 주소(yt3.googleusercontent.com, 크기 꼬리표 「=w…」를 뗀 것). 그림은
저장소에 넣지 않고 게임이 그 주소에서 바로 받는다(src/tapes.js cover).

    python tools/tapes.py fetch            # YouTube Music 에서 앨범마다 곡 목록 · 표지 → .cache/tapes_raw.json
    python tools/tapes.py covers           # (곡 목록은 두고 표지 주소만 다시 받아 .cache/tapes_raw.json 에)
    node tools/tapes_embed.mjs             # 곡마다 퍼 간 플레이어에서 재생되는지 → .cache/tapes_check.json
    python tools/tapes.py build            # 둘을 합쳐 web/public/data/tapes.json

A면 · B면: 앨범의 곡 순서 그대로, 앞에서부터 길이의 합이 절반에 가장 가까운 곳에서 나눈다.
발매 연월의 출처는 고증 4.10.8.6(태림레코드 안).
"""
import json
import os
import re
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, '.cache', 'tapes_raw.json')
CHECK = os.path.join(ROOT, '.cache', 'tapes_check.json')
OUT = os.path.join(ROOT, 'web', 'public', 'data', 'tapes.json')

# (게임 안 id, YouTube Music 앨범 browseId, 가수, 앨범, 몇 집, 발매 연월)
ALBUMS = [
    ('exhibition1', 'MPREb_6P4bICP3gAb', '전람회', 'Exhibition', '1집', '1994-05'),
    ('exhibition2', 'MPREb_YdecoXrqFSD', '전람회', 'Exhibition 2', '2집', '1996-04'),
    ('exhibition3', 'MPREb_CuqC33Q1Wxf', '전람회', '졸업', '3집', '1997-01'),
    ('toy2', 'MPREb_vzbK4m85E0z', '토이', 'YOUHEEYEOL', '2집', '1996-02'),
    ('kks4', 'MPREb_e7jC5DKUxwL', '김광석', '네번째', '4집', '1994'),
    ('panic1', 'MPREb_aikqGwfF5zM', '패닉', 'Panic', '1집', '1995-10'),
    ('015b5', 'MPREb_4geLTTjD4jP', '015B', 'Big 5', '5집', '1994-11'),
    ('next1', 'MPREb_5vzMiy8CsOr', '넥스트', 'The Return of N.EX.T Part 1: The Being', '1집', '1994-05'),
    ('leesora1', 'MPREb_bkMASlNuQva', '이소라', 'Vol.1', '1집', '1995-09'),
    ('leesora2', 'MPREb_PdaxZeLMoPO', '이소라', '영화에서처럼', '2집', '1996'),
    ('lsh4', 'MPREb_6kRIKzMWg4I', '이승환', 'Human', '4집', '1995'),
    ('seotaiji4', 'MPREb_2UdUgoFyrJC', '서태지와 아이들', 'Seotaiji and Boys IV', '4집', '1995-10'),
    ('kgm3', 'MPREb_WbINP0lTZtx', '김건모', '잘못된 만남', '3집', '1995-01'),
    ('ssh5', 'MPREb_iERNFHXodQ7', '신승훈', '나보다 조금 더 높은 곳에 니가 있을 뿐', '5집', '1996'),
    ('solid2', 'MPREb_iivdhl1Q6lu', '솔리드', 'The Magic of 8 Ball', '2집', '1995-03'),
    ('deux3', 'MPREb_0BacGp5hONS', '듀스', 'Force Deux', '3집', '1995'),
    ('hot1', 'MPREb_pFOf4aYt39b', 'H.O.T.', 'We Hate All Kinds of Violence', '1집', '1996-09'),
    ('onnine1', 'MPREb_FvideC7CGbp', '언니네 이발관', '비둘기는 하늘의 쥐', '1집', '1996-11'),
    ('sechs1', 'MPREb_ayiPrIrnUBT', '젝스키스', '학원별곡', '1집', '1997'),
    ('clon1', 'MPREb_oBhqVCLfi26', '클론', 'Are You Ready?', '1집', '1996'),
]
# 퍼 가기를 막은 음원 → 같은 녹음의 공식 영상(음반사 · 가수 채널): tapes_embed.mjs 로 재생을 확인한 것만
ALT = {
    '8Ch_vB167Ew': 'V20kfzhjVw8',     # 김광석 「바람이 불어오는 곳」: 김광석 채널의 2022년 리마스터
    'OFwMzwBSMm0': 'NASQB-oJ6dI',     # 김광석 「너무 아픈 사랑은 사랑이 아니었음을」: 김광석 채널의 2022년 리마스터
}
# 같은 녹음의 공식 영상이 모두 막혀 있으면 → 그 곡의 다른 공식 녹음(음반사 · 가수 · 방송사 채널): 영상 id, 길이(초),
# 속지에 적는 말[, 영상에서 그 곡이 시작하는 초]. 1997년 7월 전의 녹음(방송 무대 · 라이브 앨범)을 먼저, 없으면 뒤의 녹음.
# 2026-12-13 tapes_embed.mjs 로 막힌 곡마다 후보를 시험함(막힌 후보: 「기억의 습작」 음반 음원 다섯 · 김동률 채널 · KBS 1998
# 둘, 「이중 인격자」 · 「The Dreamer」 신해철 - Topic, 「캔디」 KBS 가요톱10 1997)
# 시작 초가 있으면 그 영상은 여러 곡이 든 것이고, 길이는 그 초부터 영상 끝까지. 게임은 그 초부터 튼다(src/tapes.js)
ALT_LIVE = {
    # 전람회 「기억의 습작」: VIDEOTANK 비디오탱크(공식 표시 없는 채널, 사용자가 골랐음 2026-12-13)의 졸업 콘서트 영상
    # (13:16, 「다짐」 · 이야기 뒤 6:53 부터). 1994 대학가요제 무대(엠픽쓰리 y5DtJ929kY4, 309초)를 바꿈. 시작 초는 미리보기
    # 그림(5초 · 7.95초 간격)에서 서동욱의 말이 끝나고 무대가 어두워지는 6:50 ~ 6:53 사이, 7:00 에 곡 이름 자막
    'kRfqsYQSSvY': ('8Rndion_-3c', 382, '1997년 3월 졸업 콘서트 무대', 413),
    '0LLmMMQC4R4': ('a2aQjRlOs_s', 299, '1995 라이브 앨범'),                    # 넥스트 「이중 인격자」: The Being Live Concert
    'XXVjj9NfCow': ('pIcZrcj-5GQ', 321, '2006 넥스트 5.5집'),                   # 넥스트 「The Dreamer」: 1997 전 녹음은 막힘
    'dKRRMHigt8Q': ('OxKs-0EuI8k', 188, '1999 「Invincible Legend」'),          # 이승환 「부기우기」: 지니뮤직
    '3NUaXU1d-NY': ('ZSzC0ULMGPU', 216, '1996 MBC 인기가요 베스트50 무대'),      # H.O.T. 「캔디」: MBCkpop 1996-11-30
    'DHNIor6TyII': ('RTje3EF8z8M', 220, '1997 MBC 고별무대, 「널 사랑한 만큼」에 이어'),  # H.O.T.: MBCkpop 1997-02-21
}
# 대체 녹음을 찾지 못한 곡(2026-12-13): 전람회 「J's Bar에서」(다날 · 김동률 채널 · KBS 2002 막힘), 신승훈 「Your Song」
# (공식은 가수 채널 하나), 솔리드 「넌 누구니 (Techno)」(Solid - Topic 의 다른 판도 막힘)

CTX = {'client': {'clientName': 'WEB_REMIX', 'clientVersion': '1.20251201.01.00', 'hl': 'ko', 'gl': 'KR'}}


def ytm(ep, body):
    body = dict(body, context=CTX)
    r = urllib.request.Request(f'https://music.youtube.com/youtubei/v1/{ep}?prettyPrint=false', data=json.dumps(body).encode(),
                               headers={'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0',
                                        'Origin': 'https://music.youtube.com', 'Referer': 'https://music.youtube.com/'})
    return json.loads(urllib.request.urlopen(r, timeout=30).read())


def album_tracks(bid):
    d = ytm('browse', {'browseId': bid})
    out = []
    th = d.get('microformat', {}).get('microformatDataRenderer', {}).get('thumbnail', {}).get('thumbnails', [])
    cover = th[-1]['url'].split('=w')[0] if th else None

    def walk(o):
        if isinstance(o, dict):
            if 'musicResponsiveListItemRenderer' in o:
                r = o['musicResponsiveListItemRenderer']
                title = r['flexColumns'][0]['musicResponsiveListItemFlexColumnRenderer']['text']['runs'][0]['text']
                vid = (r.get('playlistItemData') or {}).get('videoId')
                dur = re.findall(r'"text": "(\d+):(\d\d)"', json.dumps(r.get('fixedColumns', [])))
                if vid:
                    out.append({'t': title, 'v': vid, 's': int(dur[0][0]) * 60 + int(dur[0][1]) if dur else 0})
                return
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk(d.get('contents', {}))
    return out, cover


def fetch():
    raw = []
    for key, bid, artist, album, no, ym in ALBUMS:
        tr, cover = album_tracks(bid)
        print(f'{artist} {album}: {len(tr)}{"" if cover else " (표지 없음)"}')
        raw.append({'id': key, 'tracks': tr, 'cover': cover})
        time.sleep(0.4)
    os.makedirs(os.path.dirname(RAW), exist_ok=True)
    json.dump(raw, open(RAW, 'w'), ensure_ascii=False, indent=1)


def covers():
    raw = json.load(open(RAW))
    bids = {key: bid for key, bid, *_ in ALBUMS}
    for a in raw:
        a['cover'] = album_tracks(bids[a['id']])[1]
        print(a['id'], a['cover'] or '(표지 없음)')
        time.sleep(0.4)
    json.dump(raw, open(RAW, 'w'), ensure_ascii=False, indent=1)


# 곡 이름 뒤의 영문 번역 괄호만 덜어 낸다: 「캔디 (Candy)」 → 「캔디」, 「내 방식대로의 사랑 (My Way Of Loving You)
# (Mambo Ver.)」 → 「내 방식대로의 사랑 (Mambo Ver.)」. 판 · 장르의 꼬리표(Ver. · Remix · Inst. · R&B Ballad …)는 앨범에
# 적힌 그대로 둔다
KEEP = re.compile(r'\bver\b|version|remix|mix\b|inst|live|acc?apella|ballad|house|techno|funk|hip hop|latin|duet', re.I)


def clean(t):
    if not re.search(r'[가-힣]', re.sub(r'\(.*?\)', '', t)):
        return t.strip()                         # (영문 곡 이름: 그대로)

    def drop(m):
        body = m.group(1)
        return m.group(0) if KEEP.search(body) or re.search(r'[가-힣\u4e00-\u9fff]', body) else ''
    return re.sub(r'\s+', ' ', re.sub(r'\s*\(([^()]*)\)', drop, t)).strip()


# 뒤의 재발매에 더한 곡(1997년의 테이프에 없음): 앨범 id → 곡 번호(0부터)
DROP = {
    'seotaiji4': [10, 11, 12],          # 슬픈 아픔 · 필승('04 Zero 라이브), Come Back Home('07 리믹스)
}


def sides(tracks):
    total = sum(t['s'] for t in tracks)
    best, acc, cut = None, 0, 1
    for i, t in enumerate(tracks[:-1]):
        acc += t['s']
        d = abs(acc - total / 2)
        if best is None or d < best:
            best, cut = d, i + 1
    return tracks[:cut], tracks[cut:]


def build():
    rawl = json.load(open(RAW))
    raw = {a['id']: a['tracks'] for a in rawl}
    covers = {a['id']: a.get('cover') for a in rawl}
    ok = {}
    if os.path.exists(CHECK):
        for r in json.load(open(CHECK)):
            ok[r['v']] = r['ok']
    tapes = []
    for key, bid, artist, album, no, ym in ALBUMS:
        tr = []
        for i, t in enumerate(raw[key]):
            if i in DROP.get(key, []):
                continue
            v, y, s, note, o = t['v'], 0, t['s'], None, []
            if ok.get(v) is False:
                if v in ALT and ok.get(ALT[v]) is not False:
                    v = ALT[v]
                elif v in ALT_LIVE and ok.get(ALT_LIVE[v][0]) is not False:
                    v, s, note, *o = ALT_LIVE[v]
                else:
                    y = 1
                    print(f'  YouTube 에서만: {artist} 「{t["t"]}」 ({v})')
            tr.append({'t': clean(t['t']), 'v': v, 's': s, **({'y': 1} if y else {}), **({'n': note} if note else {}), **({'o': o[0]} if o else {})})
        a, b = sides(tr)
        tapes.append({'id': key, 'artist': artist, 'album': album, 'no': no, 'released': ym,
                      **({'c': covers[key]} if covers.get(key) else {}), 'a': a, 'b': b})
        print(f'{artist} {album}: A {len(a)} · B {len(b)}')
    json.dump({'tapes': tapes}, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(OUT)


if __name__ == '__main__':
    {'fetch': fetch, 'covers': covers, 'build': build}[sys.argv[1]]()
