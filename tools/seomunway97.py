"""서문 밖에서 정문까지 걷는 길의 서쪽 반: 연희로10길 끝에서 성산로로 내려가는 골목(지금의 성산로17길)과 그 앞 성산로
(x -640 .. -461) (reference/고증/3.22.1_서문에서_성산로까지.md).  tools/build_campus.py 와 gate_town.py 가 부른다.

    info = seomunway97.grade(Hn, X, Y, keep, sample)   # 땅: 골목 바닥 · 성산로 보도(다른 땅 고치기가 다 끝난 뒤)
    seomunway97.layout(town, extra, road, HW, R2)      # gate_town.layout 끝: 성산로의 칠 · 연석 · 차로 · 보도 · 걷는 구역
    asph, dirt = seomunway97.paint()                   # 골목 · 성산로로 나가는 어귀, 공사터
    seomunway97.houses(ground) · site(ground)          # 골목가 연희동 집, 담 · 대문 · 전봇대 · 공사장 가림막
    seomunway97.trees(...) · shrubs() · cars() · pack(...)
    d = seomunway97.mouth_deck(Hn, X, Y, gx, step, half, sample, top)   # 어귀 위 마당의 덱(땅을 읽는 일이 다 끝난 뒤)

Frame: campus metres, x east, y north.  Nothing here draws from build_campus.py's `rng`.

- Plan: the 1997-07-28 scan 26/16 (0.13 m/px; 26/15 beside it) and the leafless one of 1996-12-23, laid on the game's
  ground.  The lane is OSM 2026's 성산로17길 (way 379198790) to 2 m.  Houses: OSM's outline where the 1997 roof lies on
  it, else the 1997 roof read off the scan; each roof's height is the scans' (26/15 x 26/16, four windows a roof).
- Heights along the lane: both years' pairs every 8 m, three points across (within 1.5 m of each other for the most
  part), smoothed: 33.2 m at the junction, 43.6 m at the top, 31 m where it meets 성산로.
- 성산로 west of the game's end: s along west_ground.NW_LINE (smoothed), o north of it, read off both years' scans
  straightened along it: 28 - 30 m from kerb to kerb and four lanes a way, going on from tools/seongsan97.py's.
- The walls', gates' and poles' make: the Kakao roadviews of May 2009 along the lane (4611112 - 4611134) and August
  2008 along 성산로 (206906 - 206930), seen for their kind only: which wall stood where in 1997 is not known.
"""
import json
import math
import os
import random

import numpy as np
import shapely
import shapely.ops
from scipy import ndimage
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from campuskit import smoothstep
import datum

# the lane's middle, 해발: from inside tools/seomun.py's LANE by its north-west end down to 성산로
LANE_V = [(-424.4, -2.9, 34.37), (-431.5, 3.5, 33.6), (-433.6, -2.2, 33.3), (-438.9, -11.0, 33.9), (-447.6, -21.2, 34.9), (-455.6, -28.2, 35.7),
          (-463.4, -34.9, 36.6), (-470.4, -40.2, 37.5), (-477.6, -44.8, 38.6), (-485.0, -49.5, 40.1), (-493.0, -53.5, 41.5),
          (-500.0, -60.0, 42.4), (-506.0, -66.5, 43.1), (-513.0, -72.5, 43.6), (-518.0, -77.0, 43.6), (-523.0, -82.0, 42.9),
          (-531.0, -87.0, 41.6), (-540.0, -92.5, 40.1), (-550.0, -99.0, 38.4), (-559.0, -105.0, 36.9), (-563.0, -109.0, 36.0),
          (-567.0, -117.0, 34.7), (-570.5, -125.0, 33.5), (-571.5, -135.0, 32.1), (-570.0, -143.0, 31.5), (-564.0, -151.0, 31.1),
          (-556.6, -160.0, 30.8), (-550.5, -169.0, 30.6)]
HALF = 2.7                          # wall to wall 6 m (the scan's dark band 5.4 - 6 m, the parked cars on it)
WALL_O = 0.35                       # the walls' middle past the asphalt's edge
# the pale paved yard where the lane comes out over 성산로 and runs down beside it behind a low retaining wall (the
# winter scan's long shadow, s 227 - 280 at o 18 - 19.5; OSM 2026 1441567926): its east and north sides, the wall closes it
MOUTH_E = [(-564.5, -112.0), (-566.5, -121.0), (-568.0, -131.0), (-566.0, -141.0), (-560.0, -150.0), (-553.5, -159.0), (-548.0, -168.0)]
MOUTH_W = [(-582.0, -134.0), (-580.0, -126.5), (-575.0, -120.5), (-569.0, -114.0)]
RET_S, RET_O = (233.0, 276.0), 18.3
# 학군단's drive out of the mouth's top, a pale track (26/16): the ground as it is
DRIVE = [(-564.0, -114.0), (-563.5, -125.0), (-561.5, -137.0), (-556.5, -144.5), (-548.0, -151.0), (-537.0, -159.0), (-529.0, -167.5)]
# side lanes leaving it (OSM 2026 421415361 · 463760128 · 379198784 · 444711465 · 379198785, all on the 1997 scan): half width, surface,
# the ground as it is under them
STUBS = [(2.3, 'asphalt', [(-431.5, 4.0), (-437.0, 13.5), (-443.0, 24.0), (-447.0, 31.0), (-455.0, 46.0)]),     # (연희로10길 on north-west)
         (1.3, 'asphalt', [(-470.0, -40.5), (-463.5, -42.5), (-450.0, -48.0), (-441.0, -47.5), (-435.0, -48.5), (-429.0, -45.0), (-424.0, -36.0)]),
         (1.6, 'asphalt', [(-499.0, -59.0), (-505.0, -50.0), (-514.0, -37.0), (-524.0, -22.0)]),
         (2.3, 'dirt', [(-519.5, -78.5), (-513.0, -84.0), (-506.0, -87.5), (-499.0, -92.0)]),
         (2.3, 'asphalt', [(-562.0, -108.5), (-575.0, -99.5), (-587.0, -92.0), (-598.0, -87.0)])]
JUNCTION = (-431.5, 3.5, 7.0)
# before 86 and 82 on 연희로10길 (shops on the lane in the 2010 · 2011 roadview, 고증 3.22 「서문 앞 가게」): paved, no wall
FORE = [(-392.0, -16.5), (-369.0, -18.5), (-371.5, -27.5), (-381.0, -23.0), (-384.0, -25.5), (-391.5, -22.0)]
# a building site at the lane's foot in July 1997 (a house in Dec. 1996): its ground as the map was first drawn
SITE97 = [(-581.5, -97.0), (-567.5, -106.5), (-581.0, -122.0), (-593.5, -111.0)]
# What stood there (고증 3.22.1 「어귀」): a concrete storey over 성산로's level, its top at 36.0 m in July 1997, October 1998 and May
# 1999 alike (the pairs of each year, correlation over 0.6), scaffold along its sides; the site's white cabin beside it
SLAB97, SLAB_Z = [(-582.0, -97.2), (-567.6, -106.6), (-579.2, -122.7), (-593.8, -111.2)], 36.0
CABIN97, CABIN_Z = ((-576.5, -124.5), (0.6, 0.8), 6.0, 2.4), 36.5
# The lane parts in two at the mouth: a paved way runs down north-west behind 성산로's sidewalk to its level, the upper yard goes
# on level with the lane; between them a retaining wall, from nothing at its south end to 3.5 m by the concrete (its top edge on
# the 1996, 1997 and 1999 frames within 0.4 m)
WEDGE = [(-579.3, -122.5), (-580.0, -126.6), (-577.5, -130.8), (-573.7, -135.2)]
# the low way's height 해발 by s at o 18.3 and its rise across (m/m); past s 279 성산로's sidewalk's own level
LOW_Z = [(246, 30.8), (258, 30.5), (261, 30.4), (264, 30.3), (267, 30.1), (270, 29.6), (273, 29.25), (276, 29.0), (279, 28.8)]
LOW_K = [(252, 0.23), (258, 0.23), (261, 0.2), (264, 0.13), (267, 0.12), (270, 0.1), (276, 0.0)]
# ... and the upper yard's: rows o, columns s
HIGH_S, HIGH_O = (250.0, 258.0, 261.0, 264.0, 267.0, 272.0), (24.0, 27.0, 30.0, 36.0)
HIGH_Z = [(31.2, 31.9, 32.5, 33.4, 33.7, 33.9), (31.8, 32.6, 33.2, 33.7, 33.8, 34.0), (32.2, 33.1, 33.5, 33.8, 33.9, 34.1), (32.8, 33.7, 33.9, 34.2, 34.4, 34.6)]
LOW_BACK = 24.2                     # the paving's back edge (the fence of 1999, the fronts beyond), o
WALL_END = 281.0                    # the low wall between the sidewalk and that way: its west end
# (name: an OSM way, or H · W read off the scan; the roof's height 해발, a pitched roof's cover, the outline)
HOUSES = [
    ('1353885854', 45.3, None, ((-505.3, -45.1), (-499.0, -53.5), (-490.5, -48.8), (-491.5, -45.6), (-494.3, -45.9), (-495.6, -44.0), (-499.9, -42.8), (-501.9, -44.3), (-503.8, -43.5))),
    ('1353885847', 46.9, None, ((-473.5, -28.0), (-463.5, -20.0), (-456.5, -25.5), (-468.0, -33.5))),     # (its 1997 roof: OSM's is wider)
    ('1353885844', 41.5, None, ((-456.9, -5.0), (-464.1, -9.5), (-456.9, -20.6), (-448.9, -16.6))),
    ('1353885846', 40.6, None, ((-475.8, -1.1), (-474.6, -9.6), (-476.1, -10.3), (-475.6, -13.4), (-477.2, -13.7), (-475.8, -19.2), (-463.6, -16.2), (-466.5, -6.5), (-468.3, -7.1), (-470.3, 0.2))),
    ('1353885845', 42.1, None, ((-456.7, 12.0), (-470.4, 3.7), (-465.5, -4.6), (-451.3, 4.6))),
    ('1353885851', 41.5, 'tile', ((-484.8, -26.3), (-482.9, -40.2), (-475.1, -39.6), (-476.9, -25.1))),
    ('1353885852', 38.8, 'tile', ((-479.6, -11.4), (-487.0, -12.7), (-485.0, -24.7), (-477.8, -23.8))),
    ('1353885853', 39.7, None, ((-489.2, -11.5), (-497.0, -12.8), (-494.3, -25.8), (-486.6, -24.7))),
    ('1353885857', 42.7, None, ((-500.9, -10.7), (-508.9, -16.2), (-501.4, -26.0), (-496.3, -21.2), (-499.0, -17.0), (-497.3, -15.8))),
    ('1353885856', 44.2, None, ((-506.3, -26.2), (-514.9, -31.4), (-507.5, -42.2), (-500.0, -37.1), (-503.2, -32.9), (-502.1, -32.3))),
    ('1353885855', 45.8, None, ((-486.6, -36.1), (-491.7, -44.3), (-500.4, -39.3), (-494.7, -30.6))),
    ('1353885850', 44.7, None, ((-510.4, -15.3), (-521.0, -21.9), (-516.5, -29.1), (-505.1, -22.2))),
    ('1353895473', 47.4, None, ((-448.5, -24.5), (-449.1, -27.3), (-436.2, -31.6), (-435.1, -28.8), (-437.7, -24.5), (-444.8, -22.5))),
    ('1353895472', 43.4, None, ((-452.3, -29.5), (-452.9, -31.4), (-454.2, -31.4), (-455.6, -35.6), (-442.4, -40.0), (-441.1, -36.2), (-439.3, -36.8), (-438.4, -34.1))),
    ('1353895471', 44.3, None, ((-461.9, -35.0), (-463.7, -40.2), (-460.3, -41.4), (-460.5, -41.9), (-455.2, -43.7), (-455.0, -42.8), (-452.2, -43.8), (-451.9, -42.9), (-449.6, -43.6), (-449.4, -43.1), (-446.7, -44.0), (-445.5, -40.6))),
    ('1353895475', 43.9, None, ((-429.3, -33.3), (-438.1, -36.9), (-434.1, -46.3), (-430.7, -44.9), (-432.8, -40.0), (-427.4, -37.7))),
    ('1353895478', 43.1, None, ((-466.4, -43.9), (-467.9, -55.7), (-455.3, -55.2), (-454.9, -50.7), (-461.8, -51.1), (-460.4, -45.0))),
    ('1494517360', 47.3, 'tile', ((-458.1, -59.1), (-470.6, -59.7), (-470.2, -67.9), (-457.7, -67.4))),
    ('H1', 49.7, None, ((-523, -32), (-514, -41), (-526.5, -49.3), (-534, -40.5))),
    ('H2', 48.3, 'tile', ((-543.5, -58.5), (-532.5, -49), (-526.5, -56), (-537.5, -64))),
    ('H3', 48.1, 'tile', ((-562, -65.5), (-546, -64), (-543.2, -73), (-560.5, -77))),
    ('H4', 43.2, 'metal', ((-570, -77.8), (-555.5, -86.5), (-559.5, -95), (-574.5, -86.5))),
    ('H5', 41.2, None, ((-599, -89.5), (-587.5, -98), (-596, -106.5), (-606.5, -97.5))),
    ('H6', 52.4, None, ((-505, -70), (-495, -76), (-501, -83), (-509.5, -77))),
    ('H7', 54.2, 'tile', ((-489, -67.5), (-477.2, -76), (-483, -84), (-495, -75))),
    ('H8', 57.6, None, ((-479, -79), (-462, -78), (-461.5, -88), (-477.5, -87))),
    ('H9', 56.5, None, ((-463, -76), (-447.5, -71), (-444.5, -83), (-459, -87))),
    ('H10', 50.4, None, ((-483, -54.5), (-476, -54), (-476, -50), (-470, -50), (-469, -58), (-471.5, -58), (-471.5, -65.5), (-477, -65.5), (-477, -60.5), (-483, -60))),
    ('W1', 39.5, None, ((-488.5, 15), (-478, 19), (-468, 12.5), (-470, 8.5), (-481, 6))),
    ('W2', 40.9, None, ((-510, 11), (-501, 17), (-492.5, 6.5), (-501, 0.5))),
    ('W3', 33.7, None, ((-497, -1.5), (-487, 6), (-480, -3.5), (-491, -10))),
    ('W4', 42.3, None, ((-522.5, 1.5), (-511, 8), (-505.5, 1), (-517, -5))),
    ('W5', 35.9, None, ((-514, -5), (-504.5, 1.5), (-498, -5.5), (-511, -12))),
    ('W6', 39.2, None, ((-530, -1), (-524, 1), (-517.5, -7), (-526, -14.5))),]
HOUSE_ID0 = 993200


def _clip(g):
    """an outline (OSM's of today, a roof read at the ground's height) off the lane's walls"""
    q = Polygon(g).buffer(0).difference(LineString([p[:2] for p in LANE_V[1:]]).buffer(HALF + 0.45))
    q = max(getattr(q, 'geoms', [q]), key=lambda a: a.area).simplify(0.2)
    return tuple((round(x, 2), round(y, 2)) for x, y in list(q.exterior.coords)[:-1])


HOUSES = [(nm, z, roof, _clip(g)) for nm, z, roof, g in HOUSES]
# the houses south of 성산로, x -690 .. -470, as far back as 65 m from its south kerb: the roofs of 1997-07-28 read on 26/16, each
# carried to its own height (26/15 x 26/16) and laid on both frames, to 1 m; a lower roof steps back from a higher one it
# touches.  (name: the OSM way of 2026 that stands there, or N: none does; the roof's height 해발, a pitched roof's cover,
# the outline.)  1498580022 was a yard of building stuff, 1497280577 and 1497280578 one house
SOUTH = [(i, z, cover, tuple(map(tuple, g))) for i, z, cover, g in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'seomunway97_south.json')))]

# ----------------------------------------------------------------------------- 성산로 west of the game's end
_V = np.array([(-420.0, -343.0), (-440.6, -321.6), (-461.7, -297.6), (-516.0, -235.0), (-575.0, -170.0), (-640.0, -100.0)])
_c = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(_V, axis=0).T))])
_s = np.arange(0.0, _c[-1], 0.25)
_x = ndimage.gaussian_filter1d(np.interp(_s, _c, _V[:, 0]), 40, mode='nearest')
_y = ndimage.gaussian_filter1d(np.interp(_s, _c, _V[:, 1]), 40, mode='nearest')
_t = -np.stack([np.gradient(_x), np.gradient(_y)], 1)
_t /= np.hypot(*_t.T)[:, None]                                   # (looking east)
_n = np.stack([-_t[:, 1], _t[:, 0]], 1)
_LS = LineString(np.stack([_x, _y], 1)[::4])
S_END = 330.0                       # (x -640: the bed's end, west_ground.NW_END)
# read off the straightened scans (s, o): the kerbs, the middle between the two ways, the back of the north sidewalk
KERB_N = [(0, 13.6), (60, 14.0), (100, 14.4), (140, 14.8), (180, 15.3), (220, 15.8), (260, 16.4), (330, 17.4)]
KERB_S = [(0, -16.2), (40, -16.0), (80, -15.0), (120, -14.3), (160, -13.4), (200, -12.6), (240, -11.8), (280, -11.0), (330, -10.4)]
MIDDLE = [(0, -2.2), (60, -1.2), (130, -0.3), (204, 1.8), (250, 4.0), (330, 5.5)]
WALK_N = [(0, 5.0), (214, 5.0), (224, 2.3), (276, 2.3), (288, 4.0), (330, 4.0)]
WALK_S = 3.6
TAPER = 15.0                        # from the readings along gate_town's road (tools/seongsan97.py) into this line's
ZEBRA_S = (313.0, 325.0)            # the crossing to 서대문우체국's side, kerb to kerb; the stop line before it
DIAMOND = (246.0, 1.9, 0.95)        # the diamonds before it on the westbound lanes: s, half long, half across


def at(s, o):
    s = np.asarray(s, float)
    return np.interp(s, _s, _x) + np.interp(s, _s, _n[:, 0]) * o, np.interp(s, _s, _y) + np.interp(s, _s, _n[:, 1]) * o


def so(x, y):
    """(s, o) of points"""
    p = shapely.points(np.stack([np.ravel(x), np.ravel(y)], 1).astype(float))
    s = shapely.line_locate_point(_LS, p)
    cum = np.concatenate([[0.0], np.cumsum(np.hypot(np.diff(_x), np.diff(_y)))])
    s = np.interp(s, cum, _s)
    qx, qy = at(s, 0.0)
    o = (np.ravel(x) - qx) * np.interp(s, _s, _n[:, 0]) + (np.ravel(y) - qy) * np.interp(s, _s, _n[:, 1])
    return s.reshape(np.shape(x)), o.reshape(np.shape(x))


_tab = lambda T, s: np.interp(s, *zip(*T))
kerb_n = lambda s: _tab(KERB_N, s)
kerb_s = lambda s: _tab(KERB_S, s)


def _band(s0, s1, f0, f1, step=3.0):
    ss = np.append(np.arange(s0, s1, step), s1)
    a, b = np.stack(at(ss, f0(ss)), 1), np.stack(at(ss, f1(ss)), 1)
    return Polygon([tuple(p) for p in a] + [tuple(p) for p in b[::-1]]).buffer(0)


def lane_ls(i0=0):
    return LineString([p[:2] for p in LANE_V[i0:]])


def mouth():
    ss = np.linspace(RET_S[0] - 17.0, RET_S[1], 14)
    return Polygon(MOUTH_E + [tuple(map(float, at(s, RET_O))) for s in ss] + MOUTH_W).buffer(0)


# ----------------------------------------------------------------------------- the ground
def grade(Hn, X, Y, keep, sample):
    """Late: the lane's bed at LANE_V's heights (level across, eased over 7 m), then 성산로's two sidewalks 0.12 m over its
    bed (which west_ground.field_sw laid, 17 m either side) and flat 4 m on behind them, so that no slope of the 5 m grid
    comes over the paving.  keep: nodes not to move.  Returns a summary"""
    H0 = Hn.copy()
    box = (X > -670) & (X < -410) & (Y > -350) & (Y < 40)
    pts = shapely.points(np.stack([X[box], Y[box]], 1))
    L = lane_ls()
    V = np.array(LANE_V)
    cum = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(V[:, :2], axis=0).T))])
    d, sl = shapely.distance(L, pts), shapely.line_locate_point(L, pts)
    zl = np.interp(sl, cum, V[:, 2]) + datum.tilt(X[box], Y[box])
    w = 1.0 - smoothstep((d - (HALF + 1.6)) / 7.0)
    w *= smoothstep(sl / 12.0)                                         # (into 연희로10길's own bed)
    M = shapely.contains_xy(mouth().buffer(1.0), X[box], Y[box])
    w = np.where(M, 1.0, w)
    s, o = so(X[box], Y[box])
    # (the road's level by s, read on its bed)
    ss = np.arange(0.0, S_END + 1, 4.0)
    zr = np.array([float(sample(*map(float, at(q, 0.0)))) - float(datum.tilt(*map(float, at(q, 0.0)))) for q in ss])
    zr = np.interp(s, ss, zr) + datum.tilt(X[box], Y[box])
    kn, ks = kerb_n(s), kerb_s(s)
    on = (s > 50.0) & (s < S_END - 1.0)
    f = smoothstep((s - 50.0) / 15.0) * smoothstep((S_END - s) / 15.0)
    back = np.where((s > RET_S[0] - 6) & (s < RET_S[1] + 4), RET_O - 0.5, kn + _tab(WALK_N, s) + 1.5)
    wn = np.where(o > 0, 1.0 - smoothstep((o - back) / np.where(back < kn + 4.5, 3.0, 4.5)), 1.0 - smoothstep((ks - WALK_S - 3.5 - o) / 8.0))
    zs = np.where((o > kn) | (o < ks), zr + 0.12, zr)
    h = Hn[box]
    kp = keep[box]
    lane_w = np.where(kp, 0.0, w)
    walk_w = np.where(kp | ~on | M, 0.0, wn * f)
    h = h * (1 - walk_w) + zs * walk_w
    low = o < back                                              # (the road's side of the retaining wall stays the road's)
    lane_w = np.where(low & on, 0.0, lane_w)
    h = h * (1 - lane_w) + zl * lane_w
    Hn[box] = h
    # the mouth: the way down to 성산로's level, the upper yard (its cells by the wall between them: mouth_deck below)
    G['lane'] = Hn.copy()
    G['road'] = (ss, np.array([float(sample(*map(float, at(q, 0.0)))) - float(datum.tilt(*map(float, at(q, 0.0)))) for q in ss]))
    x, y = X[box], Y[box]
    up = shapely.contains_xy(upper(), x, y)
    lo, wl = _low(x, y)
    hi = _high(x, y, h)
    h = np.where(shapely.contains_xy(Polygon(SLAB97).buffer(-0.3), x, y), np.minimum(h, SLAB_Z - 0.7 + datum.tilt(x, y)), h)
    h = np.where(kp & ~shapely.contains_xy(mouth().buffer(6.0), x, y), h, np.where(up, hi, h * (1 - wl) + lo * wl))
    Hn[box] = h
    m = Hn - H0
    return dict(nodes=int((np.abs(m) > 0.05).sum()), low=round(float(m.min()), 2), high=round(float(m.max()), 2))


G = {}


def upper():
    """the upper yard's side of the retaining wall: up to the concrete and on over the lane"""
    a, b = WEDGE[-1], SLAB97[1]
    tip = [tuple(map(float, at(s, float(so(*a)[1])))) for s in (252.0, 246.0)]
    return Polygon(WEDGE + tip + [(-556.0, -140.0), (-556.0, -104.0), b, SLAB97[2]]).buffer(0)


def _low(x, y):
    """(the low way's height on the working datum, how far the ground there is its) by points"""
    s, o = so(x, y)
    walk = np.interp(s, *G['road']) + 0.12
    z = np.maximum(_tab(LOW_Z, s), walk)
    z = np.where(s > 279.0, walk, z) + _tab(LOW_K, s) * np.clip(o - RET_O, 0.0, 12.0)
    back = np.where((s > 268.0) & (s < 289.5), 28.5, LOW_BACK)                      # (bare earth on to the concrete's foot)
    w = (o > RET_O - 0.3) * (1.0 - smoothstep((o - back) / 5.0)) * smoothstep((s - 246.0) / 10.0) * smoothstep((S_END - 2.0 - s) / 14.0)
    d = shapely.distance(LineString(SLAB97[2:]), shapely.points(x, y))             # (under the concrete by its low side)
    w = np.where(shapely.contains_xy(Polygon(SLAB97), x, y), 1.0 - smoothstep((d - 6.0) / 3.0), w)
    return z + datum.tilt(x, y), w


def _high(x, y, lane):
    """the upper yard's height, working datum; lane: the lane's level there, which it goes over into"""
    s, o = so(x, y)
    i = np.clip(np.interp(o, HIGH_O, range(len(HIGH_O))), 0, len(HIGH_O) - 1)
    rows = np.stack([np.interp(s, HIGH_S, r) for r in HIGH_Z])
    k = np.minimum(i.astype(int), len(HIGH_O) - 2)
    z = np.take_along_axis(rows, k[None], 0)[0] * (1 - (i - k)) + np.take_along_axis(rows, k[None] + 1, 0)[0] * (i - k)
    yard = mouth().union(Polygon(WEDGE + [(-566.0, -131.0), (-565.0, -112.0), SLAB97[1], SLAB97[2]]).buffer(0))
    w = smoothstep((42.0 - o) / 7.0) * smoothstep((s - 246.0) / 10.0) * (1.0 - smoothstep(shapely.distance(yard, shapely.points(x, y)) / 5.0))
    return lane + (z + datum.tilt(x, y) - lane) * w


def mouth_deck(Hn, X, Y, gx, step, half, sample, top):
    """Late: the grid's nodes on the upper side of every cell the retaining wall crosses go down to the low way's level; what
    they held is a deck over their cells (build_campus.py dwb_deck).  The same for the low way behind the low wall, where it runs
    over the sidewalk's level: no slope of the grid comes through to the kerb.  top(H, x, y): the ground as drawn.  Returns the
    two decks' cells, outlines and heights, and a summary"""
    G['at'] = lambda x, y: float(sample(G['lane'], half, step, x, y))
    UP, side = upper(), LineString(SLAB97[2:0:-1])
    line = unary_union([LineString(WEDGE), shapely.ops.substring(side, 0.0, 13.0)])
    cell = lambda j, i: shapely.geometry.box(gx[i], gx[j], gx[i] + step, gx[j] + step)
    near = [(j, i) for j in range(len(gx) - 1) if -145 < gx[j] < -105 for i in range(len(gx) - 1) if -600 < gx[i] < -555]
    pull = {(j + a, i + b) for j, i in near if cell(j, i).intersects(line) for a in (0, 1) for b in (0, 1)}
    pull = sorted(q for q in pull if UP.contains(Point(X[q], Y[q])))
    down = []
    for q in pull:
        x, y = np.array([X[q]]), np.array([Y[q]])
        z = min(float(Hn[q]), float(_low(x, y)[0][0]))
        down.append(round(float(Hn[q]) - z, 2))
        Hn[q] = z
    cells = {(j + a, i + b) for j, i in pull for a in (-1, 0) for b in (-1, 0)}
    poly = unary_union([cell(*c) for c in cells]).intersection(UP).difference(Polygon(SLAB97).buffer(-0.4))

    def h(x, y):
        return max(float(_high(np.array([x]), np.array([y]), np.array([G['at'](x, y)]))[0]), float(top(Hn, x, y)) + 0.01)
    way, lowered = [], []
    for j, i in near:
        s, o = (float(v[0]) for v in so(np.array([float(gx[i])]), np.array([float(gx[j])])))
        if 251.0 < s < 275.0 and RET_O - 0.3 < o < RET_O + 4.5:
            z = min(float(Hn[j, i]), float(np.interp(s, *G['road'])) + 0.1 + float(datum.tilt(gx[i], gx[j])))
            lowered.append(round(float(Hn[j, i]) - z, 2))
            Hn[j, i] = z
            way.append((j, i))
    wc = {(j + a, i + b) for j, i in way for a in (-1, 0) for b in (-1, 0)}
    behind = _band(240.0, 285.0, lambda s: s * 0 + RET_O, lambda s: s * 0 + 32.0, 1.0)
    wp = unary_union([cell(*c) for c in wc]).intersection(behind).difference(UP)

    def hw(x, y):
        z, w = _low(np.array([x]), np.array([y]))
        return max(G['at'](x, y) * (1 - float(w[0])) + float(z[0]) * float(w[0]), float(top(Hn, x, y)) + 0.01)
    return dict(decks=[(cells, poly, h), (wc, wp, hw)], info='nodes down %s and %s, decks %.0f and %.0f m2' % (down, lowered, poly.area, wp.area))


def yard():
    """(asphalt, bare earth) of the mouth for the west patch of the ground map: the low way on to the fronts past the site, the
    upper yard; the strip at the concrete's foot and the passage west of it"""
    hs = unary_union([Polygon(h[3]).buffer(0) for h in HOUSES])
    low = _band(246.0, S_END - 1.0, lambda s: np.where(s < WALL_END, RET_O + 0.15, kerb_n(s) + _tab(WALK_N, s) - 0.1), lambda s: s * 0 + LOW_BACK, 1.0)
    up = Polygon(WEDGE + [(-568.0, -131.0), (-566.5, -121.0), (-564.5, -112.0), SLAB97[1], SLAB97[2]]).buffer(0)
    foot = unary_union([_band(266.0, 294.0, lambda s: s * 0 + LOW_BACK - 0.5, lambda s: s * 0 + 31.0), Polygon(SLAB97).buffer(1.6)])
    asph = unary_union([low, up]).difference(hs)
    return asph, foot.difference(unary_union([asph, hs]))


# ----------------------------------------------------------------------------- 성산로: gate_town.layout's end
def layout(town, extra, road, HW, MID, LANE_W, LANES, R2):
    """past the game's west end (road.P[0]): the lane paint, the kerbs, the lanes' run on, the asphalt and sidewalks, the
    crossing, the walker's limit and the walked polygon; added to gate_town's two dicts in place"""
    s0 = float(so(*road.P[0])[0])
    ss = np.append(np.arange(s0, S_END, 3.0), S_END)
    f = smoothstep((ss - s0) / TAPER)
    # (the section it goes on from, tools/seongsan97.py west_in: the kerbs and the lane lines at s0, on this line)
    W = extra['west_in']
    here = lambda q: float(so(*map(float, q))[1])
    mix = lambda q, T: here(q) + (T - here(q)) * f
    kn, ks, mid = mix(W['kn'], kerb_n(ss)), mix(W['ks'], kerb_s(ss)), mix(W['lines']['D'], _tab(MIDDLE, ss))
    line = lambda o, m=None: R2(np.stack(at(ss, o), 1)[slice(None) if m is None else m])
    # (one dashed line between the two ways, as the scans have it)
    town['paint'].append(dict(kind='yellow_dash', w=0.15, pts=line(mid, ss <= ZEBRA_S[0] - 5)))
    for sg in (1, -1):
        kerb = kn if sg > 0 else ks
        for k in (1, 2, 3):
            o = mix(W['lines'][('CBA' if sg > 0 else 'EFG')[k - 1]], mid + sg * 3.05 * k)
            ok = (sg * (kerb - o) > 2.7) & (ss <= ZEBRA_S[0] - 5)
            if ok.sum() > 2:
                town['paint'].append(dict(kind='white_dash', w=0.12, pts=line(o, ok)))
    q4 = lambda a, b, o0, o1: R2([at(a, o0), at(b, o0), at(b, o1), at(a, o1)])
    o = float(kerb_n(319.0)) - 0.5
    while o - 0.6 > float(kerb_s(319.0)) + 0.4:                  # (the crossing's bars, two rows)
        town['zebra'] += [q4(ZEBRA_S[0], ZEBRA_S[0] + 5.6, o, o - 0.6), q4(ZEBRA_S[0] + 6.4, ZEBRA_S[1], o, o - 0.6)]
        o -= 1.2
    town['zebra'].append(q4(ZEBRA_S[0] - 3.2, ZEBRA_S[0] - 2.8, float(_tab(MIDDLE, 310.0)) + 0.4, float(kerb_n(310.0)) - 0.6))
    for k in range(3):
        c, (s_, a, b) = float(_tab(MIDDLE, DIAMOND[0])) + 3.4 + 3.2 * k, DIAMOND
        P = [(s_ - a, c), (s_, c + b), (s_ + a, c), (s_, c - b)]
        for (sa, oa), (sb, ob) in zip(P, P[1:] + P[:1]):
            i = 0.7
            town['zebra'].append(R2([at(sa, oa), at(sb, ob), at(s_ + (sb - s_) * i, c + (ob - c) * i), at(s_ + (sa - s_) * i, c + (oa - c) * i)]))
    town['kerbs'] += [line(kn), line(ks)]
    # (the town's OSM houses where the 1997 roofs stand: out, their draws kept)
    from gate_town import _rect
    roofs = unary_union([Polygon(h[3]).buffer(0.2) for h in SOUTH])
    for b in town['blocks']:
        if b[6] > 0 and _rect(b).intersects(roofs):
            b[6] = -b[6]
            town['moved'] += 1
    # the lanes on from where they start or end now, four a way: the kerb's lane 1.9 m outside its line (the innermost of
    # the game's five a way turns round at the islands before the gate: seongsan97.uturn)
    for sg in (1, -1):
        k = 0
        for ln in town['lanes']:
            P = ln['pts']
            west_first = P[0][0] < P[-1][0]
            if ln['kind'] not in ('car', 'bus') or ln.get('stops') or west_first != (sg < 0):
                continue
            if k % LANES:
                end = np.array(P[0] if west_first else P[-1], float)
                o0 = float(so(*end)[1])
                run = R2(np.stack(at(ss, o0 + (mid + sg * (1.525, 4.575, 7.625, 11.05)[k % LANES - 1] - o0) * f), 1)[1:])
                ln['pts'] = run[::-1] + P if west_first else P + run
            k += 1
    road_poly = Polygon([tuple(p) for p in np.stack(at(ss, kn), 1)] + [tuple(p) for p in np.stack(at(ss, ks), 1)[::-1]]).buffer(0)
    wn = _tab(WALK_N, ss)
    walk_n = Polygon([tuple(p) for p in np.stack(at(ss, kn + wn), 1)] + [tuple(p) for p in np.stack(at(ss, kn), 1)[::-1]]).buffer(0)
    walk_s = Polygon([tuple(p) for p in np.stack(at(ss, ks), 1)] + [tuple(p) for p in np.stack(at(ss, ks - WALK_S), 1)[::-1]]).buffer(0)
    # (paved on to the houses' fronts, as the winter scan has it pale; walked as far as the sidewalk goes)
    yard_s = _band(s0, S_END, lambda s: kerb_s(s) + 0.3, lambda s: kerb_s(s) - 8.5).difference(road_poly).union(walk_s)
    clear = _band(s0, S_END, lambda s: kerb_n(s) * 0 + 24.0, lambda s: kerb_s(s) * 0 - 20.0)
    extra['paints']['clear'].append(clear)
    extra['paints']['asphalt'].append(road_poly)
    extra['paints']['pavers'].append(unary_union([walk_n, yard_s]))
    # the walker: the north kerb's line is the limit (as east of x -448), the road and the south walk open to him
    lim = [tuple(map(float, q)) for q in np.stack(at(ss, kn - 0.1), 1)]
    lim = [q for q in lim if q[0] < town['limit'][0][0] - 1.0]
    town['limit'][:0] = R2(sorted(lim))
    extra['west_open'] = road_poly.union(walk_s).buffer(0)
    extra['west_walls'] = (_band(S_END - 1.0, S_END, lambda s: s * 0 - 14.4, lambda s: s * 0 + 21.4),)
    extra['paths'].append(dict(kind='primary', w=29.0, pts=[[round(float(v), 1) for v in at(s, (kerb_n(s) + kerb_s(s)) / 2)] for s in ss[::4]]))
    west97.update(road=road_poly, walk=unary_union([walk_n, yard_s]))
    return dict(s0=round(s0, 1), road_m2=round(road_poly.area), walk_m2=round(walk_n.area + walk_s.area))


west97 = {}                         # (layout's polygons, for the west patch of the ground map)


def campus_side(q):
    """a point on the campus's side of the run west (no wall for the walker along its north kerb)"""
    if q[0] > -461.0:
        return False
    s, o = so(np.array([q[0]]), np.array([q[1]]))
    return bool(s[0] < S_END - 0.5 and o[0] > kerb_n(s[0]) - 0.8)


# ----------------------------------------------------------------------------- the ground map
WSPLAT = dict(x0=-680.0, y0=-240.0, x1=-560.0, y1=45.0, res=0.5)


def paint():
    """(asphalt, bare earth): the lane from wall to wall (0.7 m on under them, so that the kerb traced along the paving
    stands behind the walls), its mouth; the building site, 학군단's drive"""
    hs = unary_union([Polygon(h[3]).buffer(0) for h in HOUSES])
    lane = lane_ls(1).buffer(HALF + WALL_O + 0.35, cap_style='flat').difference(hs)
    stub = lambda k: [LineString(l).buffer(w) for w, m, l in STUBS if m == k]
    asph = unary_union([lane, mouth(), Polygon(FORE)] + stub('asphalt')).difference(hs)
    if west97:
        asph = asph.difference(west97['walk'])
    dirt = unary_union([Polygon(SITE97), LineString(DRIVE).buffer(1.9)] + stub('dirt')).difference(asph)
    return asph, dirt


def pack(town_png, tsplat, more, k=4, gutter=8):
    """the ground past the campus map's west edge (WSPLAT) packed under the east patch in the town's texture (tools/
    dongmun.py pack wrote that column); more: the paving of the hill north of the mouth (tools/seomunhill97.py); returns
    campus.json's tsplat with `west` (its rectangle) and `west_at`"""
    from PIL import Image, ImageDraw
    S = WSPLAT
    W, H = int((S['x1'] - S['x0']) / S['res']), int((S['y1'] - S['y0']) / S['res'])
    asph, dirt = paint()
    ya, yd = yard()
    ya = unary_union([ya, more])
    layers = (unary_union([asph, west97['road'], ya]), west97['walk'].difference(ya), unary_union([dirt, yd]).difference(ya))
    ims = []
    for g in layers:
        im = Image.new('L', (W * k, H * k), 0)
        d = ImageDraw.Draw(im)
        for pg in getattr(g, 'geoms', [g]):
            for ring, v in [(pg.exterior, 255)] + [(h, 0) for h in pg.interiors]:
                d.polygon([((x - S['x0']) / S['res'] * k, (S['y1'] - y) / S['res'] * k) for x, y in ring.coords], fill=v)
        ims.append(np.array(im, np.float32).reshape(H, k, W, k).mean(axis=(1, 3)))
    a = ims[0]
    p = np.minimum(ims[1], 255.0 - a)
    rgb = np.stack([a, p, np.minimum(ims[2], 255.0 - a - p)], -1).astype(np.uint8)
    T = np.array(Image.open(town_png).convert('RGB'), np.uint8)
    h, w = T.shape[:2]
    at_ = tsplat['atlas']
    x0, y0 = int(round(at_[5] * w)), int(round(at_[7] * h)) + gutter
    assert x0 + W <= w and y0 + H <= h, (T.shape, x0, y0, W, H)
    T[y0 - gutter // 2:y0, x0:x0 + W] = rgb[:1]
    T[y0:y0 + H, x0:x0 + W] = rgb
    T[y0:y0 + H, x0 - gutter // 2:x0] = rgb[:, :1]
    T[y0:y0 + H, x0 + W:x0 + W + gutter // 2] = rgb[:, -1:]
    T[y0 + H:y0 + H + gutter // 2, x0:x0 + W] = rgb[-1:]
    Image.fromarray(T, 'RGB').save(town_png, optimize=True)
    return dict(tsplat, west=[S['x0'], S['y0'], S['x1'], S['y1']],
                west_at=[round(x0 / w, 6), round(y0 / h, 6), round(W / w, 6), round(H / h, 6)])


# ----------------------------------------------------------------------------- what stands along it
def houses(ground, rows=None, id0=HOUSE_ID0):
    """campus.json buildings: the lane's houses, their roofs at the scans' heights (home: no shop front)"""
    out = []
    for k, (nm, zr, roof, g) in enumerate(HOUSES + SOUTH if rows is None else rows):
        poly = shapely.geometry.polygon.orient(Polygon(g).buffer(0), 1.0)
        hs = [ground(x, y) for x, y in poly.exterior.coords]
        c = poly.centroid
        # (the floor: no lower than 7 m under the eaves' three storeys on the steep side)
        top = datum.up(c.x, c.y, zr) - (1.2 if roof else 0.5)
        base = min(hs)
        lane = rows is not None or k < len(HOUSES)
        lv = int(np.clip(round((top - max(hs)) / 3.0), 1, 4 if lane else 6)) + int(max(hs) - base > 2.4)
        b = dict(id=id0 + k, name='', style='city', levels=lv, height=round(max(top - base, 2.8), 2), base=round(base, 2), home=lane or roof is not None,
                 fh=round(max(top - base, 2.8) / lv, 3), top_ground=round(max(hs), 2), footprint=[[round(x, 2), round(y, 2)] for x, y in list(poly.exterior.coords)[:-1]])
        if roof:
            b['hip'] = dict(mat='roof_tile_red' if roof == 'tile' else 'roof_metal', pitch=0.4, over=0.5)
        out.append(b)
    return out


def _run(pts, ground):
    """wall points [x, y, foot, the higher ground beside it] (blender/landmarks/kit.py _wall_run)"""
    out = []
    for k, (x, y) in enumerate(pts):
        a, b = pts[max(k - 1, 0)], pts[min(k + 1, len(pts) - 1)]
        L = math.dist(a, b) or 1.0
        nx, ny = -(b[1] - a[1]) / L * 0.7, (b[0] - a[0]) / L * 0.7
        g = [ground(x, y), ground(x + nx, y + ny), ground(x - nx, y - ny)]
        out.append([round(x, 2), round(y, 2), round(min(g) - 0.5, 2), round(max(g), 2)])
    return out


KINDS = ('white', 'brick', 'white', 'block', 'stone')


def site(ground, others):
    """campus.json 「seomunway」: the garden walls along both sides of the lane (and of 연희로10길 before it, tools/
    seomun.py LANE), broken at the houses standing on it, the side lanes' mouths and each lot's gate; the retaining wall
    over 성산로, the building site's hoarding, the utility poles.  others: outlines already standing there"""
    import seomun
    rd = random.Random(19973)
    hs = unary_union([Polygon(h[3]).buffer(0) for h in HOUSES] + list(others))
    gaps = unary_union([Point(JUNCTION[:2]).buffer(JUNCTION[2]), Polygon(FORE).buffer(0.5)] + [LineString(l).buffer(w + 0.4) for w, _, l in STUBS] + [Polygon(seomun.APRON).buffer(1.0), mouth().buffer(0.6)] +
                       [LineString([p[:2] for p in L]).buffer(w + 0.6) for L, w in ((seomun.ARC, seomun.ARC_HALF), (seomun.ALLEY, seomun.ALLEY_HALF))] +
                       [Polygon([(-387.0, -14.5), (-363.0, -17.0), (-363.0, -11.0), (-387.0, -8.5)])])     # (서문분식's front)
    walls, gates = [], []
    top = lane_ls(2)
    top = shapely.ops.substring(top, 0.0, top.project(Point(-558.0, -104.3)))          # (no walls past the lane's foot)
    lanes = [(top, HALF + WALL_O), (LineString([p[:2] for p in seomun.LANE[1:-1]]), seomun.LANE_HALF + seomun.LANE_EDGE - 0.25)]
    beds = unary_union([L.buffer(o - 0.2, cap_style='flat') for L, o in lanes])
    for L, off in lanes:
        for sg in (1, -1):
            e = L.parallel_offset(off, 'left' if sg > 0 else 'right', join_style=2)
            n = int(e.length)
            P = [e.interpolate(e.length * i / n).coords[0] for i in range(n + 1)]
            free = [not (hs.distance(Point(p)) < 0.45 or gaps.contains(Point(p)) or beds.contains(Point(p))) for p in P]
            i = 0
            while i <= n:
                if not free[i]:
                    i += 1
                    continue
                j = i
                while j < n and free[j + 1] and j - i < 17:
                    j += 1
                if j - i >= 2:
                    kind = rd.choice(KINDS)
                    a, b = i, j
                    if j - i >= 8:                               # (the lot's gate, two metres and a half of the wall)
                        g = rd.randint(i + 2, j - 5)
                        p, q = P[g], P[g + 3]
                        c = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
                        L_ = LineString(L.coords)
                        m = L_.interpolate(L_.project(Point(c)))
                        gates.append(dict(a=[round(v, 2) for v in p], b=[round(v, 2) for v in q], z=round(max(ground(*p), ground(*q), ground(m.x, m.y)), 2),
                                          foot=round(min(ground(*p), ground(*q)) - 0.5, 2), out=[round(m.x - c[0], 3), round(m.y - c[1], 3)],
                                          roof=rd.random() < 0.55, leaf=rd.choice(['metal_dark', 'metal_green', 'wood_red', 'metal_dark'])))
                        walls.append(dict(kind=kind, h=round(rd.uniform(1.55, 2.1), 2), pts=_run(P[a:g + 1], ground)))
                        a = g + 3
                    if b - a >= 1:
                        walls.append(dict(kind=kind, h=walls[-1]['h'] if a > i else round(rd.uniform(1.55, 2.1), 2), pts=_run(P[a:b + 1], ground)))
                i = max(j, i + 1)
    # the low wall between 성산로's sidewalk and the way down behind it (its foot the sidewalk's, its top over the way's), the
    # retaining wall under the upper yard, the concrete of July 1997's site and its cabin
    lvl = lambda f, x, y, *a: np.asarray(f(np.array([x]), np.array([y]), *a)[0]).ravel()[0]
    low = lambda x, y: float(lvl(_low, x, y))
    high = lambda x, y: float(lvl(_high, x, y, np.array([G['at'](x, y)])))
    S_ = np.linspace(RET_S[0], WALL_END, 33)
    P = [tuple(map(float, at(s, RET_O))) for s in S_]
    way = np.array([low(x, y) if s > 256.0 else ground(x, y) for s, (x, y) in zip(S_, P)])
    way = np.maximum(ndimage.gaussian_filter1d(way, 2.5, mode='nearest'), [ground(x, y) - 0.2 for x, y in P])
    walls.append(dict(kind='parapet', h=0.5, pts=[[round(x, 2), round(y, 2), round(ground(*map(float, at(s, RET_O - 1.2))) - 0.6, 2), round(float(z), 2)]
                                                   for s, (x, y), z in zip(S_, P, way)]))
    W = LineString(WEDGE)
    P = [W.interpolate(d).coords[0] for d in np.linspace(0.0, W.length, 15)]
    walls.append(dict(kind='wedge', h=0.3, pts=[[round(x, 2), round(y, 2), round(low(x, y) - 0.6, 2), round(max(high(x, y), low(x, y)), 2)] for x, y in P]))
    walls.append(dict(kind='slab', h=0.0, pts=[[x, y, round(datum.up(x, y, 27.6), 2), round(datum.up(x, y, SLAB_Z), 2)] for x, y in SLAB97]))
    (cx, cy), (tx, ty), L, B = CABIN97
    walls.append(dict(kind='cabin', h=0.0, pts=[[round(cx + tx * a - ty * b, 2), round(cy + ty * a + tx * b, 2), round(high(cx, cy) - 0.2, 2), round(datum.up(cx, cy, CABIN_Z), 2)]
                                                for a, b in ((-L / 2, -B / 2), (L / 2, -B / 2), (L / 2, B / 2), (-L / 2, B / 2))]))
    # the poles: by turns along the walls, off the houses' faces and the mouths
    L, poles = lane_ls(1), []
    for k, s in enumerate(np.arange(10.0, L.length - 12.0, 30.0)):
        for ds in (0.0, 3.0, -3.0, 6.0, -6.0):
            p, q = L.interpolate(s + ds), L.interpolate(s + ds + 0.5)
            t = np.array([q.x - p.x, q.y - p.y]) / math.hypot(q.x - p.x, q.y - p.y)
            sg = 1 if k % 3 else -1
            c = (p.x - t[1] * sg * (HALF - 0.12), p.y + t[0] * sg * (HALF - 0.12))
            if hs.distance(Point(c)) > 0.35:
                poles.append([round(c[0], 2), round(c[1], 2), round(rd.uniform(9.5, 11.0), 1), round(math.degrees(math.atan2(t[1], t[0])), 1),
                              int(rd.random() < 0.45), 2])
                break
    drops = []
    for i, p in enumerate(poles):
        near = sorted((Polygon(h[3]).distance(Point(p[:2])), h) for h in HOUSES)[:2]
        for d, h in near:
            q = shapely.ops.nearest_points(Polygon(h[3]), Point(p[:2]))[0]
            if d < 22:
                drops.append([i, round(q.x, 2), round(q.y, 2), 5.2])
    return dict(walls=walls, gates=gates), dict(poles=poles, spans=[[i, i + 1] for i in range(len(poles) - 1)],
                                                tails=[[0, -414.0, -12.0, 10.5], [len(poles) - 1, -552.0, -183.0, 11.0]], drops=drops)


# the cars standing along the lane in July 1997 (26/16): x, y, the kind, the colour (campus.json cars)
CARS = [(-479.3, -49.2, 'sedan', 1), (-483.8, -51.4, 'sedan2', 1), (-497.0, -59.6, 'hatch', 1), (-515.6, -77.2, 'van', 1), (-527.6, -87.0, 'sedan', 4),
        (-541.0, -95.4, 'sedan2', 1), (-545.6, -98.4, 'sedan', 3), (-555.0, -100.3, 'van', 1), (-571.5, -114.8, 'sedan2', 4), (-574.5, -119.0, 'van', 1)]


def cars():
    """beside the wall nearest each, 1 m out, its nose along the lane"""
    L, out = lane_ls(1), []
    for x, y, kind, col in CARS[:-2]:
        s = L.project(Point(x, y))
        p, q = L.interpolate(s), L.interpolate(s + 0.5)
        t = np.array([q.x - p.x, q.y - p.y]) / math.hypot(q.x - p.x, q.y - p.y)
        sg = 1.0 if t[0] * (y - p.y) - t[1] * (x - p.x) > 0 else -1.0
        o = sg * (HALF - 0.95)
        out.append([kind, round(p.x - t[1] * o, 2), round(p.y + t[0] * o, 2), round(math.atan2(t[1], t[0]) % (2 * math.pi), 3), col])
    for x, y, kind, col in CARS[-2:]:                            # (by the building site's hoarding)
        out.append([kind, x, y, round(math.atan2(-15.5, -13.5) % (2 * math.pi), 3), col])
    return out


def late(out):
    """at the lists' very ends: what stood on the mouth's two paved levels goes (trees aside, in their places); the small tree at
    the retaining wall's foot by the concrete (1997, grown by 1998 and 1999), the truck on the low way in July 1997 (a van: the game has no truck)"""
    import seomun
    a, d = yard()
    got = seomun.move_off(out['trees'], out['shrubs'], out['props'], unary_union([a, d.difference(west97['walk'].buffer(1.0))]).buffer(-0.7))
    out['trees'].append(['zelkova_young', -581.0, -127.6, 0.55, 2.1])
    x, y = map(float, at(272.5, 22.3))
    x1, y1 = map(float, at(271.5, 22.3))
    out['cars'].append(['van', round(x, 2), round(y, 2), round(math.atan2(y1 - y, x1 - x) % (2 * math.pi), 3), 1])
    return 'shrubs out %d, props out %d, trees aside %d' % got


def trees(have, off):
    """at the trees' very end: the rows on 성산로's two sidewalks, the wood on the bank north of it (the summer scan:
    crowns edge to edge over the sidewalk to the kerb; bare in December), crowns behind the lane's walls.  off: polygons
    to keep out of"""
    from scipy.spatial import cKDTree
    off = off.union(unary_union([Point(c[1], c[2]).buffer(3.4) for c in cars()]))
    rd = random.Random(19974)
    tk = cKDTree(np.array([(t[1], t[2]) for t in have]))
    out, mine = [], []
    # (the game's road before the gate was wider till 2027-01 and eased to this one over 45 m: what fell on it then keeps its
    # draw and is planted at the end, so that the trees after it stay as they were)
    late, wide = [], lambda s, k: k + (17.6 - k) * (1 - smoothstep((s - 61.7) / 45.0))
    was = _band(61.7, 107.0, lambda s: np.where(s < 107, wide(s, kerb_n(s)), 0) - 0.6, lambda s: -wide(s, -kerb_s(s)) + 0.6, 1.0)
    shapely.prepare(off)

    def put(sp, x, y, sc, r):
        if was.contains(Point(x, y)):
            late.append((sp, x, y, sc, r))
            return
        if tk.query((x, y))[0] < r or any(math.hypot(x - a, y - b) < r for a, b in mine) or shapely.contains_xy(off, x, y):
            return
        mine.append((x, y))
        out.append([sp, round(float(x), 2), round(float(y), 2), round(sc, 2), round(rd.uniform(0, 6.28), 2)])
    for s in np.arange(70.0, 300.0, 8.0):
        if not (RET_S[0] - 4 < s < RET_S[1] + 4):
            put('tulip', *at(s, float(kerb_n(s)) + 1.2), rd.uniform(0.78, 0.95), 3.0)
    for s in np.arange(72.0, 306.0, 8.0):
        put('tulip', *at(s, float(kerb_s(s)) - 1.1), rd.uniform(0.6, 0.75), 3.0)
    for s in np.arange(2.0, 216.0, 6.5):
        for o in (7.5, 13.5, 19.5, 25.5):
            x, y = at(s + rd.uniform(-2.2, 2.2), float(kerb_n(s)) + o + rd.uniform(-1.8, 1.8))
            r = rd.random()
            put('zelkova' if r < 0.45 else 'oak' if r < 0.8 else 'poplar' if r < 0.92 else 'zelkova_young', float(x), float(y), rd.uniform(0.75, 1.05), 4.2)
    L = lane_ls(2)
    hs = unary_union([Polygon(h[3]).buffer(1.6) for h in HOUSES])
    for s in np.arange(6.0, L.length - 40.0, 7.0):
        for sg in (1, -1):
            p, q = L.interpolate(s), L.interpolate(s + 0.5)
            t = np.array([q.x - p.x, q.y - p.y]) / math.hypot(q.x - p.x, q.y - p.y)
            o = sg * rd.uniform(HALF + 2.2, HALF + 5.5)
            x, y = p.x - t[1] * o, p.y + t[0] * o
            if rd.random() < 0.7 and not hs.contains(Point(x, y)):
                put(rd.choice(['pine', 'maple', 'zelkova_young', 'magnolia', 'pine', 'cherry_young']), x, y, rd.uniform(0.5, 0.75), 3.2)
    # the wooded knoll south of the lane's top and between the mouth and 학군단's drive (dark crowns on the scan)
    for x0, y0, x1, y1, n in ((-558.0, -148.0, -522.0, -101.0, 44), (-566.5, -146.0, -563.8, -122.0, 6)):
        for _ in range(n * 4):
            x, y = rd.uniform(x0, x1), rd.uniform(y0, y1)
            if L.distance(Point(x, y)) > HALF + 2.0 and LineString(DRIVE).distance(Point(x, y)) > 1.9:
                put(rd.choice(['oak', 'zelkova', 'oak', 'maple']), x, y, rd.uniform(0.6, 0.9), 4.5 if n > 10 else 3.0)
    was, again = Polygon(), late
    for q in again:
        put(*q)
    return out


def shrubs():
    """the clipped hedge along the back of 성산로's north sidewalk (the winter scan's dark dotted line, s 62 - 160)"""
    out = []
    for s in np.arange(66.0, 206.0, 0.95):
        x, y = at(s, float(kerb_n(s) + _tab(WALK_N, s)) + 0.5)
        x1, y1 = at(s + 0.5, float(kerb_n(s) + _tab(WALK_N, s)) + 0.5)
        out.append(['hedge_low', round(float(x), 2), round(float(y), 2), 0.95, round(math.atan2(y1 - y, x1 - x), 3)])
    return out


def paths():
    """the map's ways: the lane, and past it the walk down to 성산로"""
    L = lane_ls(1)
    return [dict(kind='residential', w=5.4, pts=[[round(v, 1) for v in L.interpolate(d).coords[0]] for d in np.linspace(0, L.length, 50)])]


def taken():
    """what the new ground takes: the lane, its mouth, the houses, the site, 성산로's run and walks"""
    asph, _ = paint()
    return unary_union([asph, Polygon(SITE97)] + [Polygon(h[3]).buffer(0.8) for h in HOUSES + SOUTH] + [west97['road'], west97['walk']])
