import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download, Upload } from 'lucide-react';
import { db } from '@/db/db';
import { exportBackup, importBackup } from '@/services/appService';
import { dayKey } from '@/lib/date';
import { Button, Card, PageHeader, Section, Sheet, Toggle } from '@/components/ui';
import { useToast } from '@/components/Toast';

export default function Backup() {
  const toast = useToast();
  const [photos, setPhotos] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const counts = useLiveQuery(async () => ({ sessions: await db.sessions.count(), measurements: await db.measurements.count(), photos: await db.photos.count(), xp: await db.xp.count() }), []);

  const doExport = async () => {
    setBusy(true);
    try {
      const blob = await exportBackup(photos);
      const name = `become-a-god-backup-${dayKey()}.json`;
      const f = new File([blob], name, { type: 'application/json' });
      // iOS: the share sheet is the most reliable way to save a file ("Save to Files")
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: 'Become a God backup' }).catch(() => {});
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
      toast('Backup created.', 'lime');
    } catch (e) {
      toast(`Export failed: ${(e as Error).message}`, 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader back eyebrow="Data" title="Backup & restore" sub="Everything is stored locally on this device. Export a backup regularly — especially before changing phones or clearing browser data." />
      <div className="px-5 lg:px-0">
        {counts && (
          <Card className="mt-6 grid grid-cols-4 gap-2 text-center">
            {[
              ['Sessions', counts.sessions],
              ['Measurements', counts.measurements],
              ['Photos', counts.photos],
              ['XP events', counts.xp],
            ].map(([l, v]) => (
              <div key={l}>
                <div className="font-display num text-[22px]">{v}</div>
                <div className="text-[11px] text-mute">{l}</div>
              </div>
            ))}
          </Card>
        )}
        <Section title="Export">
          <Card>
            <Toggle checked={photos} onChange={setPhotos} label="Include progress photos" description="Makes the file much larger and puts your photos inside it — store it somewhere private." />
            <Button className="mt-3" block icon={<Download size={18} />} disabled={busy} onClick={doExport}>
              {busy ? 'Preparing…' : 'Export backup (.json)'}
            </Button>
          </Card>
        </Section>
        <Section title="Restore">
          <Card>
            <p className="text-[14px] leading-relaxed text-mute">Restoring replaces all current data in the app with the backup’s contents.</p>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setPending(await f.text());
                e.target.value = '';
              }}
            />
            <Button className="mt-4" variant="outline" block icon={<Upload size={18} />} onClick={() => file.current?.click()}>
              Choose backup file
            </Button>
          </Card>
        </Section>
      </div>
      <Sheet
        open={!!pending}
        onClose={() => setPending(null)}
        title="Replace current data?"
        footer={
          <Button
            variant="danger"
            block
            disabled={busy}
            onClick={async () => {
              if (!pending) return;
              setBusy(true);
              try {
                const r = await importBackup(pending);
                toast(`Restored ${r.rows} records.`, 'lime');
                setPending(null);
                setTimeout(() => window.location.reload(), 600);
              } catch (e) {
                toast((e as Error).message, 'danger');
              } finally {
                setBusy(false);
              }
            }}
          >
            Replace with backup
          </Button>
        }
      >
        <p className="text-[14px] leading-relaxed text-mute">Your current workouts, measurements, XP and settings on this device will be overwritten by the backup. Photos are only replaced if the backup includes them. Consider exporting the current data first.</p>
      </Sheet>
    </div>
  );
}
