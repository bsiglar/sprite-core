// Writes ../logo from the app's launcher icon: node build-logo.js (needs Playwright with Chromium).
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const { markSvg, iconSvg, lockupSvg, BLACK, YELLOW } = require('./logo.js')

const OUT = path.join(__dirname, '../logo')
const files = {
  'icon-rounded': [iconSvg('rounded'), [1024, 512, 256, 128, 64, 32]],
  'icon-square': [iconSvg('square'), [1024, 512, 400]],
  'icon-circle': [iconSvg('circle'), [512]],
  'mark-yellow': [markSvg(YELLOW), [1024]],
  'mark-black': [markSvg(BLACK), [1024]],
  'mark-white': [markSvg('#FFFFFF'), [1024]],
  'logo-on-dark': [lockupSvg(YELLOW, '#FFFFFF'), [2000]],
  'logo-on-light': [lockupSvg(BLACK, BLACK), [2000]],
  'logo-white': [lockupSvg('#FFFFFF', '#FFFFFF'), [2000]],
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true })
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage()
  for (const [name, [svg, sizes]] of Object.entries(files)) {
    fs.writeFileSync(path.join(OUT, `${name}.svg`), svg)
    const [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/).map(Number)
    for (const size of sizes) { // the longer side, in pixels
      const k = size / Math.max(w, h)
      const [pw, ph] = [Math.round(w * k), Math.round(h * k)]
      await page.setViewportSize({ width: pw, height: ph })
      await page.setContent(`<style>*{margin:0}svg{display:block;width:${pw}px;height:${ph}px}</style>${svg}`)
      await page.screenshot({ path: path.join(OUT, `${name}-${size}.png`), omitBackground: true })
    }
  }
  await browser.close()
}

main()
