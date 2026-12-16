// Renders a reel page to JPEG frames with headless Chromium (Playwright).
//   node render.js <url> stills <outDir> <t1,t2,...>
//   node render.js <url> frames <outDir> [workers]      all frames at 30 fps, split across workers
//   node render.js <url> events <out.json>              sound events + beat times (no 3D)
const { chromium } = require('playwright');
const fs = require('fs');
const FPS = 30;
const [, , url, mode, out, arg] = process.argv;

async function open(br) {
  const pg = await br.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  pg.on('pageerror', e => console.log('PAGEERR', e.message));
  pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.text()); });
  await pg.goto(url); await pg.waitForFunction('window.READY===true', null, { timeout: 120000 });
  return pg;
}
const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

(async () => {
  const t0 = Date.now();
  if (mode === 'events') {
    const br = await launch(); const pg = await open(br);
    const total = await pg.evaluate('window.TOTAL'); const n = Math.ceil(total * FPS);
    await pg.evaluate(n => { for (let i = 0; i < n; i++) window.setT(i / 30, { draw: false }); }, n);
    const data = await pg.evaluate('({total:window.TOTAL,beats:window.BEATS,events:window.EVENTS(),provisional:window.PROVISIONAL})');
    fs.writeFileSync(out, JSON.stringify(data, null, 1)); console.log('events', data.events.length, 'total', data.total);
    await br.close(); return;
  }
  fs.mkdirSync(out, { recursive: true });
  if (mode === 'stills') {
    const br = await launch(); const pg = await open(br);
    for (const t of arg.split(',').map(Number)) { await pg.evaluate(t => window.setT(t), t); await pg.screenshot({ path: `${out}/s_${t.toFixed(2).padStart(6, '0')}.jpg`, type: 'jpeg', quality: 88 }); }
    console.log('stills done', ((Date.now() - t0) / 1000).toFixed(1) + 's'); await br.close(); return;
  }
  // frames: each worker renders a contiguous block, frames are stepped in order inside a block
  const workers = +(arg || 3);
  const br0 = await launch(); const p0 = await open(br0); const total = await p0.evaluate('window.TOTAL'); await br0.close();
  const n = Math.ceil(total * FPS); const per = Math.ceil(n / workers);
  console.log('frames', n, 'workers', workers);
  await Promise.all([...Array(workers).keys()].map(async w => {
    const br = await launch(); const pg = await open(br);
    const a = w * per, b = Math.min(n, a + per);
    // warm the step-dependent state by stepping (without drawing) up to the block start
    if (a > 0) await pg.evaluate(a => { for (let i = Math.max(0, a - 60); i < a; i++) window.setT(i / 30, { draw: false }); }, a);
    for (let i = a; i < b; i++) {
      const f = `${out}/f_${String(i).padStart(5, '0')}.jpg`;
      if (fs.existsSync(f)) continue;
      await pg.evaluate(t => window.setT(t), i / FPS);
      await pg.screenshot({ path: f, type: 'jpeg', quality: 92 });
      if ((i - a) % 60 === 0) console.log(`w${w} frame ${i}/${b} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    await br.close();
  }));
  console.log('done', ((Date.now() - t0) / 1000).toFixed(1) + 's');
})();
