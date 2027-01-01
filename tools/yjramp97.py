"""용재관 현관 앞 마당에서 동쪽 갈림길로 내려가는 콘크리트 비탈길 (reference/고증/3.13.1 「진달래동산 비탈길」).
tools/build_campus.py 가 부른다.

    yjramp97.paint()                       # 땅 지도: dict(lawn=[…], paved=[…], asphalt=[…])
    d = yjramp97.grade(Hn, X, Y, gx, step, half, sample, top)   # 비탈을 담은 덱(심기 · 칠이 끝난 뒤, 지형을 쓰기 전)
    yjramp97.plant(out, find_at)           # 생울타리와 진달래를 새 길 곁으로(제자리에서), 길 · 자국

The walk was a flight of steps in the game (2026-11-17).  Both photographs of it, the April one of
the 1990s (reference/용재관.jpg) and the one of 2004 taken on it (동문_이중윤/2004_용재관_북서쪽_비탈에서.jpg), have one smooth slope of
concrete between low kerbs, no step in it.  The steps followed the highest ground across their width, and the ground fell
0.7 - 1.0 m from the walk's east edge to its west one on the 5 m grid, so that their head stood 0.65 m over the middle of the
walk and 1 m over its west edge (an operator's note, 2027-01-01: 「여기에 계단이 갑자기 높아지는 것이 어색해」).

Edges: the light band between the two beds on the July 1997 frames 26/15 · 26/16 (both edges) and the May 1999 ones
(six frames, the west edge; the trees' crowns hang over the east one by then), each re-projected on the walk's own measured heights:
3.3 m wide, its middle 1.4 m east of the game's old line.  Heights (해발) along its middle, pairs of a course 26 and a
course 27 frame: 1999 45.25 at y 124, 44.2 at 129.6, 43.7 at 131 - 133, 43.3 at 135, 43.0 at 137, 42.45 at 140.8; 1998 and
1997 within 0.3 m.  The game's level ground is at 45.9 m and its fork at 42.3 m, so the slope runs between those two (21 %
against 17 %), at most 0.4 m off the 1999 readings.

Frame: campus metres, x east, y north; heights on the builder's working datum (Hn's).  Nothing here draws from a random stream.
"""
import math

import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

# its two edges, section by section from the level ground down to the fork's asphalt, and how much of the whole drop is done there
WEST = [(74.75, 121.6), (74.0, 124.0), (73.2, 126.2), (72.3, 128.5), (71.5, 130.8), (70.7, 133.0), (69.9, 135.0), (69.15, 136.7)]
EAST = [(77.9, 122.9), (77.1, 125.2), (76.3, 127.4), (75.5, 129.7), (74.7, 132.0), (73.9, 134.2), (73.0, 137.0), (71.6, 140.5)]
DROP = [0.0, 0.10, 0.247, 0.398, 0.545, 0.68, 0.80, 1.0]
ACROSS = (0.0, 0.25, 0.5, 0.75, 1.0)      # where each section's height is kept, from its west edge to its east one
KERB = (0.15, 0.12)            # the low kerb either side (2004): width, height over the slope
OLD = [(77.0, 117.9), (75.6, 121.8), (67.9, 139.7)]      # the walk's line before (build_campus.py YJ_WALK), 2.6 m wide
RAMP = Polygon(WEST + EAST[::-1])
# the paved ground before the hall runs up to the bed's tip at y 125 between the slope and the wing (26/15 · 26/16)
COURT = Polygon([(74.9, 119.5), (78.0, 119.5), (79.6, 125.3), (77.1, 125.3), (77.9, 122.9), (74.75, 121.6)])

NODES = [(75.0, 125.0), (75.0, 130.0)]                   # the grid's nodes under the deck: its cells x 70 - 80, y 120 - 135
BANK_W, BANK_E = 2.5, 4.5      # m: the beds' banks from the kerbs to the ground as it was
# The grid's nodes round the slope's lower part, on the deck's edge and past it: down to this far under the concrete abreast.  No
# deck there: the fork's asphalt and its painted lines lie on the grid right up to the slope's foot
SIDE_NODES = [((70.0, 130.0), 0.1), ((70.0, 135.0), 0.17), ((75.0, 135.0), 0.3), ((75.0, 140.0), -0.5)]
UNDER, CLEAR = 0.06, 0.01
SLAB = 0.05                    # the deck this far under the slope's concrete (blender/landmarks.py yj_ramp draws that)

HEDGE_OFF = 0.95               # the clipped hedge's middle from the slope's west edge (the 1990s photo: a strip of earth between)
HEDGE_OLD = [(73.29, 122.12), (72.65, 123.59), (72.02, 125.06), (71.38, 126.53), (70.75, 127.99), (70.11, 129.46), (69.48, 130.93),
             (68.84, 132.4), (68.21, 133.87)]
STRAY_HEDGE = [(19.45, 135.4), (19.78, 136.86)]          # two lengths of 백양로's old planting strip left in the 삼거리's mouth


def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3.0 - 2.0 * t)


def _place(x, y):
    """(section, how far to the next, how far from the west edge to the east one) of (x, y) on the slope or abreast of it"""
    def side(k):
        (ax, ay), (bx, by) = WEST[k], EAST[k]
        return ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / math.hypot(bx - ax, by - ay)      # (> 0: further down)
    n = len(DROP) - 1
    k, f, a = 0, 0.0, side(0)
    if a > 0.0:
        for k in range(n):
            b = side(k + 1)
            if b <= 0.0:
                f = a / (a - b)
                break
            a = b
        else:
            k, f = n - 1, 1.0
    p = np.array(WEST[k]) * (1 - f) + np.array(WEST[k + 1]) * f
    d = np.array(EAST[k]) * (1 - f) + np.array(EAST[k + 1]) * f - p
    return k, f, min(1.0, max(0.0, float((np.array([x, y]) - p) @ d / (d @ d))))


def _level(zs, k, f, w):
    """the slope's height there: zs each section's at ACROSS"""
    return float(sum(np.interp(w, ACROSS, zs[q]) * g for q, g in ((k, 1 - f), (k + 1, f))))


def _polys(g, least=0.05):
    return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > least]


def paint():
    # (between the concrete's end and the fork's asphalt no strip of paving: asphalt up to it)
    foot = LineString([WEST[-1], EAST[-1]]).buffer(0.75, cap_style='flat')
    paved = unary_union([RAMP, COURT]).difference(foot)
    old = LineString(OLD).buffer(1.9).intersection(box(60.0, 121.4, 80.0, 145.0))
    fork = LineString([(66.0, 131.9), (68.1, 135.0), (70.0, 138.3), (71.8, 141.2), (74.0, 144.6)])      # (the asphalt's edge)
    lawn = old.difference(paved).difference(fork.buffer(4.0, single_sided=True))
    return dict(lawn=_polys(lawn, 2.0), paved=_polys(paved), asphalt=[foot])         # (not the sliver past the asphalt's edge)


def grade(Hn, X, Y, gx, step, half, sample, top):
    """The deck's cells, outline and height; the nodes taken down under it; the slope for blender/landmarks.py yj_ramp.
    top(H, x, y): the ground as drawn."""
    H0 = Hn.copy()
    h0 = lambda x, y: float(sample(H0, half, step, x, y))
    z0 = max(h0(*WEST[0]), h0(*EAST[0]))
    end = [np.array(WEST[-1]) * (1 - w) + np.array(EAST[-1]) * w for w in ACROSS]
    # (its foot on the ground by the fork's asphalt, all across)
    def levels():
        foot = [top(Hn, *map(float, p)) + 0.02 for p in end]
        m = float(np.mean(foot))
        return [[z0 + (m - z0) * d] * len(ACROSS) for d in DROP[:-1]] + [foot]

    zs = levels()
    slope = lambda x, y: _level(zs, *_place(x, y))
    sides = []
    for (a, b), under in SIDE_NODES:
        j, i = (int(k) for k in np.unravel_index(np.argmin((X - a) ** 2 + (Y - b) ** 2), X.shape))
        sides.append(round(min(0.0, slope(a, b) - under - float(Hn[j, i])), 2))
        Hn[j, i] += sides[-1]
    zs = levels()                                  # (the nodes beside it are down now)
    H0 = Hn.copy()
    wide = RAMP.buffer(KERB[0] + 0.05)
    shapely.prepare(wide)
    mid = LineString([((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(WEST, EAST)])

    def hs(x, y):
        p = Point(x, y)
        g, z, d = h0(x, y), slope(x, y) - SLAB, wide.distance(p)
        if d > 0.0:
            c = mid.interpolate(mid.project(p))
            z += (g - z) * smooth(d / (BANK_E if x > c.x else BANK_W))
        # (to the deck's edges the ground as it was)
        e = smooth((x - 70.0) / 0.6) * smooth((80.0 - x) / 0.8) * smooth((y - 120.0) / 1.5) * smooth((135.0 - y) / 1.0)
        return g + (z - g) * e

    cell = lambda j, i: box(gx[i], gx[j], gx[i] + step, gx[j] + step)
    nodes = [tuple(int(k) for k in np.unravel_index(np.argmin((X - a) ** 2 + (Y - b) ** 2), X.shape)) for a, b in NODES]
    cells = sorted({(j + dj, i + di) for j, i in nodes for dj in (-1, 0) for di in (-1, 0)})
    poly = unary_union([cell(*c) for c in cells])
    moved = []
    for j, i in nodes:
        lo = float(H0[j, i])
        for a in np.linspace(-step, step, 17):
            for b in np.linspace(-step, step, 17):
                lo = min(lo, hs(float(X[j, i]) + a * 0.999, float(Y[j, i]) + b * 0.999) - UNDER)
        moved.append(round(float(Hn[j, i]) - lo, 2))
        Hn[j, i] = lo
    h = lambda x, y: max(hs(x, y), top(Hn, x, y) + CLEAR)
    # what stands over the concrete: the deck (+ dwb_deck's 2.5 cm) and the ground beyond it
    over = -9.0
    for k in range(len(WEST) - 1):
        for f in np.linspace(0, 1, 9):
            for w in np.linspace(0, 1, 13):
                a = np.array(WEST[k]) * (1 - f) + np.array(WEST[k + 1]) * f
                b = np.array(EAST[k]) * (1 - f) + np.array(EAST[k + 1]) * f
                x, y = (float(c) for c in a * (1 - w) + b * w)
                g = h(x, y) + 0.025 if poly.contains(Point(x, y)) else top(Hn, x, y)
                over = max(over, g - _level(zs, k, f, w))
    z = [[round(float(q), 3) for q in row] for row in zs]
    L = mid.length
    info = 'nodes down %s, those beside it %s, deck %.0f m2, %.2f m down in %.1f m (%.0f %%), the ground over the concrete by at most %.3f m' % (
        [float(m) for m in moved], sides, poly.area, z0 - np.mean(zs[-1]), L, 100 * (z0 - np.mean(zs[-1])) / L, over)
    return dict(cells=set(cells), poly=poly, h=h, ramp=dict(west=[list(p) for p in WEST], east=[list(p) for p in EAST], z=z, kerb=list(KERB)),
                over=over, info=info)


def plant(out, find_at):
    """The hedge's nine lengths along the new west edge and the azaleas the slope runs through to the strip the old walk
    left, all in their places in the lists; the two hedges in the 삼거리 out; the walk's own entry; the decals there out."""
    west = LineString(WEST)
    at = lambda s, off: (lambda p, q: (p.x - (q.y - p.y) / 0.1 * off, p.y + (q.x - p.x) / 0.1 * off, math.atan2(q.y - p.y, q.x - p.x)))(
        west.interpolate(s), west.interpolate(s + 0.1))
    for k, (x, y) in enumerate(HEDGE_OLD):
        q = find_at(out['shrubs'], x, y, 'hedge_low')
        nx, ny, a = at(0.5 + 1.58 * k, HEDGE_OFF)
        q[1], q[2], q[4] = round(nx, 2), round(ny, 2), round(a, 3)
    hedge = LineString([at(0.5 + 1.58 * k, HEDGE_OFF)[:2] for k in range(len(HEDGE_OLD))])
    way = unary_union([RAMP.buffer(0.75), COURT.buffer(0.3), hedge.buffer(0.75)])
    hit = [q for q in out['shrubs'] if q[0].startswith('azalea') and way.contains(Point(q[1], q[2]))]
    rest = [(q[1], q[2]) for q in out['shrubs'] if abs(q[1] - 72) < 15 and abs(q[2] - 130) < 15 and not any(q is t for t in hit)]
    spots = [at(s, off)[:2] for off in (HEDGE_OFF + 1.25, HEDGE_OFF + 2.4) for s in np.arange(0.6, 13.0, 1.45)]
    # (and the bed east of the slope, a strip of grass left along the kerb as in 2004)
    spots += [(x + 2.9 + 0.9 * (k % 2), y + 1.0) for k, (x, y) in enumerate(EAST[2:6])]
    spots = [p for p in spots if all(math.hypot(p[0] - a, p[1] - b) > 1.0 for a, b in rest)]
    gone = []
    for q in hit:
        if spots:
            x, y = spots.pop(0)
            q[1], q[2] = round(x, 2), round(y, 2)
        else:
            gone.append(id(q))
    stray = [id(find_at(out['shrubs'], x, y, 'hedge_low')) for x, y in STRAY_HEDGE]
    out['shrubs'] = [q for q in out['shrubs'] if id(q) not in gone and id(q) not in stray]
    p = next(p for p in out['paths'] if len(p['pts']) == 3 and math.hypot(p['pts'][0][0] - OLD[0][0], p['pts'][0][1] - OLD[0][1]) < 0.2)
    p.update(w=3.3, pts=[list(OLD[0])] + [[round((a[0] + b[0]) / 2, 1), round((a[1] + b[1]) / 2, 1)] for a, b in list(zip(WEST, EAST))[::1]])
    zone = unary_union([RAMP.buffer(0.3), LineString(OLD[1:]).buffer(1.9)])
    n = len(out['decals'])
    out['decals'] = [d for d in out['decals'] if not zone.contains(Point(d[1], d[2]))]
    return 'hedge %d along it, azaleas moved %d, gone %d; stray hedges out %d, decals out %d' % (
        len(HEDGE_OLD), len(hit) - len(gone), len(gone), len(stray), n - len(out['decals']))
