import type { UserPreferences } from '@/domain/types';
import { DEFAULT_RANK_XP } from '@/rank/rankDefinitions';

export const DEFAULT_PREFS: UserPreferences = {
  id: 'prefs',
  units: 'metric',
  sound: true,
  haptics: true,
  voice: false,
  reducedMotion: 'system',
  keepAwake: true,
  defaultRest: 60,
  notifications: {
    enabled: false,
    workoutReminders: true,
    reminderTime: '18:00',
    missionUpdates: true,
    rankUpdates: true,
    weeklySummary: true,
    restDayReminders: false,
    quietStart: '22:00',
    quietEnd: '07:30',
  },
  introSeen: false,
  onboarded: false,
  rankXp: DEFAULT_RANK_XP,
  cardStyle: 'default',
};
