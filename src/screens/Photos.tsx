import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Camera, Lock, Trash2 } from 'lucide-react';
import { db } from '@/db/db';
import type { ProgressPhoto } from '@/domain/types';
import { dayKey, formatDay } from '@/lib/date';
import { Button, Card, Empty, Field, IconButton, PageHeader, Section, Segmented, Sheet, inputCls } from '@/components/ui';
import { useToast } from '@/components/Toast';

type View = ProgressPhoto['view'];

/** Downscale and re-encode on device; also strips EXIF metadata such as location. */
async function processImage(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions).catch(() => null);
  const src: CanvasImageSource & { width: number; height: number } = bmp ?? (await loadImg(file));
  const max = 1600;
  const scale = Math.min(1, max / Math.max(src.width, src.height));
  const w = Math.round(src.width * scale);
  const h = Math.round(src.height * scale);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.drawImage(src, 0, 0, w, h);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode image'))), 'image/jpeg', 0.85));
  return { blob, width: w, height: h };
}

function loadImg(file: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Unsupported image'));
    img.src = URL.createObjectURL(file);
  });
}

function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

function Thumb({ p, onClick }: { p: ProgressPhoto; onClick: () => void }) {
  const url = useObjectUrl(p.blob);
  return (
    <button onClick={onClick} className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-line bg-ash">
      {url && <img src={url} alt={`${p.view} view, ${formatDay(p.date)}`} className="h-full w-full object-cover" />}
      <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] backdrop-blur">{p.view}</span>
    </button>
  );
}

function Full({ p }: { p?: ProgressPhoto }) {
  const url = useObjectUrl(p?.blob);
  if (!p) return <div className="flex aspect-[3/4] items-center justify-center rounded-2xl border border-dashed border-line text-[12px] text-dim">No photo</div>;
  return (
    <figure>
      <div className="aspect-[3/4] overflow-hidden rounded-2xl border border-line bg-ash">{url && <img src={url} alt={`${p.view} view, ${formatDay(p.date)}`} className="h-full w-full object-cover" />}</div>
      <figcaption className="mt-1.5 text-center text-[12px] text-mute">{formatDay(p.date, { day: 'numeric', month: 'short', year: 'numeric' })}</figcaption>
    </figure>
  );
}

export default function Photos() {
  const toast = useToast();
  const photos = useLiveQuery(() => db.photos.orderBy('date').toArray(), []) ?? [];
  const fileRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<View>('front');
  const [date, setDate] = useState(dayKey());
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<ProgressPhoto | null>(null);
  const [cmpView, setCmpView] = useState<View>('front');
  const ofView = useMemo(() => photos.filter((p) => p.view === cmpView), [photos, cmpView]);
  const [aIdx, setA] = useState(0);
  const [bIdx, setB] = useState(-1);
  const a = ofView[Math.min(aIdx, ofView.length - 1)];
  const b = ofView[bIdx < 0 ? ofView.length - 1 : Math.min(bIdx, ofView.length - 1)];
  const dates = [...new Set(photos.map((p) => p.date))].sort().reverse();

  const onFile = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try {
      const { blob, width, height } = await processImage(f);
      await db.photos.add({ date, view, blob, width, height });
      toast('Photo saved privately on this device.', 'lime');
    } catch (e) {
      toast(`Could not save photo: ${(e as Error).message}`, 'danger');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div>
      <PageHeader back eyebrow="Progress" title="Progress photos" />
      <div className="px-5 lg:px-0">
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-line bg-coal p-4 text-[13px] leading-relaxed text-mute">
          <Lock size={16} className="mt-0.5 shrink-0 text-lime" />
          Photos are stored only in this app’s private storage on this device, resized and stripped of location metadata. They are never uploaded. They are excluded from backups unless you choose to include them.
        </div>

        <Card className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="eyebrow mb-2">View</div>
              <Segmented label="Photo view" value={view} onChange={setView} options={[{ value: 'front', label: 'Front' }, { value: 'side', label: 'Side' }, { value: 'back', label: 'Back' }]} />
            </div>
            <Field label="Date">
              <input type="date" className={inputCls} value={date} max={dayKey()} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <Button block className="mt-4" icon={<Camera size={18} />} disabled={busy} onClick={() => fileRef.current?.click()}>
            {busy ? 'Saving…' : `Add ${view} photo`}
          </Button>
          <p className="mt-2 text-[12px] text-dim">Tip: same spot, lighting, time of day and pose each time.</p>
        </Card>

        {photos.length >= 2 && (
          <Section title="Compare">
            <Card>
              <Segmented label="Compare view" value={cmpView} onChange={(v) => { setCmpView(v); setA(0); setB(-1); }} options={[{ value: 'front', label: 'Front' }, { value: 'side', label: 'Side' }, { value: 'back', label: 'Back' }]} />
              {ofView.length >= 1 ? (
                <>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <Full p={a} />
                    <Full p={b} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <select aria-label="Before photo" className={inputCls} value={Math.min(aIdx, ofView.length - 1)} onChange={(e) => setA(Number(e.target.value))}>
                      {ofView.map((p, i) => (
                        <option key={p.id} value={i}>
                          {formatDay(p.date, { day: 'numeric', month: 'short', year: 'numeric' })}
                        </option>
                      ))}
                    </select>
                    <select aria-label="After photo" className={inputCls} value={bIdx < 0 ? ofView.length - 1 : Math.min(bIdx, ofView.length - 1)} onChange={(e) => setB(Number(e.target.value))}>
                      {ofView.map((p, i) => (
                        <option key={p.id} value={i}>
                          {formatDay(p.date, { day: 'numeric', month: 'short', year: 'numeric' })}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <p className="mt-4 text-[13px] text-dim">No {cmpView} photos yet.</p>
              )}
            </Card>
          </Section>
        )}

        <Section title="Timeline">
          {dates.length ? (
            <div className="space-y-5">
              {dates.map((d) => (
                <div key={d}>
                  <div className="eyebrow mb-2">{formatDay(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</div>
                  <div className="grid grid-cols-3 gap-2">
                    {photos
                      .filter((p) => p.date === d)
                      .map((p) => (
                        <Thumb key={p.id} p={p} onClick={() => setSelected(p)} />
                      ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty icon={<Camera size={28} />} title="No photos yet" body="Front, side and back photos every 2–4 weeks show change that mirrors and scales miss." />
          )}
        </Section>
      </div>

      <Sheet open={!!selected} onClose={() => setSelected(null)} title={selected ? `${selected.view} · ${formatDay(selected.date)}` : ''}>
        {selected && (
          <>
            <Full p={selected} />
            <div className="mt-4 flex justify-end">
              <IconButton
                label="Delete photo"
                onClick={async () => {
                  if (selected.id !== undefined) await db.photos.delete(selected.id);
                  setSelected(null);
                  toast('Photo deleted.');
                }}
              >
                <Trash2 size={18} />
              </IconButton>
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}
