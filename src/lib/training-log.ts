/**
 * Local training log, 6-week retest cycle, pace deltas, and JSON backup utilities.
 */

import {
  DISTANCE_METERS,
  MIN_CUSTOM_DISTANCE_METERS,
  type DatedSessionOverrides,
  type FitnessInputMode,
  type Locale,
  type LongRunDay,
  type PaceModel,
  type RaceDistance,
  type RetestEntry,
  type RunDays,
  type SavedPlan,
  type SessionOverrides,
  type SubTMode,
  type TrainingPaces,
  type Unit,
  type UserInput,
  type WeekStart,
  type WorkoutLog,
  type WorkoutSettings,
} from '../types';
import { RETEST_AFTER_DAYS } from './newsletter';
import { KM_PER_MILE } from './paces';
import { createPlan, resolve5KSeconds } from './plan-generator';
import { validStep } from './workout-settings';
import {
  applySubTModeToWeeklyPlan,
  buildAdaptedWeeklyPlan,
  isValidDayOrder,
  VALID_RUN_DAYS,
  type DaySession,
  type WeeklyPlan,
} from './training-plans';
import {
  applySessionOverrides,
  isValidDatedSessionOverrides,
  isValidSessionOverrides,
  pruneDatedSessionOverrides,
  pruneSessionOverrides,
} from './weekly-overrides';
import { isBuildLength, type MarathonBuildWeek } from './marathon-build';

const MS_PER_DAY = 86_400_000;
const ISO_WEEK_RE = /^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/;
const MARATHON_WEEK_RE = /^(?:[1-9]|1[0-5])$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_RACE_DISTANCES = new Set<string>([
  ...Object.keys(DISTANCE_METERS),
  'custom',
]);

export const MIN_5K_SECONDS = 600; // 10:00
export const MAX_5K_SECONDS = 7200; // 2:00:00
const MIN_PACE_SEC_PER_KM = 120; // 2:00/km
const MAX_PACE_SEC_PER_KM = 1200; // 20:00/km

export interface TrainingBackup {
  version: 1;
  exportedAt: string;
  plan: SavedPlan;
}

export type BackupErrorCode =
  'invalid_json' | 'invalid_schema' | 'invalid_timestamp' | 'invalid_range';

export type BackupValidationResult =
  { ok: true; plan: SavedPlan } | { ok: false; errorCode: BackupErrorCode };

export interface WeekAdherence {
  completedCount: number;
  totalWorkouts: number;
  completedMinutes: number;
  totalMinutes: number;
  percent: number;
}

export interface RetestCycleStatus {
  elapsedDays: number;
  remainingDays: number;
  totalDays: number;
  progressPercent: number;
  isDue: boolean;
  cycleStartDate: string;
}

export interface RetestDelta {
  fiveKDeltaSec: number;
  subT10DeltaSec: number;
  improved: boolean;
}

/** Return an empty normalized WorkoutLog. */
export function emptyWorkoutLog(): WorkoutLog {
  return { weeks: {}, marathonWeeks: {} };
}

/** Ensure a WorkoutLog object has normalized `weeks` and `marathonWeeks`. */
export function normalizeWorkoutLog(log?: WorkoutLog): WorkoutLog {
  return {
    weeks: log?.weeks ? { ...log.weeks } : {},
    marathonWeeks: log?.marathonWeeks ? { ...log.marathonWeeks } : {},
  };
}

/**
 * Compute ISO-8601 week key ("YYYY-Www") for a given local Date.
 * Weeks start on Monday; week 01 contains January 4th (the first Thursday).
 */
export function getIsoWeekKey(date: Date = new Date()): string {
  const d = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  // ISO weekday: Monday = 1 .. Sunday = 7
  const dayNum = d.getUTCDay() || 7;
  // Move to nearest Thursday: current date + 4 - current day number
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / MS_PER_DAY + 1) / 7,
  );
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Return Monday..Sunday UTC dates for an ISO week key ("YYYY-Www"), or null if invalid.
 */
export function getIsoWeekDateRange(
  weekKey: string,
): { start: Date; end: Date } | null {
  const match = ISO_WEEK_RE.exec(weekKey);
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);

  // Jan 4 is always in ISO week 1
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - (jan4Day - 1));

  const start = new Date(week1Monday);
  start.setUTCDate(week1Monday.getUTCDate() + (week - 1) * 7);

  // Verify the computed start actually belongs to the requested ISO week
  // (rejects W53 on 52-week years)
  const check = new Date(start);
  check.setUTCDate(start.getUTCDate() + 3); // Thursday
  if (check.getUTCFullYear() !== year) return null;

  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  return { start, end };
}

/**
 * Return recent ISO week keys in descending order: at least `minWeeks` consecutive
 * weeks ending with the current week, merged with any older logged weeks (capped at `maxWeeks`).
 */
export function getRecentIsoWeekKeys(
  log: WorkoutLog | undefined,
  now: Date = new Date(),
  minWeeks = 3,
  maxWeeks = 6,
): string[] {
  const keys = new Set<string>();
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 0; i < minWeeks; i++) {
    keys.add(getIsoWeekKey(cursor));
    cursor.setDate(cursor.getDate() - 7);
  }
  if (log?.weeks) {
    for (const [k, days] of Object.entries(log.weeks)) {
      if (ISO_WEEK_RE.test(k) && Array.isArray(days) && days.length > 0) {
        keys.add(k);
      }
    }
  }
  return [...keys].sort((a, b) => b.localeCompare(a)).slice(0, maxWeeks);
}

/**
 * Format an ISO week key into a human-friendly localized label:
 * - Current week: "This week (Dec 14–20)"
 * - Previous week: "Last week (Dec 7–13)"
 * - Older weeks: "Week of Nov 30"
 */
export function formatIsoWeekLabel(
  weekKey: string,
  locale: Locale,
  labels: { thisWeek: string; lastWeek: string; weekOf: string },
  now: Date = new Date(),
): string {
  const range = getIsoWeekDateRange(weekKey);
  if (!range) return weekKey;

  const localeCode = locale === 'en' ? 'en-US' : locale;
  const fmtMonthDay = (d: Date) =>
    d.toLocaleDateString(localeCode, {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

  const currentKey = getIsoWeekKey(now);
  const prevDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 7,
  );
  const prevKey = getIsoWeekKey(prevDate);

  const sameMonth = range.start.getUTCMonth() === range.end.getUTCMonth();
  const rangeStr = sameMonth
    ? `${fmtMonthDay(range.start)}–${range.end.getUTCDate()}`
    : `${fmtMonthDay(range.start)}–${fmtMonthDay(range.end)}`;

  if (weekKey === currentKey) {
    return `${labels.thisWeek} (${rangeStr})`;
  }
  if (weekKey === prevKey) {
    return `${labels.lastWeek} (${rangeStr})`;
  }
  return labels.weekOf.replace('{date}', fmtMonthDay(range.start));
}

/** Toggle a day completion (0..6) in the ISO week log. */
export function toggleWeekWorkout(
  log: WorkoutLog | undefined,
  weekKey: string,
  dayIndex: number,
): WorkoutLog {
  const next = normalizeWorkoutLog(log);
  const current = new Set(next.weeks[weekKey] ?? []);
  if (current.has(dayIndex)) {
    current.delete(dayIndex);
  } else {
    current.add(dayIndex);
  }
  const sorted = [...current].sort((a, b) => a - b);
  if (sorted.length === 0) {
    delete next.weeks[weekKey];
  } else {
    next.weeks[weekKey] = sorted;
  }
  return next;
}

/** Toggle a day completion (0..6) in the 15-week marathon build log. */
export function toggleMarathonWorkout(
  log: WorkoutLog | undefined,
  weekNumber: number,
  dayIndex: number,
): WorkoutLog {
  const next = normalizeWorkoutLog(log);
  const key = String(weekNumber);
  const current = new Set(next.marathonWeeks[key] ?? []);
  if (current.has(dayIndex)) {
    current.delete(dayIndex);
  } else {
    current.add(dayIndex);
  }
  const sorted = [...current].sort((a, b) => a - b);
  if (sorted.length === 0) {
    delete next.marathonWeeks[key];
  } else {
    next.marathonWeeks[key] = sorted;
  }
  return next;
}

/** Duration in minutes for a weekly plan DaySession (0 for rest days). */
export function getSessionDurationMin(session: DaySession): number {
  if (session.kind === 'rest') return 0;
  if (session.kind === 'easy') return session.durationMin;
  if (session.kind === 'double') {
    return session.morning.durationMin + session.afternoon.durationMin;
  }
  if (session.kind === 'doubleSubT') {
    return (
      session.morning.totalDurationMin + session.afternoon.totalDurationMin
    );
  }
  return session.totalDurationMin;
}

/** Calculate weekly adherence stats for a given weekly plan and completed day indices. */
export function getWeekAdherence(
  weekly: WeeklyPlan,
  completedDays: number[] = [],
): WeekAdherence {
  const doneSet = new Set(completedDays);
  let completedCount = 0;
  let totalWorkouts = 0;
  let completedMinutes = 0;
  let totalMinutes = 0;

  weekly.days.forEach((session, idx) => {
    if (session.kind === 'rest') return;
    const mins = getSessionDurationMin(session);
    totalWorkouts += 1;
    totalMinutes += mins;
    if (doneSet.has(idx)) {
      completedCount += 1;
      completedMinutes += mins;
    }
  });

  const percent =
    totalMinutes > 0
      ? Math.min(100, Math.round((completedMinutes / totalMinutes) * 100))
      : totalWorkouts > 0
        ? Math.min(100, Math.round((completedCount / totalWorkouts) * 100))
        : 0;

  return {
    completedCount,
    totalWorkouts,
    completedMinutes,
    totalMinutes,
    percent,
  };
}

/** Count completed vs total non-rest workouts for a marathon build week. */
export function getMarathonWeekAdherence(
  week: MarathonBuildWeek,
  completedDays: number[] = [],
): { completedCount: number; totalWorkouts: number } {
  const doneSet = new Set(completedDays);
  let completedCount = 0;
  let totalWorkouts = 0;
  week.days.forEach((day, idx) => {
    if (day.kind === 'rest') return;
    totalWorkouts += 1;
    if (doneSet.has(idx)) completedCount += 1;
  });
  return { completedCount, totalWorkouts };
}

/** Check whether a UserInput uses lactate threshold pace input mode. */
export function isThresholdInput(input: UserInput): boolean {
  return (
    input.inputMode === 'threshold' ||
    (Boolean(input.thresholdPace) &&
      !input.raceTime &&
      !input.time5K &&
      !input.time10K)
  );
}

/**
 * Return the list of RetestEntry rows to display, sorted newest-first.
 * If no retestHistory exists yet, synthesizes the baseline row from the saved plan.
 */
export function getRetestHistoryEntries(plan: SavedPlan): RetestEntry[] {
  if (plan.retestHistory && plan.retestHistory.length > 0) {
    return [...plan.retestHistory].sort(
      (a, b) => Date.parse(b.date) - Date.parse(a.date),
    );
  }
  if (isThresholdInput(plan.input)) {
    return [
      {
        date: plan.createdAt,
        inputMode: 'threshold',
        thresholdPace: plan.input.thresholdPace,
        thresholdPaceUnit: plan.input.thresholdPaceUnit ?? plan.input.unit,
        fiveKSeconds: plan.paces.fiveKSeconds,
        paces: plan.paces,
      },
    ];
  }
  return [
    {
      date: plan.createdAt,
      raceDistance: plan.input.raceDistance,
      raceTime: plan.input.raceTime,
      fiveKSeconds: plan.paces.fiveKSeconds,
      paces: plan.paces,
    },
  ];
}

/**
 * Compute 6-week retest cycle status based on the most recent retest date
 * (or plan.createdAt when no retest has been logged yet).
 */
export function getRetestCycleStatus(
  plan: SavedPlan,
  now: Date = new Date(),
): RetestCycleStatus {
  const entries = getRetestHistoryEntries(plan);
  const cycleStartDate = entries[0]?.date ?? plan.createdAt;
  const startMs = Date.parse(cycleStartDate);
  const elapsedDays = Number.isFinite(startMs)
    ? Math.max(0, Math.floor((now.getTime() - startMs) / MS_PER_DAY))
    : 0;
  const clampedElapsed = Math.min(RETEST_AFTER_DAYS, elapsedDays);
  const remainingDays = Math.max(0, RETEST_AFTER_DAYS - elapsedDays);
  const progressPercent = Math.min(
    100,
    Math.round((clampedElapsed / RETEST_AFTER_DAYS) * 100),
  );

  return {
    elapsedDays: clampedElapsed,
    remainingDays,
    totalDays: RETEST_AFTER_DAYS,
    progressPercent,
    isDue: remainingDays === 0,
    cycleStartDate,
  };
}

/** Check whether two UserInputs represent the same plan configuration. */
export function inputsMatch(a: UserInput, b: UserInput): boolean {
  if (a.weeklyHours !== b.weeklyHours) return false;
  if (Boolean(a.doubleThreshold) !== Boolean(b.doubleThreshold)) return false;
  if (Boolean(a.xSession) !== Boolean(b.xSession)) return false;
  if ((a.paceModel ?? 'nsm') !== (b.paceModel ?? 'nsm')) return false;
  if ((a.marathonDate ?? '') !== (b.marathonDate ?? '')) return false;

  try {
    const a5k = Math.round(resolve5KSeconds(a));
    const b5k = Math.round(resolve5KSeconds(b));
    return a5k === b5k;
  } catch {
    return (
      (a.inputMode ?? '') === (b.inputMode ?? '') &&
      (a.thresholdPace ?? '') === (b.thresholdPace ?? '') &&
      (a.thresholdPaceUnit ?? '') === (b.thresholdPaceUnit ?? '') &&
      (a.raceDistance ?? '') === (b.raceDistance ?? '') &&
      (a.raceTime ?? '') === (b.raceTime ?? '') &&
      (a.time5K ?? '') === (b.time5K ?? '') &&
      (a.time10K ?? '') === (b.time10K ?? '')
    );
  }
}

/**
 * Merge shareable display/schedule parameters from a matching URL into an
 * existing SavedPlan while preserving `createdAt`, `workoutLog`, and `retestHistory`.
 */
export function mergeMatchingUrlPlan(
  existing: SavedPlan,
  fromUrl: UserInput,
): { plan: SavedPlan; changed: boolean } {
  const nextMarathonWeeks = fromUrl.marathonDate
    ? (fromUrl.marathonWeeks ?? existing.input.marathonWeeks)
    : undefined;
  const nextMarathonWorkoutMode = fromUrl.marathonDate
    ? fromUrl.marathonWorkoutMode
    : undefined;

  const nextPlan: SavedPlan = {
    ...existing,
    input: {
      ...existing.input,
      unit: fromUrl.unit,
      runDays: fromUrl.runDays,
      longRunDay: fromUrl.longRunDay,
      weekStart: fromUrl.weekStart,
      dayOrder: fromUrl.dayOrder,
      subTMode: fromUrl.subTMode,
      workoutSettings: fromUrl.workoutSettings,
      sessionOverrides: fromUrl.sessionOverrides,
      datedOverrides: fromUrl.datedOverrides,
      ...(nextMarathonWeeks !== undefined
        ? { marathonWeeks: nextMarathonWeeks }
        : { marathonWeeks: undefined }),
      marathonWorkoutMode: nextMarathonWorkoutMode,
    },
  };

  const changed =
    fromUrl.unit !== existing.input.unit ||
    fromUrl.runDays !== existing.input.runDays ||
    fromUrl.longRunDay !== existing.input.longRunDay ||
    fromUrl.weekStart !== existing.input.weekStart ||
    fromUrl.subTMode !== existing.input.subTMode ||
    nextMarathonWeeks !== existing.input.marathonWeeks ||
    nextMarathonWorkoutMode !== existing.input.marathonWorkoutMode ||
    JSON.stringify(fromUrl.dayOrder) !==
      JSON.stringify(existing.input.dayOrder) ||
    JSON.stringify(fromUrl.workoutSettings) !==
      JSON.stringify(existing.input.workoutSettings) ||
    JSON.stringify(fromUrl.sessionOverrides) !==
      JSON.stringify(existing.input.sessionOverrides) ||
    JSON.stringify(fromUrl.datedOverrides) !==
      JSON.stringify(existing.input.datedOverrides);

  return { plan: nextPlan, changed };
}

/**
 * Merge an inline plan edit (`#49`) with the existing SavedPlan so `createdAt`,
 * `workoutLog`, `retestHistory`, and custom schedule settings survive edits.
 */
export function mergePlanEdit(
  existing: SavedPlan,
  edited: SavedPlan,
): SavedPlan {
  const {
    runDays,
    longRunDay,
    weekStart,
    dayOrder,
    subTMode,
    workoutSettings,
    sessionOverrides,
    datedOverrides,
  } = existing.input;
  const nextBase = applySubTModeToWeeklyPlan(
    buildAdaptedWeeklyPlan(edited.input.weeklyHours, {
      doubleThreshold: edited.input.doubleThreshold,
      xSession: edited.input.xSession,
      runDays,
      longRunDay,
      dayOrder,
    }),
    edited.paces,
    subTMode,
  );
  const prunedOverrides = pruneSessionOverrides(nextBase, sessionOverrides);
  const nextRecurring = applySessionOverrides(
    nextBase,
    prunedOverrides,
    edited.paces,
  );
  const prunedDatedOverrides = pruneDatedSessionOverrides(
    nextRecurring,
    datedOverrides,
  );
  return {
    ...edited,
    createdAt: existing.createdAt,
    workoutLog: existing.workoutLog,
    retestHistory: existing.retestHistory,
    input: {
      ...edited.input,
      workoutSettings,
      runDays,
      longRunDay,
      weekStart,
      dayOrder,
      subTMode,
      sessionOverrides: prunedOverrides,
      datedOverrides: prunedDatedOverrides,
      marathonWorkoutMode: edited.input.marathonDate
        ? existing.input.marathonWorkoutMode
        : undefined,
    },
  };
}

export type RetestSubmission =
  | {
      inputMode?: 'race';
      raceDistance: RaceDistance;
      raceTime: string;
      customDistance?: number;
      customDistanceUnit?: Unit;
    }
  | {
      inputMode: 'threshold';
      thresholdPace: string;
      thresholdPaceUnit?: Unit;
    };

/**
 * Apply a new retest result (race result or lactate threshold pace) to an existing SavedPlan:
 * - Reuses `createPlan` (and `resolve5KSeconds`) so pace math matches the calculator.
 * - Preserves `createdAt`, `workoutLog`, schedule settings, and threshold mode when submitting a threshold retest.
 * - Seeds `retestHistory` with the prior plan as baseline if empty, then prepends the new entry.
 */
export function applyRetest(
  plan: SavedPlan,
  submission: RetestSubmission,
  now: Date = new Date(),
): SavedPlan {
  const sharedInput = {
    weeklyHours: plan.input.weeklyHours,
    ...(plan.input.doubleThreshold !== undefined
      ? { doubleThreshold: plan.input.doubleThreshold }
      : {}),
    ...(plan.input.xSession !== undefined
      ? { xSession: plan.input.xSession }
      : {}),
    ...(plan.input.paceModel !== undefined
      ? { paceModel: plan.input.paceModel }
      : {}),
    unit: plan.input.unit,
    marathonDate: plan.input.marathonDate,
    ...(plan.input.marathonWeeks !== undefined
      ? { marathonWeeks: plan.input.marathonWeeks }
      : {}),
    ...(plan.input.marathonDate && plan.input.marathonWorkoutMode !== undefined
      ? { marathonWorkoutMode: plan.input.marathonWorkoutMode }
      : {}),
    ...(plan.input.runDays !== undefined
      ? { runDays: plan.input.runDays }
      : {}),
    ...(plan.input.longRunDay !== undefined
      ? { longRunDay: plan.input.longRunDay }
      : {}),
    ...(plan.input.weekStart !== undefined
      ? { weekStart: plan.input.weekStart }
      : {}),
    ...(plan.input.dayOrder !== undefined
      ? { dayOrder: [...plan.input.dayOrder] }
      : {}),
    ...(plan.input.subTMode !== undefined
      ? { subTMode: plan.input.subTMode }
      : {}),
    ...(plan.input.workoutSettings !== undefined
      ? { workoutSettings: plan.input.workoutSettings }
      : {}),
    ...(plan.input.sessionOverrides !== undefined
      ? { sessionOverrides: plan.input.sessionOverrides }
      : {}),
    ...(plan.input.datedOverrides !== undefined
      ? { datedOverrides: plan.input.datedOverrides }
      : {}),
  };

  const nextInput: UserInput =
    submission.inputMode === 'threshold'
      ? {
          ...sharedInput,
          inputMode: 'threshold',
          thresholdPace: submission.thresholdPace.trim(),
          thresholdPaceUnit:
            submission.thresholdPaceUnit ??
            plan.input.thresholdPaceUnit ??
            plan.input.unit,
        }
      : {
          ...sharedInput,
          inputMode: 'race',
          raceDistance: submission.raceDistance,
          raceTime: submission.raceTime.trim(),
          ...(submission.raceDistance === 'custom'
            ? {
                customDistance: submission.customDistance,
                customDistanceUnit:
                  submission.customDistanceUnit ?? plan.input.unit,
              }
            : {}),
        };

  const recalculated = createPlan(nextInput);
  if (
    recalculated.paces.fiveKSeconds < MIN_5K_SECONDS ||
    recalculated.paces.fiveKSeconds > MAX_5K_SECONDS
  ) {
    throw new Error('Retest time is out of supported range.');
  }

  const nowIso = now.toISOString();
  const priorHistory = getRetestHistoryEntries(plan);
  const newEntry: RetestEntry =
    submission.inputMode === 'threshold'
      ? {
          date: nowIso,
          inputMode: 'threshold',
          thresholdPace: submission.thresholdPace.trim(),
          thresholdPaceUnit: nextInput.thresholdPaceUnit,
          fiveKSeconds: recalculated.paces.fiveKSeconds,
          paces: recalculated.paces,
        }
      : {
          date: nowIso,
          inputMode: 'race',
          raceDistance: submission.raceDistance,
          raceTime: submission.raceTime.trim(),
          fiveKSeconds: recalculated.paces.fiveKSeconds,
          paces: recalculated.paces,
        };

  return {
    input: nextInput,
    paces: recalculated.paces,
    createdAt: plan.createdAt,
    updatedAt: nowIso,
    workoutLog: plan.workoutLog,
    retestHistory: [newEntry, ...priorHistory],
  };
}

/** Format a signed delta in seconds as "−0:32", "+0:15", or "0:00". */
export function formatSignedSecondsDelta(deltaSeconds: number): string {
  const rounded = Math.round(deltaSeconds);
  if (rounded === 0) return '0:00';
  const sign = rounded < 0 ? '−' : '+';
  const abs = Math.abs(rounded);
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  return `${sign}${mins}:${String(secs).padStart(2, '0')}`;
}

/** Compute signed 5K and 10-min Sub-T pace deltas against a previous RetestEntry. */
export function getRetestDelta(
  current: RetestEntry,
  previous: RetestEntry | undefined,
  unit: Unit,
): RetestDelta | null {
  if (!previous) return null;
  const factor = unit === 'mile' ? KM_PER_MILE : 1;
  const fiveKDeltaSec = Math.round(
    current.fiveKSeconds - previous.fiveKSeconds,
  );
  const subT10DeltaSec = Math.round(
    Math.round(current.paces.rep10min * factor) -
      Math.round(previous.paces.rep10min * factor),
  );
  return {
    fiveKDeltaSec,
    subT10DeltaSec,
    improved: fiveKDeltaSec < 0,
  };
}

/** Create a versioned JSON backup object ready for export. */
export function createBackupPayload(
  plan: SavedPlan,
  now: Date = new Date(),
): TrainingBackup {
  return {
    version: 1,
    exportedAt: now.toISOString(),
    plan,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.trim().length < 10) return false;
  return !Number.isNaN(Date.parse(value));
}

function isValidNumberInRange(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

function validatePaces(raw: unknown): TrainingPaces | null {
  if (!isPlainObject(raw)) return null;
  if (!isValidNumberInRange(raw.fiveKSeconds, MIN_5K_SECONDS, MAX_5K_SECONDS)) {
    return null;
  }
  const fields = [
    'rep3min',
    'rep6min',
    'rep10min',
    'easy',
    'marathonPace',
  ] as const;
  for (const field of fields) {
    if (
      !isValidNumberInRange(
        raw[field],
        MIN_PACE_SEC_PER_KM,
        MAX_PACE_SEC_PER_KM,
      )
    ) {
      return null;
    }
  }
  if (
    raw.model !== undefined &&
    raw.model !== 'nsm' &&
    raw.model !== 'bakken'
  ) {
    return null;
  }
  return {
    ...(raw.model !== undefined ? { model: raw.model as PaceModel } : {}),
    fiveKSeconds: raw.fiveKSeconds,
    rep3min: raw.rep3min as number,
    rep6min: raw.rep6min as number,
    rep10min: raw.rep10min as number,
    easy: raw.easy as number,
    marathonPace: raw.marathonPace as number,
  };
}

function validateDayIndexArray(raw: unknown): number[] | null {
  if (!Array.isArray(raw)) return null;
  const set = new Set<number>();
  for (const item of raw) {
    if (
      typeof item !== 'number' ||
      !Number.isInteger(item) ||
      item < 0 ||
      item > 6
    ) {
      return null;
    }
    set.add(item);
  }
  return [...set].sort((a, b) => a - b);
}

function validateWorkoutLog(raw: unknown): WorkoutLog | null {
  if (!isPlainObject(raw)) return null;
  const weeks: Record<string, number[]> = {};
  const marathonWeeks: Record<string, number[]> = {};

  if (raw.weeks !== undefined) {
    if (!isPlainObject(raw.weeks)) return null;
    for (const [k, v] of Object.entries(raw.weeks)) {
      if (!ISO_WEEK_RE.test(k) || !getIsoWeekDateRange(k)) return null;
      const days = validateDayIndexArray(v);
      if (!days) return null;
      if (days.length > 0) weeks[k] = days;
    }
  }

  if (raw.marathonWeeks !== undefined) {
    if (!isPlainObject(raw.marathonWeeks)) return null;
    for (const [k, v] of Object.entries(raw.marathonWeeks)) {
      if (!MARATHON_WEEK_RE.test(k)) return null;
      const days = validateDayIndexArray(v);
      if (!days) return null;
      if (days.length > 0) marathonWeeks[k] = days;
    }
  }

  return { weeks, marathonWeeks };
}

type RetestEntryValidationResult =
  { ok: true; entry: RetestEntry } | { ok: false; errorCode: BackupErrorCode };

function validateRetestEntry(item: unknown): RetestEntryValidationResult {
  if (!isPlainObject(item)) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (!isValidTimestamp(item.date)) {
    return { ok: false, errorCode: 'invalid_timestamp' };
  }
  if (
    !isValidNumberInRange(item.fiveKSeconds, MIN_5K_SECONDS, MAX_5K_SECONDS)
  ) {
    return { ok: false, errorCode: 'invalid_range' };
  }
  const entryPaces = validatePaces(item.paces);
  if (!entryPaces) {
    return { ok: false, errorCode: 'invalid_range' };
  }
  if (
    item.inputMode !== undefined &&
    item.inputMode !== 'race' &&
    item.inputMode !== 'threshold'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    item.raceDistance !== undefined &&
    (typeof item.raceDistance !== 'string' ||
      !VALID_RACE_DISTANCES.has(item.raceDistance))
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (item.raceTime !== undefined && typeof item.raceTime !== 'string') {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    item.thresholdPace !== undefined &&
    typeof item.thresholdPace !== 'string'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    item.thresholdPaceUnit !== undefined &&
    item.thresholdPaceUnit !== 'km' &&
    item.thresholdPaceUnit !== 'mile'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }

  return {
    ok: true,
    entry: {
      date: item.date,
      ...(item.inputMode !== undefined
        ? { inputMode: item.inputMode as FitnessInputMode }
        : {}),
      ...(item.raceDistance
        ? { raceDistance: item.raceDistance as RaceDistance }
        : {}),
      ...(item.raceTime ? { raceTime: item.raceTime } : {}),
      ...(item.thresholdPace ? { thresholdPace: item.thresholdPace } : {}),
      ...(item.thresholdPaceUnit !== undefined
        ? { thresholdPaceUnit: item.thresholdPaceUnit as Unit }
        : {}),
      fiveKSeconds: item.fiveKSeconds,
      paces: entryPaces,
    },
  };
}

/** Runtime validator for SavedPlan.workoutLog in localStorage. */
export function isValidWorkoutLog(value: unknown): value is WorkoutLog {
  if (!isPlainObject(value)) return false;
  if (!isPlainObject(value.weeks) || !isPlainObject(value.marathonWeeks)) {
    return false;
  }
  return validateWorkoutLog(value) !== null;
}

/** Runtime validator for SavedPlan.retestHistory in localStorage. */
export function isValidRetestHistory(value: unknown): value is RetestEntry[] {
  if (!Array.isArray(value)) return false;
  return value.every((item) => validateRetestEntry(item).ok);
}

/**
 * Parse and strictly validate an imported JSON backup string before overwriting local state.
 * Accepts either a `{ version: 1, exportedAt, plan }` wrapper or a raw `SavedPlan`.
 */
export function parseAndValidateBackup(
  rawJson: string,
): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, errorCode: 'invalid_json' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, errorCode: 'invalid_schema' };
  }

  let candidate: unknown;
  if ('plan' in parsed) {
    if (parsed.version !== 1) {
      return { ok: false, errorCode: 'invalid_schema' };
    }
    if (
      parsed.exportedAt !== undefined &&
      !isValidTimestamp(parsed.exportedAt)
    ) {
      return { ok: false, errorCode: 'invalid_timestamp' };
    }
    candidate = parsed.plan;
  } else {
    candidate = parsed;
  }

  if (!isPlainObject(candidate)) {
    return { ok: false, errorCode: 'invalid_schema' };
  }

  if (
    !isValidTimestamp(candidate.createdAt) ||
    !isValidTimestamp(candidate.updatedAt)
  ) {
    return { ok: false, errorCode: 'invalid_timestamp' };
  }

  const rawInput = candidate.input;
  if (!isPlainObject(rawInput)) {
    return { ok: false, errorCode: 'invalid_schema' };
  }

  if (rawInput.unit !== 'km' && rawInput.unit !== 'mile') {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (!isValidNumberInRange(rawInput.weeklyHours, 1, 30)) {
    return { ok: false, errorCode: 'invalid_range' };
  }
  if (
    rawInput.raceDistance !== undefined &&
    (typeof rawInput.raceDistance !== 'string' ||
      !VALID_RACE_DISTANCES.has(rawInput.raceDistance))
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.raceTime !== undefined &&
    typeof rawInput.raceTime !== 'string'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (rawInput.time5K !== undefined && typeof rawInput.time5K !== 'string') {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (rawInput.time10K !== undefined && typeof rawInput.time10K !== 'string') {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.customDistance !== undefined &&
    !isValidNumberInRange(
      rawInput.customDistance,
      MIN_CUSTOM_DISTANCE_METERS / 1609.344,
      500,
    )
  ) {
    return { ok: false, errorCode: 'invalid_range' };
  }
  if (
    rawInput.customDistanceUnit !== undefined &&
    rawInput.customDistanceUnit !== 'km' &&
    rawInput.customDistanceUnit !== 'mile'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.marathonDate !== undefined &&
    (typeof rawInput.marathonDate !== 'string' ||
      !ISO_DATE_RE.test(rawInput.marathonDate) ||
      Number.isNaN(Date.parse(rawInput.marathonDate)))
  ) {
    return { ok: false, errorCode: 'invalid_timestamp' };
  }
  if (
    rawInput.marathonWeeks !== undefined &&
    (!rawInput.marathonDate || !isBuildLength(rawInput.marathonWeeks))
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.marathonWorkoutMode !== undefined &&
    (rawInput.marathonWorkoutMode !== 'time' || !rawInput.marathonDate)
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.runDays !== undefined &&
    !VALID_RUN_DAYS.some((days) => days === rawInput.runDays)
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.longRunDay !== undefined &&
    rawInput.longRunDay !== 'saturday' &&
    rawInput.longRunDay !== 'sunday'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.weekStart !== undefined &&
    rawInput.weekStart !== 'monday' &&
    rawInput.weekStart !== 'sunday'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (rawInput.dayOrder !== undefined && !isValidDayOrder(rawInput.dayOrder)) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.subTMode !== undefined &&
    rawInput.subTMode !== 'time' &&
    rawInput.subTMode !== 'distance'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.inputMode !== undefined &&
    rawInput.inputMode !== 'race' &&
    rawInput.inputMode !== 'threshold'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.thresholdPace !== undefined &&
    typeof rawInput.thresholdPace !== 'string'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.thresholdPaceUnit !== undefined &&
    rawInput.thresholdPaceUnit !== 'km' &&
    rawInput.thresholdPaceUnit !== 'mile'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.doubleThreshold !== undefined &&
    typeof rawInput.doubleThreshold !== 'boolean'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.xSession !== undefined &&
    typeof rawInput.xSession !== 'boolean'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.paceModel !== undefined &&
    rawInput.paceModel !== 'nsm' &&
    rawInput.paceModel !== 'bakken'
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.sessionOverrides !== undefined &&
    !isValidSessionOverrides(rawInput.sessionOverrides)
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  if (
    rawInput.datedOverrides !== undefined &&
    !isValidDatedSessionOverrides(rawInput.datedOverrides)
  ) {
    return { ok: false, errorCode: 'invalid_schema' };
  }
  let workoutSettings: WorkoutSettings | undefined;
  if (rawInput.workoutSettings !== undefined) {
    if (!isPlainObject(rawInput.workoutSettings)) {
      return { ok: false, errorCode: 'invalid_schema' };
    }
    const { warmup, cooldown } = rawInput.workoutSettings;
    if (
      (warmup !== undefined && !validStep(warmup)) ||
      (cooldown !== undefined && !validStep(cooldown))
    ) {
      return { ok: false, errorCode: 'invalid_schema' };
    }
    if (warmup || cooldown) {
      workoutSettings = {
        ...(warmup ? { warmup } : {}),
        ...(cooldown ? { cooldown } : {}),
      };
    }
  }

  const paces = validatePaces(candidate.paces);
  if (!paces) {
    return { ok: false, errorCode: 'invalid_range' };
  }

  let workoutLog: WorkoutLog | undefined;
  if (candidate.workoutLog !== undefined) {
    const validated = validateWorkoutLog(candidate.workoutLog);
    if (!validated) {
      return { ok: false, errorCode: 'invalid_schema' };
    }
    workoutLog = validated;
  }

  let retestHistory: RetestEntry[] | undefined;
  if (candidate.retestHistory !== undefined) {
    if (!Array.isArray(candidate.retestHistory)) {
      return { ok: false, errorCode: 'invalid_schema' };
    }
    const entries: RetestEntry[] = [];
    for (const item of candidate.retestHistory) {
      const validated = validateRetestEntry(item);
      if (!validated.ok) {
        return { ok: false, errorCode: validated.errorCode };
      }
      entries.push(validated.entry);
    }
    retestHistory = entries;
  }

  const sanitizedInput: UserInput = {
    weeklyHours: rawInput.weeklyHours,
    unit: rawInput.unit,
    ...(rawInput.raceDistance
      ? { raceDistance: rawInput.raceDistance as RaceDistance }
      : {}),
    ...(rawInput.raceTime ? { raceTime: rawInput.raceTime } : {}),
    ...(rawInput.customDistance !== undefined
      ? { customDistance: rawInput.customDistance }
      : {}),
    ...(rawInput.customDistanceUnit
      ? { customDistanceUnit: rawInput.customDistanceUnit }
      : {}),
    ...(rawInput.time5K ? { time5K: rawInput.time5K } : {}),
    ...(rawInput.time10K ? { time10K: rawInput.time10K } : {}),
    ...(rawInput.marathonDate ? { marathonDate: rawInput.marathonDate } : {}),
    ...(rawInput.marathonWeeks !== undefined
      ? { marathonWeeks: rawInput.marathonWeeks as number }
      : {}),
    ...(rawInput.marathonWorkoutMode === 'time'
      ? { marathonWorkoutMode: 'time' as const }
      : {}),
    ...(rawInput.runDays !== undefined
      ? { runDays: rawInput.runDays as RunDays }
      : {}),
    ...(rawInput.longRunDay !== undefined
      ? { longRunDay: rawInput.longRunDay as LongRunDay }
      : {}),
    ...(rawInput.weekStart !== undefined
      ? { weekStart: rawInput.weekStart as WeekStart }
      : {}),
    ...(rawInput.dayOrder !== undefined
      ? { dayOrder: [...(rawInput.dayOrder as number[])] }
      : {}),
    ...(rawInput.subTMode !== undefined
      ? { subTMode: rawInput.subTMode as SubTMode }
      : {}),
    ...(rawInput.inputMode !== undefined
      ? { inputMode: rawInput.inputMode as FitnessInputMode }
      : {}),
    ...(rawInput.thresholdPace
      ? { thresholdPace: rawInput.thresholdPace }
      : {}),
    ...(rawInput.thresholdPaceUnit !== undefined
      ? { thresholdPaceUnit: rawInput.thresholdPaceUnit as Unit }
      : {}),
    ...(rawInput.doubleThreshold !== undefined
      ? { doubleThreshold: rawInput.doubleThreshold }
      : {}),
    ...(rawInput.xSession !== undefined ? { xSession: rawInput.xSession } : {}),
    ...(rawInput.paceModel !== undefined
      ? { paceModel: rawInput.paceModel as PaceModel }
      : {}),
    ...(rawInput.sessionOverrides !== undefined
      ? { sessionOverrides: rawInput.sessionOverrides as SessionOverrides }
      : {}),
    ...(rawInput.datedOverrides !== undefined
      ? { datedOverrides: rawInput.datedOverrides as DatedSessionOverrides }
      : {}),
    ...(workoutSettings ? { workoutSettings } : {}),
  };

  return {
    ok: true,
    plan: {
      input: sanitizedInput,
      paces,
      createdAt: candidate.createdAt,
      updatedAt: candidate.updatedAt,
      ...(workoutLog ? { workoutLog } : {}),
      ...(retestHistory ? { retestHistory } : {}),
    },
  };
}
