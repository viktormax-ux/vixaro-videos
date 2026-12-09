"""Synthesize the soundtrack: upbeat light electronic beat (120 BPM, F major) + crisp UI SFX.

Every sound is generated here (no samples, royalty-free) and placed from timeline.json,
so hits land exactly on the visual events.

usage: python3 audio.py timeline.json out.wav
The Bulgarian voiceover named in timeline.json (vo.file, vo.offset) is mixed on top,
with music and SFX ducked under the voice.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d

SR = 48000
TL = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
DUR = float(TL['duration'])
N = int(SR * DUR)
rng = np.random.default_rng(11)


# ---------------------------------------------------------------- helpers
def ts(d):
    return np.arange(int(d * SR)) / SR


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def sos(kind, fc, order=2):
    return signal.butter(order, fc, kind, fs=SR, output='sos')


def lp(x, fc, order=2):
    return signal.sosfilt(sos('low', fc, order), x)


def hp(x, fc, order=2):
    return signal.sosfilt(sos('high', fc, order), x)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(sos('band', [lo, hi], order), x)


def norm(x, peak=1.0):
    m = np.max(np.abs(x)) + 1e-12
    return x * (peak / m)


def noise(d):
    return rng.standard_normal(int(d * SR))


def saw(f, t, ph=0.0):
    return 2.0 * ((t * f + ph) % 1.0) - 1.0


class Bus:
    def __init__(self):
        self.x = np.zeros((2, N))

    def add(self, sig, t, gain=1.0, pan=0.0):
        if sig.ndim == 1:
            a = (pan + 1) * np.pi / 4
            sig = np.vstack([sig * np.cos(a), sig * np.sin(a)]) * np.sqrt(2)
        i = int(round(t * SR))
        if i < 0:
            sig = sig[:, -i:]
            i = 0
        if i >= N:
            return
        j = min(N, i + sig.shape[1])
        self.x[:, i:j] += gain * sig[:, : j - i]


# ---------------------------------------------------------------- instruments
def kick(d=0.45, f0=50, f1=155):
    t = ts(d)
    f = f0 + (f1 - f0) * np.exp(-t * 32)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6.5)
    click = hp(noise(d), 2500) * np.exp(-t * 300) * 0.3
    x = np.tanh(1.7 * (body + click))
    return norm(x * np.clip((d - t) / 0.02, 0, 1))


def clap(d=0.32):
    t = ts(d)
    n = bp(noise(d), 900, 3800)
    env = np.zeros_like(t)
    for o in (0.0, 0.009, 0.019):
        env += np.where(t >= o, np.exp(-np.clip(t - o, 0, None) * 230), 0)
    env += 0.55 * np.where(t >= 0.022, np.exp(-(t - 0.022) * 13), 0)
    return norm(n * env)


def hat(d=0.06, decay=95):
    t = ts(d)
    return norm(hp(noise(d), 7800, 4) * np.exp(-t * decay))


def bass(f, d):
    t = ts(d)
    x = lp(0.7 * saw(f, t), 620) + 0.85 * np.sin(2 * np.pi * f * t)
    env = np.minimum(1, t / 0.004) * np.exp(-t * 2.5) * np.clip((d - t) / 0.025, 0, 1)
    return x * env


def stab(notes, d=0.24):
    t = ts(d)
    L = np.zeros(len(t))
    R = np.zeros(len(t))
    for m in notes:
        f = midi(m)
        for k, c in enumerate((-13, -4, 5, 14)):
            v = saw(f * 2 ** (c / 1200), t, rng.random())
            (L if k % 2 == 0 else R)[:] += v
    env = np.minimum(1, t / 0.003) * np.exp(-t * 13) * np.clip((d - t) / 0.02, 0, 1)
    bright = np.exp(-t * 28)
    out = []
    for ch in (L, R):
        out.append((lp(ch, 4800) * bright + lp(ch, 1500) * (1 - bright)) * env)
    return norm(np.vstack(out))


def pluck(m, d=0.32, index=2.2):
    t = ts(d)
    f = midi(m)
    i = index * np.exp(-t * 16)
    x = np.sin(2 * np.pi * f * t + i * np.sin(2 * np.pi * 2 * f * t))
    return x * np.exp(-t * 8.5) * np.minimum(1, t / 0.002) * np.clip((d - t) / 0.02, 0, 1)


def pad(notes, d, att=0.3, rel=0.6, fc=1500):
    t = ts(d)
    L = np.zeros(len(t))
    R = np.zeros(len(t))
    for m in notes:
        f = midi(m)
        for k, c in enumerate((-10, -3, 4, 11)):
            v = saw(f * 2 ** (c / 1200), t, rng.random())
            (L if k % 2 == 0 else R)[:] += v
    env = np.minimum(1, t / att) * np.clip((d - t) / rel, 0, 1)
    return norm(np.vstack([lp(L, fc) * env, lp(R, fc) * env]))


def bell(f, d=1.2, bright=1.0):
    t = ts(d)
    x = np.zeros(len(t))
    for r, a, k in ((1, 1, 3.2), (2.0, 0.45 * bright, 5), (3.01, 0.22 * bright, 9), (4.17, 0.12 * bright, 13)):
        x += a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k)
    return norm(x * np.minimum(1, t / 0.002))


def crash(d=2.2):
    t = ts(d)
    n = hp(noise(d), 4200)
    metal = sum(np.sin(2 * np.pi * f * t + rng.random() * 6) for f in (3150, 4120, 5570, 6890, 8030, 9410)) * 0.12
    return norm((n + metal) * np.exp(-t * 2.1) * np.minimum(1, t / 0.002))


def sweep(d, f0, f1, shape='rise', width=0.5):
    """Band-passed noise whose centre moves f0 -> f1 (block-wise)."""
    n = noise(d)
    out = np.zeros_like(n)
    blk = 256
    zi = None
    for i in range(0, len(n), blk):
        u = i / len(n)
        fc = f0 * (f1 / f0) ** u
        s = sos('band', [max(40, fc * (1 - width)), min(SR / 2 - 200, fc * (1 + width))])
        if zi is None:
            zi = np.zeros((s.shape[0], 2))
        out[i:i + blk], zi = signal.sosfilt(s, n[i:i + blk], zi=zi)
    u = np.linspace(0, 1, len(n))
    env = u ** 2 if shape == 'rise' else np.sin(np.pi * u) ** 1.5
    return norm(out * env)


# ---------------------------------------------------------------- UI sounds
def click(freq=2200, d=0.035, nz=0.5):
    t = ts(d)
    x = np.sin(2 * np.pi * freq * t) * np.exp(-t * 170) + nz * bp(noise(d), 2500, 9000) * np.exp(-t * 420)
    return norm(x)


def pop(f0, f1, d=0.1):
    t = ts(d)
    f = f0 + (f1 - f0) * (1 - np.exp(-t * 70))
    return norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 36) * np.minimum(1, t / 0.0015))


def thud(d=0.4):
    t = ts(d)
    f = 44 + 70 * np.exp(-t * 24)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11)
    knock = np.sin(2 * np.pi * 185 * t) * np.exp(-t * 32) * 0.55
    nz = lp(noise(d), 1100) * np.exp(-t * 45) * 0.5
    return norm(np.tanh(1.4 * (body + knock + nz)))


def snap(d=0.09):
    t = ts(d)
    return norm(hp(noise(d), 3000) * np.exp(-t * 360) + 0.7 * np.sin(2 * np.pi * 2700 * t) * np.exp(-t * 110))


def scribble(d=0.07):
    t = ts(d)
    n = bp(noise(d), 1800, 6500)
    am = 0.55 + 0.45 * np.sin(2 * np.pi * (55 + 30 * rng.random()) * t)
    return norm(n * am * np.sin(np.pi * np.clip(t / d, 0, 1)))


def paper(d=0.13):
    t = ts(d)
    return norm(bp(noise(d), 700, 5200) * np.exp(-t * 32) * np.minimum(1, t / 0.004))


# ---------------------------------------------------------------- arrangement
drums, music, sfx, send = Bus(), Bus(), Bus(), Bus()

CH = {
    'F': [65, 69, 72], 'C': [64, 67, 72], 'Dm': [65, 69, 74], 'Bb': [65, 70, 74],
}
ROOT = {'F': 41, 'C': 36, 'Dm': 38, 'Bb': 34}
MAIN = ['F', 'C', 'Dm', 'Bb']

# Intro 0-3s: filtered pad, a little pluck motif, light hats -> riser into the drop
for t0, name in ((0, 'Dm'), (1, 'Bb'), (2, 'C')):
    p = pad([n - 12 for n in CH[name]] + [CH[name][0]], 1.15, att=0.15, rel=0.3, fc=900 + 500 * t0)
    music.add(p, t0, 0.3)
for t0, m in ((0.0, 74), (0.375, 72), (0.75, 69), (1.0, 70), (1.375, 69), (1.75, 65), (2.0, 67), (2.375, 72)):
    pl = pluck(m, 0.35, 1.6)
    music.add(pl, t0, 0.15, pan=-0.2)
    send.add(pl, t0, 0.08)
for i in range(4, 24):
    t = i * 0.125
    if t >= 2.875:
        break
    drums.add(hat(0.05, 110), t, 0.08 if i % 2 else 0.14, pan=0.25)
for t in (0.0, 0.5, 1.0, 1.5, 2.0):
    drums.add(lp(kick(), 180, 4) * 2.2, t, 0.32)
drums.add(lp(noise(2.3), 160) * np.exp(-np.arange(int(2.3 * SR)) / SR * 0.5) * 0.04, 0.0, 1.0)
r = sweep(0.95, 300, 9000, 'rise', 0.4)
drums.add(r, 2.0, 0.16)
send.add(r, 2.0, 0.08)
rc = crash(1.0)[::-1] * np.linspace(0, 1, SR)
drums.add(rc, 2.0, 0.12)

# Main groove 3s -> hero
HERO = TL['hero']
kicks = [3.0 + 0.5 * i for i in range(int((HERO - 3.0) / 0.5))]
for t in kicks:
    drums.add(kick(), t, 0.95)
for k in range(int(HERO - 3.5) + 1):
    t = 3.5 + k
    if t >= HERO:
        break
    c = clap()
    drums.add(c, t, 0.34)
    send.add(c, t, 0.12)
for i in range(int((HERO - 3) / 0.125)):
    t = 3 + i * 0.125
    pos = i % 4
    vel = (0.07, 0.035, 0.11, 0.045)[pos]
    drums.add(hat(0.05, 100), t, vel, pan=0.22)
    if pos == 2:
        drums.add(hat(0.28, 15), t, 0.07, pan=-0.15)
for t0 in (3.0, 8.0, 13.0, 17.0):
    cr = crash()
    drums.add(cr, t0, 0.15)
    send.add(cr, t0, 0.05)
for t0, t1 in ((7.5, 8.0), (12.5, 13.0), (16.5, 17.0), (HERO - 0.5, HERO)):
    steps = int((t1 - t0) / 0.0625)
    for i in range(steps):
        c = clap(0.12)
        drums.add(c, t0 + i * 0.0625, 0.08 + 0.2 * i / steps, pan=0.1 * (-1) ** i)
rc = crash(1.0)[::-1] * np.linspace(0, 1, SR)
drums.add(rc, HERO - 1.0, 0.13)

for k in range(int(HERO - 3)):
    t0 = 3.0 + k
    name = MAIN[k % 4]
    for off in (0.0, 0.375, 0.75):
        st = stab(CH[name], 0.22)
        music.add(st, t0 + off, 0.2)
        send.add(st, t0 + off, 0.08)
    f = midi(ROOT[name])
    for off, mult, d in ((0.25, 1, 0.2), (0.75, 1, 0.2), (0.875, 2, 0.1)):
        music.add(bass(f * mult, d), t0 + off, 0.34 if mult == 1 else 0.18)
    if t0 >= 5.0:
        tones = CH[name] + [CH[name][1] + 12]
        for i in range(8):
            m = tones[(0, 1, 2, 3, 2, 1, 2, 3)[i]] + 12
            pl = pluck(m, 0.2, 1.8)
            pan = -0.45 if i % 2 == 0 else 0.45
            music.add(pl, t0 + i * 0.125, 0.06, pan=pan)
            send.add(pl, t0 + i * 0.125, 0.05)
            music.add(pl, t0 + i * 0.125 + 0.375, 0.025, pan=-pan)

# Hero: calm, no drums, warm resolve (Bbmaj7 -> Fadd9)
music.add(pad([58, 62, 65, 69, 74], 2.2, att=0.05, rel=0.6, fc=2200), HERO, 0.48)
music.add(pad([53, 57, 60, 67, 72], DUR - HERO - 1.9, att=0.12, rel=1.2, fc=1800), HERO + 1.9, 0.48)
music.add(bass(midi(34), 1.9), HERO, 0.22)
music.add(bass(midi(41), DUR - HERO - 2.0), HERO + 2.0, 0.2)
for i, m in enumerate((77, 81, 84, 86, 84, 81, 77, 76, 77, 81, 84, 88, 86, 84, 81, 77, 81, 84)):
    t = HERO + i * 0.25
    if t > DUR - 0.5:
        break
    pl = pluck(m, 0.45, 1.2)
    music.add(pl, t, 0.1 * (1 - i / 24), pan=0.35 * (-1) ** i)
    send.add(pl, t, 0.07)
drums.add(kick(0.6, 40, 120), HERO, 0.5)
for t, f in ((HERO, midi(89)), (HERO + 2.0, midi(84))):
    b = bell(f, 1.6, 0.8)
    sfx.add(b, t, 0.16)
    send.add(b, t, 0.14)

# Sidechain duck for the music bus (pumping house feel)
tt = np.arange(N) / SR
duck = np.ones(N)
for k in kicks:
    m = tt >= k
    seg = tt[m] - k
    env = 1 - 0.55 * np.exp(-seg / 0.085) * np.minimum(1, seg / 0.004 + 0.3)
    duck[m] = np.minimum(duck[m], env)

# ---------------------------------------------------------------- SFX from timeline
for i, t in enumerate(TL['keys']):
    if TL['keyTypes'][i] == 's':
        sfx.add(click(1300, 0.05, 0.7), t, 0.34, pan=0.15)
    else:
        sfx.add(click(2050 + 400 * rng.random(), 0.035), t, 0.3, pan=0.15)
for t in TL['dels']:
    sfx.add(click(1650 + 150 * rng.random(), 0.03), t, 0.24, pan=0.2)
sfx.add(sweep(0.18, 600, 2400, 'hump', 0.5), TL['lift0'], 0.06)
sfx.add(thud(), TL['tableTap'], 0.85)
send.add(thud(), TL['tableTap'], 0.1)

sfx.add(snap(), TL['copyTap'], 0.42)
sfx.add(pop(700, 1500, 0.09), TL['copyTap'] + 0.01, 0.3)
send.add(pop(700, 1500, 0.09), TL['copyTap'] + 0.01, 0.1)
sfx.add(sweep(0.22, 2500, 700, 'hump', 0.5), TL['chip0'] + 0.03, 0.09)
sfx.add(pop(950, 430, 0.1), TL['drop'], 0.32)
sw = sweep(0.3, 500, 5000, 'hump', 0.45)
sfx.add(np.vstack([sw * np.linspace(1.2, 0.5, len(sw)), sw * np.linspace(0.5, 1.2, len(sw))]), TL['send'] - 0.03, 0.28)
send.add(sw, TL['send'] - 0.03, 0.08)
b = bell(midi(91), 0.6)
sfx.add(b, TL['land'], 0.16)
send.add(b, TL['land'], 0.12)
sfx.add(pop(600, 1100, 0.08), TL['land'], 0.22)
for j in range(2):
    sfx.add(click(3200, 0.025, 0.3), TL['ticks'] + 0.0625 * j, 0.14, pan=0.3)

penta = [77, 79, 81, 84, 86, 89, 91, 93, 96]
for i, t in enumerate(TL['pops']):
    m = penta[i % len(penta)] - (0 if i < 9 else 12 if i < 18 else 0)
    f = midi(m)
    p = pop(f * 0.6, f, 0.09)
    sfx.add(p, t, 0.2, pan=0.35 * ((i % 4) / 1.5 - 1))
    send.add(p, t, 0.06)

for t in TL['slides']:
    w = sweep(0.34, 400, 3500, 'hump', 0.5)
    sfx.add(np.vstack([w * 0.6, w * 1.1]), t - 0.02, 0.2)
    sfx.add(paper(0.1), t + TL['slideDur'], 0.12)
    sfx.add(pop(380, 240, 0.07), t + TL['slideDur'], 0.16)
for t, m in zip(TL['pulses'], (81, 84, 89)):
    b = bell(midi(m), 0.4, 0.5)
    sfx.add(b, t, 0.08)
    send.add(b, t, 0.06)

ck = TL['checks']
for k, t in enumerate(ck):
    gap = ck[k + 1] - t if k < len(ck) - 1 else 0.12
    d = min(0.11, gap * 0.85)
    sfx.add(scribble(max(0.03, d)), t, 0.13, pan=0.25)

sfx.add(sweep(0.42, 200, 1500, 'hump', 0.6), TL['tabletIn'] - 0.02, 0.16)
sfx.add(thud(0.25), TL['tabletIn'] + 0.4, 0.22)
for i in range(4):
    sfx.add(paper(0.12), TL['fan'] + 0.07 * i, 0.12, pan=0.3)
sfx.add(sweep(0.26, 3000, 500, 'rise', 0.5), TL['stampStart'], 0.14)
st = np.tanh(1.3 * (kick(0.5, 42, 170) * 1.0 + thud(0.5) * 0.6))
sfx.add(st, TL['stamp'], 0.75)
sfx.add(snap(), TL['stamp'], 0.28)
send.add(st, TL['stamp'], 0.12)
for t, m in zip(TL['sparkles'], (96, 100, 98, 103)):
    b = bell(midi(m), 0.5, 0.4)
    sfx.add(b, t, 0.05, pan=0.4 * rng.uniform(-1, 1))
    send.add(b, t, 0.05)
sfx.add(sweep(0.6, 4000, 11000, 'hump', 0.3), TL['shine'], 0.05)

for i, t in enumerate(TL['bundle']):
    sfx.add(sweep(0.2, 1800, 500, 'hump', 0.5), t - 0.17, 0.08)
    sfx.add(thud(0.25), t, 0.3)
    sfx.add(paper(0.1), t, 0.12, pan=0.2 * (-1) ** i)
sfx.add(sweep(0.26, 3000, 500, 'rise', 0.5), TL['bundleStampStart'], 0.12)
sfx.add(st, TL['bundleStamp'], 0.6)
sfx.add(snap(), TL['bundleStamp'], 0.24)
send.add(st, TL['bundleStamp'], 0.1)
for t, m in zip(TL['bundleSparkles'], (96, 100, 98, 103)):
    b = bell(midi(m), 0.5, 0.4)
    sfx.add(b, t, 0.05, pan=0.4 * rng.uniform(-1, 1))
    send.add(b, t, 0.05)

# ---------------------------------------------------------------- reverb + master
def make_ir(d=1.5, decay=3.4):
    t = ts(d)
    pre = np.zeros(int(0.015 * SR))
    chans = []
    for _ in range(2):
        x = lp(rng.standard_normal(len(t)) * np.exp(-t * decay), 6500)
        chans.append(np.concatenate([pre, x]))
    ir = np.vstack(chans)
    return ir / np.sqrt(np.sum(ir ** 2, axis=1, keepdims=True))


ir = make_ir()
wet = np.vstack([signal.fftconvolve(send.x[c], ir[c])[:N] for c in range(2)])
wet = hp(wet, 250)

# ---------------------------------------------------------------- voiceover
vo_path = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), TL['vo']['file'])
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', vo_path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                     capture_output=True, check=True).stdout
vo = hp(np.frombuffer(raw, dtype=np.float32).astype(np.float64), 85)
vo = norm(vo, 0.9)
# gentle 2.5:1 compression above -26 dBFS RMS to even out the read
rms = np.sqrt(uniform_filter1d(vo ** 2, int(0.03 * SR))) + 1e-9
thr = 10 ** (-26 / 20)
vo = vo * np.where(rms > thr, (rms / thr) ** (1 / 2.5 - 1), 1.0)
vo = vo + 0.08 * hp(vo, 4000)  # a little presence
vobus = Bus()
vobus.add(vo, TL['vo']['offset'], 1.0)

# Ducking envelope: fast attack, ~300 ms release, follows the voice
lvl = maximum_filter1d(np.abs(vobus.x[0]), int(0.03 * SR))
lvl = uniform_filter1d(lvl, int(0.12 * SR))
lvl = np.clip(lvl / (np.percentile(lvl[lvl > 1e-4], 60) + 1e-9), 0, 1)
vduck = lambda depth: 1 - depth * lvl

bed = drums.x * vduck(0.45) + music.x * duck * vduck(0.6) + sfx.x * vduck(0.3) + 0.55 * wet * vduck(0.6)
bed = hp(bed, 28)
bed = bed + 0.06 * hp(bed, 3000)  # a touch of air


def write(path, x):
    from scipy.io import wavfile
    wavfile.write(path, SR, x.T.astype(np.float32))


def lufs(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    i = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1])
    tp = float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', r)[-1])
    return i, tp


# Balance stems: voice ~8.5 dB above the (ducked) bed
tmp = OUT + '.stem.wav'
write(tmp, vobus.x)
vo_i, _ = lufs(tmp)
write(tmp, bed)
bed_i, _ = lufs(tmp)
os.remove(tmp)
print(f'stems: voice {vo_i:.1f} LUFS, bed {bed_i:.1f} LUFS')
mix = vobus.x * 10 ** ((-15.5 - vo_i) / 20) + bed * 10 ** ((-24.0 - bed_i) / 20)
fade = np.ones(N)
fl = int(0.5 * SR)
fade[-fl:] = np.linspace(1, 0, fl) ** 1.5
mix *= fade


def limiter(x, ceiling):
    a = np.max(np.abs(x), axis=0)
    look = int(0.004 * SR)
    g = np.minimum(1.0, ceiling / np.maximum(a, 1e-9))
    g = minimum_filter1d(g, size=2 * look + 1)
    g = uniform_filter1d(g, size=look)
    g = minimum_filter1d(g, size=3)
    return np.clip(x * g, -ceiling, ceiling)


TARGET = -14.0
mix = norm(mix, 0.7)
for _ in range(4):
    y = limiter(mix, 10 ** (-1.5 / 20))
    write(OUT, y)
    i, tp = lufs(OUT)
    print(f'integrated {i:.2f} LUFS, true peak {tp:.2f} dBTP')
    if abs(i - TARGET) < 0.3:
        break
    mix *= 10 ** ((TARGET - i) / 20)
