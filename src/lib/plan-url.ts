/**
 * Shareable plan URLs — encode/decode UserInput to and from query params.
 * Lets a generated plan be bookmarked, shared, and reopened on any device.
 */

import {
  DISTANCE_METERS,
  type FitnessInputMode,
  type LongRunDay,
  type RaceDistance,
  type RunDays,
  type SubTMode,
  type Unit,
  type UserInput,
  type WeekStart,
} from '../types';
import { isBuildLength, parseIsoDate } from './marathon-build';
import {
  isDefaultDayOrder,
  isValidDayOrder,
  VALID_RUN_DAYS,
} from './training-plans';

const raceDistances = new Set([...Object.keys(DISTANCE_METERS), 'custom']);
const validRunDays = new Set<number>(VALID_RUN_DAYS);

function parseDayOrderParam(raw: string | null): number[] | undefined {
  if (!raw) return undefined;
  const parts = raw.includes(',') ? raw.split(',') : raw.split('');
  if (parts.length !== 7 || !parts.every((part) => /^[0-6]$/.test(part)))
    return undefined;
  const parsed = parts.map((p) => Number(p));
  if (!isValidDayOrder(parsed) || isDefaultDayOrder(parsed)) return undefined;
  return parsed;
}

export interface HydratedFormValues {
  inputMode?: FitnessInputMode;
  thresholdPace?: string;
  thresholdPaceUnit?: Unit;
  raceDistance: RaceDistance;
  raceTime: string;
  customDistanceRaw: string;
  customDistanceUnit: Unit;
  weeklyHoursRaw: string;
  unit: Unit;
  marathonDate: string;
}

/**
 * Normalize a decoded or stored UserInput (including legacy t5/t10 and
 * customDistanceKm shapes) into controlled form field values.
 */
export function normalizePlanInputForForm(
  input: UserInput,
): HydratedFormValues {
  let raceDistance: RaceDistance = '5K';
  let raceTime = '';

  if (input.raceDistance && input.raceTime) {
    raceDistance = input.raceDistance;
    raceTime = input.raceTime;
  } else if (input.time5K) {
    raceDistance = '5K';
    raceTime = input.time5K;
  } else if (input.time10K) {
    raceDistance = '10K';
    raceTime = input.time10K;
  } else if (input.raceTime) {
    raceDistance = input.raceDistance ?? '5K';
    raceTime = input.raceTime;
  }

  const customDistanceVal =
    raceDistance === 'custom'
      ? (input.customDistance ?? input.customDistanceKm)
      : undefined;
  const customDistanceRaw =
    typeof customDistanceVal === 'number' && Number.isFinite(customDistanceVal)
      ? String(customDistanceVal)
      : '';
  const customDistanceUnit: Unit =
    input.customDistanceUnit === 'mile' ? 'mile' : 'km';

  const weeklyHoursRaw =
    Number.isFinite(input.weeklyHours) && input.weeklyHours > 0
      ? String(input.weeklyHours)
      : '6';
  const unit: Unit = input.unit === 'mile' ? 'mile' : 'km';
  const marathonDate = input.marathonDate ?? '';

  const isThresholdMode =
    input.inputMode === 'threshold' ||
    (Boolean(input.thresholdPace) &&
      !input.raceTime &&
      !input.time5K &&
      !input.time10K);

  return {
    ...(isThresholdMode
      ? {
          inputMode: 'threshold' as const,
          thresholdPace: input.thresholdPace ?? '',
          thresholdPaceUnit: input.thresholdPaceUnit ?? unit,
        }
      : {}),
    raceDistance,
    raceTime,
    customDistanceRaw,
    customDistanceUnit,
    weeklyHoursRaw,
    unit,
    marathonDate,
  };
}

/** Build a query string (without leading "?") from the user's plan input. */
export function encodePlanInput(input: UserInput): string {
  const params = new URLSearchParams();
  const isThresholdMode =
    input.inputMode === 'threshold' ||
    (Boolean(input.thresholdPace) &&
      !input.raceTime &&
      !input.time5K &&
      !input.time10K);

  if (isThresholdMode) {
    if (input.thresholdPace) params.set('tp', input.thresholdPace);
    if (input.thresholdPaceUnit) params.set('tpu', input.thresholdPaceUnit);
  } else {
    if (input.raceDistance) params.set('d', input.raceDistance);
    if (input.raceTime) params.set('rt', input.raceTime);
    if (input.customDistance) {
      params.set('cd', String(input.customDistance));
      params.set('cu', input.customDistanceUnit === 'mile' ? 'mile' : 'km');
    } else if (input.customDistanceKm) {
      params.set('cd', String(input.customDistanceKm));
    }
    if (input.time5K) params.set('t5', input.time5K);
    if (input.time10K) params.set('t10', input.time10K);
  }
  params.set('h', String(input.weeklyHours));
  params.set('u', input.unit);
  if (input.marathonDate) {
    params.set('m', input.marathonDate);
    if (isBuildLength(input.marathonWeeks))
      params.set('mw', String(input.marathonWeeks));
  }
  if (input.runDays && validRunDays.has(input.runDays)) {
    params.set('rd', String(input.runDays));
  }
  if (input.longRunDay === 'saturday') {
    params.set('lr', 'sat');
  }
  if (input.weekStart === 'sunday') {
    params.set('ws', 'sun');
  }
  if (
    input.dayOrder &&
    isValidDayOrder(input.dayOrder) &&
    !isDefaultDayOrder(input.dayOrder)
  ) {
    params.set('o', input.dayOrder.join(''));
  }
  if (input.subTMode === 'distance') {
    params.set('st', 'dist');
  }
  return params.toString();
}

/**
 * Parse a UserInput from query params. Returns null when neither a race time
 * nor a threshold pace is present (the minimum needed to compute a plan).
 */
export function decodePlanInput(params: URLSearchParams): UserInput | null {
  const time5K = params.get('t5') ?? undefined;
  const time10K = params.get('t10') ?? undefined;
  const rawRaceDistance = params.get('d');
  const raceDistance = raceDistances.has(rawRaceDistance || '')
    ? (rawRaceDistance as UserInput['raceDistance'])
    : undefined;
  const raceTime = params.get('rt') ?? undefined;
  const customDistanceKm = parseFloat(params.get('cd') ?? '');
  const customDistanceUnit: Unit = params.get('cu') === 'mile' ? 'mile' : 'km';
  const customDistance = Number.isFinite(customDistanceKm)
    ? customDistanceKm
    : undefined;
  const thresholdPace = params.get('tp') ?? undefined;
  const rawThresholdPaceUnit = params.get('tpu');
  const thresholdPaceUnit: Unit | undefined =
    rawThresholdPaceUnit === 'mile'
      ? 'mile'
      : rawThresholdPaceUnit === 'km'
        ? 'km'
        : undefined;
  if (!raceTime && !time5K && !time10K && !thresholdPace) return null;

  const hours = parseFloat(params.get('h') ?? '');
  const unit: Unit = params.get('u') === 'mile' ? 'mile' : 'km';
  const rawMarathonDate = params.get('m');
  const marathonDate =
    rawMarathonDate && parseIsoDate(rawMarathonDate)
      ? rawMarathonDate
      : undefined;

  const weeks = Number(params.get('mw'));
  const rawRunDays = Number(params.get('rd'));
  const runDays: RunDays | undefined = validRunDays.has(rawRunDays)
    ? (rawRunDays as RunDays)
    : undefined;
  const rawLongRun = params.get('lr');
  const longRunDay: LongRunDay | undefined =
    rawLongRun === 'sat' || rawLongRun === 'saturday'
      ? 'saturday'
      : rawLongRun === 'sun' || rawLongRun === 'sunday'
        ? 'sunday'
        : undefined;
  const rawWeekStart = params.get('ws');
  const weekStart: WeekStart | undefined =
    rawWeekStart === 'sun' || rawWeekStart === 'sunday'
      ? 'sunday'
      : rawWeekStart === 'mon' || rawWeekStart === 'monday'
        ? 'monday'
        : undefined;
  const dayOrder = parseDayOrderParam(params.get('o'));
  const rawSubTMode = params.get('st');
  const subTMode: SubTMode | undefined =
    rawSubTMode === 'dist' || rawSubTMode === 'distance'
      ? 'distance'
      : rawSubTMode === 'time'
        ? 'time'
        : undefined;

  return {
    ...(marathonDate && isBuildLength(weeks) ? { marathonWeeks: weeks } : {}),
    ...(thresholdPace
      ? {
          inputMode: 'threshold' as const,
          thresholdPace,
          ...(thresholdPaceUnit !== undefined ? { thresholdPaceUnit } : {}),
        }
      : {}),
    time5K,
    time10K,
    raceDistance,
    raceTime,
    customDistance,
    customDistanceUnit: customDistance ? customDistanceUnit : undefined,
    customDistanceKm:
      customDistance && !params.has('cu') ? customDistance : undefined,
    weeklyHours: Number.isFinite(hours) && hours > 0 ? hours : 6,
    unit,
    marathonDate,
    ...(runDays !== undefined ? { runDays } : {}),
    ...(longRunDay !== undefined ? { longRunDay } : {}),
    ...(weekStart !== undefined ? { weekStart } : {}),
    ...(dayOrder !== undefined ? { dayOrder } : {}),
    ...(subTMode !== undefined ? { subTMode } : {}),
  };
}
