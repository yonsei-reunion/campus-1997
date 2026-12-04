"""대강당 앞 진입로 머리와 그 동쪽 관목 띠의 땅 (tools/build_campus.py AUD_RAMP; reference/고증/4.5 「진입로」 「게임」).
tools/build_campus.py 가 늦게(심기와 다른 땅 고치기가 다 끝난 뒤, 지형을 쓰기 전에) 부른다.

    R = audramp97.ramp(AUD_RAMP)                                       # 진입로의 틀(볼라드 · 방위 · 폭 · 높이)
    audramp97.trim_bank(AUD_BANK['sections'], R, h)                    # 둑 덮개는 서쪽 연석 0.7 m 너머까지만
    d = audramp97.grade(Hn, X, Y, gx, step, half, R, sample, sections, keep_out, halls)
    out['med_west']['top'] += dwb_deck(d['cells'], d['poly'], d['h'])  # (terrain_drape, 걷는 면)

The drive climbs 4.3 m in 22 m (20 %) on a bearing of 38 deg, level across its 4.7 m carriageway and the 1.8 m walk
up its east side; east of the walk the strip of clipped shrubs (4.45 m) goes down to the yard before 학생회관 별관 at
the street's level.  The 5 m grid cannot hold that: on it the drive's upper half twisted (its east half and the walk
0.6 - 1.4 m under the drive's level at t 14 - 18, a ridge 0.7 m high along x 20 where the strip's top nodes stood),
and 대강당's bank (blender/landmarks.py aud_bank, terrain_drape) drew its "ground beyond" 12.55 m out from s 449,
right over the drive's head at the grid's bilinear heights: 0.3 m over and under the ground's own triangles, a
triangular hole where its outer edge jumped from 7.7 to 12.55 m between two sections (the walker sank 0.4 - 0.8 m
there, in the middle of the drive).  A player's note there (2026-12-04): 「이 근처 바닥이 고르지가 않어」.

So, as the other decks over the grid (sswalk97, appen97 bank_grade): every node on the drive, its walk and the strip
(t T0 .. T1 along it from the middle bollard, o from the west kerb to O_NODE east of the middle) goes down under a deck
over all its cells; the deck is the drive's level across the carriageway and the walk, the strip eased (S-curve)
from the walk's edge down to the ground as it was at its foot, and beyond the strip and past the head the ground as
it was (bilinear, as sswalk97: a deck copying the triangles shows facets the terrain's normals hide).  The bank's
sections that cross the drive's west kerb end 0.7 m past it (as the wedge's already did), their outer points on the
deck's height; the deck takes the rest of the cells (not under the bank, not in the halls).

Frame: campus metres, x east, y north; t up the drive from the middle bollard, o across it (+ east).  Heights on the
builder's working datum (Hn's); datum.heights takes med_west's and aud_bank's to sea level.  Nothing here draws from a
random stream.
"""
import math

import numpy as np
import shapely
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

T0, T1 = 2.0, 23.5        # nodes from here to here up the drive go under the deck (the bollards at 0, the head at 22)
O_NODE = 9.1              # ... from the west kerb to this far east of the middle (the strip's foot at 8.6, + 0.5)
EASE_T = (3.0, 5.0)       # the drive's surface from the ground as it was below it (blended in over these t) ...
HEAD_T = (21.5, 23.0)     # ... and back to the ground as it was past the head (the terrace: build_campus aud_terrace_z)
PAST_KERB = 0.7           # the bank's sections end this far over the drive's west kerb (the wedge's: aud_bank_top + 1)
UNDER = 0.06              # the nodes this far under the deck at least
OVERLAP = PAST_KERB + 0.1 # the deck reaches this far under the bank's drape, from the kerb (the drape 1.5 cm over it)
CLEAR = 0.01              # the deck at least this far over the ground's own triangles (+ dwb_deck's 2.5 cm)


def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3.0 - 2.0 * t)


def ramp(A):
    """the drive's frame from build_campus.py AUD_RAMP: foot (the middle bollard), up, across (east), widths, heights"""
    ru = np.array([math.sin(math.radians(A['bearing'])), math.cos(math.radians(A['bearing']))])
    return dict(f=np.array(A['foot'], float), ru=ru, rn=np.array([ru[1], -ru[0]]), w=A['w'], walk=A['walk'],
                band=A['band'], run=A['run'], z0=A['z0'], z1=A['z1'], mouth=A['mouth'])


def to(R, x, y):
    d = np.array([x, y], float) - R['f']
    return float(d @ R['ru']), float(d @ R['rn'])


def xy(R, t, o):
    p = R['f'] + R['ru'] * t + R['rn'] * o
    return float(p[0]), float(p[1])


def drive_z(R, t):
    return R['z0'] + (R['z1'] - R['z0']) * min(R['run'], max(0.0, t)) / R['run']


def surface(R, h0):
    """(working datum) the deck's height at (x, y): the drive's level over the carriageway and the walk, the strip
    eased down to the ground as it was at its foot, the ground as it was beyond it, below EASE_T and past HEAD_T"""
    o_walk = R['w'] / 2 + R['walk']                 # (the walk's east edge: the strip's top)
    o_foot = o_walk + R['band']                     # (the strip's foot)

    def h(x, y):
        t, o = to(R, x, y)
        g = h0(x, y)
        if o >= o_foot:
            return g
        d = drive_z(R, t)
        if o > o_walk:
            fx, fy = xy(R, t, o_foot)
            foot = min(d, h0(fx, fy))
            m = d + (foot - d) * smooth((o - o_walk) / R['band'])
        else:
            m = d
        w = smooth((t - EASE_T[0]) / (EASE_T[1] - EASE_T[0])) * smooth((HEAD_T[1] - t) / (HEAD_T[1] - HEAD_T[0]))
        return g + (m - g) * w
    return h


def kerb_cross(R, x, y, ang):
    """where the ray from a bank section's wall foot (x, y) into the bank (heading ang) meets the drive's west kerb:
    (metres along the ray, t along the drive), or None"""
    n = np.array([math.cos(ang), math.sin(ang)])
    k0 = R['f'] - R['rn'] * R['w'] / 2
    m = np.array([[n[0], -R['ru'][0]], [n[1], -R['ru'][1]]])
    if abs(np.linalg.det(m)) < 1e-6:
        return None
    a, l = np.linalg.solve(m, k0 - (x, y))
    return float(a), float(l)


def in_model(R, x, y):
    t, o = to(R, x, y)
    return T0 - 1.0 <= t <= T1 and -R['w'] / 2 - 0.5 <= o <= O_NODE


def trim_bank(sections, R, h):
    """The bank's sections whose ray meets the drive's west kerb on the drive (from its mouth to 1 m past the head)
    end PAST_KERB over it; their outer points (the top edge, halfway, the end: + 4 cm as build_campus lays them) on
    the deck's height h where they are over the drive.  In place.  Returns how many were shortened."""
    n_cut = 0
    for sec in sections:
        s, x, y, ang = sec[:4]
        to_, ex = sec[10], sec[11]
        c = kerb_cross(R, x, y, ang)
        if c is not None and -R['mouth'] <= c[1] <= R['run'] + 1.0 and c[0] > to_ and ex > c[0] + PAST_KERB + 1e-3:
            sec[11] = ex = round(max(to_ + 0.3, c[0] + PAST_KERB), 3)
            n_cut += 1
        n = (math.cos(ang), math.sin(ang))
        for k, o in ((7, to_), (8, (to_ + ex) / 2), (9, ex)):
            px, py = x + n[0] * o, y + n[1] * o
            if in_model(R, px, py) and to(R, px, py)[1] >= -R['w'] / 2 - 0.05:
                sec[k] = round(float(h(px, py)) + 0.04, 3)
    return n_cut


def bank_poly(sections, gap):
    """the ground the bank's drape covers (from the wall's face to each section's end), as one polygon"""
    rows = [sec for sec in sections if not (gap[0] < sec[0] < gap[1])]
    parts = []
    for a, b in zip(rows[:-1], rows[1:]):
        if a[0] <= gap[0] + 1e-3 and b[0] >= gap[1] - 1e-3:
            continue
        pa = lambda sec, o: (sec[1] + math.cos(sec[3]) * o, sec[2] + math.sin(sec[3]) * o)
        q = Polygon([pa(a, 0.0), pa(b, 0.0), pa(b, b[11]), pa(a, a[11])]).buffer(0)
        if q.area > 1e-3:
            parts.append(q)
    return unary_union(parts).buffer(0.02).buffer(-0.02)


def grade(Hn, X, Y, gx, step, half, R, sample, sections, gap, keep_out, halls, top):
    """The deck's cells (those round every node on the drive, its walk and the strip, from T0 to T1), its outline (off
    the bank's drape, the halls and keep_out) and its height; the nodes taken down under it.  keep_out: what the
    deck's cells must not reach (백양로's sidewalk and street, west of the wall's face): a node whose cells reach it
    stays.  top(H, x, y): the ground as drawn.  Returns dict(cells, poly, h, nodes, info); h on the working datum."""
    H0 = Hn.copy()
    h0 = lambda x, y: sample(H0, half, step, x, y)
    hs = surface(R, h0)
    ny, nx = X.shape
    cell = lambda j, i: box(gx[i], gx[j], gx[i] + step, gx[j] + step)
    jj, ii = np.nonzero((np.abs(X - R['f'][0] - R['ru'][0] * 12) < 30) & (np.abs(Y - R['f'][1] - R['ru'][1] * 12) < 30))
    nodes = []
    for j, i in zip(jj.tolist(), ii.tolist()):
        t, o = to(R, X[j, i], Y[j, i])
        if not (T0 <= t <= T1 and -R['w'] / 2 <= o <= O_NODE):
            continue
        cs = [(j + dj, i + di) for dj in (-1, 0) for di in (-1, 0)]
        if any(keep_out.intersects(cell(*c)) for c in cs):
            continue
        nodes.append((j, i))
    cells = sorted({(j + dj, i + di) for j, i in nodes for dj in (-1, 0) for di in (-1, 0)})
    # (under the bank's strip over the drive, OVERLAP: the bank's walked faces, padded 5 cm at their corners, left slits
    # 0.1 - 0.2 m wide there that a ray from above went through to the ground 1 - 2 m down)
    covered = unary_union([bank_poly(sections, gap).buffer(-OVERLAP)] + list(halls))
    poly = unary_union([cell(*c) for c in cells]).difference(covered)
    # each node under the lowest of the deck over its four cells (the parts of them the deck covers; under the bank's
    # drape the ground is already under it): then no triangle of those cells reaches through
    moved = []
    for j, i in nodes:
        lo = float(H0[j, i])
        for dj in (-1, 0):
            for di in (-1, 0):
                c = cell(j + dj, i + di).intersection(poly)
                if c.is_empty:
                    continue
                x0, y0 = gx[i + di], gx[j + dj]
                for a in np.linspace(0, step, 9):
                    for b in np.linspace(0, step, 9):
                        if c.buffer(1e-6).contains(shapely.Point(x0 + a, y0 + b)):
                            lo = min(lo, hs(x0 + a, y0 + b) - UNDER)
        if lo < Hn[j, i] - 1e-4:
            moved.append(((j, i), round(float(Hn[j, i] - lo), 2)))
            Hn[j, i] = lo
    h = lambda x, y: max(hs(x, y), top(Hn, x, y) + CLEAR)
    t_at = [round(to(R, X[j, i], Y[j, i])[0], 1) for (j, i), _ in moved]
    info = 'nodes %d (down %.2f .. %.2f m, t %.1f .. %.1f), cells %d, deck %.0f m2' % (
        len(moved), min((d for _, d in moved), default=0), max((d for _, d in moved), default=0),
        min(t_at, default=0), max(t_at, default=0), len(cells), poly.area)
    return dict(cells=set(cells), poly=poly, h=h, hs=hs, nodes=[n for n, _ in moved], info=info)
