import gsap from 'gsap';

/**
 * GSAP timelines for the cinematic sequences. Timelines are built imperatively from refs,
 * created only in response to a persisted rank event (never on render), and killed on unmount.
 * With reduced motion, everything snaps to its final state.
 */

export interface RankUpRefs {
  root: HTMLElement;
  backdrop: HTMLElement;
  streaks: HTMLElement[];
  emblem: HTMLElement;
  halo: HTMLElement;
  sparks: HTMLElement[];
  eyebrow: HTMLElement;
  title: HTMLElement;
  transition: HTMLElement;
  summary: HTMLElement;
  message: HTMLElement;
  actions: HTMLElement;
}

export function rankUpTimeline(r: RankUpRefs, reduced: boolean, onImpact?: () => void): gsap.core.Timeline {
  const tl = gsap.timeline();
  const reveal = [r.eyebrow, r.title, r.transition, r.summary, r.message, r.actions];
  if (reduced) {
    tl.set(r.backdrop, { opacity: 1 }).set([r.emblem, r.halo, ...reveal], { opacity: 1, y: 0, scale: 1, rotateY: 0 });
    tl.call(() => onImpact?.());
    return tl;
  }
  gsap.set(reveal, { opacity: 0, y: 18 });
  gsap.set(r.emblem, { opacity: 0, scale: 0.25, rotateY: -160, transformPerspective: 900 });
  gsap.set(r.halo, { opacity: 0, scale: 0.4 });
  gsap.set(r.streaks, { xPercent: -160, opacity: 0 });
  gsap.set(r.sparks, { opacity: 0, x: 0, y: 0, scale: 1 });

  tl.to(r.backdrop, { opacity: 1, duration: 0.45, ease: 'power2.out' })
    .to(r.streaks, { xPercent: 160, opacity: 1, duration: 0.9, ease: 'power3.inOut', stagger: 0.08 }, 0.15)
    .to(r.streaks, { opacity: 0, duration: 0.3 }, 0.9)
    .to(r.emblem, { opacity: 1, scale: 1.12, rotateY: 0, duration: 0.9, ease: 'expo.out' }, 0.55)
    .call(() => onImpact?.(), [], 0.75)
    .to(r.halo, { opacity: 1, scale: 1, duration: 0.8, ease: 'power2.out' }, 0.7)
    .to(r.emblem, { scale: 1, duration: 0.5, ease: 'back.out(2)' }, 1.4);
  r.sparks.forEach((s, i) => {
    const a = (i / r.sparks.length) * Math.PI * 2 + Math.random() * 0.4;
    const d = 90 + Math.random() * 120;
    tl.to(s, { opacity: 1, duration: 0.05 }, 0.78).to(s, { x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.2, duration: 1 + Math.random() * 0.6, ease: 'power3.out' }, 0.8);
  });
  tl.to(r.eyebrow, { opacity: 1, y: 0, duration: 0.4 }, 1.15)
    .fromTo(r.title, { opacity: 0, y: 18, letterSpacing: '0.4em' }, { opacity: 1, y: 0, letterSpacing: '0.02em', duration: 0.8, ease: 'expo.out' }, 1.3)
    .to(r.transition, { opacity: 1, y: 0, duration: 0.5 }, 1.75)
    .to(r.summary, { opacity: 1, y: 0, duration: 0.5 }, 2.0)
    .to(r.message, { opacity: 1, y: 0, duration: 0.6 }, 2.3)
    .to(r.actions, { opacity: 1, y: 0, duration: 0.5 }, 2.75)
    .to(r.halo, { scale: 1.06, opacity: 0.75, duration: 2.2, yoyo: true, repeat: -1, ease: 'sine.inOut' }, 2.2);
  return tl;
}

export interface IntroRefs {
  particles: HTMLElement[];
  logo: HTMLElement;
  motto: HTMLElement;
  shieldOutline: SVGPathElement;
  shieldWrap: HTMLElement;
  rank: HTMLElement;
  line1: HTMLElement;
  line2: HTMLElement;
  cta: HTMLElement;
}

export function introTimeline(r: IntroRefs, reduced: boolean, onReveal?: () => void): gsap.core.Timeline {
  const tl = gsap.timeline();
  const items = [r.logo, r.motto, r.shieldWrap, r.rank, r.line1, r.line2, r.cta];
  if (reduced) {
    tl.set(items, { opacity: 1, y: 0, scale: 1 });
    tl.call(() => onReveal?.());
    return tl;
  }
  const len = r.shieldOutline.getTotalLength();
  gsap.set(items, { opacity: 0, y: 14 });
  gsap.set(r.shieldWrap, { scale: 0.9, y: 0 });
  gsap.set(r.shieldOutline, { strokeDasharray: len, strokeDashoffset: len });
  r.particles.forEach((p) => {
    gsap.set(p, { x: gsap.utils.random(-180, 180), y: gsap.utils.random(-320, 320), opacity: 0, scale: gsap.utils.random(0.4, 1.2) });
    tl.to(p, { opacity: gsap.utils.random(0.15, 0.6), duration: 1.2 }, gsap.utils.random(0, 1.2));
    gsap.to(p, { y: '-=60', duration: gsap.utils.random(6, 12), repeat: -1, yoyo: true, ease: 'sine.inOut' });
  });
  tl.to(r.logo, { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, 0.5)
    .fromTo(r.motto, { opacity: 0, letterSpacing: '0.6em' }, { opacity: 1, y: 0, letterSpacing: '0.32em', duration: 1.1, ease: 'expo.out' }, 1.1)
    .to(r.shieldWrap, { opacity: 1, duration: 0.3 }, 1.9)
    .to(r.shieldOutline, { strokeDashoffset: 0, duration: 1.3, ease: 'power2.inOut' }, 1.9)
    .to(r.shieldWrap, { scale: 1, duration: 1.2, ease: 'expo.out' }, 2.8)
    .call(() => onReveal?.(), [], 2.9)
    .to(r.rank, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, 3.0)
    .to(r.line1, { opacity: 1, y: 0, duration: 0.7 }, 3.6)
    .to(r.line2, { opacity: 1, y: 0, duration: 0.7 }, 4.2)
    .to(r.cta, { opacity: 1, y: 0, duration: 0.6 }, 4.8);
  return tl;
}
