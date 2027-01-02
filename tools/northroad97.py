"""북문에서 나오는 길의 1997년 단면: 고리길(북문 ~ 갈림)과 헤어핀 아래 찻길의 차도 · 연석 · 보도 · 노면 표시 · 가로수
(reference/고증/3.21.2 「고리길의 단면」, 3.21.1 「헤어핀 아래의 단면」).  tools/build_campus.py 와 tools/muak.py 가 부른다.

    loop97()                 # muak.lanes97(): 고리길의 1997년 선(땅을 고르는 데와 그리는 지도에만)
    bed(s)                   # muak.level(): 찻길의 평평한 폭(왼쪽, 오른쪽)
    paint(gm)                # north97.paint97() 뒤: 차도와 보도를 그 단면으로
    curb_area(), hide()      # 연석을 세울 구역, 먼 숲의 덩어리를 감출 구역
    lines()                  # campus.json road_paint
    trees_off(trees), row(), wood(trees)

Frame: campus metres.  Read on 1996-11-28 27/14 · 27/15, 1996-12-23 26/13 · 26/14 (leafless) and 1997-07-28 26/14 · 27/15, each
put on the patch's own ground (data/terrain_north.npy) and laid out along the line in 0.1 m: the four winter frames agree
within 0.2 - 0.3 m on a kerb's shadow (a thin dark line on the road's side of the kerb south of it).
- The loop: CL runs from 북문 to the fork, s from (9, 914); INNER the kerb on its inner side (the shadow line), WALK_IN the
  far edge of the walk behind it, OUTER the kerb on the outside.  Kakao's roadview of 2008-08 (2381657) and 2010-12
  (1016786563) has the same: a walk behind a granite kerb on the inside, on the outside a kerb and planting with no walk.
- The road below the hairpin, s as muak.road(): LEFT the south-west kerb's shadow, WALK_L the walk's far edge, RIGHT the
  other kerb.  A row of street trees stands in the walk 0.4 m behind the kerb, 5.8 m apart (ROW).
"""
import math

import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

CL = [(9.0, 914.1), (13.0, 914.5), (17.0, 914.8), (20.9, 915.4), (24.8, 916.6), (28.2, 918.6), (31.0, 921.5), (33.0, 924.9),
      (34.4, 928.7), (35.3, 932.6), (36.0, 936.5), (36.6, 940.5), (37.4, 944.4), (38.7, 948.1), (40.9, 951.5), (43.8, 954.3),
      (47.3, 956.2), (51.1, 957.2), (55.1, 957.1), (58.8, 955.8), (61.8, 953.1)]
OUT97 = [(3.0, 912.3), (-6.0, 909.0)]               # (past the gate: the lane outside, as muak.lanes())
# (s, left of CL going from the gate to the fork: the outside +)
OUTER = [(9.0, 3.5), (12.0, 3.9), (28.0, 4.1), (32.0, 4.7), (36.0, 5.4), (44.0, 5.95), (48.0, 6.45), (52.0, 6.75), (56.0, 6.95), (64.0, 7.1)]
INNER = [(14.0, -3.7), (20.0, -4.2), (28.0, -4.5), (36.0, -4.15), (44.0, -4.25), (52.0, -4.6), (60.0, -4.9), (64.0, -5.65), (68.0, -6.55),
         (72.0, -6.9), (80.0, -6.9)]
WALK_IN = [(16.0, -6.4), (28.0, -7.0), (36.0, -6.3), (44.0, -6.5), (52.0, -7.3), (60.0, -8.5), (64.0, -9.2), (80.0, -9.6)]
# the fork's open asphalt: its north-west edge (a straight bright line in six frames) up to the west road, the east one down
FORK_W = [(42.0, 961.3), (49.7, 966.7), (57.0, 971.2), (58.7, 974.5), (59.6, 979.0)]
FORK_E = [(64.9, 979.0), (64.7, 960.3), (66.8, 954.3)]
# the road below the hairpin (muak.road()'s s, left +)
S0, S1 = 352.0, 606.0
LEFT = [(345.0, 3.5), (364.0, 4.0), (420.0, 3.9), (436.0, 4.6), (444.0, 5.1), (452.0, 4.9), (460.0, 4.1), (475.0, 4.0), (491.0, 3.7), (507.0, 4.0),
        (531.0, 4.15), (547.0, 4.35), (571.0, 4.5), (603.0, 4.45), (606.0, 4.6), (611.0, 5.35)]
RIGHT = [(345.0, -3.5), (440.0, -3.5), (515.0, -3.6), (531.0, -4.0), (603.0, -3.9), (611.0, -3.7)]
WALK_L = [(345.0, 6.6), (364.0, 7.4), (412.0, 7.4), (444.0, 8.3), (460.0, 6.6), (507.0, 6.5), (571.0, 6.9), (611.0, 8.3)]
ROW = [475.0, 480.9, 486.4, 491.8, 497.7, 503.3, 508.1, 514.1, 519.5, 525.3, 531.3, 537.5, 545.1, 551.1, 555.3, 561.0, 566.9, 572.3, 578.7,
       584.7, 590.8, 596.6, 602.1, 608.1]
# across the fork's lane, darker strips 1.1 m wide square to the way the cars turn (six frames; taken for a zebra crossing
# before): the middle of each, and the way it lies
BANDS = [(59.8, 955.7), (61.4, 954.1), (63.1, 952.6), (64.9, 951.0), (66.5, 949.3), (67.9, 947.4)]
BAND = (40.0, 3.4, 1.1)                             # (deg from east, length, width)
FORK_LINE = [(51.1, 957.2), (55.4, 956.3), (58.6, 954.2), (62.7, 950.0), (65.6, 946.4)]          # (on from s 604)
WOOD_IN = Polygon([(41.5, 909.0), (44.0, 920.0), (44.5, 935.0), (47.5, 943.0), (53.0, 945.5), (57.5, 941.0), (64.0, 926.0), (70.5, 909.0)])


def _f(tab):
    s, v = zip(*tab)
    return lambda q: np.interp(q, s, v)


outer, inner, walk_in, left, right, walk_l = map(_f, (OUTER, INNER, WALK_IN, LEFT, RIGHT, WALK_L))


def _cl():
    import muak
    return muak._line_of(CL)


def _main():
    import muak
    return muak.road()


def _off(line, ss, f):
    import muak
    return [tuple(float(c) for c in muak.at(line, s, float(f(s)))) for s in ss]


def loop97():
    """the loop from the fork out through 북문 (as muak.lanes()'s), with 'hw' (the level ground either side along s: the
    road and its walk) and 'poly' (its asphalt outside the gate; paint() lays the rest)"""
    import muak
    ln = muak._line_of(CL[::-1] + OUT97)
    g = LineString(CL).length - ln['s']                            # (the gate's s)
    ln['hw'] = np.where(g < 6.0, 3.25, np.interp(g, [6.0, 16.0, 36.0, 52.0, 64.0, 72.0], [3.25, 6.4, 6.3, 7.3, 9.2, 9.6]))
    ln['poly'] = LineString([CL[2]] + CL[1::-1] + OUT97).buffer(3.25, cap_style='flat')
    return ln


def bed(s, lo, hi):
    """muak.level(): the level ground's left and right reach at s (arrays; lo, hi: what it was)"""
    k = np.clip((s - 340.0) / 15.0, 0, 1)
    return np.maximum(lo, walk_l(s) + 0.5) * k + lo * (1 - k), np.maximum(hi, 1.0 - right(s)) * k + hi * (1 - k)


def _polys():
    c, m = _cl(), _main()
    sl, sm = np.arange(9.0, 64.01, 1.0), np.arange(S0, S1 + 0.01, 1.0)
    si = np.arange(14.0, 80.01, 1.0)
    gate = [(17.0, 912.7), (22.7, 911.2)]                          # (the south frame's end, along the lodge)
    road = Polygon(_off(c, sl, outer) + _off(c, np.arange(64.0, 13.9, -1.0), inner)).buffer(0)
    road = unary_union([road, Polygon(_off(c, [9.0, 14.0], outer) + _off(c, [14.0], inner) + gate[::-1][1:] + [(17.0, 917.4)]).convex_hull])
    main = Polygon(_off(m, sm, left) + _off(m, sm[::-1], right)).buffer(0)
    fork = Polygon(_off(c, [60.0, 64.0], outer) + FORK_W + FORK_E + _off(m, [611.0, S1, S1 - 4.0], right) +
                   _off(m, [S1 - 4.0, S1, 611.0], left) + _off(c, np.arange(80.0, 59.9, -1.0), inner)).buffer(0)
    asph = unary_union([road, main, fork]).buffer(0.3).buffer(-0.3)
    wl = Polygon(_off(c, si, inner) + _off(c, si[::-1], walk_in))
    wm = Polygon(_off(m, list(np.arange(S0, 611.01, 1.0)), left) + _off(m, list(np.arange(611.0, S0 - 0.01, -1.0)), walk_l))
    link = Polygon(_off(c, [78.0, 80.0], inner) + _off(m, [611.0, 608.0], left) + _off(m, [608.0, 611.0], walk_l) + _off(c, [80.0, 78.0], walk_in)).convex_hull
    return asph, unary_union([wl.buffer(0), wm.buffer(0), link]).buffer(0.2).buffer(-0.2).difference(asph)


def paint(gm):
    """the patch's map (muak.ground_map) with the road, its fork and its walks as in 1997"""
    import muak
    asph, walk = _polys()
    old = muak.APRON.buffer(0.1).difference(LineString([(62.0, 965.0), (62.0, 985.0)]).buffer(2.0))
    a = gm['asphalt'].difference(old).difference(walk).union(asph)
    p = gm['pavers'].difference(a).union(walk)
    done = a.union(p)
    return dict(gm, asphalt=a, pavers=p, dirt=gm['dirt'].difference(done), woods=gm['woods'].difference(done.buffer(1.6)))


def curb_area():
    """where kerbs stand north of the grid: along the road from y 800 on, and the loop to the gate"""
    import muak
    m = _main()
    asph, walk = _polys()
    return unary_union([muak.strip(m, muak.S_GRID - 4.0, S1, -6.0, 9.0), unary_union([asph, walk]).buffer(1.5)]) \
        .difference(Polygon([(-20.0, 900.0), (17.6, 900.0), (17.6, 925.0), (-20.0, 925.0)]))


def hide():
    """rings round the road where no far crown stands (campus.json terrain.north.hide)"""
    asph, walk = _polys()
    z = unary_union([asph, walk, WOOD_IN]).buffer(3.0).simplify(1.0)
    return [[[round(x, 1), round(y, 1)] for x, y in g.exterior.coords] for g in getattr(z, 'geoms', [z])]


def lines():
    """road_paint's: the middle line on round the fork, the lanes' lines and hatching either side of the toll booth, the
    two ladders before its bars, the stop line by 우유처리장's mouth, the darker strips"""
    import muak
    c, m = _cl(), _main()
    P = lambda *q: [[round(float(v), 2) for v in muak.at(c, s, o)] for s, o in q]
    mid = np.array([muak.at(m, 598.0), muak.at(m, 603.0)] + FORK_LINE[::-1])
    for _ in range(3):                                          # (the corners rounded, the ends kept)
        a, b = mid[:-1], mid[1:]
        mid = np.vstack([mid[:1], np.stack([a * 0.75 + b * 0.25, a * 0.25 + b * 0.75], 1).reshape(-1, 2), mid[-1:]])
    out = [dict(kind='yellow', w=0.15, pts=[[round(float(v), 2) for v in q] for q in mid])]
    W = lambda w, *q: out.append(dict(kind='white', w=w, pts=P(*q)))
    W(0.15, (68.0, 0.0), (60.0, 0.3))
    for a, b, s0, s1 in ((1.6, 0.0, 53.9, 60.0), (2.0, 0.3, 47.6, 36.0)):       # (from the booth's end to the point)
        tip = 0.3 if s1 > s0 else 1.2
        W(0.15, (s0, a), ((s0 + s1) / 2, (a + tip) / 2 + 0.1), (s1, tip))
        W(0.15, (s0, b), ((s0 + s1) / 2, (b + tip) / 2 - 0.1), (s1, tip))
        n = int(abs(s1 - s0) / 1.5)
        for k in range(n):
            f = k / n
            s, sg = s0 + (s1 - s0) * f, math.copysign(0.6, s1 - s0)
            W(0.12, (s, a + (tip - a) * f), (s + sg, b + (tip - b) * min(1.0, f + 0.6 / abs(s1 - s0))))
    for s0, s1, v0, v1 in ((44.0, 45.6, -3.5, 0.3), (52.0, 53.4, 2.2, 5.4)):
        for s in (s0, s1):
            W(0.12, (s, v0), (s, v1))
        for v in np.linspace(v0, v1, 7):
            W(0.12, (s0, v), (s1, v))
    out.append(dict(kind='white', w=0.4, pts=[[round(float(v), 2) for v in muak.at(m, 534.5, o)] for o in (-0.25, -1.9, -3.6)]))
    a, L, w = math.radians(BAND[0]), BAND[1] / 2, BAND[2]
    for x, y in BANDS:
        out.append(dict(kind='band', w=w, pts=[[round(x - math.cos(a) * L, 2), round(y - math.sin(a) * L, 2)],
                                               [round(x + math.cos(a) * L, 2), round(y + math.sin(a) * L, 2)]]))
    return out


def trees_off(trees):
    """the trees the planting left on the road or its walks, to the nearest point 1 m outside them, in their places in
    the list.  Returns how many"""
    asph, walk = _polys()
    z = unary_union([asph, walk]).buffer(1.0)
    shapely.prepare(z)
    n = 0
    for t in trees:
        if shapely.contains_xy(z, t[1], t[2]):
            e = z.exterior if z.geom_type == 'Polygon' else min(z.geoms, key=lambda g: g.distance(Point(t[1], t[2]))).exterior
            q = e.interpolate(e.project(Point(t[1], t[2])))
            t[1], t[2] = round(q.x, 2), round(q.y, 2)
            n += 1
    return n


def row():
    """the street trees in the walk below the hairpin (ROW: their feet in the four winter frames; the kind and the size
    are a guess, the crowns 7 - 8 m across in July 1997)"""
    import muak
    m = _main()
    out = []
    for k, s in enumerate(ROW):
        x, y = muak.at(m, s, float(left(s)) + 0.55)
        out.append(['zelkova', round(float(x), 2), round(float(y), 2), round(0.68 + 0.05 * math.sin(k * 2.4), 2), round((0.7 + 2.399 * k) % 6.283, 2)])
    return out


def wood(trees):
    """the wood inside the loop (closed crowns in July 1997), where the far crowns are hidden: trees on a lattice"""
    import muak
    return muak.woods_fill(WOOD_IN, trees, seed=16031, spacing=7.5)
