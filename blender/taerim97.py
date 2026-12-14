"""태림레코드's house: 연세로's east row, the north corner of 연세로4길 (tools/yro97.py FRONTS kind 'taerim';
reference/고증/4.10.8.7).

The 서울연구원 photos of 1996 have the house from the south and the south-west over the low houses across 연세로4길
(52006 · 52106 · 51992 · 52192, 1600 px): four storeys clad in grey stone panels under a top storey whose walls lean
inwards, clad in white panels four courses high.  In the leaning south wall two wide windows in dark frames, a small
gable of green glass standing over the middle of each; in the west one, over 연세로, narrow slits (five in the Kakao
roadview of 2009-03, 4010821, where the top storey is still the same).  The south face under it: a small window by
the street corner and two wide ones to a storey, their glass blacked out; in the fourth floor's round and three-cornered
badges, in the third floor's the red letters 「비디오방」 after two small yellow ones.  The west face under the trees:
a narrow window towards the north and a wide one to the corner on the third and fourth floors (52192, the roadview).
The stair to the floors over the shop is at the north end of the front in the roadview; the shop on the corner
takes the other two bays.

The box (campus.json town.blocks) stays tools/sinchon_rotary.py's; blender/yrofront.py build() hands the block here.
Nothing draws from blender/town.py houses()' stream.
"""
import math
import random

from common import ground as land
import yrofront as Y

TEX = 'taerim97'
W_PX, H_PX = 1024, 512


def uv(x0, y0, x1, y1):
    """taerim97.png's pixels (y down) -> a quad's uvs from its lower left counter-clockwise"""
    return [(x0 / W_PX, 1 - y1 / H_PX), (x1 / W_PX, 1 - y1 / H_PX), (x1 / W_PX, 1 - y0 / H_PX), (x0 / W_PX, 1 - y0 / H_PX)]


UV_VIDEO, UV_TRI = uv(2, 178, 510, 326), uv(514, 178, 682, 326)
UV_BADGE = (uv(2, 344, 510, 492), uv(514, 344, 1022, 492))


class Lean:
    """a wall F leaning inwards over [zb, zt] by `lean` at zt (out_: m it stands out of F at zb); l0, l1: the lean of
    the walls it meets at its left and right ends (the hips).  P as blender/yrofront.py Face's"""

    def __init__(self, F, zb, zt, lean, l0, l1, out_=0.0):
        self.F, self.zb, self.zt, self.lean, self.l0, self.l1, self.out = F, zb, zt, lean, l0, l1, out_
        self.L, self.n, self.zw = F.L, F.n, F.zw

    def k(self, z):
        return (z - self.zb) / (self.zt - self.zb)

    def P(self, s, z, d=0.0):
        k = self.k(z)
        return self.F.P(s, z, d + self.out * (1 - k) - self.lean * k)

    def xy(self, s, d=0.0):
        return self.F.xy(s, d)

    def ends(self, z):
        k = self.k(z)
        return -self.out * (1 - k) + self.l0 * k, self.L + self.out * (1 - k) - self.l1 * k


def lean_wall(mb, G, wins, zs, zh, mat):
    """the leaning wall G with the openings wins [(w0, w1)] left between zs and zh"""
    zb, zt = G.zb, G.zt
    poly = lambda pts: mb.face([G.P(s, z) for s, z in pts], mat)
    if not wins:
        (a0, a1), (b0, b1) = G.ends(zb), G.ends(zt)
        poly([(a0, zb), (a1, zb), (b1, zt), (b0, zt)])
        return
    (a0, a1), (b0, b1), (c0, c1), (d0, d1) = G.ends(zb), G.ends(zs), G.ends(zh), G.ends(zt)
    poly([(a0, zb), (a1, zb), (b1, zs), (b0, zs)])
    poly([(c0, zh), (c1, zh), (d1, zt), (d0, zt)])
    wins = sorted(wins)
    poly([(b0, zs), (wins[0][0], zs), (wins[0][0], zh), (c0, zh)])
    for (_, w1), (w0, _) in zip(wins, wins[1:]):
        poly([(w1, zs), (w0, zs), (w0, zh), (w1, zh)])
    poly([(wins[-1][1], zs), (b1, zs), (c1, zh), (wins[-1][1], zh)])


def _tex(mb, F, s0, s1, z0, z1, uvs, d, mat=TEX):
    mb.quad(F.P(s0, z0, d), F.P(s1, z0, d), F.P(s1, z1, d), F.P(s0, z1, d), mat, uvs=uvs)


def _bay(mb, F, s0, s1, make, kind):
    """one of lane97.png's ground floor bays (blender/yrofront.py bays)"""
    u0, u1 = kind / 4 + 0.002, (kind + 1) / 4 - 0.002
    v1 = 1 - (1024 + make * 224 + 1) / 2048
    v0 = 1 - (1024 + (make + 1) * 224 - 1) / 2048
    mb.quad(F.P(s0, 0), F.P(s1, 0), F.P(s1, Y.SHOP_H), F.P(s0, Y.SHOP_H), 'lane97', uvs=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def house(mb, b, sp, aircon=None):
    cx, cy, L, W, ang, base, lv = b[:7]
    c, s = math.cos(ang), math.sin(ang)
    Pb = lambda u, v: (cx + u * c - v * s, cy + u * s + v * c)
    q = [Pb(-L / 2, -W / 2), Pb(L / 2, -W / 2), Pb(L / 2, W / 2), Pb(-L / 2, W / 2)]        # SW, SE, NE, NW
    zw = base + 0.3
    foot = min(-0.9, min(land(*p) for p in q) - 0.6 - zw)
    lev = sp['lev']
    g, zm, zr, top = lev[1], lev[4], lev[5], sp['top']
    wall, white = sp['wall'], sp['top_wall']
    st = dict(wall=wall, glass=sp['glass'], frame=sp['frame'], trim=Y.TRIM)
    stw = dict(st, wall=white, reveal=white)
    lw, ls, le = sp['lean']
    out_ = sp.get('proud', 0.1)                               # (on the south; the west and east panels stand out 0.1 m)
    FW = Y.Face(q[3], q[0], zw)                               # the front over 연세로: from the north end
    FS = Y.Face(q[0], q[1], zw)                               # over 연세로4길: from the street corner
    FE = Y.Face(q[1], q[2], zw)                               # the back
    FN = Y.Face(q[2], q[3], zw)                               # the party wall
    # ---- the front's ground floor: the stair's door in the north bay, the shop's glass door and its show window
    stair = sp['stair']
    Y.rect(mb, FW, 0.0, FW.L, foot, 0.0, 'concrete')
    Y.stair_bay(mb, FW, 0.0, stair, wall)
    rng = random.Random(7611)
    Y.shop(mb, FW, stair, FW.L, wall, Y.MUSIC, rng, door=FW.L / 2)
    Y.rect(mb, FW, 0.0, FW.L, Y.SHOP_H, g, wall)
    Y.box(mb, FW, 0.0, FW.L, g - 0.1, g + 0.06, 0.0, 0.07, Y.TRIM)
    # (the shop's board over its two bays is the rows': tools/sinchon_rotary.py yro_rows, campus.json town.shops)
    # ---- the front's storeys: a narrow window towards the north, a wide one to the corner
    for f in (2, 3, 4):
        z0, z1 = lev[f - 1], lev[f]
        zs = z0 + 1.0
        Y.row(mb, FW, 0.0, FW.L, z0, z1, [(FW.L * 0.10, FW.L * 0.27, 'sash', 2), (FW.L * 0.36, FW.L * 0.955, 'fixed', 4)], zs, zs + 1.3, st)
    # ---- over 연세로4길: a show window by the corner, then wall; a small window and two wide ones to a storey
    Y.rect(mb, FS, 0.0, FS.L, foot, 0.0, 'concrete')
    nb = max(2, round(FS.L / 3.0))
    Y.shop(mb, FS, 0, FS.L / nb, wall, Y.MUSIC, rng, corner=True)
    for k in range(1, nb):
        _bay(mb, FS, FS.L * k / nb, FS.L * (k + 1) / nb, 1 if k == 2 else 3, 3)
    Y.rect(mb, FS, 0.0, FS.L, Y.SHOP_H, g, wall)
    SW_ = [(0.058, 0.148), (0.23, 0.50), (0.58, 0.86)]         # (shares of the face from the corner: 52006 · 52106)
    for f in (2, 3, 4):
        z0, z1 = lev[f - 1], lev[f]
        zs, zh = z0 + 1.1, z0 + 2.3
        wins = [(FS.L * a, FS.L * b_, 'fixed', 1 if f > 2 else (1 if k == 0 else 3)) for k, (a, b_) in enumerate(SW_)]
        Y.row(mb, FS, 0.0, FS.L, z0, z1, wins, zs, zs + 1.2, st, sill=False)
        if f == 2:
            continue
        # (the blacked-out glass: the fourth floor's badges, the third's letters)
        for k, (a, b_) in enumerate(SW_):
            if f == 4:
                uvs = UV_TRI if k == 0 else UV_BADGE[k - 1]
            elif k == 0:
                continue
            else:
                uvs = UV_VIDEO
            _tex(mb, FS, FS.L * a + 0.06, FS.L * b_ - 0.06, zs + 0.06, zs + 1.14, uvs, -0.14 + 0.03)
    # ---- the back, the party wall
    Y.rect(mb, FE, 0.0, FE.L, foot, g, wall)
    for f in (2, 3, 4):
        Y.storey(mb, FE, 0.0, FE.L, lev[f - 1], lev[f], ('punch', max(1, round(FE.L / 3.6)), 1.3, 1.2), st)
    Y.rect(mb, FN, 0.0, FN.L, foot, zm, wall)
    # ---- the top storey: white panels on walls leaning in, standing a little out of the stone at their foot
    GW = Lean(FW, zm, top, lw, 0.0, ls, 0.1)
    GS = Lean(FS, zm, top, ls, lw, le, out_)
    GE = Lean(FE, zm, top, le, ls, 0.0, 0.1)
    GS.ends = lambda z, G=GS: (-0.1 * (1 - G.k(z)) + G.l0 * G.k(z), G.L + 0.1 * (1 - G.k(z)) - G.l1 * G.k(z))
    # (the west one's north end and the east one's stand on the party wall's line: no lean there, nothing standing out)
    GW.ends = lambda z, G=GW: (0.0, G.L + out_ * (1 - G.k(z)) - G.l1 * G.k(z))
    GE.ends = lambda z, G=GE: (-out_ * (1 - G.k(z)) + G.l0 * G.k(z), G.L)
    # over 연세로: narrow slits
    n_sl, sw_, sh_ = sp.get('slits', 5), 0.5, 1.05
    zs = zm + 1.35
    slits = [(GW.L * (0.1 + 0.8 * k / (n_sl - 1)) - sw_ / 2, GW.L * (0.1 + 0.8 * k / (n_sl - 1)) + sw_ / 2) for k in range(n_sl)]
    lean_wall(mb, GW, slits, zs, zs + sh_, white)
    for w0, w1 in slits:
        Y.window(mb, GW, w0, w1, zs, zs + sh_, stw, lights=1, sash=False, sill=False, d=0.12, glass='glass_green', dark=True)
    # over 연세로4길: two wide windows, a small gable of green glass over the middle of each
    zs, zh = zm + 1.37, zm + 2.37
    wide = [(GS.L * 0.169, GS.L * 0.494), (GS.L * 0.527, GS.L * 0.855)]
    lean_wall(mb, GS, wide, zs, zh, white)
    for w0, w1 in wide:
        Y.window(mb, GS, w0, w1, zs, zh, stw, lights=4, sash=False, sill=False, d=0.12, glass='glass_green', dark=True)
        m_, hb, hh = (w0 + w1) / 2, 0.66, 0.56
        a_, b_, t_ = (m_ - hb, zh - 0.02), (m_ + hb, zh - 0.02), (m_, zh + hh)
        mb.face([GS.P(a_[0], a_[1], 0.05), GS.P(b_[0], b_[1], 0.05), GS.P(t_[0], t_[1], 0.05)], 'glass_green', panes=(1, 1))
        fw = 0.07                                             # (its dark frame along the two slopes)
        for (s0, z0), (s1, z1) in ((a_, t_), (t_, b_)):
            dz = fw * math.hypot(s1 - s0, z1 - z0) / abs(s1 - s0)
            mb.quad(GS.P(s0, z0, 0.07), GS.P(s1, z1, 0.07), GS.P(s1, z1 + dz, 0.07), GS.P(s0, z0 + dz, 0.07), sp['frame'])
        mb.quad(GS.P(a_[0], a_[1], 0.0), GS.P(a_[0], a_[1], 0.05), GS.P(t_[0], t_[1], 0.05), GS.P(t_[0], t_[1], 0.0), sp['frame'])
        mb.quad(GS.P(t_[0], t_[1], 0.0), GS.P(t_[0], t_[1], 0.05), GS.P(b_[0], b_[1], 0.05), GS.P(b_[0], b_[1], 0.0), sp['frame'])
    lean_wall(mb, GE, [], 0, 0, white)
    # the party wall's top: upright, its two ends the leaning walls' (seen from the north)
    mb.face([FN.P(-0.1, zm), FN.P(FN.L + 0.1, zm), FN.P(FN.L - lw, top), FN.P(le, top)], white)
    # the foot of the panels standing out of the stone: its soffit
    for G in (GW, GS, GE):
        a0, a1 = G.ends(zm)
        mb.quad(G.F.P(a0, zm, 0.0), G.F.P(a1, zm, 0.0), G.F.P(a1, zm, G.out), G.F.P(a0, zm, G.out), white)
    # ---- the roof: the coping round it, the slab inside the parapet
    R = [Pb(-L / 2 + lw, -W / 2 + ls), Pb(L / 2 - le, -W / 2 + ls), Pb(L / 2 - le, W / 2), Pb(-L / 2 + lw, W / 2)]
    ins = 0.22
    I = [Pb(-L / 2 + lw + ins, -W / 2 + ls + ins), Pb(L / 2 - le - ins, -W / 2 + ls + ins), Pb(L / 2 - le - ins, W / 2 - ins),
         Pb(-L / 2 + lw + ins, W / 2 - ins)]
    mb.face([(x, y, zw + zr) for x, y in I], 'roof_flat')
    for i in range(4):
        a_, b_, ia, ib = R[i], R[(i + 1) % 4], I[i], I[(i + 1) % 4]
        mb.quad((a_[0], a_[1], zw + top), (b_[0], b_[1], zw + top), (ib[0], ib[1], zw + top), (ia[0], ia[1], zw + top), Y.TRIM)
        mb.quad((ib[0], ib[1], zw + zr), (ia[0], ia[1], zw + zr), (ia[0], ia[1], zw + top), (ib[0], ib[1], zw + top), white)
    # ---- on the roof (the photos: a low brown room with plants over it towards 연세로, a green screen east of it)
    for u0, u1, v0, v1, h, mat, cap in sp.get('roof', []):
        x_, y_ = Pb(-L / 2 + (u0 + u1) / 2, -W / 2 + (v0 + v1) / 2)
        mb.box((x_, y_, zw + zr + h / 2), (u1 - u0, v1 - v0, h), mat, rotz=ang, mats={'top': cap}, skip=('bottom',))
