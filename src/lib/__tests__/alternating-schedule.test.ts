import { describe, expect, it, vi } from 'vitest';
import type { AlternatingSchedule, UserInput, WeekStart } from '../../types';
import {
  alternatingSwapsAreSafe,
  buildAlternatingWeeks,
  isAlternatingSchedule,
  longRunsHaveRecovery,
} from '../alternating-schedule';
import { syncWorkoutsToIntervalsIcu } from '../intervals-icu';
import { createPlan } from '../plan-generator';
import { decodePlanInput, encodePlanInput } from '../plan-url';
import {
  buildAdaptedWeeklyPlan,
  DAYS_OF_WEEK,
  DEFAULT_DAY_ORDER,
  applySubTModeToWeeklyPlan,
  getDisplayDayIndices,
  getSessionMinutes,
  hasAdjacentSubT,
} from '../training-plans';
import {
  buildAlternatingSchedule,
  buildIntervalsIcuEvents,
  buildMarathonSchedule,
  generateCsv,
  generateFitZip,
  generateIcs,
  generateZwoZip,
} from '../workout-export';

const input: UserInput = {
  raceDistance: '5K',
  raceTime: '20:00',
  weeklyHours: 6,
  unit: 'km',
};
const { paces } = createPlan(input);
const schedule: AlternatingSchedule = {
  startDate: '2027-01-04',
  firstWeek: 'A',
  longRunDays: { A: 'sunday', B: 'wednesday' },
};

describe('repeating week schedules', () => {
  it('pins the long run to each weekday in the single-week planner', () => {
    for (const [index, day] of DAYS_OF_WEEK.entries()) {
      const weekly = buildAdaptedWeeklyPlan(6, { longRunDay: day });
      expect(weekly.days[index]).toEqual({ kind: 'easy', durationMin: 75 });
      expect(hasAdjacentSubT(weekly.days)).toBe(false);
      expect(weekly.hours).toBe(6);
    }
  });

  it.each<WeekStart>(['monday', 'sunday'])(
    'keeps recovery at both boundaries for every compatible %s-start pair',
    (weekStart) => {
      const display = getDisplayDayIndices(weekStart);
      for (const a of DAYS_OF_WEEK) {
        for (const b of DAYS_OF_WEEK) {
          const cycle = {
            ...schedule,
            startDate: weekStart === 'monday' ? '2027-01-04' : '2027-01-03',
            longRunDays: { A: a, B: b },
          };
          const gap =
            7 +
            display.indexOf(DAYS_OF_WEEK.indexOf(b)) -
            display.indexOf(DAYS_OF_WEEK.indexOf(a));
          if (gap < 3 || 14 - gap < 3) {
            expect(isAlternatingSchedule(cycle, weekStart)).toBe(false);
            continue;
          }
          for (const runDays of [4, 5, 6, 7] as const) {
            const weeks = buildAlternatingWeeks(
              { ...input, runDays, weekStart },
              cycle,
              paces,
            );
            const loads = weeks.flatMap(({ weekly, longRunIndex }) =>
              display.map(
                (day) =>
                  day === longRunIndex || weekly.days[day].kind === 'subT',
              ),
            );
            expect(
              loads.every((day, i) => !day || !loads[(i + 1) % loads.length]),
            ).toBe(true);
            for (const week of weeks) {
              expect(DAYS_OF_WEEK[week.longRunIndex]).toBe(
                cycle.longRunDays[week.letter],
              );
              const template = buildAdaptedWeeklyPlan(input.weeklyHours, {
                runDays,
              });
              expect(
                week.weekly.days.filter((day) => day.kind !== 'rest'),
              ).toHaveLength(runDays);
              expect(
                week.weekly.days.reduce(
                  (sum, day) => sum + getSessionMinutes(day),
                  0,
                ),
              ).toBe(template.hours * 60);
              expect(
                week.weekly.days.filter((day) => day.kind === 'subT').length,
              ).toBeGreaterThanOrEqual(2);
            }
          }
        }
      }
    },
  );

  it('dates the selected first week across DST and repeats the Sunday/Wednesday pattern', () => {
    const sundayStart = { ...input, weekStart: 'sunday' as const };
    const alt: AlternatingSchedule = {
      ...schedule,
      firstWeek: 'B',
      startDate: '2027-03-28',
    };
    const cycle = buildAlternatingWeeks(sundayStart, alt, paces);
    expect(cycle.map(({ letter, startDate }) => [letter, startDate])).toEqual([
      ['B', '2027-03-28'],
      ['A', '2027-04-04'],
    ]);
    const sessions = buildAlternatingSchedule(cycle, paces, {
      weeks: 6,
      unit: 'km',
      locale: 'en',
    });
    expect(
      sessions
        .filter((s) => s.title.startsWith('Long run'))
        .map((s) => [s.date, s.phase]),
    ).toEqual([
      ['2027-03-31', 'Week B'],
      ['2027-04-04', 'Week A'],
      ['2027-04-14', 'Week B'],
      ['2027-04-18', 'Week A'],
      ['2027-04-28', 'Week B'],
      ['2027-05-02', 'Week A'],
    ]);
  });

  it('scopes a safe swap to its week and rejects a swap across the recovery boundary', () => {
    const swap = (a: number, b: number) => {
      const order = [...DEFAULT_DAY_ORDER];
      [order[a], order[b]] = [order[b], order[a]];
      return { ...schedule, dayOrders: { B: order } };
    };
    // Moving Friday Sub-T to Monday would put it immediately after Week A's Sunday long run.
    expect(alternatingSwapsAreSafe(input, swap(0, 4))).toBe(false);
    expect(alternatingSwapsAreSafe(input, swap(0, 2))).toBe(false);
    const safeEdit = swap(0, 1);
    expect(alternatingSwapsAreSafe(input, safeEdit)).toBe(true);
    const before = buildAlternatingWeeks(input, schedule, paces);
    const after = buildAlternatingWeeks(input, safeEdit, paces);
    expect(after[0]).toEqual(before[0]);
    expect(after[1].weekly.days.slice(0, 2)).toEqual(
      before[1].weekly.days.slice(0, 2).reverse(),
    );
  });

  it('validates the anchor and round-trips both weeks, swaps and the original weekly setup', () => {
    const alternating: AlternatingSchedule = {
      ...schedule,
      firstWeek: 'B',
      dayOrders: { A: [0, 1, 4, 3, 2, 5, 6], B: [1, 0, 2, 3, 4, 5, 6] },
    };
    const url = encodePlanInput({
      ...input,
      alternating,
      longRunDay: 'tuesday',
      unit: 'mile',
    });
    expect(decodePlanInput(new URLSearchParams(url))).toMatchObject({
      alternating,
      longRunDay: 'tuesday',
      unit: 'mile',
    });
    for (const invalid of ['2027-02-29', '2027-01-05', '']) {
      const params = new URLSearchParams(url);
      params.set('as', invalid);
      expect(decodePlanInput(params)?.alternating).toBeUndefined();
    }
    expect(longRunsHaveRecovery({ A: 'sunday', B: 'monday' })).toBe(false);
    expect(longRunsHaveRecovery({ A: 'sunday', B: 'monday' }, 'sunday')).toBe(
      true,
    );
  });

  it('shares dated workouts across exports and upserts overlapping syncs with stable IDs', async () => {
    const cycle = buildAlternatingWeeks(
      { ...input, weeklyHours: 9, subTMode: 'distance' },
      schedule,
      paces,
    );
    const distanceTemplate = applySubTModeToWeeklyPlan(
      buildAdaptedWeeklyPlan(9),
      paces,
      'distance',
    );
    expect(cycle.map((week) => week.weekly.hours)).toEqual([
      distanceTemplate.hours,
      distanceTemplate.hours,
    ]);
    const options = { unit: 'mile', locale: 'en' } as const;
    const short = buildAlternatingSchedule(cycle, paces, {
      ...options,
      weeks: 2,
    });
    const long = buildAlternatingSchedule(cycle, paces, {
      ...options,
      weeks: 6,
    });
    expect(long.slice(0, short.length)).toEqual(short);
    expect(
      short.filter((s) => s.date === '2027-01-10').map((s) => s.slot),
    ).toEqual(['AM', 'PM']);
    const shortIcs = generateIcs(short, { ...options, scope: '2w' });
    const longIcs = generateIcs(long, { ...options, scope: '6w' });
    expect(shortIcs).toContain('DTSTART;VALUE=DATE:20270113');
    expect(
      longIcs
        .match(/^UID:.+$/gm)
        ?.slice(0, short.filter((session) => session.workout).length),
    ).toEqual(shortIcs.match(/^UID:.+$/gm));
    expect(generateCsv(short, 'en')).toMatch(/2027-01-13,.*Long run/);
    const zipNames = (archive: Uint8Array) => new TextDecoder().decode(archive);
    expect(zipNames(generateFitZip(short))).toMatch(
      /2027-01-13[^/]*long-run[^/]*\.fit/,
    );
    expect(zipNames(generateZwoZip(short, 'mile'))).toMatch(
      /2027-01-13[^/]*long-run[^/]*\.zwo/,
    );

    const events = buildIntervalsIcuEvents(long, options);
    const firstEvents = buildIntervalsIcuEvents(short, { unit: 'km' });
    expect(new Set(events.map((e) => e.external_id)).size).toBe(events.length);
    expect(firstEvents.map((e) => e.external_id)).toEqual(
      events.slice(0, firstEvents.length).map((e) => e.external_id),
    );
    const remote = new Map<string, unknown>();
    const fetchImpl = vi.fn<typeof fetch>(async (url, init) => {
      expect(String(url)).toContain('/events/bulk?upsert=true');
      for (const event of JSON.parse(String(init?.body)) as typeof events) {
        remote.set(event.external_id, event);
      }
      return new Response('[]');
    });
    for (const batch of [firstEvents, events, events]) {
      const result = await syncWorkoutsToIntervalsIcu({
        apiKey: 'fixture',
        athleteId: '0',
        events: batch,
        fetchImpl,
      });
      expect(result.ok).toBe(true);
    }
    expect(remote.size).toBe(events.length);
  });

  it('keeps the dated marathon progression and race anchored', () => {
    const marathon = {
      ...input,
      marathonDate: '2027-04-17',
      marathonWeeks: 10,
    };
    const raceOptions = { ...marathon, locale: 'en' } as const;
    const regular = buildMarathonSchedule(paces, {
      ...raceOptions,
      scheduleOptions: marathon,
    });
    const alternating = buildMarathonSchedule(paces, {
      ...raceOptions,
      scheduleOptions: {
        ...marathon,
        ...decodePlanInput(
          new URLSearchParams(
            encodePlanInput({ ...marathon, alternating: schedule }),
          ),
        ),
      },
    });
    expect(alternating).toEqual(regular);
    expect(alternating.at(-1)).toMatchObject({
      date: marathon.marathonDate,
      kind: 'race',
    });
  });
});
