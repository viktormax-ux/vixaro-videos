/* Vixaro motion engine — every value is a pure function of time t (seconds).
   A composition defines window.COMP = { dur, draw(t) } and loads this file.
   The renderer calls window.__seek(t) and waits for window.__ready. */
(function () {
  const E = {};

  // ---------- math ----------
  E.clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  E.lerp = (a, b, p) => a + (b - a) * p;
  // progress of t through [a, b] → 0..1
  E.prog = (t, a, b) => E.clamp((t - a) / (b - a));
  E.mapRange = (x, a, b, c, d) => c + (d - c) * E.clamp((x - a) / (b - a));

  // ---------- easing ----------
  const ease = {
    linear: p => p,
    sineInOut: p => -(Math.cos(Math.PI * p) - 1) / 2,
    cubicOut: p => 1 - Math.pow(1 - p, 3),
    cubicIn: p => p * p * p,
    cubicInOut: p => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    quintOut: p => 1 - Math.pow(1 - p, 5),
    expoOut: p => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)),
    expoIn: p => (p <= 0 ? 0 : Math.pow(2, 10 * p - 10)),
    expoInOut: p => p <= 0 ? 0 : p >= 1 ? 1 : p < .5 ? Math.pow(2, 20 * p - 10) / 2 : (2 - Math.pow(2, -20 * p + 10)) / 2,
    backOut: (p, s = 1.7) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2),
  };
  E.ease = ease;

  // tween: value from a→b between times t0..t1 with easing
  E.tw = (t, t0, t1, a, b, fn = ease.cubicOut) => E.lerp(a, b, fn(E.prog(t, t0, t1)));

  // ---------- springs (analytic, damped harmonic oscillator, starts at 0 → settles at 1) ----------
  // freq in Hz, zeta = damping ratio (<1 bouncy)
  E.spring = (dt, freq = 2.2, zeta = 0.55) => {
    if (dt <= 0) return 0;
    const w = 2 * Math.PI * freq;
    if (zeta >= 1) return 1 - Math.exp(-w * dt) * (1 + w * dt);
    const wd = w * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w * dt) * (Math.cos(wd * dt) + (zeta * w / wd) * Math.sin(wd * dt));
  };
  // spring between values starting at t0
  E.sp = (t, t0, a, b, freq, zeta) => E.lerp(a, b, E.spring(t - t0, freq, zeta));

  // damped impulse (0 → peak → 0) — for squash, kicks, wobble
  E.kick = (t, t0, freq = 3, decay = 6) => (t < t0 ? 0 : Math.sin(2 * Math.PI * freq * (t - t0)) * Math.exp(-decay * (t - t0)));

  // ---------- deterministic noise ----------
  E.rng = seed => () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  // smooth hand-held float: sum of slow sines, amplitude a
  E.float = (t, a = 1, seed = 1) =>
    a * (Math.sin(t * 0.73 + seed) * 0.6 + Math.sin(t * 1.31 + seed * 2.1) * 0.3 + Math.sin(t * 2.17 + seed * 3.7) * 0.1);

  // keyframed value: keys = [[t, v, easeName], ...] ; ease applies to segment ending at that key
  E.keys = (t, keys) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, fn] = keys[i];
      const [t0, v0] = keys[i - 1];
      if (t <= t1) {
        const p = (ease[fn || 'cubicInOut'])(E.prog(t, t0, t1));
        if (Array.isArray(v0)) return v0.map((x, j) => E.lerp(x, v1[j], p));
        return E.lerp(v0, v1, p);
      }
    }
    return keys[keys.length - 1][1];
  };

  // ---------- DOM helpers ----------
  E.$ = sel => document.querySelector(sel);
  E.css = (el, o) => { for (const k in o) el.style[k] = o[k]; };
  E.tf = (el, { x = 0, y = 0, s = 1, sx, sy, r = 0, o, z = 0, rx = 0, ry = 0 } = {}) => {
    const X = sx == null ? s : sx, Y = sy == null ? s : sy;
    el.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotate(${r}deg) scale(${X},${Y})`;
    if (o != null) el.style.opacity = o;
  };

  // split text of an element into spans per char (keeps spaces), returns spans
  E.splitChars = el => {
    const txt = el.textContent; el.textContent = '';
    return [...txt].map(ch => {
      const s = document.createElement('span');
      s.textContent = ch === ' ' ? ' ' : ch;
      s.style.display = 'inline-block';
      el.appendChild(s); return s;
    });
  };
  E.splitWords = el => {
    const words = el.textContent.split(' '); el.textContent = '';
    return words.map((w, i) => {
      const s = document.createElement('span');
      s.textContent = w; s.style.display = 'inline-block';
      el.appendChild(s);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      return s;
    });
  };

  // typing: how many chars visible at t, with human-ish jitter
  E.typed = (str, t, t0, cps = 22, seed = 7) => {
    if (t < t0) return '';
    const r = E.rng(seed); let acc = t0, n = 0;
    for (const ch of str) {
      acc += (1 / cps) * (0.6 + r() * 0.8) * (ch === ' ' ? 1.3 : 1) * (/[,.!?]/.test(ch) ? 3 : 1);
      if (acc > t) break; n++;
    }
    return str.slice(0, n);
  };
  E.typedEnd = (str, t0, cps = 22, seed = 7) => {
    const r = E.rng(seed); let acc = t0;
    for (const ch of str) acc += (1 / cps) * (0.6 + r() * 0.8) * (ch === ' ' ? 1.3 : 1) * (/[,.!?]/.test(ch) ? 3 : 1);
    return acc;
  };

  // number count-up formatted
  E.count = (t, t0, t1, a, b, fn = ease.expoOut) => Math.round(E.tw(t, t0, t1, a, b, fn));

  window.E = E;

  // ---------- render contract ----------
  window.__seek = t => { window.COMP.draw(Math.max(0, Math.min(t, window.COMP.dur))); return true; };
  window.__ready = (async () => {
    await document.fonts.ready;
    await new Promise(r => setTimeout(r, 50));
    if (window.COMP && window.COMP.init) await window.COMP.init();
    return true;
  })();
  // preview: ?t=3.2 pins a time, ?play loops in real time
  window.addEventListener('load', async () => {
    await window.__ready;
    const q = new URLSearchParams(location.search);
    if (q.has('t')) window.__seek(parseFloat(q.get('t')));
    else if (q.has('play')) {
      const st = performance.now();
      const loop = () => { window.__seek(((performance.now() - st) / 1000) % window.COMP.dur); requestAnimationFrame(loop); };
      loop();
    } else window.__seek(0);
  });
})();
