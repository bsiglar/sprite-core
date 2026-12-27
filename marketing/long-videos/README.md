# Long videos

Widescreen films of one to three minutes for YouTube and the website, 1920 x 1080, 30 frames a second. A voice tells, the devices follow.

| Film | About |
|---|---|
| `tour` | The whole app, a chapter for each thing it does |
| `how-it-works` | A question's way from watch to agent and back, and who can read it |
| `a-day` | One made-up day, from the first coffee to the sofa |
| `ask-first` | Agents that ask before they act: allow, deny, and how often to be asked |
| `recorder-story` | One recorded conversation, and what was agreed. Experimental |

They play on the stage of the [feature demos](../feature-demos/README.md), with the devices of the [3D kit](../kit/README.md) and the app drawn live by [app-screens](../app-screens/README.md).

## Make them

Needs Node, ffmpeg and python3 with numpy. For the voice also `pip install kokoro-onnx soundfile` and the two files `kokoro-v1.0.onnx` and `voices-v1.0.bin` from [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0), in the folder that `KOKORO` names. `VOICE_PYTHON` picks another python for it. First time: `npm install` here and in `../app-screens`, and `npx playwright install chromium` (or set `CHROMIUM`).

```bash
node render.js                                # all of them, into dist/
node render.js tour --scenes talk,ask         # only these scenes again, then the whole film put together
node render.js tour --stills 1.5,4,-0.3       # pictures at these seconds of each scene; a minus counts from its end
node render.js tour --cover                   # the cover picture
node render.js tour --sound                   # new sound under scenes that are already rendered
```

Each film also gets subtitles (`.srt`) and chapter times for the description. Rendering takes about 4 seconds of work for a second of film.

`--effects` leaves the music out. `--logos all` is the default: real logos, which their owners must agree to before a film goes public. `--logos letters` is for contests that forbid them.

## Change them

- One file per film in `films/`, one block per scene. `say` is what the voice says, `gap` the pause before it, `show` the words on screen.
- Times follow the voice: `L[1].at` is when the scene's second line starts, `L[1].end` when it ends. Change a sentence and everything after it moves along.
- The app changed: change its function in `app-screens`, then render again. A button that is gone stops the render.
- `film.js` holds chapters, the colored wipe and what several films share. `sound.py` mixes voice, effects and music.

## Rights

- The voices are [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0), the free voice the phone app offers: `af_heart` tells, `am_michael` asks, `bf_emma` answers. No real person and no AI company's own voice. YouTube asks at upload whether realistic synthetic content is in a video: read its rule then.
- The music is "Favorite". These lines belong in the description from the start:

  ```
  Music: Favorite by Alexander Nakarada (shortened, looped, volume changed)
  https://creatorchords.com
  Licensed under Creative Commons Attribution 4.0 International (CC BY 4.0)
  https://creativecommons.org/licenses/by/4.0
  ```

Everything on screen is made up, and the code on the laptop only looks like a QR code. Finished videos aren't kept in git.
