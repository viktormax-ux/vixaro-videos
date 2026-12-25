// 3D locker room for "Find the mistake": 7 day lockers + 1 padlocked locker with a countdown.
// Everything is a pure function of t, so any frame can be rendered on its own (and in parallel).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { T, BANG } from './timeline.js';

// ------------------------------------------------------------------ helpers
const TAU = Math.PI * 2, RAD = Math.PI / 180;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const EZ = {
  lin: k => k, inC: k => k * k * k, outC: k => 1 - (1 - k) ** 3, inOutC: k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2,
  whip: k => k < .5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2, outBack: k => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2,
  outE: k => k >= 1 ? 1 : 1 - 2 ** (-10 * k),
};
export const prog = (t, a, d, e = 'lin') => EZ[e](clamp((t - a) / d));
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const wob = (t, s) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(hash(i + s * 57.3), hash(i + 1 + s * 57.3), u) * 2 - 1; };
const CY = '#00e5ff', RED = '#ff3f52', FONT = '"Barlow Condensed"';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texOf(c, o = {}) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...o.repeat); }
  return t;
}
const tex = (w, h, draw, o) => { const c = canvas(w, h); draw(c.getContext('2d'), w, h); return texOf(c, o); };

// ------------------------------------------------------------------ grid
const W = 1.5, H = 1.06, G = 0.03, DEP = 0.8;
export const cell = i => ({ x: (i % 2 ? 1 : -1) * (W + G) / 2, y: (1.5 - (i >> 1)) * (H + G) });
const FLOOR = -2.42;
const DAYS = [
  { d: 'MON', items: ['STRENGTH', 'BALL 20 MIN'] },
  { d: 'TUE', items: ['TEAM TRAINING'] },
  { d: 'WED', items: ['STRENGTH', 'SPRINTS'] },
  { d: 'THU', items: ['TEAM TRAINING', 'LEG DAY'] },
  { d: 'FRI', items: ['BALL 15 MIN', 'EARLY NIGHT'] },
  { d: 'SAT', items: ['MATCH'] },
  { d: 'SUN', items: ['REST'] },
];

// ------------------------------------------------------------------ door paint
function steelTex(seed, label, warn) {
  const w = 1480, h = 1040, c = canvas(w, h), g = c.getContext('2d'), r = mulberry(seed);
  const gr = g.createLinearGradient(0, 0, w * .25, h); gr.addColorStop(0, '#2c6470'); gr.addColorStop(.5, '#225460'); gr.addColorStop(1, '#194350'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, q = 60 + r() * 240, b = g.createRadialGradient(x, y, 0, x, y, q); b.addColorStop(0, r() < .55 ? 'rgba(4,20,26,.13)' : 'rgba(150,215,225,.055)'); b.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = b; g.fillRect(x - q, y - q, q * 2, q * 2); }
  // stamped frame
  const m = 44; g.lineWidth = 7; g.strokeStyle = 'rgba(0,10,14,.55)'; g.strokeRect(m, m, w - 2 * m, h - 2 * m); g.lineWidth = 3; g.strokeStyle = 'rgba(170,225,235,.28)'; g.strokeRect(m + 6, m + 6, w - 2 * m - 6, h - 2 * m - 6);
  if (label) {
    const lc = canvas(w, h), l = lc.getContext('2d'); l.fillStyle = '#eefbfd'; l.textAlign = 'center'; l.textBaseline = 'alphabetic';
    l.font = `800 ${warn ? 132 : 480}px ${FONT}`; l.letterSpacing = warn ? '14px' : '10px'; l.fillText(label, w / 2, warn ? 1002 : 900);
    l.globalCompositeOperation = 'destination-out';                                    // worn paint
    for (let i = 0; i < 520; i++) { l.fillStyle = `rgba(0,0,0,${.25 + r() * .6})`; const x = r() * w, y = 480 + r() * 540; l.beginPath(); l.arc(x, y, .6 + r() * r() * 5, 0, TAU); l.fill(); }
    for (let i = 0; i < 70; i++) { l.strokeStyle = `rgba(0,0,0,${.2 + r() * .5})`; l.lineWidth = .8 + r() * 2.4; const x = r() * w, y = 480 + r() * 540, a = (r() - .5) * .7; l.beginPath(); l.moveTo(x, y); l.lineTo(x + Math.cos(a) * (30 + r() * 130), y + Math.sin(a) * 60); l.stroke(); }
    g.globalAlpha = .96; g.drawImage(lc, 0, 0); g.globalAlpha = 1;
  }
  for (let i = 0; i < 230; i++) { const x = r() * w, y = r() * h, a = (r() < .25 ? 1.35 : 0) + (r() - .5) * .5, q = 12 + r() * 110; g.strokeStyle = r() < .6 ? `rgba(205,240,246,${.03 + r() * .12})` : `rgba(0,12,16,${.06 + r() * .16})`; g.lineWidth = .7 + r() * 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.stroke(); }
  for (let i = 0; i < 90; i++) { const e = r(), x = e < .5 ? r() * w : (r() < .5 ? r() * 16 : w - r() * 16), y = e < .5 ? (r() < .5 ? r() * 14 : h - r() * 14) : r() * h; g.fillStyle = `rgba(190,215,220,${.1 + r() * .35})`; g.beginPath(); g.ellipse(x, y, 2 + r() * 12, 1 + r() * 4, r() * 3, 0, TAU); g.fill(); }
  const id = g.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (r() - .5) * 9; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(id, 0, 0);
  return texOf(c);
}
const doorBump = () => tex(740, 520, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); g.lineWidth = 6; g.strokeStyle = '#3c3c3c'; g.strokeRect(22, 22, w - 44, h - 44); g.lineWidth = 3; g.strokeStyle = '#c8c8c8'; g.strokeRect(26, 26, w - 52, h - 52);
  const r = mulberry(77); for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(${r() < .5 ? '40,40,40' : '215,215,215'},${.05 + r() * .13})`; g.lineWidth = .5 + r(); const x = r() * w, y = r() * h, a = r() * TAU, q = 3 + r() * 16; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.stroke(); }
}, { linear: true });

// ------------------------------------------------------------------ the sign inside each locker
const PW = 1460, PH = 1020;
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function drawTick(g, x, y, s, col) { g.strokeStyle = col; g.lineWidth = s * .2; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x, y + s * .52); g.lineTo(x + s * .34, y + s * .86); g.lineTo(x + s, y + s * .12); g.stroke(); }
function drawCross(g, x, y, s, col) { g.strokeStyle = col; g.lineWidth = s * .22; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y + s); g.moveTo(x + s, y); g.lineTo(x, y + s); g.stroke(); }
// st: { bad: 0..1, ok: 0..1, strike: 0..1, swap: 0..1, only: true -> drop the second row }
function drawPanel(g, day, st = {}) {
  const { bad = 0, ok = 0, strike = 0, swap = 0, drop = 0 } = st, w = PW, h = PH;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.lineCap = 'butt';
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, bad > .5 ? '#3a0c13' : '#0c4450'); bg.addColorStop(.55, bad > .5 ? '#1c070b' : '#062730'); bg.addColorStop(1, bad > .5 ? '#0d0406' : '#03151b'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = bad > .5 ? 'rgba(255,120,130,.10)' : 'rgba(150,240,255,.11)'; g.lineWidth = 5; g.beginPath(); g.arc(w * .82, h * .56, 250, 0, TAU); g.moveTo(w * .82, 0); g.lineTo(w * .82, h); g.stroke(); g.strokeRect(24, 24, w - 48, h - 48);
  const accent = bad > .5 ? RED : CY;
  g.fillStyle = accent; g.font = `800 172px ${FONT}`; g.letterSpacing = '8px'; g.fillText(day.d, 72, 246); g.letterSpacing = '0px';
  if (ok > 0) { g.save(); g.translate(1330, 185); g.scale(ok, ok); drawTick(g, -75, -75, 150, CY); g.restore(); }
  else if (bad > 0) { g.save(); g.translate(1330, 185); g.scale(bad, bad); drawCross(g, -55, -55, 110, RED); g.restore(); }
  const it = day.items;
  if (it.length === 1) {
    const two = it[0].split(' ');
    g.fillStyle = '#fff';
    if (two.length === 2) { g.font = `800 268px ${FONT}`; g.fillText(two[0], 72, 492); g.fillText(two[1], 72, 724); }
    else { const f = it[0].length > 4 ? 352 : 430; g.font = `800 ${f}px ${FONT}`; g.fillText(it[0], 66, 330 + f * .72); }
    return;
  }
  const rows = [444, 690], F = 220;
  const row = (txt, num, y, x, col, a) => {
    g.globalAlpha = a; g.fillStyle = col === '#fff' ? 'rgba(255,255,255,.16)' : (col === CY ? 'rgba(0,229,255,.22)' : 'rgba(255,63,82,.3)'); rr(g, x, y - 166, 150, 176, 26); g.fill();
    g.fillStyle = col; g.font = `800 160px ${FONT}`; g.textAlign = 'center'; g.fillText(num, x + 75, y - 22); g.textAlign = 'left';
    let f = F; g.font = `800 ${f}px ${FONT}`; const mw = g.measureText(txt).width, max = w - 72 - 190 - 64; if (mw > max) { f = F * max / mw; g.font = `800 ${f}px ${FONT}`; } g.fillStyle = col; g.fillText(txt, x + 190, y - (F - f) * .3); g.globalAlpha = 1;
  };
  if (day.d === 'WED') {
    const k = swap, arc = Math.sin(k * Math.PI), y0 = lerp(rows[0], rows[1], k), y1 = lerp(rows[1], rows[0], k);
    const c = ok > .5 ? '#fff' : (bad > .5 ? RED : '#fff');
    row(it[0], k > .5 ? '2' : '1', y0, 72 - arc * 40, k > .5 ? '#fff' : c, 1 - arc * .82);
    row(it[1], k > .5 ? '1' : '2', y1, 72 + arc * 90, k > .5 ? CY : c, 1);
    return;
  }
  const isT = day.d === 'THU';
  row(it[0], '1', rows[0], 72, '#fff', 1);
  const y2 = rows[1]; if (drop >= 1) return;
  row(it[1], '2', y2, 72 + drop * 500, isT && bad > .5 ? RED : '#fff', 1 - drop);
  if (strike > 0) { g.globalAlpha = 1 - drop; g.strokeStyle = '#fff'; g.lineWidth = 22; g.lineCap = 'round'; const tw = (g.font = `800 ${F}px ${FONT}`, g.measureText(it[1]).width); g.beginPath(); g.moveTo(236 + drop * 500, y2 - 74); g.lineTo(236 + drop * 500 + (tw + 44) * strike, y2 - 84); g.stroke(); g.globalAlpha = 1; }
}
function drawVault(g) {
  const w = PW, h = PH, gr = g.createRadialGradient(w / 2, h * .44, 40, w / 2, h * .5, w * .62);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(.35, '#c9fbff'); gr.addColorStop(.72, '#3fdcf2'); gr.addColorStop(1, '#0b7f93'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
}

// ------------------------------------------------------------------ props
const M = (color, rough, metal = 0, ex = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...ex });
const mesh = (geo, mat, parent, x = 0, y = 0, z = 0, sh = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; parent && parent.add(m); return m; };
const GLOWY = [];                                      // prop materials that pick up their locker's light: [material, cell]
let ballMat;
function ballMaterial() {                              // real 12 + 20 panel layout
  if (ballMat) return ballMat;
  const phi = (1 + Math.sqrt(5)) / 2, V3 = (x, y, z) => new THREE.Vector3(x, y, z).normalize(), pent = [], hex = [];
  for (const a of [-1, 1]) for (const b of [-phi, phi]) pent.push(V3(0, a, b), V3(a, b, 0), V3(b, 0, a));
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) hex.push(V3(a, b, c));
  for (const a of [-1, 1]) for (const b of [-phi, phi]) hex.push(V3(0, a / phi, b), V3(a / phi, b, 0), V3(b, 0, a / phi));
  const faces = [...pent.map(v => ({ v, k: 1 / 2.327, p: 1 })), ...hex.map(v => ({ v, k: 1 / 2.267, p: 0 }))];
  const w = 1024, h = 512, ci = new ImageData(w, h), bi = new ImageData(w, h), p = new THREE.Vector3();
  for (let y = 0; y < h; y++) { const la = (.5 - (y + .5) / h) * Math.PI, cl = Math.cos(la), sl = Math.sin(la);
    for (let x = 0; x < w; x++) { const lo = ((x + .5) / w - .5) * TAU; p.set(Math.cos(lo) * cl, sl, -Math.sin(lo) * cl); let b1 = -9, b2 = -9, pb = 0;
      for (const f of faces) { const s = p.dot(f.v) * f.k * 2.3; if (s > b1) { b2 = b1; b1 = s; pb = f.p; } else if (s > b2) b2 = s; }
      const seam = clamp(1 - (b1 - b2) / .016), i = (y * w + x) * 4, v = Math.round((pb ? 20 : 244) * (1 - seam * (pb ? 0 : .45))); ci.data[i] = v; ci.data[i + 1] = v; ci.data[i + 2] = v + (pb ? 4 : 0); ci.data[i + 3] = 255;
      const bv = Math.round(150 - seam * 110); bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = bv; bi.data[i + 3] = 255; } }
  const mk = (img, linear) => { const c = canvas(w, h); c.getContext('2d').putImageData(img, 0, 0); return texOf(c, { linear }); };
  return ballMat = new THREE.MeshPhysicalMaterial({ map: mk(ci), bumpMap: mk(bi, true), bumpScale: .8, roughness: .36, clearcoat: .6, clearcoatRoughness: .25 });
}
const football = r => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), ballMaterial()); m.castShadow = m.receiveShadow = true; return m; };
function dumbbell(i) {
  const g = new THREE.Group(), st = M(0xb9c6ca, .28, 1), ru = M(0x2a3338, .5, .25); GLOWY.push([ru, i]);
  mesh(new THREE.CylinderGeometry(.021, .021, .26, 20), st, g).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) { for (const [r0, l, o] of [[.108, .1, .155], [.094, .13, .155]]) { const m = mesh(new THREE.CylinderGeometry(r0, r0, l, 6), ru, g, s * o); m.rotation.set(0, 0, Math.PI / 2); m.rotateY(Math.PI / 6); }
    const ring = mesh(new THREE.CylinderGeometry(.052, .052, .136, 28), new THREE.MeshStandardMaterial({ color: 0x00e5ff, roughness: .4, emissive: 0x00e5ff, emissiveIntensity: .35 }), g, s * .155); ring.rotation.z = Math.PI / 2; }
  g.userData.rest = .094; return g;
}
function cone(i) {
  const g = new THREE.Group(), or = M(0xff6a13, .5), wh = M(0xf4f4f0, .55); GLOWY.push([or, i], [wh, i]);
  mesh(new RoundedBoxGeometry(.24, .02, .24, 3, .008), or, g, 0, .01); mesh(new THREE.CylinderGeometry(.017, .085, .27, 32), or, g, 0, .15); mesh(new THREE.CylinderGeometry(.045, .062, .066, 32), wh, g, 0, .17);
  return g;
}
function stopwatch(i) {
  const g = new THREE.Group(), st = M(0xc9d4d8, .22, 1), face = tex(256, 256, (c, w) => { c.fillStyle = '#f5f8f8'; c.fillRect(0, 0, w, w); c.translate(128, 128); for (let k = 0; k < 60; k++) { c.save(); c.rotate(k / 60 * TAU); c.fillStyle = '#0b1b20'; c.fillRect(-2, -112, k % 5 ? 2.5 : 6, k % 5 ? 12 : 26); c.restore(); } c.rotate(.9); c.fillStyle = '#ff3f52'; c.fillRect(-4, -96, 8, 118); c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.fill(); });
  const fm = new THREE.MeshStandardMaterial({ map: face, roughness: .3 }); GLOWY.push([fm, i]);
  const b = mesh(new THREE.CylinderGeometry(.135, .135, .05, 48), st, g); b.rotation.x = Math.PI / 2; const f = mesh(new THREE.CircleGeometry(.114, 48), fm, g, 0, 0, .0262, false); f.receiveShadow = false;
  mesh(new THREE.TorusGeometry(.124, .012, 12, 48), st, g, 0, 0, .026); mesh(new THREE.CylinderGeometry(.02, .02, .05, 16), st, g, 0, .155); mesh(new THREE.CylinderGeometry(.032, .032, .024, 20), st, g, 0, .186);
  return g;
}
function plate(i) {
  const g = new THREE.Group(), ru = M(0x28323a, .52, .2), st = M(0xb9c6ca, .3, 1), ac = new THREE.MeshStandardMaterial({ color: 0xffb21a, roughness: .5 }); GLOWY.push([ru, i], [ac, i]);
  const pts = [[.035, -.03], [.16, -.03], [.172, -.022], [.172, .022], [.16, .03], [.135, .03], [.128, .017], [.066, .017], [.06, .03], [.035, .03]].map(p => new THREE.Vector2(...p));
  const m = mesh(new THREE.LatheGeometry(pts, 56), ru, g); m.rotation.x = Math.PI / 2; const a = mesh(new THREE.TorusGeometry(.148, .0055, 8, 64), ac, g, 0, 0, .031, false); a.scale.z = .5; const hb = mesh(new THREE.CylinderGeometry(.04, .04, .064, 28, 1, true), st, g); hb.rotation.x = Math.PI / 2; hb.material.side = THREE.DoubleSide;
  return g;
}
function trophy(i) {
  const g = new THREE.Group(), au = M(0xffb62e, .24, 1, { emissive: 0x8a4a00, emissiveIntensity: .5 }), bk = M(0x11181c, .4, .3); GLOWY.push([bk, i]);
  const pts = [[0, .1], [.075, .1], [.06, .115], [.02, .135], [.017, .19], [.045, .215], [.1, .26], [.125, .33], [.13, .4], [.122, .4], [.116, .335], [.09, .275], [.03, .235], [0, .232]].map(p => new THREE.Vector2(...p));
  mesh(new THREE.LatheGeometry(pts, 56), au, g); mesh(new RoundedBoxGeometry(.2, .1, .2, 4, .012), bk, g, 0, .05);
  for (const s of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(.062, .0115, 12, 32, Math.PI * 1.15), au, g, s * .122, .325, 0); h.rotation.z = s > 0 ? -Math.PI * .58 : Math.PI * .43; }
  return g;
}
function pillow(i) {
  const g = new THREE.Group(), wm = M(0xe9f2f4, .85); GLOWY.push([wm, i]);
  const geo = new THREE.SphereGeometry(1, 48, 32), p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), s = v => Math.sign(v) * Math.abs(v) ** .55; p.setXYZ(k, s(x) * .3, y * .085 * (1 - .35 * Math.abs(x) ** 3) * (1 - .3 * Math.abs(z) ** 3) + .006 * Math.sin(x * 9 + z * 4), s(z) * .18); } geo.computeVertexNormals();
  mesh(geo, wm, g, 0, .08); return g;
}

// ------------------------------------------------------------------ padlock, chain, number
function stadium(a, b, n = 9) { const p = []; for (let i = 0; i <= n; i++) { const k = -Math.PI / 2 + Math.PI * i / n; p.push(new THREE.Vector3(b / 2 + Math.cos(k) * a, Math.sin(k) * a, 0)); } for (let i = 0; i <= n; i++) { const k = Math.PI / 2 + Math.PI * i / n; p.push(new THREE.Vector3(-b / 2 + Math.cos(k) * a, Math.sin(k) * a, 0)); } return p; }
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function seg7(g, x, y, w, h, ch, on, off) {
  const s = w * .2, gp = s * .16, hh = h / 2, H1 = (cx, cy) => [[cx + gp + s / 2, cy], [cx + gp + s, cy - s / 2], [cx + w - gp - s, cy - s / 2], [cx + w - gp - s / 2, cy], [cx + w - gp - s, cy + s / 2], [cx + gp + s, cy + s / 2]];
  const V1 = (cx, cy) => [[cx, cy + gp + s / 2], [cx + s / 2, cy + gp + s], [cx + s / 2, cy + hh - gp - s], [cx, cy + hh - gp - s / 2], [cx - s / 2, cy + hh - gp - s], [cx - s / 2, cy + gp + s]];
  const P = { a: H1(x, y), g: H1(x, y + hh), d: H1(x, y + h), f: V1(x + s / 2 - s / 2, y), b: V1(x + w, y), e: V1(x, y + hh), c: V1(x + w, y + hh) };
  for (const k in P) { g.fillStyle = (SEG[ch] || '').includes(k) ? on : off; g.beginPath(); P[k].forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); }
}

// ------------------------------------------------------------------ build
export async function build(canvasEl, assets) {
  const RW = 1080, RH = 1920;
  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(RW, RH, false); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020507);
  const cam = new THREE.PerspectiveCamera(35, RW / RH, .1, 60); scene.add(cam);

  { // reflections for the metal
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 12), new THREE.MeshBasicMaterial({ color: 0x0a171c, side: THREE.BackSide })));
    const box = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    box(14, 2.2, 0, 12, 7, 0xeafaff, 9); box(5, 12, -13, 3, 7, 0xfff0dc, 5); box(3, 13, 13, 0, 6, 0x22dcf5, 4.5); box(9, 3, 0, -9, 10, 0x0c3b46, 1.5); box(2, 6, 4, 5, 14, 0xffffff, 5);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .02).texture; pm.dispose();
  }

  // lights
  const hemi = new THREE.HemisphereLight(0x6fb6c6, 0x0a1114, .2); scene.add(hemi);
  const key = new THREE.SpotLight(0xfff1df, 900, 0, .42, .75, 2); key.position.set(-3.4, 4.4, 9.2); key.target.position.set(0, -.3, 0); scene.add(key, key.target);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 5; key.shadow.camera.far = 16; key.shadow.bias = -.0004; key.shadow.normalBias = .012; key.shadow.radius = 5;
  const top = new THREE.SpotLight(0xc9f3ff, 120, 0, 1.05, .8, 2); top.position.set(0, 4.3, 2.0); top.target.position.set(0, -2.2, -.1); scene.add(top, top.target);
  const rim = new THREE.PointLight(0x00d9ff, 26, 0, 2); rim.position.set(3.4, -.4, 3.4); scene.add(rim);
  const c7 = cell(7);
  const vaultL = new THREE.PointLight(0x9cf5ff, 0, 0, 2); vaultL.position.set(c7.x, c7.y + .2, -.66); scene.add(vaultL);
  const spot = new THREE.SpotLight(0xffffff, 0, 0, .13, .6, 2); spot.position.set(0, .4, 9); scene.add(spot, spot.target);

  // room
  const wallT = tex(1024, 1024, (g, w, h) => { const r = mulberry(4); g.fillStyle = '#1b2b30'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { const ox = (y % 2) * 128, v = r(); g.fillStyle = `rgba(${v < .5 ? '0,0,0' : '160,210,220'},${.04 + r() * .07})`; g.fillRect(x * 256 + ox + 3, y * 128 + 3, 250, 122); } g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 6; for (let y = 0; y <= 8; y++) { g.beginPath(); g.moveTo(0, y * 128); g.lineTo(w, y * 128); g.stroke(); for (let x = 0; x < 5; x++) { const ox = (y % 2) * 128; g.beginPath(); g.moveTo(x * 256 + ox, y * 128); g.lineTo(x * 256 + ox, y * 128 + 128); g.stroke(); } } }, { repeat: [3, 3] });
  const wall = mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshStandardMaterial({ map: wallT, roughness: .7, metalness: .1 }), scene, 0, FLOOR + 8, -DEP - .1, false);
  const floor = new Reflector(new THREE.PlaneGeometry(18, 16), { color: 0x0b161b, textureWidth: RW >> 1, textureHeight: RH >> 1, clipBias: .002, multisample: 0, shader: {
    name: 'WetFloor', uniforms: { color: { value: new THREE.Color(0x0a1418) }, tDiffuse: { value: null }, textureMatrix: { value: null }, uPow: { value: 1 } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vW; void main(){ vU = textureMatrix * vec4(position,1.); vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform float uPow; varying vec4 vU; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 uv=vU.xy/vU.w; float ro=.25+.75*smoothstep(.3,.75,n(vW.xz*1.6)*.7+n(vW.xz*5.)*.3), d=clamp((vW.z+.8)/3.5,.08,1.); vec3 a=vec3(0.); float j=h(gl_FragCoord.xy)*6.2832;
        for(int i=0;i<24;i++){ float k=float(i)*2.39996+j, r=sqrt((float(i)+.5)/24.); a+=min(texture2D(tDiffuse, uv+vec2(cos(k)*.4,sin(k))*r*(.003+.035*ro*d)).rgb, vec3(4.)); }
        vec3 tile = color*(.55+.45*n(vW.xz*7.))*uPow; gl_FragColor=vec4(tile + a/24.*mix(.5,.2,ro),1.); }` } });
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, FLOOR, 7); scene.add(floor);

  // cabinet
  const frameM = new THREE.MeshPhysicalMaterial({ color: 0x1b4350, roughness: .42, metalness: .6, clearcoat: .3, clearcoatRoughness: .4 });
  const bar = (w, h, d, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 3, .012), frameM, scene, x, y, z);
  const GH = 4 * H + 5 * G;
  for (const x of [-(W + G * 1.5) - .03, W + G * 1.5 + .03]) bar(.075, GH + .1, DEP + .06, x, 0, -DEP / 2 + .02);
  bar(G, GH, .1, 0, 0, -.03);
  for (let k = 0; k <= 4; k++) bar(2 * W + G * 3 + .06, k === 0 || k === 4 ? .07 : G, k === 0 || k === 4 ? DEP + .06 : .1, 0, (2 - k) * (H + G) + (k === 0 ? .02 : k === 4 ? -.02 : 0), k === 0 || k === 4 ? -DEP / 2 + .02 : -.03);
  bar(2 * W + .2, .2, DEP, 0, FLOOR + .1, -DEP / 2 - .03);
  const led = mesh(new THREE.BoxGeometry(2 * W, .035, .04), new THREE.MeshBasicMaterial({ color: 0xffffff }), scene, 0, GH / 2 + .13, .02, false); const ledC = new THREE.Color(0x9ceeff);

  // lockers
  const bump = doorBump(), innerT = tex(256, 256, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#ffffff'); a.addColorStop(.35, '#7f9aa0'); a.addColorStop(1, '#22343a'); g.fillStyle = a; g.fillRect(0, 0, w, h); });
  const backDoorT = tex(740, 520, (g, w, h) => { const a = g.createLinearGradient(0, 0, w, 0); a.addColorStop(0, '#86b9c4'); a.addColorStop(1, '#2b525c'); g.fillStyle = a; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 8; g.strokeRect(40, 40, w - 80, h - 80); g.beginPath(); g.moveTo(60, 60); g.lineTo(w - 60, h - 60); g.stroke(); });
  const chrome = M(0xd4dfe2, .18, 1), dark = new THREE.MeshBasicMaterial({ color: 0x010304 });
  const ventLight = new THREE.MeshBasicMaterial({ color: 0x9ff6ff }), CELLS = [];
  for (let i = 0; i < 8; i++) {
    const c = cell(i), left = i % 2 === 0, g = new THREE.Group(); g.position.set(c.x, c.y, 0); scene.add(g);
    // inside
    const pc = canvas(PW, PH), pg = pc.getContext('2d', { willReadFrequently: false }); i < 7 ? drawPanel(pg, DAYS[i]) : drawVault(pg);
    const pt = texOf(pc), panelM = new THREE.MeshBasicMaterial({ map: pt, color: 0x000000 });
    mesh(new THREE.PlaneGeometry(W - .02, H - .02), panelM, g, 0, 0, -DEP + .03, false);
    const wallM = new THREE.MeshStandardMaterial({ color: 0x24454e, roughness: .6, metalness: .3, emissive: 0x5fd9ee, emissiveMap: innerT, emissiveIntensity: 0, side: THREE.DoubleSide });
    const side = (w, h, x, y, rx, ry) => { const m = mesh(new THREE.PlaneGeometry(w, h), wallM, g, x, y, -DEP / 2 + .01, false); m.rotation.set(rx, ry, 0); };
    side(DEP, H, -W / 2 + .002, 0, 0, Math.PI / 2); side(DEP, H, W / 2 - .002, 0, 0, -Math.PI / 2); side(W, DEP, 0, -H / 2 + .002, -Math.PI / 2, 0); side(W, DEP, 0, H / 2 - .002, Math.PI / 2, 0);
    const strip = mesh(new RoundedBoxGeometry(W - .12, .02, .03, 2, .008), new THREE.MeshBasicMaterial({ color: 0xffffff }), g, 0, H / 2 - .025, -.07, false);
    // door: pivot on the outer edge
    const piv = new THREE.Group(); piv.position.set((left ? -1 : 1) * W / 2, 0, .012); g.add(piv);
    const dg = new THREE.Group(); dg.position.x = (left ? 1 : -1) * W / 2; piv.add(dg);
    const DW = W - .012, DH = H - .012, DT = .05;
    mesh(new RoundedBoxGeometry(DW, DH, DT, 4, .014), frameM, dg, 0, 0, DT / 2);
    const skin = mesh(new THREE.PlaneGeometry(DW - .03, DH - .03), new THREE.MeshPhysicalMaterial({ map: steelTex(100 + i, i < 7 ? DAYS[i].d : 'DO NOT OPEN', i === 7), bumpMap: bump, bumpScale: 1.6, roughness: .44, metalness: .35, clearcoat: .35, clearcoatRoughness: .35 }), dg, 0, 0, DT + .0006, false);
    const backM = new THREE.MeshStandardMaterial({ map: backDoorT, color: 0x3a5a62, roughness: .55, metalness: .3, emissive: 0x4fcfe6, emissiveMap: backDoorT, emissiveIntensity: 0 }); const bk = mesh(new THREE.PlaneGeometry(DW - .03, DH - .03), backM, dg, 0, 0, -.0006, false); bk.rotation.y = Math.PI;
    for (let k = 0; k < 5; k++) { const y = .43 - k * .052; mesh(new THREE.PlaneGeometry(.66, .026), i === 7 ? ventLight : dark, dg, 0, y, DT + .0012, false); const s = mesh(new RoundedBoxGeometry(.68, .007, .046, 2, .003), frameM, dg, 0, y + .012, DT + .014); s.rotation.x = .62; }
    { const hx = (left ? 1 : -1) * .655; mesh(new RoundedBoxGeometry(.085, .3, .012, 3, .006), dark, dg, hx, .02, DT + .001, false); const lv = mesh(new RoundedBoxGeometry(.036, .2, .034, 4, .012), chrome, dg, hx, .02, DT + .022); lv.rotation.x = .06; }
    CELLS.push({ i, g, piv, left, pg, pt, panelM, wallM, strip, backM, key: '', skin });
  }

  // props in the lockers
  const put = (i, o, x, z = -.3, ry = 0, y = 0) => { o.position.set(x, -H / 2 + .012 + y, z); o.rotation.y = ry; CELLS[i].g.add(o); return o; };
  const R0 = .12;
  put(0, dumbbell(0), .27, -.34, .35, .085).scale.setScalar(.9); { const b = put(0, football(R0), .61, -.2, .6, R0); b.rotation.x = .5; }
  put(1, cone(1), .28, -.4); put(1, cone(1), .56, -.25, .3);
  put(2, dumbbell(2), .22, -.32, -.3, .094); { const s = put(2, stopwatch(2), .6, -.3, -.12, .137); s.rotation.x = -.12; }
  put(3, cone(3), .24, -.36, .2); { const p = put(3, plate(3), .57, -.3, -.15, .172); p.rotation.x = -.12; }
  { const b = put(4, football(R0), .58, -.24, -.4, R0); b.rotation.x = -.3; }
  { const s = put(5, trophy(5), .5, -.3, -.2); s.scale.setScalar(1.42); const b = put(5, football(R0), -.02, -.24, 1.4, R0); b.rotation.x = .9; }
  put(6, pillow(6), .4, -.3, -.18);

  // the surprise: the book was locked in here the whole time
  const coverT = new THREE.Texture(assets.cover); coverT.colorSpace = THREE.SRGBColorSpace; coverT.anisotropy = 8; coverT.needsUpdate = true;
  function book(w, glow) {
    const g = new THREE.Group(), h = w * 1.391, d = w * .085; mesh(new RoundedBoxGeometry(w, h, d, 3, .006 * w), M(0x071116, .5, .2), g); mesh(new THREE.BoxGeometry(w * .98, h * .978, d * .74), M(0xdfe9eb, .8), g, w * .016, 0, 0);
    mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ map: coverT, color: 0x8a8a8a, roughness: .35, clearcoat: .6, clearcoatRoughness: .2, emissive: 0xffffff, emissiveMap: coverT, emissiveIntensity: glow }), g, 0, 0, d / 2 + .001, false); return g;
  }
  const LB = book(.7, .8); CELLS[7].g.add(LB);

  // chain + padlock (hang on the frame, not on the door)
  const LK = new THREE.Group(); LK.position.set(c7.x, c7.y, .085); scene.add(LK);
  const linkG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stadium(.036, .058), true), 44, .0145, 10, true), chainM = M(0xb4c2c6, .3, 1), LINKS = [];
  const C0 = [0, .2], arms = [[-.79, .53], [.79, .53], [-.79, -.47], [.79, -.47]];
  arms.forEach((A, a) => { const dx = C0[0] - A[0], dy = C0[1] - A[1], L = Math.hypot(dx, dy), n = Math.floor(L / .098), ang = Math.atan2(dy, dx); for (let k = 0; k < n; k++) { const f = (k + .5) / n; LINKS.push({ x: A[0] + dx * f, y: A[1] + dy * f - .05 * Math.sin(f * Math.PI), z: a < 2 ? 0 : .012, a: ang + .05 * Math.cos(f * Math.PI) * 3 * (dx > 0 ? -1 : 1) * .3, roll: (k % 2) * Math.PI / 2 + (hash(a * 31 + k) - .5) * .5, f, arm: a, r: hash(a * 7 + k * 3.3) }); } });
  const chain = new THREE.InstancedMesh(linkG, chainM, LINKS.length); chain.castShadow = chain.receiveShadow = true; chain.frustumCulled = false; LK.add(chain);
  const PL = new THREE.Group(); PL.position.set(0, -.075, .12); LK.add(PL);
  const steelM = new THREE.MeshPhysicalMaterial({ color: 0xc3ced2, roughness: .3, metalness: 1, clearcoat: .5, clearcoatRoughness: .25, bumpMap: tex(256, 256, (g, w, h) => { const r = mulberry(8); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${r() < .5 ? 0 : 255},${r() < .5 ? 0 : 255},0,.05)`; g.fillStyle = r() < .5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.07)'; g.fillRect(0, r() * h, w, .6 + r()); } }, { linear: true }), bumpScale: .5 });
  mesh(new RoundedBoxGeometry(.64, .5, .2, 8, .07), steelM, PL); mesh(new RoundedBoxGeometry(.655, .06, .205, 4, .02), M(0x0e1a1f, .35, .6), PL, 0, .178, 0);
  const lcdC = canvas(640, 320), lcdG = lcdC.getContext('2d'), lcdT = texOf(lcdC), lcdM = new THREE.MeshStandardMaterial({ color: 0x020506, roughness: .16, metalness: .1, emissive: 0xffffff, emissiveMap: lcdT, emissiveIntensity: 1.5 });
  mesh(new RoundedBoxGeometry(.545, .285, .03, 4, .014), M(0x05090b, .3, .5), PL, 0, -.045, .096); mesh(new THREE.PlaneGeometry(.505, .2525), lcdM, PL, 0, -.045, .1125, false);
  { const t = tex(512, 64, g => { g.clearRect(0, 0, 512, 64); g.fillStyle = '#0c1a1f'; g.font = `800 54px ${FONT}`; g.textAlign = 'center'; g.letterSpacing = '10px'; g.fillText('LOCKED IN', 260, 52); }); const m = mesh(new THREE.PlaneGeometry(.26, .0325), new THREE.MeshBasicMaterial({ map: t, transparent: true }), PL, 0, -.214, .1005, false); m.renderOrder = 2; }
  const SH = new THREE.Group(); PL.add(SH); { const p = [], R = .185, y0 = .14; p.push(new THREE.Vector3(-R, y0, 0), new THREE.Vector3(-R, y0 + .1, 0), new THREE.Vector3(-R, y0 + .2, 0)); for (let k = 1; k < 12; k++) { const a = Math.PI - Math.PI * k / 12; p.push(new THREE.Vector3(Math.cos(a) * R, y0 + .24 + Math.sin(a) * R, 0)); } p.push(new THREE.Vector3(R, y0 + .2, 0), new THREE.Vector3(R, y0 + .1, 0), new THREE.Vector3(R, y0, 0)); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 80, .046, 20), M(0xdbe5e8, .14, 1), SH); }

  // light that leaks out of the locked locker + dust in the air
  const softT = tex(256, 256, (g, w) => { const a = g.createRadialGradient(128, 128, 0, 128, 128, 128); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(.3, 'rgba(255,255,255,.42)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, w, w); });
  const haloM = new THREE.MeshBasicMaterial({ map: softT, color: 0x35e6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }); const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), haloM); halo.position.set(c7.x, c7.y + .1, .074); scene.add(halo);
  const slitM = new THREE.MeshBasicMaterial({ map: softT, color: 0x9ff6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }), slit = new THREE.Mesh(new THREE.PlaneGeometry(.55, 1.7), slitM); slit.position.set(c7.x - W / 2 + .03, c7.y, .3); scene.add(slit);
  const slitL = new THREE.PointLight(0x9cf5ff, 0, 0, 2); slitL.position.set(c7.x - W / 2 - .05, c7.y, .35); scene.add(slitL);
  const gapM = new THREE.MeshBasicMaterial({ color: 0x8ff4ff }); for (const [w, h, x, y] of [[W - .02, .007, 0, H / 2 - .001], [W - .02, .007, 0, -H / 2 + .001], [.007, H - .02, -W / 2 + .001, 0], [.007, H - .02, W / 2 - .001, 0]]) mesh(new THREE.PlaneGeometry(w, h), gapM, scene, c7.x + x, c7.y + y, .066, false);
  const dn = 170, dp = new Float32Array(dn * 3), dr = mulberry(12), dust0 = []; for (let k = 0; k < dn; k++) dust0.push([(dr() - .5) * 4.6, FLOOR + dr() * 5, .25 + dr() * 3.4, dr() * 9, .5 + dr()]);
  const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const dustM = new THREE.PointsMaterial({ size: .02, map: softT, color: 0x9fefff, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false }); const dust = new THREE.Points(dGeo, dustM); dust.frustumCulled = false; scene.add(dust);

  // a ball on the floor in front of the lockers
  const fb = football(.27); fb.position.set(-1.42, FLOOR + .27, 1.1); fb.rotation.set(.3, .8, .2); scene.add(fb);
  const blobM = new THREE.MeshBasicMaterial({ map: softT, color: 0, transparent: true, opacity: .8, depthWrite: false }); const blob = new THREE.Mesh(new THREE.PlaneGeometry(.75, .6), blobM); blob.rotation.x = -Math.PI / 2; blob.position.set(-1.4, FLOOR + .004, 1.12); scene.add(blob);

  // the book and its real pages: fixed to the camera, 6 units away (about 507 px per unit)
  const BK = new THREE.Group(); cam.add(BK);
  const bookL = book(1, .82); BK.add(bookL);
  const PAGES = assets.pages.map((im, k) => { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; const g = new THREE.Group(); BK.add(g); mesh(new THREE.PlaneGeometry(.96, 1.358), new THREE.MeshBasicMaterial({ map: t, color: 0xc6d2d5, side: THREE.DoubleSide }), g, 0, 0, 0, false); return g; });
  const bkHalo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.8), new THREE.MeshBasicMaterial({ map: softT, color: 0x0a8fa6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .5 })); bkHalo.position.z = -.5; BK.add(bkHalo);

  // ---------------------------------------------------------------- post: bloom, light rays, whip blur, focus, grade
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }';
  const HF = { type: THREE.HalfFloatType, depthBuffer: false };
  const rt = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(RW, RH) });
  const mb = new THREE.WebGLRenderTarget(RW, RH, HF), a1 = new THREE.WebGLRenderTarget(RW >> 2, RH >> 2, HF), a2 = a1.clone(), c1 = new THREE.WebGLRenderTarget(RW >> 4, RH >> 4, HF), c2 = c1.clone(), ry = a1.clone();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const SM = (fragmentShader, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
  const four = 'vec3 f4(sampler2D t, vec2 uv, vec2 p){ return (texture2D(t,uv+p*vec2(-1,-1)).rgb+texture2D(t,uv+p*vec2(1,-1)).rgb+texture2D(t,uv+p*vec2(-1,1)).rgb+texture2D(t,uv+p*vec2(1,1)).rgb)*.25; }';
  const V2 = (x = 0, y = 0) => new THREE.Vector2(x, y);
  const mMotion = SM('varying vec2 vUv; uniform sampler2D t; uniform vec2 vel; uniform float zoom; uniform vec2 c; void main(){ vec2 v = vel + (vUv-c)*zoom; vec3 a=vec3(0.); for(int i=0;i<20;i++){ a += min(texture2D(t, vUv + v*((float(i)+.5)/20.-.5)).rgb, vec3(8.)); } gl_FragColor=vec4(a/20.,1.); }', { t: null, vel: V2(), zoom: 0, c: V2(.5, .5) });
  const mBright = SM(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; ${four} void main(){ vec3 c=f4(t,vUv,px); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(min(c*clamp((l-.85)/(l+.3),0.,1.),vec3(9.)),1.); }`, { t: null, px: V2() });
  const mDown = SM(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; ${four} void main(){ gl_FragColor=vec4(f4(t,vUv,px),1.); }`, { t: null, px: V2() });
  const mBlur = SM('varying vec2 vUv; uniform sampler2D t; uniform vec2 dir; void main(){ vec3 s=texture2D(t,vUv).rgb*.227027; s+=(texture2D(t,vUv+dir*1.384615).rgb+texture2D(t,vUv-dir*1.384615).rgb)*.316216; s+=(texture2D(t,vUv+dir*3.230769).rgb+texture2D(t,vUv-dir*3.230769).rgb)*.070270; gl_FragColor=vec4(s,1.); }', { t: null, dir: V2() });
  const mRays = SM('varying vec2 vUv; uniform sampler2D t; uniform vec2 c, half2; uniform float len; void main(){ vec2 d=(c-vUv)*len/30., p=vUv+d*fract(sin(dot(vUv,vec2(127.1,311.7)))*43758.5453); vec3 s=vec3(0.); float w=1.; for(int i=0;i<30;i++){ vec2 q=abs(p-c)/half2; s+=min(texture2D(t,p).rgb,vec3(3.))*w*smoothstep(1.,.8,max(q.x,q.y)); w*=.94; p+=d; } gl_FragColor=vec4(s/14.,1.); }', { t: null, c: V2(.5, .5), len: .8, half2: V2(.3, .3) });
  const mFin = SM(`varying vec2 vUv; uniform sampler2D tS,tD,tA,tC,tR; uniform vec2 px; uniform float near,far,focus,aper,maxC,time,expo,bA,bC,bR,flash,ca,sat; uniform vec3 tint;
    float lin(float d){ float z=d*2.-1.; return 2.*near*far/(far+near-z*(far-near)); } float coc(vec2 uv){ return clamp((abs(1./focus-1./lin(texture2D(tD,uv).r))-.004)*aper,0.,maxC); }
    float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){ vec2 off=(vUv-.5)*ca; vec3 col = ca>.0001 ? vec3(texture2D(tS,vUv+off).r, texture2D(tS,vUv).g, texture2D(tS,vUv-off).b) : texture2D(tS,vUv).rgb;
      if(aper>.01){ float c0=coc(vUv); if(c0>.6){ vec3 a=col; float ws=1.; for(int i=0;i<30;i++){ float r=sqrt((float(i)+.5)/30.),k=float(i)*2.39996; vec2 o=vec2(cos(k),sin(k))*r*c0, uv=vUv+o*px; float w=clamp(coc(uv)/max(length(o),1.),0.,1.); a+=min(texture2D(tS,uv).rgb,vec3(5.))*w; ws+=w; } col=a/ws; } }
      col += texture2D(tA,vUv).rgb*bA + texture2D(tC,vUv).rgb*bC + texture2D(tR,vUv).rgb*bR; col += flash*vec3(.75,.97,1.);
      col = aces(col*expo/.6); float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,sat); col*=tint; col=col+(col-.5)*.07*(1.-abs(l*2.-1.));
      col *= mix(.5,1.,smoothstep(1.18,.32,length((vUv-.5)*vec2(1.,1.12)))); col += (hash(vUv*vec2(1080.,1920.)+fract(time*7.13)*91.7)-.5)*.017*(1.-l*.5);
      col=max(col,0.); col=mix(col*12.92,1.055*pow(col,vec3(1./2.4))-.055,step(.0031308,col)); gl_FragColor=vec4(col,1.); }`,
    { tS: null, tD: rt.depthTexture, tA: a1.texture, tC: c1.texture, tR: ry.texture, px: V2(1 / RW, 1 / RH), near: .1, far: 60, focus: 5, aper: 0, maxC: 15, time: 0, expo: 1, bA: .26, bC: .34, bR: 0, flash: 0, ca: 0, sat: 1.08, tint: new THREE.Vector3(1, 1, 1) });
  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, qc); };

  // ---------------------------------------------------------------- camera
  const FOVK = RH / (2 * Math.tan(35 * RAD / 2));               // distance = FOVK / (pixels per unit)
  const lock = { x: c7.x, y: c7.y - .075 };
  const P = (x, y, ppu, sy, yaw = 0, pitch = 0, roll = 0) => ({ x, y, ppu, sy, yaw, pitch, roll });
  const WALL = P(0, 0, 262, 1010), HOOK = P(lock.x - .06, lock.y + .02, 830, 1185, -.2, .05, -.012);
  const at = (i, z = 1) => { const c = cell(i); return P(c.x * .985, c.y, 606 * z, 905, (i % 2 ? -1 : 1) * .06, .012); };
  const S = [[0, HOOK], [1.98, { ...HOOK, ppu: 905, yaw: -.15 }, 'lin'], [T.task + .2, P(lock.x, lock.y, 1330, 1090, -.1, .03), 'whip'], [T.pull - .02, P(lock.x, lock.y, 1420, 1090, -.06, .02), 'lin'], [T.pull + .42, WALL, 'inOutC'], [T.pull + .74, { ...WALL, ppu: 266 }, 'lin']];
  T.door.forEach((d, i) => { const nx = i < 6 ? T.door[i + 1] - (i === 5 ? .19 : .25) : T.wall - .02; S.push([d - .03, at(i), 'whip'], [nx, at(i, 1.03), 'lin']); });
  const LV = (ppu, yaw = -.15) => P(lock.x, lock.y + .06, ppu, 1130, yaw, .03), IN7 = (ppu, yaw) => P(c7.x, c7.y, ppu, 1085, yaw, .015);
  S.push([T.wall + .4, WALL, 'inOutC'], [T.thu - .24, { ...WALL, ppu: 270 }, 'lin'], [T.thu, at(3), 'whip'], [T.dark - .02, at(3, 1.06), 'lin'],
    [T.dark + .28, LV(740, -.17), 'whip'], [T.again - .17, LV(820, -.13), 'lin'], [T.again + .03, WALL, 'whip'], [T.open - .82, { ...WALL, ppu: 286, sy: 1004, yaw: .035 }, 'lin'],
    [T.open - .42, LV(780, -.16), 'inOutC'], [T.open + .2, LV(840, -.13), 'lin'], [T.swing, IN7(690, -.12), 'inOutC'], [T.wed - .25, IN7(775, -.04), 'outC'],
    [T.wed, at(2), 'whip'], [T.fixed - .22, at(2, 1.07), 'lin'], [T.fixed + .26, WALL, 'inOutC'], [T.book, { ...WALL, ppu: 268 }, 'lin'], [T.loop, { ...WALL, ppu: 300, sy: 1000 }, 'lin'], [T.loop + .84, HOOK, 'inOutC'], [T.end + 1, HOOK, 'lin']);
  const KEYS = ['x', 'y', 'sy', 'yaw', 'pitch', 'roll'];
  function pose(t) {
    let i = 1; while (i < S.length - 1 && t > S[i][0]) i++;
    const [t0, a] = S[i - 1], [t1, b, e] = S[i], k = EZ[e || 'inOutC'](clamp((t - t0) / Math.max(1e-4, t1 - t0))), o = {};
    for (const q of KEYS) o[q] = lerp(a[q], b[q], k); o.ppu = Math.exp(lerp(Math.log(a.ppu), Math.log(b.ppu), k)); return o;
  }
  const bang = t => BANG.reduce((s, [b, a]) => s + (t >= b ? a * Math.exp(-(t - b) * 9) : 0), 0);
  const SHAKE = [[0.0, .012], [1.0, .014], ...T.door.map((d, i) => [d, i > 4 ? .011 : .016]), [T.thu, .012], [T.dark + .02, .012], [T.again, .016], [T.open + .02, .008], [T.open + .5, .008], [T.swing, .03], [T.wed, .012], [T.swap + .4, .012], [T.book + .35, .012], ...[0, 1, 2, 3, 4, 5, 6].map(i => [T.loop + .2 + i * .045, .006]), [T.loop + .56, .022], [T.loop + .72, .016]];
  const shake = t => SHAKE.reduce((s, [b, a]) => s + (t >= b ? a * Math.exp(-(t - b) * 11) : 0), 0);
  function setCam(t) {
    const p = pose(t), d = FOVK / p.ppu, s = shake(t), f = 1 / Math.max(.6, p.ppu / 600);
    const hx = wob(t * .7, 1) * .008 * f + wob(t * 31, 2) * s, hy = wob(t * .8, 3) * .008 * f + wob(t * 29, 4) * s;
    const Q = new THREE.Vector3(p.x + hx, p.y + (p.sy - RH / 2) / p.ppu + hy, 0); cam.position.set(Q.x + Math.sin(p.yaw) * Math.cos(p.pitch) * d, Q.y - Math.sin(p.pitch) * d, Math.cos(p.yaw) * Math.cos(p.pitch) * d); cam.up.set(0, 1, 0); cam.lookAt(Q); cam.rotateZ(p.roll + wob(t * .6, 5) * .0025 + wob(t * 23, 6) * s * .35); cam.updateMatrixWorld(true); return p;
  }

  // ---------------------------------------------------------------- doors, light levels
  const slam = (t, hit) => { const u = t - hit; return u < 0 ? prog(t, hit - .14, .14, 'lin') ** 1.7 * 118 : 111 + 7 * Math.cos(27 * u) * Math.exp(-7.5 * u); };
  const shut = (t, hit) => { const u = t - hit; return u < 0 ? 111 * (1 - clamp((t - hit + .16) / .16) ** 1.8) : 3.2 * Math.abs(Math.sin(30 * u)) * Math.exp(-13 * u); };
  const closeAt = i => i < 7 ? T.loop + .2 + i * .045 : T.loop + .56;
  function doorDeg(i, t) {
    if (t > closeAt(i) - .17) return shut(t, closeAt(i));
    if (i < 7) return t < T.door[i] - .15 ? 0 : slam(t, T.door[i]);
    if (t < T.open + .25) return bang(t) * 1.1 * Math.abs(Math.sin(t * 70));
    if (t < T.swing - .2) { const k = prog(t, T.open + .25, .3, 'outC'); return 9 * k + .5 * Math.sin(t * 60) * k; }
    if (t < T.swing) return lerp(9, 118, prog(t, T.swing - .2, .2) ** 1.8);
    return slam(t, T.swing);
  }
  const power = t => t < T.dark ? 1 : t < T.again - .02 ? (t > T.dark + .07 && t < T.dark + .12 ? .45 : 0) : t < T.open ? clamp(.5 + prog(t, T.again - .02, .1) * .5) : t < T.wed - .1 ? lerp(1, .14, prog(t, T.open, .12)) : lerp(.14, 1, prog(t, T.wed - .1, .12));
  const AMB = [[0, 1], [T.pull, 1], [T.pull + .5, .8], [T.door[0] - .1, .8], [T.door[0] + .2, .42], [T.wall, .42], [T.wall + .4, .6], [T.thu - .2, .6], [T.thu, .4], [T.dark, .4], [T.again, .62], [T.open - .8, .62], [T.open - .4, 1], [T.wed - .2, 1], [T.wed, .4], [T.fixed - .2, .4], [T.fixed + .2, .62], [T.loop + .1, .62], [T.loop + .8, 1], [T.end, 1]];
  const amb = t => { let i = 1; while (i < AMB.length - 1 && t > AMB[i][0]) i++; return lerp(AMB[i - 1][1], AMB[i][1], clamp((t - AMB[i - 1][0]) / (AMB[i][0] - AMB[i - 1][0]))); };
  const flick = (t, on) => { const u = t - on; return u < 0 ? 0 : u < .04 ? .7 : u < .07 ? .15 : u < .1 ? .9 : u < .125 ? .4 : 1; };
  const vault = t => t < T.open + .25 ? 0 : t < T.swing - .2 ? .6 * prog(t, T.open + .25, .25) : t < closeAt(7) - .04 ? lerp(.6, 1, prog(t, T.swing - .2, .18)) : 0;

  function cellState(i, t) {                       // [glow, tint, panel state]
    let glow = t < closeAt(i) ? flick(t, T.door[i] - .06) : 0, st = {}, tint = 'cy';
    if (i < 6 && t < T.thu - .1) glow *= 1 - .74 * prog(t, T.door[i + 1] - .12, .14) * (1 - prog(t, T.wall + .05, .25));   // only today's locker is bright
    if (t >= T.thu - .1 && t < T.dark) { const k = prog(t, T.thu - .1, .15); if (i === 3) { const b = prog(t, T.thu, .22, 'outBack'); tint = 'red'; glow = 1.15; st = { bad: b, strike: prog(t, T.thu + .5, .3, 'outC') }; } else glow = lerp(1, i === 1 ? .06 : .28, k); }
    const thuDone = () => { if (i === 3) { st = { bad: 1, strike: 1 }; tint = 'red'; } };
    if (t >= T.dark && t < T.again - .02) { glow = (t > T.dark + .07 && t < T.dark + .12) ? .3 : 0; thuDone(); }
    if (t >= T.again - .02 && t < T.open) { glow = flick(t, T.again - .02 + (i % 3) * .035) * (i === 3 ? .42 : 1); thuDone(); }
    if (t >= T.open && t < T.wed - .1) { glow = lerp(i === 3 ? .42 : 1, .1, prog(t, T.open, .12)); thuDone(); }
    if (t >= T.wed - .1 && t < T.fixed - .2) { if (i === 2) { const sw = prog(t, T.swap, .42, 'inOutC'), ok = prog(t, T.swap + .4, .25, 'outBack'); tint = sw > .5 ? 'cy' : 'red'; glow = 1.15; st = sw > .98 ? { swap: 1, ok } : { bad: prog(t, T.wed + .05, .22, 'outBack'), swap: sw }; } else { glow = i === 0 ? .06 : .25; thuDone(); } }
    if (t >= T.fixed - .2) {
      const w = T.fixed + .14 + i * .07, ok = prog(t, w, .24, 'outBack'); glow = t >= closeAt(i) ? 0 : lerp(.25, 1.05, prog(t, w - .05, .12)); st = { ok: i === 2 ? 1 : ok }; if (i === 2) st.swap = 1;
      if (i === 3) { const dr = prog(t, w - .1, .22, 'inOutC'); st = dr < 1 ? { bad: dr < .5 ? 1 : 0, strike: 1, drop: dr } : { ok, drop: 1 }; tint = dr < .5 ? 'red' : 'cy'; }
      if (t > T.book) glow *= lerp(1, .55, prog(t, T.book, .4));
    }
    return [glow, tint, st];
  }
  const cyC = new THREE.Color(0x5fd9ee), rdC = new THREE.Color(0xff3448), obj = new THREE.Object3D(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc0 = new THREE.Quaternion(), eu = new THREE.Euler(), vtmp = new THREE.Vector3();
  // the clock stands still while the power is out (dark..again), so it shows 0:20 at the start and 0:05 after the blackout
  const secs = t => Math.max(0, Math.ceil((t < T.again ? T.open - (T.again - T.dark) - Math.min(t, T.dark) : T.open - t) - .001));

  function drawLCD(t) {
    const s = t > T.loop + .55 ? secs(0) : secs(t), on = t >= T.open && t < T.open + 1 ? (Math.floor((t - T.open) * 12) % 2 ? '#ffffff' : '#ff5a68') : '#ff4152', off = 'rgba(255,63,82,.075)', k = `${s}|${on}`;
    if (drawLCD.k === k) return; drawLCD.k = k; const g = lcdG; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#120306'; g.fillRect(0, 0, 640, 320); g.transform(1, 0, -.07, 1, 22, 0);
    const dw = 118, dh = 206, y = 57, a = String(Math.floor(s / 10)), b = String(s % 10); seg7(g, 60, y, dw, dh, '0', on, off); seg7(g, 290, y, dw, dh, a, on, off); seg7(g, 456, y, dw, dh, b, on, off); g.fillStyle = on; g.fillRect(218, y + 52, 28, 28); g.fillRect(218, y + 128, 28, 28); lcdT.needsUpdate = true;
  }

  function apply(t) {
    const p = setCam(t), pw = power(t), bg = bang(t), v = vault(t), bookK = prog(t, T.book - .1, .5) * (1 - prog(t, T.loop, .35));
    const dim = pw * amb(t) * lerp(1, .5, bookK);
    key.intensity = 250 * dim; top.intensity = 46 * dim; rim.intensity = 9 * dim; hemi.intensity = .2 * lerp(.05, 1, pw) * lerp(1, .5, bookK); scene.environmentIntensity = .3 * lerp(.07, 1, pw) * lerp(1, .6, bookK); floor.material.uniforms.uPow.value = lerp(.12, 1, dim);
    led.material.color.copy(ledC).multiplyScalar(2.6 * dim + .01);
    // a light that sweeps the week in reading order while the viewer searches
    let swK = -9; for (const [a, d] of [[T.wall + .35, 1.5], [T.again + .4, 3.5]]) if (t > a - .15 && t < a + d + .15) { const k = clamp((t - a) / d) * 6.999, i = Math.min(6, Math.floor(k)), f = EZ.inOutC(clamp((k - i - .6) / .4)); swK = Math.min(6, i + f); }
    for (const c of CELLS) {
      const i = c.i, deg = doorDeg(i, t); c.piv.rotation.y = (c.left ? -1 : 1) * deg * RAD; c.g.children.forEach(o => { if (o !== c.piv) o.visible = i < 7 ? deg > .4 : deg > 1.5; });
      if (i < 7) { const [glow, tint, st] = cellState(i, t), k = JSON.stringify(st), sweep = swK < 0 ? 1 : .74 + .56 * clamp(1.15 - Math.abs(swK - i) * 1.15); if (k !== c.key) { c.key = k; drawPanel(c.pg, DAYS[i], st); c.pt.needsUpdate = true; } const col = tint === 'red' ? rdC : cyC;
        c.panelM.color.setScalar(1.12 * glow * sweep); c.wallM.emissive.copy(col); c.wallM.emissiveIntensity = .5 * glow * sweep; c.backM.emissive.copy(col); c.backM.emissiveIntensity = .22 * glow; c.strip.material.color.copy(col).lerp(new THREE.Color(0xffffff), tint === 'red' ? .25 : .55).multiplyScalar(3.4 * glow + .02); c.glow = glow; }
      else { const open = t > T.open + .2 && t < closeAt(7); c.panelM.color.setScalar((t < T.wed ? 1.25 : .8) * v); c.wallM.emissive.set(0x7feeff); c.wallM.emissiveIntensity = 1.0 * v; c.backM.emissiveIntensity = .55 * v; c.strip.material.color.set(0xd9fdff).multiplyScalar(4 * v + .02); LB.visible = open && t < T.book && deg > 1.5; c.glow = v; }
    }
    GLOWY.forEach(([m, i]) => { m.emissive.copy(m.color); m.emissiveIntensity = .3 * (CELLS[i].glow || 0); });
    // the light behind the locked door
    const closed7 = t < T.open + .25 || t > closeAt(7) + .02, leak = closed7 ? (t > T.dark && t < T.again ? .3 : .8 + .14 * wob(t * 3, 9)) * (1 + 1.4 * bg * (Math.sin(t * 95) > -.2 ? 1 : .1)) : 0;
    ventLight.color.set(0x7af1ff).multiplyScalar(1.9 * leak + (closed7 ? 0 : .2 * v)); gapM.color.set(0x7af1ff).multiplyScalar(2.6 * leak); gapM.visible = closed7;
    haloM.opacity = clamp(.24 * leak + .22 * v * (t < T.wed ? 1 : .2)); halo.scale.setScalar(2.1 + v * 1.6); vaultL.intensity = 3.2 * v * (t < T.wed ? 1 : .5) * lerp(1, .5, bookK);
    { const k = prog(t, T.open + .27, .22, 'outC') * (1 - prog(t, T.swing - .12, .1)) * (.85 + .15 * Math.sin(t * 60)); slitM.opacity = .95 * k; slit.visible = k > .01; slitL.intensity = 2.6 * k; }
    // the book turns to face us as the door flies open, then waits in its locker
    { const k = prog(t, T.swing - .14, .6, 'outBack'), r = prog(t, T.wed - .05, .2, 'inOutC'); LB.position.set(0, .0 + Math.sin(t * 2.1) * .012, lerp(lerp(-.62, .16, k), -.34, r)); LB.rotation.set(0, lerp(-2.5, -.16, prog(t, T.swing - .14, .7, 'outC')) + Math.sin((t - T.swing) * 1.9) * .1, 0); LB.scale.setScalar(lerp(.7, 1, k)); }
    // padlock
    drawLCD(t); lcdM.emissiveIntensity = pw < .5 && t < T.open ? 2.6 : 2.1;
    // `rel` = seconds since the chain let go. Lock and links fall, land and stay on the floor; in the loop the same motion runs backwards.
    const jig = bg * .05, rew = t > T.loop + .25, rel = rew ? .75 * (1 - prog(t, T.loop + .25, .43, 'inOutC')) : Math.max(0, t - T.open - .1), ground = FLOOR - c7.y;
    { const f = Math.max(0, rel - .03), rest = ground + .1 + .075, fh = (.35 + Math.sqrt(.1225 - 20.8 * rest)) / 10.4, k = clamp(f / fh), g = Math.max(0, f - fh), hop = Math.max(0, .9 * g - 5.2 * g * g), wo = g > 0 ? .1 * Math.exp(-11 * g) * Math.sin(38 * g) : 0;
      const open = rew ? 1 - prog(t, T.loop + .68, .05) : prog(t, T.open, .07, 'outBack'), turn = rew ? 1 - prog(t, T.loop + .6, .08) : prog(t, T.open + .07, .12, 'outC');
      PL.position.set(-.34 * k, -.075 + (f < fh ? .35 * f - 5.2 * f * f : rest + hop) - bg * .012 * Math.abs(Math.sin(t * 50)), .12 + .5 * k);
      PL.rotation.set(-Math.PI / 2 * k ** 1.4 + wo + bg * .06 * Math.sin(t * 60), 0, -.62 * k + Math.sin(t * 46) * jig * 1.6); SH.position.y = .11 * open; SH.rotation.y = .9 * turn; }
    LINKS.forEach((l, i) => { const f = Math.max(0, rel - l.f * .05), fl = ground - .02 + .004 * (i % 3), fh = Math.sqrt((l.y - fl) / 5), k = clamp(f / fh), fx = Math.min(f, fh + .06), g = Math.max(0, f - fh), side = l.arm % 2 ? 1 : -1;
      obj.position.set(l.x + jig * .25 * Math.sin(t * 61 + i * 1.7) + side * fx * (l.r * .9 - .15), (f < fh ? l.y - 5 * f * f : fl + Math.max(0, (.3 + .5 * l.r) * g - 5 * g * g)) + jig * .3 * Math.sin(t * 53 + i * 2.3), l.z + fx * (.35 + 1.1 * hash(i * 5.1)));
      qa.setFromEuler(eu.set(0, 0, l.a)).multiply(qc0.setFromEuler(eu.set(l.roll, 0, 0))); qb.setFromEuler(eu.set(Math.PI / 2 + (l.r - .5) * .35, 0, l.a + (l.r - .5) * 9)); obj.quaternion.slerpQuaternions(qa, qb, k); obj.scale.setScalar(1); obj.updateMatrix(); chain.setMatrixAt(i, obj.matrix); });
    chain.instanceMatrix.needsUpdate = true;
    // dust
    for (let k = 0; k < dn; k++) { const d = dust0[k]; dp[k * 3] = d[0] + Math.sin(t * .35 * d[4] + d[3]) * .16; dp[k * 3 + 1] = FLOOR + ((d[1] - FLOOR + t * .07 * d[4]) % 5); dp[k * 3 + 2] = d[2]; } dGeo.attributes.position.needsUpdate = true; dustM.opacity = lerp(.1, .42, dim) + v * .25;
    // book + real pages fly out of the open locker
    const bOn = t > T.book - .02 && t < T.loop + .34; BK.visible = bOn;
    if (bOn) {
      vtmp.set(c7.x, c7.y, .2).project(cam); const k0 = prog(t, T.book, .55, 'outC'), out = prog(t, T.loop + .02, .3, 'inC'), z = -6, half = Math.tan(35 * RAD / 2) * 6, sx = vtmp.x * half * RW / RH, sY = vtmp.y * half;
      const by = .1, K = k0 * (1 - out), sc = lerp(.16, 1.0, EZ.outBack(clamp(K))), flo = Math.sin(t * 1.6) * .012;
      bookL.position.set(lerp(sx, 0, K), lerp(sY, by, K) + flo, z + .25); bookL.scale.setScalar(sc * 1.02); bookL.rotation.set(lerp(.5, .03, K) + Math.sin(t * 1.1) * .02, lerp(-3.6, -.2, prog(t, T.book, .75, 'outC')) + Math.sin(t * .9) * .05, lerp(-.5, 0, K));
      PAGES.forEach((g, j) => { const n = PAGES.length, s = (j % 2 ? 1 : -1), lv = Math.floor(j / 2) + 1, kk = prog(t, T.book + .22 + j * .055, .5, 'outBack') * (1 - prog(t, T.loop, .25, 'inC')); g.visible = t > T.book + .2; g.position.set(lerp(0, s * (.19 + lv * .135), kk) * (K < 1 ? K : 1) + lerp(sx, 0, K), lerp(sY, by, K) + lerp(0, .02 - lv * .035, kk) + flo, z + .12 - lv * .05 - (j % 2) * .02); g.rotation.set(0, 0, -s * lv * .085 * kk); g.scale.setScalar(sc * lerp(.9, 1 - lv * .02, kk)); });
      bkHalo.position.set(lerp(sx, 0, K), lerp(sY, 0, K), z - .4); bkHalo.material.opacity = .55 * K;
    }
    // post
    const u1 = mFin.uniforms, e = 1 / 60 * .75, A = pose(Math.max(0, t - e)), B = pose(t + e), vx = -(B.x - A.x) * p.ppu / RW, vy = -((B.y + (B.sy - 960) / B.ppu) - (A.y + (A.sy - 960) / A.ppu)) * p.ppu / RH, zm = Math.log(B.ppu / A.ppu); mMotion.uniforms.vel.value.set(vx, vy); mMotion.uniforms.zoom.value = zm;
    const moving = Math.hypot(vx, vy) + Math.abs(zm) * .5 > .0022;
    vtmp.set(c7.x, c7.y + (closed7 ? .325 : 0), .06).project(cam); mRays.uniforms.c.value.set(vtmp.x * .5 + .5, vtmp.y * .5 + .5); u1.bR.value = closed7 ? (.13 + bg * .3) * (p.ppu < 500 ? .6 : 1) : t < T.swing - .1 ? .9 * v : t < T.wed - .1 ? lerp(.9, .2, prog(t, T.swing - .1, .3)) * v : 0; mRays.uniforms.len.value = closed7 ? .6 : .85; closed7 ? mRays.uniforms.half2.value.set(.37 * p.ppu / RW, .16 * p.ppu / RH) : mRays.uniforms.half2.value.set(.74 * p.ppu / RW, .52 * p.ppu / RH);
    u1.time.value = t; u1.aper.value = bookK > .02 ? 190 * bookK : 0; u1.focus.value = 6; u1.maxC.value = 13;
    const hits = [[T.swing, .26], [T.again, .2], [T.wed, .14], [T.thu, .12], [T.swap + .4, .1], [T.fixed + .12, .1], [T.loop + .72, .05]]; u1.flash.value = hits.reduce((s, [h, a]) => s + (t >= h ? a * Math.exp(-(t - h) * 13) : 0), 0);
    u1.ca.value = Math.min(.012, shake(t) * .22); u1.expo.value = 1.0;
    return moving;
  }

  function render(t) {
    const moving = apply(t); renderer.setRenderTarget(rt); renderer.render(scene, cam); let src = rt.texture;
    if (moving) { mMotion.uniforms.t.value = src; pass(mMotion, mb); src = mb.texture; }
    mBright.uniforms.t.value = src; mBright.uniforms.px.value.set(1 / RW, 1 / RH); pass(mBright, a1); const w4 = RW >> 2, h4 = RH >> 2, w16 = RW >> 4, h16 = RH >> 4;
    mRays.uniforms.t.value = a1.texture; if (mFin.uniforms.bR.value > 0) { pass(mRays, ry); for (let k = 0; k < 2; k++) { mBlur.uniforms.t.value = ry.texture; mBlur.uniforms.dir.value.set((1 + k) / w4, 0); pass(mBlur, a2); mBlur.uniforms.t.value = a2.texture; mBlur.uniforms.dir.value.set(0, (1 + k) / h4); pass(mBlur, ry); } }
    mBlur.uniforms.t.value = a1.texture; mBlur.uniforms.dir.value.set(1 / w4, 0); pass(mBlur, a2); mBlur.uniforms.t.value = a2.texture; mBlur.uniforms.dir.value.set(0, 1 / h4); pass(mBlur, a1);
    mDown.uniforms.t.value = a1.texture; mDown.uniforms.px.value.set(2 / w4, 2 / h4); pass(mDown, c1); for (let k = 0; k < 2; k++) { mBlur.uniforms.t.value = c1.texture; mBlur.uniforms.dir.value.set((1 + k) / w16, 0); pass(mBlur, c2); mBlur.uniforms.t.value = c2.texture; mBlur.uniforms.dir.value.set(0, (1 + k) / h16); pass(mBlur, c1); }
    mFin.uniforms.tS.value = src; pass(mFin, null); renderer.getContext().finish();
  }
  return { render, secs, dbg: { THREE, renderer, scene, rt, floor, key, mFin, cam } };
}
