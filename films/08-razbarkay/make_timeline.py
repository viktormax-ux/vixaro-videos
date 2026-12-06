"""timeline.js from the voice's word times (words.json). python3 make_timeline.py [take]"""
import json, sys, os
H = os.path.dirname(os.path.abspath(__file__))
TAKE = sys.argv[1] if len(sys.argv) > 1 else 'user_take_32.13'
VO = .3
W = json.load(open(os.path.join(H, 'words.json')))[TAKE]
r = lambda x: round(x, 2)
def find(word, n=1):
    k = 0
    for w, a, b in W:
        if w.strip('„“.,:') == word:
            k += 1
            if k == n: return a + VO, b + VO
    raise KeyError(word)
at = lambda w, n=1: r(find(w, n)[0])
end = lambda w, n=1: r(find(w, n)[1])
last = W[-1][2] + VO
hb, t = [], 1.55
while t < 4.4:
    hb.append(round(t, 3)); t += .62 if t < 3.0 else .62 + (t - 3.0) * .45
TL = {
  "dur": r(last + 2.9), "vo": VO, "take": TAKE,
  "words": [[w, r(a + VO), r(b + VO)] for w, a, b in W],
  "clockIn": [0.0, 0.7], "roll": [1.6, r(at('Опитай'))], "clockMove": [r(at('Опитай') + .3), r(at('Опитай') + 1.4)],
  "clockOut": [r(at('Ако') + .15), r(at('Ако') + 1.95)],
  "pills": [r(at('мислите') + .05), 1.85, 2.12, 2.36, 2.56, 2.74, 2.9],
  "dissolve": [r(at('Опитай') + .45 + .25 * i) for i in range(7)],
  "calm": [r(at('Опитай') - .1), r(at('Опитай') + 1.7)],
  "cap": [[0.22, r(at('Опитай') + .02)], [r(at('И') - .08), r(at('Опитай') + .02)], [r(at('Опитай') - .08), r(at('Избери') - .3)],
          [r(at('Нощ') - .08), r(at('Ако') - .2)], [r(at('Избери') - .08), r(at('Първата') - .12)], [r(at('Първата') - .08), r(at('Сети') - .05)],
          [r(at('Сети') - .08), r(at('Представи') - .05)], [r(at('Представи') - .05), r(at('После') - .05)], [r(at('После') - .08), r(at('Когато') - .05)],
          [r(at('Когато') - .08), r(at('Ако') - .1)], [r(at('Ако') - .08), r(at('Тиха', 2) - .2)], [r(at('значи') - .05), r(at('Тиха', 2) - .2)]],
  "word": [r(at('планина') - .05), r(end('планина'))],
  "hlP": r(at('П') + .02), "hlL": r(at('Л') + .02),
  "pics": [r(at('Портокал') - .06), r(at('Пиано') - .06), r(at('Пясък') - .06), r(at('Лодка') - .06), r(at('Луна') - .06)],
  "imagine": [r(at('Представи')), r(end('го'))],
  "moonUp": [r(at('Ако') + .3), r(at('Ако') + 2.1)],
  "scatter": [r(at('Ако')), r(end('работи') + .1)],
  "coverIn": [r(at('Тиха', 2) - .15), r(at('Тиха', 2) + .85)],
  "cta": r(at('Първите') - .06), "cta2": r(at('Линкът') - .06),
  "oldP": r(last - .4), "strike": r(last - .1), "newP": r(last + .1), "code": r(last + .5), "disc": r(last + 1.0),
  "hb": hb,
}
out = 'window.TL = {\n' + ',\n'.join(f'  "{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in TL.items()) + '\n};\n'
open(os.path.join(H, 'timeline.js'), 'w').write(out)
print({k: v for k, v in TL.items() if k != 'words'})
