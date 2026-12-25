// Renders the clip frame by frame with headless Chromium (software WebGL).
//   node render3d.js stills <outDir> 0,1.2,3.4 [--hook 2]
//   node render3d.js frames <outDir> [--workers 4] [--from 0] [--to <end of the timeline>] [--hook 2]   existing frames are kept
//   node render3d.js meta <out.json>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const FPS = 30, ROOT = __dirname, [mode, out, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : rest[i + 1]; };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function open(br, port) {
  const pg = await br.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  let fail; const failed = new Promise((_, no) => { fail = no; }); failed.catch(() => {});          // a page error stops the run at once
  pg.on('pageerror', e => fail(new Error('page: ' + e.message))); pg.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log('CONSOLE', m.text().slice(0, 600)); });
  await pg.goto(`http://127.0.0.1:${port}/clip/index.html?hook=${opt('hook', 1)}`); await Promise.race([pg.waitForFunction('window.READY===true', null, { timeout: 60000 }), failed]); return pg;
}
srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port, t0 = Date.now(), el = () => ((Date.now() - t0) / 1000).toFixed(0) + 's';
  try {
    if (mode === 'meta') { const br = await launch(), pg = await open(br, port); fs.writeFileSync(out, JSON.stringify(await pg.evaluate('window.META'), null, 1)); await br.close(); }
    else if (mode === 'stills') {
      fs.mkdirSync(out, { recursive: true }); const ts = rest[0].split(',').map(Number); let next = 0;
      await Promise.all([...Array(Math.min(ts.length, +opt('workers', 4))).keys()].map(async () => { const br = await launch(), pg = await open(br, port);
        while (next < ts.length) { const t = ts[next++]; await pg.evaluate(t => window.render(t), t); await pg.screenshot({ path: `${out}/s${t.toFixed(2).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 }); }
        await br.close(); })); console.log('stills', el());
    } else {
      fs.mkdirSync(out, { recursive: true }); const W = +opt('workers', 4), a = Math.round(+opt('from', 0) * FPS), b = Math.round(+opt('to', +fs.readFileSync(path.join(ROOT, 'clip/timeline.js'), 'utf8').match(/\bend: ([\d.]+)/)[1]) * FPS), todo = [];
      for (let i = a; i < b; i++) if (!fs.existsSync(`${out}/f${String(i).padStart(5, '0')}.jpg`)) todo.push(i);
      let next = 0, done = 0; console.log('frames to render', todo.length);
      await Promise.all([...Array(W).keys()].map(async () => { const br = await launch(), pg = await open(br, port);
        while (next < todo.length) { const i = todo[next++]; await pg.evaluate(t => window.render(t), i / FPS); await pg.screenshot({ path: `${out}/f${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 95 }); if (++done % 60 === 0) console.log(`${done}/${todo.length} ${el()}`); }
        await br.close(); })); console.log('done', el());
    }
  } catch (e) { console.error(String(e.message).slice(0, 800)); process.exit(1); }
  srv.close(); srv.closeAllConnections && srv.closeAllConnections();
});
