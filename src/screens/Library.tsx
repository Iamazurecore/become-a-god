import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { CATEGORY_LABEL, EXERCISES, LEVEL_LABEL, MUSCLE_GROUP, inCategory } from '@/data/exercises';
import type { Category, Equipment, Level, MuscleGroup } from '@/domain/types';
import { useProfile } from '@/hooks/useData';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { BodyMap } from '@/components/BodyMap';
import { Button, Chip, PageHeader, Sheet, Toggle, cx } from '@/components/ui';

const CATS: (Category | 'all')[] = ['all', 'chest', 'shoulders', 'arms', 'back', 'abs', 'core', 'legs', 'full-body', 'conditioning', 'mobility'];

export function Library() {
  const profile = useProfile();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [levels, setLevels] = useState<Level[]>([]);
  const [groups, setGroups] = useState<MuscleGroup[]>([]);
  const [mine, setMine] = useState(false);
  const [lowImpact, setLowImpact] = useState(false);
  const [noEquip, setNoEquip] = useState(false);
  const [open, setOpen] = useState(false);

  const have = useMemo(() => new Set<Equipment>(['none', 'wall', 'towel', ...(profile?.equipment ?? [])]), [profile]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return EXERCISES.filter((e) => {
      if (cat !== 'all' && !inCategory(e, cat)) return false;
      if (levels.length && !levels.includes(e.level)) return false;
      if (groups.length && !e.primary.some((m) => groups.includes(MUSCLE_GROUP[m]))) return false;
      if (mine && !e.equipment.every((x) => have.has(x))) return false;
      if (noEquip && !e.equipment.every((x) => x === 'none' || x === 'wall')) return false;
      if (lowImpact && e.impact === 'high') return false;
      if (needle) {
        const hay = `${e.name} ${e.summary} ${e.primary.join(' ')} ${e.secondary.join(' ')} ${CATEGORY_LABEL[e.category]}`.toLowerCase();
        return needle.split(/\s+/).every((w) => hay.includes(w));
      }
      return true;
    });
  }, [q, cat, levels, groups, mine, noEquip, lowImpact, have]);

  const activeFilters = levels.length + groups.length + (mine ? 1 : 0) + (lowImpact ? 1 : 0) + (noEquip ? 1 : 0);
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((a) => a !== v) : [...arr, v]);

  return (
    <div>
      <PageHeader back="/workouts" title="Exercises" />
      <div className="sticky top-[env(safe-area-inset-top)] z-20 -mt-1 bg-ink px-5 pb-3 pt-4 tab:px-0">
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search exercises</span>
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-dim" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="h-12 w-full rounded-full border border-transparent bg-coal pl-11 pr-10 outline-none focus:border-accent" type="search" />
            {q && (
              <button aria-label="Clear search" onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-mute">
                <X size={16} />
              </button>
            )}
          </label>
          <button onClick={() => setOpen(true)} aria-label="Filters" className={cx('relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition', activeFilters ? 'bg-coal text-accent' : 'bg-coal text-bone')}>
            <SlidersHorizontal size={18} />
            {activeFilters > 0 && <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-blood text-[13px] font-bold text-accent-ink">{activeFilters}</span>}
          </button>
        </div>
        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 tab:mx-0 tab:px-0">
          {CATS.map((c) => (
            <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
              {c === 'all' ? 'All' : CATEGORY_LABEL[c]}
            </Chip>
          ))}
        </div>
      </div>

      <div className="px-5 tab:px-0">
        <div className="mb-3 mt-2 text-[13px] text-dim">{list.length} result{list.length === 1 ? '' : 's'}</div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {list.map((e) => (
            <Link key={e.id} to={`/library/${e.id}`} className="card-ash flex items-center gap-4 p-3 pr-4 transition active:opacity-70 active:scale-[0.99]">
              <div className="h-[68px] w-[84px] shrink-0 overflow-hidden rounded-xl">
                <ExerciseFigure exercise={e} playing={false} label={false} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[17px]">{e.name}</div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-[13px] text-mute">{LEVEL_LABEL[e.level]}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
        {!list.length && <p className="py-16 text-center text-[14px] text-mute">No exercises match. Try clearing a filter.</p>}
      </div>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Filters"
        footer={
          <div className="flex gap-2">
            <Button
              variant="ghost"
              className="flex-1"
              onClick={() => {
                setLevels([]);
                setGroups([]);
                setMine(false);
                setLowImpact(false);
                setNoEquip(false);
              }}
            >
              Reset
            </Button>
            <Button className="flex-1" onClick={() => setOpen(false)}>
              Show {list.length}
            </Button>
          </div>
        }
      >
        <div className="eyebrow mb-2">Level</div>
        <div className="flex flex-wrap gap-2">
          {(['beginner', 'intermediate', 'advanced'] as Level[]).map((l) => (
            <Chip key={l} active={levels.includes(l)} onClick={() => setLevels(toggle(levels, l))}>
              {LEVEL_LABEL[l]}
            </Chip>
          ))}
        </div>
        <div className="eyebrow mb-2 mt-6">Target muscles — tap the body</div>
        <div className="card-ash flex h-[240px] justify-center p-3">
          <BodyMap values={{}} selected={groups} onSelect={(g) => setGroups(toggle(groups, g))} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {(['chest', 'shoulders', 'arms', 'back', 'abs', 'core', 'legs', 'stamina'] as MuscleGroup[]).map((g) => (
            <Chip key={g} active={groups.includes(g)} onClick={() => setGroups(toggle(groups, g))}>
              {g[0].toUpperCase() + g.slice(1)}
            </Chip>
          ))}
        </div>
        <div className="mt-4 rows">
          <Toggle checked={mine} onChange={setMine} label="Only my equipment" description="Hide exercises needing equipment you don’t have." />
          <Toggle checked={noEquip} onChange={setNoEquip} label="No equipment at all" />
          <Toggle checked={lowImpact} onChange={setLowImpact} label="Low impact only" description="Hide jumping exercises." />
        </div>
      </Sheet>
    </div>
  );
}
