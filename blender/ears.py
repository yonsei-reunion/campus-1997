"""The ear (reference/고증 4.9.17): the packs' is a smooth oval plate standing straight out from the head, its flat
side to the front.  Here one is made as a real ear lies: a shell hinged on the head along its front edge and standing
off it towards the back, with the rolled rim (helix) from its root over the tragus round the top and down the back,
the Y-shaped fold inside it (antihelix) with the groove between the two (scapha), the bowl (concha) under the fold
with the root of the rim running into it, the flap before the ear's opening (tragus) and the knob across from it
(antitragus) with the notch between them, and the lobe under it all.

Everything here is in the ear's own lengths: u from its front edge back, v from the lobe's foot up, both of the ear's
length (1), and the height off the ear's plane likewise.  people/face.py head_ears stands it on the head.
"""
import numpy as np

# the outline, round the ear from the lobe's foot up the back, over the top and down the front: (u, v)
OUTLINE = [(0.215, 0.000), (0.335, 0.055), (0.425, 0.215), (0.515, 0.440), (0.560, 0.670), (0.510, 0.870),
           (0.365, 0.985), (0.205, 0.965), (0.090, 0.860), (0.025, 0.705), (0.000, 0.560), (0.005, 0.420),
           (0.035, 0.265), (0.070, 0.115), (0.125, 0.025)]
RIM = (1.6, 9.5)            # the rolled rim: from so far round the outline (in its points: the back of the lobe) to
#                             so far (its root over the tragus), fading in and out over RIM_FADE of a point
RIM_FADE = (1.0, 0.5)
JOIN = (9.2, 10.2, 13.9, 14.7, -0.040)      # the front edge, from the rim's root down past the tragus, runs into the
#                             cheek with no edge of its own: between these places round the outline (fading in, out)
#                             the outline lies so far under the ear's plane (people/face.py head_ears lays it on the head's skin)
CENTRE = (0.235, 0.500)     # the middle the mesh's spokes run from (in the bowl)
SPOKES = 36                 # (evenly along the outline)
RINGS = (0.0, 0.018, 0.038, 0.066, 0.108)   # the mesh's outer rings: so far inside the outline (on the rim's edge, its
#                             crest and inner foot, the groove's floor), but no further in than RINGS_IN of the way
RINGS_IN = 0.60
RINGS_MID = (0.80, 0.60, 0.40, 0.18)        # the rings inside those: of the innermost's way out from the middle
# the forms, as heights off the ear's plane (of its length)
FORMS = dict(
    rim=(0.066, 0.038, 0.029), edge=0.022,          # the rim: how high, how far inside the outline, how wide; at the outline
    scapha=(-0.042, 0.108, 0.040),                  # the groove inside it
    fold=(0.064, 0.031), crus=(0.044, 0.029),       # the antihelix: its stem (height, half width), its two branches
    fossa=(-0.026, (0.285, 0.775), (0.050, 0.050)),         # the hollow between the branches
    root=(0.024, 0.026),                            # the rim's root running into the bowl
    bowl=(-0.128, (0.200, 0.450), (0.108, 0.110)),  # the concha: depth, middle, half axes
    cymba=(-0.092, (0.225, 0.608), (0.092, 0.052)),         # its upper part, over the rim's root
    canal=(-0.034, (0.105, 0.455), (0.050, 0.060)),         # the opening, under the tragus
    tragus=(0.062, (0.050, 0.445), (0.040, 0.075)),
    antitragus=(0.052, (0.275, 0.262), (0.050, 0.045)),
    notch=(-0.022, (0.150, 0.315), (0.040, 0.045)),
    lobe=(0.018, (0.215, 0.110), (0.130, 0.110)),
)
FOLD = [(0.300, 0.300), (0.352, 0.400), (0.385, 0.520), (0.380, 0.640)]      # the antihelix' stem, from the antitragus up
CRUS_UP = [(0.380, 0.640), (0.352, 0.770), (0.300, 0.868)]                    # its upper branch
CRUS_FRONT = [(0.380, 0.640), (0.290, 0.700), (0.165, 0.722)]                 # its lower one, forward under the rim
ROOT = [(0.030, 0.690), (0.085, 0.630), (0.140, 0.590), (0.190, 0.572)]       # the rim's root into the bowl
BACK = dict(rim=(0.97, -0.040), ring=(0.56, -0.130), mid=-0.200)      # the ear's back: (of the way out, height) of
#                             the ring under the rim and of the one half way in, and the middle's height (in the head)


def _spline(pts, n):
    """A closed Catmull-Rom curve through pts: n points, and the parameter (in points) of each."""
    P = np.asarray(pts, float)
    m = len(P)
    t = np.arange(n) * m / n
    i = np.floor(t).astype(int)
    f = (t - i)[:, None]
    p0, p1, p2, p3 = P[(i - 1) % m], P[i % m], P[(i + 1) % m], P[(i + 2) % m]
    c = 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f ** 2 + (-p0 + 3 * p1 - 3 * p2 + p3) * f ** 3)
    return c, t


def outline(n=280):
    return _spline(OUTLINE, n)


def _to_outline(U, V, n=140):
    """Distance from each point to the outline, and the outline's parameter (in its points) at the nearest place."""
    C, T = outline(n)
    A, B = C, np.roll(C, -1, axis=0)
    ab = B - A
    w = ((U[..., None] - A[:, 0]) * ab[:, 0] + (V[..., None] - A[:, 1]) * ab[:, 1]) / (ab ** 2).sum(axis=1)
    w = np.clip(w, 0.0, 1.0)
    d = np.hypot(U[..., None] - (A[:, 0] + w * ab[:, 0]), V[..., None] - (A[:, 1] + w * ab[:, 1]))
    k = d.argmin(axis=-1)
    wk = np.take_along_axis(w, k[..., None], axis=-1)[..., 0]
    return d.min(axis=-1), (T[k] + wk * len(OUTLINE) / n) % len(OUTLINE)


def _to_line(U, V, pts):
    """Distance from each point to the polyline pts (smoothed to a curve), and how far along it the nearest point is
    (0 .. 1)."""
    P = np.asarray(pts, float)
    s = np.linspace(0, len(P) - 1, 40)
    i = np.minimum(np.floor(s).astype(int), len(P) - 2)
    f = (s - i)[:, None]
    # (a Catmull-Rom curve through the points, its ends doubled)
    Q = np.vstack([P[0], P, P[-1]])
    p0, p1, p2, p3 = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
    c = 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f ** 2 + (-p0 + 3 * p1 - 3 * p2 + p3) * f ** 3)
    d = np.hypot(U[..., None] - c[:, 0], V[..., None] - c[:, 1])
    k = d.argmin(axis=-1)
    return d.min(axis=-1), k / (len(c) - 1)


def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _bump(U, V, spec):
    h, (u0, v0), (ru, rv) = spec
    return h * np.exp(-((U - u0) / ru) ** 2 - ((V - v0) / rv) ** 2)


def joined(t):
    """How much the outline at t (in its points) runs into the cheek (JOIN)."""
    return _smooth(JOIN[0], JOIN[1], t) * _smooth(JOIN[3], JOIN[2], t)


def height(U, V):
    """The ear's lateral face: its height off the ear's plane at (U, V)."""
    U, V = np.asarray(U, float), np.asarray(V, float)
    F = FORMS
    d, t = _to_outline(U, V)                                  # how far inside the outline, and where along it
    on = _smooth(RIM[0] - RIM_FADE[0], RIM[0], t) * _smooth(RIM[1] + RIM_FADE[1], RIM[1], t)
    hr, dr, wr = F['rim']
    # the rim: a roll just inside the outline, falling to the outline's own height at the edge
    rim = hr * np.exp(-((d - dr) / wr) ** 2) * on
    hs, ds, ws = F['scapha']
    scapha = hs * np.exp(-((d - ds) / ws) ** 2) * _smooth(2.6, 3.6, t) * _smooth(8.6, 7.6, t)
    h = rim + scapha
    # the antihelix: its stem and the two branches it parts into (the branches lower, dying away under the rim)
    hf, wf = F['fold']
    hc, wc = F['crus']
    dd, s = _to_line(U, V, FOLD)
    fold = hf * np.exp(-(dd / wf) ** 2) * (0.55 + 0.45 * _smooth(0.0, 0.35, s))
    dd, s = _to_line(U, V, CRUS_UP)
    up = hc * np.exp(-(dd / wc) ** 2) * (1 - 0.75 * _smooth(0.45, 1.0, s))
    dd, s = _to_line(U, V, CRUS_FRONT)
    front = hc * np.exp(-(dd / wc) ** 2) * (1 - 0.80 * _smooth(0.45, 1.0, s))
    h = h + np.maximum(fold, np.maximum(up, front))
    h = h + _bump(U, V, F['fossa'])
    # the bowl, its upper part and the opening; the rim's root between the two, running in from the front
    h = h + _bump(U, V, F['bowl']) + _bump(U, V, F['cymba']) + _bump(U, V, F['canal'])
    hq, wq = F['root']
    dd, s = _to_line(U, V, ROOT)
    h = h + hq * np.exp(-(dd / wq) ** 2) * (1 - 0.85 * _smooth(0.35, 1.0, s))
    h = h + _bump(U, V, F['tragus']) + _bump(U, V, F['antitragus']) + _bump(U, V, F['notch']) + _bump(U, V, F['lobe'])
    # the edge itself: the outline's height, to which everything comes down within a little of it
    e = _smooth(0.0, 0.022, d)
    join = joined(t)
    edge = F['edge'] * (0.4 + 0.6 * on) * (1 - join) + JOIN[4] * join
    return edge * (1 - e) + h * (0.35 + 0.65 * e)


def warp(u, v, h, shape):
    """A person's own ear (people/table.py PEOPLE `ear`): where the point (u, v, h) of the one ear stands.  `wide`: so
    much broader all the way up, and `crown` more than that over its upper half (a broad round top); `lobe`: the part
    of the lowest quarter taken off its length (a short round lobe where the one ear's is long and narrow); `relief`:
    the forms so much higher.  The ear's picture (paint) goes by (u, v) as they were."""
    if not shape:
        return u, v, h
    u = u * shape.get('wide', 1.0) * (1 + shape.get('crown', 0.0) * float(_smooth(0.40, 0.80, v)))
    if v < 0.25:
        v = 0.25 - (0.25 - v) * (1 - shape.get('lobe', 0.0))
    return u, v, h * shape.get('relief', 1.0)


SHADE = (0.010, 0.120, 1.0)     # how shut in the ear's hollows are (the game shades by it as by the rest of a person's
#                                 occlusion, people/person.py occlude: its rays start too far off the skin to find a
#                                 bowl 7 mm deep): none from this height down to all of it so much lower, eased by the
#                                 power; and so much of it on the ear's back
SHADE_BACK = 0.35


def shade(H):
    top, deep, power = SHADE
    return np.clip((top - np.asarray(H, float)) / deep, 0.0, 1.0) ** power


def _reach(th):
    """How far it is from the middle to the outline in the directions th."""
    C, _ = outline(720)
    cu, cv = CENTRE
    ang = np.arctan2(C[:, 1] - cv, C[:, 0] - cu)
    rad = np.hypot(C[:, 0] - cu, C[:, 1] - cv)
    order = np.argsort(ang)
    return np.interp(th, ang[order], rad[order], period=2 * np.pi)


def within(U, V):
    """How far out from the middle towards the outline each point is (1 on the outline)."""
    U, V = np.asarray(U, float), np.asarray(V, float)
    cu, cv = CENTRE
    return np.hypot(U - cu, V - cv) / _reach(np.arctan2(V - cv, U - cu))


def lateral():
    """How many of mesh()'s points (its first) are the ear's lateral face."""
    return SPOKES * (len(RINGS) + len(RINGS_MID)) + 1


def mesh():
    """The ear as points [(u, v, height, shade, joined)] and faces (tuples of point indices, counter-clockwise seen from
    outside for the person's left ear): the lateral face out to the outline, then the back down into the head."""
    cu, cv = CENTRE
    C, _ = outline(720)                                       # the spokes: to points evenly along the outline
    step = np.hypot(*(np.roll(C, -1, axis=0) - C).T)
    along = np.concatenate([[0.0], np.cumsum(step)[:-1]])
    at = np.interp(np.arange(SPOKES) * step.sum() / SPOKES, along, np.arange(len(C)))
    k = np.floor(at).astype(int)
    P = C[k] + (C[(k + 1) % len(C)] - C[k]) * (at - k)[:, None]
    th = np.arctan2(P[:, 1] - cv, P[:, 0] - cu)
    if np.any(np.diff(np.unwrap(th)) <= 0):
        raise SystemExit('the ear: the outline is not seen whole from the middle')
    R = _reach(th)
    pts, rows = [], []
    qs = []
    for d in RINGS:                                           # the lateral face: rings from the outline in
        lo, hi = np.full(SPOKES, RINGS_IN), np.ones(SPOKES)
        for _ in range(18):                                   # (how far out along each spoke is d inside the outline)
            q = (lo + hi) / 2
            far = _to_outline(cu + q * R * np.cos(th), cv + q * R * np.sin(th))[0] > d
            lo, hi = np.where(far, q, lo), np.where(far, hi, q)
        qs.append(np.ones(SPOKES) if d == 0 else (lo + hi) / 2)
    qs += [qs[-1] * f for f in RINGS_MID]
    for q in qs:
        U, V = cu + q * R * np.cos(th), cv + q * R * np.sin(th)
        H = height(U, V)
        rows.append(list(range(len(pts), len(pts) + SPOKES)))
        J = joined(_to_outline(U, V)[1]) if q is qs[0] else np.zeros(SPOKES)
        pts += list(zip(U, V, H, shade(H), J))
    mid = len(pts)
    hm = float(height(np.array([cu]), np.array([cv]))[0])
    pts.append((cu, cv, hm, float(shade(hm)), 0.0))
    faces = []
    for a, b in zip(rows, rows[1:]):
        for j in range(SPOKES):
            k = (j + 1) % SPOKES
            faces.append((a[j], a[k], b[k], b[j]))
    last = rows[-1]
    faces += [(last[j], last[(j + 1) % SPOKES], mid) for j in range(SPOKES)]
    # the back: from the outline down under the rim, half way in, and to a point in the head
    back = []
    for q, h in (BACK['rim'], BACK['ring']):
        U, V = cu + q * R * np.cos(th), cv + q * R * np.sin(th)
        back.append(list(range(len(pts), len(pts) + SPOKES)))
        pts += [(u, v, h, SHADE_BACK, 0.0) for u, v in zip(U, V)]
    for a, b in zip([rows[0]] + back, back):
        for j in range(SPOKES):
            k = (j + 1) % SPOKES
            faces.append((a[k], a[j], b[j], b[k]))
    end = len(pts)
    pts.append((cu, cv, BACK['mid'], SHADE_BACK, 0.0))
    faces += [(back[-1][(j + 1) % SPOKES], back[-1][j], end) for j in range(SPOKES)]
    return [tuple(float(x) for x in p) for p in pts], faces


# The ear's shades as a picture (faces.py lays it in a corner of the atlas' blank cell, people/face.py head_ears points
# the ear's lateral face at it): the game's light on a person is the sun, the sky and a shade by the vertex, none of
# which finds a bowl a centimetre across; so, as on the face, what the light does there is drawn.  Factors of the
# skin's light:
#   - the hollows (bowl, groove, the hollow between the antihelix' branches): by how deep the ear's face lies (deep)
#     and by how far under the faces round it (hollow), towards a warm dark (the light there has been through skin)
#   - the ear's opening: the darkest of it
#   - under the rim's top and the folds: what looks down is in shade (light comes from over a person: under)
#   - the rim and the lobe: a little redder than the face
PAINT = dict(pad=0.05, wide=0.62,                   # the picture: so much round the ear (v: -pad .. 1 + pad, u: -pad .. wide)
             ink=(0.42, 0.24, 0.20), base=0.97,     # the hollows' dark; the ear's face where nothing shades it
             deep=(0.012, 0.095, 0.72), hollow=(0.055, 0.036, 0.52), under=(0.55, 0.30),
             canal=((0.118, 0.452), (0.034, 0.046), 0.55), red=((1.0, 0.925, 0.90), 0.75), edge=0.030)


def _gauss(a, sigma):
    r = max(1, int(3 * sigma))
    k = np.exp(-(np.arange(-r, r + 1) / sigma) ** 2 / 2)
    k /= k.sum()
    a = np.pad(a, r, mode='edge')
    a = np.apply_along_axis(lambda m: np.convolve(m, k, mode='valid'), 0, a)
    return np.apply_along_axis(lambda m: np.convolve(m, k, mode='valid'), 1, a)


def paint_uv(u, v):
    """Where the ear's (u, v) lies on its picture: (right, down), as fractions of it."""
    P = PAINT
    return (u + P['pad']) / (P['wide'] + P['pad']), (1 + P['pad'] - v) / (1 + 2 * P['pad'])


def paint(per):
    """The picture, `per` pixels to the ear's length: (rows, columns, 3) factors of the skin's light, white outside
    the ear."""
    P = PAINT
    w, h = int(round((P['wide'] + P['pad']) * per)), int(round((1 + 2 * P['pad']) * per))
    U, V = np.meshgrid(-P['pad'] + (np.arange(w) + 0.5) / per, 1 + P['pad'] - (np.arange(h) + 0.5) / per)
    H = height(U, V)
    q = within(U, V)
    d = _to_outline(U, V)[0]
    inside = q < 1
    H = np.where(inside, H, FORMS['edge'])
    # the hollows
    a0, a1, am = P['deep']
    deep = _smooth(0.0, 1.0, np.clip((a0 - H) / a1, 0.0, 1.0)) * am
    sg, b1, bm = P['hollow']
    hollow = np.clip((_gauss(H, sg * per) - H) / b1, -0.35, 1.0) * bm
    # what looks down: the face's height falling as one goes down the ear (and not much, where it looks up)
    gk, gm = P['under']
    slope = np.gradient(_gauss(H, 0.012 * per), axis=0) * -per             # dH/dv (rows run down)
    under = np.clip(slope * gk, -0.5, 1.0) * gm
    (cu, cv), (ru, rv), cm = P['canal']
    canal = cm * np.exp(-((U - cu) / ru) ** 2 - ((V - cv) / rv) ** 2)
    dark = np.clip(deep + hollow + under, -0.06, 0.80)
    dark = 1 - (1 - np.clip(dark, None, 0.80)) * (1 - canal)
    ink = np.asarray(P['ink'])
    rgb = P['base'] * (1 - dark[..., None] * (1 - ink))
    # the rim and the lobe: redder
    red, rm = P['red']
    rim = np.maximum(_smooth(0.16, 0.03, d), _smooth(0.30, 0.10, V) * 0.9) * rm * (1 - np.clip(dark, 0, 1))
    rgb = rgb * (1 - rim[..., None] * (1 - np.asarray(red)))
    # nothing at the outline (the ear's back and the head beyond it are the blank cell's white), nothing outside
    on = _smooth(0.0, P['edge'], d) * inside
    return 1 - (1 - np.clip(rgb, 0.0, 1.0)) * on[..., None]
