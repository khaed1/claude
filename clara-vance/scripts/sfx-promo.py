"""Soundtrack for the promo. A calm drum under the stories. It stops when the stadium falls, the low tone and the lyre carry over the boards into the last scene. All synthesised."""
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
C, I, M, O, A, T0 = (S(k) for k in ('claw', 'island', 'monster', 'circle', 'arena', 'table'))
# 1 the claw: load on the beam, chain, water running off; the letters break the surface; release; the ship lands; the wave
li, wa = cue('claw', 'lifted'), cue('claw', 'warships'); go = wa + 6; HIT = go + 15.4
put(hit, thud(44, 3.0, 1.6), 0, 1.0); put(fx, creak(1.5, 24, 34), 1, 1.2, -.2); chain(2, li, 14, .07); bed(1800, 6000, .016, [0, 4, li, go, go + 4], [.4, 1, 1, .6, 0]); splash(li - 6, .45, 0, False); letters(li - 4, 6, 2.4, .26, 2)
put(hit, pick(3), go, .8, -.3); chain(go, HIT, 18, .09); splash(HIT, 1.05); put(fx, whoosh(2.4, 150, 2400), I - 34, .7)
bed(200, 1500, .02, [0, HIT, I - 32, I - 8, I + 4, I + 34, M - 20, M + 4], [.7, 1, 1.2, 4, 4, 1.2, .9, 0], .4)
# 2 the island: stones, two letters go down, planks run across, sand
be, la = cue('island', 'became'), cue('island', 'land'); letters(I + 18, 6, 2.4, .2, 2)
for i, f in enumerate(np.linspace(be - 24, la + 8, 36)): put(hit, thud(R.uniform(60, 95), 11, .4), f + R.uniform(-.6, .6), R.uniform(.22, .42), R.uniform(-.5, .4)); put(hit, pick(R.choice([2, 3])), f, .16, R.uniform(-.5, .4)); i % 4 == 0 and splash(f, .22, -.2, False)
for f in np.arange(be - 10, la + 24, 2): put(hit, pick(1), f, .13, R.uniform(-.4, .3))
splash(be - 5, .55, -.2, False); put(hit, thud(50, 5, .8), be - 5, .6); put(hit, thud(46, 4, 1.0), la, 1.0); bed(900, 4200, .03, [la - 2, la + 10, la + 26, la + 38], [0, 1, .7, 0])
# snakes: paper drawn over paper
bed(2200, 8000, .075, [M - 28, M - 16, M - 2, M + 14, M + 31], [0, .8, 1, .8, 0], .3); [put(fx, scratch(.26), M - 25 + i * 5.2, .11, (-1) ** i * .5) for i in range(9)]; put(fx, whoosh(1.7, 400, 3600), M - 26, .42)
# 3 the card, the screen goes up, the card turns
mo, may, vi = cue('monster', 'monster'), cue('monster', 'may'), cue('monster', 'victim'); put(hit, pick(2), mo, .6); put(hit, thud(60, 6, .8), mo, .7)
for i in range(12): put(fx, pick(0), may + i * 2.4, .14, .2)
put(fx, whoosh(1.0, 300, 2000), may, .35); put(fx, whoosh(.5, 400, 2600), vi - 13, .35); put(hit, pick(3), vi + 3, .5); put(hit, thud(48, 4.5, 1.1), vi + 3, .7)
# the gold snake
g0 = O - 31; bed(2600, 8500, .06, [g0, g0 + 7, g0 + 22, g0 + 32], [0, 1, .9, 0], .3); put(hit, pick(2), g0 + 23, .4); put(fx, whoosh(1.0, 250, 2600), g0 + 28, .45)
# 4 the army: feet in step, the letters, the ring closes
wk, ci = cue('circle', 'walked'), cue('circle', 'circle')
for i, f in enumerate(np.arange(O - 4, A - 20, 8.0)):
    for _ in range(5): put(hit, pick(R.choice([0, 1])), f + R.uniform(-.5, .9), .11, R.uniform(-.5, .5))
letters(wk + 2, 6, 1.1, .24, 1); letters(cue('circle', 'into') + 2, 5, 1.1, .2, 1); letters(ci + 1, 6, 1.2, .3, 2); bed(500, 2600, .03, [O, ci, A - 6, A + 16], [.1, .8, 1.1, 0], .5); put(fx, whoosh(1.6, 180, 2600), A - 25, .65)
# 5 the stadium: wood only
st, fe = cue('stadium', 'stadium'), cue('stadium', 'fell'); F0 = fe - 1; put(fx, creak(1.0, 40, 26), F0 - 22, .7, -.2); put(hit, pick(3), F0, .9); put(hit, thud(46, 3.5, 1.3), F0 + 1, 1.0)
E = np.array(SIM['energy']); L = T0 - F0 + 20; en = np.interp((np.arange(0, L) * 1.12), np.arange(len(E)), np.convolve(E, np.ones(5) / 5, 'same') / E.max()); en *= np.interp(np.arange(L), [0, T0 - 40 - F0, T0 - F0], [1, .8, 0])
for i, e in enumerate(en):
    for _ in range(R.poisson(.1 * (e > 0) + 6 * e)): put(hit, pick(R.choice([0, 1, 2, 3], p=[.2, .3, .3, .2])), F0 + i + R.uniform(0, 1), R.uniform(.12, .4), R.uniform(-.7, .7))
r = band(R.normal(size=n), 30, 120); hit[:n] += (r / np.std(r) * .2 * np.interp(fr - F0, np.arange(L), en, left=0, right=0))[:, None]
# 6 the boards slide shut and are lifted off again: wood close to the ear, nothing is cut
for i in range(7): f = T0 - 48 + i * 4.4 + 11; put(hit, thud(74 - i * 4, 7, .6), f, .34 + i * .03, (-1) ** i * .4); put(hit, pick(2), f, .3, (-1) ** i * .4)
for i in range(7): f = T0 + 9 + i * 3.4; put(fx, whoosh(.5, 250, 1500), f, .2, (-1) ** i * .4); put(hit, pick(1), f + 1, .22, (-1) ** i * .4)
bed(120, 700, .02, [T0 - 60, T0 - 20, T0 + 10, T0 + 50], [0, 1, 1, 0], .4); put(hit, thud(38, 1.8, 2.6), T0 - 8, .8)
# 7 the table
TB = cue('table', 'fit') - 4
for i, (dt, g) in enumerate([(0, 1.0), (11, .6), (17, .6), (-19, .35), (26, .75), (35, .95)]): put(fx, whoosh(.55, 300, 2000), TB + dt + 2, .15, 0); put(hit, thud([58, 92, 98, 140, 78, 64][i], 9, .5), TB + dt + 22, .7 * g, [0, -.3, .3, .1, 0, 0][i]); put(hit, pick(2), TB + dt + 22, .4 * g)
ti, an, cw = cue('name', 'tiny'), cue('name', 'ancients'), cue('start', 'claw')
for i in range(4): put(hit, pick(1), ti - 34 + 8 * (i + 1), .3, -.4 + i * .13)
letters(ti - 1, 4, 2.6, .45, 2, .2); letters(an - 3, 8, 2, .45, 2, .45); put(hit, thud(58, 5, 1), ti + 7, .4); put(hit, thud(44, 3.4, 1.5), an + 11, .9)
chain(cw - 16, cw + 10, 16, .09); put(hit, pick(3), cw + 16, .55); put(hit, clink(), cw + 16, .4); put(fx, creak(1.2, 30, 44), cw + 17, .8); chain(cw + 19, tot - 8, 11, .06)
# music: the drum walks, it does not run. The gap goes from 18 frames to 12
E2 = 41.2; sc = lambda s: E2 * 2 ** (s / 12); f, i = 8., 0; seq = [24, 27, 31, 27, 34, 31, 27, 26]
while f < F0 - 4:
    q = f / F0; put(mus, thud(62 if i % 2 == 0 else 88, 7, .6), f, (.36 if i % 2 == 0 else .2) * (.8 + .5 * q)); put(mus, pluck(sc(seq[i % 8] + (0 if f < M else 3 if f < O else 5)), 1.8, .4), f, .16 + .06 * q, .25 * (-1) ** i); f += 18 - 6 * q; i += 1
riser(M + 60, O, .22); riser(O + 60, A + 4, .4); [put(mus, thud(40, 2.6, 1.6), x, .6) for x in (I, M, O, A)]
dr = sum(a * np.sin(2 * np.pi * E2 * 2 * m * t + .004 * m * np.sin(t * 5)) for m, a in [(1, 1), (2, .5), (3, .3), (1.5, .25)])
mus[:n] += (dr * .055 * np.interp(fr, [0, 10, I, M, O, A, F0 - 4, F0 + 30, T0 - 50, T0, T0 + 50, an, an + 14, tot - 24, tot], [.4, .9, .9, 1, 1.1, 1.2, 1.2, .7, .9, 1.25, 1.2, 1.1, 1.2, .8, 0]))[:, None]
for k, s in enumerate((24, 31, 36, 31, 24, 31, 34, 36, 34, 31, 36, 39, 38, 36, 38)): put(mus, pluck(sc(s), 2.6, .45), T0 - 44 + k * 15.5, .30 * min(1, .3 + k * .14), .25 * (-1) ** k)
for s in (24, 31, 36, 40): put(mus, pluck(sc(s), 3.0, .4), an + 11 + (s - 24) * .25, .30, (s - 32) * .03)
for k, s in enumerate((31, 36, 40, 43, 40, 36)): put(mus, pluck(sc(s), 2.4, .4), an + 32 + k * 13, .2, .2 * (-1) ** k)
talk = np.zeros(n)
for v in TL['voice']:
    for w in v['words']: talk[int((w['s'] - 2) / 30 * SR):int((w['e'] + 5) / 30 * SR)] = 1
K = int(SR * .4); talk = np.convolve(talk, np.ones(K) / K, 'same'); mix = (fx[:n] + hit[:n] + mus[:n]) * (1 - .4 * talk)[:, None]
out = np.tanh(mix * 1.3) * .6; out[:120] *= np.linspace(0, 1, 120)[:, None]; out[-24000:] *= np.linspace(1, 0, 24000)[:, None]
w = wave.open('public/promo-sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
db = lambda x: round(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), 1)
for k, s in SC.items(): x, y = int(s['start'] / 30 * SR), int((s['start'] + s['dur']) / 30 * SR); print(k, db(out[x:y]), end='  ')
print()
