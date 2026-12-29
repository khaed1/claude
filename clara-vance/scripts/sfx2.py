"""Soundtrack for short 2 (Tyre). Uses the instruments of sfx.py; everything is synthesised, no samples."""
src = open('scripts/sfx.py').read().split('# scene changes')[0].replace('src/timeline.json', 'src/timeline2.json')
exec(src)
at = lambda sc, line, w, k=0: cue(line, w, k)
END = lambda k: S(k) + SC[k]['dur']
t = np.arange(n) / SR; fr = t * 30
def splash(size=.6):
    q = T(.35 + size * .5); return band(R.normal(size=len(q)), 350, 5200) * np.exp(-q * (9 - size * 4)) * np.minimum(1, q * 90) + band(R.normal(size=len(q)), 90, 420) * np.exp(-q * 16) * 1.5
def crackle(a, b, g, bed=.05):  # fire between frames a and b
    for _ in range(int((b - a) * 1.5)): put(fx, pick(0), R.uniform(a, b), R.uniform(.02, .1) * g, R.uniform(-.7, .7))
    env = np.interp(fr, [a, a + 14, b - 3, b + 6], [0, 1, 1, 0]); m = band(R.normal(size=n), 70, 650); m *= 1 + .5 * np.interp(t, np.arange(0, n / SR + 1, .09), R.normal(size=len(np.arange(0, n / SR + 1, .09)))); fx[:n] += (m / np.std(m) * bed * g * env)[:, None]

# the sea under every outdoor scene, louder when we are close to it
lv = {'throw': .8, 'wide': 1, 'map': .1, 'gate': .4, 'strait': .7, 'climb': .8, 'old': .45, 'build': .8, 'fire': .8, 'burn': .4, 'fleet': 1.2, 'breach': .8, 'after': .9, 'sand': .7, 'today': .1, 'end': .35}
env = np.interp(fr, sum([[S(k) + 3, END(k) - 1] for k in SC], []), sum([[lv[k]] * 2 for k in SC], []))
for ch in (0, 1):
    a = band(R.normal(size=n), 120, 900); b = band(R.normal(size=n), 900, 4200); w1 = .6 + .4 * np.sin(t * 1.25 + ch * .8 + np.sin(t * .31) * 2); fx[:n, ch] += (a / np.std(a) * .030 * w1 + b / np.std(b) * .014 * w1 ** 3) * env

# transitions: water wipes, paper, boards
for k, s in SC.items():
    if not s['tail']: continue
    f = END(k)
    if k in ('gate', 'old', 'build', 'burn', 'fleet', 'breach', 'after'): put(fx, whoosh(.6, 250, 3800), f - 3, .42); put(fx, splash(1), f + 2, .22)
    elif k == 'climb':
        for i in range(6): put(hit, pick(3), f + s['tail'] * (.2 + i * .035), .36, (-1) ** i * .5)
        put(hit, thud(64, 10, .5), f + s['tail'] * .3, .5)
    else: put(fx, whoosh(.36, 500, 4200), f - 1, .3); put(hit, thud(90, 18, .3), f + 7, .3)

# 1 opening: stones into the water
for sc, o in (('throw', 34), ('wide', 91)):
    for i in range(26):
        f = 12 + 11 * i - o
        if -2 < f < SC[sc]['dur']: g = 1 if sc == 'throw' else .5; put(hit, splash(.9), S(sc) + f, .5 * g, -.2); put(hit, thud(70, 12, .4), S(sc) + f, .45 * g); put(fx, pick(3), S(sc) + f - 1, .16 * g)
put(hit, thud(44, 3.2, 1.6), 1, .8)
# 2 map, stamp, gate
stamp(cue('refuse', '332')); put(fx, scratch(1.3), S('map') + 34, .1); put(hit, pick(1), S('map') + 77, .4)
sh = cue('refuse', 'not'); put(fx, creak(.9, 38, 60), sh - 18, 1.5, .2); put(hit, thud(46, 4, 1.4), sh + 2, 1.15); put(hit, pick(3), sh + 2, .7); put(hit, pick(3), sh + 4, .45); [put(fx, clink(), sh + 5 + i * 3, .05, .3) for i in range(3)]
# 3 strait and wall
put(fx, scratch(.8), S('strait') + 8, .1); put(hit, pick(1), S('strait') + 34, .4)
a, b = cue('walls', 'a', 3), cue('walls', 'fifty') + 6
for f in range(a, b, 2): put(fx, pick(0), f, .11)
put(hit, thud(44, 3.2, 1.6), b, .6); put(fx, whoosh(1.6, 150, 900), cue('walls', 'one'), .2)
# 4 old city: blocks come off and drop on the piles
for h in range(3):
    for j in range(60):
        f = j * 4.6 + h * 2 - 26 + 13
        if 0 < f < SC['old']['dur']: put(fx, pick(R.choice([1, 2])), S('old') + f, R.uniform(.12, .24), (h - 1) * .6); put(fx, thud(105, 17, .3), S('old') + f, .14, (h - 1) * .6)
put(hit, splash(1), cue('old', 'sea') + 2, .4)
# 5 building: hammers, splashes, planks
B0 = S('build'); st, so, ti = cue('build', 'stakes'), cue('build', 'stones'), cue('build', 'timber')
for k in range(4):
    for j in (0, 6): f = st - 5 + j + k * 12; put(hit, pick(2), f, .55, -.2 + j * .05); put(hit, thud(115, 16, .3), f, .42); put(fx, pick(3), f, .3)
sp = max(40, ti - so + 4)
for i in range(20): f = so - 8 + i / 20 * sp + 11; put(fx, splash(.6), f, .2, -.1 - (i % 4) * .15); put(fx, thud(80, 14, .35), f + 14, .15)
for i in range(9): f = ti - 6 + i * 2.2 + 12; put(hit, pick(3), f, .22, R.uniform(-.4, .4)); put(fx, creak(.15, 60, 90), f - 8, .3)
# 6 fire
li, hi = cue('fire', 'set'), cue('fire', 'into') + 4; put(fx, whoosh(.9, 90, 1600), li - 4, .55); crackle(li - 4, END('fire'), .8); put(hit, thud(48, 4, 1.2), hi, 1.0); put(hit, pick(3), hi, .6); put(hit, whoosh(.8, 90, 2000), hi + 1, .5); put(fx, creak(.7, 40, 70), hi + 2, 1.2)
f0 = cue('burn', 'burned') + 6; crackle(S('burn') - 2, END('burn') + 8, 1.3, .075); put(fx, creak(1.0, 34, 80), f0 - 2, 1.7)
for i in range(16): put(hit, pick(R.integers(1, 4)), f0 + 18 + R.uniform(0, 14), R.uniform(.12, .35), R.uniform(-.6, .4))
put(hit, thud(40, 3, 1.8), f0 + 27, 1.15)
# 7 fleet: the rowing drum
for i in range(12):
    f = S('fleet') + 4 + i * 11.5
    if f < END('fleet'): put(hit, thud(66, 9, .5), f, .5 if i % 2 else .62); put(fx, creak(.3, 45, 60), f + 4, .35, .4); put(fx, splash(.5), f + 5, .12, -.4)
a, b = cue('fleet', 'more'), cue('fleet', 'hundred') + 4
for f in range(a, b, 2): put(fx, pick(0), f, .1)
# 8 the wall
hb = cue('breach', 'broke') - 2; put(hit, thud(42, 3, 1.8), hb, 1.2); put(hit, pick(3), hb, .8)
for i in range(90): d = R.exponential(13); put(hit, pick(R.choice([1, 2, 3])), hb + d, R.uniform(.08, .3) * np.exp(-d / 40), R.uniform(-.8, .8))
rum = band(R.normal(size=n), 28, 120); hit[:n] += (rum / np.std(rum) * .2 * np.interp(fr, [hb, hb + 4, hb + 20, hb + 52], [0, 1, .8, 0]))[:, None]
for i in range(5): put(fx, splash(1), hb + 14 + i * 4, .25, R.uniform(-.5, .5))
wind = band(R.normal(size=n), 250, 700); fx[:n] += (wind / np.std(wind) * .03 * (1 + .6 * np.sin(t * .9)) * np.interp(fr, [S('after'), S('after') + 14, END('after') - 4, END('after') + 8], [0, 1, 1, 0]))[:, None]
# 9 sand, today, end
s0, s1 = cue('sand', 'sand') - 6, cue('sand', 'century', 1) + 30
hiss = band(R.normal(size=n), 2500, 8000); fx[:n] += (hiss / np.std(hiss) * .022 * np.interp(fr, [s0, s0 + 20, s1 - 10, s1 + 4], [0, 1, 1, 0]) * (.6 + .4 * np.sin(t * 9)))[:, None]
for i in range(22): put(fx, pick(0), s0 + (.42 + i / 22 * .4) * (s1 - s0) + 6, .1, R.uniform(-.6, .6))
stamp(cue('end', 'today')); put(hit, thud(52, 5, 1), cue('end', 'island'), .45)

# music: a low war drum and a reed drone in E, plucked notes only where the story turns
beat = 30 * 60 / 108 / 2; E3 = 82.41; sc = lambda s: E3 * 2 ** (s / 12)
bars = [[0, 1, 4, 7, 4, 1], [0, 1, 4, 5, 4, 1], [-2, 1, 5, 8, 5, 1], [0, 4, 7, 8, 7, 4]]
quiet = lambda f: f < S('map') or sh - 6 < f < S('strait') - 2 or hb - 4 < f < S('sand') or S('burn') - 2 < f < S('fleet')
low = lambda f: S('fleet') <= f < S('breach')
i = 0
while (f := S('map') + i * beat) < TL['total'] - 8:
    if not quiet(f) and not low(f):
        b6 = i % 12
        if b6 in (0, 3, 5, 6, 9): put(mus, thud(74 if b6 in (0, 6) else 118, 12, .4), f, .36 if b6 in (0, 6) else .17, .15)
        if b6 in (2, 8, 11): put(mus, pick(1), f, .1, -.3)
        put(mus, pluck(sc(bars[(i // 6) % 4][i % 6] + 12), 1.2, .45), f + R.uniform(-.2, .2), .22 if i % 6 == 0 else .13, .35 * np.sin(i))
        if i % 6 == 0: put(mus, pluck(sc(bars[(i // 6) % 4][0]), 2.2, .3), f, .3)
    i += 1
drone = sum(a * np.sin(2 * np.pi * E3 * m * t + .004 * m * np.sin(t * 5)) for m, a in [(1, 1), (2, .5), (3, .34), (4, .14), (5, .1), (1.5, .3)])
p = lambda k, d=0: S(k) + d
mus[:n] += (drone * .042 * np.interp(fr, [0, 8, p('map'), p('map', 8), p('fire', -6), p('fire', 10), p('fleet'), p('fleet', 10), hb - 2, hb + 1, p('after'), p('after', 16), p('sand', -4), p('sand', 14), TL['total'] - 20, TL['total']], [.4, 1, 1, .35, .35, 1, 1, .7, .9, 0, 0, .9, .9, .3, .3, 0]))[:, None]
for i, s in enumerate((0, 4, 7, 12)): put(mus, pluck(sc(s + 12), 2.6, .5), cue('end', 'anymore') + 4 + i * 5, .3, (i - 1.5) * .2)

# duck under the voice, a little room, soft limit
talk = np.zeros(n)
for v in TL['voice']:
    for w in v['words']: talk[int((w['s'] - 2) / 30 * SR):int((w['e'] + 5) / 30 * SR)] = 1
K = int(SR * .12); talk = np.convolve(talk, np.ones(K) / K, 'same')
ir = R.normal(size=(int(SR * .5), 2)) * np.exp(-T(.5) * 11)[:, None]
mix = fx[:n] * (1 - .45 * talk)[:, None] + hit[:n] * (1 - .35 * talk)[:, None] + mus[:n] * (1 - .35 * talk)[:, None]
N = n + len(ir); mix = mix + np.stack([np.fft.irfft(np.fft.rfft(mix[:, c], N) * np.fft.rfft(ir[:, c], N), N)[:n] for c in (0, 1)], 1) * .02
out = np.tanh(mix * 1.15) * .64; out[:200] *= np.linspace(0, 1, 200)[:, None]; out[-2400:] *= np.linspace(1, 0, 2400)[:, None]
w = wave.open('public/short2-sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
db = lambda x: round(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), 1)
for k, s in SC.items(): a, b = int(s['start'] / 30 * SR), int((s['start'] + s['dur']) / 30 * SR); print(k, db(out[a:b]), end='  ')
