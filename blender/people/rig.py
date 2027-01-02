"""함께 쓰는 동작의 리그(rig-umc · rig-women)와 농구 클립"""
import math
import os

import bpy
from mathutils import Matrix, Quaternion

import mocap
from .table import CLIPS, HEIGHT, RIGS, RIG_SOURCE, SEAT, TOP
from .kit import clear_anim, fcurves, import_outfit, prune_actions, scale_rig, use_action
from .body import GESTURES, is_umc_finger, relax_fingers


# ---------- rigs: the shared animations ----------

def arm_space_follow(pb):
    """The armature-space matrix of pb when its own pose is the rest pose (it only follows its parent)."""
    if pb.parent is None:
        return pb.bone.matrix_local.copy()
    return pb.parent.matrix @ pb.parent.bone.matrix_local.inverted() @ pb.bone.matrix_local


def pose_from(arm, act, frame):
    use_action(arm, act)
    bpy.context.scene.frame_set(frame)
    bpy.context.view_layer.update()
    return {pb.name: pb.matrix_basis.copy() for pb in arm.pose.bones}


def set_pose(arm, basis):
    use_action(arm, None)
    for pb in arm.pose.bones:
        pb.matrix_basis = basis.get(pb.name, Matrix.Identity(4))
    bpy.context.view_layer.update()


def key_pose(arm, act, frame):
    use_action(arm, act)
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.keyframe_insert('location', frame=frame, group=pb.name)
        pb.keyframe_insert('rotation_quaternion', frame=frame, group=pb.name)


def new_action(arm, name, keys):
    """keys: list of (frame, {bone: matrix_basis}). The action holds every bone at every key."""
    act = bpy.data.actions.new(name)
    for frame, basis in keys:
        set_pose(arm, basis)
        key_pose(arm, act, frame)
    use_action(arm, None)
    return act


def head_shake(arm, base, head='Head', neck='Neck'):
    """Shake the head (a 'no'): yaw about the head bone's own axis (it points up)."""
    keys = []
    for f, a in [(0, 0), (6, 24), (13, -24), (20, 20), (27, -14), (33, 0), (40, 0)]:
        b = dict(base)
        q = Quaternion((0, 1, 0), math.radians(a * 0.7))
        b[head] = base[head] @ q.to_matrix().to_4x4()
        qn = Quaternion((0, 1, 0), math.radians(a * 0.3))
        b[neck] = base[neck] @ qn.to_matrix().to_4x4()
        keys.append((f, b))
    return keys


def gesture_on_idle(arm, act, side, base):
    """The keys of a clip made of the pack's gesture `act`: the arm of `side` (collar to hand) as the pack has it at
    every frame, the neck and the head turned from `base` as the pack turns them from its first frame, every other
    bone as in `base` (the standing clip's pose: pose_from)."""
    f0, f1 = (int(round(f)) for f in act.frame_range)
    mine = [n + side for n in ('Shoulder.', 'UpperArm.', 'LowerArm.', 'Wrist.')]
    first = pose_from(arm, act, f0)
    keys = []
    for f in range(f0, f1 + 1):
        pose = pose_from(arm, act, f)
        b = dict(base)
        for n in mine:
            b[n] = pose[n]
        for n in ('Neck', 'Head'):
            b[n] = base[n] @ first[n].inverted() @ pose[n]
        keys.append((f - f0, b))
    return keys, mine + ['Neck', 'Head']


def hold_between(act, moving):
    """The bones not in `moving` hold one pose for the whole clip: their keys between the first and the last dropped."""
    for fc in fcurves(act):
        if '"' not in fc.data_path or fc.data_path.split('"')[1] in moving:
            continue
        pts = fc.keyframe_points
        for k in range(len(pts) - 2, 0, -1):
            pts.remove(pts[k], fast=True)
        fc.update()


def build_rig(rid):
    rig = RIGS[rid]
    objs = import_outfit(rig, RIG_SOURCE[rid])
    arm = next(o for o in objs if o.type == 'ARMATURE')
    for o in list(bpy.data.objects):
        if o is not arm:
            bpy.data.objects.remove(o, do_unlink=True)
    clear_anim(arm)
    s = HEIGHT[rig] / TOP[rig]
    relax_fingers(arm, [], rig, s)
    fps = bpy.context.scene.render.fps
    acts = {}
    for clip, src in CLIPS[rig].items():
        if src:
            a = bpy.data.actions.get(src)
            if a is None:
                raise SystemExit(f'{rid}: no action {src}')
            acts[clip] = a
    meta = {'seat': SEAT}
    meta.update(mocap.build(rig, arm, acts, s, fps))        # motion capture: standing, walking, running, sitting
    stand = pose_from(arm, acts['idle'], 0)
    acts['emote-no'] = new_action(arm, 'emote-no', head_shake(arm, stand))
    for clip, side in GESTURES.items():
        keys, moving = gesture_on_idle(arm, acts[clip], side, stand)
        acts[clip] = new_action(arm, clip, keys)
        hold_between(acts[clip], moving)
    prune_actions(acts.values(), drop=is_umc_finger)
    for a in acts.values():
        for fc in fcurves(a):
            for k in fc.keyframe_points:
                k.interpolation = 'LINEAR'
    return finish_rig(rid, arm, acts, s, meta)


# The basketball clips (blender/mocap.py HOOPS): a file of their own for each rig, the same armature and nothing
# but those clips. The game fetches it for 농구 시합 (web/src/pickup.js) alone and plays the clips on the people as it does
# the rig's. Built by `-- hoops` only (not with `rigs`, not with everything).
HOOPS = {'hoops-umc': 'umc', 'hoops-women': 'women'}


def build_hoops(hid):
    rig = HOOPS[hid]
    objs = import_outfit(rig, RIG_SOURCE['rig-' + rig])
    arm = next(o for o in objs if o.type == 'ARMATURE')
    for o in list(bpy.data.objects):
        if o is not arm:
            bpy.data.objects.remove(o, do_unlink=True)
    clear_anim(arm)
    s = HEIGHT[rig] / TOP[rig]
    relax_fingers(arm, [], rig, s)
    acts = {}
    only = os.environ.get('HOOPS_ONLY')
    meta = mocap.build_hoops(rig, arm, acts, s, bpy.context.scene.render.fps, only.split(',') if only else None)
    prune_actions(acts.values(), drop=is_umc_finger)
    for a in acts.values():
        for fc in fcurves(a):
            for k in fc.keyframe_points:
                k.interpolation = 'LINEAR'
    return finish_rig(hid, arm, acts, s, meta)


def finish_rig(rid, arm, acts, s, meta):
    for a in list(bpy.data.actions):
        if a not in acts.values():
            bpy.data.actions.remove(a)
    for clip, a in acts.items():
        a.name = clip
        a.use_fake_user = True
    clear_anim(arm)
    scale_rig(arm, s)
    arm.name = rid
    arm.data.name = rid
    for k, v in meta.items():
        arm[k] = v if isinstance(v, str) else round(v, 3)
    # the exporter takes the actions that fit the armature; give each a slot bound to it
    for a in acts.values():
        use_action(arm, a)
    use_action(arm, None)
    return [arm]
