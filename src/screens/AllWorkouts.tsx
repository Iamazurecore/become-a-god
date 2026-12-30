import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useTemplates } from '@/hooks/useData';
import type { WorkoutTemplate } from '@/domain/types';
import { estimateMinutes } from '@/services/programmeGenerator';
import { IconButton, NavList, PageHeader, Section } from '@/components/ui';

const row = (t: WorkoutTemplate) => ({ to: `/workouts/t/${t.id}`, title: t.name, value: `${estimateMinutes(t)} min` });

export default function AllWorkouts() {
  const nav = useNavigate();
  const templates = useTemplates();
  const mine = templates.filter((t) => t.custom);
  const programme = templates.filter((t) => !t.custom);
  return (
    <div>
      <PageHeader
        back
        title="All workouts"
        right={
          <IconButton label="New routine" onClick={() => nav('/workouts/edit/new')}>
            <Plus size={22} />
          </IconButton>
        }
      />
      <div className="px-5 tab:px-0">
        <NavList className="mt-6" items={programme.map(row)} />
        <Section title="My routines">
          {mine.length ? <NavList items={mine.map(row)} /> : <p className="px-1 text-[16px] leading-snug text-mute">Tap + to build your own from the exercise library.</p>}
        </Section>
      </div>
    </div>
  );
}
