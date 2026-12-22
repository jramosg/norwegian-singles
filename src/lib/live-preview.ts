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
import { getPlanByHours, type WeeklyPlan } from './training-plans';
import {
  calculateVDOT,
  calculateVDOTFromThresholdPace,
  estimateRaceTime,
  getTrainingPacesFromVDOT,
} from './vdot';
import { VDOT_TABLE_MAX, VDOT_TABLE_MIN } from './vdot-report';

export const DEFAULT_SAMPLE_RACE_TIME = '20:00';
export const DEFAULT_SAMPLE_RACE_DISTANCE = '5K' as const;
export const DEFAULT_SAMPLE_WEEKLY_HOURS = 6;

const EQUIV_DISTANCES: Distance[] = ['42K', '21K', '15K', '10K', '5K'];

export interface LiveWeekSessionRow {
  /** Day index in WeeklyPlan.days (0 = Monday … 6 = Sunday) */
  dayIndex: number;
  kind: 'subT' | 'easy';
  reps?: number;
  repDurationMin?: number;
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
export function computeLivePreview(input: UserInput): LiveCalculatorPreview {
  const unit: Unit = input.unit === 'mile' ? 'mile' : 'km';
  const paceSuffix: '/km' | '/mi' = unit === 'km' ? '/km' : '/mi';
  const weeklyPlan = getPlanByHours(
    input.weeklyHours || DEFAULT_SAMPLE_WEEKLY_HOURS,
  );

  const hasValidUserInput = isValidLiveInput(input);
  const isSample = !hasValidUserInput;

  const effectiveInput: UserInput = hasValidUserInput
    ? { ...input, weeklyHours: weeklyPlan.hours, unit }
    : {
        raceDistance: DEFAULT_SAMPLE_RACE_DISTANCE,
        raceTime: DEFAULT_SAMPLE_RACE_TIME,
        weeklyHours: weeklyPlan.hours,
        unit,
      };

  const plan = createPlan(effectiveInput);
  const paces = plan.paces;
  const ranges = getTrainingPaceRanges(paces);
  const speedUnit = speedUnitLabel(unit);

  const weekSessions: LiveWeekSessionRow[] = [];

  weeklyPlan.days.forEach((session, dayIndex) => {
    if (session.kind === 'subT') {
      const range =
        session.paceColumn === 'rep3min'
          ? ranges.rep3min
          : session.paceColumn === 'rep6min'
            ? ranges.rep6min
            : ranges.rep10min;
      const pace = formatPaceRange(range, unit);
      weekSessions.push({
        dayIndex,
        kind: 'subT',
        reps: session.reps,
        repDurationMin: session.repDurationMin,
        totalDurationMin: session.totalDurationMin,
        pace,
        paceWithUnit: `${pace}${paceSuffix}`,
        treadmillSpeed: `${formatSpeedRange(range, unit)} ${speedUnit}`,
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
    unit,
    paceSuffix,
    weekSessions,
    vdot: vdotPreview,
  };
}
