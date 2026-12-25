#!/bin/bash
# versions.sh <hook>   frames for another opening (2 or 3): only the first 2 s and the closing loop are drawn, the rest is shared with frames/v1
set -e; cd "$(dirname "$0")"; h=$1; mkdir -p "frames/v$h"
t() { grep -oP "\b$1: \K[0-9.]+" clip/timeline.js; }; f() { python3 -c "print(round($(t $1) * 30))"; }
for i in $(seq "$(f task)" $(($(f loop) - 1))); do ln -sf "../v1/f$(printf %05d $i).jpg" "frames/v$h/"; done
node render3d.js frames "frames/v$h" --hook "$h" --workers "${WORKERS:-4}"
