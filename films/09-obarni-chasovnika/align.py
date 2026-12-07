"""Word times for a user's voice take: speech segments from ffmpeg silencedetect, one per script phrase,
words spread inside each segment by syllable count.   python3 align.py vo.mp3 KEY"""
import json, os, re, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__))
mp3, key = sys.argv[1], sys.argv[2]
# phrases as the voice says them (a pause between each)
PHR = ['Три и дванайсет.', 'Пак.', 'Ако заспя сега, ще имам три часа и четирийсет и осем минути.', 'До четири?', 'Само три часа.',
       'Точно тези сметки държат главата будна.', 'Нощ четвърта', 'от „Тиха глава“.', 'Обърни часовника към стената.', 'Телефона —',
       'с екрана надолу.', 'А ако се събудиш,', 'не проверявай колко е часът.', 'Без часовник няма какво да смяташ.', 'Тиха глава.',
       'Първите три вечери са безплатни.', 'Линкът е в профила.']
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3], capture_output=True, text=True).stdout)
log = subprocess.run(['ffmpeg', '-i', mp3, '-af', 'silencedetect=noise=-42dB:d=0.15', '-f', 'null', '-'], capture_output=True, text=True).stderr
st = [float(x) for x in re.findall(r'silence_start: ([0-9.]+)', log)]
en = [float(x) for x in re.findall(r'silence_end: ([0-9.]+)', log)]
seg, cur = [], 0.0
for a, b in zip(st, en):
    if a > cur + .05: seg.append((cur, a))
    cur = b
if dur > cur + .05: seg.append((cur, dur))
assert len(seg) == len(PHR), f'{len(seg)} segments for {len(PHR)} phrases'
V = 'аеиоуъюяѝАЕИОУЪЮЯ'
W = []
for (a, b), ph in zip(seg, PHR):
    ws = [w for w in ph.split() if w not in '—–']
    sy = [max(1, sum(c in V for c in w)) for w in ws]
    t, k = a, (b - a) / sum(sy)
    for w, s in zip(ws, sy):
        W.append([w, round(t, 3), round(t + s * k, 3)]); t += s * k
    print(f'{a:6.2f}–{b:6.2f}  {ph}')
WJ = os.path.join(H, 'words.json')
ALL = json.load(open(WJ)) if os.path.exists(WJ) else {}
ALL[key] = W
json.dump(ALL, open(WJ, 'w'), ensure_ascii=False, indent=0)
print(len(W), 'words →', key)
