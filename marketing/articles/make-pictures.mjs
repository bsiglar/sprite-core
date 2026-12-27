// Draws the pictures and moving pictures of the articles that show the app or how the agents connect.
// Run: node marketing/articles/make-pictures.mjs [--logos all] [folder]
// Without --logos no company's logo is in them, so they can go public. With it the agents' logos show:
// keep those out of the repository until the owners said yes.
// The moving ones are GIFs, because Medium and DEV play those without a video site.
// Needs Playwright, ffmpeg, the Inter fonts, and `npm install` once in marketing/app-screens.
import { execFileSync } from "node:child_process";
import { createReadStream, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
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
  "codex-time": [1500, 560, `<div style="padding:60px 80px"><h1 style="font-size:50px">Asking Codex “Who are you?”</h1><p style="font-size:25px;margin-top:12px">Same question, same computer, measured once each.</p>${[["Before", "34 s", 34, "#4b586b", "A new process, deep thinking, a web search"], ["After", "4.4 s", 4.4, "#fcc92e", "Process kept open, little thinking"]].map(([when, time, seconds, color, why]) => `<div style="display:flex;align-items:center;gap:28px;margin-top:44px"><b style="width:120px;font-size:28px">${when}</b><div style="flex:1"><div style="display:flex;align-items:center;gap:20px"><div style="height:56px;width:${(seconds / 34) * 960}px;border-radius:10px;background:${color}"></div><b style="font-size:36px;white-space:nowrap">${time}</b></div><p style="font-size:22px;margin-top:10px">${why}</p></div></div>`).join("")}</div>`],
  adapters: [1500, 700, `<div style="padding:60px 70px"><h1 style="font-size:50px">One app, four ways in</h1><p style="font-size:25px;margin-top:12px">Each agent keeps its own tool. Your phone and watch see one kind of message.</p><div style="display:flex;align-items:center;gap:26px;margin-top:44px"><div class="card box"><b>Watch and phone</b><p>one inbox, one way to talk</p></div><span class="y" style="font-size:40px">⟷</span><div class="card box" style="border-color:#fcc92e99"><b>Bridge</b><p>on your computer, one adapter per agent</p></div><span class="y" style="font-size:40px">⟷</span><div style="flex:1;display:grid;gap:16px">${way("Command line tools", "Claude Code, Codex, Grok Build, GitHub Copilot, Gemini, OpenCode, Kimi Code")}${way("Local servers", "OpenClaw, Hermes, Ollama, LM Studio")}${way("Web APIs", "ChatGPT, OpenRouter")}</div></div><div class="card" style="margin-top:34px;padding:22px 28px;border-style:dashed;display:flex;align-items:baseline;gap:20px"><b style="font-size:21px;white-space:nowrap">Agents that run elsewhere</b><p style="font-size:19px">reach your phone over MCP, through the relay instead of the bridge</p></div></div>`],
};

const said = "What's left on my calendar today?", told = "Two things left today: a dentist visit at 3, and dinner with Sam at 7.";
const mail = { agent: "openclaw", badge: !!logos, from: "Mail", title: "Send an email", to: "sam@example.com", text: "Hi Sam, still on for Saturday at 9? I'll bring the coffee." };
const ramp = (t, from, len) => Math.min(1, Math.max(0, (t - from) / len));
const smooth = (k) => k * k * (3 - 2 * k);
// Seconds, then what the watch shows and the words next to it at each moment.
const CLIPS = {
  dial: [7.5, (t) => {
    const page = [2, 4.5, 7.05].reduce((p, at) => p + smooth(ramp(t, at, 0.45)), 0);
    const pages = [["claude", "All tests pass now."], ["chatgpt", "Take the train at 6:10."], ["grok", "The report is ready."], ["claude", "All tests pass now."]].map(([id, says]) => answer(id, says));
    return [{ pages, page }, ["Claude", "ChatGPT", "Grok", "Claude"][Math.round(page)], "Turn the dial for the next one"];
  }],
  talk: [8.5, (t) => {
    if (t < 3.4) return [{ pages: [{ agent: "claude", stage: "you", said, saidShown: Math.round(said.length * ramp(t, 0.5, 2.4)), listening: true, level: 0.45 + 0.35 * Math.sin(t * 9) * Math.sin(t * 3.7) }] }, "Hold and talk", "Your words appear as you speak"];
    if (t < 4.6) return [{ pages: [{ agent: "claude", stage: "you", said, listening: true, released: true, level: 0 }] }, "Let go", "That sends it to the agent on your computer"];
    return [{ pages: [{ ...answer("claude", told), from: "you", said, k: ramp(t, 4.6, 0.35) }] }, "Hear the answer", "The start is read aloud. The rest is on your phone"];
  }],
  allow: [7, (t) => {
    const pressed = ramp(t, 4, 0.15) * (1 - ramp(t, 4.3, 0.2));
    const later = t > 4.4;
    return [{ press: { allow: pressed }, ask: { ...mail, ...(later ? { note: "Sending…" } : {}) } }, later ? "Allowed" : "An agent wants to send an email", later ? "Now it goes out" : "You see who gets it and what it says"];
  }],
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
  await tab.setContent(`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/marketing/app-screens/fonts.css"><style>${CSS}</style>${html}`, { waitUntil: "load" });
  await tab.evaluate(async (logos) => {
    const [{ loadScreens }, { drawWatch }] = await Promise.all(["lib", "watch"].map((f) => import(`/marketing/app-screens/${f}.js`)));
    await loadScreens({ root: "/" });
    for (const c of document.querySelectorAll("canvas")) drawWatch(c.getContext("2d"), JSON.parse(decodeURIComponent(c.dataset.state)), { logos });
    await document.fonts.ready;
  }, logos ?? "cleared");
  await tab.screenshot({ path: join(out, `${name}.jpg`), type: "jpeg", quality: 90 });
}
const FPS = 20;
for (const [name, [seconds, at]] of Object.entries(CLIPS)) {
  const tab = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await tab.goto(`http://127.0.0.1:${server.address().port}/`);
  // One flat colour behind it: a GIF has 256, and a gradient would show bands.
  await tab.setContent(`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/marketing/app-screens/fonts.css"><canvas width="960" height="540"></canvas>`, { waitUntil: "load" });
  await tab.evaluate(async () => {
    const [{ loadScreens }, { drawWatch }] = await Promise.all(["lib", "watch"].map((f) => import(`/marketing/app-screens/${f}.js`)));
    await loadScreens({ root: "/" });
    await Promise.all(["700 50px Inter", "400 25px Inter"].map((f) => document.fonts.load(f)));
    const page = document.querySelector("canvas"), x = page.getContext("2d"), face = new OffscreenCanvas(440, 440);
    const lines = (s, max) => s.split(" ").reduce((all, w) => { const next = `${all.at(-1)} ${w}`.trim(); return x.measureText(next).width > max ? [...all, w] : [...all.slice(0, -1), next]; }, [""]);
    window.frame = (state, title, words, logos) => {
      x.fillStyle = "#0d1118"; x.fillRect(0, 0, 960, 540);
      let y = 0;
      x.font = "700 50px Inter"; const big = lines(title, 390);
      x.font = "400 25px Inter"; const small = lines(words, 390);
      y = 270 - (big.length * 56 + 12 + small.length * 34) / 2 + 44;
      x.font = "700 50px Inter"; x.fillStyle = "#f4f6fa"; for (const l of big) { x.fillText(l, 64, y); y += 56; }
      y -= 4; x.font = "400 25px Inter"; x.fillStyle = "#a9b4c4"; for (const l of small) { x.fillText(l, 64, y); y += 34; }
      drawWatch(face.getContext("2d"), state, { logos });
      x.fillStyle = "#4b586b"; x.beginPath(); x.arc(700, 270, 232, 0, 7); x.fill();
      x.fillStyle = "#07090c"; x.beginPath(); x.arc(700, 270, 229, 0, 7); x.fill();
      x.save(); x.beginPath(); x.arc(700, 270, 220, 0, 7); x.clip(); x.drawImage(face, 480, 50); x.restore();
      return page.toDataURL("image/png").slice(22);
    };
  });
  const frames = mkdtempSync(join(tmpdir(), "clip-"));
  for (let i = 0; i < seconds * FPS; i++) {
    const [state, title, words] = at(i / FPS);
    const png = await tab.evaluate(([a, b, c, d]) => window.frame(a, b, c, d), [{ t: i / FPS, ...state }, title, words, logos ?? "cleared"]);
    writeFileSync(join(frames, `${String(i).padStart(4, "0")}.png`), Buffer.from(png, "base64"));
  }
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(frames, "%04d.png"), "-filter_complex", "split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "-loop", "0", join(out, `${name}.gif`)]);
  rmSync(frames, { recursive: true });
  await tab.close();
}
await browser.close();
server.close();
