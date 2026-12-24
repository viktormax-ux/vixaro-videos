#!/bin/bash
# versions.sh <hook>   frames for another opening (2 or 3): only 0-2 s and 29-30 s are drawn, the rest is shared with frames/v1
set -e; cd "$(dirname "$0")"; h=$1; mkdir -p "frames/v$h"
for i in $(seq 60 869); do ln -sf "../v1/f$(printf %05d $i).jpg" "frames/v$h/"; done
node render3d.js frames "frames/v$h" --hook "$h" --workers "${WORKERS:-4}"
