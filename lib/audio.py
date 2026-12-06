"""Vixaro sound kit — everything synthesised here, so every film's audio is original and royalty-free.

    from audio import *
    S = Score(dur=15.0)
    S.music(bed(bpm=120, bars=8, ...))   # a music bed
    S.add(pop(), t=1.2, db=-6, pan=-.2)  # one-shot events
    S.master('mix.wav')                  # → loudness-normalised wav
"""
import numpy as np
import subprocess
import tempfile
import os
from scipy import signal
from scipy.io import wavfile

SR = 48000
rng = np.random.default_rng(7)


def T(sec):
    return np.arange(int(sec * SR)) / SR


def db(x):
    return 10 ** (x / 20)


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}


def note(name):  # 'A3' → midi
    return NOTE[name[:-1]] + 12 * (int(name[-1]) + 1)


def env_exp(n, decay):
    return np.exp(-np.arange(n) / SR / decay)


def adsr(n, a=.005, d=.1, s=.7, r=.2):
    t = np.arange(n) / SR
    dur = n / SR
    e = np.where(t < a, t / max(a, 1e-6), 1.0)
    e = np.where((t >= a) & (t < a + d), 1 - (1 - s) * (t - a) / d, e)
    e = np.where(t >= a + d, s, e)
    rel = np.clip((dur - t) / r, 0, 1)
    return e * rel


def lp(x, f, order=2):
    b, a = signal.butter(order, min(f / (SR / 2), .99), 'low')
    return signal.lfilter(b, a, x)


def hp(x, f, order=2):
    b, a = signal.butter(order, min(f / (SR / 2), .99), 'high')
    return signal.lfilter(b, a, x)


def bp(x, f1, f2, order=2):
    b, a = signal.butter(order, [f1 / (SR / 2), min(f2 / (SR / 2), .99)], 'band')
    return signal.lfilter(b, a, x)


def noise(sec):
    return rng.standard_normal(int(sec * SR))


def saw(f, t, phase=0):
    return 2 * ((f * t + phase) % 1) - 1


# ---------------------------------------------------------------- one-shots (mono)

def kick(dec=.32, f0=120, f1=44):
    t = T(dec * 2.2)
    f = f1 + (f0 - f1) * np.exp(-t / .045)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t / dec)
    click = hp(noise(.01), 2000) * np.exp(-T(.01) / .002) * .25
    body[:len(click)] += click
    return np.tanh(body * 1.6) * .8


def clap(dec=.16):
    t = T(.5)
    n = bp(noise(.5), 900, 5000)
    e = np.zeros_like(t)
    for k, off in enumerate([0, .011, .022, .031]):
        e += np.where(t >= off, np.exp(-(t - off) / (.008 if k < 3 else dec)), 0) * (0.7 if k < 3 else 1)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t / .05) * .3
    return (n * e * .5 + tone) * .9


def hat(dec=.035, open_=False):
    d = .22 if open_ else dec
    n = hp(noise(d * 4), 7000, 4)
    return n * np.exp(-T(d * 4) / d) * .35


def thump(f=70, dec=.18):
    t = T(dec * 3)
    f_ = f + 60 * np.exp(-t / .02)
    s = np.sin(2 * np.pi * np.cumsum(f_) / SR) * np.exp(-t / dec)
    tr = lp(noise(.02), 3000) * np.exp(-T(.02) / .004) * .4
    s[:len(tr)] += tr
    return s


def pop(f=520, dec=.07):
    t = T(dec * 4)
    f_ = f * (1 + 1.2 * np.exp(-t / .012))
    return np.sin(2 * np.pi * np.cumsum(f_) / SR) * np.exp(-t / dec) * .8


def tick(f=2400, dec=.012):
    t = T(.06)
    return (np.sin(2 * np.pi * f * t) * .6 + bp(noise(.06), 2000, 8000) * .4) * np.exp(-t / dec)


def wood(f=900, dec=.05):
    t = T(.25)
    return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / .015)) * np.exp(-t / dec) * .7


def marimba(f, dec=.45):
    t = T(dec * 3.5)
    s = np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t / .05) \
        + .12 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / .015)
    return s * np.exp(-t / dec) * np.minimum(1, t / .002) * .6


def bell(f, dec=1.4, ratio=3.5, index=2.2):
    t = T(dec * 3)
    mod = np.sin(2 * np.pi * f * ratio * t) * index * np.exp(-t / (dec * .35))
    return np.sin(2 * np.pi * f * t + mod) * np.exp(-t / dec) * np.minimum(1, t / .003) * .5


def whoosh(sec=.7, f_lo=300, f_hi=4500, peak=.6):
    """filtered-noise swoosh; peak = where in [0..1] it is loudest"""
    n = int(sec * SR)
    x = noise(sec)
    t = np.linspace(0, 1, n)
    out = np.zeros(n)
    blk = 512
    zi = None
    for i in range(0, n, blk):
        p = t[i]
        fc = f_lo * (f_hi / f_lo) ** (np.sin(np.pi * min(p / peak, 1) / 2) if p < peak else 1 - (p - peak) / (1 - peak) * .6)
        b, a = signal.butter(2, [max(fc * .5, 40) / (SR / 2), min(fc * 1.6, SR / 2 * .95) / (SR / 2)], 'band')
        if zi is None:
            zi = signal.lfilter_zi(b, a) * 0
        seg, zi = signal.lfilter(b, a, x[i:i + blk], zi=zi)
        out[i:i + blk] = seg
    e = np.where(t < peak, (t / peak) ** 2, np.exp(-(t - peak) / (1 - peak) * 4))
    return out * e * .8


def riser(sec=2.0, f0=200, f1=1800):
    t = T(sec)
    f = f0 * (f1 / f0) ** (t / sec)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * .15
    n = whoosh(sec, 400, 8000, peak=.98) * .8
    return (tone + n[:len(tone)]) * (t / sec) ** 1.5


def impact(dec=1.2):
    t = T(dec * 2.5)
    sub = np.sin(2 * np.pi * np.cumsum(38 + 70 * np.exp(-t / .05)) / SR) * np.exp(-t / (dec * .6))
    n = lp(noise(dec * 2.5), 1800) * np.exp(-t / .12) * .6
    return np.tanh((sub + n) * 1.4) * .8


def sub_drop(sec=.9):
    t = T(sec)
    return np.sin(2 * np.pi * np.cumsum(90 * np.exp(-t / .25) + 30) / SR) * np.exp(-t / .35)


def typing_click(seed=0):
    r = np.random.default_rng(seed)
    f = 1800 + r.random() * 1400
    t = T(.045)
    return (bp(r.standard_normal(len(t)), f * .6, f * 2) * np.exp(-t / .006) + np.sin(2 * np.pi * 180 * t) * np.exp(-t / .01) * .3) * .7


def swipe(sec=.25):
    return whoosh(sec, 1500, 7000, .5) * .6


def notif(f=1318.5):
    """two-tone message 'ding' (original)"""
    a = marimba(f, .25)
    b = marimba(f * 1.5, .35)
    out = np.zeros(int(.09 * SR) + len(b))
    out[:len(a)] += a
    out[int(.09 * SR):] += b
    return out * .8


# ---------------------------------------------------------------- reverb

def make_ir(sec=1.6, damp=3500, seed=3):
    r = np.random.default_rng(seed)
    t = T(sec)
    irs = []
    for ch in range(2):
        n = r.standard_normal(len(t)) * np.exp(-t / (sec / 5.5))
        n = lp(n, damp)
        n[: int(.012 * SR)] *= np.linspace(0, 1, int(.012 * SR))
        irs.append(n / np.sqrt((n ** 2).sum()))
    return np.stack(irs, 1)


IR = make_ir()


def reverb(x, ir=None):
    ir = IR if ir is None else ir
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    return np.stack([signal.fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in range(2)], 1)


def pan2(x, p=0.0):
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)


# ---------------------------------------------------------------- music bed

def chord_notes(name):
    """'Am' 'F' 'C' 'G' 'Dm' 'Em' 'Fmaj7' 'Cadd9' … → midi list around octave 4"""
    root = name[0] + ('#' if len(name) > 1 and name[1] == '#' else '')
    q = name[len(root):]
    r = NOTE[root] + 48
    if q.startswith('m') and not q.startswith('maj'):
        iv = [0, 3, 7, 10] if '7' in q else [0, 3, 7]
    else:
        iv = [0, 4, 7]
        if 'maj7' in q:
            iv = [0, 4, 7, 11]
        elif 'add9' in q:
            iv = [0, 4, 7, 14]
        elif 'sus2' in q:
            iv = [0, 2, 7]
    return r, [r + i for i in iv]


def bed(bpm=120, bars=8, chords=('Am', 'F', 'C', 'G'), parts=None, swing=0.0, key_shift=0, dur=None):
    """parts: dict instrument → function(bar_index) → gain (0 = muted). instruments:
       kick, clap, hat, bass, pad, arp, ohat"""
    beat = 60 / bpm
    bar = beat * 4
    total = dur or bars * bar
    n = int(total * SR) + SR * 3
    L = {k: np.zeros(n) for k in ['kick', 'clap', 'hat', 'bass', 'pad', 'arp']}
    parts = parts or {}
    g = lambda inst, b: parts.get(inst, lambda b: 1.0)(b)
    kicks = []
    nb = int(np.ceil(total / bar))
    K, C, H, OH = kick(), clap(), hat(), hat(open_=True)

    def put(buf, x, t, gain=1.0):
        i = int(t * SR)
        if i >= len(buf) or gain <= 0:
            return
        m = min(len(x), len(buf) - i)
        buf[i:i + m] += x[:m] * gain

    for b in range(nb):
        t0 = b * bar
        ch = chords[b % len(chords)]
        root, notes = chord_notes(ch)
        root += key_shift
        notes = [x + key_shift for x in notes]
        # drums
        for q in range(4):
            if g('kick', b) > 0:
                put(L['kick'], K, t0 + q * beat, g('kick', b)); kicks.append(t0 + q * beat)
            if q in (1, 3):
                put(L['clap'], C, t0 + q * beat, g('clap', b))
        for e in range(8):
            sw = swing * beat * .5 if e % 2 else 0
            put(L['hat'], H if e % 2 else H * .55, t0 + e * beat / 2 + sw, g('hat', b))
            if e % 2 == 1 and g('ohat', b) > 0:
                put(L['hat'], OH * .5, t0 + e * beat / 2 + sw, g('ohat', b))
        # bass: 8th pulses on root (octave 2)
        if g('bass', b) > 0:
            f = midi(root - 24)
            for e in range(8):
                ln = beat / 2 * .9
                tt = T(ln)
                s = (np.sin(2 * np.pi * f * tt) + .3 * lp(saw(f, tt), 600)) * adsr(len(tt), .004, .05, .8, .04)
                put(L['bass'], s * .55, t0 + e * beat / 2, g('bass', b))
        # pad: detuned saws, whole bar
        if g('pad', b) > 0:
            tt = T(bar + .4)
            s = np.zeros(len(tt))
            for nn in notes:
                for det in (-.08, 0, .08):
                    s += saw(midi(nn + 12) * (1 + det / 100 * 3), tt, rng.random())
            s = lp(s, 1400) * adsr(len(tt), .35, .3, .8, .4) * .07
            put(L['pad'], s, t0, g('pad', b))
        # arp: 16th plucks through chord tones, up an octave
        if g('arp', b) > 0:
            seq = [notes[i % len(notes)] + 24 + (12 if i % 8 >= 4 else 0) for i in range(16)]
            for i, nn in enumerate(seq):
                tt = T(.22)
                s = saw(midi(nn), tt) * np.exp(-tt / .07)
                s = lp(s, 2600) * .12
                put(L['arp'], s, t0 + i * beat / 4, g('arp', b) * (1 if i % 4 == 0 else .7))
    # sidechain pad+bass under kicks
    duck = np.ones(n)
    tt = np.arange(int(.3 * SR)) / SR
    shape = 1 - .55 * np.exp(-tt / .09)
    for k in kicks:
        i = int(k * SR)
        m = min(len(shape), n - i)
        duck[i:i + m] = np.minimum(duck[i:i + m], shape[:m])
    for k in ('bass', 'pad', 'arp'):
        L[k] *= duck
    dry = (pan2(L['kick'] * db(-3)) + pan2(L['clap'] * db(-9), .05) + pan2(L['hat'] * db(-14), .25)
           + pan2(L['bass'] * db(-5)) + pan2(L['pad'] * db(-6), -.1) + pan2(L['arp'] * db(-11), .3))
    # arp ping-pong delay
    d = int(beat * .75 * SR)
    arp = L['arp'] * db(-11)
    dl = np.zeros(n); dl[d:] = arp[:-d] * .35
    dr = np.zeros(n); dr[2 * d:] = arp[:-2 * d] * .2
    dry += np.stack([dl, dr], 1)
    wet = reverb(pan2(L['pad'] * db(-6) + L['clap'] * db(-14) + L['arp'] * db(-14)))
    out = dry + wet * .45
    return out[:int(total * SR)]


# ---------------------------------------------------------------- score / mixer

class Score:
    def __init__(self, dur):
        self.dur = dur
        self.n = int(dur * SR)
        self.bus = np.zeros((self.n, 2))
        self.fx = np.zeros((self.n, 2))
        self.mus = np.zeros((self.n, 2))
        self.vo = np.zeros((self.n, 2))
        self.hits = []

    def _put(self, buf, x, t):
        i = int(round(t * SR))
        if i >= self.n:
            return
        if i < 0:
            x = x[-i:]; i = 0
        m = min(len(x), self.n - i)
        buf[i:i + m] += x[:m]

    def add(self, x, t, db_=0.0, pan=0.0, send=.25, duck=False):
        """one-shot effect. send = reverb amount. duck=True dips the music under it."""
        s = pan2(x * db(db_), pan) if x.ndim == 1 else x * db(db_)
        self._put(self.bus, s, t)
        self._put(self.fx, s * send, t)
        if duck:
            self.hits.append(t)

    def music(self, x, t=0.0, db_=0.0, fade_in=0.0, fade_out=0.0):
        x = x * db(db_)
        if fade_in:
            k = int(fade_in * SR); x[:k] *= np.linspace(0, 1, k)[:, None]
        if fade_out:
            k = int(fade_out * SR); x[-k:] *= np.linspace(1, 0, k)[:, None]
        self._put(self.mus, x, t)

    def voice(self, path, t=0.0, db_=0.0):
        sr, x = wavfile.read(path)
        x = x.astype(np.float64)
        if x.dtype.kind == 'i' or np.abs(x).max() > 2:
            x /= 32768.0
        if x.ndim == 1:
            x = np.stack([x, x], 1)
        if sr != SR:
            x = signal.resample_poly(x, SR, sr, axis=0)
        self._put(self.vo, x * db(db_), t)

    def gain_env(self, keys):
        """keys [(t, db), ...] → automation multiplier over the music bus"""
        ts = np.arange(self.n) / SR
        k = np.array(keys, dtype=float)
        return db(np.interp(ts, k[:, 0], k[:, 1]))[:, None]

    def master(self, path, music_keys=None, lufs=-14.0, vo_duck_db=-9.0):
        mus = self.mus.copy()
        if music_keys:
            mus *= self.gain_env(music_keys)
        # duck music under flagged hits
        env = np.ones(self.n)
        for h in self.hits:
            i = int(h * SR)
            k = np.arange(int(.6 * SR))
            shape = 1 - .45 * np.exp(-k / SR / .18)
            m = min(len(k), self.n - i)
            env[i:i + m] = np.minimum(env[i:i + m], shape[:m])
        # duck music under the voice (envelope follower)
        if np.abs(self.vo).max() > 0:
            v = np.abs(self.vo).max(1)
            v = signal.lfilter([1 - .9995], [1, -.9995], v) * 30
            v = np.clip(v, 0, 1)
            env *= 1 - (1 - db(vo_duck_db)) * v
        mus *= env[:, None]
        mix = self.bus + mus + reverb(self.fx) * .6 + self.vo
        # gentle bus glue + soft clip
        mix = np.tanh(mix * 1.1) / 1.1
        fade = int(.08 * SR)
        mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
        tmp = tempfile.mktemp(suffix='.wav')
        wavfile.write(tmp, SR, (mix / max(1e-9, np.abs(mix).max()) * .7).astype(np.float32))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af',
                        f'loudnorm=I={lufs}:TP=-1.5:LRA=11', '-ar', str(SR), path], check=True)
        os.remove(tmp)
        return path


def read_timeline(js_path):
    """timeline.js holds `window.TL = {...};` — the same numbers the comp animates on."""
    import json
    import re
    s = open(js_path).read()
    s = re.sub(r'^\s*window\.TL\s*=\s*', '', s.strip()).rstrip(';')
    s = re.sub(r'//[^\n]*', '', s)
    return json.loads(s)
