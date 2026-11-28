import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;

/* ---------- Countdown (works with or without motion) ---------- */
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
    if (parts.d) parts.d.textContent = String(d);
    if (parts.h) parts.h.textContent = String(h).padStart(2, '0');
    if (parts.m) parts.m.textContent = String(m).padStart(2, '0');
    if (diff === 0) el.hidden = true;
  };
  tick();
  el.hidden = false;
  setInterval(tick, 30_000);
});

if (!reduced) {
  gsap.registerPlugin(ScrollTrigger);

  /* ---------- Smooth scroll on desktop only; touch keeps native scrolling ---------- */
  if (finePointer) {
    const lenis = new Lenis({ lerp: 0.11 });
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
          lenis.scrollTo(target, { offset: -80 });
        }
      }),
    );
  }

  /* ---------- Reveal on enter ---------- */
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          const el = e.target as HTMLElement;
          el.style.transitionDelay = `${Number(el.dataset.reveal || 0) * 90}ms`;
          el.classList.add('is-in');
          io.unobserve(el);
        }
      }),
    { rootMargin: '0px 0px -8% 0px' },
  );
  document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

  /* ---------- Statement: words light up as you scroll ---------- */
  document.querySelectorAll<HTMLElement>('[data-words]').forEach((el) => {
    const words = el.querySelectorAll<HTMLElement>('.w');
    gsap.fromTo(
      words,
      { opacity: 0.14 },
      {
        opacity: 1,
        stagger: 0.08,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
      },
    );
  });

  /* ---------- Horizontal track (modules): pinned on wide screens ---------- */
  gsap.matchMedia().add('(min-width: 1024px)', () => {
    {
      document.querySelectorAll<HTMLElement>('[data-hscroll]').forEach((section) => {
        const track = section.querySelector<HTMLElement>('[data-track]')!;
        const distance = () => track.scrollWidth - section.clientWidth + 64;
        gsap.to(track, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });
      });
    }
  });

  /* ---------- Journey line draws with scroll ---------- */
  document.querySelectorAll<SVGPathElement>('[data-draw]').forEach((path) => {
    const len = path.getTotalLength();
    gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
    gsap.to(path, {
      strokeDashoffset: 0,
      ease: 'none',
      scrollTrigger: { trigger: path.closest('section'), start: 'top 70%', end: 'bottom 70%', scrub: true },
    });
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

  window.addEventListener('load', () => ScrollTrigger.refresh());
}
