"""Look-test sound for short 5: the claw. Everything is synthesised, no samples."""
src = open('scripts/sfx.py').read().split('# scene changes')[0].replace('src/timeline.json', 'src/timeline5.json'); exec(src)
t = np.arange(n) / SR; fr = t * 30
def bed(lo, hi, g, ks, vs, wob=0):
    m = band(R.normal(size=n), lo, hi); fx[:n] += (m / np.std(m) * g * np.interp(fr, ks, vs) * (1 + wob * np.sin(t * 1.7)))[:, None]
def chain(a, b, cnt, g):
    for f in np.linspace(a, b, cnt): put(fx, clink(), f + R.uniform(-.8, .8), g * R.uniform(.5, 1), R.uniform(-.2, .5))
G0, T0 = S('grab'), S('tail'); fr1, wt = cue('grab', 'front'), cue('grab', 'weight'); ta, go = cue('tail', 'tail'), cue('tail', 'go') + 2; HIT = go + 16.5; END = T0 + SC['tail']['dur']
bed(250, 1400, .016, [G0, G0 + 10, END - 10, END], [0, 1, 1, 0], .5); bed(60, 260, .02, [G0, G0 + 10, END - 10, END], [0, 1, 1, 0], .3)
chain(G0 + 2, fr1 - 5, 16, .06); put(hit, thud(150, 12, .4), fr1 - 1, .7, .3); put(hit, clink(), fr1 - 1, .3, .3); chain(fr1, fr1 + 8, 5, .06)
for i in range(5): put(hit, pick(2), G0 + 2 + i * 4.4, .22, .4)
put(hit, pick(3), wt - 3, .6, -.5); put(hit, thud(60, 5, .9), wt, .9, -.4); chain(wt, wt + 22, 9, .05)
put(fx, creak(1.7, 20, 30), wt + 2, 1.2, -.1); put(fx, creak(1.2, 30, 46), T0 + 4, 1.1, .1); put(fx, creak(.7, 50, 44), ta + 2, .7, .2)
bed(1800, 6000, .014, [wt + 6, wt + 20, ta + 6, go, go + 4], [0, 1, 1, .5, 0], .2)
put(hit, pick(3), go, .7, -.4); chain(go, HIT + 2, 22, .09); put(fx, whoosh(.6, 200, 1600), go + 2, .5, .2)
put(hit, thud(42, 2.6, 1.8), HIT, 1.5, .1); put(hit, pick(3), HIT, .7, .2)
sp = band(R.normal(size=int(SR * 2.2)), 300, 5200); sp = sp / np.std(sp) * np.exp(-np.arange(len(sp)) / SR * 2.6) * np.minimum(1, np.arange(len(sp)) / SR * 40); put(fx, sp, HIT, .22, .1)
for i in range(26): put(fx, pick(R.choice([0, 1])), HIT + 4 + R.uniform(0, 34), .1, R.uniform(-.3, .8))
E2 = 41.2; dr = sum(a * np.sin(2 * np.pi * E2 * 2 * m * t + .004 * m * np.sin(t * 5)) for m, a in [(1, 1), (2, .5), (3, .3), (1.5, .25)])
mus[:n] += (dr * .05 * np.interp(fr, [G0, G0 + 8, wt, ta, go - 2, go + 3, HIT, END - 6, END], [0, .6, .8, 1.3, 1.3, .1, .8, .5, 0]))[:, None]
for i in range(int((go - G0) // 11.5)): put(mus, thud(64 if i % 4 == 0 else 92, 9, .5), G0 + i * 11.5, .4 if i % 4 == 0 else .2)
talk = np.zeros(n)
for v in TL['voice']:
    for w in v['words']: talk[int((w['s'] - 2) / 30 * SR):int((w['e'] + 5) / 30 * SR)] = 1
K = int(SR * .12); talk = np.convolve(talk, np.ones(K) / K, 'same'); mix = (fx[:n] + hit[:n] + mus[:n]) * (1 - .4 * talk)[:, None]
out = np.tanh(mix * 1.35) * .6; a, b = int(G0 / 30 * SR), int(END / 30 * SR); out = out[a:b]; out[-2400:] *= np.linspace(1, 0, 2400)[:, None]
w = wave.open('public/claw-test.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes()); print(len(out) / SR, 20 * np.log10(np.sqrt((out ** 2).mean())))
