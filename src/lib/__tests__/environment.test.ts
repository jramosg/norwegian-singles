import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ALTITUDE_M,
  DEFAULT_DEW_POINT_C,
  DEFAULT_HUMIDITY_PCT,
  DEFAULT_TEMP_C,
  adjustPace,
  applyEnvironmentToPaces,
  calculateAltitudeSlowdownPct,
  calculateEnvironmentSlowdownPct,
  calculateHeatSlowdownPct,
  calculateSlowdownPctFromInput,
  celsiusToFahrenheit,
  conditionsFromUserInput,
  conditionsToUserInputFields,
  createDefaultConditions,
  dewPointFromHumidity,
  fahrenheitToCelsius,
  feetToMeters,
  humidityFromDewPoint,
  isDefaultConditions,
  metersToFeet,
} from '../environment';
import { getSubTPaces } from '../nsa-pace-table';
import { formatPace, getTrainingPaceRanges } from '../paces';
import { getPlanByHours } from '../training-plans';
import {
  buildWeeklySchedule,
  generateFitWorkout,
  generateFitZip,
  generateIcs,
} from '../workout-export';
import { CONDITIONS_I18N } from '../../i18n/conditions';
import { locales } from '../../i18n/ui';

describe('environment unit conversions', () => {
  it('converts Celsius and Fahrenheit accurately', () => {
    expect(celsiusToFahrenheit(0)).toBeCloseTo(32, 5);
    expect(celsiusToFahrenheit(15)).toBeCloseTo(59, 5);
    expect(celsiusToFahrenheit(28)).toBeCloseTo(82.4, 5);
    expect(fahrenheitToCelsius(32)).toBeCloseTo(0, 5);
    expect(fahrenheitToCelsius(86)).toBeCloseTo(30, 5);
  });

  it('converts meters and feet accurately', () => {
    expect(metersToFeet(0)).toBe(0);
    expect(metersToFeet(1800)).toBeCloseTo(5905.51, 1);
    expect(feetToMeters(5905.5118)).toBeCloseTo(1800, 1);
  });

  it('round-trips dew point and relative humidity via Magnus-Tetens', () => {
    const dp = dewPointFromHumidity(28, 65);
    expect(dp).toBeCloseTo(20.8, 0);
    expect(humidityFromDewPoint(28, dp)).toBeCloseTo(65, 1);
    expect(humidityFromDewPoint(20, 20)).toBeCloseTo(100, 1);
    expect(humidityFromDewPoint(15, 25)).toBeCloseTo(100, 1);
  });
});

describe('environment slowdown calculations', () => {
  it('returns strictly 0% at neutral sea-level defaults', () => {
    const defaults = createDefaultConditions();
    expect(isDefaultConditions(defaults)).toBe(true);
    expect(calculateEnvironmentSlowdownPct(defaults)).toBe(0);
    expect(
      calculateSlowdownPctFromInput({
        temp: DEFAULT_TEMP_C,
        tempUnit: 'C',
        humidityPct: DEFAULT_HUMIDITY_PCT,
        altitude: DEFAULT_ALTITUDE_M,
        altitudeUnit: 'm',
      }),
    ).toBe(0);
  });

  it('returns 0% in cold or dry conditions', () => {
    expect(calculateHeatSlowdownPct(0, -5)).toBe(0);
    expect(calculateHeatSlowdownPct(10, 5)).toBe(0);
    expect(calculateAltitudeSlowdownPct(0)).toBe(0);
    expect(calculateAltitudeSlowdownPct(-100)).toBe(0);
  });

  it('matches ~3.5% slowdown at 28 C and 21 C dew point', () => {
    const pct = calculateSlowdownPctFromInput({
      temp: 28,
      tempUnit: 'C',
      dewPoint: 21,
      dewPointUnit: 'C',
      altitude: 0,
    });
    expect(pct).toBeCloseTo(3.5, 1);

    // 20:00 5K -> 4:29 (269s) for 10-min reps, 4:20 (260s) for 6-min reps
    const seaLevel = getSubTPaces(1200);
    expect(formatPace(seaLevel.rep10min, 'km')).toBe('4:29');
    expect(formatPace(seaLevel.rep6min, 'km')).toBe('4:20');

    const adjusted = applyEnvironmentToPaces(
      { fiveKSeconds: 1200, ...seaLevel },
      pct,
    );
    expect(adjusted.fiveKSeconds).toBe(1200);
    expect(formatPace(adjusted.rep10min, 'km')).toBe('4:38');
    expect(formatPace(adjusted.rep6min, 'km')).toBe('4:29');
  });

  it('produces positive slowdown for 30 C / 21 C dew point and scales monotonically into extreme heat', () => {
    const warm = calculateSlowdownPctFromInput({
      temp: 30,
      dewPoint: 21,
    });
    const extreme = calculateSlowdownPctFromInput({
      temp: 38,
      dewPoint: 28,
    });
    expect(warm).toBeGreaterThan(3.5);
    expect(extreme).toBeGreaterThan(warm);
    expect(extreme).toBeLessThanOrEqual(20);
  });

  it('caps dew point at air temperature for physically impossible inputs', () => {
    const capped = calculateHeatSlowdownPct(15, 30);
    const saturated = calculateHeatSlowdownPct(15, 15);
    expect(capped).toBeCloseTo(saturated, 5);
  });

  it('calculates positive, monotonic altitude slowdown', () => {
    const alt1000 = calculateAltitudeSlowdownPct(1000);
    const alt1800 = calculateAltitudeSlowdownPct(1800);
    const alt3000 = calculateAltitudeSlowdownPct(3000);
    expect(alt1000).toBeGreaterThan(1.5);
    expect(alt1800).toBeGreaterThan(3.5);
    expect(alt1800).toBeLessThan(5.0);
    expect(alt3000).toBeGreaterThan(alt1800);
  });

  it('gives identical results for equivalent C/m and F/ft inputs', () => {
    const metric = calculateSlowdownPctFromInput({
      temp: 30,
      tempUnit: 'C',
      dewPoint: 20,
      dewPointUnit: 'C',
      altitude: 1800,
      altitudeUnit: 'm',
    });
    const imperial = calculateSlowdownPctFromInput({
      temp: celsiusToFahrenheit(30),
      tempUnit: 'F',
      dewPoint: celsiusToFahrenheit(20),
      dewPointUnit: 'F',
      altitude: metersToFeet(1800),
      altitudeUnit: 'ft',
    });
    expect(imperial).toBe(metric);
  });

  it('preserves exact sea-level paces when slowdownPct is 0', () => {
    const seaLevel = { fiveKSeconds: 1200, ...getSubTPaces(1200) };
    expect(adjustPace(269, 0)).toBe(269);
    expect(applyEnvironmentToPaces(seaLevel, 0)).toBe(seaLevel);
  });

  it('scales and preserves stored pace ranges in applyEnvironmentToPaces', () => {
    const base = {
      fiveKSeconds: 1200,
      ...getSubTPaces(1200),
      ranges: {
        rep3min: { minSecPerKm: 245, maxSecPerKm: 255 },
        rep6min: { minSecPerKm: 255, maxSecPerKm: 265 },
        rep10min: { minSecPerKm: 264, maxSecPerKm: 274 },
        easy: { minSecPerKm: 335, maxSecPerKm: 365 },
        marathonPace: { minSecPerKm: 270, maxSecPerKm: 280 },
      },
    };
    const slowdownPct = 4;
    const adjusted = applyEnvironmentToPaces(base, slowdownPct);
    expect(adjusted.ranges).toBeDefined();
    expect(adjusted.ranges?.rep10min.minSecPerKm).toBeCloseTo(264 * 1.04, 6);
    expect(adjusted.ranges?.rep10min.maxSecPerKm).toBeCloseTo(274 * 1.04, 6);
    expect(adjusted.ranges?.easy.minSecPerKm).toBeCloseTo(335 * 1.04, 6);
    expect(adjusted.ranges?.easy.maxSecPerKm).toBeCloseTo(365 * 1.04, 6);

    // getTrainingPaceRanges should keep the scaled stored ranges instead of
    // rebuilding +/-3 s/km or +20 s/km around the adjusted scalars.
    const resolved = getTrainingPaceRanges(adjusted);
    expect(resolved.rep10min).toEqual(adjusted.ranges?.rep10min);
    expect(resolved.easy).toEqual(adjusted.ranges?.easy);

    // Legacy plans without ranges stay undefined.
    const { ranges: _ranges, ...legacyScalars } = getSubTPaces(1200);
    const legacy = { fiveKSeconds: 1200, ...legacyScalars };
    expect(applyEnvironmentToPaces(legacy, slowdownPct).ranges).toBeUndefined();
  });

  it('propagates adjusted paces and ranges into workout exports (ICS, FIT, FIT ZIP)', () => {
    const seaLevelPaces = {
      fiveKSeconds: 1200,
      ...getSubTPaces(1200),
    };
    const baseWithRanges = {
      ...seaLevelPaces,
      ranges: getTrainingPaceRanges(seaLevelPaces),
    };
    const adjusted = applyEnvironmentToPaces(baseWithRanges, 5);
    const weekly = getPlanByHours(6);
    const baseSessions = buildWeeklySchedule(weekly, baseWithRanges, {
      locale: 'en',
      unit: 'km',
      startDate: '2026-07-06',
      weeks: 1,
    });
    const adjSessions = buildWeeklySchedule(weekly, adjusted, {
      locale: 'en',
      unit: 'km',
      startDate: '2026-07-06',
      weeks: 1,
    });

    const baseIcs = generateIcs(baseSessions, {
      scope: '1w',
      unit: 'km',
      locale: 'en',
    });
    const adjIcs = generateIcs(adjSessions, {
      scope: '1w',
      unit: 'km',
      locale: 'en',
    });
    expect(adjIcs).not.toBe(baseIcs);

    const baseWorkout = baseSessions.find((s) => s.workout)?.workout;
    const adjWorkout = adjSessions.find((s) => s.workout)?.workout;
    expect(baseWorkout).toBeDefined();
    expect(adjWorkout).toBeDefined();
    expect(generateFitWorkout(adjWorkout!)).not.toEqual(
      generateFitWorkout(baseWorkout!),
    );
    expect(generateFitZip(adjSessions)).not.toEqual(
      generateFitZip(baseSessions),
    );
  });
});

describe('conditions UserInput hydration and serialization', () => {
  it('returns empty env fields for default conditions', () => {
    expect(conditionsToUserInputFields(createDefaultConditions())).toEqual({
      temp: undefined,
      hum: undefined,
      dew: undefined,
      alt: undefined,
    });
  });

  it('hydrates altitude-only input without disturbing thermal defaults', () => {
    const hydrated = conditionsFromUserInput({ alt: 1800 });
    expect(hydrated.tempC).toBe(DEFAULT_TEMP_C);
    expect(hydrated.dewPointC).toBe(DEFAULT_DEW_POINT_C);
    expect(hydrated.altitudeM).toBe(1800);
    expect(conditionsToUserInputFields(hydrated)).toEqual({
      temp: undefined,
      hum: undefined,
      dew: undefined,
      alt: 1800,
    });
  });

  it('hydrates humidity mode input cleanly', () => {
    const hydrated = conditionsFromUserInput({ temp: 29, hum: 75 });
    expect(hydrated.moistureMode).toBe('hum');
    expect(hydrated.tempC).toBe(29);
    expect(hydrated.humidityPct).toBe(75);
    expect(conditionsToUserInputFields(hydrated)).toEqual({
      temp: 29,
      hum: 75,
      dew: undefined,
      alt: undefined,
    });
  });
});

describe('conditions i18n coverage', () => {
  it('provides non-empty translations for all 7 supported locales', () => {
    const expectedKeys = Object.keys(CONDITIONS_I18N.en).sort();
    for (const locale of locales) {
      const entry = CONDITIONS_I18N[locale];
      expect(entry, locale).toBeDefined();
      expect(Object.keys(entry).sort(), locale).toEqual(expectedKeys);
      for (const [key, value] of Object.entries(entry)) {
        expect(value.trim(), `${locale}.${key}`).not.toBe('');
      }
      expect(entry.slowerBadge, `${locale}.slowerBadge`).toContain('{pct}');
      expect(entry.seaLevelPace, `${locale}.seaLevelPace`).toContain('{pace}');
    }
  });
});
