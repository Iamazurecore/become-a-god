import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Pencil, Play, Timer, Trash2 } from 'lucide-react';
import { db } from '@/db/db';
import { EXERCISE_MAP, GROUP_LABEL, formatTarget } from '@/data/exercises';
import type { Readiness } from '@/domain/types';
import { useProgramme } from '@/hooks/useData';
import { estimateMinutes } from '@/services/programmeGenerator';
import { startSession } from '@/services/sessionService';
import { unlockAudio } from '@/lib/feedback';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { ReadinessSheet } from '@/components/ReadinessSheet';
import { Button, Empty, IconButton, PageHeader, Section, Sheet, Tag } from '@/components/ui';
import { useToast } from '@/components/Toast';

export function TemplateDetail() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const programme = useProgramme();
  const t = useLiveQuery(() => db.templates.get(id ?? ''), [id]);
  const states = useLiveQuery(async () => (t ? await db.progression.bulkGet(t.items.map((i) => i.exerciseId)) : []), [t]);
  const [ready, setReady] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (params.get('start') === '1' && t) {
      setReady(true);
      params.delete('start');
      setParams(params, { replace: true });
    }
  }, [params, t, setParams]);

  if (t === undefined) return null;
  if (!t) return <div className="px-5 pt-safe"><PageHeader back title="Not found" /><Empty title="Workout not found" /></div>;

  const start = async (r: Readiness) => {
    unlockAudio();
    const sid = await startSession(t, programme ?? null, r);
    nav(`/play/${sid}`);
  };

  return (
    <div>
      <PageHeader
        back
        eyebrow={t.kind === 'conditioning' ? 'Conditioning' : t.kind === 'mobility' ? 'Recovery' : t.custom ? 'My routine' : 'Programme session'}
        title={t.name}
        sub={t.focus}
        right={
          <>
            {t.custom && (
              <IconButton label="Delete routine" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={18} />
              </IconButton>
            )}
            <IconButton label="Edit workout" onClick={() => nav(`/workouts/edit/${t.id}`)}>
              <Pencil size={18} />
            </IconButton>
          </>
        }
      />
      <div className="px-5 lg:px-0">
        <div className="mt-5 flex flex-wrap gap-2">
          <Tag tone="lime">
            <Timer size={12} /> ~{estimateMinutes(t)} min
          </Tag>
          {t.groups.map((g) => (
            <Tag key={g}>{GROUP_LABEL[g]}</Tag>
          ))}
        </div>

        {t.intervals && (
          <div className="card mt-5 grid grid-cols-3 gap-3 p-5 text-center">
            <div>
              <div className="font-display num text-[28px] text-lime">{t.intervals.work}s</div>
              <div className="text-[12px] text-mute">Work</div>
            </div>
            <div>
              <div className="font-display num text-[28px]">{t.intervals.rest}s</div>
              <div className="text-[12px] text-mute">Rest</div>
            </div>
            <div>
              <div className="font-display num text-[28px]">×{t.intervals.rounds}</div>
              <div className="text-[12px] text-mute">Rounds</div>
            </div>
          </div>
        )}

        <Section title={`Warm-up · ${Math.round(t.warmup.reduce((a, w) => a + w.seconds, 0) / 60)} min`}>
          <div className="card divide-y divide-line overflow-hidden">
            {t.warmup.map((w, i) => {
              const e = EXERCISE_MAP[w.exerciseId];
              return (
                <Link key={i} to={`/library/${w.exerciseId}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-ash">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px]">{e?.name}</div>
                    {w.note && <div className="truncate text-[12px] text-dim">{w.note}</div>}
                  </div>
                  <span className="num text-[13px] text-mute">{w.seconds}s</span>
                </Link>
              );
            })}
          </div>
        </Section>

        {t.items.length > 0 && (
          <Section title={t.intervals ? 'Intervals' : 'Main workout'}>
            <div className="space-y-2">
              {t.items.map((it, i) => {
                const e = EXERCISE_MAP[it.exerciseId];
                if (!e) return null;
                const st = states?.[i];
                const target = t.intervals ? it.target : (st?.target ?? it.target);
                const sets = t.intervals ? t.intervals.rounds : (st?.sets ?? it.sets);
                return (
                  <Link key={i} to={`/library/${e.id}`} className="card-ash flex items-center gap-4 p-3 pr-4 transition hover:border-line-2">
                    <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-coal">
                      <ExerciseFigure exercise={e} playing={false} label={false} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-semibold">{e.name}</div>
                      <div className="mt-0.5 text-[13px] text-mute">
                        {t.intervals ? `${it.target[0]}s work × ${sets} rounds` : `${sets} × ${formatTarget(e, target)}`}
                        {!t.intervals && ` · rest ${it.rest}s`}
                      </div>
                      {it.tempo && <div className="text-[12px] text-dim">Tempo {it.tempo}</div>}
                    </div>
                    <span className="num text-[12px] text-dim">{String(i + 1).padStart(2, '0')}</span>
                  </Link>
                );
              })}
            </div>
          </Section>
        )}

        {t.cooldown.length > 0 && (
          <Section title={`Cool-down · ${Math.round(t.cooldown.reduce((a, w) => a + w.seconds, 0) / 60)} min`}>
            <div className="card divide-y divide-line overflow-hidden">
              {t.cooldown.map((w, i) => (
                <Link key={i} to={`/library/${w.exerciseId}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-ash">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px]">{EXERCISE_MAP[w.exerciseId]?.name}</div>
                    {w.note && <div className="truncate text-[12px] text-dim">{w.note}</div>}
                  </div>
                  <span className="num text-[13px] text-mute">{w.seconds}s</span>
                </Link>
              ))}
            </div>
          </Section>
        )}

        <div className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-10 mt-8 lg:bottom-6">
          <Button size="lg" block className="glow-lime" icon={<Play size={18} fill="currentColor" />} onClick={() => setReady(true)}>
            Start workout
          </Button>
        </div>
      </div>
      <ReadinessSheet open={ready} onClose={() => setReady(false)} onStart={start} />
      <Sheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete routine?"
        footer={
          <Button
            variant="danger"
            block
            onClick={async () => {
              await db.templates.delete(t.id);
              toast('Routine deleted.');
              nav('/workouts', { replace: true });
            }}
          >
            Delete routine
          </Button>
        }
      >
        <p className="text-[14px] text-mute">Your workout history is kept. Only the routine template is removed.</p>
      </Sheet>
    </div>
  );
}
