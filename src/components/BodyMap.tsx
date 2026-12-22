import type { MuscleGroup } from '@/domain/types';
import { GROUP_LABEL } from '@/data/exercises';

type Region = { group: MuscleGroup; d: string };

const mirror = (d: string) =>
  d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${(200 - Number(x)).toFixed(1)} ${y}`);

const both = (group: MuscleGroup, d: string): Region[] => [
  { group, d },
  { group, d: mirror(d) },
];

const FRONT: Region[] = [
  ...both('shoulders', 'M72 64 C58 62 46 70 44 86 C44 96 50 101 56 99 C58 87 64 79 76 74 Z'),
  ...both('chest', 'M98 72 L78 74 C68 80 66 96 72 106 C82 112 94 110 98 104 Z'),
  ...both('arms', 'M50 102 C44 114 42 128 45 141 L56 141 C60 128 60 114 58 102 Z'),
  ...both('arms', 'M44 147 C40 161 38 176 40 189 L50 189 C54 176 56 161 56 147 Z'),
  { group: 'abs', d: 'M86 114 L98 114 L98 128 L86 128 Z' },
  { group: 'abs', d: 'M102 114 L114 114 L114 128 L102 128 Z' },
  { group: 'abs', d: 'M86 131 L98 131 L98 146 L86 146 Z' },
  { group: 'abs', d: 'M102 131 L114 131 L114 146 L102 146 Z' },
  { group: 'abs', d: 'M86 149 L98 149 L98 166 C92 166 88 162 86 158 Z' },
  { group: 'abs', d: 'M102 149 L114 149 L114 158 C112 162 108 166 102 166 Z' },
  ...both('core', 'M83 113 L74 110 C71 130 73 150 80 168 L84 166 C83 148 83 130 83 113 Z'),
  ...both('legs', 'M98 178 L77 175 C70 202 70 232 78 258 L94 258 C98 232 100 206 98 178 Z'),
  ...both('legs', 'M79 272 C74 292 76 316 80 336 L90 336 C94 316 94 292 92 272 Z'),
];

const BACK: Region[] = [
  { group: 'back', d: 'M88 58 L112 58 L130 74 L100 86 L70 74 Z' },
  ...both('shoulders', 'M70 66 C58 64 46 72 44 88 C44 98 50 102 56 100 C58 88 62 80 72 76 Z'),
  ...both('back', 'M98 89 L76 80 C70 100 72 124 84 146 L98 150 Z'),
  { group: 'core', d: 'M86 152 L114 152 L116 172 L84 172 Z' },
  ...both('arms', 'M50 104 C44 116 42 130 45 143 L56 143 C60 130 60 116 58 104 Z'),
  ...both('arms', 'M44 149 C40 163 38 177 40 189 L50 189 C54 177 56 163 56 149 Z'),
  ...both('legs', 'M99 176 L78 178 C72 192 74 206 84 212 C92 214 98 208 99 200 Z'),
  ...both('legs', 'M98 216 L78 216 C74 234 76 250 80 262 L94 262 C98 246 98 232 98 216 Z'),
  ...both('legs', 'M78 272 C72 288 74 306 80 324 L92 324 C96 306 96 288 92 272 Z'),
];

const BASE = (
  <g fill="#161616">
    <circle cx="100" cy="30" r="18" />
    <rect x="92" y="46" width="16" height="14" rx="4" />
    <path d="M74 74 L126 74 L128 112 L120 174 L80 174 L72 112 Z" />
    <path d="M78 172 L122 172 L124 184 L76 184 Z" />
    <circle cx="86" cy="266" r="8" />
    <circle cx="114" cy="266" r="8" />
    <ellipse cx="45" cy="196" rx="6" ry="9" />
    <ellipse cx="155" cy="196" rx="6" ry="9" />
    <path d="M78 338 L92 338 L94 350 L74 350 Z" />
    <path d="M122 338 L108 338 L106 350 L126 350 Z" />
  </g>
);

function fillFor(v: number | undefined) {
  if (!v) return { fill: '#262626', stroke: '#2f2f2f' };
  const a = 0.25 + 0.75 * Math.min(1, v);
  return { fill: `rgba(200,255,46,${a.toFixed(2)})`, stroke: `rgba(200,255,46,${Math.min(1, a + 0.2).toFixed(2)})` };
}

export function BodyMap({
  values,
  view = 'both',
  onSelect,
  selected,
}: {
  values: Partial<Record<MuscleGroup, number>>;
  view?: 'front' | 'back' | 'both';
  onSelect?: (g: MuscleGroup) => void;
  selected?: MuscleGroup[];
}) {
  const render = (regions: Region[], label: string) => (
    <svg viewBox="30 4 140 352" className="h-full w-auto" role={onSelect ? 'group' : 'img'} aria-label={`${label} body map`}>
      {BASE}
      {regions.map((r, i) => {
        const v = selected ? (selected.includes(r.group) ? 1 : 0) : values[r.group];
        const f = fillFor(v);
        return (
          <path
            key={i}
            d={r.d}
            fill={f.fill}
            stroke={f.stroke}
            strokeWidth="1"
            strokeLinejoin="round"
            onClick={onSelect ? () => onSelect(r.group) : undefined}
            className={onSelect ? 'cursor-pointer transition-[fill] duration-300' : 'transition-[fill] duration-700'}
          >
            <title>{GROUP_LABEL[r.group]}</title>
          </path>
        );
      })}
    </svg>
  );
  return (
    <div className="flex h-full items-end justify-center gap-2">
      {(view === 'front' || view === 'both') && render(FRONT, 'Front')}
      {(view === 'back' || view === 'both') && render(BACK, 'Back')}
    </div>
  );
}
