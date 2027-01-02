import { computeWeeklyVolume } from '../weekly-volume';
import { encodePlanInput, decodePlanInput } from '../plan-url';
import { createPlan } from '../plan-generator';
import { describe, expect, it } from 'vitest';
import type { Locale, TrainingPaces } from '../../types';
import { locales, t } from '../../i18n/ui';
import {
  formatPaceRange,
  formatSpeedRange,
  getEasyPaceRange,
  getSubTPaceRange,
} from '../paces';
import {
  applySubTModeToWeeklyPlan,
  buildAdaptedWeeklyPlan,
  getPlanByHours,
  type SubTSession,
} from '../training-plans';
import {
  REVERSE_TAPER_10K,
  REVERSE_TAPER_HALF,
  TAPER_10K,
  TAPER_HALF,
} from '../tapering';
import {
  buildMarathonPlan,
  getBuildStartDate,
  getSubTDurationMin,
  getTimedMarathonWorkOptions,
  getWeekDurationMin,
  type MBMarathonSpecificDay,
  type MBSubTDay,
} from '../marathon-build';
import { buildPlanUrl } from '../plan-url';
import { estimateMarathonSessionDistanceKm } from '../weekly-volume';
import {
  addDays,
  buildIntervalsIcuEvents,
  buildMarathonSchedule,
  buildSubTStructuredWorkout,
  buildTaperSchedule,
  buildWeeklySchedule,
  buildCustomWorkout,
  buildWorkoutEntryFilename,
  foldIcsLine,
  formatIsoDate,
  generateCsv,
  generateFitWorkout,
  generateFitZip,
  generateIcs,
  generateIntervalsIcuSchedule,
  generateIntervalsIcuWorkout,
  generateZwo,
  generateZwoZip,
  getSessionStepBreakdown,
  getUpcomingMonday,
  selectPrimaryWorkoutForZwo,
  splitWarmupCooldownSec,
} from '../workout-export';
import {
  FIT_DURATION_DISTANCE,
  FIT_DURATION_REPEAT_UNTIL_STEPS_CMPLT,
  FIT_DURATION_TIME,
  FIT_INTENSITY_ACTIVE,
  FIT_INTENSITY_COOLDOWN,
  FIT_INTENSITY_REST,
  FIT_INTENSITY_WARMUP,
  FIT_TARGET_OPEN,
  FIT_TARGET_SPEED,
  fitCrc16,
  paceSecPerKmToMmPerSec,
  paceToSpeedRangeMmPerSec,
} from '../fit-workout';
import { crc32 } from '../zip-writer';

const SAMPLE_PACES: TrainingPaces = {
  fiveKSeconds: 20 * 60, // 20:00 5K
  rep3min: 247, // 4:07/km
  rep6min: 260, // 4:20/km
  rep10min: 269, // 4:29/km
  easy: 326, // 5:26/km
  marathonPace: 274, // 4:34/km
};

describe('date helpers', () => {
  it('computes upcoming Monday accurately', () => {
    expect(getUpcomingMonday(new Date(2026, 11, 21))).toBe('2026-12-21'); // Mon -> same day
    expect(getUpcomingMonday(new Date(2026, 11, 18))).toBe('2026-12-21'); // Fri -> +3d
    expect(getUpcomingMonday(new Date(2026, 11, 20))).toBe('2026-12-21'); // Sun -> +1d
  });

  it('adds days cleanly across month and year boundaries', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(addDays('2026-02-27', 3)).toBe('2026-03-02');
  });
});

describe('weekly plan schedules (regular, gateway, and double easy days)', () => {
  it('builds a 1-week and 6-week schedule for 6 h/week', () => {
    const plan6h = getPlanByHours(6);
    const oneWeek = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    expect(oneWeek).toHaveLength(7);
    expect(oneWeek[0].date).toBe('2026-12-21');
    expect(oneWeek[6].date).toBe('2026-12-27');
    expect(oneWeek.filter((s) => s.kind === 'subT')).toHaveLength(3);

    const sixWeeks = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 6,
      unit: 'km',
      locale: 'en',
    });
    expect(sixWeeks).toHaveLength(42);
    expect(sixWeeks[0].week).toBe(1);
    expect(sixWeeks[41].week).toBe(6);
    expect(sixWeeks[41].date).toBe('2027-01-31');
  });

  it('splits double easy days into separate AM and PM sessions for 9 h/week', () => {
    const plan9h = getPlanByHours(9);
    const sessions = buildWeeklySchedule(plan9h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    // 9 h/week has 3 double days (Wed, Fri, Sun) -> 7 + 3 = 10 sessions
    expect(sessions).toHaveLength(10);
    const wedSessions = sessions.filter((s) => s.dayOfWeek === 'wednesday');
    expect(wedSessions).toHaveLength(2);
    expect(wedSessions[0].slot).toBe('AM');
    expect(wedSessions[1].slot).toBe('PM');
    expect(wedSessions[0].date).toBe(wedSessions[1].date);
  });

  it('preserves rest days and gateway intensity notes on 4.5 h/week', () => {
    const plan45 = getPlanByHours(4.5);
    const sessions = buildWeeklySchedule(plan45, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    expect(sessions[0].kind).toBe('rest');
    expect(sessions[1].kind).toBe('subT');
    expect(sessions[1].notes).toContain('gateway intensity');
  });
});

describe('taper schedules', () => {
  it('builds structured taper and reverse-taper schedules for 10K and Half', () => {
    const plan6h = getPlanByHours(6);
    for (const taperPlan of [
      TAPER_10K,
      TAPER_HALF,
      REVERSE_TAPER_10K,
      REVERSE_TAPER_HALF,
    ]) {
      const sessions = buildTaperSchedule(taperPlan, plan6h, SAMPLE_PACES, {
        startDate: '2026-12-21',
        unit: 'km',
        locale: 'en',
      });
      expect(sessions).toHaveLength(7);
      expect(sessions[0].date).toBe('2026-12-21');
      expect(sessions[6].date).toBe('2026-12-27');
      const subTs = sessions.filter((s) => s.kind === 'subT');
      expect(subTs.length).toBeGreaterThan(0);
      for (const s of subTs) {
        expect(s.workout).toBeDefined();
        expect(s.workout!.warmupSec).toBeGreaterThan(0);
        expect(s.workout!.cooldownSec).toBeGreaterThan(0);
      }
    }
  });
});

describe('15-week marathon build schedule', () => {
  it('generates all 15 dated weeks ending on marathon Sunday', () => {
    const marathonDate = '2027-04-18'; // Sunday
    const buildStart = getBuildStartDate(marathonDate);
    expect(buildStart).not.toBeNull();
    const expectedStart = formatIsoDate(buildStart!);
    const sessions = buildMarathonSchedule(SAMPLE_PACES, {
      marathonDate,
      unit: 'km',
      locale: 'en',
    });

    expect(sessions).toHaveLength(15 * 7);
    expect(sessions[0].date).toBe(expectedStart);
    expect(sessions[0].week).toBe(1);
    const last = sessions[sessions.length - 1];
    expect(last.week).toBe(15);
    expect(last.date).toBe(marathonDate);
    expect(last.kind).toBe('race');
    expect(last.title).toContain('Marathon');

    // Includes Sub-T and marathon-specific structured workouts
    const subT = sessions.filter((s) => s.kind === 'subT');
    const mpSpecific = sessions.filter((s) => s.kind === 'marathon_specific');
    expect(subT.length).toBeGreaterThan(20);
    expect(mpSpecific.length).toBeGreaterThanOrEqual(7);
    expect(mpSpecific[0].workout?.repDistanceM).toBe(5000);
  });
});

describe('RFC 5545 .ics export', () => {
  it('produces valid CRLF endings, <=75-octet folded lines, and deterministic UIDs', () => {
    const plan9h = getPlanByHours(9);
    const sessions = buildWeeklySchedule(plan9h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 2,
      unit: 'km',
      locale: 'en',
    });

    const ics1 = generateIcs(sessions, {
      scope: '6w',
      unit: 'km',
      locale: 'en',
    });
    const ics2 = generateIcs(sessions, {
      scope: '6w',
      unit: 'km',
      locale: 'en',
    });

    // Deterministic output & UIDs
    expect(ics1.match(/^UID:.+$/gm)).toEqual(ics2.match(/^UID:.+$/gm));

    // Strictly CRLF line endings (no bare LF)
    expect(ics1.endsWith('\r\n')).toBe(true);
    expect(ics1.replace(/\r\n/g, '')).not.toContain('\n');

    // Every line <= 75 UTF-8 octets
    const encoder = new TextEncoder();
    const rawLines = ics1.split('\r\n');
    for (const line of rawLines) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    }

    expect(ics1).toContain('BEGIN:VCALENDAR');
    expect(ics1).toContain('END:VCALENDAR');
    // 10 sessions/week * 2 weeks = 20 VEVENTs (including AM/PM double days)
    expect(ics1.match(/BEGIN:VEVENT/g)).toHaveLength(20);
    // Unique UIDs even for double days on the same date
    const uids = [...ics1.matchAll(/^UID:(.+)$/gm)].map((m) => m[1]);
    expect(new Set(uids).size).toBe(20);
  });

  it('folds multi-byte UTF-8 Korean lines without exceeding 75 octets', () => {
    const longKo = `SUMMARY:${'서브스레숄드 훈련 세션 '.repeat(10)}`;
    const folded = foldIcsLine(longKo);
    const encoder = new TextEncoder();
    for (const part of folded.split('\r\n')) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }
    // Unfolding recovers the exact original string
    expect(folded.replace(/\r\n /g, '')).toBe(longKo);
  });

  it('uses localized marathon.calendarName for marathon build calendars', () => {
    const sessions = buildMarathonSchedule(SAMPLE_PACES, {
      marathonDate: '2027-04-18',
      unit: 'km',
      locale: 'es',
    });
    const ics = generateIcs(sessions, {
      scope: 'marathon_15w',
      unit: 'km',
      locale: 'es',
    });
    expect(ics).toContain(`X-WR-CALNAME:${t('es', 'marathon.calendarName')}`);
  });

  it('adds URL:https://norwegian-singles.app to every VEVENT and support attribution only to milestone events', () => {
    const plan6h = getPlanByHours(6);
    const oneWeek = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const ics1w = generateIcs(oneWeek, {
      scope: '1w',
      unit: 'km',
      locale: 'en',
    });
    const unfolded1w = ics1w.replace(/\r\n /g, '');
    const events1w = unfolded1w.split('BEGIN:VEVENT').slice(1);
    expect(events1w).toHaveLength(7);

    // Every VEVENT has RFC 5545 URL property
    for (const ev of events1w) {
      expect(ev).toContain('URL:https://norwegian-singles.app\r\n');
    }

    // 1-week plan: only first (0) and last (6) are milestone events
    expect(events1w[0]).toContain('buymeacoffee.com/jramosg');
    expect(events1w[6]).toContain('buymeacoffee.com/jramosg');
    for (let i = 1; i <= 5; i++) {
      expect(events1w[i]).not.toContain('buymeacoffee.com/jramosg');
    }

    // Multi-week plan (6 weeks): first session + last session of each week (6 weekly summary days)
    const sixWeeks = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 6,
      unit: 'km',
      locale: 'en',
    });
    const ics6w = generateIcs(sixWeeks, {
      scope: '6w',
      unit: 'km',
      locale: 'en',
    });
    const encoder = new TextEncoder();
    for (const rawLine of ics6w.split('\r\n')) {
      expect(encoder.encode(rawLine).length).toBeLessThanOrEqual(75);
    }

    const unfolded6w = ics6w.replace(/\r\n /g, '');
    const events6w = unfolded6w.split('BEGIN:VEVENT').slice(1);
    expect(events6w).toHaveLength(42);
    const milestoneIndices = new Set([0, 6, 13, 20, 27, 34, 41]);
    for (let i = 0; i < events6w.length; i++) {
      expect(events6w[i]).toContain('URL:https://norwegian-singles.app\r\n');
      if (milestoneIndices.has(i)) {
        expect(events6w[i]).toContain('buymeacoffee.com/jramosg');
      } else {
        expect(events6w[i]).not.toContain('buymeacoffee.com/jramosg');
      }
    }
  });
});

describe('Intervals.icu workout text export', () => {
  it('outputs warmup, repeat block, pace range targets, recovery, cooldown, and intensity= labels', () => {
    const plan6h = getPlanByHours(6);
    const tuesday = plan6h.days[1] as SubTSession;
    const workout = buildSubTStructuredWorkout(
      tuesday,
      SAMPLE_PACES,
      'km',
      'en',
    );
    const text = generateIntervalsIcuWorkout(workout, 'km');
    const easyRange = formatPaceRange(
      getEasyPaceRange(SAMPLE_PACES.easy),
      'km',
      '-',
    );
    const rep10Range = formatPaceRange(
      getSubTPaceRange(SAMPLE_PACES.rep10min),
      'km',
      '-',
    );

    expect(text).toContain('Warmup');
    expect(text).toContain(`${easyRange}/km Pace intensity=warmup`);
    expect(text).toContain('Main Set 2x');
    expect(text).toContain(`- 10m ${rep10Range}/km Pace intensity=active`);
    expect(text).toContain('- 90s intensity=rest');
    expect(text).toContain('Cooldown');
    expect(text).toContain(`${easyRange}/km Pace intensity=cooldown`);
  });

  it('updates pace ranges and distances when switching between KM and MI', () => {
    const kmSessions = buildMarathonSchedule(SAMPLE_PACES, {
      marathonDate: '2027-04-18',
      unit: 'km',
      locale: 'en',
    });
    const miSessions = buildMarathonSchedule(SAMPLE_PACES, {
      marathonDate: '2027-04-18',
      unit: 'mile',
      locale: 'en',
    });

    const kmText = generateIntervalsIcuSchedule(
      kmSessions.slice(0, 7),
      'km',
      'en',
    );
    const miText = generateIntervalsIcuSchedule(
      miSessions.slice(0, 7),
      'mile',
      'en',
    );
    const rep10Km = formatPaceRange(
      getSubTPaceRange(SAMPLE_PACES.rep10min),
      'km',
      '-',
    );
    const rep10Mi = formatPaceRange(
      getSubTPaceRange(SAMPLE_PACES.rep10min),
      'mile',
      '-',
    );

    expect(kmText).toContain('3.2km');
    expect(kmText).toContain(`${rep10Km}/km Pace`);
    expect(miText).toContain('1.99mi');
    expect(miText).toContain(`${rep10Mi}/mi Pace`);
    expect(miText).not.toContain('/km Pace');
  });

  it('includes a parser-safe comment line with site and support URLs in workout and schedule exports', () => {
    const plan6h = getPlanByHours(6);
    const sessions = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const workoutText = generateIntervalsIcuWorkout(
      sessions.find((s) => s.kind === 'subT' && s.workout)!.workout!,
      'km',
    );
    const workoutCommentLines = workoutText
      .split('\n')
      .filter((line) => line.startsWith('# '));
    expect(
      workoutCommentLines.some(
        (l) =>
          l.includes('norwegian-singles.app') &&
          l.includes('buymeacoffee.com/jramosg'),
      ),
    ).toBe(true);
    // Step lines remain valid Intervals.icu syntax
    const stepLines = workoutText
      .split('\n')
      .filter((line) => line.startsWith('- '));
    expect(stepLines.length).toBeGreaterThanOrEqual(4);
    for (const step of stepLines) {
      expect(step).toMatch(/intensity=(warmup|active|rest|cooldown)$/);
    }

    const scheduleText = generateIntervalsIcuSchedule(sessions, 'km', 'en');
    const scheduleCommentLines = scheduleText
      .split('\n')
      .filter((line) => line.startsWith('# '));
    expect(
      scheduleCommentLines.some(
        (l) =>
          l.includes('norwegian-singles.app') &&
          l.includes('buymeacoffee.com/jramosg'),
      ),
    ).toBe(true);
  });
});

describe('.zwo XML export', () => {
  it('generates well-formed Zwift running XML with scalar Power attributes and range/speed descriptions', () => {
    const plan6h = getPlanByHours(6);
    const sessions = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const primary = selectPrimaryWorkoutForZwo(sessions);
    expect(primary).not.toBeNull();

    const rep10Range = getSubTPaceRange(SAMPLE_PACES.rep10min);
    const zwoKm = generateZwo(primary!, 'km');
    expect(zwoKm).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(zwoKm).toContain('<workout_file>');
    expect(zwoKm).toContain('<sportType>run</sportType>');
    expect(zwoKm).toContain('<Warmup ');
    expect(zwoKm).toContain(
      '<IntervalsT Repeat="2" OnDuration="600" OffDuration="90"',
    );
    expect(zwoKm).toContain('<durationType>time</durationType>');
    expect(zwoKm).toContain('<thresholdSecPerKm>240</thresholdSecPerKm>');
    expect(zwoKm).toContain('<SteadyState Duration="600" Power="0.89"');
    expect(zwoKm).toContain('<Cooldown ');
    expect(zwoKm).toContain(`${formatPaceRange(rep10Range, 'km')}/km`);
    expect(zwoKm).toContain(`${formatSpeedRange(rep10Range, 'km')} km/h`);

    const primaryMi = selectPrimaryWorkoutForZwo(
      buildWeeklySchedule(plan6h, SAMPLE_PACES, {
        startDate: '2026-12-21',
        weeks: 1,
        unit: 'mile',
        locale: 'en',
      }),
    );
    const zwoMi = generateZwo(primaryMi!, 'mile');
    expect(zwoMi).toContain(`${formatPaceRange(rep10Range, 'mile')}/mi`);
    expect(zwoMi).toContain(`${formatSpeedRange(rep10Range, 'mile')} mph`);
    expect(zwoMi).not.toContain('/km');
  });

  it('uses SteadyState for single-rep workouts', () => {
    const sessions = buildMarathonSchedule(SAMPLE_PACES, {
      marathonDate: '2027-04-18',
      unit: 'km',
      locale: 'en',
    });
    // Week 15 Tuesday is 1 x 5000m
    const w15Tue = sessions.find(
      (s) => s.week === 15 && s.dayOfWeek === 'tuesday',
    );
    expect(w15Tue?.workout).toBeDefined();
    const zwo = generateZwo(w15Tue!.workout!, 'km');
    expect(zwo).toContain('<SteadyState ');
    expect(zwo).not.toContain('<IntervalsT ');
  });

  it('appends plain-text attribution inside <description> while preserving <author> and <workout> XML', () => {
    const plan6h = getPlanByHours(6);
    const sessions = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const primary = selectPrimaryWorkoutForZwo(sessions)!;
    const zwo = generateZwo(primary, 'km');

    expect(zwo).toContain('<author>Norwegian Singles</author>');
    const descMatch = zwo.match(/<description>([\s\S]*?)<\/description>/);
    expect(descMatch).not.toBeNull();
    expect(descMatch![1]).toContain('https://norwegian-singles.app');
    expect(descMatch![1]).toContain('https://buymeacoffee.com/jramosg');
    expect(descMatch![1]).not.toMatch(/[<>]/);
    expect(zwo).toContain('<workout>');
    expect(zwo).toContain('</workout>');
    expect(zwo).toContain('</workout_file>');
  });
});

describe('localized CSV export', () => {
  it.each(locales as Locale[])(
    'uses localized export.week through export.notes headers for %s',
    (locale) => {
      const plan6h = getPlanByHours(6);
      const sessions = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
        startDate: '2026-12-21',
        weeks: 1,
        unit: 'km',
        locale,
      });
      const csv = generateCsv(sessions, locale);
      const lines = csv.trim().split('\r\n');
      const expectedHeader = [
        t(locale, 'export.week'),
        t(locale, 'export.phase'),
        t(locale, 'export.date'),
        t(locale, 'export.day'),
        t(locale, 'export.kind'),
        t(locale, 'export.session'),
        t(locale, 'export.notes'),
      ].join(',');

      expect(lines[0]).toBe(expectedHeader);
      expect(lines).toHaveLength(8); // 1 header + 7 days
      // Ensure non-English locales don't accidentally fall back to English headers
      if (locale !== 'en') {
        expect(lines[0]).not.toBe('week,phase,date,day,kind,session,notes');
      }
    },
  );

  it('keeps 7 columns per row and appends attribution only to the final row notes column', () => {
    const plan6h = getPlanByHours(6);
    const sessions = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const csv = generateCsv(sessions, 'en');
    const parseCsvLine = (line: string): string[] => {
      const fields: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQuotes) {
          if (ch === '"' && line[i + 1] === '"') {
            current += '"';
            i++;
          } else if (ch === '"') {
            inQuotes = false;
          } else {
            current += ch;
          }
        } else if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          fields.push(current);
          current = '';
        } else {
          current += ch;
        }
      }
      fields.push(current);
      return fields;
    };

    const rows = csv.trim().split('\r\n').map(parseCsvLine);
    expect(rows).toHaveLength(8);
    for (const row of rows) {
      expect(row).toHaveLength(7);
    }
    for (let i = 1; i < rows.length - 1; i++) {
      expect(rows[i][6]).not.toContain('buymeacoffee.com/jramosg');
    }
    const lastNotes = rows[rows.length - 1][6];
    expect(lastNotes).toContain('https://norwegian-singles.app');
    expect(lastNotes).toContain('https://buymeacoffee.com/jramosg');
  });

  it('includes pace ranges and treadmill speeds in ICS and CSV notes', () => {
    const plan6h = getPlanByHours(6);
    const sessions = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const rep10Range = getSubTPaceRange(SAMPLE_PACES.rep10min);
    const csv = generateCsv(sessions, 'en');
    expect(csv).toContain(`${formatPaceRange(rep10Range, 'km')} min/km`);
    expect(csv).toContain(`${formatSpeedRange(rep10Range, 'km')} km/h`);

    const ics = generateIcs(sessions, {
      scope: '1w',
      unit: 'km',
      locale: 'en',
    }).replace(/\r\n /g, '');
    expect(ics).toContain(`@ ${formatPaceRange(rep10Range, 'km')}/km`);
    expect(ics).toContain(`${formatSpeedRange(rep10Range, 'km')} km/h`);
  });
});

it('keeps a short build anchored to the actual weekday and scales peak long runs by expected marathon time', () => {
  const options = {
    marathonDate: '2027-04-17',
    marathonWeeks: 4,
    unit: 'km',
    locale: 'es',
  } as const;
  const sessions = buildMarathonSchedule(SAMPLE_PACES, options);
  expect(sessions).toHaveLength(28);
  expect(sessions.at(-1)).toMatchObject({
    kind: 'race',
    date: '2027-04-17',
    dayOfWeek: 'saturday',
  });
  expect(sessions[0].dayOfWeek).toBe('sunday');

  // Full build scales Week 9 & 11 long runs to 180 min for SAMPLE_PACES (~3:13 marathon)
  // while keeping 140 min for a fast (~2:20) runner
  const slowerFull = buildMarathonSchedule(SAMPLE_PACES, {
    marathonDate: '2027-04-18',
    unit: 'km',
    locale: 'en',
  });
  const fastFull = buildMarathonSchedule(
    { ...SAMPLE_PACES, marathonPace: 199 },
    {
      marathonDate: '2027-04-18',
      unit: 'km',
      locale: 'en',
    },
  );
  const peakDuration = (list: typeof slowerFull) =>
    list.find((s) => s.week === 9 && s.dayOfWeek === 'sunday')?.durationMin;
  expect(peakDuration(slowerFull)).toBe(180);
  expect(peakDuration(fastFull)).toBe(140);
});

it('starts on Sunday without moving the workouts to a different weekday', () => {
  const weekly = getPlanByHours(6);
  const sessions = buildWeeklySchedule(weekly, SAMPLE_PACES, {
    startDate: '2026-12-20',
    weeks: 1,
    locale: 'es',
    unit: 'km',
  });
  expect(sessions[0]).toMatchObject({
    dayOfWeek: 'sunday',
    kind: weekly.days[6].kind,
  });
  expect(sessions[2]).toMatchObject({
    dayOfWeek: 'tuesday',
    kind: 'subT',
    date: '2026-12-22',
  });
});

describe('distance-mode weekly Sub-T exports', () => {
  it('populates repDistanceM and WorkoutStep.distanceM and exports distance targets across all formats', () => {
    const distPlan = applySubTModeToWeeklyPlan(
      getPlanByHours(6),
      SAMPLE_PACES,
      'distance',
    );
    const satSession = distPlan.days[5] as SubTSession;
    expect(satSession.repDistanceM).toBe(1000);

    const rep3Range = getSubTPaceRange(SAMPLE_PACES.rep3min);

    // km unit
    const kmWorkout = buildSubTStructuredWorkout(
      satSession,
      SAMPLE_PACES,
      'km',
      'en',
    );
    expect(kmWorkout.repDistanceM).toBe(1000);
    expect(kmWorkout.repDurationSec).toBeUndefined();
    expect(kmWorkout.title).toBe(`${satSession.reps} × 1 km`);
    expect(kmWorkout.steps.find((s) => s.kind === 'work')?.distanceM).toBe(
      1000,
    );

    const kmIntervals = generateIntervalsIcuWorkout(kmWorkout, 'km');
    expect(kmIntervals).toContain(
      `- 1km ${formatPaceRange(rep3Range, 'km', '-')}/km Pace intensity=active`,
    );

    const kmZwo = generateZwo(kmWorkout, 'km');
    expect(kmZwo).toContain(
      `<name>${satSession.reps} × 1 km (${formatPaceRange(rep3Range, 'km')}/km · ${formatSpeedRange(rep3Range, 'km')} km/h)</name>`,
    );
    expect(kmZwo).toContain('OnDuration="247"');

    // mile unit
    const miWorkout = buildSubTStructuredWorkout(
      satSession,
      SAMPLE_PACES,
      'mile',
      'en',
    );
    expect(miWorkout.title).toBe(`${satSession.reps} × 0.62 mi`);
    const miIntervals = generateIntervalsIcuWorkout(miWorkout, 'mile');
    expect(miIntervals).toContain('- 0.62mi ');

    // ICS and CSV schedule export
    const sessions = buildWeeklySchedule(distPlan, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const ics = generateIcs(sessions, {
      scope: '1w',
      unit: 'km',
      locale: 'en',
    });
    expect(ics).toContain('× 3 km');
    expect(ics).toContain('× 2 km');
    expect(ics).toContain('× 1 km');

    const csv = generateCsv(sessions, 'en');
    expect(csv).toContain('× 3 km');
    expect(csv).toContain('× 2 km');
    expect(csv).toContain('× 1 km');
  });
});

interface DecodedFitMessage {
  globalMesgNum: number;
  fields: Map<number, number | string>;
}

function decodeFitFile(bytes: Uint8Array): {
  headerSize: number;
  protocolVersion: number;
  dataSize: number;
  magic: string;
  headerCrc: number;
  computedHeaderCrc: number;
  fileCrc: number;
  computedFileCrc: number;
  messages: DecodedFitMessage[];
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerSize = bytes[0];
  const protocolVersion = bytes[1];
  const dataSize = view.getUint32(4, true);
  const magic = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  const headerCrc = view.getUint16(12, true);
  const computedHeaderCrc = fitCrc16(bytes, 0, 12);
  const fileCrc = view.getUint16(headerSize + dataSize, true);
  const computedFileCrc = fitCrc16(bytes, 0, headerSize + dataSize);

  const defs = new Map<
    number,
    {
      globalMesgNum: number;
      fields: Array<{ num: number; size: number; baseType: number }>;
    }
  >();
  const messages: DecodedFitMessage[] = [];
  const decoder = new TextDecoder();

  let offset = headerSize;
  const end = headerSize + dataSize;
  while (offset < end) {
    const recordHeader = bytes[offset++];
    const isDefinition = (recordHeader & 0x40) !== 0;
    const localNum = recordHeader & 0x0f;
    if (isDefinition) {
      offset++; // reserved
      const arch = bytes[offset++];
      expect(arch).toBe(0);
      const globalMesgNum = view.getUint16(offset, true);
      offset += 2;
      const fieldCount = bytes[offset++];
      const fields: Array<{ num: number; size: number; baseType: number }> = [];
      for (let i = 0; i < fieldCount; i++) {
        fields.push({
          num: bytes[offset++],
          size: bytes[offset++],
          baseType: bytes[offset++],
        });
      }
      defs.set(localNum, { globalMesgNum, fields });
    } else {
      const def = defs.get(localNum);
      expect(def).toBeDefined();
      const fields = new Map<number, number | string>();
      for (const f of def!.fields) {
        if (f.baseType === 0x07) {
          const slice = bytes.subarray(offset, offset + f.size);
          const nullIdx = slice.indexOf(0);
          fields.set(
            f.num,
            decoder.decode(nullIdx >= 0 ? slice.subarray(0, nullIdx) : slice),
          );
        } else if (f.size === 1) {
          fields.set(f.num, bytes[offset]);
        } else if (f.size === 2) {
          fields.set(f.num, view.getUint16(offset, true));
        } else if (f.size === 4) {
          fields.set(f.num, view.getUint32(offset, true));
        }
        offset += f.size;
      }
      messages.push({ globalMesgNum: def!.globalMesgNum, fields });
    }
  }

  return {
    headerSize,
    protocolVersion,
    dataSize,
    magic,
    headerCrc,
    computedHeaderCrc,
    fileCrc,
    computedFileCrc,
    messages,
  };
}

function decodeZipArchive(bytes: Uint8Array): Array<{
  name: string;
  data: Uint8Array;
  crc: number;
  computedCrc: number;
}> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();

  const eocdOffset = bytes.length - 22;
  expect(view.getUint32(eocdOffset, true)).toBe(0x06054b50);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  const entries: Array<{
    name: string;
    data: Uint8Array;
    crc: number;
    computedCrc: number;
  }> = [];

  let offset = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    expect(view.getUint32(offset, true)).toBe(0x02014b50);
    const method = view.getUint16(offset + 10, true);
    expect(method).toBe(0); // STORE
    const crc = view.getUint32(offset + 16, true);
    const compSize = view.getUint32(offset + 20, true);
    const uncompSize = view.getUint32(offset + 24, true);
    expect(compSize).toBe(uncompSize);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = decoder.decode(
      bytes.subarray(offset + 46, offset + 46 + nameLen),
    );
    offset += 46 + nameLen + extraLen + commentLen;

    // Validate matching local file header
    expect(view.getUint32(localOffset, true)).toBe(0x04034b50);
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const data = bytes.slice(dataStart, dataStart + uncompSize);

    entries.push({
      name,
      data,
      crc,
      computedCrc: crc32(data),
    });
  }

  return entries;
}

describe('native FIT binary workout export', () => {
  it('encodes the Bakken work and easy bands as speed targets', () => {
    const { paces } = createPlan({
      raceDistance: '10K',
      raceTime: '35:40',
      unit: 'km',
      weeklyHours: 6,
      paceModel: 'bakken',
    });
    const session = getPlanByHours(6).days[5];
    if (session.kind !== 'subT') throw new Error('Expected Saturday reps');
    const workout = buildSubTStructuredWorkout(session, paces, 'km', 'en');
    const { messages } = decodeFitFile(generateFitWorkout(workout));
    const steps = messages.filter((m) => m.globalMesgNum === 27);
    for (const [step, range] of [
      [steps[0], paces.ranges!.easy],
      [steps[1], paces.ranges!.rep3min],
      [steps[4], paces.ranges!.easy],
    ] as const) {
      expect(step.fields.get(3)).toBe(FIT_TARGET_SPEED);
      expect(step.fields.get(5)).toBe(
        Math.round(1_000_000 / range.maxSecPerKm),
      );
      expect(step.fields.get(6)).toBe(
        Math.round(1_000_000 / range.minSecPerKm),
      );
    }
    expect(steps[2].fields.get(3)).toBe(FIT_TARGET_OPEN);
  });

  it('encodes valid FIT header, CRCs, file_id, workout, and repeat steps for time-based Sub-T sessions', () => {
    const plan6h = getPlanByHours(6);
    const tuesday = plan6h.days[1] as SubTSession;
    const workout = buildSubTStructuredWorkout(
      tuesday,
      SAMPLE_PACES,
      'km',
      'en',
    );
    const fitBytes = generateFitWorkout(workout, {
      timestamp: new Date('2026-12-21T08:00:00Z'),
    });

    const decoded = decodeFitFile(fitBytes);
    expect(decoded.headerSize).toBe(14);
    expect(decoded.protocolVersion).toBe(0x10);
    expect(decoded.magic).toBe('.FIT');
    expect(decoded.dataSize).toBe(fitBytes.length - 16);
    expect(decoded.headerCrc).toBe(decoded.computedHeaderCrc);
    expect(decoded.fileCrc).toBe(decoded.computedFileCrc);

    const fileId = decoded.messages.find((m) => m.globalMesgNum === 0);
    expect(fileId?.fields.get(0)).toBe(5); // workout file type

    const workoutMesg = decoded.messages.find((m) => m.globalMesgNum === 26);
    expect(workoutMesg?.fields.get(4)).toBe(1); // running
    expect(workoutMesg?.fields.get(8)).toBe(workout.title);

    const steps = decoded.messages.filter((m) => m.globalMesgNum === 27);
    // warmup + active work + recovery + repeat + cooldown = 5 steps
    expect(steps).toHaveLength(5);
    expect(workoutMesg?.fields.get(6)).toBe(5);

    // Warmup
    expect(steps[0].fields.get(1)).toBe(FIT_DURATION_TIME);
    expect(steps[0].fields.get(2)).toBe(workout.warmupSec * 1000);
    expect(steps[0].fields.get(3)).toBe(FIT_TARGET_SPEED);
    expect(steps[0].fields.get(7)).toBe(FIT_INTENSITY_WARMUP);

    // Active work
    expect(steps[1].fields.get(1)).toBe(FIT_DURATION_TIME);
    expect(steps[1].fields.get(2)).toBe(workout.repDurationSec! * 1000);
    expect(steps[1].fields.get(3)).toBe(FIT_TARGET_SPEED);
    expect(steps[1].fields.get(7)).toBe(FIT_INTENSITY_ACTIVE);

    // Recovery
    expect(steps[2].fields.get(1)).toBe(FIT_DURATION_TIME);
    expect(steps[2].fields.get(2)).toBe(workout.recoverySec * 1000);
    expect(steps[2].fields.get(3)).toBe(FIT_TARGET_OPEN);
    expect(steps[2].fields.get(7)).toBe(FIT_INTENSITY_REST);

    // Repeat step loops back to step index 1 (active work) for workout.reps times
    expect(steps[3].fields.get(1)).toBe(FIT_DURATION_REPEAT_UNTIL_STEPS_CMPLT);
    expect(steps[3].fields.get(2)).toBe(1);
    expect(steps[3].fields.get(4)).toBe(workout.reps);

    // Cooldown
    expect(steps[4].fields.get(1)).toBe(FIT_DURATION_TIME);
    expect(steps[4].fields.get(2)).toBe(workout.cooldownSec * 1000);
    expect(steps[4].fields.get(3)).toBe(FIT_TARGET_SPEED);
    expect(steps[4].fields.get(7)).toBe(FIT_INTENSITY_COOLDOWN);
  });

  it('encodes distance targets and identical SI mm/s speed targets for km and mile units', () => {
    const kmSessions = buildMarathonSchedule(SAMPLE_PACES, {
      marathonDate: '2027-04-18',
      unit: 'km',
      locale: 'en',
    });
    const miSessions = buildMarathonSchedule(SAMPLE_PACES, {
      marathonDate: '2027-04-18',
      unit: 'mile',
      locale: 'en',
    });

    const kmMp = kmSessions.find((s) => s.kind === 'marathon_specific')!;
    const miMp = miSessions.find((s) => s.kind === 'marathon_specific')!;
    const expectedMmPerSec = paceSecPerKmToMmPerSec(SAMPLE_PACES.marathonPace);
    const expectedRange = paceToSpeedRangeMmPerSec(
      SAMPLE_PACES.marathonPace,
      5,
    );

    expect(expectedMmPerSec).toBe(Math.round(1_000_000 / 274));
    expect(expectedRange.low).toBeLessThan(expectedMmPerSec);
    expect(expectedRange.high).toBeGreaterThan(expectedMmPerSec);

    const kmDecoded = decodeFitFile(generateFitWorkout(kmMp.workout!));
    const miDecoded = decodeFitFile(generateFitWorkout(miMp.workout!));

    const kmWork = kmDecoded.messages.filter((m) => m.globalMesgNum === 27)[1];
    const miWork = miDecoded.messages.filter((m) => m.globalMesgNum === 27)[1];

    expect(kmWork.fields.get(1)).toBe(FIT_DURATION_DISTANCE);
    expect(kmWork.fields.get(2)).toBe(5000 * 100); // 5000m in cm
    expect(kmWork.fields.get(5)).toBe(expectedRange.low);
    expect(kmWork.fields.get(6)).toBe(expectedRange.high);

    // FIT speed & distance targets are SI units, so km and mile produce identical targets
    expect(miWork.fields.get(1)).toBe(FIT_DURATION_DISTANCE);
    expect(miWork.fields.get(2)).toBe(kmWork.fields.get(2));
    expect(miWork.fields.get(5)).toBe(kmWork.fields.get(5));
    expect(miWork.fields.get(6)).toBe(kmWork.fields.get(6));
  });

  it('omits repeat step for single-rep workouts and easy runs', () => {
    const plan6h = getPlanByHours(6);
    const sessions = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const easySession = sessions.find((s) => s.kind === 'easy')!;
    const decoded = decodeFitFile(generateFitWorkout(easySession.workout!));
    const steps = decoded.messages.filter((m) => m.globalMesgNum === 27);
    expect(steps).toHaveLength(1);
    expect(steps[0].fields.get(1)).toBe(FIT_DURATION_TIME);
    expect(steps[0].fields.get(7)).toBe(FIT_INTENSITY_ACTIVE);
  });
});

describe('timed marathon workouts', () => {
  const marathonDate = '2027-05-02';
  const athlete = (time5K: string, weeklyHours = 8) =>
    createPlan({ time5K, weeklyHours, unit: 'km', marathonDate });
  const slow = athlete('32:00');
  const fast = athlete('14:50');
  const schedule = (
    plan: typeof slow,
    timed = true,
    unit: 'km' | 'mile' = 'km',
  ) =>
    buildMarathonSchedule(plan.paces, {
      locale: 'en',
      unit,
      marathonDate,
      settings: plan.input.workoutSettings,
      scheduleOptions: { runDays: plan.input.runDays },
      timedWork: getTimedMarathonWorkOptions(
        {
          ...plan.input,
          marathonWorkoutMode: timed ? 'time' : undefined,
        },
        plan.paces,
      ),
    });
  const longReps = (sessions: ReturnType<typeof schedule>) =>
    sessions[12 * 7 + 4];

  it('retains the original overloaded 5 x 5 km as a selectable reference', () => {
    const original = longReps(schedule(slow, false));
    const fastOriginal = longReps(schedule(fast, false));
    expect(original.workout).toMatchObject({
      reps: 5,
      repDistanceM: 5000,
      warmupSec: 300,
      cooldownSec: 300,
      recoverySec: 120,
    });
    expect(original.durationMin).toBe(191);
    expect(original.durationMin - fastOriginal.durationMin).toBeGreaterThan(70);
  });

  it('uses the book’s time mappings and scales 5 km bouts by fitness within the stated range', () => {
    const adapted = longReps(schedule(slow));
    expect(adapted.workout).toMatchObject({
      reps: 5,
      repDurationSec: 900,
      warmupSec: 600,
      cooldownSec: 360,
      recoverySec: 120,
      repPaceSecPerKm: slow.paces.marathonPace / 1.015,
      repPaceRange: {
        minSecPerKm: slow.paces.marathonPace / 1.02,
        maxSecPerKm: slow.paces.marathonPace / 1.01,
      },
    });
    expect(adapted.durationMin).toBe(99);
    const fewerDays = (plan: typeof slow) => ({
      ...plan,
      input: { ...plan.input, runDays: 4 as const },
    });
    expect(longReps(schedule(fewerDays(slow))).workout?.repDurationSec).toBe(
      1080,
    );
    expect(longReps(schedule(fewerDays(fast))).workout?.repDurationSec).toBe(
      1020,
    );
    expect(schedule(slow)[8].workout?.repDurationSec).toBe(600);
    const firstWeek = schedule(slow).slice(0, 7);
    expect(
      firstWeek
        .filter((day) => day.kind === 'subT')
        .map((day) => day.workout?.repDurationSec),
    ).toEqual([720, 360, 180]);
  });

  it('uses whole minutes when a 9-hour week leaves room for 15:04 per rep', () => {
    const sessions = schedule(athlete('20:00', 9));
    const friday = longReps(sessions);
    expect(friday.title).toBe('5 × 15 min');
    expect(friday.workout?.repDurationSec).toBe(900);
    expect(generateIntervalsIcuWorkout(friday.workout!, 'km')).toMatch(
      /- 15m .*intensity=active/,
    );
    const week = sessions.slice(84, 91);
    const minutes = week.reduce((total, day) => total + day.durationMin, 0);
    expect(minutes).toBeLessThan(540);
    expect(minutes + 5).toBeGreaterThan(540);
  });

  it('uses timed Sub-T efforts in race week and keeps 5 km in the original plan', () => {
    const plan = createPlan({
      ...athlete('20:00', 9).input,
      paceModel: 'bakken',
    });
    const timed = schedule(plan).slice(-7);
    const original = schedule(plan, false).slice(-7);
    for (const dayIndex of [1, 3]) {
      const session = timed[dayIndex];
      expect(session.title).toBe('15 min');
      expect(session.workout).toMatchObject({
        reps: 1,
        repDurationSec: 900,
        repPaceRange: plan.paces.ranges!.rep10min,
        recoverySec: 0,
      });
      expect(session.workout?.repDistanceM).toBeUndefined();
      expect(generateIntervalsIcuWorkout(session.workout!, 'km')).toMatch(
        /- 15m .*intensity=active/,
      );
      expect(original[dayIndex].workout?.repDistanceM).toBe(5000);
    }
    expect(timed[6]).toMatchObject({ kind: 'race', date: original[6].date });
  });

  it.each([4.5, 6, 8])(
    'preserves the schedule and work progression at %s h/week',
    (hours) => {
      const runner = athlete('32:00', hours);
      const sessions = schedule(runner);
      const original = schedule(runner, false);
      const selectedWeeks = [6, 7, 12].map(
        (w) =>
          sessions
            .slice(w * 7, w * 7 + 7)
            .find((session) => session.kind === 'marathon_specific')!.workout!,
      );
      expect(selectedWeeks.map((workout) => workout.reps)).toEqual([3, 4, 5]);
      const workSeconds = selectedWeeks.map((w) => w.reps * w.repDurationSec!);
      expect(workSeconds[0]).toBeLessThan(workSeconds[1]);
      expect(workSeconds[1]).toBeLessThan(workSeconds[2]);
      expect(longReps(sessions).workout).toMatchObject({
        repDurationSec: 900,
        recoverySec: 120,
        warmupSec: 600,
        cooldownSec: 360,
      });
      expect(
        sessions.map(({ kind, date, phase }) => [kind, date, phase]),
      ).toEqual(original.map(({ kind, date, phase }) => [kind, date, phase]));

      const timedWork = { paces: runner.paces, budgetHours: hours };
      const weeks = buildMarathonPlan(15, {
        marathonPaceSecondsPerKm: runner.paces.marathonPace,
        timedWork,
      });
      const week = weeks[12];
      expect(
        getWeekDurationMin(week, runner.paces.marathonPace, runner.paces),
      ).toBeCloseTo(
        sessions.slice(84, 91).reduce((min, day) => min + day.durationMin, 0),
      );
      expect(
        getWeekDurationMin(week, runner.paces.marathonPace, runner.paces),
      ).toBeGreaterThan(hours * 60);
      expect(
        estimateMarathonSessionDistanceKm(week.days[4], runner.paces),
      ).toBeCloseTo(
        workSeconds[2] / (runner.paces.marathonPace / 1.015) +
          (600 + 360 + 480) / runner.paces.easy,
      );
      expect(weeks[14].days[1]).toMatchObject({ reps: 1 });
      expect(weeks[14].days[3]).toMatchObject({ reps: 1 });
      expect(weeks[14].days[6]).toMatchObject({
        kind: 'race',
        distanceM: 42195,
      });
    },
  );

  it('exports the timed steps with the same targets, durations and between-rep recovery', () => {
    const targeted = longReps(schedule(slow));
    const mileTargeted = longReps(schedule(slow, true, 'mile'));
    const workout = targeted.workout!;
    expect(mileTargeted.workout?.steps).toEqual(workout.steps);
    const decoded = decodeFitFile(generateFitWorkout(workout));
    const fitSteps = decoded.messages.filter((m) => m.globalMesgNum === 27);
    expect(
      fitSteps.map((step) => [
        step.fields.get(1),
        Number(step.fields.get(2)) / 1000,
        step.fields.get(7),
      ]),
    ).toEqual([
      [FIT_DURATION_TIME, 600, FIT_INTENSITY_WARMUP],
      ...Array.from({ length: 4 }, () => [
        [FIT_DURATION_TIME, 900, FIT_INTENSITY_ACTIVE],
        [FIT_DURATION_TIME, 120, FIT_INTENSITY_REST],
      ]).flat(),
      [FIT_DURATION_TIME, 900, FIT_INTENSITY_ACTIVE],
      [FIT_DURATION_TIME, 360, FIT_INTENSITY_COOLDOWN],
    ]);
    const zwo = generateZwo(workout, 'km');
    expect(
      [...zwo.matchAll(/ Duration="(\d+)"/g)].map((m) => Number(m[1])),
    ).toEqual(workout.steps.map((step) => step.durationSec));
    const sync = buildIntervalsIcuEvents([mileTargeted], { unit: 'mile' })[0];
    expect(
      sync.description.match(/15m .*\/mi Pace intensity=active/g),
    ).toHaveLength(5);
    expect(sync.description.match(/2m .*intensity=rest/g)).toHaveLength(4);
    for (const summary of [
      generateIcs([targeted], {
        unit: 'km',
        locale: 'en',
        scope: 'marathon_15w',
      }).replace(/\r\n /g, ''),
      generateCsv([targeted], 'en'),
    ]) {
      for (const label of [
        '5 × 15 min',
        'Warm-up 10 min',
        'Cool-down 6 min',
        'rec 2:00',
        '99 min total',
      ]) {
        expect(summary).toContain(label);
      }
    }
  });

  it('exports three increasingly fast marathon targets with no rest in the progressive session', () => {
    const progressive = schedule(slow)[13 * 7 + 1].workout!;
    expect(
      progressive.steps.map(({ kind, durationSec }) => [kind, durationSec]),
    ).toEqual([
      ['warmup', 600],
      ['work', 1800],
      ['work', 1800],
      ['work', 1800],
      ['cooldown', 600],
    ]);
    expect(
      progressive.steps.slice(1, 4).map(({ paceSecPerKm }) => paceSecPerKm),
    ).toEqual([
      slow.paces.marathonPace / 0.92,
      slow.paces.marathonPace / 0.93,
      slow.paces.marathonPace,
    ]);
    const fitSteps = decodeFitFile(generateFitWorkout(progressive))
      .messages.filter((m) => m.globalMesgNum === 27)
      .slice(1, 4);
    const lowSpeeds = fitSteps.map((step) => Number(step.fields.get(5)));
    expect(lowSpeeds[0]).toBeLessThan(lowSpeeds[1]);
    expect(lowSpeeds[1]).toBeLessThan(lowSpeeds[2]);
    expect(
      new Set(
        generateZwo(progressive, 'km').match(/Duration="1800" Power="[^"]+"/g),
      ).size,
    ).toBe(3);
    expect(
      new Set(
        generateIntervalsIcuWorkout(progressive, 'km').match(
          /.*intensity=active/g,
        ),
      ).size,
    ).toBe(3);
  });
  it('keeps the annotated distance day and the goal workout open in the exports', () => {
    const sessions = schedule(slow);
    const steady = sessions[12 * 7 + 6].workout!;
    expect(steady).toMatchObject({
      warmupSec: 1500,
      cooldownSec: 1500,
      repDistanceM: 10000,
    });
    const goal = sessions[13 * 7 + 6].workout!;
    expect(goal).toMatchObject({
      warmupSec: 1800,
      cooldownSec: 1800,
      reps: 3,
      repDurationSec: 600,
      recoverySec: 120,
      totalDurationMin: 94,
    });
    expect(goal.title).toContain('Goal marathon pace');
    const active = decodeFitFile(generateFitWorkout(goal)).messages.filter(
      (m) => m.globalMesgNum === 27 && m.fields.get(7) === FIT_INTENSITY_ACTIVE,
    );
    expect(active).toHaveLength(3);
    expect(active.every((step) => step.fields.get(3) === FIT_TARGET_OPEN)).toBe(
      true,
    );
    expect(
      generateIntervalsIcuWorkout(goal, 'km').match(/- 10m intensity=active/g),
    ).toHaveLength(3);
    expect(
      generateZwo(goal, 'km').match(/<FreeRide Duration="600"/g),
    ).toHaveLength(3);
    const original = schedule(slow, false);
    const originalProgression = original[13 * 7 + 1].workout!;
    expect(originalProgression.steps.map((step) => step.distanceM)).toEqual([
      undefined,
      8000,
      8000,
      8000,
      undefined,
    ]);
    expect(originalProgression.warmupSec).toBe(600);
    expect(original[13 * 7 + 6].workout?.repDistanceM).toBe(3000);
  });

  it('applies Bakken targets and custom easy steps before budgeting and exporting', () => {
    const workoutSettings = {
      warmup: { meters: 1609.344 },
      cooldown: { minutes: 4 },
    };
    const plan = createPlan({
      ...slow.input,
      paceModel: 'bakken',
      runDays: 6,
      workoutSettings,
    });
    const sessions = schedule(plan, true, 'mile');
    const subT = sessions[1].workout!;
    expect(subT).toMatchObject({
      repDurationSec: 720,
      repPaceRange: plan.paces.ranges!.rep10min,
      warmupDistanceM: 1609.344,
      warmupSec: 1.609344 * plan.paces.easy,
      cooldownSec: 240,
    });
    const steps = decodeFitFile(generateFitWorkout(subT)).messages.filter(
      (m) => m.globalMesgNum === 27,
    );
    expect(steps[0].fields.get(1)).toBe(FIT_DURATION_DISTANCE);
    expect(steps[0].fields.get(2)).toBe(160934);
    expect(steps[1].fields.get(5)).toBe(
      paceSecPerKmToMmPerSec(plan.paces.ranges!.rep10min.maxSecPerKm),
    );
    expect(generateIntervalsIcuWorkout(subT, 'mile')).toMatch(
      /- 1mi .*intensity=warmup/,
    );
    const week = buildMarathonPlan(15, {
      runDays: 6,
      marathonPaceSecondsPerKm: plan.paces.marathonPace,
      timedWork: { paces: plan.paces, budgetHours: 8 },
      settings: workoutSettings,
    })[12];
    const duration = getWeekDurationMin(
      week,
      plan.paces.marathonPace,
      plan.paces,
      workoutSettings,
    );
    expect(duration).toBeCloseTo(
      sessions.slice(84, 91).reduce((min, day) => min + day.durationMin, 0),
      8,
    );
    expect(duration).toBeLessThanOrEqual(480);
    expect(duration + longReps(sessions).workout!.reps).toBeGreaterThan(480);
    expect(longReps(sessions).workout!.repDurationSec).toBe(900);
  });
});

describe('ZIP bundle export for FIT and ZWO', () => {
  it('packages valid FIT and ZWO ZIP archives with unique AM/PM filenames on double days', () => {
    const plan9h = getPlanByHours(9);
    const sessions = buildWeeklySchedule(plan9h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const fixedDate = new Date('2026-12-21T08:00:00Z');

    const fitZip = generateFitZip(sessions, fixedDate);
    const fitEntries = decodeZipArchive(fitZip);
    expect(fitEntries).toHaveLength(10);
    expect(new Set(fitEntries.map((e) => e.name)).size).toBe(10);

    const wedEntries = fitEntries.filter((e) =>
      e.name.startsWith('2026-12-23-'),
    );
    expect(wedEntries).toHaveLength(2);
    expect(wedEntries[0].name).toContain('2026-12-23-AM-');
    expect(wedEntries[1].name).toContain('2026-12-23-PM-');

    for (const entry of fitEntries) {
      expect(entry.name.endsWith('.fit')).toBe(true);
      expect(entry.crc).toBe(entry.computedCrc);
      const fit = decodeFitFile(entry.data);
      expect(fit.magic).toBe('.FIT');
      expect(fit.headerCrc).toBe(fit.computedHeaderCrc);
      expect(fit.fileCrc).toBe(fit.computedFileCrc);
    }

    const zwoZip = generateZwoZip(sessions, 'mile', fixedDate);
    const zwoEntries = decodeZipArchive(zwoZip);
    expect(zwoEntries).toHaveLength(10);
    expect(new Set(zwoEntries.map((e) => e.name)).size).toBe(10);

    const decoder = new TextDecoder();
    for (const entry of zwoEntries) {
      expect(entry.name.endsWith('.zwo')).toBe(true);
      expect(entry.crc).toBe(entry.computedCrc);
      const xml = decoder.decode(entry.data);
      expect(xml).toContain('<workout_file>');
      expect(xml).toContain('/mi');
    }
  });

  it('skips rest days and produces deterministic URL-safe filenames across locales', () => {
    const plan45 = getPlanByHours(4.5);
    const sessions = buildWeeklySchedule(plan45, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'ko',
    });
    const workoutCount = sessions.filter((s) => s.workout).length;
    expect(workoutCount).toBeLessThan(sessions.length);

    const fitEntries = decodeZipArchive(generateFitZip(sessions));
    expect(fitEntries).toHaveLength(workoutCount);
    for (const entry of fitEntries) {
      expect(entry.name).toMatch(
        /^\d{4}-\d{2}-\d{2}(?:-(?:AM|PM))?-[a-z0-9-]+\.fit$/,
      );
    }

    expect(
      buildWorkoutEntryFilename(
        { date: '2026-12-22', title: '3 × 10 min' },
        'fit',
      ),
    ).toBe('2026-12-22-3-x-10-min.fit');
  });
});

describe('new export translation keys across all 7 locales', () => {
  const keys = [
    'export.mode',
    'export.modeAll',
    'export.modeSingle',
    'export.intervalsAll',
    'export.downloadFit',
    'export.downloadFitZip',
    'export.downloadZwoZip',
    'export.downloadedZip',
    'export.downloadedFit',
    'export.downloadedZwo',
    'export.downloadedTxt',
    'export.downloadedCsv',
    'export.supportLabel',
  ] as const;

  it.each(locales as Locale[])(
    'provides non-empty export translations for %s',
    (locale) => {
      for (const key of keys) {
        const value = t(locale, key);
        expect(value, `${locale}:${key}`).toBeTruthy();
        expect(value.trim(), `${locale}:${key}`).not.toBe('');
      }
    },
  );
});

describe('custom schedule propagation in taper and marathon exports', () => {
  it('preserves rest days with zero phantom 30-min runs in 4-day taper exports', () => {
    const scheduleOptions = { runDays: 4 as const };
    const weekly4d = buildAdaptedWeeklyPlan(6, scheduleOptions);
    const sessions = buildTaperSchedule(TAPER_10K, weekly4d, SAMPLE_PACES, {
      startDate: '2026-12-21',
      unit: 'km',
      locale: 'en',
      scheduleOptions,
    });

    // Mon (0), Fri (4), Sat (5) must be rest with durationMin 0
    expect(sessions[0]).toMatchObject({
      dayOfWeek: 'monday',
      kind: 'rest',
      durationMin: 0,
    });
    expect(sessions[4]).toMatchObject({
      dayOfWeek: 'friday',
      kind: 'rest',
      durationMin: 0,
    });
    expect(sessions[5]).toMatchObject({
      dayOfWeek: 'saturday',
      kind: 'rest',
      durationMin: 0,
    });
    expect(sessions[6]).toMatchObject({
      dayOfWeek: 'sunday',
      kind: 'race',
    });

    const csv = generateCsv(sessions, 'en');
    expect(csv).not.toContain('30 min');
  });

  it('supports Sunday weekStart and custom dayOrder in taper exports while keeping race on Sunday', () => {
    const scheduleOptions = {
      runDays: 5 as const,
      dayOrder: [0, 2, 1, 3, 4, 5, 6],
    };
    const weekly = buildAdaptedWeeklyPlan(6, scheduleOptions);
    const sessions = buildTaperSchedule(TAPER_10K, weekly, SAMPLE_PACES, {
      startDate: '2026-12-20', // Sunday
      unit: 'km',
      locale: 'en',
      scheduleOptions,
    });

    expect(sessions[0]).toMatchObject({
      date: '2026-12-20',
      dayOfWeek: 'sunday',
      kind: 'race',
    });
    expect(sessions[1]).toMatchObject({
      date: '2026-12-21',
      dayOfWeek: 'monday',
      kind: 'rest',
    });
    // Tue and Wed swapped: Tue is easy, Wed is subT
    expect(sessions[2]).toMatchObject({
      date: '2026-12-22',
      dayOfWeek: 'tuesday',
      kind: 'easy',
    });
    expect(sessions[3]).toMatchObject({
      date: '2026-12-23',
      dayOfWeek: 'wednesday',
      kind: 'subT',
    });
  });

  it('propagates runDays, longRunDay, and dayOrder into marathon build ICS and CSV exports while keeping marathon date anchored', () => {
    const marathonDate = '2027-04-18'; // Sunday
    const scheduleOptions = {
      runDays: 4 as const,
      longRunDay: 'saturday' as const,
      dayOrder: [0, 2, 1, 3, 4, 5, 6],
    };
    const sessions = buildMarathonSchedule(SAMPLE_PACES, {
      marathonDate,
      scheduleOptions,
      unit: 'km',
      locale: 'en',
    });

    expect(sessions).toHaveLength(15 * 7);
    // Final day strictly anchored to marathonDate
    expect(sessions.at(-1)).toMatchObject({
      date: marathonDate,
      dayOfWeek: 'sunday',
      kind: 'race',
    });

    // Every week has exactly 4 active days and 3 rest days
    for (let w = 1; w <= 15; w++) {
      const weekSessions = sessions.filter((s) => s.week === w);
      expect(weekSessions.filter((s) => s.kind !== 'rest')).toHaveLength(4);
      expect(weekSessions.filter((s) => s.kind === 'rest')).toHaveLength(3);
    }

    // Week 1: Saturday is the long run (easy), Wednesday has swapped Tuesday Sub-T
    const week1 = sessions.filter((s) => s.week === 1);
    expect(week1.find((s) => s.dayOfWeek === 'saturday')?.kind).toBe('easy');
    expect(week1.find((s) => s.dayOfWeek === 'wednesday')?.kind).toBe('subT');

    // ICS and CSV serialize cleanly
    const ics = generateIcs(sessions, {
      scope: 'marathon_15w',
      unit: 'km',
      locale: 'en',
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270418');
  });
});

describe('session step breakdown helper', () => {
  it('enforces the 5-minute cool-down floor in splitWarmupCooldownSec', () => {
    // Very short remaining time -> minimum 10 min split as 5 + 5
    const floorSplit = splitWarmupCooldownSec(30, 28 * 60, 0);
    expect(floorSplit).toEqual({ warmupSec: 5 * 60, cooldownSec: 5 * 60 });

    // Explicit warm-up + cool-down time
    const explicit = splitWarmupCooldownSec(90, 60 * 60, 0, 25);
    expect(explicit).toEqual({ warmupSec: 13 * 60, cooldownSec: 12 * 60 });
  });

  it('computes weekly Sub-T breakdown for 6 h/week and 4.5 h/week gateway workouts in km and miles (road and treadmill)', () => {
    const tuesday6h = getPlanByHours(6).days[1] as SubTSession;
    const easyRange = getEasyPaceRange(SAMPLE_PACES.easy);
    const rep10Range = getSubTPaceRange(SAMPLE_PACES.rep10min);
    const kmBreakdown = getSessionStepBreakdown(
      { kind: 'weekly_subT', session: tuesday6h },
      SAMPLE_PACES,
      'km',
      'en',
    );
    expect(kmBreakdown).toMatchObject({
      warmupLabel: '10 min',
      cooldownLabel: '7 min',
      warmupMin: 10,
      cooldownMin: 7,
      mainSetSummary: '3 × 10 min',
      recoveryInterval: '1:30–2:00',
      easyPace: `${formatPaceRange(easyRange, 'km')}/km`,
      repPace: `${formatPaceRange(rep10Range, 'km')}/km`,
      totalDurationMin: 50,
    });

    const treadmillKm = getSessionStepBreakdown(
      { kind: 'weekly_subT', session: tuesday6h },
      SAMPLE_PACES,
      'km',
      'en',
      'treadmill',
    );
    expect(treadmillKm.easyPace).toBe(
      `${formatSpeedRange(easyRange, 'km')} km/h`,
    );
    expect(treadmillKm.repPace).toBe(
      `${formatSpeedRange(rep10Range, 'km')} km/h`,
    );

    const mileBreakdown = getSessionStepBreakdown(
      { kind: 'weekly_subT', session: tuesday6h },
      SAMPLE_PACES,
      'mile',
      'en',
    );
    expect(mileBreakdown.warmupMin).toBe(10);
    expect(mileBreakdown.cooldownMin).toBe(7);
    expect(mileBreakdown.easyPace).toBe(
      `${formatPaceRange(easyRange, 'mile')}/mi`,
    );
    expect(mileBreakdown.repPace).toBe(
      `${formatPaceRange(rep10Range, 'mile')}/mi`,
    );

    const treadmillMi = getSessionStepBreakdown(
      { kind: 'weekly_subT', session: tuesday6h },
      SAMPLE_PACES,
      'mile',
      'en',
      'treadmill',
    );
    expect(treadmillMi.easyPace).toBe(
      `${formatSpeedRange(easyRange, 'mile')} mph`,
    );
    expect(treadmillMi.repPace).toBe(
      `${formatSpeedRange(rep10Range, 'mile')} mph`,
    );

    // 4.5 h/week short gateway workout keeps >= 5 min cool-down
    const gatewayTue = getPlanByHours(4.5).days[1] as SubTSession;
    const gatewayBreakdown = getSessionStepBreakdown(
      { kind: 'weekly_subT', session: gatewayTue },
      SAMPLE_PACES,
      'km',
      'en',
    );
    expect(gatewayBreakdown.warmupMin).toBeGreaterThanOrEqual(5);
    expect(gatewayBreakdown.cooldownMin).toBeGreaterThanOrEqual(5);
  });

  it('aligns marathon Sub-T warm-up and cool-down with getSubTDurationMin at slower paces', () => {
    const weeks = buildMarathonPlan();
    const subTDay = weeks[0].days.find(
      (d): d is MBSubTDay => d.kind === 'subT',
    )!;
    const slowPaces: TrainingPaces = {
      fiveKSeconds: 30 * 60, // 30:00 5K
      rep3min: 365,
      rep6min: 380,
      rep10min: 395,
      easy: 465,
      marathonPace: 405,
    };

    const expectedTotal = getSubTDurationMin(
      subTDay,
      slowPaces[subTDay.paceColumn],
    );
    expect(expectedTotal).toBeGreaterThan(subTDay.totalDurationMin);

    const breakdown = getSessionStepBreakdown(
      { kind: 'marathon_subT', day: subTDay },
      slowPaces,
      'km',
      'en',
    );
    expect(breakdown.totalDurationMin).toBe(expectedTotal);
    expect(breakdown.warmupMin).toBe(10);
    expect(breakdown.cooldownMin).toBeGreaterThanOrEqual(5);
    expect(breakdown.easyPace).toBe(
      `${formatPaceRange(getEasyPaceRange(slowPaces.easy), 'km')}/km`,
    );

    const workPlusRecMin =
      ((subTDay.reps * subTDay.distanceM * slowPaces[subTDay.paceColumn]) /
        1000 +
        Math.max(0, subTDay.reps - 1) * subTDay.recoverySeconds) /
      60;
    expect(
      Math.abs(
        breakdown.warmupMin +
          breakdown.cooldownMin +
          workPlusRecMin -
          expectedTotal,
      ),
    ).toBeLessThanOrEqual(1);
  });

  it('computes breakdown for marathon_specific and modified taper workouts in km and miles', () => {
    const weeks = buildMarathonPlan();
    const mpDay = weeks
      .flatMap((w) => w.days)
      .find(
        (d): d is MBMarathonSpecificDay =>
          d.kind === 'marathon_specific' && d.warmupCooldownMin !== undefined,
      )!;

    const mpBreakdown = getSessionStepBreakdown(
      { kind: 'marathon_specific', day: mpDay },
      SAMPLE_PACES,
      'mile',
      'en',
    );
    expect(mpBreakdown.warmupMin + mpBreakdown.cooldownMin).toBe(
      mpDay.warmupCooldownMin,
    );
    expect(mpBreakdown.easyPace).toBe(
      `${formatPaceRange(getEasyPaceRange(SAMPLE_PACES.easy), 'mile')}/mi`,
    );
    expect(mpBreakdown.repPace).toBe(
      `${formatPaceRange(getSubTPaceRange(SAMPLE_PACES.marathonPace), 'mile')}/mi`,
    );

    const modifiedTaperDay = REVERSE_TAPER_HALF.days.find(
      (d) => d.kind === 'subt_modified',
    )!;
    const taperBreakdown = getSessionStepBreakdown(
      { kind: 'taper_modified', day: modifiedTaperDay },
      SAMPLE_PACES,
      'km',
      'en',
    );
    expect(taperBreakdown.mainSetSummary).toBe('3 × 6 min');
    expect(taperBreakdown.warmupMin).toBe(10);
    expect(taperBreakdown.cooldownMin).toBe(7);
    expect(taperBreakdown.recoveryInterval).toBe('1:30');
    expect(taperBreakdown.easyPace).toBe(
      `${formatPaceRange(getEasyPaceRange(SAMPLE_PACES.easy), 'km')}/km`,
    );
  });
});

describe('encoded plan URL attribution across exports', () => {
  const samplePlanUrl = buildPlanUrl('en', {
    time5K: '20:00',
    weeklyHours: 6,
    unit: 'km',
    marathonDate: '2027-04-18',
    marathonWeeks: 15,
    runDays: 6,
    longRunDay: 'saturday',
  });

  it('embeds folded encoded planUrl on every ICS VEVENT and milestone descriptions', () => {
    const plan6h = getPlanByHours(6);
    const sessions = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const ics = generateIcs(sessions, {
      scope: '1w',
      unit: 'km',
      locale: 'en',
      planUrl: samplePlanUrl,
    });
    const encoder = new TextEncoder();
    for (const rawLine of ics.split('\r\n')) {
      expect(encoder.encode(rawLine).length).toBeLessThanOrEqual(75);
    }
    const unfolded = ics.replace(/\r\n /g, '');
    const events = unfolded.split('BEGIN:VEVENT').slice(1);
    expect(events).toHaveLength(7);
    for (const ev of events) {
      expect(ev).toContain(`URL:${samplePlanUrl}\r\n`);
    }
    expect(events[0]).toContain(samplePlanUrl);
    expect(events[0]).toContain('buymeacoffee.com/jramosg');
    expect(events[6]).toContain(samplePlanUrl);
    expect(events[6]).toContain('buymeacoffee.com/jramosg');
  });

  it('embeds XML-escaped planUrl in single ZWO and every ZWO ZIP entry', () => {
    const plan6h = getPlanByHours(6);
    const sessions = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const primary = selectPrimaryWorkoutForZwo(sessions)!;
    const escapedUrl = samplePlanUrl.replace(/&/g, '&amp;');

    const zwo = generateZwo(primary, 'km', { planUrl: samplePlanUrl });
    const descMatch = zwo.match(/<description>([\s\S]*?)<\/description>/);
    expect(descMatch?.[1]).toContain(escapedUrl);
    expect(descMatch?.[1]).toContain('https://buymeacoffee.com/jramosg');

    const zwoZip = generateZwoZip(sessions, 'km', {
      timestamp: new Date('2026-12-21T08:00:00Z'),
      planUrl: samplePlanUrl,
    });
    const entries = decodeZipArchive(zwoZip);
    expect(entries.length).toBeGreaterThan(0);
    const decoder = new TextDecoder();
    for (const entry of entries) {
      const xml = decoder.decode(entry.data);
      expect(xml).toContain(escapedUrl);
      expect(xml).toContain('https://buymeacoffee.com/jramosg');
    }
  });

  it('embeds encoded planUrl in Intervals.icu workout, schedule, and CSV exports', () => {
    const plan6h = getPlanByHours(6);
    const sessions = buildWeeklySchedule(plan6h, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const primary = selectPrimaryWorkoutForZwo(sessions)!;

    const workoutText = generateIntervalsIcuWorkout(primary, 'km', {
      planUrl: samplePlanUrl,
    });
    expect(workoutText).toContain(
      `# Norwegian Singles: ${samplePlanUrl} | Support: https://buymeacoffee.com/jramosg`,
    );

    const scheduleText = generateIntervalsIcuSchedule(sessions, 'km', 'en', {
      planUrl: samplePlanUrl,
    });
    expect(scheduleText).toContain(
      `# Norwegian Singles: ${samplePlanUrl} | Support: https://buymeacoffee.com/jramosg`,
    );

    const csv = generateCsv(sessions, 'en', { planUrl: samplePlanUrl });
    const lines = csv.trim().split('\r\n');
    expect(lines[lines.length - 1]).toContain(samplePlanUrl);
    expect(lines[lines.length - 1]).toContain(
      'https://buymeacoffee.com/jramosg',
    );
  });
});

describe('buildIntervalsIcuEvents bulk serializer', () => {
  it('maps 1w and 6w schedules to valid WORKOUT payloads with scope-independent external_ids and skips rest days', () => {
    const plan5d = buildAdaptedWeeklyPlan(6, { runDays: 5 });
    const oneWeek = buildWeeklySchedule(plan5d, SAMPLE_PACES, {
      startDate: '2026-12-28',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    expect(oneWeek.some((s) => s.kind === 'rest')).toBe(true);

    const events1w = buildIntervalsIcuEvents(oneWeek, { unit: 'km' });
    const events1wRepeat = buildIntervalsIcuEvents(oneWeek, { unit: 'km' });

    expect(events1w).toHaveLength(oneWeek.filter((s) => s.workout).length);
    expect(events1w).toEqual(events1wRepeat);
    expect(new Set(events1w.map((e) => e.external_id)).size).toBe(
      events1w.length,
    );

    for (const event of events1w) {
      expect(event.category).toBe('WORKOUT');
      expect(event.type).toBe('Run');
      expect(event.start_date_local).toMatch(/^\d{4}-\d{2}-\d{2}T00:00:00$/);
      expect(event.external_id).toMatch(/^nsm-\d{4}-\d{2}-\d{2}-/);
      expect(event.name.trim().length).toBeGreaterThan(0);
      expect(event.description).toContain('intensity=');
    }

    const sixWeeksSamePlan = buildWeeklySchedule(plan5d, SAMPLE_PACES, {
      startDate: '2026-12-28',
      weeks: 6,
      unit: 'km',
      locale: 'en',
    });
    const events6wSamePlan = buildIntervalsIcuEvents(sixWeeksSamePlan, {
      unit: 'km',
    });
    expect(
      events6wSamePlan.slice(0, events1w.length).map((e) => e.external_id),
    ).toEqual(events1w.map((e) => e.external_id));

    const sixWeeks = buildWeeklySchedule(getPlanByHours(6), SAMPLE_PACES, {
      startDate: '2026-12-28',
      weeks: 6,
      unit: 'mile',
      locale: 'en',
    });
    const events6w = buildIntervalsIcuEvents(sixWeeks, { unit: 'mile' });
    expect(events6w).toHaveLength(sixWeeks.filter((s) => s.workout).length);
    expect(new Set(events6w.map((e) => e.external_id)).size).toBe(
      events6w.length,
    );
    expect(events6w[0].external_id).toBe('nsm-2026-12-28-0');
    expect(events6w[0].description).toContain('/mi Pace');
  });

  it('distinguishes AM and PM double easy sessions in external_id', () => {
    const plan9h = getPlanByHours(9);
    const sessions = buildWeeklySchedule(plan9h, SAMPLE_PACES, {
      startDate: '2026-12-28',
      weeks: 1,
      unit: 'km',
      locale: 'en',
    });
    const events = buildIntervalsIcuEvents(sessions, { unit: 'km' });
    const ids = events.map((e) => e.external_id);
    expect(ids.some((id) => id.endsWith('-am'))).toBe(true);
    expect(ids.some((id) => id.endsWith('-pm'))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('maps taper_10k, taper_half, and marathon_15w structured workouts and skips unstructured race days', () => {
    const plan6h = getPlanByHours(6);

    const taper10k = buildTaperSchedule(TAPER_10K, plan6h, SAMPLE_PACES, {
      startDate: '2026-12-28',
      unit: 'km',
      locale: 'en',
    });
    expect(taper10k.some((s) => s.kind === 'race')).toBe(true);
    const taper10kEvents = buildIntervalsIcuEvents(taper10k, { unit: 'km' });
    expect(taper10kEvents).toHaveLength(
      taper10k.filter((s) => s.workout).length,
    );
    expect(taper10kEvents.every((e) => e.category === 'WORKOUT')).toBe(true);
    expect(
      taper10kEvents.every((e) => e.description.includes('intensity=')),
    ).toBe(true);

    const taperHalf = buildTaperSchedule(TAPER_HALF, plan6h, SAMPLE_PACES, {
      startDate: '2026-12-28',
      unit: 'km',
      locale: 'en',
    });
    const taperHalfEvents = buildIntervalsIcuEvents(taperHalf, { unit: 'km' });
    expect(taperHalfEvents).toHaveLength(
      taperHalf.filter((s) => s.workout).length,
    );
    expect(
      taperHalfEvents.every((e) => e.description.includes('intensity=')),
    ).toBe(true);

    const marathon = buildMarathonSchedule(SAMPLE_PACES, {
      locale: 'en',
      unit: 'km',
      marathonWeeks: 15,
      marathonDate: '2027-04-18',
    });
    expect(marathon.some((s) => s.kind === 'race')).toBe(true);
    const marathonEvents = buildIntervalsIcuEvents(marathon, { unit: 'km' });
    expect(marathonEvents).toHaveLength(
      marathon.filter((s) => s.workout).length,
    );
    expect(new Set(marathonEvents.map((e) => e.external_id)).size).toBe(
      marathonEvents.length,
    );
    expect(
      marathonEvents.every((e) => e.description.includes('intensity=')),
    ).toBe(true);
  });
});

it.each([9, 9.5, 10, 11, 12, 14])(
  'exports distinct double threshold sessions at %s hours',
  (hours) => {
    const plan = buildAdaptedWeeklyPlan(hours, { doubleThreshold: true });
    const sessions = buildWeeklySchedule(plan, SAMPLE_PACES, {
      startDate: '2026-12-21',
      weeks: 1,
      unit: 'mile',
      locale: 'es',
    });
    expect(sessions.reduce((sum, s) => sum + s.durationMin, 0)).toBe(
      hours * 60,
    );
    expect(
      sessions
        .filter((s) => s.kind === 'subT')
        .map((s) => [s.dayOfWeek, s.slot]),
    ).toEqual([
      ['tuesday', 'AM'],
      ['tuesday', 'PM'],
      ['thursday', 'AM'],
      ['thursday', 'PM'],
    ]);
    const events = buildIntervalsIcuEvents(sessions, { unit: 'mile' });
    expect(new Set(events.map((e) => e.external_id)).size).toBe(12);
  },
);
describe('plan-wide warm-up and cool-down', () => {
  const weekly = getPlanByHours(6);
  const options = {
    startDate: '2026-12-21',
    unit: 'km',
    locale: 'en',
    weeks: 1,
  } as const;
  const settings = { warmup: { meters: 2000 }, cooldown: { minutes: 12 } };
  it('keeps the other default, reps and recovery when only one step changes', () => {
    const original = buildWeeklySchedule(weekly, SAMPLE_PACES, options);
    const changed = buildWeeklySchedule(weekly, SAMPLE_PACES, {
      ...options,
      settings: { warmup: { minutes: 15 } },
    });
    for (const [i, session] of changed.entries()) {
      if (session.kind !== 'subT') {
        expect(session).toEqual(original[i]);
        continue;
      }
      expect(session.durationMin).toBe(original[i].durationMin + 5);
      expect(session.workout!.steps.slice(1)).toEqual(
        original[i].workout!.steps.slice(1),
      );
    }
    const volume = computeWeeklyVolume(weekly, SAMPLE_PACES, {
      warmup: { minutes: 15 },
    });
    expect(volume.totalMinutes).toBe(375);
    expect(volume.subTPercent).toBeCloseTo((87 / 375) * 100);
    expect(volume.distanceKm).toBeCloseTo(
      computeWeeklyVolume(weekly, SAMPLE_PACES).distanceKm + 900 / 326,
    );
  });
  it('keeps physical distances when reopening a link in miles', () => {
    const query = new URLSearchParams(
      encodePlanInput({
        time5K: '20:00',
        unit: 'km',
        weeklyHours: 6,
        workoutSettings: settings,
      }),
    );
    query.set('u', 'mile');
    expect(decodePlanInput(query)?.workoutSettings).toEqual(settings);
    query.set('warmup', '-3min');
    query.delete('cooldown');
    expect(decodePlanInput(query)?.workoutSettings).toBeUndefined();
  });
  it.each(['km', 'mile'] as const)(
    'uses the same steps in every export in %s',
    (unit) => {
      const opts = { ...options, unit, settings };
      const sessions = buildWeeklySchedule(weekly, SAMPLE_PACES, opts);
      const workout = sessions[1].workout!;
      expect(sessions[1].durationMin).toBe(56);
      const fit = decodeFitFile(generateFitWorkout(workout)).messages.filter(
        (m) => m.globalMesgNum === 27,
      );
      expect(fit[0].fields.get(1)).toBe(FIT_DURATION_DISTANCE);
      expect(fit[0].fields.get(2)).toBe(200000);
      expect(fit.at(-1)?.fields.get(2)).toBe(720000);
      expect(generateZwo(workout, unit)).toContain('Warmup Duration="652"');
      const event = buildIntervalsIcuEvents([sessions[1]], { unit })[0];
      expect(event.description).toMatch(/2km .*intensity=warmup/);
      expect(event.description).toMatch(/12m .*intensity=cooldown/);
      for (const file of [
        generateCsv(sessions, 'en'),
        generateIcs(sessions, { unit, locale: 'en', scope: '1w' }).replace(
          /\r?\n /g,
          '',
        ),
      ]) {
        expect(file).toContain(
          unit === 'km' ? 'Warm-up 2 km' : 'Warm-up 1.24 mi',
        );
        expect(file).toContain('Cool-down 12 min');
      }
      for (const schedule of [
        buildTaperSchedule(TAPER_10K, weekly, SAMPLE_PACES, opts),
        buildMarathonSchedule(SAMPLE_PACES, {
          ...opts,
          marathonDate: '2027-04-04',
        }),
      ]) {
        const structured = schedule.filter(
          (s) => s.kind === 'subT' || s.kind === 'marathon_specific',
        );
        expect(structured.length).toBeGreaterThan(0);
        for (const s of structured) {
          expect(s.workout?.steps[0].distanceM).toBe(2000);
          expect(s.workout?.steps.at(-1)?.durationSec).toBe(720);
          expect(s.durationMin).toBe(s.workout?.totalDurationMin);
        }
      }
    },
  );
});
describe('dated library workouts', () => {
  const fast = { amount: 45, measure: 's', pace: 240, kind: 'work' } as const;
  const rest = {
    amount: 15,
    measure: 's',
    pace: 360,
    kind: 'recovery',
  } as const;
  const block = {
    sets: 1,
    reps: 20,
    steps: [fast, rest],
    gap: { ...rest, amount: 120 },
  };
  const workout = {
    name: 'Track 45/15',
    warmup: 10,
    cooldown: 5,
    blocks: [block],
  };
  it('preserves progressive kilometre splits and recovery zones on watches and in sync', () => {
    const session = buildCustomWorkout(
      {
        ...workout,
        warmup: 0,
        cooldown: 0,
        blocks: [
          {
            ...block,
            reps: 3,
            steps: [
              { ...fast, amount: 1000, measure: 'm', endPace: 210 },
              { ...rest, hrZone: 2 },
            ],
          },
        ],
      },
      SAMPLE_PACES,
      'km',
      'en',
    );
    expect(session.totalDurationMin).toBe(12);
    const text = generateIntervalsIcuWorkout(session, 'km');
    expect(text.match(/1km [0-9:]+/g)).toEqual([
      '1km 4:00',
      '1km 3:45',
      '1km 3:30',
    ]);
    expect(text.match(/15s Z2 HR/g)).toHaveLength(3);
    const steps = decodeFitFile(generateFitWorkout(session)).messages.filter(
      (m) => m.globalMesgNum === 27,
    );
    expect(steps).toHaveLength(6);
    for (const i of [1, 3, 5]) {
      expect(steps[i].fields.get(3)).toBe(1);
      expect(steps[i].fields.get(4)).toBe(2);
    }
    expect(generateZwo(session, 'km')).toContain('OnDuration="225"');
  });
  it('adds a single pause between two sets of fifteen and preserves distinct distance targets', () => {
    const session = buildCustomWorkout(
      {
        ...workout,
        blocks: [
          { ...block, sets: 2, reps: 15 },
          {
            ...block,
            reps: 4,
            steps: [
              { ...fast, amount: 1200, measure: 'm' },
              { ...rest, amount: 800, measure: 'm' },
            ],
          },
        ],
      },
      SAMPLE_PACES,
      'km',
      'en',
    );
    expect(session.totalDurationMin).toBeCloseTo(
      47 + (4 * (1.2 * 240 + 0.8 * 360)) / 60,
    );
    const text = generateIntervalsIcuWorkout(session, 'km');
    expect(text.match(/15x/g)).toHaveLength(2);
    expect(text.match(/2m 6:00/g)).toHaveLength(1);
    expect(text).toContain('1.2km 4:00');
    expect(text).toContain('0.8km 6:00');
    expect(generateZwo(session, 'km')).toContain(
      'Repeat="4" OnDuration="288" OffDuration="288"',
    );
    expect(generateFitWorkout(session).length).toBeGreaterThan(
      generateFitWorkout(buildCustomWorkout(workout, SAMPLE_PACES, 'km', 'en'))
        .length,
    );
  });
  const plan = getPlanByHours(6);
  const options = {
    locale: 'en',
    unit: 'km',
    startDate: '2026-12-27',
    weeks: 6,
  } as const;
  it('keeps the dated replacement when exporting a 9h15 singles week', () => {
    const week = buildAdaptedWeeklyPlan(9.25);
    const sessions = buildWeeklySchedule(week, SAMPLE_PACES, {
      ...options,
      weeks: 1,
      replacements: { '2026-12-29': workout },
    });
    expect(sessions.filter((s) => s.kind === 'custom')).toMatchObject([
      { date: '2026-12-29', title: workout.name, durationMin: 35 },
    ]);
    expect(sessions.reduce((sum, s) => sum + s.durationMin, 0)).toBe(
      555 - 70 + 35,
    );
  });
  it('changes only one Tuesday across a Sunday start and year boundary, retaining its sync ID', () => {
    const original = buildWeeklySchedule(plan, SAMPLE_PACES, options);
    const changed = buildWeeklySchedule(plan, SAMPLE_PACES, {
      ...options,
      replacements: { '2027-01-05': workout },
    });
    const index = original.findIndex((s) => s.date === '2027-01-05');
    expect(changed[index]).toMatchObject({
      kind: 'custom',
      durationMin: 35,
      title: workout.name,
    });
    expect(changed.filter((_, i) => i !== index)).toEqual(
      original.filter((_, i) => i !== index),
    );
    const events = buildIntervalsIcuEvents(changed, options);
    expect(events.map((e) => e.external_id)).toEqual(
      buildIntervalsIcuEvents(original, options).map((e) => e.external_id),
    );
    const text = events.find((e) => e.name === workout.name)!.description;
    expect(text).toContain('20x');
    expect(text).toContain('45s');
    expect(text).toMatch(/15s 6:00.* intensity=rest/);
    expect(generateZwo(changed[index].workout!, 'km')).toContain(
      'Repeat="20" OnDuration="45" OffDuration="15"',
    );
    expect(generateCsv(changed, 'en')).toContain(workout.name);
    expect(generateIcs(changed, { ...options, scope: '6w' })).toContain(
      workout.name,
    );
    expect(buildWeeklySchedule(plan, SAMPLE_PACES, options)).toEqual(original);
  });
  it('counts custom work separately and includes recovery after every repetition', async () => {
    const { computeWeeklyVolume } = await import('../weekly-volume');
    const summary = computeWeeklyVolume(plan, SAMPLE_PACES, undefined, [
      undefined,
      workout,
    ]);
    expect(summary).toMatchObject({
      totalMinutes: 345,
      subTMinutes: 57,
      easyMinutes: 273,
    });
    expect(summary.subTPercent).toBeCloseTo(16.52);
  });
});

it('exports double threshold AM/PM sessions without fixed clock times and includes custom warm-ups', () => {
  const weekly = buildAdaptedWeeklyPlan(14, { doubleThreshold: true });
  const settings = { warmup: { minutes: 20 }, cooldown: { minutes: 15 } };
  const sessions = buildWeeklySchedule(weekly, SAMPLE_PACES, {
    startDate: '2026-12-21',
    weeks: 1,
    unit: 'km',
    locale: 'en',
    settings,
  });
  const totals = computeWeeklyVolume(weekly, SAMPLE_PACES, settings);
  expect(totals.totalMinutes).toBeGreaterThan(840);
  expect(totals.subTMinutes).toBe(108);
  expect(sessions.reduce((sum, s) => sum + s.durationMin, 0)).toBeCloseTo(
    totals.totalMinutes,
  );
  const events = buildIntervalsIcuEvents(sessions, { unit: 'km' });
  expect(events.slice(0, 4).map((e) => e.start_date_local)).toEqual([
    '2026-12-21T00:00:00',
    '2026-12-21T00:00:00',
    '2026-12-22T00:00:00',
    '2026-12-22T00:00:00',
  ]);
  const calendar = generateIcs(sessions, {
    unit: 'km',
    locale: 'en',
    scope: '1w',
  });
  expect(calendar).toContain('DTSTART;VALUE=DATE:20261222');
  expect(calendar).not.toContain('T080000');
  expect(calendar).not.toContain('T160000');
  for (const s of sessions.filter((s) => s.kind === 'subT'))
    expect(generateFitWorkout(s.workout!).length).toBeGreaterThan(0);
});

it('exports the progressive 45/15 X reps and easy recoveries in the original Saturday slot', () => {
  const plan = buildAdaptedWeeklyPlan(12, {
    doubleThreshold: true,
    xSession: true,
  });
  const sessions = buildWeeklySchedule(plan, SAMPLE_PACES, {
    startDate: '2026-12-21',
    unit: 'km',
    locale: 'en',
    weeks: 1,
  });
  const sat = sessions.filter((s) => s.dayOfWeek === 'saturday');
  expect(sat).toHaveLength(1);
  expect(sat[0].kind).toBe('custom');
  expect(sat[0].durationMin).toBe(55);
  // 25 progressive reps at 12 h expand into 25 groups of 45 s work + 15 s recovery
  expect(sat[0].workout?.groups).toHaveLength(25);
  expect(sat[0].workout?.groups?.[0].steps[0].seconds).toBe(45);
  expect(sat[0].workout?.groups?.[0].steps[1].seconds).toBe(15);
  // First rep starts near 10K pace and last rep finishes at 5K pace
  const firstPace = sat[0].workout!.groups![0].steps[0].pace;
  const lastPace = sat[0].workout!.groups![24].steps[0].pace;
  expect(firstPace).toBeGreaterThan(lastPace);
  expect(generateFitWorkout(sat[0].workout!).length).toBeGreaterThan(0);
  expect(buildIntervalsIcuEvents(sat, { unit: 'km' })[0].name).toContain(
    '25 × 45/15',
  );
  expect(generateIcs(sat, { unit: 'km', locale: 'en', scope: '1w' })).toContain(
    '25 × 45/15',
  );
});
