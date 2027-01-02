# The arm's girth by place along it, in the rest pose (고증 4.13.7 「팔뚝의 굵기 변화」): cross-sections square to the
# forearm bone from the elbow (0) past the wrist (1) into the hand, each the perimeter of its convex outline, with
# s (bare skin) / c (cloth) / m (both) after it.  One line a person: ROW <id> <girths, cm>.
#   SO_SAVE_BLEND=<dir> blender -b --factory-startup --python blender/characters.py -- p05      (keeps <dir>/p05.blend)
#   blender -b <dir>/p05.blend --python tools/arm_profile.py 2>/dev/null | grep ^ROW
#   (SO_NO_TAPER=1 on the build: the forearm as the pack has it, without blender/people/body.py TAPER)
import bpy, sys, math
import numpy as np
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
aw = np.array(arm.matrix_world)
def P(n):
    h = arm.data.bones[n].head_local
    return aw[:3, :3] @ np.array(h[:]) + aw[:3, 3]
def hull_perim(pts):
    pts = sorted(map(tuple, pts))
    if len(pts) < 3: return 0.0
    def cross(o, a, b): return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    lo = []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    up = []
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    h = lo[:-1] + up[:-1]
    return sum(math.dist(h[i], h[(i+1) % len(h)]) for i in range(len(h)))
out = []
for side in 'R':
    S, E, W = P('UpperArm.' + side), P('LowerArm.' + side), P('Wrist.' + side)
    segs = []
    for ob in meshes:
        mw = np.array(ob.matrix_world)
        V = np.array([v.co[:] for v in ob.data.vertices]) @ mw[:3, :3].T + mw[:3, 3]
        names = {g.index: g.name for g in ob.vertex_groups}
        keep = np.array([any(names[g.group].endswith('.' + side) and g.weight > 0.05 and not names[g.group].startswith('Shoulder') for g in v.groups) for v in ob.data.vertices])
        mats = [m.name if m else '' for m in ob.data.materials]
        SK = set()
        for poly in ob.data.polygons:
            if mats[poly.material_index].startswith('Skin'): SK.update(poly.vertices)
        for e in ob.data.edges:
            a, b = e.vertices
            if keep[a] and keep[b]: segs.append((V[a], V[b], (a in SK) and (b in SK)))
    def station(A, B, t):
        ax = (B - A); L = np.linalg.norm(ax); ax = ax / L
        c = A + (B - A) * t
        u = np.cross(ax, [0, 0, 1.0]); u /= np.linalg.norm(u); w = np.cross(ax, u)
        pts = []
        nsk = 0
        for a, b, sk in segs:
            da, db = (a - c) @ ax, (b - c) @ ax
            if (da > 0) != (db > 0):
                q = a + (b - a) * (da / (da - db)) - c
                if np.linalg.norm(q) < 0.12: pts.append((q @ u, q @ w)); nsk += sk
        if not pts: return 0, 0, 0, '-'
        k = 's' if nsk > 0.7 * len(pts) else 'c' if nsk < 0.3 * len(pts) else 'm'
        pts = np.array(pts)
        return hull_perim(pts), np.ptp(pts[:, 0]), np.ptp(pts[:, 1]), k
    row = []
    for nm, A, B, ts in (('upper', S, E, [0.3, 0.5, 0.7, 0.9]), ('fore', E, W, [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95, 1.0, 1.05, 1.1, 1.2, 1.3])):
        for t in ts:
            g, a, b, k = station(A, B, t)
            if nm == 'fore': row.append(f'{g*100:.1f}{k}')

    print('ROW', arm.name, ' '.join(row))
