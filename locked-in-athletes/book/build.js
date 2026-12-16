// Build LOCKED IN: assemble src/NN-*.html, inline figures, render A4 PDF with Chromium,
// then fill the contents page numbers from the rendered PDF and render again.
// Usage: node build.js            (needs playwright + poppler's pdftotext)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'build');
const PDF = path.join(OUT, 'LOCKED-IN.pdf');
fs.mkdirSync(OUT, { recursive: true });

function assemble(pages) {
  const parts = fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
  let body = parts.map(f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')).join('\n');
  body = body.replace(/\{\{fig:([\w-]+)\}\}/g, (m, n) => {
    const p = path.join(ROOT, 'assets', 'fig', n + '.svg');
    if (!fs.existsSync(p)) throw new Error('missing figure ' + n);
    return fs.readFileSync(p, 'utf8');
  });
  body = body.replace(/\{\{pg:([\w-]+)\}\}/g, (m, id) => (pages && pages[id]) ? String(pages[id]) : '00');
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>LOCKED IN: The Full Plan for Young Footballers</title>` +
    `<link rel="stylesheet" href="../src/book.css"></head><body>${body}</body></html>`;
  fs.writeFileSync(path.join(OUT, 'book.html'), html);
  return body;
}

// every h1-h6 in document order, with its data-toc id if it has one
function headings(body) {
  const out = [];
  const re = /<(h[1-6])([^>]*)>([\s\S]*?)<\/\1>/g;
  let m;
  while ((m = re.exec(body))) {
    const id = (m[2].match(/data-toc="([\w-]+)"/) || [])[1] || null;
    const txt = m[3].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
    out.push({ id, key: norm(txt) });
  }
  return out;
}
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');

async function render() {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.join(OUT, 'book.html'), { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: PDF, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  await b.close();
}

// Chromium writes every heading into the PDF outline in document order, so heading i ↔ outline entry i.
function findPages(hs) {
  const py = process.env.PYTHON || 'python3';
  const ol = JSON.parse(execFileSync(py, ['-I', path.join(ROOT, 'tools', 'outline.py'), PDF]).toString());
  const res = {}, problems = [];
  if (ol.length !== hs.length) problems.push(`outline has ${ol.length} entries, html has ${hs.length} headings`);
  hs.forEach((h, i) => {
    const o = ol[i];
    if (!o) return;
    if (norm(o[0]) !== h.key) problems.push(`#${i} html "${h.key}" vs pdf "${norm(o[0])}"`);
    if (h.id) res[h.id] = o[1];
  });
  return { res, problems };
}

(async () => {
  const body = assemble(null);
  const hs = headings(body);
  const raw = fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^\d\d-.*\.html$/.test(f)).map(f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')).join('\n');
  const used = [...new Set([...raw.matchAll(/\{\{pg:([\w-]+)\}\}/g)].map(m => m[1]))];
  await render();
  const first = findPages(hs);
  assemble(first.res);
  await render();
  const again = findPages(hs);
  const info = execFileSync('pdfinfo', [PDF]).toString();
  console.log('pages:', (info.match(/Pages:\s+(\d+)/) || [])[1]);
  const missing = used.filter(id => !(id in again.res));
  if (missing.length) console.log('page refs with no heading:', missing.join(', '));
  if (again.problems.length) console.log('outline problems:', again.problems.slice(0, 8));
  const moved = Object.keys(first.res).filter(k => first.res[k] !== again.res[k]);
  if (moved.length) console.log('WARNING page refs moved between passes:', moved);
})();
