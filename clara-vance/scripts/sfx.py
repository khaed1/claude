"""Soundtrack for short 1, synthesised from the voice timings and the physics bake. No samples, no licences."""
import json, wave, subprocess, os, glob, numpy as np
TL = json.load(open('src/timeline.json')); SIM = json.load(open('public/sim.json')); SR = 48000
n = int(SR * TL['total'] / 30); R = np.random.default_rng(4)
SC = {s['name']: s for s in TL['scenes']}; VO = {v['line']: v for v in TL['voice']}
S = lambda k: SC[k]['start']
def cue(line, w, k=0): return [x for x in VO[line]['words'] if x['w'].lower().startswith(w)][k]['s']
fx = np.zeros((n + SR * 3, 2)); hit = np.zeros_like(fx); mus = np.zeros_like(fx)   # beds, accents, music
def put(bus, sig, frame, gain, pan=0.0):
    i = int(max(0, frame) / 30 * SR); e = min(len(sig), len(bus) - i)
    if e > 0: bus[i:i+e, 0] += sig[:e] * gain * np.sqrt((1 - pan) / 2); bus[i:i+e, 1] += sig[:e] * gain * np.sqrt((1 + pan) / 2)
def band(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(F / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4), len(x))
noise = lambda sec: R.normal(size=int(SR * sec)); T = lambda sec: np.arange(int(SR * sec)) / SR
def knock(size):
    t = T(.09 + .22 * size); f0 = R.uniform(700, 1300) * (1 - .78 * size)
    s = sum(a * np.sin(2 * np.pi * f0 * m * t + R.uniform(0, 6)) * np.exp(-t * k / (.3 + size)) for m, a, k in [(1, 1, 34), (2.57, .5, 60), (4.3, .25, 95)])
    return s + band(R.normal(size=len(t)), 300, 5000) * np.exp(-t * 260) * 1.6
bank = [[knock(s) for _ in range(24)] for s in (.05, .3, .65, 1.0)]; pick = lambda k: bank[k][R.integers(24)]
def thud(f=58, d=7, sec=.7):
    t = T(sec); return np.sin(2 * np.pi * (f * t + 1.1 * (1 - np.exp(-t * 28)))) * np.exp(-t * d) + band(noise(sec), 60, 900) * np.exp(-t * 32) * 1.3
def clink():
    t = T(.5); f = R.uniform(2900, 3900); return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k) for m, a, k in [(1, 1, 13), (1.51, .7, 17), (2.37, .5, 24), (3.1, .3, 34)])
def whoosh(sec=.4, lo=350, hi=2600): return band(noise(sec), lo, hi) * np.sin(np.linspace(0, np.pi, int(SR * sec))) ** 2
def creak(sec=.7, a=48, b=55):
    t = T(sec); ph = np.cumsum(a + b * t + 9 * np.sin(t * 21)) / SR; return band(((ph % 1) < .06) - .06, 250, 2600) * np.sin(np.linspace(0, np.pi, len(t)))
def scratch(sec): t = T(sec); return band(noise(sec), 1800, 7000) * (.45 + .55 * np.abs(np.sin(t * 38))) * np.minimum(1, (sec - t) * 20)
def stamp(f): put(hit, thud(70, 11, .5), f, .85); put(hit, pick(2), f, .4)
def pluck(freq, sec=1.6, soft=.5):  # Karplus-Strong lyre
    N = int(SR / freq); b = band(R.uniform(-1, 1, max(N, 8)), 40, 5200 * soft + 900); out = np.empty(int(SR * sec)); L = len(b)
    for i in range(0, len(out), L):
        e = min(L, len(out) - i); out[i:i+e] = b[:e]; b = .4985 * (b + np.roll(b, 1))
    return out / (np.abs(out).max() + 1e-9)

# scene changes
for k, s in SC.items():
    if not s['tail']: continue
    f = s['start'] + s['dur']
    if k in ('crowd', 'toll'):
        for i in range(6): put(hit, pick(3), f + s['tail'] * (.2 + i * .035), .38, (-1) ** i * .5); put(fx, whoosh(.25), f + s['tail'] * (.55 + i * .035), .16)
        put(hit, thud(64, 10, .5), f + s['tail'] * .3, .5)
    elif k == 'build': put(fx, whoosh(.36, 500, 4200), f - 1, .3); put(hit, thud(90, 18, .3), f + 7, .35)
    else: put(fx, whoosh(.42), f - 1, .34)

# 1 hook: touch, give, freeze
put(hit, pick(1), 5, .55); put(fx, creak(.8), 7, 1.1)
E = np.array(SIM['energy'])
for i in range(12, 66):
    e = E[min(int((i - 12) * .62), len(E) - 1)]
    for _ in range(R.poisson(min(e, 60) * .16)): put(fx, pick(R.choice([1, 2, 3])), i + R.uniform(0, 1), R.uniform(.05, .17), R.uniform(-.8, .8))
c20 = cue('hook', 'twenty'); put(hit, thud(44, 3.2, 1.6), c20 - 2, .95)
for f in range(c20, cue('hook', 'people') - 4, 2): put(fx, pick(0), f, .13)
put(fx, scratch(.55), cue('hook', 'people') - 2, .1)

# 2 build, map, money
b, nb = S('build'), SC['build']['dur'] + SC['build']['tail']
stamp(cue('build', 'twenty'))
for l in SIM['landings']:
    f = max(0, (l + 14) / 98) ** (1 / .85) * (nb - 14)
    if f > 0 and R.random() < .4: put(fx, pick(R.integers(0, 2)), b + f + R.uniform(-1, 1), R.uniform(.03, .1), R.uniform(-.6, .6))
put(fx, scratch(1.0), S('map') + 6, .1); put(hit, pick(1), S('map') + 14, .4); put(hit, pick(1), S('map') + 34, .45)
for i in range(34):
    f = S('coins') + i * 1.55 + 3
    if f < S('crowd') + 6: put(fx, clink(), f, R.uniform(.035, .07), R.uniform(0, .5))
put(fx, scratch(.4), cue('build', 'money') + 5, .1)

# 3 crowd, and again at the end
t = np.arange(n) / SR; fr = t * 30
env = np.interp(fr, [0, 6, 14, 18, S('crowd'), S('crowd') + 120, S('ground') - 2, S('ground') + 8, S('joints') + 50, S('joints') + 70, S('fall') + 18, S('fall') + 44, S('end') - 2, S('end') + 12, TL['total'] - 8, TL['total']], [.5, .6, .3, 0, .06, 1, .9, 0, 0, .8, 1, 0, 0, .3, .5, .5])
for ch in (0, 1):
    g = np.arange(0, n / SR + 1, .18)
    m = sum(band(R.normal(size=n), f * .8, f * 1.25) * (1 + .5 * np.interp(t, g, R.normal(size=len(g)))) for f in (320, 610, 1100, 1900))
    fx[:n, ch] += m / np.std(m) * .05 * env + band(R.normal(size=n), 60, 300) * .008
for w in ('men', 'women', 'old', 'young'): put(hit, pick(2), cue('crowd', w) + 2, .42, -.4 if w in ('men', 'old') else .4)

# 4 ground
one, sk, ca = cue('ground', 'one'), cue('ground', 'sinks'), cue('ground', 'carry')
for i in range(5): put(hit, thud(120, 20, .3), one - 26 + i * 6 + 9, .4, (i - 2) * .2); put(fx, clink(), one - 26 + i * 6 + 9, .03)
put(hit, pick(0), one, .4); put(fx, creak(.5, 40, 50), sk - 6, 1.3); put(hit, thud(52, 6, .8), sk + 8, .85); put(fx, creak(.8, 55, 40), ca - 2, 1.1); put(hit, thud(60, 8, .6), ca + 7, .5); put(hit, thud(56, 8, .6), ca + 23, .5)

# 5 joints: every stamp is louder than the last, straight into the collapse
put(hit, pick(0), cue('joints', 'two'), .4); so = cue('joints', 'so')
for x in range(5): put(fx, pick(0), cue('joints', 'badly') + x * 4, .12, .3)
k, f = 0, so
while f < S('fall') - 3:
    put(hit, thud(62, 10, .45), f, .3 + .07 * k); [put(hit, pick(R.integers(1, 3)), f + R.uniform(0, 1.5), .13, R.uniform(-.6, .6)) for _ in range(5)]; put(fx, creak(.35, 50, 70), f + 5, .35 + .1 * k); k += 1; f += 13
put(fx, clink(), cue('joints', 'stamping') + 22, .12)

# 6 fall, 7 toll
f0 = S('fall') + 16; put(hit, thud(62, 10, .45), S('fall') + 7, .75); put(fx, creak(.5, 40, 80), S('fall') + 5, 1.2); put(hit, thud(40, 3, 1.8), f0, 1.1)
for i, e in enumerate(E):
    if f0 + i > S('toll') + 24: break
    for _ in range(R.poisson(min(e, 60) * .17)): put(hit, pick(R.choice([0, 1, 2, 3], p=[.25, .35, .25, .15])), f0 + i + R.uniform(0, 1), R.uniform(.06, .22), R.uniform(-.85, .85))
r = band(R.normal(size=n), 30, 110); hit[:n] += (r / np.std(r) * .19 * np.interp(fr - f0, np.arange(len(E)) + 1, np.convolve(E, np.ones(9) / 9, 'same') / E.max(), left=0, right=0) * (fr < S('toll') + 24))[:, None]
c50 = cue('toll', 'fifty'); put(hit, thud(44, 3.2, 1.6), c50 - 2, .6)
for f in range(c50, cue('toll', 'killed') - 3, 2): put(fx, pick(0), f, .09)

# 8 law
sl = cue('law', 'until'); put(hit, thud(38, 4, 1.4), sl - 20, 1.1); put(hit, pick(3), sl - 20, .5)
for i in range(5): put(hit, pick(2), sl - 2 + i * .6, .3, (i - 2) * .2); put(hit, thud(120, 20, .3), sl + 15 + i * 5, .32, (i - 2) * .2)
stamp(cue('law', 'solid'))
# 9 end
for f in range(cue('end', 'almost'), cue('end', 'years'), 2): put(fx, pick(0), f, .09)
put(fx, scratch(.4), cue('end', 'check') + 5, .1); put(hit, pick(1), TL['total'] - 4, .3)

# music: lyre figure in D minor over a hand drum, silent for the freeze, the fall and the count of the dead
beat = 30 * 60 / 92 / 2; D = 146.83; sc = lambda s: D * 2 ** (s / 12)
bars = [[0, 7, 12, 15, 12, 7, 10, 7], [0, 7, 12, 14, 12, 7, 8, 7], [-4, 3, 8, 12, 8, 3, 7, 3], [-2, 5, 10, 14, 10, 5, 7, 5]]
quiet = lambda f: f < S('build') or S('fall') - 26 < f < S('law') - 6
i = 0
while (f := S('build') + i * beat) < TL['total'] - 10:
    if not quiet(f):
        bar = bars[(i // 8) % 4]; put(mus, pluck(sc(bar[i % 8])), f + R.uniform(-.2, .2), .2 if i % 8 else .3, .3 * np.sin(i))
        if i % 8 == 0: put(mus, pluck(sc(bar[0] - 12), 2.4, .3), f, .32)
        if i % 8 in (0, 3, 6): put(mus, thud(82, 13, .4), f, .3 if i % 8 == 0 else .17)
    i += 1
tone = sum(a * np.sin(2 * np.pi * 73.4 * m * t) for m, a in [(1, 1), (1.5, .45), (2, .3), (3, .08)]); mus[:n] += (tone * .06 * np.interp(fr, [c20 - 3, c20, S('build'), S('build') + 5, S('toll'), S('toll') + 20, S('law') - 4, S('law') + 6], [0, 1, 1, 0, 0, 1, 1, 0]))[:, None]

# duck beds and music under the voice
talk = np.zeros(n)
for v in TL['voice']:
    for w in v['words']: talk[int((w['s'] - 2) / 30 * SR):int((w['e'] + 5) / 30 * SR)] = 1
K = int(SR * .12); talk = np.convolve(talk, np.ones(K) / K, 'same')
ir = R.normal(size=(int(SR * .45), 2)) * np.exp(-T(.45) * 13)[:, None]
mix = fx[:n] * (1 - .45 * talk)[:, None] + hit[:n] * (1 - .3 * talk)[:, None] + mus[:n] * (1 - .4 * talk)[:, None]
N = n + len(ir); mix = mix + np.stack([np.fft.irfft(np.fft.rfft(mix[:, c], N) * np.fft.rfft(ir[:, c], N), N)[:n] for c in (0, 1)], 1) * .02
out = np.tanh(mix * 1.15) * .72; out[:200] *= np.linspace(0, 1, 200)[:, None]
w = wave.open('public/short1-sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
# voice: one fixed gain for every line, so the performance keeps its own dynamics
os.makedirs('public/voice/short1', exist_ok=True)
for f in sorted(glob.glob('voice/short1/*.mp3')): subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-af', 'highpass=f=70,volume=5.5dB,alimiter=limit=0.89:level=false', '-b:a', '192k', 'public/' + f])
db = lambda x: round(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), 1)
for k, s in SC.items(): a, b = int(s['start'] / 30 * SR), int((s['start'] + s['dur']) / 30 * SR); print(k, db(out[a:b]), end='  ')
