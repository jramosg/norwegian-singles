import { describe, expect, it } from 'vitest';
import {
  computeWeeklyVolume,
  formatEstimatedDistance,
  formatVolumePercent,
  formatWeeklyDuration,
  getPlanByWeeklyDistance,
  getWeeklyDistanceBounds,
  getWeeklyDistanceValidationBounds,
} from '../weekly-volume';
import { createPlan } from '../plan-generator';
import { KM_PER_MILE } from '../paces';
import {
  applySubTModeToWeeklyPlan,
  buildAdaptedWeeklyPlan,
  getSessionMinutes,
  getSubTVolumeRatio,
  getSubTWorkMinutes,
  PLAN_HOURS,
  WEEKLY_PLANS,
  type SubTSession,
  type WeeklyPlan,
} from '../training-plans';

const paces20min5k = createPlan({
  time5K: '20:00',
  weeklyHours: 6,
  unit: 'km',
}).paces;

describe('computeWeeklyVolume', () => {
  it('matches the 6 h/week 20:00 5K acceptance criteria', () => {
    const summary = computeWeeklyVolume(WEEKLY_PLANS[6], paces20min5k);

    expect(summary.totalMinutes).toBe(360);
    expect(summary.subTMinutes).toBe(87);
    expect(summary.easyMinutes).toBe(273);
    expect(summary.subTPercent.toFixed(1)).toBe('24.2');
    expect(summary.easyPercent.toFixed(1)).toBe('75.8');
    expect(formatWeeklyDuration(summary.totalMinutes)).toBe('6h 00m');
    expect(formatEstimatedDistance(summary, 'km')).toBe('~67.7 km');
    expect(formatEstimatedDistance(summary, 'mile')).toBe('~42.1 mi');
  });

  it('computes exact minutes, Sub-T percentage, and distance across all 12 tiers', () => {
    const expectedMinutes: Record<
      (typeof PLAN_HOURS)[number],
      { total: number; subT: number }
    > = {
      3.5: { total: 210, subT: 49 }, // Gateway beginner tier with Monday rest
      4.5: { total: 250, subT: 61 }, // Includes rest day on Monday
      5.5: { total: 335, subT: 79 },
      6: { total: 360, subT: 87 },
      6.5: { total: 390, subT: 90 },
      7: { total: 420, subT: 90 },
      7.5: { total: 450, subT: 96 },
      8: { total: 480, subT: 106 },
      9: { total: 530, subT: 106 }, // Includes double-easy days on Wed, Fri, Sun
      10: { total: 600, subT: 126 }, // Easy doubles on Mon, Wed, Fri, Sun
      11: { total: 660, subT: 137 }, // Easy doubles on Mon, Wed, Fri, Sun
      12: { total: 720, subT: 156 }, // Easy doubles on Mon, Wed, Fri, Sun
    };

    for (const hours of PLAN_HOURS) {
      const plan = WEEKLY_PLANS[hours];
      const summary = computeWeeklyVolume(plan, paces20min5k);
      const expected = expectedMinutes[hours];

      expect(summary.totalMinutes, `${hours}h totalMinutes`).toBe(
        expected.total,
      );
      expect(summary.subTMinutes, `${hours}h subTMinutes`).toBe(expected.subT);
      expect(summary.easyMinutes, `${hours}h easyMinutes`).toBe(
        expected.total - expected.subT,
      );
      expect(
        summary.subTPercent,
        `${hours}h subTPercent min`,
      ).toBeGreaterThanOrEqual(20);
      expect(
        summary.subTPercent,
        `${hours}h subTPercent max`,
      ).toBeLessThanOrEqual(25);
      expect(
        summary.subTPercent + summary.easyPercent,
        `${hours}h percent sum`,
      ).toBeCloseTo(100, 10);
      expect(summary.distanceKm, `${hours}h distanceKm`).toBeGreaterThan(0);
      expect(summary.distanceMi, `${hours}h distanceMi`).toBeCloseTo(
        summary.distanceKm / KM_PER_MILE,
        6,
      );
    }
  });

  it('handles the rest day on 4.5 h/week without adding time or distance', () => {
    expect(WEEKLY_PLANS[4.5].days[0].kind).toBe('rest');
    const summary = computeWeeklyVolume(WEEKLY_PLANS[4.5], paces20min5k);
    expect(summary.totalMinutes).toBe(250);
    expect(summary.subTMinutes).toBe(61);
    expect(summary.subTPercent.toFixed(1)).toBe('24.4');
    expect(formatWeeklyDuration(summary.totalMinutes)).toBe('4h 10m');
  });

  it('sums both morning and afternoon easy runs on double-easy days for 9 h/week', () => {
    const plan9 = WEEKLY_PLANS[9];
    expect(plan9.days[2].kind).toBe('double');
    expect(plan9.days[4].kind).toBe('double');
    expect(plan9.days[6].kind).toBe('double');

    const summary = computeWeeklyVolume(plan9, paces20min5k);
    // Mon 60 + Tue 70 + Wed (35+40) + Thu 65 + Fri (35+40) + Sat 60 + Sun (90+35) = 530
    expect(summary.totalMinutes).toBe(530);
    // Tue 4×10 (40) + Thu 6×6 (36) + Sat 10×3 (30) = 106
    expect(summary.subTMinutes).toBe(106);
    expect(summary.subTPercent.toFixed(1)).toBe('20.0');
    expect(formatWeeklyDuration(summary.totalMinutes)).toBe('8h 50m');
  });

  it('handles an all-rest plan without NaN', () => {
    const restPlan: WeeklyPlan = {
      label: '0 h/week',
      hours: 0,
      days: [
        { kind: 'rest' },
        { kind: 'rest' },
        { kind: 'rest' },
        { kind: 'rest' },
        { kind: 'rest' },
        { kind: 'rest' },
        { kind: 'rest' },
      ],
    };

    const summary = computeWeeklyVolume(restPlan, paces20min5k);
    expect(summary.totalMinutes).toBe(0);
    expect(summary.subTMinutes).toBe(0);
    expect(summary.easyMinutes).toBe(0);
    expect(summary.subTPercent).toBe(0);
    expect(summary.easyPercent).toBe(0);
    expect(summary.distanceKm).toBe(0);
    expect(summary.distanceMi).toBe(0);
    expect(formatWeeklyDuration(0)).toBe('0h 00m');
    expect(formatEstimatedDistance(summary, 'km')).toBe('~0.0 km');
    expect(formatEstimatedDistance(summary, 'mile')).toBe('~0.0 mi');
  });

  it('formats distance and percentages with locale-specific decimal separators', () => {
    const summary = computeWeeklyVolume(WEEKLY_PLANS[6], paces20min5k);

    expect(formatEstimatedDistance(summary, 'km', 'en')).toBe('~67.7 km');
    expect(formatEstimatedDistance(summary, 'mile', 'en')).toBe('~42.1 mi');
    expect(formatEstimatedDistance(summary, 'km', 'es')).toBe('~67,7 km');
    expect(formatEstimatedDistance(summary, 'mile', 'de')).toBe('~42,1 mi');
    expect(formatEstimatedDistance(summary, 'km', 'fr')).toBe('~67,7 km');
    expect(formatEstimatedDistance(summary, 'km', 'ko')).toBe('~67.7 km');

    expect(formatVolumePercent(24.2, 'en')).toBe('24.2');
    expect(formatVolumePercent(24.2, 'es')).toBe('24,2');
    expect(formatVolumePercent(24.2, 'de')).toBe('24,2');
    expect(formatVolumePercent(24.2, 'ko')).toBe('24.2');
  });

  it('matches adapted 4-day and 5-day plans using shared training-plan helpers', () => {
    for (const runDays of [4, 5] as const) {
      const adapted = buildAdaptedWeeklyPlan(6, { runDays });
      const summary = computeWeeklyVolume(adapted, paces20min5k);
      const expectedTotal = adapted.days.reduce(
        (sum, day) => sum + getSessionMinutes(day),
        0,
      );
      const expectedSubT = adapted.days.reduce(
        (sum, day) => sum + getSubTWorkMinutes(day),
        0,
      );
      const expectedRatioPct = getSubTVolumeRatio(adapted.days) * 100;

      expect(summary.totalMinutes).toBe(expectedTotal);
      expect(summary.subTMinutes).toBe(expectedSubT);
      expect(summary.easyMinutes).toBe(expectedTotal - expectedSubT);
      expect(summary.subTPercent).toBeCloseTo(expectedRatioPct, 10);
      expect(summary.totalMinutes).toBeLessThan(360);
    }
  });

  it('computes Sub-T minutes and distance from reps * repDistanceM in distance mode', () => {
    const distPlan = applySubTModeToWeeklyPlan(
      WEEKLY_PLANS[6],
      paces20min5k,
      'distance',
    );
    const summary = computeWeeklyVolume(distPlan, paces20min5k);
    const subTDays = distPlan.days.filter(
      (d): d is SubTSession => d.kind === 'subT',
    );
    expect(subTDays).toHaveLength(3);
    expect(subTDays.every((s) => (s.repDistanceM ?? 0) > 0)).toBe(true);

    const expectedSubTMin = subTDays.reduce(
      (sum, s) =>
        sum +
        (((s.reps * (s.repDistanceM ?? 0)) / 1000) *
          paces20min5k[s.paceColumn]) /
          60,
      0,
    );
    expect(summary.subTMinutes).toBe(Math.round(expectedSubTMin));
    expect(summary.subTPercent).toBeGreaterThanOrEqual(20);
    expect(summary.subTPercent).toBeLessThanOrEqual(25);
    expect(summary.distanceMi).toBeCloseTo(summary.distanceKm / KM_PER_MILE, 6);
  });

  it('matches target weekly distance in km and mi to the closest tier at active paces', () => {
    // 20:00 5K: 5.5 h/week is ~62.9 km and 6 h/week is ~67.7 km (~42.1 mi)
    const match65Km = getPlanByWeeklyDistance(65, paces20min5k, 'km');
    expect(match65Km.plan.hours).toBe(5.5);
    expect(formatEstimatedDistance(match65Km.summary, 'km')).toBe('~62.9 km');

    const match67Km = getPlanByWeeklyDistance(67, paces20min5k, 'km');
    expect(match67Km.plan.hours).toBe(6);
    expect(formatEstimatedDistance(match67Km.summary, 'km')).toBe('~67.7 km');

    const match42Mi = getPlanByWeeklyDistance(42, paces20min5k, 'mile');
    expect(match42Mi.plan.hours).toBe(6);

    // Beginner low mileage matches 3.5 h/week; high mileage matches 12 h/week
    expect(getPlanByWeeklyDistance(39, paces20min5k, 'km').plan.hours).toBe(
      3.5,
    );
    expect(getPlanByWeeklyDistance(135, paces20min5k, 'km').plan.hours).toBe(
      12,
    );

    // Faster runner covers 65 km in fewer hours
    const paces16min5k = createPlan({
      time5K: '16:00',
      weeklyHours: 6,
      unit: 'km',
    }).paces;
    const fastMatch = getPlanByWeeklyDistance(65, paces16min5k, 'km');
    expect(fastMatch.plan.hours).toBeLessThan(6);

    // Bounds derive directly from 3.5 h/week and 12 h/week tiers
    const boundsKm = getWeeklyDistanceBounds(paces20min5k, 'km');
    const boundsMi = getWeeklyDistanceBounds(paces20min5k, 'mile');
    expect(boundsKm.min).toBeCloseTo(
      computeWeeklyVolume(WEEKLY_PLANS[3.5], paces20min5k).distanceKm,
      6,
    );
    expect(boundsKm.max).toBeCloseTo(
      computeWeeklyVolume(WEEKLY_PLANS[12], paces20min5k).distanceKm,
      6,
    );
    expect(boundsMi.max).toBeCloseTo(boundsKm.max / KM_PER_MILE, 6);

    const validationBounds = getWeeklyDistanceValidationBounds(
      paces20min5k,
      'km',
    );
    expect(validationBounds.min).toBe(Math.floor(boundsKm.min));
    expect(validationBounds.max).toBe(Math.ceil(boundsKm.max));
  });
});
