#!/bin/sh
# Renders the sea look test (150 frames) to out/sea-test.mp4
D=out/sea-test; rm -rf $D; mkdir -p $D; npx remotion bundle --out-dir out/bundle-sea --public-dir public --log=error 2>&1 | grep -v webpack
seq 0 15 149 | xargs -P4 -I{} sh -c 'npx remotion render out/bundle-sea Plate '$D'/{} --sequence --image-format=jpeg --jpeg-quality=96 --frames={}-$(({}+14)) --concurrency=1 --muted --props="{\"shot\":\"sea\",\"samples\":12,\"res\":0.8}" --log=error 2>&1 | grep -v webpack; echo "{} $(date +%T)"'
for a in $(seq 0 15 149); do ls $D/$a/*.jpeg | sort; done | sed "s|.*|file '$PWD/&'|" > $D/list.txt; wc -l < $D/list.txt
ffmpeg -y -loglevel error -r 30 -f concat -safe 0 -i $D/list.txt -vf "scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv,unsharp=5:5:0.35:3:3:0,format=yuv420p" -r 30 -c:v libx264 -preset medium -crf 16 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart out/sea-test.mp4
echo finished
