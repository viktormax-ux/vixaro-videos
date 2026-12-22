"""Synthesize an original music bed + sound effects for a clip (royalty-free: everything is generated here).
Usage: python3 audio.py clip.json out.wav
clip.json comes from render.js: {duration, music, drop, sfx:[{t,type,...}]}
"""
import json, sys, wave
import numpy as np

SR = 44100
rs = np.random.RandomState(11)


def t_axis(d):
    return np.arange(int(d * SR)) / SR


def env(n, a=0.005, d=0.1, s=0.0, r=0.05, hold=0.0):
    """ADSR envelope with n samples total."""
    a_n, d_n, h_n, r_n = int(a * SR), int(d * SR), int(hold * SR), int(r * SR)
    e = np.zeros(n)
    i = 0
    seg = lambda m: max(0, min(m, n - i))
    m = seg(a_n); e[i:i + m] = np.linspace(0, 1, a_n)[:m]; i += m
    m = seg(d_n); e[i:i + m] = np.linspace(1, s, d_n)[:m] if d_n else []; i += m
    m = seg(h_n); e[i:i + m] = s; i += m
    m = seg(r_n); e[i:i + m] = np.linspace(s, 0, r_n)[:m] if r_n else []; i += m
    return e


def fft_filter(x, lo=None, hi=None, slope=18.0):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    g = np.ones_like(f)
    if hi:
        g *= 1 / np.sqrt(1 + (f / hi) ** (2 * slope / 6))
    if lo:
        g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * slope / 6))
    return np.fft.irfft(X * g, len(x))


def reverb(x, decay=2.2, wet=0.3, pre=0.02):
    n = int(decay * SR)
    ir = rs.randn(n) * np.exp(-np.linspace(0, 7, n))
    ir = fft_filter(ir, hi=5000)
    ir[: int(pre * SR)] = 0
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    L = len(x) + n
    y = np.fft.irfft(np.fft.rfft(x, L) * np.fft.rfft(ir, L), L)[: len(x)]
    return x * (1 - wet) + y * wet * 0.9


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def add(buf, sig, t0):
    i = int(t0 * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    if i < 0:
        sig = sig[-i:]; i = 0; j = min(len(buf), len(sig))
    buf[i:j] += sig[: j - i]


# ---------------- instruments ----------------
def pad(freqs, dur, att=1.2, rel=1.6, bright=1800):
    n = int((dur + rel) * SR); tt = np.arange(n) / SR
    s = np.zeros(n)
    for f in freqs:
        for det in (-0.12, 0.0, 0.12):
            ff = f * 2 ** (det / 12)
            ph = rs.rand() * 6.28
            s += np.sin(2 * np.pi * ff * tt + ph) + 0.35 * np.sin(4 * np.pi * ff * tt + ph) + 0.12 * np.sin(6 * np.pi * ff * tt)
    s = fft_filter(s, hi=bright)
    e = np.minimum(1, tt / att) * np.where(tt > dur, np.maximum(0, 1 - (tt - dur) / rel), 1)
    return s * e / (len(freqs) * 3)


def bell(f, dur=2.2, amp=1.0):
    n = int(dur * SR); tt = np.arange(n) / SR
    s = (np.sin(2 * np.pi * f * tt) * np.exp(-tt * 2.2) + 0.45 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt * 4)
         + 0.2 * np.sin(2 * np.pi * f * 5.4 * tt) * np.exp(-tt * 7))
    return s * amp * np.minimum(1, tt / 0.004)


def ep(freqs, dur, amp=1.0):  # electric piano-ish
    n = int((dur + 0.6) * SR); tt = np.arange(n) / SR
    s = np.zeros(n)
    for f in freqs:
        s += (np.sin(2 * np.pi * f * tt + 0.6 * np.sin(2 * np.pi * f * 2 * tt) * np.exp(-tt * 3))) * np.exp(-tt * 1.6)
    trem = 1 + 0.12 * np.sin(2 * np.pi * 4.5 * tt)
    e = np.minimum(1, tt / 0.01) * np.where(tt > dur, np.maximum(0, 1 - (tt - dur) / 0.6), 1)
    return s * trem * e * amp / len(freqs)


def kick(amp=1.0, punch=1.0):
    n = int(0.42 * SR); tt = np.arange(n) / SR
    f = 46 + 110 * np.exp(-tt * 28) * punch
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-tt * 7.5)
    click = rs.randn(n) * np.exp(-tt * 300) * 0.25
    return np.tanh((s + click) * 1.6) * amp


def snare(amp=1.0):
    n = int(0.3 * SR); tt = np.arange(n) / SR
    nz = fft_filter(rs.randn(n), lo=1200, hi=9000) * np.exp(-tt * 16)
    tone = np.sin(2 * np.pi * 185 * tt) * np.exp(-tt * 25)
    return (nz * 0.9 + tone * 0.6) * amp


def clap(amp=1.0):
    n = int(0.35 * SR); tt = np.arange(n) / SR
    nz = fft_filter(rs.randn(n), lo=900, hi=6000)
    e = np.zeros(n)
    for o in (0, 0.011, 0.022):
        e += np.where(tt >= o, np.exp(-(tt - o) * 80), 0)
    e += np.where(tt >= 0.03, np.exp(-(tt - 0.03) * 12), 0) * 0.6
    return nz * e * amp * 0.8


def hat(amp=1.0, open_=False):
    n = int((0.25 if open_ else 0.06) * SR); tt = np.arange(n) / SR
    s = fft_filter(rs.randn(n), lo=7000) * np.exp(-tt * (14 if open_ else 70))
    return s * amp


def bass(f, dur, amp=1.0, saw=False):
    n = int((dur + 0.05) * SR); tt = np.arange(n) / SR
    if saw:
        s = sum(np.sin(2 * np.pi * f * k * tt) / k for k in range(1, 7))
        s = fft_filter(s, hi=420)
    else:
        s = np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(4 * np.pi * f * tt)
    e = np.minimum(1, tt / 0.008) * np.where(tt > dur, np.maximum(0, 1 - (tt - dur) / 0.05), 1)
    return s * e * amp


def stab(freqs, dur=0.18, amp=1.0, cutoff=2600):
    n = int((dur + 0.25) * SR); tt = np.arange(n) / SR
    s = np.zeros(n)
    for f in freqs:
        for det in (-0.08, 0.08):
            ff = f * 2 ** (det / 12)
            s += sum(np.sin(2 * np.pi * ff * k * tt) / k for k in range(1, 9))
    s = fft_filter(s, hi=cutoff)
    e = np.minimum(1, tt / 0.004) * np.exp(-tt * 9)
    return s * e * amp / (len(freqs) * 2)


# ---------------- sfx ----------------
def sfx(kind, o):
    p = o.get('pitch', 1.0)
    if kind == 'pop':
        n = int(0.25 * SR); tt = np.arange(n) / SR
        f = 620 * p * (1 + 0.6 * np.exp(-tt * 60))
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 22)
        return reverb(s, 0.8, 0.25) * 0.55
    if kind == 'tick':
        n = int(0.08 * SR); tt = np.arange(n) / SR
        s = np.sin(2 * np.pi * 2400 * p * tt) * np.exp(-tt * 90) + fft_filter(rs.randn(n), lo=3000) * np.exp(-tt * 200) * 0.3
        return s * 0.35
    if kind == 'click':
        n = int(0.12 * SR); tt = np.arange(n) / SR
        s = fft_filter(rs.randn(n), lo=800, hi=6000) * np.exp(-tt * 140) + np.sin(2 * np.pi * 180 * tt) * np.exp(-tt * 60) * 0.6
        return s * 0.9
    if kind in ('whoosh', 'whoosh_up'):
        d = o.get('dur', 0.55); n = int(d * SR); tt = np.arange(n) / SR
        low = fft_filter(rs.randn(n), lo=250, hi=1400)
        high = fft_filter(rs.randn(n), lo=1500, hi=4500)
        k = tt / d
        e = np.sin(np.pi * np.clip(k, 0, 1)) ** 2
        mixk = k if kind == 'whoosh_up' else np.sin(np.pi * k)
        return (low * (1 - mixk * 0.6) + high * mixk * 0.5) * e * 0.35
    if kind == 'swell':
        d = 1.4; n = int(d * SR); tt = np.arange(n) / SR
        s = pad([mtof(62), mtof(69), mtof(74)], 0.6, att=0.5, rel=0.8, bright=2500)[:n]
        return s * 0.6
    if kind == 'scribble':
        d = o.get('dur', 0.6); n = int(d * SR); tt = np.arange(n) / SR
        nz = fft_filter(rs.randn(n), lo=2200, hi=5000)
        am = 0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 7 * tt + 2 * np.sin(2 * np.pi * 3.1 * tt)))
        return nz * am * 0.05 * np.minimum(1, tt / 0.03) * np.minimum(1, (d - tt) / 0.05)
    if kind == 'chime':
        s = bell(mtof(81), 2.5, 0.5); s2 = bell(mtof(86), 2.5, 0.4)
        out = np.zeros(len(s) + int(0.12 * SR)); out[: len(s)] += s; out[int(0.12 * SR):] += s2
        return reverb(out, 2.0, 0.35) * 0.45
    if kind == 'type':
        d = o.get('dur', 0.8); n = int(d * SR); out = np.zeros(n)
        k = 0.0
        while k < d - 0.03:
            m = int(0.03 * SR); tt = np.arange(m) / SR
            c = fft_filter(rs.randn(m), lo=2000, hi=8000) * np.exp(-tt * 260) * (0.6 + 0.4 * rs.rand())
            add(out, c, k); k += 0.055 + rs.rand() * 0.05
        return out * 0.35
    if kind == 'send':
        n = int(0.3 * SR); tt = np.arange(n) / SR
        f = 500 + 1400 * tt / 0.3
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 12) * 0.4
        return s + sfx('whoosh', {'dur': 0.3})[:n] * 0.5
    if kind == 'receive':
        s1 = bell(mtof(84), 0.8, 0.5); s2 = bell(mtof(88), 0.8, 0.5)
        out = np.zeros(len(s1) + int(0.09 * SR)); out[: len(s1)] += s1; out[int(0.09 * SR):] += s2
        return out * 0.45
    if kind == 'error':
        n = int(0.35 * SR); tt = np.arange(n) / SR
        s = (np.sign(np.sin(2 * np.pi * 140 * tt)) * 0.3 + np.sin(2 * np.pi * 147 * tt)) * np.exp(-tt * 7)
        return fft_filter(s, hi=1800) * 0.35
    if kind == 'stamp':
        k = kick(1.0, 1.4)
        nz = fft_filter(rs.randn(len(k)), lo=200, hi=3000) * np.exp(-np.arange(len(k)) / SR * 30) * 0.5
        return reverb(k + nz, 1.0, 0.2) * 0.8
    if kind == 'thump':
        n = int(0.2 * SR); tt = np.arange(n) / SR
        f = 90 + 160 * np.exp(-tt * 50)
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 22) + fft_filter(rs.randn(n), lo=400, hi=3000) * np.exp(-tt * 90) * 0.5
        return s * 0.75 * o.get('amp', 1.0)
    if kind == 'whistle':
        d = o.get('dur', 0.55); n = int(d * SR); tt = np.arange(n) / SR
        f = 2900 + 120 * np.sign(np.sin(2 * np.pi * 32 * tt))
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.8 + 0.2 * np.sin(2 * np.pi * 32 * tt))
        s += fft_filter(rs.randn(n), lo=2000, hi=5000) * 0.15
        e = np.minimum(1, tt / 0.02) * np.minimum(1, (d - tt) / 0.06)
        return reverb(s * e, 1.0, 0.25) * 0.28
    if kind == 'riser':
        d = o.get('dur', 1.5); n = int(d * SR); tt = np.arange(n) / SR
        f = 200 * 2 ** (tt / d * 3)
        s = sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k for k in range(1, 5))
        nz = fft_filter(rs.randn(n), lo=2000) * (tt / d) ** 2 * 0.5
        return (s * 0.25 + nz) * (tt / d) ** 1.5 * 0.5
    if kind == 'impact':
        k = kick(1.2, 1.6)
        n = int(1.6 * SR); out = np.zeros(n); out[: len(k)] += k
        tail = fft_filter(rs.randn(n), hi=900) * np.exp(-np.arange(n) / SR * 3.5) * 0.35
        return reverb(out + tail, 1.5, 0.25) * 0.85
    if kind == 'ding':  # phone notification, pitch rises as thoughts pile up
        f = mtof(o.get('note', 88)) * p
        s1 = bell(f, 0.7, 0.55); s2 = bell(f * 1.335, 0.7, 0.4)
        out = np.zeros(len(s1) + int(0.07 * SR)); out[: len(s1)] += s1; out[int(0.07 * SR):] += s2
        return reverb(out, 0.9, 0.2) * 0.42
    if kind == 'heart':  # lub-dub
        out = np.zeros(int(0.6 * SR))
        for off, a in ((0.0, 1.0), (0.18, 0.7)):
            n = int(0.16 * SR); tt = np.arange(n) / SR
            f = 48 + 40 * np.exp(-tt * 40)
            add(out, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 26) * a, off)
        return fft_filter(out, hi=300) * 0.9 * o.get('amp', 1.0)
    if kind == 'glitch':
        n = int(0.25 * SR); out = np.zeros(n)
        for i in range(0, n, 900):
            seg = np.sign(np.sin(2 * np.pi * (200 + rs.rand() * 1600) * np.arange(min(900, n - i)) / SR)) * (rs.rand() > 0.3)
            out[i:i + len(seg)] = seg
        return fft_filter(out, hi=4000) * 0.15
    raise ValueError(kind)


# ---------------- music beds ----------------
def music_ambient(D):
    buf = np.zeros(int((D + 3) * SR))
    chords = [[50, 57, 62, 66, 69], [47, 54, 59, 62, 66], [43, 50, 55, 59, 62], [45, 52, 57, 61, 64]]  # Dmaj9, Bm, Gmaj7, A
    t = 0.0; i = 0
    while t < D + 1:
        add(buf, pad([mtof(m) for m in chords[i % 4]], 4.2, att=1.4, rel=2.0, bright=1500) * 0.9, t)
        add(buf, bass(mtof(chords[i % 4][0] - 12), 4.0, 0.14), t)
        t += 4.0; i += 1
    scale = [74, 76, 78, 81, 83, 86, 88]
    r = np.random.RandomState(3); t = 0.8
    while t < D:
        add(buf, bell(mtof(scale[r.randint(len(scale))]), 2.5, 0.16), t)
        t += 0.75 * (1 + r.randint(3))
    buf = reverb(buf, 3.5, 0.45)
    return buf[: int(D * SR)] * 0.55


def music_lofi(D, bpm=96):
    buf = np.zeros(int((D + 3) * SR)); b = 60 / bpm
    prog_ = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]  # Fmaj7 Em7 Dm7 Cmaj7
    roots = [41, 40, 38, 36]
    nb = int(D / b) + 4
    for k in range(nb):
        t = k * b; bar = k // 4; beat = k % 4
        if beat == 0:
            add(buf, ep([mtof(m) for m in prog_[bar % 4]], 4 * b * 0.95, 0.5), t)
            add(buf, bass(mtof(roots[bar % 4]), b * 1.5, 0.55), t)
        if beat == 2:
            add(buf, bass(mtof(roots[bar % 4] + 7), b * 0.9, 0.4), t + b * 0.5)
        if beat in (0,) or (beat == 2 and bar % 2 == 1):
            add(buf, kick(0.75), t)
        if beat == 2 and bar % 2 == 0:
            add(buf, kick(0.6), t + b * 0.5)
        if beat in (1, 3):
            add(buf, snare(0.38), t)
        for sub in (0, 0.5):
            sw = 0.06 * b if sub else 0
            add(buf, hat(0.16 if sub else 0.22), t + sub * b + sw)
    crackle = np.zeros(len(buf)); idx = rs.randint(0, len(buf), int(D * 25)); crackle[idx] = rs.randn(len(idx)) * 0.15
    buf += fft_filter(crackle, lo=1500, hi=8000)
    buf = fft_filter(buf, hi=9000)
    return reverb(buf, 1.2, 0.15)[: int(D * SR)] * 0.6


def music_sport(D, bpm=126, drop=2.6):
    buf = np.zeros(int((D + 3) * SR)); b = 60 / bpm
    # A minor: Am F C G
    chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
    roots = [33, 29, 36, 31]
    nb = int(D / b) + 4
    for k in range(nb):
        t = k * b; bar = k // 4; beat = k % 4
        pre = t < drop
        if pre:
            # intro: filtered stabs + soft kick on 1
            if beat == 0:
                add(buf, kick(0.45), t)
            add(buf, stab([mtof(m + 12) for m in chords[bar % 4]], 0.12, 0.35, cutoff=900), t + b * 0.5)
            continue
        add(buf, kick(0.95), t)
        if beat in (1, 3):
            add(buf, clap(0.55), t)
        add(buf, hat(0.22, open_=True), t + b * 0.5)
        add(buf, hat(0.12), t + b * 0.25); add(buf, hat(0.12), t + b * 0.75)
        for sub in (0.5,):
            add(buf, bass(mtof(roots[bar % 4] + 12), b * 0.42, 0.42, saw=True), t + sub * b)
        if beat in (0, 2):
            pattern = [0, 0.75] if beat == 0 else [0.5]
            for off in pattern:
                add(buf, stab([mtof(m + 12) for m in chords[bar % 4]], 0.14, 0.42, cutoff=3200), t + off * b)
    # sidechain-ish pump after drop
    tt = np.arange(len(buf)) / SR
    ph = ((tt - drop) % b) / b
    pump = np.where(tt > drop, 0.55 + 0.45 * np.minimum(1, ph * 4), 1)
    return reverb(buf * pump, 1.0, 0.12)[: int(D * SR)] * 0.55


def main():
    meta = json.load(open(sys.argv[1])); out = sys.argv[2]
    D = meta['duration']
    kind = meta['music']
    if kind == 'ambient':
        mus = music_ambient(D)
    elif kind == 'lofi':
        mus = music_lofi(D, meta.get('bpm') or 96)
    else:
        mus = music_sport(D, meta.get('bpm') or 126, meta.get('drop') or 2.6)
    mus /= np.max(np.abs(mus)) + 1e-9
    fx = np.zeros(int((D + 3) * SR))
    for c in meta['sfx']:
        add(fx, sfx(c['type'], c) * c.get('gain', 1.0), c['t'])
    fx = fx[: int(D * SR)]
    import os
    # With a voiceover (VO=1) the effects stay lower so the bed never competes with the words.
    voice = meta.get('voice')
    if voice:
        # Voiceover: the bed ducks under the words, effects duck less, voice stays on top.
        vpath = os.path.join(os.path.dirname(os.path.abspath(__file__)), voice)
        with wave.open(vpath, 'rb') as w:
            assert w.getsampwidth() == 2 and w.getframerate() == SR, 'voice must be 16-bit 44.1 kHz wav'
            vo = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768
            if w.getnchannels() == 2:
                vo = vo.reshape(-1, 2).mean(1)
        vo = fft_filter(vo, lo=80)
        vo = vo[: int(D * SR)]
        vo = np.pad(vo, (0, int(D * SR) - len(vo)))
        vo /= np.max(np.abs(vo)) + 1e-9
        # speech envelope: 40 ms RMS, then smoothed so the duck breathes instead of pumping
        k = int(0.04 * SR); e = np.sqrt(np.convolve(vo ** 2, np.ones(k) / k, mode='same'))
        e = np.clip(e / 0.12, 0, 1)
        sm = int(0.18 * SR); e = np.convolve(e, np.hanning(sm) / np.hanning(sm).sum(), mode='same')
        e = np.clip(e * 1.4, 0, 1)
        mix = mus * 0.42 * (1 - 0.72 * e) + fx * 0.9 * (1 - 0.45 * e) + vo * 1.25
    else:
        mv, fv = (0.30, 0.65) if os.environ.get('VO') else (0.42, 0.9)
        mix = mus * mv + fx * fv
    # fades
    n = len(mix); fade = int(0.04 * SR); mix[:fade] *= np.linspace(0, 1, fade)
    fo = int(0.5 * SR); mix[-fo:] *= np.linspace(1, 0, fo)
    mix = np.tanh(mix * 1.2) / np.tanh(1.2)
    mix /= np.max(np.abs(mix)) + 1e-9
    mix *= 0.89
    st = np.stack([mix, mix], 1)
    pcm = (st * 32767).astype(np.int16)
    with wave.open(out, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print('wrote', out, f'{D:.1f}s')


if __name__ == '__main__':
    main()
