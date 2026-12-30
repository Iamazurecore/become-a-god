import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowUp, Bot, Cloud, Settings2, Trash2 } from 'lucide-react';
import { db } from '@/db/db';
import type { WorkoutTemplate } from '@/domain/types';
import { usePrefs, useProfile, useProgramme } from '@/hooks/useData';
import { buildRemoteContext, coachReply, type CoachReply } from '@/services/coachEngine';
import { updatePrefs } from '@/services/appService';
import { Button, Chip, Field, IconButton, PageHeader, Sheet, Toggle, cx, inputCls } from '@/components/ui';
import { useToast } from '@/components/Toast';

const SUGGESTIONS = ['How am I doing this week?', 'What muscle groups am I neglecting?', 'Am I ready to progress?', 'Build me a 20 minute chest and triceps routine', 'How do I do a pike push-up properly?', 'I’m really sore — should I train?'];

export default function Coach() {
  const nav = useNavigate();
  const toast = useToast();
  const prefs = usePrefs();
  const profile = useProfile();
  const programme = useProgramme();
  const messages = useLiveQuery(() => db.coach.orderBy('at').toArray(), []) ?? [];
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState(false);
  const [endpoint, setEndpoint] = useState(prefs.coachEndpoint ?? '');
  const [useRemote, setUseRemote] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, busy]);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || !profile || busy) return;
    setInput('');
    setBusy(true);
    await db.coach.add({ role: 'user', text: q, at: Date.now() });
    const ctx = { profile, programme: programme ?? null, prefs };
    let reply: CoachReply = await coachReply(q, ctx);
    // Optional user-hosted AI endpoint. Safety red flags are always answered locally.
    const local = reply.text.startsWith('Stop');
    if (useRemote && prefs.coachEndpoint && !local && !reply.routine) {
      try {
        const res = await fetch(prefs.coachEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: q, context: await buildRemoteContext(ctx) }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { reply?: string };
        if (data.reply) reply = { text: data.reply };
      } catch (e) {
        toast(`AI endpoint unavailable (${(e as Error).message}). Showing the on-device answer.`);
      }
    }
    await db.coach.add({ role: 'coach', text: reply.text, at: Date.now(), payload: JSON.stringify({ routine: reply.routine, links: reply.links }) });
    setBusy(false);
  };

  const saveRoutine = async (r: WorkoutTemplate) => {
    await db.templates.put({ ...r, updatedAt: Date.now() });
    toast('Routine saved to My routines.', 'accent');
    nav(`/workouts/t/${r.id}`);
  };

  return (
    <div className="flex min-h-[calc(var(--app-h)-84px-env(safe-area-inset-bottom))] flex-col tab:min-h-(--app-h)">
      <PageHeader
        back
       
        title="Fitness coach"
        right={
          <>
            {messages.length > 0 && (
              <IconButton label="Clear conversation" onClick={() => db.coach.clear()}>
                <Trash2 size={18} />
              </IconButton>
            )}
            <IconButton label="Coach settings" onClick={() => setSettings(true)}>
              <Settings2 size={18} />
            </IconButton>
          </>
        }
      />
      <div className="flex-1 px-5 pt-4 tab:px-0">
        {messages.length === 0 && (
          <div className="card p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 text-accent">
                <Bot size={20} />
              </div>
              <div className="text-[15px] font-semibold">Ask about your training</div>
            </div>
            <p className="mt-3 text-[14px] leading-relaxed text-mute">I analyse the workouts you’ve logged — volume, consistency, recovery check-ins and progression — and answer from the exercise library. I never invent your numbers, and I can’t diagnose injuries or medical issues. Works fully offline.</p>
          </div>
        )}
        <div className="mt-4 space-y-3">
          {messages.map((m) => {
            const payload = m.payload ? (JSON.parse(m.payload) as { routine?: WorkoutTemplate; links?: { label: string; to: string }[] }) : {};
            return (
              <div key={m.id} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cx('max-w-[88%] whitespace-pre-wrap rounded-[20px] px-4 py-3 text-[14px] leading-relaxed', m.role === 'user' ? 'rounded-br-md bg-blood text-accent-ink' : 'rounded-bl-md border border-line bg-coal')}>
                  {m.text}
                  {payload.routine && (
                    <Button size="sm" className="mt-3" onClick={() => saveRoutine(payload.routine!)}>
                      Save routine
                    </Button>
                  )}
                  {payload.links && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {payload.links.map((l) => (
                        <Link key={l.to + l.label} to={l.to} className="rounded-full bg-ash-2 px-3 py-1.5 text-[13px] text-accent hover:bg-ash-3">
                          {l.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {busy && <div className="w-16 rounded-[20px] border border-line bg-coal px-4 py-3 text-mute">…</div>}
          <div ref={end} />
        </div>
      </div>

      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-10 bg-gradient-to-t from-ink via-ink to-transparent px-5 pb-3 pt-6 tab:bottom-0 tab:px-0">
        <div className="no-scrollbar -mx-5 mb-3 flex gap-2 overflow-x-auto px-5 tab:mx-0 tab:px-0">
          {SUGGESTIONS.map((s) => (
            <Chip key={s} onClick={() => send(s)}>
              {s}
            </Chip>
          ))}
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <label className="flex-1">
            <span className="sr-only">Message the coach</span>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask your coach…" className="h-12 w-full rounded-full border border-line bg-ash px-5 outline-none focus:border-accent" />
          </label>
          {prefs.coachEndpoint && (
            <IconButton label={useRemote ? 'Using AI endpoint' : 'Using on-device coach'} type="button" onClick={() => setUseRemote((v) => !v)} className={cx('h-12 w-12', useRemote && 'bg-accent/15 text-accent')}>
              <Cloud size={18} />
            </IconButton>
          )}
          <IconButton label="Send" type="submit" disabled={!input.trim() || busy} className="h-12 w-12 bg-blood text-accent-ink hover:bg-blood">
            <ArrowUp size={20} />
          </IconButton>
        </form>
      </div>

      <Sheet
        open={settings}
        onClose={() => setSettings(false)}
        title="Coach settings"
        footer={
          <Button
            block
            onClick={async () => {
              const v = endpoint.trim();
              if (v && !/^https:\/\//i.test(v)) return toast('The endpoint must use https://', 'danger');
              await updatePrefs({ coachEndpoint: v || undefined });
              toast('Saved.', 'accent');
              setSettings(false);
            }}
          >
            Save
          </Button>
        }
      >
        <p className="text-[14px] leading-relaxed text-mute">
          The coach runs entirely on this device. Optionally, you can connect your own AI proxy — a small server you host that holds the API key. The app never stores or sends an API key; it only sends your message and an anonymous training summary to the URL you enter.
        </p>
        <div className="mt-4">
          <Field label="Your AI proxy URL (optional)" hint="See server/coach-proxy.ts in the project for a ready-made Cloudflare Worker.">
            <input className={inputCls} placeholder="https://coach.your-domain.workers.dev" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} inputMode="url" autoCapitalize="none" autoCorrect="off" />
          </Field>
        </div>
        <Toggle checked={useRemote} onChange={setUseRemote} label="Use AI endpoint in this conversation" description="Safety questions are always answered on-device first." />
      </Sheet>
    </div>
  );
}
