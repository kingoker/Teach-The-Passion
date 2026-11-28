import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;
const root = document.documentElement;

gsap.registerPlugin(ScrollTrigger);

/* ---------- Countdown as a mono counter (works with or without motion) ---------- */
document.querySelectorAll<HTMLElement>('[data-countdown]').forEach((el) => {
  const target = new Date(el.dataset.countdown!).getTime();
  const parts = {
    d: el.querySelector<HTMLElement>('[data-d]'),
    h: el.querySelector<HTMLElement>('[data-h]'),
    m: el.querySelector<HTMLElement>('[data-m]'),
  };
  const tick = () => {
    const diff = Math.max(0, target - Date.now());
    const d = Math.floor(diff / 864e5);
    const h = Math.floor((diff % 864e5) / 36e5);
    const m = Math.floor((diff % 36e5) / 6e4);
    if (parts.d) parts.d.textContent = String(d).padStart(3, '0');
    if (parts.h) parts.h.textContent = String(h).padStart(2, '0');
    if (parts.m) parts.m.textContent = String(m).padStart(2, '0');
    if (diff === 0) el.hidden = true;
  };
  tick();
  el.hidden = false;
  setInterval(tick, 30_000);
});

/* ---------- Scroll progress line ---------- */
const progress = document.querySelector<HTMLElement>('[data-progress]');
const setProgress = () => {
  const max = root.scrollHeight - window.innerHeight;
  progress?.style.setProperty('--p', String(max > 0 ? Math.min(1, window.scrollY / max) : 0));
};
setProgress();
window.addEventListener('scroll', setProgress, { passive: true });

/* ---------- Method ledger: tap to expand on small screens ---------- */
document.querySelectorAll<HTMLButtonElement>('[data-ledger-toggle]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const row = btn.closest<HTMLElement>('[data-ledger-row]')!;
    const open = row.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', String(open));
  });
});

/* ---------- Draggable horizontal strips (mouse); touch keeps native scroll ---------- */
document.querySelectorAll<HTMLElement>('[data-drag]').forEach((strip) => {
  if (!finePointer) return;
  let down = false, startX = 0, startLeft = 0, moved = false;
  strip.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || (e.target as HTMLElement).closest('button')) return;
    down = true; moved = false;
    startX = e.clientX; startLeft = strip.scrollLeft;
    strip.classList.add('is-dragging');
  });
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 4) moved = true;
    strip.scrollLeft = startLeft - dx;
  });
  window.addEventListener('pointerup', () => {
    down = false;
    strip.classList.remove('is-dragging');
  });
  // Don't follow a link at the end of a drag
  strip.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
});

/* ---------- Pinned path (scrollytelling). Without motion it stays a plain list. ---------- */
document.querySelectorAll<HTMLElement>('[data-path]').forEach((section) => {
  if (reduced) return;
  section.classList.add('is-pinned');
  const steps = Array.from(section.querySelectorAll<HTMLElement>('[data-step]'));
  const ticks = Array.from(section.querySelectorAll<HTMLElement>('[data-tick]'));
  const numeral = section.querySelector<HTMLElement>('[data-numeral]');
  const fill = section.querySelector<HTMLElement>('[data-rail-fill]');
  let active = -1;
  const set = (i: number) => {
    if (i === active) return;
    const dir = i > active ? 1 : -1;
    active = i;
    steps.forEach((s, k) => {
      s.classList.toggle('is-active', k === i);
      s.classList.toggle('is-before', k < i);
      s.setAttribute('aria-hidden', String(k !== i));
    });
    ticks.forEach((t, k) => t.classList.toggle('is-on', k <= i));
    if (numeral) {
      numeral.dataset.dir = String(dir);
      numeral.classList.remove('is-swap');
      void numeral.offsetWidth;
      numeral.textContent = String(i + 1);
      numeral.classList.add('is-swap');
    }
  };
  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (st) => {
      const p = st.progress;
      section.style.setProperty('--path-p', p.toFixed(4));
      // Colour turns from blush to wine over a short stretch in the middle, so text never sits on a muddy midtone for long
      const c = Math.min(1, Math.max(0, (p - 0.38) / 0.14));
      const t = c * c * (3 - 2 * c);
      section.style.setProperty('--path-t', t.toFixed(4));
      section.classList.toggle('is-dark', t > 0.5);
      section.toggleAttribute('data-dark-zone', t > 0.5);
      if (fill) fill.style.transform = `scaleY(${p})`;
      set(Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999)));
    },
  });
  set(0);
});

if (!reduced) {
  /* ---------- Smooth scroll for a fine pointer only; touch keeps native scrolling ---------- */
  if (finePointer) {
    const lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href')!;
        if (id.length < 2) return;
        const target = document.querySelector<HTMLElement>(id);
        if (target) {
          e.preventDefault();
          lenis.scrollTo(target, { offset: window.innerWidth >= 1024 ? -88 : -24 });
        }
      }),
    );
  }

  /* ---------- Split display headings into masked lines ---------- */
  const splitTargets = Array.from(document.querySelectorAll<HTMLElement>('h1.display, h2.display, [data-split]')).filter(
    (el) => !el.hasAttribute('data-nosplit') && !el.closest('[data-nosplit]'),
  );
  const originals = new Map<HTMLElement, string>();

  const split = (el: HTMLElement) => {
    if (!originals.has(el)) originals.set(el, el.innerHTML);
    else el.innerHTML = originals.get(el)!;
    // Words (text) and inline elements become measurable units
    const units: HTMLElement[] = [];
    Array.from(el.childNodes).forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const parts = (node.textContent ?? '').split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((p) => {
          if (!p) return;
          if (/^\s+$/.test(p)) frag.append(' ');
          else {
            const w = document.createElement('span');
            w.className = 'inline-block';
            w.textContent = p;
            units.push(w);
            frag.append(w);
          }
        });
        node.replaceWith(frag);
      } else if (node instanceof HTMLElement && node.tagName !== 'BR') {
        units.push(node);
      }
    });
    // Group by line
    const lines: HTMLElement[][] = [];
    let top = -Infinity;
    units.forEach((u) => {
      const t = u.offsetTop;
      if (t > top + 4) { lines.push([]); top = t; }
      lines[lines.length - 1].push(u);
    });
    if (lines.length === 0) return;
    el.innerHTML = '';
    lines.forEach((ws, i) => {
      const ln = document.createElement('span');
      ln.className = 'ln';
      const inner = document.createElement('span');
      inner.className = 'ln-in';
      inner.style.setProperty('--i', String(i));
      ws.forEach((w, k) => {
        if (k) inner.append(' ');
        inner.append(w);
      });
      ln.append(inner);
      el.append(ln);
    });
    el.setAttribute('data-split', '');
    if (el.dataset.reveal) el.style.setProperty('--d', `${Number(el.dataset.reveal) * 90}ms`);
  };

  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      }),
    { rootMargin: '0px 0px -10% 0px' },
  );

  const runSplit = () => splitTargets.forEach((el) => split(el));
  (document.fonts?.ready ?? Promise.resolve()).then(() => {
    runSplit();
    splitTargets.forEach((el) => io.observe(el));
    // Headings already on screen start right away (don't wait for the first intersection callback)
    setTimeout(() =>
      splitTargets.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.9 && r.bottom > 0) {
          el.classList.add('is-in');
          io.unobserve(el);
        }
      }),
    50);
    let w = window.innerWidth;
    let t = 0;
    window.addEventListener('resize', () => {
      clearTimeout(t);
      t = window.setTimeout(() => {
        if (window.innerWidth === w) return;
        w = window.innerWidth;
        splitTargets.forEach((el) => {
          const was = el.classList.contains('is-in');
          split(el);
          if (was) el.classList.add('is-in');
        });
      }, 200);
    });
  });

  /* ---------- Blocks, images and ledger rows: each with its own reveal ---------- */
  document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
    if (splitTargets.includes(el)) return;
    const kind = el.dataset.revealKind ?? (el.tagName === 'FIGURE' || el.hasAttribute('data-reveal-img') ? 'img' : el.hasAttribute('data-row') ? 'row' : 'block');
    el.classList.add(`rv-${kind}`);
    el.style.setProperty('--d', `${Number(el.dataset.reveal || 0) * 90}ms`);
    io.observe(el);
  });
  document.querySelectorAll<HTMLElement>('[data-row]').forEach((el) => {
    if (el.hasAttribute('data-reveal')) return;
    el.classList.add('rv-row');
    const siblings = Array.from(el.parentElement?.children ?? []);
    el.style.setProperty('--d', `${siblings.indexOf(el) * 70}ms`);
    io.observe(el);
  });

  /* ---------- Manifesto: words light up as you scroll ---------- */
  document.querySelectorAll<HTMLElement>('[data-words]').forEach((el) => {
    const words = el.querySelectorAll<HTMLElement>('.w');
    gsap.fromTo(
      words,
      { opacity: 0.25 },
      {
        opacity: 1,
        stagger: 0.08,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 40%', scrub: true },
      },
    );
  });

  /* ---------- Sixteen hours: bars fill one by one, scrubbed ---------- */
  document.querySelectorAll<HTMLElement>('[data-hours]').forEach((el) => {
    const bars = el.querySelectorAll<HTMLElement>('[data-bar]');
    const count = el.querySelector<HTMLElement>('[data-hours-count]');
    gsap.fromTo(
      bars,
      { scaleY: 0.08, opacity: 0.25 },
      {
        scaleY: 1,
        opacity: 1,
        stagger: 0.5,
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top 85%',
          end: 'bottom 35%',
          scrub: 0.4,
          onUpdate: (st) => {
            if (count) count.textContent = String(Math.round(st.progress * 16)).padStart(2, '0');
          },
        },
      },
    );
  });

  /* ---------- Gentle parallax on photos ---------- */
  document.querySelectorAll<HTMLElement>('[data-parallax]').forEach((el) => {
    const amount = Number(el.dataset.parallax || 8);
    gsap.fromTo(
      el,
      { yPercent: -amount },
      { yPercent: amount, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } },
    );
  });

  /* ---------- Desktop-only: magnetic buttons, custom cursor, ledger hover image ---------- */
  if (finePointer) {
    document.querySelectorAll<HTMLElement>('[data-magnetic], .btn-rose, .btn-wine').forEach((btn) => {
      const xTo = gsap.quickTo(btn, 'x', { duration: 0.6, ease: 'expo.out' });
      const yTo = gsap.quickTo(btn, 'y', { duration: 0.6, ease: 'expo.out' });
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.25);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.35);
      });
      btn.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });

    const cursor = document.querySelector<HTMLElement>('[data-cursor-el]');
    const label = document.querySelector<HTMLElement>('[data-cursor-label]');
    if (cursor && label) {
      root.classList.add('has-cursor');
      const cx = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3.out' });
      const cy = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3.out' });
      cursor.classList.add('is-hidden');
      window.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        cursor.classList.remove('is-hidden');
        cx(e.clientX);
        cy(e.clientY);
        const t = (e.target as HTMLElement).closest<HTMLElement>('a, button, summary, label, [data-cursor], [data-reel]');
        if (t) {
          const href = t.getAttribute('href') ?? '';
          label.textContent = t.dataset.cursor ?? (href.startsWith('/apply') ? 'Apply' : t.matches('[data-reel], [data-drag] *') ? 'Drag' : 'View');
        }
        cursor.classList.toggle('is-active', Boolean(t) && !(e.target as HTMLElement).closest('input, textarea, select'));
      });
      document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
    }

    document.querySelectorAll<HTMLElement>('[data-ledger-hover]').forEach((list) => {
      const float = list.querySelector<HTMLElement>('[data-float]');
      if (!float) return;
      const imgs = Array.from(float.querySelectorAll<HTMLElement>('[data-float-img]'));
      const fx = gsap.quickTo(float, 'x', { duration: 0.7, ease: 'expo.out' });
      const fy = gsap.quickTo(float, 'y', { duration: 0.7, ease: 'expo.out' });
      list.addEventListener('pointermove', (e) => {
        const r = list.getBoundingClientRect();
        fx(e.clientX - r.left);
        fy(e.clientY - r.top);
      });
      list.querySelectorAll<HTMLElement>('[data-ledger-row]').forEach((row, i) => {
        row.addEventListener('pointerenter', () => {
          float.classList.add('is-on');
          imgs.forEach((img, k) => img.classList.toggle('is-on', k === i % imgs.length));
        });
      });
      list.addEventListener('pointerleave', () => float.classList.remove('is-on'));
    });
  }

  window.addEventListener('load', () => ScrollTrigger.refresh());
}
