"""스쿠터 태워주기(web/src/scooter.js)의 두 스쿠터. 50 cc 는 캠퍼스에 늘 있는 blender/bikes.py 의 것을 그대로 쓰고, 여기서는
그 게임에만 나오는 것을 만든다: 각진 100 cc(`sport`)와 둥근 철판 차체의 125 cc(`classic`). 1990년대의 두 갈래를 따른
모양이고 어느 한 차종을 옮긴 것은 아니다(상표 · 이름 없음).

Frame, paint and wheels as blender/bikes.py: +X forward, +Y left, +Z up, the ground at z = 0, the origin under the
middle of the wheelbase; the paint `car_paint`; the wheels separate objects (wheel_F, wheel_R). No stand: they are
only ever ridden. The seat for two, the grips and where the feet go are written in web/src/scooterrules.js BIKES
(seat, back, grip, foot, peg): keep the two files together.
"""
import math
from mathutils import Vector
from common import MeshBuilder
from cars import interp, section, loft, stations
from bikes import rod, skin, arc_guard, bike_wheel

paint = lambda c, n: 'car_paint'


def disc(mb, c, r, axis, mat, seg=16, dome=0.0, back=None):
    """a round lamp or cap at c facing `axis` (domed by `dome`), its rim closed back by `back` (depth, material)"""
    c, ax = Vector(c), Vector(axis).normalized()
    u = ax.cross(Vector((0, 0, 1)))
    if u.length < 1e-4:
        u = Vector((0, 1, 0))
    u.normalize()
    v = ax.cross(u)
    ring = lambda rad, off: [c + ax * off + (u * math.cos(2 * math.pi * k / seg) + v * math.sin(2 * math.pi * k / seg)) * rad for k in range(seg)]
    A, B, top = ring(r, 0.0), ring(r * 0.6, dome * 0.75), c + ax * dome
    tag = 'disc%d' % len(mb.faces)
    for k in range(seg):
        k2 = (k + 1) % seg
        mb.face([tuple(A[k]), tuple(A[k2]), tuple(B[k2]), tuple(B[k])], mat, smooth=tag)
        mb.face([tuple(B[k]), tuple(B[k2]), tuple(top)], mat, smooth=tag)
        if back:
            C = ring(r * 0.82, -back[0])
            mb.face([tuple(A[k2]), tuple(A[k]), tuple(C[k]), tuple(C[k2])], back[1], smooth=tag + 'b')


def blob(mb, c, r, mat, n=7, seg=14, x_pow=1.0):
    """an ellipsoid (the round side cowls): c its middle, r its half axes"""
    rings = []
    for i in range(n + 1):
        t = -math.cos(math.pi * i / n)
        k = math.sqrt(max(0.0, 1 - abs(t) ** (2 * x_pow)))
        rings.append([(c[0] + r[0] * t, c[1] + r[1] * max(k, 0.02) * math.cos(2 * math.pi * j / seg), c[2] + r[2] * max(k, 0.02) * math.sin(2 * math.pi * j / seg)) for j in range(seg)])
    skin(mb, rings, lambda c_, n_: mat, 'blob%d' % len(mb.faces), cap0=mat, cap1=mat)


def bars(mb, grip, root, bar_r=0.012, mirrors=True, round_mirror=False):
    gx, gy, gz = grip
    for s in (-1, 1):
        inner, outer = (root[0], s * root[1], root[2]), (gx - 0.012, s * (gy + 0.055), gz + 0.004)
        mid = tuple(Vector(inner).lerp(Vector(outer), 0.5))
        rod(mb, inner, mid, bar_r, 'metal_dark')
        rod(mb, mid, outer, 0.017, 'rubber')
        rod(mb, (gx + 0.055, s * (gy - 0.09), gz - 0.01), (gx + 0.035, s * (gy + 0.05), gz), 0.005, 'chrome', seg=4)
        if not mirrors:
            continue
        rod(mb, (gx + 0.02, s * (gy - 0.11), gz), (gx + 0.01, s * (gy - 0.02), gz + 0.19), 0.0055, 'chrome', seg=4)
        if round_mirror:
            disc(mb, (gx - 0.004, s * gy, gz + 0.225), 0.05, (-1, 0, 0), 'chrome', seg=12, dome=0.004, back=(0.02, 'chrome'))
        else:
            mb.box((gx + 0.012, s * gy, gz + 0.215), (0.024, 0.115, 0.062), 'trim_black')
            mb.box((gx - 0.002, s * gy, gz + 0.215), (0.004, 0.10, 0.05), 'chrome')


def sport():
    """100 cc: a pointed nose with twin lamps in the leg shield, a kicked-up tail with a spoiler, 12-inch cast wheels"""
    R, AF, AR = 0.232, 0.63, -0.61
    mb = MeshBuilder('scooter_sport')

    # ---------------- rear body, rising to the tail; the seat in two steps
    hw = [(-0.98, 0.05), (-0.86, 0.105), (-0.55, 0.165), (-0.15, 0.17), (0.04, 0.12)]
    zb = [(-0.98, 0.70), (-0.75, 0.56), (-0.45, 0.42), (-0.10, 0.35), (0.04, 0.33)]
    zt = [(-0.98, 0.79), (-0.70, 0.755), (-0.42, 0.70), (-0.05, 0.67), (0.04, 0.62)]
    loft(mb, stations(-0.98, 0.04, 0.04), lambda x: section(interp(hw, x), interp(zb, x), interp(zt, x), 0.03, 0.03, tumble=0.035, n_arc=2, n_top=2),
         lambda c, n: 'trim_black' if c.z < interp(zb, c.x) + 0.055 else 'car_paint', 'rear')
    hs = [(-0.84, 0.085), (-0.62, 0.135), (-0.40, 0.14), (-0.20, 0.145), (0.0, 0.085)]
    zs = [(-0.84, 0.825), (-0.52, 0.83), (-0.44, 0.80), (-0.38, 0.765), (-0.14, 0.76), (0.0, 0.715)]
    loft(mb, stations(-0.84, 0.0, 0.035), lambda x: section(interp(hs, x), interp(zt, x) - 0.012, interp(zs, x), 0.01, 0.035, tumble=0.012, crown=0.006,
                                                         n_arc=3, n_top=3), lambda c, n: 'rubber', 'seat')
    # the spoiler with its two feet, the tail lamp under it
    for s in (-1, 1):
        rod(mb, (-0.86, s * 0.085, 0.76), (-0.95, s * 0.095, 0.90), 0.012, 'car_paint', seg=6)
    loft(mb, [-1.03, -0.99, -0.93, -0.88], lambda x: section(0.15 if x > -1.0 else 0.13, 0.893 - (x + 0.95) * 0.12, 0.915 - (x + 0.95) * 0.12, 0.006, 0.008, n_arc=2, n_top=2), paint, 'spoiler')
    mb.box((-0.975, 0, 0.745), (0.03, 0.105, 0.05), 'light_red')
    for s in (-1, 1):
        mb.box((-0.90, s * 0.10, 0.70), (0.07, 0.02, 0.03), 'light_amber')

    # ---------------- floor and the frame under it
    mb.box((0.20, 0, 0.29), (0.40, 0.36, 0.045), 'trim_black')
    mb.box((0.20, 0, 0.317), (0.36, 0.30, 0.012), 'rubber')
    loft(mb, stations(-0.06, 0.40, 0.08), lambda x: section(0.15, 0.17, 0.27, 0.05, 0.02, n_arc=2, n_top=2), paint, 'belly')

    # ---------------- leg shield: a keel down its middle, the lamps set in slanting pairs
    xf = [(0.25, 0.40), (0.40, 0.44), (0.56, 0.535), (0.68, 0.545), (0.80, 0.47), (0.93, 0.355)]
    xb = [(0.25, 0.345), (0.45, 0.32), (0.66, 0.285), (0.93, 0.205)]
    wz = [(0.25, 0.16), (0.42, 0.205), (0.60, 0.215), (0.78, 0.165), (0.93, 0.105)]
    rings = []
    for i in range(15):
        z = 0.25 + 0.68 * i / 14
        f, b, w = interp(xf, z), interp(xb, z), interp(wz, z)
        ys = [-w + 2 * w * k / 8 for k in range(9)]
        rings.append([(b + (f - b) * (1 - abs(y / w) ** 1.5) ** 0.8, y, z) for y in ys] + [(b - 0.012, w * 0.5, z), (b - 0.012, -w * 0.5, z)])
    skin(mb, rings, lambda c, n: 'plastic_grey' if n.x < -0.6 else 'car_paint', 'shield', cap1='car_paint')
    for s in (-1, 1):
        # a lamp: a slanting quad laid on the shield's bowed face in a grid, its dark bezel a little larger under it
        pts = [(0.028, 0.735), (0.125, 0.765), (0.135, 0.71), (0.045, 0.672)]
        for grow, off, mat in ((0.0, 0.012, 'light_white'), (0.011, 0.006, 'trim_black')):
            q = [(y + (grow if i in (1, 2) else -grow), z + (grow if i < 2 else -grow)) for i, (y, z) in enumerate(pts)]
            G = []
            for i in range(6):
                u, row = i / 5, []
                for j in range(4):
                    v = j / 3
                    y, z = ((q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v for k in (0, 1))
                    f, b, w = interp(xf, z), interp(xb, z), interp(wz, z)
                    row.append((b + (f - b) * (1 - abs(y / w) ** 1.5) ** 0.8 + off, s * y, z))
                G.append(row)
            for i in range(5):
                for j in range(3):
                    f4 = [G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j]]
                    mb.face(f4 if s > 0 else f4[::-1], mat, smooth='lamp%d%s' % (s, mat))
        mb.box((0.345, s * 0.182, 0.64), (0.05, 0.022, 0.03), 'light_amber')

    # ---------------- bars: a small cowl, a dark screen
    loft(mb, stations(0.14, 0.345, 0.034), lambda x: section(interp([(0.14, 0.085), (0.24, 0.12), (0.345, 0.07)], x), 0.92, interp([(0.14, 1.0), (0.25, 1.015), (0.345, 0.965)], x),
                                                          0.02, 0.025, n_arc=2, n_top=2), paint, 'cowl')
    skin(mb, [[(0.345, -0.085, 0.965), (0.345, 0.085, 0.965), (0.339, 0.085, 0.965), (0.339, -0.085, 0.965)],
              [(0.255, -0.065, 1.10), (0.255, 0.065, 1.10), (0.249, 0.065, 1.10), (0.249, -0.065, 1.10)]], lambda c, n: 'trim_black', 'screen', cap1='trim_black')
    mb.box((0.137, 0, 0.965), (0.008, 0.13, 0.05), 'trim_black')
    bars(mb, (0.17, 0.30, 1.0), (0.23, 0.09, 0.975))

    # ---------------- wheels' guards, fork, engine, silencer
    arc_guard(mb, AF, R + 0.028, 18, 158, 0.075, 'car_paint', 'fguard', n=8)
    for s in (-1, 1):
        rod(mb, (AF, s * 0.078, R), (0.49, s * 0.075, 0.52), 0.021, 'chrome', seg=8)
        rod(mb, (AF - 0.03, s * 0.078, R + 0.07), (0.49, s * 0.075, 0.52), 0.028, 'trim_black', seg=8)
        rod(mb, (AF, s * 0.05, R), (AF, s * 0.095, R), 0.03, 'metal_dark')
    disc(mb, (AF, 0.066, R), 0.09, (0, 1, 0), 'chrome', dome=0.002, back=(0.004, 'chrome'))
    arc_guard(mb, AR, R + 0.03, 105, 195, 0.07, 'trim_black', 'rguard', n=6)
    mb.box((-0.36, 0.115, 0.235), (0.60, 0.08, 0.145), 'metal_dark')
    mb.box((-0.32, 0.160, 0.235), (0.34, 0.012, 0.09), 'metal')
    mb.box((-0.20, 0, 0.26), (0.30, 0.20, 0.17), 'metal_dark')
    rod(mb, (AR + 0.01, 0.118, 0.27), (-0.50, 0.118, 0.56), 0.018, 'metal_dark')
    rod(mb, (AR + 0.01, 0.118, 0.33), (-0.52, 0.118, 0.50), 0.029, 'light_red', seg=8)
    rod(mb, (-0.26, -0.135, 0.22), (-0.62, -0.15, 0.31), 0.036, 'metal_dark', seg=8)
    rod(mb, (-0.58, -0.152, 0.30), (-0.93, -0.165, 0.42), 0.055, 'chrome', seg=10)
    rod(mb, (-0.925, -0.165, 0.418), (-0.955, -0.166, 0.428), 0.026, 'trim_black', seg=8)
    # (the pillion's foot pegs)
    for s in (-1, 1):
        rod(mb, (-0.30, s * 0.13, 0.335), (-0.30, s * 0.265, 0.345), 0.012, 'rubber', seg=6)
    return mb, [bike_wheel('wheel_F', AF, R, 0.112), bike_wheel('wheel_R', AR, R, 0.12)]


def classic():
    """125 cc: a pressed-steel shell, round cowls over the engine and the box across it, a broad flat leg shield with a
    bright rim, the round lamp on the bars, a spare wheel behind"""
    R, AF, AR = 0.22, 0.62, -0.60
    mb = MeshBuilder('scooter_classic')

    # ---------------- the shell from the seat back over the wheel, and the two cowls
    hw = [(-0.86, 0.06), (-0.76, 0.115), (-0.45, 0.145), (-0.12, 0.13), (0.02, 0.09)]
    zb = [(-0.86, 0.44), (-0.60, 0.42), (-0.30, 0.34), (0.02, 0.29)]
    zt = [(-0.86, 0.60), (-0.70, 0.695), (-0.40, 0.715), (-0.10, 0.70), (0.02, 0.64)]
    loft(mb, stations(-0.86, 0.02, 0.04), lambda x: section(interp(hw, x), interp(zb, x), interp(zt, x), 0.05, 0.075, tumble=0.01, n_arc=4, n_top=3), paint, 'rear')
    for s in (-1, 1):
        blob(mb, (-0.50, s * 0.135, 0.475), (0.335, 0.105, 0.185), 'car_paint', n=10, seg=18, x_pow=1.25)
        rod(mb, (-0.76, s * 0.215, 0.44), (-0.30, s * 0.232, 0.44), 0.006, 'chrome', seg=5)
        for k in range(4):                                            # the cooling slots
            mb.box((-0.60 + 0.055 * k, s * 0.238, 0.52), (0.030, 0.006, 0.011), 'trim_black')
    hs = [(-0.82, 0.10), (-0.66, 0.135), (-0.42, 0.135), (-0.18, 0.13), (-0.02, 0.075)]
    zs = [(-0.82, 0.765), (-0.60, 0.79), (-0.42, 0.785), (-0.16, 0.775), (-0.02, 0.735)]
    loft(mb, stations(-0.82, -0.02, 0.035), lambda x: section(interp(hs, x), interp(zt, x) - 0.02, interp(zs, x), 0.012, 0.045, tumble=0.006, crown=0.012,
                                                            n_arc=4, n_top=3), lambda c, n: 'seat_tan', 'seat')
    rod(mb, (-0.42, -0.138, 0.76), (-0.42, 0.138, 0.76), 0.008, 'chrome', seg=5)       # the strap's bar

    # ---------------- floor: a hump down the middle, two bright runners a side
    mb.box((0.20, 0, 0.275), (0.46, 0.40, 0.035), 'car_paint')
    loft(mb, stations(-0.03, 0.40, 0.06), lambda x: section(0.05, 0.28, 0.325, 0.005, 0.03, n_arc=3, n_top=2), paint, 'tunnel')
    for s in (-1, 1):
        for y in (0.095, 0.155):
            mb.box((0.19, s * y, 0.297), (0.38, 0.018, 0.010), 'chrome')
    mb.box((0.10, 0, 0.20), (0.50, 0.12, 0.10), 'metal_dark')

    # ---------------- leg shield: one bowed sheet, wide at the knees, its rim bright
    xm = [(0.27, 0.40), (0.40, 0.405), (0.60, 0.375), (0.88, 0.285)]
    wz = [(0.27, 0.205), (0.42, 0.262), (0.60, 0.275), (0.76, 0.235), (0.88, 0.12)]
    rings, rim = [], ([], [])
    for i in range(15):
        z = 0.27 + 0.61 * i / 14
        x, w = interp(xm, z), interp(wz, z)
        X = lambda y: x + 0.055 * (1 - (y / 0.28) ** 2)
        ys = [-w + 2 * w * k / 8 for k in range(9)]
        rings.append([(X(y) + 0.008, y, z) for y in ys] + [(X(y) - 0.008, y, z) for y in ys[::-1]])
        for s, r in ((-1, rim[0]), (1, rim[1])):
            r.append((X(w), s * w, z))
    skin(mb, rings, paint, 'shield', cap0='car_paint', cap1='car_paint')
    for r in rim:
        for a, b in zip(r[:-1], r[1:]):
            rod(mb, a, b, 0.0115, 'chrome', seg=6, caps=False)
    # the steering column's cover down the front of the sheet, the glove box behind it
    rings = []
    for i in range(9):
        z = 0.36 + 0.56 * i / 8
        x, w = interp(xm, min(z, 0.88)) + 0.05, interp([(0.36, 0.05), (0.60, 0.062), (0.92, 0.052)], z)
        rings.append([(x + 0.055 * math.cos(math.pi * (k / 6 - 0.5)), w * math.sin(math.pi * (k / 6 - 0.5)), z) for k in range(7)] + [(x - 0.03, w * 0.8, z), (x - 0.03, -w * 0.8, z)])
    skin(mb, rings, paint, 'column', cap0='car_paint', cap1='car_paint')
    mb.box((0.435, 0, 0.74), (0.02, 0.02, 0.09), 'chrome')                            # its bright strip
    mb.box((0.325, 0, 0.62), (0.11, 0.30, 0.20), 'car_paint')
    mb.box((0.268, 0, 0.62), (0.006, 0.05, 0.02), 'chrome')

    # ---------------- the bars' round head with the lamp
    blob(mb, (0.265, 0, 0.965), (0.115, 0.10, 0.075), 'car_paint', n=8, seg=14)
    blob(mb, (0.235, 0, 0.98), (0.05, 0.19, 0.035), 'car_paint', n=8, seg=12)
    disc(mb, (0.372, 0, 0.965), 0.072, (1, 0, 0), 'light_white', seg=18, dome=0.022, back=(0.05, 'chrome'))
    disc(mb, (0.175, 0, 1.005), 0.04, (-0.7, 0, 0.7), 'trim_black', seg=14, dome=0.004, back=(0.02, 'chrome'))
    bars(mb, (0.16, 0.30, 0.995), (0.235, 0.15, 0.982), round_mirror=True)
    for s in (-1, 1):
        disc(mb, (interp(xm, 0.72) + 0.05, s * 0.165, 0.72), 0.022, (1, 0, 0), 'light_amber', seg=10, dome=0.012, back=(0.02, 'chrome'))

    # ---------------- front: the deep round mudguard turning with the wheel, one fork leg
    arc_guard(mb, AF, R + 0.035, -8, 186, 0.085, 'car_paint', 'fguard', n=14, drop=0.075)
    rod(mb, (AF, 0.085, R), (0.47, 0.06, 0.46), 0.024, 'metal', seg=8)
    rod(mb, (AF, 0.05, R), (AF, 0.10, R), 0.036, 'chrome', seg=10)
    mb.box((AF + 0.02, 0, R + 0.275), (0.12, 0.010, 0.018), 'chrome')

    # ---------------- rear: silencer, the lamp, the rack with the spare wheel upright behind it
    arc_guard(mb, AR, R + 0.03, 120, 205, 0.06, 'trim_black', 'rguard', n=6)
    mb.box((-0.45, 0.06, 0.24), (0.36, 0.11, 0.15), 'metal_dark')
    rod(mb, (-0.20, -0.09, 0.18), (-0.56, -0.12, 0.16), 0.05, 'metal_dark', seg=8)
    rod(mb, (-0.56, -0.12, 0.17), (-0.80, -0.13, 0.17), 0.016, 'chrome', seg=6)
    disc(mb, (-0.872, 0, 0.545), 0.042, (-1, 0, 0), 'light_red', seg=14, dome=0.014, back=(0.03, 'chrome'))
    for s in (-1, 1):
        disc(mb, (-0.835, s * 0.10, 0.545), 0.022, (-1, 0, 0), 'light_amber', seg=10, dome=0.012, back=(0.02, 'chrome'))
        rod(mb, (-0.70, s * 0.10, 0.70), (-0.93, s * 0.10, 0.735), 0.008, 'chrome', seg=5)
        rod(mb, (-0.93, s * 0.10, 0.735), (-0.93, s * 0.10, 0.97), 0.008, 'chrome', seg=5)
        rod(mb, (-0.30, s * 0.13, 0.33), (-0.30, s * 0.265, 0.34), 0.012, 'rubber', seg=6)
    rod(mb, (-0.93, -0.10, 0.97), (-0.93, 0.10, 0.97), 0.008, 'chrome', seg=5)
    # (the spare: a tyre lying against the rack's back, its axis along x)
    seg, r = 18, 0.185
    prof = [(r * 0.58, -0.035), (r * 0.82, -0.045), (r, -0.02), (r, 0.02), (r * 0.82, 0.045), (r * 0.58, 0.035)]
    P = lambda rad, x, a: (-0.985 + x, rad * math.cos(a), 0.80 + rad * math.sin(a))
    for k in range(seg):
        a0, a1 = 2 * math.pi * k / seg, 2 * math.pi * (k + 1) / seg
        for (r0, x0), (r1, x1) in zip(prof[:-1], prof[1:]):
            mb.face([P(r0, x0, a0), P(r0, x0, a1), P(r1, x1, a1), P(r1, x1, a0)][::-1], 'rubber', smooth='spare')
    disc(mb, (-1.02, 0, 0.80), r * 0.60, (-1, 0, 0), 'car_paint', seg=18, dome=0.015)
    disc(mb, (-0.95, 0, 0.80), r * 0.60, (1, 0, 0), 'metal', seg=18, dome=0.0)
    return mb, [bike_wheel('wheel_F', AF, R, 0.092), bike_wheel('wheel_R', AR, R, 0.092)]


MODELS = {'sport': sport, 'classic': classic}
