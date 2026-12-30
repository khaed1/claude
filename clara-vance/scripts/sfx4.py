"""Soundtrack for short 4 (Cannae): wooden feet, shields, wind, a low war drum. Everything is synthesised, no samples."""
src = open('scripts/sfx.py').read().split('# scene changes')[0].replace('src/timeline.json', 'src/timeline4.json'); exec(src)
END = lambda k: S(k) + SC[k]['dur']; t = np.arange(n) / SR; fr = t * 30; tot = TL['total']
def bed(lo, hi, g, ks, vs, wob=0):
    m = band(R.normal(size=n), lo, hi); fx[:n] += (m / np.std(m) * g * np.interp(fr, ks, vs) * (1 + wob * np.sin(t * 2.1)))[:, None]
def march(a, b, k0, k1, step=2.9, m=7):
    for f in np.arange(a, b, step):
        for _ in range(m): put(fx, pick(R.choice([0, 0, 1])), f + R.uniform(0, 2.4), .075 * np.interp(f, [a, b], [k0, k1]), R.uniform(-.9, .9))
def clash(a, b, cnt, g=1):
    for _ in range(cnt):
        f = R.uniform(a, b); put(hit, pick(R.choice([1, 2, 3])), f, R.uniform(.05, .18) * g, R.uniform(-.8, .8))
        if R.random() < .35: put(fx, clink(), f + 1, R.uniform(.012, .045) * g, R.uniform(-.8, .8))
bed(90, 800, .005, [0, tot], [1, 1])
for k, s in SC.items():
    if s['tail']:
        f = END(k); put(fx, whoosh(.4, 300, 3800), f - 1, .32); put(hit, thud(85, 15, .3), f + 6, .35)
        if k == 'hook': [put(hit, pick(3), f + 1.4 + i * .5, .34, (-1) ** i * .5) for i in range(6)]
# 1 the army, one tap, everybody falls
put(hit, thud(44, 3.2, 1.6), 1, .8); march(2, cue('hook', 'most') - 6, .7, .9); dd = cue('hook', 'dead'); put(hit, pick(1), dd - 15, .7, .1)
for i in range(300): u = R.random() ** .75; put(hit, pick(R.choice([1, 1, 2, 3])), dd - 13 + u * 36, R.uniform(.05, .17), R.uniform(-.9, .9))
put(hit, thud(40, 3, 1.8), dd + 18, .9)
# 2 the numbers
stamp(cue('cannae', 'cannae')); [put(hit, pick(2), cue('cannae', w) + d, .45, .1) for w, d in (('hannibal', -2), ('fifty', 0))]; put(fx, whoosh(.9, 200, 1500), cue('cannae', 'hannibal') - 16, .22)
# 3 places, 4 the bow
march(S('trap') + 4, END('trap') - 10, .7, .8, 3.2, 5); be = cue('bend', 'bends'); march(be, END('bend') - 22, .6, .6, 3.2, 5); put(fx, creak(1.7, 24, 26), be, 1.1); put(fx, creak(.8, 40, 40), be + 44, .7)
# 5, 6 charge, impact, the bow snaps back
go, du, fa, hitf = cue('charge', 'charge'), cue('charge', 'dust'), cue('fall', 'falls') - 8, S('fall') + 2
march(go - 4, hitf, .3, 1); march(hitf, END('fall'), .9, .7); bed(60, 420, .05, [go - 4, go + 30, hitf, hitf + 40, END('fall'), S('pocket') + 60, S('close'), END('close'), END('circle') - 6, END('circle') + 4], [0, .7, 1, .8, .6, .25, .4, .9, .5, 0]); bed(300, 1700, .035, [du - 14, du + 14, hitf, hitf + 50], [0, 1, .7, .15], .5)
put(hit, thud(44, 3, 1.8), hitf, 1.3); put(hit, pick(3), hitf, .7); clash(hitf, END('fall'), 150); put(fx, creak(1.6, 34, 22), fa, 1.0); put(fx, whoosh(1.7, 90, 700), fa, .5)
# 7 pocket: the noise drops, one low note when we see them
clash(S('pocket'), S('pocket') + 80, 45, .6); clash(S('pocket') + 80, END('pocket'), 40, .25); on = cue('pocket', 'on'); put(fx, whoosh(1.9, 100, 900), on - 30, .4); we = cue('pocket', 'wearing'); put(hit, thud(38, 2.4, 2.2), on + 26, .9); [put(fx, clink(), we + 6 + i * 11, .06, .2) for i in range(3)]
# 8 turn in step, then hooves
c0, hs, cs = S('close'), cue('close', 'his'), cue('close', 'closes'); [put(hit, pick(2), c0 + 6 + i * 3.2 + R.uniform(0, 1.2), .3, (-1) ** i * .8) for i in range(5)]; march(c0 + 18, cs + 10, .8, .8, 3, 6)
for i, f in enumerate(np.arange(c0 + 4, cs + 30, 3.1)): put(hit, thud(82, 16, .22), f + (0, .7, 1.5)[i % 3], .42, np.interp(f, [c0, hs, cs + 30], [-.9, .8, 0]))
put(hit, thud(40, 3, 1.8), cs + 32, 1.3); put(hit, pick(3), cs + 32, .7)
# 9 the circle: clashes thin out, a heartbeat
clash(S('circle'), S('circle') + 60, 80, .9); clash(S('circle') + 60, END('circle'), 32, .55)
for i in range(9): f = S('circle') + 6 + i * (15 - i * .6); f < END('circle') and (put(hit, thud(48, 9, .5), f, .8), put(hit, thud(44, 9, .5), f + 5, .5))
# 10 silence, only wind
bed(220, 700, .03, [END('circle') - 2, S('count') + 16, END('count') - 6, END('count') + 8], [0, 1, 1, 0], .6)
for w, k in (('seventy', 0), ('forty', 0)): a = cue('count', w) - 4; [put(fx, pick(0), a + i * 2, .08) for i in range(9)]; put(hit, thud(46, 4, 1.4), a + 22, .55)
# 11 gold on stone
po = cue('rings', 'poured'); put(fx, creak(.4, 40, 60), po - 14, .5, -.3)
for i in range(230): f = po + 10 + R.beta(1.1, 1.3) * 66; put(fx, clink() * np.exp(-np.arange(int(SR * .5)) / SR * R.uniform(0, 14)), f, R.uniform(.012, .06), R.uniform(-.35, .6))
for i in range(5): put(fx, clink(), po + 84 + i * 4 + R.uniform(0, 2), .035 / (1 + i * .3), R.uniform(-.2, .7))
# 12 the road
mr, hw = cue('end', 'march'), cue('end', 'hannibal'); [put(hit, thud(95, 18, .2), mr - 8 + i * 4.4, .34, .3) for i in range(9)]; bed(180, 800, .012, [S('end'), S('end') + 20, tot - 20, tot], [0, 1, 1, 0], .5); put(fx, creak(.35, 60, 40), hw - 6, .4, -.3); put(hit, thud(50, 4, 1.4), cue('end', 'would'), .6)

# music: drum and plucked notes in E; stops for the dead
E2 = 41.2; sc = lambda s: E2 * 2 ** (s / 12); seq = [24, 27, 31, 30, 24, 27, 32, 31]
i = 0
while (f := S('cannae') + i * 11.5) < S('circle'):
    q = .55 if S('pocket') + 60 < f < S('close') else 1
    put(mus, thud(64 if i % 4 == 0 else 92, 9, .5), f, (.5 if i % 4 == 0 else .24) * q)
    if i % 2 == 0: put(mus, pluck(sc(seq[(i // 2) % 8] - (12 if q < 1 else 0)), 1.6, .4), f, .24, .2)
    i += 1
for i, s in enumerate((36, 31, 27, 24)): put(mus, pluck(sc(s), 2.6, .35), S('rings') + 6 + i * 26, .2, -.2)
for i, s in enumerate((24, 31, 32, 31, 27, 24, 31, 30)): put(mus, pluck(sc(s), 2.4, .45), S('end') + 4 + i * 20, .24, .25 * (-1) ** i)
dr = sum(a * np.sin(2 * np.pi * E2 * 2 * m * t + .004 * m * np.sin(t * 5)) for m, a in [(1, 1), (2, .5), (3, .3), (1.5, .25)])
ks = [0, 10, dd - 20, dd + 8, S('cannae'), S('trap'), go, fa, S('pocket'), on + 26, S('close'), cs + 30, S('circle') + 70, END('circle'), S('count') + 6, S('rings'), S('end'), S('end') + 20, tot - 16, tot]; vs = [.6, .9, .9, .2, .5, .6, .8, .9, .6, 1.1, .8, 1.2, 1.1, .5, 0, .1, .2, .7, .9, 0]
assert ks == sorted(ks), ks
mus[:n] += (dr * .05 * np.interp(fr, ks, vs))[:, None]
talk = np.zeros(n)
for v in TL['voice']:
    for w in v['words']: talk[int((w['s'] - 2) / 30 * SR):int((w['e'] + 5) / 30 * SR)] = 1
K = int(SR * .12); talk = np.convolve(talk, np.ones(K) / K, 'same'); ir = R.normal(size=(int(SR * .5), 2)) * np.exp(-T(.5) * 11)[:, None]
mix = (fx[:n] + hit[:n] + mus[:n]) * (1 - .42 * talk)[:, None]
N = n + len(ir); mix = mix + np.stack([np.fft.irfft(np.fft.rfft(mix[:, c], N) * np.fft.rfft(ir[:, c], N), N)[:n] for c in (0, 1)], 1) * .02
out = np.tanh(mix * 1.35) * .6; out[:200] *= np.linspace(0, 1, 200)[:, None]; out[-2400:] *= np.linspace(1, 0, 2400)[:, None]
w = wave.open('public/short4-sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
db = lambda x: round(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), 1)
for k, s in SC.items(): x, y = int(s['start'] / 30 * SR), int((s['start'] + s['dur']) / 30 * SR); print(k, db(out[x:y]), end='  ')
