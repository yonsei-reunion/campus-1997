"""상뜰 동쪽 끝: 상대별관 앞 아랫계단 둘레의 땅과 칠, 동쪽 잔디 삼각형의 끝 (reference/고증/3.6.6 「아랫계단 둘레의 땅과
칠」, 3.6.1 「잔디 삼각형의 끝」; 2026-12-08 쪽지 「여기 계단이 어색」 · 「여기 삼각형 끝 부분이 어색」). tools/build_campus.py 가
부른다.

    lawn, pave = sangeast97.paint(frame, SANG_PAVE, SANG_DIAMOND)   # 땅 지도를 늦게(고운 지도만): 잔디로, 포장으로
    d = sangeast97.grade(Hn, X, Y, gx, step, half, frame, sample, top)   # 늦게: 데크의 칸 · 외곽 · 높이, 그 밑 마디를 내림
    out['annex_flight'] = d['flight']                                  # blender/landmarks.py flat_portal 의 아랫계단 높이
    out['med_west']['quads'] += d['quads']                             # 계단 옆 틈을 막는 화강석 띠

frame = (o, t, f): build_campus.py 「대우관 별관 앞」의 _af_o, _af_t, _af_f. u = 문의 축에서 북쪽으로(앞면을 따라), v = 앞 벽에서
밖으로(서쪽). Campus metres, x east, y north.  Heights on the builder's working datum (Hn's); datum.heights takes
med_west's and annex_flight's to sea level.  Nothing here draws from a random stream; the paint is the fine map's
(SPLAT_OPS) only, so the planting stays.

The 1997-07-28 scans (26/15 · 27/16 at 0.14 m/px, within 0.2 m of each other; 고증 3.6.6):
- the lower flight from the drive's west kerb down to the 상뜰's walk: u -2.25 .. 2.25, v 11.7 .. 14.0 (seven treads of
  0.31 m, 1.05 m down: 「두 계단과 찻길」).  The walks' outer edges narrow to it as a funnel: the NE walk's north edge leaves
  the game's line about (126.8, 431.9) and bends at (135.9, 423.1) towards the flight's north end; the SE walk's south
  edge (0.7 m north of the game's all along: not moved) bends at (134.8, 418.3) towards its south end.  Either side of
  the flight the lawn comes to the drive's kerb (v 11.0).  The game had the walks straight on to a mitre at the drive,
  paving north of the flight up to the kerb and the flight's south end in the lawn.
- the two east lawn triangles end in points at (127.5, 425.6) and (126.7, 421.0); the game's ran on to 128.9 and 132.1.

The ground: on the 5 m grid the node column x 140 (under the flight's head) held the drive's level, so the ground went
up from the 상뜰 (61.4 m) at x 135 to the drive (62.4 m) at x 140 as one slope, the flight's foot stood 0.6 m up it
(seven risers of 6 cm) and the paving below it went on down the slope.  Here, as tools/audramp97.py: the nodes x 140, y
415 · 420 · 425 go down under a deck over their eight cells (0.625 m lattice): the drive and everything east of its kerb
the ground as it was (bilinear), the throat before the flight's foot and the lawns beside it at the 상뜰's level (the
ground at x 135), the lawns between it and the kerb a bank from the drive's level down (level to the flight's head, then
down with it, running on up to BANK_MORE farther west away from the flight), within 1.5 m of the flight's sides eased onto the line through its nosings.  A hole under the treads
(the ground under it well down); granite strips close the slits between the nosing line and the treads at its sides.
"""
import math

import numpy as np
import shapely
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

HW = 2.25                 # the flight's half width (blender/landmarks.py flat_portal: hw2)
HEAD_V, TREAD, N = 11.7, 0.31, 7
FOOT_V = HEAD_V + N * TREAD
EDGE_V = HEAD_V - 0.3     # (its head: a granite edge 0.3 m into the road)
KERB_V = 11.0             # the drive's west kerb
NORTH = [(126.8, 431.9), (135.9, 423.1)]     # the NE walk's outer edge on the scans: off the game's line, its bend
SOUTH = [(134.8, 418.26), (125.0, 415.67)]   # the SE walk's outer edge: the game's line, its bend on the scans
APEX = [(127.5, 425.6), (126.7, 421.0)]      # the east triangles' points on the scans
KIND_BOX = box(125.0, 414.0, 142.0, 433.0)   # the 상뜰's grey blocks (ground_dry.png G) over the late paving here: the
                                           # funnel, the triangles' tips (only paving takes the kind; the drive is asphalt)
NOSE = 0.5                # a lawn's tip rounded at this radius (the kerbs' test reads the lawn 0.45 m in: curb_runs)
CONE = 45.0               # degrees either side: the east triangles cut to a point at APEX
NODE_BOX = (138.0, 142.0, 413.0, 427.0)      # the grid's nodes under the deck (x 140; y 415, 420, 425)
SIDE_EASE = 1.5           # m beside the flight: from its nosing line to the bank
BANK_MORE = 3.0           # m: the lawns' bank runs on this much farther west than the flight, away from it (the drive
                          # rises 12 % northwards: 1.4 m over the flight's 2.2 m north of it)
UNDER, CLEAR = 0.06, 0.01


def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3.0 - 2.0 * t)


def _xy(F, u, v):
    o, t, f = F
    p = np.asarray(o) + np.asarray(t) * u + np.asarray(f) * v
    return float(p[0]), float(p[1])


def _uv(F, x, y):
    o, t, f = F
    d = np.array([x, y], float) - np.asarray(o)
    return float(d @ np.asarray(t)), float(d @ np.asarray(f))


def flight_rect(F, v0=EDGE_V, v1=FOOT_V, hw=HW):
    return Polygon([_xy(F, -hw, v0), _xy(F, hw, v0), _xy(F, hw, v1), _xy(F, -hw, v1)])


def funnel(F):
    """the 1997 paving from the walks' outer edges down to the flight and through it to the drive's kerb"""
    return Polygon(NORTH + [_xy(F, HW, FOOT_V), _xy(F, HW, KERB_V), _xy(F, -HW, KERB_V), _xy(F, -HW, FOOT_V)] + SOUTH)


def tips(triangles):
    """the lawn triangles inside the diamond with their points cut off: the east two to the scans' points, then every
    tip rounded at NOSE (narrower than 2 NOSE the kerbs broke off and the painted lawn ran on alone); what goes"""
    gone = []
    for g in getattr(triangles, 'geoms', [triangles]):
        if g.geom_type != 'Polygon' or g.area < 1.0:
            continue
        keep = g
        ax = min(APEX, key=lambda a: Point(a).distance(g))
        if Point(ax).distance(g) < 1.0 and g.centroid.x < ax[0]:
            d = np.array(g.centroid.coords[0]) - np.array(ax)         # (the triangle's axis, from the point inwards)
            d /= np.linalg.norm(d)
            a = math.radians(CONE)
            far = 40.0
            side = lambda s: tuple(np.array(ax) + far * (d * math.cos(a) + s * np.array([-d[1], d[0]]) * math.sin(a)))
            keep = keep.intersection(Polygon([ax, side(1), side(-1)]))
        keep = keep.buffer(-NOSE).buffer(NOSE, quad_segs=8).intersection(g)
        rest = g.difference(keep)
        gone += [p for p in getattr(rest, 'geoms', [rest]) if p.geom_type == 'Polygon' and p.area > 0.1]
    return gone


def paint(F, sang_pave, diamond):
    """(lawn, pave): the polygons to paint lawn over (from the walks' outer edges to the drive's kerb, outside the
    funnel) and paving over (the funnel east of the triangles, the triangles' tips)"""
    kerb_side = Polygon([_xy(F, -40.0, KERB_V), _xy(F, 40.0, KERB_V), _xy(F, 40.0, 40.0), _xy(F, -40.0, 40.0)])
    fun = funnel(F)
    zone = box(NORTH[0][0], 412.0, 145.0, 434.0).intersection(kerb_side)
    lawn = zone.difference(fun)
    pave = fun.intersection(box(131.0, 405.0, 150.0, 440.0)).intersection(kerb_side.buffer(0.05))
    tri = Polygon(diamond).difference(sang_pave)
    flat = lambda g: [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > 0.05]
    return flat(lawn), flat(pave) + tips(tri)


def grade(Hn, X, Y, gx, step, half, F, sample, top):
    """The deck's cells, its outline (the flight's hole cut out) and height; the nodes taken down under it; the flight's
    head and rise (annex_flight) and the strips at its sides (med_west quads).  top(H, x, y): the ground as drawn.
    Returns dict(cells, poly, h, nodes, flight, quads, info); heights on the working datum."""
    H0 = Hn.copy()
    h0 = lambda x, y: float(sample(H0, half, step, x, y))
    ux, vx = _xy(F, 0.0, (EDGE_V + HEAD_V) / 2)
    z0 = h0(ux, vx)                                                    # (the head: the drive's level on the axis)
    zl = lambda y: h0(135.0, y)                                        # (the 상뜰's level: the ground at x 135)
    zfoot = zl(_xy(F, 0.0, FOOT_V)[1])
    rise = (z0 - zfoot) / N
    nose = lambda v: z0 - rise * min(N, max(0.0, (v - HEAD_V) / TREAD))

    def hs(x, y):
        u, v = _uv(F, x, y)
        g = h0(x, y)
        if v <= KERB_V:
            return g
        zk = h0(*_xy(F, u, KERB_V))                                    # (the drive's kerb abreast)
        v_end = FOOT_V + min(BANK_MORE, max(0.0, abs(u) - HW - SIDE_EASE))
        bank = zk + (zl(y) - zk) * smooth((v - HEAD_V) / (v_end - HEAD_V))
        w = smooth(1.0 - (abs(u) - HW) / SIDE_EASE) if v < FOOT_V else 0.0
        m = bank + (nose(v) - bank) * w
        # (to the deck's north and south edges, y 410 and 430, the ground as it was over the last 2.5 m)
        e = smooth(min(y - 410.0, 430.0 - y) / 2.5)
        return g + (m - g) * e

    ny, nx = X.shape
    cell = lambda j, i: box(gx[i], gx[j], gx[i] + step, gx[j] + step)
    x0, x1, y0, y1 = NODE_BOX
    nodes = [(j, i) for j, i in zip(*np.nonzero((X >= x0) & (X <= x1) & (Y >= y0) & (Y <= y1)))]
    cells = sorted({(int(j) + dj, int(i) + di) for j, i in nodes for dj in (-1, 0) for di in (-1, 0)})
    hole = flight_rect(F)
    poly = unary_union([cell(*c) for c in cells]).difference(hole)
    moved = []
    for j, i in nodes:
        lo = float(H0[j, i])
        for dj in (-1, 0):
            for di in (-1, 0):
                c = cell(j + dj, i + di).intersection(poly)
                if c.is_empty:
                    continue
                xa, ya = gx[i + di], gx[j + dj]
                for a in np.linspace(0, step, 9):
                    for b in np.linspace(0, step, 9):
                        if c.buffer(1e-6).contains(Point(xa + a, ya + b)):
                            lo = min(lo, hs(xa + a, ya + b) - UNDER)
        lo = min(lo, zfoot - 0.3)                                      # (and well under the treads)
        moved.append(((int(j), int(i)), round(float(Hn[j, i] - lo), 2)))
        Hn[j, i] = lo
    h = lambda x, y: max(hs(x, y), top(Hn, x, y) + CLEAR)
    # the slits at the flight's sides: from the nosing line (the deck's edge there, + dwb_deck's 2.5 cm) down past each
    # tread, a granite strip facing the flight (both windings: the side the walker sees)
    quads = []
    for sg in (-1, 1):
        for k in range(1, N + 1):
            va, vb = HEAD_V + (k - 1) * TREAD, HEAD_V + k * TREAD
            zt = z0 - rise * k - 0.03
            pa, pb = _xy(F, sg * HW, va), _xy(F, sg * HW, vb)
            q = [[*pa, round(nose(va) + 0.03, 3)], [*pb, round(nose(vb) + 0.03, 3)], [*pb, round(zt, 3)], [*pa, round(zt, 3)]]
            q = [[round(c[0], 3), round(c[1], 3), c[2]] for c in q]
            quads += [['stone_granite', q], ['stone_granite', q[::-1]]]
    flight = dict(top=[round(ux, 2), round(vx, 2)], z0=round(z0, 3), rise=round(rise, 4), n=N)
    info = 'nodes %d down %s, cells %d, deck %.0f m2, flight %d x %.3f m (%.2f m)' % (
        len(moved), [d for _, d in moved], len(cells), poly.area, N, rise, rise * N)
    return dict(cells=set(cells), poly=poly, h=h, hs=hs, nodes=[n for n, _ in moved], flight=flight, quads=quads,
                rise=rise, info=info)
