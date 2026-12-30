"""스쿠터 태워주기(web/src/scooter.js)의 코스 선을 1997년 찻길에서 뽑아 web/src/scooterroutes.js 에 쓴다.

    .venv/bin/python tools/scooter_route.py

세 구간뿐이고 코스 넷은 그것을 잇는다(web/src/scooterrules.js COURSES).
  sinchon  신촌 로터리의 북쪽 어귀 → 신촌 거리 → 굴다리 → 성산로를 건너 → 정문 안
  sangdae  정문 안 → 백양로 → 용재관 · 아펜젤러관 옆 찻길 → 한경길 → 연희관 동쪽 길 → 상대신관 앞
  muak     상대신관 앞 → 상대신관 서쪽 · 뒤 찻길 → 고개 → 헤어핀 → 북문 갈림 → 서쪽 학사길 → 무악학사 앞
선은 찻길 가운데에서 오른쪽으로 비킨 우측통행 차로다. 신촌 거리만은 북쪽으로 가는 두 차로(campus.json town.lanes)의 사이다:
신호에 선 차 사이로 지나간다. 백양로와 그 갈림은 차가 도는 고리(campus.json traffic), 북문 길은
tools/muak.py 의 1997년 선, 나머지는 campus.json paths 의 찻길 선을 쓴다. 길을 옮겨 다시 만들었으면 이것도 다시 돌린다.
"""
import json, os, sys
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import muak

C = json.load(open(os.path.join(ROOT, 'web/public/data/campus.json')))
SOFT = 2.6            # 모퉁이를 둥글리는 정도(가우스 시그마, m)
STEP = 1.0


def resample(pts, step=STEP):
    p = np.asarray(pts, float)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    keep = np.r_[True, np.diff(d) > 1e-6]
    p, d = p[keep], d[keep]
    s = np.linspace(0, d[-1], max(2, int(round(d[-1] / step)) + 1))
    return np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]


def right(pts, off):
    """the line `off` m to the right of the way it goes"""
    p = resample(pts)
    t = np.gradient(p, axis=0)
    t /= np.hypot(t[:, 0], t[:, 1])[:, None]
    o = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(off)), off) if np.ndim(off) else np.full(len(p), off)
    return p + np.c_[t[:, 1], -t[:, 0]] * o[:, None]


def smooth(p, sigma=SOFT):
    p = resample(p)
    n = int(4 * sigma / STEP)
    k = np.exp(-0.5 * (np.arange(-n, n + 1) * STEP / sigma) ** 2)
    k /= k.sum()
    a = 2 * p[0] - p[n:0:-1]
    b = 2 * p[-1] - p[-2:-n - 2:-1]
    q = np.r_[a, p, b]
    return np.c_[np.convolve(q[:, 0], k, 'valid'), np.convolve(q[:, 1], k, 'valid')]


def thin(p, tol=0.06):
    """Douglas - Peucker"""
    keep, todo = {0, len(p) - 1}, [(0, len(p) - 1)]
    while todo:
        i, j = todo.pop()
        if j - i < 2:
            continue
        a, d = p[i], p[j] - p[i]
        L = np.hypot(*d) or 1
        e = np.abs((p[i + 1:j, 0] - a[0]) * d[1] - (p[i + 1:j, 1] - a[1]) * d[0]) / L
        k = int(e.argmax())
        if e[k] > tol:
            k += i + 1
            keep.add(k)
            todo += [(i, k), (k, j)]
    return p[sorted(keep)]


def near(p, q):
    return int(np.hypot(p[:, 0] - q[0], p[:, 1] - q[1]).argmin())


def sinchon(to):
    """신촌 로터리의 북쪽 어귀에서 to(정문 안, sangdae 의 첫 점)까지"""
    # (북쪽으로 가는 차로 둘: 굴다리 밑 y -488 에서 끝나는 신호 1 의 차로. 동쪽 것이 바깥 차로)
    ends = [np.array(l['pts']) for l in C['town']['lanes'] if l.get('stops') and not l.get('ss') and abs(l['pts'][-1][1] + 488) < 1]
    ys = np.arange(-918.0, -488.0, 4.0)
    lane = {}
    for p in ends:
        q = p[near(p, (-93.0, -925.0)):]
        lane.setdefault(round(q[-1][0], 1), np.interp(ys, q[:, 1], q[:, 0]))
    assert len(lane) == 2, lane.keys()
    mid = np.c_[np.mean(list(lane.values()), axis=0), ys]
    # 굴다리를 나와 성산로를 비스듬히 건너 정문의 오른쪽 찻길로
    R = C['baekyangro']
    gate = right(R['pts'], R['median'] + R['lane'] * 0.5)
    i = near(gate, to)
    return np.r_[mid, [(-90.8, -470.0), (-91.2, -455.0)], gate[near(gate, (-103.0, -400.0)):i]]


def sangdae():
    R, by = C['baekyangro'], resample(C['baekyangro']['pts'])
    loop = np.array(next(L for L in C['traffic']['loops'] if L['name'] == 'hangyeong')['pts'])
    lane = R['median'] + R['lane'] * 0.5
    i0, i1 = near(by, (-101.5, -380.0)), near(by, loop[0])
    s = np.arange(len(by)) * STEP
    # (정문 안 초소를 차처럼 0.5 m 더 비켜 지나감: main.js roundBooth)
    round_ = np.clip(1 - (np.abs(s - R['booth']['s']) - 4) / 12, 0, 1)
    up = right(by, lane + 0.5 * round_ * round_ * (3 - 2 * round_))[i0:i1 - 6]
    turn = near(loop[:len(loop) // 2], (110.5, 279.5))        # (세워 둔 차 줄이 끊긴 x 104 ~ 113 에서 꺾음)
    # 연희관 동쪽 길 → 상대별관 앞 → 왼쪽으로 꺾어 상대신관 앞(두 길의 오른쪽 차로)
    north = right([(107.9, 293.0), (111.9, 310.1), (118.8, 335.6), (132.1, 379.3), (137.7, 396.5), (142.4, 412.5)], [1.3, 1.3, 1.3, 0.6])
    # (상대별관 앞에 세워 둔 차는 왼쪽으로, 상뜰 모퉁이의 연석 섬은 오른쪽으로 비켜 크게 돈다)
    corner = resample([(145.6, 424.5), (147.4, 431.0), (150.2, 438.5), (150.6, 442.0)])
    front = right([(142.0, 448.0), (112.0, 455.8)], 1.3)
    return np.r_[up, loop[:turn], north, corner, front]


def to_muak(start):
    back = right([(106.0, 457.4), (80.5, 463.9)], [1.3, 0.6])
    west = right([(78.6, 471.0), (83.8, 485.7), (89.1, 504.0)], -0.3)     # (건물 벽이 길 동쪽 가까이)
    behind = right([(94.0, 510.2), (120.8, 532.2), (123.7, 534.6), (147.1, 547.2), (179.7, 563.6), (189.3, 567.0)], [0.0, 0.8, 1.3, 1.3])
    road = muak.road()['p']
    road = resample(road[near(road, (203.0, 575.0)):])
    # (헤어핀 아래 (106, 853) 둘레는 비탈의 발치가 오른쪽 차로까지 내려와 있어 가운데로)
    hill = right(road, 1.4 - 1.7 * np.exp(-0.5 * (np.hypot(road[:, 0] - 108, road[:, 1] - 850) / 14.0) ** 2))
    dorm = next(l for n, l, _, _ in muak.lanes97() if n == 'west')['p']
    end = near(dorm, (137.5, 1154.2))
    # (폭 4 m 인 서쪽 학사길은 가운데 가까이)
    return np.r_[[start], back, west, behind, hill[:-9], right(dorm[9:end + 1], 0.5)]


def main():
    up = sangdae()
    muak_ = to_muak(up[-1])
    # (한 선으로 이어 둥글린 뒤 정문 안과 상대 앞에서 자른다: 멈추지 않고 지나가는 이음매가 꺾이지 않게)
    full = smooth(np.r_[sinchon(up[0]), up, muak_])
    i, j = near(full, up[0]), near(full, up[-1])
    legs = {'sinchon': full[:i + 1], 'sangdae': full[i:j + 1], 'muak': full[j:]}
    out = ['// 스쿠터 태워주기의 세 구간: 1997년 찻길의 오른쪽 차로(캠퍼스 좌표 [x, y], m). tools/scooter_route.py 가 쓴다: 손으로 고치지 않는다.',
           'export const LEGS = {']
    for k, p in legs.items():
        q = thin(p)
        n = np.hypot(*np.diff(q, axis=0).T).sum()
        print(f'{k}: {len(q)} points, {n:.0f} m, {q[0].round(1)} -> {q[-1].round(1)}')
        out.append(f"  {k}: [{','.join(f'[{x:.1f},{y:.1f}]' for x, y in q)}],")
    out.append('};')
    with open(os.path.join(ROOT, 'web/src/scooterroutes.js'), 'w') as f:
        f.write('\n'.join(out) + '\n')


if __name__ == '__main__':
    main()
