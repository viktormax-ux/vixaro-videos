"""Synthesize the beat and sound effects for the clip, timed to the scene grid in index.html.

Writes sfx.wav (effects only) and music.wav (beat only), 44.1 kHz stereo.
Everything is generated here, so there are no rights issues.
"""
import wave
from pathlib import Path

import numpy as np

SR = 44100
DUR = 15.2
BEAT = 0.4
rng = np.random.default_rng(7)
OUT = Path(__file__).parent


def t_axis(d):
    return np.arange(int(d * SR)) / SR


def env(d, attack=0.003, decay=0.2):
    t = t_axis(d)
    return np.minimum(1, t / attack) * np.exp(-t / decay)


def sweep(f0, f1, d, curve=3.0):
    t = t_axis(d)
    f = f1 + (f0 - f1) * np.exp(-t * curve / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def lowpass(x, cutoff):
    """One-pole low-pass; cutoff may be a scalar or a per-sample array."""
    cutoff = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    a = 1 - np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y


def noise(d):
    return rng.uniform(-1, 1, int(d * SR))


# ---- effects
def impact():
    d = 0.9
    body = sweep(140, 38, d, 4) * env(d, 0.002, 0.28)
    crack = lowpass(noise(d), 2500) * env(d, 0.001, 0.03) * 1.6
    sub = np.sin(2 * np.pi * 45 * t_axis(d)) * env(d, 0.005, 0.4) * 0.6
    return np.tanh((body + crack + sub) * 1.4)


def tick():
    d = 0.08
    return (np.sin(2 * np.pi * 2100 * t_axis(d)) * 0.6 + noise(d) * 0.3) * env(d, 0.0005, 0.012)


def buzz():
    d = 0.32
    t = t_axis(d)
    sq = np.sign(np.sin(2 * np.pi * 98 * t)) + np.sign(np.sin(2 * np.pi * 104 * t))
    return lowpass(sq * 0.35, 1800) * np.minimum(1, t / 0.005) * np.clip((d - t) / 0.08, 0, 1)


def whoosh(d=0.42):
    t = t_axis(d)
    shape = np.sin(np.pi * t / d) ** 2
    cut = 300 + 5200 * shape
    return lowpass(noise(d), cut) * shape * 1.6


def pop():
    d = 0.12
    return sweep(900, 320, d, 5) * env(d, 0.001, 0.04)


def ding(f=1320, d=0.9):
    t = t_axis(d)
    x = sum(a * np.sin(2 * np.pi * f * m * t) for m, a in [(1, 1), (2.01, 0.35), (3.02, 0.15)])
    return x * env(d, 0.002, 0.22) * 0.5


def deflate():
    d = 0.55
    t = t_axis(d)
    f = 520 * np.exp(-t * 3.2) + 90 + 12 * np.sin(2 * np.pi * 9 * t)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(d, 0.01, 0.3) * 0.6


def chime():
    a, b = ding(1318.5, 0.8), ding(1661.2, 0.8)
    out = np.zeros(len(a) + int(0.09 * SR))
    out[: len(a)] += a
    out[int(0.09 * SR):] += b
    return out


def save_click():
    return pop() * 0.8


EVENTS = [
    (0.00, impact, 0.55), (0.12, pop, 0.25), (0.45, pop, 0.25),
    (0.8, tick, 0.7), (1.6, tick, 0.7), (2.4, tick, 0.8),
    (3.2, impact, 1.0), (3.22, buzz, 0.45),
    (3.85, whoosh, 0.7), (4.2, pop, 0.3), (4.4, pop, 0.25),
    (5.2, deflate, 0.7),
    (6.25, whoosh, 0.6), (6.75, buzz, 0.4),
    (7.85, whoosh, 0.6), (8.3, ding, 0.6), (8.7, pop, 0.3), (9.1, pop, 0.3), (9.6, chime, 0.5),
    (11.05, whoosh, 0.6), (11.7, pop, 0.35), (12.1, pop, 0.35), (12.5, pop, 0.35),
    (12.65, ding, 0.55), (13.6, whoosh, 0.35),
]


# ---- beat: 150 bpm, half-time kick, drops out before the reveal
def kick():
    d = 0.35
    return sweep(150, 45, d, 6) * env(d, 0.001, 0.12)


def hat():
    d = 0.05
    n = noise(d)
    return np.diff(n, prepend=0) * env(d, 0.0005, 0.012) * 0.5


def bass(f, d):
    t = t_axis(d)
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * env(d, 0.01, d * 0.6)


def place(buf, start, clip, gain):
    i = int(start * SR)
    j = min(len(buf), i + len(clip))
    buf[i:j] += clip[: j - i] * gain


def build():
    n = int(DUR * SR)
    sfx = np.zeros(n)
    for start, fn, gain in EVENTS:
        place(sfx, start, fn(), gain)

    mus = np.zeros(n)
    notes = [55.0, 55.0, 65.4, 49.0]  # A1 A1 C2 G1, one per bar of 4 beats
    beats = int(DUR / BEAT)
    for b in range(beats):
        t = b * BEAT
        if 2.8 <= t < 3.2:          # silence right before the reveal
            continue
        quiet = 0.55 if t < 3.2 else 1.0
        if b % 2 == 0:
            place(mus, t, kick(), 0.9 * quiet)
        place(mus, t + BEAT / 2, hat(), 0.5 * quiet)
        if b % 4 == 0 and t >= 3.2:
            place(mus, t, bass(notes[(b // 4) % 4], BEAT * 4), 0.35)
    fade = np.clip((DUR - t_axis(DUR)[:n]) / 0.6, 0, 1)
    mus *= fade
    return sfx, mus


def write(name, mono):
    x = mono / max(1e-9, np.abs(mono).max()) * 0.89
    st = np.repeat((x * 32767).astype(np.int16)[:, None], 2, axis=1)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(st.tobytes())


if __name__ == "__main__":
    sfx, mus = build()
    write("sfx.wav", sfx)
    write("music.wav", mus)
    print("ok", len(sfx) / SR)
