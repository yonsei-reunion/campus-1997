"""서울외국인학교의 1997년 건물과 그 땅 (#376; reference/고증/2.8.2 「서울외국인학교의 건물」).  tools/build_campus.py 가 부른다.

    n, info = sfs97.lay(Hn, X, Y, keep, fill)     # 심기가 끝난 뒤(연희동 집의 바닥 다음): 서쪽 반의 언덕을 1997년 높이로
    buildings += sfs97.halls(ground)              # 건물 목록의 맨 끝에
    sfs97.lots()                                  # 아스팔트로 칠할 주차장 두 곳

Frame: campus metres, x east, y north.  Heights here are 해발; the build's working datum is 해발 + datum.tilt.

- GONE: OSM's outlines are the school as it is now.  The 1997-07-28 vertical aerial photos (26/14 · 26/15 from the west, 27/15 ·
  27/16 from the east) have other halls there: the bent long one on the west half was tiled houses and a six-storey block,
  the three along the road's east side a car park and a yard, the L south-west of them trees and the road's bend, the one
  outline of the two gyms two halls with a low block between them; and the long hall south of the field with its fan-shaped
  one, which stood until after 1997, is not in OSM.  They go after the planting with every list as it was
  (build_campus.py GONE_KEEP), and all the halls of 1997 come at the list's end.
- HALLS: each roof's corners read on the roof's own plane in 26/14 and 27/15 and intersected (63 corners: the two rays
  pass within 0.35 m of each other, one 0.63 m), its height by matching over its middle too (up to seven pairs of
  frames, those of the leaf-off flights of November and December 1996 among them; within 0.5 m of each other).  What the photos do not
  show is a guess: the walls' colours and windows, the number of storeys (from the height, 2.6 - 4.5 m each).
- HILL: the ground of the west half.  The 2006 survey and the game have it flat at 62 - 65 m, dug for the hall that
  stands there now; in 1997 its yards stood at 73 m over the road.  Heights of open ground and of the ground under the
  bare trees, on the grid's own nodes (5 m), from the winter frames of 1996 (four pairs) and the two of 1997: three
  readings within 0.8 m of each other or more.
"""
import math

import numpy as np
import shapely
from shapely.geometry import Polygon

import datum

# OSM's outlines the 1997 photos have other halls (or none) for
GONE = {880321353, 429077753, 355768718, 355768717, 355768719, 880321352, 355767279, 355767280, 355767275, 355767276,
        355767286, 355767287, 355768721, 355767290, 355767291, 429077757}

# the hill's ground (해발, m): y: {x: z} on the near grid's nodes
HILL = {
    735: {-150: 63.5, -145: 63.5, -135: 63.3, -130: 63.2, -120: 64.0, -115: 64.0, -75: 70.5},
    730: {-150: 64.5, -145: 64.0, -130: 63.5, -120: 63.0},
    725: {-180: 72.2, -90: 70.8, -85: 71.0},
    720: {-190: 73.8, -185: 73.0, -180: 72.4, -175: 72.2, -135: 69.8, -95: 70.5, -90: 70.6},
    715: {-195: 74.0, -190: 73.2, -185: 73.0, -180: 73.0, -175: 73.0, -170: 73.0, -165: 72.8, -155: 72.6, -150: 72.4, -145: 71.5,
          -140: 70.0, -135: 69.2, -130: 69.0, -120: 69.3, -115: 69.6, -110: 69.5, -105: 70.0, -100: 70.2},
    710: {-195: 74.0, -190: 73.0, -185: 73.0, -180: 73.0, -175: 73.0, -170: 73.0, -165: 73.0, -155: 73.0, -145: 73.0, -125: 69.5,
          -120: 69.2},
    705: {-185: 73.2, -180: 73.2, -175: 73.3, -170: 73.3, -165: 73.3, -130: 72.0, -120: 68.8},
    700: {-165: 73.2, -160: 73.2, -130: 73.0, -120: 68.2},
    695: {-165: 73.2, -130: 73.0, -120: 67.8},
    690: {-165: 73.3, -160: 73.1, -155: 73.1, -150: 73.1, -145: 73.1, -140: 73.1, -135: 73.1, -130: 73.0, -120: 67.4},
    685: {-190: 72.9, -160: 73.1, -155: 73.1, -150: 73.0, -145: 73.0, -140: 73.0, -135: 73.0, -130: 73.0, -120: 67.0},
    680: {-200: 73.6, -195: 73.6, -190: 72.9, -165: 73.4, -160: 73.4, -155: 73.0, -150: 73.0, -145: 73.0, -140: 73.0, -135: 73.0,
          -130: 73.0, -120: 66.7},
    675: {-195: 73.2, -190: 72.7, -180: 72.3, -175: 72.4, -170: 72.6, -165: 72.9, -160: 73.0, -155: 72.9, -135: 72.0, -120: 66.4},
    670: {-220: 63.0, -190: 70.3, -185: 70.5, -180: 70.3, -175: 70.3, -170: 70.4, -165: 70.5, -160: 70.8, -155: 71.0, -120: 66.1,
          -115: 65.9},
    665: {-220: 63.0, -215: 64.0, -200: 69.0, -195: 69.0, -155: 69.0, -130: 68.0, -115: 65.7},
    660: {-215: 64.0, -210: 65.0, -190: 68.0, -155: 68.0, -130: 67.5, -115: 65.2},
    655: {-190: 67.0, -185: 67.0, -155: 67.0, -150: 67.0, -130: 66.6, -125: 66.0},
    650: {-225: 62.0, -200: 61.8, -190: 66.0, -185: 66.6, -155: 66.0, -150: 66.4, -140: 65.7, -135: 65.2, -130: 65.0, -125: 64.3,
          -120: 64.2},
    645: {-215: 62.0, -200: 62.0, -185: 65.5, -180: 65.0, -175: 64.2, -170: 63.3, -165: 63.3, -160: 63.2, -145: 62.6, -140: 63.0,
          -135: 63.0, -130: 63.2, -120: 65.0},
    640: {-170: 62.8, -165: 62.7, -160: 62.0},
}
# round it, out to the ground that stays (the game's within a metre or two of the scans there): smoothed between the two
# (its north-west side stops short of x -212: no height is read under the wood there, and the game's slope is about the
# one between the plateau's edge and the lane below)
EASE = Polygon([(-232, 634), (-108, 636), (-96, 652), (-62, 712), (-58, 744), (-110, 752), (-196, 752), (-212, 738), (-212, 696), (-228, 684)])


def lay(Hn, X, Y, keep, fill):
    """HILL's nodes set, the others in EASE (not keep) smoothed between them and the ground outside (fill: harmonic)"""
    H0 = Hn.copy()
    at = np.zeros(X.shape, bool)
    for y, row in HILL.items():
        for x, z in row.items():
            j, i = np.argwhere((np.abs(X - x) < 0.01) & (np.abs(Y - y) < 0.01))[0]
            Hn[j, i] = z + datum.tilt(x, y)
            at[j, i] = True
    free = shapely.contains_xy(EASE, X, Y) & ~at & ~keep
    fill(free)
    d = (Hn - H0)[at | free]
    return at | free, dict(measured=int(at.sum()), eased=int(free.sum()), low=round(float(d.min()), 1), high=round(float(d.max()), 1))


def _frame(o, deg):
    """(u, v) in a hall's own frame -> (x, y): o its corner, u along it, deg from east"""
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return lambda u, v: (o[0] + u * c - v * s, o[1] + u * s + v * c)


def _rect(o, deg, u0, u1, v0, v1):
    f = _frame(o, deg)
    return [f(u0, v0), f(u1, v0), f(u1, v1), f(u0, v1)]


def _hips(rects, o, deg, pitch):
    """The hipped roof over a plan put together from rectangles (u0, u1, v0, v1): each one's own hipped roof, the higher
    of them wherever two overlap, which makes the valleys.  Returns (the eaves' outline, [[(x, y, height over the eaves)
    ...], ...])"""
    f = _frame(o, deg)
    big = 1e3
    faces = []                                        # (its plan, height = a u + b v + c)
    for u0, u1, v0, v1 in rects:
        w, h = u1 - u0, v1 - v0
        m = min(w, h) / 2
        ends = [((u0 + m, v0 + m), (u1 - m, v0 + m)), ((u0 + m, v0 + m), (u0 + m, v1 - m))][0 if w >= h else 1]
        (ra, sa), (rb, sb) = ends
        if w >= h:
            q = [([(u0, v0), (u1, v0), (rb, sb), (ra, sa)], (0, pitch, -pitch * v0)),
                 ([(u1, v1), (u0, v1), (ra, sa), (rb, sb)], (0, -pitch, pitch * v1)),
                 ([(u0, v1), (u0, v0), (ra, sa)], (pitch, 0, -pitch * u0)), ([(u1, v0), (u1, v1), (rb, sb)], (-pitch, 0, pitch * u1))]
        else:
            q = [([(u0, v1), (u0, v0), (ra, sa), (rb, sb)], (pitch, 0, -pitch * u0)),
                 ([(u1, v0), (u1, v1), (rb, sb), (ra, sa)], (-pitch, 0, pitch * u1)),
                 ([(u0, v0), (u1, v0), (ra, sa)], (0, pitch, -pitch * v0)), ([(u1, v1), (u0, v1), (rb, sb)], (0, -pitch, pitch * v1))]
        faces.append([(Polygon(p), k) for p, k in q])
    out = []
    for i, own in enumerate(faces):
        for p, (a, b, c) in own:
            for j, other in enumerate(faces):
                if j == i:
                    continue
                for q, (a2, b2, c2) in other:
                    da, db, dc = a2 - a, b2 - b, c2 - c
                    n = math.hypot(da, db)
                    if n < 1e-9:                          # (parallel planes: the higher, or of two in one plane the first)
                        if dc > 1e-6 or (abs(dc) <= 1e-6 and j < i):
                            p = p.difference(q)
                        continue
                    # the half plane where the other stands higher: da u + db v + dc > 0
                    x0, y0 = -da * dc / n ** 2, -db * dc / n ** 2
                    tx, ty, nx, ny = -db / n, da / n, da / n, db / n
                    half = Polygon([(x0 - tx * big, y0 - ty * big), (x0 + tx * big, y0 + ty * big),
                                    (x0 + tx * big + nx * big, y0 + ty * big + ny * big), (x0 - tx * big + nx * big, y0 - ty * big + ny * big)])
                    p = p.difference(q.intersection(half))
            for g in getattr(p, 'geoms', [p]):
                if g.geom_type != 'Polygon' or g.area < 0.02:
                    continue
                g = shapely.geometry.polygon.orient(g.simplify(0.01), 1.0)
                out.append([(*f(u, v), a * u + b * v + c) for u, v in list(g.exterior.coords)[:-1]])
    plan = shapely.unary_union([shapely.box(u0, v0, u1, v1) for u0, u1, v0, v1 in rects])
    return [f(u, v) for u, v in list(shapely.geometry.polygon.orient(plan, 1.0).exterior.coords)[:-1]], out


def _gable(o, deg, L, W, pitch, lift=0.0, inset=0.0):
    """A low gabled roof over L x W, its ridge along u (deg): its two slopes"""
    f = _frame(o, deg)
    a, b, c, d, m = inset, L - inset, inset, W - inset, W / 2
    r = lift + pitch * (m - c)
    return [[(*f(a, c), lift), (*f(b, c), lift), (*f(b, m), r), (*f(a, m), r)], [(*f(b, d), lift), (*f(a, d), lift), (*f(a, m), r), (*f(b, m), r)]]


# the tiled houses (hipped, their plans an L): the eaves' corner at the south-west, the plan's rectangles, the eaves and the ridge
HOUSES = [
    dict(id=991301, o=(-186.87, 678.5), deg=5.0, eaves=75.9, levels=1, pitch=0.34,
         rects=[(0.0, 19.4, 0.0, 11.4), (0.0, 6.9, 4.0, 12.9), (8.9, 19.4, -3.5, 11.4)]),
    dict(id=991302, o=(-180.85, 652.7), deg=4.4, eaves=69.8, levels=1, pitch=0.31,
         rects=[(0.0, 19.4, 0.0, 10.6), (9.0, 19.4, -3.7, 10.6)]),
    dict(id=991303, o=(-152.0, 656.85), deg=6.6, eaves=71.7, levels=1, pitch=0.47,
         rects=[(0.0, 18.2, 1.8, 11.4), (0.0, 9.6, 0.0, 11.4)]),
]
# the halls with flat roofs: (id, outline, the roof's height, storeys, the parapet, the roof's material)
FAN = [(-66.5, 539.7), (-61.9, 535.9), (-60.7, 536.0), (-58.4, 528.2), (-57.0, 521.4), (-55.8, 518.6), (-52.4, 520.9), (-49.4, 523.5),
       (-46.0, 527.4), (-43.0, 530.7), (-40.8, 535.8), (-39.4, 540.5), (-39.1, 543.0), (-40.0, 550.2), (-56.9, 548.9), (-60.7, 548.9),
       (-64.0, 546.8)]
E_BLOCK = _rect((-162.95, 694.3), 3.0, 0.0, 26.9, 0.0, 11.1)                # (the six-storey block with balconies)
GYM_W, GYM_W_DEG = (-111.4, 656.9), 12.3                                      # (31.9 x 44.0 m)
GYM_E, GYM_E_DEG = (-74.15, 678.25), 12.2                                     # (34.4 x 40.6 m)
FLATS = [
    (991310, E_BLOCK, 91.2, 6, 0.9, 'roof_flat'),
    (991311, _rect(GYM_W, GYM_W_DEG, 0.0, 31.9, 0.0, 44.0), 81.8, 4, 0.3, 'roof_flat'),
    (991312, _rect(GYM_W, GYM_W_DEG, 1.0, 29.5, 43.7, 48.8), 76.5, 2, 0.6, 'roof_flat'),       # (the low wing along its north side)
    (991313, _rect(GYM_E, GYM_E_DEG, 0.0, 34.4, 0.0, 40.6), 81.4, 4, 0.2, 'roof_flat'),
    (991314, _rect(GYM_E, GYM_E_DEG, 0.0, 34.0, -11.6, 0.3), 76.4, 3, 0.6, 'roof_flat'),       # (the low block south of it ...
    (991315, _rect(GYM_E, GYM_E_DEG, -8.0, 0.3, -11.6, 36.5), 76.4, 3, 0.6, 'roof_flat'),      # ... and between the two halls)
    (991316, [(-59.9, 654.8), (-55.6, 619.3), (-49.0, 620.0), (-48.7, 618.0), (-28.4, 620.7), (-28.6, 622.7), (-23.5, 623.9),
              (-27.1, 659.3)], 75.9, 3, 1.8, 'roof_flat'),
    (991317, [(-14.8, 655.5), (-13.8, 644.6), (25.6, 649.2), (24.9, 660.3)], 87.1, 5, 0.5, 'roof_flat'),
    (991318, [(-37.6, 598.9), (-34.65, 576.6), (-10.05, 579.4), (-12.9, 601.75)], 76.8, 3, 0.5, 'white'),
    (991319, [(-13.2, 601.0), (-10.3, 576.2), (10.95, 579.1), (8.65, 603.6)], 75.2, 2, 0.4, 'roof_flat'),      # (a paved terrace)
    (991320, _rect((-26.9, 566.0), 6.3, 0.0, 5.2, -0.3, 12.2), 76.8, 3, 0.4, 'white'),                         # (the link to the hall south)
    (991321, [(-33.8, 566.0), (-31.6, 550.0), (9.5, 554.0), (7.6, 570.3)], 77.1, 3, 0.4, 'white'),
    (991322, [(-31.65, 550.3), (-27.7, 520.2), (-5.2, 522.7), (-8.0, 552.5)], 77.0, 3, 0.4, 'roof_flat'),
    (991323, [(42.0, 663.7), (43.1, 655.1), (67.5, 657.8), (66.5, 667.0)], 80.6, 2, 0.6, 'roof_flat'),
    (991324, [(45.1, 618.8), (46.6, 608.8), (70.9, 611.7), (69.6, 621.8)], 84.7, 4, 0.7, 'roof_flat'),
    (991326, [(-144.5, 533.0), (-142.4, 511.75), (-120.1, 514.2), (-122.1, 535.1)], 80.8, 4, 0.5, 'white'),   # (the long hall south of the field
    (991327, [(-122.4, 535.0), (-120.4, 514.2), (-69.3, 519.6), (-71.6, 540.6)], 80.1, 4, 0.6, 'roof_flat'),   #  ... its east part
    (991328, [(-70.0, 531.0), (-69.0, 519.8), (-58.4, 520.4), (-59.0, 529.2), (-62.8, 531.3)], 77.1, 3, 0.5, 'roof_flat'),   # ... the low one
    (991329, FAN, 73.5, 2, 0.3, 'white'),                                                                        # ... and the fan-shaped one)
    (991330, [(-40.3, 550.6), (-39.4, 541.6), (-30.3, 542.4), (-31.3, 551.6)], 73.4, 2, 0.4, 'roof_flat'),     # (from it to the hall east)
    (991331, [(-70.4, 496.2), (-68.9, 483.0), (-31.4, 487.5), (-32.6, 500.6)], 79.0, 3, 0.9, 'roof_flat'),
    (991332, [(-139.6, 485.2), (-137.7, 465.9), (-110.6, 469.4), (-111.5, 477.3), (-107.4, 477.8), (-108.6, 488.8)], 85.0, 4, 0.6, 'roof_flat'),
    (991333, [(-143.7, 484.0), (-142.0, 470.2), (-137.9, 470.6), (-139.3, 484.5)], 80.2, 3, 0.4, 'roof_flat'),
    (991334, [(-111.6, 477.0), (-111.0, 471.3), (-94.2, 473.4), (-95.0, 481.6), (-103.2, 480.4), (-107.7, 478.5)], 82.0, 2, 0.4, 'roof_flat'),
    (991335, [(-104.6, 490.3), (-103.0, 478.6), (-92.4, 481.7), (-94.1, 494.6)], 85.9, 4, 0.2, 'white'),
]
# (their own penthouses: [x, y, length, width, turned (deg), height over the roof])
PENTS = {991310: [(-158.7, 702.6, 5.6, 6.0, 3.0, 3.0)], 991317: [(2.6, 654.6, 7.4, 8.0, 6.5, 2.6)], 991322: [(-19.3, 546.3, 8.4, 8.4, 6.0, 3.7)],
         991323: [(55.0, 664.6, 2.6, 2.6, 6.5, 2.0)], 991324: [(56.9, 616.6, 3.4, 4.6, 6.5, 2.4)], 991331: [(-54.9, 492.6, 7.2, 3.4, 6.5, 2.6)]}
# walls with no windows, by the outline's edge: the end walls of the five-storey hall (white and bare in 26/15 and 27/15);
# the gyms' long sides (a guess: 26/15 of December 1996 shows five tall fins on the west one's south wall only)
BLANK = {991317: (0, 2), 991311: (1, 3), 991313: (1, 3)}
# the game's ground is 2.6 - 4.5 m lower than the photos' round these two: their roofs over it as high as they stood over the
# ground (reference/고증/2.8.2 「남은 한계」): (id, outline, the roof over the ground, storeys, the parapet, the roof's material)
OVER = [(991325, [(94.6, 664.2), (96.1, 654.0), (114.7, 656.4), (113.4, 666.2)], 5.8, 2, 0.5, 'white')]
ROW = dict(id=991336, o=(83.3, 614.2), deg=6.4, L=36.1, W=11.0, eaves=5.7, pitch=0.31, levels=2)     # (a gabled row of three houses)
HUT = dict(id=991304, o=(-206.1, 644.3), deg=159.6, L=13.9, W=8.8, eaves=65.6, pitch=0.54, levels=2)     # (a gabled house in the wood)
TILED = dict(id=991305, o=(-54.0, 502.0), deg=96.3, L=10.8, W=9.2, eaves=75.6, pitch=0.48, levels=2)    # (a gabled tiled roof by the long hall)


def _ring(p, turn=1.0):
    q = shapely.geometry.polygon.orient(Polygon(p), turn)
    assert q.is_valid, p
    return [[round(x, 2), round(y, 2)] for x, y in list(q.exterior.coords)[:-1]]


def _hall(i, p, levels, base, top, zt, **k):
    return dict(id=i, name='', style='white', levels=levels, fh=round((zt - base) / levels, 3), height=round(zt - base, 2),
                base=round(base, 2), top_ground=round(top, 2), footprint=_ring(p),
                **(dict(win=dict(sill=0.9, head=0.4)) if (zt - base) / levels < 3.15 else {}), **k)


def halls(ground):
    """The buildings, on ground(x, y) (the working datum): a floor at the outline's lowest ground, the roofs where the photos
    have them.  `slopes`: [material, [[x, y, height over the wall's top], ...]] (blender/generic.py)"""
    out = []

    def low_high(p):
        h = [ground(x, y) for x, y in p]
        return min(h), max(h)

    def rnd(faces, mat):
        return [[mat, [[round(x, 2), round(y, 2), round(z, 3)] for x, y, z in q]] for q in faces]
    for h in HOUSES:
        eave, faces = _hips(h['rects'], h['o'], h['deg'], h['pitch'])
        p = list(Polygon(eave).buffer(-0.5, join_style=2).exterior.coords)[:-1]
        a, b = low_high(p)
        zt = datum.up(*h['o'], h['eaves'])
        out.append(_hall(h['id'], p, h['levels'], min(a, zt - 2.6), b, zt, pitched=True, eave=_ring(eave), slopes=rnd(faces, 'roof_slate')))
        out[-1]['win'] = dict(sill=round(out[-1]['fh'] - 2.0, 2), head=0.6)          # (1.4 m high, under the eaves)
    for i, p, z, n, par, mat in FLATS:
        a, b = low_high(p)
        c = Polygon(p).centroid
        out.append(_hall(i, p, n, a, b, datum.up(c.x, c.y, z), parapet=par))
        if mat == 'white':
            out[-1]['roof_mat'] = 'plaster_white'
    for i, p, over, n, par, mat in OVER:
        a, b = low_high(p)
        out.append(_hall(i, p, n, a, b, float(np.mean([ground(x, y) for x, y in p])) + over, parapet=par, roof_mat='plaster_white'))
    by = {q['id']: q for q in out}
    for i, o, deg, L, W, lift, inset, pitch in ((991311, GYM_W, GYM_W_DEG, 31.9, 44.0, 0.4, 3.0, 0.03), (991313, GYM_E, GYM_E_DEG, 34.4, 40.6, 0.15, 0.6, 0.03)):
        f = _frame(o, deg)                       # (their white sheet roofs, ridged north - south)
        by[i]['slopes'] = rnd(_gable(f(L, 0.0), deg + 90.0, W, L, pitch, lift, inset), 'plaster_white')
        r = Polygon(_rect(o, deg, inset, L - inset, inset, W - inset))
        by[i]['slopes'] += rnd([[(*q[0], 0.0), (*q[1], 0.0), (*q[1], lift), (*q[0], lift)] for q in zip(
            list(r.exterior.coords)[:-1], list(r.exterior.coords)[1:])], 'plaster_white')
    for i, q in PENTS.items():
        by[i]['pents'] = [[x, y, L, W, round(math.radians(d), 4), h] for x, y, L, W, d, h in q]
    for i, q in BLANK.items():
        r = by[i]['footprint']
        by[i]['blank'] = [[round((r[k][0] + r[(k + 1) % 4][0]) / 2, 2), round((r[k][1] + r[(k + 1) % 4][1]) / 2, 2)] for k in q]
    for i, q in by.items():                      # (no penthouse and no boxes on the roofs the photos have bare)
        if i not in PENTS and not q.get('pitched'):
            q['bare'] = True
    for g, mat in ((HUT, 'roof_slate'), (TILED, 'roof_giwa'), (ROW, 'roof_slate')):
        p = _rect(g['o'], g['deg'], 0.0, g['L'], 0.0, g['W'])
        p = list(Polygon(p).buffer(-0.35, join_style=2).exterior.coords)[:-1]
        a, b = low_high(p)
        zt = float(np.mean([ground(x, y) for x, y in p])) + g['eaves'] if g is ROW else datum.up(*g['o'], g['eaves'])
        f, L, W, k = _frame(g['o'], g['deg']), g['L'], g['W'], 0.35
        ends = [[(*f(u, k), 0.0), (*f(u, W - k), 0.0), (*f(u, W / 2), g['pitch'] * (W / 2) - 0.05)][::d] for u, d in ((L - k, 1), (k, -1))]
        out.append(_hall(g['id'], p, g['levels'], a, b, zt, pitched=True, eave=_ring(_rect(g['o'], g['deg'], 0.0, L, 0.0, W)),
                         slopes=rnd(_gable(g['o'], g['deg'], L, W, g['pitch']), mat) + rnd(ends, 'plaster_white')))
        if g is HUT:
            out[-1]['win'] = dict(sill=round(out[-1]['fh'] - 2.0, 2), head=0.6)
    return out


# the asphalt: the buses' car park west of the field (the three outlines OSM has there), the lot north-east of the halls
LOTS = [[(-186.0, 628.0), (-177.5, 633.0), (-163.7, 631.0), (-153.9, 562.0), (-158.5, 562.0), (-166.0, 573.0), (-179.0, 592.0), (-188.0, 609.0)],
        [(-41.0, 689.5), (-38.3, 688.5), (-16.7, 691.0), (-12.6, 682.0), (4.9, 672.0), (18.6, 670.0), (34.0, 664.8), (34.8, 634.0), (29.4, 634.0),
         (28.0, 658.0), (18.6, 663.4), (0.0, 662.0), (-14.5, 660.0), (-22.5, 660.7), (-28.0, 661.5), (-36.0, 667.5), (-39.5, 678.0)]]


def lots():
    return [Polygon(p) for p in LOTS]


def outlines():
    """every hall's outline (for the wood's floor and what has to stand clear of them)"""
    z = halls(lambda x, y: 60.0)
    return [Polygon(h.get('eave', h['footprint'])) for h in z]

