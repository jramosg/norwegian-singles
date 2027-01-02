/**
 * Plan Generator — composes paces + hours-based weekly plan into a SavedPlan.
 */

import type { PaceModel, UserInput, TrainingPaces, SavedPlan } from '../types';
import { DISTANCE_METERS, MIN_CUSTOM_DISTANCE_METERS } from '../types';
import { getSubTPaces, estimate5KFrom10K } from './nsa-pace-table';
import { getBakkenPlanRanges, midpointPace } from './bakken-paces';
import { KM_PER_MILE, parseTime } from './paces';
import {
  isValidRaceSpeed,
  isValidThresholdPace,
  parseThresholdPace,
  PlanValidationError,
  type PlanValidationErrorCode,
} from './race-validation';
import {
  calculateVDOTFromThresholdPace,
  calculateTimeFromVDOT,
  calculateVDOTRaw,
} from './vdot';

export { PlanValidationError, type PlanValidationErrorCode };

export const metersFromCustomDistance = (input: UserInput): number => {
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
 * Resolve the effective training pace model.
 * Double threshold defaults to Bakken's conservative paces unless overridden;
 * singles defaults to the NSM book table.
 */
export function resolvePaceModel(
  input: Pick<UserInput, 'doubleThreshold' | 'paceModel'>,
): PaceModel {
  if (input.paceModel === 'bakken' || input.paceModel === 'nsm') {
    return input.paceModel;
  }
  return input.doubleThreshold ? 'bakken' : 'nsm';
}

/**
 * Create a training plan from user input.
 * Resolves fitness once and then applies the selected training pace model.
 */
export function createPlan(input: UserInput): SavedPlan {
  const { fiveKSeconds, vdot, threshold } = resolveFitness(input);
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

  if (resolvePaceModel(input) === 'bakken') {
    const ranges = getBakkenPlanRanges(vdot, threshold);
    paces.model = 'bakken';
    paces.rep3min = midpointPace(ranges.rep3min);
    paces.rep6min = midpointPace(ranges.rep6min);
    paces.rep10min = midpointPace(ranges.rep10min);
    paces.easy = midpointPace(ranges.easy);
    paces.ranges = { ...ranges, marathonPace: subT.ranges.marathonPace };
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
  return resolveFitness(input).fiveKSeconds;
}

function resolveFitness(input: UserInput): {
  fiveKSeconds: number;
  vdot: number;
  threshold?: number;
} {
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

    const vdot = calculateVDOTFromThresholdPace(paceSecPerKm);
    if (!Number.isFinite(vdot) || vdot <= 0) {
      throw new PlanValidationError('THRESHOLD_PACE_OUT_OF_RANGE');
    }
    const fiveK = calculateTimeFromVDOT(vdot, DISTANCE_METERS['5K']);
    if (!Number.isFinite(fiveK) || fiveK <= 0) {
      throw new PlanValidationError('THRESHOLD_PACE_OUT_OF_RANGE');
    }
    return { fiveKSeconds: fiveK, vdot, threshold: paceSecPerKm };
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

    const vdot = calculateVDOTRaw(distanceMeters, t);
    if (input.raceDistance === '5K') return { fiveKSeconds: t, vdot };

    const roundedVdot = Math.round(vdot * 10) / 10;
    const fiveK = calculateTimeFromVDOT(roundedVdot, DISTANCE_METERS['5K']);
    if (!Number.isFinite(fiveK) || fiveK <= 0) {
      throw new PlanValidationError('RACE_PACE_OUT_OF_RANGE');
    }
    return { fiveKSeconds: fiveK, vdot };
  }

  if (input.time5K) {
    const t = parseTime(input.time5K);
    if (t && t > 0) {
      if (!isValidRaceSpeed(DISTANCE_METERS['5K'], t)) {
        throw new PlanValidationError('RACE_PACE_OUT_OF_RANGE');
      }
      return {
        fiveKSeconds: t,
        vdot: calculateVDOTRaw(DISTANCE_METERS['5K'], t),
      };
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
      return {
        fiveKSeconds: estimate5KFrom10K(t),
        vdot: calculateVDOTRaw(DISTANCE_METERS['10K'], t),
      };
    }
    throw new PlanValidationError('INVALID_RACE_TIME');
  }
  throw new PlanValidationError('MISSING_RACE_TIME');
}
