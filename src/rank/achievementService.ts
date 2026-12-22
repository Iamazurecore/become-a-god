import { EXERCISE_MAP } from '@/data/exercises';
import { db } from '@/db/db';
import type { Achievement, ExerciseLog, Programme, WorkoutSession } from '@/domain/types';
import { daysBetween, dayKey } from '@/lib/date';
import { plannedStreak } from '@/services/stats';

export interface AchievementDef {
  id: string;
  name: string;
  milestone: string;
  description: string;
  glyph: 'spark' | 'shield' | 'bolt' | 'crown' | 'blade' | 'mountain' | 'flame' | 'star' | 'ring';
  check: (c: Ctx) => boolean;
}

interface Ctx {
  sessions: WorkoutSession[];
  logs: ExerciseLog[];
  programme: Programme | null;
  prCount: number;
}

const done = (c: Ctx) => c.sessions.filter((s) => s.status === 'completed');
const bestSet = (c: Ctx, pred: (id: string) => boolean) =>
  c.logs.filter((l) => pred(l.exerciseId)).reduce((m, l) => Math.max(m, ...l.sets.filter((s) => s.goodForm).map((s) => s.value), 0), 0);

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'beginning', name: 'The Beginning', milestone: 'First workout completed', description: 'The hardest rep is the first one.', glyph: 'spark', check: (c) => done(c).length >= 1 },
  {
    id: 'ten-pushups',
    name: 'Ten Strong',
    milestone: 'First 10 push-ups in one set',
    description: '10 standard (or harder) push-ups with good form.',
    glyph: 'blade',
    check: (c) => bestSet(c, (id) => EXERCISE_MAP[id]?.family === 'push' && (EXERCISE_MAP[id]?.tier ?? 0) >= 4) >= 10,
  },
  {
    id: 'plank-30',
    name: 'Iron Core',
    milestone: 'First 30-second plank',
    description: 'Held a plank for 30 seconds with good form.',
    glyph: 'shield',
    check: (c) => bestSet(c, (id) => EXERCISE_MAP[id]?.family === 'plank' && EXERCISE_MAP[id]?.measure === 'time') >= 30,
  },
  {
    id: 'squats-50',
    name: 'Foundations',
    milestone: 'First 50 squats in a session',
    description: '50 squat-pattern reps in a single workout.',
    glyph: 'mountain',
    check: (c) => {
      const by = new Map<string, number>();
      for (const l of c.logs) if (EXERCISE_MAP[l.exerciseId]?.family === 'squat') by.set(l.sessionId, (by.get(l.sessionId) ?? 0) + l.sets.reduce((a, s) => a + s.value, 0));
      return [...by.values()].some((v) => v >= 50);
    },
  },
  { id: 'discipline', name: 'Discipline', milestone: 'First 5 completed workouts', description: 'Five sessions logged. A pattern is forming.', glyph: 'bolt', check: (c) => done(c).length >= 5 },
  {
    id: 'unbreakable',
    name: 'Unbreakable',
    milestone: 'First 7-session consistency streak',
    description: 'Seven planned sessions in a row without a miss.',
    glyph: 'flame',
    check: (c) => plannedStreak(c.programme, c.sessions).count >= 7,
  },
  {
    id: 'first-month',
    name: 'Becoming',
    milestone: 'First month completed',
    description: '30 days since your first workout, with at least 8 sessions logged.',
    glyph: 'ring',
    check: (c) => {
      const d = done(c);
      if (d.length < 8) return false;
      const first = d.reduce((m, s) => (s.date < m ? s.date : m), d[0].date);
      return daysBetween(first, dayKey()) >= 30;
    },
  },
  {
    id: 'limit-breaker',
    name: 'Limit Breaker',
    milestone: 'First advanced exercise unlocked',
    description: 'Logged a set of an advanced-level exercise.',
    glyph: 'star',
    check: (c) => c.logs.some((l) => EXERCISE_MAP[l.exerciseId]?.level === 'advanced' && l.sets.length > 0),
  },
  { id: 'record-setter', name: 'Record Setter', milestone: 'First personal record', description: 'Beat your own best.', glyph: 'bolt', check: (c) => c.prCount >= 1 },
  { id: 'warrior', name: 'Warrior', milestone: '25 workouts completed', description: 'Twenty-five sessions of earned progress.', glyph: 'blade', check: (c) => done(c).length >= 25 },
  {
    id: 'thousand',
    name: 'Thousand Reps',
    milestone: '1,000 total repetitions',
    description: 'Every one of them counted.',
    glyph: 'mountain',
    check: (c) => c.sessions.reduce((a, s) => a + (s.status === 'completed' || s.status === 'partial' ? s.totalReps : 0), 0) >= 1000,
  },
  { id: 'centurion', name: 'Centurion', milestone: '100 workouts completed', description: 'One hundred sessions. Undeniable.', glyph: 'crown', check: (c) => done(c).length >= 100 },
];

export async function checkAchievements(programme: Programme | null): Promise<Achievement[]> {
  const [sessions, logs, prCount, have] = await Promise.all([
    db.sessions.toArray(),
    db.exerciseLogs.toArray(),
    db.sessions.filter((s) => s.prs.length > 0).count(),
    db.achievements.toArray(),
  ]);
  const owned = new Set(have.map((a) => a.id));
  const ctx: Ctx = { sessions, logs, programme, prCount };
  const fresh: Achievement[] = [];
  for (const a of ACHIEVEMENTS) {
    if (owned.has(a.id)) continue;
    if (a.check(ctx)) fresh.push({ id: a.id, unlockedAt: Date.now() });
  }
  if (fresh.length) await db.achievements.bulkPut(fresh);
  return fresh;
}
