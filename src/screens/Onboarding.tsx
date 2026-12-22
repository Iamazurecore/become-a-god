import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Pause, Play, RotateCcw } from 'lucide-react';
import type { Equipment, Goal, Level, Limitation, UserProfile } from '@/domain/types';
import { Button, Chip, Field, IconButton, OptionCard, Segmented, Stepper, cx, inputCls } from '@/components/ui';
import { useProfile, usePrefs } from '@/hooks/useData';
import { applyAssessment, updatePrefs } from '@/services/appService';
import { generateProgramme, estimateMinutes } from '@/services/programmeGenerator';
import { EXERCISE_MAP, EQUIPMENT_LABEL } from '@/data/exercises';
import { WEEKDAYS_SHORT, WEEKDAYS, formatClock } from '@/lib/date';
import { Logo } from '@/components/Logo';
import { useToast } from '@/components/Toast';

const STEPS = ['Welcome', 'About you', 'Experience', 'Ability', 'Schedule', 'Health', 'Equipment', 'Goals', 'Your plan'] as const;

const GOALS: { id: Goal; label: string }[] = [
  { id: 'athletic', label: 'Athletic physique' },
  { id: 'definition', label: 'Muscle definition' },
  { id: 'chest', label: 'Chest development' },
  { id: 'shoulders', label: 'Shoulder development' },
  { id: 'arms', label: 'Arm development' },
  { id: 'abs', label: 'Visible abs' },
  { id: 'core', label: 'Strong core' },
  { id: 'legs', label: 'Leg development' },
  { id: 'stamina', label: 'Stamina' },
  { id: 'strength', label: 'Overall strength' },
];

const LIMITS: { id: Limitation; label: string; desc: string }[] = [
  { id: 'wrists', label: 'Wrists', desc: 'Pain or stiffness when weight-bearing on hands.' },
  { id: 'shoulders', label: 'Shoulders', desc: 'Pain overhead or in deep pushing positions.' },
  { id: 'knees', label: 'Knees', desc: 'Pain during squats, lunges or stairs.' },
  { id: 'lower-back', label: 'Lower back', desc: 'Back pain with bending or lying exercises.' },
  { id: 'neck', label: 'Neck', desc: 'Avoid inversions and neck loading.' },
  { id: 'no-jumping', label: 'No jumping', desc: 'Joints, neighbours below, or preference.' },
];

const EQUIP: Equipment[] = ['backpack', 'band', 'chair', 'step', 'table', 'sliders'];

function blankProfile(): UserProfile {
  return {
    id: 'me',
    name: '',
    fitnessLevel: 'beginner',
    experience: 'none',
    pushupMax: 0,
    squatMax: 10,
    plankSeconds: 20,
    stamina: 2,
    trainingDays: [0, 1, 3, 4],
    sessionMinutes: 45,
    limitations: [],
    equipment: ['chair'],
    goals: ['athletic', 'definition', 'stamina'],
    createdAt: Date.now(),
    assessedAt: Date.now(),
  };
}

/** Conservative: the lower of self-rating and tested level, so the app never assumes you're fitter than you are. */
function derivedLevel(p: UserProfile): Level {
  const score = (p.pushupMax >= 25 ? 2 : p.pushupMax >= 10 ? 1 : 0) + (p.squatMax >= 40 ? 2 : p.squatMax >= 20 ? 1 : 0) + (p.plankSeconds >= 90 ? 2 : p.plankSeconds >= 45 ? 1 : 0);
  const tested: Level = score >= 5 ? 'advanced' : score >= 2 ? 'intermediate' : 'beginner';
  const order: Level[] = ['beginner', 'intermediate', 'advanced'];
  return order[Math.min(order.indexOf(tested), order.indexOf(p.fitnessLevel))];
}

function PlankTimer({ onUse }: { onUse: (s: number) => void }) {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(0);
  useEffect(() => {
    if (!running) return;
    startRef.current = Date.now() - elapsed * 1000;
    const id = setInterval(() => setElapsed((Date.now() - startRef.current) / 1000), 200);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  return (
    <div className="card-ash mt-3 flex items-center justify-between gap-3 p-3">
      <div className="font-display num text-[28px]">{formatClock(elapsed)}</div>
      <div className="flex gap-2">
        <IconButton label={running ? 'Pause timer' : 'Start timer'} onClick={() => setRunning((r) => !r)} className={running ? '' : 'bg-lime text-lime-ink hover:bg-lime'}>
          {running ? <Pause size={18} /> : <Play size={18} />}
        </IconButton>
        <IconButton
          label="Reset timer"
          onClick={() => {
            setRunning(false);
            setElapsed(0);
          }}
        >
          <RotateCcw size={18} />
        </IconButton>
        <Button
          size="sm"
          variant="ghost"
          className="h-11"
          disabled={elapsed < 1}
          onClick={() => {
            setRunning(false);
            onUse(Math.round(elapsed));
          }}
        >
          Use
        </Button>
      </div>
    </div>
  );
}

export function Onboarding({ mode }: { mode: 'initial' | 'reassess' }) {
  const existing = useProfile();
  const prefs = usePrefs();
  const nav = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<UserProfile>(blankProfile);
  const [units, setUnits] = useState<'metric' | 'imperial'>(prefs.units);
  const [saving, setSaving] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (!loaded.current && existing) {
      setP({ ...existing });
      loaded.current = true;
      if (mode === 'reassess') setStep(1);
    }
  }, [existing, mode]);

  const set = <K extends keyof UserProfile>(k: K, v: UserProfile[K]) => setP((x) => ({ ...x, [k]: v }));
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((a) => a !== v) : [...arr, v]);

  const preview = useMemo(() => (step === STEPS.length - 1 ? generateProgramme({ ...p, fitnessLevel: derivedLevel(p) }) : null), [step, p]);

  const valid = (() => {
    if (step === 4) return p.trainingDays.length >= 2;
    if (step === 7) return p.goals.length >= 1;
    return true;
  })();

  const finish = async () => {
    setSaving(true);
    try {
      await updatePrefs({ units });
      await applyAssessment({ ...p, fitnessLevel: derivedLevel(p), assessedAt: Date.now(), createdAt: existing?.createdAt ?? Date.now() }, mode === 'reassess');
      toast(mode === 'reassess' ? 'Programme updated from your new assessment.' : 'Your programme is ready.', 'lime');
      nav('/', { replace: true });
    } catch (e) {
      toast(`Could not save: ${(e as Error).message}`, 'danger');
      setSaving(false);
    }
  };

  // unit helpers
  const toDisplayH = (cm?: number) => (cm === undefined ? '' : units === 'metric' ? String(Math.round(cm)) : String(Math.round(cm / 2.54)));
  const fromDisplayH = (v: string) => (v === '' ? undefined : units === 'metric' ? Number(v) : Number(v) * 2.54);
  const toDisplayW = (kg?: number) => (kg === undefined ? '' : units === 'metric' ? String(Math.round(kg * 10) / 10) : String(Math.round(kg * 2.20462)));
  const fromDisplayW = (v: string) => (v === '' ? undefined : units === 'metric' ? Number(v) : Number(v) / 2.20462);

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-safe">
      <div className="flex items-center justify-between gap-3 pt-2">
        {step > 0 && !(mode === 'reassess' && step === 1) ? (
          <IconButton label="Previous step" onClick={() => setStep((s) => s - 1)}>
            <ChevronLeft size={20} />
          </IconButton>
        ) : mode === 'reassess' ? (
          <IconButton label="Cancel" onClick={() => nav(-1)}>
            <ChevronLeft size={20} />
          </IconButton>
        ) : (
          <Logo size={26} />
        )}
        <div className="flex flex-1 gap-1 px-2" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <div key={s} className={cx('h-1 flex-1 rounded-full transition-colors', i <= step ? 'bg-lime' : 'bg-ash-3')} />
          ))}
        </div>
        <span className="eyebrow num w-10 text-right">
          {step + 1}/{STEPS.length}
        </span>
      </div>

      <div className="flex-1 py-8" key={step}>
        {step === 0 && (
          <div>
            <div className="eyebrow text-lime">Personal fitness assessment</div>
            <h1 className="font-display mt-3 text-[40px] uppercase">Let’s build your programme.</h1>
            <p className="mt-4 text-[15px] leading-relaxed text-mute">
              A few honest answers and three quick tests. Your programme starts where you actually are — not where you wish you were — and progresses only when you prove you’re ready.
            </p>
            <div className="mt-8">
              <Field label="What should we call you? (optional)">
                <input className={inputCls} value={p.name} onChange={(e) => set('name', e.target.value)} placeholder="Name" autoComplete="given-name" />
              </Field>
            </div>
            <p className="mt-6 text-[12px] leading-relaxed text-dim">Everything stays on this device. Nothing is uploaded.</p>
          </div>
        )}

        {step === 1 && (
          <div>
            <h1 className="font-display text-[32px] uppercase">About you</h1>
            <p className="mt-2 text-[14px] text-mute">Used to personalise your plan and track change over time. All optional.</p>
            <div className="mt-6">
              <Segmented label="Units" value={units} onChange={setUnits} options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }]} />
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3">
              <Field label="Age">
                <input inputMode="numeric" className={inputCls} value={p.age ?? ''} onChange={(e) => set('age', e.target.value ? Number(e.target.value.replace(/\D/g, '')) : undefined)} />
              </Field>
              <Field label={units === 'metric' ? 'Height (cm)' : 'Height (in)'}>
                <input inputMode="decimal" className={inputCls} value={toDisplayH(p.heightCm)} onChange={(e) => set('heightCm', fromDisplayH(e.target.value.replace(/[^\d.]/g, '')))} />
              </Field>
              <Field label={units === 'metric' ? 'Weight (kg)' : 'Weight (lb)'}>
                <input inputMode="decimal" className={inputCls} value={toDisplayW(p.weightKg)} onChange={(e) => set('weightKg', fromDisplayW(e.target.value.replace(/[^\d.]/g, '')))} />
              </Field>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h1 className="font-display text-[32px] uppercase">Experience</h1>
            <div className="eyebrow mt-6 mb-3">Workout experience</div>
            <div className="flex flex-col gap-2">
              <OptionCard selected={p.experience === 'none'} onClick={() => set('experience', 'none')} title="New to training" description="Little or no structured exercise recently." />
              <OptionCard selected={p.experience === 'some'} onClick={() => set('experience', 'some')} title="Some experience" description="Trained on and off, or returning after a break." />
              <OptionCard selected={p.experience === 'regular'} onClick={() => set('experience', 'regular')} title="Train regularly" description="Consistent training for 6+ months." />
            </div>
            <div className="eyebrow mt-8 mb-3">How fit do you feel right now?</div>
            <Segmented
              label="Current fitness level"
              value={p.fitnessLevel}
              onChange={(v) => set('fitnessLevel', v)}
              options={[
                { value: 'beginner', label: 'Beginner' },
                { value: 'intermediate', label: 'Intermediate' },
                { value: 'advanced', label: 'Advanced' },
              ]}
            />
            <p className="mt-3 text-[12px] text-dim">We use whichever is more conservative: this rating or your test results.</p>
          </div>
        )}

        {step === 3 && (
          <div>
            <h1 className="font-display text-[32px] uppercase">Ability tests</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-mute">Do each test fresh, with good form, stopping when form breaks. Estimates are fine — you can re-assess any time.</p>
            <div className="card mt-6 p-5">
              <div className="eyebrow">Max push-ups (full, from toes)</div>
              <div className="mt-3">
                <Stepper label="Push-ups" value={p.pushupMax} onChange={(v) => set('pushupMax', v)} max={150} unit="reps" />
              </div>
              <p className="mt-2 text-center text-[12px] text-dim">Can’t do one yet? Leave it at 0 — you’ll start with wall or incline push-ups.</p>
            </div>
            <div className="card mt-3 p-5">
              <div className="eyebrow">Max bodyweight squats (thighs to parallel)</div>
              <div className="mt-3">
                <Stepper label="Squats" value={p.squatMax} onChange={(v) => set('squatMax', v)} max={300} unit="reps" />
              </div>
            </div>
            <div className="card mt-3 p-5">
              <div className="eyebrow">Forearm plank hold</div>
              <div className="mt-3">
                <Stepper label="Plank seconds" value={p.plankSeconds} onChange={(v) => set('plankSeconds', v)} max={600} step={5} unit="seconds" />
              </div>
              <PlankTimer onUse={(s) => set('plankSeconds', s)} />
            </div>
            <div className="card mt-3 p-5">
              <div className="eyebrow">Stamina</div>
              <div className="mt-3 flex flex-col gap-2">
                {[
                  [1, 'I get out of breath climbing one flight of stairs'],
                  [2, 'I can walk briskly for 20 minutes'],
                  [3, 'I can jog or do cardio for 15–20 minutes'],
                  [4, 'I can do 30 minutes of hard cardio'],
                  [5, 'I train high-intensity intervals comfortably'],
                ].map(([v, l]) => (
                  <OptionCard key={v} selected={p.stamina === v} onClick={() => set('stamina', v as UserProfile['stamina'])} title={l} />
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h1 className="font-display text-[32px] uppercase">Schedule</h1>
            <p className="mt-2 text-[14px] text-mute">Pick the days you can realistically train. 3–4 days is the sweet spot. Rest days never break your streak.</p>
            <div className="eyebrow mt-6 mb-3">Available days</div>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS_SHORT.map((d, i) => (
                <button
                  key={d}
                  aria-pressed={p.trainingDays.includes(i)}
                  aria-label={WEEKDAYS[i]}
                  onClick={() => set('trainingDays', toggle(p.trainingDays, i).sort())}
                  className={cx('flex h-16 flex-col items-center justify-center rounded-2xl border text-[13px] font-semibold transition', p.trainingDays.includes(i) ? 'border-lime bg-lime text-lime-ink' : 'border-line bg-coal text-mute')}
                >
                  {d}
                </button>
              ))}
            </div>
            {p.trainingDays.length < 2 && <p className="mt-2 text-[13px] text-warn">Choose at least two days.</p>}
            {p.trainingDays.length >= 6 && <p className="mt-2 text-[13px] text-mute">Extra days become conditioning and mobility sessions so you still recover.</p>}
            <div className="eyebrow mt-8 mb-3">Time per session</div>
            <Segmented
              label="Session length"
              value={p.sessionMinutes}
              onChange={(v) => set('sessionMinutes', v)}
              options={[20, 30, 45, 60].map((m) => ({ value: m, label: `${m} min` }))}
            />
          </div>
        )}

        {step === 5 && (
          <div>
            <h1 className="font-display text-[32px] uppercase">Injuries & limits</h1>
            <p className="mt-2 text-[14px] text-mute">Select anything that applies. Exercises that stress these areas will be avoided or replaced.</p>
            <div className="mt-6 flex flex-col gap-2">
              {LIMITS.map((l) => (
                <OptionCard key={l.id} multi selected={p.limitations.includes(l.id)} onClick={() => set('limitations', toggle(p.limitations, l.id))} title={l.label} description={l.desc} />
              ))}
            </div>
            <div className="mt-4">
              <Field label="Anything else? (optional)">
                <textarea className={cx(inputCls, 'h-24 py-3')} value={p.limitationNotes ?? ''} onChange={(e) => set('limitationNotes', e.target.value)} placeholder="e.g. old ankle sprain, left side" />
              </Field>
            </div>
            <div className="mt-6 rounded-2xl border border-warn/30 bg-warn/[0.06] p-4 text-[13px] leading-relaxed text-bone/85">
              <strong className="text-warn">Before you start:</strong> if you have a heart condition, chest pain, dizziness or fainting, high blood pressure, are pregnant, or are recovering from injury or surgery, check with a doctor or physiotherapist first. Stop any exercise that causes sharp pain, chest pain, dizziness or unusual breathlessness.
            </div>
          </div>
        )}

        {step === 6 && (
          <div>
            <h1 className="font-display text-[32px] uppercase">Equipment</h1>
            <p className="mt-2 text-[14px] text-mute">Everything works with no equipment. A loaded backpack or a band unlocks proper pulling and biceps work, which bodyweight alone can’t fully cover.</p>
            <div className="mt-6 flex flex-col gap-2">
              {EQUIP.map((e) => (
                <OptionCard key={e} multi selected={p.equipment.includes(e)} onClick={() => set('equipment', toggle(p.equipment, e))} title={EQUIPMENT_LABEL[e]} />
              ))}
            </div>
            <p className="mt-4 text-[12px] text-dim">A wall, floor space and a towel are assumed.</p>
          </div>
        )}

        {step === 7 && (
          <div>
            <h1 className="font-display text-[32px] uppercase">Your goals</h1>
            <p className="mt-2 text-[14px] text-mute">Choose everything that matters. The programme always keeps a balanced, athletic base.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {GOALS.map((g) => (
                <Chip key={g.id} active={p.goals.includes(g.id)} onClick={() => set('goals', toggle(p.goals, g.id))}>
                  {g.label}
                </Chip>
              ))}
            </div>
            {p.goals.includes('abs') && (
              <div className="mt-6 rounded-2xl border border-line bg-coal p-4 text-[13px] leading-relaxed text-mute">
                <strong className="text-bone">An honest note on visible abs:</strong> ab training builds the muscle, but whether it shows depends mostly on overall body-fat level — driven by nutrition, total activity, sleep and genetics. Crunches do not burn belly fat specifically. Expect months, not weeks.
              </div>
            )}
          </div>
        )}

        {step === 8 && preview && (
          <div>
            <div className="eyebrow text-lime">Programme generated</div>
            <h1 className="font-display mt-2 text-[30px] uppercase">{preview.programme.name}</h1>
            <p className="mt-3 text-[14px] leading-relaxed text-mute">
              Starting level: <span className="font-semibold capitalize text-bone">{derivedLevel(p)}</span>. Built from your tests, schedule, equipment and limits.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              {preview.programme.schedule.map((tid, i) => {
                const t = preview.templates.find((x) => x.id === tid);
                const opt = preview.programme.optional.includes(i);
                return (
                  <div key={i} className="card-ash flex items-center gap-4 px-4 py-3">
                    <div className="w-10 text-[12px] font-semibold uppercase text-mute">{WEEKDAYS_SHORT[i]}</div>
                    <div className="min-w-0 flex-1">
                      <div className={cx('truncate text-[14px] font-semibold', !t && 'text-dim')}>{t ? t.name : 'Rest'}</div>
                      {t && <div className="truncate text-[12px] text-mute">{t.kind === 'strength' ? t.items.map((it) => EXERCISE_MAP[it.exerciseId]?.name).slice(0, 3).join(' · ') : t.focus}</div>}
                    </div>
                    {t && <div className="text-[12px] text-mute">{opt ? 'Optional' : `~${estimateMinutes(t)} min`}</div>}
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-[12px] leading-relaxed text-dim">You can swap, reorder or skip any exercise and build your own routines later.</p>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 bg-gradient-to-t from-ink via-ink to-transparent pb-safe pt-4">
        {step < STEPS.length - 1 ? (
          <Button size="lg" block disabled={!valid} onClick={() => setStep((s) => s + 1)}>
            {step === 0 ? 'Start assessment' : 'Continue'}
          </Button>
        ) : (
          <Button size="lg" block disabled={saving} onClick={finish}>
            {saving ? 'Building…' : mode === 'reassess' ? 'Update my programme' : 'Start my programme'}
          </Button>
        )}
      </div>
    </div>
  );
}
