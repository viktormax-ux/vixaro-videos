'use strict';
// Usage:
//   node render.cjs --stills 0.5,3.3,... --outdir DIR      -> PNG stills
//   node render.cjs --video OUT.mp4 [--samples 4]          -> silent H.264 video
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const TL = require('./timeline.cjs');

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const samples = Number(arg('samples', 4));

async function grab(page, t) {
  const b64 = await page.evaluate(([t, s]) => { window.renderFrame(t, s); return document.getElementById('c').toDataURL('image/png').split(',')[1]; }, [t, samples]);
  return Buffer.from(b64, 'base64');
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => { console.error('PAGE ERROR', e); process.exit(1); });
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.addInitScript(`window.TL = ${JSON.stringify(TL)};`);
  await page.goto('file://' + path.join(__dirname, 'scene.html'));
  await page.waitForFunction(() => window.ready === true);

  if (arg('stills')) {
    const outdir = arg('outdir', '.');
    fs.mkdirSync(outdir, { recursive: true });
    for (const s of arg('stills').split(',')) {
      const t = Number(s);
      fs.writeFileSync(path.join(outdir, `still_${t.toFixed(3)}.png`), await grab(page, t));
    }
  } else {
    const outFile = arg('video', 'video.mp4');
    const fps = TL.fps, n = Math.round(TL.duration * fps);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-level', '4.2',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-r', String(fps), '-movflags', '+faststart', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      const buf = await grab(page, i / fps);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i % 60 === 0) console.log(`frame ${i}/${n}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
    console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${outFile}`);
  }
  await browser.close();
})();
