/**
 * Pure computation helpers for the live calculator preview panel.
 * Always derives paces from the authoritative plan-generator / NSA table / VDOT engine
 * so there are zero hardcoded pace strings anywhere in the UI.
 */

import {
  DISTANCE_METERS,
  MIN_CUSTOM_DISTANCE_METERS,
  type Distance,
  type FitnessInputMode,
  type Locale,
  type SubTMode,
  type Unit,
  type UserInput,
} from '../types';
import { maxCustomDistanceForUnit } from './training-form-validation';
import { createPlan, resolve5KSeconds } from './plan-generator';
import {
  formatPace,
  formatPaceRange,
  formatSpeedRange,
  formatTime,
  getTrainingPaceRanges,
  KM_PER_MILE,
  parseTime,
  speedUnitLabel,
} from './paces';
import { parseThresholdPace } from './race-validation';
import {
  applySubTModeToWeeklyPlan,
  PLAN_HOURS,
  getPlanByHours,
  buildAdaptedWeeklyPlan,
  type WeeklyPlan,
  splitThresholdDay,
} from './training-plans';
import { applySessionOverrides } from './weekly-overrides';
import { formatDistanceForUnit } from './workout-export';
import {
  calculateVDOT,
  calculateVDOTFromThresholdPace,
  estimateRaceTime,
  getTrainingPacesFromVDOT,
} from './vdot';
import { VDOT_TABLE_MAX, VDOT_TABLE_MIN } from './vdot-report';
import {
  computeWeeklyVolume,
  formatEstimatedDistance,
  type WeeklyVolumeSummary,
} from './weekly-volume';

export const DEFAULT_SAMPLE_RACE_TIME = '20:00';
export const DEFAULT_SAMPLE_RACE_DISTANCE = '5K' as const;
export const DEFAULT_SAMPLE_WEEKLY_HOURS = 6;

const EQUIV_DISTANCES: Distance[] = ['42K', '21K', '15K', '10K', '5K'];

export interface LiveWeekSessionRow {
  /** Day index in WeeklyPlan.days (0 = Monday … 6 = Sunday) */
  dayIndex: number;
  part?: 'morning' | 'afternoon';
  kind: 'subT' | 'easy' | 'x';
  reps?: number;
  repDurationMin?: number;
  /** Distance per rep in meters when distance-based Sub-T mode is active */
  repDistanceM?: number;
  /** Formatted rep distance label (e.g. "1 km", "0.62 mi") when distance mode is active */
  repDistanceLabel?: string;
  totalDurationMin: number;
  /** For double easy days (e.g., 9 h/week Sunday), preserves both segments */
  doubleDurationsMin?: [number, number];
  /** Formatted pace range string without unit suffix, e.g. "4:26–4:32" */
  pace: string;
  /** Formatted pace range string with unit suffix, e.g. "4:26–4:32/km" or "7:08–7:18/mi" */
  paceWithUnit: string;
  /** Formatted treadmill speed range with unit, e.g. "13.2–13.5 km/h" or "8.2–8.4 mph" */
  treadmillSpeed: string;
}

export interface LiveVdotPreview {
  vdot: number;
  inTableRange: boolean;
  zones: {
    easyRange: string;
    marathon: string;
    threshold: string;
    interval: string;
    repetition: string;
  };
  raceEquivalents: Array<{
    distance: Distance;
    time: string;
    paceWithUnit: string;
  }>;
}

export interface LiveCalculatorPreview {
  isSample: boolean;
  inputMode?: FitnessInputMode;
  effectiveRaceTime: string;
  effectiveRaceDistance: UserInput['raceDistance'];
  effectiveThresholdPace?: string;
  effectiveThresholdPaceUnit?: Unit;
  weeklyPlan: WeeklyPlan;
  weeklyVolume: WeeklyVolumeSummary;
  volume: WeeklyVolumeSummary;
  estimatedDistanceLabel: string;
  subTMode: SubTMode;
  unit: Unit;
  paceSuffix: '/km' | '/mi';
  weekSessions: LiveWeekSessionRow[];
  vdot: LiveVdotPreview | null;
}

function isThresholdInput(input: UserInput): boolean {
  return (
    input.inputMode === 'threshold' ||
    (Boolean(input.thresholdPace) &&
      !input.raceTime &&
      !input.time5K &&
      !input.time10K)
  );
}

function getDistanceMeters(input: UserInput): number | null {
  if (!input.raceDistance) return null;
  if (input.raceDistance === 'custom') {
    if (
      typeof input.customDistance !== 'number' ||
      !Number.isFinite(input.customDistance) ||
      input.customDistance <= 0 ||
      input.customDistance >
        maxCustomDistanceForUnit(input.customDistanceUnit ?? 'km')
    ) {
      return null;
    }
    return (
      input.customDistance *
      (input.customDistanceUnit === 'mile' ? 1609.344 : 1000)
    );
  }
  return DISTANCE_METERS[input.raceDistance];
}

function isValidLiveInput(input: UserInput): boolean {
  if (isThresholdInput(input)) {
    if (!input.thresholdPace) return false;
    try {
      const fiveK = resolve5KSeconds(input);
      return Number.isFinite(fiveK) && fiveK > 0;
    } catch {
      return false;
    }
  }

  if (!input.raceTime || !input.raceDistance) return false;
  const parsed = parseTime(input.raceTime);
  if (!parsed || parsed <= 0) return false;

  const distMeters = getDistanceMeters(input);
  if (
    distMeters === null ||
    !Number.isFinite(distMeters) ||
    distMeters < MIN_CUSTOM_DISTANCE_METERS
  ) {
    return false;
  }

  try {
    const fiveK = resolve5KSeconds(input);
    return Number.isFinite(fiveK) && fiveK > 0;
  } catch {
    return false;
  }
}

/**
 * Compute the single authoritative live preview for the TrainingForm workbench.
 * Falls back to the default 20:00 5K sample (using the user's selected weekly hours
 * and km/mi unit) until the user enters a valid race time or threshold pace.
 */
export function computeLivePreview(
  input: UserInput,
  locale: Locale = 'en',
): LiveCalculatorPreview {
  const unit: Unit = input.unit === 'mile' ? 'mile' : 'km';
  const subTMode: SubTMode =
    input.subTMode === 'distance' ? 'distance' : 'time';
  const paceSuffix: '/km' | '/mi' = unit === 'km' ? '/km' : '/mi';
  const isExactPreset = PLAN_HOURS.some(
    (h) => Math.abs(h - input.weeklyHours) < 1e-6,
  );
  const baseWeeklyPlan =
    input.weeklyHours >= PLAN_HOURS[0] &&
    (!isExactPreset || input.weeklyHours > 9 || input.doubleThreshold)
      ? buildAdaptedWeeklyPlan(input.weeklyHours, input)
      : getPlanByHours(input.weeklyHours || DEFAULT_SAMPLE_WEEKLY_HOURS);

  const hasValidUserInput = isValidLiveInput(input);
  const isSample = !hasValidUserInput;

  const effectiveInput: UserInput = hasValidUserInput
    ? { ...input, weeklyHours: baseWeeklyPlan.hours, unit, subTMode }
    : {
        raceDistance: DEFAULT_SAMPLE_RACE_DISTANCE,
        raceTime: DEFAULT_SAMPLE_RACE_TIME,
        weeklyHours: baseWeeklyPlan.hours,
        unit,
        subTMode,
        ...(input.doubleThreshold ? { doubleThreshold: true } : {}),
        paceModel: input.paceModel,
      };

  const plan = createPlan(effectiveInput);
  const paces = plan.paces;
  const weeklyPlan = applySessionOverrides(
    applySubTModeToWeeklyPlan(baseWeeklyPlan, paces, subTMode),
    input.sessionOverrides,
    paces,
  );
  const weeklyVolume = computeWeeklyVolume(
    weeklyPlan,
    paces,
    input.workoutSettings,
  );
  const estimatedDistanceLabel = formatEstimatedDistance(
    weeklyVolume.distanceKm,
    unit,
    locale,
  );
  const ranges = getTrainingPaceRanges(paces);
  const speedUnit = speedUnitLabel(unit);

  const weekSessions: LiveWeekSessionRow[] = [];

  weeklyPlan.days.forEach((day, dayIndex) => {
    for (const { session, part } of splitThresholdDay(day)) {
      if (session.kind === 'subT') {
        const range =
          session.paceColumn === 'rep3min'
            ? ranges.rep3min
            : session.paceColumn === 'rep6min'
              ? ranges.rep6min
              : ranges.rep10min;
        const pace = formatPaceRange(range, unit);
        const repDistanceM =
          session.repDistanceM !== undefined && session.repDistanceM > 0
            ? session.repDistanceM
            : undefined;
        weekSessions.push({
          dayIndex,
          kind: 'subT',
          ...(part ? { part } : {}),
          reps: session.reps,
          repDurationMin: session.repDurationMin,
          ...(repDistanceM !== undefined
            ? {
                repDistanceM,
                repDistanceLabel: formatDistanceForUnit(repDistanceM, unit),
              }
            : {}),
          totalDurationMin: session.totalDurationMin,
          pace,
          paceWithUnit: `${pace}${paceSuffix}`,
          treadmillSpeed: `${formatSpeedRange(range, unit)} ${speedUnit}`,
        });
      } else if (session.kind === 'easy' && session.xSession) {
        const fiveKPace = paces.fiveKSeconds / 5;
        const vdot = calculateVDOT(5000, paces.fiveKSeconds);
        const tenKPace =
          Number.isFinite(vdot) && vdot > 0
            ? estimateRaceTime(vdot, '10K') / 10
            : fiveKPace * 1.045;
        const pace = `${formatPace(tenKPace, unit)}–${formatPace(fiveKPace, unit)}`;
        weekSessions.push({
          dayIndex,
          kind: 'x',
          reps: session.xSessionReps ?? 18,
          totalDurationMin: session.durationMin,
          pace,
          paceWithUnit: pace + paceSuffix,
          treadmillSpeed: '10K–5K',
        });
      } else if (dayIndex === 6 && session.kind === 'easy') {
        const pace = formatPaceRange(ranges.easy, unit);
        weekSessions.push({
          dayIndex,
          kind: 'easy',
          totalDurationMin: session.durationMin,
          pace,
          paceWithUnit: `${pace}${paceSuffix}`,
          treadmillSpeed: `${formatSpeedRange(ranges.easy, unit)} ${speedUnit}`,
        });
      } else if (dayIndex === 6 && session.kind === 'double') {
        const pace = formatPaceRange(ranges.easy, unit);
        weekSessions.push({
          dayIndex,
          kind: 'easy',
          totalDurationMin:
            session.morning.durationMin + session.afternoon.durationMin,
          doubleDurationsMin: [
            session.morning.durationMin,
            session.afternoon.durationMin,
          ],
          pace,
          paceWithUnit: `${pace}${paceSuffix}`,
          treadmillSpeed: `${formatSpeedRange(ranges.easy, unit)} ${speedUnit}`,
        });
      }
    }
  });

  const effectiveIsThreshold = !isSample && isThresholdInput(effectiveInput);

  let vdotPreview: LiveVdotPreview | null = null;
  try {
    let vdot = 0;
    if (effectiveIsThreshold && effectiveInput.thresholdPace) {
      const parsedPace = parseThresholdPace(effectiveInput.thresholdPace);
      if (parsedPace && parsedPace > 0) {
        const paceUnit = effectiveInput.thresholdPaceUnit ?? unit;
        const paceSecPerKm =
          paceUnit === 'mile' ? parsedPace / KM_PER_MILE : parsedPace;
        vdot = calculateVDOTFromThresholdPace(paceSecPerKm);
      }
    } else {
      const totalSeconds = parseTime(effectiveInput.raceTime ?? '');
      const distMeters = getDistanceMeters(effectiveInput);
      if (
        totalSeconds &&
        totalSeconds > 0 &&
        distMeters &&
        distMeters >= MIN_CUSTOM_DISTANCE_METERS
      ) {
        vdot = calculateVDOT(distMeters, totalSeconds);
      }
    }

    if (Number.isFinite(vdot) && vdot > 0) {
      const vdotPaces = getTrainingPacesFromVDOT(vdot);
      vdotPreview = {
        vdot,
        inTableRange: vdot >= VDOT_TABLE_MIN && vdot <= VDOT_TABLE_MAX,
        zones: {
          easyRange: `${formatPace(vdotPaces.easy.min, unit)}–${formatPace(vdotPaces.easy.max, unit)}${paceSuffix}`,
          marathon: `${formatPace(vdotPaces.marathon, unit)}${paceSuffix}`,
          threshold: `${formatPace(vdotPaces.threshold, unit)}${paceSuffix}`,
          interval: `${formatPace(vdotPaces.interval, unit)}${paceSuffix}`,
          repetition: `${formatPace(vdotPaces.repetition, unit)}${paceSuffix}`,
        },
        raceEquivalents: EQUIV_DISTANCES.map((distance) => {
          const secs = estimateRaceTime(vdot, distance);
          const paceKm = secs / (DISTANCE_METERS[distance] / 1000);
          return {
            distance,
            time: formatTime(secs),
            paceWithUnit: `${formatPace(paceKm, unit)}${paceSuffix}`,
          };
        }),
      };
    }
  } catch {
    vdotPreview = null;
  }

  return {
    isSample,
    ...(effectiveIsThreshold
      ? {
          inputMode: 'threshold' as const,
          effectiveThresholdPace: effectiveInput.thresholdPace,
          effectiveThresholdPaceUnit: effectiveInput.thresholdPaceUnit ?? unit,
        }
      : {}),
    effectiveRaceTime: effectiveInput.raceTime ?? DEFAULT_SAMPLE_RACE_TIME,
    effectiveRaceDistance:
      effectiveInput.raceDistance ?? DEFAULT_SAMPLE_RACE_DISTANCE,
    weeklyPlan,
    weeklyVolume,
    volume: weeklyVolume,
    estimatedDistanceLabel,
    subTMode,
    unit,
    paceSuffix,
    weekSessions,
    vdot: vdotPreview,
  };
}
