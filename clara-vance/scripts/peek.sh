#!/bin/sh
# Quick look at chosen shots: scripts/peek.sh "hook:20,70,120 ground:60,150" -> out/peek.jpg
rm -rf out/peek; mkdir -p out/peek; npx remotion bundle --out-dir out/bundle --log=error 2>&1 | grep -v webpack
n=0; for s in $1; do name=${s%%:*}; for f in $(echo ${s#*:} | tr , ' '); do n=$((n+1)); echo "$(printf %02d $n) $name $f"; done; done > out/peek/list
xargs -P4 -L1 sh -c 'npx remotion still out/bundle Plate out/peek/$0.png --frame=$2 --props="{\"shot\":\"$1\",\"samples\":'${2:-6}',\"res\":0.4}" --log=error 2>&1 | grep -v webpack' < out/peek/list
ffmpeg -y -loglevel error -pattern_type glob -i 'out/peek/*.png' -vf "tile=${3:-6}x$(( (n + ${3:-6} - 1) / ${3:-6} ))" -frames:v 1 -q:v 3 out/peek.jpg
