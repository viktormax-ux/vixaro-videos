#!/bin/bash
# mix.sh <framesDir> <out.mp4> [voice.wav]   soundtrack + frames -> finished Reel (H.264, AAC, -14 LUFS, peaks under -1.5 dB)
set -e; cd "$(dirname "$0")"; PY=${PY:-python3}; mkdir -p tmp out; n=$(basename "$2" .mp4)
node render3d.js meta tmp/meta-$n.json; "$PY" audio3d.py tmp/meta-$n.json "tmp/$n.wav" ${3:+"$3"}
i=$(ffmpeg -hide_banner -nostats -i "tmp/$n.wav" -af ebur128 -f null - 2>&1 | awk '/^ +I:/{v=$2} END{print v}'); gain=$(python3 -c "print(round(-13.7 - ($i), 2))")
ffmpeg -y -loglevel error -framerate 30 -i "$1/f%05d.jpg" -i "tmp/$n.wav" -map 0:v -map 1:a -c:v libx264 -preset ${PRESET:-medium} -crf ${CRF:-20} -maxrate 6500k -bufsize 13M -profile:v high -pix_fmt yuv420p \
  -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -g 60 -c:a aac -b:a 256k -ar 48000 -af "volume=${gain}dB,aresample=192000,alimiter=limit=0.74:attack=2:release=60:level=disabled,aresample=48000" -shortest -movflags +faststart "$2"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,sample_rate -show_entries format=duration,size -of compact "$2"
ffmpeg -hide_banner -nostats -i "$2" -af ebur128=peak=true -f null - 2>&1 | grep -E "^ +(I|LRA|Peak):"
