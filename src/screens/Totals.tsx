import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import { useProgramme } from '@/hooks/useData';
import { plannedStreak, rollingConsistency, totals } from '@/services/stats';
import { PageHeader } from '@/components/ui';

export default function Totals() {
  const programme = useProgramme();
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? [];
  const t = totals(sessions);
  const streak = plannedStreak(programme, sessions).count;
  const cons = rollingConsistency(programme, sessions, 28);
  const rows: [string, string][] = [
    ['Workouts', t.workouts.toLocaleString('en-GB')],
    ['Minutes', t.minutes.toLocaleString('en-GB')],
    ['Sets', t.sets.toLocaleString('en-GB')],
    ['Reps', t.reps.toLocaleString('en-GB')],
    ['Plan kept, last 4 weeks', cons.planned ? `${Math.round(cons.pct * 100)}%` : 'No data yet'],
  ];
  return (
    <div>
      <PageHeader back title="Streak and totals" />
      <div className="px-5 tab:px-0">
        <section className="py-10 text-center">
          <div className="font-display num text-[88px] leading-none">{streak}</div>
          <p className="mt-2 text-[17px] text-mute">planned {streak === 1 ? 'session' : 'sessions'} in a row</p>
        </section>
        <dl className="card rows">
          {rows.map(([k, v]) => (
            <div key={k} className="flex min-h-[54px] items-center justify-between gap-4 px-5 text-[17px]">
              <dt>{k}</dt>
              <dd className="num text-mute">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
