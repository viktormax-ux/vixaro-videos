// Рендер: node render.mjs <clip.html> <out.mp4> [--fps 30] [--audio voice.mp3] [--still 3.2,out.png]
// Отваря страницата в Chromium (Playwright), вика window.renderAt(t) за всеки кадър,
// снима 1080x1920 и подава кадрите на ffmpeg. Без --audio слага тих аудио запис.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }

const args = process.argv.slice(2);
const html = path.resolve(args[0]);
const out = args[1] ? path.resolve(args[1]) : null;
const opt = (k, d) => { const i = args.indexOf(k); return i > -1 ? args[i + 1] : d; };
const fps = Number(opt('--fps', 30));
const audio = opt('--audio', null);
const stills = opt('--still', null);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => { console.error('pageerror', e); process.exitCode = 1; });
await page.goto(pathToFileURL(html).href);
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => window.READY && window.READY());
const duration = await page.evaluate(() => window.DURATION);

if (stills) {
  // --still "0,a.png;3.5,b.png"
  for (const pair of stills.split(';')) {
    const [t, file] = pair.split(',');
    await page.evaluate((x) => window.renderAt(x), Number(t));
    await page.screenshot({ path: path.resolve(file), type: 'png' });
  }
  await browser.close();
  process.exit(process.exitCode || 0);
}

const frames = Math.round(duration * fps);
const ff = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-'];
if (audio) ff.push('-i', path.resolve(audio));
else ff.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');
if (audio) ff.push('-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,apad');
ff.push('-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p',
  '-profile:v', 'high', '-r', String(fps), '-c:a', 'aac', '-b:a', '192k', '-t', String(duration),
  '-movflags', '+faststart', out);
const enc = spawn('ffmpeg', ff, { stdio: ['pipe', 'inherit', 'inherit'] });
const t0 = Date.now();
for (let i = 0; i < frames; i++) {
  await page.evaluate((x) => window.renderAt(x), i / fps);
  const buf = await page.screenshot({ type: 'png' });
  if (!enc.stdin.write(buf)) await new Promise((r) => enc.stdin.once('drain', r));
  if (i % 60 === 0) process.stderr.write(`${path.basename(out)} ${i}/${frames} ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
}
enc.stdin.end();
await new Promise((r) => enc.on('close', r));
await browser.close();
console.log(`done ${out} (${frames} frames, ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
