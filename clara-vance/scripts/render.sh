#!/bin/sh
# Full-quality render without a graphics card: one browser process per core, then a single encode.
# Usage: scripts/render.sh [samples] [workers]
set -e
S=${1:-20}; W=${2:-4}; N=435
rm -rf out/frames; mkdir -p out/frames
npx remotion bundle --out-dir out/bundle --log=error
i=0; pids=
while [ $i -lt $W ]; do
  a=$((N * i / W)); b=$((N * (i + 1) / W - 1))
  npx remotion render out/bundle Fidenae out/frames/$i --sequence --image-format=jpeg --frames=$a-$b --concurrency=1 --muted \
    --props="{\"samples\":$S,\"audio\":false,\"res\":1}" --log=info > out/worker$i.log 2>&1 &
  pids="$pids $!"; i=$((i + 1))
done
for p in $pids; do wait $p; done
for f in $(ls out/frames/*/*.jpeg | sort -t/ -k3n -k4); do echo "file '$PWD/$f'"; echo "duration 0.0333333"; done > out/list.txt
ffmpeg -y -loglevel error -r 30 -f concat -safe 0 -i out/list.txt -i public/sfx.wav -vf "fps=30,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libx264 -preset slow -crf 17 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -shortest -movflags +faststart out/fidenae.mp4
