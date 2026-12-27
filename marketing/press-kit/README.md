# Press kit

Everything someone needs to write about OpenComs or show it.

| | |
|---|---|
| [fact-sheet.md](fact-sheet.md) | One page: what it is, what it needs, what it does |
| [descriptions.md](descriptions.md) | Ready texts, from one line to 200 words |
| [logo/](logo) | Icon, mark, and mark with the name, as SVG and PNG |
| [pictures/](pictures) | Watches and phones with the app, 2400 x 1500 |
| [pictures/cutouts/](pictures/cutouts) | The same devices without a background |
| [banners/](banners) | Link previews, profile headers and posts, each named after its place and size |

The pitch and the list of what may be claimed are in [marketing/README.md](../README.md).

## Letters instead of logos

The pictures show each agent as letters on its color, not with its company's logo. In the app itself you see the real logos. Most of these companies want to be asked before their logo appears in marketing; [logos.json](../../characters/logos/logos.json) records each one's rules. Once an owner says yes, `--logos` in the scripts below makes the same pictures with logos.

The devices are generic 3D models with no maker's name, not photos. Don't write that OpenComs was tested on a model because it looks like one. The words on the screens are made up.

## The logo

| File | For |
|---|---|
| `icon-square` | Profile pictures: X, LinkedIn, YouTube and others crop it themselves |
| `icon-rounded`, `icon-circle` | Everywhere the icon stands alone |
| `logo-on-dark`, `logo-on-light`, `logo-white` | The icon's mark with the name |
| `mark-yellow`, `mark-black`, `mark-white` | The mark alone |

Colors: yellow `#FFCA25`, black `#15171C`, dark background `#0D1117`. Leave space around the logo at least as wide as its small antenna is tall. Don't recolor, tilt or stretch it.

## Banners

| File | Where |
|---|---|
| `github-social-preview` | GitHub: repository Settings, Social preview (under 1 MB) |
| `github-readme` | Top of a README |
| `link-preview` | A website's `og:image` |
| `x-bluesky-header`, `linkedin-profile`, `linkedin-company`, `facebook-cover`, `youtube-banner` | Profile headers. The part a profile picture covers is left empty |
| `post-wide`, `post-square`, `post-tall`, `story` | Posts |

Sizes were checked in December 2026 against [GitHub's guide](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview) and [Buffer's list](https://buffer.com/resources/social-media-image-sizes/).

## Make it again

When the app, the logo or the 3D models change, run these in `source/`:

```bash
(cd ../../app-screens && npm install)    # once
pip install bpy pillow                   # once. The Inter font has to be installed too
node build-logo.js                       # logo/, from the app's launcher icon
node build-screens.js                    # the app screens, drawn by marketing/app-screens
python3 build-pictures.py                # pictures/, with the 3D kit in marketing/kit (about 20 minutes)
node build-banners.js                    # banners/
```

`python3 build-pictures.py --draft --out /tmp/draft watch` checks one picture in a few seconds. The Node scripts need Playwright with Chromium.
