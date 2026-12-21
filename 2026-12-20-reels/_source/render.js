// Usage:
//   node render.js clip.html out.mp4 [fps]          -> silent video + out.json (sfx cues, music style, duration)
//   node render.js clip.html stills_dir --stills 0.5,3,8   -> PNG stills at those times
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

(async () => {
  const [html, out, ...rest] = process.argv.slice(2);
  const stillsIdx = rest.indexOf('--stills');
  const fps = stillsIdx === -1 && rest[0] ? +rest[0] : 30;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error') console.error('[page]', m.text()); });
  page.on('pageerror', e => console.error('[pageerror]', e.message));
  await page.goto('file://' + path.resolve(html));
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })));
  });
  const meta = await page.evaluate(() => ({ duration: window.DURATION, music: window.MUSIC, drop: window.DROP || 0, sfx: window.SFX, bpm: window.BPM || 0, voice: window.VOICE || null }));

  if (stillsIdx !== -1) {
    fs.mkdirSync(out, { recursive: true });
    const times = rest[stillsIdx + 1].split(',').map(Number);
    for (const t of times) {
      await page.evaluate(t => window.render(t), t);
      await page.screenshot({ path: path.join(out, `t${t.toFixed(2)}.png`) });
    }
    await browser.close();
    return;
  }

  fs.writeFileSync(out.replace(/\.mp4$/, '.json'), JSON.stringify(meta, null, 1));
  const N = Math.round(meta.duration * fps);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(fps), out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    await page.evaluate(t => window.render(t), i / fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 90 === 0) process.stdout.write(`${path.basename(out)} ${i}/${N} ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await browser.close();
  console.log(`done ${out} frames=${N} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
})().catch(e => { console.error(e); process.exit(1); });
