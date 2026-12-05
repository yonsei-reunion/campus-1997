"""연세로13길, the alley along the rail bank's foot west of the bridge (tools/yro97.py LANE13; reference/고증/4.10.12).

오늘의 책 moved here on 1996-12-20 from its house on 연세로 (한국일보 1996-11-19 · 1997-02-27): the ground floor's west
bay and the basement of the granite-clad house 「한성」.  Its navy board still hung over the shut shutter in the Kakao
roadview of 2010-10-22 (1016149815 · 1016149816) and in 주간경향's photo of 2010-10; the board, the shutter's stripes,
the brass letters over the two houses' doors, the walls and windows are read off those.  The shop open is in KBS 뉴스 9
of 1997-03-04: the same board lit over a glass door at the east end and two panes of plate glass, the board not over
the door but from just east of the door's jamb to the west pier.

The houses are blocks of campus.json (tools/sinchon_rotary.py lane13: place, depth, storeys); blender/yrofront.py
build() hands them here, the modern ones drawn by its house() with the ground floor laid here, the old low houses
against the bank by cottage().  Nothing draws from blender/town.py houses()' stream.
"""
import math
import os
import random
import sys

from common import ROOT, ground as land
import yrofront as Y

sys.path.insert(0, os.path.join(ROOT, 'tools'))
import yro97  # noqa: E402

SHOP_TOP = 2.75              # (the shop's opening over the alley's floor: the shutter's top)


def uv(x0, y0, x1, y1):
    """lane13.png's pixels (1024 x 1024, y down) -> a quad's uvs from its lower left counter-clockwise"""
    return [(x0 / 1024, 1 - y1 / 1024), (x1 / 1024, 1 - y1 / 1024), (x1 / 1024, 1 - y0 / 1024), (x0 / 1024, 1 - y0 / 1024)]


UV_BOARD, UV_SHOP = uv(2, 2, 1022, 338), uv(2, 346, 766, 726)
UV_SHUTTER, UV_DOOR = uv(770, 346, 1022, 566), uv(770, 574, 1022, 866)
UV_NAME = {'한성': uv(2, 734, 510, 858), '상아빌딩': uv(2, 866, 510, 990)}
UV_OUT = {'MIDDY': uv(514, 734, 638, 1022)}


def _tex(mb, F, s0, s1, z0, z1, mat, uvs, d=0.0):
    mb.quad(F.P(s0, z0, d), F.P(s1, z0, d), F.P(s1, z1, d), F.P(s0, z1, d), mat, uvs=uvs)


def ground(mb, F, g, wall, sp):
    """the ground floor of a house of the alley from its segments sp['segs'] [(from, to, kind[, ...])], metres along
    the front from its left end as seen from outside (the east end of a house on the south side):
      'onul'     오늘의 책: the shop's front open, its board over it (the 4th value: the board's two ends)
      'door'     a glass double door set back under a slab that carries the house's name (the 4th value)
      'shutter'  rolled shutters down, the row's red, blue and yellow stripes across them
      'gate'     a dark steel gate between brick piers under a lintel (a house's own way in)
      'wall'     the wall, a small window in it if wide enough"""
    Y.rect(mb, F, 0.0, F.L, sp.get('_foot', -0.9), 0.0, 'concrete')        # (the plinth down to the house's foot)
    for seg in sp['segs']:
        s0, s1, kind = seg[:3]
        if kind == 'onul':
            Y.box(mb, F, s0, s1, 0.0, 0.12, 0.0, 0.3, 'concrete')            # (the stone step along the front)
            _tex(mb, F, s0 + 0.12, s1 - 0.12, 0.12, SHOP_TOP, 'lane13', UV_SHOP, -0.08)
            for a_, b_ in ((s0, s0 + 0.12), (s1 - 0.12, s1)):                 # (the stone either side, and its reveals)
                Y.rect(mb, F, a_, b_, 0.12, SHOP_TOP, wall)
            mb.quad(F.P(s0 + 0.12, 0.12, 0), F.P(s0 + 0.12, 0.12, -0.08), F.P(s0 + 0.12, SHOP_TOP, -0.08), F.P(s0 + 0.12, SHOP_TOP, 0), wall)
            mb.quad(F.P(s1 - 0.12, 0.12, -0.08), F.P(s1 - 0.12, 0.12, 0), F.P(s1 - 0.12, SHOP_TOP, 0), F.P(s1 - 0.12, SHOP_TOP, -0.08), wall)
            mb.quad(F.P(s0 + 0.12, SHOP_TOP, -0.08), F.P(s1 - 0.12, SHOP_TOP, -0.08), F.P(s1 - 0.12, SHOP_TOP, 0), F.P(s0 + 0.12, SHOP_TOP, 0), wall)
            Y.rect(mb, F, s0, s1, SHOP_TOP, g, wall)
            # the board: a lit box 0.2 m off the wall from just over the shutter's box, between its two ends
            b0, b1 = seg[3] if len(seg) > 3 else (s0, s1)
            h = (b1 - b0) * 336 / 1020
            zb = SHOP_TOP + 0.15
            _tex(mb, F, b0, b1, zb, zb + h, 'lane13_sign', UV_BOARD, 0.2)
            Y.box(mb, F, b0, b1, zb, zb + h, 0.0, 0.2, 'paint_white', skip=('back', 'front'))
        elif kind == 'door':
            name = seg[3]
            zd, rec = 2.3, 0.7
            c = (s0 + s1) / 2
            dw = min(2.0, s1 - s0 - 0.5)
            R = F.moved(-rec)
            _tex(mb, R, c - dw / 2, c + dw / 2, 0.0, zd, 'lane13', UV_DOOR)
            Y.rect(mb, R, s0, c - dw / 2, 0.0, zd + 0.15, wall)
            Y.rect(mb, R, c + dw / 2, s1, 0.0, zd + 0.15, wall)
            Y.rect(mb, R, c - dw / 2, c + dw / 2, zd, zd + 0.15, wall)
            mb.quad(F.P(s0, 0, 0), F.P(s0, 0, -rec), F.P(s0, zd + 0.15, -rec), F.P(s0, zd + 0.15, 0), wall)      # (the recess)
            mb.quad(F.P(s1, 0, -rec), F.P(s1, 0, 0), F.P(s1, zd + 0.15, 0), F.P(s1, zd + 0.15, -rec), wall)
            mb.quad(F.P(s0, 0, 0), F.P(s1, 0, 0), F.P(s1, 0, -rec), F.P(s0, 0, -rec), 'concrete')
            # the slab over the door, standing out of the wall: its name in brass letters along the front
            zs0, zs1, out = zd + 0.15, zd + 0.15 + 0.62, 0.42
            Y.box(mb, F, s0 - 0.1, s1 + 0.1, zs0, zs1, -rec, out, wall, skip=('back', 'front'))
            nw = min(s1 - s0 + 0.2, (zs1 - zs0) * 508 / 124)
            _tex(mb, F, c - nw / 2, c + nw / 2, zs0, zs1, 'lane13', UV_NAME[name], out)
            Y.rect(mb, F, s0 - 0.1, c - nw / 2, zs0, zs1, wall, out)
            Y.rect(mb, F, c + nw / 2, s1 + 0.1, zs0, zs1, wall, out)
            Y.rect(mb, F, s0, s1, zs1, g, wall)
        elif kind == 'shutter':
            n = max(1, round((s1 - s0) / 3.0))
            pw = 0.3
            bw = (s1 - s0 - pw * (n + 1)) / n
            zt = 2.6
            for k in range(n + 1):
                a_ = s0 + k * (bw + pw)
                Y.rect(mb, F, a_, a_ + pw, 0.0, zt, wall)
            for k in range(n):
                a_ = s0 + pw + k * (bw + pw)
                _tex(mb, F, a_, a_ + bw, 0.0, zt, 'lane13', UV_SHUTTER, -0.06)
                mb.quad(F.P(a_, 0, 0), F.P(a_, 0, -0.06), F.P(a_, zt, -0.06), F.P(a_, zt, 0), wall)
                mb.quad(F.P(a_ + bw, 0, -0.06), F.P(a_ + bw, 0, 0), F.P(a_ + bw, zt, 0), F.P(a_ + bw, zt, -0.06), wall)
            Y.rect(mb, F, s0, s1, zt, g, wall)
        elif kind == 'gate':
            c = (s0 + s1) / 2
            gw, zg = min(1.7, s1 - s0 - 0.6), 2.0
            Y.rect(mb, F, s0, c - gw / 2, 0.0, g, wall)
            Y.rect(mb, F, c + gw / 2, s1, 0.0, g, wall)
            Y.rect(mb, F, c - gw / 2, c + gw / 2, zg, g, wall)
            Y.rect(mb, F, c - gw / 2, c + gw / 2, 0.0, zg, 'metal_dark', -0.12)
            Y.rect(mb, F, c - 0.02, c + 0.02, 0.0, zg, 'trim_black', -0.11)
            mb.quad(F.P(c - gw / 2, 0, 0), F.P(c - gw / 2, 0, -0.12), F.P(c - gw / 2, zg, -0.12), F.P(c - gw / 2, zg, 0), wall)
            mb.quad(F.P(c + gw / 2, 0, -0.12), F.P(c + gw / 2, 0, 0), F.P(c + gw / 2, zg, 0), F.P(c + gw / 2, zg, -0.12), wall)
        else:
            if s1 - s0 > 2.4 and g > 2.6:
                Y.row(mb, F, s0, s1, 0.0, g, [((s0 + s1) / 2 - 0.7, (s0 + s1) / 2 + 0.7, 'sash', 2)], 1.25, 2.25, sp)
            else:
                Y.rect(mb, F, s0, s1, 0.0, g, wall)
    Y.box(mb, F, 0.0, F.L, g - 0.1, g + 0.06, 0.0, 0.05, sp.get('trim', Y.TRIM))
    for s_, z0, z1, name in sp.get('out_signs', []):          # (a board standing out from the wall: both its faces)
        w = (z1 - z0) * 124 / 288
        u = UV_OUT[name]
        sa, sb, d0, d1 = s_ - 0.04, s_ + 0.04, 0.12, 0.12 + w
        mb.quad(F.P(sa, z0, d0), F.P(sa, z0, d1), F.P(sa, z1, d1), F.P(sa, z1, d0), 'lane13_sign', uvs=u)
        mb.quad(F.P(sb, z0, d1), F.P(sb, z0, d0), F.P(sb, z1, d0), F.P(sb, z1, d1), 'lane13_sign', uvs=u)
        Y.box(mb, F, s_ - 0.04, s_ + 0.04, z0, z1, 0.12, 0.12 + w, 'paint_white', skip=('left', 'right'))
        Y.box(mb, F, s_ - 0.03, s_ + 0.03, z0 + 0.2, z0 + 0.26, 0.0, 0.12, 'metal_dark', skip=('back',))
        Y.box(mb, F, s_ - 0.03, s_ + 0.03, z1 - 0.26, z1 - 0.2, 0.0, 0.12, 'metal_dark', skip=('back',))


def _opening(mb, F, s0, s1, z0, z1, kind, wall, sp):
    """one opening of an old house's front over [s0, s1] x [z0, z1]:
      'win'   a small wooden window set 8 cm into the wall: two lights in a pale painted frame, a band of plaster
              standing 2 cm out round it, a thin sill
      'door'  a plank door in a painted frame
      'way'   a dark way in (a door standing open into an unlit room)"""
    d = 0.08 if kind != 'way' else 0.5
    inner = sp.get('dark', 'paint_black') if kind == 'way' else wall
    mb.quad(F.P(s0, z0, 0), F.P(s0, z0, -d), F.P(s0, z1, -d), F.P(s0, z1, 0), inner)
    mb.quad(F.P(s1, z0, -d), F.P(s1, z0, 0), F.P(s1, z1, 0), F.P(s1, z1, -d), inner)
    mb.quad(F.P(s0, z1, -d), F.P(s1, z1, -d), F.P(s1, z1, 0), F.P(s0, z1, 0), inner)
    if z0 > 0.01:
        mb.quad(F.P(s0, z0, 0), F.P(s1, z0, 0), F.P(s1, z0, -d), F.P(s0, z0, -d), inner)
    fr = sp.get('frame', 'frame_white')
    if kind == 'win':
        fw = 0.05
        Y.rect(mb, F, s0, s1, z0, z1, sp.get('glass', 'glass'), -d)
        for a_, b_ in ((s0, s0 + fw), (s1 - fw, s1), ((s0 + s1) / 2 - fw / 2, (s0 + s1) / 2 + fw / 2)):
            Y.rect(mb, F, a_, b_, z0, z1, fr, -d + 0.02)
        for a_, b_ in ((z0, z0 + fw), (z1 - fw, z1)):
            Y.rect(mb, F, s0, s1, a_, b_, fr, -d + 0.02)
        bw, bo = 0.09, 0.02                                    # (the plaster band round it)
        for a_, b_, c_, e_ in ((s0 - bw, s0, z0 - bw, z1 + bw), (s1, s1 + bw, z0 - bw, z1 + bw), (s0, s1, z1, z1 + bw),
                               (s0, s1, z0 - bw, z0)):
            Y.box(mb, F, a_, b_, c_, e_, 0.0, bo, wall)
    elif kind == 'door':
        fw = 0.07
        Y.rect(mb, F, s0 + fw, s1 - fw, z0, z1 - fw, sp.get('door', 'paint_blue'), -d)
        Y.rect(mb, F, s0, s0 + fw, z0, z1, fr, -d + 0.02)
        Y.rect(mb, F, s1 - fw, s1, z0, z1, fr, -d + 0.02)
        Y.rect(mb, F, s0, s1, z1 - fw, z1, fr, -d + 0.02)
    else:
        Y.rect(mb, F, s0, s1, z0, z1, inner, -d)


def cottage(mb, b, sp):
    """an old low house against the bank's foot: plastered walls, a low roof of dark cement tiles with its ridge along
    the alley, a door and small windows to the alley (the roadview of 2010 has the row still: one storey, white walls
    gone grey, a blue steel door, low eaves with a gutter).
    sp['front'], if given, is the front as read off a photo: [(from, to, kind, sill, head)] along it from its left end
    as seen from the alley (_opening's kinds); without it a door and a window or two by the house's own draw.
    sp['lean']: one slope from the front's eave up to the back wall (`rise` over the whole depth), no ridge;
    sp['deep'] (at the front's left end, at its right end): how far in the back wall is at each end, if not the box's.
    sp['gutter'] False: no gutter along the eave"""
    cx, cy, L, W, ang, base, lv = b[:7]
    c, s = math.cos(ang), math.sin(ang)
    Pb = lambda u, v: (cx + u * c - v * s, cy + u * s + v * c)
    q = [Pb(-L / 2, -W / 2), Pb(L / 2, -W / 2), Pb(L / 2, W / 2), Pb(-L / 2, W / 2)]
    zw = base + 0.3                                           # (the alley before the front: as blender/yrofront.py house())
    foot = min(-0.9, min(land(*p) for p in q) - 0.6 - zw)
    eave, rise = sp.get('eave', 2.5), sp.get('rise', 1.0)
    lean = bool(sp.get('lean'))
    wall = sp['wall']
    rnd = random.Random(int(round(cx * 100)) * 100003 + int(round(cy * 100)) * 7)
    F = Y.Face(q[3], q[0], zw)
    sp = dict(sp, glass=sp.get('glass', 'glass'), frame=sp.get('frame', 'frame_dark'))
    Y.rect(mb, F, 0.0, F.L, foot, 0.0, 'concrete')
    if sp.get('front') is not None:
        s_ = 0.0
        for s0, s1, kind, z0, z1 in sorted(sp['front']):
            Y.rect(mb, F, s_, s0, 0.0, eave, wall)
            Y.rect(mb, F, s0, s1, 0.0, z0, wall)
            Y.rect(mb, F, s0, s1, z1, eave, wall)
            _opening(mb, F, s0, s1, z0, z1, kind, wall, sp)
            if kind == 'door' and z0 > 0.05:                    # (its step up from the alley)
                Y.box(mb, F, s0 - 0.12, s1 + 0.12, 0.0, z0, 0.0, 0.32, 'concrete')
            s_ = s1
        Y.rect(mb, F, s_, F.L, 0.0, eave, wall)
    else:
        # the front: a door and a window or two, by the house's own draw
        n = max(2, round(F.L / 3.0))
        door = rnd.randrange(n)
        wins = []
        for k in range(n):
            a_ = F.L * (k + 0.5) / n
            if k == door:
                dw = 0.9
                Y.rect(mb, F, a_ - dw / 2, a_ + dw / 2, 0.0, 1.95, sp.get('door', 'paint_blue'), -0.08)
                mb.quad(F.P(a_ - dw / 2, 0, 0), F.P(a_ - dw / 2, 0, -0.08), F.P(a_ - dw / 2, 1.95, -0.08), F.P(a_ - dw / 2, 1.95, 0), wall)
                mb.quad(F.P(a_ + dw / 2, 0, -0.08), F.P(a_ + dw / 2, 0, 0), F.P(a_ + dw / 2, 1.95, 0), F.P(a_ + dw / 2, 1.95, -0.08), wall)
                mb.quad(F.P(a_ - dw / 2, 1.95, -0.08), F.P(a_ + dw / 2, 1.95, -0.08), F.P(a_ + dw / 2, 1.95, 0), F.P(a_ - dw / 2, 1.95, 0), wall)
                wins.append((a_ - dw / 2, a_ + dw / 2, None, 0))
            elif rnd.random() < 0.8:
                ww = rnd.choice([0.9, 1.2, 1.4])
                wins.append((a_ - ww / 2, a_ + ww / 2, 'sash', 2))
        s_ = 0.0
        for w0, w1, kind, lights in sorted(wins):
            Y.rect(mb, F, s_, w0, 0.0, eave, wall)
            if kind is None:
                Y.rect(mb, F, w0, w1, 1.95, eave, wall)
            else:
                Y.rect(mb, F, w0, w1, 0.0, 1.05, wall)
                Y.rect(mb, F, w0, w1, 2.0, eave, wall)
                Y.window(mb, F, w0, w1, 1.05, 2.0, sp, lights=lights, d=0.1)
            s_ = w1
        Y.rect(mb, F, s_, F.L, 0.0, eave, wall)
    o = sp.get('out', 0.35)
    roof = sp.get('roof', 'roof_cement')
    lo = 0.07                                                 # (the roof's underside: its boards, seen under the eaves)
    if lean:
        # the back wall as far in as sp['deep'] says at the front's left and right ends (the bank's wall is not
        # parallel to the alley); the sides up to the slope; one plane from the front's eave up to the back wall
        dl, dr = sp.get('deep', (L, L))
        q[2], q[1] = Pb(-L / 2 + dl, W / 2), Pb(-L / 2 + dr, -W / 2)
        k = rise / max(dl, dr)
        top = {0: eave, 3: eave, 1: eave + k * dr, 2: eave + k * dl}
        for i in (0, 1, 2):
            G = Y.Face(q[i], q[i + 1], zw)
            Y.rect(mb, G, 0.0, G.L, foot, eave, wall)
            up = [G.P(0, eave), G.P(G.L, eave)] + [G.P(G.L, top[i + 1])] * (top[i + 1] > eave) + [G.P(0, top[i])] * (top[i] > eave)
            mb.face(up, wall)
        e0, e1 = Pb(-L / 2 - o, -W / 2 - o), Pb(-L / 2 - o, W / 2 + o)
        b0, b1 = Pb(-L / 2 + dr + 0.05, -W / 2 - o), Pb(-L / 2 + dl + 0.05, W / 2 + o)
        ze = zw + eave - o * k + lo
        z0, z1 = zw + eave + k * (dr + 0.05) + lo, zw + eave + k * (dl + 0.05) + lo
        mb.quad((e0[0], e0[1], ze), (b0[0], b0[1], z0), (b1[0], b1[1], z1), (e1[0], e1[1], ze), roof)
        mb.quad((e1[0], e1[1], ze - lo), (b1[0], b1[1], z1 - lo), (b0[0], b0[1], z0 - lo), (e0[0], e0[1], ze - lo), 'wood_dark')
        for pa, za, pb_, zb_ in ((e0, ze, e1, ze), (e1, ze, b1, z1), (b1, z1, b0, z0), (b0, z0, e0, ze)):
            mb.quad((pa[0], pa[1], za - lo), (pb_[0], pb_[1], zb_ - lo), (pb_[0], pb_[1], zb_), (pa[0], pa[1], za), 'wood_dark')
        if sp.get('gutter', True):
            Y.box(mb, Y.Face(e1, e0, zw), 0.0, W + 2 * o, eave - o * k - 0.12, eave - o * k, 0.0, 0.1, 'metal_dark', skip=())
        return
    for i in (0, 1, 2):                                       # the sides (gables) and the back
        G = Y.Face(q[i], q[i + 1], zw)
        Y.rect(mb, G, 0.0, G.L, foot, eave, wall)
        if i != 1:
            mb.face([G.P(0, eave), G.P(G.L, eave), G.P(G.L / 2, eave + rise)], wall)
    # the roof: two slopes from the ridge along the front, the eaves standing out
    e0, e1 = Pb(-L / 2 - o, -W / 2 - o), Pb(-L / 2 - o, W / 2 + o)             # (the front's eave)
    b0, b1 = Pb(L / 2 + o, -W / 2 - o), Pb(L / 2 + o, W / 2 + o)
    r0, r1 = Pb(0.0, -W / 2 - o), Pb(0.0, W / 2 + o)
    ze, zr = zw + eave - o * rise / (L / 2), zw + eave + rise
    mb.quad((e0[0], e0[1], ze), (r0[0], r0[1], zr), (r1[0], r1[1], zr), (e1[0], e1[1], ze), roof)
    mb.quad((r0[0], r0[1], zr), (b0[0], b0[1], ze), (b1[0], b1[1], ze), (r1[0], r1[1], zr), roof)
    mb.quad((e1[0], e1[1], ze - lo), (r1[0], r1[1], zr - lo), (r0[0], r0[1], zr - lo), (e0[0], e0[1], ze - lo), 'wood_dark')
    mb.quad((r1[0], r1[1], zr - lo), (b1[0], b1[1], ze - lo), (b0[0], b0[1], ze - lo), (r0[0], r0[1], zr - lo), 'wood_dark')
    for p0, p1 in ((e0, e1), (b1, b0)):                       # (the eaves' edges, the gables' verges)
        mb.quad((p0[0], p0[1], ze - lo), (p1[0], p1[1], ze - lo), (p1[0], p1[1], ze), (p0[0], p0[1], ze), 'wood_dark')
    for pe, pr in ((e1, r1), (r1, b1), (b0, r0), (r0, e0)):
        za, zb_ = (ze, zr) if pe in (e1, b0) else (zr, ze)
        mb.quad((pe[0], pe[1], za - lo), (pr[0], pr[1], zb_ - lo), (pr[0], pr[1], zb_), (pe[0], pe[1], za), 'wood_dark')
    # the gutter along the front's eave
    if sp.get('gutter', True):
        Y.box(mb, Y.Face(e1, e0, zw), 0.0, W + 2 * o, eave - o * rise / (L / 2) - 0.12, eave - o * rise / (L / 2), 0.0, 0.1, 'metal_dark', skip=())


def canopy(mb, b, cp):
    """a low canopy over part of the front (s0, s1 along it from its left end as seen from outside, how far out, its
    outer edge and its foot on the wall over the alley's floor before it, material): a sloping sheet on two thin
    rails, a white strip along its edge (the scans' bright band)"""
    s0, s1, out, h_out, h_wall, mat = cp
    cx, cy, L, W, ang, base, lv = b[:7]
    c, s = math.cos(ang), math.sin(ang)
    Pb = lambda u, v: (cx + u * c - v * s, cy + u * s + v * c)
    q = [Pb(-L / 2, -W / 2), Pb(L / 2, -W / 2), Pb(L / 2, W / 2), Pb(-L / 2, W / 2)]
    zw = base + 0.3
    F = Y.Face(q[3], q[0], zw)
    gx, gy = F.xy((s0 + s1) / 2, out)
    zf = land(gx, gy) - zw                                    # (the alley's floor before it, over the block's foot)
    a, e = zf + h_wall, zf + h_out
    mb.quad(F.P(s0, e, out), F.P(s1, e, out), F.P(s1, a, 0.02), F.P(s0, a, 0.02), mat)
    mb.quad(F.P(s0, a - 0.04, 0.02), F.P(s1, a - 0.04, 0.02), F.P(s1, e - 0.04, out), F.P(s0, e - 0.04, out), mat)
    Y.box(mb, F, s0, s1, e - 0.18, e, out - 0.05, out + 0.03, 'paint_white', skip=())
    for ss in (s0 + 0.05, s1 - 0.08):                         # (its two side rails back to the wall)
        mb.face([F.P(ss, a, 0.02), F.P(ss, e, out), F.P(ss, e - 0.12, out)], 'metal_dark')


def build(mb, T, aircon=None):
    """draws LANE13's houses into mb (blender/yrofront.py's baked mesh): returns {block index: its spec}"""
    mine = {}
    want = {(round(h['box'][0], 2), round(h['box'][1], 2)): h for h in yro97.lane13_houses()}
    for i, b in enumerate(T['blocks']):
        h = want.get((b[0], b[1]))
        if h is None or b[6] <= 0 or len(b) < 16:
            continue
        sp = dict(h['spec'])
        if sp.get('kind') == 'cottage':
            cottage(mb, b, sp)
        else:
            sp.setdefault('glass', 'glass')
            sp.setdefault('frame', 'frame_silver')
            if sp.get('segs'):
                sp['ground'] = ground
            Y.house(mb, b, sp, aircon)
            if sp.get('canopy'):
                canopy(mb, b, sp['canopy'])
        mine[i] = sp
    print('연세로13길: %d house(s)' % len(mine))
    return mine
