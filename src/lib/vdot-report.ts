/**
 * Everything the VDOT calculator page shows, computed from one race result,
 * a race pace, or a direct VDOT score. Pure functions so the page can render
 * a default result at build time and the island can recompute it on input.
 */
import {
  DISTANCE_METERS,
  MIN_CUSTOM_DISTANCE_METERS,
  type Distance,
  type PaceModel,
  type RaceDistance,
  type TrainingPaceRanges,
  type Unit,
} from '../types';
import {
  calculateVDOTRaw,
  calculateTimeFromVDOT,
  getTrainingPacesFromVDOT,
  type VDOTTrainingPaces,
} from './vdot';
import { isValidRaceSpeed } from './race-validation';
import { getSubTPaces } from './nsa-pace-table';
import { getBakkenPlanRanges } from './bakken-paces';

const METERS_PER_MILE = 1609.344;
const MAX_CUSTOM_DISTANCE_METERS = 250_000;

export const VDOT_DISTANCES = [
  '1500M',
  '1600M',
  '1MI',
  '3K',
  '3200M',
  '2MI',
  '5K',
  '10K',
  '15K',
  '21K',
  '42K',
] as const satisfies readonly Distance[];

export type VdotDistance = (typeof VDOT_DISTANCES)[number];
export type VdotInputMode = 'time' | 'pace' | 'vdot';

/** Range covered by the published tables; outside it results are rough. */
export const VDOT_TABLE_MIN = 30;
export const VDOT_TABLE_MAX = 85;

/** Hard numerical bounds for direct VDOT input so formulas stay finite. */
export const VDOT_INPUT_MIN = 15;
export const VDOT_INPUT_MAX = 100;

export const TRACK_SPLIT_DISTANCES = [
  200, 300, 400, 600, 800, 1000, 1200, 1600,
] as const;

export type TrackSplitDistance = (typeof TRACK_SPLIT_DISTANCES)[number];

export const NSM_REP_KEYS = ['rep3min', 'rep6min', 'rep10min'] as const;
type NsmRepRanges = Pick<TrainingPaceRanges, (typeof NSM_REP_KEYS)[number]>;

function getNsmRepRanges(fiveKSeconds: number): NsmRepRanges {
  const { rep3min, rep6min, rep10min } = getSubTPaces(fiveKSeconds).ranges;
  return { rep3min, rep6min, rep10min };
}

export interface VdotReport {
  vdot: number;
  paces: VDOTTrainingPaces;
  nsmRanges: NsmRepRanges;
  nsmEasy: TrainingPaceRanges['easy'];
  bakkenRanges: ReturnType<typeof getBakkenPlanRanges>;
  equivalents: { distance: VdotDistance; seconds: number }[];
  inTableRange: boolean;
}

export interface TrackSplitRow {
  zone: 'threshold' | 'interval' | 'repetition';
  splits: Record<TrackSplitDistance, number>;
}

export interface RaceSplit {
  label: string;
  meters: number;
  cumulativeSeconds: number;
}

export interface VdotQueryState {
  mode: VdotInputMode;
  distance: RaceDistance;
  customDistance?: string;
  customUnit: Unit;
  time: string;
  pace: string;
  vdot: string;
  unit: Unit;
  paceModel?: PaceModel;
}

const presetDistanceSet = new Set<string>(VDOT_DISTANCES);
const raceDistanceSet = new Set<string>([...VDOT_DISTANCES, 'custom']);

function buildReportFromVdot(vdot: number, fiveKTime?: number): VdotReport {
  const rounded = Math.round(vdot * 10) / 10;
  const fiveK =
    fiveKTime ?? calculateTimeFromVDOT(rounded, DISTANCE_METERS['5K']);
  return {
    vdot: rounded,
    paces: getTrainingPacesFromVDOT(rounded),
    nsmRanges: getNsmRepRanges(fiveK),
    nsmEasy: getSubTPaces(fiveK).ranges.easy,
    bakkenRanges: getBakkenPlanRanges(vdot),
    equivalents: VDOT_DISTANCES.map((d) => ({
      distance: d,
      seconds: calculateTimeFromVDOT(rounded, DISTANCE_METERS[d]),
    })),
    inTableRange: rounded >= VDOT_TABLE_MIN && rounded <= VDOT_TABLE_MAX,
  };
}

/**
 * Resolve a preset or custom distance to meters. Returns null when custom
 * distance is invalid or shorter than MIN_CUSTOM_DISTANCE_METERS (800 m).
 */
export function resolveDistanceMeters(
  distance: RaceDistance,
  customDistance?: number,
  customUnit: Unit = 'km',
): number | null {
  if (distance !== 'custom') {
    return presetDistanceSet.has(distance) ? DISTANCE_METERS[distance] : null;
  }

  if (
    customDistance === undefined ||
    !Number.isFinite(customDistance) ||
    customDistance <= 0
  ) {
    return null;
  }

  const meters =
    customDistance * (customUnit === 'mile' ? METERS_PER_MILE : 1000);
  if (
    meters < MIN_CUSTOM_DISTANCE_METERS ||
    meters > MAX_CUSTOM_DISTANCE_METERS
  ) {
    return null;
  }

  return meters;
}

/** Parse a numeric custom distance string, accepting dot or comma decimals. */
export function parseCustomDistance(value: string): number | undefined {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return undefined;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/**
 * Parse "mm:ss" or "h:mm:ss" into seconds. Unlike the plan parser, minutes
 * may exceed 59 in the two-part form, so "65:00" works for a 10K.
 */
export function parseRaceTime(value: string): number | null {
  const parts = value.trim().split(':');
  if (parts.length < 2 || parts.length > 3) return null;
  if (parts.some((part) => !/^\d+$/.test(part))) return null;

  const numbers = parts.map(Number);
  const seconds = numbers[numbers.length - 1];
  const minutes = numbers[numbers.length - 2];
  const hours = numbers.length === 3 ? numbers[0] : 0;
  if (seconds >= 60 || (numbers.length === 3 && minutes >= 60)) return null;

  const total = hours * 3600 + minutes * 60 + seconds;
  return total > 0 ? total : null;
}

/** Parse a per-km or per-mile pace string ("m:ss" or "mm:ss") into seconds. */
export function parsePaceTime(value: string): number | null {
  const parts = value.trim().split(':');
  if (parts.length !== 2) return null;
  if (parts.some((part) => !/^\d+$/.test(part))) return null;

  const [minutes, seconds] = parts.map(Number);
  if (seconds >= 60) return null;

  const total = minutes * 60 + seconds;
  return total > 0 ? total : null;
}

/** Parse a direct VDOT numeric input, accepting dot or comma decimals. */
export function parseVdotInput(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  if (
    !Number.isFinite(parsed) ||
    parsed < VDOT_INPUT_MIN ||
    parsed > VDOT_INPUT_MAX
  ) {
    return null;
  }
  return Math.round(parsed * 10) / 10;
}

export function computeVdotReportFromTime(
  distance: RaceDistance,
  time: string,
  customDistance?: number,
  customUnit: Unit = 'km',
): VdotReport | null {
  const seconds = parseRaceTime(time);
  if (!seconds) return null;

  const meters = resolveDistanceMeters(distance, customDistance, customUnit);
  if (!meters) return null;

  // Reject results faster than world-record speed or slower than walking.
  if (!isValidRaceSpeed(meters, seconds)) return null;

  return buildReportFromVdot(
    calculateVDOTRaw(meters, seconds),
    distance === '5K' ? seconds : undefined,
  );
}

export function computeVdotReport(
  distance: VdotDistance,
  time: string,
): VdotReport | null {
  return computeVdotReportFromTime(distance, time);
}

export function computeVdotReportFromPace(
  distance: RaceDistance,
  pace: string,
  unit: Unit = 'km',
  customDistance?: number,
  customUnit: Unit = 'km',
): VdotReport | null {
  const secondsPerUnit = parsePaceTime(pace);
  if (!secondsPerUnit) return null;

  const meters = resolveDistanceMeters(distance, customDistance, customUnit);
  if (!meters) return null;

  const unitMeters = unit === 'mile' ? METERS_PER_MILE : 1000;
  const totalSeconds = (meters / unitMeters) * secondsPerUnit;
  if (!isValidRaceSpeed(meters, totalSeconds)) return null;

  return buildReportFromVdot(
    calculateVDOTRaw(meters, totalSeconds),
    distance === '5K' ? Math.round(totalSeconds) : undefined,
  );
}

export function computeVdotReportFromVdot(vdot: number): VdotReport | null {
  if (
    !Number.isFinite(vdot) ||
    vdot < VDOT_INPUT_MIN ||
    vdot > VDOT_INPUT_MAX
  ) {
    return null;
  }
  return buildReportFromVdot(vdot);
}

/** Compute 200 m to 1600 m track rep splits for Threshold, Interval, Repetition. */
export function computeTrackSplits(paces: VDOTTrainingPaces): TrackSplitRow[] {
  const zones: Array<'threshold' | 'interval' | 'repetition'> = [
    'threshold',
    'interval',
    'repetition',
  ];

  return zones.map((zone) => {
    const secondsPerKm = paces[zone];
    const splits = {} as Record<TrackSplitDistance, number>;
    for (const meters of TRACK_SPLIT_DISTANCES) {
      splits[meters] = (secondsPerKm * meters) / 1000;
    }
    return { zone, splits };
  });
}

function formatDistanceCheckpoint(
  meters: number,
  unit: Unit,
  stepMeters: number,
): string {
  const suffix = unit === 'mile' ? 'mi' : 'km';
  const units = meters / stepMeters;
  const rounded = Math.round(units * 100) / 100;
  const formatted = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(rounded < 10 ? 2 : 1).replace(/\.?0+$/, '');
  return `${formatted} ${suffix}`;
}

/**
 * Compute cumulative race checkpoint splits at every whole km or mile,
 * plus the finish line when the race distance is not a whole multiple.
 */
export function computeRaceSplits(
  distanceMeters: number,
  totalSeconds: number,
  unit: Unit = 'km',
): RaceSplit[] {
  if (
    !Number.isFinite(distanceMeters) ||
    distanceMeters <= 0 ||
    !Number.isFinite(totalSeconds) ||
    totalSeconds <= 0
  ) {
    return [];
  }

  const stepMeters = unit === 'mile' ? METERS_PER_MILE : 1000;
  const suffix = unit === 'mile' ? 'mi' : 'km';
  const splits: RaceSplit[] = [];
  const wholeSteps = Math.floor((distanceMeters + 1e-6) / stepMeters);

  for (let i = 1; i <= wholeSteps; i++) {
    const meters = i * stepMeters;
    splits.push({
      label: `${i} ${suffix}`,
      meters,
      cumulativeSeconds: (meters / distanceMeters) * totalSeconds,
    });
  }

  const lastMeters = splits.length > 0 ? splits[splits.length - 1].meters : 0;
  if (distanceMeters - lastMeters > 10) {
    splits.push({
      label: formatDistanceCheckpoint(distanceMeters, unit, stepMeters),
      meters: distanceMeters,
      cumulativeSeconds: totalSeconds,
    });
  }

  return splits;
}

/** Serialize calculator state into a shareable query string (without "?"). */
export function encodeVdotQuery(state: VdotQueryState): string {
  const params = new URLSearchParams();
  if (state.mode !== 'time') {
    params.set('m', state.mode);
  }
  if (state.mode === 'vdot') {
    if (state.vdot.trim()) params.set('v', state.vdot.trim());
  } else {
    params.set('d', state.distance);
    if (state.distance === 'custom' && state.customDistance?.trim()) {
      params.set('cd', state.customDistance.trim().replace(',', '.'));
      params.set('cu', state.customUnit === 'mile' ? 'mile' : 'km');
    }
    if (state.mode === 'time' && state.time.trim()) {
      params.set('t', state.time.trim());
    }
    if (state.mode === 'pace' && state.pace.trim()) {
      params.set('p', state.pace.trim());
    }
  }
  params.set('u', state.unit === 'mile' ? 'mile' : 'km');
  if (state.paceModel === 'bakken') params.set('pm', 'bakken');
  return params.toString();
}

/**
 * Decode calculator state from URLSearchParams. Returns null when required
 * parameters are missing or do not yield a valid VDOT report.
 */
export function decodeVdotQuery(
  params: URLSearchParams,
): VdotQueryState | null {
  const rawMode = params.get('m');
  const mode: VdotInputMode =
    rawMode === 'pace' || rawMode === 'vdot' || rawMode === 'time'
      ? rawMode
      : params.has('v')
        ? 'vdot'
        : params.has('p')
          ? 'pace'
          : 'time';

  const unit: Unit = params.get('u') === 'mile' ? 'mile' : 'km';
  const model =
    params.get('pm') === 'bakken' ? { paceModel: 'bakken' as const } : {};
  const rawDistance = params.get('d');
  const distance: RaceDistance =
    rawDistance && raceDistanceSet.has(rawDistance)
      ? (rawDistance as RaceDistance)
      : '5K';
  const rawCustom = params.get('cd') ?? undefined;
  const customUnit: Unit = params.get('cu') === 'mile' ? 'mile' : 'km';
  const customMetersInput = rawCustom
    ? parseCustomDistance(rawCustom)
    : undefined;

  if (mode === 'vdot') {
    const rawVdot = params.get('v')?.trim() ?? '';
    const parsed = parseVdotInput(rawVdot);
    if (parsed === null || !computeVdotReportFromVdot(parsed)) return null;
    return {
      mode: 'vdot',
      distance: '5K',
      customUnit,
      time: '20:00',
      pace: '4:00',
      vdot: String(parsed),
      unit,
      ...model,
    };
  }

  if (mode === 'pace') {
    const rawPace = params.get('p')?.trim() ?? '';
    if (!rawPace) return null;
    const report = computeVdotReportFromPace(
      distance,
      rawPace,
      unit,
      customMetersInput,
      customUnit,
    );
    if (!report) return null;
    return {
      mode: 'pace',
      distance,
      customDistance:
        distance === 'custom' && customMetersInput !== undefined
          ? String(customMetersInput)
          : undefined,
      customUnit,
      time: '20:00',
      pace: rawPace,
      vdot: report.vdot.toFixed(1),
      unit,
      ...model,
    };
  }

  const rawTime = params.get('t')?.trim() ?? '';
  if (!rawTime) return null;
  const report = computeVdotReportFromTime(
    distance,
    rawTime,
    customMetersInput,
    customUnit,
  );
  if (!report) return null;
  return {
    mode: 'time',
    distance,
    customDistance:
      distance === 'custom' && customMetersInput !== undefined
        ? String(customMetersInput)
        : undefined,
    customUnit,
    time: rawTime,
    pace: '4:00',
    vdot: report.vdot.toFixed(1),
    unit,
    ...model,
  };
}

export interface VdotChartRow {
  vdot: number;
  fiveK: number;
  tenK: number;
  half: number;
  marathon: number;
  paces: VDOTTrainingPaces;
  nsmRanges: NsmRepRanges;
}

export function buildVdotChart(
  min = VDOT_TABLE_MIN,
  max = VDOT_TABLE_MAX,
): VdotChartRow[] {
  const rows: VdotChartRow[] = [];
  for (let vdot = min; vdot <= max; vdot++) {
    const fiveK = calculateTimeFromVDOT(vdot, DISTANCE_METERS['5K']);
    rows.push({
      vdot,
      fiveK,
      tenK: calculateTimeFromVDOT(vdot, DISTANCE_METERS['10K']),
      half: calculateTimeFromVDOT(vdot, DISTANCE_METERS['21K']),
      marathon: calculateTimeFromVDOT(vdot, DISTANCE_METERS['42K']),
      paces: getTrainingPacesFromVDOT(vdot),
      nsmRanges: getNsmRepRanges(fiveK),
    });
  }
  return rows;
}
