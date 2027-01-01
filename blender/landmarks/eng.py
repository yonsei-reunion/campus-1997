"""The engineering halls: 제1공학관 and its court, the yard between 제2 and 제3공학관, 공학원's building site."""
import math, random
from mathutils import Vector
from common import MeshBuilder, ground, ground_top, local_frame, offset_poly, CAMPUS
import generic
from .kit import (bld, frame_for, edge_P, rect, flat_wall, rod, WALK_FACES, local_ground, lift_base, stair_flight, bar,
                  wall_holes, reveal, glazing)


# ============================================================================= 제1공학관 (front slab on 백양로)
def engineering():
    b = bld(205583531)
    cx, cy, L, W, ang, z0 = frame_for(b, (1.0, -0.25))
    z0 = lift_base(z0, cx, cy, ang, max(W, 13) / 2 + 2.5, 0.4, 0.6)
    mb = MeshBuilder('lm_engineering')
    mb.xf = local_frame(cx, cy, ang, z0)
    W = max(W, 13)
    fh, nf = 3.7, 5
    H = nf * fh + 0.6
    body = rect(L, W)
    mb.prism(offset_poly(body, 0.2), -4, 0.4, 'stone_granite')
    st = dict(generic.STYLE['modern'])
    # windows as in the 1997 aerial photo (reference/1997_백양로_항공사진.jpg): five rows on the 백양로 front, 14 wide
    # sliding windows a row across the 64 m (a 4.6 m bay, narrow piers between them), and deep plain spandrels: the
    # glass is under half the storey height
    st.update(wall='plaster_white', alt='plaster_white', ww=0.88, bay=L / 14.0, sill=1.0, head=1.05, mull=1)
    for i in range(4):
        a, bb = body[i], body[(i + 1) % 4]
        P, Le, t, n = edge_P(a, bb)
        if Le < W + 0.1:
            # grey rubble-granite end walls (1997 photo).  Both have a column of windows down their middle, one a floor
            # from the ground floor up, each in a pale stone surround: the 1996 · 1997 · 1999 scans unfolded on the two
            # walls' planes (the south one 26/17 · 27/18 of 1996, five rows, 0.49 - 0.54 of its width from the west
            # corner; the north one 26/15 · 27/16 of 1997 and of 1996, five rows, 0.51), and on the south one the August
            # 1996 photo from the rail bank (reference/1996_정문_철둑에서_북쪽으로.jpg) and reference/동문_이중윤/
            # 2003-12_제1공학관_남동_모서리.jpg (reference/고증/3.8 「남쪽 끝 벽의 창」)
            sc = Le * 0.5
            holes = [(sc - 1.0, sc + 1.0, 0.4 + k * fh + 1.0, 0.4 + k * fh + 2.75) for k in range(0, nf)]
            # (the holes' column in a strip of its own: the baked AO, read at the vertices, darkens whole quads round a
            # reveal, and a quad running to the wall's corner smeared it far over the stone)
            flat_wall(mb, P, 0, sc - 1.4, 0.4, H + 0.9, 'stone_rubble_gray')
            flat_wall(mb, P, sc + 1.4, Le, 0.4, H + 0.9, 'stone_rubble_gray')
            wall_holes(mb, P, sc - 1.4, sc + 1.4, 0.4, H + 0.9, 'stone_rubble_gray',
                       holes + [(sc - 1.4, sc - 1.4, za - 0.5, za - 0.5) for (_, _, za, _) in holes])
            for (h0, h1, za, zb) in holes:
                reveal(mb, P, h0, h1, za, zb, 0.25, 'stone_trim')
                glazing(mb, P, h0, h1, za, zb, -0.25, 2, 2, 'frame_dark', fw=0.05)
                for (e0, f0, e1, f1) in ((h0 - 0.1, za - 0.07, h1 + 0.1, za - 0.07), (h0 - 0.1, zb + 0.07, h1 + 0.1, zb + 0.07),
                                         (h0 - 0.07, za, h0 - 0.07, zb), (h1 + 0.07, za, h1 + 0.07, zb)):
                    bar(mb, P, e0, f0, e1, f1, 0.14, 0.0, 0.04, 'stone_trim', ends=True)
        else:
            # use local coordinates for the generic edge builder via a temporary identity xf
            pass
    # long facades through the generic wall builder in world space
    xf = mb.xf
    world = [tuple((xf @ Vector((p[0], p[1], 0)))[:2]) for p in body]
    mbw = MeshBuilder('lm_engineering_fac')
    rnd_ = random.Random(5)
    for i in (0, 2):
        generic.wall_edge(mbw, world[i], world[(i + 1) % 4], z0 + 0.4, z0 + H + 0.9, nf, fh, st, rnd_)
    generic.parapet_and_roof(mbw, world, z0 + H, st, rnd_)
    # the hall is the 1997 one (tools/build_campus.py LATE_FOOTPRINT_1997: 64 m, before the 2014 - 2015 wings).  Its
    # rooftop storey (the sixth floor was only built out in 2007) as the 1997 scans have it on the plane of its top
    # (26/16 · 27/17, reference/고증/3.8 「옥탑층」): a white box along the roof's west edge, flush with the west face,
    # 6.5 m wide (its east face 8.6 m in from the 백양로 front) and 27 m long, from 22.4 m north of the south end, 4.0 m
    # over the roof's deck, two doors in its east face.  (Photo A, through its camera, had it over the south 25 m and the
    # whole width: a box set back that far, seen along the front from the south, falls there on the front's plane; the
    # 1996 photo from above 서울연구원 51989 has it as the scans do.)  And a flat canopy on columns over the forecourt on
    # the 백양로 front, as the 1997 scans have it on its own plane (32.1 - 32.4 m, 27/17 · 26/16 · 27/16): from 25.3 to
    # 37.7 m from the south end, 7.5 m out from the face (photo A, of spring 1999, had 25 - 45 m and 4.4 m on the face's
    # plane); the entrance doors at its south end
    ok0, ok1, okw, okh = 22.4, 49.4, 6.5, 4.0
    mb.box((-L / 2 + (ok0 + ok1) / 2, W / 2 - okw / 2, H + okh / 2), (ok1 - ok0, okw, okh), 'plaster_white',
           mats={'top': 'roof_flat'})
    for s_ in (32.9, 44.9):
        mb.box((-L / 2 + s_, W / 2 - okw - 0.03, H + 1.05), (1.0, 0.08, 2.1), 'frame_dark')
    x0c, x1c, cd = -L / 2 + 25.3, -L / 2 + 37.7, 7.5
    mb.box(((x0c + x1c) / 2, -W / 2 - cd / 2, 4.3), (x1c - x0c, cd, 0.45), 'concrete', mats={'top': 'roof_flat'})
    # (the columns stand on the forecourt's asphalt, which falls away under the canopy's front: from 0.4 m over the
    # hall's floor they hung in the air there, a player's note of 2026-12-01; down into the ground at each instead)
    gfc = local_ground(mb)
    for k in range(4):
        xk, yk = x0c + 0.6 + k * (x1c - x0c - 1.2) / 3, -W / 2 - cd + 0.4
        zk = min(0.4, min(gfc(xk + dx, yk + dy) for dx, dy in ((0, 0), (0.25, 0), (-0.25, 0), (0, 0.25), (0, -0.25))) - 0.15)
        mb.cylinder((xk, yk), 0.25, zk, 4.1, 'concrete', seg=8, cap_top=False)
    xe = x0c + 3.4
    # concrete flight with handrails under the canopy, glass double doors behind a landing
    stair_flight(mb, xe, -W / 2, 6.4, 0.4, n=4, mat='stone_granite', landing=1.8, tread=0.4, flare=0.6, rail=True, gfn=local_ground(mb))
    mb.quad((xe - 2.6, -W / 2 - 0.02, 0.4), (xe + 2.6, -W / 2 - 0.02, 0.4), (xe + 2.6, -W / 2 - 0.02, 3.4), (xe - 2.6, -W / 2 - 0.02, 3.4), 'glass', panes=(1, 1, True))
    mb.box((xe, -W / 2 - 0.03, 3.5), (5.4, 0.08, 0.16), 'frame_dark')
    mb.box((xe, -W / 2 - 0.03, 0.4 + 1.5), (0.1, 0.08, 3.0), 'frame_dark')
    return [mb, mbw]


# The stone's outline in reference/동문_이중윤/졸업식날_공대_앞_선돌.jpg, seen from the north-north-east: height over the
# grass and its left (east) and right (west) edge from the middle of its foot, in metres at 2.6 m (the photo's pixels
# through its own perspective: the horizon on row 1225, a 57 mm lens, 7.3 m off; tools/make_textures.py eng_stone_tex
# holds the pixels).  0.56 m wide at the grass, 0.30 m from half its height up, the east edge hollow and the west one
# flaring to the foot, so that the head stands 0.16 m east of the foot; a rounded head
ENG_STONE_EDGE = [(0.0, -0.279, 0.279), (0.11, -0.277, 0.277), (0.248, -0.272, 0.272), (0.387, -0.267, 0.262),
                  (0.528, -0.254, 0.248), (0.669, -0.238, 0.235), (0.811, -0.224, 0.215), (0.954, -0.225, 0.19),
                  (1.099, -0.222, 0.164), (1.244, -0.217, 0.141), (1.39, -0.218, 0.121), (1.538, -0.231, 0.101),
                  (1.686, -0.244, 0.08), (1.836, -0.262, 0.054), (1.986, -0.275, 0.03), (2.138, -0.297, 0.006),
                  (2.291, -0.307, -0.006), (2.445, -0.309, -0.018), (2.491, -0.303, -0.024), (2.553, -0.279, -0.042),
                  (2.581, -0.24, -0.058), (2.6, -0.173, -0.097)]


def eng_stone():
    """The standing stone before 제1공학관 (campus.json eng_stone; reference/고증/3.8_제1공학관.md 「앞마당의 선돌」): a slender
    natural stone set upright in the lawn.  Its north face is the one in reference/동문_이중윤/졸업식날_공대_앞_선돌.jpg: the
    outline is ENG_STONE_EDGE and the skin the photo's own stone, unrolled round it (materials.json stone_menhir,
    tools/make_textures.py eng_stone_tex: the photographed face on the north half, its mirror on the south).  Its
    thickness from the roadview of 2011-04 (1017220165 - 167, looking west: as thick as it is wide, 0.3 m at the head
    and 0.5 m at the foot, the south edge upright and the north one flaring to the foot).  Local frame: pos, rotated
    rot degrees, -y the photographed face, +x the photo's right; h the height, w and d the foot's width and
    thickness; the foot sunk 0.3 m."""
    E = CAMPUS.get('eng_stone')
    if not E:
        return []
    import random
    rr = random.Random(1997)
    mb = MeshBuilder('lm_eng_stone')
    (x, y), h, w, d = E['pos'], E['h'], E['w'], E['d']
    g = min(ground_top(x + dx, y + dy) for dx in (-w / 2, w / 2) for dy in (-d / 2, d / 2))
    mb.xf = local_frame(x, y, math.radians(E.get('rot', 0.0)), g - 0.3)
    kz, kx = h / 2.6, w / 0.558
    K, n = 20, 2.7                                            # (points round it; the section a rounded square)
    # a few slow waves over the skin: the section's corners and flats wander up the stone
    waves = [(rr.uniform(0.02, 0.05), rr.choice((2, 3, 3, 4)), rr.uniform(0, 6.28), rr.uniform(1.5, 4.0), rr.uniform(0, 6.28))
             for _ in range(5)]
    rings = []                                                 # (z over the sunk foot, v, [(x, y)])
    for z_, xl, xr in [(-0.3 / kz, *ENG_STONE_EDGE[0][1:])] + ENG_STONE_EDGE:
        xl, xr = xl * kx, xr * kx
        t = (xr - xl) * d / w * 1.05                          # (the thickness: as the width, by the foot's)
        yb = 0.42 * d                                          # (the south edge upright)
        ring = []
        for k in range(K):
            a = 2 * math.pi * k / K
            c_, s_ = math.cos(a), math.sin(a)
            q = 1.0 + sum(am * math.sin(m_ * a + ph + fz * z_ + pz) for am, m_, ph, fz, pz in waves)
            ring.append((math.copysign(abs(c_) ** (2 / n), c_) * q, math.copysign(abs(s_) ** (2 / n), s_) * q))
        x0, x1 = min(p_[0] for p_ in ring), max(p_[0] for p_ in ring)
        y0, y1 = min(p_[1] for p_ in ring), max(p_[1] for p_ in ring)
        rings.append((z_ * kz + 0.3, max(0.0, z_ / 2.6),
                      [(xl + (p_[0] - x0) / (x1 - x0) * (xr - xl), yb - t + (p_[1] - y0) / (y1 - y0) * t) for p_ in ring]))
    U = lambda k: 0.75 + k / K                                 # (u round it: the photographed face's middle at 0.5)
    for (za, va, ra), (zb, vb, rb) in zip(rings, rings[1:]):
        for k in range(K):
            k2 = (k + 1) % K
            mb.face([(*ra[k], za), (*ra[k2], za), (*rb[k2], zb), (*rb[k], zb)], 'stone_menhir', smooth='eng_stone',
                    uvs=[(U(k), va), (U(k + 1), va), (U(k + 1), vb), (U(k), vb)])
    zt, vt, tr = rings[-1]
    c = (sum(p_[0] for p_ in tr) / K, sum(p_[1] for p_ in tr) / K)
    for k in range(K):
        mb.face([(*tr[k], zt), (*tr[(k + 1) % K], zt), (*c, zt + 0.012 * kz)], 'stone_menhir', smooth='eng_stone',
                uvs=[(U(k), vt), (U(k + 1), vt), (U(k + 0.5), 0.995)])
    print('제1공학관 앞 선돌: (%.1f, %.1f) %.1f m' % (x, y, h))
    return [mb]


def _wall_joined(mb, runs, t, mats, cap, cap_t=0.12, over=0.04):
    """Walls along runs ([top over the ground, [[x, y, foot, ground-top] every metre]], tools/eng97.py walls) whose ends meet: every
    bend of a run, and the joint of two runs that share an end, is mitred, so that no corner of one wall lies inside another (the
    occlusion baked there is 0: a black strip a metre wide down the wall, black lengths of coping).  Three runs at one point: the two
    nearest to a straight line are joined, the third butts on their face.  The top follows the ground from point to point; where the
    next run's top stands lower the end of the wall and of its coping show over it.  mats: a material per run."""
    R = []
    for up, pts in runs:
        q = [pts[0]]
        for p in pts[1:]:
            if math.dist(p[:2], q[-1][:2]) > 0.02:
                q.append(p)
        R.append([(p[0], p[1], p[2], p[3] + up) for p in q])
    way = lambda a, b: ((b[0] - a[0]) / math.dist(a[:2], b[:2]), (b[1] - a[1]) / math.dist(a[:2], b[:2]))
    ends = {}                                           # a place -> the runs' ends there (run, 0 | -1, the way out of the joint)
    for i, r in enumerate(R):
        for e, k in ((0, 1), (-1, -2)):
            key = next((c for c in ends if math.dist(c, r[e][:2]) < 0.06), tuple(r[e][:2]))
            ends.setdefault(key, []).append((i, e, way(r[e], r[k])))
    mate, butt = {}, {}
    for key, L in ends.items():
        if len(L) < 2:
            continue
        a, b = min(((a, b) for n, a in enumerate(L) for b in L[n + 1:]), key=lambda ab: ab[0][2][0] * ab[1][2][0] + ab[0][2][1] * ab[1][2][1])
        mate[a[:2]], mate[b[:2]] = b, a
        for c in L:
            if c is not a and c is not b:
                butt[c[:2]] = a[2]
    for i, r in enumerate(R):
        n, mat = len(r), mats[i]
        d = [way(p, q) for p, q in zip(r, r[1:])]
        if (i, 0) in butt:                   # (short of the other walls' face)
            r[0] = (r[0][0] + d[0][0] * t / 2, r[0][1] + d[0][1] * t / 2, *r[0][2:])
        if (i, -1) in butt:
            r[-1] = (r[-1][0] - d[-1][0] * t / 2, r[-1][1] - d[-1][1] * t / 2, *r[-1][2:])
        m = []                                          # the mitre's vector at each point, for an offset of 1 to the left
        for k in range(n):
            a, b = d[max(k - 1, 0)], d[min(k, n - 2)]
            if k == 0 and (i, 0) in mate:
                w = mate[(i, 0)][2]
                a = (-w[0], -w[1])
            if k == n - 1 and (i, -1) in mate:
                b = mate[(i, -1)][2]
            sx, sy = -a[1] - b[1], a[0] + b[0]
            c = (sx * sx + sy * sy) / 2                 # (1 + the cosine of the bend)
            m.append((sx / max(c, 0.3), sy / max(c, 0.3)))
        P = lambda k, o, z: (r[k][0] + m[k][0] * o, r[k][1] + m[k][1] * o, z)
        h, hc = t / 2, t / 2 + over
        for k in range(n - 1):
            z0, z1 = r[k][3], r[k + 1][3]
            f0, f1 = r[k][2], r[k + 1][2]
            mb.quad(P(k, -h, f0), P(k + 1, -h, f1), P(k + 1, -h, z1), P(k, -h, z0), mat)
            mb.quad(P(k + 1, h, f1), P(k, h, f0), P(k, h, z0), P(k + 1, h, z1), mat)
            mb.quad(P(k, -hc, z0), P(k + 1, -hc, z1), P(k + 1, -hc, z1 + cap_t), P(k, -hc, z0 + cap_t), cap)
            mb.quad(P(k + 1, hc, z1), P(k, hc, z0), P(k, hc, z0 + cap_t), P(k + 1, hc, z1 + cap_t), cap)
            mb.quad(P(k, -hc, z0 + cap_t), P(k + 1, -hc, z1 + cap_t), P(k + 1, hc, z1 + cap_t), P(k, hc, z0 + cap_t), cap)
            for a, b in ((-hc, -h), (h, hc)):           # (the coping's underside either side of the wall)
                mb.quad(P(k, b, z0), P(k + 1, b, z1), P(k + 1, a, z1), P(k, a, z0), cap)
        for k, e, sg in ((0, 0, 1), (n - 1, -1, -1)):   # the ends left open, and what shows over a lower neighbour
            z, zn = r[k][3], r[k][2]
            if (i, e) in mate:
                j, je, _ = mate[(i, e)]
                zn = R[j][je][3] + cap_t
                if zn > z + cap_t - 0.03:
                    continue
            elif (i, e) in butt:
                continue
            q = lambda o, za, zb: [P(k, o, za), P(k, -o, za), P(k, -o, zb), P(k, o, zb)][::sg]
            if zn < z:
                mb.face(q(h, zn, z), mat)
            mb.face(q(hc, max(z, zn), z + cap_t), cap)


# ============================================================================= 공학원 공사장 (1995.8 - 1999.4)
def _tower_crane(x, y, z, H, brg, jib, cjib):
    """The hammerhead tower crane over 공학원's pit (the July 1997 scans, 고증 4.4): a lattice mast 1.6 m square, the
    slewing ring and the cab on it, a tower head over that with the pendants to the jib and the counter-jib, a
    triangular lattice jib (brg: its bearing, degrees from north), the counter-jib behind with its concrete
    counterweights, the trolley and the hook.  The photos give the place, the jib's height, length and bearing and the
    counterweights' place; the make is a common one of the time, in yellow."""
    mb = MeshBuilder('lm_gongwon_crane')
    Y = 'paint_yellow'
    a = math.radians(90.0 - brg)
    ca, sa = math.cos(a), math.sin(a)
    P = lambda s, t, h: (x + ca * s - sa * t, y + sa * s + ca * t, z + h)         # s along the jib, t to its left, h up
    m, sec = 0.8, 1.6
    for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        rod(mb, P(i * m, j * m, -0.2), P(i * m, j * m, H), 0.1, Y, seg=6)
    nsec = int(H / sec)
    corners = [(-m, -m), (m, -m), (m, m), (-m, m)]
    for k in range(nsec):
        h0, h1 = k * sec, min(H, (k + 1) * sec)
        for c in range(4):
            (s0, t0), (s1, t1) = corners[c], corners[(c + 1) % 4]
            rod(mb, P(s0, t0, h0), P(s1, t1, h0), 0.05, Y, seg=4)
            rod(mb, P(s0, t0, h0) if k % 2 == 0 else P(s1, t1, h0), P(s1, t1, h1) if k % 2 == 0 else P(s0, t0, h1), 0.05, Y, seg=4)
    mb.box(P(0, 0, H + 0.3), (2.4, 2.4, 0.6), Y, rotz=a)                             # the slewing ring
    mb.box(P(1.2, 1.9, H + 1.3), (1.6, 1.4, 2.0), 'paint_white', rotz=a)             # the cab beside the jib's root
    mb.box(P(1.2, 1.9 + 0.71, H + 1.6), (1.3, 0.03, 0.9), 'glass_car', rotz=a)
    hz = H + 0.6
    apex = P(0, 0, hz + 6.5)
    for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):                                # the tower head
        rod(mb, P(i * m, j * m, hz), apex, 0.06, Y, seg=6)
    # the jib: two lower chords 1.3 m apart, one upper 1.4 m over them, braced every 2 m
    w2, jh = 0.65, 1.4
    rod(mb, P(0.5, -w2, hz), P(jib, -w2, hz), 0.09, Y, seg=5)
    rod(mb, P(0.5, w2, hz), P(jib, w2, hz), 0.09, Y, seg=5)
    rod(mb, P(0.5, 0, hz + jh), P(jib - 1.0, 0, hz + jh * 0.4), 0.09, Y, seg=5)
    nb = int((jib - 0.5) / 2.0)
    for k in range(nb + 1):
        s = 0.5 + k * (jib - 0.5) / nb
        top = hz + jh - (jh * 0.6) * max(0.0, (s - (jib - 12.0)) / 11.0)
        rod(mb, P(s, -w2, hz), P(s, w2, hz), 0.045, Y, seg=4)
        if k < nb:
            s2 = 0.5 + (k + 1) * (jib - 0.5) / nb
            for t in (-w2, w2):
                rod(mb, P(s, t, hz), P((s + s2) / 2, 0, top), 0.045, Y, seg=4)
                rod(mb, P((s + s2) / 2, 0, top), P(s2, t, hz), 0.045, Y, seg=4)
    # the counter-jib: a walkway between two chords, the counterweights at its end, a rail round it
    rod(mb, P(-0.5, -1.0, hz), P(-cjib, -1.0, hz), 0.07, Y, seg=5)
    rod(mb, P(-0.5, 1.0, hz), P(-cjib, 1.0, hz), 0.07, Y, seg=5)
    mb.box(P(-cjib / 2 - 0.25, 0, hz + 0.05), (cjib - 0.5, 2.0, 0.1), 'metal_dark', rotz=a)
    for t in (-1.0, 1.0):
        rod(mb, P(-0.5, t, hz + 1.0), P(-cjib, t, hz + 1.0), 0.025, Y, seg=4)
    for k, s in enumerate((-7.6, -8.6, -9.6)):
        mb.box(P(s, 0, hz - 0.6), (0.9, 2.6, 2.2), 'concrete', rotz=a)
    mb.box(P(-4.5, 0, hz + 0.7), (2.2, 1.6, 1.2), Y, rotz=a)                          # the hoist's winch house
    # the pendants from the tower head
    rod(mb, apex, P(jib * 0.45, 0, hz + jh), 0.03, 'metal_dark', seg=4)
    rod(mb, apex, P(jib * 0.8, 0, hz + jh * 0.85), 0.03, 'metal_dark', seg=4)
    rod(mb, apex, P(-cjib + 0.5, -1.0, hz), 0.03, 'metal_dark', seg=4)
    rod(mb, apex, P(-cjib + 0.5, 1.0, hz), 0.03, 'metal_dark', seg=4)
    # the trolley 21 m out and the hook hanging 9 m under it
    mb.box(P(21.0, 0, hz - 0.25), (1.6, 1.5, 0.5), Y, rotz=a)
    for t in (-0.25, 0.25):
        rod(mb, P(21.0, t, hz - 0.5), P(21.0, t, hz - 9.5), 0.015, 'metal_dark', seg=4)
    mb.box(P(21.0, 0, hz - 9.8), (0.5, 0.35, 0.6), Y, rotz=a)
    return mb


def _clip_uv(ring, u0, u1, v0, v1):
    """a polygon (u, v) cut to the box u0..u1, v0..v1 (Sutherland - Hodgman: the box is convex)"""
    pts = ring
    for k, (lim, sg) in enumerate(((u0, 1), (u1, -1), (v0, 1), (v1, -1))):
        ax = 0 if k < 2 else 1
        if not pts:
            return []
        res = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            ia, ib = sg * (a[ax] - lim) >= 0, sg * (b[ax] - lim) >= 0
            if ib:
                if not ia:
                    t = (lim - a[ax]) / (b[ax] - a[ax])
                    res.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
                res.append(b)
            elif ia:
                t = (lim - a[ax]) / (b[ax] - a[ax])
                res.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        pts = res
    return pts


def _in_poly(p, ring):
    c = False
    for i in range(len(ring)):
        (xa, ya), (xb, yb) = ring[i - 1], ring[i]
        if (ya > p[1]) != (yb > p[1]) and p[0] < xa + (p[1] - ya) * (xb - xa) / (yb - ya):
            c = not c
    return c


def _ccw_edges(ring):
    """the ring's edges, counter-clockwise (the outside on the right)"""
    n = len(ring)
    ar = sum(ring[i][0] * ring[(i + 1) % n][1] - ring[(i + 1) % n][0] * ring[i][1] for i in range(n))
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]
        yield (a, b) if ar > 0 else (b, a)


def _gongwon_pit(G):
    """The dig behind the hoarding as the 1997-07-28 scans have it (tools/gongwon97.py, reference/고증/4.4 「원본 스캔으로
    다시 읽은 구덩이」): the deck (the first basement's floor) at its three levels with its beams' lines and the columns'
    stubs and their bars on the 9 m grid; over an L the ground floor's slab on its shoring (plywood forms and their
    joints, two rows of props along its open edges and the dark under it); the steel deck (복공) over the dig at the
    north side's west end, its two openings framed in white rails; the stuff on the decks (rebar bundles, stacks of
    forms, boards, lumber).  The lagging and the soldier piles round it are build_campus's med_west quads, the ground
    beyond them its deck."""
    o, rot = G['o'], G['rot']
    ca, sa = math.cos(rot), math.sin(rot)
    to_uv = lambda x, y: ((x - o[0]) * ca + (y - o[1]) * sa, -(x - o[0]) * sa + (y - o[1]) * ca)
    out = []
    rnd = random.Random(19970728181)
    for k, D in enumerate(G['decks']):
        ring = [to_uv(*p) for p in D['ring']]
        z, raised = D['z'], D['kind'] == 'raised'
        d = MeshBuilder('lm_gongwon_%s_%d' % (D['kind'], k))
        d.xf = local_frame(o[0], o[1], rot, 0.0)
        us, vs = [p[0] for p in ring], [p[1] for p in ring]
        top_mat = 'wood_bench' if raised else 'concrete'
        step = 2.5
        u = math.floor(min(us) / step) * step
        while u < max(us):
            v = math.floor(min(vs) / step) * step
            while v < max(vs):
                c = _clip_uv(ring, u, u + step, v, v + step)
                if len(c) >= 3:
                    d.face([(p[0], p[1], z) for p in c], top_mat)
                v += step
            u += step
        # its edges, down a storey (a step to a lower deck shows; the rest stands in the ground or the deck beside it)
        th = 0.6 if raised else 1.2
        for a, b in _ccw_edges(ring):
            d.face([(a[0], a[1], z - th), (b[0], b[1], z - th), (b[0], b[1], z), (a[0], a[1], z)], 'concrete')
        # the beams' lines and, where two main lines cross on the deck, the columns' stubs with their bars
        bw, bh, bm = (0.4, 0.12, 'wood_dark') if raised else (0.5, 0.22, 'concrete_dark')

        def runs(fixed, along, lo, hi):
            segs, s0, t = [], None, lo
            while t <= hi + 1e-6:
                inside = _in_poly((fixed, t) if along == 'v' else (t, fixed), ring)
                if inside and s0 is None:
                    s0 = t
                if (not inside or t + 0.5 > hi) and s0 is not None:
                    if t - s0 > 1.0:
                        segs.append((s0 + 0.2, t - 0.2))
                    s0 = None
                t += 0.5
            return segs
        for uu in D.get('u', []):
            for a, b in runs(uu, 'v', min(vs), max(vs)):
                d.box((uu, (a + b) / 2, z + bh / 2), (bw, b - a, bh), bm, skip=('bottom',))
        for vv in D.get('v', []):
            for a, b in runs(vv, 'u', min(us), max(us)):
                d.box(((a + b) / 2, vv, z + bh / 2), (b - a, bw, bh), bm, skip=('bottom',))
        if not raised:
            for uu in D.get('u', []):
                for vv in D.get('v', []):
                    if _in_poly((uu, vv), ring):
                        d.box((uu, vv, z + 0.7), (0.6, 0.6, 1.4), 'concrete', skip=('bottom',))
                        for du, dv in ((-0.22, -0.22), (0.22, -0.22), (0.22, 0.22), (-0.22, 0.22)):
                            d.box((uu + du, vv + dv, z + 1.85), (0.05, 0.05, 0.9), 'metal_dark', skip=('bottom',))
        else:
            fl = D['floor']
            for x, y in D.get('props', []):
                pu, pv = to_uv(x, y)
                d.box((pu, pv, (fl + z - th) / 2), (0.07, 0.07, z - th - fl), 'metal', skip=('bottom', 'top'))
            for r in D.get('inner', []):          # (the dark under it: the props further in, unlit)
                for a, b in _ccw_edges([to_uv(*p) for p in r]):
                    d.face([(a[0], a[1], fl), (b[0], b[1], fl), (b[0], b[1], z - th), (a[0], a[1], z - th)], 'paint_black')
        out.append(d)
    # the steel deck: plates 2 x 1 m on its girders at the ground's height, its two openings framed by white rails
    B = G.get('bokgong')
    if B:
        d = MeshBuilder('lm_gongwon_bokgong')
        d.xf = local_frame(o[0], o[1], rot, 0.0)
        ring = [to_uv(*p) for p in B['ring']]
        z = B['z']
        u0, u1 = min(p[0] for p in ring), max(p[0] for p in ring)
        v0, v1 = min(p[1] for p in ring), max(p[1] for p in ring)
        hb = []
        for h in B['holes']:
            hu = [to_uv(*p) for p in h]
            hb.append((min(p[0] for p in hu), max(p[0] for p in hu), min(p[1] for p in hu), max(p[1] for p in hu)))
        v = v0
        while v < v1 - 0.05:
            vv = min(v + 1.0, v1)
            u = u0
            while u < u1 - 0.05:
                uu = min(u + 2.0, u1)
                cu, cv = (u + uu) / 2, (v + vv) / 2
                if not any(a <= cu <= b and c <= cv <= e for a, b, c, e in hb):
                    d.box((cu, cv, z - 0.1), (uu - u - 0.03, vv - v - 0.03, 0.2), 'metal_dark', skip=('bottom',))
                u = uu
            v = vv
        for a, b, c, e in hb:
            for pa, pb in (((a, c), (b, c)), ((b, c), (b, e)), ((b, e), (a, e)), ((a, e), (a, c))):
                for hz in (0.55, 1.1):
                    rod(d, (pa[0], pa[1], z + hz), (pb[0], pb[1], z + hz), 0.025, 'paint_white', seg=4)
                L = math.hypot(pb[0] - pa[0], pb[1] - pa[1])
                for t in range(int(L / 1.5) + 1):
                    f = t * 1.5 / L
                    d.box((pa[0] + (pb[0] - pa[0]) * f, pa[1] + (pb[1] - pa[1]) * f, z + 0.56), (0.05, 0.05, 1.12), 'paint_white',
                          skip=('bottom',))
            for gv in (c - 0.15, e + 0.15):          # (the girders under it, seen through the openings)
                d.box(((a + b) / 2, gv, z - 0.55), (b - a + 1.0, 0.3, 0.7), 'metal_dark')
        out.append(d)
    # the stuff on the decks: [x, y, z, L, W, ang, h, kind]
    mb = MeshBuilder('lm_gongwon_stuff')
    for x, y, z, L, W, ang, h, kind in G.get('stuff', []):
        L, W = min(L, 8.0), min(W, 4.0)
        cs, sn = math.cos(ang), math.sin(ang)
        if kind in ('rebar', 'lumber'):
            mat = 'metal_dark' if kind == 'rebar' else 'wood_bench'
            n = max(2, min(8, int(W / 0.18)))
            for layer in range(2):
                for i in range(n - layer):
                    t = (i + 0.5 * layer - (n - 1) / 2) * min(0.18, W / n)
                    du = rnd.uniform(-0.3, 0.3)
                    c = (x + du * cs - t * sn, y + du * sn + t * cs, z + 0.07 + layer * 0.13)
                    mb.box(c, (L + rnd.uniform(-0.4, 0.2), 0.12, 0.12), mat, rotz=ang + rnd.uniform(-0.03, 0.03), skip=('bottom',))
        else:
            mat = 'metal' if kind == 'stack' else 'wood_bench'
            nl = 2 if h < 0.7 else 3
            for k in range(nl):
                dl, dw = rnd.uniform(-0.15, 0.15), rnd.uniform(-0.1, 0.1)
                mb.box((x + dl * cs - dw * sn, y + dl * sn + dw * cs, z + h * (k + 0.5) / nl),
                       (max(0.5, L - 0.25 * k), max(0.4, W - 0.2 * k), h / nl + 0.02), mat, rotz=ang + rnd.uniform(-0.04, 0.04),
                       skip=('bottom',))
    out.append(mb)
    return out


def gongwon_site():
    """The hoarding round 공학원's building site, where the 정구장 had been (tools/build_campus.py GONGWON_SITE): steel
    sheet panels 2.4 m high on posts every 2.5 m following the ground, white over a blue foot band, both faces (6 cm
    apart: coincident faces would read as fully occluded in the AO bake, black on the phones); a steel gate on the
    service road to the north.  Inside it the deck in the pit and the slab, east of it the prefab offices (below)."""
    G = CAMPUS.get('statues', {}).get('gongwon_site')
    if not G:
        return []
    mb = MeshBuilder('lm_gongwon_site')
    ring, (g0, g1) = G['ring'], G['gate']
    n = len(ring)
    H, foot, sink = 2.4, 0.6, 0.3
    for i in range(n):
        (xa, ya, za), (xb, yb, zb) = ring[i], ring[(i + 1) % n]
        gate = g0 <= i < g1
        bands = [(-sink, H + 0.3, 'metal')] if gate else [(-sink, foot, 'paint_blue'), (foot, H, 'paint_white')]
        L = math.hypot(xb - xa, yb - ya) or 1.0
        nx, ny = (yb - ya) / L * 0.03, -(xb - xa) / L * 0.03
        for z0, z1, mat in bands:
            for sg in (1, -1):
                a0, a1 = (xa + sg * nx, ya + sg * ny, za + z0), (xa + sg * nx, ya + sg * ny, za + z1)
                b0, b1 = (xb + sg * nx, yb + sg * ny, zb + z0), (xb + sg * nx, yb + sg * ny, zb + z1)
                mb.face([a0, b0, b1, a1] if sg > 0 else [b0, a0, a1, b1], mat)
        zt = bands[-1][1]
        mb.face([(xa + nx, ya + ny, za + zt), (xb + nx, yb + ny, zb + zt), (xb - nx, yb - ny, zb + zt), (xa - nx, ya - ny, za + zt)],
                'metal_dark')
        h = H + (0.45 if g0 <= i <= g1 else 0.1)
        mb.box((xa, ya, za + (h - sink) / 2), (0.1, 0.1, h + sink), 'metal_dark', rotz=math.atan2(yb - ya, xb - xa))
    out = [mb]
    if 'decks' in G:
        out += _gongwon_pit(G)
    elif 'pit' not in G:
        return out
    # Behind the hoarding, as the vertical aerial photos of 28 July 1997 have it (reference/고증/4.4): no storey over
    # the ground yet.  A concrete deck 3 m under the ground with its grid of beams and the columns' stubs standing out
    # of it (8 m bays, as the photos' grid), and along the west side a slab at the ground's own height, darker, in
    # narrower strips.  (u, v): the site's own frame
    for key, name, bay, surf, line in (('pit', 'lm_gongwon_deck', 8.0, 'concrete', 'concrete_dark'),
                                       ('slab', 'lm_gongwon_slab', 4.0, 'concrete_dark', 'concrete')):
        if key not in G:
            continue
        u0, u1, v0, v1, z = G[key]
        ins = 4.5 if key == 'pit' else (0.0 if 'decks' in G else 2.5)   # (inside the levelled ground's 5 m cells, which slope up at its rim)
        u0, u1, v0, v1 = u0 + ins, u1 - ins, v0 + ins, v1 - ins
        d = MeshBuilder(name)
        d.xf = local_frame(G['o'][0], G['o'][1], G['rot'], z + 0.1)
        d.box(((u0 + u1) / 2, (v0 + v1) / 2, -0.45), (u1 - u0, v1 - v0, 1.0), surf, skip=('bottom',))
        nu, nv = int((u1 - u0) / bay), int((v1 - v0) / bay)
        us = [u0 + (u1 - u0 - nu * bay) / 2 + bay * i for i in range(nu + 1)]
        vs = [v0 + (v1 - v0 - nv * bay) / 2 + bay * j for j in range(nv + 1)]
        bw, bh = (0.5, 0.22) if key == 'pit' else (0.18, 0.06)
        for u in us:
            d.box((u, (v0 + v1) / 2, 0.05 + bh / 2), (bw, v1 - v0 - 0.4, bh), line)
        for v in vs:
            d.box(((u0 + u1) / 2, v, 0.05 + bh / 2), (u1 - u0 - 0.4, bw, bh), line)
        if key == 'pit':
            for u in us:
                for v in vs:
                    d.box((u, v, 0.05 + 0.7), (0.6, 0.6, 1.4), 'concrete')
        out.append(d)
    if G.get('crane'):
        out.append(_tower_crane(*G['crane']))
    # the site's prefab offices east of it: white panel walls on a blue foot band, a low grey roof, a band of windows to
    # each floor on the long sides (the vertical photos give their plans and the long one's two storeys).  The long one
    # as the 1996 photos from the south have it (서울연구원 51989 · 51996 · 52003, reference/고증/4.4 「조립식 사무실」):
    # cream panel walls, along its south side an open gallery to the upper floor under the roof's overhang, a railing
    # with the contractor's sign board on it, a straight stair up to it along the face
    for k, (u0, u1, v0, v1, z, h) in enumerate(G.get('sheds', [])):
        d = MeshBuilder('lm_gongwon_shed_%d' % k)
        d.xf = local_frame(G['o'][0], G['o'][1], G['rot'], z)
        cu, cv, L, W = (u0 + u1) / 2, (v0 + v1) / 2, u1 - u0, v1 - v0
        if k == 0 and h > 4.0:
            gw, zg = 1.3, 2.45                          # (the gallery's depth, its floor)
            d.box((cu, cv, h / 2 - 0.1), (L, W, h + 0.2), 'plaster_cream', skip=('bottom', 'top'))
            d.box((cu, cv - gw / 2, h + 0.06), (L + 0.3, W + gw + 0.3, 0.12), 'roof_metal')
            d.box((cu, v0 - gw / 2, zg), (L, gw, 0.14), 'metal_dark')
            for zr in (zg + 0.5, zg + 0.95):
                d.box((cu, v0 - gw + 0.03, zr), (L, 0.05, 0.05), 'paint_white')
            n = int(L / 2.6)
            for i in range(n + 1):
                d.box((u0 + L * i / n, v0 - gw + 0.05, h / 2), (0.08, 0.08, h), 'metal_dark')
            d.box((u0 + L * 0.72, v0 - gw - 0.02, zg + 0.55), (L * 0.3, 0.04, 0.8), 'paint_white')
            sa, sb = cu - 6.5, cu - 1.5                 # (the stair: up east along the gallery's outer edge, outside it)
            ns = 14
            for i in range(ns):
                us = sa + (sb - sa) * (i + 0.5) / ns
                d.box((us, v0 - gw - 0.55, zg * (i + 1) / ns - 0.04), ((sb - sa) / ns + 0.02, 1.0, 0.08), 'metal_dark')
            rod(d, (sa, v0 - gw - 1.05, 0.9), (sb, v0 - gw - 1.05, zg + 0.9), 0.03, 'paint_white', seg=4)
        else:
            d.box((cu, cv, 0.2), (L, W, 1.0), 'paint_blue', skip=('bottom', 'top'))
            d.box((cu, cv, 0.7 + (h - 0.7) / 2), (L, W, h - 0.7), 'paint_white', skip=('bottom', 'top'))
            d.box((cu, cv, h + 0.06), (L + 0.3, W + 0.3, 0.12), 'roof_metal')
        long_u = L >= W
        n = max(1, int((L if long_u else W) / 3.0))
        for fl in range(max(1, int(round(h / 2.6)))):
            zc = fl * 2.5 + 1.55
            if zc + 0.5 > h:
                break
            for i in range(n):
                t = ((i + 0.5) / n - 0.5) * (L if long_u else W)
                for sg in (-1, 1):
                    if long_u:
                        d.box((cu + t, cv + sg * (W / 2 + 0.02), zc), (1.5, 0.05, 0.9), 'glass')
                    else:
                        d.box((cu + sg * (L / 2 + 0.02), cv + t, zc), (0.05, 1.5, 0.9), 'glass')
        out.append(d)
    return out


# ============================================================================= 제1공학관 안뜰의 낮은 동과 서쪽 옹벽
def eng_hall():
    """The one-storey hall in 제1공학관's court and the retaining wall west of the court's lot (tools/eng97.py,
    reference/고증/3.8 「안뜰과 남쪽 땅」; the 1997-07-28 scans, the Kakao skyview of 2008 and 2010).  The scans give the
    roof: a flat roof 54 x 27 m behind a bright parapet, a raised strip (a monitor) along its middle, a small porch on
    the north side.  Its walls are an approximation: plain white, a band of high lights along the long sides (the
    monitor's too), a door in the porch.  The wall: concrete under a coping, 5 - 6 m over the lot, the upper ground
    behind it a deck over the grid's cells whose nodes went down to the lot's level (as the terraces' decks)."""
    G = CAMPUS.get('eng1_yard')
    if not G:
        return []
    u0, u1, v0, v1 = G['hall']
    top, roof = G['top'], G['top'] + G['roof']
    mb = MeshBuilder('lm_eng_hall')
    mb.xf = local_frame(G['o'][0], G['o'][1], G['ang'], G['base'])
    body = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    mb.prism(body, -1.5, roof, 'plaster_white', mat_top='roof_flat')
    t = 0.25                                     # the parapet: its coping bright in the scans
    for cu, cv, su, sv in (((u0 + u1) / 2, v0 + t / 2, u1 - u0, t), ((u0 + u1) / 2, v1 - t / 2, u1 - u0, t),
                           (u0 + t / 2, (v0 + v1) / 2, t, v1 - v0 - 2 * t), (u1 - t / 2, (v0 + v1) / 2, t, v1 - v0 - 2 * t)):
        mb.box((cu, cv, (roof + top) / 2), (su, sv, top - roof), 'plaster_white', skip=('bottom',))
    # a band of high lights along the long sides and the west end (not seen in the scans)
    zl0, zl1 = roof - 2.3, roof - 0.9
    n = int((u1 - u0 - 3.0) / 4.5)
    for k in range(n):
        uc = u0 + 1.5 + (k + 0.5) * (u1 - u0 - 3.0) / n
        for vf, sg in ((v0, -1), (v1, 1)):
            if sg > 0 and G['porch'][0] - 1.0 < uc < G['porch'][1] + 1.0:
                continue
            mb.box((uc, vf + sg * 0.02, (zl0 + zl1) / 2), (3.0, 0.06, zl1 - zl0), 'glass')
            mb.box((uc, vf + sg * 0.03, zl0 - 0.05), (3.2, 0.1, 0.1), 'frame_dark')
    for k in range(5):
        vc = v0 + 2.0 + (k + 0.5) * (v1 - v0 - 4.0) / 5
        mb.box((u0 - 0.02, vc, (zl0 + zl1) / 2), (0.06, 3.0, zl1 - zl0), 'glass')
    # the monitor along the roof's middle
    m0, m1, n0, n1, mh = G['monitor']
    mb.box(((m0 + m1) / 2, (n0 + n1) / 2, (roof + top + mh) / 2), (m1 - m0, n1 - n0, top + mh - roof), 'plaster_white',
           mats={'top': 'roof_flat'}, skip=('bottom',))
    for vf, sg in ((n0, -1), (n1, 1)):
        mb.box(((m0 + m1) / 2, vf + sg * 0.02, top + mh - 0.75), (m1 - m0 - 1.0, 0.06, 0.8), 'glass')
    # the porch on the north side, its door
    p0, p1, q0, q1, ph = G['porch']
    mb.box(((p0 + p1) / 2, (q0 + q1) / 2, ph / 2 - 0.25), (p1 - p0, q1 - q0, ph + 0.5), 'plaster_white', mats={'top': 'roof_flat'},
           skip=('bottom',))
    mb.box(((p0 + p1) / 2, q1 + 0.02, 1.25), (1.8, 0.06, 2.2), 'glass')
    mb.box(((p0 + p1) / 2, q1 + 0.03, 2.4), (2.0, 0.1, 0.12), 'frame_dark')
    out = [mb]
    # the retaining wall and the deck behind it (world coordinates).  Over the lot (its first three runs) the wall is a
    # storey's face under the upper ground in the school's photo of 1994 - 1995 (자료 R eng2.jpg, reference/고증/3.8
    # 「서쪽 옹벽의 세부」): white square tiles, a solid parapet under a pale coping, a row of windows (eng2_plaza below)
    P2 = CAMPUS.get('eng2_plaza') or {}
    tiled = set(P2.get('tile_runs', []))
    wl = MeshBuilder('lm_eng_wall')
    R = G.get('walls', [])
    _wall_joined(wl, R, 0.4, ['tile_white' if k in tiled else 'concrete' for k in range(len(R))], 'stone_trim')
    dk = G.get('deck')
    if dk:
        for f in dk['f']:
            q = [tuple(dk['v'][i]) for i in f]
            wl.face(q, 'terrain_drape')
            WALK_FACES.append(q)
        for ring in dk['rim']:                                   # a skirt under its rim, down past the lot's level
            for a, b in zip(ring, ring[1:]):
                q = [(a[0], a[1], a[2] - 7.0), (b[0], b[1], b[2] - 7.0), tuple(b), tuple(a)]
                wl.face(q, 'concrete')
                wl.face(q[::-1], 'concrete')
    # the bay in the wall at v 0: the planted strip's ground out to its coping (tools/eng97.py BAY)
    bay = G.get('bay')
    if bay:
        cx, cy = sum(p[0] for p in bay) / len(bay), sum(p[1] for p in bay) / len(bay)
        cz = sum(p[2] for p in bay) / len(bay)
        for a, b in zip(bay, bay[1:] + bay[:1]):
            q = [(cx, cy, cz + 0.03), (a[0], a[1], a[2] + 0.03), (b[0], b[1], b[2] + 0.03)]
            if (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0:
                q = q[::-1]
            wl.face(q, 'grass')
            WALK_FACES.append(q)
    # the terrace's long planter over the lot's wall south of 제3공학관 and the paved strip north of it (tools/eng97.py
    # PLANTER): its soil PLANTER_TOP over the deck, a low rim round it on the deck, a rim across it
    P = G.get('planter')
    if P:
        zt, zd = P['top'], P['deck']
        box = [tuple(p) for p in P['box']]
        if (box[1][0] - box[0][0]) * (box[2][1] - box[0][1]) - (box[1][1] - box[0][1]) * (box[2][0] - box[0][0]) < 0:
            box = box[::-1]
        q = [(x, y, zt) for x, y in box]
        wl.face(q, 'soil')
        WALK_FACES.append(q)
        for a, b in zip(box, box[1:] + box[:1]):
            wl.face([(a[0], a[1], zd - 6.0), (b[0], b[1], zd - 6.0), (b[0], b[1], zt + 0.08), (a[0], a[1], zt + 0.08)], 'stone_trim')
            wl.face([(a[0], a[1], zt + 0.08), (b[0], b[1], zt + 0.08), (b[0], b[1], zd - 6.0), (a[0], a[1], zd - 6.0)], 'stone_trim')
        (ax, ay), (bx, by) = P['cross']
        wl.box(((ax + bx) / 2, (ay + by) / 2, zt + 0.04), (math.hypot(bx - ax, by - ay), 0.25, 0.08), 'stone_trim',
               rotz=math.atan2(by - ay, bx - ax))
        st = [tuple(p) for p in P['strip']]
        if (st[1][0] - st[0][0]) * (st[2][1] - st[0][1]) - (st[1][1] - st[0][1]) * (st[2][0] - st[0][0]) < 0:
            st = st[::-1]
        q = [(x, y, zd + 0.03) for x, y in st]
        wl.face(q, 'pavers')
        WALK_FACES.append(q)
    out.append(wl)
    if P2:
        out += _eng2_plaza(P2)
    if CAMPUS.get('s3_slab'):
        out.append(_s3_slab(CAMPUS['s3_slab']))
    return out


def _ccw(q):
    """a plan outline counter-clockwise"""
    a = sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))
    return q if a > 0 else q[::-1]


def _s3_slab(S):
    """the concrete slab west of 제3공학관 in July 1997 (tools/west_ground.py slab, reference/고증/4.12.1): its top 2.6 m over the
    drive, a planted bed in a kerb on it along the hall.  Plain concrete: no source for its faces"""
    mb = MeshBuilder('lm_s3_slab')
    top, bed = _ccw([tuple(q) for q in S['top']['q']]), _ccw([tuple(q) for q in S['bed']['q']])
    z, zb = S['top']['z'], S['bed']['z']
    mb.prism(top, z - 4.5, z, 'concrete', mat_top='concrete')     # (ground() has the slab itself: a plate)
    mb.prism(bed, z - 0.1, zb, 'concrete', mat_top='stone_trim')
    cx, cy = sum(q[0] for q in bed) / 4, sum(q[1] for q in bed) / 4
    L = [math.hypot(bed[i][0] - bed[i - 1][0], bed[i][1] - bed[i - 1][1]) for i in (1, 2)]
    ex = [((bed[i][0] - bed[i - 1][0]) / l, (bed[i][1] - bed[i - 1][1]) / l) for i, l in zip((1, 2), L)]
    a, b = L[0] / 2 - 0.2, L[1] / 2 - 0.2                # (the soil inside a kerb 0.2 m wide)
    soil = [(cx + ex[0][0] * s * a + ex[1][0] * t * b, cy + ex[0][1] * s * a + ex[1][1] * t * b, zb + 0.02)
            for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    mb.face(soil, 'grass')
    WALK_FACES.append([(x, y, z) for x, y in top])
    WALK_FACES.append([(x, y, zb) for x, y in bed])
    return mb


def strut(mb, a, b, w, mat, out=None):
    """a thin bar from a to b as two crossed strips (seen from any side); out: the way its first strip faces"""
    a, b = Vector(a), Vector(b)
    t = (b - a).normalized()
    u = t.cross(Vector(out) if out is not None else Vector((0, 0, 1)))
    u = u.normalized() if u.length > 1e-3 else Vector((1, 0, 0))
    v = u.cross(t)
    u, v = u * w / 2, v * w / 2
    mb.quad(tuple(a + u + v), tuple(b + u + v), tuple(b - u + v), tuple(a - u + v), mat)
    mb.quad(tuple(a - v), tuple(b - v), tuple(b + u + v), tuple(a + u + v), mat)
    mb.quad(tuple(b - v), tuple(a - v), tuple(a - u + v), tuple(b - u + v), mat)


def geodesic(mb, c, r, h, glass, frame, freq=4, w=0.06):
    """a geodesic dome (an icosahedron's upper half, each face cut in freq x freq) round the centre c of its foot: r its
    radius, h its height; the glass and a net of bars along every edge"""
    g = (1 + math.sqrt(5)) / 2
    V = [Vector(p).normalized() for p in ((-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g),
                                          (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1))]
    F = [(i, j, k) for i in range(12) for j in range(i + 1, 12) for k in range(j + 1, 12)
         if max((V[i] - V[j]).length, (V[j] - V[k]).length, (V[i] - V[k]).length) < 1.2]
    Q = V[0].rotation_difference(Vector((0, 0, 1)))         # (a corner at the top: the cut at the foot is then level)
    V = [Q @ v for v in V]
    P = lambda v: Vector((c[0] + r * v.x, c[1] + r * v.y, c[2] + h * v.z))
    edges = {}
    for i, j, k in F:
        q = lambda a, b: (V[i] * (freq - a - b) + V[j] * a + V[k] * b).normalized()
        tri = [(q(a, b), q(a + 1, b), q(a, b + 1)) for a in range(freq) for b in range(freq - a)] + \
            [(q(a + 1, b), q(a + 1, b + 1), q(a, b + 1)) for a in range(freq) for b in range(freq - a - 1)]
        for T in tri:
            if min(v.z for v in T) < -1e-4:
                continue
            m = (T[0] + T[1] + T[2]) / 3
            if (T[1] - T[0]).cross(T[2] - T[0]).dot(m) < 0:
                T = T[::-1]
            mb.face([tuple(P(v)) for v in T], glass)
            for a, b in zip(T, T[1:] + T[:1]):
                key = tuple(sorted(tuple(round(x, 3) + 0.0 for x in v) for v in (a, b)))
                edges[key] = (a, b)
    for a, b in edges.values():
        strut(mb, P(a), P(b), w, frame, out=(a + b) / 2)


def _eng2_plaza(P):
    """제2 · 제3공학관 사이 in 1997 (tools/eng97.py plaza_parts, reference/고증/3.8 「제2 · 제3공학관 사이」): the 1997 scans
    and the school's photo of 1994 - 1995 (자료 R eng2.jpg) on the paved deck: a glass dome on a low white curb in the
    middle of its ring-paved west part, a white planter with low glass pyramids in it on its east part, the flight down east
    to the upper ground behind the wall; the one-storey bridge from 제2공학관's east end over the lane to the north block;
    the windows in the wall over the lot.  World coordinates, heights on the working datum"""
    mb = MeshBuilder('lm_eng2_plaza')
    x, y, r, z0, zt = P['dome']
    curb = 0.45
    mb.cylinder((x, y), r + 0.3, z0 - 0.3, z0 + curb, 'tile_white', seg=24)
    # a geodesic dome, as the photo shows it: grey see-through glass in a close net of pale triangles (no room behind it:
    # `glass` and `glass_green` paint one behind every pane, which put bookcases and classrooms into the dome)
    geodesic(mb, (x, y, z0 + curb), r, zt - z0 - curb, 'glass_car', 'frame_white')
    mb.face([(x + r * math.cos(2 * math.pi * k / 20), y + r * math.sin(2 * math.pi * k / 20), z0 + curb + 0.02) for k in range(20)], 'plaster_grey')
    py = P['pyramid']
    rim, gl, zp, zr = _ccw([tuple(q) for q in py['rim']]), _ccw([tuple(q) for q in py['glass']]), py['z'], py['top']
    for a, b in zip(rim, rim[1:] + rim[:1]):            # (the planter's white sides, its top a bed of shrubs)
        mb.quad((a[0], a[1], zp - 0.3), (b[0], b[1], zp - 0.3), (b[0], b[1], zr), (a[0], a[1], zr), 'tile_white')
    mb.face([(q[0], q[1], zr - 0.05) for q in rim], 'grass')
    for a, b in zip(gl, gl[1:] + gl[:1]):
        mb.quad((a[0], a[1], zr - 0.05), (b[0], b[1], zr - 0.05), (b[0], b[1], zr + 0.25), (a[0], a[1], zr + 0.25), 'frame_white')
    # (the photo: a row of four low peaks; the scans: a grid in the glass.  Two rows of four)
    (o_, a_, _, b_), (nu, nv), zb = gl, (4, 2), zr + 0.25
    if math.dist(o_, a_) < math.dist(o_, b_):
        nu, nv = nv, nu
    G = lambda i, j, z: (o_[0] + (a_[0] - o_[0]) * i / nu + (b_[0] - o_[0]) * j / nv, o_[1] + (a_[1] - o_[1]) * i / nu + (b_[1] - o_[1]) * j / nv, z)
    mb.face([(q[0], q[1], zr) for q in gl], 'plaster_grey')
    for i in range(nu):
        for j in range(nv):
            q, top_ = [G(i, j, zb), G(i + 1, j, zb), G(i + 1, j + 1, zb), G(i, j + 1, zb)], G(i + 0.5, j + 0.5, zb + 0.8)
            for a, b in zip(q, q[1:] + q[:1]):
                mb.face([a, b, top_], 'glass_car')
                strut(mb, a, top_, 0.05, 'frame_white')
                strut(mb, a, b, 0.05, 'frame_white')
    # the flight: a granite block to each tread; walked on as one ramp through the nosings (flat faces per tread keep
    # the feet under the next riser, whose back the wall rays hit), from the plaza's edge to the upper ground
    trs = P['flight']['treads']
    zfoot = trs[-1]['z'] - 0.6
    for t in trs:
        q = _ccw([tuple(c) for c in t['q']])
        mb.prism(q, zfoot, t['z'], 'stone_granite', mat_top='stone_granite')
    rise = trs[0]['z'] - trs[1]['z']
    h0, h1, f1, f0 = trs[0]['q'][0], trs[0]['q'][3], trs[-1]['q'][2], trs[-1]['q'][1]
    zh, zf = trs[0]['z'] + rise + 0.02, trs[-1]['z'] + 0.02
    ramp = [(h0[0], h0[1], zh), (f0[0], f0[1], zf), (f1[0], f1[1], zf), (h1[0], h1[1], zh)]
    if (ramp[1][0] - ramp[0][0]) * (ramp[2][1] - ramp[0][1]) - (ramp[1][1] - ramp[0][1]) * (ramp[2][0] - ramp[0][0]) < 0:
        ramp = ramp[::-1]
    WALK_FACES.append(ramp)
    # the bridge: a covered passage, its windows open through from side to side (the photo: squares of glass 1.35 m high with
    # the far side's seen through them, 0.75 m under the roof, a deep plain wall under them)
    br = P['bridge']
    q, b0, b1 = _ccw([tuple(c) for c in br['q']]), br['z0'], br['z1']
    zs, zh, fl, th = b1 - 2.1, b1 - 0.75, b0 + 0.9, 0.2
    mb.face([(p[0], p[1], b1) for p in q], 'roof_flat')
    mb.face([(p[0], p[1], b0) for p in q[::-1]], 'concrete')
    inn = MeshBuilder('lm_eng2_bridge')                 # (the passage inside: blender/bake.py OPEN_MIN)
    inn.face([(p[0], p[1], fl) for p in q], 'concrete')
    inn.face([(p[0], p[1], b1 - 0.3) for p in q[::-1]], 'plaster_white')
    for a, b in zip(q, q[1:] + q[:1]):
        L = math.dist(a, b)
        dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        Pb = lambda s, z, d=0.0: (a[0] + dx * s + dy * d, a[1] + dy * s - dx * d, z)
        if L < 8.0:                                     # (the short ends stand against the two halls)
            flat_wall(mb, Pb, 0.0, L, b0, b1, 'tile_white')
            continue
        n = int(L / 2.2)
        w = L / n
        H = [(w * (i + 0.15), w * (i + 0.85), zs, zh) for i in range(n)]
        wall_holes(mb, Pb, 0.0, L, b0, b1, 'tile_white', H)
        wall_holes(inn, lambda s, z, d=0.0: Pb(L - s, z, d - th), 0.0, L, fl, b1 - 0.3, 'plaster_white', [(L - h[1], L - h[0], zs, zh) for h in H])
        for s0, s1, _, _ in H:
            mb.quad(Pb(s0, zs), Pb(s0, zs, -th), Pb(s1, zs, -th), Pb(s1, zs), 'stone_trim')
            mb.quad(Pb(s1, zh), Pb(s1, zh, -th), Pb(s0, zh, -th), Pb(s0, zh), 'tile_white')
            mb.quad(Pb(s0, zh), Pb(s0, zh, -th), Pb(s0, zs, -th), Pb(s0, zs), 'tile_white')
            mb.quad(Pb(s1, zs), Pb(s1, zs, -th), Pb(s1, zh, -th), Pb(s1, zh), 'tile_white')
            flat_wall(mb, Pb, s0, s1, zs, zh, 'glass_door', d=-0.1)
            for sa, za, sb, zb in ((s0, zs + 0.03, s1, zs + 0.03), (s0, zh - 0.03, s1, zh - 0.03), ((s0 + s1) / 2, zs, (s0 + s1) / 2, zh)):
                bar(mb, Pb, sa, za, sb, zb, 0.06, -0.1, -0.05, 'frame_dark')
    # the windows in the wall over the lot (and the glazed door under the bay), from the lot's ground at their foot
    for w in P.get('wall_windows', []):
        (ax, ay), (bx, by) = w['a'], w['b']
        L = math.hypot(bx - ax, by - ay)
        nx, ny = (by - ay) / L, -(bx - ax) / L          # (out of the wall, over the lot)
        g = min(ground(ax + nx * 1.2, ay + ny * 1.2), ground(bx + nx * 1.2, by + ny * 1.2))
        z0w, z1w = (g + 0.05, g + 2.6) if w['door'] else (g + 0.7, g + 3.5)
        e = 0.03
        A, B = (ax + nx * e, ay + ny * e), (bx + nx * e, by + ny * e)
        mb.quad((A[0], A[1], z0w), (B[0], B[1], z0w), (B[0], B[1], z1w), (A[0], A[1], z1w), 'glass')
        for s in (0.0, 0.5, 1.0):                       # (the frame: the jambs and a mullion, the head)
            px, py_ = A[0] + (B[0] - A[0]) * s + nx * 0.03, A[1] + (B[1] - A[1]) * s + ny * 0.03
            mb.box((px, py_, (z0w + z1w) / 2), (0.08, 0.08, z1w - z0w), 'frame_dark', rotz=math.atan2(by - ay, bx - ax))
        mb.box(((A[0] + B[0]) / 2 + nx * 0.03, (A[1] + B[1]) / 2 + ny * 0.03, z1w), (L + 0.08, 0.08, 0.1), 'frame_dark',
               rotz=math.atan2(by - ay, bx - ax))
    return [mb, inn]
