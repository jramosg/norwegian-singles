import { planKey } from '../custom-workouts';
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

it.each([541, 555, 577, 600])(
  'keeps singles at a %i minute target across sharing and preview',
  (minutes) => {
    const next = { ...input, weeklyHours: minutes / 60, raceTime: '17:00' };
    const decoded = decodePlanInput(
      new URLSearchParams(encodePlanInput(next)),
    )!;
    expect(decoded.weeklyHours).toBe(next.weeklyHours);
    const preview = computeLivePreview(decoded);
    expect(preview.volume).toMatchObject({
      totalMinutes: minutes,
      subTMinutes: 106,
      easyMinutes: minutes - 106,
    });
    expect(preview.weekSessions).toEqual(
      computeLivePreview({ ...next, weeklyHours: 9 }).weekSessions,
    );
    expect(preview.weeklyPlan.days[6]).toEqual(
      buildAdaptedWeeklyPlan(9).days[6],
    );
  },
);
it.each([4, 5, 6, 7] as const)(
  'leaves distance workouts unchanged over nine hours on %i days',
  (runDays) => {
    const quality = (weeklyHours: number) =>
      computeLivePreview({
        ...input,
        runDays,
        weeklyHours,
        subTMode: 'distance',
      }).weeklyPlan.days.filter((day) => day.kind === 'subT');
    expect(quality(9.25)).toEqual(quality(10));
    const before = buildAdaptedWeeklyPlan(9, { runDays });
    const after = buildAdaptedWeeklyPlan(9.25, { runDays });
    expect(after.days.map((d) => d.kind)).toEqual(
      before.days.map((d) => d.kind),
    );
    expect(after.days[6]).toEqual(before.days[6]);
  },
);
it('keeps dated singles edits across budget changes and isolates double days', () => {
  expect(planKey({ ...input, weeklyHours: 9.25 })).toBe(planKey(input));
  expect(planKey({ ...input, doubleThreshold: true })).not.toBe(planKey(input));
});

it.each([11, 12, 13.25, 14])(
  'scales only weekday easy doubles at %s hours',
  (weeklyHours) => {
    const preview = (hours: number) =>
      computeLivePreview({
        ...input,
        raceTime: '17:00',
        weeklyHours: hours,
        doubleThreshold: true,
      });
    const decoded = decodePlanInput(
      new URLSearchParams(
        encodePlanInput({ ...input, weeklyHours, doubleThreshold: true }),
      ),
    )!;
    expect(decoded).toMatchObject({ weeklyHours, doubleThreshold: true });
    const high = preview(weeklyHours);
    expect(high.volume.totalMinutes).toBe(weeklyHours * 60);
    expect(high.volume.subTMinutes).toBe(106);
    expect(high.weekSessions).toEqual(preview(10).weekSessions);
    expect(high.volume.distanceKm).toBeGreaterThan(
      preview(10).volume.distanceKm,
    );
    for (const runDays of [4, 5, 6, 7] as const) {
      const plan = buildAdaptedWeeklyPlan(weeklyHours, {
        doubleThreshold: true,
        runDays,
      });
      expect(plan.days.filter((day) => day.kind !== 'rest')).toHaveLength(
        runDays,
      );
      expect(findAdjacentSubTDays(plan.days)).toEqual([]);
      expect(plan.days[6]).toEqual({ kind: 'easy', durationMin: 90 });
      for (const day of plan.days)
        if (day.kind === 'double')
          expect(
            Math.max(day.morning.durationMin, day.afternoon.durationMin),
          ).toBeLessThanOrEqual(80);
    }
  },
);

it.each([
  [9, 18, 13.5],
  [10, 20, 15],
  [11, 23, 17.25],
  [12, 25, 18.75],
  [14, 30, 22.5],
])(
  'scales Bakken 45/15 X session at %i h (%i reps = %s min fast) without changing the budget',
  (weeklyHours, expectedReps, expectedXMin) => {
    const base = { ...input, weeklyHours, doubleThreshold: true };
    const before = computeLivePreview(base);
    const decoded = decodePlanInput(
      new URLSearchParams(encodePlanInput({ ...base, xSession: true })),
    )!;
    const after = computeLivePreview(decoded);
    const xRow = after.weekSessions.find((row) => row.kind === 'x');
    expect(xRow?.dayIndex).toBe(5);
    expect(xRow?.reps).toBe(expectedReps);
    expect(after.volume.totalMinutes).toBe(weeklyHours * 60);
    expect(after.volume.subTMinutes).toBe(106);
    expect(after.volume.xMinutes).toBeCloseTo(expectedXMin, 2);
    expect(after.volume.xMinutes).toBeLessThan(30);
    expect(after.volume.easyMinutes).toBe(
      Math.round(before.volume.totalMinutes - 106 - expectedXMin),
    );
    expect(after.volume.qualityPercent).toBeCloseTo(
      ((106 + expectedXMin) / (weeklyHours * 60)) * 100,
    );
    expect(after.volume.qualityPercent + after.volume.easyPercent).toBeCloseTo(
      100,
    );
    expect(after.volume.distanceKm).toBeGreaterThan(before.volume.distanceKm);
  },
);
it('keeps X off on short weeks, singles and adjacent quality days', () => {
  const base = { ...input, doubleThreshold: true, xSession: true };
  for (const options of [
    { runDays: 5 as const },
    { runDays: 4 as const },
    { doubleThreshold: false },
    { dayOrder: [0, 1, 2, 3, 5, 4, 6] },
  ]) {
    expect(computeLivePreview({ ...base, ...options }).volume.xMinutes).toBe(0);
  }
});

it('defaults double threshold weeks to Bakken paces while allowing explicit NSM override', () => {
  const doublesDefault = createPlan({
    ...input,
    weeklyHours: 12,
    doubleThreshold: true,
  });
  const doublesNsm = createPlan({
    ...input,
    weeklyHours: 12,
    doubleThreshold: true,
    paceModel: 'nsm',
  });
  const singlesDefault = createPlan({
    ...input,
    weeklyHours: 7,
  });
  expect(doublesDefault.paces.model).toBe('bakken');
  expect(doublesNsm.paces.model).toBeUndefined();
  expect(singlesDefault.paces.model).toBeUndefined();
  expect(doublesDefault.paces.rep10min).toBeGreaterThan(
    doublesNsm.paces.rep10min,
  );

  // URL omits redundant default pm=bakken on doubles, but preserves explicit pm=nsm
  const defaultParams = new URLSearchParams(
    encodePlanInput({
      ...input,
      weeklyHours: 12,
      doubleThreshold: true,
      paceModel: 'bakken',
    }),
  );
  expect(defaultParams.has('pm')).toBe(false);
  expect(createPlan(decodePlanInput(defaultParams)!).paces.model).toBe(
    'bakken',
  );

  const nsmParams = new URLSearchParams(
    encodePlanInput({
      ...input,
      weeklyHours: 12,
      doubleThreshold: true,
      paceModel: 'nsm',
    }),
  );
  expect(nsmParams.get('pm')).toBe('nsm');
  expect(decodePlanInput(nsmParams)?.paceModel).toBe('nsm');
  expect(createPlan(decodePlanInput(nsmParams)!).paces.model).toBeUndefined();
});
