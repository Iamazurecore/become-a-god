import { Logo } from './Logo';

export function Splash() {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-6 bg-ink" role="status" aria-label="Loading">
      <div className="animate-pulse">
        <Logo size={56} />
      </div>
      <div className="font-display text-[13px] uppercase tracking-[0.3em] text-mute">Become a God</div>
    </div>
  );
}
