"""제2공학관의 벽과 창 (reference/고증/3.8.2 「제2공학관의 벽과 창」): read off the school's photo of 1994 - 1995
(reference/학교홈페이지/eng2.jpg), the south face and the east end seen from the south-east.

White square tiles with a dark joint at every sill and head.  Each long face is a row of broad windows either side of the bow:
ten west of it and six east, 4.17 - 4.18 m apart on both sides (the corner's pier 1.1 m), which is how the count was checked.
The bow has an unbroken band of glass each storey, its sill lower over the middle three of its five facets; the second storey
over the plaza has the same band across the four middle bays of the east part.  The plaza's storey is dark glass between the
piers, in those four bays without piers and on down into the sunken garden.  The round stair at the east end is open on its south
half on each storey from the third over the garden up.  The north face and the west end are not in the photo: the north face takes
the south's windows, the west end and the north half of the stairs are plain.

generic.build_generic calls edge() for its walls instead of wall_edge (campus.json `facade`: tools/eng97.py late_halls); nothing
here draws from the halls' random stream.
"""
import math
from mathutils import Vector
from common import ground
import windows

PITCH, PIER_W = 4.175, 0.92         # the windows' spacing and the pier between two
CORNER, AT_BOW = 1.1, 0.6           # the pier at the hall's corner, at the bow
SILL, HEAD = 0.95, 2.8              # over each floor
LOW = 0.55                          # the bands' lower middle
FULL = (0.15, 3.0)                  # the plaza storey's glass
DEPTH = 0.25
JOINT = 'concrete_dark'
# the outline's edges (tools/eng97.py _hall97: counter-clockwise from the south-west corner)
SW, S_BOW, SE, ROUND_E, N_E, N_BOW, N_W = 0, range(1, 6), 6, range(8, 12), 13, range(14, 19), 19
STAIR_OPEN = (8, 9)                 # the round stair's two facets towards the south
STAIR_Z = (1.3, 2.75)
BAND4 = (0.17, 0.78)                # where the east part's band is lower, as a share of its length


def bays(L, n, bow_first):
    """the windows' [s0, s1] along a straight wall L long; bow_first: its start is at the bow"""
    a, b = (AT_BOW, CORNER) if bow_first else (CORNER, AT_BOW)
    w = (L - a - b - (n - 1) * PIER_W) / n
    return [(a + k * (w + PIER_W), a + k * (w + PIER_W) + w) for k in range(n)]


def edge(mb, poly, i, z0, z1, nf, fh, st, door):
    """the wall on edge i of the outline; door: (edge, s), generic.entry_edge's"""
    import generic
    import landmarks as LM
    a2, b2 = poly[i], poly[(i + 1) % len(poly)]
    a, b = Vector((*a2, 0)), Vector((*b2, 0))
    t = b - a
    L = t.length
    t /= L
    n = Vector((t.y, -t.x, 0))
    wall = st['wall']

    def P(s, z, d=0.0):
        p = a + t * s + n * d
        return (p.x, p.y, z)

    bow = i in S_BOW or i in N_BOW
    straight = {SW: (10, False), SE: (6, True), N_E: (7, False), N_W: (10, True)}.get(i)
    low = bow and (i - (S_BOW if i in S_BOW else N_BOW)[0]) in (1, 2, 3)
    mb.quad(P(0, z0 - 4), P(L, z0 - 4), P(L, z0), P(0, z0), wall, smooth='fd%d' % len(mb.faces))
    for f in range(nf):
        zf = z0 + f * fh
        top = z1 if f == nf - 1 else zf + fh
        if door and door[0] == i and f == 1:
            generic.porch(mb, a2, b2, 0.0, L, zf, fh, st, 'modern', door[2])
            continue
        if i in STAIR_OPEN and f >= 2:
            zs, zh = zf + STAIR_Z[0], zf + STAIR_Z[1]
            s0, s1 = (0.25, L) if i == STAIR_OPEN[0] else (0.0, L - 0.1)
            LM.wall_holes(mb, P, 0.0, L, zf, top, wall, [(s0, s1, zs, zh)])
            stair_bay(mb, P, s0, s1, zs, zh, zf, i == STAIR_OPEN[0])
            joints(mb, P, L, zs, zh)
            continue
        ops = openings(i, f, L, zf, straight, bow, low)
        ops = [o for o in (clear(P, o) for o in ops) if o]
        LM.wall_holes(mb, P, 0.0, L, zf, top, wall, [o[:4] for o in ops])
        for o in ops:
            glaze(mb, P, L, o, st, f)
        joints(mb, P, L, zf + SILL, zf + HEAD, [o[:4] for o in ops])


def openings(i, f, L, zf, straight, bow, low):
    """[s0, s1, sill, head, kind]: 'win' a window of its own, 'band' glass between mullions, 'hall' the plaza storey's glass"""
    if bow:
        if f == 0:
            return []
        if f == 1:
            return [(0.0, L, zf + FULL[0], zf + FULL[1], 'hall')]
        return [(0.0, L, zf + SILL - (LOW if low else 0.0), zf + HEAD, 'band')]
    if not straight:
        return []
    W = bays(L, *straight)
    if f == 1:
        out = [(*w, zf + FULL[0], zf + FULL[1], 'hall') for w in W]
        if i == SE:
            out = [out[0], (W[1][0], W[4][1], zf, zf + FULL[1], 'hall'), (*W[5], zf + SILL, zf + FULL[1], 'hall')]
        return out
    if i == SE and f == 0:                          # (the glass of the storey over it, down to the garden)
        return [(*W[0], zf + SILL, zf + HEAD, 'win'), (W[1][0], W[4][1], zf + 0.35, zf + 3.8, 'hall'), (*W[5], zf + SILL, zf + HEAD, 'win')]
    if i == SE and f == 2:
        s0, s1 = W[1][0], W[4][1]
        c0, c1 = s0 + (s1 - s0) * BAND4[0], s0 + (s1 - s0) * BAND4[1]
        return [(*W[0], zf + SILL, zf + HEAD, 'win'), (s0, c0, zf + SILL, zf + HEAD, 'band'), (c0, c1, zf + SILL - LOW, zf + HEAD, 'band'),
                (c1, s1, zf + SILL, zf + HEAD, 'band'), (*W[5], zf + SILL, zf + HEAD, 'win')]
    return [(*w, zf + SILL, zf + HEAD, 'win') for w in W]


def clear(P, o):
    """the opening over the ground before it, or None where the ground buries it"""
    s0, s1, zs, zh, kind = o
    g = max(ground(*P(s0 + (s1 - s0) * k, 0.0, 0.6)[:2]) for k in (0.1, 0.5, 0.9))
    if g > zs - 0.1:
        if kind == 'win' or g > zh - 1.2:
            return None
        zs = g + 0.15
    return (s0, s1, zs, zh, kind)


def glaze(mb, P, L, o, st, f):
    """the glass of an opening back in the wall, its frame and its reveals"""
    import landmarks as LM
    s0, s1, zs, zh, kind = o
    d, fw, F = DEPTH, 0.06, st['frame']
    wall = st['wall']
    if kind == 'hall' and zs < zh - 3.5 or kind == 'hall' and f == 0:      # (one sheet over two storeys: no sill, no head between)
        edges = ()
    else:
        edges = ('sill', 'head')
    if 'sill' in edges or f == 0:
        mb.quad(P(s0, zs, 0), P(s0, zs, -d), P(s1, zs, -d), P(s1, zs, 0), 'stone_trim')
    if 'head' in edges:
        mb.quad(P(s1, zh, 0), P(s1, zh, -d), P(s0, zh, -d), P(s0, zh, 0), wall)
    if s0 > 0.01:
        mb.quad(P(s0, zh, 0), P(s0, zh, -d), P(s0, zs, -d), P(s0, zs, 0), wall)
    if s1 < L - 0.01:
        mb.quad(P(s1, zs, 0), P(s1, zs, -d), P(s1, zh, -d), P(s1, zh, 0), wall)
    w = s1 - s0
    if kind == 'win':
        cell = windows.glass(mb, P, s0, s1, zs, zh, d, st, False)
        zt = zs + (zh - zs) * windows.TRANSOM_AT
        bars = [s0 + w * k / 3 for k in (1, 2)]
        windows.aircon(mb, P, s0, s1, zs, zh, d, st, cell, f)
    else:
        m = max(1, int(round(w / (1.35 if kind == 'band' else 1.6))))
        bars = [s0 + w * k / m for k in range(1, m)]
        LM.glass_run(mb, P, s0, s1, zs, zh, -d, bars[1::2], hall=True if kind == 'hall' else None)
        zt = zh - 0.55 if kind == 'band' else zs + 2.15 if zh - zs > 2.7 else zh - 0.5
        if s0 < 0.01:
            bars = [0.03] + bars
    for s in bars:
        LM.bar(mb, P, s, zs, s, zh, fw, -d, -d + 0.06, F)
    for z in (zs + fw / 2, zt, zh - fw / 2):
        LM.bar(mb, P, s0, z, s1, z, fw, -d, -d + 0.05, F)


def joints(mb, P, L, zs, zh, ops=()):
    """the dark joints in the tiles at the sills' and the heads' height, left out across glass that runs past them"""
    for z0, z1 in ((zs - 0.05, zs), (zh, zh + 0.05)):
        s = 0.0
        for a, b in sorted((o[0], o[1]) for o in ops if o[2] < z0 and o[3] > z1) + [(L, L)]:
            if a - s > 0.05:
                mb.quad(P(s, z0, 0.012), P(a, z0, 0.012), P(a, z1, 0.012), P(s, z1, 0.012), JOINT)
            s = max(s, b)


def stair_bay(mb, P, s0, s1, zs, zh, zf, first):
    """the open storey of the round stair: its parapet's back, floor, ceiling and the wall behind, in the shade"""
    D, M = 1.9, 'plaster_grey'
    mb.quad(P(s0, zf + 0.1, 0), P(s1, zf + 0.1, 0), P(s1, zf + 0.1, -D), P(s0, zf + 0.1, -D), M)
    mb.quad(P(s0, zh, 0), P(s1, zh, 0), P(s1, zh, -D), P(s0, zh, -D), M)
    mb.quad(P(s0, zf, -D), P(s1, zf, -D), P(s1, zh, -D), P(s0, zh, -D), M)
    mb.quad(P(s1, zf, -0.15), P(s0, zf, -0.15), P(s0, zs, -0.15), P(s1, zs, -0.15), M)
    mb.quad(P(s0, zs, -0.15), P(s1, zs, -0.15), P(s1, zs, 0), P(s0, zs, 0), 'stone_trim')
    s = s0 if first else s1
    mb.quad(P(s, zf, 0), P(s, zf, -D), P(s, zh, -D), P(s, zh, 0), M)
