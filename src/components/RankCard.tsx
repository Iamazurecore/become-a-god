import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ChevronRight } from 'lucide-react';
import { RANKS } from '@/rank/rankDefinitions';
import { motionOK } from '@/lib/motion';
import { RankEmblem } from './RankEmblem';
import { cx } from './ui';

export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const from = prev.current;
    prev.current = value;
    if (!motionOK() || from === value) {
      node.textContent = value.toLocaleString('en-GB');
      return;
    }
    const o = { v: from };
    const tw = gsap.to(o, { v: value, duration: 1.2, ease: 'power2.out', onUpdate: () => (node.textContent = Math.round(o.v).toLocaleString('en-GB')) });
    return () => {
      tw.kill();
    };
  }, [value]);
  return (
    <span ref={el} className={cx('num', className)}>
      {value.toLocaleString('en-GB')}
    </span>
  );
}

export function XpBar({ pct, className }: { pct: number; className?: string }) {
  const bar = useRef<HTMLDivElement>(null);
  const prev = useRef<number | null>(null);
  useEffect(() => {
    const b = bar.current;
    if (!b) return;
    const from = prev.current ?? 0;
    prev.current = pct;
    if (!motionOK()) {
      b.style.width = `${pct * 100}%`;
      return;
    }
    const tw = gsap.fromTo(b, { width: `${from * 100}%` }, { width: `${pct * 100}%`, duration: 1.3, ease: 'expo.out' });
    return () => {
      tw.kill();
    };
  }, [pct]);
  return (
    <div className={cx('relative h-2 w-full overflow-hidden rounded-full bg-ash-3', className)} role="progressbar" aria-label="XP progress to next rank" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div ref={bar} className="relative h-full rounded-full bg-lime" style={{ width: 0 }}>
        <div className="absolute inset-y-0 right-0 w-6 bg-gradient-to-r from-transparent to-white/60" />
      </div>
    </div>
  );
}

export function RankCard({ rank, total, floor, next, pct, cardStyle, link = true }: { rank: number; total: number; floor: number; next: number | null; pct: number; cardStyle: string; link?: boolean }) {
  const def = RANKS[rank];
  const nextDef = RANKS[rank + 1];
  const gold = rank >= 6;
  const inner = (
    <div
      className={cx(
        'relative overflow-hidden rounded-[24px] border border-line p-5',
        cardStyle === 'default' ? 'bg-coal' : cardStyle,
        rank >= 3 && 'border-sweep',
      )}
    >
      <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full" style={{ background: 'radial-gradient(circle, rgba(200,255,46,.10), transparent 70%)' }} />
      <div className="relative flex items-center gap-4">
        <div className={cx('shrink-0', rank >= 11 && 'shimmer rounded-xl')}>
          <RankEmblem rank={rank} size={74} glow />
        </div>
        <div className="min-w-0 flex-1">
          <div className="eyebrow">Current rank</div>
          <div className={cx('font-display mt-1 truncate text-[26px] uppercase', gold && 'title-gold')}>{def.name}</div>
          <div className="mt-1 text-[13px] text-mute">
            <AnimatedNumber value={total} className="font-semibold text-bone" />
            {next !== null && <span className="num"> / {next.toLocaleString('en-GB')} XP</span>}
            {next === null && <span> XP · Maximum rank</span>}
          </div>
        </div>
        {nextDef && (
          <div className="hidden shrink-0 flex-col items-center opacity-80 sm:flex">
            <RankEmblem rank={rank + 1} size={40} locked />
            <div className="mt-1 text-[10px] uppercase tracking-[0.1em] text-dim">Next</div>
          </div>
        )}
      </div>
      <div className="relative mt-5">
        <XpBar pct={pct} />
        <div className="mt-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em]">
          <span className="num text-lime">{Math.floor(pct * 100)}%</span>
          <span className="text-mute">{nextDef ? `to ${nextDef.name}` : 'God Tier reached'}</span>
        </div>
      </div>
      {link && <ChevronRight className="absolute right-4 top-4 text-dim" size={18} aria-hidden />}
      <span className="sr-only">{`${total - floor} XP earned in this rank`}</span>
    </div>
  );
  return link ? (
    <Link to="/rank" aria-label={`Rank profile: ${def.name}`} className="block transition active:scale-[0.99]">
      {inner}
    </Link>
  ) : (
    inner
  );
}
