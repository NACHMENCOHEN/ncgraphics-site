#!/bin/bash
# Usage: ./make.sh NIGHT [clip.mp4|-]
#  NIGHT 1-8. clip: the day's video for the box at the top (best continuous 40s, with its sound).
#  "-" or nothing = no clip: big menorah layout, 15s, NC song underneath.
set -e; cd "$(dirname "$0")"
N="$1"; CLIP="${2:--}"
OUT="/mnt/user-data/outputs/chanuka/Chanukah-Night-$N-video.mp4"
if [ "$CLIP" != "-" ]; then
  read S L < <(python3 pick.py "$CLIP" 40 | python3 -c "import json,sys;d=json.load(sys.stdin);print(d['start'],d['len'])")
  node render.js "$N" 1 "$L" panel.mp4
  HASA=$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$CLIP" | head -1)
  if [ -n "$HASA" ]; then AIN="1:a"; else AIN="2:a"; fi
  FO=$(python3 -c "print(max(0,$L-2))")
  ffmpeg -y -v error -i panel.mp4 -ss "$S" -t "$L" -i "$CLIP" -i song.m4a -filter_complex \
   "[1:v]scale=956:536:force_original_aspect_ratio=increase,crop=956:536,setsar=1,fps=30,fade=in:st=0.5:d=0.6[c];[0:v][c]overlay=62:252:shortest=1,fade=t=out:st=$FO:d=2[v];[$AIN]atrim=0:$L,asetpts=N/SR/TB,loudnorm=I=-14:TP=-1.5,afade=t=in:d=0.8,afade=t=out:st=$FO:d=2[a]" \
   -map "[v]" -map "[a]" -c:v libx264 -crf 18 -preset veryfast -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$OUT.tmp.mp4"
else
  L=15; node render.js "$N" 0 "$L" panel.mp4
  ffmpeg -y -v error -i panel.mp4 -i song.m4a -filter_complex "[0:v]fade=t=out:st=13.5:d=1.5[v];[1:a]atrim=0:$L,loudnorm=I=-16,afade=t=in:d=1,afade=t=out:st=13:d=2[a]" -map "[v]" -map "[a]" -c:v libx264 -crf 18 -preset veryfast -pix_fmt yuv420p -c:a aac -b:a 160k -shortest -movflags +faststart "$OUT.tmp.mp4"
fi
mv "$OUT.tmp.mp4" "$OUT"; echo "$OUT"
