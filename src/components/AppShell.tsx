import { useLayoutEffect } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { ChartNoAxesColumn, CircleUserRound, Dumbbell, House } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from './ui';
import { Logo } from './Logo';

const NAV = [
  { to: '/', label: 'Today', icon: House, owns: ['', 'missions'] },
  { to: '/workouts', label: 'Workouts', icon: Dumbbell, owns: ['workouts', 'library'] },
  { to: '/progress', label: 'Progress', icon: ChartNoAxesColumn, owns: ['progress'] },
  { to: '/profile', label: 'You', icon: CircleUserRound, owns: ['profile', 'rank', 'coach'] },
];

/** New screens open at the top; going back returns to where you were. */
const offsets = new Map<string, number>();
function useScrollMemory() {
  const { key } = useLocation();
  const kind = useNavigationType();
  useLayoutEffect(() => {
    const y = kind === 'POP' ? (offsets.get(key) ?? 0) : 0;
    window.scrollTo(0, y);
    // lists read from the database can arrive a frame or two later
    const t = y ? setTimeout(() => window.scrollTo(0, y), 80) : undefined;
    const save = () => offsets.set(key, window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener('scroll', save);
    };
  }, [key, kind]);
}

export function AppShell({ children }: { children: ReactNode }) {
  const section = useLocation().pathname.split('/')[1];
  useScrollMemory();
  return (
    <div className="min-h-(--app-h) tab:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-blood focus:px-4 focus:py-2">
        Skip to content
      </a>
      {/* keeps scrolled content from running behind the clock and battery */}
      <div aria-hidden className="fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-ink" />
      <aside className="sticky top-0 hidden h-(--app-h) w-[88px] shrink-0 flex-col overflow-y-auto border-r border-line px-2 pb-6 pt-[max(env(safe-area-inset-top),24px)] tab:flex side:w-60 side:px-3">
        <div className="flex items-center justify-center gap-2.5 side:justify-start side:px-3">
          <Logo size={30} />
          <span className="hidden text-[17px] font-semibold side:block">Become a God</span>
        </div>
        <nav className="mt-8 flex flex-col gap-1" aria-label="Primary">
          {NAV.map(({ to, label, icon: Icon, owns }) => {
            const on = owns.includes(section);
            return (
              <Link key={to} to={to} aria-current={on ? 'page' : undefined} className={cx('flex h-16 flex-col items-center justify-center gap-1 rounded-2xl text-[13px] transition side:h-11 side:flex-row side:justify-start side:gap-3 side:rounded-xl side:px-3 side:text-[16px]', on ? 'bg-coal text-accent' : 'text-bone hover:bg-coal')}>
                <Icon size={22} />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main id="main" key={section} className="pb-nav mx-auto w-full min-w-0 max-w-2xl px-[env(safe-area-inset-left)] tab:px-6 tab:pt-4 side:px-8">
        {children}
      </main>
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-line/60 bg-[#121214] pb-[env(safe-area-inset-bottom)] tab:hidden">
        <div className="mx-auto flex max-w-lg px-2">
          {NAV.map(({ to, label, icon: Icon, owns }) => {
            const on = owns.includes(section);
            return (
              <Link key={to} to={to} aria-current={on ? 'page' : undefined} className={cx('flex h-[58px] flex-1 flex-col items-center justify-center gap-1 text-[12px] short:h-11 short:flex-row short:gap-2 short:text-[14px] font-medium', on ? 'text-accent' : 'text-dim')}>
                <Icon size={24} strokeWidth={on ? 2.2 : 1.8} />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
