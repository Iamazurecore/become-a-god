import { EXERCISE_MAP, MUSCLE_GROUP } from '@/data/exercises';
import type { ExerciseLog, MuscleGroup, Programme, WorkoutSession } from '@/domain/types';
import { addDays, dayKey, daysBetween, startOfWeek, weekdayIndex } from '@/lib/date';

export const isDone = (s: WorkoutSession) => s.status === 'completed';
export const counts = (s: WorkoutSession) => s.status === 'completed' || s.status === 'partial';

export function requiredDays(p?: Programme | null): number[] {
  if (!p) return [];
  return p.schedule.map((t, i) => (t && !p.optional.includes(i) ? i : -1)).filter((i) => i >= 0);
}

export function isRequiredDay(p: Programme | null | undefined, day: string) {
  return requiredDays(p).includes(weekdayIndex(day));
}

export interface Streak {
  count: number;
  startDay: string | null;
}

/** Consecutive planned training days completed. Rest days and optional days never break it. */
export function plannedStreak(p: Programme | null | undefined, sessions: WorkoutSession[], today = dayKey()): Streak {
  if (!p) return { count: 0, startDay: null };
  const req = requiredDays(p);
  if (!req.length) return { count: 0, startDay: null };
  const doneDays = new Set(sessions.filter(isDone).map((s) => s.date));
  const start = dayKey(new Date(p.startedAt));
  let count = 0;
  let startDay: string | null = null;
  let d = today;
  for (let i = 0; i < 400; i++) {
    if (daysBetween(start, d) < 0) break;
    if (req.includes(weekdayIndex(d))) {
      if (doneDays.has(d)) {
        count++;
        startDay = d;
      } else if (d !== today) break;
    }
    d = addDays(d, -1);
  }
  return { count, startDay };
}

export function weekRange(today = dayKey()) {
  const start = startOfWeek(today);
  return { start, end: addDays(start, 6) };
}

export function weeklyConsistency(p: Programme | null | undefined, sessions: WorkoutSession[], today = dayKey()) {
  const { start, end } = weekRange(today);
  const req = requiredDays(p);
  const doneDays = new Set(sessions.filter((s) => isDone(s) && s.date >= start && s.date <= end).map((s) => s.date));
  const completedRequired = req.filter((i) => doneDays.has(addDays(start, i))).length;
  const allCompleted = sessions.filter((s) => isDone(s) && s.date >= start && s.date <= end).length;
  return { planned: req.length, completedRequired, allCompleted, pct: req.length ? completedRequired / req.length : 0 };
}

/** Share of required sessions done over the last N days (excluding today if not yet trained). */
export function rollingConsistency(p: Programme | null | undefined, sessions: WorkoutSession[], days = 28, today = dayKey()) {
  const req = requiredDays(p);
  if (!p || !req.length) return { planned: 0, done: 0, pct: 0 };
  const start = dayKey(new Date(p.startedAt));
  const doneDays = new Set(sessions.filter(isDone).map((s) => s.date));
  let planned = 0;
  let done = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i);
    if (daysBetween(start, d) < 0) break;
    if (!req.includes(weekdayIndex(d))) continue;
    if (d === today && !doneDays.has(d)) continue;
    planned++;
    if (doneDays.has(d)) done++;
  }
  return { planned, done, pct: planned ? done / planned : 0 };
}

export function totals(sessions: WorkoutSession[]) {
  const c = sessions.filter(counts);
  return {
    workouts: sessions.filter(isDone).length,
    minutes: Math.round(c.reduce((s, x) => s + x.activeMs, 0) / 60000),
    sets: c.reduce((s, x) => s + x.completedSets, 0),
    reps: c.reduce((s, x) => s + x.totalReps, 0),
    seconds: c.reduce((s, x) => s + x.totalSeconds, 0),
  };
}

export function inRange(sessions: WorkoutSession[], from: string, to: string) {
  return sessions.filter((s) => s.date >= from && s.date <= to);
}

/** Logged sets per muscle group: 1 per set for primary muscles, 0.5 for secondary. */
export function volumeByGroup(logs: ExerciseLog[]): Record<MuscleGroup, number> {
  const out: Record<MuscleGroup, number> = { chest: 0, shoulders: 0, arms: 0, back: 0, abs: 0, core: 0, legs: 0, stamina: 0 };
  for (const l of logs) {
    const e = EXERCISE_MAP[l.exerciseId];
    if (!e || e.category === 'mobility') continue;
    const n = l.sets.length;
    if (!n) continue;
    const prim = new Set(e.primary.map((m) => MUSCLE_GROUP[m]));
    const sec = new Set(e.secondary.map((m) => MUSCLE_GROUP[m]).filter((g) => !prim.has(g)));
    prim.forEach((g) => (out[g] += n));
    sec.forEach((g) => (out[g] += n * 0.5));
  }
  for (const k of Object.keys(out) as MuscleGroup[]) out[k] = Math.round(out[k] * 10) / 10;
  return out;
}

export function programmePhase(p: Programme | null | undefined, today = dayKey()) {
  if (!p) return { phase: 1, week: 1, weeks: 4, daysIn: 0 };
  const daysIn = Math.max(0, daysBetween(dayKey(new Date(p.startedAt)), today));
  const weekNo = Math.floor(daysIn / 7);
  return { phase: Math.floor(weekNo / p.phaseWeeks) + 1, week: (weekNo % p.phaseWeeks) + 1, weeks: p.phaseWeeks, daysIn };
}

export const PHASE_NAMES = ['Foundation', 'Build', 'Intensify', 'Ascend', 'Forge', 'Transcend'];
export const phaseName = (n: number) => PHASE_NAMES[(n - 1) % PHASE_NAMES.length];

export function dailySeries(sessions: WorkoutSession[], days: number, today = dayKey()) {
  const out: { day: string; minutes: number; sets: number; reps: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const ss = sessions.filter((s) => counts(s) && s.date === d);
    out.push({
      day: d,
      minutes: Math.round(ss.reduce((a, s) => a + s.activeMs, 0) / 60000),
      sets: ss.reduce((a, s) => a + s.completedSets, 0),
      reps: ss.reduce((a, s) => a + s.totalReps, 0),
    });
  }
  return out;
}

export function weeklySeries(sessions: WorkoutSession[], weeks: number, today = dayKey()) {
  const out: { week: string; workouts: number; minutes: number; sets: number }[] = [];
  const thisWeek = startOfWeek(today);
  for (let i = weeks - 1; i >= 0; i--) {
    const ws = addDays(thisWeek, -7 * i);
    const we = addDays(ws, 6);
    const ss = inRange(sessions, ws, we);
    out.push({
      week: ws,
      workouts: ss.filter(isDone).length,
      minutes: Math.round(ss.filter(counts).reduce((a, s) => a + s.activeMs, 0) / 60000),
      sets: ss.filter(counts).reduce((a, s) => a + s.completedSets, 0),
    });
  }
  return out;
}
