import { Navigate, useParams } from 'react-router-dom';
import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import { usePrefs, useProfile, useXp } from '@/hooks/useData';
import { formatDay, dayKey } from '@/lib/date';
import { RANKS } from '@/rank/rankDefinitions';
import { ACHIEVEMENTS } from '@/rank/achievementService';
import { XP } from '@/rank/xpService';
import { XpBar } from '@/components/RankCard';
import { RankEmblem } from '@/components/RankEmblem';
import { NavList, PageHeader, Section, cx } from '@/components/ui';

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
  const { section } = useParams();
  if (section === 'all') return <AllRanks />;
  if (section === 'achievements') return <Achievements />;
  if (section === 'xp') return <XpGuide />;
  if (section) return <Navigate to="/rank" replace />;
  return <CurrentRank />;
}

function CurrentRank() {
  const prefs = usePrefs();
  const xp = useXp();
  const got = useLiveQuery(() => db.achievements.count(), []) ?? 0;
  const def = RANKS[xp.rank];
  const next = RANKS[xp.rank + 1];
  return (
    <div>
      <PageHeader back title="Rank" />
      <div className="panes mt-4 px-5 tab:px-0">
        <section className={cx('relative flex flex-col items-center rounded-[28px] px-6 pb-7 pt-6 text-center', prefs.cardStyle !== 'default' && prefs.cardStyle, xp.rank >= 3 && prefs.cardStyle !== 'default' && 'border-sweep')}>
          <div className={cx(xp.rank >= 11 && 'shimmer rounded-3xl')}>
            <RankEmblem rank={xp.rank} size={236} glow />
          </div>
          <h2 className={cx('font-display mt-4 text-[34px]', xp.rank >= 6 && 'title-gold')}>{def.name}</h2>
          <p className="mt-1 max-w-xs text-[17px] leading-snug text-mute">{def.description}</p>
          <XpBar pct={xp.pct} className="mt-7" />
          <p className="num mt-3 text-[15px] text-mute">{next ? `${xp.toNext.toLocaleString('en-GB')} XP to ${next.name}` : 'Highest rank reached'}</p>
        </section>
        <NavList
          className="mt-6 two:mt-0"
          items={[
            { to: '/missions', title: 'Missions' },
            { to: '/rank/all', title: 'All ranks', value: `${xp.rank + 1} of ${RANKS.length}` },
            { to: '/rank/achievements', title: 'Achievements', value: `${got} of ${ACHIEVEMENTS.length}` },
            { to: '/rank/xp', title: 'XP', value: xp.total.toLocaleString('en-GB') },
          ]}
        />
      </div>
    </div>
  );
}

function AllRanks() {
  const prefs = usePrefs();
  const profile = useProfile();
  const xp = useXp();
  const events = useLiveQuery(() => db.rankEvents.orderBy('at').toArray(), []) ?? [];
  const reachedAt = useMemo(() => {
    const m = new Map<number, number>();
    if (profile) m.set(0, profile.createdAt);
    for (const e of events) if (!m.has(e.toRank)) m.set(e.toRank, e.at);
    return m;
  }, [events, profile]);
  return (
    <div>
      <PageHeader back title="All ranks" />
      <ol className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 px-5 sm:grid-cols-3 tab:px-0">
        {RANKS.map((r) => {
          const earned = r.index <= xp.rank;
          const at = reachedAt.get(r.index);
          return (
            <li key={r.index} className="flex flex-col items-center text-center">
              <RankEmblem rank={r.index} size={132} locked={!earned} />
              <div className={cx('mt-2 text-[17px] font-semibold', !earned && 'text-mute')}>{r.name}</div>
              <div className="num text-[14px] text-mute">{earned ? (at ? formatDay(dayKey(new Date(at)), { day: 'numeric', month: 'short', year: 'numeric' }) : 'Earned') : `${prefs.rankXp[r.index]?.toLocaleString('en-GB')} XP`}</div>
              {r.reward && <div className="mt-0.5 text-[13px] leading-snug text-dim">{r.reward.label}</div>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Achievements() {
  const achievements = useLiveQuery(() => db.achievements.toArray(), []) ?? [];
  const sorted = [...ACHIEVEMENTS].sort((a, b) => Number(achievements.some((x) => x.id === b.id)) - Number(achievements.some((x) => x.id === a.id)));
  return (
    <div>
      <PageHeader back title="Achievements" />
      <div className="px-5 tab:px-0">
        <ul className="card rows mt-6">
          {sorted.map((a) => {
            const got = achievements.find((x) => x.id === a.id);
            return (
              <li key={a.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <div className={cx('text-[17px]', !got && 'text-mute')}>{a.name}</div>
                  <div className="text-[14px] leading-snug text-mute">{a.milestone}</div>
                </div>
                <span className="shrink-0 text-[14px] text-mute">{got ? formatDay(dayKey(new Date(got.unlockedAt))) : 'Locked'}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function XpGuide() {
  const ledger = useLiveQuery(() => db.xp.orderBy('at').reverse().limit(15).toArray(), []) ?? [];
  return (
    <div>
      <PageHeader back title="XP" />
      <div className="px-5 tab:px-0">
        <Section title="Recent">
          {ledger.length ? (
            <ul className="card rows">
              {ledger.map((e) => (
                <li key={e.key} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <div className="text-[16px]">{e.label}</div>
                    <div className="text-[14px] text-mute">{formatDay(e.day)}</div>
                  </div>
                  <span className="num text-[16px]">+{e.amount}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-1 text-[16px] text-mute">Finish a workout to earn your first XP.</p>
          )}
        </Section>
        <Section title="How you earn it">
          <ul className="card rows">
            {EARN.map(([l, v]) => (
              <li key={l} className="flex items-center justify-between gap-4 px-5 py-3 text-[16px]">
                <span>{l}</span>
                <span className="num text-mute">+{v}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 px-1 text-[14px] leading-snug text-mute">
            Only logged work counts, and nothing pays twice. Workout XP is limited to {XP.maxSessionCompletionsPerDay} sessions a day. Rest days never cost you XP.
          </p>
        </Section>
      </div>
    </div>
  );
}
