import { describe, it, expect } from 'vitest';
import {
  WEEKLY_PLANS,
  getPlanByHours,
  getNextPlan,
  PLAN_HOURS,
  DAYS_OF_WEEK,
  SUB_T_REP_DISTANCES_M,
  applySubTModeToWeeklyPlan,
  applyWorkoutOverrides,
  buildAdaptedWeeklyPlan,
  findAdjacentSubTDays,
  getDefaultRunDays,
  getDisplayDayIndices,
  getSubTVolumeRatio,
  getSubTWorkMinutes,
  getSessionMinutes,
  hasAdjacentSubT,
  hasWorkoutOverrides,
  isDefaultDayOrder,
  isValidDayOrder,
  isValidWorkoutOverride,
  isValidWorkoutOverrides,
  sanitizeWorkoutOverride,
} from '../training-plans';
import type { SubTSession } from '../training-plans';
import { getSubTPaces } from '../nsa-pace-table';

describe('WEEKLY_PLANS structure', () => {
  it('every plan has exactly 7 days', () => {
    for (const hours of PLAN_HOURS) {
      expect(WEEKLY_PLANS[hours].days).toHaveLength(7);
    }
  });

  it('sub-T sessions are on Tue (index 1), Thu (3), Sat (5) for plans up to 8h', () => {
    for (const hours of PLAN_HOURS.filter((h) => h <= 8)) {
      const days = WEEKLY_PLANS[hours].days;
      expect(days[1].kind).toBe('subT'); // Tuesday
      expect(days[3].kind).toBe('subT'); // Thursday
      expect(days[5].kind).toBe('subT'); // Saturday
    }
  });

  it('9h plan has sub-T on Tue, Thu, Sat and double on Sun', () => {
    const days = WEEKLY_PLANS[9].days;
    expect(days[1].kind).toBe('subT'); // Tuesday
    expect(days[3].kind).toBe('subT'); // Thursday
    expect(days[5].kind).toBe('subT'); // Saturday — 10×3min
    expect(days[6].kind).toBe('double'); // Sunday — double 90+35 min
  });

  it('9h plan has double easy on Wednesday and Friday', () => {
    const days = WEEKLY_PLANS[9].days;
    expect(days[2].kind).toBe('double'); // Wednesday
    expect(days[4].kind).toBe('double'); // Friday
  });

  it('Sunday (index 6) is easy for all plans except 9h (which is double)', () => {
    for (const hours of PLAN_HOURS) {
      const sunday = WEEKLY_PLANS[hours].days[6];
      if (hours === 9) {
        expect(sunday.kind).toBe('double');
      } else {
        expect(sunday.kind).toBe('easy');
      }
    }
  });

  it('4.5h plan has rest on Monday', () => {
    expect(WEEKLY_PLANS[4.5].days[0].kind).toBe('rest');
  });

  it('all other plans have easy or double on Monday', () => {
    for (const hours of PLAN_HOURS.filter((h) => h !== 4.5)) {
      const mon = WEEKLY_PLANS[hours].days[0];
      expect(['easy', 'double']).toContain(mon.kind);
    }
  });

  it('Sunday long run duration is non-decreasing across plans up to 8h', () => {
    const plans8 = PLAN_HOURS.filter((h) => h <= 8);
    const sundays = plans8.map((h) => {
      const day = WEEKLY_PLANS[h].days[6];
      return day.kind === 'easy' ? day.durationMin : 0;
    });
    for (let i = 1; i < sundays.length; i++) {
      expect(sundays[i]).toBeGreaterThanOrEqual(sundays[i - 1]);
    }
  });

  it('Saturday sub-T uses rep3min pace column (plans ≤ 8h)', () => {
    for (const hours of PLAN_HOURS.filter((h) => h <= 8)) {
      const sat = WEEKLY_PLANS[hours].days[5] as SubTSession;
      expect(sat.paceColumn).toBe('rep3min');
    }
  });

  it('Tuesday sub-T uses rep10min pace column', () => {
    for (const hours of PLAN_HOURS) {
      const tue = WEEKLY_PLANS[hours].days[1] as SubTSession;
      expect(tue.paceColumn).toBe('rep10min');
    }
  });

  it('Thursday sub-T uses rep6min pace column', () => {
    for (const hours of PLAN_HOURS) {
      const thu = WEEKLY_PLANS[hours].days[3] as SubTSession;
      expect(thu.paceColumn).toBe('rep6min');
    }
  });

  it('Saturday reps count increases from 4.5h to 8h plan', () => {
    const plans8 = PLAN_HOURS.filter((h) => h <= 8);
    const satReps = plans8.map(
      (h) => (WEEKLY_PLANS[h].days[5] as SubTSession).reps,
    );
    expect(satReps[0]).toBeLessThanOrEqual(satReps[satReps.length - 1]);
  });
});

describe('getPlanByHours', () => {
  it('returns exact match for exact hours', () => {
    expect(getPlanByHours(6).hours).toBe(6);
    expect(getPlanByHours(8).hours).toBe(8);
    expect(getPlanByHours(9).hours).toBe(9);
  });

  it('returns nearest plan for inexact hours', () => {
    expect(getPlanByHours(5.3).hours).toBe(5.5); // 5.3 is closer to 5.5 than 4.5
    expect(getPlanByHours(7.2).hours).toBe(7);
    expect(getPlanByHours(7.8).hours).toBe(8);
    expect(getPlanByHours(8.6).hours).toBe(9);
  });
});

describe('getNextPlan', () => {
  it('returns next tier for all but the last', () => {
    expect(getNextPlan(4.5)?.hours).toBe(5.5);
    expect(getNextPlan(7.5)?.hours).toBe(8);
    expect(getNextPlan(8)?.hours).toBe(9);
  });

  it('returns null for the highest tier', () => {
    expect(getNextPlan(9)).toBeNull();
  });
});

describe('DAYS_OF_WEEK', () => {
  it('has 7 entries starting with monday', () => {
    expect(DAYS_OF_WEEK).toHaveLength(7);
    expect(DAYS_OF_WEEK[0]).toBe('monday');
    expect(DAYS_OF_WEEK[6]).toBe('sunday');
  });
});

describe('buildAdaptedWeeklyPlan', () => {
  it('preserves default WEEKLY_PLANS when no options are provided', () => {
    for (const hours of PLAN_HOURS) {
      const adapted = buildAdaptedWeeklyPlan(hours);
      expect(adapted.days).toEqual(WEEKLY_PLANS[hours].days);
    }
  });

  it('derives 4-day templates for every tier with 4 run days, 20-25% Sub-T, and no adjacent Sub-T', () => {
    for (const hours of PLAN_HOURS) {
      const adapted = buildAdaptedWeeklyPlan(hours, { runDays: 4 });
      const runDayCount = adapted.days.filter((d) => d.kind !== 'rest').length;
      const ratio = getSubTVolumeRatio(adapted.days);
      expect(runDayCount).toBe(4);
      expect(ratio).toBeGreaterThanOrEqual(0.2);
      expect(ratio).toBeLessThanOrEqual(0.25);
      expect(hasAdjacentSubT(adapted.days)).toBe(false);
    }
  });

  it('derives 5-day templates for every tier with 5 run days, 20-25% Sub-T, and no adjacent Sub-T', () => {
    for (const hours of PLAN_HOURS) {
      const adapted = buildAdaptedWeeklyPlan(hours, { runDays: 5 });
      const runDayCount = adapted.days.filter((d) => d.kind !== 'rest').length;
      const ratio = getSubTVolumeRatio(adapted.days);
      expect(runDayCount).toBe(5);
      expect(ratio).toBeGreaterThanOrEqual(0.2);
      expect(ratio).toBeLessThanOrEqual(0.25);
      expect(hasAdjacentSubT(adapted.days)).toBe(false);
    }
  });

  it('supports 6-day and 7-day adaptation across all tiers', () => {
    const plan45Seven = buildAdaptedWeeklyPlan(4.5, { runDays: 7 });
    expect(plan45Seven.days.filter((d) => d.kind !== 'rest')).toHaveLength(7);
    expect(plan45Seven.days[0].kind).toBe('easy');

    const plan6Six = buildAdaptedWeeklyPlan(6, { runDays: 6 });
    expect(plan6Six.days.filter((d) => d.kind !== 'rest')).toHaveLength(6);
    expect(plan6Six.days[0].kind).toBe('rest');
  });

  it('swaps Saturday and Sunday when longRunDay is saturday without creating adjacent Sub-T', () => {
    for (const hours of PLAN_HOURS) {
      for (const runDays of [4, 5, 6, 7] as const) {
        const sunLong = buildAdaptedWeeklyPlan(hours, {
          runDays,
          longRunDay: 'sunday',
        });
        const satLong = buildAdaptedWeeklyPlan(hours, {
          runDays,
          longRunDay: 'saturday',
        });
        expect(satLong.days[5]).toEqual(sunLong.days[6]);
        expect(satLong.days[6]).toEqual(sunLong.days[5]);
        expect(hasAdjacentSubT(satLong.days)).toBe(false);
      }
    }
  });

  it('applies custom dayOrder permutations', () => {
    const base = buildAdaptedWeeklyPlan(6);
    // Swap Wednesday (2) and Thursday (3)
    const swapped = buildAdaptedWeeklyPlan(6, {
      dayOrder: [0, 1, 3, 2, 4, 5, 6],
    });
    expect(swapped.days[2]).toEqual(base.days[3]);
    expect(swapped.days[3]).toEqual(base.days[2]);
    expect(swapped.days[1]).toEqual(base.days[1]);
  });

  it('computes default run days accurately per tier', () => {
    expect(getDefaultRunDays(WEEKLY_PLANS[4.5])).toBe(6);
    expect(getDefaultRunDays(WEEKLY_PLANS[6])).toBe(7);
    expect(getDefaultRunDays(WEEKLY_PLANS[9])).toBe(7);
  });
});

describe('adjacent Sub-T detection and day ordering helpers', () => {
  it('detects midweek consecutive Sub-T sessions', () => {
    // Default 6h has Sub-T on Tue(1), Thu(3), Sat(5). Swapping Wed(2) & Thu(3) puts Sub-T on Tue(1) & Wed(2).
    const swapped = buildAdaptedWeeklyPlan(6, {
      dayOrder: [0, 1, 3, 2, 4, 5, 6],
    });
    expect(hasAdjacentSubT(swapped.days)).toBe(true);
    expect(findAdjacentSubTDays(swapped.days)).toEqual([[1, 2]]);
  });

  it('detects Sunday-to-Monday wraparound adjacent Sub-T sessions', () => {
    // Move Tue(1) Sub-T to Mon(0) and Sat(5) Sub-T to Sun(6)
    const swapped = buildAdaptedWeeklyPlan(6, {
      dayOrder: [1, 0, 2, 3, 4, 6, 5],
    });
    expect(hasAdjacentSubT(swapped.days)).toBe(true);
    expect(findAdjacentSubTDays(swapped.days)).toContainEqual([6, 0]);
  });

  it('rotates display indices for Sunday week start', () => {
    expect(getDisplayDayIndices('monday')).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(getDisplayDayIndices('sunday')).toEqual([6, 0, 1, 2, 3, 4, 5]);
  });

  it('validates dayOrder permutations', () => {
    expect(isValidDayOrder([0, 1, 2, 3, 4, 5, 6])).toBe(true);
    expect(isValidDayOrder([6, 5, 4, 3, 2, 1, 0])).toBe(true);
    expect(isValidDayOrder([0, 1, 2, 3, 4, 5])).toBe(false);
    expect(isValidDayOrder([0, 1, 2, 3, 4, 5, 5])).toBe(false);
    expect(isValidDayOrder([0, 1, 2, 3, 4, 5, 7])).toBe(false);
    expect(isDefaultDayOrder([0, 1, 2, 3, 4, 5, 6])).toBe(true);
    expect(isDefaultDayOrder([1, 0, 2, 3, 4, 5, 6])).toBe(false);
  });
});

it('reports actual training volume after changing running frequency', () => {
  const shorter = buildAdaptedWeeklyPlan(9, { runDays: 4 });
  expect(shorter.hours).toBe(5.5);
  expect(shorter.label).toBe('5.5 h/week');
  for (const hours of PLAN_HOURS) {
    for (const runDays of [4, 5, 6, 7] as const) {
      const adapted = buildAdaptedWeeklyPlan(hours, { runDays });
      expect(adapted.hours * 60).toBeCloseTo(
        adapted.days.reduce((sum, d) => sum + getSessionMinutes(d), 0),
      );
      expect(getDefaultRunDays(adapted)).toBe(runDays);
    }
  }
});

describe('applySubTModeToWeeklyPlan', () => {
  it('returns the base plan unchanged in time mode', () => {
    const base = WEEKLY_PLANS[6];
    const paces = { fiveKSeconds: 1200, ...getSubTPaces(1200) };
    expect(applySubTModeToWeeklyPlan(base, paces, 'time')).toBe(base);
    expect(applySubTModeToWeeklyPlan(base, paces)).toBe(base);
  });

  it('maps Sub-T sessions to standard 1000m / 2000m / 3000m repeats and scales reps to pace', () => {
    const paces1940 = { fiveKSeconds: 1180, ...getSubTPaces(1180) }; // rep3min = 250 s/km (4:10/km)
    const base = WEEKLY_PLANS[6.5]; // Saturday is 10x3' (30 min work)
    const distPlan = applySubTModeToWeeklyPlan(base, paces1940, 'distance');

    const tue = distPlan.days[1] as SubTSession;
    const thu = distPlan.days[3] as SubTSession;
    const sat = distPlan.days[5] as SubTSession;

    expect(tue.repDistanceM).toBe(SUB_T_REP_DISTANCES_M.rep10min);
    expect(thu.repDistanceM).toBe(SUB_T_REP_DISTANCES_M.rep6min);
    expect(sat.repDistanceM).toBe(SUB_T_REP_DISTANCES_M.rep3min);

    // At 4:10/km (250 s/km), 10x1km would be 41.7 min; pace-scaled reps stay near ~30 min work (7-8x1km)
    expect(sat.reps).toBeLessThan(10);
    expect(sat.reps).toBeGreaterThanOrEqual(6);
    const satWorkMin = getSubTWorkMinutes(sat, paces1940);
    expect(satWorkMin).toBeGreaterThanOrEqual(25);
    expect(satWorkMin).toBeLessThanOrEqual(35);

    // Idempotent when called again on an already-converted plan
    expect(applySubTModeToWeeklyPlan(distPlan, paces1940, 'distance')).toBe(
      distPlan,
    );
  });

  it('preserves recovery ranges, gateway intensity notes, and non-Sub-T sessions', () => {
    const paces = { fiveKSeconds: 1200, ...getSubTPaces(1200) };
    const base = WEEKLY_PLANS[4.5];
    const distPlan = applySubTModeToWeeklyPlan(base, paces, 'distance');

    expect(distPlan.days[0]).toEqual(base.days[0]);
    expect(distPlan.days[2]).toEqual(base.days[2]);
    expect(distPlan.days[6]).toEqual(base.days[6]);

    const tue = distPlan.days[1] as SubTSession;
    const baseTue = base.days[1] as SubTSession;
    expect(tue.recoverySeconds).toBe(baseTue.recoverySeconds);
    expect(tue.recoverySecondsMax).toBe(baseTue.recoverySecondsMax);
    expect(tue.intensityNote).toBe(baseTue.intensityNote);
  });

  it('keeps weekly Sub-T quality share inside 20%–25% across all hours tiers and paces (15:00–30:00 5K)', () => {
    for (const hours of PLAN_HOURS) {
      const base = WEEKLY_PLANS[hours];
      for (let fiveK = 900; fiveK <= 1800; fiveK += 60) {
        const paces = { fiveKSeconds: fiveK, ...getSubTPaces(fiveK) };
        const distPlan = applySubTModeToWeeklyPlan(base, paces, 'distance');
        const ratioPct = getSubTVolumeRatio(distPlan.days, paces) * 100;
        expect(
          ratioPct,
          `base ${hours}h 5K=${fiveK}s ratio=${ratioPct.toFixed(2)}%`,
        ).toBeGreaterThanOrEqual(20);
        expect(
          ratioPct,
          `base ${hours}h 5K=${fiveK}s ratio=${ratioPct.toFixed(2)}%`,
        ).toBeLessThanOrEqual(25);
      }

      for (const runDays of [4, 5, 6, 7] as const) {
        const adapted = buildAdaptedWeeklyPlan(hours, { runDays });
        for (let fiveK = 900; fiveK <= 1800; fiveK += 60) {
          const paces = { fiveKSeconds: fiveK, ...getSubTPaces(fiveK) };
          const distPlan = applySubTModeToWeeklyPlan(
            adapted,
            paces,
            'distance',
          );
          const ratioPct = getSubTVolumeRatio(distPlan.days, paces) * 100;
          expect(
            ratioPct,
            `${hours}h ${runDays}d 5K=${fiveK}s ratio=${ratioPct.toFixed(2)}%`,
          ).toBeGreaterThanOrEqual(19.5);
          expect(
            ratioPct,
            `${hours}h ${runDays}d 5K=${fiveK}s ratio=${ratioPct.toFixed(2)}%`,
          ).toBeLessThanOrEqual(25.5);
        }
      }
    }
  });
});

describe('applyWorkoutOverrides and validation', () => {
  it('returns the original plan untouched when no overrides are supplied', () => {
    const base = buildAdaptedWeeklyPlan(6);
    expect(applyWorkoutOverrides(base)).toBe(base);
    expect(applyWorkoutOverrides(base, {})).toBe(base);
    expect(hasWorkoutOverrides(undefined)).toBe(false);
    expect(hasWorkoutOverrides({})).toBe(false);
  });

  it('applies Sub-T, easy, double, and rest overrides and updates total hours', () => {
    const base = buildAdaptedWeeklyPlan(6);
    const customized = applyWorkoutOverrides(base, {
      '1': {
        kind: 'subT',
        paceColumn: 'rep6min',
        reps: 5,
        repDurationMin: 6,
        recoverySeconds: 60,
        warmupMin: 10,
        cooldownMin: 6,
      },
      '2': { kind: 'easy', durationMin: 30 },
      '4': { kind: 'rest' },
      '6': { kind: 'double', morningMin: 60, afternoonMin: 30 },
    });

    expect(customized).not.toBe(base);
    // Original WEEKLY_PLANS remain untouched
    expect(WEEKLY_PLANS[6].days[1]).toMatchObject({
      reps: 3,
      repDurationMin: 10,
    });
    expect(customized.days[1]).toMatchObject({
      kind: 'subT',
      paceColumn: 'rep6min',
      reps: 5,
      repDurationMin: 6,
      recoverySeconds: 60,
      warmupMin: 10,
      cooldownMin: 6,
      totalDurationMin: 50,
    });
    expect(customized.days[2]).toEqual({ kind: 'easy', durationMin: 30 });
    expect(customized.days[4]).toEqual({ kind: 'rest' });
    expect(customized.days[6]).toEqual({
      kind: 'double',
      morning: { kind: 'easy', durationMin: 60 },
      afternoon: { kind: 'easy', durationMin: 30 },
    });
  });

  it('clamps out-of-bounds numeric fields in sanitizeWorkoutOverride', () => {
    expect(
      sanitizeWorkoutOverride({
        kind: 'subT',
        paceColumn: 'rep6min',
        reps: 99,
        repDurationMin: 0,
        recoverySeconds: 5,
        warmupMin: -4,
        cooldownMin: 120,
      }),
    ).toEqual({
      kind: 'subT',
      paceColumn: 'rep6min',
      reps: 20,
      repDurationMin: 1,
      recoverySeconds: 15,
      warmupMin: 0,
      cooldownMin: 45,
    });

    expect(sanitizeWorkoutOverride({ kind: 'easy', durationMin: 5 })).toEqual({
      kind: 'easy',
      durationMin: 15,
    });
    expect(sanitizeWorkoutOverride({ kind: 'easy', durationMin: 500 })).toEqual(
      { kind: 'easy', durationMin: 180 },
    );
  });

  it('validates workout overrides strictly', () => {
    expect(
      isValidWorkoutOverride({
        kind: 'subT',
        paceColumn: 'rep3min',
        reps: 8,
        repDurationMin: 3,
        recoverySeconds: 60,
        warmupMin: 10,
        cooldownMin: 5,
      }),
    ).toBe(true);
    expect(isValidWorkoutOverride({ kind: 'easy', durationMin: 45 })).toBe(
      true,
    );
    expect(isValidWorkoutOverride({ kind: 'rest' })).toBe(true);
    expect(
      isValidWorkoutOverride({
        kind: 'double',
        morningMin: 45,
        afternoonMin: 30,
      }),
    ).toBe(true);

    expect(isValidWorkoutOverride({ kind: 'easy', durationMin: 5 })).toBe(
      false,
    );
    expect(isValidWorkoutOverride({ kind: 'easy', durationMin: 200 })).toBe(
      false,
    );
    expect(
      isValidWorkoutOverrides({
        '7': { kind: 'rest' },
      }),
    ).toBe(false);
    expect(
      isValidWorkoutOverrides({
        '1': {
          kind: 'subT',
          paceColumn: 'rep6min',
          reps: 25,
          repDurationMin: 6,
          recoverySeconds: 60,
          warmupMin: 10,
          cooldownMin: 5,
        },
      }),
    ).toBe(false);
  });
});
