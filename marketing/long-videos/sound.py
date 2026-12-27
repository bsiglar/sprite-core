"""The sound of one film: the spoken lines, a sound for each thing that happens, and music that stays out of the way.

python3 sound.py film.json out.wav [--effects]    (--effects: no music). render.js writes film.json.
The music is "Favorite" by Alexander Nakarada (creatorchords.com), CC BY 4.0: every post needs the credit in README.md.
"""
import json
import os
import subprocess
import sys
import wave

import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
film = json.load(open(sys.argv[1]))
length = int(film["duration"] * SR)
rng = np.random.default_rng(7)
fx = np.zeros((2, length + SR * 3), np.float32)


def time(d):
    return np.arange(int(d * SR)) / SR


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def add(at, x, gain, pan=0.0):
    i = max(0, int(at * SR))
    n = min(len(x), fx.shape[1] - i)
    fx[0, i:i + n] += x[:n] * gain * np.sqrt((1 - pan) / 2) * 1.41
    fx[1, i:i + n] += x[:n] * gain * np.sqrt((1 + pan) / 2) * 1.41


def noise(d, low, high):
    n = int(d * SR)
    x, f = np.fft.rfft(rng.standard_normal(n)), np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(x / np.sqrt(1 + (low / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / high) ** 4), n)


def bell(note, d=1.4, fall=4.0):
    t, f = time(d), hz(note)
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) * np.exp(-6 * t)) * np.exp(-fall * t) * np.minimum(1, t / 0.004) * np.minimum(1, (d - t) / 0.05)


def bells(at, notes, step, gain):
    for i, n in enumerate(notes):
        add(at + i * step, bell(n), gain, -0.25 + 0.5 * i / max(1, len(notes) - 1))


def tick(at):
    t = time(0.05)
    add(at, noise(0.05, 1800, 7000) * np.exp(-150 * t), 0.5, 0.2)
    add(at, np.sin(2 * np.pi * 1900 * t) * np.exp(-130 * t), 0.09, 0.2)


def tap(at):
    t = time(0.12)
    add(at, np.sin(2 * np.pi * (190 * t + np.exp(-60 * t))) * np.exp(-38 * t), 0.42)
    add(at, noise(0.12, 900, 4000) * np.exp(-110 * t), 0.3)


def buzz(at):
    t = time(0.17)
    x = np.tanh(2.5 * np.sin(2 * np.pi * 158 * t)) * np.minimum(1, t / 0.012) * np.minimum(1, (0.17 - t) / 0.03)
    add(at, x, 0.12)
    add(at + 0.25, x, 0.12)


def whoosh(at, gain=0.36):
    t = time(0.7)
    add(at, noise(0.7, 350, 2600) * np.sin(np.pi * t / 0.7) ** 2, gain)


SOUNDS = {  # the same ones as in the feature demos
    "tick": tick, "tap": tap, "buzz": buzz, "whoosh": whoosh,
    "press": lambda at: (tap(at), bells(at + 0.16, [76], 0, 0.13)),
    "release": lambda at: bells(at, [81, 76], 0.07, 0.1),
    "answer": lambda at: bells(at, [72, 79, 84], 0.09, 0.12),
    "star": lambda at: (tap(at), bells(at + 0.05, [84, 91], 0.07, 0.1)),
    "done": lambda at: bells(at, [72, 76, 79, 84], 0.075, 0.13),
    "message": lambda at: bells(at, [79, 86], 0.1, 0.13),
    "key": lambda at: add(at, noise(0.04, 1200, 5000) * np.exp(-170 * time(0.04)), 0.22, 0.1),
}

voice = np.zeros(length + SR * 3, np.float32)
start = 0.0
for i, scene in enumerate(film["scenes"]):
    for at, name in scene["sounds"]:
        SOUNDS[name](start + at)
    if i and scene["ends"] is None and not scene["cut"]:
        whoosh(start - 0.05, 0.22)
    if scene["ends"] is not None:
        whoosh(start + scene["ends"] - 0.1)
        bells(start + scene["ends"] + 0.35, [72, 76, 79, 84], 0.09, 0.12)
    for line in scene["lines"]:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", line["file"], "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], check=True, capture_output=True).stdout
        x, k = np.frombuffer(raw, "<f4"), int((start + line["at"]) * SR)
        voice[k:k + len(x)] += x
    start += scene["duration"]
voice, fx = voice[:length], fx[:, :length]
fx = np.tanh(fx * 1.2) * 0.42


def follow(x, up, down, step=480):
    """How loud x is, 100 times a second, quick to rise and slow to fall."""
    peak = np.abs(x[: len(x) // step * step]).reshape(-1, step).max(1)
    out, now = np.zeros(len(peak)), 0.0
    for i, p in enumerate(peak):
        now += (p - now) * (up if p > now else down)
        out[i] = now
    return np.interp(np.arange(len(x)), np.arange(len(out)) * step, out)


# The track: 120 beats a minute, a beat at 0.125 s, quiet until the drums at 26.125 s. It starts 4 bars before them, and then
# its next 28 bars (56 seconds) go round, with a short blend on the first beat.
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(HERE, "../launch-video/audio/favorite.mp3"), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], check=True, capture_output=True).stdout
song = np.frombuffer(raw, "<f4").reshape(-1, 2).T
DRUMS, ROUND, BLEND = 26.125, 56.0, 0.03
lead = film["scenes"][0]["duration"]
music = np.zeros((2, length), np.float32)
a, b, n = int(DRUMS * SR), int(ROUND * SR), int(BLEND * SR)
assert song.shape[1] >= a + b + n, "the track is too short"
piece = song[:, a - n: a + b].copy()
piece[:, :n] *= np.linspace(0, 1, n)
piece[:, -n:] *= np.linspace(1, 0, n)
at = int(lead * SR)
quiet = song[:, max(0, a - at): a]
music[:, at - quiet.shape[1]: at] = quiet
at -= n
while at < length:
    m = min(piece.shape[1], length - at)
    music[:, at:at + m] += piece[:, :m]
    at += b
music *= 0.075 / np.sqrt((song[:, a:a + b] ** 2).mean())
talk = np.minimum(1, follow(voice, 0.5, 0.012) / 0.12)
music *= 1 - 0.75 * talk  # much quieter under the voice
if "--effects" in sys.argv:
    music[:] = 0

x = voice * 1.15 + fx * (1 - 0.35 * talk) + music
i = int(0.4 * SR)
x[:, :i] *= np.linspace(0, 1, i)
i = int(2.2 * SR)
x[:, -i:] *= np.cos(np.linspace(0, np.pi / 2, i)) ** 2
with wave.open(sys.argv[2], "wb") as f:
    f.setnchannels(2)
    f.setsampwidth(2)
    f.setframerate(SR)
    f.writeframes((np.clip(x.T, -1, 1) * 32767).astype("<i2").tobytes())
