"""Round 언더우드관: the old stone halls (언더우드관, 스팀슨관, 아펜젤러관, 성암관, 교육관), the steps at 백양로's end, and
용재관 with its bank."""
import math, random
from mathutils import Vector, Matrix
from common import MeshBuilder, ground_top, local_frame, offset_poly, CAMPUS
import generic
from .kit import (bld, frame_for, arch_points, arch_fill, edge_P, rect, flat_wall, rod, ivy_patch, WALK_FACES,
                  local_ground, lift_base, ENTRANCES, note_entrance, bar, glazed_door, vestibule, sloped_wall, pedestal,
                  hall_steps, stone_base, basement_windows, oface, profile_wall, wall_holes, reveal, glazing,
                  garden_flight, uw_block, bank_flight)


def lerp_table(tab, x):
    """y at x of [(x0, y0), (x1, y1), ...] (x rising), held past its ends"""
    if x <= tab[0][0]:
        return tab[0][1]
    for (xa, ya), (xb, yb) in zip(tab, tab[1:]):
        if x <= xb:
            return ya + (yb - ya) * (x - xa) / (xb - xa)
    return tab[-1][1]


def terrace_steps(mb, y_face, zl, wu, tr, y_wall, wall='stone_rubble', mat='stone_step', rec=0.5):
    """스팀슨관's and 아펜젤러관's steps (reference/고증/3.5.3 · 3.5.4: 학교연혁_스팀슨관.jpg, the 2016 front photos, the
    original scans of the vertical aerial photos of July 1997): not one flight but two, with the road along the hall's
    front between them (스팀슨관 has one more flight through its bank by the garden's south-west corner, 아펜젤러관 one by
    the south-east corner).  A short flight from the
    door, low coped kerbs at its sides, down to the road on its terrace; across the road a second flight between coped
    rubble walls with capped posts at its foot, cut into the bank down to the garden.  The terrace and the bank are
    the deck tools/build_campus.py ST_FRONT lays over the ground (drawn by stimson()); the lower flight stands in the
    notch left in it.  tr: campus.json stimson_front (zr0, zg0: the road's and the garden's height at the door's axis
    in the hall's local frame; road: its near and far edge from the wall y_wall; up, low: n risers, T going, w width).
    Local frame of stone_hall: the door's wall faces -y at y_face, the porch's top zl."""
    zr, zg = tr['zr0'], tr['zg0']
    gnd = min(-1.2, zg - 1.0)
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))

    def walk(x0, x1, ya, za, yb, zb):
        WALK_FACES.append([W_(x0, ya, za), W_(x1, ya, za), W_(x1, yb, zb), W_(x0, yb, zb)])
    # --- the door's flight
    nu, T = tr['up']['n'], tr['up']['T']
    hu, ru = wu / 2, (zl - zr) / tr['up']['n']
    yw, y_p = y_face + rec, y_face - 0.8         # (the porch: room to stand before the door's sill)
    mb.box((0, (yw + y_p) / 2, (zl + gnd) / 2), (wu + 0.7, yw - y_p, zl - gnd), mat, skip=('bottom',))
    for k in range(1, nu):
        top = zl - k * ru
        mb.box((0, y_p - (k - 0.5) * T + 0.01, (top + gnd) / 2), (wu, T + 0.02, top - gnd), mat, skip=('bottom',))
    y_uf = y_p - (nu - 1) * T
    walk(-hu, hu, yw - 0.05, zl, y_p, zl)
    walk(-hu, hu, y_p, zl, y_p - nu * T, zr)
    for sg in (-1, 1):                                    # (the low stone kerbs down its sides)
        x0, x1 = sorted((sg * hu, sg * (hu + 0.35)))
        sloped_wall(mb, x0, x1, [(y_p, zl + 0.2), (y_uf + 0.1, zr + ru + 0.2)], gnd, wall, ct=0.1)
    note_entrance(mb, hu + 0.95, y_face + 0.5, y_uf - 1.0)
    # --- the flights down the bank (tools/build_campus.py TERR flights: s of the axis, w between the cheeks, ct the
    # cheeks, n risers, T going, head the top riser's d, road the bank's top there, zr / zg the road and the walk): a
    # landing at the road's level from the bank's top to the top riser, the treads down to the walk, coped rubble
    # cheeks along both, capped posts at the foot
    def flight(lx, wl, ct, nl, T, y_r, y_h, zrf, zgf):
        hl = wl / 2
        rl = (zrf - zgf) / nl
        y_lf = y_h - (nl - 1) * T
        g_ = min(gnd, zgf - 1.0)
        mb.box((lx, (y_r + 0.3 + y_h) / 2, (zrf + 0.015 + g_) / 2), (wl, y_r + 0.3 - y_h, zrf + 0.015 - g_), mat, skip=('bottom',))
        for k in range(1, nl):
            top = zrf - k * rl
            mb.box((lx, y_h - (k - 0.5) * T + 0.01, (top + g_) / 2), (wl, T + 0.02, top - g_), mat, skip=('bottom',))
        walk(lx - hl, lx + hl, y_r + 0.3, zrf, y_h, zrf)
        walk(lx - hl, lx + hl, y_h, zrf, y_h - nl * T, zgf)
        for sg in (-1, 1):
            x0, x1 = sorted((lx + sg * hl, lx + sg * (hl + ct)))
            sloped_wall(mb, x0, x1, [(y_r + 0.15, zrf + 0.6), (y_h - 0.1, zrf + 0.6), (y_lf + 0.1, zgf + rl + 0.62)], g_, wall)
            pedestal(mb, lx + sg * (hl + ct / 2), y_lf - 0.05, zgf + 1.0, g_, wall)
        return y_lf

    y_lf = None
    for fl in tr['flights']:
        y_lf = flight(fl['s'], fl['w'], fl['ct'], fl['n'], fl['T'], y_wall - fl['road'], y_wall - fl['head'], fl['zr'], fl['zg'])
    # --- 스팀슨관's flight off the terrace's south end down to the plaza (tools/build_campus.py TERR south: s of the top
    # riser, d of the axis), the same make, going down along the front (-x): built in a frame turned a quarter, x' = d out
    # of the wall, y' = s
    sf = tr.get('south')
    if sf:
        xf0 = mb.xf
        mb.xf = xf0 @ Matrix(((0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
        flight(sf['d'] - y_wall, sf['w'], sf['ct'], sf['n'], sf['T'], sf['s'], sf['s'], sf['zr'], sf['zg'])
        mb.xf = xf0
    return y_lf


def side_steps(mb, y_face, zl, gfn, sg, hw, y_wall, wall='stone_rubble', mat='stone_step', rec=0.5, fw=2.0, land=1.6,
               T=0.32, maxrise=0.16):
    """The front steps of a hall that stands close to the road before it (교육관's east front over the drive, seen from
    its porch in reference/2003_봄_교육관에서_본_연희관앞정원과_성암관.jpg: the coped side wall of the flight runs down
    along the wall to the north): a landing land m deep before the door, from beyond the door's other side to hw m
    past it on the side sg (+1: +x), then one flight fw m wide down along the wall that way, a solid wall between it and
    the hall's wall at y_wall, a coped side wall on the open side round the landing and the flight, capped posts.
    Local frame of stone_hall: the door's wall faces -y at y_face, the landing's top zl."""
    yo = y_face - land                              # the landing's outer edge
    yw = y_face + rec
    ya, yb = yo, yo + fw                            # the flight, between its open side and the inner wall
    x0 = sg * hw                                    # its head
    for n in range(2, 31):
        x_foot = x0 + sg * (n - 1) * T
        zbot = max(gfn(x_foot + sg * 0.6, ya + (yb - ya) * k / 4) for k in range(5)) - 0.03
        if (zl - zbot) / n <= maxrise:
            break
    zbot = min(zbot, zl - 0.3)
    rise = (zl - zbot) / n
    gnd = min(-1.2, zbot - 1.0)
    xl0 = -sg * (hw + 0.2)                          # the landing's far end
    xa, xb = sorted((xl0, x0))
    mb.box(((xa + xb) / 2, (yw + yo) / 2, (zl + gnd) / 2), (xb - xa, yw - yo, zl - gnd), mat, skip=('bottom',))
    for k in range(1, n):
        top = zl - k * rise
        mb.box((x0 + sg * (k - 0.5) * T, (ya + yb) / 2, (top + gnd) / 2), (T + 0.02, fw, top - gnd), mat, skip=('bottom',))
    x_end = x0 + sg * (n - 1) * T
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    WALK_FACES.append([W_(xa, yw - 0.05, zl), W_(xb, yw - 0.05, zl), W_(xb, yo, zl), W_(xa, yo, zl)])
    WALK_FACES.append([W_(x0, ya, zl), W_(x0, yb, zl), W_(x0 + sg * n * T, yb, zbot), W_(x0 + sg * n * T, ya, zbot)])
    if yb < y_wall - 0.05:                          # the solid wall between the flight and the hall
        xi = sg * (hw - 0.45)                       # (from the porch's side, closing the corner by it)
        uw_wall(mb, (xi, (yb + y_wall) / 2), (x_end + sg * 0.1, (yb + y_wall) / 2),
                lambda f: zl + 0.45 + (zbot + rise + 0.4 - zl - 0.45) * max(0.0, (abs(xi + (x_end - xi) * f) - abs(x0)) / max(1e-3, abs(x_end - x0))),
                gnd, gfn, t=y_wall - yb, wall=wall, clear=-9, n=6)
    xs0, xs1 = xl0 - sg * 0.16, x_end + sg * 0.15         # the open side: round the landing, then down beside the flight
    span = abs(xs1 - xs0)
    def outer_top(f):
        x = xs0 + (xs1 - xs0) * f
        g = sg * (x - x0) / max(1e-3, abs(x_end - x0))
        return zl + 0.85 if g <= 0 else zl + 0.85 + (zbot + rise + 0.8 - zl - 0.85) * min(1.0, g)
    uw_wall(mb, (xs0, yo - 0.16), (xs1, yo - 0.16), outer_top, gnd, gfn, t=0.32, wall=wall, clear=-9, n=10)
    uw_wall(mb, (xl0 - sg * 0.16, yo - 0.32), (xl0 - sg * 0.16, y_wall), lambda f: zl + 0.85, gnd, gfn, t=0.32, wall=wall, clear=-9, n=2)
    for x_, top in ((xl0 - sg * 0.16, zl + 1.15), (x0, zl + 1.15), (x_end + sg * 0.25, zbot + rise + 1.1)):
        pedestal(mb, x_, yo - 0.16, top, gnd, wall, w=0.5)
    note_entrance(mb, span / 2 + 0.6, y_face + 0.5, yo - 1.0, x=(xs0 + xs1) / 2)
    return yo


# ============================================================================= 언더우드관 (1924)
# Two storeys over a half-sunk basement under one long slate roof with coped gable ends, and a square battlemented tower
# through the middle of it (reference/언더우드관_정면_2016.jpg, 학교연혁_언더우드관.jpg; the west end behind the statue in
# 언더우드동상_2009.jpg; the roof, the tower and their heights from the scans of 1997-07-28: reference/고증/3.5 「언더우드관의
# 지붕과 탑」).  No end pavilions, dormers, buttresses or battlements along the eaves: those were 연희관's, whose builder
# this hall shared until 2026-11-23, a storey too many.
# Over the door's threshold (47.1 m above the sea): the eaves 8.9 m (56.0), the ridge 13.2 m (60.3), the tower's parapet
# 19.0 m (66.05) round a flat roof at 17.5 m, the stair tower behind it 20.25 m (67.35); the lights 1.1 - 3.75 m and
# 5.0 - 7.55 m (the 2016 photo's, in the scans' eaves).  Each wing: two lights 4 m from its end, then two groups of four.
# The tower fills the hall's depth and stands only half a metre before the front wall.
UW_TOWER = dict(w=9.5, proj=0.5, back=0.45, top=19.0, roof=17.5, stair=20.25)


def uw_tower(mb, iv, f):
    """언더우드관's tower over its entrance bay (stone_hall's porch, which carries the door and the wall up to the
    eaves): the shaft on through the roof to a battlemented head with a taller block for the school's roundel in the
    middle of the front, three lights under it, the two-storey oriel of dressed stone over the door; behind, at its
    north-east corner, the stair tower that tops it, and the chimney by its north-west corner.  Local frame of the
    hall; heights over the threshold (the 2016 photo's proportions on the scans' heights)."""
    L, W, plinth, Hw, hz, wall, ivy = f['L'], f['W'], f['plinth'], f['Hw'], f['hz'], f['wall'], f['ivy']
    zd = plinth - 0.1
    tw, pp = UW_TOWER['w'], UW_TOWER['proj']
    yf, yk, zt0 = -W / 2 - pp, W / 2 + UW_TOWER['back'], Hw + 0.8        # (front, back; the porch's top)
    zm, zr = zd + UW_TOWER['top'], zd + UW_TOWER['roof']                # the parapet's top; the flat roof
    Ht = zm - 0.4                                                        # the crenels between the merlons
    T = [(-tw / 2, yf), (tw / 2, yf), (tw / 2, yk), (-tw / 2, yk)]
    rz = lambda t: math.atan2(t.y, t.x)
    zw = (zd + 14.6, zd + 16.0)                                          # the lights high in the shaft
    for i in range(4):
        P, Le, t, n = edge_P(T[i], T[(i + 1) % 4])
        holes, ivh = [], []
        c = Le / 2
        if i == 0:
            light_group(mb, P, c - 1.7, c + 1.7, *zw, 3)
            holes.append((c - 1.7, c + 1.7, *zw))
            ivh.append((c - 3.0, c + 3.0, -1.0, zd + 13.9))               # (the oriel and its hood)
            wall_holes(mb, P, 0, Le, zt0, Ht, wall, holes)
            # the middle block with the roundel, the parapet stepping up to it
            zk = zm + 0.35
            flat_wall(mb, P, c - 1.6, c + 1.6, Ht, zk, wall)
            mb.quad(P(c + 1.6, Ht, -0.4), P(c - 1.6, Ht, -0.4), P(c - 1.6, zk, -0.4), P(c + 1.6, zk, -0.4), wall)
            for s_ in (c - 1.6, c + 1.6):
                sg = 1 if s_ > c else -1
                oface(mb, [P(s_, Ht, 0), P(s_, Ht, -0.4), P(s_, zk, -0.4), P(s_, zk, 0)], wall, tuple(t * sg))
            bar(mb, P, c - 1.7, zk + 0.07, c + 1.7, zk + 0.07, 0.14, -0.46, 0.08, 'stone_trim', ends=True)
            for r_, d_, m_ in ((0.64, 0.06, 'stone_trim'), (0.44, 0.075, 'bronze')):
                oface(mb, [P(c + r_ * math.cos(2 * math.pi * k / 20), zm - 1.05 + r_ * math.sin(2 * math.pi * k / 20), d_)
                           for k in range(20)], m_, tuple(n))
        elif i in (1, 3):
            # (the sides stand on the porch's before the front wall, then on the roof, and behind the back wall on the ground)
            light_group(mb, P, c - 0.6, c + 0.6, *zw, 2, mw=0.14)
            holes.append((c - 0.6, c + 0.6, *zw))
            a_, b_ = (0.0, pp) if i == 1 else (Le - pp, Le)              # before the front wall
            wall_holes(mb, P, a_, b_, zt0, Ht, wall, [])
            a2, b2 = (pp, Le - UW_TOWER['back']) if i == 1 else (UW_TOWER['back'], Le - pp)
            wall_holes(mb, P, a2, b2, Hw - 0.3, Ht, wall, holes)
            a3, b3 = (Le - UW_TOWER['back'], Le) if i == 1 else (0.0, UW_TOWER['back'])
            flat_wall(mb, P, a3, b3, plinth - 1.0, Ht, wall)
        else:
            for fl_ in f['fl']:                                          # (the back: a pair of lights a floor)
                light_group(mb, P, c - 1.1, c + 1.1, fl_[0], fl_[1], 2)
                holes.append((c - 1.1, c + 1.1, fl_[0], fl_[1]))
            wall_holes(mb, P, 0, Le, plinth - 1.0, Ht, wall, holes)
        mb.quad(P(Le, zr, -0.4), P(0, zr, -0.4), P(0, Ht, -0.4), P(Le, Ht, -0.4), wall)            # the parapet's inside
        bar(mb, P, -0.1, zm - 1.95, Le + 0.1, zm - 1.95, 0.22, 0.0, 0.12, 'stone_trim')           # string course
        # battlements (the 2016 photo's front): a merlon 2.3 m broad at each corner, a 0.65 m crenel, then on the front
        # the middle block with a low shoulder either side; the other sides in merlons about 2 m broad
        if i == 0:
            mer = [(0.0, 2.3), (Le - 2.3, Le)]
            for a_, b_ in ((c - 1.9, c - 1.6), (c + 1.6, c + 1.9)):                          # the block's shoulders
                mb.box(P((a_ + b_) / 2, Ht + 0.12, -0.2), (b_ - a_, 0.4, 0.24), wall, rotz=rz(t), mats={'top': 'stone_trim'},
                       skip=('bottom',))
            gaps = [(2.3, c - 1.9), (c + 1.9, Le - 2.3)]
        else:
            n_ = max(1, int(round((Le - 4.6 - 0.65) / 2.65)))
            w_ = (Le - 4.6 - 0.65 * (n_ + 1)) / n_
            mer = [(0.0, 2.3)] + [(2.3 + 0.65 + k * (w_ + 0.65), 2.3 + 0.65 + k * (w_ + 0.65) + w_) for k in range(n_)] + [(Le - 2.3, Le)]
            gaps = [(a_[1], b_[0]) for a_, b_ in zip(mer, mer[1:])]
        for a_, b_ in mer:
            a_, b_ = a_ - (0.02 if a_ == 0 else 0), b_ + (0.02 if b_ == Le else 0)
            mb.box(P((a_ + b_) / 2, (Ht + zm) / 2, -0.2), (b_ - a_, 0.4, zm - Ht), wall, rotz=rz(t),
                   mats={'top': 'stone_trim'}, skip=('bottom',))
        for a_, b_ in gaps:
            bar(mb, P, a_, Ht + 0.05, b_, Ht + 0.05, 0.1, -0.42, 0.04, 'stone_trim')            # a crenel's coping
        if ivy:
            z_lo = plinth - 0.5 if i == 2 else zt0
            ivy_patch(iv, P, 0, Le, z_lo, Ht - 0.3, 5.5, 71 + i, cover=ivy * (0.95 if i != 2 else 0.5),
                      holes=[(a - 0.3, b + 0.3, za_ - 0.3, zb_ + 0.35) for a, b, za_, zb_ in holes] + ivh
                      + ([(c - 0.95, c + 0.95, zm - 2.0, zm)] if i == 0 else []))
    stone_base(mb, [(-tw / 2, W / 2), (tw / 2, W / 2), (tw / 2, yk), (-tw / 2, yk)], plinth, wall)
    mb.face([(x_ + (0.4 if x_ < 0 else -0.4), y_ + (0.4 if y_ < 0 else -0.4), zr) for x_, y_ in T], 'roof_flat')
    for sx in (-1.6, 1.6):                                # the two flagstaffs (the 2016 photo)
        mb.cylinder((sx, yf + 1.2), 0.045, zr, zm + 4.6, 'paint_white', seg=6)
    # --- the oriel over the door: canted, of dressed stone, two tiers of lights (three in front, one in each side),
    # a moulded foot tapering to the wall over the arch and a sloped hood
    fw, ow, pj = 3.2, 5.15, 0.8
    z0_, z1_ = zd + 5.05, zd + 12.55
    Q = [(-ow / 2, yf), (-fw / 2, yf - pj), (fw / 2, yf - pj), (ow / 2, yf)]
    tiers = [(zd + 5.35, zd + 8.05), (zd + 9.6, zd + 12.3)]
    for k in range(3):
        P, Le, t, n = edge_P(Q[k], Q[k + 1])
        holes = []
        for za, zb in tiers:
            m_ = 0.14 if k == 1 else 0.22
            light_group(mb, P, m_, Le - m_, za, zb, 3 if k == 1 else 1, mw=0.16, depth=0.2)
            holes.append((m_, Le - m_, za, zb))
        wall_holes(mb, P, 0, Le, z0_, z1_, 'stone_trim', holes)
        for z_ in (z0_ + 0.12, (tiers[0][1] + tiers[1][0]) / 2, z1_ - 0.1):                       # its moulded bands
            bar(mb, P, -0.03, z_, Le + 0.03, z_, 0.2, 0.0, 0.07, 'stone_trim')
        # the foot (down to a line on the wall) and the hood (up to one)
        a_, b_ = Q[k], Q[k + 1]
        fa, fb = (a_[0] * 0.55, yf), (b_[0] * 0.55, yf)
        oface(mb, [(*fa, z0_ - 1.0), (*fb, z0_ - 1.0), (*b_, z0_), (*a_, z0_)], 'stone_trim', (n.x, n.y, -1.0))
        ha, hb = (a_[0] * 0.92, yf), (b_[0] * 0.92, yf)
        oface(mb, [(*a_, z1_), (*b_, z1_), (*hb, z1_ + 0.95), (*ha, z1_ + 0.95)], 'roof_slate', (n.x, n.y, 1.0))
    # --- the stair tower at the tower's north-east corner (the scans: 3.7 x 4.25 m, its rim 1.3 m over the tower's;
    # the higher block behind the tower's right shoulder in the 2016 photo): a plain shaft with a coped parapet
    x0, x1, ya, yb_ = tw / 2 - 0.35, tw / 2 + 3.35, W / 2 - 3.65, W / 2 + 0.6
    zq = zd + UW_TOWER['stair']
    R = [(x0, ya), (x1, ya), (x1, yb_), (x0, yb_)]
    for i in range(4):
        P, Le, t, n = edge_P(R[i], R[(i + 1) % 4])
        z_lo = plinth - 1.0 if i == 2 else Hw - 0.3
        if i == 1:                                         # (the part of its east side behind the back wall)
            flat_wall(mb, P, Le - 0.6, Le, plinth - 1.0, Hw - 0.3, wall)
        flat_wall(mb, P, 0, Le, z_lo, zq, wall)
        mb.quad(P(Le, zq - 1.2, -0.35), P(0, zq - 1.2, -0.35), P(0, zq, -0.35), P(Le, zq, -0.35), wall)
        bar(mb, P, -0.05, zq - 0.9, Le + 0.05, zq - 0.9, 0.18, 0.0, 0.09, 'stone_trim')
        bar(mb, P, -0.04, zq + 0.06, Le + 0.04, zq + 0.06, 0.12, -0.39, 0.06, 'stone_trim')
        if i in (0, 2):
            for z_ in (zd + 14.9, zd + 17.6):                                                       # slit lights
                mb.quad(P(Le / 2 - 0.14, z_, 0.012), P(Le / 2 + 0.14, z_, 0.012), P(Le / 2 + 0.14, z_ + 1.1, 0.012),
                        P(Le / 2 - 0.14, z_ + 1.1, 0.012), 'glass')
                bar(mb, P, Le / 2 - 0.24, z_ - 0.05, Le / 2 + 0.24, z_ - 0.05, 0.1, 0.0, 0.05, 'stone_trim', ends=True)
        if ivy and i != 3:
            ivy_patch(iv, P, 0, Le, z_lo, zq - 0.5, 5.5, 81 + i, cover=ivy * 0.6)
    mb.face([(x_ + (0.35 if x_ < x1 - 1 else -0.35), y_ + (0.35 if y_ < yb_ - 1 else -0.35), zq - 1.2) for x_, y_ in R], 'roof_flat')
    # --- the chimney behind the tower's north-west corner (the scans of four years: a square flue about 1.3 m across
    # outside the back wall, its top 67 - 69 m above the sea)
    cx_, cy_, zc_ = -tw / 2 + 0.75, yk + 0.65, zd + 20.9
    mb.box((cx_, cy_, (plinth - 1.0 + zc_) / 2), (1.3, 1.3, zc_ - plinth + 1.0), wall, skip=('bottom',), mats={'top': 'metal_dark'})
    mb.box((cx_, cy_, zc_ - 0.25), (1.5, 1.5, 0.22), 'stone_trim', skip=('bottom',))


def underwood():
    b = bld(246156115)
    front = (0.27, -1.0)
    L, W = frame_for(b, front)[2:4]
    tw = UW_TOWER['w']
    wing = (L - tw) / 2
    groups = []
    for c_, w_, n_ in ((4.0, 2.25, 2), (10.8, 4.65, 4), (17.3, 4.7, 4)):         # from each end: centre, width, lights
        c_ *= wing / 20.35                                 # (read where the front photo's wing was 20.35 m)
        groups += [(c_ - w_ / 2, c_ + w_ / 2, n_), (L - c_ - w_ / 2, L - c_ + w_ / 2, n_)]
    groups.sort()
    # the porch stands ~2.5 m over the garden walk (about 16 risers in the 2016 photo: five, a landing, then the rest).
    # fh: what brings the eaves to 56.0 m above the sea over the floor the flight gives (8.9 m over the threshold)
    out = stone_hall('underwood', b, front, groups, ivy=1.0, fh=4.12, pitch=0.61, lights=((1.02, 3.65), (0.77, 3.35)),
                     porch=dict(s0=wing, s1=wing + tw, proj=UW_TOWER['proj'], parapet=0.8, win=(1.6, [1.0, 1.0]), hump=False),
                     stairs=dict(width=4.2, wl=5.8, rise=2.45), door=dict(w=2.3, spring=1.8, style='grid', rec=0.9),
                     extra=uw_tower)
    out[0].tower_front = -W / 2 - UW_TOWER['proj']
    return out


# ============================================================================= 스팀슨관 (1920) · 아펜젤러관 (1924)
# Two storeys over a half-sunk basement under a long slate roof with coped gable ends: no tower, battlements, buttresses
# or dormers (reference/스팀슨관_정면_2016.jpg, 아펜젤러관_정면_2016.jpg, 학교연혁_*.jpg; in the 1994 aerial photo both are
# low halls beside 언더우드관's garden showing it their gable ends).  Tall double-hung lights side by side in threes
# between stone mullions, a stone sill under each group and a flat lintel over it, rubble wall between the groups.
# Heights read off the two photos (~37 - 40 px/m at the walls): the ground-floor lights 0.8 - 2.75 m over the floor,
# the upper ones 0.75 - 3.15 m, 3.3 m storeys, the wall top ~7.4 m over the water table; the roof rises ~3.6 m over
# its 7.3 m half width (pitch ~0.5, from where the coped gables' tops fall in the photos' perspective).
LIGHTS = ((0.8, 2.75), (0.75, 3.15))      # sill and head of the lights over each floor


def split_lights(g0, g1, n, mw=0.2, ratios=None):
    """n lights over [g0, g1] between mullions mw wide, as (s0, s1); ratios: their relative widths."""
    ratios = ratios or [1.0] * n
    w = (g1 - g0 - mw * (len(ratios) - 1)) / sum(ratios)
    out, s = [], g0
    for r in ratios:
        out.append((s, s + w * r))
        s += w * r + mw
    return out


def light_group(mb, P, g0, g1, zs, zh, n, mw=0.2, ratios=None, depth=0.3, trim='stone_trim', frame='frame_dark'):
    """n tall lights side by side in one opening [g0, g1] x [zs, zh] of a wall P(s, z, d) (the wall round it is
    wall_holes'): stone mullions and reveals, a projecting sill under the group, a flat lintel over it and slim stone
    jambs; dark frames, a row of three small panes under the lintel and a double-hung sash below it, each half three
    panes wide and two high (reference/언더우드관_정면_2016.jpg, 스팀슨관_정면_2016.jpg; the narrow vertical bars
    are there in the 1990s too: 학교홈페이지/1-16.jpg).  One glass pane behind the whole group: one room
    seen through its lights (common.py pane_uv)."""
    lights = split_lights(g0, g1, n, mw, ratios)
    reveal(mb, P, g0, g1, zs, zh, depth, trim)
    mb.quad(P(g0, zs, -depth), P(g1, zs, -depth), P(g1, zh, -depth), P(g0, zh, -depth), 'glass', panes=(1, 1))
    for (_, b), (c, _) in zip(lights, lights[1:]):
        bar(mb, P, (b + c) / 2, zs, (b + c) / 2, zh, c - b, -depth, 0.0, trim)
    f0, f1 = -depth + 0.005, -depth + 0.06
    H = zh - zs
    zm, zt = zs + H * 0.38, zs + H * 0.77                         # the sashes' meeting rails; the transom bar
    for a, b in lights:
        fw = min(0.06, (b - a) * 0.12)
        for s in (a + fw / 2, b - fw / 2):
            bar(mb, P, s, zs, s, zh, fw, f0, f1, frame)
        for z in (zs + fw / 2, zh - fw / 2):
            bar(mb, P, a, z, b, z, fw, f0, f1, frame)
        bar(mb, P, a, zm, b, zm, 0.06, f0, f1 + 0.02, frame)
        bar(mb, P, a, zt, b, zt, 0.09, f0, f1 + 0.03, frame)
        for k in (1, 2):
            s = a + (b - a) * k / 3
            bar(mb, P, s, zs, s, zh, 0.04, f0, f1 - 0.015, frame)
        for z in ((zs + zm) / 2, (zm + zt) / 2):
            bar(mb, P, a, z, b, z, 0.04, f0, f1 - 0.015, frame)
    bar(mb, P, g0 - 0.14, zs - 0.08, g1 + 0.14, zs - 0.08, 0.16, 0.0, 0.12, trim, ends=True)       # sill
    bar(mb, P, g0 - 0.12, zh + 0.14, g1 + 0.12, zh + 0.14, 0.28, 0.0, 0.035, trim, ends=True)      # lintel
    for s in (g0 - 0.06, g1 + 0.06):
        bar(mb, P, s, zs, s, zh, 0.12, 0.0, 0.035, trim)


def hall_door(mb, P, sc, zd, door, depth, wall='stone_rubble'):
    """A Tudor-arched doorway centred at sc in a wall P, as in reference/스팀슨관_정면_2016.jpg: ashlar jambs and an
    arch ring standing a little proud of the rubble, a deep reveal, the black steel glazed doors (glazed_door) and the
    lit hall behind (vestibule, depth m in).  Returns the opening to leave out of the wall, (s0, s1, top), and the
    ivy's hole."""
    ow = door['w']
    e0, e1 = sc - ow / 2, sc + ow / 2
    kind, zs = door['arch'], zd + door['spring']
    zap = max(z for _, z in arch_points(e0, e1, zs, kind, 14))
    rec, band = door['rec'], 0.35
    zt = zap + band + 0.15
    for (a_, b_) in ((e0 - band, e0), (e1, e1 + band)):              # stone jambs of the surround
        flat_wall(mb, P, a_, b_, zd - 0.2, zt, 'stone_trim', d=0.05)
        mb.quad(P(a_, zd - 0.2, 0), P(a_, zd - 0.2, 0.05), P(a_, zt, 0.05), P(a_, zt, 0), 'stone_trim')
        mb.quad(P(b_, zd - 0.2, 0.05), P(b_, zd - 0.2, 0), P(b_, zt, 0), P(b_, zt, 0.05), 'stone_trim')
    arch_fill(mb, lambda s_, z_, d_=0.0: P(s_, z_, d_ + 0.05), e0 - band, e1 + band, zs, zt, 0.05, 'stone_trim', kind, 14)
    arch_fill(mb, lambda s_, z_, d_=0.0: P(s_, z_, d_ + 0.08), e0 - band, e1 + band, zs + band * 0.2, zt, 0.001, wall, kind,
              14)                                              # (the rubble spandrels over the arch ring)
    mb.quad(P(e0 - band, zt, 0.05), P(e1 + band, zt, 0.05), P(e1 + band, zt, 0), P(e0 - band, zt, 0), 'stone_trim')
    arch_fill(mb, P, e0, e1, zs, zt, rec, 'stone_trim', kind, 14)      # soffit of the reveal
    mb.quad(P(e0, zd, 0), P(e0, zd, -rec), P(e0, zs, -rec), P(e0, zs, 0), 'stone_trim')
    mb.quad(P(e1, zd, -rec), P(e1, zd, 0), P(e1, zs, 0), P(e1, zs, -rec), 'stone_trim')
    glazed_door(mb, P, e0, e1, zd, zs, kind, -rec + 0.02, door['style'])
    vestibule(mb, P, e0 - 0.5, e1 + 0.5, zd, min(zap + 0.3, zd + 4.4), -rec - 0.01, depth)
    return (e0 - band, e1 + band, zt), (e0 - band - 0.25, e1 + band + 0.25, -1.0, zt + 0.3)


def _stone_ivy_spec(ivy, walls, w):
    """The ivy of one wall of a stone_hall, (cover, z top, mask), as the photos of each wall show it (reference/
    고증.md 3.5): walls {key: cover, or dict(cover=, zmax=, ends=(a, b))}, key 0 the front, 1 / 3 the ends (1 the +x
    one), 2 the back, 'porch', 'bays', 'end_bay'; walls not named take the hall's ivy.  zmax: the strands climb only
    that high over the plinth's foot (their tips thinning as on a full wall), ends: they grow only within a m of the
    wall's first corner and b m of its last, the edge wavering by ~0.5 m; ends_z: (za, zb) how high each of those two
    strips climbs (None: as the wall), as zmax does for the whole wall.  w: (key, the wall's length)."""
    if not ivy:
        return 0.0, None, None
    key, Le = w if w else (None, 0.0)
    spec = (walls or {}).get(key, ivy)
    if not isinstance(spec, dict):
        return spec, None, None
    ends = spec.get('ends')
    ez = spec.get('ends_z') or (None, None)
    mask = None
    if ends:
        def mask(s, z):
            d = 0.35 * math.sin(z * 1.3 + s) + 0.2 * math.sin(z * 3.7)
            dz = 0.3 * math.sin(s * 2.1) + 0.2 * math.sin(s * 5.3)
            return ((s < ends[0] + d and (ez[0] is None or z < ez[0] + dz))
                    or (s > Le - ends[1] - d and (ez[1] is None or z < ez[1] + dz)))
    return spec.get('cover', ivy), spec.get('zmax'), mask


def stone_hall(name, b, front, groups, ivy=1.0, fh=3.3, wall='stone_rubble', pitch=0.5, door_group=None, porch=None,
               bays=None, back=(), chimney=None, door=None, stairs=None, floors=2, plinth=1.3, basement=True,
               dormers=(), end_wins=None, z0=None, rect_fp=None, extra=None, attic=None, end_bay=None, rear=None,
               ivy_walls=None, lights=None, top=0.8):
    """스팀슨관 · 아펜젤러관 (see above), 성암관 and 교육관.  groups: the front's window groups (s0, s1, lights) on every
    floor, s along the front from its left end seen from outside; door_group: the one whose ground-floor place the front
    door takes; porch: a central entrance bay standing forward to a flat parapet a little over the eaves (스팀슨관,
    성암관), or, with top under the eaves, a lower one the wall above it carries on over (교육관); bays: canted bays
    standing forward through both floors to curved coped parapets (아펜젤러관); back: extra groups of the back wall
    (in the place of the porch or bays); chimney: dict(at=(x, y) local, h=its top over the ridge, sky=(x, y): a
    skylight on the back slope).  floors over a
    plinth (basement: a half-sunk storey with low windows under it), dormers: long shed dormers (x0, x1, lights) in
    the local x on both slopes, end_wins: {edge: [(g0, g1, lights, floor)]} for the gable ends (1: the +x end, 3: the
    -x end; g along the edge from its first corner), attic: {edge: (g, width, z0, z1)} a single light in the gable
    (z over the wall top), end_bay: a canted bay standing out of a gable end (스팀슨관's south end), rear: the stair
    window over the back door in the middle of the back wall (스팀슨관, 아펜젤러관), z0: the floor level, rect_fp: the
    main block's corners when the outline takes in a bay, extra(mb, iv, frame): further parts in the local frame,
    ivy_walls: the ivy of single walls (_stone_ivy_spec), lights: the sill and head of the lights over each floor
    (LIGHTS), top: the wall over the top floor (its height less the lights' sills)."""
    cx, cy, L, W, ang, z0_ = frame_for(dict(b, footprint=rect_fp) if rect_fp else b, front)
    stairs = dict(dict(width=3.6, wl=None, rise=1.3, cheeks=True, lamps=False, terrace=None), **(stairs or {}))
    door = dict(dict(w=2.2, arch='tudor', spring=1.9, style='panel', rec=0.6), **(door or {}))
    z0 = lift_base(z0_ if z0 is None else z0, cx, cy, ang, W / 2 + 3.3, plinth - 0.1, stairs['rise'])
    mb = MeshBuilder('lm_' + name)
    iv = MeshBuilder('lm_' + name + '_ivy')
    mb.xf = iv.xf = local_frame(cx, cy, ang, z0)
    gl = local_ground(mb)
    if stairs['terrace']:
        # (스팀슨관: the road along its front runs on a terrace, a deck over ground pulled down under it -- campus.json
        # stimson_front.  What stands at the front wall's foot stands on the deck)
        tr_, gl0_ = stairs['terrace'], gl

        def gl(lx, ly):
            if -W / 2 - tr_['road'][1] < ly < -W / 2 + 0.5 and abs(lx) < L / 2 + 1.0:
                return max(gl0_(lx, ly), lerp_table(tr_['zr'], lx) - z0)
            return gl0_(lx, ly)
    zd = plinth - 0.1                          # door threshold = top of the entrance porch
    Hw = plinth + floors * fh + top            # wall top
    hz = Hw + W / 2 * pitch                    # ridge
    eave = 0.4
    lights = lights or LIGHTS
    fl = [(plinth + f * fh + lights[min(f, 1)][0], plinth + f * fh + lights[min(f, 1)][1]) for f in range(floors)]
    body = rect(L, W)
    rd = None
    if rear:
        # the back door, in the middle of the back wall (s from its +x end), at the stair's landing half a storey
        # under the ground floor, a riser or two over the yard behind
        P2 = edge_P(body[2], body[3])[0]
        dw, dh = rear['door']
        g = max(gl(*P2(L / 2 + o, 0, 1.0)[:2]) for o in (-dw / 2 - 0.4, 0.0, dw / 2 + 0.4))
        zr0 = min(max(plinth + rear['zd'], g + 0.03), plinth - 0.35)
        rd = (L / 2 - dw / 2, L / 2 + dw / 2, zr0, zr0 + dh, g)
    stone_base(mb, body, plinth, wall, gap=(2, rd[0], rd[1], rd[2]) if rd else None)
    rz = lambda t: math.atan2(t.y, t.x)

    def windows(P, wins, holes, s0=-1e9, s1=1e9):
        """wins: (g0, g1, lights, floor[, ratios, mullion]); adds their openings (and the ivy's) to holes"""
        for w in wins:
            g0, g1, nl, f = w[:4]
            if g1 <= s0 or g0 >= s1:
                continue
            ratios = w[4] if len(w) > 4 else None
            mw = w[5] if len(w) > 5 else 0.2
            light_group(mb, P, g0, g1, fl[f][0], fl[f][1], nl, mw=mw, ratios=ratios)
            if f == 0 and basement:
                basement_windows(mb, P, g0, g1, (g1 - g0) / nl, plinth, gl, wall, ww=0.62, sunk=bool(stairs['terrace']))
            holes.append((g0, g1, fl[f][0], fl[f][1]))

    def profile_wall(P, prof, zb, d=0.0, inner=None, cope=True):
        """A wall face over zb whose top follows prof [(s, z), ...]; inner: the depth of its back face (a parapet),
        cope: a stone coping along the top"""
        for (sa, za), (sb, zb_) in zip(prof, prof[1:]):
            for dd, sg in ((d, 1), (inner, -1)):
                if dd is None:
                    continue
                pts = [P(sa, zb, dd), P(sb, zb, dd)] + [P(s_, z_, dd) for s_, z_ in ((sb, zb_), (sa, za)) if z_ > zb + 1e-4]
                if len(pts) > 2:
                    mb.face(pts if sg > 0 else pts[::-1], wall)
            if cope:
                bar(mb, P, sa, za + 0.05, sb, zb_ + 0.05, 0.14, (inner if inner is not None else -0.3) - 0.04, d + 0.08,
                    'stone_trim')

    def ivy_wall(P, s0, s1, z1, holes, seed, top=None, w=None):
        cover, zmax, mask = _stone_ivy_spec(ivy, ivy_walls, w)
        if cover:
            ivy_patch(iv, P, s0, s1, 0, min(z1, zmax or z1), 5.5, seed, cover=cover, holes=holes, top=top, mask=mask)

    def rear_middle(P, holes, ivh):
        """The middle of the back wall (the 2013 survey's rear elevations, in 안대환 2016): the stair's lights, three
        tall ones at the landing between the floors (and on 아펜젤러관 three low ones under the eaves at the next),
        over the back door; a small window either side of the door under one lintel; steps down to the yard."""
        a, b, zr0, zr1, g = rd
        c, hw = (a + b) / 2, rear['w'] / 2
        for zs, zh in rear['lights']:
            light_group(mb, P, c - hw, c + hw, plinth + zs, plinth + zh, 3)
            holes.append((c - hw, c + hw, plinth + zs, plinth + zh))
        sw, sh = rear['side']
        for s in (a - 0.3 - sw, b + 0.3):
            light_group(mb, P, s, s + sw, zr1 - sh, zr1, 1, depth=0.25)
            holes.append((s, s + sw, max(zr1 - sh, plinth), zr1))
        holes.append((a, b, plinth, zr1))
        ivh.append((c - hw - 0.3, c + hw + 0.3, -1.0, plinth + rear['lights'][-1][1] + 0.3))
        reveal(mb, lambda s, z, d=0.0: P(s, z, d + 0.33), a, b, zr0, zr1, 0.63, 'stone_trim')
        for s0_, s1_ in ((a - 0.2, a - 0.002), (b + 0.002, b + 0.2)):           # the door's stone jambs
            bar(mb, P, (s0_ + s1_) / 2, zr0 - 0.05, (s0_ + s1_) / 2, zr1, s1_ - s0_, 0.0, 0.34, 'stone_trim')
        bar(mb, P, a - 0.45 - sw, zr1 + 0.16, b + 0.45 + sw, zr1 + 0.16, 0.3, 0.0, 0.36, 'stone_trim', ends=True)
        zt = zr1 - 0.42                                     # a boarded door under a transom light
        mb.quad(P(a, zr0, -0.3), P(b, zr0, -0.3), P(b, zt, -0.3), P(a, zt, -0.3), 'wood_dark')
        mb.quad(P(a, zt, -0.3), P(b, zt, -0.3), P(b, zr1, -0.3), P(a, zr1, -0.3), 'glass', panes=(1, 1))
        bar(mb, P, a, zt, b, zt, 0.08, -0.3, -0.24, 'frame_dark')
        for k in range(1, 4):
            s = a + (b - a) * k / 4
            bar(mb, P, s, zr0 + 0.05, s, zt - 0.04, 0.025, -0.3, -0.285, 'frame_dark')
        n = int(math.ceil((zr0 - g - 0.08) / 0.17))
        ang_ = rz(Vector(P(1, 0)) - Vector(P(0, 0)))
        for k in range(n):                                  # (granite steps, each one tread further out)
            zt_, zb_ = zr0 - k * (zr0 - g) / n, g - 0.25
            dd = 0.34 + 0.32 * (k + 1)
            mb.box(P(c, (zt_ + zb_) / 2, dd / 2), (b - a + 0.7, dd, zt_ - zb_), 'stone_step', rotz=ang_, skip=('bottom',))

    # --- the four walls
    hidden = []                                # front spans the porch or the bays stand in front of
    low_porch = bool(porch) and porch.get('top') is not None and porch['top'] < Hw
    if porch and not low_porch:
        hidden.append((porch['s0'], porch['s1']))
    for s0, s1 in (bays or {}).get('at', ()):
        hidden.append((s0, s1))
    for i in range(4):
        P, Le, t, n = edge_P(body[i], body[(i + 1) % 4])
        holes, ivh = [], []
        if Le < W + 0.1:                       # gable ends: two pairs of lights a floor, a coped gable over the roof
            wins = (end_wins or {}).get(i) or [(Le / 2 + a, Le / 2 + b, 2, f) for a, b in ((-4.4, -2.2), (2.2, 4.4))
                                               for f in range(floors)]
            windows(P, wins, holes)
            wall_holes(mb, P, 0, Le, plinth, Hw, wall, holes)
            rl = lambda s, Le=Le: Hw + (Le / 2 - abs(s - Le / 2)) * pitch        # the roof's top over the wall line
            pr = 0.32                                                            # the parapet over the roof
            if (attic or {}).get(i):
                # a single light high in the gable (the attic storey's, or a vent), the gable round it in pieces
                g, aw, za, zb = attic[i]
                a_, b_, za, zb = g - aw / 2, g + aw / 2, Hw + za, Hw + zb
                sl = lambda z: (z - Hw - pr) / pitch                             # where the coping line is at z
                light_group(mb, P, a_, b_, za, zb, 1)
                holes.append((a_, b_, za, zb))
                mb.face([P(0, Hw), P(Le, Hw), P(Le, Hw + pr), P(Le - sl(za), za), P(sl(za), za), P(0, Hw + pr)], wall)
                mb.face([P(sl(za), za), P(a_, za), P(a_, zb), P(sl(zb), zb)], wall)
                mb.face([P(b_, za), P(Le - sl(za), za), P(Le - sl(zb), zb), P(b_, zb)], wall)
                mb.face([P(sl(zb), zb), P(Le - sl(zb), zb), P(Le / 2, hz + pr)], wall)
            else:
                mb.face([P(0, Hw), P(Le, Hw), P(Le, Hw + pr), P(Le / 2, hz + pr), P(0, Hw + pr)], wall)
            mb.quad(P(Le / 2, hz, -0.42), P(0, Hw, -0.42), P(0, Hw + pr, -0.42), P(Le / 2, hz + pr, -0.42), wall)
            mb.quad(P(Le, Hw, -0.42), P(Le / 2, hz, -0.42), P(Le / 2, hz + pr, -0.42), P(Le, Hw + pr, -0.42), wall)
            ce = eave * pitch
            bar(mb, P, -0.45, Hw + pr + 0.07 - 0.45 * pitch, Le / 2, hz + pr + 0.07, 0.2, -0.5, 0.1, 'stone_trim')
            bar(mb, P, Le / 2, hz + pr + 0.07, Le + 0.45, Hw + pr + 0.07 - 0.45 * pitch, 0.2, -0.5, 0.1, 'stone_trim')
            for s in (-0.15, Le + 0.15):       # kneelers at the foot of the copings, over the ends of the eaves
                kb, kt = Hw - ce - 0.1, Hw + pr + 0.12
                mb.box(P(s, (kb + kt) / 2, -0.2), (0.55, 0.5, kt - kb), 'stone_trim', rotz=rz(t))
            ivy_wall(P, 0, Le, hz - 0.4, holes, i, top=lambda s, rl=rl: rl(s) - 0.4, w=(i, Le))
            continue
        front_side = (i == 0)
        if front_side:
            wins = [(g0, g1, nl, f) for k, (g0, g1, nl) in enumerate(groups) for f in range(floors)
                    if not (f == 0 and k == door_group)]
            spans, s = [], 0.0
            for a, b_ in sorted(hidden):
                spans.append((s, a))
                s = b_
            spans.append((s, Le))
            if door_group is not None:         # the door in the front wall itself (아펜젤러관)
                g0, g1, _ = groups[door_group]
                dh, dhole = hall_door(mb, P, (g0 + g1) / 2, zd, door, 3.0, wall)
                holes.append((dh[0], dh[1], -1.0, dh[2]))
                ivh.append(dhole)
        else:
            wins = [(g0, g1, nl, f) for g0, g1, nl in list(groups) + list(back) for f in range(floors)
                    if not (rd and i == 2 and g1 > rd[0] - 0.5 and g0 < rd[1] + 0.5)]
            spans = [(0.0, Le)]
            if rd and i == 2:
                rear_middle(P, holes, ivh)
        for s0, s1 in spans:
            windows(P, wins, holes, s0, s1)
        for s0, s1 in spans:
            wall_holes(mb, P, s0, s1, plinth, Hw, wall, [h for h in holes if h[1] > s0 and h[0] < s1])
            ivy_wall(P, s0, s1, Hw + 0.3, holes + ivh, i * 3 + int(s0), w=(i, Le))
        bar(mb, P, -0.05, Hw - 0.15, Le + 0.05, Hw - 0.15, 0.3, 0.0, 0.12, 'stone_trim', ends=True)   # cornice
    # --- slate roof (gable along L), plain eaves with a gutter
    ze = Hw - eave * pitch
    A, B, C, D = (-L / 2, -W / 2 - eave, ze), (L / 2, -W / 2 - eave, ze), (L / 2, W / 2 + eave, ze), (-L / 2, W / 2 + eave, ze)
    R1, R2 = (-L / 2, 0, hz), (L / 2, 0, hz)
    mb.face([A, B, R2, R1], 'roof_slate')
    mb.face([C, D, R1, R2], 'roof_slate')
    mb.box((0, 0, hz + 0.05), (L, 0.32, 0.16), 'roof_slate', skip=('bottom',))       # ridge tiles
    for sg in (-1, 1):
        mb.box((0, sg * (W / 2 + eave - 0.04), ze - 0.05), (L, 0.08, 0.12), 'roof_slate')      # fascia
        oface(mb, [(-L / 2, sg * W / 2, ze - 0.02), (L / 2, sg * W / 2, ze - 0.02), (L / 2, sg * (W / 2 + eave), ze - 0.02),
                   (-L / 2, sg * (W / 2 + eave), ze - 0.02)], 'stone_trim', (0, 0, -1))         # soffit
    if chimney:
        # 스팀슨관's dressed-stone chimney astride the ridge, left of the porch (reference/스팀슨관_정면_2016.jpg and
        # 스팀슨관_측면_2016.jpg; from the back road its foot meets the ridge, the 2010 / 2011 roadview; 10.5 m from the
        # south end in the 2013 survey's attic plan): a broad base on the ridge, a square shaft, a moulded cap and a
        # low domed top, its top ~3 m over the ridge
        x, y = chimney['at']
        zt_ = hz + chimney['h']
        zb_ = hz - (0.6 + abs(y)) * pitch - 0.15
        z1, z2 = hz + 0.45, zt_ - 0.85
        mb.box((x, y, (zb_ + z1) / 2), (1.2, 1.2, z1 - zb_), 'stone_trim', skip=('bottom',))
        mb.box((x, y, (z1 + z2) / 2), (0.8, 0.8, z2 - z1), 'stone_trim', skip=('bottom', 'top'))
        mb.box((x, y, z2 + 0.06), (0.92, 0.92, 0.12), 'stone_trim', skip=('bottom',))
        mb.box((x, y, z2 + 0.25), (1.05, 1.05, 0.26), 'stone_trim', skip=('bottom',))
        ring = [(0.0, 0.46), (0.17, 0.42), (0.33, 0.3), (0.43, 0.14), (0.48, 0.0)]     # the dome: (rise, radius)
        oc = [(math.cos(math.pi / 8 + math.pi / 4 * k), math.sin(math.pi / 8 + math.pi / 4 * k)) for k in range(8)]
        zd_ = z2 + 0.38
        for (h0_, r0_), (h1_, r1_) in zip(ring, ring[1:]):
            for (c0, s0_), (c1, s1_) in zip(oc, oc[1:] + oc[:1]):
                mb.face([(x + r0_ * c0, y + r0_ * s0_, zd_ + h0_), (x + r0_ * c1, y + r0_ * s1_, zd_ + h0_),
                         (x + r1_ * c1, y + r1_ * s1_, zd_ + h1_), (x + r1_ * c0, y + r1_ * s0_, zd_ + h1_)][:4 if r1_ else 3],
                        'stone_trim', smooth='chimney_dome')
        if chimney.get('sky'):                 # a small skylight on the back slope below it
            sx, sy = chimney['sky']
            zr_ = lambda yy: hz - yy * pitch + 0.06
            mb.face([(sx - 0.35, sy - 0.45, zr_(sy - 0.45)), (sx + 0.35, sy - 0.45, zr_(sy - 0.45)),
                     (sx + 0.35, sy + 0.45, zr_(sy + 0.45)), (sx - 0.35, sy + 0.45, zr_(sy + 0.45))], 'metal_dark')
            mb.face([(sx - 0.28, sy - 0.38, zr_(sy - 0.38) + 0.01), (sx + 0.28, sy - 0.38, zr_(sy - 0.38) + 0.01),
                     (sx + 0.28, sy + 0.38, zr_(sy + 0.38) + 0.01), (sx - 0.28, sy + 0.38, zr_(sy + 0.38) + 0.01)],
                    'glass_reflect')
    y_face = -W / 2
    if porch:
        # 스팀슨관's entrance bay: rubble, the door in an ashlar surround, three lights over it (a wide one between two
        # narrow), a flat parapet ~0.9 m over the eaves with a low rise in the middle of its coping
        # 성암관's: wider and deeper, five lights over the door (its oriel seen from the garden); 교육관's: a narrow
        # bay of pale dressed stone, two storeys, the wall carrying on over it (top under the eaves)
        p0, p1, pp = porch['s0'] - L / 2, porch['s1'] - L / 2, porch['proj']
        pwall = porch.get('wall', wall)
        yf = -W / 2 - pp
        y_face = yf
        ztp = porch['top'] if porch.get('top') is not None else Hw + porch.get('parapet', 0.8)
        zr = (ztp - 0.45) if low_porch else Hw + 0.4                # its flat roof
        y_r = -W / 2 if low_porch else -W / 2 + (zr - Hw) / pitch + 0.05   # where the main roof comes up to it
        stone_base(mb, [(p0, yf), (p1, yf), (p1, -W / 2), (p0, -W / 2)], plinth, wall)
        P, Le, t, n = edge_P((p0, yf), (p1, yf))
        sc = Le / 2
        dh, dhole = hall_door(mb, P, sc, zd, door, pp + 2.4, pwall)
        holes = [(dh[0], dh[1], -1.0, dh[2])]
        ww_, rat = porch['win']
        windows(P, [(sc - ww_ / 2, sc + ww_ / 2, len(rat), 1, rat, 0.18)], holes)
        wall_holes(mb, P, 0, Le, plinth, ztp, pwall, holes)
        mb.quad(P(Le, zr, -0.35), P(0, zr, -0.35), P(0, ztp, -0.35), P(Le, ztp, -0.35), pwall)
        if porch.get('hump', True):
            hump = [(0, ztp), (sc - 1.25, ztp), (sc - 0.75, ztp + 0.2), (sc + 0.75, ztp + 0.2), (sc + 1.25, ztp), (Le, ztp)]
            profile_wall(P, hump[1:5], ztp, inner=-0.35)
            for a_, b_ in ((-0.04, sc - 1.25), (sc + 1.25, Le + 0.04)):
                bar(mb, P, a_, ztp + 0.05, b_, ztp + 0.05, 0.14, -0.39, 0.08, 'stone_trim', ends=True)
        else:
            bar(mb, P, -0.04, ztp + 0.05, Le + 0.04, ztp + 0.05, 0.14, -0.39, 0.08, 'stone_trim', ends=True)
        for s in (0.22, Le - 0.22):                                 # the raised ends of the coping
            bar(mb, P, s - 0.25, ztp + 0.16, s + 0.25, ztp + 0.16, 0.16, -0.39, 0.1, 'stone_trim', ends=True)
        if pwall == wall:
            ivy_wall(P, 0, Le, ztp - 0.15, holes + [dhole], 41, w=('porch', Le))
        for pa, pb, sg in (((p1, yf), (p1, -W / 2), 1), ((p0, -W / 2), (p0, yf), -1)):   # its sides
            P2, Le2, t2, _ = edge_P(pa, pb)
            flat_wall(mb, P2, 0, Le2, plinth, ztp, pwall)
            mb.quad(P2(Le2, zr, -0.35), P2(0, zr, -0.35), P2(0, ztp, -0.35), P2(Le2, ztp, -0.35), pwall)
            bar(mb, P2, -0.04, ztp + 0.05, Le2 + 0.04, ztp + 0.05, 0.14, -0.39, 0.08, 'stone_trim', ends=True)
            if pwall == wall:
                ivy_wall(P2, 0, Le2, ztp - 0.15, [], 43 + sg, w=('porch', Le2))
            if low_porch:
                continue
            xi = (p1 - 0.35) if sg > 0 else (p0 + 0.35)
            xo = p1 if sg > 0 else p0
            oface(mb, [(xi, -W / 2, Hw), (xo, -W / 2, Hw), (xo, -W / 2, ztp), (xi, -W / 2, ztp)], wall, (0, 1, 0))
            oface(mb, [(xi, -W / 2, Hw), (xi, -W / 2, zr), (xi, y_r, zr)], wall, (sg, 0, 0))
        mb.face([(p0 + 0.35, yf + 0.35, zr), (p1 - 0.35, yf + 0.35, zr), (p1 - 0.35, y_r, zr), (p0 + 0.35, y_r, zr)], 'roof_flat')
    for s0, s1 in (bays or {}).get('at', ()):
        # 아펜젤러관's end bays: canted, a pair of lights in front and one in each angled side on both floors, standing
        # through the eaves to a coped parapet that rises in a low curve over the front (reference/아펜젤러관_정면_2016.jpg)
        x0, x1 = s0 - L / 2, s1 - L / 2
        xc, fw, pj = (x0 + x1) / 2, bays['front'], bays['proj']
        ztf, ztw, zr = Hw + 0.8, Hw + 0.45, Hw + 0.3
        y_r = -W / 2 + (zr - Hw) / pitch + 0.05
        Q = [(x0, -W / 2), (xc - fw / 2, -W / 2 - pj), (xc + fw / 2, -W / 2 - pj), (x1, -W / 2)]
        stone_base(mb, Q, plinth, wall)
        for k in range(3):
            P, Le, t, n = edge_P(Q[k], Q[k + 1])
            holes = []
            if k == 1:
                m_ = (Le - 2 * 0.95 - 0.45) / 2
                windows(P, [(m_, Le - m_, 2, f, None, 0.45) for f in (0, 1)], holes)
                prof = [(Le * j / 8, ztf + 0.18 * math.sin(math.pi * j / 8)) for j in range(9)]
            else:
                windows(P, [(Le / 2 - 0.26, Le / 2 + 0.26, 1, f) for f in (0, 1)], holes)
                prof = [(0, ztw), (Le, ztf)] if k == 0 else [(0, ztf), (Le, ztw)]
            zlo = min(z for _, z in prof)
            wall_holes(mb, P, 0, Le, plinth, zlo, wall, holes)
            profile_wall(P, prof, zlo, inner=-0.3)
            mb.quad(P(Le, zr, -0.3), P(0, zr, -0.3), P(0, zlo, -0.3), P(Le, zlo, -0.3), wall)
            ivy_wall(P, 0, Le, ztf, holes, 51 + k + int(x0), w=('bays', Le),
                     top=lambda s, prof=prof: prof[0][1] + (prof[-1][1] - prof[0][1]) * s / max(prof[-1][0], 1e-3) - 0.25)
        inset = offset_poly(Q, -0.3)
        inset[0] = (inset[0][0], y_r)
        inset[3] = (inset[3][0], y_r)
        mb.face([(p[0], p[1], zr) for p in inset], 'roof_flat')
        for xi, xo, sg in ((inset[0][0], x0, -1), (inset[3][0], x1, 1)):
            oface(mb, [(xi, -W / 2, Hw), (xo, -W / 2, Hw), (xo, -W / 2, ztw), (xi, -W / 2, ztw)], wall, (0, 1, 0))
            oface(mb, [(xi, -W / 2, Hw), (xi, -W / 2, zr), (xi, y_r, zr)], wall, (sg, 0, 0))
    if end_bay:
        # 스팀슨관's south end (reference/스팀슨관_측면_2016.jpg, the 2010 roadview, the 2013 survey's plans): a canted
        # bay in the middle of the gable through both floors, two lights in front and one in each angled side, a
        # moulded band over the upper lights and a coped parapet about the height of the eaves, a carved shield on
        # its front; the flat roof behind it runs back to the gable
        eb = end_bay
        sg = 1 if eb['edge'] == 1 else -1
        xw, h0, h1, fw, pj = sg * L / 2, -eb['span'] / 2, eb['span'] / 2, eb['front'] / 2, eb['proj']
        Q = ([(xw, h0), (xw + pj, -fw), (xw + pj, fw), (xw, h1)] if sg > 0 else
             [(xw, h1), (xw - pj, fw), (xw - pj, -fw), (xw, h0)])
        zt, zr, zb = Hw + eb.get('top', 0.1), Hw - 0.45, Hw - 0.8
        stone_base(mb, Q, plinth, wall)
        for k in range(3):
            P, Le, t, n = edge_P(Q[k], Q[k + 1])
            holes = []
            if k == 1:
                m_ = (Le - 2 * eb['light'] - 0.3) / 2
                windows(P, [(m_, Le - m_, 2, f, None, 0.3) for f in range(floors)], holes)
            else:
                windows(P, [(Le / 2 - eb['side'] / 2, Le / 2 + eb['side'] / 2, 1, f) for f in range(floors)], holes)
            wall_holes(mb, P, 0, Le, plinth, zt, wall, holes)
            mb.quad(P(Le, zr, -0.3), P(0, zr, -0.3), P(0, zt, -0.3), P(Le, zt, -0.3), wall)     # (the parapet's inside)
            bar(mb, P, -0.06, zt + 0.06, Le + 0.06, zt + 0.06, 0.16, -0.36, 0.08, 'stone_trim')  # coping
            bar(mb, P, -0.06, zb, Le + 0.06, zb, 0.24, 0.0, 0.12, 'stone_trim')                  # the band
            if k == 1:                                      # the shield
                sh = [(-0.24, -0.05), (0.0, -0.32), (0.24, -0.05), (0.24, 0.28), (-0.24, 0.28)]   # (anticlockwise)
                zc_ = (zb + zt) / 2 + 0.03
                mb.face([P(Le / 2 + u, zc_ + v, 0.07) for u, v in sh], 'stone_trim')
                for p, q in zip(sh, sh[1:] + sh[:1]):
                    mb.quad(P(Le / 2 + q[0], zc_ + q[1], 0.07), P(Le / 2 + p[0], zc_ + p[1], 0.07),
                            P(Le / 2 + p[0], zc_ + p[1], 0.0), P(Le / 2 + q[0], zc_ + q[1], 0.0), 'stone_trim')
            ivy_wall(P, 0, Le, zb, holes, 61 + k, w=('end_bay', Le))
        inset = offset_poly(Q, -0.3)
        inset[0], inset[3] = (xw, inset[0][1]), (xw, inset[3][1])
        mb.face([(p[0], p[1], zr) for p in inset], 'roof_flat')
    # entrance steps: porch, granite flights with a landing, rubble side walls and capped posts
    if stairs.get('side'):                     # a landing before the door and one flight down along the wall
        side_steps(mb, y_face, zd, gl, stairs['side'], (porch['s1'] - porch['s0']) / 2 + 0.4 if porch else stairs['width'] / 2 + 0.6,
                   -W / 2, wall=wall, rec=door['rec'], fw=stairs['width'])
    elif stairs['terrace']:                    # two flights, the road between them (스팀슨관)
        tr_ = stairs['terrace']
        terrace_steps(mb, y_face, zd, stairs['width'], dict(tr_, zr0=tr_['zr0'] - z0, zg0=tr_['zg0'] - z0,
                                                             flights=[dict(f_, zr=f_['zr'] - z0, zg=f_['zg'] - z0) for f_ in tr_['flights']],
                                                             south=dict(tr_['south'], zr=tr_['south']['zr'] - z0, zg=tr_['south']['zg'] - z0)
                                                             if tr_.get('south') else None),
                      -W / 2, wall=wall, rec=door['rec'])
    else:
        hall_steps(mb, y_face, zd, stairs['width'], gl, wall=wall, wl=stairs['wl'], cheeks=stairs['cheeks'],
                   lamps=stairs['lamps'], rec=door['rec'])
    for x0, x1, nl in dormers:
        for sg in (-1, 1):
            shed_dormer(mb, x0, x1, nl, sg, W, hz, pitch)
    if extra:
        extra(mb, iv, dict(L=L, W=W, plinth=plinth, fh=fh, Hw=Hw, hz=hz, pitch=pitch, wall=wall, gl=gl, ivy=ivy, fl=fl))
    mb.z_base = z0
    return [mb, iv]


def shed_dormer(mb, x0, x1, nl, sg, W, hz, pitch, hd=1.15, p2=0.12, inset=0.9):
    """A long shed dormer on the slope facing sg (-1: the front, -y), as on 교육관 (reference/학교연혁_유억겸기념관_옛
    교육관.jpg, two on the front slope; 2003_가을_교육관_서쪽면.jpg, a row on the back): its front set back `inset` from
    the wall line, nl small lights in a dark frame, slate cheeks and a flatter slate roof back up into the main roof."""
    a0 = W / 2 - inset
    zf0 = hz - a0 * pitch                         # the main roof at the dormer's front
    zf1 = zf0 + hd
    am = a0 - hd / (pitch - p2)                   # where the dormer's roof meets the main roof
    zm = hz - am * pitch
    yd, ym = sg * a0, sg * am
    oface(mb, [(x0, yd, zf0 - 0.05), (x1, yd, zf0 - 0.05), (x1, yd, zf1), (x0, yd, zf1)], 'frame_dark', (0, sg, 0))
    lw = (x1 - x0) / nl
    for k in range(nl):
        a, b = x0 + k * lw + lw * 0.16, x0 + (k + 1) * lw - lw * 0.16
        oface(mb, [(a, yd + sg * 0.02, zf0 + 0.22), (b, yd + sg * 0.02, zf0 + 0.22), (b, yd + sg * 0.02, zf1 - 0.2),
                   (a, yd + sg * 0.02, zf1 - 0.2)], 'glass', (0, sg, 0))
        mb.box(((a + b) / 2, yd + sg * 0.04, (zf0 + zf1) / 2 + 0.02), (0.05, 0.04, zf1 - zf0 - 0.42), 'frame_white')
    mb.box(((x0 + x1) / 2, yd + sg * 0.05, zf0 + 0.15), (x1 - x0 + 0.1, 0.1, 0.08), 'stone_trim')     # its sill
    for x, nx in ((x0, -1), (x1, 1)):                                                          # the cheeks
        oface(mb, [(x, yd, zf0 - 0.05), (x, yd, zf1), (x, ym, zm)], 'roof_slate', (nx, 0, 0))
    oface(mb, [(x0 - 0.12, yd + sg * 0.14, zf1 + 0.06), (x1 + 0.12, yd + sg * 0.14, zf1 + 0.06), (x1 + 0.12, ym, zm + 0.03),
               (x0 - 0.12, ym, zm + 0.03)], 'roof_slate', (0, sg * p2, 1))


def gyoyuk_north_flight(mb, iv, f, s0, s1, bd=2.4, fw=2.3, pt=0.35, ld=2.0, T=0.3, maxrise=0.21):
    """교육관's north end: a square stone bay standing out from the middle of the gable, a pointed-arched door
    in its north face a storey up and a plain door under it at the ground; before the upper door a landing, and from
    it a straight granite flight down to the yard, square to the gable (out along +x, the bay's axis), between solid
    parapets of the wall's stone with a pale coping that end at the foot in square capped posts.  The landing and the
    upper flight stand free, the ground running on under them to the lower door; lower down, where its underside
    comes within 1.4 m of the ground, it is walled in down to it.  The west parapet runs on past the foot as a low wall to a lower post.
    reference/2003_가을_연희관앞정원과_교육관_북쪽계단.jpg (from the north-west, above: the flight coming down towards the
    yard, grass and leaves under it, the lower door under the landing), 2003_가을_교육관_서쪽면.jpg (the landing's west
    side flush with the bay's, the lower door straight under the upper one) and the Kakao roadview from the yard
    (Aug. 2008 pano 2381727, June 2026 1212397962: the same flight, its side parapets and the posts at its foot).  It
    had been drawn running east along the gable from a landing beside the bay, over a solid wedge of wall.
    Local frame of stone_hall: the end at x = L/2, s along it from the front corner (y = s - W/2)."""
    L, W, plinth, fh, wall, gl = f['L'], f['W'], f['plinth'], f['fh'], f['wall'], f['gl']
    xe = L / 2
    y0, y1 = s0 - W / 2, s1 - W / 2
    yc = (y0 + y1) / 2
    zl = plinth + fh - 0.1                        # the landing: the first floor's threshold
    zt = plinth + 2 * fh - 0.25                   # the bay's top, under the second floor's lights
    xf, xs = xe + bd, xe + bd + ld                # the bay's north face, the landing's edge (the flight's head)
    ya, yb = yc - fw / 2, yc + fw / 2             # the flight between its parapets
    yA, yB = ya - pt, yb + pt
    gnd_at = lambda x: max(gl(x, yA + (yB - yA) * k / 6) for k in range(7))
    zb = gnd_at(xf + 0.6) - 0.02                  # the ground under the landing, at the lower door
    gnd = min(gl(xf + 0.5, yc), gl(xs + 5.0, yc), zb) - 0.6     # footings
    # the bay, its base opened for the lower door
    dl = 1.1                                      # the lower door
    stone_base(mb, [(xe - 0.2, y0), (xf, y0), (xf, y1), (xe - 0.2, y1)], plinth, wall,
               gap=(1, (y1 - y0) / 2 - dl / 2, (y1 - y0) / 2 + dl / 2, zb))
    faces = (((xf, y0), (xf, y1)), ((xf, y1), (xe, y1)), ((xe, y0), (xf, y0)))
    for k, (pa, pb) in enumerate(faces):
        P, Le, t, n = edge_P(pa, pb)
        holes = []
        if k == 0:                                # the upper door, in the north face
            dw, rw = 1.2, 0.25                     # (its apex and the ring's stay under the bay's top)
            e0, e1 = Le / 2 - dw / 2, Le / 2 + dw / 2
            zs = zl + 1.5
            for (a_, b_) in ((e0 - rw, e0), (e1, e1 + rw)):
                flat_wall(mb, P, a_, b_, zl, zs + 0.2, 'stone_trim', d=0.04)
            arch_fill(mb, lambda s_, z_, d_=0.0: P(s_, z_, d_ + 0.04), e0 - rw, e1 + rw, zs, zs + dw + 0.3, 0.04,
                      'stone_trim', 'pointed', 12)
            arch_fill(mb, P, e0, e1, zs, zs + dw + 0.3, 0.4, 'stone_trim', 'pointed', 12)
            mb.quad(P(e0, zl, -0.4), P(e1, zl, -0.4), P(e1, zs, -0.4), P(e0, zs, -0.4), 'frame_dark')
            pts = [(s_, z_) for s_, z_ in arch_points(e0, e1, zs, 'pointed', 12)]
            mb.face([P(e0, zs, -0.39)] + [P(s_, z_, -0.39) for s_, z_ in pts[1:-1]] + [P(e1, zs, -0.39)], 'glass', panes=(2, 1))
            for s_ in (e0, e1):                   # the reveal's sides
                mb.quad(P(s_, zl, 0), P(s_, zl, -0.4), P(s_, zs, -0.4), P(s_, zs, 0), 'stone_trim')
            holes.append((e0 - rw, e1 + rw, zl, zs + dw + 0.3))
            # the lower door, straight under it in the shade of the landing: a plain opening with a dark leaf
            a_, b_, zh = Le / 2 - dl / 2, Le / 2 + dl / 2, zl - 0.75
            mb.quad(P(a_, zb, -0.3), P(b_, zb, -0.3), P(b_, zh, -0.3), P(a_, zh, -0.3), 'frame_dark')
            reveal(mb, P, a_, b_, zb, zh, 0.3, 'stone_trim')
            holes.append((a_, b_, -2.0, zh))
        wall_holes(mb, P, 0, Le, plinth, zt, wall, holes)
        bar(mb, P, -0.05, zt + 0.12, Le + 0.05, zt + 0.12, 0.24, -0.1, 0.12, 'stone_trim', ends=True)
        if f['ivy']:
            ivy_patch(iv, P, 0, Le, 0, zt, 5.5, 71 + k, cover=f['ivy'] * 0.9, holes=holes)
    # its cap: a low pyramid of slate over a coping
    xc = xe + bd / 2
    hb, hy = bd / 2 + 0.12, (y1 - y0) / 2 + 0.12
    for (p, q) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        mb.face([(xc + p[0] * hb, yc + p[1] * hy, zt + 0.24), (xc + q[0] * hb, yc + q[1] * hy, zt + 0.24),
                 (xc, yc, zt + 1.1)], 'roof_slate')
    # the flight: as many risers as reach the yard at its foot, none over maxrise
    for n in range(4, 40):
        x_end = xs + (n - 1) * T                  # the last nosing; the ground beyond it
        zbot = gnd_at(x_end + 0.5) - 0.03
        if (zl - zbot) / n <= maxrise:
            break
    rise = (zl - zbot) / n
    ts, hp, hs = 0.5, 0.95, 1.4                   # the slab's depth, the parapets over the nosings, the open height
    soffit = lambda x: zl - ts - (x - xs) * rise / T
    x_p = xs + (zl - ts - (zb + hs)) * T / rise   # from here on the flight is walled in down to the ground
    # the landing slab, the treads (each down to the soffit, or to the ground where it is walled in) and the soffit.
    # Their tops and fronts are cut in three across: the bake shades a face from its corners, and a tread's four all
    # stand in the angle of a parapet (blender/bake.py), which left the whole flight dark
    cuts = [ya, ya + 0.45, yb - 0.45, yb]

    def across_(x0, x1, z0, z1, up):
        for y_a, y_b in zip(cuts, cuts[1:]):
            if up:
                mb.quad((x0, y_a, z0), (x1, y_a, z0), (x1, y_b, z0), (x0, y_b, z0), 'stone_step')
            else:
                mb.quad((x1, y_a, z0), (x1, y_b, z0), (x1, y_b, z1), (x1, y_a, z1), 'stone_step')
    # (each riser from the tread below it up: a corner buried in the next tread bakes black)
    for x0, x1 in ((xf, (xf + xs) / 2), ((xf + xs) / 2, xs)):
        across_(x0, x1, zl, zl, True)
        mb.quad((x0, yb, zl - ts), (x1, yb, zl - ts), (x1, ya, zl - ts), (x0, ya, zl - ts), 'stone_step')
    across_(xf, xs, zl - rise, zl, False)
    for k in range(1, n):
        top, xa_ = zl - k * rise, xs + (k - 1) * T
        across_(xa_, xa_ + T, top, top, True)
        across_(xa_, xa_ + T, top - rise, top, False)
    xg = min(x_p, x_end)
    mb.quad((xs, yb, zl - ts), (xg, yb, soffit(xg)), (xg, ya, soffit(xg)), (xs, ya, zl - ts), 'stone_step')
    mb.quad((xg, ya, soffit(xg)), (xg, yb, soffit(xg)), (xg, yb, gnd), (xg, ya, gnd), wall)
    # the parapets, round the landing and down the flight: free over the open ground, then walled to the ground
    xst = [xf, xs] + [xs + (xg - xs) * k / 4 for k in range(1, 5)]
    tops = [zl + hp, zl + hp] + [zl + hp - (x - xs) * rise / T for x in xst[2:]]
    bots = [zl - ts, zl - ts] + [soffit(x) for x in xst[2:]]
    wp = 0.55                                     # the posts at the foot (the parapets stop at their faces)
    x_q = x_end + 0.12 - wp / 2
    for (p0, p1) in ((yA, ya), (yb, yB)):
        profile_wall(mb, p0, p1, xst, tops, bots, wall)
        if x_q > xg:
            xw = [xg, (xg + x_q) / 2, x_q]
            profile_wall(mb, p0, p1, xw, [zl + hp - (x - xs) * rise / T for x in xw], [gnd] * 3, wall)
    for y in ((yA + ya) / 2, (yb + yB) / 2):
        pedestal(mb, x_end + 0.12, y, zbot + rise + hp + 0.3, gnd, wall, w=wp)
    # the west parapet runs on past the foot as a low coped wall to a lower post
    ym = (yb + yB) / 2
    gw = gl(x_end + 1.0, ym) - 0.03
    gx = min(gl(x_end + 0.35 + 0.4 * k, ym) for k in range(6)) - 0.4      # (the yard falls away past the foot)
    xw = [x_end + 0.12 + wp / 2, x_end + 1.2, x_end + 2.1 - 0.25]           # (post face to post face)
    profile_wall(mb, yb + 0.03, yB - 0.03, xw, [gw + 0.75] * 3, [gx] * 3, wall)
    pedestal(mb, x_end + 2.1, ym, gw + 1.0, gx, wall, w=0.5)
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    WALK_FACES.append([W_(xf, ya, zl), W_(xs, ya, zl), W_(xs, yb, zl), W_(xf, yb, zl)])
    WALK_FACES.append([W_(xs, ya, zl), W_(xs + n * T, ya, zbot), W_(xs + n * T, yb, zbot), W_(xs, yb, zl)])
    # (the upper door's reveal, 0.4 m into the bay to its dark leaf: a floor at the threshold, run 0.1 m onto the landing,
    # or the walker's feet drop through the opening to the ground inside the bay, 3.9 m down)
    ym_, dh_ = (y0 + y1) / 2, 0.6
    WALK_FACES.append([W_(xf - 0.42, ym_ - dh_, zl), W_(xf + 0.1, ym_ - dh_, zl), W_(xf + 0.1, ym_ + dh_, zl), W_(xf - 0.42, ym_ + dh_, zl)])
    # the zone over the flight (note_entrance takes flights going down towards -y: this one goes out along +x)
    o = mb.xf @ Vector((xf, yc, 0.0))
    u = (mb.xf.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
    v = (mb.xf.to_3x3() @ Vector((1.0, 0.0, 0.0))).normalized()
    ENTRANCES.append(dict(o=[round(o.x, 2), round(o.y, 2)], u=[round(u.x, 4), round(u.y, 4)], v=[round(v.x, 4), round(v.y, 4)],
                          hw=round((yB - yA) / 2 + 0.6, 2), len=round(x_end + 2.4 - xf, 2)))
    print('교육관 north flight: %d risers of %.3f m, landing %.2f m over the yard, foot %.1f m out of the gable'
          % (n, rise, zl - zbot, x_end - xe))


def seongam():
    """성암관, from reference/학교연혁_성암관.jpg (its front, towards the garden: a wide centre standing forward to a
    parapet over the eaves, the pointed-arched door at the head of a short flight, an oriel over it) and the 2003 photos
    across 연희관 앞 정원 (2003_가을_연희관앞정원과_교육관_북쪽계단.jpg, 2003_봄_교육관에서_본_연희관앞정원과_성암관.jpg:
    two storeys over a half-sunk basement under a long grey-tiled roof, coped gable ends, red ivy).  The OSM outline
    takes in the centre bay (11.3 m wide, 3.6 m out); the hall itself is the 33.3 x 13.2 m block behind it.  Its floor
    puts the porch a short flight over the drive before it (tools/build_campus.py SEONGAM_FLOOR)."""
    b = bld(246156117)
    main = [(116.69, 289.28), (129.55, 286.12), (137.57, 318.39), (124.32, 321.63)]
    front = (-0.97, 0.24)
    L = frame_for(dict(b, footprint=main), front)[2]
    groups = []
    for sc in (2.0, 5.2, 8.4, L - 8.4, L - 5.2, L - 2.0):
        groups.append((sc - 1.0, sc + 1.0, 2))
    return stone_hall('seongam', b, front, groups, ivy=0.7, pitch=0.62, rect_fp=main, z0=CAMPUS.get('seongam_floor'),
                      porch=dict(s0=10.2, s1=21.5, proj=3.6, parapet=1.0, win=(4.8, [1.0] * 5)),
                      back=[(L / 2 - 1.6, L / 2 + 1.6, 3), (L / 2 - 4.8, L / 2 - 3.0, 2), (L / 2 + 3.0, L / 2 + 4.8, 2)],
                      stairs=dict(width=3.2, wl=4.2, rise=0.0 if 'seongam_floor' in CAMPUS else 1.3),
                      door=dict(w=2.0, arch='pointed', spring=1.7, style='panel', rec=0.6))


def gyoyuk():
    """교육관 (지금 유억겸기념관), from reference/학교연혁_유억겸기념관_옛교육관.jpg (its front to the east, over 연희관
    앞 정원: three storeys of paired lights in pale grey rubble, a narrow bay of white dressed stone in the middle with
    the pointed-arched door at the ground and a parapet under the top floor's lights, a slate roof with coped gable
    ends and two long shed dormers) and the 2003 photos: the west side (2003_가을_교육관_서쪽면.jpg) three full storeys
    over the drive and a row of dormers on the back slope, the north end (2003_가을_연희관앞정원과_교육관_북쪽계단.jpg)
    a stone bay with an outside flight up to its first-floor door (gyoyuk_north_flight).  The floor stands at the drive
    to the west and the yard to the north (tools/build_campus.py levels both, GYOYUK_FLOOR)."""
    b = bld(246156111)
    front = (0.97, -0.25)
    L = frame_for(b, front)[2]
    groups = [(sc - 0.95, sc + 0.95, 2) for sc in (2.7, 6.4, 10.1, 13.8, L / 2, L - 13.8, L - 10.1, L - 6.4, L - 2.7)]
    plinth, fh = 0.6, 3.4
    ends = {1: [(2.4, 4.4, 2, 0), (2.4, 4.4, 2, 1), (2.4, 4.4, 2, 2), (7.6, 9.6, 2, 2), (13.1, 15.1, 2, 2)],
            3: [(Le_ + a, Le_ + b_, 2, f_) for Le_ in (8.95,) for a, b_ in ((-5.4, -3.2), (3.2, 5.4)) for f_ in range(3)]}
    # (the roof's pitch: on the 1997 and the leafless 1996 scans, west against east frames, the eaves 65.5 m both sides
    # (the wall top, floor + 11.6 m) and the ridge 68.9 - 69.2 m along its length: 3.6 m over the eaves on a 17.9 m
    # span, 0.41.  It was 0.72, the ridge 2.8 m over the scans': reference/고증/3.5.1 「교육관 지붕」)
    return stone_hall('gyoyuk', b, front, groups, ivy=0.9, fh=fh, wall='stone_rubble_gray', pitch=0.41, floors=3,
                      plinth=plinth, basement=False, z0=GYOYUK_FLOOR, end_wins=ends,
                      porch=dict(s0=L / 2 - 2.2, s1=L / 2 + 2.2, proj=1.3, top=plinth + 2 * fh + 0.35, hump=False,
                                 wall='stone_trim', win=(1.6, [1.0, 1.0])),
                      dormers=[(-13.7, -5.9, 5), (5.9, 13.7, 5)],
                      stairs=dict(width=2.0, wl=3.4, rise=0.5, side=1),
                      door=dict(w=1.7, arch='pointed', spring=1.6, style='panel', rec=0.5),
                      # (the north flight's risers no higher than 0.18 m: the 2003 photo counts 15 - 17 treads down to the
                      # yard, which the 1997 scans have a metre over the floor, tools/gyoyuk97.py.  The bay and the flight
                      # in the middle of the gable, under its one column of lights: the scans of Dec. 1996, July 1997,
                      # Oct. 1998 and May 1999 put the flight's treads there, both courses, its middle 8.9 +- 0.3 m from
                      # the east corner; it had been drawn 5.4 m to the west, s 12.4 - 16.2: reference/고증/3.18)
                      extra=lambda mb, iv, f: gyoyuk_north_flight(mb, iv, f, f['W'] / 2 - 1.9, f['W'] / 2 + 1.9,
                                                                  maxrise=0.18))


GYOYUK_FLOOR = CAMPUS.get('gyoyuk_floor', 51.0)     # 교육관's floor: the drive along its west side and the yard north of it
# (tools/build_campus.py GYOYUK_FLOOR)


def stimson():
    """스팀슨관 (1920), from reference/스팀슨관_정면_2016.jpg (~36.7 px/m along its 32.5 m front): three groups of three
    lights either side of a 5.6 m entrance bay standing 0.9 m forward, 1.15 m of wall between the groups.  The back
    and the ends from reference/스팀슨관_측면_2016.jpg, the Dec. 2010 / Apr. 2011 roadview (panoramas 1016786678 -
    1016786685 on the walk past the front and the ends, 1016786048 - 1016786051 on the road behind) and the 2013
    survey's plans and rear elevation (in 안대환 2016, reference/고증.md 3.5): the back has the front's groups and, in
    the porch's place, the stair's tall lights over the back door; the south end a canted bay in the middle with a
    single light either side on both floors and a vent over the bay, the north end a light in the middle and one
    2.6 m from each corner on the ground floor (two on the upper, the hall's) and a tall narrow light in the gable;
    the chimney astride the ridge 10.5 m from the south end, ~3 m over it."""
    b = bld(246156118)
    L, W = frame_for(b, (1.0, -0.27))[2:4]
    # (reference/고증/3.5.3: the 1997 scans and Kakao's base map have the hall 35.1 m long where OSM's outline, to which the
    # 2016 front photo's widths were scaled, has 32.5 m; the porch's parapet 5.85 m wide in the scans)
    k_ = L / 32.5
    gw, pier, gap, pw = 3.15 * k_, 1.15 * k_, 0.35 * k_, 5.6 * k_
    groups = []
    for sg in (-1, 1):
        for k in range(3):
            a = pw / 2 + gap + k * (gw + pier)
            g = sorted((L / 2 + sg * a, L / 2 + sg * (a + gw)))
            groups.append((g[0], g[1], 3))
    groups.sort()
    one = lambda g, f: (g - 0.5, g + 0.5, 1, f)                    # a single light, 1 m wide
    ends = {1: [one(2.6, 0), one(W / 2, 0), one(W - 2.6, 0), one(2.6, 1), one(W - 2.6, 1)],
            3: [one(g, f) for g in (2.5, W - 2.5) for f in (0, 1)]}
    # the ivy (reference/고증/3.5 「담쟁이 범위」): the front and the porch a mat to the eaves and its parapet (the
    # school's homepage photo grad6.jpg, before 1997-05, from the south-east; a 1996 - 2000 summer photo), the north
    # end covered to its gable (2010); the south end in grad6.jpg: its bay and its east half covered to the coping, the
    # gable's west half bare over a low growth at the west corner (that corner from 2003 - 2016: grad6.jpg has trees
    # before it), the back only up to the ground floor (the Aug. 2008 roadview).  Wall 3 runs from the back (west)
    # corner to the front (east) one
    ivy_walls = {'porch': 1.15, 1: 1.0, 3: dict(cover=1.0, ends=(1.2, W / 2), ends_z=(3.3, None)), 'end_bay': 1.0,
                 2: dict(cover=0.6, zmax=4.3)}
    # (the front: the door's flight, the road on its terrace, the flight down the bank -- tools/build_campus.py ST_FRONT,
    # reference/고증/3.5.3; the floor stays where the level apron had it)
    # (the walls' height: the 2016 front photos (scaled by the gables' kneelers, 35.1 / 35.55 m) have the eaves'
    # edge 8.1 m over the sill, the upper lights' sills and heads 4.3 - 4.4 and 6.7 - 6.85 m over it; the 1996 - 1999
    # scans the eaves' edge at 53.0 m in both halls (reference/고증/3.5.3 「스팀슨관의 방향 · 처마 높이 · 폭」).  The
    # upper storey 0.2 m taller and the wall over its lights 0.4 m more: the eaves 0.8 m higher, the sill kept)
    sf = CAMPUS.get('stimson_front')
    # (the ridge 56.7 m in the scans: on the 13.0 m deep outline the roof's pitch 0.54)
    out = stone_hall('stimson', b, (1.0, -0.27), groups, ivy=1.15, ivy_walls=ivy_walls, fh=3.5, top=1.2, pitch=0.54,
                     porch=dict(s0=L / 2 - pw / 2, s1=L / 2 + pw / 2, proj=0.9, parapet=0.8, win=(2.3, [0.45, 1.0, 0.45])),
                     chimney=dict(at=(-5.8 * k_, 0.0), h=3.0, sky=(-5.8 * k_, 2.3)), end_wins=ends,
                     attic={1: (W / 2, 0.7, 0.4, 1.75), 3: (W / 2, 0.75, 0.35, 1.2)},
                     end_bay=dict(edge=3, span=4.9, front=3.0, proj=0.95, light=0.95, side=0.62, top=0.1),
                     rear=dict(w=3.3, lights=[(3.05, 6.45)], door=(0.95, 2.4), zd=-0.94, side=(0.85, 1.15)),
                     z0=sf['z0'] if sf else None,
                     stairs=dict(width=4.3, wl=4.8, **(dict(terrace=sf, rise=0.0) if sf else {})),
                     door=dict(w=2.2, spring=1.9, style='panel', rec=0.5))
    out += terrace_deck('stimson', sf)
    return out


def terrace_deck(name, sf):
    """the road's terrace and the bank before a hall (tools/build_campus.py TERR deck): ground-coloured walk faces"""
    if not (sf and sf.get('deck')):
        return []
    tk = MeshBuilder('lm_%s_terrace' % name)
    for f in sf['deck']['f']:
        q = [tuple(sf['deck']['v'][i]) for i in f]
        tk.face(q, 'terrain_drape')
        WALK_FACES.append(q)
    return [tk]


def appenzeller():
    """아펜젤러관 (1924), from reference/아펜젤러관_정면_2016.jpg (~40 px/m along its 34.6 m front): five groups of three
    lights 0.6 m apart in the middle, the front door under the middle one; canted bays 4.3 m wide, 2.3 m in from the
    ends.  The back and the ends from the Dec. 2010 roadview (panoramas 1016786661 - 1016786668 and 1016786076,
    reference/아펜젤러관_측면_2016.jpg) and the 2013 survey's plans and rear elevation (in 안대환 2016, reference/고증.md
    3.5): the back has the front's five groups with the stair's lights and the back door in the middle one's place,
    and a group 4 m from each end; each end two lights, three and two on both floors and a tall light in the gable
    (the attic storey's)."""
    b = bld(246156116)
    L, W = frame_for(b, (-1.0, 0.27))[2:4]
    k_ = L / 34.65                             # (the 1997 scans' 35.6 m on OSM's 34.65, as at 스팀슨관)
    gw, pier = 3.2 * k_, 0.6 * k_
    s0 = L / 2 - (5 * gw + 4 * pier) / 2
    groups = [(s0 + k * (gw + pier), s0 + k * (gw + pier) + gw, 3) for k in range(5)]
    at = [(2.3 * k_, 6.6 * k_), (L - 6.6 * k_, L - 2.3 * k_)]
    # (the end walls' groups were read in the roadview with the corners where OSM's 14.49 m outline had them; the scans
    # have the hall 12.9 m deep (reference/고증/3.5.4), so the widths and margins shrink with it)
    kw = W / 14.49
    end = [w for f in (0, 1) for w in ((W / 2 - 5.05 * kw, W / 2 - 2.95 * kw, 2, f), (W / 2 - 1.6 * kw, W / 2 + 1.6 * kw, 3, f),
                                        (W / 2 + 2.95 * kw, W / 2 + 5.05 * kw, 2, f))]
    # the ivy (reference/고증/3.5 「담쟁이 범위」): the front a mat to the eaves and over the bays' parapets, the north
    # end to its gable (the school's homepage photos before 1997-05: grad.jpg from the north-west, sin.jpg from the
    # south-west; a 1996 group photo, 2010, 2016); the south end (1: the +x one) strands up the piers and a band under
    # the upper lights (a 1996 - 2000 autumn photo, the telephone box at its corner; sin.jpg: its west half covered);
    # the back bare but near its north end (the Dec. 2010 roadview)
    ivy_walls = {1: 1.0, 2: dict(cover=0.6, ends=(0.0, 3.5))}
    # (the front: the door's flight, the road on its terrace, the flight down the bank -- tools/build_campus.py TERR,
    # reference/고증/3.5.4; the floor 0.55 m higher than the level apron had it, from the eaves' height in the scans)
    af = CAMPUS.get('appenzeller_front')
    out = stone_hall('appenzeller', b, (-1.0, 0.27), groups, ivy=1.15, door_group=2, ivy_walls=ivy_walls,
                     fh=3.5, top=1.2,     # (the walls' height: as at 스팀슨관)
                     bays=dict(at=at, front=3.0, proj=0.75),
                     back=[(c - gw / 2, c + gw / 2, 3) for c in (4.0, L - 4.0)], end_wins={1: end, 3: end},
                     attic={1: (W / 2, 0.9, 0.4, 2.0), 3: (W / 2, 0.9, 0.4, 2.0)},
                     rear=dict(w=3.2, lights=[(2.55, 4.65), (5.6, 6.5)], door=(0.97, 2.5), zd=-1.08, side=(0.84, 0.65)),
                     z0=af['z0'] if af else None,
                     stairs=dict(width=3.3 if af else 3.8, wl=5.0, **(dict(terrace=af, rise=0.0) if af else {})),
                     door=dict(w=2.2, spring=1.9, style='panel', rec=0.6))
    out += terrace_deck('appenzeller', af)
    return out


def uw_slab(mb, corners, gnd, top, side, walk=False):
    """A solid block standing on the ground: corners [(x, y, z) x 4] of its top, anticlockwise seen from above, straight
    sides down to gnd.  walk: its top is walked on (and the shrubs planted on it stand on it)."""
    corners = list(corners)
    oface(mb, corners, top, (0, 0, 1))
    for a, b in zip(corners, corners[1:] + corners[:1]):
        oface(mb, [(a[0], a[1], gnd), (b[0], b[1], gnd), (b[0], b[1], b[2]), (a[0], a[1], a[2])], side, (b[1] - a[1], a[0] - b[0], 0))
    if walk:
        WALK_FACES.append([tuple(mb.xf @ Vector(c)) for c in corners])


def uw_wall(mb, p0, p1, ztop, gnd, gl, t=0.4, wall='stone_rubble', cap='stone_trim', clear=0.2, n=8):
    """A straight rubble wall t thick from p0 to p1 (x, y), coped with pale stone, its top at ztop(f) (f = 0 .. 1 along
    it) but never less than `clear` over the ground beside it (the 5 m terrain grid can stand a bank above the line
    the wall was drawn to)."""
    p0, p1 = Vector((*p0, 0)), Vector((*p1, 0))
    d = (p1 - p0).normalized()
    o = Vector((-d.y, d.x, 0)) * (t / 2)
    zs = []
    for k in range(n + 1):
        f = k / n
        q = p0.lerp(p1, f)
        zs.append(max(ztop(f), max(gl(*(q + o * 1.6).xy), gl(*(q - o * 1.6).xy), gl(*q.xy)) + clear))
    for k in range(n):
        a, b = p0.lerp(p1, k / n), p0.lerp(p1, (k + 1) / n)
        za, zb = zs[k], zs[k + 1]
        body = [(*(a - o).xy, za - 0.14), (*(b - o).xy, zb - 0.14), (*(b + o).xy, zb - 0.14), (*(a + o).xy, za - 0.14)]
        if (b - a).cross(o).z < 0:
            body = body[::-1]
        uw_slab(mb, body, gnd, wall, wall)
        o2 = o * (1 + 0.1 / t)
        capq = [(*(a - o2).xy, za), (*(b - o2).xy, zb), (*(b + o2).xy, zb), (*(a + o2).xy, za)]
        if (b - a).cross(o).z < 0:
            capq = capq[::-1]
        uw_slab(mb, capq, min(za, zb) - 0.16, cap, cap)


def uw_tablet(mb, cx, cy, cz, slope, hw, hh, th=0.12, tip=14.0):
    """A stone tablet lying on a lawn that rises along +y at `slope` (rad), tipped up a little more (tip degrees)."""
    tilt = slope + math.radians(tip)
    ey, ez = Vector((0, math.cos(tilt), math.sin(tilt))), Vector((0, -math.sin(tilt), math.cos(tilt)))
    C = Vector((cx, cy, cz))
    corner = lambda sx, sy, sz: tuple(C + Vector((sx * hw, 0, 0)) + ey * (sy * hh) + ez * (sz * th))
    for sz in (1, -1):
        oface(mb, [corner(-1, -1, sz), corner(1, -1, sz), corner(1, 1, sz), corner(-1, 1, sz)], 'stone_marker', tuple(ez * sz))
    for (a_, b_) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        q = [corner(a_[0], a_[1], -1), corner(b_[0], b_[1], -1), corner(b_[0], b_[1], 1), corner(a_[0], a_[1], 1)]
        oface(mb, q, 'stone_marker', tuple(Vector((a_[0] + b_[0], 0, 0)) + ey * (a_[1] + b_[1])))


def underwood_steps():
    """백양로 끝 계단 (tools/build_campus.py UW_STEPS; 2003_봄_언더우드관정원_남쪽계단_벚나무.jpg, Kakao roadview 2010 -
    2026): from the 삼거리 at the end of 백양로 up the bank to the square before 언더우드관 정원.  Three tiers of two
    granite flights either side of a lawn strip down the axis -- the broad bed with the crest tablet between the
    lowest, narrower above -- with a deep landing and a shorter one between the tiers and a head landing at the top;
    rubble cheek walls with sloping pale copings either side of every flight, square posts at the outer corners of the
    foot and the head, coped walls along the landings' sides (the grass banks beyond them are the terrain's, their
    clipped shrubs the shrubs list).  Laid out in the steps' frame (x across, east; y up the axis from the foot)."""
    U = CAMPUS.get('underwood_steps')
    if not U or 'tiers' not in U:
        return []
    out = []
    ct = U['cheek']
    for f in U['flights']:
        out.append(garden_flight(dict(f, cheek=0.0), apron=False))      # (the cheeks below, posts only outside)
    for f in U.get('garden', []):          # the short walled flight up into 언더우드관 정원 at its south-west corner
        out.append(garden_flight(f))
    F = U['frame']
    mb = MeshBuilder('lm_uw_steps')
    mb.xf = local_frame(F['o'][0], F['o'][1], math.atan2(F['u'][1], F['u'][0]), 0.0)
    gl = local_ground(mb)
    h0, top, tr, rs = U['h0'], U['top'], U['tread'], U['rise']
    gnd = h0 - 1.6
    T = U['tiers']
    hc = 0.55                                            # (the copings' height over the nosings)
    for k, t in enumerate(T):
        v0, v1, z0, z1, sw = t['v0'], t['v1'], t['z0'], t['z1'], t['strip']
        prof = [(v1 + 0.65, z1 + hc), (v1, z1 + hc), (v0 + 0.05, z0 + rs + hc - 0.05), (v0 - 0.25, z0 + hc - 0.05)]
        for sg in (-1, 1):
            for x0, x1, wm in ((sw, sw + ct, 'stone_trim'), (t['outer'] - ct, t['outer'], 'stone_rubble')):
                a_, b_ = sorted((sg * x0, sg * x1))
                sloped_wall(mb, a_, b_, prof, gnd, wm)              # (pale granite beside the strip)
            if k == 0:
                pedestal(mb, sg * (t['outer'] - ct / 2), v0 - 0.15, z0 + hc + 0.3, gnd, 'stone_rubble', w=ct + 0.25)
        # the lawn strip between the inner cheeks, rising with the flights, a tablet on it (the crest on the lowest)
        uw_block(mb, [(-sw, v0 - 0.2, z0 + 0.14), (sw, v0 - 0.2, z0 + 0.14), (sw, v1 + 0.6, z1 + 0.15), (-sw, v1 + 0.6, z1 + 0.15)],
                 gnd, 'grass', 'stone_trim', walk=True)
        sl = math.atan2(z1 - z0 + 0.01, v1 - v0 + 0.8)
        f_ = 0.42
        hw_, hh_ = (0.5, 0.6) if k == 0 else (0.28, 0.38)
        if sw > hw_ + 0.08:
            uw_tablet(mb, 0.0, v0 - 0.2 + (v1 - v0 + 0.8) * f_, z0 + 0.14 + (z1 - z0 + 0.01) * f_ + 0.1, sl, hw_, hh_)
    # the landings: granite, the strip carried on across them as a lawn bed that narrows to the next tier's, coped
    # walls along their outer sides against the banks
    for k, L in enumerate(U['landings']):
        v0, v1, z, ou = L['v0'], L['v1'], L['z'], L['outer']
        zs = z + 0.01                                      # (over the flights' own head landings, not level with them)
        uw_block(mb, [(-ou, v0, zs), (ou, v0, zs), (ou, v1, zs), (-ou, v1, zs)], gnd, 'stone_step', 'stone_rubble', walk=True)
        s0, s1 = L['strip']
        uw_block(mb, [(-s0, v0 + 0.6, z + 0.15), (s0, v0 + 0.6, z + 0.15), (s1, v1, z + 0.15), (-s1, v1, z + 0.15)],
                 gnd, 'grass', 'stone_trim', walk=True)
        last = k == len(U['landings']) - 1
        for sg in (-1, 1):
            uw_wall(mb, (sg * (ou + 0.2), v0 - 0.3), (sg * (ou + 0.2), v1 - (0.0 if last else 0.3)), lambda f: z + 0.5, gnd, gl, t=0.4)
            if last:
                pedestal(mb, sg * (ou + 0.2), v1 - 0.2, z + 0.95, gnd, 'stone_rubble', w=0.6)
        if last:
            uw_tablet(mb, 0.0, (v0 + v1) / 2 + 0.3, z + 0.3, 0.0, 0.26, 0.36, tip=24.0)
    out.append(mb)
    return out


# ============================================================================= 용재관 (demolished)
def yongjae():
    """용재관 (1957 - 2013), white painted concrete, from reference/용재관.jpg (April, 1990s, from 언더우드관 over the
    Underwood statue: the tower's fin face running off to the right, its north side to the lens, the wing on the left
    with the canopy at its foot), the mid-1950s photo of the first library building (slc.bc.ca/yonsei: the fin face
    square on, the V reliefs of its crown, the wing's groups of three tall lights, the gabled block behind, the lower
    hipped block beyond the tower) and the 1994 / 1997 aerial photos (the tower over the south block's roof).
    - the stair tower, six storeys: on its fin face (to 백양로) two narrow bays of steel windows, one a floor for
      five floors over a sunk panel, each between two slim fins, broad blank bays either side, the top floor a
      blank crown with a pointed arch in each window bay, a thin roof slab standing out all round, a penthouse and a
      mast; on its north and south sides two columns of small windows near the fin face, two a floor (the south
      side's all the way down, and east of them the stair's tall light between two fins over a door)
    - the north wing, three storeys under a dark hipped roof, 2.0 m back from the fin face: four bays of three tall
      lights between pilasters on its 백양로 front, a chimney box over its north end
    - the entrance in the corner: a one-storey porch with the notice board on its 백양로 side and the glass doors on
      its north side, under a flat canopy on one slim post, air-conditioner units on top; a flight down the bank
    - behind (the 1997 aerial photos): a three-storey block east of the tower along the south under a pale hipped
      roof, a three-storey link between them, and across a courtyard behind the wing a five-storey gabled block.
      Footprints, floor and ground: tools/build_campus.py YONGJAE."""
    parts = {b['id']: b for b in CAMPUS['buildings'] if b['name'] == '용재관'}
    f = parts[990001]['frame']
    (ox, oy), a = f['o'], f['ang']
    ca, sa = math.cos(a), math.sin(a)
    U = lambda u, v, z: (ox + u * ca - v * sa, oy + u * sa + v * ca, z)
    z0 = parts[990001]['base']
    fh = parts[990001]['height'] / parts[990001]['levels']
    st = dict(generic.STYLE['white'], bay=3.4)
    rnd = random.Random(1997)
    Wm = 'plaster_white'
    out = []

    def plane(ua, va, ub, vb):
        """The wall plane along (ua, va) -> (ub, vb) of a counter-clockwise outline: P(s, z, d), d outwards."""
        L = math.hypot(ub - ua, vb - va)
        tu, tv = (ub - ua) / L, (vb - va) / L
        return (lambda s, z, d=0.0: U(ua + tu * s + tv * d, va + tv * s - tu * d, z)), L

    def outline(uv):
        u0, u1, v0, v1 = uv
        return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]

    def world2(uv):
        return [U(u, v, 0)[:2] for u, v in outline(uv)]

    def box(mb, u, v, z, su, sv, sz, mat, **kw):
        mb.box(U(u, v, z), (su, sv, sz), mat, rotz=a, **kw)

    def window(mb, P, w0, w1, zs, zh, d, cols, rows, sill=True):
        """A steel-framed window [w0, w1] x [zs, zh] in the wall P (its hole already left), d deep."""
        reveal(mb, P, w0, w1, zs, zh, d, Wm)
        glazing(mb, P, w0, w1, zs, zh, -d, cols, rows, 'frame_dark', fw=0.045)
        if sill:
            bar(mb, P, w0 - 0.08, zs - 0.05, w1 + 0.08, zs - 0.05, 0.1, -0.02, 0.1, Wm, ends=True)

    def simple_walls(mb, uv, nfl, z1, skip=()):
        pts = world2(uv)
        for i in range(4):
            if i not in skip:
                generic.wall_edge(mb, pts[i], pts[(i + 1) % 4], z0, z1, nfl, fh, st, rnd)

    # ------------------------------------------------------------------ the stair tower
    T = parts[990001]['frame']['uv']
    u0, u1, v0, v1 = T
    mb = MeshBuilder('lm_yongjae_tower')
    zr = z0 + 6 * fh                    # roof
    zp = zr + 0.85                      # top of the walls, under the roof slab
    Pw, Lw = plane(u0, v1, u0, v0)      # the fin face, s from its north corner
    Pn, Ln = plane(u1, v1, u0, v1)      # north side, s from the east
    Ps, Ls = plane(u0, v0, u1, v0)      # south side, s from the fin face
    Pe, Le = plane(u1, v0, u1, v1)
    for P, L in ((Pw, Lw), (Pn, Ln), (Ps, Ls), (Pe, Le)):
        flat_wall(mb, P, 0, L, z0 - 4.0, z0, 'concrete_dark')
    # The windows' storeys (reference/고증/3.13 「탑의 창」: the school site's two photos of 1996, edu.jpg from the
    # west and edu2.jpg from the yard before 대강당, the 1990s telephoto and the 2004 close views): 3.7 m apart, the
    # lowest window's sill a hand over the plinth's band, the fifth's head 1.3 storeys under the roof slab.
    tp = 3.7
    # fin face: blank bay | fin, window, fin | fin, window, fin | blank bay: four slim fins, the middle two 0.64 apart,
    # the window bays 0.1 back, each window filling its bay between the fins
    fins, rec = (2.8, 4.88, 5.52, 7.6), 0.1
    flat_wall(mb, Pw, 0.0, fins[0], z0, zp, Wm)
    flat_wall(mb, Pw, fins[3], Lw, z0, zp, Wm)
    Pr = lambda s, z, d=0.0: Pw(s, z, d - rec)
    flat_wall(mb, Pr, fins[1], fins[2], z0, zp, Wm)
    zc = z0 + 4 * tp + 2.8                                     # the crown, over the fifth window's head

    def crown(P, b0, b1):
        """the blank crown of a window bay: a pointed arch in relief, its foot on the fins"""
        bc = (b0 + b1) / 2
        flat_wall(mb, P, b0, b1, zc, zp, Wm)
        for sg in (-1, 1):
            bar(mb, P, bc + sg * (b1 - b0) / 2, zp - 2.15, bc, zp - 1.4, 0.1, 0.0, 0.06, Wm, ends=True)

    for b0, b1 in ((fins[0], fins[1]), (fins[2], fins[3])):
        bc = (b0 + b1) / 2
        w0, w1 = bc - 0.8, bc + 0.8
        wins = [(w0, w1, z0 + k * tp + 0.85, z0 + k * tp + 2.8) for k in range(5)]
        panels = [(w0, w1, zh + 0.25, zs - 0.2) for (_, _, _, zh), (_, _, zs, _) in zip(wins, wins[1:])]
        wall_holes(mb, Pr, b0, b1, z0, zc, Wm, wins + panels)
        for (_, _, zs, zh) in wins:
            window(mb, Pr, w0, w1, zs, zh, 0.15, 3, 4)
        for (_, _, za, zb) in panels:                          # the sunk panel under each window above
            reveal(mb, Pr, w0, w1, za, zb, 0.06, Wm)
            flat_wall(mb, Pr, w0, w1, za, zb, Wm, d=-0.06)
        crown(Pr, b0, b1)
    for sa_, sb_ in ((0.0, fins[0]), (fins[3], Lw)):           # the blank bays' plinth: rough-cut stone, a pale band
        flat_wall(mb, Pw, sa_, sb_, z0, z0 + 0.6, 'stone_ashlar', d=0.05)
        bar(mb, Pw, sa_, z0 + 0.65, sb_, z0 + 0.65, 0.1, 0.0, 0.07, 'stone_trim', ends=True)
    for s in fins:                                             # slim fins, the whole height, 0.28 proud of the wall
        bar(mb, Pw, s, z0, s, zp - 0.02, 0.22, -rec, 0.28, Wm, ends=True)
    # north and south sides: two columns of small windows near the fin face, two a floor, the upper one's head 0.2 over
    # the fin face's windows'.  On the north side they are seen over the wing's roof (under it the wing and the
    # porch stand against the wall); on the south side, open to the yard before 대강당, they go down all six storeys
    small = lambda k: ((z0 + k * tp + 0.8, z0 + k * tp + 1.55), (z0 + k * tp + 2.25, z0 + k * tp + 3.0))
    # the south side's stair light, east of them: one more window bay between two fins, glass from over the door at its
    # foot to the fifth window's head, a band of wall at each storey, the same pointed arch on its crown; a flat canopy
    # over the door
    sf0, sf1 = 6.5, 8.58
    g0, g1 = (sf0 + sf1) / 2 - 0.8, (sf0 + sf1) / 2 + 0.8
    Psr = lambda s, z, d=0.0: Ps(s, z, d - rec)
    for P, L, cols, floors in ((Pn, Ln, (Ln - 4.05, Ln - 2.5), range(3, 6)), (Ps, Ls, (2.5, 4.05), range(6))):
        holes = []
        for k in floors:
            for sc in cols:
                for za, zb in small(k):
                    holes.append((sc - 0.4, sc + 0.4, za, zb))
        if P is Ps:                                            # (a strip of its own by the fin: the fin's baked
            wall_holes(mb, P, 0.0, sf0 - 0.7, z0, zp, Wm, holes)   # shade stays in it, not smeared along the storeys)
            flat_wall(mb, P, sf0 - 0.7, sf0, z0, zp, Wm)
            flat_wall(mb, P, sf1, L, z0, zp, Wm)
        else:
            wall_holes(mb, P, 0.0, L, z0, zp, Wm, holes)
        for (w0, w1, za, zb) in holes:
            window(mb, P, w0, w1, za, zb, 0.16, 2, 2)
    lights = [(g0, g1, z0 + 2.55, z0 + tp + 0.3)]
    lights += [(g0, g1, z0 + k * tp + 0.65, z0 + (k + 1) * tp + 0.3) for k in (1, 2, 3)]
    lights += [(g0, g1, z0 + 4 * tp + 0.65, zc)]
    door = (g0 + 0.05, g1 - 0.05, z0, z0 + 2.1)
    wall_holes(mb, Psr, sf0, sf1, z0, zc, Wm, lights + [door])
    for (a_, b_, za, zb) in lights:
        reveal(mb, Psr, a_, b_, za, zb, 0.14, Wm)
        glazing(mb, Psr, a_, b_, za, zb, -0.14, 3, max(2, round((zb - za) / 0.85)), 'frame_dark', glass='glass_reflect',
                fw=0.045)
    reveal(mb, Psr, door[0], door[1], door[2], door[3], 0.14, Wm)
    glazing(mb, Psr, door[0], door[1], door[2], door[3], -0.14, 2, 1, 'frame_dark', glass='glass_door', fw=0.06)
    crown(Psr, sf0, sf1)
    for s in (sf0, sf1):
        bar(mb, Ps, s, z0, s, zp - 0.02, 0.22, -rec, 0.28, Wm, ends=True)
    box(mb, u0 + (sf0 + sf1) / 2, v0 - 0.65, z0 + 2.35, 3.0, 1.3, 0.2, Wm, mats={'top': 'roof_flat'})
    bar(mb, Pn, Ln - 1.4, z0 + 3.7, Ln - 1.4, zp - 0.1, 0.11, 0.06, 0.17, 'metal_dark', ends=True)    # downpipe
    flat_wall(mb, Pe, 0.0, Le, z0, zp, Wm)
    # the roof slab standing out 0.35 all round, a penthouse with its own slab towards the back, a mast
    um, vm = (u0 + u1) / 2, (v0 + v1) / 2
    box(mb, um, vm, zp + 0.13, u1 - u0 + 0.7, v1 - v0 + 0.7, 0.26, Wm, mats={'top': 'roof_flat'})
    pu0, pu1, pv0, pv1 = u1 - 5.2, u1 - 0.4, v0 + 3.0, v0 + 9.0
    box(mb, (pu0 + pu1) / 2, (pv0 + pv1) / 2, zp + 0.26 + 1.4, pu1 - pu0, pv1 - pv0, 2.8, Wm, skip=('bottom',))
    box(mb, (pu0 + pu1) / 2, (pv0 + pv1) / 2, zp + 0.26 + 2.9, pu1 - pu0 + 0.4, pv1 - pv0 + 0.4, 0.2, Wm,
        mats={'top': 'roof_flat'})
    box(mb, pu0 - 0.03, (pv0 + pv1) / 2, zp + 0.26 + 1.05, 0.06, 0.95, 2.1, 'frame_dark')            # its door
    mc = U(u0 + 3.0, vm, 0)
    mb.cylinder(mc[:2], 0.05, zp + 0.26, zp + 6.8, 'metal_dark', seg=6)              # a plain mast
    out.append(mb)

    # ------------------------------------------------------------------ the north wing
    Wg = parts[990002]['frame']['uv']
    wu0, wu1, wv0, wv1 = Wg
    mb = MeshBuilder('lm_yongjae_wing')
    zt = z0 + 3 * fh
    Pf, Lf = plane(wu0, wv1, wu0, wv0)  # its front to 백양로, s from the north end
    Pt, Lt = plane(wu1, wv1, wu0, wv1)  # the north end
    flat_wall(mb, Pf, 0, Lf, z0 - 4.0, z0, 'concrete_dark')
    flat_wall(mb, Pt, 0, Lt, z0 - 4.0, z0, 'concrete_dark')

    def lights3(P, s0, s1, nfl, z1):
        """Groups of three tall lights in the bays [s0, s1] of a front, a pilaster at each bay end."""
        lw, pier = 1.1, 0.32
        holes = []
        for k in range(nfl):
            zf = z0 + k * fh
            sc = (s0 + s1) / 2
            g0 = sc - (3 * lw + 2 * pier) / 2
            for j in range(3):
                holes.append((g0 + j * (lw + pier), g0 + j * (lw + pier) + lw, zf + 0.85, zf + 3.25))
        wall_holes(mb, P, s0, s1, z0, z1, Wm, holes)
        for (w0, w1, za, zb) in holes:
            window(mb, P, w0, w1, za, zb, 0.18, 2, 4)
    nb = 4
    bw = Lf / nb
    for k in range(nb):
        lights3(Pf, k * bw, (k + 1) * bw, 3, zt)
    for k in range(nb + 1):
        bar(mb, Pf, k * bw, z0, k * bw, zt - 0.05, 0.45, 0.0, 0.12, Wm, ends=True)
    # plinth: rough-cut stone under a pale band (reference/동문_이중윤/2004-09_용재관_날개_기단과_지하_창.jpg)
    for P_, L_ in ((Pf, Lf), (Pt, Lt)):
        flat_wall(mb, P_, 0, L_, z0, z0 + 0.6, 'stone_ashlar', d=0.05)
        mb.quad(P_(0, z0 + 0.6, 0.0), P_(0, z0 + 0.6, 0.05), P_(L_, z0 + 0.6, 0.05), P_(L_, z0 + 0.6, 0.0), 'stone_trim')
        bar(mb, P_, 0.0, z0 + 0.65, L_, z0 + 0.65, 0.1, 0.0, 0.07, 'stone_trim', ends=True)
    lights3(Pt, 0.0, Lt, 3, zt)
    for s in (0.0, Lt):
        bar(mb, Pt, s, z0, s, zt - 0.05, 0.45, 0.0, 0.12, Wm, ends=True)
    pts = world2(Wg)
    generic.wall_edge(mb, pts[1], pts[2], z0, zt, 3, fh, st, rnd)                  # the east side (mostly behind)
    cx, cy = U((wu0 + wu1) / 2, (wv0 + wv1) / 2, 0)[:2]
    generic.hip_roof(mb, cx, cy, wv1 - wv0, wu1 - wu0, a + math.pi / 2, zt, 'roof_slate', pitch=0.45, over=0.6)
    box(mb, (wu0 + wu1) / 2, wv1 - 2.2, zt + 2.6, 2.2, 1.6, 5.2, Wm, mats={'top': 'concrete'})    # chimney box
    out.append(mb)

    # ------------------------------------------------------------------ the entrance porch and its canopy
    Pq = parts[990006]['frame']['uv']
    qu0, qu1, qv0, qv1 = Pq
    mb = MeshBuilder('lm_yongjae_porch')
    zq = z0 + 3.4
    Pqw, Lqw = plane(qu0, qv1, qu0, qv0)           # its 백양로 side: the notice board
    Pqn, Lqn = plane(qu1, qv1, qu0, qv1)           # north side: the doors
    flat_wall(mb, Pqw, 0, Lqw, z0 - 4.0, zq, Wm)
    flat_wall(mb, Pqw, 0, Lqw, z0, z0 + 0.4, 'concrete', d=0.03)
    nb0, nb1 = 0.6, Lqw - 0.5                       # the board: green steel frame, posters
    flat_wall(mb, Pqw, nb0, nb1, z0 + 0.95, z0 + 2.35, 'metal_green', d=0.06)
    for k, (s0_, s1_) in enumerate(((nb0 + 0.1, nb0 + 1.3), (nb0 + 1.4, nb0 + 2.6), (nb0 + 2.7, nb1 - 0.1))):
        if s1_ - s0_ > 0.4:
            mb.face([Pqw(s0_, z0 + 1.05, 0.07), Pqw(s1_, z0 + 1.05, 0.07), Pqw(s1_, z0 + 2.25, 0.07), Pqw(s0_, z0 + 2.25, 0.07)],
                    'notice_posters', uvs=[(k / 3, 0), ((k + 1) / 3, 0), ((k + 1) / 3, 1), (k / 3, 1)])
    d0, d1 = 0.5, min(Lqn - 0.3, 0.5 + 2.4)        # the doors: four leaves of glass under a transom
    wall_holes(mb, Pqn, 0, Lqn, z0 - 4.0, zq, Wm, [(d0, d1, z0, z0 + 2.7)])
    reveal(mb, Pqn, d0, d1, z0, z0 + 2.7, 0.25, Wm)
    glazing(mb, Pqn, d0, d1, z0, z0 + 2.7, -0.25, 4, 2, 'frame_dark', fw=0.05, transom=z0 + 2.15)
    # the canopy: a flat slab over the porch and on out over the doors and the walk, one slim post at its corner
    cu0, cu1, cv0, cv1 = qu0 - 0.9, qu1, qv0, qv1 + 4.5
    box(mb, (cu0 + cu1) / 2, (cv0 + cv1) / 2, zq + 0.24, cu1 - cu0, cv1 - cv0, 0.48, Wm, mats={'top': 'roof_flat'})
    box(mb, cu0 + 0.45, cv1 - 0.45, z0 + zq / 2 - z0 / 2, 0.6, 0.6, zq - z0, Wm)          # (a stout square post: 2004)
    box(mb, cu0 + 0.45, cv1 - 0.45, z0 + 0.09, 0.62, 0.62, 0.18, 'frame_dark', skip=('bottom',))   # black skirting
    for P_, L_ in ((Pqw, Lqw), (Pqn, Lqn)):
        flat_wall(mb, P_, 0, L_, z0, z0 + 0.18, 'frame_dark', d=0.035)
    for k, (uu, vv) in enumerate(((qu0 + 0.9, qv0 + 1.6), (qu0 + 0.9, qv0 + 2.7), (qu0 + 1.4, qv1 + 1.0))):
        box(mb, uu, vv, zq + 0.48 + 0.32, 0.36, 0.9, 0.64, 'plaster_white')                # air conditioners
        box(mb, uu - 0.19, vv, zq + 0.48 + 0.32, 0.02, 0.5, 0.5, 'metal_dark')
    out.append(mb)

    # ------------------------------------------------------------------ the blocks behind
    E = parts[990003]['frame']['uv']
    mb = MeshBuilder('lm_yongjae_east')
    eu0, eu1, ev0, ev1 = E
    ze = z0 + 5 * fh
    # The book stacks (reference/동문_이중윤/2004-09_용재관_맞배_동_북쪽_면과_바깥_계단.jpg · 2004_용재관_맞배_동_박공.jpg,
    # and the July 1997 scans 26/15 · 27/16, reference/고증/3.13 「맞배 동」): three tiers of two stack levels, not five
    # floors of rooms.  A low gable between end walls that stand a hand over the roof; narrow lights in tall sunk
    # panels on the long sides; on the north end three bays west of the middle (grilles, tall lights, lights over a
    # small square one), two slits under the peak, and the outside stair on its two concrete piers.
    TIER, pitch, over = 5.8, 0.32, 0.5
    um_, h_ = (eu0 + eu1) / 2, (eu1 - eu0) / 2 * pitch
    zre, zeo = ze + h_, ze - over * pitch
    PEw, LEw = plane(eu0, ev1, eu0, ev0)            # west side, s from the north end
    PEe, LEe = plane(eu1, ev0, eu1, ev1)            # east side, s from the south end
    PEn, LEn = plane(eu1, ev1, eu0, ev1)            # north end, s from its east corner
    PEs, LEs = plane(eu0, ev0, eu1, ev0)            # south end, s from its west corner
    for P, L in ((PEw, LEw), (PEe, LEe), (PEn, LEn), (PEs, LEs)):
        flat_wall(mb, P, 0, L, z0 - 4.0, z0, 'concrete_dark')
    tz = lambda k: z0 + 0.2 + k * TIER

    def slot(P, sc, za, zb, glass):
        """a sunk panel 0.9 wide, the narrow light(s) glass = [(za, zb), ...] at its left edge, a sill under it"""
        reveal(mb, P, sc - 0.45, sc + 0.45, za, zb, 0.22, Wm)
        flat_wall(mb, P, sc - 0.45, sc + 0.45, za, zb, Wm, d=-0.22)
        for ga, gb in glass:
            glazing(mb, P, sc - 0.41, sc - 0.03, ga, gb, -0.2, 1, max(1, round((gb - ga) / 0.9)), 'frame_dark', fw=0.04)
        bar(mb, P, sc - 0.5, za - 0.05, sc + 0.5, za - 0.05, 0.1, -0.02, 0.1, Wm, ends=True)

    def grille(P, a, b, za, zb):
        """a light behind a steel lattice"""
        reveal(mb, P, a, b, za, zb, 0.18, Wm)
        glazing(mb, P, a, b, za, zb, -0.18, 2, max(2, round((zb - za) / 0.35)), 'metal_dark', fw=0.03)

    # (the long sides: fourteen bays 1.2 m apart down the middle of each, the 1996 - 1999 scans unfolded on the walls'
    # planes, reference/고증/3.13 「맞배 동의 네 면」; the east side one tall narrow light a tier, 1.9 - 4.9 m over its foot)
    nbay, pbay = 14, 1.2
    for P, L, panels in ((PEw, LEw, True), (PEe, LEe, False)):
        cs = [L / 2 + (k - (nbay - 1) / 2) * pbay for k in range(nbay)]
        holes = []
        for sc in cs:
            if panels:
                holes += [(sc - 0.3, sc + 0.3, tz(0) + 0.8, tz(0) + 2.9), (sc - 0.3, sc + 0.3, tz(0) + 3.7, tz(0) + 5.1)]
            else:
                holes.append((sc - 0.25, sc + 0.25, tz(0) + 1.9, tz(0) + 4.9))
            for k in (1, 2):
                if panels:
                    holes.append((sc - 0.45, sc + 0.45, tz(k) + 0.6, tz(k) + 5.4))
                else:
                    holes.append((sc - 0.25, sc + 0.25, tz(k) + 1.9, tz(k) + 4.9))
        wall_holes(mb, P, 0.0, L, z0, ze, Wm, holes)
        for (a_, b_, za, zb) in holes:
            if b_ - a_ > 0.8:
                slot(P, (a_ + b_) / 2, za, zb, [(zb - 2.3, zb - 0.12)])
            elif za < tz(1):
                grille(P, a_, b_, za, zb)
            else:
                window(mb, P, a_, b_, za, zb, 0.18, 1, 2)
        # the eaves: a white soffit, a dark gutter, two downpipes
        mb.quad(P(0, ze, 0), P(L, ze, 0), P(L, zeo, over), P(0, zeo, over), 'plaster_white')
        bar(mb, P, 0.0, zeo + 0.02, L, zeo + 0.02, 0.14, over - 0.02, over + 0.12, 'metal_dark', ends=True)
        for sd in (L / 2 - 3.6, L / 2 + 3.6):                   # (the scans: two downpipes on each side, between bays)
            bar(mb, P, sd, z0 + 0.3, sd, zeo - 0.05, 0.11, 0.06, 0.17, 'metal_dark', ends=True)
    mb.face([U(eu0 - over, ev0, zeo), U(um_, ev0, zre), U(um_, ev1, zre), U(eu0 - over, ev1, zeo)], 'roof_slate')
    mb.face([U(eu1 + over, ev1, zeo), U(um_, ev1, zre), U(um_, ev0, zre), U(eu1 + over, ev0, zeo)], 'roof_slate')
    # the end walls: up to the roof and 0.35 over it, a thin coping along the slopes, short kneelers over the eaves
    PAR = 0.35
    for P, L in ((PEn, LEn), (PEs, LEs)):
        top = lambda s: ze + PAR + (L / 2 - abs(s - L / 2)) * pitch
        # both ends: three narrow bays either side of the middle, 3.05, 4.25 and 5.5 m out, and a light in the middle (on
        # the north end the stair's doors), three tiers of them (the 1996 - 1999 scans unfolded on the ends' planes,
        # reference/고증/3.13 「맞배 동의 네 면」); on the north end the bays west of the middle as the 2004 photos have them
        # (grilles, tall lights, lights over a small square one)
        west = [L / 2 + o_ for o_ in (3.05, 4.25, 5.5)]
        east = [L / 2 - o_ for o_ in (3.05, 4.25, 5.5)]
        cols = west + east + ([] if P is PEn else [L / 2])
        holes = [(bc - 0.4, bc + 0.4, tz(0) + 0.8, tz(0) + 4.7) for bc in cols]
        holes += [(bc - 0.4, bc + 0.4, tz(1) + 0.6, tz(1) + 5.0) for bc in cols]
        holes += [(bc - 0.4, bc + 0.4, tz(2) + 0.5, tz(2) + 4.9) for bc in cols if not (P is PEn and bc in west[1:])]
        if P is PEn:
            holes += [(bc - 0.45, bc + 0.45, tz(2) + 0.5, tz(2) + 4.9) for bc in west[1:]]
        wall_holes(mb, P, 0.0, L, z0, ze, Wm, holes)
        for (a_, b_, za, zb) in holes:
            if b_ - a_ > 0.85:
                slot(P, (a_ + b_) / 2, za, zb, [(zb - 2.1, zb - 0.12), (za + 1.2, za + 1.8)])
            elif za < tz(1):
                grille(P, a_, b_, za, zb)
            else:
                window(mb, P, a_, b_, za, zb, 0.18, 1, 5)
        slits = [(L / 2 - 0.55, L / 2 - 0.25), (L / 2 + 0.25, L / 2 + 0.55)]
        zs0, zs1 = ze + 0.7, ze + 1.7
        # the gable over the eaves line, the two slits left out of it
        cuts = [0.0, slits[0][0], slits[0][1], slits[1][0], slits[1][1], L]
        for a_, b_ in zip(cuts, cuts[1:]):
            if (a_, b_) in slits:
                mb.face([P(a_, ze, 0), P(b_, ze, 0), P(b_, zs0, 0), P(a_, zs0, 0)], Wm)
                mb.face([P(a_, zs1, 0), P(b_, zs1, 0), P(b_, top(b_), 0), P(a_, top(a_), 0)], Wm)
                window(mb, P, a_, b_, zs0, zs1, 0.16, 1, 1, sill=False)
            else:
                mid = [L / 2] if a_ < L / 2 < b_ else []
                mb.face([P(a_, ze, 0), P(b_, ze, 0), P(b_, top(b_), 0)] + [P(m, top(m), 0) for m in mid] + [P(a_, top(a_), 0)], Wm)
        mb.face([P(L, ze, -0.25), P(0.0, ze, -0.25), P(0.0, top(0.0), -0.25), P(L / 2, top(L / 2), -0.25),
                 P(L, top(L), -0.25)], Wm)                                           # (its back, over the roof)
        for e0, e1 in ((0.0, L / 2), (L / 2, L)):                  # (not sa: that is the frame's sine, U above)
            bar(mb, P, e0, top(e0) + 0.04, e1, top(e1) + 0.04, 0.08, -0.29, 0.04, Wm, ends=True)
        for s in (-0.02, L + 0.02):
            bar(mb, P, s, ze - 0.3, s, ze + PAR + 0.1, 0.3, -0.25, 0.06, Wm, ends=True)
    out.append(mb)

    # the outside stair on the north end (the same two photos; the 1997 scan 27/16 has its zigzag against the wall):
    # two lanes along the wall, flights of eleven risers between landings at the west end (the doors, 3.6 m apart) and
    # the east end, on a broad concrete pier at the north-west corner and a slim one at the north-east, a glass lean-to
    # over the top landing.  Not walked (campus.json colliders: tools/build_campus.py YJ_STAIR97).
    mb = MeshBuilder('lm_yongjae_stair')
    Cm = 'concrete'

    def pbox(s0, s1, za, zb, d0, d1, mat, skip=()):
        A, B, C, D = (s0, d0), (s1, d0), (s1, d1), (s0, d1)
        if 'top' not in skip:
            mb.quad(PEn(s0, zb, d0), PEn(s0, zb, d1), PEn(s1, zb, d1), PEn(s1, zb, d0), mat)
        if 'bottom' not in skip:
            mb.quad(PEn(s0, za, d0), PEn(s1, za, d0), PEn(s1, za, d1), PEn(s0, za, d1), mat)
        for (sa, da), (sb, db) in ((A, B), (B, C), (C, D), (D, A)):
            # (side quads wound so that their normals point out of the box in the plane's left-handed (s, d) frame)
            mb.quad(PEn(sb, za, db), PEn(sa, za, da), PEn(sa, zb, da), PEn(sb, zb, db), mat)

    def rail(pts, d):
        """a steel railing along the polyline pts [(s, z), ...] (the walking line) at depth d: top rail, mid rail, posts"""
        for (sa, za), (sb, zb) in zip(pts, pts[1:]):
            for h_ in (1.0, 0.5):
                rod(mb, PEn(sa, za + h_, d), PEn(sb, zb + h_, d), 0.022, 'metal_dark', seg=5)
            n_ = max(1, round(math.hypot(sb - sa, zb - za) / 0.9))
            for k in range(n_ + 1):
                t = k / n_
                s_, z_ = sa + (sb - sa) * t, za + (zb - za) * t
                rod(mb, PEn(s_, z_, d), PEn(s_, z_ + 1.0, d), 0.018, 'metal_dark', seg=5)

    sW0, sW1, sE0, sE1 = LEn / 2 - 0.45, LEn / 2 + 0.85, LEn / 2 - 4.65, LEn / 2 - 3.35     # the two ends' landings
    dI0, dI1, dO0, dO1 = 0.08, 1.24, 1.32, 2.5                                              # inner and outer lanes
    NR, RISE = 11, 1.8 / 11
    TREAD = (sW0 - sE1) / (NR - 1)
    for i in range(6):                                           # flights: odd ones up to the east in the outer lane
        zl = z0 + i * 1.8
        east = i % 2 == 0
        d0, d1 = (dO0, dO1) if east else (dI0, dI1)
        f0 = sW0 if east else sE1                                # (the flight's foot and head along the wall)
        sg = -1 if east else 1
        for k in range(NR - 1):
            s0, s1 = sorted((f0 + sg * k * TREAD, f0 + sg * (k + 1) * TREAD))
            pbox(s0, s1, zl + (k + 1) * RISE - 0.16, zl + (k + 1) * RISE, d0, d1, Cm)
        f1 = f0 + sg * (NR - 1) * TREAD
        bar(mb, PEn, f0, zl - 0.14, f1, zl + 1.8 - RISE - 0.14, 0.16, d0, d1, Cm, ends=True)        # the waist under them
        rail([(f0, zl + RISE), (f1, zl + 1.8)], d1)
        if east:
            rail([(f0, zl + RISE), (f1, zl + 1.8)], d0)
    for i in range(1, 7):                                        # landings: east at 1.8, 5.4, 9.0; west at 3.6, 7.2, 10.8
        zl = z0 + i * 1.8
        s0, s1 = (sE0, sE1) if i % 2 else (sW0, sW1)
        pbox(s0, s1, zl - 0.2, zl, dI0, dO1, Cm)
        send = s0 if i % 2 else s1
        rail([(s0, zl), (s1, zl)], dO1)
        for da, db in ((dI0, dO1),):
            for h_ in (1.0, 0.5):
                rod(mb, PEn(send, zl + h_, da), PEn(send, zl + h_, db), 0.022, 'metal_dark', seg=5)
        if i % 2 == 0:                                           # a steel door in the wall
            flat_wall(mb, PEn, sW0 + 0.15, sW0 + 1.05, zl, zl + 2.1, 'frame_dark', d=0.03)
    zpier = z0 + 10.8 + 1.5
    pbox(sW1 - 0.95, sW1, z0 - 1.5, zpier, dO1, dO1 + 0.45, Cm, skip=('bottom',))            # the piers
    pbox(sE0, sE0 + 0.4, z0 - 1.5, zpier, dO1, dO1 + 0.4, Cm, skip=('bottom',))
    zc = z0 + 10.8 + 2.9                                         # the lean-to: green glass on two steel arms
    mb.quad(PEn(sW0 - 0.2, zc - 0.7, dO1), PEn(sW1 + 0.2, zc - 0.7, dO1), PEn(sW1 + 0.2, zc, 0.05), PEn(sW0 - 0.2, zc, 0.05),
            'glass_green')
    mb.quad(PEn(sW0 - 0.2, zc, 0.05), PEn(sW1 + 0.2, zc, 0.05), PEn(sW1 + 0.2, zc - 0.7, dO1), PEn(sW0 - 0.2, zc - 0.7, dO1),
            'glass_green')
    for s_ in (sW0 - 0.2, sW1 + 0.2):
        rod(mb, PEn(s_, zc + 0.03, 0.05), PEn(s_, zc - 0.67, dO1), 0.03, 'metal_dark', seg=5)
    out.append(mb)

    S = parts[990004]['frame']['uv']
    mb = MeshBuilder('lm_yongjae_south')
    zs_ = z0 + 3 * fh
    simple_walls(mb, S, 3, zs_)
    cx, cy = U((S[0] + S[1]) / 2, (S[2] + S[3]) / 2, 0)[:2]
    generic.hip_roof(mb, cx, cy, S[1] - S[0], S[3] - S[2], a, zs_, 'roof_cement', pitch=0.45, over=0.6)
    out.append(mb)

    K = parts[990005]['frame']['uv']
    mb = MeshBuilder('lm_yongjae_link')
    nk = parts[990005]['levels']
    zk = z0 + nk * fh
    simple_walls(mb, K, nk, zk + 0.9)
    generic.parapet_and_roof(mb, world2(K), zk, st, rnd, clutter=False)
    out.append(mb)

    # (the concrete slope from the level ground before the porch down to the east fork: yj_ramp)
    return out


def yj_bank_stair():
    """The flight up the bank in front of 용재관, from the yard north of 대강당 (campus.json yj_bank_stair, tools/build_campus.py
    YJ_BANK97; reference/고증/3.13.1 「둑 계단과 발치 옹벽」): one straight run from the foot of the rubble wall (yj_bank_wall) to the
    level ground, bearing 16 deg as the 1996 winter scans' pale strip and edu2.jpg's cheeks have it, the risers at `nose`
    (distances down the line from the head; `rise` each, `z0` the head's level).  Light stone treads between solid cheeks
    with a pale coping parallel to the flight (`ck` over the line through the nosings, `kw` wide), square ends at the
    foot in line with the wall; no handrail (edu2.jpg).  Local frame as music_stair: -y down the flight."""
    M = CAMPUS.get('yj_bank_stair')
    if not M:
        return []
    return bank_flight(M, 'lm_yj_bank_stair', '용재관 앞 둑 계단')


def yj_ramp():
    """The concrete slope from the level ground before 용재관's porch down to the east fork (campus.json yj_ramp, tools/yjramp97.py;
    reference/고증/3.13.1 「진달래동산 비탈길」): level across between its two edges, a low kerb either side; the joint along its middle and
    those across it are open gaps over the deck under it (the photo of 2004 has the one along the middle).  Walked."""
    M = CAMPUS.get('yj_ramp')
    if not M:
        return []
    mb = MeshBuilder('lm_yj_ramp')
    kw, kh = M['kerb']
    W, E = ([Vector((p[0], p[1])) for p in M[k]] for k in ('west', 'east'))
    N, GAP = 3, 0.008                                        # (steps in a section; half a joint's width)
    at = lambda P, k, f: P[k].lerp(P[k + 1], f)
    Z = lambda k, f: [a + (b - a) * f for a, b in zip(M['z'][k], M['z'][k + 1])]      # (at five points from the west edge to the east one)
    v3 = lambda p, z: (p.x, p.y, z)
    nk = len(W) - 1
    rows = []                                                # (the kerbs' sections: west edge, east edge, height)
    for k in range(nk):
        L = (at(W, k, 0.5) + at(E, k, 0.5) - W[k] - E[k]).length
        for q in range(N):
            f0, f1 = q / N, (q + 1) / N
            g0 = f0 + (GAP / L if q == 0 and k else 0.0)
            g1 = f1 - (GAP / L if q == N - 1 and k < nk - 1 else 0.0)
            a0, b0, a1, b1, z0, z1 = at(W, k, g0), at(E, k, g0), at(W, k, g1), at(E, k, g1), Z(k, g0), Z(k, g1)
            m = GAP / (b0 - a0).length
            for h, u0, u1 in ((0, 0.0, 0.25), (1, 0.25, 0.5 - m), (2, 0.5 + m, 0.75), (3, 0.75, 1.0)):
                mb.face([v3(a0.lerp(b0, u0), z0[h]), v3(a0.lerp(b0, u1), z0[h + 1]), v3(a1.lerp(b1, u1), z1[h + 1]), v3(a1.lerp(b1, u0), z1[h])],
                        'concrete', smooth='slab')         # (one surface either side of the middle joint)
            a0, b0, a1, b1, z0, z1 = at(W, k, f0), at(E, k, f0), at(W, k, f1), at(E, k, f1), Z(k, f0), Z(k, f1)
            for h in range(4):
                u0, u1 = h / 4, (h + 1) / 4
                WALK_FACES.append([v3(a0.lerp(b0, u0), z0[h]), v3(a0.lerp(b0, u1), z0[h + 1]),
                                   v3(a1.lerp(b1, u1), z1[h + 1]), v3(a1.lerp(b1, u0), z1[h])])
            rows.append((a0, b0, z0))
    rows.append((W[-1], E[-1], M['z'][-1]))
    for (a0, b0, za), (a1, b1, zb) in zip(rows, rows[1:]):
        for p0, p1, sg, z0, z1 in ((a0, a1, 1.0, za[0], zb[0]), (b0, b1, -1.0, za[-1], zb[-1])):
            d = (p1 - p0).normalized()
            o = Vector((d.y, -d.x)) * (kw * sg)              # (out from the slope: west of the west edge, going down)
            o = o if o.dot((a0 - b0) * sg) > 0 else -o
            i0, i1, o0, o1 = p0, p1, p0 + o, p1 + o
            top = [v3(i0, z0 + kh), v3(i1, z1 + kh), v3(o1, z1 + kh), v3(o0, z0 + kh)]
            WALK_FACES.append(top if sg > 0 else top[::-1])  # (stepped over: player.js stepBehind)
            for f_ in (top,
                       [v3(i0, z0 - 0.1), v3(i1, z1 - 0.1), v3(i1, z1 + kh), v3(i0, z0 + kh)],
                       [v3(o0, z0 + kh), v3(o1, z1 + kh), v3(o1, z1 - 0.45), v3(o0, z0 - 0.45)]):
                mb.face(f_ if sg > 0 else f_[::-1], 'concrete_warm')
    for a, b, z, back in ((W[0], E[0], M['z'][0], False), (W[-1], E[-1], M['z'][-1], True)):      # (its two ends)
        out_ = (a - b).normalized() * kw
        front = [(a.lerp(b, h / 4), a.lerp(b, (h + 1) / 4), z[h], z[h + 1]) for h in range(4)]
        for p, q, zp, zq in front + [(a + out_, a, z[0] + kh, z[0] + kh), (b, b - out_, z[-1] + kh, z[-1] + kh)]:
            f_ = [v3(p, zp - 0.3), v3(q, zq - 0.3), v3(q, zq), v3(p, zp)]
            mb.face(f_[::-1] if back else f_, 'concrete_warm')
    return [mb]


def yj_bank_wall():
    """The low rubble wall along the foot of the bank in front of 용재관 and the bank behind it (campus.json yj_bank_wall,
    tools/build_campus.py YJ_WALL97; edu2.jpg: about 0.6 m of rubble from the flight at 대강당's north-east corner past
    the flight up the bank, the glass boards on the paving in front of it).  The wall's face over the yard (`h` over the
    ground in front), a flat top `cap` deep, and the bank from it up to the grid lines y `ymax` and x `xmax`, where the
    terrain's own heights take over (build_campus.py brought the 5 m nodes in front of the wall down to the yard: the bank
    is this mesh, in the ground's own material, walked on; the shrubs stand on it).  The bank is laid in strips along
    the flight's bearing, so that the flight (yj_bank_stair) cuts a clean gap through it and the wall; next to it the
    bank stays under the cheeks' coping."""
    B, S = CAMPUS.get('yj_bank_wall'), CAMPUS.get('yj_bank_stair')
    if not B or not S:
        return []
    mb = MeshBuilder('lm_yj_bank_wall')
    pts = [Vector((p[0], p[1])) for p in B['pts']]
    h, cap, ymax, xmax = B['h'], B['cap'], B['ymax'], B['xmax']
    top, foot = Vector(S['top']), Vector(S['foot'])
    Ls = (top - foot).length
    up = (top - foot) / Ls                                   # (up the flight: the bank's strips run this way)
    side = Vector((up.y, -up.x))                             # (to the right going up)
    half = S['w'] / 2 + S['kw']
    nose, r, z0, ck = S['nose'], S['rise'], S['z0'], S['ck']
    zf = z0 - r * len(nose)

    def stair_top(u):
        """the cheeks' coping u up the flight from its foot"""
        t = Ls - u
        a_, b_ = nose[0], nose[-1] + 0.3
        z = z0 if t <= a_ else zf if t >= b_ else z0 + (zf - z0) * (t - a_) / (b_ - a_)
        return z + ck

    # the wall's line: stations every half metre, one at each corner (its normal the bisector) and at the flight's sides
    segs = list(zip(pts, pts[1:]))
    cum = [0.0]
    for a, b in segs:
        cum.append(cum[-1] + (b - a).length)
    lat = lambda q: (q - foot).dot(side)
    ss = set()
    for i, (a, b) in enumerate(segs):
        n_ = max(1, int(math.ceil((b - a).length / 0.5)))
        ss.update(cum[i] + (b - a).length * k / n_ for k in range(n_ + 1))
        d_ = (b - a).normalized()
        off = cap * Vector((-d_.y, d_.x)).dot(side)          # (the bank starts behind the top: its line's lateral offset)
        la, lb = lat(a) + off, lat(b) + off
        for edge in (-half, half):
            if (la - edge) * (lb - edge) < 0:
                ss.add(cum[i] + (b - a).length * (edge - la) / (lb - la))
    ss = sorted(ss)

    def station(s):
        i = max(0, min(len(segs) - 1, next((k for k in range(len(segs)) if s <= cum[k + 1] + 1e-9), len(segs) - 1)))
        a, b = segs[i]
        d = (b - a).normalized()
        q = a + d * (s - cum[i])
        nrm = Vector((-d.y, d.x))                          # (into the bank: left going along, the yard on the right)
        for k in (i - 1, i + 1):                           # (at a corner, the bisector)
            if 0 <= k < len(segs) and abs(s - cum[max(i, k)]) < 1e-6:
                d2 = (segs[k][1] - segs[k][0]).normalized()
                nrm = (nrm + Vector((-d2.y, d2.x))).normalized()
        return q, nrm

    def ray_len(p):
        """how far up the flight's bearing from p to the grid line y ymax or x xmax"""
        ts = []
        if up.y > 1e-6:
            ts.append((ymax - p.y) / up.y)
        if up.x > 1e-6:
            ts.append((xmax - p.x) / up.x)
        return max(0.0, min(ts))

    secs = []
    for s in ss:
        q, nrm = station(s)
        zb = ground_top(*(q - nrm * 0.25))
        wt = zb + h
        p0 = q + nrm * cap
        oe = ray_len(p0)
        ze = ground_top(*(p0 + up * oe))
        no = max(1, int(math.ceil(oe / 0.5)))
        prof = []
        la = lat(p0)
        for k in range(no + 1):
            o = oe * k / no
            pq = p0 + up * o
            t_ = o / oe if oe > 1e-6 else 1.0
            z = wt + (ze - wt) * t_ * t_ * (3 - 2 * t_)
            if abs(la) < half + 3.0:                 # (beside the flight: with its coping, the bank's slope away from it)
                ct, d_ = stair_top((pq - foot).dot(up)) - 0.05, max(0.0, abs(la) - half)
                z = min(max(z, ct - 0.6 * d_), ct + 0.6 * d_)
            z = max(z, ground_top(*pq) + 0.03) if k < no else ze
            prof.append((pq.x, pq.y, z))
        secs.append(dict(s=s, q=q, n=nrm, zb=zb, top=wt, prof=prof, lat=la))
    BATTER = 0.05
    P = lambda sec, o, z: (sec['q'].x + sec['n'].x * o, sec['q'].y + sec['n'].y * o, z)

    def face(q, want, mat):
        """q facing the way want points (its normal from Newell's sums)"""
        nx = sum((q[i - 1][1] - q[i][1]) * (q[i - 1][2] + q[i][2]) for i in range(len(q)))
        ny = sum((q[i - 1][2] - q[i][2]) * (q[i - 1][0] + q[i][0]) for i in range(len(q)))
        nz = sum((q[i - 1][0] - q[i][0]) * (q[i - 1][1] + q[i][1]) for i in range(len(q)))
        mb.face(q if nx * want[0] + ny * want[1] + nz * want[2] >= 0 else q[::-1], mat)

    # strips between stations: none where the flight runs (its cheeks and square ends close the gap)
    gaps = [abs(a['lat']) < half - 1e-3 or abs(b['lat']) < half - 1e-3 or
            (a['lat'] + half) * (b['lat'] + half) < -1e-9 or (a['lat'] - half) * (b['lat'] - half) < -1e-9
            for a, b in zip(secs[:-1], secs[1:])]
    UP = (0.0, 0.0, 1.0)
    for (a, b), g in zip(zip(secs[:-1], secs[1:]), gaps):
        if g:
            continue
        road = (-a['n'].x, -a['n'].y, 0.0)
        face([P(a, BATTER, a['top']), P(b, BATTER, b['top']), P(b, 0.0, b['zb'] - 0.35), P(a, 0.0, a['zb'] - 0.35)],
             road, 'stone_rubble_warm')
        q = [P(a, BATTER, a['top']), P(a, cap, a['top']), P(b, cap, b['top']), P(b, BATTER, b['top'])]
        face(q, UP, 'curb')
        WALK_FACES.append(q)
        # the bank, strip by strip (the two sections' profiles resampled to as many points)
        pa, pb = a['prof'], b['prof']
        n_ = max(len(pa), len(pb))
        ra = [pa[min(len(pa) - 1, round(k * (len(pa) - 1) / max(1, n_ - 1)))] for k in range(n_)]
        rb = [pb[min(len(pb) - 1, round(k * (len(pb) - 1) / max(1, n_ - 1)))] for k in range(n_)]
        for k in range(n_ - 1):
            q = [ra[k], ra[k + 1], rb[k + 1], rb[k]]
            if (q[0][0] - q[1][0]) ** 2 + (q[0][1] - q[1][1]) ** 2 + (q[3][0] - q[2][0]) ** 2 + (q[3][1] - q[2][1]) ** 2 < 1e-8:
                continue
            face(q, UP, 'terrain_drape')
            WALK_FACES.append(q)
    # the ends of each run of wall and bank (the line's two ends, the flight's sides): rubble down to the ground
    ends_ = []
    for i, g in enumerate(gaps):
        if g:
            continue
        if i == 0 or gaps[i - 1]:
            ends_.append((secs[i], -1.0, i == 0))           # (a run starts: its end faces back along the line)
        if i == len(gaps) - 1 or gaps[i + 1]:
            ends_.append((secs[i + 1], 1.0, i == len(gaps) - 1))
    for sec, sgn, line_end in ends_:
        dvec = Vector((sec['n'].y, -sec['n'].x)) * sgn      # (along the line: the yard on the right going along)
        want = (dvec.x, dvec.y, 0.0)
        lo = sec['zb'] - 0.35
        face([P(sec, 0.0, lo), P(sec, cap, lo), P(sec, cap, sec['top']), P(sec, BATTER, sec['top'])], want, 'stone_rubble_warm')
        if not line_end:
            continue                                         # (at the flight: its cheek's outer face is there)
        prof = sec['prof']
        for (x0, y0, z0_), (x1, y1, z1_) in zip(prof[:-1], prof[1:]):
            g0, g1 = ground_top(x0, y0) - 0.3, ground_top(x1, y1) - 0.3
            face([(x0, y0, g0), (x1, y1, g1), (x1, y1, z1_), (x0, y0, z0_)], want, 'stone_rubble_warm')
    print('용재관 앞 둑 옹벽: %.1f m of wall, %d sections, the bank to y %.0f / x %.0f' % (cum[-1], len(secs), ymax, xmax))
    return [mb]
