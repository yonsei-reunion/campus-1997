"""바지와 신발"""
import math

from mathutils import Vector

from .kit import _hull, _lerp_at, _rows, _skin_verts, _smooth


# ---------- 1997 cut: wide trousers ----------
# The packs' trousers are tights (the women's) or narrow tubes (the men's).  Scaled up about each leg's centre line
# they were wide enough for 1997 but hung from nothing: the waistband and the seat kept the pack's width, and the
# thighs under them stood out 3 - 5 cm a side further than the hips.  Cloth hangs from the widest place down, so the
# trousers are cut by their four outlines - outside, inside (below the crotch), front, back - each the body's own
# outline pulled tight (`hang`: 1 a taut string over the hips, the seat and the knee, 0 the body) plus an ease given at
# the waist, the hip joints, the crotch, the knee and the hem.  A cross-section of a leg (of the hips, above the
# crotch) is fitted between the four.  The outside falls nearly straight from the hips; the legs narrow to the knee
# and the hem on their inside, so the two read apart.  Done on the built rest pose (after BUILD has moved the legs).
# Lengths in the source's units (x 0.93 men, 0.90 women in the game):
#   waist, hip: ease of the outside at the top, and from the hip joints down to the crotch
#   seat, front: ease of the back and the front from the hip joints down to the crotch
#   knee, hem: half the width and half the depth of a leg there;  fwd: the hem pushed forward by the shoe
#   floor, rise: how high the hem ends over the ground at the back, and how much higher at the front (it rests on the
#   shoe there): the leg is drawn out from the knee down
# The cuts, by rig: `regular` the jeans and cotton trousers, `slacks` a suit's, and `wide` the wide jeans of 1997
# (reference/고증 4.11: 긴 일자바지, 힙합바지): wide all the way down, a hem as wide as the
# shoe is long that covers the ankle and all of the shoe but its toes and nearly sweeps the ground behind the heel.
# Who wears the wide ones: PEOPLE's `cut` (about half the students).
# Women's dress trousers of 1995 - 97 (reference/고증 4.11 「여자의 바지와 구두」): `straight` falls straight to the
# shoe and rests on its instep (no ankle shows); `tong` (통바지) is wide from the hip down, its hem wider than the
# shoe is long, and so long that it hides a platform's heel: behind it nearly sweeps the ground, in front it lies on
# the toe box (`rise`: the box is as high as that).
CUTS = {
    'umc': {
        'regular': dict(waist=.0, hip=.014, seat=.012, front=.008, knee=(.078, .084), hem=(.076, .092), fwd=.012, hang=.85,
                        floor=.092, rise=.0),
        'wide': dict(waist=.0, hip=.020, seat=.018, front=.012, knee=(.094, .100), hem=(.100, .112), fwd=.020, hang=.9,
                     floor=.030, rise=.046),
        'slacks': dict(waist=.0, hip=.008, seat=.008, front=.006, knee=(.066, .074), hem=(.060, .076), fwd=.008, hang=.8,
                       floor=.110, rise=.0),
    },
    'women': {
        'regular': dict(waist=-.003, hip=.006, seat=.008, front=.006, knee=(.076, .080), hem=(.076, .088), fwd=.010, hang=.85,
                        floor=.105, rise=.0),
        'wide': dict(waist=-.003, hip=.010, seat=.012, front=.008, knee=(.088, .094), hem=(.096, .106), fwd=.016, hang=.9,
                     floor=.028, rise=.040),
        'slacks': dict(waist=-.003, hip=.004, seat=.006, front=.005, knee=(.066, .072), hem=(.062, .078), fwd=.008, hang=.75,
                       floor=.113, rise=.0),
        'straight': dict(waist=-.003, hip=.006, seat=.008, front=.006, knee=(.078, .084), hem=(.080, .092), fwd=.012, hang=.85,
                         floor=.052, rise=.036),
        'tong': dict(waist=-.003, hip=.008, seat=.010, front=.007, knee=(.088, .096), hem=(.100, .118), fwd=.022, hang=.9,
                     floor=.014, rise=.100),
    },
}
TROUSERS = {'Casual_2': 'regular', 'Casual': 'regular', 'Suit': 'slacks'}       # by the outfit of the legs
APART = 0.008                 # half the space between the hems of wide legs (their middles move out for it)
LEG = '_LEG'                  # the vertex attribute of a trouser leg's own coordinates (see cut_trousers)
LEG_TOP = 1.25                # the attribute's height runs 0 (hem) .5 (knee) 1 (hip joint) 1.2 (waistband), kept / LEG_TOP
GAP = 0.004                   # half the space between the legs at the crotch


def cut_trousers(ob, arm, C):
    """Give the trousers of `ob` (the legs of a built person, in the rest pose) the cut C (one of CUTS), and every
    vertex of theirs its place on the leg in the attribute LEG: which way it faces round the leg (x: 1 the front, -1
    the back; y: 1 the outside, -1 the inside, a unit vector), its height (LEG_TOP) and 1, each as 0..1.  The game
    draws the denim's wash, the seams, the pockets and the hem by these (web/src/characters.js)."""
    import bmesh
    me, mw = ob.data, ob.matrix_world.copy()
    inv = mw.inverted()
    # Long triangles from the calf to the shoe give the hem the outline of a pipe. Cut across the original
    # leg first, so the new rows follow the slope over the instep when the hem is lowered.
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.transform(mw)
    bottom = min(v.co.z for v in bm.verts)
    knee = (arm.matrix_world @ arm.data.bones['LowerLeg.L'].head_local).z
    _rows(bm, Vector((0, 0, 1)), [bottom + (knee - bottom) * t for t in (.10, .185, .28, .40)])
    bm.transform(inv)
    bm.to_mesh(me)
    bm.free()
    skin = _skin_verts(me)
    co = {v.index: mw @ v.co for v in me.vertices if v.index not in skin}
    names = {g.index: g.name for g in ob.vertex_groups}
    side = {}
    for v in me.vertices:
        if v.index not in co:
            continue
        d = sum((1 if names[g.group].endswith('L') else -1) * g.weight for g in v.groups
                if names.get(g.group, '').startswith(('UpperLeg.', 'LowerLeg.', 'Foot.')))
        x = co[v.index].x
        side[v.index] = (1 if d > 0 else -1) if abs(d) > .2 else 0 if abs(x) < .02 else 1 if x > 0 else -1
    zb, zt = min(c.z for c in co.values()), max(c.z for c in co.values())
    H = zt - zb
    dz = 0.01
    n = int(math.ceil(H / dz)) + 1
    zs = [zb + j * dz for j in range(n)]
    # the cross-sections of either side: [inside, outside, front, back] (x from the middle outward)
    ext = {k: [[9.0, -9.0, 9.0, -9.0] for _ in zs] for k in (1, -1)}
    for e in me.edges:
        a, b = e.vertices
        if a not in co or b not in co:
            continue
        pa, pb = co[a], co[b]
        lo, hi = min(pa.z, pb.z), max(pa.z, pb.z)
        for j in range(max(0, int(math.ceil((lo - zb) / dz))), min(n - 1, int(math.floor((hi - zb) / dz))) + 1):
            t = 0.5 if hi - lo < 1e-9 else (zs[j] - pa.z) / (pb.z - pa.z)
            x, y = pa.x + (pb.x - pa.x) * t, pa.y + (pb.y - pa.y) * t
            for k in (1, -1):
                if side[a] != -k and side[b] != -k:
                    E = ext[k][j]
                    E[0] = min(E[0], x * k); E[1] = max(E[1], x * k); E[2] = min(E[2], y); E[3] = max(E[3], y)
    src = []
    for q in range(4):                              # (the two sides alike; a height nothing crosses takes its neighbour's)
        whole = lambda E: E[1] - E[0] > .04 and E[3] - E[2] > .05          # (not the tip of a slanting waistband or hem)
        col = [(ext[1][j][q] + ext[-1][j][q]) / 2 if whole(ext[1][j]) and whole(ext[-1][j]) else None for j in range(n)]
        for j in range(1, n):
            col[j] = col[j - 1] if col[j] is None else col[j]
        for j in range(n - 2, -1, -1):
            col[j] = col[j + 1] if col[j] is None else col[j]
        src.append(col)
    xi, xo, yf, yb = src
    bone = lambda name: (arm.matrix_world @ arm.data.bones[name].head_local)
    z_knee, z_hip = bone('LowerLeg.L').z, bone('UpperLeg.L').z
    mid = [co[i].z for i in co if side[i] == 0]
    z_c = min(mid) if mid else min(max(co[a].z, co[b].z) for a, b in (e.vertices for e in me.edges)
                                  if a in co and b in co and side[a] * side[b] < 0)
    z_c = min(z_c, z_hip - 0.04)
    at = lambda z: (z - zb) / dz
    jc = int(at(z_c))
    k = C['hang']
    mix = lambda a, h: [u + (w - u) * k for u, w in zip(a, h)]
    Mo, Mf, Mb = mix(xo, _hull(xo, 1)), mix(yf, _hull(yf, -1)), mix(yb, _hull(yb, 1))
    Mi = mix(xi[:jc + 1], _hull(xi[:jc + 1], -1)) + xi[jc + 1:]
    z_h = zb + 0.02                                  # the hem: about the ankle's own middle
    cx, cy = (_lerp_at(xi, at(z_h)) + _lerp_at(xo, at(z_h))) / 2, (_lerp_at(yf, at(z_h)) + _lerp_at(yb, at(z_h))) / 2 - C['fwd']
    cx = max(cx, C['hem'][0] + APART)
    # the waistband (its top 4 cm) keeps the pack's fit, `waist` wider: a top hangs over it or is tucked into it
    z_band = max(z_hip + 0.01, zt - 0.04)
    levels = [zb, z_knee, z_c, z_hip, z_band, zt]
    M = lambda line, z: _lerp_at(line, at(z))
    To = {zt: M(xo, zt) + C['waist'], z_band: M(xo, z_band) + C['waist'], z_hip: M(Mo, z_hip) + C['hip'], z_c: M(Mo, z_c) + C['hip'],
          zb: cx + C['hem'][0]}
    To[z_knee] = To[zb] + (To[z_c] - To[zb]) * (z_knee - zb) / (z_c - zb)
    Ti = {zt: M(Mi, zt), z_band: M(Mi, z_band), z_hip: M(Mi, z_hip), z_c: GAP, z_knee: To[z_knee] - 2 * C['knee'][0],
          zb: cx - C['hem'][0]}
    Tf = {zt: M(yf, zt) - C['waist'], z_band: M(yf, z_band) - C['waist'], z_hip: M(Mf, z_hip) - C['front'],
          z_c: M(Mf, z_c) - C['front'], z_knee: M(Mf, z_knee) - .008, zb: cy - C['hem'][1]}
    Tb = {zt: M(yb, zt) + C['waist'], z_band: M(yb, z_band) + C['waist'], z_hip: M(Mb, z_hip) + C['seat'],
          z_c: M(Mb, z_c) + C['seat'], z_knee: Tf[z_knee] + 2 * C['knee'][1], zb: cy + C['hem'][1]}

    def line(Mline, T):
        off = [T[z] - M(Mline, z) for z in levels]
        out = []
        for j, z in enumerate(zs):
            s = next((q for q in range(len(levels) - 1) if z <= levels[q + 1]), len(levels) - 2)
            t = max(0.0, min(1.0, (z - levels[s]) / (levels[s + 1] - levels[s])))
            out.append(Mline[j] + off[s] + (off[s + 1] - off[s]) * t)
        for _ in range(2):                           # (the corners at the levels rounded: 2 cm either way)
            out = [sum(out[max(0, min(n - 1, j + d))] for d in (-2, -1, 0, 1, 2)) / 5 for j in range(n)]
        return out
    Xo, Xi, Yf, Yb = line(Mo, To), line(Mi, Ti), line(Mf, Tf), line(Mb, Tb)
    Xi = [max(GAP, v) if j <= jc + 3 else v for j, v in enumerate(Xi)]
    Xi[:jc] = [max(GAP, min(v, Xo[j] - .04)) for j, v in enumerate(Xi[:jc])]
    att = me.attributes.get(LEG) or me.attributes.new(LEG, 'FLOAT_VECTOR', 'POINT')
    legs = [(0.0, 0.0, 0.0)] * len(me.vertices)
    for i, c in co.items():
        f = at(c.z)
        s = side[i] or (1 if c.x >= 0 else -1)
        a_i, a_o, a_f, a_b = (_lerp_at(q, f) for q in src)
        b_i, b_o, b_f, b_b = (_lerp_at(q, f) for q in (Xi, Xo, Yf, Yb))
        w = 0.0 if side[i] == 0 else 1 - _smooth(z_c - .03, z_c + .03, c.z)        # 1 a leg, 0 the hips
        xs = c.x * s
        leg = b_i + (xs - a_i) * (b_o - b_i) / max(a_o - a_i, 1e-4)
        hips = xs * b_o / max(a_o, 1e-4)
        xs = hips + (leg - hips) * w
        lo = b_i * w                                  # (the hips: from the middle)
        u = (xs - lo) / max(b_o - lo, 1e-4) * 2 - 1
        y = b_f + (c.y - a_f) * (b_b - b_f) / max(a_b - a_f, 1e-4)
        d = (y - b_f) / max(b_b - b_f, 1e-4) * 2 - 1
        r = math.hypot(u, d) or 1.0
        v = (0.5 * (c.z - zb) / (z_knee - zb) if c.z < z_knee else 0.5 + 0.5 * (c.z - z_knee) / (z_hip - z_knee) if c.z < z_hip
             else 1 + 0.2 * (c.z - z_hip) / max(zt - z_hip, 1e-4))
        legs[i] = (0.5 - 0.5 * d / r, 0.5 + 0.5 * u / r, v / LEG_TOP)
        c.x, c.y = xs * s, y
        if c.z < z_knee:                              # the leg drawn out from the knee to where its hem ends
            end = C['floor'] + C['rise'] * _smooth(0.0, 1.0, -d)
            c.z = z_knee - (z_knee - c.z) * (z_knee - end) / (z_knee - zb)
            # The cloth buckles above the shoe, more on long, wide cuts. Two slanting ridges meet at the side
            # seam. Keep the edge itself, and the clearance between the legs, where the pattern put them.
            if v < .26:
                h = v + .012 * s * u
                fold = (math.exp(-((h - .055 - .014 * d) / .031) ** 2)
                        - .60 * math.exp(-((h - .095) / .024) ** 2)
                        + .68 * math.exp(-((h - .139 + .025 * d) / .038) ** 2))
                ease = .003 + .008 * _smooth(.060, .098, C['hem'][0])
                dr = ease * fold * _smooth(.008, .045, v) * _smooth(-1, -.35, u)
                c.x += s * u * dr
                c.y += d * dr
    for v in me.vertices:
        if v.index in co:
            v.co = inv @ co[v.index]
    att.data.foreach_set('vector', [x for q in legs for x in q])
    me.update()


# ---------- 1997 shoes: platforms under long trousers ----------
# 통굽 (reference/고증 4.11): thick-soled shoes under wide trousers cut so long that they hide the heel, the toe and
# the sole under it showing.  The women's Punk outfit has such a sole, under a boot to the knee: the shaft is cut off
# `shaft` over the ground (what is left is inside the trouser leg: bent, the knee pushed the shaft's rim through the
# cloth), and the toe box over the sole (`sole`: its top) is made lower (`toe` of its height; all of that in front of
# y `box`[0], none of it from `box`[1] back, where the foot goes in).  Lengths in the source's units.  Who wears them:
# PEOPLE's `platform`.
PLATFORM = dict(shaft=0.26, sole=0.066, toe=0.72, box=(-0.135, -0.105))


def platform_shoes(ob, P=PLATFORM):
    import bmesh
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    high = [f for f in bm.faces if min((mw @ v.co).z for v in f.verts) > P['shaft']]
    bmesh.ops.delete(bm, geom=high, context='FACES')
    for v in bm.verts:
        c = mw @ v.co
        if c.z > P['sole']:
            k = 1 - (1 - P['toe']) * (1 - _smooth(P['box'][0], P['box'][1], c.y))
            c.z = P['sole'] + (c.z - P['sole']) * k
            v.co = inv @ c
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


# ---------- shoes: how high they stand a person ----------
# Every person of a rig stands on the same bones, the foot's joint (the sole of the bare foot) 2.1 cm over the
# ground whatever the shoe (the packs' shoes 1.9 - 2.8 cm under it: the women's trainers 0.8 cm into the ground): a
# platform's wearer was no taller than one in flats, the foot inside the sole.  SOLE: what
# is under the heel of the foot in each one's shoes (m; trainers 2.5 cm, canvas shoes 2, a man's dress shoes 3, flats
# 1, a woman's office shoes 3.5, loafers 3, the platforms 6: 고증 4.13.7).  The shoe is made to that, downward
# from the foot (lift_shoes): its bottom comes to lie `lift` under the model's ground, and the game stands the model
# that much higher (the armature's `lift`: web/src/characters.js Cast.make).  The trousers' hems go down as far.
SOLE = {'p01': .025, 'p02': .020, 'p03': .020, 'p04': .025, 'p05': .025, 'p06': .030, 'p07': .030, 'p08': .030, 'p16': .025,
        'p09': .025, 'p10': .060, 'p11': .010, 'p12': .025, 'p13': .025, 'p14': .035, 'p15': .025, 'p17': .030}


def lift_shoes(ob, arm, sole, whole=False):
    """The shoes of the part `ob` made `sole` high under the foot (the source's units): what lies under the foot's
    joint is drawn out (or in) from there, the bottom to `sole` under it.  `whole` (the platforms, whose sole the pack
    drew up round the foot, its top 5.9 cm over the ground): the whole shoe goes down, less up the shaft inside the
    trouser leg.  Returns how far under the model's ground the bottom lies now."""
    zs = (arm.matrix_world @ arm.data.bones['Foot.L'].head_local).z
    mw = ob.matrix_world.copy()
    inv = mw.inverted()
    co = [mw @ v.co for v in ob.data.vertices]
    z0 = min(c.z for c in co)
    k = sole / (zs - z0)
    for v, c in zip(ob.data.vertices, co):
        if whole:
            c.z -= (z0 - (zs - sole)) * (1 - _smooth(0.12, 0.24, c.z))
        elif c.z < zs:
            c.z = zs - (zs - c.z) * k
        v.co = inv @ c
    ob.data.update()
    return sole - zs
