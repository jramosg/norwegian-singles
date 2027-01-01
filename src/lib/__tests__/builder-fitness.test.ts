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
