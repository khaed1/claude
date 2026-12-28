#!/bin/sh
# Renders the 3D shots to public/plates. Usage: scripts/plates.sh [samples] [res] ["shot shot ..."]
# Work is split into small jobs across four browsers and finished jobs are kept, so it can resume.
S=${1:-12}; R=${2:-0.8}; SHOTS=${3:-$(node -e 'const t=require("./src/timeline.json");console.log(t.scenes.filter(s=>s.kind=="3d").map(s=>s.name).join(" "))')}
D=out/plates-$S-$R; mkdir -p $D public/plates
npx remotion bundle --out-dir out/bundle-plates --public-dir public --log=error 2>&1 | grep -v webpack
for s in $SHOTS; do n=$(node -e 'const t=require("./src/timeline.json").scenes.find(s=>s.name==process.argv[1]);console.log(t.dur+t.tail)' $s)
  a=0; while [ $a -lt $n ]; do b=$((a+44)); [ $b -ge $n ] && b=$((n-1)); [ -f $D/$s-$a/done ] || echo "$s $a $b"; a=$((b+1)); done; done > $D/jobs
echo "$(wc -l < $D/jobs) jobs"
xargs -P4 -L1 sh -c 'npx remotion render out/bundle-plates Plate '$D'/$0-$1 --sequence --image-format=jpeg --jpeg-quality=96 --frames=$1-$2 --concurrency=1 --muted --props="{\"shot\":\"$0\",\"samples\":'$S',\"res\":'$R'}" --log=error 2>&1 | grep -v webpack; [ $(ls '$D'/$0-$1/*.jpeg | wc -l) = $(($2-$1+1)) ] && touch '$D'/$0-$1/done; echo "$0 $1-$2 $(date +%T)"' < $D/jobs
for s in $SHOTS; do
  for d in $(ls -d $D/$s-* | sort -t- -k4n); do ls $d/*.jpeg | sort; done | sed "s|.*|file '$PWD/&'|" > $D/$s.txt
  ffmpeg -y -loglevel error -r 30 -f concat -safe 0 -i $D/$s.txt -vf "scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv,unsharp=5:5:0.35:3:3:0,format=yuv420p" -r 30 -c:v libx264 -preset medium -crf 12 -g 15 -colorspace bt709 -color_primaries bt709 -color_trc bt709 public/plates/$s.mp4
  echo "$s $(ffprobe -v error -count_packets -show_entries stream=nb_read_packets -of csv=p=0 public/plates/$s.mp4)"
done
