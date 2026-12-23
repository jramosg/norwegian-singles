/**
 * Pure helpers for prefilling TrainingForm from partial UserInput and
 * syncing pace unit updates onto a SavedPlan.
 */

import type {
  FitnessInputMode,
  RaceDistance,
  SavedPlan,
  Unit,
  UserInput,
  VolumeMode,
} from '../types';

export interface ResolvedFormValues {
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
  unit: Unit;
  marathonDate: string;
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

  const isThresholdMode =
    initialValues?.inputMode === 'threshold' ||
    (Boolean(initialValues?.thresholdPace) &&
      !initialValues?.raceTime &&
      !initialValues?.time5K &&
      !initialValues?.time10K);

  const isDistanceVolumeMode = initialValues?.volumeMode === 'distance';
  const weeklyDistanceRaw =
    isDistanceVolumeMode &&
    typeof initialValues?.weeklyDistance === 'number' &&
    Number.isFinite(initialValues.weeklyDistance) &&
    initialValues.weeklyDistance > 0
      ? String(initialValues.weeklyDistance)
      : undefined;

  return {
    ...(isThresholdMode
      ? {
          inputMode: 'threshold' as const,
          thresholdPace: initialValues?.thresholdPace ?? '',
          thresholdPaceUnit: initialValues?.thresholdPaceUnit ?? unit,
        }
      : {}),
    ...(isDistanceVolumeMode
      ? {
          volumeMode: 'distance' as const,
          ...(weeklyDistanceRaw !== undefined ? { weeklyDistanceRaw } : {}),
        }
      : {}),
    raceDistance,
    raceTime,
    customDistanceRaw,
    customDistanceUnit,
    weeklyHoursRaw,
    unit,
    marathonDate,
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
