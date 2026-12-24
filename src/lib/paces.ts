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
 * Format a distance in metres using the runner's preferred unit ('km' or 'mile').
 * In km mode, distances under 1000 m render in metres and >= 1000 m in km.
 * In mile mode, distances convert via KM_PER_MILE and render cleanly in mi.
 */
export function formatDistance(
  distanceM: number,
  unit: 'km' | 'mile' = 'km',
): string {
  if (unit === 'mile') {
    const miles = distanceM / (KM_PER_MILE * 1000);
    const rounded =
      miles >= 0.95
        ? Math.round(miles * 10) / 10
        : Math.round(miles * 100) / 100;
    return `${rounded} mi`;
  }

  if (distanceM < 1000) return `${distanceM} m`;
  const km = Math.round((distanceM / 1000) * 100) / 100;
  return `${km} km`;
}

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
