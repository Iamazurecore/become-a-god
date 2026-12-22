import { db } from '@/db/db';
import type { Programme, UserPreferences, WorkoutTemplate } from '@/domain/types';
import { dayKey, minutesOfDay, weekKey, weekdayIndex } from '@/lib/date';
import { requiredDays } from '@/services/stats';

/**
 * Local notifications.
 *
 * Without a push server, a web app can only show notifications while it is running
 * (in the foreground or briefly in the background). So reminders are evaluated when the
 * app is opened or returns to the foreground, and are de-duplicated per day/week.
 * On iPhone, notifications require iOS 16.4+ and the app installed to the Home Screen.
 */

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function permission(): NotificationPermission | 'unsupported' {
  return notificationsSupported() ? Notification.permission : 'unsupported';
}

export async function requestPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function inQuietHours(prefs: UserPreferences, now = new Date()): boolean {
  const m = now.getHours() * 60 + now.getMinutes();
  const s = minutesOfDay(prefs.notifications.quietStart);
  const e = minutesOfDay(prefs.notifications.quietEnd);
  return s <= e ? m >= s && m < e : m >= s || m < e;
}

async function show(title: string, body: string, tag: string) {
  if (permission() !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const opts: NotificationOptions = { body, tag, icon: './icons/icon-192.png', badge: './icons/icon-192.png' };
    if (reg) await reg.showNotification(title, opts);
    else new Notification(title, opts);
    return true;
  } catch {
    return false;
  }
}

/** Send at most once per key. */
async function once(key: string, title: string, body: string) {
  if (await db.notifications.get(key)) return false;
  const ok = await show(title, body, key);
  if (ok) await db.notifications.put({ key, at: Date.now() });
  return ok;
}

export interface ReminderContext {
  prefs: UserPreferences;
  programme: Programme | null;
  templates: WorkoutTemplate[];
  xpToNext: number | null;
}

/** Called on app open / foreground. Never guilt-based, never on rest days unless enabled. */
export async function evaluateReminders(ctx: ReminderContext) {
  const { prefs } = ctx;
  if (!prefs.notifications.enabled || permission() !== 'granted' || inQuietHours(prefs)) return;
  const today = dayKey();
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const isTraining = ctx.programme ? requiredDays(ctx.programme).includes(weekdayIndex(today)) : false;

  if (prefs.notifications.weeklySummary && weekdayIndex(today) === 0) {
    const last = await db.sessions.where('date').between(dayKeyOffset(-7), dayKeyOffset(-1), true, true).toArray();
    const n = last.filter((s) => s.status === 'completed').length;
    if (n > 0) await once(`weekly:${weekKey(today)}`, 'Your week in review', `${n} workout${n === 1 ? '' : 's'} completed last week. Your weekly missions are ready.`);
  }

  if (!prefs.notifications.workoutReminders) return;
  if (!isTraining && !prefs.notifications.restDayReminders) return;
  if (nowMin < minutesOfDay(prefs.notifications.reminderTime)) return;
  const doneToday = await db.sessions.where('date').equals(today).filter((s) => s.status === 'completed').count();
  if (doneToday) return;
  const tid = ctx.programme?.schedule[weekdayIndex(today)];
  const t = ctx.templates.find((x) => x.id === tid);
  const body =
    ctx.xpToNext !== null && ctx.xpToNext <= 300
      ? `Your next rank is only ${ctx.xpToNext} XP away.${t ? ` ${t.name} is ready.` : ''}`
      : t
        ? `Your discipline is building. ${t.name} is ready when you are.`
        : 'A light mobility session keeps the momentum going.';
  await once(`remind:${today}`, isTraining ? 'Time for today’s session' : 'Optional recovery', body);
}

function dayKeyOffset(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export async function notifyEvent(kind: 'rank' | 'mission' | 'pr' | 'phase', key: string, title: string, body: string, prefs: UserPreferences) {
  if (!prefs.notifications.enabled || inQuietHours(prefs)) return;
  if (kind === 'rank' && !prefs.notifications.rankUpdates) return;
  if (kind === 'mission' && !prefs.notifications.missionUpdates) return;
  // Only use system notifications when the app is not visible; in-app UI covers the rest.
  if (document.visibilityState === 'visible') return;
  await once(`${kind}:${key}`, title, body);
}
