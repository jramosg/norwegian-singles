import { describe, it, expect } from 'vitest';
import { parseBlocks } from '../workout-shorthand';
import { workoutVolume } from '../custom-workouts';
const paces = {
  fiveKSeconds: 1200,
  easy: 360,
  rep3min: 250,
  rep6min: 260,
  rep10min: 270,
  marathonPace: 280,
};
describe('running shorthand', () => {
  it('distinguishes seconds from metres and adds only explicit set breaks', () => {
    const blocks = parseBlocks('2x15x45-15 + 4×1200-800', paces, 'km')!;
    expect(blocks[0]).toMatchObject({ sets: 2, reps: 15, gap: { amount: 0 } });
    expect(blocks[1].steps.map((s) => s.measure)).toEqual(['m', 'm']);
    expect(
      workoutVolume({ name: 'Test', blocks, warmup: 0, cooldown: 0 }, paces)
        .totalMinutes,
    ).toBeCloseTo(30 + 4 * (1.2 * 4 + 0.8 * 6));
  });
  it('supports independent pace targets, explicit units and set recovery', () => {
    const [b] = parseBlocks('2x15x45s@6:00/15s@9:00;2min', paces, 'mile')!;
    expect(b.steps[0].pace).toBeCloseTo(360 / 1.60934);
    expect(b.steps[1].pace).toBeCloseTo(540 / 1.60934);
    expect(b.gap).toMatchObject({ amount: 2, measure: 'min' });
  });
  it('parses a pace progression and HR recovery without guessing absolute heart rates', () => {
    const [block] = parseBlocks('4x1200m@4:10>3:40-800m@Z2', paces, 'km')!;
    expect(block.steps[0]).toMatchObject({ pace: 250, endPace: 220 });
    expect(block.steps[1]).toMatchObject({ hrZone: 2, pace: paces.easy });
    expect(parseBlocks('4x1200@4:10>bad-800@Z2', paces, 'km')).toBeNull();
  });
  it.each([
    '4x1200-',
    '4x1200@4:78',
    '2x15x45-15 + bad',
    '0x15',
    '1000x1000x1s',
  ])('rejects %s as a whole', (text) =>
    expect(parseBlocks(text, paces, 'km')).toBeNull(),
  );
});
