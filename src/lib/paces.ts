/**
 * Pace utilities for Norwegian Singles
 */

import type { PaceRange, TrainingPaceRanges, Unit } from '../types';

export const KM_PER_MILE = 1.60934;

/** Symmetric half-band (s/km) around Sub-T and marathon pace anchors (±3 s/km). */
export const SUB_T_PACE_BAND_SEC_PER_KM = 3;

/** Slower ceiling offset (s/km) above the easy pace anchor (+20 s/km). */
export const EASY_PACE_BAND_SEC_PER_KM = 20;

/**
 * Format seconds-per-km as a mm:ss string.
 * Pass unit='mile' to convert to min/mile before formatting.
 */
export function formatPace(secondsPerKm: number, unit: Unit = 'km'): string {
  const safeSeconds = Number.isFinite(secondsPerKm)
    ? Math.max(0, secondsPerKm)
    : 0;
  const pace = Math.round(
    unit === 'mile' ? safeSeconds * KM_PER_MILE : safeSeconds,
  );
  const mins = Math.floor(pace / 60);
  const secs = pace % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Derive a symmetric pace range around a Sub-T or marathon pace anchor (s/km).
 * Example: 254 s/km (4:14/km) ± 3 s/km → { minSecPerKm: 251, maxSecPerKm: 257 }.
 */
export function getSubTPaceRange(
  secondsPerKm: number,
  halfBandSecPerKm = SUB_T_PACE_BAND_SEC_PER_KM,
): PaceRange {
  const safeAnchor =
    Number.isFinite(secondsPerKm) && secondsPerKm > 0
      ? Math.round(secondsPerKm)
      : 1;
  const safeBand =
    Number.isFinite(halfBandSecPerKm) && halfBandSecPerKm >= 0
      ? Math.round(halfBandSecPerKm)
      : SUB_T_PACE_BAND_SEC_PER_KM;
  const minSecPerKm = Math.max(1, safeAnchor - safeBand);
  const maxSecPerKm = Math.max(minSecPerKm, safeAnchor + safeBand);
  return { minSecPerKm, maxSecPerKm };
}

/**
 * Derive an easy pace range from the fastest easy anchor to a slower ceiling (s/km).
 * Example: 343 s/km (5:43/km) + 20 s/km → { minSecPerKm: 343, maxSecPerKm: 363 }.
 */
export function getEasyPaceRange(
  secondsPerKm: number,
  slowerBandSecPerKm = EASY_PACE_BAND_SEC_PER_KM,
): PaceRange {
  const safeAnchor =
    Number.isFinite(secondsPerKm) && secondsPerKm > 0
      ? Math.round(secondsPerKm)
      : 1;
  const safeBand =
    Number.isFinite(slowerBandSecPerKm) && slowerBandSecPerKm >= 0
      ? Math.round(slowerBandSecPerKm)
      : EASY_PACE_BAND_SEC_PER_KM;
  return {
    minSecPerKm: safeAnchor,
    maxSecPerKm: safeAnchor + safeBand,
  };
}

function isValidPaceRange(value: unknown): value is PaceRange {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<PaceRange>;
  return (
    typeof candidate.minSecPerKm === 'number' &&
    Number.isFinite(candidate.minSecPerKm) &&
    candidate.minSecPerKm > 0 &&
    typeof candidate.maxSecPerKm === 'number' &&
    Number.isFinite(candidate.maxSecPerKm) &&
    candidate.maxSecPerKm >= candidate.minSecPerKm
  );
}

/**
 * Build deterministic training pace ranges for all NSA zones.
 * Falls back to deriving ranges from scalar paces when `ranges` is absent
 * (e.g. legacy localStorage plans).
 */
export function getTrainingPaceRanges(paces: {
  rep3min: number;
  rep6min: number;
  rep10min: number;
  easy: number;
  marathonPace: number;
  ranges?: Partial<TrainingPaceRanges>;
}): TrainingPaceRanges {
  const existing = paces.ranges;
  return {
    rep3min: isValidPaceRange(existing?.rep3min)
      ? existing.rep3min
      : getSubTPaceRange(paces.rep3min),
    rep6min: isValidPaceRange(existing?.rep6min)
      ? existing.rep6min
      : getSubTPaceRange(paces.rep6min),
    rep10min: isValidPaceRange(existing?.rep10min)
      ? existing.rep10min
      : getSubTPaceRange(paces.rep10min),
    easy: isValidPaceRange(existing?.easy)
      ? existing.easy
      : getEasyPaceRange(paces.easy),
    marathonPace: isValidPaceRange(existing?.marathonPace)
      ? existing.marathonPace
      : getSubTPaceRange(paces.marathonPace),
  };
}

/**
 * Format a pace range as "mm:ss–mm:ss" (or with a custom separator such as "-"
 * for Intervals.icu syntax). Always orders faster pace first.
 */
export function formatPaceRange(
  range: PaceRange,
  unit: Unit = 'km',
  separator = '–',
): string {
  const fast = Math.min(range.minSecPerKm, range.maxSecPerKm);
  const slow = Math.max(range.minSecPerKm, range.maxSecPerKm);
  const fastStr = formatPace(fast, unit);
  const slowStr = formatPace(slow, unit);
  return fastStr === slowStr ? fastStr : `${fastStr}${separator}${slowStr}`;
}

/**
 * Convert seconds-per-km to treadmill speed in km/h (unit='km') or mph (unit='mile'),
 * rounded to one decimal place. Returns 0 on invalid or non-positive inputs.
 */
export function paceToSpeed(secondsPerKm: number, unit: Unit = 'km'): number {
  if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return 0;
  const secondsPerUnit =
    unit === 'mile' ? secondsPerKm * KM_PER_MILE : secondsPerKm;
  if (!Number.isFinite(secondsPerUnit) || secondsPerUnit <= 0) return 0;
  return Math.round((3600 / secondsPerUnit) * 10) / 10;
}

/**
 * Format seconds-per-km as a treadmill speed string with one decimal place
 * (e.g. "14.2" for km/h or "8.8" for mph).
 */
export function formatSpeed(secondsPerKm: number, unit: Unit = 'km'): string {
  return paceToSpeed(secondsPerKm, unit).toFixed(1);
}

/**
 * Format a pace range as an ascending treadmill speed range
 * (slower pace = lower speed first, faster pace = higher speed second),
 * e.g. "14.0–14.3".
 */
export function formatSpeedRange(
  range: PaceRange,
  unit: Unit = 'km',
  separator = '–',
): string {
  const fastSecPerKm = Math.min(range.minSecPerKm, range.maxSecPerKm);
  const slowSecPerKm = Math.max(range.minSecPerKm, range.maxSecPerKm);
  const lowSpeed = formatSpeed(slowSecPerKm, unit);
  const highSpeed = formatSpeed(fastSecPerKm, unit);
  return lowSpeed === highSpeed
    ? lowSpeed
    : `${lowSpeed}${separator}${highSpeed}`;
}

export function paceUnitLabel(unit: Unit): 'min/km' | 'min/mi' {
  return unit === 'km' ? 'min/km' : 'min/mi';
}

export function speedUnitLabel(unit: Unit): 'km/h' | 'mph' {
  return unit === 'km' ? 'km/h' : 'mph';
}

/**
 * Parse a time string (mm:ss or h:mm:ss) into total seconds.
 * Returns null if the format is invalid or values are out of range.
 */
export function parseTime(timeStr: string): number | null {
  if (!timeStr) return null;

  const parts = timeStr.split(':').map(Number);

  if (parts.some(isNaN)) return null;

  if (parts.length === 2) {
    const [mins, secs] = parts;
    if (secs >= 60 || secs < 0 || mins < 0) return null;
    return mins * 60 + secs;
  }

  if (parts.length === 3) {
    const [hours, mins, secs] = parts;
    if (secs >= 60 || secs < 0 || mins >= 60 || mins < 0 || hours < 0)
      return null;
    return hours * 3600 + mins * 60 + secs;
  }

  return null;
}

/**
 * Add time separators to digits entered in a mobile-friendly time field.
 * The last two digits are seconds; marathon inputs may also include hours.
 */
export function formatTimeInput(value: string, includeHours = false): string {
  const digits = value.replace(/\D/g, '');

  if (!digits) return '';

  if (includeHours && digits.length > 4) {
    const minuteSecond = digits.slice(-4);
    return `${digits.slice(0, -4)}:${minuteSecond.slice(
      0,
      2,
    )}:${minuteSecond.slice(2)}`;
  }

  if (digits.length > 2) {
    return `${digits.slice(0, -2)}:${digits.slice(-2)}`;
  }

  return digits;
}

/**
 * Format total seconds as mm:ss (or h:mm:ss when >= 1 hour).
 */
export function formatTime(totalSeconds: number): string {
  const safeSeconds = Number.isFinite(totalSeconds)
    ? Math.max(0, totalSeconds)
    : 0;
  const rounded = Math.round(safeSeconds);
  const hours = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;

  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const HR_MIN_BPM = 100;
export const HR_MAX_BPM = 230;

export type EffortZoneKey =
  'easy' | 'rep10min' | 'rep6min' | 'rep3min' | 'marathonPace';

export interface HeartRateCalibration {
  maxHr?: number;
  lthr?: number;
}

export interface EffortPercentRange {
  min?: number;
  max: number;
}

export interface EffortBpmRange {
  min?: number;
  max: number;
  basis: 'maxHr' | 'lthr';
}

export interface EffortZoneGuidance {
  zone: EffortZoneKey;
  maxHrPct: EffortPercentRange;
  lthrPct: EffortPercentRange;
  rpe: string;
  bpm?: EffortBpmRange;
}

interface ZoneDefinition {
  maxHrPct: EffortPercentRange;
  lthrPct: EffortPercentRange;
  rpe: string;
}

const EFFORT_ZONES: Record<EffortZoneKey, ZoneDefinition> = {
  easy: {
    maxHrPct: { max: 70 },
    lthrPct: { max: 80 },
    rpe: '2–3',
  },
  rep10min: {
    maxHrPct: { min: 82, max: 87 },
    lthrPct: { min: 91, max: 95 },
    rpe: '6',
  },
  rep6min: {
    maxHrPct: { min: 85, max: 89 },
    lthrPct: { min: 93, max: 97 },
    rpe: '6.5',
  },
  rep3min: {
    maxHrPct: { min: 87, max: 91 },
    lthrPct: { min: 95, max: 99 },
    rpe: '7',
  },
  marathonPace: {
    maxHrPct: { min: 80, max: 85 },
    lthrPct: { min: 88, max: 93 },
    rpe: '5–6',
  },
};

/**
 * Parse and validate a heart rate value in BPM (100–230).
 * Returns a rounded integer when valid, or undefined otherwise.
 */
export function parseHrBpm(
  value: string | number | null | undefined,
): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const num = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(num)) return undefined;
  const rounded = Math.round(num);
  if (rounded < HR_MIN_BPM || rounded > HR_MAX_BPM) return undefined;
  return rounded;
}

/**
 * Compute heart rate percentage ranges, RPE cues, and optional calibrated BPM
 * targets for a Norwegian Singles effort zone.
 */
export function getEffortZoneGuidance(
  zone: EffortZoneKey,
  calibration?: HeartRateCalibration,
): EffortZoneGuidance {
  const def = EFFORT_ZONES[zone];
  const validMaxHr = parseHrBpm(calibration?.maxHr);
  const validLthr = parseHrBpm(calibration?.lthr);

  let bpm: EffortBpmRange | undefined;
  if (validMaxHr !== undefined) {
    bpm = {
      min:
        def.maxHrPct.min !== undefined
          ? Math.round((validMaxHr * def.maxHrPct.min) / 100)
          : undefined,
      max: Math.round((validMaxHr * def.maxHrPct.max) / 100),
      basis: 'maxHr',
    };
  } else if (validLthr !== undefined) {
    bpm = {
      min:
        def.lthrPct.min !== undefined
          ? Math.round((validLthr * def.lthrPct.min) / 100)
          : undefined,
      max: Math.round((validLthr * def.lthrPct.max) / 100),
      basis: 'lthr',
    };
  }

  return {
    zone,
    maxHrPct: def.maxHrPct,
    lthrPct: def.lthrPct,
    rpe: def.rpe,
    bpm,
  };
}

/**
 * Format a compact single-line effort cue string, e.g.:
 * - Uncalibrated easy: "<=70% HRmax · RPE 2–3"
 * - Calibrated easy (190 maxHr): "<=133 bpm · <=70% HRmax · RPE 2–3"
 * - Calibrated 10-min rep (190 maxHr): "156–165 bpm · 82–87% HRmax · RPE 6"
 */
export function formatEffortCue(
  guidance: EffortZoneGuidance,
  labels: {
    hrMax?: string;
    lthr?: string;
    bpm?: string;
    rpe?: string;
  } = {},
): string {
  const hrMaxLabel = labels.hrMax ?? 'HRmax';
  const lthrLabel = labels.lthr ?? 'LTHR';
  const bpmLabel = labels.bpm ?? 'bpm';
  const rpeLabel = labels.rpe ?? 'RPE';

  const parts: string[] = [];

  if (guidance.bpm) {
    const bpmText =
      guidance.bpm.min !== undefined
        ? `${guidance.bpm.min}–${guidance.bpm.max} ${bpmLabel}`
        : `<=${guidance.bpm.max} ${bpmLabel}`;
    parts.push(bpmText);

    if (guidance.bpm.basis === 'lthr') {
      const pctText =
        guidance.lthrPct.min !== undefined
          ? `${guidance.lthrPct.min}–${guidance.lthrPct.max}% ${lthrLabel}`
          : `<=${guidance.lthrPct.max}% ${lthrLabel}`;
      parts.push(pctText);
    } else {
      const pctText =
        guidance.maxHrPct.min !== undefined
          ? `${guidance.maxHrPct.min}–${guidance.maxHrPct.max}% ${hrMaxLabel}`
          : `<=${guidance.maxHrPct.max}% ${hrMaxLabel}`;
      parts.push(pctText);
    }
  } else {
    const pctText =
      guidance.maxHrPct.min !== undefined
        ? `${guidance.maxHrPct.min}–${guidance.maxHrPct.max}% ${hrMaxLabel}`
        : `<=${guidance.maxHrPct.max}% ${hrMaxLabel}`;
    parts.push(pctText);
  }

  parts.push(`${rpeLabel} ${guidance.rpe}`);
  return parts.join(' · ');
}

/**
 * Convert a mm:ss pace string between km and mile units using KM_PER_MILE.
 * Returns the original string unchanged when units match or the input is empty/unparseable.
 */
export function convertPaceString(
  paceStr: string,
  fromUnit: Unit,
  toUnit: Unit,
): string {
  if (fromUnit === toUnit) return paceStr;
  const trimmed = paceStr.trim();
  if (!/^\d+:\d+$/.test(trimmed)) return paceStr;

  const parsedSeconds = parseTime(trimmed);
  if (parsedSeconds === null || parsedSeconds <= 0) return paceStr;

  const secondsPerKm =
    fromUnit === 'mile' ? parsedSeconds / KM_PER_MILE : parsedSeconds;
  return formatPace(secondsPerKm, toUnit);
}

/**
 * Convert a positive numeric distance string between km and mile units using KM_PER_MILE.
 * Formats to at most 2 decimal places without trailing zeros.
 * Returns the original string unchanged when units match or the input is empty/invalid.
 */
export function convertDistanceString(
  distanceStr: string,
  fromUnit: Unit,
  toUnit: Unit,
): string {
  if (fromUnit === toUnit) return distanceStr;
  const trimmed = distanceStr.trim();
  if (!trimmed) return distanceStr;

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return distanceStr;

  const converted =
    fromUnit === 'mile' ? parsed * KM_PER_MILE : parsed / KM_PER_MILE;
  return Number(converted.toFixed(2)).toString();
}
