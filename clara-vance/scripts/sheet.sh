#!/bin/sh
# Clara's character sheet for the style guide -> out/sheet/*.jpg. Poses are in SHEET in src/shots.ts.
rm -rf out/sheet; mkdir -p out/sheet; npx remotion bundle --out-dir out/bundle --log=error 2>&1 | grep -v webpack
i=10; for n in front three-quarter side back point present flinch sad face-neutral face-grave face-eyes-shut face-three-quarter; do echo "$n $i"; i=$((i+1)); done |
xargs -P4 -L1 sh -c 'npx remotion still out/bundle Plate out/sheet/$0.png --frame=$1 --props="{\"shot\":\"sheet\",\"samples\":'${1:-36}',\"res\":1}" --log=error 2>&1 | grep -v webpack
case $0 in present) c=1080:1350:0:190;; face*) c=1080:1350:0:470;; *) c=1080:1350:0:330;; esac; ffmpeg -y -loglevel error -i out/sheet/$0.png -vf crop=$c -q:v 2 out/sheet/$0.jpg'
