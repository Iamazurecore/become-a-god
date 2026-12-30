import { DUMBBELL } from '@/rank/emblem';

/** The mark: a dumbbell tilted 35°, flat so it holds up at any size. */
export function Logo({ size = 32, color = '#ff453f' }: { size?: number; color?: string }) {
  return (
    <svg viewBox="-52 -52 104 104" width={size} height={size} aria-hidden>
      <g transform="rotate(-35)" fill={color}>
        {DUMBBELL.map((p, i) => (
          <polygon key={i} points={p.map((q) => q.join(',')).join(' ')} />
        ))}
      </g>
    </svg>
  );
}
