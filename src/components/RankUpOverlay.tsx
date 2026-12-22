import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useLocation } from 'react-router-dom';
import { db } from '@/db/db';
import { RANKS } from '@/rank/rankDefinitions';
import { rankUpTimeline } from '@/rank/rankAnimationController';
import { markShown } from '@/rank/rankProgressionService';
import { notifyEvent } from '@/rank/notificationService';
import { usePrefs, useXp } from '@/hooks/useData';
import { motionOK } from '@/lib/motion';
import { sounds, buzz } from '@/lib/feedback';
import { RankEmblem } from './RankEmblem';
import { Button } from './ui';

/** Screens like the completion page can hold the overlay until their own animation finishes. */
const HoldCtx = createContext<{ hold: boolean; setHold: (v: boolean) => void }>({ hold: false, setHold: () => {} });
export function RankHoldProvider({ children }: { children: ReactNode }) {
  const [hold, setHold] = useState(false);
  return <HoldCtx.Provider value={{ hold, setHold }}>{children}</HoldCtx.Provider>;
}
export const useRankHold = () => useContext(HoldCtx);

export function RankUpOverlay() {
  const pending = useLiveQuery(async () => (await db.rankEvents.orderBy('at').toArray()).filter((e) => !e.shown), []);
  const { hold } = useRankHold();
  const loc = useLocation();
  const prefs = usePrefs();
  const xpNow = useXp();
  const blocked = hold || loc.pathname.startsWith('/play') || loc.pathname === '/intro' || loc.pathname.startsWith('/onboarding');
  const current = !blocked && pending && pending.length ? pending[0] : null;

  useEffect(() => {
    if (pending?.length && document.visibilityState !== 'visible') {
      const top = pending[pending.length - 1];
      void notifyEvent('rank', String(top.toRank), 'Rank up', `You have been promoted to ${RANKS[top.toRank].name}.`, prefs);
    }
  }, [pending, prefs]);

  const advance = useCallback(async () => {
    if (current?.id !== undefined) await markShown([current.id]);
  }, [current]);
  const skipAll = useCallback(async () => {
    if (pending) await markShown(pending.map((p) => p.id!).filter((x) => x !== undefined));
  }, [pending]);

  if (!current) return null;
  return createPortal(<RankUpScene key={current.id} from={current.fromRank} to={current.toRank} xp={Math.max(current.xpAt, xpNow.total)} remaining={(pending?.length ?? 1) - 1} onContinue={advance} onSkipAll={skipAll} sound={prefs.sound} thresholds={prefs.rankXp} />, document.body);
}

function RankUpScene({ from, to, xp, remaining, onContinue, onSkipAll, sound, thresholds }: { from: number; to: number; xp: number; remaining: number; onContinue: () => void; onSkipAll: () => void; sound: boolean; thresholds: number[] }) {
  const root = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const emblem = useRef<HTMLDivElement>(null);
  const halo = useRef<HTMLDivElement>(null);
  const eyebrow = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const trans = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLDivElement>(null);
  const message = useRef<HTMLParagraphElement>(null);
  const actions = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const def = RANKS[to];
  const next = RANKS[to + 1];
  const sparks = useMemo(() => Array.from({ length: 28 }), []);
  const streaks = useMemo(() => Array.from({ length: 5 }), []);

  useEffect(() => {
    const r = root.current!;
    const tl = rankUpTimeline(
      {
        root: r,
        backdrop: backdrop.current!,
        streaks: [...r.querySelectorAll<HTMLElement>('[data-streak]')],
        emblem: emblem.current!,
        halo: halo.current!,
        sparks: [...r.querySelectorAll<HTMLElement>('[data-spark]')],
        eyebrow: eyebrow.current!,
        title: title.current!,
        transition: trans.current!,
        summary: summary.current!,
        message: message.current!,
        actions: actions.current!,
      },
      !motionOK(),
      () => {
        if (sound) sounds.metal();
        buzz([20, 40, 60]);
      },
    );
    const t = setTimeout(() => btn.current?.focus(), 2900);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onSkipAll();
    window.addEventListener('keydown', onKey);
    return () => {
      tl.kill();
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [sound, onSkipAll]);

  const gold = def.metal === 'gold' || def.metal === 'obsidian' || def.metal === 'divine';
  return (
    <div ref={root} className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden" role="dialog" aria-modal="true" aria-label={`Rank up: ${def.name}`}>
      <div ref={backdrop} className="absolute inset-0 bg-black/90 opacity-0 backdrop-blur-md" />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {streaks.map((_, i) => (
          <div
            key={i}
            data-streak
            className="absolute left-0 h-[2px] w-[70%] opacity-0"
            style={{
              top: `${18 + i * 15}%`,
              transform: 'rotate(-12deg)',
              background: `linear-gradient(90deg, transparent, ${i % 2 ? '#ffffff' : gold ? '#e6c36a' : '#c8ff2e'}, transparent)`,
              filter: 'blur(0.5px)',
            }}
          />
        ))}
      </div>
      <div className="relative flex w-full max-w-md flex-col items-center px-6 text-center">
        <div className="relative flex h-[260px] w-[260px] items-center justify-center">
          <div ref={halo} className="absolute inset-0 rounded-full opacity-0" style={{ background: `radial-gradient(circle, ${gold ? 'rgba(230,195,106,.35)' : 'rgba(200,255,46,.32)'} 0%, transparent 62%)` }} />
          {sparks.map((_, i) => (
            <span key={i} data-spark className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0" style={{ background: i % 3 === 0 ? '#fff' : gold ? '#e6c36a' : '#c8ff2e', boxShadow: '0 0 8px currentColor' }} />
          ))}
          <div ref={emblem} className="relative opacity-0" style={{ transformStyle: 'preserve-3d' }}>
            <RankEmblem rank={to} size={170} glow />
          </div>
        </div>
        <div ref={eyebrow} className="eyebrow mt-2 text-lime opacity-0">
          New rank achieved
        </div>
        <h2 ref={title} className={`font-display mt-3 text-[46px] uppercase opacity-0 ${gold ? 'title-gold' : ''}`}>
          Rank up!
        </h2>
        <div ref={trans} className="mt-3 flex items-center gap-3 text-[13px] font-semibold uppercase tracking-[0.14em] opacity-0">
          <span className="text-mute">{RANKS[from].name}</span>
          <span className="text-lime" aria-hidden>
            →
          </span>
          <span className="sr-only">to</span>
          <span className="text-bone">{def.name}</span>
        </div>
        <div ref={summary} className="mt-5 w-full rounded-2xl border border-line bg-ash/70 px-5 py-4 opacity-0">
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-mute">Lifetime XP</span>
            <span className="num font-semibold">{xp.toLocaleString('en-GB')}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[13px]">
            <span className="text-mute">{next ? `Next: ${next.name}` : 'Highest rank'}</span>
            <span className="num font-semibold">{next ? `${thresholds[to + 1]?.toLocaleString('en-GB')} XP` : '—'}</span>
          </div>
          {def.reward && <div className="mt-3 border-t border-line pt-3 text-left text-[13px] text-lime">Unlocked · {def.reward.label}</div>}
        </div>
        <p ref={message} className="font-display mt-6 text-[16px] uppercase leading-snug tracking-[0.04em] text-bone/90 opacity-0">
          “{def.message}”
        </p>
        <div ref={actions} className="mt-8 flex w-full flex-col gap-2 opacity-0">
          <Button ref={btn} size="lg" block onClick={onContinue}>
            {remaining > 0 ? `Continue (${remaining} more)` : 'Continue'}
          </Button>
          {remaining > 0 && (
            <button className="h-10 text-[13px] text-mute hover:text-bone" onClick={onSkipAll}>
              Skip remaining
            </button>
          )}
        </div>
      </div>
      <button onClick={onSkipAll} className="absolute right-5 top-[max(env(safe-area-inset-top),16px)] rounded-full px-3 py-2 text-[12px] uppercase tracking-[0.14em] text-mute hover:text-bone">
        Skip
      </button>
    </div>
  );
}
