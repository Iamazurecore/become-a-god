import { EXERCISE_MAP, familyMembers } from '@/data/exercises';
import { db } from '@/db/db';
import type { MissionState, Programme, UserPreferences, UserProfile, WorkoutTemplate } from '@/domain/types';
import { addDays, dayKey, startOfWeek, weekKey, weekdayIndex } from '@/lib/date';
import { requiredDays } from '@/services/stats';
import { awardXp, XP } from './xpService';

const UPPER = new Set(['chest', 'shoulders', 'arms', 'back']);

type Def = Omit<MissionState, 'progress' | 'done' | 'completedAt'> & { measure: () => number };

export interface MissionContext {
  profile: UserProfile;
  programme: Programme | null;
  templates: WorkoutTemplate[];
  prefs: UserPreferences;
}

/**
 * Missions are derived entirely from logged training, so they can never be completed
 * by anything other than real, logged work — and recomputing them is always safe.
 */
export async function refreshMissions(ctx: MissionContext): Promise<{ missions: MissionState[]; completed: MissionState[] }> {
  const today = dayKey();
  const ws = startOfWeek(today);
  const we = addDays(ws, 6);
  const wk = weekKey(today);
  const [sessionsWeek, logsToday, plankStates] = await Promise.all([
    db.sessions.where('date').between(ws, we, true, true).toArray(),
    db.exerciseLogs.where('date').equals(today).toArray(),
    db.progression.bulkGet(familyMembers('plank').map((e) => e.id)),
  ]);
  const done = sessionsWeek.filter((s) => s.status === 'completed');
  const doneToday = done.filter((s) => s.date === today);
  const tmap = new Map(ctx.templates.map((t) => [t.id, t]));
  const todayTid = ctx.programme?.schedule[weekdayIndex(today)] ?? null;
  const todayT = todayTid ? tmap.get(todayTid) : undefined;
  const isRequired = ctx.programme ? requiredDays(ctx.programme).includes(weekdayIndex(today)) : false;

  const defs: Def[] = [];
  const d = (id: string) => `d:${today}:${id}`;
  const w = (id: string) => `w:${wk}:${id}`;

  if (todayT && todayT.kind !== 'mobility') {
    defs.push({
      id: d('workout'),
      scope: 'daily',
      period: today,
      title: isRequired ? 'Complete today’s workout' : 'Optional: complete today’s session',
      detail: todayT.name,
      goal: 1,
      xp: XP.dailyMission,
      measure: () => (doneToday.some((s) => s.kind !== 'mobility') ? 1 : 0),
    });
    const main = todayT.items[0];
    const me = main && EXERCISE_MAP[main.exerciseId];
    if (me && todayT.kind === 'strength') {
      const goal = Math.min(3, main.sets);
      defs.push({
        id: d('main'),
        scope: 'daily',
        period: today,
        title: `Perform ${goal} sets of ${me.name}`,
        detail: 'Logged sets with good form count.',
        goal,
        xp: XP.dailyMission,
        measure: () => logsToday.filter((l) => l.exerciseId === me.id).reduce((a, l) => a + l.sets.filter((s) => s.goodForm).length, 0),
      });
    }
    const plankItem = todayT.items.find((i) => EXERCISE_MAP[i.exerciseId]?.family === 'plank' && EXERCISE_MAP[i.exerciseId]?.measure === 'time');
    if (plankItem) {
      const st = plankStates.find((s) => s?.exerciseId === plankItem.exerciseId);
      const target = st?.target[0] ?? plankItem.target[0];
      defs.push({
        id: d('plank'),
        scope: 'daily',
        period: today,
        title: `Hold a plank for ${target} seconds`,
        detail: 'Your current target — not a max effort.',
        goal: 1,
        xp: XP.dailyMission,
        measure: () =>
          logsToday.some((l) => EXERCISE_MAP[l.exerciseId]?.family === 'plank' && l.sets.some((s) => s.value >= target && s.goodForm)) ? 1 : 0,
      });
    }
    if (todayT.kind === 'conditioning' || todayT.groups.includes('stamina')) {
      defs.push({
        id: d('cond'),
        scope: 'daily',
        period: today,
        title: 'Complete 5 minutes of conditioning',
        detail: 'Work intervals of conditioning exercises.',
        goal: 300,
        xp: XP.dailyMission,
        measure: () =>
          logsToday
            .filter((l) => {
              const e = EXERCISE_MAP[l.exerciseId];
              return e && (e.category === 'conditioning' || e.also?.includes('conditioning')) && e.measure === 'time';
            })
            .reduce((a, l) => a + l.sets.reduce((x, s) => x + s.value, 0), 0),
      });
    }
  } else {
    defs.push({
      id: d('recover'),
      scope: 'daily',
      period: today,
      title: 'Active recovery',
      detail: 'Rest day. A mobility session or a gentle walk helps — nothing intense.',
      goal: 1,
      xp: XP.dailyMission,
      measure: () => (doneToday.some((s) => s.kind === 'mobility') ? 1 : 0),
    });
  }

  if (ctx.programme) {
    const req = requiredDays(ctx.programme);
    const tFor = (i: number) => tmap.get(ctx.programme!.schedule[i] ?? '');
    const upperDays = req.filter((i) => tFor(i)?.groups.some((g) => UPPER.has(g))).length;
    const lowerDays = req.filter((i) => tFor(i)?.groups.includes('legs')).length;
    const hasCond = ctx.programme.schedule.some((id) => id && (tmap.get(id)?.kind === 'conditioning' || tmap.get(id)?.groups.includes('stamina')));
    defs.push({
      id: w('planned'),
      scope: 'weekly',
      period: wk,
      title: `Complete ${req.length} planned workouts`,
      detail: 'Your scheduled sessions this week.',
      goal: req.length,
      xp: XP.weeklyMission,
      measure: () => new Set(done.filter((s) => req.includes(weekdayIndex(s.date)) && s.kind !== 'mobility').map((s) => s.date)).size,
    });
    if (upperDays)
      defs.push({
        id: w('upper'),
        scope: 'weekly',
        period: wk,
        title: `Train your upper body ${Math.min(2, upperDays) === 1 ? 'once' : 'twice'}`,
        detail: 'Any completed session that trains chest, shoulders, arms or back.',
        goal: Math.min(2, upperDays),
        xp: XP.weeklyMission,
        measure: () => done.filter((s) => s.groups.some((g) => UPPER.has(g))).length,
      });
    if (lowerDays)
      defs.push({
        id: w('lower'),
        scope: 'weekly',
        period: wk,
        title: 'Train your lower body once',
        detail: 'Any completed session that trains your legs.',
        goal: 1,
        xp: XP.weeklyMission,
        measure: () => done.filter((s) => s.groups.includes('legs')).length,
      });
    if (hasCond)
      defs.push({
        id: w('cond'),
        scope: 'weekly',
        period: wk,
        title: 'Complete a conditioning session',
        detail: 'Intervals or a full-body stamina session.',
        goal: 1,
        xp: XP.weeklyMission,
        measure: () => done.filter((s) => s.kind === 'conditioning' || s.groups.includes('stamina')).length,
      });
  }
  defs.push({
    id: w('pr'),
    scope: 'weekly',
    period: wk,
    title: 'Improve on a personal performance target',
    detail: 'Set any new personal record with good form.',
    goal: 1,
    xp: XP.weeklyMission,
    measure: () => (done.some((s) => s.prs.length > 0) ? 1 : 0),
  });

  const existing = new Map((await db.missions.where('period').anyOf([today, wk]).toArray()).map((m) => [m.id, m]));
  const missions: MissionState[] = [];
  const completed: MissionState[] = [];
  for (const def of defs) {
    const { measure, ...rest } = def;
    const progress = Math.min(def.goal, measure());
    const prev = existing.get(def.id);
    const m: MissionState = { ...rest, progress, done: prev?.done || progress >= def.goal, completedAt: prev?.completedAt };
    if (m.done && !prev?.done) {
      m.completedAt = Date.now();
      completed.push(m);
    }
    missions.push(m);
  }
  await db.missions.bulkPut(missions);
  if (completed.length) {
    await awardXp(
      completed.map((m) => ({ key: `mission:${m.id}`, reason: 'mission' as const, amount: m.xp, label: `Mission: ${m.title}` })),
      ctx.prefs.rankXp,
    );
  }
  return { missions, completed };
}
