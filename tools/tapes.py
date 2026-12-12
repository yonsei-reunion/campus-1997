"""태림레코드의 테이프(web/public/data/tapes.json): 1997년 7월까지 나온 가요 앨범 스무 장과 그 곡의 YouTube 영상.

게임(src/tapes.js)은 산 테이프를 카세트 플레이어에서 YouTube 의 공식 플레이어(IFrame API)로 튼다. 영상은
음반사 · 가수가 올린 것만 쓴다: YouTube Music 의 앨범(자동 생성 「- Topic」 채널의 음원)이 먼저, 그 곡이 퍼 가기를
막아 두었으면 ALT 의 공식 영상(음반사 · 가수 채널)으로. 그것도 없으면 곡은 속지에 남기고 "y": 1(YouTube 에서만:
게임은 건너뛰고 속지에 YouTube 링크를 단다).

    python tools/tapes.py fetch            # YouTube Music 에서 앨범마다 곡 목록 → .cache/tapes_raw.json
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
    return out


def fetch():
    raw = []
    for key, bid, artist, album, no, ym in ALBUMS:
        tr = album_tracks(bid)
        print(f'{artist} {album}: {len(tr)}')
        raw.append({'id': key, 'tracks': tr})
        time.sleep(0.4)
    os.makedirs(os.path.dirname(RAW), exist_ok=True)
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
    raw = {a['id']: a['tracks'] for a in json.load(open(RAW))}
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
            v, y = t['v'], 0
            if ok.get(v) is False:
                if v in ALT and ok.get(ALT[v]) is not False:
                    v = ALT[v]
                else:
                    y = 1
                    print(f'  YouTube 에서만: {artist} 「{t["t"]}」 ({v})')
            tr.append({'t': clean(t['t']), 'v': v, 's': t['s'], **({'y': 1} if y else {})})
        a, b = sides(tr)
        tapes.append({'id': key, 'artist': artist, 'album': album, 'no': no, 'released': ym, 'a': a, 'b': b})
        print(f'{artist} {album}: A {len(a)} · B {len(b)}')
    json.dump({'tapes': tapes}, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(OUT)


if __name__ == '__main__':
    {'fetch': fetch, 'build': build}[sys.argv[1]]()
