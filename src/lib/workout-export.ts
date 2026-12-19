/**
 * Client-side structured watch workout exporter for Norwegian Singles.
 * Outputs Zwift Run (.zwo) XML files and copyable Intervals.icu workout syntax
 * for each sub-threshold session (rep3min, rep6min, rep10min) and easy run.
 */

import type { TrainingPaces, Unit } from '../types';
import { formatPace } from './paces';
import type {
  DaySession,
  EasySession,
  SubTSession,
  WeeklyPlan,
} from './training-plans';

export type WatchWorkoutScope = 'rep3min' | 'rep6min' | 'rep10min' | 'easy';

export interface WatchWorkoutSpec {
  id: WatchWorkoutScope;
  title: string;
  filename: string;
  targetPaceLabel: string;
  session: SubTSession | EasySession;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Convert a target pace (sec/km) into a Zwift Run speed ratio relative to 5K pace (pace="1").
 * Faster paces yield a higher ratio; 5K pace itself is 1.00.
 */
function toZwiftRunPower(
  targetSecondsPerKm: number,
  fiveKSeconds: number,
): string {
  const fiveKPacePerKm = fiveKSeconds / 5;
  const ratio = clamp(fiveKPacePerKm / targetSecondsPerKm, 0.5, 1.15);
  return ratio.toFixed(2);
}

/**
 * Compute warm-up and cool-down durations (in seconds) for a sub-T session
 * based on totalDurationMin, reps, repDurationMin, and recoverySeconds.
 */
function computeWarmupCooldownSeconds(session: SubTSession): {
  warmupSec: number;
  cooldownSec: number;
} {
  const workSec = session.reps * session.repDurationMin * 60;
  const recoverySec = Math.max(0, session.reps - 1) * session.recoverySeconds;
  const totalSec = session.totalDurationMin * 60;
  const remainingSec = totalSec - workSec - recoverySec;

  if (remainingSec <= 600) {
    return { warmupSec: 300, cooldownSec: 300 };
  }

  const warmupMin = Math.max(5, Math.ceil(remainingSec / 120));
  const cooldownMin = Math.max(
    5,
    Math.floor((remainingSec - warmupMin * 60) / 60),
  );
  return {
    warmupSec: warmupMin * 60,
    cooldownSec: cooldownMin * 60,
  };
}

function formatUnitSuffix(unit: Unit): 'km' | 'mi' {
  return unit === 'km' ? 'km' : 'mi';
}

function formatUnitLabel(unit: Unit): string {
  return unit === 'km' ? 'min/km' : 'min/mi';
}

/**
 * Generate a valid Zwift Run (.zwo) XML file for a sub-threshold or easy session.
 */
export function generateZwoWorkout(
  session: SubTSession | EasySession,
  paces: TrainingPaces,
  unit: Unit,
): string {
  const unitLabel = formatUnitLabel(unit);
  const easyPace = formatPace(paces.easy, unit);
  const easyPower = toZwiftRunPower(paces.easy, paces.fiveKSeconds);

  if (session.kind === 'easy') {
    const name = `Norwegian Singles Easy Run (${session.durationMin} min)`;
    const description = `Easy aerobic run: ${session.durationMin} min @ ${easyPace} ${unitLabel}. Keep effort relaxed and conversational.`;
    const durationSec = session.durationMin * 60;

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<workout_file>',
      '  <author>Norwegian Singles (norwegian-singles.app)</author>',
      `  <name>${escapeXml(name)}</name>`,
      `  <description>${escapeXml(description)}</description>`,
      '  <sportType>run</sportType>',
      '  <tags>',
      '    <tag name="Norwegian Singles" />',
      '    <tag name="Easy" />',
      '  </tags>',
      '  <workout>',
      `    <SteadyState Duration="${durationSec}" Power="${easyPower}" pace="1" />`,
      '  </workout>',
      '</workout_file>',
      '',
    ].join('\n');
  }

  const targetPaceSec = paces[session.paceColumn];
  const targetPace = formatPace(targetPaceSec, unit);
  const onPower = toZwiftRunPower(targetPaceSec, paces.fiveKSeconds);
  const offPower = toZwiftRunPower(paces.easy * 1.12, paces.fiveKSeconds);
  const { warmupSec, cooldownSec } = computeWarmupCooldownSeconds(session);
  const onDuration = session.repDurationMin * 60;
  const offDuration = session.recoverySeconds;

  const name = `Norwegian Singles Sub-T ${session.reps}x${session.repDurationMin}min`;
  const recLabel = session.recoverySecondsMax
    ? `${session.recoverySeconds}-${session.recoverySecondsMax}s`
    : `${session.recoverySeconds}s`;
  const noteSuffix = session.intensityNote
    ? ` Note: ${session.intensityNote}.`
    : '';
  const description = `${session.reps} x ${session.repDurationMin} min @ ${targetPace} ${unitLabel} with ${recLabel} recovery. Warm-up and cool-down @ ${easyPace} ${unitLabel}.${noteSuffix}`;

  const warmupLow = clamp(Number(easyPower) - 0.04, 0.5, 1.0).toFixed(2);
  const cooldownLow = clamp(Number(easyPower) - 0.05, 0.5, 1.0).toFixed(2);

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<workout_file>',
    '  <author>Norwegian Singles (norwegian-singles.app)</author>',
    `  <name>${escapeXml(name)}</name>`,
    `  <description>${escapeXml(description)}</description>`,
    '  <sportType>run</sportType>',
    '  <tags>',
    '    <tag name="Norwegian Singles" />',
    '    <tag name="Sub-Threshold" />',
    '  </tags>',
    '  <workout>',
    `    <Warmup Duration="${warmupSec}" PowerLow="${warmupLow}" PowerHigh="${easyPower}" pace="1" />`,
    `    <IntervalsT Repeat="${session.reps}" OnDuration="${onDuration}" OffDuration="${offDuration}" OnPower="${onPower}" OffPower="${offPower}" pace="1" />`,
    `    <Cooldown Duration="${cooldownSec}" PowerLow="${easyPower}" PowerHigh="${cooldownLow}" pace="1" />`,
    '  </workout>',
    '</workout_file>',
    '',
  ].join('\n');
}

/**
 * Generate copyable Intervals.icu structured workout syntax with exact paces
 * in the selected unit (/km or /mi).
 */
export function generateIntervalsIcuWorkout(
  session: SubTSession | EasySession,
  paces: TrainingPaces,
  unit: Unit,
): string {
  const paceUnit = formatUnitSuffix(unit);
  const easyPace = formatPace(paces.easy, unit);

  if (session.kind === 'easy') {
    return [
      'Easy Run',
      `- ${session.durationMin}m ${easyPace}/${paceUnit} Pace`,
    ].join('\n');
  }

  const targetPace = formatPace(paces[session.paceColumn], unit);
  const { warmupSec, cooldownSec } = computeWarmupCooldownSeconds(session);
  const warmupMin = Math.round(warmupSec / 60);
  const cooldownMin = Math.round(cooldownSec / 60);

  return [
    'Warmup',
    `- ${warmupMin}m ${easyPace}/${paceUnit} Pace`,
    '',
    `Main Set ${session.reps}x`,
    `- ${session.repDurationMin}m ${targetPace}/${paceUnit} Pace`,
    `- ${session.recoverySeconds}s 55% Pace`,
    '',
    'Cooldown',
    `- ${cooldownMin}m ${easyPace}/${paceUnit} Pace`,
  ].join('\n');
}

/**
 * Extract the three sub-threshold workouts (rep10min, rep6min, rep3min)
 * plus a representative easy run from a WeeklyPlan for export UI.
 */
export function getWeeklyWatchWorkouts(
  weeklyPlan: WeeklyPlan,
  paces: TrainingPaces,
  unit: Unit,
): WatchWorkoutSpec[] {
  const unitLabel = formatUnitLabel(unit);
  const subTSessions = weeklyPlan.days.filter(
    (d): d is SubTSession => d.kind === 'subT',
  );

  const subTSpecs: WatchWorkoutSpec[] = subTSessions.map((session) => ({
    id: session.paceColumn,
    title: `${session.reps} × ${session.repDurationMin} min`,
    filename: `nsm-${session.paceColumn}-${session.reps}x${session.repDurationMin}m.zwo`,
    targetPaceLabel: `${formatPace(paces[session.paceColumn], unit)} ${unitLabel}`,
    session,
  }));

  const firstEasy = weeklyPlan.days.find(
    (d): d is EasySession => d.kind === 'easy',
  );
  const fallbackDouble = weeklyPlan.days.find(
    (d): d is Extract<DaySession, { kind: 'double' }> => d.kind === 'double',
  );
  const easySession: EasySession = firstEasy ??
    fallbackDouble?.morning ?? { kind: 'easy', durationMin: 45 };

  const easySpec: WatchWorkoutSpec = {
    id: 'easy',
    title: `Easy ${easySession.durationMin} min`,
    filename: `nsm-easy-${easySession.durationMin}m.zwo`,
    targetPaceLabel: `${formatPace(paces.easy, unit)} ${unitLabel}`,
    session: easySession,
  };

  return [...subTSpecs, easySpec];
}
