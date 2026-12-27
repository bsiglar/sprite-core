"""Speaks the lines in lines.json with Kokoro (Apache-2.0), the free voice the phone app offers.
am_michael asks, af_heart answers, as in the launch video. Neither is any AI company's own voice.

pip install kokoro-onnx soundfile
python3 voice.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin>     writes voice/<video>-<number>.wav
The two files: https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
"""
import json, pathlib, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

here, models = pathlib.Path(__file__).parent, pathlib.Path(sys.argv[1])
kokoro = Kokoro(str(models / 'kokoro-v1.0.onnx'), str(models / 'voices-v1.0.bin'))
for film, lines in json.loads((here / 'lines.json').read_text()).items():
    for i, (who, text) in enumerate(lines):
        x, sr = kokoro.create(text, voice='am_michael' if who == 'ask' else 'af_heart', speed=1.12 if who == 'ask' else 1.05, lang='en-us')
        loud = np.flatnonzero(np.abs(x) > .01)
        x = x[max(0, loud[0] - sr // 50):loud[-1] + sr // 12]  # starts and ends with the words
        sf.write(here / 'voice' / f'{film}-{i}.wav', x / np.abs(x).max() * .8, sr, subtype='PCM_16')
        print(film, i, who, round(len(x) / sr, 2), 's', text)
