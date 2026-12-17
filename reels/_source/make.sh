#!/bin/bash
# make.sh clipname  -> out/clipname.mp4 (video + generated audio, loudness-normalised)
set -e
cd "$(dirname "$0")"
name=$1
mkdir -p out tmp
node render.js clips/$name.html tmp/$name.mp4

./mux.sh $name
ffprobe -v error -show_entries format=duration,size -of compact out/$name.mp4
