"""Voice a clip with Kokoro and time every caption word with Whisper.

    python voice.py <clip.json> <timing-out.json> <voice-out.wav>

Each beat is synthesised as one utterance (natural prosody), the beats are laid end to end with short gaps,
and Whisper word timestamps are aligned to the script's caption words character by character, so a spoken
override like 12-week{twelve-week} or a mis-heard word still lands on the right caption word.

Runs in two virtualenvs: Kokoro (TTS_PY) and faster-whisper (this script's own interpreter). Paths come from
the environment: KOKORO_MODEL, KOKORO_VOICES, WHISPER_MODEL, TTS_PY.
"""
import difflib, json, os, re, subprocess, sys, tempfile
import numpy as np

VOICE, SPEED = os.environ.get('VOICE', 'am_michael'), float(os.environ.get('SPEED', '1.12'))
LEAD, GAP, GAP_PITCH, TAIL = 0.12, 0.28, 0.4, 1.6
SR = 24000
NUM = {'0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight',
       '9': 'nine', '10': 'ten', '11': 'eleven', '12': 'twelve', '20': 'twenty', '100': 'hundred'}


def parse_beat(text):
    """Same rules as parseBeat in engine.js: | new page, *bad*, _good_, display{spoken}."""
    words, mode = [], ''
    for page, pg in enumerate([p.strip() for p in text.split('|') if p.strip()]):
        for tok in pg.split():
            spoken = None
            m = re.match(r'^(.*?)\{(.*)\}$', tok)
            if m: tok, spoken = m.group(1), m.group(2)
            cls = mode
            if tok[0] == '*': mode, cls, tok = 'bad', 'bad', tok[1:]
            elif tok[0] == '_': mode, cls, tok = 'good', 'good', tok[1:]
            if re.search(r'[*_]$', tok): tok, mode = tok[:-1], ''
            words.append({'w': tok, 'cls': cls, 'page': page, 'say': spoken or tok})
    return words


def letters(s):
    s = s.lower()
    s = re.sub(r'\d+', lambda m: NUM.get(m.group(0), m.group(0)), s)
    return re.sub(r'[^a-z]', '', s)


TTS_SRC = r'''
import sys, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro(sys.argv[1], sys.argv[2]); job = json.load(open(sys.argv[3]))
for i, t in enumerate(job['texts']):
    a, sr = k.create(t, voice=job['voice'], speed=job['speed'], lang='en-us')
    sf.write(job['out'] % i, a, sr)
'''


def synth(texts, tmp):
    job = os.path.join(tmp, 'job.json'); src = os.path.join(tmp, 'tts.py')
    json.dump({'texts': texts, 'voice': VOICE, 'speed': SPEED, 'out': os.path.join(tmp, 'b%02d.wav')}, open(job, 'w'))
    open(src, 'w').write(TTS_SRC)
    subprocess.run([os.environ['TTS_PY'], src, os.environ['KOKORO_MODEL'], os.environ['KOKORO_VOICES'], job], check=True)
    out = []
    for i in range(len(texts)):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(tmp, 'b%02d.wav' % i), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                             capture_output=True, check=True).stdout
        out.append(np.frombuffer(raw, np.float32).copy())
    return out


def trim(a, thr=0.012):
    idx = np.where(np.abs(a) > thr)[0]
    if not len(idx): return a, 0.0
    s, e = max(0, idx[0] - int(0.03 * SR)), min(len(a), idx[-1] + int(0.08 * SR))
    return a[s:e], s / SR


def align(words, wwords):
    """Map each caption word to a start time. wwords: [(text, start, end)] from Whisper."""
    tgt = ''.join(letters(w['say']) for w in words)
    src_chars, src_time = [], []
    for txt, st, en in wwords:
        L = letters(txt)
        for j, ch in enumerate(L):
            src_chars.append(ch); src_time.append(st + (en - st) * j / max(1, len(L)))
    sm = difflib.SequenceMatcher(a=tgt, b=''.join(src_chars), autojunk=False)
    cmap = {}
    for a0, b0, n in sm.get_matching_blocks():
        for k in range(n): cmap[a0 + k] = src_time[b0 + k]
    times, pos = [], 0
    for w in words:
        n = len(letters(w['say']))
        hit = [cmap[p] for p in range(pos, pos + n) if p in cmap]
        times.append(hit[0] if hit and (pos in cmap or len(hit) >= max(1, n // 2)) else None)
        pos += n
    # fill gaps by interpolation (by letter count) between known neighbours
    known = [i for i, t in enumerate(times) if t is not None]
    if not known: raise SystemExit('alignment failed')
    for i in range(len(times)):
        if times[i] is None:
            lo = max([k for k in known if k < i], default=None); hi = min([k for k in known if k > i], default=None)
            if lo is None: times[i] = max(0.0, times[hi] - 0.25 * (hi - i))
            elif hi is None: times[i] = times[lo] + 0.25 * (i - lo)
            else: times[i] = times[lo] + (times[hi] - times[lo]) * (i - lo) / (hi - lo)
    for i in range(1, len(times)): times[i] = max(times[i], times[i - 1] + 0.05)
    return times


def main(clip_path, timing_out, wav_out):
    from faster_whisper import WhisperModel
    script = json.load(open(clip_path))
    beats = [(b['id'], parse_beat(b['text'])) for b in script['beats']]
    texts = [' '.join(w['say'] for w in ws) for _, ws in beats]
    with tempfile.TemporaryDirectory() as tmp:
        audio = synth(texts, tmp)
    model = WhisperModel(os.environ['WHISPER_MODEL'], device='cpu', compute_type='int8')
    t, track, out_beats = LEAD, [np.zeros(int(LEAD * SR), np.float32)], []
    for (bid, ws), a in zip(beats, audio):
        a, _ = trim(a)
        a16 = np.interp(np.arange(0, len(a), SR / 16000), np.arange(len(a)), a).astype(np.float32)
        segs, _ = model.transcribe(a16, word_timestamps=True, language='en', beam_size=5, initial_prompt=' '.join(w['say'] for w in ws))
        ww = [(w.word, w.start, w.end) for s in segs for w in s.words]
        times = align(ws, ww)
        heard = ' '.join(x[0].strip() for x in ww)
        print(f'{bid:8s} {len(a) / SR:5.2f}s  heard: {heard}', flush=True)
        start = t
        words = [{'w': w['w'], 'cls': w['cls'], 'page': w['page'], 't': round(start + tt, 3)} for w, tt in zip(ws, times)]
        out_beats.append({'id': bid, 'start': round(max(0.0, start - 0.08), 3), 'words': words})
        track.append(a); t += len(a) / SR
        nxt = script['beats'][len(out_beats)]['id'] if len(out_beats) < len(beats) else None
        gap = TAIL if nxt is None else (GAP_PITCH if 'pitch' in (bid, nxt) else GAP)
        gap += script['beats'][len(out_beats) - 1].get('after', 0)   # optional extra hold after a beat
        track.append(np.zeros(int(gap * SR), np.float32)); t += gap
    out_beats[0]['start'] = 0.0
    for i, b in enumerate(out_beats): b['end'] = out_beats[i + 1]['start'] if i + 1 < len(out_beats) else round(t, 3)
    json.dump({'total': round(t, 3), 'voice': VOICE, 'speed': SPEED, 'beats': out_beats}, open(timing_out, 'w'), indent=1)
    voice = np.concatenate(track)
    raw = (np.clip(voice, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', wav_out], input=raw, check=True)
    print('total', round(t, 2), 's')


if __name__ == '__main__':
    main(*sys.argv[1:4])
