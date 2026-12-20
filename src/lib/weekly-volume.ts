/**
 * Deterministic weekly volume and Sub-T quality share calculator.
 *
 * Computes total weekly duration, Sub-T work minutes, Sub-T percentage,
 * and estimated weekly distance from a WeeklyPlan and TrainingPaces.
 */

import type { TrainingPaces, Unit } from '../types';
import type { WeeklyPlan } from './training-plans';
import { KM_PER_MILE } from './paces';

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
  let easyMinutes = 0;
  let distanceKm = 0;

  for (const session of plan.days) {
    switch (session.kind) {
      case 'rest':
        break;
      case 'easy':
        totalMinutes += session.durationMin;
        easyMinutes += session.durationMin;
        break;
      case 'double': {
        const doubleMinutes =
          session.morning.durationMin + session.afternoon.durationMin;
        totalMinutes += doubleMinutes;
        easyMinutes += doubleMinutes;
        break;
      }
      case 'subT': {
        const workMinutes = session.reps * session.repDurationMin;
        const otherMinutes = Math.max(
          0,
          session.totalDurationMin - workMinutes,
        );
        totalMinutes += session.totalDurationMin;
        subTMinutes += workMinutes;
        easyMinutes += otherMinutes;

        const repPace = paces[session.paceColumn];
        if (repPace > 0) {
          distanceKm += (workMinutes * 60) / repPace;
        }
        break;
      }
    }
  }

  if (paces.easy > 0) {
    distanceKm += (easyMinutes * 60) / paces.easy;
  }

  const distanceMi = distanceKm / KM_PER_MILE;
  const subTPercent = totalMinutes > 0 ? (subTMinutes / totalMinutes) * 100 : 0;
  const easyPercent = totalMinutes > 0 ? 100 - subTPercent : 0;

  return {
    totalMinutes,
    subTMinutes,
    easyMinutes,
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
 * Format estimated weekly distance with a "~" prefix in the chosen unit
 * (e.g. "~67.7 km" or "~42.1 mi").
 */
export function formatEstimatedDistance(
  summary: Pick<WeeklyVolumeSummary, 'distanceKm' | 'distanceMi'>,
  unit: Unit,
): string {
  const value = unit === 'mile' ? summary.distanceMi : summary.distanceKm;
  const suffix = unit === 'mile' ? 'mi' : 'km';
  return `~${value.toFixed(1)} ${suffix}`;
}
