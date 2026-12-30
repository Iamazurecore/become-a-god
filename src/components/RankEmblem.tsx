import { useMemo } from 'react';
import { RANKS } from '@/rank/rankDefinitions';
import { emblemMarkup, emblemViewBox } from '@/rank/emblem';
import { cx } from './ui';

export function RankEmblem({ rank, size = 96, locked = false, glow = false, className }: { rank: number; size?: number; locked?: boolean; glow?: boolean; className?: string }) {
  const def = RANKS[Math.max(0, Math.min(RANKS.length - 1, rank))];
  const markup = useMemo(() => emblemMarkup(def.index, locked), [def.index, locked]);
  return (
    <svg
      viewBox={emblemViewBox(def.index)}
      width={size}
      height={size}
      className={cx('block', className)}
      style={glow && !locked ? { filter: 'drop-shadow(0 14px 26px rgba(207,15,28,.35))' } : undefined}
      role="img"
      aria-label={`${def.name} rank emblem${locked ? ' (locked)' : ''}`}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
