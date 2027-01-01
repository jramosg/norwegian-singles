/**
 * Pure environmental pace-adjustment calculations (heat, humidity/dew point, altitude).
 *
 * Models follow established running physiology references:
 * - Heat + humidity: combined temperature + dew point (°F) piecewise adjustment
 *   (Maximum Performance Running / Sweetspot.run / RunnersConnect heat charts).
 * - Psychrometrics: Alduchov & Eskridge (1996) Magnus-Tetens approximation.
 * - Altitude: Jack Daniels / Péronnet et al. (1991) aerobic elevation slowdown.
 *
 * Neutral defaults (15 °C, 50% RH / ~5 °C dew point, 0 m) return strictly 0%.
 */

import type {
  EnvironmentConditions,
  PaceRange,
  TrainingPaces,
  UserInput,
} from '../types';

export const DEFAULT_TEMP_C = 15;
export const DEFAULT_HUMIDITY_PCT = 50;
export const DEFAULT_DEW_POINT_C = 5;
export const DEFAULT_ALTITUDE_M = 0;

export const MIN_TEMP_C = 0;
export const MAX_TEMP_C = 40;
export const MIN_DEW_POINT_C = -5;
export const MAX_DEW_POINT_C = 30;
export const MIN_HUMIDITY_PCT = 10;
export const MAX_HUMIDITY_PCT = 100;
export const MIN_ALTITUDE_M = 0;
export const MAX_ALTITUDE_M = 3000;

const MAGNUS_A = 17.625;
const MAGNUS_B = 243.04;
const METERS_PER_FOOT = 0.3048;

export function createDefaultConditions(): EnvironmentConditions {
  return {
    tempC: DEFAULT_TEMP_C,
    moistureMode: 'dew',
    dewPointC: DEFAULT_DEW_POINT_C,
    humidityPct: DEFAULT_HUMIDITY_PCT,
    altitudeM: DEFAULT_ALTITUDE_M,
  };
}

export function celsiusToFahrenheit(c: number): number {
  return (c * 9) / 5 + 32;
}

export function fahrenheitToCelsius(f: number): number {
  return ((f - 32) * 5) / 9;
}

export function metersToFeet(m: number): number {
  return m / METERS_PER_FOOT;
}

export function feetToMeters(ft: number): number {
  return ft * METERS_PER_FOOT;
}

/**
 * Compute dew point (°C) from air temperature (°C) and relative humidity (%).
 */
export function dewPointFromHumidity(
  tempC: number,
  humidityPct: number,
): number {
  const rh = Math.min(100, Math.max(1, humidityPct));
  const alpha = Math.log(rh / 100) + (MAGNUS_A * tempC) / (MAGNUS_B + tempC);
  return (MAGNUS_B * alpha) / (MAGNUS_A - alpha);
}

/**
 * Compute relative humidity (%) from air temperature (°C) and dew point (°C).
 */
export function humidityFromDewPoint(tempC: number, dewPointC: number): number {
  const effectiveDew = Math.min(dewPointC, tempC);
  const rh =
    100 *
    Math.exp(
      (MAGNUS_A * effectiveDew) / (MAGNUS_B + effectiveDew) -
        (MAGNUS_A * tempC) / (MAGNUS_B + tempC),
    );
  return Math.min(100, Math.max(0, rh));
}

// Piecewise linear breakpoints for (tempF + dewPointF) -> slowdown percentage.
// Anchored to classic running heat + dew point tables:
//   <= 100 °F (e.g. 15 °C + 50% RH = 99.3 °F): 0%
//   152.2 °F (28 °C + 21 °C dew point): ~3.5%
//   180 °F (extreme heat/humidity): 9.0%
const HEAT_BREAKPOINTS: readonly [number, number][] = [
  [100, 0],
  [110, 0.5],
  [120, 1.0],
  [130, 1.75],
  [140, 2.5],
  [150, 3.25],
  [160, 4.5],
  [170, 6.5],
  [180, 9.0],
  [190, 12.0],
];

/**
 * Calculate heat & humidity slowdown percentage (non-negative).
 * Dew point is physically capped at air temperature (100% RH).
 */
export function calculateHeatSlowdownPct(
  tempC: number,
  dewPointC: number,
): number {
  const effectiveDewC = Math.min(dewPointC, tempC);
  const combinedF =
    celsiusToFahrenheit(tempC) + celsiusToFahrenheit(effectiveDewC);

  if (combinedF <= HEAT_BREAKPOINTS[0][0]) return 0;

  for (let i = 0; i < HEAT_BREAKPOINTS.length - 1; i++) {
    const [x0, y0] = HEAT_BREAKPOINTS[i];
    const [x1, y1] = HEAT_BREAKPOINTS[i + 1];
    if (combinedF <= x1) {
      const t = (combinedF - x0) / (x1 - x0);
      return y0 + t * (y1 - y0);
    }
  }

  const [lastX, lastY] = HEAT_BREAKPOINTS[HEAT_BREAKPOINTS.length - 1];
  return Math.min(20, lastY + (combinedF - lastX) * 0.3);
}

/**
 * Calculate elevation slowdown percentage (non-negative).
 * Smooth quadratic curve matching Daniels/Péronnet endurance running models:
 *   0 m -> 0%, 1000 m -> 1.9%, 1800 m -> 4.1%, 2400 m -> 6.2%, 3000 m -> 8.7%.
 */
export function calculateAltitudeSlowdownPct(altitudeM: number): number {
  if (!Number.isFinite(altitudeM) || altitudeM <= 0) return 0;
  const altKm = altitudeM / 1000;
  return 1.4 * altKm + 0.5 * altKm * altKm;
}

export interface EnvironmentInput {
  temp: number;
  tempUnit?: 'C' | 'F';
  humidityPct?: number;
  dewPoint?: number;
  dewPointUnit?: 'C' | 'F';
  altitude?: number;
  altitudeUnit?: 'm' | 'ft';
}

/**
 * Calculate combined percentage pace slowdown from flexible unit inputs.
 * Returns a non-negative percentage (e.g. 3.5 for +3.5% slower).
 */
export function calculateSlowdownPctFromInput(input: EnvironmentInput): number {
  const tempC =
    input.tempUnit === 'F' ? fahrenheitToCelsius(input.temp) : input.temp;

  let dewPointC: number;
  if (input.dewPoint !== undefined) {
    dewPointC =
      input.dewPointUnit === 'F'
        ? fahrenheitToCelsius(input.dewPoint)
        : input.dewPoint;
  } else if (input.humidityPct !== undefined) {
    dewPointC = dewPointFromHumidity(tempC, input.humidityPct);
  } else {
    dewPointC = dewPointFromHumidity(tempC, DEFAULT_HUMIDITY_PCT);
  }

  const altitudeM =
    input.altitude === undefined
      ? 0
      : input.altitudeUnit === 'ft'
        ? feetToMeters(input.altitude)
        : input.altitude;

  const heatPct = calculateHeatSlowdownPct(tempC, dewPointC);
  const altPct = calculateAltitudeSlowdownPct(altitudeM);

  const combinedFactor = (1 + heatPct / 100) * (1 + altPct / 100);
  const raw = (combinedFactor - 1) * 100;
  return Math.max(0, Math.round(raw * 10) / 10);
}

/**
 * Calculate combined percentage pace slowdown from canonical EnvironmentConditions.
 */
export function calculateEnvironmentSlowdownPct(
  conditions: EnvironmentConditions,
): number {
  const dewPointC =
    conditions.moistureMode === 'hum'
      ? dewPointFromHumidity(conditions.tempC, conditions.humidityPct)
      : conditions.dewPointC;

  return calculateSlowdownPctFromInput({
    temp: conditions.tempC,
    tempUnit: 'C',
    dewPoint: dewPointC,
    dewPointUnit: 'C',
    altitude: conditions.altitudeM,
    altitudeUnit: 'm',
  });
}

/**
 * Apply a percentage slowdown to a pace in seconds per km.
 * Returns the exact sea-level pace when slowdownPct <= 0.
 */
export function adjustPace(secondsPerKm: number, slowdownPct: number): number {
  if (!Number.isFinite(slowdownPct) || slowdownPct <= 0) return secondsPerKm;
  return secondsPerKm * (1 + slowdownPct / 100);
}

export function adjustPaceRange(
  range: PaceRange,
  slowdownPct: number,
): PaceRange {
  return {
    minSecPerKm: adjustPace(range.minSecPerKm, slowdownPct),
    maxSecPerKm: adjustPace(range.maxSecPerKm, slowdownPct),
  };
}

/**
 * Apply environmental slowdown to TrainingPaces while preserving sea-level fiveKSeconds
 * and scaling stored pace ranges when present.
 */
export function applyEnvironmentToPaces(
  paces: TrainingPaces,
  slowdownPct: number,
): TrainingPaces {
  if (!Number.isFinite(slowdownPct) || slowdownPct <= 0) return paces;
  return {
    fiveKSeconds: paces.fiveKSeconds,
    rep3min: adjustPace(paces.rep3min, slowdownPct),
    rep6min: adjustPace(paces.rep6min, slowdownPct),
    rep10min: adjustPace(paces.rep10min, slowdownPct),
    easy: adjustPace(paces.easy, slowdownPct),
    marathonPace: adjustPace(paces.marathonPace, slowdownPct),
    ...(paces.ranges
      ? {
          ranges: {
            rep3min: adjustPaceRange(paces.ranges.rep3min, slowdownPct),
            rep6min: adjustPaceRange(paces.ranges.rep6min, slowdownPct),
            rep10min: adjustPaceRange(paces.ranges.rep10min, slowdownPct),
            easy: adjustPaceRange(paces.ranges.easy, slowdownPct),
            marathonPace: adjustPaceRange(
              paces.ranges.marathonPace,
              slowdownPct,
            ),
          },
        }
      : {}),
  };
}

/**
 * Check whether conditions match the neutral sea-level defaults.
 */
export function isDefaultConditions(
  conditions: EnvironmentConditions,
): boolean {
  const tempDefault = Math.abs(conditions.tempC - DEFAULT_TEMP_C) < 0.05;
  const altDefault = Math.abs(conditions.altitudeM - DEFAULT_ALTITUDE_M) < 1;
  const moistureDefault =
    conditions.moistureMode === 'hum'
      ? Math.abs(conditions.humidityPct - DEFAULT_HUMIDITY_PCT) < 0.5
      : Math.abs(conditions.dewPointC - DEFAULT_DEW_POINT_C) < 0.5;
  return tempDefault && altDefault && moistureDefault;
}

/**
 * Hydrate EnvironmentConditions from optional UserInput environmental fields.
 */
export function conditionsFromUserInput(
  input: Pick<UserInput, 'temp' | 'hum' | 'dew' | 'alt'>,
): EnvironmentConditions {
  const tempC = input.temp ?? DEFAULT_TEMP_C;
  const altitudeM = input.alt ?? DEFAULT_ALTITUDE_M;

  if (input.dew !== undefined) {
    return {
      tempC,
      moistureMode: 'dew',
      dewPointC: input.dew,
      humidityPct: Math.round(humidityFromDewPoint(tempC, input.dew)),
      altitudeM,
    };
  }

  if (input.hum !== undefined) {
    return {
      tempC,
      moistureMode: 'hum',
      dewPointC: Math.round(dewPointFromHumidity(tempC, input.hum)),
      humidityPct: input.hum,
      altitudeM,
    };
  }

  return {
    tempC,
    moistureMode: 'dew',
    dewPointC: Math.round(dewPointFromHumidity(tempC, DEFAULT_HUMIDITY_PCT)),
    humidityPct: DEFAULT_HUMIDITY_PCT,
    altitudeM,
  };
}

/**
 * Convert EnvironmentConditions back into optional UserInput query fields.
 * Returns all-undefined fields when conditions are at neutral sea-level defaults.
 */
export function conditionsToUserInputFields(
  conditions: EnvironmentConditions,
): Pick<UserInput, 'temp' | 'hum' | 'dew' | 'alt'> {
  if (isDefaultConditions(conditions)) {
    return {
      temp: undefined,
      hum: undefined,
      dew: undefined,
      alt: undefined,
    };
  }

  const tempChanged = Math.abs(conditions.tempC - DEFAULT_TEMP_C) >= 0.05;
  const moistureChanged =
    conditions.moistureMode === 'hum'
      ? Math.abs(conditions.humidityPct - DEFAULT_HUMIDITY_PCT) >= 0.5
      : Math.abs(conditions.dewPointC - DEFAULT_DEW_POINT_C) >= 0.5;
  const altChanged = conditions.altitudeM > 0;

  const includeThermal = tempChanged || moistureChanged;

  return {
    temp: includeThermal ? Math.round(conditions.tempC * 10) / 10 : undefined,
    dew:
      includeThermal && conditions.moistureMode === 'dew'
        ? Math.round(conditions.dewPointC * 10) / 10
        : undefined,
    hum:
      includeThermal && conditions.moistureMode === 'hum'
        ? Math.round(conditions.humidityPct)
        : undefined,
    alt: altChanged ? Math.round(conditions.altitudeM) : undefined,
  };
}
