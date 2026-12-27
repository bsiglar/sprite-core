// Draws the app screens for the pictures into screens/, with the shared ../../app-screens: node build-screens.js
// First run `npm install` in marketing/app-screens. Everything on the screens is made up.
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const { chromium } = require('playwright')

const ROOT = path.join(__dirname, '../../..')
const SCREENS = path.resolve(process.env.OPENCOMS_SCREENS || path.join(ROOT, 'marketing/app-screens'))
const OUT = path.join(__dirname, 'screens')

const AGENTS = ['claude', 'chatgpt', 'grok', 'openclaw']
const face = (agent) => ({ pages: AGENTS.map((a) => ({ agent: a })), page: AGENTS.indexOf(agent) })
const REPLY = 'Two things left today: a dentist visit at 3, and dinner with Sam at 7.'
const MAIL = { from: 'Mail', title: 'Send an email', to: 'sam@example.com', about: "Email about Saturday's drive", text: "Hi Sam, are we still on for Saturday at 9? I'll bring the coffee if you bring the map." }

// name: [kind, state, does it show an agent's logo]
const screens = {
  ...Object.fromEntries(AGENTS.map((a) => [`face-${a}`, ['watch', face(a), true]])),
  answer: ['watch', { pages: [{ agent: 'claude', stage: 'reply', reply: REPLY, phone: true }, ...face('claude').pages.slice(1)], page: 0 }],
  allow: ['watch', { ask: { ...MAIL, scroll: 1 } }],
  recording: ['watch', { recording: { seconds: 754, marks: 2 } }],
  home: ['phone', {
    screen: 'home', agent: 'claude', unread: true, chat: [
      { me: true, watch: true, text: "What's left on my calendar today?" },
      { text: REPLY },
      { me: true, watch: true, text: 'When should I leave for the dentist?' },
      { text: "At 2:40. It's a 15 minute walk." },
    ],
  }, true],
  inbox: ['phone', {
    screen: 'inbox', days: [
      { day: 'Today', mail: [
        { agent: 'claude', time: '2:36 PM', text: 'The hotel wants an answer today. Should I book it?', ask: true },
        { agent: 'chatgpt', time: '1:10 PM', text: 'I found three. The 2019 is the best deal.' },
      ] },
      { day: 'Yesterday', mail: [
        { agent: 'grok', time: '9:12 PM', text: 'The report is ready. I checked all 14 pages.', read: true },
        { agent: 'openclaw', time: '6:40 PM', text: 'Backups ran fine this week.', read: true },
      ] },
    ],
  }, true],
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }

async function main() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0])
    const type = TYPES[path.extname(url)] || 'application/octet-stream'
    if (url === '/page.html') {
      res.writeHead(200, { 'content-type': type })
      return res.end('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/screens/fonts.css"><canvas></canvas>')
    }
    const [base, rest] = url.startsWith('/screens/') ? [SCREENS, url.slice(9)] : [ROOT, url]
    fs.readFile(path.join(base, rest), (error, body) => {
      res.writeHead(error ? 404 : 200, { 'content-type': type })
      res.end(body)
    })
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  const browser = await chromium.launch()
  const page = await browser.newPage()
  page.on('pageerror', (e) => { throw e })
  await page.goto(`http://127.0.0.1:${server.address().port}/page.html`)
  await page.evaluate(async () => {
    const { loadScreens } = await import('/screens/lib.js')
    await loadScreens({ root: '/' })
    window.draw = { watch: (await import('/screens/watch.js')).drawWatch, phone: (await import('/screens/phone.js')).drawPhone }
  })
  fs.rmSync(OUT, { recursive: true, force: true })
  fs.mkdirSync(OUT)
  for (const [name, [kind, state, logo]] of Object.entries(screens)) {
    for (const logos of logo ? ['letters', 'all'] : ['letters']) {
      const url = await page.evaluate(([k, s, l]) => {
        const c = document.querySelector('canvas')
        ;[c.width, c.height] = k === 'watch' ? [1200, 1200] : [1440, 3120]
        window.draw[k](c.getContext('2d'), s, { logos: l })
        return c.toDataURL()
      }, [kind, state, logos])
      fs.writeFileSync(path.join(OUT, `${name}${logos === 'all' ? '-logos' : ''}.png`), Buffer.from(url.split(',')[1], 'base64'))
    }
  }
  await browser.close()
  server.close()
}

main()
