#!/bin/bash
# sheet.sh <name> <t1,t2,...> <cols>x<rows> [width]  -> stills/<name>.png contact sheet
set -e; cd "$(dirname "$0")"; rm -rf "stills/$1"; node render3d.js stills "stills/$1" "$2" ${HOOK:+--hook $HOOK}
w=${4:-400}; ffmpeg -y -loglevel error -pattern_type glob -i "stills/$1/*.jpg" -vf "scale=$w:-2,tile=$3:padding=8:color=white" -frames:v 1 "stills/$1.png"
