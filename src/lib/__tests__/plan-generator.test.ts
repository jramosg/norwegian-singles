import { describe, it, expect } from 'vitest';
import {
  createPlan,
  PlanValidationError,
  resolve5KSeconds,
} from '../plan-generator';
import type { UserInput } from '../../types';

describe('createPlan', () => {
  it('creates a plan from 5K time', () => {
    const input: UserInput = { time5K: '20:00', weeklyHours: 6, unit: 'km' };
    const plan = createPlan(input);
    expect(plan.paces.fiveKSeconds).toBe(1200);
    expect(plan.paces.rep3min).toBe(254); // 4:14 from table
    expect(plan.paces.rep6min).toBe(260); // 4:20
    expect(plan.paces.rep10min).toBe(269); // 4:29
  });

  it('creates a plan from 10K time by estimating 5K', () => {
    const input: UserInput = { time10K: '40:00', weeklyHours: 5.5, unit: 'km' };
    const plan = createPlan(input);
    // 40:00 10K → ~18:29 5K (2400 * 0.462 = 1108.8 ≈ 1109s)
    expect(plan.paces.fiveKSeconds).toBeGreaterThan(0);
    expect(plan.paces.rep3min).toBeGreaterThan(0);
  });

  it('creates a plan from a half marathon race result', () => {
    const input: UserInput = {
      raceDistance: '21K',
      raceTime: '1:30:00',
      weeklyHours: 6,
      unit: 'km',
    };
    const plan = createPlan(input);
    expect(plan.paces.fiveKSeconds).toBeGreaterThan(0);
    expect(plan.paces.rep3min).toBeGreaterThan(0);
  });

  it('creates a plan from a marathon race result', () => {
    const input: UserInput = {
      raceDistance: '42K',
      raceTime: '3:15:00',
      weeklyHours: 6,
      unit: 'km',
    };
    const plan = createPlan(input);
    expect(plan.paces.fiveKSeconds).toBeGreaterThan(0);
    expect(plan.paces.easy).toBeGreaterThan(plan.paces.rep10min);
  });

  it('creates a plan from a custom race result', () => {
    const input: UserInput = {
      raceDistance: 'custom',
      raceTime: '1:00:00',
      customDistanceKm: 15,
      weeklyHours: 6,
      unit: 'km',
    };
    const plan = createPlan(input);
    expect(plan.paces.fiveKSeconds).toBeGreaterThan(0);
  });

  it('creates a plan from VDOT-style short race distances', () => {
    const input: UserInput = {
      raceDistance: '1MI',
      raceTime: '6:00',
      weeklyHours: 6,
      unit: 'km',
    };

    const plan = createPlan(input);
    expect(plan.paces.fiveKSeconds).toBeGreaterThan(0);
    expect(plan.paces.rep3min).toBeGreaterThan(0);
  });

  it('matches built-in mile distances with custom miles', () => {
    const builtIn: UserInput = {
      raceDistance: '1MI',
      raceTime: '6:00',
      weeklyHours: 6,
      unit: 'km',
    };
    const custom: UserInput = {
      raceDistance: 'custom',
      raceTime: '6:00',
      customDistance: 1,
      customDistanceUnit: 'mile',
      weeklyHours: 6,
      unit: 'km',
    };

    expect(createPlan(custom).paces.fiveKSeconds).toBe(
      createPlan(builtIn).paces.fiveKSeconds,
    );
  });

  it('prefers 5K over 10K when both provided', () => {
    const inputWith5K: UserInput = {
      time5K: '20:00',
      time10K: '42:00',
      weeklyHours: 6,
      unit: 'km',
    };
    const inputOnly5K: UserInput = {
      time5K: '20:00',
      weeklyHours: 6,
      unit: 'km',
    };
    expect(createPlan(inputWith5K).paces.fiveKSeconds).toBe(
      createPlan(inputOnly5K).paces.fiveKSeconds,
    );
  });

  it('stores input and timestamps in returned plan', () => {
    const input: UserInput = { time5K: '25:00', weeklyHours: 7, unit: 'mile' };
    const plan = createPlan(input);
    expect(plan.input).toEqual(input);
    expect(plan.createdAt).toBeTruthy();
    expect(plan.updatedAt).toBeTruthy();
  });

  it('throws when no time is provided', () => {
    const input: UserInput = { weeklyHours: 6, unit: 'km' };
    expect(() => createPlan(input)).toThrow();
  });

  it('throws on invalid time format', () => {
    const input: UserInput = { time5K: 'abc', weeklyHours: 6, unit: 'km' };
    expect(() => createPlan(input)).toThrow();
  });

  it('throws on invalid custom distance', () => {
    const input: UserInput = {
      raceDistance: 'custom',
      raceTime: '1:00:00',
      customDistanceKm: 0,
      weeklyHours: 6,
      unit: 'km',
    };
    expect(() => createPlan(input)).toThrow();
  });

  it('throws when custom distance is under 800 meters', () => {
    const input: UserInput = {
      raceDistance: 'custom',
      raceTime: '2:00',
      customDistance: 0.4,
      customDistanceUnit: 'km',
      weeklyHours: 6,
      unit: 'km',
    };
    expect(() => createPlan(input)).toThrow();
  });

  it('creates a valid plan for a 1:05:00 10K without time corruption', () => {
    const input: UserInput = {
      raceDistance: '10K',
      raceTime: '1:05:00',
      weeklyHours: 6,
      unit: 'km',
    };
    const plan = createPlan(input);
    // 1:05:00 10K ≈ 31:15 5K -> ~6:28/km (388 s/km) 3-min rep pace
    expect(plan.paces.fiveKSeconds).toBeGreaterThan(1800);
    expect(plan.paces.fiveKSeconds).toBeLessThan(1950);
    expect(plan.paces.rep3min).toBeGreaterThanOrEqual(380);
    expect(plan.paces.rep3min).toBeLessThanOrEqual(395);
    expect(plan.paces.easy).toBeGreaterThan(plan.paces.rep10min);
  });

  it('creates a valid plan for a 1:20:00 15K', () => {
    const input: UserInput = {
      raceDistance: '15K',
      raceTime: '1:20:00',
      weeklyHours: 6,
      unit: 'km',
    };
    const plan = createPlan(input);
    expect(plan.paces.fiveKSeconds).toBeGreaterThan(1400);
    expect(plan.paces.fiveKSeconds).toBeLessThan(1650);
    expect(plan.paces.rep3min).toBeGreaterThan(0);
    expect(plan.paces.easy).toBeGreaterThan(plan.paces.rep10min);
  });

  it('creates a valid plan for a custom over-60-minute distance', () => {
    const input: UserInput = {
      raceDistance: 'custom',
      raceTime: '1:15:00',
      customDistance: 12,
      customDistanceUnit: 'km',
      weeklyHours: 6,
      unit: 'km',
    };
    const plan = createPlan(input);
    expect(plan.paces.fiveKSeconds).toBeGreaterThan(1600);
    expect(plan.paces.rep3min).toBeGreaterThan(0);
    expect(plan.paces.easy).toBeGreaterThan(plan.paces.rep10min);
  });

  it('rejects physiologically impossible fast or slow race times', () => {
    expect(() =>
      createPlan({
        raceDistance: '10K',
        raceTime: '1:00',
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toThrow();

    expect(() =>
      createPlan({
        raceDistance: '5K',
        raceTime: '5:00',
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toThrow();

    expect(() =>
      createPlan({
        raceDistance: '5K',
        raceTime: '3:00:00',
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toThrow();

    expect(() =>
      createPlan({
        raceDistance: 'custom',
        raceTime: '1:00',
        customDistance: 10,
        customDistanceUnit: 'km',
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toThrow();

    expect(() =>
      createPlan({
        time10K: '1:00',
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toThrow();
  });
});

describe('resolve5KSeconds validation and error codes', () => {
  const expectErrorCode = (input: UserInput, code: string) => {
    try {
      resolve5KSeconds(input);
      expect.unreachable(`Expected PlanValidationError(${code})`);
    } catch (err) {
      expect(err).toBeInstanceOf(PlanValidationError);
      expect((err as PlanValidationError).code).toBe(code);
    }
  };

  it('rejects unrealistically fast 5K (0:30) with RACE_PACE_OUT_OF_RANGE', () => {
    expectErrorCode(
      { raceDistance: '5K', raceTime: '0:30', weeklyHours: 6, unit: 'km' },
      'RACE_PACE_OUT_OF_RANGE',
    );
  });

  it('rejects unrealistically fast Marathon (20:00) with RACE_PACE_OUT_OF_RANGE', () => {
    expectErrorCode(
      { raceDistance: '42K', raceTime: '20:00', weeklyHours: 6, unit: 'km' },
      'RACE_PACE_OUT_OF_RANGE',
    );
  });

  it('rejects unrealistically slow 5K (3:00:00) with RACE_PACE_OUT_OF_RANGE', () => {
    expectErrorCode(
      { raceDistance: '5K', raceTime: '3:00:00', weeklyHours: 6, unit: 'km' },
      'RACE_PACE_OUT_OF_RANGE',
    );
  });

  it('rejects legacy time5K/time10K outside speed bounds with RACE_PACE_OUT_OF_RANGE', () => {
    expectErrorCode(
      { time5K: '0:30', weeklyHours: 6, unit: 'km' },
      'RACE_PACE_OUT_OF_RANGE',
    );
    expectErrorCode(
      { time10K: '10:00', weeklyHours: 6, unit: 'km' },
      'RACE_PACE_OUT_OF_RANGE',
    );
  });

  it('throws typed codes for missing time, invalid time, and invalid custom distance', () => {
    expectErrorCode({ weeklyHours: 6, unit: 'km' }, 'MISSING_RACE_TIME');
    expectErrorCode(
      { raceDistance: '5K', raceTime: 'abc', weeklyHours: 6, unit: 'km' },
      'INVALID_RACE_TIME',
    );
    expectErrorCode(
      {
        raceDistance: 'custom',
        raceTime: '15:00',
        customDistance: 0.3,
        customDistanceUnit: 'km',
        weeklyHours: 6,
        unit: 'km',
      },
      'INVALID_RACE_DISTANCE',
    );
  });
});
