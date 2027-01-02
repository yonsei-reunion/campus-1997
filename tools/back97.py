"""연세로's side streets opened to the walker on 2026-12-18 (reference/고증/4.10.14): the houses along them as the July 1997
aerial scans have them, the streets' mouths on 연세로, the ground to walk, the boards the anthologies' maps agree on.

Lanes: 연세로9길 with its branch north, 7길 and 7안길, 5길 and the lane south of it (x -152), 12길, 명물1길, 4길, 2길.

- HOUSES: box = (x0, x1, y0, y1) of the roof's outline, m in the game; `turn` deg about its middle; `face` = the wall on its
  lane (N S E W); `top` = the roof over the SEA (several pairs of the scans, tools/aerial97.py); lv = the storeys that fit
  (3.2 m each); wall = a WALLS97 wall: for A7 B1 B2 B3 B5 C1 C2w C3 C4 D1 D2 D3 K1 K2 K5 S1 S2 S5 S6 U2 U3 the colour in 서울연구원
  51983 (June 1996, from 그레이스백화점's roof), for the others the brightness of the sunlit walls only (the scans are black
  and white: a bright wall a tile or a light paint, a dark one brick; the colours themselves are not known);
  shops = [(name, floor[, m along the front from its middle, width])]: the names where the maps of 2021 and 2019 · 2022 put
  the same one, and the two boards read in 51983 (우리미용실, 노래방).
- nothing here draws from the town's streams: the houses come after every other block (sinchon_rotary.back_houses97)
"""

HOUSES = [
    # ---- 연세로9길과 그 북쪽 가지, 7안길 동쪽
    dict(name='A1n', box=(-141, -130.2, -576.4, -572.4), face='W', lv=1, top=24.6, wall=4, shop=0),
    dict(name='A1s', box=(-141, -128.8, -581.6, -576.6), face='W', lv=2, top=27.6, wall=1),
    dict(name='A2', box=(-140.3, -127.8, -592, -582.7), face='W', lv=3, top=30.1, wall=0),
    dict(name='A3', box=(-143.4, -129.4, -604.5, -595.5), face='S', lv=3, top=28.6, wall=1),
    dict(name='A3e', box=(-129.3, -124.5, -604.4, -597), face='S', lv=3, top=30.6, wall=0),
    dict(name='A4', box=(-167.3, -158.7, -584, -572.2), face='E', lv=3, top=28.5, wall=2),
    dict(name='A5', box=(-158.4, -149.3, -581.9, -572.4), face='E', lv=2, top=25.7, wall=3),
    dict(name='A7', box=(-164.1, -150.2, -602.6, -591.6), face='S', lv=5, top=37.0, wall=1),
    dict(name='A8', box=(-177.8, -169, -601.5, -588.3), face='S', lv=2, top=27.5, wall=0),
    dict(name='S1', box=(-142.6, -131.8, -617.2, -609.9), face='N', lv=4, top=31.5, wall=2, shops=[('칠성집', 1)]),
    dict(name='S2n', box=(-141.4, -129, -623.8, -617.6), face='W', lv=3, top=28.5, wall=3, shops=[('만미투', 1)]),
    dict(name='S2', box=(-141.6, -128.7, -639.2, -624.2), face='W', lv=4, top=33.2, wall=2, tank=1),
    dict(name='S3n', box=(-143, -126, -649.7, -642.8), face='W', lv=5, top=34.8, wall=3),
    dict(name='S3s', box=(-143, -126, -654.4, -649.8), face='W', lv=6, top=37.6, wall=3, tank=1),
    dict(name='S4', box=(-143.8, -133.1, -670.8, -658.8), face='W', lv=2, top=24.6, wall=2),
    dict(name='S5', box=(-141.9, -129.5, -681.5, -673), face='W', lv=3, top=27.3, wall=1, tank=1),
    dict(name='S6', box=(-143, -127, -696.4, -684.6), face='S', lv=4, top=30.0, wall=4, shops=[('우리미용실', 3, -5.2, 5.0)]),
    dict(name='P1b', box=(-126, -117.5, -694.2, -684.5), face='S', lv=3, top=27.9, wall=3),
    # ---- 7안길 서쪽 두 구역
    dict(name='B1', box=(-162, -150.8, -620.6, -609.8), face='N', lv=3, top=28.4, wall=0, tank=1, shops=[('트라이앵글', 2)]),
    dict(name='B2', box=(-172.2, -162.4, -618.4, -609.9), face='N', lv=3, top=30.0, wall=2, tank=1),
    dict(name='B3', box=(-161.4, -150.6, -629.8, -621.2), face='E', lv=4, top=30.6, wall=0, tank=1),
    dict(name='B4', box=(-162, -151.2, -639, -630.3), face='E', lv=3, top=28.6, wall=2, tank=1),
    dict(name='B5', box=(-163.2, -150, -650.7, -639.2), face='E', lv=2, top=26.0, wall=1),
    dict(name='B6', box=(-174.8, -163.6, -650.4, -642.2), face='S', lv=3, top=28.9, wall=0),
    dict(name='B2s', box=(-174.5, -163, -629.6, -620), face='W', lv=2, top=25.2, wall=2),
    dict(name='B4w', box=(-174.5, -163, -639.5, -630.5), face='W', lv=2, top=26.4, wall=3),
    dict(name='C1', box=(-162.6, -150.4, -666.4, -656.6), face='N', lv=3, top=29.8, wall=0, tank=1, shops=[('송도횟집', 1)]),
    dict(name='C1w', box=(-174.5, -163, -666.2, -656.8), face='N', lv=4, top=30.5, wall=0, tank=1),
    dict(name='C2', box=(-163.2, -150.7, -677, -668.4), face='E', lv=2, top=26.5, wall=2),
    dict(name='C2w', box=(-174.5, -163.6, -677.4, -669), face='W', lv=3, top=29.2, wall=1),
    dict(name='C3', box=(-163, -150.3, -694.6, -681.3), face='S', lv=4, top=31.3, wall=1, tank=1),
    dict(name='C4', box=(-175.5, -163.4, -694.6, -681.4), face='S', lv=5, top=34.4, wall=1, tank=1),
    # ---- 연세로7길과 5길 사이, 5길 북쪽
    dict(name='D1', box=(-143.2, -128.4, -713.2, -703.4), face='N', lv=5, top=33.0, wall=1),
    dict(name='D2', box=(-143.2, -133.5, -729, -713.6), face='W', lv=4, top=30.5, wall=1, tank=1, shops=[('노래방', 4, 2.5, 6.0)]),
    dict(name='D3', box=(-138.5, -130.4, -738.8, -729.3), face='W', lv=4, top=31.4, wall=1),
    dict(name='D3b', box=(-130.2, -120.8, -738, -724.5), face='S', lv=4, top=32.7, wall=2),
    dict(name='U2', box=(-161.8, -151.2, -720.6, -705), face='N', lv=5, top=34.0, wall=6, tank=1, shops=[('장크리스토프', 1)]),
    dict(name='U3', box=(-173, -163, -713.2, -703.2), face='N', lv=4, top=32.3, wall=0),
    dict(name='K4', box=(-158, -151, -739, -724.8), face='E', lv=3, top=26.5, wall=2),
    dict(name='K5', box=(-170.2, -163, -737.4, -725.5), face='E', lv=4, top=29.0, wall=0),
    dict(name='K1', box=(-161.8, -150.6, -760, -742.6), face='E', lv=4, top=31.1, wall=4, tank=1),
    dict(name='K2', box=(-172.6, -162.8, -760, -747.2), face='E', lv=6, top=36.5, wall=4),
    dict(name='K3', box=(-176.3, -151.4, -777, -765.5), face='S', lv=6, top=36.7, wall=3, tank=1),
    dict(name='Q1', box=(-144.4, -134.3, -760.6, -749.4), face='W', lv=1, top=22.7, wall=4, shop=0),
    dict(name='Q2', box=(-145.2, -130.6, -748.9, -739.8), face='W', lv=1, top=20.4, wall=3, shop=0),
    dict(name='Q3', box=(-134.3, -119.3, -751.6, -745.6), face='S', lv=1, top=21.0, wall=3, turn=43.7, shop=0),
    # ---- x -152 길: 동쪽 집들과 주차 건물
    dict(name='E1a', box=(-145.4, -136.8, -833.8, -823.2), face='W', lv=4, top=30.6, wall=3, shops=[('현대슈퍼', 1)]),
    dict(name='E1b', box=(-145.4, -136.8, -843.4, -834), face='W', lv=4, top=30.2, wall=3, shops=[('구월산왕순대', 1)]),
    dict(name='E2', box=(-136.6, -128.4, -844.2, -823.6), face='W', lv=3, top=26.9, wall=2, tank=1),
    dict(name='E3', box=(-145.5, -137.2, -852.6, -844.3), face='W', lv=3, top=27.7, wall=3, shops=[('풍년김밥', 1)]),
    dict(name='E4', box=(-146, -140.4, -874.6, -860.4), face='W', lv=1, top=21.6, wall=3, shops=[('아바이순대', 1)]),
    dict(name='E5', box=(-145.4, -137.4, -884.3, -875), face='W', lv=2, top=23.4, wall=2),
    dict(name='W1', box=(-186.5, -153, -853, -822), face='E', lv=3, top=27.2, wall=3, shop=0),
    dict(name='W2', box=(-181, -157.5, -822, -815.2), face='N', lv=3, top=26.5, wall=3, shop=0),
    dict(name='W3', box=(-198, -186.5, -846, -829), face='N', lv=3, top=27.2, wall=3, shop=0),
    dict(name='W4', box=(-172, -153, -862.3, -853), face='E', lv=3, top=27.2, wall=3, shop=0),
    # ---- 명물1길
    dict(name='R1b', box=(-73, -66.4, -610.5, -604.3), face='E', lv=2, top=26.7, wall=4),
    dict(name='R2b', box=(-71, -66.7, -619.8, -611), face='E', lv=5, top=35.0, wall=4),
    dict(name='R3b', box=(-70, -66.7, -639, -627), face='E', lv=4, top=32.5, wall=2),
    dict(name='R4b', box=(-72.5, -66.9, -650.6, -641.8), face='E', lv=4, top=31.9, wall=4),
    dict(name='R5b', box=(-72.5, -66.4, -658.2, -651.4), face='E', lv=4, top=30.4, wall=2),
    dict(name='R6b', box=(-73.5, -69.6, -667.6, -658.9), face='E', lv=4, top=31.3, wall=2),
    dict(name='R7b', box=(-72.5, -70.2, -681, -670), face='E', lv=5, top=33.5, wall=2),
    dict(name='R8b', box=(-72.6, -70.2, -695, -682), face='E', lv=4, top=31.5, wall=4, tank=1),
    dict(name='M1', box=(-59.6, -46.3, -613.4, -602.8), face='W', lv=4, top=31.7, wall=3, tank=1, shops=[('복성각', 1)]),
    dict(name='M1s', box=(-51.8, -46.3, -615.5, -613.2), face='W', lv=4, top=31.9, wall=2),
    dict(name='M2', box=(-60.6, -52.8, -623, -615.8), face='W', lv=3, top=27.8, wall=3),
    dict(name='M2b', box=(-52.6, -40.4, -622, -615.7), face='S', lv=3, top=29.2, wall=2, tank=1),
    dict(name='M3a', box=(-62.4, -54.4, -633.8, -625.6), face='W', lv=1, top=22.7, wall=3, roof='hip', shop=0),
    dict(name='M3b', box=(-54.2, -40, -637.2, -625.2), face='W', lv=1, top=22.4, wall=3, shop=0),
    dict(name='M3c', box=(-62.5, -54.4, -639.2, -634), face='W', lv=1, top=22.6, wall=3, roof='hip', shop=0),
    dict(name='M3d', box=(-61.8, -51.4, -648.6, -639.6), face='W', lv=1, top=22.1, wall=3, roof='hip', shops=[('샤갈의 눈내리는 마을', 1)]),
    dict(name='R9e', box=(-72.6, -62.4, -715, -704.4), face='N', lv=4, top=30.0, wall=4),
    dict(name='R9f', box=(-62.4, -57, -709.8, -704.4), face='N', lv=3, top=27.4, wall=2),
    # ---- 연세로4길
    dict(name='F1', box=(-62.6, -40.2, -771.4, -759.8), face='S', lv=5, top=34.1, wall=4),
    dict(name='F0b', box=(-70.4, -58.5, -756.2, -737), face='W', lv=3, top=28.1, wall=3, shop=0, tank=1),
    dict(name='F3', box=(-33.1, -26.7, -761.2, -750.8), face='S', lv=5, top=33.3, wall=0, turn=40),
    dict(name='F4', box=(-26.3, -15.3, -754.6, -738.6), face='S', lv=3, top=27.7, wall=1, turn=45, tank=1),
    dict(name='G1', box=(-74.9, -64.4, -790.2, -777.8), face='N', lv=1, top=21.9, wall=3, shop=0),
    dict(name='G1s', box=(-74.9, -64.4, -802.6, -790.4), face='W', lv=1, top=21.9, wall=3, shop=0),
    dict(name='G2', box=(-63.6, -44.6, -788.6, -778.4), face='N', lv=4, top=30.3, wall=2, tank=1, shops=[('영당구장', 2)]),
    dict(name='G3', box=(-64, -43.6, -803.8, -789.8), face='E', lv=1, top=21.5, wall=3, shop=0),
    dict(name='T2', box=(-38.3, -2.3, -779.5, -768.5), face='N', lv=7, top=43.3, wall=2, turn=37.5, tank=1),
    dict(name='T1', box=(-35.6, -28.6, -786, -777.8), face='W', lv=8, top=45.9, wall=4),
    # ---- 연세로2길
    dict(name='H1', box=(-74.7, -67.6, -884.4, -874), face='S', lv=6, top=39.2, wall=2, tank=1),
    dict(name='H2', box=(-67.3, -53.2, -885, -870.6), face='S', lv=3, top=29.8, wall=2, tank=1),
    dict(name='H2e', box=(-53, -46.6, -885.2, -871.4), face='S', lv=3, top=30.0, wall=2),
    dict(name='H3', box=(-37.4, -28.7, -885.6, -868.4), face='S', lv=6, top=41.0, wall=1),
    dict(name='H4', box=(-27.6, -16.8, -882.8, -871.6), face='S', lv=4, top=35.2, wall=2, tank=1),
    dict(name='H5', box=(-13.8, -4.2, -880, -868.8), face='S', lv=5, top=42.0, wall=4),
    dict(name='J1', box=(-80, -65.2, -904, -891.3), face='N', lv=3, top=29.5, wall=1),
    dict(name='J2', box=(-64.9, -53.2, -904, -891), face='N', lv=5, top=35.6, wall=3),
    dict(name='J3', box=(-52.8, -38.6, -905.4, -891.6), face='N', lv=3, top=27.2, wall=1),
    dict(name='J4', box=(-28, -17, -900.8, -891), face='N', lv=1, top=27.4, wall=2, turn=22, shop=0),
    dict(name='J5', box=(-12.5, 1.5, -893.6, -884.4), face='N', lv=4, top=38.6, wall=1, turn=20),
    # ---- 연세로12길
    dict(name='L1', box=(-5.8, 3.2, -567, -558.2), face='N', lv=1, top=24.0, wall=3, shop=0),
    # (L2: 만화공화국's house, one house of its own shape: MANHWA97 below, blender/town.py _manhwa97.  Until 2027-01-02 it
    # was read as two, L2w the slanted west wall; L2w stays as a house gone, for the draws of the houses after it)
    dict(name='L2w', box=(4.8, 10, -571, -561), face='N', lv=5, top=38.9, wall=4, gone=1),
    dict(name='L2', box=(7.7, 21.05, -570.65, -560.45), face='N', lv=5, top=38.8, wall=4, tank=1, own='manhwa97'),
    # (L3: since 2027-01-02 a house of its own shape, tools/lane12_97.py STONE97; its box stays for the draws)
    dict(name='L3', box=(22.2, 34.4, -570, -557.9), face='N', lv=5, top=37.3, wall=3, tank=1),
    dict(name='L4', box=(34.6, 43.9, -569.6, -556.2), face='N', lv=4, top=34.1, wall=4),
    dict(name='L5a', box=(44.5, 50.7, -563.4, -556.4), face='N', lv=5, top=38.2, wall=4),
    dict(name='L5b', box=(50.8, 62.6, -563.3, -555.9), face='N', lv=4, top=36.3, wall=2),
    dict(name='L6', box=(63, 72, -562.6, -554.2), face='N', lv=4, top=36.6, wall=2, tank=1),
    dict(name='L7', box=(74, 91, -561, -553.6), face='N', lv=1, top=24.2, wall=3, shop=0),
    dict(name='N5', box=(42.2, 61, -548.8, -538.4), face='S', lv=5, top=37.2, wall=4, tank=1),
    dict(name='N6', box=(62.2, 72.6, -547.3, -530.5), face='S', lv=1, top=25.7, wall=3, shop=0),]

# 만화공화국's house on 연세로12길 opposite 창천교회 (고증 4.10.14.1): the outline from eight frames of 1996 - 1999 (rays met,
# 0.1 - 0.5 m), the walls' windows from the two frames of 1997-07-28 laid on the walls' planes, the looks (grey granite,
# the glazed stair at the corner) from the 2008 roadview, which has the same windows.  Heights over the SEA.
# The shop's boards are where they hung in 2008 (the corner's lowest upright, the slanted wall's over the third floor);
# the scan of 1997-07-28 has neither: put up on an alumnus's memory of 1997 (the user, 2027-01-02).
MANHWA97 = dict(
    outline=[(20.86, -560.45), (9.55, -560.45), (7.7, -566.06), (7.7, -570.65), (18.2, -570.65), (18.2, -569.8), (21.05, -569.8)],
    top=38.8,
    head=[(13.2, -560.45), (9.55, -560.45), (7.7, -566.06), (7.9, -566.5), (13.2, -566.5)], head_top=40.8,   # the stair's head
    # the front's windows (x0, x1, z0, z1, panes across, panes up)
    windows=[(12.4, 13.9, 35.05, 36.35, 2, 1), (16.3, 18.3, 35.05, 36.35, 3, 1),
             (12.4, 13.9, 31.85, 33.15, 2, 1), (15.0, 16.55, 31.85, 33.15, 2, 1), (18.3, 19.85, 31.85, 33.15, 2, 1),
             (12.0, 14.0, 27.9, 29.85, 2, 1), (14.4, 17.3, 27.9, 29.85, 3, 1), (17.7, 20.6, 27.9, 29.85, 3, 1),
             (12.0, 14.0, 24.75, 26.7, 2, 1), (14.4, 17.3, 24.75, 26.7, 3, 1), (17.7, 20.6, 24.75, 26.7, 3, 1)],
    courses=[30.95, 34.1, 37.4],                # darker courses across the front
    ledge=(11.9, 20.3, 30.1),                   # a light bar over the third floor's windows
    stair=(9.95, 11.7, 24.9, 40.5, 10.85, 0.55),       # the stair's glass: x0, x1, z0, z1, the round bay's middle and radius
    canopy=(9.35, 12.15, 24.8, 1.1),            # over the stair's door: x0, x1, its top, how far out
    awning=(12.35, 20.9, 24.35, 23.65, 0.9),    # the striped awning: x0, x1, its top on the wall, its edge, how far out
    strips=[(1.29, 2.23), (3.64, 4.60)], strips_z=(24.2, 38.1),      # the slanted wall's two, m from the corner
    board=(0.35, 4.95, 31.05, 32.05),           # 만화공화국's board on the slanted wall, m from the corner, z0, z1
    blade=(9.42, 26.7, 29.5, 0.92),             # its upright board: x, z0, z1, how far out
)

# The town's boxes whose middle is in here go (the footprints of today's map, guessed heights): the blocks read above
CLEAR = [
    [(-178.0, -571.5), (-124.0, -571.5), (-117.0, -604.0), (-117.0, -697.0), (-178.0, -697.0)],
    [(-178.0, -702.0), (-119.0, -702.0), (-119.0, -750.0), (-150.0, -786.0), (-178.0, -778.0)],
    [(-200.0, -812.0), (-121.7, -821.0), (-121.7, -887.0), (-156.0, -887.0), (-156.0, -862.0), (-200.0, -850.0)],
    [(-73.0, -600.0), (-39.5, -600.0), (-39.5, -638.0), (-51.0, -638.0), (-51.0, -650.0), (-67.0, -651.0), (-67.0, -697.0), (-73.0, -697.0)],
    [(-75.0, -777.0), (-38.0, -777.0), (-43.0, -804.5), (-75.0, -804.5)],
    [(-71.0, -737.0), (-58.0, -737.0), (-38.0, -758.0), (-38.0, -773.0), (-71.0, -773.0)],
    [(-75.0, -869.0), (-3.0, -867.0), (3.0, -884.0), (-12.0, -901.0), (-38.0, -906.0), (-80.0, -906.0)],
    [(-6.0, -553.5), (74.0, -553.0), (74.0, -572.0), (-6.0, -572.0)],
]

# The ground to walk: every house (0.4 m round it) is cut out, then the slots narrower than NARROW, then what no WAYS line
# touches (the yards behind)
NARROW = 0.8
OPEN = [
    # 연세로9길, its branch north to 연세로11길
    [(-103.0, -601.4), (-181.0, -601.4), (-181.0, -611.2), (-103.0, -611.2)],
    [(-151.0, -570.0), (-140.5, -570.0), (-140.5, -606.0), (-151.0, -606.0)],
    # 연세로7안길, the stub west at y -653, 연세로7길
    [(-152.5, -606.0), (-140.8, -606.0), (-140.8, -702.0), (-152.5, -702.0)],
    [(-150.0, -650.2), (-163.0, -650.2), (-163.0, -657.2), (-150.0, -657.2)],
    [(-103.0, -696.0), (-163.5, -694.0), (-163.5, -705.5), (-103.0, -705.5)],
    # 연세로5길 past the annexe, the lane between 7길 and 5길 (x -149), the lane south (x -152) and back out at y -887
    [(-103.0, -738.5), (-119.0, -741.0), (-134.0, -757.0), (-151.0, -764.0), (-176.0, -777.5), (-176.0, -797.0), (-158.0, -811.0),
     (-146.0, -794.0), (-103.0, -759.0)],
    [(-151.3, -700.0), (-143.0, -700.0), (-143.0, -768.0), (-151.3, -768.0)],
    [(-153.2, -789.0), (-145.2, -789.0), (-145.2, -892.0), (-153.2, -892.0)],
    [(-153.2, -884.2), (-103.0, -884.2), (-103.0, -891.0), (-153.2, -891.0)],
    # 연세로12길 from 연세로 east past the church's south wall
    [(-82.0, -546.0), (-68.0, -556.6), (-55.0, -555.6), (-30.0, -553.4), (0.0, -551.4), (20.0, -549.2), (74.0, -547.6), (74.0, -553.6),
     (44.0, -556.0), (34.5, -556.2), (34.4, -558.4), (22.9, -558.8), (21.6, -559.0), (21.6, -560.4), (8.5, -560.4), (5.0, -559.0), (-30.0, -560.2), (-60.0, -562.0), (-70.0, -562.6), (-82.0, -567.0)],
    # the paved yard east of the church and the lane north of it, to the fronts of the four- and the six-storey house
    [(-4.6, -553.0), (9.0, -553.0), (5.0, -545.0), (17.4, -536.0), (17.4, -518.0), (62.0, -518.0), (62.0, -513.2), (-4.6, -513.2)],
    # the lane from 연세로12길 up to that yard between its small house and the wedge-shaped one (tools/lane12_97.py; paved
    # in the scans of 1997-07-28)
    [(4.0, -553.5), (13.0, -551.2), (13.4, -549.0), (15.3, -545.2), (18.0, -543.2), (20.0, -537.0), (20.0, -530.5),
     (17.0, -530.5), (14.8, -534.0), (13.0, -543.0), (8.0, -545.5)],
    # 명물1길 and the street at y -700
    [(-87.0, -600.4), (-60.5, -600.4), (-60.5, -697.0), (-67.0, -697.0), (-67.0, -604.4), (-87.0, -604.4)],
    [(-87.0, -696.4), (-44.0, -696.4), (-50.0, -705.0), (-58.0, -705.0), (-87.0, -703.6)],
    # 연세로4길, on north-east to 명물길
    [(-87.0, -771.2), (-44.0, -771.2), (-38.0, -766.0), (-16.0, -741.0), (-2.0, -753.0), (-27.0, -770.0), (-39.5, -779.0),
     (-44.0, -779.0), (-87.0, -779.0)],
    # 연세로2길
    [(-89.5, -885.6), (-86.0, -885.6), (-28.0, -885.4), (-16.0, -882.0), (-14.0, -888.0), (-30.0, -893.0), (-89.5, -892.0)],
]
WAYS = [
    [(-106.0, -606.0), (-178.0, -606.0)], [(-146.0, -576.0), (-146.0, -606.0)], [(-146.5, -606.0), (-147.0, -700.0)],
    [(-147.0, -653.6), (-160.0, -653.6)], [(-106.0, -699.8), (-160.0, -699.8)],
    [(-106.0, -746.0), (-165.0, -795.0)], [(-147.5, -702.0), (-147.5, -765.0)], [(-149.2, -800.0), (-149.2, -887.0), (-106.0, -887.0)],
    [(-76.0, -556.0), (-64.0, -559.0), (0.0, -554.5), (72.0, -551.0)], [(0.0, -554.5), (0.0, -516.0), (60.0, -515.5)], [(-84.0, -602.4), (-64.3, -602.4), (-64.3, -700.0)], [(-84.0, -700.0), (-50.0, -700.0)],
    [(-84.0, -775.0), (-44.0, -774.5), (-29.0, -766.5), (-17.0, -759.0), (-9.0, -752.0)], [(-84.0, -888.3), (-30.0, -888.3), (-16.0, -884.5)],
]

# 연세로's walks broken at the mouths, (north y, south y): east +1, west -1 (the 1997 scans, kerb to kerb)
MOUTHS = {
    1: [(-546.0, -567.0), (-600.5, -603.8), (-696.5, -703.3), (-728.5, -753.0), (-771.5, -778.8), (-886.0, -892.5)],
    -1: [(-517.4, -521.4), (-552.0, -563.5), (-603.2, -609.4), (-697.5, -705.5), (-739.5, -759.0), (-884.0, -891.0)],
}
# the zebras over them: (x0, x1, north y, south y, bar, pitch)
ZEBRAS = [
    (-102.6, -98.4, -554.0, -563.3, 0.45, 0.93), (-101.9, -99.3, -698.3, -704.9, 0.45, 0.95),
    (-106.4, -103.5, -742.0, -758.6, 0.45, 0.95), (-103.3, -100.1, -740.0, -758.6, 0.45, 0.95),
    (-85.4, -82.1, -547.0, -565.8, 0.45, 0.95), (-81.9, -78.4, -547.0, -565.8, 0.45, 0.95),
    (-86.6, -83.1, -697.9, -703.3, 0.45, 0.95), (-86.5, -82.4, -729.5, -750.0, 0.95, 1.9), (-87.3, -84.3, -772.6, -777.6, 0.45, 0.95),
]


def zebra_bars():
    out = []
    for x0, x1, yn, ys, bar, pitch in ZEBRAS:
        n = int((yn - ys - bar) / pitch + 1e-6) + 1
        for k in range(n):
            y1 = yn - k * pitch
            out.append([[round(x, 2), round(y, 2)] for x, y in ((x0, y1 - bar), (x1, y1 - bar), (x1, y1), (x0, y1))])
    return out


# 연세로's street trees and lamps that stood in the mouths, moved along the kerb: (x, y, to x, to y)
TREES = [
    (-101.96, -755.45, -101.9, -737.5), (-101.7, -698.85, -101.7, -696.4), (-101.6, -555.55, -101.6, -551.2), (-101.6, -563.23, -101.6, -564.6),
    (-101.6, -603.27, -101.6, -602.6),
    (-86.76, -751.9, -86.8, -754.6), (-86.4, -559.75, -83.4, -567.6), (-86.4, -552.0, -86.4, -539.85), (-86.4, -567.89, -86.4, -568.5),
]
LAMPS = [(-101.55, -758.17, -101.55, -760.0), (-101.29, -698.13, -101.29, -694.5), (-86.89, -698.18, -86.89, -694.8), (-86.8, -548.16, -86.8, -545.2),
         (-101.2, -608.16, -101.2, -610.2), (-101.2, -518.16, -101.2, -516.6)]

# the utility poles at the crossings [x, y, the crossarm's way, cans] and the wires between them
POLES = []
SPANS, TAILS, DROPS = [], [], []

# the shops' boards: back97.png, (text, ground, letters, kind); the words are the maps', the looks made up but for
# the last two (51983: black on a light board, white on a red one)
SIGNS = [
    ('칠성집', (196, 40, 34), (250, 246, 236), 0), ('만미투', (238, 232, 216), (180, 34, 30), 0),
    ('트라이앵글', (34, 46, 92), (244, 240, 228), 0), ('송도횟집', (24, 88, 150), (250, 248, 240), 0),
    ('장크리스토프', (74, 44, 30), (236, 214, 160), 1), ('영당구장', (28, 112, 70), (250, 246, 232), 0),
    ('샤갈의 눈내리는 마을', (236, 230, 216), (48, 62, 112), 0), ('복성각', (176, 30, 28), (248, 214, 92), 0),
    ('현대슈퍼', (30, 120, 64), (252, 250, 244), 0), ('구월산왕순대', (240, 236, 226), (170, 30, 34), 0),
    ('풍년김밥', (244, 206, 60), (150, 26, 24), 0), ('아바이순대', (200, 48, 34), (250, 246, 236), 0),
    ('우리미용실', (222, 220, 222), (24, 24, 30), 0), ('노래방', (176, 40, 34), (246, 240, 232), 0),
    # 만화공화국's two (2008 roadview 2104102 ~ 2104106, by eye): the board on the slanted wall, the upright one at the
    # corner (lying on its side in its cell, its top to the left: BLADE of the cell's length)
    ('만화공화국', (246, 178, 36), (176, 26, 34), 'manhwa'), ('만화공화국 세로', (246, 178, 36), (176, 26, 34), 'manhwa_up'),
]
BLADE = 400 / 512
CELL = {s[0]: i for i, s in enumerate(SIGNS)}
