"""Burn Bulgarian subtitles timed to the voiceover.

usage: python3 subtitles.py script.txt timeline.json in.mp4 out.mp4 [out.ass]

script.txt is the exact voiceover text. Timing: speech regions are found in the
voiceover (silence detection); the text is spread over them in proportion to its
characters, one phrase per speech region when the counts match. Then it is cut
into short two-line captions. Good enough for TTS, which speaks at an even pace.
"""
import json
import os
import re
import subprocess
import sys

script_path, tl_path, vin, vout = sys.argv[1:5]
ass_path = sys.argv[5] if len(sys.argv) > 5 else os.path.splitext(vout)[0] + '.ass'
TL = json.load(open(tl_path))
vo = os.path.join(os.path.dirname(os.path.abspath(tl_path)), TL['vo']['file'])
OFF = TL['vo']['offset']
text = ' '.join(open(script_path, encoding='utf-8').read().split())

# speech regions
r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', vo, '-af', 'silencedetect=n=-38dB:d=0.18', '-f', 'null', '-'],
                   capture_output=True, text=True).stderr
m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', r)
dur = int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3])
starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', r)]
ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', r)]
regions, cur = [], 0.0
for s0, e0 in zip(starts, ends):
    if s0 > cur + 0.05:
        regions.append((cur, s0))
    cur = e0
if len(starts) > len(ends):  # file ends in silence
    if starts[-1] > cur + 0.05:
        regions.append((cur, starts[-1]))
elif cur < dur - 0.05:
    regions.append((cur, dur))

# phrases: split on sentence/clause punctuation; one phrase per speech region when counts match
phrases = [p.strip() for p in re.split(r'(?<=[.!?…:;,—–])\s+', text) if p.strip()]


def warp(regs):
    """map a 0..1 fraction of speaking time to a real time, skipping pauses"""
    total = sum(b - a for a, b in regs)

    def f(u):
        left = u * total
        for a, b in regs:
            if left <= b - a:
                return a + left
            left -= b - a
        return regs[-1][1]
    return f


if len(phrases) == len(regions):
    plan = [(p, warp([rg])) for p, rg in zip(phrases, regions)]
else:
    plan = [(text, warp(regions))]
print(f'{len(phrases)} phrases, {len(regions)} speech regions -> {"per-phrase" if len(plan) > 1 else "proportional"} timing')


def chunk(words, maxc=30):
    """two lines of up to maxc chars per caption"""
    caps, line, lines = [], '', []
    for w in words:
        if len(line) + len(w) + (1 if line else 0) <= maxc:
            line = (line + ' ' + w).strip()
        else:
            lines.append(line)
            line = w
            if len(lines) == 2:
                caps.append(lines)
                lines = []
    if line:
        lines.append(line)
    if lines:
        caps.append(lines)
    return caps


events = []
for phrase, f in plan:
    ct = [f(i / max(1, len(phrase))) for i in range(len(phrase) + 1)]
    pos = 0
    for lines in chunk(phrase.split()):
        joined = ' '.join(lines)
        i0 = phrase.find(joined.split()[0], pos)
        i1 = i0 + len(joined)
        pos = i1
        events.append((ct[i0] + OFF - 0.05, min(ct[min(i1, len(ct) - 1)] + OFF + 0.15, TL['duration'] - 0.05), lines))
# no gaps shorter than 0.25 s between captions (avoids flicker)
for k in range(len(events) - 1):
    s0, e0, l0 = events[k]
    s1 = events[k + 1][0]
    if s1 - e0 < 0.25:
        events[k] = (s0, s1, l0)


def ts(t):
    t = max(0.0, t)
    return f'{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}'


hdr = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter,62,&H00FFFFFF,&H00FFFFFF,&H003A1A0E,&H003A1A0E,1,0,0,0,100,100,0,0,3,16,0,2,90,90,430,204

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
with open(ass_path, 'w', encoding='utf-8') as f:
    f.write(hdr)
    for s, e, lines in events:
        body = r'{\fad(60,60)}' + r'\N'.join(lines)
        f.write(f'Dialogue: 0,{ts(s)},{ts(e)},Cap,,0,0,0,,{body}\n')
print(f'{len(events)} captions -> {ass_path}')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', vin, '-vf', f'ass={ass_path}', '-map', '0:v', '-map', '0:a?',
                '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
                '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                '-c:a', 'copy', '-movflags', '+faststart', vout], check=True)
print('wrote', vout)
