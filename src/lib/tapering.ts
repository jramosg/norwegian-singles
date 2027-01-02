/**
 * NSM Taper & Reverse-Taper Plans
 * Source: "NSM: Subthreshold Running Kept Simple" by James Copeland, Tables 3.1–3.6
 *
 * TaperDay.factor lets the PlanViewer calculate actual minutes instead of
 * showing vague "X% shorter than normal" text — it multiplies the normal
 * day duration by the factor (e.g. 0.6 = 40% shorter).
 * dayIndex: 0=Mon … 6=Sun — used to look up the normal session.
 */

import type { TaperTargetRace } from '../types';
import {
  DAYS_OF_WEEK,
  applyDayOrderWithPinned,
  getSessionMinutes,
  type DaySession,
  type ScheduleOptions,
  type SubTSession,
  type WeeklyPlan,
} from './training-plans';

export type { TaperTargetRace };

export type TaperDayKind =
  | 'easy_normal' // same duration as the normal week day
  | 'easy_shorter' // factor × normal easy duration
  | 'subt_normal' // normal sub-T session from the plan
  | 'subt_modified' // different reps/pace from normal (described in description)
  | 'race'
  | 'rest';

export interface TaperDay {
  day: string;
  /** Index in the weekly plan (0 = Mon, 6 = Sun) for duration lookup */
  dayIndex: number;
  kind: TaperDayKind;
  /**
   * For easy_shorter: fraction of normal duration to keep.
   * e.g. 0.7 = 30% shorter, 0.6 = 40% shorter.
   */
  factor?: number;
  /** Translation key for fallback/modified descriptions */
  description: string;
}

export interface TaperPlan {
  name: string;
  race: TaperTargetRace;
  days: TaperDay[];
}

export interface AnchoredTaperDay {
  day: TaperDay;
  /** Local ISO date string (YYYY-MM-DD) */
  isoDate: string;
  /** Weekday key ('monday' … 'sunday') for the actual calendar date */
  weekdayKey: (typeof DAYS_OF_WEEK)[number];
  /** Weekday index (0 = Mon, 6 = Sun) for the actual calendar date */
  weekdayIndex: number;
}

export interface AnchoredTaperPlan {
  plan: TaperPlan;
  targetRaceDate: string;
  daysUntilRace: number;
  startIsoDate: string;
  endIsoDate: string;
  days: AnchoredTaperDay[];
}

export type ResolvedTaperSession =
  | { kind: 'rest' }
  | { kind: 'easy'; durationMin: number }
  | { kind: 'double'; morningMin: number; afternoonMin: number }
  | { kind: 'subt_normal'; reps: number; repDurationMin: number }
  | { kind: 'subt_modified'; description: string }
  | { kind: 'race' }
  | { kind: 'fallback'; description: string };

// Taper leading into a 5 km Race (race on Sunday)
export const TAPER_5K: TaperPlan = {
  name: 'Taper into 5K',
  race: '5k',
  days: [
    {
      day: 'Monday',
      dayIndex: 0,
      kind: 'easy_normal',
      description: 'taper.desc.easy_normal',
    },
    {
      day: 'Tuesday',
      dayIndex: 1,
      kind: 'subt_normal',
      description: 'taper.desc.subt_normal',
    },
    {
      day: 'Wednesday',
      dayIndex: 2,
      kind: 'easy_normal',
      description: 'taper.desc.easy_normal',
    },
    {
      day: 'Thursday',
      dayIndex: 3,
      kind: 'subt_modified',
      description: 'taper.desc.5k_taper_thursday',
    },
    {
      day: 'Friday',
      dayIndex: 4,
      kind: 'easy_shorter',
      factor: 0.7,
      description: 'taper.desc.easy_shorter_30',
    },
    {
      day: 'Saturday',
      dayIndex: 5,
      kind: 'easy_shorter',
      factor: 0.6,
      description: 'taper.desc.easy_shorter_40',
    },
    {
      day: 'Sunday',
      dayIndex: 6,
      kind: 'race',
      description: 'taper.desc.race',
    },
  ],
};

// Reverse Taper after a 5 km Race
export const REVERSE_TAPER_5K: TaperPlan = {
  name: 'Recovery after 5K',
  race: '5k',
  days: [
    {
      day: 'Monday',
      dayIndex: 0,
      kind: 'easy_shorter',
      factor: 0.8,
      description: 'taper.desc.easy_shorter_20',
    },
    {
      day: 'Tuesday',
      dayIndex: 1,
      kind: 'subt_modified',
      description: 'taper.desc.3x10_mp_reduced',
    },
    {
      day: 'Wednesday',
      dayIndex: 2,
      kind: 'easy_normal',
      description: 'taper.desc.easy_normal',
    },
    {
      day: 'Thursday',
      dayIndex: 3,
      kind: 'subt_normal',
      description: 'taper.desc.scheduled_normal_workout',
    },
    {
      day: 'Friday',
      dayIndex: 4,
      kind: 'easy_normal',
      description: 'taper.desc.easy_normal',
    },
    {
      day: 'Saturday',
      dayIndex: 5,
      kind: 'subt_normal',
      description: 'taper.desc.scheduled_normal_workout',
    },
    {
      day: 'Sunday',
      dayIndex: 6,
      kind: 'easy_normal',
      description: 'taper.desc.normal_long_run',
    },
  ],
};

// Table 3.1 — Taper leading into a 10 km Race (race on Sunday)
export const TAPER_10K: TaperPlan = {
  name: 'Taper into 10K',
  race: '10k',
  days: [
    {
      day: 'Monday',
      dayIndex: 0,
      kind: 'easy_normal',
      description: 'taper.desc.easy_normal',
    },
    {
      day: 'Tuesday',
      dayIndex: 1,
      kind: 'subt_normal',
      description: 'taper.desc.subt_normal',
    },
    {
      day: 'Wednesday',
      dayIndex: 2,
      kind: 'easy_normal',
      description: 'taper.desc.easy_normal',
    },
    {
      day: 'Thursday',
      dayIndex: 3,
      kind: 'subt_modified',
      description: 'taper.desc.10k_taper_thursday',
    },
    {
      day: 'Friday',
      dayIndex: 4,
      kind: 'easy_shorter',
      factor: 0.7,
      description: 'taper.desc.easy_shorter_30',
    },
    {
      day: 'Saturday',
      dayIndex: 5,
      kind: 'easy_shorter',
      factor: 0.6,
      description: 'taper.desc.easy_shorter_40',
    },
    {
      day: 'Sunday',
      dayIndex: 6,
      kind: 'race',
      description: 'taper.desc.race',
    },
  ],
};

// Table 3.4 — Reverse Taper after a 10 km Race
export const REVERSE_TAPER_10K: TaperPlan = {
  name: 'Recovery after 10K',
  race: '10k',
  days: [
    {
      day: 'Monday',
      dayIndex: 0,
      kind: 'easy_shorter',
      factor: 0.75,
      description: 'taper.desc.easy_shorter_20_25',
    },
    {
      day: 'Tuesday',
      dayIndex: 1,
      kind: 'subt_modified',
      description: 'taper.desc.3x10_mp_reduced',
    },
    {
      day: 'Wednesday',
      dayIndex: 2,
      kind: 'easy_normal',
      description: 'taper.desc.easy_normal',
    },
    {
      day: 'Thursday',
      dayIndex: 3,
      kind: 'subt_normal',
      description: 'taper.desc.scheduled_normal_workout',
    },
    {
      day: 'Friday',
      dayIndex: 4,
      kind: 'easy_normal',
      description: 'taper.desc.easy_normal',
    },
    {
      day: 'Saturday',
      dayIndex: 5,
      kind: 'subt_normal',
      description: 'taper.desc.scheduled_normal_workout',
    },
    {
      day: 'Sunday',
      dayIndex: 6,
      kind: 'easy_normal',
      description: 'taper.desc.normal_long_run',
    },
  ],
};

// Table 3.5 — Taper leading into a Half Marathon Race (race on Sunday)
export const TAPER_HALF: TaperPlan = {
  name: 'Taper into Half Marathon',
  race: 'half',
  days: [
    {
      day: 'Monday',
      dayIndex: 0,
      kind: 'easy_normal',
      description: 'taper.desc.easy_normal',
    },
    {
      day: 'Tuesday',
      dayIndex: 1,
      kind: 'subt_modified',
      description: 'taper.desc.3x10_mp_reduced',
    },
    {
      day: 'Wednesday',
      dayIndex: 2,
      kind: 'easy_shorter',
      factor: 0.6,
      description: 'taper.desc.easy_shorter_40',
    },
    {
      day: 'Thursday',
      dayIndex: 3,
      kind: 'subt_modified',
      description: 'taper.desc.half_taper_thursday',
    },
    {
      day: 'Friday',
      dayIndex: 4,
      kind: 'easy_shorter',
      factor: 0.5,
      description: 'taper.desc.easy_shorter_50',
    },
    {
      day: 'Saturday',
      dayIndex: 5,
      kind: 'easy_shorter',
      factor: 0.6,
      description: 'taper.desc.easy_shorter_40',
    },
    {
      day: 'Sunday',
      dayIndex: 6,
      kind: 'race',
      description: 'taper.desc.race',
    },
  ],
};

// Table 3.6 — Reverse Taper after a Half Marathon Race
export const REVERSE_TAPER_HALF: TaperPlan = {
  name: 'Recovery after Half Marathon',
  race: 'half',
  days: [
    {
      day: 'Monday',
      dayIndex: 0,
      kind: 'easy_shorter',
      factor: 0.65,
      description: 'taper.desc.easy_shorter_30_40',
    },
    {
      day: 'Tuesday',
      dayIndex: 1,
      kind: 'easy_shorter',
      factor: 0.7,
      description: 'taper.desc.easy_or_shorter_30',
    },
    {
      day: 'Wednesday',
      dayIndex: 2,
      kind: 'easy_normal',
      description: 'taper.desc.easy_normal',
    },
    {
      day: 'Thursday',
      dayIndex: 3,
      kind: 'subt_modified',
      description: 'taper.desc.3x6_mp_reduced',
    },
    {
      day: 'Friday',
      dayIndex: 4,
      kind: 'easy_normal',
      description: 'taper.desc.easy_normal',
    },
    {
      day: 'Saturday',
      dayIndex: 5,
      kind: 'subt_normal',
      description: 'taper.desc.scheduled_normal_workout',
    },
    {
      day: 'Sunday',
      dayIndex: 6,
      kind: 'easy_shorter',
      factor: 0.85,
      description: 'taper.desc.long_run_or_15_shorter',
    },
  ],
};

/**
 * Get taper plan for a given race type.
 */
export function getTaperPlan(race: TaperTargetRace): TaperPlan {
  if (race === '5k') return TAPER_5K;
  if (race === '10k') return TAPER_10K;
  if (race === 'half') return TAPER_HALF;
  return TAPER_HALF; // marathon fallback (book covers separately)
}

/**
 * Get reverse taper (recovery) plan for a given race type.
 */
export function getReverseTaperPlan(race: TaperTargetRace): TaperPlan {
  if (race === '5k') return REVERSE_TAPER_5K;
  if (race === '10k') return REVERSE_TAPER_10K;
  return REVERSE_TAPER_HALF;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parse a YYYY-MM-DD string as a local calendar Date (midnight local time)
 * without UTC midnight drift. Returns null for invalid dates.
 */
export function parseLocalISODate(isoDate: string): Date | null {
  const match = ISO_DATE_RE.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Format a local Date as YYYY-MM-DD without converting through UTC. */
export function formatLocalISODate(date: Date): string {
  const y = date.getFullYear().toString().padStart(4, '0');
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Return today's local calendar date as YYYY-MM-DD. */
export function getTodayLocalISO(now: Date = new Date()): string {
  return formatLocalISODate(now);
}

/** Add a signed number of calendar days in local time (DST-safe). */
export function addLocalDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * Compute whole calendar days from `today` (local) to `targetRaceDate` (YYYY-MM-DD).
 * Positive = upcoming, 0 = race day, negative = past. Returns null if invalid.
 */
export function getDaysUntilRace(
  targetRaceDate: string,
  today: Date = new Date(),
): number | null {
  const race = parseLocalISODate(targetRaceDate);
  if (!race) return null;
  const raceUtc = Date.UTC(race.getFullYear(), race.getMonth(), race.getDate());
  const todayUtc = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  return Math.round((raceUtc - todayUtc) / 86_400_000);
}

/**
 * Anchor a 7-day taper or recovery plan to an exact target race date.
 * - mode === 'taper': day index 6 lands on targetRaceDate (offsets -6..0).
 * - mode === 'recovery': day index 0 lands on targetRaceDate + 1 day (offsets +1..+7).
 */
export function anchorTaperPlan(
  plan: TaperPlan,
  targetRaceDate: string,
  mode: 'taper' | 'recovery',
  today: Date = new Date(),
): AnchoredTaperPlan | null {
  const raceDate = parseLocalISODate(targetRaceDate);
  if (!raceDate) return null;
  const daysUntilRace = getDaysUntilRace(targetRaceDate, today);
  if (daysUntilRace === null) return null;

  const days: AnchoredTaperDay[] = plan.days.map((day, idx) => {
    const offset = mode === 'taper' ? idx - 6 : idx + 1;
    const date = addLocalDays(raceDate, offset);
    const weekdayIndex = (date.getDay() + 6) % 7;
    return {
      day,
      isoDate: formatLocalISODate(date),
      weekdayKey: DAYS_OF_WEEK[weekdayIndex],
      weekdayIndex,
    };
  });

  return {
    plan,
    targetRaceDate: formatLocalISODate(raceDate),
    daysUntilRace,
    startIsoDate: days[0].isoDate,
    endIsoDate: days[days.length - 1].isoDate,
    days,
  };
}

/**
 * Resolve a TaperDay against a runner's normal weekly plan, preserving rest days
 * (e.g. 4.5 h/week Monday) and scaling morning/afternoon runs on double-easy days
 * (e.g. 9 h/week).
 */
export function resolveTaperSession(
  day: TaperDay,
  weekly: WeeklyPlan,
): ResolvedTaperSession {
  const scheduled: DaySession = weekly.days[day.dayIndex];
  // Taper days retain at most one workout.
  const normalSession =
    scheduled.kind === 'doubleSubT' ? scheduled.morning : scheduled;

  switch (day.kind) {
    case 'rest':
      return { kind: 'rest' };
    case 'easy_normal':
    case 'easy_shorter': {
      const factor = day.kind === 'easy_shorter' ? (day.factor ?? 1) : 1;
      if (normalSession.kind === 'rest') {
        return { kind: 'rest' };
      }
      if (normalSession.kind === 'double') {
        return {
          kind: 'double',
          morningMin: Math.round(normalSession.morning.durationMin * factor),
          afternoonMin: Math.round(
            normalSession.afternoon.durationMin * factor,
          ),
        };
      }
      const baseMin =
        normalSession.kind === 'easy'
          ? normalSession.durationMin
          : normalSession.totalDurationMin;
      return {
        kind: 'easy',
        durationMin: Math.round(baseMin * factor),
      };
    }
    case 'subt_normal': {
      if (normalSession.kind === 'subT') {
        const s = normalSession as SubTSession;
        return {
          kind: 'subt_normal',
          reps: s.reps,
          repDurationMin: s.repDurationMin,
        };
      }
      return { kind: 'fallback', description: day.description };
    }
    case 'subt_modified':
      return { kind: 'subt_modified', description: day.description };
    case 'race':
      return { kind: 'race' };
    default:
      return { kind: 'fallback', description: day.description };
  }
}

const CANONICAL_DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export interface AdaptedTaperDay extends TaperDay {
  /** Resolved session kind after adapting to the runner's weekly plan */
  resolvedKind: TaperDayKind;
  /** Resolved easy duration in minutes for easy_normal / easy_shorter */
  durationMin?: number;
  /** Resolved morning/afternoon easy durations when the normal day is a double-easy session */
  doubleMin?: { morningMin: number; afternoonMin: number };
  /** Resolved Sub-T session when resolvedKind is 'subt_normal' */
  subTSession?: SubTSession;
}

export interface AdaptedTaperPlan extends Omit<TaperPlan, 'days'> {
  days: AdaptedTaperDay[];
}

function resolveAdaptedTaperDay(
  day: TaperDay,
  scheduled: DaySession,
  weekdayIndex: number,
): AdaptedTaperDay {
  // Taper days retain at most one workout.
  const normalSession =
    scheduled.kind === 'doubleSubT' ? scheduled.morning : scheduled;
  const base: TaperDay = {
    ...day,
    day: CANONICAL_DAY_NAMES[weekdayIndex] ?? day.day,
    dayIndex: weekdayIndex,
  };

  if (day.kind === 'race') {
    return { ...base, resolvedKind: 'race', durationMin: 0 };
  }

  if (day.kind === 'rest') {
    return { ...base, resolvedKind: 'rest', durationMin: 0 };
  }

  if (day.kind === 'subt_modified') {
    return { ...base, resolvedKind: 'subt_modified' };
  }

  if (normalSession.kind === 'rest') {
    return { ...base, resolvedKind: 'rest', durationMin: 0 };
  }

  const normalMin = getSessionMinutes(normalSession);

  if (day.kind === 'easy_normal') {
    return {
      ...base,
      resolvedKind: 'easy_normal',
      durationMin: normalMin,
      ...(normalSession.kind === 'double'
        ? {
            doubleMin: {
              morningMin: normalSession.morning.durationMin,
              afternoonMin: normalSession.afternoon.durationMin,
            },
          }
        : {}),
    };
  }

  if (day.kind === 'easy_shorter') {
    const factor = day.factor ?? 1;
    return {
      ...base,
      resolvedKind: 'easy_shorter',
      durationMin: Math.round(normalMin * factor),
      ...(normalSession.kind === 'double'
        ? {
            doubleMin: {
              morningMin: Math.round(
                normalSession.morning.durationMin * factor,
              ),
              afternoonMin: Math.round(
                normalSession.afternoon.durationMin * factor,
              ),
            },
          }
        : {}),
    };
  }

  // day.kind === 'subt_normal'
  if (normalSession.kind === 'subT') {
    return {
      ...base,
      resolvedKind: 'subt_normal',
      durationMin: normalSession.totalDurationMin,
      subTSession: normalSession,
    };
  }

  // Non-rest easy/double day on a subt_normal slot (e.g. 5-day Saturday easy run)
  return {
    ...base,
    resolvedKind: 'easy_normal',
    durationMin: normalMin,
    ...(normalSession.kind === 'double'
      ? {
          doubleMin: {
            morningMin: normalSession.morning.durationMin,
            afternoonMin: normalSession.afternoon.durationMin,
          },
        }
      : {}),
  };
}

/**
 * Resolve a TaperPlan against the runner's adapted WeeklyPlan and ScheduleOptions.
 *
 * - Keeps race days anchored on Sunday (index 6) in TAPER_5K, TAPER_10K, and TAPER_HALF.
 * - Applies `longRunDay` (Saturday swap) to recovery tapers without a race day.
 * - Applies `dayOrder` permutations to non-race days.
 * - Preserves rest days from 4-day, 5-day, and 6-day plans on `easy_normal`,
 *   `easy_shorter`, and non-race `subt_normal` slots instead of falling back
 *   to 30-minute easy runs.
 */
export function adaptTaperPlan(
  plan: TaperPlan,
  weekly: WeeklyPlan,
  options: ScheduleOptions = {},
): AdaptedTaperPlan {
  const pinnedIndices = new Set<number>();
  plan.days.forEach((d, idx) => {
    if (d.kind === 'race') pinnedIndices.add(idx);
  });

  let orderedDays: TaperDay[] = plan.days.map((d) => ({ ...d }));

  // Apply Saturday long-run swap only when neither Saturday (5) nor Sunday (6) is a race day
  if (
    options.longRunDay === 'saturday' &&
    !pinnedIndices.has(5) &&
    !pinnedIndices.has(6)
  ) {
    const sat = orderedDays[5];
    orderedDays[5] = orderedDays[6];
    orderedDays[6] = sat;
  }

  // Apply custom dayOrder permutation while keeping race days anchored
  orderedDays = applyDayOrderWithPinned(
    orderedDays,
    options.dayOrder,
    pinnedIndices,
  );

  const adaptedDays: AdaptedTaperDay[] = orderedDays.map((day, idx) =>
    resolveAdaptedTaperDay(day, weekly.days[idx], idx),
  );

  return {
    name: plan.name,
    race: plan.race,
    days: adaptedDays,
  };
}

/**
 * Resolve an AnchoredTaperPlan against the runner's adapted WeeklyPlan.
 *
 * - When the anchored week is Monday–Sunday (Sunday race), delegates to
 *   `adaptTaperPlan` so `longRunDay` and `dayOrder` schedule options behave
 *   identically to undated mode.
 * - When the race falls on a non-Sunday (e.g. Saturday), preserves the
 *   race-anchored taper countdown order while looking up each row's normal
 *   session on `weekly.days[entry.weekdayIndex]` (its actual calendar weekday).
 */
export function adaptAnchoredTaperPlan(
  anchored: AnchoredTaperPlan,
  weekly: WeeklyPlan,
  options: ScheduleOptions = {},
): AdaptedTaperPlan {
  const isMondayToSunday = anchored.days.every(
    (entry, idx) => entry.weekdayIndex === idx,
  );
  if (isMondayToSunday) {
    return adaptTaperPlan(anchored.plan, weekly, options);
  }

  const adaptedDays: AdaptedTaperDay[] = anchored.days.map((entry) =>
    resolveAdaptedTaperDay(
      entry.day,
      weekly.days[entry.weekdayIndex],
      entry.weekdayIndex,
    ),
  );

  return {
    name: anchored.plan.name,
    race: anchored.plan.race,
    days: adaptedDays,
  };
}
