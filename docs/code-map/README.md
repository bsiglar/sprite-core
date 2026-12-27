# The code map site

One page to look around in the whole codebase: every file is a circle, in a black face for the app it belongs to. Search a name or ask in plain words, open a file or a function, see what uses it and what a change could reach, or follow a message from the watch to the AI. "Copy for my AI" hands any of it to an AI chat.

```bash
uv tool install graphifyy==0.9.133     # once
pnpm code-map                          # after every pull
```

This makes `graphify-out/code-map.html`. Double-click it: it is one file and works without internet or a server. It isn't committed, because it changes with every commit, and it isn't online.

[Graphify](https://github.com/Graphify-Labs/graphify) reads the code, this site only shows its `graph.json`. "Open another project's graph.json" at the bottom of the first page shows any other project's map; that file stays in your browser.

| To change | Look in |
|---|---|
| Names of the areas, the steps of "Follow a message", the "I want to…" list | `areas.json`. The tests fail when a file or function in it is gone. |
| Reading `graph.json`, search, where circles go | `model.js` |
| The page | `page.html`, `page.css`, `page.js` |
| Putting it into one file | `build.mjs` |

## What to know about the map

- The site leaves out two kinds of connections that Graphify gets wrong: something from a library with the same name as something of ours, and guesses between two apps that nothing else supports.
- Graphify reads about 20 Kotlin files only partly. The site adds their missing functions from the text, without connections, and says so on those pages. "The name also stands in" lists the places it can't connect.
- Watch, phone, relay and computer talk over the network. That isn't a call in the code, so only "Follow a message" shows it.
- The page contains the text of every file on the map. Only files in git go in.
