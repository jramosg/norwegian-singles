/**
 * Shared physiological race speed bounds, typed validation errors,
 * and local calendar date helpers.
 */

/** Minimum realistic running speed (~13:53/km; slower than walking). */
export const MIN_RACE_SPEED_MPS = 1.2;

/** Generous input ceiling for races of 5 km and longer. */
export const MAX_RACE_SPEED_MPS = 6.8;

export type PlanValidationErrorCode =
  | 'MISSING_RACE_TIME'
  | 'INVALID_RACE_TIME'
  | 'RACE_PACE_OUT_OF_RANGE'
  | 'INVALID_RACE_DISTANCE'
  | 'INVALID_WEEKLY_HOURS'
  | 'PAST_MARATHON_DATE';

export class PlanValidationError extends Error {
  readonly code: PlanValidationErrorCode;

  constructor(code: PlanValidationErrorCode) {
    super(code);
    this.name = 'PlanValidationError';
    this.code = code;
  }
}

/**
 * Returns true when the average race speed falls within realistic human bounds
 * for the given distance. These are input sanity checks, not performance targets.
 */
export function isValidRaceSpeed(
  distanceMeters: number,
  timeSeconds: number,
): boolean {
  if (
    !Number.isFinite(distanceMeters) ||
    distanceMeters <= 0 ||
    !Number.isFinite(timeSeconds) ||
    timeSeconds <= 0
  ) {
    return false;
  }

  const speed = distanceMeters / timeSeconds;
  // Short races can be much faster than a 5K. Ultras can include walking
  // and extended stops, which reduce the average over the full event.
  const ceiling =
    distanceMeters < 1500
      ? 8.5
      : distanceMeters < 5000
        ? 7.6
        : MAX_RACE_SPEED_MPS;
  const floor = distanceMeters > 42195 ? 0.5 : MIN_RACE_SPEED_MPS;
  return speed >= floor && speed <= ceiling;
}

/**
 * Format the user's local calendar date as YYYY-MM-DD (avoiding UTC day drift).
 */
export function getLocalTodayISO(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns true when an ISO date string (YYYY-MM-DD) is strictly before today
 * in the user's local timezone.
 */
export function isPastLocalDate(
  isoDate: string,
  now: Date = new Date(),
): boolean {
  if (!isoDate) return false;
  return isoDate < getLocalTodayISO(now);
}
