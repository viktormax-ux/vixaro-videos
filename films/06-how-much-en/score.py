import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../lib'))
from audio import *

H = os.path.dirname(os.path.abspath(__file__))
P = read_timeline(os.path.join(H, 'timeline.js'))
S = Score(P['dur'])

on = lambda *bars: (lambda b: 1.0 if b in bars else 0.0)
# 120 bpm, bar = 2 s. The music drops out for the silence and comes back with the better answer.
music = bed(bpm=120, bars=9, chords=('Am', 'F', 'C', 'G'), parts={
    'pad': on(0, 1, 2, 3, 4, 5, 6, 7, 8), 'hat': on(0, 1, 3, 4, 5, 6, 7, 8), 'bass': on(1, 3, 4, 5, 6, 7, 8),
    'kick': on(3, 4, 5, 6, 7, 8), 'clap': on(4, 5, 6, 7, 8), 'arp': on(3, 4, 5, 6, 7, 8), 'ohat': on(5, 7)})
S.music(music, db_=-4, fade_out=.8)
si, rw = P['silence'], P['rewind']
mk = [(0, -8), (si[0] - .05, -8), (si[0] + .25, -42), (rw[1], -42), (rw[1] + .15, -6),
      (P['ctaIn'], -5), (P['ctaIn'] + .2, -3), (P['dur'], -3)]

# the voice (ElevenLabs, eleven_v4, Donovan): the picture follows its word timestamps.
# This take is ~7 dB louder than the Bulgarian one, so it sits at -1 dB instead of +6.
S.voice(os.path.join(H, 'vo.wav'), 0.0, -1)

# the question arrives, the hook leaves
S.add(notif(1046.5), 0.02, -7, -.2, .3)
S.add(whoosh(.6, 2500, 400, .45), P['hookOut'][0], -13, 0, .25)
for t in P['caps']:
    S.add(wood(900, .04), t + .02, -19, 0, .2)
# wrong answer: a number, sent
S.add(whoosh(.3, 900, 6000, .35), P['send1'] - .05, -12, .3, .2)
S.add(pop(420, .08), P['send1'], -10, .3, .2)
S.add(tick(3200, .006), P['seen1'], -20, .3, .1)
# the silence: a clock, nothing else
for i, t in enumerate(P['clock']):
    S.add(tick(1500 if i % 2 == 0 else 1150, .02), t, -12, -.15 + .3 * (i % 2), .35)
S.add(thump(55, .5), si[0], -14, 0, .2)
# the bubble is taken back
S.add(whoosh(.45, 5000, 250, .5), rw[0], -10, 0, .3)
# better answer, word by word
S.add(whoosh(.3, 900, 6000, .35), P['send2'] - .05, -12, .3, .2)
S.add(pop(460, .08), P['send2'], -10, .3, .2)
for k, t in enumerate(P['words']):
    S.add(typing_click(k), t, -19 + (k % 3), .2, .05)
S.add(marimba(midi(note('E5')), .4), P['hl'][0], -12, -.2, .35)
S.add(marimba(midi(note('A5')), .5), P['hl'][1], -12, .2, .35)
S.add(tick(3200, .006), P['seen2'], -20, .3, .1)
# the reply: now it is a conversation
S.add(notif(1318.5), P['reply'], -6, -.2, .3)
S.add(marimba(midi(note('C6')), .6), P['caps'][3] + .1, -13, 0, .4)
# CTA
S.add(whoosh(.9, 300, 3200, .5), P['ctaIn'] - .1, -10, 0, .3)
S.add(impact(1.2), P['pill'], -5, 0, .35, duck=True)
S.add(bell(midi(note('A5')), 1.8), P['pill'] + .03, -14, 0, .6)
for i, t in enumerate(P['fills']):
    S.add(marimba(midi(note(['C5', 'E5', 'A5'][i])), .45), t, -11, -.4 + .4 * i, .35)
S.master(os.path.join(H, 'mix.wav'), music_keys=mk)
print('mix ok')
