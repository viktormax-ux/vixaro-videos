#!/bin/bash
# mux_vo.sh <clip> <voice.wav|mp3>
# Mixes a supplied voiceover over the generated music/sfx bed. The bed is ducked automatically
# whenever the voice speaks, then the whole mix is normalised to about -14 LUFS (Reels standard).
# Expects tmp/<clip>.mp4 + tmp/<clip>.json from render.js (see make.sh); writes out/<clip>.mp4.
set -e
cd "$(dirname "$0")"
name=$1; vo=$2
# Pad the voice with silence to the full clip length; otherwise the mix stops early and the last words are cut.
dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 tmp/$name.mp4)
mkdir -p out tmp
VO=1 python3 audio.py tmp/$name.json tmp/${name}_bed.wav
ffmpeg -y -loglevel error -i tmp/$name.mp4 -i tmp/${name}_bed.wav -i "$vo" -filter_complex "
[2:a]highpass=f=70,aformat=sample_rates=44100:channel_layouts=stereo,loudnorm=I=-15:TP=-2:LRA=7,apad=whole_dur=$dur,asplit=2[vo][sc];
[1:a]volume=0.55[bed];
[bed][sc]sidechaincompress=threshold=0.015:ratio=7:attack=15:release=380:makeup=1[duck];
[duck][vo]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -ar 44100 -movflags +faststart out/$name.mp4
ffprobe -v error -show_entries format=duration,size -of compact out/$name.mp4
