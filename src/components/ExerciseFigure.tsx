import { useEffect, useMemo, useRef } from 'react';
import { PATTERNS } from '@/figure/patterns';
import { poseAt } from '@/figure/engine';
import { fitViewBox, groundMarkup, renderPose, renderProps, type FigurePart } from '@/figure/render';
import type { Exercise, Muscle } from '@/domain/types';
import { motionOK } from '@/lib/motion';
import { cx } from './ui';

const PART: Partial<Record<Muscle, FigurePart>> = {
  chest: 'torso',
  'front-delts': 'upperArm',
  'side-delts': 'upperArm',
  'rear-delts': 'upperArm',
  triceps: 'upperArm',
  biceps: 'upperArm',
  forearms: 'forearm',
  'upper-back': 'torso',
  lats: 'torso',
  'lower-back': 'torso',
  'upper-abs': 'torso',
  'lower-abs': 'torso',
  obliques: 'torso',
  'deep-core': 'torso',
  glutes: 'thigh',
  quads: 'thigh',
  hamstrings: 'thigh',
  'hip-flexors': 'thigh',
  adductors: 'thigh',
  calves: 'shin',
};

export function highlightFor(e: Exercise): FigurePart[] {
  return [...new Set(e.primary.map((m) => PART[m]).filter(Boolean) as FigurePart[])];
}

/**
 * Looping articulated demonstration. Rendering bypasses React (direct innerHTML on a <g>)
 * so the animation costs almost nothing and never re-renders the page.
 */
export function ExerciseFigure({ exercise, className, playing = true, frame, label = true }: { exercise: Exercise; className?: string; playing?: boolean; frame?: number; label?: boolean }) {
  const def = PATTERNS[exercise.pattern];
  const g = useRef<SVGGElement>(null);
  const vb = useMemo(() => fitViewBox(def), [def]);
  const hl = useMemo(() => highlightFor(exercise), [exercise]);
  const ground = useMemo(() => groundMarkup(vb), [vb]);
  const props = useMemo(() => renderProps(def), [def]);

  useEffect(() => {
    const el = g.current;
    if (!el) return;
    const draw = (pose: (typeof def.frames)[number]) => {
      el.innerHTML = ground + props + renderPose(pose, { highlight: hl }, def);
    };
    if (frame !== undefined) {
      draw(def.frames[Math.min(frame, def.frames.length - 1)]);
      return;
    }
    if (!playing || !motionOK()) {
      draw(def.frames[def.frames.length > 1 ? 1 : 0]);
      return;
    }
    let raf = 0;
    let start = performance.now();
    let visible = true;
    const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
    io.observe(el);
    const tick = (t: number) => {
      if (visible && document.visibilityState === 'visible') draw(poseAt(def, (t - start) / 1000).pose);
      raf = requestAnimationFrame(tick);
    };
    draw(def.frames[0]);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      start = 0;
    };
  }, [def, hl, ground, props, playing, frame]);

  return (
    <svg viewBox={vb.join(' ')} className={cx('block h-full w-full', className)} role={label ? 'img' : undefined} aria-hidden={label ? undefined : true} aria-label={label ? `${exercise.name} demonstration` : undefined} preserveAspectRatio="xMidYMax meet">
      <g ref={g} />
    </svg>
  );
}

/** Start / end position thumbnails. */
export function StartEndFrames({ exercise }: { exercise: Exercise }) {
  const def = PATTERNS[exercise.pattern];
  if (def.frames.length < 2 || def.isometric) return null;
  const endIdx = def.frames.length === 2 ? 1 : Math.floor(def.frames.length / 2);
  return (
    <div className="grid grid-cols-2 gap-3">
      {[
        ['Start', 0],
        ['End', endIdx],
      ].map(([l, i]) => (
        <div key={l} className="card-ash p-3">
          <div className="aspect-[4/3]">
            <ExerciseFigure exercise={exercise} frame={i as number} label={false} />
          </div>
          <div className="eyebrow mt-2 text-center">{l} position</div>
        </div>
      ))}
    </div>
  );
}
