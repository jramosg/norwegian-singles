import {
  DISTANCE_METERS,
  MIN_CUSTOM_DISTANCE_METERS,
  type FitnessInputMode,
  type RaceDistance,
  type Unit,
  type VolumeMode,
} from '../types';
import {
  PLAN_HOURS,
  MAX_SINGLES_HOURS,
  MAX_DOUBLE_HOURS,
} from './training-plans';
import type { WeeklyDistanceBounds } from './weekly-volume';
import { KM_PER_MILE, parseTime } from './paces';
import {
  isPastLocalDate,
  isValidRaceSpeed,
  isValidThresholdPace,
  parseThresholdPace,
  type PlanValidationErrorCode,
} from './race-validation';

export type TrainingFormField =
  | 'raceTime'
  | 'customDistance'
  | 'thresholdPace'
  | 'weeklyHours'
  | 'marathonDate';

export type TrainingFormFieldErrors = Partial<
  Record<TrainingFormField, PlanValidationErrorCode>
>;

export const TRAINING_FORM_FIELD_ORDER: readonly TrainingFormField[] = [
  'raceTime',
  'customDistance',
  'thresholdPace',
  'weeklyHours',
  'marathonDate',
];

export interface TrainingFormValidationInput {
  inputMode?: FitnessInputMode;
  raceDistance: RaceDistance;
  raceTime: string;
  customDistanceRaw: string;
  customDistanceUnit: Unit;
  thresholdPace?: string;
  thresholdPaceUnit?: Unit;
  weeklyHoursRaw: string;
  volumeMode?: VolumeMode;
  weeklyDistanceRaw?: string;
  weeklyDistanceBounds?: WeeklyDistanceBounds;
  doubleThreshold?: boolean;
  marathonDate: string;
  now?: Date;
}

export interface TrainingFormValidationResult {
  errors: TrainingFormFieldErrors;
  firstInvalidField: TrainingFormField | null;
}

export const minCustomDistanceForUnit = (unit: Unit): number =>
  unit === 'mile' ? MIN_CUSTOM_DISTANCE_METERS / 1609.344 : 0.8;

export const maxCustomDistanceForUnit = (unit: Unit): number =>
  unit === 'mile' ? 300 : 500;

export function mapErrorCodeToField(
  code: PlanValidationErrorCode,
): TrainingFormField {
  if (code === 'INVALID_RACE_DISTANCE') return 'customDistance';
  if (
    code === 'MISSING_THRESHOLD_PACE' ||
    code === 'INVALID_THRESHOLD_PACE' ||
    code === 'THRESHOLD_PACE_OUT_OF_RANGE'
  ) {
    return 'thresholdPace';
  }
  if (code === 'INVALID_WEEKLY_HOURS' || code === 'INVALID_WEEKLY_DISTANCE') {
    return 'weeklyHours';
  }
  if (code === 'PAST_MARATHON_DATE') return 'marathonDate';
  return 'raceTime';
}

export const MIN_PLAN_HOURS = PLAN_HOURS[0];
export const MAX_PLAN_HOURS = MAX_SINGLES_HOURS;

export function isValidWeeklyHours(
  hours: number,
  doubleThreshold = false,
): boolean {
  return (
    Number.isFinite(hours) &&
    hours >= MIN_PLAN_HOURS &&
    hours <= (doubleThreshold ? MAX_DOUBLE_HOURS : MAX_PLAN_HOURS)
  );
}

export function isValidWeeklyDistance(
  distance: number,
  bounds?: WeeklyDistanceBounds,
): boolean {
  if (!Number.isFinite(distance) || distance <= 0) return false;
  if (!bounds) return true;
  return distance >= bounds.min && distance <= bounds.max;
}

export function validateTrainingFormInput(
  input: TrainingFormValidationInput,
): TrainingFormValidationResult {
  const errors: TrainingFormFieldErrors = {};

  if (input.inputMode === 'threshold') {
    const trimmedPace = (input.thresholdPace ?? '').trim();
    const parsedPace = trimmedPace ? parseThresholdPace(trimmedPace) : null;

    if (!trimmedPace) {
      errors.thresholdPace = 'MISSING_THRESHOLD_PACE';
    } else if (!parsedPace) {
      errors.thresholdPace = 'INVALID_THRESHOLD_PACE';
    } else {
      const paceUnit = input.thresholdPaceUnit ?? 'km';
      const paceSecPerKm =
        paceUnit === 'mile' ? parsedPace / KM_PER_MILE : parsedPace;
      if (!isValidThresholdPace(paceSecPerKm)) {
        errors.thresholdPace = 'THRESHOLD_PACE_OUT_OF_RANGE';
      }
    }
  } else {
    const trimmedTime = input.raceTime.trim();
    const parsedTime = trimmedTime ? parseTime(trimmedTime) : null;

    if (!trimmedTime) {
      errors.raceTime = 'MISSING_RACE_TIME';
    } else if (!parsedTime || parsedTime <= 0) {
      errors.raceTime = 'INVALID_RACE_TIME';
    }

    let distanceMeters: number | null = null;
    if (input.raceDistance === 'custom') {
      const customDistance = parseFloat(input.customDistanceRaw);
      const minDist = minCustomDistanceForUnit(input.customDistanceUnit);
      const maxDist = maxCustomDistanceForUnit(input.customDistanceUnit);
      if (
        !Number.isFinite(customDistance) ||
        customDistance < minDist ||
        customDistance > maxDist
      ) {
        errors.customDistance = 'INVALID_RACE_DISTANCE';
      } else {
        distanceMeters =
          customDistance *
          (input.customDistanceUnit === 'mile' ? 1609.344 : 1000);
      }
    } else {
      distanceMeters = DISTANCE_METERS[input.raceDistance];
    }

    if (
      !errors.raceTime &&
      parsedTime &&
      distanceMeters !== null &&
      !isValidRaceSpeed(distanceMeters, parsedTime)
    ) {
      errors.raceTime = 'RACE_PACE_OUT_OF_RANGE';
    }
  }

  if (input.volumeMode === 'distance') {
    const rawDist = (input.weeklyDistanceRaw ?? '').trim();
    const parsedDist = rawDist ? Number(rawDist) : Number.NaN;
    if (!isValidWeeklyDistance(parsedDist, input.weeklyDistanceBounds)) {
      errors.weeklyHours = 'INVALID_WEEKLY_DISTANCE';
    }
  } else if (
    !isValidWeeklyHours(Number(input.weeklyHoursRaw), input.doubleThreshold)
  ) {
    errors.weeklyHours = 'INVALID_WEEKLY_HOURS';
  }

  if (input.marathonDate && isPastLocalDate(input.marathonDate, input.now)) {
    errors.marathonDate = 'PAST_MARATHON_DATE';
  }

  const firstInvalidField =
    TRAINING_FORM_FIELD_ORDER.find((field) => Boolean(errors[field])) ?? null;

  return { errors, firstInvalidField };
}

export interface FocusableFieldElement {
  focus: () => void;
  scrollIntoView?: (options?: ScrollIntoViewOptions) => void;
}

export function focusFirstInvalidField(
  field: TrainingFormField | null,
  refs: Partial<Record<TrainingFormField, FocusableFieldElement | null>>,
): boolean {
  if (!field) return false;
  const target = refs[field];
  if (!target) return false;
  target.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  target.focus();
  return true;
}
