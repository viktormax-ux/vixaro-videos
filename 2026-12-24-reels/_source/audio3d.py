"""Original music + sound effects for the locker clip. Everything is synthesised here, so there is nothing to license.
Usage: python audio3d.py meta.json out.wav [voice.wav]      meta.json comes from `node render3d.js meta`
All times come from clip/timeline.js (T, BANG), so sound and picture always match. 120 BPM.
"""
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
meta = json.load(open(sys.argv[1])); T = meta['T']; BANG = meta['BANG']; DUR = meta['duration']
N = int(DUR * SR); L = N + 3 * SR
BEAT, S16 = .5, .125


# ------------------------------------------------------------------ tools
def ax(d): return np.arange(int(d * SR)) / SR
def flt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
def lp(x, f, o=2): return flt(x, 'low', f, o)
def hp(x, f, o=2): return flt(x, 'high', f, o)
def bp(x, a, b, o=2): return flt(x, 'band', [a, b], o)
def rg(seed): return np.random.default_rng(seed)
def bus(): return np.zeros((2, L))
def hz(m): return 440 * 2 ** ((m - 69) / 12)


def put(b, s, t, g=1.0, pan=0.0):
    """mono or stereo sound onto a bus at time t"""
    s = np.atleast_2d(s)
    if s.shape[0] == 1:
        a = (pan + 1) * np.pi / 4; s = np.vstack([s[0] * np.cos(a), s[0] * np.sin(a)]) * 1.2
    i = int(round(t * SR))
    if i < 0: s = s[:, -i:]; i = 0
    n = min(s.shape[1], L - i)
    if n > 0: b[:, i:i + n] += g * s[:, :n]


def sweep_noise(d, f0, f1, q=1.1, shape=1.0, seed=0, peak=.6):
    """noise through a moving band, stereo"""
    r = rg(seed); n = int(d * SR); out = np.zeros((2, n)); B = 512
    for c in range(2):
        x = r.standard_normal(n + B); zi = np.zeros((2, 2))
        for i in range(0, n, B):
            k = (i / n) ** shape; f = f0 * (f1 / f0) ** k; lo, hi = max(30, f / 2 ** (q / 2)), min(SR * .45, f * 2 ** (q / 2))
            y, zi = sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x[i:i + B], zi=zi); out[c, i:i + B] = y[: min(B, n - i)]
    t = np.linspace(0, 1, n); e = np.where(t < peak, (t / peak) ** 2.2, np.clip((1 - t) / (1 - peak), 0, 1) ** 1.6)
    out *= e; return out / (np.abs(out).max() + 1e-9)


def modes(fr, dec, amp, d, seed=0):
    r = rg(seed); t = ax(d); s = np.zeros_like(t)
    for f, q, a in zip(fr, dec, amp):
        if f < SR * .45: s += a * np.sin(2 * np.pi * f * t + r.uniform(0, 6.28)) * np.exp(-t / q)
    return s


IR = np.vstack([lp(hp(rg(90 + c).standard_normal(int(1.5 * SR)), 180), 6500) * np.exp(-ax(1.5) / .24) for c in range(2)]); IR[:, :int(.012 * SR)] *= .2
IR /= np.sqrt((IR ** 2).sum(1, keepdims=True))
def verb(b): return np.vstack([fftconvolve(b[c], IR[c])[:L] for c in range(2)])


# ------------------------------------------------------------------ metal, electronics, football
def clang(seed, bright=1.0, d=.9):
    """a steel door hitting its stop"""
    r = rg(seed); base = np.array([92, 147, 214, 331, 468, 612, 905, 1240, 1710, 2330, 3150, 4240, 5600, 7100]) * r.uniform(.93, 1.08, 14)
    s = modes(base, np.interp(np.arange(14), [0, 4, 13], [.11, .26, .06]) * r.uniform(.8, 1.3, 14), np.interp(np.arange(14), [0, 3, 13], [.7, 1, .32 * bright]) * r.uniform(.6, 1.2, 14), d, seed)
    t = ax(d); s = s / 4 + hp(r.standard_normal(len(t)), 1500) * np.exp(-t / .009) * .7 * bright + np.sin(2 * np.pi * np.cumsum(52 + 60 * np.exp(-t / .03)) / SR) * np.exp(-t / .085) * 1.5
    out = s.copy()
    for dt, g in ((.052, .26), (.118, .15), (.235, .1)): i = int(dt * SR); out[i:] += g * hp(s, 500)[:-i]
    return np.tanh(out * 1.1)


def thump(seed, d=.5):                                      # something hits the locked door from inside
    r = rg(seed); t = ax(d); s = lp(clang(seed + 50, .5, d), 1500) * .9
    return np.tanh(s + 1.5 * np.sin(2 * np.pi * np.cumsum(48 + 70 * np.exp(-t / .02)) / SR) * np.exp(-t / .1) + lp(r.standard_normal(len(t)), 500) * np.exp(-t / .02))


def chain(d, n, seed, skew=1.0):
    r = rg(seed); m = int((d + .12) * SR); out = np.zeros((2, m))
    for _ in range(n):
        t0 = d * r.random() ** skew; f = r.uniform(2100, 8200); k = modes([f, f * 1.52, f * 2.31], r.uniform(.006, .03, 3), [1, .6, .35], .1, int(r.integers(1e6))); p = r.uniform(-.8, .8); g = r.uniform(.15, 1) ** 1.6; i = int(t0 * SR); a = (p + 1) * np.pi / 4
        out[0, i:i + len(k)] += k * g * np.cos(a); out[1, i:i + len(k)] += k * g * np.sin(a)
    return out / (np.abs(out).max() + 1e-9)


def clack(seed=3):                                          # padlock mechanism
    t = ax(.16); r = rg(seed); one = hp(r.standard_normal(len(t)), 1800) * np.exp(-t / .004) * .8 + modes([1230, 2370, 3850, 5900], [.018, .014, .01, .006], [1, .8, .7, .5], .16, seed) * .7
    out = one.copy(); i = int(.055 * SR); out[i:] += .8 * one[:-i]; return np.tanh(out)


def beep(f=1975, d=.07):
    t = ax(d); s = np.sin(2 * np.pi * f * t) + .33 * np.sin(6 * np.pi * f * t) + .12 * np.sin(10 * np.pi * f * t)
    return s * np.minimum(1, t / .002) * np.minimum(1, (d - t) / .006) * .7


def buzzer(d=.42):
    t = ax(d); s = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (103.8, 110, 155.6)); return np.tanh(lp(s, 2600)) * np.minimum(1, t / .004) * np.minimum(1, (d - t) / .03)


def ding(f=1318.5, d=1.1): return modes([f, f * 2.0, f * 2.76, f * 5.4], [.38, .22, .13, .05], [1, .35, .3, .12], d, 5) * np.minimum(1, ax(d) / .002) * .6


def boom(d=1.7, f0=95, f1=33):
    t = ax(d); s = np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .11)) / SR) * np.exp(-t / .45); return .7 * np.tanh(2.2 * s) + .55 * bp(np.tanh(6 * s), 110, 900) * np.exp(-t / .3)


def power_down(d=.55):
    t = ax(d); f = 620 * np.exp(-t / .16) + 28; ph = 2 * np.pi * np.cumsum(f) / SR; s = sum(np.sin(k * ph) / k for k in range(1, 12)); return lp(s, 2600) * np.exp(-t / .3) * .6


def clunk():                                                # breaker thrown, lights back on
    t = ax(.9); hum = sum(np.sin(2 * np.pi * 100 * k * t) / k for k in (1, 2, 3, 5)) * np.exp(-t / .22) * .28; c = np.zeros_like(t); k = clang(77, 1.2, .5); c[:len(k)] = k; return np.tanh(c * 1.1 + hum)


def creak(d=.42, seed=8):
    r = rg(seed); n = int(d * SR); x = np.zeros(n); p = 0.0
    while p < n: x[int(p)] = r.uniform(.5, 1); k = p / n; p += SR / (70 + 150 * k + 60 * np.sin(k * 21) + r.uniform(-14, 14))
    res = modes([640, 1130, 1790, 2650, 3900], [.012, .01, .008, .006, .004], [1, .9, .8, .5, .3], .08, seed); s = np.convolve(x, res)[:n]; t = np.linspace(0, 1, n); return s / np.abs(s).max() * np.sin(np.pi * t) ** .6


def bounce(d=.22): t = ax(d); return np.sin(2 * np.pi * np.cumsum(130 + 110 * np.exp(-t / .012)) / SR) * np.exp(-t / .045) + bp(rg(6).standard_normal(len(t)), 600, 2600) * np.exp(-t / .008) * .5
def whistle(d=.34): t = ax(d); return sum(np.sin(2 * np.pi * f * t + 2.2 * np.sin(2 * np.pi * 34 * t)) for f in (2830, 3010)) * np.minimum(1, t / .015) * np.minimum(1, (d - t) / .05) * .4
def crowd(d=1.5): t = ax(d); return np.vstack([bp(rg(40 + c).standard_normal(len(t)), 420, 2300) * np.minimum(1, t / .3) ** 1.4 * np.minimum(1, (d - t) / .8) * (1 + .3 * np.sin(2 * np.pi * (3.1 + c) * t)) for c in range(2)])
def click(f=2600): t = ax(.05); return modes([f, f * 1.7], [.006, .004], [1, .6], .05, 9) + hp(rg(2).standard_normal(len(t)), 3000) * np.exp(-t / .002) * .5
def page(seed): t = ax(.16); return hp(rg(seed).standard_normal(len(t)), 2300) * np.sin(np.pi * np.clip(t / .16, 0, 1)) ** 2 * (1 + .8 * np.sin(2 * np.pi * 55 * t))
def pop(f): t = ax(.12); return np.sin(2 * np.pi * np.cumsum(f * (1 + .5 * np.exp(-t / .008))) / SR) * np.exp(-t / .03)


# ------------------------------------------------------------------ instruments
def kick(): t = ax(.36); return np.tanh(1.9 * np.sin(2 * np.pi * np.cumsum(47 + 135 * np.exp(-t / .024)) / SR) * np.exp(-t / .11) + .55 * np.sin(2 * np.pi * np.cumsum(180 + 260 * np.exp(-t / .012)) / SR) * np.exp(-t / .035) + hp(rg(1).standard_normal(len(t)), 2500) * np.exp(-t / .003) * .6)
def clap():
    t = ax(.32); e = sum(np.where(t >= o, np.exp(-np.clip(t - o, 0, None) / .009), 0) for o in (0, .011, .022)) + np.where(t >= .03, np.exp(-np.clip(t - .03, 0, None) / .075), 0) * .7
    return np.vstack([bp(rg(20 + c).standard_normal(len(t)), 950, 6800) * e for c in range(2)]) * .8
def hat(op=False): d = .2 if op else .05; t = ax(d); return hp(rg(31).standard_normal(len(t)), 7600, 4) * np.exp(-t / (.07 if op else .014))


def cowbell(f, d=.3, drive=2.4):
    t = ax(d); s = np.zeros_like(t)
    for m, a in ((1, 1), (1.4815, .85)):
        for k in range(1, 26, 2):
            if f * m * k < 11000: s += a / k * np.sin(2 * np.pi * f * m * k * t + k * .3)
    return np.tanh(bp(s, f * .8, 5200) * (np.exp(-t / .022) * .8 + np.exp(-t / .1) * .6) * drive) * np.minimum(1, (d - t) / .02)


def bass808(f, d, drive=3.4):
    t = ax(d + .04); s = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.3 * np.exp(-t / .016))) / SR) * np.exp(-t / (d * 1.1)); g = np.tanh(drive * s) + .18 * np.tanh(9 * s); return (.62 * lp(g, 2100) + .85 * bp(g, 140, 1500)) * np.minimum(1, t / .002) * np.clip((d + .04 - t) / .04, 0, 1)


def pad(notes, d, bright=2200, att=.05, rel=.5):
    n = int((d + rel) * SR); t = np.arange(n) / SR; out = np.zeros((2, n)); r = rg(int(sum(notes)))
    for m in notes:
        for c in range(2):
            for det in (-.09, .02, .1): f = hz(m + det * (1 if c else -1)); ph = r.uniform(0, 6.28); out[c] += sum(np.sin(2 * np.pi * f * k * t + ph * k) / k for k in range(1, 7))
    return np.vstack([lp(o, bright) for o in out]) * np.minimum(1, t / att) * np.clip((d + rel - t) / rel, 0, 1) / (len(notes) * 3)


# ------------------------------------------------------------------ music
drums, tone, low = bus(), bus(), bus()
KS, KICKS = kick(), []
RIFF = [0, None, None, 0, None, None, 3, None, 5, None, 3, None, None, None, 0, None, 0, None, None, 0, None, None, 3, None, 7, None, 5, None, 3, None, -2, None]
ROOT = 66                                                  # F#4


def hit_kick(t, g=1.0): put(drums, KS, t, .95 * g); KICKS.append(t)


def beat(bar, root, full=1.0, lift=False):
    """one bar (2 s) of the main groove"""
    for s in (0, 6, 8, 14) if not lift else (0, 3, 6, 8, 11, 14): hit_kick(bar + s * S16, 1 if s in (0, 8) else .8)
    for s in (4, 12): put(drums, clap(), bar + s * S16, .62 * full)
    for s in range(0, 16, 2): put(drums, hat(s % 8 == 6), bar + s * S16, (.3 if s % 4 else .2) * full, .25)
    for s in ((13, 15) if int(bar / 2) % 2 else (7, 15)): put(drums, hat(), bar + s * S16, .17 * full, -.3)
    for s, d in ((0, .7), (6, .22), (8, .7), (14, .24)): put(low, bass808(hz(root - 12 * (root > 40)), d), bar + s * S16, .62 * full)


def riff(bar, g=1.0, octave=False, fn=lambda x: x):
    k = 16 if int((bar + .001) // 2) % 2 else 0
    for s in range(16):
        n = RIFF[k + s]
        if n is None or bar + s * S16 >= DUR: continue
        put(tone, fn(cowbell(hz(ROOT + n))), bar + s * S16, .42 * g, -.12 + .24 * (s % 3 == 0))
        if octave: put(tone, fn(cowbell(hz(ROOT + n + 12), .2)), bar + s * S16, .15 * g, .35)


far = lambda x: bp(x, 500, 2400)
riff(0, 1.35, fn=far); riff(2, 1.35, fn=far)                                                       # intro: the riff from far away
for s in range(0, 32, 2): put(drums, hat(), s * S16, .2 + .1 * (s >= 16), .25)
for t in (2, 2.5, 3, 3.25, 3.5, 3.625): put(drums, clap(), t, .2 + .1 * (t - 2))
D0 = T['door'][0]; 
for t in (0, 1, 1.5): put(low, bass808(hz(30), .8 if t != 1.5 else .4), t, .5)
put(tone, pad([42, 49, 54, 55], D0 - .1, 1100, .3, .05), 0, .6)
for i, root in zip(range(3), (42, 42, 40)): beat(D0 + 2 * i, root); riff(D0 + 2 * i, 1.0, octave=i == 2)
W = T['wall']                                                                                    # "found it?": everything goes under water
for s in (0, 8): hit_kick(W + s * S16, .7)
for i in range(4): put(low, bass808(hz(30), .4), W + i * .5, .3)
riff(W, .5, fn=lambda x: lp(x, 900))
t0 = T['thu']                                                                                    # mistake 1: half-time
beat(t0, 38, .75)
if T['dark'] - t0 > 2: beat(t0 + 2, 38, .75)
for s, n in ((8, 0), (10, 3), (11, 7)): put(tone, cowbell(hz(ROOT + n)), T['easy'] + (s - 8) * S16, .4, 0)   # cheeky "easy, right?"
# (music is tape-stopped into the blackout below)
A, O = T['again'], T['open']                                                                     # five seconds of pressure
for i in range(int((O - A) / .5)):
    t = A + i * .5; hit_kick(t, .6 + .035 * i)
    if i % 2 == 0: put(low, bass808(hz(30 + (i // 4)), .42, 2.4), t, .34)
n16 = int((O - A - .12) / S16)
for i in range(n16):
    k = i / n16
    if i % 2 == 0 or k > .55: put(drums, hat(), A + i * S16, .1 + .22 * k, .3 * (-1) ** i)
    if (i % 4 == 0) or (k > .62 and i % 2 == 0) or k > .86: put(tone, cowbell(hz(ROOT + 12 + int(k * 5)), .14, 1.7), A + i * S16, .1 + .2 * k, .4 * (-1) ** (i // 2))
put(tone, pad([42, 49, 54, 55], O - A - .2, 900, 2.5, .05), A, .8)
S = T['swing']                                                                                   # the reveal: one warm chord
put(tone, pad([50, 57, 62, 66, 69, 73], T['wed'] - S - .1, 4200, .01, .3), S, 1.15)
for i, n in enumerate((78, 81, 85, 90)): put(tone, ding(hz(n), .9), S + .1 + i * .12, .16, -.5 + .33 * i)
E = T['wed']                                                                                     # main groove again, now with chords
CHORDS = ((42, (54, 57, 61, 66)), (38, (54, 57, 62, 66)), (45, (52, 57, 61, 64)), (40, (52, 56, 59, 64)))
for i in range(int((T['loop'] + .9 - E) / 2) + 1):
    b, (root, ch) = E + 2 * i, CHORDS[i % 4]
    if b < T['loop'] + .9: beat(b, root, 1.0, lift=i > 0); riff(b, .95, octave=True); put(tone, pad(ch, 1.9, 2600, .01, .1), b, .42)

# side-chain: everything breathes with the kick
g = np.ones(L); tt = np.arange(int(.3 * SR)) / SR
for k in KICKS: i = int(k * SR); g[i:i + len(tt)] = np.minimum(g[i:i + len(tt)], 1 - .5 * np.exp(-tt / .075))
music = drums + (tone + .28 * verb(tone)) * (.35 + .65 * g) + low


def seg(a, b): return slice(int(a * SR), int(b * SR))
def warp(a, b, src):                                       # play `music` at the source times src(t) between a and b
    t = np.arange(int(a * SR), int(b * SR)) / SR; q = src(t) * SR; return np.vstack([np.interp(q, np.arange(L), music[c]) for c in range(2)])


# under water, tape stop, silence, rewind
wet = np.vstack([lp(music[c], 1100) for c in range(2)]); x = np.clip((np.arange(L) / SR - W) / .06, 0, 1) * np.clip((T['thu'] - .02 - np.arange(L) / SR) / .05, 0, 1); music = music * (1 - x) + wet * x * 1.6
a, b = T['dark'] - .5, T['dark'] + .05; tape = warp(a, b, lambda t: a + (t - a) - (t - a) ** 2 / (2 * (b - a))) * np.linspace(1, .35, int(b * SR) - int(a * SR)); music[:, seg(a, b)] = tape[:, : music[:, seg(a, b)].shape[1]]
music[:, seg(b, T['again'])] = 0
music[:, seg(O - .1, S)] = 0
a, b = T['loop'], T['loop'] + .7; rew = warp(a, b, lambda t: a - 2.1 * (t - a) - .6 * (t - a) ** 2); rew = np.vstack([hp(r, 260) for r in rew]) * np.linspace(1, .55, rew.shape[1]); music[:, seg(a, b)] = rew[:, : music[:, seg(a, b)].shape[1]]; music[:, int(b * SR):] = 0
for c in (T['dark'] + .05, O - .1, b): i = int(c * SR); music[:, i - 200:i] *= np.linspace(1, 0, 200)

# ------------------------------------------------------------------ sound effects
fx, dry = bus(), bus()                                     # fx also feeds the room reverb
for i, (t, f) in enumerate(BANG): put(fx, thump(i), t, (.75 if t < 4 else .5) * f + .2); put(fx, chain(.35, 26, 200 + i, 1.8), t + .015, .26 * f)
put(dry, boom(1.2, 80, 36), 0, .8); put(fx, clang(95, 1.0, .8), 0, .42); put(dry, boom(.8, 80, 40), T['prove'], .6); put(fx, clang(96, .9, .7), T['prove'], .34)
put(fx, sweep_noise(.5, 500, 5200, seed=1, peak=.75), T['task'] - .32, .3); put(dry, boom(.7, 90, 42), T['task'], .35)
put(fx, sweep_noise(.55, 3800, 420, seed=2, peak=.35), T['pull'] - .04, .38)
put(dry, sweep_noise(1.6, 350, 7200, seed=3, peak=.96), D0 - 1.66, .24)
for i, t in enumerate(T['door']):                          # whip, slam, and one sound that belongs to the day
    put(fx, sweep_noise(.26, 900, 3600, seed=10 + i, peak=.7), t - .24, .28); put(fx, clang(i + 1), t, .62, -.18 if i % 2 == 0 else .18)
own = [(modes([3150, 4720, 7300], [.09, .06, .03], [1, .7, .4], .4, 4), .12, .13), (whistle(), .16, .11), (click(), .2, .34), (clang(60, 1.4, .5), .17, .16), (bounce(), .16, .5), (crowd(), .02, .2), (ding(987.8, .9), .1, .16)]
for t, (s, dt, gn) in zip(T['door'], own): put(fx, s, t + dt, gn)
put(fx, click(3100), T['door'][2] + .32, .3); put(fx, bounce(), T['door'][4] + .36, .3)
for s in range(int(O) + 1):                                # the lock's clock
    if T['dark'] <= s < T['again']: continue               # power is out: the clock stands still
    hot = s >= T['again']; left = int(O) - s - (0 if hot else int(T['again'] - T['dark']))
    if s == O: put(dry, beep(2637, .42), s, .34)
    elif s >= T['task']: put(dry, beep(1975 if not hot else 1975 + 90 * (5 - left), .07), s, .07 + (.12 if hot else 0) + (.05 if left <= 3 else 0))
    if hot and 0 < left <= 3: put(dry, beep(2300, .05), s + .5, .13)
for i in range(4): put(dry, click(1900 + 350 * (i % 2)), W + i * .5, .22, .3 * (-1) ** i)
put(fx, sweep_noise(.42, 900, 4200, seed=20, peak=.7), W - .02, .22)
H = T['thu']; put(fx, sweep_noise(.26, 900, 3600, seed=21, peak=.7), H - .24, .3); put(dry, buzzer(), H, .3); put(fx, sweep_noise(.22, 5200, 1500, 1.4, seed=22, peak=.3), H + .5, .3)
K = T['dark']; put(fx, power_down(), K - .02, .5); put(fx, click(1500), K + .07, .5); put(fx, click(1700), K + .12, .4); put(dry, boom(1.0, 85, 34), K + .12, .75); put(fx, thump(44), K + .12, .4)
put(fx, sweep_noise(.4, 500, 5000, seed=23, peak=.85), A - .36, .28); put(fx, clunk(), A, .75); put(dry, boom(.6, 90, 45), A, .4)
put(fx, ding(1760, .5), T['hint'], .15); put(fx, sweep_noise(.4, 900, 3600, seed=24, peak=.6), O - .84, .26)
put(dry, sweep_noise(3.0, 260, 8200, seed=25, peak=.985), O - 3.08, .34)
put(fx, clack(), O, .85); put(fx, chain(.55, 90, 301, 1.3), O + .1, .45); put(fx, clang(91, .9, .5), O + .5, .42); put(fx, clack(7), O + .68, .22); put(fx, chain(.35, 40, 302, 1.6), O + .5, .3)
put(fx, creak(S - O - .32), O + .24, .34); put(fx, sweep_noise(.3, 700, 5200, seed=26, peak=.85), S - .27, .4)
put(dry, boom(1.9, 105, 31), S, 1.0); put(fx, clang(92, 1.1, 1.0), S, .75); put(fx, sweep_noise(1.0, 7000, 1800, 1.6, seed=27, peak=.04), S, .22)
put(fx, sweep_noise(.55, 1500, 8000, seed=28, peak=.95), E - .55, .26); put(dry, buzzer(.36), E, .27); put(dry, boom(.6, 90, 42), E, .4)
P = T['swap']; put(fx, sweep_noise(.42, 700, 4400, seed=29, peak=.55), P, .34); put(fx, ding(1318.5), P + .42, .42); put(fx, ding(1975.5), P + .5, .3)
F = T['fixed']; put(fx, sweep_noise(.5, 3600, 500, seed=30, peak=.4), F - .1, .3)
for i in range(7): put(fx, pop(hz(78 + [0, 3, 5, 7, 10, 12, 15][i])), F + .14 + i * .07, .34, -.3 + .1 * i)
B = T['book']; put(fx, sweep_noise(.6, 500, 5200, seed=31, peak=.5), B - .06, .36)
for j in range(6): put(fx, page(400 + j), B + .22 + j * .055, .2, .5 * (-1) ** j)
put(dry, boom(.7, 90, 40), T['all12'], .5); put(fx, pop(hz(76)), T['what'], .25); put(fx, pop(hz(81)), T['buy'], .35); put(fx, ding(hz(88), .7), T['buy'] + .04, .16)
Z = T['loop']; put(fx, sweep_noise(.62, 900, 6200, seed=32, peak=.9), Z - .02, .34)
for i in range(7): put(fx, clang(i + 1, .8, .35), Z + .2 + i * .045, .34, -.2 + .4 * (i % 2))
put(fx, clang(93, 1.0, .6), Z + .56, .6); put(fx, chain(.4, 60, 303, .7), Z + .28, .36); put(fx, clack(), Z + .69, .8); put(dry, beep(1975, .06), Z + .76, .1)

mix = .8 * music + fx + .2 * verb(fx) + dry
if len(sys.argv) > 3:                                      # optional voice-over: music ducks under it
    sr, v = wavfile.read(sys.argv[3]); v = v.astype(float) / (np.iinfo(v.dtype).max if v.dtype.kind == 'i' else 1); v = v.mean(1) if v.ndim > 1 else v; v = np.interp(np.arange(0, len(v) / sr, 1 / SR), np.arange(len(v)) / sr, v); v = hp(v, 90) / (np.abs(v).max() + 1e-9)
    e = lp(np.abs(v), 6); e = np.clip(e / (e.max() * .25), 0, 1); d = np.zeros(L); n = min(L, len(e)); d[:n] = e[:n]; mix *= 1 - .68 * d; vv = np.zeros(L); vv[:n] = v[:n]; mix += .98 * np.vstack([vv, vv])
def tilt(x):                                               # gentle master EQ: [Hz, dB]
    X = np.fft.rfft(x); f = np.maximum(np.fft.rfftfreq(len(x), 1 / SR), 1); return np.fft.irfft(X * 10 ** (np.interp(np.log2(f), np.log2([25, 45, 80, 130, 300, 900, 2500, 6000, 12000, 20000]), [-14, -6, -5, -2, .5, 2, 4.5, 4.5, 3.5, 0]) / 20), len(x))


mix = np.vstack([tilt(m) for m in mix])[:, :N]
mix = np.tanh(mix * .8) / .8; mix[:, -900:] *= np.linspace(1, 0, 900)
mix *= .89 / np.abs(mix).max()
wavfile.write(sys.argv[2], SR, (mix.T * 32767).astype(np.int16))
rms = [round(float(20 * np.log10(np.sqrt((mix[:, i * SR // 2:(i + 1) * SR // 2] ** 2).mean()) + 1e-9)), 1) for i in range(int(DUR * 2))]
print('loudness per half second (dB):', rms)
