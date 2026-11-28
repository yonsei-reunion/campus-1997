"""창천교회 (연세로 동쪽, 굴다리 남동쪽: reference/고증/4.8_정문_밖.md 「창천교회」): the red-brick hall as it stood in 1997
and stands now, in place of the town's box with a gable and two plain towers.

Where it stands, how long and wide it is and how high its copings are come from the scans of 1997-07-28 (four frames,
the white copings and the crosses solved as rays: tools/gate_town.py CHURCH is the box from the towers' west faces to
the east gable and over the towers' outer faces).  What it looks like is read off the oblique air photo of the 1990s
(reference/1990년대_캠퍼스_항공사진_어제의_신촌캠퍼스.jpg), the 1996 photos from 노고산동 (52004 · 52006) and the Kakao
roadview of 2008-08-03, 2008-11-12 and 2009-03-02 (looked at, not kept: reference/출처.txt), levelled by their upright
edges; the heights between the scans' are the roadview's west view scaled by the front's width:
- the west front: a tower 5.7 m square on each corner, clasping buttresses up its corners, two string courses, small
  white-framed lancets in pairs and three under the top; over the shaft four corner turrets with white caps round a
  narrower, taller lantern with an open arch each way and four small pinnacles, a slender slate spire and a white
  cross, its arm across the front.  Between the towers the gable wall, in it a great white stone arch with a rose of
  pictured glass (a dark figure on pale glass under deep blue) over two tall dark lancets, a slit in the gable; before it a shallow white stone porch of three pointed
  arches, wider than the gap between the towers, its parapet cut in crossing diagonals, four white pinnacles on it
- the long walls: seven bays, a brick pier between each two and on the east corner (5.57 m apart, the first 4.5 m
  from the tower) that rises over the parapet as a small capped pinnacle (the air photo's white dots along the
  eaves), a lower post between each two; in every bay two tall lancets in white frames, three slits under the
  parapet over each, a pierced brick panel under each sill, the ground floor's barred windows under them.  The
  north wall the same (the roadview of 2026-07, the only one of that side); the east wall a plain brick gable
- the roof: grey-green slates, the ridge along the hall
Nothing here draws from a random stream (blender/town.py house() still takes the old box's draws)."""
import math
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

BR, ST, SL, GL, DK = 'brick_church97', 'stone_white', 'slate_church97', 'church97', 'trim_black'
LANCET_RISE = 0.9            # a lancet's arch rises this much of its width (tools/make_textures.py church97_tex)
CELLS = dict(nave=(0, 0, 192, 768), west=(192, 0, 256, 768), rose=(448, 0, 256, 256), low=(448, 256, 256, 192),
             door=(704, 0, 192, 384), parapet=(448, 448, 576, 128))        # (make_textures.py CHURCH97_CELLS)

# heights over the front yard (m; the yard 21.2 m over the sea in the scans).  From the scans: the long walls' coping
# 22.65, the gables' coping 28.4, the crosses' arms 47.25, the ridge 27.1 (26.3 - 27.8), a white rim on the towers 28.2.
# The rest between them from the two 1996 photos' 1600 px copies (reference/고증/4.8.5.2 「1996년 사진으로 읽은 것」): the one
# taken on the railway west of the bridge (52191: its camera solved from the north wall's piers, the towers' corner
# and the gable, the horizon at the rails' vanishing point) and the telephoto from 그레이스백화점's roof (52172: scaled
# by the scans' cross arm and coping); the two agree within 0.35 m on the towers.  The cornice is the scans' rim
Z_STR1, Z_STR2, Z_SHAFT = 10.4, 20.8, 28.2          # the towers' two string courses and the cornice on the shaft
# (the lantern 4.9 m tall and its corner turrets 3.3 m: 52191, and 52172 from 그레이스백화점's roof; the roadview's first
# reading of 7 m took the lantern for as far back as the spire's point)
Z_TURRET, Z_LANT, Z_TIP, Z_ARM, Z_CROSS = 31.9, 33.5, 45.6, 47.25, 48.0
Z_PAR = 22.65                                       # the long walls' parapet
Z_RIDGE, Z_GABLE, Z_GABLE0 = 27.6, 28.4, 23.1       # the ridge; the gables' coping at the point and at the corners
TOW_V, TOW_U = 5.7, 5.8                             # a tower across the front and along the hall
FRONT_IN = 1.15                                     # the gable wall behind the towers' west faces
NAVE_IN = 0.575                                     # the long walls behind the towers' outer faces (0.7 north, 0.45 south)
BAYS, BAY0, PITCH = 7, 4.5, 5.57                    # the piers: the first from the tower's east face, then apart
WIN = (6.25, 15.7, 1.75, 1.1)                       # the nave's lancets: sill, point, width over the frame, off the bay's middle
ROWS = ((6.1, 9.3), (11.2, 14.5), (16.7, 19.8))     # the towers' pairs of small lancets; three more under the cornice
ROW3 = (21.9, 25.1, 25.8)
# the porch (the scans' west frames of 1996 - 1999: its foot 1.25 m before the towers' faces, 14.7 m long, its middle
# 0.45 m south of the hall's; four pinnacles 4.63 m apart, the end ones 0.41 m in from its ends; the line the scans
# read at 6.8 m is the parapet's top, as the 1996 photo from the railway has it once its horizon is the rails'
# vanishing point; the cornice under the carved panel, the arches' points and the pinnacles' tips are that photo's;
# a darker strip 0.85 m wide lies before it on the yard: the stone steps of the photo of about 2005, two or three over
# the porch's width.  #259: the floor 0.45 m over the yard, three risers of 0.15 m in that strip)
PORCH = dict(out=1.25, w=14.7, c=-0.45, pitch=4.627, end=0.41, arch=(3.3, 2.9, 4.4), roof=5.3, par=7.0, pin=8.9, apron=0.85,
             floor=0.45, risers=3)
# what stands on the ground beside the hall in the scans (campus x, y): two round machines 1.6 m across and 2.0 m high
# off the north-east corner (the first's top 24.6 m over the sea in six pairs, the second taken for its like), a white
# box 2.4 x 2.2 m and 2.0 m high off the south-east corner (1996 - 1999)
ROUND = [(-2.4, -520.2), (-0.2, -520.2)]
SHED = (-3.9, -544.6, 2.4, 2.2, 2.0)
ARCH = dict(w=9.8, z0=6.7, spring=18.0, top=24.0)   # the great white arch
BIG = (8.9, 18.0, 3.4, 0.75)                        # its two lancets: sill, point, width, the stone between them
ROSE = (19.3, 1.4)                                  # the rose: middle, radius of the glass


def _cell(name, u0=0.0, u1=1.0, v0=0.0, v1=1.0, pad=2.0):
    """uv box of a part of an atlas cell: u across it, v from its top down (0 .. 1 of the cell)"""
    x, y, w, h = CELLS[name]
    return ((x + pad + (w - 2 * pad) * u0) / 1024, (x + pad + (w - 2 * pad) * u1) / 1024,
            1 - (y + pad + (h - 2 * pad) * v1) / 1024, 1 - (y + pad + (h - 2 * pad) * v0) / 1024)


def _arch(s0, s1, z0, z1, rise=None, n=6):
    """a pointed opening between s0 and s1 from z0 to its point z1, counter-clockwise seen from outside"""
    w = s1 - s0
    rise = LANCET_RISE * w if rise is None else rise
    zs = z1 - rise
    R = (0.25 * w * w + rise * rise) / w
    th = math.asin(min(1.0, rise / R))
    pts = [(s0, z0), (s1, z0)]
    for k in range(n + 1):
        a = th * k / n
        pts.append((s1 - R + R * math.cos(a), zs + R * math.sin(a)))
    for k in range(1, n + 1):
        a = math.pi - th + th * k / n
        pts.append((s0 + R + R * math.cos(a), zs + R * math.sin(a)))
    return pts


def _inset(loop, d):
    """a convex loop moved in by d (each corner along its bisector)"""
    n = len(loop)
    out = []
    for i in range(n):
        p, a, b = Vector(loop[i]), Vector(loop[i - 1]), Vector(loop[(i + 1) % n])
        e0, e1 = (p - a).normalized(), (b - p).normalized()
        n0, n1 = Vector((-e0.y, e0.x)), Vector((-e1.y, e1.x))        # (to the left: inwards of a counter-clockwise loop)
        m = n0 + n1
        if m.length < 1e-6:
            m = n0
        m = m.normalized()
        out.append(tuple(p + m * (d / max(0.35, m.dot(n0)))))
    return out


class Church:
    def __init__(self, mb, b, ground):
        self.mb = mb
        cx, cy, self.L, self.W, ang, self.base = b[:6]
        self.c, self.s, self.ang = math.cos(ang), math.sin(ang), ang
        self.o = (cx, cy)
        self.ground = ground
        # the front yard's level: the ground 2 - 6 m before the west front
        self.zf = sum(ground(*self.xy(-self.L / 2 - d, v)) for d in (2.0, 6.0) for v in (-6.0, 0.0, 6.0)) / 6

    # -- the frame: u east along the hall, v north across it, z over the front yard
    def xy(self, u, v):
        return self.o[0] + u * self.c - v * self.s, self.o[1] + u * self.s + v * self.c

    def P(self, u, v, z):
        x, y = self.xy(u, v)
        return (x, y, self.zf + z)

    def zb(self):
        return self.base - self.zf - 0.2            # (the walls' feet: under the lowest corner's ground)

    # -- a wall's plane: from a to b (u, v), the outside on the right; s runs from a, `out` off the plane outwards
    def plane(self, a, b):
        a, b = Vector(a), Vector(b)
        L = (b - a).length
        t = (b - a) / L
        n = Vector((t.y, -t.x))
        return lambda s, z, out=0.0: self.P(a.x + t.x * s + n.x * out, a.y + t.y * s + n.y * out, z), L

    def poly(self, pl, loops, mat, out=0.0, uv=None, back=False):
        """a flat face in the plane pl over the first loop of (s, z) with the others as holes; uv(s, z) or metric"""
        vs = [Vector((p[0], p[1], 0)) for lp in loops for p in lp]
        for tri in tessellate_polygon([[Vector((p[0], p[1], 0)) for p in lp] for lp in loops]):
            q = [vs[k] for k in tri]
            ccw = (q[1] - q[0]).cross(q[2] - q[0]).z > 0
            if ccw == back:
                q = q[::-1]
            self.mb.face([pl(p.x, p.y, out) for p in q], mat, uvs=[uv(p.x, p.y) for p in q] if uv else None)

    def facing(self, pts, c, toward):
        """the face turned to look at the point c (or away from it)"""
        n = Vector((0.0, 0.0, 0.0))
        for i in range(len(pts)):                                       # (Newell)
            p, q = Vector(pts[i]), Vector(pts[(i + 1) % len(pts)])
            n += Vector(((p.y - q.y) * (p.z + q.z), (p.z - q.z) * (p.x + q.x), (p.x - q.x) * (p.y + q.y)))
        m = sum((Vector(p) for p in pts), Vector()) / len(pts)
        return pts if (n.dot(Vector(c) - m) > 0) == toward else pts[::-1]

    def rim(self, pl, loop, o0, o1, mat, closed=True, inward=True):
        """the strip between a loop at depth o0 and the same loop at o1: a reveal looking into the loop, or an edge
        looking out of it"""
        n = len(loop)
        c = pl(sum(p[0] for p in loop) / n, sum(p[1] for p in loop) / n, (o0 + o1) / 2)
        for i in range(n if closed else n - 1):
            p, q = loop[i], loop[(i + 1) % n]
            f = [pl(p[0], p[1], o0), pl(p[0], p[1], o1), pl(q[0], q[1], o1), pl(q[0], q[1], o0)]
            self.mb.face(self.facing(f, c, inward), mat)

    def glazed(self, pl, loop, cell, frame=0.14, proud=0.05, rec=0.22, part=None, frame_mat=ST):
        """a window in the plane: returns its hole for the wall; lays the stone frame round it standing `proud` of the
        wall, the reveal behind it and the glass `rec` in, the glass taking the atlas cell (part: only so much of the
        cell from its top as keeps the panes' shape, for the small lancets)"""
        inner = _inset(loop, frame)
        self.poly(pl, [loop, inner[::-1]], frame_mat, out=proud)
        self.rim(pl, loop, proud, 0.0, frame_mat, inward=False)
        self.rim(pl, inner, proud, -rec, frame_mat)
        s0, s1 = min(p[0] for p in inner), max(p[0] for p in inner)
        z0, z1 = min(p[1] for p in inner), max(p[1] for p in inner)
        x, y, w, h = CELLS[cell]
        vmax = min(1.0, (z1 - z0) / (s1 - s0) * w / h) if part else 1.0
        u0, u1, v0, v1 = _cell(cell, v1=vmax)
        self.mb.face([pl(p[0], p[1], -rec) for p in inner], GL,
                     uvs=[(u0 + (u1 - u0) * (p[0] - s0) / (s1 - s0), v0 + (v1 - v0) * (p[1] - z0) / (z1 - z0)) for p in inner])
        return inner

    def box(self, u, v, z0, z1, su, sv, mat, **kw):
        x, y = self.xy(u, v)
        self.mb.box((x, y, self.zf + (z0 + z1) / 2), (su, sv, z1 - z0), mat, rotz=self.ang, **kw)

    def pyramid(self, u, v, z0, z1, hu, hv, mat):
        c = [(u - hu, v - hv), (u + hu, v - hv), (u + hu, v + hv), (u - hu, v + hv)]
        for i in range(4):
            a, b = c[i], c[(i + 1) % 4]
            self.mb.face([self.P(a[0], a[1], z0), self.P(b[0], b[1], z0), self.P(u, v, z1)], mat)

    def pinnacle(self, u, v, z0, z1, half, cap, mat=BR, cap_mat=ST):
        """a square post with a pyramid cap on a thin slab"""
        self.box(u, v, z0, z1, 2 * half, 2 * half, mat, skip=('bottom', 'top'))
        self.box(u, v, z1, z1 + 0.12, 2 * half + 0.16, 2 * half + 0.16, cap_mat, skip=('bottom',))
        self.pyramid(u, v, z1 + 0.12, z1 + 0.12 + cap, half, half, cap_mat)

    # ------------------------------------------------------------------ the towers
    def tower(self, side):
        L, W = self.L, self.W
        u0, u1 = -L / 2, -L / 2 + TOW_U
        v0, v1 = (W / 2 - TOW_V, W / 2) if side > 0 else (-W / 2, -W / 2 + TOW_V)
        zb = self.zb()
        corners = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]             # counter-clockwise: south, east, north, west faces
        outer = {3, 2 if side > 0 else 0}                              # (the west face and the one away from the hall)
        for i in range(4):
            a, b = corners[i], corners[(i + 1) % 4]
            pl, Lw = self.plane(a, b)
            holes = []
            mid = Lw / 2
            if i in outer:
                for z0, z1 in ROWS:
                    for k in (-1, 1):
                        m = mid + k * 1.25
                        holes.append(self.glazed(pl, _arch(m - 0.44, m + 0.44, z0, z1), 'nave', frame=0.1, proud=0.04,
                                                 rec=0.15, part=True))
            if i in outer or i == 1:                                   # (three under the cornice, the middle one taller)
                for k in (-1, 0, 1):
                    m = mid + k * 1.25
                    holes.append(self.glazed(pl, _arch(m - 0.42, m + 0.42, ROW3[0], ROW3[2] if k == 0 else ROW3[1]), 'nave',
                                             frame=0.1, proud=0.04, rec=0.15, part=True))
            self.poly(pl, [[(0, zb), (Lw, zb), (Lw, Z_SHAFT), (0, Z_SHAFT)]] + [h[::-1] for h in holes], BR)
        uc, vc = (u0 + u1) / 2, (v0 + v1) / 2
        # the clasping buttresses, the string courses and the cornice over them, the deck
        for cu, cv in corners:
            du, dv = (1 if cu > uc else -1), (1 if cv > vc else -1)
            self.box(cu - du * 0.35, cv - dv * 0.35, zb, Z_SHAFT, 1.1, 1.1, BR, skip=('bottom', 'top'))
            self.pinnacle(cu - du * 0.35, cv - dv * 0.35, Z_SHAFT, Z_TURRET, 0.45, 1.8)
        for z, h, o in ((Z_STR1 - 0.08, 0.16, 0.28), (Z_STR2 - 0.08, 0.16, 0.28), (Z_SHAFT - 0.06, 0.12, 0.4)):
            self.box(uc, vc, z, z + h, TOW_U + 2 * o, TOW_V + 2 * o, ST)
        # (the cornice: brick corbelled out under a thin stone line, as the 1996 photo from the railway has it)
        self.box(uc, vc, Z_SHAFT - 0.75, Z_SHAFT - 0.4, TOW_U + 0.5, TOW_V + 0.5, BR, skip=('top',))
        self.box(uc, vc, Z_SHAFT - 0.4, Z_SHAFT - 0.06, TOW_U + 0.68, TOW_V + 0.68, BR, skip=('top',))
        # the lantern: an open arch each way in two orders (the 1996 photo from the railway, 1600 px), a small pinnacle
        # on each corner, the spire and the cross
        hl = 1.75
        lc = [(uc - hl, vc - hl), (uc + hl, vc - hl), (uc + hl, vc + hl), (uc - hl, vc + hl)]
        for i in range(4):
            pl, Lw = self.plane(lc[i], lc[(i + 1) % 4])
            outer = _arch(Lw / 2 - 0.65, Lw / 2 + 0.65, Z_SHAFT + 0.7, Z_LANT - 0.9)
            op = _arch(Lw / 2 - 0.45, Lw / 2 + 0.45, Z_SHAFT + 0.7, Z_LANT - 1.15)
            self.poly(pl, [[(0, Z_SHAFT), (Lw, Z_SHAFT), (Lw, Z_LANT), (0, Z_LANT)], outer[::-1]], BR)
            self.rim(pl, outer, 0.0, -0.15, BR)
            self.poly(pl, [outer, op[::-1]], BR, out=-0.15)
            self.rim(pl, op, -0.15, -0.45, BR)
            self.mb.face([pl(p[0], p[1], -0.45) for p in op], DK)
            self.pinnacle(*lc[i], Z_LANT - 1.6, Z_LANT + 0.1, 0.28, 1.2)
        self.box(uc, vc, Z_LANT, Z_LANT + 0.18, 2 * hl + 0.3, 2 * hl + 0.3, ST, skip=('bottom',))
        r, n = 1.45, 8
        ring = [(uc + r * math.cos(2 * math.pi * (k + 0.5) / n), vc + r * math.sin(2 * math.pi * (k + 0.5) / n)) for k in range(n)]
        for k in range(n):
            a, b = ring[k], ring[(k + 1) % n]
            self.mb.face([self.P(a[0], a[1], Z_LANT + 0.18), self.P(b[0], b[1], Z_LANT + 0.18), self.P(uc, vc, Z_TIP)], SL)
        # a small gabled lucarne low on each main face of the spire (the 1996 photo from the railway, its west face)
        z0l, z1l, zrl, hw = Z_LANT + 3.7, Z_LANT + 4.4, Z_LANT + 4.75, 0.22
        rin = r * math.cos(math.pi / n) * (1 - (z0l - Z_LANT - 0.18) / (Z_TIP - Z_LANT - 0.18)) - 0.25
        rout = rin + 0.55
        for du, dv in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            tu, tv = -dv, du                                           # (across the lucarne's face)
            P_ = lambda rr_, s_, z_: self.P(uc + du * rr_ + tu * s_, vc + dv * rr_ + tv * s_, z_)
            front = [P_(rout, -hw, z0l), P_(rout, hw, z0l), P_(rout, hw, z1l), P_(rout, 0, zrl), P_(rout, -hw, z1l)]
            c_ = P_(rin, 0, z1l)
            self.mb.face(self.facing(front, c_, False), SL)
            win = [P_(rout + 0.02, -0.12, z0l + 0.12), P_(rout + 0.02, 0.12, z0l + 0.12), P_(rout + 0.02, 0.12, z1l - 0.05),
                   P_(rout + 0.02, -0.12, z1l - 0.05)]
            self.mb.face(self.facing(win, c_, False), DK)
            for s_ in (-hw, hw):
                side = [P_(rin, s_, z0l), P_(rout, s_, z0l), P_(rout, s_, z1l), P_(rin, s_, z1l)]
                self.mb.face(self.facing(side, c_, False), SL)
                roof = [P_(rin, s_ * 1.15, z1l - 0.04), P_(rout + 0.06, s_ * 1.15, z1l - 0.04), P_(rout + 0.06, 0, zrl), P_(rin, 0, zrl)]
                self.mb.face(self.facing(roof, P_(rin, 0, z0l), False), SL)
        self.box(uc, vc, Z_TIP - 0.6, Z_CROSS, 0.16, 0.16, 'paint_white', skip=('bottom',))
        self.box(uc, vc, Z_ARM - 0.08, Z_ARM + 0.08, 0.16, 1.1, 'paint_white')

    # ------------------------------------------------------------------ the long walls and the roof
    def nave(self):
        L, W = self.L, self.W
        zb = self.zb()
        ut = -L / 2 + TOW_U
        ve = W / 2 - NAVE_IN
        piers = [ut + BAY0 + PITCH * k for k in range(BAYS)]             # (the last on the east corner)
        piers[-1] = min(piers[-1], L / 2 - 0.6)
        mids = [(a_ + b_) / 2 for a_, b_ in zip([ut] + piers[:-1], piers)]            # (u of each bay's middle)
        mids[0] = ut + (BAY0 - 0.65) / 2 + 0.05                         # (the first bay: narrower, its two windows closer)
        z0w, z1w, ww, off = WIN
        for side in (-1, 1):
            a, b = ((ut, -ve), (L / 2, -ve)) if side < 0 else ((L / 2, ve), (ut, ve))
            pl, Lw = self.plane(a, b)
            holes = []
            for su in mids:
                mid = su - ut if side < 0 else L / 2 - su
                # (the ground floor's windows sit over the ground where they are: the lane climbs east)
                g = self.ground(*self.xy(su, side * (ve + 1.0))) - self.zf
                o_ = 0.92 if su == mids[0] else off
                for m in (mid - o_, mid + o_):
                    holes.append(self.glazed(pl, _arch(m - ww / 2, m + ww / 2, z0w, z1w), 'nave'))
                    t_ = min(g + 3.1, z0w - 2.8)                       # (under the pierced panel where the ground is high)
                    lo = [(m - 0.85, t_ - 1.3), (m + 0.85, t_ - 1.3), (m + 0.85, t_), (m - 0.85, t_)]
                    holes.append(self.glazed(pl, lo, 'low', frame=0.1, proud=0.04, rec=0.15))
                    for r in range(11):                                # (the pierced brick panel under the sill)
                        for c_ in range(3):
                            if (r + c_) % 2:
                                continue
                            s0, zz = m - 0.27 + 0.2 * c_, z0w - 2.6 + 0.19 * r
                            self.mb.face([pl(s0, zz, 0.02), pl(s0 + 0.14, zz, 0.02), pl(s0 + 0.14, zz + 0.13, 0.02), pl(s0, zz + 0.13, 0.02)], DK)
                    for j in (-1, 0, 1):                               # (the slits under the parapet)
                        sl = [(m + j * 0.28 - 0.06, Z_PAR - 1.4), (m + j * 0.28 + 0.06, Z_PAR - 1.4), (m + j * 0.28 + 0.06, Z_PAR - 0.6), (m + j * 0.28 - 0.06, Z_PAR - 0.6)]
                        self.mb.face([pl(p[0], p[1], 0.02) for p in sl], DK)
            self.poly(pl, [[(0, zb), (Lw, zb), (Lw, Z_PAR), (0, Z_PAR)]] + [h[::-1] for h in holes], BR)
            # the parapet's back and coping; the piers with their caps, a lower post between each two
            pb, _ = self.plane(b, a)
            self.poly(pb, [[(0, Z_PAR - 0.9), (Lw, Z_PAR - 0.9), (Lw, Z_PAR), (0, Z_PAR)]], BR, out=0.3)
            um = (ut + L / 2) / 2
            self.box(um, side * (ve - 0.15), Z_PAR, Z_PAR + 0.14, Lw, 0.5, ST, skip=('bottom',))
            for su in piers:
                self.box(su, side * (ve + 0.05), zb, Z_PAR, 1.3, 0.6, BR, skip=('bottom', 'top'))
                self.pinnacle(su, side * (ve + 0.05), Z_PAR, Z_PAR + 0.5, 0.5, 1.4, cap_mat=ST)
            for su in mids:
                self.box(su, side * (ve - 0.12), Z_PAR + 0.14, Z_PAR + 0.6, 0.5, 0.5, BR, skip=('bottom',), mats={'top': ST})
        # the roof: slates from the gutters behind the parapets to the ridge
        ug, vr, ze = -L / 2 + FRONT_IN, ve - 0.3, Z_PAR - 0.9
        self.mb.face([self.P(ug, -vr, ze), self.P(L / 2, -vr, ze), self.P(L / 2, 0, Z_RIDGE), self.P(ug, 0, Z_RIDGE)], SL)
        self.mb.face([self.P(L / 2, vr, ze), self.P(ug, vr, ze), self.P(ug, 0, Z_RIDGE), self.P(L / 2, 0, Z_RIDGE)], SL)
        # the east wall: a plain brick gable between the corner piers (no photo shows it)
        pl, Lw = self.plane((L / 2, -ve), (L / 2, ve))
        zg = Z_GABLE0 - 0.16
        self.poly(pl, [[(0, zb), (Lw, zb), (Lw, zg), (Lw / 2, Z_GABLE - 0.16), (0, zg)]], BR)
        self.gable_coping(L / 2, ve, zg, out=1)

    def gable_coping(self, u, ve, zg, out):
        """a stone coping up the two rakes of the gable wall at u, `out` the way the wall looks along u (1 east, -1 west)"""
        ua, ub = u + out * 0.06, u - out * 0.45
        for sgn in (-1, 1):
            a, b = Vector((sgn * ve, zg)), Vector((0.0, Z_GABLE - 0.16))
            t = (b - a).normalized()
            up = Vector((-t.y, t.x))
            if up.y < 0:
                up = -up
            q = [a, b, b + up * 0.16, a + up * 0.16]                    # (v, z): the rake's top edge and 0.16 m over it
            c = self.P((ua + ub) / 2, (a.x + b.x) / 2, (a.y + b.y) / 2 + 0.08)
            for uu in (ua, ub):
                self.mb.face(self.facing([self.P(uu, p.x, p.y) for p in q], c, False), ST)
            for i, j in ((3, 2), (0, 3), (1, 2)):
                f = [self.P(ua, q[i].x, q[i].y), self.P(ua, q[j].x, q[j].y), self.P(ub, q[j].x, q[j].y), self.P(ub, q[i].x, q[i].y)]
                self.mb.face(self.facing(f, c, False), ST)

    # ------------------------------------------------------------------ the west front between the towers
    def front(self):
        L, W = self.L, self.W
        zb = self.zb()
        ug = -L / 2 + FRONT_IN
        vt = W / 2 - TOW_V                                              # (the towers' inner faces)
        pl, Lw = self.plane((ug, vt), (ug, -vt))                        # (seen from the west: s runs south)
        mid = Lw / 2
        # the great arch: white stone set 0.25 m into the brick, the rose over two lancets in it
        A = ARCH
        big = _arch(mid - A['w'] / 2, mid + A['w'] / 2, A['z0'], A['top'], rise=A['top'] - A['spring'], n=10)
        ve = W / 2 - NAVE_IN
        zg = Z_GABLE - 0.16 - (Z_GABLE - Z_GABLE0) * vt / ve                # (the rake where it meets the towers)
        slit = _arch(mid - 0.28, mid + 0.28, 24.3, 25.7)
        self.poly(pl, [[(0, zb), (Lw, zb), (Lw, zg), (mid, Z_GABLE - 0.16), (0, zg)], big[::-1], slit[::-1]], BR)
        self.rim(pl, slit, 0.0, -0.2, BR)
        self.mb.face([pl(p[0], p[1], -0.2) for p in slit], DK)
        self.rim(pl, big, 0.0, -0.25, ST)
        z0, z1, w, gap = BIG
        holes = []
        for k in (-1, 1):
            m = mid + k * (gap + w) / 2
            holes.append(self.glazed(lambda s, z, out=0.0: pl(s, z, out - 0.25), _arch(m - w / 2, m + w / 2, z0, z1), 'west',
                                     frame=0.12, proud=0.06, rec=0.25))
        zr, rr = ROSE
        circ = [(mid + (rr + 0.32) * math.cos(2 * math.pi * k / 24), zr + (rr + 0.32) * math.sin(2 * math.pi * k / 24)) for k in range(24)]
        inner = [(mid + rr * math.cos(2 * math.pi * k / 24), zr + rr * math.sin(2 * math.pi * k / 24)) for k in range(24)]
        self.poly(pl, [circ, inner[::-1]], ST, out=-0.19)
        self.rim(pl, circ, -0.19, -0.25, ST, inward=False)
        self.rim(pl, inner, -0.19, -0.5, ST)
        u0, u1, v0, v1 = _cell('rose', pad=4.0)
        self.mb.face([pl(p[0], p[1], -0.5) for p in inner], GL,
                     uvs=[((u0 + u1) / 2 + (u1 - u0) / 2 * 0.96 * (p[0] - mid) / rr, (v0 + v1) / 2 + (v1 - v0) / 2 * 0.96 * (p[1] - zr) / rr) for p in inner])
        self.poly(pl, [big, inner[::-1]] + [h[::-1] for h in holes], ST, out=-0.25)
        self.gable_coping(ug, vt, zg, out=-1)
        # the doors under the porch
        for k in (-1, 0, 1):
            m = mid - PORCH['c'] + k * PORCH['pitch']
            f = PORCH['floor']
            d = [(m - 1.1, f + 0.04), (m + 1.1, f + 0.04), (m + 1.1, f + 3.5), (m - 1.1, f + 3.5)]
            u0, u1, v0, v1 = _cell('door')
            self.mb.face([pl(p[0], p[1], 0.05) for p in d], GL, uvs=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
            self.box(ug - 0.08, -(m - mid), f + 3.5, f + 3.72, 0.16, 2.6, ST)
        self.porch(ug)

    def porch(self, ug):
        """the porch: a front wall of three arches 1.25 m before the towers' faces, longer than the gap between them,
        a short wall at each end back to the tower's face; its roof, the parapet over it, the pinnacles"""
        L = self.L
        p = PORCH
        hw, c, uw, ut = p['w'] / 2, p['c'], -L / 2 - p['out'], -L / 2
        aw, zs, za = p['arch']
        th = 0.5                                                        # (the walls' thickness)
        piers = [p['end'] + p['pitch'] * k for k in range(4)]           # (along the front from its north end)

        def arcade(pl, Lw, mids, w, back=False, out=0.0):
            """a wall from the floor to the parapet's top with pointed openings down to the floor"""
            loop = [(0, 0.0)]
            ops = []
            for m in mids:
                op = _arch(m - w / 2, m + w / 2, 0.0, za, rise=za - zs)
                ops.append(op)
                loop += [op[0]] + op[:1:-1] + [op[1]]
            loop += [(Lw, 0.0), (Lw, p['par']), (0, p['par'])]
            self.poly(pl, [loop], ST, out=out, back=back)
            return ops

        faces = [((uw, c + hw), (uw, c - hw), [(a_ + b_) / 2 for a_, b_ in zip(piers, piers[1:])], list(zip(piers, piers[1:]))),   # west
                 ((uw, c - hw), (ut, c - hw), [], [(-0.1, p['out'] + 0.1)]), ((ut, c + hw), (uw, c + hw), [], [(-0.1, p['out'] + 0.1)])]
        for a, b, mids, panels in faces:
            pl, Lw = self.plane(a, b)
            ops = arcade(pl, Lw, mids, aw)
            arcade(pl, Lw, mids, aw, back=True, out=-th)
            for op in ops:
                self.rim(pl, op[1:] + op[:1], 0.0, -th, ST, closed=False)
            for k, (s0, s1) in enumerate(panels):                       # (the parapet's cut stone: the atlas cell between the pinnacles)
                u0, u1, v0, v1 = _cell('parapet', u0=k / 3 + 0.01, u1=(k + (1 if len(panels) == 3 else 0.27)) / 3 - 0.01)
                self.mb.face([pl(s0 + 0.35, p['roof'] + 0.35, 0.03), pl(s1 - 0.35, p['roof'] + 0.35, 0.03), pl(s1 - 0.35, p['par'] - 0.2, 0.03),
                              pl(s0 + 0.35, p['par'] - 0.2, 0.03)], GL, uvs=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
        um = (uw + ug) / 2
        self.box(um, c, p['roof'] - 0.2, p['roof'], ug - uw - 0.1, p['w'] - 0.1, ST)                       # (the roof and the ceiling)
        # (the floor and the steps before it: in the walked mesh, walk_parts; tools/yro97.py church_porch_piers keeps
        # the walker out of the piers)
        for z0, z1, o in ((p['roof'] - 0.12, p['roof'] + 0.12, 0.12), (p['par'], p['par'] + 0.14, 0.1)):     # (the cornice, the coping)
            self.box(uw + th / 2, c, z0, z1, th + 2 * o, p['w'] + 2 * o, ST)
            for sgn in (-1, 1):
                self.box((uw + th + ut) / 2, c + sgn * (hw - th / 2), z0, z1, ut - uw - th, th + 2 * o, ST)
        for s_ in piers:                                                # (the four pinnacles, their posts up from the cornice)
            self.pinnacle(uw + th / 2, c + hw - s_, p['roof'] + 0.12, p['par'] + 0.45, 0.33, p['pin'] - p['par'] - 0.57, mat=ST)

    def walk_parts(self, wb):
        """what the walker stands on (#259), into wb (blender/town.py: a mesh named town_bank_church): the porch's floor
        PORCH['floor'] over the yard from the steps in to the doors, the steps in the scans' darker strip before it"""
        p = PORCH
        L = self.L
        uw, ug = -L / 2 - p['out'], -L / 2 + FRONT_IN
        n, f, a = p['risers'], p['floor'], p['apron']
        P = lambda u, v, z: self.P(u, v, z)

        def slab(u0, u1, v0, v1, z0, z1, mat, top_only_sides=False):
            c = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            wb.face([P(u, v, z1) for u, v in c], mat)
            for i in range(4):
                (ua, va), (ub, vb) = c[i], c[(i + 1) % 4]
                wb.face([P(ua, va, z0), P(ub, vb, z0), P(ub, vb, z1), P(ua, va, z1)], mat)

        v0, v1 = p['c'] - p['w'] / 2, p['c'] + p['w'] / 2
        slab(uw - 0.02, ug + 0.05, v0, v1, -0.5, f + 0.03, ST)
        for k in range(n):                                              # (the lowest first: from the strip's outer edge)
            slab(uw - a + k * a / n, uw, v0, v1, -0.5, (k + 1) * f / n + 0.03, 'stone_step')

    def terrace(self, wb, deck, ground_top):
        """the paved terrace along the south wall (#259; tools/gate_town.py CHURCH_TERRACE_DECK): a deck in the ground's
        own material into wb (its height over the lane's ground by u, eased to the ground at both ends), and its low
        retaining wall of red brick with a cement coping along the lane into the church's mesh"""
        u0, u1 = deck['u']
        ve, vw = deck['v'], -self.W / 2 + NAVE_IN - 0.15                  # (the edge; in under the long wall)
        hu, hz = zip(*deck['h'])
        rw, re = deck['ramp']
        T = deck['wall']

        def interp(x):
            if x <= hu[0]:
                return hz[0]
            for (xa, za), (xb, zb) in zip(deck['h'][:-1], deck['h'][1:]):
                if x <= xb:
                    return za + (zb - za) * (x - xa) / (xb - xa)
            return hz[-1]

        def gz(u, v):
            return ground_top(*self.xy(u, v))

        def z(u, v):
            lane = gz(u, ve - 2.5)
            t = min(1.0, (u - u0) / rw, (u1 - u) / re)
            t = max(0.0, t)
            t = t * t * (3 - 2 * t)
            top = max(lane + interp(u), gz(u, v) + 0.03)
            return gz(u, v) + 0.02 + (top - gz(u, v) - 0.02) * t

        us = [u0 + k * 0.5 for k in range(int((u1 - u0) / 0.5) + 1)]
        vs = [ve + (vw - ve) * k / 6 for k in range(7)]
        Z = [[z(u, v) for u in us] for v in vs]
        for j in range(len(vs) - 1):
            for i in range(len(us) - 1):
                wb.face([(*self.xy(us[i], vs[j]), Z[j][i]), (*self.xy(us[i + 1], vs[j]), Z[j][i + 1]),
                         (*self.xy(us[i + 1], vs[j + 1]), Z[j + 1][i + 1]), (*self.xy(us[i], vs[j + 1]), Z[j + 1][i])], 'terrain_drape', smooth=True)
        self.deck_z = lambda u, v: z(u, v) if u0 <= u <= u1 and ve <= v <= vw else None
        # the wall: its face on the edge, its back T into the terrace, a cement coping 0.08 m over the deck
        for i in range(len(us) - 1):
            ua, ub = us[i], us[i + 1]
            ta, tb = z(ua, ve), z(ub, ve)
            ba, bb = gz(ua, ve - 0.2) - 0.1, gz(ub, ve - 0.2) - 0.1
            if max(ta - ba, tb - bb) < 0.25:
                continue
            ca, cb = ta + 0.08, tb + 0.08
            F = lambda u, zz: (*self.xy(u, ve), zz)
            B = lambda u, zz: (*self.xy(u, ve + T), zz)
            self.mb.face([F(ua, ba), F(ub, bb), F(ub, cb - 0.06), F(ua, ca - 0.06)], 'brick_red')
            self.mb.face([F(ua, ca - 0.06), F(ub, cb - 0.06), F(ub, cb), F(ua, ca)], 'concrete')
            self.mb.face([F(ua, ca), F(ub, cb), B(ub, cb), B(ua, ca)], 'concrete')
        for ue, sg in ((us[0], 1), (us[-1], -1)):                         # (the wall's two ends)
            t_, b_ = z(ue, ve) + 0.08, gz(ue, ve - 0.2) - 0.1
            if t_ - b_ > 0.25:
                q = [(*self.xy(ue, ve), b_), (*self.xy(ue, ve + T), b_), (*self.xy(ue, ve + T), t_), (*self.xy(ue, ve), t_)]
                self.mb.face(q[::-1] if sg > 0 else q, 'brick_red')

    def beside(self):
        """the round machines off the north-east corner and the white box off the south-east one, on the ground"""
        for x, y in ROUND:
            g = self.ground(x, y)
            self.mb.cylinder((x, y), 0.8, g - 0.2, g + 2.0, 'paint_white', seg=14, mat_cap='metal_dark')
            self.mb.cylinder((x, y), 0.55, g + 2.0, g + 2.12, 'metal_dark', seg=10)
        x, y, sx, sy, h = SHED
        g = self.ground(x, y)
        dz = getattr(self, 'deck_z', None)
        if dz:                                                          # (on the terrace's deck, #259)
            u = (x - self.o[0]) * self.c + (y - self.o[1]) * self.s
            v = -(x - self.o[0]) * self.s + (y - self.o[1]) * self.c
            g = max(g, dz(u, v) or g)
        self.mb.box((x, y, g + h / 2 - 0.1), (sx, sy, h + 0.2), 'paint_white', rotz=self.ang, skip=('bottom',))

    def build(self):
        self.tower(-1)
        self.tower(1)
        self.nave()
        self.front()
        self.beside()


def church97(mb, b, ground, wb=None, deck=None, ground_top=None):
    ch = Church(mb, b, ground)
    if wb is not None:
        ch.walk_parts(wb)
        if deck:
            ch.terrace(wb, deck, ground_top or ground)
    ch.build()
    return ch


def church_bus(mb, bus, ground):
    """the church's bus (#259; tools/gate_town.py CHURCH_BUS): a 25-seat bus of the 1990s, a flat-fronted white box
    with a rounded roof, a band of side windows, the door at the front on the right; static, on the ground"""
    x, y, ang, L, W, H = bus
    c, s = math.cos(ang), math.sin(ang)
    hw, xf, xr = W / 2 - 0.05, L / 2, -L / 2
    g = min(ground(x + c * dx - s * dy, y + s * dx + c * dy) for dx in (xf - 1.3, xr + 1.6) for dy in (-hw, hw))
    P = lambda a, b_, z: (x + a * c - b_ * s, y + a * s + b_ * c, g + z)
    Z0, Z1, Z2, Z3, ZR, sh = 0.32, 0.55, 1.2, 2.12, H, 0.16          # skirt, band, sill, window head, roof, shoulder
    rake = 0.18                                                         # (the windscreen leans back by this at its top)

    def ring(z, inset=0.0, front=0.0):
        return [(xf - inset - front, -hw + inset), (xf - inset - front, hw - inset), (xr + inset, hw - inset), (xr + inset, -hw + inset)]

    def skin(z0, z1, mat, i0=0.0, i1=0.0, f0=0.0, f1=0.0):
        a, b_ = ring(z0, i0, f0), ring(z1, i1, f1)
        for i in range(4):
            mb.face([P(*a[i], z0), P(*a[(i + 1) % 4], z0), P(*b_[(i + 1) % 4], z1), P(*b_[i], z1)], mat)

    skin(Z0, Z1, 'trim_black')
    skin(Z1, Z2, 'paint_white')
    skin(Z2, Z3, 'paint_white', f1=rake)
    skin(Z3, ZR, 'paint_white', 0.0, sh, rake, rake + sh)
    top = ring(ZR, sh, rake + sh)
    mb.face([P(*q, ZR) for q in top], 'paint_white')
    bot = ring(Z0)
    mb.face([P(*q, Z0) for q in bot[::-1]], 'trim_black')
    # the windows: a band down each side, the windscreen, the rear window (0.01 m proud)
    n = 5
    for sgn in (-1, 1):
        for i in range(n):
            a0 = xr + 0.35 + i * (L - 2.1) / n
            a1 = a0 + (L - 2.1) / n - 0.12
            q = [P(a0, sgn * (hw + 0.01), Z2 + 0.08), P(a1, sgn * (hw + 0.01), Z2 + 0.08), P(a1, sgn * (hw + 0.01), Z3 - 0.08), P(a0, sgn * (hw + 0.01), Z3 - 0.08)]
            mb.face(q if sgn < 0 else q[::-1], 'glass_car')
    zt, zb_ = Z3 - 0.06, Z1 + 0.45
    fa = lambda z: xf + 0.01 - rake * (z - Z2) / (Z3 - Z2) if z > Z2 else xf + 0.01
    mb.face([P(fa(zb_), -hw + 0.1, zb_), P(fa(zb_), hw - 0.1, zb_), P(fa(zt), hw - 0.1, zt), P(fa(zt), -hw + 0.1, zt)], 'glass_car')
    q = [P(xr - 0.01, -hw + 0.25, Z2 + 0.1), P(xr - 0.01, hw - 0.25, Z2 + 0.1), P(xr - 0.01, hw - 0.25, Z3 - 0.1), P(xr - 0.01, -hw + 0.25, Z3 - 0.1)]
    mb.face(q[::-1], 'glass_car')
    # the door at the front on the right (the kerb's side), lamps, bumpers
    d0 = xf - 1.25
    mb.face([P(d0, -hw - 0.012, Z0 + 0.05), P(d0 + 0.85, -hw - 0.012, Z0 + 0.05), P(d0 + 0.85, -hw - 0.012, Z3 - 0.05), P(d0, -hw - 0.012, Z3 - 0.05)], 'glass_car')
    for sgn in (-1, 1):
        y0, y1 = sgn * (hw - 0.5), sgn * (hw - 0.15)
        q = [P(xf + 0.012, min(y0, y1), 0.6), P(xf + 0.012, max(y0, y1), 0.6), P(xf + 0.012, max(y0, y1), 0.78), P(xf + 0.012, min(y0, y1), 0.78)]
        mb.face(q, 'light_white')
        q = [P(xr - 0.012, min(y0, y1), 0.75), P(xr - 0.012, max(y0, y1), 0.75), P(xr - 0.012, max(y0, y1), 0.95), P(xr - 0.012, min(y0, y1), 0.95)]
        mb.face(q[::-1], 'light_red')
    for xe in (xf + 0.06, xr - 0.06):
        cx_, cy_, cz_ = P(xe, 0.0, 0.42)
        mb.box((cx_, cy_, cz_), (0.12, W, 0.18), 'trim_black', rotz=ang)
    # the wheels: 0.42 m, the front axle 1.3 m behind the nose, the rear 1.6 m before the tail (twin tyres)
    r, ww, seg = 0.42, 0.26, 12
    for ax_ in (xf - 1.3, xr + 1.6):
        for sgn in (-1, 1):
            yo = sgn * (hw - ww / 2 + 0.02)
            ring_ = [(ax_ + r * math.cos(2 * math.pi * i / seg), r + r * math.sin(2 * math.pi * i / seg)) for i in range(seg)]
            for i in range(seg):
                (a0, z0), (a1, z1) = ring_[i], ring_[(i + 1) % seg]
                q = [P(a0, yo - ww / 2, z0), P(a1, yo - ww / 2, z1), P(a1, yo + ww / 2, z1), P(a0, yo + ww / 2, z0)]
                mb.face(q[::-1], 'rubber', smooth=True)
            cap = [P(a_, yo + sgn * ww / 2, z_) for a_, z_ in ring_]
            mb.face(cap[::-1] if sgn > 0 else cap, 'rubber')
            hub = [P(ax_ + (a_ - ax_) * 0.55, yo + sgn * (ww / 2 + 0.01), r + (z_ - r) * 0.55) for a_, z_ in ring_]
            mb.face(hub[::-1] if sgn > 0 else hub, 'metal')
