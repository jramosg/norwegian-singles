import { describe, it, expect } from 'vitest';
import {
  WEEKLY_PLANS,
  getPlanByHours,
  getNextPlan,
  PLAN_HOURS,
  DAYS_OF_WEEK,
  SUB_T_REP_DISTANCES_M,
  applySubTModeToWeeklyPlan,
  buildAdaptedWeeklyPlan,
  findAdjacentSubTDays,
  getDefaultRunDays,
  getDisplayDayIndices,
  getSubTVolumeRatio,
  getSubTWorkMinutes,
  getSessionMinutes,
  hasAdjacentSubT,
  isDefaultDayOrder,
  isValidDayOrder,
} from '../training-plans';
import type { SubTSession } from '../training-plans';
import { getSubTPaces } from '../nsa-pace-table';

describe('WEEKLY_PLANS invariants', () => {
  it('every tier has 7 days, 3 non-adjacent Sub-T sessions with distinct pace columns, and strictly increasing volume', () => {
    expect(new Set(DAYS_OF_WEEK).size).toBe(7);

    let prevMinutes = 0;
    for (const hours of PLAN_HOURS) {
      const { days } = WEEKLY_PLANS[hours];
      expect(days).toHaveLength(7);
      expect(hasAdjacentSubT(days)).toBe(false);

      const subTs = days.filter((d): d is SubTSession => d.kind === 'subT');
      expect(subTs).toHaveLength(3);
      expect(new Set(subTs.map((s) => s.paceColumn))).toEqual(
        new Set(['rep10min', 'rep6min', 'rep3min']),
      );
      for (const s of subTs) {
        expect(s.reps).toBeGreaterThan(0);
        expect(s.totalDurationMin).toBeGreaterThan(0);
      }

      const totalMinutes = days.reduce(
        (sum, d) => sum + getSessionMinutes(d),
        0,
      );
      expect(totalMinutes).toBeGreaterThan(prevMinutes);
      prevMinutes = totalMinutes;
    }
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
