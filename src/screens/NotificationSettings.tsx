import { useState } from 'react';
import { usePrefs } from '@/hooks/useData';
import { permission, requestPermission } from '@/rank/notificationService';
import { updatePrefs } from '@/services/appService';
import { Button, Card, Field, PageHeader, Section, Toggle, inputCls } from '@/components/ui';
import { useToast } from '@/components/Toast';

export default function NotificationSettings() {
  const prefs = usePrefs();
  const toast = useToast();
  const [perm, setPerm] = useState(permission());
  const n = prefs.notifications;
  const set = (patch: Partial<typeof n>) => updatePrefs({ notifications: { ...n, ...patch } });

  return (
    <div>
      <PageHeader back eyebrow="Settings" title="Notifications" sub="Encouraging, never guilt-based, and never on rest days unless you ask." />
      <div className="px-5 lg:px-0">
        <Card className="mt-6">
          <Toggle
            checked={n.enabled && perm === 'granted'}
            onChange={async (v) => {
              if (!v) return set({ enabled: false });
              const p = await requestPermission();
              setPerm(p);
              if (p === 'granted') {
                await set({ enabled: true });
                toast('Notifications on.', 'lime');
              } else if (p === 'unsupported') toast('This browser doesn’t support notifications here. On iPhone, install the app to your Home Screen first (iOS 16.4+).', 'danger');
              else toast('Permission was not granted. You can allow it in your device settings.', 'danger');
            }}
            label="Allow notifications"
            description={perm === 'denied' ? 'Blocked in system settings.' : perm === 'unsupported' ? 'Not supported in this browser context.' : undefined}
          />
        </Card>
        <Section title="What to send">
          <Card className="divide-y divide-line py-1">
            <Toggle checked={n.workoutReminders} onChange={(v) => set({ workoutReminders: v })} label="Workout reminders" description="On planned training days if you haven’t trained yet." />
            <Toggle checked={n.restDayReminders} onChange={(v) => set({ restDayReminders: v })} label="Rest-day reminders" description="Off by default. Suggests optional recovery." />
            <Toggle checked={n.missionUpdates} onChange={(v) => set({ missionUpdates: v })} label="Mission completions" />
            <Toggle checked={n.rankUpdates} onChange={(v) => set({ rankUpdates: v })} label="Rank progression" />
            <Toggle checked={n.weeklySummary} onChange={(v) => set({ weeklySummary: v })} label="Weekly summary" description="Mondays." />
          </Card>
        </Section>
        <Section title="Timing">
          <Card className="grid grid-cols-3 gap-3">
            <Field label="Reminder">
              <input type="time" className={inputCls} value={n.reminderTime} onChange={(e) => set({ reminderTime: e.target.value })} />
            </Field>
            <Field label="Quiet from">
              <input type="time" className={inputCls} value={n.quietStart} onChange={(e) => set({ quietStart: e.target.value })} />
            </Field>
            <Field label="Quiet until">
              <input type="time" className={inputCls} value={n.quietEnd} onChange={(e) => set({ quietEnd: e.target.value })} />
            </Field>
          </Card>
        </Section>
        <div className="mt-6 rounded-2xl border border-line bg-coal p-4 text-[13px] leading-relaxed text-mute">
          <strong className="text-bone">How reminders work.</strong> This is a private app with no server, so it can’t push notifications to a closed app. Reminders are checked whenever you open the app or return to it, at most once per day each. For a guaranteed daily nudge, also set a repeating alarm or reminder on your phone.
        </div>
        {perm === 'granted' && (
          <Button
            variant="ghost"
            block
            className="mt-4"
            onClick={async () => {
              const reg = await navigator.serviceWorker?.getRegistration();
              const opts = { body: 'Your next rank is within reach. Complete today’s planned session.', icon: './icons/icon-192.png' };
              if (reg) await reg.showNotification('Become a God', opts);
              else new Notification('Become a God', opts);
            }}
          >
            Send a test notification
          </Button>
        )}
      </div>
    </div>
  );
}
