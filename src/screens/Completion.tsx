import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import gsap from 'gsap';
import { Check } from 'lucide-react';
import { db } from '@/db/db';
import { EXERCISE_MAP } from '@/data/exercises';
import { COMPLETION_LINES, daySeed, pick } from '@/data/quotes';
import { usePrefs } from '@/hooks/useData';
import { formatDuration } from '@/lib/date';
import { motionOK } from '@/lib/motion';
import { sounds } from '@/lib/feedback';
import { rankProgress, RANKS } from '@/rank/rankDefinitions';
import { ACHIEVEMENTS } from '@/rank/achievementService';
import type { FinishSummary } from '@/services/sessionService';
import { applyVariation } from '@/services/sessionService';
import { AnimatedNumber, XpBar } from '@/components/RankCard';
import { RankEmblem } from '@/components/RankEmblem';
import { useRankHold } from '@/components/RankUpOverlay';
import { Button } from '@/components/ui';
import { useToast } from '@/components/Toast';

export function Completion() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const prefs = usePrefs();
  const session = useLiveQuery(() => db.sessions.get(id), [id]);
  const summary: FinishSummary | null = useMemo(() => (session?.summary ? JSON.parse(session.summary) : null), [session?.summary]);
  const { setHold } = useRankHold();
  const root = useRef<HTMLDivElement>(null);
  const played = useRef(false);
  const [step, setStep] = useState(0);

  // the rank-up scene waits until this summary is dismissed
  useEffect(() => {
    setHold(true);
    return () => setHold(false);
  }, [setHold]);

  useEffect(() => {
    if (!summary || played.current || !root.current) return;
    played.current = true;
    if (prefs.sound && summary.status === 'completed') sounds.done();
    if (!motionOK()) return;
    const q = (s: string) => root.current!.querySelectorAll(s);
    const tl = gsap.timeline();
    tl.from(q('[data-check]'), { scale: 0, duration: 0.7, ease: 'back.out(2.2)' })
      .from(q('[data-title]'), { y: 30, opacity: 0, duration: 0.7, ease: 'expo.out' }, 0.2)
      .from(q('[data-in]'), { y: 18, opacity: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08 }, 0.45);
    return () => {
      tl.kill();
    };
  }, [summary, prefs.sound]);

  if (session === undefined) return null;
  if (!session || !summary) {
    return (
      <div className="flex h-(--app-h) flex-col items-center justify-center gap-4 bg-ink px-6 text-center">
        <p className="text-mute">This workout has no completion summary.</p>
        <Button onClick={() => nav('/', { replace: true })}>Back to Today</Button>
      </div>
    );
  }

  const after = rankProgress(summary.xpAfter, prefs.rankXp);
  const line = summary.status === 'completed' ? pick(COMPLETION_LINES, daySeed(id)) : 'Partial session logged. Every set still counts.';

  // an exercise can appear twice in one workout; show its message once
  const progress = summary.progress.filter((p, i, all) => all.findIndex((x) => x.exerciseId === p.exerciseId && x.message === p.message) === i);
  const pages = ['summary', ...(summary.progress.length || summary.prs.length ? ['progress'] : []), 'xp'] as const;
  const page = pages[Math.min(step, pages.length - 1)];
  const last = step >= pages.length - 1;
  const row = 'flex items-start justify-between gap-4 px-5 py-3 text-[17px]';

  return (
    <div ref={root} className="mx-auto flex min-h-(--app-h) max-w-lg flex-col px-5 pb-safe pt-safe">
      <div key={page} className="flex flex-1 flex-col justify-center py-10">
        {page === 'summary' && (
          <div className="text-center">
            <div data-check className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-blood">
              <Check size={48} strokeWidth={3} />
            </div>
            <h1 data-title className="font-display mt-7 text-[34px]">{summary.status === 'completed' ? 'Workout complete' : 'Session saved'}</h1>
            <p data-title className="mt-2 text-[17px] leading-snug text-mute">{line}</p>
            <dl data-in className="mt-10 grid grid-cols-3">
              {(
                [
                  [formatDuration(summary.durationMs), 'Time'],
                  [summary.sets, 'Sets'],
                  summary.reps || !summary.seconds ? [summary.reps.toLocaleString('en-GB'), 'Reps'] : [`${Math.round(summary.seconds)}s`, 'Held'],
                ] as const
              ).map(([v, l]) => (
                <div key={l} className="flex flex-col-reverse">
                  <dt className="mt-1 text-[15px] text-mute">{l}</dt>
                  <dd className="font-display num text-[28px]">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {page === 'progress' && (
          <div>
            <h1 className="font-display text-[34px]">{summary.prs.length ? 'New records' : 'Next time'}</h1>
            {summary.prs.length > 0 && (
              <ul className="card rows mt-6">
                {summary.prs.map((p) => {
                  const unit = p.type === 'max-hold' ? 's' : ' reps';
                  return (
                    <li key={p.exerciseId + p.type} className={row}>
                      <span>
                        {EXERCISE_MAP[p.exerciseId]?.name}
                        <span className="block text-[14px] text-mute">New record, was {p.previous}{unit}</span>
                      </span>
                      <span className="num shrink-0 font-semibold text-gold">{p.value}{unit}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            {progress.length > 0 && (
              <ul className="card rows mt-6">
                {progress.map((p) => (
                  <li key={p.exerciseId} className="px-5 py-4">
                    <div className="text-[17px]">{EXERCISE_MAP[p.exerciseId]?.name}</div>
                    <div className="mt-0.5 text-[15px] leading-snug text-mute">{p.message}</div>
                    {p.type === 'variation' && p.toExerciseId && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="mt-3 bg-ash-3"
                        onClick={async () => {
                          await applyVariation(p.exerciseId, p.toExerciseId!);
                          toast(`${EXERCISE_MAP[p.toExerciseId!]?.name} added to your programme.`, 'accent');
                        }}
                      >
                        Upgrade to {EXERCISE_MAP[p.toExerciseId]?.name}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {page === 'xp' && (
          <div className="text-center">
            <RankEmblem rank={after.rank} size={180} glow className="mx-auto" />
            <h1 className="font-display mt-6 text-[44px]">
              +<AnimatedNumber value={summary.xpTotal} /> XP
            </h1>
            <XpBar pct={after.pct} className="mt-6" />
            <p className="num mt-3 text-[15px] text-mute">{after.next === null ? 'Highest rank reached' : `${after.toNext.toLocaleString('en-GB')} XP to ${RANKS[after.rank + 1].name}`}</p>
            {summary.xp.length === 0 && <p className="mt-4 text-[15px] text-mute">XP needs at least 3 logged sets.</p>}
            {summary.capped && <p className="mt-4 text-[15px] text-mute">You reached today’s workout XP limit. Sets and records still count.</p>}
            {(summary.missions.length > 0 || summary.achievements.length > 0) && (
              <ul className="card rows mt-8 text-left">
                {summary.achievements.map((a) => (
                  <li key={a} className={row}>
                    {ACHIEVEMENTS.find((x) => x.id === a)?.name}
                    <span className="shrink-0 text-mute">Achievement</span>
                  </li>
                ))}
                {summary.missions.map((m) => (
                  <li key={m} className={row}>
                    {m}
                    <span className="shrink-0 text-mute">Mission</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="pb-4">
        <Button size="lg" block onClick={() => (last ? nav('/', { replace: true }) : setStep(step + 1))}>
          {last ? 'Done' : 'Continue'}
        </Button>
        <Button variant="ghost" block className="mt-1 bg-transparent text-accent" onClick={() => nav(`/progress/history/${id}`)}>
          View workout details
        </Button>
      </div>
    </div>
  );
}
