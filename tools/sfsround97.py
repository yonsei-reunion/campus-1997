"""서울외국인학교 둘레의 1997년 집 · 찻길 · 땅 (#377; reference/고증/2.8.2 「서울외국인학교 둘레의 집과 길」).
tools/build_campus.py 가 부른다.

    took, info = sfsround97.lay(Hn, X, Y, edge_z, keep, fill)     # 심기가 끝난 뒤(sfs97.lay 다음): 북쪽 언덕과 동쪽 집들의 땅
    sfsround97.swap(buildings, ghosts)                          # 북쪽 땅 조각의 네 집을 목록에서 뺌(#378)
    buildings += sfsround97.halls(ground) + sfsround97.court(ground)     # 건물 목록의 맨 끝에(sfs97.halls 다음)
    sfsround97.roads() · old_roads(paths) · floors(clear)       # 땅 칠: 찻길 · 없앤 길 · 숲 바닥
    sfsround97.repath(paths)                                    # 지도의 길
    sfsround97.trees(trees, clear, fill)                        # 나무 목록의 맨 끝에: 숲과 나무 줄

Frame: campus metres, x east, y north.  Heights here are 해발; the build's working datum is 해발 + datum.tilt.

- The houses: the 1:5000 survey of 2006 (국토지리정보원 「서울078」) still has the houses of the 1997-07-28 vertical aerial
  photos on the hill north of the school, the long row of flats west of its road and the houses east of it.  Its outlines
  were the first guess only: each roof's edges were read in two photos apart (26/14 from the west and 27/15 from the east;
  west of x -206, where 27/15 does not reach, 26/14 and 26/15 from the south), each on the roof's own level plane, and their
  corners intersected: the two rays pass within 0.6 m of each other at most houses (0.8 - 1.2 m at six, 2.7 m at the worst
  corner); where a neighbour's edge or a crown had been taken for the roof's, the corners were read by eye.
- The roofs' heights: every 2.5 m, matched in pairs of 1997 and of the leaf-off flight of 1996 (east-west pairs and
  north-south ones apart: the two within 0.5 m of each other on most roofs).  Their shape is the best of flat, gabled
  either way and hipped on those points; the shades of the winter photos show the same ridges.
- What the photos do not show is a guess: the walls' colours, the windows, the storeys (from the height, about 3 m each).
- TABLE: the ground, on the near grid's own nodes: the 2006 survey's contours and spots filled between, plus what the
  photos read over it on the lanes, drives and yards (+0.7 m in the middle north, +0.45 m east), spread over 7 m.
- BEND: the road past the flats, on the 1997 and 1996 photos' own heights.
- No house on the lot (-137, 735): a gabled house stood there in December 1996 and was rubble in July 1997.
- Nothing here draws from build_campus.py's `rng`.
"""
import math

import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

import datum
import sfs97

GONE = {355767267}          # (OSM's bent long house east of the school: the houses of 1997 below stood there)

# (its south-west node; rows south to north, 5 m apart both ways; 해발, decimetres)
TABLE = {
    'N': (-160, 735, """
609 621 628 632 634 632 629 627 625 627 632 634 635 636 639 644 650
603 610 617 622 625 624 622 620 620 624 628 630 631 632 635 641 646
594 601 607 612 616 616 614 613 616 621 624 626 626 628 632 638 643
583 590 597 602 604 605 606 608 612 617 620 621 621 624 629 635 642
574 578 580 580 585 590 594 598 605 613 615 615 617 621 627 633 641
562 564 562 561 569 577 581 586 594 603 608 610 612 617 624 632 641
547 548 551 554 559 564 568 572 579 587 594 601 607 614 622 632 641
528 534 540 547 553 555 556 557 562 569 577 591 604 613 622 632 642
515 524 534 542 548 549 548 547 551 554 563 586 604 614 623 633 643
510 520 529 537 542 544 541 541 545 550 559 590 608 617 626 634 644
506 515 524 531 536 536 534 535 541 548 565 596 610 620 629 638 647
501 509 516 522 526 527 526 529 536 544 568 598 609 620 631 641 655
494 502 507 512 516 517 518 524 531 540 559 588 603 616 628 644 666
488 498 501 505 508 509 512 519 528 537 548 568 588 605 625 649 676
"""),
    'E': (75, 600, """
782 789 794 798 800 800 800 800 800 800 800 800 799 798 797 796 795 796 797 799 801 804
765 773 782 790 795 797 799 800 800 800 800 800 799 799 800 803 804 804 805 807 809 812
754 764 775 783 788 791 793 797 800 800 800 800 799 800 803 807 810 812 814 816 817 819
752 761 771 777 780 784 789 794 799 800 800 800 801 804 807 810 815 819 823 825 826 827
751 758 766 770 775 780 785 791 796 799 799 800 802 805 808 812 817 823 827 831 834 836
749 754 760 765 771 777 783 788 794 798 799 799 802 806 810 814 820 825 830 833 837 840
747 751 757 762 768 774 780 785 791 796 798 800 804 808 812 817 823 829 832 835 838 842
746 750 755 761 766 772 778 783 788 794 798 801 805 810 814 820 826 832 836 838 841 843
747 750 755 761 767 772 778 783 789 794 798 803 807 812 817 823 830 836 840 842 843 845
749 751 756 762 768 774 779 785 790 796 801 806 812 817 822 828 835 841 843 845 846 848
750 752 759 765 770 776 782 787 793 798 804 811 817 823 828 834 840 845 847 848 849 850
750 753 762 771 778 784 789 793 797 802 808 816 824 831 835 840 844 849 850 851 851 851
753 757 766 778 788 796 800 803 805 807 814 823 831 838 843 846 849 852 854 854 855 856
761 766 773 783 795 804 808 809 809 813 821 829 837 844 849 853 855 858 861 862 864 866
772 775 780 788 799 807 811 813 815 820 827 836 843 850 856 861 865 868 871 873 874 876
783 784 788 794 801 809 816 821 822 826 834 842 850 857 864 870 875 878 881 883 885 887
795 794 796 799 804 814 823 828 830 833 840 849 856 864 871 878 883 887 890 893 895 897
813 810 808 806 811 821 830 835 837 841 847 855 863 870 877 884 890 896 899 902 903 905
840 837 834 831 831 835 839 844 846 849 854 861 868 875 881 888 896 901 905 908 909 911
860 858 856 854 852 851 852 853 854 855 859 865 872 878 885 893 900 905 909 913 915 917
875 873 870 867 864 863 862 861 860 861 864 868 874 881 888 896 904 909 914 918 921 923
""")}
# where it is laid, and how far round it the ground is eased (harmonic) into what stays
REGION = {'N': Polygon([(-158, 802), (-158, 751), (-126, 747), (-121, 739), (-84, 739), (-84, 744), (-100.5, 744), (-100.5, 802)]),
          'E': Polygon([(77, 602), (177, 602), (177, 690), (150, 698), (77, 692)])}
RING = 14.0
# the road's bend south of the flats: level in 1997 (two pairs of 26/14, 26/15 of July 1997 and of December 1996, 0.1 - 0.4 m
# apart at each place), 2 - 4 m under the survey's coarse contours: (x, y, height) along its middle; and the yard of the sheds
# in the bend, a storey under it
BEND = [(-175.0, 575.0, 59.9), (-168.0, 563.0, 61.0), (-163.5, 550.0, 61.4), (-160.3, 539.0, 61.8), (-159.6, 530.0, 61.65), (-162.0, 522.0, 61.8),
        (-168.0, 514.5, 61.65), (-177.0, 507.3, 61.35), (-186.0, 500.0, 61.1), (-197.0, 491.0, 60.7), (-205.0, 485.0, 60.45), (-211.0, 480.0, 60.35)]
SHEDS = (Polygon([(-191.0, 537.0), (-187.0, 524.0), (-169.5, 519.5), (-166.5, 526.0), (-172.0, 544.0)]), 55.8)
BEND_RING = 9.0


def _tables():
    out = {}
    for k, (x0, y0, rows) in TABLE.items():
        z = np.array([[int(v) for v in r.split()] for r in rows.strip().splitlines()], float) / 10.0
        out[k] = (x0, y0, z)
    return out


def lay(Hn, X, Y, edge_z, keep, fill):
    """TABLE's nodes inside REGION set (not keep, nor sfs97.HILL's measured ones), a ring round each smoothed between them
    and the ground outside; the grid's north edge between x -300 and -100 meets the north patch's own ground (edge(x):
    tools/north97.py ground_work on y 800), eased in over 10 m"""
    H0 = Hn.copy()
    hill = np.zeros(X.shape, bool)
    for y, row in sfs97.HILL.items():
        for x in row:
            hill |= (np.abs(X - x) < 0.01) & (np.abs(Y - y) < 0.01)
    at = np.zeros(X.shape, bool)
    for k, (x0, y0, z) in _tables().items():
        i, j = np.round((X - x0) / 5).astype(int), np.round((Y - y0) / 5).astype(int)
        m = shapely.contains_xy(REGION[k], X, Y) & ~keep & ~hill & (i >= 0) & (j >= 0) & (i < z.shape[1]) & (j < z.shape[0])
        Hn[m] = z[j[m], i[m]] + datum.tilt(X[m], Y[m])
        at |= m
    ln = LineString([q[:2] for q in BEND])
    zs = [ln.project(Point(q[:2])) for q in BEND]
    for j, i in np.argwhere(shapely.contains_xy(ln.buffer(5.5, cap_style='flat').union(SHEDS[0]), X, Y) & ~keep):
        q = Point(X[j, i], Y[j, i])
        z = SHEDS[1] if SHEDS[0].contains(q) else float(np.interp(ln.project(q), zs, [b[2] for b in BEND]))
        Hn[j, i] = z + datum.tilt(q.x, q.y)
        at[j, i] = True
    ring = unary_union([p.buffer(RING) for p in REGION.values()] + [ln.union(SHEDS[0]).buffer(5.5 + BEND_RING, cap_style='flat')])
    # (the grid's edge row holds: the north patch meets it)
    free = shapely.contains_xy(ring, X, Y) & ~at & ~keep & ~hill & (Y < 799.0)
    fill(free)
    edge = np.zeros(X.shape, bool)
    for dy, w in ((0.0, 1.0), (5.0, 0.4)):
        m = (np.abs(Y - (800.0 - dy)) < 0.01) & (X > -299.5) & (X < -100.5) & ~keep
        Hn[m] = Hn[m] * (1 - w) + edge_z(X[m]) * w
        edge |= m
    all_ = at | free | edge
    d = (Hn - H0)[all_]
    return all_, dict(measured=int(at.sum()), eased=int(free.sum()), low=round(float(d.min()), 1), high=round(float(d.max()), 1))


# gabled houses: (id, the eaves' corner, the ridge's way (deg), along it, across, the eaves' height, the pitch, style)
GABLES = [
    (991340, (143.5, 679.7), 106.2, 8.2, 5.1, 90.2, 0.3, 'white'),
    (991341, (-202.6, 749.2), 6.3, 16.5, 9.7, 60.0, 0.3, 'city'),
    (991342, (-228.3, 761.9), -115.2, 15.9, 10.0, 54.3, 0.35, 'city'),
    (991343, (-216.5, 877.2), -113.4, 13.9, 16.8, 43.0, 0.18, 'city'),
    (991344, (-186.5, 854.2), 66.8, 9.7, 12.8, 45.5, 0.33, 'city'),
    (991345, (-136.4, 849.8), 69.5, 10.8, 23.6, 53.5, 0.28, 'city'),
    (991346, (-128.8, 851.6), -125.8, 11.2, 14.2, 54.4, 0.38, 'city'),
    (991347, (-165.1, 843.7), -109.7, 12.2, 18.8, 52.1, 0.34, 'city'),
    (991348, (-113.8, 839.4), -147.8, 6.6, 12.8, 58.7, 0.35, 'city'),
    (991349, (-195.0, 831.8), -111.9, 12.2, 19.2, 47.6, 0.39, 'city'),
    (991350, (-133.4, 815.2), 71.6, 10.1, 15.8, 54.0, 0.33, 'city'),
    (991351, (-153.6, 804.5), -96.7, 13.3, 17.7, 55.3, 0.42, 'city'),
    (991352, (-125.0, 816.9), -71.2, 15.0, 18.7, 62.8, 0.15, 'city'),
    # (the two large tiled houses, a gable to each body)
    (991353, (-131.2, 769.2), 26.6, 22.0, 14.0, 62.9, 0.33, 'city'),
    (991354, (-141.9, 768.4), 26.6, 10.0, 8.2, 62.9, 0.33, 'city'),
    (991355, (-104.4, 720.0), 20.0, 15.5, 15.3, 73.6, 0.3, 'city'),
    (991356, (-91.6, 726.3), 31.0, 16.2, 13.2, 73.7, 0.3, 'city'),
    (991357, (-77.0, 739.3), 121.0, 13.6, 5.2, 73.3, 0.3, 'city'),
    # (the house by the lane, two bodies)
    (991358, (-159.6, 797.0), 90.0, 9.8, 9.8, 54.8, 0.25, 'city'),
    (991359, (-177.5, 789.0), 29.5, 9.8, 9.8, 54.6, 0.27, 'city'),
]
# hipped ones: (id, corner, deg, the plan's rectangles (u0, u1, v0, v1), the eaves' height, the pitch, style)
HIPS = [
    (991360, (139.5, 662.4), 147.0, [(0.0, 14.1, 0.0, 9.0)], 87.3, 0.35, 'white'),
    (991361, (172.3, 640.5), -13.6, [(0.0, 10.2, 0.0, 16.2)], 91.7, 0.4, 'white'),
    (991362, (-182.0, 834.8), -20.6, [(0.0, 11.1, 0.0, 10.5)], 46.6, 0.25, 'city'),
    (991364, (-93.2, 784.7), 114.0, [(0.0, 10.2, 0.0, 9.4)], 63.6, 0.35, 'city'),
    (991365, (-93.6, 784.9), -154.8, [(0.0, 11.6, 0.0, 8.2)], 65.8, 0.5, 'city'),
    (991366, (-98.6, 752.2), 18.6, [(0.0, 13.2, 0.0, 11.8)], 67.3, 0.47, 'city'),
    (991367, (-172.0, 861.9), -20.0, [(0.0, 13.2, 4.6, 13.4), (4.6, 13.2, 1.0, 13.4)], 48.0, 0.25, 'city'),
]
# flat roofs: (id, outline, the roof's height, the parapet, the roof's material, style)
FLATS = [
    (991368, [(125.5, 673.9), (122.1, 682.4), (116.3, 680.0), (119.7, 671.5)], 88.1, 0.3, 'plaster_white', 'white'),
    (991369, [(149.2, 677.7), (147.1, 669.1), (168.6, 663.9), (170.7, 672.6)], 93.7, 0.4, 'roof_flat', 'white'),
    (991370, [(133.5, 650.2), (124.5, 647.6), (129.2, 632.3), (138.1, 635.0)], 87.1, 0.3, 'roof_flat', 'white'),
    (991371, [(148.7, 636.8), (133.4, 631.6), (135.7, 624.9), (150.8, 630.1)], 87.3, 0.4, 'roof_flat', 'white'),
    (991372, [(-177.7, 873.9), (-189.1, 878.8), (-193.7, 869.0), (-182.4, 863.9)], 48.6, 0.5, 'plaster_white', 'city'),
    (991363, [(-162.2, 851.8), (-177.9, 857.8), (-182.3, 846.2), (-166.9, 840.3)], 50.2, 0.5, 'roof_flat', 'city'),
    (991373, [(-194.7, 832.3), (-209.7, 838.1), (-213.2, 828.9), (-205.8, 826.0), (-207.4, 822.1), (-200.1, 819.1)], 45.2, 0.3, 'plaster_white', 'city'),
    (991374, [(-231.0, 808.7), (-219.9, 802.6), (-213.8, 791.6), (-202.7, 797.8), (-210.3, 811.3), (-225.0, 819.5)], 49.2, 0.3, 'roof_flat', 'city'),
    (991375, [(-234.8, 794.5), (-228.9, 797.1), (-222.4, 794.8), (-217.8, 785.0), (-226.6, 781.1)], 51.7, 0.3, 'roof_flat', 'city'),
    (991376, [(-93.6, 793.2), (-90.0, 786.1), (-91.5, 785.4), (-87.6, 778.1), (-80.1, 782.2), (-78.7, 784.7), (-86.1, 796.9)], 70.7, 0.5, 'roof_flat', 'city'),
    (991377, [(-205.0, 789.4), (-205.0, 783.3), (-195.9, 783.1), (-195.9, 789.3)], 53.3, 0.3, 'roof_flat', 'city'),
    (991378, [(-205.0, 783.3), (-205.0, 777.2), (-195.9, 776.8), (-195.9, 783.1)], 55.5, 0.3, 'roof_flat', 'city'),
    (991379, [(-53.5, 764.6), (-42.9, 770.0), (-50.4, 784.2), (-60.8, 778.8)], 82.2, 0.5, 'roof_flat', 'city'),
    (991380, [(-43.6, 756.4), (-38.6, 742.1), (-26.7, 745.8), (-31.3, 760.4)], 83.0, 0.4, 'roof_flat', 'city'),
    (991391, [(-216.0, 782.4), (-213.5, 775.9), (-220.3, 773.0), (-223.2, 778.9)], 54.0, 0.3, 'roof_flat', 'city'),
    # (the white house on the wood's edge, its four roofs)
    (991381, [(-166.3, 761.4), (-166.9, 756.6), (-161.2, 755.4), (-160.0, 759.6)], 60.8, 0.6, 'plaster_white', 'white'),
    (991382, [(-166.9, 756.6), (-168.7, 750.8), (-162.4, 748.9), (-156.3, 749.8), (-155.3, 753.9), (-161.2, 755.4)], 63.5, 0.6, 'plaster_white', 'white'),
    (991383, [(-168.0, 750.4), (-169.1, 738.8), (-164.0, 737.7), (-161.6, 748.9)], 62.9, 0.3, 'plaster_white', 'white'),
    (991384, [(-160.8, 747.3), (-163.4, 738.4), (-158.9, 737.3), (-156.7, 746.2)], 62.1, 0.2, 'roof_flat', 'white'),
    # (west of the school's road: the long row of flats, the house and the sheds south of it)
    (991385, [(-207.5, 616.8), (-220.7, 610.4), (-189.0, 539.2), (-177.1, 544.4)], 63.2, 0.4, 'roof_flat', 'city'),
    (991386, [(-194.4, 504.8), (-191.3, 506.8), (-189.5, 503.7), (-183.6, 507.8), (-192.2, 517.7), (-200.5, 512.3)], 59.7, 0.3, 'plaster_white', 'city'),
    (991387, [(-187.8, 535.1), (-186.2, 528.8), (-183.1, 531.0), (-173.0, 533.8), (-171.0, 536.0), (-173.7, 542.8)], 58.3, 0.2, 'plaster_white', 'white'),
    (991388, [(-175.3, 532.1), (-171.4, 522.3), (-165.4, 525.2), (-170.7, 534.5)], 60.2, 0.2, 'plaster_white', 'white'),
    (991389, [(-179.9, 531.4), (-177.2, 522.1), (-172.6, 522.6), (-175.9, 531.8)], 58.0, 0.2, 'roof_flat', 'white'),
]
PENTS = {991363: [(-172.2, 849.6, 4.6, 6.6, -20.6, 2.0)]}        # (the white box on the roof)
# the hexagonal guardhouse on the island where the school's road leaves the lane: its middle, its circle, the eaves, the top.
# Its roof stands in both photos; what is under it is a guess
BOOTH = dict(id=991390, o=(-191.5, 610.8), r=3.0, eaves=60.7, top=62.0)


# the houses of more than one body: one wall for each house
WALLS = {'plaster_grey': (991353, 991354, 991377, 991378), 'brick_red': (991355, 991356, 991357), 'plaster_cream': (991358, 991359)}


def _storeys(zt, h):
    """about 3 m each, over the middle of the ground round the walls (h): the low side of a slope is its foot"""
    return max(1, int(round((zt - (min(h) + max(h)) / 2) / 3.0)))


def halls(ground):
    """the buildings, as sfs97.halls: on ground(x, y) (the working datum), the roofs where the photos have them"""
    out = []
    for i, o, deg, L, W, z, pitch, style in GABLES:
        g = dict(id=i, o=o, deg=deg, L=L, W=W, eaves=z, pitch=pitch,
                 levels=_storeys(datum.up(*o, z), [ground(x, y) for x, y in sfs97._rect(o, deg, 0.0, L, 0.0, W)]))
        out.append(dict(sfs97.gabled(g, 'roof_slate', ground), style=style))
    for i, o, deg, rects, z, pitch, style in HIPS:
        eave, faces = sfs97._hips(rects, o, deg, pitch)
        p = list(Polygon(eave).buffer(-0.5, join_style=2).exterior.coords)[:-1]
        h, zt = [ground(x, y) for x, y in p], datum.up(*o, z)
        out.append(dict(sfs97._hall(i, p, _storeys(zt, h), min(h), max(h), zt, pitched=True, eave=sfs97._ring(eave),
                                    slopes=sfs97._rnd(faces, 'roof_slate')), style=style))
    for i, p, z, par, mat, style in FLATS:
        h, c = [ground(x, y) for x, y in p], Polygon(p).centroid
        zt = datum.up(c.x, c.y, z)
        out.append(dict(sfs97._hall(i, p, _storeys(zt, h), min(h), max(h), zt, parapet=par, roof_mat=mat), style=style))
        if i in PENTS:
            out[-1]['pents'] = [[x, y, L, W, round(math.radians(d), 4), h_] for x, y, L, W, d, h_ in PENTS[i]]
        else:
            out[-1]['bare'] = True
    wall = {i: w for w, q in WALLS.items() for i in q}
    for q in out:
        if q['style'] == 'city':
            q['home'] = True             # (no shop front: blender/generic.py)
        if q['id'] in wall:
            q['wall'] = wall[q['id']]
    (x, y), r = BOOTH['o'], BOOTH['r']
    hexa = lambda k: [(x + k * math.cos(math.radians(60 * a)), y + k * math.sin(math.radians(60 * a))) for a in range(6)]
    h, e = [ground(*q) for q in hexa(r - 0.5)], hexa(r)
    up = BOOTH['top'] - BOOTH['eaves']
    out.append(sfs97._hall(BOOTH['id'], hexa(r - 0.5), 1, min(h), max(h), datum.up(x, y, BOOTH['eaves']), pitched=True, eave=sfs97._ring(e),
                           slopes=sfs97._rnd([[(*a, 0.0), (*b, 0.0), (x, y, up)] for a, b in zip(e, e[1:] + e[:1])], 'roof_slate')))
    return out


# The big flat-roofed house and the tiled court house north-west of it, in the north patch (#378): OSM's outlines there had
# been drawn flat, a storey or more under the photos' roofs (tools/muak.py houses(), 992000 · 992005 - 992007: TAKEN, out of
# the list with a ghost each).  Corners from 26/14 and 27/15 of December 1996 and July 1997, the outlines laid back over
# eight photos.  BIG: (id, outline, the roof's height, the parapet)
TAKEN = (992000, 992005, 992006, 992007)
BIG = (991392, [(-68.9, 816.9), (-67.3, 815.5), (-64.9, 817.6), (-59.65, 812.2), (-62.2, 810.05), (-58.05, 805.75), (-60.25, 803.6), (-58.8, 801.95),
                (-67.7, 793.05), (-74.7, 800.0), (-72.4, 802.4), (-77.8, 808.0)], 78.3, 0.3)
# its four wings: (id, the ridge's west or north end, its way (deg), its length, the eaves' way out right and left of it,
# the eaves' height, the ridge's, the windows' sill).  The south one's two slopes are not alike.  The east one stands under
# trees: +-0.4 m
WINGS = [(991393, (-95.2, 820.0), 22.1, 9.2, 3.9, 4.95, 62.3, 65.2, 2.2),
         (991394, (-102.75, 838.1), 20.1, 8.75, 2.5, 2.4, 60.9, 62.0, 0.9),
         (991395, (-91.35, 841.6), -68.4, 12.3, 2.15, 2.15, 60.1, 61.1, 0.8),
         (991396, (-102.2, 830.8), -66.6, 6.25, 2.1, 2.3, 60.5, 61.5, 0.9)]
# their paved yard, 57.5 m in the photos (three places 57.4 - 57.7, its west edge 58.7): a slab on the ground, which is
# levelled under it (yard_pad) and eased into the slope round it over 4 m
COURT = (991397, [(-104.0, 840.4), (-95.3, 843.5), (-89.3, 842.4), (-84.8, 830.9), (-85.0, 819.9), (-93.9, 816.2), (-97.1, 824.6), (-101.6, 824.1),
                  (-104.2, 830.0)], 57.5)


def yard_pad():
    """(the yard's outline and 2 m round it, the ground's height under the slab) for muak.pads"""
    _, p, floor = COURT
    q = Polygon(p)
    return q.buffer(2.0, join_style=2), datum.up(q.centroid.x, q.centroid.y, floor - 0.05)


def court(ground):
    """BIG, WINGS and COURT, for the halls' very end (after halls(), whose looks are drawn in their order)"""
    i, p, z, par = BIG
    h, c = [ground(x, y) for x, y in p], Polygon(p).centroid
    zt = datum.up(c.x, c.y, z)
    # (three storeys: 9.8 m over its low side, whatever the slope's middle)
    out = [sfs97._hall(i, p, 3, min(h), max(h), zt, parapet=par, roof_mat='plaster_white', bare=True)]     # ('white': no water tank on it)
    i, p, floor = COURT
    q = Polygon(p).buffer(-0.45, join_style=2)
    c, ring = q.centroid, sfs97._ring(list(q.exterior.coords))
    h, zt = [ground(x, y) for x, y in ring], datum.up(c.x, c.y, floor)
    out.append(sfs97._hall(i, ring, 1, min(min(h), zt - 1.0), max(h), zt, parapet=0.02, roof_mat='concrete', bare=True, wall='concrete', plain=True,
                           blank=[[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] for a, b in zip(ring, ring[1:] + ring[:1])],
                           # (walked on: its rim under the walker's lowest wall ray, 0.1 m over the ground, and its wall to the walker shrunk away inside the south wing's)
                           collider=[[-90.6, 821.0], [-90.3, 821.0], [-90.3, 821.3]]))
    for i, o, deg, L, wr, wl, z, ridge, sill in WINGS:
        f, k, up = sfs97._frame(o, deg), 0.35, ridge - z
        eave = [f(0.0, -wr), f(L, -wr), f(L, wl), f(0.0, wl)]
        wall = list(Polygon(eave).buffer(-k, join_style=2).exterior.coords)[:-1]
        roof = [[(*f(0.0, -wr), 0.0), (*f(L, -wr), 0.0), (*f(L, 0.0), up), (*f(0.0, 0.0), up)],
                [(*f(L, wl), 0.0), (*f(0.0, wl), 0.0), (*f(0.0, 0.0), up), (*f(L, 0.0), up)]]
        ends = [[(*f(u, k - wr), 0.0), (*f(u, wl - k), 0.0), (*f(u, 0.0), up - 0.05)][::d] for u, d in ((L - k, 1), (k, -1))]
        out.append(dict(sfs97._hall(i, wall, 1, datum.up(c.x, c.y, floor), max(ground(x, y) for x, y in wall), datum.up(*f(L / 2, 0.0), z), pitched=True,
                                    eave=sfs97._ring(eave), slopes=sfs97._rnd(roof, 'roof_giwa') + sfs97._rnd(ends, 'plaster_white')),
                        style='city', home=True, wall='plaster_white', win=dict(sill=sill, head=0.5)))
    return out


def swap(halls_, ghosts):
    """TAKEN out of the halls' list, a ghost making each one's draws at its place (blender/build.py generic_halls)"""
    for i in TAKEN:
        k = next(k for k, b in enumerate(halls_) if b['id'] == i)
        assert all(g['at'] != k + 1 for g in ghosts), i           # (it would draw before this one)
        for g in ghosts:
            g['at'] -= g['at'] > k
        ghosts.append({**halls_.pop(k), 'at': k})


def outlines():
    return [Polygon(h.get('eave', h['footprint'])) for f in (halls, court) for h in f(lambda x, y: 40.0)]


# the carriageways of July 1997 (26/14 north, 27/15 east): (middle line, width)
ROADS = [
    # the lane up the hill from 연희동, to the yard where three cars stand
    ([(-203.0, 811.0), (-193.2, 804.0), (-187.6, 797.5), (-184.2, 789.2), (-175.8, 784.0), (-168.4, 777.6), (-161.0, 771.3), (-155.8, 768.2)], 6.0),
    ([(-155.8, 768.2), (-145.3, 766.0), (-134.7, 760.3), (-126.3, 756.0), (-119.0, 752.4), (-115.8, 745.0), (-114.0, 738.5)], 4.0),
    ([(-114.0, 740.0), (-112.4, 723.5)], 6.0),
    ([(-152.0, 771.5), (-141.0, 782.4), (-132.6, 789.2)], 5.5),
    # the school's own road round its north side, and on up to the house at (-67, 806)
    ([(-190.5, 714.5), (-181.0, 720.8), (-171.6, 722.4), (-157.9, 719.2), (-142.0, 717.6), (-131.6, 715.5), (-120.0, 712.8), (-107.4, 711.9),
      (-96.8, 714.0), (-86.3, 719.4), (-76.8, 724.5), (-71.0, 733.4), (-67.9, 744.0), (-66.3, 757.6), (-66.3, 764.0), (-69.0, 778.0),
      (-73.8, 787.0), (-79.5, 796.0)], 5.5),
    # ... down between the high block and the west gym to the road south of them
    ([(-135.0, 709.8), (-130.0, 707.8), (-126.8, 703.5), (-124.5, 697.0), (-122.6, 690.0), (-120.4, 680.0), (-118.2, 670.0), (-116.0, 660.0),
      (-114.6, 651.5)], 4.5),
    # the drive to the houses east of the school
    ([(107.0, 686.6), (114.4, 688.9), (122.0, 688.3)], 5.0),
    ([(120.5, 687.6), (128.2, 680.6), (134.8, 675.0), (141.2, 669.6), (147.0, 665.5)], 3.6),
    # the road past the flats, round its bend south of them (OSM's of today runs 6 - 8 m west of it there)
    ([(-175.0, 575.0), (-168.0, 563.0), (-163.5, 550.0), (-160.3, 539.0), (-159.6, 530.0), (-162.0, 522.0), (-168.0, 514.5), (-177.0, 507.3),
      (-186.0, 500.0), (-197.0, 491.0), (-211.0, 480.0), (-216.0, 474.8)], 7.6)]
# paved yards: the lanes' meeting, the yard behind the high block, the yard between the east houses and their car park
YARDS = [[(-160.0, 771.3), (-155.8, 764.5), (-143.2, 766.6), (-144.7, 771.3), (-141.0, 779.7), (-147.4, 778.7), (-153.7, 773.4)],
         [(-190.5, 715.5), (-186.3, 717.6), (-183.0, 713.4), (-157.9, 712.4), (-136.8, 710.3), (-132.6, 709.7), (-132.6, 707.1), (-164.2, 706.6),
          (-167.4, 707.6), (-174.7, 703.9), (-181.0, 706.0), (-189.5, 709.7)],
         [(146.7, 666.7), (171.7, 661.1), (173.9, 656.1), (172.8, 652.8), (158.9, 655.6), (151.7, 660.6), (148.3, 656.1), (147.8, 642.2),
          (137.8, 640.6), (135.6, 646.1), (141.1, 649.4), (142.8, 657.2), (145.6, 663.9)],
         [(98.0, 683.5), (104.5, 686.0), (107.0, 677.5), (112.5, 674.5), (113.5, 667.0), (100.0, 667.0)]]
LOT = Polygon([(-150.8, 726.5), (-150.8, 742.0), (-140.0, 746.0), (-131.0, 741.0), (-117.5, 741.0), (-116.5, 727.5), (-133.0, 726.0)])     # (rubble)
# OSM's ways of today that go: from the drive's bend on, in 355767267's yard; and at the road's bend south of the flats, from
# the first of these two points to the second
OLD_BEND = (116.0, 688.0)
OLD_WEST = ((-175.0, 575.0), (-165.0, 533.0), (-177.0, 506.0), (-211.0, 475.0))


def roads():
    """asphalt, clear of the halls"""
    g = unary_union([LineString(p).buffer(w / 2, cap_style='flat', join_style='round') for p, w in ROADS] + [Polygon(p) for p in YARDS])
    g = g.difference(unary_union(outlines() + sfs97.outlines()).buffer(0.4))
    return [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 2.0]


def _parts(p):
    """(what stays of this way of today's: point lists, what goes)"""
    q = [tuple(a[:2]) for a in p['pts']]
    near = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1]) < 2.5
    for i, a in enumerate(q):
        if near(a, OLD_BEND):
            return [q[:i + 1]] if i > 0 else [], [q[i:]]
    if len(q) == 2 and all(125.0 < a[0] < 131.0 and 620.0 < a[1] < 636.0 for a in q):
        return [], [q]
    hit = [i for i, a in enumerate(q) if any(near(a, b) for b in OLD_WEST)]
    if len(hit) >= 2 and hit[-1] - hit[0] == len(hit) - 1 and any(near(q[i], OLD_WEST[1]) for i in hit):
        i, j = hit[0], hit[-1]
        return [k for k in (q[:i + 1], q[j:]) if len(k) > 1], [q[i:j + 1]]
    return None


def old_roads(paths):
    """the parts of today's ways that 1997 does not have: to lawn"""
    g = [LineString(q).buffer(p['w'] / 2 + 1.0) for p in paths for r in [_parts(p)] if r for q in r[1] if len(q) > 1]
    return unary_union(g)


def repath(paths):
    """the ways the game's map reads: today's cut, the ROADS added (new dicts: the build's own list stays)"""
    out = []
    for p in paths:
        r = _parts(p)
        out += [p] if r is None else [dict(p, pts=[list(a) for a in q]) for q in r[0]]
    return out + [dict(kind='service', w=w, pts=[[round(x, 1), round(y, 1)] for x, y in q]) for q, w in ROADS]


# where the crowns stand edge to edge in the photos (off the houses, their lawns and the lanes)
WOODS = [Polygon([(-185.0, 777.0), (-171.0, 777.0), (-162.0, 768.5), (-165.0, 762.0), (-171.0, 757.0), (-171.0, 737.0), (-152.0, 737.0), (-152.0, 725.5),
                  (-178.0, 727.0), (-186.0, 740.0)]),
         Polygon([(-152.5, 764.0), (-140.0, 760.5), (-122.0, 751.5), (-118.5, 743.0), (-131.0, 743.0), (-140.0, 748.0), (-153.0, 744.0)]),
         Polygon([(-150.0, 725.0), (-116.5, 725.5), (-115.0, 721.0), (-104.0, 719.5), (-91.0, 720.5), (-97.0, 716.8), (-108.0, 715.5), (-133.0, 719.0), (-150.0, 721.5)]),
         Polygon([(-75.0, 738.0), (-71.5, 747.0), (-70.5, 763.0), (-76.0, 777.0), (-86.0, 776.0), (-84.0, 756.0), (-80.0, 750.0)]),
         Polygon([(-62.5, 728.0), (-24.0, 733.0), (-24.0, 798.0), (-40.0, 798.0), (-42.0, 772.0), (-50.0, 762.0), (-62.0, 766.0), (-63.5, 745.0)]),
         Polygon([(-112.0, 797.0), (-104.5, 797.0), (-105.0, 771.0), (-111.0, 766.0), (-120.0, 768.0), (-110.0, 777.0)]),
         # the bank between the flats and the school's road
         Polygon([(-203.5, 614.5), (-199.0, 613.0), (-185.0, 582.0), (-169.5, 548.0), (-172.0, 541.0), (-177.0, 547.0)]),
         # east: round the houses
         Polygon([(150.0, 684.0), (174.0, 678.0), (176.0, 693.0), (128.0, 697.0), (130.0, 688.0)]),
         Polygon([(116.0, 667.0), (122.0, 655.0), (121.0, 640.0), (122.0, 628.0), (84.0, 627.0), (86.0, 650.0), (116.0, 650.0)]),
         Polygon([(152.0, 636.0), (172.0, 634.0), (176.0, 612.0), (126.0, 604.0), (128.0, 614.0), (152.0, 618.0)])]
# rows: (from, to, how many, kind, size).  The tall ones between the school's paved yard and the field's west side: their
# crowns' middle in 26/14 and 27/15, the way of the trunks' shadows in December 1996; one dark mass of crowns some 20 m
# across, their tops at 81 - 86 m over ground at 62.5 m.  And the small ones on the bank between the flats and the road.
# How many and of what kind is a guess
ROWS = [((-146.8, 631.0), (-142.0, 548.0), 12, 'zelkova', 1.45), ((-200.5, 609.0), (-175.0, 549.0), 11, 'oak', 0.72)]


def floors(clear):
    """the woods' floor, clear of the halls and the roads (clear: more to stay off)"""
    off = unary_union([p.buffer(2.5) for p in outlines() + sfs97.outlines()] + [p.buffer(1.2) for p in roads()] + [clear])
    g = unary_union(WOODS).difference(off)
    return [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 12.0]


def trees(trees_, clear, fill):
    """the rows' trees and the woods', for the trees' very end (fill: muak.woods_fill, a stream of its own)"""
    out = []
    for (xa, ya), (xb, yb), n, sp, size in ROWS:
        for k in range(n):
            t = k / (n - 1)
            # (a little off the line and of each other's size, by the golden ratio: no stream)
            d, s = 0.5 * math.sin(2.4 * k), 1.0 + 0.09 * math.cos(3.9 * k)
            out.append([sp, round(xa + (xb - xa) * t + d, 2), round(ya + (yb - ya) * t, 2), round(size * s, 2), round((1.3 + 2.4 * k) % 6.28, 2)])
    return out + fill(unary_union(floors(clear)).buffer(-1.0), trees_ + out, seed=19977, spacing=7.5)
