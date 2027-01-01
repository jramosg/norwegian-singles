import { validStep } from './workout-settings';
/**
 * Shareable plan URLs — encode/decode UserInput to and from query params.
 * Lets a generated plan be bookmarked, shared, and reopened on any device.
 */

import {
  DISTANCE_METERS,
  type LongRunDay,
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

export type PlanTab = 'week' | 'paces' | 'taper' | 'marathon';

export interface PlanViewState {
  tab?: PlanTab;
}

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

/** Build a query string (without leading "?") from the user's plan input and optional view state. */
export function encodePlanInput(
  input: UserInput,
  view?: PlanViewState,
): string {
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
  for (const key of ['warmup', 'cooldown'] as const) {
    const step = input.workoutSettings?.[key];
    if (step)
      params.set(
        key,
        'minutes' in step ? step.minutes + 'min' : step.meters + 'm',
      );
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
  if (typeof input.temp === 'number' && Number.isFinite(input.temp)) {
    params.set('temp', String(input.temp));
  }
  if (typeof input.dew === 'number' && Number.isFinite(input.dew)) {
    params.set('dew', String(input.dew));
  } else if (typeof input.hum === 'number' && Number.isFinite(input.hum)) {
    params.set('hum', String(input.hum));
  }
  if (
    typeof input.alt === 'number' &&
    Number.isFinite(input.alt) &&
    input.alt > 0
  ) {
    params.set('alt', String(input.alt));
  }
  const hasValidMarathon = Boolean(
    input.marathonDate && parseIsoDate(input.marathonDate),
  );
  const tab = view?.tab;
  if (tab && tab !== 'week' && (tab !== 'marathon' || hasValidMarathon)) {
    params.set('tab', tab);
  }
  return params.toString();
}

function parseFiniteParam(
  params: URLSearchParams,
  key: string,
  min: number,
  max: number,
): number | undefined {
  const raw = params.get(key);
  if (raw === null || raw.trim() === '') return undefined;
  const val = parseFloat(raw);
  if (!Number.isFinite(val)) return undefined;
  return Math.min(max, Math.max(min, val));
}

/** Decode the active plan tab from query params, falling back to 'week'. */
export function decodePlanTab(
  params: URLSearchParams,
  hasMarathon: boolean,
): PlanTab {
  const raw = params.get('tab');
  if (raw === 'paces' || raw === 'taper') return raw;
  if (raw === 'marathon' && hasMarathon) return 'marathon';
  return 'week';
}

/**
 * Parse a UserInput from query params. Returns null when neither a race time
 * nor a threshold pace is present (the minimum needed to compute a plan).
 */
export function decodePlanInput(params: URLSearchParams): UserInput | null {
  function readStep(key: string) {
    const match = params.get(key)?.match(/^(\d+(?:\.\d+)?)(min|m)$/);
    if (!match) return;
    const step =
      match[2] === 'min'
        ? { minutes: Number(match[1]) }
        : { meters: Number(match[1]) };
    return validStep(step) ? step : undefined;
  }
  const warmup = readStep('warmup'),
    cooldown = readStep('cooldown');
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
  const temp = parseFiniteParam(params, 'temp', -20, 55);
  const dew = parseFiniteParam(params, 'dew', -30, 40);
  const hum =
    dew === undefined ? parseFiniteParam(params, 'hum', 0, 100) : undefined;
  const alt = parseFiniteParam(params, 'alt', 0, 6000);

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

  const decoded: UserInput = {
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
    ...(warmup || cooldown ? { workoutSettings: { warmup, cooldown } } : {}),
    ...(subTMode !== undefined ? { subTMode } : {}),
  };

  if (temp !== undefined) decoded.temp = temp;
  if (dew !== undefined) decoded.dew = dew;
  if (hum !== undefined) decoded.hum = hum;
  if (alt !== undefined && alt > 0) decoded.alt = alt;

  return decoded;
}
