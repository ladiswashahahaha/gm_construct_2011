#!/usr/bin/env python3
"""Builds assets/sfx from real recordings (animals, eating, coughing, creaking wood).

Every source is a CC0 freesound.org clip, taken from the ESC-50 collection on GitHub
(github.com/karolpiczak/ESC-50), whose LICENSE file lists the licence of each clip.
usage: build-sounds.py <folder with the ESC-50 .wav files> [out folder]      needs numpy, scipy, soundfile, ffmpeg
"""
import os, subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100
SRC, OUT = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'assets', 'sfx')
R = np.random.default_rng(11)

def L(name, a=0, b=5):
    x, _ = sf.read(f'{SRC}/{name}.wav'); return fade(x[int(a * SR):int(b * SR)])
def fade(x, i=0.006, o=0.02):
    x = x.copy(); n, m = min(len(x), int(i * SR)), min(len(x), int(o * SR)); x[:n] *= np.linspace(0, 1, n); x[len(x) - m:] *= np.linspace(1, 0, m); return x
def norm(x, p=0.9): return x * p / (np.abs(x).max() + 1e-9)
def sp(x, r):  # play at r times the speed, pitch goes with it
    n = int(len(x) / r); return np.interp(np.arange(n) * r, np.arange(len(x)), x)
def bend(x, r0, r1):  # speed glides from r0 to r1
    pos = [0.0]; r = np.linspace(r0, r1, int(len(x) / min(r0, r1))); p = np.cumsum(r); return np.interp(p[p < len(x)], np.arange(len(x)), x)
def f(x, kind, hz, order=2): return sosfilt(butter(order, hz, kind, fs=SR, output='sos'), x)
def sat(x, g): return np.tanh(norm(x, 1) * g) / np.tanh(g)
def add(d, x, t, g=1.0):
    i = int(t * SR); n = min(len(x), len(d) - i)
    if n > 0: d[i:i + n] += x[:n] * g
def new(t): return np.zeros(int(t * SR))
def room(x, t=1.2, wet=0.25, dark=3500):  # a big dark space
    n = int(t * SR); ir = f(R.standard_normal(n) * np.exp(-np.arange(n) / SR * 6.9 / t), 'low', dark); ir /= np.sqrt((ir ** 2).sum()); w = fftconvolve(np.pad(x, (0, n)), ir); y = np.pad(x, (0, len(w) - len(x))) + w * wet; return y
def env(x, pts):  # volume curve as (time, level) points
    t = np.arange(len(x)) / SR; return x * np.interp(t, [p[0] for p in pts], [p[1] for p in pts])

# ---- short wet grains, cut at their onsets
def grains(name, k=0.22, lo=0.05):
    x = f(L(name), 'high', 60); w = int(0.01 * SR); e = np.abs(x[:len(x) // w * w].reshape(-1, w)).max(1); out = []; i = 1
    while i < len(e) - 8:
        if e[i] > e.max() * k and e[i] > 1.9 * e[max(0, i - 4):i].mean():
            j = i + 1
            while j < len(e) and j - i < 34 and e[j] > e[i:j].max() * lo * 3: j += 1
            if j - i > 3: out.append(norm(fade(x[max(0, (i - 1) * w):j * w], 0.003, 0.03), 1))
            i = j
        else: i += 1
    return out
WET = sum((grains(n) for n in ['3-169907-A-29', '5-204114-A-29', '5-207836-A-29', '5-207836-B-29', '5-207836-C-29', '5-207836-D-29', '1-87565-A-29', '2-122763-B-29', '4-210593-A-29']), [])
SPLASH = grains('4-174797-A-15') + grains('3-164593-A-15')
BONE = grains('2-123712-A-33', 0.3) + grains('3-94355-A-33', 0.3) + grains('3-103401-A-33', 0.4)
print(len(WET), 'wet', len(SPLASH), 'splash', len(BONE), 'bone grains')
pick = lambda a: a[R.integers(len(a))]
def thump(t=0.35, hz=62): n = int(t * SR); x = np.arange(n) / SR; return np.sin(6.2832 * hz * x * np.exp(-x * 2.5)) * np.exp(-x * 14)
def squelch(t, rate, seed_gain=1.0, lo=0.38, hi=0.75):  # a stream of wet flesh, `rate` grains a second
    d = new(t + 1); n = int(t * rate)
    for _ in range(n): add(d, sp(pick(WET), R.uniform(lo, hi)), R.uniform(0, t), R.uniform(0.25, 1) ** 1.6 * seed_gain)
    return f(d, 'low', 5200)[:int(t * SR)]
def crack(): d = new(0.5); [add(d, sp(pick(BONE), R.uniform(0.55, 0.95)), R.uniform(0, 0.09) * k, 1 / (k + 1)) for k in range(3)]; add(d, sp(pick(WET), 0.6), 0.03, 0.5); add(d, thump(0.2, 90), 0, 0.5); return sat(d, 1.6)

PIG = ['2-158746-A-2', '2-158746-B-2', '2-158746-C-2']
GROWL = [L(PIG[0], 0, 2.05), L(PIG[0], 2.45, 3.3), L(PIG[1], 1.85, 2.75), L(PIG[2], 0, 0.85), L(PIG[2], 1.1, 1.8), L('5-234145-A-28', 2.2, 3.3)]
def growl(i):
    x = GROWL[i % len(GROWL)]; a = bend(x, R.uniform(0.5, 0.62), R.uniform(0.36, 0.46)); d = new(len(a) / SR + 0.3); add(d, norm(a), 0); add(d, norm(sp(x, 0.31)), 0.02, 0.5); add(d, norm(squelch(len(a) / SR, 9)), 0, 0.45); return room(sat(f(d, 'high', 45), 1.8), 0.9, 0.2, 2200)
SQUEAL = [L('1-260640-A-2', 0, 1.95), L('1-260640-C-2', 0.65, 2.7), L('1-260640-C-2', 3.3, 5), L('1-260640-B-2', 1.7, 2.65)]
COW = [L('5-194899-B-3', 0.05, 2.5), L('5-194899-C-3', 0.6, 2.5), L('5-194899-D-3', 0.6, 2.25)]
CAT = [L('4-133047-B-5', 2.3, 3.2), L('3-146972-A-5', 0, 1.0)]; STAB = L('3-233151-A-2', 0, 1.7)
def scream(i, t=3.4):  # several throats at once: squeals and bellows slowed into one human-sized voice
    d = new(t + 0.2)
    for k, (r0, r1, g) in enumerate([(0.5, 0.66, 1), (0.66, 0.52, 0.8), (0.4, 0.44, 0.6)]):
        x = SQUEAL[(i + k) % 4]; y = bend(x, r0, r1); add(d, env(norm(y), [(0, 0.2), (0.35, 1), (len(y) / SR - 0.5, 1), (len(y) / SR, 0)]), 0.05 + k * 0.19, g)
    for k, r in enumerate((0.92, 0.7)): y = bend(COW[(i + k) % 3], r * 0.9, r * 1.12); add(d, norm(y), 0.0 + k * 0.4, 0.95)
    add(d, norm(bend(STAB, 0.6, 0.45)), 0.3, 0.7); add(d, norm(bend(CAT[i % 2], 0.42, 0.36)), 0.5, 0.45); add(d, norm(squelch(t, 14)), 0, 0.35)
    return room(env(sat(f(d, 'high', 70), 2.6), [(0, 0.5), (0.5, 1), (t - 0.7, 0.85), (t, 0)]), 1.8, 0.3, 4200)
def gasp(i):
    src = [('2-87799-A-24', 0.3, 1.5), ('5-184871-A-24', 0.1, 1.3), ('4-157296-A-24', 2.7, 4.3), ('3-112557-A-23', 2.5, 4.1)][i]; x = norm(sp(L(*src), 0.72)); d = new(len(x) / SR + 0.2); add(d, x, 0); add(d, norm(sp(L(*src), 0.5)), 0.05, 0.4); add(d, norm(squelch(len(x) / SR, 7)), 0, 0.3); return room(f(d, 'low', 4000), 1, 0.3)

def periodic(t, fn):  # a loop that joins with itself: the tail is folded over the head
    x = fn(t + 2.0); n, m = int(t * SR), int(2.0 * SR); w = np.sin(np.linspace(0, np.pi / 2, m)); y = x[:n].copy(); y[:m] = y[:m] * w + x[n:n + m] * w[::-1]; return y
def smear(x, t, win=0.35):  # stretch a recording into a still, breathing chord
    n = int(win * SR) // 2 * 2; h = n // 2; w = np.hanning(n); d = np.zeros(int(t * SR) + n)
    for i, o in enumerate(range(0, int(t * SR), h)):
        p = int((len(x) - n) * (0.5 - 0.5 * np.cos(6.2832 * o / (t * SR)))); s = np.abs(np.fft.rfft(x[p:p + n] * w)); d[o:o + n] += np.fft.irfft(s * np.exp(1j * R.uniform(0, 6.2832, len(s)))) * w
    return norm(d[:int(t * SR)])
def wet_loop(t):
    b = L('1-30709-C-23'); d = norm(squelch(t, 15)); br = np.tile(sp(b, 0.55), 3); add(d, norm(f(br, 'low', 1500)), 0, 0.35)
    for k in range(int(t / 1.1)): add(d, norm(bend(GROWL[k % 6], 0.42, 0.34)), k * 1.1 + R.uniform(0, 0.5), 0.3)
    return sat(d, 1.5)
def drone(t): return norm(f(smear(sp(COW[1], 0.27), t), 'low', 420) + 0.7 * f(smear(sp(GROWL[0], 0.3), t, 0.6), 'low', 300) + 0.10 * f(smear(sp(SQUEAL[1], 0.33), t, 0.8), 'band', [500, 1500]))
def chase(t):
    rumble = norm(f(smear(sp(GROWL[2], 0.22), t, 0.5), 'low', 220)); high = norm(f(smear(sp(SQUEAL[0], 0.5), t, 0.5), 'band', [700, 2600])); d = 0.8 * rumble + 0.16 * high; s = 0.5
    for k in range(int(t / s)): add(d, thump(0.4, 52), k * s, 0.95); add(d, thump(0.3, 46), k * s + 0.17, 0.6)
    return sat(d, 1.3)

def mutate():  # 7 s: wet shifting, bones, a growl that climbs, then it screams
    T = 7.0; d = new(T + 1.5)
    for a, b, r, g in [(0, 2, 7, 0.45), (1.2, 4, 15, 0.7), (3, 6.4, 24, 0.9)]: add(d, norm(fade(squelch(b - a, r), 0.3, 0.3)), a, g)
    t = 0.5; gap = 0.75
    while t < 5.3: add(d, norm(crack()), t, R.uniform(0.6, 1)); t += gap * R.uniform(0.6, 1.3); gap *= 0.88
    for a, i in [(0.8, 5), (2.0, 2), (3.1, 0)]: add(d, norm(growl(i)), a, 0.6 + a * 0.08)
    add(d, norm(gasp(1)), 1.7, 0.5); add(d, norm(scream(0, 2.9)), 4.6, 1.5); return sat(d, 1.5)

os.makedirs(OUT, exist_ok=True)
def save(name, x, peak=0.9, rate='80k', loop=False):
    x = norm(f(np.asarray(x), 'high', 28), peak)
    if loop: x = np.concatenate([x, x[:int(0.5 * SR)]])  # spare tail so the player can loop inside the file
    else: x = fade(x, 0.002, 0.03)
    p = f'/tmp/_{name}.wav'; sf.write(p, x, SR); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-ac', '1', '-b:a', rate, f'{OUT}/{name}.mp3'], check=True); os.remove(p)
def hit(big):
    d = new(0.7); add(d, thump(0.4, 70), 0, 0.9 if big else 0.6); add(d, sp(pick(SPLASH), R.uniform(0.4, 0.6)), 0, 0.5)
    for k in range(5 if big else 3): add(d, sp(pick(WET), R.uniform(0.42, 0.8)), 0.01 + 0.05 * k * R.random(), 0.8 / (1 + k * 0.4))
    return sat(f(d, 'low', 4800), 1.7)
for i in range(4): save(f'flesh{i}', hit(True)); save(f'slap{i}', hit(False)[:int(0.5 * SR)])
for i in range(5): save(f'crack{i}', crack())
for i in range(6): save(f'growl{i}', growl(i))
for i in range(4): save(f'gasp{i}', gasp(i))
for i in range(3): save(f'scream{i}', scream(i))
for i in range(3): save(f'tear{i}', room(sat(squelch(1.5, 16), 1.8), 0.6, 0.15))
save('mutate', mutate(), rate='112k')
save('wet', periodic(9, wet_loop), loop=True); save('drone', periodic(14, drone), rate='56k', loop=True); save('chase', periodic(8, chase), loop=True)
# the sandbox tools, also from recordings, so nothing beeps
drop = norm(L('3-156907-A-15', 0.35, 0.6)); can = norm(L('3-147342-A-34', 0, 0.4)); save('pop', sp(drop, 0.8), 0.7); save('undo', sp(drop, 0.62)[::-1], 0.6); save('freeze', sp(can, 1.1), 0.6)
print(sum(os.path.getsize(f'{OUT}/{x}') for x in os.listdir(OUT)) // 1000, 'KB in', len(os.listdir(OUT)))
