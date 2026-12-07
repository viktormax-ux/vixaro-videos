"""Тиха глава · Обърни часовника — film 09, the third night of the series.
The hook is the clock: a steady tick, a heartbeat and one wrong little note per sum. The tick stops the
moment the clock turns to the wall, and warm chords come in. The phone goes face down with a soft knock;
the closed eye gets two notes; the numbers that turn into stars get a high bell each. The voice
(vo.mp3, ElevenLabs „Boris“) leads; timeline.js holds its word times."""
import sys, os, subprocess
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
anx = sine_io(prog(ts, P['pills'][0] - .3, P['pills'][-1] + .3)) * (1 - cubic_io(prog(ts, *P['calm'])))
nr = np.random.default_rng(41)
N = lambda s: midi(note(s))
F0 = P['flip'][0]


def tone(f, sec, harm=(1, .28, .09), cents=5):
    t = T(sec)
    out = np.zeros(len(t))
    for d in (-cents, cents):
        ff = f * 2 ** (d / 1200)
        for k, a in enumerate(harm, 1):
            out += a * np.sin(2 * np.pi * ff * k * t + nr.random() * 6.28)
    return out / (2 * sum(harm))


def pad(notes, start, end, att=1.6, rel=1.8, cutoff=1700):
    sec = end - start + rel
    t = T(sec)
    env = np.minimum(1, t / att) * clamp(1 - (t - (end - start)) / rel)
    out = np.zeros((S.n, 2))
    i = int(start * SR)
    m = min(len(t), S.n - i)
    for ch in range(2):
        x = sum(tone(midi(n), sec) for n in notes) / len(notes) ** .5
        out[i:i + m, ch] = lp(x * env, cutoff)[:m]
    return out


def ep(f, dec=1.8):
    x = bell(f, dec, ratio=1.0, index=1.5)
    y = bell(f * 2, dec * .5, ratio=3.5, index=.6)
    x[:len(y)] += .25 * y
    return x


# ---------------------------------------------------------------- music bus
room = lp(noise(DUR), 380) * .05
S.music(np.stack([room, np.roll(room, 2400)], 1), 0, -6)
hum = (np.sin(2 * np.pi * 120 * ts) * .5 + np.sin(2 * np.pi * 240 * ts) * .2) * .03 * (1 - prog(ts, F0 + .3, F0 + .9))   # the clock's faint electric hum
S.music(np.stack([hum, hum], 1), 0, 0)
low = (np.sin(2 * np.pi * 73.42 * ts) + np.sin(2 * np.pi * 77.78 * ts) + .4 * np.sin(2 * np.pi * 36.71 * ts)) * .16 * anx
S.music(np.stack([low, low], 1), 0, 0)
night = pad([note(n) for n in ['D2', 'A2', 'F3', 'C4']], 0.0, F0 + .4, att=.35, rel=1.4, cutoff=1200)
S.music(night * db(1) + reverb(night) * .5, 0, 0)
chords = [(['D3', 'A3', 'C#4', 'E4', 'F#4'], F0 + .5, P['phoneFlip'][1]),
          (['B2', 'F#3', 'A3', 'D4', 'E4'], P['phoneFlip'][1], P['eye'][0] + 1.2),
          (['G2', 'D3', 'F#3', 'B3', 'D4'], P['eye'][0] + 1.2, P['coverIn'][0]),
          (['D3', 'A3', 'D4', 'F#4', 'A4'], P['coverIn'][0], DUR - .2)]
warm = sum(pad([note(n) for n in ns], a, b, att=2.0 if i == 0 else 1.4) for i, (ns, a, b) in enumerate(chords))
S.music(warm * db(-1) + reverb(warm) * .6, 0, 0)
mel = [(P['coverIn'][0] + .05, 'A5'), (P['cta'], 'F#5'), (P['cta'] + .9, 'E5'), (P['cta2'], 'D5'), (P['newP'], 'A5'),
       (P['code'] + .5, 'F#5'), (DUR - 1.6, 'D5')]
for i, (t, n) in enumerate(mel):
    S.add(ep(N(n), 2.0), t, -15, -.25 + .3 * (i % 2), .55)

# ---------------------------------------------------------------- the hook: the clock
k = 0
t = .5
while t < F0 + .35:                                                       # tick … tock, until it turns
    g = -21 + 4 * float(np.interp(t, ts[::480], anx[::480]))
    S.add(tick(3100 if k % 2 == 0 else 2500, .009), t, g, .1, .12)
    k += 1; t += 1.0
for tm, _ in P['mins']:                                                   # a minute flips over
    S.add(wood(1900, .025), tm, -20, .15, .2)
for b in P['hb']:
    g = min(1, (b - P['hb'][0]) / .8 + .3) * (1 - min(1, max(0, (b - F0) / 1.2)))
    if g > .02:
        S.add(thump(58, .16), b, -7 + 20 * np.log10(g), 0, .05)
        S.add(thump(50, .13), b + .17, -12 + 20 * np.log10(g), 0, .05)
wrong = ['E5', 'F5', 'B4', 'C6', 'F#5', 'G5', 'C#6']
for i, t in enumerate(P['pills']):                                        # one wrong note per sum
    S.add(lp(marimba(N(wrong[i]), .28), 3200), t, -16 - i * .5, -.5 + (i * .37) % 1, .3)
    S.add(tick(3400, .006), t + .03, -24, .3 - .1 * i, .1)
for i, d in enumerate(P['dissolve']):
    S.add(whoosh(1.0, 3500, 900, .3), d, -29, -.6 + .2 * i, .5)

# ---------------------------------------------------------------- the night
S.add(bell(N('D5'), 2.2), P['cap'][7][0] + .05, -16, 0, .6)              # НОЩ 4
S.add(whoosh(.9, 600, 2400, .5), F0 + .05, -22, -.1, .3)                  # the clock turns…
S.add(wood(520, .09), P['flip'][1] - .05, -14, 0, .25)                    # …and is set down facing the wall
S.add(thump(90, .12), P['flip'][1] - .05, -17, 0, .1)
S.add(ep(N('F#5'), 2.4), P['flip'][1] + .25, -17, .1, .6)
S.add(whoosh(.7, 400, 2600, .6), P['phoneIn'][0], -25, .2, .3)          # the phone comes up lit
S.add(bell(N('E6'), 1.0, ratio=2.0, index=1.0), P['phoneIn'][1] - .1, -24, .25, .4)
S.add(whoosh(.8, 700, 2800, .5), P['phoneFlip'][0], -23, -.1, .3)       # face down
S.add(wood(420, .08), P['phoneFlip'][1] - .08, -14, 0, .2)
S.add(thump(80, .1), P['phoneFlip'][1] - .08, -18, 0, .1)
S.add(whoosh(1.0, 2200, 500, .6), P['phoneAway'][0], -26, .3, .3)       # and away
S.add(ep(N('A4'), 3.0), P['eye'][0] + .1, -17, -.1, .7)                  # the eye closes
S.add(ep(N('D5'), 3.0), P['eye'][0] + .75, -18, .1, .7)
pent = ['D6', 'F#6', 'A5', 'B5', 'E6', 'A6', 'D6', 'F#6']                 # numbers → stars
g0, g1 = P['ghosts']
for i in range(8):
    a = g0 + i * .14
    b = a + .7 + (g1 - g0 - 1.7) * (i / 8)
    S.add(bell(N(pent[i]), 1.6, ratio=3.0, index=1.2), b + .4, -24 - (i % 3), -.6 + .17 * i, .8)

# ---------------------------------------------------------------- the book
S.add(whoosh(1.2, 200, 1400, .7), P['coverIn'][0] - .2, -17, 0, .4)
S.add(sub_drop(1.2), P['coverIn'][0] + .1, -18, 0, .2)
S.add(bell(N('A5'), 2.6), P['cta'], -18, 0, .6)
S.add(wood(1400, .03), P['oldP'], -22, -.1, .2)
S.add(marimba(N('A5'), .5), P['newP'], -13, .1, .4)
S.add(marimba(N('D6'), .6), P['newP'] + .09, -15, .1, .4)
S.add(tick(3000, .007), P['code'], -22, 0, .2)

# ---------------------------------------------------------------- the voice
vo_mp3 = os.path.join(H, 'vo.mp3')
if os.path.exists(vo_mp3):
    vo_wav = os.path.join(H, 'vo.wav')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', vo_mp3, '-ar', str(SR), vo_wav], check=True)
    S.voice(vo_wav, P['vo'], 12)
else:
    print('no vo.mp3 yet: music and effects only')
S.bus *= db(-3); S.fx *= db(-3)

mk = [(0, -13), (2.2, -13), (DUR - 1.4, -13), (DUR, -22)]
if os.path.exists(vo_mp3):
    rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12)
    spoken = np.zeros(S.n, bool)
    for _, a_, b_ in P['words']:
        spoken[int(a_ * SR):int(b_ * SR)] = True
    m_ = S.mus * S.gain_env(mk)
    print('in speech: voice %.1f · music %.1f · fx %.1f dB' % (rms(S.vo[spoken]), rms(m_[spoken]), rms(S.bus[spoken])))
S.master(os.path.join(H, 'mix.wav'), music_keys=mk, lufs=-14.0, vo_duck_db=-6)
print('mix ok')
