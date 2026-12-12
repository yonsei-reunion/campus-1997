# python3 tools/body_summary.py <dir of tools/body_measure.py json> [ids...]: a table of body measures, a column a
# person (cm, 고증 4.13.7).  Heights are over the shoe's bottom: take the foot joint's (joints['Foot.L']) off for
# the barefoot ones.  Girths are of the clothes as worn.
import json, sys, os, glob

d = sys.argv[1]
ids = sys.argv[2:] or sorted(os.path.basename(p)[:-5] for p in glob.glob(d + '/p??.json'))
WOMEN = {'p09', 'p10', 'p11', 'p12', 'p13', 'p14', 'p15', 'p17'}


def near(rows, z):
    return min(rows, key=lambda r: abs(r['z'] - z))


def chin(prof):
    """the lowest point of the chin on the profile down the middle: under the lips, before it falls back to the throat"""
    # (the profile runs up the throat and jumps forward at the chin: the last such jump of 2.5 cm in 1 cm)
    best = None
    for i in range(len(prof) - 5):
        if prof[i][1] - prof[i + 5][1] > 0.025 and prof[i][0] < prof[-1][0] - 0.15:
            best = i
    if best is None:
        return None, None
    y1 = prof[best + 5][1]
    j = next(k for k in range(best, best + 6) if prof[k][1] < y1 + 0.012)
    return prof[j][0], None


def row(pid):
    r = json.load(open(f'{d}/{pid}.json'))
    H = r['stature']
    J = r['joints']
    zc, znose = chin(r['profile'])
    o = dict(id=pid, H=H * 100)
    o['head'] = (r['hair_top'] - zc) * 100 if zc else 0
    o['heads'] = H / (r['hair_top'] - zc) if zc else 0
    o['chin'] = zc * 100 if zc else 0
    hs = [x for x in r['face'] if x['z'] > (zc or 0) + 0.14]
    o['head_w'] = max(x['all'] for x in hs) * 100
    o['head_d'] = max(x['back'] - x['front'] for x in r['face'] if x['z'] > (zc or 0) + 0.10) * 100
    sk = [x for x in r['face'] if (zc or 0) + 0.04 < x['z'] < (zc or 0) + 0.12]
    o['face_w'] = max(x['face'] for x in sk) * 100 if sk else 0
    o['jaw_w'] = min((x for x in r['face'] if x['z'] > (zc or 0) + 0.025), key=lambda x: x['z'])['face'] * 100
    nk = [x for x in r['head_skin'] if J['Neck'][2] + 0.01 < x['z'] < (zc or J['Head'][2]) - 0.01]
    o['neck_g'] = min(x['g'] for x in nk) * 100 if nk else 0
    o['neck_w'] = min(x['w'] for x in nk) * 100 if nk else 0
    zs = J['UpperArm.L'][2]
    o['sh_joint'] = (J['UpperArm.L'][0] - J['UpperArm.R'][0]) * 100
    o['sh_h'] = max((x['z'] for x in r['outline'] if x['w'] > 0.30 and x['z'] > zs), default=0) * 100
    o['bidelt'] = max(x['w'] for x in r['outline'] if zs - 0.12 < x['z'] < zs + 0.03) * 100
    zch = zs - 0.10
    c = near(r['trunk'], zch)
    o['chest_w'], o['chest_d'], o['chest_g'] = c['w'] * 100, c['d'] * 100, c['g'] * 100
    zb = 0.72 * H
    b = max((x for x in r['trunk'] if zb - 0.04 < x['z'] < zb + 0.04), key=lambda x: x['d'])
    o['bust_w'], o['bust_d'], o['bust_g'] = b['w'] * 100, b['d'] * 100, b['g'] * 100
    zh = J['UpperLeg.L'][2]
    ws = [x for x in r['trunk'] if zh + 0.08 < x['z'] < zb - 0.05]
    w = min(ws, key=lambda x: x['g'])
    o['waist_w'], o['waist_d'], o['waist_g'], o['waist_h'] = w['w'] * 100, w['d'] * 100, w['g'] * 100, w['z'] * 100
    hp = [x for x in r['trunk'] if (r['crotch'] or zh - 0.08) < x['z'] < zh + 0.05]
    h = max(hp, key=lambda x: x['w'])
    o['hip_w'], o['hip_d'], o['hip_g'], o['hip_h'] = h['w'] * 100, h['d'] * 100, h['g'] * 100, h['z'] * 100
    o['crotch'] = (r['crotch'] or 0) * 100
    o['hipj'] = zh * 100
    o['knee'] = J['LowerLeg.L'][2] * 100
    L = r['leg']
    zk = J['LowerLeg.L'][2]
    th = [x for x in L if x['z'] > (r['crotch'] or zh - 0.08) - 0.05]
    o['thigh_g'] = max(x['g'] for x in th) * 100 if th else 0
    o['midthigh_g'] = near(L, (zk + (r['crotch'] or zh - 0.08)) / 2)['g'] * 100
    o['knee_g'] = near(L, zk)['g'] * 100
    cf = [x for x in L if zk - 0.22 < x['z'] < zk - 0.06]
    o['calf_g'] = max(x['g'] for x in cf) * 100
    an = [x for x in L if 0.07 < x['z'] < 0.16]
    o['ankle_g'] = min(x['g'] for x in an) * 100
    A = r['armL']
    g = lambda part, f: next((x for x in A if x['part'] == part and abs(x['f'] - f) < 0.01), None)
    for k, part, f in (('uarm', 'upper', 0.5), ('elbow', 'fore', 0.0), ('farm', 'fore', 0.3), ('wrist', 'fore', 0.9), ('wrist1', 'fore', 1.0)):
        x = g(part, f)
        o[k + '_g'] = x['g'] * 100 if x else 0
        o[k + '_w'] = min(x['side'], x['fore_aft']) * 100 if x else 0
    o['uarm_l'], o['farm_l'] = r['arm_lenL'][0] * 100, r['arm_lenL'][1] * 100
    o['elbow_h'], o['wrist_h'], o['tip_h'] = J['LowerArm.L'][2] * 100, J['Wrist.L'][2] * 100, (r['fingertipL'] or 0) * 100
    o['hand'] = (r['hand_farL'] or 0) * 100
    o['foot_l'], o['foot_w'] = (r['foot_len'] or 0) * 100, (r['foot_w'] or 0) * 100
    return o


rows = [row(p) for p in ids]
keys = [k for k in rows[0] if k != 'id']
print('%-10s' % '' + ' '.join('%6s' % r['id'] for r in rows))
for k in keys:
    print('%-10s' % k + ' '.join('%6.1f' % r[k] for r in rows))
for name, grp in (('men', [r for r in rows if r['id'] not in WOMEN]), ('women', [r for r in rows if r['id'] in WOMEN])):
    if grp:
        print(name, ' '.join('%s=%.1f' % (k, sum(r[k] for r in grp) / len(grp)) for k in keys))
json.dump(rows, open(d + '/summary.json', 'w'))
