#!/usr/bin/env bash
# Build one reel end to end:  tools/build.sh c1 [workers]
#   voice (Kokoro + Whisper timing) -> sound events -> frames (Chromium) -> soundtrack -> MP4
# Needs: a static server on $PORT serving a folder that links index.html, engine.js, look.js, clips, timing and assets
# from src/, plus node_modules (three) and fonts (see README); ffmpeg; Playwright; and these environment variables:
#   TTS_PY, KOKORO_MODEL, KOKORO_VOICES   Kokoro-82M ONNX model, voices as .npz, python with kokoro-onnx
#   WHISPER_PY, WHISPER_MODEL             python with faster-whisper, model folder (small.en)
#   WORK                                  scratch folder for frames and audio
#   VOICE_FILE (optional)                 an MP3/WAV of the whole script, e.g. from ElevenLabs (see voice-scripts.md)
set -euo pipefail
clip=$1; workers=${2:-3}; PORT=${PORT:-8790}
here=$(cd "$(dirname "$0")/.." && pwd)
url="http://localhost:$PORT/index.html?clip=$clip"
file=$(python3 -c "import json;print(json.load(open('$here/src/clips/$clip.json'))['file'])")
mkdir -p "$WORK/audio" "$WORK/frames/$clip" "$here/out"

if [ -n "${VOICE_FILE:-}" ]; then   # a voice recording made elsewhere (e.g. ElevenLabs): time the clip to it
  "$WHISPER_PY" "$here/tools/voice_ext.py" "$here/src/clips/$clip.json" "$VOICE_FILE" "$here/src/timing/$clip.json" "$WORK/audio/${clip}_voice.wav"
else
  "$WHISPER_PY" "$here/tools/voice.py" "$here/src/clips/$clip.json" "$here/src/timing/$clip.json" "$WORK/audio/${clip}_voice.wav"
fi
node "$here/tools/render.js" "$url" events "$WORK/audio/${clip}_events.json"
rm -f "$WORK/frames/$clip"/f_*.jpg
node "$here/tools/render.js" "$url" frames "$WORK/frames/$clip" "$workers"
python3 "$here/tools/audio.py" "$WORK/audio/${clip}_events.json" "$WORK/audio/${clip}_voice.wav" "$WORK/audio/${clip}_mix.wav"
ffmpeg -v error -y -framerate 30 -i "$WORK/frames/$clip/f_%05d.jpg" -i "$WORK/audio/${clip}_mix.wav" \
  -c:v libx264 -preset medium -crf 24 -pix_fmt yuv420p -profile:v high -level 4.2 -r 30 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest "$here/out/$file.mp4"
echo "built out/$file.mp4"
