"""연희관 and 대우관 (the Gothic halls), their garden and yards, and 제2인문관's building site beside them."""
import math, random
from mathutils import Vector
from common import MeshBuilder, ground, ground_top, ground_drawn, local_frame, CAMPUS
from .kit import (bld, frame_for, arch_points, arch_fill, edge_P, rect, flat_wall, window_grid, rod, ivy_patch,
                  WALK_FACES, local_ground, across, lift_base, stair_flight, lamp_post, note_entrance, bar, glazed_door,
                  vestibule, shopfront, sloped_wall, hall_steps, stone_base, basement_windows, oface, wall_holes,
                  reveal, glazing, garden_flight, _area2)


# ============================================================================= gothic stone halls
def win_holes(L, z0, nfl, fh, bay, ww=0.6, sill=0.9, head=0.6, s_start=0.0, s_end=None):
    """Window openings of window_grid() with the same arguments, as (s0, s1, z0, z1) rectangles."""
    s_end = L if s_end is None else s_end
    nb = max(1, int(round((s_end - s_start) / bay)))
    bw = (s_end - s_start) / nb
    out = []
    for f in range(nfl):
        zf = z0 + f * fh
        for k in range(nb):
            w = bw * ww
            w0 = s_start + k * bw + (bw - w) / 2
            out.append((w0, w0 + w, zf + sill, zf + fh - head))
    return out


def flat_portal(mb, W, plinth, fh, wall, bw=7.4, gfn=None, pier=None):
    """대우관 별관's front door (reference/대우관_별관_정면_현관.jpg): a squared, slightly projecting central bay
    in pale stone, a rectangular glass double door deep in a recess under a flat lintel carrying a round medallion,
    stepped pilasters, red diamond tiles beside it, rusticated blocks on the wall corners, and two flights of steps with
    stone planters and round shrubs.  Local frame: front is -y, the wall plane is y = -W/2."""
    y0, pj = -W / 2, 1.3
    yf = y0 - pj
    zb = plinth + fh + 1.4                      # top of the bay
    ow, zo = 3.5, plinth + 3.7                  # opening width / top
    zd = plinth - 0.1                           # threshold
    for sg in (-1, 1):                          # piers either side of the opening
        xc = sg * (ow + (bw - ow) / 2) / 2 + sg * ow / 4 * 0
        mb.box((sg * (ow / 2 + (bw - ow) / 4), y0 - pj / 2, (zb - 0.5) / 2), ((bw - ow) / 2, pj, zb + 0.5), wall)
        mb.box((sg * (bw / 2 - 0.2), yf - 0.1, (zb + zd) / 2), (0.4, 0.2, zb - zd), 'stone_trim')       # stepped pilaster
    mb.box((0, y0 - pj / 2, (zb + zo) / 2), (ow, pj, zb - zo), wall)                                 # lintel
    mb.box((0, yf - 0.1, zb + 0.12), (bw + 0.5, pj + 0.25, 0.26), 'stone_trim')                       # cornice
    mb.box((0, yf - 0.05, zo - 0.08), (ow + 0.3, 0.12, 0.16), 'stone_trim')
    # back of the recess with the glass double door and a glazed transom
    yb = y0 - 0.03
    mb.quad((-ow / 2, yb, zd), (ow / 2, yb, zd), (ow / 2, yb, zo), (-ow / 2, yb, zo), wall)
    dw, dh = 2.9, 3.0
    mb.quad((-dw / 2, yb - 0.02, zd), (dw / 2, yb - 0.02, zd), (dw / 2, yb - 0.02, zd + dh), (-dw / 2, yb - 0.02, zd + dh), 'glass', panes=(1, 1, True))
    mb.quad((-dw / 2, yb - 0.02, zd + dh + 0.1), (dw / 2, yb - 0.02, zd + dh + 0.1), (dw / 2, yb - 0.02, zo - 0.15), (-dw / 2, yb - 0.02, zo - 0.15), 'glass', panes=(1, 1, True))
    for x in (-dw / 2, 0.0, dw / 2):
        mb.box((x, yb - 0.05, (zd + zo - 0.15) / 2), (0.1, 0.06, zo - 0.15 - zd), 'frame_dark')
    for z in (zd + dh + 0.05, zd + 0.05, zo - 0.15):
        mb.box((0, yb - 0.05, z), (dw + 0.1, 0.06, 0.1), 'frame_dark')
    for sg in (-1, 1):
        mb.box((sg * (ow / 2 - 0.05), y0 - pj / 2, (zd + zo) / 2), (0.1, pj, zo - zd), 'stone_trim')    # reveals
    # round medallion over the door
    cz, r = (zo + zb) / 2 + 0.02, 0.5
    ring = [(r * math.cos(2 * math.pi * i / 16), cz + r * math.sin(2 * math.pi * i / 16)) for i in range(16)]
    mb.face([(x, yf - 0.02, z) for x, z in ring][::-1], 'stone_trim')
    ring2 = [(0.72 * x, cz + 0.72 * (z - cz)) for x, z in ring]
    mb.face([(x, yf - 0.05, z) for x, z in ring2][::-1], 'plaster_cream')
    # dull red diamond tiles and rusticated blocks on the wall either side of the bay, one column in the photo: the
    # blocks up the ground floor in the pier beyond the first window out from the bay, the tile over them in the band
    # between the ground floor's heads and the next floor's sills.  pier: that column's distance from the door
    # (gothic(): the middle of the plain wall between the window and the next buttress).  Before: the tile 2.1 m
    # beside the bay at the next floor's mid-height, in front of that floor's window and facing into the wall, and
    # the blocks between the bay and the first window
    pier = pier or bw / 2 + 4.5
    for sg in (-1, 1):
        dx, dz, r = sg * pier, plinth + fh + 0.15, 0.3
        mb.face([(dx, y0 - 0.03, dz - r), (dx + r, y0 - 0.03, dz), (dx, y0 - 0.03, dz + r), (dx - r, y0 - 0.03, dz)], 'tile_red_dull')
        for k in range(5):
            mb.box((dx, y0 - 0.05, plinth + 0.5 + k * 0.62), (0.8 if k % 2 else 0.55, 0.12, 0.5), 'stone_trim')
    # two flights with the road between them (reference/고증/3.6.6 「두 계단과 찻길」: the 1997 aerial photos' original
    # scans, 26/15 · 26/14 seeing the wall's foot): the upper one from the door between the planters down to the road,
    # eight risers (the photos' riser lines 1.80 - 4.49 m off the wall, 0.38 m apart, after a 0.5 m landing); across the
    # road, 11.45 m off the wall, the lower one down to the 상뜰's walk, seven risers 0.31 m apart and as wide as the
    # walk's mouth between its kerbs (4.5 m).  Before: the upper flight four risers to a landing, then a 9.5 m flight of
    # five out onto the road, and the 상뜰's walk running up to the road.
    # The last riser (the photos' 4.49 m) stands on the road itself and the planters' fronts are flush with it (the
    # scans' planters end at 4.5 m; the 2020s photo has the road up to both), the road's asphalt up to them
    # (tools/build_campus.py 「상대별관 현관 앞」).  Before: a ground-level slab one tread farther out across the drive's
    # kerb, the planters ending 0.25 m short of it with lawn, paving and two kerb ends between, and a 0.1 m slit
    # between the flight and the planters
    zl = plinth - 0.1
    zm = zl / 2 + 0.05
    y1 = yf - 1.2 - 4 * 0.38                     # (the planters' soil level and back as before)
    yp = yf - 0.5 - 7 * 0.384                    # (the last riser: the planters' fronts)
    stair_flight(mb, 0, yf, ow + 1.3, zl, n=8, landing=0.5, tread=0.384, flare=0.0, gfn=gfn, risers=8,
                 foot_slab=False)
    for sg in (-1, 1):
        px = sg * (ow / 2 + 0.55 + 0.9)
        ph = zl - zm + 0.85
        pb = min(zm - 0.15, gfn(px, yp) - 0.3, gfn(px, yf) - 0.3)             # (down into the ground the road gives)
        mb.box((px, (yf + 0.6 + yp) / 2, (pb + zm - 0.15 + ph) / 2), (1.6, yf + 0.6 - yp, zm - 0.15 + ph - pb),
               'stone_trim', mats={'top': 'soil'})
        # (what grows in them -- a clipped pine in one, pointed conifers in the other -- is the campus' shrubs,
        # tools/build_campus.py DW_ANNEX_BEDS: the soil before the bay is ground for them, set in from the planter's
        # edges so that the walker on the steps cannot step up onto it, as daewoo_front's `bed`)
        zs = zm - 0.15 + ph
        W_ = lambda lx, ly: tuple(mb.xf @ Vector((lx, ly, zs)))
        WALK_FACES.append([W_(px - 0.6, y1 - 0.4), W_(px + 0.6, y1 - 0.4), W_(px + 0.6, yf - 0.05), W_(px - 0.6, yf - 0.05)])
    # the lower flight: its head a granite edge 0.3 m into the road (the road climbs 12 % along the front, so no level
    # landing can sit on it: stair_flight's runs 1.2 m back into a doorway), seven treads down to the walk's paving
    # (campus.json annex_flight, tools/sangeast97.py: its head at the drive's level as it was, its seven risers down to the
    # 상뜰's level, the 1997 scans' 1.05 m; the ground's nodes there went down under a deck, so not read off the ground.
    # Before: from the ground at its head down to the ground at its foot, 0.6 m up the slope to the 상뜰: 6 cm risers)
    yt, hw2, tr2, n2 = y0 - 11.7, 2.25, 0.31, 7
    yb2 = yt - n2 * tr2
    AF = CAMPUS.get('annex_flight')
    if AF:
        zt = AF['z0'] - mb.xf.translation.z
        zb2 = zt - n2 * AF['rise']
    else:
        zt = gfn(0.0, yt + 0.15)
        zb2 = min(across(gfn, -hw2, hw2, yb2 - 0.1) - 0.04, zt - 0.2)
    r2, gb = (zt - zb2) / n2, zb2 - 1.0
    mb.box((0.0, yt + 0.15, (zt + gb) / 2), (2 * hw2, 0.3, zt - gb), 'stone_granite')
    for k in range(1, n2 + 1):
        top = zt - k * r2
        mb.box((0.0, yt - (k - 0.5) * tr2 + 0.02, (top + gb) / 2), (2 * hw2, tr2 + 0.04, top - gb), 'stone_granite')
    W2 = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    WALK_FACES.append([W2(-hw2, yt + 0.3, zt), W2(hw2, yt + 0.3, zt), W2(hw2, yt, zt), W2(-hw2, yt, zt)])
    WALK_FACES.append([W2(-hw2, yt, zt), W2(hw2, yt, zt), W2(hw2, yb2, zb2), W2(-hw2, yb2, zb2)])
    # handrails either side (the 2020s photo): pale steel tubes standing on the ends of the treads, a post on the head's
    # granite edge, one halfway down and one on the last tread, the rail 0.9 m over the nosings' line.  (Before: a flat
    # dark strip 5 cm wide on two posts just outside the treads, on the lawn's bank, seen end on as a black wire)
    def nose_z(y):                              # the nosings' line, run on over the head
        return zt - r2 - (yt - y) / tr2 * r2
    for sg in (-1, 1):
        xr = sg * (hw2 - 0.15)
        ya_, yb_ = yt + 0.15, yt - (n2 - 1) * tr2 - tr2 / 2
        ym_ = yt - (n2 // 2) * tr2 + tr2 / 2
        rod(mb, (xr, ya_, nose_z(ya_) + 0.9), (xr, yb_, nose_z(yb_) + 0.9), 0.024, 'metal', seg=8, caps=True)
        for yy in (ya_, ym_, yb_):
            k_ = 0 if yy > yt else math.ceil((yt - yy) / tr2 - 1e-6)
            zf_ = zt - k_ * r2                  # (the tread it stands on)
            rod(mb, (xr, yy, zf_ - 0.05), (xr, yy, nose_z(yy) + 0.9), 0.02, 'metal', seg=8)
    note_entrance(mb, hw2 + 0.6, yt + 0.3, yb2 - 1.0)
    return yb2


def gablet(mb, P, n, sm, z, w, h, wall, back, zq):
    """A small gable standing on a wall's head (대우관's eaves, the heads of its pavilions' bays): a stone triangle w
    wide and h high centred on sm in the wall plane P (outward normal n), a dark slate field in it, copings down its
    two slopes, and its little roof running back to the point `back` m behind the wall at the height zq."""
    a, b, c = P(sm - w / 2, z, 0.06), P(sm + w / 2, z, 0.06), P(sm, z + h, 0.06)
    oface(mb, [a, b, c], wall, n)
    k = 0.6
    oface(mb, [P(sm - w / 2 * k, z + h * 0.14, 0.09), P(sm + w / 2 * k, z + h * 0.14, 0.09), P(sm, z + h * (0.14 + k * 0.82), 0.09)],
          'roof_slate', n)
    bar(mb, P, sm - w / 2 - 0.1, z - 0.06, sm, z + h + 0.1, 0.22, 0.0, 0.16, 'stone_trim', ends=True)
    bar(mb, P, sm, z + h + 0.1, sm + w / 2 + 0.1, z - 0.06, 0.22, 0.0, 0.16, 'stone_trim', ends=True)
    q = P(sm, zq, -back)
    oface(mb, [a, c, q], 'roof_slate', (0, 0, 1))
    oface(mb, [c, b, q], 'roof_slate', (0, 0, 1))


def gothic(name, b, front, floors, tower_w=8.5, tower_extra=8.0, ivy=1.0, wings=True, fh=4.1, wall='stone_rubble',
           dormers=True, stairs=None, portal=None, door=None, z_floor=None, rear=None, tower_floors=None, pitch=0.9,
           modern=None):
    # tower_floors: the tower's storeys when it has more than the hall (연희관: one in the hall's roof); default floors
    # pitch: the main roof's.  modern (대우관, 1996: the old halls' outline in smooth pale stone, reference/고증/3.6.5):
    # dict(bay, ww, mull) of the front's windows; no buttresses or battlements but a coped parapet with a small gablet
    # over each window bay; the tower's head plain and coped, stepped up at the corners, a round emblem on its front
    # and the white drum of a lantern over it
    cx, cy, L, W, ang, z0 = frame_for(b, front)
    stairs = dict(dict(width=None, wl=None, rise=1.3, cheeks=True, lamps=False, none=False, split=9, maxrise=0.16),
                  **(stairs or {}))
    door = dict(dict(w=3.0, arch='tudor', spring=2.55, style='grid'), **(door or {}))
    # the floor stands on the ground in front of the door, not at the lowest corner of the footprint (the halls sit on
    # slopes: 대우관 별관's front is ~3 m above that corner and would bury the whole flight); `rise` is how high the
    # porch stands over the ground just in front of the hall.  z_floor: the door threshold given outright (대우관, whose
    # front ground build_campus.py has reshaped round its podium)
    if z_floor is None:
        z0 = lift_base(z0, cx, cy, ang, W / 2 + (1.8 if portal == 'flat' else 3.3), 1.2, stairs['rise'])
    else:
        z0 = z_floor - 1.2
    mb = MeshBuilder('lm_' + name)
    iv = MeshBuilder('lm_' + name + '_ivy')
    mb.xf = iv.xf = local_frame(cx, cy, ang, z0)
    plinth = 1.3
    Hw = plinth + floors * fh + 0.6
    gl = local_ground(mb)
    fbay, fww, fmull = (modern['bay'], modern['ww'], modern.get('mull', 2)) if modern else (3.3, 0.5, 2)
    # --- main block walls
    body = rect(L, W)
    stone_base(mb, body, plinth, wall)
    for i in range(4):
        a, bb = body[i], body[(i + 1) % 4]
        P, Le, t, n = edge_P(a, bb)
        if Le < W + 0.1:          # gable ends
            window_grid(mb, P, Le, plinth, floors, fh, 3.4, wall, ww=0.42, trim='stone_trim', mull=1)
            basement_windows(mb, P, 0, Le, 3.4, plinth, gl, wall, ww=0.42)
            flat_wall(mb, P, 0, Le, plinth + floors * fh, Hw, wall)
            # gable triangle + coping
            hz = Hw + (Le / 2) * pitch
            mb.face([P(0, Hw), P(Le, Hw), P(Le / 2, hz)], wall)
            mb.quad(P(-0.2, Hw, 0.25), P(Le / 2, hz + 0.35, 0.25), P(Le / 2, hz + 0.35, -0.2), P(-0.2, Hw, -0.2), 'stone_trim')
            mb.quad(P(Le / 2, hz + 0.35, 0.25), P(Le + 0.2, Hw, 0.25), P(Le + 0.2, Hw, -0.2), P(Le / 2, hz + 0.35, -0.2), 'stone_trim')
            if ivy:
                ivy_patch(iv, P, 0, Le, 0, hz - 0.4, 5.5, i, cover=ivy,
                          holes=win_holes(Le, plinth, floors, fh, 3.4, ww=0.42),
                          top=lambda s, Le=Le: Hw + (Le / 2 - abs(s - Le / 2)) * pitch - 0.4)
        else:
            front_side = (i == 0)
            if not front_side and rear is not None:
                rear(mb, P, Le, plinth, floors, fh, Hw, wall)      # a back of its own (대우관), no buttresses
                continue
            if front_side:
                tw = tower_w
                s_t0, s_t1 = Le / 2 - tw / 2, Le / 2 + tw / 2
                if portal == 'flat':
                    # the door's bay (flat_portal: tower_w + 0.4 wide, its cornice 0.25 m wider, topped at
                    # plinth + fh + 1.65) stands in front of the windows it overlaps: plain wall beside it below
                    # that (the door photo), short windows over it.  Before: a 0.5 m sliver of a window beside the
                    # bay on the ground floor and a notch under the cornice
                    hb, zt = (tower_w + 0.4) / 2 + 0.25, plinth + fh + 1.65 + 0.1
                    window_grid(mb, P, Le, plinth, floors, fh, 3.3, wall, ww=0.55, trim='stone_trim', mull=2,
                                low=lambda w0, w1: zt if w0 - Le / 2 < hb and w1 - Le / 2 > -hb else None)
                else:
                    window_grid(mb, P, Le, plinth, floors, fh, fbay, wall, ww=fww, trim='stone_trim', mull=fmull, s_start=0, s_end=s_t0)
                    window_grid(mb, P, Le, plinth, floors, fh, fbay, wall, ww=fww, trim='stone_trim', mull=fmull, s_start=s_t1, s_end=Le)
                    flat_wall(mb, P, s_t0, s_t1, plinth, Hw, wall)
                    for (a_, b_) in ((0, s_t0), (s_t1, Le)):
                        if wings:      # the end pavilions stand in front of the outer bays
                            a_, b_ = max(a_, 8.0 if a_ == 0 else a_), min(b_, Le - 8.0 if b_ == Le else b_)
                        basement_windows(mb, P, a_, b_, 3.3, plinth, gl, wall)
            else:
                window_grid(mb, P, Le, plinth, floors, fh, 3.3, wall, ww=0.5, trim='stone_trim', mull=2)
                basement_windows(mb, P, 0, Le, 3.3, plinth, gl, wall)
            flat_wall(mb, P, 0, Le, plinth + floors * fh, Hw, wall)
            # buttresses
            nbut = 0 if modern else int(round(Le / 6.6))
            for k in range(1, nbut):
                s = k * Le / nbut
                if front_side and abs(s - Le / 2) < tower_w / 2 + 1:
                    continue
                c = P(s, 0, 0.3)
                mb.box((c[0], c[1], plinth + (Hw - plinth - 1.5) / 2), (0.7, 0.6, Hw - plinth - 1.5), wall,
                       rotz=math.atan2(t.y, t.x), mats={'top': 'stone_trim'})
                if ivy:        # the vines climb the buttress fronts too
                    ivy_patch(iv, lambda ss, zz, dd=0.0: P(ss, zz, dd + 0.6), s - 0.4, s + 0.4, 0, Hw - 1.2, 5.5,
                              i * 3 + k * 17, cover=ivy)
            if modern:
                bar(mb, P, -0.15, Hw + 0.25, Le + 0.15, Hw + 0.25, 0.5, -0.3, 0.12, 'stone_trim', ends=True)
                for (ga, gb) in (((0.0, s_t0), (s_t1, Le)) if front_side else ()):
                    ng = max(1, int(round((gb - ga) / fbay)))
                    for k in range(ng):
                        gablet(mb, P, n, ga + (k + 0.5) * (gb - ga) / ng, Hw + 0.5, 3.0, 1.7, wall, 3.0, Hw + pitch * 3.0)
            # parapet with battlements along the eaves
            nm = 0 if modern else int(Le / 1.6)
            for k in range(nm):
                if k % 2 == 0:
                    c = P((k + 0.5) * Le / nm, Hw + 0.45, 0.0)
                    mb.box(c, (Le / nm, 0.45, 0.9), 'stone_trim', rotz=math.atan2(t.y, t.x), skip=('bottom',))
            if ivy:
                if front_side:
                    # (none behind the tower: hidden there anyway, and it would grow into the entrance hall)
                    holes = (win_holes(Le, plinth, floors, fh, 3.3, ww=0.5, s_end=s_t0)
                             + win_holes(Le, plinth, floors, fh, 3.3, ww=0.5, s_start=s_t1)
                             + ([(s_t0 - 0.3, s_t1 + 0.3, -1.0, Hw + 1.0)] if portal != 'flat' else []))
                else:
                    holes = win_holes(Le, plinth, floors, fh, 3.3, ww=0.5)
                ivy_patch(iv, P, 0, Le, 0, Hw + 0.3, 5.5, i * 3, cover=ivy, holes=holes)
    # --- slate roof (gable along L)
    hz = Hw + (W / 2) * pitch
    A, B, C, D = (-L / 2, -W / 2 - 0.3, Hw - 0.3 * pitch), (L / 2, -W / 2 - 0.3, Hw - 0.3 * pitch), (L / 2, W / 2 + 0.3, Hw - 0.3 * pitch), (-L / 2, W / 2 + 0.3, Hw - 0.3 * pitch)
    R1, R2 = (-L / 2, 0, hz), (L / 2, 0, hz)
    mb.face([A, B, R2, R1], 'roof_slate')
    mb.face([C, D, R1, R2], 'roof_slate')
    mb.box((0, 0, hz + 0.1), (L, 0.35, 0.3), 'metal_dark')
    # dormers on the front roof slope
    for k in (range(-2, 3) if dormers else ()):
        if k == 0:
            continue
        x = k * L / 6
        zb_ = Hw + 0.8
        mb.box((x, -W / 4 + 0.4, zb_ + 1.0), (1.8, 1.6, 2.0), wall, mats={'front': 'glass'})
        mb.face([(x - 1.0, -W / 4 - 0.5, zb_ + 2.0), (x + 1.0, -W / 4 - 0.5, zb_ + 2.0), (x, -W / 4 - 0.5, zb_ + 3.0)], 'stone_trim')
        mb.face([(x - 1.0, -W / 4 - 0.5, zb_ + 2.0), (x, -W / 4 - 0.5, zb_ + 3.0), (x, -W / 4 + 1.2, zb_ + 3.0), (x - 1.0, -W / 4 + 1.2, zb_ + 2.0)][::-1], 'roof_slate')
        mb.face([(x + 1.0, -W / 4 - 0.5, zb_ + 2.0), (x + 1.0, -W / 4 + 1.2, zb_ + 2.0), (x, -W / 4 + 1.2, zb_ + 3.0), (x, -W / 4 - 0.5, zb_ + 3.0)][::-1], 'roof_slate')
    # --- end pavilions projecting forward with front gables
    if wings:
        for sgn in (-1, 1):
            pw = 8.0
            x0 = sgn * (L / 2 - pw / 2)
            proj = 1.6
            yb = -W / 2 - proj
            P, Le, t, n = edge_P((x0 - pw / 2, yb), (x0 + pw / 2, yb))
            window_grid(mb, P, Le, plinth, floors, fh, 4.0, wall, ww=0.55, trim='stone_trim', mull=2)
            basement_windows(mb, P, 0, Le, 4.0, plinth, gl, wall, ww=0.55)
            flat_wall(mb, P, 0, Le, plinth + floors * fh, Hw, wall)
            ghz = Hw + pw / 2 * 1.1
            mb.face([P(0, Hw), P(Le, Hw), P(Le / 2, ghz)], wall)
            mb.quad(P(-0.2, Hw, 0.25), P(Le / 2, ghz + 0.35, 0.25), P(Le / 2, ghz + 0.35, -0.2), P(-0.2, Hw, -0.2), 'stone_trim')
            mb.quad(P(Le / 2, ghz + 0.35, 0.25), P(Le + 0.2, Hw, 0.25), P(Le + 0.2, Hw, -0.2), P(Le / 2, ghz + 0.35, -0.2), 'stone_trim')
            # sides of the projection
            for (sx, ex) in ((x0 - pw / 2, -1), (x0 + pw / 2, 1)):
                pa, pb = ((sx, -W / 2), (sx, yb)) if ex < 0 else ((sx, yb), (sx, -W / 2))
                P2, Le2, _, _ = edge_P(pa, pb)
                flat_wall(mb, P2, 0, Le2, -4, Hw, wall)
            stone_base(mb, [(x0 - pw / 2, yb), (x0 + pw / 2, yb), (x0 + pw / 2, -W / 2), (x0 - pw / 2, -W / 2)], plinth, wall)
            # little gable roof over the projection
            mb.face([(x0 - pw / 2 - 0.3, yb - 0.3, Hw - 0.2), (x0, yb - 0.3, ghz), (x0, -W / 4, ghz), (x0 - pw / 2 - 0.3, -W / 4, Hw - 0.2)][::-1], 'roof_slate')
            mb.face([(x0 + pw / 2 + 0.3, yb - 0.3, Hw - 0.2), (x0 + pw / 2 + 0.3, -W / 4, Hw - 0.2), (x0, -W / 4, ghz), (x0, yb - 0.3, ghz)][::-1], 'roof_slate')
            if ivy:
                ivy_patch(iv, P, 0, Le, 0, ghz - 0.4, 5.5, sgn * 7, cover=ivy,
                          holes=win_holes(Le, plinth, floors, fh, 4.0, ww=0.55),
                          top=lambda s, Le=Le: Hw + (Le / 2 - abs(s - Le / 2)) * 1.1 - 0.4)
    if portal == 'flat':
        wb, nbut = L / max(1, round(L / 3.3)), int(round(L / 6.6))      # the front's window bay and buttresses
        w_out = 2 * wb + 0.55 * wb / 2                                       # outer jamb of the first window out
        b_in = min((abs(k * L / nbut - L / 2) for k in range(1, nbut) if abs(k * L / nbut - L / 2) > w_out),
                   default=w_out + 1.7) - 0.35
        flat_portal(mb, W, plinth, fh, wall, bw=tower_w + 0.4, gfn=local_ground(mb), pier=(w_out + b_in) / 2)
        mb.z_base = z0
        return [mb, iv]
    # --- central tower
    tw = tower_w
    tproj = 3.0
    Ht = Hw + tower_extra
    ty0 = -W / 2 - tproj
    tower = [(-tw / 2, ty0), (tw / 2, ty0), (tw / 2, ty0 + tw), (-tw / 2, ty0 + tw)]
    stone_base(mb, tower, plinth, wall)
    for i in range(4):
        a, bb = tower[i], tower[(i + 1) % 4]
        P, Le, t, n = edge_P(a, bb)
        if i == 0:
            # entrance: a moulded four-centred (Tudor) arch over glazed steel doors set back in the reveal, then a
            # mullioned window for each floor above, as on the tower fronts in the photos; clock-less belfry openings
            ow = door['w']
            e0, e1 = Le / 2 - ow / 2, Le / 2 + ow / 2
            zd = plinth - 0.1
            kind = door['arch']
            zs = zd + door['spring']
            apts = arch_points(e0, e1, zs, kind, 14)
            zap = max(z for _, z in apts)
            rec, band = 0.9, 0.3
            zt = zap + band + 0.15
            flat_wall(mb, P, 0, e0 - band, -0.5, Ht, wall)
            flat_wall(mb, P, e1 + band, Le, -0.5, Ht, wall)
            flat_wall(mb, P, e0 - band, e1 + band, zt, Ht, wall)
            flat_wall(mb, P, e0, e1, -0.5, zd, wall)
            for (a_, b_) in ((e0 - band, e0), (e1, e1 + band)):              # stone jambs of the surround
                flat_wall(mb, P, a_, b_, -0.5, zt, 'stone_trim', d=0.05)
                mb.quad(P(a_, -0.5, 0), P(a_, -0.5, 0.05), P(a_, zt, 0.05), P(a_, zt, 0), 'stone_trim')
                mb.quad(P(b_, -0.5, 0.05), P(b_, -0.5, 0), P(b_, zt, 0), P(b_, zt, 0.05), 'stone_trim')
            arch_fill(mb, lambda s_, z_, d_=0.0: P(s_, z_, d_ + 0.05), e0 - band, e1 + band, zs, zt, 0.05, 'stone_trim', kind, 14)
            arch_fill(mb, lambda s_, z_, d_=0.0: P(s_, z_, d_ + 0.08), e0 - band, e1 + band, zs + band * 0.2, zt, 0.001, wall, kind, 14)
            mb.quad(P(e0 - band, zt, 0.05), P(e1 + band, zt, 0.05), P(e1 + band, zt, 0), P(e0 - band, zt, 0), 'stone_trim')
            arch_fill(mb, P, e0, e1, zs, zt, rec, 'stone_trim', kind, 14)     # soffit of the deep reveal
            mb.quad(P(e0, zd, 0), P(e0, zd, -rec), P(e0, zs, -rec), P(e0, zs, 0), 'stone_trim')
            mb.quad(P(e1, zd, -rec), P(e1, zd, 0), P(e1, zs, 0), P(e1, zs, -rec), 'stone_trim')
            glazed_door(mb, P, e0, e1, zd, zs, kind, -rec + 0.02, door['style'])
            # the entrance hall seen through the glass: as deep as the tower stands out from the main wall
            vestibule(mb, P, e0 - 0.5, e1 + 0.5, zd, min(zap + 0.3, zd + 4.4), -rec - 0.01, tproj - rec - 0.05)
            wins = []
            for f in range(1, tower_floors or floors):
                w0, w1 = Le / 2 - min(1.3, tw * 0.15), Le / 2 + min(1.3, tw * 0.15)
                zw0, zw1 = plinth + f * fh + 0.9, plinth + (f + 1) * fh - 0.6
                if zw0 < zt + 0.3:          # a tall door (대우관's pointed arch) takes the first window's place
                    continue
                wins.append((w0, w1, zw0, zw1))
                mb.quad(P(w0, zw0, 0.02), P(w1, zw0, 0.02), P(w1, zw1, 0.02), P(w0, zw1, 0.02), 'glass')
                nl_ = 4 if modern else 3        # (대우관: four lights, and a narrow light and a single one either side,
                for k_ in range(1, nl_):         # as the 1995 - 96 winter photo of its front has them: reference/고증/3.6.5)
                    sm = w0 + (w1 - w0) * k_ / nl_
                    bar(mb, P, sm, zw0, sm, zw1, 0.14, 0.02, 0.1, 'stone_trim')
                if modern:
                    for sg_ in (-1, 1):
                        for c_, hw_ in ((1.67, 0.18), (3.45, 0.31)):
                            a_, b_ = Le / 2 + sg_ * c_ - hw_, Le / 2 + sg_ * c_ + hw_
                            mb.quad(P(a_, zw0, 0.02), P(b_, zw0, 0.02), P(b_, zw1, 0.02), P(a_, zw1, 0.02), 'glass')
                            for (p_, q_, za_, zb_) in ((a_ - 0.12, a_, zw0 - 0.12, zw1 + 0.12), (b_, b_ + 0.12, zw0 - 0.12, zw1 + 0.12),
                                                       (a_ - 0.12, b_ + 0.12, zw0 - 0.14, zw0), (a_ - 0.12, b_ + 0.12, zw1, zw1 + 0.14)):
                                bar(mb, P, p_, (za_ + zb_) / 2, q_, (za_ + zb_) / 2, zb_ - za_, 0.0, 0.1, 'stone_trim', ends=True)
                bar(mb, P, w0, zw0 + (zw1 - zw0) * 0.7, w1, zw0 + (zw1 - zw0) * 0.7, 0.1, 0.02, 0.08, 'stone_trim')
                for (a_, b_, za_, zb_) in ((w0 - 0.18, w0, zw0 - 0.18, zw1 + 0.2), (w1, w1 + 0.18, zw0 - 0.18, zw1 + 0.2),
                                          (w0 - 0.18, w1 + 0.18, zw0 - 0.18, zw0), (w0 - 0.28, w1 + 0.28, zw1, zw1 + 0.22)):
                    bar(mb, P, a_, (za_ + zb_) / 2, b_, (za_ + zb_) / 2, zb_ - za_, 0.0, 0.12, 'stone_trim', ends=True)
        else:
            flat_wall(mb, P, 0, Le, -0.5 if i != 2 else Hw, Ht, wall)
        # belfry louvres
        bw0, bw1 = Le / 2 - 0.9, Le / 2 + 0.9
        if not modern:
            mb.quad(P(bw0, Ht - 4.5, 0.03), P(bw1, Ht - 4.5, 0.03), P(bw1, Ht - 1.5, 0.03), P(bw0, Ht - 1.5, 0.03), 'metal_dark')
            arch_fill(mb, P, bw0, bw1, Ht - 1.5, Ht - 0.4, 0.0001, 'stone_trim', 'pointed', 6)
        else:
            bar(mb, P, -0.12, Ht + 0.2, Le + 0.12, Ht + 0.2, 0.4, -0.3, 0.12, 'stone_trim', ends=True)      # coping
            if i == 0:                                                                              # the emblem
                oface(mb, [P(Le / 2 + 0.62 * math.cos(2 * math.pi * k_ / 16), Ht - 1.9 + 0.62 * math.sin(2 * math.pi * k_ / 16), 0.05)
                           for k_ in range(16)], 'stone_trim', n)
        # string course
        mb.quad(P(-0.15, Hw, 0.18), P(Le + 0.15, Hw, 0.18), P(Le + 0.15, Hw + 0.3, 0.18), P(-0.15, Hw + 0.3, 0.18), 'stone_trim')
        # battlements
        nm = 0 if modern else 5
        for k in range(nm):
            if k % 2 == 0:
                c = P((k + 0.5) * Le / nm, Ht + 0.55, 0.05)
                mb.box(c, (Le / nm, 0.55, 1.1), 'stone_trim', rotz=math.atan2(t.y, t.x), skip=('bottom',))
        if ivy:
            holes = [(bw0, bw1, Ht - 4.5, Ht - 0.4)]
            if i == 0:
                holes += [(e0 - band - 0.25, e1 + band + 0.25, -1.0, zt + 0.3)] + [(a_ - 0.35, b_ + 0.35, za_ - 0.3, zb_ + 0.35) for a_, b_, za_, zb_ in wins]
            ivy_patch(iv, P, 0, Le, Hw if i == 2 else 0, Ht - 0.5, 5.5, 11 + i, cover=ivy * 0.95, holes=holes)
    mb.face([(p[0], p[1], Ht) for p in tower], 'roof_flat')
    if modern:
        for (px_, py_) in tower:                    # the head steps up at the corners
            mb.box((px_ - math.copysign(0.65, px_), py_ + (0.65 if py_ < ty0 + 1.0 else -0.65), Ht + 0.45), (1.5, 1.5, 0.9), wall,
                   mats={'top': 'stone_trim'}, skip=('bottom',))
        mb.cylinder((0.0, ty0 + tw / 2), 1.5, Ht, Ht + 1.9, 'paint_white', seg=20, mat_cap='roof_flat')
    # corner pinnacles
    for (px_, py_) in (() if modern else tower):
        mb.box((px_, py_, Ht + 0.9), (0.9, 0.9, 1.8), 'stone_trim', skip=('bottom',))
        mb.face([(px_ - .45, py_ - .45, Ht + 1.8), (px_ + .45, py_ - .45, Ht + 1.8), (px_, py_, Ht + 3.2)], 'stone_trim')
        mb.face([(px_ + .45, py_ - .45, Ht + 1.8), (px_ + .45, py_ + .45, Ht + 1.8), (px_, py_, Ht + 3.2)], 'stone_trim')
        mb.face([(px_ + .45, py_ + .45, Ht + 1.8), (px_ - .45, py_ + .45, Ht + 1.8), (px_, py_, Ht + 3.2)], 'stone_trim')
        mb.face([(px_ - .45, py_ + .45, Ht + 1.8), (px_ - .45, py_ - .45, Ht + 1.8), (px_, py_, Ht + 3.2)], 'stone_trim')
    # entrance steps: porch, granite flights with a landing, rubble side walls and capped posts
    sw = stairs['width'] or min(tw * 0.5, 4.4)
    if not stairs['none']:
        hall_steps(mb, ty0, plinth - 0.1, sw, local_ground(mb), wall=wall, wl=stairs['wl'], cheeks=stairs['cheeks'],
                   lamps=stairs['lamps'], split_at=stairs['split'], maxrise=stairs['maxrise'])
    mb.tower_front = ty0
    mb.tower_info = (ty0, tw, Ht)
    mb.z_base = z0
    return [mb, iv]


# ============================================================================= 대우관 (1984)
def gable_hall(mb, u0, u1, v0, v1, floors, fh, wall, pitch=1.3, plinth=1.0, bay=3.3, iv=None, ivy=0.0, seed=0, gothic_trim=False,
               blind=(), finial=True, oriel=None, rear=None, roof='roof_slate', skylights=None):
    """A stone hall in the builder's local frame whose ridge runs along v, with steep gables on its two v ends
    (the end pavilions of 대우관: their gables face the forecourt).  blind: the sides (0 front, 1, 2 back, 3) whose
    ground storey has no windows (the ground stands a storey higher there).  rear: the back gable end laid out as
    gable_rear() reads it (instead of the window grid); roof: the slopes' material; skylights: [(side, x, v), ...]
    roof lights, side 0 the u0 slope and 1 the u1 slope, x their middle's distance in from the wall line."""
    W = u1 - u0
    Hw = plinth + floors * fh + 0.6
    hz = Hw + W / 2 * pitch
    body = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    stone_base(mb, body, plinth, wall)
    gl = local_ground(mb)
    for i in range(4):
        P, Le, t, n = edge_P(body[i], body[(i + 1) % 4])
        if i == 2 and rear:
            gable_rear(mb, P, Le, wall, plinth, plinth + floors * fh, Hw, rear)
        elif i in blind:
            flat_wall(mb, P, 0, Le, plinth, plinth + fh, wall)
            window_grid(mb, P, Le, plinth + fh, floors - 1, fh, bay, wall, ww=0.5, trim='stone_trim', mull=2)
        else:
            window_grid(mb, P, Le, plinth, floors, fh, bay, wall, ww=0.5, trim='stone_trim', mull=2)
        if plinth > 1.2:
            basement_windows(mb, P, 0, Le, bay, plinth, gl, wall)
        if not (i == 2 and rear):
            flat_wall(mb, P, 0, Le, plinth + floors * fh, Hw, wall)
        if gothic_trim and i in (1, 3):
            # as on the old stone halls (언더우드관): buttresses up the long sides and a battlemented parapet
            nbut = int(round(Le / 6.6))
            for k in range(1, nbut):
                c = P(k * Le / nbut, 0, 0.3)
                mb.box((c[0], c[1], plinth + (Hw - plinth - 1.5) / 2), (0.7, 0.6, Hw - plinth - 1.5), wall,
                       rotz=math.atan2(t.y, t.x), mats={'top': 'stone_trim'})
            nm = int(Le / 1.6)
            for k in range(0, nm, 2):
                c = P((k + 0.5) * Le / nm, Hw + 0.45, 0.0)
                mb.box(c, (Le / nm, 0.45, 0.9), 'stone_trim', rotz=math.atan2(t.y, t.x), skip=('bottom',))
        if iv is not None and ivy:
            gable = i in (0, 2)
            ivy_patch(iv, P, 0, Le, 0, (hz - 0.4) if gable else Hw + 0.3, 5.5, seed + i * 5, cover=ivy,
                      holes=win_holes(Le, plinth, floors, fh, bay, ww=0.5),
                      top=(lambda s_, Le=Le: Hw + (Le / 2 - abs(s_ - Le / 2)) * pitch - 0.4) if gable else None)
        mb.quad(P(-0.1, Hw - 0.1, 0.2), P(Le + 0.1, Hw - 0.1, 0.2), P(Le + 0.1, Hw + 0.2, 0.2), P(-0.1, Hw + 0.2, 0.2), 'stone_trim')
        if i in (0, 2):     # gable end: triangle, coping and a finial
            mb.face([P(0, Hw), P(Le, Hw), P(Le / 2, hz)], wall)
            mb.quad(P(-0.25, Hw, 0.3), P(Le / 2, hz + 0.4, 0.3), P(Le / 2, hz + 0.4, -0.2), P(-0.25, Hw, -0.2), 'stone_trim')
            mb.quad(P(Le / 2, hz + 0.4, 0.3), P(Le + 0.25, Hw, 0.3), P(Le + 0.25, Hw, -0.2), P(Le / 2, hz + 0.4, -0.2), 'stone_trim')
            c = P(Le / 2, hz + 0.9, 0.05)
            if finial:
                mb.box(c, (0.7, 0.7, 1.2), 'stone_trim', rotz=math.atan2(t.y, t.x), skip=('bottom',))
            if i == 2 and rear and rear.get('kneeler'):
                # shoulders: the coping runs level over the corners before it climbs (2004 photo, the scans' level
                # bright band over the eaves at both corners)
                kw = rear['kneeler']
                for s0_, s1_ in ((-0.3, kw), (Le - kw, Le + 0.3)):
                    q = P((s0_ + s1_) / 2, Hw + 0.3, 0.05)
                    mb.box(q, (s1_ - s0_, 0.55, 0.6), 'stone_trim', rotz=math.atan2(t.y, t.x), skip=('bottom',))
        if i == 0 and oriel:
            # (대우관's pavilions: a bay of three lights standing out of the middle of the front over the storeys
            # oriel = (first, last), a small slate-faced gable over its head)
            f0, f1 = oriel
            ow_, od_ = 3.5, 0.6
            sa, sb = Le / 2 - ow_ / 2, Le / 2 + ow_ / 2
            za, zb = plinth + f0 * fh + 0.3, plinth + (f1 + 1) * fh - 0.15
            O = lambda s_, z_, d_=0.0: P(s_, z_, d_ + od_)
            flat_wall(mb, O, sa, sb, za, zb, wall)
            oface(mb, [P(sa, za, 0), P(sa, za, od_), P(sa, zb, od_), P(sa, zb, 0)], wall, tuple(-t))
            oface(mb, [P(sb, za, 0), P(sb, za, od_), P(sb, zb, od_), P(sb, zb, 0)], wall, tuple(t))
            oface(mb, [P(sa, zb, 0), P(sb, zb, 0), P(sb, zb, od_), P(sa, zb, od_)], 'stone_trim', (0, 0, 1))
            oface(mb, [P(sa, za, 0), P(sb, za, 0), P(sb, za, od_), P(sa, za, od_)], 'stone_trim', (0, 0, -1))
            for f in range(f0, f1 + 1):
                zs_, zh_ = plinth + f * fh + 0.9, plinth + (f + 1) * fh - 0.6
                g0, g1 = sa + 0.3, sb - 0.3
                mb.quad(O(g0, zs_, 0.02), O(g1, zs_, 0.02), O(g1, zh_, 0.02), O(g0, zh_, 0.02), 'glass')
                for sm in (g0 + (g1 - g0) / 3, g0 + 2 * (g1 - g0) / 3):
                    bar(mb, O, sm, zs_, sm, zh_, 0.14, 0.02, 0.1, 'stone_trim')
                bar(mb, O, g0 - 0.15, zs_ - 0.09, g1 + 0.15, zs_ - 0.09, 0.18, 0.0, 0.1, 'stone_trim', ends=True)
                bar(mb, O, g0 - 0.15, zh_ + 0.1, g1 + 0.15, zh_ + 0.1, 0.2, 0.0, 0.1, 'stone_trim', ends=True)
            gablet(mb, O, n, Le / 2, zb, ow_ + 0.3, 1.5, wall, od_, zb)
    uc = (u0 + u1) / 2
    e = 0.35
    A, B = (u0 - e, v0 - e, Hw - e * pitch), (u0 - e, v1 + e, Hw - e * pitch)
    C, D = (u1 + e, v1 + e, Hw - e * pitch), (u1 + e, v0 - e, Hw - e * pitch)
    R1, R2 = (uc, v0 - e, hz), (uc, v1 + e, hz)
    mb.face([A, R1, R2, B], roof)
    mb.face([C, R2, R1, D], roof)
    mb.box((uc, (v0 + v1) / 2, hz + 0.1), (0.35, v1 - v0, 0.3), 'metal_dark')
    # roof lights flush with the slope: a dark frame and the glass, 0.9 m up the slope and 1.0 m along it
    for side, x, v in (skylights or ()):
        sg = -1.0 if side == 0 else 1.0
        ue = u0 if side == 0 else u1                         # (the wall line; the slope rises inwards from it)
        for (hx, hv, lift, mat) in ((0.42, 0.55, 0.03, 'metal_dark'), (0.36, 0.48, 0.05, 'glass_reflect')):
            xa, xb = x - hx, x + hx
            Q = lambda xx, vv: (ue - sg * xx, vv, Hw + xx * pitch + lift)
            pts = [Q(xa, v - hv), Q(xb, v - hv), Q(xb, v + hv), Q(xa, v + hv)]
            mb.face(pts if side == 0 else pts[::-1], mat)


def gable_rear(mb, P, Le, wall, z_a, z_b, Hw, r):
    """대우관's wings' back gable ends (reference/고증/3.6 「날개 뒤 끝 박공」: the 1996 winter scan 27/14 and the July
    1997 one 27/15 unfolded on the wall's plane, reference/동문_이중윤/2004-09_대우관_뒤쪽_주차장에서.jpg): a blank wall
    over the low court, four rows of windows, a single light near each corner and a bay standing out of the middle
    with five narrow lights a row, the bay's own low gable under the main one with a dark vent in it.  P(s, z, d) the
    end's plane, z in the hall's local heights.  r: rows [(za, zb)], side (centre of the corner lights from each end),
    bay (half width), proud, lights (n, pitch, width), bay_top (feet, apex over Hw)"""
    rows, sd, bw, pr = r['rows'], r['side'], r['bay'], r['proud']
    n_l, p_l, w_l = r['lights']
    sm = Le / 2
    ba, bb = sm - bw, sm + bw
    holes = [(c - 0.4, c + 0.4, za, zb) for za, zb in rows for c in (sd, Le - sd)]
    wall_holes(mb, P, 0, ba, z_a, Hw, wall, [h for h in holes if h[1] <= ba])
    wall_holes(mb, P, bb, Le, z_a, Hw, wall, [h for h in holes if h[0] >= bb])
    for (h0, h1, za, zb) in holes:
        reveal(mb, P, h0, h1, za, zb, 0.25, 'stone_trim')
        glazing(mb, P, h0, h1, za, zb, -0.25, 1, 3, 'frame_dark', fw=0.05)
    # the bay: its face pr out, its sides back to the wall, the lights in its face
    lc = [sm + (k - (n_l - 1) / 2) * p_l for k in range(n_l)]
    bh = [(c - w_l / 2, c + w_l / 2, za, zb) for za, zb in rows for c in lc]
    Pb = lambda s_, z_, d_=0.0: P(s_, z_, d_ + pr)
    wall_holes(mb, Pb, ba, bb, z_a, Hw, wall, bh)
    for (h0, h1, za, zb) in bh:
        reveal(mb, Pb, h0, h1, za, zb, 0.2, 'stone_trim')
        glazing(mb, Pb, h0, h1, za, zb, -0.2, 1, 3, 'frame_dark', fw=0.04)
    for s_, sg in ((ba, -1), (bb, 1)):
        q = [P(s_, z_a, 0), P(s_, z_a, pr), P(s_, Hw, pr), P(s_, Hw, 0)]
        mb.face(q if sg > 0 else q[::-1], wall)
    # its own gable over the eaves line, a coping along it, the vent under its apex
    f0, f1 = r['bay_top']
    za_, zt_ = Hw + f0, Hw + f1
    mb.face([Pb(ba, Hw), Pb(bb, Hw), Pb(bb, za_), Pb(sm, zt_), Pb(ba, za_)], wall)
    for (sa, zsa), (sb, zsb) in (((ba - 0.15, za_), (sm, zt_ + 0.15)), ((sm, zt_ + 0.15), (bb + 0.15, za_))):
        mb.quad(Pb(sa, zsa, 0.12), Pb(sb, zsb, 0.12), Pb(sb, zsb, -pr), Pb(sa, zsa, -pr), 'stone_trim')
    for s_ in (ba, bb):
        mb.quad(P(s_, Hw, 0), P(s_, Hw, pr), P(s_, za_, pr), P(s_, za_, 0), wall)
    flat_wall(mb, Pb, sm - 0.4, sm + 0.4, Hw - 0.2, Hw + 0.8, 'frame_dark', d=0.02)


def daewoo_front(mb, lv, z0):
    """대우관's terrace and podium (reference/고증/3.6: the vertical aerial photos of 1997-07-28, Kakao's skyview of 2008,
    reference/대우관_정면_전경.jpg, 대우관_2024_정면과_상뜰.jpg, 대우관_블로그_본관_정면_상뜰.jpg), in the hall's own frame
    (tools/build_campus.py DAEWOO): u along the front, v into the hall (the front wall at v = 0), z from the hall's z0.
    The terrace itself is ground (a drive crosses it before the wings; lawns with clipped cones between them): here
    its south wall with the hedge and the row of conifers along its top, the planters of the tier under it, and the
    white stone podium that stands out from it before the tower, its ends rounded.  The main door is a wide low arch
    in the podium's face at the 상뜰's level, glass doors at the back of a deep porch, a blue name board over it and a
    planter of clipped shrubs on top.  Either side of the door's forecourt a flight climbs outwards along the face,
    stepped planters before it, to a landing in the rounded end, and turns back up behind the face's stepped parapet
    to the terrace."""
    uc, pd = lv['uc'], lv['podium']
    zT, zM, zP, zR = (lv[k] - z0 for k in ('terrace', 'mid', 'plaza', 'tier'))
    (tu0, tu1), (tv0, tv1) = lv['tu'], lv['drive']
    hw, vf, vs, cw = pd['hw'], pd['face'], pd['front'], pd['court']
    ow = 8.6                                     # the arch's span
    gnd = zP - 0.6
    W_ = lambda u, v, z: tuple(mb.xf @ Vector((u, v, z)))

    def walk(ua, ub, va, vb, z):
        WALK_FACES.append([W_(ua, va, z), W_(ub, va, z), W_(ub, vb, z), W_(ua, vb, z)])

    def block(ua, ub, va, vb, za, zb, mat='stone_white', top=None):
        ua, ub = sorted((ua, ub))
        mb.box(((ua + ub) / 2, (va + vb) / 2, (za + zb) / 2), (ub - ua, vb - va, zb - za), mat,
               mats={'top': top} if top else None, skip=('bottom',) if za <= gnd else ())

    def parapet(ua, ub, va, vb, z, h=1.0):
        block(ua, ub, va, vb, z, z + h - 0.12)
        ua, ub = sorted((ua, ub))
        block(ua - 0.06, ub + 0.06, va - 0.06, vb + 0.06, z + h - 0.12, z + h, 'stone_trim')

    def prism(pts, za, zb, mat='stone_white', top='stone_step'):
        """a solid on a convex outline (u, v), anticlockwise seen from above"""
        mb.face([(u, v, zb) for u, v in pts], top)
        for (ua, va), (ub, vb) in zip(pts, pts[1:] + pts[:1]):
            mb.quad((ua, va, za), (ub, vb, za), (ub, vb, zb), (ua, va, zb), mat)
        WALK_FACES.append([W_(u, v, zb) for u, v in pts])

    def ramp(ua, za, ub, zb, va, vb):
        WALK_FACES.append([W_(ua, va, za), W_(ub, va, zb), W_(ub, vb, zb), W_(ua, vb, za)])

    def bed(ua, ub, va, vb, z):
        """the soil of a planter as ground for what is planted in it (campus.json shrubs stand on the walked faces;
        tools/build_campus.py DW_BEDS plants them): set in from the planter's edges, so that no step up from the
        paving beside it reaches it (web/src/player.js stepBehind) and the walker stays out"""
        ua, ub = sorted((ua, ub))
        walk(ua + 0.2, ub - 0.2, va + 0.2, vb - 0.2, z)

    # --- the terrace's south wall either side of the podium: the wall, a planter along its top with a clipped hedge
    # and the row of pointed conifers (the photos' dark band with pale posts, v -18.3 .. -20.5).  The plants
    # themselves, here and in the planters below, are the campus' clipped shrubs (tools/build_campus.py DW_BEDS)
    for ua, ub in ((tu0, uc - hw), (uc + hw, tu1 - 8.0)):
        block(ua, ub, tv0 - 2.2, tv0, gnd, zT + 0.3, top='soil')        # (down into the ground all along)
        block(ua - 0.08, ub + 0.08, tv0 - 2.28, tv0 - 2.0, zT + 0.18, zT + 0.34, 'stone_trim')
        bed(ua, ub, tv0 - 2.2, tv0, zT + 0.3)
    # the planters of the tier under it (white kerbs round dark clipped shrubs), 13.3 .. 23.4 m either side of the axis
    for sg in (-1, 1):
        ua, ub = sorted((uc + sg * 13.3, uc + sg * 23.4))
        block(ua, ub, -23.4, -21.0, gnd, zR + 0.45, 'stone_trim', top='soil')
        bed(ua, ub, -23.4, -21.0, zR + 0.45)
    # (between the wings: clipped cones along the hall and round shrubs towards the drive, either side of the paving,
    # on the terrace's own ground)
    # --- the podium.  Its middle: the block over the porch, built round the porch (v from the face to +3) and the lit
    # lobby behind the glass (to +6)
    oa, ob = uc - ow / 2, uc + ow / 2
    ia, ib = uc - pd['up']['d'], uc + pd['up']['d']      # the head of the upper flights
    zs = zP + 2.2                                # springing of the segmental arch
    zc = zs + ow * 0.16                          # its crown = the porch ceiling
    vr, vl = vf + 3.0, vf + 5.6                  # glass screen / back of the lobby
    block(ia, oa, vf, tv0, gnd, zT, top='stone_step')
    block(ob, ib, vf, tv0, gnd, zT, top='stone_step')
    block(oa, ob, vf, tv0, zc, zT, top='stone_step')
    block(oa, ob, vl, tv0, gnd, zc)
    # (walked faces overlap their neighbours by a hand's breadth -- the terrace's own edge, the strips either side:
    # between two faces that only share an edge the walker's ground ray could slip through into the podium)
    walk(ia - 0.1, ib + 0.1, vf, tv0 + 0.15, zT)
    Pf, _, _, _ = edge_P((ia, vf), (ib, vf))     # the podium face: s from its west end, d outwards (-v)
    fa = oa - ia
    arch_fill(mb, Pf, fa, fa + ow, zs, zc + 0.01, 0.6, 'stone_white', 'segment', 16, intrados_mat='stone_trim')
    ring = arch_points(fa, fa + ow, zs, 'segment', 16)
    for (sa, za), (sb, zb) in zip(ring, ring[1:]):                     # a pale moulded ring round the arch
        bar(mb, Pf, sa, za + 0.16, sb, zb + 0.16, 0.32, 0.0, 0.06, 'stone_trim')
    for s in (fa - 0.16, fa + ow + 0.16):                              # and down the jambs
        bar(mb, Pf, s, zP, s, zs + 0.1, 0.32, 0.0, 0.06, 'stone_trim')
    mb.quad(Pf(fa, zP + 0.02, 0.3), Pf(fa + ow, zP + 0.02, 0.3), Pf(fa + ow, zP + 0.02, -3.0), Pf(fa, zP + 0.02, -3.0), 'stone_step')
    walk(oa, ob, vf - 0.3, vr, zP + 0.02)
    shopfront(mb, Pf, fa + 0.05, fa + ow - 0.05, zP, zc - 0.01, -3.0)
    vestibule(mb, Pf, fa + 0.03, fa + ow - 0.03, zP + 0.005, zc - 0.03, -3.02, vl - vr - 0.05, lights=3)
    hp = (ib - ia) / 2
    zb0 = zc + 0.45                                                    # the blue banner over the arch
    Va, Vb = 1 - 305 / 1024, 1 - 372 / 1024                            # (make_textures.py HALL_BANNERS['daewoo'])
    mb.quad(Pf(hp - 4.6, zb0, 0.03), Pf(hp + 4.6, zb0, 0.03), Pf(hp + 4.6, zb0 + 0.62, 0.03), Pf(hp - 4.6, zb0 + 0.62, 0.03), 'banner_halls',
            uvs=[(0.0, Vb), (1.0, Vb), (1.0, Va), (0.0, Va)])
    for k in range(5):                                                 # horizontal joints of the ashlar face
        z = zP + 0.6 + k * (zT - zP - 0.6) / 5
        if zs - 0.3 < z < zc + 1.2:
            continue
        # (under the arch's springing: the wall either side only, up to the jambs' moulding -- drawn the face's whole
        # width, the two lowest joints ran across the open arch, two thin lines floating before the porch)
        spans = [(0, fa - 0.32), (fa + ow + 0.32, 2 * hp)] if z < zc else [(0, 2 * hp)]
        for sa, sb in spans:
            mb.quad(Pf(sa, z, 0.012), Pf(sb, z, 0.012), Pf(sb, z + 0.03, 0.012), Pf(sa, z + 0.03, 0.012), 'stone_trim')
    parapet(ia, ib, vf, vf + 0.4, zT)                                  # the parapet over the face
    # on top: the planter of dark clipped shrubs (the photos' dark rectangle, 5.5 m by 3.8 m)
    block(uc - 2.75, uc + 2.75, -23.4, -19.6, zT, zT + 0.45, 'stone_trim', top='soil')
    bed(uc - 2.75, uc + 2.75, -23.4, -19.6, zT + 0.45)
    # --- its two sides: the strip along the terrace, the upper flight behind the face's stepped parapet, the landing
    # in the rounded end, the lower flight against the face with its stepped planters before it (the 1997 scans:
    # tools/build_campus.py DAEWOO['podium'] lo / up / planters; reference/고증/3.6.1)
    lo, up, pl = pd['lo'], pd['up'], pd['planters']
    n1, n2 = lo['n'], up['n']
    r1, r2 = (zM - zP) / n1, (zT - zM) / n2
    t1, t2 = lo['tread'], up['tread']
    d1 = lo['d']                                 # the lower flight's first riser, out from the axis
    v_up0, v_up1 = -23.2, -21.3                  # the upper flight's well
    v_lo0, v_lo1 = vf - lo['depth'], vf          # the lower flight, against the face
    v_end = vs                                   # the rounded end's south side
    d_lo = d1 + n1 * t1                          # the head of the lower flight
    for sg in (-1, 1):
        U = lambda d, sg=sg: uc + sg * d         # (d: out from the axis)
        d_in, d_out = up['d'], max(hw - 3.0, d_lo)   # the upper flight runs between them (its head by the axis)
        d_top = d_in + n2 * t2                   # ... its foot, on the landing
        # the strip along the terrace, out to the podium's end (it stopped at the upper flight's foot, 3 m short of
        # the wall beside the podium: an open pit from the terrace down to the forecourt's level), its rail over the
        # well and the landing, and round its end to the wall's planter
        block(U(d_in), U(hw), v_up1, tv0, gnd, zT, top='stone_step')
        walk(*sorted((U(d_in), U(hw))), v_up1, tv0 + 0.15, zT)
        parapet(U(d_in + 0.4), U(hw), v_up1, v_up1 + 0.35, zT)
        parapet(U(hw - 0.35), U(hw), v_up1, tv0 - 2.0, zT)
        for k in range(n2):                                                         # the upper flight, up towards the axis
            da, db = d_in + k * t2, d_in + (k + 1) * t2
            z = zT - (k + 1) * r2
            block(U(da), U(db), v_up0, v_up1, gnd, z, top='stone_step')
        # walked on: one ramp through the treads' nosings, as every other flight has it.  (A flat face on each tread
        # kept the walker's feet under the next riser: stepping over it, the low wall rays met its back and threw the
        # walker forwards, at an angle through the wall beside the flight and into the podium.)
        ramp(U(d_in), zT, U(d_top), zM, v_up0, v_up1)
        if abs(d_top - d_lo) > 0.05:
            block(U(d_top), U(d_lo), v_up0, v_up1, gnd, zM, top='stone_step')
        walk(*sorted((U(min(d_top, d_lo) - 0.1), U(max(d_top, d_lo) + 0.1))), v_up0, v_up1, zM)
        # the face beside the middle block, under the stepped parapet: from the terrace's height by the axis down to the
        # landing's at the end
        steps_ = 4
        for k in range(steps_):
            da, db = d_in + (d_out - d_in) * k / steps_, d_in + (d_out - d_in) * (k + 1) / steps_
            ztop = zT + 1.0 - (zT - zM) * k / (steps_ - 1)
            block(U(da), U(db), vf, v_up0, gnd, ztop - 0.12)
            ua, ub = sorted((U(da), U(db)))
            block(ua - 0.05, ub + 0.05, vf - 0.05, v_up0 + 0.05, ztop - 0.12, ztop, 'stone_trim')
        # the landing in the rounded end: a half round on the podium's end, from the upper flight's foot to the lower one's head
        cv, R = (v_end + v_up1) / 2, (v_up1 - v_end) / 2
        arc = [(U(d_out + R * math.cos(math.radians(a_)) * (hw - d_out) / R), cv + R * math.sin(math.radians(a_))) for a_ in range(-90, 91, 15)]
        pts = [(U(d_lo), v_end)] + arc[1:-1] + [(U(d_lo), v_up1)] if d_out <= d_lo + 1e-6 else \
            [(U(d_lo), v_end)] + arc + [(U(d_lo), v_up1)]
        if sg > 0:
            prism(pts, gnd, zM)
        else:
            prism(pts[::-1], gnd, zM)
        for (ua, va), (ub, vb) in zip(arc, arc[1:]):                               # its low parapet round the end
            c = ((ua + ub) / 2, (va + vb) / 2, zM + 0.45)
            mb.box(c, (math.hypot(ub - ua, vb - va) + 0.05, 0.3, 0.9), 'stone_white', rotz=math.atan2(vb - va, ub - ua),
                   mats={'top': 'stone_trim'}, skip=('bottom',))
        # (the landing's inner part, between the two flights, is solid under the upper flight's foot and the face)
        for k in range(n1):                                                        # the lower flight, up away from the axis
            da, db = d1 + k * t1, d1 + (k + 1) * t1
            z = zP + (k + 1) * r1
            block(U(da), U(db), v_lo0, v_lo1, gnd, z, top='stone_step')
        ramp(U(d1 - t1), zP, U(d_lo - t1), zM, v_lo0, v_lo1)                       # (from a tread before the first riser)
        walk(*sorted((U(d_lo - t1), U(d_lo + 0.1))), v_lo0, v_lo1, zM)
        # the stepped planters before the lower flight (south of it), a round shrub on each (대우관_2024_정면과_상뜰.jpg;
        # the 1997 scans: three square ones and a fourth running on round the end), and a low cheek wall between them
        # and the flight.  (They stood between the flight and the face, the flight at the podium's front.)
        for k in range(pl['n']):
            da, db = pl['d'] + pl['len'] * k, pl['d'] + pl['len'] * (k + 1)
            ztop = zP + 0.9 + (zM - zP) * (k + 0.5) / pl['n']
            block(U(da), U(db), pl['v'][0], pl['v'][1], gnd, ztop, top='soil')
            bed(U(da), U(db), pl['v'][0], pl['v'][1], ztop)
        for k in range(4):
            da, db = d1 + (d_lo - d1) * k / 4, d1 + (d_lo - d1) * (k + 1) / 4
            block(U(da), U(db), pl['v'][1], v_lo0, gnd, zP + 0.9 + (zM - zP) * (k + 1) / 4)
    for sg in (-1, 1):                                                 # globe lamps on the 상뜰 before the tier's planters
        lamp_post(mb, uc + sg * 17.0, vs - 1.6, h=3.4, z=zP - 0.05)


def sang_stone_bank(pts, name='lm_sang_stone_bank', seed=8707):
    """The bank of natural boulders along the 상뜰's west drive (tools/build_campus.py DAEWOO['bank'], Kakao roadview of
    August 2008): grey boulders 0.6 - 1.1 m long right behind the granite kerb, one course where the bank is low and a
    second set back on it where it is higher, and a lawn berm behind at the top, walked on, falling back to the lawn.
    The small clipped shrubs between the boulders are the campus's own round boxwood (build_campus.py
    SANG_BANK_SHRUBS), standing on the berm.  pts: [x, y behind the kerb (the lawn on the left going along), x, y of
    the drive's edge there (the bank's height is over it), height]."""
    rr = random.Random(seed)                     # (its own: the module's rnd keeps the other landmarks' draws)
    mb = MeshBuilder(name)
    P = [Vector((q[0], q[1])) for q in pts]
    ref = [ground_top(q[2], q[3]) for q in pts]
    L = [0.0]
    for a, b in zip(P, P[1:]):
        L.append(L[-1] + (b - a).length)
    TAPER = 1.4

    def ease(s):
        """1 along the bank, down to 0 at either end over TAPER m (the bank comes down to one low course there and its
        berm into the lawn: it ended at its full height in an open sheet of grass)"""
        t = min(1.0, max(0.0, min(s, L[-1] - s) / TAPER))
        return t * t * (3 - 2 * t)

    def seg_at(s):
        s = min(max(s, 0.0), L[-1] - 1e-6)
        k = max(i for i in range(len(L) - 1) if L[i] <= s)
        return k, (s - L[k]) / max(L[k + 1] - L[k], 1e-9)

    def at(s, raw=False):
        """point, left normal, top height at arc length s along the line (raw: the bank's full height at its ends too)"""
        k, f = seg_at(s)
        d = (P[k + 1] - P[k]).normalized()
        top = (ref[k] + pts[k][4]) * (1 - f) + (ref[k + 1] + pts[k + 1][4]) * f
        p = P[k] + (P[k + 1] - P[k]) * f
        if not raw:
            g0 = ground_top(p.x, p.y)
            top = g0 + (top - g0) * ease(s)
        return p, Vector((-d.y, d.x)), top

    def boulder(c, nrm, ln, dp, z0, z1, key):
        """a rough, rounded grey boulder: c its foot's middle, long side along the line (across nrm), flattish on top"""
        yaw = rr.uniform(-0.3, 0.3)
        t0 = Vector((nrm.y, -nrm.x))
        t, nr = t0 * math.cos(yaw) + nrm * math.sin(yaw), nrm * math.cos(yaw) - t0 * math.sin(yaw)
        seg, rings = 10, 4
        jit = [[1 + rr.uniform(-0.2, 0.2) for _ in range(seg)] for _ in range(rings + 1)]
        tilt = rr.uniform(-0.15, 0.15)
        Q = []
        for j in range(rings + 1):
            th = (math.pi / 2) * j / rings                       # foot ring (sunk) -> crown
            row = []
            for i in range(seg):
                ph = 2 * math.pi * i / seg
                r = jit[j][i] * (1.0 if j < rings else 0.0) * (1.0 if j < rings - 1 else 0.8)
                cx, cy = 0.5 * ln * r * math.cos(th) * math.cos(ph), 0.5 * dp * r * math.cos(th) * math.sin(ph)
                cz = z0 + (z1 - z0) * (math.sin(th) ** 0.55) * (1 + 0.08 * (jit[j][(i + 3) % seg] - 1)) + tilt * cx
                p = c + t * cx + nr * cy
                row.append((p.x, p.y, cz))
            Q.append(row)
        for j in range(rings):
            for i in range(seg):
                k = (i + 1) % seg
                mb.face([Q[j][i], Q[j][k], Q[j + 1][k], Q[j + 1][i]], 'stone_boulder', smooth=key)

    n = 0
    s = 0.2
    while s < L[-1] - 0.3:
        ln = rr.uniform(0.6, 1.1)
        p, nrm, top = at(s + ln / 2)
        g = ground_top(p.x, p.y)
        H, H0 = max(0.35, top - g), max(0.35, at(s + ln / 2, raw=True)[2] - g)
        dp = rr.uniform(0.5, 0.8)
        h1 = min(H0 + 0.06, rr.uniform(0.38, 0.58))              # the front course
        boulder(p + nrm * (0.08 + dp / 2), nrm, ln, dp, g - 0.12, g + min(h1, H + 0.06), 'bk%d' % n)
        if H0 > h1 + 0.12:                                       # a second course, set back on it, up to the top
            n += 1                                               # (at the ends a low stone behind the first)
            p2, nrm2, top2 = at(s + ln * rr.uniform(0.3, 0.9))
            z0 = g + h1 * 0.5 - 0.1
            boulder(p2 + nrm2 * (0.45 + dp / 2), nrm2, rr.uniform(0.55, 0.95), dp * 0.9, z0,
                    max(top2 + rr.uniform(-0.04, 0.05), z0 + 0.3), 'bk%d' % n)
        if rr.random() < 0.3:                                    # (the shrubs between them: build_campus.py now; the
            rr.uniform(0.6, 0.95)                                # draws kept, so that the boulders stay as they were)
            rr.uniform(0.22, 0.38)
        n += 1
        s += ln * rr.uniform(0.8, 0.92)
    # the berm behind: one surface over the lawn's side of the line, its height from the nearest point of the line (d
    # off it at s): up from just over the ground behind the front course's faces (d 0.2) over the boulders' backs, a
    # little under the crowns, to the top behind the second (d 1.05), level to 1.3, then down to the lawn in an S over
    # a run that grows with the drop (no steeper than 24 degrees), ending 3 cm under the ground the game draws; at the
    # bank's ends down into the lawn with the boulders.  (From d 0.55 at 0.36 m under the top it left the second
    # course's feet bare, standing stones with dark slits under the berm's front between them)  In the ground's own material
    # ('terrain_drape': the splat's lawn, its blades, the baked sun shadow), so that it meets the lawn with no seam.
    # (It was 'grass', laid only where the lawn 1.7 m back lay 0.3 m under the top: a lighter sheet in pieces, its open
    # ends and far edge standing 0.2 - 0.5 m over the lawn seen from the side, players' notes of 2026-11-30 and 12-01)
    segs = list(zip(P, P[1:]))

    def near(x, y):
        """distance off the line, arc length of its nearest point"""
        best = (1e9, 0.0)
        for k, (a, b) in enumerate(segs):
            ab = b - a
            t = min(1.0, max(0.0, ((x - a.x) * ab.x + (y - a.y) * ab.y) / max(ab.length_squared, 1e-12)))
            dd = math.hypot(x - a.x - ab.x * t, y - a.y - ab.y * t)
            if dd < best[0]:
                best = (dd, L[k] + (L[k + 1] - L[k]) * t)
        return best
    drop = []                                                    # the top over the lawn 1.3 m back, smoothed along
    for k in range(len(P)):
        d = (P[min(k + 1, len(P) - 1)] - P[max(k - 1, 0)]).normalized()
        q = P[k] + Vector((-d.y, d.x)) * 1.3
        drop.append(ref[k] + pts[k][4] - ground_drawn(q.x, q.y))
    drop = [sum(drop[max(0, k - 2):k + 3]) / len(drop[max(0, k - 2):k + 3]) for k in range(len(drop))]

    def run(s):
        k, f = seg_at(s)
        return min(3.8, max(0.9, (drop[k] * (1 - f) + drop[k + 1] * f) / 0.3))

    def zf(x, y):
        d, s = near(x, y)
        p, _, top = at(s)
        g = ground_drawn(x, y)
        if d <= 1.05:
            za = ground_drawn(p.x, p.y) + 0.05
            z = za + (top - za) * (1.0 - (1.0 - max(0.0, d - 0.2) / 0.85) ** 1.5)
        elif d <= 1.3:
            z = top
        else:
            t = min(1.0, (d - 1.3) / run(s))
            w = 1.0 - t * t * (3 - 2 * t)
            z = g + (top - g) * w - 0.03 * (1 - w)
        e = ease(s)
        return g + (z - g) * e - 0.03 * (1 - e)

    def vert(s, o):
        p, nrm, _ = at(s)
        if near(*(p + nrm * o))[0] < o - 0.02:                   # (inside a bend the normals cross: only as far as
            lo, hi = 0.0, o                                      # where another part of the line comes nearer)
            for _ in range(18):
                mid = (lo + hi) / 2
                lo, hi = (lo, mid) if near(*(p + nrm * mid))[0] < mid - 0.02 else (mid, hi)
            o = lo
        q = p + nrm * o
        return (round(q.x, 4), round(q.y, 4), zf(q.x, q.y))

    def ring(s):
        r = run(s)
        return [vert(s, o) for o in [0.2, 0.32, 0.45, 0.6, 0.8, 1.05, 1.3] + [1.3 + r * k / 8 for k in range(1, 9)] + [1.8 + r]]
    K = max(2, int(math.ceil(L[-1] / 0.5)))
    A = ring(0.0)
    nf = 0
    for k in range(K):
        B = ring(L[-1] * (k + 1) / K)
        for i in range(len(A) - 1):
            q = []
            for v in (A[i], B[i], B[i + 1], A[i + 1]):          # (collapsed corners inside a bend: a triangle or none)
                if not q or math.dist(q[-1], v) > 1e-4:
                    q.append(v)
            if len(q) > 1 and math.dist(q[0], q[-1]) < 1e-4:
                q.pop()
            if len(q) < 3 or all(z < ground_drawn(x, y) + 0.005 for x, y, z in q):
                continue                                         # (under the lawn)
            mb.face(q, 'terrain_drape', smooth='bank_berm')
            WALK_FACES.append([tuple(v) for v in q])
            nf += 1
        A = B
    print('상뜰 boulder bank: %d boulders over %.1f m, berm %d faces' % (n, L[-1], nf))
    return mb


def daewoo_rear(mb, P, Le, plinth, floors, fh, Hw, wall):
    """The back of 대우관 (the hall dates from 1996).  Its masses as the roofs of the vertical aerial photos of 1997-07-28
    have them (tools/build_campus.py DAEWOO_BACK; Kakao's base map has the same outline): a tower 13.2 m wide stands 8 m
    out of the back wall, a storey and a half over the parapet; either side of it a block 5.8 m out to the height of
    the parapet, so that the back wall itself shows only in the corners by the wings.  Their faces as Naver's street
    view of 2010-09 and Google's of 2009-11 show them from the road north of the hall: a plain coped parapet, single
    windows in pairs, in the middle of each block a stair glazed from the ground floor to the top in one tall dark
    screen with a plain box over it on the roof, the tower's middle part the highest with a row of vent pipes, a back
    door at its foot onto the floor of the open-air theatre.  P: the back wall, s from its east end."""
    db = CAMPUS['daewoo_back']
    lvf = CAMPUS['daewoo_front']
    S = lambda u: lvf['uc'] + lvf['wi'] - u                  # (daewoo(): the centre block runs wi either side of the axis)
    (tu0, tu1, tv), blocks = db['tower'], db['blocks']
    tc, tw, tp = S((tu0 + tu1) / 2), (tu1 - tu0) / 2, tv - 14.8
    zt = plinth + floors * fh       # top of the window floors
    sw = 1.6                        # half width of the stairs' glazing
    lo = -1.6
    # (the yard lies a storey over the terrace before the hall: the storey at the terrace's level is blind at the back,
    # its top just over the low court)
    p1 = plinth + fh
    for a, b in ((0.0, S(blocks[1][1])), (S(blocks[0][0]), Le)):
        window_grid(mb, P, Le, p1, floors - 1, fh, 3.3, wall, ww=0.42, trim='stone_trim', mull=1, s_start=a, s_end=b)
        flat_wall(mb, P, a, b, plinth, p1, wall)
    flat_wall(mb, P, 0, Le, zt, Hw, wall)
    bar(mb, P, -0.15, Hw + 0.15, Le + 0.15, Hw + 0.15, 0.3, -0.3, 0.12, 'stone_trim', ends=True)   # coping
    for bu0, bu1, bv in blocks:
        a, b, d = S(bu1), S(bu0), bv - 14.8
        B = lambda s, z, dd=0.0, d=d: P(s, z, dd + d)
        c = (a + b) / 2
        window_grid(mb, B, Le, p1, floors - 1, fh, 3.3, wall, ww=0.42, trim='stone_trim', mull=1, s_start=a, s_end=c - sw - 0.7)
        window_grid(mb, B, Le, p1, floors - 1, fh, 3.3, wall, ww=0.42, trim='stone_trim', mull=1, s_start=c + sw + 0.7, s_end=b)
        flat_wall(mb, B, a, c - sw - 0.7, plinth, p1, wall)
        flat_wall(mb, B, c + sw + 0.7, b, plinth, p1, wall)
        hole = (c - sw, c + sw, p1 + 0.9, zt - 0.3)
        wall_holes(mb, B, c - sw - 0.7, c + sw + 0.7, plinth, zt, wall, [hole])
        reveal(mb, B, *hole, 0.25, wall)
        glazing(mb, B, *hole, -0.25, 3, (floors - 1) * 2, 'frame_dark')
        flat_wall(mb, B, a, b, zt, Hw, wall)
        flat_wall(mb, B, a, b, lo, plinth, wall)
        mb.quad(P(a, lo, 0.0), P(a, lo, d), P(a, Hw, d), P(a, Hw, 0.0), wall)             # its sides
        mb.quad(P(b, lo, d), P(b, lo, 0.0), P(b, Hw, 0.0), P(b, Hw, d), wall)
        mb.quad(P(a, Hw, 0.0), P(a, Hw, d), P(b, Hw, d), P(b, Hw, 0.0), 'roof_flat')
        bar(mb, B, a - 0.15, Hw + 0.15, b + 0.15, Hw + 0.15, 0.3, -0.3, 0.12, 'stone_trim', ends=True)
        mb.box(B(c, Hw + 1.3, -1.5), (2 * sw + 1.8, 3.0, 3.6), wall, mats={'top': 'roof_flat'})
        bar(mb, B, c - sw - 0.95, Hw + 3.12, c + sw + 0.95, Hw + 3.12, 0.16, 0.0, 0.1, 'stone_trim', ends=True)
        for s in (a + 1.0, b - 1.0):                                                     # downpipes
            bar(mb, B, s, lo, s, Hw, 0.14, 0.0, 0.14, 'metal_dark')
    # the tower: the flanks to ht1, the middle (|s - tc| < mid) to ht2; its upper part runs back into the roof
    T = lambda s, z, d=0.0: P(s, z, d + tp)
    ht1, ht2, mid = Hw + 3.9, Hw + 5.4, 3.3
    zd = db['stage'] - mb.xf.translation.z if hasattr(mb, 'xf') and mb.xf is not None else 0.9     # the theatre's floor
    for a, b in ((tc - tw, tc - mid), (tc + mid, tc + tw)):
        window_grid(mb, T, Le, p1, floors - 1, fh, b - a, wall, ww=0.3, trim='stone_trim', mull=0, s_start=a, s_end=b)
        flat_wall(mb, T, a, b, zt, ht1, wall)
        flat_wall(mb, T, a, b, lo, p1, wall)
        mb.quad(P(a, ht1, -6.0), P(b, ht1, -6.0), P(b, ht1, tp), P(a, ht1, tp), 'roof_flat')
    window_grid(mb, T, Le, p1 + fh, floors - 2, fh, 3.3, wall, ww=0.55, trim='stone_trim', mull=1,
                s_start=tc - mid, s_end=tc + mid)
    door = (tc - 1.5, tc + 1.5, zd + 0.02, zd + 2.6)           # the back door, at the theatre's floor
    wall_holes(mb, T, tc - mid, tc + mid, lo, p1 + fh, wall, [door])
    reveal(mb, T, *door, 0.4, wall)
    shopfront(mb, T, door[0], door[1], door[2], door[3], -0.4, bays=4, door_h=2.3)
    vestibule(mb, T, door[0] - 0.2, door[1] + 0.2, door[2] + 0.002, door[3] - 0.05, -0.42, 2.0, lights=1)
    flat_wall(mb, T, tc - mid, tc + mid, zt, ht2, wall)
    mb.quad(P(tc - mid, ht2, -6.0), P(tc + mid, ht2, -6.0), P(tc + mid, ht2, tp), P(tc - mid, ht2, tp), 'roof_flat')
    for s0, z1, z0_ in ((tc - tw, ht1, lo), (tc - mid, ht2, ht1)):                  # the sides (east-facing)
        mb.quad(P(s0, z0_, -6.0), P(s0, z0_, tp), P(s0, z1, tp), P(s0, z1, -6.0), wall)
    for s1, z1, z0_ in ((tc + tw, ht1, lo), (tc + mid, ht2, ht1)):                  # (west-facing)
        mb.quad(P(s1, z0_, tp), P(s1, z0_, -6.0), P(s1, z1, -6.0), P(s1, z1, tp), wall)
    for s0, s1, z1 in ((tc - tw, tc + tw, ht1), (tc - mid, tc + mid, ht2)):            # its back, in the roof
        mb.quad(P(s1, Hw - 0.5, -6.0), P(s0, Hw - 0.5, -6.0), P(s0, z1, -6.0), P(s1, z1, -6.0), wall)
    for s in (tc - tw, tc - mid, tc + mid, tc + tw):                                  # strips up the tower
        bar(mb, T, s, lo, s, (ht2 if abs(s - tc) < mid + 0.1 else ht1) + 0.25, 0.45, 0.0, 0.22, wall, ends=True)
    for a, b, z in ((tc - tw - 0.15, tc - mid, ht1), (tc + mid, tc + tw + 0.15, ht1), (tc - mid - 0.15, tc + mid + 0.15, ht2)):
        bar(mb, T, a, z + 0.12, b, z + 0.12, 0.25, -0.2, 0.3, 'stone_trim', ends=True)
    for k in range(5):                                                                # vent pipes
        c = P(tc - 2.0 + k, 0.0, tp - 1.3)
        mb.cylinder((c[0], c[1]), 0.15, ht2, ht2 + 1.6, 'metal', seg=8)
        mb.cylinder((c[0], c[1]), 0.22, ht2 + 1.6, ht2 + 1.75, 'metal', seg=8)


def daewoo_back(mb, z0):
    """The yard behind 대우관 as the vertical aerial photos of 1997-07-28 have it (tools/build_campus.py DAEWOO_BACK,
    reference/고증/3.6.2; Naver street view 2010-09 for what stands up), in the hall's frame (u, v, height over z0):
    the half-round open-air theatre behind the back tower (a paved floor, six stepped seats round its north and east,
    the walk round their top and the landing at the head of the flight from the low court), the planter round its
    west rim, the retaining walls of the upper car park with the mouth of the underground one, the flight, the round
    cooling tower by the upper car park's mouth and the iron fence along the road to 북문.  Returns the upper level's
    deck (world coordinates): the ground's own material over the cells of the 5 m grid the walls' drops pull down."""
    db = CAMPUS['daewoo_back']
    C = Vector(db['c'])
    LOW, ST, TOP = db['low'] - z0, db['stage'] - z0, db['top'] - z0
    lot = lambda v: TOP - 0.1 + 0.0215 * (min(v, 75.0) - 40.0) + 0.04 * max(0.0, v - 75.0)
    gl = local_ground(mb)
    W_ = lambda p: tuple(mb.xf @ Vector(p))
    pol = lambda r, a: (C.x + r * math.cos(math.radians(a)), C.y + r * math.sin(math.radians(a)))
    STONE, STEP, PAVE, CAP = 'stone_granite', 'stone_step', 'granite_light', 'stone_trim'
    rr = random.Random(157)

    def flat(pts, zs, mat, walk=True):
        """a face seen from above; zs: one height or one for each point"""
        zs = zs if hasattr(zs, '__len__') else [zs] * len(pts)
        q = [(p[0], p[1], z) for p, z in zip(pts, zs)]
        ar = sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))
        q = q if ar > 0 else q[::-1]
        mb.face(q, mat)
        if walk:
            WALK_FACES.append([W_(p) for p in q])

    def prism(pts, zb, zt, mat, cap=CAP, top=True):
        """an upright body on a convex outline; zb, zt: a height or one for each corner"""
        n = len(pts)
        zb = zb if hasattr(zb, '__len__') else [zb] * n
        zt = zt if hasattr(zt, '__len__') else [zt] * n
        ar = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
        idx = list(range(n)) if ar > 0 else list(range(n))[::-1]
        for a, b in zip(idx, idx[1:] + idx[:1]):
            mb.quad((*pts[a], zb[a]), (*pts[b], zb[b]), (*pts[b], zt[b]), (*pts[a], zt[a]), mat)
        if top:
            mb.face([(*pts[i], zt[i]) for i in idx], cap or mat)

    def wall(a, b, zb, zt, th=0.4, mat=STONE, left=True, cap=CAP):
        """a wall with one face on a -> b and its body to the left of it (or the right); zt: a height or (at a, at b)"""
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        o = Vector((-d.y, d.x)) * (th if left else -th)
        za, zb_ = zt if hasattr(zt, '__len__') else (zt, zt)
        prism([tuple(a), tuple(b), tuple(b + o), tuple(a + o)], zb, [za, zb_, zb_, za], mat, cap)

    def arc_wall(r, a0, a1, zb, zt, th=0.3, mat=STONE, inward=True, step=6.0):
        n = max(1, int(abs(a1 - a0) / step))
        for k in range(n):
            wall(pol(r, a0 + (a1 - a0) * k / n), pol(r, a0 + (a1 - a0) * (k + 1) / n), zb, zt, th, mat, left=(a1 > a0) == inward)

    def sector(r0, r1, a0, a1, z, mat, step=5.0, walk=True):
        n = max(1, int(round(abs(a1 - a0) / step)))
        for k in range(n):
            a, b = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
            pts = [pol(r0, a), pol(r1, a), pol(r1, b), pol(r0, b)] if r0 > 1e-6 else [tuple(C), pol(r1, a), pol(r1, b)]
            zs = z if not hasattr(z, '__len__') else ([z[0], z[1], z[1], z[0]] if r0 > 1e-6 else [z[0], z[1], z[1]])
            flat(pts, zs, mat, walk)

    # --- the theatre's floor: the half disc before the seats, the paving south of it to the hall's back, the floor
    # west of the seats out to the rim
    (sa0, sa1), (la0, la1, lr), n_t = db['seat_a'], db['landing'], db['tiers']
    r_s, r_t, r_w = db['r_stage'], db['r_seat'], db['r_walk']
    sector(0.0, r_s, 0.0, 180.0, ST, PAVE, step=7.5)
    sector(r_s, r_w, la1, 180.0, ST, PAVE)
    sector(r_s, lr, la0, la1, ST, PAVE)
    x0, x1 = C.x - r_w, C.x + r_w
    for q in ([(x0, 14.8), (x1, 14.8), (x1, C.y), (x0, C.y)], [(0.2, 14.8), (x0, 14.8), (x0, 29.0), (0.2, 28.0)],
              [(x1, 14.8), (48.4, 14.8), (48.4, 20.6), (x1, 20.6)], [(x1, 20.6), (42.6, 20.6), (42.6, 24.5), (x1, 24.5)]):
        flat(q, ST, PAVE)
    # its east end over the areaway behind the east wing, its south-west corner over the low court: low parapets
    for a, b in (((48.4, 20.6), (42.6, 20.6)), ((42.6, 20.6), (42.6, 24.5)), ((42.6, 24.5), (x1, 24.5)), ((x1, 24.5), (x1, C.y)),
                 ((x0, 29.0), (0.2, 28.0))):
        wall(a, b, LOW - 0.4, ST + 0.45, 0.3)
    # --- the seats, the walk round their top
    dr = (r_t - r_s) / n_t
    for k in range(n_t):
        r0, zk, zp = r_s + k * dr, ST + (TOP - ST) * (k + 1) / n_t, ST + (TOP - ST) * k / n_t
        sector(r0, r0 + dr, sa0, sa1, zk, STEP)
        n = int(round((sa1 - sa0) / 5.0))
        for j in range(n):                                              # the riser, towards the floor
            a, b = sa0 + (sa1 - sa0) * j / n, sa0 + (sa1 - sa0) * (j + 1) / n
            mb.quad((*pol(r0, b), zp), (*pol(r0, a), zp), (*pol(r0, a), zk), (*pol(r0, b), zk), STEP)
        mb.quad((*pol(r0, sa0), ST - 0.4), (*pol(r0 + dr, sa0), ST - 0.4), (*pol(r0 + dr, sa0), zk), (*pol(r0, sa0), zk), STONE)   # their east end
        if r0 + dr > lr:                                                # (their west end, against the landing)
            ra = max(r0, lr)
            mb.quad((*pol(ra, sa1), zk), (*pol(r0 + dr, sa1), zk), (*pol(r0 + dr, sa1), TOP), (*pol(ra, sa1), TOP), STONE)
        if r0 < lr:
            rb = min(r0 + dr, lr)
            mb.quad((*pol(rb, sa1), ST), (*pol(r0, sa1), ST), (*pol(r0, sa1), zk), (*pol(rb, sa1), zk), STONE)
    sector(r_t, r_w, sa0, sa1, TOP, PAVE)
    mb.quad((*pol(r_t, sa0), ST - 0.4), (*pol(r_w, sa0), ST - 0.4), (*pol(r_w, sa0), TOP), (*pol(r_t, sa0), TOP), STONE)
    # the walk's rim over the areaway (east of the car park's south wall w4), and that wall
    a4 = math.degrees(math.asin((db['w4'][0][1] - C.y) / r_w))
    arc_wall(r_w, sa0, a4, LOW - 0.4, TOP + 0.9, inward=True)
    wall(pol(r_w, sa0), pol(r_w - 1.4, sa0), LOW - 0.4, TOP + 0.9, 0.3, left=True)       # (the walk's east end)
    # (and down the seats' east end to the floor: a cheek wall, its coping a rail's height over each tier)
    wall(pol(r_s, sa0), pol(r_t, sa0), ST - 0.4, (ST + 0.9, TOP + 0.9), 0.3, left=False)
    (wa, wb) = db['w4']
    wall(wa, wb, LOW - 0.4, lot(wa[1]) + 0.9, 0.4, left=True)
    # (it turns the corner at its east end: the deck's edge there stands 2 - 3 m over the lawn's hollow beside it)
    wall(wb, (wb[0], wb[1] + 8.0), LOW - 0.4, (lot(wb[1]) + 0.9, lot(wb[1] + 8.0) + 0.9), 0.4, left=True)
    # (walked only: a lip round the walk's rim under the upper level's edge.  The walk's chords and the deck's left
    # slits of a centimetre between them, through which the walker's ground ray met the low ground under the deck)
    n = int(round((sa1 - a4) / 3.0))
    for k in range(n):
        a, b = a4 + (sa1 - a4) * k / n, a4 + (sa1 - a4) * (k + 1) / n
        WALK_FACES.append([W_((*pol(r_w - 0.1, a), TOP)), W_((*pol(r_w + 0.3, a), TOP)), W_((*pol(r_w + 0.3, b), TOP)),
                           W_((*pol(r_w - 0.1, b), TOP))])
    # --- the landing west of the seats, at the head of the flight: a square planter on it
    # (the flight from the low court comes up into it at an angle: its top steps lie inside the rim, so the landing's
    # floor is cut along the flight's cheeks and its top riser, and the rim south of the flight has a parapet)
    (fb, ft, fw) = db['stair']
    fT = Vector(ft)
    fd = (fT - Vector(fb)).normalized()
    fn = Vector((-fd.y, fd.x))
    fhw = fw / 2 + 0.3                                                  # (out to the cheeks' outer faces)

    def clip(poly, p0, nrm):
        """the part of a convex outline (u, v) on the side of the line through p0 that nrm points to"""
        out = []
        for a, b in zip(poly, poly[1:] + poly[:1]):
            da, db_ = (Vector(a) - p0).dot(nrm), (Vector(b) - p0).dot(nrm)
            if da >= 0:
                out.append(tuple(a))
            if (da >= 0) != (db_ >= 0):
                t = da / (da - db_)
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        return out
    n_l = max(1, int(round((la1 - la0) / 5.0)))
    for k in range(n_l):
        a, b = la0 + (la1 - la0) * k / n_l, la0 + (la1 - la0) * (k + 1) / n_l
        q = [pol(lr, a), pol(r_w, a), pol(r_w, b), pol(lr, b)]
        below = clip(q, fT, -fd)                                        # (abreast of the flight)
        for piece in (clip(q, fT, fd), clip(below, fT + fn * fhw, fn), clip(below, fT - fn * fhw, -fn)):
            if len(piece) >= 3 and abs(sum(piece[i][0] * piece[(i + 1) % len(piece)][1] - piece[(i + 1) % len(piece)][0] * piece[i][1]
                                           for i in range(len(piece)))) > 0.02:
                flat(piece, TOP, PAVE)
    # (where the south cheek's outer face crosses the rim)
    fo = fT - fn * fhw - C
    fs = -fo.dot(fd) - math.sqrt(max(0.0, fo.dot(fd) ** 2 - (fo.length_squared - r_w ** 2)))
    fa = math.degrees(math.atan2((fo + fd * fs).y, (fo + fd * fs).x))
    arc_wall(r_w, fa, la1, LOW - 0.4, TOP + 0.9, inward=True)
    arc_wall(lr, la0, la1, ST - 0.4, TOP + 0.45, inward=False)
    wall(pol(r_w, la1), pol(lr, la1), ST - 0.4, TOP + 0.45, 0.3, left=True)
    pu, pv = 19.9, 40.8
    for a, b in (((pu - 0.9, pv - 0.9), (pu + 0.9, pv - 0.9)), ((pu + 0.9, pv - 0.9), (pu + 0.9, pv + 0.9)),
                 ((pu + 0.9, pv + 0.9), (pu - 0.9, pv + 0.9)), ((pu - 0.9, pv + 0.9), (pu - 0.9, pv - 0.9))):
        wall(a, b, TOP - 0.05, TOP + 0.4, 0.18, left=True)
    flat([(pu - 0.75, pv - 0.75), (pu + 0.75, pv - 0.75), (pu + 0.75, pv + 0.75), (pu - 0.75, pv + 0.75)], TOP + 0.3, 'soil')
    # --- the floor's west rim: a low parapet, outside it the planter that stands a metre over the low court (the
    # clipped pines and shrubs behind the cars)
    arc_wall(r_w, la1, 187.0, LOW - 0.4, ST + 0.45, inward=True)
    ro = 17.0
    arc_wall(ro, 126.0, 187.0, LOW - 0.4, LOW + 0.95, th=0.25, mat='concrete', inward=True)
    sector(r_w + 0.3, ro - 0.25, 126.0, 187.0, (ST - 0.1, LOW + 0.8), 'soil')
    wall(pol(r_w, 187.0), pol(ro, 187.0), LOW - 0.4, LOW + 0.95, 0.25, mat='concrete')
    # --- the upper car park's west walls: w1 with the mouth of the underground car park, w2 west of its north end
    # with the mound against its other side, w3 down to the head of the flight
    (p0, p1), (v0, v1) = db['w1'], db['portal']
    u1 = p0[0]
    zp = LOW + 2.6
    wall((u1, p1[1]), (u1, v1), LOW - 0.4, (lot(p1[1]) + 0.9, lot(v1) + 0.9), 0.45)
    wall((u1, v0), (u1, p0[1]), LOW - 0.4, (lot(v0) + 0.9, lot(p0[1]) + 0.9), 0.45)
    wall((u1, v1), (u1, v0), zp, (lot(v1) + 0.9, lot(v0) + 0.9), 0.45)
    for va, vb in ((v1, v1 + 0.7), (v0 - 0.7, v0)):                 # rusticated piers either side, a band over the mouth
        prism([(u1 - 0.18, va), (u1 - 0.18, vb), (u1 + 0.05, vb), (u1 + 0.05, va)], LOW - 0.4, zp + 0.75, 'stone_ashlar', cap='stone_ashlar')
    prism([(u1 - 0.18, v0), (u1 - 0.18, v1), (u1 + 0.05, v1), (u1 + 0.05, v0)], zp, zp + 0.75, 'stone_ashlar', cap='stone_ashlar')
    prism([(u1 - 0.22, v0 + 0.5), (u1 - 0.22, v1 - 0.5), (u1 - 0.17, v1 - 0.5), (u1 - 0.17, v0 + 0.5)], zp + 0.12, zp + 0.5, 'paint_white', cap='paint_white')
    # (inside: the way down, dark)
    dep, fall = 6.5, 0.9
    flat([(u1, v0), (u1 + dep, v0), (u1 + dep, v1), (u1, v1)], [LOW, LOW - fall, LOW - fall, LOW], 'asphalt')
    mb.quad((u1, v0, LOW - 0.4), (u1 + dep, v0, LOW - fall - 0.2), (u1 + dep, v0, zp), (u1, v0, zp), 'concrete_dark')
    mb.quad((u1 + dep, v1, LOW - fall - 0.2), (u1, v1, LOW - 0.4), (u1, v1, zp), (u1 + dep, v1, zp), 'concrete_dark')
    mb.quad((u1, v1, zp), (u1, v0, zp), (u1 + dep, v0, zp), (u1 + dep, v1, zp), 'concrete_dark')
    mb.quad((u1 + dep, v0, LOW - fall - 0.2), (u1 + dep, v1, LOW - fall - 0.2), (u1 + dep, v1, zp), (u1 + dep, v0, zp), 'void_black')
    (q0, q1) = db['w2']
    wall(q0, q1, LOW - 0.4, lot(q0[1]) + 0.9, 0.45, left=True)
    (r0_, r1_) = db['w3']
    wall(r0_, r1_, LOW - 0.4, TOP + 0.9, 0.4, left=False)
    lm = (Vector(r0_) + Vector(r1_)) / 2
    ld = (Vector(r1_) - Vector(r0_)).normalized()
    ln = Vector((ld.y, -ld.x))
    prism([tuple(lm - ld * 1.5 + ln * 0.04), tuple(lm + ld * 1.5 + ln * 0.04), tuple(lm + ld * 1.5), tuple(lm - ld * 1.5)],
          LOW + 1.3, LOW + 2.7, 'metal_dark', cap='metal_dark')       # (the louvre in it)
    # boulders at w2's west end, where the mound comes down to the road
    dnw = db.get('deck_nw')              # (the road's side by the low court's first stall: tools/build_campus.py)

    def on_deck(bu, bv):
        """the deck's height at a point of the hall's frame (local z), None off it"""
        w = mb.xf @ Vector((bu, bv, 0.0))
        for f in (dnw['f'] if dnw else []):
            (x0, y0, h0), (x1, y1, h1), (x2, y2, h2) = (dnw['v'][i] for i in f)
            d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
            if abs(d) < 1e-9:
                continue
            a = ((y1 - y2) * (w.x - x2) + (x2 - x1) * (w.y - y2)) / d
            b = ((y2 - y0) * (w.x - x2) + (x0 - x2) * (w.y - y2)) / d
            if a >= -1e-6 and b >= -1e-6 and a + b <= 1 + 1e-6:
                return a * h0 + b * h1 + (1 - a - b) * h2 - mb.xf.translation.z
        return None
    for (bu, bv, ln_, hh) in ((16.2, 61.2, 1.3, 0.8), (15.2, 62.0, 1.1, 0.6), (16.5, 63.0, 1.4, 0.9), (17.8, 63.0, 1.0, 0.7), (14.5, 60.9, 0.9, 0.5),
                              (18.9, 63.6, 1.2, 0.6)):
        g = gl(bu, bv)
        if on_deck(bu, bv) is not None:
            g = max(g, on_deck(bu, bv))
        seg, rings = 9, 3
        jit = [[1 + rr.uniform(-0.2, 0.2) for _ in range(seg)] for _ in range(rings + 1)]
        yaw = rr.uniform(0, 3.1)
        Q = []
        for j in range(rings + 1):
            th = (math.pi / 2) * j / rings
            row = []
            for i in range(seg):
                ph = 2 * math.pi * i / seg + yaw
                r = jit[j][i] * (1.0 if j < rings else 0.0)
                row.append((bu + 0.5 * ln_ * r * math.cos(th) * math.cos(ph), bv + 0.38 * ln_ * r * math.cos(th) * math.sin(ph),
                            g - 0.2 + (hh + 0.2) * (math.sin(th) ** 0.55)))
            Q.append(row)
        for j in range(rings):
            for i in range(seg):
                k = (i + 1) % seg
                mb.face([Q[j][i], Q[j][k], Q[j + 1][k], Q[j + 1][i]], 'stone_boulder', smooth='rock%d' % int(bu * 10))
    # --- the flight from the low court up to the landing: granite steps between cheek walls
    (sb, st_, sw_) = db['stair']
    T_ = Vector(st_)
    d = (T_ - Vector(sb)).normalized()
    nn = Vector((-d.y, d.x))
    n_st, tread = 22, 0.28
    rise = (TOP - LOW) / n_st
    B_ = T_ - d * (n_st * tread)
    hw = sw_ / 2
    for i in range(n_st):
        a, b, z = B_ + d * (i * tread), B_ + d * ((i + 1) * tread), LOW + rise * (i + 1)
        flat([tuple(a - nn * hw), tuple(b - nn * hw), tuple(b + nn * hw), tuple(a + nn * hw)], z, STEP, walk=False)
        mb.quad((*(a + nn * hw), z - rise), (*(a - nn * hw), z - rise), (*(a - nn * hw), z), (*(a + nn * hw), z), STEP)
    # walked on: one ramp through the treads' nosings, from a tread before the first riser to the top one's, and the
    # top tread (through the risers' feet it ran a riser under the treads: the walker's low wall rays, web/src/player.js,
    # met every riser from inside the step and no walker got up it)
    N0, N1 = B_ - d * tread, B_ + d * ((n_st - 1) * tread)
    WALK_FACES.append([W_((*(N0 - nn * hw), LOW)), W_((*(N0 + nn * hw), LOW)), W_((*(N1 + nn * hw), TOP)), W_((*(N1 - nn * hw), TOP))])
    WALK_FACES.append([W_((*(N1 - nn * hw), TOP)), W_((*(N1 + nn * hw), TOP)), W_((*(T_ + nn * hw), TOP)), W_((*(T_ - nn * hw), TOP))])
    for sg in (-1, 1):
        a, b = B_ + nn * (sg * hw), T_ + nn * (sg * hw)
        wall(tuple(a), tuple(b), LOW - 0.4, (LOW + 0.9, TOP + 0.9), 0.3, left=sg > 0)
    # --- the round cooling tower on the lawn east of the upper car park's mouth
    tx, ty = db['tower_c']
    g = gl(tx, ty)
    mb.cylinder((tx, ty), 2.5, g - 0.3, g + 0.35, 'concrete', seg=24)
    mb.cylinder((tx, ty), 2.3, g + 0.35, g + 2.5, 'plastic_grey', seg=24, r1=2.1)
    mb.cylinder((tx, ty), 1.3, g + 2.5, g + 3.1, 'plastic_grey', seg=20, mat_cap='metal_dark')
    # --- the iron fence along the road to 북문, posts every 2.4 m on the ground and pickets between
    pts = [Vector(p) for p in db['fence']]
    for pa, pb in zip(pts, pts[1:]):
        d = pb - pa
        n = max(1, int(d.length / 2.4))
        for k in range(n):
            a = pa + d * (k / n)
            b = pa + d * ((k + 1) / n)
            za, zb = gl(*a) + 0.02, gl(*b) + 0.02
            mb.box((a.x, a.y, za + 0.6), (0.07, 0.07, 1.25), 'metal_dark')
            rz = math.atan2(d.y, d.x)
            for zz in (0.18, 1.08):
                m_ = (a + b) / 2
                mb.box((m_.x, m_.y, (za + zb) / 2 + zz), ((b - a).length, 0.04, 0.05), 'metal_dark', rotz=rz)
            npk = int((b - a).length / 0.16)
            for j in range(1, npk):
                p_ = a + (b - a) * (j / npk)
                zp_ = za + (zb - za) * (j / npk)
                mb.box((p_.x, p_.y, zp_ + 0.63), (0.025, 0.025, 0.9 if j % 2 else 0.72), 'metal_dark', rotz=rz)
        bpt = pts[-1]
        mb.box((bpt.x, bpt.y, gl(*bpt) + 0.62), (0.07, 0.07, 1.25), 'metal_dark')
    # --- the deck
    dk = MeshBuilder('lm_daewoo_deck')
    for deck in (db.get('deck'), db.get('deck_nw')):
        if not deck:
            continue
        V = deck['v']
        for f in deck['f']:
            q = [tuple(V[i]) for i in f]
            dk.face(q, 'terrain_drape')
            WALK_FACES.append(q)
        for ring in deck['rim']:                                   # a skirt under its rim
            for a, b in zip(ring, ring[1:]):
                q = [(a[0], a[1], a[2] - 1.6), (b[0], b[1], b[2] - 1.6), tuple(b), tuple(a)]
                dk.face(q, STONE)
                dk.face(q[::-1], STONE)
    return dk


def daewoo():
    """대우관 (1996): a six-storey hall in white stone, Collegiate Gothic like the old halls but pale
    (reference/대우관_블로그_본관_정면_상뜰.jpg): an H plan whose end pavilions stand forward with tall gables
    towards the round pine garden (상뜰), a long slate roof between them and a raised central entrance bay.
    It stands on a terrace over the 상뜰 with the main door down in the podium in front (daewoo_front); the tower
    door on the terrace is a tall pointed arch of dark glass (reference/대우관_정면_전경.jpg)."""
    b = bld(242897922)
    lv = CAMPUS['daewoo_front']                           # the frame and levels from tools/build_campus.py (DAEWOO)
    # the hall's own frame: OSM's outline is 4 m short on the east and 0.84 degrees off (reference/고증/3.6): the origin,
    # the heading of the front; the axis at u = uc, the wings wi .. wo either side of it
    a, ang = Vector(lv['frame']['o']), lv['frame']['ang']
    t = Vector((math.cos(ang), math.sin(ang)))
    nl = Vector((-t.y, t.x))                              # into the building (north); the front faces -nl
    W = lambda u, v: tuple(a + t * u + nl * v)
    uc, wi, wo = lv['uc'], lv['wi'], lv['wo']
    centre = dict(b, footprint=[W(uc - wi, 0), W(uc + wi, 0), W(uc + wi, 14.8), W(uc - wi, 14.8)])
    # (the front as the photos have it, reference/고증/3.6.5: a low roof behind a coped parapet with four small gablets
    # either side of the tower over four broad windows; the tower a storey over the eaves, plain-headed, the white drum
    # of its lantern at 95.2 m in the 1997 aerial photos)
    out = gothic('daewoo', centre, tuple(-nl), 6, tower_w=9.0, tower_extra=3.9, ivy=0, wings=False, fh=3.6,
                 wall='stone_white', stairs=dict(none=True), door=dict(w=3.0, arch='pointed', spring=2.45, style='modern'),
                 z_floor=lv['floor'], rear=daewoo_rear, dormers=False, pitch=0.3, modern=dict(bay=4.9, ww=0.52, mull=1))
    z0 = out[0].z_base
    zT, zP = lv['terrace'] - z0, lv['plaza'] - z0
    # three steps from the terrace's paving up to the tower door
    stair_flight(out[0], 0, out[0].tower_front, 6.4, 1.2, n=3, mat='stone_step', landing=1.0, tread=0.35, flare=0.4,
                 ground=zT - 1.0, zbot=zT)
    mb = MeshBuilder('lm_daewoo_pavilions')
    mb.xf = local_frame(a.x, a.y, ang, z0)
    v0w, v1w = lv['wing_v']                               # (the wings' two ends: the 1997 aerial photos' roofs)
    # the wings' back gable ends and roofs (reference/고증/3.6 「날개 뒤 끝 박공과 지붕」): the 1996 · 1997 scans unfolded on the
    # ends' plane give four rows of windows (heights a.s.l. below), a light 1.05 m in from each corner and a bay 5.8 m
    # wide standing 0.5 m out of the middle with five narrow lights a row and its own low gable; the slopes carry pairs
    # of roof lights 1.05 and 2.25 m in from the wall line every 3 m (the same in the 1996 - 1999 scans and the 2004
    # photo, so the roof is the one of 1996: grey metal, as in that photo)
    rear = dict(rows=[(za_ - z0, zb_ - z0) for za_, zb_ in ((73.7, 75.7), (77.8, 79.6), (81.6, 83.3), (85.3, 87.0))],
                side=1.05, bay=2.9, proud=0.5, lights=(5, 0.75, 0.5), bay_top=(0.3, 2.1), kneeler=0.9)
    outer_v = (22.75, 19.7, 16.7, 7.8, 4.8, 1.8, -1.2, -4.2)
    inner_v = (22.75, 19.7, 4.85, 1.85, -1.15, -4.2)
    for k_, (ua_, ub_) in enumerate(((uc - wo, uc - wi), (uc + wi, uc + wo))):
        sky = [(side, x, v) for side, vs in ((0, outer_v if k_ == 0 else inner_v), (1, inner_v if k_ == 0 else outer_v))
               for v in vs for x in (1.05, 2.25)]
        gable_hall(mb, ua_, ub_, v0w, v1w, 6, 3.6, 'stone_white', blind=(2,), pitch=0.75, finial=False, oriel=(2, 5),
                   rear=rear, roof='roof_seam_grey', skylights=sky)
    fr = MeshBuilder('lm_daewoo_front')
    fr.xf = local_frame(a.x, a.y, ang, z0)
    daewoo_front(fr, lv, z0)
    bk = MeshBuilder('lm_daewoo_back')
    bk.xf = local_frame(CAMPUS['daewoo_back'].get('o', a)[0], CAMPUS['daewoo_back'].get('o', a)[1], CAMPUS['daewoo_back'].get('ang', ang), z0)
    dk = daewoo_back(bk, z0)
    out += [mb, fr, bk] + ([dk] if dk.faces else [])
    fd = lv.get('deck')                                   # the terrace over the cells its wall's drop pulls down
    if fd:
        tk = MeshBuilder('lm_daewoo_terrace')
        for f in fd['f']:
            q = [tuple(fd['v'][i]) for i in f]
            tk.face(q, 'terrain_drape')
            WALK_FACES.append(q)
        out.append(tk)
    # 상뜰: the round lawn in the middle of the paved circle (tools/build_campus.py SANG); the low pale kerb round it
    # is drawn with every other kerb along the paving's edge (web/src/curbs.js)
    sg = CAMPUS.get('sang')
    if sg:
        cb = MeshBuilder('lm_daewoo_sang_curb')
        (cx, cy), r = sg['c'], sg['r']
        n_ = 40
        # inside it the lawn, a low dome a little under the curb at its edge and some 0.4 m over it in the middle
        # (대우관_2024_정면과_상뜰.jpg), walked on; the tree stands on its crown
        rings, H = 7, 0.4
        edge = [ground_top(cx + r * math.cos(2 * math.pi * k / n_), cy + r * math.sin(2 * math.pi * k / n_)) + 0.1
                for k in range(n_)]
        z_mid = sum(edge) / n_ + H

        def dome(k, j):
            f = j / rings                                   # 0 at the crown .. 1 at the curb
            a = 2 * math.pi * (k % n_) / n_
            z = z_mid + (edge[k % n_] - z_mid) * f ** 2
            return (cx + r * f * math.cos(a), cy + r * f * math.sin(a), z)
        for j in range(rings):
            for k in range(n_):
                q = [dome(k, j), dome(k, j + 1), dome(k + 1, j + 1), dome(k + 1, j)] if j else \
                    [dome(k, 0), dome(k, 1), dome(k + 1, 1)]
                cb.face(q, 'grass', smooth='sang_lawn')
                WALK_FACES.append([tuple(p) for p in q])
        out.append(cb)
    # 상뜰's south flight (issue #39; reference/대우관_정면_전경.jpg): from the end of the broad walk down through the trees
    # to the footway towards 연희관, granite, 5.5 m wide like the walk, steel handrails on low kerbs both sides
    st = lv.get('stair')
    if st:
        out.append(garden_flight(st, wall='stone_granite'))
    if lv.get('bank'):                                   # the boulder bank along the 상뜰's west drive (issue #87)
        out.append(sang_stone_bank(lv['bank']))
    if lv.get('bank_east'):                              # (and along its south bank east of the flight: the 1997 scans)
        out.append(sang_stone_bank(lv['bank_east'], name='lm_sang_stone_bank_e', seed=8708))
    return out


def yeonhui():
    """연희관 (1956): a stone Gothic hall, H plan like 대우관 but in the dark rubble of the old halls, with a central
    tower and ivy over the walls (yonsei.ac.kr building history photo, reference/연희관_*.jpg)."""
    b = bld(245623759)
    yh = CAMPUS.get('yeonhui', {})
    # the plan (tools/build_campus.py YH_HALL: the 1997 vertical aerial photos and Kakao's base map): the frame is OSM's
    # recessed front, the end pavilions 10.4 m wide, 3.4 and 2.8 m out in front of the main block
    hall = yh['hall']
    a, bb = Vector(hall['a']), Vector(hall['b'])
    t = (bb - a).normalized()
    nl = Vector((-t.y, t.x))
    ang = math.atan2(t.y, t.x)
    W = lambda u, v: tuple(a + t * u + nl * v)
    hm, hw, he = hall['main'], hall['west'], hall['east']
    centre = dict(b, footprint=[W(hm[0] + 0.4, 0), W(hm[1] - 0.4, 0), W(hm[1] - 0.4, 14.2), W(hm[0] + 0.4, 14.2)])
    # the door 2.55 m over the road before it (tools/build_campus.py YEONHUI): seventeen risers of 0.15 in one flight,
    # no landing, down to the road between rubble side walls with pale copings (Kakao roadview from the road, 2026)
    # Heights from reference/연희관_정면_2023.jpg seen through the compare/yeonhui camera (fitted to the forecourt and
    # the threshold), checked against the ratios in reference/학교연혁_연희관.jpg (reference/고증.md 3.5): three storeys
    # of 3.95 m over the half-sunk basement (window rows 1.4 - 3.7, 5.1 - 7.5, 8.9 - 11.3 m over the threshold, the
    # cornice 12.6 m) under the roof; the tower 10.5 m across its corner turrets, a fourth light over the cornice,
    # its battlements 20.6 m up; the end pavilions' storeys level with the hall's, their gables' apex 18.3 m up
    out = gothic('yeonhui', centre, tuple(-nl), 3, tower_w=10.5, tower_extra=7.3, ivy=0.85, wings=False, fh=3.95,
                 stairs=dict(width=4.8, wl=5.6, split=99, maxrise=0.152), door=dict(w=3.3, style='four'),
                 z_floor=yh.get('floor'), tower_floors=4)
    mb = MeshBuilder('lm_yeonhui_pavilions')
    iv = MeshBuilder('lm_yeonhui_pavilions_ivy')
    mb.xf = iv.xf = local_frame(a.x, a.y, ang, out[0].z_base)
    # (the gables' apex 18.3 m over the threshold, 5.67 m over their eaves, as the 2023 photo has them: on the 10.4 m
    # fronts that is a pitch of 1.09, the photo's 1.1 and the aerial photos' 1.05; on OSM's 14.1 and 11.7 m fronts it
    # had to be 0.81 and 0.97)
    for (u0, u1, v0, v1), seed in ((hw, 3), (he, 9)):
        gable_hall(mb, u0, u1, v0, v1, 3, 3.95, 'stone_rubble', pitch=round(5.67 / ((u1 - u0) / 2), 2), plinth=1.3, iv=iv,
                   ivy=0.85, seed=seed, gothic_trim=True)
    return out + [mb, iv] + yeonhui_garden(yh)


def way_in_flight(f, mat='concrete', wall='stone_rubble'):
    """A way in from a drive at the drive's edge (연희관 정원's west and east, from the drives along 교육관 and 성암관;
    Kakao roadview 2008-08 2381720 · 2381722; reference/고증/3.5.1 「서 · 동 길목」): a concrete landing at the kerb's
    height between two short, low rubble cheeks running from the kerb into the garden, then one step down to the
    garden's walk -- the landing's own front face.  A flat pale coping on each cheek and a flat block at both ends
    of it a hand higher.  The landing runs along the drive's grade across the way in (the drive climbs 4 - 5 % along
    its kerb here) and the cheeks with it.  f as garden_flight's (f['head']: how far the landing runs on past the top,
    into the kerb's line, 0.1 m).  (Before: a level garden_flight of one riser -- the landing 0.2 m over the drive at
    its downhill end, and its flush foot tread, level too, stood over the sloping paving at one end and went under it
    at the other: 2026-12-10 note at the west one.)"""
    mb = MeshBuilder('lm_flight_' + f['name'])
    d = Vector(f['down']).normalized()
    mb.xf = local_frame(f['top'][0], f['top'][1], math.atan2(d.x, -d.y), 0.0)
    zt, zf, w, lnd = f['z_top'], f['z_foot'], f['width'], f['landing']
    hw, ct, head = w / 2, f.get('cheek', 0.35), f.get('head', 0.1)
    W_ = lambda lx, ly, lz: tuple(mb.xf @ Vector((lx, ly, lz)))
    gd = lambda lx, ly: (lambda p: ground_drawn(p.x, p.y))(mb.xf @ Vector((lx, ly, 0.0)))
    # the grade across: one slope fitted to the drawn ground along the drive just past the head and along the garden's
    # walk just before the step (each line its own level)
    xs = [-hw - ct + (w + 2 * ct) * k / 10 for k in range(11)]
    sxy = sxx = 0.0
    for y_ in (head + 0.4, -lnd - 0.4):
        g_ = [gd(x_, y_) for x_ in xs]
        m_ = sum(g_) / len(g_)
        sxy += sum(x_ * (z_ - m_) for x_, z_ in zip(xs, g_))
        sxx += sum(x_ * x_ for x_ in xs)
    s = max(-0.08, min(0.08, sxy / sxx))
    lz = lambda x: zt + s * x                                # (the landing's top, its middle at the laid-out z_top)
    # never under the drawn ground at its head or front (with ground_top, which a stone must clear)
    lift = max(ground_top(*W_(x_, y_, 0.0)[:2]) + 0.02 - lz(x_) for x_ in (-hw, -hw / 2, 0.0, hw / 2, hw)
               for y_ in (head - 0.05, -lnd))
    if lift > 0.0:
        print('way in %s raised %.2f m over the drawn ground' % (f['name'], lift))
        zt, zf = zt + lift, zf + lift
    gnd = zf - 1.6
    print('way in %s: grade %.3f, step at the front %s' % (f['name'], s, ' '.join(
        '%.2f' % (lz(x_) - gd(x_, -lnd - 0.15)) for x_ in (-hw, 0.0, hw))))
    # the landing: a solid block, its top on the grade (a box's corners, the top ones raised)
    y0, y1 = -lnd, head
    v = [(-hw, y0, gnd), (hw, y0, gnd), (hw, y1, gnd), (-hw, y1, gnd),
         (-hw, y0, lz(-hw)), (hw, y0, lz(hw)), (hw, y1, lz(hw)), (-hw, y1, lz(-hw))]
    for side in ([4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]):
        mb.face([v[i] for i in side], mat)
    WALK_FACES.append([W_(-hw, head - 0.05, lz(-hw)), W_(hw, head - 0.05, lz(hw)), W_(hw, -lnd, lz(hw)),
                       W_(-hw, -lnd, lz(-hw))])
    ye = -lnd - 0.3                                          # (down the step: a short ramp to the walk)
    WALK_FACES.append([W_(-hw, -lnd, lz(-hw)), W_(hw, -lnd, lz(hw)), W_(hw, ye, gd(hw, ye)), W_(-hw, ye, gd(-hw, ye))])
    # the cheeks: from the kerb on past the step, 1.7 m at least, knee-high over the landing, each level along its run
    hc = 0.45
    y_in = min(-lnd - 0.3, -1.6)
    for sg in (-1, 1):
        x0, x1 = sorted((sg * hw, sg * (hw + ct)))
        zc = lz(sg * (hw + ct / 2)) + hc
        sloped_wall(mb, x0, x1, [(head, zc), (y_in, zc)], gnd, wall, ct=0.1)
        for yb in (head - 0.2, y_in + 0.2):
            mb.box((sg * (hw + ct / 2), yb, zc + 0.07), (ct + 0.1, 0.4, 0.14), 'stone_trim', skip=('bottom',))
    note_entrance(mb, hw + 0.6, 1.2, -lnd - 0.3 - 1.0)       # (the zone stair_flight recorded for it)
    return mb


def yeonhui_garden(yh):
    """연희관 앞 정원 (tools/build_campus.py YEONHUI): the walled flights into the garden -- the broad one down the
    bank from the road before 연희관, the one up from 한경길 behind 언더우드관 (through a gap in the retaining wall,
    plain rubble sides), the one-step ways in from the drives along 교육관 and 성암관 -- the low concrete drum of the
    round planter in the middle, its clipped yew planted in it (shrubs), the forecourt's slabs, the rubble retaining
    wall along 한경길 (yeonhui_wall) and the lamp at the south flight's head."""
    ends = [tuple(r[k][:2]) for r in yh.get('wall', []) for k in (0, -1)]
    # (the ways in from the two side drives: their head is the drive's edge, the drive the ground before it)
    out = [way_in_flight(f) if f['name'] in ('west', 'east') else
           garden_flight(f, wall_ends=ends, bank=f['name'] == 'north') for f in yh.get('flights', [])]
    pl = yh.get('planter')
    if pl:
        mb = MeshBuilder('lm_yeonhui_planter')
        (cx, cy), r, h = pl['c'], pl['r'], pl['h']
        zs = [ground_top(cx + r * math.cos(a), cy + r * math.sin(a)) for a in [k * math.pi / 8 for k in range(16)]]
        z0, z1 = min(zs) - 0.3, max(zs) + h
        mb.cylinder((cx, cy), r, z0, z1, 'concrete', seg=40, cap_top=False)
        ring = [(cx + r * math.cos(2 * math.pi * k / 40), cy + r * math.sin(2 * math.pi * k / 40)) for k in range(41)]
        rin = [(cx + (r - 0.22) * math.cos(2 * math.pi * k / 40), cy + (r - 0.22) * math.sin(2 * math.pi * k / 40)) for k in range(41)]
        for k in range(40):                                                    # its flat top and the rim's inner face
            mb.quad((*ring[k], z1), (*ring[k + 1], z1), (*rin[k + 1], z1), (*rin[k], z1), 'stone_trim')
            mb.quad((*rin[k], z1), (*rin[k + 1], z1), (*rin[k + 1], z1 - 0.12), (*rin[k], z1 - 0.12), 'concrete')
        mb.face([(x, y, z1 - 0.12) for x, y in rin[:-1]], 'soil')
        out.append(mb)
    fc = yh.get('forecourt')
    if fc:
        out.append(yeonhui_forecourt(fc))
    if yh.get('wall'):
        out.append(yeonhui_wall(yh['wall']))
    if yh.get('lamp'):
        mb = MeshBuilder('lm_yeonhui_lamp')
        _yh_lamp_globe(mb, *yh['lamp'], ground_top(*yh['lamp']))
        out.append(mb)
    return out


def yeonhui_wall(runs, t=0.4, bed=1.8, back=2.8):
    """The rubble retaining wall under 연희관 앞 정원's south edge (tools/build_campus.py YEONHUI['wall']: runs of
    [x, y, z at the foot, z at the top] along its face): uncoursed rubble from below the road up to its top, no coping;
    behind it a soil bed level with its top (bed m deep, the boxwood mounds stand on it: walked on), sloping on back
    to the lawn by `back` m.  The face looks away from the garden (towards 한경길 and the two drives)."""
    mb = MeshBuilder('lm_yeonhui_wall')
    gc = Vector(CAMPUS['yeonhui']['planter']['c'])
    for run in runs:
        P = [Vector((p[0], p[1])) for p in run]
        N = []
        for i in range(len(P)):
            tg = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            nv = Vector((-tg.y, tg.x))
            N.append(nv if nv.dot(gc - P[i]) > 0 else -nv)       # (into the garden)
        zt = [max(p[3], ground_top(*(P[i] + N[i] * 0.2)) + 0.02) for i, p in enumerate(run)]
        gnd = [min(p[2], ground(*(P[i] - N[i] * 0.3))) - 0.6 for i, p in enumerate(run)]
        rows = []                                              # (depth into the garden, z) at each vertex
        for i in range(len(P)):
            zb = ground_top(*(P[i] + N[i] * back)) + 0.02           # (on the lawn)
            rows.append([(0.0, zt[i]), (t, zt[i]), (bed, max(zt[i], ground_top(*(P[i] + N[i] * bed)) + 0.02)), (back, zb)])
        for i in range(len(P) - 1):
            a, b = P[i], P[i + 1]
            out_n = -(N[i] + N[i + 1]).normalized()
            oface(mb, [(*a, gnd[i]), (*b, gnd[i + 1]), (*b, zt[i + 1]), (*a, zt[i])], 'stone_rubble', (*out_n, 0))
            for k in range(3):
                (da, za), (db, zb_) = rows[i][k], rows[i][k + 1]
                (dc, zc), (dd, zd) = rows[i + 1][k], rows[i + 1][k + 1]
                q = [(*(a + N[i] * da), za), (*(b + N[i + 1] * dc), zc), (*(b + N[i + 1] * dd), zd), (*(a + N[i] * db), zb_)]
                oface(mb, q, 'stone_rubble' if k == 0 else 'soil', (0, 0, 1))
                if k > 0:
                    WALK_FACES.append([tuple(v) for v in q])
        for i, sg in ((0, 1), (len(P) - 1, -1)):               # the two ends: the wall's own rubble across it
            tg = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() * sg
            a, b = P[i], P[i] + N[i] * t
            oface(mb, [(*a, gnd[i]), (*b, gnd[i]), (*b, zt[i]), (*a, zt[i])], 'stone_rubble', (*(-tg), 0))
    return mb


def _yh_lamp_globe(mb, x, y, z):
    """the single-globe lamp at the head of 연희관 앞 정원's south flight (2008 roadview): a dark post on a low square
    foot, a collar under the head, one white globe about 4.3 m up"""
    mb.box((x, y, z + 0.2), (0.42, 0.42, 0.5), 'metal_dark')
    mb.cylinder((x, y), 0.1, z + 0.45, z + 3.95, 'metal_dark', seg=10, r1=0.06)
    mb.cylinder((x, y), 0.14, z + 0.45, z + 1.1, 'metal_dark', seg=10, r1=0.1)
    mb.cylinder((x, y), 0.09, z + 3.9, z + 4.02, 'metal_dark', seg=10)
    mb.sphere((x, y, z + 4.25), 0.25, 'globe', seg=14, rings=10)
    mb.sphere((x, y, z + 4.52), 0.05, 'metal_dark', seg=8, rings=6)


def yeonhui_forecourt(fc):
    """The forecourt at the head of the south flight (tools/build_campus.py YEONHUI['forecourt'];
    reference/연희관_정면_2023.jpg): old concrete slabs a little over the terrain's paving, dark joints radiating from a
    point between the tips of the two south beds (and the walk's centre joint on north), and across the head of the
    flight a drain of perforated concrete blocks, two rows of oval holes each."""
    from mathutils.geometry import tessellate_polygon
    mb = MeshBuilder('lm_yeonhui_forecourt')
    poly = [Vector(p) for p in fc['poly']]
    for tri in tessellate_polygon([[p for p in poly]]):
        mb.face([tuple(poly[i]) for i in tri[::-1]] if _area2([poly[i] for i in tri]) < 0 else [tuple(poly[i]) for i in tri],
                'concrete_dark')

    def strip(a, b, w, z_up, mat):
        a, b = Vector(a), Vector(b)
        d = (b - a).xy
        if d.length < 1e-3:
            return
        o = Vector((-d.y, d.x)).normalized() * (w / 2)
        mb.face([(a.x - o.x, a.y - o.y, a.z + z_up), (b.x - o.x, b.y - o.y, b.z + z_up),
                 (b.x + o.x, b.y + o.y, b.z + z_up), (a.x + o.x, a.y + o.y, a.z + z_up)], mat)
    for ray in fc['rays']:
        for a, b in zip(ray, ray[1:]):
            strip(a, b, 0.035, 0.004, 'asphalt')
    # the drain: blocks 0.6 m long and 0.42 m across, a little proud of the slabs, two rows of six holes each
    a, b = Vector(fc['drain'][0]), Vector(fc['drain'][1])
    L = (b - a).xy.length
    t = (b - a).normalized()
    t2 = Vector((t.x, t.y, 0.0)).normalized()
    o = Vector((-t2.y, t2.x, 0.0))
    nb = max(1, int(L / 0.62))
    bl = L / nb
    for k in range(nb):
        p0 = a + t * (k * bl + 0.01)
        p1 = a + t * ((k + 1) * bl - 0.01)
        q = [p0 - o * 0.21, p1 - o * 0.21, p1 + o * 0.21, p0 + o * 0.21]
        mb.face([(v.x, v.y, v.z + 0.015) for v in q], 'concrete_dark')
        for r in (-0.095, 0.095):
            for j in range(6):
                c = p0 + (p1 - p0) * ((j + 0.5) / 6) + o * r
                hx, hy = t2 * 0.035, o * 0.06
                h = [c - hx - hy, c + hx - hy, c + hx + hy, c - hx + hy]
                mb.face([(v.x, v.y, v.z + 0.019) for v in h], 'metal_dark')
    return mb


def daewoo_annex():
    """대우관 별관: the same pale stone Gothic, five storeys, end gables on the front."""
    return gothic('daewoo_annex', bld(242897923), (-0.97, 0.24), 5, tower_w=7.0, tower_extra=1.5, ivy=0, wings=True,
                  fh=3.6, wall='stone_white', portal='flat')


def _heap(mb, rnd, x, y, z, rx, ry, h, a, mat, nr=4, ns=12):
    """a low mound of spoil or rubble, rx x ry across and h high, its foot 0.3 m into the ground, the rings jittered"""
    ca, sa = math.cos(a), math.sin(a)
    rings = []
    for i in range(1, nr + 1):
        t = i / nr
        ring = []
        for k in range(ns):
            th = 2 * math.pi * k / ns
            j = 1.0 + rnd.uniform(-0.15, 0.15)
            u, v = rx * t * math.cos(th) * j, ry * t * math.sin(th) * j
            zz = z - 0.3 if i == nr else z + h * (1.0 - t * t) ** 0.8 * (1.0 + rnd.uniform(-0.15, 0.15))
            ring.append((x + u * ca - v * sa, y + u * sa + v * ca, zz))
        rings.append(ring)
    top = (x, y, z + h)
    for k in range(ns):
        mb.face([top, rings[0][k], rings[0][(k + 1) % ns]], mat)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(ns):
            j = (k + 1) % ns
            mb.quad(r0[k], r1[k], r1[j], r0[j], mat)


def _excavator(mb, x, y, z, a):
    """a tracked excavator (the frames: a pale machine, its arm out to one side), its arm along a"""
    ca, sa = math.cos(a), math.sin(a)
    P = lambda u, v, w: (x + u * ca - v * sa, y + u * sa + v * ca, z + w)
    for s in (-1.1, 1.1):                                   # the tracks
        c = P(0.0, s, 0.4)
        mb.box(c, (3.6, 0.6, 0.8), 'metal_dark', rotz=a)
    c = P(-0.3, 0.0, 1.3)
    mb.box(c, (2.8, 2.4, 1.0), 'paint_yellow', rotz=a)     # the body on its slewing ring
    mb.box(P(-1.5, 0.0, 1.5), (0.6, 2.3, 1.0), 'paint_yellow', rotz=a)          # (the counterweight)
    mb.box(P(0.55, 0.65, 2.45), (1.0, 0.95, 1.3), 'paint_yellow', rotz=a, mats={'sides': 'glass_car', 'top': 'paint_yellow'})
    rod(mb, P(0.9, -0.3, 1.8), P(3.6, -0.3, 4.2), 0.25, 'paint_yellow', seg=4)  # the boom, the arm, the bucket
    rod(mb, P(3.6, -0.3, 4.2), P(5.4, -0.3, 1.2), 0.18, 'paint_yellow', seg=4)
    mb.box(P(5.5, -0.3, 0.75), (0.9, 1.0, 0.8), 'metal_dark', rotz=a)


def _crawler_crane(mb, x, y, z, a):
    """a crawler crane, its lattice boom raised along a (the frames: a pale body, the boom 17 m on to the east-north-east)"""
    ca, sa = math.cos(a), math.sin(a)
    P = lambda u, v, w: (x + u * ca - v * sa, y + u * sa + v * ca, z + w)
    for s in (-1.6, 1.6):
        mb.box(P(0.0, s, 0.5), (5.2, 0.8, 1.0), 'metal_dark', rotz=a)
    mb.box(P(-0.6, 0.0, 1.9), (4.2, 3.0, 1.8), 'paint_yellow', rotz=a)
    mb.box(P(1.0, 1.1, 2.9), (1.4, 0.9, 1.6), 'paint_yellow', rotz=a, mats={'sides': 'glass_car', 'top': 'paint_yellow'})
    foot, el, L = P(1.3, -0.4, 2.2), math.radians(32.0), 18.0
    tip = P(1.3 + L * math.cos(el), -0.4, 2.2 + L * math.sin(el))
    for dv, dw in ((-0.45, -0.45), (0.45, -0.45), (-0.45, 0.45), (0.45, 0.45)):     # (the lattice's four chords)
        rod(mb, (foot[0] - sa * dv, foot[1] + ca * dv, foot[2] + dw), (tip[0] - sa * dv * 0.4, tip[1] + ca * dv * 0.4, tip[2] + dw * 0.4),
            0.06, 'paint_yellow', seg=4)
    for k in range(1, 12):                                  # (and its zigzag)
        t0, t1 = (k - 1) / 12, k / 12
        q0 = [foot[i] + (tip[i] - foot[i]) * t0 for i in range(3)]
        q1 = [foot[i] + (tip[i] - foot[i]) * t1 for i in range(3)]
        rod(mb, (q0[0], q0[1], q0[2] - 0.4 * (1 - 0.6 * t0)), (q1[0], q1[1], q1[2] + 0.4 * (1 - 0.6 * t1)), 0.04, 'paint_yellow', seg=4)
    rod(mb, tip, (tip[0], tip[1], z + 3.0), 0.02, 'metal_dark', seg=4)                # (the hook's rope)
    mb.box((tip[0], tip[1], z + 2.7), (0.4, 0.3, 0.6), 'metal_dark', rotz=a)


def _prefab(name, cx, cy, z, L, W, ang, h, roof='roof_metal'):
    """a site's prefab office: white panels on a blue foot band (as 공학원's), a low roof, windows along both long sides,
    a door in the end"""
    d = MeshBuilder(name)
    d.xf = local_frame(cx, cy, ang, z)
    d.box((0, 0, 0.2), (L, W, 1.0), 'paint_blue', skip=('bottom', 'top'))
    d.box((0, 0, 0.7 + (h - 0.7) / 2), (L, W, h - 0.7), 'paint_white', skip=('bottom', 'top'))
    d.box((0, 0, h + 0.06), (L + 0.3, W + 0.3, 0.12), roof)
    n = max(1, int(L / 3.0))
    for i in range(n):
        t = ((i + 0.5) / n - 0.5) * L
        for sg in (-1, 1):
            d.box((t, sg * (W / 2 + 0.02), 1.55), (1.5, 0.05, 0.9), 'glass')
    d.box((L / 2 + 0.02, 0.0, 1.0), (0.05, 0.9, 2.0), 'door_frame')
    return d


def _light_truck(x, y, z, a, pitch):
    """a one-ton truck (4.8 x 1.7 m, the cab over the front wheels), its flat bed covered pale, heading along a"""
    d = MeshBuilder('lm_mill_truck')
    ca, sa, cp, sp = math.cos(a), math.sin(a), math.cos(pitch), math.sin(pitch)
    P = lambda u, v, w: (x + (u * cp - w * sp) * ca - v * sa, y + (u * cp - w * sp) * sa + v * ca, z + u * sp + w * cp)

    def slab(u0, u1, v, w0, w1, mat, du=0.0, top=None):        # (du: the front face leaning back by so much at its head)
        b = [P(u0, -v, w0), P(u1, -v, w0), P(u1, v, w0), P(u0, v, w0)]
        t = [P(u0, -v, w1), P(u1 - du, -v, w1), P(u1 - du, v, w1), P(u0, v, w1)]
        for i in range(4):
            j = (i + 1) % 4
            d.quad(b[i], b[j], t[j], t[i], mat)
        d.quad(*t, top or mat)
        d.quad(*b[::-1], 'metal_dark')
    slab(-2.35, 0.75, 0.42, 0.42, 0.66, 'metal_dark')                       # the frame
    slab(-2.4, 0.72, 0.84, 0.66, 0.74, 'metal_dark')                        # the bed's floor, its boards, what lies on it
    slab(-2.4, 0.72, 0.84, 0.74, 1.08, 'paint_blue')
    slab(-2.32, 0.64, 0.78, 1.08, 1.3, 'paint_white')
    slab(0.84, 2.4, 0.82, 0.42, 1.12, 'paint_blue', 0.06)                  # the cab: body, glass, roof
    slab(0.88, 2.33, 0.79, 1.12, 1.78, 'glass_car', 0.42)
    slab(0.88, 1.93, 0.79, 1.78, 1.86, 'paint_blue', 0.04)
    for u in (0.92, 1.72):                                                  # (the pillars)
        for sg in (-1, 1):
            rod(d, P(u, sg * 0.79, 1.1), P(u, sg * 0.79, 1.8), 0.04, 'paint_blue', seg=4)
    slab(2.38, 2.46, 0.8, 0.34, 0.56, 'metal_dark')                         # the bumper
    for u in (-1.35, 1.65):
        for sg in (-1, 1):
            rod(d, P(u, sg * 0.62, 0.32), P(u, sg * 0.84, 0.32), 0.33, 'paint_black', seg=12)
            d.face([P(u + 0.33 * math.cos(t), sg * 0.845, 0.32 + 0.33 * math.sin(t)) for t in [-sg * 2 * math.pi * k / 12 for k in range(12)]], 'metal_dark')
    return d


def mill_site():
    """새천년관 공사장 north of 알렌관 as the 1997-07-28 scans have it, two months and a half after the ground was broken
    (tools/east97.py site, campus.json `mill_site`; reference/고증/3.23 「공사장에 있던 것」): four prefab offices, a one-ton
    truck, pale members stacked in three bundles, a heap of sand and the rubble of the house pulled down.  Its own stream;
    here for the heaps it shares with jh_site"""
    J = CAMPUS.get('mill_site')
    if not J:
        return []
    rnd = random.Random(19970510)
    mb = MeshBuilder('lm_mill_site')
    out = [mb] + [_prefab('lm_mill_shed_%d' % k, *q, roof='paint_white') for k, q in enumerate(J['sheds'])]
    out += [_light_truck(*q) for q in J['truck']]
    for cx, cy, z, L, W, ang, h in J['stacks']:                 # three bundles across the stack, a gap between them
        ca, sa = math.cos(ang), math.sin(ang)
        for k in range(3):
            u0 = (k - 1) * L / 3
            for layer in range(3):
                for i in range(6):
                    u, v = u0 + (i - 2.5) * 0.2, rnd.uniform(-0.06, 0.06)
                    mb.box((cx + u * ca - v * sa, cy + u * sa + v * ca, z + 0.1 + h * (layer + 0.5) / 3), (0.15, W, h / 3 - 0.05), 'paint_white' if (i + layer) % 3 else 'metal',
                           rotz=ang + rnd.uniform(-0.015, 0.015))
    for x, y, z, rx, ry, h, a, mat in J['heaps']:
        rubble = mat == 'concrete_dark'
        _heap(mb, rnd, x, y, z, rx, ry, h * (0.6 if rubble else 1.0), a, 'dirt' if rubble else mat, nr=3 if rubble else 4)
        for k in range(int(9 * rx * ry) if rubble else 0):        # (broken concrete, stone, some boards)
            t, r = rnd.uniform(0, 2 * math.pi), math.sqrt(rnd.random()) * 1.05
            u, v, s = rx * r * math.cos(t), ry * r * math.sin(t), rnd.uniform(0.14, 0.5)
            zz = z + h * 0.6 * max(0.0, 1 - r * r) ** 0.8 + s * 0.12
            mb.box((x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), zz), (s * rnd.uniform(1.0, 1.9), s, s * rnd.uniform(0.35, 0.8)),
                   rnd.choice(['concrete', 'concrete_dark', 'concrete', 'stone_granite', 'wood_dark']), rotz=rnd.uniform(0, math.pi), skip=('bottom',))
    return out


def jh_site():
    """제2인문관 공사장 and 종합관's yard north of the slab as the 1997-07-28 scans have them (tools/widang97.py site,
    campus.json `jh_site`; reference/고증/3.12 「마당 위의 것」, 3.1 「북쪽 마당의 잔해」): the prefab office (white panels on a
    blue foot, as 공학원's), flat stacks of dark plates and formwork, a stack of long concrete piles, spoil heaps and a
    heap of sand, an excavator and a crawler crane, the fence of white posts and a rail along 빌링슬리관's lawn, and on
    종합관's yard the rubble of 1996 (low heaps with boards, sheets and broken furniture on them).  Its own stream."""
    J = CAMPUS.get('jh_site')
    if not J:
        return []
    rnd = random.Random(19970728)
    mb = MeshBuilder('lm_jh_site')
    extra = []
    for k_, q in enumerate(J['sheds']):
        extra.append(_prefab('lm_jh_shed_%d' % k_, *q))
    for cx, cy, z, L, W, ang, h in J['stacks']:
        for k in range(3):
            dl, dw = rnd.uniform(-0.3, 0.3), rnd.uniform(-0.2, 0.2)
            mb.box((cx + dl, cy + dw, z + h * (k + 0.5) / 3 - 0.05), (L - 0.4 * k, W - 0.3 * k, h / 3 + 0.1), 'metal_dark', rotz=ang + rnd.uniform(-0.03, 0.03),
                   skip=('bottom',))
    for cx, cy, z, L, W, ang, h in J['piles']:
        ca, sa = math.cos(ang), math.sin(ang)
        n = int(W / 0.45)
        for layer in range(2):
            for i in range(n - layer):
                v = (i + 0.5 * layer - (n - 1) / 2) * 0.45
                u = rnd.uniform(-0.6, 0.6)
                c = (cx + u * ca - v * sa, cy + u * sa + v * ca, z + 0.17 + layer * 0.32)
                mb.box(c, (L + rnd.uniform(-1.0, 0.5), 0.36, 0.32), 'concrete', rotz=ang + rnd.uniform(-0.02, 0.02), skip=('bottom',))
    for x, y, z, rx, ry, h, a, mat in J['heaps']:
        _heap(mb, rnd, x, y, z, rx, ry, h, a, mat)
    for x, y, z, a, kind in J['machines']:
        (_excavator if kind == 'excavator' else _crawler_crane)(mb, x, y, z, a)
    posts = J['posts']
    for (x, y, z) in posts:                                   # the fence: posts and a rail
        mb.box((x, y, z + 0.6), (0.14, 0.14, 1.8), 'paint_white', skip=('bottom',))
    for (xa, ya, za), (xb, yb, zb) in zip(posts, posts[1:]):
        for hz in (1.3, 0.7):
            rod(mb, (xa, ya, za + hz), (xb, yb, zb + hz), 0.03, 'metal', seg=4)
    hd = J.get('hoard', [])                          # the hoarding along the yard's east side: sheet panels 2.4 m high on posts
    for (xa, ya, za), (xb, yb, zb) in zip(hd, hd[1:]):
        L = math.hypot(xb - xa, yb - ya) or 1.0
        nx, ny = (yb - ya) / L * 0.03, -(xb - xa) / L * 0.03
        for z0, z1, mat in ((-0.3, 0.6, 'paint_blue'), (0.6, 2.4, 'paint_white')):
            for sg in (1, -1):
                a0, a1 = (xa + sg * nx, ya + sg * ny, za + z0), (xa + sg * nx, ya + sg * ny, za + z1)
                b0, b1 = (xb + sg * nx, yb + sg * ny, zb + z0), (xb + sg * nx, yb + sg * ny, zb + z1)
                mb.face([a0, b0, b1, a1] if sg > 0 else [b0, a0, a1, b1], mat)
        mb.box((xa, ya, za + 1.05), (0.1, 0.1, 2.7), 'metal_dark', rotz=math.atan2(yb - ya, xb - xa))
    for x, y, z, rx, ry, h, a in J['rubble']:
        _heap(mb, rnd, x, y, z, rx, ry, h * 0.7, a, 'concrete_dark', nr=3, ns=10)
        for k in range(rnd.randint(2, 4)):                    # (boards, sheets, a cabinet's carcass on it)
            u, v = rnd.uniform(-rx, rx) * 0.5, rnd.uniform(-ry, ry) * 0.5
            c = (x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), z + h * 0.55)
            mat = rnd.choice(['wood_dark', 'metal', 'paint_white', 'wood_bench'])
            mb.box(c, (rnd.uniform(0.6, 1.8), rnd.uniform(0.4, 1.0), rnd.uniform(0.1, 0.6)), mat, rotz=a + rnd.uniform(0, math.pi))
    return [mb] + extra
