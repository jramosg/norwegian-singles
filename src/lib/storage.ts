import { validStep } from './workout-settings';
import {
  isValidDatedSessionOverrides,
  isValidSessionOverrides,
} from './weekly-overrides';
/**
 * LocalStorage persistence for the user's saved plan.
 */

import {
  DISTANCE_METERS,
  type SavedPlan,
  type TrainingPaces,
  type Unit,
  type UserInput,
} from '../types';
import { isValidDayOrder, VALID_RUN_DAYS } from './training-plans';
import { isBuildLength, parseIsoDate } from './marathon-build';
import { RETEST_AFTER_DAYS } from './newsletter';

const KEY = 'nsm-plan-v2';
const RETEST_SNOOZE_KEY = 'nsm-retest-snooze-until';
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const RETEST_SNOOZE_DAYS = 14;
export type PlanAgeDaysBucket = '0-6' | '7-41' | '42+';
const VALID_RACE_DISTANCES = new Set<string>([
  ...Object.keys(DISTANCE_METERS),
  'custom',
]);

export type StorageLoadReason = 'corrupt-storage' | null;

export interface LoadPlanResult {
  plan: SavedPlan | null;
  reason: StorageLoadReason;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isUnit(value: unknown): value is Unit {
  return value === 'km' || value === 'mile';
}

export function isValidUserInput(value: unknown): value is UserInput {
  if (!isRecord(value)) return false;

  const settings = value.workoutSettings;
  if (
    settings !== undefined &&
    (!isRecord(settings) ||
      (settings.warmup !== undefined && !validStep(settings.warmup)) ||
      (settings.cooldown !== undefined && !validStep(settings.cooldown)))
  )
    return false;
  if (value.xSession !== undefined && typeof value.xSession !== 'boolean')
    return false;
  if (!isPositiveFiniteNumber(value.weeklyHours)) return false;
  if (
    value.doubleThreshold !== undefined &&
    typeof value.doubleThreshold !== 'boolean'
  )
    return false;
  if (!isUnit(value.unit)) return false;
  if (
    value.runDays !== undefined &&
    !VALID_RUN_DAYS.some((days) => days === value.runDays)
  )
    return false;
  if (value.dayOrder !== undefined && !isValidDayOrder(value.dayOrder))
    return false;
  if (
    value.weekStart !== undefined &&
    value.weekStart !== 'monday' &&
    value.weekStart !== 'sunday'
  )
    return false;
  if (
    value.longRunDay !== undefined &&
    value.longRunDay !== 'saturday' &&
    value.longRunDay !== 'sunday'
  )
    return false;
  if (
    value.subTMode !== undefined &&
    value.subTMode !== 'time' &&
    value.subTMode !== 'distance'
  )
    return false;
  if (
    value.sessionOverrides !== undefined &&
    !isValidSessionOverrides(value.sessionOverrides)
  )
    return false;
  if (
    value.datedOverrides !== undefined &&
    !isValidDatedSessionOverrides(value.datedOverrides)
  )
    return false;

  if (
    value.raceDistance !== undefined &&
    (typeof value.raceDistance !== 'string' ||
      !VALID_RACE_DISTANCES.has(value.raceDistance))
  ) {
    return false;
  }

  if (value.raceTime !== undefined && typeof value.raceTime !== 'string') {
    return false;
  }

  if (
    value.customDistance !== undefined &&
    !isPositiveFiniteNumber(value.customDistance)
  ) {
    return false;
  }

  if (
    value.customDistanceUnit !== undefined &&
    !isUnit(value.customDistanceUnit)
  ) {
    return false;
  }

  if (
    value.customDistanceKm !== undefined &&
    !isPositiveFiniteNumber(value.customDistanceKm)
  ) {
    return false;
  }

  if (value.time5K !== undefined && typeof value.time5K !== 'string') {
    return false;
  }

  if (value.time10K !== undefined && typeof value.time10K !== 'string') {
    return false;
  }

  if (
    value.inputMode !== undefined &&
    value.inputMode !== 'race' &&
    value.inputMode !== 'threshold'
  ) {
    return false;
  }

  if (
    value.thresholdPace !== undefined &&
    typeof value.thresholdPace !== 'string'
  ) {
    return false;
  }

  if (
    value.thresholdPaceUnit !== undefined &&
    !isUnit(value.thresholdPaceUnit)
  ) {
    return false;
  }

  if (
    value.marathonDate !== undefined &&
    (typeof value.marathonDate !== 'string' ||
      parseIsoDate(value.marathonDate) === null)
  ) {
    return false;
  }

  const hasTime =
    (typeof value.raceTime === 'string' && value.raceTime.trim().length > 0) ||
    (typeof value.time5K === 'string' && value.time5K.trim().length > 0) ||
    (typeof value.time10K === 'string' && value.time10K.trim().length > 0) ||
    (typeof value.thresholdPace === 'string' &&
      value.thresholdPace.trim().length > 0);
  if (
    value.marathonWeeks !== undefined &&
    (!value.marathonDate || !isBuildLength(value.marathonWeeks))
  )
    return false;
  if (!hasTime) return false;

  return true;
}

export function isValidTrainingPaces(value: unknown): value is TrainingPaces {
  if (!isRecord(value)) return false;

  return (
    isPositiveFiniteNumber(value.fiveKSeconds) &&
    isPositiveFiniteNumber(value.rep3min) &&
    isPositiveFiniteNumber(value.rep6min) &&
    isPositiveFiniteNumber(value.rep10min) &&
    isPositiveFiniteNumber(value.easy) &&
    isPositiveFiniteNumber(value.marathonPace)
  );
}

export function isValidSavedPlan(value: unknown): value is SavedPlan {
  if (!isRecord(value)) return false;

  return (
    isValidUserInput(value.input) &&
    isValidTrainingPaces(value.paces) &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

export function savePlan(plan: SavedPlan): void {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ ...plan, updatedAt: new Date().toISOString() }),
    );
  } catch {
    // Storage unavailable (SSR or private mode)
  }
}

export function loadPlanWithStatus({
  clearCorrupt = true,
} = {}): LoadPlanResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return { plan: null, reason: null };
  }

  if (!raw) return { plan: null, reason: null };

  try {
    const parsed: unknown = JSON.parse(raw);
    if (isValidSavedPlan(parsed)) {
      return { plan: parsed, reason: null };
    }
  } catch {
    // Invalid JSON is handled like an invalid plan below.
  }

  if (clearCorrupt) clearPlan();
  return { plan: null, reason: 'corrupt-storage' };
}

export function loadPlan(): SavedPlan | null {
  return loadPlanWithStatus().plan;
}

export function clearPlan(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

export function getSavedLocale(): 'es' | 'en' | null {
  try {
    return localStorage.getItem('ns-locale') as 'es' | 'en' | null;
  } catch {
    return null;
  }
}

function toEpochMs(value: Date | number): number {
  return value instanceof Date ? value.getTime() : value;
}

/**
 * Compute whole elapsed days since `plan.createdAt`.
 * Returns `null` if `createdAt` is missing or not a valid date string.
 */
export function getPlanAgeDays(
  planOrCreatedAt: Pick<SavedPlan, 'createdAt'> | string,
  now: Date | number = Date.now(),
): number | null {
  const createdAt =
    typeof planOrCreatedAt === 'string'
      ? planOrCreatedAt
      : planOrCreatedAt.createdAt;
  if (typeof createdAt !== 'string' || createdAt.trim() === '') return null;
  const createdMs = Date.parse(createdAt);
  const nowMs = toEpochMs(now);
  if (!Number.isFinite(createdMs) || !Number.isFinite(nowMs)) return null;
  return Math.max(0, Math.floor((nowMs - createdMs) / MS_PER_DAY));
}

export function getPlanAgeDaysBucket(
  ageDays: number | null,
): PlanAgeDaysBucket {
  if (ageDays === null || ageDays < 7) return '0-6';
  if (ageDays < RETEST_AFTER_DAYS) return '7-41';
  return '42+';
}

export function isPlanRetestDue(
  plan: Pick<SavedPlan, 'createdAt'>,
  now: Date | number = Date.now(),
  thresholdDays = RETEST_AFTER_DAYS,
): boolean {
  const ageDays = getPlanAgeDays(plan, now);
  return ageDays !== null && ageDays >= thresholdDays;
}

export function getRetestSnoozeUntil(): number | null {
  try {
    const raw = localStorage.getItem(RETEST_SNOOZE_KEY);
    if (!raw) return null;
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function isRetestBannerSnoozed(
  now: Date | number = Date.now(),
): boolean {
  const until = getRetestSnoozeUntil();
  const nowMs = toEpochMs(now);
  return until !== null && Number.isFinite(nowMs) && until > nowMs;
}

export function snoozeRetestBanner(
  days = RETEST_SNOOZE_DAYS,
  now: Date | number = Date.now(),
): number | null {
  const nowMs = toEpochMs(now);
  if (!Number.isFinite(nowMs)) return null;
  const until = nowMs + days * MS_PER_DAY;
  try {
    localStorage.setItem(RETEST_SNOOZE_KEY, new Date(until).toISOString());
    return until;
  } catch {
    // Storage unavailable (SSR or private mode)
    return null;
  }
}

export function clearRetestSnooze(): void {
  try {
    localStorage.removeItem(RETEST_SNOOZE_KEY);
  } catch {
    // ignore
  }
}
