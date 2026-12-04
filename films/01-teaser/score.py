import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../lib'))
from audio import *

H = os.path.dirname(os.path.abspath(__file__))
P = read_timeline(os.path.join(H, 'timeline.js'))
S = Score(P['dur'])

# music: 120 bpm, a bar = 2 s. Words over hats + pad; a breath; the groove under the fills; silence at ten; full at the reveal.
on = lambda *bars: (lambda b: 1.0 if b in bars else 0.0)
music = bed(bpm=120, bars=8, chords=('Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'C'), parts={
    'kick': on(2, 3, 4, 5, 6, 7), 'clap': on(3, 4, 5, 6, 7), 'hat': on(0, 2, 3, 4, 5, 6, 7),
    'ohat': on(4, 6), 'bass': on(2, 3, 4, 5, 6, 7), 'pad': on(0, 1, 2, 3, 4, 5, 6, 7), 'arp': on(3, 4, 5, 6, 7)})
S.music(music, db_=-2)
mk = [(0, -8), (2.0, -8), (2.1, -14), (3.3, -14), (3.6, -3), (9.18, -2), (9.24, -60), (9.85, -60), (10.0, -4), (14.0, -4), (15, -20)]

# act 1
S.add(pop(620), P['dotIn'], -4, 0, .3)
for i, t in enumerate(P['lines']):
    S.add(thump(65, .2), t, -1, 0, .15, duck=True)
    S.add(wood(700 + 120 * i), t, -12, .1 * (i - 1), .3)
t = P['drain0']
x = T(.45); S.add(np.sin(2 * np.pi * np.cumsum(520 * np.exp(-x / .12) + 140) / SR) * np.exp(-x / .14) * .7, t, -5, 0, .4)
S.add(whoosh(.4, 2000, 300, .85)[::-1] * .7, P['collapse'] - .05, -8, 0, .4)
S.add(pop(300, .1), P['collapse'] + .32, -6, 0, .3)
S.add(bell(midi(note('E5')), 1.6), P['askIn'], -16, .2, .6)

# split
S.add(whoosh(.7, 400, 5000, .4), P['split'] - .15, -9, 0, .3)
for i in range(1, 10):
    S.add(pop(700 + 40 * i, .045), P['split'] + .03 * i + .12, -18, -.8 + .18 * i, .2)
S.add(tick(), P['counterIn'], -14, 0, .2)

# fills: rising pentatonic, each lands on a wood thump; counter ticks
scale = ['A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6']
for i, t in enumerate(P['fills']):
    S.add(marimba(midi(note(scale[i])), .5), t, -6 - (i > 3) * 2, -.5 + i / 9, .35)
    S.add(thump(80, .12), t, -9, 0, .1)
    S.add(tick(3000, .008), t + .02, -18, .3, .1)
for i, t in enumerate(P['captions']):
    S.add(swipe(.22), t + .02, -17, .4, .2)
S.add(riser(P['riser'][1] - P['riser'][0]), P['riser'][0], -10, 0, .2)
S.add(impact(1.4), P['ten'], -1, 0, .35, duck=True)
S.add(bell(midi(note('A5')), 2.2), P['ten'], -9, 0, .7)
S.add(bell(midi(note('E6')), 2.0), P['ten'] + .02, -14, .3, .7)

# pull back + reveal
S.add(whoosh(1.4, 200, 3000, .55), P['pull'][0], -5, 0, .4)
a, b = P['drainWave']
for k in range(9):
    S.add(wood(1200 - 70 * k, .04), a + k * (b - a) / 9, -19, .8 - .18 * k, .25)
for i in range(4):
    S.add(wood(950, .04), P['topCap'] + i * .07, -20, 0, .2)
for i in range(3):
    S.add(thump(90, .1), P['reveal'] + .12 + i * .12, -12, 0, .2)
S.add(swipe(.35), P['rule'], -14, -.2, .3)
S.add(pop(560, .08), P['cta'], -8, 0, .3)
S.add(bell(midi(note('C6')), 1.8), P['cta'] + .05, -16, 0, .6)

S.master(os.path.join(H, 'mix.wav'), music_keys=mk)
print('mix →', os.path.join(H, 'mix.wav'))
