import { db } from '@/db/db';
import type { XpEvent } from '@/domain/types';
import { dayKey } from '@/lib/date';
import { rankForXp } from './rankDefinitions';

/** XP values. Kept in one place so balance can be tuned. */
export const XP = {
  workout: 100,
  conditioning: 75,
  mobility: 40,
  set: 10,
  exercise: 20,
  weeklyTarget: 150,
  pr: 100,
  phase: 300,
  consistency: 200,
  assessment: 50,
  dailyMission: 20,
  weeklyMission: 60,
  /** caps that stop the system being farmed */
  maxSetsPerSession: 30,
  maxExercisesPerSession: 10,
  maxPrsPerSession: 2,
  maxSessionCompletionsPerDay: 2,
} as const;

export async function totalXp(): Promise<number> {
  let t = 0;
  await db.xp.each((e) => (t += e.amount));
  return t;
}

export interface AwardResult {
  awarded: XpEvent[];
  before: number;
  after: number;
  rankBefore: number;
  rankAfter: number;
}

/**
 * Idempotent XP award. Each event has a unique key; a key that already exists is ignored,
 * so re-running the same completion pipeline can never double-award. Rank changes are
 * written as persistent RankEvents in the same transaction, so an interrupted rank-up
 * animation can be shown later.
 */
export async function awardXp(events: Omit<XpEvent, 'at' | 'day'>[], thresholds: number[]): Promise<AwardResult> {
  return db.transaction('rw', db.xp, db.rankEvents, async () => {
    const before = await totalXp();
    const awarded: XpEvent[] = [];
    for (const e of events) {
      if (e.amount <= 0) continue;
      const exists = await db.xp.get(e.key);
      if (exists) continue;
      const ev: XpEvent = { ...e, at: Date.now(), day: dayKey() };
      await db.xp.add(ev);
      awarded.push(ev);
    }
    const after = before + awarded.reduce((s, e) => s + e.amount, 0);
    const rankBefore = rankForXp(before, thresholds);
    const rankAfter = rankForXp(after, thresholds);
    for (let r = rankBefore; r < rankAfter; r++) {
      await db.rankEvents.add({ fromRank: r, toRank: r + 1, at: Date.now(), xpAt: after, shown: false });
    }
    return { awarded, before, after, rankBefore, rankAfter };
  });
}

export async function completionsToday(): Promise<number> {
  const today = dayKey();
  return db.xp
    .where('day')
    .equals(today)
    .filter((e) => e.reason === 'workout' || e.reason === 'conditioning')
    .count();
}
