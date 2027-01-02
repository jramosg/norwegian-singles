import { describe, expect, it, vi } from 'vitest';
import { formatTimeInput } from '../paces';
import type { Locale } from '../../types';
import {
  getLocalTodayISO,
  isPastLocalDate,
  isValidRaceSpeed,
  MAX_RACE_SPEED_MPS,
  MIN_RACE_SPEED_MPS,
  type PlanValidationErrorCode,
} from '../race-validation';
import {
  focusFirstInvalidField,
  mapErrorCodeToField,
  validateTrainingFormInput,
} from '../training-form-validation';
import { getTrainingFormErrorMessage } from '../../i18n/training-form-errors';

const ALL_LOCALES: Locale[] = ['en', 'it', 'pt-BR', 'es', 'ko', 'de', 'fr'];
const NON_ENGLISH_LOCALES: Locale[] = ['it', 'pt-BR', 'es', 'ko', 'de', 'fr'];
const ALL_ERROR_CODES: PlanValidationErrorCode[] = [
  'MISSING_RACE_TIME',
  'INVALID_RACE_TIME',
  'RACE_PACE_OUT_OF_RANGE',
  'INVALID_RACE_DISTANCE',
  'MISSING_THRESHOLD_PACE',
  'INVALID_THRESHOLD_PACE',
  'THRESHOLD_PACE_OUT_OF_RANGE',
  'INVALID_WEEKLY_HOURS',
  'INVALID_WEEKLY_DISTANCE',
  'PAST_MARATHON_DATE',
];

describe('isValidRaceSpeed', () => {
  it('accepts realistic race speeds at both distance running bounds', () => {
    expect(isValidRaceSpeed(5000, 1200)).toBe(true); // 20:00 5K
    expect(isValidRaceSpeed(42195, 10800)).toBe(true); // 3:00:00 Marathon
    expect(isValidRaceSpeed(5000, 5000 / MIN_RACE_SPEED_MPS)).toBe(true);
    expect(isValidRaceSpeed(5000, 5000 / MAX_RACE_SPEED_MPS)).toBe(true);
  });

  it('allows fast short races and slower ultras without accepting impossible splits', () => {
    expect(isValidRaceSpeed(800, 102)).toBe(true);
    expect(isValidRaceSpeed(1500, 208)).toBe(true);
    expect(isValidRaceSpeed(5000, 755)).toBe(true);
    expect(isValidRaceSpeed(100000, 30 * 3600)).toBe(true);
    expect(isValidRaceSpeed(800, 60)).toBe(false);
  });

  it('rejects unrealistically fast or slow race times', () => {
    expect(isValidRaceSpeed(5000, 30)).toBe(false); // 0:30 5K
    expect(isValidRaceSpeed(42195, 1200)).toBe(false); // 20:00 Marathon
    expect(isValidRaceSpeed(5000, 10800)).toBe(false); // 3:00:00 5K
    expect(isValidRaceSpeed(5000, 0)).toBe(false);
    expect(isValidRaceSpeed(0, 1200)).toBe(false);
    expect(isValidRaceSpeed(Number.NaN, 1200)).toBe(false);
  });
});

describe('local date helpers', () => {
  it('formats local calendar date without UTC drift', () => {
    const localLateEvening = new Date(2026, 4, 10, 23, 45, 0);
    expect(getLocalTodayISO(localLateEvening)).toBe('2026-05-10');
  });

  it('flags strictly past local dates and allows today or future dates', () => {
    const now = new Date(2026, 4, 10, 12, 0, 0);
    expect(isPastLocalDate('2026-05-09', now)).toBe(true);
    expect(isPastLocalDate('2026-05-10', now)).toBe(false);
    expect(isPastLocalDate('2026-05-11', now)).toBe(false);
    expect(isPastLocalDate('', now)).toBe(false);
  });
});

describe('validateTrainingFormInput', () => {
  const fixedNow = new Date(2026, 4, 10, 12, 0, 0);

  const tenK = {
    raceDistance: '10K',
    raceTime: formatTimeInput('1:05:00', true),
    customDistanceRaw: '',
    customDistanceUnit: 'km',
    marathonDate: '',
  } as const;
  it.each(['', '0', '-1', '3', '10.25', '10.5', '5x', 'Infinity'])(
    'rejects invalid weekly hours %s',
    (weeklyHoursRaw) => {
      const result = validateTrainingFormInput({ ...tenK, weeklyHoursRaw });
      expect(result.errors).toEqual({ weeklyHours: 'INVALID_WEEKLY_HOURS' });
      expect(result.firstInvalidField).toBe('weeklyHours');
    },
  );
  it('requires explicit doubles above ten hours and rejects a minute over fourteen', () => {
    const validate = (minutes: number, doubleThreshold: boolean) =>
      validateTrainingFormInput({
        ...tenK,
        weeklyHoursRaw: String(minutes / 60),
        doubleThreshold,
      }).errors.weeklyHours;
    expect(validate(600, false)).toBeUndefined();
    expect(validate(601, false)).toBe('INVALID_WEEKLY_HOURS');
    expect(validate(601, true)).toBeUndefined();
    expect(validate(840, true)).toBeUndefined();
    expect(validate(841, true)).toBe('INVALID_WEEKLY_HOURS');
  });
  it.each(['3.5', '4.5', '6', '9', '10'])(
    'preserves hour-long 10K times with valid hours %s',
    (weeklyHoursRaw) => {
      expect(tenK.raceTime).toBe('1:05:00');
      expect(formatTimeInput('10500', true)).toBe('1:05:00');
      expect(formatTimeInput('5230', true)).toBe('52:30');
      expect(
        validateTrainingFormInput({ ...tenK, weeklyHoursRaw }).errors,
      ).toEqual({});
    },
  );

  it('validates weekly distance bounds in distance volume mode', () => {
    const bounds = { min: 39, max: 135 };
    for (const invalid of ['', '0', '-10', '38', '136', 'abc', 'Infinity']) {
      const res = validateTrainingFormInput({
        ...tenK,
        weeklyHoursRaw: '6',
        volumeMode: 'distance',
        weeklyDistanceRaw: invalid,
        weeklyDistanceBounds: bounds,
      });
      expect(res.errors).toEqual({ weeklyHours: 'INVALID_WEEKLY_DISTANCE' });
      expect(res.firstInvalidField).toBe('weeklyHours');
    }

    for (const valid of ['39', '65', '135']) {
      const res = validateTrainingFormInput({
        ...tenK,
        weeklyHoursRaw: '6',
        volumeMode: 'distance',
        weeklyDistanceRaw: valid,
        weeklyDistanceBounds: bounds,
      });
      expect(res.errors).toEqual({});
      expect(res.firstInvalidField).toBeNull();
    }
    expect(mapErrorCodeToField('INVALID_WEEKLY_DISTANCE')).toBe('weeklyHours');
  });

  it('returns MISSING_RACE_TIME when race time is empty', () => {
    const res = validateTrainingFormInput({
      raceDistance: '5K',
      raceTime: '',
      customDistanceRaw: '',
      customDistanceUnit: 'km',
      weeklyHoursRaw: '6',
      marathonDate: '',
      now: fixedNow,
    });
    expect(res.errors).toEqual({ raceTime: 'MISSING_RACE_TIME' });
    expect(res.firstInvalidField).toBe('raceTime');
  });

  it('returns RACE_PACE_OUT_OF_RANGE for 0:30 5K and 20:00 Marathon', () => {
    const fast5K = validateTrainingFormInput({
      raceDistance: '5K',
      raceTime: '0:30',
      customDistanceRaw: '',
      customDistanceUnit: 'km',
      weeklyHoursRaw: '6',
      marathonDate: '',
      now: fixedNow,
    });
    expect(fast5K.errors).toEqual({ raceTime: 'RACE_PACE_OUT_OF_RANGE' });
    expect(fast5K.firstInvalidField).toBe('raceTime');

    const fastMarathon = validateTrainingFormInput({
      raceDistance: '42K',
      raceTime: '20:00',
      customDistanceRaw: '',
      customDistanceUnit: 'km',
      weeklyHoursRaw: '6',
      marathonDate: '',
      now: fixedNow,
    });
    expect(fastMarathon.errors).toEqual({
      raceTime: 'RACE_PACE_OUT_OF_RANGE',
    });
    expect(fastMarathon.firstInvalidField).toBe('raceTime');
  });

  it('returns INVALID_RACE_DISTANCE for invalid custom distance', () => {
    const res = validateTrainingFormInput({
      raceDistance: 'custom',
      raceTime: '20:00',
      customDistanceRaw: '0.2',
      customDistanceUnit: 'km',
      weeklyHoursRaw: '6',
      marathonDate: '',
      now: fixedNow,
    });
    expect(res.errors).toEqual({ customDistance: 'INVALID_RACE_DISTANCE' });
    expect(res.firstInvalidField).toBe('customDistance');
  });

  it('returns PAST_MARATHON_DATE for a past local marathon date', () => {
    const res = validateTrainingFormInput({
      raceDistance: '5K',
      raceTime: '20:00',
      customDistanceRaw: '',
      customDistanceUnit: 'km',
      weeklyHoursRaw: '6',
      marathonDate: '2026-05-09',
      now: fixedNow,
    });
    expect(res.errors).toEqual({ marathonDate: 'PAST_MARATHON_DATE' });
    expect(res.firstInvalidField).toBe('marathonDate');
  });

  it('prioritizes first invalid field in visual form order', () => {
    const res = validateTrainingFormInput({
      raceDistance: '5K',
      raceTime: '',
      customDistanceRaw: '',
      customDistanceUnit: 'km',
      weeklyHoursRaw: '6',
      marathonDate: '2026-05-01',
      now: fixedNow,
    });
    expect(res.errors).toEqual({
      raceTime: 'MISSING_RACE_TIME',
      marathonDate: 'PAST_MARATHON_DATE',
    });
    expect(res.firstInvalidField).toBe('raceTime');
  });

  it('passes valid input with no errors', () => {
    const res = validateTrainingFormInput({
      raceDistance: '5K',
      raceTime: '20:00',
      customDistanceRaw: '',
      customDistanceUnit: 'km',
      weeklyHoursRaw: '6',
      marathonDate: '2026-09-20',
      now: fixedNow,
    });
    expect(res.errors).toEqual({});
    expect(res.firstInvalidField).toBeNull();
  });

  it('validates threshold mode missing, malformed, out-of-range, and valid paces', () => {
    const base = {
      inputMode: 'threshold' as const,
      raceDistance: '5K' as const,
      raceTime: '',
      customDistanceRaw: '',
      customDistanceUnit: 'km' as const,
      weeklyHoursRaw: '6',
      marathonDate: '',
      now: fixedNow,
    };

    const missing = validateTrainingFormInput({
      ...base,
      thresholdPace: '',
      thresholdPaceUnit: 'km',
    });
    expect(missing.errors).toEqual({ thresholdPace: 'MISSING_THRESHOLD_PACE' });
    expect(missing.firstInvalidField).toBe('thresholdPace');

    const malformed = validateTrainingFormInput({
      ...base,
      thresholdPace: '4:99',
      thresholdPaceUnit: 'km',
    });
    expect(malformed.errors).toEqual({
      thresholdPace: 'INVALID_THRESHOLD_PACE',
    });
    expect(malformed.firstInvalidField).toBe('thresholdPace');

    const tooFast = validateTrainingFormInput({
      ...base,
      thresholdPace: '1:50',
      thresholdPaceUnit: 'km',
    });
    expect(tooFast.errors).toEqual({
      thresholdPace: 'THRESHOLD_PACE_OUT_OF_RANGE',
    });
    expect(tooFast.firstInvalidField).toBe('thresholdPace');

    const tooSlowMile = validateTrainingFormInput({
      ...base,
      thresholdPace: '25:00',
      thresholdPaceUnit: 'mile',
    });
    expect(tooSlowMile.errors).toEqual({
      thresholdPace: 'THRESHOLD_PACE_OUT_OF_RANGE',
    });

    const validKm = validateTrainingFormInput({
      ...base,
      thresholdPace: '4:15',
      thresholdPaceUnit: 'km',
    });
    expect(validKm.errors).toEqual({});
    expect(validKm.firstInvalidField).toBeNull();

    const validMile = validateTrainingFormInput({
      ...base,
      thresholdPace: '6:50',
      thresholdPaceUnit: 'mile',
    });
    expect(validMile.errors).toEqual({});
    expect(validMile.firstInvalidField).toBeNull();
  });
});

describe('focusFirstInvalidField', () => {
  it('scrolls into view and focuses the first invalid input ref', () => {
    const raceTimeEl = { focus: vi.fn(), scrollIntoView: vi.fn() };
    const marathonDateEl = { focus: vi.fn(), scrollIntoView: vi.fn() };

    const focused = focusFirstInvalidField('marathonDate', {
      raceTime: raceTimeEl,
      marathonDate: marathonDateEl,
    });

    expect(focused).toBe(true);
    expect(marathonDateEl.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'center',
    });
    expect(marathonDateEl.focus).toHaveBeenCalledTimes(1);
    expect(raceTimeEl.focus).not.toHaveBeenCalled();
  });

  it('returns false when there is no invalid field', () => {
    expect(focusFirstInvalidField(null, {})).toBe(false);
  });

  it('maps error codes to their target form fields', () => {
    expect(mapErrorCodeToField('MISSING_RACE_TIME')).toBe('raceTime');
    expect(mapErrorCodeToField('INVALID_RACE_TIME')).toBe('raceTime');
    expect(mapErrorCodeToField('RACE_PACE_OUT_OF_RANGE')).toBe('raceTime');
    expect(mapErrorCodeToField('INVALID_RACE_DISTANCE')).toBe('customDistance');
    expect(mapErrorCodeToField('MISSING_THRESHOLD_PACE')).toBe('thresholdPace');
    expect(mapErrorCodeToField('INVALID_THRESHOLD_PACE')).toBe('thresholdPace');
    expect(mapErrorCodeToField('THRESHOLD_PACE_OUT_OF_RANGE')).toBe(
      'thresholdPace',
    );
    expect(mapErrorCodeToField('PAST_MARATHON_DATE')).toBe('marathonDate');
  });
});

describe('getTrainingFormErrorMessage localization', () => {
  it('matches the approved English 5K range error copy', () => {
    expect(
      getTrainingFormErrorMessage('RACE_PACE_OUT_OF_RANGE', 'en', {
        distance: '5K',
      }),
    ).toBe('Enter a realistic 5K time (for example, 18:30 or 24:00).');
  });

  it('provides non-empty localized messages for every code and locale with zero English leakage', () => {
    for (const code of ALL_ERROR_CODES) {
      const englishStandard = getTrainingFormErrorMessage(code, 'en', {
        distance: '5K',
      });
      const englishCustom = getTrainingFormErrorMessage(code, 'en', {
        distance: 'custom',
      });

      for (const locale of ALL_LOCALES) {
        const msg = getTrainingFormErrorMessage(code, locale, {
          distance: '5K',
        });
        const customMsg = getTrainingFormErrorMessage(code, locale, {
          distance: 'custom',
        });
        expect(msg.trim(), `${locale}:${code}`).not.toBe('');
        expect(customMsg.trim(), `${locale}:${code}:custom`).not.toBe('');
        expect(msg).not.toContain('{');
        expect(customMsg).not.toContain('{');
      }

      for (const locale of NON_ENGLISH_LOCALES) {
        const msg = getTrainingFormErrorMessage(code, locale, {
          distance: '5K',
        });
        const customMsg = getTrainingFormErrorMessage(code, locale, {
          distance: 'custom',
        });
        expect(msg, `${locale}:${code}`).not.toBe(englishStandard);
        expect(customMsg, `${locale}:${code}:custom`).not.toBe(englishCustom);
      }
    }
  });
});
