import { expect, it } from 'vitest';
import {
  builderFitness,
  readFitness,
  defaultFitness,
} from '../builder-fitness';
import { referencePaces } from '../pace-percent';
import { encodeVdotQuery } from '../vdot-report';

it('opens a calculator result in the builder and keeps the entered race pace', () => {
  const state = readFitness('?d=10K&t=42%3A00&u=km', null);
  const { report, input, paces, equivalents } = builderFitness(state)!;
  expect(report.vdot).toBe(49.1);
  expect(equivalents.pace).toBe('4:12');
  const refs = referencePaces(paces, input, report.vdot);
  expect(refs['10K']).toBe(252);
  expect(refs.LT).toBe(report.paces.threshold);
  expect(
    builderFitness({ ...state, ...equivalents, mode: 'pace' })?.report.vdot,
  ).toBe(report.vdot);
});
it('uses a direct score without inventing a race result', () => {
  const result = builderFitness({ ...defaultFitness, vdot: '52,4' })!;
  expect(result.report.vdot).toBe(52.4);
  expect(result.input.raceTime).toBeUndefined();
  expect(builderFitness({ ...defaultFitness, vdot: '101' })).toBeNull();
});
it('keeps old preferences and restores custom distances in miles', () => {
  const old = readFitness(
    '',
    JSON.stringify({ raceTime: '23:15', unit: 'mile' }),
  );
  expect(builderFitness(old)?.paces.fiveKSeconds).toBe(1395);
  const query = '?m=pace&d=custom&cd=8&cu=mile&p=7:00&u=mile';
  const state = readFitness(query, null);
  const restored = readFitness('', JSON.stringify(encodeVdotQuery(state)));
  expect(builderFitness(restored)?.input).toMatchObject({
    raceDistance: 'custom',
    customDistance: 8,
    customDistanceUnit: 'mile',
    raceTime: '56:00',
  });
});

it('uses the saved plan before builder preferences but honors an explicit calculator result', () => {
  const plan = {
    unit: 'mile' as const,
    weeklyHours: 6,
    raceDistance: '10K' as const,
    raceTime: '42:00',
  };
  const stored = JSON.stringify('m=vdot&v=35&u=km');
  const initial = readFitness('', stored, plan);
  expect(initial).toMatchObject({
    mode: 'time',
    unit: 'mile',
    distance: '10K',
    time: '42:00',
  });
  expect(builderFitness(initial)?.report.vdot).toBe(49.1);
  expect(readFitness('?v=53', stored, plan).vdot).toBe('53');
  expect(readFitness('', stored).vdot).toBe('35');
});
it('respects the original threshold unit when the display unit changes', () => {
  const state = readFitness('', null, {
    unit: 'km',
    weeklyHours: 6,
    inputMode: 'threshold',
    thresholdPace: '6:30',
    thresholdPaceUnit: 'mile',
  });
  expect(state.mode).toBe('vdot');
  expect(builderFitness(state)?.report.paces.threshold).toBeCloseTo(
    390 / 1.609344,
    0,
  );
});
it('restores legacy and custom race inputs and skips invalid plans', () => {
  const input = { unit: 'km' as const, weeklyHours: 6 };
  expect(readFitness('', null, { ...input, time10K: '45:00' })).toMatchObject({
    distance: '10K',
    time: '45:00',
  });
  expect(
    readFitness('', null, {
      ...input,
      raceDistance: 'custom',
      customDistance: 8,
      customDistanceUnit: 'mile',
      raceTime: '56:00',
    }),
  ).toMatchObject({
    distance: 'custom',
    customDistance: '8',
    customUnit: 'mile',
  });
  expect(readFitness('', null, { ...input, time5K: 'bad' })).toBe(
    defaultFitness,
  );
});
