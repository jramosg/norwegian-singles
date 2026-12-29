import { describe, expect, it } from 'vitest';
import {
  decodeMarathonOriginal,
  decodePlanInput,
  decodePlanTab,
  encodePlanInput,
  extractPlanQueryParams,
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

  describe('extractPlanQueryParams', () => {
    it('copies only recognized plan query keys and strips arbitrary params', () => {
      const result = extractPlanQueryParams(
        '?d=10K&rt=41%3A30&h=7&u=mile&st=dist&rd=5&lr=sat&ws=sun&o=1023456&m=2027-04-18&mw=12&tab=marathon&mo=1&utm_source=x&other=secret',
      );
      const parsed = new URLSearchParams(result);
      expect(parsed.get('d')).toBe('10K');
      expect(parsed.get('rt')).toBe('41:30');
      expect(parsed.get('h')).toBe('7');
      expect(parsed.get('u')).toBe('mile');
      expect(parsed.get('st')).toBe('dist');
      expect(parsed.get('rd')).toBe('5');
      expect(parsed.get('lr')).toBe('sat');
      expect(parsed.get('ws')).toBe('sun');
      expect(parsed.get('o')).toBe('1023456');
      expect(parsed.get('m')).toBe('2027-04-18');
      expect(parsed.get('mw')).toBe('12');
      expect(parsed.get('tab')).toBe('marathon');
      expect(parsed.get('mo')).toBe('1');
      expect(parsed.has('utm_source')).toBe(false);
      expect(parsed.has('other')).toBe(false);
    });

    it('returns empty string when only unrecognized query params are present', () => {
      expect(
        extractPlanQueryParams('?utm_source=newsletter&other=secret'),
      ).toBe('');
      expect(extractPlanQueryParams('')).toBe('');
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

describe('plan-url view state (tab & marathon original)', () => {
  const marathonInput: UserInput = {
    raceDistance: '5K',
    raceTime: '20:00',
    weeklyHours: 6,
    unit: 'km',
    marathonDate: '2027-04-18',
  };

  it('encodes non-default tabs and omits the default week tab', () => {
    expect(encodePlanInput(marathonInput, { tab: 'week' })).not.toContain(
      'tab=',
    );
    expect(encodePlanInput(marathonInput, { tab: 'paces' })).toContain(
      'tab=paces',
    );
    expect(encodePlanInput(marathonInput, { tab: 'taper' })).toContain(
      'tab=taper',
    );
    expect(encodePlanInput(marathonInput, { tab: 'marathon' })).toContain(
      'tab=marathon',
    );
  });

  it('omits tab=marathon when no valid marathon date is present', () => {
    const noMarathon: UserInput = {
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
    };
    expect(encodePlanInput(noMarathon, { tab: 'marathon' })).not.toContain(
      'tab=',
    );
    expect(encodePlanInput(noMarathon, { tab: 'paces' })).toContain(
      'tab=paces',
    );
  });

  it('encodes mo=1 only on the marathon tab for scaled tiers', () => {
    const scaledOrig = encodePlanInput(marathonInput, {
      tab: 'marathon',
      marathonOriginal: true,
    });
    expect(scaledOrig).toContain('tab=marathon');
    expect(scaledOrig).toContain('mo=1');

    // Omitted on non-marathon tabs
    expect(
      encodePlanInput(marathonInput, { tab: 'week', marathonOriginal: true }),
    ).not.toContain('mo=');

    // Omitted for the native 8 h/week tier
    expect(
      encodePlanInput(
        { ...marathonInput, weeklyHours: 8 },
        { tab: 'marathon', marathonOriginal: true },
      ),
    ).not.toContain('mo=');
  });

  it('decodes tab and marathonOriginal safely with fallbacks', () => {
    expect(decodePlanTab(new URLSearchParams('tab=marathon'), true)).toBe(
      'marathon',
    );
    expect(decodePlanTab(new URLSearchParams('tab=marathon'), false)).toBe(
      'week',
    );
    expect(decodePlanTab(new URLSearchParams('tab=paces'), false)).toBe(
      'paces',
    );
    expect(decodePlanTab(new URLSearchParams('tab=taper'), false)).toBe(
      'taper',
    );
    expect(decodePlanTab(new URLSearchParams('tab=invalid'), true)).toBe(
      'week',
    );
    expect(decodePlanTab(new URLSearchParams(''), true)).toBe('week');

    expect(
      decodeMarathonOriginal(new URLSearchParams('tab=marathon&mo=1'), true, 6),
    ).toBe(true);
    expect(
      decodeMarathonOriginal(new URLSearchParams('tab=paces&mo=1'), true, 6),
    ).toBe(false);
    expect(decodeMarathonOriginal(new URLSearchParams('mo=1'), true, 6)).toBe(
      false,
    );
    expect(
      decodeMarathonOriginal(
        new URLSearchParams('tab=marathon&mo=1'),
        false,
        6,
      ),
    ).toBe(false);
    expect(
      decodeMarathonOriginal(new URLSearchParams('tab=marathon&mo=1'), true, 8),
    ).toBe(false);
    expect(
      decodeMarathonOriginal(new URLSearchParams('tab=marathon&mo=0'), true, 6),
    ).toBe(false);
  });
});
