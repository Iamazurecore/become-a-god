import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Plus, Settings2, Zap, Leaf } from 'lucide-react';
import { db } from '@/db/db';
import { EXERCISE_MAP } from '@/data/exercises';
import { useProgramme, useTemplates } from '@/hooks/useData';
import { addDays, dayKey, formatDay, startOfWeek, weekdayIndex, WEEKDAYS } from '@/lib/date';
import { estimateMinutes } from '@/services/programmeGenerator';
import { phaseName, programmePhase } from '@/services/stats';
import { Button, Empty, PageHeader, Section, Tag, cx } from '@/components/ui';

export function WorkoutsHome() {
  const nav = useNavigate();
  const programme = useProgramme();
  const templates = useTemplates();
  const today = dayKey();
  const ws = startOfWeek(today);
  const sessions = useLiveQuery(() => db.sessions.where('date').between(ws, addDays(ws, 6), true, true).toArray(), [ws]) ?? [];
  const tmap = new Map(templates.map((t) => [t.id, t]));
  const phase = programmePhase(programme, today);
  const custom = templates.filter((t) => t.custom);
  const cond = templates.find((t) => t.kind === 'conditioning');
  const mob = templates.find((t) => t.kind === 'mobility');

  return (
    <div>
      <PageHeader eyebrow="Training" title="Workouts" right={<Button size="sm" variant="ghost" icon={<Plus size={16} />} onClick={() => nav('/workouts/edit/new')}>Routine</Button>} />
      <div className="px-5 lg:px-0">
        {programme && (
          <Link to="/workouts/programme" className="card mt-6 block p-5 transition hover:border-line-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="eyebrow text-lime">Active programme</div>
                <div className="font-display mt-2 text-[22px] uppercase leading-tight">{programme.name}</div>
                <div className="mt-2 text-[13px] text-mute">
                  Phase {phase.phase} · {phaseName(phase.phase)} · Week {phase.week} of {phase.weeks}
                </div>
              </div>
              <Settings2 className="shrink-0 text-dim" size={20} />
            </div>
          </Link>
        )}

        <Section title="This week">
          <div className="card divide-y divide-line overflow-hidden">
            {Array.from({ length: 7 }).map((_, i) => {
              const day = addDays(ws, i);
              const tid = programme?.schedule[i];
              const t = tid ? tmap.get(tid) : undefined;
              const done = sessions.some((s) => s.date === day && s.status === 'completed');
              const isToday = day === today;
              const optional = programme?.optional.includes(i);
              const past = day < today;
              return (
                <button key={i} onClick={() => (t ? nav(`/workouts/t/${t.id}`) : undefined)} disabled={!t} className={cx('flex w-full items-center gap-4 px-4 py-4 text-left transition', t && 'hover:bg-ash', isToday && 'bg-lime/[0.04]')}>
                  <div className={cx('flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl border', isToday ? 'border-lime text-lime' : 'border-line text-mute')}>
                    <span className="text-[10px] font-semibold uppercase">{WEEKDAYS[i].slice(0, 3)}</span>
                    <span className="num text-[15px] font-bold">{formatDay(day, { day: 'numeric' })}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={cx('truncate text-[15px] font-semibold', !t && 'text-dim')}>{t ? t.name : 'Rest day'}</div>
                    <div className="truncate text-[12px] text-mute">{t ? `${t.focus} · ~${estimateMinutes(t)} min` : 'Recovery is part of the programme'}</div>
                  </div>
                  {done ? <Tag tone="lime">Done</Tag> : optional && t ? <Tag>Optional</Tag> : past && t ? <Tag tone="warn">Missed</Tag> : t ? <ChevronRight size={18} className="text-dim" /> : null}
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="Quick sessions">
          <div className="grid grid-cols-2 gap-2">
            {cond && (
              <Link to={`/workouts/t/${cond.id}`} className="card-ash p-4 transition hover:border-line-2">
                <Zap size={20} className="text-lime" />
                <div className="mt-4 text-[14px] font-semibold">Conditioning</div>
                <div className="text-[12px] text-mute">Intervals · ~{estimateMinutes(cond)} min</div>
              </Link>
            )}
            {mob && (
              <Link to={`/workouts/t/${mob.id}`} className="card-ash p-4 transition hover:border-line-2">
                <Leaf size={20} className="text-lime" />
                <div className="mt-4 text-[14px] font-semibold">Recovery & mobility</div>
                <div className="text-[12px] text-mute">Low intensity · ~{estimateMinutes(mob)} min</div>
              </Link>
            )}
          </div>
        </Section>

        <Section title="Programme sessions">
          <div className="card divide-y divide-line overflow-hidden">
            {templates
              .filter((t) => !t.custom)
              .map((t) => (
                <Link key={t.id} to={`/workouts/t/${t.id}`} className="flex items-center gap-4 px-4 py-3.5 transition hover:bg-ash">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">{t.name}</div>
                    <div className="truncate text-[12px] text-mute">{t.items.length ? t.items.map((i) => EXERCISE_MAP[i.exerciseId]?.name).join(' · ') : t.focus}</div>
                  </div>
                  <ChevronRight size={18} className="text-dim" />
                </Link>
              ))}
          </div>
        </Section>

        <Section title="My routines" action={<button onClick={() => nav('/workouts/edit/new')} className="text-[13px] text-lime">New routine</button>}>
          {custom.length ? (
            <div className="card divide-y divide-line overflow-hidden">
              {custom.map((t) => (
                <Link key={t.id} to={`/workouts/t/${t.id}`} className="flex items-center gap-4 px-4 py-3.5 transition hover:bg-ash">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">{t.name}</div>
                    <div className="truncate text-[12px] text-mute">
                      {t.items.length} exercises · ~{estimateMinutes(t)} min
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-dim" />
                </Link>
              ))}
            </div>
          ) : (
            <Empty title="No custom routines yet" body="Build your own session from the exercise library — pick exercises, order them and set your sets, reps and rest." action={<Button size="sm" onClick={() => nav('/workouts/edit/new')}>Create a routine</Button>} />
          )}
        </Section>
        <div className="h-4" />
        <p className="px-1 text-[12px] text-dim">Today is {WEEKDAYS[weekdayIndex(today)]}.</p>
      </div>
    </div>
  );
}
