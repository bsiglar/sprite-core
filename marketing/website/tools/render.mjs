// Makes img/*.webp (the watches) and img/share.jpg (the link preview) again.
// Needs Playwright with Chromium, ImageMagick, and once: npm i --no-save three@0.170 esbuild
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('..', import.meta.url)), tmp = mkdtempSync(join(tmpdir(), 'watches-'));
const require = createRequire(join(process.cwd(), 'x.js'));
const { chromium } = require('playwright'), esbuild = require('esbuild');
await esbuild.build({ entryPoints: [join(site, 'tools/watches.js')], bundle: true, outfile: join(tmp, 'b.js'), nodePaths: [join(process.cwd(), 'node_modules')], logLevel: 'error' });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setContent('<body>');
await page.addScriptTag({ path: join(tmp, 'b.js') });
for (const [kind, part, name] of [['dial', 'body', 'dial-body'], ['dial', 'ring', 'dial-ring'], ['slim', 'all', 'slim'], ['ring', 'all', 'ring']]) {
  const [png, radius] = await page.evaluate(([k, p]) => go(k, p), [kind, part]);
  writeFileSync(join(tmp, name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
  execFileSync('convert', [join(tmp, name + '.png'), '-quality', '86', '-define', 'webp:alpha-quality=95', '-define', 'webp:method=6', join(site, 'img', name + '.webp')]);
  console.log(name, `screen is ${(radius * 100).toFixed(1)}% of the width`); // .screen in site.css
}
const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
await card.goto(new URL('../index.html', import.meta.url).href);
await card.addStyleTag({ content: '.hero .wrap{min-height:630px!important}nav span,.dial,.say .row,#hint{display:none!important}.say p{margin-bottom:0}' });
await card.waitForTimeout(500);
await card.screenshot({ path: join(site, 'img/share.jpg'), type: 'jpeg', quality: 88 });
await browser.close();
