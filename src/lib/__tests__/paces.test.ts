import { describe, it, expect } from 'vitest';
import {
  formatDistance,
  formatPace,
  parseTime,
  formatTime,
  formatTimeInput,
} from '../paces';

describe('formatDistance', () => {
  it('formats distances in km and m when unit is km', () => {
    expect(formatDistance(400, 'km')).toBe('400 m');
    expect(formatDistance(1000, 'km')).toBe('1 km');
    expect(formatDistance(1600, 'km')).toBe('1.6 km');
    expect(formatDistance(3200, 'km')).toBe('3.2 km');
    expect(formatDistance(5000, 'km')).toBe('5 km');
    expect(formatDistance(10000, 'km')).toBe('10 km');
  });

  it('converts and formats distances in miles when unit is mile', () => {
    expect(formatDistance(400, 'mile')).toBe('0.25 mi');
    expect(formatDistance(1000, 'mile')).toBe('0.62 mi');
    expect(formatDistance(1600, 'mile')).toBe('1 mi');
    expect(formatDistance(2000, 'mile')).toBe('1.2 mi');
    expect(formatDistance(3000, 'mile')).toBe('1.9 mi');
    expect(formatDistance(3200, 'mile')).toBe('2 mi');
    expect(formatDistance(5000, 'mile')).toBe('3.1 mi');
    expect(formatDistance(8000, 'mile')).toBe('5 mi');
    expect(formatDistance(10000, 'mile')).toBe('6.2 mi');
  });
});

describe('formatPace', () => {
  it('formats seconds per km as mm:ss', () => {
    expect(formatPace(254)).toBe('4:14'); // 4min 14sec
    expect(formatPace(193)).toBe('3:13');
    expect(formatPace(373)).toBe('6:13');
  });

  it('converts to miles when unit is mile', () => {
    // 254 s/km * 1.60934 = 408.77 s/mi → 6:49
    const result = formatPace(254, 'mile');
    expect(result).toBe('6:49');
  });

  it('pads seconds below 10 with a zero', () => {
    expect(formatPace(183)).toBe('3:03');
    expect(formatPace(300)).toBe('5:00');
  });

  it('clamps negative and non-finite paces to 0:00', () => {
    expect(formatPace(-5)).toBe('0:00');
    expect(formatPace(-33, 'mile')).toBe('0:00');
    expect(formatPace(Number.NaN)).toBe('0:00');
    expect(formatPace(Number.NEGATIVE_INFINITY)).toBe('0:00');
  });
});

describe('parseTime', () => {
  it('parses mm:ss correctly', () => {
    expect(parseTime('20:00')).toBe(1200);
    expect(parseTime('17:30')).toBe(1050);
  });

  it('parses h:mm:ss correctly', () => {
    expect(parseTime('1:30:00')).toBe(5400);
  });

  it('returns null for invalid inputs', () => {
    expect(parseTime('')).toBeNull();
    expect(parseTime('abc')).toBeNull();
    expect(parseTime('25:61')).toBeNull(); // seconds ≥ 60
    expect(parseTime('99:61:00')).toBeNull(); // seconds ≥ 60
  });
});

describe('formatTime', () => {
  it('formats seconds as mm:ss', () => {
    expect(formatTime(1200)).toBe('20:00');
    expect(formatTime(73)).toBe('1:13');
  });

  it('formats seconds as h:mm:ss when >= 1 hour', () => {
    expect(formatTime(3661)).toBe('1:01:01');
  });
});

describe('formatTimeInput', () => {
  it('formats numeric input as mm:ss', () => {
    expect(formatTimeInput('500')).toBe('5:00');
    expect(formatTimeInput('2000')).toBe('20:00');
    expect(formatTimeInput('20:00')).toBe('20:00');
    expect(formatTimeInput('1:500')).toBe('15:00');
  });

  it('formats marathon input as h:mm:ss when needed', () => {
    expect(formatTimeInput('13000', true)).toBe('1:30:00');
    expect(formatTimeInput('1:30:00', true)).toBe('1:30:00');
  });

  it('formats over-60-minute and sub-hour inputs uniformly when includeHours is true', () => {
    expect(formatTimeInput('10500', true)).toBe('1:05:00');
    expect(formatTimeInput('1:05:00', true)).toBe('1:05:00');
    expect(formatTimeInput('12000', true)).toBe('1:20:00');
    expect(formatTimeInput('1:20:00', true)).toBe('1:20:00');
    expect(formatTimeInput('4500', true)).toBe('45:00');
    expect(formatTimeInput('2000', true)).toBe('20:00');
    expect(formatTimeInput('500', true)).toBe('5:00');
  });

  it('accepts colon-formatted input', () => {
    expect(formatTimeInput('2a000')).toBe('20:00');
  });
});

describe('formatPace rounding', () => {
  it('never prints 60 seconds', () => {
    expect(formatPace(299.6)).toBe('5:00');
    expect(formatPace(186.13, 'mile')).toBe('5:00');
  });
});

describe('formatTime rounding', () => {
  it('rounds fractional seconds', () => {
    expect(formatTime(299.6)).toBe('5:00');
    expect(formatTime(3599.7)).toBe('1:00:00');
  });
});
