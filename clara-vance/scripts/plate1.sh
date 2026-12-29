#!/bin/sh
# Renders one free-standing 3D shot: scripts/plate1.sh cut 241 t-build  -> public/plates/t-build.mp4
SH=$1; N=$2; OUT=$3; D=out/p1-$OUT; rm -rf $D; mkdir -p $D; npx remotion bundle --out-dir out/bundle-$OUT --public-dir public --log=error 2>&1 | grep -v webpack
seq 0 15 $((N-1)) | xargs -P4 -I{} sh -c 'E=$(({}+14)); [ $E -ge '$N' ] && E='$((N-1))'; npx remotion render out/bundle-'$OUT' Plate '$D'/{} --sequence --image-format=jpeg --jpeg-quality=96 --frames={}-$E --concurrency=1 --muted --props="{\"shot\":\"'$SH'\",\"samples\":12,\"res\":0.8}" --log=error 2>&1 | grep -v webpack; echo "{} $(date +%T)"'
for a in $(seq 0 15 $((N-1))); do ls $D/$a/*.jpeg | sort; done | sed "s|.*|file '$PWD/&'|" > $D/list.txt; echo "$(wc -l < $D/list.txt) of $N"
ffmpeg -y -loglevel error -r 30 -f concat -safe 0 -i $D/list.txt -vf "scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv,unsharp=5:5:0.35:3:3:0,format=yuv420p" -r 30 -c:v libx264 -preset medium -crf 12 -g 15 -colorspace bt709 -color_primaries bt709 -color_trc bt709 public/plates/$OUT.mp4
echo finished
