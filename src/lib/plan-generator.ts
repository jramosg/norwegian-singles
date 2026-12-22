/**
 * Plan Generator — composes paces + hours-based weekly plan into a SavedPlan.
 */

import type { UserInput, TrainingPaces, SavedPlan } from '../types';
import { DISTANCE_METERS, MIN_CUSTOM_DISTANCE_METERS } from '../types';
import { getSubTPaces, estimate5KFrom10K } from './nsa-pace-table';
import { parseTime } from './paces';
import {
  isValidRaceSpeed,
  PlanValidationError,
  type PlanValidationErrorCode,
} from './race-validation';
import { calculateTimeFromVDOT, calculateVDOT } from './vdot';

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

  const now = new Date().toISOString();
  return { input, paces, createdAt: now, updatedAt: now };
}

/**
 * Resolve 5K time in seconds from user input.
 * Preference: explicit raceDistance + raceTime → explicit 5K → estimate from 10K.
 */
export function resolve5KSeconds(input: UserInput): number {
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
