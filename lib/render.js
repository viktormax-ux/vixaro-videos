#!/usr/bin/env node
/* Vixaro frame renderer.
   node lib/render.js <comp.html> <out.mp4> [--audio a.wav] [--samples 4] [--workers 3]
                      [--fps 30] [--w 1080] [--h 1920] [--from 0] [--to dur]
   node lib/render.js <comp.html> --stills 0.5,2,4.1 --out sheet.png   (contact sheet)
   Each frame = `samples` seeks across a 180° shutter, averaged by ffmpeg (tmix) → motion blur.
   A comp may define window.__blur(t) → false for still frames (one capture, reused). */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; };
const comp = path.resolve(argv[0]);
const W = +opt('w', 1080), H = +opt('h', 1920), FPS = +opt('fps', 30);
const K = +opt('samples', 4), WORKERS = +opt('workers', 3);
const SCRATCH = process.env.SCRATCH || '/tmp/claude-0/s/018193726911/scratchpad';

async function openPage(browser) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('[page error]', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('[console]', m.text()); });
  await page.goto('file://' + comp);
  await page.evaluate(() => window.__ready);
  const cdp = await page.context().newCDPSession(page);
  const shot = async (t, file, fmt = 'jpeg') => {
    await page.evaluate(t => window.__seek(t), t);
    const r = await cdp.send('Page.captureScreenshot', fmt === 'jpeg'
      ? { format: 'jpeg', quality: 93, optimizeForSpeed: true }
      : { format: 'png' });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  };
  return { page, shot };
}

async function stills() {
  const times = opt('stills').split(',').map(Number);
  const out = path.resolve(opt('out', 'stills.png'));
  const dir = fs.mkdtempSync(path.join(SCRATCH, 'stills-'));
  const browser = await chromium.launch();
  const { shot } = await openPage(browser);
  for (let i = 0; i < times.length; i++) await shot(times[i], path.join(dir, `s${String(i).padStart(2, '0')}.png`), 'png');
  await browser.close();
  const cols = Math.min(times.length, +opt('cols', 4));
  const rows = Math.ceil(times.length / cols);
  const sw = +opt('sw', 360), sh = Math.round(sw * H / W);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(dir, 's%02d.png'),
    '-vf', `scale=${sw}:${sh},drawtext=text='%{n}':x=8:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.5,tile=${cols}x${rows}:padding=6:color=0x222222`,
    '-frames:v', '1', out]);
  console.log('stills →', out, 'times', times.join(' '));
}

async function render() {
  const out = path.resolve(argv[1]);
  const audio = opt('audio');
  const browser0 = await chromium.launch();
  const probe = await openPage(browser0);
  const dur = await probe.page.evaluate(() => window.COMP.dur);
  await browser0.close();
  const from = +opt('from', 0), to = +opt('to', dur);
  const nFrames = Math.round((to - from) * FPS);
  const dir = path.join(SCRATCH, 'frames-' + path.basename(path.dirname(comp)));
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const shutter = 0.5 / FPS; // 180°
  const t0 = Date.now();
  let done = 0;

  const worker = async w => {
    const browser = await chromium.launch();
    const { page, shot } = await openPage(browser);
    for (let f = w; f < nFrames; f += WORKERS) {
      const tc = from + f / FPS;
      const blur = K > 1 && await page.evaluate(t => (window.__blur ? window.__blur(t) : true), tc);
      const base = f * K;
      if (!blur) {
        const first = path.join(dir, String(base).padStart(7, '0') + '.jpg');
        await shot(tc, first);
        for (let i = 1; i < K; i++) fs.linkSync(first, path.join(dir, String(base + i).padStart(7, '0') + '.jpg'));
      } else {
        for (let i = 0; i < K; i++) {
          const ts = tc + (i - (K - 1) / 2) * (shutter / K);
          await shot(Math.max(0, ts), path.join(dir, String(base + i).padStart(7, '0') + '.jpg'));
        }
      }
      done++;
      if (done % 60 === 0) {
        const el = (Date.now() - t0) / 1000;
        console.log(`  ${done}/${nFrames} frames · ${el.toFixed(0)}s · eta ${(el / done * (nFrames - done)).toFixed(0)}s`);
      }
    }
    await browser.close();
  };
  await Promise.all([...Array(WORKERS).keys()].map(worker));
  console.log(`captured ${nFrames} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

  const vf = K > 1
    ? `tmix=frames=${K},select='eq(mod(n\\,${K})\\,${K - 1})',setpts=N/(${FPS}*TB)`
    : 'null';
  const args = ['-y', '-loglevel', 'error', '-framerate', String(FPS * K), '-i', path.join(dir, '%07d.jpg')];
  if (audio) args.push('-i', path.resolve(audio));
  args.push('-vf', vf, '-r', String(FPS), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart');
  if (audio) args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  args.push(out);
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('video →', out);
}

(opt('stills') ? stills() : render()).catch(e => { console.error(e); process.exit(1); });
