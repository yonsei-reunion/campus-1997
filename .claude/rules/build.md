---
paths:
  - "tools/build_campus.py"
  - "tools/datum.py"
  - "tools/*97.py"
  - "tools/gate_town.py"
  - "tools/sinchon_rotary.py"
  - "tools/muak.py"
  - "tools/seomun.py"
  - "tools/dongmun.py"
  - "tools/west_ground.py"
  - "tools/make_textures.py"
  - "tools/make_shrub_textures.py"
  - "tools/prepare_web_textures.py"
  - "tools/webp_textures.py"
  - "tools/mobile_textures.py"
  - "tools/lite_textures.py"
  - "tools/bake_sun_shadows.mjs"
  - "tools/far_cells.mjs"
  - "blender/**"
---

# 생성 파일의 소스를 고칠 때

`tools/build_campus.py`(와 그것이 부르는 `tools/*97.py` 등) · `blender/` · 텍스처 도구를 고칠 때의 규칙이다. Claude Code 는 위 `paths` 의 파일을 열 때 이 파일을 함께 읽고, Codex 는 `CLAUDE.md` 「생성 파일과 다시 만들기」가 가리킬 때 직접 연다. 다시 만드는 절차는 `regen` 스킬에 있다.

- 다시 만드는 순서는 `TECH_NOTE.md` 「에셋 파이프라인」에 있다. 요약하면 `tools/build_campus.py` → `blender/build.py -- landmarks` → `-- buildings` → `-- landmarks` → `node tools/bake_sun_shadows.mjs <포트>` 이다.
- `campus.json` 은 두 벌이다. `data/campus.json` 은 Blender 가, `web/public/data/campus.json` 은 웹이 읽는다. 둘 다 `build_campus.py` 가 쓰니 자리 · 회전 값은 json 이 아니라 `build_campus.py` 에서 고친다.
  - 웹 사본에는 Blender 만 읽는 키(`build_campus.py` 의 `BLENDER_ONLY`: `med_west` · 덱 · `rnd_ghosts` 등)가 없다. 그 키를 읽는 도구는 `data/campus.json` 을 읽고, 게임이 새로 읽게 되면 목록에서 뺀다.
- `build_campus.py` 의 무작위 심기는 전역 `rng` 하나를 쓴다. 그래서 새 땅 · 길 하나가 캠퍼스 전체 나무를 옮길 수 있다.
  - 새 땅은 `PAV_PRE` / `ASPH_PRE` 뒤에 넣고, `rng` 를 뽑는 횟수를 지킨다.
  - 1997년에 없던 건물은 `GONE_1997` 로 뺀다. 그러면 `rnd_ghosts` 가 Blender 쪽 난수를 지킨다.
  - 다시 만든 뒤 나무 · 관목 · 소품 · 차를 자리로 비교해, 고친 곳에서 먼 변화가 없는지 본다.
- `build_campus.py` 는 위에서 아래로 한 번 도는 파일이고 차례가 곧 심기다. 되풀이되는 셈은 `tools/campuskit.py` 의 것을 쓴다.
  - 건물 · 마당의 틀은 `Frame(o, t, n)` · `Frame.turned(o, 각)`(`xy` · `uv` · `rect` · `poly`)
  - 0 ~ 1 의 부드러운 단계는 `smoothstep(t)`. 장소 모듈에 사본을 적지 않는다(`campuskit_test.py` 가 막음).
  - 5 m 격자의 높이를 읽으려면 `Grid(값, x0, y0, 간격, holds='sea' | 'work')`. 표가 해발을 담았는지 작업면을 담았는지는 `holds` 로 한 번만 적고, 읽을 때는 `.sea(x, y)`(해발)나 `.work(x, y)`(작업면)로 고른다. `bilinear(H, x0, y0, 간격)` 은 게임의 땅 `Hn` 을 그대로 읽는다.
  - 구역 안의 것을 빼려면 `outside(zone, 목록)`, 한 항목이 안에 있는지는 `in_zone(zone, 항목)`
  - 심은 것 하나를 제자리에서 고치려면 `find_at(목록, x, y, 종류)`. 그 자리에 없으면 멈춘다. 목록 번호(`trees[3011]`)로 새로 적지 않는다.
  - 새로 쓰는 파일은 `outputs.path(…)` · `outputs.rgb(…)` · `outputs.json(…)` 으로 낸다(직접 `open(…, 'w')` 하지 않음). 다 만든 데이터의 검사는 `tools/campus_out.py` 의 `check` 에 더한다.
  - 두 모듈을 고치면 `.venv/bin/python tools/campuskit_test.py` 를 돌린다.
- `build_campus.py` 의 「정문 둘레」부터 끝까지는 장소나 하는 일마다 함수 하나이고, 만든 바로 뒤에 그 차례로 부른다. 심기가 끝난 뒤의 땅은 `gate_ground97` … `north_patch`, 건물 목록과 평면은 `hall_list` … `road_surface`, `campus.json` 에 쓸 것과 장소마다의 마무리는 `write_out` … `eagle_side_way`, 주차 칸 ~ 땅 칠은 `park_lots` … `late_ground_paint`, 땅 지도는 `prune_walk_stubs` … `sfs97_halls`, 해발로는 `datum_field` … `settle_cars97` 이다. 최상위에는 손으로 맞추는 상수, 연석(`curb_runs`)의 상수, 파일로 내보내는 문장만 남아 있다.
  - 읽는 것은 인자로 받고, 뒤에서 읽는 것만 돌려준다. 임시 이름(`_h` · `q_`)은 함수 안에 둔다. 대문자 상수와 다른 함수는 전역 그대로 읽는다.
  - 앞의 함수가 읽는 전역(`_entry` 가 읽는 `_bp_all`)도 제자리에서 고친다(`_bp_all[:] = …`). 함수 안에서 다시 대입하면 앞의 함수는 옛 목록을 읽고, 오류는 나지 않는다.
  - 함수 안에서 `trees = […]` 처럼 다시 대입하면 밖의 목록은 그대로다. `trees[:] = …` 로 제자리에서 고치거나 돌려준다.
  - 새 단계를 더할 때도 이렇게 쓴다. 최상위에서 다시 대입되는 이름이 늘면 `campuskit_test.py` 가 실패한다.
  - 땅 `Hn` 은 인자로 받아 제자리에서 고친다(`Hn += …` · `Hn[…] = …`). `ground_h` · `harmonic_fill` · `jk_grade` 가 전역 `Hn` 을 읽으므로 새 배열로 바꾸지 않는다. 인자로 받지 않고 `Hn += …` 를 쓰면 지역 이름이 되어 멈춘다.
  - 아직 나누지 않은 곳: 「정문 둘레」 위의 심는 단계. 전역 `rng` 의 차례가 걸려 있어 마지막에 한다.
- `blender/build.py` 에 새 부분을 더할 때는 `@part('이름')` 을 단 함수로 쓴다. 관목 · 차 · 소품의 새 종류는 `SHRUBS` · `CARS` · `PROPS` 에, 캠퍼스의 새 구조물은 `SITE_WORKS` 에 더한다.
- 사람은 `blender/people/` 에 하는 일마다 파일 하나이고, 들어가는 파일은 `blender/characters.py` 다(명령은 그대로 `--python blender/characters.py -- p09`). 표 `PEOPLE` 은 `table.py` 에 있고, `tools/brow_frame.py` 가 그 글을 읽는다.
  - 파일끼리는 한쪽으로만 부른다: `table` ← `kit` ← `body` · `face` · `legs` ← `hair` · `skirts` ← `head` ← `tops` ← `person`. 거꾸로 부르면 순환 import 로 멈추므로, 둘이 함께 쓰게 된 함수는 `kit.py` 로 옮긴다.
  - 여러 파일이 고치는 전역(`MADE`)은 `kit.py` 에만 있다. 다른 파일에서 다시 대입하지 않고 제자리에서 고친다.
- `blender/landmarks/` 는 구역마다 파일 하나이고, 파일끼리는 부르지 않는다. 두 파일이 함께 쓰게 된 함수는 `kit.py` 로 옮긴다.
  - 새 건물은 제 구역의 파일에 쓰고 `__init__.py` 의 import 와 `BUILDERS` 에 더한다. 건물이 아닌 것은 import 와 `SITE_WORKS` 에 더한다. `landmarks.<이름>` 으로 밖에서 읽는 이름도 `__init__.py` 에 있어야 한다(`campuskit_test.py` 가 본다).
  - `rnd` · `WALK_FACES` · `ENTRANCES` 는 `kit.py` 에 하나만 있다. 다른 파일에서 다시 대입하면 그 파일만 다른 목록을 쓰게 되고 오류는 나지 않으므로, `append` · `del …[n:]` 로 제자리에서 고친다.
- 땅을 칠할 때는 `draw_line` / `draw_poly` 를 쓴다. 따로 그린 층은 `_ypaint` 로 칠하고 `_YN` 에 이름을 단 뒤 `splat_aa` 에 넣는다. 게임이 읽는 땅 지도는 이 기록을 8배로 다시 그린 것이다.
- `blender/materials.json` 은 손으로 맞춘 형식이라 글로 덧붙인다. 웹 사본 `web/public/data/materials.json` 은 json.dump 로 다시 쓴다. 웹 사본에 없는 재질은 자홍색으로 나온다.
- 나무와 잎 아틀라스(`vegetation.make_tree`, `make_textures.py`)는 씨앗이 `hash(str)` 라 프로세스마다 바뀐다. 전체를 다시 만들면 모든 나무가 바뀌니 새 이름만 만든다(`make_textures.py <이름>`).
- 잎 · 낙엽 PNG, PBR JPG, 관목 겉면 JPG(`hedge_*`: `make_shrub_textures.py` 가 함께 씀), 동상 JPG(`statues/`: `-- statues` 뒤에 `python tools/webp_textures.py`), 사람의 가까운 얼굴 PNG(`people/faces/`: `characters.py` 가 쓴 뒤 `python tools/webp_textures.py`)는 게임이 곁의 WebP 로 받는다. 텍스처 도구는 함께 쓰지만, 손으로 고친 파일은 `python tools/webp_textures.py` 를 돌린다(안 돌리면 원래 파일로 나감, PBR 은 `assets_src/` 원본에서 만듦). PBR 텍스처 · 하늘을 고치면 폰용 사본도 `python tools/mobile_textures.py` 로 다시 만든다(PBR 사본의 WebP 도 함께). 그 뒤 `python tools/lite_textures.py` 로 KTX2 사본(작은 텍스처 모드의 `*_lite.ktx2` 와 보통 모드의 폰이 받는 `*_phone.ktx2`: 잎 · 푸른 관목 · 거칠기 · 동상 ORM · 간판)을 다시 만든다(낡은 사본은 빌드가 내보내지 않고 그림으로 받음). `build_campus.py` 가 땅 지도(`ground_*`)를 다시 썼을 때도 `python tools/lite_textures.py` 를 돌린다(땅 지도의 사본이 낡음). 구운 해 그림자(`sun_shadow.webp` · `sun_ground.webp`)는 무손실 WebP 가 곧 원본이고 PNG 는 없다. 그것이나 환경광(`env_1k_nosun.hdr`)을 손으로 고쳤으면 `python tools/first_textures.py` 로 시작 전에 받는 사본도 다시 만든다(`bake_sun_shadows.mjs` 는 함께 만듦).
- 건물 · 랜드마크 GLB 를 다시 만들면 `node tools/far_cells.mjs <포트>` 로 작은 텍스처 모드의 칸 대역 모델(`web/public/assets/models/far/`)도 다시 만든다. GLB 와 맞지 않으면 그 폰에서 250 m 밖의 건물이 보이지 않는다.
- `tools/build_campus.py` 와 `blender/` 는 **작업면**(해발 + `tools/datum.py` 의 `tilt(x, y)`) 위에서 땅을 깔고 메시를 짓고, 내보낼 때 뺀다. 무작위 심기 · 길 단면 · 창과 텍스처의 자리가 그 면에서 정해져 있어서다.
  - 소스의 절대 높이는 해발로, 자리와 함께 적고 읽는 곳에서 올린다(`datum.up(x, y, z)` · `datum.up3` · `datum.up_at` · `datum.up_uv`). 측량 표고를 쓸 때도 같다. 주석의 높이도 해발로 적는다.
  - 기울기 · 먼 두 곳의 높이차를 상수로 둘 때는 작업면의 값임을 곁에 적는다(해발에서는 동쪽으로 0.52 %p, 북쪽으로 0.25 %p 작다).
  - `build_campus.py` 안의 `Hn` · `ground_h()` 와 `blender/` 의 `CAMPUS` · `ground()` 는 작업면의 값이고, `data/terrain_*.npy` · `campus.json` · GLB 는 해발이다(작업면이 필요한 도구는 `datum.to_work`).
  - `campus.json` 에 절대 높이 필드를 새로 더하면 `datum.heights()` 에 그 필드와 자리 규칙을 한 줄 더한다. 빠뜨리면 그 숫자만 작업면 값으로 남는다.
  - 건물은 한 값(`buildings[].tilt`)으로 내려가 기울지 않고, 발치 7.5 m 의 땅이 함께 내려간다. 건물이 아닌데 수평이어야 하는 것(코트 · 객석 · 긴 담)은 `build_campus.py` 끝의 `_dz_zones` 에 더한다.
  - 다시 만든 뒤 `Y97_WORK_DUMP=<폴더>` 로 받은 작업면의 결과를 전과 비교하면(잎마다 같아야 함) 심기가 흔들리지 않았는지 한 번에 알 수 있다.

