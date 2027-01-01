"""Paint what is seen through the windows by day: a 4 x 4 atlas of rooms and halls behind glass.

The web app's window glass (web/src/materials.js) picks a cell for every pane, so that the windows of a facade differ
as in the 2009 front photo of 학생회관 (자료 L, not kept): dark rooms, white, beige and pale green curtains, venetian blinds.
The same cells stand behind the campus halls' glass and the town's shops and houses, so nothing in them says what the
room is for: by day the photos of 1994 - 1997 show dark glass, a curtain or a blind, at most a row of tubes on the
ceiling.  (Until 2027-01-01 there were lit classrooms with a chalkboard, bookcases and notices, which hung over 연세로's
shops as well.)  Rows 0-2 are rooms (punched windows), row 3 halls (lobbies, stair halls and corridors behind tall
glazing, blender/common.py pane_uv).  The cells marked LIT are drawn as their own light (a room with the lights on);
the others are lit like a surface just behind the glass.

Output: web/public/assets/textures/windows.jpg (1024 x 1024, cells 256 px, top row first)
Run: .venv/bin/python tools/make_window_atlas.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'web/public/assets/textures/windows.jpg')
CELL = 256
SS = 2                      # supersampling
N = CELL * SS
LIT = (8, 13, 15)           # keep in step with web/src/materials.js windowGlass


def grad(c0, c1, h, w):
    """vertical gradient image (h, w, 3) from colour c0 at the top to c1 at the bottom"""
    t = np.linspace(0, 1, h)[:, None, None]
    return np.broadcast_to(np.array(c0, float) * (1 - t) + np.array(c1, float) * t, (h, w, 3)).copy()


def poly(a, pts, col):
    """fill a polygon (pixel coords) into float image a"""
    m = Image.new('L', (a.shape[1], a.shape[0]), 0)
    ImageDraw.Draw(m).polygon([(float(x), float(y)) for x, y in pts], fill=255)
    k = np.asarray(m, float)[..., None] / 255
    a[:] = a * (1 - k) + np.array(col, float) * k


def rect(a, x0, y0, x1, y1, col):
    poly(a, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], col)


def room(rng, ceil, wall, floor, back=None, hz=0.56, bw=(0.2, 0.8), bh=(0.2, None)):
    """one-point view into a room: ceiling, side walls, floor and the back wall (fractions of the cell)"""
    a = np.zeros((N, N, 3))
    bx0, bx1 = bw[0] * N, bw[1] * N
    by0 = bh[0] * N
    by1 = (bh[1] if bh[1] is not None else hz + (hz - bh[0]) * 0.35) * N
    poly(a, [(0, 0), (N, 0), (bx1, by0), (bx0, by0)], ceil)                  # ceiling
    poly(a, [(0, N), (N, N), (bx1, by1), (bx0, by1)], floor)                 # floor
    poly(a, [(0, 0), (bx0, by0), (bx0, by1), (0, N)], [c * 0.86 for c in wall])     # left wall
    poly(a, [(N, 0), (bx1, by0), (bx1, by1), (N, N)], [c * 0.92 for c in wall])     # right wall
    rect(a, bx0, by0, bx1, by1, back or wall)                                  # back wall
    return a, (bx0, by0, bx1, by1)


def ceiling_lights(a, box, col, rows=3, cols=2, glow=0.0):
    """fluorescent fittings on the ceiling in perspective, in rows towards the back wall"""
    bx0, by0, bx1, by1 = box
    for r in range(rows):
        t0, t1 = (r + 0.25) / (rows + 0.2), (r + 0.55) / (rows + 0.2)       # 0 = window wall, 1 = back wall
        for c in range(cols):
            u0, u1 = (c + 0.3) / cols, (c + 0.7) / cols
            pts = []
            for t, u in ((t0, u0), (t0, u1), (t1, u1), (t1, u0)):
                x = (1 - t) * (u * N) + t * (bx0 + u * (bx1 - bx0))
                y = (1 - t) * 0 + t * by0
                pts.append((x, y))
            poly(a, pts, col)
    if glow:
        a[: int(by0 + 4)] = a[: int(by0 + 4)] * (1 - glow) + np.array(col) * glow * 0.5


def shapes(rng, a, n=3, top=0.72, col=(25, 25, 25)):
    """what stands in a room, as the eye makes it out from the street: a few low blurred shapes, hardly darker than the floor"""
    for _ in range(n):
        x, w, h = rng.uniform(0.05, 0.8), rng.uniform(0.1, 0.26), rng.uniform(0.06, 0.16)
        k = rng.uniform(0.75, 1.1)
        rect(a, x * N, (top + 0.12 - h) * N, (x + w) * N, (top + 0.16) * N, [c * k for c in col])


def daylight(a, k=0.55):
    """the day let in by the window: the floor and the near walls lighter, the room falling off into the dark"""
    y, x = np.mgrid[0:N, 0:N] / (N - 1.0)
    edge = np.maximum(np.abs(x - 0.5), np.abs(y - 0.5)) * 2
    a *= (1 - k + k * np.clip(edge, 0, 1) ** 1.5 + 0.35 * np.clip(y - 0.6, 0, 1))[..., None]
    return a


def soften(a, r):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r * SS))
    a[:] = np.asarray(im, float)
    return a


def curtain(rng, a, x0, x1, col, y0=0.0, y1=1.0, period=0.07, bunched=False, sheer=0.0):
    """a pleated curtain over [x0, x1] x [y0, y1] (fractions): soft vertical folds, a hem at the foot"""
    X0, X1, Y0, Y1 = int(x0 * N), int(x1 * N), int(y0 * N), int(y1 * N)
    w = X1 - X0
    if w <= 0:
        return
    x = np.arange(w)
    p = period * N * (0.45 if bunched else 1.0)
    ph = rng.uniform(0, 6.28)
    fold = np.sin(2 * np.pi * x / p + ph + 0.8 * np.sin(x / (p * 2.7)))
    shade = 0.84 + (0.24 if bunched else 0.14) * fold
    shade = shade[None, :, None] * np.linspace(0.97, 1.03, Y1 - Y0)[:, None, None]
    c = np.array(col, float)[None, None, :] * shade
    if sheer:
        c = c * (1 - sheer) + a[Y0:Y1, X0:X1] * sheer
    a[Y0:Y1, X0:X1] = c
    rect(a, X0, Y1 - 0.025 * N, X1, Y1, [v * 0.9 for v in col])              # hem
    rect(a, X0, Y0, X1, Y0 + 0.02 * N, [v * 0.6 for v in col])               # rail shadow


def blinds(rng, a, y0, y1, col, x0=0.0, x1=1.0, slat=0.05):
    """venetian blind lowered over [y0, y1]: light slats with dark gaps, the bottom rail heavier"""
    X0, X1, Y0, Y1 = int(x0 * N), int(x1 * N), int(y0 * N), int(y1 * N)
    p = slat * N
    y = np.arange(Y1 - Y0)
    ph = (y % p) / p
    tilt = rng.uniform(-0.01, 0.01) * N
    s = np.where(ph < 0.78, 0.88 + 0.16 * (1 - ph / 0.78), 0.45)              # slat lit from above, gap dark
    band = np.array(col, float)[None, None, :] * s[:, None, None]
    a[Y0:Y1, X0:X1] = band
    if tilt:
        a[Y0:Y1, X0:X1] = np.roll(a[Y0:Y1, X0:X1], int(tilt / 8), axis=0)
    rect(a, X0, Y1 - 0.02 * N, X1, Y1 + 0.012 * N, [v * 0.8 for v in col])    # bottom rail
    for xc in (0.25, 0.75):                                                   # ladder cords
        rect(a, (x0 + (x1 - x0) * xc) * N - 1, Y0, (x0 + (x1 - x0) * xc) * N + 1, Y1, [v * 0.7 for v in col])


def noise(rng, a, amt=4.0):
    a += rng.normal(0, amt, a.shape[:2])[..., None]
    return a


# ----------------------------------------------------------------------------- the cells
DARK_CEIL, DARK_WALL, DARK_FLOOR = (52, 54, 54), (40, 42, 41), (26, 25, 24)


def c_dark(rng, n=3):
    a, box = room(rng, DARK_CEIL, DARK_WALL, DARK_FLOOR)
    ceiling_lights(a, box, (66, 68, 68))
    shapes(rng, a, n)
    return soften(daylight(a), 2.2)


def c_dark_deep(rng):
    a, box = room(rng, (48, 49, 48), (34, 35, 34), (28, 27, 25), back=(26, 27, 27), bw=(0.34, 0.9), bh=(0.3, 0.66))
    rect(a, 0.66 * N, 0.4 * N, 0.76 * N, 0.66 * N, (58, 58, 54))              # a door open on a lighter passage
    shapes(rng, a, 2)
    return soften(daylight(a), 2.2)


def c_sill(rng):
    """a dark room, something left on the sill: two pots, a box"""
    a = c_dark(rng, 2)
    for x, w, h in ((0.14, 0.1, 0.1), (0.3, 0.07, 0.07), (0.72, 0.16, 0.12)):
        rect(a, x * N, (1 - h) * N, (x + w) * N, N, (62, 58, 52))
    for x, r in ((0.19, 0.075), (0.335, 0.05)):
        t = np.linspace(0, 6.28, 14)
        poly(a, [((x + r * np.cos(u) * (1 + 0.25 * np.sin(5 * u))) * N, (0.87 + r * 1.1 * np.sin(u)) * N) for u in t], (34, 48, 32))
    return soften(a, 1.0)


def c_tubes(rng):
    """a room with its lights on, by day: the tubes bright, the ceiling pale under them, the rest dim"""
    a, box = room(rng, (150, 153, 150), (88, 88, 82), (64, 62, 57), back=(96, 96, 90))
    ceiling_lights(a, box, (255, 255, 250), rows=3, cols=2)
    shapes(rng, a, 4, col=(46, 45, 43))
    return soften(a, 1.8)


def c_curtain(rng, col, half=None, sheer=0.0):
    a = c_dark(rng)
    if half is None:
        curtain(rng, a, 0.0, 0.52, col, sheer=sheer)
        curtain(rng, a, 0.48, 1.0, col, sheer=sheer)
        rect(a, 0.495 * N, 0.04 * N, 0.505 * N, 0.97 * N, [v * 0.55 for v in col])   # the meeting edges
    elif half == 'left':
        curtain(rng, a, 0.0, 0.42, col, bunched=True)
    else:                                                                       # drawn to both sides
        curtain(rng, a, 0.0, 0.22, col, bunched=True)
        curtain(rng, a, 0.8, 1.0, col, bunched=True)
    return a


def c_blinds(rng, down=1.0):
    a = c_dark(rng)
    blinds(rng, a, 0.0, down, (188, 188, 180))
    return soften(a, 0.6)


def c_hall_dark(rng):
    a, box = room(rng, (44, 46, 46), (36, 38, 38), (40, 40, 38), hz=0.6, bw=(0.3, 0.7), bh=(0.3, 0.68))
    bx0, by0, bx1, by1 = box
    for u in (0.18, 0.82):                                                    # columns
        rect(a, u * N - 0.04 * N, 0.08 * N, u * N + 0.04 * N, N, (30, 31, 31))
    rect(a, bx0 + 8, by0 + 0.2 * (by1 - by0), bx1 - 8, by1, (24, 24, 24))      # a dark doorway at the back
    return soften(daylight(a, 0.4), 2.0)


def c_hall_lit(rng):
    a, box = room(rng, (128, 130, 126), (84, 82, 76), (74, 72, 67), hz=0.6, bw=(0.3, 0.7), bh=(0.3, 0.68))
    bx0, by0, bx1, by1 = box
    ceiling_lights(a, box, (255, 255, 248), rows=4, cols=3)
    for u in (0.16, 0.84):
        rect(a, u * N - 0.045 * N, 0.06 * N, u * N + 0.045 * N, N, (100, 98, 92))
    # the polished floor reflects the lights
    fl = a[int(by1):].copy()
    a[int(by1):] = fl * 0.85 + fl[::-1][: N - int(by1)] * 0.15
    return soften(a, 1.5)


def c_hall_stair(rng):
    a, box = room(rng, (50, 50, 48), (44, 44, 42), (34, 33, 32), hz=0.6, bw=(0.25, 0.75), bh=(0.25, 0.7))
    for k in range(10):                                                       # a flight rising to the left
        x0, y0 = (0.85 - k * 0.07) * N, (0.95 - k * 0.07) * N
        rect(a, x0 - 0.07 * N, y0 - 0.035 * N, x0 + 0.25 * N, y0, (62, 60, 56))
        rect(a, x0 - 0.07 * N, y0 - 0.008 * N, x0 + 0.25 * N, y0, (30, 30, 28))
    poly(a, [(0.95 * N, 0.62 * N), (0.25 * N, -0.08 * N), (0.25 * N, -0.04 * N), (0.95 * N, 0.66 * N)], (74, 74, 72))   # handrail
    return soften(daylight(a, 0.4), 1.8)


def c_corridor_lit(rng):
    a, box = room(rng, (120, 122, 118), (86, 87, 82), (70, 69, 64), hz=0.58, bw=(0.4, 0.6), bh=(0.36, 0.64))
    bx0, by0, bx1, by1 = box
    for k in range(6):                                                        # lights down the corridor
        t = 1 - 0.62 ** (k + 0.5)
        y = t * by0
        w = (1 - t) * 0.12 * N + t * 0.03 * N
        rect(a, N / 2 - w, y, N / 2 + w, y + (1 - t) * 0.03 * N + 2, (255, 255, 250))
    for k in range(4):                                                        # doors along the walls
        t0, t1 = 1 - 0.6 ** (k + 0.3), 1 - 0.6 ** (k + 0.7)
        for side in (0, 1):
            xa = (1 - t0) * (side * N) + t0 * (bx1 if side else bx0)
            xb = (1 - t1) * (side * N) + t1 * (bx1 if side else bx0)
            ya0, ya1 = (1 - t0) * 0.25 * N + t0 * (by0 + 0.1 * (by1 - by0)), (1 - t0) * N + t0 * by1
            yb0, yb1 = (1 - t1) * 0.25 * N + t1 * (by0 + 0.1 * (by1 - by0)), (1 - t1) * N + t1 * by1
            poly(a, [(xa, ya0), (xb, yb0), (xb, yb1), (xa, ya1)], (62, 52, 42))
    return soften(a, 1.5)


def build():
    rng = np.random.default_rng(1997)
    cells = [
        c_dark(rng),                                       # 0  dark room
        c_dark_deep(rng),                                  # 1  dark room, a door at the back
        c_curtain(rng, (204, 203, 197)),                   # 2  white curtains drawn
        c_curtain(rng, (206, 205, 198), half='left'),      # 3  white curtain pulled to one side
        c_curtain(rng, (188, 175, 150)),                   # 4  beige curtains drawn
        c_curtain(rng, (186, 172, 145), half='both'),      # 5  beige curtains open to both sides
        c_blinds(rng, 1.0),                                # 6  venetian blind down
        c_blinds(rng, 0.55),                               # 7  blind half down
        c_tubes(rng),                                      # 8  LIT room: the ceiling's tubes
        c_curtain(rng, (176, 180, 178), sheer=0.55),       # 9  sheer white curtains, the dark room through them
        c_sill(rng),                                       # 10 dark room, pots and a box on the sill
        c_curtain(rng, (170, 190, 170), half='both'),      # 11 pale green curtains (학생회관 2009 photo)
        c_hall_dark(rng),                                  # 12 dark lobby
        c_hall_lit(rng),                                   # 13 LIT lobby
        c_hall_stair(rng),                                 # 14 stair hall
        c_corridor_lit(rng),                               # 15 LIT corridor
    ]
    atlas = Image.new('RGB', (CELL * 4, CELL * 4))
    for i, a in enumerate(cells):
        a = noise(rng, a, 3.0)
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
        im = im.resize((CELL, CELL), Image.LANCZOS)
        atlas.paste(im, ((i % 4) * CELL, (i // 4) * CELL))
    atlas.save(OUT, quality=88, optimize=True)
    print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')


if __name__ == '__main__':
    build()
