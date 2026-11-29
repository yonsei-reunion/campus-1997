# 52188 과 같은 자리에서 찍은 사진의 카메라: SIFT 짝의 호모그래피로 52188 의 화소를 옮기고, 자리를 묶은 채 방향 · 초점을 맞춤
# hcam.py <photo> [--save]
import sys, json, os
import numpy as np, cv2
from scipy.optimize import least_squares
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import proj
REF = '52188'
photo = sys.argv[1]
m = np.load(f'{proj.HERE}/match_{REF}_{photo}.npz')
pa, pb, inl, H = m['pa'], m['pb'], m['inl'], m['H']
# 호모그래피를 안쪽 점으로 다시 맞춤(최소제곱)
H2, _ = cv2.findHomography(pa[inl], pb[inl], 0)
q = cv2.perspectiveTransform(pa[inl][None].astype(np.float64), H2)[0]
r = q - pb[inl]
print(f'{photo}: H inliers {inl.sum()}, rms {np.sqrt((r**2).sum(1).mean()):.2f} px')
Wa, Ha = proj.size(REF)
for nm, sel in [('far  (52188 y<200)', pa[inl][:, 1] < 200), ('mid  (200-330)', (pa[inl][:, 1] >= 200) & (pa[inl][:, 1] < 330)), ('lane (330-400)', (pa[inl][:, 1] >= 330) & (pa[inl][:, 1] < 400)), ('near (>400)', pa[inl][:, 1] >= 400)]:
    if sel.sum() >= 2:
        print(f'   {nm}: n={sel.sum()}, mean ({r[sel,0].mean():+.2f}, {r[sel,1].mean():+.2f}), sd ({r[sel,0].std():.2f}, {r[sel,1].std():.2f})')
p0, k1 = proj.cam(REF)
# 52188 화면의 격자 -> 광선 위 먼 점 -> 새 사진 화소
us, vs = np.meshgrid(np.linspace(20, Wa - 20, 14), np.linspace(20, Ha - 20, 10))
P3, T = [], []
for u, v in zip(us.ravel(), vs.ravel()):
    C, w = proj.ray(REF, u, v)
    P3.append(C + w * 1000.0)
    T.append(cv2.perspectiveTransform(np.array([[[u, v]]], np.float64), H2)[0, 0])
P3, T = np.array(P3), np.array(T)
W, Hh = proj.size(photo)
ok = (T[:, 0] > -200) & (T[:, 0] < W + 200) & (T[:, 1] > -200) & (T[:, 1] < Hh + 200)
def res(x):
    p = list(p0[:3]) + list(x)
    return (proj.project(p, P3[ok], W, Hh) - T[ok]).ravel()
best = None
for f0 in (1000, 1400, 2000, 700):
    s = least_squares(res, [p0[3], p0[4], 0.0, f0])
    if best is None or s.cost < best.cost:
        best = s
rr = res(best.x).reshape(-1, 2)
p = [float(v) for v in list(p0[:3]) + list(best.x)]
print('   cam (자리는 52188): yaw %.2f pitch %.2f roll %.2f f %.1f; 호모그래피와의 차 rms %.2f px, max %.2f' % (*best.x, np.sqrt((rr**2).sum(1).mean()), np.abs(rr).max()))
if '--save' in sys.argv:
    f = f'{proj.HERE}/cams.json'
    C = json.load(open(f))
    C[photo] = dict(p=[round(v, 4) for v in p], k1=0.0, via=REF, H=[[float(v) for v in row] for row in H2], H_inliers=int(inl.sum()), H_rms=round(float(np.sqrt((r**2).sum(1).mean())), 2), pin_rms=round(float(np.sqrt((rr**2).sum(1).mean())), 2))
    json.dump(C, open(f, 'w'), indent=1)
