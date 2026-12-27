"""The sound of one video: its voices and sound effects, over a real track that steps back while someone speaks.

python3 sound.py film.json out.wav                     voices and effects only
python3 sound.py film.json out.wav track.mp3 26.125    over the track, from its second 26.125
film.json: {"id", "dur", "end", "sounds": [[time, name, value]], "voices": [[number, time]]}, the numbers of voice/<id>-<number>.wav
The effects are made here, in the style of ../short-videos/music.py. Nothing is sampled.
"""
import json, pathlib, re, subprocess, sys, wave
import numpy as np

here = pathlib.Path(__file__).parent
film = json.load(open(sys.argv[1])); sr = 48000; N = int(sr * film['dur']); end = film['end']
rng = np.random.default_rng(sum(map(ord, film['id'])))
effects, voices = np.zeros((2, N + 4 * sr)), np.zeros((2, N + 4 * sr))

def decode(path, *seek):
    raw = subprocess.run(['ffmpeg', '-v', 'error', *seek, '-i', str(path), '-ac', '2', '-ar', str(sr), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2).T.astype(float)
def add(t, s, v=1, pan=0):
    i = int(t * sr); n = min(len(s), effects.shape[1] - i)
    for ch, side in enumerate((1 - pan, 1 + pan)): effects[ch, i:i + n] += s[:n] * v * np.sqrt(side / 2) * 1.4

T = lambda d: np.arange(int(d * sr)) / sr
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def low(x, f0): f = np.fft.rfftfreq(len(x), 1 / sr); return np.fft.irfft(np.fft.rfft(x) / (1 + (f / f0) ** 4) ** .5, len(x))
def high(x, f0): f = np.fft.rfftfreq(len(x), 1 / sr); f[0] = 1; return np.fft.irfft(np.fft.rfft(x) / (1 + (f0 / f) ** 4) ** .5, len(x))
def noise(d): return rng.standard_normal(int(d * sr))
def bell(m, d=1.4): t = T(d); f = hz(m); return (np.sin(2 * np.pi * f * t) + .45 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-5 * t) + .25 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-9 * t)) * np.exp(-3.6 * t)
def whoosh(d=.45): t = T(d); e = np.sin(np.pi * t / d) ** 2 * (t / d); return high(low(noise(d) * e, 5200), 500) * .8
def buzz(d=.26): t = T(d); return np.tanh(3 * np.sin(2 * np.pi * 165 * t) * (.6 + .4 * np.sin(2 * np.pi * 26 * t))) * np.minimum(1, t / .01) * np.minimum(1, (d - t) / .02) * .4
def click(i=0): t = T(.07); return (np.sin(2 * np.pi * (1500 + 90 * i) * t) * np.exp(-95 * t) + .5 * np.sin(2 * np.pi * 310 * t) * np.exp(-60 * t)) + high(noise(.07), 3000) * np.exp(-260 * t) * .35
def pop(f=520): t = T(.12); return np.sin(2 * np.pi * (f * t + f * 3 * t * t)) * np.exp(-32 * t)

def play(t, name, v=None):
    if name == 'whoosh': add(max(0, t - .1), whoosh(), .6)
    elif name == 'click': add(t, click(v or 0), .55, .25)
    elif name == 'press': add(t, pop(300), .5); add(t, click(), .25)
    elif name == 'release': add(t, pop(560), .45)
    elif name == 'pop': add(t, pop(430), .5)
    elif name == 'splat': add(t, low(noise(.22), 900) * np.exp(-T(.22) * 26), 1.1); add(t, pop(150), .6)
    elif name == 'buzz': add(t, buzz(), .55)
    elif name == 'bell': add(t, bell(84), .16, -.2); add(t + .09, bell(88), .14, .2)
    elif name == 'tone': add(t, bell(79, .5), .16); add(t + .1, bell(86, .6), .16)
    elif name == 'chord':  # A minor, the track's key
        for i, m in enumerate((69, 76, 81, 84)): add(t + i * .06, bell(m), .14, (-.4, .4)[i % 2])
    elif name == 'rise': add(t, high(low(noise(v), 3000), 300) * np.linspace(0, 1, int(v * sr)) ** 2, .22)
    elif name == 'scroll': [add(t + i * .11, click(i), .28) for i in range(7)]
    elif name == 'keys': [add(t + i * v / 12, high(noise(.03), 1800) * np.exp(-T(.03) * 170), .24 + .08 * (i % 3)) for i in range(12)]
    elif name == 'scribble': [add(t + i * .11, high(low(noise(.1), 5000), 1200) * np.sin(np.pi * T(.1) / .1) ** 2, .2, (-.2, .2)[i % 2]) for i in range(5)]
    else: raise SystemExit(f'no sound called {name}')

for s in film['sounds']: play(*s)
play(end - .25, 'whoosh')
for i, m in enumerate((69, 76, 81, 84, 88)): add(end + i * .06, bell(m, 1.8), .09, (-.4, .4)[i % 2])
for n, at in film['voices']:
    x = decode(here / 'voice' / f"{film['id']}-{n}.wav"); i = int(at * sr); voices[:, i:i + x.shape[1]] += x * 1.25
effects, voices = effects[:, :N], voices[:, :N]
echo = np.zeros_like(effects)
for k, (d, a) in enumerate(((.187, .15), (.251, .11), (.375, .08))): n = int(d * sr); echo[k % 2, n:] += effects[1 - k % 2, :-n] * a
out = (effects + echo) * .8 + voices

if len(sys.argv) > 3:
    song = decode(sys.argv[3], '-ss', sys.argv[4], '-t', str(film['dur']))[:, :N]
    if song.shape[1] < N - sr // 50: raise SystemExit('the track ends before the video does')
    song = np.pad(song, ((0, 0), (0, N - song.shape[1])))
    song *= .12 / np.sqrt((song ** 2).mean())
    talks = np.zeros(N)
    for n, at in film['voices']: d = decode(here / 'voice' / f"{film['id']}-{n}.wav").shape[1]; talks[max(0, int((at - .15) * sr)):int(at * sr) + d + sr // 8] = 1
    w = sr // 4; smooth = np.convolve(np.pad(talks, w, 'edge')[::48], np.ones(w // 48) / (w // 48), 'same'); talks = np.interp(np.arange(N), np.arange(len(smooth)) * 48 - w, smooth)
    song *= 1 - .7 * talks  # about 10 dB down under a voice
    song[:, :sr // 50] *= np.linspace(0, 1, sr // 50); song[:, int(end * sr):] *= np.linspace(1, 0, N - int(end * sr)) ** .7
    out += song
out[:, -int(.4 * sr):] *= np.linspace(1, 0, int(.4 * sr))

def write(x):
    with wave.open(sys.argv[2], 'wb') as o: o.setnchannels(2); o.setsampwidth(2); o.setframerate(sr); o.writeframes((np.clip(x, -1, 1).T * 32767).astype('<i2').tobytes())
write(np.tanh(out * .5))
# As loud as the platforms play things, -14 LUFS, with the peaks rounded off. Effects alone are mostly silence, so they stay softer.
said = subprocess.run(['ffmpeg', '-hide_banner', '-i', sys.argv[2], '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
loud = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', said)[-1]); gain = 10 ** ((-14 - loud if len(sys.argv) > 3 else min(6, -18 - loud)) / 20)
x = np.tanh(out * .5) * gain; knee = .7
write(np.where(np.abs(x) > knee, np.sign(x) * (knee + (.95 - knee) * np.tanh((np.abs(x) - knee) / (.95 - knee))), x))
print(f"{film['id']}: {loud:.1f} LUFS before, gain {20 * np.log10(gain):+.1f} dB")
