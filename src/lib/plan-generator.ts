/**
 * Plan Generator — composes paces + hours-based weekly plan into a SavedPlan.
 */

import type { UserInput, TrainingPaces, SavedPlan } from '../types';
import { DISTANCE_METERS, MIN_CUSTOM_DISTANCE_METERS } from '../types';
import { getSubTPaces, estimate5KFrom10K } from './nsa-pace-table';
import { KM_PER_MILE, parseTime, getSubTPaceRange } from './paces';
import {
  isValidRaceSpeed,
  isValidThresholdPace,
  parseThresholdPace,
  PlanValidationError,
  type PlanValidationErrorCode,
} from './race-validation';
import {
  calculate5KFromThresholdPace,
  calculateTimeFromVDOT,
  calculateVDOT,
} from './vdot';

export { PlanValidationError, type PlanValidationErrorCode };

const metersFromCustomDistance = (input: UserInput): number => {
  if (
    typeof input.customDistance === 'number' &&
    Number.isFinite(input.customDistance)
  ) {
    return (
      input.customDistance *
      (input.customDistanceUnit === 'mile' ? 1609.344 : 1000)
    );
  }

  return (input.customDistanceKm || 0) * 1000;
};

/**
 * Create a training plan from user input.
 * Resolves 5K time directly or estimates it from 10K, then looks up
 * NSA/NSM-style training paces.
 */
export function createPlan(input: UserInput): SavedPlan {
  const fiveKSeconds = resolve5KSeconds(input);
  const subT = getSubTPaces(fiveKSeconds);

  const paces: TrainingPaces = {
    fiveKSeconds,
    rep3min: subT.rep3min,
    rep6min: subT.rep6min,
    rep10min: subT.rep10min,
    easy: subT.easy,
    marathonPace: subT.marathonPace,
    ranges: subT.ranges,
  };

  if (input.personalEasy) {
    const { minSecPerKm, maxSecPerKm } = input.personalEasy;
    if (
      Number.isFinite(minSecPerKm) &&
      Number.isFinite(maxSecPerKm) &&
      minSecPerKm >= 120 &&
      maxSecPerKm <= 1200 &&
      minSecPerKm <= maxSecPerKm
    ) {
      paces.easy = (minSecPerKm + maxSecPerKm) / 2;
      paces.ranges!.easy = { minSecPerKm, maxSecPerKm };
    }
  }
  if (input.subTSlowPercent === 5) {
    for (const key of ['rep3min', 'rep6min', 'rep10min'] as const) {
      paces[key] = Math.round(paces[key] * 1.05);
      paces.ranges![key] = getSubTPaceRange(paces[key]);
    }
  }

  const now = new Date().toISOString();
  return { input, paces, createdAt: now, updatedAt: now };
}

/**
 * Resolve 5K time in seconds from user input.
 * Preference: threshold pace (when in threshold mode or supplied without race fields)
 * → explicit raceDistance + raceTime → explicit 5K → estimate from 10K.
 */
export function resolve5KSeconds(input: UserInput): number {
  const useThresholdMode =
    input.inputMode === 'threshold' ||
    (!input.raceTime &&
      !input.time5K &&
      !input.time10K &&
      input.thresholdPace !== undefined);

  if (useThresholdMode) {
    const rawPace = input.thresholdPace?.trim() ?? '';
    if (!rawPace) {
      throw new PlanValidationError('MISSING_THRESHOLD_PACE');
    }

    const parsedPace = parseThresholdPace(rawPace);
    if (!parsedPace) {
      throw new PlanValidationError('INVALID_THRESHOLD_PACE');
    }

    const paceUnit = input.thresholdPaceUnit ?? input.unit ?? 'km';
    const paceSecPerKm =
      paceUnit === 'mile' ? parsedPace / KM_PER_MILE : parsedPace;

    if (!isValidThresholdPace(paceSecPerKm)) {
      throw new PlanValidationError('THRESHOLD_PACE_OUT_OF_RANGE');
    }

    const fiveK = calculate5KFromThresholdPace(paceSecPerKm);
    if (!Number.isFinite(fiveK) || fiveK <= 0) {
      throw new PlanValidationError('THRESHOLD_PACE_OUT_OF_RANGE');
    }
    return fiveK;
  }

  if (input.raceTime && input.raceDistance) {
    const t = parseTime(input.raceTime);
    if (!t || t <= 0) throw new PlanValidationError('INVALID_RACE_TIME');

    const distanceMeters =
      input.raceDistance === 'custom'
        ? metersFromCustomDistance(input)
        : DISTANCE_METERS[input.raceDistance];

    if (
      !Number.isFinite(distanceMeters) ||
      distanceMeters < MIN_CUSTOM_DISTANCE_METERS
    ) {
      throw new PlanValidationError('INVALID_RACE_DISTANCE');
    }

    if (!isValidRaceSpeed(distanceMeters, t)) {
      throw new PlanValidationError('RACE_PACE_OUT_OF_RANGE');
    }

    if (input.raceDistance === '5K') return t;

    const vdot = calculateVDOT(distanceMeters, t);
    const fiveK = calculateTimeFromVDOT(vdot, DISTANCE_METERS['5K']);
    if (!Number.isFinite(fiveK) || fiveK <= 0) {
      throw new PlanValidationError('RACE_PACE_OUT_OF_RANGE');
    }
    return fiveK;
  }

  if (input.time5K) {
    const t = parseTime(input.time5K);
    if (t && t > 0) {
      if (!isValidRaceSpeed(DISTANCE_METERS['5K'], t)) {
        throw new PlanValidationError('RACE_PACE_OUT_OF_RANGE');
      }
      return t;
    }
    if (!input.time10K) {
      throw new PlanValidationError('INVALID_RACE_TIME');
    }
  }
  if (input.time10K) {
    const t = parseTime(input.time10K);
    if (t && t > 0) {
      if (!isValidRaceSpeed(DISTANCE_METERS['10K'], t)) {
        throw new PlanValidationError('RACE_PACE_OUT_OF_RANGE');
      }
      return estimate5KFrom10K(t);
    }
    throw new PlanValidationError('INVALID_RACE_TIME');
  }
  throw new PlanValidationError('MISSING_RACE_TIME');
}
