"""제3공학관 남쪽의 계단과 그 양쪽 (reference/고증/3.8.4 「제3공학관 남쪽의 계단」).

1997년 7월 스캔(26/16 · 26/15)과 1998년 10월 · 1999년 5월 스캔에서, 건물 남쪽 문 앞은 북쪽 마당과 같은 해발 36.0 m이고 거기서 폭 16 m의
계단이 계단참 셋을 거쳐 33.0 m까지 내려간다. 1997년 7월에는 그 남쪽 끝(v −64.3)이 아직 끊겨 있어, 계단참을 가로지른 가림막의 트인 데로
맨땅까지 널길을 놓았다(그 아래 두 비탈은 1999년 사진에만 있음). 계단 양쪽은 층진 화단, 그 바깥은 동쪽이 타일 바닥의 낮은 마당, 서쪽이 담을 두른
낮은 잔디와 깊은 마당이다. 바닥이 둘레보다 2 ~ 5 m 낮고 벽이 곧아 engyard97 과 같은 꼴로 만든다: 닿는 칸의 마디를 내리고 판과 면으로 덮는다.

틀은 eng97 의 (u, v), 높이는 해발.

    eng3south97.grade(Hn, X, Y, halls, taken)   # 마디를 내리고, 판과 칸을 돌려준다 (engyard97.lay)
    eng3south97.walls()                  # [재질, 네 점], 걷는 면, 막을 곳
    eng3south97.paint() · edges()        # 땅 칠, 연석을 그리지 않을 곳
"""
import math

import numpy as np
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

import datum
import eng97
import engyard97 as ey
from engyard97 import CAP, CONC, WHITE, _keep, _xy

TREAD = 'granite_light'
U0, U1 = -92.15, -76.15                     # the flight, between the planters' walls
HALL_V = -39.0                              # (under the hall: its faces cut what runs there)
DOOR_Z, LAND_A, LAND_B, LAND_C = 36.0, 35.35, 34.15, 33.0
# the flights: v of the first riser and of the last, heights, risers (the risers are not to be counted in the scans)
FLIGHTS = [(-47.6, -48.6, DOOR_Z, LAND_A, 4), (-54.2, -56.0, LAND_A, LAND_B, 8), (-59.25, -61.1, LAND_B, LAND_C, 8)]
END_V = -64.3                               # where it broke off in July 1997
YARD_Z = 31.5
HOARD_V, HOARD_TOP = -62.8, 35.0            # the sheets across the lowest landing, open at the planks
PLANK = (-84.3, -82.6, -71.6)               # the planks down to the bare yard: u0, u1, the foot's v
GARDEN, DEEP = 29.2, 28.0                   # the walled lawn; the courts either side (the west one's floor is not to be read: as the east's)
PASS = 31.0                                 # the tiled way along the hall's face west of the flight
WALL_LINE = [(-121.8, HALL_V), (-121.8, -50.0), (-103.2, -64.35), (-92.3, -64.35)]      # the wall round the west side, its middle
UNDER = 0.06                                # (the decks under the flight's own paving)
REACH = 1.9                                 # (a deck's triangle: the diagonal of build_campus.py dwb_deck's 1.25 m squares, and a little)
R_STEPS = box(U0 - 2.4, END_V, U1 + 2.35, HALL_V)          # (its edges inside the planters' walls)
R_COURT = box(-73.8, -61.1, -67.5, -43.6)
R_CNORTH = box(-73.8, -43.6, -65.3, HALL_V)
R_DEEP = unary_union([box(-99.3, -61.1, U0 - 2.3, -45.5), box(-121.8, -47.1, -99.3, -45.5)])
R_PASS = box(-121.8, -45.5, U0 - 2.3, HALL_V)
R_GARDEN = Polygon([(-121.8, -47.1), (-121.8, -50.0), (-103.2, -64.35), (U0 - 2.3, -64.35), (U0 - 2.3, -61.1), (-99.3, -61.1), (-99.3, -47.1)])


def steps_z(v):
    """the flight's ground at v: level, and under each flight down a riser below the line of its nosings"""
    z = DOOR_Z
    for a, b, za, zb, n in FLIGHTS:
        r = (za - zb) / n
        t = (a - b) / (n - 1)
        if v <= b - t:
            z = zb
        elif v < a:
            return za - r - UNDER - (za - r - zb) * (a - v) / (a - b + t)
    return z - UNDER


def deck_z(v):
    """the deck under the flight, all of it paved over: the lowest the flight comes within a triangle's reach, or the deck's
    triangles cut the landings' edges"""
    return min(steps_z(v + d) for d in np.linspace(-REACH, REACH, 9))


def regions():
    """[(name, outline in (u, v))]: the first that holds a place has it"""
    R = [('s3_steps', R_STEPS), ('s3_court', R_COURT), ('s3_cnorth', R_CNORTH), ('s3_deep', R_DEEP), ('s3_pass', R_PASS), ('s3_garden', R_GARDEN)]
    done, out = [], []
    for n, g in R:
        out.append((n, g.difference(unary_union(done)) if done else g))
        done.append(g)
    return out + [('s3_yard', box(-150.0, -84.0, -44.0, HALL_V).union(box(-150.0, HALL_V, -100.0, -25.0)).difference(unary_union(done)))]


def grade(Hn, X, Y, halls, taken, step=5.0, half=800.0):
    """taken: where eng97's deck over the bench's wall lies already (deck_parts), over nodes it pulled down"""
    hb = unary_union([h.buffer(0) for h in halls])
    at = lambda z: (lambda x, y: np.full(np.shape(x), float(z)))
    hs = dict(s3_court=at(DEEP), s3_cnorth=at(eng97.S3_DECK_Z), s3_deep=at(DEEP), s3_pass=at(PASS), s3_garden=at(GARDEN))
    hs['s3_steps'] = lambda x, y: np.vectorize(deck_z, otypes=[float])(eng97.uv(x, y)[1])
    H0 = Hn.copy()
    old = lambda x, y: ey._old(H0, x, y) - datum.tilt(x, y)
    hs['s3_yard'] = lambda x, y: np.where(eng97.uv(x, y)[0] < -122.3, old(x, y), eng97.s3_z(*eng97.uv(x, y)))       # (west of the hall: the drive as it is)
    regs = [(n, _keep(_xy(g).difference(hb.buffer(0.02)))) for n, g in regions()]
    lv = dict(s3_steps=DEEP, s3_court=DEEP, s3_cnorth=eng97.S3_DECK_Z, s3_deep=DEEP, s3_pass=PASS, s3_garden=GARDEN)
    # (the steps' own cells go down as well, to the courts' floor: the web dirties a wall's foot where the grid stands)
    # (south of v -66 the nodes stay: the yard's own, and those down at the bench behind its wall, under eng97's deck)
    U, V = eng97.uv(X, Y)
    cells, decks, info = ey.lay(Hn, X, Y, hb, regs, hs, [(g, lv[n]) for n, g in regs if n in lv], (U < -48.0) & (V > -66.0), V < -66.0)
    # (beside that deck these end at its edge, at their own height: two decks over one another shadowed each other in triangles, and an
    # edge shared with a cell that is not a deck's takes the ground's height, here the pulled nodes')
    near = {(j + a, i + b) for j, i in cells for a in (-1, 0, 1) for b in (-1, 0, 1)}
    cells |= {(j, i) for j, i in near if box(-half + i * step, -half + j * step, -half + (i + 1) * step, -half + (j + 1) * step).intersection(taken).area > 0.05}
    # (and the yard's own cells at whose corners the grid's normals lean to a pulled node, this deck's or that one's: they showed darker)
    surf = Hn - datum.tilt(X, Y)
    gy, gx = np.gradient(surf, step)
    lean, same = np.hypot(gx, gy) > 0.15, np.abs(surf - eng97.s3_z(U, V)) < 0.06
    yard = regs[-1][1].difference(taken)
    north = _xy(box(-150.0, -76.0, -44.0, HALL_V))          # (the yard's side of the wall over the bench)
    more = []
    for j, i in zip(*np.nonzero((U > -125.0) & (U < -46.0) & (V > -80.0) & (V < -40.0))):
        b = box(-half + i * step, -half + j * step, -half + (i + 1) * step, -half + (j + 1) * step)
        if not lean[j:j + 2, i:i + 2].any() or b.intersection(yard).area < 0.05:
            continue
        if b.intersection(taken).area > 0.05:               # (what that deck leaves of a cell)
            more.append(b.intersection(north))
        elif (j, i) not in cells and same[j:j + 2, i:i + 2].all():
            more.append(b)
        else:
            continue
        cells.add((j, i))
    more = unary_union(more).intersection(regs[-1][1])
    info['leaning'] = round(more.area, 1)
    # (a hand's breadth over that deck's edge: it lies 2.5 cm lower there, and the gap showed as a dark line)
    rest = taken.buffer(-0.12)
    # (the yard's as the grid ran before its nodes went down, or, in the cells eng97 had pulled down, its profile; never under the grid's own
    # triangles: where the profile steps to the tiles' level a deck on it stood steep, and where it sagged the grid showed through, darker)
    was = np.abs(H0 - datum.tilt(X, Y) - eng97.s3_z(U, V)) < 0.06
    yh = hs['s3_yard']

    def over(x, y):
        j, i = int((y + half) // step), int((x + half) // step)
        if was[j:j + 2, i:i + 2].all():
            return _tri(H0, x, y, step, half)
        return max(float(yh(np.float64(x), np.float64(y))) + float(datum.tilt(x, y)), _tri(Hn, x, y, step, half))

    decks = [(n, p, over if n == 's3_yard' else h) for n, p, h in decks]
    decks = [(n, _keep((p.union(more) if n == 's3_yard' else p).difference(rest)), h) for n, p, h in decks]
    return cells, [d for d in decks if not d[1].is_empty], info


def _tri(H, x, y, step, half):
    """the grid at (x, y), the higher of a cell's two ways to split"""
    fx, fy = (x + half) / step, (y + half) / step
    i, j = int(math.floor(fx)), int(math.floor(fy))
    a, b = fx - i, fy - j
    p, q, r, s = H[j, i], H[j, i + 1], H[j + 1, i], H[j + 1, i + 1]
    one = p + (q - p) * a + (r - p) * b if a + b < 1 else s + (r - s) * (1 - a) + (q - s) * (1 - b)
    two = p + (q - p) * a + (s - q) * b if a > b else p + (s - r) * a + (r - p) * b
    return float(max(one, two))


def walls():
    """[재질, 네 점], 걷는 면, 막을 곳"""
    quads, walk, f, P, side, flat, ring = ey.kit()
    guards = []
    B = DEEP - ey.BOT
    block = lambda *q: guards.append(eng97.outline([(q[0], q[2]), (q[1], q[2]), (q[1], q[3]), (q[0], q[3])]))

    def wall(mat, u0, u1, v0, v1, zb, zt):
        ring(mat, u0, u1, v0, v1, f(zb), f(zt))
        flat(CAP, u0, u1, v0, v1, f(zt))

    def floor(mat, u0, u1, v0, v1, z):
        flat(mat, u0, u1, v0, v1, f(z))
        flat(None, u0, u1, v0, v1, f(z + 0.01), walk)

    def flight(axis, lo, hi, a, b, za, zb, n, mat, foot=None):
        """n risers down from a to b along the axis ('u' | 'v'), lo ~ hi across it; walked as one slope through the nosings; foot: its sides' foot"""
        t, r, sg = (b - a) / (n - 1), (za - zb) / n, 1 if b > a else -1
        q = lambda s, c: (s, c) if axis == 'u' else (c, s)
        rect = lambda s0, s1: (min(s0, s1), max(s0, s1), lo, hi) if axis == 'u' else (lo, hi, min(s0, s1), max(s0, s1))
        # (a riser is seen from below: from the side the flight goes down to)
        l, h = (hi, lo) if (axis == 'u') == (sg > 0) else (lo, hi)
        for k in range(n):
            s, z = a + t * k, za - r * k
            side(mat, q(s, l), q(s, h), f(z - r), f(z))
            if k < n - 1:
                flat(mat, *rect(s, s + t), f(z - r))
                if foot is not None:
                    for c in (lo, hi):
                        for e in ((s, s + t), (s + t, s)):
                            side(CONC, q(e[0], c), q(e[1], c), f(foot), f(z - r))
        nose = lambda s: za + 0.02 - r * (s - a) / t
        line = (lambda u, v: nose(u)) if axis == 'u' else (lambda u, v: nose(v))
        flat(None, *rect(a, b + t), line, walk)

    # the flight and its landings
    v = HALL_V
    for a, b, za, zb, n in FLIGHTS:
        floor(TREAD, U0, U1, a, v, za + 0.02)
        flight('v', U0, U1, a, b, za + 0.02, zb + 0.02, n, TREAD)
        v = b
    floor(TREAD, U0 - 2.2, U1, END_V, v - 0.0, LAND_C + 0.02)
    side(CONC, (U0 - 2.2, END_V), (U1, END_V), f(YARD_Z - 1.5), f(LAND_C + 0.02))
    # the sheets across the lowest landing and the planks through them
    u0, u1, vf = PLANK
    for a, b in ((U0, u0), (u1, U1)):
        for e in ((a, b), (b, a)):
            side('roof_metal', (e[0], HOARD_V), (e[1], HOARD_V), f(LAND_C), f(HOARD_TOP))
        m = max(1, int(round((b - a) / 1.8)))
        for k in range(m + 1):
            s = min(max(a + (b - a) * k / m, a + 0.05), b - 0.05)
            ring('metal_dark', s - 0.035, s + 0.035, HOARD_V - 0.12, HOARD_V - 0.03, f(LAND_C), f(HOARD_TOP + 0.05))
        block(a - (2.4 if a == U0 else 0.0), b, END_V - 0.15, HOARD_V + 0.12)
    slope = lambda u, v: LAND_C + 0.05 - (LAND_C + 0.05 - YARD_Z - 0.06) * (END_V + 0.3 - v) / (END_V + 0.3 - vf)
    flat('wood_dark', u0, u1, vf, END_V + 0.3, slope)
    flat(None, u0, u1, vf, END_V + 0.3, slope, walk)
    for u, e in ((u0, 0), (u1, 1)):
        p, q = ((u, END_V + 0.3), (u, vf)) if e == 0 else ((u, vf), (u, END_V + 0.3))
        side('wood_dark', p, q, lambda a, b: slope(a, b) - 0.1, slope)
        block(u - 0.06, u + 0.06, vf + 2.0, END_V + 0.3)
        for k in range(4):                          # (scaffold pipes: a rail at the side, its posts)
            vp = END_V - 0.1 + (vf + 2.0 - END_V) * k / 3
            ring('metal_dark', u - 0.025, u + 0.025, vp - 0.025, vp + 0.025, f(YARD_Z - 0.3), lambda a, b: slope(a, b) + 1.0)
        for z in (0.5, 1.0):
            for a, b in ((END_V, vf + 1.9), (vf + 1.9, END_V)):
                side('metal_dark', (u, a), (u, b), lambda p, q, z=z: slope(p, q) + z - 0.05, lambda p, q, z=z: slope(p, q) + z)

    # the stepped planters either side
    def planter(u0, u1, v0, v1, zt, zb=B, mat=WHITE, soil='grass'):
        r = 0.25
        ring(mat, u0, u1, v0, v1, f(zb), f(zt))
        for a in ((u0, u1, v0, v0 + r), (u0, u1, v1 - r, v1), (u0, u0 + r, v0 + r, v1 - r), (u1 - r, u1, v0 + r, v1 - r)):
            flat(CAP, *a, f(zt))
        ring(mat, u0 + r, u1 - r, v0 + r, v1 - r, f(zt - 0.12), f(zt), inward=True)
        flat(soil, u0 + r, u1 - r, v0 + r, v1 - r, f(zt - 0.12))
        block(u0, u1, v0, v1)

    planter(-94.6, U0, -56.25, HALL_V - 1.0, 36.1)
    planter(-94.5, U0 + 0.1, -61.5, -56.25, 35.0)
    planter(U1, -73.75, -56.0, HALL_V - 1.0, 36.1)
    planter(U1 + 0.1, -73.6, -61.25, -56.0, 35.0)
    planter(U1 + 0.15, -73.55, -64.15, -61.25, 33.2)         # (33.7 m once finished: 1998 · 1999)
    # east: the tiled court, its walls, the bed beside it, the way down along the flight's wall
    wall(CONC, -67.75, -67.4, -61.25, -43.4, B, 33.4)
    wall(CONC, -73.6, -67.4, -61.27, -60.87, B, 33.35)
    wall(CONC, -72.4, -67.75, -43.75, -43.45, B, 31.9)        # (its north edge: 31.5 - 32.3 m, not settled)
    planter(-67.4, -65.3, -51.8, -43.4, 32.85, 30.3)
    planter(-67.4, -65.3, -61.25, -51.8, 32.4, 30.3)
    down = lambda u, v: 31.0 - 2.8 * min(1.0, max(0.0, (-43.6 - v) / 8.9))
    flat(CONC, -73.7, -72.5, -52.5, -43.6, down)
    side(CONC, (-72.5, -52.5), (-72.5, -43.6), f(B), down)
    wall(CONC, -73.7, -72.5, -54.9, -52.8, B, 30.2)
    block(-73.7, -67.4, -61.27, -43.4)
    for vc, z0 in [(v_, z_) for z_, pair in ((31.6, (-44.9, -46.8)), (31.05, (-49.0, -50.8)), (30.5, (-53.0, -54.8)), (29.95, (-56.95, -58.75))) for v_ in pair]:
        u = -73.55                                            # (the rooms under the flight: tall windows in pairs)
        side('frame_dark', (u + 0.015, vc - 0.36), (u + 0.015, vc + 0.36), f(z0 - 0.06), f(z0 + 2.06))
        side('glass', (u + 0.03, vc - 0.3), (u + 0.03, vc + 0.3), f(z0), f(z0 + 2.0))
    # west: the wall round it, the lawn's low walls, the bed before the tiled way, the bridge
    top = [33.05, 33.05, 32.95, 32.95]
    line(quads, P, WALL_LINE, 0.4, B, top)
    for a, b in zip(WALL_LINE, WALL_LINE[1:]):
        L = math.dist(a, b)
        n = (-(b[1] - a[1]) / L * 0.3, (b[0] - a[0]) / L * 0.3)
        guards.append(eng97.outline([(a[0] + n[0], a[1] + n[1]), (a[0] - n[0], a[1] - n[1]), (b[0] - n[0], b[1] - n[1]), (b[0] + n[0], b[1] + n[1])]))
    wall(CONC, -121.6, -99.15, -47.25, -46.9, B, 29.45)
    wall(CONC, -99.5, -99.15, -55.6, -47.25, B, 29.45)
    planter(-121.6, -94.6, -45.4, -43.85, 31.55)
    wall(CONC, -99.5, -94.6, -51.3, -49.3, 29.1, 29.7)
    block(-121.6, -94.6, -47.25, -43.85)
    block(-99.5, -94.6, -61.3, -47.25)
    # the side stair from the lowest landing down to the lawn: west, north, west
    lo, hi = -64.15, -61.5
    G = GARDEN - 0.5
    flight('u', lo, hi, -94.3, -95.7, LAND_C + 0.02, 32.35, 5, TREAD, G)
    floor(TREAD, -96.6, -95.9, lo, hi, 32.35)
    flight('u', lo, hi, -96.6, -98.5, 32.35, 31.2, 7, TREAD, G)
    floor(TREAD, -100.6, -98.6, lo, -61.0, 31.2)
    flight('v', -100.6, -98.5, -61.0, -58.6, 31.2, 30.4, 5, TREAD, G)
    floor(TREAD, -101.3, -98.5, -58.7, -56.0, 30.4)
    flight('u', -58.4, -56.0, -101.3, -103.7, 30.4, GARDEN + 0.02, 7, TREAD, G)
    wall(CONC, -98.9, -94.5, -61.5, -61.1, B, 33.9)           # (the walls that keep the stair from the deep court and the lawn: seen from above only)
    wall(CONC, -98.75, -98.4, -61.1, -55.6, B, 32.1)
    wall(CONC, -104.0, -98.75, -56.0, -55.6, G, 31.3)
    bed = [(-100.75, -64.15), (-100.75, -58.45), (-104.8, -58.45), (-106.6, -60.8), (-103.3, -64.15)]
    line(quads, P, bed + bed[:1], 0.3, G, [31.95] * 6, closed=True)
    quads.append(['grass', [P(*q, 31.8) for q in bed]])
    guards.append(eng97.outline(bed))
    return quads, walk, guards


def line(quads, P, pts, t, zb, tops, closed=False):
    """a wall along pts, t thick, its corners mitred (no corner of one length inside another: the occlusion baked there would be 0)"""
    n = len(pts)
    d = [((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)) for a, b in zip(pts, pts[1:])]
    m = []
    for k in range(n):
        a = d[k - 1] if k else (d[-1] if closed else d[0])
        b = d[k] if k < n - 1 else (d[0] if closed else d[-1])
        s = (-a[1] - b[1], a[0] + b[0])
        c = (s[0] ** 2 + s[1] ** 2) / 2
        m.append((s[0] / c * t / 2, s[1] / c * t / 2))
    for k in range(n - 1):
        parts = max(1, int(math.ceil(math.dist(pts[k], pts[k + 1]) / 5.0)))
        Q = lambda j, sg, z: P(*[pts[k][i] + (pts[k + 1][i] - pts[k][i]) * j / parts + sg * (m[k][i] + (m[k + 1][i] - m[k][i]) * j / parts) for i in (0, 1)], z)
        Z = lambda j: tops[k] + (tops[k + 1] - tops[k]) * j / parts
        for j in range(parts):
            quads.append([CONC, [Q(j, -1, zb), Q(j + 1, -1, zb), Q(j + 1, -1, Z(j + 1)), Q(j, -1, Z(j))]])
            quads.append([CONC, [Q(j + 1, 1, zb), Q(j, 1, zb), Q(j, 1, Z(j)), Q(j + 1, 1, Z(j + 1))]])
            quads.append([CAP, [Q(j, -1, Z(j)), Q(j + 1, -1, Z(j + 1)), Q(j + 1, 1, Z(j + 1)), Q(j, 1, Z(j))]])


def paint():
    """the ground map: the lawn in the walls, the courts and the ways paved (campus metres)"""
    return dict(lawn=[_xy(R_GARDEN)], paved=[_xy(g) for g in (R_STEPS, R_COURT, R_CNORTH, R_DEEP, R_PASS)])


def edges():
    return unary_union([_xy(g).buffer(0.6) for g in (R_STEPS, R_COURT, R_DEEP, R_PASS, R_GARDEN)])


def zone():
    """where nothing planted or standing stays"""
    return unary_union([_xy(g) for g in (R_STEPS, R_COURT, R_CNORTH, R_DEEP, R_PASS, R_GARDEN)])
