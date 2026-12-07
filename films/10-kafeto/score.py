"""Тиха глава · Експериментът с кафето — film 10, a new look for the series.
Daytime café groove instead of the night pads: Rhodes-like chords with a light swing, brushed hats, a rim on
2 and 4, a soft kick and round bass that come in with the night's title. Small sounds follow the graphics:
a cup on a saucer, the sleep bar getting holes, the chart, the cut, the stamp, the sum, the icons.
The voice (vo.mp3, ElevenLabs „Boris“) leads; timeline.js holds its word times."""
import sys, os, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../lib'))
from audio import *

H = os.path.dirname(os.path.abspath(__file__))
P = read_timeline(os.path.join(H, 'timeline.js'))
DUR = P['dur']
S = Score(DUR)
N = lambda s: midi(note(s))
nr = np.random.default_rng(10)


def ep(f, dec=1.6, bright=1.5):
    x = bell(f, dec, ratio=1.0, index=bright)
    y = bell(f * 2, dec * .45, ratio=3.5, index=.5)
    x[:len(y)] += .22 * y
    return x


def chord(names, dec=1.7, spread=.012):
    out = np.zeros(int((dec * 3 + .2) * SR))
    for i, n in enumerate(names):
        x = ep(N(n), dec)
        o = int(i * spread * SR)
        m = min(len(x), len(out) - o)
        out[o:o + m] += x[:m]
    return lp(out / len(names) ** .5, 3200)


def brush(dec=.06):
    t = T(dec * 4)
    return lp(hp(noise(dec * 4), 5200), 9500) * np.exp(-t / dec) * .5


def bass(f, sec):
    t = T(sec)
    x = np.sin(2 * np.pi * f * t) + .25 * np.sin(4 * np.pi * f * t) + .08 * np.sin(6 * np.pi * f * t)
    return lp(x * adsr(len(t), .01, .15, .75, .12), 900) * .6


# ---------------------------------------------------------------- the groove
BPM = 84
beat = 60 / BPM; bar = 4 * beat; sw = .17 * beat               # swing on the off-eighths
T0 = P['chip']                                                    # beat 1 of the groove lands on the night's title
END_G = DUR - .3
PROG = [(['F3', 'A3', 'C4', 'E4'], 'F2'), (['E3', 'G3', 'B3', 'D4'], 'E2'), (['D3', 'F3', 'A3', 'C4'], 'D2'), (['C3', 'E3', 'G3', 'B3'], 'C2')]
b0 = -int(np.ceil(T0 / bar))
for b in range(b0, int((END_G - T0) / bar) + 1):
    t0 = T0 + b * bar
    ch, root = PROG[b % 4]
    intro, ending = b < 0, t0 >= P['coverIn'][0] - .1
    if ending and t0 + bar > END_G:
        ch, root = ['C3', 'E3', 'G3', 'B3', 'D4'], 'C2'          # land on C
    for k, (q, g) in enumerate([(0, 0), (1.5, -3)] if not ending else [(0, 0)]):
        t = t0 + q * beat + (sw if q % 1 else 0)
        if 0 <= t < END_G:
            S.music(np.stack([chord(ch)] * 2, 1) * db(g - 3), t, 0)
    for e in range(8):                                            # brushed hats
        t = t0 + e * beat / 2 + (sw if e % 2 else 0)
        if 0 <= t < END_G:
            S.add(brush(.05 if e % 2 else .035), t, -31 - (3 if intro else 0) + (2 if e % 2 else 0), .25, .05)
    if intro:
        continue
    for q in (1, 3):                                              # rim on 2 and 4
        t = t0 + q * beat
        if t < END_G and not (ending and q == 3 and t0 + bar > END_G):
            rim = wood(1700, .035) * .8
            nz = .3 * hp(noise(.05), 2000) * np.exp(-T(.05) / .012)
            rim[:len(nz)] += nz[:len(rim)]
            S.add(rim, t, -20, -.1, .15)
    for q in (0, 2.5) if not ending else (0,):                    # soft kick
        t = t0 + q * beat
        if t < END_G:
            S.music(np.stack([kick(.26, 110, 46)] * 2, 1) * db(-9), t, 0)
    for q, ln in ((0, 1.4), (2, .9), (3.5, .45)):                 # round bass
        t = t0 + q * beat + (sw if q % 1 else 0)
        if t < END_G:
            f = midi(note(root)) * (2 ** (7 / 12) if q == 3.5 else 1)
            S.music(np.stack([bass(f, ln * beat)] * 2, 1) * db(-4), t, 0)
crackle = np.zeros(S.n)
for i in nr.integers(0, S.n - 200, 140):
    crackle[i:i + 60] += hp(nr.standard_normal(60), 3000) * nr.random() * .25
S.music(np.stack([crackle, np.roll(crackle, 300)], 1), 0, -14)
mel = [(P['coverIn'][0] + .1, 'E5'), (P['cta'], 'G5'), (P['cta'] + beat, 'A5'), (P['cta2'], 'G5'), (P['newP'], 'C6'), (DUR - 1.7, 'G5')]
for i, (t, n) in enumerate(mel):
    S.add(ep(N(n), 2.0, 1.0), t, -15, -.2 + .4 * (i % 2), .4)

# ---------------------------------------------------------------- the graphics
S.add(bell(N('E7'), .5, ratio=2.76, index=1.2) * .6, .55, -22, .2, .3)           # cup on saucer
S.add(bell(N('B6'), .35, ratio=2.76, index=1.0) * .5, .63, -26, .2, .3)
S.add(pop(780, .06), P['tag'] + .02, -20, .3, .15)
S.add(whoosh(.5, 500, 2600, .5), P['cupSmall'][0], -27, -.2, .2)
for i, t in enumerate(P['bites']):                                                # the night gets holes
    S.add(lp(marimba(N(['C4', 'B3', 'A#3', 'A3', 'G#3'][i]), .3), 1400), t, -15, -.4 + .2 * i, .2)
for a, b in (P['s1Out'], P['s2Out'], P['s3Out'], P['s4Out']):
    S.add(whoosh(.55, 700, 3600, .55), a + .05, -24, .3, .25)
S.add(bell(N('C6'), 2.2), P['chip'] + .05, -18, 0, .5)                           # НОЩ 10
for i in range(9):                                                                # the curve: up fast, down slowly
    t = P['draw'][0] + (.12 * i if i < 2 else .24 + (P['draw'][1] - P['draw'][0] - .4) * (i - 1) / 8)
    S.add(marimba(N(['C5', 'G5', 'F5', 'E5', 'D5', 'C5', 'B4', 'A4', 'G4'][i]), .4), t, -20 - .4 * i, -.4 + .1 * i, .3)
bedT = P['draw'][0] + (P['draw'][1] - P['draw'][0]) * .43
S.add(bell(N('A5'), 2.0), bedT, -18, .2, .5)
S.add(pop(620, .07), bedT + .3, -21, .2, .1)
for i, t in enumerate([P['dose'], P['few'], P['six']]):                          # the chips
    S.add(pop(560 + 120 * i, .07), t, -19, -.3 + .3 * i, .1)
S.add(whoosh(.9, 3800, 300, .3), P['cut'][0], -19, .3, .3)                       # an hour torn off
S.add(thump(60, .2), P['cut'][0] + .55, -14, .2, .1)
S.add(lp(marimba(N('D#4'), .5), 1600), P['cutLbl'], -16, .3, .3)
S.add(thump(52, .18), P['stamp'] + .2, -10, 0, .15)                              # stamp
S.add(wood(380, .09), P['stamp'] + .2, -14, 0, .2)
for t in (P['fBed'], P['fMinus'], P['fSix'], P['fTime']):                        # the sum
    S.add(wood(1500, .03), t, -19, 0, .15)
S.add(marimba(N('C5'), .5), P['f17'], -14, 0, .3)
S.add(marimba(N('G5'), .6), P['f17'] + .08, -15, 0, .3)
S.add(bell(N('C6'), 1.8), P['f17'] + .1, -20, 0, .5)
for i in range(3):
    S.add(pop(700 + 90 * i, .05), P['day'][0] + .3 + .18 * i, -24, -.3 + .2 * i, .1)
for i, t in enumerate(P['icons']):
    S.add(pop(520 + 140 * i, .08), t, -17, -.35 + .35 * i, .15)
S.add(whoosh(1.0, 300, 1800, .7), P['coverIn'][0] - .1, -19, 0, .3)
S.add(pop(900, .06), P['coverIn'][1] + .12, -20, .3, .1)                       # −20% sticker
S.add(wood(1400, .03), P['oldP'], -21, -.1, .2)
S.add(marimba(N('G5'), .5), P['newP'], -13, .1, .4)
S.add(marimba(N('C6'), .6), P['newP'] + .09, -15, .1, .4)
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

mk = [(0, -15), (DUR - 1.4, -15), (DUR, -24)]
if os.path.exists(vo_mp3):
    rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12)
    spoken = np.zeros(S.n, bool)
    for _, a_, b_ in P['words']:
        spoken[int(a_ * SR):int(b_ * SR)] = True
    m_ = S.mus * S.gain_env(mk)
    print('in speech: voice %.1f · music %.1f · fx %.1f dB' % (rms(S.vo[spoken]), rms(m_[spoken]), rms(S.bus[spoken])))
S.master(os.path.join(H, 'mix.wav'), music_keys=mk, lufs=-14.0, vo_duck_db=-7)
print('mix ok')
