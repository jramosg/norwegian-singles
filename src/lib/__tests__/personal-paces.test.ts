import { describe, expect, it } from 'vitest';
import { createPlan } from '../plan-generator';
import { encodePlanInput, decodePlanInput } from '../plan-url';
import { isValidSavedPlan } from '../storage';
import { getPlanByHours } from '../training-plans';
import { computeWeeklyVolume } from '../weekly-volume';
import { buildWeeklySchedule, generateCsv } from '../workout-export';

const input = { time5K: '20:00', weeklyHours: 6, unit: 'km' as const };

describe('personal pace guidance', () => {
  it('keeps reference paces and the race estimate unless explicitly adjusted', () => {
    const reference = createPlan(input);
    const adjusted = createPlan({
      ...input,
      personalEasy: { minSecPerKm: 390, maxSecPerKm: 420 },
      subTSlowPercent: 5,
    });
    expect(reference.paces.easy).toBe(343);
    expect(adjusted.paces.fiveKSeconds).toBe(reference.paces.fiveKSeconds);
    expect(adjusted.paces.marathonPace).toBe(reference.paces.marathonPace);
    expect(adjusted.paces.easy).toBe(405);
    expect(adjusted.paces.ranges?.easy).toEqual({
      minSecPerKm: 390,
      maxSecPerKm: 420,
    });
    expect(adjusted.paces.rep6min).toBe(
      Math.round(reference.paces.rep6min * 1.05),
    );
    const week = getPlanByHours(6);
    expect(computeWeeklyVolume(week, adjusted.paces).totalMinutes).toBe(
      computeWeeklyVolume(week, reference.paces).totalMinutes,
    );
    expect(computeWeeklyVolume(week, adjusted.paces).distanceKm).toBeLessThan(
      computeWeeklyVolume(week, reference.paces).distanceKm,
    );
    const schedule = buildWeeklySchedule(week, adjusted.paces, {
      startDate: '2027-01-04',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    expect(generateCsv(schedule, 'en')).toContain('6:30');
  });
  it('round trips saved and shared settings and ignores invalid URL ranges', () => {
    const plan = createPlan({
      ...input,
      personalEasy: { minSecPerKm: 390, maxSecPerKm: 420 },
      subTSlowPercent: 5,
    });
    expect(isValidSavedPlan(JSON.parse(JSON.stringify(plan)))).toBe(true);
    const decoded = decodePlanInput(
      new URLSearchParams(encodePlanInput(plan.input)),
    )!;
    expect(createPlan(decoded).paces).toEqual(plan.paces);
    expect(
      decodePlanInput(new URLSearchParams('t5=20:00&ef=500&es=300'))
        ?.personalEasy,
    ).toBeUndefined();
  });
});
