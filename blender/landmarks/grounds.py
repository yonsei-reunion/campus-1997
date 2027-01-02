"""The courts and the pitch, and what is painted on the ground: hoops, 족구 court, 대운동장, tennis, the car parks' bays,
the drives' lines."""
import math
from mathutils import Vector
from common import MeshBuilder, ground_top, local_frame, CAMPUS
from .kit import rod, WALK_FACES


# ============================================================================= 대강당 앞 농구장
def basketball_court():
    """The 1997 basketball hoops on the terrace before 대강당 (tools/build_campus.py COURT).  goals 'portable': as the
    1997-07-28 aerial photos' scans have them, two portable stands on the terrace's asphalt facing each other, no
    lines (reference/고증/4.5); otherwise a standard 28 x 15 m slab with painted lines (FIBA rules of the time) and two
    hoops on steel posts behind the baselines."""
    C = CAMPUS.get('statues', {}).get('court')
    if not C:
        return []
    if C.get('goals') == 'portable':
        return portable_hoops(C)
    L, W = C['L'], C['W']
    mb = MeshBuilder('lm_court')
    mb.xf = local_frame(C['pos'][0], C['pos'][1], C['rot'], C['h'])
    z = 0.06
    # slab on the terrace behind 백양로's bank (tools/build_campus.py AUD_BANK: at 대강당's forecourt level, the head of
    # the flight up from 백양로); its skirt goes down in mortared rubble under the ground round it
    sk = C.get('skirt', 2.0)
    mb.box((0, 0, (z - sk) / 2), (L + 2.0, W + 2.0, z + sk), 'stone_rubble_warm', mats={'top': 'asphalt'}, skip=('bottom',))
    # the slab's top is walked on (the 'walk_stairs' mesh), 6 cm over the terrace
    W_ = lambda lx, ly: tuple(mb.xf @ Vector((lx, ly, z)))
    WALK_FACES.append([W_(-L / 2 - 1.0, -W / 2 - 1.0), W_(L / 2 + 1.0, -W / 2 - 1.0), W_(L / 2 + 1.0, W / 2 + 1.0),
                       W_(-L / 2 - 1.0, W / 2 + 1.0)])
    lw = 0.05

    def line(x0, y0, x1, y1):
        dx, dy = x1 - x0, y1 - y0
        n = math.hypot(dx, dy) or 1
        ox, oy = -dy / n * lw / 2, dx / n * lw / 2
        mb.face([(x0 + ox, y0 + oy, z + 0.012), (x0 - ox, y0 - oy, z + 0.012), (x1 - ox, y1 - oy, z + 0.012), (x1 + ox, y1 + oy, z + 0.012)], 'paint_white')

    def arc(cx, cy, r, a0, a1, seg=24):
        pts = [(cx + r * math.cos(a0 + (a1 - a0) * k / seg), cy + r * math.sin(a0 + (a1 - a0) * k / seg)) for k in range(seg + 1)]
        for p, q in zip(pts, pts[1:]):
            line(p[0], p[1], q[0], q[1])

    hl, hw = L / 2, W / 2
    for (x0, y0, x1, y1) in ((-hl, -hw, hl, -hw), (hl, -hw, hl, hw), (hl, hw, -hl, hw), (-hl, hw, -hl, -hw), (0, -hw, 0, hw)):
        line(x0, y0, x1, y1)
    arc(0, 0, 1.8, 0, 2 * math.pi, 32)
    for sg in (-1, 1):
        bx = sg * hl                               # baseline
        ft = bx - sg * 5.8                         # free-throw line
        # trapezoid lane: 6.0 m wide at the baseline, 3.6 m at the free-throw line
        line(bx, -3.0, ft, -1.8); line(bx, 3.0, ft, 1.8); line(ft, -1.8, ft, 1.8)
        arc(ft, 0, 1.8, -math.pi / 2, math.pi / 2, 16) if sg < 0 else arc(ft, 0, 1.8, math.pi / 2, 3 * math.pi / 2, 16)
        # three-point line: 6.25 m arc round the basket (1.575 m in from the baseline)
        hx = bx - sg * 1.575
        a = math.asin(min(1.0, (hw - 0.9) / 6.25))
        if sg < 0:
            arc(hx, 0, 6.25, -a, a, 28)
        else:
            arc(hx, 0, 6.25, math.pi - a, math.pi + a, 28)
        for yy in (-1, 1):                        # the straight bits down to the baseline
            ex = hx + (-sg) * 6.25 * math.cos(a)
            line(bx, yy * 6.25 * math.sin(a), ex, yy * 6.25 * math.sin(a))
        # hoop: post 1 m behind the baseline, arm out to the backboard 1.2 m inside it, rim at 3.05 m
        px = bx + sg * 1.0
        mb.cylinder((px, 0), 0.09, z, 3.6, 'metal_dark', seg=10)
        mb.box((px - sg * 1.1, 0, 3.45), (2.2, 0.14, 0.14), 'metal_dark')
        mb.box((bx - sg * 1.2 + sg * 0.03, 0, 3.4), (0.05, 1.8, 1.05), 'paint_white')
        mb.box((bx - sg * 1.2 - sg * 0.002, 0, 3.25), (0.01, 0.59, 0.45), 'metal_dark', skip=('bottom', 'top'))
        rc = bx - sg * 1.575
        # rim: an orange steel ring (18 straight pieces of 2 cm tube) 45 cm across at 3.05 m, bolted to the board by a bracket
        seg, rr = 18, 0.225
        for k in range(seg):
            a0 = 2 * math.pi * (k + 0.5) / seg
            mb.box((rc + rr * math.cos(a0), rr * math.sin(a0), 3.05), (0.03, 2 * math.pi * rr / seg * 1.05, 0.03), 'banner_orange',
                   rotz=a0)
        bkx = bx - sg * 1.2
        mb.box(((bkx + rc + sg * rr) / 2 if False else (bkx + (rc + sg * rr)) / 2, 0, 3.05), (abs(bkx - (rc + sg * rr)) + 0.02, 0.12, 0.03), 'banner_orange')
        mb.box((bkx - sg * 0.02, 0, 3.05), (0.04, 0.45, 0.05), 'metal_dark')
        # white net: 12 strings from the rim down to a narrower ring 40 cm below
        for k in range(12):
            a0 = 2 * math.pi * k / 12
            a1 = a0 + math.pi / 12
            top = (rc + rr * math.cos(a0), rr * math.sin(a0), 3.05)
            bot = (rc + 0.13 * math.cos(a1), 0.13 * math.sin(a1), 2.65)
            top2 = (rc + rr * math.cos(a0 + math.pi / 6), rr * math.sin(a0 + math.pi / 6), 3.05)
            for (u, v) in ((top, bot), (top2, bot)):
                dx, dy = -(v[1] - u[1]) * 0.0 + 0.007, 0.007
                q = [(u[0] - dx, u[1] - dy, u[2]), (u[0] + dx, u[1] + dy, u[2]), (v[0] + dx, v[1] + dy, v[2]), (v[0] - dx, v[1] - dy, v[2])]
                mb.face(q, 'paint_white')
                mb.face(q[::-1], 'paint_white')
        for zz, rn in ((2.9, 0.19), (2.77, 0.16)):          # cross-strings
            pts = [(rc + rn * math.cos(2 * math.pi * k / 12), rn * math.sin(2 * math.pi * k / 12), zz) for k in range(13)]
            for u, v in zip(pts, pts[1:]):
                q = [(u[0], u[1], zz - 0.008), (v[0], v[1], zz - 0.008), (v[0], v[1], zz + 0.008), (u[0], u[1], zz + 0.008)]
                mb.face(q, 'paint_white')
                mb.face(q[::-1], 'paint_white')
    return [mb]


def hoop_head(mb, bx, sg, z0=0.0):
    """a basket's board, rim and net in a court's frame: the board's face at x = bx - sg * 1.2 (bx the baseline's x,
    sg the side), the rim's middle 1.575 m in from the baseline at 3.05 m (web/src/hoops.js knows these); z0 the
    ground's height under it over the frame's"""
    mb.box((bx - sg * 1.2 + sg * 0.03, 0, z0 + 3.4), (0.05, 1.8, 1.05), 'paint_white')
    mb.box((bx - sg * 1.2 - sg * 0.002, 0, z0 + 3.25), (0.01, 0.59, 0.45), 'metal_dark', skip=('bottom', 'top'))
    rc = bx - sg * 1.575
    seg, rr = 18, 0.225
    for k in range(seg):
        a0 = 2 * math.pi * (k + 0.5) / seg
        mb.box((rc + rr * math.cos(a0), rr * math.sin(a0), z0 + 3.05), (0.03, 2 * math.pi * rr / seg * 1.05, 0.03), 'banner_orange',
               rotz=a0)
    bkx = bx - sg * 1.2
    mb.box(((bkx + (rc + sg * rr)) / 2, 0, z0 + 3.05), (abs(bkx - (rc + sg * rr)) + 0.02, 0.12, 0.03), 'banner_orange')
    mb.box((bkx - sg * 0.02, 0, z0 + 3.05), (0.04, 0.45, 0.05), 'metal_dark')
    for k in range(12):
        a0 = 2 * math.pi * k / 12
        a1 = a0 + math.pi / 12
        top = (rc + rr * math.cos(a0), rr * math.sin(a0), z0 + 3.05)
        bot = (rc + 0.13 * math.cos(a1), 0.13 * math.sin(a1), z0 + 2.65)
        top2 = (rc + rr * math.cos(a0 + math.pi / 6), rr * math.sin(a0 + math.pi / 6), z0 + 3.05)
        for (u, v) in ((top, bot), (top2, bot)):
            q = [(u[0] - 0.007, u[1] - 0.007, u[2]), (u[0] + 0.007, u[1] + 0.007, u[2]), (v[0] + 0.007, v[1] + 0.007, v[2]),
                 (v[0] - 0.007, v[1] - 0.007, v[2])]
            mb.face(q, 'paint_white')
            mb.face(q[::-1], 'paint_white')
    for zz, rn in ((2.9, 0.19), (2.77, 0.16)):          # cross-strings
        pts = [(rc + rn * math.cos(2 * math.pi * k / 12), rn * math.sin(2 * math.pi * k / 12), z0 + zz) for k in range(13)]
        for u, v in zip(pts, pts[1:]):
            q = [(u[0], u[1], u[2] - 0.008), (v[0], v[1], v[2] - 0.008), (v[0], v[1], v[2] + 0.008), (u[0], u[1], u[2] + 0.008)]
            mb.face(q, 'paint_white')
            mb.face(q[::-1], 'paint_white')


def portable_hoops(C):
    """The two portable hoops of 1997 on 대강당's terrace (tools/build_campus.py COURT, reference/고증/4.5): in the
    1997-07-28 aerial photos' scans each is a steel frame lying on the paving behind its board (base: from L/2 + b0 to
    L/2 + b1 out from the court's middle, w wide), a ballast box across its back end, and two arms rising from the
    frame's front corners forward to the board's back, which stands 3.5 m over the paving 1.7 m ahead of the frame.
    No lines on the asphalt.  Each stand sits on the ground under it (the terrace is level there)."""
    L = C['L']
    b0, b1, bw = C['base']
    out = []
    c_, s_ = math.cos(C['rot']), math.sin(C['rot'])
    for sg in (-1, 1):
        mb = MeshBuilder('lm_court_hoop_%s' % ('s' if sg < 0 else 'n'))
        mb.xf = local_frame(C['pos'][0], C['pos'][1], C['rot'], C['h'])
        d_ = sg * (L / 2 + (b0 + b1) / 2)
        z0 = ground_top(C['pos'][0] + c_ * d_, C['pos'][1] + s_ * d_) - C['h']
        hoop_stand(mb, L / 2, sg, z0, C['base'], C['arm_top'])
        out.append(mb)
    return out


def hoop_stand(mb, hl, sg, z0, base, arm_top):
    """one portable hoop in a court's frame (portable_hoops): its baseline at x = sg * hl, the board's line 1.2 m in
    from it; base (b0, b1, w): the frame from hl + b0 to hl + b1 out, w wide; arm_top (ax, az): the arms' tops ax m from
    the board's line, az up; z0 the ground under the frame over the frame's origin"""
    b0, b1, bw = base
    ax, az = arm_top
    bx = sg * hl
    xb = sg * (hl - 1.2)                       # the board's line
    x0, x1 = sg * (hl + b0), sg * (hl + b1)    # the frame's front and back
    t = 0.045
    for yy in (-bw / 2, bw / 2):               # the frame's two rails, and its front bar
        rod(mb, (x0, yy, z0 + t), (x1, yy, z0 + t), t, 'metal_dark', seg=6, caps=True)
    rod(mb, (x0, -bw / 2, z0 + t), (x0, bw / 2, z0 + t), t, 'metal_dark', seg=6, caps=True)
    mb.box((x1 - sg * 0.25, 0, z0 + 0.18), (0.5, bw + 0.1, 0.36), 'metal_dark')                # the ballast box
    for yy in (-1, 1):                         # the arms: up from the frame's front corners to the board's back
        p0 = (x0, yy * (bw / 2 - 0.05), z0 + t)
        p1 = (xb + sg * (0.05 - ax), yy * 0.35, z0 + az)
        rod(mb, p0, p1, 0.05, 'metal_dark', seg=8, caps=True)
        rod(mb, p1, (xb + sg * 0.05, yy * 0.35, z0 + az), 0.04, 'metal_dark', seg=8, caps=True)
        pm = (p0[0] + (p1[0] - p0[0]) * 0.45, p0[1] + (p1[1] - p0[1]) * 0.45, p0[2] + (p1[2] - p0[2]) * 0.45)
        rod(mb, (x1 - sg * 0.5, yy * (bw / 2 - 0.05), z0 + 0.36), pm, 0.03, 'metal_dark', seg=6, caps=True)   # a stay
    rod(mb, (xb + sg * 0.05, -0.35, z0 + az), (xb + sg * 0.05, 0.35, z0 + az), 0.04, 'metal_dark', seg=8, caps=True)
    hoop_head(mb, bx, sg, z0)


def yard_hoops():
    """The four portable hoops on the bare yard west of the eagle in the 1997 scans (tools/build_campus.py YARD_HOOPS,
    reference/고증/4.5.2), of the terrace's make (hoop_stand): each in a frame at its board's middle, +x the way it
    faces, standing on the ground under its frame."""
    Y = CAMPUS.get('yard_hoops')
    if not Y:
        return []
    out = []
    for i, st in enumerate(Y['stands']):
        bxy, a = st['board'], math.radians(90.0 - st['az'])
        c_, s_ = math.cos(a), math.sin(a)
        d_ = 1.2 + (Y['base'][0] + Y['base'][1]) / 2            # (the frame's middle, behind the board)
        z0 = ground_top(bxy[0] - c_ * d_, bxy[1] - s_ * d_)
        mb = MeshBuilder('lm_yard_hoop_%d' % i)
        mb.xf = local_frame(bxy[0], bxy[1], a, 0.0)
        hoop_stand(mb, 1.2, -1, z0, Y['base'], Y['arm_top'])
        out.append(mb)
    return out


def jokgu_court():
    """The net court of 1997 painted on the south half of 대강당's terrace (tools/build_campus.py JOKGU, reference/
    고증/4.5): 14.4 x 6.65 m between the lines' middles (a 족구장's size) with its middle line, in the 1997-07-28 aerial
    photos' scans, and a post at each end of the middle line.  The lines are laid strip by strip on the ground the
    web app draws (the terrace falls along it), the net between the posts at the game's rules' height."""
    J = CAMPUS.get('statues', {}).get('jokgu')
    if not J:
        return []
    mb = MeshBuilder('lm_jokgu')
    c_, s_ = math.cos(J['rot']), math.sin(J['rot'])
    W_ = lambda lx, ly: (J['pos'][0] + lx * c_ - ly * s_, J['pos'][1] + lx * s_ + ly * c_)
    hl, hw, lw = J['L'] / 2, J['W'] / 2, 0.05

    def line(a, b):
        (xa, ya), (xb, yb) = W_(*a), W_(*b)
        Ls = math.hypot(xb - xa, yb - ya)
        dx, dy = (xb - xa) / Ls, (yb - ya) / Ls
        nx, ny = -dy * lw / 2, dx * lw / 2
        n = max(1, int(math.ceil(Ls / 0.5)))
        pts = [(xa + (xb - xa) * k / n, ya + (yb - ya) * k / n) for k in range(n + 1)]
        zs = [ground_top(x, y) + 0.025 for x, y in pts]
        for (x0, y0), (x1, y1), z0, z1 in zip(pts, pts[1:], zs, zs[1:]):
            mb.quad((x0 - nx, y0 - ny, z0), (x1 - nx, y1 - ny, z1), (x1 + nx, y1 + ny, z1), (x0 + nx, y0 + ny, z0), 'paint_white')
    for a, b in (((-hl, -hw), (hl, -hw)), ((hl, -hw), (hl, hw)), ((hl, hw), (-hl, hw)), ((-hl, hw), (-hl, -hw)), ((0, -hw), (0, hw))):
        line(a, b)
    nb, nt = J['net']
    py = hw + J['post']
    (xa, ya), (xb, yb) = W_(0, -py), W_(0, py)
    za, zb = ground_top(xa, ya), ground_top(xb, yb)
    for (x, y), z in (((xa, ya), za), ((xb, yb), zb)):
        mb.cylinder((x, y), 0.04, z, z + nt + 0.05, 'metal_dark', seg=8, cap_top=True)
    m = 10
    for j in range(m):                         # the net, and its white tape along the top
        f0, f1 = j / m, (j + 1) / m
        p0 = (xa + (xb - xa) * f0, ya + (yb - ya) * f0)
        p1 = (xa + (xb - xa) * f1, ya + (yb - ya) * f1)
        z0, z1 = za + (zb - za) * f0, za + (zb - za) * f1
        mb.face([(*p0, z0 + nb), (*p1, z1 + nb), (*p1, z1 + nt - 0.05), (*p0, z0 + nt - 0.05)], 'net_mesh')
        q = [(*p0, z0 + nt - 0.06), (*p1, z1 + nt - 0.06), (*p1, z1 + nt), (*p0, z0 + nt)]
        mb.face(q, 'paint_white')
        mb.face(q[::-1], 'paint_white')
    return [mb]


def field_pitch():
    """The football pitch painted on 대운동장's earth in 1997 (tools/build_campus.py FIELD_PITCH, reference/고증/4.12):
    its touchlines, goal lines, halfway line and penalty areas as the 1997-07-28 aerial photos' scans have them (the
    touchlines splay out northwards as painted), lime-white strips laid on the ground, and a goal behind the middle of
    each goal line (7.32 x 2.44 m, white posts, a net back to a frame on the ground)."""
    P = CAMPUS.get('statues', {}).get('pitch')
    if not P:
        return []
    mb = MeshBuilder('lm_pitch')
    hw = P.get('w', 0.12) / 2
    for pl in P['lines']:
        for (xa, ya), (xb, yb) in zip(pl, pl[1:]):
            Ls = math.hypot(xb - xa, yb - ya)
            dx, dy = (xb - xa) / Ls, (yb - ya) / Ls
            nx, ny = -dy * hw, dx * hw
            n = max(1, int(math.ceil(Ls / 2.0)))
            pts = [(xa + (xb - xa) * k / n, ya + (yb - ya) * k / n) for k in range(n + 1)]
            zs = [ground_top(x, y) + 0.03 for x, y in pts]
            for (x0, y0), (x1, y1), z0, z1 in zip(pts, pts[1:], zs, zs[1:]):
                mb.quad((x0 - nx - dx * hw, y0 - ny - dy * hw, z0), (x1 - nx + dx * hw, y1 - ny + dy * hw, z1),
                        (x1 + nx + dx * hw, y1 + ny + dy * hw, z1), (x0 + nx - dx * hw, y0 + ny - dy * hw, z0), 'paint_white')
    out = [mb]
    for k, (gx, gy, grot) in enumerate(P['goals']):
        gm = MeshBuilder('lm_pitch_goal_%d' % k)
        gm.xf = local_frame(gx, gy, grot, ground_top(gx, gy))    # (local x: out of the pitch, behind the goal line)
        hw_, H, D, r = 7.32 / 2 + 0.06, 2.44 + 0.06, 1.8, 0.06
        for yy in (-hw_, hw_):
            rod(gm, (0, yy, 0), (0, yy, H), r, 'paint_white', seg=8, caps=True)
            rod(gm, (0, yy, H), (0.9, yy, H), 0.03, 'paint_white', seg=6, caps=True)        # the top stays back
            rod(gm, (0.9, yy, H), (D, yy, 0.05), 0.03, 'paint_white', seg=6, caps=True)
            rod(gm, (0, yy, 0.03), (D, yy, 0.03), 0.03, 'paint_white', seg=6, caps=True)      # the frame on the ground
        rod(gm, (0, -hw_, H), (0, hw_, H), r, 'paint_white', seg=8, caps=True)
        rod(gm, (D, -hw_, 0.03), (D, hw_, 0.03), 0.03, 'paint_white', seg=6, caps=True)
        # the net: roof, back slope and the two sides
        gm.face([(0, -hw_, H), (0.9, -hw_, H), (0.9, hw_, H), (0, hw_, H)], 'net_mesh')
        gm.face([(0.9, -hw_, H), (D, -hw_, 0.05), (D, hw_, 0.05), (0.9, hw_, H)], 'net_mesh')
        for yy in (-hw_, hw_):
            gm.face([(0, yy, 0.03), (D, yy, 0.03), (D, yy, 0.05), (0.9, yy, H), (0, yy, H)], 'net_mesh')
        out.append(gm)
    return out


def parking_lines():
    """The car parks' painted bays (tools/build_campus.py PARK_LOTS: campus.json `parking`, each lot's lines as
    [x0, y0, x1, y1] and its paint): a strip of the line's width cut every half metre and laid 3 cm over the ground the
    web app draws (ground_top), so that on a sloping car park it neither floats nor sinks.  One mesh for all, a draw call
    per paint."""
    mb = MeshBuilder('lm_parking_lines')
    mats = {'white': 'paint_white', 'yellow': 'paint_yellow'}
    for lot in CAMPUS.get('parking', []):
        mat = mats.get(lot.get('paint'))
        if not mat:
            continue
        hw = lot.get('w', 0.12) / 2
        for x0, y0, x1, y1 in lot['lines']:
            L = math.hypot(x1 - x0, y1 - y0)
            if L < 0.05:
                continue
            dx, dy = (x1 - x0) / L, (y1 - y0) / L
            nx, ny = -dy * hw, dx * hw                     # (half the width, to the left)
            n = max(1, int(math.ceil(L / 0.5)))
            pts = [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n + 1)]
            zs = [max(ground_top(x, y), _kli_deck_z(x, y)) + 0.03 for x, y in pts]
            for (xa, ya), (xb, yb), za, zb in zip(pts, pts[1:], zs, zs[1:]):
                mb.quad((xa - nx, ya - ny, za), (xb - nx, yb - ny, zb), (xb + nx, yb + ny, zb), (xa + nx, ya + ny, za), mat)
    return [mb] if mb.faces else []


_KLI_TRIS = None


def _kli_deck_z(x, y):
    """the top of 한국어학당's decks at (x, y) (campus.json kli97: over the cells whose nodes went down), or -inf"""
    global _KLI_TRIS
    if _KLI_TRIS is None:
        _KLI_TRIS = []
        for kd in CAMPUS.get('kli97', {}).values():
            for f in kd['f']:
                q = [kd['v'][i] for i in f]
                _KLI_TRIS.append((min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q), q))
    for x0, y0, x1, y1, q in _KLI_TRIS:
        if x0 <= x <= x1 and y0 <= y <= y1:
            (ax, ay, az), (bx, by, bz), (cx, cy, cz) = q[0][:3], q[1][:3], q[2][:3]
            d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
            if abs(d) < 1e-12:
                continue
            l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d
            l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d
            if l1 >= -1e-6 and l2 >= -1e-6 and l1 + l2 <= 1 + 1e-6:
                return l1 * az + l2 * bz + (1 - l1 - l2) * cz
    return float('-inf')


def road_paint():
    """The paint on the two drives off 백양로 (tools/build_campus.py RD_PAINT: campus.json `road_paint`; reference/고증/2.9.1
    「노면의 선과 길가 나무」): the yellow edge and middle lines, the zebra crossings' stripes and a stop line as strips
    cut every half metre and laid 3 cm over the ground the web app draws, as the car parks' bays are (parking_lines); a
    dashed line 2.5 m on, 4 m off (blender/road.py's apron lines).  The humps of the 1997 photos, narrow painted ones:
    1.8 m along the road, 9 cm high with a flat top, blocks of yellow and white 0.9 m across (백양로's bump by the gate)."""
    P = CAMPUS.get('road_paint')
    if not P:
        return []
    mb = MeshBuilder('lm_road_paint')
    mats = {'white': 'paint_white', 'yellow': 'paint_yellow', 'yellow_dash': 'paint_yellow',
            'band': 'asphalt_band'}                        # (the darker strips across the lane at 북문's fork)
    for ln in P.get('lines', []):
        hw, mat, dash = ln.get('w', 0.15) / 2, mats[ln['kind']], ln['kind'].endswith('_dash')
        pts = [ln['pts'][0]]
        for a, b in zip(ln['pts'], ln['pts'][1:]):                 # (a point every half metre at most)
            n = max(1, int(math.ceil(math.dist(a, b) / 0.5)))
            pts += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
        zs = [ground_top(x, y) + 0.03 for x, y in pts]
        acc = 0.0
        for k, ((xa, ya), (xb, yb)) in enumerate(zip(pts, pts[1:])):
            L = math.hypot(xb - xa, yb - ya)
            mid = acc + L / 2
            acc += L
            if L < 1e-4 or (dash and (mid % 6.5) > 2.5):
                continue
            # (the strip's sides square to the line's own run there, so that a bend stays as wide)
            (x0, y0), (x1, y1) = pts[max(k - 1, 0)], pts[min(k + 2, len(pts) - 1)]
            d = math.hypot(x1 - x0, y1 - y0) or 1.0
            nx, ny = -(y1 - y0) / d * hw, (x1 - x0) / d * hw
            if ln['kind'] == 'band':                      # (wide, and across slopes: each corner on the ground)
                C = [(xa - nx, ya - ny), (xb - nx, yb - ny), (xb + nx, yb + ny), (xa + nx, ya + ny)]
                mb.quad(*[(x, y, ground_top(x, y) + 0.025) for x, y in C], mat)
                continue
            mb.quad((xa - nx, ya - ny, zs[k]), (xb - nx, yb - ny, zs[k + 1]), (xb + nx, yb + ny, zs[k + 1]), (xa + nx, ya + ny, zs[k]), mat)
    for h in P.get('humps', []):
        (cx, cy), (tx, ty), half, ln_ = h['xy'], h['t'], h['half'], h.get('len', 1.8)
        nx, ny = -ty, tx
        prof = [(-ln_ / 2, 0.02), (-ln_ / 2 + 0.4, 0.09), (ln_ / 2 - 0.4, 0.09), (ln_ / 2, 0.02)]
        o, k = -half, 0
        while o < half - 0.01:
            o1 = min(half, o + 0.9)
            mat = 'paint_yellow' if k % 2 else 'paint_white'
            V = lambda oo, dd, zz: (lambda x, y: (x, y, ground_top(x, y) + zz))(cx + nx * oo + tx * dd, cy + ny * oo + ty * dd)
            for (d0, z0), (d1, z1) in zip(prof, prof[1:]):
                mb.quad(V(o, d0, z0), V(o, d1, z1), V(o1, d1, z1), V(o1, d0, z0), mat)
            o, k = o1, k + 1
    return [mb] if mb.faces else []


# ============================================================================= 정구장 (tennis courts)
def tennis():
    """The two fenced blocks of courts south-west of 공학관 (tools/build_campus.py TENNIS; 1990/1995 maps no. 47, the
    1995 aerial photo): red clay to the west, green hard courts east of them, each block a level pad on the slope with
    a low kerb, three courts side by side (doubles courts 10.97 x 23.77 m with their singles lines), nets on posts, and
    a 3.6 m chain-link fence on steel posts round the block."""
    T = CAMPUS.get('statues', {}).get('tennis')
    if not T:
        return []
    out = []
    for k, pd in enumerate(T['pads']):
        mb = MeshBuilder('lm_tennis_%d' % k)
        mb.xf = local_frame(T['o'][0], T['o'][1], T['rot'], pd['h'])
        (u0, u1), (v0, v1) = pd['u'], pd['v']
        surf = 'court_clay' if pd['kind'] == 'clay' else 'court_hard'
        z = 0.08
        mb.box(((u0 + u1) / 2, (v0 + v1) / 2, (z - 1.5) / 2), (u1 - u0, v1 - v0, z + 1.5), surf, skip=('bottom',),
               mats={'sides': 'concrete'})
        mb.box(((u0 + u1) / 2, (v0 + v1) / 2, (z + 0.12 - 1.5) / 2), (u1 - u0 + 0.5, v1 - v0 + 0.5, z + 0.12 + 1.5),
               'concrete', skip=('bottom', 'top'))                                           # kerb round the pad
        lw = 0.05

        def line(x0, y0, x1, y1):
            dx, dy = x1 - x0, y1 - y0
            n = math.hypot(dx, dy) or 1
            ox, oy = -dy / n * lw / 2, dx / n * lw / 2
            mb.face([(x0 + ox, y0 + oy, z + 0.01), (x0 - ox, y0 - oy, z + 0.01), (x1 - ox, y1 - oy, z + 0.01),
                     (x1 + ox, y1 + oy, z + 0.01)], 'paint_white')
        n_ = pd['courts']
        cw = (u1 - u0) / n_
        cy = (v0 + v1) / 2
        for i in range(n_):
            cx = u0 + cw * (i + 0.5)
            hw, hs, hl, sv = 10.97 / 2, 8.23 / 2, 23.77 / 2, 6.40
            for x in (-hw, -hs, hs, hw):
                line(cx + x, cy - hl, cx + x, cy + hl)
            for y in (-hl, hl):
                line(cx - hw, cy + y, cx + hw, cy + y)
            for y in (-sv, sv):
                line(cx - hs, cy + y, cx + hs, cy + y)
            line(cx, cy - sv, cx, cy + sv)
            for y in (-hl, hl):                                       # centre marks
                line(cx, cy + y, cx, cy + y + (0.1 if y < 0 else -0.1))
            # the net: posts 0.914 m outside the doubles lines, the cord 1.07 m up sagging to 0.914 at the strap
            px = hw + 0.914
            for sg in (-1, 1):
                mb.cylinder((cx + sg * px, cy), 0.04, z, z + 1.07, 'metal_green', seg=8)
            for j in range(8):
                xa, xb = -px + 2 * px * j / 8, -px + 2 * px * (j + 1) / 8
                ha = 1.07 - 0.156 * (1 - (xa / px) ** 2)
                hb = 1.07 - 0.156 * (1 - (xb / px) ** 2)
                mb.face([(cx + xa, cy, z + 0.03), (cx + xb, cy, z + 0.03), (cx + xb, cy, z + hb - 0.06), (cx + xa, cy, z + ha - 0.06)], 'net_mesh')
                mb.face([(cx + xa, cy, z + ha - 0.07), (cx + xb, cy, z + hb - 0.07), (cx + xb, cy, z + hb), (cx + xa, cy, z + ha)], 'paint_white')
                mb.face([(cx + xa, cy, z + ha), (cx + xb, cy, z + hb), (cx + xb, cy, z + hb - 0.07), (cx + xa, cy, z + ha - 0.07)], 'paint_white')
        # the fence: posts every 3 m round the pad, rails top and bottom, chain-link between
        H = 3.6
        ring = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        for (xa, ya), (xb, yb) in zip(ring, ring[1:] + ring[:1]):
            Ls = math.hypot(xb - xa, yb - ya)
            m = max(1, int(round(Ls / 3.0)))
            for j in range(m + 1):
                x, y = xa + (xb - xa) * j / m, ya + (yb - ya) * j / m
                if j < m:
                    mb.cylinder((x, y), 0.045, z - 0.1, z + H, 'metal_green', seg=6)
            for zz in (z + 0.1, z + H - 0.05):
                mb.box(((xa + xb) / 2, (ya + yb) / 2, zz), (abs(xb - xa) + 0.05, abs(yb - ya) + 0.05, 0.05), 'metal_green')
            mb.face([(xa, ya, z + 0.05), (xb, yb, z + 0.05), (xb, yb, z + H), (xa, ya, z + H)], 'fence_mesh')
        out.append(mb)
    return out
