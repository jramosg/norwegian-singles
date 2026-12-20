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
      targetRace: 'marathon',
      targetRaceDate: '2027-04-18',
      marathonDate: '2027-04-18',
    };

    const decoded = decodePlanInput(
      new URLSearchParams(encodePlanInput(input)),
    );

    expect(decoded).toEqual(input);
  });

  it('round-trips targetRace (tr) and targetRaceDate (td) for 5K, 10K, and Half Marathon', () => {
    for (const targetRace of ['5k', '10k', 'half'] as const) {
      const input: UserInput = {
        raceDistance: '5K',
        raceTime: '20:00',
        weeklyHours: 4.5,
        unit: 'km',
        targetRace,
        targetRaceDate: '2026-05-17',
      };

      const encoded = encodePlanInput(input);
      expect(encoded).toContain(`tr=${targetRace}`);
      expect(encoded).toContain('td=2026-05-17');

      const decoded = decodePlanInput(new URLSearchParams(encoded));
      expect(decoded).toEqual(input);
    }
  });

  it('decodes legacy ?m=YYYY-MM-DD links as marathon targetRace plus targetRaceDate and marathonDate', () => {
    const decoded = decodePlanInput(
      new URLSearchParams('d=21K&rt=1%3A30%3A00&h=6&u=km&m=2027-04-18'),
    );

    expect(decoded).toMatchObject({
      raceDistance: '21K',
      raceTime: '1:30:00',
      weeklyHours: 6,
      unit: 'km',
      targetRace: 'marathon',
      targetRaceDate: '2027-04-18',
      marathonDate: '2027-04-18',
    });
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

  it('drops malformed or impossible ?td= target race dates', () => {
    for (const badDate of [
      'foo',
      '2026-02-30',
      '2026-13-01',
      '2026-10-18T00:00:00Z',
      '2026-1-5',
    ]) {
      const decoded = decodePlanInput(
        new URLSearchParams(`d=5K&rt=20%3A00&h=6&u=km&tr=5k&td=${badDate}`),
      );
      expect(decoded).not.toBeNull();
      expect(decoded?.targetRace).toBe('5k');
      expect(decoded?.targetRaceDate).toBeUndefined();
    }
  });
});
