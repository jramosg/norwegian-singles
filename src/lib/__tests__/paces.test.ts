import { describe, it, expect } from 'vitest';
import {
  formatPace,
  parseTime,
  formatTime,
  formatTimeInput,
  parseHrBpm,
  getEffortZoneGuidance,
  formatEffortCue,
} from '../paces';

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

describe('parseHrBpm', () => {
  it('accepts valid BPM values within 100–230 and rounds integers', () => {
    expect(parseHrBpm(100)).toBe(100);
    expect(parseHrBpm(190)).toBe(190);
    expect(parseHrBpm('172')).toBe(172);
    expect(parseHrBpm(230)).toBe(230);
    expect(parseHrBpm(' 185.6 ')).toBe(186);
  });

  it('rejects empty, non-numeric, and out-of-range values', () => {
    expect(parseHrBpm('')).toBeUndefined();
    expect(parseHrBpm(null)).toBeUndefined();
    expect(parseHrBpm(undefined)).toBeUndefined();
    expect(parseHrBpm('abc')).toBeUndefined();
    expect(parseHrBpm(99)).toBeUndefined();
    expect(parseHrBpm(231)).toBeUndefined();
    expect(parseHrBpm(NaN)).toBeUndefined();
  });
});

describe('getEffortZoneGuidance and formatEffortCue', () => {
  it('returns default %HRmax ranges and RPE cues without calibration', () => {
    expect(formatEffortCue(getEffortZoneGuidance('easy'))).toBe(
      '<=70% HRmax · RPE 2–3',
    );
    expect(formatEffortCue(getEffortZoneGuidance('rep10min'))).toBe(
      '82–87% HRmax · RPE 6',
    );
    expect(formatEffortCue(getEffortZoneGuidance('rep6min'))).toBe(
      '85–89% HRmax · RPE 6.5',
    );
    expect(formatEffortCue(getEffortZoneGuidance('rep3min'))).toBe(
      '87–91% HRmax · RPE 7',
    );
    expect(formatEffortCue(getEffortZoneGuidance('marathonPace'))).toBe(
      '80–85% HRmax · RPE 5–6',
    );
  });

  it('calculates BPM targets from Max HR', () => {
    expect(formatEffortCue(getEffortZoneGuidance('easy', { maxHr: 190 }))).toBe(
      '<=133 bpm · <=70% HRmax · RPE 2–3',
    );
    expect(
      formatEffortCue(getEffortZoneGuidance('rep10min', { maxHr: 190 })),
    ).toBe('156–165 bpm · 82–87% HRmax · RPE 6');
    expect(
      formatEffortCue(getEffortZoneGuidance('rep6min', { maxHr: 190 })),
    ).toBe('162–169 bpm · 85–89% HRmax · RPE 6.5');
    expect(
      formatEffortCue(getEffortZoneGuidance('rep3min', { maxHr: 190 })),
    ).toBe('165–173 bpm · 87–91% HRmax · RPE 7');
    expect(
      formatEffortCue(getEffortZoneGuidance('marathonPace', { maxHr: 190 })),
    ).toBe('152–162 bpm · 80–85% HRmax · RPE 5–6');
  });

  it('calculates BPM targets from LTHR', () => {
    expect(formatEffortCue(getEffortZoneGuidance('easy', { lthr: 172 }))).toBe(
      '<=138 bpm · <=80% LTHR · RPE 2–3',
    );
    expect(
      formatEffortCue(getEffortZoneGuidance('rep10min', { lthr: 172 })),
    ).toBe('157–163 bpm · 91–95% LTHR · RPE 6');
    expect(
      formatEffortCue(getEffortZoneGuidance('rep6min', { lthr: 172 })),
    ).toBe('160–167 bpm · 93–97% LTHR · RPE 6.5');
  });

  it('falls back to uncalibrated %HRmax when calibration is out of range', () => {
    expect(formatEffortCue(getEffortZoneGuidance('easy', { maxHr: 50 }))).toBe(
      '<=70% HRmax · RPE 2–3',
    );
  });
});
