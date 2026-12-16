"""Music, sound effects and the final mix for one reel. Everything here is synthesised from scratch (numpy only),
so the soundtrack is free to use anywhere.

    python audio.py <events.json> <voice.wav> <out.wav>

events.json comes from `render.js events`: beat times plus the sound events the engine and the clip emit.
The result is 48 kHz stereo, loudness-normalised to -14 LUFS with a -1.5 dBTP ceiling (two-pass loudnorm).
"""
import json, subprocess, sys
import numpy as np

SR = 48000
BPM = 96
BEAT = 60 / BPM
BAR = 4 * BEAT
rng = np.random.default_rng(7)


def T(d): return np.arange(int(d * SR)) / SR


def env(n, a=0.005, d=0.3, curve=1.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d) ** curve
    return e


def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, len(x))


def tilt(x, fc):  # gentle low-pass: 1/(1+(f/fc)^2)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / fc) ** 2), len(x))


def norm(x, peak=1.0): return x / (np.max(np.abs(x)) + 1e-9) * peak


def note_hz(n): return 440 * 2 ** ((n - 69) / 12)


# ------------------------------------------------------------------ drum + instrument voices
def kick():
    t = T(0.45); f = 45 + 75 * np.exp(-t / 0.035); ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * env(len(t), 0.002, 0.22) + 0.35 * band(rng.standard_normal(len(t)), 1500, 6000) * env(len(t), 0.001, 0.006)
    return norm(np.tanh(1.6 * x), 0.9)


def clap():
    n = int(0.3 * SR); x = np.zeros(n); nz = band(rng.standard_normal(n), 900, 5000)
    for k, off in enumerate([0, 0.011, 0.023]):
        i = int(off * SR); x[i:] += nz[: n - i] * env(n - i, 0.001, 0.012 if k < 2 else 0.11)
    return norm(x, 0.6)


def hat(open_=False):
    n = int((0.25 if open_ else 0.06) * SR)
    return norm(band(rng.standard_normal(n), 7000, 16000) * env(n, 0.001, 0.08 if open_ else 0.014), 0.28 if open_ else 0.22)


def sub(freq, dur):
    t = T(dur); x = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(4 * np.pi * freq * t)
    e = np.minimum(1, t / 0.01) * np.minimum(1, (dur - t) / 0.03)
    return np.tanh(1.3 * x) * e * 0.55


def pad(notes, dur):
    t = T(dur); x = np.zeros(len(t))
    for n in notes:
        f0 = note_hz(n)
        for det in (-0.12, 0.0, 0.12):
            f = f0 * 2 ** (det / 12)
            for h in range(1, 9):
                x += np.sin(2 * np.pi * f * h * t + rng.uniform(0, 6.28)) / h ** 1.6
    a = np.minimum(1, t / 0.35) * np.minimum(1, (dur - t) / 0.4)
    return x * a / (len(notes) * 9)


def pluck(n, dur=0.35):
    t = T(dur); f = note_hz(n)
    x = sum(np.sin(2 * np.pi * f * h * t) * np.exp(-t * (6 + 5 * h)) / h for h in range(1, 6))
    return x * np.minimum(1, t / 0.003) * 0.35


# ------------------------------------------------------------------ sound effects
def sweep_noise(dur, f0, f1, width=0.6, parts=70, rise=0.5):
    t = T(dur); fc = f0 * (f1 / f0) ** (t / dur); x = np.zeros(len(t))
    for _ in range(parts):
        r = 2 ** rng.uniform(-width, width); ph = 2 * np.pi * np.cumsum(fc * r) / SR + rng.uniform(0, 6.28)
        x += np.sin(ph)
    e = np.where(t < dur * rise, (t / (dur * rise)) ** 2, np.exp(-(t - dur * rise) / (dur * (1 - rise) / 3)))
    return x * e / parts


def sfx_bank():
    b = {}
    b['whoosh'] = norm(sweep_noise(0.42, 350, 3200, 0.7, 80, 0.55), 0.55)
    t = T(1.1); up = sweep_noise(1.1, 300, 5000, 0.5, 60, 0.97) + 0.4 * np.sin(2 * np.pi * np.cumsum(220 * 2 ** (2 * t / 1.1)) / SR) * (t / 1.1) ** 2
    boom_t = T(1.2); boom = np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-boom_t / 0.06)) / SR) * env(len(boom_t), 0.003, 0.45)
    boom += 0.3 * band(rng.standard_normal(len(boom_t)), 80, 2500) * env(len(boom_t), 0.002, 0.12)
    b['riser_pre'] = norm(up, 0.45); b['impact'] = norm(np.tanh(1.5 * boom), 0.8)
    t = T(0.09); b['pop'] = norm(np.sin(2 * np.pi * np.cumsum(1050 - 450 * t / 0.09) / SR) * env(len(t), 0.002, 0.03), 0.4)
    n = int(0.35 * SR); x = np.zeros(n)
    for off, lo, hi, g in [(0, 1800, 7000, 1.0), (0.055, 1200, 5000, 0.8)]:
        i = int(off * SR); x[i:] += g * band(rng.standard_normal(n - i), lo, hi) * env(n - i, 0.0005, 0.008)
    tt = T(0.35); x += 0.6 * np.sin(2 * np.pi * 140 * tt) * env(len(tt), 0.002, 0.05)
    b['lock'] = norm(x, 0.55)
    t = T(1.4); b['ding'] = norm(sum(a * np.sin(2 * np.pi * 1318.5 * r * t) * np.exp(-t / d) for r, a, d in [(1, 1, 0.6), (2.76, 0.4, 0.25), (5.4, 0.2, 0.12)]) * np.minimum(1, t / 0.002), 0.32)
    n = int(0.03 * SR); b['tick'] = norm(band(rng.standard_normal(n), 2500, 6000) * env(n, 0.0005, 0.004), 0.3)
    n = int(0.06 * SR); tt = T(0.06)
    b['key'] = norm(band(rng.standard_normal(n), 1800, 6000) * env(n, 0.0005, 0.006) + 0.5 * np.sin(2 * np.pi * 180 * tt) * env(n, 0.001, 0.012), 0.28)
    t = T(0.25); b['kick'] = norm(np.sin(2 * np.pi * np.cumsum(55 + 90 * np.exp(-t / 0.02)) / SR) * env(len(t), 0.001, 0.07)
                                  + 0.7 * band(rng.standard_normal(len(t)), 600, 4000) * env(len(t), 0.0005, 0.012), 0.6)
    t = T(0.35); b['thud'] = norm(np.sin(2 * np.pi * np.cumsum(48 + 40 * np.exp(-t / 0.03)) / SR) * env(len(t), 0.002, 0.11)
                                  + 0.25 * band(rng.standard_normal(len(t)), 150, 1200) * env(len(t), 0.001, 0.03), 0.55)
    return b


def place(buf, x, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= buf.shape[1] or i + len(x) <= 0: return
    j = min(buf.shape[1], i + len(x)); s = max(0, -i)
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[0, max(0, i):j] += x[s:j - i] * gain * l * 1.41; buf[1, max(0, i):j] += x[s:j - i] * gain * r * 1.41


# ------------------------------------------------------------------ music
PROG = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]   # Am  F  C  G
ARP = [0, 2, 1, 2, 0, 2, 1, 2]


def music(total, beats):
    n = int((total + 2) * SR); stems = {k: np.zeros((2, n)) for k in ('drums', 'bass', 'pad', 'pluck')}
    K, C, H, HO = kick(), clap(), hat(), hat(True)
    bar = 0; t0 = 0.0
    while t0 < total + BAR:
        root, chord = PROG[bar % 4]
        place(stems['pad'], pad(chord, BAR + 0.4), t0, 0.9, -0.2); place(stems['pad'], pad([c + 12 for c in chord], BAR + 0.4), t0, 0.35, 0.3)
        for s16 in range(16):
            ts = t0 + s16 * BEAT / 4
            if s16 in (0, 8, 10): place(stems['drums'], K, ts, 0.9)
            if s16 in (4, 12): place(stems['drums'], C, ts, 0.55, 0.05)
            if s16 % 2 == 0: place(stems['drums'], H, ts + 0.004, 0.55 if s16 % 4 else 0.35, 0.35)
            if s16 == 14: place(stems['drums'], HO, ts, 0.5, 0.35)
            if s16 in (0, 3, 6, 8, 11, 14): place(stems['bass'], sub(note_hz(root - 24), BEAT / 4 * (3 if s16 in (0, 8) else 2) - 0.02), ts, 1.0)
            if s16 % 2 == 0: place(stems['pluck'], pluck(chord[ARP[(s16 // 2) % 8]] + 12), ts, 0.6, -0.4 + 0.8 * ((s16 // 2) % 2))
        bar += 1; t0 += BAR
    # sections: gain per stem over time from the beat ids
    lv = {'hook': (1, 1, 0.8, 0.0), 'problem': (0.75, 0.9, 1.0, 0.0), 'fix1': (1, 1, 0.8, 0.8), 'fix2': (1, 1, 0.8, 0.8),
          'teaser': (0.0, 0.0, 1.1, 0.0), 'pitch': (0.85, 1, 0.9, 1.0), 'fix3': (1, 1, 0.8, 0.8), 'payoff': (1, 1, 0.9, 0.9), 'cta': (0.0, 0.6, 1.0, 1.0)}
    g = {k: np.zeros(n) for k in stems}
    for b in beats:
        i, j = int(b['start'] * SR), int((b['end'] if b['id'] != 'cta' else total + 2) * SR)
        for k, v in zip(('drums', 'bass', 'pad', 'pluck'), lv.get(b['id'], (1, 1, 1, 1))): g[k][i:j] = v
    w = int(0.06 * SR); ker = np.ones(w) / w
    out = np.zeros((2, n))
    for k in stems:
        gk = np.convolve(g[k], ker, 'same'); out += stems[k] * gk
    # fade the tail out
    tt = np.arange(n) / SR; out *= np.clip((total + 0.2 - tt) / 1.6, 0, 1)
    return out[:, : int(total * SR)]


def load(path, ch=1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch).T.astype(np.float64)


def rms_db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)


def main(events_path, voice_path, out_path):
    ev = json.load(open(events_path)); total = ev['total']; n = int(total * SR)
    voice = load(voice_path)[0][:n]; voice = np.pad(voice, (0, n - len(voice)))
    voice *= 10 ** ((-17 - rms_db(voice[np.abs(voice) > 1e-3])) / 20)        # speech at about -17 dBFS RMS
    mus = music(total, ev['beats']); mus *= 10 ** ((-27 - rms_db(mus)) / 20)
    # duck the music under the voice (attack 40 ms, release 350 ms)
    w = int(0.03 * SR); e = np.sqrt(np.convolve(voice ** 2, np.ones(w) / w, 'same'))
    act = np.clip((20 * np.log10(e + 1e-9) + 45) / 15, 0, 1)
    sm = np.zeros_like(act); a_up, a_dn = np.exp(-1 / (0.04 * SR)), np.exp(-1 / (0.35 * SR)); v = 0.0
    step = 48
    for i in range(0, n, step):
        tgt = act[i]; c = a_up if tgt > v else a_dn; v = tgt + (v - tgt) * c ** step; sm[i:i + step] = v
    mus *= 1 - 0.5 * sm
    fx = np.zeros((2, n)); bank = sfx_bank()
    gains = {'whoosh': 0.55, 'pop': 0.5, 'lock': 0.7, 'ding': 0.45, 'tick': 0.45, 'key': 0.5, 'kick': 0.8, 'thud': 0.7}
    for e_ in ev['events']:
        ty, t = e_['type'], e_['t']
        if ty == 'riser': place(fx, bank['riser_pre'], t - 1.1, 0.5); place(fx, bank['impact'], t, 0.75)
        elif ty in bank: place(fx, bank[ty], t - (0.18 if ty == 'whoosh' else 0), gains.get(ty, 0.5), rng.uniform(-0.3, 0.3) if ty in ('pop', 'tick', 'key') else 0)
    fx *= 10 ** (-6 / 20)
    mix = mus + fx + voice[None, :]
    mix /= max(1.0, np.max(np.abs(mix)) / 0.95)
    raw = mix.T.astype('<f4').tobytes(); tmp = out_path + '.pre.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', tmp], input=raw, check=True)
    # two-pass loudness normalisation to -14 LUFS / -1.5 dBTP
    m = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    st = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
    af = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={st['input_i']}:measured_TP={st['input_tp']}:measured_LRA={st['input_lra']}"
          f":measured_thresh={st['input_thresh']}:offset={st['target_offset']}:linear=true")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', af, '-ar', str(SR), out_path], check=True)
    print('mix', out_path, 'input', st['input_i'], 'LUFS')


if __name__ == '__main__':
    main(*sys.argv[1:4])
