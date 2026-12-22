import { EXERCISE_MAP, defaultTarget, familyMembers } from '@/data/exercises';
import type {
  Equipment,
  Exercise,
  Level,
  Limitation,
  MuscleGroup,
  Prescription,
  Programme,
  UserProfile,
  WarmItem,
  WorkoutTemplate,
} from '@/domain/types';
import { uid } from '@/lib/id';

/**
 * Builds a personalised starting programme from the assessment.
 *
 * Principles (see References in Settings):
 *  - each major muscle group trained ≥2×/week where days allow (frequency meta-analysis)
 *  - ~10+ weekly sets for priority groups once established (volume meta-analysis)
 *  - bodyweight work taken close to failure in moderate–high rep ranges builds muscle
 *    comparably to heavier loads (load meta-analysis)
 *  - variation chosen so the target rep range is achievable on day one
 */

export interface GenerateResult {
  programme: Programme;
  templates: WorkoutTemplate[];
  initialTargets: Record<string, { target: [number, number]; sets: number }>;
}

const CAUTION_FOR: Record<Limitation, string> = {
  wrists: 'wrists',
  shoulders: 'shoulders',
  knees: 'knees',
  'lower-back': 'lower-back',
  neck: 'neck',
  'no-jumping': 'jumping',
};

export function isAllowed(e: Exercise, profile: Pick<UserProfile, 'equipment' | 'limitations'>, strict = false): boolean {
  const eq = new Set<Equipment>(['none', 'wall', 'towel', ...profile.equipment]);
  if (!e.equipment.every((x) => eq.has(x))) return false;
  const blocked = profile.limitations.map((l) => CAUTION_FOR[l]);
  if (blocked.includes('jumping') && e.impact === 'high') return false;
  if (strict && e.cautions.some((c) => blocked.includes(c))) return false;
  // advanced inversions are never auto-assigned with neck or shoulder issues
  if ((profile.limitations.includes('neck') || profile.limitations.includes('shoulders')) && e.cautions.includes('neck')) return false;
  return true;
}

function pickFamily(family: string, desiredTier: number, profile: UserProfile): Exercise | undefined {
  const members = familyMembers(family).filter((e) => isAllowed(e, profile));
  if (!members.length) return undefined;
  let best = members[0];
  for (const m of members) if ((m.tier ?? 0) <= desiredTier) best = m;
  // if user has a caution for this exercise, step one tier back when possible
  const blocked = profile.limitations.map((l) => CAUTION_FOR[l]);
  if (best.cautions.some((c) => blocked.includes(c))) {
    const safer = members.filter((m) => (m.tier ?? 0) < (best.tier ?? 0) && !m.cautions.some((c) => blocked.includes(c)));
    if (safer.length) best = safer[safer.length - 1];
  }
  return best;
}

export function pushTier(p: UserProfile): number {
  const n = p.pushupMax;
  if (n <= 0) return p.experience === 'none' ? 1 : 2;
  if (n < 8) return 3;
  if (n < 15) return 4;
  if (n < 25) return 5;
  if (n < 40) return 6;
  return 7;
}
export function squatTier(p: UserProfile): number {
  const n = p.squatMax;
  if (n < 5) return 1;
  if (n < 25) return 2;
  if (n < 40) return 3;
  return 4;
}
export function coreTier(p: UserProfile): number {
  const s = p.plankSeconds;
  if (s < 20) return 1;
  if (s < 30) return 2;
  if (s < 45) return 3;
  if (s < 90) return 4;
  return 5;
}

function levelSets(level: Level, main: boolean): number {
  if (level === 'beginner') return main ? 3 : 2;
  if (level === 'intermediate') return 3;
  return main ? 4 : 3;
}

/** Initial target based on assessment numbers when the exercise is the one they were tested on. */
function targetFor(e: Exercise, p: UserProfile): [number, number] {
  const base = defaultTarget(e);
  const fit = (max: number): [number, number] => {
    const lo = Math.max(base[0] > 5 ? 3 : 2, Math.round(max * 0.5));
    const hi = Math.max(lo + 3, Math.round(max * 0.75));
    return [Math.min(lo, base[1] - 2), Math.min(hi, base[1])];
  };
  if (e.id === 'pushup' && p.pushupMax >= 8) return fit(p.pushupMax);
  if (e.id === 'squat' && p.squatMax >= 5) return fit(p.squatMax);
  if (e.family === 'plank' && e.measure === 'time' && p.plankSeconds > 0) {
    const lo = Math.max(15, Math.round((p.plankSeconds * 0.6) / 5) * 5);
    return [Math.min(lo, base[1] - 10), Math.min(Math.max(lo + 10, Math.round((p.plankSeconds * 0.85) / 5) * 5), base[1])];
  }
  if (p.fitnessLevel === 'beginner') return [base[0], Math.max(base[0] + 2, Math.round((base[0] + base[1]) / 2))];
  return base;
}

function rx(e: Exercise | undefined, p: UserProfile, main = false, note?: string): Prescription | null {
  if (!e) return null;
  return { exerciseId: e.id, sets: levelSets(p.fitnessLevel, main), target: targetFor(e, p), rest: main ? Math.max(e.rest, 75) : e.rest, tempo: e.tempo, note };
}

const W = (exerciseId: string, seconds: number, note?: string): WarmItem => ({ exerciseId, seconds, note });

export function warmupFor(groups: MuscleGroup[], kind: 'strength' | 'conditioning' | 'mobility', p: UserProfile): WarmItem[] {
  const noJump = p.limitations.includes('no-jumping');
  const pulse = noJump ? W('march-in-place', 60, 'Easy pace, gradually build') : W('step-jacks', 60, 'Gradually build the pace');
  const upper = groups.some((g) => g === 'chest' || g === 'shoulders' || g === 'arms' || g === 'back');
  const lower = groups.includes('legs');
  const items: WarmItem[] = [W('march-in-place', 60, 'Light pulse raiser'), pulse];
  if (upper) items.push(W('arm-circles', 30), W('shoulder-rolls', 20), W('scapular-pushup', 30, 'Slow, controlled'), W('plank-to-down-dog', 40));
  if (lower) items.push(W('hip-circles', 30), W('leg-swings', 40, '20 s each leg'), W('glute-bridge', 30), W('squat', 30, 'Easy half-depth squats'));
  if (kind === 'conditioning') items.push(W('inchworm', 40), W('worlds-greatest-stretch', 40));
  if (!upper && !lower && kind !== 'conditioning') items.push(W('cat-cow', 40));
  return items;
}

export function cooldownFor(groups: MuscleGroup[]): WarmItem[] {
  const upper = groups.some((g) => g === 'chest' || g === 'shoulders' || g === 'arms' || g === 'back');
  const lower = groups.includes('legs');
  const items: WarmItem[] = [W('march-in-place', 60, 'Easy walking pace to bring heart rate down')];
  if (upper) items.push(W('chest-stretch', 40, '20 s each side'), W('cross-body-stretch', 40, '20 s each side'));
  if (lower) items.push(W('hip-flexor-stretch', 60, '30 s each side'), W('hamstring-stretch', 60, '30 s each side'), W('calf-stretch', 40, '20 s each side'));
  if (groups.includes('abs') || groups.includes('core')) items.push(W('childs-pose', 40));
  items.push(W('controlled-breathing', 60));
  return items;
}

function tmpl(name: string, focus: string, groups: MuscleGroup[], items: (Prescription | null)[], p: UserProfile): WorkoutTemplate {
  return {
    id: uid('t_'),
    name,
    focus,
    kind: 'strength',
    groups,
    warmup: warmupFor(groups, 'strength', p),
    items: items.filter((x): x is Prescription => !!x),
    cooldown: cooldownFor(groups),
    updatedAt: Date.now(),
  };
}

export function estimateMinutes(t: WorkoutTemplate): number {
  const warm = [...t.warmup, ...t.cooldown].reduce((s, w) => s + w.seconds, 0);
  if (t.intervals) {
    const per = t.items.length * (t.intervals.work + t.intervals.rest);
    return Math.round((warm + per * t.intervals.rounds) / 60);
  }
  let main = 0;
  for (const it of t.items) {
    const e = EXERCISE_MAP[it.exerciseId];
    if (!e) continue;
    const work = e.measure === 'time' ? it.target[1] * (e.perSide ? 2 : 1) : it.target[1] * 3.2 * (e.perSide ? 2 : 1);
    main += it.sets * (work + 15) + (it.sets - 1) * it.rest + 30;
  }
  return Math.round((warm + main) / 60);
}

/** Trim a template to fit the user's preferred session length. */
function fitToTime(t: WorkoutTemplate, minutes: number): WorkoutTemplate {
  const out = { ...t, items: t.items.map((i) => ({ ...i })) };
  let guard = 0;
  while (estimateMinutes(out) > minutes && guard++ < 40) {
    // first reduce accessory sets down to 2, then drop last accessory
    const acc = [...out.items].reverse().find((i) => i.sets > 2);
    if (acc) acc.sets -= 1;
    else if (out.items.length > 3) out.items.pop();
    else if (out.warmup.length > 4) out.warmup.splice(2, 1);
    else break;
  }
  return out;
}

function conditioningTemplate(p: UserProfile): WorkoutTemplate {
  const noJump = p.limitations.includes('no-jumping');
  const pick = (hi: string, lo: string) => (noJump || p.fitnessLevel === 'beginner' ? lo : hi);
  const items = [
    pick('jumping-jacks', 'step-jacks'),
    'mountain-climber',
    pick('high-knees', 'march-in-place'),
    pick('burpee', 'step-back-burpee'),
    ...(p.fitnessLevel !== 'beginner' ? [pick('skaters', 'skater-step'), 'shadow-boxing'] : ['shadow-boxing']),
  ];
  const intervals =
    p.fitnessLevel === 'beginner'
      ? { work: 20, rest: 40, rounds: p.stamina >= 3 ? 3 : 2 }
      : p.fitnessLevel === 'intermediate'
        ? { work: 30, rest: 30, rounds: 3 }
        : { work: 40, rest: 20, rounds: 4 };
  return {
    id: uid('t_'),
    name: 'Conditioning Intervals',
    focus: 'Stamina · Interval training',
    kind: 'conditioning',
    groups: ['stamina', 'core', 'legs'],
    warmup: warmupFor(['stamina'], 'conditioning', p),
    items: items.map((id) => ({ exerciseId: id, sets: 1, target: [intervals.work, intervals.work] as [number, number], rest: intervals.rest })),
    cooldown: cooldownFor(['legs']),
    intervals,
    updatedAt: Date.now(),
  };
}

function mobilityTemplate(): WorkoutTemplate {
  const w = (id: string, s: number, n?: string) => W(id, s, n);
  return {
    id: uid('t_'),
    name: 'Recovery & Mobility',
    focus: 'Light movement · Mobility · Core activation',
    kind: 'mobility',
    groups: ['core'],
    warmup: [
      w('march-in-place', 180, 'Light walking pace — or take a real 10-minute walk outside'),
      w('arm-circles', 30),
      w('shoulder-rolls', 30),
      w('cat-cow', 45),
      w('worlds-greatest-stretch', 60, '30 s each side'),
      w('hip-circles', 30),
      w('leg-swings', 40, '20 s each leg'),
      w('hamstring-stretch', 60, '30 s each side'),
      w('hip-flexor-stretch', 60, '30 s each side'),
      w('dead-bug', 45, 'Gentle core activation — slow and controlled'),
      w('bird-dog', 45, 'Gentle core activation'),
      w('childs-pose', 45),
      w('controlled-breathing', 90),
    ],
    items: [],
    cooldown: [],
    updatedAt: Date.now(),
  };
}

export function generateProgramme(p: UserProfile): GenerateResult {
  const push = pickFamily('push', pushTier(p), p);
  const pushHyper = pickFamily('push', Math.max(2, pushTier(p) - 1), p);
  const squat = pickFamily('squat', Math.min(2, squatTier(p)), p);
  const lungeT = squatTier(p) >= 2 ? pickFamily('squat', 3, p) : undefined;
  const single = squatTier(p) >= 3 ? pickFamily('squat', p.fitnessLevel === 'advanced' ? 5 : 4, p) : undefined;
  const core = pickFamily('core', coreTier(p), p);
  const coreB = pickFamily('core', Math.min(6, coreTier(p) + 1), p);
  const plank = pickFamily('plank', p.plankSeconds >= 30 ? 2 : 1, p);
  const glute = pickFamily('glute', p.fitnessLevel === 'beginner' ? 1 : p.equipment.includes('chair') ? 2 : 3, p);
  const calf = pickFamily('calf', p.fitnessLevel === 'advanced' ? 2 : 1, p);
  const pull = pickFamily('pull', p.fitnessLevel === 'beginner' ? 2 : 3, p);
  const curl = pickFamily('curl', p.equipment.includes('backpack') ? 2 : p.equipment.includes('band') ? 1 : 0, p);
  const triceps = pickFamily('triceps', pushTier(p) >= 5 ? 2 : 1, p);
  const tricepsB = pickFamily('triceps', pushTier(p) >= 6 ? 3 : pushTier(p) >= 4 ? 2 : 1, p);
  const vpush = pushTier(p) >= 4 && !p.limitations.includes('shoulders') ? pickFamily('vpush', pushTier(p) >= 7 ? 2 : 1, p) : EXERCISE_MAP['plank-to-down-dog'];
  const lateral = p.equipment.includes('band') ? EXERCISE_MAP['band-lateral-raise'] : p.equipment.includes('backpack') ? EXERCISE_MAP['backpack-lateral-raise'] : undefined;
  const ytw = EXERCISE_MAP['prone-y-raise'];
  const scap = EXERCISE_MAP['scapular-pushup'];
  const sidePlank = EXERCISE_MAP['side-plank'];
  const noJump = p.limitations.includes('no-jumping');
  const pick = (id: string, alt: string) => EXERCISE_MAP[noJump || p.fitnessLevel === 'beginner' ? alt : id];
  const pullOrPosture = pull ?? EXERCISE_MAP['prone-t-raise'];

  const upperA = tmpl(
    'Upper Body Strength',
    'Chest · Shoulders · Triceps · Back',
    ['chest', 'shoulders', 'arms', 'back', 'core'],
    [rx(push, p, true), rx(vpush, p, true), rx(pullOrPosture, p, true), rx(triceps, p), rx(scap, p), rx(plank, p)],
    p,
  );
  const lower = tmpl(
    'Lower Body & Core',
    'Quads · Glutes · Hamstrings · Calves · Abs',
    ['legs', 'abs', 'core'],
    [rx(squat, p, true), rx(lungeT, p, true), rx(single, p), rx(glute, p), rx(calf, p), rx(core, p), rx(sidePlank, p)],
    p,
  );
  const upperB = tmpl(
    'Upper Hypertrophy & Athletic',
    'Chest · Shoulders · Arms · Upper back',
    ['chest', 'shoulders', 'arms', 'back', 'abs'],
    [
      rx(p.fitnessLevel === 'beginner' ? pushHyper : EXERCISE_MAP['wide-pushup'], p, true),
      rx(pushTier(p) >= 5 ? EXERCISE_MAP['decline-pushup'] : push, p),
      rx(vpush, p),
      rx(lateral, p),
      rx(curl, p),
      rx(tricepsB, p),
      rx(ytw, p),
      rx(coreB, p),
    ],
    p,
  );
  const full = tmpl(
    'Full Body & Stamina',
    'Legs · Push · Core · Conditioning',
    ['legs', 'chest', 'core', 'stamina'],
    [
      rx(squatTier(p) >= 3 && !noJump && p.fitnessLevel !== 'beginner' ? EXERCISE_MAP['jump-squat'] : squat, p),
      rx(push, p),
      rx(EXERCISE_MAP['mountain-climber'], p),
      rx(pick('burpee', 'step-back-burpee'), p),
      rx(lungeT ?? EXERCISE_MAP['reverse-lunge'], p),
      rx(EXERCISE_MAP['forearm-plank'], p),
      rx(pick('jumping-jacks', 'step-jacks'), p),
    ],
    p,
  );
  const fullB = tmpl(
    'Full Body B',
    'Legs · Pull · Shoulders · Core',
    ['legs', 'back', 'shoulders', 'arms', 'abs'],
    [rx(lungeT ?? squat, p, true), rx(pullOrPosture, p, true), rx(vpush, p), rx(glute, p), rx(curl, p), rx(core, p), rx(calf, p)],
    p,
  );
  const fullA = tmpl(
    'Full Body A',
    'Push · Legs · Core',
    ['chest', 'legs', 'arms', 'core'],
    [rx(push, p, true), rx(squat, p, true), rx(triceps, p), rx(glute, p), rx(plank, p), rx(ytw, p)],
    p,
  );
  const cond = conditioningTemplate(p);
  const mob = mobilityTemplate();

  const days = [...p.trainingDays].sort((a, b) => a - b);
  const n = days.length;
  let strengthSeq: WorkoutTemplate[];
  if (n <= 2) strengthSeq = [fullA, fullB];
  else if (n === 3) strengthSeq = [upperA, lower, full];
  else strengthSeq = [upperA, lower, upperB, full];

  const schedule: (string | null)[] = Array(7).fill(null);
  const optional: number[] = [];
  const strengthDays = days.slice(0, Math.min(n, strengthSeq.length));
  strengthDays.forEach((d, i) => (schedule[d] = strengthSeq[i].id));
  const extra = days.slice(strengthSeq.length);
  if (extra[0] !== undefined) schedule[extra[0]] = cond.id;
  if (extra[1] !== undefined) schedule[extra[1]] = mob.id;
  // optional sessions on free days: one conditioning (if not already), one mobility
  const free = [0, 1, 2, 3, 4, 5, 6].filter((d) => schedule[d] === null);
  if (!extra.length && free.length >= 2 && n >= 3) {
    const condDay = free.includes(5) ? 5 : free[free.length - 1];
    schedule[condDay] = cond.id;
    optional.push(condDay);
  }
  const free2 = [0, 1, 2, 3, 4, 5, 6].filter((d) => schedule[d] === null);
  // a mobility day between two strength days is ideal
  const mobDay = free2.find((d) => d > 0 && d < 6 && schedule[d - 1] !== null) ?? (free2.length > 1 ? free2[0] : undefined);
  if (mobDay !== undefined && extra.length < 2) {
    schedule[mobDay] = mob.id;
    optional.push(mobDay);
  }

  const used = new Set(schedule.filter(Boolean) as string[]);
  const all = [fullA, fullB, upperA, lower, upperB, full, cond, mob].filter((t) => used.has(t.id));
  const templates = all.map((t) => (t.kind === 'strength' ? fitToTime(t, p.sessionMinutes) : t));

  const initialTargets: GenerateResult['initialTargets'] = {};
  for (const t of templates) for (const it of t.items) if (!initialTargets[it.exerciseId]) initialTargets[it.exerciseId] = { target: it.target, sets: it.sets };

  const programme: Programme = {
    id: uid('p_'),
    name: n >= 4 ? 'Ascension — 4-Day Athletic Split' : n === 3 ? 'Ascension — 3-Day Athletic Split' : 'Ascension — Full Body Foundation',
    description:
      'A progressive home programme built around an athletic physique: balanced chest, shoulder, arm, back, core and leg development plus conditioning. Exercises, sets and targets were chosen from your assessment and will progress as you prove each level.',
    goal: 'Athletic physique',
    level: p.fitnessLevel,
    startedAt: Date.now(),
    phaseWeeks: 4,
    schedule,
    optional,
    active: true,
    progressionRules: [
      'Hit the top of your rep or time target on every set, with good form and effort ≤ 3/5, in two consecutive sessions → target increases.',
      'At the top of an exercise’s rep range → add a set (up to 4), then a harder variation is suggested.',
      'Harder variations are only suggested, never forced — you accept them.',
      'Form breakdown, high effort (5/5) or missed sets → target holds.',
      'Two poor sessions in a row, or a clear drop in performance → targets are reduced (deload).',
      'Poor sleep, high soreness, low energy or pain in your pre-workout check → one set fewer per exercise and no progression that day.',
    ],
  };
  return { programme, templates, initialTargets };
}
