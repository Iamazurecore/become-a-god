import { useEffect, useMemo, useRef } from 'react';
import { introTimeline } from '@/rank/rankAnimationController';
import { RankEmblem } from '@/components/RankEmblem';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui';
import { motionOK } from '@/lib/motion';
import { sounds, unlockAudio } from '@/lib/feedback';
import { updatePrefs } from '@/services/appService';
import { usePrefs } from '@/hooks/useData';

export function Intro({ onDone }: { onDone: () => void }) {
  const prefs = usePrefs();
  const root = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLDivElement>(null);
  const motto = useRef<HTMLDivElement>(null);
  const shieldWrap = useRef<HTMLDivElement>(null);
  const rank = useRef<HTMLDivElement>(null);
  const l1 = useRef<HTMLDivElement>(null);
  const l2 = useRef<HTMLDivElement>(null);
  const cta = useRef<HTMLDivElement>(null);
  const particles = useMemo(() => Array.from({ length: 24 }), []);
  const soundRef = useRef(prefs.sound);
  soundRef.current = prefs.sound;

  useEffect(() => {
    const tl = introTimeline(
      {
        particles: [...root.current!.querySelectorAll<HTMLElement>('[data-p]')],
        logo: logo.current!,
        motto: motto.current!,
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
    <div ref={root} className="relative flex min-h-(--app-h) flex-col items-center overflow-hidden bg-ink px-6 pb-safe text-center" onPointerDown={() => unlockAudio()}>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
        {particles.map((_, i) => (
          <span key={i} data-p className="absolute h-1 w-1 rounded-full bg-accent opacity-0" />
        ))}
      </div>
      <div className="relative flex flex-1 flex-col items-center justify-center py-16">
        <div ref={logo} className="opacity-0">
          <Logo size={64} />
          <h1 className="sr-only">Become a God</h1>
        </div>
        <div ref={shieldWrap} className="mt-6 opacity-0">
          <div ref={rank} className="opacity-0">
            <RankEmblem rank={0} size={220} glow />
          </div>
        </div>
        <div ref={motto} className="font-display mt-8 text-[40px] opacity-0">Become a God</div>
        <div ref={l1} className="mt-3 text-[20px] opacity-0">You start as a Rookie.</div>
        <div ref={l2} className="mt-1 text-[17px] text-mute opacity-0">Every rep moves you up.</div>
      </div>
      <div ref={cta} className="relative w-full max-w-sm pb-4 opacity-0">
        <Button size="lg" block onClick={finish}>
          Begin
        </Button>
      </div>
      <button onClick={finish} className="absolute right-4 top-[max(env(safe-area-inset-top),12px)] flex h-11 items-center px-3 text-[17px] text-accent">
        Skip
      </button>
    </div>
  );
}
