import type { MarathonTuneUpRace, TuneUpRaceDistance } from '../types';

export const TUNE_UP_DISTANCES: readonly TuneUpRaceDistance[] = [
  'parkrun',
  '5K',
  '10K',
  '15K',
  '21K',
];

export const TUNE_UP_METERS: Record<TuneUpRaceDistance, number> = {
  parkrun: 5000,
  '5K': 5000,
  '10K': 10000,
  '15K': 15000,
  '21K': 21097,
};

export const TUNE_UP_RACE_NAMES: Record<TuneUpRaceDistance, string> = {
  parkrun: 'Parkrun',
  '5K': '5K Race',
  '10K': '10K Race',
  '15K': '15K Race',
  '21K': 'Half Marathon',
};

export const TUNE_UP_WEEK_LABELS: Record<TuneUpRaceDistance, string> = {
  parkrun: 'Parkrun Week',
  '5K': '5K Tune-up',
  '10K': '10K Tune-up',
  '15K': '15K Tune-up',
  '21K': 'Half Marathon Tune-up',
};

export const MAX_TUNE_UP_RACES = 8;
/** Allow an explicit race up to 7 days before Week 1 so shortened plans can keep its recovery. */
export const PRIOR_RACE_MAX_DAYS = 7;

const VALID_DISTANCE_SET = new Set<string>(TUNE_UP_DISTANCES);
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const DISTANCE_TO_URL_CODE: Record<TuneUpRaceDistance, string> = {
  parkrun: 'pr',
  '5K': '5k',
  '10K': '10k',
  '15K': '15k',
  '21K': '21k',
};

const URL_CODE_TO_DISTANCE: Record<string, TuneUpRaceDistance> = {
  pr: 'parkrun',
  parkrun: 'parkrun',
  '5k': '5K',
  '10k': '10K',
  '15k': '15K',
  '21k': '21K',
  hm: '21K',
  half: '21K',
};

/** Default book tune-up offsets measured in days before marathon race day. */
export const BOOK_DEFAULT_TUNE_UP_OFFSETS: ReadonlyArray<{
  daysBeforeMarathon: number;
  distance: TuneUpRaceDistance;
}> = [
  { daysBeforeMarathon: 71, distance: 'parkrun' }, // Week 5 Saturday
  { daysBeforeMarathon: 64, distance: 'parkrun' }, // Week 6 Saturday
  { daysBeforeMarathon: 35, distance: '10K' }, // Week 10 Sunday
  { daysBeforeMarathon: 21, distance: '21K' }, // Week 12 Sunday
];

function parseIsoParts(
  isoDate: string,
): { year: number; month: number; day: number } | null {
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() + 1 !== month ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function isValidIsoDateString(value: unknown): value is string {
  return typeof value === 'string' && parseIsoParts(value) !== null;
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const parts = parseIsoParts(isoDate);
  if (!parts) return isoDate;
  const utc = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day + deltaDays),
  );
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffIsoDays(laterIso: string, earlierIso: string): number {
  const a = parseIsoParts(laterIso);
  const b = parseIsoParts(earlierIso);
  if (!a || !b) return Number.NaN;
  const aUtc = Date.UTC(a.year, a.month - 1, a.day);
  const bUtc = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((aUtc - bUtc) / 86_400_000);
}

export function getBuildStartIso(
  marathonDate: string,
  totalWeeks = 15,
): string | null {
  if (!isValidIsoDateString(marathonDate)) return null;
  const clampedWeeks = Math.max(1, Math.min(15, Math.floor(totalWeeks)));
  return shiftIsoDate(marathonDate, -(clampedWeeks * 7 - 1));
}

export function getTuneUpDateBounds(
  marathonDate: string,
  totalWeeks = 15,
): {
  buildStart: string;
  minDate: string;
  maxDate: string;
} | null {
  const buildStart = getBuildStartIso(marathonDate, totalWeeks);
  if (!buildStart) return null;
  return {
    buildStart,
    minDate: shiftIsoDate(buildStart, -PRIOR_RACE_MAX_DAYS),
    maxDate: shiftIsoDate(marathonDate, -1),
  };
}

/**
 * Default book tune-up races whose dates fall inside the active build window.
 * For a 15-week build this returns all 4 book races.
 * For a 3-week abridged build (Weeks 13-15) this returns [] because the Week 12
 * half marathon is outside the build window.
 */
export function getDefaultTuneUps(
  marathonDate: string,
  totalWeeks = 15,
): MarathonTuneUpRace[] {
  const buildStart = getBuildStartIso(marathonDate, totalWeeks);
  if (!buildStart) return [];
  const totalDays = Math.max(1, Math.min(15, Math.floor(totalWeeks))) * 7;
  const races: MarathonTuneUpRace[] = [];
  for (const item of BOOK_DEFAULT_TUNE_UP_OFFSETS) {
    if (item.daysBeforeMarathon <= totalDays - 1) {
      races.push({
        date: shiftIsoDate(marathonDate, -item.daysBeforeMarathon),
        distance: item.distance,
      });
    }
  }
  return races;
}

export function isValidMarathonTuneUpRace(
  value: unknown,
): value is MarathonTuneUpRace {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    isValidIsoDateString(record.date) &&
    typeof record.distance === 'string' &&
    VALID_DISTANCE_SET.has(record.distance)
  );
}

export function isValidMarathonTuneUps(
  value: unknown,
): value is MarathonTuneUpRace[] {
  if (!Array.isArray(value) || value.length > MAX_TUNE_UP_RACES) return false;
  const seenDates = new Set<string>();
  for (const item of value) {
    if (!isValidMarathonTuneUpRace(item)) return false;
    if (seenDates.has(item.date)) return false;
    seenDates.add(item.date);
  }
  return true;
}

/**
 * Sort chronologically, deduplicate by date, and filter to the allowed window
 * `[buildStart - PRIOR_RACE_MAX_DAYS, marathonDate - 1]`.
 */
export function normalizeMarathonTuneUps(
  races: readonly MarathonTuneUpRace[],
  marathonDate: string,
  totalWeeks = 15,
): MarathonTuneUpRace[] {
  const bounds = getTuneUpDateBounds(marathonDate, totalWeeks);
  if (!bounds) return [];
  const byDate = new Map<string, MarathonTuneUpRace>();
  for (const race of races) {
    if (!isValidMarathonTuneUpRace(race)) continue;
    if (race.date < bounds.minDate || race.date > bounds.maxDate) continue;
    byDate.set(race.date, { date: race.date, distance: race.distance });
  }
  return Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, MAX_TUNE_UP_RACES);
}

/**
 * Preserve default (`undefined`) and skip-all (`[]`) across marathon date edits,
 * while pruning any custom races that fall outside the new marathon window.
 */
export function pruneTuneUpsForMarathonDate(
  tuneUps: readonly MarathonTuneUpRace[] | undefined,
  marathonDate: string | undefined,
  totalWeeks = 15,
): MarathonTuneUpRace[] | undefined {
  if (!marathonDate || tuneUps === undefined) return undefined;
  if (tuneUps.length === 0) return [];
  return normalizeMarathonTuneUps(tuneUps, marathonDate, totalWeeks);
}

export function areSameTuneUpList(
  a: readonly MarathonTuneUpRace[],
  b: readonly MarathonTuneUpRace[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].date !== b[i].date || a[i].distance !== b[i].distance) {
      return false;
    }
  }
  return true;
}

/**
 * Compact URL encoding for `mt` query param:
 * - `undefined` -> omitted (book defaults)
 * - `[]` -> `"none"` (all tune-ups skipped)
 * - races -> `"2026-09-06:21k,2026-08-09:10k"` (sorted chronologically)
 */
export function encodeMarathonTuneUps(
  tuneUps: readonly MarathonTuneUpRace[] | undefined,
): string | undefined {
  if (tuneUps === undefined) return undefined;
  if (tuneUps.length === 0) return 'none';
  const sorted = [...tuneUps]
    .filter(isValidMarathonTuneUpRace)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, MAX_TUNE_UP_RACES);
  if (sorted.length === 0) return 'none';
  return sorted
    .map((race) => `${race.date}:${DISTANCE_TO_URL_CODE[race.distance]}`)
    .join(',');
}

export function decodeMarathonTuneUps(
  raw: string | null | undefined,
  marathonDate?: string,
  totalWeeks = 15,
): MarathonTuneUpRace[] | undefined {
  if (!raw || raw.length > 320) return undefined;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return undefined;
  if (trimmed === 'none') return [];

  const parsed: MarathonTuneUpRace[] = [];
  for (const token of trimmed.split(',')) {
    const sep = token.indexOf(':');
    if (sep <= 0) continue;
    const date = token.slice(0, sep);
    const code = token.slice(sep + 1);
    const distance = URL_CODE_TO_DISTANCE[code];
    if (!distance || !isValidIsoDateString(date)) continue;
    parsed.push({ date, distance });
  }
  if (parsed.length === 0) return undefined;
  if (marathonDate) {
    const normalized = normalizeMarathonTuneUps(
      parsed,
      marathonDate,
      totalWeeks,
    );
    return normalized.length > 0 ? normalized : undefined;
  }
  const byDate = new Map<string, MarathonTuneUpRace>();
  for (const race of parsed) byDate.set(race.date, race);
  return Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, MAX_TUNE_UP_RACES);
}

export type TuneUpValidationError =
  | 'invalid_date'
  | 'on_or_after_marathon'
  | 'too_early'
  | 'duplicate_date'
  | 'max_races';

export function validateTuneUpCandidate(params: {
  date: string;
  existingRaces: readonly MarathonTuneUpRace[];
  marathonDate: string;
  totalWeeks?: number;
  ignoreIndex?: number;
}): TuneUpValidationError | null {
  const {
    date,
    existingRaces,
    marathonDate,
    totalWeeks = 15,
    ignoreIndex,
  } = params;
  if (!isValidIsoDateString(date)) return 'invalid_date';
  const bounds = getTuneUpDateBounds(marathonDate, totalWeeks);
  if (!bounds) return 'invalid_date';
  if (date >= marathonDate) return 'on_or_after_marathon';
  if (date < bounds.minDate) return 'too_early';
  const duplicate = existingRaces.some(
    (race, idx) => idx !== ignoreIndex && race.date === date,
  );
  if (duplicate) return 'duplicate_date';
  if (ignoreIndex === undefined && existingRaces.length >= MAX_TUNE_UP_RACES) {
    return 'max_races';
  }
  return null;
}

export type TuneUpWarningCode =
  'taper_conflict' | 'close_to_marathon' | 'races_too_close';

export interface TuneUpWarning {
  code: TuneUpWarningCode;
  race: MarathonTuneUpRace;
  otherRace?: MarathonTuneUpRace;
  daysGap: number;
}

function minDaysBetweenRaces(
  earlier: TuneUpRaceDistance,
  later: TuneUpRaceDistance,
): number {
  const earlierM = TUNE_UP_METERS[earlier];
  const laterM = TUNE_UP_METERS[later];
  if (earlierM >= 21000) return laterM >= 15000 ? 21 : 14;
  if (earlierM >= 15000) return laterM >= 10000 ? 14 : 10;
  if (earlierM >= 10000) return laterM >= 10000 ? 10 : 7;
  // Two 5K / Parkrun races a week apart (7 days) match the book's Weeks 5 & 6.
  return 6;
}

function minDaysBeforeMarathon(distance: TuneUpRaceDistance): number {
  const meters = TUNE_UP_METERS[distance];
  if (meters >= 21000) return 21; // 3 weeks (book Week 12 default)
  if (meters >= 15000) return 14; // 2 weeks
  if (meters >= 10000) return 11; // outside the final 10 days
  return 7; // outside marathon race week
}

/**
 * Inspect active tune-up races for marathon taper conflicts, races too close
 * to the goal marathon, or closely spaced tune-up races.
 */
export function getTuneUpRaceWarnings(
  races: readonly MarathonTuneUpRace[],
  marathonDate: string,
  totalWeeks = 15,
): TuneUpWarning[] {
  const normalized = normalizeMarathonTuneUps(races, marathonDate, totalWeeks);
  const warnings: TuneUpWarning[] = [];

  for (let i = 0; i < normalized.length; i++) {
    const race = normalized[i];
    const daysBefore = diffIsoDays(marathonDate, race.date);
    if (daysBefore >= 1 && daysBefore <= 6) {
      warnings.push({
        code: 'taper_conflict',
        race,
        daysGap: daysBefore,
      });
    } else if (daysBefore < minDaysBeforeMarathon(race.distance)) {
      warnings.push({
        code: 'close_to_marathon',
        race,
        daysGap: daysBefore,
      });
    }

    if (i > 0) {
      const prev = normalized[i - 1];
      const gap = diffIsoDays(race.date, prev.date);
      const minGap = minDaysBetweenRaces(prev.distance, race.distance);
      if (gap < minGap) {
        warnings.push({
          code: 'races_too_close',
          race: prev,
          otherRace: race,
          daysGap: gap,
        });
      }
    }
  }

  return warnings;
}
