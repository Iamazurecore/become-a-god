import type { PatternId } from '@/figure/patterns';

export type Muscle =
  | 'chest'
  | 'front-delts'
  | 'side-delts'
  | 'rear-delts'
  | 'triceps'
  | 'biceps'
  | 'forearms'
  | 'upper-back'
  | 'lats'
  | 'lower-back'
  | 'upper-abs'
  | 'lower-abs'
  | 'obliques'
  | 'deep-core'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves'
  | 'hip-flexors'
  | 'adductors'
  | 'cardio';

/** Coarse groups used for volume tracking, goals and the body map. */
export type MuscleGroup = 'chest' | 'shoulders' | 'arms' | 'back' | 'abs' | 'core' | 'legs' | 'stamina';

export type Category =
  | 'chest'
  | 'shoulders'
  | 'arms'
  | 'back'
  | 'abs'
  | 'core'
  | 'legs'
  | 'full-body'
  | 'conditioning'
  | 'mobility';

export type Level = 'beginner' | 'intermediate' | 'advanced';

export type Equipment = 'none' | 'wall' | 'chair' | 'step' | 'backpack' | 'band' | 'towel' | 'table' | 'sliders';

export type Caution = 'wrists' | 'shoulders' | 'knees' | 'lower-back' | 'neck' | 'jumping';

export type SourceKey =
  | 'ace-library'
  | 'ace-knee-pushup'
  | 'nhs-strength'
  | 'nhs-guidelines'
  | 'bhf-strength'
  | 'aha-recs'
  | 'schoenfeld-volume'
  | 'schoenfeld-load'
  | 'schoenfeld-frequency'
  | 'nsca-spot';

export interface Step {
  t: string;
  d: string;
}

export interface Exercise {
  id: string;
  name: string;
  category: Category;
  /** extra categories this exercise is also listed under */
  also?: Category[];
  level: Level;
  /** estimated difficulty 1–10 */
  difficulty: number;
  primary: Muscle[];
  secondary: Muscle[];
  /** plain-language explanation of which muscles do the work and which only assist */
  involvement: string;
  equipment: Equipment[];
  impact: 'none' | 'low' | 'high';
  cautions: Caution[];
  measure: 'reps' | 'time';
  perSide?: boolean;
  sets: [number, number];
  reps?: [number, number];
  seconds?: [number, number];
  rest: number;
  tempo?: string;
  pattern: PatternId;
  summary: string;
  start: string;
  steps: Step[];
  breathing: string;
  alignment: string;
  end: string;
  mistakes: string[];
  safety: string[];
  easier: string[];
  harder: string[];
  related: string[];
  /** progression family id and tier (higher = harder) */
  family?: string;
  tier?: number;
  /** a lower-impact swap for jumping exercises */
  lowImpactAlt?: string;
  roles?: ('warmup' | 'cooldown' | 'mobility' | 'skill')[];
  sources: SourceKey[];
}

// ---------------------------------------------------------------------------
// Profile & programme
// ---------------------------------------------------------------------------

export type Goal =
  | 'athletic'
  | 'definition'
  | 'chest'
  | 'shoulders'
  | 'arms'
  | 'abs'
  | 'core'
  | 'legs'
  | 'stamina'
  | 'strength';

export type Limitation = 'wrists' | 'shoulders' | 'knees' | 'lower-back' | 'neck' | 'no-jumping';

export interface UserProfile {
  id: 'me';
  name: string;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  fitnessLevel: Level;
  experience: 'none' | 'some' | 'regular';
  pushupMax: number;
  squatMax: number;
  plankSeconds: number;
  stamina: 1 | 2 | 3 | 4 | 5;
  /** 0 = Monday … 6 = Sunday */
  trainingDays: number[];
  sessionMinutes: number;
  limitations: Limitation[];
  limitationNotes?: string;
  equipment: Equipment[];
  goals: Goal[];
  createdAt: number;
  assessedAt: number;
}

export interface Prescription {
  exerciseId: string;
  sets: number;
  /** reps target range or seconds target range, depending on exercise.measure */
  target: [number, number];
  rest: number;
  tempo?: string;
  note?: string;
}

export type SessionKind = 'strength' | 'conditioning' | 'mobility';

export interface WarmItem {
  exerciseId: string;
  seconds: number;
  note?: string;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  focus: string;
  kind: SessionKind;
  groups: MuscleGroup[];
  warmup: WarmItem[];
  items: Prescription[];
  cooldown: WarmItem[];
  /** conditioning: rounds of the item list with work/rest seconds */
  intervals?: { work: number; rest: number; rounds: number };
  custom?: boolean;
  updatedAt: number;
}

export interface Programme {
  id: string;
  name: string;
  description: string;
  goal: string;
  level: Level;
  startedAt: number;
  /** weeks per phase */
  phaseWeeks: number;
  /** day index (0 = Mon) → template id, or null for rest */
  schedule: (string | null)[];
  /** optional days (shown as optional, not required for streaks) */
  optional: number[];
  active: boolean;
  progressionRules: string[];
}

// ---------------------------------------------------------------------------
// Logs
// ---------------------------------------------------------------------------

export interface SetLog {
  /** reps or seconds achieved */
  value: number;
  target: [number, number];
  /** 1 (very easy) – 5 (maximal) */
  rpe: number;
  goodForm: boolean;
  note?: string;
  at: number;
}

export interface ExerciseLog {
  id?: number;
  sessionId: string;
  exerciseId: string;
  order: number;
  plannedSets: number;
  sets: SetLog[];
  skipped?: boolean;
  date: string;
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD local
  startedAt: number;
  endedAt?: number;
  templateId: string;
  templateName: string;
  programmeId?: string;
  kind: SessionKind;
  status: 'in-progress' | 'completed' | 'partial' | 'abandoned';
  plannedSets: number;
  completedSets: number;
  totalReps: number;
  totalSeconds: number;
  activeMs: number;
  readiness?: Readiness;
  rpe?: number;
  notes?: string;
  prs: string[];
  groups: MuscleGroup[];
  /** serialised player state for resuming */
  resume?: string;
  /** serialised plan used for this session */
  plan?: string;
  /** serialised completion summary */
  summary?: string;
}

export interface Readiness {
  sleep: 1 | 2 | 3;
  soreness: 1 | 2 | 3;
  energy: 1 | 2 | 3;
  pain: boolean;
}

export interface BodyMeasurement {
  id?: number;
  date: string;
  weight?: number;
  chest?: number;
  shoulders?: number;
  waist?: number;
  arms?: number;
  thighs?: number;
  calves?: number;
  note?: string;
}

export interface ProgressPhoto {
  id?: number;
  date: string;
  view: 'front' | 'side' | 'back';
  blob: Blob;
  width: number;
  height: number;
  note?: string;
}

export interface PersonalRecord {
  id?: number;
  exerciseId: string;
  recordType: 'max-reps' | 'max-hold' | 'session-volume';
  value: number;
  date: string;
  sessionId: string;
}

/** Per-exercise progression state for the user. */
export interface ProgressionState {
  exerciseId: string;
  /** current working target */
  target: [number, number];
  sets: number;
  /** ready-to-advance suggestion, set by the engine */
  suggestion?: { type: 'reps' | 'sets' | 'tempo' | 'variation' | 'deload' | 'hold'; message: string; toExerciseId?: string };
  updatedAt: number;
}

export interface UserPreferences {
  id: 'prefs';
  units: 'metric' | 'imperial';
  sound: boolean;
  haptics: boolean;
  voice: boolean;
  reducedMotion: 'system' | 'on' | 'off';
  keepAwake: boolean;
  defaultRest: number;
  notifications: {
    enabled: boolean;
    workoutReminders: boolean;
    reminderTime: string; // HH:MM
    missionUpdates: boolean;
    rankUpdates: boolean;
    weeklySummary: boolean;
    restDayReminders: boolean;
    quietStart: string;
    quietEnd: string;
  };
  coachEndpoint?: string;
  introSeen: boolean;
  onboarded: boolean;
  rankXp: number[]; // configurable thresholds
  cardStyle: string;
}

// ---------------------------------------------------------------------------
// Ranks & gamification
// ---------------------------------------------------------------------------

export type XpReason =
  | 'workout'
  | 'conditioning'
  | 'set'
  | 'exercise'
  | 'weekly-target'
  | 'pr'
  | 'phase'
  | 'consistency'
  | 'assessment'
  | 'mission';

export interface XpEvent {
  /** idempotency key — the same key can never be awarded twice */
  key: string;
  reason: XpReason;
  amount: number;
  at: number;
  label: string;
  sessionId?: string;
  /** local day the event belongs to (for daily caps) */
  day: string;
}

export interface RankEvent {
  id?: number;
  fromRank: number;
  toRank: number;
  at: number;
  xpAt: number;
  shown: boolean;
}

export interface MissionState {
  id: string; // e.g. d:2026-12-21:workout
  scope: 'daily' | 'weekly';
  period: string;
  title: string;
  detail: string;
  goal: number;
  progress: number;
  xp: number;
  done: boolean;
  completedAt?: number;
}

export interface Achievement {
  id: string;
  unlockedAt: number;
}

export interface NotificationLog {
  key: string;
  at: number;
}
