"""성산로 정문 서쪽(x -461 .. -112)의 1997년 모습: 두 연석, 차선, 화단 섬 둘과 그 사이의 유턴 자리 (reference/고증/4.8.7_정문_서쪽_성산로.md).
tools/gate_town.py layout 끝과 tools/build_campus.py 가 부른다.

    seongsan97.grade(Hn, X, Y, keep, sample, road, wall, bank)   # 땅: 넓어진 차도와 두 보도(다른 땅 고치기가 다 끝난 뒤)
    seongsan97.layout(town, extra, road, bank, R2)        # gate_town.layout 끝, seomunway97.layout 앞: 칠 · 연석 · 차로 · 보도
    seongsan97.uturn(town)                                # 신호가 정해진 뒤: 안쪽 두 차로를 유턴 하나로 잇는다
    seongsan97.trees() · shrubs()                         # 섬과 보도의 나무(목록 맨 끝)

Frame: campus metres, x east, y north; (s, o): s along the middle line of gate_town's road (smoothed over 4 m) from its west
end (-461.7, -297.6), o north of it.  Nothing here draws from build_campus.py's `rng`.

- Read off three scans straightened along that line on the road's own height: 1997-07-28 26/16, 1996-12-23 26/16 and
  26/17 (leafless).  A lane line's place is the ridge of its dashes over 12 m; the three frames lie within 0.4 m of each
  other (the median of 169 stations; 90 % within 0.6 m), and the tables hold their median.  The kerbs by eye on the
  strips straightened along them, every 10 m, the three within 0.4 m but for the crowns of July.
- 1997: four lanes a way as far east as s 142; there the two ways part round two planted islands, a turning place
  between them (s 199 - 219), and close again by s 308 to five a way either side of a planted strip.  The fifth lane
  each way begins and ends in the turning place: the game's innermost two lanes are one that turns round there.
- The road's surface is level across to 0.5 m (the 1996 pair, 2 m windows): the bed at the middle's height.
"""
import math
import random

import numpy as np
import shapely
from scipy import ndimage
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from campuskit import smoothstep

S_E = 399.0                 # the tables' end: the stop line before the junction's box, gate_town's own section from there
X_E = -112.0
KERB_N = [(0, 13.4), (10, 13.6), (20, 13.9), (30, 13.85), (40, 13.95), (50, 14.2), (60, 14.4), (70, 14.9), (80, 15.35), (90, 16.4),
          (100, 17.5), (110, 18.9), (120, 19.8), (130, 20.8), (140, 21.75), (150, 23.0), (160, 24.4), (170, 26.2), (180, 28.4),
          (190, 30.3), (200, 31.7), (210, 33.0), (220, 33.6), (230, 33.3), (240, 32.0), (250, 30.6), (260, 29.5), (270, 28.3),
          (280, 27.3), (290, 26.2), (300, 25.1), (310, 24.2), (320, 23.3), (330, 22.6), (340, 21.8), (346, 21.9), (350, 23.2)]
# (past the kerb's end it turns north into the paved square before the gate: the asphalt's edge there, gate_town's mouth beyond)
FLARE = [(353, 24.8), (357, 25.6), (372, 25.6), (384, 21.5), (399, 17.6)]
KERB_S = [(0, -15.55), (10, -15.9), (20, -16.15), (30, -16.5), (40, -16.85), (50, -16.6), (60, -16.5), (70, -16.2), (80, -15.9),
          (90, -15.5), (100, -15.0), (110, -15.1), (120, -15.8), (130, -16.75), (140, -17.8), (150, -19.5), (160, -21.0),
          (170, -22.6), (180, -24.3), (190, -26.0), (200, -27.55), (210, -28.6), (220, -29.1), (230, -30.2), (240, -31.1),
          (250, -30.2), (260, -28.9), (270, -27.25), (280, -25.7), (290, -24.2), (300, -22.8), (310, -21.8), (320, -21.0),
          (330, -20.2), (340, -19.7), (350, -19.4), (360, -18.9), (370, -18.2), (380, -17.7), (390, -17.6), (399, -17.6)]
WALK_N = 4.5                # the north sidewalk behind the kerb, at the least (gate_town's paving goes on to its own back)
WALK_S = [(0, 3.6), (215, 3.6), (230, 5.0), (305, 5.0), (320, 3.6), (345, 3.6), (392, 1.6), (399, 1.6)]
# the lane lines, west to east.  D: between the two ways; C B A: north of it (A the kerb lane's), E F G south
D = [(0, -1.3), (20, -1.3), (30, -1.5), (40, -1.6), (50, -1.5), (60, -1.3), (70, -1.0), (80, -0.6), (90, -0.1), (100, 0.7), (103, 0.9)]
C = [(0, 1.6), (20, 1.5), (40, 1.4), (50, 1.6), (60, 1.6), (70, 1.9), (80, 2.4), (90, 3.0), (100, 3.8), (110, 4.5), (120, 5.2),
     (130, 5.8), (140, 6.6), (150, 7.5), (160, 8.7), (170, 10.2), (180, 12.4), (190, 14.0), (200, 14.8), (210, 15.8), (220, 16.8),
     (230, 16.6), (240, 15.9), (250, 15.0), (260, 14.2), (270, 12.8), (280, 11.6), (290, 10.3), (300, 9.0), (310, 8.0), (320, 7.5),
     (330, 7.5), (350, 7.4), (370, 7.6), (390, 7.7), (399, 7.7)]
B = [(0, 4.8), (20, 4.8), (40, 5.0), (50, 5.1), (60, 5.3), (70, 5.6), (80, 6.0), (90, 6.7), (100, 7.5), (110, 8.1), (120, 8.8),
     (130, 9.3), (140, 10.0), (150, 10.7), (160, 12.3), (170, 13.9), (180, 15.6), (190, 16.9), (200, 18.3), (210, 19.4), (220, 20.1),
     (230, 20.0), (240, 19.1), (250, 18.2), (260, 17.1), (270, 15.9), (280, 14.6), (290, 13.4), (300, 12.3), (310, 11.0), (320, 10.6),
     (350, 10.5), (370, 10.7), (390, 10.8), (399, 10.8)]
A = [(0, 8.6), (30, 8.5), (40, 8.6), (50, 8.7), (60, 9.0), (70, 9.3), (80, 9.7), (90, 10.0), (100, 11.0), (110, 12.0), (120, 12.9),
     (130, 13.9), (140, 15.4), (150, 16.4), (160, 17.2), (170, 18.5), (180, 19.9), (190, 21.1), (200, 22.4), (210, 23.3), (220, 24.4),
     (230, 23.9), (240, 23.1), (250, 22.1), (260, 20.8), (270, 19.5), (280, 18.4), (290, 17.1), (300, 16.0), (310, 14.9), (320, 14.5),
     (350, 14.7), (370, 14.9), (399, 15.0)]
E = [(0, -4.2), (10, -4.3), (20, -4.5), (40, -4.6), (50, -4.4), (60, -4.3), (70, -3.9), (80, -3.6), (90, -3.0), (100, -2.5), (110, -2.3),
     (120, -2.5), (130, -2.9), (140, -3.8), (150, -5.1), (160, -6.5), (170, -8.1), (180, -9.9), (190, -11.7), (196, -12.8)]
F = [(0, -7.5), (10, -7.6), (20, -7.8), (40, -8.0), (50, -7.8), (60, -7.7), (70, -7.4), (80, -7.1), (90, -6.3), (100, -5.5), (110, -5.4),
     (120, -5.6), (130, -6.4), (140, -7.4), (150, -8.6), (160, -10.1), (170, -11.6), (180, -13.0), (190, -14.9), (196, -15.9)]
G = [(0, -11.2), (20, -11.3), (40, -11.7), (60, -11.6), (70, -11.3), (80, -11.0), (90, -10.5), (100, -10.0), (110, -9.9), (120, -10.1),
     (130, -10.6), (140, -11.5), (150, -12.7), (160, -13.9), (170, -15.7), (180, -17.5), (190, -18.9), (200, -20.4), (210, -21.1),
     (220, -21.1), (230, -21.3), (240, -21.7), (250, -21.4), (260, -20.4), (270, -19.0), (280, -17.5), (290, -16.2), (300, -15.0),
     (310, -14.3), (340, -14.3), (370, -14.1), (390, -13.8), (399, -13.8)]
# past the turning place: U north of the islands' lane; E2 F2 H2 the three south of the middle
U = [(222, 13.6), (230, 13.5), (240, 12.9), (250, 12.1), (260, 11.1), (270, 9.7), (280, 8.6), (290, 7.3), (300, 6.0), (310, 5.1),
     (320, 4.5), (370, 4.5), (390, 4.7), (399, 4.7)]
E2 = [(224, -11.0), (230, -11.3), (240, -11.6), (250, -11.3), (260, -9.9), (270, -8.6), (280, -7.3), (290, -6.1), (300, -5.4),
      (310, -4.9), (320, -4.7), (360, -4.7), (380, -4.4), (399, -4.3)]
F2 = [(222, -13.6), (230, -13.9), (240, -14.2), (250, -13.9), (260, -12.9), (270, -11.1), (280, -9.8), (290, -8.9), (300, -8.0),
      (310, -7.6), (350, -7.7), (370, -7.4), (399, -7.4)]
H2 = [(224, -16.8), (230, -17.1), (240, -17.7), (250, -17.5), (260, -16.1), (270, -14.4), (280, -13.1), (290, -12.1), (300, -11.5),
      (310, -11.0), (320, -10.8), (360, -10.7), (380, -10.4), (399, -10.3)]
# the lines that part before the islands (fine dashes to s 142, then the hatched wedge's sides) and close after them
PART_N = [(103, 3.8), (113, 3.9), (125, 3.3), (142, 2.2), (155, 2.4), (163, 3.2), (168, 3.9)]
PART_S = [(103, 0.9), (115, 1.4), (130, 1.7), (142, 1.9), (155, 0.3), (163, -0.9), (168, -1.6)]
CLOSE_N = [(287, 4.9), (290, 4.4), (300, 3.1), (310, 1.9), (320, 1.3), (350, 1.3), (370, 1.5), (380, 1.8), (399, 1.9)]
CLOSE_S = [(287, -2.9), (290, -2.7), (300, -2.2), (310, -1.8), (320, -1.5), (360, -1.6), (380, -1.3), (399, -1.2)]
# the turning place's own lines: the eastbound turning lane's (from the lane's south side round to the westbound way) and
# the westbound one's (from the north round to the eastbound), the line between its two lanes, their stop lines
TURN_E = [(142, -0.9), (150, -2.0), (160, -3.4), (170, -5.0), (180, -7.0), (187, -8.2), (193, -8.9), (197, -8.7), (201, -6.8), (204, -3.5),
          (205.6, 0.5), (205.3, 4.5), (203.6, 8.6)]
TURN_W = [(222, 13.6), (217.5, 12.2), (213.5, 8.8), (211.2, 4.5), (210.6, 0.0), (211.3, -4.0), (212.5, -6.5)]
TURN_MID = [(217.0, 6.0), (215.2, 3.2), (214.6, 0.0), (215.0, -3.4), (216.0, -5.9)]
BARS = [((196.6, 7.9), (203.6, 8.6)), ((212.5, -6.5), (220.3, -5.3)), ((197.6, -9.0), (195.6, -25.9))]      # stop lines, 0.4 m wide
# the kerbed islands, their outlines (the 1997 scan's bright kerb)
ISLES = [[(168.0, 0.6), (170.0, 3.0), (175.0, 5.0), (180.0, 6.2), (187.0, 7.4), (192.0, 7.6), (196.0, 6.7), (198.3, 4.0), (199.0, 1.0),
          (198.4, -2.0), (196.2, -4.4), (193.0, -5.4), (190.0, -5.3), (185.0, -4.5), (180.0, -3.4), (175.0, -2.3), (170.0, -1.0)],
         [(218.8, 0.0), (219.3, 3.2), (221.0, 6.8), (224.0, 9.2), (228.0, 10.2), (235.0, 10.0), (245.0, 9.0), (255.0, 8.0), (265.0, 6.9),
          (275.0, 5.6), (282.0, 4.6), (286.0, 3.5), (288.0, 1.0), (287.0, -1.0), (284.0, -2.3), (279.0, -3.4), (270.0, -5.0),
          (262.0, -6.3), (250.0, -7.6), (240.0, -8.1), (232.0, -8.0), (226.0, -7.0), (222.0, -4.8), (219.8, -2.2)],
         [(308.2, 0.0), (308.8, 0.8), (355.8, 0.8), (356.6, 0.0), (355.8, -0.8), (308.8, -0.8)]]
STRIP = 2                   # (the last: the narrow planted strip)
HATCH = ((145.0, 167.0, PART_S, PART_N), (289.0, 307.0, CLOSE_S, CLOSE_N), (358.5, 396.0, CLOSE_S, CLOSE_N))
# the two shelters at the north kerb (their roofs' middles, 10 m long: 1996 · 1997)
SHELTERS = [(316.8, 26.1), (333.2, 25.4)]
# the way the one that turns round goes, from the westbound lane to the eastbound
TURN = [(232.0, 11.9), (226.0, 12.0), (221.5, 11.2), (217.4, 8.6), (214.7, 4.6), (213.9, 0.0), (214.9, -4.4), (217.6, -7.7), (221.8, -9.4), (227.0, -9.8),
        (233.0, -9.9)]
_tab = lambda T, s: np.interp(s, *zip(*T))
_mid = lambda P, Q, s: (_tab(P, s) + _tab(Q, s)) / 2
_line = {}


def _setup(road):
    """the middle line, as the scans were straightened along it"""
    if _line:
        return
    P = np.round(np.asarray(road.P, float), 2)
    cum = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
    s = np.arange(0.0, 460.0, 0.1)
    x = ndimage.gaussian_filter1d(np.interp(s, cum, P[:, 0]), 40, mode='nearest')
    y = ndimage.gaussian_filter1d(np.interp(s, cum, P[:, 1]), 40, mode='nearest')
    t = np.stack([np.gradient(x), np.gradient(y)], 1)
    t /= np.hypot(*t.T)[:, None]
    _line.update(s=s, x=x, y=y, nx=-t[:, 1], ny=t[:, 0], ls=LineString(np.stack([x, y], 1)[::5]))


def at(s, o):
    L = _line
    return (np.interp(s, L['s'], L['x']) + np.interp(s, L['s'], L['nx']) * o,
            np.interp(s, L['s'], L['y']) + np.interp(s, L['s'], L['ny']) * o)


def so(x, y):
    """(s, o) of points"""
    p = shapely.points(np.stack([np.ravel(x), np.ravel(y)], 1).astype(float))
    d = shapely.line_locate_point(_line['ls'], p)
    s = np.clip(d * (_line['s'][-1] / _line['ls'].length), 0.0, _line['s'][-1])
    for _ in range(2):                                          # (onto the normal through the point)
        qx, qy = at(s, 0.0)
        nx, ny = np.interp(s, _line['s'], _line['nx']), np.interp(s, _line['s'], _line['ny'])
        s = np.clip(s + (np.ravel(x) - qx) * ny - (np.ravel(y) - qy) * nx, 0.0, _line['s'][-1])
    qx, qy = at(s, 0.0)
    nx, ny = np.interp(s, _line['s'], _line['nx']), np.interp(s, _line['s'], _line['ny'])
    o = (np.ravel(x) - qx) * nx + (np.ravel(y) - qy) * ny
    return s.reshape(np.shape(x)), o.reshape(np.shape(x))


kerb_n = lambda s: _tab(KERB_N, s)
_road_z = lambda s: np.interp(s, *_line['z'])       # (the road's middle as grade() laid it, working datum)
kerb_s = lambda s: _tab(KERB_S, s)
edge_n = lambda s: _tab(KERB_N + FLARE, s)
walk_s = lambda s: _tab(WALK_S, s)


def _pts(T, step=2.0):
    """a table's line as campus points, every `step` m along"""
    T = np.array(T, float)
    out = []
    for (s0, o0), (s1, o1) in zip(T[:-1], T[1:]):
        n = max(1, int(round(math.hypot(s1 - s0, o1 - o0) / step)))
        out += [at(s0 + (s1 - s0) * i / n, o0 + (o1 - o0) * i / n) for i in range(n)]
    return np.array(out + [at(*T[-1])], float)


def _even(P, step):
    """the line again, every `step` m: the dashes are cut by its pieces"""
    ls = LineString(P)
    return np.array([ls.interpolate(d).coords[0] for d in np.arange(0.0, ls.length, step)])


def _fn(f, s0, s1, step=2.0):
    ss = np.append(np.arange(s0, s1, step), s1)
    return np.stack(at(ss, f(ss)), 1)


def _band(f0, f1, s0=0.0, s1=S_E, step=2.0):
    return Polygon([tuple(p) for p in _fn(f0, s0, s1, step)] + [tuple(p) for p in _fn(f1, s0, s1, step)[::-1]]).buffer(0)


def _round(T, n=2):
    """a closed ring's corners cut (Chaikin)"""
    P = np.array(T, float)
    for _ in range(n):
        Q = np.roll(P, -1, axis=0)
        P = np.stack([P * 0.75 + Q * 0.25, P * 0.25 + Q * 0.75], 1).reshape(-1, 2)
    return P


def isles():
    return [Polygon([at(s, o) for s, o in (_round(I) if k != STRIP else I)]).buffer(0) for k, I in enumerate(ISLES)]


def carriageway():
    """from kerb to kerb, the islands in it"""
    return _band(edge_n, kerb_s)


def lanes97():
    """the lanes' middle lines, west to east as (s, o): {(way, k)}; way 1 westbound (north), -1 eastbound; k 0 next to the
    middle .. 4 the kerb's.  k 0 only from the turning place east"""
    ss = np.arange(0.0, S_E + 0.1, 3.0)
    f = smoothstep((ss - 192.0) / 36.0)                                # (from a lane west of the turning place to the one past it)
    n2 = np.where(ss < 100, _mid(D, C, ss), np.maximum(_tab(C, ss) - 1.7, 0.0))
    n2 = np.where(ss < 100, n2, n2 + (_mid(D, C, 100.0) - (float(_tab(C, 100.0)) - 1.7)) * (1 - smoothstep((ss - 100) / 30.0)))
    out = {(1, 4): _tab(A, ss) + 1.9, (1, 3): _mid(B, A, ss), (1, 2): _mid(C, B, ss),
           (1, 1): n2 * (1 - f) + _mid(U, C, np.maximum(ss, 222.0)) * f,
           (-1, 4): _tab(G, ss) - 1.9, (-1, 3): _mid(F, G, ss) * (1 - f) + _mid(H2, G, ss) * f,
           (-1, 2): _mid(E, F, ss) * (1 - f) + _mid(F2, H2, ss) * f}
    # (the innermost through lane: between D, or the turning lane's line past it, and E)
    inner = np.where(ss < 103, _tab(D, ss), _tab([(103, 0.9), (142, -0.7)] + TURN_E[1:7], ss))
    out[(-1, 1)] = (inner + _tab(E, ss)) / 2 * (1 - f) + _mid(E2, F2, ss) * f
    k = ss >= 232.0
    # (the large island's two sides, 0.4 m off its kerb, then the wedge's)
    north = np.where(ss < 288, _tab([(228, 10.6), (235, 10.4), (245, 9.4), (255, 8.4), (265, 7.3), (275, 6.0), (282, 5.0), (288, 4.7)], ss), _tab(CLOSE_N, ss))
    south = np.where(ss < 288, _tab([(232, -8.4), (240, -8.5), (250, -8.0), (262, -6.7), (270, -5.4), (279, -3.8), (288, -2.8)], ss), _tab(CLOSE_S, ss))
    out[(1, 0)] = np.where(k, (north + _tab(U, ss)) / 2, np.nan)
    out[(-1, 0)] = np.where(k, (south + _tab(E2, ss)) / 2, np.nan)
    return ss, out


# ----------------------------------------------------------------------------- the ground
def grade(Hn, X, Y, keep, sample, road, wall, bank):
    """Late: the road's bed out to the 1997 kerbs and their sidewalks at the middle's height, eased into the ground behind
    them (4 m on the campus's side, 8 m on the railway's).  keep: nodes not to move; the ground before the gate's wall
    (gate_town.plan) and under the railway's bank (bank: its footprint) stays.  Returns a summary"""
    _setup(road)
    H0 = Hn.copy()
    box = (X > -480) & (X < -100) & (Y > -490) & (Y < -270)
    s, o = so(X[box], Y[box])
    ss = np.arange(0.0, S_E + 1, 4.0)
    _line['z'] = (ss, ndimage.gaussian_filter1d(np.array([float(sample(*map(float, at(q, 0.0)))) for q in ss]), 1.0, mode='nearest'))
    zr = _road_z(s)
    # (before the flare the sidewalk's back; past it the mouth is gate_town's)
    n0 = np.where(s < 350, kerb_n(s) + WALK_N + 0.8, edge_n(s) + 0.8)
    s0 = kerb_s(s) - walk_s(s) - 0.8
    w = np.where(o > 0, 1.0 - smoothstep((o - n0) / 4.0), 1.0 - smoothstep((s0 - o) / 8.0))
    w *= smoothstep((s - 1.0) / 12.0) * smoothstep((S_E - 4.0 - s) / 14.0)
    w0, w1 = np.array(wall[0], float), np.array(wall[1], float)
    wt = (w1 - w0) / np.linalg.norm(w1 - w0)
    u, v = (X[box] - w0[0]) * wt[0] + (Y[box] - w0[1]) * wt[1], -(X[box] - w0[0]) * wt[1] + (Y[box] - w0[1]) * wt[0]
    w = np.where((u > -12) & (u < np.linalg.norm(w1 - w0) + 12), w * np.clip((-v - 6.0) / 5.0, 0, 1), w)
    w = np.where(keep[box] | shapely.contains_xy(bank.buffer(1.0), X[box], Y[box]), 0.0, w)
    Hn[box] = Hn[box] * (1 - w) + zr * w
    m = Hn - H0
    return dict(nodes=int((np.abs(m) > 0.05).sum()), low=round(float(m.min()), 2), high=round(float(m.max()), 2))


# ----------------------------------------------------------------------------- gate_town.layout's end
def layout(town, extra, road, bank, R2):
    """gate_town's section west of the junction's box taken off its two dicts and the 1997 one laid in its place.
    extra['west_in']: what seomunway97.layout goes on from"""
    from gate_town import no_holes
    _setup(road)
    west = lambda pts: max(p[0] for p in pts) < X_E + 1.0
    line = lambda kind, w, P: town['paint'].append(dict(kind=kind, w=w, pts=R2(P)))
    # ---- the paint
    town['paint'] = [p for p in town['paint'] if not west(p['pts'])]
    for T in (A, B, C, E, F, G, U, E2, F2, H2):
        line('white_dash', 0.12, _even(_pts(T), 2.0))
    line('yellow_dash', 0.15, _even(_pts(D), 2.0))
    for T in (PART_N, PART_S):
        line('yellow_fine', 0.12, _even(_pts([q for q in T if q[0] <= 142]), 1.0))
        line('yellow', 0.15, _pts([q for q in T if q[0] >= 142]))
    for T in (CLOSE_N, CLOSE_S):
        line('yellow', 0.15, _pts(T))
    line('white', 0.15, _pts(TURN_E, 1.5))
    line('white', 0.15, _pts(TURN_W, 1.5))
    line('white', 0.12, _pts(TURN_MID, 1.5))
    for a, b, S_, N_ in HATCH:
        for q in np.arange(a, b, 2.4):
            o0, o1 = float(_tab(S_, q)) + 0.2, float(_tab(N_, q)) - 0.2
            if o1 - o0 > 0.5:
                dq = min(0.55 * (o1 - o0), 3.0)
                line('yellow', 0.25, [at(q, o0), at(q + dq, float(_tab(N_, q + dq)) - 0.2)])
    for (s0, o0), (s1, o1) in BARS:
        L = math.hypot(s1 - s0, o1 - o0)
        n = (-(o1 - o0) / L * 0.2, (s1 - s0) / L * 0.2)
        town['zebra'].append(R2([at(s0 - n[0], o0 - n[1]), at(s1 - n[0], o1 - n[1]), at(s1 + n[0], o1 + n[1]), at(s0 + n[0], o0 + n[1])]))
    # ---- the kerbs: gate_town's two runs west of the box go (what is left of the south one runs on from s 399)
    old, town['kerbs'] = town['kerbs'], []
    for run in old:
        rest = [q for q in run if q[0] > X_E - 1.0]
        if west(run):
            continue
        town['kerbs'].append(run if len(rest) == len(run) else rest)
    town['kerbs'] += [R2(np.vstack([_fn(kerb_n, 0.0, 350.0, 3.0), [at(*q) for q in FLARE[:2]]])), R2(_fn(kerb_s, 0.0, S_E, 3.0))]
    south = [q for r in old for q in r if X_E - 1.0 < q[0] < -100.0 and q[1] < road.P[0][1] - 100 and q[1] < -450]
    if south:
        e = at(S_E, float(kerb_s(S_E)))
        more = [q for q in sorted(south) if q[0] > e[0] + 0.3]
        if more:
            town['kerbs'][-1] += more
            town['kerbs'] = [r for r in town['kerbs'] if not (len(r) == len(more) and r == more)]
    isl = isles()
    for g in isl:
        ring = list(shapely.geometry.polygon.orient(g, -1.0).exterior.coords)
        town['kerbs'].append(R2(ring))
    # ---- the asphalt, the sidewalks
    zone = _band(lambda s: s * 0 + 60.0, lambda s: s * 0 - 45.0)            # (gate_town's section taken off)
    way = carriageway()
    paints = extra['paints']
    asph0, walk_n0, walk_s0 = paints['asphalt'][0], paints['pavers'][0], paints['pavers'][1]
    paints['asphalt'][0] = no_holes(unary_union([asph0.difference(zone), way.difference(unary_union(isl))]).buffer(0))
    back = _band(lambda s: kerb_n(s) + WALK_N, kerb_n, 0.0, 350.0)
    paints['pavers'][0] = unary_union([walk_n0, back]).difference(way).difference(extra['mouth']).buffer(0)
    ws = _band(kerb_s, lambda s: kerb_s(s) - walk_s(s)).difference(bank)
    paints['pavers'][1] = unary_union([walk_s0.difference(zone), ws]).buffer(0)
    way97.update(road=way, isl=isl, walk=unary_union([ws, back]))
    # ---- the walker
    span = extra['ssr_open'].difference(zone)
    extra['ssr_open'] = unary_union([span, way, ws]).buffer(0.02).buffer(-0.02)
    kn = np.array(extra['kerb_n'])
    edge = _fn(edge_n, 0.0, S_E - 3.0, 3.0)
    extra['kerb_n'] = np.vstack([edge, kn[kn[:, 0] > edge[-1, 0] + 0.5]])
    lim = edge.copy()
    lim[:, 1] -= 0.1
    town['limit'] = R2(lim) + [q for q in town['limit'] if q[0] > edge[-1, 0] + 0.5]
    # ---- the lanes (gate_town's five a way in its order: eastbound k 0 .. 4, westbound 0 .. 4)
    ss, T97 = lanes97()
    k_ = {1: 0, -1: 0}
    x_j = float(at(S_E, 0.0)[0])
    for ln in town['lanes']:
        P = np.array(ln['pts'], float)
        east = P[-1][0] > P[0][0]
        way_ = -1 if east else 1
        o = T97[(way_, k_[way_])].copy()
        k_[way_] += 1
        Q = P if east else P[::-1]                              # (west to east)
        # (eased into gate_town's own section over the last 20 m)
        go = so(Q[:, 0], Q[:, 1])
        f = smoothstep((ss - (S_E - 20.0)) / 20.0)
        order = np.argsort(go[0])
        o = o * (1 - f) + np.interp(ss, go[0][order], go[1][order]) * f
        m = ~np.isnan(o)
        run = np.stack(at(ss[m], o[m]), 1)
        Q = np.vstack([run, Q[Q[:, 0] > x_j + 1.0]])
        ln['pts'] = R2(Q if east else Q[::-1])
    # ---- what stands along it: the lamps and shelters to the new kerbs in their places in the lists; shrubs off the road
    for p in extra['props']:
        s, o = (float(v) for v in so(p[1], p[2]))
        if p[1] < X_E and s < S_E and abs(o) < 24:
            q = at(s, float(kerb_n(min(s, 349.0))) + 0.7 if o > 0 else float(kerb_s(s)) - 0.7)
            p[1], p[2] = round(float(q[0]), 2), round(float(q[1]), 2)
    for st, q in zip(town['stops'], SHELTERS):
        st[0], st[1] = (round(float(v), 2) for v in at(*q))
    strip = isl[STRIP].buffer(0.8)
    off = way.buffer(0.6).union(ws)
    extra['shrubs'][:] = [q for q in extra['shrubs'] if not off.contains(Point(q[1], q[2])) and not strip.contains(Point(q[1], q[2]))]   # (the strip's own: shrubs())
    # ---- the map: one line to s 150, one each side of the islands, one again
    P0 = extra['paths'][0]
    one = lambda s0, s1, f, w: dict(kind='primary', w=w, pts=[[round(float(v), 1) for v in q] for q in _fn(f, s0, s1, 10.0)])
    extra['paths'][:1] = [one(0.0, 160.0, lambda s: (kerb_n(s) + kerb_s(s)) / 2, 33.0), one(150.0, 300.0, lambda s: (kerb_n(s) + np.interp(s, [150, 175, 225, 290], [2, 5, 10, 2])) / 2, 19.0),
                          one(150.0, 300.0, lambda s: (kerb_s(s) + np.interp(s, [150, 175, 240, 290], [-1, -2.5, -8, -2])) / 2, 20.0),
                          one(290.0, S_E, lambda s: (kerb_n(np.minimum(s, 340.0)) + kerb_s(s)) / 2, 42.0),
                          dict(P0, pts=[q for q in P0['pts'] if q[0] > X_E - 2.0])]
    extra['west_in'] = dict(kn=at(0.0, float(kerb_n(0.0))), ks=at(0.0, float(kerb_s(0.0))),
                            lines={k: at(0.0, T[0][1]) for k, T in dict(A=A, B=B, C=C, D=D, E=E, F=F, G=G).items()})
    return dict(road_m2=round(way.area), isles_m2=[round(g.area) for g in isl], kerb_n=len(edge))


way97 = {}                          # (layout's polygons, for the planting)


def uturn(town):
    """after the signals' stop lines are set (sinchon_rotary.layout): the innermost lane of each way is one, west on the
    north side to the turning place, round and back east; its stop lines with it"""
    L = [l for l in town['lanes'] if l.get('ss')]
    e = next(l for l in L if l['pts'][-1][0] > l['pts'][0][0])
    w = next(l for l in L if l['pts'][-1][0] < l['pts'][0][0])
    x0 = float(at(233.5, 0.0)[0])
    a = [q for q in w['pts'] if q[0] > x0 or so(q[0], q[1])[0] > 233.5]
    b = [q for q in e['pts'] if q[0] > x0 or so(q[0], q[1])[0] > 233.5]
    P = np.array(TURN, float)
    for _ in range(2):
        P = np.vstack([P[:1], np.stack([P[:-1] * 0.75 + P[1:] * 0.25, P[:-1] * 0.25 + P[1:] * 0.75], 1).reshape(-1, 2), P[-1:]])
    t = [[round(float(v), 2) for v in at(*q)] for q in P]
    cut = LineString(e['pts']).length - LineString(b).length
    lead = LineString(a + t + b[:1]).length
    e['stops'] = [list(q) for q in w['stops']] + [[round(q[0] - cut + lead, 1)] + list(q[1:]) for q in e['stops']]
    e['pts'] = a + t + b
    e['turn'] = 1                                               # (web/src/town.js: slower round the bend)
    town['lanes'] = [l for l in town['lanes'] if l is not w]
    return round(LineString(e['pts']).length)


# ----------------------------------------------------------------------------- the bank north of the sidewalk, s 60 - 200
# 2026-12-31 note 「여기 지형 어색해」 (reference/고증/4.8.7 「북쪽 비탈」): the ground's level (해발) along the road from d 11 m behind the
# kerb on, by the leafless pair 1996 26/16 x 26/17 (3 m windows, correlation 0.7 - 0.97); the game had a hump there, 0.5 m
# over it at s 160 and 2.1 m at s 180
BANK97 = [(135, 31.4), (140, 31.5), (150, 31.0), (160, 30.8), (170, 30.7), (180, 29.9), (190, 29.9), (200, 29.7)]
BANK97_FAR = [(135, 31.3), (150, 31.0), (160, 30.7), (170, 30.2), (180, 29.3), (190, 29.8), (200, 29.7)]      # (from d 20)
# its west half, s 18 - 143: the wood climbs to a works terrace (a bare track between two rows of stacked materials, d 18 to
# TERR97_EDGE), and that drops 1.2 m to the 야구장.  TERR97: the bare track's level, the mean of December 1996 (three pairs)
# and July 1997 (26/16 x 26/15), which read 32.25 and 32.05 m with the 야구장 itself at 31.05 and 30.85; TERR97_RISE: the
# wood's floor, (d, the part of the way up from the road); TERR97_EDGE: the middle of the drop, (s, d).  The game had it on
# the 야구장's level: OSM's pitch of today reaches over the track to d 12 - 20
TERR97 = [(18, 31.5), (28, 31.8), (40, 31.95), (58, 32.0), (76, 32.1), (90, 32.2), (112, 32.2), (120, 32.1), (130, 31.85), (136, 31.6), (143, 31.2)]
TERR97_RISE = [(5.5, 0.0), (8.0, 0.3), (10.0, 0.45), (12.0, 0.52), (14.0, 0.65), (16.0, 0.85), (18.0, 1.0)]
TERR97_EDGE = [(28, 43.0), (34, 41.5), (40, 40.5), (46, 38.5), (52, 36.0), (70, 35.5), (76, 33.5), (88, 33.0), (100, 34.0), (112, 32.5), (118, 32.0), (124, 31.0), (136, 33.0)]
TERR97_DROP = 7.0           # (m across: no less than a 5 m cell's diagonal, or the edge comes out in teeth.  The scans' is 4 m)
# the wooded strip's far edge in July 1997 (d behind the kerb): the crowns' edge less their half
WOOD97 = [(60, 15.0), (100, 14.0), (130, 13.5), (160, 14.0), (175, 11.5), (183, 9.0)]
BANK97_OSM = [(-309.9, -391.3), (-304.0, -378.3), (-302.1, -376.8)]     # (OSM's walk up it: none in the 1996 · 1997 scans)


def bank97_grade(Hn, X, Y, keep):
    """right after grade(): from the sidewalk's back (as graded) up to BANK97 at d 12, eased into the ground at d 26 - 36; west
    of s 133 - 143 up to the terrace TERR97 at d 18 and down from its edge to the ground as it is"""
    import datum
    H0 = Hn.copy()
    box = (X > -450) & (X < -285) & (Y > -400) & (Y < -270)
    s, o = so(X[box], Y[box])
    d = o - kerb_n(s)
    tilt = datum.tilt(X[box], Y[box])
    zk = _road_z(s)
    back = d > WALK_N + 1.0
    zt = _tab(BANK97, s) + (_tab(BANK97_FAR, s) - _tab(BANK97, s)) * smoothstep((d - 13.0) / 7.0) + tilt
    f = smoothstep((d - (WALK_N + 1.0)) / 6.5)
    east = smoothstep((s - 133.0) / 10.0)
    w = east * smoothstep((200.0 - s) / 8.0) * smoothstep((36.0 - d) / 10.0) * back
    ft = _tab(TERR97_RISE, d)
    wt = (1.0 - east) * smoothstep((s - 18.0) / 10.0) * (1.0 - smoothstep((d - _tab(TERR97_EDGE, s)) / TERR97_DROP + 0.5)) * back
    w, wt = np.where(keep[box], 0.0, w), np.where(keep[box], 0.0, wt)
    Hn[box] = Hn[box] * (1 - w - wt) + (zk * (1 - f) + zt * f) * w + (zk * (1 - ft) + (_tab(TERR97, s) + tilt) * ft) * wt
    m = Hn - H0
    return dict(nodes=int((np.abs(m) > 0.05).sum()), low=round(float(m.min()), 2), high=round(float(m.max()), 2))


def bank97_ground():
    """(the trees' ground, the later walk's strip north of the sidewalk): build_campus.py paints the one bare, the other lawn"""
    back = lambda s: kerb_n(s) + WALK_N + 2.2
    wood = _band(lambda s: kerb_n(s) + _tab(WOOD97, s) + 1.5, back, 62.0, 183.0)
    walk = LineString(BANK97_OSM).buffer(2.0).difference(_band(lambda s: kerb_n(s) + WALK_N + 0.6, kerb_s, 100.0, 260.0))
    return wood, walk


def bank97_paths(paths):
    n = len(paths)
    ends = [tuple(q) for q in (BANK97_OSM[0], BANK97_OSM[-1])]
    paths[:] = [p for p in paths if (tuple(p['pts'][0]), tuple(p['pts'][-1])) not in (tuple(ends), tuple(ends[::-1]))]
    return n - len(paths)


# ----------------------------------------------------------------------------- the planting
# the large island's crowns in July 1997, the evergreens' (dark in December too) marked pine
ISLE_TREES = [('zelkova', 226.5, 0.5, 0.75), ('zelkova', 231.5, -5.0, 0.85), ('zelkova', 233.0, 2.5, 0.7), ('pine', 238.5, 3.0, 0.75), ('pine', 241.0, -1.0, 0.6),
              ('zelkova_young', 249.5, 4.0, 0.8), ('zelkova_young', 253.5, 0.0, 0.7), ('zelkova', 266.5, -2.5, 0.85), ('zelkova', 272.0, 0.5, 0.8), ('zelkova_young', 277.0, 1.5, 0.7)]


def trees(have, off):
    """at the trees' very end: the islands' and the kerbside rows (the trunks' foot by the leafless scans' shadows: 9 m apart
    behind the north kerb to s 180, 8 m behind the south one to s 90 and close together from s 105 to 235)"""
    from scipy.spatial import cKDTree
    rd = random.Random(19975)
    tk = cKDTree(np.array([(t[1], t[2]) for t in have]))
    out = []
    shapely.prepare(off)

    def put(sp, s, o, sc, r):
        x, y = (float(v) for v in at(s, o))
        if tk.query((x, y))[0] < r or shapely.contains_xy(off, x, y):
            return
        out.append([sp, round(x, 2), round(y, 2), round(sc, 2), round(rd.uniform(0, 6.28), 2)])
    for sp, s, o, sc in ISLE_TREES:
        put(sp, s, o, sc, 2.0)
    for s in np.arange(9.0, 184.0, 9.0):
        put('tulip', s, float(kerb_n(s)) + 1.0, rd.uniform(0.75, 0.9), 3.0)
    for s in np.arange(6.0, 90.0, 8.3):
        put('tulip', s, float(kerb_s(s)) - 1.4, rd.uniform(0.55, 0.7), 3.0)
    for s in np.arange(105.0, 236.0, 7.5):
        put('tulip', s, float(kerb_s(s)) - 1.6, rd.uniform(0.6, 0.75), 3.0)
    # the narrow strip's two young trees over its hedge (July 1997 crowns 5 m across; bare in December)
    for s, o, sc in ((316.2, 0.0, 0.42), (335.0, 0.0, 0.45)):
        put('zelkova_young', s, o, sc, 2.0)
    # the bank's wood: crowns touching from the sidewalk to the site's edge in July 1997, bare in December 1996 (the trunks'
    # places are not read one by one; the kinds as the wood further west, seomunway97.trees)
    here = []
    for s in np.arange(64.0, 183.0, 4.6):
        far = float(_tab(WOOD97, s))
        for d in np.arange(WALK_N + 3.4, far + 0.1, 4.4):
            a, b = s + rd.uniform(-1.4, 1.4), d + rd.uniform(-1.1, 1.1)
            r, sc = rd.random(), rd.uniform(0.62, 0.9)
            x, y = at(a, float(kerb_n(a)) + b)
            if all(math.hypot(x - q[0], y - q[1]) > 3.3 for q in here):
                here.append((x, y))
                put('oak' if r < 0.45 else 'zelkova' if r < 0.8 else 'zelkova_young', a, float(kerb_n(a)) + b, sc, 3.0)
    return out


def shrubs():
    """the round dark shrub on the large island and the low clipped edge round the small one's lawn"""
    out = [['topiary_round', *(round(float(v), 2) for v in at(256.5, 2.0)), 1.6, 0.0]]
    ring = Polygon([(s, o) for s, o in _round(ISLES[0])]).buffer(-1.2)
    L = ring.exterior
    for d in np.arange(0.0, L.length, 1.9):
        p, q = L.interpolate(d), L.interpolate(d + 0.4)
        a, b = at(p.x, p.y), at(q.x, q.y)
        out.append(['hedge_low', round(float(a[0]), 2), round(float(a[1]), 2), 0.7, round(math.atan2(float(b[1] - a[1]), float(b[0] - a[0])), 3)])
    # the narrow strip s 308 - 357: one unbroken dark band between its kerbs in July 1997 (26/16), open only at s 311.8
    # (a post) and with two rounder crowns over it at s 329.3 and 342.0.  A clipped hedge, two rows
    for s in [310.1, *np.arange(313.4, 355.6, 1.7)]:
        for o in (-0.24, 0.24):
            a, b = at(s, o), at(s + 0.5, o)
            out.append(['hedge_low', round(float(a[0]), 2), round(float(a[1]), 2), 0.95, round(math.atan2(float(b[1] - a[1]), float(b[0] - a[0])), 3)])
    for s in (329.3, 342.0):
        out.append(['topiary_round', *(round(float(v), 2) for v in at(s, 0.0)), 0.95, 0.0])
    return out
