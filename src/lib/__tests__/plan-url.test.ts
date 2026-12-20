import { describe, expect, it } from 'vitest';
import { decodePlanInput, encodePlanInput } from '../plan-url';
import type { UserInput } from '../../types';

describe('plan-url', () => {
  it('round-trips a primary race result', () => {
    const input: UserInput = {
      raceDistance: '21K',
      raceTime: '1:30:00',
      weeklyHours: 6,
      unit: 'km',
      marathonDate: '2027-04-18',
    };

    const decoded = decodePlanInput(
      new URLSearchParams(encodePlanInput(input)),
    );

    expect(decoded).toEqual(input);
  });

  it('round-trips a custom distance result', () => {
    const input: UserInput = {
      raceDistance: 'custom',
      raceTime: '1:00:00',
      customDistance: 10,
      customDistanceUnit: 'mile',
      weeklyHours: 6.5,
      unit: 'mile',
    };

    const decoded = decodePlanInput(
      new URLSearchParams(encodePlanInput(input)),
    );

    expect(decoded).toEqual(input);
  });

  it('round-trips short VDOT-style race distances', () => {
    const input: UserInput = {
      raceDistance: '2MI',
      raceTime: '12:00',
      weeklyHours: 5,
      unit: 'km',
    };

    const decoded = decodePlanInput(
      new URLSearchParams(encodePlanInput(input)),
    );

    expect(decoded).toEqual(input);
  });

  it('keeps decoding legacy custom-kilometer links', () => {
    const decoded = decodePlanInput(
      new URLSearchParams('d=custom&rt=1%3A00%3A00&cd=15&h=6.5&u=km'),
    );

    expect(decoded).toMatchObject({
      raceDistance: 'custom',
      customDistance: 15,
      customDistanceKm: 15,
      customDistanceUnit: 'km',
    });
  });

  it('keeps decoding legacy 5K links', () => {
    const decoded = decodePlanInput(new URLSearchParams('t5=20%3A00&h=6&u=km'));

    expect(decoded).toMatchObject({
      time5K: '20:00',
      weeklyHours: 6,
      unit: 'km',
    });
  });

  it('round-trips environmental parameters with dew point and altitude', () => {
    const input: UserInput = {
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
      temp: 28,
      dew: 21,
      alt: 1800,
    };

    const encoded = encodePlanInput(input);
    expect(encoded).toContain('temp=28');
    expect(encoded).toContain('dew=21');
    expect(encoded).toContain('alt=1800');

    const decoded = decodePlanInput(new URLSearchParams(encoded));
    expect(decoded).toEqual(input);
  });

  it('round-trips environmental parameters with humidity mode', () => {
    const input: UserInput = {
      raceDistance: '10K',
      raceTime: '42:00',
      weeklyHours: 6,
      unit: 'mile',
      temp: 30,
      hum: 75,
    };

    const encoded = encodePlanInput(input);
    expect(encoded).toContain('temp=30');
    expect(encoded).toContain('hum=75');
    expect(encoded).not.toContain('alt=');

    const decoded = decodePlanInput(new URLSearchParams(encoded));
    expect(decoded).toEqual(input);
  });

  it('omits environmental parameters for sea-level plans', () => {
    const encoded = encodePlanInput({
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
    });

    expect(encoded).toBe('d=5K&rt=20%3A00&h=6&u=km');
  });

  it('drops malformed or impossible ?m= marathon dates', () => {
    for (const badDate of [
      'foo',
      '2026-02-30',
      '2026-13-01',
      '2026-10-18T00:00:00Z',
      '2026-1-5',
    ]) {
      const decoded = decodePlanInput(
        new URLSearchParams(`d=5K&rt=20%3A00&h=6&u=km&m=${badDate}`),
      );
      expect(decoded).not.toBeNull();
      expect(decoded?.marathonDate).toBeUndefined();
    }
  });

  it('keeps valid ?m= marathon dates including leap days', () => {
    const decoded = decodePlanInput(
      new URLSearchParams('d=5K&rt=20%3A00&h=6&u=km&m=2028-02-29'),
    );
    expect(decoded?.marathonDate).toBe('2028-02-29');
  });
});
