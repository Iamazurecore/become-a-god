import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, BookMarked, Bot, ChevronRight, ClipboardCheck, Database, Download, Medal, Target, Trash2 } from 'lucide-react';
import { usePrefs, useProfile, useXp } from '@/hooks/useData';
import { CARD_STYLES, DEFAULT_RANK_XP, RANKS } from '@/rank/rankDefinitions';
import { reconcileRank } from '@/rank/rankProgressionService';
import { clearAllData, updatePrefs } from '@/services/appService';
import { RankEmblem } from '@/components/RankEmblem';
import { Button, Card, PageHeader, Section, Segmented, Sheet, Toggle, cx, inputCls } from '@/components/ui';
import { useToast } from '@/components/Toast';

export function Profile() {
  const nav = useNavigate();
  const toast = useToast();
  const prefs = usePrefs();
  const profile = useProfile();
  const xp = useXp();
  const [clearOpen, setClearOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [xpOpen, setXpOpen] = useState(false);
  const [thresholds, setThresholds] = useState<number[]>(prefs.rankXp);

  const links = [
    { to: '/rank', icon: Medal, label: 'Rank profile', sub: `${RANKS[xp.rank].name} · ${xp.total.toLocaleString('en-GB')} XP` },
    { to: '/missions', icon: Target, label: 'Missions', sub: 'Daily and weekly objectives' },
    { to: '/coach', icon: Bot, label: 'Fitness coach', sub: 'Analysis and answers from your training data' },
    { to: '/profile/assessment', icon: ClipboardCheck, label: 'Re-assess fitness', sub: 'Update tests, schedule, equipment or goals' },
    { to: '/profile/notifications', icon: Bell, label: 'Notifications', sub: prefs.notifications.enabled ? 'On' : 'Off' },
    { to: '/profile/install', icon: Download, label: 'Install on iPhone', sub: 'Add to Home Screen' },
    { to: '/profile/backup', icon: Database, label: 'Backup & restore', sub: 'Export, import, or clear data' },
    { to: '/profile/references', icon: BookMarked, label: 'References & methodology', sub: 'Sources behind the programme' },
  ];

  return (
    <div>
      <PageHeader eyebrow="Profile & settings" title={profile?.name || 'Operator'} />
      <div className="px-5 lg:px-0">
        <Link to="/rank" className="card mt-6 flex items-center gap-4 p-5 transition hover:border-line-2">
          <RankEmblem rank={xp.rank} size={56} />
          <div className="min-w-0 flex-1">
            <div className="font-display text-[20px] uppercase">{RANKS[xp.rank].name}</div>
            <div className="text-[13px] text-mute">
              {profile ? profile.fitnessLevel[0].toUpperCase() + profile.fitnessLevel.slice(1) : ''} · {profile?.trainingDays.length} days/week · {profile?.sessionMinutes} min
            </div>
          </div>
          <ChevronRight size={18} className="text-dim" />
        </Link>

        <div className="card mt-3 divide-y divide-line overflow-hidden">
          {links.map((l) => (
            <Link key={l.to} to={l.to} className="flex items-center gap-4 px-4 py-3.5 transition hover:bg-ash">
              <l.icon size={19} className="text-lime" />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-medium">{l.label}</div>
                <div className="truncate text-[12px] text-mute">{l.sub}</div>
              </div>
              <ChevronRight size={18} className="text-dim" />
            </Link>
          ))}
        </div>

        <Section title="Workout settings">
          <Card className="py-2">
            <div className="py-3">
              <div className="mb-2 text-[15px]">Units</div>
              <Segmented label="Units" value={prefs.units} onChange={(v) => updatePrefs({ units: v })} options={[{ value: 'metric', label: 'Metric (kg, cm)' }, { value: 'imperial', label: 'Imperial (lb, in)' }]} />
            </div>
            <div className="divide-y divide-line">
              <Toggle checked={prefs.sound} onChange={(v) => updatePrefs({ sound: v })} label="Sound cues" description="Countdown beeps and completion tones." />
              <Toggle checked={prefs.haptics} onChange={(v) => updatePrefs({ haptics: v })} label="Vibration" description="Where supported (not available on iPhone browsers)." />
              <Toggle checked={prefs.voice} onChange={(v) => updatePrefs({ voice: v })} label="Voice announcements" description="Speaks the next exercise name." />
              <Toggle checked={prefs.keepAwake} onChange={(v) => updatePrefs({ keepAwake: v })} label="Keep screen awake" description="During workouts, where supported." />
            </div>
            <div className="border-t border-line py-3">
              <div className="mb-2 text-[15px]">Reduce motion</div>
              <Segmented label="Reduce motion" value={prefs.reducedMotion} onChange={(v) => updatePrefs({ reducedMotion: v })} options={[{ value: 'system', label: 'System' }, { value: 'on', label: 'Reduce' }, { value: 'off', label: 'Full' }]} />
            </div>
          </Card>
        </Section>

        <Section title="Rank card style">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CARD_STYLES.map((c) => {
              const unlocked = xp.rank >= c.minRank;
              return (
                <button
                  key={c.id}
                  disabled={!unlocked}
                  onClick={() => updatePrefs({ cardStyle: c.id })}
                  aria-pressed={prefs.cardStyle === c.id}
                  className={cx('relative h-20 overflow-hidden rounded-2xl border p-3 text-left text-[13px] font-medium transition', c.id === 'default' ? 'bg-coal' : c.id, prefs.cardStyle === c.id ? 'border-lime' : 'border-line', !unlocked && 'opacity-40')}
                >
                  <span className="relative">{c.label}</span>
                  <span className="relative mt-1 block text-[11px] text-mute">{unlocked ? (prefs.cardStyle === c.id ? 'Equipped' : 'Unlocked') : `Unlocks at ${RANKS[c.minRank].name}`}</span>
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="Advanced">
          <Card className="divide-y divide-line p-0">
            <button onClick={() => { setThresholds(prefs.rankXp); setXpOpen(true); }} className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-ash">
              <div>
                <div className="text-[15px]">Rank XP thresholds</div>
                <div className="text-[12px] text-mute">Configure how much XP each rank needs</div>
              </div>
              <ChevronRight size={18} className="text-dim" />
            </button>
            <button onClick={() => nav('/intro')} className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-ash">
              <div className="text-[15px]">Replay intro</div>
              <ChevronRight size={18} className="text-dim" />
            </button>
            <button onClick={() => setClearOpen(true)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-danger hover:bg-ash">
              <Trash2 size={18} />
              <div className="text-[15px]">Clear all data</div>
            </button>
          </Card>
        </Section>
        <p className="mt-6 text-center text-[12px] text-dim">Become a God · v1.0 · Train with discipline. Progress with purpose.</p>
      </div>

      <Sheet
        open={xpOpen}
        onClose={() => setXpOpen(false)}
        title="Rank thresholds"
        footer={
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setThresholds(DEFAULT_RANK_XP)}>
              Defaults
            </Button>
            <Button
              className="flex-1"
              onClick={async () => {
                const t = [0, ...thresholds.slice(1)];
                for (let i = 1; i < t.length; i++) if (!(t[i] > t[i - 1])) return toast('Each rank must need more XP than the one before.', 'danger');
                await updatePrefs({ rankXp: t });
                await reconcileRank(t);
                toast('Rank thresholds saved.', 'lime');
                setXpOpen(false);
              }}
            >
              Save
            </Button>
          </div>
        }
      >
        <p className="mb-4 text-[13px] text-mute">Ranks already earned are never taken away. Lowering thresholds may trigger rank-ups.</p>
        <div className="space-y-2">
          {RANKS.map((r, i) => (
            <div key={r.index} className="flex items-center gap-3">
              <RankEmblem rank={i} size={28} />
              <div className="flex-1 text-[14px]">{r.name}</div>
              <input
                inputMode="numeric"
                disabled={i === 0}
                aria-label={`${r.name} XP`}
                className={cx(inputCls, 'h-10 w-28 text-right num')}
                value={thresholds[i] ?? ''}
                onChange={(e) => {
                  const v = Number(e.target.value.replace(/\D/g, ''));
                  setThresholds((t) => t.map((x, j) => (j === i ? v : x)));
                }}
              />
            </div>
          ))}
        </div>
      </Sheet>

      <Sheet
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Clear all data?"
        footer={
          <Button
            variant="danger"
            block
            disabled={confirmText.trim().toUpperCase() !== 'DELETE'}
            onClick={async () => {
              await clearAllData();
              if (!import.meta.env.VITE_PREVIEW) window.location.hash = '#/';
              window.location.reload();
            }}
          >
            Permanently delete everything
          </Button>
        }
      >
        <p className="text-[14px] leading-relaxed text-mute">This permanently deletes your profile, programme, workout history, measurements, progress photos, XP and ranks from this device. It cannot be undone. Export a backup first if you might want it later.</p>
        <label className="mt-4 block">
          <span className="text-[13px] text-mute">Type DELETE to confirm</span>
          <input className={cx(inputCls, 'mt-2')} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoCapitalize="characters" />
        </label>
      </Sheet>
    </div>
  );
}
