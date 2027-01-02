import { describe, it, expect } from 'vitest';
import type { UserInput } from '../../types';
import { locales } from '../../i18n/ui';
import { createPlan } from '../plan-generator';
import {
  buildAdaptedWeeklyPlan,
  applySubTModeToWeeklyPlan,
} from '../training-plans';
import { decodePlanInput, encodePlanInput, decodePlanTab } from '../plan-url';
import { isValidSavedPlan } from '../storage';
import {
  addDays,
  buildIntervalsIcuEvents,
  generateIcs,
  generateFitWorkout,
  generateZwo,
} from '../workout-export';
import { buildRaceSchedule } from '../race-plan';
import type { RaceGoal } from '../race-goal';
import type { Replacements } from '../custom-workouts';

function input(
  distance: RaceGoal['distance'],
  date = '2027-03-14',
  days = 55,
): UserInput {
  return {
    raceDistance: '5K',
    raceTime: '20:00',
    weeklyHours: 6,
    unit: 'km',
    goal: { distance, date, start: addDays(date, -days) },
  };
}
function schedule(i: UserInput, changes?: Replacements) {
  const { paces } = createPlan(i);
  return buildRaceSchedule(
    applySubTModeToWeeklyPlan(
      buildAdaptedWeeklyPlan(i.weeklyHours, i),
      paces,
      i.subTMode,
    ),
    paces,
    i,
    i.unit,
    'en',
    changes,
  );
}
describe('dated race plan', () => {
  it.each(['5K', '10K', '21K'] as const)(
    'keeps the normal week around one progressive %s session',
    (distance) => {
      const i = input(distance);
      const rows = schedule(i);
      expect(rows[1].title).toBe('3 × 10 min');
      expect(rows[3].title).toBe('5 × 6 min');
      expect(rows[6]).toMatchObject({ kind: 'easy', durationMin: 75 });
      const x = rows.filter((s) => s.x);
      expect(x.map((s) => s.workout?.reps)).toEqual(
        distance === '5K'
          ? [8, 6, 4, 4, 4, 4, 4]
          : distance === '10K'
            ? [6, 5, 4, 3, 2, 2, 4]
            : [3, 3, 3, 2, 2, 2, 2],
      );
      expect(rows.filter((s) => s.kind === 'race').map((s) => s.date)).toEqual([
        '2027-03-14',
      ]);
      expect(rows[56].kind).toBe('easy');
      expect(rows[54].kind).toBe('easy');
      if (distance === '21K') {
        expect(rows[50].workout?.repDurationSec).toBe(600);
        expect(rows[52].workout?.repDurationSec).toBe(180);
      }
      const params = new URLSearchParams(encodePlanInput(i, { tab: 'race' }));
      expect(decodePlanInput(params)?.goal).toEqual(i.goal);
      expect(decodePlanTab(params, false, true)).toBe('race');
      expect(isValidSavedPlan(createPlan(i))).toBe(true);
      params.set('ts', '2027-02-31');
      expect(decodePlanInput(params)?.goal).toBeUndefined();
    },
  );
  it('keeps four running days across a Saturday race and the spring clock change', () => {
    const rows = schedule({
      ...input('10K', '2027-03-13'),
      runDays: 4,
      weekStart: 'sunday',
    });
    expect(rows.filter((s) => s.week === 8 && s.kind !== 'rest')).toHaveLength(
      4,
    );
    expect(rows.some((s) => s.x)).toBe(false);
    expect(rows.at(-1)?.date).toBe('2027-03-20');
    expect(rows[55].date).toBe('2027-03-13');
  });
  it('starts at the shortest set and leaves a close race alone', () => {
    expect(
      schedule(input('5K', undefined, 20))
        .filter((s) => s.x)
        .map((s) => s.workout?.reps),
    ).toEqual([8, 4]);
    expect(schedule(input('5K', undefined, 2)).map((s) => s.kind)).toEqual([
      'easy',
      'easy',
      'race',
      'easy',
    ]);
    const small = schedule({ ...input('5K'), weeklyHours: 4.5 });
    expect(small.filter((s) => s.x)[3].workout?.reps).toBe(3);
  });
  it('exports and restores a replacement only on the chosen date', () => {
    const i = input('10K');
    const rows = schedule(i);
    const date = rows[5].date;
    const changed = schedule(i, {
      [date]: {
        name: 'Hill run',
        warmup: 10,
        cooldown: 10,
        blocks: [
          {
            sets: 1,
            reps: 5,
            steps: [{ kind: 'work', pace: 260, measure: 's', amount: 60 }],
            gap: { kind: 'recovery', pace: 350, measure: 's', amount: 60 },
          },
        ],
      },
    });
    expect(changed[5].title).toBe('Hill run');
    expect(changed[12]).toEqual(rows[12]);
    expect(schedule(i, {})[5]).toEqual(rows[5]);
    const sync = (sessions: typeof rows) =>
      buildIntervalsIcuEvents(sessions, { unit: 'km' });
    expect(sync(changed).map((e) => e.external_id)).toEqual(
      sync(rows).map((e) => e.external_id),
    );
    expect(JSON.stringify(sync(changed))).toContain('Hill run');
    expect(
      generateIcs(changed, { unit: 'km', locale: 'en', scope: 'race' }),
    ).toContain('Hill run');
  });
  it.each(['km', 'mile'] as const)(
    'exports the same dated targets in %s with doubles',
    (unit) => {
      const i = {
        ...input('5K'),
        unit,
        weeklyHours: 9,
        subTMode: 'distance' as const,
      };
      const { paces } = createPlan(i);
      for (const locale of locales) {
        const weekly = applySubTModeToWeeklyPlan(
          buildAdaptedWeeklyPlan(9),
          paces,
          i.subTMode,
        );
        const rows = buildRaceSchedule(weekly, paces, i, unit, locale);
        expect(rows.some((r) => r.slot === 'PM')).toBe(true);
        const workout = rows.find((s) => s.x)!.workout!;
        expect(workout.steps.find((s) => s.kind === 'work')).toMatchObject({
          distanceM: 200,
          paceSecPerKm: 240,
        });
        expect(generateFitWorkout(workout).length).toBeGreaterThan(80);
        expect(generateZwo(workout, unit)).toContain('<workout>');
        const ics = generateIcs(rows, { unit, locale, scope: 'race' });
        expect(ics).toContain('DTSTART;VALUE=DATE:20270314');
        expect(ics).not.toMatch(/bakken|john davis/i);
      }
    },
  );
});

it('follows a moved short workout and preserves distance-based warm-ups', () => {
  const rows = schedule({
    ...input('5K'),
    dayOrder: [0, 1, 2, 5, 4, 3, 6],
    workoutSettings: { warmup: { meters: 1500 } },
  });
  expect(rows[3]).toMatchObject({
    date: '2027-01-21',
    x: true,
    workout: { warmupDistanceM: 1500 },
  });
  expect(rows[5].title).toBe('5 × 6 min');
});
it('keeps a rest day even when a Saturday half places a modified session there', () => {
  const rows = schedule({
    ...input('21K', '2027-03-13'),
    runDays: 4,
    dayOrder: [2, 1, 0, 3, 4, 5, 6],
  });
  expect(rows.find((s) => s.date === '2027-03-10')).toMatchObject({
    kind: 'rest',
  });
});
