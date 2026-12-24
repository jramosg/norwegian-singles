import { describe, it, expect } from 'vitest';
import {
  convertDistanceString,
  convertPaceString,
  formatEffortCue,
  formatPace,
  formatPaceRange,
  formatSpeed,
  formatSpeedRange,
  formatTime,
  formatTimeInput,
  getEasyPaceRange,
  getEffortZoneGuidance,
  getSubTPaceRange,
  getTrainingPaceRanges,
  KM_PER_MILE,
  paceToSpeed,
  parseHrBpm,
  parseTime,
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

describe('pace ranges and treadmill speed helpers', () => {
  it('derives symmetric Sub-T pace ranges (±3 s/km)', () => {
    // 20:00 5K → rep3min = 254 s/km (4:14) → 4:11–4:17
    const range = getSubTPaceRange(254);
    expect(range).toEqual({ minSecPerKm: 251, maxSecPerKm: 257 });
    expect(formatPaceRange(range, 'km')).toBe('4:11–4:17');
    expect(formatPaceRange(range, 'km', '-')).toBe('4:11-4:17');
    expect(formatPaceRange(range, 'mile')).toBe('6:44–6:54');
  });

  it('derives easy pace ranges from anchor to slower ceiling (+20 s/km)', () => {
    const range = getEasyPaceRange(343);
    expect(range).toEqual({ minSecPerKm: 343, maxSecPerKm: 363 });
    expect(formatPaceRange(range, 'km')).toBe('5:43–6:03');
    expect(formatPaceRange(range, 'mile')).toBe('9:12–9:44');
  });

  it('converts paces to treadmill km/h and mph rounded to 1 decimal place', () => {
    expect(paceToSpeed(254, 'km')).toBe(14.2);
    expect(formatSpeed(254, 'km')).toBe('14.2');
    const expectedMph = Math.round((3600 / (254 * KM_PER_MILE)) * 10) / 10;
    expect(paceToSpeed(254, 'mile')).toBe(expectedMph);
    expect(formatSpeed(254, 'mile')).toBe(expectedMph.toFixed(1));
  });

  it('formats speed ranges in ascending order (slower pace = lower speed first)', () => {
    const range = getSubTPaceRange(254); // 251–257 s/km
    expect(formatSpeedRange(range, 'km')).toBe('14.0–14.3');
    expect(formatSpeedRange(range, 'mile')).toBe('8.7–8.9');
  });

  it('never divides by zero or throws on malformed inputs', () => {
    expect(paceToSpeed(0, 'km')).toBe(0);
    expect(paceToSpeed(-100, 'km')).toBe(0);
    expect(paceToSpeed(Number.NaN, 'mile')).toBe(0);
    expect(paceToSpeed(Number.POSITIVE_INFINITY, 'km')).toBe(0);
    expect(formatSpeed(0, 'km')).toBe('0.0');
    expect(getSubTPaceRange(0)).toEqual({ minSecPerKm: 1, maxSecPerKm: 4 });
    expect(getEasyPaceRange(-5)).toEqual({ minSecPerKm: 1, maxSecPerKm: 21 });
  });

  it('derives TrainingPaceRanges deterministically for legacy paces without ranges', () => {
    const ranges = getTrainingPaceRanges({
      rep3min: 254,
      rep6min: 260,
      rep10min: 269,
      easy: 343,
      marathonPace: 274,
    });
    expect(formatPaceRange(ranges.rep3min, 'km')).toBe('4:11–4:17');
    expect(formatPaceRange(ranges.rep6min, 'km')).toBe('4:17–4:23');
    expect(formatPaceRange(ranges.rep10min, 'km')).toBe('4:26–4:32');
    expect(formatPaceRange(ranges.easy, 'km')).toBe('5:43–6:03');
    expect(formatPaceRange(ranges.marathonPace, 'km')).toBe('4:31–4:37');
  });
});

describe('convertPaceString', () => {
  it('converts mm:ss paces between km and mile using KM_PER_MILE', () => {
    expect(convertPaceString('4:15', 'km', 'mile')).toBe('6:50');
    expect(convertPaceString('6:50', 'mile', 'km')).toBe('4:15');
    expect(convertPaceString('6:40', 'mile', 'km')).toBe('4:09');
    expect(convertPaceString('4:00', 'km', 'mile')).toBe('6:26');
  });

  it('returns the original string unchanged when units match', () => {
    expect(convertPaceString('4:15', 'km', 'km')).toBe('4:15');
    expect(convertPaceString('6:50', 'mile', 'mile')).toBe('6:50');
  });

  it('leaves empty, partial, zero, or invalid strings unchanged', () => {
    expect(convertPaceString('', 'km', 'mile')).toBe('');
    expect(convertPaceString('   ', 'km', 'mile')).toBe('   ');
    expect(convertPaceString('4:', 'km', 'mile')).toBe('4:');
    expect(convertPaceString(':15', 'km', 'mile')).toBe(':15');
    expect(convertPaceString('4', 'km', 'mile')).toBe('4');
    expect(convertPaceString('0:00', 'km', 'mile')).toBe('0:00');
    expect(convertPaceString('4:75', 'km', 'mile')).toBe('4:75');
    expect(convertPaceString('1:04:15', 'km', 'mile')).toBe('1:04:15');
    expect(convertPaceString('abc', 'mile', 'km')).toBe('abc');
  });
});

describe('convertDistanceString', () => {
  it('converts distances between km and mile to at most 2 decimals without trailing zeros', () => {
    expect(convertDistanceString('4.5', 'mile', 'km')).toBe('7.24');
    expect(convertDistanceString('7.24', 'km', 'mile')).toBe('4.5');
    expect(convertDistanceString('7.06', 'km', 'mile')).toBe('4.39');
    expect(convertDistanceString('1.60934', 'km', 'mile')).toBe('1');
  });

  it('returns the original string unchanged when units match', () => {
    expect(convertDistanceString('4.5', 'mile', 'mile')).toBe('4.5');
    expect(convertDistanceString('7.06', 'km', 'km')).toBe('7.06');
  });

  it('leaves empty, non-positive, or invalid inputs unchanged', () => {
    expect(convertDistanceString('', 'km', 'mile')).toBe('');
    expect(convertDistanceString('0', 'km', 'mile')).toBe('0');
    expect(convertDistanceString('-4.5', 'mile', 'km')).toBe('-4.5');
    expect(convertDistanceString('abc', 'mile', 'km')).toBe('abc');
  });
});
