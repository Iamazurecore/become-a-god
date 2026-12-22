import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trophy } from 'lucide-react';
import { db } from '@/db/db';
import { CATEGORY_LABEL, EXERCISE_MAP } from '@/data/exercises';
import { formatDay } from '@/lib/date';
import { Empty, PageHeader, Section } from '@/components/ui';

export default function Records() {
  const records = useLiveQuery(() => db.records.toArray(), []) ?? [];
  const best = useMemo(() => {
    const m = new Map<string, { exerciseId: string; reps?: { v: number; d: string }; hold?: { v: number; d: string }; vol?: { v: number; d: string } }>();
    for (const r of records) {
      const e = m.get(r.exerciseId) ?? { exerciseId: r.exerciseId };
      const slot = r.recordType === 'max-reps' ? 'reps' : r.recordType === 'max-hold' ? 'hold' : 'vol';
      if (!e[slot] || r.value > e[slot]!.v) e[slot] = { v: r.value, d: r.date };
      m.set(r.exerciseId, e);
    }
    return [...m.values()].filter((x) => EXERCISE_MAP[x.exerciseId]).sort((a, b) => EXERCISE_MAP[a.exerciseId].category.localeCompare(EXERCISE_MAP[b.exerciseId].category));
  }, [records]);
  const cats = [...new Set(best.map((b) => EXERCISE_MAP[b.exerciseId].category))];

  return (
    <div>
      <PageHeader back eyebrow="Progress" title="Personal records" sub="Your best good-form set for every exercise you’ve logged. Only sets marked with proper form count." />
      <div className="px-5 lg:px-0">
        {!best.length && (
          <div className="mt-6">
            <Empty icon={<Trophy size={28} />} title="No records yet" body="Complete a workout to set your baselines. Beat them later to earn PR XP." />
          </div>
        )}
        {cats.map((c) => (
          <Section key={c} title={CATEGORY_LABEL[c]}>
            <div className="card divide-y divide-line overflow-hidden">
              {best
                .filter((b) => EXERCISE_MAP[b.exerciseId].category === c)
                .map((b) => {
                  const e = EXERCISE_MAP[b.exerciseId];
                  const main = b.reps ?? b.hold;
                  return (
                    <Link key={b.exerciseId} to={`/library/${e.id}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-ash">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-medium">{e.name}</div>
                        <div className="text-[12px] text-dim">
                          {main && `Set ${formatDay(main.d)}`}
                          {b.vol && ` · best session ${b.vol.v} reps`}
                        </div>
                      </div>
                      <div className="font-display num text-[22px] text-gold">{main ? `${main.v}${b.hold ? 's' : ''}` : '—'}</div>
                    </Link>
                  );
                })}
            </div>
          </Section>
        ))}
      </div>
    </div>
  );
}
