/**
 * Choreography for the home page: one ScrollTrigger over the whole page maps
 * scroll position to the pole scene state. Each chapter declares where it
 * wants the scene with data-scene (JSON, merged onto the previous state); tall
 * chapters can add data-scene-end for a state at their end. data-scene-early
 * settles the scene before the chapter is on screen (used after an opaque
 * chapter, so the pole never arrives half-way over an empty area).
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { defaultState, type PoleScene, type SceneState } from './pole-scene';

gsap.registerPlugin(ScrollTrigger);

const COLORS: Record<string, [number, number, number]> = {
  ink: [28, 18, 20],
  blush: [243, 214, 218],
  petal: [243, 203, 209],
  wine: [110, 40, 52],
};

interface Key {
  y: number;
  s: SceneState;
  bg: [number, number, number];
}

const small = () => window.matchMedia('(max-width: 767px)').matches;
const parse = (v?: string) => {
  if (!v) return {};
  try {
    return JSON.parse(v) as Partial<SceneState>;
  } catch {
    return {};
  }
};
const smooth = (t: number) => t * t * (3 - 2 * t);

export function choreograph(scene: PoleScene | null) {
  const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-scene], [data-bg]'));
  let keys: Key[] = [];

  const build = () => {
    const vh = window.innerHeight;
    const mobile = small();
    keys = [];
    let prev: SceneState = { ...defaultState };
    let prevBg = COLORS.ink;
    sections.forEach((sec, i) => {
      const top = sec.getBoundingClientRect().top + window.scrollY;
      const height = sec.offsetHeight;
      const st: SceneState = { ...prev, ...parse(sec.dataset.scene) };
      if (mobile) st.opacity = sec.hasAttribute('data-mobile-pole') ? 1 : 0;
      const bg = COLORS[sec.dataset.bg ?? ''] ?? prevBg;
      const early = sec.hasAttribute('data-scene-early');
      const a0 = i === 0 ? 0 : Math.max(0, top - vh * (early ? 1.6 : 0.65));
      const a1 = i === 0 ? 0 : Math.max(a0 + 1, top - vh * (early ? 1 : 0.1));
      keys.push({ y: a0, s: prev, bg: prevBg }, { y: a1, s: st, bg });
      prev = st;
      prevBg = bg;
      if (sec.dataset.sceneEnd || sec.dataset.bgEnd) {
        const end: SceneState = { ...st, ...parse(sec.dataset.sceneEnd) };
        if (mobile) end.opacity = st.opacity;
        const bgEnd = COLORS[sec.dataset.bgEnd ?? ''] ?? bg;
        const y = Math.max(a1 + 1, top + height - vh);
        // Scene moves across the whole chapter; the colour turns over a short stretch in the middle
        const at = (f: number) => {
          const m = {} as SceneState;
          (Object.keys(st) as (keyof SceneState)[]).forEach((k) => (m[k] = st[k] + (end[k] - st[k]) * f));
          return m;
        };
        keys.push({ y: a1 + (y - a1) * 0.38, s: at(0.38), bg }, { y: a1 + (y - a1) * 0.52, s: at(0.52), bg: bgEnd });
        keys.push({ y, s: end, bg: bgEnd });
        prev = end;
        prevBg = bgEnd;
      }
    });
  };

  const apply = (y: number) => {
    if (!keys.length) return;
    let a = keys[0], b = keys[0];
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].y <= y) a = keys[i];
      if (keys[i].y >= y) { b = keys[i]; break; }
      b = keys[i];
    }
    const t = b.y === a.y ? 1 : smooth(Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y))));
    if (scene) {
      (Object.keys(scene.target) as (keyof SceneState)[]).forEach((k) => {
        scene.target[k] = a.s[k] + (b.s[k] - a.s[k]) * t;
      });
    }
  };

  // The pole is only revealed inside the closing chapter, as if through its top edge
  const host = document.querySelector<HTMLElement>('[data-pole-host]');
  const closing = sections.filter((sec) => sec.hasAttribute('data-scene-early')).pop();
  const clip = () => {
    if (!host || !closing) return;
    const top = closing.getBoundingClientRect().top;
    host.style.clipPath = top < window.innerHeight * 1.7 && top > 0 ? `inset(${Math.round(Math.min(top, window.innerHeight))}px 0 0 0)` : '';
  };
  window.addEventListener('scroll', clip, { passive: true });

  build();
  apply(window.scrollY);
  clip();
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (st) => apply(st.scroll()),
    onRefresh: () => {
      build();
      apply(window.scrollY);
    },
  });
}
