import { NavLink, useLocation } from 'react-router-dom';
import { BarChart3, Dumbbell, House, LibraryBig, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from './ui';
import { Logo } from './Logo';

const NAV = [
  { to: '/', label: 'Dashboard', icon: House, end: true },
  { to: '/workouts', label: 'Workouts', icon: Dumbbell },
  { to: '/library', label: 'Library', icon: LibraryBig },
  { to: '/progress', label: 'Progress', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

export function AppShell({ children }: { children: ReactNode }) {
  const loc = useLocation();
  return (
    <div className="min-h-full lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-lime focus:px-4 focus:py-2 focus:text-lime-ink">
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line px-4 py-6 lg:flex">
        <div className="flex items-center gap-3 px-3">
          <Logo size={34} />
          <div>
            <div className="font-display text-[15px] uppercase">Become a God</div>
            <div className="text-[11px] text-mute">Overcome your limits.</div>
          </div>
        </div>
        <nav className="mt-10 flex flex-col gap-1" aria-label="Primary">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => cx('flex h-11 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition', isActive ? 'bg-ash-2 text-lime' : 'text-mute hover:bg-ash hover:text-bone')}
            >
              <Icon size={19} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-3 text-[11px] leading-relaxed text-dim">Private & local-first. Your data never leaves this device unless you export it.</div>
      </aside>
      <main id="main" key={loc.pathname.split('/')[1]} className="pb-nav mx-auto w-full max-w-3xl lg:px-10 lg:pt-6">
        {children}
      </main>
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-2">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition', isActive ? 'text-lime' : 'text-dim hover:text-bone')}>
              {({ isActive }) => (
                <>
                  <span className={cx('flex h-8 w-12 items-center justify-center rounded-full transition', isActive && 'bg-lime/10')}>
                    <Icon size={21} strokeWidth={isActive ? 2.3 : 1.8} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
