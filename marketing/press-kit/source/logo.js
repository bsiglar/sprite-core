// The OpenComs logo as SVG strings. The shapes are read from the app's own launcher icon, so the kit can't drift from it.
const fs = require('node:fs')
const path = require('node:path')

const RES = path.join(__dirname, '../../../apps/android/phone/src/main/res/drawable')
const BLACK = '#15171C'
const YELLOW = '#FFCA25'

function shapes() {
  const xml = fs.readFileSync(path.join(RES, 'ic_launcher_foreground.xml'), 'utf8')
  return [...xml.matchAll(/<path([\s\S]*?)\/>/g)].map(([, a]) => ({
    d: a.match(/pathData="([^"]+)"/)[1],
    stroke: a.match(/strokeWidth="([^"]+)"/)?.[1],
    evenOdd: /fillType="evenOdd"/.test(a),
  }))
}

/** The bare mark in one colour, in the icon's 108-unit space. */
function mark(color) {
  return shapes().map((s) => `<path d="${s.d}" fill="${color}"${s.evenOdd ? ' fill-rule="evenodd"' : ''}` +
    `${s.stroke ? ` stroke="${color}" stroke-width="${s.stroke}" stroke-linejoin="round"` : ''}/>`).join('')
}

const svg = (box, w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w}" height="${h}">${body}</svg>\n`

/** The mark alone, on nothing. */
const markSvg = (color) => svg('26 22 56 64.5', 560, 645, mark(color))

/** The app icon. shape: 'rounded', 'square' or 'circle'. The visible part of an adaptive icon is the middle 72 units. */
function iconSvg(shape) {
  const xml = fs.readFileSync(path.join(RES, 'ic_launcher_background.xml'), 'utf8')
  const [, top] = xml.match(/startColor="#FF(\w{6})"/)
  const [, bottom] = xml.match(/endColor="#FF(\w{6})"/)
  const r = { rounded: 16.5, square: 0, circle: 36 }[shape]
  return svg('18 18 72 72', 720, 720,
    `<defs><linearGradient id="b" x1="0" y1="18" x2="0" y2="90" gradientUnits="userSpaceOnUse"><stop stop-color="#${top}"/><stop offset="1" stop-color="#${bottom}"/></linearGradient></defs>` +
    `<rect x="18" y="18" width="72" height="72" rx="${r}" fill="url(#b)"/>${mark(YELLOW)}`)
}

/** The mark with the name next to it. The word's capitals line up with the radio's body. */
function lockupSvg(markColor, textColor) {
  const word = require('./wordmark.json')
  const scale = 32 / word.cap // the body is 32 units tall
  const x = 88
  const right = x + word.box[2] * scale
  return svg(`26 22 ${(right - 24).toFixed(2)} 64.5`, Math.round((right - 24) * 10), 645,
    `${mark(markColor)}<path transform="translate(${x} 73) scale(${scale.toFixed(4)})" fill="${textColor}" d="${word.d}"/>`)
}

module.exports = { mark, markSvg, iconSvg, lockupSvg, BLACK, YELLOW }
