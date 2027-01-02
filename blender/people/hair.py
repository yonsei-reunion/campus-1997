"""머리카락: 모양의 표(HAIR_STYLES), 머리 위에 기르기, 가닥, 묶은 머리, 짧은 머리"""
import math

import bpy
from mathutils import Vector

from .kit import _by_azimuth, _smooth, colour_material
from .face import EAR_UV, head_islands


# the columns of the hair, by the styles' azimuth (either side): closer together where the hem turns quickly - the
# fringe, the temple, the sideburn and round the ear
HAIR_AZ = [0, 6, 12, 18, 24, 30, 36, 42, 46, 50, 54, 58, 62, 66, 70, 74, 78, 82, 86, 90, 95, 100, 105, 110, 116, 123, 131,
           140, 150, 160, 170, 180]
# what the locks of a person's hair are drawn from (hair_grow: how uneven the volume and the hem are from lock to
# lock): a number of each person's own, kept when the ids became numbers so that nobody's hair changed
HAIR_SEED = {'p01': 3059047122, 'p02': 3446908966, 'p03': 3174642879, 'p04': 4282558304, 'p05': 3363147059,
             'p06': 2181258891, 'p07': 3529059030, 'p08': 3012818855, 'p09': 1345948937, 'p10': 341991820,
             'p11': 1663235077, 'p12': 4110200170, 'p13': 1745548507, 'p14': 3387443816, 'p15': 4178735585,
             'p16': 2052646949, 'p17': 3902518138}
HAIR_RN = 0.115            # nominal radius of the head of hair: arc length on the scalp = HAIR_RN x angle from the crown
# What the game draws a head of hair by (web/src/characters.js: the strands' ends, the gloss): every point of the shell
# carries, in the attribute LEG (a head has no trousers), how far it is from its strand's end (x, of TIP_FAR), how
# glossy the hair is there (y: 1 grown hair, GLOSS_CLIP hair clipped to a few millimetres) and how far up from the
# hem single strands end (z, of WISP_FAR: a style's `wisp`, WISP by default).  The game lets each strand end
# within that of the hem, so a hem is strands' ends and a hairline single hairs, not the shell's edge.
# Only where the hem is the strands' ends, though: where it runs along the strands (the edge of a fringe swept to one
# side, of a curtain, of long hair beside the cheek: the hem's height changes quickly from column to column) it is
# the side of a lock and stays the clean line it is.  WISP_RUN: the hem's slope (its drop over the way round the
# head) at which half the raggedness is left.
TIP_FAR, WISP_FAR = 0.06, 0.04
HEM_STEEP = 2.0           # (head_trim: a hem dropping faster than this between two columns, m per m)
# hair that hangs free; a cut that lies on the head: its fringe, and (by azimuth) its sides and nape, where the short
# hair painted on the skin under the hem must not come out from under it; clipped hair
WISP = dict(hang=0.022, cut=[(0, 0.006), (50, 0.006), (72, 0.004), (180, 0.004)], clip=0.004)
WISP_RUN = 0.6
HAIR_HEM = 0.003
HAIR_ROW = (0.016, 0.032)  # rows of the shell: so far apart on the round of the head (corners in its outline), hanging
GLOSS_CLIP = 0.35
DOME = dict(z=(-0.055, -0.005), turns=14, least=0.0035)      # (dome_ease)
# (hair_locks) n: how many round the head, half: half a lock's width, lift: its arch, sink: its edges in the shell,
# from: where down the head they begin (0 the crown .. 1 the hem), past: how far their ends reach past the hem
# (short of it: under 0; over the forehead, of a cut's sides and nape, of hair that hangs),
# drift: how far they stray sideways (radians), steep: none where the hem is
# steeper, parts: pieces down a lock, not: [(azimuth from, to)] without any
LOCKS = dict(n=46, half=0.0085, lift=0.0028, sink=0.0006, past=dict(front=(-0.007, 0.0015), side=(-0.020, -0.007), hang=(-0.022, 0.002)), drift=0.10, steep=0.7, parts=7, wisp=0.003,
             **{'from': (0.30, 0.6), 'not': ()})

# The ear as the hems see it (head_ears; men: by azimuth its top edge is at 78: -.045, 82: -.031, 86: -.025, 90: -.021,
# 95: -.021, 98: -.027, its back edge at 98 from -.030 down to -.045 and at 95 at -.058, its foot at -.073; the women's
# lies 8 mm lower).  A cut's hem goes round it as a barber cuts it: `EAR_ARCH`, heights over `over` by azimuth - up
# from the sideburn over the ear's front, level over its top, down close behind its back edge.
EAR_ARCH = [(78, -.021), (82, -.0105), (86, -.0045), (90, 0.0), (95, 0.0), (100, -.0075)]


def _ear(burn=-.040, over=-.0165, back=(-.064, -.094, -.104), temple=.012):
    """The hem from the temple round the ear to the nape: down the temple (`temple`: where the fringe hands over) to a
    sideburn close before the ear (its square end at `burn`), round the ear `over` its top (EAR_ARCH: 4 mm clear of
    it), down close behind it, `back`: behind the ear at the lobe's height, low on the neck, the nape.  (Till
    2026-12-05 the hem stood level 12 mm over the ear and came down 1.5 to 2.5 cm behind it: a square notch of bare
    skin round the ear, the sideburn a spike under it.)"""
    return ([(57, temple), (62, -.012 if temple > 0 else (temple + burn) / 2), (66, burn + .002), (74, burn)]
            + [(a, over + v) for a, v in EAR_ARCH]
            + [(105, back[0]), (110, back[0] - .014), (116, back[0] - .022), (135, back[1]), (180, back[2])])


def _sides(front, side):
    """A list by signed azimuth with a front of its own and the same side on either side (as _both, for `vol`)."""
    return [(-a, v) for a, v in reversed(side)] + front + side


def _both(front, ear):
    """A hem with a front of its own (signed azimuths) and the same sides and back on either side."""
    return [(-a, v) for a, v in reversed(ear)] + front + ear


# a long fringe parted in the middle, by the angle from the parting; and that cut's sides (the hair over the ear's top)
_CURTAIN = [(9, .034), (20, .006), (32, -.008), (44, -.016), (56, -.024)]
_CURTAIN_SIDE = ([(66, -.030), (74, -.036)] + [(a, -.0165 + v) for a, v in EAR_ARCH]
                 + [(105, -.064), (110, -.080), (116, -.090), (135, -.102), (180, -.112)])


def _parted(p, side=_CURTAIN_SIDE, k=1.0, apex=.058):
    """A fringe falling from a parting at azimuth p to either temple: the curtain's hem, drawn out on the wide side
    and gathered on the narrow one.  p: 0 parts 5:5, 12 6:4, 23 7:3, 34 2:8 (of the forehead from temple to temple);
    k: how far the fringe falls (1: to the brows' tails)."""
    front = [(p, apex)]
    for sgn in (-1, 1):
        w = (56 - sgn * p) / 56
        front += [(p + sgn * d * w, apex - (apex - v) * k) for d, v in _CURTAIN]
    return _both(sorted(front), side)


_MEN_EAR = _ear()
# a woman's long hair drawn back behind the ear (`behind`): from the temple the hem slants down and back to the ear's
# front, passes under the ear's rim a centimetre below its top, and comes out behind the ear.  (Till 2026-12-13 it went
# round the ear as a barber cuts it, 4 mm clear of it, with a sideburn's square end before it: a man's cut.)  The hair
# is thin there (_BEHIND_VOL, 3 mm; the edge 2), so that it lies between the head and the rim.
_BEHIND = [(66, -.026), (72, -.036), (77, -.047), (81, -.044), (86, -.040), (92, -.038), (97, -.041)]
_BEHIND_VOL = [(76, .006), (82, .003), (97, .003)]
# hair drawn back and tied: over the forehead the shell's edge is where the hair grows from, not where strands end, so
# it is a line and not a cut's raggedness (2 mm of it left: single hairs; from the temples back as any cut)
_TIED = [(0, .002), (50, .002), (62, .004)]
# (where hair is swept to a side or drawn back its strands do not run down the shell, and the locks would cross them)
_SWEPT = {'not': ((-75, 75),)}
HAIR_STYLES = {
    # tip: [(azimuth, dz)] the hem; azimuth in degrees, 0 = front, 90 = the ear, 180 = back (signed: + is the
    #      person's left; unsigned lists are mirrored).  vol: [(azimuth, m)] off the scalp, `top` at the crown,
    #      `edge` at the hem.  part: (azimuth, depth, width in degrees).  fall: how fast free hair may close in on
    #      the neck (m per m).  curl: the hem turns in.  sheet: thickness of hanging hair.  rough, ragged: how uneven
    #      the volume and the hem are from lock to lock.  rows: at least so many down a column (HAIR_ROW asks for
    #      more).  wisp: how far up from the hem single strands end, m or [(azimuth, m)] (WISP).  gloss: 0 .. 1.
    #      hug: hair worn down beside the face lies on the cheek instead of standing out at the temple's width:
    #      dict(az: (all, none) by azimuth, ease: m under the centre to come down onto the cheek, jaw: dz where it
    #      leaves the face and hangs again, beside the jaw, t: its thickness there, fall: how fast it may close in
    #      (as `fall`)).
    #      band (a person's `hairband`): a hoop over the hair from behind one ear to behind the other (hair_band).
    #      behind: True, or 'left': the hair is drawn back behind the ears (that ear) - there it lies on the head
    #      under the ear's rim, and the ear stands out of it whole (HeadSurface.tucked, head_trim).
    #      The cuts and what they were taken from: reference/고증 4.9; how the game draws the hair: 4.9.2.
    # the top swept up and back; the sides and the back clipped (바리캉으로 올려 친 머리): the top hair ends 2.5 cm
    # over the ear and level with its top behind, and under it a second shell lies close on the scalp (`under`) in two
    # bands that let the skin show through (`fade`: the materials above and below the height dz, their colours the
    # hair's mixed with the skin's), down to the short hairline
    'up': dict(tip=[(0, .042), (24, .043), (40, .038), (50, .030), (58, .022), (70, .016), (86, .012), (100, .008),
                    (112, .000), (135, -.016), (180, -.026)],
               vol=[(0, .046), (26, .038), (48, .016), (75, .008), (180, .010)], top=.024,
               edge=[(0, .005), (40, .005), (55, .003), (180, .003)], hem=1.2, rows=9, rough=.5, ragged=.004,
               under=dict(tip=[(0, .047), (44, .040), (51, .026)] + _ear(burn=-.036, back=(-.062, -.088, -.096)),
                          vol=[(0, .0025), (180, .0025)], top=.0025, edge=.0015, rows=9, rough=.0,
                          fade=('HairFade', 'HairFade2', -.038))),
    'crop': dict(tip=[(0, .047), (28, .047), (44, .040), (51, .026)] + _MEN_EAR,
                 vol=[(0, .026), (40, .019), (70, .008), (180, .009)], top=.026,
                 edge=[(0, .010), (36, .008), (52, .004), (180, .003)], sheet=.014, rows=7, rough=.25, ragged=.003),
    'short': dict(tip=_both([(-48, .024), (-28, .014), (-8, .012), (14, .018), (34, .030), (48, .032)], _MEN_EAR),
                  vol=[(-180, .011), (-60, .008), (-20, .014), (20, .012), (60, .008), (180, .011)], top=.026, edge=.004,
                  rows=7, rough=.25, ragged=.005),
    # A soft opening over the right brow. Let individual strands end at different heights over
    # the forehead while keeping a close cut around the ears.
    'fringe': dict(tip=_both([(-50, .003), (-42, -.001), (-30, -.003), (-24, .001), (-18, .006),
                              (-12, .004), (0, -.005), (12, -.006), (24, -.004), (36, -.002), (50, .007)],
                             _ear(burn=-.044, temple=.006)),
                   vol=[(0, .014), (40, .014), (70, .010), (180, .011)], top=.023,
                   edge=[(0, .002), (48, .002), (70, .004), (180, .004)], part=(-18, .004, 10),
                   wisp=[(0, .017), (24, .016), (42, .010), (52, .006), (72, .004), (180, .004)],
                   rows=10, rough=.12, ragged=.002, gloss=.64, sheer=52),
    'curtain': dict(tip=_parted(0), vol=[(0, .013), (30, .017), (60, .014), (180, .014)], top=.027, edge=.006,
                    part=(0, .010, 7), rows=8, rough=.3, ragged=.005),
    'curtain-64': dict(tip=_parted(12), vol=[(0, .014), (30, .017), (60, .014), (180, .014)], top=.027, edge=.006,
                       part=(12, .010, 7), rows=8, rough=.3, ragged=.005),
    # the two-block cut: the top left long (a fringe swept from a 7:3 parting, one length round to the back, ending
    # blunt above the ear and on the back of the head), the sides and the nape under it clipped short (`under`: a
    # second, close shell; only what shows below the long hair's hem is kept)
    'two-block': dict(tip=_parted(23, [(62, -.014), (70, -.006), (80, -.002), (100, -.002), (112, -.010), (135, -.018), (180, -.022)],
                                  k=.86),
                      vol=[(-180, .017), (-90, .014), (-25, .019), (8, .017), (30, .014), (60, .013), (90, .014), (180, .017)],
                      top=.027, edge=.010, sheet=.02, part=(23, .009, 7), rows=8, rough=.25, ragged=.004,
                      under=dict(tip=[(0, .047), (44, .040), (51, .026)] + _ear(burn=-.036, back=(-.062, -.088, -.096)),
                                 vol=[(0, .0035), (180, .0035)], top=.0035, edge=.002, rows=9, rough=.0)),
    'part-side': dict(tip=_parted(34, _ear(temple=.0), k=.70),
                      vol=[(-180, .011), (-90, .009), (-40, .015), (0, .015), (25, .013), (45, .008), (90, .008),
                           (180, .011)], top=.026, edge=.004, part=(34, .009, 8), rows=7, rough=.15, ragged=.003),
    'thin': dict(tip=_both([(-47, .050), (-22, .056), (0, .064), (20, .072), (34, .078), (47, .068)],
                           _ear(burn=-.036, back=(-.062, -.090, -.100))),
                 vol=[(-180, .007), (-90, .005), (-30, .010), (25, .008), (60, .005), (180, .007)], top=.017, edge=.003,
                 part=(34, .006, 8), rows=6, rough=.12),
    # The right side falls close to the cheek (hug). The left sweeps past the brow and over the ear as in
    # 'tuck', then hangs long behind it. Keep the ragged ends below the ear, away from the part and temple.
    # Round the ear the hair lies close on the head (`vol`, `edge`: 4 mm and 3): the ear's rim stands over it
    # (9 mm off the head, the hair cut across the ear's top and back).
    'long': dict(tip=[(-180, -.350), (-135, -.330), (-108, -.215), (-90, -.180), (-84, -.215), (-78, -.175), (-72, -.120),
                      (-62, -.070), (-53, -.038), (-46, -.013), (-39, .006), (-31, .030), (-25, .040), (-16, .046),
                      (-9, .044), (0, .036), (12, .022), (24, .009), (36, -.002), (48, -.010),
                      (58, -.016)] + _BEHIND + [(102, -.060),
                      (106, -.100), (111, -.215), (135, -.330), (180, -.350)],
                 vol=[(-180, .017), (-90, .017), (-78, .012), (-62, .007), (-45, .009), (-16, .013), (10, .016),
                      (36, .014), (60, .010)] + _BEHIND_VOL + [(105, .005), (116, .014), (180, .017)], top=.019,
                 edge=[(-180, .010), (-76, .010), (-66, .003), (-40, .003), (-16, .003), (36, .003), (74, .004), (80, .002),
                       (100, .002), (106, .003), (118, .010), (180, .010)], behind='left',
                 part=(-16, .007, 7), hug=dict(az=(66, 78), ease=.018, jaw=-.115, t=.003, fall=1.0),
                 wisp=[(-180, .022), (-80, .022), (-66, .003), (97, .003), (111, .022), (180, .022)],
                 fall=.10, sheet=.009, rows=12, rough=.08, ragged=.001, ears='left',
                 # (more pieces, and their edges deeper: over the hollow where the hair comes off her shorter back of
                 # the head on to the neck, a lock's straight pieces stood off the shell and the light came through)
                 locks=dict(_SWEPT, parts=11, sink=.0018)),
    # hair to the shoulders with a straight fringe to just over the brows, no parting (일자 앞머리)
    'bang': dict(tip=[(-180, -.205), (-135, -.20), (-90, -.175), (-60, -.185), (-53, -.10), (-47, -.020), (-41, .007), (-20, .005),
                      (0, .006), (20, .005), (41, .007), (47, -.020), (53, -.10), (60, -.185), (90, -.175), (135, -.20), (180, -.205)],
                 vol=[(-180, .017), (-90, .016), (-40, .016), (0, .017), (40, .016), (90, .016), (180, .017)], top=.021, edge=.011,
                 fall=.10, sheet=.015, curl=.010, rows=10, rough=.08, ragged=.002, ears=False),
    'shoulder': dict(tip=[(-180, -.205), (-135, -.20), (-90, -.175), (-60, -.185), (-52, -.10), (-42, -.035), (-22, .006),
                          (0, .024), (15, .038), (26, .048), (33, .030), (40, -.012), (49, -.10), (58, -.185), (90, -.175), (135, -.20),
                          (180, -.205)],
                     vol=[(-180, .017), (-90, .016), (-30, .014), (28, .012), (60, .015), (180, .017)], top=.019, edge=.011,
                     part=(28, .007, 7), fall=.10, sheet=.015, curl=.010, rows=10, rough=.08, ragged=.0015, ears=False),
    # a bob, one side tucked behind the ear: there the hair comes down the temple to the ear's top (the women's: -.023),
    # lies over it and goes down behind it, a wisp before the ear (as `pixie`: with the hem up at the brows' height
    # all the way back, three centimetres of bare skin stood over the ear)
    'tuck': dict(tip=[(-180, -.146), (-90, -.146), (-60, -.146), (-52, -.10), (-42, -.035), (-22, .006), (0, .024),
                      (15, .038), (26, .048), (36, .034), (48, .016), (57, .002), (62, -.014)] + _BEHIND
                     + [(102, -.060), (106, -.10), (116, -.146), (180, -.146)],
                 vol=[(-180, .018), (-90, .017), (-30, .015), (28, .012), (55, .008)] + _BEHIND_VOL
                     + [(104, .006), (114, .016), (180, .018)],
                 top=.020, edge=[(-180, .010), (70, .010), (80, .002), (98, .002), (106, .010), (180, .010)], behind='left',
                 part=(28, .007, 7), fall=.06, sheet=.016, curl=.014, rows=9, rough=.08, ragged=.0015,
                 ears='left'),
    # a woman's short cut, the sides swept back over the ears: the hem lies over the ear's top (at -.023 on the women's
    # head, where the men's is at -.014; the hair a centimetre thick there, as the ear stands off) and comes down
    # close behind it, a sideburn's wisp before it
    'pixie': dict(tip=_both([(-48, .010), (-28, .010), (-8, .016), (14, .028), (30, .046), (46, .022)],
                            [(57, .012), (62, -.010), (67, -.040), (73, -.050), (77, -.037), (81, -.033), (96, -.033),
                             (100, -.042), (105, -.066), (112, -.080), (135, -.102), (180, -.112)]),
                  vol=[(-180, .013), (-60, .011), (-20, .017), (20, .014), (60, .011), (180, .013)], top=.024,
                  edge=[(0, .005), (70, .005), (79, .010), (98, .010), (108, .005), (180, .005)],
                  part=(30, .004, 7), rows=7, rough=.25, ragged=.004),
    # long hair, the top half tied back: the sides drawn back over the ears' tops (not above them: see `tuck`)
    # all of it drawn back into one tail (포니테일): the sides over the ears' tops as `half`, the back up to the nape's
    # hairline, a tail from the back of the head to the shoulders
    'pony': dict(tip=_both([(-47, .034), (-36, .046), (-20, .055), (0, .059), (20, .055), (36, .046), (47, .034)],
                           [(57, .016), (62, -.004)] + _BEHIND
                           + [(101, -.054), (105, -.066), (112, -.080), (135, -.102), (180, -.110)]),
                 vol=_sides([(-20, .012), (20, .010)], [(60, .008)] + _BEHIND_VOL + [(104, .008), (180, .010)]),
                 top=.015, edge=[(0, .004), (60, .004), (80, .002), (98, .002), (104, .006), (180, .005)], behind=True,
                 part=(30, .004, 7), rows=8, rough=.08,
                 ragged=.003, wisp=_TIED, locks=_SWEPT, tail=dict(dz=.012, length=.25, r=.034)),
    'half': dict(tip=_both([(-47, .030), (-35, .042), (-18, .052), (0, .057), (10, .059), (24, .054), (37, .043), (47, .030)],
                           [(57, .016), (62, -.004)] + _BEHIND
                           + [(101, -.056), (104, -.09), (111, -.22), (135, -.31), (180, -.33)]),
                 vol=_sides([(-20, .013), (20, .011)], [(60, .008)] + _BEHIND_VOL + [(104, .012), (180, .016)]),
                 top=.016, edge=[(0, .004), (60, .004), (80, .002), (98, .002), (104, .010), (180, .010)], behind=True,
                 part=(30, .004, 7), fall=.10, sheet=.014,
                 rows=12, rough=.08, ragged=.004, wisp=_TIED + [(104, .004), (111, WISP['hang']), (180, WISP['hang'])],
                 locks=_SWEPT, tail=dict(dz=.0, length=.17, r=.022)),
    'perm': dict(tip=[(-180, -.105), (-135, -.100), (-90, -.072), (-60, -.062), (-50, -.020), (-30, .008), (0, .024),
                      (15, .038), (26, .048), (34, .026), (42, -.008), (52, -.050), (60, -.062), (90, -.072), (135, -.100), (180, -.105)],
                 vol=[(-180, .021), (-90, .021), (-30, .019), (28, .013), (60, .020), (180, .021)], top=.023, edge=.013,
                 part=(28, .006, 7), fall=.5, sheet=.018, curl=.006, rows=8, rough=.35, ragged=.003, ears=False),
}
PART_COLORS = {'Band': '#27345a', 'Glasses': '#77736c'}       # the tie of a tail, thin metal rims
FADE = (0.40, 0.62)        # clipped hair: how much of the skin shows in the upper and the lower band (the game's FADED)


class HeadSurface:
    """The head (and the shoulders under it) as the hair and the features see it: rays from outside in."""

    def __init__(self, head, body, L):
        import bmesh
        from mathutils.bvhtree import BVHTree
        self.trees = []
        for ob in (head, body):
            bm = bmesh.new()
            bm.from_mesh(ob.data)
            bm.transform(ob.matrix_world)
            self.trees.append(BVHTree.FromBMesh(bm))
            bm.free()
        self.head, self.body = self.trees
        # the head without its ears: what a cut that goes round the ear lies on (`bare`; hair worn over the ears lies
        # on them).  With the ear in it, a hem that passes close over the ear's top or behind it rode up onto the ear:
        # a flap standing off the head, the dark inside of the hair under it
        bm = bmesh.new()
        bm.from_mesh(head.data)
        on = bm.verts.layers.float.get(EAR_UV[0])
        ears = [f for comp in head_islands(bm) if on and any(v[on] > 0.5 for f in comp for v in f.verts) for f in comp]
        if ears:
            bmesh.ops.delete(bm, geom=ears, context='FACES')
        bm.transform(head.matrix_world)
        self.scalp = BVHTree.FromBMesh(bm)
        bm.free()
        self.bare = False
        cz = L['top'] - 0.106
        f = self.head.ray_cast(Vector((0, -0.5, cz + 0.03)), Vector((0, 1, 0)))[0]
        b = self.head.ray_cast(Vector((0, 0.5, cz + 0.03)), Vector((0, -1, 0)))[0]
        self.C = Vector((0, L.get('mid', (f.y + b.y) / 2), cz))
        HeadSurface._c = self.C

        def way(ears):
            ear = max(ears, key=lambda box: box[1].x)
            return math.degrees(math.atan2((ear[0].x + ear[1].x) / 2, self.C.y - (ear[0].y + ear[1].y) / 2))
        self.a_ear = way(L['ears'])
        # (ears that were moved, head_skull: the hair's front keeps its directions, those between it and the ear stretch)
        self.a_front = way(L['ears_was']) * self.FRONT / 90 if 'ears_was' in L else None

    FRONT = 50

    def style_azimuth(self, a):
        """A direction (degrees, 0 = front, signed) as the styles count it: the ear at 90."""
        s, a = (1 if a >= 0 else -1), abs(a)
        if self.a_front is not None and a <= self.a_ear:
            F, f = self.FRONT, self.a_front
            return s * (a * F / f if a <= f else F + (a - f) * (90 - F) / (self.a_ear - f))
        return s * (a * 90 / self.a_ear if a <= self.a_ear else 90 + (a - self.a_ear) * 90 / (180 - self.a_ear))

    def from_style(self, ap):
        """The direction (degrees) of a style's azimuth: the inverse of style_azimuth."""
        s, ap = (1 if ap >= 0 else -1), abs(ap)
        if self.a_front is not None and ap <= 90:
            F, f = self.FRONT, self.a_front
            return s * (ap * f / F if ap <= F else f + (ap - F) * (self.a_ear - f) / (90 - F))
        return s * (ap * self.a_ear / 90 if ap <= 90 else self.a_ear + (ap - 90) * (180 - self.a_ear) / 90)

    def sph(self, d):
        """Distance from the centre to the outermost skin along d."""
        if self.bare:
            return max(self._sph(self.scalp, d), *(self._sph(self.scalp, (d + w * self.NEAR).normalized()) for w in self._beside(d)))
        return self._sph(self.scalp if self.tucked(math.atan2(d.x, -d.y)) else self.head, d)

    # hair drawn back behind an ear (a style's `behind`): from the ear's front to well behind it the hair lies on the
    # head under the ear's rim, not on the ear
    behind = False
    BEHIND = (70, 116)

    def under_ear(self, a, z):
        """How far over the head the ear's nearest face lies at height z in direction a (radians), looked for 2 degrees
        and 3 mm either way: hair drawn back behind the ear stays under that.  Where the ear grows from the head it
        is a millimetre or two, and under the rim the width of the gap.  None: no ear there."""
        best = None
        for da in (0, 0.035, -0.035):
            for dz in (0, 0.003, -0.003):
                d = Vector((math.sin(a + da), -math.cos(a + da), 0))
                o = Vector((self.C.x, self.C.y, z + dz))
                hit = self.scalp.ray_cast(o + d * 0.3, -d, 0.3)
                if hit[0] is None:
                    continue
                out = self.head.ray_cast(hit[0] + d * 0.0003, d, 0.03)
                if out[0] is not None:
                    best = out[3] if best is None else min(best, out[3])
        return best

    def tucked(self, a):
        ap = self.style_azimuth(math.degrees((a + math.pi) % (2 * math.pi) - math.pi))
        return self.behind and self.BEHIND[0] <= abs(ap) <= self.BEHIND[1] and (self.behind is True or ap > 0)

    # (a cut that lies close on the head: over the highest of the scalp just round each point of it, 3 and 6 mm either way.
    #  The head's skin is a centimetre a face, and a rise of it between two of the hair's points - the widest of the
    #  head, over and behind the ear - came through the hair as a patch of skin)
    NEAR = 0.035

    @staticmethod
    def _beside(d):
        side = Vector((-d.y, d.x, 0))
        side = side.normalized() if side.length > 1e-6 else Vector((1, 0, 0))
        up = d.cross(side)
        return side, -side, up, -up, side * 2, side * -2, up * 2, up * -2

    @staticmethod
    def _sph(tree, d):
        hit = tree.ray_cast(d * 0.4 + HeadSurface._c, -d, 0.4)
        return 0.4 - hit[3] if hit[0] else HAIR_RN - 0.012

    def cyl(self, a, z):
        """Horizontal distance from the head's axis to the outermost surface at height z in direction a (radians)."""
        d = Vector((math.sin(a), -math.cos(a), 0))
        o = Vector((self.C.x, self.C.y, z))
        best = None
        for da, dz in ((0, 0), (self.NEAR, 0), (-self.NEAR, 0), (0, 0.003), (0, -0.003), (2 * self.NEAR, 0), (-2 * self.NEAR, 0),
                       (0, 0.006), (0, -0.006)) if self.bare else ((0, 0),):
            d2 = Vector((math.sin(a + da), -math.cos(a + da), 0))
            hit = (self.scalp if self.bare or self.tucked(a) else self.head).ray_cast(Vector((o.x, o.y, z + dz)) + d2 * 0.3, -d2, 0.3)
            if hit[0]:
                best = 0.3 - hit[3] if best is None else max(best, 0.3 - hit[3])
        if z < self.C.z - 0.12:                                        # clothes: coarse and loose, so a margin and a look around
            for da, dz in ((0, 0), (0, 0.02), (0, -0.02), (0.08, 0), (-0.08, 0)):
                d2 = Vector((math.sin(a + da), -math.cos(a + da), 0))
                o2 = Vector((self.C.x, self.C.y, z + dz))
                hit = self.body.ray_cast(o2 + d2 * 0.26, -d2, 0.26)
                if hit[0]:
                    r = 0.26 if hit[1].dot(d2) < 0 else 0.26 - hit[3] + 0.007     # (a back face: the start was inside an arm)
                    best = r if best is None else max(best, r)
        return best

    def front(self, x, z):
        """The face seen from the front at (x, z): the point and the normal."""
        hit = self.head.ray_cast(Vector((x, self.C.y - 0.4, z)), Vector((0, 1, 0)))
        return hit[0], hit[1]


def hair_grow(pid, surf, st):
    """The head of hair as (points, faces, neck weights, ...): see the notes above HAIR_STYLES."""
    import random
    import zlib
    rnd = random.Random(HAIR_SEED[pid])
    cols = [math.radians(surf.from_style(a)) for a in HAIR_AZ]
    cols += [2 * math.pi - a for a in reversed(cols[1:-1])]             # (round the head, 0 = the front, the left first)
    NA = len(cols)
    C, Rn = surf.C, HAIR_RN
    s_eq = Rn * math.pi / 2
    # rows: close together over the round of the head (N1 of them down to the level of the centre), further apart
    # below; a column that ends above that level has them all evenly
    longest = max(Rn * (math.pi / 2 - math.asin(min(1.0, v / Rn))) if v >= 0 else s_eq - v for _, v in st['tip'])
    N1 = math.ceil(min(longest, s_eq) / HAIR_ROW[0])
    NR = max(st.get('rows', 7), N1 + math.ceil(max(0.0, longest - s_eq) / HAIR_ROW[1]) + 1)
    N2 = NR - 1 - N1
    NR += 1         # (and one row HAIR_HEM over the hem: the hem's points, which the hem's own face turns down, light
    #                 only that much of the shell wrongly, and the game takes the gloss off the strands' very ends)
    fall, sheet, curl = st.get('fall', 1.5), st.get('sheet', 0.012), st.get('curl', 0.0)
    hug = st.get('hug')
    noise = [rnd.uniform(-1, 1) for _ in range(NA)]
    noise = [(noise[j - 1] + 2 * noise[j] + noise[(j + 1) % NA]) / 4 for j in range(NA)]
    lock = [rnd.uniform(-1, 1) for _ in range(NA)]
    lock = [(lock[j - 1] + 2 * lock[j] + lock[(j + 1) % NA]) / 3 for j in range(NA)]       # (locks a few columns wide)
    pts, faces = [C.copy()], []
    clip = st.get('vol') and max(v for _, v in st['vol']) < 0.005       # (clipped: the close shell under a longer cut)
    gloss = st.get('gloss', GLOSS_CLIP if clip else 1.0)
    tips = [(1.0, gloss, 1 / 255)]      # by point, for the game: (to the strand's end, gloss, how ragged the ends), 0 .. 1
    streak, aps = [], []        # faces of the bleached locks (style 'bridge': [(azimuth, half width)]); azimuth by column
    grid = {}                  # (column, row) -> vertex
    inner = {}                 # (column, row) -> vertex of the inner side
    ends = []                  # per column: arc length of the hem
    top_r = []

    def hem_arc(a):
        dz = _by_azimuth(st['tip'], surf.style_azimuth(math.degrees(a if a <= math.pi else a - 2 * math.pi)))
        return Rn * (math.pi / 2 - math.asin(min(1.0, dz / Rn))) if dz >= 0 else s_eq - dz
    # how much of the raggedness a column keeps: by the hem's slope either side of it (the style's own line, without
    # the locks' unevenness)
    hems = [hem_arc(a) for a in cols]
    keep = []
    for j in range(NA):
        run = 0.0
        for k in (j - 1, (j + 1) % NA):
            way = Rn * max(0.4, math.sin(min(hems[j], hems[k], s_eq) / Rn)) * abs((cols[j] - cols[k] + math.pi) % (2 * math.pi) - math.pi)
            run = max(run, abs(hems[j] - hems[k]) / max(way, 1e-4))
        # A wispy fringe retains its individual ends on either side of the parting too.
        limit = WISP_RUN
        if st.get('sheer') and min(cols[j], 2 * math.pi - cols[j]) < math.radians(surf.from_style(st['sheer'])):
            limit = 1.6
        keep.append(1 / (1 + (run / limit) ** 2))
    for j in range(NA):
        a = cols[j]
        deg = math.degrees(a if a <= math.pi else a - 2 * math.pi)
        ap = surf.style_azimuth(deg)
        aps.append(ap)
        rag = st.get('ragged', 0) * lock[j]
        if surf.bare and 76 <= abs(ap) <= 102:              # (round the ear a lock ends higher, never lower: on the ear)
            rag = abs(rag)
        dz_tip = _by_azimuth(st['tip'], ap) + rag
        s_end = Rn * (math.pi / 2 - math.asin(min(1.0, dz_tip / Rn))) if dz_tip >= 0 else s_eq - dz_tip
        ends.append(s_end)
        zone = _by_azimuth(st['vol'], ap)
        edge = st['edge'] if isinstance(st['edge'], float) else _by_azimuth(st['edge'], ap)
        part = st.get('part')
        prev = None
        hang = dz_tip < -0.08
        # hair beside the face lies on the cheek (`hug`), not out at the temple's width
        hug_w = 1 - _smooth(hug['az'][0], hug['az'][1], abs(ap)) if hug else 0.0
        temple = st.get('sheer') and 40 <= abs(ap) <= 62
        wisp = st.get('wisp', WISP['clip' if clip else 'hang' if hang else 'cut'])
        wisp = (wisp if isinstance(wisp, float) else _by_azimuth(wisp, ap)) * keep[j]
        tip = lambda s: (min(1.0, (s_end - s) / TIP_FAR), gloss, max(1 / 255, min(1.0, wisp / WISP_FAR)))    # noqa: E731
        for i in range(1, NR):
            if i == NR - 1:
                s = s_end
            elif i == NR - 2:
                s = s_end - min(HAIR_HEM, 0.3 * s_end / (N1 + N2))
            else:
                s = s_end * i / (N1 + N2) if s_end <= s_eq else s_eq * i / N1 if i <= N1 else s_eq + (s_end - s_eq) * (i - N1) / N2
                if hug and s_end > s_eq:
                    # Across a swept fringe adjacent locks end just above and below the equator.
                    # Ease into the longer locks' row spacing so no row cuts diagonally across the temple.
                    even = s_end * i / (N1 + N2)
                    s = even + (s - even) * _smooth(0, .100, s_end - s_eq)
            u = s / s_end
            t = st['top'] + (zone - st['top']) * _smooth(0.0, 0.55, s / max(s_end, 0.16))
            t *= 1 + st.get('rough', 0) * noise[j] * _smooth(0.05, 0.3, u)
            if part:
                t -= part[1] * math.exp(-((ap - part[0]) / part[2]) ** 2) * _smooth(0.1, 0.3, u)
            t = max(0.0015, t + (edge - t) * u ** st.get('hem', 4))
            w = hug_w
            if s <= s_eq:
                e = math.pi / 2 - s / Rn
                d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
                p = C + d * (surf.sph(d) + t)
                rho, z = math.hypot(p.x - C.x, p.y - C.y), p.z
                rs = rho - t * math.cos(e)
            else:
                z = C.z - (s - s_eq)
                rs = surf.cyl(a, z)
                if rs is None:
                    rs = prev[2] if prev else 0.0
                w = hug_w * _smooth(C.z, C.z - hug['ease'], z) * (1 - _smooth(C.z + hug['jaw'], C.z + hug['jaw'] - 0.012, z)) if hug_w else 0.0
                if w:
                    t += (min(t, hug['t']) - t) * w
                rho = rs + t
            if prev:
                drop = prev[1] - z
                f = fall + (hug['fall'] - fall) * w if w else fall
                rho = max(rho, prev[0] - f * drop)                          # free hair hangs: it closes in slowly
                if z < C.z - 0.10:
                    rho = min(rho, prev[0] + st.get('flare', 0.12) * drop)     # and does not ride out over a shoulder (T pose)
            if curl:
                rho = max(rs + 0.003, rho - curl * _smooth(0.62, 1.0, u) ** 2)
            if surf.tucked(a):
                # (behind an ear the hair lies under the ear: in the gap under its rim, and where the ear grows from
                # the head, a millimetre off it, down in the head - 3 mm of hair there came out through the ear's
                # front as a dark sliver)
                gap = surf.under_ear(a, z)
                if gap is not None:
                    rho = min(rho, rs + gap - 0.0025)
            prev = (rho, z, rs)
            grid[j, i] = len(pts)
            pts.append(Vector((C.x + rho * math.sin(a), C.y - rho * math.cos(a), z)))
            # At the temples the edge turns in to meet the skin. Keep both sides of that short
            # return beyond the shader's strand cutoff, or the background shows through the join.
            turn_in = i == NR - 1 and (temple or (hug and dz_tip > hug['jaw']))
            mark = tip(s - wisp - .0003 if turn_in else s)
            tips.append(mark)
            if i == 1:
                top_r.append((rho, z))
            if hang and z < C.z - 0.03 or i == NR - 1:
                ri = min(rho - 0.002, max(rs + (0.0008 if z > C.z - 0.12 else 0.003), rho - sheet))
                if turn_in:
                    ri = min(ri, rs - .001)
                inner[j, i] = len(pts)
                pts.append(Vector((C.x + ri * math.sin(a), C.y - ri * math.cos(a), z + (0.0 if i < NR - 1 else 0.0005))))
                tips.append(mark)
    dome_ease(pts, grid, C, NA, NR, [surf.tucked(a) for a in cols])
    # the crown, over the first ring by what the round of the head rises there
    r1 = [pts[grid[j, 1]] for j in range(NA)]
    rho1 = sum(math.hypot(p.x - C.x, p.y - C.y) for p in r1) / NA
    pts[0] = Vector((C.x, C.y, sum(p.z for p in r1) / NA + rho1 ** 2 / (2 * HAIR_RN)))

    def split(a, b, c, d):
        """The quad a b c d as two triangles, creased along the diagonal that lies further out: a twisted quad (where
        hanging hair meets hair on the scalp) creased the other way dips into the head and lets skin through."""
        def out(p):
            return math.hypot(p.x - C.x, p.y - C.y) if p.z < C.z else (p - C).length
        if out((pts[a] + pts[c]) / 2) >= out((pts[b] + pts[d]) / 2):
            return [(a, b, c), (a, c, d)]
        return [(a, b, d), (b, c, d)]

    for j in range(NA):
        k = (j + 1) % NA
        first = len(faces)
        faces.append((0, grid[k, 1], grid[j, 1]))
        for i in range(1, NR - 1):
            faces += split(grid[j, i], grid[k, i], grid[k, i + 1], grid[j, i + 1])
        faces.append((grid[j, NR - 1], grid[k, NR - 1], inner[k, NR - 1], inner[j, NR - 1]))      # the hem
        if any(abs(aps[j] - c) <= w for c, w in st.get('bridge', ())):
            streak += range(first + 3, len(faces))            # (a lock: from below the crown to the hem)
        for i in range(1, NR - 1):
            if (j, i) in inner and (k, i) in inner:
                faces.append((inner[j, i + 1], inner[k, i + 1], inner[k, i], inner[j, i]))
    # faces were listed for a normal pointing out when the columns run clockwise seen from above: check one
    a, b, c = (pts[i] for i in faces[0])
    if (b - a).cross(c - a).z < 0:
        faces = [tuple(reversed(f)) for f in faces]
    hoop = hair_band(C, pts, faces, st['band']) if st.get('band') else None
    if hoop:
        first = len(faces)
        base = len(pts)
        pts += hoop[0]
        faces += [tuple(base + i for i in f) for f in hoop[1]]
        tips += [(1.0, 0.0, 1 / 255)] * len(hoop[0])
    follow = [hair_follow(C, p) for p in pts]
    tail = st.get('tail')
    band = list(range(first, len(faces))) if hoop else []
    if tail:
        tp, tf, tied = hair_tail(surf, st, tail, len(pts))
        band += [len(faces) + i for i in tied]
        pts += tp
        faces += tf
        follow += [(0.6 * _smooth(C.z - 0.10, C.z - 0.30, p.z), 0.0) for p in tp]       # (tied to the head)
        tips += [(1.0, gloss, 1 / 255)] * len(tp)
    return pts, faces, follow, (cols, ends), band, streak, tips, (grid, NA, NR, aps)


def dome_ease(pts, grid, C, NA, NR, tucked):
    """The round of the head of hair eased (DOME): how far each point of the shell over the centre's level stands from
    the centre, evened with its neighbours', never under the skin (it only loses `least` of its own distance).  The
    skull under it is in flat faces a few centimetres wide, and the shell showed them as corners in its outline."""
    R = {k: (pts[i] - C).length for k, i in grid.items()}
    own = dict(R)
    way = {k: (pts[i] - C).normalized() for k, i in grid.items()}

    def free(k):                                             # (all of it over the ears' level, none near the hem,
        #                                                      nor where the hair passes under an ear's rim)
        if tucked[k[0]] and pts[grid[k]].z < C.z + 0.005:
            return 0.0
        return _smooth(DOME['z'][0], DOME['z'][1], pts[grid[k]].z - C.z) * _smooth(NR - 1, NR - 4, k[1])
    W = {k: free(k) for k in grid}
    for _ in range(DOME['turns']):
        new = {}
        for (j, i), r in R.items():
            if W[j, i] <= 0:
                continue
            up = R[j, i - 1] if i > 1 else sum(R[q, 1] for q in range(NA)) / NA
            m = (R[(j - 1) % NA, i] + R[(j + 1) % NA, i] + up + R[j, i + 1]) / 4
            new[j, i] = max(own[j, i] - DOME['least'], r + (m - r) * 0.6 * W[j, i])
        R.update(new)
    for k, i in grid.items():
        if W[k] > 0:
            pts[i] = C + way[k] * R[k]


def hair_locks(pid, C, st, pts, shell):
    """Locks over the shell (LOCKS; a style's `locks`): tapering strips that run down it, a little arched across, their
    edges in the shell and their ends lifting off it past the hem: (points, faces, neck weights, tips).  They break the
    outline and part the light; the hem stays the style's."""
    import random
    L = {**LOCKS, **(st.get('locks') or {})}
    if not L['n']:
        return [], [], [], []
    grid, NA, NR, aps = shell
    rnd = random.Random(HAIR_SEED[pid] ^ 0x5f3759df)
    gloss = st.get('gloss', 1.0)

    def at(c, v):
        """The shell at the column c and the row v (both with fractions)."""
        j, i = int(math.floor(c)) % NA, min(int(v), NR - 2)
        fc, fv = c - math.floor(c), v - i
        a, b, d, e = (pts[grid[q % NA, r]] for q, r in ((j, i), (j + 1, i), (j, i + 1), (j + 1, i + 1)))
        return (a * (1 - fc) + b * fc) * (1 - fv) + (d * (1 - fc) + e * fc) * fv

    def column(ang):
        """The column (with its fraction) at the angle ang round the shell's hem."""
        ang %= 2 * math.pi
        for j in range(NA):
            a, b = turn[j], turn[j + 1]
            if a <= ang <= b:
                return j + (ang - a) / max(1e-6, b - a)
        return 0.0
    turn = []
    for j in range(NA):
        p = pts[grid[j, 4]]
        turn.append(math.atan2(p.x - C.x, -(p.y - C.y)) % (2 * math.pi))
    turn[0] = 0.0
    turn.append(2 * math.pi)
    out_p, out_f, out_t = [], [], []
    M = L['parts']
    for n in range(L['n']):
        ang = 2 * math.pi * (n + rnd.uniform(-0.35, 0.35)) / L['n']
        c0 = column(ang)
        ap = aps[int(c0) % NA]
        if any(abs(ap - az) < w + 8 for az, w in st.get('bridge', ())) or any(a < ap < b for a, b in L['not']):
            continue
        # (none where the hem runs along the strands - a swept fringe's edge, the temple of hair worn down: a lock's
        # end is not its hem there, and stood off it as a barb)
        ends = [pts[grid[(int(c0) + d) % NA, NR - 1]] for d in (-1, 0, 1, 2)]
        if max(abs(a.z - b.z) / max(0.003, math.hypot(a.x - b.x, a.y - b.y)) for a, b in zip(ends, ends[1:])) > L['steep']:
            continue
        v0 = 1 + (NR - 3) * rnd.uniform(*L['from'])
        lift = L['lift'] * rnd.uniform(0.6, 1.3)
        half = L['half'] * rnd.uniform(0.7, 1.35)
        drift = rnd.uniform(-1, 1) * L['drift']
        hem = pts[grid[int(c0) % NA, NR - 1]].z - C.z
        past = rnd.uniform(*L['past']['hang' if hem < -0.12 else 'front' if abs(ap) < 42 else 'side'])
        mid = []
        for k in range(M + 1):
            t = k / M
            v = v0 + (NR - 1 - v0) * t
            mid.append(at(c0 + (column(ang + drift * t * t) - c0 + NA / 2) % NA - NA / 2, v))
        # (past the hem: on the way it was going)
        way = (mid[-1] - mid[-2]).normalized()
        mid[-1] = mid[-1] + way * past
        total = sum((mid[k + 1] - mid[k]).length for k in range(M))
        run, base = 0.0, len(out_p)
        for k, p in enumerate(mid):
            t = k / M
            if k:
                run += (p - mid[k - 1]).length
            along = (mid[min(k + 1, M)] - mid[max(k - 1, 0)]).normalized()
            out = p - C if p.z > C.z else Vector((p.x - C.x, p.y - C.y, 0))
            side = along.cross(out).normalized()
            out = side.cross(along).normalized()
            if out.dot(p - C) < 0:
                out = -out
            w = half * (0.25 + 0.75 * _smooth(0.0, 0.3, t)) * (1 - 0.94 * _smooth(0.5, 1.0, t))
            h = lift * _smooth(0.0, 0.35, t) * (1 - 0.85 * _smooth(0.55, 1.0, t))
            mark = (min(1.0, (total - run) / TIP_FAR), gloss, max(1 / 255, L['wisp'] / WISP_FAR))
            for x, y in ((-1, -L['sink']), (0, h), (1, -L['sink'])):
                out_p.append(p + side * (w * x) + out * (y if k else -L['sink']))
                out_t.append(mark)
        for k in range(M):
            a, b = base + 3 * k, base + 3 * k + 3
            out_f += [(a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1)]
    fixed = []
    for f in out_f:
        a, b, c = (out_p[i] for i in f[:3])
        fixed.append(f if (b - a).cross(c - a).dot(sum((out_p[i] for i in f), Vector()) / 4 - C) > 0 else tuple(reversed(f)))
    return out_p, fixed, [hair_follow(C, p) for p in out_p], out_t


def hair_band(C, pts, faces, B):
    """A hairband (머리띠) over the hair from behind one ear to behind the other: (points, faces) of a thin hoop lying
    on the shell.  B: y (m before the head's middle where it crosses the top), back (m further back by the time it
    is level with the middle, at the ears), to (degrees down either side from the top), w (its width), t (how far
    it stands off the hair)."""
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons(pts, [tuple(f) for f in faces])
    n = 2 * int(B['to'] / 5)
    rings, rs = [], []
    for k in range(n + 1):
        a = math.radians(-B['to'] + 2 * B['to'] * k / n)
        d = Vector((math.sin(a), 0.0, math.cos(a)))
        ring = []
        for side in (-0.5, 0.5):
            o = Vector((C.x, C.y - B['y'] + B['back'] * (1 - math.cos(a)) + side * B['w'], C.z))
            hit = tree.ray_cast(o + d * 0.4, -d)[0]
            r = (hit - o).dot(d) if hit is not None else HAIR_RN
            ring += [(o, r - 0.004), (o, r + B['t'])]
        rs.append(max(ring[1][1], ring[3][1]))                # (level across its width)
        rings.append((ring, d))
    for _ in range(3):                                       # (a hoop: one even curve, never under the hair)
        rs = [rs[0]] + [max(r, (rs[k] + r + rs[k + 2]) / 3) for k, r in enumerate(rs[1:-1])] + [rs[-1]]
    for k, (ring, d) in enumerate(rings):
        r = rs[k]
        rings[k] = [ring[0][0] + d * (r - B['t'] - 0.004), ring[1][0] + d * r, ring[3][0] + d * r, ring[2][0] + d * (r - B['t'] - 0.004)]
    out, fs = [p for ring in rings for p in ring], []
    for k in range(n):
        a, b = 4 * k, 4 * k + 4
        for i in range(3):                                   # (the front wall, the top, the back wall)
            f = (a + i, a + i + 1, b + i + 1, b + i)
            q = [out[j] for j in f]
            nrm = (q[1] - q[0]).cross(q[3] - q[0])
            want = Vector((0, -1, 0)) if i == 0 else Vector((0, 1, 0)) if i == 2 else (q[0] - C)
            fs.append(f if nrm.dot(want) > 0 else tuple(reversed(f)))
    return out, fs


def hair_follow(C, p):
    """How much of the hair at the point p follows the neck and the chest rather than the head: (neck, chest).  Hair
    that hangs below the jaw lies on the back and the shoulders and stays there as the head turns (a shake, a seated
    person looking round to a bench mate): its ends follow the neck and the chest alone, the hair above them twists.
    Behind the ears that starts higher, by the nape (the hair over the shoulders turned with the head and the shoulders
    showed through it); beside the face lower, under the jaw (the locks there keep with the cheeks).  The neck keeps
    the larger share of the two everywhere, so the main bone of every point of the hair is still the head or the neck
    (bags.js leaves those out of the build it fits a bag to)."""
    back = _smooth(80.0, 130.0, abs(math.degrees(math.atan2(p.x - C.x, -(p.y - C.y)))))
    off = _smooth(C.z - 0.17 + 0.07 * back, C.z - 0.36, p.z)
    chest = 0.45 * _smooth(C.z - 0.22, C.z - 0.36, p.z)
    return off - chest, chest


def hair_tail(surf, st, tail, base):
    """A tied tail from the back of the head down the neck: a six-sided tube, its first ring the band."""
    C = surf.C
    z0 = C.z + tail['dz']
    r, n = tail['r'], tail['length']
    y0 = C.y + (surf.cyl(math.pi, z0) or HAIR_RN) + 0.004
    path = [(y0 - 0.012, z0, 0.55 * r), (y0 + 0.008, z0 - 0.004, 0.58 * r), (y0 + 0.022, z0 - 0.012, 0.62 * r),
            (y0 + 0.040, z0 - 0.045, 1.0 * r), (y0 + 0.038, z0 - 0.45 * n, 0.95 * r), (y0 + 0.026, z0 - 0.8 * n, 0.7 * r),
            (y0 + 0.020, z0 - n, 0.18 * r)]
    pts, faces, band = [], [], []
    for k, (y, z, rad) in enumerate(path):
        # keep off the neck and the back
        back = surf.cyl(math.pi, z)
        if k > 2 and back is not None:
            y = max(y, C.y + back + rad * 0.9)
        dy, dz = (path[min(k + 1, len(path) - 1)][0] - path[max(k - 1, 0)][0]), (path[min(k + 1, len(path) - 1)][1] - path[max(k - 1, 0)][1])
        ln = math.hypot(dy, dz) or 1.0
        ny, nz = -dz / ln, dy / ln                 # across the path, in the y-z plane
        for q in range(6):
            w = 2 * math.pi * q / 6
            pts.append(Vector((rad * 1.15 * math.cos(w), y + ny * rad * 0.85 * math.sin(w), z + nz * rad * 0.85 * math.sin(w))))
    for k in range(len(path) - 1):
        for q in range(6):
            f = (base + k * 6 + q, base + k * 6 + (q + 1) % 6, base + (k + 1) * 6 + (q + 1) % 6, base + (k + 1) * 6 + q)
            faces.append(f)
            if k == 1:
                band.append(len(faces) - 1)
    faces.append(tuple(base + (len(path) - 1) * 6 + q for q in range(6)))
    a, b, c = (pts[i - base] for i in faces[0][:3])
    if (b - a).cross(c - a).dot(a - Vector((0, path[0][0], path[0][1]))) < 0:
        faces[:] = [tuple(reversed(f)) for f in faces]
    return pts, faces, band


def cut_level(pts, extra, faces, z):
    """The faces cut along the height z: (those above, those below).  The points made on the cut are added to pts and
    to each list of `extra` (what the points carry: between the two ends' values)."""
    made, up, down = {}, [], []

    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in made:
            t = (z - pts[a].z) / (pts[b].z - pts[a].z)
            made[k] = len(pts)
            pts.append(pts[a].lerp(pts[b], t))
            for e in extra:
                e.append(tuple(x + (y - x) * t for x, y in zip(e[a], e[b])))
        return made[k]
    for f in faces:
        zs = [pts[i].z - z for i in f]
        if min(zs) >= -1e-5 or max(zs) <= 1e-5:
            (up if min(zs) >= -1e-5 else down).append(f)
            continue
        hi, lo = [], []
        for n, i in enumerate(f):
            (hi if zs[n] >= 0 else lo).append(i)
            if (zs[n] >= 0) != (zs[(n + 1) % len(f)] >= 0):
                m = mid(i, f[(n + 1) % len(f)])
                hi.append(m)
                lo.append(m)
        for part, to in ((hi, up), (lo, down)):
            if len(part) >= 3:
                to.append(tuple(part))
    return up, down


def head_trim(ob, surf, st, ends, shells=(), low=-0.03, paint=None):
    """Scalp that the hair covers goes (nothing sees it); the old cap's paint is skin wherever the new hair does not
    cover it, from the forehead round to behind the ears, or all round (it ends in whole faces: a stepped hairline;
    a man's nape keeps it as short hair).  shells: [(points, faces, tips)] of the hair grown (hair_grow).
    low: skin under the hair is painted as hair down to this height (dz).  paint: what the scalp's hair paint is
    made at a point p, a material's name or None to leave it (clipped hair: the colour of the shell over it)."""
    import bmesh
    me = ob.data
    mw = ob.matrix_world
    import bisect
    C, Rn = surf.C, HAIR_RN
    s_eq = Rn * math.pi / 2
    cols, ends = ends
    NA = len(ends)
    hair = next(i for i, m in enumerate(me.materials) if m and m.name.split('.')[0] == 'Hair')
    skin = next(i for i, m in enumerate(me.materials) if m and m.name.split('.')[0] == 'Skin')

    def where(p):
        """(azimuth, dz, arc length down from the crown, the least hem near, the hem here, the shorter of the two
        columns either side, how steeply the hem drops between them)."""
        a = math.atan2(p.x - C.x, -(p.y - C.y))
        dz = p.z - C.z
        s = Rn * (math.pi / 2 - math.atan2(dz, math.hypot(p.x - C.x, p.y - C.y))) if dz >= 0 else s_eq - dz
        w = a % (2 * math.pi)
        j = bisect.bisect_right(cols, w) - 1
        span = (cols[j + 1] if j + 1 < NA else 2 * math.pi) - cols[j]
        t = (w - cols[j]) / span
        near = [ends[(j + d) % NA] for d in (-1, 0, 1, 2)]
        slope = abs(near[2] - near[1]) / (Rn * max(0.4, math.sin(min(near[1], near[2], s_eq) / Rn)) * span)
        return math.degrees(a), dz, s, min(near), near[1] + (near[2] - near[1]) * t, min(near[1:3]), slope

    def back(a):                                            # (hair over an ear hides the side of the head too)
        shown = st.get('ears', True)
        return 118 if shown is True or shown == 'left' and a > 0 else 100
    bm = bmesh.new()
    bm.from_mesh(me)
    info = {f: [where(mw @ v.co) for v in f.verts] for f in bm.faces}
    # (an ear the hair is drawn back behind stands out of it whole: none of it is under the hair, though the hem
    # passes lower than its top, behind its rim)
    on = bm.verts.layers.float.get(EAR_UV[0]) if surf.behind else None
    out = {f for comp in head_islands(bm) if on and any(v[on] > 0.5 for f in comp for v in f.verts) for f in comp}
    kill = [f for f in bm.faces
            if f not in out and all(s < lo - 0.03 and (dz > 0.0 or (abs(surf.style_azimuth(a)) > back(surf.style_azimuth(a)) and dz > -0.07))
                   for a, dz, s, lo, _, _, _ in info[f])]
    gone = set(kill)
    # Where the hem drops steeply between two columns (the temples of hair worn down), the line drawn between
    # them is not the shell's edge, and from near the game leaves out the strands' ends (the last `wisp` before a
    # strand's end, tips) and the hem's own face: there a face is drawn as hair only if the hair hides it, or it
    # pokes through or lies in the shell.  Painted where it could be seen, it showed as a dark block with straight
    # sides, or a speck beside the eye.
    from mathutils.bvhtree import BVHTree
    sp, sf, solid = [], [], []
    for q, fs, tp in shells:
        base = len(sp)
        sp += [tuple(p) for p in q]
        for f in fs:
            sf.append(tuple(base + i for i in f))
            solid.append(all(tp[i][0] * TIP_FAR > tp[i][2] * WISP_FAR + 0.001 for i in f))
    shell = BVHTree.FromPolygons(sp, sf)
    close = BVHTree.FromPolygons(sp, [f for f, k in zip(sf, solid) if k])
    head = BVHTree.FromPolygons([tuple(mw @ v.co) for v in bm.verts],
                                [tuple(v.index for v in f.verts) for f in bm.faces if f not in gone])
    looks = {}
    for y in range(-90, 91, 5):
        for t in range(-30, 31, 10):
            y_, t_ = math.radians(y), math.radians(t)
            looks[y, t] = Vector((math.sin(y_) * math.cos(t_), -math.cos(y_) * math.cos(t_), math.sin(t_)))

    def through(p, d, far):
        """How the ray from p along d gets past the hair within far: None if the solid hair stops it, 'open' if it
        meets no hair, 'ends' if the first hair it meets, close over the skin, is strands' ends, 'crack' if it
        meets them only further on (out between two pieces of the shell first)."""
        way, gone_by = 'open', 0.0
        while far > 0:
            hit, _, i, t = shell.ray_cast(p, d, far)
            if hit is None:
                return way
            if solid[i]:
                return None
            if way == 'open':
                way = 'ends' if gone_by + t < 0.025 else 'crack'
            p, far, gone_by = hit + d * 0.0002, far - t - 0.0002, gone_by + t + 0.0002
        return way

    def hidden(f):
        """Hidden by the hair, poking through it or lying in it.  Under both columns' hems it is seen only through
        the strands' ends right over it; nearer the hem also beside the shell."""
        deep = all(i[2] < i[5] - 0.006 for i in info[f])
        n = (mw.to_3x3() @ f.normal).normalized()
        vs = [mw @ v.co for v in f.verts]
        for p in vs + [(a + b) / 2 for a, b in zip(vs, vs[1:] + vs[:1])] + [sum(vs, Vector()) / len(vs)]:
            if through(p, ((C if p.z > C.z else Vector((C.x, C.y, p.z))) - p).normalized(), 0.02) is None or \
                    close.find_nearest(p, 0.002)[0] is not None:
                return True
        # seen: from some way of looking, and past the hair every way 5 degrees beside it and 10 above and below,
        # with no hair behind it (then it would stand out of the hair)
        for p in vs + [sum(vs, Vector()) / len(vs)]:
            p = p + n * 0.0005
            seen = {}

            def sees(k):
                if k not in seen:
                    d = looks.get(k)
                    w = None if d is None else through(p, d, 0.5)
                    seen[k] = None if w is None or head.ray_cast(p + d * 0.0005, d, 0.5)[0] is not None else w
                return seen[k]
            for (y, t), d in looks.items():
                if d.dot(n) > 0.02 and sees((y, t)) in (('ends',) if deep else ('open', 'ends')) and \
                        all(sees((y + dy, t + dt)) in ('open', 'ends') for dy in (-5, 0, 5) for dt in (0, -10, 10)) \
                        and through(p, -d, 0.03) is not None:
                    return False
        return True

    for f in bm.faces:
        if f in gone or f in out:
            continue
        # Keep skin behind the see-through ends of the fringe. The usual scalp colour would
        # fill the spaces cut out by the shader more than 6 mm above the hem.
        if st.get('sheer') and any(abs(surf.style_azimuth(a)) < st['sheer'] and s > here - _by_azimuth(st['wisp'], surf.style_azimuth(a))
                                   for a, _, s, _, here, _, _ in info[f]):
            if f.material_index == hair:
                f.material_index = skin
            continue
        steep = any(i[6] > HEM_STEEP for i in info[f])
        if f.material_index == hair:
            a = where(mw @ f.calc_center_median())[0]             # (a face any corner of which shows)
            if (abs(surf.style_azimuth(a)) < 104 or not st.get('nape', True)) and (
                    any(s > here - 0.002 for _, _, s, _, here, _, _ in info[f]) or steep and low > -0.1 and not hidden(f)):
                f.material_index = skin
        elif all(s < here - 0.006 and dz > low for _, dz, s, _, here, _, _ in info[f]) and (not steep or low < -0.1 or hidden(f)):
            f.material_index = hair                               # (skin under the hair: if it pokes through, as hair)
    if paint:
        slot = {}
        for f in bm.faces:
            name = paint(mw @ f.calc_center_median()) if f.material_index == hair and f not in gone else None
            if name:
                if name not in slot:
                    slot[name] = len(me.materials)
                    me.materials.append(bpy.data.materials.get(name) or colour_material(name, (0, 0, 0, 1)))
                f.material_index = slot[name]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(me)
    bm.free()
