import { describe, expect, it } from 'vitest';
import {
  adaptWorkout,
  percentPace,
  reversePace,
  referencePaces,
} from '../pace-percent';
import { parseBlocks } from '../workout-shorthand';
import {
  buildCustomWorkout,
  generateIntervalsIcuWorkout,
} from '../workout-export';
import { KM_PER_MILE } from '../paces';
import { createPlan } from '../plan-generator';
import { getWorkoutExportCopy } from '../../i18n/island-copy';
const { paces } = createPlan({
  raceDistance: '5K',
  raceTime: '20:00',
  unit: 'km',
  weeklyHours: 6,
});
describe('percentage of pace', () => {
  it('changes pace symmetrically and reverses the original factor', () => {
    expect([80, 90, 95, 105, 120].map((p) => percentPace(300, p))).toEqual([
      360, 330, 315, 285, 240,
    ]);
    expect(reversePace(324, 90)).toBeCloseTo(294.545);
    expect(reversePace(percentPace(300, 80), 80)).toBe(300);
  });
  it('keeps entered race and threshold references in their original units', () => {
    expect(
      referencePaces(paces, {
        unit: 'km',
        weeklyHours: 6,
        thresholdPace: '5:00',
        thresholdPaceUnit: 'mile',
      }).LT,
    ).toBeCloseTo(300 / KM_PER_MILE);
    expect(
      referencePaces(paces, {
        unit: 'mile',
        weeklyHours: 6,
        raceTime: '42:00',
        raceDistance: '10K',
      })['10K'],
    ).toBe(252);
  });
  it('uses the new plan for the library and preserves scheduled copies', () => {
    const w = {
      name: 'Track',
      warmup: 0,
      cooldown: 0,
      blocks: parseBlocks('4x1.25mi@95%5K', paces, 'mile')!,
    };
    const updated = adaptWorkout(w, {
      ...referencePaces(paces),
      '5K': 300 / KM_PER_MILE,
    });
    expect(w.blocks[0].steps[0].pace).toBe(252);
    const workout = buildCustomWorkout(
      updated,
      paces,
      'mile',
      getWorkoutExportCopy('en'),
    );
    expect(workout.totalDurationMin).toBeCloseTo(26.25);
    expect(generateIntervalsIcuWorkout(workout, 'mile')).toContain(
      '1.25mi 5:15/mi',
    );
  });
  it('uses an exact custom race result and preserves manual targets on reuse', () => {
    const values = referencePaces(paces, {
      unit: 'km',
      weeklyHours: 6,
      raceDistance: 'custom',
      customDistance: 0.8,
      raceTime: '2:08',
    });
    expect(values['800M']).toBe(160);
    const blocks = parseBlocks('6x600m@80%800M-1min', paces, 'km', values)!;
    const step = blocks[0].steps[0];
    expect(step.pace).toBe(192);
    step.relative!.manual = reversePace(180, 80);
    const copy = adaptWorkout(
      { name: 'Track', warmup: 0, cooldown: 0, blocks },
      referencePaces(paces),
    );
    expect(copy.blocks[0].steps[0].pace).toBe(180);
  });
  it('accepts fractional percentages and rejects invalid targets', () => {
    expect(
      parseBlocks('8x3min@91.5%LT-45s', paces, 'km')![0].steps[0].relative
        ?.percent,
    ).toBe(91.5);
    expect(parseBlocks('4x1km@200%10K', paces, 'km')).toBeNull();
  });
});
