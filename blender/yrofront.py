"""연세로's shop rows, each house with its own front (tools/yro97.py FRONTS; reference/고증/4.10.8 「앞면」).

Until 2026-12-02 every house of the rows was a box of blender/town.py house(): the same band of windows storey over
storey, whatever the house.  Here each is built from what its front shows in the Kakao roadview of 2008-08 · 2009-03
where the house of 1997 still stood (its roof in the July 1997 scans the same) and in the 서울연구원 photos of 1996:
separate windows or bands of them, glass between granite, arched heads, a glazed stair drum, a stair tower with a slit
of glass, tiled eaves, a top floor set back or left an open frame, the parapet, the stair head and the tank on the
roof.  A house whose front was redone or rebuilt since has one of the kinds the others show (tools/yro97.py front()).

The box (campus.json town.blocks: place, depth, storeys) stays tools/sinchon_rotary.py's; the height is the roof's over
the walk in the scans (FRONTS `top`), a storey whatever that leaves.  Walls in the library's materials (yro_*: the
seven walls of tools/yro97.py WALLS97 in the colours of town_yro.jpg, which the 1996 photos gave), windows as the halls'
(blender/windows.py: a room behind each, a sash slid open now and then).  Nothing draws from blender/town.py houses()'
stream: each house its own random.Random.
"""
import math
import os
import random
import sys

from mathutils import Vector

from common import MeshBuilder, ROOT, ground as land
import windows

sys.path.insert(0, os.path.join(ROOT, 'tools'))
import yro97  # noqa: E402

WALLS = ['yro_brick_red', 'yro_brick_brown', 'yro_cream', 'yro_grey', 'yro_tile', 'yro_pink', 'yro_violet']
SHOP_H = 2.6                 # (lane97.png's bays: 3 m wide, this high; blender/town.py LANE_SHOP_H)
TRIM = 'concrete'


class Face:
    """one wall of a house: s along it from the left as seen from outside, z over the walk, d outwards"""

    def __init__(self, a, b, zw):
        self.a = Vector((a[0], a[1], 0.0))
        t = Vector((b[0] - a[0], b[1] - a[1], 0.0))
        self.L = t.length
        self.t = t / self.L
        self.n = Vector((self.t.y, -self.t.x, 0.0))
        self.zw = zw

    def P(self, s, z, d=0.0):
        p = self.a + self.t * s + self.n * d
        return (p.x, p.y, self.zw + z)

    def xy(self, s, d=0.0):
        p = self.a + self.t * s + self.n * d
        return (p.x, p.y)

    def moved(self, d):
        """the same face d outwards (inwards if negative)"""
        f = Face.__new__(Face)
        f.a, f.t, f.n, f.L, f.zw = self.a + self.n * d, self.t, self.n, self.L, self.zw
        return f

    def part(self, s0, s1):
        f = Face.__new__(Face)
        f.a, f.t, f.n, f.L, f.zw = self.a + self.t * s0, self.t, self.n, s1 - s0, self.zw
        return f


def rect(mb, F, s0, s1, z0, z1, mat, d=0.0, **kw):
    if s1 - s0 < 0.01 or z1 - z0 < 0.01:
        return
    mb.quad(F.P(s0, z0, d), F.P(s1, z0, d), F.P(s1, z1, d), F.P(s0, z1, d), mat, **kw)


def box(mb, F, s0, s1, z0, z1, d0, d1, mat, skip=('back',)):
    windows.box(mb, F.P, s0, s1, z0, z1, d0, d1, mat, skip=skip)


def _st(sp):
    return dict(wall=sp['wall'], glass=sp['glass'], frame=sp['frame'], mull=1, trim=sp.get('reveal', sp['wall']), name='yro')


def window(mb, F, w0, w1, zs, zh, sp, lights=2, sash=True, sill=True, d=0.14, glass=None, dark=False):
    """a window in the wall F over [w0, w1] x [zs, zh]: the reveals, the glass (a sash window: blender/windows.py, or a
    fixed light of several panes), its frame and mullions, the sill standing out under it"""
    wall, frame = sp.get('reveal', sp['wall']), sp['frame']
    g = glass or sp['glass']
    mb.quad(F.P(w0, zs, 0), F.P(w0, zs, -d), F.P(w1, zs, -d), F.P(w1, zs, 0), wall)
    mb.quad(F.P(w1, zh, 0), F.P(w1, zh, -d), F.P(w0, zh, -d), F.P(w0, zh, 0), wall)
    mb.quad(F.P(w0, zh, 0), F.P(w0, zh, -d), F.P(w0, zs, -d), F.P(w0, zs, 0), wall)
    mb.quad(F.P(w1, zs, 0), F.P(w1, zs, -d), F.P(w1, zh, -d), F.P(w1, zh, 0), wall)
    ww = w1 - w0
    fw, dd = 0.045, -d + 0.04
    if sash and lights <= 3:
        st = _st(sp)
        st['glass'] = g
        st['mull'] = max(1, lights - 1)
        windows.glass(mb, F.P, w0, w1, zs, zh, d, st, False)
        zt = zs + (zh - zs) * windows.TRANSOM_AT
        rect(mb, F, w0, w1, zt - fw, zt + fw, frame, dd)
    elif dark:                                                # (no room behind the glass: blacked out, or too dark to see into)
        mb.quad(F.P(w0, zs, -d), F.P(w1, zs, -d), F.P(w1, zh, -d), F.P(w0, zh, -d), g, uvs=[windows.DARK] * 4)
    else:
        mb.quad(F.P(w0, zs, -d), F.P(w1, zs, -d), F.P(w1, zh, -d), F.P(w0, zh, -d), g, panes=(max(1, lights), 1))
    for m in range(1, lights):
        sm = w0 + ww * m / lights
        rect(mb, F, sm - fw, sm + fw, zs, zh, frame, dd)
    rect(mb, F, w0, w0 + fw * 1.4, zs, zh, frame, dd)                 # (the frame round it)
    rect(mb, F, w1 - fw * 1.4, w1, zs, zh, frame, dd)
    rect(mb, F, w0, w1, zh - fw * 1.4, zh, frame, dd)
    rect(mb, F, w0, w1, zs, zs + fw * 1.4, frame, dd)
    if sill:
        box(mb, F, w0 - 0.08, w1 + 0.08, zs - 0.09, zs, 0.0, 0.09, sp.get('trim', TRIM))


def arch_window(mb, F, w0, w1, zs, zh, sp, d=0.12, hood=None):
    """a window with a round head: the glass an n-gon set back, the wall round the head filled in by the caller's
    row() (it leaves [w0, w1] x [zs, zh] open: here the two corners over the springing too)"""
    r = (w1 - w0) / 2
    zc = zh - r
    sc = (w0 + w1) / 2
    n = 8
    arc = [(sc - r * math.cos(math.pi * k / n), zc + r * math.sin(math.pi * k / n)) for k in range(n + 1)]   # left to right
    g, wall, frame = sp['glass'], sp.get('reveal', sp['wall']), sp['frame']
    mb.face([F.P(w0, zs, -d), F.P(w1, zs, -d)] + [F.P(s, z, -d) for s, z in arc[::-1]], g, panes=(1, 1))
    # the wall's two corners over the springing
    mb.face([F.P(w0, zh, 0)] + [F.P(s, z, 0) for s, z in arc[:n // 2 + 1]], sp['wall'])
    mb.face([F.P(s, z, 0) for s, z in arc[n // 2:]] + [F.P(w1, zh, 0)], sp['wall'])
    # reveals: the jambs, the sill, round the head
    mb.quad(F.P(w0, zs, 0), F.P(w0, zs, -d), F.P(w1, zs, -d), F.P(w1, zs, 0), wall)
    mb.quad(F.P(w0, zc, 0), F.P(w0, zc, -d), F.P(w0, zs, -d), F.P(w0, zs, 0), wall)
    mb.quad(F.P(w1, zs, 0), F.P(w1, zs, -d), F.P(w1, zc, -d), F.P(w1, zc, 0), wall)
    for k in range(n):
        (s0, z0), (s1, z1) = arc[k], arc[k + 1]
        mb.quad(F.P(s1, z1, 0), F.P(s1, z1, -d), F.P(s0, z0, -d), F.P(s0, z0, 0), wall)
    fw, dd = 0.05, -d + 0.04
    rect(mb, F, sc - fw, sc + fw, zs, zh - 0.02, frame, dd)
    rect(mb, F, w0, w1, zc - fw, zc + fw, frame, dd)
    box(mb, F, w0 - 0.08, w1 + 0.08, zs - 0.09, zs, 0.0, 0.09, sp.get('trim', TRIM))
    if hood:                                                # (a moulding round the head, standing out)
        for k in range(n):
            (s0, z0), (s1, z1) = arc[k], arc[k + 1]
            e = 1 + 0.16 / r
            o0, o1 = (sc + (s0 - sc) * e, zc + (z0 - zc) * e), (sc + (s1 - sc) * e, zc + (z1 - zc) * e)
            mb.quad(F.P(s0, z0, 0.05), F.P(s1, z1, 0.05), F.P(o1[0], o1[1], 0.05), F.P(o0[0], o0[1], 0.05), hood)


def row(mb, F, sa, sb, z0, z1, wins, zs, zh, sp, **kw):
    """one storey of the wall F from sa to sb between z0 and z1 with the windows wins [(w0, w1, kind, lights)] between
    zs and zh: the wall under, over and between them, then each window"""
    wins = sorted(wins)
    wall = sp['wall']
    if not wins:
        rect(mb, F, sa, sb, z0, z1, wall)
        return
    rect(mb, F, sa, sb, z0, zs, wall)
    rect(mb, F, sa, sb, zh, z1, wall)
    s = sa
    for w0, w1, kind, lights in wins:
        rect(mb, F, s, w0, zs, zh, wall)
        s = w1
        if kind == 'arch':
            arch_window(mb, F, w0, w1, zs, zh, sp, hood=sp.get('hood'))
        elif kind == 'disc':                                 # (a window behind a black frame, a red or a blue disc in it)
            window(mb, F, w0, w1, zs, zh, sp, lights=1, sash=False, sill=False, d=0.1, glass='paint_black')
            k = int(round((w0 + w1) * 2 + zs * 3))
            disc(mb, F, (w0 + w1) / 2, (zs + zh) / 2, min(w1 - w0, zh - zs) * 0.36, ('paint_red', 'paint_blue')[k % 2], -0.06, n=16)
        elif kind == 'fixed':
            window(mb, F, w0, w1, zs, zh, sp, lights=lights, sash=False, **kw)
        else:
            window(mb, F, w0, w1, zs, zh, sp, lights=lights, **kw)
        if kind == 'ped':                                    # (a small gabled head over the window)
            mid, hw = (w0 + w1) / 2, (w1 - w0) / 2 + 0.12
            m_ = sp.get('trim', TRIM)
            mb.face([F.P(mid - hw, zh + 0.06, 0.07), F.P(mid + hw, zh + 0.06, 0.07), F.P(mid, zh + 0.06 + hw * 0.5, 0.07)], m_)
            mb.quad(F.P(mid - hw, zh + 0.06, 0), F.P(mid - hw, zh + 0.06, 0.07), F.P(mid, zh + 0.06 + hw * 0.5, 0.07), F.P(mid, zh + 0.06 + hw * 0.5, 0), m_)
            mb.quad(F.P(mid, zh + 0.06 + hw * 0.5, 0), F.P(mid, zh + 0.06 + hw * 0.5, 0.07), F.P(mid + hw, zh + 0.06, 0.07), F.P(mid + hw, zh + 0.06, 0), m_)
    rect(mb, F, s, sb, zs, zh, wall)


def storey(mb, F, sa, sb, z0, z1, pat, sp, aircon=None, rnd=None):
    """a storey drawn by its pattern (tools/yro97.py FRONTS `win`):
    ('punch', n, width, height[, sill, lights])    n separate windows
    ('band', height[, sill, piers, margin])        a band of windows across, in piers + 1 groups between wall piers
    ('arch', n, width, height[, sill])             round-headed windows
    ('ped', n, width, height[, sill])              small windows under gabled heads
    ('curtain',)                                   glass from slab to slab, a spandrel panel at its foot
    ('blank',)"""
    kind = pat[0]
    h = z1 - z0
    span = sb - sa
    if kind == 'blank' or span < 1.2:
        rect(mb, F, sa, sb, z0, z1, sp['wall'])
        return
    if kind == 'curtain':
        m = pat[1] if len(pat) > 1 else 0.25
        sp_h = 0.75
        rect(mb, F, sa, sa + m, z0, z1, sp['wall'])
        rect(mb, F, sb - m, sb, z0, z1, sp['wall'])
        rect(mb, F, sa + m, sb - m, z0, z0 + sp_h, sp.get('spandrel', 'frame_dark'), 0.0)
        n = max(1, round((span - 2 * m) / 1.3))
        mb.quad(F.P(sa + m, z0 + sp_h, -0.03), F.P(sb - m, z0 + sp_h, -0.03), F.P(sb - m, z1, -0.03), F.P(sa + m, z1, -0.03),
                sp['glass'], panes=(n, 1))
        for k in range(n + 1):
            sm = sa + m + (span - 2 * m) * k / n
            box(mb, F, sm - 0.035, sm + 0.035, z0, z1, -0.03, 0.03, sp['frame'])
        box(mb, F, sa + m, sb - m, z0 + sp_h - 0.035, z0 + sp_h + 0.035, -0.03, 0.03, sp['frame'])
        return
    if kind == 'band':
        wh = min(pat[1], h - 0.75)
        sill = pat[2] if len(pat) > 2 else 0.9
        piers = pat[3] if len(pat) > 3 else 0
        m = pat[4] if len(pat) > 4 else 0.35
        pw = 0.45
        gw = (span - 2 * m - piers * pw) / (piers + 1)
        wins = []
        for k in range(piers + 1):
            w0 = sa + m + k * (gw + pw)
            wins.append((w0, w0 + gw, 'fixed', max(2, round(gw / 1.15))))
        zs = z0 + min(sill, h - wh - 0.3)
        row(mb, F, sa, sb, z0, z1, wins, zs, zs + wh, sp)
        return
    n, ww, wh = pat[1], pat[2], min(pat[3], h - 0.7)
    sill = pat[4] if len(pat) > 4 else 0.9
    lights = pat[5] if len(pat) > 5 else (2 if ww < 2.4 else (3 if ww < 3.6 else 4))
    ww = min(ww, span / n - 0.35)
    zs = z0 + min(sill, h - wh - 0.3)
    wins = []
    for k in range(n):
        c = sa + span * (k + 0.5) / n
        wins.append((c - ww / 2, c + ww / 2, kind if kind in ('arch', 'ped', 'disc') else 'sash', lights))
    row(mb, F, sa, sb, z0, z1, wins, zs, zs + wh, sp)
    if aircon and rnd and kind == 'punch':                   # (an outdoor unit hung under a sill now and then)
        for w0, w1, _, _ in wins:
            if rnd.random() < 0.16 and zs - z0 > 0.75:
                aircon(mb, F.xy(w1 - 0.55), (F.n.x, F.n.y), F.zw + zs - 0.78, rnd)


# The seven scenes in tools/shop_displays.py. The board's cell identifies the trade.
CAFE, FOOD, ARCADE, MUSIC, STOCK, OFFICE, OPTIC = range(7)
DISPLAYS = {yro97.CELL[name]: scene for scene, names in (
    (CAFE, ['쟈뎅', '레벤호프', '베를린호프', '쌍쌍호프', '아마데우스', '오비넬라']),
    (FOOD, ['시골분식', '초원분식', '이태리분식', '상아탑분식', '뚱보분식', '요시노야', '신촌반점', '초원각', '진미락', '웬디스버거']),
    (ARCADE, ['청소년 오락실', 'Y오락실', '신촌 오락실', '오락실']),
    (MUSIC, ['향음악사', '태림레코드']),
    (STOCK, ['연세식품', '식품점', '아트박스', '독수리문구', '약국', '독수리약국']),
    (OPTIC, ['안경 · 콘택트']),
) for name in names}


def display_uv(cell, label=None):
    x, y = cell % 4 * 256, cell // 4 * 256
    h = 256
    if label is not None:
        y += label * 64
        h = 64
    a, b = (x + 2) / 1024, (x + 254) / 1024
    u, v = 1 - (y + h - 2) / 512, 1 - (y + 2) / 512
    return [(a, u), (b, u), (b, v), (a, v)]


def recess(mb, F, a, b, floor, head, depth, wall):
    """Inside faces of an opening, up to the street wall. No geometry on the pavement."""
    P = F.P
    mb.quad(P(a, floor), P(b, floor), P(b, floor, -depth), P(a, floor, -depth), 'concrete')
    mb.quad(P(a, head, -depth), P(b, head, -depth), P(b, head), P(a, head), wall)
    mb.quad(P(a, floor), P(a, floor, -depth), P(a, head, -depth), P(a, head), wall)
    mb.quad(P(b, floor, -depth), P(b, floor), P(b, head), P(b, head, -depth), wall)


def stair_bay(mb, F, sa, sb, wall, pool=False):
    # The first landing and six treads visible from outside. Match doors.js poolhallDoor and poolhall.js.
    c = 0.8 if pool else (sa + sb) / 2
    a, b = c - 0.6, c + 0.6
    start, rise = (1.35, 3.15 / 19) if pool else (0.48, 0.17)
    depth = start + 6 * 0.27
    rect(mb, F, sa, a, 0, SHOP_H, wall)
    rect(mb, F, b, sb, 0, SHOP_H, wall)
    rect(mb, F, a, b, 2.24, SHOP_H, wall)
    recess(mb, F, a, b, 0, 2.24, depth, 'concrete')
    rect(mb, F, a, b, 6 * rise, 2.24, 'trim_black', -depth)
    for k in range(6):
        z, d = (k + 1) * rise, -start - k * 0.27
        rect(mb, F, a, b, z - rise, z, 'concrete', d)
        mb.quad(F.P(a, z, d), F.P(b, z, d), F.P(b, z, d - 0.27), F.P(a, z, d - 0.27), 'stone_trim')
        rect(mb, F, a, b, z - 0.018, z, 'stone_trim', d + 0.012)
    if pool:
        for x, y in ((a + 0.012, 0), (b - 0.012, -depth)):
            # Green dado on either wall of the landing, as inside the hall.
            mb.quad(F.P(x, 0, y), F.P(x, 0, -depth - y), F.P(x, 1.2, -depth - y), F.P(x, 1.2, y), 'metal_green')
        rect(mb, F, a, b, 2.26, 2.56, 'shop_display', 0.025, uvs=display_uv(7, 2))


def shop(mb, F, sa, sb, wall, scene, rng, door=None, corner=False):
    """One sign's share of the frontage. A shallow display behind the glazing, one door per business."""
    width = sb - sa
    # The side case starts behind the front case at the corner of 태림레코드.
    a, b = sa + (1.0 if corner else 0.15), sb - 0.15
    floor, head = 0.10, 2.52
    frame = ('wood_dark' if scene == CAFE else 'frame_dark' if scene == ARCADE else
             rng.choice(['frame_silver', 'frame_white', 'frame_dark']))
    dt = 0.08 if scene == MUSIC else rng.choice([0.14, 0.19, 0.26])
    depth = 0.93 if not corner else 0.55
    rect(mb, F, sa, a, 0, head, wall)
    rect(mb, F, b, sb, 0, head, wall)
    rect(mb, F, sa, sb, head, SHOP_H, wall)
    rect(mb, F, a, b, 0, floor, 'concrete')
    recess(mb, F, a, b, floor, head, depth, wall)
    rect(mb, F, a, b, floor, head, 'glass_door', -dt)
    # The transom and the two perimeter rails
    for z in (floor, 2.12, head - 0.06):
        box(mb, F, a, b, z, z + 0.06, -dt, -dt + 0.05, frame, skip=('left', 'right'))

    def post(s, h):
        box(mb, F, s - 0.032, s + 0.032, floor + 0.06, h, -dt, -dt + 0.045, frame, skip=('top', 'bottom'))

    post(a + 0.032, head - 0.06)
    post(b - 0.032, head - 0.06)
    if corner:
        windows_ = [(a, b)]
    else:
        c = door if door is not None else (sa + sb) / 2 + rng.choice([-1, 0, 1]) * max(0, width / 2 - 1.8)
        l, r = c - 0.7, c + 0.7
        windows_ = [(a, l), (r, b)]
        # Leave an aisle behind the door. The back wall is further in than the displays.
        aisle = F.moved(-depth)
        recess(mb, aisle, l, r, floor, head, 1.6, 'concrete')
        rect(mb, aisle, l, r, floor, head, 'shop_display', -1.6, uvs=display_uv(scene))
        for s in (l, c, r):
            post(s, 2.12 if s == c else head - 0.06)
        rect(mb, F, l, r, floor + 0.06, 0.32, frame, -dt + 0.016)
        for s in (c - 0.105, c + 0.105):
            box(mb, F, s - 0.018, s + 0.018, 0.86, 1.24, -dt, -dt + 0.075, 'frame_silver')
        rect(mb, F, c + 0.19, c + 0.48, 1.27, 1.36, 'shop_display', -dt + 0.02, uvs=display_uv(7, 1))
        if rng.random() < 0.55:
            rect(mb, F, c - 0.55, c - 0.15, 1.53, 1.66, 'shop_display', -dt + 0.02, uvs=display_uv(7, 0))

    for l, r in windows_:
        span = r - l
        count = max(1, round(span / 3.4))
        for i in range(count):
            # Narrow sidelights show only a slice of a case.
            uvs = display_uv(scene)
            if span < 2.5:
                u0 = uvs[0][0]
                uvs = [(u0 + (u - u0) * span / 2.5, v) for u, v in uvs]
            rect(mb, F, l + span * i / count, l + span * (i + 1) / count, floor, head,
                 'shop_display', -depth, uvs=uvs)
        n = max(1, round(span / 1.5))
        for j in range(1, n):
            post(l + span * j / n, head - 0.06)
        sill = 0.38 if scene in (MUSIC, STOCK, OPTIC) else 0.5
        box(mb, F, l + 0.032, r - 0.032, floor, sill, -dt, -0.02, wall, skip=('bottom', 'back'))
        # A counter or table stands between the glass and the back wall. Keep the doorway clear.
        if span > 1.1 and scene not in (ARCADE, STOCK):
            z = 0.79 if scene in (FOOD, CAFE) else 0.91
            box(mb, F, l + 0.12, r - 0.12, z - 0.09, z, -depth, -dt - 0.12, 'wood_dark')
            for s in (l + 0.22, r - 0.22):
                rect(mb, F, s - 0.04, s + 0.04, floor, z - 0.09, 'frame_dark', -dt - 0.19)
            if scene == MUSIC:
                rect(mb, F, l + 0.25, l + 0.67, z, z + 0.14, 'shop_display', -dt - 0.14, uvs=display_uv(7, 3))


def storefront(mb, F, wall, seed, foot, floors, boards, stair_end):
    # sinchon_rotary.yro_rows gives ground-floor boards an eighth field (full width).
    # Project onto the front itself: left to right is southwards on just one side of the street.
    cells = []
    for x, y, _, _, _, _, cell, *full in boards:
        v = Vector((x, y, 0)) - F.a
        s = v.dot(F.t)
        if full and 0 < s < F.L and abs(v.dot(F.n) - 0.14) < 0.02:
            cells.append((s, cell))
    cells.sort()
    rect(mb, F, 0, F.L, foot, 0, 'concrete')
    rng = random.Random(seed)
    pool = any(cell == yro97.CELL['청소년 오락실'] for _, cell in cells)
    if pool:
        left = True
    elif stair_end:
        left = (stair_end == 'N') == (F.t.y < 0)
    else:
        left = rng.choice([True, False])
    units = max(1, len(cells))
    for k in range(units):
        a, b = F.L * k / units, F.L * (k + 1) / units
        if floors > 1 and b - a >= 5.4 and k == (0 if left else units - 1):
            lo, hi = (a, a + 1.6) if left else (b - 1.6, b)
            stair_bay(mb, F, lo, hi, wall, pool)
            a, b = (hi, b) if left else (a, lo)
        if not cells and b - a >= 6 and rng.random() < 0.5:
            # Keep some shuttered bays on unrecorded shops.
            w = min(3, (b - a) / 3)
            recess(mb, F, a, a + w, 0, SHOP_H, 0.12, wall)
            rect(mb, F, a, a + w, 0, SHOP_H, 'lane97', -0.12,
                 uvs=[(0.502, 0.391), (0.748, 0.391), (0.748, 0.499), (0.502, 0.499)])
            a += w
        scene = DISPLAYS.get(cells[k][1], OFFICE) if cells else OFFICE
        shop(mb, F, a, b, wall, scene, rng)


def bays(mb, F, sa, sb, wall, role, seed, foot=-0.9):
    """the ground floor's shop bays over [sa, sb] (lane97.png's, as blender/town.py _lane_front lays them: the same
    bays for the same seed), the plinth under them down to the house's foot (foot: z under the walk)"""
    span = sb - sa
    if span < 0.3:
        return
    rr = random.Random(seed)
    make = rr.randrange(4)
    n = max(1, round(span / 3.0))
    if role == 'front':
        bs = [(make, 2 if rr.random() < 0.22 else 1) for _ in range(n)]
        bs[rr.randrange(n)] = (make, 0)
        if n >= 3 and rr.random() < 0.8:
            bs[rr.choice([0, n - 1])] = (rr.choice([0, 2]), 3)
    elif role == 'side':
        bs = [(1, 3) if rr.random() < 0.45 else (3, 3) for _ in range(n)]
    else:
        bs = [(3, 3)] * n
    rect(mb, F, sa, sb, foot, 0.0, 'concrete')
    for k, (mk, kind) in enumerate(bs):
        u0, u1 = kind / 4 + 0.002, (kind + 1) / 4 - 0.002
        v1 = 1 - (1024 + mk * 224 + 1) / 2048
        v0 = 1 - (1024 + (mk + 1) * 224 - 1) / 2048
        s0, s1 = sa + span * k / n, sa + span * (k + 1) / n
        mb.quad(F.P(s0, 0), F.P(s1, 0), F.P(s1, SHOP_H), F.P(s0, SHOP_H), 'lane97', uvs=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def drum(mb, F, sc, r, z0, z1, sp, sink=0.4, n=8):
    """a glazed stair drum bulging out of the front about s = sc: glass between metal bands at each floor"""
    th0 = math.asin(sink)
    arc = [(sc - r * math.cos(th0 + (math.pi - 2 * th0) * k / n), -sink * r + r * math.sin(th0 + (math.pi - 2 * th0) * k / n))
           for k in range(n + 1)]
    g, band = sp.get('drum_glass', sp['glass']), sp.get('drum_band', 'frame_silver')
    lev = sp['_lev']
    cuts = sorted({z0, z1} | {z for z in lev if z0 < z < z1})
    for za, zb in zip(cuts, cuts[1:]):
        for k in range(n):
            (s0, d0), (s1, d1) = arc[k], arc[k + 1]
            mb.quad(F.P(s0, za, d0), F.P(s1, za, d1), F.P(s1, za + 0.28, d1), F.P(s0, za + 0.28, d0), band, smooth=True)
            mb.quad(F.P(s0, za + 0.28, d0), F.P(s1, za + 0.28, d1), F.P(s1, zb, d1), F.P(s0, zb, d0), g, panes=(1, 1))
    mb.face([F.P(s, z1, d) for s, d in arc], band)
    mb.face([F.P(s, z0, d) for s, d in arc[::-1]], band)
    return arc[0][0], arc[-1][0]


def disc(mb, F, sc, zc, r, mat, d, n=14, ring=None):
    pts = [(sc + r * math.cos(2 * math.pi * k / n), zc + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    if mat.startswith('glass'):
        mb.face([F.P(s, z, d) for s, z in pts], mat, panes=(1, 1))
    else:
        mb.face([F.P(s, z, d) for s, z in pts], mat)
    if ring:
        e = 1 + 0.12 / r
        for k in range(n):
            (s0, z0), (s1, z1) = pts[k], pts[(k + 1) % n]
            mb.quad(F.P(s0, z0, d + 0.02), F.P(s1, z1, d + 0.02), F.P(sc + (s1 - sc) * e, zc + (z1 - zc) * e, d + 0.02),
                    F.P(sc + (s0 - sc) * e, zc + (z0 - zc) * e, d + 0.02), ring)


def eave(mb, F, sa, sb, z, out=0.75, drop=0.32, mat='roof_giwa'):
    """a tiled eave along the front at z: a sloping strip of tiles, its soffit, the ends closed"""
    a0, a1 = F.P(sa, z + 0.28, 0), F.P(sb, z + 0.28, 0)
    b0, b1 = F.P(sa - 0.1, z + 0.28 - drop, out), F.P(sb + 0.1, z + 0.28 - drop, out)
    mb.quad(b0, b1, a1, a0, mat)
    c0, c1 = F.P(sa, z - 0.12, 0), F.P(sb, z - 0.12, 0)
    mb.quad(c0, c1, b1, b0, 'wood_dark')
    mb.face([a0, c0, b0], 'wood_dark')
    mb.face([a1, b1, c1], 'wood_dark')


def levels(sp, lv, top):
    """the floors' levels over the walk: [0, the first floor's slab, ..., the roof's slab] (lv + 1 of them)"""
    par = sp.get('par', 0.8)
    if sp.get('lev'):                                         # (the floors as read off a photo: tools/yro97.py FRONTS)
        return list(sp['lev'])
    if lv <= 1:
        return [0.0, top - par]
    g = sp.get('g', 3.7)
    h = (top - par - g) / (lv - 1)
    if h < 2.75:
        g = max(3.0, top - par - 2.75 * (lv - 1))
        h = (top - par - g) / (lv - 1)
    return [0.0] + [g + h * k for k in range(lv)]


def house(mb, b, sp, aircon=None):
    cx, cy, L, W, ang, base, lv = b[:7]
    c, s = math.cos(ang), math.sin(ang)
    Pb = lambda u, v: (cx + u * c - v * s, cy + u * s + v * c)
    q = [Pb(-L / 2, -W / 2), Pb(L / 2, -W / 2), Pb(L / 2, W / 2), Pb(-L / 2, W / 2)]        # counter-clockwise
    zw = base + 0.3                                           # (the walk before the front: tools/sinchon_rotary.py _front_base)
    # (the walls' foot under it: 0.6 m under the lowest corner's ground, where a house deeper than its street's ground
    # is high falls away behind it)
    foot = min(-0.9, min(land(*p) for p in q) - 0.6 - zw)
    top = sp['top']
    lev = levels(sp, lv, top)
    sp = dict(sp, _lev=lev, _foot=foot)
    zr = lev[-1]                                              # (the roof's slab)
    wall = sp['wall']
    rnd = random.Random(int(round(cx * 100)) * 100003 + int(round(cy * 100)) * 7)
    seed = lambda i: int(round(cx * 100)) * 100003 + int(round(cy * 100)) * 7 + i     # (blender/town.py house()'s bays)
    F = Face(q[3], q[0], zw)                                  # the front
    north_left = q[3][1] > q[0][1]
    end_s = lambda e, w: ((0.0, w) if (e == 'N') == north_left else (F.L - w, F.L))
    sa, sb = 0.0, F.L                                         # (the front's part the storeys' patterns fill)
    g = lev[1] if lv > 1 else zr
    # ---- the ends: a glazed drum, a stair tower with a slit of glass
    rise = 0.0
    if sp.get('drum'):
        e, r = sp['drum'][:2]
        s0, s1 = end_s(e, 2 * r * 0.92 + 0.3)
        sc = (s0 + s1) / 2
        up = sp['drum'][2] if len(sp['drum']) > 2 else 1.0
        d0, d1 = drum(mb, F, sc, r, g, top + up, sp)
        rect(mb, F, s0, d0, g, top, wall)
        rect(mb, F, d1, s1, g, top, wall)
        # (behind the drum over the parapet: its back, so that it is closed seen from the roof)
        mb.quad(F.P(d1, top, -0.4 * r), F.P(d0, top, -0.4 * r), F.P(d0, top + up, -0.4 * r), F.P(d1, top + up, -0.4 * r), 'frame_silver')
        sa, sb = (s1, sb) if s0 < 0.01 else (sa, s0)
    if sp.get('slot'):
        e, sw = sp['slot'][:2]
        rise = sp['slot'][2] if len(sp['slot']) > 2 else 2.4
        s0, s1 = end_s(e, sw)
        sc = (s0 + s1) / 2
        gw = min(0.9, sw - 0.9)
        z_a, z_b = g + 0.5, top + rise - 0.9
        rect(mb, F, s0, sc - gw / 2, g, top + rise, wall)
        rect(mb, F, sc + gw / 2, s1, g, top + rise, wall)
        rect(mb, F, sc - gw / 2, sc + gw / 2, g, z_a, wall)
        rect(mb, F, sc - gw / 2, sc + gw / 2, z_b + (gw / 2 if sp.get('slot_arch') else 0), top + rise, wall)
        if sp.get('slot_arch'):
            arch_window(mb, F, sc - gw / 2, sc + gw / 2, z_b - 1.2, z_b + gw / 2, sp, d=0.1)
            z_b -= 1.2
        mb.quad(F.P(sc - gw / 2, z_a, -0.1), F.P(sc + gw / 2, z_a, -0.1), F.P(sc + gw / 2, z_b, -0.1), F.P(sc - gw / 2, z_b, -0.1),
                sp['glass'], panes=(1, max(1, round((z_b - z_a) / 1.6))))
        for zz in lev[2:]:
            if z_a < zz < z_b:
                rect(mb, F, sc - gw / 2, sc + gw / 2, zz - 0.1, zz + 0.1, sp['frame'], -0.06)
        s_l, s_r = sc - gw / 2, sc + gw / 2                    # (the slit's two reveals)
        mb.quad(F.P(s_l, z_b, 0), F.P(s_l, z_b, -0.1), F.P(s_l, z_a, -0.1), F.P(s_l, z_a, 0), wall)
        mb.quad(F.P(s_r, z_a, 0), F.P(s_r, z_a, -0.1), F.P(s_r, z_b, -0.1), F.P(s_r, z_b, 0), wall)
        # the tower over the roof: its sides, back and top
        dp = min(3.2, L - 1.0)
        rect(mb, Face(F.xy(s1), F.xy(s1, -dp), zw), 0, dp, top if s1 < F.L - 0.01 else zr, top + rise, wall)
        rect(mb, Face(F.xy(s0, -dp), F.xy(s0), zw), 0, dp, top if s0 > 0.01 else zr, top + rise, wall)
        rect(mb, Face(F.xy(s1, -dp), F.xy(s0, -dp), zw), 0, sw, zr, top + rise, wall)
        mb.quad(F.P(s0, top + rise, 0), F.P(s1, top + rise, 0), F.P(s1, top + rise, -dp), F.P(s0, top + rise, -dp), 'roof_flat')
        sa, sb = (s1, sb) if s0 < 0.01 else (sa, s0)
    # ---- the ground floor: the shop's bays, the wall over them where the name boards hang
    if sp.get('ground'):                                      # (a ground floor of its own: blender/lane13.py)
        sp['ground'](mb, F, g, wall, sp)
    else:
        if 'boards' in sp:
            tower = sp.get('drum') or sp.get('slot')
            storefront(mb, F, wall, seed(3), foot, lv, sp['boards'], tower and tower[0])
        else:
            bays(mb, F, 0.0, F.L, wall, 'front', seed(3), foot)
        rect(mb, F, 0.0, F.L, SHOP_H, g if lv > 1 else top, sp.get('fascia', wall))
        if lv > 1:
            box(mb, F, 0.0, F.L, g - 0.1, g + 0.06, 0.0, 0.07, sp.get('trim', TRIM))
    # ---- the storeys over it
    back_n = sp.get('setback', (0, 0.0))[0]                   # (the top storeys set back)
    back_d = sp.get('setback', (0, 0.0))[1]
    floors = sp.get('floors', {})
    for f in range(2, lv + 1):
        z0, z1 = lev[f - 1], lev[f]
        pat = floors.get(f, sp['win'])
        FF = F
        if back_n and f > lv - back_n:
            FF = F.moved(-back_d)
        storey(mb, FF, sa, sb, z0, z1, pat, sp, aircon, rnd)
        if sp.get('slab') and f > 2:                          # (the slabs' edges standing out between the bands)
            box(mb, FF, sa, sb, z0 - 0.12, z0 + 0.1, 0.0, 0.1, sp.get('trim', TRIM))
    zb = lev[lv - back_n] if back_n else None
    if back_n:                                                # the terrace before the set-back storeys, its low wall
        mb.quad(F.P(0, zb, 0), F.P(F.L, zb, 0), F.P(F.L, zb, -back_d), F.P(0, zb, -back_d), 'roof_flat')
        rail = 0.9
        if sp.get('frame_top'):                               # (the top storey an open frame: posts and a beam)
            nb = max(2, round(F.L / 3.6))
            for k in range(nb + 1):
                sx = 0.2 + (F.L - 0.4) * k / nb
                box(mb, F, sx - 0.17, sx + 0.17, zb, top - 0.4, -0.34, 0.0, wall, skip=())
            box(mb, F, 0, F.L, top - 0.4, top, -0.34, 0.0, wall, skip=())
            for ss in (0.0, F.L - 0.34):                      # (the beams back to the storey's wall)
                box(mb, Face(F.xy(ss + 0.34, -0.34), F.xy(ss + 0.34, -back_d), zw), 0, back_d - 0.34, top - 0.4, top, 0.0, 0.34, wall,
                    skip=('left', 'right', 'back'))
        rect(mb, F, 0, F.L, zb, zb + rail, wall)
        mb.quad(F.P(F.L, zb, -0.2), F.P(0, zb, -0.2), F.P(0, zb + rail, -0.2), F.P(F.L, zb + rail, -0.2), wall)
        mb.quad(F.P(0, zb + rail, 0), F.P(F.L, zb + rail, 0), F.P(F.L, zb + rail, -0.2), F.P(0, zb + rail, -0.2), TRIM)
    # ---- the parapet's face, the cornice, a gable or a round window in it
    Ft = F.moved(-back_d) if back_n else F
    if not sp.get('frame_top'):
        rect(mb, Ft, sa, sb, zr, top, wall)
    cor = sp.get('cornice', 'cap')
    if cor == 'cap':
        box(mb, Ft, 0, F.L, top - 0.12, top + 0.05, 0.0, 0.06, TRIM)
    elif cor == 'slab':                                       # (a slab standing out over the top storey)
        box(mb, Ft, -0.1, F.L + 0.1, top - 0.2, top + 0.05, 0.0, 0.55, TRIM, skip=('back',))
    elif cor == 'ornate':                                     # (a moulded cornice over a frieze with dentils)
        box(mb, Ft, -0.1, F.L + 0.1, top - 0.22, top + 0.06, 0.0, 0.32, 'paint_white')
        box(mb, Ft, 0, F.L, top - 0.34, top - 0.22, 0.0, 0.2, 'paint_white')
        zf = zr - 0.1
        box(mb, Ft, 0, F.L, zf, zf + 0.14, 0.0, 0.08, 'paint_white')
        nd = max(4, round(F.L / 0.55))
        for k in range(nd):
            sx = (k + 0.5) * F.L / nd
            box(mb, Ft, sx - 0.11, sx + 0.11, top - 0.56, top - 0.34, 0.0, 0.14, 'paint_white')
    if sp.get('gable'):                                       # (the parapet rising in a curve at its middle)
        gw, gh = sp['gable']
        sc = F.L / 2
        n = 10
        pts = [(sc - gw / 2 + gw * k / n, top + gh * math.sin(math.pi * k / n) ** 0.8) for k in range(n + 1)]
        mb.face([Ft.P(s_, z_, 0) for s_, z_ in pts], wall)
        mb.face([Ft.P(s_, z_, -0.25) for s_, z_ in pts[::-1]], wall)
        for k in range(n):
            (s0, z0), (s1, z1) = pts[k], pts[k + 1]
            mb.quad(Ft.P(s0, z0, 0), Ft.P(s1, z1, 0), Ft.P(s1, z1, -0.25), Ft.P(s0, z0, -0.25), TRIM)
    if sp.get('plaques'):                                     # (round plaques along the parapet: pale, a red ring)
        n = sp['plaques']
        for k in range(n):
            sx = sa + (sb - sa) * (k + 0.5) / n
            disc(mb, Ft, sx, (zr + top) / 2 - 0.05, 0.36, 'paint_red', 0.03, n=14)
            disc(mb, Ft, sx, (zr + top) / 2 - 0.05, 0.27, 'paint_white', 0.05, n=14)
    if sp.get('band'):                                        # (a painted band along the foot of a storey: (storey, material))
        f, bm = sp['band']
        box(mb, F, 0.0, F.L, lev[f] - 0.15, lev[f] + 0.75, 0.0, 0.06, bm)
    if sp.get('porthole'):                                    # (a round window: (s as a share of the front, z under the top, r))
        ps, pz, pr = sp['porthole']
        disc(mb, Ft, sa + (sb - sa) * ps, top - pz, pr, sp['glass'], 0.03, ring=sp['frame'])
    # ---- pilasters, half columns, tiled eaves
    if sp.get('pil'):
        n, pmat = sp['pil'][0], (sp['pil'][1] if len(sp['pil']) > 1 else wall)
        for k in range(n + 1):
            sx = sa + 0.24 + (sb - sa - 0.48) * k / n
            box(mb, F, sx - 0.24, sx + 0.24, g, lev[lv - back_n] if back_n else top - 0.12, 0.0, 0.13, pmat)
    if sp.get('cols'):                                        # (white half columns on one storey: (floor, n))
        f, n = sp['cols']
        z0, z1 = lev[f - 1], lev[f]
        for k in range(n + 1):
            sx = sa + 0.3 + (sb - sa - 0.6) * k / n
            x_, y_ = F.xy(sx, 0.02)
            mb.cylinder((x_, y_), 0.17, zw + z0 + 0.12, zw + z1 - 0.3, 'paint_white', seg=8, cap_top=False)
            box(mb, F, sx - 0.24, sx + 0.24, z0, z0 + 0.12, 0.0, 0.24, 'paint_white')
            box(mb, F, sx - 0.24, sx + 0.24, z1 - 0.3, z1 - 0.18, 0.0, 0.24, 'paint_white')
        box(mb, F, sa, sb, z1 - 0.18, z1 + 0.08, 0.0, 0.24, 'paint_white')
    for f in sp.get('eaves', []):
        eave(mb, F if not (back_n and f > lv - back_n) else Ft, 0.0, F.L, lev[f])
    if sp.get('brow'):                                        # (a band of tiles up from the front's top, back over the roof)
        bd, br = sp['brow']
        p0, p1 = Ft.P(0.0, top, 0.02), Ft.P(Ft.L, top, 0.02)
        q0, q1 = Ft.P(0.0, top + br, -bd), Ft.P(Ft.L, top + br, -bd)
        mb.quad(p0, p1, q1, q0, sp.get('brow_mat', 'roof_giwa'))
        mb.quad(q0, q1, Ft.P(Ft.L, top, -bd), Ft.P(0.0, top, -bd), wall)
        mb.face([p0, q0, Ft.P(0.0, top, -bd)], wall)
        mb.face([p1, Ft.P(Ft.L, top, -bd), q1], wall)
    # ---- awnings over the shop (canvas on a frame, a share of the front)
    if sp.get('awning'):                                      # (material, from, to as shares of the front[, the storey it shades])
        mat, a0, a1 = sp['awning'][:3]
        fl_ = sp['awning'][3] if len(sp['awning']) > 3 else 1
        zh_ = SHOP_H if fl_ == 1 else lev[fl_] - 0.55
        n_aw = max(1, round(F.L * (a1 - a0) / 3.4)) if fl_ > 1 else 1
        for k in range(n_aw):
            s0 = F.L * (a0 + (a1 - a0) * (k + 0.08) / n_aw)
            s1 = F.L * (a0 + (a1 - a0) * (k + 0.92) / n_aw)
            out_ = 1.1 if fl_ == 1 else 0.75
            mb.quad(F.P(s0, zh_ - 0.45, out_), F.P(s1, zh_ - 0.45, out_), F.P(s1, zh_ + 0.1, 0.02), F.P(s0, zh_ + 0.1, 0.02), mat)
            mb.quad(F.P(s0, zh_ - 0.7, out_), F.P(s1, zh_ - 0.7, out_), F.P(s1, zh_ - 0.45, out_), F.P(s0, zh_ - 0.45, out_), mat)
            mb.face([F.P(s0, zh_ - 0.45, out_), F.P(s0, zh_ + 0.1, 0.02), F.P(s0, zh_ - 0.45, 0.02)], mat)
            mb.face([F.P(s1, zh_ - 0.45, out_), F.P(s1, zh_ - 0.45, 0.02), F.P(s1, zh_ + 0.1, 0.02)], mat)
    # ---- the other three walls: a side on a side street has windows and a side door's bays, a party wall none
    openv = sp.get('open', (False, False))                    # (the north side, the south side)
    wall_front = wall
    if sp.get('side_wall'):                                   # (a stone front on a house of brick: 연세로13길)
        wall = sp['side_wall']
        sp = dict(sp, wall=wall)
    for i in (0, 1, 2):
        G = Face(q[i], q[i + 1], zw)
        if i == 1:                                            # the back
            rect(mb, G, 0, G.L, foot, g, wall)
            for f in range(2, lv + 1):
                storey(mb, G, 0, G.L, lev[f - 1], lev[f], ('punch', max(1, round(G.L / 3.6)), 1.3, 1.2), sp)
            rect(mb, G, 0, G.L, zr, top, wall)
            continue
        north = (q[i][1] + q[i + 1][1]) / 2 > cy
        if openv[0 if north else 1]:
            bays(mb, G, 0.0, G.L, wall, 'side', seed(i), foot)
            rect(mb, G, 0, G.L, SHOP_H, g, wall)
            for f in range(2, lv + 1):
                # (the set-back storeys' side walls stand on to the front: the wings of the terrace)
                storey(mb, G, 0.8, G.L - 0.8, lev[f - 1], lev[f], sp.get('side_win', ('punch', max(1, round(G.L / 4.2)), 1.4, 1.25)), sp)
                rect(mb, G, 0, 0.8, lev[f - 1], lev[f], wall)
                rect(mb, G, G.L - 0.8, G.L, lev[f - 1], lev[f], wall)
            rect(mb, G, 0, G.L, zr, top, wall)
        else:
            rect(mb, G, 0, G.L, foot, top, wall)
    wall = wall_front
    # ---- the roof inside the parapet: the coping, the stair head, the tank
    ins = 0.2
    u0 = -L / 2 + (back_d if back_n else 0.0)
    R = [Pb(u0 + ins, -W / 2 + ins), Pb(L / 2 - ins, -W / 2 + ins), Pb(L / 2 - ins, W / 2 - ins), Pb(u0 + ins, W / 2 - ins)]
    O = [Pb(u0, -W / 2), Pb(L / 2, -W / 2), Pb(L / 2, W / 2), Pb(u0, W / 2)]
    mb.face([(p[0], p[1], zw + zr) for p in R], 'roof_flat')
    for i in range(4):
        a_, b_, ia, ib = O[i], O[(i + 1) % 4], R[i], R[(i + 1) % 4]
        if sp.get('frame_top') and i == 3:
            continue
        mb.quad((a_[0], a_[1], zw + top), (b_[0], b_[1], zw + top), (ib[0], ib[1], zw + top), (ia[0], ia[1], zw + top), TRIM)
        mb.quad((ib[0], ib[1], zw + zr), (ia[0], ia[1], zw + zr), (ia[0], ia[1], zw + top), (ib[0], ib[1], zw + top), wall)
    if back_n:                                                # (the wings' tops and inner faces beside the terrace)
        for v_, sg in ((-W / 2, 1), (W / 2, -1)):
            a_, b_ = Pb(-L / 2, v_), Pb(u0, v_)
            ia, ib = Pb(-L / 2, v_ + sg * ins), Pb(u0, v_ + sg * ins)
            pts = [(ia[0], ia[1], zw + zb), (ib[0], ib[1], zw + zb), (ib[0], ib[1], zw + top), (ia[0], ia[1], zw + top)]
            mb.face(pts if sg > 0 else pts[::-1], wall)
            cap = [(a_[0], a_[1], zw + top), (b_[0], b_[1], zw + top), (ib[0], ib[1], zw + top), (ia[0], ia[1], zw + top)]
            mb.face(cap if sg > 0 else cap[::-1], TRIM)
    # (where on each roof the stair head and the tank stood is not read from the scans: by the house's own draw.  The
    # scans and 52106 show them on nearly every roof of three storeys or more: a head towards the back, a yellow or
    # blue tank on it or on a stand beside it)
    head = sp.get('head', lv >= 3)
    tank = sp.get('tank', b[11] if len(b) > 11 else 0)
    col = tank if isinstance(tank, str) else ('paint_yellow' if rnd.random() < 0.55 else 'paint_blue')
    hv = rnd.choice([-0.28, -0.12, 0.12, 0.28])
    hu = rnd.uniform(0.55, 0.8)
    hw, hd = min(rnd.uniform(2.6, 3.6), W - 1.4), min(rnd.uniform(2.8, 4.2), L * 0.4)
    hh = rnd.uniform(2.3, 2.9)
    on_head = rnd.random() < 0.45
    tr, th = rnd.uniform(0.6, 0.85), rnd.uniform(1.1, 1.6)
    tu, tv = rnd.uniform(0.3, 0.75), -hv * rnd.uniform(0.6, 1.1)
    if head:
        if isinstance(head, (tuple, list)):
            hu, hv = head
        hx, hy = Pb(L * (hu - 0.5) * 0.85, W * hv * 0.85)
        mb.box((hx, hy, zw + zr + hh / 2), (hd, hw, hh), wall, rotz=ang, mats={'top': 'roof_flat'}, skip=('bottom',))
        mb.box((hx, hy, zw + zr + hh + 0.06), (hd + 0.2, hw + 0.2, 0.12), TRIM, rotz=ang)
        if tank and on_head:
            mb.cylinder((hx, hy), min(tr, hw / 2 - 0.3), zw + zr + hh + 0.12, zw + zr + hh + 0.12 + th, col, seg=10)
    if tank and not (head and on_head) and min(L, W) > 5:
        tx, ty = Pb(L * (tu - 0.5) * 0.8, W * tv * 0.8)
        for dx, dy in ((-0.45, -0.45), (0.45, -0.45), (0.45, 0.45), (-0.45, 0.45)):      # (its steel stand)
            mb.box((tx + dx, ty + dy, zw + zr + 0.45), (0.08, 0.08, 0.9), 'metal_dark')
        mb.box((tx, ty, zw + zr + 0.93), (1.3, 1.3, 0.06), 'metal_dark', rotz=ang)
        mb.cylinder((tx, ty), tr, zw + zr + 0.96, zw + zr + 0.96 + th, col, seg=10)


def build(T, aircon=None):
    """the rows' houses with a front of their own: returns the mesh and the set of blocks it draws (blender/town.py
    houses() leaves those to it, their draws taken)"""
    mb = MeshBuilder('town_yro_fronts')
    mine = {}
    lm = {d['block'] for d in T.get('landmarks', [])}
    stand = [b for b in T['blocks'] if b[6] > 0]

    def covered(x, y):
        for b in stand:
            c, s = math.cos(b[4]), math.sin(b[4])
            u, v = (x - b[0]) * c + (y - b[1]) * s, -(x - b[0]) * s + (y - b[1]) * c
            if abs(u) < b[2] / 2 and abs(v) < b[3] / 2:
                return True
        return False
    for i, b in enumerate(T['blocks']):
        if i in lm:
            continue
        sp = yro97.front(b)
        if sp is None:
            continue
        sp = dict(sp, boards=T['shops'])
        sp['wall'] = sp.get('wall') or WALLS[b[7] - 8]
        if 'open' not in sp:
            # a side with no house against it within 1.3 m (3 m in from the front) faces a side street or a yard
            cx, cy, L, W, ang = b[:5]
            c, s = math.cos(ang), math.sin(ang)
            side = []
            for sg in (1, -1):                                # (v = +W/2, then -W/2)
                u, v = -L / 2 + 3.0, sg * (W / 2 + 1.3)
                x, y = cx + u * c - v * s, cy + u * s + v * c
                side.append((y, not covered(x, y)))
            side.sort(reverse=True)                           # (the north side first)
            sp['open'] = (side[0][1], side[1][1])
        if sp.get('kind') == 'taerim':                       # (태림레코드's house: blender/taerim97.py)
            import taerim97
            taerim97.house(mb, b, sp, aircon)
        else:
            house(mb, b, sp, aircon)
        mine[i] = sp
    import lane13                                             # (연세로13길's houses: the same baked mesh)
    mine.update(lane13.build(mb, T, aircon))
    print('연세로 fronts: %d houses, %d faces' % (len(mine), len(mb.faces)))
    return mb, mine
