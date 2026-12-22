import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import { db } from '@/db/db';
import type { BodyMeasurement } from '@/domain/types';
import { usePrefs } from '@/hooks/useData';
import { dayKey, formatDay } from '@/lib/date';
import { Button, Card, Chip, Empty, Field, IconButton, PageHeader, Section, Sheet, cx, inputCls } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { chartTheme } from './ProgressHome';

type Key = 'weight' | 'chest' | 'shoulders' | 'waist' | 'arms' | 'thighs' | 'calves';
const KEYS: { k: Key; label: string; hint?: string }[] = [
  { k: 'weight', label: 'Weight' },
  { k: 'chest', label: 'Chest', hint: 'Fullest point, arms relaxed' },
  { k: 'shoulders', label: 'Shoulders', hint: 'Around the widest point of the delts' },
  { k: 'waist', label: 'Waist', hint: 'At the navel, relaxed, after exhaling' },
  { k: 'arms', label: 'Arms', hint: 'Flexed, at the peak of the biceps' },
  { k: 'thighs', label: 'Thighs', hint: 'Widest point, standing' },
  { k: 'calves', label: 'Calves', hint: 'Widest point, standing' },
];

export default function Measurements() {
  const prefs = usePrefs();
  const toast = useToast();
  const rows = useLiveQuery(() => db.measurements.orderBy('date').toArray(), []) ?? [];
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<number | undefined>();
  const [metric, setMetric] = useState<Key>('weight');
  const imp = prefs.units === 'imperial';

  const toDisp = (k: Key, v?: number) => (v === undefined ? undefined : k === 'weight' ? (imp ? v * 2.20462 : v) : imp ? v / 2.54 : v);
  const fromDisp = (k: Key, v: number) => (k === 'weight' ? (imp ? v / 2.20462 : v) : imp ? v * 2.54 : v);
  const unit = (k: Key) => (k === 'weight' ? (imp ? 'lb' : 'kg') : imp ? 'in' : 'cm');
  const fmt = (k: Key, v?: number) => (v === undefined ? '—' : `${(Math.round((toDisp(k, v) ?? 0) * 10) / 10).toLocaleString('en-GB')} ${unit(k)}`);

  const startNew = () => {
    setEditingId(undefined);
    setDraft({ date: dayKey() });
    setOpen(true);
  };
  const startEdit = (m: BodyMeasurement) => {
    setEditingId(m.id);
    const d: Record<string, string> = { date: m.date, note: m.note ?? '' };
    KEYS.forEach(({ k }) => {
      if (m[k] !== undefined) d[k] = String(Math.round((toDisp(k, m[k]) ?? 0) * 10) / 10);
    });
    setDraft(d);
    setOpen(true);
  };

  const save = async () => {
    const m: BodyMeasurement = { date: draft.date || dayKey(), note: draft.note?.trim() || undefined };
    let any = false;
    for (const { k } of KEYS) {
      const raw = draft[k];
      if (raw === undefined || raw === '') continue;
      const n = Number(raw);
      if (!Number.isFinite(n) || n <= 0) return toast(`Check the value for ${k}.`, 'danger');
      m[k] = Math.round(fromDisp(k, n) * 100) / 100;
      any = true;
    }
    if (!any) return toast('Enter at least one measurement.', 'danger');
    if (editingId !== undefined) await db.measurements.update(editingId, m);
    else await db.measurements.add(m);
    toast('Measurement saved.', 'lime');
    setOpen(false);
  };

  const data = useMemo(() => rows.filter((r) => r[metric] !== undefined).map((r) => ({ date: formatDay(r.date), value: Math.round((toDisp(metric, r[metric]) ?? 0) * 10) / 10 })), [rows, metric, imp]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = rows.find((r) => r[metric] !== undefined)?.[metric];
  const last = [...rows].reverse().find((r) => r[metric] !== undefined)?.[metric];
  const delta = first !== undefined && last !== undefined ? (toDisp(metric, last) ?? 0) - (toDisp(metric, first) ?? 0) : null;

  return (
    <div>
      <PageHeader back eyebrow="Progress" title="Body measurements" right={<Button size="sm" icon={<Plus size={16} />} onClick={startNew}>Log</Button>} />
      <div className="px-5 lg:px-0">
        <p className="mt-3 text-[14px] leading-relaxed text-mute">Measure in the morning, same conditions each time, every 2–4 weeks. Only values you enter are shown — nothing is estimated.</p>
        {rows.length === 0 ? (
          <div className="mt-6">
            <Empty title="No measurements yet" body="Log your starting point. Tape measurements reveal muscle and waist changes that the scale misses." action={<Button onClick={startNew}>Log first measurement</Button>} />
          </div>
        ) : (
          <>
            <div className="no-scrollbar -mx-5 mt-6 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:px-0">
              {KEYS.map(({ k, label }) => (
                <Chip key={k} active={metric === k} onClick={() => setMetric(k)}>
                  {label}
                </Chip>
              ))}
            </div>
            <Card className="mt-3">
              <div className="flex items-end justify-between">
                <div>
                  <div className="eyebrow">{KEYS.find((x) => x.k === metric)?.label}</div>
                  <div className="font-display num mt-1 text-[30px]">{fmt(metric, last)}</div>
                </div>
                {delta !== null && data.length > 1 && (
                  <div className={cx('num text-[14px] font-semibold', delta === 0 ? 'text-mute' : 'text-lime')}>
                    {delta > 0 ? '+' : ''}
                    {Math.round(delta * 10) / 10} {unit(metric)} since start
                  </div>
                )}
              </div>
              <div className="mt-4 h-[180px]">
                {data.length > 1 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data} margin={{ left: -20, right: 8 }}>
                      <CartesianGrid stroke={chartTheme.grid} vertical={false} />
                      <XAxis dataKey="date" tick={chartTheme.axis} axisLine={false} tickLine={false} />
                      <YAxis domain={['auto', 'auto']} tick={chartTheme.axis} axisLine={false} tickLine={false} />
                      <Tooltip {...chartTheme.tooltip} formatter={(v) => [`${v} ${unit(metric)}`, KEYS.find((x) => x.k === metric)?.label]} />
                      <Line type="monotone" dataKey="value" stroke="#c8ff2e" strokeWidth={2} dot={{ r: 3, fill: '#c8ff2e', strokeWidth: 0 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-[13px] text-dim">Log at least two entries to see a trend.</div>
                )}
              </div>
            </Card>
            <Section title="History">
              <div className="card divide-y divide-line overflow-hidden">
                {[...rows].reverse().map((m) => (
                  <div key={m.id} className="flex items-start gap-3 px-4 py-3.5">
                    <button className="min-w-0 flex-1 text-left" onClick={() => startEdit(m)}>
                      <div className="text-[14px] font-semibold">{formatDay(m.date, { day: 'numeric', month: 'long', year: 'numeric' })}</div>
                      <div className="mt-1 text-[12px] leading-relaxed text-mute">
                        {KEYS.filter(({ k }) => m[k] !== undefined)
                          .map(({ k, label }) => `${label} ${fmt(k, m[k])}`)
                          .join(' · ')}
                      </div>
                      {m.note && <div className="mt-1 text-[12px] text-dim">{m.note}</div>}
                    </button>
                    <IconButton label="Delete measurement" className="h-9 w-9" onClick={() => m.id !== undefined && db.measurements.delete(m.id)}>
                      <Trash2 size={15} />
                    </IconButton>
                  </div>
                ))}
              </div>
            </Section>
          </>
        )}
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title={editingId !== undefined ? 'Edit measurement' : 'Log measurement'} footer={<Button size="lg" block onClick={save}>Save</Button>}>
        <Field label="Date">
          <input type="date" className={inputCls} value={draft.date ?? ''} max={dayKey()} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
        </Field>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {KEYS.map(({ k, label, hint }) => (
            <Field key={k} label={`${label} (${unit(k)})`} hint={hint}>
              <input inputMode="decimal" className={inputCls} value={draft[k] ?? ''} onChange={(e) => setDraft({ ...draft, [k]: e.target.value.replace(/[^\d.]/g, '') })} />
            </Field>
          ))}
        </div>
        <div className="mt-4">
          <Field label="Note">
            <input className={inputCls} value={draft.note ?? ''} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </Field>
        </div>
      </Sheet>
    </div>
  );
}
