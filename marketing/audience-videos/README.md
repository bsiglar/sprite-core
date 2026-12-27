# Videos for kinds of people

Nine videos of about 18 seconds. Each starts with a moment one kind of person knows, and shows what OpenComs does about it.

| Id | File | For | It starts with | It ends with |
|---|---|---|---|---|
| `wear` | `for-watch-owners` | People with a Wear OS watch who use Claude, ChatGPT or Grok | Your watch tells the time. It counts your steps. | Your AI agents, on your Wear OS watch. |
| `coders` | `for-coders` | People who run coding agents | Your coding agent stopped to ask. | You say yes from your wrist. |
| `many` | `for-many-ais` | People who use several AIs | One app. Another app. And another. And one more. | One place for the agents you already use. |
| `selfhost` | `for-self-hosters` | Self-hosters and open source people | Your agents run on your computer. | Your relay, if you like. |
| `hands` | `for-cooks` | Anyone with their hands full | Dough on your hands? | One finger is enough. |
| `meet` | `for-meetings` | People with many meetings | Taking notes? Or listening? | Listen now. Read it later. |
| `walk` | `for-walkers` | People who think on a walk | Good ideas show up on a walk. | Say the idea before it's gone. |
| `shop` | `for-shops` | People who run a business alone | You run the whole shop. | Help for a team of one. |
| `quiz` | `for-students` | Students | Test on Friday? | Study out loud, between two classes. |

Tall is 1080 x 1920, clear of the parts that TikTok, Reels and Shorts cover. Wide is 1920 x 1080. The finished videos are too big for the repository.

## Make them

Needs Node 22, Python 3 with numpy, ffmpeg, the Inter Display font, and Playwright with Chromium.

```bash
npm install && (cd ../app-screens && npm install)
npm run still -- coders tall 1,2.5,4                    # pictures at those seconds, in out/stills/
npm run video -- all tall,wide --track favorite.mp3 --from 26.125 --effects
npm run sound -- all tall,wide --track favorite.mp3 --from 26.125 --effects    # new sound, same pictures
```

A video takes about a minute and a half. `--effects` also makes a tall copy with voices and sound effects but no music, for YouTube Shorts and TikTok, where the composer asks people to add the track from the platform's own library. `--letters` leaves out other companies' logos.

Everywhere else the credit goes in the description from the start:

```text
Music: Favorite by Alexander Nakarada (shortened, volume changed)
https://creatorchords.com
Licensed under Creative Commons Attribution 4.0 International (CC BY 4.0)
https://creativecommons.org/licenses/by/4.0
```

## Change them

- `src/films/`: one file per video, a function of the time with its own list of sounds.
- `src/props.js`: the drawn things, such as the shop, the dough and the coffee.
- `src/screens.js`: which moments of the app are shown. The app itself is drawn by `../app-screens`, the watch, phone and hand come from `../kit`, moving words and colors from `../short-videos/src/stage.js`.
- `lines.json` and `voice.py`: what is said, spoken by Kokoro (Apache-2.0), the free voice the phone app offers. Run `voice.py` after a change, and set the times in the film.
- `sound.py`: makes the effects and puts voices, effects and music together.

The rules in `../README.md` hold here too. Chats, jobs and people in the videos are made up. The list on the laptop in `coders` is a drawing, not a screen of Claude Code. Nothing here gets posted without the owner's yes.
