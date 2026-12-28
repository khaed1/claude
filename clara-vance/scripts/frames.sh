#!/bin/sh
# Stills of the edit: scripts/frames.sh "150 170 290" -> out/frames.jpg
npx remotion bundle --out-dir out/bundle --log=error 2>&1 | grep -v webpack; rm -rf out/fr; mkdir -p out/fr
for f in $1; do npx remotion still out/bundle Short1 out/fr/$(printf %04d $f).jpeg --frame=$f --scale=0.5 --log=error 2>&1 | grep -v webpack; done
n=$(echo $1 | wc -w); ffmpeg -y -loglevel error -pattern_type glob -i 'out/fr/*.jpeg' -vf "tile=${2:-6}x$(( (n + ${2:-6} - 1) / ${2:-6} ))" -frames:v 1 -q:v 3 out/frames.jpg
