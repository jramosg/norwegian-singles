/**
 * Zero-dependency distance formatting helper for km/m and mile labels.
 */

import type { Unit } from '../types';

export const METERS_PER_MILE = 1609.344;

/** Format meters in the active km or mile unit for Intervals.icu / titles. */
export function formatDistanceForUnit(
  distanceM: number,
  unit: Unit,
  compact = false,
): string {
  if (unit === 'km') {
    if (distanceM >= 1000) {
      const km = Math.round((distanceM / 1000) * 100) / 100;
      return compact ? `${km}km` : `${km} km`;
    }
    return compact ? `${distanceM}m` : `${distanceM} m`;
  }
  const miles = Math.round((distanceM / METERS_PER_MILE) * 100) / 100;
  return compact ? `${miles}mi` : `${miles} mi`;
}
