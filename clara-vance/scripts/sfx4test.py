"""Sound for the battle-table look test: wooden feet, shields, wind, a low drum."""
import json as J
src = open('scripts/sfx.py').read().split('# scene changes')[0].replace('src/timeline.json', 'src/timeline4.json'); exec(src)
A, B = S('charge'), S('pocket'); t = np.arange(n) / SR; fr = t * 30; go, du, fa = cue('charge', 'charge'), cue('charge', 'dust'), cue('fall', 'falls') - 8; hitf = S('fall') + 2
def bed(lo, hi, g, ks, vs, wob=0):
    m = band(R.normal(size=n), lo, hi); fx[:n] += (m / np.std(m) * g * np.interp(fr, ks, vs) * (1 + wob * np.sin(t * 2.1)))[:, None]
# thousands of pegs on sand: many small knocks, in step at first
for f in np.arange(go - 4, B, 2.9):
    k = np.interp(f, [go - 4, go + 20, hitf, B], [.25, .8, 1, .7])
    for _ in range(7): put(fx, pick(R.choice([0, 0, 1])), f + R.uniform(0, 2.4), .075 * k, R.uniform(-.9, .9))
bed(60, 420, .05, [go - 4, go + 30, hitf, hitf + 40, B], [0, .7, 1, .8, .5]); bed(300, 1700, .035, [du - 14, du + 14, hitf, hitf + 50], [0, 1, .7, .15], .5)
put(hit, thud(44, 3, 1.8), hitf, 1.3); put(hit, pick(3), hitf, .7)
for _ in range(130): f = hitf + R.exponential(38); put(hit, pick(R.choice([1, 2, 3])), f, R.uniform(.06, .22), R.uniform(-.8, .8)); (R.random() < .35) and put(fx, clink(), f + 1, R.uniform(.015, .05), R.uniform(-.8, .8))
put(fx, creak(1.6, 34, 22), fa, 1.0); put(fx, whoosh(1.7, 90, 700), fa, .5)
E2 = 41.2; sc = lambda s: E2 * 2 ** (s / 12)
for i, f in enumerate(np.arange(A + 2, B, 11.5)): put(mus, thud(64 if i % 4 == 0 else 92, 9, .5), f, .55 if i % 4 == 0 else .28); (i % 2 == 0) and put(mus, pluck(sc([24, 27, 31, 30, 24, 27, 32, 31][(i // 2) % 8]), 1.6, .4), f, .24, .2)
dr = sum(a * np.sin(2 * np.pi * E2 * 2 * m * t + .004 * m * np.sin(t * 5)) for m, a in [(1, 1), (2, .5), (3, .3), (1.5, .25)]); mus[:n] += (dr * .05 * np.interp(fr, [A, A + 12, fa, B - 8, B], [0, .7, .8, 1.1, 0]))[:, None]
talk = np.zeros(n)
for v in TL['voice']:
    for w in v['words']: talk[int((w['s'] - 2) / 30 * SR):int((w['e'] + 5) / 30 * SR)] = 1
K = int(SR * .12); talk = np.convolve(talk, np.ones(K) / K, 'same'); mix = (fx[:n] + hit[:n] + mus[:n]) * (1 - .42 * talk)[:, None]
out = (np.tanh(mix * 1.35) * .6)[int(A / 30 * SR):int(B / 30 * SR)]; out[:300] *= np.linspace(0, 1, 300)[:, None]; out[-3000:] *= np.linspace(1, 0, 3000)[:, None]
w = wave.open('public/battle-test.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes()); print(np.abs(out).max(), 20 * np.log10(np.sqrt((out ** 2).mean())))
