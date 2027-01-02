/**
 * Pure helpers for prefilling TrainingForm from partial UserInput and
 * syncing pace unit updates onto a SavedPlan.
 */

import type {
  FitnessInputMode,
  LongRunDay,
  RaceDistance,
  RunDays,
  SavedPlan,
  SubTMode,
  Unit,
  UserInput,
  WeekStart,
} from '../types';
import { isBuildLength } from './marathon-build';
import {
  isDefaultDayOrder,
  isValidDayOrder,
  VALID_RUN_DAYS,
} from './training-plans';

const validRunDays = new Set<number>(VALID_RUN_DAYS);

export interface ResolvedFormValues {
  inputMode?: FitnessInputMode;
  raceDistance: RaceDistance;
  raceTime: string;
  customDistanceRaw: string;
  customDistanceUnit: Unit;
  thresholdPace?: string;
  thresholdPaceUnit?: Unit;
  weeklyHoursRaw: string;
  unit: Unit;
  marathonDate: string;
  marathonWeeks?: number;
  subTMode?: SubTMode;
  runDays?: RunDays;
  longRunDay?: LongRunDay;
  weekStart?: WeekStart;
  dayOrder?: number[];
}

/**
 * Resolve initial form state from optional partial UserInput.
 * Falls back gracefully for legacy time5K / time10K / customDistanceKm inputs
 * and preserves the original defaults (5K, empty time, 6 h/week, km) when omitted.
 */
export function resolveInitialFormValues(
  initialValues?: Partial<UserInput>,
): ResolvedFormValues {
  let raceDistance: RaceDistance = initialValues?.raceDistance ?? '5K';
  let raceTime = initialValues?.raceTime ?? '';

  if (!initialValues?.raceDistance && !raceTime) {
    if (initialValues?.time5K) {
      raceDistance = '5K';
      raceTime = initialValues.time5K;
    } else if (initialValues?.time10K) {
      raceDistance = '10K';
      raceTime = initialValues.time10K;
    }
  }

  let customDistanceRaw = '';
  let customDistanceUnit: Unit = initialValues?.customDistanceUnit ?? 'km';
  if (
    typeof initialValues?.customDistance === 'number' &&
    Number.isFinite(initialValues.customDistance)
  ) {
    customDistanceRaw = String(initialValues.customDistance);
  } else if (
    typeof initialValues?.customDistanceKm === 'number' &&
    Number.isFinite(initialValues.customDistanceKm)
  ) {
    customDistanceRaw = String(initialValues.customDistanceKm);
    customDistanceUnit = 'km';
  }

  const weeklyHoursRaw =
    typeof initialValues?.weeklyHours === 'number' &&
    Number.isFinite(initialValues.weeklyHours) &&
    initialValues.weeklyHours > 0
      ? String(initialValues.weeklyHours)
      : '6';

  const unit: Unit = initialValues?.unit === 'mile' ? 'mile' : 'km';
  const marathonDate = initialValues?.marathonDate ?? '';
  const marathonWeeks =
    marathonDate && isBuildLength(initialValues?.marathonWeeks)
      ? initialValues.marathonWeeks
      : undefined;
  const subTMode: SubTMode | undefined =
    initialValues?.subTMode === 'distance' || initialValues?.subTMode === 'time'
      ? initialValues.subTMode
      : undefined;
  const runDays: RunDays | undefined =
    typeof initialValues?.runDays === 'number' &&
    validRunDays.has(initialValues.runDays)
      ? initialValues.runDays
      : undefined;
  const longRunDay: LongRunDay | undefined =
    initialValues?.longRunDay === 'saturday' ||
    initialValues?.longRunDay === 'sunday'
      ? initialValues.longRunDay
      : undefined;
  const weekStart: WeekStart | undefined =
    initialValues?.weekStart === 'monday' ||
    initialValues?.weekStart === 'sunday'
      ? initialValues.weekStart
      : undefined;
  const dayOrder =
    initialValues?.dayOrder &&
    isValidDayOrder(initialValues.dayOrder) &&
    !isDefaultDayOrder(initialValues.dayOrder)
      ? [...initialValues.dayOrder]
      : undefined;

  const isThresholdMode =
    initialValues?.inputMode === 'threshold' ||
    (Boolean(initialValues?.thresholdPace) &&
      !initialValues?.raceTime &&
      !initialValues?.time5K &&
      !initialValues?.time10K);

  return {
    ...(isThresholdMode
      ? {
          inputMode: 'threshold' as const,
          thresholdPace: initialValues?.thresholdPace ?? '',
          thresholdPaceUnit: initialValues?.thresholdPaceUnit ?? unit,
        }
      : {}),
    raceDistance,
    raceTime,
    customDistanceRaw,
    customDistanceUnit,
    weeklyHoursRaw,
    unit,
    marathonDate,
    ...(marathonWeeks !== undefined ? { marathonWeeks } : {}),
    ...(subTMode !== undefined ? { subTMode } : {}),
    ...(runDays !== undefined ? { runDays } : {}),
    ...(longRunDay !== undefined ? { longRunDay } : {}),
    ...(weekStart !== undefined ? { weekStart } : {}),
    ...(dayOrder !== undefined ? { dayOrder } : {}),
  };
}

/**
 * Return a new SavedPlan with its input.unit updated to the selected unit.
 */
export function applyUnitToPlan(plan: SavedPlan, unit: Unit): SavedPlan {
  if (plan.input.unit === unit) return plan;
  return {
    ...plan,
    input: {
      ...plan.input,
      unit,
    },
  };
}
