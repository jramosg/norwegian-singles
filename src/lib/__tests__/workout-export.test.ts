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
  type MBMarathonSpecificDay,
  type MBSubTDay,
} from '../marathon-build';
import {
  addDays,
  buildMarathonSchedule,
  buildSubTStructuredWorkout,
  buildTaperSchedule,
  buildWeeklySchedule,
  foldIcsLine,
  formatIsoDate,
  generateCsv,
  generateIcs,
  generateIntervalsIcuSchedule,
  generateIntervalsIcuWorkout,
  generateZwo,
  getSessionStepBreakdown,
  getUpcomingMonday,
  selectPrimaryWorkoutForZwo,
  splitWarmupCooldownSec,
} from '../workout-export';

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

it('keeps a short build anchored to the actual weekday and volume', () => {
  const options = {
    marathonDate: '2027-04-17',
    marathonWeeks: 4,
    unit: 'km',
    locale: 'es',
  } as const;
  const sessions = buildMarathonSchedule(SAMPLE_PACES, {
    ...options,
    weeklyHours: 4.5,
  });
  expect(sessions).toHaveLength(28);
  expect(sessions.at(-1)).toMatchObject({
    kind: 'race',
    date: '2027-04-17',
    dayOfWeek: 'saturday',
  });
  expect(sessions[0].dayOfWeek).toBe('sunday');
  const total = (hours: number) =>
    buildMarathonSchedule(SAMPLE_PACES, {
      ...options,
      weeklyHours: hours,
    }).reduce((sum, s) => sum + s.durationMin, 0);
  expect(total(4.5)).toBeLessThan(total(9));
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
      weeklyHours: 6,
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
    expect(kmBreakdown).toEqual({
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
    const weeks = buildMarathonPlan(8);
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
    const weeks = buildMarathonPlan(8);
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
