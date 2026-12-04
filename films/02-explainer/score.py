import sys, os, json, re
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../lib'))
from audio import *

H = os.path.dirname(os.path.abspath(__file__))
P = read_timeline(os.path.join(H, 'timeline.js'))
W = json.loads(re.sub(r'^window\.WORDS = |;\s*$', '', open(os.path.join(H, 'words.js')).read().strip()))
S = Score(P['dur'])

on = lambda lo, hi: (lambda b: 1.0 if lo <= b <= hi else 0.0)
music = bed(bpm=100, bars=18, chords=('F', 'C', 'Am', 'G'), parts={
    'kick': on(1, 16), 'clap': on(5, 16), 'hat': on(1, 16), 'ohat': on(9, 13),
    'bass': on(1, 16), 'pad': on(0, 17), 'arp': on(8, 16)})
S.music(music, db_=-9, fade_in=.6, fade_out=1.5)
S.voice(os.path.join(H, 'vo.wav'), 0.0, 0)

for w in W[:6]:
    S.add(thump(75, .1), w['a'] - .02, -14, 0, .15)
S.add(whoosh(.9, 250, 3500, .7), P['bookIn'], -10, 0, .3)
S.add(thump(60, .22), P['bookIn'] + .75, -8, 0, .2)
# 41: ticks that slow as the count lands
for k in range(0, 41, 2):
    t = P['num41'] + 1.1 * (1 - (1 - k / 41) ** .35) if k else P['num41']
    S.add(tick(2600 + 20 * k, .008), t, -24, .3, .1)
S.add(pop(480, .09), P['num41'] + 1.05, -12, .3, .3)
S.add(swipe(.25), P['num10'] - .05, -16, .3, .2)
scale = ['F4', 'G4', 'A4', 'C5', 'D5', 'F5', 'G5', 'A5', 'C6', 'D6']
for i in range(10):
    S.add(marimba(midi(note(scale[i])), .35), P['steps'] + i * .11, -15, .1 + .06 * i, .3)
S.add(wood(820), P['theory'], -16, .3, .2)
S.add(swipe(.3), P['strike'], -12, .3, .2)
S.add(whoosh(.5, 3000, 300, .3), P['strike'] + .45, -16, .3, .2)
# the book opens: a page-turn swish
S.add(whoosh(.55, 600, 6000, .45), P['open'], -12, -.2, .3)
S.add(hp(noise(.12), 3000) * np.exp(-T(.12) / .03) * .5, P['open'] + .25, -14, -.3, .2)
for i, t in enumerate(P['cards']):
    S.add(pop(560 + 80 * i, .07), t - .05, -10, 0, .3)
    S.add(swipe(.2), t - .1, -20, 0, .2)
S.add(whoosh(.7, 300, 4000, .5), P['cardsOut'], -14, -.5, .3)
S.add(whoosh(.8, 200, 3000, .6), P['sheetIn'] - .1, -12, .2, .3)
a, b = P['daysTick']
for k in range(30):
    t = a + (b - a) * (k / 29) ** .8
    S.add(wood(700 + 18 * k, .03), t, -21, -.6 + 1.2 * (k % 6) / 5, .2)
S.add(bell(midi(note('C6')), 1.2), b + .02, -16, 0, .5)
S.add(whoosh(.5, 3000, 400, .3), P['sheetOut'], -16, 0, .3)
for i, t in enumerate(P['formats']):
    S.add(pop(620 + 60 * i, .06), t - .06, -12, -.4 + .8 * (i % 2), .3)
S.add(whoosh(.8, 300, 4000, .6), P['formatsOut'], -13, 0, .3)
S.add(thump(55, .25), P['final'] + .8, -9, 0, .25)
S.add(pop(520, .09), P['cta'], -10, 0, .3)
S.add(bell(midi(note('F5')), 2.0), P['cta'] + .04, -15, 0, .6)
S.add(bell(midi(note('C6')), 2.0), P['cta'] + .1, -19, .2, .6)

S.master(os.path.join(H, 'mix.wav'), vo_duck_db=-10)
print('mix ok')
