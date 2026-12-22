import { useId } from 'react';
import { RANKS, type Metal } from '@/rank/rankDefinitions';

/**
 * Original military-style shield emblems, drawn procedurally so they stay crisp at any size.
 * The shield silhouette, metal finish and engraved insignia all escalate with rank.
 */

const METALS: Record<Metal, { a: string; b: string; c: string; edge: string; engrave: string; inlay: string }> = {
  iron: { a: '#4a4a4a', b: '#222', c: '#111', edge: '#6b6b6b', engrave: '#0b0b0b', inlay: '#c8ff2e' },
  steel: { a: '#a7adb3', b: '#5d6368', c: '#2c2f32', edge: '#d0d5da', engrave: '#1a1c1e', inlay: '#c8ff2e' },
  silver: { a: '#f4f6f8', b: '#a9afb6', c: '#5f656c', edge: '#ffffff', engrave: '#2a2d31', inlay: '#c8ff2e' },
  gold: { a: '#fff2bf', b: '#d7a84a', c: '#7c5616', edge: '#fff7d6', engrave: '#4a3209', inlay: '#c8ff2e' },
  obsidian: { a: '#3a3a3a', b: '#121212', c: '#000', edge: '#e6c36a', engrave: '#e6c36a', inlay: '#c8ff2e' },
  divine: { a: '#fff6d0', b: '#e2b850', c: '#5e400c', edge: '#d8ff6a', engrave: '#1e1503', inlay: '#c8ff2e' },
};

function shieldPath(tier: number): string {
  switch (tier) {
    case 0: // heater
      return 'M60 8 L104 22 L104 66 C104 98 84 118 60 132 C36 118 16 98 16 66 L16 22 Z';
    case 1: // notched top
      return 'M60 6 L82 14 L104 12 L106 66 C106 100 86 120 60 134 C34 120 14 100 14 66 L16 12 L38 14 Z';
    case 2: // angular officer
      return 'M60 4 L94 12 L108 30 L106 70 C104 102 84 122 60 136 C36 122 16 102 14 70 L12 30 L26 12 Z';
    case 3: // flared gold
      return 'M60 2 L90 10 L112 6 L108 36 L108 70 C106 104 86 124 60 138 C34 124 14 104 12 70 L12 36 L8 6 L30 10 Z';
    case 4: // hex obsidian
      return 'M60 2 L106 22 L110 74 C106 106 86 126 60 138 C34 126 14 106 10 74 L14 22 Z';
    default: // divine
      return 'M60 2 L100 14 L114 8 L110 40 L110 72 C108 106 88 126 60 138 C32 126 12 106 10 72 L10 40 L6 8 L20 14 Z';
  }
}

const tierOf = (metal: Metal) => ({ iron: 0, steel: 1, silver: 2, gold: 3, obsidian: 4, divine: 5 })[metal];

function Chevrons({ n, y = 52, color, rocker }: { n: number; y?: number; color: string; rocker?: boolean }) {
  const items = [];
  for (let i = 0; i < n; i++) {
    const yy = y + i * 14 - (n - 1) * 7;
    items.push(<path key={i} d={`M38 ${yy + 10} L60 ${yy - 2} L82 ${yy + 10}`} fill="none" stroke={color} strokeWidth="6.5" strokeLinejoin="miter" strokeLinecap="butt" />);
  }
  if (rocker) items.push(<path key="r" d={`M38 ${y + n * 7 + 12} Q60 ${y + n * 7 + 26} 82 ${y + n * 7 + 12}`} fill="none" stroke={color} strokeWidth="6" />);
  return <g>{items}</g>;
}

function Star({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return <polygon points={pts.join(' ')} fill={color} />;
}

function Laurel({ color, y = 70 }: { color: string; y?: number }) {
  const leaves = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const ang = 200 - t * 110;
    const r = 34;
    const lx = 60 + r * Math.cos((ang * Math.PI) / 180);
    const ly = y + r * Math.sin((ang * Math.PI) / 180) * -1 + 6;
    leaves.push(<ellipse key={`l${i}`} cx={lx} cy={ly} rx="3.2" ry="7" transform={`rotate(${-ang + 90 + 25} ${lx} ${ly})`} fill={color} />);
    const rx2 = 120 - lx;
    leaves.push(<ellipse key={`r${i}`} cx={rx2} cy={ly} rx="3.2" ry="7" transform={`rotate(${ang - 90 - 25} ${rx2} ${ly})`} fill={color} />);
  }
  return <g opacity="0.95">{leaves}</g>;
}

function Insignia({ rank, color, accent }: { rank: number; color: string; accent: string }) {
  const def = RANKS[rank];
  switch (def.insignia) {
    case 'blank':
      return (
        <g>
          <path d="M60 42 L74 66 L60 90 L46 66 Z" fill="none" stroke={color} strokeWidth="4" />
          <circle cx="60" cy="66" r="4" fill={accent} />
        </g>
      );
    case 'chevron':
      return <Chevrons n={def.count} y={66} color={color} />;
    case 'rocker':
      return <Chevrons n={3} y={58} color={color} rocker />;
    case 'bar':
      return (
        <g>
          {Array.from({ length: def.count }).map((_, i) => {
            const w = 12;
            const gap = 8;
            const total = def.count * w + (def.count - 1) * gap;
            const x = 60 - total / 2 + i * (w + gap);
            return <rect key={i} x={x} y={44} width={w} height={46} rx="2" fill={color} />;
          })}
          <rect x="40" y="96" width="40" height="3" fill={accent} />
        </g>
      );
    case 'leaf':
      return (
        <g>
          <path d="M60 36 C80 50 84 74 60 98 C36 74 40 50 60 36 Z" fill={color} />
          <path d="M60 44 L60 96" stroke={accent} strokeWidth="2.5" />
          {[54, 64, 74, 84].map((y, i) => (
            <path key={i} d={`M60 ${y} L${70 - i} ${y - 6} M60 ${y} L${50 + i} ${y - 6}`} stroke={accent} strokeWidth="1.6" opacity="0.85" />
          ))}
        </g>
      );
    case 'eagle':
      return (
        <g>
          <path d="M60 52 L88 40 L80 56 L96 54 L78 66 L60 92 L42 66 L24 54 L40 56 L32 40 Z" fill={color} />
          <path d="M60 52 L66 62 L60 70 L54 62 Z" fill={accent} />
        </g>
      );
    case 'star':
      return (
        <g>
          {def.count === 1 ? (
            <Star cx={60} cy={66} r={22} color={color} />
          ) : (
            <>
              <Star cx={46} cy={66} r={15} color={color} />
              <Star cx={74} cy={66} r={15} color={color} />
            </>
          )}
          <rect x="44" y="94" width="32" height="3" fill={accent} />
        </g>
      );
    case 'wreath':
      return (
        <g>
          <Laurel color={color} y={68} />
          {def.count === 1 ? <Star cx={60} cy={62} r={16} color={accent} /> : (
            <>
              <Star cx={50} cy={62} r={11} color={accent} />
              <Star cx={70} cy={62} r={11} color={accent} />
            </>
          )}
        </g>
      );
    case 'wings':
      return (
        <g>
          <path d="M60 60 C46 44 26 40 12 44 C24 50 30 56 34 62 C26 62 20 64 16 68 C30 70 42 72 52 78 Z" fill={color} />
          <path d="M60 60 C74 44 94 40 108 44 C96 50 90 56 86 62 C94 62 100 64 104 68 C90 70 78 72 68 78 Z" fill={color} />
          <Star cx={60} cy={70} r={14} color={accent} />
        </g>
      );
    case 'crown':
      return (
        <g>
          <Laurel color={color} y={76} />
          <path d="M38 76 L42 48 L52 62 L60 40 L68 62 L78 48 L82 76 Z" fill={color} />
          <rect x="38" y="78" width="44" height="7" rx="1.5" fill={color} />
          <circle cx="60" cy="38" r="4" fill={accent} />
          <circle cx="42" cy="46" r="3" fill={accent} />
          <circle cx="78" cy="46" r="3" fill={accent} />
          <path d="M60 92 L66 100 L60 108 L54 100 Z" fill={accent} />
        </g>
      );
  }
}

export function RankEmblem({ rank, size = 96, locked = false, glow = false, className }: { rank: number; size?: number; locked?: boolean; glow?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const def = RANKS[Math.max(0, Math.min(RANKS.length - 1, rank))];
  const m = METALS[def.metal];
  const tier = tierOf(def.metal);
  const path = shieldPath(tier);
  const gradId = `g${uid}`;
  const sheenId = `s${uid}`;
  const innerId = `i${uid}`;
  const brushId = `b${uid}`;
  const glowId = `gl${uid}`;
  const engrave = locked ? '#2b2b2b' : m.engrave;
  const accent = locked ? '#333' : m.inlay;
  return (
    <svg viewBox="0 0 120 140" width={size} height={(size * 140) / 120} className={className} role="img" aria-label={`${def.name} rank emblem${locked ? ' (locked)' : ''}`}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={locked ? '#262626' : m.a} />
          <stop offset="0.55" stopColor={locked ? '#171717' : m.b} />
          <stop offset="1" stopColor={locked ? '#0c0c0c' : m.c} />
        </linearGradient>
        <linearGradient id={sheenId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={locked ? 0.03 : 0.35} />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={innerId} cx="0.5" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity={locked ? 0 : 0.18} />
          <stop offset="1" stopColor="#000" stopOpacity="0.35" />
        </radialGradient>
        <pattern id={brushId} width="3" height="3" patternUnits="userSpaceOnUse">
          <rect width="3" height="1" fill="#fff" opacity="0.04" />
        </pattern>
        <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {glow && !locked && <path d={path} fill="none" stroke={tier >= 3 ? '#e6c36a' : '#c8ff2e'} strokeWidth="5" opacity="0.55" filter={`url(#${glowId})`} />}
      {/* outer rim */}
      <path d={path} fill={`url(#${gradId})`} stroke={locked ? '#2f2f2f' : m.edge} strokeWidth="2.2" />
      {/* inner bevel */}
      <path d={path} transform="translate(60 70) scale(0.84) translate(-60 -70)" fill={`url(#${innerId})`} stroke={locked ? '#1f1f1f' : tier >= 4 ? '#e6c36a' : 'rgba(0,0,0,.45)'} strokeWidth="1.6" />
      <path d={path} transform="translate(60 70) scale(0.84) translate(-60 -70)" fill={`url(#${brushId})`} />
      <path d={path} fill={`url(#${sheenId})`} />
      {/* rivets */}
      {tier >= 1 && !locked && (
        <g fill={m.edge} opacity="0.75">
          <circle cx="24" cy="26" r="1.8" />
          <circle cx="96" cy="26" r="1.8" />
        </g>
      )}
      {/* engraved insignia: dark engrave with a 1px highlight underneath */}
      <g transform="translate(0 1)" opacity={locked ? 0.3 : 0.35}>
        <Insignia rank={def.index} color="#fff" accent="#fff" />
      </g>
      <g opacity={locked ? 0.6 : 1}>
        <Insignia rank={def.index} color={engrave} accent={accent} />
      </g>
      {/* lime accent seam */}
      {!locked && <path d="M44 122 L60 130 L76 122" fill="none" stroke={m.inlay} strokeWidth="1.6" opacity={tier >= 4 ? 0.9 : 0.6} />}
      {locked && (
        <g>
          <rect x="49" y="60" width="22" height="18" rx="3" fill="#1d1d1d" stroke="#3a3a3a" />
          <path d="M54 60 v-6 a6 6 0 0 1 12 0 v6" fill="none" stroke="#3a3a3a" strokeWidth="2.5" />
        </g>
      )}
    </svg>
  );
}
