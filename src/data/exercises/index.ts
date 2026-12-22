import type { Category, Equipment, Exercise, Muscle, MuscleGroup, SourceKey } from '@/domain/types';
import { chest } from './chest';
import { shoulders } from './shoulders';
import { armsBack } from './arms-back';
import { absCore } from './abs-core';
import { legs } from './legs';
import { conditioning } from './conditioning';
import { mobility } from './mobility';

export const EXERCISES: Exercise[] = [...chest, ...shoulders, ...armsBack, ...absCore, ...legs, ...conditioning, ...mobility];

export const EXERCISE_MAP: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export function getExercise(id: string): Exercise | undefined {
  return EXERCISE_MAP[id];
}

export const MUSCLE_GROUP: Record<Muscle, MuscleGroup> = {
  chest: 'chest',
  'front-delts': 'shoulders',
  'side-delts': 'shoulders',
  'rear-delts': 'shoulders',
  triceps: 'arms',
  biceps: 'arms',
  forearms: 'arms',
  'upper-back': 'back',
  lats: 'back',
  'lower-back': 'back',
  'upper-abs': 'abs',
  'lower-abs': 'abs',
  obliques: 'abs',
  'deep-core': 'core',
  glutes: 'legs',
  quads: 'legs',
  hamstrings: 'legs',
  calves: 'legs',
  'hip-flexors': 'legs',
  adductors: 'legs',
  cardio: 'stamina',
};

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: 'Chest',
  'front-delts': 'Front delts',
  'side-delts': 'Side delts',
  'rear-delts': 'Rear delts',
  triceps: 'Triceps',
  biceps: 'Biceps',
  forearms: 'Forearms',
  'upper-back': 'Upper back',
  lats: 'Lats',
  'lower-back': 'Lower back',
  'upper-abs': 'Upper abs',
  'lower-abs': 'Lower abs',
  obliques: 'Obliques',
  'deep-core': 'Deep core',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
  'hip-flexors': 'Hip flexors',
  adductors: 'Adductors',
  cardio: 'Cardio',
};

export const GROUP_LABEL: Record<MuscleGroup, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  arms: 'Arms',
  back: 'Back',
  abs: 'Abs',
  core: 'Core',
  legs: 'Legs',
  stamina: 'Stamina',
};

export const CATEGORY_LABEL: Record<Category, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  arms: 'Arms',
  back: 'Back',
  abs: 'Abs',
  core: 'Core stability',
  legs: 'Legs',
  'full-body': 'Full body',
  conditioning: 'Stamina & conditioning',
  mobility: 'Mobility & recovery',
};

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  none: 'No equipment',
  wall: 'Wall',
  chair: 'Sturdy chair / sofa',
  step: 'Step / box',
  backpack: 'Loaded backpack',
  band: 'Resistance band',
  towel: 'Towel',
  table: 'Sturdy table',
  sliders: 'Sliders / socks on smooth floor',
};

export const LEVEL_LABEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' } as const;

export const SOURCES: Record<SourceKey, { title: string; publisher: string; url: string }> = {
  'ace-library': { title: 'ACE Exercise Library', publisher: 'American Council on Exercise', url: 'https://www.acefitness.org/resources/everyone/exercise-library/' },
  'ace-knee-pushup': { title: 'Bent-Knee Push-up', publisher: 'American Council on Exercise', url: 'https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/13/bent-knee-push-up' },
  'nhs-strength': { title: 'Strength exercises', publisher: 'NHS', url: 'https://www.nhs.uk/live-well/exercise/strength-exercises/' },
  'nhs-guidelines': { title: 'Physical activity guidelines for adults', publisher: 'NHS', url: 'https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/' },
  'bhf-strength': { title: 'Strength exercises you can do at home', publisher: 'British Heart Foundation', url: 'https://www.bhf.org.uk/informationsupport/heart-matters-magazine/activity/strength-exercises' },
  'aha-recs': { title: 'Recommendations for physical activity in adults', publisher: 'American Heart Association', url: 'https://www.heart.org/en/healthy-living/fitness/fitness-basics/aha-recs-for-physical-activity-in-adults' },
  'schoenfeld-volume': { title: 'Dose-response relationship between weekly resistance training volume and muscle mass (2017)', publisher: 'J Sports Sci — Schoenfeld, Ogborn & Krieger', url: 'https://pubmed.ncbi.nlm.nih.gov/27433992/' },
  'schoenfeld-load': { title: 'Strength and hypertrophy adaptations between low- vs high-load training (2017)', publisher: 'J Strength Cond Res — Schoenfeld et al.', url: 'https://pubmed.ncbi.nlm.nih.gov/28834797/' },
  'schoenfeld-frequency': { title: 'Effects of resistance training frequency on hypertrophy (2016)', publisher: 'Sports Med — Schoenfeld, Ogborn & Krieger', url: 'https://pubmed.ncbi.nlm.nih.gov/27102172/' },
  'nsca-spot': { title: 'Trainer Tips: Is spot reduction a thing?', publisher: 'National Strength and Conditioning Association', url: 'https://www.nsca.com/contentassets/60c4deb55cd640549806ed8f3f170b9e/trainertips_spot-reduction.pdf' },
};

export function exerciseGroups(e: Exercise): { primary: MuscleGroup[]; secondary: MuscleGroup[] } {
  const p = [...new Set(e.primary.map((m) => MUSCLE_GROUP[m]))];
  const s = [...new Set(e.secondary.map((m) => MUSCLE_GROUP[m]))].filter((g) => !p.includes(g));
  return { primary: p, secondary: s };
}

export function familyMembers(family: string): Exercise[] {
  return EXERCISES.filter((e) => e.family === family).sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0));
}

export function inCategory(e: Exercise, c: Category) {
  return e.category === c || (e.also ?? []).includes(c);
}

export function formatTarget(e: Exercise, target: [number, number]) {
  const unit = e.measure === 'time' ? 's' : '';
  const side = e.perSide ? ' / side' : '';
  return target[0] === target[1] ? `${target[0]}${unit}${side}` : `${target[0]}–${target[1]}${unit}${side}`;
}

export function defaultTarget(e: Exercise): [number, number] {
  return (e.measure === 'time' ? e.seconds : e.reps) ?? [10, 15];
}
