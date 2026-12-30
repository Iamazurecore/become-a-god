import { Logo } from './Logo';

export function Splash() {
  return (
    <div className="flex h-(--app-h) items-center justify-center bg-ink" role="status" aria-label="Loading">
      <Logo size={88} />
    </div>
  );
}
