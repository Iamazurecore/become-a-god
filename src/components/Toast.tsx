import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from './ui';

interface ToastItem {
  id: number;
  text: ReactNode;
  tone: 'default' | 'accent' | 'danger';
}

const Ctx = createContext<(text: ReactNode, tone?: ToastItem['tone'], sticky?: boolean) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((text: ReactNode, tone: ToastItem['tone'] = 'default', sticky = false) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-2), { id, text, tone }]);
    if (!sticky) setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3600);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex flex-col items-center gap-2 px-4 pt-safe" aria-live="polite">
          {items.map((t) => (
            <div
              key={t.id}
              className={cx(
                'pointer-events-auto mt-2 max-w-md rounded-2xl border px-5 py-3 text-[16px] shadow-2xl backdrop-blur animate-[toastIn_.35s_cubic-bezier(.16,1,.3,1)]',
                t.tone === 'accent' && 'border-transparent bg-[#2c2c2e]/95 text-bone',
                t.tone === 'danger' && 'border-transparent bg-[#2c2c2e]/95 text-danger',
                t.tone === 'default' && 'border-line bg-ash/95 text-bone',
              )}
            >
              {t.text}
            </div>
          ))}
          <style>{`@keyframes toastIn{from{transform:translateY(-12px);opacity:0}}`}</style>
        </div>,
        document.body,
      )}
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
