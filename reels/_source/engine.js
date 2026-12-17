// Tiny deterministic animation engine: every clip defines window.render(t)
// using these helpers, so any frame can be drawn at any time (frame-exact rendering).
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const E = {
  lin: t => t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inCubic: t => t * t * t,
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outExpo: t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outElastic: t => { const c4 = (2 * Math.PI) / 3; return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1; },
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
};
const prog = (t, start, dur, ease = 'lin') => E[ease](clamp((t - start) / dur));
const $ = id => document.getElementById(id);

// Seeded random for stable "random" layouts across frames.
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// Apply transform/opacity/blur in one go.
function setS(el, { o = 1, x = 0, y = 0, s = 1, r = 0, blur = 0, rx = 0, ry = 0 } = {}) {
  if (typeof el === 'string') el = $(el);
  if (!el) return;
  el.style.opacity = o;
  el.style.visibility = o <= 0.001 ? 'hidden' : 'visible';
  el.style.transform = `translate(${x}px, ${y}px) scale(${s}) rotate(${r}deg)` + (rx || ry ? ` perspective(1400px) rotateX(${rx}deg) rotateY(${ry}deg)` : '');
  el.style.filter = blur > 0.05 ? `blur(${blur}px)` : 'none';
}

// Enter / hold / exit animation for an element.
// tin: time it starts entering, tout: time it starts leaving (null = never).
function anim(el, t, tin, tout = null, o = {}) {
  const from = Object.assign({ o: 0, y: 40, x: 0, s: 1, r: 0, blur: 10 }, o.from || {});
  const to = Object.assign({ o: 1, y: 0, x: 0, s: 1, r: 0, blur: 0 }, o.to || {});
  const out = Object.assign({ o: 0, y: -30, x: 0, s: 1, r: 0, blur: 8 }, o.out || {});
  const dIn = o.dIn ?? 0.45, dOut = o.dOut ?? 0.3;
  const eIn = o.eIn || 'outCubic', eOut = o.eOut || 'inCubic';
  let st;
  if (t < tin) st = from;
  else if (tout === null || t < tout) {
    const k = prog(t, tin, dIn, eIn);
    st = {}; for (const key of Object.keys(to)) st[key] = lerp(from[key], to[key], k);
  } else {
    const k = prog(t, tout, dOut, eOut);
    st = {}; for (const key of Object.keys(to)) st[key] = lerp(to[key], out[key] ?? to[key], k);
  }
  setS(el, st);
  return st;
}

// Typewriter: reveals `text` from `start` at `cps` characters per second.
function typeText(el, text, t, start, cps = 28, caret = true) {
  if (typeof el === 'string') el = $(el);
  const n = Math.max(0, Math.min(text.length, Math.floor((t - start) * cps)));
  const done = n >= text.length;
  const showCaret = caret && t >= start && (!done || Math.floor(t * 2.2) % 2 === 0) && t < start + text.length / cps + 0.3;
  el.innerHTML = escapeHtml(text.slice(0, n)) + (showCaret ? '<span class="caret">|</span>' : '');
  return done;
}
function escapeHtml(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

// Word-by-word reveal for kinetic captions: wraps words once, then animates.
function wordsInit(el) {
  if (typeof el === 'string') el = $(el);
  if (el.dataset.w) return el;
  const html = el.innerHTML;
  // keep <em>/<b> tags: split text nodes only
  const tmp = document.createElement('div'); tmp.innerHTML = html;
  let i = 0;
  const walk = node => {
    for (const ch of Array.from(node.childNodes)) {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const sp = document.createElement('span'); sp.className = 'w'; sp.dataset.i = i++; sp.textContent = part; frag.appendChild(sp);
        });
        ch.replaceWith(frag);
      } else walk(ch);
    }
  };
  walk(tmp);
  el.innerHTML = tmp.innerHTML; el.dataset.w = i;
  return el;
}
function words(el, t, start, step = 0.09, o = {}) {
  el = wordsInit(el);
  el.querySelectorAll('.w').forEach(w => {
    const i = +w.dataset.i;
    const k = prog(t, start + i * step, o.d ?? 0.35, o.ease || 'outBack');
    w.style.display = 'inline-block';
    w.style.opacity = clamp(k * 1.6);
    w.style.transform = `translateY(${lerp(o.y ?? 26, 0, k)}px) scale(${lerp(o.s ?? 0.85, 1, k)})`;
    w.style.filter = k < 1 ? `blur(${lerp(o.blur ?? 6, 0, clamp(k * 1.4))}px)` : 'none';
  });
}

// Counter helper.
function count(el, t, start, dur, a, b, fmt = v => Math.round(v)) {
  if (typeof el === 'string') el = $(el);
  el.textContent = fmt(lerp(a, b, prog(t, start, dur, 'outCubic')));
}

// Collect sound-effect cues: clips call cue(t,'pop') at build time.
window.SFX = [];
function cue(t, type, opts = {}) { window.SFX.push(Object.assign({ t, type }, opts)); }
