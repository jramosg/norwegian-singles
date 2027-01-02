import { workoutTiming } from './workout-settings';
import type { WorkoutSettings } from '../types';
/**
 * 15-week marathon build plan.
 * Source: "NSM: Subthreshold Running Kept Simple" by James Copeland
 *
 * Mon–Sun (indices 0–6). All durations in minutes.
 *
 * Book notation:
 *  E  = easy run
 *  S  = regular sub-T sweet spot workout (10 min WU + 6-10 min CD)
 *  S (italic) = atypical sub-T session (unusual distance/structure, still sub-T pace)
 *  * (asterisk) = marathon-specific quality bouts embedded in a longer easy run,
 *                 performed at current marathon pace
 *  bold = races
 */

import {
  applyDayOrderWithPinned,
  getPlanByHours,
  isDefaultDayOrder,
  type RunDays,
  type ScheduleOptions,
} from './training-plans';
import type { TrainingPaces, UserInput } from '../types';

interface TimedMarathonWork {
  repSeconds?: number;
  minRepSeconds?: number;
  fasterThanMarathon?: true;
}

export interface MBEasyDay {
  kind: 'easy';
  durationMin: number;
  /** Optional distance label, e.g. "8 km" or "10 km" */
  distanceLabel?: string;
}

export interface MBRestDay {
  kind: 'rest';
}

export interface MBSubTDay {
  kind: 'subT';
  reps: number;
  /** Distance per rep in metres */
  distanceM: number;
  paceColumn: 'rep3min' | 'rep6min' | 'rep10min';
  recoverySeconds: number;
  /** Total session time including warm-up and cool-down */
  totalDurationMin: number;
  /** True for sessions italicised in the book (atypical structure but same pace) */
  atypical?: boolean;
  timed?: TimedMarathonWork;
}

/** Marathon-pace quality bouts embedded in a run (book asterisk notation) */
export interface MBMarathonSpecificDay {
  kind: 'marathon_specific';
  reps: number;
  distanceM: number;
  recoverySeconds: number;
  totalDurationMin: number;
  /** Fixed warm-up and cool-down time for MP-dependent duration estimates */
  warmupCooldownMin?: number;
  /** e.g. "92→93→100% MP progressive, no rest" */
  paceNote?: string;
  sourceSteps?: {
    warmupMin: number;
    cooldownMin: number;
    speedFactors?: readonly number[];
    goalPace?: true;
  };
  timed?: TimedMarathonWork;
}

export interface MBRaceDay {
  kind: 'race';
  raceName: string;
  distanceM: number;
  /** Alternative if race is unavailable, e.g. "10×1000m S" */
  alternativeNote?: string;
}

export type MarathonBuildDay =
  MBEasyDay | MBRestDay | MBSubTDay | MBMarathonSpecificDay | MBRaceDay;

export interface MarathonBuildWeek {
  weekNumber: number;
  label: string;
  days: [
    MarathonBuildDay, // Monday
    MarathonBuildDay, // Tuesday
    MarathonBuildDay, // Wednesday
    MarathonBuildDay, // Thursday
    MarathonBuildDay, // Friday
    MarathonBuildDay, // Saturday
    MarathonBuildDay, // Sunday
  ];
}

// ---------------------------------------------------------------------------
// Reusable blocks
// ---------------------------------------------------------------------------

const E60: MBEasyDay = { kind: 'easy', durationMin: 60 };
const E45: MBEasyDay = { kind: 'easy', durationMin: 45 };

const TUE_3x3200: MBSubTDay = {
  kind: 'subT',
  reps: 3,
  distanceM: 3200,
  paceColumn: 'rep10min',
  recoverySeconds: 120,
  totalDurationMin: 60,
};

const TUE_4x3000: MBSubTDay = {
  kind: 'subT',
  reps: 4,
  distanceM: 3000,
  paceColumn: 'rep10min',
  recoverySeconds: 120,
  totalDurationMin: 65,
  atypical: true,
};

const TUE_3x5000_italic: MBSubTDay = {
  kind: 'subT',
  reps: 3,
  distanceM: 5000,
  paceColumn: 'rep10min',
  recoverySeconds: 120,
  totalDurationMin: 85,
  atypical: true,
};

const TUE_5x2000: MBSubTDay = {
  kind: 'subT',
  reps: 5,
  distanceM: 2000,
  paceColumn: 'rep6min',
  recoverySeconds: 90,
  totalDurationMin: 65,
};

const THU_6x1600: MBSubTDay = {
  kind: 'subT',
  reps: 6,
  distanceM: 1600,
  paceColumn: 'rep6min',
  recoverySeconds: 90,
  totalDurationMin: 60,
};

const THU_10x1000: MBSubTDay = {
  kind: 'subT',
  reps: 10,
  distanceM: 1000,
  paceColumn: 'rep3min',
  recoverySeconds: 60,
  totalDurationMin: 58,
};

const THU_8x1000: MBSubTDay = {
  kind: 'subT',
  reps: 8,
  distanceM: 1000,
  paceColumn: 'rep3min',
  recoverySeconds: 60,
  totalDurationMin: 50,
};

const SAT_10x1000: MBSubTDay = {
  kind: 'subT',
  reps: 10,
  distanceM: 1000,
  paceColumn: 'rep3min',
  recoverySeconds: 60,
  totalDurationMin: 58,
};

const SAT_PARKRUN: MBRaceDay = {
  kind: 'race',
  raceName: 'Parkrun',
  distanceM: 5000,
  alternativeNote: 'Or 10×1000m S if no parkrun available',
};

// ---------------------------------------------------------------------------
// The 15-week build
// ---------------------------------------------------------------------------

export const MARATHON_BUILD: MarathonBuildWeek[] = [
  // === WEEKS 1–4: Base Build (same session structure, long run grows) ===
  {
    weekNumber: 1,
    label: 'Base Build',
    days: [
      E60,
      TUE_3x3200,
      E60,
      THU_6x1600,
      E60,
      SAT_10x1000,
      { kind: 'easy', durationMin: 110 },
    ],
  },
  {
    weekNumber: 2,
    label: 'Base Build',
    days: [
      E60,
      TUE_4x3000,
      E60,
      THU_6x1600,
      E60,
      SAT_10x1000,
      { kind: 'easy', durationMin: 115 },
    ],
  },
  {
    weekNumber: 3,
    label: 'Base Build',
    days: [
      E60,
      TUE_3x3200,
      E60,
      THU_6x1600,
      E60,
      SAT_10x1000,
      { kind: 'easy', durationMin: 120 },
    ],
  },
  {
    weekNumber: 4,
    label: 'Base Build',
    days: [
      E60,
      TUE_3x3200,
      E60,
      THU_6x1600,
      E60,
      SAT_10x1000,
      { kind: 'easy', durationMin: 125 },
    ],
  },

  // === WEEK 5: First Parkrun ===
  {
    weekNumber: 5,
    label: 'Parkrun Week',
    days: [
      E60,
      TUE_3x5000_italic,
      E60,
      THU_6x1600,
      E45,
      SAT_PARKRUN,
      { kind: 'easy', durationMin: 130 },
    ],
  },

  // === WEEK 6: Second Parkrun ===
  {
    weekNumber: 6,
    label: 'Parkrun Week',
    days: [
      E60,
      TUE_3x3200,
      { kind: 'easy', durationMin: 75 },
      THU_6x1600,
      E60,
      SAT_PARKRUN,
      { kind: 'easy', durationMin: 130 },
    ],
  },

  // === WEEK 7: Key Session (Sat marathon-specific 3×5000m*) ===
  {
    weekNumber: 7,
    label: 'Key Session',
    days: [
      E60,
      TUE_3x3200,
      E60,
      TUE_3x3200, // Thu = same as Tue this week
      E45,
      {
        kind: 'marathon_specific',
        reps: 3,
        distanceM: 5000,
        recoverySeconds: 120,
        totalDurationMin: 90,
      } as MBMarathonSpecificDay,
      { kind: 'easy', durationMin: 135 },
    ],
  },

  // === WEEK 8: Deload (long run drops to 90 min, Sat marathon-specific) ===
  {
    weekNumber: 8,
    label: 'Deload',
    days: [
      E60,
      TUE_3x3200,
      { kind: 'easy', durationMin: 75 },
      THU_10x1000,
      E45,
      {
        kind: 'marathon_specific',
        reps: 4,
        distanceM: 5000,
        recoverySeconds: 120,
        totalDurationMin: 100,
      } as MBMarathonSpecificDay,
      { kind: 'easy', durationMin: 90 },
    ],
  },

  // === WEEK 9: Peak Build resumes ===
  {
    weekNumber: 9,
    label: 'Peak Build',
    days: [
      E60,
      TUE_3x3200,
      E60,
      TUE_3x5000_italic, // Thu = 3×5000m italic (atypical sub-T)
      E45,
      SAT_10x1000,
      { kind: 'easy', durationMin: 140 },
    ],
  },

  // === WEEK 10: 10K Tune-up Race ===
  {
    weekNumber: 10,
    label: '10K Tune-up',
    days: [
      { kind: 'easy', durationMin: 75 },
      TUE_4x3000,
      E60,
      THU_8x1000,
      E45,
      { kind: 'easy', durationMin: 60, distanceLabel: '10 km' } as MBEasyDay,
      { kind: 'race', raceName: '10K Race', distanceM: 10000 } as MBRaceDay,
    ],
  },

  // === WEEK 11: Peak Build ===
  {
    weekNumber: 11,
    label: 'Peak Build',
    days: [
      E60,
      TUE_4x3000,
      E60,
      THU_10x1000,
      E45,
      {
        kind: 'marathon_specific',
        reps: 3,
        distanceM: 5000,
        recoverySeconds: 120,
        totalDurationMin: 90,
      } as MBMarathonSpecificDay,
      { kind: 'easy', durationMin: 140 },
    ],
  },

  // === WEEK 12: Half Marathon Tune-up Race ===
  {
    weekNumber: 12,
    label: 'Half Marathon Tune-up',
    days: [
      { kind: 'easy', durationMin: 75 },
      TUE_5x2000,
      { kind: 'easy', durationMin: 75 },
      THU_8x1000,
      E60,
      { kind: 'easy', durationMin: 50, distanceLabel: '8 km' } as MBEasyDay,
      {
        kind: 'race',
        raceName: 'Half Marathon',
        distanceM: 21097,
      } as MBRaceDay,
    ],
  },

  // === WEEK 13: Recovery + Marathon-Specific Work ===
  {
    weekNumber: 13,
    label: 'MP Introduction',
    days: [
      E60,
      { kind: 'easy', durationMin: 75 },
      { kind: 'easy', durationMin: 90 },
      E60,
      {
        kind: 'marathon_specific',
        reps: 5,
        distanceM: 5000,
        recoverySeconds: 120,
        totalDurationMin: 110,
      } as MBMarathonSpecificDay,
      { kind: 'easy', durationMin: 60, distanceLabel: '10 km' } as MBEasyDay,
      {
        kind: 'marathon_specific',
        reps: 1,
        distanceM: 10000,
        recoverySeconds: 0,
        totalDurationMin: 90,
        warmupCooldownMin: 50,
        paceNote: '25 min WU + 10 km @ current MP + 25 min CD',
      } as MBMarathonSpecificDay,
    ],
  },

  // === WEEK 14: Race Prep ===
  {
    weekNumber: 14,
    label: 'Race Prep',
    days: [
      E45,
      {
        kind: 'marathon_specific',
        reps: 3,
        distanceM: 8000,
        recoverySeconds: 0,
        totalDurationMin: 120,
        paceNote: '92→93→100% MP progressive, no rest. 10 min WU + 10 min CD.',
        sourceSteps: {
          warmupMin: 10,
          cooldownMin: 10,
          speedFactors: [0.92, 0.93, 1],
        },
      } as MBMarathonSpecificDay,
      E45,
      THU_8x1000,
      E60,
      { kind: 'easy', durationMin: 60, distanceLabel: '10 km' } as MBEasyDay,
      {
        kind: 'marathon_specific',
        reps: 3,
        distanceM: 3000,
        recoverySeconds: 120,
        totalDurationMin: 90,
        paceNote: 'Goal MP with 2 min rests. 30 min WU + 30 min CD.',
        sourceSteps: { warmupMin: 30, cooldownMin: 30, goalPace: true },
      } as MBMarathonSpecificDay,
    ],
  },

  // === WEEK 15: Taper & Race ===
  {
    weekNumber: 15,
    label: 'Taper & Race',
    days: [
      E45,
      {
        kind: 'subT',
        reps: 1,
        distanceM: 5000,
        paceColumn: 'rep10min',
        recoverySeconds: 0,
        totalDurationMin: 40,
      } as MBSubTDay,
      E45,
      {
        kind: 'subT',
        reps: 1,
        distanceM: 5000,
        paceColumn: 'rep10min',
        recoverySeconds: 0,
        totalDurationMin: 40,
      } as MBSubTDay,
      { kind: 'easy', durationMin: 40 },
      { kind: 'easy', durationMin: 25 },
      { kind: 'race', raceName: 'Marathon', distanceM: 42195 } as MBRaceDay,
    ],
  },
];

// ---------------------------------------------------------------------------
// Long-run scaling (Copeland time-on-feet rule, capped at 3 hours) & schedule
// ---------------------------------------------------------------------------

/** Book baseline Week 1 Sunday long run (minutes). */
const BOOK_MIN_LONG_RUN_MIN = 110;
/** Book baseline peak Sunday long run in Weeks 9 & 11 (minutes). */
export const BOOK_PEAK_LONG_RUN_MIN = 140;
/** Maximum long run duration in minutes (3 hours, per Copeland's book rule). */
export const MAX_LONG_RUN_MIN = 180;

function roundTo5(n: number): number {
  return Math.round(n / 5) * 5;
}

/**
 * Target peak long-run duration (minutes) matched to expected marathon time
 * on feet, floored at the book's 140 min peak and capped at 180 min (3 hours).
 */
export function getTargetPeakLongRunMin(
  marathonPaceSecondsPerKm?: number,
): number {
  if (!marathonPaceSecondsPerKm || marathonPaceSecondsPerKm <= 0) {
    return BOOK_PEAK_LONG_RUN_MIN;
  }
  const expectedMarathonMin = (42.195 * marathonPaceSecondsPerKm) / 60;
  return Math.max(
    BOOK_PEAK_LONG_RUN_MIN,
    Math.min(MAX_LONG_RUN_MIN, roundTo5(expectedMarathonMin)),
  );
}

function scaleLongRunByExpectedMarathonTime(
  bookDurationMin: number,
  targetPeakMin: number,
): number {
  // Keep Week 8 deload (90 min) and fast-runner book defaults untouched.
  if (
    targetPeakMin <= BOOK_PEAK_LONG_RUN_MIN ||
    bookDurationMin < BOOK_MIN_LONG_RUN_MIN
  ) {
    return bookDurationMin;
  }
  const progress =
    (bookDurationMin - BOOK_MIN_LONG_RUN_MIN) /
    (BOOK_PEAK_LONG_RUN_MIN - BOOK_MIN_LONG_RUN_MIN);
  return roundTo5(
    BOOK_MIN_LONG_RUN_MIN + progress * (targetPeakMin - BOOK_MIN_LONG_RUN_MIN),
  );
}

/** Easy minutes budgeted around tune-up races in the marathon build. */
export function getRaceWarmupCooldownMin(day: MBRaceDay): number {
  return day.distanceM <= 10000 ? 15 : day.distanceM <= 22000 ? 10 : 0;
}

export function estimateRaceDurationMin(
  day: MBRaceDay,
  marathonPaceSecondsPerKm?: number,
): number {
  if (marathonPaceSecondsPerKm && marathonPaceSecondsPerKm > 0) {
    // Approximate race pace relative to MP (5K/10K slightly faster, HM slightly faster)
    const paceFactor =
      day.distanceM <= 5000
        ? 0.88
        : day.distanceM <= 10000
          ? 0.91
          : day.distanceM <= 22000
            ? 0.95
            : 1.0;
    const raceMin =
      ((day.distanceM / 1000) * marathonPaceSecondsPerKm * paceFactor) / 60;
    return Math.round(raceMin + getRaceWarmupCooldownMin(day));
  }
  if (day.distanceM <= 5000) return 35;
  if (day.distanceM <= 10000) return 55;
  if (day.distanceM <= 22000) return 100;
  return 210;
}

/**
 * Estimate total weekly duration in minutes for a marathon build week.
 */
export function getWeekDurationMin(
  week: MarathonBuildWeek,
  marathonPaceSecondsPerKm?: number,
  paces?: Record<MBSubTDay['paceColumn'], number> & { easy?: number },
  settings?: WorkoutSettings,
): number {
  return week.days.reduce((total, day) => {
    if (day.kind === 'rest') return total;
    if (day.kind === 'easy') return total + day.durationMin;
    if (isMarathonQualityDay(day)) {
      const pace =
        day.kind === 'subT'
          ? paces?.[day.paceColumn]
          : marathonPaceSecondsPerKm;
      if (
        pace &&
        (day.timed ||
          settings ||
          (day.kind === 'marathon_specific' && day.sourceSteps))
      ) {
        return (
          total +
          marathonTiming(day, pace, paces?.easy ?? pace, settings)
            .totalDurationMin
        );
      }
    }
    if (day.kind === 'subT')
      return (
        total +
        (paces
          ? getSubTDurationMin(day, paces[day.paceColumn])
          : day.totalDurationMin)
      );
    if (day.kind === 'marathon_specific') {
      return (
        total +
        (marathonPaceSecondsPerKm
          ? getMarathonSpecificDurationMin(day, marathonPaceSecondsPerKm)
          : day.totalDurationMin)
      );
    }
    return total + estimateRaceDurationMin(day, marathonPaceSecondsPerKm);
  }, 0);
}

/**
 * Priority order for converting non-long-run easy days to rest when adapting
 * marathon build weeks to fewer run days (6, 5, or 4 days/week).
 * Preserves long runs, Sub-T workouts, marathon-specific sessions, and races.
 */
const MARATHON_REST_PRIORITY = [0, 4, 5, 2, 3, 1] as const;

function adaptWeekRunDays(
  week: MarathonBuildWeek,
  targetRunDays: RunDays,
  longRunIndex: number,
): void {
  const activeCount = week.days.filter((d) => d.kind !== 'rest').length;
  let toDrop = activeCount - targetRunDays;
  if (toDrop <= 0) return;

  for (const idx of MARATHON_REST_PRIORITY) {
    if (toDrop <= 0) break;
    if (idx === longRunIndex) continue;
    if (week.days[idx].kind === 'easy') {
      week.days[idx] = { kind: 'rest' };
      toDrop--;
    }
  }
}

function isMarathonQualityDay(
  day: MarathonBuildDay | undefined,
): day is MBSubTDay | MBMarathonSpecificDay {
  return day?.kind === 'subT' || day?.kind === 'marathon_specific';
}

/**
 * Find all pairs of consecutive days (including Sunday → Monday wraparound)
 * in a marathon build week that both contain a quality session (Sub-T or
 * marathon-specific). Mirrors `findAdjacentSubTDays`.
 */
export function findAdjacentMarathonQualityDays(
  days: readonly MarathonBuildDay[],
): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < 7; i++) {
    const next = (i + 1) % 7;
    if (isMarathonQualityDay(days[i]) && isMarathonQualityDay(days[next])) {
      pairs.push([i, next]);
    }
  }
  return pairs;
}

export interface MarathonPlanOptions extends ScheduleOptions {
  /**
   * Estimated marathon pace in seconds per km.
   * When provided, Sunday long runs build smoothly from 110 min toward expected
   * marathon time on feet, floored at 140 min and capped at 180 min (3 hours).
   */
  marathonPaceSecondsPerKm?: number;
  timedWork?: { paces: TrainingPaces; budgetHours: number };
  settings?: WorkoutSettings;
}

export function getTimedMarathonWorkOptions(
  input: Pick<UserInput, 'marathonWorkoutMode' | 'weeklyHours'>,
  paces: TrainingPaces,
): MarathonPlanOptions['timedWork'] {
  if (input.marathonWorkoutMode === 'time') {
    return { paces, budgetHours: getPlanByHours(input.weeklyHours).hours };
  }
}

const STANDARD_REP_SECONDS: Record<number, number> = {
  1000: 180,
  1600: 360,
  3000: 600,
  3200: 720,
};

export const LONG_MARATHON_REP_SPEED = 1.015;

function adaptMarathonWork(
  day: MBSubTDay | MBMarathonSpecificDay,
  paces: TrainingPaces,
): typeof day {
  const { marathonPace } = paces;
  if (day.distanceM === 5000 && day.reps > 1) {
    return {
      ...day,
      timed: {
        fasterThanMarathon: true,
        minRepSeconds: 900,
        repSeconds: Math.min(
          1080,
          Math.max(
            900,
            Math.round((5 * marathonPace) / LONG_MARATHON_REP_SPEED / 60) * 60,
          ),
        ),
      },
    };
  }
  if (day.kind === 'subT' && day.distanceM === 5000 && day.reps === 1) {
    const distanceMinutes = Math.floor((5 * paces[day.paceColumn]) / 60);
    return {
      ...day,
      timed: { repSeconds: Math.min(15, distanceMinutes) * 60 },
    };
  }
  if (day.kind === 'marathon_specific' && day.sourceSteps?.speedFactors) {
    return {
      ...day,
      timed: {
        minRepSeconds: 1500,
        repSeconds: Math.min(
          1800,
          Math.max(1500, Math.round((8 * marathonPace) / 60) * 60),
        ),
      },
    };
  }
  return { ...day, timed: { repSeconds: STANDARD_REP_SECONDS[day.distanceM] } };
}

function trimMarathonWeekToBudget(
  week: MarathonBuildWeek,
  { paces, budgetHours }: NonNullable<MarathonPlanOptions['timedWork']>,
  settings?: WorkoutSettings,
) {
  const availableSeconds = budgetHours * 3600;
  const totalSeconds =
    getWeekDurationMin(week, paces.marathonPace, paces, settings) * 60;
  if (totalSeconds <= availableSeconds) return;
  const flexibleSeconds = week.days.reduce((total, day) => {
    if (!isMarathonQualityDay(day) || !day.timed?.minRepSeconds) return total;
    return total + day.reps * (day.timed.repSeconds! - day.timed.minRepSeconds);
  }, 0);
  if (flexibleSeconds <= 0) return;
  const fraction = Math.max(
    0,
    1 - (totalSeconds - availableSeconds) / flexibleSeconds,
  );
  for (const day of week.days) {
    if (!isMarathonQualityDay(day) || !day.timed?.minRepSeconds) continue;
    const min = day.timed.minRepSeconds;
    const extraMinutes = ((day.timed.repSeconds! - min) * fraction) / 60;
    day.timed.repSeconds = min + Math.floor(extraMinutes) * 60;
  }
}

/**
 * Build the 15-week NSM marathon plan from Copeland's original 8 h/week book
 * schedule.
 *
 * - Uses the book's distances by default. The timed option uses the book's
 *   durations and shortens flexible reps within the stated ranges.
 * - Scales Sunday long runs smoothly toward expected marathon finish time
 *   (capped at 180 min / 3 hours) when `marathonPaceSecondsPerKm` is provided,
 *   while keeping the Week 8 deload (90 min) untouched.
 * - Adapts to custom `ScheduleOptions` (`runDays`, `longRunDay`, `dayOrder`)
 *   by trimming weekday easy runs only and keeping race days pinned.
 * - When `weeksAvailable < 15`, slices the final `weeksAvailable` weeks
 *   (renumbered 1..N) to preserve key MP prep and Week 15 taper.
 */
export function buildMarathonPlan(
  weeksAvailable?: number,
  options: MarathonPlanOptions = {},
): MarathonBuildWeek[] {
  const targetPeakLongRunMin = getTargetPeakLongRunMin(
    options.marathonPaceSecondsPerKm,
  );
  const activeRunDays: RunDays = options.runDays ?? 7;
  const hasCustomRunDays = activeRunDays < 7;
  const hasSaturdayLongRun = options.longRunDay === 'saturday';
  const hasCustomDayOrder = !isDefaultDayOrder(options.dayOrder);

  const fullBuild: MarathonBuildWeek[] = MARATHON_BUILD.map((week) => {
    const baseLongRunIdx = week.days[6].kind === 'easy' ? 6 : -1;
    const workingDays = week.days.map((day, dayIndex): MarathonBuildDay => {
      if (options.timedWork && isMarathonQualityDay(day)) {
        return adaptMarathonWork(day, options.timedWork.paces);
      }
      if (dayIndex === 6 && day.kind === 'easy') {
        return {
          ...day,
          durationMin: scaleLongRunByExpectedMarathonTime(
            day.durationMin,
            targetPeakLongRunMin,
          ),
        };
      }
      return { ...day };
    }) as MarathonBuildWeek['days'];

    const builtWeek: MarathonBuildWeek = {
      weekNumber: week.weekNumber,
      label: week.label,
      days: workingDays,
    };

    if (hasCustomRunDays) {
      adaptWeekRunDays(builtWeek, activeRunDays, baseLongRunIdx);
    }

    // Apply Saturday long-run swap (Sat 5 <-> Sun 6) when neither slot is a race day
    if (
      hasSaturdayLongRun &&
      builtWeek.days[5].kind !== 'race' &&
      builtWeek.days[6].kind !== 'race'
    ) {
      const sat = builtWeek.days[5];
      builtWeek.days[5] = builtWeek.days[6];
      builtWeek.days[6] = sat;
    }

    // Apply custom dayOrder permutation while pinning all race days
    if (hasCustomDayOrder) {
      const pinnedIndices = new Set<number>();
      builtWeek.days.forEach((d, idx) => {
        if (d.kind === 'race') pinnedIndices.add(idx);
      });
      builtWeek.days = applyDayOrderWithPinned(
        builtWeek.days,
        options.dayOrder,
        pinnedIndices,
      ) as MarathonBuildWeek['days'];
    }

    if (options.timedWork)
      trimMarathonWeekToBudget(builtWeek, options.timedWork, options.settings);
    return builtWeek;
  });

  if (weeksAvailable !== undefined && weeksAvailable < fullBuild.length) {
    const count = Math.max(
      1,
      Math.min(fullBuild.length, Math.floor(weeksAvailable)),
    );
    return fullBuild.slice(fullBuild.length - count).map((week, idx) => ({
      ...week,
      weekNumber: idx + 1,
    }));
  }

  return fullBuild;
}

// ---------------------------------------------------------------------------
// Distance & date helper utilities
// ---------------------------------------------------------------------------

/**
 * Format a distance in metres as imperial miles rounded to one decimal,
 * dropping trailing `.0` values (e.g. 1600m / 1609m -> "1 mi", 3200m / 3219m -> "2 mi").
 */
export function formatImperialDistance(
  distanceM: number,
  compact = false,
): string {
  const miles = Math.round((distanceM / 1609.344) * 10) / 10;
  const value = Number.isInteger(miles) ? String(miles) : miles.toFixed(1);
  return compact ? `${value}mi` : `${value} mi`;
}

/**
 * Format a rep distance in metres into metric (km/m) or imperial (mi).
 * Examples:
 *  - 3200m, 'km', false -> "3.2 km"  | compact: "3.2K"
 *  - 3200m, 'mile', false -> "2 mi"  | compact: "2mi"
 *  - 1600m, 'mile', false -> "1 mi"  | compact: "1mi"
 *  - 1000m, 'mile', false -> "0.6 mi" | compact: "0.6mi"
 */
export function formatBuildDistance(
  distanceM: number,
  unit: 'km' | 'mile',
  compact = false,
): string {
  if (unit === 'mile') {
    return formatImperialDistance(distanceM, compact);
  }
  if (distanceM >= 1000) {
    const km = Math.round((distanceM / 1000) * 10) / 10;
    const value = Number.isInteger(km) ? String(km) : km.toFixed(1);
    return compact ? `${value}K` : `${value} km`;
  }
  return compact ? `${distanceM}m` : `${distanceM} m`;
}

function workDurationMin(
  day: MBSubTDay | MBMarathonSpecificDay,
  secondsPerKm: number,
) {
  const running = (day.reps * day.distanceM * secondsPerKm) / 1000;
  return (running + (day.reps - 1) * day.recoverySeconds) / 60;
}

/** Never display less than the actual reps, recoveries and the book's minimum 16 minutes of easy running. */
export function getSubTDurationMin(day: MBSubTDay, secondsPerKm: number) {
  return Math.max(
    day.totalDurationMin,
    Math.ceil(workDurationMin(day, secondsPerKm) + 16),
  );
}

export function getMarathonSpecificDurationMin(
  day: MBMarathonSpecificDay,
  marathonPaceSecondsPerKm: number,
): number {
  const work = workDurationMin(day, marathonPaceSecondsPerKm);
  if (day.warmupCooldownMin !== undefined)
    return Math.round(day.warmupCooldownMin + work);
  // Progressive and goal-pace sessions include explicit warm-up/cool-down instructions.
  const easy = day.paceNote ? (day.recoverySeconds === 0 ? 35 : 60) : 0;
  return Math.max(day.totalDurationMin, Math.ceil(work + easy));
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parse a strict YYYY-MM-DD calendar date string in local time.
 * Returns null for malformed strings or non-existent calendar dates
 * (e.g. 2026-02-30).
 */
export function parseIsoDate(dateStr: string): Date | null {
  const match = ISO_DATE_RE.exec(dateStr);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }

  d.setHours(0, 0, 0, 0);
  return d;
}

export function isBuildLength(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MARATHON_BUILD.length
  );
}

function diffCalendarDays(later: Date, earlier: Date): number {
  const laterUtc = Date.UTC(
    later.getFullYear(),
    later.getMonth(),
    later.getDate(),
  );
  const earlierUtc = Date.UTC(
    earlier.getFullYear(),
    earlier.getMonth(),
    earlier.getDate(),
  );
  return Math.round((laterUtc - earlierUtc) / 86_400_000);
}

/**
 * Format a Date as a local YYYY-MM-DD ISO string without UTC conversion.
 */
export function formatLocalISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Calculate the first day of week 1 for a given marathon date.
 * Final day = marathon day → Week 1 start = marathon − (totalWeeks * 7 − 1) days.
 */
export function getBuildStartDate(
  marathonDateStr: string,
  totalWeeks = MARATHON_BUILD.length,
): Date | null {
  const d = parseIsoDate(marathonDateStr);
  if (!d) return null;
  d.setDate(d.getDate() - (totalWeeks * 7 - 1));
  d.setHours(0, 0, 0, 0);
  return d;
}

/** First day of the given week number (1-based). */
export function getWeekStartDate(
  marathonDateStr: string,
  weekNumber: number,
  totalWeeks = MARATHON_BUILD.length,
): Date | null {
  const start = getBuildStartDate(marathonDateStr, totalWeeks);
  if (!start) return null;
  start.setDate(start.getDate() + (weekNumber - 1) * 7);
  return start;
}

/**
 * Returns how many build weeks (1–15) are available before the marathon.
 * Returns 15 when the marathon is 15+ weeks away, already in the past, or invalid.
 */
export function getAvailableBuildWeeks(
  marathonDateStr: string,
  today: Date = new Date(),
): number {
  const marathon = parseIsoDate(marathonDateStr);
  if (!marathon) return MARATHON_BUILD.length;
  const diffDays = diffCalendarDays(marathon, today);
  if (diffDays < 0 || diffDays >= MARATHON_BUILD.length * 7) {
    return MARATHON_BUILD.length;
  }
  return Math.max(1, Math.min(MARATHON_BUILD.length, Math.ceil(diffDays / 7)));
}

/**
 * Returns which build week we're currently in (1–totalWeeks), or null if
 * training hasn't started, the marathon has already passed, or the
 * date string is invalid.
 */
export function getCurrentBuildWeek(
  marathonDateStr: string,
  totalWeeks = MARATHON_BUILD.length,
  today: Date = new Date(),
): number | null {
  const startDate = getBuildStartDate(marathonDateStr, totalWeeks);
  if (!startDate) return null;
  const diffDays = diffCalendarDays(today, startDate);
  if (diffDays < 0) return null;
  const week = Math.floor(diffDays / 7) + 1;
  return week <= totalWeeks ? week : null;
}

/** Returns how many full weeks remain until the marathon, or 0 if invalid/past. */
export function getWeeksToMarathon(
  marathonDateStr: string,
  today: Date = new Date(),
): number {
  const marathon = parseIsoDate(marathonDateStr);
  if (!marathon) return 0;
  const diffDays = diffCalendarDays(marathon, today);
  return Math.max(0, Math.floor(diffDays / 7));
}

export function marathonTiming(
  day: MBSubTDay | MBMarathonSpecificDay,
  pace: number,
  easy: number,
  settings?: WorkoutSettings,
) {
  const source = day.kind === 'marathon_specific' ? day.sourceSteps : undefined;
  const symmetricEasyMin =
    day.kind === 'marathon_specific' && day.warmupCooldownMin !== undefined
      ? day.warmupCooldownMin / 2
      : undefined;
  const defaults =
    source || day.timed
      ? {
          warmupSec: (source?.warmupMin ?? symmetricEasyMin ?? 10) * 60,
          cooldownSec: (source?.cooldownMin ?? symmetricEasyMin ?? 6) * 60,
        }
      : undefined;
  const recoverySec = (day.reps - 1) * day.recoverySeconds;
  const workSec = marathonWorkSeconds(day, pace);
  return workoutTiming(
    defaults
      ? (workSec + recoverySec + defaults.warmupSec + defaults.cooldownSec) / 60
      : day.kind === 'subT'
        ? getSubTDurationMin(day, pace)
        : getMarathonSpecificDurationMin(day, pace),
    workSec,
    recoverySec,
    easy,
    settings,
    day.kind === 'marathon_specific' ? day.warmupCooldownMin : undefined,
    defaults,
  );
}

function marathonWorkSeconds(
  day: MBSubTDay | MBMarathonSpecificDay,
  pace: number,
) {
  if (day.timed?.repSeconds !== undefined)
    return day.reps * day.timed.repSeconds;
  const factors =
    day.kind === 'marathon_specific'
      ? day.sourceSteps?.speedFactors
      : undefined;
  const repSeconds = (day.distanceM * pace) / 1000;
  return (
    factors?.reduce(
      (seconds, speed) => seconds + Math.round(repSeconds / speed),
      0,
    ) ?? day.reps * repSeconds
  );
}

export function marathonRepPace(
  day: MBSubTDay | MBMarathonSpecificDay,
  paces: TrainingPaces,
) {
  if (day.timed?.fasterThanMarathon)
    return paces.marathonPace / LONG_MARATHON_REP_SPEED;
  return day.kind === 'subT' ? paces[day.paceColumn] : paces.marathonPace;
}

export function marathonWorkDistanceKm(
  day: MBSubTDay | MBMarathonSpecificDay,
  pace: number,
) {
  const seconds = day.timed?.repSeconds;
  if (seconds === undefined) return (day.reps * day.distanceM) / 1000;
  const factors =
    day.kind === 'marathon_specific'
      ? day.sourceSteps?.speedFactors
      : undefined;
  return (
    (seconds * (factors?.reduce((sum, speed) => sum + speed, 0) ?? day.reps)) /
    pace
  );
}
