'use strict';
// Flat-lay promo scene. window.renderFrame(t, samples) draws time t (seconds) to #c.
// No text or glyphs are ever drawn: "copy" is placeholder bars + icons only.
(function () {
  const W = 1080, H = 1920;
  const TL = window.TL;
  const C = {
    cream: '#F3EEE3', yellow: '#FFC83D', yellowD: '#E7A713', yellowL: '#FFE39A',
    navy: '#0E1A3A', navy2: '#22325F', navyD: '#070E24', cover: '#17264F',
    blue: '#2F6BFF', red: '#E8473B', redD: '#B93125',
    white: '#FFFFFF', paper: '#FFFDF8', screen: '#FBF8F1', sheet: '#F5EFE3',
    kb: '#E6E0D3', keyS: '#D2CABB',
    skin: '#E2A67C', skinD: '#C4875E', nail: '#F3D3BE', nailL: '#FCEBDF',
    sage: '#A3BC9F', sageD: '#7F9B7C', crema: '#B4865C', wood: '#EBCF9F',
  };
  const INK = (a) => `rgba(14,26,58,${a})`;
  const SHC = (a) => `rgba(62,44,24,${a})`;
  const WHT = (a) => `rgba(255,255,255,${a})`;
  const TAU = Math.PI * 2;

  // ---------- math ----------
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const eOutC = (x) => 1 - Math.pow(1 - x, 3);
  const eInC = (x) => x * x * x;
  const eIOC = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const eOutQ = (x) => 1 - Math.pow(1 - x, 4);
  const eOutBack = (x, s = 1.70158) => { const c3 = s + 1; return 1 + c3 * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const tri = (t, a, b) => { if (t < a || t > b) return 0; const u = (t - a) / (b - a); return u < 0.25 ? u / 0.25 : 1 - (u - 0.25) / 0.75; };
  function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------- canvases ----------
  const cv = document.getElementById('c');
  const out = cv.getContext('2d');
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const work = mk(W, H);
  const ctx = work.getContext('2d');

  // ---------- path helpers ----------
  function rrPath(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function rr4Path(g, x, y, w, h, tl, tr, br, bl) {
    g.moveTo(x + tl, y); g.arcTo(x + w, y, x + w, y + h, tr); g.arcTo(x + w, y + h, x, y + h, br);
    g.arcTo(x, y + h, x, y, bl); g.arcTo(x, y, x + w, y, tl); g.closePath();
  }
  function rr(g, x, y, w, h, r, fill) { g.beginPath(); rrPath(g, x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } }
  function circ(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, Math.max(0.01, r), 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } }
  function capsulePath(g, x1, y1, x2, y2, r1, r2) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    if (L <= Math.abs(r1 - r2) + 0.5) { const r = Math.max(r1, r2); const cx = r1 > r2 ? x1 : x2, cy = r1 > r2 ? y1 : y2; g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, TAU); return; }
    const th = Math.atan2(dy, dx), ph = Math.acos((r1 - r2) / L);
    g.moveTo(x1 + r1 * Math.cos(th + ph), y1 + r1 * Math.sin(th + ph));
    g.arc(x1, y1, r1, th + ph, th + TAU - ph);
    g.arc(x2, y2, r2, th - ph, th + ph);
    g.closePath();
  }
  // Fill a shape with a two-layer soft daylight shadow (light from top-left).
  function shadowFill(g, elev, pathFn, fill, k = 1) {
    g.save(); g.fillStyle = fill;
    if (elev > 0) {
      g.shadowColor = SHC(0.13 * k); g.shadowBlur = elev * 2.6; g.shadowOffsetX = elev * 0.6; g.shadowOffsetY = elev * 1.0;
      g.beginPath(); pathFn(); g.fill();
      g.shadowColor = SHC(0.2 * k); g.shadowBlur = Math.max(1.5, elev * 0.5); g.shadowOffsetX = elev * 0.15; g.shadowOffsetY = elev * 0.28;
    }
    g.beginPath(); pathFn(); g.fill(); g.restore();
  }
  function lines(g, x, y, widths, lh, gap, color) {
    g.fillStyle = color;
    for (let i = 0; i < widths.length; i++) { g.beginPath(); rrPath(g, x, y + i * (lh + gap), widths[i], lh, lh / 2); g.fill(); }
  }
  function polyStroke(g, pts, q) { // draw polyline up to fraction q of its length; returns pen point
    let total = 0; const seg = [];
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); total += l; }
    let rem = total * clamp(q); g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    let pen = [pts[0][0], pts[0][1]];
    for (let i = 1; i < pts.length; i++) {
      if (rem <= 0) break;
      const l = seg[i - 1], u = Math.min(1, rem / l);
      pen = [lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)];
      g.lineTo(pen[0], pen[1]); rem -= l;
    }
    if (q > 0) g.stroke();
    return pen;
  }

  // ---------- skin / limbs ----------
  function silPath(g, parts) {
    g.beginPath();
    for (const p of parts) {
      if (p.k === 'c') capsulePath(g, p.x1, p.y1, p.x2, p.y2, p.r1, p.r2);
      else { const r = p.rot || 0; g.moveTo(p.x + p.rx * Math.cos(r), p.y + p.rx * Math.sin(r)); g.ellipse(p.x, p.y, p.rx, p.ry, r, 0, TAU); }
    }
  }
  // Flat fill with a shaded rim on the side away from the light. frameRot keeps light screen-fixed.
  function drawSkin(g, parts, o = {}) {
    const elev = o.elev ?? 10, base = o.color || C.skin, shade = o.shade || C.skinD, fr = o.frameRot || 0, sc = o.frameScale || 1;
    g.save(); g.fillStyle = shade;
    if (elev > 0) { g.shadowColor = SHC(o.shAlpha ?? 0.26); g.shadowBlur = elev * 1.9; g.shadowOffsetX = elev * 0.55; g.shadowOffsetY = elev * 0.9; }
    silPath(g, parts); g.fill(); g.restore();
    const ox = (o.off ?? 9) / sc;
    const dx = -ox * 0.6, dy = -ox * 0.8;
    const rx = dx * Math.cos(-fr) - dy * Math.sin(-fr), ry = dx * Math.sin(-fr) + dy * Math.cos(-fr);
    g.save(); silPath(g, parts); g.clip(); g.translate(rx, ry); g.fillStyle = base; silPath(g, parts); g.fill(); g.restore();
  }
  function ik2(bx, by, tx, ty, L1, L2, bend) {
    const dx = tx - bx, dy = ty - by;
    const d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 1, L1 + L2 - 1);
    const th = Math.atan2(dy, dx);
    const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    return { jx: bx + L1 * Math.cos(th + bend * a), jy: by + L1 * Math.sin(th + bend * a), ex: bx + d * Math.cos(th), ey: by + d * Math.sin(th) };
  }
  function pathAt(t, kf) {
    if (t <= kf[0].t) return { x: kf[0].x, y: kf[0].y, h: kf[0].h };
    for (let i = 0; i < kf.length - 1; i++) {
      const a = kf[i], b = kf[i + 1];
      if (t < b.t) {
        const u = (t - a.t) / (b.t - a.t), e = eIOC(u);
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const arc = Math.min(34, dist * 0.2) * Math.sin(Math.PI * u);
        return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), h: lerp(a.h, b.h, e) + arc };
      }
    }
    const l = kf[kf.length - 1]; return { x: l.x, y: l.y, h: l.h };
  }

  // ---------- icons ----------
  function strokeSetup(g, col, lw) { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; }
  function copyIcon(g, cx, cy, s, col, bg, lw) {
    const a = s * 0.62, r = s * 0.13;
    g.save(); strokeSetup(g, col, lw);
    g.beginPath(); rrPath(g, cx - s * 0.5, cy - s * 0.5, a, a, r); g.stroke();
    g.beginPath(); rrPath(g, cx - s * 0.12, cy - s * 0.12, a, a, r); g.fillStyle = bg; g.fill(); g.stroke();
    g.restore();
  }
  function checkIcon(g, cx, cy, s, col, lw) {
    g.save(); strokeSetup(g, col, lw); g.beginPath();
    g.moveTo(cx - s * 0.38, cy + s * 0.02); g.lineTo(cx - s * 0.1, cy + s * 0.3); g.lineTo(cx + s * 0.4, cy - s * 0.28); g.stroke(); g.restore();
  }
  function sendIcon(g, cx, cy, s, col, lw) {
    g.save(); strokeSetup(g, col, lw); g.beginPath();
    g.moveTo(cx, cy + s * 0.3); g.lineTo(cx, cy - s * 0.3); g.moveTo(cx - s * 0.26, cy - s * 0.04); g.lineTo(cx, cy - s * 0.3); g.lineTo(cx + s * 0.26, cy - s * 0.04);
    g.stroke(); g.restore();
  }
  function bsIcon(g, cx, cy, s, col, lw) {
    g.save(); strokeSetup(g, col, lw); g.beginPath();
    g.moveTo(cx - s * 0.5, cy); g.lineTo(cx - s * 0.22, cy - s * 0.3); g.lineTo(cx + s * 0.5, cy - s * 0.3); g.lineTo(cx + s * 0.5, cy + s * 0.3); g.lineTo(cx - s * 0.22, cy + s * 0.3); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(cx - s * 0.02, cy - s * 0.12); g.lineTo(cx + s * 0.22, cy + s * 0.12); g.moveTo(cx + s * 0.22, cy - s * 0.12); g.lineTo(cx - s * 0.02, cy + s * 0.12); g.stroke();
    g.restore();
  }
  function shiftIcon(g, cx, cy, s, col, lw) {
    g.save(); strokeSetup(g, col, lw); g.beginPath();
    g.moveTo(cx, cy - s * 0.42); g.lineTo(cx + s * 0.4, cy); g.lineTo(cx + s * 0.18, cy); g.lineTo(cx + s * 0.18, cy + s * 0.36); g.lineTo(cx - s * 0.18, cy + s * 0.36); g.lineTo(cx - s * 0.18, cy); g.lineTo(cx - s * 0.4, cy); g.closePath(); g.stroke(); g.restore();
  }
  function retIcon(g, cx, cy, s, col, lw) {
    g.save(); strokeSetup(g, col, lw); g.beginPath();
    g.moveTo(cx + s * 0.35, cy - s * 0.3); g.lineTo(cx + s * 0.35, cy + s * 0.1); g.lineTo(cx - s * 0.35, cy + s * 0.1);
    g.moveTo(cx - s * 0.14, cy - s * 0.1); g.lineTo(cx - s * 0.35, cy + s * 0.1); g.lineTo(cx - s * 0.14, cy + s * 0.3); g.stroke(); g.restore();
  }
  function userIcon(g, cx, cy, s, col) {
    circ(g, cx, cy - s * 0.2, s * 0.21, col);
    g.beginPath(); g.ellipse(cx, cy + s * 0.42, s * 0.36, s * 0.3, 0, Math.PI, TAU); g.closePath(); g.fillStyle = col; g.fill();
  }
  function tagIcon(g, cx, cy, s, col, bg) {
    g.save(); g.translate(cx, cy); g.rotate(-Math.PI / 4);
    const w = s * 0.44, hh = s * 0.66;
    g.beginPath(); g.moveTo(-w / 2, -hh * 0.16); g.lineTo(0, -hh / 2); g.lineTo(w / 2, -hh * 0.16); g.lineTo(w / 2, hh / 2); g.lineTo(-w / 2, hh / 2); g.closePath();
    g.fillStyle = col; g.fill(); g.lineJoin = 'round'; g.lineWidth = s * 0.08; g.strokeStyle = col; g.stroke();
    circ(g, 0, -hh * 0.14, s * 0.055, bg);
    g.restore();
  }
  function sparkle(g, x, y, s, col) {
    g.beginPath(); g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s);
    g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.closePath(); g.fillStyle = col; g.fill();
  }
  function burst(g, x, y, r0, r1, n, p, col, lw, a0 = 0, span = TAU) {
    if (p <= 0 || p >= 1) return;
    const e = eOutC(p), rs = r0 + (r1 - r0) * e, re = rs + (r1 - r0) * 0.38 * (1 - e) + 6;
    g.save(); strokeSetup(g, col, lw * (1 - p * 0.5)); g.globalAlpha *= 1 - eInC(p);
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const a = a0 + (span >= TAU - 1e-6 ? (i / n) * span : (i / (n - 1)) * span);
      g.moveTo(x + Math.cos(a) * rs, y + Math.sin(a) * rs); g.lineTo(x + Math.cos(a) * re, y + Math.sin(a) * re);
    }
    g.stroke(); g.restore();
  }

  // ---------- textures (built once) ----------
  let DESK, LIGHT, VIG, LEAF, BAND; const GRAIN = [];
  function makeDesk() {
    const c = mk(1700, 2700), g = c.getContext('2d');
    g.fillStyle = C.cream; g.fillRect(0, 0, c.width, c.height);
    const R = mulberry(42);
    for (let i = 0; i < 320; i++) {
      const x = R() * c.width, y = R() * c.height, r = 80 + R() * 300, light = R() > 0.5, a = 0.04 * R();
      const col = light ? [255, 253, 246] : [196, 178, 146];
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let p = 0; p < d.length; p += 4) { const n = (R() - 0.5) * 7; d[p] += n; d[p + 1] += n; d[p + 2] += n * 0.85; }
    g.putImageData(id, 0, 0);
    return c;
  }
  function makeLight() {
    const c = mk(W, H), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, W * 0.9, H);
    gr.addColorStop(0, 'rgba(255,250,236,0.22)'); gr.addColorStop(0.42, 'rgba(255,250,236,0)');
    gr.addColorStop(0.7, 'rgba(70,50,30,0)'); gr.addColorStop(1, 'rgba(70,50,30,0.09)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H); return c;
  }
  function makeVig() {
    const c = mk(W, H), g = c.getContext('2d');
    const gr = g.createRadialGradient(W / 2, H * 0.48, H * 0.3, W / 2, H * 0.5, H * 0.75);
    gr.addColorStop(0, 'rgba(60,42,24,0)'); gr.addColorStop(1, 'rgba(60,42,24,0.17)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H); return c;
  }
  function makeGrain(seed) {
    const c = mk(540, 960), g = c.getContext('2d'), id = g.createImageData(540, 960), d = id.data, R = mulberry(seed);
    for (let p = 0; p < d.length; p += 4) { const v = 128 + (R() + R() - 1) * 46; d[p] = d[p + 1] = d[p + 2] = v; d[p + 3] = 255; }
    g.putImageData(id, 0, 0); return c;
  }
  function makeLeaf() {
    const c = mk(1000, 1200), g = c.getContext('2d'), tmp = mk(1000, 1200), tg = tmp.getContext('2d');
    tg.fillStyle = 'rgb(60,42,22)'; tg.strokeStyle = 'rgb(60,42,22)';
    const branch = (x0, y0, x1, y1, n, sz, seed) => {
      tg.lineWidth = 9; tg.beginPath(); tg.moveTo(x0, y0); tg.quadraticCurveTo((x0 + x1) / 2 + 80, (y0 + y1) / 2, x1, y1); tg.stroke();
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = lerp(x0, x1, u) + Math.sin(u * Math.PI) * 60, y = lerp(y0, y1, u);
        const s = sz * (0.7 + 0.5 * hash(seed + i)), side = i % 2 ? 1 : -1;
        tg.beginPath(); tg.ellipse(x + side * s * 0.95, y + side * 8, s, s * 0.62, side * 0.7 + u, 0, TAU); tg.fill();
      }
    };
    branch(980, 0, 420, 900, 13, 58, 1); branch(900, 120, 1000, 1100, 9, 46, 30); branch(760, 0, 560, 420, 6, 40, 60);
    g.filter = 'blur(26px)'; g.drawImage(tmp, 0, 0); g.filter = 'none';
    return c;
  }
  function makeBand() {
    const c = mk(900, 2600), g = c.getContext('2d');
    g.filter = 'blur(60px)'; g.fillStyle = 'rgb(60,42,22)';
    g.fillRect(200, 100, 170, 2400); g.fillRect(560, 100, 90, 2400); g.filter = 'none';
    return c;
  }
  function init() {
    DESK = makeDesk(); LIGHT = makeLight(); VIG = makeVig(); LEAF = makeLeaf(); BAND = makeBand();
    for (let i = 0; i < 6; i++) GRAIN.push(makeGrain(1000 + i * 77));
  }

  // ---------- camera ----------
  function cam(g, { fx = 540, fy = 960, z = 1, rot = 0, sx = 0, sy = 0 }) {
    g.translate(W / 2 + sx, H / 2 + sy); g.rotate(rot); g.scale(z, z); g.translate(-fx, -fy);
  }
  const punch = (lt) => 1 + 0.04 * (1 - eOutC(clamp(lt / 0.32)));
  function shake(t, t0, amp, dur) {
    if (t < t0 || t > t0 + dur) return [0, 0];
    const k = 1 - (t - t0) / dur, a = amp * k * k;
    return [a * Math.sin((t - t0) * 95), a * Math.cos((t - t0) * 71)];
  }
  function drawDesk(g) { g.drawImage(DESK, 540 - 850, 960 - 1350); }
  function leafShadow(g, t, a, x = 300, y = -160) {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.085 * a;
    g.drawImage(LEAF, x + Math.sin(t * 0.9) * 16, y + Math.cos(t * 0.7) * 10); g.restore();
  }

  // ---------- props ----------
  function drawMug(g, R) {
    shadowFill(g, 10, () => capsulePath(g, R * 0.6, 0, R * 1.5, 0, R * 0.24, R * 0.22), C.navy);
    rr(g, R * 1.02, -R * 0.07, R * 0.36, R * 0.14, R * 0.07, '#D9CFBD');
    shadowFill(g, 14, () => g.arc(0, 0, R, 0, TAU), C.navy);
    circ(g, 0, 0, R * 0.9, C.navy2);
    const gr = g.createRadialGradient(-R * 0.25, -R * 0.25, R * 0.05, 0, 0, R * 0.82);
    gr.addColorStop(0, '#7C5338'); gr.addColorStop(1, '#43291A'); circ(g, 0, 0, R * 0.8, gr);
    g.save(); g.globalAlpha = 0.5; g.lineWidth = R * 0.07; g.strokeStyle = C.crema; g.beginPath(); g.arc(0, 0, R * 0.68, 0, TAU); g.stroke();
    g.globalAlpha = 0.35; g.beginPath(); g.ellipse(-R * 0.08, R * 0.05, R * 0.32, R * 0.2, 0.5, 0, TAU); g.lineWidth = R * 0.05; g.stroke(); g.restore();
    g.save(); g.globalAlpha = 0.3; g.beginPath(); g.ellipse(-R * 0.32, -R * 0.36, R * 0.22, R * 0.07, -0.75, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  function drawSprig(g, s, seed) {
    const N = 11, pts = [];
    for (let i = 0; i <= N; i++) { const u = i / N; pts.push([60 * s * Math.sin(u * 2.3), -600 * s * u]); }
    g.save(); strokeSetup(g, C.sageD, 7 * s);
    g.shadowColor = SHC(0.18); g.shadowBlur = 6; g.shadowOffsetX = 3; g.shadowOffsetY = 5;
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.stroke(); g.restore();
    for (let i = 1; i < N; i++) {
      const [x, y] = pts[i]; const u = i / N, side = i % 2 ? 1 : -1, sz = (1 - u * 0.45) * 62 * s * (0.85 + 0.3 * hash(seed + i));
      const ang = side * 0.9 - 0.2 + (hash(seed * 3 + i) - 0.5) * 0.4;
      const lx = x + Math.cos(ang) * sz * 0.95 * side, ly = y + Math.sin(ang) * sz * 0.55 * side - 10 * s;
      g.save(); g.translate(lx, ly); g.rotate(ang);
      shadowFill(g, 5, () => g.ellipse(0, 0, sz, sz * 0.72, 0, 0, TAU), C.sage);
      g.beginPath(); g.ellipse(0, 0, sz, sz * 0.72, 0, 0, Math.PI); g.fillStyle = 'rgba(80,110,80,0.16)'; g.fill();
      g.restore();
    }
  }
  function drawPencil(g, L) {
    shadowFill(g, 7, () => rrPath(g, 68, -17, L - 108, 34, 4), C.navy);
    g.fillStyle = C.navy2; g.fillRect(68, -17, L - 108, 10);
    rr(g, L - 42, -17, 28, 34, 3, '#D9B45A'); rr(g, L - 18, -17, 24, 34, 9, '#EE8F7E');
    g.beginPath(); g.moveTo(68, -17); g.lineTo(68, 17); g.lineTo(14, 4); g.lineTo(14, -4); g.closePath(); g.fillStyle = C.wood; g.fill();
    g.beginPath(); g.moveTo(22, -6); g.lineTo(22, 6); g.lineTo(0, 0); g.closePath(); g.fillStyle = '#2B2F3A'; g.fill();
  }
  function drawMarker(g, elev) { // tip at origin, body along +x
    shadowFill(g, elev, () => rrPath(g, 60, -29, 380, 58, 24), C.yellow);
    rr(g, 400, -30, 70, 60, 26, C.navy);
    g.beginPath(); g.moveTo(64, -29); g.lineTo(64, 29); g.lineTo(30, 17); g.lineTo(30, -17); g.closePath(); g.fillStyle = C.navy; g.fill();
    g.beginPath(); g.moveTo(33, -13); g.lineTo(33, 13); g.lineTo(3, 7); g.lineTo(0, -5); g.closePath(); g.fillStyle = C.yellowD; g.fill();
    rr(g, 82, -22, 290, 9, 4.5, WHT(0.4));
  }

  // ---------- cards & paper ----------
  function bubble(g, x, y, w, h, isOut, seed, k = 1) {
    const r = 34;
    g.save(); g.globalAlpha *= k;
    const path = () => (isOut ? rr4Path(g, x, y, w, h, r, r, 8, r) : rr4Path(g, x, y, w, h, r, r, r, 8));
    shadowFill(g, 3, path, isOut ? C.navy : C.white, 0.8);
    const n = Math.max(1, Math.round((h - 44) / 40));
    const ws = []; for (let i = 0; i < n; i++) ws.push((w - 68) * (i === n - 1 && n > 1 ? 0.4 + 0.3 * hash(seed + i) : 0.78 + 0.22 * hash(seed + i)));
    const th = n * 15 + (n - 1) * 24;
    lines(g, x + 34, y + (h - th) / 2, ws, 15, 24, isOut ? WHT(0.6) : INK(0.2));
    g.restore();
  }
  function stripeCard(g, w, h, col, seed, pulse = 0, iconCol = C.blue) {
    const r = 34;
    shadowFill(g, 11, () => rrPath(g, -w / 2, -h / 2, w, h, r), C.white);
    g.save(); g.beginPath(); rrPath(g, -w / 2, -h / 2, w, h, r); g.clip();
    g.fillStyle = col; g.fillRect(-w / 2, -h / 2, 26 + pulse * 18, h); g.restore();
    circ(g, -w / 2 + 112, -h / 2 + 92, 46, col);
    g.save(); g.beginPath(); g.arc(-w / 2 + 112, -h / 2 + 92, 46, 0, TAU); g.clip(); userIcon(g, -w / 2 + 112, -h / 2 + 98, 62, WHT(0.85)); g.restore();
    rr(g, -w / 2 + 180, -h / 2 + 62, 250, 22, 11, INK(0.85));
    rr(g, -w / 2 + 180, -h / 2 + 100, 140, 14, 7, INK(0.28));
    lines(g, -w / 2 + 70, -h / 2 + 170, [w * 0.74, w * 0.5 + 80 * hash(seed)], 15, 24, INK(0.17));
    circ(g, w / 2 - 74, -h / 2 + 78, 36, 'rgba(47,107,255,0.10)');
    copyIcon(g, w / 2 - 74, -h / 2 + 78, 34, iconCol, '#F2F5FF', 5);
  }
  function gridCard(g, w, h, col, seed) {
    shadowFill(g, 4, () => rrPath(g, -w / 2, -h / 2, w, h, 20), C.white, 0.9);
    g.save(); g.beginPath(); rrPath(g, -w / 2, -h / 2, w, h, 20); g.clip(); g.fillStyle = col; g.fillRect(-w / 2, -h / 2, 12, h); g.restore();
    circ(g, -w / 2 + 40, -h / 2 + 38, 15, col);
    rr(g, -w / 2 + 64, -h / 2 + 30, w * 0.42, 14, 7, INK(0.75));
    lines(g, -w / 2 + 28, -h / 2 + 72, [w - 56, (w - 56) * (0.6 + 0.3 * hash(seed))], 11, 16, INK(0.16));
    copyIcon(g, w / 2 - 30, h / 2 - 28, 20, C.blue, C.white, 3.4);
  }
  function drawSheet(g, w, h, col, seed) {
    shadowFill(g, 8, () => rrPath(g, -w / 2, -h / 2, w, h, 10), C.paper);
    g.save(); g.beginPath(); rrPath(g, -w / 2, -h / 2, w, h, 10); g.clip(); g.fillStyle = col; g.fillRect(-w / 2, -h / 2, w, h * 0.085); g.restore();
    rr(g, -w / 2 + 40, -h / 2 + h * 0.13, w * 0.5, 20, 10, INK(0.82));
    rr(g, -w / 2 + 40, -h / 2 + h * 0.13 + 34, w * 0.3, 12, 6, INK(0.28));
    for (let i = 0; i < 3; i++) {
      const y = -h / 2 + h * 0.28 + i * h * 0.22, bw = w - 80, bh = h * 0.17;
      rr(g, -w / 2 + 40, y, bw, bh, 14, C.sheet);
      g.save(); g.beginPath(); rrPath(g, -w / 2 + 40, y, bw, bh, 14); g.clip(); g.fillStyle = col; g.fillRect(-w / 2 + 40, y, 9, bh); g.restore();
      lines(g, -w / 2 + 68, y + bh * 0.28, [bw * 0.78, bw * (0.45 + 0.3 * hash(seed + i))], 10, 14, INK(0.2));
    }
  }
  function coverScreen(g, sw, sh, t) {
    g.fillStyle = C.cover; g.fillRect(0, 0, sw, sh);
    circ(g, sw * 0.8, sh * 0.2, sw * 0.27, C.yellow);
    circ(g, sw * 0.8, sh * 0.2, sw * 0.17, C.yellowL);
    rr(g, sw * 0.14, sh * 0.1, sw * 0.44, sh * 0.042, sh * 0.021, C.paper);
    rr(g, sw * 0.14, sh * 0.165, sw * 0.32, sh * 0.042, sh * 0.021, C.paper);
    rr(g, sw * 0.14, sh * 0.235, sw * 0.18, sh * 0.018, sh * 0.009, C.yellow);
    const cards = [[C.yellow, -0.08, 0.47], [C.blue, 0.05, 0.6], [C.red, -0.03, 0.73]];
    cards.forEach(([col, rot, yy], i) => {
      g.save(); g.translate(sw * (0.48 + i * 0.03), sh * yy); g.rotate(rot);
      const cw = sw * 0.62, ch = sh * 0.1;
      shadowFill(g, 6, () => rrPath(g, -cw / 2, -ch / 2, cw, ch, ch * 0.3), C.paper);
      g.save(); g.beginPath(); rrPath(g, -cw / 2, -ch / 2, cw, ch, ch * 0.3); g.clip(); g.fillStyle = col; g.fillRect(-cw / 2, -ch / 2, cw * 0.06, ch); g.restore();
      lines(g, -cw / 2 + cw * 0.12, -ch * 0.2, [cw * 0.6, cw * 0.4], ch * 0.12, ch * 0.14, INK(0.22));
      g.restore();
    });
    rr(g, sw * 0.14, sh * 0.9, sw * 0.3, sh * 0.016, sh * 0.008, WHT(0.45));
    const sp = g.createLinearGradient(0, 0, sw * 0.09, 0);
    sp.addColorStop(0, 'rgba(0,0,0,0.38)'); sp.addColorStop(0.55, WHT(0.07)); sp.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sp; g.fillRect(0, 0, sw * 0.09, sh);
    if (t >= TL.shine && t <= TL.shine + 0.65) {
      const u = eIOC(prog(t, TL.shine, TL.shine + 0.65)), x = lerp(-sw * 0.8, sw * 1.6, u);
      g.save(); g.translate(x, sh / 2); g.rotate(0.45);
      const gr = g.createLinearGradient(-90, 0, 90, 0);
      gr.addColorStop(0, WHT(0)); gr.addColorStop(0.5, WHT(0.32)); gr.addColorStop(1, WHT(0));
      g.fillStyle = gr; g.fillRect(-90, -sh, 180, sh * 2); g.restore();
    }
  }
  function drawSticker(g, R, elev) {
    const path = () => { const n = 26, M = n * 8; for (let i = 0; i <= M; i++) { const a = (i / M) * TAU, r = R * (1 + 0.032 * Math.cos(a * n)); const x = r * Math.cos(a), y = r * Math.sin(a); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); };
    shadowFill(g, elev, path, C.red);
    g.save(); g.beginPath(); path(); g.clip();
    const gr = g.createRadialGradient(-R * 0.4, -R * 0.4, R * 0.1, 0, 0, R * 1.1);
    gr.addColorStop(0, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(120,20,10,0.16)'); g.fillStyle = gr; g.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4); g.restore();
    g.save(); g.setLineDash([R * 0.1, R * 0.075]); g.lineWidth = R * 0.045; g.strokeStyle = WHT(0.92); g.beginPath(); g.arc(0, 0, R * 0.8, 0, TAU); g.stroke(); g.restore();
    tagIcon(g, 0, 0, R * 0.95, '#FFFFFF', C.red);
    g.save(); g.globalAlpha = 0.22; strokeSetup(g, '#fff', R * 0.06); g.beginPath(); g.arc(0, 0, R * 0.9, Math.PI * 1.08, Math.PI * 1.45); g.stroke(); g.restore();
  }
  function drawCalendar(g, t, checkFn) {
    const w = 880, h = 1120;
    shadowFill(g, 12, () => rrPath(g, -w / 2, -h / 2, w, h, 16), C.paper);
    rr(g, -400, -505, 800, 140, 22, C.navy);
    circ(g, -328, -435, 38, C.yellow);
    rr(g, -266, -458, 250, 24, 12, WHT(0.88)); rr(g, -266, -420, 150, 14, 7, WHT(0.35));
    rr(g, 250, -455, 110, 40, 20, C.yellow);
    for (let c = 0; c < 6; c++) circ(g, -400 + 133.33 * (c + 0.5), -328, 6, INK(0.3));
    g.save(); g.strokeStyle = INK(0.12); g.lineWidth = 3; g.beginPath();
    for (let c = 0; c <= 6; c++) { const x = -400 + c * 133.33; g.moveTo(x, -300); g.lineTo(x, 520); }
    for (let r = 0; r <= 5; r++) { const y = -300 + r * 164; g.moveTo(-400, y); g.lineTo(400, y); }
    g.stroke(); g.restore();
    for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) circ(g, -400 + c * 133.33 + 22, -300 + r * 164 + 24, 6, INK(0.26));
    if (checkFn) checkFn(g);
    for (let i = 0; i < 11; i++) {
      const x = -375 + i * 75;
      circ(g, x, -528, 11, '#D8CFBE');
      shadowFill(g, 4, () => rrPath(g, x - 7, -580, 14, 62, 7), C.navy);
    }
  }
  const calCell = (k) => { const c = k % 6, r = Math.floor(k / 6); return [-400 + 133.33 * (c + 0.5), -300 + 164 * (r + 0.5)]; };
  const checkPts = (k) => { const [x, y] = calCell(k); return [[x - 34, y + 2], [x - 9, y + 30], [x + 38, y - 32]]; };

  function stickyNotes(g, x, y, rot) {
    g.save(); g.translate(x, y); g.rotate(rot);
    shadowFill(g, 4, () => rrPath(g, -110, -110, 220, 220, 8), C.yellowD);
    g.rotate(0.12); shadowFill(g, 5, () => rrPath(g, -110, -110, 220, 220, 8), C.yellow);
    lines(g, -76, -60, [150, 120, 86], 12, 20, 'rgba(14,26,58,0.22)');
    g.restore();
  }

  // ---------- devices ----------
  const PH = { w: 880, h: 1810, b: 24 };
  const SW = PH.w - 2 * PH.b, SHT = PH.h - 2 * PH.b; // 832 x 1762
  function drawPhone(g, screenFn, elev = 16) {
    const { w, h, b } = PH;
    rr(g, w / 2 - 4, -h / 2 + 380, 12, 150, 5, C.navy2);
    rr(g, -w / 2 - 8, -h / 2 + 330, 12, 90, 5, C.navy2); rr(g, -w / 2 - 8, -h / 2 + 450, 12, 150, 5, C.navy2);
    shadowFill(g, elev, () => rrPath(g, -w / 2, -h / 2, w, h, 118), C.navy);
    g.save(); g.lineWidth = 3; g.strokeStyle = WHT(0.1); g.beginPath(); rrPath(g, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 114); g.stroke(); g.restore();
    g.save(); g.translate(-w / 2 + b, -h / 2 + b); g.beginPath(); rrPath(g, 0, 0, SW, SHT, 96); g.clip();
    screenFn(g);
    const gr = g.createLinearGradient(0, 0, SW, SHT * 0.7);
    gr.addColorStop(0, WHT(0.1)); gr.addColorStop(0.45, WHT(0)); g.fillStyle = gr; g.fillRect(0, 0, SW, SHT);
    g.restore();
    rr(g, -100, -h / 2 + b + 22, 200, 56, 28, '#04070E');
  }
  function drawTablet(g, w, h, screenFn, elev = 16) {
    const R = Math.min(w, h) * 0.075, b = Math.min(w, h) * 0.038;
    shadowFill(g, elev, () => rrPath(g, -w / 2, -h / 2, w, h, R), C.navy);
    g.save(); g.lineWidth = 3; g.strokeStyle = WHT(0.09); g.beginPath(); rrPath(g, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, R - 4); g.stroke(); g.restore();
    circ(g, 0, -h / 2 + b / 2, 4, '#2A3866');
    const sw = w - 2 * b, sh = h - 2 * b;
    g.save(); g.translate(-w / 2 + b, -h / 2 + b); g.beginPath(); rrPath(g, 0, 0, sw, sh, R * 0.5); g.clip();
    screenFn(g, sw, sh);
    const gr = g.createLinearGradient(0, 0, sw, sh * 0.8);
    gr.addColorStop(0, WHT(0.09)); gr.addColorStop(0.5, WHT(0)); g.fillStyle = gr; g.fillRect(0, 0, sw, sh);
    g.restore();
  }

  // ---------- chat UI ----------
  function statusBar(g) {
    rr(g, 70, 36, 64, 18, 9, INK(0.85));
    for (let i = 0; i < 4; i++) rr(g, 630 + i * 14, 54 - (8 + i * 6), 9, 8 + i * 6, 3, INK(0.85));
    g.save(); g.lineWidth = 3; g.strokeStyle = INK(0.45); g.beginPath(); rrPath(g, 704, 32, 52, 24, 7); g.stroke(); g.restore();
    rr(g, 708, 36, 36, 16, 4, INK(0.85)); rr(g, 759, 39, 5, 10, 2, INK(0.45));
  }
  function chatHeader(g) {
    g.save(); strokeSetup(g, C.blue, 7); g.beginPath(); g.moveTo(60, 128); g.lineTo(38, 150); g.lineTo(60, 172); g.stroke(); g.restore();
    circ(g, 128, 150, 42, C.yellow);
    g.save(); g.beginPath(); g.arc(128, 150, 42, 0, TAU); g.clip(); userIcon(g, 128, 156, 58, C.navy); g.restore();
    rr(g, 190, 126, 200, 22, 11, INK(0.85)); rr(g, 190, 160, 116, 15, 7.5, INK(0.3));
    g.save(); strokeSetup(g, C.blue, 6);
    g.beginPath(); rrPath(g, 650, 134, 52, 34, 9); g.stroke();
    g.beginPath(); g.moveTo(712, 151); g.lineTo(732, 138); g.lineTo(732, 164); g.closePath(); g.stroke();
    g.beginPath(); g.arc(782, 151, 19, 0, TAU); g.stroke(); g.restore();
    g.fillStyle = INK(0.08); g.fillRect(0, 214, SW, 3);
  }
  const THREAD = [
    { x: 24, y: 250, w: 520, h: 140, out: 0, seed: 11 },
    { x: SW - 24 - 420, y: 420, w: 420, h: 104, out: 1, seed: 12 },
    { x: 24, y: 556, w: 470, h: 104, out: 0, seed: 13 },
    { x: 24, y: 690, w: 610, h: 230, out: 0, seed: 14 },
  ];
  function thread(g) { for (const b of THREAD) bubble(g, b.x, b.y, b.w, b.h, b.out, b.seed); }

  function buildKeys(y0) {
    const ks = {}, kw = 70.4, gap = 12;
    for (let i = 0; i < 10; i++) ks['r1-' + i] = { x: 10 + i * (kw + gap), y: y0 + 14, w: kw, h: 100 };
    for (let i = 0; i < 9; i++) ks['r2-' + i] = { x: 51.2 + i * (kw + gap), y: y0 + 130, w: kw, h: 100 };
    ks.shift = { x: 10, y: y0 + 246, w: 100, h: 100, sp: 1, icon: shiftIcon };
    for (let i = 0; i < 7; i++) ks['r3-' + i] = { x: 133.6 + i * (kw + gap), y: y0 + 246, w: kw, h: 100 };
    ks.bs = { x: 722, y: y0 + 246, w: 100, h: 100, sp: 1, icon: bsIcon };
    ks.num = { x: 10, y: y0 + 362, w: 150, h: 100, sp: 1 };
    ks.space = { x: 172, y: y0 + 362, w: 488, h: 100 };
    ks.ret = { x: 672, y: y0 + 362, w: 150, h: 100, sp: 1, icon: retIcon };
    return ks;
  }
  const KB_Y = 1136;
  const KEYS = buildKeys(KB_Y);
  const keyC = (id) => ({ x: KEYS[id].x + KEYS[id].w / 2, y: KEYS[id].y + KEYS[id].h / 2 });
  function keyboard(g, pressed) {
    g.fillStyle = C.kb; g.fillRect(0, KB_Y, SW, SHT - KB_Y);
    for (const id in KEYS) {
      const k = KEYS[id], p = pressed[id] || 0;
      rr(g, k.x, k.y + 3, k.w, k.h, 14, INK(0.16));
      const base = k.sp ? [210, 202, 187] : [255, 255, 255], dn = [196, 188, 172];
      const col = `rgb(${base.map((v, i) => Math.round(lerp(v, dn[i], p))).join(',')})`;
      rr(g, k.x, k.y + p * 2, k.w, k.h, 14, col);
      if (k.icon) k.icon(g, k.x + k.w / 2, k.y + k.h / 2 + p * 2, 40, INK(0.7), 4.5);
    }
    g.save(); g.lineWidth = 4.5; g.strokeStyle = INK(0.45);
    g.beginPath(); g.arc(62, KB_Y + 540, 22, 0, TAU); g.stroke();
    g.beginPath(); g.arc(54, KB_Y + 534, 2.5, 0, TAU); g.arc(70, KB_Y + 534, 2.5, 0, TAU); g.fillStyle = INK(0.45); g.fill();
    g.beginPath(); g.arc(62, KB_Y + 542, 10, 0.2, Math.PI - 0.2); g.stroke();
    g.beginPath(); rrPath(g, 762, KB_Y + 518, 20, 32, 10); g.stroke(); g.beginPath(); g.arc(772, KB_Y + 540, 16, 0.1, Math.PI - 0.1); g.stroke(); g.restore();
    rr(g, SW / 2 - 130, SHT - 26, 260, 10, 5, INK(0.8));
  }
  function ripple(g, x, y, t, t0) {
    const u = (t - t0) / 0.34; if (u < 0 || u > 1) return;
    circ(g, x, y, 20 + 52 * eOutC(u), `rgba(47,107,255,${0.17 * (1 - u)})`);
  }

  // ---------- hand holding the phone ----------
  const TH = { bx: 900, by: 1660, L1: 370, L2: 320 }; // thumb base in screen-local px
  const toPhone = (x, y) => [x - SW / 2, y - SHT / 2];
  function handBack(g) {
    drawSkin(g, [{ k: 'e', x: 300, y: 690, rx: 340, ry: 300, rot: -0.45 }], { elev: 18 });
    drawSkin(g, [{ k: 'c', x1: 560, y1: 1020, x2: 920, y2: 1760, r1: 250, r2: 270 }], { elev: 18, color: C.navy, shade: C.navyD });
  }
  function fingersLeft(g) {
    const ys = [-110, 12, 132, 246], rs = [60, 62, 59, 51];
    for (let i = 0; i < 4; i++) {
      const y = ys[i];
      drawSkin(g, [{ k: 'c', x1: -PH.w / 2 - 230, y1: y + 70 + i * 14, x2: -PH.w / 2 - 16, y2: y, r1: rs[i] + 6, r2: rs[i] }], { elev: 9 });
      g.save(); g.globalAlpha = 0.35; strokeSetup(g, C.skinD, 4);
      g.beginPath(); g.moveTo(-PH.w / 2 - 92, y + 30 - rs[i] * 0.55); g.quadraticCurveTo(-PH.w / 2 - 82, y + 26, -PH.w / 2 - 92, y + 26 + rs[i] * 0.55); g.stroke(); g.restore();
    }
  }
  function drawThumb(g, th) {
    const [cx, cy] = toPhone(th.x, th.y), [bx, by] = toPhone(TH.bx, TH.by);
    let ux = cx - bx, uy = cy - by; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    const hov = Math.max(0, th.h), s = 1 + hov * 0.0022;
    const ex0 = cx - ux * 22, ey0 = cy - uy * 22, d = Math.hypot(ex0 - bx, ey0 - by), bend = Math.min(58, d * 0.09);
    const k = { ex: ex0, ey: ey0, jx: bx + (ex0 - bx) * 0.52 - uy * bend, jy: by + (ey0 - by) * 0.52 + ux * bend };
    drawSkin(g, [
      { k: 'e', x: bx + 60, y: by + 160, rx: 190, ry: 250, rot: -0.45 },
      { k: 'c', x1: bx, y1: by, x2: k.jx, y2: k.jy, r1: 100, r2: 84 },
      { k: 'c', x1: k.jx, y1: k.jy, x2: k.ex, y2: k.ey, r1: 84 * s, r2: 71 * s },
    ], { elev: 9 + hov * 0.75, shAlpha: 0.3 });
    const dx = k.ex - k.jx, dy = k.ey - k.jy, L = Math.hypot(dx, dy) || 1, vx = dx / L, vy = dy / L;
    g.save(); g.translate(k.ex - vx * 22 * s, k.ey - vy * 22 * s); g.rotate(Math.atan2(vy, vx));
    g.beginPath(); g.ellipse(0, 0, 44 * s, 36 * s, 0, 0, TAU); g.fillStyle = C.nail; g.fill();
    g.beginPath(); g.ellipse(16 * s, 0, 22 * s, 31 * s, 0, -Math.PI / 2, Math.PI / 2); g.fillStyle = C.nailL; g.fill();
    g.globalAlpha = 0.5; strokeSetup(g, C.skinD, 3); g.beginPath(); g.ellipse(0, 0, 44 * s, 36 * s, 0, 0.6, 2.5); g.stroke();
    g.restore();
    g.save(); g.translate(k.jx, k.jy); g.rotate(Math.atan2(vy, vx)); g.globalAlpha = 0.45; strokeSetup(g, C.skinD, 4);
    g.beginPath(); g.moveTo(-6, -46); g.quadraticCurveTo(6, -10, -6, 30); g.moveTo(8, -38); g.quadraticCurveTo(18, -8, 8, 22); g.stroke(); g.restore();
  }
  function phoneRig(g, screenFn, th) {
    handBack(g);
    drawPhone(g, screenFn);
    fingersLeft(g);
    if (th) drawThumb(g, th);
  }

  // ---------- SHOT 1: typing, hesitation, delete, frustrated tap ----------
  const KF1 = (() => {
    const k = [{ t: 0, x: 640, y: 1290, h: 42 }];
    TL.keys.forEach((tk, i) => { const p = keyC(TL.keyIds[i]); k.push({ t: tk - 0.012, x: p.x, y: p.y, h: 0 }, { t: tk + 0.03, x: p.x, y: p.y, h: 0 }); });
    k.push({ t: 1.42, x: 560, y: 1250, h: 46 }, { t: 1.58, x: 612, y: 1292, h: 52 });
    const b = keyC('bs');
    k.push({ t: TL.bsDown - 0.012, x: b.x, y: b.y, h: 0 }, { t: TL.bsUp, x: b.x, y: b.y, h: 0 });
    k.push({ t: TL.lift1, x: 690, y: 1330, h: 60 }, { t: TL.tableTap + 0.12, x: 684, y: 1336, h: 44 }, { t: 3.0, x: 660, y: 1312, h: 47 });
    return k;
  })();
  function typedCount(t) { let n = 0; for (const k of TL.keys) if (t >= k) n++; let d = 0; for (const k of TL.dels) if (t >= k) d++; return Math.max(0, n - d); }
  function inputContent(g, t, y) {
    const n = typedCount(t);
    let x = 62, lastEdit = 0, trailingSpace = false, wordStart = -1;
    for (const k of TL.keys.concat(TL.dels)) if (t >= k) lastEdit = Math.max(lastEdit, k);
    const deleting = t >= TL.dels[0];
    const segs = [];
    for (let i = 0; i < n; i++) {
      if (TL.keyTypes[i] === 's') { if (wordStart >= 0) { segs.push([wordStart, x]); wordStart = -1; } x += 20; trailingSpace = true; continue; }
      trailingSpace = false;
      if (wordStart < 0) wordStart = x;
      const cw = 28 + 9 * hash(i + 3), age = t - TL.keys[i];
      x += deleting ? cw : cw * eOutC(clamp(age / 0.07));
    }
    if (wordStart >= 0) segs.push([wordStart, x]);
    for (const [a, b] of segs) if (b - a > 1) rr(g, a, y + 37, b - a, 18, 9, INK(0.78));
    const phase = (t - lastEdit) % 1.0;
    if (t - lastEdit < 0.12 || phase < 0.55) rr(g, x + (trailingSpace ? 2 : 8), y + 24, 5, 44, 2.5, C.blue);
    return n;
  }
  function screen1(g, t) {
    g.fillStyle = C.screen; g.fillRect(0, 0, SW, SHT);
    statusBar(g); chatHeader(g); thread(g);
    const y = 1010;
    rr(g, 24, y, 696, 92, 46, C.white);
    g.save(); g.lineWidth = 3; g.strokeStyle = INK(0.12); g.beginPath(); rrPath(g, 24, y, 696, 92, 46); g.stroke(); g.restore();
    const n = inputContent(g, t, y);
    circ(g, 776, y + 46, 44, n > 0 ? C.blue : INK(0.16)); sendIcon(g, 776, y + 46, 44, '#fff', 7);
    const pressed = {};
    TL.keys.forEach((tk, i) => { const v = tri(t, tk - 0.015, tk + 0.1); if (v > 0) pressed[TL.keyIds[i]] = Math.max(pressed[TL.keyIds[i]] || 0, v); });
    if (t >= TL.bsDown - 0.015 && t <= TL.bsUp + 0.04) pressed.bs = 1;
    keyboard(g, pressed);
    TL.keys.forEach((tk, i) => { const p = keyC(TL.keyIds[i]); ripple(g, p.x, p.y, t, tk); });
    const b = keyC('bs'); ripple(g, b.x, b.y, t, TL.bsDown); ripple(g, b.x, b.y, t, 1.99);
  }
  function shot1(g, t, lt) {
    const lift = sstep(TL.lift0, TL.lift1, t), slam = sstep(TL.lift1, TL.tableTap, t), rec = sstep(TL.tableTap, TL.tableTap + 0.4, t);
    const dt = t - TL.tableTap, wob = dt > 0 ? Math.exp(-dt * 9) * Math.sin(dt * 44) : 0;
    const rigS = 1 + 0.03 * lift - 0.048 * slam + 0.018 * rec + 0.01 * wob;
    const rigY = -16 * lift + 26 * slam - 10 * rec;
    const [sx, sy] = shake(t, TL.tableTap, 16, 0.32);
    const z = lerp(1.2, 1.27, eIOC(lt / 3)) * punch(lt);
    g.save(); cam(g, { fx: 622, fy: 1185, z, rot: 0.012, sx, sy });
    drawDesk(g);
    g.save(); g.translate(560, 965 + rigY); g.rotate(-0.035); g.scale(rigS, rigS);
    phoneRig(g, (sg) => screen1(sg, t), pathAt(t, KF1));
    const p = prog(t, TL.tableTap, TL.tableTap + 0.3);
    burst(g, -PH.w / 2 - 10, PH.h / 2 - 40, 40, 120, 3, p, C.navy, 9, Math.PI * 0.62, Math.PI * 0.42);
    burst(g, PH.w / 2 + 10, PH.h / 2 - 300, 50, 130, 3, p, C.navy, 9, -Math.PI * 0.18, Math.PI * 0.36);
    g.restore();
    g.restore();
  }

  // ---------- SHOT 2: copy -> drop -> send ----------
  const KF2 = [
    { t: 3.0, x: 560, y: 1330, h: 46 },
    { t: TL.copyTap - 0.012, x: 416, y: 1420, h: 0 }, { t: TL.copyTap + 0.08, x: 416, y: 1420, h: 0 },
    { t: 3.62, x: 760, y: 1290, h: 62 }, { t: 5.0, x: 772, y: 1280, h: 58 },
  ];
  const NEWB = { x: SW - 24 - 560, y: 960, w: 560, h: 200 };
  function screen2(g, t, still) {
    g.fillStyle = C.screen; g.fillRect(0, 0, SW, SHT);
    statusBar(g); chatHeader(g); thread(g);
    // input bar (bottom, no keyboard)
    const iy = 1630, glow = t >= TL.drop ? 1 - prog(t, TL.drop, TL.drop + 0.35) : 0;
    rr(g, 24, iy, 616, 92, 46, C.white);
    g.save(); g.lineWidth = 3 + glow * 5; g.strokeStyle = glow > 0 ? `rgba(255,200,61,${0.35 + glow * 0.65})` : INK(0.12); g.beginPath(); rrPath(g, 24, iy, 616, 92, 46); g.stroke(); g.restore();
    const sendP = tri(t, TL.send - 0.04, TL.send + 0.16), hasChip = t >= TL.drop && t < TL.send;
    const sr = 44 * (1 + 0.16 * sendP);
    circ(g, 700, iy + 46, sr, hasChip || sendP > 0 ? C.blue : INK(0.16)); sendIcon(g, 700, iy + 46, sr, '#fff', 7);
    rr(g, SW / 2 - 130, SHT - 26, 260, 10, 5, INK(0.8));

    // flying / landed message
    const fx = 330, fy = iy + 46;
    if (t >= TL.send) {
      const u = prog(t, TL.send, TL.land), e = eIOC(u);
      const ex = NEWB.x + NEWB.w / 2, ey = NEWB.y + NEWB.h / 2, qx = 60, qy = 1320;
      const bez = (uu) => [(1 - uu) * (1 - uu) * fx + 2 * (1 - uu) * uu * qx + uu * uu * ex, (1 - uu) * (1 - uu) * fy + 2 * (1 - uu) * uu * qy + uu * uu * ey];
      const drawAt = (uu, alpha) => {
        const [x, y] = bez(uu), w = lerp(420, NEWB.w, uu), h = lerp(70, NEWB.h, uu);
        const dl = t - TL.land, sq = dl > 0 ? Math.exp(-dl * 12) * Math.sin(dl * 42) : 0;
        g.save(); g.translate(x, y); g.rotate(-0.08 * Math.sin(Math.PI * uu)); g.scale(1 - sq * 0.05, 1 + sq * 0.07);
        bubble(g, -w / 2, -h / 2, w, h, 1, 21, alpha);
        g.restore();
      };
      if (u < 1) for (let j = 2; j >= 1; j--) { const uu = eIOC(clamp(u - j * 0.08)); if (uu > 0.02) drawAt(uu, 0.07 * (3 - j)); }
      drawAt(e, 1);
      const lp = prog(t, TL.land, TL.land + 0.3);
      burst(g, NEWB.x - 4, NEWB.y + NEWB.h / 2, 30, 100, 4, lp, C.yellow, 9, Math.PI * 0.7, Math.PI * 0.6);
      for (let j = 0; j < 2; j++) {
        const tp = prog(t, TL.ticks + j * 0.0625, TL.ticks + j * 0.0625 + 0.18);
        if (tp > 0) { g.save(); g.translate(NEWB.x + NEWB.w - 76 + j * 20, NEWB.y + NEWB.h - 34); const sc = eOutBack(tp, 2.6); g.scale(sc, sc); checkIcon(g, 0, 0, 30, C.yellow, 6); g.restore(); }
      }
    } else if (t >= TL.chip0 && !still) {
      // chip detaches from card, shrinks, falls into input
      const a = prog(t, TL.chip0, TL.chip0 + 0.1), f = prog(t, TL.chip0 + 0.06, TL.drop);
      const x0 = 416, y0 = 1180;
      const x = lerp(x0, fx, eIOC(f)), y = lerp(y0, fy, eInC(f));
      const w = lerp(700, 420, eOutC(a)), h = lerp(480, 70, eOutC(a));
      const dl = t - TL.drop, sq = dl > 0 ? Math.exp(-dl * 14) * Math.sin(dl * 46) : 0;
      const dip = sstep(TL.send - 0.08, TL.send, t) * 6;
      g.save(); g.translate(x, y + dip); g.scale(1 + sq * 0.08, 1 - sq * 0.12);
      bubble(g, -w / 2, -h / 2, w, h, 1, 21, lerp(0.5, 1, a));
      g.restore();
    }

    // bottom sheet with the template card
    const sy = 900 + 950 * eInC(prog(t, TL.sheetOut0, TL.sheetOut1));
    if (sy < SHT && !still) {
      g.save(); g.globalAlpha = 0.18 * (1 - prog(t, TL.sheetOut0, TL.sheetOut1)); g.fillStyle = C.navy; g.fillRect(0, 0, SW, sy); g.restore();
      g.save(); g.shadowColor = SHC(0.18); g.shadowBlur = 30; g.shadowOffsetY = -6;
      rr4Path(g, 0, sy, SW, SHT - sy + 60, 48, 48, 0, 0); g.fillStyle = C.sheet; g.beginPath(); rr4Path(g, 0, sy, SW, SHT + 200, 48, 48, 0, 0); g.fill(); g.restore();
      rr(g, SW / 2 - 50, sy + 16, 100, 10, 5, INK(0.2));
      rr(g, 56, sy + 46, 118, 40, 20, C.yellow);
      g.save(); g.lineWidth = 3; g.strokeStyle = INK(0.2); g.beginPath(); rrPath(g, 186, sy + 46, 100, 40, 20); g.stroke(); g.beginPath(); rrPath(g, 298, sy + 46, 136, 40, 20); g.stroke(); g.restore();
      const cy = sy + 110;
      const hl = t >= TL.copyTap ? 1 - prog(t, TL.copyTap, TL.copyTap + 0.35) : 0;
      shadowFill(g, 6, () => rrPath(g, 56, cy, 720, 520, 34), C.white);
      if (hl > 0) { g.save(); g.lineWidth = 6; g.strokeStyle = `rgba(47,107,255,${hl * 0.8})`; g.beginPath(); rrPath(g, 56, cy, 720, 520, 34); g.stroke(); g.restore(); }
      g.save(); g.beginPath(); rrPath(g, 56, cy, 720, 520, 34); g.clip(); g.fillStyle = C.yellow; g.fillRect(56, cy, 20, 520); g.restore();
      rr(g, 108, cy + 44, 260, 22, 11, INK(0.85));
      lines(g, 108, cy + 100, [610, 580, 620, 380], 15, 25, INK(0.2));
      const pr = tri(t, TL.copyTap - 0.03, TL.copyTap + 0.17), bs = 1 - 0.07 * pr;
      g.save(); g.translate(416, cy + 410); g.scale(bs, bs);
      shadowFill(g, 6 * (1 - pr), () => rrPath(g, -320, -60, 640, 120, 60), C.blue);
      if (pr > 0) rr(g, -320, -60, 640, 120, 60, WHT(0.3 * pr));
      const ic = t >= TL.copyTap + 0.04;
      if (!ic) copyIcon(g, 0, 0, 52, '#fff', C.blue, 7);
      else { const sc = eOutBack(prog(t, TL.copyTap + 0.04, TL.copyTap + 0.2), 2.4); g.scale(sc, sc); checkIcon(g, 0, 0, 54, '#fff', 9); }
      g.restore();
      burst(g, 416, cy + 410, 120, 230, 8, prog(t, TL.copyTap, TL.copyTap + 0.3), C.yellow, 9, -Math.PI / 2 + 0.2);
      ripple(g, 416, 1420, t, TL.copyTap);
    }
  }
  function shot2(g, t, lt) {
    const z = lerp(0.95, 0.99, eIOC(lt / 2)) * punch(lt);
    g.save(); cam(g, { fx: 548, fy: 985, z, rot: -0.01 });
    drawDesk(g);
    g.save(); g.translate(540, 965); g.rotate(0.025);
    phoneRig(g, (sg) => screen2(sg, t, false), pathAt(t, KF2));
    g.restore();
    g.restore();
    leafShadow(g, t, 0.7, 380, -260);
  }

  // ---------- SHOT 3: tablet grid of 20 cards ----------
  const GCOL = [C.yellow, C.blue, C.red, C.navy];
  function gridScreen(g, sw, sh, t) {
    g.fillStyle = C.screen; g.fillRect(0, 0, sw, sh);
    circ(g, 58, 58, 28, C.yellow);
    rr(g, 102, 38, 230, 22, 11, INK(0.85)); rr(g, 102, 70, 140, 14, 7, INK(0.3));
    circ(g, sw - 58, 58, 26, INK(0.08)); copyIcon(g, sw - 58, 58, 24, C.blue, C.screen, 4);
    rr(g, 22, 112, sw - 44, 64, 32, '#EEE8DB');
    g.save(); strokeSetup(g, INK(0.4), 5); g.beginPath(); g.arc(64, 142, 13, 0, TAU); g.moveTo(74, 152); g.lineTo(84, 162); g.stroke(); g.restore();
    rr(g, 100, 137, 200, 14, 7, INK(0.18));
    const cols = 4, rows = 5, gx = 22, gy = 200, gap = 18;
    const cw = (sw - 2 * gx - (cols - 1) * gap) / cols, ch = (sh - gy - 22 - (rows - 1) * gap) / rows;
    for (let i = 0; i < 20; i++) {
      const c = i % cols, r = Math.floor(i / cols);
      const x = gx + c * (cw + gap) + cw / 2, y = gy + r * (ch + gap) + ch / 2;
      const tp = TL.pops[i], p = prog(t, tp, tp + 0.34);
      g.save(); g.globalAlpha = 0.5; g.setLineDash([10, 10]); g.lineWidth = 2.5; g.strokeStyle = INK(0.12);
      g.beginPath(); rrPath(g, x - cw / 2, y - ch / 2, cw, ch, 20); g.stroke(); g.restore();
      if (p <= 0) continue;
      const sc = eOutBack(p, 2.6), rot = (1 - eOutC(p)) * (hash(i) > 0.5 ? 0.22 : -0.22), lift = (1 - eOutC(p)) * -18;
      g.save(); g.translate(x, y + lift); g.rotate(rot); g.scale(sc, sc);
      gridCard(g, cw, ch, GCOL[Math.floor(hash(i * 5 + 2) * 4)], i);
      g.restore();
    }
  }
  function shot3(g, t, lt) {
    const z = lerp(1.0, 1.06, eIOC(lt / 3)) * punch(lt);
    g.save(); cam(g, { fx: 540, fy: 975, z, rot: lerp(-0.012, 0.006, lt / 3) });
    drawDesk(g);
    g.save(); g.translate(1000, 245); g.rotate(0.35); drawMug(g, 150); g.restore();
    g.save(); g.translate(40, 1900); g.rotate(0.55); drawSprig(g, 1.15, 3); g.restore();
    g.save(); g.translate(720, 1830); g.rotate(-0.28); drawPencil(g, 430); g.restore();
    g.save(); g.translate(530, 985); g.rotate(-0.028); drawTablet(g, 860, 1180, (sg, sw, sh) => gridScreen(sg, sw, sh, t)); g.restore();
    g.restore();
    leafShadow(g, t, 1.0, 330, -240);
  }

  // ---------- SHOT 4: three striped cards slide in ----------
  function shot4(g, t, lt) {
    const z = lerp(1.0, 1.06, eIOC(lt / 3)) * punch(lt);
    g.save(); cam(g, { fx: 540, fy: 960, z, rot: 0.01 });
    drawDesk(g);
    g.save(); g.translate(250, 520); g.rotate(-0.24); shadowFill(g, 6, () => rrPath(g, -420, -560, 840, 1120, 10), C.yellow); g.restore();
    g.save(); g.translate(960, 1660); g.rotate(0.38);
    shadowFill(g, 10, () => rrPath(g, -320, -230, 640, 460, 24), C.navy);
    rr(g, 150, -230, 30, 460, 6, C.yellow); g.restore();
    g.save(); g.translate(120, 1610); g.rotate(-0.6); drawPencil(g, 400); g.restore();
    const ys = [600, 960, 1320], cols = [C.yellow, C.blue, C.red];
    for (let i = 0; i < 3; i++) {
      const t0 = TL.slides[i], p = prog(t, t0, t0 + TL.slideDur);
      if (p <= 0) continue;
      const x = lerp(1620, 540, eOutBack(p, 1.25)), rot = (1 - eOutC(p)) * 0.14;
      const bob = Math.sin((t - t0) * 3.1 + i * 1.7) * 5 * sstep(t0 + 0.4, t0 + 0.9, t);
      const pulse = tri(t, TL.pulses[i], TL.pulses[i] + 0.3);
      g.save(); g.translate(x, ys[i] + bob); g.rotate(rot + pulse * 0.015);
      const s = 1 + pulse * 0.025; g.scale(s, s);
      stripeCard(g, 880, 300, cols[i], i * 7 + 1, pulse);
      g.restore();
    }
    g.restore();
    leafShadow(g, t, 0.8, 420, -320);
  }

  // ---------- SHOT 5: 30-day calendar time-lapse ----------
  function markerHand(g, lift, frameRot) {
    const ang = 1.2;
    g.save(); g.rotate(ang);
    const fr = frameRot + ang, s = 1 + lift * 0.0016; g.scale(s, s);
    drawSkin(g, [{ k: 'c', x1: 120, y1: 26, x2: 260, y2: 78, r1: 30, r2: 34 }], { elev: 6 + lift * 0.5, frameRot: fr });
    drawMarker(g, 10 + lift * 0.9);
    drawSkin(g, [{ k: 'c', x1: 520, y1: 10, x2: 1500, y2: 120, r1: 150, r2: 175 }], { elev: 14 + lift * 0.6, color: C.navy, shade: C.navyD, frameRot: fr });
    drawSkin(g, [
      { k: 'e', x: 380, y: -20, rx: 170, ry: 128, rot: 0.15 },
      { k: 'c', x1: 330, y1: 100, x2: 172, y2: 46, r1: 44, r2: 34 },
    ], { elev: 12 + lift * 0.7, frameRot: fr });
    drawSkin(g, [{ k: 'c', x1: 340, y1: -70, x2: 150, y2: -24, r1: 40, r2: 31 }], { elev: 8 + lift * 0.5, frameRot: fr });
    g.save(); g.translate(166, -24); g.rotate(-0.2); g.beginPath(); g.ellipse(0, 0, 24, 18, 0, 0, TAU); g.fillStyle = C.nail; g.fill(); g.restore();
    g.save(); g.translate(186, 50); g.rotate(0.32); g.beginPath(); g.ellipse(0, 0, 22, 18, 0, 0, TAU); g.fillStyle = C.nail; g.fill(); g.restore();
    g.save(); g.globalAlpha = 0.4; strokeSetup(g, C.skinD, 4);
    for (const kx of [300, 350, 400]) { g.beginPath(); g.arc(kx, -118, 16, 0.3, Math.PI - 0.3); g.stroke(); }
    g.restore();
    g.restore();
  }
  function shot5(g, t, lt) {
    const z = lerp(1.02, 1.08, eIOC(lt / 2)) * punch(lt);
    const flick = 1 + 0.012 * Math.sin(t * 47);
    g.save(); cam(g, { fx: 540, fy: 1000, z, rot: -0.008 });
    drawDesk(g);
    g.save(); g.translate(70, 120); g.rotate(-0.2); drawMug(g, 140); g.restore();
    g.save(); g.translate(1110, 600); g.rotate(-2.4); drawSprig(g, 1.0, 9); g.restore();
    const CR = 0.03;
    g.save(); g.translate(520, 990); g.rotate(CR); g.scale(0.92, 0.92);
    const ch = TL.checks;
    let tip = null, lift = 30;
    drawCalendar(g, t, (cg) => {
      cg.save(); strokeSetup(cg, C.yellow, 17);
      for (let k = 0; k < 30; k++) {
        const t0 = ch[k], gap = k < 29 ? ch[k + 1] - ch[k] : 0.12, d = Math.min(0.12, gap * 0.78);
        const q = prog(t, t0, t0 + d);
        if (q <= 0) continue;
        const pen = polyStroke(cg, checkPts(k), eOutQ(q));
        if (q < 1) { tip = pen; lift = 0; }
      }
      cg.restore();
    });
    if (!tip) {
      // between strokes: glide from the end of the last stroke to the start of the next
      let k = -1; for (let i = 0; i < 30; i++) if (t >= ch[i]) k = i;
      if (k < 0) { const p0 = checkPts(0)[0], e = eIOC(prog(t, 11.0, ch[0])); tip = [lerp(p0[0] + 160, p0[0], e), lerp(p0[1] + 220, p0[1], e)]; lift = lerp(60, 6, e); }
      else if (k >= 29) { const pe = checkPts(29)[2], e = eOutC(prog(t, ch[29] + 0.12, 13.0)); tip = [pe[0] + 90 * e, pe[1] + 140 * e]; lift = 10 + 50 * e; }
      else {
        const gap = ch[k + 1] - ch[k], d = Math.min(0.12, gap * 0.78);
        const u = prog(t, ch[k] + d, ch[k + 1]), a = checkPts(k)[2], b = checkPts(k + 1)[0], e = eIOC(u);
        tip = [lerp(a[0], b[0], e), lerp(a[1], b[1], e)]; lift = Math.sin(Math.PI * u) * 22;
      }
    }
    g.translate(tip[0], tip[1]); g.scale(1 / 0.92, 1 / 0.92); markerHand(g, lift, CR);
    g.restore();
    g.restore();
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.07;
    g.translate(lerp(-700, 900, lt / 2), -340); g.rotate(0.35); g.drawImage(BAND, 0, 0); g.restore();
    if (flick !== 1) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(255,250,236,${0.04 * Math.max(0, Math.sin(t * 47))})`; g.fillRect(0, 0, W, H); g.restore(); }
  }

  // ---------- SHOT 6: product mockup + sticker stamp ----------
  const FAN = [-0.42, -0.16, 0.1, 0.36], FANC = [C.blue, C.red, C.yellow, C.navy];
  function stickerAt(g, t, x, y, R, t0 = TL.stampStart, t1 = TL.stamp) {
    if (t < t0) return;
    const p = prog(t, t0, t1), e = eInC(p), dl = t - t1;
    let sc = lerp(2.5, 1, e), elev = lerp(80, 5, e), rot = lerp(-0.7, -0.14, eOutC(p));
    if (dl > 0) sc = 1 - 0.09 * Math.exp(-dl * 13) * Math.cos(dl * 36);
    g.save(); g.translate(x, y);
    if (dl > 0) {
      const rp = prog(t, t1, t1 + 0.45);
      g.save(); g.globalAlpha = 0.5 * (1 - rp); g.lineWidth = 12 * (1 - rp) + 2; g.strokeStyle = C.red;
      g.beginPath(); g.arc(0, 0, R * (1.02 + 0.6 * eOutC(rp)), 0, TAU); g.stroke(); g.restore();
      burst(g, 0, 0, R * 1.2, R * 2.05, 10, prog(t, t1, t1 + 0.36), C.yellow, 12, 0.15);
    }
    g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(p * 5);
    drawSticker(g, R, elev);
    g.restore();
  }
  function shot6(g, t, lt) {
    const z = lerp(1.0, 1.08, eIOC(lt / 4)) * punch(lt);
    const [sx, sy] = shake(t, TL.stamp, 18, 0.34);
    g.save(); cam(g, { fx: 540, fy: 975, z, rot: lerp(0.012, -0.006, lt / 4), sx, sy });
    drawDesk(g);
    g.save(); g.translate(-20, 560); g.rotate(1.9); drawSprig(g, 1.05, 21); g.restore();
    g.save(); g.translate(690, 1790); g.rotate(-0.22); drawPencil(g, 420); g.restore();
    stickyNotes(g, 150, 1680, -0.18);
    for (let i = 0; i < 4; i++) {
      const p = prog(t, TL.fan + i * 0.07, TL.fan + i * 0.07 + 0.38);
      const a = lerp(0.06, FAN[i], eOutBack(p, 1.5));
      g.save(); g.translate(745, 1330); g.rotate(a); g.translate(0, -320); drawSheet(g, 470, 660, FANC[i], i * 3 + 5); g.restore();
    }
    const tp = prog(t, TL.tabletIn, TL.tabletIn + 0.42);
    g.save(); g.translate(lerp(330, 400, eOutC(tp)), lerp(2500, 1110, eOutC(tp))); g.rotate(lerp(-0.25, -0.06, eOutC(tp)));
    drawTablet(g, 600, 820, (sg, sw, sh) => coverScreen(sg, sw, sh, t), 18);
    g.restore();
    stickerAt(g, t, 650, 770, 126);
    const sparks = [[840, 640, 30], [520, 650, 22], [790, 930, 18], [470, 560, 16]];
    TL.sparkles.forEach((ts, i) => {
      const u = prog(t, ts, ts + 0.55); if (u <= 0 || u >= 1) return;
      const [x, y, s] = sparks[i]; sparkle(g, x, y, s * Math.sin(Math.PI * u), C.yellow);
    });
    g.restore();
    leafShadow(g, t, 1.0, 360, -200);
  }

  // ---------- SHOT 7: bundle — everything in the offer lands on the desk ----------
  function landing(t, tb) { // tb = moment of contact
    const p = prog(t, tb - 0.17, tb + 0.17);
    return { p, a: clamp(p * 3.5), s: lerp(1.16, 1, eOutBack(p, 1.7)), dy: lerp(-80, 0, eOutC(p)) };
  }
  function shotBundle(g, t, lt) {
    const D = TL.hero - TL.shots[6].s, B = TL.bundle;
    const z = lerp(1.0, 1.06, eIOC(lt / D)) * punch(lt);
    const [sx, sy] = shake(t, TL.bundleStamp, 12, 0.3);
    g.save(); cam(g, { fx: 540, fy: 975, z, rot: lerp(-0.008, 0.006, lt / D), sx, sy });
    drawDesk(g);
    g.save(); g.translate(1010, 170); g.rotate(0.5); drawMug(g, 125); g.restore();
    g.save(); g.translate(-10, 300); g.rotate(1.25); drawSprig(g, 0.9, 51); g.restore();
    let L = landing(t, B[1]);
    if (L.p > 0) {
      g.save(); g.globalAlpha = L.a; g.translate(820, 1000 + L.dy); g.scale(L.s, L.s);
      [[-0.22, C.red], [0.0, C.blue], [0.2, C.yellow]].forEach(([a, col], i) => { g.save(); g.rotate(a); g.translate(0, -40); drawSheet(g, 380, 540, col, 70 + i); g.restore(); });
      g.restore();
    }
    L = landing(t, B[0]);
    if (L.p > 0) {
      g.save(); g.globalAlpha = L.a; g.translate(420, 800 + L.dy); g.rotate(-0.05); g.scale(L.s, L.s);
      drawTablet(g, 560, 760, (sg, sw, sh) => coverScreen(sg, sw, sh, 0), 18 + (1 - L.p) * 30); g.restore();
    }
    L = landing(t, B[2]);
    if (L.p > 0) {
      g.save(); g.globalAlpha = L.a; g.translate(290, 1500 + L.dy); g.rotate(-0.07); g.scale(0.52 * L.s, 0.52 * L.s);
      drawCalendar(g, 99, (cg) => { cg.save(); strokeSetup(cg, C.yellow, 17); for (let k = 0; k < 30; k++) polyStroke(cg, checkPts(k), 1); cg.restore(); });
      g.restore();
    }
    L = landing(t, B[3]);
    if (L.p > 0) {
      g.save(); g.globalAlpha = L.a; g.translate(815, 1470 + L.dy); g.rotate(0.12); g.scale(0.42 * L.s, 0.42 * L.s);
      drawPhone(g, (sg) => screen2(sg, 5.0, true), 24); g.restore();
    }
    stickerAt(g, t, 655, 455, 104, TL.bundleStampStart, TL.bundleStamp);
    const sparks = [[800, 380, 30], [500, 330, 22], [960, 700, 20], [140, 1180, 18]];
    TL.bundleSparkles.forEach((ts, i) => {
      const u = prog(t, ts, ts + 0.6); if (u <= 0 || u >= 1) return;
      const [x, y, s] = sparks[i]; sparkle(g, x, y, s * Math.sin(Math.PI * u), C.yellow);
    });
    g.restore();
    leafShadow(g, t, 1.0, 380, -220);
  }

  // ---------- SHOT 8: calm hero ----------
  function shot7(g, t, lt) {
    const D = TL.duration - TL.hero;
    const z = lerp(1.0, 1.085, eIOC(lt / D));
    g.save(); cam(g, { fx: 540, fy: 960, z, rot: lerp(0, -0.01, lt / D) });
    drawDesk(g);
    g.save(); g.translate(1120, 1010); g.rotate(0.22); drawSheet(g, 420, 590, C.yellow, 40); g.restore();
    g.save(); g.translate(1150, 1110); g.rotate(0.05); drawSheet(g, 420, 590, C.blue, 41); g.restore();
    g.save(); g.translate(40, 1000); g.rotate(-0.16); g.scale(0.6, 0.6); stripeCard(g, 880, 300, C.red, 5, 0); g.restore();
    g.save(); g.translate(150, 1830); g.rotate(0.2); g.scale(0.68, 0.68);
    drawCalendar(g, 99, (cg) => { cg.save(); strokeSetup(cg, C.yellow, 17); for (let k = 0; k < 30; k++) polyStroke(cg, checkPts(k), 1); cg.restore(); });
    g.restore();
    g.save(); g.translate(170, 1560); g.rotate(-0.32); g.scale(0.85, 0.85); drawMarker(g, 10); g.restore();
    g.save(); g.translate(900, 1790); g.rotate(-0.3); g.scale(0.5, 0.5); drawPhone(g, (sg) => screen2(sg, 5.0, true), 22); g.restore();
    g.save(); g.translate(150, 290); g.rotate(-0.32); drawTablet(g, 520, 710, (sg, sw, sh) => coverScreen(sg, sw, sh, 0), 18); g.restore();
    g.save(); g.translate(372, 92); g.rotate(-0.2); drawSticker(g, 84, 6); g.restore();
    g.save(); g.translate(905, 225); g.rotate(0.6); drawMug(g, 132); g.restore();
    g.save(); g.translate(1150, 600); g.rotate(-1.2); drawSprig(g, 0.9, 33); g.restore();
    g.restore();
    leafShadow(g, t, 1.15, 330 - lt * 10, -230);
  }

  // ---------- frame assembly ----------
  const SHOTS = [shot1, shot2, shot3, shot4, shot5, shot6, shotBundle, shot7].map((f, i) => ({ f, s: TL.shots[i].s, e: TL.shots[i].e }));
  function drawScene(t, shot) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = C.cream; ctx.fillRect(0, 0, W, H);
    shot.f(ctx, t, t - shot.s);
  }
  function post(t) {
    out.setTransform(1, 0, 0, 1, 0, 0);
    out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
    out.drawImage(LIGHT, 0, 0); out.drawImage(VIG, 0, 0);
    out.globalCompositeOperation = 'overlay'; out.globalAlpha = 0.16;
    out.drawImage(GRAIN[Math.round(t * 30) % GRAIN.length], 0, 0, W, H);
    out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
  }
  window.renderFrame = function (t, samples = 4, shutter = 0.5) {
    let shot = SHOTS[SHOTS.length - 1];
    for (const s of SHOTS) if (t >= s.s && t < s.e) { shot = s; break; }
    out.setTransform(1, 0, 0, 1, 0, 0); out.globalCompositeOperation = 'source-over';
    for (let i = 0; i < samples; i++) {
      const ts = clamp(t + ((i + 0.5) / samples - 0.5) * shutter / 30, shot.s, shot.e - 1e-4);
      drawScene(ts, shot);
      out.globalAlpha = 1 / (i + 1); out.drawImage(work, 0, 0);
    }
    out.globalAlpha = 1;
    post(t);
  };
  init();
  window.ready = true;
})();
