import { EXERCISE_MAP, MUSCLE_GROUP } from '@/data/exercises';
import { db } from '@/db/db';
import type {
  ExerciseLog,
  MuscleGroup,
  PersonalRecord,
  Prescription,
  Programme,
  Readiness,
  SessionKind,
  SetLog,
  UserProfile,
  WarmItem,
  WorkoutSession,
  WorkoutTemplate,
  XpEvent,
} from '@/domain/types';
import { addDays, dayKey, startOfWeek } from '@/lib/date';
import { uid } from '@/lib/id';
import { checkAchievements } from '@/rank/achievementService';
import { refreshMissions } from '@/rank/missionService';
import { rankForXp } from '@/rank/rankDefinitions';
import { awardXp, completionsToday, XP, type AwardResult } from '@/rank/xpService';
import { DEFAULT_PREFS } from './defaults';
import { entryTarget, evaluate, initialState } from './progression';
import { plannedStreak, programmePhase, requiredDays, weeklyConsistency } from './stats';

export interface SessionPlan {
  templateId: string;
  name: string;
  kind: SessionKind;
  warmup: WarmItem[];
  items: Prescription[];
  cooldown: WarmItem[];
  intervals?: { work: number; rest: number; rounds: number };
  readinessAdjusted: boolean;
}

export function readinessPoor(r?: Readiness): boolean {
  if (!r) return false;
  return r.pain || r.sleep === 1 || r.soreness === 3 || r.energy === 1 || r.sleep + r.energy + (4 - r.soreness) <= 5;
}

export async function buildPlan(t: WorkoutTemplate, readiness?: Readiness): Promise<SessionPlan> {
  const poor = readinessPoor(readiness);
  const states = await db.progression.bulkGet(t.items.map((i) => i.exerciseId));
  const items = t.items.map((it, i) => {
    const st = states[i];
    const sets = t.intervals ? it.sets : (st?.sets ?? it.sets);
    return {
      ...it,
      target: t.intervals ? it.target : (st?.target ?? it.target),
      sets: poor && !t.intervals ? Math.max(1, sets - 1) : sets,
    };
  });
  return {
    templateId: t.id,
    name: t.name,
    kind: t.kind,
    warmup: t.warmup,
    items,
    cooldown: t.cooldown,
    intervals: t.intervals ? { ...t.intervals, rounds: poor ? Math.max(1, t.intervals.rounds - 1) : t.intervals.rounds } : undefined,
    readinessAdjusted: poor,
  };
}

export function plannedSetCount(plan: SessionPlan): number {
  if (plan.intervals) return plan.items.length * plan.intervals.rounds;
  return plan.items.reduce((a, i) => a + i.sets, 0);
}

export function planGroups(plan: SessionPlan): MuscleGroup[] {
  const g = new Set<MuscleGroup>();
  for (const it of plan.items) {
    const e = EXERCISE_MAP[it.exerciseId];
    e?.primary.forEach((m) => g.add(MUSCLE_GROUP[m]));
  }
  if (plan.kind === 'mobility') g.add('core');
  return [...g];
}

export async function startSession(t: WorkoutTemplate, programme: Programme | null, readiness?: Readiness): Promise<string> {
  const plan = await buildPlan(t, readiness);
  const id = uid('s_');
  const s: WorkoutSession = {
    id,
    date: dayKey(),
    startedAt: Date.now(),
    templateId: t.id,
    templateName: t.name,
    programmeId: programme?.id,
    kind: t.kind,
    status: 'in-progress',
    plannedSets: plannedSetCount(plan),
    completedSets: 0,
    totalReps: 0,
    totalSeconds: 0,
    activeMs: 0,
    readiness,
    prs: [],
    groups: planGroups(plan),
    plan: JSON.stringify(plan),
  };
  // Only one in-progress session at a time: older unfinished ones become abandoned (no XP).
  await db.transaction('rw', db.sessions, async () => {
    const open = await db.sessions.where('status').equals('in-progress').toArray();
    for (const o of open) await db.sessions.update(o.id, { status: 'abandoned', endedAt: Date.now(), resume: undefined });
    await db.sessions.add(s);
  });
  return id;
}

export async function logSet(sessionId: string, exerciseId: string, order: number, plannedSets: number, set: SetLog) {
  const date = (await db.sessions.get(sessionId))?.date ?? dayKey();
  await db.transaction('rw', db.exerciseLogs, async () => {
    const existing = await db.exerciseLogs.where('sessionId').equals(sessionId).filter((l) => l.order === order && l.exerciseId === exerciseId).first();
    if (existing?.id !== undefined) {
      await db.exerciseLogs.update(existing.id, { sets: [...existing.sets, set], plannedSets, skipped: false });
    } else {
      await db.exerciseLogs.add({ sessionId, exerciseId, order, plannedSets, sets: [set], date });
    }
  });
}

/** Remove the most recent set for an exercise (undo). */
export async function undoLastSet(sessionId: string, exerciseId: string, order: number) {
  const existing = await db.exerciseLogs.where('sessionId').equals(sessionId).filter((l) => l.order === order && l.exerciseId === exerciseId).first();
  if (existing?.id === undefined) return;
  const sets = existing.sets.slice(0, -1);
  if (sets.length) await db.exerciseLogs.update(existing.id, { sets });
  else await db.exerciseLogs.delete(existing.id);
}

export async function markSkipped(sessionId: string, exerciseId: string, order: number, plannedSets: number) {
  const date = (await db.sessions.get(sessionId))?.date ?? dayKey();
  const existing = await db.exerciseLogs.where('sessionId').equals(sessionId).filter((l) => l.order === order && l.exerciseId === exerciseId).first();
  if (existing) {
    if (!existing.sets.length && existing.id !== undefined) await db.exerciseLogs.update(existing.id, { skipped: true });
    return;
  }
  await db.exerciseLogs.add({ sessionId, exerciseId, order, plannedSets, sets: [], skipped: true, date });
}

export interface FinishInput {
  activeMs: number;
  timedDone: number;
  timedTotal: number;
  rpe?: number;
  notes?: string;
}

export interface Progress {
  exerciseId: string;
  type: string;
  message: string;
  toExerciseId?: string;
}

export interface FinishSummary {
  status: WorkoutSession['status'];
  durationMs: number;
  exercises: number;
  sets: number;
  reps: number;
  seconds: number;
  prs: { exerciseId: string; type: PersonalRecord['recordType']; value: number; previous: number }[];
  groups: MuscleGroup[];
  xp: { label: string; amount: number }[];
  xpTotal: number;
  xpBefore: number;
  xpAfter: number;
  rankBefore: number;
  rankAfter: number;
  progress: Progress[];
  missions: string[];
  achievements: string[];
  capped: boolean;
}

export async function discardSession(id: string) {
  await db.transaction('rw', db.sessions, db.exerciseLogs, async () => {
    await db.exerciseLogs.where('sessionId').equals(id).delete();
    await db.sessions.delete(id);
  });
}

export async function finishSession(id: string, input: FinishInput): Promise<FinishSummary> {
  const session = await db.sessions.get(id);
  if (!session) throw new Error('Session not found');
  if (session.summary) return JSON.parse(session.summary) as FinishSummary; // idempotent
  const prefs = (await db.prefs.get('prefs')) ?? DEFAULT_PREFS;
  const profile = (await db.profile.get('me')) as UserProfile;
  const programme = (await db.programmes.toArray()).find((p) => p.active) ?? null;
  const templates = await db.templates.toArray();
  const plan: SessionPlan = JSON.parse(session.plan ?? '{}');
  const logs = (await db.exerciseLogs.where('sessionId').equals(id).toArray()).sort((a, b) => a.order - b.order);

  let completedSets = 0;
  let reps = 0;
  let secs = 0;
  for (const l of logs) {
    const e = EXERCISE_MAP[l.exerciseId];
    completedSets += l.sets.length;
    for (const s of l.sets) {
      if (e?.measure === 'time') secs += s.value;
      else reps += s.value;
    }
  }
  const planned = session.plannedSets;
  let status: WorkoutSession['status'];
  if (session.kind === 'mobility') status = input.timedTotal && input.timedDone >= Math.ceil(0.6 * input.timedTotal) ? 'completed' : 'partial';
  else status = completedSets >= Math.max(1, Math.ceil(0.6 * planned)) ? 'completed' : 'partial';

  // ---- personal records (good-form sets only; first log of an exercise sets a baseline) ----
  const prs: FinishSummary['prs'] = [];
  for (const l of logs) {
    const e = EXERCISE_MAP[l.exerciseId];
    if (!e || e.category === 'mobility') continue;
    const good = l.sets.filter((s) => s.goodForm);
    if (!good.length) continue;
    const best = Math.max(...good.map((s) => s.value));
    const type: PersonalRecord['recordType'] = e.measure === 'time' ? 'max-hold' : 'max-reps';
    const candidates: [PersonalRecord['recordType'], number][] = [[type, best]];
    if (e.measure === 'reps' && !plan.intervals) candidates.push(['session-volume', good.reduce((a, s) => a + s.value, 0)]);
    for (const [rt, value] of candidates) {
      const prev = await db.records.where('[exerciseId+recordType]').equals([e.id, rt]).toArray();
      const prevBest = prev.reduce((m, r) => Math.max(m, r.value), 0);
      if (!prev.length || value > prevBest) {
        await db.records.add({ exerciseId: e.id, recordType: rt, value, date: session.date, sessionId: id });
        if (prev.length && rt !== 'session-volume') prs.push({ exerciseId: e.id, type: rt, value, previous: prevBest });
      }
    }
  }

  // ---- progression (strength sessions only) ----
  const progress: Progress[] = [];
  if (session.kind === 'strength') {
    const poor = readinessPoor(session.readiness);
    for (const l of logs) {
      const e = EXERCISE_MAP[l.exerciseId];
      if (!e || l.skipped) continue;
      const planItem = plan.items?.find((i) => i.exerciseId === l.exerciseId);
      const state = (await db.progression.get(e.id)) ?? initialState(e, planItem?.target, planItem?.sets ?? 3);
      const history = (await db.exerciseLogs.where('exerciseId').equals(e.id).toArray())
        .sort((a, b) => (b.date === a.date ? (b.id ?? 0) - (a.id ?? 0) : b.date.localeCompare(a.date)))
        .slice(0, 3);
      // planned sets for evaluation are what was actually prescribed today
      const cur = history.find((h) => h.sessionId === id);
      const ordered = cur ? [cur, ...history.filter((h) => h !== cur)].slice(0, 3) : history;
      const next = evaluate({ exercise: e, state: { ...state, target: planItem?.target ?? state.target }, logs: ordered, readinessPoor: poor, profile });
      await db.progression.put(next);
      if (next.suggestion && next.suggestion.type !== 'hold') progress.push({ exerciseId: e.id, ...next.suggestion });
      else if (next.suggestion?.type === 'hold' && poor && !progress.some((p) => p.type === 'hold')) progress.push({ exerciseId: e.id, ...next.suggestion });
    }
  }

  // ---- XP ----
  const events: Omit<XpEvent, 'at' | 'day'>[] = [];
  let capped = false;
  const meaningful = completedSets >= 3 || (session.kind === 'mobility' && input.timedDone >= 3);
  if (meaningful) {
    const setXp = Math.min(completedSets, XP.maxSetsPerSession) * XP.set;
    if (setXp) events.push({ key: `set:${id}`, reason: 'set', amount: setXp, label: `${Math.min(completedSets, XP.maxSetsPerSession)} sets completed`, sessionId: id });
    const exDone = logs.filter((l) => !l.skipped && l.sets.length >= l.plannedSets).length;
    if (exDone && !plan.intervals)
      events.push({ key: `ex:${id}`, reason: 'exercise', amount: Math.min(exDone, XP.maxExercisesPerSession) * XP.exercise, label: `${exDone} planned exercises completed`, sessionId: id });
  }
  if (status === 'completed') {
    const already = await completionsToday();
    if (already >= XP.maxSessionCompletionsPerDay) capped = true;
    else if (session.kind === 'conditioning') events.push({ key: `cond:${id}`, reason: 'conditioning', amount: XP.conditioning, label: 'Conditioning session completed', sessionId: id });
    else if (session.kind === 'mobility') events.push({ key: `mob:${id}`, reason: 'workout', amount: XP.mobility, label: 'Recovery session completed', sessionId: id });
    else events.push({ key: `workout:${id}`, reason: 'workout', amount: XP.workout, label: 'Workout completed', sessionId: id });
  }
  prs.slice(0, XP.maxPrsPerSession).forEach((pr) =>
    events.push({ key: `pr:${pr.exerciseId}:${pr.type}:${pr.value}`, reason: 'pr', amount: XP.pr, label: `Personal record: ${EXERCISE_MAP[pr.exerciseId]?.name}`, sessionId: id }),
  );

  const groups = [...new Set(logs.filter((l) => l.sets.length).flatMap((l) => EXERCISE_MAP[l.exerciseId]?.primary.map((m) => MUSCLE_GROUP[m]) ?? []))];
  const endedAt = Date.now();
  await db.sessions.update(id, {
    status,
    endedAt,
    completedSets,
    totalReps: reps,
    totalSeconds: secs,
    activeMs: input.activeMs,
    rpe: input.rpe,
    notes: input.notes,
    prs: prs.map((p) => p.exerciseId),
    groups: groups.length ? groups : session.groups,
    resume: undefined,
  });

  // weekly target, consistency streak and programme phase (evaluated after the session is saved)
  if (status === 'completed' && programme) {
    const all = await db.sessions.toArray();
    const wc = weeklyConsistency(programme, all);
    if (wc.planned && wc.completedRequired >= wc.planned)
      events.push({ key: `week:${startOfWeek(session.date)}`, reason: 'weekly-target', amount: XP.weeklyTarget, label: 'Weekly training target achieved' });
    const streak = plannedStreak(programme, all);
    if (streak.count >= 7 && streak.count % 7 === 0 && streak.startDay)
      events.push({ key: `streak:${streak.startDay}:${streak.count}`, reason: 'consistency', amount: XP.consistency, label: `${streak.count} planned sessions in a row` });
    const ph = programmePhase(programme, session.date);
    if (ph.phase > 1) {
      // reward the previous phase once, if at least 75% of its planned sessions were completed
      const prevPhase = ph.phase - 1;
      const phaseStart = addDays(dayKey(new Date(programme.startedAt)), (prevPhase - 1) * programme.phaseWeeks * 7);
      const phaseEnd = addDays(phaseStart, programme.phaseWeeks * 7 - 1);
      const req = requiredDays(programme).length * programme.phaseWeeks;
      const doneInPhase = new Set(all.filter((s) => s.status === 'completed' && s.date >= phaseStart && s.date <= phaseEnd).map((s) => s.date)).size;
      if (req && doneInPhase >= 0.75 * req)
        events.push({ key: `phase:${programme.id}:${prevPhase}`, reason: 'phase', amount: XP.phase, label: `Programme phase ${prevPhase} completed` });
    }
  }

  const award: AwardResult = await awardXp(events, prefs.rankXp);
  const missionResult = profile ? await refreshMissions({ profile, programme, templates, prefs }) : { completed: [] };
  const fresh = await checkAchievements(programme);
  const missionXp = missionResult.completed.map((m) => ({ label: `Mission: ${m.title}`, amount: m.xp }));
  const xpAfter = award.after + missionXp.reduce((a, m) => a + m.amount, 0);

  const summary: FinishSummary = {
    status,
    durationMs: input.activeMs,
    exercises: logs.filter((l) => l.sets.length).length,
    sets: completedSets,
    reps,
    seconds: secs,
    prs,
    groups,
    xp: [...award.awarded.map((e) => ({ label: e.label, amount: e.amount })), ...missionXp],
    xpTotal: award.awarded.reduce((a, e) => a + e.amount, 0) + missionXp.reduce((a, m) => a + m.amount, 0),
    xpBefore: award.before,
    xpAfter,
    rankBefore: award.rankBefore,
    rankAfter: rankForXp(xpAfter, prefs.rankXp),
    progress,
    missions: missionResult.completed.map((m) => m.title),
    achievements: fresh.map((a) => a.id),
    capped,
  };
  await db.sessions.update(id, { summary: JSON.stringify(summary) });
  return summary;
}

/** Accept a suggested variation change: swap it into every template and start at its entry target. */
export async function applyVariation(fromId: string, toId: string) {
  const to = EXERCISE_MAP[toId];
  if (!to) return;
  await db.transaction('rw', db.templates, db.progression, async () => {
    const templates = await db.templates.toArray();
    for (const t of templates) {
      if (!t.items.some((i) => i.exerciseId === fromId)) continue;
      const items = t.items.map((i) => (i.exerciseId === fromId ? { ...i, exerciseId: toId, target: entryTarget(to), rest: Math.max(i.rest, to.rest), tempo: to.tempo } : i));
      await db.templates.put({ ...t, items, updatedAt: Date.now() });
    }
    const fromState = await db.progression.get(fromId);
    if (fromState) await db.progression.put({ ...fromState, suggestion: undefined });
    const existing = await db.progression.get(toId);
    if (!existing) await db.progression.put(initialState(to, entryTarget(to), 3));
  });
}

export async function dismissSuggestion(exerciseId: string) {
  const st = await db.progression.get(exerciseId);
  if (st) await db.progression.put({ ...st, suggestion: undefined });
}

export async function sessionLogs(id: string): Promise<ExerciseLog[]> {
  return (await db.exerciseLogs.where('sessionId').equals(id).toArray()).sort((a, b) => a.order - b.order);
}
