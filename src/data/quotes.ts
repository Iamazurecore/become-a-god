export const QUOTES_I = [
  'Overcome your limits.',
  'Your limits are temporary. Your discipline is permanent.',
  'Discipline builds what motivation cannot sustain.',
  'Every repetition is a step towards becoming.',
  'Your future physique is built by today’s decisions.',
  'Strength is earned one honest rep at a time.',
  'Consistency beats intensity. Show up.',
  'Form first. Progress follows.',
];

/** Unlocked at Corporal (Motivation set II). */
export const QUOTES_II = [
  'The work you do when no one is watching is the work that shows.',
  'Rest is part of the programme, not a break from it.',
  'You are not starting over. You are starting from experience.',
  'Small standards, kept daily, become a new identity.',
  'Earn the next variation. Then earn the one after that.',
  'The body keeps the score of every session you finish.',
];

export const COMPLETION_LINES = [
  'Another limit broken. Keep becoming.',
  'Logged. Earned. Stronger.',
  'That session is in the bank. Recover well.',
  'Discipline today. Results tomorrow.',
];

export function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

export function daySeed(key: string) {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) | 0;
  return h;
}
