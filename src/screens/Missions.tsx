import { useLiveQuery } from 'dexie-react-hooks';
import { Check } from 'lucide-react';
import { db } from '@/db/db';
import { dayKey, weekKey } from '@/lib/date';
import { Card, PageHeader, Ring, Section, cx } from '@/components/ui';
import type { MissionState } from '@/domain/types';

function List({ items }: { items: MissionState[] }) {
  if (!items.length) return <Card className="text-[14px] text-mute">No missions in this period.</Card>;
  return (
    <div className="card divide-y divide-line overflow-hidden">
      {items.map((m) => (
        <div key={m.id} className="flex items-center gap-4 px-4 py-4">
          <Ring value={m.progress / m.goal} size={44} stroke={4}>
            {m.done ? <Check size={16} className="text-lime" /> : <span className="num text-[11px] text-mute">{m.goal > 10 ? `${Math.round((m.progress / m.goal) * 100)}%` : `${m.progress}/${m.goal}`}</span>}
          </Ring>
          <div className="min-w-0 flex-1">
            <div className={cx('text-[15px] font-medium', m.done && 'text-mute')}>{m.title}</div>
            <div className="text-[12px] leading-snug text-dim">{m.detail}</div>
          </div>
          <span className={cx('num shrink-0 text-[13px] font-semibold', m.done ? 'text-lime' : 'text-mute')}>+{m.xp}</span>
        </div>
      ))}
    </div>
  );
}

export default function Missions() {
  const today = dayKey();
  const wk = weekKey(today);
  const daily = useLiveQuery(() => db.missions.where('period').equals(today).toArray(), [today]) ?? [];
  const weekly = useLiveQuery(() => db.missions.where('period').equals(wk).toArray(), [wk]) ?? [];
  return (
    <div>
      <PageHeader back eyebrow="Objectives" title="Missions" sub="Missions complete automatically from your normal workout logging and adapt to your programme and level. They never ask for extra volume beyond your plan." />
      <div className="px-5 lg:px-0">
        <Section title="Today">
          <List items={daily} />
        </Section>
        <Section title="This week">
          <List items={weekly} />
        </Section>
        <p className="mt-4 px-1 text-[12px] text-dim">Daily missions reset at midnight; weekly missions reset on Monday (your device’s local time).</p>
      </div>
    </div>
  );
}
