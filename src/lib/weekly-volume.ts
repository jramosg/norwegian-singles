/**
 * Deterministic weekly volume and Sub-T quality share calculator.
 *
 * Computes total weekly duration, Sub-T work minutes, Sub-T percentage,
 * and estimated weekly distance from a WeeklyPlan and TrainingPaces.
 */

import type { TrainingPaces, Unit } from '../types';
import {
  getSessionMinutes,
  getSubTVolumeRatio,
  getSubTWorkMinutes,
  PLAN_HOURS,
  WEEKLY_PLANS,
  type DaySession,
  type WeeklyPlan,
} from './training-plans';
import { KM_PER_MILE } from './paces';
import {
  getMarathonSpecificDurationMin,
  getRaceWarmupCooldownMin,
  getSubTDurationMin,
  type MarathonBuildDay,
} from './marathon-build';
import { splitWarmupCooldownSec } from './workout-export';

export interface WeeklyVolumeSummary {
  /** Total weekly running duration in minutes */
  totalMinutes: number;
  /** Total Sub-T work minutes (reps × repDurationMin across Sub-T sessions) */
  subTMinutes: number;
  /** Remaining easy, warm-up, cool-down, and recovery minutes */
  easyMinutes: number;
  /** Share of total weekly time spent at Sub-T pace (0–100) */
  subTPercent: number;
  /** Share of total weekly time spent at easy / WU+CD pace (0–100) */
  easyPercent: number;
  /** Estimated total weekly distance in kilometers */
  distanceKm: number;
  /** Estimated total weekly distance in miles */
  distanceMi: number;
}

export interface WeeklyDistanceBounds {
  min: number;
  max: number;
}

export interface MatchedWeeklyPlanByDistance {
  plan: WeeklyPlan;
  summary: WeeklyVolumeSummary;
}

function distanceAtPace(minutes: number, secondsPerKm: number): number {
  return secondsPerKm > 0 ? (minutes * 60) / secondsPerKm : 0;
}

export function computeSessionVolume(
  session: DaySession,
  paces: TrainingPaces,
) {
  const totalMinutes = getSessionMinutes(session);
  let subTMinutes = 0;
  let workKm = 0;
  if (session.kind === 'subT') {
    const repPace = paces[session.paceColumn];
    if (session.repDistanceM !== undefined && session.repDistanceM > 0) {
      workKm = (session.reps * session.repDistanceM) / 1000;
      if (repPace > 0) subTMinutes = getSubTWorkMinutes(session, paces);
    } else {
      subTMinutes = getSubTWorkMinutes(session);
      workKm = distanceAtPace(subTMinutes, repPace);
    }
  }
  // The portion outside the work reps includes warm-up, recovery and cool-down.
  const easyMinutes = Math.max(0, totalMinutes - subTMinutes);
  return {
    totalMinutes,
    subTMinutes,
    distanceKm: workKm + distanceAtPace(easyMinutes, paces.easy),
  };
}

export function estimateMarathonSessionDistanceKm(
  day: MarathonBuildDay,
  paces: TrainingPaces,
): number {
  if (day.kind === 'rest') return 0;
  if (day.kind === 'easy') return distanceAtPace(day.durationMin, paces.easy);
  if (day.kind === 'race') {
    return (
      day.distanceM / 1000 +
      distanceAtPace(getRaceWarmupCooldownMin(day), paces.easy)
    );
  }

  const workKm = (day.reps * day.distanceM) / 1000;
  const repPace =
    day.kind === 'subT' ? paces[day.paceColumn] : paces.marathonPace;
  const totalMinutes =
    day.kind === 'subT'
      ? getSubTDurationMin(day, repPace)
      : getMarathonSpecificDurationMin(day, repPace);
  const recoverySec = Math.max(0, day.reps - 1) * day.recoverySeconds;
  const { warmupSec, cooldownSec } = splitWarmupCooldownSec(
    totalMinutes,
    workKm * repPace,
    recoverySec,
    day.kind === 'marathon_specific' ? day.warmupCooldownMin : undefined,
  );
  const easyMinutes = (warmupSec + recoverySec + cooldownSec) / 60;
  return workKm + distanceAtPace(easyMinutes, paces.easy);
}

/**
 * Compute weekly duration, Sub-T share, and estimated distance from a weekly plan
 * and the runner's target training paces.
 */
export function computeWeeklyVolume(
  plan: WeeklyPlan,
  paces: TrainingPaces,
): WeeklyVolumeSummary {
  let totalMinutes = 0;
  let subTMinutes = 0;
  let distanceKm = 0;

  for (const session of plan.days) {
    const volume = computeSessionVolume(session, paces);
    totalMinutes += volume.totalMinutes;
    subTMinutes += volume.subTMinutes;
    distanceKm += volume.distanceKm;
  }

  const easyMinutes = Math.max(0, totalMinutes - subTMinutes);

  const distanceMi = distanceKm / KM_PER_MILE;
  const subTPercent = getSubTVolumeRatio(plan.days, paces) * 100;
  const easyPercent = totalMinutes > 0 ? 100 - subTPercent : 0;

  return {
    totalMinutes,
    subTMinutes: Math.round(subTMinutes),
    easyMinutes: Math.round(easyMinutes),
    subTPercent,
    easyPercent,
    distanceKm,
    distanceMi,
  };
}

/**
 * Format total weekly minutes as "Xh YYm" (e.g. 360 -> "6h 00m").
 */
export function formatWeeklyDuration(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

/**
 * Format a percentage number (e.g. 24.2) using locale-specific decimal separators.
 */
export function formatVolumePercent(
  percent: number,
  locale: string = 'en',
): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(percent);
}

/**
 * Format an estimated distance with a "~" prefix in the chosen unit
 * using locale-specific decimal separators (e.g. "~67.7 km" or "~67,7 km").
 */
export function formatEstimatedDistance(
  distanceKm: number,
  unit: Unit,
  locale: string = 'en',
): string {
  const value = unit === 'mile' ? distanceKm / KM_PER_MILE : distanceKm;
  const suffix = unit === 'mile' ? 'mi' : 'km';
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
  return `~${formatted} ${suffix}`;
}

/**
 * Return the minimum and maximum estimated weekly distance across all discrete
 * PLAN_HOURS tiers at the given paces and unit.
 */
export function getWeeklyDistanceBounds(
  paces: TrainingPaces,
  unit: Unit,
): WeeklyDistanceBounds {
  const minSummary = computeWeeklyVolume(WEEKLY_PLANS[PLAN_HOURS[0]], paces);
  const maxSummary = computeWeeklyVolume(
    WEEKLY_PLANS[PLAN_HOURS[PLAN_HOURS.length - 1]],
    paces,
  );
  return {
    min: unit === 'mile' ? minSummary.distanceMi : minSummary.distanceKm,
    max: unit === 'mile' ? maxSummary.distanceMi : maxSummary.distanceKm,
  };
}

/**
 * Return integer-rounded validation bounds derived from the discrete tiers at
 * the active paces so whole-number inputs at either boundary pass validation.
 */
export function getWeeklyDistanceValidationBounds(
  paces: TrainingPaces,
  unit: Unit,
): WeeklyDistanceBounds {
  const raw = getWeeklyDistanceBounds(paces, unit);
  return {
    min: Math.max(1, Math.floor(raw.min)),
    max: Math.max(1, Math.ceil(raw.max)),
  };
}

/**
 * Match a target weekly distance (in km or miles) to the closest discrete
 * PLAN_HOURS tier using computeWeeklyVolume at the active paces.
 */
export function getPlanByWeeklyDistance(
  distance: number,
  paces: TrainingPaces,
  unit: Unit,
): MatchedWeeklyPlanByDistance {
  if (!Number.isFinite(distance) || distance <= 0) {
    const fallbackPlan = WEEKLY_PLANS[6];
    return {
      plan: fallbackPlan,
      summary: computeWeeklyVolume(fallbackPlan, paces),
    };
  }

  let bestPlan = WEEKLY_PLANS[PLAN_HOURS[0]];
  let bestSummary = computeWeeklyVolume(bestPlan, paces);
  let bestDiff = Math.abs(
    (unit === 'mile' ? bestSummary.distanceMi : bestSummary.distanceKm) -
      distance,
  );

  for (let i = 1; i < PLAN_HOURS.length; i++) {
    const candidatePlan = WEEKLY_PLANS[PLAN_HOURS[i]];
    const candidateSummary = computeWeeklyVolume(candidatePlan, paces);
    const candidateDistance =
      unit === 'mile'
        ? candidateSummary.distanceMi
        : candidateSummary.distanceKm;
    const diff = Math.abs(candidateDistance - distance);
    if (diff < bestDiff) {
      bestPlan = candidatePlan;
      bestSummary = candidateSummary;
      bestDiff = diff;
    }
  }

  return {
    plan: bestPlan,
    summary: bestSummary,
  };
}
