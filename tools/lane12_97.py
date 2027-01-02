"""Four houses on 연세로12길 round 만화공화국's (tools/back97.py MANHWA97), each of its own shape: the two opposite it, the
low one west of it and the five-storey one against its east side (reference/고증/4.10.14.2).  blender/lane12.py draws them; place() puts them among the town's blocks.

Outlines and heights: the scans of 1997-07-28 (26/16 · 27/17) with those of 1996, 1998 and 1999 (rays met, each corner
within 0.05 - 0.45 m).  Windows: the walls' planes in the same scans, and for the two houses' south fronts, which the
scans hardly see, the Kakao roadview of 2008-11-12 (2104099 · 2104101, its camera fitted on the corners above).
Everything in campus m (x east, y north), heights over the SEA; outlines counter-clockwise."""
import math

# the town's houses these stand for (gone, their draws kept): (x, y); those of HOUSES, of LATE
GONE = [(15.51, -548.99), (28.77, -546.01), (-1.3, -562.6)]
GONE_LATE = [(28.3, -563.95)]

# the wedge opposite 만화공화국: three storeys, its front on the lane, the stair's head over its west end
WEDGE97 = dict(
    kind='wedge97', name='12길 북쪽 세모 집', front=(0, 1), top=30.45, deck=29.9,
    outline=[(14.85, -550.47), (23.5, -549.91), (23.48, -548.77), (15.16, -545.6), (12.94, -549.4)],
    back=(0.0, 8.0, 1.4, 30.1),                 # a strip along the north wall: m from its east end, how deep, its roof
    head=[(14.85, -550.47), (16.59, -547.75), (14.46, -546.73), (12.94, -549.4)], head_top=32.0,
    # the front, m from its west end
    top_win=dict(at=[1.2, 2.55, 3.7, 5.15, 6.35, 7.75], w=0.62, z=(27.95, 28.95)),
    mid_win=dict(at=[(1.0, 3.0), (3.3, 5.6), (5.85, 8.1)], z=(25.05, 26.6)),
    door=(1.0, 2.9),
    strip=(1.05, 1.85, 23.9, 31.0),             # the south-west corner's upright glass: m from its north end, z0, z1
    panel=(0.7, 3.95, 26.3, 29.15), panel_win=(1.85, 3.05, 27.35, 28.95),     # the west wall's light panel, its window
    solids=[((12.7, 16.6), (-550.3, -546.6)), ((16.6, 19.0), (-550.3, -545.4)), ((19.0, 21.4), (-550.15, -546.4)), ((21.4, 23.5), (-550.0, -547.3))],
)

# the brick house east of it: two wings of four storeys either side of a stair, whose head is a storey higher
BRICK97 = dict(
    kind='brick97', name='12길 북쪽 벽돌집', front=(0, 1), top=34.43, deck=33.9,
    outline=[(25.88, -549.3), (38.12, -548.6), (39.39, -541.22), (31.0, -541.45), (25.43, -542.04)],
    core=(5.62, 8.37, 7.35), core_top=36.0, cap=0.4,        # the stair's head: m along the front, how deep; its slab out
    glass=(6.35, 7.3, 28.3, 35.7, 0.35),                    # the stair's glass bay: m along, z0, z1, how far out
    # the bay windows of the two upper storeys: (m along at the wall, at the glass), z: slab under, glass, slab over
    bays=[(0.8, 2.9, 1.1, 2.6), (3.55, 5.05, 3.8, 4.8), (8.85, 11.4, 9.15, 11.1)], bay_out=0.45,
    bay_z=[(28.75, 28.95, 30.1), (31.5, 31.7, 32.95)],
    mid_win=dict(at=[(0.3, 2.2), (2.55, 4.75), (8.8, 11.2)], z=(25.95, 27.45)),
    band=(24.05, 25.05), stair=(5.7, 8.3),
    west_win=[(1.2, 3.9, 32.0, 33.1), (1.6, 3.0, 28.9, 30.0)],
    tanks=[(31.9, -543.1), (33.5, -542.95), (32.5, -545.5)], tank=(0.66, 36.75, 38.2),
    solids=[((25.6, 31.3), (-549.2, -542.0)), ((31.3, 38.7), (-549.0, -541.4))],
)

# the one-storey house west of 만화공화국's slanted wall: two wide openings under a board from end to end
LOW97 = dict(
    kind='low97', name='12길 남쪽 단층집', front=(2, 3), top=24.9, deck=24.35,
    outline=[(-4.29, -565.15), (2.36, -567.82), (5.55, -558.6), (-3.04, -559.05)],
    openings=[(0.45, 4.1), (4.5, 8.3)], band=(23.5, 24.85),      # m from the front's east end
    solids=[((-4.1, 3.3), (-566.6, -563.0)), ((-3.5, 4.9), (-563.0, -558.85))],
)

# the five-storey house east of 만화공화국's (back97's L3): windows from end to end between small ones, the stair's head over
# its north-west corner, its first floor standing out over a bay open to the lane at either end.  m along the front from
# its EAST end, along the other walls from the left as seen from outside
STONE97 = dict(
    kind='stone97', name='만화공화국 동쪽 5층집', front=(2, 3), top=38.03, deck=37.1,
    outline=[(23.5, -568.38), (34.56, -567.72), (34.12, -558.75), (22.92, -559.16)],
    head=[(23.24, -564.28), (26.62, -564.11), (26.56, -562.61), (25.73, -562.64), (25.67, -559.06), (22.92, -559.16)], head_top=40.15,
    floors=[28.05, 31.05, 34.05],                           # the walls' seams between the storeys' windows
    wide=(2.26, 8.43), wide_z=[(25.3, 27.0), (29.05, 30.25), (32.05, 33.25), (35.05, 36.2)],        # four lights each
    east=(0.71, 1.53), east_z=[(26.1, 27.15), (29.0, 30.2), (31.95, 33.2), (34.95, 36.15)],
    west=(9.43, 10.26), west_z=[(25.5, 26.8), (28.55, 29.85), (31.55, 32.85), (34.55, 35.85), (37.55, 38.7)],     # (the stair's)
    bays=(1.7, 9.3),                                        # the ground floor's walls: what is beyond them is open
    fascia=(1.5, 7.2, 24.25, 25.12), canopy=(7.28, 10.23, 24.6, 25.1, 1.28),      # z0, z1, how far out
    # the other walls of the fifth floor, the same on the floors under it, 3 m apart: (m along, m, z0, z1, lights)
    wall_w=[(4.25, 4.75, 35.1, 36.4, 1), (5.85, 6.35, 36.0, 36.6, 1), (7.1, 8.5, 35.3, 36.5, 2)], head_w=(4.25, 4.75, 38.1, 39.5),
    wall_e=[(0.95, 3.25, 35.05, 36.3, 3), (4.35, 4.85, 35.8, 36.35, 1), (5.55, 7.85, 35.05, 36.3, 3)],
    wall_s=[(3.35, 6.35, 35.1, 36.4, 4), (7.75, 9.2, 35.1, 36.4, 2)],
    stone=0.9,                                              # the front's stone goes round the corners so far, then tiles
    tanks=[(24.69, -561.45, 0.9, 40.4, 41.95), (29.5, -566.6, 0.9, 37.2, 38.3), (31.33, -566.65, 0.9, 37.2, 38.3)],
    tank_box=((23.47, 25.05), (-563.85, -562.76), 40.15, 41.15), ducts=[(33.1, -567.25, 38.9), (34.25, -567.2, 39.6)],
    solids=[((23.1, 28.5), (-568.25, -559.1)), ((28.5, 34.4), (-568.0, -558.9))],
)
HOUSES = [WEDGE97, BRICK97, LOW97]
LATE = [STONE97]            # (after 성산로22길's blocks: the looks of those drawn from the town's stream stay as they were)


def place(blocks, ground, up, houses=HOUSES, gone=GONE):
    """the houses as `sites` (blender/town.py landmarks()), their solids at the end of blocks: boxes for what is solid
    and high, drawn by nobody (`blocks` of the site).  up = datum.up"""
    for x, y in gone:
        b = next(b for b in blocks if b[6] > 0 and math.hypot(b[0] - x, b[1] - y) < 0.2)
        b[6] = -b[6]
    sites = []
    for h in houses:
        o = h['outline']
        cx, cy = (sum(p[k] for p in o) / len(o) for k in (0, 1))
        a, b = (o[i] for i in h['front'])
        L = math.dist(a, b)
        n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L)
        walk = [ground(a[0] + (b[0] - a[0]) * t + n[0] * 0.6, a[1] + (b[1] - a[1]) * t + n[1] * 0.6) for t in (0.1, 0.3, 0.5, 0.7, 0.9)]
        lo = min(ground(*p) for p in o)
        base = max(walk) + 0.02
        sea = base - up(cx, cy, 0.0)
        ids = []
        for (x0, x1), (y0, y1) in h['solids']:
            ids.append(len(blocks))
            blocks.append([round((x0 + x1) / 2, 2), round((y0 + y1) / 2, 2), round(x1 - x0, 2), round(y1 - y0, 2), 0.0,
                           round(base - 0.3, 2), 1, 2, 3, 0, 0, 0, round(h['top'] - sea, 3), 1])
        d = {k: v for k, v in h.items() if k not in ('outline', 'top', 'solids')}
        sites.append(dict(d, blocks=ids, base=round(base, 2), top=round(up(cx, cy, h['top']), 2), foot=round(lo - 0.3, 2),
                          sea=round(sea, 3), outline=[[round(p[0], 2), round(p[1], 2)] for p in o]))
        print('  %s: floor %.2f over the sea' % (h['name'], sea))
    return sites
