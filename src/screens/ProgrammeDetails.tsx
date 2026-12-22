import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ClipboardCheck } from 'lucide-react';
import { db } from '@/db/db';
import { useProgramme, useTemplates } from '@/hooks/useData';
import { WEEKDAYS, dayKey } from '@/lib/date';
import { estimateMinutes } from '@/services/programmeGenerator';
import { phaseName, programmePhase, rollingConsistency } from '@/services/stats';
import { Button, Card, Empty, PageHeader, ProgressBar, Section, Sheet, Toggle, cx } from '@/components/ui';
import { useToast } from '@/components/Toast';

export default function ProgrammeDetails() {
  const programme = useProgramme();
  const templates = useTemplates();
  const nav = useNavigate();
  const toast = useToast();
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? [];
  const [editDay, setEditDay] = useState<number | null>(null);

  if (programme === undefined) return null;
  if (!programme)
    return (
      <div>
        <PageHeader back title="Programme" />
        <div className="px-5">
          <Empty title="No active programme" action={<Button onClick={() => nav('/profile/assessment')}>Run assessment</Button>} />
        </div>
      </div>
    );

  const phase = programmePhase(programme, dayKey());
  const rolling = rollingConsistency(programme, sessions, 28);
  const tmap = new Map(templates.map((t) => [t.id, t]));

  const setDay = async (day: number, tid: string | null, optional?: boolean) => {
    const schedule = [...programme.schedule];
    schedule[day] = tid;
    let opt = programme.optional.filter((d) => d !== day);
    if (tid && optional) opt = [...opt, day];
    await db.programmes.put({ ...programme, schedule, optional: opt });
    toast('Schedule updated.');
  };

  return (
    <div>
      <PageHeader back eyebrow="Active programme" title={programme.name} sub={programme.description} />
      <div className="px-5 lg:px-0">
        <Card className="mt-6">
          <div className="flex items-end justify-between">
            <div>
              <div className="eyebrow">Phase {phase.phase}</div>
              <div className="font-display mt-1 text-[24px] uppercase">{phaseName(phase.phase)}</div>
            </div>
            <div className="text-right text-[13px] text-mute">
              Week {phase.week} of {phase.weeks}
              <div className="capitalize">{programme.level}</div>
            </div>
          </div>
          <ProgressBar value={phase.week / phase.weeks} className="mt-4" label="Phase progress" />
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-[13px]">
            <div>
              <div className="text-mute">4-week adherence</div>
              <div className="font-display num mt-1 text-[22px]">{rolling.planned ? `${Math.round(rolling.pct * 100)}%` : '—'}</div>
            </div>
            <div>
              <div className="text-mute">Days in programme</div>
              <div className="font-display num mt-1 text-[22px]">{phase.daysIn + 1}</div>
            </div>
          </div>
          <p className="mt-4 text-[12px] leading-relaxed text-dim">Each 4-week phase completed with at least 75% of planned sessions earns phase XP. Re-assess at the end of a phase to recalibrate.</p>
        </Card>

        <Section title="Weekly schedule" action={<span className="text-[12px] text-dim">Tap a day to change</span>}>
          <div className="card divide-y divide-line overflow-hidden">
            {programme.schedule.map((tid, i) => {
              const t = tid ? tmap.get(tid) : undefined;
              return (
                <button key={i} onClick={() => setEditDay(i)} className="flex w-full items-center gap-4 px-4 py-3.5 text-left transition hover:bg-ash">
                  <div className="w-24 text-[13px] font-semibold text-mute">{WEEKDAYS[i]}</div>
                  <div className="min-w-0 flex-1">
                    <div className={cx('truncate text-[14px] font-medium', !t && 'text-dim')}>{t?.name ?? 'Rest'}</div>
                    {t && <div className="text-[12px] text-dim">{programme.optional.includes(i) ? 'Optional' : 'Required'} · ~{estimateMinutes(t)} min</div>}
                  </div>
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="Progression rules">
          <Card>
            <ul className="space-y-3">
              {programme.progressionRules.map((r) => (
                <li key={r} className="flex gap-3 text-[14px] leading-relaxed">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-lime" />
                  {r}
                </li>
              ))}
            </ul>
          </Card>
        </Section>

        <Section title="Sessions">
          <div className="card divide-y divide-line overflow-hidden">
            {templates
              .filter((t) => programme.schedule.includes(t.id))
              .map((t) => (
                <Link key={t.id} to={`/workouts/t/${t.id}`} className="flex items-center justify-between px-4 py-3.5 hover:bg-ash">
                  <span className="text-[14px] font-medium">{t.name}</span>
                  <span className="text-[12px] text-mute">{t.items.length || t.warmup.length} exercises</span>
                </Link>
              ))}
          </div>
        </Section>

        <Button variant="outline" block className="mt-8" icon={<ClipboardCheck size={18} />} onClick={() => nav('/profile/assessment')}>
          Re-assess & regenerate programme
        </Button>
        <p className="mt-2 px-1 text-center text-[12px] text-dim">Your history, records, XP and custom routines are kept.</p>
      </div>

      <Sheet open={editDay !== null} onClose={() => setEditDay(null)} title={editDay !== null ? WEEKDAYS[editDay] : ''}>
        {editDay !== null && (
          <>
            <div className="card -mx-1 divide-y divide-line overflow-hidden">
              <button onClick={() => { void setDay(editDay, null); setEditDay(null); }} className={cx('flex w-full px-4 py-3.5 text-left hover:bg-ash', !programme.schedule[editDay] && 'text-lime')}>
                Rest day
              </button>
              {templates.map((t) => (
                <button key={t.id} onClick={() => { void setDay(editDay, t.id, programme.optional.includes(editDay)); setEditDay(null); }} className={cx('flex w-full flex-col px-4 py-3.5 text-left hover:bg-ash', programme.schedule[editDay] === t.id && 'text-lime')}>
                  <span className="text-[14px] font-medium">{t.name}</span>
                  <span className="text-[12px] text-mute">{t.custom ? 'My routine' : t.focus}</span>
                </button>
              ))}
            </div>
            {programme.schedule[editDay] && (
              <Toggle
                checked={programme.optional.includes(editDay)}
                onChange={(v) => setDay(editDay, programme.schedule[editDay], v)}
                label="Optional session"
                description="Optional sessions never count against your streak or weekly target."
              />
            )}
          </>
        )}
      </Sheet>
    </div>
  );
}
