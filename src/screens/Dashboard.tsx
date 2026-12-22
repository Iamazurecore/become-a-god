import { useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import gsap from 'gsap';
import { ArrowRight, BookOpen, Bot, CalendarDays, Check, Flame, History, Play, Ruler, Target, Trophy } from 'lucide-react';
import { db } from '@/db/db';
import { EXERCISE_MAP, GROUP_LABEL } from '@/data/exercises';
import { QUOTES_I, QUOTES_II, daySeed, pick } from '@/data/quotes';
import type { MuscleGroup, WorkoutTemplate } from '@/domain/types';
import { usePrefs, useProfile, useProgramme, useTemplates, useXp } from '@/hooks/useData';
import { addDays, dayKey, startOfWeek, weekdayIndex, WEEKDAYS } from '@/lib/date';
import { motionOK } from '@/lib/motion';
import { estimateMinutes } from '@/services/programmeGenerator';
import { applyVariation, dismissSuggestion } from '@/services/sessionService';
import { phaseName, plannedStreak, programmePhase, rollingConsistency, totals, volumeByGroup, weeklyConsistency } from '@/services/stats';
import { BodyMap } from '@/components/BodyMap';
import { RankCard } from '@/components/RankCard';
import { Logo } from '@/components/Logo';
import { Button, Card, ProgressBar, Ring, Section, Stat, Tag, cx } from '@/components/ui';
import { useToast } from '@/components/Toast';

const LEVEL_FROM_TEMPLATE = (t: WorkoutTemplate) => {
  const d = t.items.map((i) => EXERCISE_MAP[i.exerciseId]?.difficulty ?? 3);
  const avg = d.reduce((a, b) => a + b, 0) / Math.max(1, d.length);
  return avg < 3.5 ? 'Beginner' : avg < 6 ? 'Intermediate' : 'Advanced';
};

const WEEKLY_TARGET: Record<MuscleGroup, number> = { chest: 10, shoulders: 10, arms: 8, back: 10, abs: 8, core: 8, legs: 12, stamina: 6 };

export function Dashboard() {
  const nav = useNavigate();
  const toast = useToast();
  const prefs = usePrefs();
  const profile = useProfile();
  const programme = useProgramme();
  const templates = useTemplates();
  const xp = useXp();
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? [];
  const today = dayKey();
  const ws = startOfWeek(today);
  const weekLogs = useLiveQuery(() => db.exerciseLogs.where('date').between(ws, addDays(ws, 6), true, true).toArray(), [ws]) ?? [];
  const missions = useLiveQuery(() => db.missions.where('period').equals(today).toArray(), [today]) ?? [];
  const suggestions = useLiveQuery(() => db.progression.filter((p) => p.suggestion?.type === 'variation').toArray(), []) ?? [];
  const hero = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hero.current || !motionOK()) return;
    const tl = gsap.from(hero.current.querySelectorAll('[data-in]'), { opacity: 0, y: 16, duration: 0.8, ease: 'expo.out', stagger: 0.07 });
    return () => {
      tl.kill();
    };
  }, []);

  const tmap = useMemo(() => new Map(templates.map((t) => [t.id, t])), [templates]);
  const dow = weekdayIndex(today);
  const todayT = programme ? tmap.get(programme.schedule[dow] ?? '') : undefined;
  const optionalToday = programme?.optional.includes(dow);
  const inProgress = sessions.find((s) => s.status === 'in-progress');
  const doneToday = sessions.filter((s) => s.date === today && s.status === 'completed');
  const streak = plannedStreak(programme, sessions, today);
  const week = weeklyConsistency(programme, sessions, today);
  const rolling = rollingConsistency(programme, sessions, 28, today);
  const tot = totals(sessions);
  const phase = programmePhase(programme, today);
  const vol = volumeByGroup(weekLogs);

  const message = useMemo(() => {
    const pool = xp.rank >= 2 ? [...QUOTES_I, ...QUOTES_II] : QUOTES_I;
    if (!tot.workouts) return 'Your limits are temporary. Your discipline is permanent.';
    if (week.planned && week.completedRequired >= week.planned) return 'Weekly target complete. Recover well — you earned it.';
    if (streak.count >= 3) return `${streak.count} planned sessions in a row. Discipline builds what motivation cannot sustain.`;
    if (doneToday.length) return 'Today’s work is done. Recovery is where you grow.';
    return pick(pool, daySeed(today));
  }, [xp.rank, tot.workouts, week, streak.count, doneToday.length, today]);

  const greeting = (() => {
    const h = new Date().getHours();
    const part = h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    return profile?.name ? `${part}, ${profile.name}` : part;
  })();

  const startToday = () => {
    if (inProgress) nav(`/play/${inProgress.id}`);
    else if (todayT) nav(`/workouts/t/${todayT.id}?start=1`);
    else nav('/workouts');
  };

  return (
    <div className="px-5 lg:px-0">
      {/* A. HERO */}
      <div ref={hero} className="relative pt-safe">
        <div className="flex items-center justify-between pt-3" data-in>
          <div className="flex items-center gap-2.5">
            <Logo size={22} />
            <span className="text-[13px] text-mute">{greeting}</span>
          </div>
          <Link to="/coach" className="flex h-10 items-center gap-2 rounded-full bg-ash-2 px-4 text-[13px] font-medium hover:bg-ash-3">
            <Bot size={16} className="text-lime" /> Coach
          </Link>
        </div>
        <div className={cx('relative mt-8 overflow-hidden', xp.rank >= 8 && 'rounded-3xl')}>
          {xp.rank >= 8 && <div className="pointer-events-none absolute -inset-10 opacity-60" style={{ background: 'radial-gradient(60% 60% at 20% 30%, rgba(200,255,46,.12), transparent 70%)' }} />}
          <h1 className="font-display relative text-[clamp(44px,13vw,76px)] uppercase leading-[0.86]" data-in>
            Become
            <br />a <span className="text-lime">God</span>
          </h1>
          <div className="relative mt-4 text-[12px] font-semibold uppercase tracking-[0.3em] text-mute" data-in>
            Overcome your limits.
          </div>
          <p className="relative mt-5 max-w-md text-[16px] leading-snug text-bone/90" data-in>
            “{message}”
          </p>
        </div>
        <div className="mt-6" data-in>
          <Button size="lg" block onClick={startToday} icon={<Play size={18} fill="currentColor" />} className="glow-lime">
            {inProgress ? 'Continue workout' : doneToday.length && !todayT ? 'Train anyway' : 'Start today’s workout'}
          </Button>
        </div>
      </div>

      {/* F. RANK */}
      <div className="mt-6">
        <RankCard rank={xp.rank} total={xp.total} floor={xp.floor} next={xp.next} pct={xp.pct} cardStyle={prefs.cardStyle} />
      </div>

      {/* progression suggestions */}
      {suggestions.map((s) => {
        const from = EXERCISE_MAP[s.exerciseId];
        const to = s.suggestion?.toExerciseId ? EXERCISE_MAP[s.suggestion.toExerciseId] : undefined;
        if (!from || !to) return null;
        return (
          <div key={s.exerciseId} className="mt-3 rounded-[22px] border border-lime/30 bg-lime/[0.05] p-5">
            <div className="flex items-start gap-3">
              <Target className="mt-0.5 shrink-0 text-lime" size={20} />
              <div className="min-w-0 flex-1">
                <div className="eyebrow text-lime">Progression unlocked</div>
                <p className="mt-1 text-[15px] leading-snug">{s.suggestion?.message}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={async () => {
                      await applyVariation(from.id, to.id);
                      toast(`${to.name} added to your programme.`, 'lime');
                    }}
                  >
                    Upgrade to {to.name}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => nav(`/library/${to.id}`)}>
                    Preview
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => dismissSuggestion(from.id)}>
                    Not yet
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* B. TODAY'S WORKOUT */}
      <Section title={`Today · ${WEEKDAYS[dow]}`} action={<Link to="/workouts" className="text-[13px] text-mute hover:text-bone">Weekly plan</Link>}>
        {inProgress ? (
          <Card className="border-lime/30">
            <Tag tone="lime">In progress</Tag>
            <div className="font-display mt-3 text-[24px] uppercase">{inProgress.templateName}</div>
            <p className="mt-2 text-[14px] text-mute">You have an unfinished session. Pick up where you left off.</p>
            <Button className="mt-5" block onClick={() => nav(`/play/${inProgress.id}`)} icon={<Play size={16} fill="currentColor" />}>
              Continue previous workout
            </Button>
          </Card>
        ) : todayT ? (
          <Link to={`/workouts/t/${todayT.id}`} className="card block overflow-hidden p-0 transition active:scale-[0.995]">
            <div className="relative p-5">
              <div className="flex items-center gap-2">
                {doneToday.length ? <Tag tone="lime"><Check size={12} /> Completed</Tag> : <Tag>{optionalToday ? 'Optional' : 'Scheduled'}</Tag>}
                <Tag>{LEVEL_FROM_TEMPLATE(todayT)}</Tag>
              </div>
              <div className="font-display mt-4 text-[28px] uppercase leading-[0.95]">{todayT.name}</div>
              <div className="mt-2 text-[13px] text-mute">{todayT.focus}</div>
              <div className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
                <Stat label="Minutes" value={`~${estimateMinutes(todayT)}`} />
                <Stat label="Exercises" value={todayT.items.length || todayT.warmup.length} />
                <Stat label="Muscle groups" value={todayT.groups.length} />
              </div>
              <ul className="mt-5 space-y-2.5">
                {(todayT.items.length ? todayT.items.map((i) => i.exerciseId) : todayT.warmup.map((w) => w.exerciseId)).slice(0, 6).map((id, i) => (
                  <li key={i} className="flex items-center gap-3 text-[14px]">
                    <span className="num w-5 text-[12px] text-dim">{String(i + 1).padStart(2, '0')}</span>
                    <span className="truncate">{EXERCISE_MAP[id]?.name}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {todayT.groups.map((g) => (
                  <span key={g} className="rounded-full bg-ash-2 px-2.5 py-1 text-[11px] text-mute">
                    {GROUP_LABEL[g]}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between bg-lime px-5 py-4 text-lime-ink">
              <span className="text-[13px] font-bold uppercase tracking-[0.12em]">{doneToday.length ? 'View or repeat' : 'Start workout'}</span>
              <ArrowRight size={18} />
            </div>
          </Link>
        ) : (
          <Card>
            <Tag>Rest day</Tag>
            <div className="font-display mt-3 text-[24px] uppercase">Recover. Grow.</div>
            <p className="mt-2 text-[14px] leading-relaxed text-mute">Muscle is built between sessions. Rest days never break your streak. A walk or light mobility is a great option.</p>
            <Button className="mt-5" variant="ghost" block onClick={() => nav('/workouts')}>
              Choose an optional session
            </Button>
          </Card>
        )}
      </Section>

      {/* missions */}
      {missions.length > 0 && (
        <Section title="Daily missions" action={<Link to="/missions" className="text-[13px] text-mute hover:text-bone">All missions</Link>}>
          <div className="card divide-y divide-line overflow-hidden">
            {missions.map((m) => (
              <div key={m.id} className="flex items-center gap-4 px-4 py-3.5">
                <Ring value={m.progress / m.goal} size={36} stroke={4}>
                  {m.done ? <Check size={14} className="text-lime" /> : null}
                </Ring>
                <div className="min-w-0 flex-1">
                  <div className={cx('text-[14px] font-medium', m.done && 'text-mute line-through decoration-lime/60')}>{m.title}</div>
                  <div className="truncate text-[12px] text-dim">{m.detail}</div>
                </div>
                <span className={cx('num text-[12px] font-semibold', m.done ? 'text-lime' : 'text-mute')}>+{m.xp} XP</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* C. DAILY FITNESS OVERVIEW */}
      <Section title="Overview">
        <div className="card grid grid-cols-2 gap-x-4 gap-y-6 p-5 sm:grid-cols-3">
          <Stat label="Workouts this week" value={`${week.allCompleted}/${week.planned || '—'}`} accent />
          <Stat
            label="Planned-session streak"
            value={
              <span className="inline-flex items-center gap-1.5">
                {streak.count}
                {streak.count > 0 && <Flame size={20} className="text-lime" />}
              </span>
            }
          />
          <Stat label="Total minutes" value={tot.minutes.toLocaleString('en-GB')} />
          <Stat label="Total reps" value={tot.reps.toLocaleString('en-GB')} />
          <Stat label="Weekly consistency" value={`${Math.round(week.pct * 100)}%`} sub={rolling.planned ? `${Math.round(rolling.pct * 100)}% over 4 weeks` : undefined} />
          <Stat label="Programme phase" value={`P${phase.phase}`} sub={`${phaseName(phase.phase)} · week ${phase.week}/${phase.weeks}`} />
        </div>
      </Section>

      {/* D. BODY TRANSFORMATION OVERVIEW */}
      <Section title="Training focus this week" action={<Link to="/progress" className="text-[13px] text-mute hover:text-bone">Details</Link>}>
        <div className="card p-5">
          <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-4">
            <div className="h-[220px]">
              <BodyMap values={Object.fromEntries(Object.entries(vol).map(([g, v]) => [g, v / WEEKLY_TARGET[g as MuscleGroup]]))} />
            </div>
            <div className="space-y-3">
              {(['chest', 'shoulders', 'arms', 'back', 'abs', 'core', 'legs'] as MuscleGroup[]).map((g) => (
                <div key={g}>
                  <div className="flex items-baseline justify-between text-[12px]">
                    <span className={cx(profile?.goals.includes(g as never) ? 'text-bone' : 'text-mute')}>{GROUP_LABEL[g]}</span>
                    <span className="num text-dim">{vol[g]} sets</span>
                  </div>
                  <ProgressBar value={vol[g] / WEEKLY_TARGET[g]} className="mt-1 h-1" label={`${GROUP_LABEL[g]} weekly sets`} />
                </div>
              ))}
            </div>
          </div>
          <p className="mt-4 text-[12px] leading-relaxed text-dim">Logged training volume (working sets) this week against a typical weekly target — not a measurement of muscle growth. Muscle change shows in your measurements and photos over months.</p>
        </div>
      </Section>

      {/* E. QUICK ACTIONS */}
      <Section title="Quick actions">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[
            { label: 'Start workout', icon: Play, onClick: startToday },
            { label: 'Browse exercises', icon: BookOpen, to: '/library' },
            ...(inProgress ? [{ label: 'Continue previous', icon: History, to: `/play/${inProgress.id}` }] : [{ label: 'Workout history', icon: History, to: '/progress/history' }]),
            { label: 'Weekly plan', icon: CalendarDays, to: '/workouts' },
            { label: 'Log measurements', icon: Ruler, to: '/progress/measurements' },
            { label: 'Personal records', icon: Trophy, to: '/progress/records' },
          ].map((a) => {
            const content = (
              <>
                <a.icon size={20} className="text-lime" />
                <span className="text-[14px] font-medium">{a.label}</span>
              </>
            );
            const cls = 'card-ash flex h-[92px] flex-col justify-between p-4 text-left transition hover:border-line-2 active:scale-[0.98]';
            return 'to' in a && a.to ? (
              <Link key={a.label} to={a.to} className={cls}>
                {content}
              </Link>
            ) : (
              <button key={a.label} onClick={'onClick' in a ? a.onClick : undefined} className={cls}>
                {content}
              </button>
            );
          })}
        </div>
      </Section>
      <div className="h-6" />
    </div>
  );
}
