#!/bin/sh
# Look test for short 4: plates, edit, limiter
sh scripts/plates4.sh 10 0.75 "charge fall" > out/plates4.log 2>&1; tail -3 out/plates4.log
npx remotion bundle --out-dir out/bundle-t4 --public-dir public --log=error 2>&1 | grep -v webpack
npx remotion render out/bundle-t4 BattleTest out/raw-t4.mp4 --codec=h264 --crf=19 --concurrency=4 --log=error
ffmpeg -y -loglevel error -i out/raw-t4.mp4 -c:v copy -af "alimiter=limit=0.82:level=false:attack=2:release=60" -c:a aac -b:a 256k -movflags +faststart out/cannae-look-test.mp4 && echo done
