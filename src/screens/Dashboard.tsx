import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, ChevronRight } from 'lucide-react';
import { db } from '@/db/db';
import { QUOTES_I, QUOTES_II, daySeed, pick } from '@/data/quotes';
import { useProgramme, useTemplates, useXp } from '@/hooks/useData';
import { addDays, dayKey, startOfWeek, weekdayIndex, WEEKDAYS, WEEKDAYS_SHORT } from '@/lib/date';
import { estimateMinutes } from '@/services/programmeGenerator';
import { totals } from '@/services/stats';
import { RANKS } from '@/rank/rankDefinitions';
import { RankEmblem } from '@/components/RankEmblem';
import { XpBar } from '@/components/RankCard';
import { Button, PageHeader, cx } from '@/components/ui';

/** Home answers one question: what do I do now? Everything else lives a tap away. */
export function Dashboard() {
  const nav = useNavigate();
  const programme = useProgramme();
  const templates = useTemplates();
  const xp = useXp();
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const today = dayKey();
  const dow = weekdayIndex(today);
  const monday = startOfWeek(today);
  const open = sessions?.find((s) => s.status === 'in-progress');
  const openSets = useLiveQuery(async () => (open ? (await db.exerciseLogs.where('sessionId').equals(open.id).toArray()).reduce((n, l) => n + l.sets.length, 0) : 0), [open?.id]) ?? 0;

  const planned = programme ? templates.find((t) => t.id === programme.schedule[dow]) : undefined;
  const doneDays = new Set(sessions?.filter((s) => s.status === 'completed').map((s) => s.date));
  const doneToday = doneDays.has(today);
  const workouts = totals(sessions ?? []).workouts;
  const message = useMemo(() => (workouts ? pick(xp.rank >= 2 ? [...QUOTES_I, ...QUOTES_II] : QUOTES_I, daySeed(today)) : 'Your limits are temporary. Your discipline is permanent.'), [workouts, xp.rank, today]);

  if (!sessions || programme === undefined) return null;

  const hero = open
    ? { label: 'Workout paused', title: open.templateName, detail: open.kind === 'mobility' ? 'Pick up where you left off.' : `${openSets} of ${open.plannedSets} sets logged`, action: 'Resume', go: () => nav(`/play/${open.id}`) }
    : doneToday
      ? { label: 'Done for today', title: 'Recover well', detail: 'You grow between sessions.', action: null, go: () => {} }
      : planned
        ? { label: programme?.optional.includes(dow) ? 'Optional today' : 'Today’s workout', title: planned.name, detail: `${estimateMinutes(planned)} min, ${planned.items.length || planned.warmup.length} exercises`, action: 'Start', go: () => nav(`/workouts/t/${planned.id}?start=1`) }
        : { label: 'Rest day', title: 'Recover well', detail: 'Rest never breaks your streak.', action: null, go: () => {} };

  const next = RANKS[xp.rank + 1];
  return (
    <div className="relative">
      {xp.rank >= 8 && <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80" style={{ background: 'radial-gradient(70% 70% at 50% 0%, rgba(207,15,28,.3), transparent)' }} />}
      <div className="relative">
        <PageHeader title={WEEKDAYS[dow]} sub={message} />
        <div className="panes mt-7 px-5 tab:px-0">
          <section className={cx('rounded-[28px] p-6', open ? 'bg-blood' : 'bg-coal')}>
            <div className={cx('text-[15px]', open ? 'text-white' : 'text-mute')}>{hero.label}</div>
            <h2 className="font-display mt-1 text-[28px]">{hero.title}</h2>
            <p className={cx('num mt-1 text-[17px]', open ? 'text-white' : 'text-mute')}>{hero.detail}</p>
            <Button size="lg" block variant={open ? 'secondary' : hero.action ? 'primary' : 'ghost'} className="mt-7" onClick={hero.action ? hero.go : () => nav('/workouts/all')}>
              {hero.action ?? 'Train anyway'}
            </Button>
            {!open && hero.action && planned && (
              <Link to={`/workouts/t/${planned.id}`} className="-mb-2 mt-2 flex h-11 items-center justify-center text-[17px] text-accent">
                See exercises
              </Link>
            )}
          </section>

          <div>
          <ol className="mt-8 grid two:mt-2 grid-cols-7" aria-label="This week">
            {WEEKDAYS_SHORT.map((d, i) => {
              const day = addDays(monday, i);
              const done = doneDays.has(day);
              const plannedDay = !!programme?.schedule[i] && !programme.optional.includes(i);
              return (
                <li key={d} className="flex flex-col items-center gap-2">
                  <span className={cx('text-[13px]', i === dow ? 'font-semibold text-bone' : 'text-dim')}>{d.slice(0, 1)}</span>
                  <span className={cx('flex h-9 w-9 items-center justify-center rounded-full', done ? 'bg-blood' : plannedDay ? 'bg-coal' : '', i === dow && !done && 'ring-2 ring-accent')}>
                    {done ? <Check size={18} strokeWidth={3} /> : !plannedDay && <span className="h-1 w-1 rounded-full bg-line-2" />}
                  </span>
                  <span className="sr-only">{`${WEEKDAYS[i]}: ${done ? 'trained' : plannedDay ? 'planned' : 'rest'}`}</span>
                </li>
              );
            })}
          </ol>

          <Link to="/rank" className="card mt-8 flex items-center gap-4 p-4 pr-5 active:bg-ash">
            <RankEmblem rank={xp.rank} size={68} />
            <div className="min-w-0 flex-1">
              <div className="text-[17px] font-semibold">{RANKS[xp.rank].name}</div>
              <XpBar pct={xp.pct} className="mt-2.5" />
              <div className="num mt-2 text-[14px] text-mute">{next ? `${xp.toNext.toLocaleString('en-GB')} XP to ${next.name}` : 'Highest rank reached'}</div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-dim" aria-hidden />
          </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
