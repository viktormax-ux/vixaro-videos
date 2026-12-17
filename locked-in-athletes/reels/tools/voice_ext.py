"""Time a clip to a voice recording made elsewhere (for example ElevenLabs).

    python voice_ext.py <clip.json> <voice-in.mp3|wav> <timing-out.json> <voice-out.wav>

The whole take is transcribed once with Whisper (word timestamps). The words are aligned to the script's caption
words character by character (same method as voice.py), so a spoken override like 12-week{twelve-week} or a
mis-heard word still lands on the right caption word. The first word of each beat gives the beat start. If two
beats are closer together than MIN_GAP, silence is spliced in before the later one so the animation can breathe.
Needs: WHISPER_MODEL (faster-whisper model folder). Output WAV is 48 kHz mono.
"""
import json, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voice import parse_beat, align            # same caption rules and aligner as the Kokoro path

SR = 48000
LEAD, TAIL = 0.12, 1.6
MIN_GAP, MIN_GAP_PITCH = 0.28, 0.4             # least audible silence between beats (same as voice.py)
HEAD = 0.06                                    # splice this long before the next beat's first word


def load(path, sr):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def main(clip_path, audio_in, timing_out, wav_out):
    from faster_whisper import WhisperModel
    script = json.load(open(clip_path))
    beats = [(b['id'], parse_beat(b['text'])) for b in script['beats']]
    allw = [w for _, ws in beats for w in ws]
    a48 = load(audio_in, SR); a16 = load(audio_in, 16000)
    idx = np.where(np.abs(a48) > 0.012)[0]
    t_head = max(0.0, idx[0] / SR - LEAD) if len(idx) else 0.0       # trim leading silence, keep LEAD
    t_tail = min(len(a48) / SR, idx[-1] / SR + 0.15) if len(idx) else len(a48) / SR
    model = WhisperModel(os.environ['WHISPER_MODEL'], device='cpu', compute_type='int8')
    segs, _ = model.transcribe(a16, word_timestamps=True, language='en', beam_size=5, condition_on_previous_text=False,
                               initial_prompt=' '.join(w['say'] for w in allw))
    ww = [(w.word, w.start, w.end) for s in segs for w in s.words]
    print('heard:', ' '.join(x[0].strip() for x in ww))
    times = align(allw, ww)                                            # seconds in the original file
    # beat first-word / last-word indices
    k, spans = 0, []
    for bid, ws in beats: spans.append((k, k + len(ws) - 1)); k += len(ws)
    # silence to splice before each beat (original-file time -> pad seconds)
    splices = []
    for i in range(1, len(beats)):
        prev_last, nxt_first = times[spans[i - 1][1]], times[spans[i][0]]
        want = MIN_GAP_PITCH if 'pitch' in (beats[i - 1][0], beats[i][0]) else MIN_GAP
        last = beats[i - 1][1][-1]['say']; dur = 0.08 + 0.05 * len([c for c in last if c.isalpha()])   # rough length of the last word
        gap = nxt_first - prev_last - dur                                                           # audible silence between the beats
        if gap < want: splices.append((nxt_first - HEAD, want - gap))
    splices.sort()
    def shift(t):   # original time -> output time
        return t - t_head + LEAD + sum(p for s, p in splices if s <= t)
    # build the track
    pieces, cur = [], t_head
    for s, p in splices:
        pieces.append(a48[int(cur * SR):int(s * SR)]); pieces.append(np.zeros(int(p * SR), np.float32)); cur = s
    pieces.append(a48[int(cur * SR):int(t_tail * SR)])
    track = np.concatenate([np.zeros(int(LEAD * SR), np.float32)] + pieces + [np.zeros(int(TAIL * SR), np.float32)])
    total = len(track) / SR
    out_beats = []
    for (bid, ws), (a, b) in zip(beats, spans):
        words = [{'w': w['w'], 'cls': w['cls'], 'page': w['page'], 't': round(shift(times[a + j]), 3)} for j, w in enumerate(ws)]
        out_beats.append({'id': bid, 'start': round(max(0.0, words[0]['t'] - 0.08), 3), 'words': words})
    out_beats[0]['start'] = 0.0
    for i, b in enumerate(out_beats): b['end'] = out_beats[i + 1]['start'] if i + 1 < len(out_beats) else round(total, 3)
    json.dump({'total': round(total, 3), 'voice': 'external', 'speed': 1.0, 'beats': out_beats}, open(timing_out, 'w'), indent=1)
    raw = (np.clip(track, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', wav_out], input=raw, check=True)
    for b in out_beats: print(f"{b['id']:8s} start {b['start']:6.2f}  first word {b['words'][0]['t']:6.2f}  ({len(b['words'])} words)")
    print('total', round(total, 2), 's  spliced pauses:', len(splices))


if __name__ == '__main__':
    main(*sys.argv[1:5])
