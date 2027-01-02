"""중앙도서관 테라스 발치의 관목 띠 (reference/고증/3.2.1 「발치의 관목 띠」).

게임은 네모난 회양목 덩이(hedge_blob)를 두 줄로 촘촘히 심어, 바깥 줄이 연석을 덮고 찻길로 0.9 m 까지 나왔다. 원본 스캔
(1996년 겨울 · 1997년 7월 · 1999년 5월)에서는 낮고 둥근 관목과 좁고 높은 원뿔꼴이 번갈아 선 한 줄이고, 연석이 그 바깥에
드러나 있다. 띠의 네 모서리는 둥글고, 남쪽 끝 계단 앞은 끊겨 있다.
build_campus.py 가 무작위 심기 뒤의 칠(paint)과 목록(plant)에서 부른다(난수를 뽑지 않고, 땅의 높이는 바꾸지 않음).
"""
import math

from shapely.geometry import Point
from shapely.ops import unary_union

from libnorth97 import rect, so

KERB_E = 12.9                            # 정면 쪽 연석(o): 1997 · 1999년 아홉 장에서 12.8 ~ 13.1
KERB_S = -11.35                          # 남쪽 끝의 연석(s)
WALL_E, WALL_S = 9.8, -8.6               # 테라스 옹벽(build_campus.py LIB97 depth · south)
GAME_E, GAME_N = 13.4, 87.6              # 게임이 심기 전에 칠한 띠의 동쪽 · 북쪽 가(LIB97 band, 테라스 북쪽 띠)
# 띠의 세 토막: (s0, s1, o0, o1), 둥근 모서리 (s, o 의 어느 끝인지, 반지름)
EAST_S = (KERB_S, 28.5, WALL_E, KERB_E)
EAST_N = (47.9, 85.3, WALL_E, KERB_E)
SOUTH_E = (KERB_S, WALL_S, -14.6, KERB_E)
SOUTH_W = (KERB_S, WALL_S, -44.5, -19.3)

# 낮고 둥근 것 D(topiary_dome), 원뿔꼴 C(topiary_cone), 넓고 높은 것 E(topiary_egg): (종류, s, o, 크기 m). 크기는 D 는 반지름,
# C · E 는 높이. 자리는 1999년 다섯 장의 실루엣(1996 · 1997년 장과 0.5 m 안), 높이는 1996년 겨울 테라스 바닥의 그림자 끝
EAST = [('D', -8.0, 11.5, 1.6), ('C', -5.1, 11.5, 4.1), ('D', -1.8, 11.45, 1.65), ('C', 1.45, 11.5, 4.2), ('E', 5.0, 11.5, 4.1),
        ('C', 8.6, 11.5, 4.2), ('D', 11.55, 11.45, 1.5), ('C', 14.95, 11.5, 4.55), ('D', 18.5, 11.5, 1.7), ('C', 21.5, 11.5, 4.1),
        ('E', 25.4, 11.35, 3.6),
        ('E', 51.5, 11.65, 4.3), ('C', 55.25, 11.5, 4.55), ('D', 58.7, 11.55, 1.75), ('C', 61.95, 11.5, 4.45), ('E', 65.4, 11.45, 3.5),
        ('C', 68.75, 11.5, 4.55), ('D', 72.1, 11.65, 1.85), ('C', 75.75, 11.5, 4.9), ('D', 79.3, 11.45, 1.6), ('C', 82.7, 11.25, 4.2)]
SOUTH = [('D', -9.9, -43.5, 0.9), ('C', -10.0, -40.3, 4.0), ('D', -10.0, -37.1, 1.3), ('C', -10.0, -33.9, 4.0), ('D', -10.0, -30.4, 1.5),
         ('C', -10.0, -27.2, 4.0), ('D', -10.0, -24.0, 1.0), ('D', -10.0, -13.2, 0.8), ('D', -10.0, -10.4, 1.45), ('C', -10.0, -7.3, 4.0),
         ('D', -10.0, -3.5, 1.45), ('C', -10.0, -0.4, 4.0), ('D', -10.1, 3.4, 1.65), ('C', -10.0, 6.6, 4.0), ('D', -9.95, 9.3, 1.5)]
KIND = {'D': ('topiary_dome', 1.1), 'C': ('topiary_cone', 2.48), 'E': ('topiary_egg', 3.38)}   # (크기 1 배의 반지름 · 높이: blender/shrubs.py)


def _corner(s, o, ds, do, r):
    """(s, o) 모서리에서 안쪽(ds, do = ±1)으로 반지름 r 의 둥근 모서리 바깥 조각"""
    sq = rect(*sorted((s, s + ds * r)), *sorted((o, o + do * r)))
    return sq.difference(Point(so(s + ds * r, o + do * r)).buffer(r, 24))


def _band():
    return rect(WALL_S - 4.0, GAME_N, WALL_E, GAME_E).union(rect(WALL_S - 4.0, WALL_S, -44.5, GAME_E))


def bed():
    """잔디로 남는 띠"""
    cut = [_corner(EAST_S[0], KERB_E, 1, -1, 3.2), _corner(EAST_S[1], KERB_E, -1, -1, 1.6), _corner(EAST_N[0], KERB_E, 1, -1, 1.3),
           _corner(EAST_N[1], KERB_E, -1, -1, 3.0), _corner(KERB_S, SOUTH_E[2], 1, 1, 1.9), _corner(KERB_S, SOUTH_W[3], 1, -1, 1.9)]
    return unary_union([rect(*q) for q in (EAST_S, EAST_N, SOUTH_E, SOUTH_W)]).difference(unary_union(cut))


def paint():
    """(아스팔트, 보도블록): 정면 쪽 연석 바깥은 찻길의 아스팔트, 남쪽 끝의 바깥과 계단 앞은 그 앞 길의 보도블록"""
    wall = rect(0.0, 77.0, 0.0, WALL_E)
    b = bed()
    east = unary_union([rect(-12.6, 28.5, 9.0, GAME_E + 0.1), rect(47.0, GAME_N, 9.9, GAME_E + 0.1)]).difference(unary_union([b, wall]))
    east = east.difference(rect(WALL_S, 85.4, 0.0, WALL_E))
    south = rect(-12.6, WALL_S, -44.3, 9.0).difference(b)
    return [east], [south]


def plant(shrubs):
    """띠의 네모난 덩이를 빼고 스캔의 한 줄을 목록 끝에. 돌려주는 것: (뺀 수, 더한 수)"""
    zone = _band().buffer(0.3)
    n = len(shrubs)
    shrubs[:] = [s for s in shrubs if not (s[0] == 'hedge_blob' and zone.contains(Point(s[1], s[2])))]
    out = n - len(shrubs)
    for k, (kind, s, o, size) in enumerate(EAST + SOUTH):
        name, unit = KIND[kind]
        shrubs.append([name, *(round(c, 2) for c in so(s, o)), round(size / unit, 2), round(2.399 * k % (2 * math.pi), 2)])
    return out, len(EAST + SOUTH)
