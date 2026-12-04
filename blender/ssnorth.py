"""성산로 북쪽, 동문회관 동쪽의 집 줄 (1997; tools/ssnorth97.py, reference/고증/3.28 「동쪽 성산로 북쪽의 가게」).

campus.json town.ssnorth97: each house a block of blender/town.py's form (place, depth, width, the way it faces,
floor, storeys) and a front of blender/yrofront.py's (the height over the walk, walls, windows), drawn by yrofront's
house(); here the rest of what the photos of 1996 show: pitched roofs with gable ends (하늬솔빌딩 A · B), a rail round a
flat roof and a vaulted head on it (the grey house by 동문회관), a ground floor of glass behind low planters, an arched
window in a brick bay, the boards (sign_ssnorth97.png).  The mesh is named town_yro_fronts_ssnorth so that the town's
build bakes it and web/src/town.js binds it as it does 연세로's fronts.  Nothing draws from blender/town.py's streams.
"""
import math

from mathutils import Vector

from common import MeshBuilder, ground as land
import yrofront as Y


def _cell_uv(cell, kind):
    """sign_ssnorth97.png's cell (2 x 8 of 512 x 128 in 1024 x 1024) -> a board's uvs from its lower left counter-
    clockwise; an upright board ('v') lies turned a quarter anticlockwise in its cell, its top to the cell's left"""
    x0, y0 = (cell % 2) * 512, (cell // 2) * 128
    u0, u1 = (x0 + 3) / 1024, (x0 + 509) / 1024
    v0, v1 = 1 - (y0 + 125) / 1024, 1 - (y0 + 3) / 1024
    if kind == 'v':
        return [(u1, v0), (u1, v1), (u0, v1), (u0, v0)]
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]


def _faces(b):
    """the block's front (to 성산로) and its other three walls as yrofront Faces, with the walk's level"""
    cx, cy, L, W, ang, base = b[:6]
    c, s = math.cos(ang), math.sin(ang)
    Pb = lambda u, v: (cx + u * c - v * s, cy + u * s + v * c)
    q = [Pb(-L / 2, -W / 2), Pb(L / 2, -W / 2), Pb(L / 2, W / 2), Pb(-L / 2, W / 2)]
    zw = base + 0.3
    return Y.Face(q[3], q[0], zw), [Y.Face(q[i], q[i + 1], zw) for i in (0, 1, 2)], q, zw


def pitched(mb, b, sp, rf):
    """a pitched roof over the block, its ridge along the front: the slopes pass over the walls' top (sp top) and run
    out past them as eaves, gable ends at the block's two ends (the walls carried up in the wall's own material), a
    round window in a gable (rf['round']: 'W', 'E' or both)"""
    F, (G0, G1, G2), q, zw = _faces(b)
    top, rise, out = sp['top'], rf['rise'], rf.get('out', 0.45)
    wall = sp['wall']
    mat = rf.get('mat', 'roof_slate')
    L = b[2]
    # (F runs west -> east along the front; into the house is -d)
    e0, e1 = -out, F.L + out
    ze = top - rise * out / (L / 2)                                    # (the eaves: the slope carried past the wall)
    zr = top + rise
    f0, f1 = F.P(e0, ze, out), F.P(e1, ze, out)
    k0, k1 = F.P(e0, ze, -L - out), F.P(e1, ze, -L - out)
    r0, r1 = F.P(e0, zr, -L / 2), F.P(e1, zr, -L / 2)
    mb.quad(f0, f1, r1, r0, mat)
    mb.quad(k1, k0, r0, r1, mat)
    mb.quad(f1, f0, k0, k1, 'wood_soffit')                            # (under the eaves)
    for sx, end in ((0.0, 'W'), (F.L, 'E')):                          # (the gables in the end walls' planes)
        a, bb, cc = F.P(sx, top, 0.0), F.P(sx, top, -L), F.P(sx, zr, -L / 2)
        mb.face([bb, a, cc] if end == 'W' else [a, bb, cc], wall)
        if end in rf.get('round', ''):
            G = G2 if end == 'W' else G0
            Y.disc(mb, G, G.L / 2, top + rise * 0.4, min(0.75, rise * 0.2), sp['glass'], 0.03, ring=sp.get('trim', Y.TRIM))


def rail(mb, b, sp):
    """a steel rail round the flat roof's edge (the grey house by 동문회관, 52262)"""
    F, Gs, q, zw = _faces(b)
    top = sp['top']
    for G in [F] + Gs:
        n = max(2, round(G.L / 1.8))
        for k in range(n + 1):
            sx = 0.1 + (G.L - 0.2) * k / n
            Y.box(mb, G, sx - 0.03, sx + 0.03, top, top + 1.0, -0.12, -0.06, 'metal_dark', skip=())
        Y.box(mb, G, 0.0, G.L, top + 0.95, top + 1.02, -0.14, -0.04, 'metal_dark', skip=())
        Y.box(mb, G, 0.0, G.L, top + 0.45, top + 0.5, -0.12, -0.07, 'metal_dark', skip=())


def vault(mb, b, sp, vt):
    """a vaulted metal roof, its end to the road glazed (vt: from, to along the front, set back, depth, the walls' height
    under its springing over the roof's slab; set back 0 and height 0: the vault over the whole house, springing from
    the parapet's top)"""
    F, Gs, q, zw = _faces(b)
    s0, s1, back, dep, h = vt
    top = sp['top']
    zs = top - sp.get('par', 0.8)
    z1 = zs + h if back else top
    r = (s1 - s0) / 2
    sc = s0 + r
    n = 8
    arc = [(sc - r * math.cos(math.pi * k / n), z1 + r * 0.55 * math.sin(math.pi * k / n)) for k in range(n + 1)]
    d0, d1 = (-back, -back - dep) if back else (0.02, -dep - 0.02)
    for k in range(n):
        (sa, za), (sb, zb) = arc[k], arc[k + 1]
        mb.quad(F.P(sa, za, d0), F.P(sb, zb, d0), F.P(sb, zb, d1), F.P(sa, za, d1), 'roof_seam_grey', smooth='vault')
    zg = zs if back else z1                                           # (the glass's foot)
    mb.face([F.P(s0, zg, d0), F.P(s1, zg, d0)] + [F.P(s_, z_, d0) for s_, z_ in arc[::-1]], 'glass_reflect', panes=(3, 2))
    mb.face([F.P(s1, zg, d1), F.P(s0, zg, d1)] + [F.P(s_, z_, d1) for s_, z_ in arc], sp['wall'])
    if back and h > 0:                                                # (the side walls under the springing)
        for sx in (s0, s1):
            a, c_ = (d0, d1) if sx == s0 else (d1, d0)
            mb.quad(F.P(sx, zs, a), F.P(sx, zs, c_), F.P(sx, z1, c_), F.P(sx, z1, a), sp['wall'])
    for k in range(4):                                                # (the glazing's bars)
        sx = s0 + (s1 - s0) * (k + 1) / 5
        Y.box(mb, F, sx - 0.03, sx + 0.03, zg, z1 + r * 0.53 * math.sin(math.acos(min(1.0, abs(sx - sc) / r))), d0, d0 + 0.04, 'frame_dark', skip=())


def plain_ground(mb, F, g, wall, sp):
    """a ground storey of the wall and its windows (sp ground_win), no shop: the houses behind the row, the stair boxes"""
    foot = sp.get('_foot', -0.9)
    Y.rect(mb, F, 0.0, F.L, foot, 0.0, 'concrete')
    Y.storey(mb, F, 0.0, F.L, 0.0, g, tuple(sp.get('ground_win', ('punch', max(1, round(F.L / 3.6)), 1.2, 1.3))), sp)


def glass_ground(mb, F, g, wall, sp):
    """a ground floor of glass between square piers, low planters along its foot (the grey house, 52262)"""
    foot = sp.get('_foot', -0.9)
    Y.rect(mb, F, 0.0, F.L, foot, 0.0, 'concrete')
    n = max(1, round(F.L / 4.2))
    pw = 0.45
    for k in range(n + 1):
        sx = F.L * k / n
        a, c_ = max(0.0, sx - pw / 2), min(F.L, sx + pw / 2)
        Y.rect(mb, F, a, c_, 0.0, g, wall)
    for k in range(n):
        a, c_ = F.L * k / n + pw / 2, F.L * (k + 1) / n - pw / 2
        mb.quad(F.P(a, 0.0, -0.35), F.P(c_, 0.0, -0.35), F.P(c_, g - 0.5, -0.35), F.P(a, g - 0.5, -0.35), sp['glass'],
                panes=(max(1, round((c_ - a) / 1.4)), 1))
        Y.rect(mb, F, a, c_, g - 0.5, g, wall, -0.35)
        for s_ in (a, c_):                                            # (the reveals)
            p, r_ = (0.0, -0.35) if s_ == a else (-0.35, 0.0)
            mb.quad(F.P(s_, 0.0, p), F.P(s_, 0.0, r_), F.P(s_, g - 0.5, r_), F.P(s_, g - 0.5, p), wall)
        mb.quad(F.P(a, g - 0.5, 0.0), F.P(c_, g - 0.5, 0.0), F.P(c_, g - 0.5, -0.35), F.P(a, g - 0.5, -0.35), wall)
        # (a planter box before it, a low hedge in it)
        Y.box(mb, F, a + 0.15, c_ - 0.15, 0.0, 0.55, 0.0, 0.7, 'concrete_dark', skip=('back',))
        Y.box(mb, F, a + 0.25, c_ - 0.25, 0.55, 0.8, 0.08, 0.62, 'hedge_boxwood', skip=('back', 'bottom'))


def arch_ground(mb, F, g, wall, sp):
    """a brick bay whose ground floor is one round-headed window over a low sill, a door beside it (52262)"""
    foot = sp.get('_foot', -0.9)
    Y.rect(mb, F, 0.0, F.L, foot, 0.0, 'concrete')
    w0, w1 = 0.6, F.L - 1.9
    zh = min(g - 0.35, 0.6 + (w1 - w0) / 2 + 1.4)
    Y.row(mb, F, 0.0, w1 + 0.3, 0.0, g, [(w0, w1, 'arch', 2)], 0.6, zh, sp)
    # the door: glass in a dark frame
    Y.rect(mb, F, w1 + 0.3, F.L, 2.3, g, wall)
    Y.rect(mb, F, F.L - 0.25, F.L, 0.0, 2.3, wall)
    mb.quad(F.P(w1 + 0.3, 0.0, -0.2), F.P(F.L - 0.25, 0.0, -0.2), F.P(F.L - 0.25, 2.3, -0.2), F.P(w1 + 0.3, 2.3, -0.2), 'glass_door')


def boards(mb, b, sp, bd):
    """the house's boards [cell, kind, from, to along the front, z0, z1 over the walk, standing off]: a flat board on
    the wall ('h'), or an upright one out from the wall's foot at `from` ('v': to = how far out)"""
    F, Gs, q, zw = _faces(b)
    for cell, kind, a, c_, z0, z1, d in bd:
        uv = _cell_uv(cell, kind)
        if kind == 'h':
            Y.box(mb, F, a - 0.04, c_ + 0.04, z0 - 0.04, z1 + 0.04, 0.0, d, 'frame_dark', skip=('back',))
            mb.quad(F.P(a, z0, d + 0.005), F.P(c_, z0, d + 0.005), F.P(c_, z1, d + 0.005), F.P(a, z1, d + 0.005), 'sign_ssnorth97', uvs=uv)
        else:                                                         # (out from the wall: its two faces)
            t = 0.12
            o0, o1 = d, d + c_
            Y.box(mb, F, a - t / 2 - 0.02, a + t / 2 + 0.02, z0 - 0.05, z1 + 0.05, o0, o1, 'frame_dark', skip=())
            # the face to the east (+s) and to the west (-s): uvs so that the letters read top to bottom on both
            pe = [F.P(a + t / 2 + 0.025, z0, o1), F.P(a + t / 2 + 0.025, z0, o0), F.P(a + t / 2 + 0.025, z1, o0), F.P(a + t / 2 + 0.025, z1, o1)]
            pw = [F.P(a - t / 2 - 0.025, z0, o0), F.P(a - t / 2 - 0.025, z0, o1), F.P(a - t / 2 - 0.025, z1, o1), F.P(a - t / 2 - 0.025, z1, o0)]
            mb.face(pe, 'sign_ssnorth97', uvs=uv)
            mb.face(pw, 'sign_ssnorth97', uvs=uv)


def build(T, aircon=None):
    mb = MeshBuilder('town_yro_fronts_ssnorth')
    S = T.get('ssnorth97')
    if not S:
        return mb
    for h in S['houses']:
        b, sp = h['b'], dict(h['sp'])
        if 'floors' in sp:
            sp['floors'] = {int(k): tuple(v) for k, v in sp['floors'].items()}
        for k in ('win', 'side_win', 'ground_win'):
            if k in sp:
                sp[k] = tuple(sp[k])
        if 'open' in sp:
            sp['open'] = tuple(sp['open'])
        g = sp.pop('ground_kind', None)
        if g == 'glass':
            sp['ground'] = glass_ground
        elif g == 'arch':
            sp['ground'] = arch_ground
        elif g == 'plain':
            sp['ground'] = plain_ground
        Y.house(mb, b, sp, aircon)
        if h.get('roof'):
            pitched(mb, b, sp, h['roof'])
        if h.get('rail'):
            rail(mb, b, sp)
        if h.get('vault'):
            vault(mb, b, sp, h['vault'])
        boards(mb, b, sp, h.get('boards', []))
    print('성산로 북쪽 집 줄: %d houses, %d faces' % (len(S['houses']), len(mb.faces)))
    return mb
