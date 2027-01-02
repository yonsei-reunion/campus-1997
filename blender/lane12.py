"""Four houses on 연세로12길 round 만화공화국's, each of its own shape (tools/lane12_97.py; reference/고증/4.10.14.2): the
wedge-shaped house of three storeys opposite it, the brick one with bay windows east of that, the low house west of it,
the five storeys of stone against its east side.
Called from blender/town.py landmarks() for town['sites']; nothing here draws from the town's random streams.

Walls are blender/yrofront.py's faces: openings cut out of them, the glass set back, sills.  Heights in the tables are
over the sea: `sea` is the floor's, so z - sea is the height over the floor."""
import math
import random

from mathutils import Vector
from mathutils.geometry import tessellate_polygon

from yrofront import Face, rect, box, row, window, shop, stair_bay, SHOP_H

SILVER = 'frame_silver'


def _flat(mb, pts, z, mat, down=False):
    for tri in tessellate_polygon([[Vector((p[0], p[1], 0.0)) for p in pts]]):
        q = [pts[k] for k in tri]
        up = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) > 0
        if up == down:
            q = q[::-1]
        mb.face([(p[0], p[1], z) for p in q], mat)


def _inset(o, d):
    """a counter-clockwise outline moved in by d"""
    F = [Face(o[i], o[(i + 1) % len(o)], 0.0) for i in range(len(o))]
    out = []
    for i in range(len(o)):
        e, f = F[i - 1], F[i]
        a, b = e.a - e.n * d, f.a - f.n * d
        den = e.t.x * f.t.y - e.t.y * f.t.x
        s = ((b.x - a.x) * f.t.y - (b.y - a.y) * f.t.x) / den
        out.append((a.x + e.t.x * s, a.y + e.t.y * s))
    return out


class House:
    def __init__(self, mb, d):
        self.mb, self.d = mb, d
        self.o = [tuple(p) for p in d['outline']]
        self.zw = d['base']
        self.foot = d['foot'] - d['base']
        self.top = d['top'] - d['base']
        self.Z = lambda z: z - d['sea']

    def face(self, i, pts=None):
        o = pts or self.o
        return Face(o[i % len(o)], o[(i + 1) % len(o)], self.zw)

    def roof(self, deck, coping, t=0.2, mat='concrete', out=0.04):
        """the parapet: its coping, its inside, the roof's floor"""
        mb, inn = self.mb, _inset(self.o, t)
        n = len(inn)
        for i in range(n):
            a, b = self.o[i], self.o[(i + 1) % n]
            p, q = inn[i], inn[(i + 1) % n]
            z = self.zw + self.top
            mb.face([(*a, z), (*b, z), (*q, z), (*p, z)], coping)
            mb.face([(*q, self.zw + deck), (*p, self.zw + deck), (*p, z), (*q, z)], 'concrete')
            F = self.face(i)
            rect(mb, F, 0, F.L, self.top - 0.12, self.top, coping, out)
            mb.quad(F.P(0, self.top, 0), F.P(0, self.top, out), F.P(F.L, self.top, out), F.P(F.L, self.top, 0), coping)
            mb.quad(F.P(F.L, self.top - 0.12, 0), F.P(F.L, self.top - 0.12, out), F.P(0, self.top - 0.12, out), F.P(0, self.top - 0.12, 0), coping)
        _flat(mb, inn, self.zw + deck, mat)


def _board(mb, F, s0, s1, z0, z1, face, d=0.16, rim='frame_silver'):
    """a board with no name on it (its words are not known): a light face in a thin rim"""
    box(mb, F, s0, s1, z0, z1, 0.0, d, rim)
    rect(mb, F, s0 + 0.06, s1 - 0.06, z0 + 0.06, z1 - 0.06, face, d + 0.005)
    n = max(1, round((s1 - s0) / 1.8))                       # (its sheets' joints)
    for k in range(1, n):
        s = s0 + (s1 - s0) * k / n
        rect(mb, F, s - 0.008, s + 0.008, z0 + 0.06, z1 - 0.06, rim, d + 0.008)


def _pipe(mb, F, s, z0, z1):
    """a rain pipe down a wall"""
    c = F.xy(s, 0.09)
    mb.cylinder(c, 0.04, F.zw + z0, F.zw + z1, 'paint_grey', seg=8, cap_top=False)
    z = z0 + 1.2
    while z < z1:
        box(mb, F, s - 0.08, s + 0.08, z, z + 0.04, 0.0, 0.15, 'metal_dark')
        z += 2.4


def wedge(mb, d):
    """three storeys on a three-cornered lot: light brown brick, six small windows over three wide ones on the lane, the
    stair in the west corner behind an upright strip of glass, its head over the roof"""
    h = House(mb, d)
    Z, top = h.Z, h.top
    hd = Z(d['head_top'])
    sp = dict(wall='yro_brick_tan', glass='glass', frame=SILVER, trim='concrete')
    W = sp['wall']
    # ---- the front
    F = h.face(0)
    door0, door1 = d['door']
    zm = Z(27.4)
    t, m = d['top_win'], d['mid_win']
    rect(mb, F, 0, F.L, h.foot, 0, 'concrete')
    row(mb, F, 0, F.L, zm, top, [(s - t['w'] / 2, s + t['w'] / 2, 'sash', 1) for s in t['at']], Z(t['z'][0]), Z(t['z'][1]), sp)
    row(mb, F, 0, F.L, SHOP_H, zm, [(a, b, 'sash', 3) for a, b in m['at']], Z(m['z'][0]), Z(m['z'][1]), sp)
    rect(mb, F, 0, door0 - 0.1, 0, SHOP_H, W)
    stair_bay(mb, F, door0 - 0.1, door1 + 0.1, W)
    rng = random.Random(199712)
    mid = (door1 + 0.1 + F.L - 0.2) / 2
    shop(mb, F, door1 + 0.1, mid, W, 5, rng)
    shop(mb, F, mid, F.L - 0.2, W, 1, rng)
    rect(mb, F, F.L - 0.2, F.L, 0, SHOP_H, W)
    _board(mb, F, door1 + 0.15, mid - 0.1, 2.35, 3.1, 'paint_white')
    _board(mb, F, mid + 0.1, F.L - 0.25, 2.35, 3.1, 'canvas_cream')
    _pipe(mb, F, F.L - 0.12, 0.05, top - 0.15)
    # ---- east, and the north wall with the strip behind it
    o = h.o
    F = h.face(1)
    rect(mb, F, 0, F.L, h.foot, top, W)
    N = h.face(2)
    a, b, dp, zr = d['back']
    zr = Z(zr)
    rect(mb, N, 0, N.L, zr, top, W)
    rect(mb, N, b, N.L, h.foot, zr, W)
    B = Face(N.xy(a, dp), N.xy(b, dp), h.zw)
    rect(mb, B, 0, B.L, h.foot, 0, 'concrete')
    row(mb, B, 0, B.L, 0, Z(26.6), [(1.9, 2.9, 'sash', 2), (4.1, 5.1, 'sash', 2)], Z(24.7), Z(25.9), sp)
    row(mb, B, 0, B.L, Z(26.6), zr, [(1.9, 2.9, 'sash', 2), (4.1, 5.1, 'sash', 2)], Z(27.7), Z(28.8), sp)
    for p, q in ((N.xy(a), N.xy(a, dp)), (N.xy(b, dp), N.xy(b))):
        S = Face(p, q, h.zw)
        rect(mb, S, 0, S.L, h.foot, zr, W)
    q = [N.xy(a, dp), N.xy(b, dp), N.xy(b), N.xy(a)]
    _flat(mb, q, h.zw + zr, 'roof_cement')
    # ---- the west wall: a light panel round a window under the stair's head
    F = h.face(3)
    a, b, z0, z1 = d['panel']
    w0, w1, zs, zh = d['panel_win']
    z0, z1, zs, zh = Z(z0), Z(z1), Z(zs), Z(zh)
    sp2 = dict(sp, wall='yro_white', reveal='yro_white')
    rect(mb, F, 0, F.L, h.foot, 0, 'concrete')
    rect(mb, F, 0, F.L, 0, z0, W)
    rect(mb, F, 0, a, z0, z1, W)
    rect(mb, F, b, F.L, z0, z1, W)
    row(mb, F, a, b, z0, z1, [(w0, w1, 'sash', 2), (0.85, 1.2, 'fixed', 1), (3.4, 3.75, 'fixed', 1)], zs, zh, sp2)
    rect(mb, F, 0, F.L, z1, top, W)
    # ---- the cut corner: the stair's upright glass
    F = h.face(4)
    a, b, z0, z1 = d['strip']
    z0, z1 = Z(z0), Z(z1)
    rect(mb, F, 0, F.L, h.foot, 0, 'concrete')
    rect(mb, F, 0, F.L, 0, z0, W)
    row(mb, F, 0, F.L, z0, hd, [(a, b, 'fixed', 1)], z0 + 0.1, z1, sp)
    n = 7
    for k in range(1, n):
        z = z0 + 0.1 + (z1 - z0 - 0.1) * k / n
        rect(mb, F, a, b, z - 0.035, z + 0.035, SILVER, -0.1)
    # ---- the roof, the stair's head
    deck = Z(d['deck'])
    h.roof(deck, 'concrete')
    H = [tuple(p) for p in d['head']]
    for i in range(len(H)):
        F = h.face(i, H)
        if i == 3:                                           # (the cut corner's: drawn with the strip)
            continue
        # (the head's west wall stands over the west wall of the house, the others on the roof)
        z0 = top if i == 2 else deck
        if i == 0:
            row(mb, F, 0, F.L, z0, hd, [(1.1, 1.9, 'fixed', 1)], deck + 0.05, hd - 0.15, dict(sp, glass='door_frame'), sill=False)
        else:
            rect(mb, F, 0, F.L, z0, hd, W)
    for i in range(len(H)):
        F = h.face(i, H)
        box(mb, F, -0.03, F.L + 0.03, hd - 0.14, hd, 0.0, 0.05, 'concrete')
    _flat(mb, H, h.zw + hd, 'concrete')


def _bay(mb, F, b, zz, Z):
    """a bay window: a stone slab under and over it, glass on three sides in white frames"""
    w0, w1, g0, g1 = b
    zu, zs, zh = (Z(z) for z in zz)
    out = 0.45
    plan = [(w0, 0.0), (g0, out), (g1, out), (w1, 0.0)]
    grow = [(w0 - 0.1, 0.0), (g0 - 0.06, out + 0.1), (g1 + 0.06, out + 0.1), (w1 + 0.1, 0.0)]
    low = [(w0 + 0.12, 0.0), (g0 + 0.1, out - 0.14), (g1 - 0.1, out - 0.14), (w1 - 0.12, 0.0)]

    def slab(pl, pb, z0, z1, lid=True):
        for (s0, d0), (s1, d1), (r0, e0), (r1, e1) in zip(pl, pl[1:], pb, pb[1:]):
            mb.quad(F.P(r0, z0, e0), F.P(r1, z0, e1), F.P(s1, z1, d1), F.P(s0, z1, d0), 'stone_trim')
        if lid:
            mb.quad(*[F.P(s, z1, e) for s, e in (pl[0], pl[1], pl[2], pl[3])], 'stone_trim')
        mb.quad(*[F.P(s, z0, e) for s, e in (pb[3], pb[2], pb[1], pb[0])], 'stone_trim')
    slab(grow, grow, zs - 0.1, zs)
    slab(grow, low, zu, zs - 0.1, lid=False)                 # (its moulding in to the wall)
    slab(grow, grow, zh, zh + 0.12)
    for k, (p, q) in enumerate(zip(plan, plan[1:])):
        G = Face(F.xy(p[0], p[1]), F.xy(q[0], q[1]), F.zw)
        lights = max(1, round(G.L / 0.75))
        mb.quad(G.P(0, zs), G.P(G.L, zs), G.P(G.L, zh), G.P(0, zh), 'glass', panes=(lights, 1))
        for i in range(lights + 1):
            s = min(max(G.L * i / lights, 0.03), G.L - 0.03)
            box(mb, G, s - 0.03, s + 0.03, zs, zh, 0.0, 0.035, SILVER)
        for z in (zs, zh - 0.06):
            box(mb, G, 0, G.L, z, z + 0.06, 0.0, 0.03, SILVER)


def brick(mb, d):
    """two wings of red brick either side of the stair: bay windows on the upper storeys, the stair behind a glass bay
    up to its own head, a storey over the roof under a wide slab, with three water tanks on it"""
    h = House(mb, d)
    Z, top = h.Z, h.top
    sp = dict(wall='yro_brick_red', glass='glass', frame=SILVER, trim='stone_trim')
    W = sp['wall']
    F = h.face(0)
    c0, c1, cd = d['core']
    zc = Z(d['core_top'])
    m = d['mid_win']
    z2 = Z(28.2)
    rect(mb, F, 0, F.L, h.foot, 0, 'concrete')
    row(mb, F, 0, F.L, SHOP_H, z2, [(a, b, 'fixed', 3) for a, b in m['at']], Z(m['z'][0]), Z(m['z'][1]), sp)
    # (the upper storeys: the wall left open behind each bay window)
    for (zu, zs, zh), za, zb in zip(d['bay_z'], (z2, Z(31.2)), (Z(31.2), top)):
        s = 0.0
        for w0, w1, g0, g1 in d['bays']:
            rect(mb, F, s, w0, za, zb, W)
            rect(mb, F, w0, w1, za, Z(zs), W)
            rect(mb, F, w0, w1, Z(zh), zb, W)
            s = w1
        rect(mb, F, s, F.L, za, zb, W)
        for b in d['bays']:
            _bay(mb, F, b, (zu, zs, zh), Z)
    s0, s1 = d['stair']
    rng = random.Random(199713)
    shop(mb, F, 0, s0 / 2, W, 5, rng)
    shop(mb, F, s0 / 2, s0, W, 1, rng)
    stair_bay(mb, F, s0, s1, W)
    shop(mb, F, s1, F.L, W, 5, rng)
    z0, z1 = SHOP_H + 0.02, Z(d['band'][1])
    _board(mb, F, 0.1, s0 - 0.1, z0, z1, 'canvas_cream')
    _board(mb, F, s1 + 0.1, F.L - 0.1, z0, z1, 'paint_white')
    _pipe(mb, F, c0 - 0.25, 0.05, top - 0.15)
    _pipe(mb, F, F.L - 0.15, 0.05, top - 0.15)
    # the stair's glass bay
    a, b, za, zb, out = d['glass']
    za, zb = Z(za), Z(zb)
    pl = [(a, 0.0), (a, out), (b, out), (b, 0.0)]
    n = 9
    for p, q in zip(pl, pl[1:]):
        G = Face(F.xy(*p), F.xy(*q), F.zw)
        mb.quad(G.P(0, za), G.P(G.L, za), G.P(G.L, zb), G.P(0, zb), 'glass_bronze', panes=(1, n))
        for k in range(n + 1):
            z = za + (zb - za - 0.06) * k / n
            box(mb, G, 0, G.L, z, z + 0.06, 0.0, 0.03, 'frame_dark')
        for s in (0.03, G.L - 0.03):
            box(mb, G, s - 0.03, s + 0.03, za, zb, 0.0, 0.03, 'frame_dark')
    for z, down in ((za, True), (zb, False)):
        _flat(mb, [F.xy(*p) for p in pl[::-1]], F.zw + z, 'frame_dark', down=down)
    # ---- the other walls
    E = h.face(1)
    rect(mb, E, 0, E.L, h.foot, 0, 'concrete')
    rect(mb, E, 0, E.L, 0, Z(25.0), W)
    row(mb, E, 0, E.L, Z(25.0), Z(28.2), [(2.6, 3.9, 'sash', 2), (5.4, 6.4, 'sash', 2)], Z(26.0), Z(27.2), sp)
    row(mb, E, 0, E.L, Z(28.2), Z(31.2), [(5.4, 6.4, 'sash', 2)], Z(28.9), Z(30.0), sp)
    row(mb, E, 0, E.L, Z(31.2), top, [(5.1, 5.8, 'sash', 1)], Z(32.0), Z(33.0), sp)
    for i in (2, 3):
        N = h.face(i)
        rect(mb, N, 0, N.L, h.foot, 0, 'concrete')
        q = [(N.L * k - 0.65, N.L * k + 0.65, 'sash', 2) for k in ((0.2, 0.5, 0.8) if i == 2 else (0.3, 0.75))]
        for za, zb in ((0.0, Z(25.0)), (Z(25.0), Z(28.2)), (Z(28.2), Z(31.2)), (Z(31.2), top)):
            row(mb, N, 0, N.L, za, zb, q, za + 0.95, za + 2.15, sp)
    V = h.face(4)
    rect(mb, V, 0, V.L, h.foot, 0, 'concrete')
    rect(mb, V, 0, V.L, 0, Z(28.2), W)
    for (a, b, zs, zh), za, zb in zip(d['west_win'], (Z(31.2), Z(28.2)), (top, Z(31.2))):
        row(mb, V, 0, V.L, za, zb, [(a, b, 'sash', 3 if b - a > 2 else 2)], Z(zs), Z(zh), sp)
    # ---- the roof, the stair's head and its slab, the tanks
    deck = Z(d['deck'])
    h.roof(deck, 'metal_dark')
    C = [F.xy(c0, 0.02), F.xy(c1, 0.02), F.xy(c1, -cd), F.xy(c0, -cd)]
    for i in range(4):
        G = h.face(i, C)
        rect(mb, G, 0, G.L, top if i == 0 else deck, zc, W)
    e = d['cap']
    K = [F.xy(c0 - e, e + 0.1), F.xy(c1 + e, e + 0.1), F.xy(c1 + e, -cd - 0.15), F.xy(c0 - e, -cd - 0.15)]
    _flat(mb, K, h.zw + zc, 'stone_trim', down=True)
    _flat(mb, K, h.zw + zc + 0.22, 'concrete')
    for i in range(4):
        G = h.face(i, K)
        rect(mb, G, 0, G.L, zc, zc + 0.22, 'stone_trim')
    r, z0, z1 = d['tank']
    for x, y in d['tanks']:
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            mb.box((x + sx * r * 0.6, y + sy * r * 0.6, h.zw + (zc + 0.22 + Z(z0)) / 2), (0.08, 0.08, Z(z0) - zc - 0.22), 'metal_dark', skip=('top', 'bottom'))
        mb.cylinder((x, y), r, h.zw + Z(z0), h.zw + Z(z1) - 0.2, 'paint_yellow', seg=14, cap_top=False, cap_bot=True)
        mb.cylinder((x, y), r, h.zw + Z(z1) - 0.2, h.zw + Z(z1), 'paint_yellow', seg=14, r1=r * 0.45)


def low(mb, d):
    """one storey with light plastered walls: two wide openings on the lane with a pier between them, glass doors in
    one, a shutter half down the other, a plain light board over both from end to end"""
    h = House(mb, d)
    Z, top = h.Z, h.top
    W = 'yro_cream'
    F = h.face(2)
    (a0, a1), (b0, b1) = d['openings']
    z0, z1 = Z(d['band'][0]), Z(d['band'][1])
    rect(mb, F, 0, F.L, h.foot, 0, 'concrete')
    for s0, s1 in ((0, a0), (a1, b0), (b1, F.L)):
        rect(mb, F, s0, s1, 0, z0, W)
    rect(mb, F, 0, F.L, z0, top, W)
    _board(mb, F, 0.05, F.L - 0.05, z0, z1 - 0.1, 'paint_white', d=0.22, rim='paint_grey')
    dp = 0.22
    for s0, s1 in ((a0, a1), (b0, b1)):                      # (the openings' inside faces)
        mb.quad(F.P(s0, 0, 0), F.P(s0, 0, -dp), F.P(s0, z0, -dp), F.P(s0, z0, 0), W)
        mb.quad(F.P(s1, 0, -dp), F.P(s1, 0, 0), F.P(s1, z0, 0), F.P(s1, z0, -dp), W)
        mb.quad(F.P(s0, z0, -dp), F.P(s1, z0, -dp), F.P(s1, z0, 0), F.P(s0, z0, 0), W)
        mb.quad(F.P(s0, 0.03, 0), F.P(s1, 0.03, 0), F.P(s1, 0.03, -dp), F.P(s0, 0.03, -dp), 'concrete')
        rect(mb, F, s0, s1, 0, 0.03, 'concrete')
        n = 4
        mb.quad(F.P(s0, 0.03, -dp), F.P(s1, 0.03, -dp), F.P(s1, z0, -dp), F.P(s0, z0, -dp), 'glass', panes=(n, 1))
        for k in range(n + 1):
            s = min(max(s0 + (s1 - s0) * k / n, s0 + 0.04), s1 - 0.04)
            box(mb, F, s - 0.04, s + 0.04, 0.03, z0, -dp, -dp + 0.05, SILVER)
        for z, t in ((0.03, 0.3), (1.0, 0.06), (z0 - 0.08, 0.08)):
            box(mb, F, s0, s1, z, z + t, -dp, -dp + 0.04, SILVER)
    # the shutter: a box under the board, its slats half way down the west opening's outer half
    sm = (b0 + b1) / 2
    k, zs = 0, z0 - 0.85
    while zs + 0.085 * k < z0:
        z = zs + 0.085 * k
        mb.quad(F.P(sm, z, -0.1), F.P(b1, z, -0.1), F.P(b1, min(z + 0.085, z0), -0.125), F.P(sm, min(z + 0.085, z0), -0.125), 'paint_grey')
        k += 1
    for i, wins in ((3, []), (0, [(4.4, 5.6, 'sash', 2)]), (1, [(2.5, 3.7, 'sash', 2), (6.0, 7.0, 'sash', 2)])):
        G = h.face(i)
        rect(mb, G, 0, G.L, h.foot, 0.0, 'concrete')
        row(mb, G, 0, G.L, 0.0, top, wins, 1.1, 2.1, dict(wall=W, glass='glass', frame=SILVER, trim='concrete'))
    _pipe(mb, h.face(3), 0.25, 0.05, top - 0.2)
    h.roof(Z(d['deck']), 'concrete', t=0.18)


def _punched(mb, F, sa, sb, z0, z1, wins, sp, low=0.0):
    """the wall F from sa to sb between z0 and z1 with windows each at its own height: (w0, w1, zs, zh, lights).  low: how
    tall the row of small sliding lights at their foot is"""
    s = sa
    for w0, w1, zs, zh, lights in sorted(wins):
        rect(mb, F, s, w0, z0, z1, sp['wall'])
        rect(mb, F, w0, w1, z0, zs, sp['wall'])
        rect(mb, F, w0, w1, zh, z1, sp['wall'])
        window(mb, F, w0, w1, zs, zh, sp, lights=lights, sash=False, sill=False)
        if low and zh - zs > 0.9:
            rect(mb, F, w0, w1, zs + low - 0.03, zs + low + 0.03, sp['frame'], -0.095)
            for k in range(lights):
                c = w0 + (w1 - w0) * (k + 0.5) / lights
                rect(mb, F, c - 0.025, c + 0.025, zs, zs + low, sp['frame'], -0.095)
        s = w1
    rect(mb, F, s, sb, z0, z1, sp['wall'])


def stone(mb, d):
    """five storeys faced with grey stone on the lane, light tiles on the other sides: a window of four lights across each
    floor between two small ones, those of the stair half a floor lower under its head; the ground floor's walls stand
    back from both ends, a canopy over the stair's door and the shutter beside it"""
    h = House(mb, d)
    Z, top = h.Z, h.top
    hd, deck = Z(d['head_top']), Z(d['deck'])
    sp = dict(wall='yro_granite', glass='glass', frame='frame_dark', trim='stone_trim')
    side = dict(sp, wall='yro_tile')
    S, E, F, W = (h.face(i) for i in range(4))
    H = [tuple(p) for p in d['head']]
    sh = F.L - math.dist(H[4], H[5])                         # (where the head begins on the front, where it ends on the west)
    wh = math.dist(H[5], H[0])
    # ---- the front, storey by storey; the head's part of it has the stair's windows across the seams of the rest
    seams = [SHOP_H] + [Z(z) for z in d['floors']] + [top]
    span = lambda w, z, n: (w[0], w[1], Z(z[0]), Z(z[1]), n)
    for k in range(4):
        wins = [span(d['wide'], d['wide_z'][k], 4), span(d['east'], d['east_z'][k], 1)]
        _punched(mb, F, 0, sh, seams[k], seams[k + 1], wins, sp, low=0.0 if k == 0 else 0.3)
    seams = [SHOP_H] + [Z(z - 0.4) for z in d['floors']] + [Z(36.8), hd]
    for k in range(5):
        _punched(mb, F, sh, F.L, seams[k], seams[k + 1], [span(d['west'], d['west_z'][k], 1)], sp, low=0.3)
    # ---- the other sides: the stone round the corners, tiles, the fifth floor's windows repeated under it
    t = d['stone']
    for G, wins, n0, n1 in ((W, d['wall_w'], t, 0.0), (E, d['wall_e'], 0.0, t), (S, d['wall_s'], 0.0, 0.0)):
        rect(mb, G, 0, n0, SHOP_H, hd if G is W else top, 'yro_granite')
        rect(mb, G, G.L - n1, G.L, SHOP_H, top, 'yro_granite')
        zs = [SHOP_H, Z(28.0), Z(31.0), Z(34.0), top]
        for k in range(4):
            dz = 3.0 * (3 - k)
            _punched(mb, G, n0, G.L - n1, zs[k], zs[k + 1], [(a, b, Z(p - dz), Z(q - dz), n) for a, b, p, q, n in wins], side)
    a, b, p, q = d['head_w']
    _punched(mb, W, t, wh, top, hd, [(a, b, Z(p), Z(q), 1)], side)
    # ---- the roof: its parapet but where the head stands, the head's own walls and rim, the tanks and the ducts
    for G, a, b in ((S, 0, S.L), (E, 0, E.L), (F, 0, sh), (W, wh, W.L)):
        box(mb, G, a, b, deck, top, -0.2, 0.0, 'concrete', skip=('front', 'bottom'))
        box(mb, G, a, b, top - 0.1, top + 0.01, -0.22, 0.03, 'stone_trim', skip=())
    _flat(mb, _inset(h.o, 0.1), h.zw + deck, 'roof_flat')
    for i in range(6):
        G = h.face(i, H)
        if i < 4:
            rect(mb, G, 0, G.L, deck, hd, 'yro_tile')
        box(mb, G, 0, G.L, hd - 0.08, hd + 0.01, -0.16, 0.03, 'stone_trim', skip=())
        rect(mb, Face(G.xy(G.L, -0.16), G.xy(0, -0.16), h.zw), 0, G.L, hd - 0.3, hd - 0.08, 'concrete')
    rect(mb, h.face(3, H), 1.2, 2.05, deck + 0.05, deck + 2.0, 'door_frame', 0.02)
    _flat(mb, _inset(H, 0.1), h.zw + hd - 0.3, 'roof_flat')
    for x, y, r, z0, z1 in d['tanks']:
        z0, z1 = h.zw + Z(z0), h.zw + Z(z1)
        if z0 > h.zw + top:                                  # (on the head: up on a stand)
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                mb.box((x + sx * r * 0.6, y + sy * r * 0.6, (z0 + h.zw + hd - 0.3) / 2), (0.08, 0.08, z0 - h.zw - hd + 0.3), 'metal_dark', skip=('top', 'bottom'))
        mb.cylinder((x, y), r, z0, z1 - 0.25, 'paint_yellow', seg=16, cap_top=False, cap_bot=True)
        mb.cylinder((x, y), r, z1 - 0.25, z1, 'paint_yellow', seg=16, r1=r * 0.45)
    (x0, x1), (y0, y1), z0, z1 = d['tank_box']
    mb.box(((x0 + x1) / 2, (y0 + y1) / 2, h.zw + (Z(z0) + Z(z1)) / 2 - 0.15), (x1 - x0, y1 - y0, Z(z1) - Z(z0) + 0.3), 'canvas_cream', skip=('bottom',))
    for x, y, z in d['ducts']:
        mb.box((x, y, h.zw + (deck + Z(z)) / 2), (0.34, 0.34, Z(z) - deck), 'paint_white', skip=('bottom',))
    # ---- the ground floor: its walls back from both ends, the floor under the first floor's ends
    a, b = d['bays']
    K = [S.xy(F.L - b), S.xy(S.L - a), F.xy(a), F.xy(b)]
    for i, wins in ((0, [(2.0, 3.4, 1.1, 2.0, 2)]), (1, [(3.0, 4.2, 1.2, 2.0, 2)]), (3, [(5.0, 6.2, 1.2, 2.0, 2)])):
        G = h.face(i, K)
        rect(mb, G, 0, G.L, h.foot, 0, 'concrete')
        _punched(mb, G, 0, G.L, 0, SHOP_H, wins, side)
    for p in ([S.xy(0), K[0], K[3], F.xy(F.L)], [K[1], S.xy(S.L), F.xy(0), K[2]]):
        _flat(mb, p, h.zw + SHOP_H, 'concrete', down=True)
        _flat(mb, p, h.zw, 'stone_granite')
    for G in (S, E, W):
        rect(mb, G, 0, G.L, h.foot, 0, 'concrete')
    step = [F.xy(0, 0.8), F.xy(0), F.xy(b), F.xy(b, 0.8)]     # (a low stone step before the shop, as far as people walk; none at the west bay)
    _flat(mb, step[::-1], h.zw, 'stone_granite')
    box(mb, F, 0, b, h.foot, 0.0, 0.0, 0.8, 'stone_granite', skip=('back', 'top', 'bottom'))
    rect(mb, F, b, F.L, h.foot, 0, 'concrete')
    rng = random.Random(199714)
    G = F
    rect(mb, G, a, a + 0.4, 0, SHOP_H, 'yro_granite')
    shop(mb, G, a + 0.4, 6.9, 'yro_granite', 1, rng)
    stair_bay(mb, G, 6.9, 8.1, 'yro_granite')
    rect(mb, G, 8.1, 8.2, 0, SHOP_H, 'yro_granite')
    rect(mb, G, 8.2, 9.1, 2.3, SHOP_H, 'yro_granite')
    rect(mb, G, 9.1, b, 0, SHOP_H, 'yro_granite')
    k = 0
    while 0.085 * k < 2.3:                                   # (the shutter down)
        z = 0.085 * k
        mb.quad(G.P(8.2, z, -0.06), G.P(9.1, z, -0.06), G.P(9.1, min(z + 0.085, 2.3), -0.085), G.P(8.2, min(z + 0.085, 2.3), -0.085), 'paint_grey')
        rect(mb, G, 8.2, 9.1, z, z + 0.014, 'metal_dark', -0.055)
        k += 1
    mb.quad(G.P(8.2, 0, 0), G.P(8.2, 0, -0.1), G.P(8.2, 2.3, -0.1), G.P(8.2, 2.3, 0), 'yro_granite')
    mb.quad(G.P(9.1, 0, -0.1), G.P(9.1, 0, 0), G.P(9.1, 2.3, 0), G.P(9.1, 2.3, -0.1), 'yro_granite')
    mb.quad(G.P(8.2, 2.3, -0.1), G.P(9.1, 2.3, -0.1), G.P(9.1, 2.3, 0), G.P(8.2, 2.3, 0), 'yro_granite')
    # the board's place over the shop under a thin ledge, the canopy
    s0, s1, z0, z1 = d['fascia']
    _board(mb, F, s0, s1, Z(z0), Z(z1), 'paint_grey', d=0.24, rim='frame_dark')
    box(mb, F, s0 - 0.05, s1, Z(z1), Z(z1) + 0.07, 0.0, 0.32, 'stone_trim')
    s0, s1, z0, z1, out = d['canopy']
    z0, z1 = Z(z0), Z(z1)
    box(mb, F, s0, s1, z0, z1 - 0.1, 0.0, out, 'paint_white', skip=('back',))
    for a0, a1, d0, d1 in ((s0, s1, out - 0.08, out), (s0, s0 + 0.08, 0.0, out - 0.08), (s1 - 0.08, s1, 0.0, out - 0.08)):
        box(mb, F, a0, a1, z1 - 0.1, z1, d0, d1, 'paint_white', skip=('bottom',))
    _pipe(mb, F, 10.55, SHOP_H + 0.05, Z(37.3))


DRAW = dict(wedge97=wedge, brick97=brick, low97=low, stone97=stone)
