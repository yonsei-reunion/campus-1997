"""연세로(「제2백양로」)의 연고전 응원 현수막 (1997년 9월, reference/고증/4.10.9).

연세춘추 「제2백양로의 파란물결」(reference/1997_제2백양로_연고전현수막.jpg)의 푸른 현수막 여덟 장을 9월(연고전 무렵, 은행잎이 푸른 때)에만 연세로에 건다.
사진은 y -785 m 건널목(가운데 줄에서 0.9 m 서쪽, 눈높이)에서 북쪽을 본 망원 사진으로 읽었다. 장마다 사진에서 읽은 것:
카메라에서의 거리(천의 너비와 윗변 높이 두 가지로 측정한 비의 평균, 맨 앞 장 35 m 로 둠), 천 가운데가 길 가운데에서 동쪽으로
치우친 거리, 두 끝의 윗변 높이(길 위), 천의 길이. 천은 길이 8.8 m 에 높이 1.1 m (8 : 1).

build_campus.py 가 banners(trees, props, ground) 를 campus.json 의 banners 끝에 더한다(ground 는 그 좌표계의 땅 높이).
"""
import math

import numpy as np

CAM = (-0.9, -785.0)             # 사진의 카메라: 길 가운데에서 동쪽으로 (m), y
D1 = 35.0                        # 맨 앞 장까지 (m): 사진만으로는 초점 거리와 묶여 정해지지 않아, 여덟 장이 굴다리 앞에 드는 값으로
DEPTH = 1.1
# 연세로의 가운데 줄 (tools/sinchon_rotary.py ARMS['yonsei'] 의 점)
MID = [(-98.6, -962.0), (-98.4, -945.0), (-98.25, -912.0), (-97.5, -885.0), (-96.4, -850.0), (-95.2, -810.0), (-94.3, -780.0),
       (-94.4, -740.0), (-94.0, -700.0), (-94.0, -455.0)]
# (거리의 비, 동쪽으로 치우침, 서쪽 끝 · 동쪽 끝 윗변의 길 위 높이, 길이, 구호, 가게, 읽은 정도)
ROWS = [
    (1.00, 0.4, 6.05, 6.05, 8.8, '독수리여! 본질을 꿰뚫는 이성으로', '복성각'),
    (1.35, 0.8, 5.75, 5.3, 8.8, '거친파도 헤치고 나가자. 연세!', '먹쇠식당'),
    (2.05, -0.9, 5.75, 5.75, 8.8, '주색가무를 갖춘자여! 연고전이 그대를 기다린다', '다복주점'),
    (2.55, -0.15, 5.75, 5.75, 8.8, 'ENJOY! THIS IS BEAUTIFUL!', 'SLAMMERS 337-8169'),
    (3.15, 0.4, 5.3, 5.3, 8.0, '그 이름 찬란히 빛나라. 연세여!', 'YESSS'),
    # 구호는 끝의 「세상아.」만 읽힘(앞은 앞 장에 가림): 앞말은 채운 것
    (3.72, -0.2, 5.15, 5.15, 8.8, '연세의 함성을 들어라 세상아.', '독수리 당구장'),
    # 가게 이름은 읽히지 않음
    (5.5, -0.6, 4.7, 4.7, 8.2, '연고전! 연세의 승리를 위한 축제', ''),
    # 맨 끝 장은 글이 읽히지 않음: 채운 것
    (6.65, 0.0, 4.6, 4.6, 8.8, '연고전이 열리는 날, 신촌이 푸르다', ''),
]
WHO = '연세대학교 응원단'


def mid(y):
    """길 가운데의 x 와 길의 방향(북쪽으로)"""
    ys = [p[1] for p in MID]
    x = float(np.interp(y, ys, [p[0] for p in MID]))
    x1 = float(np.interp(y + 1.0, ys, [p[0] for p in MID]))
    n = math.hypot(x1 - x, 1.0)
    return x, ((x1 - x) / n, 1.0 / n)


def banners(trees, props, ground):
    """campus.json banners 의 항목들. 줄은 그 끝 쪽 보도의 가장 가까운 은행나무나 가로등 기둥에 맨다."""
    posts = [(t[1], t[2]) for t in trees if t[0] == 'ginkgo' and -112 < t[1] < -80 and -800 < t[2] < -500]
    posts += [(p[1], p[2]) for p in props if p[0] == 'lamp_arm' and -112 < p[1] < -80 and -800 < p[2] < -500]
    out = []
    for k, (r, off, tw, te, ln, text, shop) in enumerate(ROWS):
        y = CAM[1] + D1 * r
        xc, (tx, ty) = mid(y)
        ex, ey = ty, -tx                             # 동쪽
        z0 = ground(xc, y)
        ends = []
        for side, top in ((1, te), (-1, tw)):        # 동쪽 끝, 서쪽 끝
            px, py = xc + ex * (off + side * ln / 2), y + ey * (off + side * ln / 2)
            cand = [q for q in posts if side * ((q[0] - xc) * ex + (q[1] - y) * ey) > abs(off) + ln / 2 + 0.5]
            q = min(cand, key=lambda q_: math.hypot(q_[0] - px, q_[1] - py))
            assert math.hypot(q[0] - px, q[1] - py) < 12.0, (k, side, q)
            ends.append(([round(px, 2), round(py, 2), round(z0 + top, 2)], [round(q[0], 2), round(q[1], 2), round(z0 + top + 0.3, 2)]))
        out.append(dict(color='yongo', a=ends[0][0], b=ends[1][0], depth=DEPTH, ties=[ends[0][1], ends[1][1]],
                        text=text, shop=shop, sub=WHO, only='september'))
    return out
