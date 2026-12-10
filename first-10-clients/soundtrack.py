"""Synthesised score + sound design for the 30 s reel, timed to render.py's edit.

Usage: python3 soundtrack.py CLIPAUDIO_DIR OUT.wav
Everything is generated here (numpy/scipy) except a quiet cafe ambience bed taken
from the cafe clip's own audio.
"""
import sys

import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000
DUR = 30.0
N = int(SR * DUR)
rng = np.random.default_rng(3)


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def nm(s):  # "A4" -> midi
    return NOTE[s[:-1]] + 12 * (int(s[-1]) + 1)


def tt(d):
    return np.arange(int(SR * d)) / SR


class Bus:
    def __init__(self):
        self.x = np.zeros((N, 2), np.float64)

    def add(self, sig, start, gain=1.0, pan=0.0):
        if sig.ndim == 1:
            a = np.pi / 4 * (pan + 1)
            sig = np.stack([sig * np.cos(a), sig * np.sin(a)], 1) * np.sqrt(2)
        i0 = int(round(start * SR))
        if i0 < 0:
            sig = sig[-i0:]
            i0 = 0
        n = min(len(sig), N - i0)
        if n > 0:
            self.x[i0:i0 + n] += sig[:n] * gain


def sos(kind, f, order=2):
    return signal.butter(order, f, btype=kind, fs=SR, output="sos")


def filt(x, kind, f, order=2):
    return signal.sosfilt(sos(kind, f, order), x, axis=0)


def env_ad(n, a, d_tau):
    t = np.arange(n) / SR
    e = np.exp(-t / d_tau)
    na = max(1, int(a * SR))
    e[:na] *= np.linspace(0, 1, na)
    return e


# ------------------------------------------------------------------ reverb
def make_ir(rt60, seed, pre=0.018):
    r = np.random.default_rng(seed)
    n = int(SR * rt60 * 1.1)
    t = np.arange(n) / SR
    ir = []
    for ch in range(2):
        w = r.standard_normal(n)
        lo = filt(w, "lowpass", 1800) * np.exp(-6.9 * t / rt60)
        hi = filt(w, "highpass", 1800) * np.exp(-6.9 * t / (rt60 * 0.45))
        x = lo + 0.5 * hi
        x[: int(pre * SR)] = 0
        ir.append(x)
    ir = np.stack(ir, 1)
    return ir / np.sqrt((ir ** 2).sum(0).mean())


IR_HALL = make_ir(2.6, 1)
IR_ROOM = make_ir(0.9, 2)


def reverb(x, ir, mix):
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    wet = np.stack([signal.fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], 1)
    return x * (1 - mix) + wet * mix


# ------------------------------------------------------------------ instruments
def piano(m, dur=3.5, vel=0.7):
    f0 = midi(m)
    t = tt(dur)
    B = 0.0004
    out = np.zeros_like(t)
    for n in range(1, 14):
        fn = n * f0 * np.sqrt(1 + B * n * n)
        if fn > 16000:
            break
        amp = (1 / n ** 1.15) * (vel ** (0.4 * n))
        tau = 2.6 * (261.6 / f0) ** 0.35 / (1 + 0.55 * (n - 1))
        e = 0.65 * np.exp(-t / (tau * 0.25)) + 0.35 * np.exp(-t / tau)
        det = 1 + 0.0004 * (n % 3 - 1)
        out += amp * e * (np.sin(2 * np.pi * fn * t) + 0.6 * np.sin(2 * np.pi * fn * det * t + n))
    na = int(0.004 * SR)
    out[:na] *= np.linspace(0, 1, na)
    ham = filt(rng.standard_normal(int(0.03 * SR)), "bandpass", [200, 2500]) * np.exp(-np.arange(int(0.03 * SR)) / (0.006 * SR))
    out[: len(ham)] += ham * 0.15 * vel
    fade = int(0.3 * SR)
    out[-fade:] *= np.linspace(1, 0, fade)
    return out / 2.2 * vel


def saw(f, t, bright=1.0):
    nmax = int(min(28, 9000 * bright / f))
    s = np.zeros_like(t)
    ph = rng.uniform(0, 2 * np.pi)
    for k in range(1, max(2, nmax)):
        s += np.sin(2 * np.pi * k * f * t + ph * k) / k * (1 / (1 + (k / (6 * bright)) ** 2))
    return s


def pad(notes, dur, attack=0.9, release=1.2, bright=0.8, voices=5, spread=0.12):
    t = tt(dur)
    L = np.zeros_like(t)
    R = np.zeros_like(t)
    for m in notes:
        f = midi(m)
        for v in range(voices):
            cents = (v - (voices - 1) / 2) * 7
            s = saw(f * 2 ** (cents / 1200), t, bright)
            p = (v / max(1, voices - 1) - 0.5) * 2 * spread * 4
            a = np.pi / 4 * (np.clip(p, -1, 1) + 1)
            L += s * np.cos(a)
            R += s * np.sin(a)
    e = np.minimum(1, t / attack) * np.minimum(1, (dur - t) / release)
    e = np.clip(e, 0, 1) ** 1.5
    out = np.stack([L * e, R * e], 1)
    out = filt(out, "lowpass", 1400 + 2600 * bright)
    return out / (len(notes) * voices * 1.4)


def bell(f0=1040.0, vel=1.0, decay=1.0, bright=1.0):
    parts = [(0.5, 0.18, 1.8), (1.0, 1.0, 1.5), (1.183, 0.35, 1.1), (1.506, 0.3, 0.8), (2.0, 0.62, 0.9),
             (2.51, 0.32, 0.55), (2.98, 0.2, 0.4), (4.07, 0.16 * bright, 0.25), (5.28, 0.09 * bright, 0.16)]
    dur = 2.0 * decay + 0.4
    t = tt(dur)
    out = np.zeros_like(t)
    for r, a, d in parts:
        f = f0 * r
        if f > 18000:
            continue
        beat = rng.uniform(0.4, 1.3)
        out += a * np.exp(-t / (d * decay)) * (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * (f + beat) * t + 1.0))
    na = int(0.0015 * SR)
    out[:na] *= np.linspace(0, 1, na)
    click = filt(rng.standard_normal(int(0.006 * SR)), "highpass", 3000) * 0.4
    out[: len(click)] += click * bright
    return out / 3.2 * vel


def shop_bell(f0=1040.0, vel=1.0, decay=1.0, strikes=((0, 1.0), (0.13, 0.55), (0.24, 0.35), (0.38, 0.2))):
    b = bell(f0, 1.0, decay)
    out = np.zeros(len(b) + int((max(d for d, _ in strikes) + 0.05) * SR))
    for dt, v in strikes:
        i = int(dt * SR)
        out[i:i + len(b)] += b * v
    return out * vel


def chime(notes=("E6", "B6"), gap=0.085, vel=0.6):
    out = np.zeros(int(1.6 * SR))
    for i, n in enumerate(notes):
        f = midi(nm(n))
        t = tt(1.2)
        mod = np.sin(2 * np.pi * f * 3.5 * t) * 1.2 * np.exp(-t / 0.08)
        s = np.sin(2 * np.pi * f * t + mod) * np.exp(-t / 0.35) + 0.25 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.12)
        s[:96] *= np.linspace(0, 1, 96)
        k = int(i * gap * SR)
        out[k:k + len(s)] += s
    return out * vel * 0.5


def kick(vel=1.0):
    t = tt(0.6)
    f = 45 + 95 * np.exp(-t / 0.045)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t / 0.28)
    s[: int(0.003 * SR)] += filt(rng.standard_normal(int(0.003 * SR)), "highpass", 2000) * 0.5
    return s * vel


def boom(vel=1.0, dur=2.6):
    t = tt(dur)
    f = 30 + 34 * np.exp(-t / 0.35)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t / 0.9)
    rum = filt(rng.standard_normal(len(t)), "lowpass", 180) * np.exp(-t / 0.5) * 0.6
    s = s + rum
    s[:48] *= np.linspace(0, 1, 48)
    return s * vel


def hat(vel=0.4, tau=0.035):
    n = int(0.15 * SR)
    s = filt(rng.standard_normal(n), "highpass", 7500) * np.exp(-np.arange(n) / (tau * SR))
    return s * vel


def tick(high=True, vel=0.5):
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    f = 3300 if high else 2500
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.008)
    s += filt(rng.standard_normal(n), "bandpass", [1500, 6000]) * np.exp(-t / 0.002) * 0.8
    s += np.sin(2 * np.pi * 900 * t) * np.exp(-t / 0.01) * 0.3
    return s * vel


def tap(vel=0.4):
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    s = filt(rng.standard_normal(n), "bandpass", [400, 3000]) * np.exp(-t / 0.004)
    s += np.sin(2 * np.pi * 180 * t) * np.exp(-t / 0.012) * 0.5
    return s * vel


def glass(m, vel=0.4, tau=0.22):
    f = midi(m)
    t = tt(1.0)
    s = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t / 0.05)) * np.exp(-t / tau)
    s[:48] *= np.linspace(0, 1, 48)
    return s * vel


def band_noise(dur, centers, widths, seed=0, stereo=True):
    """Noise whose pass band follows `centers(t)` (Hz) with bandwidth `widths(t)`."""
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    outs = []
    for ch in range(2 if stereo else 1):
        x = r.standard_normal(n)
        f, tseg, Z = signal.stft(x, SR, nperseg=1024)
        tc = np.clip(tseg, 0, dur)
        C = centers(tc)[None, :]
        Wd = widths(tc)[None, :]
        G = np.exp(-0.5 * ((np.log(f[:, None] + 1) - np.log(C)) / np.log(1 + Wd / C)) ** 2)
        _, y = signal.istft(Z * G, SR, nperseg=1024)
        outs.append(y[:n])
    y = np.stack(outs, 1) if stereo else outs[0]
    return y / (np.abs(y).max() + 1e-9)


def whoosh(dur, f0, f1, peak=0.6, seed=0, q=0.9):
    def C(t):
        u = np.clip(t / dur, 0, 1)
        up = f0 + (f1 - f0) * np.clip(u / peak, 0, 1) ** 1.5
        down = f1 - (f1 - f0) * 0.6 * np.clip((u - peak) / (1 - peak + 1e-9), 0, 1)
        return np.where(u <= peak, up, down)
    y = band_noise(dur, C, lambda t: C(t) * q, seed)
    t = tt(dur)[: len(y)]
    u = t / dur
    e = np.where(u < peak, (u / peak) ** 2.2, np.exp(-(u - peak) / ((1 - peak) * 0.35)))
    return y * e[:, None]


def paper(dur=0.45, seed=5):
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    out = np.zeros(n)
    for _ in range(26):
        i = r.integers(0, n - 2000)
        L = r.integers(300, 2000)
        b = filt(r.standard_normal(L), "bandpass", [1800, 7500]) * np.exp(-np.arange(L) / (L * 0.25))
        out[i:i + L] += b * r.uniform(0.3, 1.0)
    return out * 0.6


# ------------------------------------------------------------------ timeline (from timeline.py)
FPS = 24
EDIT = None
VOICE = None  # (mono np.array at SR, start seconds, speech end seconds)
DUCK = dict(music=0.86, sfx=0.72, amb=0.6, voice=0.95)  # gain reduction under the voice


def set_times(e):
    """Set module-level event times from a timeline.get() edit."""
    global DUR, N, EDIT, T_MATCH, T_WHIP, T_D, T_E, T_TYPE, T_MORPH, T_FOLD, T_FLY, T_F, T_G
    global T_LAND, T_PICK, T_PING, T_H, T_RING, CUTS, HALF, T_J
    fr = lambda f: f / FPS  # noqa: E731
    EDIT = e
    seg = e["seg"]
    DUR = e["total"] / FPS
    N = int(SR * DUR)
    e0 = seg["E"][0]
    v = e["void"]
    T_MATCH = fr(seg["A"][1])                 # bell -> clock match cut
    T_WHIP = fr(seg["C"][0])                  # whip pan centre
    T_D = fr(seg["D"][0])                     # over-shoulder phone
    T_E = fr(e0)                              # into the void
    T_TYPE = (fr(e0 + v["type"][0]), fr(e0 + v["type"][1]))
    T_MORPH = (fr(e0 + v["morph"][0]), fr(e0 + v["morph"][1]))
    T_FOLD = fr(e0 + v["fold"][0])
    T_FLY = fr(e0 + v["fold"][1] + 1)
    T_F = fr(seg["F"][0])                     # rooftops
    T_G = fr(seg["G"][0])                     # cafe
    T_LAND = e["G_t_of"](1.9)
    T_PICK = e["G_t_of"](3.3)
    T_PING = e["G_t_of"](3.95)
    T_H = fr(seg["H"][0])
    T_RING = e["t_ring"]
    CUTS = [fr(m[0]) for m in e["montage"]]
    HALF = [fr(x) for x in e["half"]]
    T_J = fr(seg["J"][0])


def _init_default():
    import timeline as TL
    set_times(TL.get("short"))


_init_default()


def duck_envelope(v, n_out, start, hold=0.25, att=0.05, rel=0.45):
    """0..1 envelope that is 1 while the voice speaks (smoothed), aligned to the mix."""
    hop = int(0.01 * SR)
    nb = len(v) // hop
    r = np.sqrt((v[: nb * hop].reshape(nb, hop) ** 2).mean(1))
    gate = (r > r.max() * 10 ** (-32 / 20)).astype(float)
    k = int(hold / 0.01)
    gate = np.convolve(gate, np.ones(2 * k + 1), mode="same") > 0
    out = np.zeros(nb)
    g = 0.0
    ka, kr = 1 - np.exp(-0.01 / att), 1 - np.exp(-0.01 / rel)
    for i in range(nb):
        x = float(gate[i])
        g += (ka if x > g else kr) * (x - g)
        out[i] = g
    env = np.zeros(n_out)
    i0 = int(start * SR)
    e = np.repeat(out, hop)
    n = min(len(e), n_out - i0)
    env[i0:i0 + n] = e[:n]
    return env


def build(clipaudio):
    music = Bus()
    sfx = Bus()
    amb = Bus()

    # ---------------- ambience: quiet shop room tone (0 - T_E), cafe bed
    rt = filt(filt(rng.standard_normal((int(T_E * SR) + SR, 2)), "lowpass", 500), "highpass", 70) * 0.014
    rt[:, :] *= np.minimum(1, np.arange(len(rt)) / (0.4 * SR))[:, None]
    rt[-SR:] *= np.linspace(1, 0, SR)[:, None]
    amb.add(rt, 0)
    try:
        cafe, sr = sf.read(f"{clipaudio}/06_cafe.wav")
        seg = cafe[int(0.6 * sr):int(4.2 * sr)]
        seg = filt(seg, "highpass", 120)
        seg = seg / (np.sqrt((seg ** 2).mean()) + 1e-9) * 0.02
        e = np.ones(len(seg))
        e[: int(0.25 * SR)] = np.linspace(0, 1, int(0.25 * SR))
        e[-int(0.5 * SR):] = np.linspace(1, 0, int(0.5 * SR))
        amb.add(seg * e[:, None], T_G - 0.05)
    except Exception as ex:  # noqa: BLE001
        print("no cafe ambience:", ex, file=sys.stderr)
    # wind for the rooftop flight
    wind = band_noise(T_G - T_F + 0.4, lambda t: 500 + 900 * (0.5 + 0.5 * np.sin(t * 2.1)), lambda t: 900 + 0 * t, seed=9)
    wt = tt(len(wind) / SR)[: len(wind)]
    we = np.minimum(1, wt / 0.25) * np.minimum(1, (wt[-1] - wt) / 0.35) * (0.75 + 0.25 * np.sin(wt * 3.3))
    amb.add(wind * we[:, None] * 0.16, T_F)

    # ---------------- SFX
    # dust shimmer over the still bell
    for k in range(9):
        sfx.add(glass(nm("E7") + int(rng.choice([0, 3, 7, 12])), 0.035, 0.5), 0.5 + k * 0.29 + rng.uniform(0, 0.1),
                pan=rng.uniform(-0.7, 0.7))
    # clock ticks: on the match cut, then every second
    for k, tm in enumerate([T_MATCH, T_MATCH + 1.0, T_MATCH + 2.0, T_MATCH + 3.0, T_MATCH + 4.0]):
        sfx.add(tick(k % 2 == 0, 0.55 if k < 2 else 0.3), tm, pan=0.1)
    # whip pan
    sfx.add(whoosh(0.55, 300, 3800, peak=0.55, seed=11), T_WHIP - 0.3, 0.55)
    # nervous refresh taps
    for tm in (T_WHIP + 1.55, T_WHIP + 2.25, T_WHIP + 2.6):
        sfx.add(tap(0.35), tm, pan=0.15)
    # riser into the phone, then the plunge into the void
    rs = whoosh(1.5, 250, 5200, peak=0.97, seed=12, q=0.6)
    sfx.add(rs, T_E - 1.45, 0.45)
    t = tt(1.5)
    gl = np.sin(2 * np.pi * np.cumsum(220 * 2 ** (t / 1.5 * 2.3)) / SR) * (t / 1.5) ** 2 * 0.12
    sfx.add(gl, T_E - 1.5, 1.0)
    sfx.add(boom(0.4, 2.2), T_E)
    sfx.add(whoosh(1.0, 3000, 600, peak=0.08, seed=13), T_E, 0.3)
    # data-like typing
    tm = T_TYPE[0]
    while tm < T_TYPE[1]:
        sfx.add(tick(rng.random() < 0.5, rng.uniform(0.05, 0.11)), tm, pan=rng.uniform(-0.4, 0.4))
        tm += rng.uniform(0.022, 0.05)
    # morph shimmer
    for k in range(40):
        u = k / 40
        tm = T_MORPH[0] + (T_MORPH[1] - T_MORPH[0]) * u ** 0.8
        sfx.add(glass(nm("A6") + int(rng.choice([0, 2, 3, 7, 10, 12, 14])), 0.05 + 0.06 * u, 0.18), tm,
                pan=rng.uniform(-0.8, 0.8))
    sfx.add(whoosh(0.8, 800, 6000, peak=0.85, seed=14, q=0.5), T_MORPH[0], 0.18)
    # the sentence lands: soft bell-like chime
    sfx.add(bell(midi(nm("E6")), 0.22, 1.4, 0.4), T_MORPH[1] - 0.02, pan=0.0)
    # fold + fly away
    sfx.add(paper(0.42, 6), T_FOLD, 0.5, pan=0.0)
    sfx.add(whoosh(0.6, 500, 4200, peak=0.35, seed=15), T_FLY - 0.05, 0.5)
    # rooftop swooshes
    sfx.add(whoosh(0.9, 200, 2500, peak=0.5, seed=16), T_F + 0.55, 0.55)
    sfx.add(whoosh(0.9, 180, 2200, peak=0.5, seed=17), T_F + 2.35, 0.45)
    # cafe: plane lands, phone pick-up, notification
    sfx.add(paper(0.25, 8), T_LAND - 0.03, 0.5, pan=-0.2)
    sfx.add(tap(0.3), T_LAND + 0.05, pan=-0.2)
    sfx.add(tap(0.22), T_PICK, pan=0.2)
    sfx.add(chime(("E6", "B6"), vel=0.55), T_PING, pan=0.05)
    # breath before the bell: reversed bell swell
    rb = bell(780, 0.5, 2.2)[::-1]
    rb = rb[-int((T_RING - T_PING - 0.35) * SR):]
    sfx.add(rb * np.linspace(0, 1, len(rb)) ** 2, T_RING - len(rb) / SR, 0.55)
    # HERO: slow-motion bell
    sfx.add(shop_bell(780, 1.0, 2.6, strikes=((0, 1.0), (0.32, 0.45), (0.62, 0.25))), T_RING,
            0.95 if VOICE is None else 0.75)
    sfx.add(boom(0.6, 2.6), T_RING)
    sfx.add(bell(midi(nm("C6")), 0.14, 0.6, 0.3), T_RING + 0.03, pan=0.6)  # counter "1"
    # montage: bell on every cut, accelerating, slightly different pitches
    pitches = [1040, 1110, 990, 1170, 1060, 1240]
    for k, (tm, f0) in enumerate(zip(CUTS, pitches)):
        vo = 0.62 if VOICE is not None else 1.0  # leave room for the narration
        sfx.add(shop_bell(f0, 0.62 * vo, 0.7 - 0.06 * k, strikes=((0, 1.0), (0.1, 0.4))), tm, pan=(-0.3 if k % 2 else 0.3))
        sfx.add(filt(kick(0.45 * vo), "highpass", 50), tm)
    for tm in HALF:
        sfx.add(bell(midi(nm("G6")), 0.15, 0.4, 0.3), tm, pan=0.6)
    # tenth customer: final warm bell as the last shot starts
    sfx.add(shop_bell(1040, 0.85, 1.6, strikes=((0, 1.0), (0.2, 0.5), (0.45, 0.3), (0.8, 0.15))), T_J)
    sfx.add(boom(0.28, 2.4), T_J)
    sfx.add(shop_bell(1040, 0.18, 1.4, strikes=((0, 1.0), (0.3, 0.4))), T_J + 1.9, pan=-0.2)  # sway

    # ---------------- MUSIC
    # A-C: melancholic, sparse piano over a dark pad (A minor)
    music.add(filt(pad([nm("A2"), nm("E3"), nm("C4")], T_E + 0.2, attack=2.5, release=1.5, bright=0.35), "highpass", 90), 0, 0.38)
    for m, tm, v in [("E5", 0.35, 0.45), ("A4", 1.55, 0.4), ("C5", T_MATCH, 0.5), ("B4", T_WHIP, 0.45),
                     ("A4", T_WHIP + 1.2, 0.4), ("E4", T_WHIP + 2.3, 0.38), ("F4", T_D + 0.1, 0.35)]:
        music.add(piano(nm(m), 3.2, v), tm, 0.9, pan=-0.1)
    music.add(piano(nm("A3"), 3.0, 0.4), T_MATCH, 0.45)
    music.add(piano(nm("F3"), 3.0, 0.4), T_WHIP + 1.2, 0.45)
    # E: suspended glassy arpeggio inside the void, then warm F major when the sentence lands
    arp = ["A5", "C6", "E6", "B5", "A5", "E6", "C6", "B5"]
    tm, k = T_E + 0.15, 0
    while tm < T_MORPH[1]:
        music.add(glass(nm(arp[k % len(arp)]), 0.05 + 0.08 * (tm - T_E) / (T_MORPH[1] - T_E), 0.3), tm,
                  pan=0.5 * np.sin(k))
        tm += 0.125
        k += 1
    music.add(pad([nm("A3"), nm("C4"), nm("E4"), nm("B4")], T_MORPH[1] - T_E + 0.3, attack=1.6, release=0.4,
                  bright=0.5), T_E, 0.5)
    music.add(pad([nm("F3"), nm("A3"), nm("C4"), nm("E4")], T_F - T_MORPH[1] + 0.5, attack=0.25, release=0.5,
                  bright=0.7), T_MORPH[1], 0.75)
    music.add(piano(nm("C5"), 2.5, 0.45), T_MORPH[1], 0.8)
    music.add(piano(nm("F3"), 2.5, 0.45), T_MORPH[1], 0.6)
    # F: the flight - uplifting strings + piano octaves + drums (C G Am F)
    prog = [("C", [nm("C3"), nm("G3"), nm("E4"), nm("C5")]), ("G", [nm("B2"), nm("G3"), nm("D4"), nm("B4")]),
            ("Am", [nm("A2"), nm("E3"), nm("C4"), nm("A4")]), ("F", [nm("F2"), nm("C3"), nm("A3"), nm("F4")])]
    seg = (T_G - T_F) / 4
    mel = [("E5", "G5"), ("D5", "B5"), ("C5", "E5"), ("A4", "C5")]
    for i, (_, notes) in enumerate(prog):
        st = T_F + i * seg
        music.add(pad(notes, seg + 0.6, attack=0.18 if i else 0.05, release=0.5, bright=0.95), st, 0.95)
        music.add(piano(notes[0], 2.2, 0.55), st, 0.6)
        for j, m in enumerate(mel[i]):
            music.add(piano(nm(m), 1.8, 0.55), st + j * seg / 2, 0.85, pan=0.15)
            music.add(piano(nm(m) + 12, 1.5, 0.35), st + j * seg / 2, 0.35, pan=0.25)
        music.add(kick(0.3), st)
        for h in range(8):
            music.add(hat(0.16 if h % 2 else 0.1), st + h * seg / 8, pan=0.3)
    # G: warm, calmer (F -> C), then Gsus held breath until the ring
    music.add(pad([nm("F2"), nm("C3"), nm("A3"), nm("E4")], 1.9, attack=0.2, release=0.6, bright=0.6), T_G, 0.7)
    music.add(pad([nm("C3"), nm("G3"), nm("E4"), nm("D5")], T_PING - T_G - 1.2 + 0.4, attack=0.4, release=0.4, bright=0.6),
              T_G + 1.6, 0.6)
    for m, dt in [("E5", 0.0), ("D5", 0.55), ("C5", 1.1), ("G4", 1.65)]:
        music.add(piano(nm(m), 2.0, 0.42), T_G + dt, 0.75, pan=-0.1)
    music.add(pad([nm("G2"), nm("D3"), nm("C4"), nm("G4")], T_RING - T_PING + 0.2, attack=1.2, release=0.15, bright=0.45),
              T_PING, 0.55)
    # H/I: bloom on the ring, then driving montage stabs (C G Am F G C)
    music.add(pad([nm("C3"), nm("G3"), nm("E4"), nm("C5"), nm("G5")], CUTS[0] - T_RING + 0.3, attack=0.05,
                  release=0.4, bright=1.0), T_RING, 0.9)
    stabs = [[nm("C3"), nm("E4"), nm("G4"), nm("C5")], [nm("B2"), nm("D4"), nm("G4"), nm("B4")],
             [nm("A2"), nm("C4"), nm("E4"), nm("A4")], [nm("F2"), nm("C4"), nm("F4"), nm("A4")],
             [nm("G2"), nm("D4"), nm("G4"), nm("B4")], [nm("C3"), nm("E4"), nm("G4"), nm("C5")]]
    for k, tm in enumerate(CUTS):
        nxt = CUTS[k + 1] if k + 1 < len(CUTS) else T_J
        music.add(filt(pad(stabs[k], nxt - tm + 0.12, attack=0.01, release=0.1, bright=1.1), "highpass", 110), tm, 0.95)
        for n in stabs[k][1:3]:
            music.add(piano(n + 12, 0.8, 0.5), tm, 0.5)
    # accelerating hats under the montage
    tm, step = CUTS[0], 0.125
    while tm < T_J - 0.02:
        music.add(hat(0.18, 0.03), tm, pan=0.25)
        tm += step
        step = max(0.055, step * 0.93)
    # J: warm resolve, Cmaj9, slow piano arpeggio, gentle ending
    music.add(pad([nm("C3"), nm("G3"), nm("E4"), nm("B4"), nm("D5"), nm("G5")], DUR - T_J, attack=0.05, release=2.2,
                  bright=0.75), T_J, 0.95)
    for m, dt, v in [("C3", 0.0, 0.55), ("G3", 0.35, 0.45), ("E4", 0.7, 0.45), ("D5", 1.05, 0.45), ("G5", 1.6, 0.4),
                     ("E5", 2.3, 0.38), ("C5", 3.0, 0.36)]:
        music.add(piano(nm(m), 3.5, v), T_J + dt, 0.85, pan=0.1)
    for k, m in enumerate(["G6", "E6", "D7", "B6", "G6", "C7"]):
        music.add(glass(nm(m), 0.05, 0.6), T_J + 0.9 + k * 0.42, pan=0.6 * np.sin(k * 1.7))

    if VOICE is not None:
        # musical button once the narration has finished
        t_end = VOICE[1] + VOICE[2]
        for n_ in ("C4", "E4", "G4", "C5"):
            music.add(piano(nm(n_), 2.5, 0.38), t_end + 0.15, 0.7)
        sfx.add(shop_bell(1040, 0.22, 1.2, strikes=((0, 1.0), (0.25, 0.4))), t_end + 0.2, pan=-0.2)

    # ---------------- mix
    m = reverb(music.x, IR_HALL, 0.28)
    s = reverb(sfx.x, IR_ROOM, 0.18) * 0.82 + reverb(sfx.x, IR_HALL, 1.0) * 0.12
    a = amb.x
    if VOICE is None:
        mix = m * 0.95 + s * 1.0 + a * 1.0
    else:
        v, start, _ = VOICE
        v = filt(v, "highpass", 80)
        hop = int(0.01 * SR)
        nb = len(v) // hop
        r = np.sqrt((v[: nb * hop].reshape(nb, hop) ** 2).mean(1))
        active = r[r > r.max() * 10 ** (-32 / 20)]
        v = v * (0.13 / np.sqrt((active ** 2).mean()))
        env = duck_envelope(v, N, start)[:, None]
        vb = Bus()
        vb.add(v, start, 1.0, pan=0.0)
        mix = m * 0.95 * (1 - DUCK["music"] * env) + s * (1 - DUCK["sfx"] * env) + a * (1 - DUCK["amb"] * env) \
            + vb.x * DUCK["voice"]
    # gentle master: low cut + low shelf, soft clip, fade
    mix = filt(mix, "highpass", 38, order=4)
    low = filt(mix, "lowpass", 120)
    mix = mix - 0.35 * low
    peak = np.abs(mix).max()
    mix = mix / peak * 0.9
    drive = 1.3 if VOICE is None else 1.08
    mix = np.tanh(mix * drive) / np.tanh(drive)
    fade = int(0.6 * SR)
    mix[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
    mix[: int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))[:, None]
    return mix, m, s, a


if __name__ == "__main__":
    import argparse

    import timeline as TL

    ap = argparse.ArgumentParser()
    ap.add_argument("clipaudio")
    ap.add_argument("out")
    ap.add_argument("--edit", default="short", choices=sorted(TL.EDITS))
    ap.add_argument("--voice", help="mono/stereo WAV at 48 kHz with the narration")
    args = ap.parse_args()
    ed = TL.get(args.edit)
    set_times(ed)
    if args.voice:
        vx, vsr = sf.read(args.voice)
        assert vsr == SR, "resample the voice to 48 kHz first"
        if vx.ndim > 1:
            vx = vx.mean(1)
        hop = int(0.01 * SR)
        nb = len(vx) // hop
        rr = np.sqrt((vx[: nb * hop].reshape(nb, hop) ** 2).mean(1))
        speech_end = np.where(rr > rr.max() * 10 ** (-40 / 20))[0][-1] * 0.01
        VOICE = (vx, ed["voice"]["start"], speech_end)
    mix, m, s, a = build(args.clipaudio)
    sf.write(args.out, mix.astype(np.float32), SR, subtype="FLOAT")
    for name, x in (("music", m), ("sfx", s), ("amb", a)):
        r = 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12)
        print(name, f"rms {r:.1f} dBFS (pre-master)")
