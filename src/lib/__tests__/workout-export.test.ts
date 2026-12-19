import { describe, expect, it } from 'vitest';
import { createPlan } from '../plan-generator';
import { getPlanByHours } from '../training-plans';
import { formatPace } from '../paces';
import {
  generateIntervalsIcuWorkout,
  generateZwoWorkout,
  getWeeklyWatchWorkouts,
} from '../workout-export';

describe('workout-export (.zwo and Intervals.icu)', () => {
  const plan = createPlan({ time5K: '20:00', weeklyHours: 6, unit: 'km' });
  const weekly = getPlanByHours(6);

  it('extracts rep10min, rep6min, rep3min, and easy workouts from a weekly plan', () => {
    const workouts = getWeeklyWatchWorkouts(weekly, plan.paces, 'km');
    expect(workouts.map((w) => w.id)).toEqual([
      'rep10min',
      'rep6min',
      'rep3min',
      'easy',
    ]);
    for (const workout of workouts) {
      expect(workout.filename).toMatch(/\.zwo$/);
      expect(workout.targetPaceLabel).toContain('min/km');
    }
  });

  it('generates valid Zwift Run .zwo XML for sub-threshold and easy sessions in km', () => {
    const workouts = getWeeklyWatchWorkouts(weekly, plan.paces, 'km');

    for (const workout of workouts) {
      const xml = generateZwoWorkout(workout.session, plan.paces, 'km');
      expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(xml).toContain('<workout_file>');
      expect(xml).toContain('<sportType>run</sportType>');
      expect(xml).toContain('</workout_file>');

      if (workout.session.kind === 'subT') {
        expect(xml).toContain('<Warmup ');
        expect(xml).toContain(
          `<IntervalsT Repeat="${workout.session.reps}" OnDuration="${workout.session.repDurationMin * 60}" OffDuration="${workout.session.recoverySeconds}"`,
        );
        expect(xml).toContain('<Cooldown ');
        expect(xml).toContain(
          `${formatPace(plan.paces[workout.session.paceColumn], 'km')} min/km`,
        );
      } else {
        expect(xml).toContain(
          `<SteadyState Duration="${workout.session.durationMin * 60}"`,
        );
        expect(xml).toContain(`${formatPace(plan.paces.easy, 'km')} min/km`);
      }
    }
  });

  it('generates valid Zwift Run .zwo XML with min/mi pace descriptions for mile unit', () => {
    const workouts = getWeeklyWatchWorkouts(weekly, plan.paces, 'mile');
    const rep6 = workouts.find((w) => w.id === 'rep6min')!;
    const xml = generateZwoWorkout(rep6.session, plan.paces, 'mile');

    expect(xml).toContain(`${formatPace(plan.paces.rep6min, 'mile')} min/mi`);
    expect(xml).toContain(`${formatPace(plan.paces.easy, 'mile')} min/mi`);
    expect(xml).not.toContain('min/km');
  });

  it('generates Intervals.icu workout syntax with exact paces in km and mile units', () => {
    const workoutsKm = getWeeklyWatchWorkouts(weekly, plan.paces, 'km');
    for (const workout of workoutsKm) {
      const textKm = generateIntervalsIcuWorkout(
        workout.session,
        plan.paces,
        'km',
      );
      const textMi = generateIntervalsIcuWorkout(
        workout.session,
        plan.paces,
        'mile',
      );

      if (workout.session.kind === 'subT') {
        expect(textKm).toContain('Warmup');
        expect(textKm).toContain(`Main Set ${workout.session.reps}x`);
        expect(textKm).toContain(
          `- ${workout.session.repDurationMin}m ${formatPace(plan.paces[workout.session.paceColumn], 'km')}/km Pace`,
        );
        expect(textKm).toContain(`- ${workout.session.recoverySeconds}s`);
        expect(textKm).toContain('Cooldown');

        expect(textMi).toContain(
          `- ${workout.session.repDurationMin}m ${formatPace(plan.paces[workout.session.paceColumn], 'mile')}/mi Pace`,
        );
        expect(textMi).not.toContain('/km');
      } else {
        expect(textKm).toContain('Easy Run');
        expect(textKm).toContain(
          `- ${workout.session.durationMin}m ${formatPace(plan.paces.easy, 'km')}/km Pace`,
        );
        expect(textMi).toContain(
          `- ${workout.session.durationMin}m ${formatPace(plan.paces.easy, 'mile')}/mi Pace`,
        );
      }
    }
  });
});
