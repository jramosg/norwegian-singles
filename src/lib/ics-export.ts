/**
 * Client-side RFC 5545 (.ics) calendar exporter for Norwegian Singles.
 * Supports repeatable weekly plans and dated 15-week marathon builds.
 */

import type { TrainingPaces, Unit } from '../types';
import { formatPace } from './paces';
import type { DaySession, SubTSession, WeeklyPlan } from './training-plans';
import {
  MARATHON_BUILD,
  getMarathonSpecificDurationMin,
  getWeekStartDate,
  type MarathonBuildDay,
} from './marathon-build';

export interface WeeklyIcsOptions {
  /** Monday to start the schedule on. Defaults to the next Monday (or today if Monday). */
  startDate?: Date;
  /** Number of weekly repetitions (defaults to 6 for an NSM 6-week block). */
  repeatWeeks?: number;
  /** Fixed DTSTAMP for deterministic output in tests. */
  dtStamp?: Date;
}

export interface MarathonIcsOptions {
  /** Fixed DTSTAMP for deterministic output in tests. */
  dtStamp?: Date;
}

const CRLF = '\r\n';
const encoder = new TextEncoder();

/** Format a local Date as YYYYMMDD for VALUE=DATE properties. */
function formatDateYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/** Format a Date as UTC YYYYMMDDTHHMMSSZ for DTSTAMP. */
function formatUtcTimestamp(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

/** Add days to a local Date without DST drift. */
function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Return today if Monday, otherwise the upcoming Monday. */
export function getNextMonday(from: Date = new Date()): Date {
  const base = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const day = base.getDay(); // 0=Sun, 1=Mon, ...
  const offset = day === 1 ? 0 : (8 - day) % 7;
  return addDays(base, offset);
}

/** Escape text values per RFC 5545 Section 3.3.11. */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/** Fold a single iCalendar content line to <= 75 UTF-8 octets per RFC 5545 Section 3.1. */
export function foldIcsLine(line: string): string {
  if (encoder.encode(line).length <= 75) return line;

  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  // First line allows 75 octets; continuation lines start with a single space (1 octet), leaving 74.
  let limit = 75;

  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    if (currentBytes + charBytes > limit && current.length > 0) {
      chunks.push(current);
      current = char;
      currentBytes = charBytes;
      limit = 74;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks.join(`${CRLF} `);
}

function formatUnitLabel(unit: Unit): string {
  return unit === 'km' ? 'min/km' : 'min/mi';
}

function formatRecovery(sec: number, secMax?: number): string {
  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const r = s % 60;
    if (m === 0) return `${r}s`;
    if (r === 0) return `${m} min`;
    return `${m}:${String(r).padStart(2, '0')}`;
  };
  return secMax ? `${fmt(sec)}-${fmt(secMax)}` : fmt(sec);
}

function formatDistanceLabel(distanceM: number): string {
  if (distanceM === 42195) return '42.2 km';
  if (distanceM === 21097 || distanceM === 21097.5) return '21.1 km';
  if (distanceM >= 1000) {
    const km = distanceM / 1000;
    return `${Number.isInteger(km) ? km : km.toFixed(1)} km`;
  }
  return `${distanceM} m`;
}

function buildVEvent(params: {
  uid: string;
  dtStamp: string;
  date: Date;
  summary: string;
  description: string;
  rrule?: string;
}): string[] {
  const startYmd = formatDateYmd(params.date);
  const endYmd = formatDateYmd(addDays(params.date, 1));
  const lines = [
    'BEGIN:VEVENT',
    `UID:${params.uid}`,
    `DTSTAMP:${params.dtStamp}`,
    `DTSTART;VALUE=DATE:${startYmd}`,
    `DTEND;VALUE=DATE:${endYmd}`,
    `SUMMARY:${escapeIcsText(params.summary)}`,
    `DESCRIPTION:${escapeIcsText(params.description)}`,
  ];
  if (params.rrule) {
    lines.push(`RRULE:${params.rrule}`);
  }
  lines.push('END:VEVENT');
  return lines;
}

function describeWeeklySession(
  session: DaySession,
  paces: TrainingPaces,
  unit: Unit,
): { summary: string; description: string } | null {
  if (session.kind === 'rest') return null;

  const unitLabel = formatUnitLabel(unit);
  const easyPace = `${formatPace(paces.easy, unit)} ${unitLabel}`;

  if (session.kind === 'easy') {
    return {
      summary: `Easy Run - ${session.durationMin} min`,
      description: `Easy aerobic run (${session.durationMin} min)\nTarget pace: ${easyPace}\nNorwegian Singles Planner (norwegian-singles.app)`,
    };
  }

  if (session.kind === 'double') {
    const total = session.morning.durationMin + session.afternoon.durationMin;
    return {
      summary: `Double Easy Run - ${session.morning.durationMin} + ${session.afternoon.durationMin} min`,
      description: `Morning: ${session.morning.durationMin} min easy\nAfternoon: ${session.afternoon.durationMin} min easy\nTotal: ${total} min @ ${easyPace}\nNorwegian Singles Planner (norwegian-singles.app)`,
    };
  }

  const s: SubTSession = session;
  const targetPace = `${formatPace(paces[s.paceColumn], unit)} ${unitLabel}`;
  const rec = formatRecovery(s.recoverySeconds, s.recoverySecondsMax);
  const lines = [
    `Sub-threshold workout: ${s.reps} x ${s.repDurationMin} min @ ${targetPace}`,
    `Recovery: ${rec} between reps`,
    `Total duration: ${s.totalDurationMin} min (warm-up and cool-down included @ ${easyPace})`,
  ];
  if (s.intensityNote) {
    lines.push(`Note: ${s.intensityNote}`);
  }
  lines.push('Norwegian Singles Planner (norwegian-singles.app)');

  return {
    summary: `Sub-T: ${s.reps} x ${s.repDurationMin} min @ ${targetPace}`,
    description: lines.join('\n'),
  };
}

function describeMarathonDay(
  weekNumber: number,
  weekLabel: string,
  day: MarathonBuildDay,
  paces: TrainingPaces,
  unit: Unit,
): { summary: string; description: string } | null {
  if (day.kind === 'rest') return null;

  const unitLabel = formatUnitLabel(unit);
  const easyPace = `${formatPace(paces.easy, unit)} ${unitLabel}`;
  const prefix = `W${weekNumber}`;

  if (day.kind === 'easy') {
    const distPart = day.distanceLabel ? ` (${day.distanceLabel})` : '';
    return {
      summary: `${prefix} Easy Run - ${day.durationMin} min${distPart}`,
      description: `Week ${weekNumber}: ${weekLabel}\nEasy run: ${day.durationMin} min${distPart}\nTarget pace: ${easyPace}\nNorwegian Singles Planner (norwegian-singles.app)`,
    };
  }

  if (day.kind === 'subT') {
    const targetPace = `${formatPace(paces[day.paceColumn], unit)} ${unitLabel}`;
    const dist = formatDistanceLabel(day.distanceM);
    const repLabel = day.reps === 1 ? dist : `${day.reps} x ${dist}`;
    const recLine =
      day.recoverySeconds > 0
        ? `Recovery: ${formatRecovery(day.recoverySeconds)}`
        : 'Continuous effort (no rest)';
    return {
      summary: `${prefix} Sub-T: ${repLabel} @ ${targetPace}`,
      description: `Week ${weekNumber}: ${weekLabel}\nWorkout: ${repLabel} @ ${targetPace}\n${recLine}\nTotal duration: ${day.totalDurationMin} min (WU+CD @ ${easyPace})\nNorwegian Singles Planner (norwegian-singles.app)`,
    };
  }

  if (day.kind === 'marathon_specific') {
    const mpPace = `${formatPace(paces.marathonPace, unit)} ${unitLabel}`;
    const dist = formatDistanceLabel(day.distanceM);
    const repLabel = day.reps === 1 ? dist : `${day.reps} x ${dist}`;
    const totalDuration = getMarathonSpecificDurationMin(
      day,
      paces.marathonPace,
    );
    const lines = [
      `Week ${weekNumber}: ${weekLabel}`,
      `Marathon-specific workout: ${repLabel} @ ${mpPace} (MP)`,
      day.recoverySeconds > 0
        ? `Recovery: ${formatRecovery(day.recoverySeconds)}`
        : 'No rest between bouts',
      `Estimated total duration: ${totalDuration} min`,
    ];
    if (day.paceNote) {
      lines.push(`Note: ${day.paceNote}`);
    }
    lines.push('Norwegian Singles Planner (norwegian-singles.app)');
    return {
      summary: `${prefix} Marathon Specific: ${repLabel} @ ${mpPace}`,
      description: lines.join('\n'),
    };
  }

  const dist = formatDistanceLabel(day.distanceM);
  const lines = [
    `Week ${weekNumber}: ${weekLabel}`,
    `Race: ${day.raceName} (${dist})`,
  ];
  if (day.distanceM === 42195) {
    lines.push(
      `Goal marathon pace: ${formatPace(paces.marathonPace, unit)} ${unitLabel}`,
    );
  }
  if (day.alternativeNote) {
    lines.push(`Alternative: ${day.alternativeNote}`);
  }
  lines.push('Norwegian Singles Planner (norwegian-singles.app)');

  return {
    summary: `${prefix} Race: ${day.raceName}`,
    description: lines.join('\n'),
  };
}

/**
 * Generate an RFC 5545 `.ics` calendar string for a weekly NSM training plan.
 */
export function generateWeeklyPlanIcs(
  weeklyPlan: WeeklyPlan,
  paces: TrainingPaces,
  unit: Unit,
  options: WeeklyIcsOptions = {},
): string {
  const startDate = options.startDate
    ? new Date(
        options.startDate.getFullYear(),
        options.startDate.getMonth(),
        options.startDate.getDate(),
      )
    : getNextMonday();
  const repeatWeeks = options.repeatWeeks ?? 6;
  const dtStamp = formatUtcTimestamp(options.dtStamp ?? new Date());
  const rrule =
    repeatWeeks > 1
      ? `FREQ=WEEKLY;COUNT=${Math.round(repeatWeeks)}`
      : undefined;

  const rawLines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Norwegian Singles//Training Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`Norwegian Singles (${weeklyPlan.label})`)}`,
  ];

  weeklyPlan.days.forEach((session, dayIndex) => {
    const info = describeWeeklySession(session, paces, unit);
    if (!info) return;

    const eventDate = addDays(startDate, dayIndex);
    const uid = `nsm-weekly-${weeklyPlan.hours}h-d${dayIndex}-${formatDateYmd(eventDate)}@norwegian-singles.app`;
    rawLines.push(
      ...buildVEvent({
        uid,
        dtStamp,
        date: eventDate,
        summary: info.summary,
        description: info.description,
        rrule,
      }),
    );
  });

  rawLines.push('END:VCALENDAR');
  return rawLines.map(foldIcsLine).join(CRLF) + CRLF;
}

/**
 * Generate an RFC 5545 `.ics` calendar string for the dated 15-week marathon build.
 */
export function generateMarathonBuildIcs(
  marathonDateStr: string,
  paces: TrainingPaces,
  unit: Unit,
  options: MarathonIcsOptions = {},
): string {
  const dtStamp = formatUtcTimestamp(options.dtStamp ?? new Date());

  const rawLines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Norwegian Singles//15-Week Marathon Build//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`Norwegian Singles Marathon Build (${marathonDateStr})`)}`,
  ];

  for (const week of MARATHON_BUILD) {
    const weekStart = getWeekStartDate(marathonDateStr, week.weekNumber);
    if (!weekStart) continue;
    week.days.forEach((day, dayIndex) => {
      const info = describeMarathonDay(
        week.weekNumber,
        week.label,
        day,
        paces,
        unit,
      );
      if (!info) return;

      const eventDate = addDays(weekStart, dayIndex);
      const uid = `nsm-marathon-${marathonDateStr}-w${week.weekNumber}-d${dayIndex}@norwegian-singles.app`;
      rawLines.push(
        ...buildVEvent({
          uid,
          dtStamp,
          date: eventDate,
          summary: info.summary,
          description: info.description,
        }),
      );
    });
  }

  rawLines.push('END:VCALENDAR');
  return rawLines.map(foldIcsLine).join(CRLF) + CRLF;
}

/** Trigger a client-side file download from a text payload. */
export function downloadTextFile(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}
