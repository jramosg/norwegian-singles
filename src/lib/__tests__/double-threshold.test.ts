import { it, expect } from 'vitest';
import { createPlan } from '../plan-generator';
import { computeLivePreview } from '../live-preview';
import { encodePlanInput, decodePlanInput } from '../plan-url';
import {
  buildAdaptedWeeklyPlan,
  findAdjacentSubTDays,
  getSubTWorkMinutes,
} from '../training-plans';
import { computeWeeklyVolume } from '../weekly-volume';
const input = {
  raceDistance: '5K',
  raceTime: '20:00',
  unit: 'km',
  weeklyHours: 9,
} as const;
it('keeps legacy links on singles and restores double days in the preview', () => {
  for (const doubleThreshold of [false, true]) {
    const decoded = decodePlanInput(
      new URLSearchParams(encodePlanInput({ ...input, doubleThreshold })),
    )!;
    const preview = computeLivePreview(decoded);
    expect(preview.weekSessions.map((row) => row.dayIndex)).toEqual(
      doubleThreshold ? [1, 1, 3, 3, 6] : [1, 3, 5, 6],
    );
  }
});
it.each([4, 5, 6, 7] as const)(
  'keeps %i running days and respects the quality budget',
  (runDays) => {
    const quality = (hours: number, doubleThreshold: boolean) =>
      buildAdaptedWeeklyPlan(hours, {
        runDays,
        doubleThreshold,
        longRunDay: 'saturday',
      });
    const plan = quality(10, true);
    expect(plan.days.filter((day) => day.kind !== 'rest')).toHaveLength(
      runDays,
    );
    expect(plan.days[5]).toEqual({ kind: 'easy', durationMin: 90 });
    expect(findAdjacentSubTDays(plan.days)).toEqual([]);
    const work = (plan: ReturnType<typeof quality>) =>
      plan.days.reduce((sum, d) => sum + getSubTWorkMinutes(d), 0);
    expect(work(plan)).toBeLessThanOrEqual(work(quality(9, false)));
    expect(work(plan)).toBe(work(quality(9, true)));
  },
);
it.each(['15:00', '20:00', '30:00'])(
  'caps distance work for %s',
  (raceTime) => {
    const preview = computeLivePreview({
      ...input,
      raceTime,
      weeklyHours: 10,
      doubleThreshold: true,
      subTMode: 'distance',
    });
    const volume = computeWeeklyVolume(
      preview.weeklyPlan,
      createPlan({ ...input, raceTime }).paces,
    );
    expect(volume.totalMinutes).toBe(600);
    expect(volume.subTMinutes).toBeLessThanOrEqual(106);
    expect(volume.distanceKm).toBeGreaterThan(0);
  },
);
