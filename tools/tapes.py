"""태림레코드의 테이프(web/public/data/tapes.json): 1997년 12월(게임이 다루는 때)까지 나온 가요 · 팝 앨범과 그 곡의 YouTube 영상.

게임(src/tapes.js)은 산 테이프를 카세트 플레이어에서 YouTube 의 공식 플레이어(IFrame API)로 튼다. 영상은
음반사 · 가수가 올린 것만 쓴다: YouTube Music 의 앨범(자동 생성 「- Topic」 채널의 음원)이 먼저, 그 곡이 퍼 가기를
막아 두었으면 ALT 의 공식 영상(음반사 · 가수 · 방송사 채널)으로. 그것도 없으면 곡은 속지에 남기고 "y": 1(YouTube 에서만:
게임은 건너뛰고 속지에 YouTube 링크를 단다).

앨범 표지("c"): YouTube Music 앨범 쪽의 표지 그림 주소(yt3.googleusercontent.com, 크기 꼬리표 「=w…」를 뗀 것). 그림은
저장소에 넣지 않고 게임이 그 주소에서 바로 받는다(src/tapes.js cover).

    python tools/tapes.py fetch            # YouTube Music 에서 앨범마다 곡 목록 · 표지 → .cache/tapes_raw.json
    python tools/tapes.py fetch <id>…      # (그 앨범만 받아 .cache/tapes_raw.json 에 더하거나 바꿈)
    python tools/tapes.py covers           # (곡 목록은 두고 표지 주소만 다시 받아 .cache/tapes_raw.json 에)
    node tools/tapes_embed.mjs             # 곡마다 퍼 간 플레이어에서 재생되는지 → .cache/tapes_check.json
    node tools/tapes_embed.mjs --new       # (.cache/tapes_check.json 에 없는 곡만 보고 더함)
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

# (게임 안 id, YouTube Music 앨범 browseId, 가수, 앨범, 몇 집, 발매 연월[, 갈래: 'pop'. 없으면 가요])
ALBUMS = [
    ('exhibition1', 'MPREb_6P4bICP3gAb', '전람회', 'Exhibition', '1집', '1994-05'),
    ('exhibition2', 'MPREb_YdecoXrqFSD', '전람회', 'Exhibition 2', '2집', '1996-04'),
    ('exhibition3', 'MPREb_CuqC33Q1Wxf', '전람회', '졸업', '3집', '1997-01'),
    ('toy1', 'MPREb_t5IERAUWuIU', '토이', '내 마음속에', '1집', '1994-10'),
    ('toy2', 'MPREb_vzbK4m85E0z', '토이', 'YOUHEEYEOL', '2집', '1996-02'),
    ('toy3', 'MPREb_mncIKqCvzbI', '토이', 'Present', '3집', '1997-10'),
    ('kks4', 'MPREb_e7jC5DKUxwL', '김광석', '네번째', '4집', '1994'),
    ('panic1', 'MPREb_aikqGwfF5zM', '패닉', 'Panic', '1집', '1995-10'),
    ('015b1', 'MPREb_cjNK35Rc87j', '015B', '공일오비', '1집', '1990-07'),
    ('015b2', 'MPREb_omjlJcBZ3vU', '015B', 'Second Episode', '2집', '1991-07'),
    ('015b3', 'MPREb_qyxi4GuGe2F', '015B', 'The Third Wave', '3집', '1992-08'),
    ('015b4', 'MPREb_9cVoul3X1Th', '015B', 'The Fourth Movement', '4집', '1993'),
    ('015b5', 'MPREb_4geLTTjD4jP', '015B', 'Big 5', '5집', '1994-11'),
    ('015b6', 'MPREb_35VXE3CBTcz', '015B', 'The Sixth Sense - Farewell To The World', '6집', '1996-05'),
    ('next_home', 'MPREb_7BMPUb8X8ls', '넥스트', 'Home', '1집', '1992-06'),
    # (id 의 next1 은 산 테이프 기록 때문에 그대로: 이 앨범은 2집, 2026-12-15 까지 「1집」으로 잘못 적었음)
    ('next1', 'MPREb_5vzMiy8CsOr', '넥스트', 'The Return of N.EX.T Part 1: The Being', '2집', '1994-05'),
    ('next3', 'MPREb_XH7j8kjrAcl', '넥스트', 'The Return of N.EX.T Part 2: The World', '3집', '1995-09'),
    ('next_lazenca', 'MPREb_8l21xeqm3ew', '넥스트', 'Lazenca (A Space Rock Opera)', '4집', '1997-11'),
    ('leesora1', 'MPREb_bkMASlNuQva', '이소라', 'Vol.1', '1집', '1995-09'),
    ('leesora2', 'MPREb_PdaxZeLMoPO', '이소라', '영화에서처럼', '2집', '1996'),
    ('lsh4', 'MPREb_6kRIKzMWg4I', '이승환', 'Human', '4집', '1995'),
    ('seotaiji2', 'MPREb_66qNiT1WuHw', '서태지와 아이들', 'Seotaiji and Boys II', '2집', '1993-06'),
    ('seotaiji3', 'MPREb_HRpO3NmKFSk', '서태지와 아이들', 'Seotaiji and Boys III', '3집', '1994-08'),
    ('seotaiji4', 'MPREb_2UdUgoFyrJC', '서태지와 아이들', 'Seotaiji and Boys IV', '4집', '1995-10'),
    ('kgm3', 'MPREb_WbINP0lTZtx', '김건모', '잘못된 만남', '3집', '1995-01'),
    ('ssh5', 'MPREb_iERNFHXodQ7', '신승훈', '나보다 조금 더 높은 곳에 니가 있을 뿐', '5집', '1996'),
    ('solid2', 'MPREb_iivdhl1Q6lu', '솔리드', 'The Magic of 8 Ball', '2집', '1995-03'),
    ('deux3', 'MPREb_0BacGp5hONS', '듀스', 'Force Deux', '3집', '1995'),
    ('hot1', 'MPREb_pFOf4aYt39b', 'H.O.T.', 'We Hate All Kinds of Violence', '1집', '1996-09'),
    ('onnine1', 'MPREb_FvideC7CGbp', '언니네 이발관', '비둘기는 하늘의 쥐', '1집', '1996-11'),
    ('sechs1', 'MPREb_ayiPrIrnUBT', '젝스키스', '학원별곡', '1집', '1997'),
    ('clon1', 'MPREb_oBhqVCLfi26', '클론', 'Are You Ready?', '1집', '1996'),
    # 2026-12-15 사용자가 고른 가수들(발매 연월의 출처는 고증 4.10.8.6)
    ('lcj3', 'MPREb_K662GLpQsIm', '임창정', 'Again', '3집', '1997-05'),
    ('kkh2', 'MPREb_jh1GfAp5pM3', '김경호', 'Kim:kyungho 1997', '2집', '1997-06'),
    ('jinusean1', 'MPREb_0OxpG29GLzI', '지누션', 'Jinusean', '1집', '1997-03'),
    ('djdoc4', 'MPREb_qgJi0uMigup', 'DJ DOC', '삐걱삐걱', '4집', '1997-04'),
    ('up2', 'MPREb_Q1s8KpxdmY9', '유피', 'Second Birth', '2집', '1997'),
    ('cool35', 'MPREb_OhJXzhpNcsz', '쿨', 'Summer Story', '3.5집', '1997-07'),
    ('roora2', 'MPREb_pITqsMA2q5w', '룰라', '날개 잃은 천사', '2집', '1995-03'),
    # 환경 보전 콘서트 「내일은 늦으리」의 음반(여러 가수): 1992년 10월 콘서트, 11월 음반. '93 ~ '95 는 해마다
    ('tomorrow92', 'MPREb_XOvpSd5IE0r', '여러 가수', "'92 내일은 늦으리", '옴니버스', '1992-11'),
    ('tomorrow93', 'MPREb_O8B9s6KgWud', '여러 가수', "'93 내일은 늦으리", '옴니버스', '1993'),
    ('tomorrow94', 'MPREb_oQ0jS4MjMjh', '여러 가수', "'94 내일은 늦으리", '옴니버스', '1994'),
    ('tomorrow95', 'MPREb_SPXQQgRd7zl', '여러 가수', "'95 내일은 늦으리", '옴니버스', '1995'),
    # 주주클럽 1집: YouTube Music 에 「JuJu Club - 16／20」(1997, Release - Topic)으로 곡 이름만 중국어로 붙어 있음. 곡 순서 ·
    # 길이가 1집과 같아(공주병 2:46 … 이젠 아니야 2:08) 아래 TITLES 로 한글 이름을 붙임
    ('juju1', 'MPREb_r5SqANvY73g', '주주클럽', '16/20', '1집', '1996'),
    ('delispice1', 'MPREb_Ijo9c3A37Qi', '델리 스파이스', 'Deli Spice', '1집', '1997-08'),
    ('carnival1', 'MPREb_I5dh2udoFhG', '카니발', 'Carnival', '1집', '1997'),
    ('jaurim1', 'MPREb_zgP10FEDQyS', '자우림', 'Purple Heart', '1집', '1997-11'),
    ('choyongpil14', 'MPREb_1fUXdwhebFw', '조용필', '슬픈 베아트리체', '14집', '1992'),
    ('choyongpil15', 'MPREb_FW4lslREQdz', '조용필', '조용필과 위대한 탄생', '15집', '1994'),
    ('choyongpil16', 'MPREb_arqZgCLleyz', '조용필', '조용필 16집', '16집', '1997'),
    ('ses1', 'MPREb_PkbMNfInkOM', 'S.E.S.', "I'm Your Girl", '1집', '1997-11'),
    # 팝(진열장의 「POP」 칸): 1997년 12월까지 나온 앨범. 몇 집 자리에 「팝」(사운드트랙은 「영화 음악」), 게임은 g 로 가요와 나눔
    ('mj_history', 'MPREb_L7mH5RJKKdI', '마이클 잭슨', 'HIStory: Past, Present and Future, Book I', '팝', '1995-06', 'pop'),
    ('mariah_daydream', 'MPREb_GuHtmBJvFDN', '머라이어 캐리', 'Daydream', '팝', '1995-10', 'pop'),
    ('whitney_bodyguard', 'MPREb_xROe3voWYDT', '휘트니 휴스턴', 'The Bodyguard', '영화 음악', '1992-11', 'pop'),
    ('kennyg_breathless', 'MPREb_0fxDmFuoggV', '케니 G', 'Breathless', '팝', '1992-11', 'pop'),
    ('celine_falling', 'MPREb_5QAcKTMgQOt', '셀린 디온', 'Falling into You', '팝', '1996-03', 'pop'),
    ('boyz2men_ii', 'MPREb_n2Pg2ZnIJ3J', '보이즈 투 멘', 'II', '팝', '1994-08', 'pop'),
    ('toni_secrets', 'MPREb_y1ipkqyiD6U', '토니 브랙스턴', 'Secrets', '팝', '1996-06', 'pop'),
    ('mariah_musicbox', 'MPREb_UoxHwhB2Shb', '머라이어 캐리', 'Music Box', '팝', '1993-08', 'pop'),
    ('bonjovi_crossroad', 'MPREb_rRL8Dn4aZs7', '본 조비', 'Cross Road', '팝', '1994-10', 'pop'),
    ('clapton_unplugged', 'MPREb_RVp041kmqJ2', '에릭 클랩턴', 'Unplugged', '팝', '1992-08', 'pop'),
    ('fugees_score', 'MPREb_8ftRmNMBmlj', '퓨지스', 'The Score', '팝', '1996-02', 'pop'),
    ('oasis_morningglory', 'MPREb_a4ykLfcnJZV', '오아시스', "(What's the Story) Morning Glory?", '팝', '1995-10', 'pop'),
    ('sting_ten', 'MPREb_KhruEnpVbAi', '스팅', "Ten Summoner's Tales", '팝', '1993-03', 'pop'),
    ('mrbig_lean', 'MPREb_7NrdBSXTvbW', '미스터 빅', 'Lean Into It', '팝', '1991-03', 'pop'),
]
# 퍼 가기를 막은 음원 → 같은 녹음의 공식 영상(음반사 · 가수 채널): tapes_embed.mjs 로 재생을 확인한 것만
ALT = {
    # 보이즈 투 멘 「II」: Boyz II Men - Topic 의 열한 곡이 막힘 → 가수 채널의 같은 녹음(길이가 1초 안으로 같음)
    'dsdlw_E4WdI': 'HqU58QmdFfU', 'YWqbZG6nsFc': 'vvJ-P0W4Q0Q', 'qxrluU0JESU': 'G5CuRJtFhjs', 'Q5jMHgf0rQM': 'cAzrX2Vsp_E',
    'PB2fPMsCP9k': '_0NMSM6R1rU', 'xWiiyi9xNkk': 'YdQLt9nriOU', 'l5haOvQ_EGg': '-RNwKAu0ds4', 'rKberxML1k4': 'OkPvMohZ7og',
}
# 같은 녹음의 공식 영상이 모두 막혀 있으면 → 그 곡의 다른 공식 녹음(음반사 · 가수 · 방송사 채널): 영상 id, 길이(초),
# 속지에 적는 말[, 영상에서 그 곡이 시작하는 초]. 1997년 7월 전의 녹음(방송 무대 · 라이브 앨범)을 먼저, 없으면 뒤의 녹음.
# 시작 초가 있으면 그 영상은 여러 곡이 든 것이고, 길이는 그 초부터 영상 끝까지. 게임은 그 초부터 튼다(src/tapes.js)
# (2026-12-13 에 가요 열한 곡을 막힌 것으로 보고 바꾸었으나, 127.0.0.1 에서 본 탓이었음: 게임 사이트에서는 모두 재생되어
# 2026-12-15 에 앨범 음원으로 되돌림. 사용자가 고름)
ALT_LIVE = {
    # 보이즈 투 멘: 같은 녹음이 가수 채널에 없는 두 곡 → 공식 뮤직비디오(가수 채널)
    '_ZXVH8EMQp8': ('fV8vB1BB2qc', 260, '뮤직비디오'),                         # 「I'll Make Love To You」
    'hj4lXeF_Dvg': ('jSUSFow70no', 352, '뮤직비디오'),                         # 「On Bended Knee」
}
# 대체 녹음을 찾지 못한 곡(2026-12-15): 보이즈 투 멘 「Khalil (Interlude)」, 휘트니 휴스턴 「The Bodyguard」의 「Trust In Me」
# (Joe Cocker · Sass Jordan)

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


def fetch(only=()):
    old = {a['id']: a for a in json.load(open(RAW))} if only and os.path.exists(RAW) else {}
    raw = []
    for key, bid, artist, album, *_ in ALBUMS:
        if only and key not in only:
            if key in old:
                raw.append(old[key])
            continue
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


# 영문 번역을 괄호 없이 이어 붙인 곡 이름(YouTube Music 의 표기) → 앨범의 한글 이름: 영상 id → 이름
TITLES = {
    'UUU8r4StYPo': '삐걱삐걱', '50sbbyx2Vp0': '가버려', '7-gEdTt-xpE': '해변으로 가요 Pt. 2',
    'k_kxpxcVh5c': '거짓말이야 (Radio Version)', 'eubHa0156Is': '무아지경', 'q-goc8nDMRg': 'DOC와 춤을…',
    'SEym8khDy1Y': '꼴통일기', 'sjAZWUSALpE': '5분 대기조', '9dOy3-qSvrw': '미안해', 'B5zA-jX1rvY': '모르겠어?',
    '-AHin-hDGXI': '뱃놀이', 'yZDcKAZLWDE': '마음대로 해', 'a5oXuVlGYII': '삐걱삐걱 (Instrumental)',
    # 서태지와 아이들 2 · 3집(YouTube Music 의 영문 이름 → 앨범의 이름)
    'dghgOkrusEo': 'Yo! Taiji!', 'QNQI5J2gHl4': '하여가', 'ReER2T3NGHg': '우리들만의 추억', 'q5seUadBF3Y': '죽음의 늪',
    '3xQ1ZgxqrBk': '너에게', 'wVC9ENi6Xco': '수시아', 'GQDZlZUEapA': '마지막 축제', 'dvrkN6C8ZtU': '우리들만의 추억 (Inst.)',
    'Hh7bhlkdWO8': 'Yo! Taiji!', '3hzlBDUBxec': '발해를 꿈꾸며', 'nWTexDh7uQw': '아이들의 눈으로', '7WdQHRktpbA': '교실 이데아',
    'vLY45rBAYFg': '내 맘이야', 'eZeXkHPvDH8': '제킬 박사와 하이드', 'JRjU4XEiuQM': '영원', 'ZSlj6i6JuwA': '발해를 꿈꾸며 (Inst.)',
    'cTz2JvocQII': '널 지우려 해',
    '-5f7L0-GD2w': '나는 쓰레기야 Part 1',
    'wecpRs9p00E': '챠우챠우 - 아무리 애를 쓰고 막아 보려 해도 너의 목소리가 들려',   # 델리 스파이스 1집(하이픈 앞뒤 띄움)      # 넥스트 3집: 「I`m useless Part.1 - 나는 쓰레기야 Part 1」
    # 주주클럽 1집(YouTube Music 의 중국어 이름 → 앨범의 이름)
    '5-FSQ_yTCoc': '공주병', 'eL9J31knS9M': '16/20 (열여섯 스물)', 'EKyaH2CJnAo': '나는 나', 'Oft_v7wbKN8': '돈이 드니',
    '1SGThjA3q-8': '내가 널 원할 때', 'eRS7_7BHVB4': '보고 싶다는', 'fFQmRUiqDKA': '내 맘대로', 'sQJTS6vPhAI': '너 정말 너무 고마워',
    'Lq9aaeKkcgQ': '지금 생각하면', 'jJYmraxTbTs': '이젠 아니야', 'Lfv0k-bQ3Kg': '16/20 (Dance Remix)', 'rPeupRhMuQo': '공주병 (Dance Remix)',
}


def clean(t):
    if not re.search(r'[가-힣]', re.sub(r'\(.*?\)', '', t)):
        return t.strip()                         # (영문 곡 이름: 그대로)

    def drop(m):
        body = m.group(1)
        return m.group(0) if KEEP.search(body) or re.search(r'[가-힣\u4e00-\u9fff]', body) else ''
    return re.sub(r'\s+', ' ', re.sub(r'\s*\(([^()]*)\)', drop, t)).strip()


# 뒤의 재발매에 더한 곡(1997년의 테이프에 없음): 앨범 id → 곡 번호(0부터)
DROP = {
    'seotaiji2': list(range(8, 16)),    # '94 마지막 축제 라이브 다섯, 하여가 리믹스 · TV Edit, 죽음의 늪 '05 Zero
    'seotaiji3': list(range(9, 16)),    # '95 하늘로 가는 이별 라이브 여섯, 교실 이데아 '07 리믹스
    'seotaiji4': [10, 11, 12],          # 슬픈 아픔 · 필승('04 Zero 라이브), Come Back Home('07 리믹스)
    'fugees_score': [13, 14, 15, 16],   # Expanded Edition: Fu-Gee-La 리믹스 셋, Mista Mista
    'mrbig_lean': [12, 13, 14],         # Expanded: Alive and Kickin' · Green-Tinted Sixties Mind · To Be With You 의 다른 판
}
# 앨범에 없는 곡을 테이프 B면 끝에 더함: 앨범 id → 곡들(속지에 n 으로 어디 곡인지 적음)
EXTRA = {
    # 자우림의 첫 곡 「Hey Hey Hey」는 영화 「꽃을 든 남자」 사운드트랙(1997년 여름 방송 무대). 그 음반은 YouTube Music 에 없어
    # 자우림 채널(「일탈」과 같은 Topic)의 음원을 1집 테이프 끝에 붙임
    'jaurim1': [{'t': 'Hey Hey Hey', 'v': 'gd0XglVIUhI', 's': 175, 'n': '영화 「꽃을 든 남자」 사운드트랙'}],
}
# 곡 이름에서 덜어 낼 꼬리표: 앨범 id → 정규식(앨범 전체가 라이브라 곡마다 붙은 것)
STRIP = {'clapton_unplugged': r'\s*\(Acoustic Live\)$'}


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
    for key, bid, artist, album, no, ym, *g in ALBUMS:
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
            tr.append({'t': TITLES.get(t['v']) or re.sub(STRIP.get(key, r'(?!)'), '', clean(t['t'])), 'v': v, 's': s, **({'y': 1} if y else {}), **({'n': note} if note else {}), **({'o': o[0]} if o else {})})
        tr += EXTRA.get(key, [])
        a, b = sides(tr)
        tapes.append({'id': key, 'artist': artist, 'album': album, 'no': no, 'released': ym, **({'g': g[0]} if g else {}),
                      **({'c': covers[key]} if covers.get(key) else {}), 'a': a, 'b': b})
        print(f'{artist} {album}: A {len(a)} · B {len(b)}')
    json.dump({'tapes': tapes}, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(OUT)


if __name__ == '__main__':
    if sys.argv[1] == 'fetch':
        fetch(sys.argv[2:])
    else:
        {'covers': covers, 'build': build}[sys.argv[1]]()
