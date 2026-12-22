import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Trash2, X } from 'lucide-react';
import { db } from '@/db/db';
import { EXERCISE_MAP, GROUP_LABEL, formatTarget } from '@/data/exercises';
import { formatDay, formatDuration } from '@/lib/date';
import { Button, Card, Empty, IconButton, PageHeader, Section, Sheet, Tag } from '@/components/ui';
import { useToast } from '@/components/Toast';

export default function SessionDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const s = useLiveQuery(() => db.sessions.get(id), [id]);
  const logs = useLiveQuery(() => db.exerciseLogs.where('sessionId').equals(id).sortBy('order'), [id]) ?? [];
  const xp = useLiveQuery(() => db.xp.filter((x) => x.sessionId === id).toArray(), [id]) ?? [];
  const [del, setDel] = useState(false);
  if (s === undefined) return null;
  if (!s) return <div><PageHeader back title="Session" /><div className="px-5"><Empty title="Session not found" /></div></div>;

  return (
    <div>
      <PageHeader back eyebrow={formatDay(s.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} title={s.templateName} right={<IconButton label="Delete session" onClick={() => setDel(true)}><Trash2 size={18} /></IconButton>} />
      <div className="px-5 lg:px-0">
        <div className="mt-4 flex flex-wrap gap-2">
          <Tag tone={s.status === 'completed' ? 'lime' : 'warn'}>{s.status}</Tag>
          {s.groups.map((g) => (
            <Tag key={g}>{GROUP_LABEL[g]}</Tag>
          ))}
        </div>
        <Card className="mt-4 grid grid-cols-4 gap-3 text-center">
          <div>
            <div className="font-display num text-[20px]">{formatDuration(s.activeMs)}</div>
            <div className="text-[11px] text-mute">Duration</div>
          </div>
          <div>
            <div className="font-display num text-[20px]">{s.completedSets}</div>
            <div className="text-[11px] text-mute">Sets</div>
          </div>
          <div>
            <div className="font-display num text-[20px]">{s.totalReps}</div>
            <div className="text-[11px] text-mute">Reps</div>
          </div>
          <div>
            <div className="font-display num text-[20px] text-lime">+{xp.reduce((a, x) => a + x.amount, 0)}</div>
            <div className="text-[11px] text-mute">XP</div>
          </div>
        </Card>
        {s.readiness && (
          <p className="mt-3 px-1 text-[12px] text-dim">
            Readiness — sleep {['', 'poor', 'OK', 'great'][s.readiness.sleep]}, soreness {['', 'none', 'mild', 'high'][s.readiness.soreness]}, energy {['', 'low', 'normal', 'high'][s.readiness.energy]}
            {s.readiness.pain ? ', pain reported' : ''}.
          </p>
        )}
        <Section title="Exercises">
          <div className="space-y-2">
            {logs.map((l) => {
              const e = EXERCISE_MAP[l.exerciseId];
              if (!e) return null;
              return (
                <Card key={l.id} className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-[15px] font-semibold">{e.name}</div>
                    {l.skipped && !l.sets.length ? <Tag>Skipped</Tag> : <span className="text-[12px] text-mute">{l.sets.length}/{l.plannedSets} sets</span>}
                  </div>
                  {l.sets.length > 0 && (
                    <table className="mt-3 w-full text-[13px]">
                      <thead>
                        <tr className="text-left text-[11px] uppercase tracking-[0.08em] text-dim">
                          <th className="pb-1 font-semibold">Set</th>
                          <th className="pb-1 font-semibold">{e.measure === 'time' ? 'Time' : 'Reps'}</th>
                          <th className="pb-1 font-semibold">Target</th>
                          <th className="pb-1 font-semibold">Effort</th>
                          <th className="pb-1 font-semibold">Form</th>
                        </tr>
                      </thead>
                      <tbody>
                        {l.sets.map((st, i) => (
                          <tr key={i} className="border-t border-line">
                            <td className="num py-1.5 text-mute">{i + 1}</td>
                            <td className="num py-1.5 font-semibold">{st.value}{e.measure === 'time' ? 's' : ''}</td>
                            <td className="num py-1.5 text-mute">{formatTarget(e, st.target).replace(' / side', '')}</td>
                            <td className="num py-1.5 text-mute">{st.rpe}/5</td>
                            <td className="py-1.5">{st.goodForm ? <Check size={14} className="text-lime" /> : <X size={14} className="text-danger" />}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {l.sets.some((x) => x.note) && <div className="mt-2 text-[12px] text-dim">{l.sets.filter((x) => x.note).map((x) => x.note).join(' · ')}</div>}
                </Card>
              );
            })}
          </div>
        </Section>
        {s.notes && (
          <Section title="Notes">
            <Card className="text-[14px] leading-relaxed">{s.notes}</Card>
          </Section>
        )}
      </div>
      <Sheet
        open={del}
        onClose={() => setDel(false)}
        title="Delete this session?"
        footer={
          <Button
            variant="danger"
            block
            onClick={async () => {
              await db.transaction('rw', db.sessions, db.exerciseLogs, db.records, async () => {
                await db.exerciseLogs.where('sessionId').equals(id).delete();
                await db.records.filter((r) => r.sessionId === id).delete();
                await db.sessions.delete(id);
              });
              toast('Session deleted.');
              nav('/progress/history', { replace: true });
            }}
          >
            Delete permanently
          </Button>
        }
      >
        <p className="text-[14px] leading-relaxed text-mute">The session, its logged sets and any records set in it are removed. XP already earned is kept in your ledger so ranks are never taken away.</p>
      </Sheet>
    </div>
  );
}
