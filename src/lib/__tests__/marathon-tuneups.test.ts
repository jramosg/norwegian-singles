import { describe, expect, it } from 'vitest';
import {
  buildMarathonPlan,
  findAdjacentMarathonQualityDays,
  getTimedMarathonWorkOptions,
  getWeekDurationMin,
  MARATHON_BUILD,
} from '../marathon-build';
import {
  decodeMarathonTuneUps,
  encodeMarathonTuneUps,
  getDefaultTuneUps,
  getTuneUpDateBounds,
  getTuneUpRaceWarnings,
  isValidMarathonTuneUps,
  pruneTuneUpsForMarathonDate,
  TUNE_UP_DISTANCES,
  validateTuneUpCandidate,
} from '../marathon-tuneups';
import { decodePlanInput, encodePlanInput } from '../plan-url';
import { isValidUserInput } from '../storage';
import { createPlan } from '../plan-generator';
import {
  buildIntervalsIcuEvents,
  buildMarathonSchedule,
  generateCsv,
  generateFitZip,
  generateIcs,
  generateIntervalsIcuSchedule,
  generateZwoZip,
} from '../workout-export';
import { marathonTuneUpCopy } from '../../i18n/marathon-build';
import { locales } from '../../i18n/ui';
import type { MarathonTuneUpRace, UserInput } from '../../types';

// Sunday 18 October 2026 -> 15-week build starts Monday 6 July 2026.
const MARATHON_DATE = '2026-10-18';
const BASE_INPUT: UserInput = {
  raceDistance: '5K',
  raceTime: '20:00',
  weeklyHours: 8,
  unit: 'km',
  marathonDate: MARATHON_DATE,
  marathonWeeks: 15,
};
const BASE_PACES = createPlan(BASE_INPUT).paces;

function findRaces(weeks: ReturnType<typeof buildMarathonPlan>) {
  const found: Array<{
    weekNumber: number;
    dayIndex: number;
    raceName: string;
    distanceM: number;
  }> = [];
  for (const week of weeks) {
    week.days.forEach((day, dayIndex) => {
      if (day.kind === 'race') {
        found.push({
          weekNumber: week.weekNumber,
          dayIndex,
          raceName: day.raceName,
          distanceM: day.distanceM,
        });
      }
    });
  }
  return found;
}

describe('marathon tune-up defaults & regression', () => {
  it('preserves MARATHON_BUILD verbatim for full 15-week default build', () => {
    const defaultPlan = buildMarathonPlan(15, {
      marathonDate: MARATHON_DATE,
    });
    expect(defaultPlan).toEqual(MARATHON_BUILD);

    const explicitDefaults = getDefaultTuneUps(MARATHON_DATE, 15);
    expect(explicitDefaults).toEqual([
      { date: '2026-08-08', distance: 'parkrun' },
      { date: '2026-08-15', distance: 'parkrun' },
      { date: '2026-09-13', distance: '10K' },
      { date: '2026-09-27', distance: '21K' },
    ]);
    expect(
      buildMarathonPlan(15, {
        marathonDate: MARATHON_DATE,
        tuneUps: explicitDefaults,
      }),
    ).toEqual(MARATHON_BUILD);
    expect(getTuneUpRaceWarnings(explicitDefaults, MARATHON_DATE, 15)).toEqual(
      [],
    );
  });

  it('omits out-of-window default races on a 3-week abridged plan', () => {
    expect(getDefaultTuneUps(MARATHON_DATE, 3)).toEqual([]);
    expect(getDefaultTuneUps(MARATHON_DATE, 4)).toEqual([
      { date: '2026-09-27', distance: '21K' },
    ]);
  });
});

describe('skipping all or individual tune-up races', () => {
  it('replaces all tune-up races and post-HM recovery with regular training when skipped', () => {
    const plan = buildMarathonPlan(15, {
      marathonDate: MARATHON_DATE,
      tuneUps: [],
      marathonPaceSecondsPerKm: 320,
    });

    expect(findRaces(plan)).toEqual([
      {
        weekNumber: 15,
        dayIndex: 6,
        raceName: 'Marathon',
        distanceM: 42195,
      },
    ]);

    // Weeks 5 & 6 restore Saturday 10x1000m S and Base Build label
    for (const idx of [4, 5]) {
      expect(plan[idx].label).toBe('Base Build');
      expect(plan[idx].days[5]).toMatchObject({
        kind: 'subT',
        reps: 10,
        distanceM: 1000,
      });
    }

    // Week 10 restores Peak Build, Saturday Sub-T, and pace-scaled 180-min long run
    expect(plan[9].label).toBe('Peak Build');
    expect(plan[9].days[3]).toMatchObject({
      kind: 'subT',
      reps: 6,
      distanceM: 1600,
    });
    expect(plan[9].days[5]).toMatchObject({
      kind: 'subT',
      reps: 10,
      distanceM: 1000,
    });
    expect(plan[9].days[6]).toEqual({ kind: 'easy', durationMin: 180 });

    // Week 12 restores Peak Build and pace-scaled long run
    expect(plan[11].label).toBe('Peak Build');
    expect(plan[11].days[1]).toMatchObject({
      kind: 'subT',
      reps: 3,
      distanceM: 3200,
    });
    expect(plan[11].days[5]).toMatchObject({
      kind: 'subT',
      reps: 10,
      distanceM: 1000,
    });
    expect(plan[11].days[6].kind).toBe('easy');
    if (plan[11].days[6].kind === 'easy') {
      expect(plan[11].days[6].durationMin).toBeGreaterThanOrEqual(135);
    }

    // Week 13 restores regular Tuesday Sub-T while keeping Friday 5x5000m MP & Sunday 10km @ MP
    expect(plan[12].days[1]).toMatchObject({
      kind: 'subT',
      reps: 6,
      distanceM: 1600,
    });
    expect(plan[12].days[4]).toMatchObject({
      kind: 'marathon_specific',
      reps: 5,
      distanceM: 5000,
    });
    expect(plan[12].days[6]).toMatchObject({
      kind: 'marathon_specific',
      reps: 1,
      distanceM: 10000,
    });

    // Zero adjacent quality days in any week
    for (const week of plan) {
      expect(findAdjacentMarathonQualityDays(week.days)).toEqual([]);
    }
  });

  it('removes a single race while preserving the remaining tune-ups', () => {
    const withoutHalf = getDefaultTuneUps(MARATHON_DATE, 15).filter(
      (r) => r.distance !== '21K',
    );
    const plan = buildMarathonPlan(15, {
      marathonDate: MARATHON_DATE,
      tuneUps: withoutHalf,
    });

    expect(findRaces(plan).map((r) => [r.weekNumber, r.raceName])).toEqual([
      [5, 'Parkrun'],
      [6, 'Parkrun'],
      [10, '10K Race'],
      [15, 'Marathon'],
    ]);
    // Week 12 & 13 restore regular training because HM was removed
    expect(plan[11].label).toBe('Peak Build');
    expect(plan[12].days[1].kind).toBe('subT');
  });
});

describe('abridged 3-week build and explicit prior races', () => {
  it('does not prescribe post-HM recovery on a 3-week build without a prior race', () => {
    const plan = buildMarathonPlan(3, { marathonDate: MARATHON_DATE });
    expect(plan).toHaveLength(3);
    expect(plan[0].label).toBe('MP Introduction');
    expect(plan[0].days[0]).toEqual({ kind: 'easy', durationMin: 60 });
    expect(plan[0].days[1]).toMatchObject({
      kind: 'subT',
      reps: 6,
      distanceM: 1600,
    });
    expect(plan[0].days[2]).toEqual({ kind: 'easy', durationMin: 60 });
    expect(plan[0].days[4]).toMatchObject({
      kind: 'marathon_specific',
      reps: 5,
      distanceM: 5000,
    });
    expect(plan[0].days[6]).toMatchObject({
      kind: 'marathon_specific',
      reps: 1,
      distanceM: 10000,
    });
    expect(plan[1]).toEqual({ ...MARATHON_BUILD[13], weekNumber: 2 });
    expect(plan[2]).toEqual({ ...MARATHON_BUILD[14], weekNumber: 3 });
  });

  it('applies Week 1 recovery when a 3-week build includes an explicit prior half marathon', () => {
    // 3-week build starts Monday 2026-09-28; Sunday 2026-09-27 is 1 day prior.
    const priorHm: MarathonTuneUpRace[] = [
      { date: '2026-09-27', distance: '21K' },
    ];
    const plan = buildMarathonPlan(3, {
      marathonDate: MARATHON_DATE,
      tuneUps: priorHm,
    });

    // No duplicate race inserted inside the 3-week window (only Marathon remains)
    expect(findRaces(plan)).toEqual([
      {
        weekNumber: 3,
        dayIndex: 6,
        raceName: 'Marathon',
        distanceM: 42195,
      },
    ]);
    // Mon-Thu of Week 1 become easy recovery days
    for (const dayIdx of [0, 1, 2, 3]) {
      expect(plan[0].days[dayIdx].kind).toBe('easy');
    }
    // Friday 5x5000m MP and Sunday 10km @ MP stay intact
    expect(plan[0].days[4]).toMatchObject({
      kind: 'marathon_specific',
      reps: 5,
      distanceM: 5000,
    });
    expect(plan[0].days[6]).toMatchObject({
      kind: 'marathon_specific',
      reps: 1,
      distanceM: 10000,
    });
  });
});

describe('moved half marathon, multiple races, and cross-week recovery', () => {
  it('moves Half Marathon to 6 weeks before the marathon and recalculates Week 9-10 and Week 12-13', () => {
    // 6 weeks before 2026-10-18 is Sunday 2026-09-06 (Week 9 Sunday)
    const movedHm: MarathonTuneUpRace[] = [
      { date: '2026-09-06', distance: '21K' },
    ];
    const plan = buildMarathonPlan(15, {
      marathonDate: MARATHON_DATE,
      tuneUps: movedHm,
    });

    expect(findRaces(plan)).toEqual([
      {
        weekNumber: 9,
        dayIndex: 6,
        raceName: 'Half Marathon',
        distanceM: 21097,
      },
      {
        weekNumber: 15,
        dayIndex: 6,
        raceName: 'Marathon',
        distanceM: 42195,
      },
    ]);
    expect(getTuneUpRaceWarnings(movedHm, MARATHON_DATE, 15)).toEqual([]);

    // Week 9 gets HM lead-in taper
    expect(plan[8].label).toBe('Half Marathon Tune-up');
    expect(plan[8].days[1]).toMatchObject({
      kind: 'subT',
      reps: 5,
      distanceM: 2000,
    });
    expect(plan[8].days[3]).toMatchObject({
      kind: 'subT',
      reps: 8,
      distanceM: 1000,
    });
    expect(plan[8].days[4].kind).toBe('easy');
    expect(plan[8].days[5]).toMatchObject({ kind: 'easy', durationMin: 50 });

    // Week 10 gets 4 days of post-HM recovery (Mon-Thu easy), Saturday Sub-T, trimmed Sunday LR
    for (const dayIdx of [0, 1, 2, 3, 4]) {
      expect(plan[9].days[dayIdx].kind).toBe('easy');
    }
    expect(plan[9].days[5]).toMatchObject({
      kind: 'subT',
      reps: 10,
      distanceM: 1000,
    });
    expect(plan[9].days[6]).toEqual({ kind: 'easy', durationMin: 120 });

    // Week 12 & 13 restore regular training
    expect(plan[11].label).toBe('Peak Build');
    expect(plan[11].days[6].kind).toBe('easy');
    expect(plan[12].days[1]).toMatchObject({
      kind: 'subT',
      reps: 6,
      distanceM: 1600,
    });
  });

  it('handles two races a month apart cleanly without warnings or duplicate workouts', () => {
    // 10K on Week 7 Sunday (2026-08-23) + Half Marathon on Week 11 Sunday (2026-09-20)
    const twoRaces: MarathonTuneUpRace[] = [
      { date: '2026-08-23', distance: '10K' },
      { date: '2026-09-20', distance: '21K' },
    ];
    const plan = buildMarathonPlan(15, {
      marathonDate: MARATHON_DATE,
      tuneUps: twoRaces,
    });

    expect(getTuneUpRaceWarnings(twoRaces, MARATHON_DATE, 15)).toEqual([]);
    expect(findRaces(plan).map((r) => [r.weekNumber, r.raceName])).toEqual([
      [7, '10K Race'],
      [11, 'Half Marathon'],
      [15, 'Marathon'],
    ]);
    // Week 7 Sat 3x5000m MP converted to easy lead-in before Sun 10K
    expect(plan[6].days[5].kind).toBe('easy');
    // Week 11 Sat 3x5000m MP converted to easy lead-in before Sun HM
    expect(plan[10].days[5]).toMatchObject({ kind: 'easy', durationMin: 50 });
    // Week 12 Mon-Thu converted to post-HM easy recovery
    for (const dayIdx of [0, 1, 2, 3]) {
      expect(plan[11].days[dayIdx].kind).toBe('easy');
    }
    // Week 13 restores normal Tuesday Sub-T
    expect(plan[12].days[1].kind).toBe('subT');
  });

  it('handles mid-week races without leaving adjacent quality workouts', () => {
    // Week 4 Wednesday (2026-07-29) 10K race
    const midweek: MarathonTuneUpRace[] = [
      { date: '2026-07-29', distance: '10K' },
    ];
    const plan = buildMarathonPlan(15, {
      marathonDate: MARATHON_DATE,
      tuneUps: midweek,
    });

    expect(plan[3].days[2]).toMatchObject({ kind: 'race', distanceM: 10000 });
    // Tue before and Thu after must be easy (no back-to-back hard days around Wed race)
    expect(plan[3].days[1].kind).toBe('easy');
    expect(plan[3].days[3].kind).toBe('easy');
    // Saturday 10x1000m stays intact
    expect(plan[3].days[5].kind).toBe('subT');
  });
});

describe('taper protection and spacing warnings', () => {
  it('warns and protects marathon taper when a race lands inside marathon race week', () => {
    // Thursday of Week 15 (3 days before marathon)
    const lateRace: MarathonTuneUpRace[] = [
      { date: '2026-10-15', distance: '5K' },
    ];
    const warnings = getTuneUpRaceWarnings(lateRace, MARATHON_DATE, 15);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].code).toBe('taper_conflict');
    expect(warnings[0].daysGap).toBe(3);

    const plan = buildMarathonPlan(15, {
      marathonDate: MARATHON_DATE,
      tuneUps: lateRace,
    });
    const w15 = plan[14];
    expect(w15.label).toBe('Taper & Race');
    expect(w15.days[3]).toMatchObject({ kind: 'race', distanceM: 5000 });
    // Marathon on Sunday remains fixed
    expect(w15.days[6]).toMatchObject({ kind: 'race', distanceM: 42195 });
    // Week 15 Tuesday Sub-T converted to easy rather than stacking hard sessions in race week
    expect(w15.days[1].kind).toBe('easy');
    // Easy taper caps respected (Saturday stays 25 min, Friday <= 40 min)
    expect(w15.days[5]).toEqual({ kind: 'easy', durationMin: 25 });
    expect(w15.days[4]).toEqual({ kind: 'easy', durationMin: 40 });
  });

  it('warns on a Half Marathon 2 weeks before the marathon and clears Week 14 Tuesday progression', () => {
    const closeHm: MarathonTuneUpRace[] = [
      { date: '2026-10-04', distance: '21K' }, // Week 13 Sunday (14 days out)
    ];
    const warnings = getTuneUpRaceWarnings(closeHm, MARATHON_DATE, 15);
    expect(warnings.some((w) => w.code === 'close_to_marathon')).toBe(true);

    const plan = buildMarathonPlan(15, {
      marathonDate: MARATHON_DATE,
      tuneUps: closeHm,
    });
    expect(plan[12].days[6]).toMatchObject({ kind: 'race', distanceM: 21097 });
    // Week 14 Mon-Thu become recovery instead of stacking 3x8000m progressive 2 days after HM
    for (const dayIdx of [0, 1, 2, 3]) {
      expect(plan[13].days[dayIdx].kind).toBe('easy');
    }
  });

  it('warns on closely spaced races without overwriting either race', () => {
    const crowded: MarathonTuneUpRace[] = [
      { date: '2026-09-06', distance: '21K' },
      { date: '2026-09-13', distance: '10K' },
    ];
    const warnings = getTuneUpRaceWarnings(crowded, MARATHON_DATE, 15);
    expect(warnings.some((w) => w.code === 'races_too_close')).toBe(true);

    const plan = buildMarathonPlan(15, {
      marathonDate: MARATHON_DATE,
      tuneUps: crowded,
    });
    expect(findRaces(plan).map((r) => [r.weekNumber, r.raceName])).toEqual([
      [9, 'Half Marathon'],
      [10, '10K Race'],
      [15, 'Marathon'],
    ]);
    // All days between the two races (Mon-Sat of Week 10) become easy recovery
    for (let d = 0; d < 6; d++) {
      expect(plan[9].days[d].kind).toBe('easy');
    }
  });
});

describe('timed adaptation (#172), schedule options, and workout settings compatibility', () => {
  it('applies timed adaptation and weekly budget trimming to customized tune-up schedules', () => {
    const timedWork = getTimedMarathonWorkOptions(
      { marathonWorkoutMode: 'time', weeklyHours: 8 },
      BASE_PACES,
    );
    const plan = buildMarathonPlan(3, {
      marathonDate: MARATHON_DATE,
      timedWork,
      settings: { warmup: { minutes: 12 }, cooldown: { minutes: 8 } },
    });

    // Restored Week 13 Tuesday 6x1600m gets timed 6-minute reps (360s)
    const tue = plan[0].days[1];
    expect(tue.kind).toBe('subT');
    if (tue.kind === 'subT') {
      expect(tue.timed?.repSeconds).toBe(360);
    }
    // Week 13 Friday 5x5000m keeps timed adaptation
    const fri = plan[0].days[4];
    expect(fri.kind).toBe('marathon_specific');
    if (fri.kind === 'marathon_specific') {
      expect(fri.timed?.repSeconds).toBeGreaterThanOrEqual(900);
      expect(fri.timed?.repSeconds).toBeLessThanOrEqual(1080);
    }
    expect(
      getWeekDurationMin(plan[0], BASE_PACES.marathonPace, BASE_PACES, {
        warmup: { minutes: 12 },
        cooldown: { minutes: 8 },
      }),
    ).toBeGreaterThan(0);
  });

  it('pins custom race dates under runDays, longRunDay, and dayOrder', () => {
    const custom: MarathonTuneUpRace[] = [
      { date: '2026-09-06', distance: '21K' }, // Week 9 Sunday
    ];
    const plan = buildMarathonPlan(15, {
      marathonDate: MARATHON_DATE,
      tuneUps: custom,
      runDays: 5,
      longRunDay: 'saturday',
      dayOrder: [0, 2, 1, 3, 4, 5, 6],
    });
    expect(plan[8].days[6]).toMatchObject({ kind: 'race', distanceM: 21097 });
    expect(plan[14].days[6]).toMatchObject({ kind: 'race', distanceM: 42195 });
    for (const week of plan) {
      expect(week.days.filter((d) => d.kind !== 'rest')).toHaveLength(5);
    }
  });
});

describe('URL, storage, validation, and dated exports', () => {
  it('round-trips skip-all and custom tune-ups in plan URLs while omitting book defaults', () => {
    // Default omits mt
    const defaultQs = encodePlanInput(BASE_INPUT);
    expect(new URLSearchParams(defaultQs).has('mt')).toBe(false);

    // Skip all encodes mt=none
    const skippedQs = encodePlanInput({ ...BASE_INPUT, marathonTuneUps: [] });
    expect(new URLSearchParams(skippedQs).get('mt')).toBe('none');
    expect(
      decodePlanInput(new URLSearchParams(skippedQs))?.marathonTuneUps,
    ).toEqual([]);

    // Custom races + timed adaptation + datedOverrides all coexist cleanly
    const custom: MarathonTuneUpRace[] = [
      { date: '2026-08-23', distance: '10K' },
      { date: '2026-09-20', distance: '21K' },
    ];
    const fullInput: UserInput = {
      ...BASE_INPUT,
      marathonWorkoutMode: 'time',
      marathonTuneUps: custom,
      datedOverrides: { '2026-07-07': { kind: 'easy', durationMin: 55 } },
    };
    const qs = encodePlanInput(fullInput, { tab: 'marathon' });
    const decoded = decodePlanInput(new URLSearchParams(qs));
    expect(decoded?.marathonTuneUps).toEqual(custom);
    expect(decoded?.marathonWorkoutMode).toBe('time');
    expect(decoded?.datedOverrides).toEqual(fullInput.datedOverrides);
    expect(encodeMarathonTuneUps(undefined)).toBeUndefined();
    expect(decodeMarathonTuneUps('garbage', MARATHON_DATE, 15)).toBeUndefined();
  });

  it('validates storage inputs and candidate dates', () => {
    expect(isValidUserInput({ ...BASE_INPUT, marathonTuneUps: [] })).toBe(true);
    expect(
      isValidUserInput({
        ...BASE_INPUT,
        marathonTuneUps: [{ date: '2026-09-06', distance: '21K' }],
      }),
    ).toBe(true);
    // Rejects tune-ups without a marathon date
    expect(
      isValidUserInput({
        ...BASE_INPUT,
        marathonDate: undefined,
        marathonWeeks: undefined,
        marathonTuneUps: [],
      }),
    ).toBe(false);
    // Rejects duplicate dates
    expect(
      isValidMarathonTuneUps([
        { date: '2026-09-06', distance: '10K' },
        { date: '2026-09-06', distance: '21K' },
      ]),
    ).toBe(false);

    const bounds = getTuneUpDateBounds(MARATHON_DATE, 3)!;
    expect(bounds.buildStart).toBe('2026-09-28');
    expect(bounds.minDate).toBe('2026-09-21');
    expect(bounds.maxDate).toBe('2026-10-17');

    expect(
      validateTuneUpCandidate({
        date: MARATHON_DATE,
        existingRaces: [],
        marathonDate: MARATHON_DATE,
        totalWeeks: 15,
      }),
    ).toBe('on_or_after_marathon');
    expect(
      validateTuneUpCandidate({
        date: '2026-01-01',
        existingRaces: [],
        marathonDate: MARATHON_DATE,
        totalWeeks: 15,
      }),
    ).toBe('too_early');
    expect(
      validateTuneUpCandidate({
        date: '2026-09-06',
        existingRaces: [{ date: '2026-09-06', distance: '21K' }],
        marathonDate: MARATHON_DATE,
        totalWeeks: 15,
      }),
    ).toBe('duplicate_date');

    // Prunes invalid dates if marathon date moves earlier
    expect(
      pruneTuneUpsForMarathonDate(
        [
          { date: '2026-08-23', distance: '10K' },
          { date: '2026-10-10', distance: '21K' },
        ],
        '2026-09-20',
        15,
      ),
    ).toEqual([{ date: '2026-08-23', distance: '10K' }]);
  });

  it('reflects configured tune-ups across ICS, CSV, Intervals.icu, FIT ZIP, and ZWO ZIP in km and miles', () => {
    const movedHm: MarathonTuneUpRace[] = [
      { date: '2026-09-06', distance: '21K' },
    ];
    for (const unit of ['km', 'mile'] as const) {
      const sessions = buildMarathonSchedule(BASE_PACES, {
        marathonDate: MARATHON_DATE,
        marathonWeeks: 15,
        tuneUps: movedHm,
        unit,
        locale: 'en',
      });
      const raceSessions = sessions.filter((s) => s.kind === 'race');
      expect(raceSessions.map((s) => s.date)).toEqual([
        '2026-09-06',
        '2026-10-18',
      ]);
      // Week 10 Tue (2026-09-08) is post-HM easy recovery in export
      const tueAfterHm = sessions.find((s) => s.date === '2026-09-08');
      expect(tueAfterHm?.kind).toBe('easy');
      // Week 13 Tue (2026-09-29) is restored Sub-T in export
      const w13Tue = sessions.find((s) => s.date === '2026-09-29');
      expect(w13Tue?.kind).toBe('subT');

      const ics = generateIcs(sessions, {
        scope: 'marathon_15w',
        unit,
        locale: 'en',
      });
      expect(ics).toContain('DTSTART;VALUE=DATE:20260906');
      expect(ics).toContain('Half Marathon');
      expect(ics).not.toContain('Parkrun');

      const csv = generateCsv(sessions, 'en');
      expect(csv).toContain('2026-09-06');
      expect(csv).toContain('Half Marathon');

      const intervalsText = generateIntervalsIcuSchedule(sessions, unit, 'en');
      expect(intervalsText).toContain('# 2026-09-06');
      const events = buildIntervalsIcuEvents(sessions, { unit });
      // Race days have no structured workout payload; easy recovery and restored Sub-T do
      expect(
        events.some((e) => e.start_date_local.startsWith('2026-09-06')),
      ).toBe(false);
      expect(
        events.some((e) => e.start_date_local.startsWith('2026-09-29')),
      ).toBe(true);
      expect(generateFitZip(sessions).byteLength).toBeGreaterThan(0);
      expect(generateZwoZip(sessions, unit).byteLength).toBeGreaterThan(0);
    }
  });

  it('provides non-empty localized tune-up UI copy across all 7 locales', () => {
    for (const locale of locales) {
      const c = marathonTuneUpCopy[locale];
      expect(c.heading.trim()).not.toBe('');
      expect(c.summaryDefault(4).trim()).not.toBe('');
      expect(c.summaryDefault(0).trim()).not.toBe('');
      expect(c.summarySkipped.trim()).not.toBe('');
      expect(c.summaryCustom(2).trim()).not.toBe('');
      expect(c.warningTaperConflict('10K (15 Oct)', 3).trim()).not.toBe('');
      expect(
        c.warningCloseToMarathon('Half Marathon (4 Oct)', 14).trim(),
      ).not.toBe('');
      expect(c.warningRacesTooClose('Half Marathon', '10K', 7).trim()).not.toBe(
        '',
      );
      for (const dist of TUNE_UP_DISTANCES) {
        expect(c.distances[dist].trim()).not.toBe('');
      }
    }
  });
});
