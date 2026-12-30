import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant = 'primary', size = 'md', icon, block, className, children, ...rest }, ref) {
  return (
    <button
      ref={ref}
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[transform,background,opacity] duration-150 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none select-none',
        size === 'sm' && 'h-9 px-4 text-[15px]',
        size === 'md' && 'h-12 px-6 text-[17px]',
        size === 'lg' && 'h-[52px] px-6 text-[17px]',
        variant === 'primary' && 'bg-blood text-accent-ink hover:bg-accent-2',
        variant === 'secondary' && 'bg-bone text-ink hover:bg-white',
        variant === 'ghost' && 'bg-ash-2 text-bone hover:bg-ash-3',
        variant === 'outline' && 'border border-line-2 text-bone hover:bg-ash',
        variant === 'danger' && 'bg-danger/15 text-danger hover:bg-danger/25',
        block && 'w-full',
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
});

export function IconButton({ label, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      {...rest}
      className={cx('inline-flex h-11 w-11 items-center justify-center rounded-full bg-ash-2 text-bone transition active:scale-95 hover:bg-ash-3 disabled:opacity-40', className)}
    >
      {children}
    </button>
  );
}

export function Card({ className, children, as: As = 'div', ...rest }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <As {...rest} className={cx('card p-5', className)}>
      {children}
    </As>
  );
}

export function Chip({ active, children, onClick, className }: { active?: boolean; children: ReactNode; onClick?: () => void; className?: string }) {
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      onClick={onClick}
      aria-pressed={onClick ? !!active : undefined}
      className={cx(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 h-9 text-[13px] font-medium transition whitespace-nowrap',
        active ? 'border-transparent bg-bone text-ink' : 'border-transparent bg-coal text-bone',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function Tag({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'accent' | 'warn' | 'danger' | 'gold' }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium',
        tone === 'default' && 'bg-ash-2 text-mute',
        tone === 'accent' && 'bg-accent/12 text-accent',
        tone === 'warn' && 'bg-warn/12 text-warn',
        tone === 'danger' && 'bg-danger/12 text-danger',
        tone === 'gold' && 'bg-gold/12 text-gold',
      )}
    >
      {children}
    </span>
  );
}

export function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: ReactNode; accent?: boolean }) {
  return (
    <div className="min-w-0">
      <div className={cx('font-display num text-[28px] leading-none', accent && 'text-accent')}>{value}</div>
      <div className="mt-2 text-[12px] leading-tight text-mute">{label}</div>
      {sub && <div className="mt-0.5 text-[11px] text-dim">{sub}</div>}
    </div>
  );
}

export function ProgressBar({ value, className, tone = 'accent', label }: { value: number; className?: string; tone?: 'accent' | 'bone' | 'gold'; label?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-ash-3', className)} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}>
      <div className={cx('h-full rounded-full transition-[width] duration-700 ease-out', tone === 'accent' ? 'bg-accent' : tone === 'gold' ? 'bg-gold' : 'bg-bone')} style={{ width: `${v * 100}%` }} />
    </div>
  );
}

export function Ring({ value, size = 64, stroke = 6, children, tone = '#ff3b3f' }: { value: number; size?: number; stroke?: number; children?: ReactNode; tone?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#3a3a3c" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={tone} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.16,1,.3,1)' }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

/** Large-title header. Screens you push to get a back button; tab roots don't. */
export function PageHeader({ title, back, right, sub }: { title: ReactNode; back?: boolean | string; right?: ReactNode; sub?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="pt-safe px-5 md:px-0">
      {back && (
        <div className="flex min-h-12 items-center justify-between gap-3 pt-1">
          <IconButton label="Back" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} className="-ml-1">
            <ChevronLeft size={22} />
          </IconButton>
          <div className="flex items-center gap-2">{right}</div>
        </div>
      )}
      <div className={cx('flex items-end justify-between gap-3', back ? 'mt-4' : 'min-h-11 pt-6')}>
        <h1 className="font-display min-w-0 text-[34px]">{title}</h1>
        {!back && right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
      </div>
      {sub && <p className="mt-2 max-w-prose text-[17px] leading-snug text-mute">{sub}</p>}
    </header>
  );
}

/** Grouped list of links, iOS Settings style. */
export function NavList({ items, className }: { items: { to: string; title: ReactNode; value?: ReactNode; sub?: ReactNode }[]; className?: string }) {
  return (
    <div className={cx('card rows overflow-hidden', className)}>
      {items.map((i) => (
        <Link key={i.to} to={i.to} className="flex min-h-[54px] items-center gap-3 px-5 py-3 transition active:bg-ash">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[17px]">{i.title}</span>
            {i.sub && <span className="block truncate text-[14px] text-mute">{i.sub}</span>}
          </span>
          {i.value !== undefined && <span className="num shrink-0 text-[17px] text-mute">{i.value}</span>}
          <ChevronRight size={18} className="shrink-0 text-dim" aria-hidden />
        </Link>
      ))}
    </div>
  );
}

export function Section({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('mt-8', className)}>
      {(title || action) && (
        <div className="mb-3 flex items-end justify-between gap-3 px-1">
          {title && <h2 className="font-display text-[20px]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Sheet({ open, onClose, title, children, footer, dismissible = true }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; dismissible?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => ref.current?.querySelector<HTMLElement>('[data-autofocus], button, input, textarea, select')?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, onClose, dismissible]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby={title ? id : undefined}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-[fadeIn_.2s_ease-out]" onClick={dismissible ? onClose : undefined} />
      <div
        ref={ref}
        className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-coal pb-safe sm:rounded-[28px] animate-[sheetIn_.32s_cubic-bezier(.16,1,.3,1)]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-coal/95 px-5 pb-3 pt-4 backdrop-blur">
          <div className="mx-auto h-1 w-10 rounded-full bg-line-2 sm:hidden absolute left-1/2 top-2 -translate-x-1/2" />
          <h2 id={id} className="font-display pt-2 text-[20px]">
            {title}
          </h2>
          {dismissible && (
            <IconButton label="Close" onClick={onClose} className="h-9 w-9">
              <X size={18} />
            </IconButton>
          )}
        </div>
        <div className="px-5 pb-4">{children}</div>
        {footer && <div className="sticky bottom-0 bg-coal px-5 pb-2 pt-3">{footer}</div>}
      </div>
      <style>{`@keyframes fadeIn{from{opacity:0}}@keyframes sheetIn{from{transform:translateY(40px);opacity:0}}`}</style>
    </div>,
    document.body,
  );
}

export function Stepper({ value, onChange, min = 0, max = 999, step = 1, label, unit }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; unit?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <IconButton label={`Decrease ${label}`} onClick={() => onChange(Math.max(min, value - step))} className="h-14 w-14">
        <Minus size={22} />
      </IconButton>
      <label className="flex flex-1 flex-col items-center">
        <span className="sr-only">{label}</span>
        <input
          inputMode="numeric"
          aria-label={label}
          value={Number.isFinite(value) ? value : ''}
          onChange={(e) => {
            const n = Number(e.target.value.replace(/[^0-9.]/g, ''));
            if (!Number.isNaN(n)) onChange(Math.min(max, n));
          }}
          onBlur={() => onChange(Math.max(min, Math.min(max, value || 0)))}
          className="font-display num w-full bg-transparent text-center text-[56px] outline-none"
        />
        {unit && <span className="eyebrow -mt-1">{unit}</span>}
      </label>
      <IconButton label={`Increase ${label}`} onClick={() => onChange(Math.min(max, value + step))} className="h-14 w-14">
        <Plus size={22} />
      </IconButton>
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <label htmlFor={id} className="min-w-0 flex-1">
        <div className="text-[17px]">{label}</div>
        {description && <div className="mt-0.5 text-[13px] leading-snug text-mute">{description}</div>}
      </label>
      <button
        id={id}
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors', checked ? 'bg-blood' : 'bg-ash-3')}
      >
        <span className={cx('absolute left-0 top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-[2px]')} />
      </button>
    </div>
  );
}

export function Segmented<T extends string | number>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-xl bg-ash p-[3px]">
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx('h-9 flex-1 rounded-[9px] px-2 text-[16px] transition', o.value === value ? 'bg-[#636366] text-bone shadow-sm' : 'text-bone/80')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function OptionCard({ selected, onClick, title, description, multi }: { selected: boolean; onClick: () => void; title: ReactNode; description?: ReactNode; multi?: boolean }) {
  return (
    <button
      onClick={onClick}
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      className={cx('flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition', selected ? 'border-accent bg-accent/[0.06]' : 'border-line bg-coal active:opacity-70')}
    >
      <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center border transition', multi ? 'rounded-md' : 'rounded-full', selected ? 'border-accent bg-blood text-accent-ink' : 'border-line-2')}>
        {selected && <Check size={14} strokeWidth={3} />}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold">{title}</span>
        {description && <span className="mt-0.5 block text-[13px] leading-snug text-mute">{description}</span>}
      </span>
    </button>
  );
}

export function Empty({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center">
      {icon && <div className="mb-4 text-dim">{icon}</div>}
      <div className="font-display text-[18px]">{title}</div>
      {body && <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-mute">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ListRow({ title, sub, right, onClick, left }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void; left?: ReactNode }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={cx('flex w-full items-center gap-4 px-4 py-3.5 text-left', onClick && 'transition hover:bg-ash active:bg-ash-2')}>
      {left}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[17px]">{title}</div>
        {sub && <div className="mt-0.5 truncate text-[13px] text-mute">{sub}</div>}
      </div>
      {right}
    </Tag>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="eyebrow">{label}</span>
      <div className="mt-2">{children}</div>
      {hint && <span className="mt-1.5 block text-[12px] text-dim">{hint}</span>}
    </label>
  );
}

export const inputCls = 'h-12 w-full rounded-xl border border-transparent bg-ash px-4 outline-none transition focus:border-accent';
