"""성산로22길 · the tunnel under the 경의선 · 연세로13길's west end (tools/gulda97.py; reference/고증/3.22.2): the houses, each on
its own outline and height of July 1997, and what stands round the tunnel (its faces come ready from campus.json
town.gulda97).  Called from blender/town.py build(); nothing here draws from the town's random streams.

The houses' outlines, heights and roofs (flat or tiled) are the scans'.  Their walls, windows, doors, stairs and what
stands on the roofs are of the kinds the 2009 · 2010 roadview shows along these lanes (dark and red brick walk-ups with
sills, a stair behind an upright strip of glass, grilles on the ground floor; whitewashed tiled houses behind a wall):
which house had which in 1997 is made up, each from its own seed.  No board carries a name."""
import math
import random

from mathutils import Vector

from common import MeshBuilder
import windows
from lane12 import House, _flat, _inset, _board, _pipe
from yrofront import Face, rect, box, row, shop, stair_bay, recess, SHOP_H

SILVER = 'frame_silver'
BRICKS = ['yro_brick_brown', 'yro_brick_red'] * 4 + ['yro_brick_tan', 'yro_tile_grey']


def _cheap(mb, F, sa, sb, z0, z1, wins, zs, zh, wall, frame=SILVER):
    """a storey of a wall hardly seen: dark panes set on it in a thin frame, a sill"""
    rect(mb, F, sa, sb, z0, z1, wall)
    for w0, w1 in wins:
        mb.quad(F.P(w0, zs, 0.015), F.P(w1, zs, 0.015), F.P(w1, zh, 0.015), F.P(w0, zh, 0.015), 'glass', uvs=[windows.DARK] * 4)
        m = (w0 + w1) / 2
        for a, b, c, d in ((w0 - 0.05, w1 + 0.05, zh - 0.02, zh + 0.05), (w0 - 0.08, w1 + 0.08, zs - 0.08, zs), (m - 0.025, m + 0.025, zs, zh)):
            rect(mb, F, a, b, c, d, frame if c != zs - 0.08 else 'concrete', 0.03)


def _grille(mb, F, w0, w1, zs, zh):
    """the burglar bars of a ground floor window"""
    n = max(4, int((w1 - w0) / 0.14))
    for k in range(n + 1):
        s = w0 + (w1 - w0) * k / n
        rect(mb, F, s - 0.01, s + 0.01, zs - 0.04, zh + 0.04, 'frame_silver', 0.07)
    for z in (zs + 0.1, zh - 0.1):
        rect(mb, F, w0 - 0.04, w1 + 0.04, z - 0.012, z + 0.012, 'frame_silver', 0.075)


def _gate(mb, F, c, w, wall, leaf):
    """a house door in the wall itself: two ribbed iron leaves under a slab"""
    a, b, h = c - w / 2, c + w / 2, 2.15
    rect(mb, F, a, b, h, SHOP_H, wall)
    recess(mb, F, a, b, 0.0, h, 0.25, 'concrete')
    rect(mb, F, a, b, 0.0, h, leaf, -0.25)
    n = max(4, int(w / 0.16))
    for k in range(1, n):
        s = a + w * k / n
        rect(mb, F, s - 0.012, s + 0.012, 0.15, h - 0.12, 'frame_silver', -0.235)
    rect(mb, F, c - 0.015, c + 0.015, 0.05, h, 'trim_black', -0.23)
    box(mb, F, a - 0.2, b + 0.2, h + 0.05, h + 0.17, 0.0, 0.7, 'concrete')


def _balcony(mb, F, a, b, z):
    """a narrow balcony: a slab and a railing of bars"""
    box(mb, F, a, b, z - 0.12, z, 0.0, 0.75, 'concrete')
    for s0, s1, d0, d1 in ((a, b, 0.72, 0.75), (a, a + 0.03, 0.0, 0.75), (b - 0.03, b, 0.0, 0.75)):
        for h in (0.95, 0.08):
            box(mb, F, s0, s1, z + h, z + h + 0.04, d0, d1, 'metal_dark', skip=())
    n = max(3, int((b - a) / 0.16))
    for k in range(n + 1):
        s = a + 0.02 + (b - a - 0.04) * k / n
        rect(mb, F, s - 0.009, s + 0.009, z + 0.08, z + 0.95, 'metal_dark', 0.74)
        mb.quad(F.P(s + 0.009, z + 0.08, 0.735), F.P(s - 0.009, z + 0.08, 0.735), F.P(s - 0.009, z + 0.95, 0.735), F.P(s + 0.009, z + 0.95, 0.735), 'metal_dark')


def _outer_stair(mb, F, s0, rise_to, foot):
    """a concrete flight up along the wall to the first floor's door, its rail"""
    n = max(8, round(rise_to / 0.18))
    run, w = 0.25, 0.95
    for k in range(n):
        a = s0 + k * run
        if a + run > F.L - 1.0:
            break
        box(mb, F, a, a + run + 0.01, foot if k < 4 else (k + 1) * rise_to / n - 0.5, (k + 1) * rise_to / n, 0.0, w, 'concrete', skip=('back',))
        if k % 3 == 0:
            z = (k + 1) * rise_to / n
            box(mb, F, a, a + 0.03, z, z + 0.9, w - 0.04, w - 0.01, 'metal_dark', skip=('bottom',))
    e = min(s0 + n * run, F.L - 1.0)
    box(mb, F, e, min(e + 1.2, F.L), rise_to - 0.15, rise_to, 0.0, w, 'concrete')
    a, b = F.P(s0, rise_to / n + 0.9, w - 0.03), F.P(e, rise_to + 0.9, w - 0.03)
    for dz in (0.0,):
        mb.quad(a, b, (b[0], b[1], b[2] + 0.05), (a[0], a[1], a[2] + 0.05), 'metal_dark')
        mb.quad(b, a, (a[0], a[1], a[2] + 0.05), (b[0], b[1], b[2] + 0.05), 'metal_dark')
    return e


def _roof_things(mb, h, deck, rng, aircon):
    """what Seoul's flat roofs carry: the stair head, the yellow or blue tank on legs, jars of soy sauce on a slab, washing on a line"""
    o = h.o
    c = (sum(p[0] for p in o) / len(o), sum(p[1] for p in o) / len(o))
    F = max((h.face(i) for i in range(len(o))), key=lambda f: f.L)
    t, n, z = F.t, F.n, h.zw + deck
    W = abs(sum((Vector((*o[i], 0)) - Vector((*o[i - 1], 0))).dot(n) for i in range(len(o)) if (Vector((*o[i], 0)) - Vector((*o[i - 1], 0))).dot(n) > 0))
    at = lambda s, d: (c[0] + t.x * s + n.x * d, c[1] + t.y * s + n.y * d)
    yaw = math.atan2(t.y, t.x)
    L = F.L
    if L * W > 42:                                            # the stair head
        q = at(-L * 0.22, -W * 0.16)
        w, l, hh = min(2.6, W * 0.4), min(3.2, L * 0.34), 2.35
        mb.box((q[0], q[1], z + hh / 2), (l, w, hh), h.wall, rotz=yaw, skip=('bottom', 'top'))
        mb.box((q[0], q[1], z + hh + 0.07), (l + 0.25, w + 0.25, 0.14), 'concrete', rotz=yaw)
        d = at(-L * 0.22 + l / 2 + 0.02, -W * 0.16)
        mb.box((d[0], d[1], z + 1.0), (0.04, 0.85, 1.95), 'metal_green', rotz=yaw)
    if rng.random() < 0.8:                                    # the tank
        q = at(L * 0.27, W * 0.14 * rng.choice([-1, 1]))
        r = rng.uniform(0.6, 0.8)
        col = 'paint_yellow' if rng.random() < 0.55 else 'paint_blue'
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            mb.box((q[0] + sx * r * 0.6, q[1] + sy * r * 0.6, z + 0.3), (0.08, 0.08, 0.6), 'metal_dark', skip=('top', 'bottom'))
        mb.cylinder(q, r, z + 0.6, z + 1.9, col, seg=14, cap_top=False, cap_bot=True)
        mb.cylinder(q, r, z + 1.9, z + 2.1, col, seg=14, r1=r * 0.45)
    if rng.random() < 0.55:                                   # the jars
        q = at(L * 0.05, W * 0.28)
        mb.box((q[0], q[1], z + 0.08), (1.8, 1.0, 0.16), 'concrete', rotz=yaw, skip=('bottom',))
        for k in range(5):
            p = (q[0] + t.x * (k * 0.36 - 0.72) + n.x * (0.2 if k % 2 else -0.2), q[1] + t.y * (k * 0.36 - 0.72) + n.y * (0.2 if k % 2 else -0.2))
            r, hh = rng.uniform(0.15, 0.23), rng.uniform(0.35, 0.65)
            mb.cylinder(p, r * 0.7, z + 0.16, z + 0.16 + hh * 0.5, 'wagon_brown', seg=10, r1=r, cap_top=False)
            mb.cylinder(p, r, z + 0.16 + hh * 0.5, z + 0.16 + hh, 'wagon_brown', seg=10, r1=r * 0.75)
    if rng.random() < 0.5:                                    # the washing
        a, b = at(-L * 0.05, -W * 0.3), at(L * 0.3, -W * 0.3)
        for q in (a, b):
            mb.box((q[0], q[1], z + 0.9), (0.05, 0.05, 1.8), 'metal', skip=('bottom',))
        ln = math.dist(a, b)
        mb.box(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + 1.75), (ln, 0.015, 0.015), 'metal_dark', rotz=yaw)
        s = 0.25
        while s < ln - 0.7:
            w, hh = rng.uniform(0.4, 0.75), rng.uniform(0.5, 1.0)
            p0 = (a[0] + t.x * s, a[1] + t.y * s)
            p1 = (a[0] + t.x * (s + w), a[1] + t.y * (s + w))
            m = rng.choice(['paint_white', 'canvas_cream', 'canvas_blue', 'paint_white', 'canvas_wine', 'paint_grey'])
            f = [(*p0, z + 1.75 - hh), (*p1, z + 1.75 - hh), (*p1, z + 1.75), (*p0, z + 1.75)]
            mb.face(f, m)
            mb.face(f[::-1], m)
            s += w + rng.uniform(0.08, 0.5)


def flat_house(mb, d, aircon):
    """a brick walk-up: its storeys as many as fit its height"""
    h = House(mb, dict(d, sea=0.0))
    rng = random.Random(d['seed'])
    o, top = h.o, h.top
    n = max(1, round((top - 0.5) / 2.85))
    if n > 1 and (top - 0.35) / n < 2.66:                      # (a storey holds a door and its lintel, SHOP_H)
        n -= 1
    deck = min(top - min(0.75, max(0.35, top * 0.06)), 3.3 * n)
    fh = deck / n
    wall = h.wall = rng.choice(BRICKS)
    frame = rng.choice([SILVER, SILVER, 'frame_dark', 'frame_white'])
    sp = dict(wall=wall, glass=rng.choice(['glass', 'glass', 'glass_green']), frame=frame, trim=rng.choice(['concrete', 'stone_trim', wall]))
    seen = d['seen']
    main = max(range(len(o)), key=lambda i: (seen[i], h.face(i).L))
    ww, wh = rng.uniform(1.3, 1.8), rng.uniform(1.15, 1.35)
    strip = n >= 3 and rng.random() < 0.55                     # (the stair behind glass up the front)
    leaf = rng.choice(['metal_dark', 'metal_green', 'wood_red', 'frame_silver'])
    for i in range(len(o)):
        F = h.face(i)
        if F.L < 0.05:
            continue
        rect(mb, F, 0, F.L, h.foot, 0, 'concrete')
        k = max(1, int((F.L - 0.6) / 3.3)) if F.L > 2.2 else 0
        front = seen[i] == 2 or i == main and seen[i]
        s0, s1 = 0.0, F.L
        st = None
        if i == main and F.L > 5.0:
            sw = 2.2
            st = (0.0, sw) if rng.random() < 0.5 else (F.L - sw, F.L)
            s0, s1 = (sw, F.L) if st[0] == 0.0 else (0.0, F.L - sw)
            k = max(1, int((s1 - s0 - 0.4) / 2.9))
        cs = [s0 + (s1 - s0) * (j + 0.5) / k for j in range(k)] if k else []
        w = min(ww, (s1 - s0) / max(k, 1) - 0.7)
        for f in range(n):
            z0, z1 = fh * f, fh * (f + 1)
            zt = z1 if f < n - 1 else top
            zs = z0 + 0.95
            zh = min(zs + wh, z1 - 0.3)
            wins = [(c - w / 2, c + w / 2) for c in cs] if w > 0.5 else []
            if not seen[i]:
                _cheap(mb, F, 0, F.L, z0, zt, wins if f % 2 == 0 else wins[:1], zs, zh, wall)
                continue
            if not front:
                row(mb, F, 0, F.L, z0, zt, [(a, b, 'sash', 2) for a, b in wins], zs, zh, sp)
                continue
            if f == 0 and fh >= SHOP_H - 0.05 and i == main and F.L > 5.0:
                rect(mb, F, 0, F.L, SHOP_H, z1, wall)
                stair_bay(mb, F, *st, wall)
                kind = rng.random()
                if kind < 0.34 and s1 - s0 > 3.0:              # (a shop's front with no name on it)
                    shop(mb, F, s0, s1, wall, 5, rng)
                    _board(mb, F, s0 + 0.15, s1 - 0.15, SHOP_H - 0.02, min(SHOP_H + 0.75, z1 + 0.5), rng.choice(['paint_white', 'canvas_cream', 'paint_grey']))
                elif kind < 0.6 and s1 - s0 > 3.4:             # (a shutter: a store or a garage)
                    a, b = s0 + 0.35, min(s0 + 3.2, s1 - 0.3)
                    rect(mb, F, s0, a, 0, SHOP_H, wall)
                    rect(mb, F, b, s1, 0, SHOP_H, wall)
                    recess(mb, F, a, b, 0, 2.35, 0.14, wall)
                    rect(mb, F, a, b, 2.35, SHOP_H, 'concrete')
                    rect(mb, F, a, b, 0, 2.35, 'lane97', -0.14, uvs=[(0.502, 0.391), (0.748, 0.391), (0.748, 0.499), (0.502, 0.499)])
                else:
                    g = [(c - w / 2, c + w / 2, 'sash', 2) for c in cs]
                    row(mb, F, s0, s1, 0, SHOP_H, g, 0.95, 2.1, sp)
                    for a, b, _, _ in g:
                        _grille(mb, F, a, b, 0.95, 2.1)
                continue
            if f == 0 and i == main and F.L <= 5.0 and fh >= SHOP_H - 0.05:
                rect(mb, F, 0, F.L, SHOP_H, z1, wall)
                c = F.L * 0.3
                rect(mb, F, 0, c - 0.65, 0, SHOP_H, wall)
                rect(mb, F, c + 0.65, F.L, 0, SHOP_H, wall)
                _gate(mb, F, c, 1.3, wall, leaf)
                continue
            if st:                                             # (the stair's bay over its door)
                a, b = st
                m = (a + b) / 2
                if strip:
                    row(mb, F, a, b, z0, zt, [(m - 0.45, m + 0.45, 'fixed', 1)], z0 + 0.06, z1 - 0.06, sp, sill=False)
                    rect(mb, F, m - 0.45, m + 0.45, z0 + fh / 2 - 0.03, z0 + fh / 2 + 0.03, frame, -0.09)
                else:
                    zz = z0 - 0.2 if f else z0 + 0.9
                    row(mb, F, a, b, z0, zt, [(m - 0.4, m + 0.4, 'sash', 1)], max(zz, z0) + 0.35, max(zz, z0) + 1.35, sp)
            row(mb, F, s0, s1, z0, zt, [(a, b, 'sash', 2) for a, b in wins], zs, zh, sp)
            if f == 0:
                for a, b in wins:
                    _grille(mb, F, a, b, zs, zh)
            elif rng.random() < 0.35:
                for a, b in wins:                              # (courses of brick standing out over the heads)
                    box(mb, F, a - 0.15, b + 0.15, zh + 0.06, zh + 0.2, 0.0, 0.08, wall)
            if wins and aircon and f and rng.random() < 0.3:
                a, b = rng.choice(wins)
                aircon(mb, F.xy(b - 0.5), (F.n.x, F.n.y), F.zw + zs - 0.8, rng)
        if front and i != main and n >= 2 and F.L > 6.5 and rng.random() < 0.6:
            _outer_stair(mb, F, 0.4, fh, h.foot)
        if i == main and n >= 3 and rng.random() < 0.4 and s1 - s0 > 3.5:
            _balcony(mb, F, s0 + 0.3, s1 - 0.3, fh * (n - 1))
        if front and n > 1:                                    # (the floors' lines)
            for f in range(1, n):
                box(mb, F, 0, F.L, fh * f - 0.07, fh * f + 0.05, 0.0, 0.035, 'concrete', skip=('back',))
            _pipe(mb, F, 0.12 if not st or st[0] else F.L - 0.12, 0.05, top - 0.2)
    h.roof(deck, 'concrete', mat=rng.choice(['roof_green', 'roof_cement', 'roof_cement', 'concrete']))
    _roof_things(mb, h, deck, rng, aircon)


def _ridge(q):
    """a four-cornered outline's ridge: (the two corners pairs of its short sides first, its two ends)"""
    V = [Vector((p[0], p[1], 0)) for p in q]
    L = [(V[(i + 1) % 4] - V[i]).length for i in range(4)]
    k = 0 if L[0] + L[2] < L[1] + L[3] else 1
    a0, a1, b0, b1 = V[k], V[(k + 1) % 4], V[(k + 2) % 4], V[(k + 3) % 4]
    ma, mb_ = (a0 + a1) / 2, (b0 + b1) / 2
    d = (mb_ - ma).length
    w = (a1 - a0).length, (b1 - b0).length
    f = min(0.48, w[0] / 2 / d), min(0.48, w[1] / 2 / d)
    return [a0, a1, b0, b1], ma + (mb_ - ma) * f[0], mb_ + (ma - mb_) * f[1]


def _hip(mb, q, eave, ridge, mat, out=0.5):
    """a tiled hipped roof over four corners, its eaves out over the walls, their soffit"""
    e = _inset([tuple(p) for p in q], -out)
    (a0, a1, b0, b1), r0, r1 = _ridge(e)
    E = lambda v: (v.x, v.y, eave)
    R0, R1 = (r0.x, r0.y, ridge), (r1.x, r1.y, ridge)
    mb.face([E(a0), E(a1), R0], mat)
    mb.face([E(a1), E(b0), R1, R0], mat)
    mb.face([E(b0), E(b1), R1], mat)
    mb.face([E(b1), E(a0), R0, R1], mat)
    for i in range(4):
        F = Face(e[i], e[(i + 1) % 4], eave)
        rect(mb, F, 0, F.L, -0.14, 0.0, 'plaster_white')
    _flat(mb, e, eave - 0.14, 'plaster_cream', down=True)
    t = Vector(R1) - Vector(R0)                                # (the ridge's own row of tiles, whitewashed at its joints)
    if t.length > 0.5:
        m = (Vector(R0) + Vector(R1)) / 2
        mb.box((m.x, m.y, m.z + 0.05), (t.length + 0.3, 0.24, 0.2), mat, rotz=math.atan2(t.y, t.x))
    for p, r in ((a0, R0), (a1, R0), (b0, R1), (b1, R1)):
        v = Vector((p.x, p.y, eave)) - Vector(r)
        s = Vector((-v.y, v.x, 0)).normalized() * 0.11
        u = Vector((0, 0, 0.1))
        mb.face([tuple(Vector(r) - s + u), tuple(Vector(r) + v - s + u), tuple(Vector(r) + v + s + u), tuple(Vector(r) + s + u)], mat)


def tiled_house(mb, d, aircon):
    """a one-storey house under a tiled hipped roof: whitewashed or brick walls, wide windows, a door"""
    h = House(mb, dict(d, sea=0.0))
    rng = random.Random(d['seed'])
    o, seen = h.o, d['seen']
    wall = rng.choice(['yro_white', 'yro_cream', 'yro_brick_red', 'yro_white', 'yro_brick_brown'])
    tile = rng.choice(['roof_tile_dark', 'roof_tile_red', 'roof_tile_dark', 'roof_giwa'])
    sp = dict(wall=wall, glass='glass', frame=rng.choice(['frame_white', SILVER, 'wood_dark']), trim='concrete')
    (a0, a1, b0, b1), _, _ = _ridge(o)
    w = ((a1 - a0).length + (b1 - b0).length) / 2
    rise = min(2.3, max(1.0, w * 0.24))
    ridge = h.zw + h.top
    eave = max(h.zw + 2.35, ridge - rise)
    ridge = max(ridge, eave + 0.9)
    main = max(range(4), key=lambda i: (seen[i], h.face(i).L))
    top = eave - h.zw - 0.12
    for i in range(4):
        F = h.face(i)
        rect(mb, F, 0, F.L, h.foot, 0, 'stone_rubble_gray' if seen[i] else 'concrete')
        k = max(1, int((F.L - 0.6) / 2.9))
        zs, zh = 0.95, min(2.0, top - 0.15)
        cs = [F.L * (j + 0.5) / k for j in range(k)]
        ww = min(1.7, F.L / k - 0.8)
        if not seen[i]:
            _cheap(mb, F, 0, F.L, 0, top, [(c - 0.55, c + 0.55) for c in cs[:2]], zs, zh, wall)
            continue
        door = None
        if i == main and F.L > 3.4:
            door = cs.pop(rng.randrange(len(cs))) if len(cs) > 1 else None
        wins = [(c - ww / 2, c + ww / 2, 'sash', 2) for c in cs if ww > 0.5]
        if door is not None:                                    # (a glazed wooden door, its step)
            a, b = door - 0.55, door + 0.55
            rows = [(0.0, a), (b, F.L)]
            rect(mb, F, a, b, 2.05, top, wall)
            recess(mb, F, a, b, 0.0, 2.05, 0.16, wall)
            rect(mb, F, a, b, 0.0, 0.8, 'wood_dark', -0.16)
            rect(mb, F, a, b, 0.8, 2.05, 'glass_dim', -0.16)
            for s in (a + 0.03, door, b - 0.03):
                rect(mb, F, s - 0.03, s + 0.03, 0.0, 2.05, 'wood_dark', -0.14)
            box(mb, F, a - 0.2, b + 0.2, h.foot, 0.04, 0.0, 0.45, 'concrete')
        else:
            rows = [(0.0, F.L)]
        for s0, s1 in rows:
            row(mb, F, s0, s1, 0, top, [q for q in wins if q[0] >= s0 and q[1] <= s1], zs, zh, sp)
        for a, b, _, _ in wins:
            if rng.random() < 0.5:
                _grille(mb, F, a, b, zs, zh)
    _hip(mb, o, eave, ridge, tile)
    if rng.random() < 0.6:                                      # (a flue up a corner of the wall)
        F = h.face(main)
        mb.cylinder(F.xy(0.35, 0.16), 0.055, h.zw + 0.2, ridge + 0.1, 'metal', seg=8)


COURT = [(-213.7, -535.3), (-213.3, -538.7), (-204.0, -537.7), (-204.0, -534.7)]      # (R8's court, 1997-07-28 · 1996-12-23)


def court_house(mb, d, aircon):
    """R8 on 13길: four wings round a court under one tiled roof, its ridge all the way round"""
    h = House(mb, dict(d, sea=0.0))
    rng = random.Random(d['seed'])
    o, zw = h.o, h.zw
    inn = COURT[::-1] if sum(COURT[i][0] * COURT[(i + 1) % 4][1] - COURT[(i + 1) % 4][0] * COURT[i][1] for i in range(4)) < 0 else COURT
    k = min(range(4), key=lambda j: math.dist(inn[j], o[0]))
    inn = [inn[(k + j) % 4] for j in range(4)]
    eave, ridge = zw + 2.35, zw + max(h.top, 3.3)
    top = eave - zw - 0.12
    sp = dict(wall='yro_white', glass='glass', frame='wood_dark', trim='concrete')
    for i in range(4):
        F = h.face(i)
        rect(mb, F, 0, F.L, h.foot, 0, 'stone_rubble_gray')
        n = max(1, int(F.L / 3.2))
        if d['seen'][i]:
            g = [(F.L * (j + 0.5) / n - 0.5, F.L * (j + 0.5) / n + 0.5, 'sash', 2) for j in range(n)]
            c = g.pop(n // 2)
            m = (c[0] + c[1]) / 2
            for s0, s1 in ((0, m - 0.8), (m + 0.8, F.L)):
                row(mb, F, s0, s1, 0, top, [q for q in g if q[0] > s0 and q[1] < s1], 1.1, 1.95, sp)
            rect(mb, F, m - 0.8, m + 0.8, 2.1, top, 'yro_white')
            recess(mb, F, m - 0.8, m + 0.8, 0, 2.1, 0.3, 'wood_dark')
            rect(mb, F, m - 0.8, m + 0.8, 0, 2.1, 'wood_dark', -0.3)
            rect(mb, F, m - 0.015, m + 0.015, 0, 2.1, 'trim_black', -0.285)
        else:
            _cheap(mb, F, 0, F.L, 0, top, [(1.5, 2.5)], 1.1, 1.95, 'yro_white')
        G = Face(inn[(i + 1) % 4], inn[i], zw)
        row(mb, G, 0, G.L, 0, top, [(0.5, G.L - 0.5, 'fixed', max(2, int(G.L / 1.1)))] if G.L > 2.5 else [], 0.35, 2.0, sp)
    e, c = _inset(o, -0.55), _inset(inn, 0.45)
    mid = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(e, c)]
    for i in range(4):
        j = (i + 1) % 4
        mb.face([(*e[i], eave), (*e[j], eave), (*mid[j], ridge), (*mid[i], ridge)], 'roof_tile_dark')
        mb.face([(*c[j], eave), (*c[i], eave), (*mid[i], ridge), (*mid[j], ridge)], 'roof_tile_dark')
        for a, b in ((e[i], e[j]), (c[j], c[i])):
            F = Face(a, b, eave)
            rect(mb, F, 0, F.L, -0.14, 0.0, 'wood_dark')
        mb.face([(*e[j], eave - 0.14), (*e[i], eave - 0.14), (*c[i], eave - 0.14), (*c[j], eave - 0.14)], 'wood_dark')
        v = Vector((*mid[j], 0)) - Vector((*mid[i], 0))
        mb.box(((mid[i][0] + mid[j][0]) / 2, (mid[i][1] + mid[j][1]) / 2, ridge + 0.04), (v.length + 0.2, 0.24, 0.2), 'roof_tile_dark', rotz=math.atan2(v.y, v.x))
    _flat(mb, inn, zw + 0.05, 'concrete')


def build(T, aircon=None):
    """[the baked mesh (houses, tunnel, walls), the walked one (the bank's slopes round the mouths, the stair)]"""
    g = T.get('gulda97')
    if not g:
        return []
    cells, out = {}, []
    mb = MeshBuilder('town_yro_fronts_gulda97')
    for m, pts in g['faces']:
        mb.face([tuple(p) for p in pts], m.rstrip('~'), smooth='vault' if m.endswith('~') else False)
    out.append(mb)
    for d in T.get('sites', []):
        if d['kind'] != 'gulda97':
            continue
        x = sum(p[0] for p in d['outline']) / len(d['outline'])
        key = 'n' if d['name'][0] in 'ABCDET' else 's' if x < -300 else 'e'          # (three meshes: each goes as one when off the screen)
        m = cells.setdefault(key, MeshBuilder('town_yro_fronts_gulda97_' + key))
        (court_house if d['name'] == 'R8' else tiled_house if d['roof'] == 'h' else flat_house)(m, d, aircon)
    bank = MeshBuilder('town_bank_gulda97')
    for m, pts in g['bank']:
        bank.face([tuple(p) for p in pts], m)
    return out + list(cells.values()) + [bank]
