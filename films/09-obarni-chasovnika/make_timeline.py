"""timeline.js from the voice's word times (words.json).
python3 make_timeline.py [take]      take 'est' = estimated from the script at Boris's pace (film 08)."""
import json, sys, os
H = os.path.dirname(os.path.abspath(__file__))
TAKE = sys.argv[1] if len(sys.argv) > 1 else 'est'
VO = .3
SCRIPT = open(os.path.join(H, 'script.txt')).read().split()

def estimate():
    V = 'аеиоуъюяѝАЕИОУЪЮЯ'
    out, t = [], 0.0
    for w in SCRIPT:
        if w in '—–': t += .25; continue
        d = max(1, sum(c in V for c in w)) * .187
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

a_, b_ = at('Ако') + .15, at('Точно') - .1                  # the sums pile up while he counts
pills = [r(a_ + (b_ - a_) * (i / 6) ** 1.25) for i in range(7)]
flip0 = r(at('Обърни') + .2)
hb, t = [], pills[0] + .2
while t < flip0 + 1.2:
    hb.append(round(t, 3)); t += max(.5, .7 - .03 * len(hb))
G0 = at('Без')
TL = {
  "dur": r(last + 2.9), "vo": VO, "take": TAKE,
  "words": [[w, r(a + VO), r(b + VO)] for w, a, b in W],
  "clockIn": [0.0, 0.6],
  "mins": [[r(at('До') + .1), 13], [r(at('Точно') + .2), 14]],
  "pills": pills, "hb": hb,
  "calm": [flip0, r(flip0 + 1.8)],
  "dissolve": [r(flip0 + .15 + .16 * i) for i in range(7)],
  "cap": [[0.15, r(at('Ако') - .05)], [r(at('Пак') - .08), r(at('Ако') - .05)],
          [r(at('Ако') - .08), r(at('До') - .1)], [r(at('три') - .05), r(at('До') - .1)],
          [r(at('До') - .08), r(at('Точно') - .1)],
          [r(at('Точно') - .08), r(at('Нощ') - .15)], [r(at('държат') - .08), r(at('Нощ') - .15)],
          [r(at('Нощ') - .08), r(G0 - .25)],
          [r(at('Обърни') - .08), r(at('Телефона') - .1)], [r(at('Телефона') - .08), r(at('А') - .1)],
          [r(at('А') - .08), r(G0 - .15)], [r(at('не') - .08), r(G0 - .15)],
          [r(G0 - .08), r(at('Тиха', 2) - .2)], [r(at('няма') - .08), r(at('Тиха', 2) - .2)]],
  "flip": [flip0, r(flip0 + 1.15)],
  "cwall": [r(flip0 + 1.15), r(flip0 + 2.0)],
  "phoneIn": [r(at('Телефона') - .35), r(at('Телефона') + .45)],
  "phoneFlip": [r(at('екрана') - .05), r(end('надолу') + .1)],
  "phoneAway": [r(end('надолу') + .35), r(end('надолу') + 1.35)],
  "clockOut": [r(at('А') - .1), r(at('А') + 1.2)],
  "eye": [r(at('А') + .1), r(at('А') + 1.5)],
  "ghosts": [r(G0 - .1), r(end('смяташ') + .5)],
  "coverIn": [r(at('Тиха', 2) - .15), r(at('Тиха', 2) + .85)],
  "cta": r(at('Първите') - .06), "cta2": r(at('Линкът') - .06),
  "oldP": r(last - .4), "strike": r(last - .1), "newP": r(last + .1), "code": r(last + .5), "disc": r(last + 1.0),
}
out = 'window.TL = {\n' + ',\n'.join(f'  "{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in TL.items()) + '\n};\n'
open(os.path.join(H, 'timeline.js'), 'w').write(out)
print({k: v for k, v in TL.items() if k != 'words'})
