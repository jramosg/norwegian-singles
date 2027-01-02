/**
 * NSM Hours-Based Weekly Training Plans
 * Source: "NSM: Subthreshold Running Kept Simple" by James Copeland, Tables 2.5–3.1
 *
 * The NSM method uses repeatable weekly structures scaled by total training hours.
 * Sub-T sessions are always Tue / Thu / Sat. Easy runs fill the remaining days.
 * The plan repeats every week — progression comes from moving to the next hours tier.
 */

import type {
  LongRunDay,
  RunDays,
  SubTMode,
  SubTPaceColumn,
  TrainingPaces,
  WeekStart,
  WorkoutOverride,
  WorkoutOverrides,
} from '../types';

export type { LongRunDay, RunDays, SubTMode, WeekStart };

export type DayOfWeek =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export type SessionKind = 'rest' | 'easy' | 'subT';

export interface EasySession {
  xSession?: boolean;
  xSessionReps?: number;
  kind: 'easy';
  durationMin: number;
}

export interface RestSession {
  kind: 'rest';
}

/** Two easy runs in one day (morning + afternoon) */
export interface DoubleDaySession {
  kind: 'double';
  morning: EasySession;
  afternoon: EasySession;
}

export interface SubTSession {
  kind: 'subT';
  reps: number;
  /** Duration per rep in minutes */
  repDurationMin: number;
  /** Distance per rep in meters when distance-based Sub-T mode is active */
  repDistanceM?: number;
  /** Total session duration including warm-up and cool-down */
  totalDurationMin: number;
  /** Pace column to use from the NSA table */
  paceColumn: 'rep3min' | 'rep6min' | 'rep10min';
  /** Recovery between reps in seconds (minimum) */
  recoverySeconds: number;
  /** Recovery max (when a range applies, e.g. 60–90s) */
  recoverySecondsMax?: number;
  /** Optional explicit warm-up duration in minutes (used by customized sessions) */
  warmupMin?: number;
  /** Optional explicit cool-down duration in minutes (used by customized sessions) */
  cooldownMin?: number;
  /** Note for reduced-intensity gateway plans */
  intensityNote?: string;
}

interface DoubleThreshold {
  kind: 'doubleSubT';
  morning: SubTSession;
  afternoon: SubTSession;
}

export type DaySession =
  DoubleThreshold | EasySession | RestSession | SubTSession | DoubleDaySession;

export function splitThresholdDay(day: DaySession): Array<{
  session: Exclude<DaySession, DoubleThreshold>;
  part?: 'morning' | 'afternoon';
}> {
  return day.kind === 'doubleSubT'
    ? [
        { session: day.morning, part: 'morning' },
        { session: day.afternoon, part: 'afternoon' },
      ]
    : [{ session: day }];
}

export const MAX_SINGLES_HOURS = 10;
// Six weekday easy runs of up to 80 min plus 215 min of workouts and 145 min at weekends.
export const MAX_DOUBLE_HOURS = (6 * 80 + 215 + 145) / 60;

/**
 * Scale Bakken's progressive 45/15 X-session reps to weekly volume (9-14 h):
 * 18 reps at 9 h (middle model 15-18) up to 30 reps at 14 h (full double
 * threshold 25-30), keeping weekly high-intensity work strictly under 30 min.
 */
export function xSessionRepsForHours(weeklyHours: number): number {
  const clamped = Math.min(MAX_DOUBLE_HOURS, Math.max(9, weeklyHours));
  return Math.min(30, Math.max(15, Math.round(18 + ((clamped - 9) / 5) * 12)));
}

export interface WeeklyPlan {
  advancedDoubles?: boolean;
  xBlocked?: boolean;
  extraEasyMinutes?: number;
  /** Label shown to user */
  label: string;
  /** Total weekly hours (approximate) */
  hours: number;
  /** Sessions indexed by day (0=Monday … 6=Sunday) */
  days: [
    DaySession, // Monday
    DaySession, // Tuesday
    DaySession, // Wednesday
    DaySession, // Thursday
    DaySession, // Friday
    DaySession, // Saturday
    DaySession, // Sunday
  ];
}

/** Available hours tiers in ascending order */
export const PLAN_HOURS = [4.5, 5.5, 6, 6.5, 7, 7.5, 8, 9] as const;
export type PlanHours = (typeof PLAN_HOURS)[number];

/**
 * All weekly plans from the book (Tables 2.5–3.1).
 */
export const WEEKLY_PLANS: Record<PlanHours, WeeklyPlan> = {
  4.5: {
    label: '4–4.5 h/week',
    hours: 4.5,
    days: [
      { kind: 'rest' },
      {
        kind: 'subT',
        reps: 2,
        repDurationMin: 10,
        totalDurationMin: 40,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
        recoverySecondsMax: 120,
        intensityNote: '~95% of marathon pace (gateway intensity)',
      },
      { kind: 'easy', durationMin: 35 },
      {
        kind: 'subT',
        reps: 4,
        repDurationMin: 5,
        totalDurationMin: 40,
        paceColumn: 'rep6min',
        recoverySeconds: 60,
        recoverySecondsMax: 90,
      },
      { kind: 'easy', durationMin: 35 },
      {
        kind: 'subT',
        reps: 7,
        repDurationMin: 3,
        totalDurationMin: 40,
        paceColumn: 'rep3min',
        recoverySeconds: 60,
      },
      { kind: 'easy', durationMin: 60 },
    ],
  },

  5.5: {
    label: '5–5.5 h/week',
    hours: 5.5,
    days: [
      { kind: 'easy', durationMin: 40 },
      {
        kind: 'subT',
        reps: 3,
        repDurationMin: 10,
        totalDurationMin: 50,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
        recoverySecondsMax: 120,
      },
      { kind: 'easy', durationMin: 40 },
      {
        kind: 'subT',
        reps: 5,
        repDurationMin: 5,
        totalDurationMin: 45,
        paceColumn: 'rep6min',
        recoverySeconds: 60,
        recoverySecondsMax: 90,
      },
      { kind: 'easy', durationMin: 40 },
      {
        kind: 'subT',
        reps: 8,
        repDurationMin: 3,
        totalDurationMin: 50,
        paceColumn: 'rep3min',
        recoverySeconds: 60,
      },
      { kind: 'easy', durationMin: 70 },
    ],
  },

  6: {
    label: '6 h/week',
    hours: 6,
    days: [
      { kind: 'easy', durationMin: 45 },
      {
        kind: 'subT',
        reps: 3,
        repDurationMin: 10,
        totalDurationMin: 50,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
        recoverySecondsMax: 120,
      },
      { kind: 'easy', durationMin: 45 },
      {
        kind: 'subT',
        reps: 5,
        repDurationMin: 6,
        totalDurationMin: 50,
        paceColumn: 'rep6min',
        recoverySeconds: 60,
        recoverySecondsMax: 90,
      },
      { kind: 'easy', durationMin: 40 },
      {
        kind: 'subT',
        reps: 9,
        repDurationMin: 3,
        totalDurationMin: 55,
        paceColumn: 'rep3min',
        recoverySeconds: 60,
      },
      { kind: 'easy', durationMin: 75 },
    ],
  },

  6.5: {
    label: '6.5 h/week',
    hours: 6.5,
    days: [
      { kind: 'easy', durationMin: 50 },
      {
        kind: 'subT',
        reps: 3,
        repDurationMin: 10,
        totalDurationMin: 55,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
        recoverySecondsMax: 120,
      },
      { kind: 'easy', durationMin: 45 },
      {
        kind: 'subT',
        reps: 5,
        repDurationMin: 6,
        totalDurationMin: 55,
        paceColumn: 'rep6min',
        recoverySeconds: 60,
        recoverySecondsMax: 90,
      },
      { kind: 'easy', durationMin: 45 },
      {
        kind: 'subT',
        reps: 10,
        repDurationMin: 3,
        totalDurationMin: 60,
        paceColumn: 'rep3min',
        recoverySeconds: 60,
      },
      { kind: 'easy', durationMin: 80 },
    ],
  },

  7: {
    label: '7 h/week',
    hours: 7,
    days: [
      { kind: 'easy', durationMin: 55 },
      {
        kind: 'subT',
        reps: 3,
        repDurationMin: 10,
        totalDurationMin: 60,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
        recoverySecondsMax: 120,
      },
      { kind: 'easy', durationMin: 55 },
      {
        kind: 'subT',
        reps: 5,
        repDurationMin: 6,
        totalDurationMin: 55,
        paceColumn: 'rep6min',
        recoverySeconds: 60,
        recoverySecondsMax: 90,
      },
      { kind: 'easy', durationMin: 50 },
      {
        kind: 'subT',
        reps: 10,
        repDurationMin: 3,
        totalDurationMin: 60,
        paceColumn: 'rep3min',
        recoverySeconds: 60,
      },
      { kind: 'easy', durationMin: 85 },
    ],
  },

  7.5: {
    label: '7.5 h/week',
    hours: 7.5,
    days: [
      { kind: 'easy', durationMin: 60 },
      {
        kind: 'subT',
        reps: 3,
        repDurationMin: 12,
        totalDurationMin: 65,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
        recoverySecondsMax: 120,
      },
      { kind: 'easy', durationMin: 60 },
      {
        kind: 'subT',
        reps: 5,
        repDurationMin: 6,
        totalDurationMin: 55,
        paceColumn: 'rep6min',
        recoverySeconds: 60,
        recoverySecondsMax: 90,
      },
      { kind: 'easy', durationMin: 55 },
      {
        kind: 'subT',
        reps: 10,
        repDurationMin: 3,
        totalDurationMin: 60,
        paceColumn: 'rep3min',
        recoverySeconds: 60,
      },
      { kind: 'easy', durationMin: 95 },
    ],
  },

  8: {
    label: '8 h/week',
    hours: 8,
    days: [
      { kind: 'easy', durationMin: 60 },
      {
        kind: 'subT',
        reps: 4,
        repDurationMin: 10,
        totalDurationMin: 70,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
        recoverySecondsMax: 120,
      },
      { kind: 'easy', durationMin: 60 },
      {
        kind: 'subT',
        reps: 6,
        repDurationMin: 6,
        totalDurationMin: 65,
        paceColumn: 'rep6min',
        recoverySeconds: 60,
        recoverySecondsMax: 90,
      },
      { kind: 'easy', durationMin: 60 },
      {
        kind: 'subT',
        reps: 10,
        repDurationMin: 3,
        totalDurationMin: 60,
        paceColumn: 'rep3min',
        recoverySeconds: 60,
      },
      { kind: 'easy', durationMin: 105 },
    ],
  },

  9: {
    label: '9 h/week',
    hours: 9,
    days: [
      { kind: 'easy', durationMin: 60 },
      {
        kind: 'subT',
        reps: 4,
        repDurationMin: 10,
        totalDurationMin: 70,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
        recoverySecondsMax: 120,
      },
      {
        kind: 'double',
        morning: { kind: 'easy', durationMin: 35 },
        afternoon: { kind: 'easy', durationMin: 40 },
      },
      {
        kind: 'subT',
        reps: 6,
        repDurationMin: 6,
        totalDurationMin: 65,
        paceColumn: 'rep6min',
        recoverySeconds: 60,
        recoverySecondsMax: 90,
      },
      {
        kind: 'double',
        morning: { kind: 'easy', durationMin: 35 },
        afternoon: { kind: 'easy', durationMin: 40 },
      },
      {
        kind: 'subT',
        reps: 10,
        repDurationMin: 3,
        totalDurationMin: 60,
        paceColumn: 'rep3min',
        recoverySeconds: 60,
      },
      {
        kind: 'double',
        morning: { kind: 'easy', durationMin: 90 },
        afternoon: { kind: 'easy', durationMin: 35 },
      },
    ],
  },
};

/**
 * Get the weekly plan closest to the requested hours.
 */
export function getPlanByHours(hours: number): WeeklyPlan {
  const tier = PLAN_HOURS.reduce((prev, curr) =>
    Math.abs(curr - hours) < Math.abs(prev - hours) ? curr : prev,
  );
  return WEEKLY_PLANS[tier];
}

/**
 * Return the next tier up (if any) for suggesting progression.
 */
export function getNextPlan(currentHours: PlanHours): WeeklyPlan | null {
  const idx = PLAN_HOURS.indexOf(currentHours);
  if (idx === -1 || idx === PLAN_HOURS.length - 1) return null;
  return WEEKLY_PLANS[PLAN_HOURS[idx + 1]];
}

/** Ordered days array for indexing */
export const DAYS_OF_WEEK: DayOfWeek[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export const DEFAULT_DAY_ORDER: readonly number[] = [0, 1, 2, 3, 4, 5, 6];
export const VALID_RUN_DAYS: readonly RunDays[] = [4, 5, 6, 7];

export interface ScheduleOptions {
  doubleThreshold?: boolean;
  xSession?: boolean;
  runDays?: RunDays;
  longRunDay?: LongRunDay;
  dayOrder?: readonly number[];
  workoutOverrides?: WorkoutOverrides;
}

/** Safe physiological bounds for editable workout fields */
export const WORKOUT_BOUNDS = {
  repsMin: 1,
  repsMax: 20,
  repDurationMin: 1,
  repDurationMax: 30,
  repDistanceMin: 200,
  repDistanceMax: 10000,
  recoveryMin: 15,
  recoveryMax: 300,
  warmupMin: 0,
  warmupMax: 45,
  cooldownMin: 0,
  cooldownMax: 45,
  easyMin: 15,
  easyMax: 180,
} as const;

export const SUB_T_PRESET_DURATION_MIN: Record<SubTPaceColumn, number> = {
  rep3min: 3,
  rep6min: 6,
  rep10min: 10,
};

export const SUB_T_PRESET_DEFAULT_RECOVERY_SEC: Record<SubTPaceColumn, number> =
  {
    rep3min: 60,
    rep6min: 60,
    rep10min: 90,
  };

const VALID_PACE_COLUMNS = new Set<string>(['rep3min', 'rep6min', 'rep10min']);

function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function isIntInRange(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

/** Runtime validator for a single WorkoutOverride object. */
export function isValidWorkoutOverride(
  value: unknown,
): value is WorkoutOverride {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const v = value as Record<string, unknown>;
  if (v.kind === 'rest') {
    return true;
  }
  if (v.kind === 'easy') {
    return isIntInRange(
      v.durationMin,
      WORKOUT_BOUNDS.easyMin,
      WORKOUT_BOUNDS.easyMax,
    );
  }
  if (v.kind === 'double') {
    return (
      isIntInRange(
        v.morningMin,
        WORKOUT_BOUNDS.easyMin,
        WORKOUT_BOUNDS.easyMax,
      ) &&
      isIntInRange(
        v.afternoonMin,
        WORKOUT_BOUNDS.easyMin,
        WORKOUT_BOUNDS.easyMax,
      )
    );
  }
  if (v.kind === 'subT') {
    if (
      typeof v.paceColumn !== 'string' ||
      !VALID_PACE_COLUMNS.has(v.paceColumn)
    ) {
      return false;
    }
    if (
      !isIntInRange(v.reps, WORKOUT_BOUNDS.repsMin, WORKOUT_BOUNDS.repsMax) ||
      !isIntInRange(
        v.repDurationMin,
        WORKOUT_BOUNDS.repDurationMin,
        WORKOUT_BOUNDS.repDurationMax,
      ) ||
      !isIntInRange(
        v.recoverySeconds,
        WORKOUT_BOUNDS.recoveryMin,
        WORKOUT_BOUNDS.recoveryMax,
      ) ||
      !isIntInRange(
        v.warmupMin,
        WORKOUT_BOUNDS.warmupMin,
        WORKOUT_BOUNDS.warmupMax,
      ) ||
      !isIntInRange(
        v.cooldownMin,
        WORKOUT_BOUNDS.cooldownMin,
        WORKOUT_BOUNDS.cooldownMax,
      )
    ) {
      return false;
    }
    if (
      v.repDistanceM !== undefined &&
      !isIntInRange(
        v.repDistanceM,
        WORKOUT_BOUNDS.repDistanceMin,
        WORKOUT_BOUNDS.repDistanceMax,
      )
    ) {
      return false;
    }
    return true;
  }
  return false;
}

/** Runtime validator for a WorkoutOverrides map (keys '0'..'6'). */
export function isValidWorkoutOverrides(
  value: unknown,
): value is WorkoutOverrides {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (!/^[0-6]$/.test(key)) return false;
    if (entry === undefined) continue;
    if (!isValidWorkoutOverride(entry)) return false;
  }
  return true;
}

/** Clamp a WorkoutOverride to safe physiological bounds. */
export function sanitizeWorkoutOverride(
  override: WorkoutOverride,
): WorkoutOverride {
  if (override.kind === 'rest') {
    return { kind: 'rest' };
  }
  if (override.kind === 'easy') {
    return {
      kind: 'easy',
      durationMin: clampInt(
        override.durationMin,
        WORKOUT_BOUNDS.easyMin,
        WORKOUT_BOUNDS.easyMax,
      ),
    };
  }
  if (override.kind === 'double') {
    return {
      kind: 'double',
      morningMin: clampInt(
        override.morningMin,
        WORKOUT_BOUNDS.easyMin,
        WORKOUT_BOUNDS.easyMax,
      ),
      afternoonMin: clampInt(
        override.afternoonMin,
        WORKOUT_BOUNDS.easyMin,
        WORKOUT_BOUNDS.easyMax,
      ),
    };
  }
  const paceColumn: SubTPaceColumn = VALID_PACE_COLUMNS.has(override.paceColumn)
    ? override.paceColumn
    : 'rep6min';
  return {
    kind: 'subT',
    paceColumn,
    reps: clampInt(
      override.reps,
      WORKOUT_BOUNDS.repsMin,
      WORKOUT_BOUNDS.repsMax,
    ),
    repDurationMin: clampInt(
      override.repDurationMin,
      WORKOUT_BOUNDS.repDurationMin,
      WORKOUT_BOUNDS.repDurationMax,
    ),
    ...(override.repDistanceM !== undefined
      ? {
          repDistanceM: clampInt(
            override.repDistanceM,
            WORKOUT_BOUNDS.repDistanceMin,
            WORKOUT_BOUNDS.repDistanceMax,
          ),
        }
      : {}),
    recoverySeconds: clampInt(
      override.recoverySeconds,
      WORKOUT_BOUNDS.recoveryMin,
      WORKOUT_BOUNDS.recoveryMax,
    ),
    warmupMin: clampInt(
      override.warmupMin,
      WORKOUT_BOUNDS.warmupMin,
      WORKOUT_BOUNDS.warmupMax,
    ),
    cooldownMin: clampInt(
      override.cooldownMin,
      WORKOUT_BOUNDS.cooldownMin,
      WORKOUT_BOUNDS.cooldownMax,
    ),
  };
}

/** True when at least one valid day override is present. */
export function hasWorkoutOverrides(overrides?: WorkoutOverrides): boolean {
  if (!overrides) return false;
  return Object.keys(overrides).some(
    (k) => /^[0-6]$/.test(k) && overrides[k] !== undefined,
  );
}

/** Convert a WorkoutOverride into a concrete DaySession. */
export function workoutOverrideToSession(
  override: WorkoutOverride,
  paces?: TrainingPaces,
): DaySession {
  const safe = sanitizeWorkoutOverride(override);
  if (safe.kind === 'rest') {
    return { kind: 'rest' };
  }
  if (safe.kind === 'easy') {
    return { kind: 'easy', durationMin: safe.durationMin };
  }
  if (safe.kind === 'double') {
    return {
      kind: 'double',
      morning: { kind: 'easy', durationMin: safe.morningMin },
      afternoon: { kind: 'easy', durationMin: safe.afternoonMin },
    };
  }
  const isDistance = safe.repDistanceM !== undefined && safe.repDistanceM > 0;
  const repPace = paces?.[safe.paceColumn];
  const workMin =
    isDistance && repPace && repPace > 0
      ? ((safe.reps * safe.repDistanceM!) / 1000) * (repPace / 60)
      : safe.reps * safe.repDurationMin;
  const recoveryMin = Math.max(0, safe.reps - 1) * (safe.recoverySeconds / 60);
  const totalDurationMin = Math.max(
    1,
    Math.round(safe.warmupMin + workMin + recoveryMin + safe.cooldownMin),
  );
  return {
    kind: 'subT',
    reps: safe.reps,
    repDurationMin: safe.repDurationMin,
    ...(isDistance ? { repDistanceM: safe.repDistanceM } : {}),
    totalDurationMin,
    paceColumn: safe.paceColumn,
    recoverySeconds: safe.recoverySeconds,
    warmupMin: safe.warmupMin,
    cooldownMin: safe.cooldownMin,
  };
}

/**
 * Apply optional per-day workout overrides on top of a WeeklyPlan.
 * Returns the original plan untouched when no valid overrides exist.
 */
export function applyWorkoutOverrides(
  plan: WeeklyPlan,
  overrides?: WorkoutOverrides,
  paces?: TrainingPaces,
): WeeklyPlan {
  if (!overrides || !hasWorkoutOverrides(overrides)) {
    return plan;
  }

  let changed = false;
  const nextDays = [...plan.days] as WeeklyPlan['days'];

  for (let i = 0; i < 7; i++) {
    const entry = overrides[String(i)];
    if (!entry || !isValidWorkoutOverride(entry)) continue;
    nextDays[i] = workoutOverrideToSession(entry, paces);
    changed = true;
  }

  if (!changed) return plan;

  const totalMinutes = nextDays.reduce(
    (sum, day) => sum + getSessionMinutes(day),
    0,
  );
  return {
    ...plan,
    hours: totalMinutes / 60,
    days: nextDays,
  };
}

/**
 * Easy-run durations (in minutes) for 4-day and 5-day NSM adaptations.
 * Both keep Sub-T work strictly in the 20–25% NSM sweet spot with at least
 * one easy or rest day between Sub-T sessions.
 */
const FOUR_DAY_EASY: Record<PlanHours, { mid: number; long: number }> = {
  4.5: { mid: 35, long: 60 },
  5.5: { mid: 50, long: 90 },
  6: { mid: 55, long: 100 },
  6.5: { mid: 55, long: 100 },
  7: { mid: 55, long: 100 },
  7.5: { mid: 60, long: 110 },
  8: { mid: 65, long: 120 },
  9: { mid: 70, long: 125 },
};

const FIVE_DAY_EASY: Record<
  PlanHours,
  { mid: number; easy: number; long: number }
> = {
  4.5: { mid: 30, easy: 30, long: 55 },
  5.5: { mid: 40, easy: 40, long: 70 },
  6: { mid: 45, easy: 45, long: 75 },
  6.5: { mid: 45, easy: 45, long: 80 },
  7: { mid: 45, easy: 45, long: 80 },
  7.5: { mid: 50, easy: 50, long: 90 },
  8: { mid: 55, easy: 55, long: 105 },
  9: { mid: 55, easy: 55, long: 110 },
};

/** Return the number of non-rest running days in a weekly plan (4–7). */
export function getDefaultRunDays(plan: WeeklyPlan): RunDays {
  const count = plan.days.filter((d) => d.kind !== 'rest').length;
  if (count <= 4) return 4;
  if (count === 5) return 5;
  if (count === 6) return 6;
  return 7;
}

/** Check whether a value is a valid 7-day permutation of 0..6. */
export function isValidDayOrder(order: unknown): order is number[] {
  if (!Array.isArray(order) || order.length !== 7) return false;
  const seen = new Set<number>();
  for (const idx of order) {
    if (!Number.isInteger(idx) || idx < 0 || idx > 6 || seen.has(idx)) {
      return false;
    }
    seen.add(idx);
  }
  return seen.size === 7;
}

/** True when dayOrder is omitted or equals the identity [0, 1, 2, 3, 4, 5, 6]. */
export function isDefaultDayOrder(order?: readonly number[]): boolean {
  if (!order) return true;
  if (order.length !== 7) return false;
  return order.every((v, i) => v === i);
}

/**
 * Apply a valid 7-day `dayOrder` permutation to `days` while keeping every
 * index in `pinnedIndices` strictly anchored at its original slot.
 * Uses cycle-skipping so non-pinned items form an exact bijection with no
 * duplicates or dropped sessions.
 */
export function applyDayOrderWithPinned<T>(
  days: readonly T[],
  dayOrder: readonly number[] | undefined,
  pinnedIndices: ReadonlySet<number>,
): T[] {
  if (!dayOrder || !isValidDayOrder(dayOrder) || isDefaultDayOrder(dayOrder)) {
    return [...days];
  }
  if (pinnedIndices.size === 0) {
    return dayOrder.map((sourceIdx) => days[sourceIdx]);
  }
  return days.map((_, targetIdx) => {
    if (pinnedIndices.has(targetIdx)) {
      return days[targetIdx];
    }
    let sourceIdx = dayOrder[targetIdx];
    let guard = 0;
    while (pinnedIndices.has(sourceIdx) && guard < 7) {
      sourceIdx = dayOrder[sourceIdx];
      guard++;
    }
    return days[sourceIdx];
  });
}

/** Total running minutes for a day session. */
export function getSessionMinutes(session: DaySession): number {
  if (session.kind === 'doubleSubT')
    return (
      session.morning.totalDurationMin + session.afternoon.totalDurationMin
    );
  if (session.kind === 'rest') return 0;
  if (session.kind === 'easy') return session.durationMin;
  if (session.kind === 'double') {
    return session.morning.durationMin + session.afternoon.durationMin;
  }
  return session.totalDurationMin;
}

/** Standard distance repeat lengths (meters) for each Sub-T pace column. */
export const SUB_T_REP_DISTANCES_M: Record<SubTSession['paceColumn'], number> =
  {
    rep3min: 1000,
    rep6min: 2000,
    rep10min: 3000,
  };

/** Sub-T quality work minutes for a day session (uses repDistanceM when paces are provided). */
export function getSubTWorkMinutes(
  session: DaySession,
  paces?: TrainingPaces,
): number {
  if (session.kind === 'doubleSubT')
    return (
      getSubTWorkMinutes(session.morning, paces) +
      getSubTWorkMinutes(session.afternoon, paces)
    );
  if (session.kind !== 'subT') return 0;
  if (
    session.repDistanceM !== undefined &&
    session.repDistanceM > 0 &&
    paces &&
    paces[session.paceColumn] > 0
  ) {
    return (
      ((session.reps * session.repDistanceM) / 1000) *
      (paces[session.paceColumn] / 60)
    );
  }
  return session.reps * session.repDurationMin;
}

/** Ratio of Sub-T work minutes to total weekly running minutes (0–1). */
export function getSubTVolumeRatio(
  days: readonly DaySession[],
  paces?: TrainingPaces,
): number {
  let subTWork = 0;
  let totalMin = 0;
  for (const day of days) {
    subTWork += getSubTWorkMinutes(day, paces);
    totalMin += getSessionMinutes(day);
  }
  return totalMin > 0 ? subTWork / totalMin : 0;
}

interface DistanceSessionCandidate {
  reps: number;
  repDistanceM: number;
  workMin: number;
  totalDurationMin: number;
  deviationMin: number;
}

function compareCandidateScores(
  a: readonly number[],
  b: readonly number[],
): number {
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i] - b[i]) > 1e-9) return a[i] - b[i];
  }
  return 0;
}

/**
 * Convert weekly Sub-T sessions between time-based intervals and standard
 * pace-scaled distance repeats (1000m / 2000m / 3000m) while keeping weekly
 * Sub-T quality share inside (or closest to) the 20%–25% NSM target.
 */
export function applySubTModeToWeeklyPlan(
  plan: WeeklyPlan,
  paces: TrainingPaces,
  subTMode: SubTMode = 'time',
): WeeklyPlan {
  if (subTMode !== 'distance') return plan;

  if (plan.days.some((day) => day.kind === 'doubleSubT')) {
    // Round down to 50 m so changing display mode never adds quality time.
    const convert = (run: SubTSession) => ({
      ...run,
      repDistanceM:
        50 * Math.floor((run.repDurationMin * 1200) / paces[run.paceColumn]),
    });
    return {
      ...plan,
      days: plan.days.map((day) =>
        day.kind === 'doubleSubT'
          ? {
              ...day,
              morning: convert(day.morning),
              afternoon: convert(day.afternoon),
            }
          : day,
      ) as WeeklyPlan['days'],
    };
  }
  const subTIndices: number[] = [];
  let nonSubTMinutes = 0;
  plan.days.forEach((day, idx) => {
    if (day.kind === 'subT') subTIndices.push(idx);
    else nonSubTMinutes += getSessionMinutes(day);
  });

  if (subTIndices.length === 0) return plan;

  // Idempotent guard: if sessions are already converted to distance mode, return as-is.
  if (
    subTIndices.every((idx) => {
      const s = plan.days[idx] as SubTSession;
      return s.repDistanceM !== undefined && s.repDistanceM > 0;
    })
  ) {
    return plan;
  }

  // Select distance repeats against the original template, before extra easy time.
  nonSubTMinutes -= plan.extraEasyMinutes ?? 0;
  const baseRatio =
    plan.days.reduce((sum, d) => sum + getSubTWorkMinutes(d), 0) /
    (nonSubTMinutes +
      subTIndices.reduce((sum, i) => sum + getSessionMinutes(plan.days[i]), 0));
  const candidatesPerSession: DistanceSessionCandidate[][] = subTIndices.map(
    (idx) => {
      const session = plan.days[idx] as SubTSession;
      const repDistanceM = SUB_T_REP_DISTANCES_M[session.paceColumn];
      const repPaceSecPerKm = paces[session.paceColumn];
      const targetWorkMin = session.reps * session.repDurationMin;
      const baseRecoveryMin =
        Math.max(0, session.reps - 1) * (session.recoverySeconds / 60);
      const wuCdMin = Math.max(
        0,
        session.totalDurationMin - targetWorkMin - baseRecoveryMin,
      );
      const repDurationMin =
        repPaceSecPerKm > 0
          ? (repDistanceM / 1000) * (repPaceSecPerKm / 60)
          : session.repDurationMin;
      const rawReps =
        repDurationMin > 0 ? targetWorkMin / repDurationMin : session.reps;

      const repOptions = new Set<number>([
        Math.max(1, Math.floor(rawReps)),
        Math.max(1, Math.ceil(rawReps)),
      ]);
      if (Math.floor(rawReps) - 1 >= 1) {
        repOptions.add(Math.floor(rawReps) - 1);
      }

      return [...repOptions].map((reps) => {
        const workMin = reps * repDurationMin;
        const recMin = Math.max(0, reps - 1) * (session.recoverySeconds / 60);
        const totalDurationMin = Math.max(
          Math.ceil(workMin + recMin),
          Math.round(wuCdMin + workMin + recMin),
        );
        return {
          reps,
          repDistanceM,
          workMin,
          totalDurationMin,
          deviationMin: Math.abs(workMin - targetWorkMin),
        };
      });
    },
  );

  let bestChosen: DistanceSessionCandidate[] | null = null;
  let bestScore: number[] | null = null;

  const current: DistanceSessionCandidate[] = [];
  const search = (
    pos: number,
    sumWorkMin: number,
    sumSubTMinutes: number,
    sumDeviationMin: number,
  ) => {
    if (pos === candidatesPerSession.length) {
      const totalMinutes = nonSubTMinutes + sumSubTMinutes;
      const ratio = totalMinutes > 0 ? sumWorkMin / totalMinutes : 0;
      const inRange = ratio >= 0.2 && ratio <= 0.25 ? 0 : 1;
      const rangeDist =
        ratio < 0.2 ? 0.2 - ratio : ratio > 0.25 ? ratio - 0.25 : 0;
      const baseDist = Math.abs(ratio - baseRatio);
      const score = [inRange, rangeDist, sumDeviationMin, baseDist];
      if (!bestScore || compareCandidateScores(score, bestScore) < 0) {
        bestScore = score;
        bestChosen = [...current];
      }
      return;
    }

    for (const candidate of candidatesPerSession[pos]) {
      current.push(candidate);
      search(
        pos + 1,
        sumWorkMin + candidate.workMin,
        sumSubTMinutes + candidate.totalDurationMin,
        sumDeviationMin + candidate.deviationMin,
      );
      current.pop();
    }
  };

  search(0, 0, 0, 0);

  if (!bestChosen) return plan;
  const chosenBySlot = bestChosen as DistanceSessionCandidate[];

  const nextDays = [...plan.days] as WeeklyPlan['days'];
  subTIndices.forEach((dayIdx, slotIdx) => {
    const baseSession = plan.days[dayIdx] as SubTSession;
    const chosen = chosenBySlot[slotIdx];
    nextDays[dayIdx] = {
      ...baseSession,
      reps: chosen.reps,
      repDistanceM: chosen.repDistanceM,
      totalDurationMin: chosen.totalDurationMin,
    };
  });

  const totalMinutes = nextDays.reduce(
    (sum, day) => sum + getSessionMinutes(day),
    0,
  );
  return {
    ...plan,
    hours: totalMinutes / 60,
    days: nextDays,
  };
}

/**
 * Return weekday indices (0=Monday … 6=Sunday) in display order for the
 * chosen week start.
 */
export function getDisplayDayIndices(
  weekStart: WeekStart = 'monday',
): number[] {
  return weekStart === 'sunday' ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
}

/**
 * Find all pairs of consecutive weekdays (including Sunday → Monday wraparound)
 * that both contain a Sub-T session.
 */
function isQualityDay(day: DaySession) {
  return (
    day.kind === 'subT' ||
    day.kind === 'doubleSubT' ||
    (day.kind === 'easy' && day.xSession)
  );
}
export function findAdjacentSubTDays(
  days: readonly DaySession[],
): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < 7; i++) {
    const next = (i + 1) % 7;
    if (isQualityDay(days[i]) && isQualityDay(days[next])) {
      pairs.push([i, next]);
    }
  }
  return pairs;
}

/** True when any two Sub-T sessions fall on consecutive days (including Sun→Mon). */
export function hasAdjacentSubT(days: readonly DaySession[]): boolean {
  return findAdjacentSubTDays(days).length > 0;
}

/**
 * Derive an adapted weekly plan for the requested hours tier, run frequency
 * (4, 5, 6, or 7 days), long-run day (Saturday or Sunday), and optional custom
 * 7-day permutation.
 */
export function buildAdaptedWeeklyPlan(
  hours: number,
  options: ScheduleOptions = {},
): WeeklyPlan {
  const isExactPreset = PLAN_HOURS.some((h) => Math.abs(h - hours) < 1e-6);
  const useExactSinglesMinutes =
    !options.doubleThreshold &&
    hours >= PLAN_HOURS[0] &&
    hours <= MAX_SINGLES_HOURS &&
    !isExactPreset;
  const floorTier = useExactSinglesMinutes
    ? ([...PLAN_HOURS].reverse().find((h) => h <= hours) ?? PLAN_HOURS[0])
    : undefined;
  const base =
    floorTier !== undefined ? WEEKLY_PLANS[floorTier] : getPlanByHours(hours);
  const tier = base.hours as PlanHours;
  const defaultDays = getDefaultRunDays(base);
  const runDays: RunDays = options.runDays ?? defaultDays;

  let adaptedDays: WeeklyPlan['days'];

  if (options.doubleThreshold && hours >= 9 && hours <= MAX_DOUBLE_HOURS) {
    adaptedDays = doubleThresholdDays(hours, runDays);
    if (options.xSession && runDays >= 6 && adaptedDays[5].kind === 'easy') {
      adaptedDays[5].xSession = true;
      adaptedDays[5].xSessionReps = xSessionRepsForHours(hours);
    }
  } else if (runDays === 4) {
    const easy = FOUR_DAY_EASY[tier];
    adaptedDays = [
      { kind: 'rest' }, // Monday
      base.days[1], // Tuesday (Sub-T long)
      { kind: 'easy', durationMin: easy.mid }, // Wednesday
      base.days[3], // Thursday (Sub-T medium)
      { kind: 'rest' }, // Friday
      { kind: 'rest' }, // Saturday
      { kind: 'easy', durationMin: easy.long }, // Sunday (Long run)
    ];
  } else if (runDays === 5) {
    const easy = FIVE_DAY_EASY[tier];
    adaptedDays = [
      { kind: 'rest' }, // Monday
      base.days[1], // Tuesday (Sub-T long)
      { kind: 'easy', durationMin: easy.mid }, // Wednesday
      base.days[3], // Thursday (Sub-T medium)
      { kind: 'rest' }, // Friday
      { kind: 'easy', durationMin: easy.easy }, // Saturday
      { kind: 'easy', durationMin: easy.long }, // Sunday (Long run)
    ];
  } else if (runDays === 6) {
    adaptedDays =
      defaultDays === 6
        ? [...base.days]
        : [
            { kind: 'rest' },
            base.days[1],
            base.days[2],
            base.days[3],
            base.days[4],
            base.days[5],
            base.days[6],
          ];
  } else {
    // 7 days
    adaptedDays =
      defaultDays === 7
        ? [...base.days]
        : [
            { kind: 'easy', durationMin: 30 },
            base.days[1],
            base.days[2],
            base.days[3],
            base.days[4],
            base.days[5],
            base.days[6],
          ];
  }

  let extraEasyMinutes = 0;
  if (useExactSinglesMinutes) {
    // Leave rest days and the long run intact, even on shorter schedules.
    const extra =
      Math.round(hours * 60) -
      base.days.reduce((sum, d) => sum + getSessionMinutes(d), 0);
    const weekdayIndices = [0, 2, 4] as const;
    const activeEasyIndices = weekdayIndices.filter(
      (i) => adaptedDays[i].kind === 'easy' || adaptedDays[i].kind === 'double',
    );
    const distributeIndices =
      runDays === defaultDays && activeEasyIndices.length > 0
        ? activeEasyIndices
        : weekdayIndices;
    const divisor = distributeIndices.length;
    distributeIndices.forEach((index, offset) => {
      const day = adaptedDays[index];
      const add = Math.floor((extra + offset) / divisor);
      if (add <= 0) return;
      if (day.kind === 'easy')
        adaptedDays[index] = { ...day, durationMin: day.durationMin + add };
      else if (day.kind === 'double')
        adaptedDays[index] = {
          ...day,
          afternoon: {
            ...day.afternoon,
            durationMin: day.afternoon.durationMin + add,
          },
        };
      else return;
      extraEasyMinutes += add;
    });
  }
  // Apply Saturday long-run swap (Sat index 5 <-> Sun index 6)
  if (options.longRunDay === 'saturday') {
    const sat = adaptedDays[5];
    adaptedDays[5] = adaptedDays[6];
    adaptedDays[6] = sat;
  }

  // Apply custom day permutation if valid
  if (options.dayOrder && isValidDayOrder(options.dayOrder)) {
    adaptedDays = options.dayOrder.map(
      (sourceIdx) => adaptedDays[sourceIdx],
    ) as WeeklyPlan['days'];
  }

  // A swap must not put an optional fast session next to a threshold day.
  const xIndex = adaptedDays.findIndex((d) => d.kind === 'easy' && d.xSession);
  const xBlocked =
    xIndex >= 0 &&
    findAdjacentSubTDays(adaptedDays).some((pair) => pair.includes(xIndex));
  if (xBlocked) adaptedDays[xIndex] = { kind: 'easy', durationMin: 55 };
  const minutes = adaptedDays.reduce(
    (sum, day) => sum + getSessionMinutes(day),
    0,
  );
  const actualHours = minutes / 60;
  const adapted: WeeklyPlan = {
    hours: actualHours,
    ...(xBlocked ? { xBlocked: true } : {}),
    ...(hours > MAX_SINGLES_HOURS &&
    hours <= MAX_DOUBLE_HOURS &&
    options.doubleThreshold
      ? { advancedDoubles: true }
      : {}),
    ...(extraEasyMinutes ? { extraEasyMinutes } : {}),
    label:
      extraEasyMinutes || adaptedDays.some((day) => day.kind === 'doubleSubT')
        ? `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`
        : runDays === defaultDays
          ? base.label
          : `${Number(actualHours.toFixed(2))} h/week`,
    days: adaptedDays,
  };
  return options.workoutOverrides
    ? applyWorkoutOverrides(adapted, options.workoutOverrides)
    : adapted;
}

// Bakken Full Double Threshold structure (book p. 112):
// Tue: 5x6 min AM (30 min) + 8x3 min PM (24 min) = 54 min Sub-T (105 min total)
// Thu: 3x10 min AM (30 min) + 8x3 min PM (24 min) = 54 min Sub-T (110 min total)
// Total: 108 min Sub-T (56% AM / 44% PM) inside the 215 min quality budget.
// Extra time above 9 h goes only to weekday easy doubles; short weeks lose easy days first.
function doubleThresholdDays(hours: number, days: RunDays): WeeklyPlan['days'] {
  const easy = (durationMin: number): EasySession => ({
    kind: 'easy',
    durationMin,
  });
  const rest: RestSession = { kind: 'rest' };
  const extra = Math.round((hours - 9) * 60);
  function doubles(index: number): DoubleDaySession {
    const minutes = 60 + Math.floor((extra + index) / 3);
    return {
      kind: 'double',
      morning: easy(Math.ceil(minutes / 2)),
      afternoon: easy(Math.floor(minutes / 2)),
    };
  }
  const rep6Base = WEEKLY_PLANS[9].days[3] as SubTSession;
  const rep10Base = WEEKLY_PLANS[9].days[1] as SubTSession;
  const rep3Base = WEEKLY_PLANS[9].days[5] as SubTSession;
  const tuesday: DoubleThreshold = {
    kind: 'doubleSubT',
    morning:
      days >= 6
        ? { ...rep6Base, reps: 5, repDurationMin: 6, totalDurationMin: 55 }
        : { ...rep6Base, reps: 3, repDurationMin: 6, totalDurationMin: 40 },
    afternoon:
      days >= 6
        ? { ...rep3Base, reps: 8, repDurationMin: 3, totalDurationMin: 50 }
        : { ...rep3Base, reps: 5, repDurationMin: 3, totalDurationMin: 40 },
  };
  const thursday: DoubleThreshold = {
    kind: 'doubleSubT',
    morning:
      days >= 6
        ? { ...rep10Base, reps: 3, repDurationMin: 10, totalDurationMin: 60 }
        : { ...rep10Base, reps: 2, repDurationMin: 10, totalDurationMin: 45 },
    afternoon:
      days >= 6
        ? { ...rep3Base, reps: 8, repDurationMin: 3, totalDurationMin: 50 }
        : { ...rep3Base, reps: 5, repDurationMin: 3, totalDurationMin: 40 },
  };
  return [
    days === 7 ? doubles(0) : rest,
    tuesday,
    doubles(1),
    thursday,
    days >= 6 ? doubles(2) : rest,
    days >= 5 ? easy(55) : rest,
    easy(90),
  ];
}
