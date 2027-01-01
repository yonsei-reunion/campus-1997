"""동문회관 (1993년 5월 준공) in 1997 (reference/고증/3.28_동문회관.md).
tools/build_campus.py reads the outline, plan() and grade(); blender/landmarks/med_east.py alumni builds the hall from the plan.

Frame: O the south corner of the block on 성산로 (its south-east wall's south-west end), u north-east along that wall
(ANG), v north-west into the hall.  The record's scan frame (origin OSM's south corner (392.65, -167.09), u along
OSM's south-east face 43.61 deg) is S(us, vs) here: the hall's axis lies 0.93 deg anticlockwise of OSM's.

- The outline, the roofs and their heights, the cross block (the stair tower), the dormers, the hall behind and the
  low roofs between are the 1996 - 1999 scans' (27/16 · 27/17 · 27/18 of 1997-07-28, the leaf-off frames of 1996, 1998
  and 1999: every edge on its own height's plane in up to eight frames).
- The walls (the storeys' windows, the arched ground storey, the wall dormers, the tower's arched glass and canted
  bay, the gabled ends' arched windows, the hall's banded tile) are Kakao's roadview of 2008-08, 2009-03 and
  2010-09 - 12 and the school site's photo of 1997 (reference/학교홈페이지/dong1.jpg).  The storey of shops on 성산로
  under the front terrace in that roadview is not in the scans: in 1997 the front yard ran down to the road.
- The ground round it (grade) as the scans have it, in levels: the drive before the front 1.7 - 3 m over 성산로 behind
  a planted bank; the paved podium the block stands on a metre over the drive; a yard with a row of stalls at either
  end; the road behind the block a storey up, behind the block's back wall and the walls on from its two ends, a ramp
  up to it at either end; the ground round the hall behind another storey up behind a wall.  The 5 m grid cannot
  stand up at a wall: the nodes of the high side in the cells a wall crosses go down to the low side's level and a
  deck (decks) carries the high side over them; blender/landmarks/med_east.py alumni draws the walls, the podium and the decks.
  성산로 and its sidewalk stay (the scans' road within 0.15 m of the game's).  Late: after the planting.
- Heights written here are 해발 (FLOOR, the *_Z tables) or metres over the ground floor; plan() lifts the floor to the
  working datum at the outline's middle, grade() each node at its own place (tools/datum.py).
"""
import math

import numpy as np
import shapely
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

import datum

ID = 473014385
O = (388.86, -165.92)
ANG = 44.54                        # degrees: u, along the south-east wall to the north-east
L, W = 52.14, 15.59                # the block on 성산로, eaves to eaves
FLOOR = 36.7                       # 해발: the ground floor (the paving before the front 36.65 - 36.8 m)
F2, F3 = 4.8, 9.1                  # over the floor: the two storeys over the arched ground storey
CORNICE, EAVES, RIDGE = 13.4, 14.6, 19.0     # the cornice's underside, the parapets' top (해발 51.3), the ridge (55.7)
SO, SA = (392.65, -167.09), 43.61  # the scans' frame


def _fr(o, ang):
    a = math.radians(ang)
    t, n = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    return lambda u, v: (o[0] + t[0] * u + n[0] * v, o[1] + t[1] * u + n[1] * v)


XY = _fr(O, ANG)                   # the hall's frame to the campus
_SXY = _fr(SO, SA)


def uv(x, y):
    a = math.radians(ANG)
    dx, dy = np.asarray(x, float) - O[0], np.asarray(y, float) - O[1]
    return dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)


def S(us, vs):
    """a place of the scans' frame (the record's u, v) in the hall's frame"""
    u, v = uv(*_SXY(us, vs))
    return round(float(u), 2), round(float(v), 2)


# the cross block through the middle (the stair tower before, a gable at each end): along the wall, how far out of the
# front and the back walls, its eaves and ridge (해발 57.5, 61.3)
TOWER = dict(u0=20.8, u1=30.8, front=2.9, back=3.45, eaves=20.8, ridge=24.6)
DORMERS = (9.0, 12.6, 16.2, 35.8, 39.4, 43.0)       # the wall dormers of the front (none behind)
FIREWALLS = (3.35, L - 3.25)                         # the walls standing through the roof inside the two ends
# on the back slope: two flat-roofed boxes (56.0 m) and, on the back wall, two half-round stairs (3.8 m across, 56.0 m)
ROOF_BOXES = (S(12.1, 14.2) + S(18.4, 18.0), S(29.6, 13.5) + S(34.5, 21.0))
HALF_ROUNDS = (S(9.6, 20.5), S(38.4, 20.5))
ROOF_BOX_Z = 19.3
# the low roofs between the block and the hall behind (the scans' frame; the middle within 1 m): the link (53.8 m),
# the strip before the hall (54.7), the boxes either side (49.5), the ledges outside them (46), the drum (57.8)
LINK = dict(mid=(15.0, 33.0, 22.95, 32.5, 17.1), strip=(12.8, 34.15, 32.5, 34.6, 18.0),
            boxes=((9.5, 15.0, 23.0, 32.5, 12.8), (33.0, 37.0, 23.0, 32.5, 12.8)),
            ledges=((7.0, 9.5, 23.0, 32.5, 9.3), (37.0, 40.0, 23.0, 32.5, 9.3)), drum=(27.2, 29.5, 2.1, 21.1))
# the hall behind: its eaves (the scans' frame), the flat roof inside the sloped bands (57.1 m), the eaves of its three
# sloped sides (south-west 54.6, north-east 54.2, north-west 53.8 m), none to the south-east
HALL = dict(eaves=(9.0, 37.1, 34.6, 52.4), flat=(12.8, 34.15, 34.6, 48.13), top=20.4, eave_z=17.5)
HALL_GROUND = 45.3                 # 해발: the ground round the hall behind (45.1 - 45.6 m)
CANOPY = dict(w=6.0, d=3.0, top=3.3)                 # the porch canopy at the tower's foot (its top 해발 40.0)


def _rect(us0, us1, vs0, vs1):
    return [S(us0, vs0), S(us1, vs0), S(us1, vs1), S(us0, vs1)]


def outline():
    """the walls' outline (campus m): the block on 성산로 with the cross block's two ends, the low roofs behind it, the hall"""
    t = TOWER
    block = Polygon([XY(0, 0), XY(t['u0'], 0), XY(t['u0'], -t['front']), XY(t['u1'], -t['front']), XY(t['u1'], 0), XY(L, 0),
                     XY(L, W), XY(0, W)])
    low = Polygon([XY(*p) for p in _rect(LINK['ledges'][0][0], LINK['ledges'][1][1], 19.5, 34.7)])
    hall = Polygon([XY(*p) for p in _rect(*HALL['eaves'])])
    g = unary_union([block, low, hall]).buffer(0.05, join_style=2).buffer(-0.05, join_style=2)
    g = shapely.geometry.polygon.orient(g.simplify(0.12), 1.0)
    return [(round(x, 2), round(y, 2)) for x, y in list(g.exterior.coords)[:-1]]


def plan():
    lk = LINK
    blocks = [dict(poly=_rect(*q[:4]), top=q[4]) for q in (lk['mid'], lk['strip']) + lk['boxes'] + lk['ledges']]
    return dict(o=list(O), ang=ANG, L=L, W=W, floor=datum.up(*datum.centroid(outline()), FLOOR),
                f2=F2, f3=F3, z_cornice=CORNICE, z_parapet=EAVES, z_ridge=RIDGE,
                pier=2.6, wide_c=5.5, wide=2.2, win=1.05, pair_d=0.85, dormers=list(DORMERS),
                arch=dict(w=2.5, z0=0.35, spring=2.35, top=2.95),
                dormer=dict(w=2.2, sh=1.6, pk=2.8, ww=0.9, sill=-0.65, spring=0.75, depth=2.3),
                cross=dict(u0=TOWER['u0'], u1=TOWER['u1'], p=TOWER['front'], back=TOWER['back'], sh=TOWER['eaves'], apex=TOWER['ridge'],
                           fw=2.5, fp=1.2, fd=2.6, flank_top=EAVES + 4.2, gw=5.5, g0=CANOPY['top'] + 0.25, rd=0.6,
                           bay_top=EAVES + 0.6, bay_p=0.9, bay_in=1.3, cols=5, knee=0.8, emblem=(1.9, 0.65),
                           door_w=4.2, door_h=2.6, canopy=(CANOPY['w'], CANOPY['d'], CANOPY['top'])),
                gable=dict(over=0.3, w=4.5, sill=F2 + 0.6, crown=RIDGE - 1.6, cols=4, arches=[-4.6, 0.0, 4.6]),
                firewalls=list(FIREWALLS), roof_boxes=[list(q) for q in ROOF_BOXES], roof_box_z=ROOF_BOX_Z,
                half_rounds=[list(q) for q in HALF_ROUNDS],
                link=blocks, drum=[*S(lk['drum'][0], lk['drum'][1]), lk['drum'][2], lk['drum'][3]],
                hall=dict(eaves=_rect(*HALL['eaves']), flat=_rect(*HALL['flat']), top=HALL['top'], eave_z=HALL['eave_z'],
                          ground=round(HALL_GROUND - FLOOR, 2)),
                z_back=3.3,        # (the ground behind the block: the back wall holds 3 - 4.3 m of earth)
                round=plan_round())


# ----------------------------------------------------------------------------------------------------------------
# The ground round the hall (reference/고증/3.28 「둘레 땅」), in the hall's frame: the scans' tables were read in the
# scans' frame (us = u - 2.0, vs = v + 3.9 at the hall's middle); the kerbs and walls are laid parallel to the hall
def rect(u0, u1, v0, v1):
    return Polygon([XY(u0, v0), XY(u1, v0), XY(u1, v1), XY(u0, v1)])


def hall():
    return Polygon(outline())


RING, HALL_PAD = 10.0, 3.0
POD = (-6.0, L + 5.9, -7.35)       # the paved podium the block stands on: its two ends, its front kerb
POD_Z = 36.6
WALL_V, UP_V = 18.4, 36.4          # the walls: behind the block (and on from its two ends), before the hall behind
WEST, EAST = -27.0, 72.5           # the two ramps' outer edges
RAMP_W, RAMP_E = -19.0, 69.5       # ... their inner edges (the yards' outer ones)
DRIVE_V = -15.2                    # the drive's outer kerb (the planted strip and the bank beyond it)
WALK_V = (-22.9, -17.9)            # 성산로's sidewalk
UP = (-30.0, 80.0, 56.1)           # the level round the hall behind: its two ends, its far edge
BANK_E = (82.0, 1.6, 22.1)         # the high ground east of the east ramp: its far edge, along the ramp
ROAD_U, ROAD_Z = (-58, -38, -18, 2, 22, 42, 62, 82, 102), (30.4, 30.85, 31.2, 31.75, 32.35, 32.9, 33.55, 34.1, 34.75)
DRIVE_U = (-27, -23, -18, -13, -8, -3, 2, 7, 12, 22, 27, 32, 37, 42, 47, 52, 57, 62, 67, 72.5)
DRIVE_Z = (32.9, 32.7, 33.2, 33.4, 33.9, 33.9, 34.4, 34.5, 34.8, 35.4, 35.4, 35.7, 35.8, 36.0, 35.9, 35.9, 36.0, 35.8, 35.6, 35.4)
RW_V, RW_Z = (-13.6, -9.9, -3.9, 6.1, 12.1, 18.1, 22.1, 27.1), (32.9, 33.1, 33.9, 35.5, 36.4, 37.3, 38.7, 39.1)
RE_V, RE_Z = (-13.6, -10.9, -7.35, -1.9, 4.1, 12.1, 18.1, 22.1), (35.2, 35.4, 35.9, 37.0, 37.8, 38.8, 39.6, 39.75)
YW_V, YW_Z = (-7.35, -0.9, 4.1, 9.1, 14.1, 18.4), (33.9, 34.3, 34.8, 35.3, 35.8, 36.0)
YE_U, YE_Z = (55.8, 59.0, 64.0, 69.5), (36.5, 36.45, 35.9, 35.9)
MID_U = (-28, -23, -18, -13, -8, -3, 2, 7, 12, 42, 47, 52, 57, 62, 67, 72, 77)
MID_Z = (38.6, 38.9, 39.1, 39.5, 40.1, 40.2, 40.7, 41.2, 41.3, 41.3, 41.2, 41.0, 40.8, 40.4, 40.2, 39.9, 39.7)
UP_VS, UP_Z = (36.4, 44.1, 49.1, 54.1), (45.6, 45.8, 44.9, 44.8)
BANK_Z = 40.3


def f_walk(u, v):
    return np.interp(u, ROAD_U, ROAD_Z) + 0.15


def f_drive(u, v):
    return np.interp(u, DRIVE_U, DRIVE_Z)


def f_ramp_w(u, v):
    return np.interp(v, RW_V, RW_Z)


def f_yard_w(u, v):
    z = np.interp(v, YW_V, YW_Z) + 0.5 * np.clip((u + 15.0) / 9.0, 0.0, 1.0)
    k = np.clip((-15.0 - u) / 4.0, 0.0, 1.0)             # (to the ramp beside it)
    return z * (1 - k) + f_ramp_w(u, v) * k


def f_yard_e(u, v):
    return np.interp(u, YE_U, YE_Z)


def f_ramp_e(u, v):
    return np.interp(v, RE_V, RE_Z)


def f_pod(u, v):
    """the ground under the podium's slab (the slab is the hall's mesh): the drive's and the yards' level run in"""
    d = f_drive(u, v)
    w = d + (np.minimum(f_yard_w(u, v), POD_Z - 0.2) - d) * np.clip((v - POD[2]) / 7.0, 0.0, 1.0)
    return np.where(u < 2.0, w, d + (np.minimum(f_yard_e(u, v), POD_Z - 0.15) - d) * np.clip((u - 47.0) / 8.8, 0.0, 1.0))


def f_mid(u, v):
    z = np.interp(u, MID_U, MID_Z)
    r = f_ramp_w(u, v)                                   # (the west ramp comes up into it)
    return np.where((u < -15.0) & (v < 27.1), r + (z - r) * np.clip((u + 19.0) / 4.0, 0.0, 1.0), z)


def f_bank(u, v):
    return BANK_Z + 0.0 * u


def f_up(u, v):
    return np.interp(v, UP_VS, UP_Z)


def _zones():
    """[(name, outline, height)] in the order a node is given its zone"""
    pod = unary_union([rect(POD[0], POD[1], POD[2], 6.1), rect(POD[0], 0.0, 6.1, WALL_V), rect(L, POD[1], 6.1, WALL_V)])
    ramp_e = rect(RAMP_E, EAST, DRIVE_V, BANK_E[2])
    bank = rect(EAST, BANK_E[0], BANK_E[1], BANK_E[2])
    mid = unary_union([rect(RAMP_W, RAMP_E, WALL_V, UP_V), rect(RAMP_E, EAST + 4.5, BANK_E[2], UP_V),
                       rect(WEST, RAMP_W, 27.1, UP_V), rect(0.0, L, 6.1, WALL_V)])
    return [('pod', pod, f_pod),
            ('drive', rect(WEST, EAST, DRIVE_V, POD[2]).difference(ramp_e), f_drive),
            ('walk', rect(WEST, EAST, WALK_V[0], WALK_V[1]), f_walk),
            ('yard_w', rect(RAMP_W, POD[0], POD[2], WALL_V), f_yard_w),
            ('ramp_w', rect(WEST, RAMP_W, POD[2], 27.1), f_ramp_w),
            ('yard_e', rect(POD[1], RAMP_E, POD[2], WALL_V), f_yard_e),
            ('ramp_e', ramp_e, f_ramp_e),
            ('bank', bank, f_bank),
            ('mid', mid, f_mid),
            ('up', rect(UP[0], UP[1], UP_V, UP[2]), f_up)]


ZONES = _zones()
REGION = unary_union([p for _, p, _ in ZONES] + [rect(WEST, EAST, WALK_V[1], DRIVE_V)])
# a zone's nodes go down in a cell where one of these stands under it (a wall between the two)
LOWER = dict(mid=('pod', 'yard_w', 'yard_e'), up=('mid',), ramp_e=('yard_e',), bank=('ramp_e', 'yard_e'))
# (the west ramp too: a node of the road behind taken down to the yard pulls the ramp's top off its level.  The yards
# and the podium are the levels the nodes go down to, and need none)
DECKS = ('ramp_w', 'ramp_e', 'bank', 'mid', 'up')
# the walls (the low side to the right of each line as it runs): [(u, v), ...], the zone over it, the zone under it
WALLS = [([(RAMP_W, WALL_V), (0.0, WALL_V), (0.0, W)], 'mid', 'yard_w'),
         ([(L, W), (L, WALL_V), (RAMP_E, WALL_V)], 'mid', 'yard_e'),
         ([(RAMP_E, WALL_V), (RAMP_E, -6.0)], 'ramp_e', 'yard_e'),
         ([(EAST, BANK_E[1]), (EAST, BANK_E[2])], 'bank', 'ramp_e'),
         ([(UP[0], UP_V), (S(9.0, 40.3)[0], UP_V)], 'up', 'mid'),
         ([(S(37.1, 40.3)[0], UP_V), (UP[1], UP_V)], 'up', 'mid')]
PARAPET = 0.9
# the planted beds on the podium (kerbed, clipped shrubs): the two along its front kerb either side of the porch's
# flight, one along each end
BEDS = ((5.0, 21.0, -7.1, -4.5), (31.8, 56.0, -7.1, -4.5), (POD[0] + 0.1, -2.8, -3.0, WALL_V - 0.6), (55.8, POD[1] - 0.1, -3.0, WALL_V - 0.6))


def zone_poly(name):
    return next(p for n, p, _ in ZONES if n == name)


def zone_f(name):
    return next(f for n, _, f in ZONES if n == name)


def grade(Hn, X, Y, FIXED, keep, fill):
    """The ground round the hall on the scans' levels (ZONES), over the nodes no other hall's foot (keep) or earlier
    rule (FIXED) holds; between the zones and RING m round them eased (fill: harmonic_fill).  Then, in every cell a
    wall crosses, the nodes of the zone over it go down to the level of the zone under it (LOWER), so that the wall's
    foot stands on level ground; decks() carries the high side over those cells.  Returns the nodes set (to be FIXED),
    the nodes taken down and a summary."""
    H0 = Hn.copy()
    T = datum.tilt(X, Y)
    U, V = uv(X, Y)
    near = (U > WEST - 30.0) & (U < BANK_E[0] + 30.0) & (V > WALK_V[0] - 30.0) & (V < UP[2] + 30.0)
    zone = np.full(X.shape, -1)
    Sf = np.full(X.shape, np.nan)
    for k, (name, poly, f) in enumerate(ZONES):
        m = near & (zone < 0) & shapely.contains_xy(poly, X, Y)
        zone[m] = k
        Sf[m] = f(U[m], V[m])
    took = (zone >= 0) & ~keep & ~FIXED
    Hn[took] = (Sf + T)[took]
    ring = near & shapely.contains_xy(REGION.buffer(RING), X, Y) & (zone < 0) & ~keep & ~FIXED
    if ring.any():
        fill(ring)
    names = [n for n, _, _ in ZONES]
    zl = np.full(X.shape, np.inf)
    jj, ii = np.nonzero(near[:-1, :-1])
    for j, i in zip(jj, ii):
        nodes = [(j, i), (j, i + 1), (j + 1, i), (j + 1, i + 1)]
        zs = {names[zone[n]] for n in nodes if zone[n] >= 0}
        if len(zs) < 2:
            continue
        for n in nodes:
            lows = [z for z in LOWER.get(names[zone[n]], ()) if z in zs] if zone[n] >= 0 else []
            if lows:
                c = min(float(zone_f(z)(U[n], V[n])) for z in lows)
                if Sf[n] - c > 0.35:
                    zl[n] = min(zl[n], c)
    low = np.isfinite(zl) & took
    Hn[low] = (zl + T)[low]
    d = Hn - H0
    return took | ring, low, dict(nodes=int(took.sum()), ring=int(ring.sum()), low=int(low.sum()),
                                  held=int(((zone >= 0) & (keep | FIXED)).sum()),
                                  stuck=int((np.isfinite(zl) & ~took).sum()),
                                  moved=(int((np.abs(d) > 0.05).sum()), round(float(d.min()), 2), round(float(d.max()), 2)))


def decks(gx, step, low):
    """the decks over the cells with a node taken down: {zone: (cells, outline, height (x, y) on the working datum)},
    each the zone's own level over its part of those cells, not under the hall"""
    cells = {(int(j), int(i)) for j, i in zip(*np.nonzero(low[:-1, :-1] | low[1:, :-1] | low[:-1, 1:] | low[1:, 1:]))}
    box = lambda c: shapely.geometry.box(gx[c[1]], gx[c[0]], gx[c[1]] + step, gx[c[0]] + step)
    h = hall().buffer(0.02)
    out = {}
    for name in DECKS:
        zp = zone_poly(name).difference(h)
        cs = {c for c in cells if box(c).intersection(zp).area > 1e-3}
        if not cs:
            continue
        poly = unary_union([box(c) for c in cs]).intersection(zp)
        poly = unary_union([g for g in getattr(poly, 'geoms', [poly]) if g.geom_type == 'Polygon' and g.area > 0.02])
        f = zone_f(name)

        def hf(x, y, f=f):
            u, v = uv(x, y)
            return float(f(u, v)) + float(datum.tilt(x, y))
        out[name] = (cs, poly, hf)
    return out


# the bank before the drive (reference/고증/3.28 「앞 비탈과 세 계단」): the sidewalk to v -17.9, the planted bank up to the
# bed's rim at v -15.2 (at the drive's level), the bed and the drive on to the podium's kerb.  On the 5 m grid the
# sidewalk ran on to v -16.5 and the ground came up to the drive's level only at v -10.5 (its outer 3 m a slope): a deck
# carries the section, eased into the ground at its four sides.  Where the bed breaks (GAPS) a flight of steps runs from
# the sidewalk up to the drive between two cheeks (the deck has a hole there)
FRONT = (WEST, RAMP_E, WALK_V[1], POD[2])              # u0, u1, v0 (the sidewalk's back), v1
FRONT_EASE = (2.0, 3.0)                                # m: before the podium's kerb / the yards, at the two ends
GAPS = ((5.0, 7.8), (23.0, 30.0), (39.0, 42.0))         # the bed's three breaks (u)
FLIGHT_V = (WALK_V[1], DRIVE_V + 1.6)                    # the flights' foot (the sidewalk's back) and head (the drive's edge)
FLIGHT = dict(kw=0.4, ck=0.45, rise=0.17, head_t=0.1, foot_t=0.05)


def front_cut():
    """what the sidewalk deck (sswalk97.grade) leaves to the deck before the drive"""
    return rect(*FRONT)


def f_front(u, v, w=None):
    """the bank's section (해발): the sidewalk (w: its level at its back, or the table's), the bank eased at its foot and
    at its top, the bed and the drive level"""
    w, d = (f_walk(u, v) if w is None else w), f_drive(u, v)
    t = np.clip((v - WALK_V[1]) / (DRIVE_V - WALK_V[1]), 0.0, 1.0)
    e = 0.2
    s = np.where(t < e, t * t / (2 * e * (1 - e)),
                 np.where(t > 1 - e, 1 - (1 - t) ** 2 / (2 * e * (1 - e)), (t - e / 2) / (1 - e)))
    return w + (d - w) * s


def flight_rect(g):
    return rect(g[0], g[1], FLIGHT_V[0], FLIGHT_V[1])


def front_deck(gx, step, ground, edge):
    """the deck over the bank and the drive before the front: (cells, outline, height (x, y) on the working datum).
    ground(x, y): the grid's own ground (working datum), which the deck never goes under; edge(x, y): the surface its
    ends and its side at the podium's kerb ease into (the sidewalk deck's or the ground)"""
    poly = rect(*FRONT).difference(hall().buffer(0.02)).difference(unary_union([flight_rect(g) for g in GAPS]))
    x0, y0, x1, y1 = poly.bounds
    ii = range(max(0, int(np.searchsorted(gx, x0)) - 1), min(len(gx) - 1, int(np.searchsorted(gx, x1)) + 1))
    jj = range(max(0, int(np.searchsorted(gx, y0)) - 1), min(len(gx) - 1, int(np.searchsorted(gx, y1)) + 1))
    cells = {(j, i) for j in jj for i in ii
             if shapely.geometry.box(gx[i], gx[j], gx[i] + step, gx[j] + step).intersection(poly).area > 1e-3}
    eb, ec = FRONT_EASE

    def hf(x, y):
        u, v = uv(x, y)
        k = min(1.0, max(0.0, (FRONT[3] - v) / eb), max(0.0, (u - FRONT[0]) / ec), max(0.0, (FRONT[1] - u) / ec))
        bx, by = XY(float(u), WALK_V[1])                 # (the bank's foot: the sidewalk deck's surface at its back)
        w = float(edge(bx, by)) - float(datum.tilt(bx, by))
        t = float(f_front(u, v, w)) + float(datum.tilt(x, y))
        if k < 1.0:
            t = t * k + float(edge(x, y)) * (1.0 - k)
        return max(t, float(ground(x, y)))
    return cells, poly, hf


def flights(hf):
    """the three flights (campus.json alumni_flights, as yj_bank_stair: blender/landmarks/kit.py bank_flight), on the deck's
    heights hf (working datum; the deck stands 2.5 cm over them): the head at the drive's edge, the foot at the sidewalk's back,
    the risers at `nose` (distances down the line from the head, `rise` each), and `ctop`, the bank's height along the
    cheeks every 0.5 m down the line (over the head), which the cheeks' copings do not go under"""
    out = []
    L = FLIGHT_V[1] - FLIGHT_V[0]
    for g0, g1 in GAPS:
        uc = (g0 + g1) / 2
        head, foot = XY(uc, FLIGHT_V[1]), XY(uc, FLIGHT_V[0])
        z0, zf = hf(*head) + 0.025, hf(*foot) + 0.025
        n = max(4, int(round((z0 - zf) / FLIGHT['rise'])))
        run = L - FLIGHT['head_t'] - FLIGHT['foot_t']
        ts = np.arange(0.0, L + 1e-6, 0.5)
        ctop = [round(max(hf(*XY(g0, FLIGHT_V[1] - t)), hf(*XY(g1, FLIGHT_V[1] - t))) + 0.025 - z0, 3) for t in ts]
        out.append(dict(top=[round(c, 3) for c in head], foot=[round(c, 3) for c in foot], w=round(g1 - g0 - 2 * FLIGHT['kw'], 2),
                        kw=FLIGHT['kw'], ck=FLIGHT['ck'], z0=round(z0, 3), rise=round((z0 - zf) / n, 4),
                        nose=[round(FLIGHT['head_t'] + run * k / (n - 1), 3) for k in range(n)], ctop=ctop))
    return out


def plan_round():
    """what blender/landmarks/med_east.py alumni draws round the hall: the podium (its slab's outline in pieces, its flight on the
    porch's axis, its planted beds), the walls (the line, the top and the foot along it).  Heights over the floor"""
    t = TOWER
    pod = [[POD[0], t['u0'], POD[2], 0.0], [t['u0'], t['u1'], POD[2], -t['front']], [t['u1'], POD[1], POD[2], 0.0],
           [POD[0], 0.0, 0.0, WALL_V], [L, POD[1], 0.0, WALL_V]]
    walls = []
    for pts, hi, lo in WALLS:
        fh, fl = zone_f(hi), zone_f(lo)
        ps, top, foot = [], [], []
        for (a, b) in zip(pts, pts[1:]):
            n = max(1, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5)))
            for k in range(n + (1 if b is pts[-1] else 0)):
                u, v = a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n
                ps.append([round(u, 2), round(v, 2)])
                zh, zl = float(fh(u, v)), float(fl(u, v))
                top.append(round(max(zh, zl) + PARAPET - FLOOR, 3))
                foot.append(round(min(zh, zl) - 1.0 - FLOOR, 3))
        walls.append(dict(pts=ps, top=top, foot=foot))
    return dict(pod=pod, pod_z=round(POD_Z - FLOOR, 3), beds=[list(q) for q in BEDS],
                steps=dict(u0=t['u0'] + 0.3, u1=t['u1'] - 0.3, v0=POD[2], n=8, tread=0.3,
                           foot=round(float(f_drive((t['u0'] + t['u1']) / 2, POD[2])) - FLOOR, 3)),
                walls=walls)


def wall_lines():
    """the walls' lines on the campus (no kerb along them: the wall is the lawn's edge)"""
    return [shapely.LineString([XY(*p) for p in pts]) for pts, _, _ in WALLS]


def guards():
    """invisible walking guards (campus.json colliders) along the walls (drops of 1 - 4.5 m) and round the podium's beds"""
    out = []
    for pts, hi, lo in WALLS:
        ln = shapely.LineString([XY(*p) for p in pts])
        g = ln.buffer(0.25, cap_style='flat', join_style='mitre')
        out.append([[round(x, 3), round(y, 3)] for x, y in list(g.exterior.coords)[:-1]])
    out += [[[round(c, 3) for c in XY(u, v)] for u, v in ((a, c_), (b, c_), (b, d), (a, d))] for a, b, c_, d in BEDS]    # (the beds)
    # (the podium's south-west corner, 2.3 - 2.7 m over the drive and the yard, where no bed stands at its edge)
    for a, b in (((POD[0], POD[2]), (BEDS[0][0], POD[2])), ((POD[0], POD[2]), (POD[0], BEDS[2][2]))):
        g = shapely.LineString([XY(*a), XY(*b)]).buffer(0.2, cap_style='square')
        out.append([[round(x, 3), round(y, 3)] for x, y in list(g.exterior.coords)[:-1]])
    return out


# the paving on the game's map (late): what is wiped to lawn (the planted strips and banks), the asphalt, the pavers
def paint():
    """(lawn, asphalt, pavers): the whole of it wiped to lawn first, then the drive, the ramps, the yards, the road
    behind the block with its stall rows and the stalls and the road of the level round the hall behind; the sidewalk,
    the walk along the wall's top behind the block and the three ways down the bank"""
    h = hall()
    asph = [rect(WEST, EAST, DRIVE_V + 1.6, POD[2]), rect(WEST, POD[0], POD[2], WALL_V), rect(WEST, RAMP_W, WALL_V, 27.1),
            rect(POD[1], EAST, POD[2], BANK_E[2]), rect(WEST, EAST + 4.5, WALL_V + 2.0, UP_V - 0.6).difference(h.buffer(0.5)),
            rect(UP[0], UP[1], 43.6, UP[2]).difference(h.buffer(0.5))]
    pav = [rect(WEST, EAST, WALK_V[0], WALK_V[1]), rect(RAMP_W, RAMP_E, WALL_V, WALL_V + 2.0).difference(h.buffer(0.5))] + \
        [rect(a, b, WALK_V[1], DRIVE_V + 1.6) for a, b in ((5.0, 7.8), (23.0, 30.0), (39.0, 42.0))]
    return [REGION.difference(h)], asph, pav


# the two stall rows at the block's ends (the scans: lined; the west one nine stalls with five cars, the east one eight
# with a car at its south end): [(name, u0, u1, v0, pitch, n, heading of a car nose-in)], cars (stall, size)
ROWS = (('동문회관 남서쪽', -19.5, -15.0, -8.3, 2.44, 9, 0.0, ((0, 'm'), (2, 'm'), (3, 's'), (5, 'm'), (8, 'v'))),
        ('동문회관 북동쪽', 64.0, 68.8, -6.3, 2.36, 7, 180.0, ((0, 'm'), (4, 's'))))


def parking():
    """[(name, paint, stalls [(x, y, heading rad)], lines [[x0, y0, x1, y1]])], cars [(x, y, heading rad, size, shade)]"""
    seg = lambda u0, v0, u1, v1: [round(c, 2) for c in (*XY(u0, v0), *XY(u1, v1))]
    lots, cars = [], []
    for name, u0, u1, v0, p, n, h, cs in ROWS:
        ln = [seg(u0, v0 + p * k, u1, v0 + p * k) for k in range(n + 1)]
        ln.append(seg(u0 if h else u1, v0, u0 if h else u1, v0 + p * n))
        st = [(*XY((u0 + u1) / 2, v0 + p * (k + 0.5)), math.radians(ANG + h)) for k in range(n)]
        lots.append((name, 'white', st, ln))
        cars += [(*st[k][:2], st[k][2], sz, None) for k, sz in cs]
    return lots, cars


LOOP = [(L + 15.9, -11.0), (L + 18.8, -3.0), (L + 18.8, 18.0), (L + 16.0, 26.4), (L - 9.0, 26.4)], \
       [(L + 15.9, -11.0), (-21.0, -11.0), (-23.0, -8.0), (-23.0, 22.0), (-20.0, 26.4), (7.5, 26.4)]


def repath(paths):
    """OSM's loop round the block (a service road through where the low roofs between the block and the hall stand)
    follows the 1997 drive: the drive before the front, the two ramps, the road behind the block up to the low roofs
    from either side.  The entry keeps its place in the list; the east half goes in at the list's end.  Returns the
    entries added"""
    new = []
    for p in list(paths):
        pts = [tuple(q[:2]) for q in p['pts']]
        if p.get('kind') != 'service' or (444.9, -123.2) not in pts or len(pts) != 10 or pts[0] != pts[-1]:
            continue
        p['pts'] = [[444.9, -123.2]] + [[round(c, 1) for c in XY(*q)] for q in LOOP[1]]
        new.append(dict(kind='service', w=p['w'], pts=[[444.9, -123.2]] + [[round(c, 1) for c in XY(*q)] for q in LOOP[0]]))
    paths += new
    return new


def move_off(trees, shrubs, props):
    """Trees on the hall, the podium, the asphalt and the walls step aside, each in its place in the list (the web picks
    each tree's model by it), to the nearest ground beside them; shrubs and props there go.  Returns how many shrubs
    and props went and the trees moved"""
    _, asph, pav = paint()
    zone = unary_union([hall().buffer(1.5), zone_poly('pod').buffer(0.5)] + [a.buffer(0.3) for a in asph] + [p.buffer(0.2) for p in pav] +
                       [shapely.LineString([XY(*q) for q in pts]).buffer(1.0) for pts, _, _ in WALLS])
    block = zone.buffer(1.2)
    edge = unary_union([g.exterior for g in (block.geoms if hasattr(block, 'geoms') else [block])])
    n0 = (len(shrubs), len(props))
    shrubs[:] = [s for s in shrubs if not zone.contains(Point(s[1], s[2]))]
    props[:] = [p for p in props if not zone.contains(Point(p[1], p[2]))]
    moved = []
    for t in trees:
        q = Point(t[1], t[2])
        if zone.contains(q):
            q = shapely.ops.nearest_points(edge, q)[0]
            moved.append((t[0], t[1], t[2], round(q.x, 2), round(q.y, 2)))
            t[1], t[2] = round(q.x, 2), round(q.y, 2)
    return n0[0] - len(shrubs), n0[1] - len(props), moved



if __name__ == '__main__':
    import json
    import sys
    p = plan()
    if len(sys.argv) > 1:
        p['floor'] = FLOOR
        json.dump(p, open(sys.argv[1], 'w'))
    print(json.dumps(p)[:600])
    print('outline', outline())
