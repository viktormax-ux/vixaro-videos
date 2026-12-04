import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../lib'))
from audio import *

H = os.path.dirname(os.path.abspath(__file__))
P = read_timeline(os.path.join(H, 'timeline.js'))
S = Score(P['dur'])

on = lambda *bars: (lambda b: 1.0 if b in bars else 0.0)
# 120 bpm, bar = 2 s: light while typing, groove for the replies, full for the end card
music = bed(bpm=120, bars=9, chords=('C', 'G', 'Am', 'F'), parts={
    'kick': on(3, 4, 5, 6, 7, 8), 'clap': on(4, 5, 6, 7, 8), 'hat': on(1, 2, 3, 4, 5, 6, 7, 8), 'ohat': on(5, 7),
    'bass': on(3, 4, 5, 6, 7, 8), 'pad': on(0, 1, 2, 3, 4, 5, 6, 7, 8), 'arp': on(4, 5, 6, 7, 8)})
S.music(music, db_=-4, fade_out=.8)
mk = [(0, -9), (5.8, -9), (6.0, -4), (12.3, -3), (12.45, -14), (13.25, -14), (13.4, -3), (18, -3)]

S.add(whoosh(.8, 300, 3500, .6), P['phoneIn'][0], -12, 0, .3)
for t in P['caps']:
    S.add(wood(900, .04), t + .02, -20, 0, .2)
S.add(swipe(.35), P['cardIn'], -12, -.5, .25)
S.add(tick(1800, .01), P['grab'], -12, -.2, .1)
S.add(whoosh(.7, 2500, 400, .4), P['grab'] + .05, -15, 0, .25)
S.add(pop(380, .08), P['drop'], -11, 0, .2)
# keyboard: one click per few characters, deterministic
n = 34
for k in range(n):
    t = P['typeStart'] + (P['typeEnd'] - P['typeStart']) * k / n + (0.012 * ((k * 7) % 5))
    S.add(typing_click(k), t, -17 + (k % 3), -.1 + .2 * ((k * 3) % 5) / 4, .05)
S.add(tick(2200, .012), P['nameTap'], -10, 0, .1)
S.add(marimba(midi(note('E5')), .3), P['nameTap'] + .06, -14, .1, .3)
S.add(tick(2000, .012), P['sendTap'], -10, .2, .1)
S.add(whoosh(.35, 900, 6000, .35), P['sendTap'] + .02, -11, .3, .2)
S.add(tick(3200, .006), P['seen'], -22, .3, .1)
S.add(notif(1046.5), P['reply'], -6, -.1, .3)
S.add(marimba(midi(note('C5')), .5), P['fill0'], -8, 0, .35)
S.add(thump(80, .12), P['fill0'], -12, 0, .1)
up = ['D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6']
for i, t in enumerate(P['notifs']):
    S.add(notif(midi(note(up[i]))), t, -11 - (i > 4) * 2, -.6 + 1.2 * (i % 3) / 2, .3)
    S.add(thump(85, .1), t + .08, -15, 0, .1)
S.add(riser(P['notifs'][-1] - P['notifs'][0]), P['notifs'][0], -16, 0, .2)
S.add(impact(1.2), P['caps'][-1], -4, 0, .35, duck=True)
S.add(bell(midi(note('C6')), 2.0), P['caps'][-1], -12, 0, .6)
S.add(whoosh(1.0, 300, 3000, .5), P['end'], -10, 0, .3)
for i, t in enumerate(P['endWords']):
    S.add(thump(70 + 10 * i, .12), t, -9, 0, .2, duck=True)
S.add(pop(540, .09), P['cta'], -9, 0, .3)
S.add(bell(midi(note('G5')), 1.8), P['cta'] + .05, -16, 0, .6)
S.master(os.path.join(H, 'mix.wav'), music_keys=mk)
print('mix ok')
