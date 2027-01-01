"""대강당 and 백주년기념관, with what stands between and behind them: 루스채플, 광혜원, the bank and the flights round
대강당, 음악관's steps, the old 노천극장."""
import math, random
from mathutils import Vector
from common import MeshBuilder, ground, ground_top, local_frame, offset_poly, CAMPUS, _odz
from .kit import (bld, frame_for, edge_P, rect, flat_wall, window_grid, rod, WALK_FACES, local_ground, across,
                  lift_base, stair_flight, ENTRANCES, note_entrance, bar, vestibule, shopfront, oface, profile_wall,
                  wall_holes, reveal, glazing, hip_roof, garden_flight, _area2, uw_block)


# ============================================================================= 백주년기념관
def circle_cross(c, r, p, q):
    """Where the segment p -> q (one end inside the circle (c, r), the other outside) crosses the circle."""
    p, q, c = Vector(p).to_2d(), Vector(q).to_2d(), Vector(c).to_2d()
    d = q - p
    f = p - c
    a, b, cc = d.dot(d), 2 * f.dot(d), f.dot(f) - r * r
    disc = math.sqrt(max(0.0, b * b - 4 * a * cc))
    ts = [u for u in ((-b - disc) / (2 * a), (-b + disc) / (2 * a)) if -1e-6 <= u <= 1 + 1e-6]
    return p + d * (ts[0] if ts else 0.5)


def inside_poly(pt, poly):
    x, y = pt
    ins = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i - 1]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            ins = not ins
    return ins


def seg_dist(pt, a, b):
    p, a, b = Vector(pt), Vector(a), Vector(b)
    ab = b - a
    u = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.dot(ab), 1e-9)))
    return (p - (a + ab * u)).length


def planter(mb, poly, z0):
    """A raised granite planter of clipped box filling the polygon poly (2D, either winding) over the ground."""
    area = sum(poly[i - 1][0] * poly[i][1] - poly[i][0] * poly[i - 1][1] for i in range(len(poly))) / 2
    poly = [tuple(p) for p in (poly if area > 0 else poly[::-1])]
    zp = max(ground_top(*p) for p in poly) - z0 + 0.45
    mb.prism(poly, z0 - 1.0, z0 + zp, 'stone_granite')
    mb.face([(x, y, z0 + zp - 0.06) for x, y in poly], 'soil')
    edges = list(zip(poly, poly[1:] + poly[:1]))
    xs, ys = [p[0] for p in poly], [p[1] for p in poly]
    gx = min(xs) + 0.4
    while gx < max(xs):
        gy = min(ys) + 0.4
        while gy < max(ys):
            if inside_poly((gx, gy), poly) and min(seg_dist((gx, gy), a_, b_) for a_, b_ in edges) > 0.45:
                mb.sphere((gx, gy, z0 + zp + 0.25), 0.55, 'hedge_boxwood', seg=10, rings=7, sz=0.75)
            gy += 0.8
        gx += 0.8


def nw_lobby(mb, pts, nrm, z0, HP, pockets=(), top=None):
    """백주년기념관's low curved wall of glass round the drum's west foot (issues #32, #164), south of the museum's
    entrance in the 백양로 porch, along the line `pts` with outward normals `nrm` (an arc about the drum's centre running
    into a straight wall): the 1996 side photo of the entrance shows the big curved wall going down past the low wall
    to tall curved glass in dark upright mullions and a transom, under a band of white panels with a rough granite
    course, trees before it; today's photo of the 백양로 side the same curved row of glass by the porch.  The lobby
    behind it lit like the other halls' (window glass in hall mode, common.py pane_uv).  The sill clears the ground
    along the wall; in the outline's pockets outside it (pockets: polygons) raised granite planters of clipped box."""
    n = len(pts)
    off = lambda k, d: (pts[k].x + nrm[k].x * d, pts[k].y + nrm[k].y * d)
    gmax = max(ground_top(*off(k, 0.6)) for k in range(n))
    # the as-built 백양로 elevation (월간 건축문화 1988년 4월): the glass stands on the lobby floor (2.6 m over the hall's
    # datum) on a granite base, its head 0.9 m under the coping (reference/고증/3.4 「1988년 준공 도면」)
    zs = max(2.9, gmax - z0 + 0.2)                  # the glass's sill
    top = HP + 0.9 if top is None else top          # the white band's top (the coping)
    zh = top - 0.9                                  # its head
    ztr = zs + (zh - zs) * 0.62                     # the transom: tall lights below, short ones above
    zg0, zg1 = top - 0.5, top - 0.2                 # the rough granite course in the white band
    dg, df = -0.25, 0.05                            # the glass set back under the band
    W = 'stone_panel_white'
    for k in range(n - 1):
        A0, B0 = off(k, dg), off(k + 1, dg)
        # the glass, one lobby view per mullion bay; the white band and its granite course over it; the base below
        # (faces wound outward for the line running anticlockwise round the drum)
        mb.quad((*A0, z0 + zs), (*B0, z0 + zs), (*B0, z0 + zh), (*A0, z0 + zh), 'glass', panes=(1, 1, True))
        Af, Bf = off(k, df), off(k + 1, df)
        mb.quad((*Af, z0 + zh), (*Bf, z0 + zh), (*Bf, z0 + top), (*Af, z0 + top), W)
        mb.quad((*A0, z0 + zh), (*B0, z0 + zh), (*Bf, z0 + zh), (*Af, z0 + zh), W)               # the soffit
        mb.quad((*Af, z0 + top), (*Bf, z0 + top), (*off(k + 1, -0.1), z0 + top), (*off(k, -0.1), z0 + top), W)
        Ag, Bg = off(k, df + 0.07), off(k + 1, df + 0.07)
        mb.quad((*Ag, z0 + zg0), (*Bg, z0 + zg0), (*Bg, z0 + zg1), (*Ag, z0 + zg1), 'stone_granite')
        mb.quad((*Af, z0 + zg0), (*Bf, z0 + zg0), (*Bg, z0 + zg0), (*Ag, z0 + zg0), 'stone_granite')
        mb.quad((*Ag, z0 + zg1), (*Bg, z0 + zg1), (*Bf, z0 + zg1), (*Af, z0 + zg1), 'stone_granite')
        Ab, Bb = off(k, 0.2), off(k + 1, 0.2)
        mb.quad((*Ab, z0 - 0.5), (*Bb, z0 - 0.5), (*Bb, z0 + zs), (*Ab, z0 + zs), 'stone_granite')
        mb.quad((*Ab, z0 + zs), (*Bb, z0 + zs), (*B0, z0 + zs), (*A0, z0 + zs), 'stone_granite')
        # the frame: sill, transom and head rails in front of the glass
        for zz, w in ((zs + 0.05, 0.1), (ztr, 0.12), (zh - 0.05, 0.1)):
            A1, B1 = off(k, dg + 0.08), off(k + 1, dg + 0.08)
            mb.quad((*A1, z0 + zz - w / 2), (*B1, z0 + zz - w / 2), (*B1, z0 + zz + w / 2), (*A1, z0 + zz + w / 2), 'frame_dark')
            mb.quad((*A1, z0 + zz + w / 2), (*B1, z0 + zz + w / 2), (*B0, z0 + zz + w / 2), (*A0, z0 + zz + w / 2), 'frame_dark')
    for k in range(n):                              # the upright mullions on the bay lines
        p = Vector(off(k, dg + 0.05))
        tg = Vector((-nrm[k].y, nrm[k].x))
        if k in (0, n - 1):                         # the ends: the glass returns to the walls beside it
            e0, e1 = Vector(off(k, dg)), Vector(off(k, df + 0.07))
            if k:
                e0, e1 = e1, e0
            mb.quad((*e0, z0 + zs), (*e1, z0 + zs), (*e1, z0 + top), (*e0, z0 + top), W)
            continue
        mb.box((p.x, p.y, z0 + (zs + zh) / 2), (0.1, 0.16, zh - zs), 'frame_dark', rotz=math.atan2(tg.y, tg.x))
    for poly in pockets:
        planter(mb, poly, z0)


def drum_outline(c, r, arc=None, seg=192):
    """The drum's ring of radius r, angle increasing (like MeshBuilder.cylinder), with points at the ends of `arc`
    (a0, a1 in radians, a0 < a1) and, for each point, whether the segment from it to the next lies on that arc (where
    the drum's wall stops above the lobby glass at its foot: drum_band's `flat`)."""
    angs = [2 * math.pi * i / seg for i in range(seg)]
    if arc:
        a0, a1 = (a % (2 * math.pi) for a in arc)
        angs = sorted(set(round(a, 9) for a in angs + [a0, a1]))
    pts, on = [], []
    for k, a in enumerate(angs):
        pts.append(Vector((c[0] + r * math.cos(a), c[1] + r * math.sin(a))))
        if arc:
            m = (a + angs[(k + 1) % len(angs)] + (2 * math.pi if k == len(angs) - 1 else 0)) / 2
            on.append(a0 <= m % (2 * math.pi) <= a1 if a0 <= a1 else (m % (2 * math.pi) >= a0 or m % (2 * math.pi) <= a1))
        else:
            on.append(False)
    return pts, on


def drum_band(mb, pts, flat, za, zb, mat, zflat=None, tag=None):
    """Walls along the outline from za to zb; on the segments flagged in `flat` (drum_outline: from point i to the next)
    only from zflat up (the lobby glass under it)."""
    n = len(pts)
    per = sum((pts[(i + 1) % n] - pts[i]).length for i in range(n))
    u = 0.0
    for i in range(n):
        j = (i + 1) % n
        L = (pts[j] - pts[i]).length
        on_flat = flat[i]
        z1 = max(za, zflat) if (on_flat and zflat is not None) else za
        if z1 < zb:
            mb.face([(*pts[i], z1), (*pts[j], z1), (*pts[j], zb), (*pts[i], zb)], mat,
                    uvs=[(u, z1 + _odz(zb)), (u + L, z1 + _odz(zb)), (u + L, zb + _odz(zb)), (u, zb + _odz(zb))], smooth=tag)
        u += L
    return per


# 백주년기념관's drum (the concert hall, reference/고증.md 3.4, issue #101): a 34 m drum at the south of the hall, at the
# 백양로 face, from the 2011 roadview (its silhouette from nine panoramas along 백양로, every heading solved on
# 백주년기념관's north-west corner and the eagle / 활천대 pillars: (-8.8, -240.8) ± 1.6 m, d 35.7 ± 3.1 m; with d 34 m:
# (-9.2, -241.7), or (-7.0, -243.2) with that corner where Kakao's base map has it), the 1994 photo (the roof rim's line
# of centres, d 31 - 33 m) and the skyview's ring less its lean (-8, -244.6): (-8.6, -241.8) ± 1.2 m, 0.7 m out past the
# outline's face line (the roadview shows the face running smoothly into it).  North of it a flat-topped box (the 1994
# photo, the 2010 north road).  Heights: the 1997 scans (CENT_SEA below; photo A through PHOTO_A had the box's
# north-west corner 17.2 m over the hall's floor, the drum's rim 0.2 m higher, 18.4 - 18.9 m through the other
# refitted cameras).
# Moved with the hall (tools/build_campus.py BLD_MOVE, #162): 3.2 m out of the 백양로 face, where the 1997 vertical
# aerial photos have the hall (their drum's rim (-5.0, -242.8) ± (0.8, 0.7) from three frames, 1.0 m from this).
CENT_DRUM = dict(c=(-8.6 + 3.11, -241.8 - 0.73), r=17.0)
CENT_FACE_DRUM = 54.0             # where the box's 백양로 face meets the drum, m from the north-west corner (2011 roadview)
# The heights as the 1997-07-28 scans have them, 해발 (reference/고증/3.4 「북쪽 상자 · 원통 · 무대 탑의 높이와 모양」): the four
# frames (both flight lines) meet on the box's roof at 48.3 - 48.4 m over its whole north part (as the 2010 north road
# frame 1016786960 does from the paving at its foot), on the drum's rim at 50.0 m (its ring on the same circle in all
# four) and its roof inside at 49.3 - 49.6 m; photo A's 17.2 m (PHOTO_A's depth: the box 16.7 m and its coping, the
# drum 17.4 m) stood 3.3 m short.  centennial() takes them over the hall's floor 해발 (its base less its tilt)
CENT_SEA = dict(box=48.5, drum=50.0, drum_roof=49.4,
                rows=(35.5, 40.1, 44.7))      # (north_box's window rows' sills: the 2010 frame, 3.0 / 7.6 / 12.2 m over the paving)
# the stage house (the same scans, at their tops): a box over a lower body, both square to the hall's north-east face
# (bearing 143 deg along a; b across it, north-east), and a stair shaft at the box's south corner
CENT_STAGE97 = dict(c=(19.5, -209.9), bearing=143.0, upper=dict(a=(-5.75, 5.75), b=(-4.25, 4.25), top=56.0),
                    lower=dict(a=(-5.75, 5.75), b=(-12.5, 10.5), top=52.5), shaft=dict(c=(11.4, -223.3), w=2.5, top=56.2))
# the box's roof (the scans at 48.4 m): a round light well (its rim's ring, four frames within 0.3 m; the glass dome at
# its bottom some 4 m down) and two glazed strips, one along the 백양로 face and one square to it
CENT_WELL97 = dict(c=(3.9, -208.4), r=7.0)
CENT_SKY97 = [((-9.0, -200.4), (-11.4, -210.5)), ((-12.8, -217.8), (4.0, -223.2))]


def centennial():
    """The 1994 · 1997 aerial photos and the 2008 · 2010 · 2011 roadview (reference/고증.md 3.4): a stone drum (the
    concert hall) at the hall's south end, a flat-topped stone box over the north part, both about as high as the
    building's four storeys, a stage house standing over them north-east of the drum.  Light granite with incised
    horizontal courses.  The 백양로 face is the box's: flat, about 17 m, over a deep porch with the museum's glass entrance
    (museum_porch), running at its south end into the drum, round whose west foot a low wall of glass curves (nw_lobby); the north end has
    three rows of strip windows (north_box); the low block at the south-west corner (tools/build_campus.py CENT_BLOCK)
    stands before the drum's south-west quarter, and on the east the drum comes down to the ground."""
    b = bld(324328422)
    z0 = b['base']
    fp = [tuple(p) for p in b['footprint']]
    F = [Vector(p) for p in fp]
    mb = MeshBuilder('lm_centennial')
    HP = 7.0                                       # the old podium's height: joint bands, the lobby glass's band
    c, R = CENT_DRUM['c'], CENT_DRUM['r']
    sea0 = z0 - b.get('tilt', 0.0)                 # (the hall's floor 해발: the 1997 scans' heights over it)
    HB, HD = CENT_SEA['box'] - 0.5 - sea0, CENT_SEA['drum'] - sea0
    A_, B_ = F[3], F[4]                            # the 백양로 (west) face, north to south
    tw = (B_ - A_).normalized()
    nw = Vector((-tw.y, tw.x))                     # into the building
    # The porch under the box's face (2011 roadview: from 6.4 m south of the north-west corner, the white wall to 14.3 m,
    # glass to 29.3 m, a white cylinder, a low wall to 38.1 m; the recess 5 m deep; museum_porch)
    PD = 5.0
    HR = CAMPUS['centennial_terrace']['porch'] - z0 + 8.6   # keep the height of the glass above the porch floor
    X_n, X_s = A_ + tw * 6.4, A_ + tw * 38.1
    N1, N2 = X_n + nw * PD, X_s + nw * PD
    # the box: the outline north of the drum, its 백양로 face to where the drum meets it, then in under the drum and
    # across to the outline's east side (the outline's south-east vertices follow the drum's leaning roof ring in the
    # skyview, not its foot)
    sc_, dc_ = (Vector(c) - A_).dot(tw), (Vector(c) - A_).dot(nw)     # the drum's centre along / into the face
    J = A_ + tw * min(CENT_FACE_DRUM, sc_ - math.sqrt(max(R * R - dc_ * dc_, 0.0)) - 0.05)   # (where the ring crosses it)
    Jin = J + nw * 4.0
    box = [F[0], F[1], F[2], F[3], X_n, X_s, J, Jin] + F[10:]
    low = [F[0], F[1], F[2], F[3], X_n, N1, N2, X_s, J, Jin] + F[10:]          # below the porch's soffit
    nb = len(box)
    ground_walls = {2, 3, 5, 6, 7} | set(range(8, nb))                           # (0, 1: north_box; 4: over the porch)
    mb.prism(offset_poly([tuple(p) for p in low], 0.3), z0 - 4, z0 + 0.4, 'stone_granite', 'stone_granite')
    for i in range(2, nb):
        p, q = box[i], box[(i + 1) % nb]
        zb_ = HR if i == 4 else 0.4
        mb.face([(p.x, p.y, z0 + zb_), (q.x, q.y, z0 + zb_), (q.x, q.y, z0 + HB), (p.x, p.y, z0 + HB)], 'stone_ashlar')
        if i in ground_walls:
            d = (q - p).normalized()
            o = Vector((d.y, -d.x)) * 0.04
            for zz in (3.2, 6.0):
                mb.face([(*(p + o), z0 + zz), (*(q + o), z0 + zz), (*(q + o), z0 + zz + 0.14), (*(p + o), z0 + zz + 0.14)],
                        'concrete_dark')
    rim = [Vector(p) for p in offset_poly([tuple(p) for p in box], 0.12)]
    for i in range(2, nb):
        p, q = rim[i], rim[(i + 1) % nb]
        mb.quad((p.x, p.y, z0 + HB), (q.x, q.y, z0 + HB), (q.x, q.y, z0 + HB + 0.5), (p.x, p.y, z0 + HB + 0.5), 'stone_ashlar')
    mb.face([(p.x, p.y, z0 + HB + 0.5) for p in rim], 'roof_flat')
    # the low volume round the drum's west foot (tools/build_campus.py CENT_BLOCK, reference/고증.md 3.4 「낮은 몸체의
    # 윤곽」): from the hall's face an arc about the drum's centre, 2.1 m outside the drum, then a straight wall parallel
    # to the face down to the corner block; glass at its foot (nw_lobby), its flat roof at the band's top running in to
    # the drum
    K = CAMPUS.get('centennial_block')
    LT = K['h'] + 0.4 if K else HP + 0.9                                      # the low volume's coping (7.3 m)
    ring = lambda r, a: Vector((c[0] + r * math.cos(a), c[1] + r * math.sin(a)))
    a_w = a_k = None
    if K:
        c0, tf, tsd = Vector(K['corner']), Vector(K['t_front']), Vector(K['t_side'])
    if K and K.get('tier'):
        T_ = K['tier']
        Rt = T_['r']
        Jt = A_ + tw * T_['face_s']                                           # the arc's north end, on the face
        a_w = math.atan2(Jt.y - c[1], Jt.x - c[0])
        a_k = math.atan2(-nw.y, -nw.x)                                        # where it turns into the straight wall
        # the mullions: equal bays of 1.54 m along the arc and the straight wall, counted from the south end, whose bay
        # is 1.65 m (the as-built 백양로 elevation, 월간 건축문화 1988년 4월: sixteen mullions on this arc and line,
        # rms 0.04 m; reference/고증/3.4 「1988년 준공 도면」); the face cuts the last bay short (the glass runs on
        # into the porch under the box)
        Tk, Ws = ring(Rt, a_k), Vector(T_['south'])
        La, Ls = Rt * (a_k - a_w), (Ws - Tk).length
        marks, m_ = [0.0], 1.65
        while m_ < La + Ls - 0.3:
            marks.append(m_)
            m_ += 1.54
        marks.append(La + Ls)
        lp, ln = [], []
        for m_ in reversed(marks):                                            # north (the face) to south
            q_ = La + Ls - m_
            if q_ <= La:
                lp.append(ring(Rt, a_w + q_ / Rt))
                ln.append((lp[-1] - Vector(c)).normalized())
            else:
                lp.append(Tk + (Ws - Tk) * ((q_ - La) / Ls))
                ln.append(-nw)
        nw_lobby(mb, lp, ln, z0, HP, top=LT)
        # over the band the same face goes on up to the line of the front's taller part (LT2, 10.8 m): the 2008 · 2010
        # roadview from 백양로 (2381234, 1016785994) shows the white face between the dark line at the band's top (LT)
        # and the upper line standing free of the drum, its rounded north end flush with the band below, the porch's
        # shadow and the drum behind its top; the as-built 백양로 elevation draws that upper line on through to the
        # front's taller part (reference/고증/3.4 「로드뷰로 본 곡면 벽 위 띠」).  Along the straight wall's line it goes
        # on south over the corner block to the taller part, 1.7 m in from the block's west side (whose coping the 1997
        # and 1996 - 1999 frames read at 35.2 m)
        LT2 = max(K['tall'][2], LT) if K.get('tall') else LT
        W_ = 'stone_panel_white'
        Wt_ = Ws - tsd * (K['side'] - K['tall'][1]) if K.get('tall') else Ws  # where it meets the taller part
        up_p = lp + ([Wt_] if (Wt_ - Ws).length > 0.1 else [])
        up_n = ln + ([ln[-1]] if len(up_p) > len(lp) else [])
        zt = z0 + LT2 - 0.3                                                   # its roof, inside a 0.3 m parapet
        for k in range(len(up_p) - 1):
            A0, B0 = up_p[k] + up_n[k] * 0.05, up_p[k + 1] + up_n[k + 1] * 0.05
            Ai, Bi = up_p[k] - up_n[k] * 0.35, up_p[k + 1] - up_n[k + 1] * 0.35
            zb_ = LT if k < len(lp) - 1 else K['h'] + 0.4                      # (over the block: from its coping)
            mb.quad((*A0, z0 + zb_), (*B0, z0 + zb_), (*B0, z0 + LT2), (*A0, z0 + LT2), W_)
            mb.quad((*A0, z0 + LT2), (*B0, z0 + LT2), (*Bi, z0 + LT2), (*Ai, z0 + LT2), W_)   # its cap
            mb.quad((*Ai, z0 + LT2), (*Bi, z0 + LT2), (*Bi, zt), (*Ai, zt), W_)
            if k < len(lp) - 1:                                               # the dark line at the band's top
                Aj, Bj = up_p[k] + up_n[k] * 0.07, up_p[k + 1] + up_n[k + 1] * 0.07
                mb.quad((*Aj, z0 + LT), (*Bj, z0 + LT), (*Bj, z0 + LT + 0.08), (*Aj, z0 + LT + 0.08), 'concrete_dark')
                q0, q1 = up_p[k] - up_n[k] * 4.0, up_p[k + 1] - up_n[k + 1] * 4.0   # the roof, in under the drum's wall
                mb.quad((*Ai, zt), (*Bi, zt), (*q1, zt), (*q0, zt), 'roof_flat')
        if len(up_p) > len(lp):                                               # its roof over the block, in to the drum
            def to_drum(p):
                v_ = p - Vector(c)
                b_ = v_.dot(nw)
                return -b_ - math.sqrt(max(b_ * b_ - (v_.length_squared - R * R), 0.0))
            dr_ = max(to_drum(Ws), to_drum(Wt_)) + 1.0
            pa, pb = Ws + nw * 0.35, Wt_ + nw * 0.35
            mb.quad((*pa, zt), (*pb, zt), (*(Wt_ + nw * dr_), zt), (*(Ws + nw * dr_), zt), 'roof_flat')
        e0 = up_p[0] + up_n[0] * 0.05                                         # its north end against the hall's face
        e1 = up_p[0] - up_n[0] * 0.35
        mb.quad((*e1, z0 + LT), (*e0, z0 + LT), (*e0, z0 + LT2), (*e1, z0 + LT2), W_)
        if len(up_p) == len(lp):
            e0, e1 = lp[-1] + ln[-1] * 0.12, lp[-1] - ln[-1] * 4.0            # its south end, over the corner block
            mb.quad((e0.x, e0.y, z0 + K['h']), (e1.x, e1.y, z0 + K['h']), (e1.x, e1.y, zt), (e0.x, e0.y, zt), W_)
        LT = LT2 - 0.3                                                        # (the drum's wall from its roof up)
    # the drum, with incised horizontal joints, from the ground (inside the box and the block it is hidden), above the
    # lobby glass only from the glass's band up
    joints = [j for j in (3.2, 6.0, HP + 0.9, HP + 3.9, HP + 6.9, HP + 9.9, HP + 12.9) if j < HD - 1.5]
    o0, f0 = drum_outline(c, R, (a_w, a_k) if a_w is not None else None)
    oj, fj = drum_outline(c, R - 0.1, (a_w, a_k) if a_w is not None else None)
    z = z0 - 3.0
    tag = 'drum'
    for zj in joints + [HD - 1.2]:
        drum_band(mb, o0, f0, z, z0 + zj, 'stone_ashlar', zflat=z0 + LT, tag=tag)
        drum_band(mb, oj, fj, z0 + zj, z0 + zj + 0.12, 'concrete_dark', zflat=z0 + LT, tag=tag + 'j')
        z = z0 + zj + 0.12
    oc, fc = drum_outline(c, R + 0.3)
    drum_band(mb, oc, fc, z0 + HD - 1.2, z0 + HD, 'stone_ashlar', tag=tag + 'c')
    oi, _ = drum_outline(c, R - 0.5)
    zr = max(CENT_SEA['drum_roof'] - sea0, HB + 0.55)   # its roof inside the parapet (over the box's, which runs in under it)
    n_ = len(oc)
    for i in range(n_):
        j = (i + 1) % n_
        mb.quad((*oc[i], z0 + HD), (*oc[j], z0 + HD), (*oi[j], z0 + HD), (*oi[i], z0 + HD), 'stone_ashlar')
        mb.quad((*oi[j], z0 + HD), (*oi[j], z0 + zr), (*oi[i], z0 + zr), (*oi[i], z0 + HD), 'concrete')
    mb.face([(*p, z0 + zr) for p in oi], 'roof_flat')
    # the box's roof (CENT_WELL97, CENT_SKY97): the light well's ring and the glass dome in it, two low glazed strips
    zroof = HB + 0.5
    wc, wr = CENT_WELL97['c'], CENT_WELL97['r']
    mb.cylinder(wc, wr, z0 + zroof, z0 + zroof + 0.6, 'stone_ashlar', seg=48, cap_top=False)
    mb.cylinder(wc, wr - 0.5, z0 + zroof + 0.6, z0 + zroof, 'stone_ashlar', seg=48, cap_top=False)   # (its inner face)
    for k in range(48):                                                         # (the ring's top)
        a, a1 = 2 * math.pi * k / 48, 2 * math.pi * (k + 1) / 48
        mb.quad(*[(wc[0] + r_ * math.cos(t_), wc[1] + r_ * math.sin(t_), z0 + zroof + 0.6)
                  for r_, t_ in ((wr - 0.5, a), (wr, a), (wr, a1), (wr - 0.5, a1))], 'stone_ashlar')
    mb.cylinder(wc, wr - 0.5, z0 + zroof + 0.1, z0 + zroof + 1.2, 'glass_car', seg=24, r1=0.6, mat_cap='glass_car')
    for p, q in CENT_SKY97:
        p, q = Vector(p), Vector(q)
        d = (q - p).normalized()
        mb.box(((p.x + q.x) / 2, (p.y + q.y) / 2, z0 + zroof + 0.2), ((q - p).length, 0.8, 0.4), 'glass_car',
               rotz=math.atan2(d.y, d.x), skip=('bottom',))
    # stage house (CENT_STAGE97, the 1997 scans: the box 56.0 m and its lower body 52.5 m square to the north-east face,
    # the shaft 56.2 m; photo A x 1735 - 1910 and the 1994 photo had it standing over the drum's east half), plain
    # stone with a slot window
    S7 = CENT_STAGE97
    sh = MeshBuilder('lm_centennial_stage')
    sh.xf = local_frame(*S7['c'], math.radians(90.0 - S7['bearing']), z0)
    for part, cap in ((S7['lower'], 0.6), (S7['upper'], 0.9)):
        a0, a1 = part['a']
        b0, b1 = part['b']
        zt = part['top'] - sea0
        sh.box(((a0 + a1) / 2, (b0 + b1) / 2, (HB + zt) / 2), (a1 - a0, b1 - b0, zt - HB), 'stone_ashlar',
               mats={'top': 'roof_flat'}, skip=('bottom',))
        sh.box(((a0 + a1) / 2, (b0 + b1) / 2, zt + cap / 2 - 0.3), (a1 - a0 + 0.3, b1 - b0 + 0.3, cap), 'stone_ashlar',
               skip=('bottom',))
    zt = S7['upper']['top'] - sea0
    a0, a1 = S7['upper']['a']
    sh.face([(-3.0, S7['upper']['b'][1] + 0.03, zt - 3.0), (3.0, S7['upper']['b'][1] + 0.03, zt - 3.0),
             (3.0, S7['upper']['b'][1] + 0.03, zt - 1.8), (-3.0, S7['upper']['b'][1] + 0.03, zt - 1.8)][::-1], 'glass')
    sx = MeshBuilder('lm_centennial_shaft')
    sx.xf = local_frame(*S7['shaft']['c'], math.radians(90.0 - S7['bearing']), z0)
    w_ = S7['shaft']['w']
    sx.box((0, 0, (HB + S7['shaft']['top'] - sea0) / 2), (w_, w_, S7['shaft']['top'] - sea0 - HB), 'concrete',
           mats={'top': 'roof_flat'}, skip=('bottom',))
    out = [mb, sh, sx, museum_porch(tuple(X_n), tuple(X_s), z0, HR, PD),
           north_box(fp[0], fp[1], fp[2], z0, HB, rows=tuple(z - sea0 for z in CENT_SEA['rows']))] + centennial_terrace() + centennial_sw(z0)
    # the low front block before the podium's south-west corner (tools/build_campus.py CENT_BLOCK, issue #9)
    if K:
        bk = MeshBuilder('lm_centennial_block')
        Hb = K['h']

        def Q(e, a, z, out_f=0.0, out_s=0.0):
            # e along the front (east), a along the side (north), out_f out of the front (south), out_s out of the side
            p = c0 + tf * e + tsd * a - tsd * out_f - tf * out_s
            return (p.x, p.y, z0 + z)
        F, S = K['front'], K['side']
        e0, e1, he = K['entrance']
        d0, d1, hd = K['door'] or (S, S, 0.0)       # (no side door: the wall whole)
        PT = K.get('portal')
        if PT:
            # front face (south): the portal (2010-12 roadview 1016763194, 자료 R 100-1.jpg; tools/centsw97.py PORTAL):
            # a tall shallow opening up ten granite risers, lined with stone; at its west end the doors (a glass door
            # between wooden leaves, a transom) under a window band, at its east end two square piers
            dp, fl, ht = PT['depth'], PT['risers'] * PT['rise'], PT['top']
            zo = fl + ht
            bk.quad(Q(0, 0, -3), Q(e0, 0, -3), Q(e0, 0, Hb), Q(0, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e1, 0, -3), Q(F, 0, -3), Q(F, 0, Hb), Q(e1, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e0, 0, zo), Q(e1, 0, zo), Q(e1, 0, Hb), Q(e0, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e0, 0, -3), Q(e1, 0, -3), Q(e1, 0, fl), Q(e0, 0, fl), 'stone_ashlar')
            bk.quad(Q(e0, dp, fl), Q(e1, dp, fl), Q(e1, dp, zo), Q(e0, dp, zo), 'stone_ashlar')        # its back
            bk.quad(Q(e1, 0, fl), Q(e1, dp, fl), Q(e1, dp, zo), Q(e1, 0, zo), 'stone_ashlar')
            bk.quad(Q(e0, dp, fl), Q(e0, 0, fl), Q(e0, 0, zo), Q(e0, dp, zo), 'stone_ashlar')
            bk.quad(Q(e0, 0, zo), Q(e0, dp, zo), Q(e1, dp, zo), Q(e1, 0, zo), 'stone_ashlar')          # its soffit
            bk.quad(Q(e0, 0, fl), Q(e1, 0, fl), Q(e1, dp, fl), Q(e0, dp, fl), 'stone_step')            # its floor
            d0_, d1_ = PT['doors']
            wd = (d1_ - d0_) / 3
            fb = dp - 0.04
            bk.quad(Q(d0_, fb, fl), Q(d0_ + wd, fb, fl), Q(d0_ + wd, fb, fl + PT['door_h']), Q(d0_, fb, fl + PT['door_h']), 'wood_dark')
            bk.quad(Q(d1_ - wd, fb, fl), Q(d1_, fb, fl), Q(d1_, fb, fl + PT['door_h']), Q(d1_ - wd, fb, fl + PT['door_h']), 'wood_dark')
            bk.quad(Q(d0_ + wd, fb, fl), Q(d1_ - wd, fb, fl), Q(d1_ - wd, fb, fl + PT['door_h']), Q(d0_ + wd, fb, fl + PT['door_h']), 'glass_door')
            bk.quad(Q(d0_, fb, fl + PT['door_h'] + 0.06), Q(d1_, fb, fl + PT['door_h'] + 0.06), Q(d1_, fb, fl + PT['transom']),
                    Q(d0_, fb, fl + PT['transom']), 'glass', panes=(3, 1, True))
            w0_, w1_ = PT['window']
            bk.quad(Q(d0_, fb, fl + w0_), Q(d1_, fb, fl + w0_), Q(d1_, fb, fl + w1_ - 0.05), Q(d0_, fb, fl + w1_ - 0.05), 'glass',
                    panes=(3, 1, True))
            for u0_, u1_ in ((d0_ - 0.08, d0_), (d1_, d1_ + 0.08), (d0_ + wd - 0.04, d0_ + wd + 0.04), (d1_ - wd - 0.04, d1_ - wd + 0.04)):
                bk.quad(Q(u0_, fb - 0.02, fl), Q(u1_, fb - 0.02, fl), Q(u1_, fb - 0.02, fl + PT['transom']),
                        Q(u0_, fb - 0.02, fl + PT['transom']), 'door_frame')
            for p0_, p1_ in PT['piers']:                                                  # the square piers
                pa_, pb_ = Q(p0_, dp - PT['pier_d'], 0), Q(p1_, dp, 0)          # (standing out of the back wall)
                bk.box(((pa_[0] + pb_[0]) / 2, (pa_[1] + pb_[1]) / 2, z0 + fl + ht / 2),
                       ((Vector(Q(p1_, 0, 0)[:2]) - Vector(Q(p0_, 0, 0)[:2])).length, PT['pier_d'], ht), 'stone_ashlar',
                       rotz=math.atan2(tf.y, tf.x), skip=('bottom',))
            # the flight: each tread a granite block, coped cheeks at its ends, walked as one ramp
            n_, r_, t_ = PT['risers'], PT['rise'], PT['tread']
            s0_, s1_ = PT['stairs']
            for k in range(1, n_ + 1):
                o1, o0 = (n_ - k + 1) * t_, (n_ - k) * t_ - (0.03 if k < n_ else 0.0)
                q_ = [Q(s0_, 0, k * r_, o1), Q(s1_, 0, k * r_, o1), Q(s1_, 0, k * r_, o0), Q(s0_, 0, k * r_, o0)]
                oface(bk, q_, 'stone_step', (0, 0, 1))
                oface(bk, [Q(s0_, 0, -0.6, o1), Q(s1_, 0, -0.6, o1), Q(s1_, 0, k * r_, o1), Q(s0_, 0, k * r_, o1)], 'stone_step',
                      (-tsd.x, -tsd.y, 0.0))
            L_ = n_ * t_
            for c0_, c1_ in ((s0_ - 0.3, s0_), (s1_, s1_ + 0.3)):
                for (oa, za), (ob, zb) in (((L_ + 0.1, 0.35), (0.0, fl + 0.35)),):
                    for e_a, e_b in ((c0_, c0_), (c1_, c1_)):
                        oface(bk, [Q(e_a, 0, -0.6, oa), Q(e_b, 0, -0.6, ob), Q(e_b, 0, zb, ob), Q(e_a, 0, za, oa)], 'stone_granite',
                              (tf.x * (-1 if e_a == c0_ else 1), tf.y * (-1 if e_a == c0_ else 1), 0.0))
                    oface(bk, [Q(c0_, 0, za, oa), Q(c1_, 0, za, oa), Q(c1_, 0, zb, ob), Q(c0_, 0, zb, ob)], 'stone_trim', (0, 0, 1))
                    oface(bk, [Q(c0_, 0, -0.6, oa), Q(c1_, 0, -0.6, oa), Q(c1_, 0, za, oa), Q(c0_, 0, za, oa)], 'stone_granite', (-tsd.x, -tsd.y, 0.0))
            # (through the nosings: a tread before the first riser to the top riser's nosing, then the top tread flat)
            WALK_FACES.append([Q(s0_, 0, 0.0, L_ + t_), Q(s1_, 0, 0.0, L_ + t_), Q(s1_, 0, fl, t_), Q(s0_, 0, fl, t_)])
            WALK_FACES.append([Q(s0_, 0, fl, t_ + 0.05), Q(s1_, 0, fl, t_ + 0.05), Q(s1_, dp, fl), Q(s0_, dp, fl)])
            hc_ = Vector(Q((s0_ + s1_) / 2, 0, 0)[:2])
            ENTRANCES.append(dict(o=[round(hc_.x, 2), round(hc_.y, 2)], u=[round(tf.x, 4), round(tf.y, 4)], v=[round(-tsd.x, 4), round(-tsd.y, 4)],
                                  hw=round((s1_ - s0_) / 2 + 0.6, 2), len=round(L_ + 0.8, 2)))
        else:
            # front face (south) with the wide dark entrance, recessed 2.5 m
            bk.quad(Q(0, 0, -3), Q(e0, 0, -3), Q(e0, 0, Hb), Q(0, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e1, 0, -3), Q(F, 0, -3), Q(F, 0, Hb), Q(e1, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e0, 0, he), Q(e1, 0, he), Q(e1, 0, Hb), Q(e0, 0, Hb), 'stone_ashlar')
            bk.quad(Q(e0, 2.5, 0), Q(e1, 2.5, 0), Q(e1, 2.5, he), Q(e0, 2.5, he), 'void_black')        # its dark back
            bk.quad(Q(e1, 0, 0), Q(e1, 2.5, 0), Q(e1, 2.5, he), Q(e1, 0, he), 'void_black')
            bk.quad(Q(e0, 2.5, 0), Q(e0, 0, 0), Q(e0, 0, he), Q(e0, 2.5, he), 'void_black')
            bk.quad(Q(e0, 0, he), Q(e0, 2.5, he), Q(e1, 2.5, he), Q(e1, 0, he), 'void_black')          # its soffit
            bk.quad(Q(e0, 0, 0.02), Q(e1, 0, 0.02), Q(e1, 2.5, 0.02), Q(e0, 2.5, 0.02), 'stone_granite')
            bk.quad(Q(e0 + 0.4, 2.45, 0.05), Q(e1 - 0.4, 2.45, 0.05), Q(e1 - 0.4, 2.45, he - 0.3), Q(e0 + 0.4, 2.45, he - 0.3), 'glass',
                    panes=(1, 1, True))
        # west side with its dark door
        bk.quad(Q(0, d0, -3), Q(0, 0, -3), Q(0, 0, Hb), Q(0, d0, Hb), 'stone_ashlar')
        if K['door']:
            bk.quad(Q(0, S, -3), Q(0, d1, -3), Q(0, d1, Hb), Q(0, S, Hb), 'stone_ashlar')
            bk.quad(Q(0, d1, hd), Q(0, d0, hd), Q(0, d0, Hb), Q(0, d1, Hb), 'stone_ashlar')
            bk.quad(Q(0.6, d1, 0), Q(0.6, d0, 0), Q(0.6, d0, hd), Q(0.6, d1, hd), 'void_black')
            bk.quad(Q(0, d0, 0), Q(0.6, d0, 0), Q(0.6, d0, hd), Q(0, d0, hd), 'void_black')
            bk.quad(Q(0.6, d1, 0), Q(0, d1, 0), Q(0, d1, hd), Q(0.6, d1, hd), 'void_black')
            bk.quad(Q(0, d0, hd), Q(0.6, d0, hd), Q(0.6, d1, hd), Q(0, d1, hd), 'void_black')
        # north side (against the podium), the roof with a coping, and a band of joints like the podium's
        bk.quad(Q(0, S, -3), Q(F, S, -3), Q(F, S, Hb), Q(0, S, Hb), 'stone_ashlar')
        bk.quad(Q(F, 0, -3), Q(F, S, -3), Q(F, S, Hb), Q(F, 0, Hb), 'stone_ashlar')
        bk.face([Q(0, 0, Hb), Q(F, 0, Hb), Q(F, S, Hb), Q(0, S, Hb)], 'roof_flat')
        for (a0, a1, b0, b1) in ((0, F, 0, 0), (0, 0, 0, S)):
            bk.box(((Q(a0, b0, 0)[0] + Q(a1, b1, 0)[0]) / 2, (Q(a0, b0, 0)[1] + Q(a1, b1, 0)[1]) / 2, z0 + Hb + 0.2),
                   (math.hypot(Q(a1, b1, 0)[0] - Q(a0, b0, 0)[0], Q(a1, b1, 0)[1] - Q(a0, b0, 0)[1]) + 0.3, 0.45, 0.4),
                   'stone_ashlar', rotz=math.atan2(Q(a1, b1, 0)[1] - Q(a0, b0, 0)[1], Q(a1, b1, 0)[0] - Q(a0, b0, 0)[0]))
        bk.quad(Q(e1, 0, 2.9, 0.04), Q(F, 0, 2.9, 0.04), Q(F, 0, 3.02, 0.04), Q(e1, 0, 3.02, 0.04), 'concrete_dark')
        # the taller part along the front (as-built 백양로 and south elevations, the 1996 - 1999 frames): its front face
        # flush with the block's, its own coping
        if K.get('tall'):
            t0, td, tt = K['tall']
            Ht = tt - 0.4
            bk.quad(Q(t0, 0, Hb), Q(F, 0, Hb), Q(F, 0, Ht), Q(t0, 0, Ht), 'stone_ashlar')
            bk.quad(Q(F, td, Hb), Q(t0, td, Hb), Q(t0, td, Ht), Q(F, td, Ht), 'stone_ashlar')
            bk.quad(Q(t0, td, Hb), Q(t0, 0, Hb), Q(t0, 0, Ht), Q(t0, td, Ht), 'stone_ashlar')
            bk.quad(Q(F, 0, Hb), Q(F, td, Hb), Q(F, td, Ht), Q(F, 0, Ht), 'stone_ashlar')
            bk.face([Q(t0, 0, Ht), Q(F, 0, Ht), Q(F, td, Ht), Q(t0, td, Ht)], 'roof_flat')
            for (a0, a1, b0, b1) in ((t0, F, 0, 0), (t0, F, td, td), (t0, t0, 0, td)):
                pa_, pb_ = Q(a0, b0, 0), Q(a1, b1, 0)
                bk.box(((pa_[0] + pb_[0]) / 2, (pa_[1] + pb_[1]) / 2, z0 + Ht + 0.2),
                       (math.hypot(pb_[0] - pa_[0], pb_[1] - pa_[1]) + 0.3, 0.45, 0.4), 'stone_ashlar',
                       rotz=math.atan2(pb_[1] - pa_[1], pb_[0] - pa_[0]))
        # the light wall stepping up from the block's west side towards the porch (photo x 1500 - 1562)
        for (a0, a1, top) in K['parapet']:
            pa_, pb_ = Q(0, a0, 0), Q(0, a1, 0)
            bk.box(((pa_[0] + pb_[0]) / 2, (pa_[1] + pb_[1]) / 2, z0 + top / 2 - 1.5), (math.hypot(pb_[0] - pa_[0], pb_[1] - pa_[1]), 0.5, top + 3.0),
                   'stone_ashlar', rotz=math.atan2(pb_[1] - pa_[1], pb_[0] - pa_[0]))
        out.append(bk)
    return out


def museum_porch(A, B, z0, HR, PD):
    """백주년기념관's museum entrance in the 백양로 porch (A north end, B south end of the porch on the face; HR the
    porch's height under the drum's flat face, PD its depth), from the 1996 graduation-album photos of 화학공학 · 전기 ·
    전파 · 전자 · 건축공학 · 기계설계 · 컴퓨터과학과 taken on its steps (2022 재상봉 기념문집; reference/백주년기념관_박물관입구_
    1996_*.jpg) and the 2008 · 2010 · 2011 roadview of the same frontage (reference/고증.md 3.4): between a tall white wall
    (left, north) and a white cylinder (right, south), both in large white panels on a square grid, glass in grey
    mullions leaning out towards its top, white tubes slanting up in front of it, the museum's long white banners
    hanging there; under it a deep dark canopy on two round dark columns over a row of aluminium-framed glass doors,
    and a broad granite flight down to the forecourt.  Right of the glass the glass runs on behind the cylinder, whose
    head stands below the glass's, over a lower white wall with a rough granite band at the canopy's height and a row of
    windows at the lobby floor, to the drum's curved foot (centennial, nw_lobby)."""
    mb = MeshBuilder('lm_centennial_museum')
    P, Le, t, n = edge_P(A, B, z0)                 # s from the north end, d > 0 out of the face (west)
    zf = CAMPUS['centennial_terrace']['porch'] - z0
    # the glass between the white wall and the cylinder: from 14.3 m south of the north-west corner, the cylinder's
    # middle at 32.2 m (2011 roadview 172 - 175 with their headings solved, residuals 0.1 - 0.4 m; first 13 m, 33.7 m)
    S0, S1 = 7.9, 22.9
    zcb, zct = zf + 3.7, zf + 4.5                   # canopy underside / top
    g0, g1 = zct, HR                                # the leaning glass: foot (behind the canopy) and head
    dg0, dg1 = -2.4, -0.6
    dr = -3.2                                       # the doors' plane under the canopy
    # Keep the cylinder and the adjoining low wall at their own levels (1988 elevation, 3.4.3).
    ZL, ZC = 8.8, 10.0
    zw0, zw1 = 3.5, 6.3
    zb0, zb1 = 7.35, 7.7
    W, D = 'stone_panel_white', 'concrete_dark'
    # the white wall left of the glass, the full height of the porch; the drum's soffit over the porch and its ends
    flat_wall(mb, P, 0.0, S0, -3.0, HR, W)
    mb.quad(P(0.0, HR, 0), P(0.0, HR, -PD), P(Le, HR, -PD), P(Le, HR, 0), D)
    for s_ in (0.0, Le):
        mb.face([P(s_, HR, 0), P(s_, HR, -PD), P(s_, 7.0, -PD), P(s_, 7.0, 0)], W)
    # the recess: its sides under the canopy, the leaning sides beside the glass
    lean = lambda s_, f: P(s_, g0 + (g1 - g0) * f, dg0 + (dg1 - dg0) * f)
    fL = (ZL - g0) / (g1 - g0)                                              # the glass where the low wall meets it
    for s_, sg in ((S0, 1), (S1, -1)):
        q = [P(s_, zf, 0), P(s_, zf, dr), P(s_, zcb, dr), P(s_, zcb, 0)]
        mb.face(q if sg > 0 else q[::-1], W)
    mb.face([P(S0, zct, 0), P(S0, g0, dg0), P(S0, g1, dg1), P(S0, g1, 0)], W)
    mb.face([P(S1, ZL, 0), lean(S1, fL), P(S1, g0, dg0), P(S1, zct, 0)], W)  # (right of it the low wall's end)
    mb.face([P(Le, ZL, 0), P(Le, g1, 0), P(Le, g1, dg1), lean(Le, fL)], W)  # the glass's end over the low wall
    # the glass: 6 x 3 large lights in grey mullions, leaning out towards the head, and on in the same bays behind the
    # cylinder and over the low wall to the drum's foot
    mb.quad(lean(S0, 0), lean(S1, 0), lean(S1, 1), lean(S0, 1), 'glass', panes=(3, 1, True))    # the museum's hall
    mb.quad(lean(S1, fL), lean(Le, fL), lean(Le, 1), lean(S1, 1), 'glass', panes=(2, 1, True))
    bay = (S1 - S0) / 6
    for k in range(7):
        s_ = S0 + bay * k
        rod(mb, lean(s_, 0), lean(s_, 1), 0.06, 'frame_silver', seg=4)
    s_ = S1 + bay
    while s_ < Le - 0.6:
        rod(mb, lean(s_, fL), lean(s_, 1), 0.06, 'frame_silver', seg=4)
        s_ += bay
    for j in range(4):
        rod(mb, lean(S0, j / 3), lean(Le if j / 3 > fL else S1, j / 3), 0.06, 'frame_silver', seg=4)
    rod(mb, lean(S1, fL + 0.01), lean(Le, fL + 0.01), 0.06, 'frame_silver', seg=4)
    # the low wall from the glass's right edge to the drum's foot: white panels, the granite band, a row of windows
    # (behind the cylinder too), a coping, and its top back to the glass
    lw = [(S1 + 0.5, Le - 0.5, zw0, zw1)]
    wall_holes(mb, P, S1, Le, -3.0, ZL, W, lw)
    for a_, b_, za_, zb_ in lw:
        reveal(mb, P, a_, b_, za_, zb_, 0.25, W)
        glazing(mb, P, a_, b_, za_, zb_, -0.25, max(2, round((b_ - a_) / 1.6)), 1, 'frame_dark', transom=zw0 + 2.1)
    bar(mb, P, S1, (zb0 + zb1) / 2, Le, (zb0 + zb1) / 2, zb1 - zb0, 0.0, 0.06, 'stone_granite')
    bar(mb, P, S1, ZL - 0.15, Le, ZL - 0.15, 0.3, 0.0, 0.12, W)
    mb.quad(P(S1, ZL, 0), P(Le, ZL, 0), lean(Le, fL), lean(S1, fL), W)
    # the lit floors seen through it: a dark room behind, a slab edge
    mb.quad(P(S0, zct, -7.0), P(S1, zct, -7.0), P(S1, g1, -7.0), P(S0, g1, -7.0), 'hall_wall')
    zz = zf + 6.0
    mb.box(P((S0 + S1) / 2, zz, (dg0 - 7.0) / 2 + (dg1 - dg0) * ((zz - g0) / (g1 - g0)) / 2), (S1 - S0, 7.0 - 1.6, 0.3), D,
           rotz=math.atan2(t.y, t.x))
    # the white tubes slanting up in front of the glass, and the museum's banners hanging between them: six, one in
    # every bay (the three front photos), 「YONSEI UNIVERSITY MUSEUM」 down each (banner_halls: its first row lying down,
    # the image's top along the banner's right edge), the cloth's back plain
    for k in range(1, 6):
        s_ = S0 + (S1 - S0) * k / 6
        rod(mb, P(s_, zct, -1.6), P(s_, HR - 0.3, 0.55), 0.2, 'paint_white', seg=10, caps=True)
    Va, Vb = 1 - 1 / 1024, 1 - 300 / 1024                     # (make_textures.py HALL_BANNERS['museum'])
    for k in range(6):
        s_ = S0 + (S1 - S0) * (k + 0.5) / 6
        zt_, zb_ = g1 - 0.2, zct + 0.5
        mb.quad(P(s_ - 0.5, zb_, 0.3), P(s_ + 0.5, zb_, 0.3), P(s_ + 0.5, zt_, 0.3), P(s_ - 0.5, zt_, 0.3), 'banner_halls',
                uvs=[(1.0, Vb), (1.0, Va), (0.0, Va), (0.0, Vb)])
        mb.quad(P(s_ + 0.5, zb_, 0.3), P(s_ - 0.5, zb_, 0.3), P(s_ - 0.5, zt_, 0.3), P(s_ + 0.5, zt_, 0.3), 'flag_cloth')
        bar(mb, P, s_ - 0.55, zt_ + 0.03, s_ + 0.55, zt_ + 0.03, 0.06, 0.25, 0.36, 'metal_dark', ends=True)
    # the lecture's banner hung under the canopy's edge, in front of the doors (박물관 강좌 「민요의 현장을 찾아서」, three
    # of the four photos: about half the canopy's width, its foot over the doors' heads), and the exhibition's round the
    # cylinder's west side from the granite band up to the cap (「예학명과 중국 양자강 유역 석각」, all four photos)
    Va, Vb = 1 - 377 / 1024, 1 - 506 / 1024                   # (HALL_BANNERS['lecture'])
    sm, zl = (S0 + S1) / 2, zcb - 0.03
    mb.quad(P(sm - 3.7, zl - 0.95, 0.56), P(sm + 3.7, zl - 0.95, 0.56), P(sm + 3.7, zl, 0.56), P(sm - 3.7, zl, 0.56), 'banner_halls',
            uvs=[(0.0, Vb), (1.0, Vb), (1.0, Va), (0.0, Va)])
    mb.quad(P(sm + 3.7, zl - 0.95, 0.55), P(sm - 3.7, zl - 0.95, 0.55), P(sm - 3.7, zl, 0.55), P(sm + 3.7, zl, 0.55), 'flag_cloth')
    # the canopy: a deep dark slab over the doors, its fascia the whole width
    ang = math.atan2(t.y, t.x)
    mb.box(P((S0 + S1) / 2, (zcb + zct) / 2, (dr + 0.5) / 2), (S1 - S0, 0.5 - dr, zct - zcb), D, rotz=ang)
    for sx in (S0 + 2.3, S1 - 2.3):                                          # the two round dark columns
        x_, y_, _ = P(sx, 0, -0.3)
        mb.cylinder((x_, y_), 0.45, z0 + zf, z0 + zcb, 'metal_dark', seg=18)
    # the doors and the lit lobby
    mb.quad(P(S0, zf, 0), P(S1, zf, 0), P(S1, zf, dr), P(S0, zf, dr), 'stone_granite')
    shopfront(mb, P, S0 + 0.3, S1 - 0.3, zf, zcb - 0.05, dr, bays=10, door_h=2.5)
    vestibule(mb, P, S0 + 0.3, S1 - 0.3, zf, zcb - 0.05, dr - 0.03, 5.0, lights=2)
    WALK_FACES.append([P(S0, zf, dr), P(S1, zf, dr), P(S1, zf, 0.2), P(S0, zf, 0.2)])
    # the cylinder, standing half out of the face right of the glass, a cap ring at its head (the glass rises on
    # behind it, front photos), a rough granite band at the canopy's height like the low wall's
    cx, cy, _ = P(S1 + 2.9, 0, 1.2)
    mb.cylinder((cx, cy), 2.6, z0 + zf - 1.5, z0 + ZC - 0.7, W, seg=28, cap_top=False)
    mb.cylinder((cx, cy), 2.75, z0 + ZC - 0.7, z0 + ZC, W, seg=28)
    mb.cylinder((cx, cy), 2.66, z0 + zb0, z0 + zb1, 'stone_granite', seg=28, cap_top=False)
    for k in range(1, int((ZC - 0.7 - zf) / 1.2)):
        zk = zf + k * 1.2
        if not zb0 - 0.2 < zk < zb1 + 0.2:
            mb.cylinder((cx, cy), 2.62, z0 + zk, z0 + zk + 0.04, 'stone_ashlar', seg=28, cap_top=False)
    # its banner (HALL_BANNERS['show']): 100 degrees of it facing 백양로, from over the granite band to under the cap,
    # read from the left
    Va, Vb = 1 - 513 / 1024, 1 - 822 / 1024
    a0, rb, za_, zb_, N = math.atan2(n.y, n.x), 2.68, z0 + zb1 + 0.1, z0 + ZC - 0.8, 16
    ring = [(cx + rb * math.cos(a0 + math.radians(100 * (i / N - 0.5))), cy + rb * math.sin(a0 + math.radians(100 * (i / N - 0.5))))
            for i in range(N + 1)]
    for i, (p_, q_) in enumerate(zip(ring, ring[1:])):
        mb.quad((*p_, za_), (*q_, za_), (*q_, zb_), (*p_, zb_), 'banner_halls', smooth='mu_show',
                uvs=[(i / N, Vb), ((i + 1) / N, Vb), ((i + 1) / N, Va), (i / N, Va)])
    return mb


def centennial_sw(z0):
    """The stepped beds before 백주년기념관's curved lobby glass and the walk climbing beside them (tools/build_campus.py
    centennial_sw, tools/centsw97.py; 자료 R 100-1.jpg, the 1997 scans, reference/고증/3.4): four granite beds, each a
    solid block with a coping, its soil on top (the shrubs stand on it); the walk north-west of them a paved deck in the
    ground's own material with four short granite flights, a coped side wall towards the lawn and a coped kerb along the
    beds.  Heights over the hall's floor z0."""
    C = CAMPUS.get('centennial_sw')
    if not C:
        return []
    mb = MeshBuilder('lm_centennial_sw')
    G, TRIM, STEP = 'stone_granite', 'stone_trim', 'stone_step'

    def prism(poly, zt, zb, top, side, walk=False):
        pts = [Vector((x, y, 0.0)) for x, y in poly]
        if _area2(pts) < 0:
            pts = pts[::-1]
        q = [(p.x, p.y, zt) for p in pts]
        if top:
            oface(mb, q, top, (0, 0, 1))
            if walk:
                WALK_FACES.append(q)
        for a, b in zip(pts, pts[1:] + pts[:1]):
            za = min(zb, ground_top(a.x, a.y) - 0.3)
            zb_ = min(zb, ground_top(b.x, b.y) - 0.3)
            oface(mb, [(a.x, a.y, za), (b.x, b.y, zb_), (b.x, b.y, zt), (a.x, a.y, zt)], side, (b.y - a.y, a.x - b.x, 0))
    # the beds: a granite block to the coping's foot, the coping round its edge, the soil inset (walked: the shrubs)
    for t in C['tiers']:
        zt = z0 + t['top']
        prism(t['poly'], zt + 0.1, zt - 1.0, None, G)
        rim = offset_poly([tuple(p) for p in t['poly']], 0.04)
        prism(rim, zt + 0.16, zt + 0.02, 'stone_trim', TRIM)
        soil = offset_poly([tuple(p) for p in t['poly']], -0.25)
        prism(soil, zt + 0.17, zt + 0.0, 'dirt', 'dirt', walk=True)
    # the walk: strip frame (s along it north-east, w across towards the beds)
    S = C['strip']
    p0, u = Vector((*S['p0'], 0.0)), Vector((*S['u'], 0.0))
    n = Vector((u.y, -u.x, 0.0))
    P = lambda s, w, z: tuple(p0 + u * s + n * w + Vector((0.0, 0.0, z)))
    t, end, ramp = S['tread'], S['end'], S['ramp']
    F = S['flights']

    def walk_z(s):
        z = S['plaza']
        for f in F:
            if s < f['s0']:
                return z
            k = min(f['n'], int((s - f['s0']) / t) + 1)
            if k < f['n']:
                return z + k * f['rise']
            z += f['n'] * f['rise']
        return z
    se = S['se']
    sw_ = lambda s: min(se, key=lambda q: abs(q[0] - s))[1]
    zl = walk_z(end)
    # landings: flat plates between the flights, in the ground's own material (the splat paints the walk)
    for f in F:
        a, b = f['s0'], f['s0'] + (f['n'] - 1) * t
        for k in range(1, f['n'] + 1):                                       # each tread a block down into the ground
            sk = f['s0'] + (k - 1) * t
            dd = t
            zk = z0 + f['z0'] + k * f['rise']
            w1 = min(sw_(sk), sw_(sk + dd))
            q = [P(sk, 0.0, zk), P(sk + dd, 0.0, zk), P(sk + dd, w1, zk), P(sk, w1, zk)]
            oface(mb, q, STEP, (0, 0, 1))
            lo = ground_top(*P(sk, w1 / 2, 0)[:2]) - 0.4
            oface(mb, [P(sk, 0.0, lo), P(sk, w1, lo), P(sk, w1, zk), P(sk, 0.0, zk)], STEP, tuple(-u))
        # walked as one ramp through the nosings (a tread before the first riser to the top riser's nosing), then
        # its top tread flat
        w1 = min(sw_(a), sw_(b + t))
        zt_ = z0 + f['z0'] + f['n'] * f['rise']
        WALK_FACES.append([P(a - t, 0.0, z0 + f['z0']), P(b, 0.0, zt_), P(b, w1, zt_), P(a - t, w1, z0 + f['z0'])])
        WALK_FACES.append([P(b - 0.05, 0.0, zt_), P(b + t + 0.1, 0.0, zt_), P(b + t + 0.1, w1, zt_), P(b - 0.05, w1, zt_)])
    # the landings (and the head beyond the last flight, then down to the ground the game has there)
    lands = [(F[k]['s0'] + F[k]['n'] * t, F[k + 1]['s0']) for k in range(len(F) - 1)] + [(F[-1]['s0'] + F[-1]['n'] * t, end)]
    for a, b in lands:
        zz = z0 + walk_z(a + 0.01)
        ss = [a] + [q[0] for q in se if a < q[0] < b] + [b]
        for sa, sb in zip(ss[:-1], ss[1:]):
            wa, wb = sw_(sa), sw_(sb)
            q = [P(sa, 0.0, zz), P(sb, 0.0, zz), P(sb, wb, zz), P(sa, wa, zz)]
            oface(mb, q, 'terrain_drape', (0, 0, 1))
            WALK_FACES.append(q)
    ss = [end + ramp * k / 6 for k in range(7)]
    for sa, sb in zip(ss[:-1], ss[1:]):
        za = z0 + zl + (ground_top(*P(end + ramp, 2.5, 0)[:2]) - z0 - zl) * (sa - end) / ramp
        zb = z0 + zl + (ground_top(*P(end + ramp, 2.5, 0)[:2]) - z0 - zl) * (sb - end) / ramp
        q = [P(sa, 0.0, za), P(sb, 0.0, zb), P(sb, sw_(sb), zb), P(sa, sw_(sa), za)]
        oface(mb, q, 'terrain_drape', (0, 0, 1))
        WALK_FACES.append(q)
    # the side wall towards the lawn (w 0) and the kerb along the beds: coped, 0.25 m over the walk, stepping with it
    ss = [F[0]['s0'] - 0.3] + [F[0]['s0'] + 0.25 * k for k in range(int((end + ramp - F[0]['s0']) / 0.25) + 1)]
    for side in (0, 1):
        for sa, sb in zip(ss[:-1], ss[1:]):
            za_, zb_ = walk_z(sa), walk_z(sb)
            if sa >= end:
                frac = lambda s_: min(1.0, (s_ - end) / ramp)
                gz = ground_top(*P(end + ramp, 2.5, 0)[:2]) - z0
                za_, zb_ = zl + (gz - zl) * frac(sa), zl + (gz - zl) * frac(sb)
            wa, wb = (0.0, 0.0) if side == 0 else (sw_(sa), sw_(sb))
            o = -0.3 if side == 0 else 0.2
            qa, qb = P(sa, wa + o, 0), P(sb, wb + o, 0)
            ra, rb = P(sa, wa, 0), P(sb, wb, 0)
            zt_a, zt_b = z0 + za_ + 0.25, z0 + zb_ + 0.25
            lo = min(ground_top(*qa[:2]), ground_top(*qb[:2])) - 0.4
            for (x0, y0), (x1, y1) in (((ra[0], ra[1]), (rb[0], rb[1])), ((qa[0], qa[1]), (qb[0], qb[1]))):
                mb.quad((x0, y0, lo), (x1, y1, lo), (x1, y1, zt_b), (x0, y0, zt_a), G)
                mb.quad((x1, y1, lo), (x0, y0, lo), (x0, y0, zt_a), (x1, y1, zt_b), G)
            mb.quad((ra[0], ra[1], zt_a + 0.06), (rb[0], rb[1], zt_b + 0.06), (qb[0], qb[1], zt_b + 0.06), (qa[0], qa[1], zt_a + 0.06), TRIM)
            mb.quad((qa[0], qa[1], zt_a + 0.06), (qb[0], qb[1], zt_b + 0.06), (rb[0], rb[1], zt_b + 0.06), (ra[0], ra[1], zt_a + 0.06), TRIM)
    return [mb]


def centennial_terrace():
    """The terrace before 백주년기념관's 백양로 face (tools/build_campus.py CENT_TERRACE; Kakao roadview 2008-08 ·
    2010-12, reference/고증.md 3.4): from the paved apron behind the sidewalk's ginkgo row (the trees in round pits with
    a low kerb) three broad granite flights up to the museum porch's level -- six risers (five north of the doors' axis),
    a deep landing, five between two planters of clipped shrubs, a landing, five more between two planters -- with
    a granite wall retaining the lawn south of them. North of them the second landing opens onto a round court,
    seven steps above the asphalt and five below the porch (1997 scans and 2001 photo, 3.4.1).
    Laid out in the face frame: s along the face from its north-west corner (south), d out of it (west)."""
    T = CAMPUS.get('centennial_terrace')
    if not T:
        return []
    o, tv, nv = Vector((*T['o'], 0.0)), Vector((*T['t'], 0.0)), Vector((*T['n'], 0.0))
    P = lambda s, d, z: tuple(o + tv * s + nv * d + Vector((0.0, 0.0, z)))
    r, t = T['rise'], T['tread']
    mb = MeshBuilder('lm_centennial_terrace')
    G, TRIM, STEP = 'stone_granite', 'stone_trim', 'stone_step'

    def block(sd, zt, zb, top, side, walk=False, cells=False):
        """a solid block on the (s, d) quad sd (any winding), its top at zt (one value or four), sides down to zb"""
        zt = list(zt) if isinstance(zt, (list, tuple)) else [zt] * 4
        q = [P(s, d, z) for (s, d), z in zip(sd, zt)]
        if _area2([Vector(c) for c in q]) < 0:
            q = q[::-1]
        if cells:
            uw_block(mb, q, zb, top, side, walk=walk)
            return
        oface(mb, q, top, (0, 0, 1))
        for a, b in zip(q, q[1:] + q[:1]):
            oface(mb, [(a[0], a[1], zb), (b[0], b[1], zb), (b[0], b[1], b[2]), (a[0], a[1], a[2])], side, (b[1] - a[1], a[0] - b[0], 0))
        if walk:
            WALK_FACES.append(q)

    def ramp(s0, s1, d0, z0, d1, z1):
        WALK_FACES.append([P(s0, d0, z0), P(s1, d0, z0), P(s1, d1, z1), P(s0, d1, z1)])

    def zone(s0, s1, d_top, d_foot):
        """the flight's zone for the web app (main.js clearEntrances): origin at its head, u along the face, v down it"""
        c = Vector(P((s0 + s1) / 2, d_top, 0.0))
        ENTRANCES.append(dict(o=[round(c.x, 2), round(c.y, 2)], u=[round(tv.x, 4), round(tv.y, 4)], v=[round(nv.x, 4), round(nv.y, 4)],
                              hw=round((s1 - s0) / 2, 2), len=round(d_foot - d_top + 0.6, 2)))
    F = T['flights']
    pl = T['planters']
    for fi, f in enumerate(F):
        s0, s1, d0, n, z0 = f['s0'], f['s1'], f['d0'], f['n'], f['z0']
        d_top = d0 - (n - 1) * t
        for k in range(1, n + 1):
            a, b = (f['low'] if (k == 1 and f.get('low')) else (s0, s1))
            dk = d0 - (k - 1) * t
            dd = t if k == n else t + 0.03                                    # (the top one meets the landing)
            block([(a, dk), (b, dk), (b, dk - dd), (a, dk - dd)], z0 + k * r, z0 - 0.8, STEP, STEP)
        # its walked surface (north of the doors' axis the lower flight starts a riser up) and its zones between the
        # planters: one ramp through the nosings, from a tread before the first riser (from the risers' feet it left
        # every riser standing up to a rise over it, and the walker's ankle ray met the first one with no step behind
        # it: no walker got up the upper flight)
        if f.get('low'):
            lo0 = f['low'][0]
            ramp(lo0, s1, d0 + t, z0, d_top, z0 + n * r)
            ramp(s0, lo0, d0, z0 + r, d_top, z0 + n * r)
        else:
            ramp(s0, s1, d0 + t, z0, d_top, z0 + n * r)
        ramp(s0, s1, d_top, z0 + n * r, d_top - t - 0.02, z0 + n * r)       # (its top tread, up to the landing)
        cuts = sorted(p['s'] for p in pl if p['f'] == fi)
        edges = [s0] + [v for c in cuts for v in c] + [s1]
        for a, b in zip(edges[::2], edges[1::2]):
            if b - a > 0.6:
                zone(a + 0.1, b - 0.1, d_top - 0.3, d0 + 0.3)
        # the planters: granite boxes from the flight's foot to its head, their tops sloping with it, shrubs on them
        for p in pl:
            if p['f'] != fi:
                continue
            a, b = p['s']
            block([(a, d0 + 0.02), (b, d0 + 0.02), (b, d_top - 0.5), (a, d_top - 0.5)],
                  [z0 + 0.5, z0 + 0.5, z0 + n * r + 0.45, z0 + n * r + 0.45], z0 - 0.5, 'dirt', G, walk=True)
            for (u0, u1) in ((a - 0.06, a + 0.12), (b - 0.12, b + 0.06)):        # the coped rims along their sides
                block([(u0, d0 + 0.05), (u1, d0 + 0.05), (u1, d_top - 0.53), (u0, d_top - 0.53)],
                      [z0 + 0.58, z0 + 0.58, z0 + n * r + 0.53, z0 + n * r + 0.53], z0 + 0.3, TRIM, TRIM)
            block([(a - 0.06, d0 + 0.08), (b + 0.06, d0 + 0.08), (b + 0.06, d0 - 0.1), (a - 0.06, d0 - 0.1)], z0 + 0.58, z0 - 0.3,
                  TRIM, TRIM)
    # the landings and the porch's level (granite in cells), the first between the lower and the middle flight
    l1, l2, zp = T['l1'], T['l2'], T['porch']
    fL, fM, fU = F
    dl1 = fL['d0'] - (fL['n'] - 1) * t
    dm1 = fM['d0'] - (fM['n'] - 1) * t
    du1 = fU['d0'] - (fU['n'] - 1) * t
    block([(fL['s0'], dl1 - t), (fL['s1'], dl1 - t), (fL['s1'], fM['d0']), (fL['s0'], fM['d0'])], l1, l1 - 0.8, STEP, STEP, walk=True, cells=True)
    block([(fU['s0'], dm1 - t), (fM['s1'], dm1 - t), (fM['s1'], fU['d0']), (fU['s0'], fU['d0'])], l2, l2 - 0.8, STEP, STEP, walk=True, cells=True)
    block([(fU['s0'], du1 - t), (fL['s1'], du1 - t), (fL['s1'], 0.0), (fU['s0'], 0.0)], zp, zp - 0.8, STEP, STEP, walk=True, cells=True)
    # Coped side wall south of all three flights. The second landing opens north onto the court.
    sS = fL['s1']
    prof = [(fL['d0'], l1 + 0.08), (fM['d0'] + 0.3, l1 + 0.35), (dm1, l2 + 0.4), (fU['d0'] + 0.3, l2 + 0.4), (du1, zp + 0.4), (0.0, zp + 0.4)]
    sa, sb = sS, sS + 0.4
    for (da, za), (db, zb) in zip(prof[:-1], prof[1:]):
        block([(sa, da), (sb, da), (sb, db), (sa, db)], [za - 0.1, za - 0.1, zb - 0.1, zb - 0.1], l1 - 2.2, G, G)
        block([(sa - 0.04, da), (sb + 0.04, da), (sb + 0.04, db), (sa - 0.04, db)], [za, za, zb, zb], min(za, zb) - 0.14, TRIM, TRIM)
    # the retaining wall along the apron south of the flights: dressed granite, a coping, its face on the foot line;
    # stepping down by the drum's foot, and turning back into the lawn at its south end
    dW = fL['d0']
    W = T['wall']
    for w in W:
        zb = min(T['foot'], w['top'] - 0.9) - 0.4
        block([(w['s0'], dW), (w['s1'], dW), (w['s1'], dW - 0.45), (w['s0'], dW - 0.45)], w['top'] - 0.1, zb, G, G)
        block([(w['s0'], dW + 0.05), (w['s1'], dW + 0.05), (w['s1'], dW - 0.5), (w['s0'], dW - 0.5)], w['top'], w['top'] - 0.14, TRIM, TRIM)
    we = W[-1]
    block([(we['s1'] - 0.45, dW), (we['s1'], dW), (we['s1'], dW - 4.0), (we['s1'] - 0.45, dW - 4.0)], we['top'], we['top'] - 1.4, G, TRIM)
    # the lawn on the wall: a band in the ground's own material from the coping's back down to the terrain 5 m in (the
    # 5 m grid cannot step up at the wall), walked on
    BAND = (dW - 0.5, dW - 2.5, dW - 5.5)
    for w in W:
        ss = [w['s0'] + 0.4 + k * (w['s1'] - w['s0'] - 0.4) / max(1, int(w['s1'] - w['s0'])) for k in range(int(w['s1'] - w['s0']) + 1)]
        prev = None
        for s_ in ss:
            gx, gy, _ = P(s_, BAND[2], 0.0)
            zg = ground_top(gx, gy) + 0.02
            zt_ = w['top'] - 0.1
            cur = [P(s_, BAND[0], zt_), P(s_, BAND[1], max(zg, zt_ - 0.25) if zg < zt_ else zg), P(s_, BAND[2], zg)]
            if prev:
                for a0, a1, b0, b1 in zip(prev[:-1], prev[1:], cur[:-1], cur[1:]):
                    q = [a0, b0, b1, a1]
                    oface(mb, q, 'terrain_drape', (0, 0, 1))
                    WALK_FACES.append(q)
            prev = cur
    # North court (3.4.1). Three quadrants of a disc, open south-east to the second landing.
    # The new porch flight sits further in than the main one, with a planter between them.
    C = T['court']
    sc, dc, rad = C['s'], C['d'], C['radius']
    count, run = C['n'], C['tread']
    foot = l2 - count * r
    side, div = C['side'], C['divider']
    ds = dc - rad
    head = ds - (fU['n'] - 1) * t
    edge = fU['s0']

    def rect(a, b, d0, d1):
        return [(a, d0), (b, d0), (b, d1), (a, d1)]

    def at(direction, radius):
        return sc + radius * direction[0], dc + radius * direction[1]

    def sector(a, b, inner, outer):
        return [at(a, inner), at(b, inner), at(b, outer), at(a, outer)]

    for a, b in zip(C['arc'], C['arc'][1:]):
        # One walk ramp through the seven nosings in each sector, as for the straight flights.
        for k in range(count):
            rho = rad + k * run
            block(sector(a, b, rho - run, rho), l2 - k * r, foot - 0.6, STEP, STEP)
        q = sector(a, b, rad, rad + count * run)
        WALK_FACES.append([P(*p, z) for p, z in zip(q, (l2, l2, foot, foot))])
        for u, v, radius in ((a, b, rad - run), ((a[0], -a[1]), (b[0], -b[1]), rad),
                             ((-a[0], a[1]), (-b[0], b[1]), rad)):
            top = [P(sc, dc, l2), P(*at(u, radius), l2), P(*at(v, radius), l2)]
            oface(mb, top, STEP, (0, 0, 1))
            WALK_FACES.append(top)
        WALK_FACES.append([P(*p, l2) for p in sector(a, b, rad - run, rad)])

    # The 2001 view shows a continuous pale cap. Split the wall below its lip and near
    # the paving so the occlusion at those joints doesn't spread over the granite.
    def bed_wall(ring, z, bottom):
        points = [Vector(P(s, d, z)) for s, d in ring]
        if _area2(points) < 0:
            points.reverse()
        rows = [z - h for h in (0, 0.23, 0.65, 1.15, 1.4, 1.65) if z - h > bottom] + [bottom]
        for a, b in zip(points, points[1:] + points[:1]):
            n = Vector((b.y - a.y, a.x - b.x, 0)).normalized()
            cols = max(1, math.ceil((b - a).length / 0.8))
            for i in range(cols):
                p, q = a.lerp(b, i / cols), a.lerp(b, (i + 1) / cols)
                for hi, lo in zip(rows, rows[1:]):
                    oface(mb, [(p.x, p.y, lo), (q.x, q.y, lo), (q.x, q.y, hi), (p.x, p.y, hi)], G, n)
            cap = [tuple(v) for v in (a + 0.1 * n, b + 0.1 * n, b - 0.14 * n, a - 0.14 * n)]
            uw_block(mb, cap, z - 0.14, TRIM, TRIM)

    for bed in C['beds']:
        for (a, b), (c, e) in zip(bed, bed[1:]):
            soil = [P(*p, l2 + 0.28) for p in (a, c, e, b)]
            oface(mb, soil, 'dirt', (0, 0, 1))
            WALK_FACES.append(soil)
        bed_wall([a for a, b in bed] + [b for a, b in reversed(bed)], l2 + 0.38, foot - 0.8)

    # The sloping apron between the circular flight and the lower straight one.
    _, outer = C['beds'][1][0][1]   # outside corner at the western end of the arc
    zn = T['foot'] + r
    A = T['apron']
    for (sa, ca), (sb, cb) in zip(A, A[1:]):
        if sa >= fL['s0']:
            break
        da, za = ca[-1]
        db, zb = cb[-1]
        if sb > fL['s0']:
            sb, db, zb = fL['s0'], da, za
        block([(sa, outer), (sb, outer), (sb, db), (sa, da)], [za, zb, zb, za], zn - 0.9, 'terrain_drape', G, walk=True, cells=True)
    block(rect(fL['s0'] - 0.3, fL['s0'], outer, T['box']['d'][0]), l1 + 0.2, zn - 0.5, TRIM, G)

    for quad, z in ((rect(sc, div, ds, dc), l2), (rect(div, edge, fU['d0'], dc), l2),
                    (rect(side, div, 0, head - t), zp), (rect(div, edge, 0, head - 0.5), zp)):
        block(quad, z, foot - 0.5, STEP, G, walk=True, cells=True)
    for k in range(fU['n']):
        dk = ds - k * t
        block(rect(side, div, dk, dk - t), l2 + (k + 1) * r, foot, STEP, STEP)
    ramp(side, div, ds + t, l2, head, zp)
    ramp(side, div, head, zp, head - t, zp)
    zone(side + 0.1, div - 0.1, head - 0.3, ds + 0.3)
    block(rect(side - 0.35, side, 0, head), zp + 0.32, foot, TRIM, G)
    divider = rect(div, edge, head - 0.5, fU['d0'])
    soil = [P(*p, zp + 0.22) for p in divider]
    oface(mb, soil, 'dirt', (0, 0, 1))
    WALK_FACES.append(soil)
    bed_wall(divider, zp + 0.32, l2 - 0.1)

    # The low box beside the first straight flight.
    (sa, sb), (da, db) = T['box']['s'], T['box']['d']
    zt = zn + T['box']['h']
    block(rect(sa, sb, da, db), zt - 0.12, zn - 1.0, 'dirt', G, walk=True)
    for u0, u1, v0, v1 in ((sa, sb, db - 0.25, db), (sa, sb, da, da + 0.25), (sa, sa + 0.25, da, db), (sb - 0.25, sb, da, db)):
        block(rect(u0 - 0.04, u1 + 0.04, v0 - 0.04, v1 + 0.04), zt, zt - 0.4, TRIM, TRIM)
    # the apron: its paving in the ground's own material (the splat paints it), walked on; the tree pits on it
    for (sa, ca), (sb, cb) in zip(A[:-1], A[1:]):
        for (dA0, zA0), (dA1, zA1), (dB0, zB0), (dB1, zB1) in zip(ca[:-1], ca[1:], cb[:-1], cb[1:]):
            q = [P(sa, dA0, zA0), P(sb, dB0, zB0), P(sb, dB1, zB1), P(sa, dA1, zA1)]
            oface(mb, q, 'terrain_drape', (0, 0, 1))
            WALK_FACES.append(q)
    for (sa, ca) in (A[0], A[-1]):
        lo = min(z for _, z in ca) - 0.6
        for (dA0, zA0), (dA1, zA1) in zip(ca[:-1], ca[1:]):
            oface(mb, [P(sa, dA0, lo), P(sa, dA1, lo), P(sa, dA1, zA1), P(sa, dA0, zA0)], G, tuple(tv * (-1 if sa == A[0][0] else 1)))

    def lerp_xp(x, xp, fp):
        if x <= xp[0]:
            return fp[0]
        for (x0, f0), (x1, f1) in zip(zip(xp, fp), zip(xp[1:], fp[1:])):
            if x <= x1:
                return f0 + (f1 - f0) * (x - x0) / max(x1 - x0, 1e-9)
        return fp[-1]

    def apron_z(x, y):
        q = Vector((x, y, 0.0)) - o
        s, d = q.dot(tv), q.dot(nv)
        k = max(0, min(len(A) - 2, int(s - A[0][0])))
        (sa, ca), (sb, cb) = A[k], A[k + 1]
        za = lerp_xp(-d, [-v for v, _ in ca], [z for _, z in ca])
        zb_ = lerp_xp(-d, [-v for v, _ in cb], [z for _, z in cb])
        f_ = min(1.0, max(0.0, s - sa))
        return za + (zb_ - za) * f_
    for (x, y) in T.get('pits', []):
        z = apron_z(x, y)
        mb.cylinder((x, y), 0.68, z - 0.3, z + 0.08, 'curb', seg=24, cap_top=False)
        ring = [(x + rr * math.cos(2 * math.pi * k / 24), y + rr * math.sin(2 * math.pi * k / 24)) for k in range(24) for rr in (0.68,)]
        inner = [(x + 0.56 * math.cos(2 * math.pi * k / 24), y + 0.56 * math.sin(2 * math.pi * k / 24)) for k in range(24)]
        for k in range(24):
            j = (k + 1) % 24
            oface(mb, [(*ring[k], z + 0.08), (*ring[j], z + 0.08), (*inner[j], z + 0.08), (*inner[k], z + 0.08)], 'curb', (0, 0, 1))
        oface(mb, [(*p, z + 0.03) for p in inner], 'dirt', (0, 0, 1))
    return [mb]


def north_box(A, B, C, z0, ZB=10.8, rows=None):
    """백주년기념관's north end (2010 roadview from the road along its north side, reference/고증.md 3.4): the north-east
    face (A -> B, towards 광혜원) and the north-north-west side (B -> C) of the box (centennial), ZB high, three rows of
    strip windows in its lower part in the same grey panels as the podium, the plain wall above."""
    mb = MeshBuilder('lm_centennial_north')
    A, B, C = Vector(A), Vector(B), Vector(C)
    W = 'stone_ashlar'
    # sills over the hall's datum: the 2010-12 roadview from the north road (1016786960, zoom 0, the north-north-west face
    # between the paving at its foot and its coping, reference/고증/3.4 「북쪽 면의 창 띠와 발치」) has the lowest row's
    # sill 3.0 m over the paving (32.5 m 해발 in the 1997 scans, 4.7 m over the hall's datum), the rows 4.6 m apart and
    # 0.65 m high (rows: their sills over the hall's datum; the box now stands at the scans' roof, CENT_SEA, so the rows
    # are the frame's own; without them, three closed up under a lower coping)
    rows = rows or (7.7, 11.8, 15.9)
    for p, q in ((A, B), (B, C)):
        P, L, t, n = edge_P(tuple(p), tuple(q), z0)
        holes = []
        nb = max(1, int((L - 2.0) / 4.4))
        w_ = (L - 2.0) / nb
        for zs_ in rows:
            for k in range(nb):
                holes.append((1.0 + w_ * k + 0.5, 1.0 + w_ * (k + 1) - 0.5, zs_, zs_ + 0.65))
        wall_holes(mb, P, 0.0, L, -3.0, ZB, W, holes)
        for a_, b_, za_, zb_ in holes:
            reveal(mb, P, a_, b_, za_, zb_, 0.25, W)
            glazing(mb, P, a_, b_, za_, zb_, -0.25, max(2, round((b_ - a_) / 1.4)), 1, 'frame_dark')
        for zz in (3.2, 6.0):                                               # the podium's joint bands carried on
            bar(mb, P, 0.0, zz + 0.07, L, zz + 0.07, 0.14, 0.0, 0.04, 'concrete_dark')
        bar(mb, P, -0.1, ZB + 0.25, L + 0.1, ZB + 0.25, 0.5, 0.0, 0.12, W)  # the coping (the box's roof: centennial)
    return mb


# ============================================================================= 대강당
def fret_rail(mb, pts, h=0.9, flip=False, mat='frame_silver', top='chrome', span=1.0, ends=(True, True)):
    """A steel railing along the line pts (local 3D: the feet of its posts, on a floor's edge or down the ends of a
    flight's treads), as the 대강당's porch and its flight have in the 2009 photos (자료 L): flat posts every `span` or so and at the line's bends, a bright round tube over them, a
    slim rail a hand over the floor, and in each panel between a fret of two rectangles that overlap corner to
    corner, tied by short bars to the tube, the rail and the posts.  Down a flight the panel leans with the line (its
    uprights upright).  flip: the fret's mirror image (the two sides of the flight mirror each other).  ends: a post
    at the line's first / last point (False where it meets a wall or another run's post)."""
    pts = [Vector(p) for p in pts]
    ZB, ZT, R = 0.13, h - 0.03, 0.026               # the low rail, the tube's axis, its radius: over the feet
    feet = []                                       # the posts' feet, run by run
    for A, B in zip(pts, pts[1:]):
        n_ = max(1, int(round((B - A).length / span)))
        feet.append([A + (B - A) * k / n_ for k in range(n_ + 1)])
    up = lambda p, z: (p.x, p.y, p.z + z)
    for k, run in enumerate(feet):
        A, B = run[0], run[-1]
        rz = math.atan2(B.y - A.y, B.x - A.x)
        rod(mb, up(A, ZT), up(B, ZT), R, top, seg=8, caps=True)
        rod(mb, up(A, ZB), up(B, ZB), 0.011, mat, seg=4)
        for j, p in enumerate(run):
            if (j == 0 and k > 0) or (j == 0 and not ends[0]) or (j == len(run) - 1 and k == len(feet) - 1 and not ends[1]):
                continue                            # (a bend's post belongs to the run before it)
            mb.box((p.x, p.y, p.z + (ZT - R) / 2), (0.05, 0.024, ZT - R), mat, rotz=rz, skip=('bottom', 'top'))
        for a_, b_ in zip(run, run[1:]):            # the fret of a panel: s along it, t from the low rail to the tube
            P = lambda s_, t_: tuple(a_ + (b_ - a_) * (1 - s_ if flip else s_)) [:2] + (
                (a_.z + (b_.z - a_.z) * (1 - s_ if flip else s_)) + ZB + t_ * (ZT - R - ZB),)
            bars = []
            for s0, s1, t0, t1 in ((0.10, 0.62, 0.42, 0.86), (0.38, 0.90, 0.14, 0.58)):
                bars += [((s0, t0), (s1, t0)), ((s1, t0), (s1, t1)), ((s1, t1), (s0, t1)), ((s0, t1), (s0, t0))]
            bars += [((0.36, 0.86), (0.36, 1.0)), ((0.64, 0.14), (0.64, 0.0)), ((0.10, 0.64), (0.0, 0.64)), ((0.90, 0.36), (1.0, 0.36))]
            for q0, q1 in bars:
                rod(mb, P(*q0), P(*q1), 0.009, mat, seg=4)


def grid_window(mb, P, a, b, za, zb, d, cols, rows, frame='frame_dark', glass='glass_reflect', vents=(), vent_glass='glass',
                fw=0.06, hall=False):
    """A steel window over [a, b] x [za, zb] at depth d of a wall P: a grid of cols x rows lights on slim bars, the rows
    in `vents` (counted from the top) hopper sashes whose glass reads darker (대강당: the first and fourth rows of its
    tall windows in the 2009 front photo, 자료 L)."""
    rh = (zb - za) / rows
    k = 0
    while k < rows:                                    # one glass face per run of rows of the same kind
        vent = k in vents
        j = k
        while j + 1 < rows and ((j + 1) in vents) == vent:
            j += 1
        z1, z0 = zb - k * rh, zb - (j + 1) * rh
        mb.quad(P(a, z0, d), P(b, z0, d), P(b, z1, d), P(a, z1, d), vent_glass if vent else glass,
                panes=(max(1, round((b - a) / 1.5)), max(1, round((z1 - z0) / 2.6)), hall))
        k = j + 1
    for c in range(cols + 1):
        x = a + (b - a) * c / cols
        bar(mb, P, x, za, x, zb, fw if 0 < c < cols else fw * 1.6, d, d + 0.06, frame)
    for r in range(rows + 1):
        heavy = r in (0, rows) or (rows - r) in vents or (rows - r - 1) in vents
        bar(mb, P, a, za + rh * r, b, za + rh * r, fw * 1.6 if heavy else fw, d, d + 0.06, frame)


def diamond_grille(mb, P, a, b, za, zb, d, pitch=0.32, w=0.022, mat='frame_dark'):
    """A lattice of diagonal bars over [a, b] x [za, zb] in front of a window at depth d (대강당's lobby windows)."""
    H = zb - za
    s0 = a - H
    while s0 < b:
        sa_, sb_ = max(a, s0), min(b, s0 + H)
        if sb_ - sa_ > 0.03:
            bar(mb, P, sa_, za + sa_ - s0, sb_, za + sb_ - s0, w, d, d + 0.03, mat)
            bar(mb, P, sa_, zb - (sa_ - s0), sb_, zb - (sb_ - s0), w, d, d + 0.03, mat)
        s0 += pitch


def auditorium():
    """대강당 (finished December 1958 as a hall of 2,300 seats, four storeys of reinforced concrete: 연세대학교 건물의
    역사, 자료 G), from the 2009 photos (자료 L) and
    the school's own photo (reference/학교연혁_대강당.jpg).  A hall clad in pale granite courses whose gable faces
    백양로, a wall of panels with a small cross near the top; the gable's shoulders stand 1.6 m in from the outer faces
    of the end towers, over a knee of wall above their tops.  Under it a clerestory of small windows, one over each
    tall window, a deep band, and five bays of 3.7 m between broad pilasters: in each a recessed frame holding a pair of
    tall steel windows (2 x 10 lights of pale green glass on dark bars, a darker row of hoppers) parted by a strip of
    stone.  At the foot the lobby: three bays of glass doors in brass frames, a grilled window in each outer bay,
    lanterns on the pilasters.  The end towers, two bays wide, stand a little forward with stepped returns, each with a
    recessed panel of two tall windows (2 x 16 lights).
    Proportions: the widths share the OSM front (34 m) out as the school's frontal photo does (towers 7.7 m, bays
    3.7 m); the heights are that photo's times 0.765: a camera fitted to the 2009 front photo (17 corners, 6 px rms)
    finds the school's image stretched upright by 1.3, and so do its stone courses (0.5 m) and window shapes.
    The lobby floor is a porch 3.5 m over the forecourt, a shelf 2 m deep between the towers: a broad flight of 25
    risers before the three door bays, a fretted steel railing down both its sides and along the porch's edge.  Lower
    wings fill the rest of the OSM outline: two storeys with hipped roofs at the front, flat-roofed blocks at the back."""
    b = bld(371403811)
    fp = b['footprint']
    fa, fb = Vector(fp[1]), Vector(fp[0])            # the main hall's 34 m front, south -> north
    v = (fb - fa).normalized()
    u = Vector((v.y, -v.x))                          # into the hall (east, away from 백양로)
    m = (fa + fb) / 2
    # local frame: x along the front from north to south, y into the hall: the gable plane at y = 0, the porch at -y
    ang = math.atan2(-v.y, -v.x)
    zf = max(ground(*(m - u * 4.0 + v * s_)) for s_ in (-14.0, -7.0, 0.0, 7.0, 14.0))     # the forecourt
    mb = MeshBuilder('lm_auditorium')
    mb.xf = local_frame(m.x, m.y, ang, zf)
    gl = local_ground(mb)
    loc = lambda p: ((Vector(p) - m).dot(-v), (Vector(p) - m).dot(u))
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))

    def bx(xa, xb, ya, yb, za, zb_, mat, **kw):
        mb.box(((xa + xb) / 2, (ya + yb) / 2, (za + zb_) / 2), (xb - xa, yb - ya, zb_ - za), mat, **kw)

    def courses(P, s0, s1, z0, z1, head=None, holes=(), d=0.012, jw=0.012):
        """joints of the granite cladding on a wall P: beds every 0.5 m (from the porch), heads every `head` m from
        s0 (stack bond), round the openings `holes`"""
        def runs(a, b, cuts):
            for c0, c1 in sorted(cuts):
                if c0 > a:
                    yield a, min(c0, b)
                a = max(a, c1)
            if a < b:
                yield a, b
        z = Zp + 0.5
        while z < z1 - 0.1:
            if z > z0 + 0.1:
                for a_, b_ in runs(s0, s1, [(h[0], h[1]) for h in holes if h[2] < z < h[3]]):
                    mb.quad(P(a_, z - jw, d), P(b_, z - jw, d), P(b_, z + jw, d), P(a_, z + jw, d), 'concrete_dark')
            z += 0.5
        if head:
            n_ = max(1, round((s1 - s0) / head))
            for k in range(1, n_):
                x = s0 + (s1 - s0) * k / n_
                for a_, b_ in runs(z0, z1, [(h[2], h[3]) for h in holes if h[0] < x < h[1]]):
                    mb.quad(P(x - jw, a_, d), P(x + jw, a_, d), P(x + jw, b_, d), P(x - jw, b_, d), 'concrete_dark')

    def side(x, ya, yb, za, zb_, facing):
        """a wall in the plane x = const from y = ya to yb, facing +x (facing > 0) or -x"""
        P, L, _, _ = edge_P((x, ya), (x, yb)) if facing > 0 else edge_P((x, yb), (x, ya))
        flat_wall(mb, P, 0, L, za, zb_, wall)
    wall = 'stone_panel_wide'
    hx = (fb - fa).length / 2
    D = max(loc(p)[1] for p in fp)
    Zp = 3.5                     # the porch and lobby floor over the forecourt (the scans of 1996 - 99: 3.5 m, 고증 3.7)
    He = Zp + 11.75              # the cornice under the gable, the tops of the end towers
    Hk = Zp + 12.42              # the hall's eaves: a knee of gable wall over the towers
    Hr = Zp + 16.9               # its ridge
    hb = hx - 1.6                # the gable's half width (the hall's upper walls stand in from the towers)
    T, pp = 7.72, 0.9            # end towers: width, how far their face stands out of the gable plane
    x0 = -hx + T                 # the recessed middle between the towers: five bays (x0 < 0, mirrored at -x0)
    pb = (2 * hx - 2 * T) / 5    # bay pitch (3.72 m)
    pl = 0.86                    # pilaster face
    yP_, yB = -0.45, -0.2        # the faces of the pilasters and the band; the wall of the bays behind them
    zL, zS, zW0, zW1 = Zp + 2.45, Zp + 3.2, Zp + 3.8, Zp + 9.5     # lobby top, its lintel band, the tall windows
    zH, zC0, zC1 = Zp + 9.95, Zp + 10.75, Zp + 11.58               # bay heads, the band over them, the clerestory
    zb = -9.0                    # the walls go on down into the slope (the back stands ~11 m higher)
    cs = [x0 + (k + 0.5) * pb for k in range(5)]                   # bay centres
    ww, ws = 1.03, 0.55          # tall window width, the stone strip between a pair
    wins = [(c + sg * (ws + ww) / 2 - ww / 2, c + sg * (ws + ww) / 2 + ww / 2) for c in cs for sg in (-1, 1)]
    ret = [(0.30, -pp), (0.15, -0.72), (0.0, -0.58)]               # tower returns: (how far out from the bays a
    X0 = -x0                                                       #  face's inner edge is, its y)
    XR = X0 + ret[0][0]                                            # the towers' faces end at x = -XR and XR
    xr = -XR
    # --- side and back walls up to the cornice: a row of small clerestory windows high up the long sides
    body = [(-hx, 0.0), (hx, 0.0), (hx, D), (-hx, D)]
    for i in (1, 2, 3):
        P, Le, t, n = edge_P(body[i], body[(i + 1) % 4])
        holes = []
        if i in (1, 3):
            for k in range(int((Le - 16.0) / 3.4)):
                s_ = 12.0 + k * 3.4
                s_ = s_ if i == 1 else Le - s_
                holes.append((s_ - 0.6, s_ + 0.6, He - 2.2, He - 1.3))
        wall_holes(mb, P, 0, Le, zb, He, wall, holes)
        for a_, b_, za_, zb_ in holes:
            reveal(mb, P, a_, b_, za_, zb_, 0.2, wall)
            glazing(mb, P, a_, b_, za_, zb_, -0.2, 1, 1, 'frame_dark')
        bar(mb, P, -0.2, He - 0.1, Le + 0.2, He - 0.1, 0.2, 0.0, 0.2, 'stone_trim', ends=True)
    for sg in (-1, 1):
        # the flat strip over each side wall outside the gable, the stone cap of each tower in front of it
        xa, xb = sorted((sg * hb, sg * hx))
        mb.quad((xa, 0.0, He), (xb, 0.0, He), (xb, D, He), (xa, D, He), 'roof_flat')
        xa, xb = sorted((sg * hx, sg * XR))
        mb.quad((xa, -pp, He), (xb, -pp, He), (xb, 0.0, He), (xa, 0.0, He), 'stone_trim')
        # --- the end towers: a recessed panel with two tall windows (offset outwards a little, as in the photos)
        xa, xb = sorted((sg * hx, sg * XR))
        Pt, Lt, _, _ = edge_P((xa, -pp), (xb, -pp))                # s from the north end, d outwards
        out = (lambda off: off) if sg < 0 else (lambda off, Lt=Lt: Lt - off)
        pa_, pb2 = sorted((out(1.38), out(5.75)))
        pz0, pz1 = Zp + 0.88, zH
        wall_holes(mb, Pt, 0, Lt, zb, He, wall, [(pa_, pb2, pz0, pz1)])
        reveal(mb, Pt, pa_, pb2, pz0, pz1, 0.12, wall)
        Pr = lambda s, z, d=0.0, Pt=Pt: Pt(s, z, d - 0.12)
        pc = (pa_ + pb2) / 2
        tw = [(pc + q * 1.2 - 0.64, pc + q * 1.2 + 0.64, Zp + 1.17, zW1) for q in (-1, 1)]
        wall_holes(mb, Pr, pa_, pb2, pz0, pz1, wall, tw)
        for a_, b_, za_, zb_ in tw:
            reveal(mb, Pr, a_, b_, za_, zb_, 0.15, wall)
            grid_window(mb, Pr, a_, b_, za_, zb_, -0.15, 2, 16, vents=(0, 6, 15))
        bar(mb, Pt, pa_ - 0.04, pz0, pb2 + 0.04, pz0, 0.08, -0.12, 0.06, 'stone_trim', ends=True)   # the panel's sill
        courses(Pt, 0.05, Lt - 0.05, Zp, He - 0.05, head=Lt / 7, holes=[(pa_ - 0.03, pb2 + 0.03, pz0 - 0.1, pz1 + 0.03)])
        side(sg * hx, -pp, 0.0, zb, He, sg)                        # the outer side back to the side wall
        # the inner return: two steps back to the pilasters' face up to the band, then plain to the gable plane
        for k, (off, yf) in enumerate(ret):
            yn = ret[k + 1][1] if k + 1 < len(ret) else yP_
            side(sg * (X0 + off), yf, yn, zb, zC0, -sg)
            if k + 1 < len(ret):                                   # the next step's face and its top at the band
                xa, xb = sorted((sg * (X0 + off), sg * (X0 + ret[k + 1][0])))
                Pq, Lq, _, _ = edge_P((xa, yn), (xb, yn))
                flat_wall(mb, Pq, 0, Lq, zb, zC0, wall)
                mb.quad((xa, yn, zC0), (xb, yn, zC0), (xb, 0.0, zC0), (xa, 0.0, zC0), wall)
        side(sg * XR, -pp, 0.0, zC0, He, -sg)
    # --- the middle: the clerestory in the gable plane, the band, pilasters, the bays' wall and windows, the lobby
    Pg, _, _, _ = edge_P((-hx, 0.0), (hx, 0.0))                    # s = x + hx, d outwards
    Pb, _, _, _ = edge_P((-hx, yB), (hx, yB))
    S = lambda x: x + hx
    clere = [(S(a_), S(b_), zC0 + 0.2, zC1 - 0.02) for a_, b_ in wins]
    wall_holes(mb, Pg, S(xr), S(-xr), zC0, He, wall, clere)
    for a_, b_, za_, zb_ in clere:
        reveal(mb, Pg, a_, b_, za_, zb_, 0.15, wall)
        grid_window(mb, Pg, a_, b_, za_, zb_, -0.15, 3, 1)
    for k in range(6):                                             # two thin fins at each pilaster over the band
        x = x0 + k * pb
        for sf in (-1, 1):
            if (k == 0 and sf < 0) or (k == 5 and sf > 0):
                continue
            bx(x + sf * 0.36 - 0.06, x + sf * 0.36 + 0.06, -0.2, 0.0, zC0, zC1, wall, skip=('bottom', 'back'))
    bx(xr, -xr, -0.12, 0.0, zC1, He, 'stone_trim', skip=('back',))                # the cornice under the gable
    bx(x0, -x0, yP_, 0.0, zH + 0.12, zC0, wall, skip=('back',))                    # the deep band over the bays
    bx(x0, -x0, yP_ - 0.06, yB, zH, zH + 0.12, 'stone_trim', skip=('back',))     # its drip ledge
    holes = [(S(a_), S(b_), zW0, zW1) for a_, b_ in wins]                        # the bays' wall and the windows
    wall_holes(mb, Pb, S(x0), S(-x0), zS, zH, wall, holes)
    for a_, b_, za_, zb_ in holes:
        reveal(mb, Pb, a_, b_, za_, zb_, 0.15, wall)
        grid_window(mb, Pb, a_, b_, za_, zb_, -0.15, 2, 10, vents=(0, 3))
    for c in cs:                                                   # a sill under each pair
        bar(mb, Pb, S(c - pb / 2 + pl / 2), zW0, S(c + pb / 2 - pl / 2), zW0, 0.07, -0.02, 0.09, 'stone_trim')
    bx(x0, -x0, -0.38, yB, zL, zS, wall, skip=('back',))                        # the lintel band over the lobby
    Pp, _, _, _ = edge_P((-hx, yP_), (hx, yP_))
    for k in range(6):                                             # pilasters from the porch to the band
        x = x0 + k * pb
        bx(x - pl / 2, x + pl / 2, yP_, yB, Zp - 0.2, zH, wall, skip=('bottom', 'back'))
        courses(Pp, S(max(x - pl / 2, x0)) + 0.02, S(min(x + pl / 2, -x0)) - 0.02, Zp, zH)
    # the lobby: brass-framed glass doors in the three middle bays, a grilled window in each outer bay
    for k, c in enumerate(cs):
        sa, sb = S(c - pb / 2 + pl / 2), S(c + pb / 2 - pl / 2)
        door = 0 < k < 4
        za_ = Zp if door else Zp + 0.7
        wall_holes(mb, Pb, sa, sb, Zp - 0.2, zL, wall, [(sa, sb, za_, zL)])
        reveal(mb, Pb, sa, sb, za_, zL, 0.2, wall)
        if door:
            # (dark glass mirroring the trees in the photos: the lobby behind it unlit)
            grid_window(mb, Pb, sa, sb, za_, zL, -0.2, 4, 1, frame='bronze', fw=0.07, hall=True)
            for zz in (Zp + 1.95, Zp + 0.92):                       # transom, and a rail over the handles
                bar(mb, Pb, sa, zz, sb, zz, 0.08 if zz > Zp + 1.5 else 0.05, -0.2, -0.13, 'bronze')
            hs = (sa + sb) / 2
            for sg in (-1, 1):
                bar(mb, Pb, hs + sg * 0.1, Zp + 0.8, hs + sg * 0.1, Zp + 1.4, 0.03, -0.13, -0.08, 'bronze', ends=True)
        else:
            glazing(mb, Pb, sa, sb, za_, zL, -0.2, 6, 3, 'frame_dark', glass='glass_reflect')
            diamond_grille(mb, Pb, sa, sb, za_, zL, -0.12)
    for k in range(1, 5):                                          # lanterns on the inner pilasters
        x = x0 + k * pb
        mb.box((x, yP_ - 0.1, zL + 0.15), (0.2, 0.2, 0.4), 'metal_green')
        mb.box((x, yP_ - 0.12, zL + 0.12), (0.14, 0.14, 0.24), 'light_amber')
    # --- the gable: a knee of wall over the cornice and the triangle, front and back; the small cross near the top
    for yg, sgn in ((-0.02, 1), (D + 0.02, -1)):
        xa, xb = (-hb, hb) if sgn > 0 else (hb, -hb)
        mb.quad((xa, yg, He), (xb, yg, He), (xb, yg, Hk), (xa, yg, Hk), wall)
        mb.face([(xa, yg, Hk), (xb, yg, Hk), (0.0, yg, Hr)], wall)
    for sg in (-1, 1):                                             # the knee walls along the sides, under the eaves
        side(sg * hb, 0.0, D, He, Hk, sg)
    jy, jw = -0.035, 0.017                                         # the front gable's joints: panels 0.8 x 0.5 m
    rake = lambda x: Hk + (Hr - Hk) * (1 - abs(x) / hb)
    z = He + 0.5
    while z < Hr - 0.25:
        hw_ = (hb if z <= Hk else hb * (1 - (z - Hk) / (Hr - Hk))) - 0.06
        mb.quad((-hw_, jy, z - jw), (hw_, jy, z - jw), (hw_, jy, z + jw), (-hw_, jy, z + jw), 'concrete_dark')
        z += 0.5
    for k in range(1, int(hb / 0.8) + 1):
        for x in (-k * 0.8 + 0.4, k * 0.8 - 0.4):
            if abs(x) < hb - 0.1:
                mb.quad((x - jw, jy, He + 0.12), (x + jw, jy, He + 0.12), (x + jw, jy, rake(x) - 0.1),
                        (x - jw, jy, rake(x) - 0.1), 'concrete_dark')
    zc = Hr - 1.68                                                 # the cross: a ring over a T
    mb.box((0.0, -0.07, zc - 0.25), (0.07, 0.07, 1.15), 'metal_dark')
    mb.box((0.0, -0.07, zc + 0.12), (0.66, 0.07, 0.06), 'metal_dark')
    for k in range(12):
        a_ = 2 * math.pi * k / 12
        mb.box((0.16 * math.cos(a_), -0.07, zc + 0.5 + 0.16 * math.sin(a_)), (0.08, 0.07, 0.05), 'metal_dark',
               rotz=0.0)
    # --- the roof, its ridge front to back: grey standing-seam metal, green flashing along the eaves and the rakes
    e = hb + 0.45
    mb.face([(-e, -0.45, Hk - 0.15), (0.0, -0.45, Hr + 0.1), (0.0, D + 0.45, Hr + 0.1), (-e, D + 0.45, Hk - 0.15)], 'roof_metal')
    mb.face([(e, D + 0.45, Hk - 0.15), (0.0, D + 0.45, Hr + 0.1), (0.0, -0.45, Hr + 0.1), (e, -0.45, Hk - 0.15)], 'roof_metal')
    for sg in (-1, 1):
        mb.box((sg * e, D / 2, Hk - 0.25), (0.14, D + 0.9, 0.22), 'metal_green')
    mb.box((0.0, D / 2, Hr + 0.18), (0.3, D + 0.9, 0.18), 'metal_green')
    Pfr, _, _, _ = edge_P((-hx, -0.45), (hx, -0.45))
    Pbk, _, _, _ = edge_P((hx, D + 0.45), (-hx, D + 0.45))
    for P_, Sx in ((Pfr, lambda x: x + hx), (Pbk, lambda x: hx - x)):
        for sg in (-1, 1):
            bar(mb, P_, Sx(sg * e), Hk - 0.18, Sx(0.0), Hr + 0.08, 0.16, -0.02, 0.05, 'metal_green', ends=True)
    # --- the porch and its flight (reference/고증/3.7 「현관」; the vertical scans of July 1997, with those of 1996, 1998
    # and 1999, and the 2009 photos).  The porch: a shelf 2 m deep between the towers, the lobby's floor.  The flight:
    # as wide as the three door bays, 25 risers of 0.14 m and treads of 0.30 m down to the forecourt, the 13th tread
    # from the foot 0.47 m deep (where the railing breaks its line in the 2009 side photo).  Before the towers the
    # forecourt's own level, and the hall's base up to the porch's level in dark coursed stone (the 2009 side photo).
    yP, NR, TR, TW, KW = -2.0, 25, 0.30, 0.47, 13
    fw = 3 * pb
    hw = fw / 2
    ys = [yP]                                                      # the nosings from the porch's edge down
    for i in range(1, NR):
        ys.append(ys[-1] - (TW if i == NR - KW else TR))
    y_foot = ys[-1]
    zbot = min(across(gl, -hw, hw, y_foot - 0.3) - 0.04, Zp - 3.0)  # (the foot stands on the forecourt as it lies)
    rr = (Zp - zbot) / NR
    zs = [Zp - i * rr for i in range(NR)]                          # the porch, then each tread's top
    base = min(zbot, gl(-XR, yP), gl(XR, yP)) - 1.5
    bx(-XR, XR, yP, -pp, base, Zp, 'stone_rubble_gray', mats={'top': 'stone_step'}, skip=('bottom',))
    bx(xr, -xr, -pp, 0.0, base, Zp, 'stone_rubble_gray', mats={'top': 'stone_step'}, skip=('bottom',))
    for sg in (-1, 1):                                             # nosing along the edge, either side of the flight
        bx(*sorted((sg * hw, sg * (XR + 0.03))), yP - 0.03, yP + 0.27, Zp - 0.02, Zp + 0.04, 'stone_trim')
        # the base of the towers: a plinth of that stone up to the porch's level, a pale band on it
        xa, xb = sorted((sg * XR, sg * hx))
        bx(xa - 0.04 * (sg < 0), xb + 0.04 * (sg > 0), -pp - 0.05, -pp, base, Zp - 0.1, 'stone_rubble_gray', skip=('bottom', 'back'))
        bx(xa - 0.06 * (sg < 0), xb + 0.06 * (sg > 0), -pp - 0.07, -pp, Zp - 0.1, Zp, 'stone_trim', skip=('back',))
    WALK_FACES.append([W_(-XR, yP, Zp), W_(XR, yP, Zp), W_(XR, -pp, Zp), W_(-XR, -pp, Zp)])
    WALK_FACES.append([W_(x0, -pp, Zp), W_(-x0, -pp, Zp), W_(-x0, 0.3, Zp), W_(x0, 0.3, Zp)])
    cuts = [-hw, -hw + 0.45, hw - 0.45, hw]                        # (tops and fronts in three across: the bake reads corners)
    for i in range(NR):
        zt = zs[i]                                                 # the riser under nosing i, the tread below it
        zl_ = zs[i + 1] if i + 1 < NR else base                     # (the lowest riser on down into the ground)
        for xa, xb in zip(cuts, cuts[1:]):
            mb.quad((xa, ys[i], zl_), (xb, ys[i], zl_), (xb, ys[i], zt), (xa, ys[i], zt), 'stone_step')
            if i + 1 < NR:
                mb.quad((xa, ys[i + 1], zl_), (xb, ys[i + 1], zl_), (xb, ys[i], zl_), (xa, ys[i], zl_), 'stone_step')
    # walked: one ramp through the nosings of each run, the deep tread between, a tread's depth out onto the forecourt
    kq = NR - KW                                                   # (the deep tread: between nosings kq - 1 and kq)
    walk = [(ys[0], zs[0]), (ys[kq - 1], zs[kq - 1]), (ys[kq], zs[kq]), (ys[-1] - TR, zbot)]
    for (ya_, za_), (yb_, zb_) in zip(walk, walk[1:]):
        WALK_FACES.append([W_(-hw, ya_, za_), W_(hw, ya_, za_), W_(hw, yb_, zb_), W_(-hw, yb_, zb_)])
    # a raking string of the steps' granite along either side under a pale top, the railing's posts on it; the
    # railing: from the tower's corner along the porch's edge to the flight's head, and down the flight (lower than
    # a rail of today: 0.75 m)
    line = [(ys[0], zs[0]), (ys[kq - 1], zs[kq - 1]), (ys[kq], zs[kq]), (ys[-1], zs[-1])]
    SW, SU = 0.22, 0.05                                            # the string's width, its top over the nosings' line
    for sg in (-1, 1):
        xa, xb = sorted((sg * hw, sg * (hw + SW)))
        for (ya_, za_), (yb_, zb_) in zip(line, line[1:]):
            mb.quad((xa, yb_, zb_ + SU), (xb, yb_, zb_ + SU), (xb, ya_, za_ + SU), (xa, ya_, za_ + SU), 'stone_trim')
            for xf_, out_ in ((xa, -1), (xb, 1)):
                q = [(xf_, yb_, base), (xf_, ya_, base), (xf_, ya_, za_ + SU), (xf_, yb_, zb_ + SU)]
                mb.quad(*(q if out_ > 0 else q[::-1]), 'stone_step')
        mb.quad((xa, y_foot, base), (xb, y_foot, base), (xb, y_foot, zs[-1] + SU), (xa, y_foot, zs[-1] + SU), 'stone_step')
        xs_ = sg * (hw + SW / 2)
        xe_ = sg * (XR - 0.09)
        fret_rail(mb, [(xe_, -pp - 0.03, Zp), (xe_, yP + 0.09, Zp), (xs_, yP + 0.09, Zp)]
                  + [(xs_, y_, z_ + SU) for y_, z_ in line[1:]], h=0.75, span=0.9, ends=(False, True))
    note_entrance(mb, hw + SW + 0.6, yP + 1.2, y_foot - 1.3, 0.0)
    print('대강당 현관 계단: %d risers of %.3f m, foot %.2f m out of the gable plane, deep tread %.2f m over the foot; ground'
          % (NR, rr, -y_foot, zs[kq] - zbot), [round(gl(x_, y_), 2) for y_ in (-1.5, -4.0, y_foot - 0.3) for x_ in (-14.0, -hw, 0.0, hw, 14.0)])
    # --- the lower wings round the hall (the rest of the OSM outline)
    lp = [loc(p) for p in fp]
    wings = [[lp[2], lp[3], lp[4], lp[5]], [lp[15], lp[14], lp[13], lp[12]],
             [lp[6], lp[7], lp[8], (lp[6][0], D)], [lp[11], lp[10], lp[9], (lp[11][0], D)]]
    for wi, wp in enumerate(wings):
        area = sum(wp[i][0] * wp[(i + 1) % 4][1] - wp[(i + 1) % 4][0] * wp[i][1] for i in range(4))
        if area < 0:
            wp = wp[::-1]
        gs = [gl(*p) for p in wp]
        top = max(min(9.85, max(gs) + 7.8), max(gs) + 1.2)         # (the blocks at the back stand up the slope)
        base = min(gs) - 1.5
        for i in range(4):
            a2, b2 = wp[i], wp[(i + 1) % 4]
            mx, my = (a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2
            if abs(mx) < hx + 0.8 and -0.4 < my < D + 0.4:
                continue                                           # against the hall's own wall
            P, Le, t, n = edge_P(a2, b2)
            zg = max(gl(*a2), gl(*b2), gl(mx, my))
            nfl = max(0, min(2, int((top - zg - 0.6) / 3.6)))
            flat_wall(mb, P, 0, Le, base, zg + 0.3, wall)
            if nfl:
                window_grid(mb, P, Le, zg + 0.3, nfl, 3.6, 3.2, wall, ww=0.5, trim='stone_trim', mull=1)
            flat_wall(mb, P, 0, Le, zg + 0.3 + nfl * 3.6, top, wall)
        if wi < 2:
            mb.face([(p[0], p[1], top) for p in wp], 'roof_flat')
            hip_roof(mb, wp, top, 2.4, 'roof_slate', eave=0.6)
        else:
            mb.face([(p[0], p[1], top) for p in wp], 'roof_flat')
            for i in range(4):
                P, Le, t, n = edge_P(wp[i], wp[(i + 1) % 4])
                mb.quad(P(0, top, 0), P(Le, top, 0), P(Le, top + 0.8, 0), P(0, top + 0.8, 0), wall)
                mb.quad(P(Le, top + 0.8, 0), P(0, top + 0.8, 0), P(0, top + 0.8, -0.3), P(Le, top + 0.8, -0.3), 'stone_trim')
    return [mb]


# ============================================================================= 루스채플
def chapel():
    """루스채플 as the 1997-07-28 and 1996 winter scans have it (tools/chapel97.py, reference/고증/3.25; campus.json
    'chapel97'): the hall under a flat roof 9.25 m over its floor, its parapet a dark band round the striped roof of four
    bays, its underside sloping down and in to brick walls 12 m (east, west) and 7 m (south, north) within; a lower strip along its north face, a block against its east face and a low wing north of the strip with four
    skylights, all flat-roofed; the floor on the south porch's level, a granite plinth down to the ground, which falls
    to the west road; the porch before the south face with a walled planter at its west end and the doors on the axis
    of the flight that goes down in two runs between the round lawns (garden_flight).  No tower: the scans have none"""
    b = bld(429249499)
    P = CAMPUS['chapel97']
    o, t = P['o'], P['t']
    mb = MeshBuilder('lm_chapel')
    mb.xf = local_frame(o[0], o[1], math.atan2(t[1], t[0]), b['base'])       # (local x = u, y = v, z over the floor)
    gl = local_ground(mb)
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))

    def ring(u0, u1, v0, v1):
        return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]

    def low(poly, step=1.0):
        zs = []
        for a, c in zip(poly, poly[1:] + poly[:1]):
            n = max(1, int(math.hypot(c[0] - a[0], c[1] - a[1]) / step))
            zs += [gl(a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n) for k in range(n)]
        return min(zs)

    pu0, pu1, pv0, pv1 = P['porch']
    door0, door1 = -8.0, -3.0                                     # (the doors: on the flight's axis)
    # the hall's roof is a wide slab whose underside slopes down and in, an upturned hipped soffit of dark boards, to the
    # walls far in under it (the school-site photo chapel.jpg from the south-west, its camera tools/photofit/r96/
    # chapel.json, and today's photo 학교연혁_루스채플.jpg: the hip from the south-west corner and the brick pier at the
    # inner corner; reference/고증/3.25 「처마 밑 경사면과 안쪽 벽」)
    FASCIA, IN_U, IN_V, RIM = 0.8, 12.0, 7.0, 4.85                 # (rim 46.5 m 해발 = floor 41.65 + 4.85)
    for name in ('hall', 'north', 'east', 'wing'):
        u0, u1, v0, v1 = P['parts'][name]['uv']
        top = P['parts'][name]['top']
        poly = ring(u0, u1, v0, v1)
        zb = min(0.0, low(poly)) - 0.5
        if name == 'hall':
            # the granite podium up to the floor (the floor under the eave); the fascia; the soffit; the walls within
            mb.prism(offset_poly(poly, 0.12), zb, 0.0, 'stone_granite', 'stone_step')
            inner = ring(u0 + IN_U, u1 - IN_U, v0 + IN_V, v1 - IN_V)
            for i in range(4):
                a, c, ai, ci = poly[i], poly[(i + 1) % 4], inner[i], inner[(i + 1) % 4]
                Pw, Le, tw, nw = edge_P(a, c)
                flat_wall(mb, Pw, 0, Le, top - FASCIA, top, 'concrete_dark')
                mb.quad((*ai, RIM), (*ci, RIM), (*c, top - FASCIA), (*a, top - FASCIA), 'wood_soffit')
                Pi, Li, ti, ni = edge_P(ai, ci)
                if i == 0:                                          # (south: the doors on the flight's axis)
                    sd0, sd1 = door0 - ai[0], door1 - ai[0]
                    flat_wall(mb, Pi, sd0, sd1, 2.8, RIM, 'brick_red')
                    for s0_, s1_ in ((0, sd0), (sd1, Li)):
                        window_grid(mb, Pi, s1_ - s0_, 0.0, 1, RIM, 2.6, 'brick_red', ww=0.3, sill=0.9, head=0.5,
                                    trim='stone_trim', s_start=s0_, s_end=s1_)
                else:
                    window_grid(mb, Pi, Li, 0.0, 1, RIM, 2.6, 'brick_red', ww=0.3, sill=0.9, head=0.5, trim='stone_trim')
            for (ua, va), su, sv in (((u0 + IN_U, v0 + IN_V), 1, 1), ((u1 - IN_U, v0 + IN_V), -1, 1),
                                     ((u1 - IN_U, v1 - IN_V), -1, -1), ((u0 + IN_U, v1 - IN_V), 1, -1)):
                mb.box((ua - su * 0.45, va - sv * 0.45, RIM / 2), (1.1, 1.1, RIM), 'brick_red')   # (corner piers)
        else:
            mb.prism(offset_poly(poly, 0.12), zb, zb + 0.5, 'stone_granite', 'stone_granite')
        zw = zb + 0.5
        for i in range(4 if name != 'hall' else 0):
            a, c = poly[i], poly[(i + 1) % 4]
            Pw, Le, tw, nw = edge_P(a, c)
            flat_wall(mb, Pw, 0, Le, top - 0.7, top, 'stone_trim')   # (the parapet band)
            if Le > 6.0 and top > 3.0:
                # a row of windows on the floor's level (the low parts' walls are not in the scans: brick as the hall's)
                flat_wall(mb, Pw, 0, Le, zw, 0.6, 'brick_red')
                for s0_, s1_ in ((0, 1.0), (Le - 1.0, Le)):
                    flat_wall(mb, Pw, s0_, s1_, 0.6, top - 0.7, 'brick_red')
                window_grid(mb, Pw, Le, 0.6, 1, top - 1.3, 3.2, 'brick_red', ww=0.5, sill=0.9, head=0.4, trim='stone_trim',
                            s_start=1.0, s_end=Le - 1.0)
                continue
            flat_wall(mb, Pw, 0, Le, zw, top - 0.7, 'brick_red')
        # the roof inside its parapet
        rin = offset_poly(poly, -0.7 if name == 'hall' else -0.3)
        zr = top - (0.45 if name == 'hall' else 0.25)
        mb.face([(x_, y_, zr) for x_, y_ in rin], 'roof_cement' if name == 'hall' else 'roof_flat')
        for i in range(4):                                        # (the parapet's top and inner face)
            a, c, ai, ci = poly[i], poly[(i + 1) % 4], rin[i], rin[(i + 1) % 4]
            mb.quad((*a, top), (*c, top), (*ci, top), (*ai, top), 'concrete_dark' if name == 'hall' else 'stone_trim')
            mb.quad((*ai, top), (*ci, top), (*ci, zr), (*ai, zr), 'concrete_dark' if name == 'hall' else 'stone_trim')
        if name == 'hall':                                        # (the three ribs between the four bays)
            for k in (1, 2, 3):
                uk = u0 + (u1 - u0) * k / 4
                mb.box((uk, (v0 + v1) / 2, zr + 0.08), (0.35, v1 - v0 - 1.4, 0.16), 'concrete_dark')
        if name == 'wing':                                        # (four skylights on its roof)
            for du in (0.3, 0.7):
                for dv in (0.3, 0.7):
                    mb.box((u0 + (u1 - u0) * du, v0 + (v1 - v0) * dv, zr + 0.3), (3.6, 3.6, 0.6), 'glass_car', mats={'top': 'glass_car'})
    # the porch at the floor's level, before the south face
    porch = ring(pu0, pu1, pv0, pv1)
    zpb = min(-0.3, low(porch) - 0.4)
    mb.prism(porch, zpb, 0.0, 'stone_granite', 'stone_step')
    WALK_FACES.append([W_(pu0, pv0, 0.0), W_(pu1, pv0, 0.0), W_(pu1, pv1 + 0.3, 0.0), W_(pu0, pv1 + 0.3, 0.0)])
    # the walled planter at its west end
    qu0, qu1, qv0, qv1 = P['planter']
    for c_, s_ in (((qu0 + qu1) / 2, qv0 + 0.12), ((qu0 + qu1) / 2, qv1 - 0.12)):
        mb.box((c_, s_, 0.2), (qu1 - qu0, 0.24, 0.4), 'stone_trim')
    for c_ in (qu0 + 0.12, qu1 - 0.12):
        mb.box((c_, (qv0 + qv1) / 2, 0.2), (0.24, qv1 - qv0 - 0.48, 0.4), 'stone_trim')
    mb.quad((qu0 + 0.24, qv0 + 0.24, 0.25), (qu1 - 0.24, qv0 + 0.24, 0.25), (qu1 - 0.24, qv1 - 0.24, 0.25), (qu0 + 0.24, qv1 - 0.24, 0.25), 'soil')
    # the doors on the flight's axis
    hall_v0 = P['parts']['hall']['uv'][2] + IN_V                  # (the south wall within the eave)
    mb.quad((door0, hall_v0 - 0.03, 0.0), (door1, hall_v0 - 0.03, 0.0), (door1, hall_v0 - 0.03, 2.8), (door0, hall_v0 - 0.03, 2.8), 'glass_door')
    mb.box(((door0 + door1) / 2, hall_v0 - 0.05, 2.9), (door1 - door0 + 0.3, 0.1, 0.2), 'frame_dark')
    for u_ in (door0, door0 + 1.25, (door0 + door1) / 2, door1 - 1.25, door1):
        mb.box((u_, hall_v0 - 0.05, 1.4), (0.1, 0.1, 2.8), 'frame_dark')
    return [mb] + [garden_flight(f, wall='stone_trim', mat='stone_step', apron=False) for f in P.get('flights', [])]


# ============================================================================= 광혜원 (traditional hanok)
def hanok():
    b = bld(429249496)
    cx, cy, L, W, ang, z0 = frame_for(b, (-1.0, 0.2))
    z0 = lift_base(z0, cx, cy, ang, 8.4 / 2 + 2.4, 0.9, 0.6)
    mb = MeshBuilder('lm_hanok')
    mb.xf = local_frame(cx, cy, ang, z0)
    L, W = 15.0, 8.4
    plat = 0.9
    mb.prism(offset_poly(rect(L + 2.4, W + 2.4), 0), -3, plat, 'stone_granite', 'stone_granite')
    WALK_FACES.append([tuple(mb.xf @ Vector((x_, y_, plat))) for x_, y_ in rect(L + 2.4, W + 2.4)])   # the 기단 is walked on
    stair_flight(mb, 0, -(W + 2.4) / 2, 3.0, plat, n=3, landing=0.3, tread=0.35, flare=0.25, gfn=local_ground(mb), maxrise=0.2)
    colh = 3.3
    nx, ny = 5, 3
    xs = [-L / 2 + L * i / nx for i in range(nx + 1)]
    ys = [-W / 2 + W * j / ny for j in range(ny + 1)]
    for x in xs:
        for y in (ys[0], ys[-1]):
            mb.cylinder((x, y), 0.2, plat, plat + colh, 'wood_red', seg=8, cap_top=False)
    for y in ys[1:-1]:
        for x in (xs[0], xs[-1]):
            mb.cylinder((x, y), 0.2, plat, plat + colh, 'wood_red', seg=8, cap_top=False)
    # infill walls: white plaster lower, lattice doors (창호)
    body = rect(L, W)
    for i in range(4):
        a, bb = body[i], body[(i + 1) % 4]
        P, Le, t, n = edge_P(a, bb, plat)
        flat_wall(mb, P, 0, Le, 0, 0.7, 'plaster_white', d=-0.08)
        flat_wall(mb, P, 0, Le, 0.7, colh - 0.6, 'wood_dark' if i == 0 else 'plaster_white', d=-0.1)
        flat_wall(mb, P, 0, Le, colh - 0.6, colh, 'wood_red', d=-0.05)
        if i == 0:
            for k in range(int(Le / 0.5)):
                s = k * 0.5
                mb.quad(P(s, 0.7, -0.06), P(s + 0.05, 0.7, -0.06), P(s + 0.05, colh - 0.6, -0.06), P(s, colh - 0.6, -0.06), 'paint_white')
            for zz in [0.7 + 0.45 * k for k in range(6)]:
                mb.quad(P(0, zz, -0.06), P(Le, zz, -0.06), P(Le, zz + 0.04, -0.06), P(0, zz + 0.04, -0.06), 'paint_white')
    # 팔작지붕 roof: curved eaves with upturned corners
    zr0 = plat + colh + 0.4
    ov = 1.6
    Lr, Wr = L / 2 + ov, W / 2 + ov
    ridge = zr0 + 3.0
    rl = L / 2 - 1.5
    N = 10

    def roof_z(u, v):
        """u in [-1,1] along L, v in [0,1] from eave (0) to ridge (1)."""
        sag = 0.35 * math.sin(math.pi * v)          # concave curve
        lift = 0.6 * (abs(u) ** 6) * (1 - v)          # corner upturn (처마 곡선)
        return zr0 + (ridge - zr0) * v - sag + lift
    for side in (-1, 1):
        for i in range(N):
            for j in range(N):
                u0, u1 = -1 + 2 * i / N, -1 + 2 * (i + 1) / N
                v0, v1 = j / N, (j + 1) / N

                def pt(u, v):
                    x = u * (Lr * (1 - v) + rl * v)
                    y = side * Wr * (1 - v)
                    return (x, y, roof_z(u, v))
                q = [pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1)]
                if side < 0:
                    mb.face(q, 'roof_giwa', smooth='roofA')
                else:
                    mb.face(q[::-1], 'roof_giwa', smooth='roofB')
    for side in (-1, 1):            # hip ends (triangular with gable 합각)
        for j in range(N):
            v0, v1 = j / N, (j + 1) / N

            def pt2(w, v):
                x = side * (Lr * (1 - v) + rl * v)
                y = w * Wr * (1 - v)
                return (x, y, roof_z(side, v))
            q = [pt2(-1, v0), pt2(1, v0), pt2(1, v1), pt2(-1, v1)]
            mb.face(q if side > 0 else q[::-1], 'roof_giwa')
        mb.face([(side * rl, -0.01, ridge), (side * rl, 0.01, ridge), (side * rl, 0, ridge - 0.01)], 'roof_giwa')
    mb.box((0, 0, ridge + 0.25), (2 * rl + 0.6, 0.6, 0.5), 'roof_giwa')
    for sx in (-1, 1):
        mb.box((sx * (rl + 0.3), 0, ridge + 0.55), (0.6, 0.7, 0.9), 'roof_giwa')
    # eave underside (서까래 colour)
    mb.face([(-Lr, -Wr, zr0 - 0.12), (Lr, -Wr, zr0 - 0.12), (L / 2, -W / 2, zr0 - 0.3), (-L / 2, -W / 2, zr0 - 0.3)][::-1], 'wood_red')
    mb.face([(Lr, Wr, zr0 - 0.12), (-Lr, Wr, zr0 - 0.12), (-L / 2, W / 2, zr0 - 0.3), (L / 2, W / 2, zr0 - 0.3)][::-1], 'wood_red')
    mb.box((0, 0, plat + colh + 0.2), (L + 0.4, W + 0.4, 0.4), 'wood_red', skip=('top',))
    return [mb]


# ============================================================================= 구 노천극장 (1933 - 1997)
def amphitheater():
    """The old 노천극장 in its last photo (reference/1997_구노천극장_마지막모습.jpg: the anthology says April 1997, but
    the leaves are out, so late spring or summer before July 1997; reference/고증.md 3.14):
    grass terraces round a pale earth floor, a thin line of stone along the top of each grass riser, a stone kerb
    round the floor and a dashed ring of stones laid in it; at the open west end a low stage of the same earth behind
    a straight dark stone wall, and a flight of steps up beside each end of the seats (two to a row).  In the local
    frame of tools/build_campus.py AMPH (u east, v north).  All of it is walked on (web/src/main.js)."""
    A = CAMPUS['amphitheater']
    mb = MeshBuilder('lm_amphitheater')
    mb.xf = local_frame(A['cx'], A['cy'], A['rot'], 0)
    rx, ry, h0 = A['arena_rx'], A['arena_ry'], A['arena_h']
    rows, rd, rh = A['rows'], A['row_d'], A['row_h']
    te = math.radians(A['seat_end'])
    nseg = 80

    def E(t, d):
        return ((rx + d) * math.cos(t), (ry + d) * math.sin(t))

    def T(i, n=nseg):
        return -te + 2 * te * i / n
    # the floor, a skirt under its edge where the ground beyond is lower (the open end)
    ring = [E(2 * math.pi * i / 72, 0) for i in range(72)]
    mb.face([(x, y, h0 + 0.02) for x, y in ring], 'dirt_pale')
    for i in range(72):
        a, b = ring[i], ring[(i + 1) % 72]
        mb.quad((*a, h0 - 1.4), (*b, h0 - 1.4), (*b, h0 + 0.02), (*a, h0 + 0.02), 'dirt_pale')
    # the kerb along the foot of the seats, and the ring of stones 1.5 m in from it
    for i in range(nseg):
        t0, t1 = T(i), T(i + 1)
        a0, a1, b0, b1 = E(t0, -0.3), E(t1, -0.3), E(t0, 0.0), E(t1, 0.0)
        mb.quad((*a1, h0 + 0.12), (*a0, h0 + 0.12), (*b0, h0 + 0.12), (*b1, h0 + 0.12), 'stone_marker')
        mb.quad((*a1, h0 + 0.02), (*a0, h0 + 0.02), (*a0, h0 + 0.12), (*a1, h0 + 0.12), 'stone_marker')
        for k in range(2):
            s0, s1 = t0 + (t1 - t0) * (k * 0.5 + 0.08), t0 + (t1 - t0) * (k * 0.5 + 0.42)
            c0, c1, e0, e1 = E(s0, -1.75), E(s1, -1.75), E(s0, -1.5), E(s1, -1.5)
            mb.quad((*c1, h0 + 0.035), (*c0, h0 + 0.035), (*e0, h0 + 0.035), (*e1, h0 + 0.035), 'concrete_dark')
    # the terraces: a grass bank, a thin stone face at its top (seen only from across the bowl, as in the photo; from
    # above the seats are all grass), then the grass tread back to the next bank
    for r in range(rows):
        d0, d1 = r * rd, (r + 1) * rd
        z0, z1 = h0 + r * rh, h0 + (r + 1) * rh
        prof = [(d0, max(z0, h0 + 0.12)), (d0 + 0.3, z1 - 0.1), (d0 + 0.3, z1), (d1, z1)]
        mats = ('grass', 'stone_marker', 'grass')
        for i in range(nseg):
            t0, t1 = T(i), T(i + 1)
            for k in range(3):
                (da, za), (db, zb) = prof[k], prof[k + 1]
                mb.quad((*E(t1, da), za), (*E(t0, da), za), (*E(t0, db), zb), (*E(t1, db), zb), mats[k])
        # the row's end, facing the flight beside it
        for sg in (-1, 1):
            end = [(d0, z0 - 0.45), (d1, z0 - 0.45), (d1, z1), (d0 + 0.3, z1), prof[0]]
            pts = [(*E(sg * te, d), z) for d, z in end]
            mb.face(pts[::-1] if sg > 0 else pts, 'grass')
    # a flight up beside each end of the seats, two steps to a row, a stone cheek wall along its outer side
    W, D = 1.6, rows * rd
    cw = MeshBuilder('lm_amph_cheeks')                 # (web/src/main.js walks on meshes named 'amphitheater' only)
    cw.xf = mb.xf
    for sg in (-1, 1):
        t = sg * te
        n = (-sg * math.sin(t), sg * math.cos(t))           # out from the seat end, toward the open end

        def P(d, o, z):
            p = E(t, d)
            return (p[0] + n[0] * o, p[1] + n[1] * o, z)
        for k in range(2 * rows):
            da, db = k * rd / 2, (k + 1) * rd / 2
            za, zb = h0 + k * rh / 2, h0 + (k + 1) * rh / 2
            q = [P(da, 0.05, za), P(da, W, za), P(da, W, zb), P(da, 0.05, zb)]
            mb.face(q[::-1] if sg > 0 else q, 'stone_step')
            q = [P(da, 0.05, zb), P(da, W, zb), P(db, W, zb), P(db, 0.05, zb)]
            mb.face(q[::-1] if sg > 0 else q, 'stone_step')
        top = lambda d: h0 + d / rd * rh + 0.3
        # (the cheek in a mesh of its own, not walked on: as part of the seats its coping, 0.3 m over the nosings, was
        # a step up for the walker, who went on over its outer side 1.1 - 1.6 m down to the hillside)
        o0, o1 = W, W + 0.25
        side = [(P(0, o, top(0)), P(D, o, top(D)), P(D, o, top(D) - 1.6), P(0, o, top(0) - 1.6)) for o in (o0, o1)]
        cw.face(side[0][::-1] if sg > 0 else side[0], 'stone_rubble_gray')
        cw.face(side[1] if sg > 0 else side[1][::-1], 'stone_rubble_gray')
        q = [P(0, o0, top(0)), P(0, o1, top(0)), P(D, o1, top(D)), P(D, o0, top(D))]
        cw.face(q[::-1] if sg > 0 else q, 'stone_marker')
        for d in (0, D):
            q = [P(d, o0, top(d) - 1.6), P(d, o1, top(d) - 1.6), P(d, o1, top(d)), P(d, o0, top(d))]
            cw.face(q[::-1] if (d == 0) == (sg > 0) else q, 'stone_rubble_gray')
    # the stage: the same earth, level with the ground behind it, a dark stone wall along its straight front
    su, sd, sw, sh = A['stage_u'], A['stage_d'], A['stage_w'], A['stage_h']
    mb.box((su - sd / 2, 0, h0 + (sh - 0.4) / 2), (sd, sw, sh + 0.4), 'stone_rubble_brown', mats={'top': 'dirt_pale'},
           skip=('bottom',))
    mb.box((su - 0.15, 0, h0 + sh + 0.03), (0.34, sw + 0.04, 0.08), 'stone_marker', skip=('bottom',))
    return [mb, cw]


def aud_bank():
    """The rubble wall along 백양로's east sidewalk in front of 대강당 and the bank of shrubs behind it, up to the
    terrace of the court and the forecourt (tools/build_campus.py AUD_BANK; Kakao roadview 2008 · 2011,
    the 2009 photo, 자료 L).  Mortared granite rubble about 0.7 m high with a flat top, the bank's slope and
    the terrace's edge beyond it drawn in the terrain's own material ('terrain_drape': web/src/terrain.js
    drapeTerrain), so the woods' floor under the shrubs and the lawn at the top are the ground's; walked on (the
    'walk_stairs' mesh), the shrubs and the ginkgo row stand on it.  One section a metre: s, the wall face's foot
    (x, y), the heading into the bank, the sidewalk, the wall top, the bank's top, the ground beyond at the top edge,
    halfway and out, the bank's depth and how far out the ground beyond is drawn: 7 and 12.55 m behind the wall,
    less in the wedge between the wall and the drive up to the terrace (its west kerb).  The flight up to the
    forecourt (aud_flight) stands in a gap in it, B['gap']: the wall and the bank end there against its side walls."""
    B = CAMPUS.get('aud_bank')
    if not B or B.get('side', -1) != -1:          # (laid out for the east side: the bank to the right going along)
        return []
    gA, gB = B.get('gap', (1e9, 1e9))
    mb = MeshBuilder('lm_aud_bank')
    cap, top_o, ext_o = B['cap'], B['top'], B['ext']
    secs = []
    for sec in B['sections']:
        s, x, y, ang, zb, top, tp, f1, f2, f3 = sec[:10]
        # the bank's depth and how far out the ground beyond is drawn: 7 / 12.55 m, less in the wedge by the drive
        to, ex = (sec[10], sec[11]) if len(sec) > 11 else (top_o, ext_o)
        mo = (to + ex) / 2
        OS = [cap + (to - cap) * k / 6 for k in range(7)]           # the slope, then the terrace's edge
        n = (math.cos(ang), math.sin(ang))
        f_at = lambda o, to=to, mo=mo, ex=ex, f1=f1, f2=f2, f3=f3: \
            (f1 + (f2 - f1) * (o - to) / (mo - to)) if o <= mo else (f2 + (f3 - f2) * (o - mo) / (ex - mo))
        bz = lambda o, to=to: (lambda t_: top + (tp - top) * t_ * t_ * (3 - 2 * t_))(min(1.0, max(0.0, (o - cap) / (to - cap))))
        prof = [(o, bz(o) + 0.04 * (o - cap) / (to - cap)) for o in OS] + \
               [(o, f_at(o)) for o in (to + 0.26 * (ex - to), mo, ex)]
        secs.append(dict(s=s, P=lambda o, z, x=x, y=y, n=n: (x + n[0] * o, y + n[1] * o, z), zb=zb, top=top, prof=prof))
    BATTER = 0.05                                                 # the wall leans back a little
    for a, b in zip(secs[:-1], secs[1:]):
        if a['s'] <= gA + 1e-3 and b['s'] >= gB - 1e-3:
            continue                                              # (the flight)
        # the wall's face (towards the road), its flat top, the bank and the terrace's edge
        mb.face([a['P'](BATTER, a['top']), b['P'](BATTER, b['top']), b['P'](0.0, b['zb'] - 0.35), a['P'](0.0, a['zb'] - 0.35)],
                'stone_rubble_warm')
        mb.face([a['P'](BATTER, a['top']), a['P'](cap, a['top']), b['P'](cap, b['top']), b['P'](BATTER, b['top'])], 'curb')
        # (each section at its own offsets: in the wedge the bank's depth grows 0.44 m a metre, and b's points laid at
        # a's offsets made its kerb-side edge a saw of 1 m teeth)
        # In the narrow wedge by the drive's foot the top edge stays at the wall's height and the drive runs 0.3 - 0.6 m
        # lower a quarter metre beyond it: that near-vertical step is the bank's rubble face to the drive, not the
        # ground's paint (the sidewalk's paving and the lawn showed on it in waves, 2026-12-09 note)
        k6 = len(a['prof']) - 4                                   # (the step from the top edge to the ground beyond)
        for k, ((o0a, z0a), (o1a, z1a), (o0b, z0b), (o1b, z1b)) in enumerate(
                zip(a['prof'][:-1], a['prof'][1:], b['prof'][:-1], b['prof'][1:])):
            q = [a['P'](o0a, z0a), a['P'](o1a, z1a), b['P'](o1b, z1b), b['P'](o0b, z0b)]
            step = k == k6 and max(z0a - z1a, z0b - z1b) > 0.2
            mb.face(q, 'stone_rubble_warm' if step else 'terrain_drape')
            WALK_FACES.append(q)
    # its two ends: the wall's end in rubble; at the north end the bank runs out 3 m beyond it down to the ground, its toe
    # 3 cm over it.  The south end stands in the wedge by the drive's foot: a toe there lay over the drive's asphalt
    # and the sidewalk's paving and showed them on a slope (2026-12-09 note), so the wall and the bank end there in a
    # rubble face down to the ground, as at the flight
    TOE = 3.0
    for sec, first in ((secs[0], True), (secs[-1], False)):
        P, lo = sec['P'], sec['zb'] - 0.35
        wall = [P(0.0, lo), P(cap, lo), P(cap, sec['top']), P(BATTER, sec['top'])]
        mb.face(wall if first else wall[::-1], 'stone_rubble_warm')
        if first:
            for (o0, z0), (o1, z1) in zip(sec['prof'][:-1], sec['prof'][1:]):
                mb.face([P(o0, lo), P(o1, lo), P(o1, z1), P(o0, z0)], 'stone_rubble_warm')
            continue
        x0, y0, _ = P(0.0, 0.0)
        nx, ny = (P(1.0, 0.0)[0] - x0), (P(1.0, 0.0)[1] - y0)
        tx, ty = (-ny, nx) if not first else (ny, -nx)            # along the road, away from the wall
        toe = lambda o, z: (lambda x, y: (x, y, min(z, ground_top(x, y) + 0.03)))(x0 + nx * o + tx * TOE, y0 + ny * o + ty * TOE)
        for (o0, z0), (o1, z1) in zip(sec['prof'][:-1], sec['prof'][1:]):
            q = [P(o0, z0), P(o1, z1), toe(o1, z1), toe(o0, z0)]
            mb.face(q[::-1] if first else q, 'terrain_drape')
            WALK_FACES.append(q)
        # under the bank's first metre the toe meets the wall's end: close the gap down to the ground
        o0, z0 = sec['prof'][0]
        q = [P(o0, z0), toe(o0, z0), (toe(o0, z0)[0], toe(o0, z0)[1], lo), P(o0, lo)]
        mb.face(q[::-1] if first else q, 'stone_rubble_warm')             # (facing the road)
    # at the flight: the wall and the bank closed in rubble, inside its side walls (they stand 5 cm further out)
    for sec in secs:
        if abs(sec['s'] - gA) > 1e-3 and abs(sec['s'] - gB) > 1e-3:
            continue
        P, lo, south = sec['P'], sec['zb'] - 0.35, abs(sec['s'] - gB) < 1e-3
        qs = [[P(0.0, lo), P(cap, lo), P(cap, sec['top']), P(BATTER, sec['top'])]]
        qs += [[P(o0, lo), P(o1, lo), P(o1, z1), P(o0, z0)] for (o0, z0), (o1, z1) in zip(sec['prof'][:-1], sec['prof'][1:])]
        for q in qs:
            mb.face(q if south else q[::-1], 'stone_rubble_warm')
    return [mb] + aud_flight() + aud_north()


def aud_north():
    """The flight at the terrace's north-east corner up onto the walk along the lawn island north of it (tools/
    audnorth97.py ISLE_FLIGHT; reference/고증/4.5.1 「윗단 북쪽 끝 너머」): its foot in line with the island's low
    retaining wall, the risers along it; no side walls (the walk leaves the landing northwards over its north-west side)."""
    return [garden_flight(f) for f in CAMPUS.get('aud_north', {}).get('flights', [])]


def aud_flight():
    """The straight granite flight from 백양로's east sidewalk up to 대강당's forecourt, on the hall's axis, through the
    rubble wall and the bank (tools/build_campus.py AUD_FLIGHT; the 2009 photo (자료 L), Kakao roadview
    Aug. 2008 2381313 · Dec. 2010 1016786027 · 028 · Apr. 2011 1017220198 · 199).  24 risers of about 15 cm: eleven
    treads of 0.27 m, a landing of 1.4 m (the 12th tread) where the slope changes, eleven steeper treads of 0.215 m to
    the head.  Between side walls of mortared granite rubble under a pale granite coping that follows the flight, turns
    level over the landing for a block and over the head for one more; at the foot square granite posts in line with
    the wall's face, letters cut down their road faces.  The foot from the wall's face to the first riser is paved.
    Local frame: x up the flight from the wall's face, y across it (north +), z over the sidewalk."""
    F = CAMPUS.get('aud_flight')
    if not F:
        return []
    ax, ay = F['axis']
    mb = MeshBuilder('lm_aud_flight')
    mb.xf = local_frame(F['o'][0], F['o'][1], math.atan2(ay, ax), F['foot_z'])
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    hw, ch, n1, n2 = F['w'] / 2, F['cheek'], F['n1'], F['n2']
    n = n1 + n2
    r = F['rise'] / n
    xs = [F['foot']]                                  # the nosings, 1 .. n
    for i in range(1, n):
        xs.append(xs[-1] + (F['t1'] if i < n1 else F['landing'] if i == n1 else F['t2']))
    x_top = xs[-1] + 0.35                             # the head's stone, then the forecourt
    cuts = [-hw, -hw + 0.45, hw - 0.45, hw]           # (tops and fronts in three across: the bake reads corners)

    def across_(x0, x1, z0, z1, up):
        for y_a, y_b in zip(cuts, cuts[1:]):
            if up:
                mb.quad((x0, y_a, z0), (x1, y_a, z0), (x1, y_b, z0), (x0, y_b, z0), 'stone_granite')
            else:
                mb.quad((x0, y_b, z0), (x0, y_a, z0), (x0, y_a, z1), (x0, y_b, z1), 'stone_granite')
    across_(0.0, xs[0], 0.0, 0.0, True)               # (the foot, paved as the sidewalk's granite edge)
    for i in range(1, n + 1):
        x0 = xs[i - 1]
        x1 = xs[i] if i < n else x_top
        across_(x0, x0, (i - 1) * r, i * r, False)    # the riser
        across_(x0, x1, i * r, i * r, True)           # the tread
    # under the treads, down to the ground below the sidewalk (the 5 m grid is kept under it, build_campus)
    base = -0.6
    mb.quad((0.0, -hw, base), (0.0, hw, base), (x_top, hw, base), (x_top, -hw, base), 'stone_rubble_warm')
    mb.quad((x_top, -hw, base), (x_top, hw, base), (x_top, hw, F['rise']), (x_top, -hw, F['rise']), 'stone_rubble_warm')
    # the side walls: their coping from the posts' caps up the lower flight, level over the landing, up the upper
    # flight and level over the head (0.68 m over the landing's nosing, as from in front in Dec. 2010)
    hc, wp, post_top = 0.68, 0.46, 0.80
    k = n1 - 1
    prof = [(wp, post_top), (xs[k], (k + 1) * r + hc), (xs[k + 1] - 0.05, (k + 1) * r + hc),
            (xs[k + 1] - 0.05, (k + 2) * r + hc), (xs[-1], n * r + hc), (x_top + 0.6, n * r + hc)]
    sx, tops = [], []
    for (xa, za), (xb, zb) in zip(prof[:-1], prof[1:]):
        m = max(1, int(math.ceil((xb - xa) / 0.9)))
        for j in range(m):
            sx.append(xa + (xb - xa) * j / m)
            tops.append(za + (zb - za) * j / m)
    sx.append(prof[-1][0]); tops.append(prof[-1][1])
    for j in range(len(sx) - 1, 0, -1):               # (the step up at the landing's end: a vertical joint)
        if sx[j] - sx[j - 1] < 1e-6:
            sx[j] += 0.002
    for ya, yb in ((-hw - ch, -hw), (hw, hw + ch)):
        profile_wall(mb, ya, yb, sx, tops, [base] * len(sx), 'stone_rubble_warm', cap='stone_trim', ct=0.2)
        # (its coping walked on, 0.1 m out over the bank's edge: from the bank a walker stepped onto the wall's top and
        # fell between the wall and the flight to the ground kept under them)
        ylo, yhi = (ya - 0.1, yb) if ya < 0 else (ya, yb + 0.1)
        for j in range(len(sx) - 1):
            WALK_FACES.append([W_(sx[j], ylo, tops[j]), W_(sx[j + 1], ylo, tops[j + 1]), W_(sx[j + 1], yhi, tops[j + 1]),
                               W_(sx[j], yhi, tops[j])])
    # the posts at the foot: square granite, a flat cap, letters down the face towards the road
    rnd = random.Random(1958)
    for yc in (-hw - ch / 2, hw + ch / 2):
        mb.box((wp / 2, yc, (base + post_top - 0.08) / 2), (wp, wp, post_top - 0.08 - base), 'stone_trim', skip=('bottom',))
        mb.box((wp / 2, yc, post_top - 0.04), (wp + 0.06, wp + 0.06, 0.08), 'stone_trim', skip=('bottom',))
        z = post_top - 0.2
        while z > 0.12:
            h_ = rnd.uniform(0.04, 0.07)
            mb.quad((-0.003, yc + 0.03, z - h_), (-0.003, yc - 0.03, z - h_), (-0.003, yc - 0.03, z), (-0.003, yc + 0.03, z),
                    'concrete_dark')
            z -= h_ + 0.035
    # beyond the head the forecourt's edge in the ground's own material (painted as its asphalt), over the 5 m grid
    # kept under the flight; as the bank's terrace edge either side of it (aud_bank)
    f1, f2, f3 = (v - F['foot_z'] for v in F['far'])
    yb_ = hw + ch - 0.05
    edge = [(x_top, F['rise'])] + [(x_, z_) for x_, z_ in ((7.0, f1), (9.775, f2), (12.55, f3)) if x_ > x_top + 0.3]
    for (x0, z0), (x1, z1) in zip(edge[:-1], edge[1:]):
        q = [(x0, -yb_, z0), (x1, -yb_, z1), (x1, yb_, z1), (x0, yb_, z0)]
        mb.face(q, 'terrain_drape')
        WALK_FACES.append([W_(*p) for p in q])
    # walked on: the foot up to the first nosing, one ramp up each flight through the nosings (the landing from its own
    # nosing to the next), the head.  A ramp from a riser's foot keeps the feet a riser under the treads, and the low
    # wall rays meet the riser before them: the flight could not be climbed
    walk = [(0.0, 0.0), (xs[0], r), (xs[k], (k + 1) * r), (xs[k + 1], (k + 2) * r), (xs[-1], n * r), (x_top, n * r)]
    for (x0, z0), (x1, z1) in zip(walk[:-1], walk[1:]):
        WALK_FACES.append([W_(x0, -hw, z0), W_(x1, -hw, z1), W_(x1, hw, z1), W_(x0, hw, z0)])
    # the zone over the flight (the web app keeps shrubs off it)
    o = mb.xf @ Vector((-0.5, 0.0, 0.0))
    u = (mb.xf.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
    v = (mb.xf.to_3x3() @ Vector((1.0, 0.0, 0.0))).normalized()
    ENTRANCES.append(dict(o=[round(o.x, 2), round(o.y, 2)], u=[round(u.x, 4), round(u.y, 4)], v=[round(v.x, 4), round(v.y, 4)],
                          hw=round(hw + ch + 0.6, 2), len=round(x_top + 1.5, 2)))
    print('대강당 앞 돌계단: %d risers of %.3f m, landing %.2f m, head %.2f m out of the wall'
          % (n, r, F['landing'], xs[-1]))
    return [mb]


# ============================================================================= 음악관 서쪽 계단 (「음대 계단」)
def music_stair():
    """The long flight from 음악관's west yard down the wooded bank to 대강당's south-east corner (campus.json music_stair,
    tools/build_campus.py MUSIC_STAIR97): its line and length from the leafless scans of 1996, its look from
    reference/동문_이중윤/2004_음대_계단_*.jpg: one straight run of concrete treads between low sloping concrete cheeks,
    a short landing after every nine or ten risers (the flights as build_campus.py laid them: `nose`, the risers' places
    down the line, `rise`, `z0` the head's level), and stainless handrails on both cheeks (posts, a top rail, a bottom
    rail over the cheek, close upright bars between, a grab rail on brackets inside the top rail), level over each
    landing (reference/고증/3.11 「서쪽 계단」)."""
    M = CAMPUS.get('music_stair')
    if not M:
        return []
    (tx, ty), (fx, fy) = M['top'], M['foot']
    L = math.hypot(fx - tx, fy - ty)
    dx, dy = (fx - tx) / L, (fy - ty) / L
    mb = MeshBuilder('lm_music_stair')
    mb.xf = local_frame(tx, ty, math.atan2(dx, -dy), M['z0'])               # (local -y: down the flight)
    gl = local_ground(mb)
    W, r, nose = M['w'], M['rise'], M['nose']
    hw, kw, kh = W / 2, 0.22, 0.12                                           # (cheek: width, over the treads)
    N = len(nose)
    starts, ends = [0.0] + nose, nose + [L]
    # each tread: its top and its riser between the cheeks, over a block down into the bank whose sides stand 5 cm
    # into the cheeks (not in the cheeks' faces) and whose top is the next tread's level (hidden).  The bake reads a
    # quad's light at its corners (blender/bake.py), so no visible face has a corner inside another solid: the top
    # starts 1 cm in front of the riser above (a strip for the crease), the riser spans one rise only, and both come in
    # three strips across (the cheeks and the rails shade the corners by them; as yj_bank_stair)
    hb, xs = hw + 0.05, (-hw, -hw + 0.4, hw - 0.4, hw)
    for k, (t0, t1) in enumerate(zip(starts, ends)):
        zt = -r * k
        lo = min(min(gl(x_, -tt) for x_ in (-hb, 0.0, hb) for tt in (t0, t1)), zt) - 0.6
        last = k == N
        zb = zt - (0.05 if last else r)
        mb.box((0.0, -(t0 + t1) / 2, (zb + lo) / 2), (2 * hb, t1 - t0, zb - lo), 'concrete', skip=('top', 'bottom'))
        for xa, xb in zip(xs, xs[1:]):
            for ta, tb in ([(t0, t1)] if k == 0 else [(t0, t0 + 0.01), (t0 + 0.01, t1)]):
                mb.quad((xa, -ta, zt), (xa, -tb, zt), (xb, -tb, zt), (xb, -ta, zt), 'concrete')
            mb.quad((xa, -t1, zb), (xb, -t1, zb), (xb, -t1, zt), (xa, -t1, zt), 'concrete')   # (the foot's: the block's below)
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    # walked: a ramp through the nosings within a flight, level over the head, each landing and the foot
    pts = [(0.0, 0.0)] + [(t_, -r * k) for k, t_ in enumerate(nose)] + [(L, -r * N)]
    for (ta, za), (tb, zb) in zip(pts, pts[1:]):
        flat = tb - ta > 0.45                                               # (the head, a landing, the foot)
        zb_ = za if flat else zb
        WALK_FACES.append([W_(-hw, -ta + 0.05, za), W_(hw, -ta + 0.05, za), W_(hw, -tb - 0.05, zb_), W_(-hw, -tb - 0.05, zb_)])
        if flat and tb < L:
            WALK_FACES.append([W_(-hw, -tb + 0.05, za), W_(hw, -tb + 0.05, za), W_(hw, -tb - 0.05, zb), W_(-hw, -tb - 0.05, zb)])

    # the line the cheeks and rails follow: through the nosings down a flight, level over the head, the landings and
    # the foot (one tread past a flight's last nosing, where its landing starts)
    rl = [(0.0, 0.0)]
    for k, t_ in enumerate(nose):
        if k == 0 or t_ - nose[k - 1] > 0.45:
            rl.append((t_, -r * k))
        if k == N - 1 or nose[k + 1] - t_ > 0.45:
            gap = (nose[k + 1] if k < N - 1 else L) - t_
            rl.append((t_ + min(0.3, gap / 2), -r * (k + 1)))
    rl.append((L, -r * N))
    rl = [q for i, q in enumerate(rl) if i == 0 or q[0] - rl[i - 1][0] > 1e-3]

    def at(t):
        for (ta, za), (tb, zb) in zip(rl, rl[1:]):
            if t <= tb:
                return za + (zb - za) * (t - ta) / max(tb - ta, 1e-6)
        return rl[-1][1]
    ck = r + kh                                   # (the cheek's top over the line: a rise, so it clears every tread)
    # the cheeks: sloping concrete walls along the line, down into the bank
    for sg in (-1, 1):
        xi, xo = sg * hw, sg * (hw + kw)
        for (ta, za), (tb, zb) in zip(rl, rl[1:]):
            m = max(1, int(math.ceil((tb - ta) / 1.0)))
            for j in range(m):
                sa, sb = ta + (tb - ta) * j / m, ta + (tb - ta) * (j + 1) / m
                ua, ub = at(sa) + ck, at(sb) + ck
                lo = min(gl(x_, -tt) for x_ in (xi, xo) for tt in (sa, sb)) - 0.5
                lo = min(lo, min(ua, ub) - 1.0)
                quad = (lambda p, q, u, v: mb.quad(p, q, u, v, 'concrete')) if sg > 0 else (lambda p, q, u, v: mb.quad(q, p, v, u, 'concrete'))
                quad((xi, -sa, ua), (xi, -sb, ub), (xo, -sb, ub), (xo, -sa, ua))              # top
                quad((xo, -sa, ua), (xo, -sb, ub), (xo, -sb, lo), (xo, -sa, lo))              # outer face
                quad((xi, -sa, lo), (xi, -sb, lo), (xi, -sb, ub), (xi, -sa, ua))              # inner face
        for t_, zt_ in ((0.0, at(0.0)), (L, at(L))):                                       # the ends
            lo = min(gl(sg * hw, -t_), gl(sg * (hw + kw), -t_)) - 0.5
            p0, p1 = (xi, -t_), (xo, -t_)
            if (t_ == 0.0) == (sg > 0):
                p0, p1 = p1, p0
            mb.quad((p0[0], p0[1], lo), (p1[0], p1[1], lo), (p1[0], p1[1], zt_ + ck), (p0[0], p0[1], zt_ + ck), 'concrete')

    # handrails on the cheeks
    H, HB, HG = 0.9, ck + 0.1, 0.78                       # top rail, bottom rail, grab rail: over the line
    t_a, t_b = 0.15, L - 0.15
    rail = [(t_a, at(t_a))] + [q for q in rl if t_a < q[0] < t_b] + [(t_b, at(t_b))]
    for sg in (-1, 1):
        xr = sg * (hw + kw / 2)
        xg = sg * (hw - 0.07)                                               # (the grab rail, inside)
        for (ta, za), (tb, zb) in zip(rail, rail[1:]):
            rod(mb, (xr, -ta, za + H), (xr, -tb, zb + H), 0.024, 'chrome', seg=8)
            rod(mb, (xr, -ta, za + HB), (xr, -tb, zb + HB), 0.012, 'chrome', seg=6)
            rod(mb, (xg, -ta, za + HG), (xg, -tb, zb + HG), 0.019, 'chrome', seg=8)
        posts = []
        for (ta, _), (tb, _) in zip(rail, rail[1:]):                        # at the kinks and every 1.5 m or so
            m = max(1, int(round((tb - ta) / 1.5)))
            posts += [ta + (tb - ta) * j / m for j in range(m)]
        posts.append(rail[-1][0])
        for t_ in posts:
            z_ = at(t_)
            rod(mb, (xr, -t_, z_ + ck), (xr, -t_, z_ + H), 0.022, 'chrome', seg=8, caps=True)
            rod(mb, (xr, -t_, z_ + HG - 0.07), (xg, -t_, z_ + HG - 0.07), 0.009, 'chrome', seg=4)   # the bracket
            rod(mb, (xg, -t_, z_ + HG - 0.07), (xg, -t_, z_ + HG), 0.009, 'chrome', seg=4)
        t_ = t_a + 0.06
        while t_ < t_b - 0.03:                                              # close upright bars
            z_ = at(t_)
            rod(mb, (xr, -t_, z_ + HB), (xr, -t_, z_ + H), 0.008, 'chrome', seg=4)
            t_ += 0.12
    print('음대 계단: %d risers of %.3f m, %.1f m down, %d bends in its rails a side' % (N, r, r * N, len(rail)))
    return [mb]
