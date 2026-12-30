import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronDown, ChevronLeft, Info, MoreHorizontal, Pause, Play, SkipForward, Undo2 } from 'lucide-react';
import { db } from '@/db/db';
import { EXERCISE_MAP, formatTarget } from '@/data/exercises';
import type { Exercise, SetLog } from '@/domain/types';
import { usePrefs } from '@/hooks/useData';
import { formatClock, formatDuration } from '@/lib/date';
import { buzz, sounds, speak, unlockAudio } from '@/lib/feedback';
import { discardSession, finishSession, logSet, markSkipped, undoLastSet, type SessionPlan } from '@/services/sessionService';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { Button, IconButton, Segmented, Sheet, Stepper, Toggle, cx, inputCls } from '@/components/ui';
import { useToast } from '@/components/Toast';

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

type Step =
  | { kind: 'warm' | 'cool'; exerciseId: string; seconds: number; note?: string; n: number; of: number }
  | { kind: 'set'; exerciseId: string; order: number; set: number; sets: number; target: [number, number]; rest: number; tempo?: string; note?: string }
  | { kind: 'interval'; exerciseId: string; order: number; round: number; rounds: number; seconds: number; rest: number };

function buildSteps(plan: SessionPlan): Step[] {
  const steps: Step[] = [];
  plan.warmup.forEach((w, i) => steps.push({ kind: 'warm', exerciseId: w.exerciseId, seconds: w.seconds, note: w.note, n: i + 1, of: plan.warmup.length }));
  if (plan.intervals) {
    for (let r = 1; r <= plan.intervals.rounds; r++)
      plan.items.forEach((it, i) => steps.push({ kind: 'interval', exerciseId: it.exerciseId, order: i, round: r, rounds: plan.intervals!.rounds, seconds: plan.intervals!.work, rest: plan.intervals!.rest }));
  } else {
    plan.items.forEach((it, i) => {
      for (let s = 1; s <= it.sets; s++) steps.push({ kind: 'set', exerciseId: it.exerciseId, order: i, set: s, sets: it.sets, target: it.target, rest: it.rest, tempo: it.tempo, note: it.note });
    });
  }
  plan.cooldown.forEach((w, i) => steps.push({ kind: 'cool', exerciseId: w.exerciseId, seconds: w.seconds, note: w.note, n: i + 1, of: plan.cooldown.length }));
  return steps;
}

const isTimed = (s: Step, e?: Exercise) => s.kind !== 'set' || e?.measure === 'time';
const stepSeconds = (s: Step) => (s.kind === 'set' ? s.target[1] : s.seconds);

// ---------------------------------------------------------------------------
// Persisted player state — timers are absolute timestamps, so sleep/backgrounding is safe
// ---------------------------------------------------------------------------

interface PState {
  idx: number;
  phase: 'ready' | 'work' | 'rest' | 'done';
  endsAt: number | null;
  remaining: number | null; // ms, when paused
  paused: boolean;
  activeMs: number;
  lastTick: number;
  timedDone: number;
  restFor: number; // seconds of the current rest (for the ring)
  workStartedAt: number | null;
}

const initial = (): PState => ({ idx: 0, phase: 'ready', endsAt: null, remaining: null, paused: false, activeMs: 0, lastTick: Date.now(), timedDone: 0, restFor: 0, workStartedAt: null });

export function Player() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const prefs = usePrefs();
  const session = useLiveQuery(() => db.sessions.get(id), [id]);
  const logs = useLiveQuery(() => db.exerciseLogs.where('sessionId').equals(id).toArray(), [id]) ?? [];
  const plan: SessionPlan | null = useMemo(() => (session?.plan ? JSON.parse(session.plan) : null), [session?.plan]);
  const steps = useMemo(() => (plan ? buildSteps(plan) : []), [plan]);
  const [st, setSt] = useState<PState | null>(null);
  const [now, setNow] = useState(Date.now());
  const [logOpen, setLogOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const lastBeep = useRef<number>(-1);
  const announced = useRef<string>('');

  // ---- load / guard ----
  useEffect(() => {
    if (session === undefined || st) return;
    if (!session) {
      nav('/', { replace: true });
      return;
    }
    if (session.status !== 'in-progress') {
      nav(session.summary ? `/complete/${id}` : '/', { replace: true });
      return;
    }
    const restored: PState = session.resume ? { ...initial(), ...JSON.parse(session.resume) } : initial();
    // time away from the app (e.g. phone locked) is counted, capped at 10 minutes
    // (lastTick 0 means the player was left on purpose, which pauses the workout)
    const away = restored.lastTick === 0 ? 0 : Math.min(Date.now() - restored.lastTick, 10 * 60 * 1000);
    setSt({ ...restored, activeMs: restored.activeMs + (restored.paused ? 0 : Math.max(0, away)), lastTick: Date.now() });
  }, [session, st, nav, id]);

  // ---- persist (debounced) ----
  useEffect(() => {
    if (!st) return;
    const t = setTimeout(() => void db.sessions.update(id, { resume: JSON.stringify(st) }), 300);
    return () => clearTimeout(t);
  }, [st, id]);

  // ---- clock ----
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // ---- wake lock ----
  useEffect(() => {
    if (!prefs.keepAwake || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const req = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
      } catch {
        /* denied or unsupported */
      }
    };
    void req();
    const onVis = () => document.visibilityState === 'visible' && void req();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release().catch(() => {});
    };
  }, [prefs.keepAwake]);

  // ---- leaving keeps the workout: pause it and save, however the screen is left (button, tab or back swipe) ----
  const latest = useRef<PState | null>(null);
  latest.current = st;
  useEffect(
    () => () => {
      const s = latest.current;
      if (!s) return;
      const running = !s.paused && s.endsAt !== null;
      const saved: PState = { ...s, paused: s.paused || running, remaining: running ? Math.max(0, s.endsAt! - Date.now()) : s.remaining, lastTick: 0 };
      void db.sessions.where('id').equals(id).and((x) => x.status === 'in-progress').modify({ resume: JSON.stringify(saved) });
    },
    [id],
  );

  const step = st ? steps[st.idx] : undefined;
  const ex = step ? EXERCISE_MAP[step.exerciseId] : undefined;
  const nextStep = st ? steps[st.idx + 1] : undefined;
  const nextEx = nextStep ? EXERCISE_MAP[nextStep.exerciseId] : undefined;
  const remainingMs = st ? (st.paused ? (st.remaining ?? 0) : st.endsAt ? Math.max(0, st.endsAt - now) : 0) : 0;

  const goTo = useCallback(
    (idx: number, s: PState, auto = false): PState => {
      if (idx >= steps.length) return { ...s, idx: steps.length - 1, phase: 'done', endsAt: null, remaining: null };
      const target = steps[idx];
      // warm-up/cool-down and interval work flow automatically once the session is running
      if (auto && (target.kind === 'warm' || target.kind === 'cool' || target.kind === 'interval')) {
        return { ...s, idx, phase: 'work', endsAt: Date.now() + stepSeconds(target) * 1000, remaining: null, workStartedAt: Date.now() };
      }
      return { ...s, idx, phase: 'ready', endsAt: null, remaining: null, workStartedAt: null };
    },
    [steps],
  );

  // ---- tick: active time + timer transitions ----
  useEffect(() => {
    if (!st || !step) return;
    let next: PState = st;
    if (!st.paused) {
      const dt = Math.min(now - st.lastTick, 10 * 60 * 1000);
      next = { ...next, activeMs: next.activeMs + Math.max(0, dt), lastTick: now };
    } else next = { ...next, lastTick: now };

    // countdown beeps for the last 3 seconds
    if (!st.paused && st.endsAt && (st.phase === 'work' || st.phase === 'rest')) {
      const secLeft = Math.ceil((st.endsAt - now) / 1000);
      if (secLeft <= 3 && secLeft > 0 && secLeft !== lastBeep.current) {
        lastBeep.current = secLeft;
        if (prefs.sound) sounds.tick();
      }
    }

    if (!st.paused && st.endsAt && now >= st.endsAt) {
      lastBeep.current = -1;
      if (st.phase === 'rest') {
        if (prefs.sound) sounds.go();
        if (prefs.haptics) buzz([60, 40, 60]);
        next = goTo(st.idx + 1, next, true);
      } else if (st.phase === 'work') {
        if (prefs.sound) sounds.done();
        if (prefs.haptics) buzz(120);
        if (step.kind === 'warm' || step.kind === 'cool') {
          next = goTo(st.idx + 1, { ...next, timedDone: next.timedDone + 1 }, true);
        } else if (step.kind === 'interval') {
          void logSet(id, step.exerciseId, step.order, step.rounds, { value: step.seconds, target: [step.seconds, step.seconds], rpe: 3, goodForm: true, at: Date.now() });
          const last = st.idx + 1 >= steps.length || steps[st.idx + 1].kind !== 'interval';
          next = last || step.rest <= 0 ? goTo(st.idx + 1, next, true) : { ...next, phase: 'rest', endsAt: Date.now() + step.rest * 1000, restFor: step.rest, remaining: null };
        } else {
          // timed set finished: open the log sheet with the target time
          next = { ...next, phase: 'ready', endsAt: null };
          setLogOpen(true);
        }
      }
    }
    if (next !== st) setSt(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  // ---- open the finish sheet once everything is done ----
  useEffect(() => {
    if (st?.phase === 'done') setFinishOpen(true);
  }, [st?.phase]);

  // ---- announce new exercise ----
  useEffect(() => {
    if (!ex || !st) return;
    const key = `${st.idx}`;
    if (announced.current === key) return;
    announced.current = key;
    if (prefs.voice && (step?.kind !== 'set' || step.set === 1)) speak(ex.name);
  }, [ex, st, step, prefs.voice]);

  if (!session || !plan || !st || !step || !ex) {
    return <div className="flex h-(--app-h) items-center justify-center bg-ink text-mute">Loading workout…</div>;
  }

  const timed = isTimed(step, ex);
  const logFor = (order: number, exerciseId: string) => logs.find((l) => l.order === order && l.exerciseId === exerciseId);
  const setsDone = step.kind === 'set' ? (logFor(step.order, step.exerciseId)?.sets.length ?? 0) : 0;
  const completedSetsTotal = logs.reduce((a, l) => a + l.sets.length, 0);
  const progressPct = (st.idx + (st.phase === 'rest' ? 1 : 0)) / steps.length;
  const sectionLabel =
    step.kind === 'set' ? `Set ${step.set} of ${step.sets}` : step.kind === 'interval' ? `Round ${step.round} of ${step.rounds}` : step.kind === 'warm' ? 'Warm-up' : 'Cool-down';

  const startWork = () => {
    unlockAudio();
    if (prefs.sound) sounds.go();
    setSt({ ...st, phase: 'work', paused: false, endsAt: Date.now() + stepSeconds(step) * 1000, remaining: null, workStartedAt: Date.now() });
  };

  const togglePause = () => {
    if (st.paused) {
      const rem = st.remaining;
      setSt({ ...st, paused: false, endsAt: rem !== null && (st.phase === 'work' || st.phase === 'rest') ? Date.now() + rem : st.endsAt, remaining: null, lastTick: Date.now() });
    } else {
      setSt({ ...st, paused: true, remaining: st.endsAt ? Math.max(0, st.endsAt - Date.now()) : null });
    }
  };

  const saveSet = async (log: SetLog) => {
    if (step.kind !== 'set') return;
    setLogOpen(false);
    await logSet(id, step.exerciseId, step.order, step.sets, log);
    if (prefs.haptics) buzz(40);
    const isLast = st.idx + 1 >= steps.length;
    if (isLast) {
      setSt({ ...st, phase: 'done' });
      setFinishOpen(true);
      return;
    }
    const nextIsSameEx = steps[st.idx + 1]?.kind === 'set' && (steps[st.idx + 1] as { order: number }).order === step.order;
    const rest = nextIsSameEx ? step.rest : Math.max(30, Math.min(step.rest, 90));
    setSt({ ...st, idx: st.idx, phase: 'rest', endsAt: Date.now() + rest * 1000, restFor: rest, remaining: null, paused: false });
  };

  const skip = async () => {
    if (st.phase === 'rest') {
      setSt(goTo(st.idx + 1, st, true));
      return;
    }
    if (step.kind === 'warm' || step.kind === 'cool') {
      setSt(goTo(st.idx + 1, st, st.phase === 'work'));
      return;
    }
    if (step.kind === 'set' && setsDone === 0 && step.set === step.sets) await markSkipped(id, step.exerciseId, step.order, step.sets);
    setSt(goTo(st.idx + 1, st));
  };

  const skipExercise = async () => {
    if (step.kind !== 'set' && step.kind !== 'interval') return skip();
    await markSkipped(id, step.exerciseId, step.order, step.kind === 'set' ? step.sets : step.rounds);
    let j = st.idx + 1;
    while (j < steps.length && steps[j].exerciseId === step.exerciseId && (steps[j] as { order?: number }).order === step.order) j++;
    setSt(goTo(j, st));
    setMenuOpen(false);
  };

  const prev = () => {
    if (st.phase === 'rest') {
      setSt({ ...st, phase: 'ready', endsAt: null, remaining: null });
      return;
    }
    if (st.idx > 0) setSt(goTo(st.idx - 1, st));
  };

  const finish = async (rpe?: number, notes?: string) => {
    setBusy(true);
    try {
      await db.sessions.update(id, { resume: JSON.stringify(st) });
      await finishSession(id, { activeMs: st.activeMs, timedDone: st.timedDone, timedTotal: steps.filter((s) => s.kind !== 'set').length, rpe, notes });
      nav(`/complete/${id}`, { replace: true });
    } catch (e) {
      toast(`Could not finish: ${(e as Error).message}`, 'danger');
      setBusy(false);
    }
  };

  const bigValue = (() => {
    if (st.phase === 'rest') return formatClock(remainingMs / 1000);
    if (timed) return st.phase === 'work' || st.paused ? formatClock(remainingMs / 1000) : formatClock(stepSeconds(step));
    return step.kind === 'set' ? (step.target[0] === step.target[1] ? String(step.target[0]) : `${step.target[0]}–${step.target[1]}`) : '';
  })();
  const bigUnit = st.phase === 'rest' ? 'Rest' : timed ? (step.kind === 'set' ? `Hold, target ${formatTarget(ex, step.target)}` : 'Time') : `Reps${ex.perSide ? ' / side' : ''}`;

  return (
    <div className="relative flex h-(--app-h) flex-col overflow-hidden bg-ink">
      {/* segmented progress */}
      <div className="pt-safe px-4">
        <div className="flex gap-1 pt-2" role="progressbar" aria-label="Workout progress" aria-valuenow={Math.round(progressPct * 100)} aria-valuemin={0} aria-valuemax={100}>
          {(['warm', 'main', 'cool'] as const).map((sec) => {
            const idxs = steps.map((s, i) => [s, i] as const).filter(([s]) => (sec === 'main' ? s.kind === 'set' || s.kind === 'interval' : s.kind === sec));
            if (!idxs.length) return null;
            const done = idxs.filter(([, i]) => i < st.idx || (i === st.idx && st.phase === 'rest')).length;
            return (
              <div key={sec} className="h-1 overflow-hidden rounded-full bg-ash-3" style={{ flex: sec === 'main' ? 3 : 1 }}>
                <div className="h-full rounded-full bg-blood transition-[width] duration-500" style={{ width: `${(done / idxs.length) * 100}%` }} />
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <IconButton label="Leave and keep workout paused" onClick={() => nav('/', { replace: true })}>
            <ChevronDown size={24} />
          </IconButton>
          <div className="min-w-0 text-center">
            <div className="num text-[17px] font-semibold">{formatDuration(st.activeMs)}</div>
          </div>
          <IconButton label="More options" onClick={() => setMenuOpen(true)}>
            <MoreHorizontal size={22} />
          </IconButton>
        </div>
      </div>

      {plan.readinessAdjusted && st.idx === 0 && st.phase === 'ready' && (
        <div className="mx-4 mt-3 rounded-xl border border-warn/30 bg-warn/[0.06] px-3 py-2 text-[13px] text-warn">Recovery-adjusted: one set fewer per exercise today.</div>
      )}

      <div className="flex min-h-0 flex-1 flex-col short:flex-row short:items-stretch two:mx-auto two:w-full two:max-w-6xl two:flex-row two:items-center">
      {/* demonstration */}
      <button onClick={() => setHowOpen(true)} className="relative mx-4 mt-3 min-h-0 flex-1 short:mb-[max(env(safe-area-inset-bottom),12px)] two:h-[70%] two:flex-none two:basis-1/2 overflow-hidden rounded-[28px] bg-coal" aria-label={`How to perform ${ex.name}`}>
        <div className="absolute inset-x-6 bottom-4 top-6">
          <ExerciseFigure exercise={ex} playing={!st.paused} />
        </div>
        <div className="absolute left-4 top-4 flex items-center gap-2">
          <span className="rounded-full bg-black/50 px-3 py-1.5 text-[14px] font-medium text-bone">{sectionLabel}</span>
        </div>
        <span className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-mute backdrop-blur">
          <Info size={16} />
        </span>
      </button>

      <div className="short:flex short:min-h-0 short:flex-1 short:flex-col short:justify-end short:overflow-y-auto two:flex-1">
      {/* readout */}
      <div className="px-5 pt-4 short:pt-1">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className={cx('font-display num leading-[0.82]', 'text-bone', bigValue.length > 5 ? 'text-[60px] short:text-[44px]' : 'text-[80px] short:text-[48px]')} aria-live="polite">
              {bigValue}
            </div>
            <div className="eyebrow mt-2">{bigUnit}</div>
          </div>
        </div>
        <h1 className="font-display mt-4 line-clamp-2 short:mt-2 text-[24px]">{st.phase === 'rest' ? `Next: ${nextEx?.name ?? 'Finish'}` : ex.name}</h1>
        <p className="mt-1 line-clamp-2 min-h-[2.6em] short:line-clamp-1 short:min-h-0 text-[16px] leading-snug text-mute">
          {st.phase === 'rest'
            ? nextStep?.kind === 'set'
              ? `Set ${nextStep.set} of ${nextStep.sets} · ${formatTarget(nextEx!, nextStep.target)}`
              : nextEx?.summary
            : (('note' in step && step.note) || ex.steps[0]?.d) ?? ex.summary}
        </p>
      </div>

      {/* controls */}
      <div className="px-5 pb-safe pt-3">
        {st.phase === 'rest' ? (
          <div className="mb-3 flex items-center gap-2">
            <Button variant="ghost" size="sm" className="h-11 flex-1" onClick={() => setSt({ ...st, endsAt: st.paused ? st.endsAt : (st.endsAt ?? Date.now()) - 15000, remaining: st.paused && st.remaining !== null ? Math.max(0, st.remaining - 15000) : st.remaining })}>
              −15s
            </Button>
            <Button variant="ghost" size="sm" className="h-11 flex-1" onClick={() => setSt({ ...st, endsAt: st.paused ? st.endsAt : (st.endsAt ?? Date.now()) + 15000, remaining: st.paused && st.remaining !== null ? st.remaining + 15000 : st.remaining })}>
              +15s
            </Button>
          </div>
        ) : null}
        <div className="flex items-center gap-2">
          <IconButton label="Previous" onClick={prev} disabled={st.idx === 0 && st.phase !== 'rest'} className="h-14 w-14">
            <ChevronLeft size={22} />
          </IconButton>
          <IconButton label={st.paused ? 'Resume' : 'Pause'} onClick={togglePause} className="h-14 w-14">
            {st.paused ? <Play size={20} fill="currentColor" /> : <Pause size={20} fill="currentColor" />}
          </IconButton>
          <div className="flex-1">
            {st.phase === 'rest' ? (
              <Button size="lg" block onClick={skip}>
                Skip rest
              </Button>
            ) : st.phase === 'done' ? (
              <Button size="lg" block onClick={() => setFinishOpen(true)}>
                Finish workout
              </Button>
            ) : timed && st.phase !== 'work' ? (
              <Button size="lg" block onClick={startWork}>
                {step.kind === 'set' ? 'Start hold' : 'Start'}
              </Button>
            ) : timed && st.phase === 'work' ? (
              <Button
                size="lg"
                variant="secondary"
                block
                onClick={() => {
                  if (step.kind === 'set') {
                    setSt({ ...st, phase: 'ready', endsAt: null, paused: false });
                    setLogOpen(true);
                  } else skip();
                }}
              >
                {step.kind === 'set' ? 'Stop & log' : 'Next'}
              </Button>
            ) : (
              <Button size="lg" block onClick={() => setLogOpen(true)}>
                Complete set
              </Button>
            )}
          </div>
          <IconButton label="Skip" onClick={skip} className="h-14 w-14">
            <SkipForward size={20} />
          </IconButton>
        </div>
      </div>

      </div>
      </div>

      {/* rest overlay ring */}
      {st.phase === 'rest' && (
        <div className="pointer-events-none absolute inset-x-0 top-[22%] flex justify-center">
          <div className="sr-only" aria-live="assertive">
            Rest {Math.ceil(remainingMs / 1000)} seconds
          </div>
        </div>
      )}

      {/* sheets */}
      {logOpen && step.kind === 'set' && (
        <LogSetSheet
          open
          exercise={ex}
          target={step.target}
          defaultValue={(() => {
            if (timed && st.workStartedAt) {
              const held = Math.round((Date.now() - st.workStartedAt) / 1000);
              return Math.min(held, step.target[1]) || step.target[0];
            }
            const prevSet = logFor(step.order, step.exerciseId)?.sets.at(-1);
            return prevSet?.value ?? step.target[1];
          })()}
          onClose={() => setLogOpen(false)}
          onSave={saveSet}
        />
      )}

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Workout options">
        <div className="flex flex-col gap-2">
          <Button variant="ghost" block onClick={() => { setHowOpen(true); setMenuOpen(false); }} icon={<Info size={16} />}>
            How to perform {ex.name}
          </Button>
          {(step.kind === 'set' || step.kind === 'interval') && (
            <Button variant="ghost" block onClick={skipExercise} icon={<SkipForward size={16} />}>
              Skip this exercise
            </Button>
          )}
          {step.kind === 'set' && setsDone > 0 && (
            <Button
              variant="ghost"
              block
              icon={<Undo2 size={16} />}
              onClick={async () => {
                await undoLastSet(id, step.exerciseId, step.order);
                toast('Last set removed.');
                setMenuOpen(false);
              }}
            >
              Undo last logged set
            </Button>
          )}
          <Button variant="outline" block onClick={() => { setMenuOpen(false); setFinishOpen(true); }}>
            End workout
          </Button>
        </div>
      </Sheet>

      <Sheet open={howOpen} onClose={() => setHowOpen(false)} title={ex.name}>
        <ol className="space-y-3">
          {ex.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ash-2 text-[13px] text-accent">{i + 1}</span>
              <div>
                <div className="text-[14px] font-semibold">{s.t}</div>
                <div className="text-[14px] leading-relaxed text-mute">{s.d}</div>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-5 rounded-2xl bg-ash p-4 text-[13px] leading-relaxed">
          <div className="eyebrow mb-1">Breathing</div>
          {ex.breathing}
        </div>
        {ex.mistakes.length > 0 && (
          <div className="mt-3 rounded-2xl bg-ash p-4 text-[13px] leading-relaxed">
            <div className="eyebrow mb-1">Avoid</div>
            <ul className="list-disc space-y-1 pl-4 text-mute">
              {ex.mistakes.slice(0, 4).map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-4 text-[13px] leading-relaxed text-dim">Stop immediately if you feel sharp pain, chest pain, dizziness or unusual breathlessness.</p>
      </Sheet>

      <FinishSheet
        open={finishOpen}
        onClose={() => setFinishOpen(false)}
        completed={completedSetsTotal}
        planned={session.plannedSets}
        mobility={session.kind === 'mobility'}
        timedDone={st.timedDone}
        busy={busy}
        onFinish={finish}
        onDiscard={async () => {
          await discardSession(id);
          toast('Workout discarded. No XP awarded.');
          nav('/', { replace: true });
        }}
      />
    </div>
  );
}

function LogSetSheet({ open, exercise, target, defaultValue, onClose, onSave }: { open: boolean; exercise: Exercise; target: [number, number]; defaultValue: number; onClose: () => void; onSave: (l: SetLog) => void }) {
  const [value, setValue] = useState(defaultValue);
  const [rpe, setRpe] = useState(3);
  const [form, setForm] = useState(true);
  const [note, setNote] = useState('');
  const time = exercise.measure === 'time';
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Log set"
      footer={
        <Button size="lg" block onClick={() => onSave({ value, target, rpe, goodForm: form, note: note.trim() || undefined, at: Date.now() })} disabled={value <= 0}>
          Save set
        </Button>
      }
    >
      <div className="text-center text-[13px] text-mute">
        {exercise.name} · target {formatTarget(exercise, target)}
      </div>
      <div className="mt-4">
        <Stepper label={time ? 'Seconds held' : `Reps completed${exercise.perSide ? ' per side' : ''}`} value={value} onChange={setValue} min={0} max={time ? 900 : 200} step={time ? 5 : 1} unit={time ? 'seconds' : exercise.perSide ? 'reps / side' : 'reps'} />
      </div>
      <div className="mt-6">
        <div className="eyebrow mb-2">How hard was it?</div>
        <Segmented
          label="Difficulty rating"
          value={rpe}
          onChange={setRpe}
          options={[
            { value: 1, label: '1' },
            { value: 2, label: '2' },
            { value: 3, label: '3' },
            { value: 4, label: '4' },
            { value: 5, label: '5' },
          ]}
        />
        <div className="mt-1.5 flex justify-between text-[13px] text-dim">
          <span>Very easy</span>
          <span>{['', 'Very easy', 'Comfortable', 'Challenging', 'Very hard', 'Max effort'][rpe]}</span>
          <span>Max</span>
        </div>
      </div>
      <Toggle checked={form} onChange={setForm} label="Maintained proper form" description="Be honest — progression only counts clean reps." />
      <input className={cx(inputCls, 'mt-1')} placeholder="Notes (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
    </Sheet>
  );
}

function FinishSheet({ open, onClose, completed, planned, mobility, timedDone, busy, onFinish, onDiscard }: { open: boolean; onClose: () => void; completed: number; planned: number; mobility: boolean; timedDone: number; busy: boolean; onFinish: (rpe?: number, notes?: string) => void; onDiscard: () => void }) {
  const [rpe, setRpe] = useState(3);
  const [notes, setNotes] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const enough = mobility ? timedDone >= 3 : completed >= Math.max(1, Math.ceil(0.6 * planned));
  return (
    <Sheet open={open} onClose={onClose} title="Finish workout">
      <div className="grid grid-cols-2 gap-3">
        <div className="card-ash p-4">
          <div className="font-display num text-[28px]">{mobility ? timedDone : completed}</div>
          <div className="text-[13px] text-mute">{mobility ? 'Movements completed' : `of ${planned} sets logged`}</div>
        </div>
        <div className="card-ash p-4">
          <div className={cx('font-display text-[18px]', enough ? 'text-accent' : 'text-warn')}>{enough ? 'Complete' : 'Partial'}</div>
          <div className="text-[13px] text-mute">{enough ? 'Counts as a completed workout' : 'Under 60% — logged as partial'}</div>
        </div>
      </div>
      <div className="mt-5">
        <div className="eyebrow mb-2">Overall session effort</div>
        <Segmented label="Session effort" value={rpe} onChange={setRpe} options={[1, 2, 3, 4, 5].map((v) => ({ value: v, label: String(v) }))} />
      </div>
      <textarea className={cx(inputCls, 'mt-4 h-20 py-3')} placeholder="Session notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <div className="mt-5 flex flex-col gap-2">
        <Button size="lg" block disabled={busy} onClick={() => onFinish(rpe, notes.trim() || undefined)}>
          {busy ? 'Saving…' : 'Finish & save'}
        </Button>
        <Button variant="ghost" block onClick={onClose}>
          Keep going
        </Button>
        {!confirmDiscard ? (
          <button className="h-10 text-[13px] text-danger" onClick={() => setConfirmDiscard(true)}>
            Discard workout
          </button>
        ) : (
          <Button variant="danger" block onClick={onDiscard}>
            Confirm discard — delete this session’s logs
          </Button>
        )}
      </div>
    </Sheet>
  );
}
