import { getSubTPaces } from './nsa-pace-table';
import { resolveInitialFormValues } from './form-defaults';
import { parseThresholdPace } from './race-validation';
import {
  calculateVDOTFromThresholdPace,
  calculateTimeFromVDOT,
  formatTime,
} from './vdot';
import { formatPace, KM_PER_MILE } from './paces';
import type { UserInput, TrainingPaces } from '../types';
import {
  computeVdotReportFromPace,
  computeVdotReportFromTime,
  computeVdotReportFromVdot,
  parseVdotInput,
  parseRaceTime,
  parsePaceTime,
  parseCustomDistance,
  resolveDistanceMeters,
  decodeVdotQuery,
  type VdotQueryState,
} from './vdot-report';

export const defaultFitness: VdotQueryState = {
  mode: 'vdot',
  vdot: '40',
  time: '25:00',
  pace: '5:00',
  distance: '5K',
  customUnit: 'km',
  unit: 'km',
};

function planFitness(input: UserInput): VdotQueryState | null {
  const values = resolveInitialFormValues(input);
  const state = { ...defaultFitness, unit: values.unit };
  if (values.inputMode === 'threshold') {
    const pace = parseThresholdPace(values.thresholdPace ?? '');
    if (!pace) return null;
    const perKm =
      pace / (values.thresholdPaceUnit === 'mile' ? KM_PER_MILE : 1);
    state.vdot = calculateVDOTFromThresholdPace(perKm).toFixed(1);
  } else {
    state.mode = 'time';
    state.distance = values.raceDistance;
    state.time = values.raceTime;
    state.customDistance = values.customDistanceRaw;
    state.customUnit = values.customDistanceUnit;
  }
  return builderFitness(state) ? state : null;
}

export function readFitness(
  query: string,
  stored: string | null,
  plan?: UserInput,
) {
  const linked = decodeVdotQuery(new URLSearchParams(query));
  if (linked) return linked;
  const fromPlan = plan && planFitness(plan);
  if (fromPlan) return fromPlan;
  try {
    const saved = JSON.parse(stored ?? 'null');
    if (typeof saved === 'string')
      return decodeVdotQuery(new URLSearchParams(saved)) ?? defaultFitness;
    if (typeof saved?.raceTime === 'string')
      return (
        decodeVdotQuery(
          new URLSearchParams({ d: '5K', t: saved.raceTime, u: saved.unit }),
        ) ?? defaultFitness
      );
  } catch {
    /* Ignore malformed local preferences. */
  }
  return defaultFitness;
}

export function builderFitness(state: VdotQueryState) {
  const { mode, unit, distance, customUnit, time, pace } = state;
  const custom = parseCustomDistance(state.customDistance ?? '');
  const meters = resolveDistanceMeters(distance, custom, customUnit);
  const report =
    mode === 'vdot'
      ? computeVdotReportFromVdot(parseVdotInput(state.vdot) ?? NaN)
      : mode === 'time'
        ? computeVdotReportFromTime(distance, time, custom, customUnit)
        : computeVdotReportFromPace(distance, pace, unit, custom, customUnit);
  if (!report) return null;
  const input: UserInput = { unit, weeklyHours: 6 };
  let seconds = meters ? calculateTimeFromVDOT(report.vdot, meters) : 0;
  let fiveKSeconds = report.equivalents.find(
    (e) => e.distance === '5K',
  )!.seconds;
  if (mode !== 'vdot' && meters) {
    seconds =
      mode === 'time'
        ? parseRaceTime(time)!
        : (parsePaceTime(pace)! * meters) /
          (unit === 'mile' ? 1000 * KM_PER_MILE : 1000);
    if (meters === 5000) fiveKSeconds = seconds;
    input.raceDistance = distance;
    input.raceTime = mode === 'time' ? time : formatTime(seconds);
    if (distance === 'custom') {
      input.customDistance = custom;
      input.customDistanceUnit = customUnit;
    }
  }
  const paces: TrainingPaces = {
    ...getSubTPaces(fiveKSeconds),
    fiveKSeconds,
    marathonPace: report.paces.marathon,
  };
  return {
    report,
    paces,
    input,
    equivalents: {
      vdot: String(report.vdot),
      time: formatTime(seconds),
      pace: meters ? formatPace((seconds * 1000) / meters, unit) : state.pace,
    },
  };
}
