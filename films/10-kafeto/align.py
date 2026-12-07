"""Word times for a user's voice take, from script.txt.
Speech segments come from ffmpeg silencedetect; the script is cut into chunks at punctuation; a small dynamic
program pairs runs of segments with runs of chunks so that their lengths fit the take's own pace (so a pause the
detector missed, or an extra breath, does not throw the rest off). Words are spread inside by syllable count.
    python3 align.py vo.mp3 KEY"""
import json, os, re, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__))
mp3, key = sys.argv[1], sys.argv[2]
V = 'аеиоуъюяѝАЕИОУЪЮЯ'
syl = lambda w: max(1, sum(c in V for c in w))

words = [w for w in open(os.path.join(H, 'script.txt')).read().split() if w not in '—–']
chunks, cur = [], []
for w in words:
    cur.append(w)
    if w.rstrip('“')[-1] in '.,?:!…':
        chunks.append(cur); cur = []
if cur: chunks.append(cur)

dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3],
                           capture_output=True, text=True).stdout)
log = subprocess.run(['ffmpeg', '-i', mp3, '-af', 'silencedetect=noise=-42dB:d=0.15', '-f', 'null', '-'], capture_output=True, text=True).stderr
st = [float(x) for x in re.findall(r'silence_start: ([0-9.]+)', log)]
en = [float(x) for x in re.findall(r'silence_end: ([0-9.]+)', log)]
seg, c = [], 0.0
for a, b in zip(st, en):
    if a > c + .05: seg.append((c, a))
    c = b
if dur > c + .05: seg.append((c, dur))

cs = [sum(syl(w) for w in ch) for ch in chunks]
k = sum(b - a for a, b in seg) / sum(cs)                      # seconds per syllable in this take
INF = 1e9
S, C = len(seg), len(chunks)
best = [[INF] * (C + 1) for _ in range(S + 1)]; best[0][0] = 0; back = {}
for i in range(S + 1):
    for j in range(C + 1):
        if best[i][j] >= INF: continue
        for di in (1, 2, 3):
            for dj in (1, 2, 3, 4):
                if i + di > S or j + dj > C or (di > 1 and dj > 1): continue
                d = sum(b - a for a, b in seg[i:i + di]); e = k * sum(cs[j:j + dj])
                cost = best[i][j] + (d - e) ** 2 + .05 * (di + dj - 2)
                if cost < best[i + di][j + dj]:
                    best[i + di][j + dj] = cost; back[(i + di, j + dj)] = (i, j)
assert best[S][C] < INF, f'no fit: {S} segments, {C} chunks'
pairs, ij = [], (S, C)
while ij != (0, 0):
    p = back[ij]; pairs.append((p, ij)); ij = p
pairs.reverse()
W = []
for (i0, j0), (i1, j1) in pairs:
    sg = seg[i0:i1]; ws = [w for ch in chunks[j0:j1] for w in ch]
    tot = sum(b - a for a, b in sg); sy = [syl(w) for w in ws]; per = tot / sum(sy)
    def place(x):                                             # speaking-time offset → clock time across the run's segments
        for a, b in sg:
            if x <= b - a + 1e-9: return a + x
            x -= b - a
        return sg[-1][1]
    x = 0.0
    for w, s in zip(ws, sy):
        W.append([w, round(place(x), 3), round(place(x + s * per), 3)]); x += s * per
    print(f'{sg[0][0]:6.2f}–{sg[-1][1]:6.2f}  [{len(sg)} seg]  {" ".join(ws)}')
WJ = os.path.join(H, 'words.json')
ALL = json.load(open(WJ)) if os.path.exists(WJ) else {}
ALL[key] = W
json.dump(ALL, open(WJ, 'w'), ensure_ascii=False, indent=0)
print(len(W), 'words →', key, f'({S} segments, {C} chunks, {k:.3f} s/syllable)')
