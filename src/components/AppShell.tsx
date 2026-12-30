import { Link, useLocation } from 'react-router-dom';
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

export function AppShell({ children }: { children: ReactNode }) {
  const section = useLocation().pathname.split('/')[1];
  return (
    <div className="min-h-full md:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-blood focus:px-4 focus:py-2">
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col overflow-y-auto border-r border-line px-3 py-6 md:flex">
        <div className="flex items-center gap-2.5 px-3">
          <Logo size={30} />
          <span className="text-[17px] font-semibold">Become a God</span>
        </div>
        <nav className="mt-8 flex flex-col gap-1" aria-label="Primary">
          {NAV.map(({ to, label, icon: Icon, owns }) => {
            const on = owns.includes(section);
            return (
              <Link key={to} to={to} aria-current={on ? 'page' : undefined} className={cx('flex h-11 items-center gap-3 rounded-xl px-3 text-[16px] transition', on ? 'bg-coal text-accent' : 'text-bone hover:bg-coal')}>
                <Icon size={20} />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main id="main" key={section} className="pb-nav mx-auto w-full min-w-0 max-w-2xl md:px-8 md:pt-4">
        {children}
      </main>
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 bg-[#161618]/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl md:hidden">
        <div className="mx-auto flex max-w-lg px-2">
          {NAV.map(({ to, label, icon: Icon, owns }) => {
            const on = owns.includes(section);
            return (
              <Link key={to} to={to} aria-current={on ? 'page' : undefined} className={cx('flex h-[58px] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium', on ? 'text-accent' : 'text-dim')}>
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
