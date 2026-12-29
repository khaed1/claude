"""Soundtrack for short 3 (Medusa): paper, a lyre, a small drum. Everything is synthesised, no samples."""
src = open('scripts/sfx.py').read().split('# scene changes')[0].replace('src/timeline.json', 'src/timeline3.json'); exec(src)
END = lambda k: S(k) + SC[k]['dur']; t = np.arange(n) / SR; fr = t * 30; tot = TL['total']
def rustle(sec=.3): return band(noise(sec), 1500, 8000) * np.abs(np.sin(np.linspace(0, 9, int(SR * sec)))) * np.sin(np.linspace(0, np.pi, int(SR * sec)))
def hiss(sec=.7): q = T(sec); return band(noise(sec), 4200, 10500) * np.minimum(1, q * 14) * np.exp(-q * 3.6)
def drip(): q = T(.12); f = R.uniform(900, 1500); return np.sin(2 * np.pi * (f * q + 900 * q * q)) * np.exp(-q * 38)
def bed(lo, hi, g, ks, vs, wob=0):
    m = band(R.normal(size=n), lo, hi); fx[:n] += (m / np.std(m) * g * np.interp(fr, ks, vs) * (1 + wob * np.sin(t * 1.3)))[:, None]
bed(100, 900, .005, [0, tot], [1, 1])
def hiss_all(a, b, g, step=7):
    for f in np.arange(a, b, step): put(fx, hiss(R.uniform(.4, .8)), f + R.uniform(0, 4), g, R.uniform(-.8, .8))
# scene changes: curtain rings or a sheet of card
for k, s in SC.items():
    if not s['tail']: continue
    f = END(k); put(fx, whoosh(.42, 300, 3800), f - 1, .34); put(fx, rustle(.4), f, .26)
    if k in ('hair', 'stone', 'hesiod'): [put(fx, clink(), f + i * 1.3, .03, (-1) ** i * .5) for i in range(6)]; put(hit, thud(80, 14, .3), f + 5, .35)
    else: put(hit, thud(95, 18, .3), f + 8, .3)
# 1 shadow puppet, screen rolls up
put(hit, thud(46, 3.4, 1.6), 1, .9); hiss_all(2, 50, .12); b = cue('hook', 'but'); put(fx, rustle(.6), b - 6, .28, .4); put(fx, creak(.8, 60, 70), b + 4, .8); put(fx, whoosh(.9, 250, 2600), b + 4, .3); put(hit, pick(2), b + 32, .35)
# 2 combing, suitors hop in, gifts
for i in range(5): put(fx, scratch(.7) * .7, S('hair') + i * 46 + 6, .075, .3)
for i in range(3):
    a = cue('hair', 'famous') - 26 + i * 9
    for j in range(3): put(hit, pick(1), a + 8 + j * 8, .26, (-.5, -.3, .5)[i])
    put(fx, [clink(), thud(240, 20, .2), rustle(.2)][i], a + 34, [.12, .25, .25][i], (-.5, -.3, .5)[i])
# 3 the wave, the lamp
se, at = cue('temple', 'sea'), cue('temple', 'attacked'); bed(60, 900, .10, [S('temple'), se - 12, at + 8, at + 24, END('temple') + 20], [0, .15, 1, .6, 0], .2); bed(900, 5200, .035, [se - 8, at + 6, at + 20, END('temple') + 10], [0, 1, .5, 0])
put(hit, thud(38, 2.6, 2.0), at + 6, 1.3); put(fx, creak(.6, 70, 50), at + 2, .7, .3); put(fx, whoosh(.5, 1500, 6500), at + 8, .35, .3); [put(fx, clink(), at + 4 + i * 9, .05 / (1 + i * .5), .3) for i in range(4)]
# 4 dripping, rod turns, shield
for f in range(S('turn') + 4, END('turn'), 9): put(fx, drip(), f + R.uniform(-3, 3), R.uniform(.05, .13), R.uniform(-.8, .8))
put(fx, creak(.75, 45, 45), cue('turn', 'turned') - 5, 1.3); put(fx, rustle(.5), cue('turn', 'turned'), .25); sh = cue('turn', 'eyes') + 4; put(fx, whoosh(.5, 250, 2200), sh - 13, .3); put(hit, thud(150, 5, 1.0), sh, .5); put(hit, clink(), sh, .2)
# 5 hair becomes snakes (as in the approved look test)
touch = cue('snakes', 'that') + 2; put(fx, creak(.8, 40, 45), S('snakes') + 2, .5, -.5); put(fx, whoosh(.55, 300, 2500), cue('snakes', 'punished') - 2, .3, -.4); put(fx, whoosh(.5, 300, 3200), touch - 16, .42, -.2); put(hit, thud(58, 5, 1.1), touch, .95); put(hit, clink(), touch, .22)
for i in range(9): s = touch + 6 + abs(i - 4) * 6.5; p = (i - 4) / 5; put(fx, rustle(.75), s, .26, p); put(fx, hiss(), s + 31, .15, p); put(hit, pick(0), s + 30, .2, p)
put(fx, rustle(.35), touch + 22, .16, -.1); put(hit, pick(1), touch + 56, .2, -.1)
# 6 stone creeps up, one after the other
hiss_all(S('stone'), END('stone'), .05, 11); tu = cue('stone', 'turned')
for i in range(4):
    f = tu - 8 + i * 8; p = (-.5, -.2, .5, .1)[i]; put(fx, scratch(.8) * 1.2, f, .2, p); put(fx, band(noise(.9), 60, 500) * np.sin(np.linspace(0, np.pi, int(SR * .9))), f, .5, p); put(hit, thud(62, 8, .7), f + 24, .7, p); put(hit, pick(3), f + 24, .4, p)
# 7 Perseus: soft steps, the shield, the blow
s0 = S('sleep')
for i in range(4): put(hit, pick(0), s0 + 8 + i * 13, .22, -.4); put(fx, rustle(.15), s0 + 8 + i * 13, .1, -.4)
for i in range(3): put(fx, band(noise(1.3), 250, 1100) * np.sin(np.linspace(0, np.pi, int(SR * 1.3))) ** 2, s0 + 6 + i * 48, .1, .4)
q = T(2.4); put(hit, sum(a * np.sin(2 * np.pi * f * q) for f, a in [(392, 1), (587, .6), (930, .3)]) * np.minimum(1, q * 3) * np.exp(-q * 1.6), S('shield') + 6, .13)
ct = cue('perseus', 'cut'); put(fx, whoosh(.32, 500, 6000), ct - 3, .7); put(hit, thud(42, 3, 1.8), ct + 4, 1.3); put(hit, pick(3), ct + 4, .5); put(fx, whoosh(.5, 1500, 6000), ct + 5, .25)
# 8 red paper opens, wings
ro, pe = cue('pegasus', 'rose'), cue('pegasus', 'pegasus')
for i in range(15): put(fx, rustle(.35), S('pegasus') + i * 1.6, .15, (i - 7) / 9)
for i in range(18): put(fx, rustle(.25), ro + 12 + i * 1.6, .16, R.uniform(-.6, .3)); put(hit, pick(0), ro + 13 + i * 1.6, .09)
put(fx, whoosh(.9, 200, 2600), ro - 6, .4); [put(fx, whoosh(.45, 120, 900), pe + 2 + i * 26, .5, -.2) for i in range(3)]; put(hit, thud(60, 6, .9), pe, .6)
# 9 Minerva's breastplate
hiss_all(cue('chest', 'still'), END('chest'), .09, 6); [put(fx, clink(), cue('chest', 'snakes') + i * 5, .04, R.uniform(-.4, .4)) for i in range(4)]
# 10 the temple folds flat, flowers, spear dropped
sv = cue('hesiod', 'seven'); stamp(sv); te, pu = cue('hesiod', 'temple'), cue('hesiod', 'punishment'); put(fx, whoosh(.55, 150, 1800), te - 2, .5); put(hit, thud(54, 5, 1.1), te + 13, 1.0); put(fx, rustle(.4), te + 13, .4)
for i in range(24): put(hit, pick(0), te + 8 + i * 1.1, .07, R.uniform(-.7, .7))
put(hit, pick(3), pu + 16, .5, .3); put(hit, pick(2), pu + 20, .25, .3)
bed(2500, 6500, .0035, [S('hesiod'), S('hesiod') + 20, END('hesiod') - 6, END('hesiod') + 6], [0, 1, 1, 0], .5)
for _ in range(16): q = T(.09); f = R.uniform(2600, 3900); put(fx, np.sin(2 * np.pi * (f * q + 6000 * q * q)) * np.sin(np.linspace(0, np.pi, len(q))), R.uniform(S('hesiod') + 10, END('hesiod') - 10), .03, R.uniform(-.8, .8))
# 11 three shadows
who = cue('end', 'who'); hiss_all(S('end'), tot - 10, .09, 8); put(hit, thud(44, 3, 1.7), who + 14, 1.0); put(hit, thud(40, 3, 1.7), who + 22, 1.0); put(fx, rustle(.5), who, .25, -.5); put(fx, rustle(.5), who + 6, .25, .5)

# music: lyre in E, minor-second colour for the punishment, a bright mode for Hesiod
E3 = 82.41; sc = lambda s: E3 * 2 ** (s / 12); step = 13
dark, calm, bright = [0, 1, 7, 5, 4, 1], [0, 7, 12, 11, 7, 4], [0, 4, 7, 9, 12, 7]
mode = lambda f: None if at - 4 < f < S('turn') or tu - 8 < f < s0 or ct - 8 < f < S('pegasus') or f > who - 4 else calm if S('hook') + b < f < se - 8 else bright if S('hesiod') + 4 < f < END('hesiod') or ro + 6 < f < END('pegasus') else dark
for i in range(int(tot / step)):
    f = 4 + i * step; m = mode(f)
    if m: put(mus, pluck(sc(m[i % 6] + 12), 2.0, .45), f, .22 if i % 3 == 0 else .15, .3 * np.sin(i)); (i % 6 == 0) and put(mus, pluck(sc(m[0]), 2.4, .3), f, .3)
    if m is dark and i % 2 == 0 and f > S('turn'): put(mus, thud(72, 11, .4), f, .24, .1)
dr = sum(a * np.sin(2 * np.pi * E3 * m * t + .004 * m * np.sin(t * 5)) for m, a in [(1, 1), (2, .45), (3, .3), (1.06, .25)])
p = lambda k, d=0: S(k) + d
ks = [0, 8, b, b + 16, se, at, p('turn', -4), p('turn', 10), touch - 8, touch, p('stone'), tu, s0, ct - 2, ct + 3, p('pegasus'), ro + 10, p('chest'), p('chest', 20), p('hesiod', 4), p('end', -6), p('end', 6), tot - 14, tot]; vs = [.5, 1, .8, .25, .3, 1.1, .7, .4, .4, 1, .8, 1.1, .5, 1, 0, .2, .2, .3, .7, 0, 0, .9, 1, 0]
assert ks == sorted(ks), ks
mus[:n] += (dr * .05 * np.interp(fr, ks, vs))[:, None]
talk = np.zeros(n)
for v in TL['voice']:
    for w in v['words']: talk[int((w['s'] - 2) / 30 * SR):int((w['e'] + 5) / 30 * SR)] = 1
K = int(SR * .12); talk = np.convolve(talk, np.ones(K) / K, 'same'); ir = R.normal(size=(int(SR * .5), 2)) * np.exp(-T(.5) * 11)[:, None]
mix = fx[:n] * (1 - .45 * talk)[:, None] + hit[:n] * (1 - .35 * talk)[:, None] + mus[:n] * (1 - .35 * talk)[:, None]
N = n + len(ir); mix = mix + np.stack([np.fft.irfft(np.fft.rfft(mix[:, c], N) * np.fft.rfft(ir[:, c], N), N)[:n] for c in (0, 1)], 1) * .02
out = np.tanh(mix * 1.5) * .62; out[:200] *= np.linspace(0, 1, 200)[:, None]; out[-2400:] *= np.linspace(1, 0, 2400)[:, None]
w = wave.open('public/short3-sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
db = lambda x: round(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), 1)
for k, s in SC.items(): x, y = int(s['start'] / 30 * SR), int((s['start'] + s['dur']) / 30 * SR); print(k, db(out[x:y]), end='  ')
