# The website

One page, plain HTML, CSS and JavaScript, no build step. Open `index.html` in a browser. It isn't online yet: the owner decides when and where.

## Swap things

| What | Where |
|---|---|
| Launch video | `media/launch.mp4` (16:9, up to 4 MB) and its still, `media/launch.webp`. No video: delete the `<figure>` in `index.html`. |
| Watches | `img/dial-body.webp` and `img/dial-ring.webp` (the big one, its ring turns), `img/ring.webp`, `img/slim.webp`. 1200 x 2200, transparent, straight from the front, screen in the middle and 63.6% of the width. |
| What the watches and phone show | `site.js`. The screens are drawn by the page, so they stay sharp. |
| Agents and sample conversations | the list at the top of `site.js` |
| Real logos or letters | `LOGOS` at the top of `site.js`: `cleared` (the default), `all` or `letters` |

`tools/render.mjs` makes the watches and the link preview picture again.

## Before it goes online

- Leave `LOGOS` on `cleared`. When a vendor says yes, set `cleared: true` in `characters/logos/logos.json`, add `ok:1` to its line in `site.js`, and run `tools/render.mjs` for a new preview picture.
- Put the site's full address in front of `img/share.jpg` in `index.html`, or link previews stay empty.
- If the repository or its branch has moved, change the GitHub links in `index.html`.
- Try the claims again on a real watch, above all Allow and Deny.

`pnpm --filter @opencoms/website test` checks files, links, logos and wording. The font is [Inter](https://rsms.me/inter/), SIL Open Font License 1.1, see `fonts/OFL.txt`.
