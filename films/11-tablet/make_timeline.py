"""timeline.js for film 11, from the voice's word times (words.json).
The picture follows the user's prompt: 0–1 s the tablet lights up, notes swirl until the cover appears on the
screen, a beat of silence while it lifts off, calm, the cover settles, then the offer.
The voice is placed in two parts: everything up to „спират“ from VO, the rest after the silence (VO + shift).
    python3 make_timeline.py [take]      take 'est' = estimated at Boris's pace."""
import json, sys, os
H = os.path.dirname(os.path.abspath(__file__))
TAKE = sys.argv[1] if len(sys.argv) > 1 else 'est'
VO = .45

def estimate():
    V = 'аеиоуъюяѝАЕИОУЪЮЯ'
    out, t = [], 0.0
    for w in open(os.path.join(H, 'script.txt')).read().split():
        d = max(1, sum(c in V for c in w)) * .179
        out.append([w, round(t, 3), round(t + d, 3)])
        t += d + {'.': .49, '?': .49, ',': .18, ':': .29}.get(w.rstrip('“')[-1], .016)
    return out

WJ = os.path.join(H, 'words.json')
ALL = json.load(open(WJ)) if os.path.exists(WJ) else {}
if TAKE == 'est':
    ALL['est'] = estimate()
    json.dump(ALL, open(WJ, 'w'), ensure_ascii=False, indent=0)
W = ALL[TAKE]
r = lambda x: round(x, 2)
k = next(i for i, (w, a, b) in enumerate(W) if w.startswith('спират'))
coverOn = max(3.4, W[k][2] + VO + .25)                      # the cover appears on the screen right after „спират“
lift = [coverOn + .3, coverOn + 1.7]
split = (W[k][2] + W[k + 1][1]) / 2                         # cut the take in the pause after „спират“
shift = max(0.0, (lift[0] + .9) - (W[k + 1][1] + VO))       # part two starts after the beat of silence
WW = [[w, a + VO + (shift if i > k else 0), b + VO + (shift if i > k else 0)] for i, (w, a, b) in enumerate(W)]
def find(word, n=1):
    c = 0
    for w, a, b in WW:
        if w.strip('„“.,:?…') == word:
            c += 1
            if c == n: return a, b
    raise KeyError(word)
at = lambda w, n=1: r(find(w, n)[0])
end = lambda w, n=1: r(find(w, n)[1])
last = WW[-1][2]
PR = at('Първите')
TL = {
  "dur": r(last + 3.2), "vo": VO, "take": TAKE, "split": r(split), "shift": r(shift),
  "words": [[w, r(a), r(b)] for w, a, b in WW],
  "on": [0.12, 0.55],                                        # the tablet lights up
  "flicks": [0.55, 1.15, 1.6, 2.2, 2.65, 3.0],               # restless scrolling
  "notes": [0.85, r(coverOn - .25)],                         # notes come out of the screen and swirl faster
  "push": [0.9, r(coverOn)],                                 # camera pushes toward the tablet
  "coverOn": r(coverOn), "lift": [r(lift[0]), r(lift[1])],
  "dissolve": [r(lift[0]), r(lift[0] + .9)],
  "calm": [r(lift[0] + .7), r(lift[0] + 3.0)],
  "settle": [r(PR - .9), r(PR + .5)],
  "cap": [[0.2, r(lift[0] - .1), 0], [r(at('А') - .08), r(lift[0] - .1), 1],
          [r(at('Тиха') - .08), r(PR - .3), 0], [r(at('Четиринайсет') - .08), r(PR - .3), 1]],
  "cta": r(PR - .06), "cta2": r(at('Линкът') - .06),
  "oldP": r(last + .2), "strike": r(last + .5), "newP": r(last + .7), "code": r(last + 1.1), "disc": r(last + 1.6),
}
out = 'window.TL = {\n' + ',\n'.join(f'  "{k_}": {json.dumps(v, ensure_ascii=False)}' for k_, v in TL.items()) + '\n};\n'
open(os.path.join(H, 'timeline.js'), 'w').write(out)
print({k_: v for k_, v in TL.items() if k_ not in ('words', 'cap')})
