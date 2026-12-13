"""농구 시합 안내 영상(약 1분 15초): intro.mjs --segments pickup_segments.js 가 찍은 장면을 잇고 소리를 붙여 MP4 로.

  .venv/bin/python tools/trailer/pickup_video.py <녹화 폴더> trailer/pickup.mp4 [--no-audio] [--crf 18]

- 순서는 아래 CLIPS. 장면 사이는 0.4 초 겹쳐 번지게(XF) 잇는다. 자막은 프레임에 이미 들어 있다.
- 소리:
  - 배경 음악은 여기서 합성한다(이 영상만의 가락: 바장조 92 BPM 의 느긋한 그루브). 도입(성구의 블록 → 드리블 →
    덩크)은 첫 마디부터 북을 치고, 블록(표시 block)에 북을 한 번 세게. 덩크가 느려지는 동안(표시 jump 부터)은 북을
    빼고 화음만, 덩크가 들어가는 때(표시 dunk)에 심벌과 함께 다시
  - 게임의 소리(공 튀김 · 림 · 백보드 · 그물 · 받기 · 호루라기 · 운동화)는 녹음하지 않고, 장면이 프레임마다 남긴 표시
    (sfx_<이름>[@세기])에 web/src/pickup.js 의 Sfx 와 같은 소리를 합성해 놓는다
  덩크의 소리(slam · letGo · land)는 게임과 같은 web/src/dunksynth.js 를 node 로 돌려 받는다
- <녹화 폴더>/seq/ 에 이은 프레임(심볼릭 링크, 번지는 곳만 새 그림)을, <녹화 폴더>/pickup.wav 에 소리를 둔다.
"""
import json
import math
import os
import shutil
import subprocess
import sys
import wave

import numpy as np
from PIL import Image

SRC = os.path.abspath(sys.argv[1])
OUT = os.path.abspath(sys.argv[2])
NO_AUDIO = '--no-audio' in sys.argv
CRF = sys.argv[sys.argv.index('--crf') + 1] if '--crf' in sys.argv else '18'
FPS = 30
XF = 12
SR = 48000

CLIPS = ['p_open', 'p_pick', 'p_check', 'p_pass', 'p_shot1', 'p_shot3', 'p_fake', 'p_cross', 'p_screen', 'p_layup', 'p_end']
FADE_IN, FADE_OUT = 0.4, 1.4


def meta(seg):
    return json.load(open(os.path.join(SRC, seg, 'meta.json')))


# ---------------------------------------------------------------- 프레임을 잇기
clips = [(seg, 0, meta(seg)['frames']) for seg in CLIPS]
seq = os.path.join(SRC, 'seq')
shutil.rmtree(seq, ignore_errors=True)
os.makedirs(seq)
path = lambda seg, i: os.path.join(SRC, seg, f'{i:05d}.jpg')
out_i = 0
starts = []
for k, (seg, fa, fb) in enumerate(clips):
    first = fa + (XF if k else 0)
    starts.append((out_i - (XF if k else 0)) / FPS)
    last = fb - (XF if k + 1 < len(clips) else 0)
    for i in range(first, last):
        os.symlink(path(seg, i), os.path.join(seq, f'{out_i:06d}.jpg'))
        out_i += 1
    if k + 1 < len(clips):
        nseg, na, _ = clips[k + 1]
        for j in range(XF):
            u = (j + 1) / (XF + 1)
            u = u * u * (3 - 2 * u)
            im = Image.blend(Image.open(path(seg, last + j)).convert('RGB'), Image.open(path(nseg, na + j)).convert('RGB'), u)
            im.save(os.path.join(seq, f'{out_i:06d}.jpg'), quality=95)
            out_i += 1
TOTAL = out_i / FPS
ends = starts[1:] + [TOTAL]
print(f'{out_i} frames, {TOTAL:.1f} s')
for (seg, fa, fb), s, e in zip(clips, starts, ends):
    print(f'  {s:6.1f} - {e:6.1f}  {seg} [{fa}:{fb}]')


def events():
    """(초, 이름, 세기): 영상에 들어간 표시 모두. 번지는 곳은 앞 장면의 것만(뒤 장면의 첫 XF 프레임은 건너뜀)."""
    out = []
    for k, (seg, fa, fb) in enumerate(clips):
        lo = fa + (XF if k else 0)
        hi = fb                                                  # (앞 장면은 번지는 끝까지)
        for m in meta(seg)['marks']:
            if not lo <= m['frame'] < hi:
                continue
            t = starts[k] + (m['frame'] - fa) / FPS
            for s in m['mark'].split(','):
                name, _, g = s.partition('@')
                out.append((t, name, float(g) if g and g != 'long' else (2.0 if g == 'long' else 1.0)))
    return sorted(out)


# ---------------------------------------------------------------- 소리 만들기
rng = np.random.default_rng(1997)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def adsr(n, a, d, s, r, hold):
    t = np.arange(n) / SR
    g = np.where(t < a, t / max(a, 1e-4), np.where(t < a + d, 1 - (1 - s) * (t - a) / d, s))
    return g * np.clip((hold + r - t) / r, 0, 1)


def saw(f, t, k=12):
    return sum(np.sin(2 * math.pi * f * j * t) / j for j in range(1, k + 1)) * 0.55


def sq(f, t, k=7):
    return sum(np.sin(2 * math.pi * f * j * t) / j for j in range(1, 2 * k, 2)) * 0.8


def bandnoise(n, f0, f1, q=1.0):
    """잡음을 f0 → f1 로 옮겨 가는 대역으로(주파수 영역에서 깎음)."""
    x = rng.standard_normal(n)
    X = np.fft.rfft(x)
    fr = np.fft.rfftfreq(n, 1 / SR)
    fc = math.sqrt(f0 * f1)
    bw = fc / max(q, 0.2)
    X *= np.exp(-0.5 * ((fr - fc) / bw) ** 2)
    y = np.fft.irfft(X, n)
    return y / (np.abs(y).max() + 1e-9)


def inst(kind, m=0, dur=0.2):
    if kind == 'kick':
        n = int(0.42 * SR); t = np.arange(n) / SR
        ph = 2 * math.pi * np.cumsum(42 + 100 * np.exp(-t * 26)) / SR
        return np.sin(ph) * np.exp(-t * 7) + 0.2 * rng.standard_normal(n) * np.exp(-t * 200)
    if kind == 'snare':
        n = int(0.3 * SR); t = np.arange(n) / SR
        x = 0.6 * rng.standard_normal(n) * np.exp(-t * 18)
        x = x - np.concatenate([[0], x[:-1]]) * 0.5
        return x + 0.45 * np.sin(2 * math.pi * 190 * t) * np.exp(-t * 24)
    if kind == 'hat':
        n = int(0.08 * SR); t = np.arange(n) / SR
        x = rng.standard_normal(n)
        x = x - np.concatenate([[0], x[:-1]])
        return 0.3 * x * np.exp(-t * 60)
    if kind == 'crash':
        n = int(2.4 * SR); t = np.arange(n) / SR
        x = rng.standard_normal(n)
        x = x - np.concatenate([[0], x[:-1]])
        return 0.35 * x * np.exp(-t * 2.0)
    f = hz(m)
    if kind == 'bass':
        n = int((dur + 0.06) * SR); t = np.arange(n) / SR
        return (np.sin(2 * math.pi * f * t) + 0.3 * np.sin(4 * math.pi * f * t) * np.exp(-t * 6)) * adsr(n, 0.006, 0.12, 0.65, 0.05, dur)
    if kind == 'keys':   # (전자 피아노: 사인과 종 같은 배음)
        n = int((dur + 0.5) * SR); t = np.arange(n) / SR
        x = np.sin(2 * math.pi * f * t) + 0.25 * np.sin(2 * math.pi * 2 * f * t) * np.exp(-t * 3) + 0.12 * np.sin(2 * math.pi * 7 * f * t) * np.exp(-t * 14)
        return x * adsr(n, 0.004, 0.6, 0.45, 0.45, dur)
    if kind == 'pad':
        n = int((dur + 1.2) * SR); t = np.arange(n) / SR
        return sum(saw(f * d, t, 5) for d in (0.996, 1.0, 1.004)) / 3 * adsr(n, 0.5, 0.5, 0.8, 1.2, dur)
    if kind == 'lead':
        n = int((dur + 0.25) * SR); t = np.arange(n) / SR
        vib = 1 + 0.003 * np.sin(2 * math.pi * 5 * t) * np.clip(t / 0.3, 0, 1)
        ph = 2 * math.pi * np.cumsum(f * vib) / SR
        return (np.sin(ph) + 0.2 * np.sin(2 * ph)) * adsr(n, 0.02, 0.15, 0.7, 0.2, dur)
    raise ValueError(kind)


# 덩크의 소리: 게임이 쓰는 web/src/dunksynth.js 를 node 로 돌려 받음(두 채널을 섞어 한 채널로). 덩크마다 두 가지를 번갈아
DUNK_JS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../web/src/dunksynth.js')
_dunk = {}


def dunk_sound(kind, made, seed):
    key = (kind, made, seed)
    if key not in _dunk:
        call = {'slam': f'slam({SR}, {{ made: {str(made).lower()}, seed: {seed} }})', 'letGo': f'release({SR}, {{ seed: {seed} }})', 'land': f'land({SR}, {{ seed: {seed} }})'}[kind]
        js = (f"import('{DUNK_JS}').then((m) => {{ const c = m.{call}, x = new Float32Array(c[0].length);"
              " for (let i = 0; i < x.length; i++) x[i] = (c[0][i] + c[1][i]) / 2; process.stdout.write(Buffer.from(x.buffer)); })")
        _dunk[key] = np.frombuffer(subprocess.run(['node', '-e', js], capture_output=True, check=True).stdout, dtype=np.float32).astype(float) * 0.9
    return _dunk[key]


_dunk_n = {}


# 게임의 소리(web/src/pickup.js Sfx 를 옮김)
def sfx(name, k=1.0):
    if name in ('slam', 'letGo', 'land'):
        i = _dunk_n[name] = _dunk_n.get(name, -1) + 1
        return dunk_sound(name, k >= 0.5, i % 2 + 1)
    if name == 'bounce':
        n = int(0.16 * SR); t = np.arange(n) / SR
        ph = 2 * math.pi * np.cumsum(210 * (95 / 210) ** np.clip(t / 0.11, 0, 1)) / SR
        return 0.32 * k * np.sin(ph) * np.exp(-t / 0.035) + 0.16 * k * bandnoise(n, 1100, 1700, 0.7) * np.exp(-t / 0.008)
    if name == 'rim':
        n = int(0.6 * SR); t = np.arange(n) / SR
        return sum(g * np.sin(2 * math.pi * f * t) * np.exp(-t / (d / 3)) for f, g, d in ((412, 0.22, 0.22), (1096, 0.14, 0.3), (2314, 0.07, 0.16)))
    if name == 'board':
        n = int(0.25 * SR); t = np.arange(n) / SR
        ph = 2 * math.pi * np.cumsum(170 * (110 / 170) ** np.clip(t / 0.14, 0, 1)) / SR
        return 0.4 * np.sin(ph) * np.exp(-t / 0.045)
    if name == 'swish':
        n = int(0.35 * SR); t = np.arange(n) / SR
        return 0.3 * bandnoise(n, 2600, 5200, 0.8) * np.clip(t / 0.02, 0, 1) * np.exp(-np.clip(t - 0.02, 0, None) / 0.07)
    if name == 'catch':
        n = int(0.08 * SR); t = np.arange(n) / SR
        return 0.2 * bandnoise(n, 700, 1150, 0.6) * np.exp(-t / 0.013)
    if name == 'scuff':
        n = int(0.14 * SR); t = np.arange(n) / SR
        return 0.07 * k * bandnoise(n, 1500, 2400, 1.2) * np.clip(t / 0.003, 0, 1) * np.exp(-t / 0.025)
    if name == 'whistle':
        steps = 9 if k == 2.0 else 5
        n = int((steps * 0.045 + 0.1) * SR); x = np.zeros(n)
        for i in range(steps):
            m = int(0.075 * SR); t = np.arange(m) / SR
            a = int(i * 0.045 * SR)
            x[a:a + m] += sq(2870 if i % 2 else 2750, t, 3) * 0.05 * adsr(m, 0.004, 0.01, 1, 0.03, 0.03)
        return x
    if name == 'buzzer':
        n = int(1.0 * SR); t = np.arange(n) / SR
        return sum(saw(f, t, 14) for f in (196, 198.5)) * 0.07 * adsr(n, 0.01, 0.01, 1, 0.12, 0.85)
    if name == 'beep':
        n = int(0.16 * SR); t = np.arange(n) / SR
        return sq(880, t) * 0.05 * adsr(n, 0.004, 0.01, 1, 0.05, 0.1)
    return None


BPM = 92
BEAT = 60 / BPM
BAR = 4 * BEAT
# 바장조: Fmaj7 · Em7(A7) · Dm7 · Gm7-C7 을 되풀이
PROG = [(41, (64, 69, 72, 76)), (45, (64, 67, 71, 74)), (38, (65, 69, 72, 76)), (43, (65, 70, 74, 77))]
TUNE = [
    [(81, 1.5), (79, .5), (77, 1), (76, 1)], [(76, 2), (0, 1), (74, 1)],
    [(77, 1), (79, 1), (81, 1.5), (84, .5)], [(82, 3), (0, 1)],
]


def music(n, slow, dunk, hits=()):
    L, R = np.zeros(n + SR * 6), np.zeros(n + SR * 6)

    def put(x, at, gain, pan=0.0):
        i = int(round(at * SR))
        if i >= n or i + len(x) <= 0:
            return
        if i < 0:
            x, i = x[-i:], 0
        x = x[:len(L) - i]
        L[i:i + len(x)] += x * gain * (1 - pan) / 2 * 2 ** 0.5
        R[i:i + len(x)] += x * gain * (1 + pan) / 2 * 2 ** 0.5

    quiet = lambda t: slow[0] - 0.1 <= t < dunk
    b = 0
    t0 = 0.3
    synced = False
    while t0 < n / SR - 1.5 * BAR:
        bass, ch = PROG[b % 4]
        drums = not quiet(t0)
        for m, pan in zip(ch, (-0.35, -0.1, 0.1, 0.35)):
            put(inst('pad', m - 12, BAR), t0, 0.035, pan)
        # 전자 피아노: 박 2 와 4 앞에서 엇박으로
        for j in (0.0, 1.5, 2.5):
            for m, pan in zip(ch, (-0.3, -0.1, 0.1, 0.3)):
                put(inst('keys', m, BEAT * 0.8), t0 + j * BEAT, 0.035, pan)
        if not quiet(t0):
            for j, (dj, mm) in enumerate(((0, 0), (1.5, 0), (2.5, 7), (3.5, 12))):
                put(inst('bass', bass + mm, BEAT * 0.7), t0 + dj * BEAT, 0.3)
        if drums:
            for j in range(4):
                if j in (0, 2):
                    put(inst('kick'), t0 + j * BEAT, 0.5)
                if j in (1, 3):
                    put(inst('snare'), t0 + j * BEAT, 0.26)
            put(inst('kick'), t0 + 2.75 * BEAT, 0.3)
            for j in range(8):
                sw = 0.06 if j % 2 else 0          # (8 분음표를 조금 끌어 스윙)
                put(inst('hat'), t0 + j * BEAT / 2 + sw, 0.14 if j % 2 else 0.09, 0.3)
        if b >= 2 and not quiet(t0):
            u = 0
            for m, d in TUNE[(b - 2) % 4]:
                if m:
                    put(inst('lead', m, d * BEAT * 0.9), t0 + u * BEAT, 0.07, 0.15)
                u += d
        b += 1
        t0 += BAR
        # (덩크가 들어가면 그 자리에서 다시: 마디를 덩크에 맞춤)
        # 한 번만: t0 = dunk 뒤의 dunk + BAR - BAR 가 반올림으로 dunk 보다 작으면 끝없이 되돌아감
        if not synced and t0 > dunk > t0 - BAR and dunk > slow[0]:
            put(inst('crash'), dunk, 0.45)
            put(inst('kick'), dunk, 0.6)
            t0 = dunk
            synced = True
    # (블록: 북을 한 번 세게)
    for h in hits:
        put(inst('kick'), h, 0.7)
        put(inst('snare'), h, 0.34)
    # 끝 화음
    for j, m in enumerate((53, 60, 64, 69, 72)):
        put(inst('pad', m, 3.0), t0 + j * 0.02, 0.06, (j - 2) * 0.2)
        put(inst('keys', m + 12, 2.0), t0 + j * 0.06, 0.06, (j - 2) * 0.2)
    put(inst('bass', 41, 3.0), t0, 0.3)
    return np.stack([L[:n], R[:n]], axis=1)


if not NO_AUDIO:
    n = int(TOTAL * SR)
    ev = events()
    jumps = [t for t, nm, _ in ev if nm == 'jump']
    dunks = [t for t, nm, _ in ev if nm == 'dunk']
    slow = (jumps[0], dunks[0]) if jumps and dunks else (1e9, 1e9)
    print(f'dunk slow {slow[0]:.2f} - {slow[1]:.2f} s')
    mix = music(n, slow, slow[1], [t for t, nm, _ in ev if nm == 'block']) * 0.75
    counts = {}
    for t, nm, g in ev:
        if not nm.startswith('sfx_'):
            continue
        x = sfx(nm[4:], g)
        if x is None:
            continue
        counts[nm] = counts.get(nm, 0) + 1
        i = int(t * SR)
        x = x[:max(0, n - i)]
        mix[i:i + len(x)] += (x * 1.6)[:, None]
    print('sfx', counts)
    t = np.arange(n) / SR
    mix *= (np.clip(t / FADE_IN, 0, 1) * np.clip((TOTAL - t) / FADE_OUT, 0, 1))[:, None]
    peak = np.abs(mix).max()
    mix *= min(1.0, 0.89 / peak)
    wav = os.path.join(SRC, 'pickup.wav')
    with wave.open(wav, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())
    print('sound ->', wav, f'peak {peak:.2f}')

vf = f'fade=t=in:st=0:d={FADE_IN},fade=t=out:st={TOTAL - FADE_OUT:.3f}:d={FADE_OUT},format=yuv420p'
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-stats', '-framerate', str(FPS), '-i', os.path.join(seq, '%06d.jpg')]
if not NO_AUDIO:
    cmd += ['-i', os.path.join(SRC, 'pickup.wav')]
cmd += ['-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF, '-profile:v', 'high', '-r', str(FPS), '-g', '60']
if not NO_AUDIO:
    cmd += ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest']
cmd += ['-movflags', '+faststart', OUT]
os.makedirs(os.path.dirname(OUT), exist_ok=True)
subprocess.run(cmd, check=True)
print('->', OUT, f'{os.path.getsize(OUT) / 1e6:.1f} MB')
