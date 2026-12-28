#!/bin/sh
# Contact sheet of the whole scene at low quality: scripts/sheet.sh [every-nth-frame]
rm -rf out/sheet; npx remotion render Fidenae out/sheet --sequence --every-nth-frame=${1:-36} --scale=0.4 --concurrency=4 --image-format=jpeg --muted --props='{"samples":5,"audio":false,"res":0.5}' --log=error
ffmpeg -y -loglevel error -pattern_type glob -i 'out/sheet/*.jpeg' -vf "tile=6x${2:-2}" -frames:v 1 out/sheet.jpg
