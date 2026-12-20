/**
 * URL query parameter helpers for the VDOT calculator.
 * Encodes/decodes distance, race time, and pace unit so VDOT results can be
 * shared, bookmarked, and restored on reload without adding history entries.
 */
import type { Unit } from '../types';
import { formatTime } from './vdot';
import {
  computeVdotReport,
  parseRaceTime,
  VDOT_DISTANCES,
  type VdotDistance,
} from './vdot-report';

export interface VdotUrlState {
  distance: VdotDistance;
  time: string;
  unit: Unit;
}

const VALID_DISTANCES = new Map<string, VdotDistance>(
  VDOT_DISTANCES.map((distance) => [distance.toUpperCase(), distance]),
);

function parseDistanceParam(raw: string | null): VdotDistance | null {
  if (!raw) return null;
  return VALID_DISTANCES.get(raw.trim().toUpperCase()) ?? null;
}

function parseUnitParam(raw: string | null): Unit | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'km') return 'km';
  if (normalized === 'mile' || normalized === 'mi') return 'mile';
  return null;
}

/**
 * Parse `distance`, `time`, and `unit` from a URL query string.
 * Returns null when none of the VDOT params are present so callers can skip
 * unnecessary state updates on plain page loads.
 */
export function parseVdotUrlParams(
  search: string,
  defaults: VdotUrlState,
): VdotUrlState | null {
  const params = new URLSearchParams(search);
  const rawDistance = params.get('distance');
  const rawTime = params.get('time');
  const rawUnit = params.get('unit');

  if (rawDistance === null && rawTime === null && rawUnit === null) {
    return null;
  }

  const unit = parseUnitParam(rawUnit) ?? defaults.unit;
  const parsedDistance = parseDistanceParam(rawDistance);
  const trimmedTime = rawTime?.trim() ?? '';
  const parsedSeconds = trimmedTime ? parseRaceTime(trimmedTime) : null;
  const normalizedTime = parsedSeconds ? formatTime(parsedSeconds) : null;

  let distance = defaults.distance;
  let time = defaults.time;

  if (parsedDistance && normalizedTime) {
    if (computeVdotReport(parsedDistance, normalizedTime)) {
      distance = parsedDistance;
      time = normalizedTime;
    }
  } else if (parsedDistance) {
    if (computeVdotReport(parsedDistance, defaults.time)) {
      distance = parsedDistance;
    }
  } else if (normalizedTime) {
    if (computeVdotReport(defaults.distance, normalizedTime)) {
      time = normalizedTime;
    }
  }

  return { distance, time, unit };
}

/**
 * Build a relative URL (`pathname + search + hash`) with updated `distance`,
 * `time`, and `unit` query parameters while preserving unrelated params/hash.
 */
export function buildVdotUrl(currentHref: string, state: VdotUrlState): string {
  const url = new URL(currentHref);
  const seconds = parseRaceTime(state.time);
  const normalizedTime = seconds ? formatTime(seconds) : state.time.trim();

  url.searchParams.set('distance', state.distance);
  url.searchParams.set('time', normalizedTime);
  url.searchParams.set('unit', state.unit);

  return `${url.pathname}${url.search}${url.hash}`;
}
