"""Synthesises the soundtrack from the same numbers that drive the picture: no samples, no licences."""
import json, wave, numpy as np
d = json.load(open('public/sim.json')); T = d['T']; SR = 48000; n = int(SR * T['total'] / 30)
R = np.random.default_rng(4); mix = np.zeros((n + SR * 2, 2))
def put(sig, frame, gain, pan=0.0):
    i = int(frame / 30 * SR)
    if i < 0 or i >= n: return
    e = min(len(sig), len(mix) - i)
    mix[i:i+e, 0] += sig[:e] * gain * np.sqrt((1 - pan) / 2); mix[i:i+e, 1] += sig[:e] * gain * np.sqrt((1 + pan) / 2)
def band(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(F / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4), len(x))
def knock(size):  # small = bright tick, large = heavy timber
    t = np.arange(int(SR * (.09 + .22 * size))) / SR; f0 = R.uniform(700, 1300) * (1 - .78 * size)
    s = sum(a * np.sin(2 * np.pi * f0 * m * t + R.uniform(0, 6)) * np.exp(-t * k / (.3 + size)) for m, a, k in [(1, 1, 34), (2.57, .5, 60), (4.3, .25, 95)])
    return s + band(R.normal(size=len(t)), 300, 5000) * np.exp(-t * 260) * 1.6
bank = [[knock(s) for _ in range(24)] for s in (.05, .3, .65, 1.0)]
pick = lambda k: bank[k][R.integers(24)]
for l in d['landings']:
    if l > 0 and R.random() < .42: put(pick(R.integers(0, 2)), l + R.uniform(-1, 1), R.uniform(.03, .1), R.uniform(-.6, .6))
# crowd: voiced noise that swells, then stops dead
t = np.arange(n) / SR; fr = t * 30
env = np.interp(fr, [76, 118, 132, 226, 250, 262, 290], [0, 1, .45, .4, 1, 1, 0])
for ch in (0, 1):
    m = sum(band(R.normal(size=n), f * .8, f * 1.25) * (1 + .5 * np.interp(t, np.arange(0, 16, .18), R.normal(size=len(np.arange(0, 16, .18))))) for f in (320, 610, 1100, 1900))
    mix[:n, ch] += m / np.std(m) * .035 * env + band(R.normal(size=n), 60, 300) * .012
# sections lifting and returning
for a, b, g in [(T['openStart'], T['openEnd'], .5), (T['closeStart'], T['closeEnd'], .6)]:
    L = int((b - a + 6) / 30 * SR); put(band(R.normal(size=L), 300, 1500) * np.sin(np.linspace(0, np.pi, L)) ** 2, a, g * .4)
for x in range(9): put(pick(1), T['closeEnd'] - 3 + R.uniform(0, 4), .16, R.uniform(-.5, .5))
for f in (158, 190): put(pick(0), f + 5, .3, .3); put(pick(1), f + 7, .2, .3)
# creak, a warning before the failure
L = int(SR * .75); tt = np.arange(L) / SR; ph = np.cumsum(48 + 60 * tt + 9 * np.sin(tt * 21)) / SR
put(band(((ph % 1) < .06) * 1.0 - .06, 250, 2600) * np.sin(np.linspace(0, np.pi, L)), 238, 1.5, -.2)
# collapse: hits follow the momentum lost in the physics bake
E = np.array(d['energy'])
for i, e in enumerate(E):
    for _ in range(R.poisson(min(e, 60) * .16)): put(pick(R.choice([0, 1, 2, 3], p=[.25, .35, .25, .15])), T['fall'] + i + R.uniform(0, 1), R.uniform(.05, .2), R.uniform(-.85, .85))
r = band(R.normal(size=n), 30, 110); mix[:n] += (r / np.std(r) * .16 * np.interp(fr - T['fall'], np.arange(len(E)) + 1, np.convolve(E, np.ones(9) / 9, 'same') / E.max(), left=0, right=0))[:, None]
for f in (356, 367, 389): put(pick(1), f, .07, R.uniform(-.6, .6))
# one low held note under the closing line
tone = sum(a * np.sin(2 * np.pi * 73.4 * m * t) for m, a in [(1, 1), (1.5, .45), (2, .3), (3, .08)]); mix[:n] += (tone * .05 * np.interp(fr, [345, 385, 415, 434], [0, 1, 1, 0]))[:, None]
# small room
ir = R.normal(size=(int(SR * .45), 2)) * np.exp(-np.arange(int(SR * .45)) / SR * 13)[:, None]
N = len(mix) + len(ir); wet = np.stack([np.fft.irfft(np.fft.rfft(mix[:, c], N) * np.fft.rfft(ir[:, c], N), N)[:n] for c in (0, 1)], 1)
out = mix[:n] + wet * .02; out = np.tanh(out / np.abs(out).max() * 2.2) * .85
w = wave.open('public/sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
for a in range(0, T['total'], 45): print(a, round(float(np.sqrt((out[int(a/30*SR):int((a+45)/30*SR)] ** 2).mean())), 3), end=' | ')
