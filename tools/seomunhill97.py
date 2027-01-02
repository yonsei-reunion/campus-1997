"""서문 밖 골목 어귀 북쪽 언덕의 연희동 집 · 골목 · 땅 (reference/고증/3.22.1 「어귀 북쪽 언덕」).  tools/build_campus.py 가 부른다.

    seomunhill97.grade(Hn, X, Y, keep)            # 땅: 골목 · 마당 · 뜰의 단(seomunway97.grade 다음)
    asph = seomunhill97.paint()                   # 골목과 집 앞의 포장
    buildings += seomunhill97.houses(ground)      # 건물 목록의 맨 끝에
    walls, gates = seomunhill97.walls(ground)     # 담 · 대문 · 옹벽(campus.json seomunway 에 더함)
    seomunhill97.trees(have)                      # 나무 목록의 맨 끝에: 뜰의 나무

Frame: campus metres, x east, y north; the heights here are 해발.  Nothing here draws from build_campus.py's `rng`.

- The houses: the roofs of 1997-07-28 read on 26/16 (0.13 m/px), each carried to its own height.  The height: the whole
  roof matched between the frames of 1996, 1997, 1998 and 1999 (26/15 x 26/16 x 26/17), and apart from it the middle of
  the points matched on it every metre; the two lie within 1 m of each other on 20 of the 32 roofs (K4 is two of them
  side by side), and on the others it is a height between them, nearer to the frames that match best.  The 2006 survey (1:5000 「서울078」) has the same houses to 1 - 3 m.
- The ground: open spots on the lanes and in the yards, matched on the four years (within 0.5 m of each other on most),
  and the 2006 survey's contours and retaining walls between them.
- The walls' make is not read: kinds as along the lane (tools/seomunway97.py).  The ways are paved from wall to wall on the
  Kakao roadviews of May 2009 and October 2010.
"""
import math
import random

import numpy as np
import shapely
from scipy.interpolate import LinearNDInterpolator
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from campuskit import smoothstep
import datum
import seomunway97

# (name, the roof's height 해발, a pitched roof's cover, the outline)
HOUSES = [
    ('K1', 38.4, None, ((-613.6, -78.7), (-605.6, -88.0), (-611.7, -93.8), (-619.9, -84.0))),
    ('K2', 35.6, None, ((-610.3, -92.1), (-607.5, -96.4), (-609.1, -100.0), (-613.2, -93.9))),
    ('K3', 42.4, None, ((-629.8, -63.8), (-620.6, -61.2), (-615.1, -72.5), (-623.8, -76.5))),
    ('K4a', 42.3, None, ((-648.9, -48.0), (-638.4, -45.7), (-636.4, -55.5), (-644.2, -57.3))),
    ('K4b', 44.6, 'tile', ((-636.9, -45.9), (-627.5, -44.3), (-627.0, -52.6), (-635.3, -54.2))),
    ('K5', 45.5, None, ((-652.1, -25.3), (-644.8, -23.9), (-644.8, -22.8), (-638.8, -22.1), (-637.4, -30.9), (-650.4, -32.2))),
    ('K6', 33.6, None, ((-678.4, -12.0), (-671.6, -9.5), (-662.7, -14.8), (-661.2, -22.1), (-668.7, -20.9))),
    ('K7', 50.8, None, ((-625.1, -22.3), (-615.0, -21.3), (-613.9, -29.1), (-624.3, -32.2))),
    ('K8', 49.5, None, ((-613.2, -20.8), (-603.7, -19.0), (-601.8, -30.1), (-611.8, -31.9))),
    ('K9', 50.0, None, ((-603.1, -18.6), (-594.9, -17.3), (-592.4, -28.5), (-601.4, -30.2))),
    ('K10', 45.8, 'metal', ((-644.0, -7.7), (-621.1, -3.2), (-619.1, -12.5), (-642.1, -17.1))),
    ('K11', 48.2, 'metal', ((-620.0, -2.4), (-610.9, -1.0), (-606.6, -16.4), (-616.7, -17.9))),
    ('K12', 49.9, None, ((-586.1, -17.6), (-570.3, -14.8), (-568.9, -22.7), (-584.3, -25.3))),
    ('K13', 49.4, None, ((-579.0, -34.9), (-569.8, -25.6), (-563.0, -32.7), (-573.4, -41.6))),
    ('K14', 47.6, None, ((-567.4, -11.6), (-561.7, -7.2), (-554.1, -17.8), (-560.1, -22.7))),
    ('K15', 47.3, None, ((-584.7, -3.8), (-573.8, 4.3), (-568.1, -2.5), (-578.8, -10.8))),
    ('K16', 43.0, None, ((-559.7, 1.8), (-553.9, 6.0), (-548.9, 0.0), (-555.1, -4.4))),
    ('K17', 43.7, 'tile', ((-568.0, -50.6), (-558.5, -43.9), (-553.2, -51.0), (-562.7, -59.5))),
    ('K18', 49.2, None, ((-617.3, -43.4), (-605.4, -39.9), (-602.8, -49.3), (-615.5, -52.7))),
    ('K19', 44.2, None, ((-614.2, -53.5), (-599.7, -49.2), (-597.0, -58.8), (-611.7, -63.0))),
    ('K20', 48.8, None, ((-599.6, -41.1), (-593.1, -39.0), (-591.0, -43.3), (-581.7, -42.9), (-578.7, -49.7), (-587.2, -53.9), (-587.0, -55.7), (-593.1, -57.9))),
    ('K21', 40.6, 'tile', ((-588.3, -61.9), (-576.7, -54.2), (-571.4, -62.9), (-584.0, -67.4))),
    ('K22', 43.6, None, ((-604.6, -70.7), (-591.9, -64.1), (-587.1, -71.3), (-600.2, -78.1))),
    ('K23', 42.2, 'tile', ((-598.9, -79.0), (-585.4, -72.2), (-581.3, -79.0), (-588.7, -83.5), (-590.4, -80.0), (-595.7, -82.8))),
    ('K24', 39.8, 'metal', ((-633.5, 29.4), (-618.7, 32.0), (-616.8, 20.0), (-631.4, 18.7))),
    ('K25', 40.2, None, ((-617.9, 33.1), (-605.1, 35.4), (-603.8, 24.9), (-615.7, 21.5))),
    ('K26', 40.2, None, ((-604.9, 35.7), (-592.6, 37.4), (-591.0, 25.7), (-604.0, 24.7))),
    ('K27', 38.6, None, ((-583.3, 37.2), (-575.1, 37.4), (-572.5, 22.6), (-581.6, 22.9))),
    ('K28', 38.9, None, ((-644.6, 20.8), (-638.0, 26.4), (-631.0, 14.7), (-637.4, 9.9))),
    ('K29', 40.3, None, ((-649.7, 14.5), (-646.2, 17.0), (-640.9, 7.1), (-643.7, 5.1))),
    ('K30', 37.4, None, ((-667.1, 12.6), (-663.1, 18.4), (-651.1, 14.3), (-653.1, 6.9))),
    ('K31', 41.5, None, ((-662.9, 21.6), (-658.2, 28.6), (-643.0, 21.3), (-646.0, 15.9))),
    ('K32', 33.0, None, ((-677.1, 35.5), (-672.8, 41.8), (-659.9, 34.7), (-663.8, 28.1))),
]
HOUSE_ID0 = 993400
# the lanes' middles, 해발, and half widths: up from the mouth and round the block, the lane north of it, the way down its east
LANES = [
    (2.5, [(-565.5, -105.5, 35.9), (-575.0, -99.0, 35.3), (-583.0, -93.0, 34.9), (-589.0, -89.0, 34.5), (-597.0, -85.5, 34.4), (-605.0, -81.5, 34.3),
           (-610.0, -74.0, 35.0), (-614.5, -66.0, 36.6), (-619.0, -56.5, 37.7), (-622.5, -48.0, 38.3), (-620.5, -40.5, 39.0), (-612.0, -36.8, 39.6),
           (-600.0, -34.8, 40.0), (-590.0, -33.8, 40.0), (-583.5, -36.5, 39.8), (-578.0, -43.0, 39.3), (-573.0, -51.0, 38.6), (-569.0, -59.0, 38.0),
           (-567.5, -65.0, 37.6), (-571.5, -71.5, 36.9), (-578.5, -79.5, 35.8), (-584.5, -87.0, 34.8)]),
    (2.6, [(-556.0, 12.0, 37.2), (-564.0, 15.0, 37.1), (-575.0, 15.2, 37.2), (-588.0, 13.6, 37.4), (-600.0, 12.2, 37.7), (-611.0, 10.6, 37.6), (-622.0, 8.6, 37.1),
           (-636.0, 5.2, 36.3), (-648.0, 2.6, 34.8), (-658.0, 0.6, 33.3), (-666.0, -2.0, 31.6)]),
    (1.7, [(-524.0, -22.0, 37.3), (-533.0, -11.0, 37.3), (-541.5, 0.0, 37.3), (-550.5, 11.5, 37.2), (-556.0, 14.0, 37.2)])]
# paved yards: before the note's house (cars stood there in 1997 and 1999) and the level passage between it and the concrete
YARDS = [[(-581.5, -95.0), (-582.2, -88.5), (-579.6, -83.6), (-585.0, -81.0), (-599.0, -79.0), (-604.0, -83.0), (-599.5, -89.0), (-587.5, -98.0)],
         [(-587.9, -97.6), (-596.3, -106.2), (-594.3, -110.6), (-582.0, -97.0), (-581.5, -93.5)],
         [(-599.3, -89.3), (-598.0, -85.5), (-606.0, -80.5), (-610.5, -88.0), (-606.8, -97.0)],
         [(-601.5, -31.5), (-585.0, -30.5), (-578.0, -41.0), (-588.0, -41.0), (-601.0, -38.0)],
         [(-570.0, 12.0), (-571.0, 24.0), (-560.0, 24.0), (-553.0, 14.0), (-551.0, 8.0), (-557.0, 6.0)]]
# the ground off the lanes: open spots matched on the scans, the survey's contours and the terraces' edges by its walls
SPOTS = [(-586.0, -98.8, 35.0), (-591.5, -104.0, 34.9), (-583.0, -96.0, 35.0), (-597.5, -110.5, 29.2), (-590.0, -91.0, 34.5), (-598.0, -90.0, 34.3),
         (-608.0, -90.0, 34.3), (-606.0, -96.0, 34.0), (-613.0, -86.0, 34.1), (-621.0, -76.0, 35.0), (-618.0, -81.0, 34.4), (-625.5, -70.0, 36.3), (-631.0, -65.0, 36.6),
         (-627.0, -58.0, 37.4), (-630.0, -50.0, 38.2), (-636.0, -54.0, 37.6), (-646.0, -52.0, 36.8), (-649.0, -45.0, 37.2), (-633.0, -38.5, 40.0), (-641.0, -36.0, 39.2),
         (-650.0, -34.0, 38.6), (-656.0, -30.0, 37.6), (-657.0, -20.0, 37.6), (-641.0, -20.0, 40.8), (-656.0, -8.0, 37.6), (-648.0, -4.0, 38.6),
         (-636.0, -1.5, 40.0), (-620.0, 3.0, 41.0), (-604.0, 4.0, 41.3), (-590.0, 6.5, 41.3), (-578.0, 9.5, 41.0), (-568.0, 4.0, 41.4), (-560.0, 2.5, 40.6),
         (-600.0, -6.0, 43.8), (-603.0, -12.0, 43.8), (-613.0, -18.0, 43.6), (-630.0, -15.5, 42.4), (-636.0, -27.0, 41.6), (-628.0, -32.0, 42.6), (-612.0, -31.0, 42.8), (-601.0, -30.0, 42.9),
         (-592.0, -29.0, 42.6), (-584.0, -28.0, 42.6), (-577.0, -36.0, 42.0), (-571.0, -43.0, 41.6), (-566.0, -52.0, 40.4), (-562.0, -60.0, 40.2), (-561.0, -66.0, 40.2),
         (-590.0, -10.0, 43.8), (-578.0, -11.0, 43.4), (-566.0, -18.0, 42.6), (-550.0, -22.0, 42.0), (-546.0, -30.0, 42.7), (-552.0, -36.0, 43.0), (-560.0, -42.0, 42.6),
         (-540.0, -36.0, 42.8), (-556.0, -50.0, 42.0), (-545.0, -56.0, 42.2), (-556.0, -8.0, 41.8), (-548.0, -11.0, 41.4), (-538.0, -22.0, 41.6), (-531.0, -31.0, 42.0), (-553.0, 2.0, 40.4),
         (-553.0, -80.0, 40.1), (-545.0, -80.0, 40.4), (-565.0, -76.0, 39.8), (-569.0, -81.0, 39.4), (-576.0, -87.0, 38.8), (-572.0, -94.0, 38.4), (-562.0, -99.5, 39.2), (-550.0, -91.0, 40.3),
         (-578.0, -67.0, 36.9), (-586.0, -62.0, 37.6), (-590.0, -76.0, 36.2), (-582.0, -73.0, 36.5), (-600.0, -62.0, 37.6), (-604.0, -72.0, 36.2), (-598.0, -79.0, 35.2), (-612.0, -46.0, 39.0), (-606.0, -58.0, 38.0),
         (-598.0, -46.0, 39.4), (-588.0, -50.0, 39.2), (-579.0, -56.0, 38.4),
         (-600.0, 21.0, 36.5), (-625.0, 18.0, 36.5), (-584.0, 21.0, 36.5), (-645.0, 13.0, 36.4), (-640.0, 24.0, 36.0), (-612.0, 30.0, 36.0), (-590.0, 34.0, 36.0), (-570.0, 30.0, 36.2)]
# the hill: its foot along 성산로 (the survey's wall there), the north lane's houses, the way east, the lane's own ground
HILL = Polygon([(-596.0, -109.5), (-588.0, -104.5), (-581.0, -95.5), (-566.0, -103.0), (-548.0, -93.0), (-541.0, -79.0), (-538.0, -62.0), (-526.0, -42.0), (-522.0, -24.0), (-540.0, 1.5), (-551.0, 15.5),
                (-556.0, 26.0), (-560.0, 36.0), (-600.0, 37.0), (-640.0, 33.0), (-652.0, 12.0), (-668.0, 1.0), (-663.0, -12.0), (-659.5, -24.0), (-662.0, -33.0), (-655.0, -45.0), (-641.0, -60.5),
                (-630.0, -71.5), (-622.0, -81.5), (-616.5, -90.0), (-608.0, -99.0)])
# the retaining walls of the survey, (kind, the foot's line, height over the higher ground beside it): along 성산로; over the lanes
RETAIN = [('block', 3.6, [(-665.0, -38.5), (-657.0, -47.5), (-643.5, -63.5), (-632.5, -75.0), (-625.0, -83.5)]),
          ('stone', 3.4, [(-565.6, -102.0), (-573.4, -96.7), (-580.9, -91.6), (-582.2, -88.6), (-580.0, -84.3), (-576.4, -79.9)])]
EASE = 6.0
# (no painted roofs on the ground there, seen from the air: campus.json houses97's holes)
HILL_OUT = [(round(x), round(y)) for x, y in HILL.exterior.coords[:-1]]


def _outl(grow=0.0):
    return unary_union([Polygon(h[3]).buffer(grow) for h in HOUSES])


def _old():
    return unary_union([Polygon(h[3]) for h in seomunway97.HOUSES])


def lanes(grow=0.0):
    return unary_union([LineString([p[:2] for p in L]).buffer(w + grow, cap_style='flat') for w, L in LANES])


# ----------------------------------------------------------------------------- the ground
def surf():
    """해발 over the hill by points: the lanes level across, the spots between them"""
    P = list(SPOTS)
    for w, L in LANES:
        ls = LineString([p[:2] for p in L])
        cum = [ls.project(Point(p[:2])) for p in L]
        for d in np.arange(0.0, ls.length + 0.1, 3.0):
            p, q = ls.interpolate(d), ls.interpolate(min(d + 0.5, ls.length))
            p0 = ls.interpolate(max(d - 0.5, 0.0))
            t = np.array([q.x - p0.x, q.y - p0.y]) / (math.hypot(q.x - p0.x, q.y - p0.y) or 1.0)
            z = float(np.interp(d, cum, [v[2] for v in L]))
            P += [(p.x - t[1] * o, p.y + t[0] * o, z) for o in (-w - 0.6, 0.0, w + 0.6)]
    P = np.array(P)
    return LinearNDInterpolator(P[:, :2], P[:, 2])


def grade(Hn, X, Y, keep):
    """Late, after seomunway97.grade: the near grid's nodes of the hill at surf(), eased over EASE m outside it but not over the
    lane's bed, 성산로 or the low way behind its sidewalk.  Returns a summary"""
    box = (X > -690) & (X < -505) & (Y > -125) & (Y < 50)
    x, y, H0 = X[box], Y[box], Hn[box].copy()
    pts = shapely.points(x, y)
    d = shapely.distance(HILL, pts)
    near = np.stack([x, y], 1).astype(float)
    for i in np.flatnonzero((d > 0) & (d < EASE)):                    # (outside: the height at the edge beside it)
        q = HILL.exterior.interpolate(HILL.exterior.project(Point(near[i])))
        near[i] = q.x, q.y
    F = surf()
    z = F(near)
    lane = shapely.distance(seomunway97.lane_ls(), pts) < seomunway97.HALF + 1.6
    low = shapely.contains_xy(seomunway97.yard()[0], x, y) & (d > 0)
    slab = shapely.contains_xy(Polygon(seomunway97.SLAB97).buffer(0.5), x, y)
    w = (1.0 - smoothstep(d / EASE)) * ~(keep[box] | lane | low | slab) * np.isfinite(z)
    foot = LineString(RETAIN[0][2])                                   # (past the wall along 성산로 its level stays)
    s, o = seomunway97.so(x, y)
    w = np.where((d > 0) & ((shapely.distance(foot, pts) < EASE) | ((s > 285.0) & (o < 26.0))), 0.0, w)
    Hn[box] = H0 * (1 - w) + np.where(w > 0, np.nan_to_num(z) + datum.tilt(x, y), 0.0) * w
    m = Hn[box] - H0
    return dict(nodes=int((np.abs(m) > 0.05).sum()), low=round(float(m.min()), 2), high=round(float(m.max()), 2))


# ----------------------------------------------------------------------------- the ground map
def paint():
    """the paving: the lanes wall to wall, the yards before the houses"""
    return unary_union([lanes(0.5), courts()] + [Polygon(g).buffer(0) for g in YARDS]).difference(unary_union([_outl(), _old()]))


def courts():
    """the narrow yards between the houses inside the lanes' loop: paved (no crowns or lawn there on the scans but south-east
    of K21)"""
    loop = Polygon([p[:2] for p in LANES[0][1][3:]]).buffer(-2.0)
    return unary_union([Polygon(h[3]).buffer(2.4) for h in HOUSES if h[0] in ('K18', 'K19', 'K20', 'K22', 'K23')]).intersection(loop)


def taken():
    return unary_union([lanes(0.5), _outl(0.8)] + [Polygon(g).buffer(0) for g in YARDS])


# ----------------------------------------------------------------------------- what stands on it
def houses(ground):
    return seomunway97.houses(ground, HOUSES, HOUSE_ID0)


def walls(ground):
    """the garden walls along the lanes, broken at the houses on them, the yards and the lanes' mouths, a gate to each
    lot; where the lot stands over the lane they are its retaining wall too"""
    rd = random.Random(19978)
    hs = unary_union([_outl(), _old()])
    gaps = unary_union([Polygon(g).buffer(0.3) for g in YARDS[:-1]] + [seomunway97.paint()[0].buffer(0.4), Point(-556.0, 13.0).buffer(6.5)])
    out, gates = [], []
    for k, (w, L) in enumerate(LANES):
        ls = LineString([p[:2] for p in L])
        other = unary_union([LineString([p[:2] for p in M]).buffer(v + 0.5) for j, (v, M) in enumerate(LANES) if j != k] + [ls.buffer(w + 0.15, cap_style='flat')])
        for sg in (1, -1):
            e = ls.parallel_offset(w + 0.4, 'left' if sg > 0 else 'right', join_style=2)
            e = max(getattr(e, 'geoms', [e]), key=lambda g: g.length)
            n = int(e.length)
            P = [e.interpolate(e.length * i / n).coords[0] for i in range(n + 1)]
            free = [not (hs.distance(Point(p)) < 0.45 or gaps.contains(Point(p)) or other.contains(Point(p))) for p in P]
            i = 0
            while i <= n:
                if not free[i]:
                    i += 1
                    continue
                j = i
                while j < n and free[j + 1] and j - i < 15:
                    j += 1
                if j - i >= 2:
                    m = P[(i + j) // 2]
                    c = ls.interpolate(ls.project(Point(m)))
                    u = np.array([m[0] - c.x, m[1] - c.y])
                    u /= np.linalg.norm(u)
                    # (the lot's own level 5 m in: the wall goes up to it and 0.9 m over)
                    rise = max(ground(*(np.array(m) + u * 5.0)) - ground(*m), 0.0)
                    high = rise > 1.2
                    kind = rd.choice(('stone', 'block')) if high else rd.choice(seomunway97.KINDS)
                    h = round(min(rise + 0.9, 4.2), 2) if high else round(rd.uniform(1.55, 2.1), 2)
                    a, b = i, j
                    if j - i >= 8 and not high:
                        g = rd.randint(i + 2, j - 5)
                        p, q = P[g], P[g + 3]
                        q0 = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
                        r = ls.interpolate(ls.project(Point(q0)))
                        gates.append(dict(a=[round(v, 2) for v in p], b=[round(v, 2) for v in q], z=round(max(ground(*p), ground(*q), ground(r.x, r.y)), 2),
                                          foot=round(min(ground(*p), ground(*q)) - 0.5, 2), out=[round(r.x - q0[0], 3), round(r.y - q0[1], 3)],
                                          roof=rd.random() < 0.55, leaf=rd.choice(['metal_dark', 'metal_green', 'wood_red', 'metal_dark'])))
                        out.append(dict(kind=kind, h=h, pts=seomunway97._run(P[a:g + 1], ground)))
                        a = g + 3
                    if b - a >= 1:
                        out.append(dict(kind=kind, h=h, pts=seomunway97._run(P[a:b + 1], ground)))
                i = max(j, i + 1)
    for kind, h, L in RETAIN:
        e = LineString(L)
        n = int(e.length / 1.5)
        out.append(dict(kind=kind, h=h, pts=seomunway97._run([e.interpolate(e.length * i / n).coords[0] for i in range(n + 1)], ground)))
    return out, gates


# dark crowns of the July 1997 scans in the gardens and on the bank: x, y, the crown's half width
CROWNS = [(-636, -24, 3.2), (-633, -18, 3.0), (-638, -16, 3.0), (-632, -28, 2.6), (-656, -2, 3.0), (-658, -12, 3.2), (-652, -6, 2.8), (-648, -35, 2.8), (-655, -36, 2.6), (-642, -33, 2.4), (-650, -30, 2.6),
          (-630, -58, 2.6), (-634, -61, 2.6), (-622, -66, 2.0), (-645, -58, 2.6), (-613, -99, 3.0), (-617, -93, 2.8), (-609, -103, 2.6), (-600, -60, 2.8), (-597, -58, 2.2),
          (-577, -69, 2.8), (-581, -66, 2.8), (-584, -69, 2.4), (-574, -66, 2.4), (-566, -36, 2.8), (-562, -38, 2.6), (-558, -42, 2.8), (-554, -42, 2.8), (-550, -45, 2.6), (-557, -28, 2.6), (-540, -19, 2.8), (-543, -14, 2.6), (-537, -28, 2.8),
          (-539, -36, 2.4), (-549, -12, 2.4), (-556, -6, 2.4), (-552, -3, 2.2), (-576, -89, 3.0), (-572, -92, 2.8), (-568, -96, 2.8), (-574, -84, 2.4), (-548, -60, 2.8), (-551, -57, 2.4),
          (-596, 3, 2.2), (-598, -2, 2.4), (-597, -8, 2.2), (-575, 3, 2.4), (-570, 9, 2.4), (-580, 7, 2.4), (-592, -18, 2.2), (-595, -24, 2.2), (-613, 15, 1.8), (-604, 17, 1.8), (-636, 9, 2.2), (-563, 24, 3.0), (-566, 36, 2.8), (-560, 30, 2.8)]


def trees(have):
    """at the trees' very end: a tree under each of those crowns, off the walls, the ways and the houses"""
    rd = random.Random(19979)
    off = unary_union([lanes(1.3), _outl(1.3), _old().buffer(1.3), seomunway97.paint()[0].buffer(0.8)] + [Polygon(g).buffer(0.3) for g in YARDS])
    out = []
    for x, y, r in CROWNS:
        sp, a = rd.choice(['pine', 'maple', 'zelkova_young', 'magnolia', 'maple', 'zelkova_young']), rd.uniform(0, 6.28)
        if off.contains(Point(x, y)):
            q = shapely.ops.nearest_points(off.boundary, Point(x, y))[0]
            if math.dist((q.x, q.y), (x, y)) > 2.5:
                continue
            x, y = q.x, q.y
        if min((math.hypot(x - t[1], y - t[2]) for t in have + out), default=9.0) < 2.2:
            continue
        out.append([sp, round(x, 2), round(y, 2), round(0.26 * r, 2), round(a, 2)])
    return out


# the cars standing there in July 1997 (26/16): the kind, x, y, heading, the colour (the second stood in the mouth of the
# passage by the concrete; here it stands along the house's front beside it, so that one can walk in)
CARS = [('sedan2', -592.6, -88.9, 2.68, 3), ('sedan', -591.1, -93.4, 2.5, 4), ('sedan', -585.5, -39.3, 1.5, 4), ('hatch', -603.6, -42.6, 1.84, 4),
        ('sedan', -600.9, 14.9, 3.4, 1), ('sedan2', -593.4, 16.6, 3.38, 4), ('sedan', -588.0, 17.5, 3.38, 1), ('van', -566.0, 19.5, 1.5, 1)]


def cars():
    return [list(c) for c in CARS]


def paths():
    return [dict(kind='residential', w=round(2 * w, 1), pts=[[round(p[0], 1), round(p[1], 1)] for p in L]) for w, L in LANES]
