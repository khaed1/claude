#!/bin/sh
# Edit + last limiter pass for short 2. Usage: scripts/final2.sh <version>
npx remotion bundle --out-dir out/bundle-e2 --public-dir public --log=error 2>&1 | grep -v webpack
npx remotion render out/bundle-e2 Short2 out/raw2.mp4 --codec=h264 --crf=20 --concurrency=4 --log=error || exit 1
ffmpeg -y -loglevel error -i out/raw2.mp4 -map 0:v -map 0:a -c:v copy -af "volume=-0.4dB,alimiter=limit=0.82:level=false:attack=2:release=60" -c:a aac -b:a 256k -movflags +faststart out/tyre-short2-$1.mp4 && echo done
