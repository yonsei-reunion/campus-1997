# 두 사진 사이의 SIFT 짝과 호모그래피: match.py <ref> <photo>  -> match_<ref>_<photo>.npz
import sys, numpy as np, cv2
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import proj
a, b = sys.argv[1], sys.argv[2]
A = cv2.imread(f'{proj.DL}/{a}.jpg'); B = cv2.imread(f'{proj.DL}/{b}.jpg')
def feats(im):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    g = cv2.resize(g, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    g = cv2.createCLAHE(2.0, (8, 8)).apply(g)
    s = cv2.SIFT_create(nfeatures=20000, contrastThreshold=0.02)
    k, d = s.detectAndCompute(g, None)
    return np.array([p.pt for p in k]) / 2, d
ka, da = feats(A); kb, db = feats(B)
m = cv2.BFMatcher().knnMatch(da, db, k=2)
good = [x for x, y in m if x.distance < 0.75 * y.distance]
pa = np.array([ka[g.queryIdx] for g in good]); pb = np.array([kb[g.trainIdx] for g in good])
print(len(ka), len(kb), 'matches', len(good))
H, mask = cv2.findHomography(pa, pb, cv2.RANSAC, 3.0)
inl = mask.ravel() == 1
print('H inliers', inl.sum())
F, mF = cv2.findFundamentalMat(pa, pb, cv2.FM_RANSAC, 1.5, 0.999)
inF = mF.ravel() == 1
print('F inliers', inF.sum())
q = cv2.perspectiveTransform(pa[None].astype(np.float64), H)[0]
r = q - pb
for nm, sel in [('H-inl', inl), ('F-inl', inF)]:
    print(nm, 'resid vs H: rms %.2f' % np.sqrt((r[sel] ** 2).sum(1).mean()))
# 잔차(시차)를 사진 a 의 세로 자리별로
for y0 in range(0, A.shape[0], 100):
    s = inF & (pa[:, 1] >= y0) & (pa[:, 1] < y0 + 100)
    if s.sum() >= 3:
        print(f'  y {y0}-{y0+100}: n={s.sum()}, mean d=({r[s,0].mean():+.2f}, {r[s,1].mean():+.2f}), sd=({r[s,0].std():.2f}, {r[s,1].std():.2f})')
np.savez(f'{proj.HERE}/match_{a}_{b}.npz', pa=pa, pb=pb, inl=inl, inF=inF, H=H)
