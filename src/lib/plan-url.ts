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
  type VolumeMode,
  type WeekStart,
} from '../types';
import { isBuildLength, parseIsoDate } from './marathon-build';
import {
  getPlanByHours,
  isDefaultDayOrder,
  isValidDayOrder,
  VALID_RUN_DAYS,
} from './training-plans';

export type PlanTab = 'week' | 'paces' | 'taper' | 'marathon';

export interface PlanViewState {
  tab?: PlanTab;
  /** When true, show the original 8 h/week marathon build instead of the scaled tier. */
  marathonOriginal?: boolean;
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
  params.set('h', String(input.weeklyHours));
  if (input.volumeMode === 'distance') {
    params.set('vm', 'dist');
    if (
      typeof input.weeklyDistance === 'number' &&
      Number.isFinite(input.weeklyDistance) &&
      input.weeklyDistance > 0
    ) {
      params.set('wd', String(input.weeklyDistance));
    }
  }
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
  const hasValidMarathon = Boolean(
    input.marathonDate && parseIsoDate(input.marathonDate),
  );
  const tab = view?.tab;
  if (tab && tab !== 'week' && (tab !== 'marathon' || hasValidMarathon)) {
    params.set('tab', tab);
  }
  if (
    view?.marathonOriginal &&
    tab === 'marathon' &&
    hasValidMarathon &&
    getPlanByHours(input.weeklyHours).hours !== 8
  ) {
    params.set('mo', '1');
  }
  return params.toString();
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

/** Decode whether the original 8 h/week marathon build should be shown. */
export function decodeMarathonOriginal(
  params: URLSearchParams,
  hasMarathon: boolean,
  weeklyHours: number,
): boolean {
  if (
    decodePlanTab(params, hasMarathon) !== 'marathon' ||
    getPlanByHours(weeklyHours).hours === 8
  ) {
    return false;
  }
  const raw = params.get('mo');
  return raw === '1' || raw === 'true';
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
  const rawVolumeMode = params.get('vm');
  const volumeMode: VolumeMode | undefined =
    rawVolumeMode === 'dist' || rawVolumeMode === 'distance'
      ? 'distance'
      : rawVolumeMode === 'hours'
        ? 'hours'
        : undefined;
  const rawWeeklyDistance = parseFloat(params.get('wd') ?? '');
  const weeklyDistance =
    volumeMode === 'distance' &&
    Number.isFinite(rawWeeklyDistance) &&
    rawWeeklyDistance > 0
      ? rawWeeklyDistance
      : undefined;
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
    ...(volumeMode !== undefined ? { volumeMode } : {}),
    ...(weeklyDistance !== undefined ? { weeklyDistance } : {}),
    unit,
    marathonDate,
    ...(runDays !== undefined ? { runDays } : {}),
    ...(longRunDay !== undefined ? { longRunDay } : {}),
    ...(weekStart !== undefined ? { weekStart } : {}),
    ...(dayOrder !== undefined ? { dayOrder } : {}),
    ...(subTMode !== undefined ? { subTMode } : {}),
  };
}
