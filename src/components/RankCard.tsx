import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { motionOK } from '@/lib/motion';
import { cx } from './ui';

export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const from = prev.current;
    prev.current = value;
    if (!motionOK() || from === value) {
      node.textContent = value.toLocaleString('en-GB');
      return;
    }
    const o = { v: from };
    const tw = gsap.to(o, { v: value, duration: 1.2, ease: 'power2.out', onUpdate: () => (node.textContent = Math.round(o.v).toLocaleString('en-GB')) });
    return () => {
      tw.kill();
    };
  }, [value]);
  return (
    <span ref={el} className={cx('num', className)}>
      {value.toLocaleString('en-GB')}
    </span>
  );
}

export function XpBar({ pct, className }: { pct: number; className?: string }) {
  const bar = useRef<HTMLDivElement>(null);
  const prev = useRef<number | null>(null);
  useEffect(() => {
    const b = bar.current;
    if (!b) return;
    const from = prev.current ?? 0;
    prev.current = pct;
    if (!motionOK()) {
      b.style.width = `${pct * 100}%`;
      return;
    }
    const tw = gsap.fromTo(b, { width: `${from * 100}%` }, { width: `${pct * 100}%`, duration: 1.3, ease: 'expo.out' });
    return () => {
      tw.kill();
    };
  }, [pct]);
  return (
    <div className={cx('relative h-1.5 w-full overflow-hidden rounded-full bg-ash-3', className)} role="progressbar" aria-label="XP progress to next rank" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div ref={bar} className="h-full rounded-full bg-accent" style={{ width: 0 }}></div>
    </div>
  );
}
