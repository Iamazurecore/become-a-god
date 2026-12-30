import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, ChevronRight } from 'lucide-react';
import { db } from '@/db/db';
import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import { useProgramme, useTemplates } from '@/hooks/useData';
import { addDays, dayKey, startOfWeek, WEEKDAYS } from '@/lib/date';
import { applyVariation, dismissSuggestion } from '@/services/sessionService';
import { programmePhase } from '@/services/stats';
import { Button, NavList, PageHeader, cx } from '@/components/ui';
import { useToast } from '@/components/Toast';

export function WorkoutsHome() {
  const nav = useNavigate();
  const toast = useToast();
  const programme = useProgramme();
  const templates = useTemplates();
  const today = dayKey();
  const ws = startOfWeek(today);
  const sessions = useLiveQuery(() => db.sessions.where('date').between(ws, addDays(ws, 6), true, true).toArray(), [ws]) ?? [];
  const suggestion = useLiveQuery(() => db.progression.filter((p) => p.suggestion?.type === 'variation').first(), []);
  const phase = programmePhase(programme, today);
  const from = suggestion && EXERCISE_MAP[suggestion.exerciseId];
  const to = suggestion?.suggestion?.toExerciseId ? EXERCISE_MAP[suggestion.suggestion.toExerciseId] : undefined;

  return (
    <div>
      <PageHeader title="Workouts" />
      <div className="px-5 tab:px-0">
        {from && to && (
          <section className="card mt-6 p-5">
            <h2 className="text-[17px] font-semibold">Ready for {to.name}?</h2>
            <p className="mt-1 text-[15px] leading-snug text-mute">{suggestion?.suggestion?.message}</p>
            <div className="mt-4 flex gap-2">
              <Button
                className="flex-1"
                onClick={async () => {
                  await applyVariation(from.id, to.id);
                  toast(`${to.name} added to your programme.`, 'accent');
                }}
              >
                Upgrade
              </Button>
              <Button variant="ghost" className="flex-1" onClick={() => dismissSuggestion(from.id)}>
                Not yet
              </Button>
            </div>
          </section>
        )}

        <div className="panes mt-6">
        <ol className="card rows overflow-hidden" aria-label="This week">
          {Array.from({ length: 7 }, (_, i) => {
            const day = addDays(ws, i);
            const t = templates.find((x) => x.id === programme?.schedule[i]);
            const done = sessions.some((s) => s.date === day && s.status === 'completed');
            return (
              <li key={i}>
                <button onClick={() => t && nav(`/workouts/t/${t.id}`)} disabled={!t} className="flex min-h-[54px] w-full items-center gap-3 px-5 py-2.5 text-left transition enabled:active:bg-ash">
                  <span className={cx('w-11 shrink-0 text-[15px]', day === today ? 'font-semibold text-accent' : 'text-mute')}>{WEEKDAYS[i].slice(0, 3)}</span>
                  <span className={cx('min-w-0 flex-1 text-[17px]', !t && 'text-dim')}>{t ? t.name : 'Rest'}</span>
                  {done ? <Check size={20} strokeWidth={2.6} className="text-accent" aria-label="Done" /> : t && <ChevronRight size={18} className="text-dim" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ol>

        <NavList
          className="mt-6 two:mt-0"
          items={[
            { to: '/workouts/all', title: 'All workouts' },
            { to: '/library', title: 'Exercises', value: EXERCISES.length },
            ...(programme ? [{ to: '/workouts/programme', title: 'My programme', value: `Week ${phase.week} of ${phase.weeks}` }] : []),
          ]}
        />
        </div>
      </div>
    </div>
  );
}
