import { EXERCISES, EXERCISE_MAP, GROUP_LABEL, MUSCLE_GROUP, formatTarget } from '@/data/exercises';
import { db } from '@/db/db';
import type { Exercise, MuscleGroup, Prescription, Programme, UserPreferences, UserProfile, WorkoutTemplate } from '@/domain/types';
import { addDays, dayKey, formatDay, startOfWeek } from '@/lib/date';
import { uid } from '@/lib/id';
import { RANKS, rankProgress } from '@/rank/rankDefinitions';
import { cooldownFor, isAllowed, warmupFor } from './programmeGenerator';
import { sessionOutcome } from './progression';
import { plannedStreak, rollingConsistency, totals, volumeByGroup, weeklyConsistency } from './stats';

/**
 * Local, rule-based coach. Every statement about the user is computed from their logged data;
 * when there is no data it says so. It never diagnoses, and red-flag symptoms always get a
 * stop-and-seek-help response before anything else.
 */

export interface CoachReply {
  text: string;
  routine?: WorkoutTemplate;
  links?: { label: string; to: string }[];
}

export interface CoachCtx {
  profile: UserProfile;
  programme: Programme | null;
  prefs: UserPreferences;
}

const RED_FLAGS = /(chest pain|chest pressure|tight(ness)? (in|across) (my )?chest|heart (racing|pounding)|palpitation|faint|passed out|black(ed)? out|dizz|light.?headed|can'?t breathe|short(ness)? of breath|breathless at rest|numb|tingl|pins and needles|sharp pain|shooting pain|swollen|swelling|pop(ped)? |snap(ped)? |injur|torn|tear(ed)? |sprain|joint pain|severe pain)/i;
const CARDIAC = /(chest pain|chest pressure|tight(ness)? (in|across) (my )?chest|heart (racing|pounding)|palpitation|faint|passed out|black(ed)? out|can'?t breathe)/i;

const GROUP_WORDS: [RegExp, MuscleGroup][] = [
  [/chest|pec/i, 'chest'],
  [/shoulder|delt/i, 'shoulders'],
  [/arm|bicep|tricep/i, 'arms'],
  [/back|lat|posture/i, 'back'],
  [/\babs?\b|abdominal|six.?pack/i, 'abs'],
  [/core|plank|stabil/i, 'core'],
  [/leg|quad|glute|hamstring|calf|calves/i, 'legs'],
  [/cardio|stamina|conditioning|endurance|hiit/i, 'stamina'],
];

const TARGET_SETS: Record<MuscleGroup, number> = { chest: 10, shoulders: 10, arms: 8, back: 10, abs: 8, core: 8, legs: 12, stamina: 6 };

function findExercises(text: string): Exercise[] {
  const t = text.toLowerCase();
  const hits = EXERCISES.map((e) => {
    const name = e.name.toLowerCase();
    const core = name.replace(/\(.*?\)/g, '').trim();
    let score = 0;
    if (t.includes(core)) score = core.length + 10;
    else {
      const words = core.split(/[\s-]+/).filter((w) => w.length > 3);
      const matched = words.filter((w) => t.includes(w.replace(/s$/, '')));
      if (words.length && matched.length === words.length) score = matched.join('').length;
    }
    return { e, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  // drop hits that are substrings of a better hit
  const out: Exercise[] = [];
  for (const h of hits) if (!out.some((o) => o.name.toLowerCase().includes(h.e.name.toLowerCase().replace(/\(.*?\)/g, '').trim()))) out.push(h.e);
  return out;
}

function list(items: string[]) {
  return items.map((i) => `• ${i}`).join('\n');
}

export async function coachReply(text: string, ctx: CoachCtx): Promise<CoachReply> {
  const q = text.trim();
  const lower = q.toLowerCase();

  // ---- 1. safety first ----
  if (RED_FLAGS.test(q)) {
    if (CARDIAC.test(q)) {
      return {
        text:
          'Stop exercising now and rest. Chest pain or pressure, fainting, a racing or irregular heartbeat, or struggling to breathe can be signs of a medical emergency.\n\nIf symptoms are severe, don’t go away within a few minutes, or come with pain spreading to the arm, jaw or back, sweating or nausea — call 999 (or your local emergency number) now. Otherwise contact NHS 111 or your GP before training again.\n\nI can’t assess symptoms — please get checked by a professional.',
      };
    }
    return {
      text:
        'Stop the exercise that causes it and don’t train through sharp pain, swelling, numbness or tingling. Normal muscle soreness (a dull ache 1–3 days after training) is different from pain in a joint or pain that is sharp, sudden or getting worse.\n\nIf it is severe, came with a pop or snap, or affects movement, get it assessed — a GP, physiotherapist or NHS 111 in the UK. I can’t diagnose injuries. In the meantime you can mark it in your readiness check and choose exercises that don’t load that area — or rest.',
      links: [{ label: 'Re-assess limitations', to: '/profile/assessment' }],
    };
  }

  const today = dayKey();
  const sessions = await db.sessions.toArray();
  const done = sessions.filter((s) => s.status === 'completed');
  const hasData = done.length > 0;
  const noDataNote = 'You haven’t logged any completed workouts yet, so I don’t have training data to analyse. Complete a session and ask again.';

  // ---- 2. neglected muscle groups ----
  if (/neglect|imbalanc|missing|lagging|not training|undertrain|balance|what should i (train|focus)/i.test(lower)) {
    if (!hasData) return { text: noDataNote };
    const logs = await db.exerciseLogs.where('date').between(addDays(today, -13), today, true, true).toArray();
    const v = volumeByGroup(logs);
    const groups = (['chest', 'shoulders', 'arms', 'back', 'abs', 'core', 'legs'] as MuscleGroup[]).map((g) => ({ g, sets: v[g], pct: v[g] / (TARGET_SETS[g] * 2) }));
    const low = groups.filter((x) => x.pct < 0.5).sort((a, b) => a.pct - b.pct);
    const lines = groups.map((x) => `${GROUP_LABEL[x.g]}: ${x.sets} sets (${Math.round(x.pct * 100)}% of a typical 2-week target)`);
    const recs = low.slice(0, 3).map((x) => {
      const e = EXERCISES.filter((e) => e.primary.some((m) => MUSCLE_GROUP[m] === x.g) && isAllowed(e, ctx.profile, true) && e.level === ctx.profile.fitnessLevel).slice(0, 2);
      return `${GROUP_LABEL[x.g]} → ${e.map((y) => y.name).join(' or ') || 'see the library'}`;
    });
    return {
      text: `Logged working sets over the last 14 days:\n${list(lines)}\n\n${low.length ? `Under-trained relative to a balanced athletic split:\n${list(recs)}` : 'Your volume is reasonably balanced across groups. Keep it up.'}\n\nThis is training volume, not a measure of muscle growth.`,
      links: low.length ? [{ label: 'Build a routine for these', to: '/workouts/edit/new' }] : undefined,
    };
  }

  // ---- 3. progression ----
  if (/progress(ion)?|ready|level up|next level|harder|plateau|stuck|overload/i.test(lower) && !/photo|measure/i.test(lower)) {
    if (!hasData) return { text: noDataNote + '\n\nHow progression works: when you hit the top of your target on every set with good form and effort ≤3/5 in two sessions in a row, the target rises. Then sets increase, then a harder variation is suggested.' };
    const states = await db.progression.toArray();
    const lines: string[] = [];
    const near: string[] = [];
    for (const s of states) {
      const e = EXERCISE_MAP[s.exerciseId];
      if (!e) continue;
      if (s.suggestion && s.suggestion.type !== 'hold') lines.push(`${e.name}: ${s.suggestion.message}`);
      const last = (await db.exerciseLogs.where('exerciseId').equals(e.id).toArray()).sort((a, b) => b.date.localeCompare(a.date))[0];
      if (last && sessionOutcome(last, s.target) === 'clean' && !s.suggestion) near.push(`${e.name} — hit ${formatTarget(e, s.target)} cleanly last time; one more clean session progresses it.`);
    }
    return {
      text: `${lines.length ? `Current progression:\n${list(lines)}` : 'No pending progressions right now.'}${near.length ? `\n\nClose to progressing:\n${list(near.slice(0, 5))}` : ''}\n\nIf you feel stuck: log effort honestly (4–5/5 means near your limit), slow the lowering phase to 3 seconds, and prioritise sleep. Plateaus of 2–3 weeks are normal.`,
    };
  }

  // ---- 4. recovery ----
  if (/recover|sore|doms|tired|fatigue|exhausted|sleep|rest day|overtrain|burn.?out|deload/i.test(lower)) {
    const recent = done.filter((s) => s.date >= addDays(today, -6));
    const readiness = sessions.filter((s) => s.readiness).sort((a, b) => b.startedAt - a.startedAt).slice(0, 3);
    const lowCount = readiness.filter((s) => s.readiness!.sleep === 1 || s.readiness!.energy === 1 || s.readiness!.soreness === 3).length;
    const rpe = recent.filter((s) => s.rpe).map((s) => s.rpe!);
    const avgRpe = rpe.length ? rpe.reduce((a, b) => a + b, 0) / rpe.length : null;
    const notes: string[] = [];
    notes.push(`Sessions in the last 7 days: ${recent.length}.`);
    if (avgRpe !== null) notes.push(`Average session effort: ${avgRpe.toFixed(1)}/5.`);
    if (readiness.length) notes.push(`Low-recovery check-ins in your last ${readiness.length} sessions: ${lowCount}.`);
    const advice =
      lowCount >= 2 || (avgRpe !== null && avgRpe >= 4.3)
        ? 'Signs point to accumulated fatigue. Take an extra rest day or swap your next session for Recovery & Mobility, keep sets 1–2 reps short of failure for a week, and prioritise 7–9 hours of sleep.'
        : 'Nothing in your logs suggests overreaching. Muscle soreness 24–72 h after a new or harder session is normal and usually fades with light movement.';
    return {
      text: `${hasData ? list(notes) + '\n\n' : ''}${advice}\n\nRest days are part of the programme — they never break your streak. If soreness is in a joint, sharp, or lasts more than a few days, get it checked.`,
      links: [{ label: 'Recovery session', to: '/workouts' }],
    };
  }

  // ---- 5. compare two exercises ----
  const found = findExercises(q);
  if (found.length >= 2 && /differen|vs\.?|versus|compare|better|or /i.test(lower)) {
    const [a, b] = found;
    const row = (e: Exercise) =>
      `${e.name} — ${e.level}, difficulty ${e.difficulty}/10. Primary: ${e.primary.map((m) => m.replace('-', ' ')).join(', ')}. ${e.equipment.includes('none') ? 'No equipment.' : `Needs: ${e.equipment.join(', ')}.`}`;
    const shared = a.primary.filter((m) => b.primary.includes(m));
    return {
      text: `${row(a)}\n\n${row(b)}\n\n${shared.length ? `Both primarily train ${shared.map((m) => m.replace('-', ' ')).join(', ')}. ` : 'They target different primary muscles. '}${a.difficulty < b.difficulty ? `${a.name} is the easier option; ${b.name} is a progression.` : a.difficulty > b.difficulty ? `${b.name} is the easier option; ${a.name} is a progression.` : 'They are similar in difficulty.'}\n\n${a.summary}\n${b.summary}`,
      links: [
        { label: a.name, to: `/library/${a.id}` },
        { label: b.name, to: `/library/${b.id}` },
      ],
    };
  }

  // ---- 6. form help ----
  if (found.length >= 1 && /form|how (do|to|should)|technique|correct|properly|cue|feel|wrist|elbow|knee|back hurt/i.test(lower)) {
    const e = found[0];
    return {
      text: `${e.name}\n\nSet-up: ${e.start}\n\n${e.steps.map((s, i) => `${i + 1}. ${s.t} — ${s.d}`).join('\n')}\n\nBreathing: ${e.breathing}\nAlignment: ${e.alignment}\n\nAvoid:\n${list(e.mistakes.slice(0, 4))}`,
      links: [{ label: 'Open demonstration', to: `/library/${e.id}` }],
    };
  }
  if (found.length === 1 && /what (is|are)|explain|tell me about|works?|muscles?/i.test(lower)) {
    const e = found[0];
    return { text: `${e.name}: ${e.summary}\n\n${e.involvement}`, links: [{ label: 'Open exercise', to: `/library/${e.id}` }] };
  }

  // ---- 7. build a routine ----
  if (/routine|workout for|create|build|make me|plan for|session for|give me a/i.test(lower)) {
    const groups = GROUP_WORDS.filter(([re]) => re.test(lower)).map(([, g]) => g);
    const minutes = Number(lower.match(/(\d{1,3})\s*(min|minute)/)?.[1] ?? ctx.profile.sessionMinutes);
    const want: MuscleGroup[] = groups.length ? groups : ['chest', 'back', 'legs', 'core'];
    const per = Math.max(2, Math.round(Math.min(8, Math.max(3, Math.floor(minutes / 5))) / want.length));
    const items: Prescription[] = [];
    const states = await db.progression.toArray();
    for (const g of want) {
      const pool = EXERCISES.filter((e) => e.category !== 'mobility' && MUSCLE_GROUP[e.primary[0]] === g && isAllowed(e, ctx.profile, true));
      // prefer exercises already in your progression (known level), then those at your level
      const ranked = pool.sort((a, b) => {
        const sa = states.some((s) => s.exerciseId === a.id) ? 0 : a.level === ctx.profile.fitnessLevel ? 1 : 2;
        const sb = states.some((s) => s.exerciseId === b.id) ? 0 : b.level === ctx.profile.fitnessLevel ? 1 : 2;
        return sa - sb || a.difficulty - b.difficulty;
      });
      for (const e of ranked) {
        if (items.length >= 8 || items.filter((i) => MUSCLE_GROUP[EXERCISE_MAP[i.exerciseId].primary[0]] === g).length >= per) break;
        if (items.some((i) => i.exerciseId === e.id)) continue;
        const st = states.find((s) => s.exerciseId === e.id);
        items.push({ exerciseId: e.id, sets: st?.sets ?? (ctx.profile.fitnessLevel === 'beginner' ? 2 : 3), target: st?.target ?? ((e.measure === 'time' ? e.seconds : e.reps) as [number, number]), rest: e.rest });
      }
    }
    if (!items.length) return { text: 'I couldn’t find exercises matching that with your equipment and limitations. Try naming muscle groups, e.g. “20 minute chest and triceps routine”.' };
    const routine: WorkoutTemplate = {
      id: uid('t_'),
      name: `${want.map((g) => GROUP_LABEL[g]).join(' & ')} · ${minutes} min`,
      focus: 'Coach-built routine',
      kind: 'strength',
      groups: want,
      warmup: warmupFor(want, 'strength', ctx.profile),
      items,
      cooldown: cooldownFor(want),
      custom: true,
      updatedAt: Date.now(),
    };
    return {
      text: `Here’s a ${minutes}-minute ${want.map((g) => GROUP_LABEL[g].toLowerCase()).join(' & ')} routine using your equipment, limitations and current targets:\n${list(items.map((i) => `${EXERCISE_MAP[i.exerciseId].name} — ${i.sets} × ${formatTarget(EXERCISE_MAP[i.exerciseId], i.target)}`))}\n\nSave it to My routines to start it or edit it.`,
      routine,
    };
  }

  // ---- 8. abs / fat loss ----
  if (/six.?pack|visible abs|belly fat|lose fat|fat loss|lose weight|cut|shred|lean/i.test(lower)) {
    return {
      text:
        'Honest answer: ab exercises build the abdominal muscles, but they don’t burn fat from your stomach specifically — fat is lost across the whole body. Whether abs are visible depends mostly on overall body-fat level, which is driven by a sustained, moderate calorie deficit, total daily activity, sleep and genetics.\n\nWhat helps most:\n• Keep strength training (it preserves muscle while you lose fat)\n• A modest calorie deficit you can sustain — not crash dieting\n• Protein at every meal\n• Daily steps and the conditioning sessions\n• Patience: expect months, not weeks\n\nFor personal nutrition targets, a registered dietitian is the right professional.',
      links: [{ label: 'Why spot reduction doesn’t work (NSCA)', to: '/profile/references' }],
    };
  }

  // ---- 9. nutrition ----
  if (/protein|diet|nutrition|eat|food|calorie|supplement|creatine/i.test(lower)) {
    return {
      text:
        'General guidance (not personal advice):\n• Build meals around a protein source, vegetables, wholegrains and some healthy fats\n• Spread protein across the day; it supports muscle repair after training\n• Hydrate before, during and after sessions\n• Most people don’t need supplements to make progress with bodyweight training\n\nFor specific calorie or protein targets — especially with any health condition — speak to a registered dietitian or your GP.',
    };
  }

  // ---- 10. personal records ----
  if (/\bprs?\b|record|personal best|best set|strongest/i.test(lower)) {
    const recs = await db.records.toArray();
    if (!recs.length) return { text: 'No records yet — your first session for each exercise sets the baseline.' };
    const best = new Map<string, { v: number; t: string; d: string }>();
    for (const r of recs) if (r.recordType !== 'session-volume' && (!best.has(r.exerciseId) || r.value > best.get(r.exerciseId)!.v)) best.set(r.exerciseId, { v: r.value, t: r.recordType, d: r.date });
    const lines = [...best.entries()].slice(0, 12).map(([id, b]) => `${EXERCISE_MAP[id]?.name}: ${b.v}${b.t === 'max-hold' ? 's' : ' reps'} (${formatDay(b.d)})`);
    return { text: `Your best good-form sets:\n${list(lines)}`, links: [{ label: 'All records', to: '/progress/records' }] };
  }

  // ---- 11. rank / XP ----
  if (/\brank|\bxp\b|level up|promot/i.test(lower)) {
    let total = 0;
    await db.xp.each((e) => (total += e.amount));
    const rp = rankProgress(total, ctx.prefs.rankXp);
    return {
      text: `You are ${RANKS[rp.rank].name} with ${total.toLocaleString('en-GB')} XP.${rp.next !== null ? ` ${rp.toNext.toLocaleString('en-GB')} XP to ${RANKS[rp.rank + 1].name}.` : ' Maximum rank reached.'}\n\nThe fastest honest route is simply completing planned sessions: a typical strength session earns 200–400 XP, and completing your weekly target adds 150.`,
      links: [{ label: 'Rank profile', to: '/rank' }],
    };
  }

  // ---- 12. summary ----
  if (/how am i|summary|stats|overview|this week|doing|status|report|consisten|streak|missed/i.test(lower)) {
    if (!hasData) return { text: noDataNote };
    const t = totals(sessions);
    const wk = weeklyConsistency(ctx.programme, sessions, today);
    const r = rollingConsistency(ctx.programme, sessions, 28, today);
    const streak = plannedStreak(ctx.programme, sessions, today);
    const weekLogs = await db.exerciseLogs.where('date').between(startOfWeek(today), today, true, true).toArray();
    const v = volumeByGroup(weekLogs);
    const top = (Object.entries(v) as [MuscleGroup, number][]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return {
      text: list([
        `${t.workouts} workouts completed in total · ${t.minutes} minutes · ${t.reps.toLocaleString('en-GB')} reps`,
        `This week: ${wk.completedRequired}/${wk.planned} planned sessions done`,
        r.planned ? `Last 4 weeks: ${Math.round(r.pct * 100)}% of planned sessions completed` : 'Not enough history for a 4-week consistency figure yet',
        `Planned-session streak: ${streak.count}`,
        top.length ? `Most trained this week: ${top.map(([g, n]) => `${GROUP_LABEL[g]} (${n} sets)`).join(', ')}` : 'No sets logged yet this week',
      ]),
    };
  }

  // ---- 13. help ----
  return {
    text:
      'I can analyse your logged training and help with:\n• “What muscle groups am I neglecting?”\n• “Am I ready to progress?”\n• “How do I do a pike push-up properly?”\n• “Difference between diamond and close-grip push-ups”\n• “Build me a 20 minute chest and triceps routine”\n• “I’m really sore — should I train?”\n• “How am I doing this week?”\n\nI only use data you’ve logged and I can’t diagnose medical issues.',
  };
}

/** Compact, anonymous training summary sent to an optional user-hosted AI endpoint. */
export async function buildRemoteContext(ctx: CoachCtx) {
  const sessions = await db.sessions.toArray();
  const today = dayKey();
  const logs = await db.exerciseLogs.where('date').between(addDays(today, -13), today, true, true).toArray();
  const states = await db.progression.toArray();
  return {
    level: ctx.profile.fitnessLevel,
    goals: ctx.profile.goals,
    limitations: ctx.profile.limitations,
    equipment: ctx.profile.equipment,
    trainingDays: ctx.profile.trainingDays.length,
    totals: totals(sessions),
    weekly: weeklyConsistency(ctx.programme, sessions, today),
    volume14d: volumeByGroup(logs),
    targets: states.map((s) => ({ exercise: EXERCISE_MAP[s.exerciseId]?.name, sets: s.sets, target: s.target })),
  };
}
