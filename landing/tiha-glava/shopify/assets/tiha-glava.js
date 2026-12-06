/* „Тиха глава“: звезди, плавно появяване, промо срок, копиране на кода, долна лента на телефон.
   Зарежда се от всяка tg- секция; init() може да се вика многократно (и при презареждане в редактора). */
(() => {
  if (window.TihaGlava) { window.TihaGlava.init(); return; }

  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const design = !!(window.Shopify && window.Shopify.designMode);
  let revealIO = null;
  let dockObservers = [];

  const once = (el, key) => { if (el.dataset[key]) return false; el.dataset[key] = '1'; return true; };

  function sky() {
    document.querySelectorAll('[data-tg-sky]').forEach(svg => {
      if (!once(svg, 'tgDone')) return;
      let seed = 11;
      const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const ns = 'http://www.w3.org/2000/svg';
      for (let i = 0; i < 64; i++) {
        const c = document.createElementNS(ns, 'circle');
        c.setAttribute('cx', (rnd() * 100).toFixed(2) + '%');
        c.setAttribute('cy', (rnd() * 85).toFixed(2) + '%');
        c.setAttribute('r', (rnd() * .9 + .35).toFixed(2));
        c.setAttribute('opacity', (rnd() * .45 + .12).toFixed(2));
        svg.appendChild(c);
      }
    });
  }

  function promo() {
    const src = document.querySelector('[data-tg-promo-end]');
    if (!src) return;
    const end = Date.parse(src.dataset.tgPromoEnd);
    if (!end) return;
    if (Date.now() > end) {
      root.classList.add('tg-promo-over');
      document.querySelectorAll('[data-tg-buy]').forEach(a => { if (a.dataset.regularHref) a.href = a.dataset.regularHref; });
      return;
    }
    root.classList.remove('tg-promo-over');
    const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const n = Math.round((day(new Date(end)) - day(new Date())) / 864e5);
    document.querySelectorAll('[data-tg-left]').forEach(s => {
      const t = n <= 0 ? s.dataset.last : n === 1 ? s.dataset.one : (s.dataset.many || '').replace('[n]', n);
      if (t) { s.textContent = t; s.hidden = false; }
    });
  }

  function reveal() {
    const items = [...document.querySelectorAll('[data-tg-reveal]:not(.in)')];
    if (design || reduce || !('IntersectionObserver' in window)) { items.forEach(el => el.classList.add('in')); return; }
    items.forEach(el => {
      const group = [...el.parentElement.children].filter(c => c.hasAttribute('data-tg-reveal'));
      el.style.transitionDelay = group.indexOf(el) * 90 + 'ms';
    });
    root.classList.add('tg-js');
    if (!revealIO) {
      revealIO = new IntersectionObserver(entries => entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
      }), { rootMargin: '0px 0px -6% 0px', threshold: .1 });
    }
    items.forEach(el => revealIO.observe(el));
  }

  function copyCode() {
    document.querySelectorAll('[data-tg-code]').forEach(btn => {
      if (!once(btn, 'tgDone')) return;
      const lab = btn.querySelector('.tg-code__lab');
      const idle = lab.textContent;
      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(btn.dataset.tgCode);
          lab.textContent = btn.dataset.done || 'Копирано';
        } catch (err) {
          const r = document.createRange();
          r.selectNodeContents(btn.querySelector('.tg-code__txt'));
          const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
          lab.textContent = btn.dataset.selected || 'Маркиран';
        }
        clearTimeout(btn._t);
        btn._t = setTimeout(() => { lab.textContent = idle; }, 2400);
      });
    });
  }

  function dock() {
    dockObservers.forEach(o => o.disconnect());
    dockObservers = [];
    const bar = document.querySelector('[data-tg-dock]');
    if (!bar || !('IntersectionObserver' in window)) return;
    const ctas = document.querySelector('[data-tg-ctas]');
    let pastHero = !ctas;
    const inZone = new Set();
    const update = () => {
      const show = pastHero && inZone.size === 0;
      bar.classList.toggle('show', show);
      bar.inert = !show;
    };
    if (ctas) {
      const heroIO = new IntersectionObserver(([e]) => {
        pastHero = !e.isIntersecting && e.boundingClientRect.top < 0;
        update();
      });
      heroIO.observe(ctas);
      dockObservers.push(heroIO);
    }
    const zoneIO = new IntersectionObserver(entries => {
      entries.forEach(e => e.isIntersecting ? inZone.add(e.target) : inZone.delete(e.target));
      update();
    });
    document.querySelectorAll('[data-tg-zone], footer').forEach(z => zoneIO.observe(z));
    dockObservers.push(zoneIO);
    update();
  }

  let ticking = false;
  const wide = matchMedia('(min-width: 900px)');
  function onScroll() {
    const f = document.querySelector('[data-tg-float]');
    if (f && !reduce && wide.matches && scrollY < 1400) f.style.transform = `translateY(${(scrollY * -0.06).toFixed(1)}px)`;
    ticking = false;
  }

  function init() { sky(); promo(); reveal(); copyCode(); dock(); onScroll(); }

  window.TihaGlava = { init };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  document.addEventListener('shopify:section:load', init);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
