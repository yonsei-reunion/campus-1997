"""연세로's shop rows from the bridge to the junction as they stood in July 1997, house by house
(reference/고증/4.10.8_연세로_가게_줄.md).

- where each house stood and how wide: the roofs of the 1997-07-28 scans (26/16 · 27/17 · 27/18 · 27/19 at the ground,
  tools/aerial97.py), which OSM's outlines of today follow but for the lots rebuilt since
- storeys: the roofs' heights over the walk in those scans (pairs of frames, 2.5 m windows every 2.5 m along both rows,
  4 and 8 m behind the fronts), a storey to 3.2 - 3.6 m
- walls (WALLS97, 2026-11-21): the 1996 photos first.  The houses they show (the seven and the INDIS five on the west,
  YRO_FIXED's at the junction) have the photos' wall; the rest the mix of the 27 fronts the photos show (grey 8, white
  tile 10, brick 3, cream 4, pink and purple-grey 2) as quotas: the wall of the Kakao roadview of 2008-08 (west half)
  and 2009-03 (east half, no leaves) kept where the house of 1997 still stood, the cream ones over the quota whose
  colour the roadview's notes do not name and the fronts redone or rebuilt since drawn to the quotas left
  (random.Random(4807); reference/고증/4.10.8 「벽」, the table's 「벽」 against its 「로드뷰」)
- shops: the two anthologies' street maps (2019 문집 25쪽 「1990 그때 그 시절 다시 보는 신촌거리」, 2021 문집 22 ~ 23쪽
  「90년대 신촌 그 때 그 거리」), block by block between the side streets; where the two differ the 2019 map's order.
  Which house of a block a shop was in is not known but for the few the roadview still has (새마을금고, 사진관, the
  1 · 2 · 3 floors of 상아탑분식's house): the names are laid along the block in the maps' order

ROWS[side]: (y of the north wall, y of the south wall, storeys, wall (WALLS97), depth m, shops), north to south;
side +1 east, -1 west.  shops: (name, floor); the name is a cell of sign_yro97.png (SIGNS, tools/make_textures.py
yro97_signs).  The last house of each side (금강제화, 홍익문고) and the two south of the last side street stay
tools/sinchon_rotary.py's (YRO_FIXED: the 1996 photos, the corner's landmarks).
"""

# the rows' walls (town_yro.jpg's bands, tools/make_textures.py YRO_WALLS; blender/town.py takes a block's wall field
# 8 + this): grimy where the 1996 photos have them so, streaked from the sills and the parapet
WALLS97 = ['붉은 벽돌', '갈색 벽돌', '크림', '회색', '흰 타일', '분홍', '연보라']

# a house whose front stands behind its row's: (side, y of its north wall) -> m.  태림레코드's house (2026-12-13,
# reference/고증/4.10.8.7): the roof's front edge in the scans of July 1997 and of the winter of 1996 is 12.2 m from the
# street's middle line where the row's is 9.5 m, 3.0 m behind the corner house's south of 연세로4길 in the same frames
# (2.5 m in the survey map of 2006); 52006's camera, tied to the middle line's paint, has that corner 1.7 m behind the
# row's.  2.6 m: between the three
SETBACK = {(1, -761.1): 2.6}

ROWS = {
    1: [
        # 연세로 (the lane east along the bank's foot, y -516) to 연세로12길: one house in two parts, five storeys with
        # the top floor set back and a low shop on its south (2009: 연대포토랜드 still in it); south of it 창천교회's
        # paved yard, open to the street (cars parked on it in the scans)
        (-520.0, -531.0, 5, 3, 12.0, [('연세식품', 1)]),
        (-531.0, -540.0, 2, 4, 10.0, [('사진관', 1)]),
        # 연세로12길 to 명물1길: the lot of 독수리다방 · 초원각 · 독수리약국 is DOK97's (its houses of December 1996, not
        # the pit of July 1997); the three-storey house south of it stood on
        # (알서림, the maps' bookshop of 1990 and 1993 across the street from 오늘의 책, shut in June 1995: 한국일보
        # 1996-10-29, 조선일보 1996-10-10.  What took its place is not known: no board)
        (-587.6, -600.0, 3, 4, 10.0, [('식품점', 1)]),
        # 명물1길 to the street at y -700
        (-604.0, -610.6, 2, 2, 9.0, [('새마을금고', 1)]),
        (-610.8, -620.6, 5, 3, 11.0, [('오락실', 1)]),
        (-620.8, -624.6, 2, 2, 9.0, []),
        (-624.8, -639.1, 4, 5, 12.0, []),
        (-639.2, -647.4, 4, 3, 12.0, []),
        (-647.5, -656.0, 4, 4, 12.0, []),
        (-656.6, -669.6, 3, 4, 11.0, [('아마데우스', 1)]),
        (-669.9, -681.0, 4, 1, 12.0, [('초원분식', 1)]),
        # (서울연구원 51970 · 51976 · 52173 · 52009, 1995.10 - 1996.8, from 그레이스백화점's roof: the three houses
        # either side of the street at y -700, the blue direction sign of y -720 before the third.  A white-painted
        # four with red and blue discs in its windows' black frames; a red-brown brick house, 「M 비디오 감상실」 in
        # white on a dark green band under its top windows; a house of small white tiles on 명물길's corner, the
        # blue board 「김안과의원 콘택트렌즈」 under its parapet and, in 1995.10, 동화은행's banner of its opening
        # on 9月 25日 along the parapet.  Their ground floors are behind the trees: the maps' shops of 1990 · 1993 kept)
        # (the 1600 px copies, 2026-12-02: under the corner house's blue board a white one 「부성한의원」, its white
        # upright down the 명물길 corner in 52009; the green band of the disc house reads 「boccone」 · 「pizza &
        # cappuccino」 (LANE97 boards); 동화은행's board on the parapet (1995.10 - 1996.6) is gone in 52173 of 1996.8)
        (-681.2, -695.0, 4, 4, 12.0, [('웬디스버거', 1)]),
        # the street at y -700 to 명물길
        (-703.5, -715.0, 4, 1, 12.0, [('레벤호프', 1), ('M 비디오 감상실', 4)]),
        (-715.1, -729.0, 3, 4, 10.0, [('아트박스', 1), ('동화은행', 1), ('부성한의원', 2), ('김안과의원', 3)]),
        # 명물길 to 연세로4길
        (-755.5, -761.0, 4, 4, 11.0, [('비잔틴', 1)]),
        (-761.1, -770.6, 5, 4, 15.35, [('태림레코드', 1)]),      # (the scans' roof: 15.35 m deep, its front 2.6 m behind the
                                                              # row's, SETBACK; its walls FRONTS · blender/taerim97.py)
        # 연세로4길 to 연세로2길: three low houses, then three- and four-storey ones (the towers of today came later);
        # the four at its south end are YRO_FIXED's
        (-779.5, -788.3, 2, 4, 10.0, [('프리타임', 1)]),
        (-788.4, -798.4, 2, 4, 10.0, [('베를린호프', 1)]),
        (-798.5, -808.6, 2, 3, 10.0, [('복지다방', 2)]),     # (and 복지당구장 · 복지 탁구 on its upright signs: VS_HOUSE)
        # (동화은행 · 안과 stood here by the photos' order until 2026-12-02: they are the corner house's north of 명물길)
        (-809.0, -822.0, 3, 3, 12.0, []),
        (-823.0, -834.5, 3, 4, 12.0, []),
        (-835.0, -848.4, 4, 4, 13.0, []),
    ],
    -1: [
        # 연세로13길 (along the bank's foot) to 연세로11길
        # (the corner house is the scans' E, 5 m deep (x -111.0 .. -106.0); behind it a low framed thing and LANE13's D
        # (x -123.0 .. -113.1, y -537.8 .. -528.0), so the house south of it ends at D's east wall: reference/고증/4.10.12)
        (-521.5, -530.0, 5, 3, 5.0, [('독수리문구', 1)]),
        (-530.1, -540.3, 5, 0, 6.9, [('시골분식', 1), ('이태리분식', 1)]),
        (-540.5, -552.0, 1, 2, 9.0, [('연세문화사', 1)]),
        # 연세로11길 to 연세로9길
        # (the corner south of 연세로11길: the scans of 2026-11-29, LANE97's S7: four storeys 11.4 - 13.0 m, back to
        # x -121.5, its north wall y -562.2; 연희식당 · 장미당구장 are in the lane, LANE97)
        # (its wall: white with dark red-brown bands of windows on its west face in the 서울연구원 photos of 1996)
        # (MBC 뉴스데스크 1997-09-02, 0:27 - 0:31, from the lane's mouth southwards: the red board 「청소년 오락실」
        # along this corner house's front and 「2002 오락실 월드컵 오락실」 round on the lane's face (LANE97 boards), a
        # small 「기원」 board under the carved balcony of the house next to it, which is 쟈뎅's: the only corner on
        # 연세로 with such a neighbour, an arcade still in that house in the roadview of 2009.  reference/고증/4.10.8.1)
        (-562.4, -574.5, 4, 4, 14.8, [('청소년 오락실', 1), ('독수리당구장', 2)]),
        (-574.7, -590.5, 4, 4, 13.0, [('쟈뎅', 1), ('Y오락실', 1), ('기원 ', 2)]),
        (-590.7, -602.0, 5, 2, 12.0, [('상아탑분식', 1), ('상아탑다방', 2), ('상아탑당구장', 3)]),
        # 연세로9길 to 연세로7길
        # (오늘의 책 stood here from 1984 until 1996-11-06 (the anthologies' maps of 1990 and 1993; 주간경향 2010: its place
        # went to SK텔레콤, whose shop is in this house in the roadview of 2010-09): in July 1997 it was in 연세로13길
        # (LANE13).  Its ground floor went to 요시노야, 두산상사's beef-bowl shop, its second (국민일보 1997-02-06 ·
        # 02-07 「「오늘의 책」 자리 日식당 점령」; 매일경제 1997-05-23 · 1998-04-07: open in spring 1997 and still in
        # April 1998).  No photo of its front: a board of its name only (2026-12-03, user's choice on #271))
        (-610.5, -619.5, 4, 4, 11.0, [('요시노야', 1), ('기원', 2)]),
        # (MBC 뉴스데스크 1996-11-19, 0:12 - 0:14, the west walk southwards past 오늘의 책's shut shutter: on this red brick
        # house's north bay a blue board 「… 안경·콘택트」 (white letters; the name before them not read) and a yellow
        # board 「안경」 standing out under it; the roadview of 2010-09 has an optician's in that bay still (ACUVUE),
        # the record shop's in the south bay)
        (-620.0, -631.0, 4, 0, 11.0, [('안경 · 콘택트', 1), ('향음악사', 1)]),     # (향음악사: the 2022 map's name; the 2021 map: 「레코드가게」)
        (-634.5, -645.5, 8, 3, 13.0, [('신촌반점', 1), ('가든당구장', 2)]),
        (-646.0, -659.6, 7, 3, 14.0, [('진미락', 1)]),
        # (연우당구장: the 2019 · 2022 maps between 진미락 and 빌보드, billiard balls on the house next to 진미락's;
        # 51979 has its upright sign 「연우 …」 on this side)
        (-659.9, -668.8, 5, 3, 12.0, [('천지문', 1), ('연우당구장', 2)]),
        (-669.0, -680.6, 5, 2, 13.0, [('오비넬라', 1), ('뚱보분식', 1)]),
        (-680.9, -694.0, 3, 4, 12.0, [('빌보드', 1), ('파블로', 1)]),
        # 연세로7길 to 연세로5길
        (-705.0, -716.5, 7, 4, 13.0, [('약국', 1), ('연세만화랑', 3)]),
        # (52197, 1996.5, from inside 명물길: 「CYBER」 boards on both faces of its south-east corner)
        # (the maps' 「오락실」 is 「신촌 오락실」: MBC 1997-09-02, 0:32, the west walk northwards, the blue direction
        # sign of y -720 ahead over the road; a white board, 「오락실」 in red and 「신촌」 upright in black)
        (-721.5, -736.0, 4, 4, 12.0, [('신촌 오락실', 1), ('CYBER', 1)]),
        # 연세로5길 to the street at y -888: at the corner a low lattice cover and trees (ANNEX97), behind it
        # 그레이스백화점 별관 along 연세로5길 (ANNEX97), then the seven storeys of white tile and dark window bands
        # (52006 · 52106: 현대예식장's sign up its corner, 신영증권 on its roof).  Its roof in the scans of 1997-07-28
        # laid at 41.5 m over the sea (26/16 · 27/18 · 27/19, the same outline in all three; 2026-11-29): x -138 ..
        # -109, y -816.5 .. -777, 23.5 m over the walk, the north-west corner cut off along the 별관's back from
        # (-118, -777) to (-138, -797).  Here its front part, 12.5 m deep behind the row's front line (the roof's
        # east edge reads 3.5 m behind that line); the part behind it is ANNEX97's `back`.  (-787.5 .. -816.5 and
        # 16 m deep before: the north end had been kept clear of a side street the game has at y -779 .. -787, which
        # is OSM's walk of today, not a street of 1997.)  A paved court with parked cars south of it
        (-777.0, -816.5, 7, 4, 12.5, [('하이클라스', 1), ('국민은행', 1)]),
        (-823.0, -833.8, 3, 1, 12.0, []),
        (-834.0, -842.5, 4, 3, 12.0, []),
        (-846.0, -861.0, 3, 4, 13.0, [('쌍쌍호프', 1)]),
        (-862.0, -876.2, 4, 5, 14.0, []),
        (-876.4, -883.5, 5, 4, 13.0, []),          # (52006: the white five of INDIS · 기원 · 바둑 · 만화)
    ],
}
# the shop on the house YRO_FIXED keeps north of each corner's landmark (west: the cream three north of 금강제화)
FIXED_SHOPS = {(-1, 3, 1): [('스페인하우스', 1)]}

# 독수리빌딩's lot, east side between 연세로12길 and the house at y -587.6.  In the scans of 1996-12-23 (26/16 · 26/17)
# and 1996-11-28 (27/17 · 27/18) the old houses stand; on 1997-07-28 (26/16 · 27/17 · 27/18) it is a pit shored with steel
# struts (the same lattice at the same place in all three, 0 - 2 m over the walk); a tall block finished in 1998-10
# (연세춘추 1998-05-11: 8 storeys, to open that summer).  When the old houses came down between the two is not known; the
# game's season is May and the user chose the old houses (2026-11-21).  LOT: the pit's outline in the three frames of
# 1997, which is the lot that was cleared (whatever of gate_town's stands in it goes)
LOT = [(-83.6, -563.6), (-69.0, -562.0), (-55.5, -561.5), (-53.0, -574.0), (-58.0, -584.5), (-63.5, -592.5), (-76.0, -591.5),
       (-83.2, -587.2)]

# The lot in December 1996 (heights over the walk: the four frames' roofs matched pair by pair, 1.2 m windows every 1.5 m;
# outlines: the roofs' edges where two frames laid at the roof's height agree):
# - 독수리다방's own house at the back, 16 m in from 연세로 behind a paved yard at the lane's corner: a three-storey block
#   11.0 m high, its north face 17.6 m along the lane, the west one 3.9 m and then turning south-east; a stair tower a
#   storey higher (13.6 m) on that turned side; a round bay 8 - 10 m high bulging west where the two meet.  The 2019
#   anthology's photo of the house (26쪽, an older print: dark brick, a slate mansard along the north face with the white
#   letters 독 수 리 on it, three wide windows of coloured glass under it and a narrower one over the door at the corner,
#   two storeys of glazing at the east half, the round bay and the taller tower round the corner on the right) is this
#   one seen from the north-west: the same three masses at the same heights, and the three wide windows show in 26/16
# - a four-storey house on the street south of the yard, 14.3 m high, its front 2.5 m behind the row's (a higher stair
#   head on its north-east); its wall pale where the sun is on it (the south face in 26/17)
# - the yard: the banded paving of 창천교회's front along the street's walk, cars on it
DOK97 = dict(
    # 독수리다방: the three-storey block's outline, counter-clockwise from its north-west corner
    main=[(-66.0, -566.6), (-66.0, -570.5), (-63.6, -579.3), (-60.0, -579.8), (-58.8, -577.6), (-48.0, -570.0), (-48.5, -564.9)],
    h=11.0,
    tower=[(-66.0, -570.5), (-64.4, -576.5), (-61.0, -576.5), (-61.0, -570.5)], tower_h=13.6,
    bay=(-66.0, -569.9, 2.4, 3.6, 9.4),          # (the round bay: its middle on the west wall, radius, from - to over the floor)
    # the street house: (y north, y south, storeys, wall (WALLS97), depth, how far its front is behind the row's, shops)
    house=(-575.8, -587.3, 4, 4, 14.0, 2.5, [('초원각', 1), ('독수리약국', 1), ('독수리만화방', 2)]),
    # the yard open to the walker: from the row's front line to 독수리다방's walls, the lane to the street house, and the
    # strip before the street house's front
    yard=[(-82.6, -561.0), (-82.6, -587.6), (-79.9, -587.6), (-79.9, -575.5), (-65.4, -575.5), (-65.4, -561.0)],
    fore=[(-66.5, -561.0), (-66.5, -565.9), (-49.0, -564.2), (-49.0, -561.0)],     # (and the strip before its north face)
)
# 창천교회's front yard, open to the walker (2026-11-21, user's request): north of 독수리다방's yard across the lane
# (연세로12길), from 연세로's walk to the church's west front and along it north to the houses' end.  The scans of
# 1997-07-28: a paved yard with cars parked on it south of 사진관's house, a bus standing before the church's front, the
# lane's kerb along its south and south-west.  The game has no carriageway or kerb for the lane, so the whole of it to
# 독수리다방's yard is one open ground; whatever house or the church stands in these boxes is cut out of them
CHURCH_YARD = [
    [(-82.6, -540.4), (-82.6, -561.2), (-49.0, -561.2), (-49.0, -540.4)],
    [(-72.2, -520.5), (-72.2, -540.6), (-49.0, -540.6), (-49.0, -520.5)],
]
# The church's porch stands in that yard before the west front (blender/church.py PORCH: 1.25 m out of the towers'
# faces, 14.7 m long with its middle 0.45 m south of the hall's, walls 0.5 m thick, three arches 3.3 m wide between four
# piers 4.627 m apart): the walker goes in under the arches to the doors, round the piers.  The piers' feet in the
# church's frame (gate_town.CHURCH: u east along the hall from its middle, v north): (u0, u1, v0, v1)


def church_porch_piers(ch, out_=1.25, w=14.7, c0=-0.45, th=0.5, arch=3.3, pitch=4.627, end=0.41):
    import math
    uw, hw = -ch['L'] / 2 - out_, w / 2
    out = []
    for k in range(4):                                     # (the front's four, from the north end)
        m = c0 + hw - end - pitch * k
        v1 = c0 + hw if k == 0 else m + (pitch - arch) / 2
        v0 = c0 - hw if k == 3 else m - (pitch - arch) / 2
        out.append((uw, uw + th, v0, v1))
    for sg in (-1, 1):                                     # (each end's short wall back to the tower's face)
        e = c0 + sg * hw
        out.append((uw, -ch['L'] / 2, min(e, e - sg * th), max(e, e - sg * th)))
    c, s_ = math.cos(ch['ang']), math.sin(ch['ang'])
    P = lambda u, v: (ch['c'][0] + u * c - v * s_, ch['c'][1] + u * s_ + v * c)
    return [[P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)] for u0, u1, v0, v1 in out]


# East of the church in July 1997 (reference/고증/4.8.5.1; the scans' roofs in thirteen pairs of 1996 - 1999):
# a paved yard from the church's east wall to x 17.5, in it a small flat-roofed house two storeys high (its roof
# 28.0 m over the sea, 5.9 m over the yard); east of the yard a tiled house of one storey where the town had two
# (eaves 24.5, ridge 26.7 m), south-east of it houses of three and four storeys where the town had one and two (roofs
# 30.3 · 32.1 and 34.4 m).  (x, y, length, width, the long side's way rad, storeys, hipped, the town's house it
# stands for (x, y) or None, wall, roof[, its roof's top over the sea: storeys that high, no stair head drawn]): the
# house it stands for goes with its draws kept, these come at the end.  Roofs by the scans' brightness (#258): the
# small house and the two four-storey ones a light grey slab (3, as bright as the yard's paving), the tiled house
# darker than the church's slate (1, blue-grey tiles: the colour aerial's dark grey)
# The four-storey house north-east of the yard (#258, 1996 - 1999 scans; the town's two-storey box stood 4 m west and
# 4 m north of it): two blocks under one coping 35.7 m over the sea (13.3 m over the lane, three rows of windows over a
# band at 25.5 m), the east one 1 m further south, and the stair's band between them 37.6 m high (its south end not read)
CHURCH_EAST97 = [
    (10.1, -539.7, 8.5, 7.5, 0.12, 2, 0, None, 1, 3),
    (24.6, -525.0, 15.0, 4.8, -1.5932, 1, 1, (23.67, -524.05), None, None),
    (15.51, -548.99, 12.18, 6.14, -0.3926, 3, 0, (15.51, -548.99), None, 3),
    (28.77, -546.01, 17.52, 7.7, 3.1416, 4, 0, (28.77, -546.01), None, 3),
    (36.2, -525.65, 7.7, 9.58, -0.009, 4, 0, (34.99, -522.05), None, 3, 35.7),
    (42.85, -526.2, 5.6, 10.51, -0.009, 4, 0, None, 2, 3, 35.7),
    (40.6, -524.85, 2.8, 7.3, -0.009, 5, 0, None, 2, 3, 37.6),
    # (#259) the six storeys 4.1 m east of it (1996 - 1999 scans, the same outline in every year): 6.5 x 6.4 m under a
    # coping 41.1 m over the sea (window rows 2.9 m apart over a shop's floor, the east wall blind), a light flat roof,
    # the stair's head in its north-west corner 42.5 m; it stands for the town's two-storey box 3 m west of it.  Its
    # neighbours east (a hipped house of one storey, its ridge 25.5 - 26.0 m) and south (24.7 m) where the town had two
    (53.15, -521.49, 6.5, 6.4, -0.004, 6, 0, (49.72, -521.74), 2, 3, 41.1),
    (51.3, -519.65, 2.8, 3.1, -0.004, 7, 0, None, 2, 3, 42.5),
    (66.09, -525.47, 10.63, 8.42, -1.5787, 1, 1, (66.09, -525.47), None, None),
    (48.84, -528.35, 7.07, 5.98, 3.096, 1, 1, (48.84, -528.35), None, None),
    # (#264) the tall house east of them (1996 - 1999 scans, the same in every year; the town's one-storey box at
    # (79.15, -525.5) stands for it): a west block of six storeys under a light flat roof (coping 40.3 - 40.9 m, its
    # north-west corner set back 1.2 m and 0.3 m higher), its south half five storeys to a roof terrace (parapet
    # 38.9 m), a dark strip 1.65 m wide between (39.8 m), and the east block six storeys under a darker roof (coping
    # 41.15 - 41.65 m) with a light part at its south-east, 2.25 m further east.  Square with the axes
    (77.53, -522.5, 5.55, 4.69, 0.0, 6, 0, (79.15, -525.5), 2, 3, 40.6),
    (73.61, -523.1, 2.28, 3.49, 0.0, 6, 0, None, 2, 3, 40.9),
    (76.39, -527.0, 7.83, 4.31, 0.0, 5, 0, None, 2, 3, 38.9),
    (81.13, -524.75, 1.65, 8.9, 0.0, 6, 0, None, 2, 1, 39.8),
    (84.43, -527.64, 4.96, 9.55, 0.0, 6, 0, None, 2, 1, 41.4),
    (88.04, -529.96, 2.25, 4.91, 0.0, 6, 0, None, 2, 3, 41.4),
]

def church_porch_floor(ch, tow=5.7, front_in=1.15):
    """the floor under the porch between the two towers, in to the gable wall and its doors (the church's box, which is
    cut out of the yard, runs from the towers' faces): open to the walker"""
    import math
    u0, u1, hv = -ch['L'] / 2 - 0.7, -ch['L'] / 2 + front_in - 0.35, ch['W'] / 2 - tow - 0.35
    c, s_ = math.cos(ch['ang']), math.sin(ch['ang'])
    P = lambda u, v: (ch['c'][0] + u * c - v * s_, ch['c'][1] + u * s_ + v * c)
    return [P(u0, -hv), P(u1, -hv), P(u1, hv), P(u0, hv)]

# 챔프2 오락실 (reference/고증/4.10.8 「챔프2 오락실」): not on 연세로 but one block in along 연세로11길, on the south-west
# corner where 연세로9길's north - south leg meets it (the three anthology maps: 2019 문집 25쪽 an 오락실 with a joystick
# on that corner house, 2021 문집 22쪽 「챔투 오락실」, 2022 문집 30 ~ 31쪽 「챔프 II 오락실」; the 2021 문집's text: 「챔프2라는
# 오락실 출입구 옆에 붙어있던 메모지 부착 보드」 for leaving where friends would meet).  The scans of 1997-07-28 (26/16 · 27/17
# · 27/18 in pairs, 0.75 m points): a three-storey roof 9.3 - 10.6 m over the lane (median 9.7) on the corner, x -155.0 .. -149.2,
# y -571.9 .. -564.2; a low ledge 1.5 - 2.6 m high along its north face and round the north-east corner (out 1.7 m
# on the north, 1.2 m on the east); west of it a roof 10.7 - 12.5 m high (median 12.0) to x -162.  The Kakao roadview of 2008-11-12 (2104013 · 2104010 ·
# 2103941): the same corner house in red brick, three storeys, shops on the ground floor; west of it a dark brick house
# of four.  Boxes: (x west, x east, y south, y north, storeys, metres a storey, wall (WALLS97), shop on the ground floor)
CHAMP97 = dict(
    # (2026-11-29, the four frames in six pairs, edges on the roofs' own planes: the corner house x -155.4 .. -149.7,
    # y -571.2 .. -564.6, 9.1 m over the lane; its neighbour ends at x -160.35, not -162.0; the ledge runs the whole east
    # face.  The box of 2026-11-28 stood 0.3 - 0.7 m off (x -155.0 .. -149.2, y -571.9 .. -564.2): the notes players
    # pinned on its board before the move stay at their own places, 0.4 m off the wall (the user's choice, 2026-11-29))
    house=(-155.4, -149.7, -571.2, -564.6, 3, 3.05, 0, 1),
    west=(-160.35, -155.5, -571.0, -564.8, 4, 3.0, 1, 0),     # (its ground floor in 1997 not known: no shop front)
    shops=[('챔프2 오락실', 1)],
    # the ledge over the shop fronts: its top over the lane, how far out from the north and the east face (to y -562.5
    # and x -148.2), how far it runs down the east face from the corner (the whole face: read to y -571.5)
    ledge=(2.3, 2.1, 1.5, 6.6),
    # the board for notes by the door on the north face (along it from the north-east corner, m): door, board
    door=(2.2, 3.8), board=(0.5, 1.7, 0.95, 1.85),         # board: from - to along the face, bottom - top over the lane
)
# 연세로11길 open to the walker (2026-11-28, user's request: to walk to 챔프2 오락실): from 연세로's west walk in along
# the lane between its two rows' walls (9 - 12 m apart in the 1997 scans) past the shop to the next house's end, and
# 9길's leg down the shop's east face.  The game draws no carriageway or kerb for the lane; the houses standing in
# these boxes are cut out of them
CHAMP_LANE = [
    [(-167.0, -551.0), (-167.0, -565.4), (-104.5, -565.4), (-104.5, -551.0)],
    [(-150.2, -563.0), (-150.2, -574.0), (-141.6, -574.0), (-141.6, -563.0)],
]
# 명물길 open to the walker (2026-12-05, user's request): from 연세로's east walk in along OSM's two ways of 명물길 (the
# pedestrian one north-east to the fork at (-47.6, -705.7), the residential one on south-east), MYEONGMUL_HALF m either
# side of their lines; the houses standing in that strip are cut out of it (as CHAMP_LANE).  The game draws no
# carriageway or kerb for the street: 연세로's kerb runs on across its mouth (고증 4.10.8 「남은 한계」) and is stepped over
MYEONGMUL_LINES = [
    [(-92.1, -741.7), (-86.6, -741.8), (-50.9, -709.0), (-47.6, -705.7)],
    [(-47.6, -705.7), (-42.1, -712.0), (-9.6, -748.4)],
]
MYEONGMUL_HALF = 5.0
# 연세로11길 house by house (reference/고증/4.10.10_연세로11길.md; 2026-11-29).  The 1997-07-28 scans (26/16 · 27/17 ·
# 27/18 · 27/19 in six pairs): each roof's edges on its own plane (three frames within 0.45 m) and its height over the
# lane's floor (19.7 m over the sea).  The wall towards the lane is the flat roof's edge: the foot is in shade in every
# frame.  Walls (WALLS97): the 서울연구원 roof-top photos of 1995 - 96 where they show the house, else the Kakao
# roadview of 2008-11-12 where the house of 1997 still stood, else none known (a grey or cream wall).  Shops: the
# anthologies' maps (2019 · 2022 그림 지도, 2021 약도) in their order along each row; which house is not known.
#   houses: (x west, x east, y south, y north, storeys, m a storey, wall, front (N S E W), shop front (1; 3: on every
#            face, a corner house; the ground floor is lane97.png's bays, blender/town.py _lane_front), roof
#            (0 bare, 1 a stair head, 2 tiles), shops [(name, floor)]: from the east, or the north)
#   skew:   (x, y of the middle, depth, width, the way from the front in (deg), storeys, m a storey, wall, shop, shops)
#   rows_gone: 연세로's own row houses (ROWS) of one storey that go for a house here: a point in each
LANE97 = dict(
    houses=[
        # the north row, east to west (N7 .. N1)
        (-115.3, -106.0, -553.1, -541.2, 2, 2.7, 2, 'E', 3, 0, []),          # N7: 연세문화사's corner, 5.7 m (the row's
        # front kept at x -106: the scans' roof runs to x -103.3; so N6 ends 2.7 m east of its roof's end)
        (-122.8, -115.4, -552.5, -543.6, 3, 3.2, 3, 'S', 1, 1, [('맬깁슨', 1)]),          # N6: 9.65 m, a stair head; the
        # photos: a smooth pale grey wall, a tall dark strip of glass up its west end's stair
        (-133.95, -123.3, -551.9, -544.8, 3, 3.9, 3, 'S', 1, 0, [('에이프릴', 1)]),        # N5: 11.7 m; pale grey (its top only)
        (-141.6, -134.05, -552.2, -544.95, 3, 3.2, 4, 'S', 1, 0, [('초원미용실', 1)]),     # N4: 9.6 m; white (2008: white tile)
        (-152.1, -142.5, -552.7, -543.5, 4, 3.15, 1, 'S', 1, 1, [('가온누리', 1)]),        # N3: 11.4 - 14 m (roughly); dark
        # brown brick as N2's, a brick stair head at its east end
        (-158.45, -153.4, -553.3, -545.6, 4, 3.5, 1, 'S', 1, 0, [('십이야', 1)]),          # N2's east half: 14.0 m
        (-166.3, -158.55, -553.3, -545.6, 4, 3.05, 1, 'S', 1, 1, []),         # N2's west half: 11.5 - 12.8 m, half a
        # storey under the east half in the photos too; a white hut on its roof's east end.  Dark brown brick
        (-178.5, -167.6, -552.4, -539.5, 4, 3.12, 1, 'S', 1, 0, [('세한문화사', 1)]),      # N1: 12.5 m (its west end not read)
        # the south row, east to west (S6, S5, 9길's leg, 챔프2 오락실 and its neighbour: CHAMP97; S2, S1)
        (-126.75, -121.6, -571.8, -562.2, 2, 3.2, 2, 'N', 1, 0, [('옛티롱', 1)]),         # S6: not read in the scans (dark in all
        # four frames); the photos of 1995 - 96 see N6's wall down to 25 m through it: no roof over 27 m, two storeys or less
        (-136.05, -126.85, -571.8, -562.2, 4, 3.12, 3, 'N', 1, 0, [('우리집', 1)]),        # S5's east part: 12.5 m; grey
        (-138.2, -136.15, -571.8, -562.2, 3, 3.23, 3, 'N', 1, 0, []),         # S5's west part, 9.7 m (pale blue grey in
        (-142.2, -138.25, -571.8, -566.5, 3, 3.23, 3, 'W', 1, 0, []),         # the photos): its north-west corner cut off
        (-167.6, -160.45, -571.4, -564.0, 3, 3.53, 1, 'N', 1, 0, [('YESS', 1)]),         # S2: 10.6 m (the photos: nearer 30.3 than 31.8)
        (-177.7, -167.7, -577.0, -564.5, 5, 2.94, 0, 'N', 1, 0, [('여우사이', 1)]),       # S1: 14.7 m (its west end not read)
    ],
    skew=[
        # S5's corner on 9길's leg cut off from (-142.2, -566.5) to (-138.2, -562.2) (the roadview of 2008 has the same
        # cut corner): the face looks north-west at the junction before 챔프2 오락실.  The 2021 map: 연희식당(1F) ·
        # 장미당구장(2F) here; the photos of 1996 have a slanted board 「…구장」 (not sure) at this corner
        (-139.18, -565.3, 3.0, 5.87, -42.9, 3, 3.22, 3, 1, [('연희식당', 1), ('장미당구장', 2)]),
    ],
    rows_gone=[(-110.5, -546.3)],
    # boards on a house that is not LANE97's own: (x, y, the way it faces (deg), width, name, its middle over the lane)
    # (S7's side on the lane: the maps' corner house; 챔프2 오락실's neighbour: the next name west of it in the maps)
    boards=[(-113.6, -562.26, 90.0, 4.6, '맥스호프', 3.5), (-157.9, -564.66, 90.0, 4.2, '사람들 사이에서', 3.4),
            (-108.3, -735.96, -90.0, 5.0, '체이스컬트', 6.9), (-109.5, -562.26, 90.0, 3.4, '2002 월드컵 오락실', 3.5),
            # (연세로's rows, 2026-12-02: 「boccone」 on the disc house's green band at its third floor's foot, right of the
            # front's middle in 52173; 「락카룸」 over the second floor's glass of the corner house north of 연세로5길,
            # at the south end of its face on 연세로, 52197)
            (-84.75, -690.5, 180.0, 3.6, 'boccone', 6.03), (-104.62, -733.0, 0.0, 3.6, '락카룸', 5.75)],
    # houses that are not LANE97's own whose ground floor is the lane's too: a point in each, the style (blender/town.py
    # house(): 1 a shop front and walls, 2 챔프2 오락실's own front, 3 shop fronts all round)
    fronts=[((-152.5, -568.0), 2), ((-157.9, -568.0), 1), ((-113.4, -568.4), 3)],
    # the town's own boxes down 9길's leg east of it, behind S5 (not read in the scans): no band of blank boards on
    # their ground floor either, the wall and its windows down to the lane (a point in each)
    no_band=[(-134.0, -575.0), (-134.0, -585.0)],
    # a sign standing out from a wall, read in the photos of 1996 (51983 · 51977): (x, y at the wall, the wall's outward
    # way (deg), out, bottom and top over the lane, sign_yonseiro's cell).  N4's west end: blue and yellow, 3.6 m tall
    # (its words not read)
    # (2026-11-29: its words were never read, so the board is not hung: no sign with made-up words)
    vsigns=[],
    # the utility poles: (x, y, m over the lane, the lines' way (deg from east), transformers, arms).  The one before
    # N2 is in the photos of 1995 - 96 (a pale concrete pole, one white arm and insulators at its head, no transformer,
    # its head 11 - 12 m over the lane); the rest where the Kakao roadview of 2008-11-12 has them (the 1997 scans do not
    # settle them: the lane is in shade), their looks 서울연구원 52198's (1996.5)
    poles=[(-168.2, -563.4, 12.5, 0.0, 1, 2), (-147.9, -562.2, 12.5, 10.0, 2, 2), (-141.9, -553.6, 9.5, 0.0, 0, 2),
           (-123.05, -553.2, 12.5, 0.0, 2, 2), (-161.8, -553.9, 11.6, 0.0, 0, 1)],
    spans=[(0, 4), (4, 1), (1, 2), (2, 3)],
    # the lines going on: west along the lane, south down 9길's leg
    tails=[(0, -196.0, -563.6, 12.5), (1, -146.6, -592.0, 12.0)],
    drops=[(1, -149.7, -564.6, 6.4), (2, -142.5, -552.7, 6.0), (3, -123.3, -551.9, 6.2), (3, -121.5, -562.2, 5.4),
           (0, -167.6, -564.0, 6.2), (1, -142.2, -563.4, 6.0), (4, -158.5, -553.3, 6.4)],
    # the awnings over the south row's shop fronts (the scans: a band y -561.0 .. -559.5 from x -138 to -117, 3.6 - 4.6 m
    # over the lane): (x west, x east, y at the wall, y of its edge, m over the lane at the wall, at the edge)
    awnings=[(-138.0, -117.0, -562.2, -559.6, 4.4, 3.6)],
    # a canvas roof on posts over a flat roof: (x west, x east, y south, y north, m over the lane, material).  S5's west
    # part in the photos of 1995 - 96: blue-green, x -140 .. -133 on the lane's side, 30 - 31 m over the sea
    canopies=[(-140.0, -133.5, -566.4, -562.6, 10.9, 'canvas_green')],
)
# 그레이스백화점 별관 and the block behind 연세로's west row south of 연세로5길 (reference/고증/4.10.11; 2026-11-29, a
# player's note at the corner: 「이곳은 빈터가 어색한데 뭐가 있었을까?」).  The game had nothing between 연세로5길 and the
# seven storeys.  The scans of 1997-07-28 (26/16 · 27/18 · 27/19, each roof laid at its own height: the three frames
# agree within 0.7 m) and of 1996-11 · 12 have there:
# - a narrow slab along 연세로5길's south side, 33.6 x 10.2 m, its roof 29.2 m over the walk (three pairs at two
#   points, 29.2 - 29.3; 25.9 - 30.5 where the roof's own things stand), the long side 35° off the east - west line;
#   a dark rectangle on the roof's north-east half.  서울연구원 51976 (1996.5, from
#   그레이스백화점's roof): white tile with pale bands a storey apart, the letters 「그레이스별관」 down its rounded
#   south-west end in blue, a blue hipped metal roof over the far half; 51970 · 52009 (1995.10) the same roof
# - the seven storeys' roof reaching back to x -138 (ROWS: its front part), the corner towards the 별관 cut off
# - at the street corner a lattice of bright bars 7.7 m square, 4 x 4 bays, its top some 2 m over the walk (1.0 -
#   2.4 m: its four corners agree in the three frames on a plane 20.0 m over the sea; surface_z does not settle on
#   an open lattice), round pale dots at its corners; what it was is not known (a pergola is drawn)
#   boxes: (x, y of the middle, depth, width, the way from the front in (deg), storeys, m a storey (10 or more: the
#           roof's top over the sea, the storeys as high as reach it from the box's foot), wall (WALLS97),
#           ground floor (0 the wall and its windows, 1 a shop front on the front, 3 on every face), roof (0 bare,
#           1 a stair head), shops [(name, floor)], a point in each of the town's own boxes that goes for it)
ANNEX97 = dict(
    # the 별관: its front the north-east end towards 연세로 (the roof's corners N (-119.5, -769.5), E (-112.5, -777.5),
    # S (-140.5, -796.5), W (-146.5, -789.0)); eight storeys (the window rows 2.6 m apart on its north-west wall
    # where 26/16 lays it over 20.7 m: 3.6 m a storey), the roof 47.3 m over the sea (29.2 m over the walk at its
    # north-east end; the ground is 1 m lower at the south-west end)
    annex=(-129.75, -783.1, 33.6, 10.2, -145.0, 8, 47.3, 4, 1, 0, [], []),
    # the seven storeys' back part: x -138 .. -118, y -816.5 .. -797, up to the row house's roof (back_of: a point
    # in that house; 0.3 m into it, so that the two walls do not lie in one plane)
    back=(-127.85, -806.75, 20.3, 19.5, 180.0, 7, 0.0, 4, 0, 0, [], []), back_of=(-111.5, -797.0),
    # the blue hipped roof over the 별관's north-east half: from - to along the roof from the front end (m), its
    # rise; the white block on the south-west half (51970: a ladder up it, a tank): from - to, its height
    blue=(0.6, 15.0, 1.3), head=(24.0, 30.0, 2.6),
    # the letters down the south-west end: bottom and top as shares of the wall's height, the board's width
    letters=('그레이스별관', 0.30, 0.86, 1.7),
    # the lattice at the corner: its corners (N, E, S, W), the top over the ground, the bays each way
    lattice=dict(o=[(-113.7, -762.0), (-107.2, -766.2), (-113.0, -771.8), (-119.6, -767.0)], h=2.2, bays=(4, 4)),
)
# Houses off 연세로's rows that a photo or the scans give a shape and a source gives a name (reference/고증/4.10.11;
# 2026-11-29, a player's note at 명물길's mouth: 「미네르바, 고바우 좋아했어요 …」).  boxes as ANNEX97's
# - 형제갈비회관, north-west side of 명물길 at the lane of y -700 (명물1길 2; 한국관광공사: there since 1972).  서울연구원
#   52009 (1995.10, from 그레이스백화점's roof along 명물길): six storeys of pale grey, 「형제갈비회관」 along the top of
#   its south wall, a yellow upright sign 「형제갈비」 on the corner towards 명물길.  The scans of 1997-07-28 (26/16 ·
#   27/17 · 27/18 laid at 41 m over the sea): the roof is OSM's outline of today, 22.6 m over the lane (22.0 - 22.9
#   in three pairs; the town had a three-storey box of 27 x 20 m there).  Two boxes: the bar along the lane to the north (x -62.5 ..
#   -50, y -693.5 .. -664) and the wing along 명물길's side, its short end on the street
# - 미네르바 (명물길 18, upstairs; 서울시's list of old shops, 2019: a coffee house opened in 1975; the 2021 · 2022
#   maps have it in the middle of 명물길's south-east row, the 2021 one 「2F」) over 철대문집 (the 2021 map): the town's box of
#   that lot (OSM's outline, one storey) with two storeys; the lot's roof is not read in the scans (a strip 4 m wide
#   between a roof 13 m high and one 7 m high)
MORE97 = [
    (-56.25, -678.75, 29.5, 12.5, 90.0, 6, 41.3, 3, 1, 1, [('형제갈비회관', 6)], [(-51.87, -679.16)]),     # (its roof
    (-48.7, -686.9, 14.3, 6.6, 143.5, 6, 41.3, 3, 1, 0, [], []),            # 41.3 m over the sea: 3.8 m a storey)
    (-14.76, -700.85, 7.62, 4.3, -47.0, 2, 3.3, 2, 1, 0, [('철대문집', 1), ('미네르바', 2)], [(-14.76, -700.85)]),
]
# upright signs on MORE97's houses: (x, y at the wall, the wall's outward way (deg), out, bottom and top over the
# ground, name).  형제갈비: 52009, yellow with dark letters, from the second floor to the fifth at the east end of
# the south wall (the corner towards 명물길)
MORE97_VSIGNS = [(-50.6, -693.5, -90.0, 0.9, 5.0, 15.5, '형제갈비')]

# 연세로13길: the alley along the rail bank's foot west of the bridge, where 오늘의 책 stood from 1996-12-20 until it shut
# in November 2000 (reference/고증/4.10.12_연세로13길과_오늘의_책.md; 2026-12-02, user's request: the shop where it was
# in 1997, the alley walked).  The shop of the anthologies' maps on 연세로 (ROWS, y -610.5 .. -619.5) shut on 1996-11-06
# when its lease ran out (한국일보 1996-10-29 · 11-19); the co-operative's shop opened in 「연세대 앞 굴다리 첫번째 골목안」
# on the ground floor and in the basement of a house there (한국일보 1997-02-27, 이대학보 1999-05-03).  The Kakao
# roadview of 2010-10-22 (1016149813 .. 820, walked along the alley) and 주간경향's photo of 2010-10 have its navy
# board still over the shut shutter: the west bay of the granite-clad house 「한성」, the fourth house in on the south
# side.
#   houses: the front's two ends (the left one as seen from outside first: `a`, `b`), the depth behind it, storeys and
#           the front (blender/lane13.py: `segs` the ground floor [(from, to, kind[, name])] in metres from a; else as
#           FRONTS; kind 'cottage' an old low house, eave and rise of its roof)
#   open:   what the walker may walk (the houses standing in it are cut out)
#   gone:   a point in each of the town's own boxes that goes without a house of LANE13's on it
#   poles:  as LANE97's
# The July 1997 scans (26/16 · 27/17 · 27/18 · 27/19 in six pairs; 1996-12 26/16 x 26/17 the same houses; 고증 4.10.12):
# the alley from (-107, -519.6) by (-140, -521.5) to (-190, -526.7), 2.7 - 4.6 m between the north row's eaves and the
# south row's fronts, its floor 21.7 m over the sea at the mouth and 22.2 +- 0.3 west of x -120 (the game's ground kept:
# 22.6 at the mouth).  South row, east to west: the corner house on 연세로 (ROWS), a low framed thing and house D behind
# it (not drawn anew), C (three storeys, 11 m), B = 한성 (on the alley, x -142.4 .. -134.1, parapet 17.8 m over the
# alley, a stair head on the roof), A = 상아빌딩 (x -153.75 .. -144.07, set back 4 - 5 m behind a yard where three cars
# stood, 15.4 m, the stair head at its north-east corner 4.4 m over the roof), G in two parts (7.4 and 8.7 m), G's
# west neighbour (6.4 m), H (12 m).  North row: five single-storey houses under hipped roofs of dark tiles against
# the bank's retaining wall, their eaves 2.8 - 3.0 m and ridges 3.3 - 4.2 m over the alley, a low flat roof (N6) at
# the east end.  Which of A and B is 한성: the roadview has 한성 on the alley's line with a pole at its west corner and
# 상아빌딩 set back west of it behind a tiled yard with cars, its glazed stair at the east end of its front.
_G13 = dict(wall='yro_granite', glass='glass_blue', frame='frame_dark', side_wall='yro_brick_red')
_B13 = dict(wall='yro_brick_red', frame='frame_dark', par=0.5)
_C13 = dict(kind='cottage', wall='plaster_white', roof='roof_slate', eave=2.7, rise=1.0)
LANE13 = dict(
    houses=[
        # ---- the south row, east to west (the front's east end first)
        dict(name='C', a=(-123.2, -522.6), b=(-133.0, -523.4), depth=12.6, lv=3,
             spec=dict(_B13, top=11.1, wall='yro_brick_brown', win=('punch', 3, 1.5, 1.3),
                       segs=[(0.0, 3.4, 'wall'), (3.4, 5.6, 'gate'), (5.6, 9.83, 'wall')],
                       # (a low canopy over its west 6 m: out 1.4 m, its edge 2.2 m over the alley (the scans: 24.2 m
                       # over the sea, a bright strip along it), its foot on the wall not read (2.2 - 3.5 m); colour not known)
                       canopy=(3.9, 9.83, 1.4, 2.2, 2.9, 'canvas_cream'))),
        # 한성: granite on the front, brick on the sides, a band of blue glass a floor (the roadview of 2010); the door
        # with the house's name at the east end, then a pier, then 오늘의 책's bay.  (The pink board 「MIDDY」 that stood
        # out from that pier on 1996-11-19 (MBC), a month before the shop opened, is not hung: the house's only shop
        # floors are this ground floor and the basement (the building register: flats from the first floor up), so
        # it was the bar that had them before the bookshop; no board on the pier under 3.3 m in KBS 1997-03-04.)  Its board (KBS 뉴스 9 1997-03-04, the shop open and the board lit: the same words as in
        # 2010) is not over the bay's door: from 0.7 m west of the opening's east end to 0.16 m onto the west pier,
        # 3.66 m x 1.21 m (the ends read against the opening's along the frame, the board's 0.2 m off the wall allowed for)
        dict(name='한성', a=(-134.1, -523.3), b=(-142.4, -523.75), depth=6.7, lv=5,
             spec=dict(_G13, top=17.8, win=('band', 1.7, 1.0, 0, 0.5), head=(0.56, 0.22),
                       segs=[(0.0, 0.35, 'wall'), (0.35, 3.05, 'door', '한성'), (3.05, 3.5, 'wall'), (3.5, 7.95, 'onul', (4.33, 7.99)),
                             (7.95, 8.31, 'wall')])),
        # 상아빌딩: the glazed stair at the east end of its front rising over the roof (the scans' stair head), its door
        # under it, striped shutters west of it (the roadview of 2010)
        dict(name='상아빌딩', a=(-144.07, -527.68), b=(-153.75, -527.72), depth=11.15, lv=5,
             spec=dict(_G13, top=15.7, win=('band', 1.6, 0.95, 0, 0.5), drum=('N', 1.4, 4.4), head=False,
                       segs=[(0.0, 0.2, 'wall'), (0.2, 3.0, 'door', '상아빌딩'), (3.0, 9.68, 'shutter')])),
        dict(name='G1', a=(-154.6, -525.0), b=(-161.4, -525.2), depth=7.5, lv=2,
             spec=dict(_B13, top=7.4, win=('punch', 2, 1.6, 1.3), head=False,
                       segs=[(0.0, 2.2, 'wall'), (2.2, 4.4, 'gate'), (4.4, 6.8, 'wall')])),
        dict(name='G2', a=(-161.6, -525.6), b=(-167.6, -526.3), depth=6.5, lv=3,
             spec=dict(_B13, top=8.7, win=('punch', 2, 1.4, 1.2), head=False,
                       segs=[(0.0, 3.6, 'wall'), (3.6, 5.8, 'gate'), (5.8, 6.04, 'wall')])),
        dict(name='Gw', a=(-168.2, -527.3), b=(-177.8, -527.8), depth=6.5, lv=2,
             spec=dict(_B13, top=6.4, wall='yro_brick_brown', win=('punch', 3, 1.4, 1.2), head=False,
                       segs=[(0.0, 3.8, 'wall'), (3.8, 6.0, 'gate'), (6.0, 9.61, 'wall')])),
        dict(name='H', a=(-183.2, -529.2), b=(-193.4, -529.4), depth=10.5, lv=4,
             spec=dict(_B13, top=12.1, win=('punch', 3, 1.5, 1.3),
                       segs=[(0.0, 4.0, 'wall'), (4.0, 6.2, 'gate'), (6.2, 10.2, 'wall')])),
        # ---- the north row, east to west (the front's west end first: they look south over the alley)
        # N6, across the alley from 오늘의 책 (reference/고증/4.10.12 「맞은편 집」): not a flat slab but one low slope leaning on
        # the bank's curved retaining wall, darker than the neighbours' tiles in the scans of 1996 - 1999 (eave y -519.1,
        # 25.0 m over the sea; the back 26.1 m, 5.4 m in at the west end and 3 m at the east); its front 1.2 m behind
        # N5's.  The front as in the roadview of 2010-10-22 (1016149815 · 1016149816: whitewashed plaster, four small
        # windows high under the eave, the door at the east end up a step; a print shop then, its use in 1997 not known)
        dict(name='N6', a=(-144.5, -518.8), b=(-133.7, -518.8), depth=4.2, lv=1,
             spec=dict(_C13, eave=2.9, rise=1.1, lean=True, deep=(5.4, 3.0), out=0.3, roof='roof_tile_dark', gutter=False,
                       frame='frame_white',
                       front=[(0.75, 1.9, 'win', 1.95, 2.6), (3.1, 4.05, 'win', 2.0, 2.55), (5.6, 6.6, 'win', 2.0, 2.55),
                              (7.4, 8.3, 'win', 2.0, 2.55), (9.55, 10.45, 'door', 0.3, 2.3)])),
        dict(name='N5', a=(-153.3, -520.55), b=(-145.2, -520.4), depth=5.3, lv=1, spec=dict(_C13)),
        dict(name='N4', a=(-159.3, -520.7), b=(-153.7, -520.6), depth=5.2, lv=1, spec=dict(_C13, rise=0.9)),
        dict(name='N3', a=(-168.8, -521.3), b=(-159.7, -521.2), depth=5.5, lv=1, spec=dict(_C13, rise=1.1)),
        dict(name='N25', a=(-178.3, -522.5), b=(-169.2, -522.4), depth=5.5, lv=1, spec=dict(_C13, rise=0.9)),
        dict(name='N2', a=(-184.5, -523.2), b=(-178.7, -523.1), depth=6.0, lv=1, spec=dict(_C13, rise=0.8)),
        dict(name='N1', a=(-195.1, -523.9), b=(-184.9, -523.8), depth=6.8, lv=1, spec=dict(_C13, rise=1.3)),
        # ---- D, behind the low framed thing at the alley's mouth and the corner house E (the scans: its roof 12.1 m
        # over the alley, a band 2 m higher along its west edge not drawn).  Last, so that no house before it moves
        dict(name='D', a=(-113.1, -528.0), b=(-123.0, -528.0), depth=9.8, lv=4,
             spec=dict(_B13, top=12.1, win=('punch', 3, 1.5, 1.3), head=False, segs=[(0.0, 9.9, 'wall')])),
        # ---- 한성's two-storey part behind it, 2 m south across a gap not read (the scans: parapet 28.9 m over the sea,
        # 7.9 m over its block's foot; a raised slab 1.8 m over the parapet at its north-west with a round tank on it)
        dict(name='B2', a=(-132.5, -532.55), b=(-143.2, -532.55), depth=6.25, lv=2,
             spec=dict(_B13, top=7.9, win=('punch', 3, 1.4, 1.2), head=(0.32, -0.19), tank='paint_blue',
                       segs=[(0.0, 10.7, 'wall')])),
    ],
    # from 연세로's west walk in to G's west end: the north row's eaves, the south row's fronts and 상아빌딩's yard
    open=[[(-104.0, -517.4), (-110.0, -517.9), (-115.0, -518.4), (-120.0, -518.3), (-125.0, -517.9), (-130.0, -518.1),
           (-133.4, -518.4), (-144.7, -518.5), (-144.9, -520.1), (-153.5, -520.3), (-159.5, -520.5), (-169.0, -521.1), (-172.0, -521.6),
           (-172.0, -527.2), (-168.2, -527.2), (-167.6, -526.2), (-161.5, -525.5), (-161.4, -525.1), (-154.5, -524.9),
           (-154.3, -527.6), (-144.0, -527.6), (-143.9, -523.8), (-134.0, -523.2), (-123.0, -522.5), (-121.0, -521.2),
           (-113.0, -521.4), (-104.0, -521.5)]],
    # the ground round it (2026-12-18, user's request: to walk about near the shop): the alley on to its last houses read
    # in the scans (N1 · H, x -196), the open ground between the houses of the block down to 연세로11길, and that lane west
    # to the same end, so that the two lanes meet behind H.  Every house is cut out, and the slots too narrow to walk
    # (under NARROW m).  What stood in the yards in 1997 is not known (고증 4.10.12)
    near=[(-200.0, -524.2), (-172.0, -521.6), (-144.0, -523.0), (-125.0, -520.0), (-109.0, -520.0),
          (-109.0, -556.0), (-167.0, -564.2), (-200.0, -564.2)],
    NARROW=0.8,
    # the town's own boxes along the alley that go (a point in each): the north row's two-storey boxes, the south row's
    gone=[(-143.7, -515.39), (-152.35, -516.44), (-161.7, -516.82), (-168.19, -517.33), (-176.66, -518.59),
          (-184.42, -519.26), (-191.85, -519.87), (-129.8, -528.54), (-139.51, -527.16), (-150.98, -532.19),
          (-162.76, -529.21), (-176.14, -529.93), (-187.42, -534.51)],
    # the pole at 한성's west corner (the roadview of 2010-10; the scans' alley is in shade there) and the one the scans
    # have a head of before G (three pairs of 27/17 · 27/18 · 27/19 at 10 m over the alley; 26/16's pairs do not agree)
    poles=[(-142.9, -523.0, 11.5, 5.0, 1, 2), (-167.0, -524.4, 10.2, 5.0, 1, 2)],
    spans=[(0, 1)],
    tails=[(0, -109.0, -520.7, 11.0), (1, -196.0, -526.6, 10.5)],
    drops=[(0, -140.0, -523.6, 6.0), (0, -146.0, -527.7, 6.2), (1, -165.0, -526.0, 5.2)],
)


def lane13_houses():
    """LANE13's houses as blocks' places: [{box: (x, y of the middle, depth, width, the way from the front in (rad)),
    lv, spec, name}] (tools/sinchon_rotary.py lane13 makes the blocks, blender/lane13.py finds them by the middle)"""
    import math
    out = []
    for h in LANE13['houses']:
        (ax, ay), (bx, by) = h['a'], h['b']
        w = math.hypot(bx - ax, by - ay)
        tx, ty = (bx - ax) / w, (by - ay) / w
        ix, iy = -ty, tx                                      # (inwards: the outside is on the right going a -> b)
        d = h['depth']
        out.append(dict(box=(round((ax + bx) / 2 + ix * d / 2, 2), round((ay + by) / 2 + iy * d / 2, 2), round(d, 2), round(w, 2),
                             round(math.atan2(iy, ix), 4)), lv=h['lv'], spec=h['spec'], name=h.get('name')))
    return out

# sign_yro97's cells of the house itself (not shop boards): the roof's letters, the coloured glass of the wide windows;
# 챔프2 오락실's board for notes: three cells one over the other (54, 58, 62: 512 x 384)
DOK_CELLS = dict(roof=52, glass=53)
MEMO_CELLS = (54, 58, 62)

# sign_yro97.png's cells, 4 across: (name as painted, background, letters)
SIGNS = [
    ('연세식품', (250, 248, 236), (190, 30, 30)), ('사 진 관', (20, 60, 150), (255, 255, 255)),
    # (cell 2 was 알서림's, shut in 1995 and on no house: 부성한의원, 52173 · 52009 at 1600 px, white with dark letters)
    ('부성한의원', (250, 250, 248), (26, 26, 30)), ('식 품 점', (252, 250, 240), (30, 100, 60)),
    ('새마을금고', (30, 110, 60), (255, 255, 255)), ('오 락 실', (20, 20, 24), (255, 90, 70)),
    ('아마데우스', (60, 30, 80), (250, 226, 150)), ('초원분식', (240, 120, 40), (255, 255, 255)),
    ('웬디스버거', (200, 30, 36), (255, 240, 200)), ('레벤호프', (110, 50, 20), (255, 222, 130)),
    ('아트박스', (250, 250, 246), (220, 40, 60)), ('비 잔 틴', (70, 40, 26), (240, 214, 160)),
    ('태림레코드', (24, 24, 30), (250, 220, 90)), ('프리타임', (252, 240, 210), (30, 70, 150)),
    ('영 당구장', (20, 70, 40), (255, 255, 255)), ('베를린호프', (130, 30, 24), (255, 226, 120)),
    ('복지다방', (120, 70, 36), (255, 240, 200)), ('동화은행', (30, 60, 150), (255, 255, 255)),
    ('독수리문구', (250, 210, 40), (30, 40, 120)), ('시골분식', (230, 96, 34), (255, 255, 255)),
    ('이태리분식', (252, 250, 240), (200, 40, 30)), ('연세문화사', (30, 60, 140), (255, 255, 255)),
    # (cells 22 · 23 were 연희식당 · 장미당구장, which went to the lane's own atlas: the two arcades of 1997-09)
    ('신촌 오락실', (250, 250, 250), (212, 40, 84)), ('청소년 오락실', (188, 30, 46), (255, 255, 255)),
    ('쟈 뎅', (60, 36, 24), (240, 210, 150)), ('Y 오락실', (20, 20, 24), (120, 230, 255)),
    ('상아탑분식', (250, 246, 230), (200, 40, 30)), ('다 방', (110, 60, 30), (255, 236, 190)),
    ('당 구 장', (20, 70, 40), (255, 255, 255)), ('안경 · 콘택트', (38, 84, 178), (255, 255, 255)),
    ('기 원', (250, 250, 244), (20, 20, 20)), ('향음악사', (60, 20, 100), (255, 230, 120)),
    ('신촌반점', (180, 24, 24), (255, 220, 90)), ('가든당구장', (30, 100, 60), (255, 255, 230)),
    ('진 미 락', (190, 30, 30), (255, 226, 120)), ('천 지 문', (30, 30, 36), (240, 200, 90)),
    ('오비넬라', (252, 240, 200), (150, 60, 20)), ('뚱보분식', (250, 220, 60), (200, 40, 30)),
    ('빌 보 드', (24, 30, 80), (255, 255, 255)), ('파 블 로', (250, 246, 236), (90, 40, 110)),
    ('약 국', (252, 252, 250), (30, 130, 70)), ('연세만화랑', (255, 236, 120), (30, 60, 150)),
    ('하이클라스', (30, 40, 100), (255, 240, 180)), ('국 민 은 행', (250, 250, 246), (90, 70, 50)),
    ('쌍쌍호프', (120, 30, 20), (255, 220, 120)), ('스페인하우스', (160, 30, 30), (255, 236, 170)),
    ('초 원 각', (190, 30, 30), (255, 226, 120)), ('독수리약국', (252, 252, 250), (30, 130, 70)),
    ('독수리만화방', (250, 226, 90), (40, 40, 110)), ('챔프2 오락실', (24, 24, 30), (255, 214, 40)),
]
# the name in a shop's entry -> its cell
CELL = {'연세식품': 0, '사진관': 1, '부성한의원': 2, '식품점': 3, '새마을금고': 4, '오락실': 5, '아마데우스': 6, '초원분식': 7,
        '웬디스버거': 8, '레벤호프': 9, '아트박스': 10, '비잔틴': 11, '태림레코드': 12, '프리타임': 13, '영당구장': 14,
        '베를린호프': 15, '복지다방': 16, '동화은행': 17, '독수리문구': 18, '시골분식': 19, '이태리분식': 20, '연세문화사': 21,
        '신촌 오락실': 22, '청소년 오락실': 23, '쟈뎅': 24, 'Y오락실': 25, '상아탑분식': 26, '상아탑다방': 27, '상아탑당구장': 28,
        '안경 · 콘택트': 29, '기원': 30, '향음악사': 31, '신촌반점': 32, '가든당구장': 33, '진미락': 34, '천지문': 35,
        '오비넬라': 36, '뚱보분식': 37, '빌보드': 38, '파블로': 39, '약국': 40, '연세만화랑': 41, '하이클라스': 42,
        '국민은행': 43, '쌍쌍호프': 44, '스페인하우스': 45, '초원각': 46, '독수리약국': 47, '독수리만화방': 48,
        '챔프2 오락실': 49}
COLS, CELLS = 4, 68          # the atlas: 4 x 17 cells of 512 x 128 (2048 x 2176); SIGNS from cell 0, DOK_CELLS apart
ROWS_ATLAS = CELLS // COLS   # (blender/town.py SIGN_ROWS: the same)
# a cell left free between DOK_CELLS and MEMO_CELLS: cell -> (name as painted, background, letters).  The corner house
# south of 연세로11길's mouth, its board upstairs on 연세로 (the 2019 · 2022 maps)
SIGNS_AT = {61: ('독수리당구장', (30, 90, 50), (255, 255, 236)), 50: ('연우당구장', (250, 250, 246), (200, 36, 36))}
CELL.update({'독수리당구장': 61, '연우당구장': 50})
# 명물길 (MORE97): 형제갈비회관's letters along the top of its south wall (서울연구원 52009: red and green on the pale
# wall), 미네르바 upstairs and 철대문집 under it (the 2021 map: 「철대문집 / 미네르바(2F)」; the boards' colours made up)
SIGNS_AT.update({51: ('형제갈비회관', (226, 224, 216), (196, 40, 36)), 55: ('미네르바', (60, 36, 24), (240, 214, 160)),
                 56: ('철대문집', (40, 44, 48), (240, 236, 220))})
CELL.update({'형제갈비회관': 51, '미네르바': 55, '철대문집': 56})
# letters on a house's own wall, not a shop's board: (side, a y in the house, cell's name, the slab they stand over
# (blender/yrofront.py levels), metres over it to their middle, height).  일심약국: the green letters along the wall
# under the set-back top floor (51979 at 1600 px, May 1996; the roadview of 2009 has them still)
SIGNS_AT.update({57: ('일 심 약 국', (150, 150, 147), (34, 104, 76))})
CELL.update({'일심약국 벽': 57})
FRONT_BOARDS = [(1, -525.0, '일심약국 벽', 4, 0.5, 0.95)]
# the boards of the houses north of 명물길 (52173 · 52009) and of 52197's corner
SIGNS_AT.update({59: ('김안과의원 콘택트렌즈', (24, 40, 128), (255, 255, 255)), 60: ('M 비디오 감상실', (22, 58, 44), (255, 255, 255)),
                 63: ('CYBER', (250, 250, 250), (30, 64, 170))})
CELL.update({'김안과의원': 59, 'M 비디오 감상실': 60, 'CYBER': 63})
# the 17th row (2026-12-03): 요시노야 on 오늘의 책's old house (ROWS).  The colours are the chain's own orange and brown,
# not read off a photo of the shop
SIGNS_AT.update({64: ('요시노야', (238, 120, 20), (60, 30, 16))})
CELL.update({'요시노야': 64})
# boards on a house's side-street face (SIDE_BOARDS), read in the 1996 photos (2026-12-04).  Their cells are drawn at
# the board's own proportions and squeezed into the 4 : 1 cell (tools/make_textures.py yro97_signs SIDE_CELLS)
# - 로타리기원: the navy board with white letters on the south face of the white five of INDIS, in the band over the
#   fourth floor's windows (「바둑」 on their glass) and under the fifth's, from 0.15 m to 4.0 m in from the street end,
#   0.55 m high (서울연구원 51992, 1996.5, and 52006, 1996.8: the same board in both)
# - 노래연습장: the navy box sign with a pale gabled rim over the ground floor of the red brick house north of
#   연세로2길, on its south face from 2.1 m to 7.2 m in from the street end, 2.05 - 3.3 m over the walk under its peak
#   (51992 at 1600 px, its camera in reference/고증/4.10.8.1 「홍익문고 북쪽 집」)
# - 모심만화: under 로타리기원 on the white five, in the band over the third floor's windows (「모심 만화 소설」 on their
#   glass), a pale board with 「모심」 in navy and 「만화」 in red, as wide, 0.6 m high (51992 · 52006)
# (the atlas is full with these: cells 0 - 67)
SIGNS_AT.update({65: ('로타리기원', (26, 40, 100), (250, 250, 248)), 66: ('노래연습장', (28, 40, 104), (250, 250, 248)),
                 67: ('모심만화', (234, 234, 230), (28, 44, 120))})
CELL.update({'로타리기원': 65, '노래연습장': 66, '모심만화': 67})
# ((x, y) a point in the house, the cell's name, the slab it stands by (blender/yrofront.py levels), m from it to the
# board's middle, height, width, m in from the street end to its middle): on the house's south face, standing off it
SIDE_BOARDS = [((-112.0, -880.0), '로타리기원', 4, -0.15, 0.55, 3.85, 2.08),
               ((-112.0, -880.0), '모심만화', 3, -0.15, 0.6, 3.9, 2.15),
               ((-81.0, -880.0), '노래연습장', 1, -1.0, 1.2, 5.1, 4.65)]
# a second 기원, upstairs in 쟈뎅's house (MBC 1997-09-02; the maps' 기원 is 오늘의 책's house's): the same board, no
# upright sign of its own (VS_NONE)
CELL['기원 '] = CELL['기원']
VS_NONE = {'기원 ', '안경 · 콘택트', '부성한의원', '요시노야'}   # (the optician's own upright: 「안경」, VS_HOUSE; 부성한의원's
# white upright (52009) would take the corner house's one drawn sign from 51979's 「안과」: not hung; 요시노야: no photo)
# 연세로11길's own boards (lane97.png's top half, 2 x 8 cells of 512 x 128; tools/make_textures.py lane97_tex): the
# names the anthologies' maps have along the lane (2019 · 2022 그림 지도, 2021 약도), (name as painted, background,
# letters, kind: 0 plain, 1 a rim in the ground's colour, 2 letters with a dark edge).  Colours and lettering made up
LANE_SIGNS = [
    ('맬 깁 슨', (24, 24, 30), (240, 240, 236), 0), ('에이프릴', (250, 236, 240), (200, 50, 110), 2),
    ('초원미용실', (252, 252, 248), (30, 120, 80), 0), ('가온누리', (70, 44, 30), (240, 216, 160), 1),
    ('십 이 야', (30, 30, 60), (250, 226, 120), 0), ('세한문화사', (36, 70, 150), (255, 255, 255), 0),
    ('맥스호프', (140, 40, 20), (255, 226, 130), 2), ('옛 티 롱', (60, 34, 70), (244, 226, 190), 1),
    ('우 리 집', (250, 244, 224), (120, 50, 20), 0), ('연희식당', (252, 252, 248), (190, 30, 30), 0),
    ('장미당구장', (150, 24, 60), (255, 236, 200), 0), ('사람들 사이에서', (40, 90, 60), (245, 240, 220), 1),
    ('YESS', (250, 214, 40), (30, 30, 30), 2), ('여우사이', (246, 240, 226), (200, 80, 30), 0),
    # (not the lane's: 연세로's corner house north of 연세로5길, the red board on its south face in 52106 at 1600 px,
    # 「CYBER」 under it; 52197 has 「CYBER」 on that corner)
    ('체이스컬트', (150, 30, 36), (255, 255, 255), 0),
    # (the corner house south of the lane's mouth, its face on the lane: MBC 1997-09-02)
    ('2002 월드컵 오락실', (250, 250, 252), (30, 60, 160), 0),
]
# two cells in the strip under the bays (lane97.png y 1920 - 2048: cells 30 · 31 of 512 x 128), boards of 연세로's rows
# read in the 1600 px copies of 2026-12-02: the green band of the disc house north of the street at y -700 (52173 ·
# 51970 · 51976: 「boccone」 with a round mark for its first o, 「pizza & cappuccino」 beside it), and the second floor of
# the corner house north of 연세로5길 (52197: 「Locker Room」 under a rainbow arch, 「락카룸」 on a white panel by it)
LANE_SIGNS_AT = {30: ('boccone', (34, 92, 62), (246, 240, 222), 0), 31: ('락카룸', (250, 250, 248), (30, 50, 120), 0)}
LANE_CELL = {'boccone': 30, '락카룸': 31,
             '맬깁슨': 0, '에이프릴': 1, '초원미용실': 2, '가온누리': 3, '십이야': 4, '세한문화사': 5, '맥스호프': 6,
             '옛티롱': 7, '우리집': 8, '연희식당': 9, '장미당구장': 10, '사람들 사이에서': 11, 'YESS': 12, '여우사이': 13,
             '체이스컬트': 14, '2002 월드컵 오락실': 15}

# 연세로's wall signs, the boards standing out from the shops' walls up the floors (tools/sinchon_rotary.py
# yro_wall_signs, blender/town.py yro_signs; reference/고증/4.10.2 「세로 간판」).  sign_yonseiro.png: VS_COLS x VS_ROWS
# cells of 2048 / VS_COLS x 468 px over the banner's strip (tools/make_textures.py yro_signs), (words stacked down,
# background, letters, small words over them).  Every sign carries a name a source has (2026-11-29, user: no more of
# the repeated 기원 · 당구장 · 노래방 · 다방 that stood for 「a kind of business」); a drawn sign that gets none is
# not hung.  Which sign hangs where:
# - VS_UP: a shop the maps put upstairs (ROWS, floor 2 or 3; DOK97's street house; VS_HOUSE) has the first signs of its
#   own house
# - VS_OWN: the seven storeys of white tile on the west, its signs where the 1600 px copies of 52106 · 52006 show them
#   (their own boards in place of the drawn ones; reference/고증/4.10.2 「세로 간판」)
# - VS_RUN: the rest of what the 1996 photos read (51979 · 52106: the two rows from the junction north), on the free
#   signs of that side south of y_from, north to south in the photos' order (the houses themselves are not read)
# - VS_SHOP: the signs still free on a house whose shops the maps name carry those names, the house's own (the
#   board's colours are its name board's, SIGNS; that the shop had an upright sign too is 51979 · 52106's 「nearly
#   every shop has one」, not read house by house)
VSIGNS = [
    # west, 51979 · 52106
    ('비디오방', (196, 30, 36), (255, 255, 255), '독수리'), ('포켓당구장', (244, 240, 236), (200, 30, 36), 'TJ'),
    ('당구장', (248, 248, 246), (206, 30, 30), 'Y'), ('비디오방', (248, 196, 40), (196, 30, 30), '연세'),
    ('비디오감상', (204, 184, 112), (150, 40, 30), '연세'), ('VIVA', (196, 30, 44), (255, 255, 255), None),
    ('PISA', (248, 248, 250), (30, 60, 150), 'coffee'), ('오원당구클럽', (30, 50, 130), (255, 255, 255), '포켓전용'),
    ('게임프라자', (28, 118, 70), (255, 255, 255), None), ('제니스', (28, 58, 140), (255, 255, 255), None),
    ('하이크라스', (24, 60, 150), (250, 236, 190), '디스코'), ('현대해상화재', (26, 36, 60), (255, 255, 255), None),
    ('신영증권', (30, 58, 44), (255, 255, 255), None),
    # east, 51979 · 52106 (1600 px, 2026-11-29: 스크린 over 비디오 감상실; 안재훈 성형외과, read 서영외과 at 900 px)
    ('여인숙', (250, 250, 250), (30, 60, 150), None), ('비디오감상실', (250, 250, 248), (30, 40, 90), '스크린'),
    ('M비디오', (196, 28, 36), (255, 255, 255), None), ('허리우드', (28, 118, 70), (255, 255, 255), '비디오'),
    ('성형외과', (186, 30, 30), (255, 255, 255), '안재훈'), ('이발관', (36, 44, 100), (236, 200, 110), None),
    ('탁구', (250, 250, 248), (206, 30, 30), '복지'),
    # upstairs in the maps (their boards' colours in SIGNS)
    ('영당구장', (20, 20, 24), (255, 200, 60), None), ('복지다방', (240, 228, 196), (110, 50, 20), None),
    ('장미당구장', (196, 30, 60), (255, 255, 255), None), ('다방', (240, 228, 196), (110, 50, 20), '상아탑'),
    ('당구장', (30, 100, 60), (255, 255, 230), '상아탑'), ('가든당구장', (30, 100, 60), (255, 255, 230), None),
    ('연세만화랑', (255, 236, 120), (30, 60, 150), None), ('독수리만화방', (250, 226, 90), (40, 40, 110), None),
    # (28 · 29 · 31 were the 「any」 signs 당구장 · 다방 · 노래방: gone 2026-11-29.  In their cells:)
    # 52006 · 51992 (1600 px): the red upright 「로타리기원」 with a white rim at the south end of the white five's front
    # (VS_OWN); 52106: the black 「SALON 도연」 under 이발관 on the east.  (Cell 28 was 51979's 「노래…」 under the green
    # 하이크라스 till 2026-12-04, hung here by the photo's order: that sign is on a house near y -675, see VS_RUN)
    ('로타리기원', (176, 34, 42), (255, 255, 255), None), ('도연', (24, 24, 26), (244, 244, 240), 'SALON'),
    ('기원', (250, 250, 244), (20, 20, 20), None), ('독수리당구장', (30, 90, 50), (255, 255, 236), None),
    # the seven storeys (52106, 1600 px)
    ('동양생명', (206, 34, 40), (255, 255, 255), None), ('개런티', (246, 246, 240), (30, 40, 110), 'NIGHT CLUB'),
    # east, 51979 (1600 px): between M 비디오 and 허리우드 비디오 (the eye clinic's name: 김성 and a third syllable not read)
    ('안과', (24, 34, 70), (214, 40, 36), None), ('동화은행', (30, 60, 150), (255, 255, 255), None),
    # west, 52106 (1600 px, 2026-12-02): the navy upright beside DUNKIN' DONUTS, 「연세」 in a pale box over yellow letters
    ('남여헬스크럽', (22, 30, 62), (240, 214, 60), '연세'),
]
VS_COLS, VS_ROWS = 24, 4
VS_LASPIGA = 82                                # (La Spiga's cell, the last: appended after VS_MORE's)
VS_UP = {'영당구장': 20, '복지다방': 21, '장미당구장': 22, '상아탑다방': 23, '상아탑당구장': 24, '가든당구장': 25,
         '연세만화랑': 26, '독수리만화방': 27, '기원': 30, '독수리당구장': 31}
# names on a house's upright signs that have no board of their own on its wall: (side, y north, y south, names).
# 복지당구장: the 2022 map beside 복지다방; the house has two storeys, so the two shops' boards would share one wall
VS_HOUSE = [(1, -798.5, -808.6, [('복지당구장', (250, 250, 246), (30, 60, 150))]),
            # 일심약국 (51979, 1600 px: the navy upright 「…심약…」 under the coffee cup's sign on the house whose parapet
            # carries the green letters 「일 심 약 국」; the roadview of 2009 has the same house and letters)
            (1, -520.0, -531.0, [('일심약국', (26, 40, 96), (255, 255, 255))]),
            # DUNKIN' DONUTS (52106, 1600 px: a white upright with red letters turned down the board, in the west row
            # north of the seven storeys); the roadview of 2009 has the shop in the cream-tiled five (y -669 .. -680.6):
            # hung there.  52106 has the navy 「연세 남여 헬스크럽」 just north of it and both just south of 재유빌딩's
            # column (VS_OWN): the gym's on the five's north sign, DUNKIN' on its south one (2026-12-04; cell 36 is the
            # gym's own, not a new one: bg None)
            (-1, -669.0, -680.6, [('남여헬스크럽', None, None), ("DUNKIN' DONUTS", (250, 250, 248), (214, 50, 60))]),
            # the optician's yellow board standing out of the red brick house south of 오늘의 책's old house (MBC 1996-11-19)
            (-1, -620.0, -631.0, [('안경', (244, 214, 64), (200, 44, 34))])]
# (side, y north, y south, cells): M 비디오 on the brick house north of 명물길, 안과 · 동화은행 on the corner house
# (51979's order from the north: 여인숙 · 스크린 비디오 감상실 · M 비디오 · 안과 · 동화은행 · 허리우드 비디오; 52173 ·
# 52009 have the three names on those two houses' walls)
# (M 비디오 감상실 · 김안과의원 are those houses' shops upstairs in ROWS and 동화은행 the corner's: no pin is needed)
# West (2026-12-04): 51979's yellow 「연세 비디오 감상」 stands on a red brick wall north of the eight storeys (VS_OWN),
# about y -627 by the photo's spacing from PISA; the one red brick front on that stretch in 1996 is the house of
# y -620 .. -631 (MBC 1996-11-19)
VS_PIN = [(-1, -620.0, -631.0, [4])]
# (side, y north, y south of the house; then its boards: y along the front, foot and top as shares of the front's height
# over the walk, cell).  The seven storeys in 52106 (1600 px; its front from the north end leftwards, 7 px a metre along
# it at the top, 661 - 690 px from the walk to the roof): 디스코 하이크라스 from the roof down and the night club 개런티
# under it at the north corner, 현대해상화재 · 동양생명 · 신영증권 one over the other some 8 m south of it (± 3 m); 52006
# has the same three edge-on at that corner
# (2026-11-29: the house's north end is y -777, the scans' roof; the boards moved with the corner)
VS_OWN = [(-1, -777.0, -816.5, [(-777.9, 0.64, 0.99, 10), (-777.9, 0.31, 0.58, 33),
                                (-785.0, 0.68, 0.86, 11), (-785.0, 0.49, 0.66, 32), (-785.0, 0.31, 0.46, 12)])]
# The white five of INDIS (2026-12-04, 52006 · 51992): the red 「로타리기원」 0.3 m in from its south corner, from the
# fourth floor's sill to just over the board on the south face (2.4 m), standing out 0.85 m.  Its range takes only the
# drawn sign at the house's south end (the one at its north end keeps 51979's run)
VS_OWN.append((-1, -879.0, -883.5, [(-882.5, 0.723, 0.897, 28)]))
# 51979 · 52106 (1600 px, 2026-12-04), the west row north of 연세로7길 in three columns of uprights, south to north
# (reference/고증/4.10.2 「세로 간판」 「두 장에서 비교한 서쪽 간판」):
# - the eight storeys of grey stone (y -634.5 .. -645.5, 30.3 m over the walk in the 1997 scans): 52106 has its south
#   face 5.5 m over 재유빌딩's roof, 「PISA」 on its roof and the column PISA coffee · a horse's Modern Pub Bar · GAME ·
#   VIVA BAR · ITALIAN RESTAURANT La Spiga 라스피가 3F · a yellow cafe's down its front at the south end; 51979 the
#   same column by the frame's left edge.  Hung: PISA · VIVA · La Spiga, just north of the stair's slit (FRONTS)
# - 재유빌딩, the grey seven south of it (24.7 m): 포켓전용 오원당구클럽 6F at the top, 五園 5F, 게임프라자, 제니스 HOF,
#   a 「… Live Club」, a green 하이크라스 and 「노래…」 down to the second floor.  Hung: 오원당구클럽 · 게임프라자 · 제니스,
#   off its glazed drum's face at the south end (the drum stands 1.9 m out of the front: north of it the boards would be
#   behind it seen from the south, where both photos have them in the clear)
# Heights over the walk off 51979 by its camera (cam 4.10.2 「51979를 1997년 땅에서 다시 풂」, near its horizon so
# hardly hanging on the depth), as shares of 3 m a storey (blender/town.py's signs stand on that) that give them.  A
# board's fifth value: m it stands off before the wall
VS_OWN.append((-1, -639.5, -645.5, [(-642.6, 0.979, 1.175, 6), (-642.6, 0.600, 0.717, 5), (-642.6, 0.488, 0.600, VS_LASPIGA)]))
VS_OWN.append((-1, -652.0, -659.6, [(-657.7, 0.995, 1.148, 7, 1.9), (-657.7, 0.710, 0.814, 8, 1.9), (-657.7, 0.562, 0.705, 9, 1.9)]))
# 태림레코드's house (2026-12-13, 52106 · 52006 at 1600 px): the red 「안재훈 성형외과」 and the navy 「이발관」 stand south
# of 연세로4길 in the photos, not on this front, where the run had put them by its order; the uprights at this house's
# own corners (red and white, 51992 · 52192) are not read, so none is hung (reference/고증/4.10.8.7)
VS_OWN.append((1, -761.1, -770.6, []))
# (east: 도연 under 이발관, 52106.  West (2026-12-04): what 51979 has north of the eight storeys, in its order from the
# north: 독수리 비디오방 · TJ 포켓 당구장 · Y 당구장 · 연세 비디오방 4F, from y -530 south (the row's north end is at the
# frame's u 270); which house each is on the photo does not tell (± 20 m).  Till 2026-12-04 the run went from y -700
# south, with the columns of VS_OWN in it: 51979 sees nothing of the west row south of y -660)
# (east: 여인숙 · 스크린 비디오 감상실 north of M 비디오's house, on the free signs from y -656 south; the rest south of 명물길)
VS_RUN = {-1: [(-530.0, [0, 1, 2, 3])], 1: [(-656.0, [13, 14]), (-740.0, [16, 17, 18, 29, 19])]}


def _vs_shops():
    """VSIGNS grows by the maps' shops of the rows' houses that have no upright sign yet, in the colours of their name
    boards; returns name -> cell (VS_SHOP)"""
    cell = dict(VS_UP)
    cell['동화은행'] = 35
    cell['M 비디오 감상실'] = 15                               # (its upright sign: 51979's 「M 비디오」)
    cell['김안과의원'] = 34
    houses = [r[5] for s in (1, -1) for r in ROWS[s]] + [DOK97['house'][6]]
    for shops in houses:
        for n, fl in shops:
            if n in cell or n in VS_NONE:
                continue
            k = CELL[n]
            bg, fg = (SIGNS[k] if k < len(SIGNS) else SIGNS_AT[k])[1:3]
            cell[n] = len(VSIGNS)
            VSIGNS.append((n.replace(' ', ''), bg, fg, None))
    cell['남여헬스크럽'] = 36
    for s, yn, ys, names in VS_HOUSE:
        for n, bg, fg in names:
            if bg is None:                                       # (a cell of VSIGNS' own)
                continue
            cell[n] = len(VSIGNS)
            VSIGNS.append((n, bg, fg, None))
    assert len(VSIGNS) <= VS_COLS * VS_ROWS, len(VSIGNS)
    return cell


VS_SHOP = _vs_shops()
# upright cells of houses off the rows, after the rows' own (ANNEX97's letters, MORE97_VSIGNS): name -> cell
VS_MORE = {}
for _n, _bg, _fg in (('그레이스별관', (226, 228, 226), (40, 70, 150)), ('형제갈비', (246, 206, 40), (60, 30, 20))):
    VS_MORE[_n] = len(VSIGNS)
    VSIGNS.append((_n, _bg, _fg, None))
# 51979 · 52106 (1600 px, 2026-12-04): the white upright with a navy oval round 「La Spiga」, 「ITALIAN RESTAURANT」 over
# it and 「라스피가 3F」 under it, on the eight storeys (VS_OWN)
assert len(VSIGNS) == VS_LASPIGA
VSIGNS.append(('La Spiga', (250, 250, 248), (28, 40, 110), 'ITALIAN'))
assert len(VSIGNS) <= VS_COLS * VS_ROWS, len(VSIGNS)


def vsign_cells(signs, blocks=None):
    """sets the cell (the last field) of each of yro_wall_signs' signs [x, y, z, outward way, out, height, cell] by
    VS_UP · VS_PIN · VS_RUN · VS_SHOP; a sign that gets no name is left out (yro_wall_signs' draws stay as they were).
    The houses of VS_OWN (found in blocks, the rows' boxes) lose their drawn signs for their own, added at the end"""
    import math
    own = []
    for s, yn, ys, boards in (VS_OWN if blocks else []):
        b = next(b for b in blocks if b[6] > 0 and (b[0] > -95) == (s > 0) and ys < b[1] < yn and b[7] >= 8)
        cx, cy, L, W, ang, base, lv = b[:7]
        hh = 3.0 * lv                                            # (the front over the walk, as blender/town.py draws it)
        u = (math.cos(ang), math.sin(ang))                       # (L: away from the street)
        signs = [q for q in signs if not ((q[0] > -95) == (s > 0) and ys <= q[1] <= yn)]
        for bd in boards:
            y, z0, z1, c = bd[:4]
            off = bd[4] if len(bd) > 4 else 0.0                  # (standing off something before the wall)
            w = 0.85
            k = (y - cy) / u[0] if abs(u[0]) > 0.5 else 0.0      # (along the front: the row runs north - south)
            t = (-u[1], u[0])
            x = cx - u[0] * (L / 2 + 0.12 + off + w / 2) + t[0] * k
            yy = cy - u[1] * (L / 2 + 0.12 + off + w / 2) + t[1] * k
            own.append([round(x, 2), round(yy, 2), round(base + 0.3 + hh * (z0 + z1) / 2, 2), round(math.atan2(-u[1], -u[0]), 4),
                        w, round(hh * (z1 - z0), 2), c])
    side = [1 if math.cos(q[3]) < 0 else -1 for q in signs]       # (the wall faces west: an east house)
    order = sorted(range(len(signs)), key=lambda i: -signs[i][1])  # (north first)
    cell = [None] * len(signs)

    def free(s, yn, ys):
        return [i for i in order if side[i] == s and ys <= signs[i][1] <= yn and cell[i] is None]

    def give(idx, cells):
        for i, c in zip(idx, cells):
            cell[i] = c
        return list(cells[len(idx):])

    houses = [(s, r[0], r[1], list(r[5])) for s in ROWS for r in ROWS[s]]
    houses.append((1, DOK97['house'][0], DOK97['house'][1], list(DOK97['house'][6])))
    for s, yn, ys, names in VS_HOUSE:                            # (a house's names without a board: upstairs)
        next(h for h in houses if h[0] == s and h[1] == yn and h[2] == ys)[3].extend((n, 2) for n, bg, fg in names)
    for s, yn, ys, shops in houses:
        give(free(s, yn, ys), [VS_SHOP[n] for n, fl in shops if fl >= 2 and n not in VS_NONE])
    for s, yn, ys, cells in VS_PIN:                              # (what its house has no room for: the free signs
        for c in give(free(s, yn, ys), cells):                   # nearest to it)
            near = sorted(free(s, 1e9, -1e9), key=lambda i: abs(signs[i][1] - (yn + ys) / 2))
            if near:
                cell[near[0]] = c
    for s, runs in VS_RUN.items():
        for y_from, cells in runs:
            rest = give(free(s, y_from, -1e9), cells)
            if rest:
                print('연세로 wall signs: no room for', [VSIGNS[c][0] for c in rest])
    for s, yn, ys, shops in houses:                              # (the house's own shops on what is still free)
        used = {cell[i] for i in order if side[i] == s and ys <= signs[i][1] <= yn}
        give(free(s, yn, ys), [VS_SHOP[n] for n, fl in shops if fl < 2 and n not in VS_NONE and VS_SHOP[n] not in used])
    kept = []
    for i, q in enumerate(signs):
        if cell[i] is not None:
            q[6] = cell[i]
            kept.append(q)
    print('연세로 wall signs: %d named, %d without a name left out' % (len(kept) + len(own), len(signs) - len(kept)))
    return kept + own


# ---------------------------------------------------------------------------------------------------- the fronts
# Each house's front (blender/yrofront.py; reference/고증/4.10.8 「앞면」): (side, a y inside the house) -> what its
# front shows.  Read off the Kakao roadview of 2009-03-02 (northbound car, no leaves; panoramas 4010767 ~ 4010913) and
# 2008-08-03 where the house of 1997 still stood (its roof in the July 1997 scans as high and as wide), and off the
# 서울연구원 photos of 1996 (51979 · 52106 · 52004 · 52006) for the houses at the junction's end.  `src`: 'rv' the
# roadview, 'ph' the 1996 photos, None a front redone or rebuilt since (one of the kinds the others show: FRONT_ANY).
#   top      the roof over the walk, m (the scans' median, 4.10.8 「집」; a house not read there: 3.3 m a storey)
#   win      the storeys' windows (blender/yrofront.py storey), floors {storey: its own}
#   wall     the library's material where it is not WALLS97's (granite, grey or cream tile)
#   drum · slot · setback · frame_top · gable · porthole · eaves · brow · cols · cornice · hood: see blender/yrofront.py house()
FRONTS = {
    # ---- east, north to south
    # 일심약국's house (its letters in 51979 · 52006 too): grey tile, two wide windows a floor, the top floor set back, a
    # rounded glazed corner at its north end
    (1, -525.0): dict(src='rv', top=16.0, wall='yro_tile_grey', win=('punch', 2, 3.4, 1.6), setback=(1, 2.4),
                      drum=('N', 1.25, 0.0), glass='glass_green'),
    (1, -535.0): dict(src='rv', top=6.6, win=('punch', 2, 2.6, 1.4), par=0.5),
    (1, -594.0): dict(src=None, top=9.9),
    # 새마을금고: a low cream house, three windows upstairs under a slab's edge
    (1, -607.0): dict(src='rv', top=7.6, win=('punch', 3, 1.3, 1.4), cornice='slab', par=0.9),
    # grey panels, bands of green glass, the parapet rising in a curve with a round window in it
    (1, -615.0): dict(src='rv', top=15.9, wall='yro_tile_grey', win=('band', 1.7, 0.8, 0, 0.5), glass='glass_green',
                      gable=(5.2, 1.4), porthole=(0.5, -0.5, 0.5)),
    (1, -622.7): dict(src='rv', top=6.6, win=('punch', 1, 2.2, 1.4), par=0.5),
    (1, -632.0): dict(src=None, top=14.3),
    (1, -643.0): dict(src='rv', top=13.6, win=('punch', 2, 2.2, 1.5)),
    (1, -652.0): dict(src=None, top=14.5),
    # (51970: a pale three with bands of windows)
    (1, -663.0): dict(src='ph', top=11.6, win=('band', 1.5, 0.9, 0, 0.5)),
    (1, -675.0): dict(src='rv', top=13.9, win=('punch', 3, 1.6, 1.4)),
    # the white-painted four with red and blue discs in black frames for windows, a row of round plaques along its
    # parapet, a green band and green awnings over the floor under them (51970 · 51976 · 52173; grey tile in the
    # roadview of 2009)
    (1, -688.0): dict(src='ph', top=12.2, wall='yro_white', win=('disc', 4, 1.25, 1.25), floors={2: ('punch', 4, 1.6, 1.3)},
                      plaques=6, band=(2, 'canvas_green'), awning=('canvas_green', 0.0, 1.0, 2), frame='paint_black', par=1.0,
                      side_win=('disc', 2, 1.25, 1.25)),
    # red-brown brick, three bays of dark windows between brick piers (52173 · 52009)
    (1, -709.0): dict(src='ph', top=12.6, win=('band', 1.5, 0.95, 2, 0.5), frame='frame_dark'),
    # small white tiles, bands of windows (52009 · 52173)
    (1, -722.0): dict(src='ph', top=9.8, win=('band', 1.4, 0.9, 1)),
    (1, -758.0): dict(src='rv', top=13.8, win=('punch', 1, 2.8, 1.5)),
    # 태림레코드's house (52006 · 52106 · 51992 · 52192 at 1600 px, the roadview of 2008 · 2009, the scans of 1996 · 1997;
    # reference/고증/4.10.8.7): four storeys of grey stone panels, the top one's walls under white panels, the south one
    # leaning far in with two wide windows and a small gable of green glass over each, narrow slits over 연세로.
    # Drawn by blender/taerim97.py.
    # lev: the floors over the walk and the roof's slab.  The scans: the white panels' foot 12.3 m over the walk (five
    #   pairs 30.13 - 31.08 m asl), the leaning wall's top 16.0 m (nine pairs), the roof's front edge 16.35 m; 52006:
    #   the two storeys under the panels 2.95 and 3.0 m
    # lean: the top storey's walls' lean over its height (west, south, east).  South: the scans' top edge 2.0 m behind
    #   the foot (60 +- 5 deg), 51992's hip the same; west and east: the hips in 52006, seen from the south
    # proud: the panels' foot standing out of the stone (the scans' cornice line, to 0.85 m south of the wall's)
    # stair: the stair's bay at the front's north end (the roadview), m
    # roof: [(from the front, to; from the south wall, to; height over the slab; walls; top)]: the room at the roof's
    #   north edge (the scans: 7 x 3.6 m, 17.45 m over the walk; brown with plants over it in 52006)
    (1, -766.0): dict(src='ph', kind='taerim', top=16.2, lev=[0.0, 3.5, 6.35, 9.35, 12.3, 15.4], wall='taerim_stone',
                      top_wall='panel_white', frame='frame_dark', lean=(0.15, 2.2, 0.2), proud=0.4, stair=3.13, slits=5,
                      roof=[(1.15, 8.15, 5.75, 9.35, 2.05, 'wood_dark', 'roof_flat')]),
    # (연세로4길's south corner: the roof falls from 8.0 m at the front to 6.3 m at the back in seven pairs of the scans, the
    # middle 7.6 +- 0.4; the house was gone by the roadview of 2008-11, a building site)
    (1, -784.0): dict(src='rv', top=7.6, par=0.3, win=('band', 1.3, 0.8)),
    (1, -793.0): dict(src='rv', top=7.0, par=0.6, win=('punch', 3, 1.8, 1.3)),
    (1, -804.0): dict(src='rv', top=7.2, par=0.6, win=('band', 1.4, 0.85)),
    (1, -815.0): dict(src=None, top=10.6),
    (1, -829.0): dict(src=None, top=10.1),
    (1, -842.0): dict(src=None, top=13.7),
    # the four of the 1996 photos north of 연세로2길 (52004 · 52006 · 52106): the white four with long bands of
    # windows, a low cream two, a white three, the red brick four whose south wall faces the side street (51992)
    (1, -854.0): dict(src='ph', top=12.9, win=('band', 1.45, 0.9, 0, 0.5), slab=True),
    (1, -863.0): dict(src='ph', top=6.6, par=0.5, win=('punch', 2, 1.6, 1.3)),
    (1, -870.0): dict(src='ph', top=9.9, win=('punch', 2, 2.0, 1.4)),
    (1, -880.0): dict(src='ph', top=12.9, win=('punch', 3, 1.5, 1.4), side_win=('punch', 2, 1.3, 1.2)),
    # the white two north of 홍익문고 (51992 · 52192, May 1996; the scans of 1996-12 and 1997-07): a one-storey shop band
    # on the walk, the upper storey 3.2 m back, a flat roof 5.9 m over the walk; along its front a band of red tiles
    # 1 m deep rising 0.9 m back over the roof (the scans' dark strip, its top 27.6 m over the sea; 51992's 「hipped roof」)
    (1, -899.0): dict(src='ph', top=5.9, wall='yro_white', win=('punch', 3, 1.3, 1.3), setback=(1, 3.2), par=0.3,
                      brow=(1.0, 0.9), brow_mat='roof_tile_red'),
    # 독수리다방's lot: the street house of December 1996 (14.1 - 14.5 m in the scans; its front not known)
    (1, -581.0): dict(src=None, top=14.3),
    # ---- west, north to south
    # 정문약국's house: grey, one wide window a floor, the top storey an open frame
    (-1, -526.0): dict(src='rv', top=15.0, wall='yro_tile_grey', win=('punch', 1, 5.6, 1.6, 0.9, 4), setback=(1, 3.0),
                       frame_top=True, par=0.35),
    (-1, -535.0): dict(src=None, top=14.1),
    # the corner south of 연세로11길 (서울연구원's roof photos of 1996: white, dark red-brown bands of windows)
    (-1, -568.0): dict(src='ph', top=12.2, win=('band', 1.4, 0.9, 0, 0.5), frame='wood_dark'),
    # 쟈뎅's house: white tile, a moulded cornice over a frieze, round-headed windows under it
    (-1, -582.0): dict(src='rv', top=15.7, win=('punch', 4, 1.7, 1.5), floors={4: ('arch', 4, 1.7, 2.1, 0.6)},
                       cornice='ornate', hood='paint_white', par=1.0),
    # 상아탑분식's: cream, a band of windows across each floor, a slab over the top
    (-1, -596.0): dict(src='rv', top=15.7, win=('band', 1.5, 0.9, 0, 0.5), cornice='slab'),
    # 오늘의 책's: white panels, one wide window a floor
    (-1, -615.0): dict(src='rv', top=14.7, win=('punch', 1, 4.8, 1.8, 0.8, 4)),
    # 향음악사's: red brick, two windows a floor (2009: 「HYANGMUSIC.COM」 still on its ground floor)
    (-1, -625.0): dict(src='rv', top=14.6, win=('punch', 2, 2.3, 1.4), frame='frame_dark'),
    # grey granite and green glass, eight storeys: the stair's slit of glass at its south end, a round window on top
    (-1, -640.0): dict(src='rv', top=30.3, wall='yro_granite', glass='glass_green', win=('band', 1.9, 0.8, 0, 0.3),
                       slot=('S', 2.3, 0.0), porthole=(0.5, 0.95, 0.55), par=1.9),
    # 재유빌딩: granite, bands of green glass, the glazed stair drum at its south end
    (-1, -653.0): dict(src='rv', top=24.7, wall='yro_granite', glass='glass_green', win=('band', 2.0, 0.7, 0, 0.3),
                       drum=('S', 1.9, 1.2)),
    (-1, -664.0): dict(src='rv', top=18.2, wall='yro_granite', glass='glass_green', win=('band', 1.7, 0.8, 1),
                       porthole=(0.5, 0.85, 0.5), par=1.7),
    # cream tile, three square windows a floor
    (-1, -675.0): dict(src='rv', top=19.3, wall='yro_tile_cream', win=('punch', 3, 1.5, 1.5)),
    # 빌보드's: three storeys, tiled eaves over the first and the second
    (-1, -687.0): dict(src='rv', top=9.7, win=('punch', 3, 2.0, 1.4), eaves=[1, 2], par=0.5),
    # the white seven: a stair tower with a slit of glass under a round head at its south end, bands of blue glass
    (-1, -711.0): dict(src='rv', top=23.4, win=('band', 1.7, 0.8, 0, 0.3), glass='glass_blue', slot=('S', 2.3, 2.6),
                       slot_arch=True),
    (-1, -728.0): dict(src='rv', top=12.5, win=('band', 1.5, 0.9, 1)),
    # the seven storeys of white tile with dark bands of windows (52006 · 52106)
    (-1, -797.0): dict(src='ph', top=23.5, win=('band', 1.5, 0.9, 7, 0.6), frame='frame_dark'),
    (-1, -828.0): dict(src=None, top=10.1),
    (-1, -838.0): dict(src=None, top=13.0),
    # 쌍쌍호프's: white, half columns on the second floor, the third set back
    (-1, -853.0): dict(src='rv', top=11.3, win=('punch', 4, 1.8, 1.5), cols=(2, 4), setback=(1, 2.2)),
    (-1, -869.0): dict(src=None, top=14.5),
    # the white five of INDIS (52006)
    (-1, -880.0): dict(src='ph', top=17.0, win=('band', 1.4, 0.9, 1)),
    (-1, -900.0): dict(src='ph', top=9.9, win=('punch', 3, 1.4, 1.3)),
}
# a front not known (redone or rebuilt since, no photo): the kinds the read ones show, by the house's wall
FRONT_ANY = {0: [('punch', 0, 1.6, 1.4), ('punch', 0, 2.2, 1.4)], 1: [('punch', 0, 1.6, 1.4)],
             2: [('punch', 0, 1.8, 1.4), ('band', 1.4, 0.9, 1)], 3: [('punch', 0, 1.8, 1.45), ('band', 1.5, 0.9, 1)],
             4: [('band', 1.45, 0.9, 1), ('punch', 0, 2.0, 1.5), ('band', 1.5, 0.9, 0, 0.5)],
             5: [('punch', 0, 1.7, 1.4)], 6: [('punch', 0, 1.7, 1.4)]}


def front(b):
    """the front of a block of 연세로's rows (campus.json town.blocks), or None for any other block"""
    if len(b) < 12 or b[10] != 2 or b[7] < 8 or b[6] <= 0 or not (-950.0 < b[1] < -500.0 and abs(b[0] + 95.0) < 40.0):
        return None
    side = 1 if b[0] > -95.0 else -1
    y0, y1 = b[1] - b[3] / 2, b[1] + b[3] / 2
    sp = next((dict(v) for (s, y), v in FRONTS.items() if s == side and y0 < y < y1), None)
    if sp is None:
        sp = dict(src=None, top=3.3 * b[6] + 0.4)
    sp.setdefault('glass', 'glass')
    sp.setdefault('frame', 'frame_silver')
    if 'win' not in sp:
        kinds = FRONT_ANY[b[7] - 8]
        w = kinds[int(abs(b[1]) * 7.3) % len(kinds)]
        if w[0] == 'punch':
            w = ('punch', max(1, round(b[3] / 3.4)),) + w[2:]
        sp['win'] = w
    return sp


def front_levels(b):
    """a rows' house: its floors' levels over the walk (blender/yrofront.py levels), for the boards on its wall"""
    sp = front(b)
    if sp is None:
        return None
    lv, top, par = b[6], sp['top'], sp.get('par', 0.8)
    if sp.get('lev'):
        return list(sp['lev'])
    if lv <= 1:
        return [0.0, top - par]
    g = sp.get('g', 3.7)
    h = (top - par - g) / (lv - 1)
    if h < 2.75:
        g = max(3.0, top - par - 2.75 * (lv - 1))
        h = (top - par - g) / (lv - 1)
    return [0.0] + [g + h * k for k in range(lv)]


def vsigns_clear(signs, blocks):
    """moves the upright signs [x, y, z, outward way, out, height, cell] that hang where a house's front has its glazed
    drum or its stair tower (FRONTS drum · slot) along the wall to the part beside it, and lowers one that would
    stand over the house's roof (in place: no draw is taken)"""
    import math
    for b in blocks:
        sp = front(b)
        if sp is None:
            continue
        cx, cy, L, W, ang = b[:5]
        c, s_ = math.cos(ang), math.sin(ang)
        north_left = c > 0                                    # (blender/yrofront.py house(): the front's left end)
        zones = []
        for key, w in (('drum', 2 * sp['drum'][1] * 0.92 + 0.3 if sp.get('drum') else 0), ('slot', sp['slot'][1] if sp.get('slot') else 0)):
            if not sp.get(key):
                continue
            s0, s1 = (0.0, w) if (sp[key][0] == 'N') == north_left else (W - w, W)
            zones.append((W / 2 - s1, W / 2 - s0))           # (along +t from the middle: v = W / 2 - s)
        top = b[5] + 0.3 + sp['top']
        for q in signs:
            du, dv = q[0] - cx, q[1] - cy
            u, v = du * c + dv * s_, -du * s_ + dv * c
            if not (abs(v) <= W / 2 and -L / 2 - 1.5 < u < -L / 2 + 0.2):
                continue
            for v0, v1 in zones:
                if v0 - 0.3 < v < v1 + 0.3:
                    nv = v0 - 0.7 if v0 - 0.7 > -W / 2 + 0.3 else v1 + 0.7
                    q[0] = round(q[0] + (-s_) * (nv - v), 2)
                    q[1] = round(q[1] + c * (nv - v), 2)
            if q[2] + q[5] / 2 > top + 0.6:                   # (its top no more than 0.6 m over the parapet)
                q[2] = round(top + 0.6 - q[5] / 2, 2)
