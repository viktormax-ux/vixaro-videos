"""Тиха глава · 02:47 — the sound of one night.
No beat: a quiet room, a clock, a heartbeat that speeds up with the thoughts, then a pencil,
a warm chord, and a slow electric-piano line that settles on D major. The voice (vo.mp3,
ElevenLabs „Boris“, eleven_v4) leads; the picture is timed to its phrases (timeline.js → segs)."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../lib'))
from audio import *

H = os.path.dirname(os.path.abspath(__file__))
P = read_timeline(os.path.join(H, 'timeline.js'))
DUR = P['dur']
S = Score(DUR)
ts = np.arange(S.n) / SR

clamp = lambda x, a=0, b=1: np.minimum(b, np.maximum(a, x))
prog = lambda t, a, b: clamp((t - a) / (b - a))
sine_io = lambda p: -(np.cos(np.pi * p) - 1) / 2
cubic_io = lambda p: np.where(p < .5, 4 * p ** 3, 1 - (-2 * p + 2) ** 3 / 2)
cubic_in = lambda p: p ** 3
# the same anxiety curve the picture uses
anx = sine_io(prog(ts, P['pills'][0], P['roll'][1])) * (1 - cubic_io(prog(ts, *P['calm'])))
nr = np.random.default_rng(21)


def tone(f, sec, harm=(1, .28, .09), cents=5):
    t = T(sec)
    out = np.zeros(len(t))
    for d in (-cents, cents):
        ff = f * 2 ** (d / 1200)
        for k, a in enumerate(harm, 1):
            out += a * np.sin(2 * np.pi * ff * k * t + nr.random() * 6.28)
    return out / (2 * sum(harm))


def pad(notes, start, end, att=1.6, rel=1.8, cutoff=1700):
    """a soft chord from start to end, stereo, written straight into a full-length buffer"""
    sec = end - start + rel
    t = T(sec)
    env = np.minimum(1, t / att) * clamp(1 - (t - (end - start)) / rel)
    L = sum(tone(midi(n), sec) for n in notes) / len(notes) ** .5
    R = sum(tone(midi(n), sec) for n in notes) / len(notes) ** .5
    out = np.zeros((S.n, 2))
    i = int(start * SR)
    m = min(len(t), S.n - i)
    out[i:i + m, 0] = lp(L * env, cutoff)[:m]
    out[i:i + m, 1] = lp(R * env, cutoff)[:m]
    return out


def ep(f, dec=1.8):
    """slow electric-piano note: FM that relaxes into a sine"""
    x = bell(f, dec, ratio=1.0, index=1.5)
    y = bell(f * 2, dec * .5, ratio=3.5, index=.6)
    x[:len(y)] += .25 * y
    return x


def pencil(sec, seed):
    r = np.random.default_rng(seed)
    n = int(sec * SR)
    out = np.zeros(n)
    t = 0.0
    while t < sec - .03:
        L = .03 + r.random() * .07
        k0, k1 = int(t * SR), min(n, int((t + L) * SR))
        e = np.sin(np.linspace(0, np.pi, k1 - k0)) ** .7 * (.6 + .4 * r.random())
        out[k0:k1] += r.standard_normal(k1 - k0) * e
        t += L + r.random() * .025
    return bp(out, 2200, 7000) * .5


N = lambda s: midi(note(s))

# ---------------------------------------------------------------- music bus
# room tone: barely there, all the way through
room = lp(noise(DUR), 380) * .05
S.music(np.stack([room, np.roll(room, 2400)], 1), 0, -6)

# tension: two low notes a semitone apart (they beat), plus a thin high whine that cuts at the climax
low = (np.sin(2 * np.pi * 73.42 * ts) + np.sin(2 * np.pi * 77.78 * ts) + .4 * np.sin(2 * np.pi * 36.71 * ts)) * .16 * anx
whine = (np.sin(2 * np.pi * 1975 * ts) + np.sin(2 * np.pi * 2011 * ts)) * .012 * anx ** 2 * (ts < P['roll'][1])
S.music(np.stack([low + whine, low + whine * .7], 1), 0, 0)

# relief: warm chords from „Нощ 1“ onwards
c0 = P['paperIn'][0]
chords = [(['D3', 'A3', 'C#4', 'E4', 'F#4'], c0, P['paperOut'][0]),
          (['B2', 'F#3', 'A3', 'D4', 'E4'], P['paperOut'][0], P['coverIn'][0]),
          (['G2', 'D3', 'F#3', 'B3', 'D4'], P['coverIn'][0], P['cta2']),
          (['D3', 'A3', 'D4', 'F#4', 'A4'], P['cta2'], DUR - .2)]
warm = sum(pad([note(n) for n in ns], a, b, att=1.4 if i else 2.0) for i, (ns, a, b) in enumerate(chords))
S.music(warm * db(-1) + reverb(warm) * .6, 0, 0)
# the hook: a dark, still chord under the clock, handing over to the tension
night = pad([note(n) for n in ['D2', 'A2', 'F3', 'C4']], 0.0, P['pills'][0] + .6, att=.35, rel=1.6, cutoff=1200)
S.music(night * db(1) + reverb(night) * .5, 0, 0)
# a slow melody once the room is quiet
mel = [(22.0, 'B4'), (22.55, 'D5'), (23.1, 'F#5'), (24.0, 'A5'), (25.2, 'B5'), (25.75, 'F#5'), (26.3, 'D5'),
       (27.4, 'E5'), (28.6, 'A5'), (29.8, 'F#5'), (30.3, 'D5'), (31.2, 'A4'), (32.0, 'D5')]
for i, (t, n) in enumerate(mel):
    S.add(ep(N(n), 2.0), t, -14 - (3 if t > 31 else 0), -.25 + .5 * (i % 2) * .6, .55)

# ---------------------------------------------------------------- the night
# a clock that ticks every second, then races while the minutes run away
for k in range(5):
    S.add(tick(2900, .008), .45 + k, -18, .15, .2)
mm = 47 + np.round(27 * cubic_in(prog(ts, *P['roll'])))
for i in np.nonzero(np.diff(mm))[0]:
    S.add(tick(2600 + (i % 3) * 180, .007), ts[i + 1], -17, .15, .15)
S.add(riser(P['roll'][1] - P['roll'][0] + .4, 180, 1100), P['roll'][0] - .4, -15, 0, .3)

# heartbeat, lub-dub, quickening with the thoughts
for b in P['hb']:
    g = min(1, (b - P['hb'][0]) / 1.2 + .25) * (1 - min(1, max(0, (b - P['calm'][0] - 1.3) / 1.4)))
    if g <= .02:
        continue
    S.add(thump(58, .16), b, -6 + 20 * np.log10(g), 0, .05)
    S.add(thump(50, .13), b + .17, -11 + 20 * np.log10(g), 0, .05)

# each thought lands with a small, slightly wrong note
notes = ['E5', 'F5', 'B4', 'C6', 'F#5', 'G5', 'C#6', 'D#5', 'A#5', 'F6', 'E6', 'B5']
for i, t in enumerate(P['pills']):
    S.add(lp(marimba(N(notes[i]), .28), 3200), t, -15 - i * .6, -.5 + (i * .37) % 1, .3)

# ---------------------------------------------------------------- the turn
S.add(whoosh(.85, 250, 1800, .6), P['paperIn'][0] - .1, -13, 0, .2)
S.add(bell(N('D5'), 2.2), P['cap'][4][0] + .05, -15, 0, .6)
pent = ['D5', 'E5', 'F#5', 'A5', 'B5']
for i, w in enumerate(P['writes']):
    S.add(ep(N(pent[i]), 1.4), w - .02, -16, -.3 + .15 * i, .45)
    S.add(pencil(.42, 30 + i), w, -16, .2, .05)
for i, k in enumerate(P['whens']):
    S.add(pencil(.24, 50 + i), k, -18, .25, .05)
for k, d in enumerate(P['dissolve']):
    S.add(whoosh(1.0, 3500, 900, .3), d, -27, -.6 + .2 * k, .5)
S.add(bell(N('A5'), 2.4), P['cap'][7][0] + .05, -17, -.15, .7)
S.add(bell(N('D6'), 2.4), P['cap'][8][0] + .05, -19, .15, .7)
S.add(whoosh(.8, 1800, 250, .3), P['paperOut'][0], -15, 0, .2)

# ---------------------------------------------------------------- the book
S.add(whoosh(1.2, 200, 1400, .7), P['coverIn'][0] - .2, -17, 0, .4)
S.add(sub_drop(1.2), P['coverIn'][0] + .1, -18, 0, .2)
S.add(wood(1400, .03), P['oldP'], -22, -.1, .2)
S.add(marimba(N('A5'), .5), P['newP'], -12, .1, .4)
S.add(marimba(N('D6'), .6), P['newP'] + .09, -14, .1, .4)
S.add(tick(3000, .007), P['code'], -22, 0, .2)
S.add(bell(N('A5'), 2.6), P['cta'], -17, 0, .6)

# the voice
vo_wav = os.path.join(H, 'vo.wav')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(H, 'vo.mp3'), '-ar', str(SR), vo_wav], check=True)
S.voice(vo_wav, P['vo'], 12)
S.bus *= db(-3); S.fx *= db(-3)

# balance check over the spoken phrases: voice should sit well above the music
mk = [(0, -13), (2.2, -13), (DUR - 1.4, -13), (DUR, -22)]
rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12)
spoken = np.zeros(S.n, bool)
for a_, b_ in P['segs']:
    spoken[int(a_ * SR):int(b_ * SR)] = True
m_ = S.mus * S.gain_env(mk)
print('in speech: voice %.1f · music %.1f · fx %.1f dB' % (rms(S.vo[spoken]), rms(m_[spoken]), rms(S.bus[spoken])))
S.master(os.path.join(H, 'mix.wav'), music_keys=mk, lufs=-14.0, vo_duck_db=-6)
print('mix ok')
