import { describe, expect, it } from 'vitest';
import { formatDistanceForUnit } from '../distance-format';

describe('formatDistanceForUnit', () => {
  it('formats distances below 1000 m in meters for km unit', () => {
    expect(formatDistanceForUnit(400, 'km')).toBe('400 m');
    expect(formatDistanceForUnit(800, 'km')).toBe('800 m');
    expect(formatDistanceForUnit(999, 'km')).toBe('999 m');
    expect(formatDistanceForUnit(400, 'km', true)).toBe('400m');
    expect(formatDistanceForUnit(800, 'km', true)).toBe('800m');
  });

  it('formats distances at or above 1000 m in kilometers with two-decimal rounding', () => {
    expect(formatDistanceForUnit(1000, 'km')).toBe('1 km');
    expect(formatDistanceForUnit(1500, 'km')).toBe('1.5 km');
    expect(formatDistanceForUnit(1234, 'km')).toBe('1.23 km');
    expect(formatDistanceForUnit(1236, 'km')).toBe('1.24 km');
    expect(formatDistanceForUnit(3000, 'km')).toBe('3 km');
    expect(formatDistanceForUnit(1000, 'km', true)).toBe('1km');
    expect(formatDistanceForUnit(1500, 'km', true)).toBe('1.5km');
    expect(formatDistanceForUnit(1236, 'km', true)).toBe('1.24km');
  });

  it('converts meters to miles with two-decimal rounding in spaced and compact modes', () => {
    expect(formatDistanceForUnit(400, 'mile')).toBe('0.25 mi');
    expect(formatDistanceForUnit(1000, 'mile')).toBe('0.62 mi');
    expect(formatDistanceForUnit(1609.344, 'mile')).toBe('1 mi');
    expect(formatDistanceForUnit(2000, 'mile')).toBe('1.24 mi');
    expect(formatDistanceForUnit(3000, 'mile')).toBe('1.86 mi');
    expect(formatDistanceForUnit(400, 'mile', true)).toBe('0.25mi');
    expect(formatDistanceForUnit(1000, 'mile', true)).toBe('0.62mi');
    expect(formatDistanceForUnit(1609.344, 'mile', true)).toBe('1mi');
    expect(formatDistanceForUnit(3000, 'mile', true)).toBe('1.86mi');
  });
});
