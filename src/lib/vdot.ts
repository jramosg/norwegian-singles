/**
 * VDOT Calculator
 * Based on Jack Daniels' running formula, matching vdoto2.com's implementation.
 */

import type { Distance } from '../types';
import { DISTANCE_METERS } from '../types';

export interface VDOTTrainingPaces {
  easy: {
    min: number;
    max: number;
  };
  marathon: number;
  threshold: number;
  interval: number;
  repetition: number;
}

// Polynomial inverse of the VO2-velocity relationship (vdoto2.com _getPaceVelocity)
function paceVelocity(vo2: number): number {
  return 29.54 + 5.000663 * vo2 - 0.007546 * vo2 * vo2;
}

// Runners below this VDOT get adjusted training paces (vdoto2.com _SlowVdotLimit)
const SLOW_VDOT_LIMIT = 39;

function isSlowVdot(vdot: number): boolean {
  return vdot > 0 && vdot < SLOW_VDOT_LIMIT;
}

// Adjusted VDOT for slow runners (vdoto2.com _getSRVDOT)
function slowRunnerVdot(vdot: number): number {
  return (vdot * 2) / 3 + 13;
}

// Returns pace in seconds per km for a given VDOT and effort fraction
function effortPaceSecondsPerKm(vdot: number, fraction: number): number {
  const velocity = paceVelocity(vdot * fraction); // m/min
  return (1000 / velocity) * 60; // s/km
}

/**
 * Calculate VDOT from race performance
 *
 * Formula based on Jack Daniels' Running Formula
 * VO2 = -4.60 + 0.182258 * (d/t) + 0.000104 * (d/t)²
 * where d = distance in meters, t = time in minutes
 *
 * %VO2max is approximated based on race duration
 * VDOT = VO2 / (%VO2max / 100)
 */
export function calculateVDOT(
  distanceMeters: number,
  timeSeconds: number,
): number {
  return Math.round(calculateVDOTRaw(distanceMeters, timeSeconds) * 10) / 10;
}

export function calculateVDOTRaw(
  distanceMeters: number,
  timeSeconds: number,
): number {
  const t = timeSeconds / 60; // minutes
  const v = distanceMeters / t; // m/min
  const vo2 = 0.182258 * v + 0.000104 * v * v - 4.6;
  // Coefficients match vdoto2.com exactly
  const pctVO2max =
    0.8 +
    0.298956 * Math.exp(-0.193261 * t) +
    0.189439 * Math.exp(-0.012778 * t);
  return vo2 / pctVO2max;
}

// Newton's method matching vdoto2.com getPredictedRaceTime — returns seconds
export function calculateTimeFromVDOT(
  vdot: number,
  distanceMeters: number,
): number {
  let t = distanceMeters / (4 * vdot); // initial estimate in minutes
  for (let i = 0; i < 3; i++) {
    const e = Math.exp(-0.193261 * t);
    const r = 0.298956 * e + Math.exp(-0.012778 * t) * 0.189439 + 0.8;
    const o = (vdot * r) ** 2 * -0.0075 + vdot * r * 5.000663 + 29.54;
    const c = 0.298956 * e * 0.19326;
    const s = c - Math.exp(-0.012778 * t) * 0.189439 * -0.012778;
    const l = r * s * vdot * -0.007546 * 3;
    const a = s * vdot * 5.000663 + l;
    const denom = (distanceMeters * a) / (o * o) + 1;
    t -= (t - distanceMeters / o) / denom;
  }
  return Math.round(t * 60);
}

/**
 * Estimate race time for a distance given VDOT
 */
export function estimateRaceTime(vdot: number, distance: Distance): number {
  return calculateTimeFromVDOT(vdot, DISTANCE_METERS[distance]);
}

export function getTrainingPacesFromVDOT(vdot: number): VDOTTrainingPaces {
  // Slow runners use an adjusted VDOT for easy/interval/repetition
  const adjustedVdot = isSlowVdot(vdot) ? slowRunnerVdot(vdot) : vdot;
  // Threshold uses average of adjusted and actual VDOT for slow runners
  const thresholdVdot = isSlowVdot(vdot)
    ? (slowRunnerVdot(vdot) + vdot) / 2
    : vdot;

  const interval = effortPaceSecondsPerKm(adjustedVdot, 0.975);
  // Repetition is 15 s/km faster than interval (1000m/400m * 6min/60 * 60s)
  const repetition = interval - 15;

  const marathonSeconds = calculateTimeFromVDOT(vdot, 42195);

  return {
    easy: {
      min: effortPaceSecondsPerKm(adjustedVdot, 0.7),
      max: effortPaceSecondsPerKm(adjustedVdot, 0.62),
    },
    marathon: marathonSeconds / 42.195,
    threshold: effortPaceSecondsPerKm(thresholdVdot, 0.88),
    interval,
    repetition,
  };
}

/**
 * Invert getTrainingPacesFromVDOT().threshold from a threshold pace (seconds per km)
 * to an equivalent VDOT, accounting for the SLOW_VDOT_LIMIT (< 39) adjustment branch.
 */
export function calculateVDOTFromThresholdPace(
  thresholdPaceSecondsPerKm: number,
): number {
  if (
    !Number.isFinite(thresholdPaceSecondsPerKm) ||
    thresholdPaceSecondsPerKm <= 0
  ) {
    return Number.NaN;
  }

  // velocity (m/min) = 1000 / (thresholdPaceSecondsPerKm / 60)
  const velocity = 60000 / thresholdPaceSecondsPerKm;
  // Solve 29.54 + 5.000663 * vo2 - 0.007546 * vo2^2 = velocity
  const a = 0.007546;
  const b = 5.000663;
  const c = velocity - 29.54;
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return Number.NaN;

  const vo2 = (b - Math.sqrt(discriminant)) / (2 * a);
  if (!Number.isFinite(vo2) || vo2 <= 0) return Number.NaN;

  const thresholdVdot = vo2 / 0.88;
  // For vdot < SLOW_VDOT_LIMIT (39):
  // thresholdVdot = (slowRunnerVdot(vdot) + vdot) / 2 = (5/6) * vdot + 6.5
  const rawVdot =
    thresholdVdot < SLOW_VDOT_LIMIT
      ? (thresholdVdot - 6.5) * 1.2
      : thresholdVdot;

  if (!Number.isFinite(rawVdot) || rawVdot <= 0) return Number.NaN;
  return Math.round(rawVdot * 10) / 10;
}

/**
 * Derive an equivalent 5K race time in seconds from a threshold pace (seconds per km).
 */
export function calculate5KFromThresholdPace(
  thresholdPaceSecondsPerKm: number,
): number {
  const vdot = calculateVDOTFromThresholdPace(thresholdPaceSecondsPerKm);
  if (!Number.isFinite(vdot) || vdot <= 0) return Number.NaN;
  return calculateTimeFromVDOT(vdot, DISTANCE_METERS['5K']);
}
