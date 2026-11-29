# 기준점으로 카메라를 푼다: fit.py <photo> [--loo] [--save] [--k1] [--prior z=76:3,roll=0:1]
# 기준점: pts_<photo>.json = [{"n": 이름, "X": [x, y, z], "px": [u, v], "s": 화소 시그마(기본 1.5), "use": "uv"|"u"|"v", "off": true(빼 둠)}]
import sys, json, math
import numpy as np
from scipy.optimize import least_squares
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import proj

NAMES = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'f']


def load(photo):
    return [q for q in json.load(open(f'{proj.HERE}/pts_{photo}.json')) if not q.get('off')]


def resid(par, pts, W, H, prior, usek1, p0):
    p = par[:7]
    k1 = par[7] if usek1 else 0.0
    X = np.array([q['X'] for q in pts], float)
    uv = proj.project(p, X, W, H, k1)
    r = []
    for q, (u, v) in zip(pts, uv):
        s = q.get('s', 1.5)
        use = q.get('use', 'uv')
        if 'u' in use:
            r.append((u - q['px'][0]) / s)
        if 'v' in use:
            r.append((v - q['px'][1]) / s)
    for k, (m, s) in prior.items():
        r.append((par[NAMES.index(k)] - m) / s)
    r = np.array(r)
    r[np.isnan(r)] = 1e3
    return r


def solve(photo, pts, p0, prior=None, usek1=False, loss='linear'):
    W, H = proj.size(photo)
    prior = prior or {}
    x0 = list(p0) + ([0.0] if usek1 else [])
    best = None
    for f0 in (x0[6], x0[6] * 0.7, x0[6] * 1.4):
        xx = list(x0)
        xx[6] = f0
        try:
            s = least_squares(resid, xx, args=(pts, W, H, prior, usek1, p0), loss=loss, f_scale=2.0, x_scale=[10, 10, 5, 1, 1, 1, 100] + ([0.1] if usek1 else []))
        except Exception as e:
            continue
        if best is None or s.cost < best.cost:
            best = s
    return best


def report(photo, pts, s, usek1):
    W, H = proj.size(photo)
    p = s.x[:7]
    k1 = s.x[7] if usek1 else 0.0
    uv = proj.project(p, np.array([q['X'] for q in pts], float), W, H, k1)
    rr = []
    for q, (u, v) in zip(pts, uv):
        du, dv = u - q['px'][0], v - q['px'][1]
        use = q.get('use', 'uv')
        print(f"  {q['n']:<34s} {q['px'][0]:7.1f} {q['px'][1]:7.1f}  du {du:+6.1f} dv {dv:+6.1f}  {use if use != 'uv' else ''}")
        if 'u' in use:
            rr.append(du)
        if 'v' in use:
            rr.append(dv)
    rms = float(np.sqrt(np.mean(np.square(rr))))
    J = s.jac
    dof = max(1, len(s.fun) - len(s.x))
    try:
        cov = np.linalg.inv(J.T @ J) * (2 * s.cost / dof)
        sd = np.sqrt(np.diag(cov))
    except Exception:
        sd = np.full(len(s.x), np.nan)
    print('  cam: ' + ', '.join(f'{n} {v:.2f}±{e:.2f}' for n, v, e in zip(NAMES, p, sd)) + (f', k1 {k1:.4f}±{sd[7]:.4f}' if usek1 else ''))
    print(f'  rms {rms:.2f} px ({len(rr)} obs), max {np.max(np.abs(rr)):.1f}')
    return rms, sd


if __name__ == '__main__':
    photo = sys.argv[1]
    a = sys.argv[2:]
    usek1 = '--k1' in a
    prior = {}
    for i, v in enumerate(a):
        if v == '--prior':
            for t in a[i + 1].split(','):
                k, ms = t.split('=')
                m, sg = ms.split(':')
                prior[k] = (float(m), float(sg))
    pts = load(photo)
    p0 = json.load(open(f'{proj.HERE}/init.json'))[photo]
    s = solve(photo, pts, p0, prior, usek1)
    rms, sd = report(photo, pts, s, usek1)
    if '--loo' in a:
        print('  leave-one-out:')
        P = []
        for i in range(len(pts)):
            s2 = solve(photo, pts[:i] + pts[i + 1:], list(s.x[:7]), prior, usek1)
            P.append(s2.x[:7])
            print(f"   -{pts[i]['n']:<32s} " + ' '.join(f'{v:8.2f}' for v in s2.x[:7]))
        P = np.array(P)
        print('   range: ' + ', '.join(f'{n} {P[:, i].min():.1f}~{P[:, i].max():.1f}' for i, n in enumerate(NAMES)))
    if '--save' in a:
        f = f'{proj.HERE}/cams.json'
        import os
        C = json.load(open(f)) if os.path.exists(f) else {}
        C[photo] = dict(p=[round(float(v), 4) for v in s.x[:7]], k1=float(s.x[7]) if usek1 else 0.0, rms=round(rms, 2), n=len(pts),
                        sd=[round(float(v), 3) for v in sd[:7]])
        json.dump(C, open(f, 'w'), indent=1)
        print('  saved')
