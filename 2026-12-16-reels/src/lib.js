// Малка библиотека за времева линия: всеки кадър се рисува от window.renderAt(t)
// t е в секунди. Рендерът (render.mjs) вика renderAt за всеки кадър и прави снимка.
(() => {
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = {
  out: (x) => 1 - Math.pow(1 - x, 3),
  inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  back: (x) => { const c = 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
};
// прогрес от 0 до 1 между a и a+d
const prog = (t, a, d, fn = ease.out) => fn(clamp((t - a) / d));
// видимост: появява се в a (за din), изчезва в b (за dout)
const vis = (t, a, b, din = 0.35, dout = 0.3) => {
  if (t < a || t > b + dout) return 0;
  return Math.min(prog(t, a, din), 1 - prog(t, b, dout, ease.inOut));
};
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
function set(el, o, y = 0, s = 1, extra = '') {
  if (typeof el === 'string') el = $(el);
  if (!el) return;
  el.style.opacity = o.toFixed(3);
  el.style.transform = `translateY(${y.toFixed(1)}px) scale(${s.toFixed(4)}) ${extra}`;
  el.style.visibility = o <= 0.001 ? 'hidden' : 'visible';
}
// стандартна поява: отдолу нагоре, после изчезва нагоре
function rise(el, t, a, b, dist = 40) {
  const pin = prog(t, a, 0.45);
  const pout = prog(t, b, 0.35, ease.inOut);
  set(el, vis(t, a, b, 0.4, 0.35), (1 - pin) * dist - pout * dist * 0.6, 1);
}
// разделя текст на думи за поява дума по дума
function splitWords(el) {
  if (typeof el === 'string') el = $(el);
  const parts = [];
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((w) => {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
          const sp = document.createElement('span');
          sp.className = 'w'; sp.textContent = w; frag.appendChild(sp); parts.push(sp);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && !n.classList.contains('nosplit')) walk(n);
      else if (n.nodeType === 1) parts.push(n);
    });
  };
  walk(el);
  return parts;
}
function words(ws, t, a, step = 0.07) {
  ws.forEach((w, i) => {
    const p = prog(t, a + i * step, 0.3);
    w.style.opacity = p.toFixed(3);
    w.style.display = 'inline-block';
    w.style.transform = `translateY(${((1 - p) * 18).toFixed(1)}px)`;
  });
}
// пишеща машина: показва първите n символа
function typeText(el, full, t, a, cps = 28) {
  const n = Math.max(0, Math.min(full.length, Math.floor((t - a) * cps)));
  el.textContent = t < a ? '' : full.slice(0, n);
  return n >= full.length;
}
window.TL = { clamp, ease, prog, vis, set, rise, splitWords, words, typeText, $, $$ };
})();
