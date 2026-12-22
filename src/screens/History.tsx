import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, History as HistoryIcon } from 'lucide-react';
import { db } from '@/db/db';
import { formatDay, formatDuration } from '@/lib/date';
import { Empty, PageHeader, Tag } from '@/components/ui';

export default function History() {
  const sessions = useLiveQuery(() => db.sessions.orderBy('startedAt').reverse().toArray(), []) ?? [];
  const list = sessions.filter((s) => s.status !== 'in-progress');
  const months = [...new Set(list.map((s) => s.date.slice(0, 7)))];
  return (
    <div>
      <PageHeader back eyebrow="Progress" title="Workout history" />
      <div className="px-5 lg:px-0">
        {!list.length && (
          <div className="mt-6">
            <Empty icon={<HistoryIcon size={28} />} title="No workouts yet" body="Completed and partial sessions appear here with every set you logged." />
          </div>
        )}
        {months.map((m) => (
          <section key={m} className="mt-8">
            <h2 className="eyebrow mb-3 px-1">{new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
            <div className="card divide-y divide-line overflow-hidden">
              {list
                .filter((s) => s.date.startsWith(m))
                .map((s) => (
                  <Link key={s.id} to={`/progress/history/${s.id}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-ash">
                    <div className="w-11 shrink-0 text-center">
                      <div className="font-display num text-[20px]">{formatDay(s.date, { day: 'numeric' })}</div>
                      <div className="text-[10px] uppercase text-dim">{formatDay(s.date, { weekday: 'short' })}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-medium">{s.templateName}</div>
                      <div className="text-[12px] text-mute">
                        {formatDuration(s.activeMs)} · {s.completedSets} sets · {s.totalReps} reps
                      </div>
                    </div>
                    {s.status === 'completed' ? s.prs.length ? <Tag tone="gold">PR</Tag> : null : <Tag tone={s.status === 'partial' ? 'warn' : 'default'}>{s.status}</Tag>}
                    <ChevronRight size={16} className="text-dim" />
                  </Link>
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
