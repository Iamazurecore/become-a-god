import { EXERCISE_MAP } from '@/data/exercises';
import { db } from '@/db/db';
import type { UserPreferences, UserProfile } from '@/domain/types';
import { dayKey } from '@/lib/date';
import { awardXp, XP } from '@/rank/xpService';
import { DEFAULT_PREFS } from './defaults';
import { generateProgramme } from './programmeGenerator';
import { initialState } from './progression';

/**
 * Flags written in this session, readable synchronously. Route guards use these so they never
 * act on a stale live-query value in the moment between a write and its re-render.
 */
export const runtimeFlags = { introSeen: false, onboarded: false };

export async function ensurePrefs(): Promise<UserPreferences> {
  const p = await db.prefs.get('prefs');
  if (p) {
    // forward-compatible merge for new preference keys
    const merged = { ...DEFAULT_PREFS, ...p, notifications: { ...DEFAULT_PREFS.notifications, ...p.notifications } };
    return merged;
  }
  await db.prefs.put(DEFAULT_PREFS);
  return DEFAULT_PREFS;
}

export async function updatePrefs(patch: Partial<UserPreferences>) {
  if (patch.introSeen) runtimeFlags.introSeen = true;
  if (patch.onboarded) runtimeFlags.onboarded = true;
  const cur = await ensurePrefs();
  await db.prefs.put({ ...cur, ...patch, id: 'prefs' });
}

/**
 * Saves the assessment, builds the programme and seeds progression targets.
 * When re-assessing, history is kept; only the active programme and templates change
 * (custom routines are preserved).
 */
export async function applyAssessment(profile: UserProfile, isReassessment: boolean) {
  const { programme, templates, initialTargets } = generateProgramme(profile);
  const prefs = await ensurePrefs();
  await db.transaction('rw', [db.profile, db.programmes, db.templates, db.progression, db.prefs], async () => {
    await db.profile.put(profile);
    const old = await db.programmes.toArray();
    for (const p of old) await db.programmes.put({ ...p, active: false });
    // keep custom routines; drop generated templates from the old programme
    const oldTemplates = await db.templates.toArray();
    for (const t of oldTemplates) if (!t.custom) await db.templates.delete(t.id);
    await db.programmes.put(programme);
    await db.templates.bulkPut(templates);
    for (const [exerciseId, v] of Object.entries(initialTargets)) {
      const e = EXERCISE_MAP[exerciseId];
      if (!e) continue;
      const existing = await db.progression.get(exerciseId);
      // on re-assessment keep earned progress if it is ahead of the new starting point
      if (existing && isReassessment && existing.target[1] >= v.target[1]) continue;
      await db.progression.put(initialState(e, v.target, v.sets));
    }
    await db.prefs.put({ ...prefs, onboarded: true });
  });
  runtimeFlags.onboarded = true;
  // Assessment XP: once initially, then at most once every 28 days.
  const lastAssess = (await db.xp.where('reason').equals('assessment').toArray()).sort((a, b) => b.at - a.at)[0];
  const eligible = !lastAssess || Date.now() - lastAssess.at >= 28 * 86400000;
  if (eligible) {
    await awardXp(
      [{ key: lastAssess ? `assessment:${dayKey()}` : 'assessment:initial', reason: 'assessment', amount: XP.assessment, label: isReassessment ? 'Fitness re-assessment completed' : 'Fitness assessment completed' }],
      prefs.rankXp,
    );
  }
  return programme;
}

// ---------------------------------------------------------------------------
// Backup & restore
// ---------------------------------------------------------------------------

const TABLES = ['profile', 'prefs', 'templates', 'programmes', 'sessions', 'exerciseLogs', 'measurements', 'records', 'progression', 'xp', 'rankEvents', 'missions', 'achievements', 'notifications', 'coach'] as const;

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}

async function dataUrlToBlob(u: string): Promise<Blob> {
  return (await fetch(u)).blob();
}

export interface BackupFile {
  app: 'become-a-god';
  version: 1;
  exportedAt: string;
  includesPhotos: boolean;
  data: Record<string, unknown[]>;
}

export async function exportBackup(includePhotos: boolean): Promise<Blob> {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  if (includePhotos) {
    const photos = await db.photos.toArray();
    data.photos = await Promise.all(photos.map(async (p) => ({ ...p, blob: await blobToDataUrl(p.blob) })));
  }
  const file: BackupFile = { app: 'become-a-god', version: 1, exportedAt: new Date().toISOString(), includesPhotos: includePhotos, data };
  return new Blob([JSON.stringify(file)], { type: 'application/json' });
}

export async function importBackup(text: string): Promise<{ tables: number; rows: number }> {
  let file: BackupFile;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (file?.app !== 'become-a-god' || file.version !== 1 || typeof file.data !== 'object') throw new Error('This is not a Become a God backup file.');
  let rows = 0;
  const photos = Array.isArray(file.data.photos)
    ? await Promise.all((file.data.photos as { blob: string }[]).map(async (p) => ({ ...p, blob: await dataUrlToBlob(p.blob) })))
    : null;
  await db.transaction('rw', [...TABLES.map((t) => db.table(t)), db.photos], async () => {
    for (const t of TABLES) {
      const rowsIn = file.data[t];
      if (!Array.isArray(rowsIn)) continue;
      await db.table(t).clear();
      await db.table(t).bulkAdd(rowsIn);
      rows += rowsIn.length;
    }
    if (photos) {
      await db.photos.clear();
      await db.photos.bulkAdd(photos as never[]);
      rows += photos.length;
    }
  });
  return { tables: TABLES.length, rows };
}

export async function clearAllData() {
  await db.delete();
  try {
    localStorage.clear();
  } catch {
    /* ignore */
  }
}
