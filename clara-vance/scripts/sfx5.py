"""Soundtrack for short 5 (the claw): sea, wood under load, chain, a low drum. Everything is synthesised, no samples."""
src = open('scripts/sfx.py').read().split('# scene changes')[0].replace('src/timeline.json', 'src/timeline5.json'); exec(src)
END = lambda k: S(k) + SC[k]['dur']; t = np.arange(n) / SR; fr = t * 30; tot = TL['total']
def bed(lo, hi, g, ks, vs, wob=0):
    m = band(R.normal(size=n), lo, hi); fx[:n] += (m / np.std(m) * g * np.interp(fr, ks, vs) * (1 + wob * np.sin(t * 1.7)))[:, None]
def chain(a, b, cnt, g):
    for f in np.linspace(a, b, cnt): put(fx, clink(), f + R.uniform(-.8, .8), g * R.uniform(.5, 1), R.uniform(-.2, .5))
def oars(a, b, g=.2, step=9):
    for i, f in enumerate(np.arange(a, b, step)): put(hit, pick(2), f, g * R.uniform(.7, 1), .3); put(fx, whoosh(.25, 300, 2200), f + 2, g * .35, .3)
def splash(f, g=1, pan=.1, big=True):
    if big: put(hit, thud(42, 2.6, 1.8), f, 1.4 * g, pan); put(hit, pick(3), f, .6 * g, pan)
    sp = band(R.normal(size=int(SR * 2.2)), 300, 5200); put(fx, sp / np.std(sp) * np.exp(-np.arange(len(sp)) / SR * 2.6) * np.minimum(1, np.arange(len(sp)) / SR * 40), f, .2 * g, pan)
    for _ in range(int(24 * g)): put(fx, pick(R.choice([0, 1])), f + 4 + R.uniform(0, 34), .09 * g, R.uniform(-.3, .8))
sea = [0, END('hook'), S('city') + 60, S('old'), S('old') + 6, END('old'), S('stones') + 6, END('rope'), S('fall') + 50, S('end'), tot - 10, tot]
bed(250, 1400, .016, sea, [1, .9, 1, 1, .4, .4, 1, 1, .15, .5, .5, 0], .5); bed(60, 260, .02, sea, [1, 1, 1, 1, .4, .4, 1, 1, .2, .5, .5, 0], .3)
f = END('hook'); put(fx, whoosh(.55, 200, 3000), f - 1, .5); f = END('fall'); put(fx, whoosh(.4, 300, 3800), f - 1, .32); [put(hit, pick(3), f + 1.4 + i * .5, .34, (-1) ** i * .5) for i in range(6)]
# 1 the hand over the wall
wl, li, no = cue('hook', 'wall'), cue('hook', 'lifted'), cue('hook', 'nose'); put(hit, thud(44, 3.2, 1.6), 1, .9); put(fx, creak(1.4, 26, 26), 2, 1.1); put(hit, thud(70, 8, .5), wl - 7, .35, -.2); chain(29, wl, 14, .06); put(hit, thud(150, 12, .4), wl + 2, .7, .2); put(hit, clink(), wl + 2, .3); put(fx, creak(1.7, 20, 34), li - 3, 1.2); bed(1800, 6000, .014, [li + 4, li + 18, END('hook') - 4, END('hook') + 4], [0, 1, 1, 0], .2)
# 2 the city, sixty ships
stamp(cue('city', 'syracuse') + 2); stamp(cue('city', '213')); oars(cue('city', 'rome') - 30, END('city'), .2)
# 3 the ladder goes up
oars(S('ladder'), cue('ladder', 'wall') + 8, .22); put(fx, creak(1.4, 30, 30), S('ladder') + 12, 1.0); put(hit, thud(120, 10, .4), cue('ladder', 'wall') + 22, .4, -.3)
# 4 the doll's house
put(fx, creak(.8, 40, 40), S('old'), .9, .3); put(hit, thud(90, 12, .4), S('old') + 23, .55, .5); put(hit, pick(1), cue('old', 'archimedes') - 6, .3)
# 5 stones, then bolts
st = S('stones'); h1 = cue('stones', 'hit')
for a in (6, h1 - st - 26, h1 - st - 10, 40): put(hit, thud(75, 9, .5), st + a, .5, -.6); put(fx, whoosh(.8, 200, 1200), st + a + 2, .28)
splash(st + 32, .5, -.1, False); splash(st + 68, .5, -.2, False); splash(h1 + 17, .5, .3, False); put(hit, thud(48, 4, 1.2), h1 + 1, 1.2, .1); [put(hit, pick(R.choice([1, 2, 3])), h1 + 1 + R.uniform(0, 14), R.uniform(.15, .5), R.uniform(-.3, .5)) for _ in range(22)]
ar = cue('stones', 'arrows') + 4
for i in range(48): f = ar + R.uniform(0, 48); f < END('stones') - 3 and (put(fx, whoosh(.13, 1500, 6500), f, .2, R.uniform(-.6, .4)), put(hit, pick(1), f + 7, .14, R.uniform(-.1, .6)))
# 6 the beam turns, the chain runs
be, ou, ch, cw = (cue('claw', w) for w in ('beam', 'out', 'chain', 'claw')); put(fx, creak(.9, 28, 22), S('claw') + 2, 1.0, -.3); put(fx, creak(1.6, 22, 24), be - 4, 1.2, -.3); put(hit, thud(70, 8, .5), ch + 9, .5, -.2); chain(ch - 2, cw - 6, 26, .09); put(hit, clink(), cw - 5, .3, .2); oars(ch, END('claw'), .18)
# 7, 8 grab, lift, drop
G0, T0 = S('grab'), S('tail'); fr1, wt = cue('grab', 'front'), cue('grab', 'weight'); ta, go = cue('tail', 'tail'), cue('tail', 'go') + 2; HIT = go + 16.5
chain(G0 + 2, fr1 - 5, 12, .06); put(hit, thud(150, 12, .4), fr1 - 1, .7, .3); put(hit, clink(), fr1 - 1, .3, .3); put(hit, pick(3), wt - 3, .6, -.5); put(hit, thud(60, 5, .9), wt, .9, -.4); chain(wt, wt + 22, 9, .05)
put(fx, creak(1.7, 20, 30), wt + 2, 1.2, -.1); put(fx, creak(1.2, 30, 46), T0 + 4, 1.1, .1); put(hit, thud(58, 8, .6), ta - 3, .7, -.4); put(fx, creak(.7, 50, 44), ta + 2, .7, .2); bed(1800, 6000, .014, [wt + 6, wt + 20, ta + 6, go, go + 4], [0, 1, 1, .5, 0], .2)
put(hit, pick(3), go, .7, -.4); chain(go, HIT + 2, 22, .09); put(fx, whoosh(.6, 200, 1600), go + 2, .5, .2); splash(HIT)
# 9 rolling over, filling
ov, mo = cue('sink', 'over'), cue('sink', 'most'); put(fx, creak(.8, 34, -14), S('sink'), .9, -.2); splash(ov - 8, .6, -.2); splash(ov + 4, .6, .1); bed(90, 420, .05, [mo - 10, mo + 10, END('sink') - 6, END('sink') + 6], [0, 1, .8, 0], .8)
for i in range(30): put(fx, pick(0), mo + R.uniform(-4, 60), .1, R.uniform(-.4, .7))
# 10 only a rope
saw, th = cue('rope', 'saw'), cue('rope', 'they'); put(fx, scratch(.7), saw - 12, .1, -.3); put(hit, pick(1), cue('rope', 'rope') + 4, .4, -.2); oars(th - 6, END('rope'), .34, 4.6)
# 11 waiting, fire, a stick on the ground
inn, fe, so, ki = (cue('fall', w) for w in ('in', 'fell', 'soldier', 'killed')); stamp(cue('fall', '212') + 2); bed(300, 2400, .02, [inn, fe - 10, ki - 2, ki + 8], [0, 1, .7, 0], .9); put(hit, thud(40, 3, 1.8), fe, .9)
for f in np.arange(fe - 50, so, 3.1): put(fx, pick(R.choice([0, 1])), f + R.uniform(0, 2), .09, .4)
for i in range(7): put(hit, thud(95, 18, .2), so - 26 + i * 6.6, .36, .1)
[put(fx, scratch(.3), so - 30 + i * 13, .09, -.1) for i in range(3)]; put(hit, thud(38, 2.4, 2.2), ki, 1.1); put(hit, pick(1), ki + 7, .6); put(hit, pick(0), ki + 10, .35)
# 12 the empty chain
chain(S('end') + 10, END('end') - 30, 9, .025); put(fx, creak(.8, 36, 10), S('end') + 14, .35, .2)
# music: drum and plucked notes in E, quiet inside the wall, gone when the rope is cut
E2 = 41.2; sc = lambda s: E2 * 2 ** (s / 12); seq = [24, 31, 27, 34, 24, 31, 32, 30]; i = 0
while (f := S('city') + i * 11.5) < END('rope') - 6:
    q = .5 if S('old') <= f < END('old') else 0 if go - 4 < f < mo else 1
    put(mus, thud(64 if i % 4 == 0 else 92, 9, .5), f, (.48 if i % 4 == 0 else .23) * q)
    if i % 2 == 0: put(mus, pluck(sc(seq[(i // 2) % 8]), 1.6, .4), f, .24 * q, .2)
    i += 1
for i, s in enumerate((36, 34, 31, 27, 24)): put(mus, pluck(sc(s), 2.6, .35), S('fall') + 6 + i * 22, .2, -.2)
for i, s in enumerate((24, 31, 34, 31, 27, 24, 31)): put(mus, pluck(sc(s), 2.4, .45), S('end') + 4 + i * 20, .24, .25 * (-1) ** i)
dr = sum(a * np.sin(2 * np.pi * E2 * 2 * m * t + .004 * m * np.sin(t * 5)) for m, a in [(1, 1), (2, .5), (3, .3), (1.5, .25)])
ks = [0, 10, li, no, S('city'), S('old'), S('stones'), S('claw'), wt, ta, go - 2, go + 3, HIT, S('sink'), S('rope'), th, END('rope'), inn, fe, ki - 2, ki + 6, S('end'), S('end') + 20, tot - 16, tot]; vs = [.5, .9, 1.1, 1.3, .5, .4, .8, .8, .9, 1.3, 1.3, .1, .8, .7, .4, 1, .4, .6, 1.1, 1.2, .1, .2, .7, .9, 0]
assert ks == sorted(ks), ks
mus[:n] += (dr * .05 * np.interp(fr, ks, vs))[:, None]
talk = np.zeros(n)
for v in TL['voice']:
    for w in v['words']: talk[int((w['s'] - 2) / 30 * SR):int((w['e'] + 5) / 30 * SR)] = 1
K = int(SR * .12); talk = np.convolve(talk, np.ones(K) / K, 'same'); mix = (fx[:n] + hit[:n] + mus[:n]) * (1 - .42 * talk)[:, None]
out = np.tanh(mix * 1.35) * .6; out[:200] *= np.linspace(0, 1, 200)[:, None]; out[-2400:] *= np.linspace(1, 0, 2400)[:, None]
w = wave.open('public/short5-sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
db = lambda x: round(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), 1)
for k, s in SC.items(): x, y = int(s['start'] / 30 * SR), int((s['start'] + s['dur']) / 30 * SR); print(k, db(out[x:y]), end='  ')
