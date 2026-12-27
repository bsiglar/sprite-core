// node shoot.js <folder> <seconds...>: pictures of a scene at those moments, in <folder>/out. The folder has a scene.js and an index.html like example/.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize, relative, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const [folder = 'example', ...times] = process.argv.slice(2);
const root = resolve(import.meta.dirname, '../..'), dir = resolve(folder), chromium = createRequire(import.meta.url)('playwright').chromium;
await build({ entryPoints: [join(dir, 'scene.js')], bundle: true, format: 'iife', outfile: join(dir, 'bundle.js'), logLevel: 'error', nodePaths: [join(import.meta.dirname, 'node_modules')] });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
const server = createServer(async (q, r) => {
  try {
    const b = await readFile(join(root, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))));
    r.writeHead(200, { 'content-type': types[extname(new URL(q.url, 'http://x').pathname)] ?? 'application/octet-stream' }).end(b);
  } catch { r.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise(ok => server.on('listening', ok));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1920 } });
  page.on('pageerror', e => console.error(e.message));
  page.on('console', m => m.type() === 'error' && console.error(m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/${relative(root, dir)}/index.html`);
  await page.evaluate(() => window.ready);
  await mkdir(join(dir, 'out'), { recursive: true });
  for (const t of times) {
    const s = Date.now();
    await page.evaluate(t => window.frame(t), +t);
    await page.locator('canvas').first().screenshot({ path: join(dir, 'out', `${t}.png`) });
    console.log(t, Date.now() - s, 'ms');
  }
} finally { await browser.close(); server.close(); }
