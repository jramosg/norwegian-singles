import { metersFromCustomDistance } from './plan-generator';
import { DISTANCE_METERS, type TrainingPaces, type UserInput } from '../types';
import {
  calculateVDOT,
  calculateTimeFromVDOT,
  getTrainingPacesFromVDOT,
} from './vdot';
import { parseThresholdPace } from './race-validation';
import { KM_PER_MILE, parseTime } from './paces';
import type { Segment, Workout } from './custom-workouts';

export const references = [
  'LT',
  '5K',
  '10K',
  'HM',
  'MP',
  '3K',
  '1500M',
  '1MI',
  '15K',
  '800M',
] as const;
export type Reference = (typeof references)[number];
export interface PaceTarget {
  reference: Reference;
  percent: number;
  manual?: number;
}

const distances = {
  ...DISTANCE_METERS,
  HM: DISTANCE_METERS['21K'],
  MP: DISTANCE_METERS['42K'],
  '800M': 800,
};

export function planReference(input: UserInput) {
  if (input.inputMode === 'threshold') return 'LT';
  if (!input.raceTime || !input.raceDistance) {
    if (input.time5K) return '5K';
    if (input.time10K) return '10K';
    return input.thresholdPace ? 'LT' : undefined;
  }
  const meters =
    input.raceDistance === 'custom'
      ? metersFromCustomDistance(input)
      : DISTANCE_METERS[input.raceDistance];
  return references.find(
    (r) => r !== 'LT' && Math.abs(distances[r] - meters) < 0.01,
  );
}

export function referencePaces(
  paces: TrainingPaces,
  input?: UserInput,
  vdot = calculateVDOT(5000, paces.fiveKSeconds),
) {
  const race = (meters: number) =>
    (calculateTimeFromVDOT(vdot, meters) * 1000) / meters;
  const values: Record<Reference, number> = {
    LT: getTrainingPacesFromVDOT(vdot).threshold,
    '5K': paces.fiveKSeconds / 5,
    '10K': race(10000),
    HM: race(21097.5),
    MP: paces.marathonPace,
    '3K': race(3000),
    '1500M': race(1500),
    '1MI': race(1609.344),
    '15K': race(15000),
    '800M': race(800),
  };
  const ref = input && planReference(input);
  if (ref === 'LT') {
    const threshold = parseThresholdPace(input?.thresholdPace ?? '');
    if (threshold)
      values.LT =
        threshold /
        ((input?.thresholdPaceUnit ?? input?.unit) === 'mile'
          ? KM_PER_MILE
          : 1);
  } else if (ref) {
    const result = parseTime(
      input?.raceTime ?? input?.time5K ?? input?.time10K ?? '',
    );
    if (result) values[ref] = (result * 1000) / distances[ref];
  }
  return values;
}

// Canova percentages are symmetric changes in time per distance.
export function percentPace(base: number, percent: number) {
  return (base * (200 - percent)) / 100;
}
export function reversePace(target: number, percent: number) {
  return (target * 100) / (200 - percent);
}
export function resolveTarget(
  target: PaceTarget,
  values: Record<Reference, number>,
) {
  return percentPace(target.manual ?? values[target.reference], target.percent);
}

// Recalculate library templates on selection. A scheduled copy retains its pace.
export function adaptWorkout(
  workout: Workout,
  values: Record<Reference, number>,
): Workout {
  const adapt = (s: Segment) =>
    s.relative ? { ...s, pace: resolveTarget(s.relative, values) } : s;
  return {
    ...workout,
    blocks: workout.blocks.map((b) => ({
      ...b,
      steps: b.steps.map(adapt),
      gap: adapt(b.gap),
    })),
  };
}
