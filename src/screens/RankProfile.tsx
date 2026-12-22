import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Lock } from 'lucide-react';
import { db } from '@/db/db';
import { usePrefs, useProfile, useXp } from '@/hooks/useData';
import { formatDay, dayKey } from '@/lib/date';
import { RANKS, rankForXp } from '@/rank/rankDefinitions';
import { ACHIEVEMENTS } from '@/rank/achievementService';
import { XP } from '@/rank/xpService';
import { RankCard } from '@/components/RankCard';
import { RankEmblem } from '@/components/RankEmblem';
import { Card, PageHeader, Section, Tag, cx } from '@/components/ui';

const EARN = [
  ['Complete a workout', XP.workout],
  ['Complete a conditioning session', XP.conditioning],
  ['Complete a recovery session', XP.mobility],
  ['Each completed set (max 30 per session)', XP.set],
  ['Each planned exercise fully completed', XP.exercise],
  ['Weekly training target achieved', XP.weeklyTarget],
  ['Verified personal record (good form)', XP.pr],
  ['Programme phase completed (≥75% adherence)', XP.phase],
  ['7 planned sessions in a row', XP.consistency],
  ['Fitness assessment (max once per 28 days)', XP.assessment],
  ['Daily mission', XP.dailyMission],
  ['Weekly mission', XP.weeklyMission],
] as const;

export default function RankProfile() {
  const prefs = usePrefs();
  const profile = useProfile();
  const xp = useXp();
  const events = useLiveQuery(() => db.rankEvents.orderBy('at').toArray(), []) ?? [];
  const ledger = useLiveQuery(() => db.xp.orderBy('at').toArray(), []) ?? [];
  const achievements = useLiveQuery(() => db.achievements.toArray(), []) ?? [];

  const reachedAt = useMemo(() => {
    const m = new Map<number, number>();
    m.set(0, profile?.createdAt ?? Date.now());
    for (const e of events) if (!m.has(e.toRank)) m.set(e.toRank, e.at);
    return m;
  }, [events, profile]);

  /** rank held at a moment in time, from the cumulative XP ledger */
  const rankAt = (t: number) => {
    let total = 0;
    for (const e of ledger) {
      if (e.at > t) break;
      total += e.amount;
    }
    return rankForXp(total, prefs.rankXp);
  };
  const achByRank = useMemo(() => {
    const m = new Map<number, string[]>();
    for (const a of achievements) {
      const r = rankAt(a.unlockedAt);
      m.set(r, [...(m.get(r) ?? []), a.id]);
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [achievements, ledger, prefs.rankXp]);

  const recent = [...ledger].reverse().slice(0, 15);

  return (
    <div>
      <PageHeader back eyebrow="Service record" title="Rank profile" />
      <div className="px-5 lg:px-0">
        <div className="relative mt-6 flex flex-col items-center overflow-hidden rounded-[28px] border border-line bg-coal px-6 pb-8 pt-10 text-center grain">
          <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 50% at 50% 30%, rgba(200,255,46,.12), transparent 70%)' }} />
          <div className={cx('relative', xp.rank >= 11 && 'shimmer rounded-2xl')}>
            <RankEmblem rank={xp.rank} size={150} glow />
          </div>
          <div className="eyebrow relative mt-5">Operator · {profile?.name || 'Unnamed'}</div>
          <div className={cx('font-display relative mt-2 text-[40px] uppercase', xp.rank >= 6 && 'title-gold')}>{RANKS[xp.rank].name}</div>
          <p className="relative mt-2 max-w-xs text-[14px] text-mute">{RANKS[xp.rank].description}</p>
          <div className="relative mt-6 grid w-full grid-cols-3 gap-3 border-t border-line pt-5">
            <div>
              <div className="font-display num text-[22px]">{(xp.total - xp.floor).toLocaleString('en-GB')}</div>
              <div className="text-[11px] text-mute">XP this rank</div>
            </div>
            <div>
              <div className="font-display num text-[22px] text-lime">{xp.total.toLocaleString('en-GB')}</div>
              <div className="text-[11px] text-mute">Lifetime XP</div>
            </div>
            <div>
              <div className="font-display num text-[22px]">{xp.next === null ? '—' : xp.toNext.toLocaleString('en-GB')}</div>
              <div className="text-[11px] text-mute">XP to next</div>
            </div>
          </div>
        </div>

        <div className="mt-3">
          <RankCard rank={xp.rank} total={xp.total} floor={xp.floor} next={xp.next} pct={xp.pct} cardStyle={prefs.cardStyle} link={false} />
        </div>

        <Section title="Rank progression">
          <div className="relative">
            <div className="absolute bottom-6 left-[35px] top-6 w-px bg-line" aria-hidden />
            <ol className="space-y-2">
              {RANKS.map((r) => {
                const achieved = r.index <= xp.rank;
                const at = reachedAt.get(r.index);
                const ach = achByRank.get(r.index) ?? [];
                return (
                  <li key={r.index} className={cx('card-ash relative flex gap-4 p-3 pr-4', r.index === xp.rank && 'border-lime/50')}>
                    <div className="relative z-10 shrink-0">
                      <RankEmblem rank={r.index} size={46} locked={!achieved} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className={cx('font-display text-[16px] uppercase', !achieved && 'text-dim')}>{r.name}</div>
                        {achieved ? (
                          <span className="text-[11px] text-mute">{at ? formatDay(dayKey(new Date(at)), { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</span>
                        ) : (
                          <span className="num flex items-center gap-1 text-[11px] text-dim">
                            <Lock size={11} /> {prefs.rankXp[r.index]?.toLocaleString('en-GB')} XP
                          </span>
                        )}
                      </div>
                      <p className={cx('mt-0.5 text-[12px] leading-snug', achieved ? 'text-mute' : 'text-dim')}>{r.description}</p>
                      {r.reward && (
                        <div className="mt-2">
                          <Tag tone={achieved ? 'lime' : 'default'}>{achieved ? 'Unlocked' : 'Reward'} · {r.reward.label}</Tag>
                        </div>
                      )}
                      {ach.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ach.map((id) => (
                            <Tag key={id} tone="gold">
                              {ACHIEVEMENTS.find((a) => a.id === id)?.name}
                            </Tag>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </Section>

        <Section title={`Achievements · ${achievements.length}/${ACHIEVEMENTS.length}`}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ACHIEVEMENTS.map((a) => {
              const got = achievements.find((x) => x.id === a.id);
              return (
                <div key={a.id} className={cx('card-ash p-4', !got && 'opacity-45')}>
                  <div className={cx('flex h-9 w-9 items-center justify-center rounded-xl border', got ? 'border-lime/40 bg-lime/10 text-lime' : 'border-line text-dim')}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" />
                    </svg>
                  </div>
                  <div className="mt-3 text-[14px] font-semibold">{a.name}</div>
                  <div className="text-[12px] leading-snug text-mute">{a.milestone}</div>
                  {got && <div className="mt-1.5 text-[11px] text-dim">{formatDay(dayKey(new Date(got.unlockedAt)))}</div>}
                </div>
              );
            })}
          </div>
        </Section>

        <Section title="How XP is earned">
          <Card className="p-0">
            {EARN.map(([l, v]) => (
              <div key={l} className="flex items-center justify-between border-b border-line px-4 py-3 text-[14px] last:border-0">
                <span className="text-mute">{l}</span>
                <span className="num font-semibold text-lime">+{v}</span>
              </div>
            ))}
          </Card>
          <p className="mt-2 px-1 text-[12px] leading-relaxed text-dim">
            XP is only awarded for genuinely logged work: never for opening the app, and never twice for the same event. Session-completion XP is limited to {XP.maxSessionCompletionsPerDay} per day, and abandoned or discarded sessions earn nothing. Rest days never cost you XP. Rank rewards are cosmetic — exercise difficulty is always based on your performance.
          </p>
        </Section>

        <Section title="Recent XP">
          <Card className="p-0">
            {recent.length ? (
              recent.map((e) => (
                <div key={e.key} className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 text-[13px] last:border-0">
                  <div className="min-w-0">
                    <div className="truncate">{e.label}</div>
                    <div className="text-[11px] text-dim">{formatDay(e.day)}</div>
                  </div>
                  <span className="num font-semibold text-lime">+{e.amount}</span>
                </div>
              ))
            ) : (
              <div className="p-4 text-[13px] text-mute">No XP yet.</div>
            )}
          </Card>
        </Section>
      </div>
    </div>
  );
}
