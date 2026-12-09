#!/usr/bin/env bash
# Rebuild the promo: synthesize audio, render frames in headless Chromium, mux.
# Needs: node + playwright (chromium), python3 + numpy + scipy, ffmpeg.
#   ./build.sh                      -> promo-message-templates.mp4
#   node render.cjs --stills 1.0,3.25 --outdir stills --samples 1   (quick previews)
# Edit timeline.cjs to retime events; picture and sound both follow it.
set -euo pipefail
cd "$(dirname "$0")"
OUT="${1:-promo-message-templates.mp4}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

node -e "console.log(JSON.stringify(require('./timeline.cjs')))" > timeline.json
python3 audio.py timeline.json "$TMP/audio.wav"
node render.cjs --video "$TMP/video.mp4" --samples 4
ffmpeg -y -loglevel error -i "$TMP/video.mp4" -i "$TMP/audio.wav" \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart "$OUT"
echo "wrote $OUT"
