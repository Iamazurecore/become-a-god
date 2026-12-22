import { EXERCISE_MAP, defaultTarget, familyMembers } from '@/data/exercises';
import type { Exercise, ExerciseLog, ProgressionState, UserProfile } from '@/domain/types';
import { isAllowed } from './programmeGenerator';

/**
 * Double-progression engine for bodyweight training.
 *
 * Order of progression: reps/time → sets (max 4) → harder variation (suggested, user accepts).
 * Advancement needs two consecutive "clean" sessions: every planned set completed, every set
 * at or above the top of the target, good form on every set and average effort ≤ 3/5.
 * Poor or declining performance holds or reduces the target. Poor readiness never progresses.
 */

export type Outcome = 'clean' | 'ok' | 'poor';

export function sessionOutcome(log: ExerciseLog, target: [number, number]): Outcome {
  if (log.skipped || !log.sets.length) return 'poor';
  const allSets = log.sets.length >= log.plannedSets;
  const formOk = log.sets.every((s) => s.goodForm);
  const avgRpe = log.sets.reduce((a, s) => a + s.rpe, 0) / log.sets.length;
  const hitTop = log.sets.every((s) => s.value >= target[1]);
  const hitBottom = log.sets.every((s) => s.value >= target[0]);
  if (!formOk || avgRpe >= 4.6 || !allSets || !hitBottom) return 'poor';
  if (hitTop && avgRpe <= 3.2) return 'clean';
  return 'ok';
}

const sum = (l: ExerciseLog) => l.sets.reduce((a, s) => a + s.value, 0);

function nextVariation(e: Exercise, profile: UserProfile): Exercise | undefined {
  if (!e.family) {
    const h = e.harder.map((id) => EXERCISE_MAP[id]).find((x) => x && isAllowed(x, profile, true));
    return h;
  }
  return familyMembers(e.family).find((m) => (m.tier ?? 0) > (e.tier ?? 0) && isAllowed(m, profile, true));
}

function easierVariation(e: Exercise, profile: UserProfile): Exercise | undefined {
  if (!e.family) return e.easier.map((id) => EXERCISE_MAP[id]).find((x) => x && isAllowed(x, profile));
  const lower = familyMembers(e.family).filter((m) => (m.tier ?? 0) < (e.tier ?? 0) && isAllowed(m, profile));
  return lower[lower.length - 1];
}

export interface EvalInput {
  exercise: Exercise;
  state: ProgressionState;
  /** logs for this exercise, newest first; [0] is the session just completed */
  logs: ExerciseLog[];
  readinessPoor: boolean;
  profile: UserProfile;
}

export function evaluate({ exercise: e, state, logs, readinessPoor, profile }: EvalInput): ProgressionState {
  const now = Date.now();
  const [cur, prev, prev2] = logs;
  if (!cur) return state;
  const out: ProgressionState = { ...state, updatedAt: now, suggestion: undefined };
  const cap = e.measure === 'time' ? (e.seconds?.[1] ?? 60) : (e.reps?.[1] ?? 15);
  const step = e.measure === 'time' ? 5 : 1;

  if (readinessPoor) {
    out.suggestion = { type: 'hold', message: 'Recovery was low today, so targets are unchanged. Good call training smart.' };
    return out;
  }

  const o1 = sessionOutcome(cur, state.target);
  const o2 = prev ? sessionOutcome(prev, state.target) : undefined;

  // Deload: two poor sessions in a row, or a >15% drop in total output versus the last two sessions.
  const declining = prev && prev2 && sum(cur) < 0.85 * Math.min(sum(prev), sum(prev2)) && cur.sets.length >= prev.sets.length;
  if ((o1 === 'poor' && o2 === 'poor') || declining) {
    const lo = Math.max(e.measure === 'time' ? 10 : 3, state.target[0] - step * 2);
    const hi = Math.max(lo + step * 2, state.target[1] - step * 2);
    out.target = [lo, hi];
    const easier = easierVariation(e, profile);
    out.suggestion = {
      type: 'deload',
      message: `Performance dipped across recent sessions, so the target drops to ${lo}–${hi}${e.measure === 'time' ? 's' : ''}. Prioritise sleep and recovery.${easier ? ` If form keeps breaking, switch to ${easier.name}.` : ''}`,
      toExerciseId: easier?.id,
    };
    return out;
  }

  if (o1 === 'poor') {
    out.suggestion = { type: 'hold', message: 'Target held — aim for every set at full form next time.' };
    return out;
  }

  const ready = o1 === 'clean' && (o2 === 'clean' || cur.sets.every((s) => s.rpe <= 2));
  if (!ready) {
    if (o1 === 'clean') out.suggestion = { type: 'hold', message: 'Top of the range hit cleanly. Do it once more to unlock progression.' };
    return out;
  }

  if (state.target[1] + step <= cap) {
    const lo = Math.min(state.target[0] + step, cap - step);
    const hi = Math.min(state.target[1] + step * (e.measure === 'time' ? 1 : 2), cap);
    out.target = [lo, hi];
    out.suggestion = { type: e.measure === 'time' ? 'reps' : 'reps', message: `Progression earned: new target ${lo}–${hi}${e.measure === 'time' ? 's' : ' reps'}.` };
    return out;
  }
  if (state.sets < 4) {
    out.sets = state.sets + 1;
    out.target = [Math.max(defaultTarget(e)[0], state.target[0] - step * 2), state.target[1] - step * 2];
    out.suggestion = { type: 'sets', message: `Progression earned: ${out.sets} sets, with the target reset slightly to build volume.` };
    return out;
  }
  const harder = nextVariation(e, profile);
  if (harder) {
    out.suggestion = {
      type: 'variation',
      message: `You have mastered ${e.name}. You are ready for ${harder.name}.`,
      toExerciseId: harder.id,
    };
    return out;
  }
  if (e.measure === 'reps' && !e.tempo) {
    out.suggestion = { type: 'tempo', message: 'Maximum range reached. Slow each lowering phase to 3 seconds to keep progressing.' };
  }
  return out;
}

export function initialState(e: Exercise, target?: [number, number], sets = 3): ProgressionState {
  return { exerciseId: e.id, target: target ?? defaultTarget(e), sets, updatedAt: Date.now() };
}

/** Target when switching into a new (harder) variation: bottom of its range. */
export function entryTarget(e: Exercise): [number, number] {
  const [lo, hi] = defaultTarget(e);
  const step = e.measure === 'time' ? 5 : 1;
  return [lo, Math.min(hi, lo + step * 3)];
}
