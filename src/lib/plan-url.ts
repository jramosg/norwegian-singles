import { validStep } from './workout-settings';
import {
  decodeDatedSessionOverrides,
  decodeSessionOverrides,
  encodeDatedSessionOverrides,
  encodeSessionOverrides,
} from './weekly-overrides';
/**
 * Shareable plan URLs — encode/decode UserInput to and from query params.
 * Lets a generated plan be bookmarked, shared, and reopened on any device.
 */

import {
  DISTANCE_METERS,
  type LongRunDay,
  type RunDays,
  type SubTMode,
  type SubTPaceColumn,
  type Unit,
  type UserInput,
  type WeekStart,
  type WorkoutOverride,
  type WorkoutOverrides,
} from '../types';
import { isBuildLength, parseIsoDate } from './marathon-build';
import {
  isDefaultDayOrder,
  isValidDayOrder,
  isValidWorkoutOverride,
  SUB_T_PRESET_DURATION_MIN,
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

const PRESET_TO_CODE: Record<SubTPaceColumn, string> = {
  rep3min: '3',
  rep6min: '6',
  rep10min: '10',
};

const CODE_TO_PRESET: Record<string, SubTPaceColumn> = {
  '3': 'rep3min',
  '6': 'rep6min',
  '10': 'rep10min',
};

function encodeWorkoutOverridesParam(
  overrides?: WorkoutOverrides,
): string | undefined {
  if (!overrides) return undefined;
  const tokens: string[] = [];
  for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
    const entry = overrides[String(dayIdx)];
    if (!entry || !isValidWorkoutOverride(entry)) continue;
    if (entry.kind === 'rest') {
      tokens.push(`${dayIdx}:r`);
    } else if (entry.kind === 'easy') {
      tokens.push(`${dayIdx}:e:${entry.durationMin}`);
    } else if (entry.kind === 'double') {
      tokens.push(`${dayIdx}:d:${entry.morningMin}:${entry.afternoonMin}`);
    } else if (entry.kind === 'subT') {
      const preset = PRESET_TO_CODE[entry.paceColumn];
      if (entry.repDistanceM !== undefined && entry.repDistanceM > 0) {
        tokens.push(
          `${dayIdx}:sd:${preset}:${entry.reps}:${entry.repDistanceM}:${entry.recoverySeconds}:${entry.warmupMin}:${entry.cooldownMin}`,
        );
      } else {
        tokens.push(
          `${dayIdx}:s:${preset}:${entry.reps}:${entry.repDurationMin}:${entry.recoverySeconds}:${entry.warmupMin}:${entry.cooldownMin}`,
        );
      }
    }
  }
  return tokens.length > 0 ? tokens.join(',') : undefined;
}

function parseWorkoutOverridesParam(
  raw: string | null,
): WorkoutOverrides | undefined {
  if (!raw) return undefined;
  const result: WorkoutOverrides = {};
  let count = 0;
  for (const token of raw.split(',')) {
    const parts = token.split(':');
    if (parts.length < 2) continue;
    const [dayKey, kind] = parts;
    if (!/^[0-6]$/.test(dayKey)) continue;

    let candidate: WorkoutOverride | null = null;
    if (kind === 'r' && parts.length === 2) {
      candidate = { kind: 'rest' };
    } else if (kind === 'e' && parts.length === 3) {
      candidate = { kind: 'easy', durationMin: Number(parts[2]) };
    } else if (kind === 'd' && parts.length === 4) {
      candidate = {
        kind: 'double',
        morningMin: Number(parts[2]),
        afternoonMin: Number(parts[3]),
      };
    } else if (kind === 's' && parts.length === 8) {
      const paceColumn = CODE_TO_PRESET[parts[2]];
      if (!paceColumn) continue;
      candidate = {
        kind: 'subT',
        paceColumn,
        reps: Number(parts[3]),
        repDurationMin: Number(parts[4]),
        recoverySeconds: Number(parts[5]),
        warmupMin: Number(parts[6]),
        cooldownMin: Number(parts[7]),
      };
    } else if (kind === 'sd' && parts.length === 8) {
      const paceColumn = CODE_TO_PRESET[parts[2]];
      if (!paceColumn) continue;
      candidate = {
        kind: 'subT',
        paceColumn,
        reps: Number(parts[3]),
        repDurationMin: SUB_T_PRESET_DURATION_MIN[paceColumn],
        repDistanceM: Number(parts[4]),
        recoverySeconds: Number(parts[5]),
        warmupMin: Number(parts[6]),
        cooldownMin: Number(parts[7]),
      };
    }

    if (candidate && isValidWorkoutOverride(candidate)) {
      result[dayKey] = candidate;
      count++;
    }
  }
  return count > 0 ? result : undefined;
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
  if (input.doubleThreshold && input.xSession) params.set('x', '1');
  if (input.doubleThreshold) params.set('dt', '1');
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
  if (input.doubleThreshold) {
    if (input.paceModel === 'nsm') params.set('pm', 'nsm');
  } else if (input.paceModel === 'bakken') {
    params.set('pm', 'bakken');
  }
  if (input.marathonDate) {
    params.set('m', input.marathonDate);
    if (isBuildLength(input.marathonWeeks))
      params.set('mw', String(input.marathonWeeks));
    if (input.marathonWorkoutMode === 'time') params.set('mwork', 'time');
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
  const encodedWorkoutOverrides = encodeWorkoutOverridesParam(
    input.workoutOverrides,
  );
  if (encodedWorkoutOverrides) {
    params.set('wo', encodedWorkoutOverrides);
  }
  const encodedOverrides = encodeSessionOverrides(input.sessionOverrides);
  if (encodedOverrides) {
    params.set('ov', encodedOverrides);
  }
  const encodedDatedOverrides = encodeDatedSessionOverrides(
    input.datedOverrides,
  );
  if (encodedDatedOverrides) {
    params.set('dov', encodedDatedOverrides);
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
  const workoutOverrides = parseWorkoutOverridesParam(params.get('wo'));
  const sessionOverrides = decodeSessionOverrides(params.get('ov'));
  const datedOverrides = decodeDatedSessionOverrides(params.get('dov'));

  return {
    ...(marathonDate && isBuildLength(weeks) ? { marathonWeeks: weeks } : {}),
    ...(marathonDate && params.get('mwork') === 'time'
      ? { marathonWorkoutMode: 'time' as const }
      : {}),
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
    ...(params.get('dt') === '1'
      ? {
          doubleThreshold: true,
          ...(params.get('x') === '1' ? { xSession: true } : {}),
        }
      : {}),
    weeklyHours: Number.isFinite(hours) && hours > 0 ? hours : 6,
    unit,
    marathonDate,
    ...(runDays !== undefined ? { runDays } : {}),
    ...(longRunDay !== undefined ? { longRunDay } : {}),
    ...(weekStart !== undefined ? { weekStart } : {}),
    ...(dayOrder !== undefined ? { dayOrder } : {}),
    ...(warmup || cooldown ? { workoutSettings: { warmup, cooldown } } : {}),
    ...(subTMode !== undefined ? { subTMode } : {}),
    ...(workoutOverrides !== undefined ? { workoutOverrides } : {}),
    ...(params.get('pm') === 'bakken'
      ? { paceModel: 'bakken' as const }
      : params.get('pm') === 'nsm'
        ? { paceModel: 'nsm' as const }
        : {}),
    ...(sessionOverrides !== undefined ? { sessionOverrides } : {}),
    ...(datedOverrides !== undefined ? { datedOverrides } : {}),
  };
}
