#!/bin/sh
# Renders the promo's 3D shots. Finished jobs are kept, so it can resume.
# Usage: scripts/plates-promo.sh [samples] [res] ["shot:frames ..."]. Overlays (p-snakes, p-ring) become PNGs with alpha.
S=${1:-10}; R=${2:-0.75}; SHOTS=${3:-"s-promo:156 t-promo:152 m-promo:190 c-promo:177 pfall:184 p-table:324 p-snakes:58 p-snakes-matte:58 p-ring:58 p-ring-matte:58"}
D=out/plates-promo-$S-$R; B=out/bundle-promo-$$; mkdir -p $D public/plates
npx remotion bundle --out-dir $B --public-dir public --log=error 2>&1 | grep -v webpack; echo bundled
for q in $SHOTS; do s=${q%:*}; n=${q#*:}; a=0; while [ $a -lt $n ]; do b=$((a+15)); [ $b -ge $n ] && b=$((n-1)); [ -f $D/$s@$a/done ] || echo "$s $a $b"; a=$((b+1)); done; done > $D/jobs
echo "$(wc -l < $D/jobs) jobs"
xargs -P4 -L1 sh -c 'npx remotion render '$B' Plate '$D'/$0@$1 --sequence --image-format=jpeg --jpeg-quality=95 --frames=$1-$2 --concurrency=1 --muted --timeout=300000 --props="{\"shot\":\"$0\",\"samples\":'$S',\"res\":'$R'}" --log=error 2>&1 | grep -v webpack; [ $(ls '$D'/$0@$1/*.jpeg | wc -l) = $(($2-$1+1)) ] && touch '$D'/$0@$1/done; echo "$0 $1-$2 $(date +%T)"' < $D/jobs
for q in $SHOTS; do s=${q%:*}; for d in $(ls -d $D/$s@* | sort -t@ -k2n); do ls $d/*.jpeg | sort; done | sed "s|.*|file '$PWD/&'|" > $D/$s.txt; done
for q in $SHOTS; do s=${q%:*}; case $s in *-matte) o=${s%-matte}; mkdir -p public/plates/$o; ffmpeg -y -loglevel error -r 30 -f concat -safe 0 -i $D/$o.txt -r 30 -f concat -safe 0 -i $D/$s.txt -filter_complex "[0]scale=1080:1920:flags=lanczos,format=rgb24[c];[1]scale=1080:1920:flags=lanczos,format=gray[m];[c][m]alphamerge,format=rgba,unpremultiply=inplace=1" -start_number 0 public/plates/$o/%03d.png; echo "$o $(ls public/plates/$o | wc -l)";; p-snakes|p-ring) ;; *)
  ffmpeg -y -loglevel error -r 30 -f concat -safe 0 -i $D/$s.txt -vf "scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv,unsharp=5:5:0.4:3:3:0,format=yuv420p" -r 30 -c:v libx264 -preset medium -crf 12 -g 15 -colorspace bt709 -color_primaries bt709 -color_trc bt709 public/plates/$s.mp4
  echo "$s $(ffprobe -v error -count_packets -show_entries stream=nb_read_packets -of csv=p=0 public/plates/$s.mp4)";; esac; done; rm -rf $B
echo finished
