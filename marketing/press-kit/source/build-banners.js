// Lays out ../banners from the device pictures in ../pictures/cutouts: node build-banners.js [cutouts folder] [out folder] [--logos]
// --logos takes the "-logos" cutouts: only for drafts, or once the logos' owners said yes.
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const { lockupSvg, YELLOW } = require('./logo.js')

const LOGOS = process.argv.includes('--logos') ? '-logos' : ''
const [cutouts, out] = process.argv.slice(2).filter((a) => a !== '--logos')
const CUT = path.resolve(cutouts || path.join(__dirname, '../pictures/cutouts'))
const OUT = path.resolve(out || path.join(__dirname, '../banners'))

const HEAD = 'All your AI agents<br>on your watch.'
const SUB = 'Talk to them. Say yes or no. They can reach you.'

// text: x, y (middle of the block), width, headline size; centre: text is centred on x.
// art: [cutout, middle x, middle y, height], drawn in order. All in the picture's own pixels.
const banners = {
  'github-social-preview-1280x640': { text: [72, 320, 640, 66], art: [['watch-phone', 955, 325, 500]] },
  'link-preview-1200x630': { text: [66, 315, 600, 62], art: [['watch-phone', 895, 320, 490]] },
  'github-readme-1600x500': { text: [90, 250, 760, 70], art: [['trio', 1190, 262, 430]] },
  'x-bluesky-header-1500x500': { text: [90, 178, 760, 58], art: [['trio', 1115, 262, 420]] }, // the profile picture covers the lower left
  'linkedin-profile-1584x396': { text: [560, 198, 500, 46], art: [['trio', 1275, 204, 310]] }, // same, further in
  'linkedin-company-1128x191': { text: [340, 96, 420, 30], art: [['trio', 960, 100, 176]], short: true },
  'facebook-cover-1702x630': { text: [330, 270, 700, 64], art: [['watch-phone', 1240, 318, 500]] },
  'youtube-banner-2560x1440': { text: [560, 720, 800, 66], art: [['trio', 1660, 724, 410]] }, // text stays in the middle 1546 x 423
  'post-wide-1600x900': { text: [80, 450, 740, 80], art: [['watch-phone', 1200, 455, 640]] },
  'post-square-1080x1080': { text: [540, 235, 920, 84], centre: true, art: [['trio', 540, 740, 470]] },
  'post-tall-1080x1350': { text: [540, 270, 920, 88], centre: true, art: [['watch-phone', 540, 890, 740]] },
  'story-1080x1920': { text: [540, 520, 900, 92], centre: true, art: [['watch-phone', 540, 1160, 780]] }, // top and bottom 310 stay free
}

const data = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`

function html(b, w, h) {
  const [x, y, width, size] = b.text
  const art = b.art.map(([cut, cx, cy, height]) =>
    `<img src="${data(path.join(CUT, `${cut}${LOGOS}.png`))}" style="left:${cx}px;top:${cy}px;height:${height}px">`).join('')
  const [, ax, ay, ah] = b.art[0]
  return `<!doctype html><meta charset="utf-8"><style>
    *{margin:0;box-sizing:border-box}
    body{width:${w}px;height:${h}px;overflow:hidden;position:relative;color:#fff;font-family:"Inter Display",Inter,sans-serif;
      background:radial-gradient(circle at ${ax}px ${ay + ah * 0.1}px,#2B3546 0,#161C26 ${Math.round(ah * 0.62)}px,#0D1117 ${Math.round(ah * 1.15)}px)}
    img{position:absolute;transform:translate(-50%,-50%)}
    .t{position:absolute;left:${x}px;top:${y}px;width:${width}px;transform:translate(${b.centre ? '-50%' : '0'},-50%);${b.centre ? 'text-align:center' : ''}}
    svg{display:inline-block;height:${size * 0.92}px;width:auto;margin-bottom:${size * 0.42}px}
    h1{font-size:${size}px;line-height:1.06;font-weight:700;letter-spacing:-.028em}
    p{font-size:${size * 0.4}px;line-height:1.35;font-weight:500;color:#B9C3D1;margin-top:${size * 0.36}px;letter-spacing:-.005em}
  </style>${art}<div class="t">${b.short ? '' : lockupSvg(YELLOW, '#FFFFFF')}<h1>${HEAD}</h1>${b.short ? '' : `<p>${SUB}</p>`}</div>`
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true })
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage()
  for (const [name, b] of Object.entries(banners)) {
    const [w, h] = name.match(/(\d+)x(\d+)$/).slice(1).map(Number)
    await page.setViewportSize({ width: w, height: h })
    await page.setContent(html(b, w, h), { waitUntil: 'load' })
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode()).concat(document.fonts.ready)))
    await page.screenshot({ path: path.join(OUT, `${name}${LOGOS}.jpg`), type: 'jpeg', quality: 93 })
  }
  await browser.close()
}

main()
