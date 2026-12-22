import { useState } from 'react';
import type { Readiness } from '@/domain/types';
import { readinessPoor } from '@/services/sessionService';
import { Button, Segmented, Sheet, Toggle } from './ui';

export function ReadinessSheet({ open, onClose, onStart }: { open: boolean; onClose: () => void; onStart: (r: Readiness) => void }) {
  const [r, setR] = useState<Readiness>({ sleep: 2, soreness: 2, energy: 2, pain: false });
  const poor = readinessPoor(r);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Readiness check"
      footer={
        <Button size="lg" block onClick={() => onStart(r)}>
          {poor ? 'Start adjusted session' : 'Start workout'}
        </Button>
      }
    >
      <p className="text-[14px] leading-relaxed text-mute">Ten seconds that keep training productive. Low recovery means one set fewer per exercise today and no progression — never more.</p>
      <div className="mt-5 space-y-5">
        <div>
          <div className="eyebrow mb-2">Sleep last night</div>
          <Segmented label="Sleep" value={r.sleep} onChange={(v) => setR({ ...r, sleep: v })} options={[{ value: 1, label: 'Poor' }, { value: 2, label: 'OK' }, { value: 3, label: 'Great' }]} />
        </div>
        <div>
          <div className="eyebrow mb-2">Muscle soreness</div>
          <Segmented label="Soreness" value={r.soreness} onChange={(v) => setR({ ...r, soreness: v })} options={[{ value: 1, label: 'None' }, { value: 2, label: 'Mild' }, { value: 3, label: 'High' }]} />
        </div>
        <div>
          <div className="eyebrow mb-2">Energy</div>
          <Segmented label="Energy" value={r.energy} onChange={(v) => setR({ ...r, energy: v })} options={[{ value: 1, label: 'Low' }, { value: 2, label: 'Normal' }, { value: 3, label: 'High' }]} />
        </div>
        <Toggle checked={r.pain} onChange={(v) => setR({ ...r, pain: v })} label="Any pain (not normal muscle soreness)?" description="Joint pain, sharp pain, or anything that worries you." />
      </div>
      {r.pain && (
        <div className="mt-2 rounded-2xl border border-danger/30 bg-danger/[0.06] p-4 text-[13px] leading-relaxed">
          Skip any exercise that loads the painful area, or rest today. If pain is sharp, getting worse, or comes with swelling, numbness, chest pain or dizziness, don’t train — speak to a doctor or physiotherapist (in the UK, NHS 111; call 999 for chest pain).
        </div>
      )}
      {poor && !r.pain && <div className="mt-2 rounded-2xl border border-warn/30 bg-warn/[0.06] p-4 text-[13px] leading-relaxed">Recovery looks low. Today’s session will be one set lighter per exercise. Good training is the training you can recover from.</div>}
    </Sheet>
  );
}
