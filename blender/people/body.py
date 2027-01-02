"""몸: 손가락, 다리와 팔의 길이 · 굵기, 가슴과 허리, 어깨선과 어깨 덮개 뼈"""
import math
import os

import bpy
from mathutils import Matrix, Quaternion, Vector

from .table import CLIPS
from .kit import _cos_interp, _rows, _shift, _skin_verts, _smooth, _table, rotate_about_head, use_action


UMC_FINGERS = ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb')
# A hand at rest is half closed. The packs' relaxed hand is a flat one with the fingers spread: each finger is bent
# further at the knuckle, the middle and the last joint (bones 2-4: bone 1 is the metacarpal, from the wrist to the
# knuckle, and bending it folds the palm), the little finger most, the thumb a little in under the palm.
FINGER_CURL = (20, 34, 22)                   # degrees
FINGER_MORE = {'Index': .8, 'Middle': 1.0, 'Ring': 1.12, 'Pinky': 1.25, 'Thumb': .45}
# The packs' build is a doll's: narrow shoulders (the joints 28 cm apart on the men, 21 cm on the women, where grown
# people have about 33 and 29 cm), short arms (span 1.56 m at 1.71 m of height) and the men's hip joints wide apart
# (22 cm for about 17).  Metres in the game's scale, each side: the shoulder joints out, the hip joints (and the feet
# under them) in; the upper arm and the forearm longer by `arm` (upper, fore: times the pack's).  The pack's upper arm
# is the short part (고증 4.13.5: joint to joint 17 cm on the men, under a forearm of 22): standing, the elbows were
# 5.5 cm and the fingertips 9 cm higher than a grown person's for the height.  Stretched evenly along each part
# (stretch_arms), not by moving the forearm out, which piled the whole gain into the elbow's bend.
# The women's upper arm less (1.20, not the men's 1.38): the wrists 4.3 cm under the hip joints, as the men's.
# The women's pack stands on long legs under a short trunk: the knees 2.6 cm and the hip joints 5 cm higher than a
# person's for the height (고증 4.13.6).  `legs` = (knee, hip joint) lowered (m), the ankles, the chest and all above
# it where they were: the shins and the thighs shorter, the trunk from the hip joints to the chest longer by as much
# (shorten_legs, by height in the T pose).
# The men's shoulder joints lay 10 cm under the shoulders' top, 3 - 4 cm lower than a person's: `up` raises them
# (m) along the hanging upper arm, the arm as it hangs left where it was (raise_joints).  Only 2 cm: at 3.5 an arm
# held out before the chest (a shot) stood 3.5 cm further up and out, and the shoulder's skin, the trunk's,
# stretched thin between (고증 4.13.5).
# Hands like gloves (a middle finger of 11.4 cm, 2.7 cm thick at its root, where a man's is about 8 by 2): the hand
# smaller about the wrist by `hand` (.88 left them 1.4 - 2.4 cm longer than a person's for the height: 고증 4.13.5),
# every finger again about its knuckle by `finger`.
# A neck 8.7 cm wide (men; 7 cm women) for about 11.5 and 9.5: wider by `neck` at its foot, less under the jaw (the
# head keeps its size).  The women's waist 21 cm wide under hips of 30: wider by `waist`, clothes and skin alike.
# The shoulders are a level board with the neck stood on it (from the neck's foot the outline runs out 8 cm in the
# first centimetre down): no trapezius.  `trap` raises what lies round the neck's foot, at its sides and behind it
# (not in front, where the collarbones are): by (m, the source's units) at the neck's own radius, easing to nothing
# at the outer radius (short of the shoulder joint: what the upper arm holds is left alone, or it would swing out
# with the arm), so the shoulder line runs up into the neck in a curve and less of the neck stands free.
# The men's trunk is a wedge: a chest of 30 cm over a waist of 26 and a pelvis of 23 - 25 cm at the hip joints (clothes
# and all), where a young man's waist is about 29 - 30 cm across and his hips 32 - 33: a cartoon's build.  `girth`
# widens the trunk by height, [(m over the hip joints, the source's units; how much wider)], eased between; `deep` is
# the share of that the trunk also grows from front to back, `seat` how much further the buttocks stand out behind
# at the hips' height.  By place, as the rest: a tee's hem, the waistband under it and the thighs' tops move as one,
# and the trousers are cut on what comes of it (cut_trousers).  The women: wider hips and more of a seat under a
# waist left narrow (`waist` less than it was).
# By the surveys' people (고증 4.13.7), not the packs' long-legged dolls nor the Western ratios used before:
# - legs: the crotch 0.456 (men) and 0.452 (women) of the height up, the knees 0.267 and 0.263: the men's knees and
#   hip joints lower too now, the women's further (the trousers' crotch stood 4 cm higher than a person's).
# - arm: the forearm was 1.5 cm longer than a person's (24.2 and 22.7 cm, elbow to wrist) over a short upper arm:
#   the elbow lower by as much, the wrist where it was.
# - thick: the arms thicker about their own line (thicken_arms).  A woman's forearm was 16.6 - 19.3 cm round (22.9)
#   and her wrist 11.8 - 12.8 (14.7); a man's bare forearm 24.8 (26.5).  Lengthened as they were, thin arms read as
#   long ones.  The men's sleeves are wide enough: bare skin alone (`cloth` 0).
# - the women's trunk: 72 - 74 cm round the bust (81.4): `chest` wider and deeper.  The waist and the hips are the
#   packs' as they were before (0.60 - 0.63 of the hips round the waist, the surveys' mean 0.73: the maker, 2026-12-13,
#   after a day at 0.69: 「허리, 엉덩이 비는 이전으로」).  `waist` is less than its old 0.08 and thinner from front to
#   back, for the wider chest reaches down to it: so the waist measures what it did.
BUILD = {'umc': dict(shoulder=.020, up=.020, hip=-.022, arm=(1.468, 1.081), hand=.80, finger=.88, neck=.25, waist=0.0, trap=(.030, .056, .140),
                     girth=[(-.24, 0), (-.16, .06), (-.08, .16), (-.02, .26), (.03, .26), (.08, .20), (.16, .15), (.26, .13),
                            (.34, .06), (.42, 0)], deep=.35, seat=.06, legs=(.020, .034),
                     thick=dict(by=(1.0, 1.0, 1.07, 1.06, 1.04), cloth=0.0)),
         'women': dict(shoulder=.030, hip=0.0, arm=(1.277, 1.081), hand=.80, finger=.88, neck=.22, waist=(.038, -.035), trap=(.024, .044, .125, 1.8),
                       girth=[(-.26, 0), (-.16, .06), (-.08, .11), (.0, .11), (.07, .05), (.13, 0)], deep=.2, seat=.20,
                       chest=(.29, .12, .09, .92), collar=(.075, .01, .12), legs=(.049, .080),
                       thick=dict(by=(1.0, 1.14, 1.14, 1.21, 1.15)))}
# The outfits' arms are not of one thickness: a body's own `thick` in place of the rig's (the women's sleeveless
# `Formal` top has the thinnest arms of the pack, 20.9 cm round the upper arm and 16.6 round the forearm; the men's
# `Adventurer` shirt has bare forearms of 22.8 cm where the polo shirts' are 24.8)
ARM_THICK = {('women', 'Formal'): dict(by=(1.0, 1.23, 1.26, 1.33, 1.25),
                                       # (its heel of the hand is the thinnest too, 11.4 cm round: TAPER's own for it)
                                       taper=dict(skin=[(0.95, 1.0), (1.0, 1.03), (1.05, 1.24), (1.1, 1.38), (1.2, 1.08), (1.3, 1.0)],
                                                  cloth=[(0.95, 1.0), (1.0, 1.0), (1.05, 1.13), (1.1, 1.30), (1.2, 1.08), (1.3, 1.0)])),
             ('umc', 'Adventurer'): dict(by=(1.0, 1.0, 1.14, 1.15, 1.11), cloth=0.0)}
# The pack's wave and reach (the other clips are motion capture, blender/mocap.py) are whole-body clips of a stance
# of their own: the feet nearer each other and one turned out 59 degrees, the knees bent 16 - 31 degrees (9 - 12
# standing), the women's feet not keyed at all.  A person who waved slid both feet and sank on the way into the clip
# and out of it.  Only the arm that gestures is taken from them now, and what the head does over the clip's first
# frame; everything else stands as the standing clip does (gesture_on_idle).  clip -> the side of that arm
GESTURES = {'emote-yes': 'L', 'interact-right': 'R'}


def is_umc_finger(name):
    return name.startswith(UMC_FINGERS)


def relax_fingers(arm, meshes, rig, s, thick=None):
    """Make the fingers' pose in the first idle frame (a relaxed hand), bent further (FINGER_CURL), their rest pose, and
    the build of BUILD the rest of the shoulders, arms, hips and feet: in the meshes and the bones.  The clips need no
    finger channels (the rig drops them), and the rig and every person of it do the same, so they match.
    s: the scale the rig is baked to afterwards (BUILD is in the game's metres)."""
    idle = bpy.data.actions.get(CLIPS[rig]['idle'])
    if idle is None:
        raise SystemExit('no idle action for the fingers')
    use_action(arm, idle)
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()
    basis = {pb.name: pb.matrix_basis.copy() for pb in arm.pose.bones if is_umc_finger(pb.name)}
    use_action(arm, None)
    # (a connected bone takes no translation in a pose: the ones moved below let go of their parents' tails)
    moved = [n + side for n in ('UpperArm.', 'LowerArm.', 'Wrist.', 'UpperLeg.') for side in 'LR']
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for n in moved:
        arm.data.edit_bones[n].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones:
        pb.matrix_basis = basis.get(pb.name, Matrix.Identity(4))
    bpy.context.view_layer.update()
    P = arm.pose.bones
    for pb in P:                                   # (parents first)
        if not is_umc_finger(pb.name):
            continue
        finger = next(f for f in UMC_FINGERS if pb.name.startswith(f))
        k = int(pb.name[len(finger)]) - 2
        if k < 0 or k > 2:
            continue
        side = 1 if pb.name.endswith('L') else -1
        deg = FINGER_CURL[k] * FINGER_MORE[finger]
        # the T pose, palms down: the fingers bend down about the model's front-back axis, the thumb in about the upright
        rotate_about_head(pb, 'Z' if finger == 'Thumb' else 'Y', (-side if finger == 'Thumb' else side) * deg)
    b = BUILD[rig]
    for side, sx in (('L', 1), ('R', -1)):
        ua, wr = P['UpperArm.' + side], P['Wrist.' + side]
        _shift(ua, Vector((sx * b['shoulder'] / s, 0, 0)))
        if b['hip']:
            for n in ('UpperLeg.', 'Foot.', 'PT.'):
                if P.get(n + side):
                    _shift(P[n + side], Vector((sx * b['hip'] / s, 0, 0)))
        wr.scale = (b['hand'],) * 3                                   # (after the shifts: they set the whole matrix)
        for finger in UMC_FINGERS:
            P[f'{finger}2.{side}'].scale = (b['finger'],) * 3
    bpy.context.view_layer.update()
    for ob in meshes:
        mod = next(m for m in ob.modifiers if m.type == 'ARMATURE')
        name = mod.name
        bpy.ops.object.select_all(action='DESELECT')
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.modifier_apply(modifier=name)
        m = ob.modifiers.new(name, 'ARMATURE')
        m.object = arm
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.armature_apply(selected=False)          # (every other bone is at rest)
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    shorten_legs(arm, meshes, b.get('legs'), s)
    stretch_arms(arm, meshes, b['arm'])
    thicken_arms(arm, meshes, thick or b.get('thick'), rig)
    raise_joints(arm, meshes, rig, s)


def shorten_legs(arm, meshes, legs, s):
    """The knees and the hip joints lower by legs = (knee, hip) (m, BUILD), the ankles and the chest's joint and all
    above it as they were: every point of the meshes and every bone's head and tail moved down by a height map, eased
    in straight lines between those four heights (the shin, the thigh shortened; the belly, the waist and the pelvis
    stretched).  In the T pose, where the legs stand upright and the arms lie over the chest's joint."""
    if not legs:
        return
    aw = arm.matrix_world.copy()
    B = arm.data.bones
    z = lambda n: (aw @ B[n].head_local).z
    # (the shin's bone is a stub under the knee: the foot's joint, at the sole, stands for the ankle)
    knots = [(z('Foot.L'), 0.0), (z('LowerLeg.L'), -legs[0] / s), (z('UpperLeg.L'), -legs[1] / s),
             (z('Chest'), 0.0)]

    def dz(h):
        if h <= knots[0][0] or h >= knots[-1][0]:
            return 0.0
        for (h0, d0), (h1, d1) in zip(knots, knots[1:]):
            if h <= h1:
                return d0 + (d1 - d0) * (h - h0) / (h1 - h0)
        return 0.0
    for ob in meshes:
        mw = ob.matrix_world.copy()
        mi = mw.inverted()
        for v in ob.data.vertices:
            c = mw @ v.co
            d = dz(c.z)
            if d:
                v.co = mi @ Vector((c.x, c.y, c.z + d))
        ob.data.update()
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    ai = aw.inverted()
    new = {}
    for b in arm.data.edit_bones:
        h, t = aw @ b.head, aw @ b.tail
        new[b.name] = (ai @ Vector((h.x, h.y, h.z + dz(h.z))), ai @ Vector((t.x, t.y, t.z + dz(t.z))), b.roll)
    for n, (h, t, r) in new.items():
        eb = arm.data.edit_bones[n]
        eb.head, eb.tail, eb.roll = h, t, r
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.context.view_layer.update()


def _hang(arm, rig):
    """Each upper arm turned down from the T pose to hang as shoulder_line has it (SHOULDER `out` degrees off the
    upright): {side: (its matrix in the armature's space, rest to pose)}.  Leaves the pose so."""
    P, out = arm.pose.bones, {}
    for side, sx in (('L', 1), ('R', -1)):
        ua, la = P['UpperArm.' + side], P['LowerArm.' + side]
        d = la.head - ua.head
        rotate_about_head(ua, 'Y', sx * (90 - SHOULDER[rig]['out'] + math.degrees(math.atan2(d.z, abs(d.x)))))
        out[side] = ua.matrix @ ua.bone.matrix_local.inverted()
    return out


def raise_joints(arm, meshes, rig, s):
    """The shoulder joints `up` (BUILD, m) higher along the upper arm as it hangs, the arm as it hangs where it was:
    with the arms down (_hang) the mesh is posed on the old bones, the arm's bones are moved (the joint up the arm,
    the elbow and all below it as the hanging arm carries them back to the T pose) and the mesh un-posed on the new.
    So standing nothing moves; in the T pose the arm comes out of the shoulder higher and further out, and an arm
    that swings or lifts turns about a point under the shoulder's top, not beside the chest."""
    up = BUILD[rig].get('up', 0.0)
    if not up:
        return
    aw = arm.matrix_world.copy()
    ai = aw.inverted()
    old = _hang(arm, rig)
    B = arm.data.bones
    new, shift = {}, {}
    for side, M in old.items():
        J = B['UpperArm.' + side].head_local.copy()
        E = M @ B['LowerArm.' + side].head_local
        D = (J - E).normalized() * (up / s)                  # (armature space: aw holds no scale)
        R = M.to_3x3()
        shift[side] = (J, D, D - R.inverted() @ D)
        Jn = J + D
        new[side] = Matrix.Translation(Jn) @ R.to_4x4() @ Matrix.Translation(-Jn)
    for ob in meshes:
        to_arm = ai @ ob.matrix_world
        back = to_arm.inverted()
        sides = {g.index: _arm_chain(g.name) for g in ob.vertex_groups}
        for v in ob.data.vertices:
            w, tot = {'L': 0.0, 'R': 0.0}, 0.0
            for g in v.groups:
                tot += g.weight
                sd = sides.get(g.group)
                if sd:
                    w[sd] += g.weight
            if tot < 1e-6 or w['L'] + w['R'] <= 0:
                continue
            Bo, Bn = Matrix.Diagonal((0, 0, 0, 0)), Matrix.Diagonal((0, 0, 0, 0))
            for sd in 'LR':
                Bo += old[sd] * (w[sd] / tot)
                Bn += new[sd] * (w[sd] / tot)
            rest = 1 - (w['L'] + w['R']) / tot
            Bo += Matrix.Identity(4) * rest
            Bn += Matrix.Identity(4) * rest
            v.co = back @ (Bn.inverted() @ (Bo @ (to_arm @ v.co)))
        ob.data.update()
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    for b in eb:
        side = _arm_chain(b.name)
        if not side:
            continue
        J, D, G = shift[side]
        if b.name == 'UpperArm.' + side:
            b.head = J + D
            b.tail = b.tail + G
        else:
            b.head, b.tail = b.head + G, b.tail + G
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.context.view_layer.update()


def _arm_chain(name):
    """'L' / 'R' for a bone of an arm from the upper arm down (the hand and the fingers too), else None."""
    if name.startswith(('UpperArm.', 'LowerArm.', 'Wrist.')) or is_umc_finger(name):
        return name[-1] if name[-2:] in ('.L', '.R') else None
    return None


def stretch_arms(arm, meshes, k):
    """The upper arm and the forearm longer by k = (upper, fore), each evenly along its length, in the rest pose: a
    point of the mesh goes out along the arm by the gain up to where it lies (its place along the upper arm, then along
    the forearm), times its weight on the arm's bones; the bones' heads and tails alike.  So the hand moves out whole and
    the shoulder, where the arm's weight runs out into the trunk's, not at all."""
    ku, kf = k
    if abs(ku - 1) < 1e-6 and abs(kf - 1) < 1e-6:
        return
    aw = arm.matrix_world.copy()
    B = arm.data.bones
    field = {}
    for side in 'LR':
        S, E, W = (aw @ B[n + side].head_local for n in ('UpperArm.', 'LowerArm.', 'Wrist.'))
        u1, u2 = E - S, W - E
        L1, L2 = u1.length, u2.length
        u1, u2 = u1 / L1, u2 / L2
        dU, dF = u1 * L1 * (ku - 1), u2 * L2 * (kf - 1)

        def gain(c, S=S, E=E, u1=u1, u2=u2, L1=L1, L2=L2, dU=dU, dF=dF):
            t1 = min(1.0, max(0.0, (c - S).dot(u1) / L1))
            t2 = min(1.0, max(0.0, (c - E).dot(u2) / L2))
            return dU * t1 + dF * t2
        field[side] = gain
    for ob in meshes:
        mw = ob.matrix_world.copy()
        mi = mw.inverted()
        sides = {g.index: _arm_chain(g.name) for g in ob.vertex_groups}
        for v in ob.data.vertices:
            w = {'L': 0.0, 'R': 0.0}
            for g in v.groups:
                sd = sides.get(g.group)
                if sd:
                    w[sd] += g.weight
            side = 'L' if w['L'] >= w['R'] else 'R'
            if w[side] <= 0:
                continue
            c = mw @ v.co
            v.co = mi @ (c + field[side](c) * min(1.0, w[side]))
        ob.data.update()
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    ai = aw.inverted()
    eb = arm.data.edit_bones
    new = {}
    for b in eb:
        side = _arm_chain(b.name)
        if side:
            h, t = aw @ b.head, aw @ b.tail
            new[b.name] = (ai @ (h + field[side](h)), ai @ (t + field[side](t)), b.roll)
    for n, (h, t, r) in new.items():
        eb[n].head, eb[n].tail, eb[n].roll = h, t, r
    bpy.ops.object.mode_set(mode='OBJECT')


# The packs' forearm is a club: a man's bare one is as thick as under the elbow down to 0.6 of its length (26 - 27 cm
# round), comes down to the wrist (16.8 cm) over the rest, and is thinnest (15.2 cm, 3.6 cm deep) 2 - 3 cm past the
# wrist joint, in the heel of the hand; the women's heel is 11.4 - 12.4 cm round under a wrist of 14.4.  An arm is
# thickest under the elbow, where the muscles' bellies are, tapers evenly over the tendons to the wrist, which is its
# thinnest place, and widens again into the heel of the hand.
# TAPER: the girth's factor by the place along elbow (0) - wrist (1) - hand, by rig, for bare skin and for cloth (a
# sleeve keeps its width: only what is drawn tight over the wrist and the heel is let out with them).  The survey's
# girths at the elbow, the thickest place and the wrist stay what they were (고증 4.13.7)
TAPER = {'umc': dict(skin=[(0.25, 1.0), (0.4, 0.93), (0.5, 0.90), (0.6, 0.88), (0.7, 0.865), (0.8, 0.86), (0.9, 0.91),
                           (1.0, 1.0), (1.05, 1.10), (1.1, 1.14), (1.2, 1.06), (1.3, 1.0)]),
         'women': dict(skin=[(0.3, 1.0), (0.4, 0.97), (0.5, 0.93), (0.6, 0.90), (0.7, 0.91), (0.8, 0.925), (0.9, 0.96),
                             (1.0, 1.03), (1.05, 1.10), (1.1, 1.22), (1.2, 1.05), (1.3, 1.0)],
                       cloth=[(0.95, 1.0), (1.0, 1.03), (1.05, 1.17), (1.1, 1.22), (1.2, 1.05), (1.3, 1.0)])}


def thicken_arms(arm, meshes, thick, rig=None):
    """The arms thicker about their own line by thick = `by` (at the shoulder joint, half way down the upper arm, at the
    elbow, a third down the forearm, at the wrist; times what they are): in the rest pose every point of an arm goes out from the line shoulder joint - elbow - wrist by the gain
    where it lies along it, times its weight on the arm's bones (so nothing at the shoulder, where the trunk's weight
    takes over; the hand, beyond the wrist, by the wrist's).  `bare`, `cloth`: how much of the gain bare skin and
    cloth take (a man's sleeve is wide enough as it is)."""
    if not thick:
        return
    aw = arm.matrix_world.copy()
    B = arm.data.bones
    taper = {} if os.environ.get('SO_NO_TAPER') or thick.get('taper') is False else {**TAPER.get(rig, {}), **(thick.get('taper') or {})}
    k0, k1, k2, k3, k4 = thick['by']
    bare, cloth = thick.get('bare', 1.0), thick.get('cloth', 1.0)
    for ob in meshes:
        mw = ob.matrix_world.copy()
        mi = mw.inverted()
        skin = _skin_verts(ob.data)
        for side in 'LR':
            S, E, W = (aw @ B[n + side].head_local for n in ('UpperArm.', 'LowerArm.', 'Wrist.'))
            held = {g.index for g in ob.vertex_groups if g.name in ('UpperArm.' + side, 'LowerArm.' + side)}
            hand = {g.index for g in ob.vertex_groups if g.name == 'Wrist.' + side or (is_umc_finger(g.name) and g.name.endswith(side))}
            for v in ob.data.vertices:
                w = sum(g.weight for g in v.groups if g.group in held)
                wh = sum(g.weight for g in v.groups if g.group in hand)
                if w + wh <= 0:
                    continue
                c = mw @ v.co
                t1 = (c - S).dot(E - S) / (E - S).length_squared
                t2 = (c - E).dot(W - E) / (W - E).length_squared
                if t2 <= 0:
                    t = max(0.0, min(1.0, t1))
                    q = S.lerp(E, t)
                    k = k0 + (k1 - k0) * _smooth(0.0, 0.5, t) if t < 0.5 else k1 + (k2 - k1) * _smooth(0.5, 1.0, t)
                else:
                    t = min(1.0, t2)
                    q = E.lerp(W, t)
                    k = k2 + (k3 - k2) * _smooth(0.0, 0.33, t) if t < 0.33 else k3 + (k4 - k3) * _smooth(0.33, 1.0, t)
                    if t2 > 1:                 # (the hand: the wrist's gain where it leaves the wrist, none past it)
                        k = 1 + (k4 - 1) * (1 - _smooth(1.0, 1.0 + 0.03 / (W - E).length, t2))
                gain = (k - 1) * (bare if v.index in skin else cloth) * min(1.0, w + wh)
                # (the forearm's taper: TAPER, on top of the gain)
                tap = taper.get('skin' if v.index in skin else 'cloth')
                m = 1 + (_table(tap, t2) - 1) * min(1.0, w + wh) if tap and t2 > 0 else 1.0
                v.co = mi @ (q + (c - q) * (1 + gain) * m)
        ob.data.update()


def hold_chest(ob, arm, C):
    """The women's pack hangs the upper chest on the collar bones (at the armpits' height 0.8 of a vertex is theirs,
    the men's far less): with the arms let down the collar bones tip down and draw the chest in (25.6 cm in the T pose,
    22.8 standing: narrower than the waist), with the arms out in talk they spread it to 28.9.  C: (below, above, floor)
    - the collar bones keep their share from `above` under the shoulder joints up and out past the joints, lose it down
    to `below` under them (all but `floor`), and what they lose goes to the spine's bones the vertex has (else Chest).
    By place, in the source's T pose."""
    if not C:
        return
    mw = ob.matrix_world
    js = arm.matrix_world @ arm.data.bones['UpperArm.L'].head_local
    col = {g.index for g in ob.vertex_groups if g.name.startswith('Shoulder.')}
    spine = {g.index for g in ob.vertex_groups if g.name in ('Chest', 'Torso', 'Abdomen', 'Neck')}
    if not col:
        return
    chest = ob.vertex_groups.get('Chest') or ob.vertex_groups.new(name='Chest')
    for v in ob.data.vertices:
        ws = {g.group: g.weight for g in v.groups if g.weight > 0}
        held = sum(w for gi, w in ws.items() if gi in col)
        if held < 1e-6:
            continue
        c = mw @ v.co
        keep = max(C[2], _smooth(js.z - C[0], js.z - C[1], c.z), _smooth(abs(js.x) - .02, abs(js.x) + .02, abs(c.x)))
        if keep >= 1:
            continue
        free = held * (1 - keep)
        rest = {gi: w for gi, w in ws.items() if gi in spine}
        tot = sum(rest.values())
        for gi in col & ws.keys():
            ob.vertex_groups[gi].add([v.index], ws[gi] * keep, 'REPLACE')
        if tot > 1e-6:
            for gi, w in rest.items():
                ob.vertex_groups[gi].add([v.index], w + free * w / tot, 'REPLACE')
        else:
            chest.add([v.index], free, 'REPLACE')


# The packs hang a top's collar partly on the arms (0.13 - 0.17 of a point 2 cm off the neck is the upper arm's, whose
# joint lies 10 cm out and 10 cm under it): with the arms let down from the T pose the sides of the collar swing 2.5 cm
# out and a round neck 13 cm across stands 19 cm wide, twice the neck's width.  HOLD: what of the top lies within
# the first radius of the neck's axis (m, the source's units, in the T pose) gives the arms' share to the chest, all
# of it, easing to none of it at the second; down to `under` below the neck's joint.
HOLD = {'umc': dict(r=(.090, .135), under=.10), 'women': dict(r=(.085, .125), under=.10)}


def hold_collar(ob, arm, C):
    cn = arm.matrix_world @ arm.data.bones['Neck'].head_local
    mw = ob.matrix_world
    arms = {g.index for g in ob.vertex_groups if g.name.startswith(('UpperArm.', 'LowerArm.'))}
    if not arms:
        return
    chest = ob.vertex_groups.get('Chest') or ob.vertex_groups.new(name='Chest')
    for v in ob.data.vertices:
        ws = {g.group: g.weight for g in v.groups if g.weight > 0}
        held = sum(w for gi, w in ws.items() if gi in arms)
        if held < 1e-6:
            continue
        c = mw @ v.co
        keep = max(_smooth(*C['r'], math.hypot(c.x - cn.x, c.y - cn.y)), 1 - _smooth(cn.z - C['under'], cn.z - C['under'] + .03, c.z))
        if keep >= 1:
            continue
        for gi in arms & ws.keys():
            ob.vertex_groups[gi].add([v.index], ws[gi] * keep, 'REPLACE')
        chest.add([v.index], ws.get(chest.index, 0.0) + held * (1 - keep), 'REPLACE')


# ---------- the women's bust ----------
# The pack's bust is a shelf across the chest whose side view is a triangle: a line down from the collarbone to a
# corner 8 cm under the shoulder joints, and a straight line back from it to the ribs at 45 degrees, on rows of
# points 2 - 4 cm apart.  Seen from the side it is a point.  The faces there are cut finer and the side view is
# redrawn, every upright section for itself: over the chest wall (the line between the surface at `top` and at
# `under`, heights under the shoulder joints) it stands as far out as the pack's did there (x `out`), at `apex`; it
# comes up to that from above as a quarter of a sine and turns back underneath in a round (`round`: 0.5 a quarter of
# an ellipse, 1 a parabola).  Across the chest the shelf is the pack's; `fade`: by the armholes nothing moves.
# A person's own `bust` makes it stand further out (between the armholes) and reach a little lower.
# Lengths in the source's units (x 0.90 in the game).
BUST = dict(top=0.0, under=0.128, apex=0.078, out=0.86, round=0.70, fade=(0.098, 0.117), cuts=2)


def round_bust(ob, arm, size=1.0):
    import bmesh
    from mathutils.bvhtree import BVHTree
    B = BUST
    me, mw = ob.data, ob.matrix_world.copy()
    inv = mw.inverted()
    head = lambda name: arm.matrix_world @ arm.data.bones[name].head_local
    js, cn = head('UpperArm.L'), head('Neck')
    top, reach = B['top'], B['fade'][1]
    under = B['under'] + 0.030 * (size - 1)
    apex = B['apex'] + 0.016 * (size - 1)
    bm = bmesh.new()
    bm.from_mesh(me)
    w = lambda v: mw @ v.co
    front = lambda c: c.y < cn.y - 0.04 and abs(c.x) < reach and top - 0.012 < js.z - c.z < under + 0.012
    faces = [f for f in bm.faces if all(front(w(v)) for v in f.verts)]
    edges = sorted({e for f in faces for e in f.edges}, key=lambda e: e.index)
    bmesh.ops.subdivide_edges(bm, edges=edges, cuts=B['cuts'], use_grid_fill=True)
    bm.verts.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    back = inv.to_3x3() @ Vector((0, 1, 0))

    def surface(x, dz):
        # the front of the top, seen from the front (three rays: one through a point of the mesh can slip between
        # the faces round it and come back with the person's back)
        ys = []
        for ox, oz in ((0.0, 0.0), (0.0004, 0.0003), (-0.0003, -0.0004)):
            hit = tree.ray_cast(inv @ Vector((x + ox, cn.y - 0.6, js.z - dz + oz)), back)[0]
            if hit:
                ys.append((mw @ hit).y)
        return min(ys) if ys else None
    n = 24
    moved = {}
    for v in bm.verts:
        c = w(v)
        dz, ax = js.z - c.z, abs(c.x)
        if not (c.y < cn.y - 0.04 and ax < reach and top < dz < under):
            continue
        col = [surface(c.x, top + (under - top) * i / n) for i in range(n + 1)]
        ys = surface(c.x, dz)
        if ys is None or None in col:
            continue
        wall = lambda d: col[0] + (col[n] - col[0]) * (d - top) / (under - top)
        out = max(wall(top + (under - top) * i / n) - col[i] for i in range(n + 1))       # (the pack's shelf here)
        mid = 1 - _smooth(*B['fade'], ax)
        out *= B['out'] + (size - 1) * mid
        t = (dz - apex) / ((apex - top) if dz < apex else (under - apex))
        h = math.cos(math.pi / 2 * t) if t < 0 else (1 - t * t) ** B['round']
        moved[v] = (wall(dz) - out * h - ys) * mid
    for v, dy in moved.items():
        c = w(v)
        c.y += dy
        v.co = inv @ c
    bm.to_mesh(me)
    bm.free()
    me.update()


def shape_body(ob, arm, rig, neck=1.0, trunk=1.0):
    """The neck, the trapezius, the waist and the trunk's girth of BUILD on one part of a person, in the source's T
    pose: the bones stay where they are.  Both by place alone (the height, and for the neck how far from its axis), so that the head's neck, the neck's
    foot on the body, the collar round it and the hair on it move as one: by the bones' weights the neck stood out
    over its own foot (a step half way up) and through the rim of a tee's collar."""
    b = BUILD[rig]
    me, mw = ob.data, ob.matrix_world.copy()
    inv = mw.inverted()
    head = lambda name: arm.matrix_world @ arm.data.bones[name].head_local
    cn, zh = head('Neck'), head('Head').z
    zn = cn.z
    zw, sw = (head('Abdomen').z + head('Torso').z) / 2, 0.09
    tr = b.get('trap')
    arms = {g.index for g in ob.vertex_groups if g.name.startswith(('UpperArm.', 'LowerArm.', 'Wrist.'))}
    girth, zj = b.get('girth'), head('UpperLeg.L').z
    chest, js = b.get('chest'), head('UpperArm.L')
    waist = b['waist'] if isinstance(b['waist'], tuple) else (b['waist'], .3 * b['waist'])      # (wider, deeper)
    if trunk != 1.0:               # (a person's own: so much of the rig's widening of the chest and the waist)
        chest = chest and (chest[0] * trunk,) + tuple(chest[1:])
        waist = (waist[0] * trunk, waist[1] * trunk)
    hold_chest(ob, arm, b.get('collar'))
    for v in me.vertices:
        c = mw @ v.co
        if chest and abs(c.x) < .3:
            # the rib cage wider about the bust's height (not the arms: nothing past the shoulder joints), and deeper
            # by chest[3] of that
            f = chest[0] * math.exp(-((c.z - (js.z - chest[1])) / chest[2]) ** 2) * (1 - _smooth(abs(js.x), abs(js.x) + .05, abs(c.x)))
            c.x *= 1 + f
            c.y = cn.y + (c.y - cn.y) * (1 + (chest[3] if len(chest) > 3 else .25) * f)
        if girth and abs(c.x) < .3 and girth[0][0] < c.z - zj < girth[-1][0]:
            f = _cos_interp(girth, c.z - zj)
            c.x *= 1 + f
            c.y = cn.y + (c.y - cn.y) * (1 + b['deep'] * f)
            if c.y > cn.y:                          # (the buttocks: behind the middle, about the hip joints' height)
                c.y = cn.y + (c.y - cn.y) * (1 + b['seat'] * _smooth(-.20, -.06, c.z - zj) * (1 - _smooth(.02, .14, c.z - zj)))
        if waist[0] and abs(c.x) < .3:
            f = math.exp(-((c.z - zw) / sw) ** 2)
            c.x *= 1 + waist[0] * f
            c.y = cn.y + (c.y - cn.y) * (1 + waist[1] * f)
        if b['neck'] and zn - .05 < c.z < zh + .02:
            # all of it from the collarbone up, less under the jaw (the head keeps its size), nothing a hand's width out
            up = _smooth(zn - .05, zn - .015, c.z) * (1 - .7 * _smooth((zn + zh) / 2, zh, c.z)) * (1 - _smooth(zh, zh + .02, c.z))
            f = b['neck'] * neck * up * (1 - _smooth(.075, .11, math.hypot(c.x, c.y - cn.y)))
            c.x *= 1 + f
            c.y = cn.y + (c.y - cn.y) * (1 + .5 * f)
        if tr and zn - .08 < c.z < zh + .03:
            r = math.hypot(c.x, c.y - cn.y)
            if r < tr[2]:
                # (full from the collarbones up to the neck's foot, fading up the neck so slowly that nothing folds)
                up = _smooth(zn - .08, zn - .035, c.z) * (1 - _smooth(zn, zh + .03, c.z)) * _smooth(-.055, -.012, c.y - cn.y)
                held = sum(g.weight for g in v.groups if g.group in arms)
                # (tr[3]: the fall from the neck out, 1.8 steep by the neck and shallow toward the shoulder, as the
                # muscle's line is; without it an even S)
                fall = (1 - _smooth(tr[1], tr[2], r)) if len(tr) < 4 else max(0.0, 1 - (r - tr[1]) / (tr[2] - tr[1])) ** tr[3] if r > tr[1] else 1.0
                c.z += tr[0] * fall * up * (1 - min(1.0, held))
        v.co = inv @ c


# ---------- an even arm ----------
# The men's pack models the arm as muscle under the cloth: thick at the biceps, drawn in at the elbow (4.4 cm from the
# axis on a long-sleeved tee), out again on the forearm (5.8 cm) and in to the wrist.  And the top of a sleeve runs
# out level from the shoulder for 5 cm, 10 cm over the axis, and drops to 6 cm at once: a ledge, which stands out as
# a puffed cap over a groove when the arm hangs.  A sleeve hangs as a tube, and an arm at rest is not flexed.
# The thickness along the arm, on every side of it for itself (the mean distance from the axis, shoulder joint to
# elbow to wrist, of the points within EVEN['near'] along the arm and `round` radians round it), is brought `by` of
# the way to a straight taper fitted to it beyond `cap`, and from the joint to `cap` to an even slope down from what
# the shoulder has at the joint; every point moves to or from the axis by what its place asks, cloth and bare skin
# each for themselves (a short sleeve keeps its hem off the arm).  A short sleeve has no length to fit a taper to
# (fitted to its hem alone the line ran out to a balloon at the shoulder): it goes straight from the joint to its hem.
# Nothing moves at the joint itself or by the wrist (`wrist`: m from it, where it fades and where it is nothing).
EVEN = dict(by=(1.0, 0.6), near=0.016, round=0.7, cap=0.10, wrist=(0.065, 0.025), knob=0.78, slope=0.07)    # (by: cloth, skin)


def even_arms(ob, arm):
    me, mw = ob.data, ob.matrix_world.copy()
    inv = mw.inverted()
    head = lambda name: arm.matrix_world @ arm.data.bones[name].head_local
    skin = _skin_verts(me)
    E = EVEN
    for side in ('L', 'R'):
        held = {g.index for g in ob.vertex_groups if g.name in ('UpperArm.' + side, 'LowerArm.' + side)}
        a, b, c = head('UpperArm.' + side), head('LowerArm.' + side), head('Wrist.' + side)
        la, lb = (b - a).length, (c - b).length

        def place(p):
            """How far along the arm p is, the point of the axis there and how far p is from it."""
            best = None
            for p0, p1, s0, lo, hi in ((a, b, 0.0, -1.0, 1.0), (b, c, la, 0.0, 1.0)):
                t = max(lo, min(hi, (p - p0).dot(p1 - p0) / (p1 - p0).length_squared))
                q = p0.lerp(p1, t)
                if best is None or (p - q).length < best[2]:
                    best = (s0 + t * (p1 - p0).length, q, (p - q).length)
            return best
        # the shoulder's top: the joint lies 9.5 cm under it, so what the arm carries of it swings out as a knob when
        # the arm hangs.  Lower toward the joint (to `knob` of its height over the axis, on the upper side only)
        near = held | {g.index for g in ob.vertex_groups if g.name == 'Shoulder.' + side}
        d = (b - a).normalized()
        for v in me.vertices:
            if sum(g.weight for g in v.groups if g.group in near) < 0.15:
                continue
            p = mw @ v.co
            sv = (p - a).dot(d)
            q = a + d * sv
            up = (p.z - q.z) / max((p - q).length, 1e-6)
            if -E['slope'] < sv < E['cap'] and up > 0:
                f = 1 - (1 - E['knob']) * up * _smooth(-E['slope'], 0.0, sv)
                v.co = inv @ (q + (p - q) * f)
        pts = {}
        for v in me.vertices:
            w = sum(g.weight for g in v.groups if g.group in held)
            if w < 0.3:
                continue
            p = mw @ v.co
            sv, q, r = place(p)
            if 0 < sv < la + lb and r > 1e-4:
                pts[v.index] = (sv, q, r, _smooth(0.3, 0.55, w), math.atan2(p.z - q.z, p.y - q.y))
        for kind in (True, False):
            mine = {i: x for i, x in pts.items() if (i in skin) == kind}
            if len(mine) < 12:
                continue
            ss = [x[0] for x in mine.values()]
            s0, s1 = min(ss), max(ss)
            if s1 - s0 < 0.10:
                continue
            short = not kind and s1 < la + 0.02          # (a short sleeve: the cloth ends before the elbow)
            out = {}
            for i, (sv, q, r, w, th) in mine.items():
                # the others by how nearly they lie on this point's side of the arm (the top, the front ...)
                rnd = [(math.exp(-(((x[4] - th + math.pi) % (2 * math.pi) - math.pi) / E['round']) ** 2), x[0], x[2])
                       for x in mine.values()]

                def here(at):
                    wts = [(g * math.exp(-((x - at) / E['near']) ** 2), y) for g, x, y in rnd]
                    tot = sum(g for g, _ in wts)
                    return sum(g * y for g, y in wts) / tot if tot > 1e-9 else None
                if short:
                    # no length of arm to fit a taper to: straight from what the shoulder has at the joint to the hem
                    a0, a1 = here(s0), here(s1)
                    if a0 is None or a1 is None:
                        continue
                    goal = a0 + (a1 - a0) * (sv - s0) / (s1 - s0)
                    out[i] = q + (mw @ me.vertices[i].co - q) * (1 + (goal / here(sv) - 1) * E['by'][kind] * w)
                    continue
                # the straight taper of that side: least squares on what lies between the shoulder's cap and the wrist
                fit = [(g, x, y) for g, x, y in rnd if E['cap'] < x < la + lb - E['wrist'][1]]
                n = sum(g for g, _, _ in fit)
                if n < 1e-6:
                    continue
                ms, mr = sum(g * x for g, x, _ in fit) / n, sum(g * y for g, _, y in fit) / n
                var = sum(g * (x - ms) ** 2 for g, x, _ in fit)
                k = sum(g * (x - ms) * (y - mr) for g, x, y in fit) / var if var > 1e-9 else 0.0
                line = lambda at: mr + k * (at - ms)
                top = here(s0) if s0 < 0.03 else None        # (what the shoulder stands over the taper at the joint)
                goal = line(sv) + (max(0.0, top - line(s0)) * (1 - _smooth(s0, E['cap'], sv)) if top else 0.0)
                m = E['by'][kind] * w * (1 - _smooth(la + lb - E['wrist'][0], la + lb - E['wrist'][1], sv))
                out[i] = q + (mw @ me.vertices[i].co - q) * (1 + (goal / here(sv) - 1) * m)
            for i, p in out.items():
                me.vertices[i].co = inv @ p
    me.update()


# ---------- the shoulder line ----------
# With the arms down, seen from the front (reference/고증 4.13.1): the men's shoulder ran from the neck to over the
# joint, 6.9 cm above it, and fell from there at 45 degrees to the arm: a round, drooping tip (3.6 cm over the joint
# where the bone's end is, 3.5 cm outside it).  The women's fell 32 degrees from the neck to a tip 2.2 cm over the
# joint, and the arm stood out from under it: 37.5 cm across the upper arms.  A shoulder's line runs down from the
# neck in a hollow, twenty-odd degrees, to the bone's end 4 to 5 cm over the joint, and the arm's muscle rounds the
# corner under that (rough figures of the human build: no survey was found).
# The shape is set where it is seen: the arms are put down (`out` degrees off upright, as the standing clips hold
# them), every point is taken to where its bones carry it, moved there, and brought back to the T pose by the same
# bones (what the upper arm holds turns with it: a lift made in the T pose swung out as a knob).  The moves are
# `handles`: (m outside the joint, m over it; m out, m up; reach m), each fading as a bell about its place in the
# plane seen from the front, and from front to back over the shoulder's crest only (`crest`: all of it within so far
# of the joint, nothing from so far: lifted with the crest, a top's edge in front of and behind the arm stood over
# the sleeve as a shelf).  The game's metres.  A person's own `shoulders`: `square` scales what the handles raise
# (more: a leveller line, a firmer corner), `broad` is added to what they move out.
# Kept small: a lift of 1.6 cm at the corner made a jacket's shoulder a peak and a hood's seam a ledge with a dark
# groove under it, and easing the corner afterwards (by its neighbours in the mesh, or by the distance from the
# joint's axis) moved the knots of small faces at a seam through each other or pushed the shoulder's front and back
# out over the sleeve.  The pack's own seams stay as they are.
SHOULDER = {'umc': dict(out=4, crest=(0.035, 0.085),
                        handles=[(0.035, 0.035, 0.009, 0.006, 0.045), (-0.035, 0.085, 0.0, -0.008, 0.040)]),
            'women': dict(out=14, crest=(0.030, 0.075),
                          handles=[(0.030, 0.025, 0.006, 0.007, 0.045), (0.050, -0.035, 0.010, 0.0, 0.050)])}

WAS = 'shoulder_was'          # the vertex attribute of where a point was before shoulder_line, from where it is (occlude)


def shoulder_line(parts, arm, rig, s, own=None):
    S, own = SHOULDER[rig], own or {}
    handles = [(u0, h0, mu + (own.get('broad', 0.0) if u0 > 0 else 0.0), mh * (own.get('square', 1.0) if mh > 0 else 1.0), sig)
               for u0, h0, mu, mh, sig in S['handles']]
    P, aw = arm.pose.bones, arm.matrix_world
    joint = {}
    _hang(arm, rig)
    up = BUILD[rig].get('up', 0.0) / s
    for side, sx in (('L', 1), ('R', -1)):
        ua, la = P['UpperArm.' + side], P['LowerArm.' + side]
        # (the handles stay where they were made: at the joint before raise_joints moved it up the arm)
        joint[sx] = aw @ (ua.head + (la.head - ua.head).normalized() * up)
    bpy.context.view_layer.update()
    top = {sx: ((aw @ P['Head'].head).z - joint[sx].z) * s for sx in joint}
    M = {pb.name: pb.matrix @ pb.bone.matrix_local.inverted() for pb in P}
    reach = max(abs(h[0]) + 3 * h[4] for h in handles)
    for ob in parts:
        me = ob.data
        names = {g.index: g.name for g in ob.vertex_groups if g.name in M}
        to_arm = aw.inverted() @ ob.matrix_world
        back = to_arm.inverted()
        at = {}                                      # vertex -> [where the bones carry it, its bones' matrix, the side, u, h]
        for v in me.vertices:
            gs = [(names[g.group], g.weight) for g in v.groups if g.group in names and g.weight > 0]
            tot = sum(w for _, w in gs)
            if tot < 1e-6:
                continue
            B = Matrix.Diagonal((0, 0, 0, 0))
            for n, w in gs:
                B += M[n] * (w / tot)
            p = aw @ (B @ (to_arm @ v.co))
            sx = 1 if p.x >= 0 else -1
            u, h = (abs(p.x) - abs(joint[sx].x)) * s, (p.z - joint[sx].z) * s
            if abs(u) <= reach and abs(h) <= 0.25:
                at[v.index] = [p, B, sx, u, h]
        was = me.attributes.get(WAS) or me.attributes.new(WAS, 'FLOAT_VECTOR', 'POINT')
        for i, (p, B, sx, u, h) in at.items():
            du = dh = 0.0
            # (and nothing from under the chin up: the head keeps its shape)
            crest = (1 - _smooth(S['crest'][0], S['crest'][1], abs(p.y - joint[sx].y) * s)) * (1 - _smooth(top[sx] - 0.05, top[sx] - 0.02, h))
            for u0, h0, mu, mh, sig in handles:
                # (a lift takes all that stands over its place with it, a move outward all that lies outside it: a
                # seam's fold moves whole, where a bell on every side raised the fold's edge off the sleeve under it)
                a, b = (u - u0, min(0.0, h - h0)) if abs(mh) >= abs(mu) else (min(0.0, u - u0), h - h0)
                g = math.exp(-(a * a + b * b) / sig ** 2) * crest
                du += mu * g
                dh += mh * g
            if abs(du) + abs(dh) < 2e-5:
                continue
            q = Vector((p.x + sx * du / s, p.y, p.z + dh / s))
            old = me.vertices[i].co.copy()
            me.vertices[i].co = back @ (B.inverted() @ (aw.inverted() @ q))
            was.data[i].vector = old - me.vertices[i].co
        me.update()
    for pb in P:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()


# ---------- the shoulder's cap: a bone that turns half as far as the upper arm ----------
# The packs hang the shoulder between the collar and the upper arm alone. A point shared half and half between two
# bones 90 degrees apart lies at 0.7 of its distance from the joint: the sleeve's top drew in toward the joint with
# the arms down, stood out at full size as the arm came level (a knob over the joint, a ledge where the sleeve met
# the trunk) and drew in again overhead: from behind the arm looked stuck on the trunk. `Cap.L` / `Cap.R` lie where
# the upper arms do, on the same parent; no clip moves them: the game turns each half as far as its upper arm every
# frame (web/src/characters.js shoulderCaps). What a point had of the arm against the trunk (s: 0 the trunk's, 1 the
# arm's) is now shared with the cap between: under a half, trunk and cap (2 s); over it, cap and arm. So no two of a
# point's bones are more than half the arm's turn apart.
# The shape is solved again for the arms down (_hang), where shoulder_line and the tops' fit were made: there every
# point stands where it did. The T pose and the arm overhead are what change.
CAP_BONES = {'L': 'Cap.L', 'R': 'Cap.R'}


def shoulder_caps(parts, arm, rig):
    P = arm.pose.bones

    def posed():
        bpy.context.view_layer.update()
        return {pb.name: pb.matrix @ pb.bone.matrix_local.inverted() for pb in arm.pose.bones}

    def blend(ob, v, M):
        B, tot = Matrix.Diagonal((0, 0, 0, 0)), 0.0
        for g in v.groups:
            n = ob.vertex_groups[g.group].name
            if g.weight > 0 and n in M:
                B += M[n] * g.weight
                tot += g.weight
        return B * (1 / tot) if tot > 1e-6 else None

    chain = {side: {'UpperArm.' + side} | {b.name for b in arm.data.bones['UpperArm.' + side].children_recursive} for side in 'LR'}
    # (a point of the arm's with more than four bones: the four the file would keep, as the game has drawn it so far)
    for ob in parts:
        ua = {ob.vertex_groups[n].index for n in ('UpperArm.L', 'UpperArm.R') if ob.vertex_groups.get(n)}
        bones = {g.index for g in ob.vertex_groups if g.name in arm.data.bones}
        for v in ob.data.vertices:
            gs = sorted(((g.weight, g.group) for g in v.groups if g.group in bones and g.weight > 0), reverse=True)
            if len(gs) > 4 and any(gi in ua for _, gi in gs):
                tot = sum(w for w, _ in gs[:4])
                for w, gi in gs[4:]:
                    ob.vertex_groups[gi].remove([v.index])
                for w, gi in gs[:4]:
                    ob.vertex_groups[gi].add([v.index], w / tot, 'REPLACE')
    _hang(arm, rig)
    M0 = posed()
    aw = arm.matrix_world
    stood = {}
    for ob in parts:
        to_arm = aw.inverted() @ ob.matrix_world
        idx = {ob.vertex_groups[n].index: side for side in 'LR' for n in ('UpperArm.' + side,) if ob.vertex_groups.get(n)}
        for v in ob.data.vertices:
            if any(g.group in idx and g.weight > 0 for g in v.groups):
                B = blend(ob, v, M0)
                if B is not None:
                    stood[(ob.name, v.index)] = B @ (to_arm @ v.co)
    for pb in P:
        pb.matrix_basis = Matrix.Identity(4)
    # the bones
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    for side, name in CAP_BONES.items():
        ua = eb['UpperArm.' + side]
        b = eb.new(name)
        b.head, b.tail, b.roll = ua.head.copy(), ua.tail.copy(), ua.roll
        b.parent, b.use_connect, b.use_deform = ua.parent, False, True
    bpy.ops.object.mode_set(mode='OBJECT')
    P = arm.pose.bones
    # the weights
    moved = 0
    for ob in parts:
        for side, name in CAP_BONES.items():
            ga = ob.vertex_groups.get('UpperArm.' + side)
            if ga is None:
                continue
            gc = ob.vertex_groups.new(name=name)
            names = {g.index: g.name for g in ob.vertex_groups}
            for v in ob.data.vertices:
                if (ob.name, v.index) not in stood:
                    continue
                wa = next((g.weight for g in v.groups if g.group == ga.index), 0.0)
                trunk = [(g.group, g.weight) for g in v.groups if g.weight > 0 and names[g.group] in arm.data.bones and names[g.group] not in chain[side]
                         and names[g.group] not in chain['R' if side == 'L' else 'L']]
                tw = sum(w for _, w in trunk)
                if wa <= 0 or tw < 1e-5:
                    continue
                m, sh = wa + tw, wa / (wa + tw)
                if sh <= 0.5:
                    for gi, w in trunk:
                        ob.vertex_groups[gi].add([v.index], w * (1 - 2 * sh) * m / tw, 'REPLACE')
                    ga.remove([v.index])
                    gc.add([v.index], 2 * sh * m, 'REPLACE')
                else:
                    for gi, _ in trunk:
                        ob.vertex_groups[gi].remove([v.index])
                    ga.add([v.index], (2 * sh - 1) * m, 'REPLACE')
                    gc.add([v.index], 2 * (1 - sh) * m, 'REPLACE')
                moved += 1
    # the shape again, the arms down: each cap half way to its arm
    _hang(arm, rig)
    bpy.context.view_layer.update()
    for side, name in CAP_BONES.items():
        ua, cb = P['UpperArm.' + side], P[name]
        loc, rot, _ = ua.matrix_basis.decompose()
        cb.rotation_mode = 'QUATERNION'
        cb.rotation_quaternion = Quaternion().slerp(rot, 0.5)
        cb.location = loc
    M1 = posed()
    # where the arm hangs, in the collar's own frame: the game reads how far the arm has turned from it (the node's
    # extras `hang`) and swells the cap by that (web/src/characters.js CAP)
    for side, name in CAP_BONES.items():
        ua = P['UpperArm.' + side]
        d = ((ua.parent.matrix.inverted() @ ua.matrix).to_3x3() @ Vector((0, 1, 0))).normalized()
        arm.data.bones[name]['hang'] = [round(v, 5) for v in d]
    worst = 0.0
    for ob in parts:
        me = ob.data
        back = (aw.inverted() @ ob.matrix_world).inverted()
        was = me.attributes.get(WAS) or me.attributes.new(WAS, 'FLOAT_VECTOR', 'POINT')
        for v in me.vertices:
            p = stood.get((ob.name, v.index))
            if p is None:
                continue
            B = blend(ob, v, M1)
            old = v.co.copy()
            v.co = back @ (B.inverted() @ p)
            was.data[v.index].vector = Vector(was.data[v.index].vector) + (old - v.co)
            worst = max(worst, (old - v.co).length)
        me.update()
    for pb in P:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    return moved, worst


def bend_joints(mesh, arm):
    """Round elbows and knees. The two bones' linear blend pinches the outside of a right angle to 71% of
    its radius. A third bone, rotated halfway by the game, carries the outside across the bend. Leave the
    crease inside free to close. The original bones and their tracks still place the wrists and ankles."""
    import bmesh
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    joints = []
    for side in ('.L', '.R'):
        for limb, name in (('Arm', 'Elbow'), ('Leg', 'Knee')):
            lower = eb['Lower' + limb + side]
            b = eb.new(name + side)
            b.head, b.tail, b.roll = lower.head.copy(), lower.tail.copy(), lower.roll
            b.parent = lower.parent
            joints.append((limb, side, b.name, b.head.copy()))
    bpy.ops.object.mode_set(mode='OBJECT')

    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    # The arms at rest lie along X. Some sleeves span 8 cm with no section at the elbow.
    for limb, side, name, centre in joints:
        if limb == 'Arm':
            _rows(bm, Vector((1, 0, 0)), [centre.x - .013, centre.x + .013])
        elif side == '.L':
            _rows(bm, Vector((0, 0, 1)), [centre.z - .019, centre.z + .019])
    deform = bm.verts.layers.deform.active
    for limb, side, name, centre in joints:
        upper, lower = (mesh.vertex_groups[p + limb + side].index for p in ('Upper', 'Lower'))
        helper = mesh.vertex_groups.new(name=name).index
        elbow = limb == 'Arm'
        span = .068 if elbow else .086
        for v in bm.verts:
            p = v.co - centre
            d = (p.x if side == '.L' else -p.x) if elbow else -p.z
            if abs(d) >= span:
                continue
            w = v[deform]
            total = w.get(upper, 0) + w.get(lower, 0)
            if total < .99:
                continue
            outside = _smooth(-.040, .026, p.y if elbow else -p.y)
            t = _smooth(-span, span, d)
            # Round off the change of slope at the centre. This bell stays below 2 * min(t, 1-t),
            # leaving non-negative shares on both of the original bones throughout the bend.
            mid = .74 * (4 * t * (1 - t)) ** 1.5 * outside
            w[helper] = total * mid
            w[upper] = total * (1 - t - mid / 2)
            w[lower] = total * (t - mid / 2)
    bm.to_mesh(mesh.data)
    bm.free()
    mesh.data.update()
