import type {
  AlternatingSchedule,
  LongRunDay,
  TrainingPaces,
  UserInput,
  WeekLetter,
  WeekStart,
} from '../types';
import { formatLocalISODate, parseIsoDate } from './marathon-build';
import {
  applySubTModeToWeeklyPlan,
  buildAdaptedWeeklyPlan,
  DAYS_OF_WEEK,
  getDisplayDayIndices,
  getLongRunDayOrder,
  isLongRunDay,
  isValidDayOrder,
  type DaySession,
  type WeeklyPlan,
} from './training-plans';

export function scheduleDate(start: string, offset: number): string {
  const date = parseIsoDate(start)!;
  date.setDate(date.getDate() + offset);
  return formatLocalISODate(date);
}

export function nextScheduleStart(
  weekStart: WeekStart = 'monday',
  from = new Date(),
): string {
  const weekday = weekStart === 'monday' ? 1 : 0;
  return scheduleDate(
    formatLocalISODate(from),
    (weekday - from.getDay() + 7) % 7,
  );
}

export function isAlternatingStartDate(
  value: unknown,
  weekStart: WeekStart = 'monday',
): value is string {
  return (
    typeof value === 'string' &&
    value >= '1900-01-01' &&
    value <= '9999-11-20' &&
    parseIsoDate(value)?.getDay() === (weekStart === 'monday' ? 1 : 0)
  );
}

export function longRunsHaveRecovery(
  days: AlternatingSchedule['longRunDays'],
  weekStart: WeekStart = 'monday',
): boolean {
  const display = getDisplayDayIndices(weekStart);
  const a = display.indexOf(DAYS_OF_WEEK.indexOf(days.A));
  const b = display.indexOf(DAYS_OF_WEEK.indexOf(days.B));
  // The gaps are 7 ± (B - A). Require two intervening days in both directions.
  return Math.abs(a - b) <= 4;
}

export function isAlternatingSchedule(
  value: unknown,
  weekStart?: WeekStart,
): value is AlternatingSchedule {
  if (!value || typeof value !== 'object') return false;
  const { startDate, firstWeek, longRunDays, dayOrders } =
    value as Partial<AlternatingSchedule>;
  return (
    isAlternatingStartDate(startDate, weekStart) &&
    (firstWeek === 'A' || firstWeek === 'B') &&
    !!longRunDays &&
    isLongRunDay(longRunDays.A) &&
    isLongRunDay(longRunDays.B) &&
    longRunsHaveRecovery(longRunDays, weekStart) &&
    (dayOrders === undefined ||
      (dayOrders !== null &&
        typeof dayOrders === 'object' &&
        !Array.isArray(dayOrders) &&
        (dayOrders.A === undefined || isValidDayOrder(dayOrders.A)) &&
        (dayOrders.B === undefined || isValidDayOrder(dayOrders.B))))
  );
}

type WeeklyInput = Pick<
  UserInput,
  'weeklyHours' | 'runDays' | 'subTMode' | 'weekStart'
>;

export interface AlternatingWeek {
  letter: WeekLetter;
  startDate: string;
  longRunIndex: number;
  weekly: WeeklyPlan;
  easyReplacements: number;
}

interface WeekCandidate {
  load: number[];
  quality: number[];
  score: number;
}

function weekCandidates(days: DaySession[], long: number): WeekCandidate[] {
  const usual = days.flatMap((session, day) =>
    session.kind === 'subT' ? [day] : [],
  );
  const candidates: WeekCandidate[] = [];
  for (let mask = 0; mask < 128; mask++) {
    if (mask & (mask << 1)) continue;
    const load = days.flatMap((_, day) => (mask & (1 << day) ? [day] : []));
    if (!load.includes(long) || load.length > usual.length + 1) continue;
    const quality = load.filter((day) => day !== long);
    const score = quality.reduce(
      (sum, day) =>
        sum + Math.min(...usual.map((index) => Math.abs(index - day))),
      0,
    );
    candidates.push({ load, quality, score });
  }
  return candidates;
}

function placeSessions(days: DaySession[], quality: number[], long: number) {
  const sessions = new Map<number, DaySession>([[long, days[long]]]);
  const remaining = new Set(days.keys());
  remaining.delete(long);
  // Keep Sub-T workouts in place when possible before moving other sessions.
  for (const index of quality) {
    if (days[index].kind !== 'subT') continue;
    sessions.set(index, days[index]);
    remaining.delete(index);
  }
  for (const target of quality) {
    if (sessions.has(target)) continue;
    const source = [...remaining]
      .filter((index) => days[index].kind === 'subT')
      .sort((a, b) => Math.abs(target - a) - Math.abs(target - b))[0];
    sessions.set(target, days[source]);
    remaining.delete(source);
  }
  for (const index of remaining) {
    if (sessions.has(index) || days[index].kind === 'subT') continue;
    sessions.set(index, days[index]);
    remaining.delete(index);
  }
  const displaced = [...remaining].map((index): DaySession => {
    const session = days[index];
    return session.kind === 'subT'
      ? { kind: 'easy', durationMin: session.totalDurationMin }
      : session;
  });
  return days.map((_, day) => sessions.get(day) ?? displaced.shift()!);
}

function safeOrders(weeks: AlternatingWeek[], display: number[]): boolean {
  const loadedDays = weeks.flatMap(({ weekly, longRunIndex }) =>
    display.map(
      (day) => day === longRunIndex || weekly.days[day].kind === 'subT',
    ),
  );
  return loadedDays.every(
    (loaded, day) => !loaded || !loadedDays[(day + 1) % 14],
  );
}

function applySwaps(
  weeks: AlternatingWeek[],
  schedule: AlternatingSchedule,
): AlternatingWeek[] | null {
  const edited = weeks.map((week) => {
    const order = schedule.dayOrders?.[week.letter];
    if (!order) return week;
    return {
      ...week,
      longRunIndex: order.indexOf(week.longRunIndex),
      weekly: {
        ...week.weekly,
        days: order.map(
          (index) => week.weekly.days[index],
        ) as WeeklyPlan['days'],
      },
    };
  });
  return edited.every((week, i) => week.longRunIndex === weeks[i].longRunIndex)
    ? edited
    : null;
}

/** Solve both boundaries of the repeating cycle while retaining the most Sub-T work. */
function buildCycle(
  input: WeeklyInput,
  schedule: AlternatingSchedule,
  paces?: TrainingPaces,
) {
  const display = getDisplayDayIndices(input.weekStart);
  const template = buildAdaptedWeeklyPlan(input.weeklyHours, {
    runDays: input.runDays,
  });
  const weekly = paces
    ? applySubTModeToWeeklyPlan(template, paces, input.subTMode)
    : template;
  const prepareWeek = (day: LongRunDay) => {
    const order = getLongRunDayOrder(day);
    const longRunIndex = DAYS_OF_WEEK.indexOf(day);
    const days = display.map((index) => weekly.days[order[index]]);
    const long = display.indexOf(longRunIndex);
    return {
      days,
      long,
      longRunIndex,
      candidates: weekCandidates(days, long),
    };
  };
  const a = prepareWeek(schedule.longRunDays.A);
  const b = prepareWeek(schedule.longRunDays.B);
  let best: { score: number; pair: [WeekCandidate, WeekCandidate] } | undefined;
  for (const left of a.candidates) {
    for (const right of b.candidates) {
      if (
        (left.load.includes(6) && right.load.includes(0)) ||
        (right.load.includes(6) && left.load.includes(0))
      )
        continue;
      const total = left.quality.length + right.quality.length;
      const imbalance = Math.abs(left.quality.length - right.quality.length);
      // The weights put retained sessions first, balance second, and template
      // weekday preference last. At most six sessions contribute to distance.
      const score = -total * 1000 + imbalance * 100 + left.score + right.score;
      if (!best || score < best.score) best = { score, pair: [left, right] };
    }
  }

  return [a, b].map(({ days, long, longRunIndex }, i): AlternatingWeek => {
    const letter = i === 0 ? 'A' : 'B';
    const quality = best!.pair[i].quality;
    const placed = placeSessions(days, quality, long);
    return {
      letter,
      longRunIndex,
      startDate: scheduleDate(
        schedule.startDate,
        letter === schedule.firstWeek ? 0 : 7,
      ),
      weekly: {
        ...weekly,
        days: DAYS_OF_WEEK.map(
          (_, index) => placed[display.indexOf(index)],
        ) as WeeklyPlan['days'],
      },
      easyReplacements:
        days.filter((session) => session.kind === 'subT').length -
        quality.length,
    };
  });
}

export function alternatingSwapsAreSafe(
  input: WeeklyInput,
  schedule: AlternatingSchedule,
): boolean {
  const edited = applySwaps(buildCycle(input, schedule), schedule);
  return (
    edited !== null && safeOrders(edited, getDisplayDayIndices(input.weekStart))
  );
}

export function discardUnsafeAlternatingSwaps(input: UserInput): UserInput {
  const { alternating } = input;
  if (!alternating?.dayOrders || alternatingSwapsAreSafe(input, alternating)) {
    return input;
  }
  return { ...input, alternating: { ...alternating, dayOrders: undefined } };
}

/** The first two dated weeks, in calendar order, plus their recurring workouts. */
export function buildAlternatingWeeks(
  input: WeeklyInput,
  schedule: AlternatingSchedule,
  paces: TrainingPaces,
): [AlternatingWeek, AlternatingWeek] {
  const base = buildCycle(input, schedule, paces);
  const edited = applySwaps(base, schedule);
  const weeks =
    edited && safeOrders(edited, getDisplayDayIndices(input.weekStart))
      ? edited
      : base;
  return schedule.firstWeek === 'A'
    ? [weeks[0], weeks[1]]
    : [weeks[1], weeks[0]];
}
