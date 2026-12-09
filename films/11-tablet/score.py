"""Тиха глава · Таблетът — film 11, from the user's own prompt.
Sound as the prompt asks: a soft "whoomp" as the screen lights up, a tense low drone and quick clock ticks while
the notes swirl, a rising whoosh, then everything cuts to silence for a beat as the cover lifts off; then one warm
electric-piano note, slow breathing and a warm pad. The voice (vo.mp3, ElevenLabs „Boris“) is placed in two parts
around that silence (timeline.js: split, shift)."""
import sys, os, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../lib'))
from audio import *

H = os.path.dirname(os.path.abspath(__file__))
P = read_timeline(os.path.join(H, 'timeline.js'))
DUR = P['dur']
S = Score(DUR)
ts = np.arange(S.n) / SR
N = lambda s: midi(note(s))
nr = np.random.default_rng(11)
clamp = lambda x, a=0, b=1: np.minimum(b, np.maximum(a, x))
prog = lambda t, a, b: clamp((t - a) / (b - a))
CUT = P['lift'][0]                                              # the beat of silence starts here
SIL = CUT + .62                                                 # and ends with the piano note


def tone(f, sec, harm=(1, .28, .09), cents=5):
    t = T(sec)
    out = np.zeros(len(t))
    for d in (-cents, cents):
        for k, a in enumerate(harm, 1):
            out += a * np.sin(2 * np.pi * f * 2 ** (d / 1200) * k * t + nr.random() * 6.28)
    return out / (2 * sum(harm))


def ep(f, dec=2.4):
    x = bell(f, dec, ratio=1.0, index=1.4)
    y = bell(f * 2, dec * .5, ratio=3.5, index=.5)
    x[:len(y)] += .22 * y
    return x


def stereo(x):
    return np.stack([x, np.roll(x, 1600)], 1)


gate = 1 - prog(ts, CUT, CUT + .03)                             # the hard cut

# ---------------------------------------------------------------- tension (0 → the cut)
on = P['on'][0]
S.add(sub_drop(1.1), on, -8, 0, .3)                             # whoomp
S.add(whoosh(.55, 160, 1300, .35), on - .05, -16, 0, .2)
S.add(tick(5200, .004), on + .01, -22, .1, .1)                  # the screen's click
drone = (np.sin(2 * np.pi * 55 * ts) + .8 * np.sin(2 * np.pi * 58.3 * ts) + .35 * np.sin(2 * np.pi * 110.4 * ts)) * .2
drone += lp(noise(DUR), 220) * .25
dr_env = prog(ts, on, on + 1.2) * (.6 + .4 * prog(ts, 1.5, CUT)) * gate
S.music(stereo(drone * dr_env), 0, -2)
rise = hp(noise(DUR), 900) * prog(ts, 1.8, CUT) ** 2.2 * .16 * gate          # the rising whoosh
rise = bp(rise, 900, 6000)
S.music(stereo(rise), 0, -6)
t, k = .62, 0                                                   # quick clock ticks, faster and faster
while t < CUT - .02:
    S.add(tick(3000 if k % 2 == 0 else 2400, .008), t, -19 + 3 * (t / CUT), .15, .05)
    t += max(.19, .42 - .07 * t); k += 1
for f in P['flicks']:                                           # the restless scrolling
    S.add(swipe(.22), f, -27, -.2, .05)
for i in range(14):                                             # each note flutters out of the screen
    b = P['notes'][0] + (P['notes'][1] - 1.0 - P['notes'][0]) * i / 13
    fl = bp(noise(.12), 1800, 5200) * np.exp(-T(.12) / .03)
    S.add(fl, b, -31, -.6 + .09 * i, .2)

# ---------------------------------------------------------------- calm (after the silence)
S.add(ep(N('D4'), 3.6), SIL, -9, 0, .8)                         # one warm electric-piano note
S.add(ep(N('A4'), 3.2) * .5, SIL + .02, -14, .1, .8)
pad_notes = ['D3', 'A3', 'C#4', 'E4', 'F#4']
sec = DUR - SIL
tt = T(sec)
pad = sum(tone(N(n), sec) for n in pad_notes) / len(pad_notes) ** .5
pad = lp(pad * np.minimum(1, tt / 2.2) * clamp((DUR - .4 - SIL - tt) / 1.5), 1600)
S.music(stereo(pad) + reverb(stereo(pad)) * .5, SIL + .25, -5)
for j, b in enumerate([P['calm'][0] + .6, P['calm'][0] + 3.9]):  # slow breathing
    for part, (a, d, f1, f2) in enumerate([(1.5, 0, 500, 1800), (2.0, 1.6, 300, 1200)]):
        x = bp(noise(a), f1, f2)
        e = np.sin(np.pi * np.linspace(0, 1, len(x))) ** 1.6
        S.add(x * e * .5, b + d, -27 - 2 * j, 0, .3)
for i in range(7):                                              # golden dust: a few soft high bells
    S.add(bell(N(['A6', 'F#6', 'D7', 'E6', 'B6', 'A6', 'C#7'][i]), 1.4, ratio=3.0, index=1.0), SIL + .15 + .32 * i, -27 - (i % 3), -.6 + .2 * i, .9)
mel = [(P['settle'][0] + .2, 'F#5'), (P['cta'], 'A5'), (P['cta2'], 'E5'), (P['newP'], 'D5')]
for i, (t0, n) in enumerate(mel):
    S.add(ep(N(n), 2.2), t0, -17, -.25 + .5 * (i % 2), .6)
S.add(bell(N('A5'), 2.6), P['cta'], -19, 0, .6)
S.add(wood(1400, .03), P['oldP'], -22, -.1, .2)
S.add(marimba(N('A5'), .5), P['newP'], -14, .1, .4)
S.add(marimba(N('D6'), .6), P['newP'] + .09, -16, .1, .4)
S.add(tick(3000, .007), P['code'], -22, 0, .2)

# ---------------------------------------------------------------- the voice, in two parts around the silence
vo_mp3 = os.path.join(H, 'vo.mp3')
if os.path.exists(vo_mp3):
    a_, b_ = os.path.join(H, 'vo_a.wav'), os.path.join(H, 'vo_b.wav')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', vo_mp3, '-t', str(P['split']), '-ar', str(SR), a_], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(P['split']), '-i', vo_mp3, '-ar', str(SR), b_], check=True)
    S.voice(a_, P['vo'], 12)
    S.voice(b_, P['vo'] + P['split'] + P['shift'], 12)
else:
    print('no vo.mp3 yet: music and effects only')
S.bus *= db(-2); S.fx *= db(-2)

mk = [(0, -11), (DUR - 1.4, -11), (DUR, -22)]
if os.path.exists(vo_mp3):
    rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12)
    spoken = np.zeros(S.n, bool)
    for _, a, b in P['words']:
        spoken[int(a * SR):int(b * SR)] = True
    m_ = S.mus * S.gain_env(mk)
    print('in speech: voice %.1f · music %.1f · fx %.1f dB' % (rms(S.vo[spoken]), rms(m_[spoken]), rms(S.bus[spoken])))
S.master(os.path.join(H, 'mix.wav'), music_keys=mk, lufs=-14.0, vo_duck_db=-6)
print('mix ok')
