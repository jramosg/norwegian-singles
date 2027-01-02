import { describe, expect, it } from 'vitest';
import { formatPaceRange, formatSpeedRange } from '../paces';
import { createPlan } from '../plan-generator';
import {
  buildVdotChart,
  computeRaceSplits,
  computeTrackSplits,
  computeVdotReportFromPace,
  computeVdotReportFromTime,
  computeVdotReportFromVdot,
  decodeVdotQuery,
  encodeVdotQuery,
  parseRaceTime,
  parseVdotInput,
  TRACK_SPLIT_DISTANCES,
  VDOT_DISTANCES,
} from '../vdot-report';

describe('parseRaceTime', () => {
  it('accepts mm:ss and h:mm:ss', () => {
    expect(parseRaceTime('20:00')).toBe(1200);
    expect(parseRaceTime('1:35:00')).toBe(5700);
  });

  it('accepts minutes above 59 in the two-part form', () => {
    expect(parseRaceTime('65:00')).toBe(3900);
  });

  it('rejects malformed times', () => {
    for (const bad of [
      '',
      '20',
      '20:60',
      '1:60:00',
      'a:00',
      '0:00',
      '1:2:3:4',
    ]) {
      expect(parseRaceTime(bad)).toBeNull();
    }
  });
});

describe('computeVdotReportFromTime', () => {
  it('matches the reference VDOT for a 20:00 5K', () => {
    const report = computeVdotReportFromTime('5K', '20:00');
    expect(report?.vdot).toBe(49.8);
    expect(report?.inTableRange).toBe(true);
  });

  it('supports 1600M, 3200M, and 2MI presets', () => {
    expect(VDOT_DISTANCES).toContain('1600M');
    expect(VDOT_DISTANCES).toContain('3200M');
    expect(VDOT_DISTANCES).toContain('2MI');

    expect(computeVdotReportFromTime('1600M', '5:51')?.vdot).toBeGreaterThan(
      45,
    );
    expect(computeVdotReportFromTime('3200M', '12:25')?.vdot).toBeGreaterThan(
      45,
    );
    expect(computeVdotReportFromTime('2MI', '12:30')?.vdot).toBeGreaterThan(45);
  });

  it('predicts the input race back within a few seconds', () => {
    const report = computeVdotReportFromTime('10K', '50:00');
    const tenK = report?.equivalents.find((e) => e.distance === '10K');
    expect(Math.abs((tenK?.seconds ?? 0) - 3000)).toBeLessThanOrEqual(5);
  });

  it('orders equivalents from fastest to slowest distance', () => {
    const seconds = computeVdotReportFromTime('5K', '25:00')!.equivalents.map(
      (e) => e.seconds,
    );
    expect([...seconds].sort((a, b) => a - b)).toEqual(seconds);
  });

  it('rejects impossible results', () => {
    expect(computeVdotReportFromTime('5K', '5:00')).toBeNull();
    expect(computeVdotReportFromTime('5K', '3:00:00')).toBeNull();
  });

  it('flags results outside the table range', () => {
    expect(computeVdotReportFromTime('5K', '45:00')?.inTableRange).toBe(false);
  });
});

describe('custom distances, pace mode, and direct VDOT mode', () => {
  it('computes custom distances in km and miles and rejects < 800m', () => {
    const eightK = computeVdotReportFromTime('custom', '33:00', 8, 'km');
    expect(eightK?.vdot).toBeGreaterThan(45);

    const fiveMi = computeVdotReportFromTime('custom', '33:00', 5, 'mile');
    expect(fiveMi?.vdot).toBeGreaterThan(eightK!.vdot);

    expect(computeVdotReportFromTime('custom', '2:30', 0.5, 'km')).toBeNull();
    expect(computeVdotReportFromTime('custom', '2:30', 0.4, 'mile')).toBeNull();
    expect(computeVdotReportFromTime('custom', '20:00', 0, 'km')).toBeNull();
  });

  it('computes report from pace per km and per mile', () => {
    const fromPaceKm = computeVdotReportFromPace('5K', '4:00', 'km');
    expect(fromPaceKm?.vdot).toBe(49.8);

    const fromPaceMi = computeVdotReportFromPace('5K', '6:26', 'mile');
    expect(Math.abs((fromPaceMi?.vdot ?? 0) - 49.8)).toBeLessThanOrEqual(0.2);

    const fromCustomPace = computeVdotReportFromPace(
      'custom',
      '4:00',
      'km',
      8,
      'km',
    );
    expect(fromCustomPace?.vdot).toBeGreaterThan(50);

    expect(computeVdotReportFromPace('5K', '1:00', 'km')).toBeNull();
    expect(computeVdotReportFromPace('5K', '20:00', 'km')).toBeNull();
    expect(computeVdotReportFromPace('5K', 'bad', 'km')).toBeNull();
  });

  it('computes report directly from numeric VDOT and flags out-of-range', () => {
    expect(parseVdotInput('49.8')).toBe(49.8);
    expect(parseVdotInput('49,8')).toBe(49.8);
    expect(parseVdotInput('10')).toBeNull();
    expect(parseVdotInput('120')).toBeNull();

    const standard = computeVdotReportFromVdot(50);
    expect(standard?.vdot).toBe(50);
    expect(standard?.inTableRange).toBe(true);

    const low = computeVdotReportFromVdot(25);
    expect(low?.inTableRange).toBe(false);

    const high = computeVdotReportFromVdot(90);
    expect(high?.inTableRange).toBe(false);

    expect(computeVdotReportFromVdot(0)).toBeNull();
    expect(computeVdotReportFromVdot(150)).toBeNull();
  });
});

describe('Norwegian Singles repetition ranges', () => {
  it('uses the exact 5K result and formats the same band in road and treadmill units', () => {
    const report = computeVdotReportFromTime('5K', '20:00')!;

    expect(report.nsmRanges).toEqual({
      rep3min: { minSecPerKm: 251, maxSecPerKm: 257 },
      rep6min: { minSecPerKm: 257, maxSecPerKm: 263 },
      rep10min: { minSecPerKm: 266, maxSecPerKm: 272 },
    });
    const range = report.nsmRanges.rep3min;
    expect(formatPaceRange(range, 'km')).toBe('4:11–4:17');
    expect(formatPaceRange(range, 'mile')).toBe('6:44–6:54');
    expect(formatSpeedRange(range, 'km')).toBe('14.0–14.3');
    expect(formatSpeedRange(range, 'mile')).toBe('8.7–8.9');
  });

  it('interpolates the same ranges from a 5K result or its race pace', () => {
    const time = computeVdotReportFromTime('5K', '17:30')!;
    const pace = computeVdotReportFromPace('5K', '3:30', 'km')!;
    const milePace = computeVdotReportFromPace('5K', '5:38', 'mile')!;

    expect(time.nsmRanges.rep3min).toEqual({
      minSecPerKm: 221,
      maxSecPerKm: 227,
    });
    expect(pace.nsmRanges).toEqual(time.nsmRanges);
    expect(milePace.nsmRanges).toEqual(time.nsmRanges);
  });

  it('matches the planner for longer race results and the chart for direct VDOT', () => {
    const report = computeVdotReportFromTime('10K', '43:23')!;
    const plan = createPlan({
      raceDistance: '10K',
      raceTime: '43:23',
      weeklyHours: 6,
      unit: 'km',
    });
    expect(plan.paces.ranges).toMatchObject(report.nsmRanges);

    const chart = buildVdotChart();
    for (const vdot of [30, 50, 85]) {
      expect(chart.find((row) => row.vdot === vdot)?.nsmRanges).toEqual(
        computeVdotReportFromVdot(vdot)?.nsmRanges,
      );
    }
    expect(chart.find((row) => row.vdot === 50)?.nsmRanges.rep10min).toEqual({
      minSecPerKm: 265,
      maxSecPerKm: 271,
    });
  });
});

describe('computeTrackSplits', () => {
  it('computes 200m to 1600m splits for Threshold, Interval, and Repetition', () => {
    const report = computeVdotReportFromTime('5K', '20:00')!;
    const rows = computeTrackSplits(report.paces);

    expect(rows.map((r) => r.zone)).toEqual([
      'threshold',
      'interval',
      'repetition',
    ]);
    for (const row of rows) {
      expect(Object.keys(row.splits).map(Number)).toEqual([
        ...TRACK_SPLIT_DISTANCES,
      ]);
      expect(row.splits[400]).toBeCloseTo(row.splits[200] * 2, 5);
      expect(row.splits[1600]).toBeCloseTo(row.splits[800] * 2, 5);
    }
    // Repetition is faster than Interval, which is faster than Threshold
    expect(rows[2].splits[400]).toBeLessThan(rows[1].splits[400]);
    expect(rows[1].splits[400]).toBeLessThan(rows[0].splits[400]);
  });
});

describe('computeRaceSplits', () => {
  it('computes cumulative per-km splits for 5K', () => {
    const splits = computeRaceSplits(5000, 1200, 'km');
    expect(splits).toHaveLength(5);
    expect(splits[0]).toMatchObject({ label: '1 km', cumulativeSeconds: 240 });
    expect(splits[4]).toMatchObject({ label: '5 km', cumulativeSeconds: 1200 });
  });

  it('includes a final finish checkpoint for non-integer distances', () => {
    const splits = computeRaceSplits(5000, 1200, 'mile');
    expect(splits).toHaveLength(4);
    expect(splits[0].label).toBe('1 mi');
    expect(splits[2].label).toBe('3 mi');
    expect(splits[3].label).toBe('3.11 mi');
    expect(splits[3].cumulativeSeconds).toBe(1200);
  });
});

describe('encodeVdotQuery and decodeVdotQuery', () => {
  it('round-trips time, pace, vdot, and custom distance queries', () => {
    const timeQuery = encodeVdotQuery({
      mode: 'time',
      distance: '10K',
      customUnit: 'km',
      time: '41:30',
      pace: '4:09',
      vdot: '49.8',
      unit: 'km',
    });
    const decodedTime = decodeVdotQuery(new URLSearchParams(timeQuery));
    expect(decodedTime).toMatchObject({
      mode: 'time',
      distance: '10K',
      time: '41:30',
      unit: 'km',
    });

    const paceQuery = encodeVdotQuery({
      mode: 'pace',
      distance: 'custom',
      customDistance: '8',
      customUnit: 'km',
      time: '32:00',
      pace: '4:00',
      vdot: '51.0',
      unit: 'km',
    });
    const decodedPace = decodeVdotQuery(new URLSearchParams(paceQuery));
    expect(decodedPace).toMatchObject({
      mode: 'pace',
      distance: 'custom',
      customDistance: '8',
      customUnit: 'km',
      pace: '4:00',
      unit: 'km',
    });

    const vdotQuery = encodeVdotQuery({
      mode: 'vdot',
      distance: '5K',
      customUnit: 'km',
      time: '20:00',
      pace: '4:00',
      vdot: '55.5',
      unit: 'mile',
    });
    const decodedVdot = decodeVdotQuery(new URLSearchParams(vdotQuery));
    expect(decodedVdot).toMatchObject({
      mode: 'vdot',
      vdot: '55.5',
      unit: 'mile',
    });
  });

  it('returns null for empty or malformed query parameters', () => {
    expect(decodeVdotQuery(new URLSearchParams(''))).toBeNull();
    expect(decodeVdotQuery(new URLSearchParams('d=5K&t=invalid'))).toBeNull();
    expect(decodeVdotQuery(new URLSearchParams('d=5K&t=1:00'))).toBeNull();
    expect(decodeVdotQuery(new URLSearchParams('m=vdot&v=999'))).toBeNull();
    expect(
      decodeVdotQuery(new URLSearchParams('d=custom&cd=0.2&cu=km&t=1:00')),
    ).toBeNull();
  });
});

describe('buildVdotChart', () => {
  it('covers VDOT 30 to 85 with faster times as VDOT rises', () => {
    const rows = buildVdotChart();
    expect(rows).toHaveLength(56);
    expect(rows[0].vdot).toBe(30);
    expect(rows.at(-1)?.vdot).toBe(85);
    expect(rows[1].fiveK).toBeLessThan(rows[0].fiveK);
  });
});
