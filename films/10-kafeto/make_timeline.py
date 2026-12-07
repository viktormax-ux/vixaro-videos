"""timeline.js from the voice's word times (words.json).
python3 make_timeline.py [take]      take 'est' = estimated from script.txt at Boris's pace (films 08–09)."""
import json, sys, os
H = os.path.dirname(os.path.abspath(__file__))
TAKE = sys.argv[1] if len(sys.argv) > 1 else 'est'
VO = .3

def estimate():
    V = 'аеиоуъюяѝАЕИОУЪЮЯ'
    out, t = [], 0.0
    for w in open(os.path.join(H, 'script.txt')).read().split():
        if w in '—–': t += .25; continue
        d = max(1, sum(c in V for c in w)) * .182
        out.append([w, round(t, 3), round(t + d, 3)])
        t += d + {'.': .49, '?': .49, '…': .4, ',': .18, ':': .29}.get(w.rstrip('“')[-1], .016)
    return out

WJ = os.path.join(H, 'words.json')
ALL = json.load(open(WJ)) if os.path.exists(WJ) else {}
if TAKE == 'est':
    ALL['est'] = estimate()
    json.dump(ALL, open(WJ, 'w'), ensure_ascii=False, indent=0)
W = ALL[TAKE]
r = lambda x: round(x, 2)
def find(word, n=1):
    k = 0
    for w, a, b in W:
        if w.strip('„“.,:?…') == word:
            k += 1
            if k == n: return a + VO, b + VO
    raise KeyError(word)
at = lambda w, n=1: r(find(w, n)[0])
end = lambda w, n=1: r(find(w, n)[1])
last = W[-1][2] + VO

NO, NOSHT, KOF, V_, A_, ZAT, LYA, BROY, TIHA = at('Но'), at('Нощ'), at('Кофеинът'), at('В'), at('А'), at('Затова'), at('Лягаш'), at('Брой'), at('Тиха', 2)
TL = {
  "dur": r(last + 2.9), "vo": VO, "take": TAKE,
  "words": [[w, r(a + VO), r(b + VO)] for w, a, b in W],
  # section 1: the cup, the night's sleep
  "cupIn": [0.0, 0.8], "tag": r(at('седем') - .05), "cupSmall": [r(at('Заспиваш') - .15), r(at('Заспиваш') + .65)],
  "barIn": [r(at('Заспиваш')), r(end('нормално') + .2)],
  "bites": [r(at('по-зле') + .05 + .16 * i) for i in range(5)],
  "s1Out": [r(NOSHT - .25), r(NOSHT + .45)],
  "chip": r(NOSHT - .05),
  # section 2: it stays for hours
  "s2In": [r(NOSHT + .2), r(NOSHT + .9)], "draw": [r(KOF - .1), r(end('часове') + .1)], "s2Out": [r(V_ - .25), r(V_ + .45)],
  # section 3: the study
  "s3In": [r(V_ - .05), r(V_ + .6)], "dose": r(at('голяма') - .05), "few": r(at('кофеин') + .1), "six": r(at('шест') - .05),
  "bar3": r(V_ + .2), "cut": [r(at('отне') - .05), r(end('сън') + .1)], "cutLbl": r(at('над') - .05),
  "stamp": r(at('не') - .05), "s3Out": [r(ZAT - .25), r(ZAT + .45)],
  # section 4: the sum
  "s4In": [r(ZAT - .05), r(ZAT + .6)], "fBed": r(at('лягане', 2) - .05), "fMinus": r(at('минус') - .05), "fSix": r(at('шест', 2) - .05),
  "fTime": r(LYA + .1), "fEq": r(at('Последното') - .05), "f17": r(at('пет') - .05),
  "day": [r(at('Последното') - .1), r(at('Последното') + .9)],
  "icons": [r(at('чая') - .05), r(at('колата') - .05), r(at('енергийните') - .05)],
  "s4Out": [r(TIHA - .3), r(TIHA + .4)],
  # captions [in, out, slot]
  "cap": [[-0.25, r(NO - .1), 0], [r(at('Заспиваш') - .08), r(NO - .1), 1],
          [r(NO - .08), r(NOSHT - .15), 0], [r(at('без') - .08), r(NOSHT - .15), 1],
          [r(KOF - .08), r(V_ - .15), 0], [r(at('тялото') - .3), r(V_ - .15), 1],
          [r(V_ - .08), r(A_ - .15), 0], [r(at('шест') - .08), r(A_ - .15), 1], [r(at('отне') - .08), r(A_ - .15), 2],
          [r(A_ - .08), r(ZAT - .15), 0], [r(at('не') - .08), r(ZAT - .15), 1],
          [r(ZAT - .08), r(LYA - .15), 0],
          [r(LYA - .08), r(BROY - .15), 0], [r(at('Последното') - .08), r(BROY - .15), 1],
          [r(BROY - .08), r(TIHA - .25), 0], [r(at('енергийните') - .3), r(TIHA - .25), 1]],
  "coverIn": [r(TIHA - .1), r(TIHA + .8)],
  "cta": r(at('Първите') - .06), "cta2": r(at('Линкът') - .06),
  "oldP": r(last - .4), "strike": r(last - .1), "newP": r(last + .1), "code": r(last + .5), "disc": r(last + 1.0),
}
out = 'window.TL = {\n' + ',\n'.join(f'  "{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in TL.items()) + '\n};\n'
open(os.path.join(H, 'timeline.js'), 'w').write(out)
print({k: v for k, v in TL.items() if k not in ('words', 'cap')})
