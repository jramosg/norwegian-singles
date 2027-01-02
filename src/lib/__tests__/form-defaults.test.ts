import { describe, expect, it } from 'vitest';
import { applyUnitToPlan, resolveInitialFormValues } from '../form-defaults';
import { createPlan } from '../plan-generator';
import { decodePlanInput, encodePlanInput } from '../plan-url';

describe('resolveInitialFormValues', () => {
  it('returns default values when initialValues is omitted', () => {
    expect(resolveInitialFormValues()).toEqual({
      raceDistance: '5K',
      raceTime: '',
      customDistanceRaw: '',
      customDistanceUnit: 'km',
      weeklyHoursRaw: '6',
      unit: 'km',
      targetRace: '',
      targetRaceDate: '',
      marathonDate: '',
    });
  });

  it('prefills race distance, race time, weekly hours, unit, and marathon date', () => {
    expect(
      resolveInitialFormValues({
        raceDistance: '10K',
        raceTime: '40:00',
        weeklyHours: 7,
        unit: 'mile',
        marathonDate: '2026-10-18',
      }),
    ).toEqual({
      raceDistance: '10K',
      raceTime: '40:00',
      customDistanceRaw: '',
      customDistanceUnit: 'km',
      weeklyHoursRaw: '7',
      unit: 'mile',
      targetRace: 'marathon',
      targetRaceDate: '2026-10-18',
      marathonDate: '2026-10-18',
    });
  });

  it('prefills explicit target race and target race date', () => {
    expect(
      resolveInitialFormValues({
        raceDistance: '5K',
        raceTime: '19:30',
        weeklyHours: 6,
        unit: 'km',
        targetRace: 'half',
        targetRaceDate: '2027-05-16',
      }),
    ).toMatchObject({
      targetRace: 'half',
      targetRaceDate: '2027-05-16',
      marathonDate: '',
    });
  });

  it('prefills custom distance and unit', () => {
    expect(
      resolveInitialFormValues({
        raceDistance: 'custom',
        raceTime: '52:30',
        customDistance: 12.5,
        customDistanceUnit: 'mile',
        weeklyHours: 8,
        unit: 'mile',
      }),
    ).toEqual({
      raceDistance: 'custom',
      raceTime: '52:30',
      customDistanceRaw: '12.5',
      customDistanceUnit: 'mile',
      weeklyHoursRaw: '8',
      unit: 'mile',
      targetRace: '',
      targetRaceDate: '',
      marathonDate: '',
    });
  });

  it('supports legacy time5K, time10K, and customDistanceKm inputs', () => {
    expect(
      resolveInitialFormValues({
        time5K: '19:45',
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toMatchObject({
      raceDistance: '5K',
      raceTime: '19:45',
    });

    expect(
      resolveInitialFormValues({
        time10K: '42:10',
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toMatchObject({
      raceDistance: '10K',
      raceTime: '42:10',
    });

    expect(
      resolveInitialFormValues({
        raceDistance: 'custom',
        raceTime: '35:00',
        customDistanceKm: 8.5,
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toMatchObject({
      customDistanceRaw: '8.5',
      customDistanceUnit: 'km',
    });
  });

  it('hydrates threshold mode inputs cleanly', () => {
    expect(
      resolveInitialFormValues({
        inputMode: 'threshold',
        thresholdPace: '4:15',
        thresholdPaceUnit: 'km',
        weeklyHours: 7,
        unit: 'km',
      }),
    ).toMatchObject({
      inputMode: 'threshold',
      thresholdPace: '4:15',
      thresholdPaceUnit: 'km',
      weeklyHoursRaw: '7',
      unit: 'km',
    });

    expect(
      resolveInitialFormValues({
        thresholdPace: '6:50',
        weeklyHours: 6,
        unit: 'mile',
      }),
    ).toMatchObject({
      inputMode: 'threshold',
      thresholdPace: '6:50',
      thresholdPaceUnit: 'mile',
      unit: 'mile',
    });
  });
});

describe('applyUnitToPlan', () => {
  it('updates plan.input.unit and preserves updated unit across URL encode/decode', () => {
    const plan = createPlan({
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
    });

    const updated = applyUnitToPlan(plan, 'mile');
    expect(updated.input.unit).toBe('mile');
    expect(plan.input.unit).toBe('km');

    const qs = encodePlanInput(updated.input);
    expect(qs).toContain('u=mile');

    const decoded = decodePlanInput(new URLSearchParams(qs));
    expect(decoded?.unit).toBe('mile');

    const nextLevelQs = encodePlanInput({
      ...updated.input,
      weeklyHours: 6.5,
    });
    expect(nextLevelQs).toContain('u=mile');
    expect(nextLevelQs).toContain('h=6.5');
  });

  it('returns the same plan reference when unit is unchanged', () => {
    const plan = createPlan({
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
    });
    expect(applyUnitToPlan(plan, 'km')).toBe(plan);
  });
});
