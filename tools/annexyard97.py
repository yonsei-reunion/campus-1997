"""학생회관 별관 · 덱 앞마당의 화단과 연석, 1997년 (reference/고증/4.5.4 「앞마당의 화단과 연석: 사진과 스캔」).

1997년 7월 원본 스캔 네 장(26/16 · 26/15 · 27/17 · 27/16)과 1996 · 1998 · 1999년 사진이 모두 같은 그림이고, 카메라를 푼
1997_학생회관.jpg 의 연석 줄이 그 위에 0.5 m 안에서 놓인다(tools/photofit 의 모형, 고증 3.3 「1997년 사진의 카메라」).
- ISLAND: 별관 앞 쐐기꼴 섬. ISLAND2: 그 서쪽 길 건너의 둘째 섬(북쪽 끝이 둥글고 남쪽이 넓음)
- BED: 별관 남쪽 끝과 덱 앞벽 · 앞 계단 북쪽 옆벽 사이의 긴 화단. 소나무 다섯과 낮은 생울타리
- LAWN: 서쪽 잔디의 동쪽 · 북쪽 · 남쪽 연석(백양로 쪽 가는 그대로)
- KNOLL: 진입로 동쪽 관목 띠의 아래 끝. 별관 서쪽 벽까지 이어진 관목 덩어리
- FORE: 별관 가게 앞 포장
땅의 높이는 바꾸지 않는다(스캔과 게임이 열린 자리에서 0.4 m 안). 심기가 끝난 뒤 부르고, 난수는 제 것만 쓴다.
"""
import math
import random

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

import union97

# 별관의 틀: 원점은 OSM 남서 모서리, u 는 남쪽 면을 따라 동쪽, v 는 서쪽 면을 따라 북쪽
ANNEX_O, ANNEX_A = (25.68, -27.72), math.radians(-14.3)


def annex_xy(u, v):
    c, s = math.cos(ANNEX_A), math.sin(ANNEX_A)
    return ANNEX_O[0] + u * c - v * s, ANNEX_O[1] + u * s + v * c


def _round(poly, r):
    return poly.buffer(-r).buffer(r, 8)


ISLAND = _round(Polygon([(13.0, -21.5), (20.75, -20.65), (16.4, -38.9), (14.95, -38.9)]), 0.5).union(Point(15.65, -38.6).buffer(0.72, 12))
ISLAND2 = _round(Polygon([(9.6, -32.7), (11.0, -32.7), (12.95, -49.9), (5.6, -48.3)]), 0.3).union(Point(10.3, -32.75).buffer(0.7, 12))
BED_KERB = ((24.2, -19.9), (15.55, -51.3))                 # 화단의 서쪽 연석
_stair_n = union97.STAIR['u'] + union97.STAIR['w'] / 2 + 0.4
_k = tuple(BED_KERB[1][i] + (BED_KERB[1][i] - BED_KERB[0][i]) * 0.1 for i in (0, 1))       # (the kerb's line on past the flight, cut at it)
BED = Polygon([BED_KERB[0], annex_xy(0.1, 7.3), annex_xy(0.1, 2.35), union97.uv97(88.5, 1.0), union97.uv97(55.0, 1.0), _k]).intersection(
    union97.uv_box(_stair_n, 120.0, -12.0, 12.0))
BED_END = max((c for c in BED.exterior.coords), key=lambda c: -c[1] - c[0])           # (its south-west corner, at the flight's foot)
LAWN = _round(Polygon([(-4.5, -46.5), (3.0, -48.0), (9.0, -22.6), (2.0, -23.2)]), 0.45)
KNOLL = Polygon([(15.6, -9.2), (14.55, -12.2), (14.35, -13.9), (14.9, -15.0), (15.9, -15.35), (20.2, -14.55), (24.3, -13.75),
                 annex_xy(0.1, 13.75), annex_xy(0.1, 25.4), (26.8, 1.6)])
FORE = Polygon([(24.55, -13.9), annex_xy(0.1, 13.75), annex_xy(0.1, 7.3), BED_KERB[0]])
VENT = (26.9, -11.4, 1.4)                                  # 관목 덩어리 안 네모난 콘크리트 환기구(가운데, 한 변)
# 다시 칠하는 넓이: 서쪽 잔디의 안쪽에서 덱 앞벽까지, 진입로 어귀의 남쪽에서 앞마당 포장의 북쪽 가까지
_SOUTH = ((-3.4, -46.9), (3.0, -48.1), (5.6, -48.3), (12.95, -50.0), BED_END)
ZONE = unary_union([Polygon([(1.9, -21.0), (8.5, -19.0), (14.3, -16.5), (14.3, -14.0), (24.5, -13.6), annex_xy(0.1, 13.75), annex_xy(0.1, 7.3),
                             BED_KERB[0], BED_KERB[1], *_SOUTH[::-1]]).buffer(0),
                    Polygon([(15.2, -9.6), (13.85, -11.15), (12.95, -12.3), (12.4, -12.4), (12.4, -17.2), (25.0, -17.2), (25.0, -13.0)]), KNOLL, BED, ISLAND2, FORE]).buffer(0.02).buffer(-0.02)
SOUTH_PAVE = Polygon([*_SOUTH, (14.1, -57.6), (3.0, -56.4), (2.2, -51.3), (-4.4, -50.4)])     # 전의 잔디가 앞마당 포장 쪽으로 넘어간 자리

# 덱 앞 화단의 소나무: 자리는 1999년 5월 스캔 두 장(27/16 · 26/16)의 수관과 1997년 사진의 방위(둘이 1 m 안), 키는 사진
PINES = [(23.0, -25.2, 0.44), (21.4, -31.1, 0.52), (19.9, -36.8, 0.47), (18.6, -42.8, 0.36), (17.6, -49.2, 0.4)]
OLD_PINES = ((16.4, -25.0), (16.3, -32.2))                 # 섬의 소나무 둘: 낮게 깎은 둥근 관목이었음. 화단의 앞 둘로 옮김
TREE2 = ((10.15, -45.37), (9.4, -46.0, 1.0))               # 둘째 섬의 큰 나무(전에 잔디에 서 있던 어린 느티나무)
# 섬의 다듬은 둥근 관목: (종류, x, y, 크기). 지름은 스캔의 수관. 가장 큰 것(지름 4.6 m)은 높이 1.2 m 의 여섯이 한 덩어리로 자란 것으로
ROUND = [('topiary_round', 13.75, -22.3, 0.95), ('topiary_round', 20.0, -21.35, 0.9), *[('topiary_dome', 16.5 + dx, -25.4 + dy, 1.12) for dx, dy in ((0.0, 0.0), (-1.05, 0.55), (1.05, 0.7), (-0.75, -1.1), (0.8, -1.0), (0.1, 1.3))],
         ('topiary_dome', 16.1, -32.4, 1.32), ('topiary_round', 15.65, -38.55, 0.88),
         ('topiary_round', 10.3, -32.8, 0.78), ('topiary_dome', 10.05, -38.3, 1.35), ('topiary_round', 6.5, -47.7, 0.85),
         ('topiary_round', 12.1, -49.1, 0.85), ('topiary_round', 25.3, -21.7, 0.95)]
CAR97 = (20.15, -29.2, math.radians(76.0))                 # 1997년 7월 섬과 화단 사이 길에 서 있던 짙은 승용차
LANE = [(13.9, -50.2), (18.2, -36.2), (22.3, -21.0), (22.1, -16.8)]        # 그 길(OSM 의 보행로가 섬과 화단을 가로질렀음)
BOARD = (5.6, -30.8)                                       # 잔디의 흰 판(1997 · 1999년 스캔): 학생회관 앞 게시판의 자리


def paint(ops, draw_poly, layers=('_yz', '_yg', '_yp', '_gp', '_gd', '_gw', '_ga')):
    """게임이 읽는 땅 지도의 칠(ops: SPLAT_OPS)을 이 넓이에서 걷고 아스팔트 · 포장 · 잔디를 다시 칠한다"""
    zone = ZONE.buffer(0)
    for ly in layers:
        for g in (zone, SOUTH_PAVE):
            ops.append(('poly', ly, list(g.exterior.coords), 0))
    lawns = (LAWN, ISLAND, ISLAND2, BED, KNOLL)
    draw_poly('dirt', zone, 0, pre=False)
    draw_poly('pavers', zone, 0, pre=False)
    draw_poly('asphalt', zone, pre=False)
    draw_poly('dirt', SOUTH_PAVE, 0, pre=False)
    draw_poly('asphalt', SOUTH_PAVE, 0, pre=False)
    draw_poly('pavers', SOUTH_PAVE, pre=False)
    draw_poly('asphalt', FORE, 0, pre=False)
    draw_poly('pavers', FORE, pre=False)
    for g in lawns:
        draw_poly('asphalt', g, 0, pre=False)
        draw_poly('pavers', g, 0, pre=False)
    # (the lawn's west part, over the edge of the zone, as it was: lawn)


def plant(out, find_at, band):
    """심은 것을 제자리에서 고친다. out: campus.json 의 목록들, band: 진입로 동쪽 관목 띠(그 아래 끝의 관목을 바꿈).
    돌려주는 것: 요약"""
    rnd = random.Random(9745)
    trees, shrubs, cars = out['trees'], out['shrubs'], out['cars']
    for (x, y), p in zip(OLD_PINES, PINES):
        find_at(trees, x, y, 'pine')[1:4] = list(p)
    (x, y), p = TREE2
    find_at(trees, x, y, 'zelkova_young')[1:4] = list(p)
    for p in PINES[2:]:
        trees.append(['pine', *p, round(rnd.uniform(0, 6.28), 2)])
    # shrubs: what stood in the yard goes; the band's own mounds stay up the drive, loose ones at its foot
    n0 = len(shrubs)
    low = KNOLL.union(band.intersection(Polygon([(10, -9.3), (40, -9.3), (40, -7.5), (10, -7.5)])))
    foot = band.intersection(Polygon([(10, -20), (40, -20), (40, -7.5), (10, -7.5)]))
    clear = unary_union([ZONE, SOUTH_PAVE, low, foot])
    shrubs[:] = [s for s in shrubs if not clear.contains(Point(s[1], s[2]))]
    gone = n0 - len(shrubs)
    n1 = len(shrubs)
    put = lambda k, x, y, sc, a=None: shrubs.append([k, round(x, 2), round(y, 2), round(sc, 2), round(rnd.uniform(0, 6.28) if a is None else a, 3)])
    for k, x, y, sc in ROUND:
        put(k, x, y, sc)
    taken = [Point(t[1], t[2]).buffer(0.9) for t in trees if clear.buffer(2).contains(Point(t[1], t[2]))]
    vent = Point(VENT[0], VENT[1]).buffer(1.5)

    def fill(area, step, kind, lo, hi):
        """a loose cover of one kind over an area: rows step apart, every other one shifted by half"""
        x0, y0, x1, y1 = area.bounds
        j, y = 0, y0
        while y < y1:
            x = x0 + (step / 2 if j % 2 else 0.0)
            while x < x1:
                px, py = x + rnd.uniform(-.2, .2), y + rnd.uniform(-.2, .2)
                sc = rnd.uniform(lo, hi)
                p = Point(px, py)
                if area.contains(p) and not vent.contains(p) and not any(t.contains(p) for t in taken):
                    put(kind, px, py, sc)
                x += step
            y += step * 0.87
            j += 1
    # the knoll: one mass of loose evergreen shrubs, a margin of grass along its kerb (the 1997 photo's foreground)
    fill(low.difference(LineString([(14.3, -9.0), (14.35, -13.9), (14.9, -15.0), (15.9, -15.35), (20.2, -14.55), (24.3, -13.75),
                                    annex_xy(0.1, 13.75)]).buffer(1.35)).difference(Polygon([annex_xy(-1.0, 0), annex_xy(1, 0), annex_xy(1, 30), annex_xy(-1.0, 30)])),
         1.45, 'topiary_dome', 0.85, 1.1)
    # the bed: a low clipped hedge inside its kerb, low shrubs behind it under the pines
    a, b = BED_KERB
    d = math.hypot(b[0] - a[0], b[1] - a[1])
    t, n = ((b[0] - a[0]) / d, (b[1] - a[1]) / d), (-(b[1] - a[1]) / d, (b[0] - a[0]) / d)     # (n: into the bed, east)
    s = 2.6
    while s < d - 1.4:
        put('hedge_low', a[0] + t[0] * s + n[0] * 0.95, a[1] + t[1] * s + n[1] * 0.95, rnd.uniform(0.9, 1.0), math.atan2(t[1], t[0]))
        s += 1.75
    fill(BED.buffer(-0.9).difference(LineString([a, b]).buffer(1.9)), 1.5, 'topiary_dome', 0.42, 0.62)
    # the four cars of the 2008 skyview before the shops: one goes where the July 1997 scans have a dark one
    mine = [c for c in cars if ZONE.contains(Point(c[1], c[2]))]
    cars[:] = [c for c in cars if not any(c is m for m in mine[1:])]
    if mine:
        mine[0][:5] = ['sedan', CAR97[0], CAR97[1], round(CAR97[2], 3), 7]
    out['parking'] = [l for l in out['parking'] if l.get('name') != '학생회관 별관 앞']
    moved = 0
    for p in out['paths']:                       # (OSM's walk across the island and the bed: on the lane between them)
        if len(p['pts']) == 4 and math.hypot(p['pts'][0][0] - 13.8, p['pts'][0][1] + 34.5) < 0.3:
            p['pts'] = [list(q) for q in LANE]
            moved += 1
    return dict(shrubs_gone=gone, shrubs=len(shrubs) - n1, cars=len(mine), paths=moved)
