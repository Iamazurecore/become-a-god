import Dexie, { type Table } from 'dexie';
import type {
  Achievement,
  BodyMeasurement,
  ExerciseLog,
  MissionState,
  NotificationLog,
  PersonalRecord,
  Programme,
  ProgressionState,
  ProgressPhoto,
  RankEvent,
  UserPreferences,
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
  XpEvent,
} from '@/domain/types';

export interface CoachMessage {
  id?: number;
  role: 'user' | 'coach';
  text: string;
  at: number;
  /** optional structured payload, e.g. a generated routine */
  payload?: string;
}

export class BecomeAGodDB extends Dexie {
  profile!: Table<UserProfile, string>;
  prefs!: Table<UserPreferences, string>;
  templates!: Table<WorkoutTemplate, string>;
  programmes!: Table<Programme, string>;
  sessions!: Table<WorkoutSession, string>;
  exerciseLogs!: Table<ExerciseLog, number>;
  measurements!: Table<BodyMeasurement, number>;
  photos!: Table<ProgressPhoto, number>;
  records!: Table<PersonalRecord, number>;
  progression!: Table<ProgressionState, string>;
  xp!: Table<XpEvent, string>;
  rankEvents!: Table<RankEvent, number>;
  missions!: Table<MissionState, string>;
  achievements!: Table<Achievement, string>;
  notifications!: Table<NotificationLog, string>;
  coach!: Table<CoachMessage, number>;

  constructor() {
    super('become-a-god');
    this.version(1).stores({
      profile: 'id',
      prefs: 'id',
      templates: 'id',
      programmes: 'id',
      sessions: 'id, date, status, templateId, startedAt',
      exerciseLogs: '++id, sessionId, exerciseId, date',
      measurements: '++id, date',
      photos: '++id, date, view',
      records: '++id, exerciseId, [exerciseId+recordType], date',
      progression: 'exerciseId',
      xp: 'key, reason, at, day',
      rankEvents: '++id, at',
      missions: 'id, scope, period',
      achievements: 'id',
      notifications: 'key',
      coach: '++id, at',
    });
  }
}

export const db = new BecomeAGodDB();

/** Ask the browser to keep our storage (helps on iOS / Safari eviction). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch {
    /* ignore */
  }
  return false;
}
