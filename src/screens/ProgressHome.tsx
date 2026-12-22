import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Camera, ChevronRight, History, Ruler, Trophy } from 'lucide-react';
import { db } from '@/db/db';
import { EXERCISE_MAP, GROUP_LABEL } from '@/data/exercises';
import type { MuscleGroup } from '@/domain/types';
import { useProgramme } from '@/hooks/useData';
import { addDays, dayKey, formatDay, startOfWeek } from '@/lib/date';
import { inRange, isDone, plannedStreak, rollingConsistency, totals, volumeByGroup, weeklySeries } from '@/services/stats';
import { BodyMap } from '@/components/BodyMap';
import { Card, PageHeader, Section, Segmented, Stat } from '@/components/ui';

export const chartTheme = {
  grid: '#1f1f1f',
  axis: { fill: '#6b6b68', fontSize: 11 },
  tooltip: { contentStyle: { background: '#141414', border: '1px solid #2a2a2a', borderRadius: 12, fontSize: 12, color: '#f3f3f0' }, cursor: { fill: 'rgba(255,255,255,0.03)' } },
};

const GROUPS: MuscleGroup[] = ['chest', 'shoulders', 'arms', 'back', 'abs', 'core', 'legs', 'stamina'];

export default function ProgressHome() {
  const programme = useProgramme();
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? [];
  const [range, setRange] = useState<7 | 28>(7);
  const today = dayKey();
  const from = range === 7 ? startOfWeek(today) : addDays(today, -27);
  const logs = useLiveQuery(() => db.exerciseLogs.where('date').between(from, today, true, true).toArray(), [from, today]) ?? [];
  const records = useLiveQuery(() => db.records.orderBy('date').reverse().toArray(), []) ?? [];
  const weights = useLiveQuery(() => db.measurements.orderBy('date').toArray(), []) ?? [];

  const tot = totals(sessions);
  const week = inRange(sessions, startOfWeek(today), today).filter(isDone).length;
  const month = inRange(sessions, addDays(today, -29), today).filter(isDone).length;
  const streak = plannedStreak(programme, sessions, today);
  const cons = rollingConsistency(programme, sessions, 28, today);
  const series = useMemo(() => weeklySeries(sessions, 8, today).map((w) => ({ ...w, label: formatDay(w.week, { day: 'numeric', month: 'short' }) })), [sessions, today]);
  const vol = volumeByGroup(logs);
  const volData = GROUPS.map((g) => ({ group: GROUP_LABEL[g], sets: vol[g] }));
  const maxVol = Math.max(1, ...Object.values(vol));
  const recentPRs = sessions
    .filter((s) => s.prs.length)
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 5);
  const weightData = weights.filter((m) => m.weight).map((m) => ({ date: formatDay(m.date), weight: m.weight }));

  return (
    <div>
      <PageHeader eyebrow="Your data" title="My progress" />
      <div className="px-5 lg:px-0">
        <Card className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
          <Stat label="Total workouts" value={tot.workouts} accent />
          <Stat label="This week" value={week} />
          <Stat label="Last 30 days" value={month} />
          <Stat label="Streak (planned)" value={streak.count} />
          <Stat label="Minutes trained" value={tot.minutes.toLocaleString('en-GB')} />
          <Stat label="Sets" value={tot.sets.toLocaleString('en-GB')} />
          <Stat label="Repetitions" value={tot.reps.toLocaleString('en-GB')} />
          <Stat label="Consistency (4 wk)" value={cons.planned ? `${Math.round(cons.pct * 100)}%` : '—'} />
        </Card>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { to: '/progress/measurements', icon: Ruler, label: 'Measurements' },
            { to: '/progress/photos', icon: Camera, label: 'Photos' },
            { to: '/progress/records', icon: Trophy, label: 'Records' },
            { to: '/progress/history', icon: History, label: 'History' },
          ].map((l) => (
            <Link key={l.to} to={l.to} className="card-ash flex items-center justify-between p-4 transition hover:border-line-2">
              <span className="flex items-center gap-2.5 text-[14px] font-medium">
                <l.icon size={18} className="text-lime" />
                {l.label}
              </span>
              <ChevronRight size={16} className="text-dim" />
            </Link>
          ))}
        </div>

        <Section title="Workouts per week">
          <Card className="h-[220px] p-3 pt-5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ left: -24, right: 8 }}>
                <CartesianGrid stroke={chartTheme.grid} vertical={false} />
                <XAxis dataKey="label" tick={chartTheme.axis} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={chartTheme.axis} axisLine={false} tickLine={false} />
                <Tooltip {...chartTheme.tooltip} />
                <Bar dataKey="workouts" name="Workouts" fill="#c8ff2e" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Section>

        <Section title="Training minutes per week">
          <Card className="h-[200px] p-3 pt-5">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ left: -24, right: 8 }}>
                <CartesianGrid stroke={chartTheme.grid} vertical={false} />
                <XAxis dataKey="label" tick={chartTheme.axis} axisLine={false} tickLine={false} />
                <YAxis tick={chartTheme.axis} axisLine={false} tickLine={false} />
                <Tooltip {...chartTheme.tooltip} />
                <Line type="monotone" dataKey="minutes" name="Minutes" stroke="#f3f3f0" strokeWidth={2} dot={{ r: 3, fill: '#c8ff2e', strokeWidth: 0 }} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </Section>

        <Section title="Volume by muscle group" action={<div className="w-40"><Segmented label="Range" value={range} onChange={setRange} options={[{ value: 7, label: 'Week' }, { value: 28, label: '4 wks' }]} /></div>}>
          <Card>
            <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-center gap-4">
              <div className="h-[200px]">
                <BodyMap values={Object.fromEntries(Object.entries(vol).map(([g, v]) => [g, v / maxVol]))} />
              </div>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={volData} layout="vertical" margin={{ left: 8, right: 8 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="group" width={66} tick={chartTheme.axis} axisLine={false} tickLine={false} />
                    <Tooltip {...chartTheme.tooltip} />
                    <Bar dataKey="sets" name="Working sets" fill="#c8ff2e" radius={[0, 6, 6, 0]} maxBarSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <p className="mt-3 text-[12px] leading-relaxed text-dim">
              Working sets logged, counting 1 set for muscles that primarily drive an exercise and ½ for assisting muscles. This is training stimulus — not a measurement of muscle growth. Track real change with measurements and photos.
            </p>
          </Card>
        </Section>

        {weightData.length > 1 && (
          <Section title="Bodyweight" action={<Link to="/progress/measurements" className="text-[13px] text-mute">All measurements</Link>}>
            <Card className="h-[180px] p-3 pt-5">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightData} margin={{ left: -20, right: 8 }}>
                  <CartesianGrid stroke={chartTheme.grid} vertical={false} />
                  <XAxis dataKey="date" tick={chartTheme.axis} axisLine={false} tickLine={false} />
                  <YAxis domain={['auto', 'auto']} tick={chartTheme.axis} axisLine={false} tickLine={false} />
                  <Tooltip {...chartTheme.tooltip} />
                  <Line type="monotone" dataKey="weight" stroke="#c8ff2e" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          </Section>
        )}

        <Section title="Recent personal records" action={<Link to="/progress/records" className="text-[13px] text-mute">All records</Link>}>
          {recentPRs.length ? (
            <div className="card divide-y divide-line overflow-hidden">
              {recentPRs.flatMap((s) =>
                s.prs.map((exId) => {
                  const r = records.find((x) => x.sessionId === s.id && x.exerciseId === exId && x.recordType !== 'session-volume');
                  const e = EXERCISE_MAP[exId];
                  return (
                    <div key={s.id + exId} className="flex items-center justify-between px-4 py-3">
                      <div>
                        <div className="text-[14px] font-medium">{e?.name}</div>
                        <div className="text-[12px] text-dim">{formatDay(s.date)}</div>
                      </div>
                      <div className="font-display num text-[18px] text-gold">{r ? `${r.value}${e?.measure === 'time' ? 's' : ''}` : '—'}</div>
                    </div>
                  );
                }),
              )}
            </div>
          ) : (
            <Card className="text-[14px] text-mute">Records are set when you beat a previous best with good form. Your first session sets the baseline.</Card>
          )}
        </Section>
        <div className="h-6" />
      </div>
    </div>
  );
}
