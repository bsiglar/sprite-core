// Draws the pictures of the articles that show the app or how the agents connect.
// Run: node marketing/articles/make-pictures.mjs [--logos all] [folder]
// Without --logos no company's logo is in them, so they can go public. With it the agents' logos show:
// keep those out of the repository until the owners said yes.
// Needs Playwright, the Inter fonts, and `npm install` once in marketing/app-screens.
import { createReadStream, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
const { chromium } = createRequire(import.meta.url)("playwright");

const { values: { logos }, positionals: [out = fileURLToPath(new URL("images/", import.meta.url))] } = parseArgs({ allowPositionals: true, options: { logos: { type: "string" } } });
const repo = fileURLToPath(new URL("../../", import.meta.url));

const watch = ({ ask, ...page }, size) => `<canvas class="w" data-state="${encodeURIComponent(JSON.stringify({ pages: [page], ask }))}" width="900" height="900" style="width:${size}px;height:${size}px"></canvas>`;
const under = (page, size, words) => `<figure>${watch(page, size)}<figcaption>${words}</figcaption></figure>`;
const answer = (agent, reply) => ({ agent, stage: "reply", reply, phone: true });
const cover = (title, picture) => [1000, 420, `<div class="cover"><div style="flex:1"><div class="y" style="font-weight:600;font-size:20px;margin-bottom:16px">OpenComs</div><h1 style="font-size:46px">${title}</h1></div>${picture}</div>`];
const way = (title, names) => `<div class="card" style="padding:20px 24px"><b style="font-size:21px">${title}</b><p style="font-size:18px;margin-top:6px;line-height:1.4">${names}</p></div>`;

const four = [["claude", "Claude", "All tests pass now."], ["chatgpt", "ChatGPT", "Take the train at 6:10."], ["grok", "Grok", "The report is ready."], ["openclaw", "OpenClaw", "Backups ran fine."]];
const PICTURES = {
  "cover-agents": cover("One app, many AI agents", `<div class="four">${four.map(([id, name, says]) => (logos ? watch({ agent: id }, 172) : under(answer(id, says), 150, name))).join("")}</div>`),
  "cover-start": cover("Your agents on your watch, step by step", `<div class="card mono" style="font-size:24px;padding:30px 34px"><span style="color:#68d391">$</span> npx opencoms</div>${watch(logos ? { agent: "claude" } : answer("claude", "Hi! Good to hear you."), 200)}`),
  talk: [1500, 760, `<div style="padding:60px 80px"><h1 style="font-size:54px">Hold, ask, let go</h1><p style="font-size:26px;margin-top:14px">The answer comes back as voice and text.</p><div style="display:flex;justify-content:space-around;margin-top:70px">${[
    ...(logos ? [[{ agent: "claude" }, "Pick an agent"]] : []),
    [{ agent: "claude", stage: "you", said: "What's left on my calendar today?", listening: true, level: 0.6 }, "Hold and talk"],
    [{ agent: "claude", stage: "you", said: "What's left on my calendar today?", listening: true, released: true, level: 0 }, "Let go"],
    [answer("claude", "Two things left today: a dentist visit at 3, and dinner with Sam at 7."), "Hear the answer"],
  ].map(([page, words]) => under(page, logos ? 300 : 340, words)).join("")}</div></div>`],
  hero: [1500, 760, `<div style="padding:60px 80px"><h1 style="font-size:54px">All your AI agents on your watch.<br>And they can reach you.</h1><div style="display:flex;justify-content:space-around;margin-top:60px">${[
    logos ? { agent: "claude", listening: true, level: 0.6 } : { agent: "claude", stage: "you", said: "What's left on my calendar today?", listening: true, level: 0.6 },
    answer("claude", "Two things left today: a dentist visit at 3, and dinner with Sam at 7."),
    { agent: "claude", ask: { from: "Mail", title: "Send an email", to: "sam@example.com", about: "Email about Saturday's drive", text: "Hi Sam, are we still on for Saturday at 9? I'll bring the coffee if you bring the map." } },
  ].map((page) => watch(page, 370)).join("")}</div></div>`],
  adapters: [1500, 700, `<div style="padding:60px 70px"><h1 style="font-size:50px">One app, four ways in</h1><p style="font-size:25px;margin-top:12px">Each agent keeps its own tool. Your phone and watch see one kind of message.</p><div style="display:flex;align-items:center;gap:26px;margin-top:44px"><div class="card box"><b>Watch and phone</b><p>one inbox, one way to talk</p></div><span class="y" style="font-size:40px">⟷</span><div class="card box" style="border-color:#fcc92e99"><b>Bridge</b><p>on your computer, one adapter per agent</p></div><span class="y" style="font-size:40px">⟷</span><div style="flex:1;display:grid;gap:16px">${way("Command line tools", "Claude Code, Codex, Grok Build, GitHub Copilot, Gemini, OpenCode, Kimi Code")}${way("Local servers", "OpenClaw, Hermes, Ollama, LM Studio")}${way("Web APIs", "ChatGPT, OpenRouter")}</div></div><div class="card" style="margin-top:34px;padding:22px 28px;border-style:dashed;display:flex;align-items:baseline;gap:20px"><b style="font-size:21px;white-space:nowrap">Agents that run elsewhere</b><p style="font-size:19px">reach your phone over MCP, through the relay instead of the bridge</p></div></div>`],
};

const CSS = `*{box-sizing:border-box;margin:0}
body{height:100vh;overflow:hidden;font-family:Inter,sans-serif;color:#f4f6fa;background:radial-gradient(ellipse at 55% 75%,#1a2333 0,#0d1118 65%)}
h1{font-family:"Inter Display",Inter,sans-serif;font-weight:700;letter-spacing:-.025em;line-height:1.08}
p,figcaption{color:#a9b4c4}
figure{text-align:center}figcaption{font-size:15px;margin-top:6px}
.y{color:#fcc92e}.mono{font-family:"JetBrains Mono","DejaVu Sans Mono",monospace}
.card{background:#171d28;border:1.5px solid #2b3646;border-radius:22px;padding:26px}
.box{width:270px;text-align:center;padding:50px 24px}.box b{font-size:30px}.box p{font-size:20px;margin-top:12px}
.w{border-radius:50%;border:8px solid #07090c;outline:2px solid #4b586b;background:#000}
.cover{display:flex;height:420px;padding:0 56px;align-items:center;gap:36px}.four{display:grid;grid-template-columns:1fr 1fr;gap:14px 26px}`;

const TYPES = { ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (path === "/") return res.setHeader("Content-Type", "text/html").end("");
  res.setHeader("Content-Type", TYPES[extname(path)] ?? "application/octet-stream");
  createReadStream(join(repo, path)).on("error", () => { res.statusCode = 404; res.end(); }).pipe(res);
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const [name, [width, height, html]] of Object.entries(PICTURES)) {
  const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: width === 1000 ? 2 : 1.2 });
  await tab.goto(`http://127.0.0.1:${server.address().port}/`);
  await tab.setContent(`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/marketing/app-screens/fonts.css"><style>${CSS}${name === "talk" ? "figcaption{font-size:26px;margin-top:20px}" : ""}</style>${html}`, { waitUntil: "load" });
  await tab.evaluate(async (logos) => {
    const [{ loadScreens }, { drawWatch }] = await Promise.all(["lib", "watch"].map((f) => import(`/marketing/app-screens/${f}.js`)));
    await loadScreens({ root: "/" });
    for (const c of document.querySelectorAll("canvas")) drawWatch(c.getContext("2d"), JSON.parse(decodeURIComponent(c.dataset.state)), { logos });
    await document.fonts.ready;
  }, logos ?? "cleared");
  await tab.screenshot({ path: join(out, `${name}.jpg`), type: "jpeg", quality: 90 });
}
await browser.close();
server.close();
