import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import type { Programme, UserPreferences, UserProfile, WorkoutTemplate } from '@/domain/types';
import { DEFAULT_PREFS } from '@/services/defaults';
import { rankProgress } from '@/rank/rankDefinitions';

export function usePrefs(): UserPreferences {
  const p = useLiveQuery(() => db.prefs.get('prefs'), []);
  return p ? { ...DEFAULT_PREFS, ...p, notifications: { ...DEFAULT_PREFS.notifications, ...p.notifications } } : DEFAULT_PREFS;
}

export function useProfile(): UserProfile | undefined | null {
  return useLiveQuery(async () => (await db.profile.get('me')) ?? null, []);
}

export function useProgramme(): Programme | null | undefined {
  return useLiveQuery(async () => (await db.programmes.toArray()).find((p) => p.active) ?? null, []);
}

export function useTemplates(): WorkoutTemplate[] {
  return useLiveQuery(() => db.templates.toArray(), []) ?? [];
}

export function useXp() {
  const prefs = usePrefs();
  const total = useLiveQuery(async () => {
    let t = 0;
    await db.xp.each((e) => (t += e.amount));
    return t;
  }, []);
  return { total: total ?? 0, loaded: total !== undefined, ...rankProgress(total ?? 0, prefs.rankXp) };
}
