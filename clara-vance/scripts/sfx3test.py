"""Sound for the paper-theatre look test."""
src = open('scripts/sfx.py').read().split('# scene changes')[0].replace('src/timeline.json', 'src/timeline3test.json'); exec(src)
c = lambda w: cue('snakes', w); touch = c('that') + 2; t = np.arange(n) / SR; fr = t * 30
def rustle(sec=.3): return band(noise(sec), 1500, 8000) * np.abs(np.sin(np.linspace(0, 9, int(SR * sec)))) * np.sin(np.linspace(0, np.pi, int(SR * sec)))
def hiss(sec=.7): q = T(sec); return band(noise(sec), 4200, 10500) * np.minimum(1, q * 14) * np.exp(-q * 3.6)
put(fx, creak(.8, 40, 45), 0, .5, -.5); put(fx, rustle(.5), 2, .22, -.5); put(fx, whoosh(.55, 300, 2500), c('punished') - 2, .3, -.4); put(fx, whoosh(.5, 300, 3200), touch - 16, .42, -.2)
put(hit, thud(58, 5, 1.1), touch, .95); put(hit, clink(), touch, .22); put(hit, clink(), touch + 1, .1)
for i in range(9):
    s = touch + 6 + abs(i - 4) * 6.5; p = (i - 4) / 5; put(fx, rustle(.75), s, .26, p); put(fx, whoosh(.5, 500, 4000), s + 4, .13, p); put(fx, hiss(), s + 31, .17, p); put(hit, pick(0), s + 30, .2, p)
for i in range(10): put(fx, hiss(.45), touch + 66 + i * 3.7 + R.uniform(0, 3), .07, R.uniform(-.8, .8))
put(fx, rustle(.35), touch + 22, .16, -.1); put(hit, pick(1), touch + 56, .2, -.1)
E3 = 82.41; sc = lambda s: E3 * 2 ** (s / 12)
for i, s in enumerate((12, 19, 16, 13, 12, 19)): put(mus, pluck(sc(s + 12), 2.0, .4), 4 + i * 13, .16, .25 * (-1) ** i)
for i, s in enumerate((12, 13, 18, 13, 12, 11, 7)): put(mus, pluck(sc(s), 2.2, .45), touch + 4 + i * 14, .22, -.2 * (-1) ** i)
dr = sum(a * np.sin(2 * np.pi * E3 * m * t + .004 * m * np.sin(t * 5)) for m, a in [(1, 1), (2, .45), (3, .3), (1.06, .25)]); mus[:n] += (dr * .05 * np.interp(fr, [0, 10, touch - 10, touch, touch + 40, TL['total'] - 14, TL['total']], [0, .35, .35, 1, 1, .8, 0]))[:, None]
air = band(R.normal(size=n), 100, 900); fx[:n] += (air / np.std(air) * .006)[:, None]
talk = np.zeros(n)
for w in TL['voice'][0]['words']: talk[int((w['s'] - 2) / 30 * SR):int((w['e'] + 5) / 30 * SR)] = 1
K = int(SR * .12); talk = np.convolve(talk, np.ones(K) / K, 'same'); mix = (fx[:n] + hit[:n] + mus[:n]) * (1 - .38 * talk)[:, None]
out = np.tanh(mix * 2.0) * .62; out[-3000:] *= np.linspace(1, 0, 3000)[:, None]
w = wave.open('public/paper-test.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes()); print(np.abs(out).max(), 20 * np.log10(np.sqrt((out ** 2).mean())))
