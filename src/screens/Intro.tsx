import { useEffect, useMemo, useRef } from 'react';
import { introTimeline } from '@/rank/rankAnimationController';
import { RankEmblem } from '@/components/RankEmblem';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui';
import { motionOK } from '@/lib/motion';
import { sounds, unlockAudio } from '@/lib/feedback';
import { updatePrefs } from '@/services/appService';
import { usePrefs } from '@/hooks/useData';

const SHIELD = 'M60 8 L104 22 L104 66 C104 98 84 118 60 132 C36 118 16 98 16 66 L16 22 Z';

export function Intro({ onDone }: { onDone: () => void }) {
  const prefs = usePrefs();
  const root = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLDivElement>(null);
  const motto = useRef<HTMLDivElement>(null);
  const outline = useRef<SVGPathElement>(null);
  const shieldWrap = useRef<HTMLDivElement>(null);
  const rank = useRef<HTMLDivElement>(null);
  const l1 = useRef<HTMLDivElement>(null);
  const l2 = useRef<HTMLDivElement>(null);
  const cta = useRef<HTMLDivElement>(null);
  const particles = useMemo(() => Array.from({ length: 36 }), []);
  const soundRef = useRef(prefs.sound);
  soundRef.current = prefs.sound;

  useEffect(() => {
    const tl = introTimeline(
      {
        particles: [...root.current!.querySelectorAll<HTMLElement>('[data-p]')],
        logo: logo.current!,
        motto: motto.current!,
        shieldOutline: outline.current!,
        shieldWrap: shieldWrap.current!,
        rank: rank.current!,
        line1: l1.current!,
        line2: l2.current!,
        cta: cta.current!,
      },
      !motionOK(),
      () => soundRef.current && sounds.metal(),
    );
    return () => {
      tl.kill();
    };
  }, []);

  const finish = async () => {
    unlockAudio();
    await updatePrefs({ introSeen: true });
    onDone();
  };

  return (
    <div ref={root} className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-ink px-6 py-16 text-center" onPointerDown={() => unlockAudio()}>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
        {particles.map((_, i) => (
          <span key={i} data-p className="absolute h-1 w-1 rounded-full opacity-0" style={{ background: i % 4 === 0 ? '#c8ff2e' : '#ffffff' }} />
        ))}
        <div className="absolute h-[520px] w-[520px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(200,255,46,.07), transparent 65%)' }} />
      </div>
      <div ref={logo} className="relative flex items-center gap-3 opacity-0">
        <Logo size={30} />
        <span className="font-display text-[22px] uppercase">Become a God</span>
      </div>
      <div ref={motto} className="relative mt-4 text-[12px] font-semibold uppercase tracking-[0.32em] text-lime opacity-0">
        Overcome your limits
      </div>
      <div ref={shieldWrap} className="relative mt-12 h-[200px] w-[172px] opacity-0">
        <svg viewBox="0 0 120 140" className="absolute inset-0 h-full w-full" aria-hidden>
          <path ref={outline} d={SHIELD} fill="none" stroke="#c8ff2e" strokeWidth="1.5" />
        </svg>
        <div ref={rank} className="absolute inset-0 opacity-0">
          <RankEmblem rank={0} size={172} glow />
        </div>
      </div>
      <div className="relative mt-8 min-h-[120px]">
        <div ref={l1} className="opacity-0">
          <div className="eyebrow">Current rank</div>
          <div className="font-display mt-2 text-[30px] uppercase">Rookie</div>
          <div className="font-display mt-4 text-[18px] uppercase tracking-[0.04em]">Your journey begins.</div>
        </div>
        <div ref={l2} className="mt-3 text-[13px] font-medium uppercase tracking-[0.14em] text-mute opacity-0">
          Every rep counts. Every limit can be broken.
        </div>
      </div>
      <div ref={cta} className="relative mt-10 w-full max-w-sm opacity-0">
        <Button size="lg" block onClick={finish}>
          Begin your ascension
        </Button>
      </div>
      <button onClick={finish} className="absolute right-5 top-[max(env(safe-area-inset-top),16px)] rounded-full px-3 py-2 text-[12px] uppercase tracking-[0.14em] text-mute hover:text-bone">
        Skip intro
      </button>
    </div>
  );
}
