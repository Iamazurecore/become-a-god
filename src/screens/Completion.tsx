import { useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import gsap from 'gsap';
import { Award, Check, TrendingUp, Trophy } from 'lucide-react';
import { db } from '@/db/db';
import { EXERCISE_MAP, GROUP_LABEL } from '@/data/exercises';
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
import { Button, Tag } from '@/components/ui';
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

  // hold the rank-up cinematic until this screen's own animation has played
  useEffect(() => {
    setHold(true);
    const t = setTimeout(() => setHold(false), motionOK() ? 2600 : 300);
    return () => {
      clearTimeout(t);
      setHold(false);
    };
  }, [setHold]);

  useEffect(() => {
    if (!summary || played.current || !root.current) return;
    played.current = true;
    if (prefs.sound && summary.status === 'completed') sounds.done();
    if (!motionOK()) return;
    const q = (s: string) => root.current!.querySelectorAll(s);
    const tl = gsap.timeline();
    tl.from(q('[data-check]'), { scale: 0, rotate: -90, duration: 0.7, ease: 'back.out(2.2)' })
      .from(q('[data-ring]'), { scale: 0.6, opacity: 0, duration: 0.9, ease: 'expo.out' }, 0)
      .from(q('[data-title]'), { y: 30, opacity: 0, duration: 0.7, ease: 'expo.out' }, 0.2)
      .from(q('[data-in]'), { y: 18, opacity: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08 }, 0.45);
    return () => {
      tl.kill();
    };
  }, [summary, prefs.sound]);

  if (session === undefined) return null;
  if (!session || !summary) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-ink px-6 text-center">
        <p className="text-mute">This workout has no completion summary.</p>
        <Button onClick={() => nav('/', { replace: true })}>Back to dashboard</Button>
      </div>
    );
  }

  const after = rankProgress(summary.xpAfter, prefs.rankXp);
  const line = summary.status === 'completed' ? pick(COMPLETION_LINES, daySeed(id)) : 'Partial session logged. Every set still counts.';

  return (
    <div ref={root} className="min-h-dvh bg-ink px-5 pb-safe pt-safe">
      <div className="mx-auto max-w-lg">
        <div className="relative mt-10 flex flex-col items-center text-center">
          <div data-ring className="absolute -top-16 h-72 w-72 rounded-full" style={{ background: 'radial-gradient(circle, rgba(200,255,46,.18), transparent 65%)' }} />
          <div data-check className="relative flex h-20 w-20 items-center justify-center rounded-full bg-lime text-lime-ink">
            <Check size={40} strokeWidth={3} />
          </div>
          <div data-title className="relative">
            <div className="eyebrow mt-6 text-lime">{summary.status === 'completed' ? 'Workout completed' : 'Session saved'}</div>
            <h1 className="font-display mt-3 text-[38px] uppercase">{session.templateName}</h1>
            <p className="mt-3 text-[16px] text-bone/85">“{line}”</p>
          </div>
        </div>

        <div data-in className="card mt-8 grid grid-cols-2 gap-5 p-5">
          <div>
            <div className="font-display num text-[30px]">{formatDuration(summary.durationMs)}</div>
            <div className="text-[12px] text-mute">Total duration</div>
          </div>
          <div>
            <div className="font-display num text-[30px]">{summary.exercises}</div>
            <div className="text-[12px] text-mute">Exercises completed</div>
          </div>
          <div>
            <div className="font-display num text-[30px]">{summary.sets}</div>
            <div className="text-[12px] text-mute">Total sets</div>
          </div>
          <div>
            <div className="font-display num text-[30px]">{summary.reps.toLocaleString('en-GB')}</div>
            <div className="text-[12px] text-mute">Total reps{summary.seconds ? ` · ${Math.round(summary.seconds)}s held` : ''}</div>
          </div>
        </div>

        {summary.groups.length > 0 && (
          <div data-in className="mt-4">
            <div className="eyebrow mb-2 px-1">Target muscles trained</div>
            <div className="flex flex-wrap gap-2">
              {summary.groups.map((g) => (
                <Tag key={g} tone="lime">
                  {GROUP_LABEL[g]}
                </Tag>
              ))}
            </div>
          </div>
        )}

        {summary.prs.length > 0 && (
          <div data-in className="card mt-4 border-gold/30 p-5">
            <div className="flex items-center gap-2">
              <Trophy size={18} className="text-gold" />
              <div className="eyebrow text-gold">Personal records</div>
            </div>
            <ul className="mt-3 space-y-2">
              {summary.prs.map((p) => {
                const e = EXERCISE_MAP[p.exerciseId];
                const unit = p.type === 'max-hold' ? 's' : ' reps';
                return (
                  <li key={p.exerciseId + p.type} className="flex items-center justify-between text-[14px]">
                    <span>{e?.name}</span>
                    <span className="num text-mute">
                      {p.previous}
                      {unit} → <span className="font-semibold text-gold">{p.value}{unit}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div data-in className="card mt-4 p-5">
          <div className="flex items-center gap-4">
            <RankEmblem rank={after.rank} size={52} />
            <div className="min-w-0 flex-1">
              <div className="eyebrow">XP earned</div>
              <div className="font-display text-[28px] text-lime">
                +<AnimatedNumber value={summary.xpTotal} />
              </div>
            </div>
            <div className="text-right text-[12px] text-mute">
              {RANKS[after.rank].name}
              <div className="num">{summary.xpAfter.toLocaleString('en-GB')} XP</div>
            </div>
          </div>
          <XpBar pct={after.pct} className="mt-4" />
          <ul className="mt-4 space-y-1.5 text-[13px]">
            {summary.xp.map((x, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="truncate text-mute">{x.label}</span>
                <span className="num text-bone">+{x.amount}</span>
              </li>
            ))}
            {summary.xp.length === 0 && <li className="text-dim">XP is awarded for meaningful, logged work (3+ sets).</li>}
          </ul>
          {summary.capped && <p className="mt-3 text-[12px] text-dim">Daily session-completion XP limit reached — set and record XP still count. Recovery matters.</p>}
        </div>

        {summary.progress.length > 0 && (
          <div data-in className="card mt-4 p-5">
            <div className="flex items-center gap-2">
              <TrendingUp size={18} className="text-lime" />
              <div className="eyebrow">Progression</div>
            </div>
            <ul className="mt-3 space-y-3">
              {summary.progress.map((p) => (
                <li key={p.exerciseId} className="text-[14px] leading-snug">
                  <div className="font-semibold">{EXERCISE_MAP[p.exerciseId]?.name}</div>
                  <div className="text-mute">{p.message}</div>
                  {p.type === 'variation' && p.toExerciseId && (
                    <Button
                      size="sm"
                      className="mt-2"
                      onClick={async () => {
                        await applyVariation(p.exerciseId, p.toExerciseId!);
                        toast(`${EXERCISE_MAP[p.toExerciseId!]?.name} added to your programme.`, 'lime');
                      }}
                    >
                      Upgrade to {EXERCISE_MAP[p.toExerciseId]?.name}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {(summary.missions.length > 0 || summary.achievements.length > 0) && (
          <div data-in className="card mt-4 p-5">
            <div className="flex items-center gap-2">
              <Award size={18} className="text-lime" />
              <div className="eyebrow">Unlocked</div>
            </div>
            <ul className="mt-3 space-y-2 text-[14px]">
              {summary.achievements.map((a) => {
                const d = ACHIEVEMENTS.find((x) => x.id === a);
                return (
                  <li key={a}>
                    <span className="font-semibold text-lime">{d?.name}</span> <span className="text-mute">· {d?.milestone}</span>
                  </li>
                );
              })}
              {summary.missions.map((m) => (
                <li key={m} className="text-mute">
                  Mission complete · <span className="text-bone">{m}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div data-in className="mt-8 pb-8">
          <Button size="lg" block onClick={() => nav('/', { replace: true })}>
            Continue
          </Button>
          <Button variant="ghost" block className="mt-2" onClick={() => nav(`/progress/history/${id}`)}>
            View session details
          </Button>
        </div>
      </div>
    </div>
  );
}
