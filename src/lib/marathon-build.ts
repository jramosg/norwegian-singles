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
  buildAdaptedWeeklyPlan,
  getDefaultRunDays,
  getPlanByHours,
  isDefaultDayOrder,
  WEEKLY_PLANS,
  type DaySession,
  type PlanHours,
  type RunDays,
  type ScheduleOptions,
  type SubTSession,
} from './training-plans';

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
        paceNote: '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.',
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
// Volume-scaled marathon build generator
// ---------------------------------------------------------------------------

const LONG_RUN_CAPS: Record<PlanHours, number> = {
  4.5: 95,
  5.5: 105,
  6: 115,
  6.5: 120,
  7: 125,
  7.5: 135,
  8: 140,
  9: 140,
};

function roundTo5(n: number): number {
  return Math.round(n / 5) * 5;
}

function roundTo100(n: number): number {
  return Math.round(n / 100) * 100;
}

function roundTo500(n: number): number {
  return Math.round(n / 500) * 500;
}

function getSessionDurationMin(session: DaySession): number {
  if (session.kind === 'rest') return 0;
  if (session.kind === 'easy') return session.durationMin;
  if (session.kind === 'double') {
    return session.morning.durationMin + session.afternoon.durationMin;
  }
  return session.totalDurationMin;
}

function getBaselineEasyMin(tier: PlanHours, dayIndex: number): number {
  const plan = WEEKLY_PLANS[tier];
  const day = plan.days[dayIndex];
  if (day.kind === 'easy' || day.kind === 'double') {
    return getSessionDurationMin(day);
  }
  const easyDays = [0, 2, 4]
    .map((idx) => plan.days[idx])
    .filter((d) => d.kind === 'easy' || d.kind === 'double')
    .map((d) => getSessionDurationMin(d));
  if (easyDays.length === 0) return 35;
  return easyDays.reduce((a, b) => a + b, 0) / easyDays.length;
}

function getBaselineSubT(
  tier: PlanHours,
  paceColumn: 'rep3min' | 'rep6min' | 'rep10min',
): SubTSession {
  const plan = WEEKLY_PLANS[tier];
  const dayIdx =
    paceColumn === 'rep10min' ? 1 : paceColumn === 'rep6min' ? 3 : 5;
  return plan.days[dayIdx] as SubTSession;
}

function scaleEasyDay(
  day: MBEasyDay,
  tier: PlanHours,
  dayIndex: number,
  isTaperWeek: boolean,
  runDays?: RunDays,
): MBEasyDay | MBRestDay {
  if (tier === 4.5 && dayIndex === 0) {
    if (runDays === 7) {
      return { kind: 'easy', durationMin: 30 };
    }
    return { kind: 'rest' };
  }
  const baseEasy = getBaselineEasyMin(tier, dayIndex);
  const ratio = baseEasy / 60;
  let scaled = roundTo5(day.durationMin * ratio);
  if (isTaperWeek && dayIndex === 5) {
    scaled = Math.max(15, Math.min(25, scaled));
  } else {
    scaled = Math.max(20, scaled);
  }
  return { kind: 'easy', durationMin: scaled };
}

function scaleSundayLongRun(day: MBEasyDay, tier: PlanHours): MBEasyDay {
  const scale = tier === 4.5 ? 0.62 : tier === 9 ? 1.0 : tier / 8;
  const scaled = Math.max(45, roundTo5(day.durationMin * scale));
  const capped = Math.min(LONG_RUN_CAPS[tier], scaled);
  return { kind: 'easy', durationMin: capped };
}

function scaleSubTDay(day: MBSubTDay, tier: PlanHours): MBSubTDay {
  const tierSubT = getBaselineSubT(tier, day.paceColumn);
  const bookSubT = getBaselineSubT(8, day.paceColumn);
  const volRatio = tierSubT.totalDurationMin / bookSubT.totalDurationMin;
  const workRatio =
    (tierSubT.reps * tierSubT.repDurationMin) /
    (bookSubT.reps * bookSubT.repDurationMin);

  if (day.reps === 1) {
    const distanceM = Math.max(2000, roundTo500(day.distanceM * workRatio));
    const totalDurationMin = Math.max(
      25,
      roundTo5(day.totalDurationMin * volRatio),
    );
    return { ...day, distanceM, totalDurationMin };
  }

  let reps = day.reps;
  let distanceM = day.distanceM;

  if (day.reps === 3 && day.distanceM === 3200) {
    if (tier === 4.5) {
      reps = 2;
      distanceM = 2500;
    } else if (tier === 6) {
      reps = 3;
      distanceM = 2500;
    } else if (tier === 9) {
      reps = 3;
      distanceM = 3500;
    } else {
      reps = 3;
      distanceM = Math.max(2000, roundTo100(day.distanceM * (tier / 8)));
    }
  } else if (day.reps === 3 && day.distanceM === 5000) {
    if (tier === 4.5) {
      reps = 2;
      distanceM = 3500;
    } else {
      reps = 3;
      distanceM = Math.max(3000, roundTo500(day.distanceM * (tier / 8)));
    }
  } else if (day.reps >= 4) {
    const repRatio =
      day.distanceM === 1000 && tier === 6
        ? 0.8
        : tierSubT.reps / bookSubT.reps;
    reps = Math.max(2, Math.round(day.reps * repRatio));
  }

  let totalDurationMin: number;
  if (tier === 6 && day.reps === 10 && day.distanceM === 1000) {
    totalDurationMin = 52;
  } else if (tier === 6 && day.reps === 3 && day.distanceM === 3200) {
    totalDurationMin = 50;
  } else if (tier === 6 && day.reps === 6 && day.distanceM === 1600) {
    totalDurationMin = 50;
  } else {
    totalDurationMin = Math.max(
      35,
      Math.round(day.totalDurationMin * (tier === 9 ? 1.05 : volRatio)),
    );
  }

  return {
    ...day,
    reps,
    distanceM,
    totalDurationMin,
  };
}

function scaleMarathonSpecificDay(
  day: MBMarathonSpecificDay,
  tier: PlanHours,
): MBMarathonSpecificDay {
  const scale = tier === 9 ? 1.05 : tier / 8;

  // Week 13 Sunday: 1 × 10 km @ current MP with WU/CD
  if (day.reps === 1 && day.warmupCooldownMin !== undefined) {
    const distanceM = Math.max(5000, roundTo500(day.distanceM * scale));
    const warmupCooldownMin = Math.max(
      25,
      roundTo5(day.warmupCooldownMin * scale),
    );
    const totalDurationMin = Math.max(
      50,
      roundTo5(day.totalDurationMin * scale),
    );
    const halfWuCd = Math.round(warmupCooldownMin / 2);
    const distKm = distanceM / 1000;
    return {
      ...day,
      distanceM,
      warmupCooldownMin,
      totalDurationMin,
      paceNote: `${halfWuCd} min WU + ${distKm} km @ current MP + ${halfWuCd} min CD`,
    };
  }

  // Week 14 Tuesday: 3 × 8000m progressive (keep 3 progressive segments)
  if (day.reps === 3 && day.distanceM === 8000) {
    const distanceM = Math.max(4000, roundTo500(day.distanceM * scale));
    const totalDurationMin = Math.max(
      65,
      roundTo5(day.totalDurationMin * scale),
    );
    return { ...day, distanceM, totalDurationMin };
  }

  // Week 14 Sunday: 3 × 3000m @ goal MP
  if (day.reps === 3 && day.distanceM === 3000) {
    const distanceM = Math.max(2000, roundTo500(day.distanceM * scale));
    const totalDurationMin = Math.max(
      55,
      roundTo5(day.totalDurationMin * scale),
    );
    return { ...day, distanceM, totalDurationMin };
  }

  // 3×5000m, 4×5000m, 5×5000m marathon-specific blocks
  const targetWorkM = day.reps * day.distanceM * scale;
  const reps = Math.max(2, Math.min(day.reps, Math.round(targetWorkM / 5000)));
  const distanceM = Math.max(3000, roundTo500(targetWorkM / reps));
  const totalDurationMin = Math.max(50, roundTo5(day.totalDurationMin * scale));

  return {
    ...day,
    reps,
    distanceM,
    totalDurationMin,
  };
}

function estimateRaceDurationMin(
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
    const wuCd = day.distanceM <= 10000 ? 15 : day.distanceM <= 22000 ? 10 : 0;
    return Math.round(raceMin + wuCd);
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
  paces?: Record<MBSubTDay['paceColumn'], number>,
): number {
  return week.days.reduce((total, day) => {
    if (day.kind === 'rest') return total;
    if (day.kind === 'easy') return total + day.durationMin;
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
 * Matches buildAdaptedWeeklyPlan rest placement: Mon (0), Fri (4), Sat (5),
 * then midweek easy days Wed (2), Thu (3), Tue (1).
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

function findLongRunIndex(week: MarathonBuildWeek, fallbackIndex = 6): number {
  if (
    fallbackIndex >= 0 &&
    fallbackIndex < 7 &&
    week.days[fallbackIndex]?.kind === 'easy'
  ) {
    return fallbackIndex;
  }
  let longestIdx = -1;
  let longestDur = 0;
  for (let i = 0; i < 7; i++) {
    const d = week.days[i];
    if (d.kind === 'easy' && d.durationMin > longestDur) {
      longestDur = d.durationMin;
      longestIdx = i;
    }
  }
  return longestIdx;
}

function enforceLongRunRatio(
  week: MarathonBuildWeek,
  tier: PlanHours,
  longRunIndex = 6,
): void {
  const idx = longRunIndex >= 0 ? longRunIndex : -1;
  if (idx < 0) return;
  const longRun = week.days[idx];
  if (!longRun || longRun.kind !== 'easy') return;
  const hasRace = week.days.some((d) => d.kind === 'race');
  const otherMin = week.days.reduce((sum, day, i) => {
    if (i === idx) return sum;
    if (day.kind === 'rest') return sum;
    if (day.kind === 'easy') return sum + day.durationMin;
    if (day.kind === 'subT') return sum + day.totalDurationMin;
    if (day.kind === 'marathon_specific') return sum + day.totalDurationMin;
    return sum + estimateRaceDurationMin(day);
  }, 0);

  // Ensure long run never exceeds tier ceiling or 35% of weekly total
  const maxByRatio = Math.floor(((0.35 / 0.65) * otherMin) / 5) * 5;
  const maxAllowed = Math.min(LONG_RUN_CAPS[tier], maxByRatio);
  if (!hasRace && longRun.durationMin > maxAllowed) {
    longRun.durationMin = Math.max(45, maxAllowed);
  } else if (hasRace && longRun.durationMin > LONG_RUN_CAPS[tier]) {
    longRun.durationMin = LONG_RUN_CAPS[tier];
  }
}

function enforceWeeklyBudget(
  week: MarathonBuildWeek,
  tier: PlanHours,
  targetHours: number = tier,
  longRunIndex = 6,
): void {
  const hasRace = week.days.some((d) => d.kind === 'race');
  if (hasRace) return;

  const maxMin = Math.floor((targetHours * 60 * 1.14) / 5) * 5;
  const minMin = Math.ceil((targetHours * 60 * 0.86) / 5) * 5;

  // Trim longest weekday easy runs in 5-min steps if week exceeds budget
  let guard = 0;
  while (getWeekDurationMin(week) > maxMin && guard < 20) {
    guard++;
    let longestIdx = -1;
    let longestDur = 35;
    for (let i = 0; i < 7; i++) {
      if (i === longRunIndex) continue;
      const d = week.days[i];
      if (d.kind === 'easy' && d.durationMin > longestDur) {
        longestDur = d.durationMin;
        longestIdx = i;
      }
    }
    if (longestIdx === -1) break;
    const target = week.days[longestIdx];
    if (target.kind === 'easy') {
      target.durationMin -= 5;
    }
  }

  // Top up shortest weekday easy runs in 5-min steps if week falls under budget
  guard = 0;
  while (getWeekDurationMin(week) < minMin && guard < 20) {
    guard++;
    let shortestIdx = -1;
    let shortestDur = Infinity;
    for (let i = 0; i < 7; i++) {
      if (i === longRunIndex) continue;
      const d = week.days[i];
      if (d.kind === 'easy' && d.durationMin < shortestDur) {
        shortestDur = d.durationMin;
        shortestIdx = i;
      }
    }
    if (shortestIdx === -1) break;
    const target = week.days[shortestIdx];
    if (target.kind === 'easy') {
      target.durationMin += 5;
    }
  }
}

function isMarathonQualityDay(day: MarathonBuildDay | undefined): boolean {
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

/**
 * Generate a deterministic, volume-scaled marathon build plan.
 *
 * - Preserves the book's original 8 h/week schedule verbatim at the 8 h/week tier
 *   when no custom schedule options are active.
 * - Scales all other tiers (4.5–9 h/week) using WEEKLY_PLANS as the baseline.
 * - Adapts to custom `ScheduleOptions` (`runDays`, `longRunDay`, `dayOrder`)
 *   while keeping race days (Week 15 Marathon and tune-up races) pinned.
 * - Caps long runs at safe tier ceilings and <= 35% of weekly volume.
 * - When `weeksAvailable < 15`, slices the final `weeksAvailable` weeks
 *   (renumbered 1..N) to preserve key MP prep and Week 15 taper.
 */
export function buildMarathonPlan(
  weeklyHours: number,
  weeksAvailable?: number,
  scheduleOptions: ScheduleOptions = {},
): MarathonBuildWeek[] {
  const basePlan = getPlanByHours(weeklyHours);
  const tier = basePlan.hours as PlanHours;
  const defaultRunDays = getDefaultRunDays(basePlan);
  const activeRunDays: RunDays = scheduleOptions.runDays ?? defaultRunDays;
  const hasCustomRunDays = activeRunDays !== defaultRunDays;
  const hasSaturdayLongRun = scheduleOptions.longRunDay === 'saturday';
  const hasCustomDayOrder = !isDefaultDayOrder(scheduleOptions.dayOrder);

  const targetBudgetHours = hasCustomRunDays
    ? buildAdaptedWeeklyPlan(tier, { runDays: activeRunDays }).hours
    : tier;

  const fullBuild: MarathonBuildWeek[] = MARATHON_BUILD.map((week) => {
    const isTaperWeek = week.weekNumber === 15;
    const baseLongRunIdx = week.days[6].kind === 'easy' ? 6 : -1;

    let workingDays: MarathonBuildWeek['days'];

    if (tier === 8) {
      workingDays = week.days.map((d) => ({
        ...d,
      })) as MarathonBuildWeek['days'];
    } else {
      workingDays = week.days.map((day, dayIndex): MarathonBuildDay => {
        if (day.kind === 'rest') return { kind: 'rest' };
        if (day.kind === 'race') return { ...day };
        if (day.kind === 'easy') {
          if (dayIndex === 6) {
            return scaleSundayLongRun(day, tier);
          }
          return scaleEasyDay(day, tier, dayIndex, isTaperWeek, activeRunDays);
        }
        if (day.kind === 'subT') {
          return scaleSubTDay(day, tier);
        }
        return scaleMarathonSpecificDay(day, tier);
      }) as MarathonBuildWeek['days'];
    }

    const builtWeek: MarathonBuildWeek = {
      weekNumber: week.weekNumber,
      label: week.label,
      days: workingDays,
    };

    if (hasCustomRunDays) {
      adaptWeekRunDays(builtWeek, activeRunDays, baseLongRunIdx);
    }

    // Apply Saturday long-run swap (Sat 5 <-> Sun 6) when neither slot is a race day
    let activeLongRunIdx = baseLongRunIdx;
    if (
      hasSaturdayLongRun &&
      builtWeek.days[5].kind !== 'race' &&
      builtWeek.days[6].kind !== 'race'
    ) {
      const sat = builtWeek.days[5];
      builtWeek.days[5] = builtWeek.days[6];
      builtWeek.days[6] = sat;
      if (activeLongRunIdx === 6) activeLongRunIdx = 5;
    }

    // Apply custom dayOrder permutation while pinning all race days
    if (hasCustomDayOrder) {
      const pinnedIndices = new Set<number>();
      builtWeek.days.forEach((d, idx) => {
        if (d.kind === 'race') pinnedIndices.add(idx);
      });
      builtWeek.days = applyDayOrderWithPinned(
        builtWeek.days,
        scheduleOptions.dayOrder,
        pinnedIndices,
      ) as MarathonBuildWeek['days'];
      if (activeLongRunIdx >= 0) {
        activeLongRunIdx = findLongRunIndex(builtWeek, -1);
      }
    }

    // Preserve exact 8h book plan verbatim when runDays is default (7 days);
    // enforce budget & long-run ratio for all scaled tiers and custom runDays.
    if (tier !== 8 || hasCustomRunDays) {
      enforceWeeklyBudget(builtWeek, tier, targetBudgetHours, activeLongRunIdx);
      enforceLongRunRatio(builtWeek, tier, activeLongRunIdx);
    }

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
