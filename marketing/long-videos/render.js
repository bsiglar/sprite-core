// Makes the long videos: node render.js [tour …] [--scenes a,b] [--stills 1,3.5] [--cover] [--sound] [--effects] [--logos all|letters|cleared] [--out folder]
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import esbuild from 'esbuild';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../..');
const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: { logos: { type: 'string', default: 'all' }, out: { type: 'string', default: join(here, 'dist') }, scenes: { type: 'string' }, stills: { type: 'string' }, cover: { type: 'boolean' }, sound: { type: 'boolean' }, effects: { type: 'boolean' }, fps: { type: 'string', default: '30' } },
});
const fps = +o.fps, size = { width: 1920, height: 1080, logos: o.logos }, python = process.env.VOICE_PYTHON || 'python3';
const VOICES = { me: ['af_heart', 1.0], you: ['am_michael', 1.05], agent: ['bf_emma', 1.0] }; // who tells, who asks, who answers
const alias = { three: join(here, 'node_modules/three') }, nodePaths = [join(here, 'node_modules')], work = join(o.out, 'work');
mkdirSync(join(work, 'voice'), { recursive: true });
const build = (entry, more) => esbuild.build({ entryPoints: [join(here, entry)], bundle: true, alias, nodePaths, ...more });

// the words are needed before the browser opens: they decide how long everything is
await build('films/index.js', { format: 'esm', outfile: join(work, 'films.mjs') });
const { default: films } = await import(pathToFileURL(resolve(work, 'films.mjs')));
const ids = positionals.length ? positionals : Object.keys(films);
for (const id of ids) if (!films[id]) throw new Error(`No film called ${id}. There are: ${Object.keys(films).join(', ')}`);
const SAY = [[/OpenComs/g, 'Open Comms'], [/OpenClaw/g, 'Open Claw'], [/\bOK\b/g, 'okay']]; // how it is said, not how it is written
const heard = (l) => SAY.reduce((s, [a, b]) => s.replace(a, b), l.say);
const fileOf = (l) => { const [voice, speed] = VOICES[l.voice ?? 'me']; return { voice, speed, text: heard(l), file: createHash('sha1').update(`${voice}|${speed}|${heard(l)}`).digest('hex').slice(0, 16) + '.wav' }; };
const missing = ids.flatMap((id) => films[id].scenes.flatMap((s) => s.say.map(fileOf))).filter((l) => !existsSync(join(work, 'voice', l.file)));
const run = (cmd, args) => { const r = spawnSync(cmd, args, { stdio: 'inherit' }); if (r.status) throw new Error(`${cmd} ${args[0]} failed`); };
if (missing.length) {
  writeFileSync(join(work, 'say.json'), JSON.stringify(missing));
  run(python, [join(here, 'voice.py'), join(work, 'say.json'), join(work, 'voice')]);
}
const lengthOf = (file) => { const b = readFileSync(file); return b.readUInt32LE(b.indexOf('data') + 4) / b.readUInt32LE(28); }; // of a wav
const secondsOf = (film) => film.scenes.map((s) => s.say.map((l) => lengthOf(join(work, 'voice', fileOf(l).file))));

const { outputFiles: [bundle] } = await build('player.js', { write: false, format: 'iife' });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.json': 'application/json' };
const server = createServer((q, r) => {
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (path.endsWith('/player.bundle.js')) return r.writeHead(200, { 'content-type': TYPES['.js'] }).end(bundle.contents);
  const file = join(root, path);
  if (!file.startsWith(root + '/') || !existsSync(file)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const url = `http://127.0.0.1:${server.address().port}/marketing/long-videos/index.html`;
const browsers = await Promise.all(Array.from({ length: o.sound || o.cover ? 1 : Math.min(4, cpus().length) }, () => chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })));
const picture = (s) => Buffer.from(s.split(',')[1], 'base64');
async function open(browser, id) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(id, e.message));
  await page.goto(url);
  const scenes = await page.evaluate((a) => window.openFilm(a), { id, seconds: secondsOf(films[id]), ...size });
  return { scenes, close: () => page.close(), cover: async () => picture(await page.evaluate(() => window.drawCover())), frame: async (i, t) => picture(await page.evaluate(([a, b]) => window.drawAt(a, b), [i, t])) };
}
/** Pictures in order, however the pages take turns. */
async function inOrder(pages, count, make, write) {
  const waiting = new Map();
  let next = 0, wrote = 0;
  await Promise.all(pages.map(async (p) => {
    while (next < count) {
      const i = next++;
      waiting.set(i, await make(p, i));
      while (waiting.has(wrote)) { const f = waiting.get(wrote); waiting.delete(wrote++); await write(f); }
    }
  }));
}
const H264 = ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
const stamp = (t, comma) => { const ms = Math.round(t * 1000), p = (n, w = 2) => String(n).padStart(w, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${comma}${p(ms % 1000, 3)}`; };

for (const id of ids) {
  const pages = await Promise.all(browsers.map((b) => open(b, id))), { scenes } = pages[0], film = films[id];
  const only = o.scenes?.split(',');
  if (o.stills) { // seconds within each scene; a minus counts from its end
    for (const [i, s] of scenes.entries()) {
      if (only && !only.includes(s.id)) continue;
      const times = o.stills.split(',').map((t) => (+t < 0 ? s.duration + +t : +t)).filter((t) => t < s.duration);
      await Promise.all(pages.map(async (p, n) => { for (let k = n; k < times.length; k += pages.length) writeFileSync(join(o.out, `${id}-${String(i).padStart(2, '0')}-${s.id}-${times[k].toFixed(2).padStart(5, '0')}.jpg`), await p.frame(i, times[k])); }));
    }
  } else if (o.cover) writeFileSync(join(o.out, `${id}-cover.jpg`), await pages[0].cover());
  else {
    const parts = scenes.map((s, i) => join(work, `${id}-${o.logos}-${String(i).padStart(2, '0')}-${s.id}.mp4`));
    if (!o.sound) for (const [i, s] of scenes.entries()) {
      if (only && !only.includes(s.id)) continue;
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', ...H264, '-video_track_timescale', '15360', `${parts[i]}.new.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
      const ended = new Promise((ok, no) => ff.on('close', (c) => (c ? no(new Error(`ffmpeg ${c}`)) : ok())));
      await inOrder(pages, Math.round(s.duration * fps), (p, n) => p.frame(i, n / fps), async (f) => { if (!ff.stdin.write(f)) await new Promise((ok) => ff.stdin.once('drain', ok)); });
      ff.stdin.end();
      await ended;
      renameSync(`${parts[i]}.new.mp4`, parts[i]);
      console.log(`${id}: ${s.id}, ${s.duration.toFixed(1)} s`);
    }
    const lost = parts.filter((p) => !existsSync(p));
    if (lost.length) { console.log(`Still to render: ${lost.join(', ')}`); await Promise.all(pages.map((p) => p.close())); continue; }
    let start = 0;
    const srt = [], chapters = [];
    for (const [i, s] of scenes.entries()) {
      const name = film.scenes[i].part ?? film.scenes[i].chapter?.replace(/^\d+\s+/, '') ?? (i ? null : 'Start'), last = chapters.at(-1);
      if (name && last && start - last[0] < 10) last[1] += ` / ${name}`; // YouTube wants 10 seconds or more for each
      else if (name) chapters.push([start, name]);
      s.lines.forEach((l, k) => srt.push(`${srt.length + 1}\n${stamp(start + l.at, ',')} --> ${stamp(start + l.end + 0.15, ',')}\n${film.scenes[i].say[k].say}\n`));
      start += s.duration;
    }
    const base = join(o.out, id + (o.logos === 'all' ? '' : `-${o.logos}`) + (o.effects ? '-effects' : '')), wav = join(work, `${id}.wav`);
    writeFileSync(join(work, `${id}.json`), JSON.stringify({ duration: start, scenes: scenes.map((s, i) => ({ ...s, ends: s.ends ?? null, cut: !!film.scenes[i].cut, lines: s.lines.map((l, k) => ({ ...l, file: resolve(work, 'voice', fileOf(film.scenes[i].say[k]).file) })) })) }));
    run(python, [join(here, 'sound.py'), join(work, `${id}.json`), wav, ...(o.effects ? ['--effects'] : [])]);
    writeFileSync(join(work, `${id}.txt`), parts.map((p) => `file '${resolve(p)}'`).join('\n'));
    // -14 LUFS is what YouTube plays things at
    run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(work, `${id}.txt`), '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', `${base}.mp4`]);
    writeFileSync(`${base}.srt`, srt.join('\n'));
    writeFileSync(`${base}-chapters.txt`, chapters.map(([t, n]) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} ${n}`).join('\n') + '\n');
    console.log(`${base}.mp4, ${start.toFixed(1)} s`);
  }
  await Promise.all(pages.map((p) => p.close()));
}
await Promise.all(browsers.map((b) => b.close()));
server.close();
