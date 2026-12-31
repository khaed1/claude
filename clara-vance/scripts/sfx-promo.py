"""Soundtrack for the promo. A drum that gets faster with every story, stops when the stadium falls, then one hit in the dark and a lyre. All synthesised."""
src = open('scripts/sfx.py').read().split('# scene changes')[0].replace('src/timeline.json', 'src/timeline-promo.json'); exec(src)
t = np.arange(n) / SR; fr = t * 30; tot = TL['total']
def bed(lo, hi, g, ks, vs, wob=0):
    assert ks == sorted(ks), ks
    m = band(R.normal(size=n), lo, hi); fx[:n] += (m / np.std(m) * g * np.interp(fr, ks, vs) * (1 + wob * np.sin(t * 1.7)))[:, None]
def chain(a, b, cnt, g):
    for f in np.linspace(a, b, cnt): put(fx, clink(), f + R.uniform(-.8, .8), g * R.uniform(.5, 1), R.uniform(-.3, .3))
def splash(f, g=1, pan=0., big=True):
    if big: put(hit, thud(42, 2.6, 1.8), f, 1.4 * g, pan); put(hit, pick(3), f, .6 * g, pan)
    sp = band(R.normal(size=int(SR * 2.2)), 300, 5200); put(fx, sp / np.std(sp) * np.exp(-np.arange(len(sp)) / SR * 2.6) * np.minimum(1, np.arange(len(sp)) / SR * 40), f, .2 * g, pan)
    for _ in range(int(24 * g)): put(fx, pick(R.choice([0, 1])), f + 4 + R.uniform(0, 34), .09 * g, R.uniform(-.6, .6))
def letters(f, cnt, step, g=.3, k=1, x=.4):
    for i in range(cnt): put(hit, pick(k), f + i * step, g, -x + 2 * x * i / max(1, cnt - 1))
def riser(a, b, g):
    m = int((b - a) / 30 * SR); q = np.linspace(0, 1, m); s = band(R.normal(size=m), 400, 5000); fz = np.sin(2 * np.pi * np.cumsum(60 + 170 * q ** 2) / SR); put(fx, (s / np.std(s) * .10 * q ** 3 + fz * .22 * q ** 2) * np.minimum(1, (1 - q) * 60), a, g)
C, I, M, O, A, D, T0 = (S(k) for k in ('claw', 'island', 'monster', 'circle', 'arena', 'dark', 'table'))
# 1 the claw: load on the beam, chain, water running off; the letters break the surface; release; the ship lands; the wave
li, wa = cue('claw', 'lifted'), cue('claw', 'warships'); go = wa + 6; HIT = go + 12.3
put(hit, thud(44, 3.0, 1.6), 0, 1.0); put(fx, creak(1.5, 24, 34), 1, 1.2, -.2); chain(2, li, 14, .07); bed(1800, 6000, .016, [0, 4, li, go, go + 4], [.4, 1, 1, .6, 0]); splash(li - 6, .45, 0, False); letters(li - 3, 6, 1.6, .28, 2)
put(hit, pick(3), go, .8, -.3); chain(go, HIT, 18, .09); splash(HIT, 1.05); put(fx, whoosh(1.1, 150, 2600), I - 17, .9)
bed(200, 1500, .02, [0, HIT, I - 8, I, I + 14, M - 12, M], [.7, 1, 4.5, 5, 1.2, .9, 0], .4)
# 2 the island: stones, two letters go down, planks run across, sand
be, la = cue('island', 'became'), cue('island', 'land'); letters(I + 6, 6, 1.5, .24, 2)
for i, f in enumerate(np.linspace(I + 18, la - 2, 32)): put(hit, thud(R.uniform(60, 95), 11, .4), f + R.uniform(-.6, .6), R.uniform(.22, .42), R.uniform(-.5, .4)); put(hit, pick(R.choice([2, 3])), f, .16, R.uniform(-.5, .4)); i % 4 == 0 and splash(f, .22, -.2, False)
for f in np.arange(I + 22, la + 4, 1.3): put(hit, pick(1), f, .13, R.uniform(-.4, .3))
splash(be - 4, .55, -.2, False); put(hit, thud(50, 5, .8), be - 4, .6); put(hit, thud(46, 4, 1.0), la, 1.0); bed(900, 4200, .03, [la - 6, la + 4, la + 16, la + 24], [0, 1, .7, 0])
# snakes: paper drawn over paper
bed(2200, 8000, .075, [M - 17, M - 10, M - 2, M + 6, M + 17], [0, .8, 1, .8, 0], .3); [put(fx, scratch(.16), M - 15 + i * 3.1, .13, (-1) ** i * .5) for i in range(9)]; put(fx, whoosh(.8, 500, 4200), M - 14, .5)
# 3 the card, the screen goes up, the card turns
mo, may, vi = cue('monster', 'monster'), cue('monster', 'may'), cue('monster', 'victim'); put(hit, pick(2), mo, .6); put(hit, thud(60, 6, .8), mo, .7)
for i in range(12): put(fx, pick(0), may + i * 1.5, .16, .2)
put(fx, whoosh(.6, 300, 2200), may, .4); put(fx, whoosh(.3, 500, 3000), vi - 9, .4); put(hit, pick(3), vi + 2, .6); put(hit, thud(48, 4.5, 1.1), vi + 2, .8)
# the gold snake
g0 = O - 18; bed(2600, 8500, .06, [g0, g0 + 4, g0 + 13, g0 + 18], [0, 1, .9, 0], .3); put(hit, pick(2), g0 + 14, .5); put(fx, whoosh(.5, 300, 3000), g0 + 16, .5)
# 4 the army: feet in step, the letters, the ring closes
wk, ci = cue('circle', 'walked'), cue('circle', 'circle')
for i, f in enumerate(np.arange(O - 6, A - 6, 6.0)):
    for _ in range(5): put(hit, pick(R.choice([0, 1])), f + R.uniform(-.5, .9), .11, R.uniform(-.5, .5))
letters(wk - 1, 6, .7, .25, 1); letters(cue('circle', 'into') - 2, 5, .7, .22, 1); letters(ci - 4, 6, .7, .34, 2); bed(500, 2600, .03, [O, ci, A - 4, A], [.1, .8, 1.4, .3], .5); put(fx, whoosh(.55, 200, 3400), A - 12, .8)
# 5 the stadium: wood only
st, fe = cue('stadium', 'stadium'), cue('stadium', 'fell'); F0 = fe - 1; put(fx, creak(.6, 40, 26), st + 6, .7, -.2); put(hit, pick(3), F0, .9); put(hit, thud(46, 3.5, 1.3), F0 + 1, 1.0)
E = np.array(SIM['energy']); en = np.interp((np.arange(0, 80) * 1.12), np.arange(len(E)), np.convolve(E, np.ones(5) / 5, 'same') / E.max())
for i, e in enumerate(en):
    if F0 + i > D + 2: break
    for _ in range(R.poisson(.8 + 6 * e)): put(hit, pick(R.choice([0, 1, 2, 3], p=[.2, .3, .3, .2])), F0 + i + R.uniform(0, 1), R.uniform(.12, .42), R.uniform(-.7, .7))
r = band(R.normal(size=n), 30, 120); hit[:n] += (r / np.std(r) * .2 * np.interp(fr - F0, np.arange(80), en, left=0, right=0) * (fr < D))[:, None]
for i in range(7): f = D - 26 + i * 2.6 + 6; put(hit, thud(70 - i * 4, 8, .5), f, .5 + i * .05, (-1) ** i * .4); put(hit, pick(3), f, .5, (-1) ** i * .4)
for b in (fx, hit): b[int((D + 3) / 30 * SR):] = 0                      # silence means silence
# 6 one hit, 7 the lamp and the table
put(hit, thud(36, 1.9, 2.4), D + 10, 1.5); put(hit, pick(3), D + 10, .5)
put(hit, pick(1), T0 + 1, .55, .1); put(hit, pick(0), T0 + 6, .4, .1); put(fx, creak(.5, 60, 40), T0 + 10, .2)
TB = cue('table', 'fit') - 4
for i, (dt, g) in enumerate([(0, 1.0), (9, .6), (14, .6), (-13, .35), (21, .75), (29, .95)]): put(fx, whoosh(.4, 300, 2200), TB + dt + 2, .16, 0); put(hit, thud([58, 92, 98, 140, 78, 64][i], 9, .5), TB + dt + 17, .75 * g, [0, -.3, .3, .1, 0, 0][i]); put(hit, pick(2), TB + dt + 17, .45 * g)
ti, an, cw = cue('name', 'tiny'), cue('name', 'ancients'), cue('start', 'claw')
for i in range(4): put(hit, pick(1), ti - 26 + 6 * (i + 1), .3, -.4 + i * .13)
letters(ti - 1, 4, 2, .5, 2, .2); letters(an - 4, 8, 1.6, .5, 2, .45); put(hit, thud(58, 5, 1), ti + 5, .5); put(hit, thud(44, 3.4, 1.5), an + 8, 1.0)
chain(cw - 12, cw + 7, 14, .10); put(hit, pick(3), cw + 13, .6); put(hit, clink(), cw + 13, .4); put(fx, creak(1.0, 30, 44), cw + 14, .9); chain(cw + 15, tot - 5, 9, .06)
# music: the drum. The gap between beats shrinks from 15 frames to 5
E2 = 41.2; sc = lambda s: E2 * 2 ** (s / 12); f, i = 6., 0; seq = [24, 27, 31, 27, 34, 31, 27, 26]
while f < F0 - 3:
    q = f / F0; put(mus, thud(62 if i % 2 == 0 else 88, 8, .5), f, (.42 if i % 2 == 0 else .24) * (.8 + .6 * q)); put(mus, pluck(sc(seq[i % 8] + (0 if f < M else 3 if f < O else 5)), 1.0, .4), f, .15 + .08 * q, .25 * (-1) ** i); f += 15 - 10 * q; i += 1
riser(M, O, .5); riser(O + 10, A, .8); [put(mus, thud(40, 3, 1.4), x, .8) for x in (I, M + 1, O, A)]
dr = sum(a * np.sin(2 * np.pi * E2 * 2 * m * t + .004 * m * np.sin(t * 5)) for m, a in [(1, 1), (2, .5), (3, .3), (1.5, .25)])
mus[:n] += (dr * .055 * np.interp(fr, [0, 8, I, M, O, A, F0 - 2, F0 + 2, T0 + 8, T0 + 50, an, an + 10, tot - 14, tot], [.4, .9, .9, 1, 1.2, 1.4, 1.4, 0, 0, .5, .7, 1.1, .8, 0]))[:, None]
for k, s in enumerate((24, 31, 34, 36, 34, 31, 36, 39, 38, 36)): put(mus, pluck(sc(s), 2.4, .45), T0 + 14 + k * 15.5, .22, .25 * (-1) ** k)
for s in (24, 31, 36, 40): put(mus, pluck(sc(s), 3.0, .4), an + 8 + (s - 24) * .25, .30, (s - 32) * .03)
for k, s in enumerate((31, 36, 40, 43)): put(mus, pluck(sc(s), 2.4, .4), an + 28 + k * 11, .2, .2 * (-1) ** k)
talk = np.zeros(n)
for v in TL['voice']:
    for w in v['words']: talk[int((w['s'] - 2) / 30 * SR):int((w['e'] + 5) / 30 * SR)] = 1
K = int(SR * .12); talk = np.convolve(talk, np.ones(K) / K, 'same'); mix = (fx[:n] + hit[:n] + mus[:n]) * (1 - .45 * talk)[:, None]
out = np.tanh(mix * 1.3) * .6; out[:120] *= np.linspace(0, 1, 120)[:, None]; out[-4800:] *= np.linspace(1, 0, 4800)[:, None]
w = wave.open('public/promo-sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
db = lambda x: round(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), 1)
for k, s in SC.items(): x, y = int(s['start'] / 30 * SR), int((s['start'] + s['dur']) / 30 * SR); print(k, db(out[x:y]), end='  ')
print()
