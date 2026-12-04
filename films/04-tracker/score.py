import sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../lib'))
from audio import *

H = os.path.dirname(os.path.abspath(__file__))
P = read_timeline(os.path.join(H, 'timeline.js'))
S = Score(P['dur'])
r0, r1 = P['run']
tday = lambda d: r0 + (r1 - r0) * math.acos(1 - 2 * (d - 1) / 29) / math.pi

on = lambda lo, hi: (lambda b: 1.0 if lo <= b <= hi else 0.0)
music = bed(bpm=120, bars=9, chords=('Am', 'F', 'C', 'G'), parts={
    'kick': on(1, 7), 'clap': on(2, 7), 'hat': on(1, 8), 'ohat': on(3, 4),
    'bass': on(1, 8), 'pad': on(0, 8), 'arp': on(2, 8)})
S.music(music, db_=-3, fade_out=1.2)
mk = [(0, -10), (1.9, -10), (2.0, -4), (10.8, -4), (10.95, -16), (12.3, -16), (12.5, -4), (16.5, -6)]

S.add(thump(65, .2), P['intro'][0], -4, 0, .2, duck=True)
S.add(thump(75, .2), P['intro'][1], -5, 0, .2, duck=True)
S.add(whoosh(.7, 400, 4000, .5), P['toHud'], -12, -.4, .3)
S.add(swipe(.5), P['axisIn'], -14, .3, .25)
for d in range(1, 31):
    S.add(wood(650 + 12 * d, .03), tday(d), -20, -.7 + 1.4 * (d - 1) / 29, .2)
notes = ['A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'A6']
for i, d in enumerate(P['clientDays']):
    t = tday(d + .35)
    S.add(marimba(midi(note(notes[i])), .45), t, -8, -.6 + 1.2 * (d - 1) / 29, .35)
    S.add(thump(85, .1), t, -14, 0, .1)
for w in P['weeks'][1:]:
    S.add(swipe(.3), tday(w[0]) - .3, -17, .4, .25)
S.add(bell(midi(note('A5')), 1.6), tday(P['clientDays'][-1] + .35) + .02, -14, .3, .6)
S.add(whoosh(1.3, 3500, 250, .35), P['fold'][0], -9, 0, .35)
S.add(sub_drop(1.0), P['fold'][1] - .25, -8, 0, .2, duck=True)
S.add(bell(midi(note('E6')), 2.0), P['fold'][1] - .2, -15, 0, .6)
S.add(swipe(.4), P['panel'], -14, .6, .3)
S.add(pop(540, .09), P['cta'], -9, .5, .3)
S.add(bell(midi(note('C6')), 1.8), P['cta'] + .05, -16, .5, .6)
S.master(os.path.join(H, 'mix.wav'), music_keys=mk)
print('mix ok')
