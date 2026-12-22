export type Metal = 'iron' | 'steel' | 'silver' | 'gold' | 'obsidian' | 'divine';

export interface RankDef {
  index: number; // 0-based
  name: string;
  short: string;
  description: string;
  message: string;
  metal: Metal;
  /** insignia family drawn on the shield */
  insignia: 'blank' | 'chevron' | 'rocker' | 'bar' | 'leaf' | 'eagle' | 'star' | 'wreath' | 'wings' | 'crown';
  count: number;
  reward?: { id: string; label: string; description: string };
}

export const DEFAULT_RANK_XP = [0, 250, 600, 1100, 1800, 2700, 3900, 5400, 7200, 9500, 12500, 16000, 21000, 30000];

export const RANKS: RankDef[] = [
  { index: 0, name: 'Rookie', short: 'RKE', description: 'Every journey starts at zero. You showed up.', message: 'YOUR JOURNEY BEGINS.', metal: 'iron', insignia: 'blank', count: 0 },
  {
    index: 1,
    name: 'Private',
    short: 'PVT',
    description: 'You have proven you will return. Habit is forming.',
    message: 'YOU CAME BACK. THAT IS HOW IT STARTS.',
    metal: 'iron',
    insignia: 'chevron',
    count: 1,
    reward: { id: 'card-steel', label: 'Steel service card', description: 'Brushed-steel background for your rank card.' },
  },
  {
    index: 2,
    name: 'Corporal',
    short: 'CPL',
    description: 'Consistency is becoming part of who you are.',
    message: 'DISCIPLINE IS TAKING ROOT.',
    metal: 'steel',
    insignia: 'chevron',
    count: 2,
    reward: { id: 'quotes-2', label: 'Motivation set II', description: 'Unlocks a new set of dashboard messages.' },
  },
  {
    index: 3,
    name: 'Sergeant',
    short: 'SGT',
    description: 'You lead yourself through hard sessions.',
    message: 'YOUR DISCIPLINE HAS EARNED YOU A NEW RANK.',
    metal: 'steel',
    insignia: 'chevron',
    count: 3,
    reward: { id: 'border-animated', label: 'Animated rank border', description: 'A slow light sweep around your rank card.' },
  },
  {
    index: 4,
    name: 'Staff Sergeant',
    short: 'SSG',
    description: 'Seasoned. Reliable. Training is non-negotiable.',
    message: 'THE STANDARD IS NOW YOURS TO KEEP.',
    metal: 'silver',
    insignia: 'rocker',
    count: 3,
    reward: { id: 'card-carbon', label: 'Carbon service card', description: 'Carbon-weave background for your rank card.' },
  },
  {
    index: 5,
    name: 'Lieutenant',
    short: 'LT',
    description: 'Commissioned through effort. You plan, then execute.',
    message: 'COMMISSIONED BY YOUR OWN EFFORT.',
    metal: 'silver',
    insignia: 'bar',
    count: 1,
  },
  {
    index: 6,
    name: 'Captain',
    short: 'CPT',
    description: 'Command of your body and your schedule.',
    message: 'YOU COMMAND YOUR OWN PROGRESS.',
    metal: 'silver',
    insignia: 'bar',
    count: 2,
    reward: { id: 'title-gold', label: 'Gold title treatment', description: 'Gold-foil lettering on your rank name.' },
  },
  { index: 7, name: 'Major', short: 'MAJ', description: 'Months of evidence written in sweat.', message: 'MONTHS OF WORK. NO SHORTCUTS.', metal: 'gold', insignia: 'leaf', count: 1 },
  {
    index: 8,
    name: 'Colonel',
    short: 'COL',
    description: 'Few reach this far without real change.',
    message: 'FEW GET THIS FAR. YOU DID.',
    metal: 'gold',
    insignia: 'eagle',
    count: 1,
    reward: { id: 'aura-lime', label: 'Lime aura', description: 'A subtle lime aura on the dashboard hero.' },
  },
  { index: 9, name: 'Commander', short: 'CDR', description: 'You set the standard others would follow.', message: 'YOU SET THE STANDARD.', metal: 'gold', insignia: 'star', count: 2 },
  {
    index: 10,
    name: 'Elite',
    short: 'ELT',
    description: 'Training is identity now.',
    message: 'ELITE IS A HABIT, NOT A MOMENT.',
    metal: 'obsidian',
    insignia: 'wreath',
    count: 1,
    reward: { id: 'card-obsidian', label: 'Obsidian service card', description: 'Black-glass card with gold edges.' },
  },
  {
    index: 11,
    name: 'Master Elite',
    short: 'MEL',
    description: 'Mastery of consistency over a long horizon.',
    message: 'MASTERY IS REPETITION WITHOUT EXCUSES.',
    metal: 'obsidian',
    insignia: 'wreath',
    count: 2,
    reward: { id: 'emblem-shimmer', label: 'Emblem shimmer', description: 'Your emblem catches the light.' },
  },
  { index: 12, name: 'Legend', short: 'LGD', description: 'A record of discipline few will ever match.', message: 'YOUR RECORD SPEAKS FOR ITSELF.', metal: 'divine', insignia: 'wings', count: 1 },
  {
    index: 13,
    name: 'God Tier',
    short: 'GOD',
    description: 'You overcame your limits. Again and again.',
    message: 'YOU BECAME WHAT YOU TRAINED FOR.',
    metal: 'divine',
    insignia: 'crown',
    count: 1,
    reward: { id: 'card-divine', label: 'Ascended card', description: 'Animated aurora card reserved for God Tier.' },
  },
];

export const CARD_STYLES: { id: string; label: string; minRank: number }[] = [
  { id: 'default', label: 'Standard issue', minRank: 0 },
  { id: 'card-steel', label: 'Brushed steel', minRank: 1 },
  { id: 'card-carbon', label: 'Carbon weave', minRank: 4 },
  { id: 'card-obsidian', label: 'Obsidian', minRank: 10 },
  { id: 'card-divine', label: 'Ascended', minRank: 13 },
];

export function rankForXp(xp: number, thresholds: number[] = DEFAULT_RANK_XP): number {
  let r = 0;
  for (let i = 0; i < thresholds.length; i++) if (xp >= thresholds[i]) r = i;
  return r;
}

export function rankProgress(xp: number, thresholds: number[] = DEFAULT_RANK_XP) {
  const r = rankForXp(xp, thresholds);
  const cur = thresholds[r];
  const next = thresholds[r + 1];
  if (next === undefined) return { rank: r, current: xp, floor: cur, next: null as number | null, pct: 1, toNext: 0 };
  return { rank: r, current: xp, floor: cur, next, pct: (xp - cur) / (next - cur), toNext: next - xp };
}
