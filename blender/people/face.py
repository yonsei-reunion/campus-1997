"""얼굴: 이마 · 광대 · 턱 · 목 밑의 면, 코, 귀, 얼굴의 고운 면"""
import math

import bpy
from mathutils import Vector

import ears as ears_mod
import faces
from faces import FACE
import faces as faces_mod             # (the module, inside functions that have a list of faces)
from .kit import _bbox, _smooth, colour_material


# the nose: the pack's is a wedge stuck on the face, which the easing of the face (head_clean, head_soften) left
# standing up to a centimetre off it.  It is taken away and one sheet is let into the skin instead (head_nose): from
# between the brows down the bridge, over a round tip and under it back to the lip, with a wing either side.
# Of a face, what its line from the side is made of: nose (how far the tip stands off the face, of NOSE_TIP), bridge
# (how much of that is left between the eyes), nose_curve (the bridge between them: 1 straight, less: a scooped one
# with the tip standing out, and only a little; never more: a bridge that is high half way down made the nose a lump), tip_up (how
# steeply the underside rises from the lip to the tip, about NOSE_TILT: more is a turned-up tip that shows its
# underside, less a drooping one), nose_up (the tip higher still, m), nose_foot (the nose's foot higher, m: a
# shorter nose; the mouth's sheet and the shade under the nose follow, faces.py), tip_round (how blunt the tip is, the radius
# of its round: more is a round one, less a fine one).  From the front: nose_w (the wings' width, a scale), wing (how full they are)
NOSE = dict(nose=0.92, bridge=0.21, nose_curve=1.0, tip_up=1.0, tip_round=1.0, wing=1.0)
# The line of a Korean nose from the side, as measured on a thousand people in their twenties (Bae et al. 2009:
# reference/고증 4.9.3): the forehead and the bridge meet at 135 (men) to 140 degrees (women) in a hollow between the
# eyes, the bridge leaves the face's plane at 30 degrees, the underside meets the lip at 95, the tip stands 17 mm
# off its foot.  The packs' heads have a child's face: the forehead out, everything under the eyes drawn back, the
# chin most of all; a bridge laid on that stood nearly upright against the face (7 to 9 degrees off it), one line
# with the forehead, and the underside had to climb to the tip.  So
#   - the face under the eyes is brought forward (head_profile, FACE_FWD: in depth only, most at the nose's foot and
#     from there down to the chin),
#   - the bridge between the eyes is low (NOSE_RADIX of a person's `bridge`) and ends a little over the eye line
#     (NOSE_ROOT): the hollow,
#   - the underside leaves the lip nearly level (NOSE_TILT) and the tip is a round lying on it (NOSE_BALL), which
#     the bridge leaves as a straight line (nose_shape).
FACE_FWD = {'umc': 0.0075, 'women': 0.0095}       # how far the face comes forward at the nose's foot (a face's `fwd`)
FACE_EYE = 0.010           # the face stays as it is down to this far under the eye line
FACE_SIDE = (0.018, 0.062)                         # all of it within so far of the middle, none of it from there
FACE_DEEP = (0.030, 0.070)                         # and so far behind the upper lip (the throat, the jaw's corners)
# The mouth against the nose's foot.  On the packs' faces the skin under the nose leans back down to the lip (the
# women's by 10 degrees: with an underside that rises 8 to 12 the two met at 112, the men's at 103; measured on
# Koreans in their twenties they meet at 96).  LIP_FWD: the mouth comes forward of the nose's foot, evenly from
# nothing at the foot down to the upper lip's edge (so the skin there leans forward a little, as on a face), all of
# it on both lips, and away again under the lower lip over LIP_UNDER (the hollow over the chin is the deeper for
# it); all of it within LIP_SIDE[0] of the middle, none of it from LIP_SIDE[1] (a face's `lip_fwd`)
LIP_FWD = {'umc': 0.0, 'women': 0.0055}
LIP_UNDER = 0.012
LIP_SIDE = (0.012, 0.046)
# The jaw (reference/고증 4.9.4).  The packs' lower face is a bowl: from the cheeks it narrows evenly to a small round
# chin (at the height of the jaw's corners 0.77 of the width over the cheekbones on the men, 0.73 on the women; a
# grown face keeps about 0.8 and more: a rough figure of the human build, no survey was found), and it runs into the
# neck without an edge: no corner under the ear, the chin 3 mm behind the lips, the skin under it falling away to the
# throat.  head_jaw draws the jaw's lower edge as a line seen from the side: from under the chin back to the corner
# (`rise` over the chin's foot, `back` of the ears' front edge), from there up to the ear (`ramus` degrees off
# level).  What lies on that line and just over it is made wider (`wide`: most at the corner, nothing at the chin or
# over the cheekbones), so that from the front the outline has a corner and the jaw stands off the neck; the chin
# comes forward (`chin`) and is a little broader (`square`), and the skin behind it under the jaw is lifted
# (`under`).  A face's own `gonial` and `chin_out` scale `wide` and `chin`, its `chin_wide` is added to `square`.
JAW = {'umc': dict(rise=0.024, back=0.004, ramus=72, wide=0.085, chin=0.005, square=0.10, under=0.005),
       'women': dict(rise=0.028, back=0.004, ramus=72, wide=0.06, chin=0.0060, square=0.0, under=0.004)}
# The cheekbones (reference/고증 4.9.10).  The packs' head is a doll's: widest at the temples, and from there the
# face narrows evenly down to the jaw, in faces 17 mm across.  Turned half way to the side, the far cheek's outline was
# one straight line from the brow to the jaw.  On a grown face the outline comes in beside the eye (the temple, over
# the cheekbone's arch), stands out again under it (the cheekbone: most about 2 cm under the eye line) and falls in
# toward the mouth's corner.  head_cheek: the side of the face from beside the nose back to the ears' front is cut
# finer (`cuts`), then moved straight away from an upright axis through the ears' front edge (`a`: degrees round it,
# 0 the front, 90 the ear; nothing moves at the ear: it stands where it stood), each by its place:
#   out     the cheekbone: most `at` under the eye line, dying away over `up` above and `down` below (bells)
#   temple  the hollow beside the eye: most `t_at` over the eye line, over `t_down` below and `t_up` above
#   under   the cheek under the bone, at the height of the mouth's corner (`u_at` under the nose's foot, over `u_h`)
#   plump   full cheeks: out again from under the bone down to the jaw's edge (`p_at` under the nose's foot, over
#           `p_up` above and `p_down` below), and nearly back to the ear: the outline from the cheekbone to the chin
#           is a round, not a straight line; only for a face that asks for it (`plump`: how much of it)
#   apple   the cheek's front, beside the nose and under the eye (`q_at` over the nose's foot, over `q_h`): a low
#           mound forward; again only for a face that asks (`apple`)
# A face's own `malar`, `temple` and `hollow` scale the three; `malar_dz` moves the cheekbone up or down, `malar_full`
# scales `down` (full cheeks: the round carries on down toward the jaw).
CHEEK = {'umc': dict(out=0.0042, at=0.020, up=0.014, down=0.024, a=(26, 46, 60, 78),
                     temple=0.0036, t_at=0.007, t_down=0.012, t_up=0.030, t_a=(38, 56, 72, 86),
                     under=0.0018, u_at=0.022, u_h=0.017, u_a=(30, 50, 64, 80),
                     plump=0.0030, p_at=0.016, p_up=0.026, p_down=0.020, p_a=(28, 50, 76, 90),
                     apple=0.0025, q_at=0.027, q_h=0.016, q_a=(12, 26, 44, 60), cuts=1, top=0.034),
         'women': dict(out=0.0048, at=0.022, up=0.015, down=0.028, a=(26, 46, 60, 78),
                       temple=0.0036, t_at=0.007, t_down=0.012, t_up=0.030, t_a=(38, 56, 72, 86),
                       under=0.0007, u_at=0.022, u_h=0.017, u_a=(30, 50, 64, 80),
                       plump=0.0040, p_at=0.016, p_up=0.026, p_down=0.020, p_a=(28, 50, 76, 90),
                     apple=0.0025, q_at=0.027, q_h=0.016, q_a=(12, 26, 44, 60), cuts=1, top=0.034)}
# The jaw's line seen from the side (reference/고증 4.9.11).  From the chin back to the corner under the ear the packs'
# skin is in faces up to 15 mm across, long and thin toward the ear, and head_jaw and head_cheek move their points
# each by its own place: the edge between the lit cheek and the shade under the jaw ran through them as a line with
# lumps and steps.  And the women's chin ended in a corner: its front and its underside met within 4 mm (the men's
# over twice that).
#   head_jawline (before the eyes' and the mouth's sheets are let in)
#   - the skin within `over` above and `under` below the jaw's edge (head_jaw's line seen from the side; `back`
#     behind the corner) is cut until no edge is longer than `cut`,
#   - then eased `turns` times without shrinking (a step toward the neighbours' mean, `lam`, then one away from it,
#     `mu`: what is a few faces across goes, the jaw's own round stays); all of it on the line, none of it from
#     `ease` before the band's border.
#   head_chin (after the sheets: the mouth's lower rim lies on the chin's front and moves with it)
#   The women's chin was a knob: under its foremost point the front fell straight back to the underside, 15 mm back
#   in 9 mm of height (a chamfer, its foremost point a corner), where a chin goes on down and rounds.
#   - `ball` (a, drop, x0, x1, more, cut): seen from the side, a quarter of an oval from the chin's foremost point
#     down to its underside: its middle `a` behind that point and `drop` under it, its foot the lowest of the
#     underside there (`more` lower).  The skin that lies inside the oval is moved out to it, straight away from the
#     oval's middle: all of it on the face's middle line, none `x1` to either side (from `x0`); the faces there are
#     cut first until no edge is longer than `cut`.  The foremost point and the underside's height stay.
#   head_throat (on the head as shape_body left it: the neck's width is its doing)
#   From the chin's underside the skin ran down to the neck's front as a ramp 2 cm long (the neck made wider came
#   forward under the jaw): no corner where the jaw ends and the neck begins.
#   - `throat` (r, far, x0, x1, cut): seen from the side, the underside level back to a round of radius `r` into
#     the neck's front (as it stands `far` under the underside); the skin before that line is moved to it, straight
#     away from an axis `far` before the neck and under the chin, all of it within `x0` of the middle and none at
#     `x1`; the faces there are cut first until no edge is longer than `cut` (the shade of a tight corner on faces
#     7 mm across was a row of teeth).
#   - `settle`: what the two moved, and its neighbours, eased so many times without shrinking (`lam`, `mu`).
# The men's too (2026-12-05).  A man's neck is in narrow strips 3 cm long down to the collar: cut for the throat's
# corner (6 mm), the faces under the cut ones were closed with fans that long, and the light on them was streaks
# down the neck; and what lay just inside or outside the band that is moved (`_redraw` r0 .. r1) made a ridge from
# strip to strip.  So theirs is not cut there (a `cut` of 1 m), and the band fades over `soft` either side.
JAWLINE = {'umc': dict(over=0.024, under=0.028, back=0.028, ease=0.011, cut=0.0085, turns=12, lam=0.55, mu=-0.58,
                       ball=(0.0115, 0.001, 0.0, 0.032, 0.0, 0.005), throat=(0.015, 0.028, 0.010, 0.052, 1.0), settle=5,
                       soft=0.010),
           'women': dict(over=0.024, under=0.028, back=0.028, ease=0.011, cut=0.0085, turns=12, lam=0.55, mu=-0.58,
                         ball=(0.0115, 0.001, 0.0, 0.032, 0.0, 0.005), throat=(0.015, 0.028, 0.010, 0.052, 0.006), settle=5)}
# The chin seen from the front (reference/고증 4.9.12): the pack's chin, rounded from the side by head_chin, has a
# nearly level foot seen from the front: from the chin's lowest point the jaw's lower outline runs out almost flat to
# where it meets the neck, so the lower face reads as a box with round corners.  A face seen from the front draws
# one U from the mouth's corners down to the chin: the outline's half width at a height d over the chin's foot is
# about W sqrt(d / D) (W at the mouth's line, D from there down to the foot; the film's poster), that is, at a
# distance x from the middle the lower outline stands D (x / W)^2 over the foot.  head_chin_round finds the lower
# outline seen from the front (rays from the front every `step` across: the lowest point before they pass the
# jaw and meet the neck, `jump` further back) and lifts it toward that U (the lift eased `ease` times across) by a
# person's own `chin_round` (0 .. 1: of the way), the skin over it less and less up to the mouth's line; nothing more than `back` (m) behind the front at
# that place (the neck under the jaw, which the body's neck meets).
CHIN_ROUND = dict(step=0.001, jump=0.008, back=(0.012, 0.028), ease=4)
# Under the jaw, seen turned half way (reference/고증 4.9.12): a woman's neck is cut off level just over the highest
# point of the body's rim of skin (neck_cut, at the nape) and joined to it (neck_seam), and that join is eased only a
# little way up, the jaw being close over it.  On a long lower face the jaw's underside comes down onto that level:
# the cut ran through it, and where it meets the neck the corner ran in scallops (the neck's wide faces, 1 - 1.5 cm,
# beside the underside's fine ones, lifted in front by head_chin_round and not behind): lumps in the shade under the
# jaw.  underjaw, on the one mesh after neck_seam (a person's own `underjaw`: 0 .. 1), cuts the faces there finer
# (`cut`) and eases them: all the skin under the jaw's edge seen from the side (head_jaw's line; `over` above it
# fading out), out to `x` from the middle and up to `back` behind the jaw's corner. Ease further down the neck
# (`low`) than the fine faces reach (`fine`), so their last row does not leave points of shade down the throat.
# Keep the chin's round with the full step back (`mu`), less of it toward the throat to soften the hollows there.
UNDERJAW = dict(cut=0.007, turns=18, lam=0.55, mu=-0.58, throat_mu=-0.16, throat=(0.008, 0.032),
                over=(0.0, 0.004), fine=(0.030, 0.015), low=(0.055, 0.029), x=(0.055, 0.070),
                back=(0.020, 0.032))
# A round face seen from the front (reference/고증 4.9.16).  The packs' lower face is a V: from the cheekbones the
# outline runs in a nearly straight line to a small chin, and the levers there are (jaw, gonial, chin_wide) widen a
# band of it: jowls over a pointed chin, or a box.  The film's stills show one round from the cheekbones to the
# chin: the outline's half width at the part u of the way down from the cheekbones (`top`, m from the eye line) to
# the chin's foot is about wt (1 - u^n)^(1/m) (wt over the cheekbones; n 3, m 2 on the stills).  head_oval (a
# person's own `oval`: a dict of what differs from OVAL) reads the outline as it is (by height, every `step`: the
# widest of all the skin before the jaw's corner, the skin under the jaw and the neck with it, as the eye sees it)
# and moves the skin sideways by the ratio of the two (at most `most`; in, where it is wider
# than the round, no more than down to `least`: 1, never in).  That gain goes by a point's
# height alone and changes slowly with it (eased `even` times: w0, the gain): the jaw, the skin under it and the
# top of the neck move as one, so the round stays a round seen from any side.  (Going by the jaw's own edge, with
# the skin under it carried along, it made a shelf under the jaw and a pouch beside the mouth.)  Under `low` over
# the chin's foot the gain is kept and dies away down the neck over `under`; of it a point takes all at the
# outline and none within `mid` of the way out from the middle (the nose, the mouth, the chin's own ball), none
# behind the jaw's corner (`back`) and none over the cheekbones (`fade`).  What moved is cut finer (`cut`) and eased
# without shrinking (`turns`, `lam`, `mu`).
OVAL = dict(w=1.0, n=2.4, m=2.0, top=-0.022, fade=0.016, step=0.002, least=1.0, most=1.5, even=(6, 30), low=0.010, under=0.040,
            back=(0.004, 0.024), mid=(0.25, 0.80), cut=0.0075, turns=10, lam=0.55, mu=-0.58)
NOSE_RADIX = 0.4
NOSE_TIP = faces.NOSE_TIP  # (the packs' wedges stood 0.0145, 0.0188 off the face; faces.py draws the nostrils by these)
NOSE_ROOT = 0.006          # the bridge dies away this far over the eye line (and only there: it is straight up to it)
NOSE_UNDER = 0.0085        # (a nostril is as deep as it is when the tip stands this far over the nose's foot)
NOSE_LOW = 0.0055          # (and no lower than this: the nostrils need the room)
NOSE_EASE = 8              # how often the profile is eased (its joins, the foot)
NOSE_BALL = faces.NOSE_BALL                # the round of the tip: its radius (a tip_round of 1)
NOSE_TILT, NOSE_TILT_UP = faces.NOSE_TILT[:2]     # the underside's rise from the lip, degrees; and so much more for a tip_up of 2
NOSE_TILT_MIN = math.radians(faces.NOSE_TILT[2])
# half the bridge's foot on the face: between the eyes, at the tip (a woman's narrower between the eyes: seen from
# the front the lit ridge was one band of the same width from the brows to the tip)
NOSE_RIDGE = {'umc': (0.0120, 0.0120), 'women': (0.0082, 0.0120)}
NOSE_WING = dict(x=0.0098, rx=0.0072, z=0.0058, up=0.0135, tall=0.52)   # a wing: its middle from the nose's and
#                         over the underside, its half width, how far up the side it dies away, its height of the tip's
NOSE_HOLE = dict(x=0.0055, rx=0.0032, h=0.42, rh=0.30, deep=0.0022)     # a nostril: its middle from the nose's, its
#                         half width, its middle and half depth as heights off the face (of the tip's), how deep it is
# Seen from the front the foot of a nose is three rounds, not a level edge: the tip's own, narrowing down to the
# columella (`col`, half its width at the foot), and a wing either side, whose foot is a little higher (`rise`).
# (Till 2026-12-24 the ridge kept its full width down to the lip: a box with two corners.)
NOSE_FOOT = dict(col=0.0040, tip=0.0108, rise=0.0010)
NOSE_GRID = (24, 9)        # rows down the nose, columns either side of the ridge
NOSE_APRON = 0.004         # the strip of the face round the nose that is made with it
ATLAS_UV = 'atlas'                                             # the UV layer into faces.png
BLANK_UV = (faces.uv(faces.BLANK, 0.0, faces.TOP - faces.HALF)[0], 1 - faces.uv(faces.BLANK, 0.0, faces.TOP - faces.HALF)[1])


def head_islands(bm):
    seen, out = set(), []
    for f in bm.faces:
        if f in seen:
            continue
        seen.add(f)
        stack, comp = [f], []
        while stack:
            x = stack.pop()
            comp.append(x)
            for e in x.edges:
                for y in e.link_faces:
                    if y not in seen:
                        seen.add(y)
                        stack.append(y)
        out.append(comp)
    return out


def head_clean(ob, style, face, rig):
    """The head as one skull with its ears: the doll's eyes and brows, its nose (a wedge stuck on the face: head_nose
    makes another), the hat and the moustache go (where they were is returned), the cap painted on the scalp becomes
    the material 'Hair'."""
    import bmesh
    me = ob.data
    mw = ob.matrix_world
    names = [m.name.split('.')[0] if m else '' for m in me.materials]
    me.materials.append(colour_material('Hair', (0, 0, 0, 1)))
    hair = len(me.materials) - 1
    bm = bmesh.new()
    bm.from_mesh(me)
    isl = head_islands(bm)
    main = max(isl, key=len)
    L = {'eyes': [], 'ears': [], 'nose': None}
    kill = []
    soft = [v for f in main for v in f.verts]
    for comp in isl:
        if comp is main:
            continue
        box = _bbox([mw @ v.co for f in comp for v in f.verts])
        mats = {names[f.material_index] for f in comp}
        if mats == {'Skin'}:
            if abs(box[0].x + box[1].x) > 0.08:
                L['ears'].append(box)
                keep = style.get('ears', True)              # (True, False, or 'left': only the person's left ear shows)
                if keep is True or keep == 'left' and box[0].x > 0:
                    continue
            else:
                L['nose'] = box                             # (goes: head_nose makes another)
        elif mats <= {'Eye', 'Brown'}:
            L['eyes'].append(box)
        kill += comp
    for f in main:
        if names[f.material_index] != 'Skin':
            f.material_index = hair
    if len(L['eyes']) != 2 or len(L['ears']) != 2 or not L['nose']:
        raise SystemExit(f'{ob.name}: the head is not the one expected (eyes {len(L["eyes"])}, ears {len(L["ears"])})')
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    # the lower face: the packs' is long with a narrow jaw. Rounder: fuller (most at the mouth, by the person's own
    # jaw too), and the jaw shorter
    jaw, short = face.get('jaw', 1.0) * FACE[rig]['cheek'], 1 - FACE[rig]['chin'] * face.get('chin', 1.0)
    nb = L['nose'][0].z
    chin, cheek = nb - 0.085, (L['eyes'][0][0].z + L['eyes'][0][1].z) / 2 - 0.012
    inv = mw.inverted()
    zb = min((mw @ v.co).z for f in main for v in f.verts)       # (the neck's lower edge stays where the body has it)
    for v in {v for f in main for v in f.verts}:
        p = mw @ v.co
        if p.y < L['ears'][0][1].y + 0.01:
            p.x *= 1 + (jaw - 1) * _smooth(cheek, cheek - 0.05, p.z) * _smooth(chin - 0.035, chin + 0.01, p.z)
            # (a person's own: fuller at the cheeks, 3 cm under the eyes, and the jaw drawn in from the mouth down to
            # the chin: an egg's line, where `jaw` alone makes the face widest at the mouth)
            p.x *= 1 + (face.get('cheek', 1.0) - 1) * math.exp(-((p.z - (cheek - 0.03)) / 0.028) ** 2)
            p.x *= 1 - face.get('taper', 0.0) * _smooth(nb - 0.015, chin, p.z) * _smooth(chin - 0.04, chin - 0.005, p.z)
            if p.z < nb:
                p.z += (nb - p.z) * short * _smooth(chin - 0.05, chin - 0.005, p.z) * _smooth(zb + 0.002, zb + 0.03, p.z)
            v.co = inv @ p
    # the pack's faces are a few flat planes: ease them before and after the subdivision (head_soften)
    soft = list({v for v in soft if v.is_valid and not v.is_boundary})
    L['top'] = max((mw @ v.co).z for v in bm.verts)
    for _ in range(2):
        bmesh.ops.smooth_vert(bm, verts=soft, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.join_triangles(bm, faces=bm.faces[:], cmp_materials=True, angle_face_threshold=math.radians(40),
                             angle_shape_threshold=math.radians(40))
    bm.to_mesh(me)
    bm.free()
    return L


def head_soften(ob, L):
    """One level of subdivision (the vertex groups come along), then the planes eased once more; not the ears.
    Easing shrinks: the skull is scaled back to its height (the person's height is that of the pack's head)."""
    import bmesh
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    mod = ob.modifiers.new('soften', 'SUBSURF')
    mod.levels = 1
    bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mw = ob.matrix_world
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    soft = set()
    for comp in head_islands(bm):
        vs = {v for f in comp for v in f.verts}
        if abs(sum((mw @ v.co).x for v in vs) / len(vs)) < 0.04:            # the skull
            soft |= {v for v in vs if not v.is_boundary}
    bmesh.ops.smooth_vert(bm, verts=list(soft), factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    zc = L['top'] - 0.106
    pts = [mw @ v.co for v in soft]
    c = Vector((0, (min(p.y for p in pts if p.z > zc) + max(p.y for p in pts if p.z > zc)) / 2, zc))
    k = (L['top'] - zc) / (max(p.z for p in pts) - zc)
    inv = mw.inverted()
    for v in bm.verts:
        p = mw @ v.co
        v.co = inv @ (c + (p - c) * (1 + (k - 1) * _smooth(zc - 0.04, zc + 0.02, p.z)))
    bm.to_mesh(ob.data)
    bm.free()


# A person's own skull (a face's `skull`; without one the pack's stays, one for each sex: its forehead hangs out over
# the brows, its ears stand 2 cm too near the eyes and the back of its head too far behind them).  Measured on
# photographs from the side with tools/side_ratio.py (reference/고증 4.9.19).  Only points moved in depth: from the
# front the face stays.  In it, lengths in m of the source:
#   brow   how much further back the forehead leans from the brows up (degrees), evenly up to `tall` over them
#   ear    how far back the ears stand, and with them the jaw's corners, the sideburns and what goes round the ear
#   back   how much shorter the head is behind the crown: all of it over the ears' feet, none at the nape (`nape`:
#          heights about the hair's centre)
SKULL = dict(brow=0.0, ear=0.0, back=0.0, over=0.016, tall=0.050, nape=(-0.112, -0.035))


def head_skull(ob, L, face):
    """The forehead's lean, the ears' place and the back of the head of a person with a `skull` (see SKULL): the
    front and the back half of the head each scaled in depth about the middle of the head, by an amount that goes by the height.
    What is laid out about the ears from the front (the cheeks, the drawn face, the hair's front) keeps to
    where they were: L['ears_was'], and the hair's middle: L['mid']."""
    S = face.get('skull')
    if S is None:
        return
    import bmesh
    from mathutils.bvhtree import BVHTree
    S = {**SKULL, **S}
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    cos = [mw @ v.co for v in bm.verts]
    tree = BVHTree.FromPolygons(cos, [[v.index for v in f.verts] for f in bm.faces])
    cz = L['top'] - 0.106
    yf = tree.ray_cast(Vector((0, -0.5, cz + 0.03)), Vector((0, 1, 0)))[0].y        # (as HeadSurface finds its middle)
    yb = tree.ray_cast(Vector((0, 0.5, cz + 0.03)), Vector((0, -1, 0)))[0].y
    mid = (yf + yb) / 2
    zg = eye_line(L, face) + S['over']
    ears = set()
    for comp in head_islands(bm):
        vs = {v for f in comp for v in f.verts}
        if abs(sum((mw @ v.co).x for v in vs) / len(vs)) >= 0.04:
            ears |= vs
    lean = math.tan(math.radians(S['brow']))
    for v, p in zip(bm.verts, cos):
        if v in ears:
            v.co = inv @ Vector((p.x, p.y + S['ear'], p.z))
            continue
        if p.y < mid:
            h = min(max(p.z - zg, 0.0), S['tall'] * 1.5)
            # (up from the brows on a round of a centimetre, straight to `tall`, then no more)
            h = h * h / 0.02 if h < 0.01 else h - 0.005
            if h > S['tall'] / 2:
                h = S['tall'] / 2 + (S['tall'] / 2) * math.tanh((h - S['tall'] / 2) / (S['tall'] / 2))
            k = lean * h / (mid - yf)
        else:
            k = S['back'] / (yb - mid) * _smooth(S['nape'][0], S['nape'][1], p.z - cz)
        v.co = inv @ Vector((p.x, mid + (p.y - mid) * (1 - k), p.z))
    bm.to_mesh(ob.data)
    bm.free()
    L['mid'], L['ears_was'] = mid, L['ears']
    L['ears'] = [tuple(q + Vector((0, S['ear'], 0)) for q in box) for box in L['ears']]


def head_profile(ob, L, face, rig):
    """The face's own line from the side (see FACE_FWD): the face under the eyes brought forward, the more the lower,
    and all of it from the nose's foot to the chin; only in depth, so seen from the front nothing moves (the eyes,
    the drawn face's place on the atlas).  It dies away to the sides (the cheekbones, the jaw's corners), into the
    head (the throat under the chin) and under the chin."""
    import bmesh
    from mathutils.bvhtree import BVHTree
    fwd = face.get('fwd', FACE_FWD[rig])
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    cos = [mw @ v.co for v in bm.verts]
    tree = BVHTree.FromPolygons(cos, [[v.index for v in f.verts] for f in bm.faces])
    ez, nb = eye_line(L, face), L['nose'][0].z
    # the chin's foot: down the middle of the face, where its line turns back under the chin
    zc = _chin_foot(tree, nb)
    y0 = tree.ray_cast(Vector((0, -0.6, nb - 0.012)), Vector((0, 1, 0)))[0].y          # (the upper lip)
    lip = face.get('lip_fwd', LIP_FWD[rig])
    _, _, ue, le, _ = faces_mod.lip_edges(rig, face, [0.0])
    zu, zl = ez + float(ue[0]), ez + float(le[0])           # (the lips' upper and lower edge, in the middle)
    for v, p in zip(bm.verts, cos):
        w = _smooth(ez - FACE_EYE, nb, p.z) if p.z > nb else _smooth(zc - 0.035, zc - 0.004, p.z)
        w *= 1 - _smooth(FACE_SIDE[0], FACE_SIDE[1], abs(p.x))
        deep = 1 - _smooth(y0 + FACE_DEEP[0], y0 + FACE_DEEP[1], p.y)
        g = 0.0
        if lip and zl - LIP_UNDER < p.z < nb:
            g = (nb - p.z) / (nb - zu) if p.z > zu else 1 - _smooth(zl, zl - LIP_UNDER, p.z)
            g *= 1 - _smooth(LIP_SIDE[0], LIP_SIDE[1], abs(p.x))
        d = (fwd * w + lip * g) * deep
        if d > 0:
            v.co = inv @ Vector((p.x, p.y - d, p.z))
    bm.to_mesh(ob.data)
    bm.free()


def _chin_foot(tree, nb):
    """Down the middle of the face, the height where its line turns back under the chin."""
    z, last = nb - 0.02, None
    while z > nb - 0.12:
        hit = tree.ray_cast(Vector((0, -0.6, z)), Vector((0, 1, 0)))[0]
        if hit is None or (last is not None and hit.y > last + 0.004):
            return z
        last, z = hit.y, z - 0.002
    return nb - 0.07


def head_jaw(ob, L, face, rig):
    """The jaw's edge, its corners under the ears and the chin (see JAW); every point of the head by its place, the
    ears with the skin they stand on."""
    import bmesh
    from mathutils.bvhtree import BVHTree
    J = JAW[rig]
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    cos = [mw @ v.co for v in bm.verts]
    tree = BVHTree.FromPolygons(cos, [[v.index for v in f.verts] for f in bm.faces])
    nb = L['nose'][0].z
    zc = _chin_foot(tree, nb)
    y0 = tree.ray_cast(Vector((0, -0.6, nb - 0.012)), Vector((0, 1, 0)))[0].y          # (the upper lip)
    yc = y0 + 0.014                                             # under the chin: where the edge sets out
    yg, zg = sum(b[0].y for b in L['ears']) / len(L['ears']) + J['back'], zc + J['rise']
    up = math.tan(math.radians(J['ramus']))
    wide, chin = J['wide'] * face.get('gonial', 1.0), J['chin'] * face.get('chin_out', 1.0)

    def edge(y):
        return zc + J['rise'] * max(0.0, (y - yc) / (yg - yc)) ** 1.15 if y <= yg else zg + (y - yg) * up
    for v, p in zip(bm.verts, cos):
        x, y, z = p
        t = z - edge(y)
        ax = abs(x)
        # the corner and the edge running to it: wider on the line and just over it, nothing 3 cm over it (the
        # cheeks); what is under the line (the neck) and behind the corner stays
        x *= 1 + wide * _smooth(yc + 0.008, yg - 0.018, y) * _smooth(-0.012, -0.002, t) * (1 - _smooth(0.004, 0.028, t))
        # the chin: its front out under the lip's hollow, its foot a little broader
        front = 1 - _smooth(y0 + 0.020, y0 + 0.045, y)
        knob = _smooth(zc - 0.012, zc + 0.004, z) * (1 - _smooth(zc + 0.010, zc + 0.022, z)) * front
        y -= chin * knob * (1 - _smooth(0.016, 0.040, ax))
        x *= 1 + (J['square'] + face.get('chin_wide', 0.0)) * knob * (1 - _smooth(0.030, 0.050, ax))
        # under the chin: the skin between it and the throat lifted toward the jaw's edge
        z += (J['under'] * _smooth(yc + 0.006, yc + 0.020, y) * (1 - _smooth(yc + 0.032, yc + 0.050, y)) * (1 - _smooth(0.020, 0.045, ax))
              * (1 - _smooth(-0.004, 0.004, t)) * _smooth(zc - 0.035, zc - 0.018, z))
        v.co = inv @ Vector((x, y, z))
    bm.to_mesh(ob.data)
    bm.free()


def head_cheek(ob, L, face, rig):
    """The cheekbones, the temples' hollow and the cheeks under the bone (see CHEEK): the side of the face cut finer,
    then every point of the head's front half moved by its place, straight out from or in to an upright axis through
    the ears' front edge."""
    import bmesh
    from mathutils.bvhtree import BVHTree
    K = CHEEK[rig]
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    ez, nb = eye_line(L, face), L['nose'][0].z
    yc = sum(b[0].y for b in L.get('ears_was', L['ears'])) / len(L['ears'])
    cos = [mw @ v.co for v in bm.verts]
    zc = _chin_foot(BVHTree.FromPolygons(cos, [[v.index for v in f.verts] for f in bm.faces]), nb)

    def place(p):
        return math.degrees(math.atan2(abs(p.x), yc - p.y)), p.z - ez
    # finer faces from beside the nose to the ears' front, from over the brows to under the mouth's corner
    skull = max(head_islands(bm), key=len)
    skin = [i for i, m in enumerate(ob.data.materials) if m and m.name.split('.')[0] == 'Skin']
    edges = set()
    for f in skull:
        a, h = place(mw @ f.calc_center_median())
        if f.material_index in skin and 14 < a < 90 and zc - 0.012 - ez < h < K['top']:
            edges |= set(f.edges)
    bm.normal_update()
    bmesh.ops.subdivide_edges(bm, edges=sorted(edges, key=lambda e: e.index), cuts=K['cuts'], smooth=0.6, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    out, temple, under = K['out'] * face.get('malar', 1.0), K['temple'] * face.get('temple', 1.0), K['under'] * face.get('hollow', 1.0)
    at = -K['at'] + face.get('malar_dz', 0.0)
    down = K['down'] * face.get('malar_full', 1.0)
    plump, hp = K['plump'] * face.get('plump', 0.0), nb - ez - K['p_at']
    apple, hq = K['apple'] * face.get('apple', 0.0), nb - ez + K['q_at']
    hu = nb - ez - K['u_at']

    def band(q, a):
        return _smooth(q[0], q[1], a) * (1 - _smooth(q[2], q[3], a))

    def bell(h, mid, below, above):
        return math.exp(-((h - mid) / (above if h > mid else below)) ** 2)
    for v in bm.verts:
        p = mw @ v.co
        if p.y >= yc:
            continue
        a, h = place(p)
        d = (out * band(K['a'], a) * bell(h, at, down, K['up'])
             - temple * band(K['t_a'], a) * bell(h, K['t_at'], K['t_down'], K['t_up'])
             - under * band(K['u_a'], a) * bell(h, hu, K['u_h'], K['u_h'])
             + plump * band(K['p_a'], a) * bell(h, hp, K['p_down'], K['p_up'])
             + apple * band(K['q_a'], a) * bell(h, hq, K['q_h'], K['q_h']))
        if d:
            r = math.hypot(p.x, p.y - yc)
            v.co = inv @ Vector((p.x * (1 + d / r), yc + (p.y - yc) * (1 + d / r), p.z))
    bm.to_mesh(ob.data)
    bm.free()


def head_oval(ob, L, face, rig):
    """The face's outline seen from the front drawn out to one round from the cheekbones down to the chin (see OVAL; a
    person's own `oval`): the skin moved sideways by a gain that goes by its height alone, most at the outline,
    nothing in the middle of the face; what moved is cut finer and eased."""
    O = face.get('oval')
    if O is None:
        return
    import bmesh
    O = {**OVAL, **O}
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    edge, _, zc, y0, yc, yg = _jaw_edge(bm, mw, L, rig)
    zt = eye_line(L, face) + O['top']
    skin = {i for i, m in enumerate(ob.data.materials) if m and m.name.split('.')[0] == 'Skin'}
    skull = max(head_islands(bm), key=len)
    verts = sorted({v for f in skull if f.material_index in skin for v in f.verts}, key=lambda v: v.index)
    P = [mw @ v.co for v in verts]
    # the outline as it is: by height, the widest of the skin on or over the jaw's edge and not behind its corner
    step = O['step']
    n = int((zt - zc) / step) + 2
    w0 = [0.0] * n
    at_ = {v: p for v, p in zip(verts, P)}
    for e in {e for f in skull if f.material_index in skin for e in f.edges}:
        a, b = at_[e.verts[0]], at_[e.verts[1]]
        for k in range(5):
            p = a.lerp(b, k / 4)
            i = int(round((p.z - zc) / step))
            if 0 <= i < n and p.y < yg + 0.004:
                w0[i] = max(w0[i], abs(p.x))
    for i in range(1, n):                                   # (a height without a point: as the one under it)
        w0[i] = w0[i] or w0[i - 1]
    for _ in range(O['even'][0]):
        w0 = [w0[0]] + [(w0[i - 1] + 2 * w0[i] + w0[i + 1]) / 4 for i in range(1, n - 1)] + [w0[-1]]
    w0 = [max(w, 0.006) for w in w0]

    def at(seq, z):
        u = min(max((z - zc) / step, 0.0), n - 1.001)
        i = int(u)
        return seq[i] + (seq[i + 1] - seq[i]) * (u - i)
    wt = max(w0[i] for i in range(n) if zc + i * step > zt - 0.02) * O['w']        # (over the cheekbones)

    def want(z):
        u = min(1.0, max(0.0, (zt - z) / (zt - zc)))
        return wt * (1 - u ** O['n']) ** (1 / O['m'])
    gain = [min(O['most'], max(O['least'], want(zc + i * step) / w0[i])) for i in range(n)]
    for _ in range(O['even'][1]):
        gain = [gain[0]] + [(gain[i - 1] + 2 * gain[i] + gain[i + 1]) / 4 for i in range(1, n - 1)] + [gain[-1]]
    low = zc + O['low']

    def g(z):
        """The gain by height: the outline's own down to `low` over the chin's foot, that kept to the foot, and away
        again down the neck over `under`."""
        return 1 + (at(gain, max(z, low)) - 1) * (1 - _smooth(0.0, O['under'], zc - z))

    def weight(p, w_at):
        """How much of its height's gain a point takes: all of it at the outline (w_at: its half width by height),
        none in the middle of the face, behind the jaw's corner or over the cheekbones."""
        if p.z > zt or p.z < zc - O['under']:
            return 0.0
        w = (1 - _smooth(yg + O['back'][0], yg + O['back'][1], p.y)) * (1 - _smooth(zt - O['fade'], zt, p.z))
        return w * _smooth(O['mid'][0], O['mid'][1], abs(p.x) / w_at(max(p.z, low))) if w else 0.0
    for v, p in zip(verts, P):
        w = weight(p, lambda z: at(w0, z))
        if w:
            p.x *= 1 + (g(p.z) - 1) * w
            v.co = inv @ p
    # what moved: finer faces, eased without shrinking (lumps a few faces across go, the round stays)
    if O['turns']:
        def held(p):
            return weight(p, lambda z: at(w0, z) * g(z))
        edges = set()
        for f in skull:
            if f.material_index in skin and max(held(mw @ v.co) for v in f.verts) > 0.05:
                edges |= {e for e in f.edges if (mw @ e.verts[0].co - mw @ e.verts[1].co).length > O['cut']}
        bm.normal_update()
        bmesh.ops.subdivide_edges(bm, edges=sorted(edges, key=lambda e: e.index), cuts=1, smooth=0.6, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.verts.ensure_lookup_table()
        skull = max(head_islands(bm), key=len)
        vs = sorted({v for f in skull if f.material_index in skin for v in f.verts}, key=lambda v: v.index)
        Q = {v: mw @ v.co for v in vs}
        W = {v: held(Q[v]) for v in vs}
        live = [v for v in vs if W[v] > 0 and not v.is_boundary]
        ring = {v: [e.other_vert(v) for e in v.link_edges if e.other_vert(v) in Q] for v in live}
        for _ in range(O['turns']):
            for k in (O['lam'], O['mu']):
                new = {}
                for v in live:
                    m = sum((Q[u] for u in ring[v]), Vector((0, 0, 0))) / len(ring[v])
                    new[v] = Q[v] + (m - Q[v]) * (k * W[v])
                Q.update(new)
        for v in live:
            v.co = inv @ Q[v]
    bm.to_mesh(ob.data)
    bm.free()


def _jaw_edge(bm, mw, L, rig):
    """head_jaw's line of the jaw's lower edge on the mesh as it is now: (edge(y), its points [(y, z), ...] 2 mm
    apart from before the chin back to the corner and up to the ear, the chin's foot zc, the upper lip y0, where the
    edge sets out yc, the corner yg)."""
    from mathutils.bvhtree import BVHTree
    J = JAW[rig]
    cos = [mw @ v.co for v in bm.verts]
    tree = BVHTree.FromPolygons(cos, [[v.index for v in f.verts] for f in bm.faces])
    nb = L['nose'][0].z
    zc = _chin_foot(tree, nb)
    y0 = tree.ray_cast(Vector((0, -0.6, nb - 0.012)), Vector((0, 1, 0)))[0].y          # (the upper lip)
    yc = y0 + 0.014
    yg, zg = sum(b[0].y for b in L['ears']) / len(L['ears']) + J['back'], zc + J['rise']
    up = math.tan(math.radians(J['ramus']))

    def edge(y):
        return zc + J['rise'] * max(0.0, (y - yc) / (yg - yc)) ** 1.15 if y <= yg else zg + (y - yg) * up
    line = [(y0 - 0.02 + 0.002 * i, zc) for i in range(int((yc - y0 + 0.02) / 0.002))]
    line += [(yc + (yg - yc) * i / 40, edge(yc + (yg - yc) * i / 40)) for i in range(41)]
    line += [(yg + 0.002 * i / up, zg + 0.002 * i) for i in range(1, 20)]
    return edge, line, zc, y0, yc, yg


def head_jawline(ob, L, face, rig):
    """The jaw's line seen from the side (see JAWLINE): the skin along the jaw's edge cut finer and eased."""
    S = JAWLINE[rig]
    if not S:
        return
    import bmesh
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    edge, line, zc, y0, yc, yg = _jaw_edge(bm, mw, L, rig)

    def weight(p):
        d = min(math.hypot(p.y - y, p.z - z) for y, z in line)
        reach = S['over'] if p.z >= edge(p.y) else S['under']
        return (1 - _smooth(reach - S['ease'], reach, d)) * (1 - _smooth(yg + S['back'] - S['ease'], yg + S['back'], p.y))
    skull = max(head_islands(bm), key=len)
    edges = set()
    for f in skull:
        if max(weight(mw @ v.co) for v in f.verts) > 0.02:
            edges |= {e for e in f.edges if (mw @ e.verts[0].co - mw @ e.verts[1].co).length > S['cut']}
    bm.normal_update()
    bmesh.ops.subdivide_edges(bm, edges=sorted(edges, key=lambda e: e.index), cuts=1, smooth=0.6, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.verts.ensure_lookup_table()
    skull = max(head_islands(bm), key=len)
    vs = sorted({v for f in skull for v in f.verts}, key=lambda v: v.index)
    P = {v: mw @ v.co for v in vs}
    W = {v: weight(P[v]) for v in vs}
    live = [v for v in vs if W[v] > 0 and not v.is_boundary]
    ring = {v: [e.other_vert(v) for e in v.link_edges if e.other_vert(v) in P] for v in live}
    for _ in range(S['turns']):
        for k in (S['lam'], S['mu']):
            new = {}
            for v in live:
                m = sum((P[u] for u in ring[v]), Vector((0, 0, 0))) / len(ring[v])
                new[v] = P[v] + (m - P[v]) * (k * W[v])
            P.update(new)
    for v in live:
        v.co = inv @ P[v]
    bm.to_mesh(ob.data)
    bm.free()


def _mid_ray(tree, y, z, dy, dz):
    """How far the skin is from (y, z) toward (dy, dz) in the middle plane of the face (None: nothing that way); the
    nearest of three rays a little off the middle: one through a vertex slips between the faces."""
    best = None
    for x in (0.0004, 0.0009, 0.0015):
        hit = tree.ray_cast(Vector((x, y, z)), Vector((0, dy, dz)))
        if hit[0] is not None and (best is None or hit[3] < best):
            best = hit[3]
    return best


def _eased(vals, n=1):
    """A list of numbers, each the mean of itself and its `n` neighbours either side (the ends repeat)."""
    out = []
    for i in range(len(vals)):
        w = [vals[min(len(vals) - 1, max(0, j))] for j in range(i - n, i + n + 1)]
        out.append(sum(w) / len(w))
    return out


def _redraw(P, cy, cz, degs, way, gain, x0, x1, r0, r1, soft=0.0):
    """The points P ({key: Vector}, moved in place) within x1 of the face's middle plane pushed straight away from
    the axis (cy, cz), which lies across the face: by gain[k] in the direction way(degs[k]) = (dy, dz), by the two
    nearest directions' between them; all of it within x0 of the middle; only what lies r0[k] .. r1[k] from the
    axis (soft: and less and less of it over so much either side of that).  Returns the keys of what moved."""
    step = math.radians(abs(degs[1] - degs[0]))
    ways = [way(d) for d in degs]
    moved = []
    for key, q in P.items():
        ax = abs(q.x)
        if ax >= x1:
            continue
        dy, dz = q.y - cy, q.z - cz
        r = math.hypot(dy, dz)
        if r < 1e-6:
            continue
        cs = [(dy * wy + dz * wz) / r for wy, wz in ways]
        k = max(range(len(cs)), key=cs.__getitem__)
        if cs[k] < math.cos(step) or not r0[k] - soft <= r <= r1[k] + soft:
            continue
        near = [j for j in (k - 1, k + 1) if 0 <= j < len(cs)]
        j = max(near, key=cs.__getitem__)
        t = min(1.0, math.acos(max(-1.0, min(1.0, cs[k]))) / step)
        g = (gain[k] * (1 - t) + gain[j] * t) * (1 - _smooth(x0, x1, ax))
        if soft:
            g *= _smooth(r0[k] - soft, r0[k], r) * (1 - _smooth(r1[k], r1[k] + soft, r))
        if g > 1e-6:
            q.y += dy / r * g
            q.z += dz / r * g
            moved.append(key)
    return moved


def _settle(bm_verts, P, moved, turns, lam, mu):
    """What moved and its neighbours eased `turns` times without shrinking (a step toward the neighbours' mean, then
    one away from it)."""
    live = sorted({u for v in moved for u in [v] + [e.other_vert(v) for e in v.link_edges] if u in P and not u.is_boundary},
                  key=lambda v: v.index)
    ring = {v: [e.other_vert(v) for e in v.link_edges if e.other_vert(v) in P] for v in live}
    for _ in range(turns):
        for k in (lam, mu):
            new = {}
            for v in live:
                m = sum((P[u] for u in ring[v]), Vector((0, 0, 0))) / len(ring[v])
                new[v] = P[v] + (m - P[v]) * k
            P.update(new)
    return live


def head_chin(ob, L, face, rig):
    """The chin's lower front seen from the side, filled to a round (see JAWLINE `ball`).  After the mouth's sheet is
    let in: its lower rim lies on the chin's front, and moves with it."""
    S = JAWLINE[rig]
    if not S:
        return
    import bmesh
    from mathutils.bvhtree import BVHTree
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    skull = max(head_islands(bm), key=len)
    vs = sorted({v for f in skull for v in f.verts}, key=lambda v: v.index)
    P = {v: mw @ v.co for v in vs}
    at = {v: i for i, v in enumerate(vs)}
    tree = BVHTree.FromPolygons([P[v] for v in vs], [[at[v] for v in f.verts] for f in skull])
    zc = _chin_foot(tree, L['nose'][0].z)
    a, drop, x0, x1, more, cut = S['ball']
    # finer faces on the chin's front and foot
    y_chin = tree.ray_cast(Vector((0.0007, -0.6, zc + 0.008)), Vector((0, 1, 0)))[0].y
    edges = set()
    for f in skull:
        c = mw @ f.calc_center_median()
        if abs(c.x) < 0.8 * x1 and zc - 0.006 < c.z < zc + 0.017 and c.y < y_chin + 0.028:
            edges |= {e for e in f.edges if (P[e.verts[0]] - P[e.verts[1]]).length > cut}
    if edges:
        bm.normal_update()
        bmesh.ops.subdivide_edges(bm, edges=sorted(edges, key=lambda e: e.index), cuts=1, smooth=0.0, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.verts.ensure_lookup_table()
        skull = max(head_islands(bm), key=len)
        vs = sorted({v for f in skull for v in f.verts}, key=lambda v: v.index)
        P = {v: mw @ v.co for v in vs}
    # the chin's foremost point; the oval's middle `a` behind it, its foot the lowest of the underside there
    front = [(tree.ray_cast(Vector((0.0007, -0.6, zc + 0.004 + 0.001 * i)), Vector((0, 1, 0)))[0], zc + 0.004 + 0.001 * i) for i in range(15)]
    yp, zp = min((h.y, z) for h, z in front if h is not None)
    cy, cz = yp + a, zp - drop
    b = max(_mid_ray(tree, cy + 0.001 * i, cz, 0, -1) for i in range(9)) + more
    degs = list(range(-24, 140, 4))                           # (0 forward, 90 down)

    def way(d):
        return -math.cos(math.radians(d)), -math.sin(math.radians(d))
    now = [_mid_ray(tree, cy, cz, *way(d)) for d in degs]
    oval = [a * b / math.hypot(b * math.cos(math.radians(d)), a * math.sin(math.radians(d))) for d in degs]
    gain = _eased([max(0.0, o - n) * _smooth(-24, -4, d) * (1 - _smooth(112, 136, d)) if n is not None else 0.0
                   for o, n, d in zip(oval, now, degs)])
    moved = _redraw(P, cy, cz, degs, way, gain, x0, x1, [0.35 * n if n else 0 for n in now], [n + 0.006 if n else 0 for n in now])
    for v in _settle(bm.verts, P, moved, S['settle'], S['lam'], S['mu']) + moved:
        v.co = inv @ P[v]
    bm.to_mesh(ob.data)
    bm.free()
    ob['chin_front'] = (yp, zp)                               # (for head_throat)
    ob['chin_band'] = (zc, eye_line(L, face) + faces_mod.mouth_at(rig, face))     # (for head_chin_round: the chin's foot, the mouth's line)
    if face.get('underjaw'):                                  # (for underjaw: the jaw's edge line seen from the side)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        _, _, zc2, _, yc, yg = _jaw_edge(bm, mw, L, rig)
        bm.free()
        ob['jaw_line'] = (zc2, yc, yg, JAW[rig]['rise'], math.tan(math.radians(JAW[rig]['ramus'])))


def head_throat(ob, rig):
    """Under the chin, the corner between its underside and the neck's front drawn tighter (see JAWLINE `throat`);
    on the head as shape_body left it (the neck's width is its doing)."""
    S = JAWLINE[rig]
    if not S or not S.get('throat'):
        return
    import bmesh
    from mathutils.bvhtree import BVHTree
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    skin = [i for i, m in enumerate(ob.data.materials) if m and m.name.startswith('Skin')]
    faces_ = [f for f in bm.faces if f.material_index in skin]
    vs = sorted({v for f in faces_ for v in f.verts}, key=lambda v: v.index)
    P = {v: mw @ v.co for v in vs}
    at = {v: i for i, v in enumerate(vs)}
    tree = BVHTree.FromPolygons([P[v] for v in vs], [[at[v] for v in f.verts] for f in faces_])
    rf, far, x0, x1, cut = S['throat']
    zlow = min(q.z for q in P.values())
    yp, zp = ob['chin_front']                                 # (head_chin's: the chin's foremost point)
    zu = zp - _mid_ray(tree, yp + 0.026, zp, 0, -1)
    # (a long lower face: `far` under the underside may lie under the neck's cut edge: read just over that)
    yn = yp + _mid_ray(tree, yp, max(zu - far, zlow + 0.002), 1, 0)
    ty, tz = yn - far, zu - far                               # (the axis: in the air before the neck, under the chin)
    fy, fz = yn - rf, zu - rf                                 # (the round's middle)
    # finer faces where the corner will be
    edges = set()
    for f in faces_:
        c = mw @ f.calc_center_median()
        if abs(c.x) < 0.8 * x1 and abs(c.y - fy) < 1.4 * rf + 0.004 and abs(c.z - fz) < 1.4 * rf + 0.004:
            edges |= {e for e in f.edges if (mw @ e.verts[0].co - mw @ e.verts[1].co).length > cut}
    if edges:
        bm.normal_update()
        bmesh.ops.subdivide_edges(bm, edges=sorted(edges, key=lambda e: e.index), cuts=1, smooth=0.0, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.verts.ensure_lookup_table()
        faces_ = [f for f in bm.faces if f.material_index in skin]
        vs = sorted({v for f in faces_ for v in f.verts}, key=lambda v: v.index)
        P = {v: mw @ v.co for v in vs}
    degs = list(range(-32, 108, 4))                           # (0 up, 90 back)

    def way(d):
        return math.sin(math.radians(d)), math.cos(math.radians(d))

    def want(d):
        wy, wz = way(d)
        if wz > 1e-6 and ty + wy * far / wz <= fy:
            return far / wz                                   # (the underside, level)
        if wy > 1e-6 and tz + wz * far / wy <= fz:
            return far / wy                                   # (the neck's front, upright)
        ey, ez = ty - fy, tz - fz
        h = ey * wy + ez * wz
        return -h + math.sqrt(max(0.0, h * h - (ey * ey + ez * ez - rf * rf)))
    now = [_mid_ray(tree, ty, tz, *way(d)) for d in degs]
    gain = _eased([max(0.0, want(d) - n) * _smooth(-32, -12, d) * (1 - _smooth(84, 102, d)) if n is not None else 0.0 for n, d in zip(now, degs)])
    moved = _redraw(P, ty, tz, degs, way, gain, x0, x1, [n - 0.012 if n else 0 for n in now], [n + 0.016 if n else 0 for n in now],
                    S.get('soft', 0.0))
    for v in _settle(bm.verts, P, moved, S['settle'], S['lam'], S['mu']) + moved:
        v.co = inv @ P[v]
    bm.to_mesh(ob.data)
    bm.free()


def head_chin_round(ob, face):
    """The jaw's lower outline seen from the front lifted toward one U from the mouth down to the chin (see
    CHIN_ROUND).  The skin only (the hair beside the jaw stays where it hangs)."""
    k = face.get('chin_round', 0.0)
    if not k or 'chin_band' not in ob:
        return
    from mathutils.bvhtree import BVHTree
    R = CHIN_ROUND
    zc, zm = ob['chin_band']
    mw = ob.matrix_world
    inv = mw.inverted()
    me = ob.data
    skin = {i for i, m in enumerate(me.materials) if m and m.name.startswith('Skin')}
    polys = [p for p in me.polygons if p.material_index in skin]
    vs = sorted({i for p in polys for i in p.vertices})
    P = {i: mw @ me.vertices[i].co for i in vs}
    at = {i: n for n, i in enumerate(vs)}
    tree = BVHTree.FromPolygons([P[i] for i in vs], [[at[i] for i in p.vertices] for p in polys])

    def front(x, z):                                           # (the skin's front at x, z: its y, or None)
        hit = tree.ray_cast(Vector((x, -0.6, z)), Vector((0, 1, 0)))[0]
        return hit.y if hit is not None else None

    def low(x):                                                # (the lower outline at x: its height and its front)
        z, last = zm, front(x, zm)
        while last is not None and z > zc - 0.03:
            y = front(x, z - R['step'])
            if y is None or y > last + R['jump']:
                return z, last
            z, last = z - R['step'], y
        return z, last
    W = 0.0
    while front(W + R['step'], zm) is not None and W < 0.09 and abs(front(W + R['step'], zm) - front(W, zm)) < R['jump']:
        W += R['step']
    xs = [R['step'] * n for n in range(int(W / R['step']))]
    outline = [low(x) for x in xs]
    lift = [max(0.0, zc + (zm - zc) * (x / W) ** 2 - z) for x, (z, _) in zip(xs, outline)]
    for _ in range(R['ease']):
        lift = [lift[0]] + [(lift[n - 1] + 2 * lift[n] + lift[n + 1]) / 4 for n in range(1, len(lift) - 1)] + [lift[-1]]

    lows, fronts = [z for z, _ in outline], [y for _, y in outline]

    def by_x(ax, seq):
        u = min(ax / R['step'], len(seq) - 1.001)
        n = int(u)
        return seq[n] + (seq[n + 1] - seq[n]) * (u - n)
    for i, p in P.items():
        ax = abs(p.x)
        if ax >= xs[-1] or p.z >= zm:
            continue
        dz = by_x(ax, lift)
        if dz <= 0.0:
            continue
        z0, y0 = by_x(ax, lows), by_x(ax, fronts)
        # all of it at the outline and under it, none at the mouth's line; none behind the front there (the neck)
        w = 1.0 if p.z <= z0 else max(0.0, (zm - p.z) / max(zm - z0, 1e-4))
        w *= 1 - _smooth(R['back'][0], R['back'][1], p.y - y0)
        if w > 0.0:
            p.z += k * dz * w
            me.vertices[i].co = inv @ p


def underjaw(mesh, face, line, z1):
    """The skin under the jaw, from where the neck is joined to the body (neck_seam, at z1) up to the jaw's edge, cut
    finer and eased (see UNDERJAW); on the person's one mesh."""
    k = face.get('underjaw', 0.0)
    if not k or not line or z1 is None:
        return
    import bmesh
    U = UNDERJAW
    zc, yc, yg, rise, up = line
    zg = zc + rise

    def edge(y):
        return zc + rise * max(0.0, (y - yc) / (yg - yc)) ** 1.15 if y <= yg else zg + (y - yg) * up

    def weight(p, low):
        return (k * (1 - _smooth(U['over'][0], U['over'][1], p.z - edge(p.y))) * _smooth(z1 - low[0], z1 - low[1], p.z)
                * (1 - _smooth(U['x'][0], U['x'][1], abs(p.x))) * (1 - _smooth(yg + U['back'][0], yg + U['back'][1], p.y)))
    me = mesh.data
    bm = bmesh.new()
    bm.from_mesh(me)
    skin = {i for i, m in enumerate(me.materials) if m and m.name.split('~')[0].split('.')[0] == 'Skin'}
    edges = set()
    for f in bm.faces:
        if f.material_index in skin and max(weight(v.co, U['fine']) for v in f.verts) > 0.02:
            edges |= {e for e in f.edges if e.calc_length() > U['cut'] and all(g.material_index in skin for g in e.link_faces)}
    if edges:
        bm.normal_update()
        bmesh.ops.subdivide_edges(bm, edges=sorted(edges, key=lambda e: e.index), cuts=1, smooth=0.0, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.verts.ensure_lookup_table()
    W = {v: weight(v.co, U['low']) for v in bm.verts if v.link_faces and all(f.material_index in skin for f in v.link_faces) and not v.is_boundary}
    live = [v for v in sorted(W, key=lambda v: v.index) if W[v] > 0]
    P = {v: v.co.copy() for v in bm.verts}
    ring = {v: [e.other_vert(v) for e in v.link_edges] for v in live}
    forward = {v: U['lam'] * W[v] for v in live}
    back = {v: (U['mu'] + (U['throat_mu'] - U['mu']) * _smooth(*U['throat'], P[v].y - yc)) * W[v] for v in live}
    for _ in range(U['turns']):
        for step in (forward, back):
            new = {}
            for v in live:
                m = sum((P[u] for u in ring[v]), Vector((0, 0, 0))) / len(ring[v])
                new[v] = P[v] + (m - P[v]) * step[v]
            P.update(new)
    for v in live:
        v.co = P[v]
    bm.to_mesh(me)
    bm.free()


# The neck's side under an ear (reference/고증 4.9.18 「귀 밑의 목선」).  The packs' neck is a post 7 cm across under a
# head 12.4 cm across at the ears' lobes (shape_body widens it at its foot, less under the jaw; a grown woman's is
# about 0.7 of that breadth): from under the lobe the skin runs in by nearly 2 cm in 3 to the neck, at 30 degrees
# off upright, and seen turned half away the head's side stands out over the neck as a corner.  Hair hanging beside
# the face hid it; with the hair behind the ear it shows.  neck_side (a person's own `neck_side`: so much of `more`),
# on the one mesh after neck_seam, by direction round the head's joint (0 the front, 90 the side) and height:
#   - the neck's column, from `col` (m over the joint) down, stands `more` further out; less of it toward the neck's
#     foot (none within `foot` of where the skin ends at a collar) and none where the skin already lies `out` from
#     the axis (the shoulders' slope);
#   - from `top` (under the lobe) the skin runs to the column in a straight line, where it lay in a hollow one;
#   - all of that from behind the jaw's corner to short of the nape (`az`: none before the first direction, `side`
#     of it straight to the side, all between the third and the fourth, `nape` of it at the last): the front, under
#     the jaw, is as it was, and seen from the front the neck is as wide as the other women's.
# The faces there are cut first (`cut`) and what moved is eased without shrinking (`settle`).
NECK_SIDE = dict(top=0.030, col=-0.005, low=-0.070, dz=0.0025, az=(60, 90, 105, 150, 176), side=0.75, nape=0.3, step=4,
                 more=0.008, out=(0.044, 0.054), foot=0.012, near=0.008, cut=0.009, settle=8, lam=0.55, mu=-0.58)


def neck_side(mesh, arm, k):
    """The neck's sides and back wider, and a straight line from under the ear's lobe down to it (see NECK_SIDE); on
    the person's one mesh."""
    if not k:
        return
    import bmesh
    from mathutils.bvhtree import BVHTree
    N = NECK_SIDE
    me, mw = mesh.data, mesh.matrix_world
    inv = mw.inverted()
    H = arm.matrix_world @ arm.data.bones['Head'].head_local
    skin = {i for i, m in enumerate(me.materials) if m and m.name.split('~')[0].split('.')[0] == 'Skin'}
    a0, a1, a2, a3, a4 = N['az']
    zs = [H.z + N['low'] + N['dz'] * j for j in range(int(round((N['top'] - N['low']) / N['dz'])) + 1)]
    jc, jt = (min(range(len(zs)), key=lambda j: abs(zs[j] - H.z - N[n])) for n in ('col', 'top'))
    azs = list(range(a0, a4 + 1, N['step']))

    def share(a):
        if a <= a2:
            return N['side'] * _smooth(a0, a1, a) + (1 - N['side']) * _smooth(a1, a2, a)
        return 1 - (1 - N['nape']) * _smooth(a3, a4, a)

    def polar(p):
        return math.degrees(math.atan2(abs(p.x - H.x), -(p.y - H.y))), math.hypot(p.x - H.x, p.y - H.y)

    def read(bm):
        faces_ = [f for f in bm.faces if f.material_index in skin]
        vs = sorted({v for f in faces_ for v in f.verts}, key=lambda v: v.index)
        P = {v: mw @ v.co for v in vs}
        at = {v: i for i, v in enumerate(vs)}
        tree = BVHTree.FromPolygons([P[v] for v in vs], [[at[v] for v in f.verts] for f in faces_])
        now, gain = {}, {}
        for sd in (1, -1):
            for a in azs:
                d = Vector((sd * math.sin(math.radians(a)), -math.cos(math.radians(a)), 0))
                r = []
                for z in zs:
                    hit = tree.ray_cast(Vector((H.x, H.y, z)), d, 0.2)[0]
                    r.append(None if hit is None else math.hypot(hit.x - H.x, hit.y - H.y))
                g = [0.0] * len(zs)
                if r[jt] is not None and r[jc] is not None:
                    j = jt
                    while j > 0 and r[j - 1] is not None:   # (down the skin, as far as it goes: a collar ends it)
                        j -= 1
                    more = N['more'] * k * share(a)
                    for i in range(j, jc + 1):
                        g[i] = more * _smooth(zs[j], zs[j] + N['foot'], zs[i]) * (1 - _smooth(N['out'][0], N['out'][1], r[i]))
                    for i in range(jc + 1, jt + 1):         # (and the line up to under the lobe)
                        g[i] = max(0.0, r[jc] + g[jc] + (r[jt] - r[jc] - g[jc]) * (zs[i] - zs[jc]) / (zs[jt] - zs[jc]) - r[i])
                now[sd, a], gain[sd, a] = r, _eased(g, 1)
        return faces_, P, now, gain

    def at_(tab, sd, a, z):
        u = min(max((a - azs[0]) / N['step'], 0.0), len(azs) - 1.001)
        w = min(max((z - zs[0]) / N['dz'], 0.0), len(zs) - 1.001)
        i, j = int(u), int(w)
        q = [tab[sd, azs[i + di]][j + dj] for di in (0, 1) for dj in (0, 1)]
        if any(x is None for x in q):
            return None
        fu, fw = u - i, w - j
        return (q[0] * (1 - fw) + q[1] * fw) * (1 - fu) + (q[2] * (1 - fw) + q[3] * fw) * fu

    def moves(P, now, gain):
        out = {}
        for v, p in P.items():
            if not zs[0] <= p.z <= zs[-1]:
                continue
            a, r = polar(p)
            if not a0 <= a <= a4:
                continue
            sd = 1 if p.x >= H.x else -1
            n, g = at_(now, sd, a, p.z), at_(gain, sd, a, p.z)
            if n is None or not g or abs(r - n) > N['near']:
                continue
            out[v] = g
        return out
    bm = bmesh.new()
    bm.from_mesh(me)
    faces_, P, now, gain = read(bm)
    go = moves(P, now, gain)
    edges = {e for f in faces_ if any(go.get(v, 0.0) > 0.001 for v in f.verts) for e in f.edges
             if (P[e.verts[0]] - P[e.verts[1]]).length > N['cut'] and all(g.material_index in skin for g in e.link_faces)}
    if edges:
        bm.normal_update()
        bmesh.ops.subdivide_edges(bm, edges=sorted(edges, key=lambda e: e.index), cuts=1, smooth=0.0, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.verts.ensure_lookup_table()
        faces_, P, now, gain = read(bm)
        go = moves(P, now, gain)
    moved = []
    for v, g in sorted(go.items(), key=lambda q: q[0].index):
        p = P[v]
        r = math.hypot(p.x - H.x, p.y - H.y)
        p.x, p.y = H.x + (p.x - H.x) * (r + g) / r, H.y + (p.y - H.y) * (r + g) / r
        moved.append(v)
    for v in _settle(bm.verts, P, moved, N['settle'], N['lam'], N['mu']) + moved:
        v.co = inv @ P[v]
    bm.to_mesh(me)
    bm.free()


def _inside(poly, x, z):
    """Whether (x, z) lies in the polygon [(x, z), ...]."""
    n, hit = len(poly), False
    for i in range(n):
        (x0, z0), (x1, z1) = poly[i], poly[(i + 1) % n]
        if (z0 > z) != (z1 > z) and x < x0 + (z - z0) / (z1 - z0) * (x1 - x0):
            hit = not hit
    return hit


def _crosses(a, b, c, d):
    """Whether the segments a-b and c-d (2D) cross."""
    def side(p, q, r):
        return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    return side(a, b, c) * side(a, b, d) < 0 and side(c, d, a) * side(c, d, b) < 0


def nose_shape(fy, ez, nb, face, rig):
    """The nose as heights off the face: rows [[(x, z, height), ...], ...] from over the eye line (ez) down to the
    underside (nb), every row from the person's right to their left; the first two and the last two rows and both
    ends of every row lie on the face (height 0).  fy(x, z) is the face seen from the front."""
    tip, bridge, curve, tip_up, blunt, full = (face.get(k, NOSE[k]) for k in (
        'nose', 'bridge', 'nose_curve', 'tip_up', 'tip_round', 'wing'))
    wide = face.get('nose_w', 1.0)
    T = NOSE_TIP[rig] * tip
    z1 = ez + NOSE_ROOT
    W, H, F = NOSE_WING, NOSE_HOLE, NOSE_FOOT
    # The profile, as how far forward the nose's line is at each height (u: the face's own is -fy):
    #   - the underside leaves the lip at the nose's foot rising only NOSE_TILT (more for a turned-up tip: tip_up),
    #   - the tip is a round of the radius NOSE_BALL (tip_round) lying on that line, its foremost point T before the
    #     chord of the face (the straight line from the face at the tip's height to the face at the eye line),
    #   - the bridge is the straight line from that round up to the hollow between the eyes, where bridge x
    #     NOSE_RADIX of T is left of it (nose_curve under 1: sagging between them), and dies away over the eye line.
    # Sampled every half millimetre and eased a little (the foot, the joins).
    R = NOSE_BALL * (0.55 + 0.45 * blunt)
    tilt = max(NOSE_TILT_MIN, math.radians(NOSE_TILT + NOSE_TILT_UP * (tip_up - 1)))
    u = lambda z: -fy(0, z)                                    # noqa: E731
    us = u(nb)
    zt = nb + NOSE_LOW
    for _ in range(4):                                         # (the round's middle: its height hangs on the face there)
        uc = u(zt) + T - R
        # (nose_up moves the tip, and the underside's line with it; never under the least rise: the foot is the foot)
        zt = nb + max(((uc - us) * math.sin(tilt) + R) / math.cos(tilt) + face.get('nose_up', 0.0),
                      ((uc - us) * math.sin(NOSE_TILT_MIN) + R) / math.cos(NOSE_TILT_MIN))
    uc = u(zt) + T - R
    tilt = math.acos(min(1.0, R / math.hypot(zt - nb, uc - us))) - math.atan2(uc - us, zt - nb)
    foot = (zt - R * math.cos(tilt), uc + R * math.sin(tilt))   # where the underside's line meets the round (z, u)
    root = (ez, u(ez) + bridge * NOSE_RADIX * T)                # the bridge between the eyes
    dz, du = zt - root[0], uc - root[1]
    far = math.hypot(dz, du)
    turn = math.asin(min(1.0, R / far))
    a0 = math.atan2(du, dz) - turn                              # (the tangent that passes before the round)
    run = math.sqrt(max(0.0, far * far - R * R))
    top = (root[0] + run * math.cos(a0), root[1] + run * math.sin(a0))      # where the bridge leaves the round
    N = int(round((z1 - nb) / 0.0005))
    zs = [z1 - (z1 - nb) * i / N for i in range(N + 1)]
    M = []
    for z in zs:
        if z >= top[0]:
            h = (z - top[0]) / (root[0] - top[0])
            line = top[1] + (root[1] - top[1]) * h - 0.5 * (1 - curve) * T * math.sin(math.pi * min(h, 1.0))
            m = (line - u(z)) * (1 - _smooth(ez, z1, z))
        elif z >= foot[0]:
            m = uc + math.sqrt(max(0.0, R * R - (z - zt) ** 2)) - u(z)
        else:
            m = us + (foot[1] - us) * (z - nb) / max(1e-6, foot[0] - nb) - u(z)
        M.append(max(0.0, m))
    M[0] = M[N] = 0.0
    for _ in range(NOSE_EASE):
        M = [M[0]] + [(M[i - 1] + 2 * M[i] + M[i + 1]) / 4 for i in range(1, N)] + [M[N]]
    k = T / max(M)
    M = [m * k for m in M]
    # rows: closer together where the profile turns (the tip and the underside)
    arc = [0.0]
    for i in range(N):
        arc.append(arc[-1] + math.hypot(zs[i + 1] - zs[i], M[i + 1] - M[i]) * (3.0 if zs[i] < zt else 2.0 if zs[i] < zt + 0.008 else 1.0))
    NR, NC = NOSE_GRID
    za, xa, rx = nb + W['z'], W['x'] * wide, W['rx'] * wide ** 0.5
    rows, i = [], 0
    for r in range(NR + 1):
        a = arc[-1] * r / NR
        while i < N - 1 and arc[i + 1] < a:
            i += 1
        t = (a - arc[i]) / max(1e-9, arc[i + 1] - arc[i])
        z, m = zs[i] + (zs[i + 1] - zs[i]) * t, M[i] + (M[i + 1] - M[i]) * t
        if r in (0, NR):
            z, m = (z1, 0.0) if r == 0 else (nb, 0.0)
        g = _smooth(ez, zt, z)                                # 0 between the eyes .. 1 at the tip and under it
        w = NOSE_RIDGE[rig][0] + (NOSE_RIDGE[rig][1] * (wide * blunt) ** 0.5 - NOSE_RIDGE[rig][0]) * g
        dz = (z - za) / (W['up'] if z > za else za - nb)
        X = max(w, xa + rx * math.sqrt(max(0.0, 1 - dz * dz)))
        # (the ridge's own half width: the tip's, and under it in to the columella's)
        low = 1 - math.sqrt(max(0.0, 1 - max(0.0, (zt - z) / (zt - nb)) ** 2))      # (a round: a quarter of an ellipse)
        wr = w + (min(w, F['tip'] * (wide * blunt) ** 0.5) - w) * _smooth(zt + 0.012, zt, z)
        wr += (F['col'] * wide ** 0.5 - wr) * low
        row = []
        for c in range(-NC, NC + 1):
            x = X * c / NC
            ridge = m * max(0.0, 1 - (abs(x) / wr) ** 2) ** (1.9 - 0.7 * g)      # (fuller at the tip)
            d2 = ((abs(x) - xa) / rx) ** 2 + (dz if z > za else min(1.0, (za - z) / (za - nb - F['rise']))) ** 2
            wing = W['tall'] * full * T * max(0.0, 1 - d2) ** 1.1
            h = 0.0 if abs(c) == NC or r in (0, NR) else (ridge ** 3 + wing ** 3) ** (1 / 3)
            # a nostril: the underside drawn up either side of the middle
            up = 0.0
            if z < zt and h > 0:
                up = H['deep'] * min(1.0, (zt - nb) / NOSE_UNDER) * max(0.0, 1 - ((abs(x) - H['x'] * wide) / H['rx']) ** 2 - ((h / T - H['h']) / H['rh']) ** 2)
            row.append((x, z + up, h))
        rows.append([(row[0][0] - NOSE_APRON, z, 0.0)] + row + [(row[-1][0] + NOSE_APRON, z, 0.0)])
    # a strip of the face round the nose belongs to the sheet too: the shade under the nose ends on it
    return [[(x, z1 + NOSE_APRON, 0.0) for x, _, _ in rows[0]]] + rows + [[(x, nb - NOSE_APRON, 0.0) for x, _, _ in rows[-1]]]


def sheet_in(ob, shape, name, deep=0.01):
    """A sheet of heights off the face let into the skin: shape(fy) gives its rows [[(x, z, height), ...], ...] from
    the top down, every row from the person's right to their left, the outermost rows and columns on the face
    (fy(x, z): the face seen from the front).  The faces of the skull under it go, and the ring between the hole and
    the sheet's rim is filled with triangles: one skin, shaded as one.  Returns (the faces made, the mesh's matrix,
    the bmesh: the caller checks them and writes the mesh)."""
    import bmesh
    from mathutils.bvhtree import BVHTree
    from mathutils.geometry import delaunay_2d_cdt
    me = ob.data
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    cos = [mw @ v.co for v in bm.verts]
    tree = BVHTree.FromPolygons(cos, [[v.index for v in f.verts] for f in bm.faces])

    def fy(x, z):
        return tree.ray_cast(Vector((x, -0.6, z)), Vector((0, 1, 0)))[0].y
    rows = shape(fy)
    NR, NC = len(rows) - 1, (len(rows[0]) - 1) // 2
    grid = [[Vector((x, fy(x, z) - h, z)) for x, z, h in row] for row in rows]
    # the rim, round the sheet, and the faces of the skull that reach under it (a little more than it)
    ring = [(r, 0) for r in range(NR)] + [(NR, c) for c in range(2 * NC)] + [(r, 2 * NC) for r in range(NR, 0, -1)] \
        + [(0, c) for c in range(2 * NC, 0, -1)]
    rim = [(grid[r][c].x, grid[r][c].z) for r, c in ring]
    cx, cz = 0.0, sum(z for _, z in rim) / len(rim)
    out = [(x + 0.0015 * (x - cx) / math.hypot(x - cx, z - cz), z + 0.0015 * (z - cz) / math.hypot(x - cx, z - cz))
           for x, z in rim]
    x0, x1 = min(x for x, _ in out), max(x for x, _ in out)
    z0, z1 = min(z for _, z in out), max(z for _, z in out)
    front = min(p.y for row in grid for p in row) - 0.01, max(p.y for row in grid for p in row) + deep
    gone = []
    for f in bm.faces:
        ps = [cos[v.index] for v in f.verts]
        if (mw.to_3x3() @ f.normal).y > -0.2 or not all(front[0] < p.y < front[1] for p in ps):
            continue
        q = [(p.x, p.z) for p in ps]
        if max(x for x, _ in q) < x0 or min(x for x, _ in q) > x1 or max(z for _, z in q) < z0 or min(z for _, z in q) > z1:
            continue
        if (any(_inside(out, x, z) for x, z in q) or any(_inside(q, x, z) for x, z in out)
                or any(_crosses(q[i], q[(i + 1) % len(q)], out[j], out[(j + 1) % len(out)])
                       for i in range(len(q)) for j in range(len(out)))):
            gone.append(f)
    if not gone:
        raise SystemExit(f'{ob.name}: no face of the skull under the {name}')
    mat = gone[0].material_index
    dead = set(gone)
    edge = [e for f in gone for e in f.edges if any(g not in dead for g in e.link_faces)]
    edge = sorted(set(edge), key=lambda e: e.index)
    nxt = {}
    for e in edge:
        for v in e.verts:
            nxt.setdefault(v, []).append(e)
    if any(len(es) != 2 for es in nxt.values()):
        raise SystemExit(f'{ob.name}: the hole for the {name} is not one loop')
    hole, e = [edge[0].verts[0]], edge[0]
    while True:
        v = e.other_vert(hole[-1])
        if v is hole[0]:
            break
        hole.append(v)
        e = next(x for x in nxt[v] if x is not e)
    if len(hole) != len(edge):
        raise SystemExit(f'{ob.name}: the hole for the {name} is not one loop')
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    dl = bm.verts.layers.deform.verify()
    hp = [mw @ v.co for v in hole]

    def new_vert(p):
        v = bm.verts.new(inv @ p)
        src = min(range(len(hole)), key=lambda i: (hp[i] - p).length_squared)
        for g, w in hole[src][dl].items():
            v[dl][g] = w
        return v
    gv = [[new_vert(p) for p in row] for row in grid]
    made = []

    def new_face(vs):
        f = bm.faces.new(vs)
        f.normal_update()
        if (mw.to_3x3() @ f.normal).y > 0:
            f.normal_flip()
        f.material_index = mat
        f.smooth = True
        made.append(f)
    for r in range(NR):
        for c in range(2 * NC):
            new_face([gv[r][c], gv[r][c + 1], gv[r + 1][c + 1], gv[r + 1][c]])
    # the ring between the hole and the rim, seen from the front
    rv = [gv[r][c] for r, c in ring]
    pts = [(p.x, p.z) for p in hp] + rim
    nh, nr = len(hole), len(rim)
    loops = [(i, (i + 1) % nh) for i in range(nh)] + [(nh + i, nh + (i + 1) % nr) for i in range(nr)]
    res = delaunay_2d_cdt([Vector(p) for p in pts], loops, [], 0, 1e-7)
    if len(res[0]) != len(pts):
        raise SystemExit(f'{ob.name}: the hole for the {name} crosses its rim')
    both = hole + rv
    for tri in res[2]:
        x, z = (sum(pts[i][k] for i in tri) / 3 for k in (0, 1))
        if _inside(pts[:nh], x, z) and not _inside(rim, x, z):
            new_face([both[i] for i in tri])
    bmesh.ops.recalc_face_normals(bm, faces=made)
    return made, fy, bm


def head_nose(ob, L, face, rig):
    """The nose (see NOSE): a sheet of heights off the face, let into the skin (sheet_in), so the nose is shaded with
    the face and nothing shows where it begins."""
    mw = ob.matrix_world
    # (a face's own `nose_foot`: the nose ends so much higher than the pack's did, a shorter nose over a longer lip)
    ez, nb = eye_line(L, face), L['nose'][0].z + face.get('nose_foot', 0.0)
    made, fy, bm = sheet_in(ob, lambda fy: nose_shape(fy, ez, nb, face, rig), 'nose')
    # every face of it looks away from the inside of the head (a point behind the bridge; the underside is nearly
    # level and a nostril's front wall looks back and down, so `forward` is no test)
    core = Vector((0, fy(0, ez) + 0.03, (ez + nb) / 2))
    for f in made:
        if (mw.to_3x3() @ f.normal).dot(mw @ f.calc_center_median() - core) < 0:
            raise SystemExit(f'{ob.name}: a face of the nose looks in')
    bm.to_mesh(ob.data)
    bm.free()


# The ears (blender/ears.py; reference/고증 4.9.17).  The packs' ear is an oval plate standing straight out of the
# head with its flat side to the front: from the front two handles, from the side a sliver.  It goes, and an ear as
# it lies on a head is stood in its place: hinged along its front edge on the head's side (the tragus where the
# plate's front was) and standing off the head towards the back by `out` degrees more than the head's own side turns
# there, its long axis leaning back by `lean`, its plane `rise` over the head's side at the hinge.  The front edge,
# from the rim's root down to the lobe, has no edge of its own: it is laid on the head's skin, `join` under it
# (ears.py JOIN), so the ear runs into the cheek.  Its top is where the plate's was (`top` over it: the hair's lines
# over and behind the ears were drawn to that), its length `long` (m in the source's units), `front`: its front edge
# from the plate's.
# The head's own skin under the ear is drawn in under it (`under`, m: no nearer the ear's face than that, within
# `inside` of the way out to its outline): the bowl is deeper than the ear stands off the head, and the head's side
# came through its floor.  The ear's hollows are darker than a person's occlusion finds them (EAR_SHADE: ears.py
# shade, kept on the points for occlude).
# A person's own ear (PEOPLE `ear`): any of those, and the outline's own measures (ears.py warp: wide, crown, lobe,
# relief).
EAR = {'umc': dict(long=0.057, top=0.004, front=-0.004, out=23, lean=9, rise=0.002, slope=(0.004, 0.030)),
       'women': dict(long=0.055, top=0.004, front=-0.002, out=23, lean=9, rise=0.002, slope=(0.004, 0.030))}
EAR_UNDER = dict(under=0.0035, inside=0.86, join=0.0012)
EAR_SHADE = 'ear_shade'
EAR_UV = ('ear_on', 'ear_u', 'ear_v')        # (the ear's own coordinates on the points of its face, for face_map)


def head_ears(ob, rig, own=None):
    """The packs' ears (the islands of skin either side of the skull that head_clean left) made over: see EAR.
    `own`: a person's own ear (PEOPLE `ear`)."""
    import bmesh
    import numpy as np
    from mathutils.bvhtree import BVHTree
    own = own or {}
    E = dict(EAR[rig], **{k: v for k, v in own.items() if k in EAR[rig]})
    mw = ob.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    dl = bm.verts.layers.deform.verify()
    sh = bm.verts.layers.float.get(EAR_SHADE) or bm.verts.layers.float.new(EAR_SHADE)
    on, lu, lv = (bm.verts.layers.float.get(n) or bm.verts.layers.float.new(n) for n in EAR_UV)
    front = ears_mod.lateral()
    isl = head_islands(bm)
    main = max(isl, key=len)
    skull = list({v for f in main for v in f.verts})
    old = [comp for comp in isl if comp is not main
           and abs(sum((mw @ f.calc_center_median()).x for f in comp) / len(comp)) > 0.04]
    if not old:
        bm.free()
        return
    cos = [mw @ v.co for v in bm.verts]
    tree = BVHTree.FromPolygons(cos, [[v.index for v in f.verts] for f in main])
    pts, faces = ears_mod.mesh()
    Ln = E['long']
    for comp in old:
        vs = {v for f in comp for v in f.verts}
        box = _bbox([mw @ v.co for v in vs])
        side = 1 if box[0].x + box[1].x > 0 else -1
        weights, mat = dict(next(iter(vs))[dl]), comp[0].material_index
        z1 = box[1].z + E['top']
        z0, yf = z1 - Ln, box[0].y + E['front']
        tl = math.tan(math.radians(E['lean']))

        def skin(y, z):
            hit = tree.ray_cast(Vector((side * 0.3, y, z)), Vector((-side, 0, 0)))[0]
            return None if hit is None else hit.x * side
        # the head's side along the hinge (how it leans), and across the ear at its middle (how it turns)
        hs = [(z0 + Ln * k / 12, skin(yf + tl * Ln * (k / 12 - 0.5), z0 + Ln * k / 12)) for k in range(3, 11)]
        hs = [(z, x) for z, x in hs if x is not None]
        zm, xm = sum(z for z, _ in hs) / len(hs), sum(x for _, x in hs) / len(hs)
        lean_x = sum((z - zm) * (x - xm) for z, x in hs) / sum((z - zm) ** 2 for z, _ in hs)
        lean_x = max(-0.3, min(0.3, lean_x))
        a, b = (skin(yf + d, zm) for d in E['slope'])
        turn = math.atan2(b - a, E['slope'][1] - E['slope'][0]) if a is not None and b is not None else 0.0
        out = turn + math.radians(E['out'])
        ev = Vector((side * lean_x, tl, 1.0)).normalized()
        eu = Vector((side * math.sin(out), math.cos(out), 0.0))
        eu = (eu - ev * eu.dot(ev)).normalized()
        en = eu.cross(ev) * side
        O = Vector((side * (xm + lean_x * (z0 - zm) + E['rise']), yf - tl * Ln * 0.5, z0))
        # the head's skin under the ear: in, under the ear's face
        near = []
        for q in skull:
            r = mw @ q.co - O
            if -0.02 < r.dot(en) < 0.03 and -0.2 * Ln < r.dot(eu) < 0.8 * Ln and -0.2 * Ln < r.dot(ev) < 1.2 * Ln:
                near.append((q, r.dot(eu) / Ln, r.dot(ev) / Ln, r.dot(en)))
        if near:
            U, V = np.array([n[1] for n in near]), np.array([n[2] for n in near])
            keep = ears_mod.within(U, V) < EAR_UNDER['inside']
            low = ears_mod.height(U, V) * Ln - EAR_UNDER['under']
            for (q, _, _, w), k, t in zip(near, keep, low):
                if k and w > t:
                    q.co = q.co + inv.to_3x3() @ (en * float(t - w))
        new = []
        for i, (u, v, h, dark, join) in enumerate(pts):
            wu, wv, wh = ears_mod.warp(u, v, h, own)
            at = O + eu * (wu * Ln) + ev * (wv * Ln) + en * (wh * Ln)
            if join > 0.02:                                  # (the front edge: on the head's skin, a little under it)
                hit = tree.ray_cast(at + en * 0.03, -en, 0.06)[0]
                if hit is not None:
                    at = at.lerp(hit - en * EAR_UNDER['join'], join)
            q = bm.verts.new(inv @ at)
            for g, w in weights.items():
                q[dl][g] = w
            q[sh] = dark
            if i < front:
                q[on], q[lu], q[lv] = 1.0, u, v
            new.append(q)
        for f in faces:
            ring = [new[i] for i in (f if side > 0 else reversed(f))]
            nf = bm.faces.new(ring)
            nf.material_index = mat
            nf.smooth = True
    bmesh.ops.delete(bm, geom=[f for comp in old for f in comp], context='FACES')
    bm.normal_update()
    bm.to_mesh(ob.data)
    bm.free()


def head_face(ob, L, face, rig):
    """The eyes' and the mouth's relief (faces.py FORMS): two sheets let into the face before the nose is, their rows
    along the lids and the lips, every point moved in depth only (the drawn face is laid on from the front: it stays
    where it is).  Returns how far the eyes' middles now lie behind the smooth face (the glasses stay where they were)."""
    ez = eye_line(L, face)
    rot = ob.matrix_world.to_3x3()

    def shape(fy, i):
        def floor(x):
            # down from the mouth: where the face leans back more than 45 degrees, or turns from the front by 58
            z, step = ez + faces_mod.mouth_at(rig, face), 0.001
            while z > ez + faces_mod.mouth_at(rig, face) - 0.04:
                try:
                    dz = (fy(x, z - step) - fy(x, z)) / step
                    dx = (fy(x + step, z) - fy(x - step, z)) / (2 * step)
                except AttributeError:                       # (past the face)
                    break
                if dz > 1.0 or math.hypot(dx, dz) > 1.6:
                    break
                z -= step
            return z + 0.002 - ez
        return [[(x, ez + z, h) for x, z, h in row] for row in faces_mod.sheets(rig, face, floor)[i]]
    for i, name in enumerate(('eyes', 'mouth')):
        made, fy, bm = sheet_in(ob, lambda fy: shape(fy, i), name, deep=0.03)
        for f in made:
            if (rot @ f.normal).y > -0.02:
                raise SystemExit(f'{ob.name}: a face of the {name} looks away')
        bm.to_mesh(ob.data)
        bm.free()
    _, ex, _, _ = faces_mod.rim_frame(rig, face)
    return float(faces_mod.forms(rig, face, [ex], [glasses_line(L) - ez])[0])


def eye_line(L, face):
    return sum((b[0].z + b[1].z) / 2 for b in L['eyes']) / 2 + face.get('eyes_up', 0.0)


def glasses_line(L):
    """The height of the glasses' middle (faces.py draws them that far under the eye line: RIM_DZ)."""
    return (L['eyes'][0][0].z + L['eyes'][0][1].z) / 2 - 0.001
