"""Lengthens a pause inside a recorded line. Usage: python3 scripts/pause.py voice/promo/01 1.03 0.3   (where, how long, in seconds)"""
import json, subprocess, sys
p, at, d = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]); j = json.load(open(p + '.json'))
if j.get('pause'): sys.exit('already done')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p + '.mp3', '-filter_complex', f'[0]atrim=0:{at},afade=t=out:st={at-.03}:d=0.03,apad=pad_dur={d}[a];[0]atrim={at},asetpts=PTS-STARTPTS,afade=t=in:d=0.03[b];[a][b]concat=n=2:v=0:a=1', '-b:a', '192k', p + '.tmp.mp3'], check=True)
subprocess.run(['mv', p + '.tmp.mp3', p + '.mp3'])
for w in j['words']:
    if w['s'] >= at: w['s'] += d; w['e'] += d
    elif w['e'] > at: w['e'] = at
j['pause'] = [at, d]; json.dump(j, open(p + '.json', 'w'))
