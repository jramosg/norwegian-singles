import type {
  DatedSessionOverrides,
  DatedSlotKey,
  EasySessionOverride,
  Locale,
  SessionOverride,
  SessionOverrides,
  SessionPart,
  SessionSlotKey,
  SubTPaceColumn,
  SubTSessionOverride,
  TrainingPaces,
  Unit,
  WorkoutSettings,
} from '../types';
import type { Workout } from './custom-workouts';
import {
  getSessionMinutes,
  getSubTWorkMinutes,
  type DaySession,
  type DoubleDaySession,
  type EasySession,
  type SubTSession,
  type WeeklyPlan,
} from './training-plans';
import { formatDistanceForUnit } from './distance-format';
import { workoutTiming } from './workout-settings';

export const MIN_EASY_OVERRIDE_MIN = 15;
export const MAX_EASY_OVERRIDE_MIN = 240;
export const MIN_SUBT_REPS = 1;
export const MAX_SUBT_REPS = 30;
export const MIN_SUBT_REP_MIN = 1;
export const MAX_SUBT_REP_MIN = 60;
export const MIN_SUBT_REP_DISTANCE_M = 200;
export const MAX_SUBT_REP_DISTANCE_M = 15000;
export const MIN_RECOVERY_SEC = 15;
export const MAX_RECOVERY_SEC = 600;

const VALID_SLOT_RE = /^[0-6][ap]?$/;
const VALID_DATED_SLOT_RE = /^(\d{4}-\d{2}-\d{2})([ap])?$/;
const PACE_TO_CODE: Record<SubTPaceColumn, string> = {
  rep3min: '3',
  rep6min: '6',
  rep10min: '10',
};
const CODE_TO_PACE: Record<string, SubTPaceColumn> = {
  '3': 'rep3min',
  '6': 'rep6min',
  '10': 'rep10min',
};

function isRealIsoDate(isoDate: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const utc = new Date(Date.UTC(y, mo - 1, d));
  return (
    utc.getUTCFullYear() === y &&
    utc.getUTCMonth() + 1 === mo &&
    utc.getUTCDate() === d
  );
}

export function makeSlotKey(
  dayIdx: number,
  part?: SessionPart,
): SessionSlotKey {
  const suffix = part === 'morning' ? 'a' : part === 'afternoon' ? 'p' : '';
  return `${dayIdx}${suffix}` as SessionSlotKey;
}

export function makeDatedSlotKey(
  isoDate: string,
  part?: SessionPart,
): DatedSlotKey {
  const suffix = part === 'morning' ? 'a' : part === 'afternoon' ? 'p' : '';
  return `${isoDate}${suffix}`;
}

export function parseSlotKey(
  key: string,
): { dayIdx: number; part?: SessionPart } | null {
  if (!VALID_SLOT_RE.test(key)) return null;
  const dayIdx = Number(key[0]);
  const suffix = key[1];
  const part: SessionPart | undefined =
    suffix === 'a' ? 'morning' : suffix === 'p' ? 'afternoon' : undefined;
  return { dayIdx, part };
}

export function parseDatedSlotKey(
  key: string,
): { date: string; part?: SessionPart } | null {
  const m = VALID_DATED_SLOT_RE.exec(key);
  if (!m || !isRealIsoDate(m[1])) return null;
  const part: SessionPart | undefined =
    m[2] === 'a' ? 'morning' : m[2] === 'p' ? 'afternoon' : undefined;
  return { date: m[1], part };
}

export function isValidSessionOverride(
  value: unknown,
): value is SessionOverride {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const ov = value as Record<string, unknown>;
  if (ov.kind === 'easy') {
    return (
      typeof ov.durationMin === 'number' &&
      Number.isInteger(ov.durationMin) &&
      ov.durationMin >= MIN_EASY_OVERRIDE_MIN &&
      ov.durationMin <= MAX_EASY_OVERRIDE_MIN
    );
  }
  if (ov.kind === 'subT') {
    const validPace =
      ov.paceColumn === 'rep3min' ||
      ov.paceColumn === 'rep6min' ||
      ov.paceColumn === 'rep10min';
    const validReps =
      typeof ov.reps === 'number' &&
      Number.isInteger(ov.reps) &&
      ov.reps >= MIN_SUBT_REPS &&
      ov.reps <= MAX_SUBT_REPS;
    const validRec =
      typeof ov.recoverySeconds === 'number' &&
      Number.isInteger(ov.recoverySeconds) &&
      ov.recoverySeconds >= MIN_RECOVERY_SEC &&
      ov.recoverySeconds <= MAX_RECOVERY_SEC;
    const hasMin = ov.repDurationMin !== undefined;
    const hasDist = ov.repDistanceM !== undefined;
    if (!validPace || !validReps || !validRec || hasMin === hasDist) {
      return false;
    }
    if (hasMin) {
      return (
        typeof ov.repDurationMin === 'number' &&
        Number.isInteger(ov.repDurationMin) &&
        ov.repDurationMin >= MIN_SUBT_REP_MIN &&
        ov.repDurationMin <= MAX_SUBT_REP_MIN
      );
    }
    return (
      typeof ov.repDistanceM === 'number' &&
      Number.isInteger(ov.repDistanceM) &&
      ov.repDistanceM >= MIN_SUBT_REP_DISTANCE_M &&
      ov.repDistanceM <= MAX_SUBT_REP_DISTANCE_M
    );
  }
  return false;
}

export function isValidSessionOverrides(
  value: unknown,
): value is SessionOverrides {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0 || entries.length > 14) return false;
  return entries.every(
    ([slot, ov]) => VALID_SLOT_RE.test(slot) && isValidSessionOverride(ov),
  );
}

export function isValidDatedSessionOverrides(
  value: unknown,
): value is DatedSessionOverrides {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0 || entries.length > 60) return false;
  return entries.every(
    ([slot, ov]) =>
      parseDatedSlotKey(slot) !== null && isValidSessionOverride(ov),
  );
}

/**
 * Resolve a single Sub-T session with an override while preserving the base
 * warm-up + cool-down budget (never compressing WU/CD) and recalculating total
 * session duration from reps, work length/distance, and recovery.
 */
export function resolveOverriddenSubTSession(
  base: SubTSession,
  override: SubTSessionOverride,
  paces: TrainingPaces,
): SubTSession {
  const baseWorkMin = getSubTWorkMinutes(base, paces);
  const baseRecMin = Math.max(0, base.reps - 1) * (base.recoverySeconds / 60);
  const baseWuCdMin = Math.max(
    10,
    Math.round(base.totalDurationMin - baseWorkMin - baseRecMin),
  );

  const nextPace = paces[override.paceColumn];
  const isDistance = override.repDistanceM !== undefined;
  const repDurationMin = isDistance
    ? nextPace > 0
      ? Math.max(
          1,
          Math.round(((override.repDistanceM! / 1000) * nextPace) / 60),
        )
      : base.repDurationMin
    : override.repDurationMin!;
  const newWorkMin = isDistance
    ? nextPace > 0
      ? ((override.reps * override.repDistanceM!) / 1000) * (nextPace / 60)
      : override.reps * repDurationMin
    : override.reps * override.repDurationMin!;
  const newRecMin =
    Math.max(0, override.reps - 1) * (override.recoverySeconds / 60);
  const totalDurationMin = Math.max(
    Math.ceil(newWorkMin + newRecMin),
    Math.round(baseWuCdMin + newWorkMin + newRecMin),
  );

  const preserveRecRange =
    override.recoverySeconds === base.recoverySeconds &&
    base.recoverySecondsMax !== undefined;

  return {
    ...base,
    reps: override.reps,
    repDurationMin,
    repDistanceM: isDistance ? override.repDistanceM : undefined,
    paceColumn: override.paceColumn,
    recoverySeconds: override.recoverySeconds,
    recoverySecondsMax: preserveRecRange ? base.recoverySecondsMax : undefined,
    totalDurationMin,
  };
}

function isSameEasy(base: EasySession, ov: EasySessionOverride): boolean {
  return base.durationMin === ov.durationMin;
}

/** Combined single-run duration when joining a double easy day. */
export function combineDoubleEasyMinutes(
  day: Pick<DoubleDaySession, 'morning' | 'afternoon'>,
): number {
  return Math.min(
    MAX_EASY_OVERRIDE_MIN,
    day.morning.durationMin + day.afternoon.durationMin,
  );
}

function isSameSubT(base: SubTSession, ov: SubTSessionOverride): boolean {
  if (
    base.reps !== ov.reps ||
    base.paceColumn !== ov.paceColumn ||
    base.recoverySeconds !== ov.recoverySeconds
  ) {
    return false;
  }
  if (ov.repDistanceM !== undefined) {
    return base.repDistanceM === ov.repDistanceM;
  }
  return (
    base.repDistanceM === undefined && base.repDurationMin === ov.repDurationMin
  );
}

/**
 * Remove overrides that are incompatible with the base plan structure or
 * identical to the underlying base session.
 */
export function pruneSessionOverrides(
  basePlan: WeeklyPlan,
  overrides: SessionOverrides | undefined,
): SessionOverrides | undefined {
  if (!overrides) return undefined;
  const next: SessionOverrides = {};
  for (const [rawKey, ov] of Object.entries(overrides)) {
    if (!ov || !isValidSessionOverride(ov)) continue;
    const parsed = parseSlotKey(rawKey);
    if (!parsed) continue;
    const day = basePlan.days[parsed.dayIdx];
    if (!day) continue;

    if (
      day.kind === 'easy' &&
      !day.xSession &&
      !parsed.part &&
      ov.kind === 'easy'
    ) {
      if (!isSameEasy(day, ov)) next[rawKey as SessionSlotKey] = ov;
    } else if (day.kind === 'double' && ov.kind === 'easy') {
      if (!parsed.part) {
        next[rawKey as SessionSlotKey] = ov;
      } else {
        const dayJoin = overrides[makeSlotKey(parsed.dayIdx)];
        if (
          !(dayJoin?.kind === 'easy' && isValidSessionOverride(dayJoin)) &&
          !isSameEasy(day[parsed.part], ov)
        ) {
          next[rawKey as SessionSlotKey] = ov;
        }
      }
    } else if (day.kind === 'subT' && !parsed.part && ov.kind === 'subT') {
      if (!isSameSubT(day, ov)) next[rawKey as SessionSlotKey] = ov;
    } else if (day.kind === 'doubleSubT' && parsed.part && ov.kind === 'subT') {
      if (!isSameSubT(day[parsed.part], ov))
        next[rawKey as SessionSlotKey] = ov;
    }
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

/**
 * Apply recurring session overrides onto an adapted WeeklyPlan.
 */
export function applySessionOverrides(
  basePlan: WeeklyPlan,
  overrides: SessionOverrides | undefined,
  paces: TrainingPaces,
): WeeklyPlan {
  if (!overrides || Object.keys(overrides).length === 0) return basePlan;

  let changed = false;
  const nextDays = basePlan.days.map((day, dayIdx): DaySession => {
    if (day.kind === 'easy' && !day.xSession) {
      const ov = overrides[makeSlotKey(dayIdx)];
      if (
        ov?.kind === 'easy' &&
        isValidSessionOverride(ov) &&
        !isSameEasy(day, ov)
      ) {
        changed = true;
        return { ...day, durationMin: ov.durationMin };
      }
      return day;
    }
    if (day.kind === 'double') {
      const joinedOv = overrides[makeSlotKey(dayIdx)];
      if (joinedOv?.kind === 'easy' && isValidSessionOverride(joinedOv)) {
        changed = true;
        return { kind: 'easy', durationMin: joinedOv.durationMin };
      }
      const amOv = overrides[makeSlotKey(dayIdx, 'morning')];
      const pmOv = overrides[makeSlotKey(dayIdx, 'afternoon')];
      const morning =
        amOv?.kind === 'easy' &&
        isValidSessionOverride(amOv) &&
        !isSameEasy(day.morning, amOv)
          ? { ...day.morning, durationMin: amOv.durationMin }
          : day.morning;
      const afternoon =
        pmOv?.kind === 'easy' &&
        isValidSessionOverride(pmOv) &&
        !isSameEasy(day.afternoon, pmOv)
          ? { ...day.afternoon, durationMin: pmOv.durationMin }
          : day.afternoon;
      if (morning !== day.morning || afternoon !== day.afternoon) {
        changed = true;
        return { ...day, morning, afternoon };
      }
      return day;
    }
    if (day.kind === 'subT') {
      const ov = overrides[makeSlotKey(dayIdx)];
      if (
        ov?.kind === 'subT' &&
        isValidSessionOverride(ov) &&
        !isSameSubT(day, ov)
      ) {
        changed = true;
        return resolveOverriddenSubTSession(day, ov, paces);
      }
      return day;
    }
    if (day.kind === 'doubleSubT') {
      const amOv = overrides[makeSlotKey(dayIdx, 'morning')];
      const pmOv = overrides[makeSlotKey(dayIdx, 'afternoon')];
      const morning =
        amOv?.kind === 'subT' &&
        isValidSessionOverride(amOv) &&
        !isSameSubT(day.morning, amOv)
          ? resolveOverriddenSubTSession(day.morning, amOv, paces)
          : day.morning;
      const afternoon =
        pmOv?.kind === 'subT' &&
        isValidSessionOverride(pmOv) &&
        !isSameSubT(day.afternoon, pmOv)
          ? resolveOverriddenSubTSession(day.afternoon, pmOv, paces)
          : day.afternoon;
      if (morning !== day.morning || afternoon !== day.afternoon) {
        changed = true;
        return { ...day, morning, afternoon };
      }
      return day;
    }
    return day;
  }) as WeeklyPlan['days'];

  if (!changed) return basePlan;

  const totalMinutes = nextDays.reduce(
    (sum, day) => sum + getSessionMinutes(day),
    0,
  );
  return {
    ...basePlan,
    hours: totalMinutes / 60,
    days: nextDays,
  };
}

/** Apply any matching typed dated override(s) to a single calendar day's session. */
export function applyDatedOverrideToDay(
  day: DaySession,
  isoDate: string,
  datedOverrides: DatedSessionOverrides | undefined,
  paces: TrainingPaces,
): DaySession {
  if (!datedOverrides || !isoDate) return day;

  if (day.kind === 'easy' && !day.xSession) {
    const ov = datedOverrides[makeDatedSlotKey(isoDate)];
    if (
      ov?.kind === 'easy' &&
      isValidSessionOverride(ov) &&
      !isSameEasy(day, ov)
    ) {
      return { ...day, durationMin: ov.durationMin };
    }
    return day;
  }
  if (day.kind === 'double') {
    const joinedOv = datedOverrides[makeDatedSlotKey(isoDate)];
    if (joinedOv?.kind === 'easy' && isValidSessionOverride(joinedOv)) {
      return { kind: 'easy', durationMin: joinedOv.durationMin };
    }
    const amOv = datedOverrides[makeDatedSlotKey(isoDate, 'morning')];
    const pmOv = datedOverrides[makeDatedSlotKey(isoDate, 'afternoon')];
    const morning =
      amOv?.kind === 'easy' &&
      isValidSessionOverride(amOv) &&
      !isSameEasy(day.morning, amOv)
        ? { ...day.morning, durationMin: amOv.durationMin }
        : day.morning;
    const afternoon =
      pmOv?.kind === 'easy' &&
      isValidSessionOverride(pmOv) &&
      !isSameEasy(day.afternoon, pmOv)
        ? { ...day.afternoon, durationMin: pmOv.durationMin }
        : day.afternoon;
    if (morning !== day.morning || afternoon !== day.afternoon) {
      return { ...day, morning, afternoon };
    }
    return day;
  }
  if (day.kind === 'subT') {
    const ov = datedOverrides[makeDatedSlotKey(isoDate)];
    if (
      ov?.kind === 'subT' &&
      isValidSessionOverride(ov) &&
      !isSameSubT(day, ov)
    ) {
      return resolveOverriddenSubTSession(day, ov, paces);
    }
    return day;
  }
  if (day.kind === 'doubleSubT') {
    const amOv = datedOverrides[makeDatedSlotKey(isoDate, 'morning')];
    const pmOv = datedOverrides[makeDatedSlotKey(isoDate, 'afternoon')];
    const morning =
      amOv?.kind === 'subT' &&
      isValidSessionOverride(amOv) &&
      !isSameSubT(day.morning, amOv)
        ? resolveOverriddenSubTSession(day.morning, amOv, paces)
        : day.morning;
    const afternoon =
      pmOv?.kind === 'subT' &&
      isValidSessionOverride(pmOv) &&
      !isSameSubT(day.afternoon, pmOv)
        ? resolveOverriddenSubTSession(day.afternoon, pmOv, paces)
        : day.afternoon;
    if (morning !== day.morning || afternoon !== day.afternoon) {
      return { ...day, morning, afternoon };
    }
    return day;
  }
  return day;
}

/**
 * Remove dated overrides that are invalid, incompatible with the weekday's
 * recurring session structure, or identical to the recurring session.
 */
export function pruneDatedSessionOverrides(
  recurringPlan: WeeklyPlan,
  datedOverrides: DatedSessionOverrides | undefined,
): DatedSessionOverrides | undefined {
  if (!datedOverrides) return undefined;
  const next: DatedSessionOverrides = {};
  for (const [rawKey, ov] of Object.entries(datedOverrides)) {
    if (!ov || !isValidSessionOverride(ov)) continue;
    const parsed = parseDatedSlotKey(rawKey);
    if (!parsed) continue;
    const dayIdx = (new Date(parsed.date + 'T12:00:00').getDay() + 6) % 7;
    const day = recurringPlan.days[dayIdx];
    if (!day) continue;

    if (
      day.kind === 'easy' &&
      !day.xSession &&
      !parsed.part &&
      ov.kind === 'easy'
    ) {
      if (!isSameEasy(day, ov)) next[rawKey] = ov;
    } else if (day.kind === 'double' && ov.kind === 'easy') {
      if (!parsed.part) {
        next[rawKey] = ov;
      } else {
        const dayJoin = datedOverrides[makeDatedSlotKey(parsed.date)];
        if (
          !(dayJoin?.kind === 'easy' && isValidSessionOverride(dayJoin)) &&
          !isSameEasy(day[parsed.part], ov)
        ) {
          next[rawKey] = ov;
        }
      }
    } else if (day.kind === 'subT' && !parsed.part && ov.kind === 'subT') {
      if (!isSameSubT(day, ov)) next[rawKey] = ov;
    } else if (day.kind === 'doubleSubT' && parsed.part && ov.kind === 'subT') {
      if (!isSameSubT(day[parsed.part], ov)) next[rawKey] = ov;
    }
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

/**
 * Apply typed dated overrides for a specific 7-day calendar week (`weekDates`
 * indexed 0=Mon..6=Sun) onto a recurring WeeklyPlan without mutating other weeks.
 */
export function applyDatedOverridesForWeek(
  recurringPlan: WeeklyPlan,
  datedOverrides: DatedSessionOverrides | undefined,
  weekDates: readonly string[],
  paces: TrainingPaces,
): WeeklyPlan {
  if (!datedOverrides || Object.keys(datedOverrides).length === 0) {
    return recurringPlan;
  }

  let changed = false;
  const nextDays = recurringPlan.days.map((day, dayIdx): DaySession => {
    const isoDate = weekDates[dayIdx];
    if (!isoDate) return day;
    const resolved = applyDatedOverrideToDay(
      day,
      isoDate,
      datedOverrides,
      paces,
    );
    if (resolved !== day) changed = true;
    return resolved;
  }) as WeeklyPlan['days'];

  if (!changed) return recurringPlan;

  const totalMinutes = nextDays.reduce(
    (sum, day) => sum + getSessionMinutes(day),
    0,
  );
  return {
    ...recurringPlan,
    hours: totalMinutes / 60,
    days: nextDays,
  };
}

export function countDatedOverridesForWeek(
  datedOverrides: DatedSessionOverrides | undefined,
  weekDates: readonly string[],
): number {
  if (!datedOverrides) return 0;
  const dateSet = new Set(weekDates);
  let count = 0;
  for (const [rawKey, ov] of Object.entries(datedOverrides)) {
    if (!ov || !isValidSessionOverride(ov)) continue;
    const parsed = parseDatedSlotKey(rawKey);
    if (parsed && dateSet.has(parsed.date)) count++;
  }
  return count;
}

export function getEarliestDatedOverrideDate(
  datedOverrides: DatedSessionOverrides | undefined,
): string | undefined {
  if (!datedOverrides) return undefined;
  let earliest: string | undefined;
  for (const rawKey of Object.keys(datedOverrides)) {
    const parsed = parseDatedSlotKey(rawKey);
    if (parsed && (!earliest || parsed.date < earliest)) {
      earliest = parsed.date;
    }
  }
  return earliest;
}

/** Swap override keys when the runner swaps two weekdays. */
export function swapSessionOverrides(
  overrides: SessionOverrides | undefined,
  dayA: number,
  dayB: number,
): SessionOverrides | undefined {
  if (!overrides || dayA === dayB) return overrides;
  const next: SessionOverrides = {};
  for (const [rawKey, ov] of Object.entries(overrides)) {
    const parsed = parseSlotKey(rawKey);
    if (!parsed || !ov) continue;
    const targetDay =
      parsed.dayIdx === dayA
        ? dayB
        : parsed.dayIdx === dayB
          ? dayA
          : parsed.dayIdx;
    next[makeSlotKey(targetDay, parsed.part)] = ov;
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

export function countSessionOverrides(
  overrides: SessionOverrides | undefined,
): number {
  return overrides ? Object.keys(overrides).length : 0;
}

function encodeOverrideValue(ov: SessionOverride): string {
  if (ov.kind === 'easy') {
    return `e${ov.durationMin}`;
  }
  const paceCode = PACE_TO_CODE[ov.paceColumn];
  if (ov.repDistanceM !== undefined) {
    return `d${ov.reps}x${ov.repDistanceM}x${ov.recoverySeconds}p${paceCode}`;
  }
  return `t${ov.reps}x${ov.repDurationMin}x${ov.recoverySeconds}p${paceCode}`;
}

function decodeOverrideValue(raw: string): SessionOverride | null {
  const easyMatch = /^e(\d{2,3})$/.exec(raw);
  if (easyMatch) {
    const ov: EasySessionOverride = {
      kind: 'easy',
      durationMin: Number(easyMatch[1]),
    };
    return isValidSessionOverride(ov) ? ov : null;
  }
  const subTMatch = /^([td])(\d{1,2})x(\d{1,5})x(\d{2,3})p(3|6|10)$/.exec(raw);
  if (subTMatch) {
    const paceColumn = CODE_TO_PACE[subTMatch[5]];
    const ov: SubTSessionOverride =
      subTMatch[1] === 'd'
        ? {
            kind: 'subT',
            reps: Number(subTMatch[2]),
            repDistanceM: Number(subTMatch[3]),
            recoverySeconds: Number(subTMatch[4]),
            paceColumn,
          }
        : {
            kind: 'subT',
            reps: Number(subTMatch[2]),
            repDurationMin: Number(subTMatch[3]),
            recoverySeconds: Number(subTMatch[4]),
            paceColumn,
          };
    return isValidSessionOverride(ov) ? ov : null;
  }
  return null;
}

/**
 * Compact, URL-safe encoding for shareable plan links.
 * Examples:
 * - Easy:  `0:e72`, `2p:e44`
 * - Sub-T time: `1:t3x11x90p10`
 * - Sub-T distance: `1:d3x3200x90p10`
 */
export function encodeSessionOverrides(
  overrides: SessionOverrides | undefined,
): string | undefined {
  if (!overrides) return undefined;
  const parts = Object.entries(overrides)
    .filter((entry): entry is [SessionSlotKey, SessionOverride] =>
      Boolean(entry[1] && isValidSessionOverride(entry[1])),
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slot, ov]) => `${slot}:${encodeOverrideValue(ov)}`);
  return parts.length > 0 ? parts.join(',') : undefined;
}

export function decodeSessionOverrides(
  raw: string | null | undefined,
): SessionOverrides | undefined {
  if (!raw || raw.length > 400) return undefined;
  const result: SessionOverrides = {};
  for (const token of raw.split(',')) {
    const sep = token.indexOf(':');
    if (sep <= 0) continue;
    const slot = token.slice(0, sep);
    if (!VALID_SLOT_RE.test(slot)) continue;
    const ov = decodeOverrideValue(token.slice(sep + 1));
    if (ov) result[slot as SessionSlotKey] = ov;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/**
 * Compact, URL-safe encoding for one-off dated session overrides (`dov` param).
 * Examples:
 * - Easy: `2027-01-04:e65`, `2027-01-04a:e55`
 * - Sub-T time: `2027-01-05a:t4x11x90p10`
 * - Sub-T distance: `2027-01-05:d3x3200x90p10`
 */
export function encodeDatedSessionOverrides(
  overrides: DatedSessionOverrides | undefined,
): string | undefined {
  if (!overrides) return undefined;
  const parts = Object.entries(overrides)
    .filter(
      (entry): entry is [DatedSlotKey, SessionOverride] =>
        parseDatedSlotKey(entry[0]) !== null &&
        Boolean(entry[1] && isValidSessionOverride(entry[1])),
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slot, ov]) => `${slot}:${encodeOverrideValue(ov)}`);
  return parts.length > 0 ? parts.join(',') : undefined;
}

export function decodeDatedSessionOverrides(
  raw: string | null | undefined,
): DatedSessionOverrides | undefined {
  if (!raw || raw.length > 1500) return undefined;
  const result: DatedSessionOverrides = {};
  for (const token of raw.split(',')) {
    const sep = token.indexOf(':');
    if (sep <= 0) continue;
    const slot = token.slice(0, sep);
    if (!parseDatedSlotKey(slot)) continue;
    const ov = decodeOverrideValue(token.slice(sep + 1));
    if (ov) result[slot] = ov;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

export interface EasySlotAllocation {
  slot: SessionSlotKey;
  dayIdx: number;
  part?: SessionPart;
  fromMin: number;
  toMin: number;
  deltaMin: number;
}

export interface EasyBalance4to1Plan {
  deltaSubTMin: number;
  requestedEasyDelta: number;
  actualEasyDelta: number;
  totalDeltaMin: number;
  evenDistribution: EasySlotAllocation[];
  singleSlotOptions: EasySlotAllocation[];
}

function collectEasySlots(plan: WeeklyPlan): Array<{
  slot: SessionSlotKey;
  dayIdx: number;
  part?: SessionPart;
  durationMin: number;
}> {
  const slots: Array<{
    slot: SessionSlotKey;
    dayIdx: number;
    part?: SessionPart;
    durationMin: number;
  }> = [];
  plan.days.forEach((day, dayIdx) => {
    if (day.kind === 'easy' && !day.xSession) {
      slots.push({
        slot: makeSlotKey(dayIdx),
        dayIdx,
        durationMin: day.durationMin,
      });
    } else if (day.kind === 'double') {
      slots.push({
        slot: makeSlotKey(dayIdx, 'morning'),
        dayIdx,
        part: 'morning',
        durationMin: day.morning.durationMin,
      });
      slots.push({
        slot: makeSlotKey(dayIdx, 'afternoon'),
        dayIdx,
        part: 'afternoon',
        durationMin: day.afternoon.durationMin,
      });
    }
  });
  return slots;
}

function distributeAcrossSlots(
  targets: Array<{
    slot: SessionSlotKey;
    dayIdx: number;
    part?: SessionPart;
    durationMin: number;
  }>,
  requestedDelta: number,
): EasySlotAllocation[] {
  if (targets.length === 0 || requestedDelta === 0) return [];
  const sign = requestedDelta > 0 ? 1 : -1;
  let remaining = Math.abs(requestedDelta);
  const current = targets.map((t) => ({ ...t, nextMin: t.durationMin }));

  // Round-robin 1 minute at a time so clamping at MIN/MAX redistributes cleanly
  // to other available easy slots without leaving leftover minutes unnecessarily.
  let progress = true;
  while (remaining > 0 && progress) {
    progress = false;
    for (const item of current) {
      if (remaining === 0) break;
      const candidate = item.nextMin + sign;
      if (
        candidate >= MIN_EASY_OVERRIDE_MIN &&
        candidate <= MAX_EASY_OVERRIDE_MIN
      ) {
        item.nextMin = candidate;
        remaining--;
        progress = true;
      }
    }
  }

  return current
    .filter((item) => item.nextMin !== item.durationMin)
    .map((item) => ({
      slot: item.slot,
      dayIdx: item.dayIdx,
      part: item.part,
      fromMin: item.durationMin,
      toMin: item.nextMin,
      deltaMin: item.nextMin - item.durationMin,
    }));
}

/**
 * Compute an explicit, bidirectional 4:1 easy-to-Sub-T volume allocation.
 * Works for both increases (+3 min Sub-T -> +12 min easy = +15 min total)
 * and decreases (-10 min Sub-T -> -40 min easy = -50 min total), never touching
 * rest days or converting an easy run into rest (clamps at MIN_EASY_OVERRIDE_MIN).
 */
export function computeEasyBalance4to1(
  currentPlan: WeeklyPlan,
  deltaSubTMin: number,
  longRunDayIdx: number,
): EasyBalance4to1Plan | null {
  if (!Number.isFinite(deltaSubTMin) || Math.abs(deltaSubTMin) < 0.5) {
    return null;
  }
  const requestedEasyDelta = Math.round(deltaSubTMin * 4);
  if (requestedEasyDelta === 0) return null;

  const allSlots = collectEasySlots(currentPlan);
  if (allSlots.length === 0) return null;

  // Prefer weekday easy runs (excluding the long run day); if a double easy day
  // exists on a weekday, prefer its afternoon run first, matching PR #167.
  const nonLongSlots = allSlots.filter((s) => s.dayIdx !== longRunDayIdx);
  const weekdayPreferred: typeof allSlots = [];
  const seenDays = new Set<number>();
  for (const s of nonLongSlots) {
    if (s.part === 'afternoon') {
      weekdayPreferred.push(s);
      seenDays.add(s.dayIdx);
    }
  }
  for (const s of nonLongSlots) {
    if (!s.part && !seenDays.has(s.dayIdx)) {
      weekdayPreferred.push(s);
      seenDays.add(s.dayIdx);
    }
  }
  // If we need more capacity (especially for large reductions), fall back to
  // remaining non-long morning slots, then all easy slots.
  const distributionPool =
    weekdayPreferred.length > 0 ? weekdayPreferred : allSlots;
  let evenDistribution = distributeAcrossSlots(
    distributionPool,
    requestedEasyDelta,
  );
  let actualEasyDelta = evenDistribution.reduce(
    (sum, item) => sum + item.deltaMin,
    0,
  );
  if (
    Math.abs(actualEasyDelta) < Math.abs(requestedEasyDelta) &&
    distributionPool.length < allSlots.length
  ) {
    evenDistribution = distributeAcrossSlots(allSlots, requestedEasyDelta);
    actualEasyDelta = evenDistribution.reduce(
      (sum, item) => sum + item.deltaMin,
      0,
    );
  }
  if (actualEasyDelta === 0) return null;

  const singleSlotOptions: EasySlotAllocation[] = allSlots
    .map((slot) => {
      const clamped = Math.min(
        MAX_EASY_OVERRIDE_MIN,
        Math.max(MIN_EASY_OVERRIDE_MIN, slot.durationMin + requestedEasyDelta),
      );
      return {
        slot: slot.slot,
        dayIdx: slot.dayIdx,
        part: slot.part,
        fromMin: slot.durationMin,
        toMin: clamped,
        deltaMin: clamped - slot.durationMin,
      };
    })
    .filter((opt) => opt.deltaMin !== 0);

  return {
    deltaSubTMin: Math.round(deltaSubTMin * 10) / 10,
    requestedEasyDelta,
    actualEasyDelta,
    totalDeltaMin: Math.round(deltaSubTMin + actualEasyDelta),
    evenDistribution,
    singleSlotOptions,
  };
}

/**
 * Convert a scheduled Sub-T session into a prefilled Workout Builder object
 * so opening the full Workout Builder starts from the runner's actual session
 * instead of an unrelated 10x60s default.
 */
export function sessionToBuilderWorkout(
  session: SubTSession,
  paces: TrainingPaces,
  unit: Unit,
  _locale: Locale,
  settings?: WorkoutSettings,
): Workout {
  const workMin = getSubTWorkMinutes(session, paces);
  const recoveryTotalSec =
    Math.max(0, session.reps - 1) * session.recoverySeconds;
  const timing = workoutTiming(
    session.totalDurationMin,
    workMin * 60,
    recoveryTotalSec,
    paces.easy,
    settings,
  );
  const warmup = Math.max(0, Math.min(90, Math.round(timing.warmupSec / 60)));
  const cooldown = Math.max(
    0,
    Math.min(90, Math.round(timing.cooldownSec / 60)),
  );
  const repPace = paces[session.paceColumn];
  const isDistance =
    session.repDistanceM !== undefined && session.repDistanceM > 0;
  const name = isDistance
    ? `Sub-T ${session.reps} × ${formatDistanceForUnit(session.repDistanceM!, unit)}`
    : `Sub-T ${session.reps} × ${session.repDurationMin} min`;

  const recoverySegment = {
    kind: 'recovery' as const,
    amount: session.recoverySeconds,
    measure: 's' as const,
    pace: paces.easy,
  };

  return {
    name: name.slice(0, 60),
    warmup,
    cooldown,
    blocks: [
      {
        sets: 1,
        reps: session.reps,
        gap: { ...recoverySegment, amount: 120 },
        steps: [
          isDistance
            ? {
                kind: 'work',
                amount: session.repDistanceM!,
                measure: 'm',
                pace: repPace,
              }
            : {
                kind: 'work',
                amount: session.repDurationMin,
                measure: 'min',
                pace: repPace,
              },
          recoverySegment,
        ],
      },
    ],
  };
}

export interface SubTPreset {
  id: string;
  category: 'subTShort' | 'subTMedium' | 'subTLong';
  mode: 'time' | 'distance';
  reps: number;
  repDurationMin?: number;
  repDistanceM?: number;
  paceColumn: SubTPaceColumn;
  recoverySeconds: number;
}

/**
 * Lightweight structured Sub-T presets for the inline card picker.
 * Kept intentionally narrow to SubTSessionOverride structures so the dedicated
 * Workout Library catalog (#177 / src/lib/workout-catalog.ts) can own full
 * curated running workouts and plug directly into SubTInlineEditor via `presets`.
 */
export const SUB_T_PRESETS: readonly SubTPreset[] = [
  {
    id: 'subt-7x3',
    category: 'subTShort',
    mode: 'time',
    reps: 7,
    repDurationMin: 3,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-8x3',
    category: 'subTShort',
    mode: 'time',
    reps: 8,
    repDurationMin: 3,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-9x3',
    category: 'subTShort',
    mode: 'time',
    reps: 9,
    repDurationMin: 3,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-10x3',
    category: 'subTShort',
    mode: 'time',
    reps: 10,
    repDurationMin: 3,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-11x3',
    category: 'subTShort',
    mode: 'time',
    reps: 11,
    repDurationMin: 3,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-8x4',
    category: 'subTShort',
    mode: 'time',
    reps: 8,
    repDurationMin: 4,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-10x4',
    category: 'subTShort',
    mode: 'time',
    reps: 10,
    repDurationMin: 4,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-4x5',
    category: 'subTMedium',
    mode: 'time',
    reps: 4,
    repDurationMin: 5,
    paceColumn: 'rep6min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-5x6',
    category: 'subTMedium',
    mode: 'time',
    reps: 5,
    repDurationMin: 6,
    paceColumn: 'rep6min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-5x7',
    category: 'subTMedium',
    mode: 'time',
    reps: 5,
    repDurationMin: 7,
    paceColumn: 'rep6min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-6x6',
    category: 'subTMedium',
    mode: 'time',
    reps: 6,
    repDurationMin: 6,
    paceColumn: 'rep6min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-5x8',
    category: 'subTMedium',
    mode: 'time',
    reps: 5,
    repDurationMin: 8,
    paceColumn: 'rep6min',
    recoverySeconds: 75,
  },
  {
    id: 'subt-6x8',
    category: 'subTMedium',
    mode: 'time',
    reps: 6,
    repDurationMin: 8,
    paceColumn: 'rep6min',
    recoverySeconds: 75,
  },
  {
    id: 'subt-2x10',
    category: 'subTLong',
    mode: 'time',
    reps: 2,
    repDurationMin: 10,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
  {
    id: 'subt-3x10',
    category: 'subTLong',
    mode: 'time',
    reps: 3,
    repDurationMin: 10,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
  {
    id: 'subt-3x11',
    category: 'subTLong',
    mode: 'time',
    reps: 3,
    repDurationMin: 11,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
  {
    id: 'subt-3x12',
    category: 'subTLong',
    mode: 'time',
    reps: 3,
    repDurationMin: 12,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
  {
    id: 'subt-4x10',
    category: 'subTLong',
    mode: 'time',
    reps: 4,
    repDurationMin: 10,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
  {
    id: 'subt-8x1k',
    category: 'subTShort',
    mode: 'distance',
    reps: 8,
    repDistanceM: 1000,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-10x1k',
    category: 'subTShort',
    mode: 'distance',
    reps: 10,
    repDistanceM: 1000,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-4x2k',
    category: 'subTMedium',
    mode: 'distance',
    reps: 4,
    repDistanceM: 2000,
    paceColumn: 'rep6min',
    recoverySeconds: 75,
  },
  {
    id: 'subt-5x2k',
    category: 'subTMedium',
    mode: 'distance',
    reps: 5,
    repDistanceM: 2000,
    paceColumn: 'rep6min',
    recoverySeconds: 75,
  },
  {
    id: 'subt-3x3k',
    category: 'subTLong',
    mode: 'distance',
    reps: 3,
    repDistanceM: 3000,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
  {
    id: 'subt-4x3k',
    category: 'subTLong',
    mode: 'distance',
    reps: 4,
    repDistanceM: 3000,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
];

export function subTPresetToOverride(preset: SubTPreset): SubTSessionOverride {
  return preset.mode === 'distance'
    ? {
        kind: 'subT',
        reps: preset.reps,
        repDistanceM: preset.repDistanceM!,
        paceColumn: preset.paceColumn,
        recoverySeconds: preset.recoverySeconds,
      }
    : {
        kind: 'subT',
        reps: preset.reps,
        repDurationMin: preset.repDurationMin!,
        paceColumn: preset.paceColumn,
        recoverySeconds: preset.recoverySeconds,
      };
}
