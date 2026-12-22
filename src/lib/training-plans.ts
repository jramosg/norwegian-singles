/**
 * NSM Hours-Based Weekly Training Plans
 * Source: "NSM: Subthreshold Running Kept Simple" by James Copeland, Tables 2.5–3.1
 *
 * The NSM method uses repeatable weekly structures scaled by total training hours.
 * Sub-T sessions are always Tue / Thu / Sat. Easy runs fill the remaining days.
 * The plan repeats every week — progression comes from moving to the next hours tier.
 */

import type { LongRunDay, RunDays, WeekStart } from '../types';

export type { LongRunDay, RunDays, WeekStart };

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
  /** Total session duration including warm-up and cool-down */
  totalDurationMin: number;
  /** Pace column to use from the NSA table */
  paceColumn: 'rep3min' | 'rep6min' | 'rep10min';
  /** Recovery between reps in seconds (minimum) */
  recoverySeconds: number;
  /** Recovery max (when a range applies, e.g. 60–90s) */
  recoverySecondsMax?: number;
  /** Note for reduced-intensity gateway plans */
  intensityNote?: string;
}

export type DaySession =
  EasySession | RestSession | SubTSession | DoubleDaySession;

export interface WeeklyPlan {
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
  runDays?: RunDays;
  longRunDay?: LongRunDay;
  dayOrder?: readonly number[];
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
  if (session.kind === 'rest') return 0;
  if (session.kind === 'easy') return session.durationMin;
  if (session.kind === 'double') {
    return session.morning.durationMin + session.afternoon.durationMin;
  }
  return session.totalDurationMin;
}

/** Sub-T quality work minutes (reps × repDurationMin) for a day session. */
export function getSubTWorkMinutes(session: DaySession): number {
  if (session.kind !== 'subT') return 0;
  return session.reps * session.repDurationMin;
}

/** Ratio of Sub-T work minutes to total weekly running minutes (0–1). */
export function getSubTVolumeRatio(days: readonly DaySession[]): number {
  let subTWork = 0;
  let totalMin = 0;
  for (const day of days) {
    subTWork += getSubTWorkMinutes(day);
    totalMin += getSessionMinutes(day);
  }
  return totalMin > 0 ? subTWork / totalMin : 0;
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
export function findAdjacentSubTDays(
  days: readonly DaySession[],
): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < 7; i++) {
    const next = (i + 1) % 7;
    if (days[i]?.kind === 'subT' && days[next]?.kind === 'subT') {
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
  const base = getPlanByHours(hours);
  const tier = base.hours as PlanHours;
  const defaultDays = getDefaultRunDays(base);
  const runDays: RunDays = options.runDays ?? defaultDays;

  let adaptedDays: WeeklyPlan['days'];

  if (runDays === 4) {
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

  const minutes = adaptedDays.reduce(
    (sum, day) => sum + getSessionMinutes(day),
    0,
  );
  const actualHours = minutes / 60;
  return {
    hours: actualHours,
    label:
      runDays === defaultDays
        ? base.label
        : `${Number(actualHours.toFixed(2))} h/week`,
    days: adaptedDays,
  };
}
