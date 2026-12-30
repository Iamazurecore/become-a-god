import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, ArrowDown, ArrowUp, ExternalLink, Plus, Wind } from 'lucide-react';
import { db } from '@/db/db';
import { EQUIPMENT_LABEL, EXERCISE_MAP, LEVEL_LABEL, MUSCLE_LABEL, SOURCES, defaultTarget, formatTarget } from '@/data/exercises';
import type { Exercise } from '@/domain/types';
import { useTemplates } from '@/hooks/useData';
import { ExerciseFigure, StartEndFrames } from '@/components/ExerciseFigure';
import { Button, Card, Empty, ListRow, PageHeader, Section, Segmented, Sheet, Tag, cx } from '@/components/ui';
import { useToast } from '@/components/Toast';

function MiniLink({ e, dir }: { e: Exercise; dir?: 'up' | 'down' }) {
  return (
    <Link to={`/library/${e.id}`} className="card-ash flex items-center gap-3 p-2.5 pr-4 transition active:opacity-70">
      <div className="h-12 w-14 shrink-0 overflow-hidden rounded-lg bg-coal">
        <ExerciseFigure exercise={e} playing={false} label={false} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[16px]">{e.name}</div>
        <div className="text-[12px] text-mute">{LEVEL_LABEL[e.level]}</div>
      </div>
      {dir === 'up' && <ArrowUp size={16} className="text-accent" />}
      {dir === 'down' && <ArrowDown size={16} className="text-mute" />}
    </Link>
  );
}

export function ExerciseDetail() {
  const { id = '' } = useParams();
  const e = EXERCISE_MAP[id];
  const nav = useNavigate();
  const toast = useToast();
  const templates = useTemplates();
  const records = useLiveQuery(() => db.records.where('exerciseId').equals(id).toArray(), [id]) ?? [];
  const state = useLiveQuery(() => db.progression.get(id), [id]);
  const [addOpen, setAddOpen] = useState(false);
  const [tab, setTab] = useState<'how' | 'muscles' | 'safety' | 'more'>('how');

  if (!e)
    return (
      <div>
        <PageHeader back title="Not found" />
        <div className="px-5">
          <Empty title="Exercise not found" />
        </div>
      </div>
    );

  const best = (t: string) => records.filter((r) => r.recordType === t).reduce((m, r) => Math.max(m, r.value), 0);
  const maxBest = best(e.measure === 'time' ? 'max-hold' : 'max-reps');
  const unit = e.measure === 'time' ? 's' : ' reps';

  const addTo = async (tid: string) => {
    const t = templates.find((x) => x.id === tid);
    if (!t) return;
    if (t.items.some((i) => i.exerciseId === e.id)) {
      toast('Already in that workout.');
      return;
    }
    await db.templates.put({
      ...t,
      items: [...t.items, { exerciseId: e.id, sets: e.sets[0], target: defaultTarget(e), rest: e.rest, tempo: e.tempo }],
      updatedAt: Date.now(),
    });
    toast(`Added to ${t.name}.`, 'accent');
    setAddOpen(false);
  };

  return (
    <div>
      <PageHeader back title={e.name} right={<Button size="sm" variant="ghost" icon={<Plus size={16} />} onClick={() => setAddOpen(true)}>Add</Button>} />
      <div className="px-5 md:px-0">
        <div className="relative mt-5 overflow-hidden rounded-[28px] bg-coal">
          <div className="relative aspect-[4/3] p-4">
            <ExerciseFigure exercise={e} />
          </div>
          <div className="absolute bottom-3 left-4 text-[11px] text-dim">Red shows the main working muscles</div>
        </div>


        {(state || maxBest > 0) && (
          <Card className="mt-3 flex items-center justify-between gap-4">
            <div>
              <div className="eyebrow">Your current target</div>
              <div className="mt-1 text-[15px] font-semibold">{state ? `${state.sets} × ${formatTarget(e, state.target)}` : '—'}</div>
            </div>
            <div className="text-right">
              <div className="eyebrow">Best set</div>
              <div className="mt-1 text-[15px] font-semibold text-accent">{maxBest ? `${maxBest}${unit}` : '—'}</div>
            </div>
          </Card>
        )}




        <div className="mt-5">
          <Segmented label="Exercise information" value={tab} onChange={setTab} options={[{ value: 'how', label: 'How to' }, { value: 'muscles', label: 'Muscles' }, { value: 'safety', label: 'Safety' }, { value: 'more', label: 'More' }]} />
        </div>
        {tab === 'how' && (
          <>
        <Card className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div>
            <div className="font-display num text-[22px]">
              {e.sets[0] === e.sets[1] ? e.sets[0] : `${e.sets[0]}–${e.sets[1]}`}
            </div>
            <div className="text-[12px] text-mute">Sets</div>
          </div>
          <div>
            <div className="font-display num text-[22px]">{formatTarget(e, defaultTarget(e)).replace(' / side', '')}</div>
            <div className="text-[12px] text-mute">{e.measure === 'time' ? 'Seconds' : 'Reps'}{e.perSide ? ' / side' : ''}</div>
          </div>
          <div>
            <div className="font-display num text-[22px]">{e.rest}s</div>
            <div className="text-[12px] text-mute">Rest</div>
          </div>
          {e.tempo && <div className="col-span-3 border-t border-line pt-3 text-[13px] text-mute">Tempo {e.tempo} (lower – pause – lift, seconds)</div>}
        </Card>
        <Section title="How to perform">
          <Card>
            <div className="eyebrow text-accent">Starting position</div>
            <p className="mt-1.5 text-[15px] leading-relaxed">{e.start}</p>
            <ol className="mt-5 space-y-4">
              {e.steps.map((s, i) => (
                <li key={i} className="flex gap-4">
                  <span className="font-display num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ash-2 text-[14px] text-accent">{i + 1}</span>
                  <div>
                    <div className="text-[15px] font-semibold">
                      {s.t}
                    </div>
                    <p className="mt-0.5 text-[14px] leading-relaxed text-mute">{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="card-ash p-4">
                <div className="eyebrow flex items-center gap-1.5">
                  <Wind size={13} /> Breathing
                </div>
                <p className="mt-1.5 text-[14px] leading-relaxed">{e.breathing}</p>
              </div>
              <div className="card-ash p-4">
                <div className="eyebrow">Body alignment</div>
                <p className="mt-1.5 text-[14px] leading-relaxed">{e.alignment}</p>
              </div>
            </div>
            <div className="mt-3 card-ash p-4">
              <div className="eyebrow">End position</div>
              <p className="mt-1.5 text-[14px] leading-relaxed">{e.end}</p>
            </div>
          </Card>
        </Section>
          </>
        )}
        {tab === 'muscles' && (
          <>
        <p className="mt-6 text-[17px] leading-relaxed text-mute">{e.summary}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Tag>{LEVEL_LABEL[e.level]}</Tag>
          <Tag>Difficulty {e.difficulty}/10</Tag>
          {e.equipment.map((q) => (
            <Tag key={q}>{EQUIPMENT_LABEL[q]}</Tag>
          ))}
          {e.impact === 'high' && <Tag tone="warn">High impact</Tag>}
          {e.perSide && <Tag>Each side</Tag>}
        </div>

        <Section title="Target muscles">
          <Card>
            <div className="flex flex-wrap gap-2">
              {e.primary.map((m) => (
                <Tag key={m} tone="accent">
                  Primary · {MUSCLE_LABEL[m]}
                </Tag>
              ))}
              {e.secondary.map((m) => (
                <Tag key={m}>Assists · {MUSCLE_LABEL[m]}</Tag>
              ))}
            </div>
            <p className="mt-4 text-[14px] leading-relaxed text-mute">{e.involvement}</p>
          </Card>
        </Section>
          </>
        )}
        {tab === 'safety' && (
          <>
        <Section title="Safety">
          <div className="rounded-[22px] border border-warn/25 bg-warn/[0.05] p-5">
            <ul className="space-y-2.5 text-[14px] leading-relaxed">
              {[...e.safety, 'Stop if you feel sharp pain, chest pain, dizziness or unusual breathlessness.'].map((s) => (
                <li key={s} className="flex gap-3">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn" />
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </Section>
        {e.mistakes.length > 0 && (
          <Section title="Common mistakes">
            <Card>
              <ul className="space-y-2.5">
                {e.mistakes.map((m) => (
                  <li key={m} className="flex gap-3 text-[14px] leading-relaxed">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
                    {m}
                  </li>
                ))}
              </ul>
            </Card>
          </Section>
        )}

          </>
        )}
        {tab === 'more' && (
          <>
        <div className="mt-3">
          <StartEndFrames exercise={e} />
        </div>
        {(e.easier.length > 0 || e.harder.length > 0 || e.lowImpactAlt) && (
          <Section title="Variations">
            <div className="grid gap-2 sm:grid-cols-2">
              {e.easier.map((x) => EXERCISE_MAP[x] && <MiniLink key={x} e={EXERCISE_MAP[x]} dir="down" />)}
              {e.harder.map((x) => EXERCISE_MAP[x] && <MiniLink key={x} e={EXERCISE_MAP[x]} dir="up" />)}
            </div>
            {e.lowImpactAlt && EXERCISE_MAP[e.lowImpactAlt] && (
              <div className="mt-3">
                <div className="eyebrow mb-2 px-1">Low-impact alternative</div>
                <MiniLink e={EXERCISE_MAP[e.lowImpactAlt]} />
              </div>
            )}
          </Section>
        )}

        {e.related.length > 0 && (
          <Section title="Related exercises">
            <div className="grid gap-2 sm:grid-cols-2">{e.related.map((x) => EXERCISE_MAP[x] && <MiniLink key={x} e={EXERCISE_MAP[x]} />)}</div>
          </Section>
        )}

        <Section title="References">
          <Card className="p-0">
            {e.sources.map((s) => (
              <a key={s} href={SOURCES[s].url} target="_blank" rel="noreferrer" className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0 hover:bg-ash">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px]">{SOURCES[s].title}</div>
                  <div className="truncate text-[12px] text-dim">{SOURCES[s].publisher}</div>
                </div>
                <ExternalLink size={14} className="text-dim" />
              </a>
            ))}
          </Card>
          <p className="mt-2 px-1 text-[12px] leading-relaxed text-dim">Instructions are written in plain language and aligned with general guidance from these organisations; they are not a substitute for individual advice from a qualified professional.</p>
        </Section>
          </>
        )}
        <div className="h-6" />
      </div>

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="Add to a workout">
        <div className="card -mx-1 rows overflow-hidden">
          {templates
            .filter((t) => t.kind === 'strength')
            .map((t) => (
              <ListRow key={t.id} title={t.name} sub={t.custom ? 'My routine' : 'Programme session'} onClick={() => addTo(t.id)} right={<Plus size={16} className={cx('text-dim')} />} />
            ))}
        </div>
        <Button variant="ghost" block className="mt-4" onClick={() => nav(`/workouts/edit/new?add=${e.id}`)}>
          New routine with this exercise
        </Button>
      </Sheet>
    </div>
  );
}
