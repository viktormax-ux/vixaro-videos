/* The book cover as live DOM. makeCover(parent) → refs for animation.
   Circle centres: x = 166.5 + 141.2·col, y = 411.5 + 141·row (cover units). */
(function () {
  const DOT = { x0: 166.5, y0: 411.5, dx: 141.2, dy: 141, d: 103 };
  window.DOT = DOT;
  window.dotXY = i => ({ x: DOT.x0 + DOT.dx * (i % 5), y: DOT.y0 + DOT.dy * Math.floor(i / 5) });

  window.makeCover = function (parent) {
    const el = document.createElement('div');
    el.className = 'cover';
    el.setAttribute('lang', 'bg');
    el.innerHTML = `
      <div class="cv-label">ПРАКТИЧЕСКО РЪКОВОДСТВО</div>
      <div class="cv-dots"></div>
      <div class="cv-title"><span class="w1">Първите</span> <span class="w10">10</span><br><span class="w2">клиента</span></div>
      <div class="cv-rule"></div>
      <div class="cv-sub"><span>Как да намериш, убедиш и задържиш първите си</span><br><span>купувачи, когато си нов и нямаш бюджет за</span><br><span>реклама.</span></div>
      <div class="cv-brand">Vixaro</div>
      <div class="cv-ed">Първо издание · 2026</div>`;
    parent.appendChild(el);
    const dotsBox = el.querySelector('.cv-dots');
    const dots = [];
    for (let i = 0; i < 10; i++) {
      const d = document.createElement('div');
      d.className = 'cv-dot';
      const { x, y } = dotXY(i);
      d.style.left = x + 'px'; d.style.top = y + 'px';
      const f = document.createElement('div'); f.className = 'cv-fill';
      d.appendChild(f); dotsBox.appendChild(d);
      dots.push({ el: d, fill: f, x, y });
    }
    const q = s => el.querySelector(s);
    return {
      el, dots,
      label: q('.cv-label'), title: q('.cv-title'), w1: q('.w1'), w10: q('.w10'), w2: q('.w2'),
      rule: q('.cv-rule'), sub: [...el.querySelectorAll('.cv-sub span')],
      brand: q('.cv-brand'), ed: q('.cv-ed'),
      // state of a circle: fill 0..1 (amber flood), dim 0..1 (the cover's second, muted circle)
      setDot(i, { fill = 0, dim = 0, s = 1, x = 0, y = 0, o = 1 } = {}) {
        const D = dots[i];
        const ring = dim > 0 ? mixHex('#687083', '#977a38', dim) : '#687083';
        D.el.style.borderColor = fill > 0.001 ? mixHex(ring, '#e6a63c', Math.min(1, fill * 1.5)) : ring;
        D.el.style.background = dim > 0 ? `rgba(95,79,46,${dim})` : 'transparent';
        D.fill.style.transform = `scale(${fill})`;
        D.el.style.transform = `translate(${x}px,${y}px) scale(${s})`;
        D.el.style.opacity = o;
      },
      // the published cover's own state: first circle amber, second muted, rest empty
      coverState() { for (let i = 0; i < 10; i++) this.setDot(i, { fill: i === 0 ? 1 : 0, dim: i === 1 ? 1 : 0 }); },
    };
  };

  function hex(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  window.mixHex = (a, b, p) => {
    const A = hex(a), B = hex(b);
    return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * p)).join(',') + ')';
  };
})();
