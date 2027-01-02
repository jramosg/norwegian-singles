import { workoutTiming, stepLabel } from './workout-settings';
import type { WorkoutSettings } from '../types';
import {
  makeXSession,
  workoutVolume,
  type Workout,
  type Replacements,
} from './custom-workouts';
import { workoutText } from '../i18n/workouts';
import { formatPace } from './paces';
/**
 * Client-side calendar and GPS watch workout export module.
 * Generates RFC 5545 .ics calendars, Intervals.icu workout text with intensity=
 * step labels, Zwift .zwo XML files, and localized RFC 4180 CSV schedules.
 * All serialization runs in the browser with zero backend dependencies.
 */

import type {
  DatedSessionOverrides,
  DisplayMode,
  Locale,
  PaceRange,
  TrainingPaces,
  Unit,
} from '../types';
import { applyDatedOverrideToDay } from './weekly-overrides';
import { formatWeeklyPlanLabel, t, type TranslationKey } from '../i18n/ui';
import {
  formatMarathonPaceNote,
  localizeMarathonBuildText,
  timedMarathonCopy,
} from '../i18n/marathon-build';
import {
  formatPaceRange,
  formatSpeedRange,
  getEasyPaceRange,
  getSubTPaceRange,
  getTrainingPaceRanges,
  speedUnitLabel,
} from './paces';
import {
  DAYS_OF_WEEK,
  type DayOfWeek,
  type DoubleDaySession,
  type ScheduleOptions,
  type SubTSession,
  type WeeklyPlan,
  splitThresholdDay,
} from './training-plans';
import { adaptTaperPlan, type TaperDay, type TaperPlan } from './tapering';
import { getSubTPaces } from './nsa-pace-table';
import {
  buildMarathonPlan,
  marathonTiming,
  marathonRepPace,
  estimateRaceDurationMin,
  getBuildStartDate,
  type MBMarathonSpecificDay,
  type MBSubTDay,
  type MarathonBuildDay,
  type MarathonPlanOptions,
} from './marathon-build';

import { generateFitWorkout } from './fit-workout';
import { createZipArchive, type ZipEntry } from './zip-writer';

export { generateFitWorkout } from './fit-workout';

export type ExportFormat =
  | 'ics'
  | 'intervals_icu'
  | 'intervals_icu_all'
  | 'zwo'
  | 'zwo_zip'
  | 'fit'
  | 'fit_zip'
  | 'csv';
export type ExportScope =
  '1w' | '6w' | 'marathon_15w' | 'taper_10k' | 'taper_half';

export type StepIntensity = 'warmup' | 'active' | 'rest' | 'cooldown';

export interface WorkoutStep {
  kind: 'warmup' | 'work' | 'recovery' | 'cooldown' | 'easy' | 'race';
  intensity: StepIntensity;
  durationSec?: number;
  distanceM?: number;
  paceSecPerKm?: number;
}

interface TimedWorkoutStep extends WorkoutStep {
  durationSec: number;
  paceSecPerKm: number;
  paceRange?: PaceRange;
}

export type StructuredWorkout = {
  groups?: ReturnType<typeof workoutVolume>['groups'];
  title: string;
  notes: string;
  warmupDistanceM?: number;
  cooldownDistanceM?: number;
  warmupSec: number;
  cooldownSec: number;
  reps: number;
  repDurationSec?: number;
  repDistanceM?: number;
  repPaceSecPerKm: number;
  repPaceRange?: PaceRange;
  recoverySec: number;
  recoverySecMax?: number;
  easyPaceSecPerKm: number;
  easyPaceRange?: PaceRange;
  /** Use the model's full bands for FIT speed targets. Legacy targets use fixed tolerances. */
  fitPaceRanges?: 'easy' | 'all';
  /** Reference threshold pace (s/km) used to compute relative .zwo intensity */
  fiveKPaceSecPerKm: number;
  totalDurationMin: number;
} & (
  | { expandedSteps?: false; steps: WorkoutStep[] }
  // Every repetition and recovery is listed in execution order.
  | { expandedSteps: true; steps: TimedWorkoutStep[] }
);

export interface ScheduledSession {
  standalone?: boolean;
  /** Local ISO date YYYY-MM-DD */
  date: string;
  /** 1-based week index */
  week: number;
  /** Localized phase or plan tier label */
  phase: string;
  dayOfWeek: DayOfWeek;
  kind: 'custom' | 'easy' | 'subT' | 'marathon_specific' | 'race' | 'rest';
  /** Optional AM/PM tag for double easy days */
  slot?: 'AM' | 'PM';
  startHour?: number;
  title: string;
  notes: string;
  durationMin: number;
  workout?: StructuredWorkout;
}

const METERS_PER_MILE = 1609.344;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

// ---------------------------------------------------------------------------
// Date helpers (timezone-safe local YYYY-MM-DD math)
// ---------------------------------------------------------------------------

/** Format a local Date object as YYYY-MM-DD. */
export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Return the upcoming Monday (or today if today is Monday) as YYYY-MM-DD. */
export function getUpcomingMonday(from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const daysUntilMonday = day === 1 ? 0 : day === 0 ? 1 : 8 - day;
  d.setDate(d.getDate() + daysUntilMonday);
  return formatIsoDate(d);
}

/** Add days to a YYYY-MM-DD string using UTC calendar math (DST-safe). */
export function addDays(isoDate: string, days: number): string {
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) return isoDate;
  const [, y, m, d] = match;
  const utc = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d) + days));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** Validate a YYYY-MM-DD string and fall back if invalid. */
export function normalizeIsoDate(
  isoDate: string | undefined,
  fallback: string,
): string {
  if (!isoDate || !ISO_DATE_RE.test(isoDate)) return fallback;
  const [, y, m, d] = ISO_DATE_RE.exec(isoDate)!;
  const utc = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (
    utc.getUTCFullYear() !== Number(y) ||
    utc.getUTCMonth() + 1 !== Number(m) ||
    utc.getUTCDate() !== Number(d)
  ) {
    return fallback;
  }
  return isoDate;
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

function paceUnitSuffix(unit: Unit): string {
  return unit === 'km' ? '/km' : '/mi';
}

function paceUnitLabel(unit: Unit): string {
  return unit === 'km' ? 'min/km' : 'min/mi';
}

function formatSecMinSec(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const r = seconds % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function formatEasyDistance(meters: number, unit: Unit) {
  const miles = meters / METERS_PER_MILE;
  if (unit === 'mile' && Math.abs(miles - Number(miles.toFixed(2))) < 0.000001)
    return Number(miles.toFixed(2)) + 'mi';
  return Number((meters / 1000).toFixed(6)) + 'km';
}

function formatIntervalsDuration(seconds: number): string {
  const rounded = Math.max(1, Math.round(seconds));
  if (rounded % 60 === 0) return `${rounded / 60}m`;
  if (rounded < 120) return `${rounded}s`;
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}m${s}s`;
}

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

function localizedDayName(day: DayOfWeek, locale: Locale): string {
  return t(locale, `day.${day}` as TranslationKey);
}

function localizedKindLabel(
  kind: ScheduledSession['kind'],
  locale: Locale,
): string {
  if (kind === 'custom') return workoutText[locale].custom;
  if (kind === 'easy') return t(locale, 'session.easy');
  if (kind === 'subT' || kind === 'marathon_specific')
    return t(locale, 'session.threshold');
  if (kind === 'race') return t(locale, 'session.race');
  return t(locale, 'session.rest');
}

export { splitWarmupCooldownSec } from './workout-settings';

function stepNotes(
  timing: ReturnType<typeof workoutTiming>,
  unit: Unit,
  locale: Locale,
) {
  return [
    t(locale, 'plan.stepWarmup') +
      ' ' +
      stepLabel(timing.warmupSec, timing.warmupDistanceM, unit, locale),
    t(locale, 'plan.stepCooldown') +
      ' ' +
      stepLabel(timing.cooldownSec, timing.cooldownDistanceM, unit, locale),
  ].join(' · ');
}

function buildSteps(params: {
  warmupDistanceM?: number;
  cooldownDistanceM?: number;
  warmupSec: number;
  cooldownSec: number;
  reps: number;
  repDurationSec?: number;
  repDistanceM?: number;
  repPaceSecPerKm: number;
  recoverySec: number;
  easyPaceSecPerKm: number;
}): WorkoutStep[] {
  const steps: WorkoutStep[] = [];
  if (params.warmupSec > 0) {
    steps.push({
      kind: 'warmup',
      intensity: 'warmup',
      ...(params.warmupDistanceM
        ? { distanceM: params.warmupDistanceM }
        : { durationSec: params.warmupSec }),
      paceSecPerKm: params.easyPaceSecPerKm,
    });
  }
  steps.push({
    kind: 'work',
    intensity: 'active',
    durationSec: params.repDurationSec,
    distanceM: params.repDistanceM,
    paceSecPerKm: params.repPaceSecPerKm,
  });
  if (params.recoverySec > 0 && params.reps > 1) {
    steps.push({
      kind: 'recovery',
      intensity: 'rest',
      durationSec: params.recoverySec,
      paceSecPerKm: params.easyPaceSecPerKm,
    });
  }
  if (params.cooldownSec > 0) {
    steps.push({
      kind: 'cooldown',
      intensity: 'cooldown',
      ...(params.cooldownDistanceM
        ? { distanceM: params.cooldownDistanceM }
        : { durationSec: params.cooldownSec }),
      paceSecPerKm: params.easyPaceSecPerKm,
    });
  }
  return steps;
}

// ---------------------------------------------------------------------------
// Structured workout builders
// ---------------------------------------------------------------------------

function formatPaceAndSpeedNote(range: PaceRange, unit: Unit): string {
  return `${formatPaceRange(range, unit)} ${paceUnitLabel(unit)} (${formatSpeedRange(range, unit)} ${speedUnitLabel(unit)})`;
}

/** Build a structured workout model from a weekly SubTSession. */
export function buildSubTStructuredWorkout(
  session: SubTSession,
  paces: TrainingPaces,
  unit: Unit,
  locale: Locale,
  settings?: WorkoutSettings,
): StructuredWorkout {
  const ranges = getTrainingPaceRanges(paces);
  const repPace = paces[session.paceColumn];
  const repPaceRange = ranges[session.paceColumn];
  const easyPaceRange = ranges.easy;
  const isDistance =
    session.repDistanceM !== undefined && session.repDistanceM > 0;
  const repDistanceM = isDistance ? session.repDistanceM : undefined;
  const repDurationSec = isDistance ? undefined : session.repDurationMin * 60;
  const workSec = isDistance
    ? ((session.reps * repDistanceM!) / 1000) * repPace
    : session.reps * repDurationSec!;
  const totalRecoverySec =
    Math.max(0, session.reps - 1) * session.recoverySeconds;
  const timing = workoutTiming(
    session.totalDurationMin,
    workSec,
    totalRecoverySec,
    paces.easy,
    settings,
  );

  const recStr = session.recoverySecondsMax
    ? `${formatSecMinSec(session.recoverySeconds)}–${formatSecMinSec(session.recoverySecondsMax)}`
    : formatSecMinSec(session.recoverySeconds);
  const paceStr = formatPaceAndSpeedNote(repPaceRange, unit);
  const totalStr = t(locale, 'plan.totalMinutes').replace(
    '{minutes}',
    String(timing.totalDurationMin),
  );
  const noteExtra =
    session.intensityNote && paces.model !== 'bakken'
      ? ` · ${
          session.intensityNote === '~95% of marathon pace (gateway intensity)'
            ? t(locale, 'plan.gatewayIntensity')
            : session.intensityNote
        }`
      : '';
  const title = isDistance
    ? `${session.reps} × ${formatDistanceForUnit(repDistanceM!, unit)}`
    : `${session.reps} × ${session.repDurationMin} min`;

  return {
    title,
    notes:
      `${paceStr} · ${totalStr} · ${recStr} rec${noteExtra}` +
      (settings ? ' · ' + stepNotes(timing, unit, locale) : ''),
    ...timing,
    reps: session.reps,
    ...(repDurationSec !== undefined ? { repDurationSec } : {}),
    ...(repDistanceM !== undefined ? { repDistanceM } : {}),
    repPaceSecPerKm: repPace,
    repPaceRange,
    recoverySec: session.recoverySeconds,
    recoverySecMax: session.recoverySecondsMax,
    easyPaceSecPerKm: paces.easy,
    easyPaceRange,
    fitPaceRanges: paces.model === 'bakken' ? 'all' : undefined,
    fiveKPaceSecPerKm: paces.fiveKSeconds / 5,
    steps: buildSteps({
      ...timing,
      reps: session.reps,
      repDurationSec,
      repDistanceM,
      repPaceSecPerKm: repPace,
      recoverySec: session.recoverySeconds,
      easyPaceSecPerKm: paces.easy,
    }),
  };
}

function buildEasyStructuredWorkout(
  title: string,
  durationMin: number,
  paces: TrainingPaces,
  unit: Unit,
  extraNote?: string,
): StructuredWorkout {
  const ranges = getTrainingPaceRanges(paces);
  const paceStr = formatPaceAndSpeedNote(ranges.easy, unit);
  const notes = extraNote ? `${paceStr} · ${extraNote}` : paceStr;
  return {
    title,
    notes,
    warmupSec: 0,
    cooldownSec: 0,
    reps: 1,
    repDurationSec: durationMin * 60,
    repPaceSecPerKm: paces.easy,
    repPaceRange: ranges.easy,
    recoverySec: 0,
    easyPaceSecPerKm: paces.easy,
    easyPaceRange: ranges.easy,
    fitPaceRanges: paces.model === 'bakken' ? 'all' : undefined,
    fiveKPaceSecPerKm: paces.fiveKSeconds / 5,
    totalDurationMin: durationMin,
    steps: [
      {
        kind: 'easy',
        intensity: 'active',
        durationSec: durationMin * 60,
        paceSecPerKm: paces.easy,
      },
    ],
  };
}

function buildMarathonSubTWorkout(
  day: MBSubTDay,
  paces: TrainingPaces,
  unit: Unit,
  locale: Locale,
  settings?: WorkoutSettings,
): StructuredWorkout {
  if (day.timed)
    return buildMarathonWorkSteps(day, paces, unit, locale, settings);
  const ranges = getTrainingPaceRanges(paces);
  const repPace = paces[day.paceColumn];
  const repPaceRange = ranges[day.paceColumn];
  const timing = marathonTiming(day, repPace, paces.easy, settings);
  const distLabel = formatDistanceForUnit(day.distanceM, unit);
  const title = day.reps === 1 ? distLabel : `${day.reps} × ${distLabel}`;
  const paceStr = formatPaceAndSpeedNote(repPaceRange, unit);
  const totalStr = t(locale, 'plan.totalMinutes').replace(
    '{minutes}',
    String(timing.totalDurationMin),
  );
  const recNote =
    day.reps > 1 && day.recoverySeconds > 0
      ? ` · ${formatSecMinSec(day.recoverySeconds)} rec`
      : '';

  return {
    title,
    notes:
      `${paceStr} · ${totalStr}${recNote}` +
      (settings ? ' · ' + stepNotes(timing, unit, locale) : ''),
    ...timing,
    reps: day.reps,
    repDistanceM: day.distanceM,
    repPaceSecPerKm: repPace,
    repPaceRange,
    recoverySec: day.recoverySeconds,
    easyPaceSecPerKm: paces.easy,
    easyPaceRange: ranges.easy,
    fitPaceRanges: paces.model === 'bakken' ? 'all' : undefined,
    fiveKPaceSecPerKm: paces.fiveKSeconds / 5,
    steps: buildSteps({
      ...timing,
      reps: day.reps,
      repDistanceM: day.distanceM,
      repPaceSecPerKm: repPace,
      recoverySec: day.recoverySeconds,
      easyPaceSecPerKm: paces.easy,
    }),
  };
}

function buildMarathonSpecificWorkout(
  day: MBMarathonSpecificDay,
  paces: TrainingPaces,
  unit: Unit,
  locale: Locale,
  settings?: WorkoutSettings,
): StructuredWorkout {
  if (day.timed || day.sourceSteps)
    return buildMarathonWorkSteps(day, paces, unit, locale, settings);
  const ranges = getTrainingPaceRanges(paces);
  const repPace = paces.marathonPace;
  const repPaceRange = ranges.marathonPace;
  const timing = marathonTiming(day, repPace, paces.easy, settings);
  const distLabel = formatDistanceForUnit(day.distanceM, unit);
  const title =
    day.reps === 1 ? `${distLabel} @ MP` : `${day.reps} × ${distLabel} @ MP`;
  const paceStr = formatPaceAndSpeedNote(repPaceRange, unit);
  const totalStr = t(locale, 'plan.totalMinutes').replace(
    '{minutes}',
    String(timing.totalDurationMin),
  );
  const localizedNote = day.paceNote
    ? ` · ${settings ? formatMarathonPaceNote(day, unit, locale, true) : localizeMarathonBuildText(day.paceNote, locale)}`
    : '';

  return {
    title,
    notes:
      `${paceStr} · ${totalStr}${localizedNote}` +
      (settings ? ' · ' + stepNotes(timing, unit, locale) : ''),
    ...timing,
    reps: day.reps,
    repDistanceM: day.distanceM,
    repPaceSecPerKm: repPace,
    repPaceRange,
    recoverySec: day.recoverySeconds,
    easyPaceSecPerKm: paces.easy,
    easyPaceRange: ranges.easy,
    fitPaceRanges: paces.model === 'bakken' ? 'easy' : undefined,
    fiveKPaceSecPerKm: paces.fiveKSeconds / 5,
    steps: buildSteps({
      ...timing,
      reps: day.reps,
      repDistanceM: day.distanceM,
      repPaceSecPerKm: repPace,
      recoverySec: day.recoverySeconds,
      easyPaceSecPerKm: paces.easy,
    }),
  };
}

export function formatMarathonRepTime(
  seconds: number,
  compact = false,
): string {
  if (seconds % 60 !== 0) return formatSecMinSec(seconds);
  return compact ? `${seconds / 60}m` : `${seconds / 60} min`;
}

function buildMarathonWorkSteps(
  day: MBSubTDay | MBMarathonSpecificDay,
  paces: TrainingPaces,
  unit: Unit,
  locale: Locale,
  settings?: WorkoutSettings,
): StructuredWorkout {
  const { repSeconds, fasterThanMarathon } = day.timed ?? {};
  const source = day.kind === 'marathon_specific' ? day.sourceSteps : undefined;
  const ranges = getTrainingPaceRanges(paces);
  const repPace = marathonRepPace(day, paces);
  const repRange = fasterThanMarathon
    ? {
        minSecPerKm: paces.marathonPace / 1.02,
        maxSecPerKm: paces.marathonPace / 1.01,
      }
    : day.kind === 'subT'
      ? ranges[day.paceColumn]
      : ranges.marathonPace;
  const timing = marathonTiming(day, repPace, paces.easy, settings);
  const label =
    repSeconds === undefined
      ? formatDistanceForUnit(day.distanceM, unit)
      : formatMarathonRepTime(repSeconds);
  const repsLabel = day.reps > 1 ? `${day.reps} × ${label}` : label;
  const title = source?.goalPace
    ? `${repsLabel} · ${timedMarathonCopy[locale].goalPace}`
    : repsLabel;
  const easyStep = (
    kind: 'warmup' | 'recovery' | 'cooldown',
    durationSec: number,
    distanceM?: number,
  ): TimedWorkoutStep => ({
    kind,
    durationSec,
    distanceM,
    intensity: kind === 'recovery' ? 'rest' : kind,
    paceSecPerKm: paces.easy,
    paceRange: ranges.easy,
  });
  const steps = [easyStep('warmup', timing.warmupSec, timing.warmupDistanceM)];
  for (let i = 0; i < day.reps; i++) {
    const speedFactor = source?.speedFactors?.[i] ?? 1;
    const pace = repPace / speedFactor;
    steps.push({
      kind: 'work',
      intensity: 'active',
      durationSec: repSeconds ?? Math.round((day.distanceM * pace) / 1000),
      distanceM: repSeconds === undefined ? day.distanceM : undefined,
      paceSecPerKm: pace,
      paceRange: source?.goalPace
        ? undefined
        : {
            minSecPerKm: repRange.minSecPerKm / speedFactor,
            maxSecPerKm: repRange.maxSecPerKm / speedFactor,
          },
    });
    if (i < day.reps - 1 && day.recoverySeconds > 0) {
      steps.push(easyStep('recovery', day.recoverySeconds));
    }
  }
  steps.push(
    easyStep('cooldown', timing.cooldownSec, timing.cooldownDistanceM),
  );
  const paceNote = source?.goalPace
    ? timedMarathonCopy[locale].goalPace
    : steps
        .flatMap((step) =>
          step.kind === 'work' && step.paceRange
            ? [formatPaceAndSpeedNote(step.paceRange, unit)]
            : [],
        )
        .filter((_, i) => source?.speedFactors || i === 0)
        .join(' → ');
  const total = t(locale, 'plan.totalMinutes').replace(
    '{minutes}',
    String(Math.round(timing.totalDurationMin)),
  );
  const recovery =
    day.reps > 1 && day.recoverySeconds > 0
      ? `${t(locale, 'plan.stepRecoveryShort')} ${formatSecMinSec(day.recoverySeconds)}`
      : '';
  return {
    title,
    notes: [paceNote, recovery, stepNotes(timing, unit, locale), total]
      .filter(Boolean)
      .join(' · '),
    ...timing,
    reps: day.reps,
    repDurationSec: repSeconds,
    repDistanceM: repSeconds === undefined ? day.distanceM : undefined,
    repPaceSecPerKm: repPace,
    repPaceRange: source?.goalPace ? undefined : repRange,
    recoverySec: day.recoverySeconds,
    easyPaceSecPerKm: paces.easy,
    easyPaceRange: ranges.easy,
    fiveKPaceSecPerKm: paces.fiveKSeconds / 5,
    steps,
    expandedSteps: true,
  };
}

function buildModifiedTaperWorkout(
  day: TaperDay,
  paces: TrainingPaces,
  unit: Unit,
  locale: Locale,
  settings?: WorkoutSettings,
): StructuredWorkout {
  const ranges = getTrainingPaceRanges(paces);
  const mpLabel = formatPaceAndSpeedNote(ranges.marathonPace, unit);
  const localizedDesc = t(locale, day.description as TranslationKey).replace(
    /@ (?:MP|AM)/,
    `@ ${locale === 'fr' ? 'AM' : 'MP'} (${mpLabel})`,
  );

  let reps = 3;
  let repMin = 10;
  let repPace = paces.marathonPace;
  let repPaceRange = ranges.marathonPace;
  let recoverySec = 120;
  let totalDurationMin = 50;

  if (day.description === 'taper.desc.10k_taper_thursday') {
    reps = 6;
    repMin = 3;
    // This taper prescribes the book's 6-minute target for its 3-minute reps.
    const book =
      paces.model === 'bakken' ? getSubTPaces(paces.fiveKSeconds) : null;
    repPace = book?.rep6min ?? paces.rep6min;
    repPaceRange = book?.ranges.rep6min ?? ranges.rep6min;
    recoverySec = 60;
    totalDurationMin = 40;
  } else if (day.description === 'taper.desc.half_taper_thursday') {
    reps = 6;
    repMin = 3;
    repPace = paces.marathonPace;
    repPaceRange = ranges.marathonPace;
    recoverySec = 60;
    totalDurationMin = 40;
  } else if (day.description === 'taper.desc.3x6_mp_reduced') {
    reps = 3;
    repMin = 6;
    repPace = paces.marathonPace;
    repPaceRange = ranges.marathonPace;
    recoverySec = 90;
    totalDurationMin = 38;
  }

  const repDurationSec = repMin * 60;
  const workSec = reps * repDurationSec;
  const totalRecoverySec = Math.max(0, reps - 1) * recoverySec;
  const timing = workoutTiming(
    totalDurationMin,
    workSec,
    totalRecoverySec,
    paces.easy,
    settings,
  );

  return {
    title: `${reps} × ${repMin} min`,
    notes:
      localizedDesc +
      (settings
        ? ' · ' +
          t(locale, 'plan.totalMinutes').replace(
            '{minutes}',
            String(timing.totalDurationMin),
          ) +
          ' · ' +
          stepNotes(timing, unit, locale)
        : ''),
    ...timing,
    reps,
    repDurationSec,
    repPaceSecPerKm: repPace,
    repPaceRange,
    recoverySec,
    easyPaceSecPerKm: paces.easy,
    easyPaceRange: ranges.easy,
    fitPaceRanges: paces.model === 'bakken' ? 'easy' : undefined,
    fiveKPaceSecPerKm: paces.fiveKSeconds / 5,
    steps: buildSteps({
      ...timing,
      reps,
      repDurationSec,
      repPaceSecPerKm: repPace,
      recoverySec,
      easyPaceSecPerKm: paces.easy,
    }),
  };
}

export type StepBreakdownSource =
  | { kind: 'weekly_subT'; session: SubTSession }
  | { kind: 'marathon_subT'; day: MBSubTDay }
  | { kind: 'marathon_specific'; day: MBMarathonSpecificDay }
  | { kind: 'taper_modified'; day: TaperDay };

export interface SessionStepBreakdown {
  warmupLabel: string;
  cooldownLabel: string;
  distanceKm: number;
  warmupMin: number;
  cooldownMin: number;
  mainSetSummary: string;
  recoveryInterval: string | null;
  easyPace: string;
  repPace: string;
  totalDurationMin: number;
  progression?: string[];
}

/**
 * Compute UI-ready warm-up, main set, recovery, cool-down, and easy-pace
 * step breakdown using the same structured workout builders as exports.
 */
export function getSessionStepBreakdown(
  source: StepBreakdownSource,
  paces: TrainingPaces,
  unit: Unit,
  locale: Locale,
  displayMode: DisplayMode = 'road',
  settings?: WorkoutSettings,
): SessionStepBreakdown {
  let workout: StructuredWorkout;
  switch (source.kind) {
    case 'weekly_subT':
      workout = buildSubTStructuredWorkout(
        source.session,
        paces,
        unit,
        locale,
        settings,
      );
      break;
    case 'marathon_subT':
      workout = buildMarathonSubTWorkout(
        source.day,
        paces,
        unit,
        locale,
        settings,
      );
      break;
    case 'marathon_specific':
      workout = buildMarathonSpecificWorkout(
        source.day,
        paces,
        unit,
        locale,
        settings,
      );
      break;
    case 'taper_modified':
      workout = buildModifiedTaperWorkout(
        source.day,
        paces,
        unit,
        locale,
        settings,
      );
      break;
  }

  const easyRange =
    workout.easyPaceRange ?? getEasyPaceRange(workout.easyPaceSecPerKm);
  const repRange =
    workout.repPaceRange ?? getSubTPaceRange(workout.repPaceSecPerKm);
  const formatTarget = (range: PaceRange) =>
    displayMode === 'treadmill'
      ? `${formatSpeedRange(range, unit)} ${speedUnitLabel(unit)}`
      : `${formatPaceRange(range, unit)}${paceUnitSuffix(unit)}`;
  const recoveryInterval =
    workout.reps > 1 && workout.recoverySec > 0
      ? workout.recoverySecMax
        ? `${formatSecMinSec(workout.recoverySec)}–${formatSecMinSec(workout.recoverySecMax)}`
        : formatSecMinSec(workout.recoverySec)
      : null;

  return {
    warmupLabel: stepLabel(
      workout.warmupSec,
      workout.warmupDistanceM,
      unit,
      locale,
    ),
    cooldownLabel: stepLabel(
      workout.cooldownSec,
      workout.cooldownDistanceM,
      unit,
      locale,
    ),
    distanceKm: workout.expandedSteps
      ? workout.steps.reduce(
          (km, step) =>
            km +
            (step.distanceM !== undefined
              ? step.distanceM / 1000
              : step.durationSec / step.paceSecPerKm),
          0,
        )
      : workout.reps *
          (workout.repDistanceM
            ? workout.repDistanceM / 1000
            : (workout.repDurationSec ?? 0) / workout.repPaceSecPerKm) +
        (workout.warmupSec +
          workout.cooldownSec +
          (workout.reps - 1) * workout.recoverySec) /
          paces.easy,
    warmupMin: Math.round(workout.warmupSec / 60),
    cooldownMin: Math.round(workout.cooldownSec / 60),
    mainSetSummary: workout.title,
    recoveryInterval,
    easyPace: formatTarget(easyRange),
    repPace:
      source.kind === 'marathon_specific' && source.day.sourceSteps?.goalPace
        ? ''
        : formatTarget(repRange),
    totalDurationMin: workout.totalDurationMin,
    ...(workout.expandedSteps &&
    source.kind === 'marathon_specific' &&
    source.day.sourceSteps?.speedFactors
      ? {
          progression: workout.steps
            .filter((step) => step.kind === 'work')
            .flatMap((step) =>
              step.paceRange ? [formatTarget(step.paceRange)] : [],
            ),
        }
      : {}),
  };
}

// ---------------------------------------------------------------------------
// Schedule builders
// ---------------------------------------------------------------------------

export function scheduleWorkout(
  w: Workout,
  paces: TrainingPaces,
  unit: Unit,
  locale: Locale,
  date: string,
): ScheduledSession {
  const workout = buildCustomWorkout(w, paces, unit, locale);
  return {
    standalone: true,
    date,
    week: 1,
    phase: '',
    dayOfWeek: DAYS_OF_WEEK[(new Date(date + 'T12:00:00').getDay() + 6) % 7],
    kind: 'custom',
    title: workout.title,
    notes: workout.notes,
    durationMin: workout.totalDurationMin,
    workout,
  };
}

export function buildCustomWorkout(
  w: Workout,
  paces: TrainingPaces,
  unit: Unit,
  locale: Locale,
): StructuredWorkout {
  const { groups, totalMinutes } = workoutVolume(w, paces);
  const first = groups[0].steps[0];
  const c = workoutText[locale];
  const describe = (s: import('./custom-workouts').Segment) =>
    s.amount +
    ' ' +
    s.measure +
    ' @ ' +
    (s.relative
      ? s.relative.percent +
        '% ' +
        (s.relative.reference === 'LT' ? c.threshold : s.relative.reference) +
        ' · '
      : '') +
    (s.hrZone
      ? c.hr + ' Z' + s.hrZone
      : formatPace(s.pace, unit) +
        (s.endPace ? ' → ' + formatPace(s.endPace, unit) : '') +
        paceUnitSuffix(unit));
  const notes = [
    w.warmup && t(locale, 'plan.stepWarmup') + ' ' + w.warmup + ' min',
    ...w.blocks.map(
      (b) =>
        (b.sets > 1 ? b.sets + ' × ' : '') +
        b.reps +
        ' × (' +
        b.steps
          .map((s) => (s.kind === 'recovery' ? c.rest + ' ' : '') + describe(s))
          .join(' / ') +
        ')' +
        (b.sets > 1 && b.gap.amount
          ? ' · ' + c.between + ' ' + describe(b.gap)
          : ''),
    ),
    w.cooldown && t(locale, 'plan.stepCooldown') + ' ' + w.cooldown + ' min',
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    groups,
    title: w.name,
    notes,
    totalDurationMin: totalMinutes,
    warmupSec: w.warmup * 60,
    cooldownSec: w.cooldown * 60,
    reps: groups[0].reps,
    repPaceSecPerKm: first.pace,
    easyPaceSecPerKm: paces.easy,
    recoverySec: 0,
    fiveKPaceSecPerKm: paces.fiveKSeconds / 5,
    steps: groups.flatMap((g) =>
      g.steps.map((s) => ({
        kind: s.kind,
        intensity: s.kind === 'work' ? ('active' as const) : ('rest' as const),
        paceSecPerKm: s.pace,
        distanceM: s.meters,
        durationSec: s.meters === undefined ? s.seconds : undefined,
      })),
    ),
  };
}

/** Build a dated schedule for a repeating weekly plan (1 week or 6 weeks). */
export function buildWeeklySchedule(
  weekly: WeeklyPlan,
  paces: TrainingPaces,
  options: {
    startDate: string;
    weeks: number;
    replacements?: Replacements;
    datedOverrides?: DatedSessionOverrides;
    unit: Unit;
    locale: Locale;
    settings?: WorkoutSettings;
  },
): ScheduledSession[] {
  const { unit, locale } = options;
  const start = normalizeIsoDate(options.startDate, getUpcomingMonday());
  const weeks = Math.max(1, Math.round(options.weeks));
  const firstDay = (new Date(start + 'T12:00:00').getDay() + 6) % 7;
  const phase = formatWeeklyPlanLabel(weekly.label, locale);
  const sessions: ScheduledSession[] = [];

  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d);
      const dayIndex = (firstDay + d) % 7;
      const dayOfWeek = DAYS_OF_WEEK[dayIndex];
      const baseDay = weekly.days[dayIndex];
      const day = options.datedOverrides
        ? applyDatedOverrideToDay(baseDay, date, options.datedOverrides, paces)
        : baseDay;
      for (const { session, part } of splitThresholdDay(day)) {
        if (session.kind === 'rest') {
          sessions.push({
            date,
            week: w + 1,
            phase,
            dayOfWeek,
            kind: 'rest',
            title: t(locale, 'session.rest'),
            notes: '',
            durationMin: 0,
          });
        } else if (session.kind === 'easy' && session.xSession) {
          const workout = buildCustomWorkout(
            makeXSession(paces, session.xSessionReps),
            paces,
            unit,
            locale,
          );
          sessions.push({
            date,
            week: w + 1,
            phase,
            dayOfWeek,
            kind: 'custom',
            title: workout.title,
            notes: workout.notes,
            durationMin: workout.totalDurationMin,
            workout,
          });
        } else if (session.kind === 'easy') {
          const title = `${t(locale, 'plan.easyRun')} · ${session.durationMin} min`;
          const workout = buildEasyStructuredWorkout(
            title,
            session.durationMin,
            paces,
            unit,
          );
          sessions.push({
            date,
            week: w + 1,
            phase,
            dayOfWeek,
            kind: 'easy',
            title,
            notes: workout.notes,
            durationMin: session.durationMin,
            workout,
          });
        } else if (session.kind === 'double') {
          const dbl = session as DoubleDaySession;
          const amLabel = t(locale, 'plan.morning');
          const pmLabel = t(locale, 'plan.afternoon');
          const amTitle = `${amLabel} ${t(locale, 'plan.easyRun')} · ${dbl.morning.durationMin} min`;
          const pmTitle = `${pmLabel} ${t(locale, 'plan.easyRun')} · ${dbl.afternoon.durationMin} min`;
          const amWorkout = buildEasyStructuredWorkout(
            amTitle,
            dbl.morning.durationMin,
            paces,
            unit,
          );
          const pmWorkout = buildEasyStructuredWorkout(
            pmTitle,
            dbl.afternoon.durationMin,
            paces,
            unit,
          );
          sessions.push(
            {
              date,
              week: w + 1,
              phase,
              dayOfWeek,
              kind: 'easy',
              slot: 'AM',
              title: amTitle,
              notes: amWorkout.notes,
              durationMin: dbl.morning.durationMin,
              workout: amWorkout,
            },
            {
              date,
              week: w + 1,
              phase,
              dayOfWeek,
              kind: 'easy',
              slot: 'PM',
              title: pmTitle,
              notes: pmWorkout.notes,
              durationMin: dbl.afternoon.durationMin,
              workout: pmWorkout,
            },
          );
        } else {
          const replacement = part ? undefined : options.replacements?.[date];
          const workout = replacement
            ? buildCustomWorkout(replacement, paces, unit, locale)
            : buildSubTStructuredWorkout(
                session,
                paces,
                unit,
                locale,
                options.settings,
              );
          sessions.push({
            date,
            week: w + 1,
            phase,
            dayOfWeek,
            kind: replacement ? 'custom' : 'subT',
            title: part
              ? `${t(locale, `plan.${part}`)} ${workout.title}`
              : workout.title,
            ...(part
              ? { slot: part === 'morning' ? ('AM' as const) : ('PM' as const) }
              : {}),
            notes: workout.notes,
            durationMin: workout.totalDurationMin,
            workout,
          });
        }
      }
    }
  }
  return sessions;
}

/** Build a 1-week dated schedule for a TaperPlan (10K or Half Marathon). */
export function buildTaperSchedule(
  taperPlan: TaperPlan,
  weekly: WeeklyPlan,
  paces: TrainingPaces,
  options: {
    startDate: string;
    unit: Unit;
    locale: Locale;
    settings?: WorkoutSettings;
    scheduleOptions?: ScheduleOptions;
  },
): ScheduledSession[] {
  const { unit, locale } = options;
  const adapted = adaptTaperPlan(taperPlan, weekly, options.scheduleOptions);
  const start = normalizeIsoDate(options.startDate, getUpcomingMonday());
  const firstDay = (new Date(start + 'T12:00:00').getDay() + 6) % 7;
  const phase = t(
    locale,
    taperPlan.race === '10k' ? 'export.scopeTaper10k' : 'export.scopeTaperHalf',
  );

  return Array.from({ length: 7 }, (_, idx) => {
    const date = addDays(start, idx);
    const dayIndex = (firstDay + idx) % 7;
    const dayOfWeek = DAYS_OF_WEEK[dayIndex];
    const d = adapted.days[dayIndex];

    if (d.resolvedKind === 'rest') {
      return {
        date,
        week: 1,
        phase,
        dayOfWeek,
        kind: 'rest',
        title: t(locale, 'session.rest'),
        notes: '',
        durationMin: 0,
      };
    }

    if (d.resolvedKind === 'easy_normal' || d.resolvedKind === 'easy_shorter') {
      const durationMin = d.durationMin ?? 0;
      const title = `${t(locale, 'plan.easyRun')} · ${durationMin} min`;
      const extraNote = t(locale, d.description as TranslationKey);
      const workout = buildEasyStructuredWorkout(
        title,
        durationMin,
        paces,
        unit,
        extraNote,
      );
      return {
        date,
        week: 1,
        phase,
        dayOfWeek,
        kind: 'easy',
        title,
        notes: workout.notes,
        durationMin,
        workout,
      };
    }

    if (d.resolvedKind === 'subt_normal' && d.subTSession) {
      const workout = buildSubTStructuredWorkout(
        d.subTSession,
        paces,
        unit,
        locale,
        options.settings,
      );
      return {
        date,
        week: 1,
        phase,
        dayOfWeek,
        kind: 'subT',
        title: workout.title,
        notes: workout.notes,
        durationMin: workout.totalDurationMin,
        workout,
      };
    }

    if (d.resolvedKind === 'subt_modified') {
      const workout = buildModifiedTaperWorkout(
        d,
        paces,
        unit,
        locale,
        options.settings,
      );
      return {
        date,
        week: 1,
        phase,
        dayOfWeek,
        kind: 'subT',
        title: workout.title,
        notes: workout.notes,
        durationMin: workout.totalDurationMin,
        workout,
      };
    }

    // Race day
    const raceTitle =
      taperPlan.race === '10k'
        ? t(locale, 'distance.10K')
        : taperPlan.race === 'half'
          ? t(locale, 'distance.21K')
          : t(locale, 'distance.42K');
    return {
      date,
      week: 1,
      phase,
      dayOfWeek,
      kind: 'race',
      title: `${t(locale, 'session.race')}: ${raceTitle}`,
      notes: t(locale, 'taper.desc.race'),
      durationMin: 0,
    };
  });
}

/** Keep the exported weeks anchored to race day, including shortened builds. */
export function buildMarathonSchedule(
  paces: TrainingPaces,
  options: {
    marathonDate: string;
    marathonWeeks?: number;
    scheduleOptions?: ScheduleOptions;
    timedWork?: MarathonPlanOptions['timedWork'];
    unit: Unit;
    locale: Locale;
    settings?: WorkoutSettings;
  },
): ScheduledSession[] {
  const { unit, locale } = options;
  const weeks = buildMarathonPlan(options.marathonWeeks, {
    ...options.scheduleOptions,
    marathonPaceSecondsPerKm: paces.marathonPace,
    timedWork: options.timedWork,
    settings: options.settings,
  });
  const buildStartDate = getBuildStartDate(options.marathonDate, weeks.length);
  const defaultStart = buildStartDate
    ? formatIsoDate(buildStartDate)
    : getUpcomingMonday();
  const start = defaultStart;
  const sessions: ScheduledSession[] = [];

  for (const week of weeks) {
    const phase = localizeMarathonBuildText(week.label, locale);
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, (week.weekNumber - 1) * 7 + d);
      const dayOfWeek =
        DAYS_OF_WEEK[(new Date(date + 'T12:00:00').getDay() + 6) % 7];
      const day: MarathonBuildDay = week.days[d];

      if (day.kind === 'rest') {
        sessions.push({
          date,
          week: week.weekNumber,
          phase,
          dayOfWeek,
          kind: 'rest',
          title: t(locale, 'session.rest'),
          notes: '',
          durationMin: 0,
        });
      } else if (day.kind === 'easy') {
        const title = `${t(locale, 'plan.easyRun')} · ${day.durationMin} min`;
        const workout = buildEasyStructuredWorkout(
          title,
          day.durationMin,
          paces,
          unit,
          day.distanceLabel,
        );
        sessions.push({
          date,
          week: week.weekNumber,
          phase,
          dayOfWeek,
          kind: 'easy',
          title,
          notes: workout.notes,
          durationMin: day.durationMin,
          workout,
        });
      } else if (day.kind === 'subT') {
        const workout = buildMarathonSubTWorkout(
          day,
          paces,
          unit,
          locale,
          options.settings,
        );
        sessions.push({
          date,
          week: week.weekNumber,
          phase,
          dayOfWeek,
          kind: 'subT',
          title: workout.title,
          notes: workout.notes,
          durationMin: workout.totalDurationMin,
          workout,
        });
      } else if (day.kind === 'marathon_specific') {
        const workout = buildMarathonSpecificWorkout(
          day,
          paces,
          unit,
          locale,
          options.settings,
        );
        sessions.push({
          date,
          week: week.weekNumber,
          phase,
          dayOfWeek,
          kind: 'marathon_specific',
          title: workout.title,
          notes: workout.notes,
          durationMin: workout.totalDurationMin,
          workout,
        });
      } else {
        const distLabel = formatDistanceForUnit(day.distanceM, unit);
        const raceName = localizeMarathonBuildText(day.raceName, locale);
        const altNote = day.alternativeNote
          ? localizeMarathonBuildText(day.alternativeNote, locale)
          : '';
        sessions.push({
          date,
          week: week.weekNumber,
          phase,
          dayOfWeek,
          kind: 'race',
          title: `${raceName} (${distLabel})`,
          notes: altNote,
          durationMin: options.timedWork
            ? estimateRaceDurationMin(day, paces.marathonPace)
            : 0,
        });
      }
    }
  }

  return sessions;
}

// ---------------------------------------------------------------------------
// Format 1: Intervals.icu structured workout text
// ---------------------------------------------------------------------------

const SITE_URL = 'https://norwegian-singles.app';
const SUPPORT_URL = 'https://buymeacoffee.com/jramosg';

function formatExportAttribution(planUrl?: string): string {
  const url = planUrl || SITE_URL;
  return `Norwegian Singles: ${url} · Support: ${SUPPORT_URL}`;
}

function formatIntervalsAttributionComment(planUrl?: string): string {
  const url = planUrl || SITE_URL;
  return `# Norwegian Singles: ${url} | Support: ${SUPPORT_URL}`;
}

function formatIntervalsIcuWorkoutBody(
  workout: StructuredWorkout,
  unit: Unit,
): string {
  const suffix = `${paceUnitSuffix(unit)} Pace`;
  if (workout.expandedSteps) {
    return workout.steps
      .map((step) => {
        const length =
          step.distanceM === undefined
            ? formatIntervalsDuration(step.durationSec)
            : formatEasyDistance(step.distanceM, unit);
        const target = step.paceRange
          ? ` ${formatPaceRange(step.paceRange, unit, '-')}${suffix}`
          : '';
        return `- ${length}${target} intensity=${step.intensity}`;
      })
      .join('\n');
  }
  const easyRange =
    workout.easyPaceRange ?? getEasyPaceRange(workout.easyPaceSecPerKm);
  const workRange =
    workout.repPaceRange ?? getSubTPaceRange(workout.repPaceSecPerKm);
  const easyPace = `${formatPaceRange(easyRange, unit, '-')}${suffix}`;
  const workPace = `${formatPaceRange(workRange, unit, '-')}${suffix}`;
  const lines: string[] = [];

  if (workout.warmupSec > 0) {
    lines.push('Warmup');
    lines.push(
      `- ${workout.warmupDistanceM ? formatEasyDistance(workout.warmupDistanceM, unit) : formatIntervalsDuration(workout.warmupSec)} ${easyPace} intensity=warmup`,
    );
    lines.push('');
  }

  const workTarget =
    workout.repDistanceM !== undefined
      ? formatDistanceForUnit(workout.repDistanceM, unit, true)
      : formatIntervalsDuration(workout.repDurationSec ?? 600);

  if (workout.groups) {
    for (const g of workout.groups) {
      lines.push(g.reps > 1 ? 'Main Set ' + g.reps + 'x' : 'Main Set');
      for (const s of g.steps) {
        const target =
          s.meters === undefined
            ? formatIntervalsDuration(s.seconds)
            : s.measure === 'mi'
              ? s.amount + 'mi'
              : s.amount / 1000 + 'km';
        lines.push(
          '- ' +
            target +
            ' ' +
            (s.hrZone
              ? 'Z' + s.hrZone + ' HR'
              : formatPace(s.pace, unit) + suffix) +
            ' intensity=' +
            (s.kind === 'work' ? 'active' : 'rest'),
        );
      }
      lines.push('');
    }
    lines.pop();
  } else {
    if (workout.reps > 1) {
      lines.push(`Main Set ${workout.reps - 1}x`);
      lines.push(`- ${workTarget} ${workPace} intensity=active`);
      if (workout.recoverySec > 0) {
        lines.push(
          `- ${formatIntervalsDuration(workout.recoverySec)} intensity=rest`,
        );
      }
      lines.push('');
    }
    lines.push('Main Set');
    lines.push(`- ${workTarget} ${workPace} intensity=active`);
  }
  if (workout.cooldownSec > 0) {
    lines.push('');
    lines.push('Cooldown');
    lines.push(
      `- ${workout.cooldownDistanceM ? formatEasyDistance(workout.cooldownDistanceM, unit) : formatIntervalsDuration(workout.cooldownSec)} ${easyPace} intensity=cooldown`,
    );
  }

  return lines.join('\n');
}

/**
 * Serialize a single StructuredWorkout into Intervals.icu workout builder syntax
 * with `intensity=` step labels for Garmin/COROS watch sync.
 */
export function generateIntervalsIcuWorkout(
  workout: StructuredWorkout,
  unit: Unit,
  options?: { planUrl?: string },
): string {
  return `${formatIntervalsIcuWorkoutBody(workout, unit)}\n\n${formatIntervalsAttributionComment(options?.planUrl)}`;
}

/**
 * Serialize all non-rest sessions in a schedule to Intervals.icu text.
 */
export function generateIntervalsIcuSchedule(
  sessions: ScheduledSession[],
  unit: Unit,
  locale: Locale,
  options?: { planUrl?: string },
): string {
  const blocks: string[] = [];

  for (const session of sessions) {
    if (session.kind === 'rest') continue;
    const dayName = localizedDayName(session.dayOfWeek, locale);
    const header = `# ${session.date} — ${dayName}: ${session.title}`;
    if (session.workout) {
      blocks.push(
        `${header}\n${formatIntervalsIcuWorkoutBody(session.workout, unit)}`,
      );
    } else {
      const noteLine = session.notes ? `\n# ${session.notes}` : '';
      blocks.push(`${header}${noteLine}`);
    }
  }

  if (blocks.length === 0) return '';
  return `${blocks.join('\n\n---\n\n')}\n\n${formatIntervalsAttributionComment(options?.planUrl)}`;
}

export interface IntervalsIcuEventPayload {
  category: 'WORKOUT';
  start_date_local: string;
  type: 'Run';
  name: string;
  description: string;
  external_id: string;
}

/**
 * Serialize structured ScheduledSession workouts into Intervals.icu bulk
 * WORKOUT event payloads with scope-independent deterministic external_id
 * values so overlapping re-syncs update existing workouts without duplicates.
 */
export function buildIntervalsIcuEvents(
  sessions: ScheduledSession[],
  options: {
    unit: Unit;
  },
): IntervalsIcuEventPayload[] {
  const { unit } = options;
  const dateSlotCounts = new Map<string, number>();
  const usedIds = new Set<string>();
  const events: IntervalsIcuEventPayload[] = [];

  for (const session of sessions) {
    if (!session.workout) continue;

    const slotIdx = dateSlotCounts.get(session.date) ?? 0;
    dateSlotCounts.set(session.date, slotIdx + 1);

    const slotTag = session.slot ? session.slot.toLowerCase() : String(slotIdx);
    let externalId = session.standalone
      ? `nsm-builder-${session.date}`
      : `nsm-${session.date}-${slotTag}`;
    if (usedIds.has(externalId)) {
      let suffix = 2;
      while (usedIds.has(`${externalId}-${suffix}`)) {
        suffix++;
      }
      externalId = `${externalId}-${suffix}`;
    }
    usedIds.add(externalId);

    events.push({
      category: 'WORKOUT',
      start_date_local: `${session.date}T${String(session.startHour ?? 0).padStart(2, '0')}:00:00`,
      type: 'Run',
      name: session.title,
      description: generateIntervalsIcuWorkout(session.workout, unit),
      external_id: externalId,
    });
  }

  return events;
}

// ---------------------------------------------------------------------------
// Format 2: RFC 5545 .ics iCalendar
// ---------------------------------------------------------------------------

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

const utf8Encoder = new TextEncoder();

/**
 * Fold a single RFC 5545 content line so no line exceeds 75 UTF-8 octets,
 * never splitting multi-byte UTF-8 characters.
 */
export function foldIcsLine(line: string): string {
  if (utf8Encoder.encode(line).length <= 75) return line;

  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = 75;

  for (const char of line) {
    const charBytes = utf8Encoder.encode(char).length;
    if (currentBytes + charBytes > limit && current.length > 0) {
      chunks.push(current);
      current = char;
      currentBytes = charBytes;
      limit = 74; // continuation lines have a leading space (1 octet)
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }
  if (current.length > 0) chunks.push(current);

  return chunks.join('\r\n ');
}

function compactIsoDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

/**
 * Generate a valid RFC 5545 .ics iCalendar string with CRLF line endings,
 * 75-octet folded lines, and deterministic UIDs.
 */
export function generateIcs(
  sessions: ScheduledSession[],
  options: {
    scope: ExportScope;
    unit: Unit;
    locale: Locale;
    calendarName?: string;
    planUrl?: string;
  },
): string {
  const { scope, unit, locale } = options;
  const planUrl = options.planUrl || SITE_URL;
  const attribution = formatExportAttribution(planUrl);
  const calName =
    options.calendarName ??
    (scope === 'marathon_15w'
      ? t(locale, 'marathon.calendarName')
      : t(locale, 'export.calendarName'));

  const dtstamp =
    new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Norwegian Singles//Training Plan//EN',
    'CALSCALE:GREGORIAN',

    `X-WR-CALNAME:${escapeIcsText(calName)}`,
  ];

  const dateSlotCounts = new Map<string, number>();
  const activeSessions = sessions.filter((s) => s.kind !== 'rest');
  const isMultiWeek = new Set(activeSessions.map((s) => s.week)).size > 1;

  for (let idx = 0; idx < activeSessions.length; idx++) {
    const session = activeSessions[idx];

    const slotIdx = dateSlotCounts.get(session.date) ?? 0;
    dateSlotCounts.set(session.date, slotIdx + 1);

    const uid = `nsm-${session.standalone ? 'builder' : scope}-${session.date}-${slotIdx}@norwegian-singles.app`;
    const dtStart = compactIsoDate(session.date);
    const dtEnd = compactIsoDate(addDays(session.date, 1));

    const summaryRange =
      session.workout &&
      !session.workout.expandedSteps &&
      !session.workout.groups
        ? (session.workout.repPaceRange ??
          getSubTPaceRange(session.workout.repPaceSecPerKm))
        : null;
    const summaryPace = summaryRange
      ? ` @ ${formatPaceRange(summaryRange, unit)}${paceUnitSuffix(unit)}`
      : '';
    const summary = `${session.title}${summaryPace}`;

    const isFirst = idx === 0;
    const isLast = idx === activeSessions.length - 1;
    const isWeeklySummaryDay =
      isMultiWeek && (isLast || activeSessions[idx + 1].week !== session.week);
    const isMilestone = isFirst || isLast || isWeeklySummaryDay;

    const descParts: string[] = [];
    if (session.phase) {
      descParts.push(
        `${t(locale, 'plan.week')} ${session.week} — ${session.phase}`,
      );
    }
    if (session.notes) {
      descParts.push(session.notes);
    }
    if (isMilestone) {
      descParts.push(attribution);
    }

    const description = descParts.join('\n');

    lines.push(
      'BEGIN:VEVENT',
      'TRANSP:TRANSPARENT',
      `UID:${uid}`,
      `DTSTAMP:${dtstamp}`,
      ...(session.startHour !== undefined
        ? [
            `DTSTART:${dtStart}T${String(session.startHour).padStart(2, '0')}0000`,
            `DURATION:PT${Math.round(session.durationMin * 60)}S`,
          ]
        : [`DTSTART;VALUE=DATE:${dtStart}`, `DTEND;VALUE=DATE:${dtEnd}`]),
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      `URL:${planUrl}`,
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

// ---------------------------------------------------------------------------
// Format 3: Zwift .zwo XML
// ---------------------------------------------------------------------------

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Convert a pace (s/km) into a relative speed fraction vs threshold pace. */
function paceToRelativePower(
  paceSecPerKm: number,
  fiveKPaceSecPerKm: number,
): string {
  if (paceSecPerKm <= 0 || fiveKPaceSecPerKm <= 0) return '0.80';
  const ratio = fiveKPaceSecPerKm / paceSecPerKm;
  return ratio.toFixed(2);
}

/**
 * Generate a Zwift .zwo XML workout file for a StructuredWorkout.
 */
export function generateZwo(
  workout: StructuredWorkout,
  unit: Unit,
  options?: { planUrl?: string },
): string {
  const repRange =
    workout.repPaceRange ?? getSubTPaceRange(workout.repPaceSecPerKm);
  const repPaceStr = `${formatPaceRange(repRange, unit)}${paceUnitSuffix(unit)}`;
  const repSpeedStr = `${formatSpeedRange(repRange, unit)} ${speedUnitLabel(unit)}`;
  const name =
    workout.groups || workout.expandedSteps
      ? workout.title
      : `${workout.title} (${repPaceStr} · ${repSpeedStr})`;
  const easyPower = paceToRelativePower(
    workout.easyPaceSecPerKm,
    workout.fiveKPaceSecPerKm,
  );
  const workPower = paceToRelativePower(
    workout.repPaceSecPerKm,
    workout.fiveKPaceSecPerKm,
  );
  const offPower = easyPower;

  const onDuration =
    workout.repDurationSec !== undefined
      ? Math.round(workout.repDurationSec)
      : Math.max(
          60,
          Math.round(
            ((workout.repDistanceM ?? 1000) / 1000) * workout.repPaceSecPerKm,
          ),
        );

  const stepLines: string[] = [];
  if (workout.expandedSteps) {
    for (const step of workout.steps) {
      const power = paceToRelativePower(
        step.paceSecPerKm,
        workout.fiveKPaceSecPerKm,
      );
      const duration = `Duration="${Math.round(step.durationSec)}"`;
      if (!step.paceRange) {
        stepLines.push(`    <FreeRide ${duration} FlatRoad="1"/>`);
      } else if (step.kind === 'warmup' || step.kind === 'cooldown') {
        const tag = step.kind === 'warmup' ? 'Warmup' : 'Cooldown';
        stepLines.push(
          `    <${tag} ${duration} PowerLow="${power}" PowerHigh="${power}" pace="1"/>`,
        );
      } else {
        stepLines.push(
          `    <SteadyState ${duration} Power="${power}" pace="1"/>`,
        );
      }
    }
  } else {
    if (workout.warmupSec > 0) {
      stepLines.push(
        `    <Warmup Duration="${Math.round(workout.warmupSec)}" PowerLow="${offPower}" PowerHigh="${easyPower}" pace="1"/>`,
      );
    }

    if (workout.groups) {
      for (const g of workout.groups) {
        const power = (pace: number) =>
          paceToRelativePower(pace, workout.fiveKPaceSecPerKm);
        const [a, b] = g.steps;
        if (g.steps.length === 2) {
          stepLines.push(
            `    <IntervalsT Repeat="${g.reps}" OnDuration="${Math.round(a.seconds)}" OffDuration="${Math.round(b.seconds)}" OnPower="${power(a.pace)}" OffPower="${power(b.pace)}" pace="1"/>`,
          );
        } else
          for (let i = 0; i < g.reps; i++)
            for (const s of g.steps)
              stepLines.push(
                `    <SteadyState Duration="${Math.round(s.seconds)}" Power="${power(s.pace)}" pace="1"/>`,
              );
      }
    } else {
      if (workout.reps > 1) {
        stepLines.push(
          `    <IntervalsT Repeat="${workout.reps - 1}" OnDuration="${onDuration}" OffDuration="${Math.max(0, Math.round(workout.recoverySec))}" OnPower="${workPower}" OffPower="${offPower}" pace="1"/>`,
        );
      }

      stepLines.push(
        `    <SteadyState Duration="${onDuration}" Power="${workPower}" pace="1"/>`,
      );
    }
    if (workout.cooldownSec > 0) {
      stepLines.push(
        `    <Cooldown Duration="${Math.round(workout.cooldownSec)}" PowerLow="${easyPower}" PowerHigh="${offPower}" pace="1"/>`,
      );
    }
  }

  const attribution = formatExportAttribution(options?.planUrl);
  const description = workout.notes
    ? `${workout.notes}\n\n${attribution}`
    : attribution;

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<workout_file>',
    '  <author>Norwegian Singles</author>',
    `  <name>${escapeXml(name)}</name>`,
    `  <description>${escapeXml(description)}</description>`,
    '  <sportType>run</sportType>',
    '  <durationType>time</durationType>',
    `  <thresholdSecPerKm>${workout.fiveKPaceSecPerKm}</thresholdSecPerKm>`,
    '  <tags>',
    '    <tag name="NSM"/>',
    workout.groups
      ? '    <tag name="Intervals"/>'
      : '    <tag name="Sub-Threshold"/>',
    '  </tags>',
    '  <workout>',
    ...stepLines,
    '  </workout>',
    '</workout_file>',
    '',
  ].join('\n');
}

/**
 * Pick the primary structured Sub-T (or marathon-specific) workout from a schedule
 * for single-file .zwo export.
 */
export function selectPrimaryWorkoutForZwo(
  sessions: ScheduledSession[],
): StructuredWorkout | null {
  const keySession =
    sessions.find(
      (s) =>
        (s.kind === 'custom' ||
          s.kind === 'subT' ||
          s.kind === 'marathon_specific') &&
        s.workout,
    ) ?? sessions.find((s) => s.workout);
  return keySession?.workout ?? null;
}

// ---------------------------------------------------------------------------
// Format 4: Localized CSV
// ---------------------------------------------------------------------------

function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Generate an RFC 4180 CSV schedule using the localized export.week through
 * export.notes headers from src/i18n/app-ui.ts.
 */
export function generateCsv(
  sessions: ScheduledSession[],
  locale: Locale,
  options?: { planUrl?: string },
): string {
  const attribution = formatExportAttribution(options?.planUrl);
  const headers = [
    t(locale, 'export.week'),
    t(locale, 'export.phase'),
    t(locale, 'export.date'),
    t(locale, 'export.day'),
    t(locale, 'export.kind'),
    t(locale, 'export.session'),
    t(locale, 'export.notes'),
  ];

  const rows: string[][] = [headers];

  for (let i = 0; i < sessions.length; i++) {
    const session = sessions[i];
    const isLast = i === sessions.length - 1;
    const notes = isLast
      ? session.notes
        ? `${session.notes} | ${attribution}`
        : attribution
      : session.notes;
    rows.push([
      String(session.week),
      session.phase,
      session.date,
      localizedDayName(session.dayOfWeek, locale),
      localizedKindLabel(session.kind, locale),
      session.title,
      notes,
    ]);
  }

  return `${rows.map((row) => row.map(escapeCsvField).join(',')).join('\r\n')}\r\n`;
}

// ---------------------------------------------------------------------------
// Format 5: Deterministic filenames & ZIP bundles (.fit / .zwo)
// ---------------------------------------------------------------------------

/** Convert a workout title into a URL- and watch-filesystem-safe ASCII slug. */
export function slugifyWorkoutTitle(title: string): string {
  const slug = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/×/g, 'x')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/, '');
  return slug || 'workout';
}

/**
 * Build a deterministic workout filename: YYYY-MM-DD[-AM|-PM]-<slug>.<ext>
 */
export function buildWorkoutEntryFilename(
  session: Pick<ScheduledSession, 'date' | 'slot' | 'title'>,
  ext: 'fit' | 'zwo',
): string {
  const parts = [session.date];
  if (session.slot) {
    parts.push(session.slot);
  }
  parts.push(slugifyWorkoutTitle(session.title));
  return `${parts.join('-')}.${ext}`;
}

function buildUniqueEntryFilename(
  session: Pick<ScheduledSession, 'date' | 'slot' | 'title'>,
  ext: 'fit' | 'zwo',
  usedNames: Set<string>,
): string {
  const baseName = buildWorkoutEntryFilename(session, ext);
  if (!usedNames.has(baseName)) {
    usedNames.add(baseName);
    return baseName;
  }
  const stem = baseName.slice(0, -(ext.length + 1));
  let counter = 2;
  let candidate = `${stem}-${counter}.${ext}`;
  while (usedNames.has(candidate)) {
    counter++;
    candidate = `${stem}-${counter}.${ext}`;
  }
  usedNames.add(candidate);
  return candidate;
}

/**
 * Build an uncompressed ZIP archive containing one .fit file per structured
 * workout in the schedule.
 *
 * Binary FIT files and FIT ZIP archives intentionally remain unmarked (no
 * extra README or archive comment) so users can drop all extracted `.fit`
 * files straight into a Garmin watch's `GARMIN/NewFiles/` directory.
 */
export function generateFitZip(
  sessions: ScheduledSession[],
  timestamp?: Date,
): Uint8Array {
  const usedNames = new Set<string>();
  const entries: ZipEntry[] = [];
  for (const session of sessions) {
    if (!session.workout) continue;
    entries.push({
      name: buildUniqueEntryFilename(session, 'fit', usedNames),
      data: generateFitWorkout(session.workout, { timestamp }),
    });
  }
  return createZipArchive(entries, timestamp);
}

/**
 * Build an uncompressed ZIP archive containing one .zwo file per structured
 * workout in the schedule. Each `.zwo` entry embeds the encoded plan URL and
 * support attribution inside its XML `<description>`.
 */
export function generateZwoZip(
  sessions: ScheduledSession[],
  unit: Unit,
  timestampOrOptions?: Date | { timestamp?: Date; planUrl?: string },
): Uint8Array {
  const timestamp =
    timestampOrOptions instanceof Date
      ? timestampOrOptions
      : timestampOrOptions?.timestamp;
  const planUrl =
    timestampOrOptions instanceof Date
      ? undefined
      : timestampOrOptions?.planUrl;
  const usedNames = new Set<string>();
  const entries: ZipEntry[] = [];
  for (const session of sessions) {
    if (!session.workout) continue;
    entries.push({
      name: buildUniqueEntryFilename(session, 'zwo', usedNames),
      data: generateZwo(session.workout, unit, { planUrl }),
    });
  }
  return createZipArchive(entries, timestamp);
}

// ---------------------------------------------------------------------------
// Browser file download helpers
// ---------------------------------------------------------------------------

function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Trigger a client-side text file download using Blob and URL.createObjectURL. */
export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string,
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  triggerBlobDownload(filename, new Blob([content], { type: mimeType }));
}

/** Trigger a client-side binary file download using Blob and URL.createObjectURL. */
export function downloadBinaryFile(
  filename: string,
  data: Uint8Array,
  mimeType: string,
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  triggerBlobDownload(filename, new Blob([copy], { type: mimeType }));
}
