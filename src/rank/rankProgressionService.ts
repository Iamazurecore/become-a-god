import { db } from '@/db/db';
import type { RankEvent } from '@/domain/types';
import { rankForXp } from './rankDefinitions';
import { totalXp } from './xpService';

export async function pendingRankUps(): Promise<RankEvent[]> {
  return (await db.rankEvents.orderBy('at').toArray()).filter((e) => !e.shown);
}

export async function markShown(ids: number[]) {
  await db.transaction('rw', db.rankEvents, async () => {
    for (const id of ids) await db.rankEvents.update(id, { shown: true });
  });
}

/** Date each rank was first reached, derived from rank events (Rookie = first app use). */
export async function rankHistory(): Promise<{ rank: number; at: number }[]> {
  const evs = await db.rankEvents.orderBy('at').toArray();
  const out = new Map<number, number>();
  for (const e of evs) if (!out.has(e.toRank)) out.set(e.toRank, e.at);
  return [...out.entries()].map(([rank, at]) => ({ rank, at })).sort((a, b) => a.rank - b.rank);
}

/**
 * If thresholds are edited in Settings, ranks are recalculated from lifetime XP.
 * Ranks gained are queued as events; ranks are never removed from history.
 */
export async function reconcileRank(thresholds: number[]) {
  const xp = await totalXp();
  const target = rankForXp(xp, thresholds);
  const evs = await db.rankEvents.toArray();
  const highest = evs.reduce((m, e) => Math.max(m, e.toRank), 0);
  if (target > highest) {
    for (let r = highest; r < target; r++) await db.rankEvents.add({ fromRank: r, toRank: r + 1, at: Date.now(), xpAt: xp, shown: false });
  }
}
