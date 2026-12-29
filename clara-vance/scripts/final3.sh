#!/bin/sh
# Edit + last limiter pass for short 3. Usage: scripts/final3.sh <version>
npx remotion bundle --out-dir out/bundle-e3 --public-dir public --log=error 2>&1 | grep -v webpack
npx remotion render out/bundle-e3 Short3 out/raw3.mp4 --codec=h264 --crf=20 --concurrency=4 --log=error || exit 1
ffmpeg -y -loglevel error -i out/raw3.mp4 -map 0:v -map 0:a -c:v copy -af "volume=-0.4dB,alimiter=limit=0.82:level=false:attack=2:release=60" -c:a aac -b:a 256k -movflags +faststart out/medusa-short3-$1.mp4 && echo done
