"""Speaks lines with Kokoro (Apache-2.0), the free voice the phone app offers. Not anybody's real voice.

python3 voice.py lines.json folder    lines.json = [{ "file", "voice", "speed", "text" }]
Needs: pip install kokoro-onnx soundfile, and KOKORO = the folder with kokoro-v1.0.onnx and voices-v1.0.bin.
"""
import json
import os
import sys

import numpy as np
import soundfile
from kokoro_onnx import Kokoro

lines, out = json.load(open(sys.argv[1])), sys.argv[2]
home = os.environ.get("KOKORO", ".")
kokoro = Kokoro(f"{home}/kokoro-v1.0.onnx", f"{home}/voices-v1.0.bin")
for line in lines:
    x, rate = kokoro.create(line["text"], voice=line["voice"], speed=line["speed"], lang="en-us")
    x = np.asarray(x).reshape(-1)
    loud = np.flatnonzero(np.abs(x) > 0.012)  # without the silence around it
    x = x[max(0, loud[0] - 600): loud[-1] + 1800]
    x = x * (0.09 / np.sqrt((x[np.abs(x) > 0.01] ** 2).mean()))
    x[-400:] *= np.linspace(1, 0, 400)
    soundfile.write(os.path.join(out, line["file"]), x, rate)
