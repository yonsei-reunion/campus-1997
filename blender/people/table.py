"""사람의 표: 누가 어떤 옷 · 머리 · 얼굴인지(PEOPLE), 색, 받은 원본(Quaternius)의 자리와 크기, 내보낼 리그와 클립"""
import os

import mocap


ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
UMC = os.path.join(ROOT, 'assets_src', 'quaternius', 'ultimate-modular-characters')
WOMEN = os.path.join(ROOT, 'assets_src', 'quaternius', 'ultimate-modular-women')
OUT = os.path.join(ROOT, 'web', 'public', 'assets', 'models', 'people')

SRC = {'umc': (UMC, '.gltf'), 'women': (WOMEN, '.glb')}     # rig -> source folder and file type
# The size of a rig: HEIGHT / TOP is the scale from the source to the game's metres.  Set by the eyes' height, the
# one landmark of the head that neither hair nor shoes hide (고증 4.13.7): the 1997 survey's men of 20 - 24 stand
# 171.3 cm barefoot and the women 160.2, their eyes 0.929 and 0.926 of that up.  At 1.73 the men's eyes were 156.0 cm
# over the soles of their feet (a man of 167.9 cm), at 1.61 the women's 149.5 (161.3 cm).
HEIGHT = {'umc': 1.765, 'women': 1.60}     # metres (the source's TOP in the game: about the top of the hair, in shoes)
TOP = {'umc': 1.856, 'women': 1.797}       # top of the hair in the source (Suit / Casual head, Blender units); the
#                                            hair grown here ends within 1.5 cm of it (shorter cuts lower)
FBX_FPS = 24 / 30                          # women: the FBX2glTF keys' time scale (see normalize_fbx)
SEAT = 0.24                              # seat height of the Kenney chairs and benches (chair, chairDesk, bench)
LIMIT = {'person': 400 * 1024, 'rig': 400 * 1024}   # base64 bytes

# engine clip name -> source action (None: made here)
CLIPS = {
    'umc': {'idle': 'Idle_Neutral', 'walk': 'Walk', 'sprint': 'Run', 'sit': None, 'emote-yes': 'Wave', 'emote-no': None,
            'interact-right': 'Interact'},
    'women': {'idle': 'Idle_Neutral', 'walk': 'Walk', 'sprint': 'Run', 'sit': None, 'emote-yes': 'Wave', 'emote-no': None,
              'interact-right': 'Interact'},
}
for _rig, _clips in CLIPS.items():       # the clips of blender/mocap.py: new names here, the others replace the pack's
    _clips.update({_c: None for _c in mocap.CLIPS[_rig] if _c not in _clips})
RIG_SOURCE = {'rig-umc': 'Suit', 'rig-women': 'Casual'}     # the outfit file whose animations make the rig

# ---------- the people ----------
# colours are sRGB hex. A key 'Mat' recolours that material everywhere, 'part:Mat' only on that part (head, body, legs, feet).
SKIN = {'a': '#f0c9a4', 'b': '#e6b991', 'c': '#d9a77d', 'd': '#c99168',         # East Asian skin tones
        'fair': '#f7ddc8', 'tan': '#b9825a'}                                    # and one fair, one tanned (가무잡잡)
HAIR = {'black': '#141110', 'dark': '#2b1f18', 'brown': '#5a3a24', 'dyed': '#7a4a26', 'grey': '#8e8b88'}
# denim of 1997, told apart from across a lawn: dark (진청, hardly washed), mid, light (연청, stone-washed) and black
# (블랙진, washed to charcoal).  web/src/characters.js JEANS / WASH has the same four
JEANS = {'mid': '#44628f', 'dark': '#1e2b4a', 'light': '#8fabcc', 'black': '#26272b'}
# dress trousers (정장 바지): none of them a denim colour (the game washes those: web/src/characters.js WASH)
SLACKS = {'black': '#19191c', 'brown': '#5c4233'}
HEAD_BASE = {'umc': 'Worker', 'women': 'Adventurer'}      # the heads with a whole skull (see '1997 heads' below)


def man(hair, body, legs, feet, colors=None, note='', **more):
    return dict({'rig': 'umc', 'hair': hair, 'parts': {'head': HEAD_BASE['umc'], 'body': body, 'legs': legs, 'feet': feet},
                 'colors': colors or {}, 'note': note}, **more)


def woman(hair, body, legs, feet, colors=None, note='', **more):
    return dict({'rig': 'women', 'hair': hair, 'parts': {'head': HEAD_BASE['women'], 'body': body, 'legs': legs, 'feet': feet},
                 'colors': colors or {}, 'note': note}, **more)


def neckline(of, drop=.014, half=.044, side=.090, lean=0.0, vee=0.0, to='Skin', ring=.012, lobe=2.0):
    """A paint rule (see `paint`): the top's neckline, `drop` under the neck's joint in the middle of the front
    (the top's rim stands 1 - 2 cm over the joint there: that much more skin shows).  The men's is cut out instead,
    by `drop`, `ring` and `lobe` alone (neck_bib); where the top's front lies is LIE's (lay_collar)."""
    return dict(of=of, to=to, neck=dict(drop=drop, half=half, side=side, lean=lean, vee=vee, ring=ring, lobe=lobe))


def bands(to, of, zs, **box):
    """Stripes for `paint` (see '1997 wardrobe' below): one box a band (z from, to)."""
    return [dict(of=of, to=to, z=z, **box) for z in zs]


def trainers(rig, upper):
    """`paint` for a pair of trainers of 1997 on the packs' plain shoes (material `upper`): two bars down the outer
    side and a tab at the heel in the colour 'feet:Bar', the laces over the instep ('feet:Lace'); the women's shoes,
    which come without one, a sole ('feet:Sole').  Boxes in the source's T pose: the toes at y -0.29 (women -0.27),
    a foot's middle at x 0.134 (women 0.090)."""
    if rig == 'umc':
        return [dict(of=(upper,), to='Bar', x=(.134, None), y=(-.188, -.166), z=(.032, .072)),
                dict(of=(upper,), to='Bar', x=(.134, None), y=(-.150, -.128), z=(.032, .078)),
                dict(of=(upper,), to='Bar', y=(-.034, None), z=(.052, .118)),
                dict(of=(upper,), to='Lace', x=(.112, .155), y=(-.218, -.122), z=(.062, None))]
    return [dict(of=(upper,), to='Sole', z=(None, .020)),
            dict(of=(upper,), to='Bar', x=(.090, None), y=(-.176, -.157), z=(.024, .050)),
            dict(of=(upper,), to='Bar', x=(.090, None), y=(-.142, -.123), z=(.024, .056)),
            dict(of=(upper,), to='Bar', y=(-.022, None), z=(.040, .090)),
            dict(of=(upper,), to='Lace', x=(.070, .112), y=(-.205, -.112), z=(.050, None))]


def canvas(upper, rubber):
    """`paint` for the men's canvas shoes: a rubber toe cap and the laces in the sole's material `rubber`."""
    return [dict(of=(upper,), to=rubber, y=(None, -.246)),
            dict(of=(upper,), to=rubber, x=(.114, .153), y=(-.222, -.130), z=(.058, None))]


# 1997 campus fashion (reference/고증 4.11): baggy stone-washed jeans and wide trousers, big tees and hoodies, a collared
# tee in broad stripes, a checked shirt worn open over a tee, a blazer over cotton trousers, the Yonsei-blue cheer
# jacket, a white knit over a denim skirt, a cream sweatshirt, a pastel cardigan, a professor in a grey suit, staff in
# work vests.
# Hair (the first name, see HAIR_STYLES) and faces as students wore and had them about 1997 (reference/고증 4.9): most
# of them plain, a few the cuts of the year.  Optional: flip (the parting on the other side), bridge (bleached locks:
# [(azimuth, half width)]), face: what makes the one shared face a person's own.  Of the skull: jaw, chin (scales).
# Of the drawn lines (faces.py): lid (mono 홑꺼풀, inner 속쌍꺼풀, double 쌍꺼풀), slant (the outer corner of the eye
# higher, of the eye's half width), eye, brow, mouth, lash, lip (scales), lip_up (the upper lip, of the lower),
# lip_ink (how strongly the lips are tinted), mouth_line (the line's weight), brow_tilt (the tail higher), arch (of the
# brow, a scale), smile (the corners of the mouth up, m), cheer (how much of a smile the face keeps at rest, 0 .. 1:
# faces.py CHEER) and eye_smile (how far the eyes narrow when the person smiles, of the usual: the game's), age ('mid',
# 'old': the lines of an older face).  glasses:
# who wears them as the model is (everybody has a pair: the game shows or hides it, web/src/characters.js).  prints:
# lettering on a part (see 'what is printed' below).  Of the
# brows also brow_len, brow_gap, brow_up, brow_peak, brow_corner, brow_drop, brow_taper, brow_soft (faces.py), of the
# mouth mouth_up (higher, m: the packs' heads have one height for all), of the nose nose, bridge, nose_curve, tip_up,
# nose_up, tip_round, nose_w, wing (NOSE below); of the head's shape jaw (the lower face's width), chin
# (its length), cheek (the width at the cheeks), taper (the jaw narrower toward the chin).  paint: parts of the outfit in colours of their own
# (see '1997 wardrobe').  fit: how the top hangs (FIT below: a kind by name, what differs from the outfit's, or False for the
# pack's tight fit).  Of the face from near (faces.py draw_near: the picture of a person's own the game shows
# from a metre or so): aegyo, bow, socket, stubble, fold, flush, iris_tone; and of both faces crease (a double
# eyelid's fold nearer the lashes or further) and lip_tint (the lips' own colour).
PEOPLE = {
    # 승민 (the film 건축학개론, 2012: a first-year of 1996 in the knock-off sweatshirt): a long oval face, narrow
    # gentle eyes (the lids' fold only at the outer corner) under full, nearly level brows, a
    # straight nose, a full lower lip and a shy smile
    'p01': man('fringe', 'Casual_2', 'Casual_2', 'Casual_2',
                   {'LightBrown': '#f1efe8', 'LightBlue': JEANS['light'], 'Red_Dark': '#e8e6e0', 'feet:White': '#c9c6be',
                    'feet:Bar': '#27345a', 'feet:Lace': '#cfccc4', 'Skin': '#ebbf9d', 'Hair': '#201915', 'Brow': '#392820'},
                   'white long-sleeved tee with the GEUSS triangle, baggy light jeans, white trainers; short hair, the '
                   'fringe down over the forehead',
                   paint={'body': [dict(of=('Skin',), to='LightBrown', x=(0, .592)), neckline(('LightBrown',))],
                          'feet': trainers('umc', 'Red_Dark')},
                   prints={'body': [dict(name='geuss', of=('LightBrown',), w=.28, z=1.33)]}, cut='wide',
                   fit=dict(start=.19, sleeve=(.008, .014)),
                   neck=.85, shoulders=dict(square=.8, broad=-.004),
                   face=dict(malar=.93, hollow=.35, plump=.50, apple=.8, cheer=.45, eye_smile=.9,
                             lid='inner', slant=.055, eye=.87, eye_open=.68, iris=1.20, iris_tone=.55,
                             jaw=.90, chin=1.08, taper=.24, gonial=.55, chin_out=1.05, chin_wide=-.12,
                             brow=1.48, brow_tilt=.015, arch=.45, brow_len=1.01, brow_taper=1.5,
                             brow_soft=2.1, brow_up=-.0045, smile=.0019, mouth=1.38, mouth_line=.95,
                             lip=1.98, skull=dict(brow=30, ear=.022, back=.018), nose=1.04, tip_up=.95, tip_round=1.02, bridge=.29, nose_w=1.12,
                             aegyo=1.0, lip_up=.88, lip_ink=1.55, lip_tint=(.82, .38, .40), bow=.85,
                             nose_foot=.0058, mouth_up=.0050, oval=dict(n=2.1, m=2.0, least=.88, back=(.014, .038), cut=1.0))),
    # 성훈: a beige checked shirt (체크 남방) worn open over a white tee, its long sleeves down (the pack's short-sleeved
    # shirt and the bare arms to the wrists).  The checks are not in the model: the game draws them on whatever is of
    # the material 'Check' (web/src/characters.js)
    'p02': man('short', 'Adventurer', 'Casual_2', 'Casual_Hoodie',
                     {'Check': '#d6c49c', 'LightGreen': '#f1efe8', 'LightBlue': JEANS['mid'], 'feet:Purple': '#2a2a2e',
                      'Skin': SKIN['c'], 'Hair': HAIR['black']},
                     'beige checked shirt worn open over a white tee, jeans, black canvas shoes; neat short hair, metal glasses',
                     paint={'body': [dict(of=('Green',), to='Check'),
                                     dict(of=('LightGreen',), to='Check', x=(.12, None), z=(1.2, None)),      # (the bands at the armholes)
                                     dict(of=('Skin',), to='Check', x=(.25, .592), group='sleeve'),
                                     neckline(('LightGreen',))],
                            'feet': canvas('Purple', 'White')},
                     sleeves=dict(r0=.066, r1=.044),
                     face=dict(malar=1.1, hollow=.5, plump=.8, apple=.6, cheer=.35, eye_smile=1.0, lid='mono', slant=.10, jaw=1.04, eye=.96, smile=.0016, mouth=.96, glasses=True, brow=1.3, arch=.4,
                               brow_len=.86, brow_taper=1.6, nose=.84, nose_curve=.95, tip_up=.9, tip_round=1.3, wing=1.1, bridge=.17, nose_w=1.10)),
    'p03': man('up', 'Casual_Hoodie', 'Casual_2', 'Casual_Hoodie',
                      {'Purple': '#23345e', 'LightBlue': '#a8946a', 'feet:White': '#e8e6e0', 'Skin': SKIN['tan'],
                       'Hair': HAIR['black'], 'Brow': '#0e0b0a'},
                      'oversized navy hoodie, wide khaki cargo trousers, canvas shoes; short hair swept up and back, the sides '
                      'and the back run over with clippers (the scalp shows through), tanned',
                      paint={'body': [neckline(('Purple',), drop=.024, ring=.006, lobe=1.5)], 'feet': canvas('Purple', 'White')},
                      face=dict(malar=1.25, hollow=1.0, plump=.4, apple=.4, cheer=.22, eye_smile=0.7, lid='mono', slant=.14, jaw=.97, chin=0.98, eye=.98, smile=.0027, mouth=1.08, brow=1.5, brow_tilt=.09,
                                brow_corner=True, brow_peak=.70, brow_drop=1.2, brow_taper=1.3, brow_soft=1.4, nose=1.04, tip_up=.85,
                                bridge=.28)),
    # 성구 (the maker's request: the look of an actor and singer born in 1978; from two photographs, 2011 and 2014): a
    # long face coming down to a round chin, eyes that narrow as he smiles under heavy straight brows set low, a
    # long high nose, a wide grin
    'p04': man('two-block', 'Casual_Hoodie', 'Casual_2', 'Casual_2',
                     {'Purple': '#1d3fa0', 'LightBlue': JEANS['black'], 'Red_Dark': '#f2f2ee', 'feet:Bar': '#1d3fa0',
                      'feet:Lace': '#d6d3cc', 'Skin': SKIN['c'], 'Hair': HAIR['black']},
                     'Yonsei-blue jumper, YONSEI in white across the chest, black jeans, white trainers; a two-block cut, '
                     'the long top swept from a 7:3 parting',
                     paint={'body': [neckline(('Purple',), drop=.024, ring=.006, lobe=1.5)], 'feet': trainers('umc', 'Red_Dark')}, cut='wide',
                     prints={'body': [dict(name='yonsei', of=('Purple',), w=.27, z=1.36)]},
                     shoulders=dict(broad=.004), fit=dict(start=.16),
                     face=dict(malar=1.2, hollow=1.2, cheer=.45, eye_smile=1.5, lid='double', slant=.03, jaw=.97, chin=1.10, cheek=1.02, gonial=.55, taper=.24, chin_out=1.25, chin_wide=-.11, eye=.87, eye_open=.69, mouth=1.25, smile=.0030,
                               lip=1.85, brow=1.85, arch=.55, brow_len=1.1, brow_peak=.6, brow_up=-.0056, brow_taper=1.5,
                               brow_soft=1.5, nose=1.18, tip_up=.72, tip_round=1.1, bridge=.35, nose_w=1.13,
                               socket=1.4, stubble=1.8, fold=.8, aegyo=.5, lip_up=.72, lip_ink=1.5, iris_tone=.9,
                             nose_foot=.0052, mouth_up=.0055, skull=dict(brow=17, ear=.023, back=.030), iris=1.12, lip_tint=(.80, .44, .41), oval=dict(n=2.3, m=2.0, least=.88, back=(.014, .038), cut=1.0))),
    'p05': man('curtain-64', 'Casual_2', 'Casual_2', 'Casual_2',
                    {'LightBrown': '#1f2f55', 'Stripe': '#1f8580', 'Stripe2': '#d8742c', 'Collar': '#ece8dc',
                     'LightBlue': JEANS['dark'], 'Red_Dark': '#3a2c24', 'Skin': SKIN['b'], 'Hair': HAIR['dyed'], 'Brow': '#1c1410'},
                    'collared tee in broad navy, teal and orange stripes, wide dark jeans (진청); brown-dyed hair parted 6:4',
                    paint={'body': bands('Stripe', ('LightBrown',), [(1.085, 1.150), (1.280, 1.345)], x=(0, .21))
                           + bands('Stripe2', ('LightBrown',), [(1.185, 1.245), (1.380, 1.440)], x=(0, .21))
                           + [dict(of=('LightBrown',), to='Collar', x=(0, .10), z=(1.495, None)),
                              neckline(('Collar', 'LightBrown'), drop=.034, vee=1.3, lobe=4.0)]}, cut='wide',
                    face=dict(hollow=.6, plump=.7, apple=.6, cheer=.45, eye_smile=1.0, lid='inner', slant=.10, jaw=.97, chin=1.01, smile=.0012, mouth=.98, lip=1.35, brow=1.55, arch=.5, brow_tilt=.04,
                              brow_taper=1.7, brow_len=1.05, brow_gap=-.001, brow_up=-.001, nose=1.10, tip_up=.95, tip_round=.95, bridge=.29,
                              nose_w=1.04)),
    'p06': man('part-side', 'Suit', 'Casual_2', 'Suit',
                      {'Suit': '#27304a', 'White': '#dfe7ee', 'Tie': '#dfe7ee', 'LightBlue': '#b9a67e', 'Black': '#3a2a1f',
                       'Skin': SKIN['a'], 'Hair': HAIR['black']},
                      'navy blazer, light blue shirt, beige cotton trousers (콤비); 2:8 side parting, the fringe swept across',
                      flip=True, fit=False,          # (the maker's word, 2026-11-26: the blazer as the pack cut it)
                      face=dict(malar=.9, hollow=.6, plump=.5, apple=.5, cheer=.30, eye_smile=0.9, lid='inner', slant=.02, jaw=.95, chin=1.02, brow_tilt=-.05, arch=1.1, smile=.0018, brow=.8, brow_len=1.12, brow_gap=.002, brow_taper=.8,
                                nose=.98, tip_up=1.15, tip_round=.7, wing=.9, bridge=.25, nose_w=.92)),
    'p07': man('thin', 'Suit', 'Suit', 'Suit',
                         {'Suit': '#55595f', 'Tie': '#2f4a7a', 'White': '#eceae4', 'Skin': SKIN['c'], 'Hair': HAIR['grey'],
                          'Brow': '#5a5652'}, 'grey suit, blue tie, thinning grey hair, glasses',
                         face=dict(malar=1.1, hollow=1.4, temple=1.3, plump=.3, apple=.2, cheer=.20, eye_smile=0.8, lid='inner', slant=-.02, jaw=1.05, chin=1.03, eye=.93, brow=1.05, brow_tilt=-.06, smile=.0010, age='old', crow=1.0,
                                   glasses=True, brow_drop=1.3, brow_soft=2.4, brow_ink=.9, nose=1.0, tip_up=.8, tip_round=1.2, wing=1.1, bridge=.24, nose_w=1.12,
                                   nose_up=-.0015)),
    'p08': man('crop', 'Worker', 'Suit', 'Worker',
                     {'Worker_Vest': '#3d4f6a', 'Worker_Yellow': '#c9c3b2', 'LightBrown': '#c9c3b2', 'Suit': '#3a3f47',
                      'Skin': SKIN['d'], 'Hair': HAIR['dark']}, 'campus staff: navy vest, grey trousers',
                     paint={'body': [neckline(('LightBrown',), ring=.006)]},
                     face=dict(malar=1.15, hollow=1.0, plump=.5, apple=.4, cheer=.30, eye_smile=1.0, lid='mono', slant=.06, jaw=1.07, eye=.95, arch=.7, smile=.0012, age='mid', crow=.7, brow=1.4, brow_len=.92,
                               brow_taper=1.4, nose=.88, nose_curve=.9, tip_up=.95, tip_round=1.5, wing=1.15, bridge=.18, nose_w=1.14)),
    'p09': woman('half', 'Casual', 'Casual', 'Casual',
                       {'White': '#f4f1e8', 'Orange': JEANS['light'], 'Grey': '#e8e6e0', 'feet:Bar': '#b3262e', 'feet:Lace': '#cfccc4',
                        'feet:Sole': '#c9c6be', 'Skin': SKIN['a'], 'Hair': HAIR['black']},
                       'loose white tee with YONSEI in blue across the chest, wide light jeans (연청), white trainers; long '
                       'black hair, the top half tied back',
                       paint={'body': [neckline(('White',), drop=.030, half=.085, side=.06)], 'feet': trainers('women', 'Grey')}, cut='wide',
                       prints={'body': [dict(name='yonsei_ink', of=('White',), w=.22, z=1.40)]}, 
                       face=dict(nose_foot=0.0045, chin=1.09, malar=.95, hollow=0.0, plump=.8, apple=.7, cheer=.50, eye_smile=1.1, lid='inner', slant=.07, eye=1.03, jaw=.99, taper=.12, gonial=.6, smile=.0030, mouth=1.28, lip=1.5, lip_up=.74, lip_ink=1.3, bow=1.2,
                                 lip_tint=(.86, .38, .34), lash=1.2, aegyo=.8, flush=1.7, brow=.9, arch=1.35, brow_peak=.58, brow_len=1.05, brow_up=-.002, brow_soft=1.3,
                                 nose=.88, nose_curve=.9, tip_up=1.2, tip_round=.95, bridge=.20, nose_w=.96, nose_up=.001)),
    'p10': woman('tuck', 'Casual', 'Casual', 'Punk',
                        {'White': '#e7a7b6', 'Orange': SLACKS['black'], 'feet:Black': '#101012', 'feet:Grey': '#2a211c',
                         'Skin': SKIN['fair'], 'Hair': HAIR['dark']},
                        'pink knit, wide black dress trousers (통바지) long over black platform shoes (통굽); short bob, one side '
                        'behind the ear',
                        paint={'body': [neckline(('White',), drop=.030, half=.085, side=.06)]}, cut='tong', platform=True,
                        bust=1.3, face=dict(nose_foot=0.005, malar=.85, malar_full=1.3, hollow=0.0, plump=1.3, apple=1.0, cheer=.60, eye_smile=1.3, lid='inner', slant=.03, jaw=1.01, taper=.08, gonial=.7, chin=1.05, brow_tilt=-.04, smile=.0030, mouth=1.18, lip=1.6, lip_up=.72,
                                  lip_ink=1.3, bow=1.35, lip_tint=(.84, .34, .42), lash=1.15, aegyo=1.0, flush=2.0, brow=1.25, arch=.4, brow_len=.88, brow_taper=1.5,
                                  nose=.76, nose_curve=.85, tip_up=1.45, tip_round=1.25, bridge=.17, nose_w=1.02, nose_up=.002)),
    # 서연 (the film 건축학개론, 2012: a first-year of the college of music in 1996): a round, full face (its outline
    # from the cheekbones down to a small round chin one curve: `oval`), eyes with double lids of a face's own size, set apart as in the stills (`eyes_apart`),
    # low brown brows, a soft smile. Long straight hair tucked behind the left ear (reference/고증 4.9.16).
    'p11': woman('long', 'Formal', 'Formal', 'Formal',
                         {'LimeGreen': '#a3202c', 'Yoke': '#eadfc8', 'Tee': '#f3f0e8', 'Skirt': JEANS['mid'], 'feet:Red': '#1c1c1f',
                          'Skin': '#f5d5c2', 'Hair': '#251a17', 'Band': '#e3c443', 'Brow': '#50382f'},
                         'red knit with a cream band across the chest and the sleeves over a white tee, denim skirt to above '
                         'the knee, black shoes; long straight dark brown hair, a side-swept fringe tucked behind the left ear, '
                         'a yellow hairband',
                         fit='knit',
                         paint={'body': [dict(of=('Skin',), to='LimeGreen', x=(0, .585)),       # (the sleeves, and a round neck)
                                         # the tee's collar in it: behind the neck a band, in front a round neck
                                         # under the knit's, and skin in that.  Behind the neck and at its sides the
                                         # collar lies at the neck's foot, level with where the front's line ends
                                         # (the top's own rim stands 6 cm up the back of the neck: with the hair
                                         # behind the ear it showed as a white patch on the neck)
                                         dict(of=('LimeGreen',), to='Tee', x=(0, .075), y=(-.045, None), z=(1.502, None)),
                                         neckline(('LimeGreen',), to='Tee', drop=.040, half=.085, side=.06),
                                         neckline(('Tee',), drop=.024, half=.068, side=.06),
                                         dict(of=('Tee',), to='Skin', y=(-.045, None), z=(1.517, None)),
                                         dict(of=('Tee',), to='Skin', x=(.045, None), z=(1.517, None)),
                                         dict(of=('Gold',), to='LimeGreen'),            # (no belt: the knit hangs over the skirt)
                                         # the knit's band: across the chest, and round the sleeves where the arms, let
                                         # down, bring it level with that; a thin line under it, and one at the cuffs
                                         *bands('Yoke', ('LimeGreen',), [(1.345, 1.392), (1.312, 1.325)], x=(0, .172)),
                                         dict(of=('LimeGreen',), to='Yoke', x=(.172, .226)),
                                         dict(of=('LimeGreen',), to='Yoke', x=(.246, .259)),
                                         dict(of=('LimeGreen',), to='Yoke', x=(.553, .570))],
                                'legs': [dict(of=('LimeGreen',), to='Skirt')]},
                         hairband=dict(y=.028, back=.034, to=98, w=.013, t=.003),
                         # (her ear, from photographs of the actress: it stands out from the head more, its top is
                         # broad and round, its lobe short; reference/고증 4.9.17)
                         ear=dict(out=33, long=.057, wide=1.04, crown=.10, lobe=.35, relief=1.15),
                         skirt='denim', shoulders=dict(square=1.1), neck=.6,
                         face=dict(neck_side=1.0, cheer=.40, eye_smile=1.0, lid='double', slant=.055, eye=.97, eyes_apart=.0028,
                                   eye_open=.86, iris=1.13, lash=1.02, jaw=.97, cheek=.99, chin=1.18, chin_out=.7,
                                   oval=dict(n=1.75, m=2.0, least=.78, w=.965, back=(.014, .038)), underjaw=1.0, taper=.45, gonial=0.0, chin_wide=0.0,
                                   malar=1.1, malar_dz=-.004, malar_full=1.0, hollow=0.0, plump=.9, apple=1.0,
                                   brow=1.32, arch=.66, brow_peak=.54, brow_tilt=.012, brow_len=.97, brow_gap=.0015,
                                   brow_taper=1.3, brow_soft=2.0, brow_up=-.0028, brow_ink=.98,
                                   smile=.0014, mouth=1.45, mouth_line=1.05, lip=2.3, lip_up=.83, lip_ink=1.14,
                                   nose=.86, tip_up=1.0, tip_round=1.15, wing=.9, bridge=.19, nose_w=1.26, nose_up=.0018, nose_foot=.0060,
                                   crease=.48, aegyo=1.0, bow=.7, flush=2.2, lip_tint=(.79, .36, .35), iris_tone=.6, mouth_up=.0050, skull=dict(brow=14, ear=.025, back=.028))),
    'p12': woman('shoulder', 'Formal', 'Casual', 'Casual',
                              {'LimeGreen': '#ece4cc', 'Rib': '#dcd2b4', 'Orange': JEANS['black'], 'Grey': '#1f1f24', 'Skin': SKIN['b'],
                               'Hair': HAIR['brown'], 'Bridge': '#9c6c3a', 'Brow': HAIR['dark']},
                              'roomy cream sweatshirt (맨투맨) with a round neck, wide black jeans; brown-dyed hair to the shoulders, '
                              'bleached locks',
                              bridge=[(-18, 3.5), (46, 3.5)],
                              # (the pack's sleeveless top and its bare arms to the wrists, cut roomy; the belt and what is
                              # under it the ribbed hem, a shade darker, as the cuffs and the neck)
                              paint={'body': [dict(of=('Skin',), to='LimeGreen', x=(0, .585)),
                                              dict(of=('Gold',), to='Rib'),
                                              dict(of=('LimeGreen',), to='Rib', x=(0, .22), z=(None, 1.178)),
                                              dict(of=('LimeGreen',), to='Rib', x=(.545, .585)),
                                              dict(of=('LimeGreen',), to='Rib', x=(0, .082), y=(-.045, None), z=(1.492, None)),
                                              neckline(('LimeGreen',), to='Rib', drop=.036, half=.085, side=.06),
                                              neckline(('Rib',), drop=.020, half=.068, side=.06)]},
                              roomy=1.16, cut='wide',
                              face=dict(nose_foot=0.004, malar=1.15, hollow=.5, plump=.6, apple=.5, cheer=.40, eye_smile=1.0, lid='double', slant=.10, eye=.99, jaw=.96, taper=.15, gonial=.5, chin=1.07, smile=.0024, mouth=1.34, lip=1.5, lip_up=.78, lip_ink=1.35,
                                        bow=1.25, lip_tint=(.58, .23, .25), lash=1.35, aegyo=.4, crease=.8, flush=1.3, brow=.85, arch=1.6, brow_tilt=.05, brow_up=-.0015, brow_corner=True,
                                        brow_peak=.68, brow_drop=1.0, brow_soft=1.3, nose=.84, tip_round=.9, bridge=.22, nose_w=.95)),
    'p13': woman('pixie', 'Suit', 'Casual', 'Casual',
                            {'Black': '#ecdf9e', 'White': '#f2efe6', 'Orange': JEANS['dark'], 'Grey': '#f0eee8', 'feet:Bar': '#27345a',
                             'feet:Lace': '#d6d3cc', 'feet:Sole': '#cfccc4', 'Skin': SKIN['c'], 'Hair': HAIR['black']},
                            'pastel yellow cardigan over a white tee, dark jeans (진청), white trainers; a short cut swept back over '
                            'the ears, metal glasses',
                            paint={'body': [neckline(('White',), drop=.045, half=.058, side=.07)], 'feet': trainers('women', 'Grey')},
                            face=dict(nose_foot=0.0045, chin=1.08, hollow=0.0, plump=.8, apple=.6, cheer=.50, eye_smile=1.2, lid='inner', slant=.05, jaw=1.0, taper=.10, gonial=.65, smile=.0026, mouth=1.24, lip=1.4, lip_up=.66, lip_ink=1.1,
                                      lip_tint=(.84, .45, .43), aegyo=.6, flush=1.5, glasses=True, brow=1.5, arch=.8, brow_taper=1.4, brow_soft=2.2,
                                      nose=.76, nose_curve=.96, tip_up=1.05, tip_round=1.3, wing=1.1, bridge=.20, nose_w=1.08)),
    'p14': woman('perm', 'Suit', 'Suit', 'Suit',
                         {'Black': '#2f3644', 'White': '#eef0f2', 'feet:Black': '#1c1c1f', 'Skin': SKIN['b'], 'Hair': HAIR['dark']},
                         'office staff: navy suit, black shoes, short permed hair',
                         paint={'body': [neckline(('White',), drop=.045, half=.058, side=.07)]}, face=dict(nose_foot=0.0035, malar=1.05, hollow=1.0, plump=.5, apple=.4, cheer=.35, eye_smile=1.0, lid='inner', slant=.0, jaw=1.06, chin=1.09, eye=.95, brow_tilt=-.03, smile=.0014, age='mid',
                                                                                 brow=.9, arch=1.25, brow_len=.96, brow_soft=1.4, nose=.84, tip_up=.85, tip_round=1.1, bridge=.21, nose_w=1.10)),
    # (added last: the faces' cells go by this order)
    'p15': woman('pony', 'Formal', 'Casual', 'Casual',
                          {'LimeGreen': '#f1eee6', 'Stripe': '#27345a', 'Orange': JEANS['mid'], 'Grey': '#f0eee8', 'feet:Bar': '#b3262e',
                           'feet:Lace': '#d6d3cc', 'feet:Sole': '#cfccc4', 'Skin': SKIN['a'], 'Hair': HAIR['black'], 'Band': '#b3262e'},
                          'tight white long-sleeved tee with navy stripes (쫄티), mid-blue jeans, white trainers; a pony tail in a '
                          'red scrunchie',
                          # (the pack's sleeveless top and its bare arms to the wrists; the stripes go on down the arms
                          # at the heights the arms, let down, bring them to)
                          paint={'body': [dict(of=('Skin',), to='LimeGreen', x=(0, .585)),
                                          dict(of=('Gold',), to='LimeGreen'),
                                          *bands('Stripe', ('LimeGreen',), [(z - .013, z + .013) for z in (1.150, 1.206, 1.262, 1.318, 1.374, 1.430)],
                                                 x=(0, .172)),
                                          *[dict(of=('LimeGreen',), to='Stripe', x=(x - .013, x + .013))
                                            for x in (.193, .249, .305, .361, .417, .473, .529)],
                                          neckline(('LimeGreen',), drop=.030, half=.085, side=.06)],
                                 'feet': trainers('women', 'Grey')},
                          face=dict(nose_foot=0.0045, malar=1.05, hollow=0.0, plump=.9, apple=.8, cheer=.55, eye_smile=1.2, lid='inner', slant=.06, eye=1.04, jaw=.98, cheek=1.02, taper=.12, gonial=.55, chin=1.06, smile=.0030, mouth=1.30, lip=1.45, lip_up=.70,
                                    lip_ink=1.3, bow=1.15, lip_tint=(.90, .40, .28), lash=1.2, aegyo=.9, flush=1.9, brow=1.0, arch=.9, brow_len=1.0,
                                    brow_soft=1.5, nose=.80, tip_up=1.38, tip_round=.7, bridge=.20, nose_w=1.0, nose_up=.001)),
    'p16': man('curtain', 'Adventurer', 'Casual_2', 'Casual_2',
                     {'Green': '#2f5a45', 'LightGreen': '#1f1f24', 'LightBlue': '#b9a67e', 'Red_Dark': '#3a2c24', 'Skin': SKIN['b'],
                      'Hair': HAIR['black']},
                     'forest-green shirt worn open over a black tee, beige cotton trousers; a long fringe parted in the middle, '
                     'metal glasses',
                     paint={'body': [neckline(('LightGreen',))]},
                     face=dict(hollow=.6, plump=.7, apple=.6, cheer=.50, eye_smile=1.3, lid='inner', slant=.04, jaw=1.0, eye=1.0, smile=.0020, mouth=1.0, glasses=True, brow=1.15, arch=.7,
                               brow_len=.98, brow_taper=1.3, nose=.96, tip_round=.9, bridge=.22, nose_w=1.0)),
    'p17': woman('bang', 'Suit', 'Casual', 'Suit',
                         {'Black': '#5d7fae', 'White': '#f2efe6', 'Orange': SLACKS['brown'], 'feet:Black': '#4b2420',
                          'Skin': SKIN['b'], 'Hair': HAIR['dark']},
                         'denim shirt (청남방) worn open over a white tee, straight chestnut-brown trousers, burgundy loafers; hair '
                         'to the shoulders with a straight fringe',
                         paint={'body': [neckline(('White',), drop=.045, half=.058, side=.07)]}, cut='straight',
                         bust=1.3, face=dict(nose_foot=0.0045, malar=1.1, hollow=0.0, plump=.8, apple=.7, cheer=.40, eye_smile=0.9, lid='double', slant=.06, eye=1.06, jaw=.97, taper=.13, gonial=.5, chin=1.07, smile=.0026, mouth=1.24, lip=1.65, lip_up=.80,
                                   lip_ink=1.3, bow=1.3, lip_tint=(.76, .32, .36), lash=1.3, aegyo=.8, crease=.75, flush=1.6, brow=.9, arch=1.1, brow_len=1.0,
                                   brow_soft=1.6, nose=.78, nose_curve=.88, tip_up=1.12, tip_round=1.05, bridge=.19, nose_w=.98, nose_up=.001)),
}
RIGS = {'rig-umc': 'umc', 'rig-women': 'women'}
PART_MESH = {'head': '_Head', 'body': '_Body', 'legs': '_Legs', 'feet': '_Feet'}
MESH_PREFIX = {'Casual_2': 'Casual2', 'Casual_Hoodie': 'Casual'}                        # file -> mesh name prefix
MESH_NAME = {('umc', 'Farmer', 'legs'): 'Farmer_Pants', ('women', 'Formal', 'head'): 'Formad_Head'}


# ---------- people ----------

def mesh_name(rig, outfit, part):
    return MESH_NAME.get((rig, outfit, part)) or MESH_PREFIX.get(outfit, outfit) + PART_MESH[part]
