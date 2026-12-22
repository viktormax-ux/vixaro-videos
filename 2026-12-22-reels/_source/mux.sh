#!/bin/bash
set -e; cd "$(dirname "$0")"; name=$1
python3 audio.py tmp/$name.json tmp/$name.wav
ffmpeg -y -loglevel error -i tmp/$name.mp4 -i tmp/$name.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11" -ar 44100 -shortest -movflags +faststart out/$name.mp4
