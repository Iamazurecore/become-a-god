import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Plus, RefreshCw, Repeat, Search, Trash2 } from 'lucide-react';
import { db } from '@/db/db';
import { CATEGORY_LABEL, EXERCISES, EXERCISE_MAP, MUSCLE_GROUP, defaultTarget, formatTarget, inCategory } from '@/data/exercises';
import type { Category, MuscleGroup, Prescription, WorkoutTemplate } from '@/domain/types';
import { useProfile } from '@/hooks/useData';
import { uid } from '@/lib/id';
import { cooldownFor, estimateMinutes, warmupFor } from '@/services/programmeGenerator';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { Button, Chip, Field, IconButton, PageHeader, Section, Sheet, Stepper, cx, inputCls } from '@/components/ui';
import { useToast } from '@/components/Toast';

function groupsOf(items: Prescription[]): MuscleGroup[] {
  const g = new Set<MuscleGroup>();
  items.forEach((i) => EXERCISE_MAP[i.exerciseId]?.primary.forEach((m) => g.add(MUSCLE_GROUP[m])));
  return [...g];
}

function Picker({ open, onClose, onPick, initialCategory }: { open: boolean; onClose: () => void; onPick: (id: string) => void; initialCategory?: Category }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Category | 'all'>(initialCategory ?? 'all');
  useEffect(() => {
    setCat(initialCategory ?? 'all');
  }, [initialCategory, open]);
  const list = useMemo(
    () =>
      EXERCISES.filter((e) => e.category !== 'mobility' || cat === 'mobility')
        .filter((e) => cat === 'all' || inCategory(e, cat))
        .filter((e) => !q || e.name.toLowerCase().includes(q.toLowerCase())),
    [q, cat],
  );
  return (
    <Sheet open={open} onClose={onClose} title="Choose exercise">
      <label className="relative block">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-dim" />
        <input className={cx(inputCls, 'pl-10')} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} data-autofocus />
      </label>
      <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
        {(['all', 'chest', 'shoulders', 'arms', 'back', 'abs', 'core', 'legs', 'full-body', 'conditioning', 'mobility'] as const).map((c) => (
          <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
            {c === 'all' ? 'All' : CATEGORY_LABEL[c]}
          </Chip>
        ))}
      </div>
      <div className="mt-3 space-y-1.5">
        {list.map((e) => (
          <button key={e.id} onClick={() => onPick(e.id)} className="card-ash flex w-full items-center gap-3 p-2 pr-4 text-left active:opacity-70">
            <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-coal">
              <ExerciseFigure exercise={e} playing={false} label={false} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[16px]">{e.name}</div>
              <div className="text-[13px] text-mute capitalize">{e.level}</div>
            </div>
            <Plus size={16} className="text-dim" />
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export default function RoutineEditor() {
  const { id = 'new' } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const profile = useProfile();
  const [t, setT] = useState<WorkoutTemplate | null>(null);
  const [pick, setPick] = useState<{ mode: 'add' } | { mode: 'replace'; index: number } | null>(null);
  const [edit, setEdit] = useState<number | null>(null);
  const [orig, setOrig] = useState<WorkoutTemplate | null>(null);

  useEffect(() => {
    if (t) return;
    if (id === 'new') {
      const add = params.get('add');
      const items: Prescription[] = add && EXERCISE_MAP[add] ? [{ exerciseId: add, sets: 3, target: defaultTarget(EXERCISE_MAP[add]), rest: EXERCISE_MAP[add].rest }] : [];
      setT({ id: uid('t_'), name: 'My routine', focus: 'Custom routine', kind: 'strength', groups: groupsOf(items), warmup: [], cooldown: [], items, custom: true, updatedAt: Date.now() });
    } else {
      void db.templates.get(id).then(async (x) => {
        if (!x) return nav('/workouts', { replace: true });
        // show the live (progressed) targets rather than the original template values
        const states = await db.progression.bulkGet(x.items.map((i) => i.exerciseId));
        const live = { ...x, items: x.items.map((it, i) => (x.intervals || !states[i] ? it : { ...it, target: states[i]!.target, sets: states[i]!.sets })) };
        setOrig(structuredClone(live));
        setT(structuredClone(live));
      });
    }
  }, [id, t, params, nav]);

  if (!t) return null;
  const isInterval = !!t.intervals;
  const update = (patch: Partial<WorkoutTemplate>) => setT({ ...t, ...patch });
  const setItem = (i: number, patch: Partial<Prescription>) => update({ items: t.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
  const move = (i: number, d: -1 | 1) => {
    const items = [...t.items];
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    update({ items });
  };

  const onPick = (exerciseId: string) => {
    const e = EXERCISE_MAP[exerciseId];
    if (!pick || !e) return;
    const rx: Prescription = isInterval ? { exerciseId, sets: 1, target: t.items[0]?.target ?? [30, 30], rest: t.intervals!.rest } : { exerciseId, sets: e.sets[0], target: defaultTarget(e), rest: e.rest, tempo: e.tempo };
    if (pick.mode === 'add') update({ items: [...t.items, rx] });
    else update({ items: t.items.map((it, j) => (j === pick.index ? { ...rx, sets: isInterval ? 1 : it.sets } : it)) });
    setPick(null);
  };

  const save = async () => {
    if (!t.name.trim()) return toast('Give the routine a name.', 'danger');
    if (t.kind !== 'mobility' && !t.items.length) return toast('Add at least one exercise.', 'danger');
    const groups = t.kind === 'mobility' ? t.groups : groupsOf(t.items);
    const p = profile ?? undefined;
    const next: WorkoutTemplate = {
      ...t,
      groups,
      warmup: t.warmup.length ? t.warmup : p ? warmupFor(groups, t.kind, p) : [],
      cooldown: t.cooldown.length ? t.cooldown : cooldownFor(groups),
      updatedAt: Date.now(),
    };
    await db.templates.put(next);
    // manual edits to sets/targets become the new progression baseline
    if (!next.intervals) {
      for (const it of next.items) {
        const before = orig?.items.find((o) => o.exerciseId === it.exerciseId);
        const changed = !before || before.sets !== it.sets || before.target[0] !== it.target[0] || before.target[1] !== it.target[1];
        if (!changed) continue;
        const st = await db.progression.get(it.exerciseId);
        await db.progression.put({ exerciseId: it.exerciseId, target: it.target, sets: it.sets, suggestion: st?.suggestion, updatedAt: Date.now() });
      }
    }
    toast('Saved.', 'accent');
    nav(`/workouts/t/${next.id}`, { replace: true });
  };

  const regenerateWarmup = () => {
    if (!profile) return;
    const groups = groupsOf(t.items);
    update({ warmup: warmupFor(groups, t.kind, profile), cooldown: cooldownFor(groups) });
    toast('Warm-up and cool-down matched to the muscles in this workout.');
  };

  const editing = edit !== null ? t.items[edit] : null;
  const editingEx = editing ? EXERCISE_MAP[editing.exerciseId] : null;

  return (
    <div>
      <PageHeader back title={id === 'new' ? 'New routine' : 'Edit workout'} right={<Button size="sm" onClick={save}>Save</Button>} />
      <div className="px-5 tab:px-0">
        <div className="mt-6 grid gap-3">
          <Field label="Name">
            <input className={inputCls} value={t.name} onChange={(e) => update({ name: e.target.value })} />
          </Field>
          <Field label="Focus">
            <input className={inputCls} value={t.focus} onChange={(e) => update({ focus: e.target.value })} />
          </Field>
        </div>
        <div className="mt-3 text-[13px] text-mute">Estimated ~{estimateMinutes(t)} min</div>

        {isInterval && t.intervals && (
          <Section title="Intervals">
            <div className="card grid grid-cols-3 gap-2 p-4">
              {(['work', 'rest', 'rounds'] as const).map((k) => (
                <label key={k} className="text-center">
                  <span className="eyebrow">{k}</span>
                  <input
                    inputMode="numeric"
                    className={cx(inputCls, 'mt-2 text-center')}
                    value={t.intervals![k]}
                    onChange={(e) => {
                      const v = Math.max(k === 'rounds' ? 1 : 5, Number(e.target.value.replace(/\D/g, '')) || 0);
                      const intervals = { ...t.intervals!, [k]: v };
                      update({ intervals, items: t.items.map((it) => ({ ...it, target: [intervals.work, intervals.work], rest: intervals.rest })) });
                    }}
                  />
                </label>
              ))}
            </div>
          </Section>
        )}

        <Section title="Exercises" action={<button className="-my-2.5 min-h-11 min-w-11 px-2 text-[17px] text-accent" onClick={() => setPick({ mode: 'add' })}>Add</button>}>
          <div className="space-y-2">
            {t.items.map((it, i) => {
              const e = EXERCISE_MAP[it.exerciseId];
              if (!e) return null;
              return (
                <div key={`${it.exerciseId}-${i}`} className="card-ash p-3">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-14 shrink-0 overflow-hidden rounded-lg bg-coal">
                      <ExerciseFigure exercise={e} playing={false} label={false} />
                    </div>
                    <button className="min-w-0 flex-1 text-left" onClick={() => !isInterval && setEdit(i)}>
                      <div className="text-[15px] font-semibold">{e.name}</div>
                      <div className="text-[13px] text-mute">{isInterval ? `${it.target[0]}s work` : `${it.sets} × ${formatTarget(e, it.target)} · rest ${it.rest}s`}</div>
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-end gap-1">
                    <IconButton label="Move up" className="h-9 w-9" onClick={() => move(i, -1)} disabled={i === 0}>
                      <ArrowUp size={16} />
                    </IconButton>
                    <IconButton label="Move down" className="h-9 w-9" onClick={() => move(i, 1)} disabled={i === t.items.length - 1}>
                      <ArrowDown size={16} />
                    </IconButton>
                    <IconButton label="Replace exercise" className="h-9 w-9" onClick={() => setPick({ mode: 'replace', index: i })}>
                      <Repeat size={16} />
                    </IconButton>
                    <IconButton label="Remove exercise" className="h-9 w-9" onClick={() => update({ items: t.items.filter((_, j) => j !== i) })}>
                      <Trash2 size={16} />
                    </IconButton>
                  </div>
                </div>
              );
            })}
            <Button variant="outline" block icon={<Plus size={16} />} onClick={() => setPick({ mode: 'add' })}>
              Add exercise
            </Button>
          </div>
        </Section>

        <Section title="Warm-up & cool-down" action={<button className="-my-2.5 flex min-h-11 items-center gap-1.5 px-2 text-[15px] text-accent" aria-label="Match warm-up to workout" onClick={regenerateWarmup}><RefreshCw size={15} /> Match</button>}>
          <div className="card p-4 text-[13px] text-mute">
            {t.warmup.length ? `${t.warmup.length} warm-up movements (${Math.round(t.warmup.reduce((a, w) => a + w.seconds, 0) / 60)} min)` : 'A warm-up will be generated on save.'}
            {' · '}
            {t.cooldown.length ? `${t.cooldown.length} cool-down movements` : 'Cool-down generated on save.'}
          </div>
        </Section>
        <div className="h-8" />
      </div>

      <Picker open={!!pick} onClose={() => setPick(null)} onPick={onPick} initialCategory={pick?.mode === 'replace' ? EXERCISE_MAP[t.items[pick.index]?.exerciseId]?.category : undefined} />

      <Sheet open={edit !== null} onClose={() => setEdit(null)} title={editingEx?.name ?? ''}>
        {editing && editingEx && edit !== null && (
          <div className="space-y-6">
            <div>
              <div className="eyebrow mb-2">Sets</div>
              <Stepper label="Sets" value={editing.sets} onChange={(v) => setItem(edit, { sets: Math.max(1, v) })} min={1} max={8} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={editingEx.measure === 'time' ? 'Min seconds' : 'Min reps'}>
                <input inputMode="numeric" className={inputCls} value={editing.target[0]} onChange={(e) => setItem(edit, { target: [Number(e.target.value.replace(/\D/g, '')) || 0, editing.target[1]] })} />
              </Field>
              <Field label={editingEx.measure === 'time' ? 'Max seconds' : 'Max reps'}>
                <input inputMode="numeric" className={inputCls} value={editing.target[1]} onChange={(e) => setItem(edit, { target: [editing.target[0], Number(e.target.value.replace(/\D/g, '')) || 0] })} />
              </Field>
            </div>
            <div>
              <div className="eyebrow mb-2">Rest between sets</div>
              <Stepper label="Rest seconds" value={editing.rest} onChange={(v) => setItem(edit, { rest: v })} min={0} max={300} step={15} unit="seconds" />
            </div>
            <Field label="Tempo (optional)" hint="e.g. 3-1-1 = 3 s down, 1 s pause, 1 s up">
              <input className={inputCls} value={editing.tempo ?? ''} onChange={(e) => setItem(edit, { tempo: e.target.value || undefined })} />
            </Field>
            <p className="text-[13px] text-dim">Programme targets are also adjusted automatically by the progression engine as you improve.</p>
            <Button block onClick={() => setEdit(null)}>
              Done
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
