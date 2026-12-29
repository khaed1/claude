#!/bin/sh
# One paper-theatre shot in parallel parts. Usage: scripts/plate-m.sh <shot> <frames> [samples] [res]
s=$1; n=$2; S=${3:-10}; R=${4:-0.75}; D=out/pm-$s; rm -rf $D; mkdir -p $D
npx remotion bundle --out-dir out/bundle-pm --public-dir public --log=error 2>&1 | grep -v webpack
a=0; while [ $a -lt $n ]; do b=$((a+15)); [ $b -ge $n ] && b=$((n-1)); echo "$a $b"; a=$((b+1)); done | xargs -P4 -L1 sh -c 'npx remotion render out/bundle-pm Plate '$D'/$0 --sequence --image-format=jpeg --jpeg-quality=95 --frames=$0-$1 --concurrency=1 --muted --props="{\"shot\":\"m-'$s'\",\"samples\":'$S',\"res\":'$R'}" --log=error 2>&1 | grep -v webpack; echo "$0 $(date +%T)"'
for d in $(ls $D | grep -v txt | sort -n); do ls $D/$d/*.jpeg | sort; done | sed "s|.*|file '$PWD/&'|" > $D/list.txt
ffmpeg -y -loglevel error -r 30 -f concat -safe 0 -i $D/list.txt -vf "scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv,unsharp=5:5:0.4:3:3:0,format=yuv420p" -r 30 -c:v libx264 -preset medium -crf 12 -g 15 -colorspace bt709 -color_primaries bt709 -color_trc bt709 public/plates/m-$s.mp4
echo "frames $(wc -l < $D/list.txt) of $n"; echo finished
