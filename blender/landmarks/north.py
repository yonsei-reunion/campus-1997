"""The north and the west edge: 북문, 서문 and its lane, 청송대's brook."""
import math, random
from mathutils import Vector
import common
from common import MeshBuilder, ground, ground_drawn, local_frame, CAMPUS, DATUM
from .kit import WALK_FACES, _wall_run, rod


# ============================================================================= 서문
def seomun():
    """서문 (51 on the 1990 · 1995 maps, tools/seomun.py, reference/고증/3.22): at 연희로10길's end two square granite
    posts either side of a 4.2 m opening (OSM's gate line), a pair of iron leaves swung open into the campus; north of
    it the granite wall along the boundary where the campus stands over the lane (the 2010 · 2011 roadview), south of
    it the campus's block wall along the lane that runs down round the wooded knoll.  The 1997 scans have the gate
    under a tree's crown: the posts' and leaves' make is an approximation."""
    G = CAMPUS.get('seomun')
    if not G:
        return []
    mb = MeshBuilder('lm_seomun')
    tx, ty = G['t']
    nx, ny = G['n']
    ang = math.atan2(ty, tx)
    for x, y, z in G['posts']:
        g = min(ground(x + dx, y + dy) for dx in (-0.4, 0.4) for dy in (-0.4, 0.4))
        mb.box((x, y, (g - 0.3 + z + 2.5) / 2), (0.7, 0.7, z + 2.5 - (g - 0.3)), 'gate_granite', rotz=ang, skip=('bottom',))
        mb.box((x, y, z + 2.5 + 0.09), (0.86, 0.86, 0.18), 'stone_granite', rotz=ang)
        mb.box((x, y, z + 2.68 + 0.09), (0.5, 0.5, 0.18), 'stone_granite', rotz=ang)
    # the leaves: hinged at the posts' inner faces, swung open 80 degrees into the campus, each half the opening
    W = G['width'] / 2 - 0.05
    (ax, ay, _), (bx, by, _) = G['posts']
    for (px, py), sg in (((ax + tx * 0.4, ay + ty * 0.4), 1.0), ((bx - tx * 0.4, by - ty * 0.4), -1.0)):
        a = math.radians(80.0)
        # the leaf's direction: from the line (along +t for the north post, -t for the south) turned towards +n
        ux = sg * tx * math.cos(a) + nx * math.sin(a)
        uy = sg * ty * math.cos(a) + ny * math.sin(a)
        z0 = ground(px + ux * W / 2, py + uy * W / 2) + 0.06
        la = math.atan2(uy, ux)
        for zz, h in ((z0 + 0.06, 0.08), (z0 + 1.62, 0.08), (z0 + 0.85, 0.05)):
            mb.box((px + ux * W / 2, py + uy * W / 2, zz), (W, 0.06, h), 'metal_dark', rotz=la)
        for k in range(int(W / 0.14) + 1):
            s = min(k * 0.14, W - 0.02)
            w = 0.06 if k in (0, int(W / 0.14)) else 0.018
            mb.box((px + ux * s, py + uy * s, z0 + 0.85), (w, w, 1.62), 'metal_dark', rotz=la)
            mb.box((px + ux * s, py + uy * s, z0 + 1.73), (0.035, 0.035, 0.14), 'metal_dark', rotz=la)   # (the pickets' heads)
    for w in G['walls']:
        if w['kind'] == 'granite':
            _wall_run(mb, w['pts'], 0.5, 0.9, 'stone_granite', 'stone_trim', cap_t=0.12)
        else:
            _wall_run(mb, w['pts'], 0.24, 1.8, 'plaster_cream', 'stone_trim', base=(0.35, 'stone_rubble_gray'))
    return [mb] + seomun_shop(G.get('shop'))


def _sloped_wall(mb, P, t, up, rail):
    """a concrete wall along P ([x, y, foot, the higher ground beside it]), its top `up` over that and sloping with it; rail: a
    green pipe rail on it"""
    for k, ((x0, y0, f0, g0), (x1, y1, f1, g1)) in enumerate(zip(P, P[1:])):
        L = math.dist((x0, y0), (x1, y1))
        nx, ny = -(y1 - y0) / L * t / 2, (x1 - x0) / L * t / 2
        z0, z1 = g0 + up, g1 + up
        A, B, C, D = (x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)
        mb.face([(*B, f1), (*A, f0), (*A, z0), (*B, z1)], 'concrete')
        mb.face([(*D, f0), (*C, f1), (*C, z1), (*D, z0)], 'concrete')
        mb.face([(*D, z0), (*C, z1), (*B, z1), (*A, z0)], 'concrete')
        if k == 0:
            mb.face([(*A, f0), (*D, f0), (*D, z0), (*A, z0)], 'concrete')
        if k == len(P) - 2:
            mb.face([(*C, f1), (*B, f1), (*B, z1), (*C, z1)], 'concrete')
        if rail:
            for h in (0.3, 0.6):
                rod(mb, (x0, y0, z0 + h), (x1, y1, z1 + h), 0.025, 'metal_green', seg=4)
            rod(mb, (x0, y0, z0), (x0, y0, z0 + 0.6), 0.025, 'metal_green', seg=4)


def _site_storey(mb, P):
    """July 1997's building site at the lane's foot (reference/고증/3.22.1 「어귀」): one storey of concrete over 성산로's level, its
    top bare but for the forms along the edges and some timber, pipe scaffold on its two open sides"""
    ring = [(p[0], p[1]) for p in P]
    f, z = min(p[2] for p in P), P[0][3]
    n = len(ring)
    if sum(ring[i][0] * ring[(i + 1) % n][1] - ring[(i + 1) % n][0] * ring[i][1] for i in range(n)) < 0:
        ring = ring[::-1]
    mb.face([(x, y, z) for x, y in ring], 'concrete')
    for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]):
        L, a = math.dist((x0, y0), (x1, y1)), math.atan2(y1 - y0, x1 - x0)
        ux, uy = (x1 - x0) / L, (y1 - y0) / L                  # (outside on the right)
        mb.face([(x0, y0, f), (x1, y1, f), (x1, y1, z), (x0, y0, z)], 'concrete')
        q = lambda s, o: (x0 + ux * s + uy * o, y0 + uy * s - ux * o)
        mb.box((*q(L / 2, -0.12), z + 0.35), (L, 0.06, 0.7), 'wood_bench', rotz=a)          # (the forms standing along the edge)
        m = max(2, round(L / 1.8))
        for o in (0.15, 0.62):
            for k in range(m + 1):
                rod(mb, (*q(L * k / m, o), f), (*q(L * k / m, o), z + 1.1), 0.024, 'metal_dark', seg=4)
            h = z + 0.95
            while h > f + 0.4:
                rod(mb, (*q(0.0, o), h), (*q(L, o), h), 0.024, 'metal_dark', seg=4)
                h -= 1.7
        h = z - 0.75
        while h > f + 1.0:                                       # (the planks they walk on)
            mb.box((*q(L / 2, 0.38), h + 0.03), (L - 0.1, 0.4, 0.04), 'wood_bench', rotz=a)
            h -= 1.7
    (ax, ay), (bx, by), (dx, dy) = [(p[0], p[1]) for p in (P[0], P[1], P[3])]
    at = lambda u, v: (ax + (bx - ax) * u + (dx - ax) * v, ay + (by - ay) * u + (dy - ay) * v)
    a = math.atan2(dy - ay, dx - ax)
    for k, (u, v) in enumerate(((0.1, 0.25), (0.14, 0.3), (0.2, 0.84), (0.24, 0.8), (0.28, 0.86), (0.62, 0.55))):     # (timber lying on it)
        mb.box((*at(u, v), z + 0.12), (3.6 - 0.3 * (k % 3), 0.5, 0.2), 'wood_bench', rotz=a + 0.35 * (k % 3 - 1))


def _site_cabin(mb, P):
    """the site's white cabin: ribbed steel, a door and two windows to the yard"""
    (x0, y0, f, z), (x1, y1, *_), (x2, y2, *_) = P[:3]
    L, B, a = math.dist((x0, y0), (x1, y1)), math.dist((x1, y1), (x2, y2)), math.atan2(y1 - y0, x1 - x0)
    cx, cy = (x0 + x2) / 2, (y0 + y2) / 2
    mb.box((cx, cy, (f + z) / 2), (L, B, z - f), 'plaster_white', rotz=a, skip=('bottom',))
    mb.box((cx, cy, z + 0.03), (L + 0.1, B + 0.1, 0.06), 'roof_metal', rotz=a)
    q = lambda s, o: (cx + math.cos(a) * s - math.sin(a) * o, cy + math.sin(a) * s + math.cos(a) * o)
    o = -B / 2 - 0.01
    mb.box((*q(-L / 2 + 0.8, o), f + 1.25), (0.85, 0.05, 2.0), 'metal_dark', rotz=a)
    for s in (0.2, 1.9):
        mb.box((*q(s, o), f + 1.75), (1.1, 0.05, 0.8), 'glass_dim', rotz=a)


def seomunway():
    """서문 밖 골목 (tools/seomunway97.py, reference/고증/3.22.1): the garden walls along the lane from 연희로10길 down to
    성산로, each lot's gate, the retaining wall over 성산로's sidewalk, the hoarding round July 1997's building site.  The
    kinds are those of the May 2009 roadview along the lane (white rendered walls with brick panels, brick, bare concrete
    block, a stone foot; dark iron leaves between two piers, a slab or a red-tiled pent over them); which lot had which
    is made up (its own random stream, in the data)"""
    D = CAMPUS.get('seomunway')
    if not D:
        return []
    mb = MeshBuilder('lm_seomunway')
    look = {'white': ('plaster_white', 'stone_trim', None), 'brick': ('yro_brick_brown', 'concrete', (0.3, 'concrete')),
            'block': ('concrete_warm', 'concrete', None), 'stone': ('plaster_cream', 'stone_trim', (0.75, 'stone_rubble_gray')),
            'retain': ('concrete', 'concrete', None)}
    for w in D['walls']:
        P = w['pts']
        if w['kind'] == 'hoard':                           # (ribbed steel sheets on pipes)
            for (x0, y0, f0, g0), (x1, y1, f1, g1) in zip(P, P[1:]):
                L, a = math.dist((x0, y0), (x1, y1)), math.atan2(y1 - y0, x1 - x0)
                f, z = min(f0, f1), max(g0, g1) + w['h']
                mb.box(((x0 + x1) / 2, (y0 + y1) / 2, (f + z) / 2), (L + 0.02, 0.05, z - f), 'roof_metal', rotz=a, skip=('bottom',))
                mb.box((x0, y0, (f + z) / 2 + 0.05), (0.07, 0.12, z - f + 0.1), 'metal_dark', rotz=a, skip=('bottom',))
            continue
        if w['kind'] in ('parapet', 'wedge'):
            _sloped_wall(mb, P, 0.3, w['h'], w['kind'] == 'parapet')
            continue
        if w['kind'] in ('slab', 'cabin'):
            (_site_storey if w['kind'] == 'slab' else _site_cabin)(mb, P)
            continue
        mat, cap, base = look[w['kind']]
        _wall_run(mb, P, 0.2 if w['kind'] != 'retain' else 0.3, w['h'], mat, cap, cap_t=0.07, base=base)
        if w['kind'] == 'white':                           # (every other metre a panel of brick, both faces)
            for k in range(0, len(P) - 1, 2):
                (x0, y0, _, g0), (x1, y1, _, g1) = P[k], P[k + 1]
                L, a = math.dist((x0, y0), (x1, y1)), math.atan2(y1 - y0, x1 - x0)
                zt = max(g0, g1) + w['h']
                mb.box(((x0 + x1) / 2, (y0 + y1) / 2, zt - 0.62), (L * 0.78, 0.23, 0.85), 'yro_brick_red', rotz=a)
        if w['kind'] == 'retain':                          # (a pipe rail on the retaining wall)
            for (x0, y0, _, g0), (x1, y1, _, g1) in zip(P, P[1:]):
                L, a = math.dist((x0, y0), (x1, y1)), math.atan2(y1 - y0, x1 - x0)
                zt = max(g0, g1) + w['h'] + 0.07
                for h in (0.3, 0.6):
                    mb.box(((x0 + x1) / 2, (y0 + y1) / 2, zt + h), (L + 0.02, 0.05, 0.05), 'metal_green', rotz=a)
                mb.box((x0, y0, zt + 0.3), (0.05, 0.05, 0.6), 'metal_green', rotz=a)
    for g in D['gates']:
        (ax, ay), (bx, by) = g['a'], g['b']
        L, a = math.dist(g['a'], g['b']), math.atan2(by - ay, bx - ax)
        ux, uy = (bx - ax) / L, (by - ay) / L
        ol = math.hypot(*g['out']) or 1.0
        ox, oy = g['out'][0] / ol, g['out'][1] / ol            # (towards the lane)
        z, f = g['z'], g['foot']
        q = lambda u, o: (ax + ux * u + ox * o, ay + uy * u + oy * o)
        for u in (0.2, L - 0.2):
            mb.box((*q(u, 0.0), (f + z + 2.25) / 2), (0.4, 0.4, z + 2.25 - f), 'plaster_white' if g['roof'] else 'concrete', rotz=a, skip=('bottom',))
        mb.box((*q(L / 2, 0.0), (f + z + 0.06) / 2), (L - 0.8, 0.5, z + 0.06 - f), 'concrete', rotz=a, skip=('bottom',))     # (the sill)
        W = L - 0.8
        for s in (-1, 1):
            c = q(L / 2 + s * W / 4, -0.03)
            mb.box((*c, z + 1.08), (W / 2 - 0.02, 0.05, 2.0), g['leaf'], rotz=a)
            for h in (0.35, 1.05, 1.75):                       # (the leaves' ribs)
                mb.box((*q(L / 2 + s * W / 4, 0.01), z + 0.06 + h), (W / 2 - 0.1, 0.04, 0.06), g['leaf'], rotz=a)
        if g['roof']:                                           # (a pent of red tiles out over the lane, its soffit white)
            mb.box((*q(L / 2, 0.1), z + 2.3), (L + 0.5, 1.0, 0.1), 'plaster_white', rotz=a)
            A, B = q(-0.3, 0.7), q(L + 0.3, 0.7)
            C, E = q(L + 0.3, -0.45), q(-0.3, -0.45)
            lo, hi = z + 2.34, z + 2.72
            top = [(*A, lo), (*B, lo), (*C, hi), (*E, hi)]
            n = (Vector(top[1]) - Vector(top[0])).cross(Vector(top[2]) - Vector(top[0]))
            mb.face(top if n.z > 0 else top[::-1], 'roof_tile_red')
            back = [(*C, hi), (*E, hi), (*E, lo), (*C, lo)]
            n = (Vector(back[1]) - Vector(back[0])).cross(Vector(back[2]) - Vector(back[0]))
            mb.face(back if n.x * ox + n.y * oy < 0 else back[::-1], 'plaster_white')
            for p0, p1 in ((A, E), (B, C)):
                tri = [(*p0, lo), (*p1, lo), (*p1, hi)]
                mb.face(tri, 'plaster_white')
                mb.face(tri[::-1], 'plaster_white')
        else:
            mb.box((*q(L / 2, 0.1), z + 2.34), (L + 0.3, 0.9, 0.18), 'concrete', rotz=a)
    return [mb]


def seomun_shop(S):
    """서문분식 (tools/seomun.py SHOP, reference/고증/3.22 「서문 앞 가게」) on the ground floor of 83 by the gate: its front
    laid on the house's lane face over the storey that meets the lane there (the house stands on the lane's lowest
    corner, so at the gate its second storey is the shop's), as the shop in that place in the 2011 roadview: light
    granite piers and fascia, a tall glass bay with the door, a glass bay on a granite plinth west of it where the lane
    falls away, a small barred window in the granite east of them, the board over the door bay (white, green letters,
    sign_seomun) between two globe lamps, the granite pavement before it down the lane, a stoop at the door."""
    if not S:
        return []
    b = next((b for b in CAMPUS['buildings'] if b['id'] == S['house']), None)
    if b is None:
        return []
    ax, ay = S['a']
    L = math.dist(S['a'], S['b'])
    tx, ty = (S['b'][0] - ax) / L, (S['b'][1] - ay) / L
    nx, ny = -ty, tx                                   # (out of the house, towards the lane: the face runs east -> west)
    ang = math.atan2(ty, tx)
    P = lambda u, v: (ax + tx * u + nx * v, ay + ty * u + ny * v)
    fh = 3.0                                           # (blender/generic.py FH['city'])
    g = lambda u, v=0.8: ground(*P(u, v))
    zt = b['base'] + 2 * fh - 0.02                     # the fascia's top: the house's third floor line
    zh = zt - 0.95                                     # the bays' heads, the fascia's foot
    d0, d1 = S['door']
    floor = max(g(u) for u in (d0, (d0 + d1) / 2, d1)) + 0.08
    floor = max(floor, b['base'] + fh)
    sill = floor + 0.4                                 # (the window bay's: one line, the plinth under it down to the lane)
    u_end = S['piers'][-1][1]
    mb = MeshBuilder('lm_seomun_shop')

    def box(u0, u1, v0, v1, z0, z1, mat, skip=('bottom',)):
        if z1 - z0 > 0.005:
            mb.box((*P((u0 + u1) / 2, (v0 + v1) / 2), (z0 + z1) / 2), (u1 - u0, v1 - v0, z1 - z0), mat, rotz=ang, skip=skip)

    def foot(u0, u1):
        return min(g(u0), g(u1), g((u0 + u1) / 2)) - 0.3
    D = 0.18                                           # the glass's plane off the house's wall (clear of its sills)
    # the granite: the wall east of the bays, the piers, the fascia over all
    w0, w1 = S['wall']
    box(w0, w1, 0.0, D + 0.06, foot(w0, w1), zh, 'granite_light')
    for p0, p1 in S['piers']:
        box(p0, p1, 0.0, D + 0.12, foot(p0, p1), zh, 'granite_light')
    box(0.0, u_end, 0.0, D + 0.12, zh, zt, 'granite_light', skip=())
    # the small window in the granite wall: dark glass, a silver frame, five bars
    q0, q1 = w0 + 0.35, w1 - 0.3
    zw0, zw1 = floor + 1.15, floor + 2.0
    box(q0, q1, D + 0.04, D + 0.07, zw0, zw1, 'glass_green', skip=())
    for zz in (zw0, zw1):
        box(q0 - 0.04, q1 + 0.04, D + 0.04, D + 0.09, zz - 0.03, zz + 0.03, 'frame_silver', skip=())
    for k in range(6):
        uu = q0 + (q1 - q0) * k / 5
        box(uu - 0.012, uu + 0.012, D + 0.1, D + 0.125, zw0 - 0.03, zw1 + 0.03, 'metal_dark', skip=())

    def glass(u0, u1, z0, z1, mull=()):
        if u1 - u0 < 0.08:
            return
        box(u0, u1, D, D + 0.04, z0, z1, 'glass_green', skip=())
        for uu in (u0, u1) + tuple(mull):           # (silver mullions and the head and foot rails)
            box(uu - 0.03, uu + 0.03, D, D + 0.08, z0, z1, 'frame_silver', skip=())
        for zz in (z0, z1):
            box(u0, u1, D, D + 0.08, zz - 0.03, zz + 0.03, 'frame_silver', skip=())
    # the door bay: a granite step under it at the floor, the glass door and a transom, the fixed glass east of it
    e0, e1 = S['door_bay']
    box(e0, e1, 0.0, D + 0.14, foot(e0, e1), floor, 'granite_light')
    glass(d0, d1, floor, floor + 2.15)
    box((d0 + d1) / 2 - 0.01, (d0 + d1) / 2 + 0.01, D + 0.08, D + 0.11, floor + 0.85, floor + 1.25, 'metal', skip=())   # (the pull)
    glass(d0, d1, floor + 2.15, zh)
    glass(e0, d0, floor, zh)
    glass(d1, e1, floor + 0.1, zh, mull=((d1 + e1) / 2,))
    # the window bay on its plinth
    f0, f1 = S['window_bay']
    box(f0, f1, 0.0, D + 0.14, foot(f0, f1), sill, 'granite_light', skip=())
    glass(f0, f1, sill, zh, mull=((f0 + f1) / 2,))
    # the board on the fascia, white box sides, the sign on its face; two globes on short arms at its ends
    bc, bw = S['board']
    bh = bw / 4
    zc = (zh + zt) / 2
    box(bc - bw / 2, bc + bw / 2, D + 0.12, D + 0.28, zc - bh / 2, zc + bh / 2, 'frame_white', skip=())
    tx_, ty_ = -ny, nx                                 # (the face's left -> right seen from the lane: east)
    cx, cy = P(bc, D + 0.285)
    A = (cx - tx_ * bw / 2, cy - ty_ * bw / 2)
    B = (cx + tx_ * bw / 2, cy + ty_ * bw / 2)
    mb.face([(A[0], A[1], zc - bh / 2), (B[0], B[1], zc - bh / 2), (B[0], B[1], zc + bh / 2), (A[0], A[1], zc + bh / 2)], 'sign_seomun',
            uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    for uu in (bc - bw / 2 - 0.25, bc + bw / 2 + 0.25):
        box(uu - 0.02, uu + 0.02, D + 0.12, D + 0.5, zc + bh / 2 - 0.05, zc + bh / 2 - 0.01, 'metal_dark', skip=())
        x_, y_ = P(uu, D + 0.5)
        mb.sphere((x_, y_, zc + bh / 2 - 0.2), 0.17, 'globe', seg=10, rings=7)
    # the pavement before it, short of the lane's kerb: granite slabs laid 0.1 m over the ground as it falls down the
    # lane (a skirt at the edges, low enough to walk over), a stoop at the shop's floor before the door
    VD = S.get('pave', 1.3)                            # (tools/seomun.py SHOP_PAVE: on the ground map too)
    us = [k * 0.5 for k in range(int(u_end / 0.5) + 1)] + ([u_end] if u_end % 0.5 else [])
    zp = lambda u, v: g(u, max(v, 0.3)) + 0.1
    for u0, u1 in zip(us, us[1:]):
        mb.face([(*P(u0, 0.0), zp(u0, 0.0)), (*P(u1, 0.0), zp(u1, 0.0)), (*P(u1, VD), zp(u1, VD)), (*P(u0, VD), zp(u0, VD))], 'stone_step')
        mb.face([(*P(u0, VD), g(u0, VD) - 0.3), (*P(u1, VD), g(u1, VD) - 0.3), (*P(u1, VD), zp(u1, VD)), (*P(u0, VD), zp(u0, VD))][::-1], 'stone_step')
    for u_, sg in ((0.0, 1), (u_end, -1)):
        q = [(*P(u_, 0.0), g(u_, 0.3) - 0.3), (*P(u_, VD), g(u_, VD) - 0.3), (*P(u_, VD), zp(u_, VD)), (*P(u_, 0.0), zp(u_, 0.0))]
        mb.face(q[::-1] if sg > 0 else q, 'stone_step')
    box(d0 - 0.15, d1 + 0.15, 0.0, D + 0.6, min(zp(d0, 0.6), zp(d1, 0.6)) - 0.05, max(floor, zp(d0, 0.6) + 0.02), 'stone_step')
    return [mb]


def north_gate_frame(bid):
    """북문 (tools/muak.py GATE_FRAMES, reference/고증/3.21 「북문 · 갈림길 · 서쪽 학사길」): one of the two concrete frames
    either side of the loop road, a ㄇ in plan open to the road: its two end walls and the back wall 3.3 m over the road
    (the 1997 scans: bright on three sides from above and dark inside, 27/16; the tops' height in the 1996 and 1997
    pairs), white outside, the end of each end wall towards the road a column faced with rubble, the black iron leaf
    folded inside along the open side (Kakao roadview 2009-05 4611473, Naver 2010-09).  The campus.json hall keeps its
    outline (the walker's wall) and its place in the list; its colour draws are made by a ghost (blender/build.py)."""
    b = next((b for b in CAMPUS['buildings'] if b['id'] == bid), None)
    if b is None:
        return []
    other = next((o for o in CAMPUS['buildings'] if o['id'] in (991041, 991042) and o['id'] != bid), None)
    P = [tuple(p) for p in b['footprint']]
    cx, cy = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
    # the frame's own axes: t along the longer edges (the road), n across them towards the road (the other frame)
    e = max(((P[i], P[(i + 1) % len(P)]) for i in range(len(P))), key=lambda ab: math.dist(*ab))
    L = math.dist(*e)
    tx, ty = (e[1][0] - e[0][0]) / L, (e[1][1] - e[0][1]) / L
    nx, ny = -ty, tx
    if other is not None:
        ox = sum(p[0] for p in other['footprint']) / len(other['footprint']) - cx
        oy = sum(p[1] for p in other['footprint']) / len(other['footprint']) - cy
        if ox * nx + oy * ny < 0:
            nx, ny = -nx, -ny
    us = [(p[0] - cx) * tx + (p[1] - cy) * ty for p in P]
    vs = [(p[0] - cx) * nx + (p[1] - cy) * ny for p in P]
    u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs)
    W = lambda u, v: (cx + tx * u + nx * v, cy + ty * u + ny * v)
    g = min(ground(*W(u, v)) for u in (u0, u1) for v in (v0, v1))
    top = b['base'] + b['height']
    z0 = g - 0.3
    ang = math.atan2(ty, tx)
    mb = MeshBuilder('lm_north_gate_%d' % bid)
    T = 0.45                                                    # the walls' thickness
    box = lambda ua, ub, va, vb, za, zb, mat: mb.box((*W((ua + ub) / 2, (va + vb) / 2), (za + zb) / 2),
                                                     (ub - ua, vb - va, zb - za), mat, rotz=ang, skip=('bottom',))
    box(u0, u0 + T, v0, v1 - 0.55, z0, top, 'plaster_white')                 # the end walls
    box(u1 - T, u1, v0, v1 - 0.55, z0, top, 'plaster_white')
    box(u0 + T, u1 - T, v0, v0 + T, z0, top, 'plaster_white')                # the back wall
    for ua, ub in ((u0 - 0.04, u0 + T + 0.08), (u1 - T - 0.08, u1 + 0.04)):  # the rubble-faced columns towards the road
        box(ua, ub, v1 - 0.55, v1, z0, top + 0.02, 'stone_rubble_gray')
    # the leaf, folded in panels inside the open side: rails and close bars to 0.5 m under the top
    zg = g + 0.03
    hl = top - 0.5 - zg
    va = v1 - 0.75
    for zz in (zg + 0.08, zg + hl / 2, zg + hl - 0.05):
        box(u0 + T, u1 - T, va - 0.03, va + 0.03, zz - 0.04, zz + 0.04, 'metal_dark')
    n = int((u1 - u0 - 2 * T) / 0.12)
    for k in range(n + 1):
        u = u0 + T + 0.06 + k * (u1 - u0 - 2 * T - 0.12) / max(n, 1)
        box(u - 0.012, u + 0.012, va - 0.015 - 0.06 * (k % 2), va + 0.015 - 0.06 * (k % 2), zg, zg + hl, 'metal_dark')
    return [mb]


def north_gate_lodge(bid=991043):
    """북문 수위실 (tools/muak.py GATE_LODGE, reference/고증/3.21 「북문 · 갈림길 · 서쪽 학사길」): one storey on the south
    frame's inner side, its walls (the campus.json outline) 0.5 m inside the flat slab the 1997 scans have (x 14.3 -
    23.15, y 903.5 - 909.5, the north-west corner cut; top 48.75 m, 3.5 m over the road; the 1996 winter pair the same).
    The look as in Kakao roadview 2009-05 (4611473) and 2010 (1016786556 - 558), the same cut-cornered slab: white walls,
    a thick slab with a fascia, big windows on the cut corner and the west face over a grey dressed-stone plinth, the
    door and a window on the north face towards the road between the frames.  Its colour draws are made by a ghost."""
    b = next((b for b in CAMPUS['buildings'] if b['id'] == bid), None)
    if b is None:
        return []
    area2 = lambda Q: sum(Q[i][0] * Q[(i + 1) % len(Q)][1] - Q[(i + 1) % len(Q)][0] * Q[i][1] for i in range(len(Q)))
    P = [tuple(p) for p in b['footprint']]
    if area2(P) < 0:
        P.reverse()
    g = min(ground(*p) for p in P)
    top = b['base'] + b['height']
    z0, zf = g - 0.3, g + 0.35                      # (the foundation, the floor: steps up from the road)
    zs = top - 0.32                                 # (the slab's underside)
    wb, wt = zf + 0.6, zs - 0.35                    # (the windows' sill and head)
    mb = MeshBuilder('lm_north_gate_lodge')

    def wall(a, c, openings, plinth=()):
        """a wall face a -> c (outside on its right), openings [(s0, s1, zb, zt, glass)] along it (m) and heights"""
        L = math.dist(a, c)
        t = ((c[0] - a[0]) / L, (c[1] - a[1]) / L)
        n = (t[1], -t[0])                           # (outward)
        rz = math.atan2(t[1], t[0])
        Pt = lambda s, z, o=0.0: (a[0] + t[0] * s + n[0] * o, a[1] + t[1] * s + n[1] * o, z)
        ss = sorted({0.0, L} | {o[0] for o in openings} | {o[1] for o in openings})
        zz = sorted({z0, zs} | {o[2] for o in openings} | {o[3] for o in openings})
        for s0, s1 in zip(ss, ss[1:]):
            for za, zb in zip(zz, zz[1:]):
                op = next((o for o in openings if o[0] <= s0 + 1e-6 and s1 <= o[1] + 1e-6 and o[2] <= za + 1e-6 and zb <= o[3] + 1e-6), None)
                if op is None:
                    mb.face([Pt(s0, za), Pt(s1, za), Pt(s1, zb), Pt(s0, zb)], 'plaster_white')
                else:
                    mb.face([Pt(s0, za, -0.12), Pt(s1, za, -0.12), Pt(s1, zb, -0.12), Pt(s0, zb, -0.12)], op[4])
        for s0, s1, zb, zt, _ in openings:            # (reveals, head, sill and frames)
            for q in ([Pt(s0, zb), Pt(s0, zb, -0.12), Pt(s0, zt, -0.12), Pt(s0, zt)], [Pt(s1, zb), Pt(s1, zb, -0.12), Pt(s1, zt, -0.12), Pt(s1, zt)],
                      [Pt(s0, zt), Pt(s1, zt), Pt(s1, zt, -0.12), Pt(s0, zt, -0.12)]):
                mb.face(q, 'plaster_white')
                mb.face(q[::-1], 'plaster_white')
            if zb > zf + 0.1:
                mb.box(Pt((s0 + s1) / 2, zb - 0.03, 0.04), (s1 - s0 + 0.1, 0.16, 0.06), 'stone_trim', rotz=rz)
            for s in [s0 + 0.03, s1 - 0.03] + ([(s0 + s1) / 2] if s1 - s0 > 1.3 else []):
                mb.box(Pt(s, (zb + zt) / 2, -0.1), (0.05, 0.06, zt - zb), 'frame_silver', rotz=rz)
            if zt - zb > 1.2:                       # (the transom low in each light, as the 2009 - 2010 views have it)
                mb.box(Pt((s0 + s1) / 2, zb + (zt - zb) * 0.3, -0.1), (s1 - s0, 0.06, 0.05), 'frame_silver', rotz=rz)
        for s0, s1 in plinth:                        # (the dressed-stone plinth under the windows, 5 cm proud)
            mb.box(Pt((s0 + s1) / 2, (z0 + wb - 0.06) / 2, 0.03), (s1 - s0, 0.08, wb - 0.06 - z0), 'stone_ashlar', rotz=rz)

    for i in range(len(P)):
        a, c = P[i], P[(i + 1) % len(P)]
        L = math.dist(a, c)
        nb = math.degrees(math.atan2(c[1] - a[1], -(c[0] - a[0]))) % 360.0     # (the outward normal's bearing)
        if 300 < nb < 340:                              # the cut corner, facing north-west: one big window
            wall(a, c, [(0.25, L - 0.25, wb, wt, 'glass')], plinth=[(0.0, L)])
        elif 255 < nb < 285:                            # the west face: two windows from its north end, plain to the south
            o = [(L - 1.7, L - 0.2, wb, wt, 'glass'), (L - 3.2, L - 1.95, wb, wt, 'glass')] if L > 3.5 else [(0.3, L - 0.2, wb, wt, 'glass')]
            wall(a, c, o, plinth=[(max(0.0, o[-1][0] - 0.15), L)])
        elif nb < 20 or nb > 340:                       # the north face: the door near its west end, a window east of it
            wall(a, c, [(L - 1.4, L - 0.45, zf, zs - 0.45, 'glass_door'), (L - 2.9, L - 1.8, wb, wt, 'glass')])
            t = ((c[0] - a[0]) / L, (c[1] - a[1]) / L)
            n = (t[1], -t[0])
            for k in range(3):                          # (three steps up to the door from the road between the frames)
                h, d = zf - k * 0.12, 0.3 * (k + 1)
                mb.box((a[0] + t[0] * (L - 0.925) + n[0] * d / 2, a[1] + t[1] * (L - 0.925) + n[1] * d / 2, (z0 + h) / 2),
                       (1.5, d, h - z0), 'stone_step', rotz=math.atan2(t[1], t[0]))
        else:                                           # the east and south faces: plain
            wall(a, c, [])
    # the slab: 0.5 m out from the walls, 0.32 m thick, its fascia white
    def nrm(a, c):
        L = math.dist(a, c)
        return ((c[1] - a[1]) / L, -(c[0] - a[0]) / L)          # (outward on a counter-clockwise outline)
    R = []
    for i in range(len(P)):                          # (each corner where its two walls' lines 0.5 m out meet)
        n1, n2 = nrm(P[i - 1], P[i]), nrm(P[i], P[(i + 1) % len(P)])
        k = 0.5 / (1.0 + n1[0] * n2[0] + n1[1] * n2[1])
        R.append((P[i][0] + (n1[0] + n2[0]) * k, P[i][1] + (n1[1] + n2[1]) * k))
    mb.face([(x, y, top) for x, y in R], 'roof_flat')
    mb.face([(x, y, zs) for x, y in R][::-1], 'plaster_white')
    for i in range(len(R)):
        a, c = R[i], R[(i + 1) % len(R)]
        mb.face([(a[0], a[1], zs), (c[0], c[1], zs), (c[0], c[1], top), (a[0], a[1], top)], 'plaster_white')
    return [mb]


def north_toll():
    """북문 주차 요금정산소와 차단기 (campus.json `north_toll`, tools/build_campus.py NORTH_TOLL; reference/고증/3.21
    「북문 · 갈림길 · 서쪽 학사길」): the box on the loop's inner edge 31 m from the fork in the 1996 - 1999 scans (3.2 x
    1.5 m, 2.2 - 2.6 m over the road) with a bar across the road at each end, the toll booth of the campus's paid parking
    (1994-11: 북문 among the five gates with barriers and booths, 동아일보 1994-04-27; 「북문 자동차출입 통제 게이트」,
    조선일보 1996-04-08).  The look after the campus's booth on 백양로 in autumn 1997 (reference/학교홈페이지/bakyang.jpg):
    yellow walls with big dark windows, a flat roof, a yellow ticket post, a red and white bar; on a low island.  The bars
    lowered across the road as the scans have them.  Local u along the road, -v towards it."""
    T = CAMPUS.get('north_toll')
    if not T:
        return []
    x, y = T['pos']
    L, W = T['size']
    c, s = math.cos(T['rot']), math.sin(T['rot'])
    W_ = lambda u, v: (x + u * c - v * s, y + u * s + v * c)
    z0 = min(ground(*W_(u, v)) for u in (-L / 2, L / 2) for v in (-W / 2, W / 2))
    mb = MeshBuilder('lm_north_toll')
    mb.xf = local_frame(x, y, T['rot'], z0)
    up = max(ground(*W_(u, v)) for u in (-L / 2, L / 2) for v in (-W / 2, W / 2)) - z0
    zi = up + 0.15                                                      # (the island's top)
    mb.box((0, 0, (zi - 0.3) / 2), (L + 0.6, W + 0.6, zi + 0.3), 'concrete', skip=('bottom',))
    zt = zi + T['height'] - 0.3                                              # (the walls' head; the roof slab over it)
    mb.box((0, 0, zi + 0.45), (L, W, 0.9), 'paint_yellow', skip=('bottom', 'top'))
    for sg in (-1, 1):                                                  # glass all round over the sills
        mb.box((0, sg * (W / 2 - 0.02), zi + 1.45), (L - 0.3, 0.04, 1.1), 'glass_car')
        mb.box((sg * (L / 2 - 0.02), 0, zi + 1.45), (0.04, W - 0.3, 1.1), 'glass_car')
        for k in (-1, 1):                                               # the corner posts
            mb.box((sg * (L / 2 - 0.08), k * (W / 2 - 0.08), zi + 1.45), (0.16, 0.16, 1.1), 'paint_yellow', skip=('bottom', 'top'))
    mb.box((0, 0, (zi + 2.0 + zt) / 2), (L, W, zt - zi - 2.0), 'paint_yellow', skip=('bottom',))
    mb.box((0, 0, zt + 0.08), (L + 0.2, W + 0.2, 0.16), 'paint_yellow')
    mb.box((0, 0, zt + 0.17), (L + 0.36, W + 0.36, 0.02), 'roof_metal', skip=('bottom',))
    # the bars: a post at either end of the box, one on each side of it, its bar lowered across that lane
    for u, sd in T['bars']:
        zr = ground(*W_(u, sd * (W / 2 + 0.45))) - z0
        mb.box((u, sd * (W / 2 + 0.45), zr + 0.45), (0.3, 0.3, 0.9), 'paint_yellow', skip=('bottom',))
        n = 6
        for k in range(n):                                              # white with red bands
            v0 = W / 2 + 0.6 + k * T['bar'] / n
            mb.box((u, sd * (v0 + T['bar'] / n / 2), zr + 0.85), (0.07, T['bar'] / n, 0.07), 'paint_white' if k % 2 == 0 else 'light_red')
    return [mb]


def rope(mb, line, r, mat, seg=6):
    """a round rope along a line of points: rings square to it, so that it runs in one piece however it slopes"""
    tag = 'rope%d' % len(mb.faces)
    rings, up = [], Vector((0.0, 0.0, 1.0))
    for i, p in enumerate(line):
        d = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        a = d.cross(up).normalized()
        b = a.cross(d)
        rings.append([tuple(p + (a * math.cos(2 * math.pi * k / seg) + b * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)])
    for A, B in zip(rings, rings[1:]):
        for k in range(seg):
            j = (k + 1) % seg
            mb.face([A[j], A[k], B[k], B[j]], mat, smooth=tag)


def stream():
    """청송대 개울 (tools/stream97.py, reference/고증/3.23.1_청송대_개울.md): the brook along the floor of the wood's valley
    (the ground: stream97.grade) from a pool at its head down to the path by the east road, under the path through two
    concrete pipes and out into the pond.  The water lies just over the ground the game draws, level across its width
    and never rising downstream, between low banks in the ground's own material ('terrain_drape') with natural stones
    along both edges and in the water.  At the head a level pool ringed with stones, held by a weir of stones;
    stepping stones where the game's walks cross (S['fords']).  At the foot (S['culvert'], S['pond']; roadview
    2008 - 2010 and the campus office's photo of before the 2021 works): the path over the pipes with a rope rail on
    white posts along both edges, under its west edge a wall of dressed stones laid on the diagonal with the
    two pipes' mouths, and from the wall's foot the pond: sunk under the yard (build_campus pulls its floor's nodes
    down and decks the yard round it: stream97.pond_grade), its rim natural stones in courses, the water level.
    Its own random stream."""
    S = CAMPUS.get('stream')
    if not S:
        return []
    rr = random.Random(199611)
    # (the ground the game shows: the terrain as drawn, or by the pond the yard's deck over it)
    gd = lambda x, y: max(ground_drawn(x, y), common.plate_z(x, y) or -1e9)
    pts = [Vector(p) for p in S['pts']]
    for _ in range(2):                                           # (the corners rounded: Chaikin, twice)
        q = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            q += [a * 0.75 + b * 0.25, a * 0.25 + b * 0.75]
        pts = q + [pts[-1]]
    L = [0.0]
    for a, b in zip(pts, pts[1:]):
        L.append(L[-1] + (b - a).length)
    LEN = L[-1]
    d0 = (pts[1] - pts[0]).normalized()
    R0 = S['pool'] - 0.1                                         # (the pool reaches back to the wall's face)
    U_POOL = S['pool_len'] * 0.2                                 # (level down to the weir)

    def pos(u):
        if u <= 0.0:
            return pts[0] + d0 * u
        u = min(u, LEN - 1e-6)
        lo, hi = 0, len(L) - 2
        while lo < hi:
            mid = (lo + hi + 1) // 2
            lo, hi = (mid, hi) if L[mid] <= u else (lo, mid - 1)
        return pts[lo] + (pts[lo + 1] - pts[lo]) * ((u - L[lo]) / max(L[lo + 1] - L[lo], 1e-9))

    def frame(u):
        d = (pos(u + 0.4) - pos(u - 0.4)).normalized() if 0.0 < u < LEN - 0.4 else \
            (d0 if u <= 0.0 else (pts[-1] - pts[-2]).normalized())
        return pos(u), d, Vector((-d.y, d.x))
    ph = [rr.uniform(0.0, 6.28) for _ in range(4)]

    def half(u):
        w = S['half'] * (1.0 + 0.16 * math.sin(u * 0.55 + ph[0]) + 0.1 * math.sin(u * 1.3 + ph[1]))
        if u < 0.0:
            return S['pool'] * (0.8 + 0.2 * (1.0 + u / R0))
        if u < S['pool_len']:
            t = u / S['pool_len']
            t = t * t * (3 - 2 * t)
            return S['pool'] * (1 - t) + w * t
        return w
    # sections every 0.5 m: the water's level = the highest ground under it + 6 cm, level in the pool, never rising
    # downstream
    K = int(round((LEN + R0) / 0.5))
    U = [-R0 + (LEN + R0) * k / K for k in range(K + 1)]
    zs = []
    C_ = S.get('culvert')
    before = lambda q: not C_ or (q - Vector(C_['at'])).dot(Vector(C_['flow'])) < -(C_['path'] / 2 + 0.12)
    for u in U:
        p, _, n = frame(u)
        h = half(u)
        # (the last section stands askew to the pipes' headwall: only its points before the wall, not the path behind it)
        zs.append(max(gd(*q) for q in [p + n * o for o in (-h, -h / 2, 0.0, h / 2, h)] if before(q)) + 0.06)
    zp = max(z for u, z in zip(U, zs) if u <= U_POOL)
    zw = [zp if u <= U_POOL else z for u, z in zip(U, zs)]
    for k in range(K - 1, -1, -1):
        zw[k] = max(zw[k], zw[k + 1])

    def level(u):
        f = min(max((u + R0) / (LEN + R0) * K, 0.0), K - 1e-6)
        k = int(f)
        return zw[k] + (zw[k + 1] - zw[k]) * (f - k)

    def rock(mb, c, nrm, ln, dp, z0, z1, key, flat=0.0, mat='stream_stone'):
        """a water-worn grey stone: c its foot's middle, ln long across nrm, dp deep, from z0 (sunk) up to z1, its
        outline a few broad lobes, its crown a low cap; flat: a level top (a stepping stone).  One sheet of the
        texture over it from above (no seam between its faces)"""
        yaw = rr.uniform(-0.6, 0.6)
        t0 = Vector((nrm.y, -nrm.x))
        t, nr = t0 * math.cos(yaw) + nrm * math.sin(yaw), nrm * math.cos(yaw) - t0 * math.sin(yaw)
        seg, rings = 12, 5
        lob = [(rr.uniform(0.0, 0.12), rr.uniform(0.0, 6.28)), (rr.uniform(0.04, 0.16), rr.uniform(0.0, 6.28)),
               (rr.uniform(0.0, 0.09), rr.uniform(0.0, 6.28))]
        jit = [[rr.uniform(-0.035, 0.035) for _ in range(seg)] for _ in range(rings + 1)]
        tx, ty = rr.uniform(-0.14, 0.14) * (1 - flat), rr.uniform(-0.14, 0.14) * (1 - flat)
        cap = 0.34 + 0.4 * flat                                 # (the crown ring's radius)
        ox, oy = rr.uniform(-0.1, 0.1) * ln, rr.uniform(-0.1, 0.1) * dp      # (the crown off the foot's middle)
        Q = []
        for j in range(rings + 1):
            f = j / rings
            th = (math.pi / 2) * f
            rad = cap + (1 - cap) * math.cos(th) ** (0.75 - 0.35 * flat)
            row = []
            for i in range(seg):
                a = 2 * math.pi * i / seg
                r = rad * (1 + sum(A * math.cos((m + 1) * a - p0) for m, (A, p0) in enumerate(lob)) + jit[j][i])
                cx, cy = 0.5 * ln * r * math.cos(a) + ox * f, 0.5 * dp * r * math.sin(a) + oy * f
                cz = z0 + (z1 - z0) * (math.sin(th) ** 0.7) + (tx * cx + ty * cy) * f
                q = c + t * cx + nr * cy
                row.append((q.x, q.y, cz))
            Q.append(row)
        uv = lambda v: (v[0] + 0.45 * v[2], v[1] + 0.45 * v[2])
        for j in range(rings):
            for i in range(seg):
                k = (i + 1) % seg
                q = [Q[j][i], Q[j][k], Q[j + 1][k], Q[j + 1][i]]
                mb.face(q, mat, uvs=[uv(v) for v in q], smooth=key)
        mb.face(Q[rings], mat, uvs=[uv(v) for v in Q[rings]], smooth=key)

    wt, bd, st, bk = MeshBuilder('lm_stream_water'), MeshBuilder('lm_stream_bed'), MeshBuilder('lm_stream_stones'), MeshBuilder('lm_stream_banks')
    pr, sp = MeshBuilder('lm_stream_pond_rim'), MeshBuilder('lm_stream_trickle')
    # the water and the bed under it
    OW = (-1.0, -0.6, 0.0, 0.6, 1.0)
    A = None
    for k, u in enumerate(U):
        p, _, n = frame(u)
        h = half(u)
        row = [(p + n * (h * o), zw[k]) for o in OW], [(p + n * ((h + 0.3) * o), zw[k] - 0.05) for o in OW]
        if A is not None:
            for i in range(len(OW) - 1):
                for mbx, a_, b_, mat in ((wt, A[0], row[0], 'stream_water'), (bd, A[1], row[1], 'stream_bed')):
                    mbx.face([(a_[i][0].x, a_[i][0].y, a_[i][1]), (a_[i + 1][0].x, a_[i + 1][0].y, a_[i + 1][1]),
                              (b_[i + 1][0].x, b_[i + 1][0].y, b_[i + 1][1]), (b_[i][0].x, b_[i][0].y, b_[i][1])][::-1], mat,
                             smooth='strm')
        A = row
    # the banks: from just under the water's edge up H over it within 0.3 m, level to 0.6 m, then down to the ground
    # in an S (3 cm under it at the end); only where they stand over the ground (uphill of the water there is none)
    def bank_ring(u, sg):
        p, _, n = frame(u)
        h, z = half(u), level(u)
        H = 0.2 + 0.05 * math.sin(u * 0.8 + ph[2] + sg)
        far = p + n * (sg * (h + 2.0))
        run = min(4.2, max(1.7, (z + H - gd(far.x, far.y)) / 0.22))
        out = []
        for d in [-0.25, 0.0, 0.15, 0.3, 0.45, 0.6] + [0.6 + run * i / 6 for i in range(1, 7)] + [1.0 + run]:
            q = p + n * (sg * (h + d))
            g = gd(q.x, q.y)
            if d <= 0.0:
                zz = z - 0.04 + 0.06 * (d + 0.25) / 0.25
            elif d <= 0.3:
                t = d / 0.3
                zz = z + 0.02 + (H - 0.02) * (1 - (1 - t) ** 1.6)
            elif d <= 0.6:
                zz = z + H
            else:
                t = min(1.0, (d - 0.6) / run)
                w = 1.0 - t * t * (3 - 2 * t)
                zz = g + (z + H - g) * w - 0.03 * (1 - w)
            out.append((round(q.x, 4), round(q.y, 4), zz))
        return out
    nf = 0
    for sg in (1, -1):
        A = bank_ring(U[0], sg)
        for k in range(1, K + 1):
            B = bank_ring(U[k], sg)
            for i in range(len(A) - 1):
                q = [A[i], B[i], B[i + 1], A[i + 1]]
                if all(z < gd(x, y) + 0.005 for x, y, z in q):
                    continue
                q = q if sg > 0 else q[::-1]
                bk.face(q, 'terrain_drape', smooth='strm_bank')
                WALK_FACES.append([tuple(v) for v in q])
                nf += 1
            A = B
    # the stones: along both edges (gaps between them, none at the fords), a few in the water, the weir under the pool
    fords = S.get('fords', [])
    n_st = 0
    for sg in (1, -1):
        u = -R0 + 0.3
        while u < LEN - 0.8:
            ln = rr.uniform(0.3, 0.8) * (1.5 if rr.random() < 0.08 else 1.0)
            dp = ln * rr.uniform(0.6, 0.9)
            um = u + ln / 2
            if all(abs(um - f) > 1.0 for f in fords):
                p, _, n = frame(um)
                z = level(um)
                c = p + n * (sg * (half(um) + rr.uniform(0.0, 0.22)))
                rock(st, c, n * sg, ln, dp, z - 0.14, z + min(0.55, 0.1 + ln * rr.uniform(0.25, 0.5)), 'st%d' % n_st)
                n_st += 1
            u += ln * (rr.uniform(0.85, 1.0) if rr.random() < 0.7 else rr.uniform(1.4, 2.6))
    u = S['pool_len'] + 1.5
    while u < LEN - 1.5:
        if all(abs(u - f) > 1.2 for f in fords):
            p, _, n = frame(u)
            ln = rr.uniform(0.28, 0.6)
            rock(st, p + n * (half(u) * rr.uniform(-0.65, 0.65)), n, ln, ln * rr.uniform(0.65, 0.9), level(u) - 0.1,
                 level(u) + rr.uniform(0.04, 0.16), 'st%d' % n_st)
            n_st += 1
        u += rr.uniform(1.4, 3.4)
    for row, (du, dz) in enumerate(((0.3, 0.0), (0.75, -0.16))):         # the weir: two rows of stones edge to edge
        uw = U_POOL + du
        p, d, n = frame(uw)
        h = half(uw)
        o = -h - 0.25 + 0.3 * row
        while o < h + 0.2:
            ln = rr.uniform(0.6, 1.0)
            rock(st, p + n * (o + ln / 2) + d * rr.uniform(-0.1, 0.1), d, ln, rr.uniform(0.5, 0.75), level(U_POOL + 1.2) - 0.15,
                 zp + dz + rr.uniform(-0.03, 0.06), 'st%d' % n_st)
            n_st += 1
            o += ln * 0.88
    for f in fords:                                                       # stepping stones: flat tops 12 cm over the water
        p, d, n = frame(f)
        h = half(f)
        m = max(3, int(round((2 * h + 0.5) / 0.62)))
        for i in range(m):
            o = (i - (m - 1) / 2) * 0.62
            rock(st, p + n * o + d * rr.uniform(-0.06, 0.06), n, 0.5, 0.46, level(f) - 0.1, level(f) + 0.12, 'st%d' % n_st, flat=1.0)
            n_st += 1
    wl = MeshBuilder('lm_stream_head')
    # (the 견치돌 wall's faces on their own: blender/bake.py leaves them unbaked, the pond's bed and rim under and beside
    # them would count as halls shading them and the pale wall would come out dark)
    cf = MeshBuilder('lm_stream_culvert')
    # the pool's back: stones round it where the valley's head slope comes down (no wall: how the head looked is not
    # known)
    n0 = Vector((-d0.y, d0.x))
    for k in range(9):
        a = math.pi * (k / 8.0 - 0.5)
        c = pts[0] - d0 * (R0 * 0.3) - (d0 * math.cos(a) + n0 * math.sin(a)) * (R0 * 0.9)
        o = -(d0 * math.cos(a) + n0 * math.sin(a))
        ln = rr.uniform(0.5, 0.95)
        rock(st, c + o * rr.uniform(0.0, 0.15), o, ln, ln * rr.uniform(0.65, 0.9), zp - 0.15, zp + rr.uniform(0.22, 0.6), 'st%d' % n_st)
        n_st += 1
    # the foot: the path over the pipes, the wall and the pond
    C, PD = S.get('culvert'), S.get('pond')
    if C and PD:
        up = Vector((0.0, 0.0, 1.0))
        fl = Vector(C['flow']).normalized()                      # the water's way through the pipes
        ac = Vector((-fl.y, fl.x))
        at = Vector(C['at'])
        tilt = lambda q: float(DATUM.at(q.x, q.y))
        W = lambda q, z: (q.x, q.y, z + tilt(q))                 # (해발 at a place -> the working datum)
        yard = lambda q: ground(q.x, q.y) - tilt(q)              # the ground or the yard's deck (해발)
        poly = [Vector(q) for q in PD['poly']]
        cen = sum(poly, Vector((0.0, 0.0))) / len(poly)
        floor = ground_drawn(cen.x, cen.y) - tilt(cen)           # the pond's floor (해발: its nodes are level)
        wlv = floor + PD['depth']                                # the water
        face = at + fl * (C['path'] / 2 + 0.15)                  # the wall's face, on the pond
        back = at - fl * (C['path'] / 2 + 0.15)                  # the pipes' upper mouths
        hw, t = C['w'] / 2, C['t']
        inv = wlv + 0.15                                         # the pipes' floor on the pond: just over the water
        inv_up = max(inv, zw[K] - 0.12 - tilt(back))             # and up the brook: just under its water there
        on_wall = lambda q: abs((q - face).dot(fl)) < 0.4 and abs((q - face).dot(ac)) < hw + 0.3
        # the outline cut every 0.7 m, and its sense (outward: right of an edge of a counter-clockwise outline)
        ring = []
        for a_, b_ in zip(poly, poly[1:] + poly[:1]):
            m = max(1, int(round((b_ - a_).length / 0.7)))
            ring += [a_ + (b_ - a_) * (i / m) for i in range(m)]
        edges = list(zip(ring, ring[1:] + ring[:1]))
        sgn = 1.0 if sum(a_.x * b_.y - b_.x * a_.y for a_, b_ in edges) > 0 else -1.0
        # the water: a fan round the pond's middle
        for a_, b_ in edges:
            ma, mb_ = cen + (a_ - cen) * 0.5, cen + (b_ - cen) * 0.5
            q0, q1 = [W(cen, wlv), W(ma, wlv), W(mb_, wlv)], [W(ma, wlv), W(a_, wlv), W(b_, wlv), W(mb_, wlv)]
            wt.face(q0 if sgn > 0 else q0[::-1], 'stream_water', smooth='pond')
            wt.face(q1 if sgn > 0 else q1[::-1], 'stream_water', smooth='pond')
        # its lining from under the floor up to the yard's deck (wet earth behind the stones), but along the wall
        for a_, b_ in edges:
            if on_wall(a_) and on_wall(b_):
                continue
            e = (b_ - a_).normalized()
            o = Vector((e.y, -e.x)) * sgn
            q = [W(a_, floor - 0.2), W(b_, floor - 0.2), W(b_, yard(b_ + o * 0.3) + 0.03), W(a_, yard(a_ + o * 0.3) + 0.03)]
            wl.face(q[::-1] if sgn > 0 else q, 'stream_bed')
        # the rim's stones in courses of 0.4 m from the water up to the yard, the top course on the rim and each one
        # under it a step further into the pond (two or three along the sidewalk's side, four on the yard's)
        for course in range(6):
            k = 0
            while k < len(ring):
                a_, b_ = edges[k]
                e = (b_ - a_).normalized()
                o = Vector((e.y, -e.x)) * sgn
                ln = rr.uniform(0.55, 1.1)
                zy = yard(a_ + o * 0.3)
                nc = max(1, int(math.ceil((zy + 0.1 - (wlv - 0.25)) / 0.4)))      # the courses here
                by_wall = abs((a_ - face).dot(ac)) < hw - 0.3 and abs((a_ - face).dot(fl)) < 1.5   # (the wall's face stays clear)
                if course < nc and not on_wall(a_) and not (by_wall and course < nc - 1):
                    z0 = wlv - 0.25 + course * 0.4
                    z1 = min(z0 + rr.uniform(0.45, 0.62), zy + rr.uniform(0.08, 0.3)) if course < nc - 1 else zy + rr.uniform(0.08, 0.3)
                    c = a_ + e * (ln * 0.4) - o * ((nc - 1 - course) * 0.24 + 0.12 + rr.uniform(-0.05, 0.08))
                    rock(pr, c, o, ln, ln * rr.uniform(0.65, 0.9), z0 + tilt(a_), max(z1, z0 + 0.3) + tilt(a_), 'pr%d' % n_st, mat='pond_stone')
                    n_st += 1
                k += max(1, int(round(ln * 0.92 / 0.7)))
        # the wall of dressed stones across the pond's upper end, laid on the diagonal (the stone's sheet turned 45
        # deg), a concrete coping on it; its back in the path's fill
        z0 = floor - 0.3
        r2 = math.sqrt(0.5)
        duv = lambda a, z: ((a + z) * r2, (z - a) * r2)
        # (the path's level beside a point on its edge, read 0.6 m in from the edge: over the edge itself the deck's plate
        # mixes in the trench, or ends at the pond)
        inner = lambda q: q - fl * ((q - at).dot(fl) - math.copysign(C['path'] / 2 - 0.6, (q - at).dot(fl)))
        lip = lambda q: yard(inner(q)) + 0.03                    # (the walls' tops: just over the path, running with it)

        def headwall(c, o, w, t_):
            """a wall of the dressed stones across the brook, its face's middle c, looking along o, its top as the path
            runs behind it (roadview 2010-12: the stones' own top, no coping)"""
            e = Vector((-o.y, o.x))
            m = 6
            P = [c + e * (w * (i / m - 0.5)) for i in range(m + 1)]
            ztop = [lip(q) for q in P]
            for i in range(m):
                a0, a1 = w * (i / m - 0.5), w * ((i + 1) / m - 0.5)
                cf.face([W(P[i], z0), W(P[i + 1], z0), W(P[i + 1], ztop[i + 1]), W(P[i], ztop[i])], 'culvert_stone',
                        uvs=[duv(a0, z0), duv(a1, z0), duv(a1, ztop[i + 1]), duv(a0, ztop[i])])
                cf.face([W(P[i], ztop[i]), W(P[i + 1], ztop[i + 1]), W(P[i + 1] - o * t_, ztop[i + 1]), W(P[i] - o * t_, ztop[i])],
                        'culvert_stone', uvs=[duv(a0, 0.0), duv(a1, 0.0), duv(a1, t_), duv(a0, t_)])
                cf.face([W(P[i + 1] - o * t_, z0), W(P[i] - o * t_, z0), W(P[i] - o * t_, ztop[i]), W(P[i + 1] - o * t_, ztop[i + 1])],
                        'culvert_stone', uvs=[duv(a1, z0), duv(a0, z0), duv(a0, ztop[i]), duv(a1, ztop[i + 1])])
            for q, zt, first in ((P[0], ztop[0], True), (P[-1], ztop[-1], False)):          # (its two ends)
                r, uv = [W(q - o * t_, z0), W(q, z0), W(q, zt), W(q - o * t_, zt)], [duv(0.0, z0), duv(t_, z0), duv(t_, zt), duv(0.0, zt)]
                cf.face(r if first else r[::-1], 'culvert_stone', uvs=uv if first else uv[::-1])
        headwall(face, fl, C['w'], t * 0.6)
        headwall(back, -fl, C.get('w_up', C['w']), 0.3)          # (the upper mouths', over the deck's break: stream97.pond_grade)
        # the two pipes' mouths: on the pond, and up the brook
        ri, ro, seg = C['pipe'], C['pipe'] + 0.07, 16
        for sg_ in (-1, 1):
            for end, o in ((face, fl), (back, -fl)):
                c = Vector(W(end + ac * (sg_ * C['gap'] / 2), (inv if o.dot(fl) > 0 else inv_up) + ri))
                P_ = lambda r, a, dep: tuple(c + Vector((ac.x, ac.y, 0.0)) * (r * math.cos(a)) + up * (r * math.sin(a)) + Vector((o.x, o.y, 0.0)) * dep)
                F_ = (lambda q: q) if o.dot(fl) > 0 else (lambda q: q[::-1])
                key = '%d%d' % (sg_, o.dot(fl) > 0)
                for i in range(seg):
                    a, b = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg
                    wl.face(F_([P_(ro, a, 0.0), P_(ro, b, 0.0), P_(ro, b, 0.1), P_(ro, a, 0.1)]), 'concrete', smooth='pipe' + key)      # the collar
                    wl.face(F_([P_(ro, a, 0.1), P_(ro, b, 0.1), P_(ri, b, 0.1), P_(ri, a, 0.1)]), 'concrete')                        # its end
                    wl.face(F_([P_(ri, a, 0.1), P_(ri, b, 0.1), P_(ri, b, 0.015), P_(ri, a, 0.015)]), 'concrete_dark', smooth='bore' + key)
                wl.face(F_([P_(ri, 2 * math.pi * i / seg, 0.015) for i in range(seg)]), 'void_black')     # (the bore: dark, just off the face)
            # the water out of the pipe into the pond (the fountain's spray: it runs)
            c = face + ac * (sg_ * C['gap'] / 2)
            w_ = ri * 0.62
            sp.face([W(c - ac * w_ + fl * 0.12, inv + 0.03), W(c + ac * w_ + fl * 0.12, inv + 0.03),
                     W(c + ac * w_ * 1.15 + fl * 0.3, wlv), W(c - ac * w_ * 1.15 + fl * 0.3, wlv)], 'water_spray')
        # the banks of the brook's last metres down to the upper mouths: natural stones in courses up to the ground, each
        # course further back (the ground there falls over a metre to the pipes)
        for sg in (1, -1):
            for course in range(4):
                u = LEN - 3.4 + 0.25 * course
                while u < LEN + 0.1:
                    ln = rr.uniform(0.5, 0.85)
                    p, d, n = frame(min(u + ln / 2, LEN - 0.05))
                    c = p + n * (sg * (half(min(u + ln / 2, LEN)) + 0.18 + 0.36 * course))
                    u += ln * 0.9
                    z0, g = level(LEN - 0.1) - 0.2 + 0.32 * course, gd(c.x, c.y)
                    if not before(c + fl * 0.25) or z0 > gd(*(c + n * (sg * 0.5))) + 0.05:
                        continue
                    rock(st, c, n * sg, ln, ln * rr.uniform(0.65, 0.9), min(z0, g - 0.1), max(z0 + rr.uniform(0.38, 0.5), g + 0.08), 'mb%d' % n_st)
                    n_st += 1
        # beside the mouths: stones in courses up the trench's two slopes, against their wall (stream97.pond_grade: square to it)
        for sg in (1, -1):
            for course in range(5):
                for row in range(2):
                    ln = rr.uniform(0.5, 0.72)
                    c = back - fl * (0.24 + 0.5 * row + rr.uniform(-0.04, 0.06)) + ac * (sg * (1.22 + 0.27 * course + rr.uniform(-0.04, 0.04)))
                    z0, g = level(LEN - 0.1) - 0.2 + 0.31 * course, gd(c.x, c.y)
                    if z0 > g - 0.12:
                        continue
                    rock(st, c, ac * -sg, ln, ln * rr.uniform(0.7, 0.9), min(z0, g) - 0.12, max(z0 + rr.uniform(0.34, 0.44), g + 0.06), 'mw%d' % n_st)
                    n_st += 1
        # the low wall of natural stones behind the yard south of the pond and on along the steps' right edge (S['rim']: its
        # foot's and its top's ground, over the water): courses of 0.4 m, each a little further back than the one under it,
        # before a face of earth that closes the deck's break
        rim = [(Vector(r[:2]), wlv + r[2], wlv + r[3]) for r in S.get('rim', [])]
        rl = [0.0]
        for (a_, _, _), (b_, _, _) in zip(rim, rim[1:]):
            rl.append(rl[-1] + (b_ - a_).length)
            q = [W(a_, rim[len(rl) - 2][1] - 0.35), W(b_, rim[len(rl) - 1][1] - 0.35), W(b_, rim[len(rl) - 1][2] + 0.03), W(a_, rim[len(rl) - 2][2] + 0.03)]
            wl.face(q, 'stream_bed')
            wl.face(q[::-1], 'stream_bed')
            # (walked on across the deck's break: who came over the wall's top fell through it to the ground under the deck)
            e = (b_ - a_).normalized() * 0.03
            o = Vector((e.y, -e.x)) * (0.12 / 0.03)
            WALK_FACES.append([W(p, rim[k][2] + 0.02) for p, k in ((a_ - e - o, len(rl) - 2), (b_ + e - o, len(rl) - 1), (b_ + e + o, len(rl) - 1), (a_ - e + o, len(rl) - 2))])

        def on_rim(u):
            k = min(max(1, sum(1 for l in rl if l < u)), len(rl) - 1)
            f = (u - rl[k - 1]) / max(rl[k] - rl[k - 1], 1e-9)
            (a_, a0, a1), (b_, b0, b1) = rim[k - 1], rim[k]
            e = (b_ - a_).normalized()
            return a_ + (b_ - a_) * f, a0 + (b0 - a0) * f, a1 + (b1 - a1) * f, Vector((e.y, -e.x))       # (its right: the higher side)
        by_steps = next((l - 0.3 for l, r in zip(rl, S.get('rim', [])) if (Vector(r[:2]) - Vector(S['steps']['pts'][0])).length < 1.4), 1e9)
        for course in range(4):
            u = 0.7 + 0.2 * (course % 2)
            while rim and u < rl[-1] - 0.5:
                ln = rr.uniform(0.6, 1.1)
                q, lo, hi, o = on_rim(u + ln / 2)
                u += ln * rr.uniform(0.88, 0.98)
                nc = max(1, int(math.ceil((hi - lo - 0.12) / 0.4)))
                if hi - lo < 0.2 or course >= nc:
                    continue
                ln *= min(1.0, 0.45 + 0.8 * (hi - lo))         # (smaller where the wall runs out)
                dp = ln * rr.uniform(0.6, 0.8)
                z0 = lo - 0.15 + 0.4 * course
                z1 = z0 + rr.uniform(0.5, 0.62) if course < nc - 1 else hi + rr.uniform(0.06, 0.2)
                # (beside the steps a little further back: clear of who walks at their edge)
                back_ = 0.1 if u > by_steps else 0.0
                rock(pr, q + o * (0.1 * course - dp * (0.3 - 2 * back_) + back_ + rr.uniform(-0.03, 0.05)), -o, ln, dp, z0 + tilt(q), max(z1, z0 + 0.3) + tilt(q), 'bw%d' % n_st, mat='pond_stone')
                n_st += 1
        # the stone steps from the path's end up to the terrace (S['steps']; roadview 2010-12): long blocks of pale stone, a
        # little uneven, bending with the bank; walked on as the slope through their nosings
        sp_ = S.get('steps')
        if sp_:
            mid, at_, hw_ = [Vector(q) for q in sp_['pts']], sp_['at'], sp_['w'] / 2
            sl = [0.0]
            for a_, b_ in zip(mid, mid[1:]):
                sl.append(sl[-1] + (b_ - a_).length)

            def on_steps(u):
                k = min(max(1, sum(1 for l in sl if l < u)), len(sl) - 1)
                p = mid[k - 1] + (mid[k] - mid[k - 1]) * ((u - sl[k - 1]) / (sl[k] - sl[k - 1]))
                # (its direction eased over a metre, so that the treads fan round the bends)
                f = lambda v: mid[0] + (mid[1] - mid[0]) * (v / sl[1]) if v < 0 else mid[-1] + (mid[-1] - mid[-2]) * ((v - sl[-1]) / (sl[-1] - sl[-2])) if v > sl[-1] else \
                    next(mid[i] + (mid[i + 1] - mid[i]) * ((v - sl[i]) / (sl[i + 1] - sl[i])) for i in range(len(sl) - 1) if v <= sl[i + 1] + 1e-9)
                e = (f(u + 0.7) - f(u - 0.7)).normalized()
                return p, Vector((-e.y, e.x))
            zs_ = [sp_['foot'] + (sp_['head'] - sp_['foot']) * (i + 1) / len(at_) for i in range(len(at_))]
            ends = at_[1:] + [at_[-1] + 0.55]
            sm = MeshBuilder('lm_stream_steps')
            for i, (u0, u1, z) in enumerate(zip(at_, ends, zs_)):
                (p0, n0_), (p1, n1_) = on_steps(u0), on_steps(u1 + 0.06)
                wl_, wr_ = hw_ + rr.uniform(-0.1, 0.06), hw_ + rr.uniform(-0.02, 0.06)
                nb = 2 if rr.random() < 0.75 else 1          # (one long block or two side by side)
                cut_ = rr.uniform(-0.35, 0.35)
                for k in range(nb):
                    oa, ob = (wl_ if k == 0 else cut_ - 0.008), (-wr_ if k == nb - 1 else cut_ + 0.008)
                    zt = wlv + z + (rr.uniform(-0.012, 0.012) if nb > 1 else 0.0)
                    f0 = rr.uniform(-0.02, 0.03)
                    d0_ = Vector((n0_.y, -n0_.x))
                    T_ = [p0 + n0_ * oa - d0_ * f0, p0 + n0_ * ob - d0_ * f0, p1 + n1_ * ob, p1 + n1_ * oa]
                    top = [W(q, zt) for q in T_]
                    bot = [W(q, zt - 0.42) for q in T_]
                    ctr = sum((Vector(v) for v in top), Vector((0.0, 0.0, 0.0))) / 4
                    e_ = Vector((n0_.x, n0_.y))
                    uv_ = lambda v: (Vector(v[:2]).dot(e_) + 0.37 * i, Vector(v[:2]).dot(d0_) + v[2])
                    sm.face(top, 'brook_step', uvs=[uv_(v) for v in top])
                    for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
                        q = [bot[a], bot[b], top[b], top[a]]
                        nr_ = (Vector(q[1]) - Vector(q[0])).cross(Vector(q[2]) - Vector(q[0]))
                        q = q if nr_.dot(Vector(q[0]) - ctr) > 0 else q[::-1]
                        sm.face(q, 'brook_step', uvs=[uv_(v) for v in q])
            # the slope through the nosings, from the ground before the first to the head
            us, hz = [at_[0] - 0.4] + at_ + [at_[-1] + 0.7], [sp_['foot']] + zs_ + [zs_[-1]]
            F_ = []
            for u, z in zip(us, hz):
                p, n = on_steps(max(u, 0.0)) if u >= 0.0 else (mid[0] + (mid[0] - mid[1]).normalized() * -u, on_steps(0.0)[1])
                F_.append((W(p + n * (hw_ + 0.08), wlv + z), W(p - n * (hw_ + 0.08), wlv + z)))
            for (a, b), (c, d) in zip(F_, F_[1:]):
                WALK_FACES.append([a, b, d, c])
        # the rope rails along both edges of the path: white posts, two ropes hanging a little between them (roadview
        # 2010-12 and 2010-09: four posts a side; the ropes run with the path, one smooth line from post to post)
        rl = C.get('rail', 1.0)
        gz = lambda q: yard(inner(q)) + tilt(q)
        for side, off in (('pond', 1.0), ('brook', -1.0)):
            posts = [at + fl * (off * (C['path'] / 2 - 0.05)) + ac * a for a in C['rails'][side]]
            for q in posts:
                wl.cylinder((q.x, q.y), 0.05, gz(q) - 0.15, gz(q) + rl, 'paint_white', seg=10)
            for a_, b_ in zip(posts, posts[1:]):
                for hgt in (rl - 0.1, rl * 0.5):
                    n_ = 10
                    line = [Vector((*(a_ + (b_ - a_) * (i / n_)), gz(a_) * (1 - i / n_) + gz(b_) * (i / n_) + hgt - 0.1 * 4 * (i / n_) * (1 - i / n_)))
                            for i in range(n_ + 1)]
                    rope(wl, line, 0.018, 'rope_white')
    print('청송대 개울: %.1f m, water %.2f -> %.2f m (work), %d stones, %d bank faces, fords %s' % (LEN, zp, zw[K], n_st, nf, fords))
    return [bd, bk, st, pr, wl, cf, wt, sp] + ([sm] if C and PD and S.get('steps') else [])
