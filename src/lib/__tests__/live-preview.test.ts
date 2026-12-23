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
        pace: '4:26–4:32',
        paceWithUnit: '4:26–4:32/km',
        treadmillSpeed: '13.2–13.5 km/h',
      },
      {
        dayIndex: 3,
        kind: 'subT',
        reps: 5,
        repDurationMin: 6,
        totalDurationMin: 50,
        pace: '4:17–4:23',
        paceWithUnit: '4:17–4:23/km',
        treadmillSpeed: '13.7–14.0 km/h',
      },
      {
        dayIndex: 5,
        kind: 'subT',
        reps: 9,
        repDurationMin: 3,
        totalDurationMin: 55,
        pace: '4:11–4:17',
        paceWithUnit: '4:11–4:17/km',
        treadmillSpeed: '14.0–14.3 km/h',
      },
      {
        dayIndex: 6,
        kind: 'easy',
        totalDurationMin: 75,
        pace: '5:43–6:03',
        paceWithUnit: '5:43–6:03/km',
        treadmillSpeed: '9.9–10.5 km/h',
      },
    ]);

    expect(result.vdot).not.toBeNull();
    expect(result.vdot?.vdot).toBeGreaterThan(45);
    expect(result.vdot?.inTableRange).toBe(true);
    expect(result.vdot?.zones.threshold).toMatch(/\/km$/);
  });

  it('converts all NSA and VDOT paces to min/mi and mph when unit is mile', () => {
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
      '7:08–7:18/mi',
      '6:54–7:03/mi',
      '6:44–6:54/mi',
      '9:12–9:44/mi',
    ]);
    expect(miResult.weekSessions.map((s) => s.treadmillSpeed)).toEqual([
      '8.2–8.4 mph',
      '8.5–8.7 mph',
      '8.7–8.9 mph',
      '6.2–6.5 mph',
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
    expect(result.weekSessions[0].paceWithUnit).not.toBe('4:26–4:32/km');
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

it('renders pace-scaled distance repeats in LivePreview when subTMode is distance', () => {
  const kmPreview = computeLivePreview({
    raceDistance: '5K',
    raceTime: '20:00',
    weeklyHours: 6,
    unit: 'km',
    subTMode: 'distance',
  });
  expect(kmPreview.subTMode).toBe('distance');
  const kmSubT = kmPreview.weekSessions.filter((s) => s.kind === 'subT');
  expect(kmSubT.map((s) => s.repDistanceM)).toEqual([3000, 2000, 1000]);
  expect(kmSubT.map((s) => s.repDistanceLabel)).toEqual([
    '3 km',
    '2 km',
    '1 km',
  ]);

  const miPreview = computeLivePreview({
    raceDistance: '5K',
    raceTime: '20:00',
    weeklyHours: 6,
    unit: 'mile',
    subTMode: 'distance',
  });
  const miSubT = miPreview.weekSessions.filter((s) => s.kind === 'subT');
  expect(miSubT.map((s) => s.repDistanceM)).toEqual([3000, 2000, 1000]);
  expect(miSubT.map((s) => s.repDistanceLabel)).toEqual([
    '1.86 mi',
    '1.24 mi',
    '0.62 mi',
  ]);

  // Faster runner gets more reps for the same weekly hours
  const fastPreview = computeLivePreview({
    raceDistance: '5K',
    raceTime: '16:00',
    weeklyHours: 6,
    unit: 'km',
    subTMode: 'distance',
  });
  const kmRepsTotal = kmSubT.reduce((sum, s) => sum + (s.reps ?? 0), 0);
  const fastRepsTotal = fastPreview.weekSessions
    .filter((s) => s.kind === 'subT')
    .reduce((sum, s) => sum + (s.reps ?? 0), 0);
  expect(fastRepsTotal).toBeGreaterThan(kmRepsTotal);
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

it('attaches weeklyVolume and locale-aware estimatedDistanceLabel across units and expanded tiers', () => {
  const sampleKm = computeLivePreview(
    { raceDistance: '5K', weeklyHours: 6, unit: 'km' },
    'en',
  );
  expect(sampleKm.weeklyVolume.totalMinutes).toBe(360);
  expect(sampleKm.estimatedDistanceLabel).toBe('~67.7 km');

  const sampleMi = computeLivePreview(
    { raceDistance: '5K', weeklyHours: 6, unit: 'mile' },
    'en',
  );
  expect(sampleMi.estimatedDistanceLabel).toBe('~42.1 mi');

  const sampleEs = computeLivePreview(
    { raceDistance: '5K', weeklyHours: 6, unit: 'km' },
    'es',
  );
  expect(sampleEs.estimatedDistanceLabel).toBe('~67,7 km');

  const tier35 = computeLivePreview(
    { raceDistance: '5K', raceTime: '20:00', weeklyHours: 3.5, unit: 'km' },
    'en',
  );
  expect(tier35.weeklyPlan.hours).toBe(3.5);
  expect(tier35.weeklyVolume.subTPercent).toBeGreaterThanOrEqual(20);
  expect(tier35.weeklyVolume.subTPercent).toBeLessThanOrEqual(25);

  const tier12 = computeLivePreview(
    { raceDistance: '5K', raceTime: '20:00', weeklyHours: 12, unit: 'km' },
    'en',
  );
  expect(tier12.weeklyPlan.hours).toBe(12);
  expect(tier12.weeklyVolume.subTPercent).toBeGreaterThanOrEqual(20);
  expect(tier12.weeklyVolume.subTPercent).toBeLessThanOrEqual(25);
  expect(tier12.weeklyVolume.distanceKm).toBeGreaterThan(
    sampleKm.weeklyVolume.distanceKm,
  );
});
