"""성산로 북쪽 보도 (정문 동쪽 → 동문회관 → 첫 육교 앞; reference/고증/4.8.6_성산로_북쪽_보도.md).  tools/build_campus.py 가
늦게(심기와 다른 땅 고치기가 다 끝난 뒤, 지형을 쓰기 전에) 부른다.

    d = sswalk97.deck(Hn, gx, NEAR_HALF, NEAR_STEP, kerb, protect, keep)   # 보도 데크와 그 밑 마디
    out['med_west']['top'] += d['deck']                                       # (terrain_drape, 걷는 면)

The sidewalk behind the north kerb is a few metres of paving at the road's height with a bank, a planted strip or a
yard behind it.  The 5 m grid cannot hold that: the bank's nodes stand 2 - 5 m behind the kerb, so between the road's
nodes and theirs the ground rose across the sidewalk, 0.5 - 4 m over its 4 m, a zigzag where the road runs at 45 deg to
the grid (the walk from the gate to 동문회관 went up and down at every cell).  As the bank before 아펜젤러관 (appen97
bank_grade): a deck (a surface over the ground, walked and stood on: build_campus dwb_deck) over every cell the
sidewalk or the foot of the bank behind it touches, the sidewalk level across (the road at the kerb + DZ, falling to
the kerb), behind it the bank eased from the sidewalk's back up into the ground as it was over RAMP m; the nodes inside
those cells taken down under it.  Along the deck's outer edges (whole cells' sides, RAMP or more behind the sidewalk)
it is the ground itself, so the seam is exact; along the kerb its edge is the kerb's back face (blender/town.py: the
kerb 0.2 m across, on the line).

Frame: campus metres, x east, y north; s along the kerb line from its west end, o out of it to the north (+).  The
heights here are on the builder's working datum (Hn's), the deck's too: datum.heights takes med_west's to sea level.
Nothing here draws from a random stream.
"""
import math

import numpy as np
import shapely
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

DZ = 0.12             # the sidewalk over the road at the kerb (med97.SW_DZ, ssr97: 0.12; 3.28: 0.1 - 0.2)
FALL = 0.015          # its fall to the kerb (per metre across)
KERB_B = 0.1          # the kerb's back face, out of the line (blender/town.py: 0.2 m across)
RAMP = 3.0            # the bank's foot eased into the ground behind
REACH = 7.5           # the nodes under the deck, behind the sidewalk (a cell's diagonal: its two triangles span 7.07 m)
S_SMOOTH = 15.0       # (m: see Kerb)
ROAD_O = (-6.0, -8.0)  # where the road's surface is read (its edge cells straddle the kerb and lean on the bank's nodes)
CLEAR = 0.08          # the deck over the ground where it runs as the ground does inside its cells
PIN_O = 7.2           # the nodes within a 5 m cell's diagonal of the kerb: at the road's surface
EASE = 8.0            # the deck faded in and out at the ends of each run
STATION0 = (-65.07, -420.03)   # s 0: the kerb's start east of the gate's mouth (by the crossing before the gate)
X_JOIN = 325.0        # the game's road's kerb (gate_town) to the run on north-east (ssr97) here
# (s, width): the sidewalk behind the kerb, kerb to its back edge (the 1997 / 1996 winter scans every 20 m:
# reference/고증/4.8.6 「보도」), linear between; the mouths (s 60 옆길, 500 동문회관 진입로) and 220 (a paved forecourt)
# as read beside them
WIDTH = [(0.0, 4.1), (20.0, 3.8), (40.0, 4.9), (60.0, 4.6), (80.0, 4.4), (100.0, 4.8), (120.0, 4.5), (140.0, 4.4),
         (160.0, 4.7), (180.0, 4.65), (200.0, 4.2), (220.0, 7.8), (240.0, 4.9), (260.0, 4.4), (280.0, 5.1), (300.0, 4.3),
         (320.0, 4.7), (400.0, 3.0), (440.0, 3.5), (460.0, 3.55), (480.0, 3.15), (520.0, 2.9), (540.0, 5.2), (560.0, 5.7),
         (580.0, 5.0), (600.0, 5.5), (640.0, 4.0), (700.0, 4.0)]
# the parts of the kerb line with a deck: not along 의료원 종합관's car park, where med97's wall and sidewalk are
# (its sidewalk's nodes at s 326 - 412, its deck north of the wall's face): the runs end inside those, eased over EASE
RUNS = [(0.0, 336.0), (402.0, 680.0)]


def _smooth(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


class Kerb:
    """the north kerb as one line (kerb_line), resampled every 0.5 m and its corner at the join eased over a few metres"""

    def __init__(self, P):
        from scipy import ndimage
        P = np.asarray(P, float)
        cum = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
        s = np.arange(0.0, cum[-1], 0.5)
        P = np.stack([np.interp(s, cum, P[:, 0]), np.interp(s, cum, P[:, 1])], 1)
        P = np.stack([ndimage.gaussian_filter1d(P[:, 0], 3.0, mode='nearest'),
                      ndimage.gaussian_filter1d(P[:, 1], 3.0, mode='nearest')], 1)
        self.P = P
        self.cum = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
        d = np.gradient(P, axis=0)
        d /= np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-9)[:, None]
        self.N = np.stack([-d[:, 1], d[:, 0]], 1)
        self.ls = LineString([tuple(p) for p in P])
        # (s is read off the line smoothed over S_SMOOTH: inside the kerb's bend into the junction west of 의과대학 신관
        # the nearest point of the kerb itself jumps, and with it the road's height read there, in steps)
        Q = np.stack([ndimage.gaussian_filter1d(P[:, 0], S_SMOOTH / 0.5, mode='nearest'),
                      ndimage.gaussian_filter1d(P[:, 1], S_SMOOTH / 0.5, mode='nearest')], 1)
        self.lss = LineString([tuple(q) for q in Q])
        self.cums = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(Q, axis=0).T))])
        self.s0 = 0.0
        self.s0 = float(self.so(np.array([STATION0[0]]), np.array([STATION0[1]]))[0][0])

    def so(self, x, y):
        """(s, o) of points: s along the line, o out of it (north +)"""
        pts = shapely.points(np.stack([np.ravel(x), np.ravel(y)], 1))
        s = shapely.line_locate_point(self.ls, pts)
        k = np.clip(np.searchsorted(self.cum, s) - 1, 0, len(self.P) - 2)
        t = np.clip((s - self.cum[k]) / np.maximum(self.cum[k + 1] - self.cum[k], 1e-9), 0, 1)[:, None]
        q = self.P[k] * (1 - t) + self.P[k + 1] * t
        n = self.N[k] * (1 - t) + self.N[k + 1] * t
        o = np.einsum('ij,ij->i', np.stack([np.ravel(x), np.ravel(y)], 1) - q, n)
        s = np.interp(shapely.line_locate_point(self.lss, pts), self.cums, self.cum)
        return (s - self.s0).reshape(np.shape(x)), o.reshape(np.shape(x))

    def at(self, s, o):
        s = np.clip(np.asarray(s, float) + self.s0, 0.0, self.cum[-1])
        x = np.interp(s, self.cum, self.P[:, 0]) + np.interp(s, self.cum, self.N[:, 0]) * o
        y = np.interp(s, self.cum, self.P[:, 1]) + np.interp(s, self.cum, self.N[:, 1]) * o
        return x, y


def kerb_line(road, hw, ssr97, old=False):
    """gate_town's road's north kerb (offn(hw); old: as first laid, off(hw)) west of X_JOIN, ssr97's run on north-east
    past it"""
    a = road.off(hw) if old else road.offn(hw)
    a = a[a[:, 0] < X_JOIN]
    ss = np.arange(0.0, ssr97.EXT_S1, 1.0)
    b = np.stack(ssr97.ext_xy(ss, ssr97.kerb_n(ss)), 1)
    b = b[b[:, 0] > X_JOIN + 0.5]
    return Kerb(np.vstack([a, b]))


def width(s):
    a, b = zip(*WIDTH)
    return np.interp(s, a, b)


def run_w(s):
    """1 inside a run, faded to 0 over EASE at its ends"""
    s = np.asarray(s, float)
    w = np.zeros(np.shape(s))
    for a, b in RUNS:
        w = np.maximum(w, _smooth((s - a) / EASE) * (1.0 - _smooth((s - (b - EASE)) / EASE)))
    return w


def band(kerb, step=1.0, o0=-PIN_O):
    """the road's edge, the sidewalk and the bank's foot behind it (o0 .. width + RAMP), over the runs: a polygon"""
    polys = []
    for a, b in RUNS:
        ss = np.arange(a, b + 1e-6, step)
        lo = np.stack(kerb.at(ss, o0), 1)
        hi = np.stack(kerb.at(ss, width(ss) + RAMP), 1)
        polys.append(Polygon([tuple(p) for p in lo] + [tuple(p) for p in hi[::-1]]).buffer(0))
    return unary_union(polys)


def road_z(kerb, h0):
    """the road's surface by s (its bed level across, read ROAD_O off the kerb)"""
    return lambda s: min(float(h0(*map(float, kerb.at(s, o_)))) for o_ in ROAD_O)


# the town's paving (gate_town walk_n: to 4 m or so past the game's old kerb) behind the 1997 sidewalk's back edge: the
# hedge strips, planted bands and banks there are the campus's ground again (cleared as med97.strip_paint clears its
# strip).  Not over the mouths and the yard by 동문회관's drive (s 500 - 530: paved), nor east of the gate (s 0 - 52:
# the campus's paving runs on behind), nor past the town's paving
BACK_CLEAR = [(68.0, 318.0), (430.0, 495.0)]
OLD_BACK = 4.6        # (the town's paving's back, past the game's old kerb)


def back_paint(kerb, old_kerb):
    """polygons to clear of the town's paving: from the sidewalk's back to OLD_BACK past old_kerb (a Kerb: the line
    the town's paving was laid from), where that is further out"""
    out = []
    for a, b in BACK_CLEAR:
        ss = np.arange(a, b + 1e-6, 1.0)
        lo = np.stack(kerb.at(ss, width(ss)), 1)
        far = np.stack(old_kerb.at(old_kerb.so(lo[:, 0], lo[:, 1])[0], OLD_BACK), 1)
        d = np.einsum('ij,ij->i', far - lo, np.stack(kerb.at(ss, 1.0), 1) - np.stack(kerb.at(ss, 0.0), 1))
        keep = d > 0.2
        run = []
        for k in range(len(ss)):
            if keep[k]:
                run.append(k)
            if (not keep[k] or k == len(ss) - 1) and len(run) > 1:
                out.append(Polygon([tuple(lo[i]) for i in run] + [tuple(far[i]) for i in run[::-1]]).buffer(0))
            if not keep[k]:
                run = []
    return [p for p in out if p.area > 0.5]


def sidewalk(kerb, step=1.0):
    """the sidewalk itself (the kerb to its back edge) over the runs: a polygon"""
    polys = []
    for a, b in RUNS:
        ss = np.arange(a, b + 1e-6, step)
        lo, hi = np.stack(kerb.at(ss, 0.0), 1), np.stack(kerb.at(ss, width(ss)), 1)
        polys.append(Polygon([tuple(p) for p in lo] + [tuple(p) for p in hi[::-1]]).buffer(0))
    return unary_union(polys)


def surface(kerb, h0):
    """the deck's height at (x, y) (h0: the ground as it was, a function of x, y on the working datum)"""
    def f(x, y):
        s, o = kerb.so(np.array([x]), np.array([y]))
        s, o = float(s[0]), float(o[0])
        g = float(h0(x, y))
        w = float(run_w(s))
        if w <= 0.0:
            return g
        zr = road_z(kerb, h0)(s)
        W = float(width(s))
        if o <= W:
            z = zr + DZ + FALL * max(o, 0.0)
        else:
            zb = zr + DZ + FALL * W
            z = zb + (g - zb) * float(_smooth((o - W) / RAMP))
        return g + (z - g) * w
    return f


def cells_of(poly, gx, step, half):
    """the 5 m cells (j, i) a polygon touches"""
    x0, y0, x1, y1 = poly.bounds
    out = set()
    for j in range(int(math.floor((y0 + half) / step)) - 1, int(math.ceil((y1 + half) / step)) + 1):
        for i in range(int(math.floor((x0 + half) / step)) - 1, int(math.ceil((x1 + half) / step)) + 1):
            if box(gx[i], gx[j], gx[i] + step, gx[j] + step).intersection(poly).area > 0.02:
                out.add((j, i))
    return out


def top(H, half, step, x, y):
    """the ground the game draws at (x, y): the higher of the bilinear surface and the two triangles each cell is drawn
    as (split along (i+1, j)-(i, j+1): web/src/terrain.js, blender/common.py ground_top)"""
    fx, fy = (x + half) / step, (y + half) / step
    i, j = int(math.floor(fx)), int(math.floor(fy))
    ax, ay = fx - i, fy - j
    a, b, c, d = H[j, i], H[j, i + 1], H[j + 1, i], H[j + 1, i + 1]
    bil = a * (1 - ax) * (1 - ay) + b * ax * (1 - ay) + c * (1 - ax) * ay + d * ax * ay
    tri = a + (b - a) * ax + (c - a) * ay if ax + ay <= 1 else d + (c - d) * (1 - ax) + (b - d) * (1 - ay)
    return float(max(bil, tri))


def grade(Hn, X, Y, gx, step, half, kerb, sample, protect, keep, halls, cut=None):
    """The deck's cells (those the band touches, but any with a node in protect: other decks' and walls' cells), its
    outline (north of the kerb's back, off the halls) and its height; the nodes inside it taken down under it.
    protect, keep: node masks (keep: the halls' feet).  Returns dict(cells, poly, h, nodes, info); h on the working
    datum, as the ground was before (the deck's outer edges run as the ground does).  cut: a polygon another deck laid
    after it carries (동문회관 앞 비탈: alumni97.front_cut), left out of its outline"""
    H0 = Hn.copy()
    # (the ground as it was, bilinear: along the cells' sides that is the ground as drawn; inside them the deck does not
    # copy the drawn triangles' facets, whose normals the ground smooths and a deck would show)
    h0 = lambda x, y: sample(H0, half, step, x, y)
    hf = surface(kerb, h0)
    # every node from a cell's diagonal into the road to REACH behind the sidewalk is the deck's (all four of its cells
    # are): the deck's outer edges join nodes past its ramp, where it is the ground as it was, and no cell drawn with a
    # node left high reaches the sidewalk
    B = band(kerb)
    x0, y0, x1, y1 = B.bounds
    m = (X > x0 - step) & (X < x1 + step) & (Y > y0 - step) & (Y < y1 + step)
    S_, O_ = kerb.so(X[m], Y[m])
    on = (O_ > -PIN_O) & (O_ < width(S_) + REACH) & (run_w(S_) > 0.0)
    jj, ii = np.nonzero(m)
    cells = {(int(j) - a, int(i) - b) for j, i in zip(jj[on], ii[on]) for a in (0, 1) for b in (0, 1)}
    all_cells = set(cells)
    held = {(j + a, i + b) for j, i in zip(*np.nonzero(protect | keep)) for a in (-1, 0) for b in (-1, 0)}
    cells -= held
    # (north of the kerb's back: from the line KERB_B out to well past the band, over the runs and a little past)
    s0, s1 = RUNS[0][0], RUNS[-1][1]
    ss = np.arange(s0, s1 + 1e-6, 0.5)
    lo = np.stack(kerb.at(ss, KERB_B), 1)
    hi = np.stack(kerb.at(ss, 40.0), 1)
    north = Polygon([tuple(p) for p in lo] + [tuple(p) for p in hi[::-1]]).buffer(0)
    poly = unary_union([box(gx[i], gx[j], gx[i] + step, gx[j] + step) for j, i in cells]).intersection(north) \
        .difference(unary_union(halls).buffer(0.3) if halls else Polygon())
    # the nodes all four of whose cells are the deck's: under it
    inner = [(j, i) for j, i in {(j + a, i + b) for j, i in cells for a in (0, 1) for b in (0, 1)}
             if all((j - a, i - b) in cells for a in (0, 1) for b in (0, 1))]
    # (within a cell's diagonal of the kerb, the road's side too: at the road's surface, so that the ground under the
    # kerb and along the road's edge is the road's; further in, under the road's level: no triangle of the ground drawn
    # between them and the nodes past the deck comes up through the sidewalk or the bank's ramp)
    zroad = road_z(kerb, h0)
    for j, i in inner:
        s_, o_ = kerb.so(np.array([X[j, i]]), np.array([Y[j, i]]))
        s_, o_ = float(s_[0]), float(o_[0])
        if float(run_w(s_)) <= 0.0:
            continue
        Hn[j, i] = zroad(s_) if o_ < PIN_O else min(Hn[j, i], zroad(s_) - 0.1)
    # the deck CLEAR over the ground as it now is wherever that still comes up into the bank's ramp (by a hall's foot,
    # whose nodes stay): 2.5 cm (dwb_deck) let the ground's triangles show through the deck's in teeth
    H1 = Hn.copy()
    h = lambda x, y: max(hf(x, y), top(H1, half, step, x, y) + CLEAR)
    d = Hn - H0
    # (no deck over a cell none of whose nodes moved: the ground there is as it was, and a deck 2.5 cm over it shimmers.
    # Each side of such a cell joins two nodes that did not move, so the deck's edge there is the ground's)
    moved = {(j, i) for j, i in inner if abs(d[j, i]) > 0.01}
    cells = {(j, i) for j, i in cells if any((j + a, i + b) in moved for a in (0, 1) for b in (0, 1))}
    # (nor off the sidewalk over a cell with a node that stayed above the deck, by a hall's foot: the deck would copy
    # the ground's triangles there in facets; the ground draws that bank, down to the deck's edge)
    walk, inner_set = sidewalk(kerb), set(inner)
    high = lambda q: q not in inner_set and H1[q] > hf(X[q], Y[q]) + 0.05
    cells = {(j, i) for j, i in cells
             if not (any(high((j + a, i + b)) for a in (0, 1) for b in (0, 1))
                     and not box(gx[i], gx[j], gx[i] + step, gx[j] + step).intersects(walk))}
    poly = poly.intersection(unary_union([box(gx[i], gx[j], gx[i] + step, gx[j] + step) for j, i in cells]))
    if cut is not None:
        poly = poly.difference(cut)
    info = dict(cells=len(cells), held=len(held & all_cells), nodes=len(inner),
                down=(round(float(d.min()), 2), round(float(d.max()), 2)), m2=round(poly.area, 1))
    return dict(cells=cells, poly=poly, h=h, nodes=inner, info=info)
