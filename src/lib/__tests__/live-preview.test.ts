import { describe, expect, it } from 'vitest';
import { computeLivePreview } from '../live-preview';

describe('computeLivePreview', () => {
  it('computes the default 20:00 5K · 6 h/week sample matching nsa-pace-table.ts', () => {
    const result = computeLivePreview({
      raceDistance: '5K',
      raceTime: undefined,
      weeklyHours: 6,
      unit: 'km',
    });

    expect(result.isSample).toBe(true);
    expect(result.effectiveRaceTime).toBe('20:00');
    expect(result.effectiveRaceDistance).toBe('5K');
    expect(result.weeklyPlan.hours).toBe(6);
    expect(result.paceSuffix).toBe('/km');

    expect(result.weekSessions).toEqual([
      {
        dayIndex: 1,
        kind: 'subT',
        reps: 3,
        repDurationMin: 10,
        totalDurationMin: 50,
        pace: '4:29',
        paceWithUnit: '4:29/km',
      },
      {
        dayIndex: 3,
        kind: 'subT',
        reps: 5,
        repDurationMin: 6,
        totalDurationMin: 50,
        pace: '4:20',
        paceWithUnit: '4:20/km',
      },
      {
        dayIndex: 5,
        kind: 'subT',
        reps: 9,
        repDurationMin: 3,
        totalDurationMin: 55,
        pace: '4:14',
        paceWithUnit: '4:14/km',
      },
      {
        dayIndex: 6,
        kind: 'easy',
        totalDurationMin: 75,
        pace: '5:43',
        paceWithUnit: '5:43/km',
      },
    ]);

    expect(result.vdot).not.toBeNull();
    expect(result.vdot?.vdot).toBeGreaterThan(45);
    expect(result.vdot?.inTableRange).toBe(true);
    expect(result.vdot?.zones.threshold).toMatch(/\/km$/);
  });

  it('converts all NSA and VDOT paces to min/mi when unit is mile', () => {
    const kmResult = computeLivePreview({
      raceDistance: '5K',
      weeklyHours: 6,
      unit: 'km',
    });
    const miResult = computeLivePreview({
      raceDistance: '5K',
      weeklyHours: 6,
      unit: 'mile',
    });

    expect(miResult.isSample).toBe(true);
    expect(miResult.paceSuffix).toBe('/mi');
    expect(miResult.weekSessions.map((s) => s.paceWithUnit)).toEqual([
      '7:13/mi',
      '6:58/mi',
      '6:49/mi',
      '9:12/mi',
    ]);
    expect(miResult.weekSessions[0].pace).not.toBe(
      kmResult.weekSessions[0].pace,
    );
    expect(miResult.vdot?.zones.easyRange).toMatch(/\/mi$/);
    expect(miResult.vdot?.zones.marathon).toMatch(/\/mi$/);
    expect(miResult.vdot?.zones.threshold).toMatch(/\/mi$/);
    expect(miResult.vdot?.zones.interval).toMatch(/\/mi$/);
    expect(miResult.vdot?.zones.repetition).toMatch(/\/mi$/);
  });

  it('switches from sample to live user paces when a valid race time is entered', () => {
    const result = computeLivePreview({
      raceDistance: '5K',
      raceTime: '18:00',
      weeklyHours: 6,
      unit: 'km',
    });

    expect(result.isSample).toBe(false);
    expect(result.effectiveRaceTime).toBe('18:00');
    expect(result.weekSessions[0].paceWithUnit).not.toBe('4:29/km');
    expect(result.vdot?.vdot).toBeGreaterThan(50);
  });

  it('handles 9 h/week double easy Sunday cleanly', () => {
    const result = computeLivePreview({
      raceDistance: '10K',
      raceTime: '40:00',
      weeklyHours: 9,
      unit: 'km',
    });

    expect(result.isSample).toBe(false);
    expect(result.weeklyPlan.hours).toBe(9);
    const sunday = result.weekSessions.find((s) => s.dayIndex === 6);
    expect(sunday).toBeDefined();
    expect(sunday?.totalDurationMin).toBe(125);
    expect(sunday?.doubleDurationsMin).toEqual([90, 35]);
  });
});
it('labels invalid times and excessive custom distances as examples', () => {
  for (const race of [
    { raceDistance: '5K', raceTime: '1:11' },
    { raceDistance: 'custom', customDistance: 550, raceTime: '54:00:00' },
  ] as const) {
    const preview = computeLivePreview({ ...race, weeklyHours: 6, unit: 'km' });
    expect(preview.isSample).toBe(true);
    expect(preview.effectiveRaceTime).toBe('20:00');
  }
});

it('flags VDOT results outside the 30-85 table range', () => {
  const preview = computeLivePreview({
    raceDistance: '10K',
    raceTime: '1:05:00',
    weeklyHours: 6,
    unit: 'km',
  });
  expect(preview.isSample).toBe(false);
  expect(preview.vdot).not.toBeNull();
  expect(preview.vdot?.inTableRange).toBe(false);
});

it('computes live NSA sessions and VDOT zones from threshold pace in km and mile', () => {
  const kmPreview = computeLivePreview({
    inputMode: 'threshold',
    thresholdPace: '4:15',
    thresholdPaceUnit: 'km',
    weeklyHours: 6,
    unit: 'km',
  });
  expect(kmPreview.isSample).toBe(false);
  expect(kmPreview.inputMode).toBe('threshold');
  expect(kmPreview.effectiveThresholdPace).toBe('4:15');
  expect(kmPreview.effectiveThresholdPaceUnit).toBe('km');
  expect(kmPreview.weekSessions).toHaveLength(4);
  expect(kmPreview.vdot).not.toBeNull();
  expect(kmPreview.vdot?.vdot).toBeCloseTo(50.0, 0);
  expect(kmPreview.vdot?.zones.threshold).toBe('4:15/km');

  const milePreview = computeLivePreview({
    inputMode: 'threshold',
    thresholdPace: '6:50',
    thresholdPaceUnit: 'mile',
    weeklyHours: 6,
    unit: 'mile',
  });
  expect(milePreview.isSample).toBe(false);
  expect(milePreview.effectiveThresholdPaceUnit).toBe('mile');
  expect(milePreview.paceSuffix).toBe('/mi');
  expect(milePreview.vdot?.zones.threshold).toMatch(/\/mi$/);

  const invalidPreview = computeLivePreview({
    inputMode: 'threshold',
    thresholdPace: '1:00',
    thresholdPaceUnit: 'km',
    weeklyHours: 6,
    unit: 'km',
  });
  expect(invalidPreview.isSample).toBe(true);
});
