"""서쪽 · 남쪽 땅을 1997년 7월 항공사진 원본 스캔의 높이로 (#189 의 서쪽 · 남쪽 구역).  tools/build_campus.py 가 부른다.

    west_ground.field_sw(Hn, X, Y, FIXED, ...)       # 성산로 서쪽 끝 너머 길 · 대운동장 남서쪽 둑 · 야구장 (gate_town.plan 바로 뒤)
    west_ground.field_edge(Hn, X, Y, FIXED, fill, near)     # 대운동장 남쪽 · 남동쪽 가의 단 (seongsan97.bank97_grade 바로 뒤)
    west_ground.field_edge_trees(trees, pitch)       # 그 둑의 나무 줄 (나무 목록의 맨 끝에서)
    west_ground.lot_bays() · slab() · slab_guards() · lot_clear(trees, shrubs, decals)     # 제2공학관 남쪽 주차 자리, 제3공학관 서쪽 판
    west_ground.valley(Hn, X, Y, FIXED, halls)       # 과학관 북서쪽 골짜기의 공사 마당 (저장 바로 앞)
    west_ground.eagle_yard(Hn, X, Y, FIXED, halls, fill)    # 독수리상 서쪽 맨땅 마당 (저장 바로 앞)
    west_ground.move_off(trees, shrubs, props)       # 마당의 나무는 가장자리로(목록 제자리), 관목 · 소품은 뺌

Frame: campus metres, x east, y north.  All of it runs after the random planting (the trees, the decals and the cars
have read the ground as it was), and nothing here draws from build_campus.py's `rng`: the lists keep their order.

Heights are the photos' surface (tools/aerial97.py surface_z, 3 m windows, frame pairs one by one, correlation 0.7 and
over), carried to the game by the difference from ground that stays (reference/고증/4.8.2, 4.12, 3.22, 4.5.2).  All
heights written here are above sea level (해발: tools/datum.py).  The survey's spot heights (1:5000 수치지형도, 2006 ·
2024: #134) agree with the photos to 0.3 - 0.4 m
where they fall on open ground (the 야구장 1.95 m under the 대운동장, the photos 2.21 m).
"""
# (every absolute height written in this file's code is above sea level, 해발: datum.up · up3 · up_at · up_plane take it
# up to the working datum the ground is laid on, 해발 + tilt, where it is read: tools/datum.py.  The heights quoted
# in the comments are 해발 too)
import numpy as np
import datum
import eng97
import medwest97
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import nearest_points, unary_union


def _smooth(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------------------------------------------------------------
# 성산로 서쪽 끝 너머 (the road runs on north-west past gate_town's west end at (-461.7, -297.6), round the 대운동장's
# south-west side and past 학군단 towards 연희 IC): the photos (26/16 · 26/15 · 1998 26/17, 8 m apart along it, 0 - 12 m
# north-east of this line) have it flat at 30.4 - 31.2 m where the game had the surface model's 36 - 40 m (the trees of
# its two banks); the survey's spot on it (-510.9, -243.3) 31.42 m.
# NW_LINE runs from 20 m inside gate_town's road (which ssr_west puts on the same photos and datum) round
# past the grid's west edge; the road's bed every 16 m: (s, the photos' height, three stations' mean), on them +
# gate_town.SSR_W_DATUM.  Past s 200 (x -575, out of the ground map) the scans go on seeing the road falling north-west
# to its end at x -640 (2026-11-17: 1998-10 26/16 · 26/17 every 8 m, the 1997-07 and 1996-12 pairs where they hit it,
# within 0.3 m of each other; four offsets across the road, 3 m windows): 30.2 m at s 208, 27.5 m at s 296.  It used
# to hold the height of s 200 on to its end, 2.6 m over them at s 288, against the surface model's ground beside it;
# that ground is the survey's now (tools/yeonhui97.py: 0.9 - 1.3 m under the scans' road there), which the bed's end
# eases into
NW_LINE = [(-440.6, -321.6), (-461.7, -297.6), (-516.0, -235.0), (-575.0, -170.0), (-640.0, -100.0)]
NW_Z97 = datum.up_at([(0.0, 29.8), (32.0, 30.35), (48.0, 30.52), (64.0, 30.75), (80.0, 30.82), (96.0, 31.15), (112.0, 31.07),
          (128.0, 31.1), (144.0, 31.12), (160.0, 30.75), (176.0, 30.28), (192.0, 30.2), (200.0, 30.17), (208.0, 30.16),
          (224.0, 29.53), (240.0, 28.96), (256.0, 28.65), (272.0, 28.3), (288.0, 27.61), (296.0, 27.5)],
                     [(-440.6, -321.6), (-461.7, -297.6), (-472.2, -285.5), (-482.7, -273.4), (-493.2, -261.3), (-503.7, -249.2),
                      (-514.1, -237.1), (-524.9, -225.2), (-535.6, -213.4), (-546.4, -201.6), (-557.1, -189.7), (-567.9, -177.9),
                      (-573.2, -171.9), (-578.7, -166.0), (-589.6, -154.3), (-600.4, -142.6), (-611.3, -130.9), (-622.2, -119.2),
                      (-633.1, -107.4), (-638.5, -101.6)])
NW_HALF, NW_EASE = 17.0, 14.0          # the road's bed either side of the line, then eased into the ground beside it
NW_END = (290.0, 340.0)                # (s: eased out back into the ground beside it, round its end)
# 야구장 (OSM 421415364): the photos' 128 points on it lie on one level 31.04 m (rms 0.09), the 대운동장's 188 on 33.23 m
# (rms 0.10), the same frame pair: the 야구장 2.21 m under the 대운동장, 31.22 m here (the survey's 2006 spot 31.22 m, 1.95
# m under its 33.17 m).  The game had both pitches at the mean of the surface model under them (32.9 m).
# (The 대운동장's group on the survey's five spots: gate_town.WEST_DZ, 31.5 -> 31.22 m)
BASEBALL = dict(way=421415364, z=datum.up(-341.7, -310.19, 31.22), z97=31.22, ring=16.0)       # (the 대운동장's 33.40 m less 2.21)


def field_sw(Hn, X, Y, FIXED, road, half_w, dz, field_patch, field_keep, pad, baseball_poly, keep, fill):
    """The road's bed north-west of gate_town's road (NW_LINE, on the photos), the 야구장 down to BASEBALL['z'], and the
    ground between the 대운동장, 학군단, the road and the 야구장 smoothed again (fill) between what stays: the oval and
    학군단's pad (FIXED; the ground within 6 m of the pad as it was), the two roads' beds, the 야구장, and `keep` (the
    campus roads' asphalt, the halls' feet, the 공학원 site).  road: gate_town's (Line), half_w its carriageway's half
    width, dz the photos -> game offset (gate_town.SSR_W_DATUM).  Returns a summary."""
    H0 = Hn.copy()
    L = LineString(NW_LINE)
    P = shapely.points(np.stack([X.ravel(), Y.ravel()], 1))
    box = (X > -700) & (X < -400) & (Y > -350) & (Y < -40)
    d = np.full(X.shape, 1e9)
    s = np.zeros(X.shape)
    d[box] = shapely.distance(L, P.reshape(X.shape)[box])
    s[box] = shapely.line_locate_point(L, P.reshape(X.shape)[box])
    zs, zz = zip(*NW_Z97)
    tgt = np.interp(s, zs, zz) + dz
    w = _smooth(1.0 - (d - NW_HALF) / NW_EASE) * _smooth((NW_END[1] - s) / (NW_END[1] - NW_END[0])) * _smooth(s / 4.0 + 0.5)
    near_pad = shapely.contains_xy(pad.buffer(6.0), X, Y)
    w[~box | FIXED | near_pad] = 0.0
    Hn[:] = Hn * (1 - w) + tgt * w
    bed = w > 0.999
    # the 야구장
    pitch = shapely.contains_xy(baseball_poly.buffer(1.5), X, Y) & ~FIXED
    Hn[pitch] = BASEBALL['z']
    # gate_town's road's bed (its carriageway and 1 m more): kept as it was laid
    near = (X > -520) & (X < -240) & (Y > -480) & (Y < -200)
    dr = np.full(X.shape, 1e9)
    dr[near] = shapely.distance(road.ls, P.reshape(X.shape)[near])
    road_bed = dr < half_w + 1.0
    free = ((shapely.contains_xy(field_patch, X, Y) & (Y < -150.0)) |
            shapely.contains_xy(baseball_poly.buffer(BASEBALL['ring']), X, Y))
    free &= ~FIXED & ~field_keep & ~pitch & ~bed & ~road_bed & ~keep & ~near_pad
    if free.any():
        fill(free)
    moved = np.abs(Hn - H0)
    return dict(bed=int(bed.sum()), pitch=int(pitch.sum()), free=int(free.sum()), nodes=int((moved > 0.05).sum()),
                most=float(moved.max()))


# ---------------------------------------------------------------------------------------------------------------------
# 대운동장 남쪽 · 남동쪽 가의 단 (reference/고증/4.12.1; x -440 .. -295, y -295 .. -185): field_sw's fill laid one slope 30 - 40 m long
# from the 대운동장's edge to OSM's outline of the 야구장 (today's, 15 - 20 m short of the 1997 one).  In the scans
# (December 1996, 26/16 · 26/17 · 26/15, three pairs; July 1997, 26/16 x 26/15) the ground drops 2 m within 6 - 8 m of
# the edge and is level from its foot on: the 야구장 east of x -396, a yard at 31.5 m (a slab on it) west of x -410, the bare
# track down between them.
# East of x -397 the bank runs along the oval's straight side: EDGE97_LINE, EDGE97_BANK (m out from it: the top's edge, the foot;
# 8 m, no less than a 5 m cell's diagonal), EDGE97_TOP (해발; EDGE97_LIP higher past m 35 - 50 along it), down to the 야구장's level.
# East of x -332 CORNER97, the scans' ground node by node: the bank turns along the 야구장's north-east corner (its top at y -205,
# its foot at y -215), OSM's junction of today is not there, and the drive comes down past 제3공학관 from 34.5 to 31.6 m.
# West of it EDGE97_PTS: the scans' ground at the grid's nodes (x, y, 해발), a plane through the readings within 3.6 m, the two
# years' mean, stacks and crowns left out; EDGE97_DZ: the game's 대운동장 and 야구장 over the same readings (+0.10 .. +0.20 m)
EDGE97_LINE = LineString([(-400.9, -258.7), (-329.4, -205.9)])
EDGE97_BANK, EDGE97_TOP, EDGE97_LIP = (6.5, 14.5), 33.25, 0.25
EDGE97_PTS = [
    (-400, -255, 33.04),
    (-400, -260, 33.17),
    (-400, -265, 33.21),
    (-440, -270, 33.04), (-435, -270, 33.05), (-430, -270, 32.90), (-425, -270, 33.09), (-420, -270, 33.16), (-415, -270, 33.28),
    (-410, -270, 33.07), (-405, -270, 32.72), (-400, -270, 32.51),
    (-435, -275, 31.96), (-430, -275, 32.17), (-425, -275, 32.67), (-415, -275, 32.42), (-405, -275, 32.09), (-400, -275, 31.75),
    (-440, -280, 30.84), (-435, -280, 31.29), (-430, -280, 31.68), (-420, -280, 31.56), (-415, -280, 31.57), (-410, -280, 31.46),
    (-405, -280, 31.64), (-400, -280, 31.61),
    (-430, -285, 31.31), (-425, -285, 31.39), (-420, -285, 31.34), (-415, -285, 31.14), (-405, -285, 31.74), (-400, -285, 32.02),
    (-425, -290, 31.42), (-420, -290, 31.11),
    (-425, -295, 31.68), (-420, -295, 31.71),
]
EDGE97_DZ = 0.15
# the nodes smoothed between them: the wood west of the yard, the track's sides
EDGE97_FILL = Polygon([(-442.0, -272.0), (-442.0, -288.0), (-437.0, -288.0), (-437.0, -297.0), (-422.0, -297.0), (-422.0, -288.0), (-398.0, -288.0),
                       (-398.0, -264.0), (-403.0, -264.0), (-425.0, -268.5)])
# the 야구장 (해발) is no level: in every pair of the two years it rises 0.4 - 0.6 m in 100 m both east and north (a plane, sd 0.05 - 0.11
# m).  The July 1997 pair's, at (-340, -260), and the rise a metre
PITCH97 = (31.31, 0.0039, 0.0060)
# ... and the corner's nodes, July 1997 (26/16 x 26/15, windows 2 and 3 m, a plane through the readings within 3.8 m); under the crowns
# of the bank the December 1996 readings between the trunks.  CORNER97_X: the columns; None: the ground as it is
CORNER97_DZ = 0.10                     # (the July pair has the 대운동장 0.10 m under the game's)
CORNER97_X = (-330, -325, -320, -315, -310, -305, -300, -295)
CORNER97 = {
    -185: (None, None, None, None, 34.30, 35.00, 35.50, None),
    -190: (None, None, None, 33.67, 34.24, 34.55, 34.85, 35.15),
    -195: (None, None, 33.35, 33.81, 34.03, 34.30, 34.50, 34.90),
    -200: (None, None, 33.60, 33.89, 34.03, 34.28, 34.51, 34.74),
    -205: (None, 33.45, 33.66, 33.75, 33.92, 34.21, 34.60, 34.78),
    -210: (33.50, 33.45, 33.10, 32.70, 32.90, 33.70, 34.52, 34.77),
    -215: (33.45, 32.75, 31.70, 31.51, 31.85, 33.00, 34.10, 34.55),
    -220: (32.40, 31.50, 31.50, 31.50, 31.57, 32.60, 33.65, 34.47),
    -225: (31.47, 31.49, 31.49, 31.49, 31.58, 31.95, 33.10, 34.30),
    -230: (31.43, 31.45, 31.52, 31.51, 31.54, 31.75, 32.60, None),
    -235: (31.42, 31.43, 31.50, 31.53, 31.58, 31.64, 32.05, None),
    -240: (31.42, 31.46, 31.49, 31.53, 31.60, 31.75, 31.90, None),
    -245: (31.41, 31.42, 31.45, 31.53, 31.57, 31.80, 31.80, 31.60),
    -250: (31.41, 31.40, 31.43, 31.47, 31.49, 31.58, 31.60, 31.55),
    -255: (31.42, 31.42, 31.40, 31.43, 31.48, 31.48, 31.52, 31.50),
    -260: (31.41, 31.41, 31.39, 31.38, 31.38, 31.38, 31.42, 31.45),
}
# OSM's roads and walks here that are in none of the scans (1996-12, 1997-07, 1998-10; in 1999-05 a works' road runs on the bank's top), by their ends.  Out: the road along the
# bank, a dead end, and the walk across it; the junction; the walks along the bank's top and foot and those between them, the road
# and the 대운동장
EDGE97_OSM = [[(-338.0, -225.4), (-352.7, -233.5), (-377.3, -253.5), (-403.1, -274.4)], [(-349.4, -239.1), (-352.7, -233.5), (-356.1, -227.7)],
              [(-327.5, -216.3), (-327.5, -216.3)], [(-409.3, -268.1), (-313.6, -188.7)], [(-426.1, -312.8), (-277.0, -289.9)],
              [(-323.8, -204.1), (-317.6, -208.9)], [(-313.6, -188.7), (-333.8, -177.2)], [(-313.6, -188.7), (-307.0, -192.8)]]
# ... and the two roads that met at the junction, kept to these points: the one from the north to the lot, the one from the south to
# 제3공학관's corner.  DRIVE97: the bare drive between them in the July 1997 scan
ROAD97_N, ROAD97_S = (-304.8, -188.8), (-284.5, -280.8)
DRIVE97 = [(-300.5, -198.0), (-298.0, -208.0), (-299.0, -216.0), (-302.5, -226.0), (-306.0, -237.0), (-308.5, -247.0), (-300.0, -259.0), (-291.0, -270.5)]
# the ground there: the asphalt lot where the road ends (LOT97_W: its west part), the way in to the
# 대운동장 and the drive, bare; the 야구장's bare earth up to the bank's foot; SITE97: the ground of 공학원's works, already bare
# LOT97_UV: the rest of the lot, south of 제2공학관, in the halls' frame (eng97.xy).  July 1997, 26/16 and 26/15 on the lot's plane (34.8 m):
# the kerb at v 10.6, the planter's foot at u -106.1; the bright paving ends at v -2.4 .. -3.6 (the two photos within 0.3 m), and from
# there to the planted bed's kerb (v -7.7) the ground is as dark as the bare drive, tyre marks running on from it: bare earth
LOT97_UV = [(-139.0, 10.6), (-119.9, 10.6), (-119.9, 7.4), (-106.1, 7.4), (-106.1, -2.9), (-110.0, -2.9), (-113.0, -3.4), (-117.0, -3.3),
            (-120.0, -2.9), (-124.0, -2.7), (-127.0, -2.6), (-129.0, -3.3), (-139.0, -3.3)]
LOT97_W = Polygon([(-307.5, -186.5), (-301.0, -183.0), (-294.5, -186.0), (-293.0, -191.5), (-290.0, -192.5), (-290.0, -206.5), (-298.5, -207.5),
                   (-304.0, -201.5), (-310.5, -197.5), (-312.5, -192.5)])
LOT97 = unary_union([LOT97_W, eng97.poly(LOT97_UV)])
# ... the paved ramp from its north-east corner up to the plaza between the two halls, a wall along its south side in the scans
RAMP97 = eng97.poly([(-119.9, 7.4), (-105.2, 7.4), (-105.2, 10.8), (-119.9, 10.8)])
# ... the bare earth between the paving and the bed's kerb and down the bed's west side to the slab: (u, v)
LOTBARE97 = eng97.poly([(-139.0, -3.0), (-129.0, -3.0), (-124.0, -2.4), (-117.0, -3.0), (-110.0, -2.6), (-106.1, -2.6), (-106.1, -9.4), (-107.7, -9.4),
                        (-107.7, -7.7), (-128.9, -7.7), (-128.9, -21.9), (-131.0, -21.9), (-131.0, -24.0), (-125.0, -24.0), (-125.0, -46.5),
                        (-138.0, -46.5), (-138.0, -12.0)])
# its bays nose in to the north kerb: the seven lines' u (July 1997 and December 1996 within 0.25 m, 2.28 m apart) and their ends' v
BAYS97_U, BAYS97_V = (-137.5, -135.25, -132.95, -130.65, -128.4, -126.1, -123.75), (6.1, 10.4)
# the lot's level (해발; windows of 1.5 m, 34.7 - 34.9 m from u -133 to -109), CORNER97_DZ over it in the game as the corner; the box (u, v)
# of the nodes it is given to: short of the plaza's edge and the halls' feet
LOT97_Z, LOT97_NODES = 34.80, (-134.0, -109.0, -8.5, 11.0)
# the concrete slab west of 제3공학관: its west, north and south edges in the two photos within 0.2 m (the same in 1998 and 1999, when the
# road beside it had been filled up to it and cars stood on it), its top 34.35 m (sd 0.1), 2.6 m over the drive.  Along the hall a planted bed 0.85 m over
# it (35.2 m), its west kerb at u -126.5, the slab 1.5 m wide again between it and the hall (u -122.4)
SLAB97_UV, SLAB97_Z = (-132.75, -122.3, -45.65, -27.3), 34.35
SLAB97_BED, SLAB97_BED_Z = (-126.5, -123.9, -45.65, -35.2), 35.2
# what stood on the lot, the bed south of it and the slab, where the scans have neither tree nor bush: the trees into the gaps of the wood
# between the 대운동장 and the road north of the lot (crowns edge to edge there in July 1997, 2 - 4 m over the ground: LOT97_TREE_S, low trees of
# 5 - 6 m; single trunks not told apart.  South of y -163 what looks like crowns reads 0 - 1 m: grass and scrub), the bushes into the
# planted strip along the lot's north kerb
LOT97_TREES = [(-312.0, -139.5), (-313.5, -133.0), (-307.8, -146.5), (-306.3, -151.8), (-308.6, -160.0), (-310.4, -143.3)]
LOT97_TREE_S = dict(zelkova=0.45, cherry=0.72)
LOT97_SHRUBS = [(-114.5, 11.7), (-126.0, 11.7), (-130.5, 11.7), (-134.5, 11.7)]
WAYIN97 = Polygon([(-310.0, -189.0), (-318.0, -189.5), (-330.0, -203.5), (-341.0, -212.0), (-338.5, -214.5), (-322.5, -205.5), (-308.0, -197.0)])
SITE97 = Polygon([(-305.5, -240.5), (-316.8, -284.5), (-260.0, -300.0), (-260.0, -240.0)])
# the bank's trees: one row of crowns edge to edge in 1996 - 1998 (felled by 1999-05), the trunks' feet 7 - 8.5 m out from the line (December 1996),
# 5 - 7 m apart; round the corner three more.  The row only: single trunks are not told apart in all the pairs
EDGE97_ROW = (8.0, 2.0, 88.0, 6.2)     # (m out, from .. to along the line, apart)
EDGE97_ROW_E = [(-318.5, -208.5), (-312.5, -208.0), (-307.0, -209.0)]


def _edge_at(along, out):
    (x0, y0), (x1, y1) = EDGE97_LINE.coords
    n = EDGE97_LINE.length
    tx, ty = (x1 - x0) / n, (y1 - y0) / n
    return x0 + tx * along + ty * out, y0 + ty * along - tx * out


def _infield():
    """the 야구장's bare earth from the bank's foot on (OSM's outline of it starts 15 - 20 m further in), the drive's foot with it"""
    return Polygon([_edge_at(3.0, 13.5), _edge_at(83.0, 13.5), (-322.0, -217.5), (-316.0, -215.5), (-311.0, -216.5), (-307.0, -218.5), (-302.5, -211.0),
                    (-300.5, -206.5), (-293.5, -206.0), (-294.5, -215.0), (-297.5, -227.0), (-300.5, -238.0), (-302.0, -246.0), (-303.0, -256.0),
                    (-315.0, -277.0), (-340.0, -262.0), (-360.0, -272.0), (-385.0, -290.0), (-408.0, -298.0), (-401.0, -284.0)])


def field_edge(Hn, X, Y, FIXED, fill, near):
    """after seongsan97.bank97_grade (the terrace south of it, which it meets at y -297); near: the nodes by the halls, left as they are.
    Returns a summary"""
    H0 = Hn.copy()
    (x0, y0), (x1, y1) = EDGE97_LINE.coords
    n = EDGE97_LINE.length
    tx, ty = (x1 - x0) / n, (y1 - y0) / n
    along, out = (X - x0) * tx + (Y - y0) * ty, (X - x0) * ty - (Y - y0) * tx
    level = np.minimum(BASEBALL['z'], BASEBALL['z97'] + datum.tilt(X, Y))
    level = np.maximum(level, PITCH97[0] + PITCH97[1] * (X + 340.0) + PITCH97[2] * (Y + 260.0) + CORNER97_DZ + datum.tilt(X, Y))
    # the bank, and the 야구장 from its foot
    m = (X > -397.5) & (X < CORNER97_X[0] - 2.5) & (Y > -287.5) & (out > 0.0) & (out < 48.0) & ~FIXED
    t = _smooth((out[m] - EDGE97_BANK[0]) / (EDGE97_BANK[1] - EDGE97_BANK[0]))
    top = EDGE97_TOP + EDGE97_LIP * _smooth((along[m] - 35.0) / 15.0)
    Hn[m] = (top + datum.tilt(X[m], Y[m])) * (1 - t) + level[m] * t
    # the 야구장's north-east corner, the lot and the drive
    for y, row in CORNER97.items():
        for x, z in zip(CORNER97_X, row):
            k = (np.abs(X - x) < 0.1) & (np.abs(Y - y) < 0.1) & ~FIXED & ~near
            if z is not None:
                Hn[k] = datum.up(x, y, z + CORNER97_DZ)
    # the lot south of 제2공학관 (over FIXED: the plaza's ring, smoothed between it and the old lawn)
    U, V = eng97.uv(X, Y)
    u0, u1, v0, v1 = LOT97_NODES
    k = (U > u0) & (U < u1) & (V > v0) & (V < v1) & ~near
    Hn[k] = LOT97_Z + CORNER97_DZ + datum.tilt(X[k], Y[k])
    # the yard and the track
    done = m.copy()
    for x, y, z in EDGE97_PTS:
        k = (np.abs(X - x) < 0.1) & (np.abs(Y - y) < 0.1) & ~FIXED
        Hn[k] = datum.up(x, y, z + EDGE97_DZ)
        done |= k
    # the 야구장 level above sea level on its west side: laid flat on the working datum it rose westward, 0.25 m over the scans'
    # level at x -390 (no change east of its datum point, where the other blocks meet it)
    pitch = Hn == BASEBALL['z']
    Hn[pitch] = level[pitch]
    free = shapely.contains_xy(EDGE97_FILL, X, Y) & ~FIXED & ~done
    fill(free)
    d = Hn - H0
    return dict(nodes=int((np.abs(d) > 0.05).sum()), filled=int(free.sum()), low=round(float(d.min()), 2), high=round(float(d.max()), 2))


def field_edge_ground(paths):
    """before field_edge_out: the ground of OSM's roads and walks taken out (lawn, but for what the others by them cover and the works' bare
    ground), the lot (asphalt), the way in and the 야구장's edge (bare: the paving off it, the earth there stays)"""
    out = [LineString(p['pts']).buffer(p['w'] / 2 + 1.0) for p in paths if _edge_osm(p)]
    for p in paths:
        cut = _road97(p)
        if cut:
            out.append(LineString(cut[1]).buffer(p['w'] / 2 + 1.0))
    gone = unary_union(out)
    stay = [LineString(_road97(p)[0] if _road97(p) else p['pts']).buffer(p['w'] / 2 + 0.3) for p in paths if len(p['pts']) > 1 and not _edge_osm(p)]
    lawn = gone.difference(unary_union([g for g in stay if g.intersects(gone)] + [SITE97]))
    walk = LineString(EDGE97_OSM[6]).buffer(3.6).intersection(Polygon([(-318.5, -192.0), (-318.5, -170.0), (-345.0, -170.0), (-345.0, -192.0)]))     # (on the 대운동장)
    bare = [WAYIN97.difference(LOT97), _infield(), walk, gone.intersection(SITE97), LOTBARE97.difference(LOT97)]
    # (the lawn 0.8 m in under the bare earth's edge: side by side, half a texel of each would leave a line of the old paving)
    return dict(lawn=lawn.difference(unary_union(bare).buffer(-0.8)), asphalt=LOT97, paved=RAMP97, bare=bare)


def _edge_osm(p):
    return len(p['pts']) > 1 and any({tuple(p['pts'][0]), tuple(p['pts'][-1])} == {q[0], q[-1]} for q in EDGE97_OSM)


def _road97(p):
    """(the points kept, the points out) of the two roads that ended at the junction, else None"""
    q = [tuple(c) for c in p['pts']]
    if p['kind'] != 'service' or len(q) < 2:
        return None
    for end, keep in (((-325.1, -217.4), ROAD97_N), ((-325.4, -231.2), ROAD97_S)):
        if q[-1] == end:
            k = q.index(keep)
            return q[:k + 1], q[k:]
    return None


def field_edge_out(paths, decals, ground):
    """those out of the walks the game reads and the two roads joined by the drive, the decals on the ground laid anew with them: how many"""
    n, d = len(paths), len(decals)
    paths[:] = [p for p in paths if not _edge_osm(p)]
    cut = 0
    for p in paths:
        c = _road97(p)
        if c:
            p['pts'] = [list(q) for q in c[0]] + ([list(q) for q in DRIVE97] + [list(ROAD97_S)] if c[0][-1] == ROAD97_N else [])
            cut += 1
    assert cut == 2, cut
    zone = unary_union([ground['lawn']] + ground['bare'])
    decals[:] = [q for q in decals if not shapely.contains_xy(zone, q[1], q[2])]
    return n - len(paths), cut, d - len(decals)


def field_edge_trees(trees, pitch):
    """at the trees' very end: what the random planting put on the 야구장 (pitch: OSM's outline), the drive and the lot, bare in the scans,
    goes to the bank's row (in its place in the list), the row's other places at the list's end: (moved, new)"""
    from random import Random
    rd = Random(19976)
    o, a, b, step = EDGE97_ROW
    spots = EDGE97_ROW_E[::-1] + [_edge_at(s + rd.uniform(-0.8, 0.8), o + rd.uniform(-0.7, 0.7)) for s in np.arange(b, a, -step)]
    bare = unary_union([pitch.difference(SITE97), _infield(), LOT97_W, LineString(DRIVE97[:6]).buffer(5.0)])
    # (the rows other blocks set along its south-west rim stay)
    off = [t for t in trees if shapely.contains_xy(bare, t[1], t[2]) and not (t[1] < -385.0 or t[2] < -312.0)]
    have = [(t[1], t[2]) for t in trees if not any(t is q for q in off)]
    spots = [q for q in spots if all((q[0] - x) ** 2 + (q[1] - y) ** 2 > 3.5 ** 2 for x, y in have)]
    new = [[rd.choice(('zelkova', 'oak', 'oak')), round(x, 2), round(y, 2), round(rd.uniform(0.85, 1.15), 2), round(rd.uniform(0, 6.28), 2)] for x, y in spots]
    assert len(new) >= len(off), (len(new), len(off))
    for t in off:
        t[:] = new.pop(0)
    trees += new
    return len(off), len(new)


def _slab_rect(r, grow=0.0):
    u0, u1, v0, v1 = r
    return [(u0 - grow, v0 - grow), (u1, v0 - grow), (u1, v1 + grow), (u0 - grow, v1 + grow)]


def lot_bays():
    """the lot's white lines, as campus.json `parking` has them"""
    v0, v1 = BAYS97_V
    return [[round(float(c), 2) for c in (*eng97.xy(u, v0), *eng97.xy(u, v1))] for u in BAYS97_U]


def slab():
    """campus.json `s3_slab` (blender/landmarks.py _s3_slab): the slab's and the bed's outlines and tops (z on the working datum)"""
    out = {}
    for k, r, z in (('top', SLAB97_UV, SLAB97_Z), ('bed', SLAB97_BED, SLAB97_BED_Z)):
        q = eng97.outline(_slab_rect(r))
        c = Polygon(q).centroid
        out[k] = dict(q=q, z=round(float(datum.up(c.x, c.y, z)), 3))
    return out


def slab_plates():
    """the slab's and the bed's tops as raised surfaces (campus.json med_west `plates`, blender/common.py plate_z): 제3공학관's west face has
    no window and no back door under them"""
    out = []
    for k, q in slab().items():
        u, v = zip(*[medwest97.uv(*p) for p in q['q']])
        us, vs = [round(float(min(u)), 3), round(float(max(u)), 3)], [round(float(min(v)), 3), round(float(max(v)), 3)]
        out.append(dict(name='s3_' + k, poly=[list(p) for p in q['q']], holes=[], us=us, vs=vs, z=[[q['z']] * 2 for _ in vs]))     # (rows of their own: datum.py moves each)
    return out


def slab_guards():
    """the slab's open edges, 2.6 m over the drive, no rail to be told in the scans: an unseen strip outside each (colliders), along
    the west and the south side, round the north-west corner as far as the ground there lies over 0.6 m under it, and at the bed's
    end past the hall's corner"""
    u0, u1, v0, v1 = SLAB97_UV
    return [eng97.outline(q) for q in ([(u0 - 0.35, v0 - 0.35), (u0 - 0.05, v0 - 0.35), (u0 - 0.05, v1 + 0.35), (u0 - 0.35, v1 + 0.35)],
                                       [(u0 - 0.35, v0 - 0.35), (u1, v0 - 0.35), (u1, v0 - 0.05), (u0 - 0.35, v0 - 0.05)],
                                       [(u0 - 0.35, v1 + 0.05), (u0 + 2.2, v1 + 0.05), (u0 + 2.2, v1 + 0.35), (u0 - 0.35, v1 + 0.35)],
                                       [(u1 + 0.05, v0 - 0.35), (u1 + 0.35, v0 - 0.35), (u1 + 0.35, v0 + 3.9), (u1 + 0.05, v0 + 3.9)])]


def lot_clear(trees, shrubs, decals):
    """what the planting put on the lot, the bed south of it and the slab, each in its place in its list: the trees to LOT97_TREES, the
    bushes to LOT97_SHRUBS; the stains under the slab out.  Returns how many"""
    slab_ = eng97.poly(_slab_rect(SLAB97_UV, 1.0))
    zone = unary_union([LOT97, RAMP97, slab_, eng97.poly([(-131.0, -22.0), (-106.0, -22.0), (-106.0, 7.0), (-131.0, 7.0)])])
    n = []
    for lst, spots in ((trees, LOT97_TREES), (shrubs, [eng97.xy(*q) for q in LOT97_SHRUBS])):
        off = [t for t in lst if shapely.contains_xy(zone, t[1], t[2])]
        assert len(off) == len(spots), (off, spots)
        for t, (x, y) in zip(off, spots):
            t[1], t[2] = round(float(x), 2), round(float(y), 2)
            if lst is trees:
                t[3] = LOT97_TREE_S[t[0]]
        n.append(len(off))
    d = len(decals)
    decals[:] = [q for q in decals if not shapely.contains_xy(slab_, q[1], q[2])]
    return (*n, d - len(decals))


# ---------------------------------------------------------------------------------------------------------------------
# 과학관 북서쪽 골짜기 (x -350 .. -295, y 60 .. 215; the 1997 photos' 26/15 · 26/16, at y 136 - 148 the 1998 26/17 too
# within 0.2 - 0.4 m): not the slope the game had (49 - 56 m, the surface model of the built-up valley of later
# years: the survey 2006 · 2024 has 46.3 - 52.6 m on its spots there, 7 - 8.5 m under the game) but a works yard cut
# into the valley, level at 47.3 m (prefab sheds, stacked materials, a track round its north end), and north of it the
# valley floor at 42.6 - 45.0 m.  Its points (x, y, the photos' height + 0.3: the datum seomun.py found at 과학관's
# corner and the road west of it); not the dip at its south end (44.4 - 45.5 m at y 58 - 74: a pit dug for a hall's
# footings, the square pads in it, which the game does not build: left out).  Along its east side the yard's rim:
# VALLEY_BENCH, a level bench 10 - 12 m wide 4.2 m over the yard (51.0 - 52.5 m, 58 points along y 56 - 140, curving
# north-east with the track; at its north end three frame pairs, 26/14 too, within 0.13 m, and the survey's spot
# (-287.7, 145.1) 51.95 m (2006) at its end), with a shed's roof on it (55.8 m: left out).  The ground takes the
# photos' difference from the game's round them (Gaussian, 6 m; out of reach it fades to nothing), the 과학관 north
# road (y 40 - 48) and the halls' feet as they are
VALLEY_PTS = datum.up3([
    (-312, 154, 47.99), (-306, 154, 48.26), (-330, 148, 48.1), (-324, 148, 48.67), (-318, 148, 47.94), (-312, 148, 48.01), (-306, 148, 48.18), (-300, 148, 48.25),
    (-336, 142, 47.65), (-330, 142, 47.92), (-324, 142, 47.69), (-318, 142, 47.66), (-312, 142, 47.72), (-306, 142, 47.99), (-300, 142, 47.96), (-336, 136, 47.36),
    (-330, 136, 48.03), (-324, 136, 47.8), (-318, 136, 47.77), (-312, 136, 47.74), (-306, 136, 47.91), (-300, 136, 48.18), (-330, 130, 47.95), (-324, 130, 47.92),
    (-318, 130, 47.89), (-312, 130, 47.85), (-306, 130, 48.12), (-330, 124, 47.86), (-324, 124, 47.83), (-318, 124, 47.8), (-312, 124, 48.07), (-330, 118, 47.68),
    (-324, 118, 47.65), (-318, 118, 47.92), (-324, 112, 47.86), (-318, 112, 47.83), (-330, 106, 47.11), (-324, 106, 47.58), (-318, 106, 47.85), (-324, 100, 47.79),
    (-318, 100, 47.76), (-336, 94, 47.37), (-330, 94, 47.84), (-330, 88, 47.85), (-324, 88, 47.82), (-318, 88, 47.79), (-330, 82, 47.87), (-324, 82, 47.94),
    (-318, 82, 47.8), (-342, 214, 44.1), (-330, 214, 45.04), (-348, 208, 43.85), (-342, 208, 43.22), (-336, 208, 43.89), (-330, 208, 44.55), (-336, 202, 43.7),
    (-330, 202, 44.17), (-342, 196, 42.75), (-336, 196, 43.82), (-330, 196, 44.38),
])
# The bench: its outline (west edge north, then east edge back south, from the 58 points and the steps either side of
# them) and its level along y, (y, the photos' median there + 0.3)
VALLEY_BENCH = Polygon([(-314.0, 54.0), (-313.5, 64.0), (-313.5, 104.0), (-310.5, 110.0), (-305.5, 122.0), (-299.5, 130.0),
                        (-292.0, 141.0), (-286.0, 142.0), (-293.5, 128.0), (-297.5, 120.0), (-298.5, 104.0), (-300.5, 84.0),
                        (-301.5, 60.0), (-304.5, 53.0)])
VALLEY_BENCH_Z = [(60.0, 52.18), (74.0, 52.39), (90.0, 52.04), (106.0, 51.92), (122.0, 51.76), (136.0, 51.81)]
VALLEY_BOX = (-390.0, -260.0, 40.0, 250.0)
# The pit at the yard's south end (reference/고증/4.12 「골짜기 공사 마당의 남쪽 끝과 북쪽 바닥」): the 1997 scans (26/16 ·
# 26/15, windows 1.5 and 2.5 m agreeing, every 2 m) have its floor at 45.05 m (x -342 .. -316, y 57 .. 69: 70 points,
# 10 - 90 % 44.7 .. 45.7) and 44.55 m in its north-west arm (x -342 .. -330, y 70 .. 78: 32 points), cut 7 m under 과학관's
# north road (52.2 m at y 50, the floor at y 56) and under the bench east of it (51.9 m from x -313), 2.5 m under the
# yard's slab north of it (47.5 m); west of it a terrace at 45.6 m (x -352 .. -342, y 68 .. 90) and higher ground south
# of that (48.5 m).  In December 1996 the same place was the valley's natural slope at 51 - 52 m.  VALLEY_PIT_PTS: those
# points every 4 m (+0.3, as VALLEY_PTS); VALLEY_PIT: the floor's two parts, their nodes on its level (the grid's cells
# round them make the walls)
VALLEY_PIT_PTS = datum.up3([
    (-352, 78, 45.78), (-348, 78, 45.94), (-344, 78, 46.00), (-340, 78, 44.58), (-336, 78, 45.07), (-324, 78, 47.91),
    (-320, 78, 47.85), (-316, 78, 47.90), (-352, 74, 46.11), (-348, 74, 45.89), (-344, 74, 45.89), (-340, 74, 44.72),
    (-336, 74, 44.71), (-332, 74, 45.07), (-324, 74, 47.82), (-320, 74, 47.82), (-316, 74, 47.83), (-352, 70, 46.00),
    (-348, 70, 45.92), (-344, 70, 45.85), (-340, 70, 44.90), (-336, 70, 44.76), (-332, 70, 46.04), (-320, 70, 47.92),
    (-316, 70, 47.89), (-340, 66, 45.10), (-336, 66, 45.14), (-332, 66, 45.60), (-328, 66, 45.57), (-320, 66, 45.32),
    (-316, 66, 45.35), (-348, 62, 48.57), (-340, 62, 45.03), (-336, 62, 45.06), (-332, 62, 45.27), (-328, 62, 45.57),
    (-324, 62, 45.43), (-320, 62, 45.29), (-316, 62, 45.38), (-352, 58, 49.11), (-348, 58, 48.75), (-344, 58, 48.51),
    (-336, 58, 45.79), (-332, 58, 45.84), (-328, 58, 45.57), (-324, 58, 45.28), (-320, 58, 45.52), (-352, 54, 49.45),
    (-348, 54, 49.00), (-344, 54, 48.60),
])
VALLEY_PIT = [(Polygon([(-343.0, 56.0), (-315.5, 56.0), (-315.5, 69.5), (-343.0, 69.5)]), 45.35),
              (Polygon([(-343.0, 69.5), (-329.0, 69.5), (-329.0, 78.5), (-343.0, 78.5)]), 44.85)]
# Between the yard's north end and the floor north of it (y 154 .. 202) the 1997 scans see crowns; the leaf-off ones of
# December 1996 (26/16 · 26/15) see the forest floor: VALLEY_NORTH_PTS, their points (two windows within 0.6 m, crowns
# more than 1.5 m over their neighbours' dropped, every 6 m, +0.3).  Where the 1997 and 1998 frames see the ground too
# they read 0.5 m higher (1997, 50 points: crowns' edges) and 0.2 m lower (1998, 85).  East of x -318 (a row of dark
# crowns in 1996) none is kept north of y 160
VALLEY_NORTH_PTS = datum.up3([
    (-358, 202, 40.36), (-352, 202, 41.08), (-346, 202, 41.80), (-340, 202, 42.85), (-334, 202, 43.32), (-328, 202, 44.13),
    (-322, 202, 44.94), (-352, 196, 40.61), (-346, 196, 41.39), (-340, 196, 42.55), (-334, 196, 43.66), (-328, 196, 44.50),
    (-322, 196, 45.25), (-352, 190, 40.22), (-340, 190, 42.44), (-334, 190, 43.58), (-328, 190, 44.36), (-322, 190, 45.28),
    (-352, 184, 39.69), (-346, 184, 40.92), (-340, 184, 41.94), (-334, 184, 43.25), (-328, 184, 44.20), (-322, 184, 44.84),
    (-352, 178, 39.27), (-346, 178, 40.41), (-334, 178, 42.35), (-328, 178, 43.86), (-322, 178, 44.51), (-346, 172, 39.52),
    (-340, 172, 40.77), (-334, 172, 41.25), (-346, 166, 38.70), (-334, 166, 42.11), (-346, 154, 42.54),
    (-322, 154, 47.69), (-316, 154, 47.94), (-310, 154, 48.42), (-304, 154, 48.85),
    # (the track round the yard's north end, east side: 1996 · 1997 · 1998 within 0.8 m, their median)
    (-304, 181, 47.2), (-304, 193, 48.3), (-304, 199, 49.2), (-304, 205, 49.1), (-304, 211, 47.95), (-301, 187, 49.5),
    (-301, 199, 49.6), (-298, 184, 48.4), (-298, 193, 49.8), (-298, 196, 49.8),
])
# The valley's west bank between the yard and the town's ground (tools/yeonhui97.py lays the 1:5000 survey's surface
# west of x -362): crowns in every year's scans (the points west of x -365 are the roofs and trees of the houses
# below it); the 2006 and 2024 surveys' contours on it within 0 - 2.5 m of each other (the bank did not change):
# VALLEY_BANK_PTS, their mean at the grid's nodes from x -365 to -350 (해발, as the survey), laid at those nodes after
# the points' weighting (which would pull the town's ground at the bank's foot down with them).  The leaf-off scans' points on it
# (x -358 .. -350, y 130 .. 155: 41.3 - 42.5 m) lie within 1.2 m of them.  (A 1996 point at (-358, 154), 45.7 m, 5 - 8 m
# over both surveys, was a crown: left out.)  Without them the ground there was the base terrain's ridge eased into the
# town's, a bank 9 m high in 10 m by x -365
VALLEY_BANK_PTS = datum.up3([
    (-365, 125, 39.15), (-365, 130, 38.35), (-365, 135, 37.60), (-365, 140, 36.95), (-365, 145, 36.30), (-365, 150, 35.60),
    (-365, 155, 35.90), (-365, 160, 35.70), (-365, 165, 35.90),
    (-360, 125, 41.55), (-355, 125, 43.55), (-350, 125, 45.45), (-360, 130, 41.10), (-355, 130, 42.90), (-350, 130, 44.75),
    (-360, 135, 40.70), (-355, 135, 42.45), (-350, 135, 44.25), (-360, 140, 40.35), (-355, 140, 42.00), (-350, 140, 43.65),
    (-360, 145, 39.80), (-355, 145, 41.45), (-350, 145, 43.00), (-360, 150, 38.70), (-355, 150, 40.90), (-350, 150, 42.35),
    (-360, 155, 37.50), (-355, 155, 39.95), (-350, 155, 41.45), (-360, 160, 36.30), (-355, 160, 39.15), (-350, 160, 40.40),
    (-360, 165, 37.05), (-355, 165, 38.15), (-350, 165, 39.30),
])
# where the ground stays as it was round them (difference 0): west of the north floor (x -374, beyond the points), the
# bank east of the track round the north end (x -288), and east of the bench by the pit (x -300, y 54 .. 78: the 1997
# scans 55.0 - 55.8 m, the game's 55.3 m)
VALLEY_KEEP = [(-374.0, y) for y in range(150, 216, 5)] + [(-288.0, y) for y in range(150, 231, 5)] + \
    [(-300.0, y) for y in range(54, 79, 4)]


def _bilinear(H, x0, step):
    def f(x, y):
        fx = np.clip((np.asarray(x, float) - x0) / step, 0, H.shape[1] - 1.001)
        fy = np.clip((np.asarray(y, float) - x0) / step, 0, H.shape[0] - 1.001)
        i, j = fx.astype(int), fy.astype(int)
        ax, ay = fx - i, fy - j
        return H[j, i] * (1 - ax) * (1 - ay) + H[j, i + 1] * ax * (1 - ay) + H[j + 1, i] * (1 - ax) * ay + H[j + 1, i + 1] * ax * ay
    return f


def valley(Hn, X, Y, FIXED, halls, half=800.0, step=5.0, sigma=6.0, prior=0.05):
    """The valley north-west of 과학관 on VALLEY_PTS: every node in VALLEY_BOX takes the Gaussian-weighted difference
    between them and the game's ground (the north road and the halls' feet count as unchanged).  Returns a summary"""
    H0 = Hn.copy()
    g0 = _bilinear(H0, -half, step)
    cx, cy, cd = [], [], []
    for x, y, z in VALLEY_PTS + VALLEY_PIT_PTS + VALLEY_NORTH_PTS:
        cx.append(x); cy.append(y); cd.append(z - float(g0(x, y)))
    for x, y in VALLEY_KEEP:
        cx.append(x); cy.append(y); cd.append(0.0)
    for x in np.arange(-356.0, -280.0, 4.0):           # (과학관's north road and the ground by it: as it is)
        for y in (40.0, 44.0, 48.0):
            cx.append(x); cy.append(y); cd.append(0.0)
    for h in halls:
        ring = h.buffer(3.0).exterior
        for t in np.arange(0.0, ring.length, 3.0):
            q = ring.interpolate(t)
            cx.append(q.x); cy.append(q.y); cd.append(0.0)
    cx, cy, cd = map(np.array, (cx, cy, cd))
    x0, x1, y0, y1 = VALLEY_BOX
    m = (X > x0) & (X < x1) & (Y > y0) & (Y < y1) & ~FIXED
    if halls:
        m &= ~shapely.contains_xy(unary_union(halls).buffer(2.0), X, Y)
    xs, ys = X[m], Y[m]
    w = np.exp(-((xs[:, None] - cx[None]) ** 2 + (ys[:, None] - cy[None]) ** 2) / (2 * sigma * sigma))
    Hn[m] = H0[m] + (w * cd[None]).sum(1) / (w.sum(1) + prior)
    # the bench along the yard's east side: its nodes on its level (the grid's cells either side make the steps)
    bench = shapely.contains_xy(VALLEY_BENCH, X, Y) & ~FIXED
    by, bz = zip(*VALLEY_BENCH_Z)
    Hn[bench] = np.interp(Y[bench], by, bz) + datum.tilt(X[bench], Y[bench])
    # the west bank: its nodes on the surveys' ground (not in the weighting above: the town's foot of it stays)
    bank = np.zeros(X.shape, bool)
    for x, y, z in VALLEY_BANK_PTS:
        i, j = int(round((x + half) / step)), int(round((y + half) / step))
        if not FIXED[j, i]:
            Hn[j, i] = z
            bank[j, i] = True
    # the pit's floor at the yard's south end: its nodes on its level
    pit = np.zeros(X.shape, bool)
    for poly, z in VALLEY_PIT:
        p = shapely.contains_xy(poly, X, Y) & ~FIXED
        Hn[p] = z + datum.tilt(X[p], Y[p])
        pit |= p
    moved = np.abs(Hn - H0)
    return dict(nodes=int((moved > 0.05).sum()), most=float(moved.max()), pts=len(VALLEY_PTS) + len(VALLEY_PIT_PTS) + len(VALLEY_NORTH_PTS),
                bank=int(bank.sum()),
                bench=int(bench.sum()), pit=int(pit.sum()))


# ---------------------------------------------------------------------------------------------------------------------
# 독수리상 서쪽 마당 (reference/고증/4.5.2, 2.10): in the 1997-07-28 scans (26/16 · 27/17 · 26/15 ·
# 27/16) a level bare yard without a tree from the 제1공학관 road north to a curved row of trees, portable hoops on it
# and cars along its south edge and the road; the road itself and the lane west of the halls on the same level.  63
# points on the yard lie on 28.27 m (rms 0.5), 68 on the road and its rows on 28.24 m (rms 0.4); the ground round
# 백양로 and the side road there reads as the game's (0 .. +0.4 m; the survey's spot (-48.0, -170.6) +0.4 with its tilt out).  West of x -188 the ground stands a storey higher
# (33.5 - 34.0 m, the 제2공학관 road: a wall between, 28.0 m at x -182, 33.8 m at x -191).  The game had a lawn
# climbing from 28.6 m at the side road to 35 m at x -195, walks across it and trees.
# YARD: the bare earth; LOT: the yard, the road and its two rows, the lane along the halls' west end (G rows), level
# at LOT_Z (28.0 m); round it the ground is smoothed (fill) out to EAGLE_RING m, the halls' feet and the side road as they are
YARD = Polygon([(-186.0, -160.0), (-182.0, -153.0), (-175.0, -147.0), (-163.0, -143.0), (-150.0, -140.5), (-140.0, -139.0),
                (-128.0, -140.0), (-115.0, -144.0), (-104.0, -148.0), (-99.0, -152.0), (-97.5, -160.0), (-97.5, -185.8),
                (-109.0, -182.0), (-119.9, -178.7), (-143.1, -172.0), (-171.1, -164.3), (-177.2, -163.5), (-186.0, -164.0)])
EAGLE_ROAD = [(-188.0, -167.4), (-181.5, -167.2), (-177.2, -166.6), (-171.1, -167.4), (-143.1, -175.1), (-119.9, -181.8),
              (-109.0, -185.1), (-96.0, -189.2)]      # (the game's road, OSM's: where the scans have it)
LANE_W = Polygon([(-189.0, -166.0), (-182.0, -166.0), (-181.0, -197.0), (-189.0, -197.0)])     # (the G2 row's lane)
# (2026-11-17: the yard's bare ground off the cars and the hoops, pair by pair (reference/고증/4.5.2 「마당의 높이」): nine
# pairs of 1997-07, 1996-12 and 1998-10 on 27.75 - 28.20 m, their median 27.99; the side road east of it reads 0.3 -
# 0.5 m over the game's, so the yard stands 0.2 - 0.6 m under it as in the photos.  It was 28.45 m: the 63 points'
# median 28.27 with the cars, hoops and people in it, + 0.2)
LOT_Z = datum.up(-134.94, -159.0, 28.0)
EAGLE_RING = 22.0
EAGLE_EAST = -97.0          # (east of it, the side road and 백양로's west side: as they are)
EAGLE_WEST = -189.5         # (west of it, the upper level: 제2공학관's road, the middle round's)


def lot():
    road = LineString(EAGLE_ROAD).buffer(4.5, cap_style='flat')
    return unary_union([YARD, road, LANE_W]).buffer(0)


def road_south():
    """the paved margin south of the road where the scans have cars parked across it (T, S4 rows): 2.5 - 6 m out"""
    L = LineString([q for q in EAGLE_ROAD if q[0] > -166.0])          # (west -> east: its right side is the south)
    return L.buffer(-6.0, cap_style="flat", single_sided=True).difference(L.buffer(2.5, cap_style='flat'))


def eagle_yard(Hn, X, Y, FIXED, halls, fill):
    """The yard, the road and the lane level at LOT_Z, the ground round them smoothed (fill) out to EAGLE_RING m.  A
    hall's nodes (its outline and 1.5 m round it) within 6 m of the lot go to its floor (no lower: the walls stand on
    it; the game had 제1공학관's north block buried 5 m on its north side), its others stay.  halls: [(outline, base)].
    Returns a summary"""
    H0 = Hn.copy()
    LOT = lot()
    m = shapely.contains_xy(LOT, X, Y) & ~FIXED
    Hn[m] = LOT_Z
    feet = np.zeros(X.shape, bool)
    near_lot = shapely.contains_xy(LOT.buffer(6.0), X, Y) & ~FIXED
    for poly, base in halls:
        f = shapely.contains_xy(poly.buffer(1.5), X, Y) & (X > EAGLE_WEST - 30) & (X < EAGLE_EAST + 10) & (Y > -260) & (Y < -100)
        Hn[f & near_lot] = max(base, LOT_Z)
        Hn[f & ~near_lot & (Hn < base)] = base
        feet |= f
    ring = shapely.contains_xy(LOT.buffer(EAGLE_RING), X, Y) & ~m & ~FIXED & ~feet & (X < EAGLE_EAST) & (X > EAGLE_WEST)
    if ring.any():
        fill(ring)
    moved = np.abs(Hn - H0)
    return dict(lot=int(m.sum()), ring=int(ring.sum()), nodes=int((moved > 0.05).sum()), most=float(moved.max()))


# ---------------------------------------------------------------------------------------------------------------------
# 공학원 공사장의 서쪽 · 남쪽 가 (reference/고증/4.4 「서쪽 가림막 밖의 띠」 · 「남쪽 가의 땅」; #189), after eng97.grade has
# laid the site's own ground, before the hoarding is set on it.  In the site's frame (build_campus.py TENNIS: u along
# its south side, v north-north-west):
# - West of the west hoarding (u -80.5) the 1997 scans (26/16 · 26/15, the one pair that sees it) have a level band at
#   the site's ground, 67 points on 28.94 m (sd 0.37; u -96 .. -80.5, v 30 .. 80), and a step up at u -97 .. -100 to
#   the ground west of it (47 points on 31.33 m, the game's 31.35 m).  The game ran eng97's ring across it as a ramp
#   from 29 to 31.3 m, up to 2.2 m over the band.  SITE_BAND: the band's u, v (eased in over v 18 .. 30: south of v 30
#   it is in one frame only) and its level.
# - Between the south hoarding and 성산로's bed the game kept the surface model's ground: a ridge of 30 - 32.4 m along
#   the row of trees there (the canopy in the model), 3 - 4 m over both the site's ground and the road's side.  The
#   scans see only the crowns (the same row stands in the 1998 frame); the survey (2006 · 2024) has no 30 m contour
#   between x -290 and -165 and its 2024 spot at the hoarding's line, (-237.8, -388.7), reads 29.84 m.  What the ground
#   under the trees did between those is not known (a smooth fill from the site to the road would put that spot 1.9 m
#   low): SITE_STRIP takes the ridge down to the spot's level, top, and leaves its sides as they were (between the
#   hoarding and the road's bed, gate_town's carriageway and 2.5 m)
# The leaf-off scans of December 1996 (26/16 · 26/17 · 26/15: reference/고증/4.4 「서쪽 가림막 밖의 띠」 · 「남쪽 가의 땅」):
# - the band north of v 30 on the same level as in July (1996 - 1997: +0.1 .. +0.25 m), and its south end, which the
#   1997 pair does not reach, rising to the site's south-west corner: v 25 29.0, v 20 29.4, v 15 - 5 29.9, v 0 30.1 m
#   (8 - 10 points every 5 m of v, u -95 .. -83).  SITE_BAND z_v: that profile, (v, 해발)
# - under the row of trees south of the site (then inside the hoarding, which stood at the pavement's north edge) a
#   terrace 0.85 - 1.15 m over the pavement, falling east with it: SITE_STRIP top_u, the ridge's top along u where the
#   1996 pair reads that ground (5 - 7 points every 8 m of u, v -13 .. -4); east of u -24 (the hoarding's top, no ground
#   read) the 2024 survey's spot height as before
SITE_BAND = dict(u=(-96.0, -80.5), v=(-4.0, 0.0, 80.0), z=28.95,
                 z_v=[(0.0, 30.1), (5.0, 29.95), (10.0, 29.9), (15.0, 29.9), (20.0, 29.4), (25.0, 29.0), (30.0, 28.9), (40.0, 28.95)])
SITE_STRIP = dict(u=(-80.0, 52.0), v=(-45.0, 6.0), top=29.84,
                  top_u=[(-88.0, 30.25), (-80.0, 29.8), (-56.0, 29.65), (-48.0, 29.45), (-40.0, 29.1), (-32.0, 29.2), (-24.0, 29.84)])


def site_band(site_o, site_rot):
    """the band west of the west hoarding as ground to paint (bare earth: the scans' bright band, a road or a yard)"""
    c, s = np.cos(site_rot), np.sin(site_rot)
    (u0, u1), (va, vb, vc) = SITE_BAND['u'], SITE_BAND['v']
    return Polygon([(site_o[0] + u * c - v * s, site_o[1] + u * s + v * c)
                    for u, v in ((u0 + 1.0, va + 4.0), (u1, va + 4.0), (u1, vc + 2.0), (u0 + 2.0, vc + 2.0))])


def site_edges(Hn, X, Y, FIXED, site_o, site_rot, road, half_w):
    """The band west of the 공학원 site down to SITE_BAND's level and the ridge south of it down to SITE_STRIP's top.
    road: gate_town's (Line), half_w its carriageway's half width.  Returns the nodes taken (to keep) and a summary"""
    H0 = Hn.copy()
    c, s = np.cos(site_rot), np.sin(site_rot)
    U = (X - site_o[0]) * c + (Y - site_o[1]) * s
    V = -(X - site_o[0]) * s + (Y - site_o[1]) * c
    (u0, u1), (va, vb, vc) = SITE_BAND['u'], SITE_BAND['v']
    w = ((U >= u0) & (U <= u1) & (V >= va) & (V <= vc) & ~FIXED) * _smooth((V - va) / (vb - va))
    zv, zz = zip(*SITE_BAND['z_v'])
    Hn[:] = Hn * (1 - w) + (np.interp(V, zv, zz) + datum.tilt(X, Y)) * w
    band = w > 0.999
    (su0, su1), (sv0, sv1) = SITE_STRIP['u'], SITE_STRIP['v']
    box = (U >= su0) & (U <= su1) & (V >= sv0) & (V < sv1)
    d = np.full(X.shape, 1e9)
    d[box] = shapely.distance(road.ls, shapely.points(X[box], Y[box]))
    tu, tz = zip(*SITE_STRIP['top_u'])
    top = np.interp(U, tu, tz) + datum.tilt(X, Y)
    strip = box & (d > half_w + 2.5) & ~FIXED & ~band & (Hn > top)
    Hn[strip] = top[strip]
    moved = Hn - H0
    return band | strip, dict(band=int(band.sum()), strip=int(strip.sum()), nodes=int((np.abs(moved) > 0.05).sum()),
                              band_most=float(moved[w > 0].min()) if (w > 0).any() else 0.0,
                              strip_most=float(moved[strip].min()) if strip.any() else 0.0)


def move_off(trees, shrubs, props):
    """what stood on the yard: trees step aside to its north edge, among the curved row of trees the scans have there
    (in their places in the list), shrubs and props go"""
    sh = YARD.buffer(0.6)
    n0 = (len(shrubs), len(props))
    shrubs[:] = [s for s in shrubs if not sh.contains(Point(s[1], s[2]))]
    props[:] = [p for p in props if not sh.contains(Point(p[1], p[2]))]
    north = LineString(list(YARD.exterior.coords)[1:10])          # (from its north-west corner round to the east end)
    e = north.offset_curve(2.1)                                   # (left of west -> east: north of the edge)
    moved = []
    for t in trees:
        if sh.buffer(0.3).contains(Point(t[1], t[2])):
            q = nearest_points(e, Point(t[1], t[2]))[0]
            moved.append((t[0], t[1], t[2]))
            t[1], t[2] = round(q.x, 2), round(q.y, 2)
    return n0[0] - len(shrubs), n0[1] - len(props), moved
