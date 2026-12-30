import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db } from '@/db/db';
import { GROUP_LABEL } from '@/data/exercises';
import type { MuscleGroup } from '@/domain/types';
import { useProgramme } from '@/hooks/useData';
import { addDays, dayKey, formatDay } from '@/lib/date';
import { plannedStreak, rollingConsistency, totals, volumeByGroup, weeklySeries } from '@/services/stats';
import { BodyMap } from '@/components/BodyMap';
import { NavList, PageHeader, Segmented } from '@/components/ui';

export const chartTheme = {
  grid: '#2c2c2e',
  axis: { fill: '#98989f', fontSize: 12 },
  tooltip: { contentStyle: { background: '#2c2c2e', border: 'none', borderRadius: 12, fontSize: 14, color: '#fff' }, itemStyle: { color: '#fff' }, cursor: { fill: 'rgba(255,255,255,0.06)', stroke: 'none' } },
};

type View = 'workouts' | 'minutes' | 'muscles';

/** One chart at a time; the segmented control swaps it. */
export default function ProgressHome() {
  const programme = useProgramme();
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? [];
  const [view, setView] = useState<View>('workouts');
  const today = dayKey();
  const from = addDays(today, -27);
  const logs = useLiveQuery(() => db.exerciseLogs.where('date').between(from, today, true, true).toArray(), [from, today]) ?? [];
  const series = useMemo(() => weeklySeries(sessions, 8, today).map((w) => ({ ...w, label: formatDay(w.week, { day: 'numeric', month: 'short' }) })), [sessions, today]);
  const vol = volumeByGroup(logs);
  const ranked = (Object.entries(vol) as [MuscleGroup, number][]).sort((a, b) => b[1] - a[1]);
  const most = ranked[0]?.[1] ?? 0;
  const streak = plannedStreak(programme, sessions, today).count;
  const all = totals(sessions);
  const cons = rollingConsistency(programme, sessions, 28, today);
  const empty = view === 'muscles' ? !most : !series.some((w) => w[view]);

  const headline = {
    workouts: [String(series.at(-1)?.workouts ?? 0), series.at(-1)?.workouts === 1 ? 'workout this week' : 'workouts this week'],
    minutes: [String(series.at(-1)?.minutes ?? 0), 'minutes this week'],
    muscles: [most ? GROUP_LABEL[ranked[0][0]] : 'No sets yet', most ? 'trained most in the last 4 weeks' : 'in the last 4 weeks'],
  }[view];

  return (
    <div>
      <PageHeader title="Progress" />
      <div className="panes mt-6 px-5 tab:px-0">
        <div>
        <div>
          <Segmented label="Chart" value={view} onChange={setView} options={[{ value: 'workouts', label: 'Workouts' }, { value: 'minutes', label: 'Time' }, { value: 'muscles', label: 'Muscles' }]} />
        </div>
        <section className="card mt-4 p-5">
          <div className="font-display num text-[34px]">{headline[0]}</div>
          <div className="text-[15px] text-mute">{headline[1]}</div>
          <div className="mt-5 h-[220px]">
            {empty ? (
              <p className="flex h-full items-center justify-center px-6 text-center text-[16px] leading-snug text-mute">Finish a workout and your chart starts here.</p>
            ) : view === 'muscles' ? (
              <BodyMap values={Object.fromEntries(ranked.map(([g, v]) => [g, v / most]))} />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
                  <XAxis dataKey="label" tick={chartTheme.axis} axisLine={false} tickLine={false} interval={1} />
                  <YAxis hide allowDecimals={false} />
                  <Tooltip {...chartTheme.tooltip} />
                  <Bar dataKey={view} name={view === 'workouts' ? 'Workouts' : 'Minutes'} fill="#e01927" radius={[6, 6, 6, 6]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
        </div>
        <NavList
          className="mt-6 two:mt-0"
          items={[
            { to: '/progress/totals', title: 'Streak and totals', value: streak ? `${streak} in a row` : cons.planned ? `${Math.round(cons.pct * 100)}%` : undefined },
            { to: '/progress/history', title: 'History', value: all.workouts },
            { to: '/progress/records', title: 'Personal records' },
            { to: '/progress/measurements', title: 'Measurements' },
            { to: '/progress/photos', title: 'Photos' },
          ]}
        />
      </div>
    </div>
  );
}
