"""Hand-modelled 1997 landmarks, a file for each part of the campus and kit.py for what they share.  Every builder
returns a list of MeshBuilders in world coordinates (local frames are applied through MeshBuilder.xf).

  kit             shared pieces, and the package's state (rnd, WALK_FACES, OVER_FACES, ENTRANCES)
  central         중앙도서관, 학생회관, 활천대, 광복관, 연세한글탑
  aud_cent        대강당, 백주년기념관, 루스채플, 광혜원, 노천극장
  stone_halls     언더우드관, 스팀슨관, 아펜젤러관, 성암관, 교육관, 용재관
  yeonhui_daewoo  연희관, 대우관, 제2인문관 공사장
  eng             공학관, 공학원 공사장
  med_east        의료원 서쪽, 동문회관, 한국어학당, 동문, 성산로의 육교 둘
  north           북문, 서문, 청송대 개울
  grounds         courts, pitch, parking bays, road paint

Below: the names read from outside the package (`landmarks.<name>`) and the halls' builders.  A hall goes into BUILDERS
(campus.json style 'lm:<key>'; tools/campus_out.py reads the keys as text), anything else into build.py's SITE_WORKS.
"""
from .kit import (arch_points, arch_fill, edge_P, flat_wall, glass_run, rod, ivy_patch, WALK_FACES, OVER_FACES, local_ground,
                  walk_mesh, stair_flight, ENTRANCES, bar, glazed_door, vestibule, shopfront, wall_holes, reveal)
from .central import library, union_annex, union, fountain, kwangbok, hangeul_tower
from .aud_cent import centennial, auditorium, chapel, hanok, amphitheater, aud_bank, music_stair
from .stone_halls import (underwood, seongam, gyoyuk, stimson, appenzeller, underwood_steps, yongjae, yj_bank_stair,
                          yj_ramp, yj_bank_wall)
from .yeonhui_daewoo import daewoo, yeonhui, daewoo_annex, jh_site, mill_site
from .eng import engineering, eng_stone, gongwon_site, eng_hall
from .med_east import med_west, alumni_flights, dongmun, footbridges, kli, alumni
from .north import seomun, seomunway, north_gate_frame, north_gate_lodge, north_toll, stream
from .grounds import basketball_court, yard_hoops, jokgu_court, field_pitch, parking_lines, road_paint, tennis

BUILDERS = {'library': library, 'union': union, 'union_annex': union_annex, 'centennial': centennial, 'underwood': underwood, 'eng_hall': eng_hall,
            'stimson': stimson, 'appenzeller': appenzeller, 'auditorium': auditorium, 'chapel': chapel,
            'engineering': engineering, 'hanok': hanok, 'yongjae': yongjae, 'none': lambda: [],
            'daewoo': daewoo, 'daewoo_annex': daewoo_annex, 'yeonhui': yeonhui, 'kwangbok': kwangbok,
            'seongam': seongam, 'gyoyuk': gyoyuk,
            'north_gate_n': lambda: north_gate_frame(991041), 'north_gate_s': lambda: north_gate_frame(991042),
            'north_gate_lodge': north_gate_lodge, 'kli': kli, 'alumni': alumni}
