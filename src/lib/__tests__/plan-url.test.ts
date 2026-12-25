import { describe, expect, it } from 'vitest';
import {
  decodePlanInput,
  encodePlanInput,
  normalizePlanInputForForm,
} from '../plan-url';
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
    expect(decoded?.runDays).toBeUndefined();
    expect(decoded?.longRunDay).toBeUndefined();
    expect(decoded?.weekStart).toBeUndefined();
    expect(decoded?.dayOrder).toBeUndefined();
  });

  it('round-trips schedule customization parameters (runDays, longRunDay, weekStart, dayOrder)', () => {
    const input: UserInput = {
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
      runDays: 5,
      longRunDay: 'saturday',
      weekStart: 'sunday',
      dayOrder: [0, 1, 3, 2, 4, 5, 6],
    };

    const encoded = encodePlanInput(input);
    expect(encoded).toContain('rd=5');
    expect(encoded).toContain('lr=sat');
    expect(encoded).toContain('ws=sun');
    expect(encoded).toContain('o=0132456');

    const decoded = decodePlanInput(new URLSearchParams(encoded));
    expect(decoded).toEqual(input);
  });

  it('omits default schedule params and ignores invalid schedule params gracefully', () => {
    const defaultEncoded = encodePlanInput({
      time5K: '20:00',
      weeklyHours: 6,
      unit: 'km',
      longRunDay: 'sunday',
      weekStart: 'monday',
      dayOrder: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(defaultEncoded).not.toContain('lr=');
    expect(defaultEncoded).not.toContain('ws=');
    expect(defaultEncoded).not.toContain('o=');

    const decodedInvalid = decodePlanInput(
      new URLSearchParams('t5=20%3A00&h=6&u=km&rd=9&lr=fri&ws=tue&o=0123455'),
    );
    expect(decodedInvalid?.runDays).toBeUndefined();
    expect(decodedInvalid?.longRunDay).toBeUndefined();
    expect(decodedInvalid?.weekStart).toBeUndefined();
    expect(decodedInvalid?.dayOrder).toBeUndefined();
  });

  it('supports comma-separated dayOrder query parameter', () => {
    const decoded = decodePlanInput(
      new URLSearchParams('t5=20%3A00&h=6&u=km&o=1,0,2,3,4,5,6'),
    );
    expect(decoded?.dayOrder).toEqual([1, 0, 2, 3, 4, 5, 6]);
  });

  it('re-encodes unit toggles cleanly while preserving all other inputs', () => {
    const original: UserInput = {
      raceDistance: '10K',
      raceTime: '41:30',
      weeklyHours: 7,
      unit: 'km',
      marathonDate: '2027-10-10',
    };

    const toggledToMile = encodePlanInput({ ...original, unit: 'mile' });
    expect(new URLSearchParams(toggledToMile).get('u')).toBe('mile');
    expect(decodePlanInput(new URLSearchParams(toggledToMile))).toEqual({
      ...original,
      unit: 'mile',
    });

    const toggledBackToKm = encodePlanInput({ ...original, unit: 'km' });
    expect(new URLSearchParams(toggledBackToKm).get('u')).toBe('km');
    expect(decodePlanInput(new URLSearchParams(toggledBackToKm))).toEqual(
      original,
    );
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

  it('round-trips subTMode distance via st=dist and omits default time mode', () => {
    const distInput: UserInput = {
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
      subTMode: 'distance',
    };
    const encoded = encodePlanInput(distInput);
    expect(encoded).toContain('st=dist');
    expect(decodePlanInput(new URLSearchParams(encoded))).toEqual(distInput);

    const timeEncoded = encodePlanInput({ ...distInput, subTMode: 'time' });
    expect(timeEncoded).not.toContain('st=');

    const invalidDecoded = decodePlanInput(
      new URLSearchParams('d=5K&rt=20%3A00&h=6&u=km&st=unknown'),
    );
    expect(invalidDecoded?.subTMode).toBeUndefined();
  });

  it('round-trips threshold pace inputs (tp and tpu) without race params', () => {
    const input: UserInput = {
      inputMode: 'threshold',
      thresholdPace: '4:15',
      thresholdPaceUnit: 'km',
      weeklyHours: 6.5,
      unit: 'km',
    };
    const encoded = encodePlanInput(input);
    expect(encoded).toContain('tp=4%3A15');
    expect(encoded).toContain('tpu=km');
    expect(encoded).not.toContain('rt=');
    expect(encoded).not.toContain('d=');

    const decoded = decodePlanInput(new URLSearchParams(encoded));
    expect(decoded).toEqual(input);
  });

  it('decodes threshold pace URLs with mile unit and when optional tpu is omitted', () => {
    const miInput: UserInput = {
      inputMode: 'threshold',
      thresholdPace: '6:50',
      thresholdPaceUnit: 'mile',
      weeklyHours: 7,
      unit: 'mile',
    };
    expect(
      decodePlanInput(new URLSearchParams(encodePlanInput(miInput))),
    ).toEqual(miInput);

    const noTpu = decodePlanInput(new URLSearchParams('tp=4%3A15&h=6&u=km'));
    expect(noTpu).toMatchObject({
      inputMode: 'threshold',
      thresholdPace: '4:15',
      weeklyHours: 6,
      unit: 'km',
    });
    expect(noTpu?.thresholdPaceUnit).toBeUndefined();
  });

  describe('normalizePlanInputForForm', () => {
    it('normalizes a standard race input', () => {
      const normalized = normalizePlanInputForForm({
        raceDistance: '21K',
        raceTime: '1:28:30',
        weeklyHours: 7.5,
        unit: 'mile',
        marathonDate: '2027-04-18',
      });

      expect(normalized).toEqual({
        raceDistance: '21K',
        raceTime: '1:28:30',
        customDistanceRaw: '',
        customDistanceUnit: 'km',
        weeklyHoursRaw: '7.5',
        unit: 'mile',
        marathonDate: '2027-04-18',
      });
    });

    it('normalizes custom distance inputs including legacy customDistanceKm', () => {
      expect(
        normalizePlanInputForForm({
          raceDistance: 'custom',
          raceTime: '1:02:00',
          customDistance: 10,
          customDistanceUnit: 'mile',
          weeklyHours: 6.5,
          unit: 'mile',
        }),
      ).toEqual({
        raceDistance: 'custom',
        raceTime: '1:02:00',
        customDistanceRaw: '10',
        customDistanceUnit: 'mile',
        weeklyHoursRaw: '6.5',
        unit: 'mile',
        marathonDate: '',
      });

      expect(
        normalizePlanInputForForm({
          raceDistance: 'custom',
          raceTime: '58:00',
          customDistanceKm: 12,
          weeklyHours: 6,
          unit: 'km',
        }),
      ).toEqual({
        raceDistance: 'custom',
        raceTime: '58:00',
        customDistanceRaw: '12',
        customDistanceUnit: 'km',
        weeklyHoursRaw: '6',
        unit: 'km',
        marathonDate: '',
      });
    });

    it('normalizes legacy t5 and t10 URL inputs', () => {
      const legacy5k = decodePlanInput(
        new URLSearchParams('t5=19%3A45&h=6.5&u=km'),
      );
      expect(legacy5k).not.toBeNull();
      expect(normalizePlanInputForForm(legacy5k!)).toEqual({
        raceDistance: '5K',
        raceTime: '19:45',
        customDistanceRaw: '',
        customDistanceUnit: 'km',
        weeklyHoursRaw: '6.5',
        unit: 'km',
        marathonDate: '',
      });

      const legacy10k = decodePlanInput(
        new URLSearchParams('t10=42%3A10&h=5&u=mile'),
      );
      expect(legacy10k).not.toBeNull();
      expect(normalizePlanInputForForm(legacy10k!)).toEqual({
        raceDistance: '10K',
        raceTime: '42:10',
        customDistanceRaw: '',
        customDistanceUnit: 'km',
        weeklyHoursRaw: '5',
        unit: 'mile',
        marathonDate: '',
      });
    });

    it('normalizes threshold pace inputs', () => {
      const decoded = decodePlanInput(
        new URLSearchParams('tp=4%3A15&tpu=km&h=6.5&u=mile'),
      );
      expect(decoded).not.toBeNull();
      expect(normalizePlanInputForForm(decoded!)).toEqual({
        inputMode: 'threshold',
        thresholdPace: '4:15',
        thresholdPaceUnit: 'km',
        raceDistance: '5K',
        raceTime: '',
        customDistanceRaw: '',
        customDistanceUnit: 'km',
        weeklyHoursRaw: '6.5',
        unit: 'mile',
        marathonDate: '',
      });
    });
  });
});
it('preserves the original build length across shared links, ignoring invalid lengths', () => {
  const params = new URLSearchParams(
    encodePlanInput({
      time5K: '20:00',
      unit: 'km',
      weeklyHours: 6,
      marathonDate: '2027-04-03',
      marathonWeeks: 6,
    }),
  );
  expect(decodePlanInput(params)?.marathonWeeks).toBe(6);
  for (const invalid of ['-1', '1.5', '16', 'NaN']) {
    params.set('mw', invalid);
    expect(decodePlanInput(params)?.marathonWeeks).toBeUndefined();
  }
  params.delete('m');
  params.set('mw', '3');
  expect(decodePlanInput(params)?.marathonWeeks).toBeUndefined();
});
