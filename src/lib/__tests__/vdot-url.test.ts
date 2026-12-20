import { describe, expect, it } from 'vitest';
import { buildVdotUrl, parseVdotUrlParams } from '../vdot-url';

const DEFAULTS = {
  distance: '5K' as const,
  time: '20:00',
  unit: 'km' as const,
};

describe('parseVdotUrlParams', () => {
  it('returns null when no VDOT params are present', () => {
    expect(parseVdotUrlParams('', DEFAULTS)).toBeNull();
    expect(parseVdotUrlParams('?utm_source=test', DEFAULTS)).toBeNull();
  });

  it('restores valid distance, time, and unit from query params', () => {
    expect(
      parseVdotUrlParams('?distance=10K&time=42%3A15&unit=mile', DEFAULTS),
    ).toEqual({
      distance: '10K',
      time: '42:15',
      unit: 'mile',
    });
  });

  it('normalizes lowercase distances and mi unit alias', () => {
    expect(
      parseVdotUrlParams('?distance=10k&time=42:15&unit=mi', DEFAULTS),
    ).toEqual({
      distance: '10K',
      time: '42:15',
      unit: 'mile',
    });
  });

  it('falls back to defaults when distance and time fail speed validation', () => {
    expect(
      parseVdotUrlParams('?distance=10K&time=10:00&unit=mile', DEFAULTS),
    ).toEqual({
      distance: '5K',
      time: '20:00',
      unit: 'mile',
    });
  });

  it('falls back to defaults when distance alone is incompatible with default time', () => {
    expect(parseVdotUrlParams('?distance=42K', DEFAULTS)).toEqual({
      distance: '5K',
      time: '20:00',
      unit: 'km',
    });
  });

  it('restores unit-only query params cleanly', () => {
    expect(parseVdotUrlParams('?unit=mile', DEFAULTS)).toEqual({
      distance: '5K',
      time: '20:00',
      unit: 'mile',
    });
  });

  it('ignores malformed time values while keeping valid unit', () => {
    expect(
      parseVdotUrlParams('?distance=5K&time=abc&unit=mile', DEFAULTS),
    ).toEqual({
      distance: '5K',
      time: '20:00',
      unit: 'mile',
    });
  });
});

describe('buildVdotUrl', () => {
  it('sets distance, time, and unit while preserving unrelated params and hash', () => {
    const next = buildVdotUrl(
      'https://norwegian-singles.app/en/vdot-calculator/?utm_source=email#results',
      { distance: '10K', time: '42:15', unit: 'mile' },
    );

    expect(next).toBe(
      '/en/vdot-calculator/?utm_source=email&distance=10K&time=42%3A15&unit=mile#results',
    );
  });

  it('overwrites existing VDOT params without duplicating keys', () => {
    const next = buildVdotUrl(
      'https://norwegian-singles.app/en/vdot-calculator/?distance=5K&time=20%3A00&unit=km',
      { distance: '21K', time: '1:32:00', unit: 'km' },
    );

    expect(next).toBe(
      '/en/vdot-calculator/?distance=21K&time=1%3A32%3A00&unit=km',
    );
  });
});
