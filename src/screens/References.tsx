import { ExternalLink } from 'lucide-react';
import { SOURCES } from '@/data/exercises';
import type { SourceKey } from '@/domain/types';
import { Card, PageHeader, Section } from '@/components/ui';

const GROUPS: { title: string; keys: SourceKey[] }[] = [
  { title: 'Exercise technique', keys: ['ace-library', 'ace-knee-pushup', 'nhs-strength', 'bhf-strength'] },
  { title: 'Activity guidelines', keys: ['nhs-guidelines', 'aha-recs'] },
  { title: 'Programme design evidence', keys: ['schoenfeld-volume', 'schoenfeld-frequency', 'schoenfeld-load'] },
  { title: 'Body fat & visible abs', keys: ['nsca-spot'] },
];

export default function References() {
  return (
    <div>
      <PageHeader back eyebrow="Methodology" title="References" />
      <div className="px-5 lg:px-0">
        <Card className="mt-6 text-[14px] leading-relaxed text-mute">
          <p>
            <strong className="text-bone">How the programme works.</strong> Each muscle group is trained about twice a week where your schedule allows, with working-set volume building towards roughly 10 or more weekly sets for priority groups. Research summarised below supports a graded relationship between weekly sets and muscle growth, a benefit of training muscles at least twice weekly, and similar muscle growth from lighter loads (like bodyweight) when sets are taken close to failure — which is why logging honest effort matters.
          </p>
          <p className="mt-3">
            <strong className="text-bone">What the app won’t claim.</strong> It doesn’t promise results by a date, doesn’t claim an exercise burns fat from one area, and treats training volume as a stimulus — not proof of muscle growth. Measurements and photos are the honest record of change.
          </p>
          <p className="mt-3">
            <strong className="text-bone">Not medical advice.</strong> Exercise instructions are general. If you have a health condition, injury, or symptoms like chest pain or dizziness, speak to a qualified professional.
          </p>
        </Card>
        {GROUPS.map((g) => (
          <Section key={g.title} title={g.title}>
            <Card className="p-0">
              {g.keys.map((k) => (
                <a key={k} href={SOURCES[k].url} target="_blank" rel="noreferrer" className="flex items-center gap-3 border-b border-line px-4 py-3.5 last:border-0 hover:bg-ash">
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px]">{SOURCES[k].title}</div>
                    <div className="text-[12px] text-dim">{SOURCES[k].publisher}</div>
                  </div>
                  <ExternalLink size={14} className="shrink-0 text-dim" />
                </a>
              ))}
            </Card>
          </Section>
        ))}
      </div>
    </div>
  );
}
