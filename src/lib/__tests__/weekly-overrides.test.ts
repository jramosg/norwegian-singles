import { describe, expect, it } from 'vitest';
import { createPlan } from '../plan-generator';
import {
  applySubTModeToWeeklyPlan,
  buildAdaptedWeeklyPlan,
  type DoubleDaySession,
  type SubTSession,
} from '../training-plans';
import { computeWeeklyVolume } from '../weekly-volume';
import { decodePlanInput, encodePlanInput } from '../plan-url';
import { isValidUserInput } from '../storage';
import { makeXSession, validWorkout, workoutVolume } from '../custom-workouts';
import {
  applyDatedOverridesForWeek,
  applySessionOverrides,
  combineDoubleEasyMinutes,
  computeEasyBalance4to1,
  countDatedOverridesForWeek,
  decodeDatedSessionOverrides,
  decodeSessionOverrides,
  encodeDatedSessionOverrides,
  encodeSessionOverrides,
  isValidSessionOverride,
  makeDatedSlotKey,
  makeSlotKey,
  MAX_EASY_OVERRIDE_MIN,
  pruneDatedSessionOverrides,
  pruneSessionOverrides,
  sessionToBuilderWorkout,
  SUB_T_PRESETS,
  subTPresetToOverride,
  swapSessionOverrides,
} from '../weekly-overrides';
import {
  addDays,
  buildWeeklySchedule,
  generateCsv,
  generateFitWorkout,
  generateIcs,
  generateIntervalsIcuSchedule,
  generateZwo,
} from '../workout-export';
import { locales } from '../../i18n/ui';
import { getWorkoutExportCopy } from '../../i18n/island-copy';
import { sessionOverrideText } from '../../i18n/session-overrides';
import type {
  DatedSessionOverrides,
  SessionOverrides,
  UserInput,
} from '../../types';

const enExportCopy = getWorkoutExportCopy('en');

const fastInput: UserInput = {
  raceDistance: '5K',
  raceTime: '17:00',
  weeklyHours: 7,
  unit: 'km',
};
const slowInput: UserInput = {
  raceDistance: '5K',
  raceTime: '25:00',
  weeklyHours: 6,
  unit: 'km',
};

describe('weekly session overrides and bidirectional 4:1 easy allocation (#183)', () => {
  it('handles 3x10 to 3x11 (+3 min Sub-T) plus optional 4:1 easy (+12 min = +15 min total) with unchanged recovery', () => {
    const plan = createPlan(fastInput);
    const base = buildAdaptedWeeklyPlan(7);
    const baseVol = computeWeeklyVolume(base, plan.paces);
    expect(baseVol.totalMinutes).toBe(420);
    expect(baseVol.subTMinutes).toBe(90);

    const overrides: SessionOverrides = {
      '1': {
        kind: 'subT',
        reps: 3,
        repDurationMin: 11,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
      },
    };
    const bumped = applySessionOverrides(base, overrides, plan.paces);
    const tue = bumped.days[1] as SubTSession;
    expect(tue.reps).toBe(3);
    expect(tue.repDurationMin).toBe(11);
    expect(tue.recoverySeconds).toBe(90);
    expect(tue.totalDurationMin).toBe(63); // 60 + 3, WU+CD (27) and recovery (3) unchanged

    const bumpedVol = computeWeeklyVolume(bumped, plan.paces);
    expect(bumpedVol.subTMinutes).toBe(93);
    expect(bumpedVol.totalMinutes).toBe(423);

    const balance = computeEasyBalance4to1(bumped, 3, 6)!;
    expect(balance).not.toBeNull();
    expect(balance.requestedEasyDelta).toBe(12);
    expect(balance.actualEasyDelta).toBe(12);
    expect(balance.totalDeltaMin).toBe(15);
    expect(balance.evenDistribution.map((a) => a.deltaMin)).toEqual([4, 4, 4]);

    const balancedOverrides: SessionOverrides = { ...overrides };
    for (const alloc of balance.evenDistribution) {
      balancedOverrides[alloc.slot] = {
        kind: 'easy',
        durationMin: alloc.toMin,
      };
    }
    const balanced = applySessionOverrides(base, balancedOverrides, plan.paces);
    const balancedVol = computeWeeklyVolume(balanced, plan.paces);
    expect(balancedVol.totalMinutes).toBe(435); // 7h 15m (+15 min)
    expect(balancedVol.subTMinutes).toBe(93);
    expect(balancedVol.subTPercent).toBeCloseTo(21.38, 1);
  });

  it('supports bidirectional 4:1 reductions without dropping easy runs below 15 min or modifying rest days', () => {
    const plan = createPlan({ ...fastInput, weeklyHours: 8, runDays: 5 });
    const base = buildAdaptedWeeklyPlan(8, { runDays: 5 });
    // Reduce Tuesday 4x10 -> 3x10 (-10 min Sub-T => -40 min easy requested)
    const reduced = applySessionOverrides(
      base,
      {
        '1': {
          kind: 'subT',
          reps: 3,
          repDurationMin: 10,
          paceColumn: 'rep10min',
          recoverySeconds: 90,
        },
      },
      plan.paces,
    );
    const balance = computeEasyBalance4to1(reduced, -10, 6)!;
    expect(balance).not.toBeNull();
    expect(balance.requestedEasyDelta).toBe(-40);
    expect(balance.actualEasyDelta).toBe(-40);
    expect(balance.totalDeltaMin).toBe(-50);
    // Rest days (Mon=0, Fri=4) must never appear in allocations
    expect(
      balance.evenDistribution.every((a) => a.dayIdx !== 0 && a.dayIdx !== 4),
    ).toBe(true);
    expect(balance.evenDistribution.every((a) => a.toMin >= 15)).toBe(true);

    // Extreme reduction clamps cleanly at 15 min per easy run
    const tiny = computeEasyBalance4to1(
      buildAdaptedWeeklyPlan(4.5, { runDays: 4 }),
      -30,
      6,
    )!;
    expect(tiny.evenDistribution.every((a) => a.toMin >= 15)).toBe(true);
    expect(Math.abs(tiny.actualEasyDelta)).toBeLessThan(
      Math.abs(tiny.requestedEasyDelta),
    );
  });

  it('supports independent AM/PM edits on high-volume double easy and double threshold weeks', () => {
    const input: UserInput = {
      ...fastInput,
      weeklyHours: 12,
      doubleThreshold: true,
    };
    const plan = createPlan(input);
    const base = buildAdaptedWeeklyPlan(12, { doubleThreshold: true });
    const overrides: SessionOverrides = {
      '0a': { kind: 'easy', durationMin: 65 },
      '0p': { kind: 'easy', durationMin: 55 },
      '1a': {
        kind: 'subT',
        reps: 6,
        repDurationMin: 6,
        paceColumn: 'rep6min',
        recoverySeconds: 60,
      },
      '1p': {
        kind: 'subT',
        reps: 9,
        repDurationMin: 3,
        paceColumn: 'rep3min',
        recoverySeconds: 60,
      },
    };
    const edited = applySessionOverrides(base, overrides, plan.paces);
    const mon = edited.days[0] as DoubleDaySession;
    expect(mon.morning.durationMin).toBe(65);
    expect(mon.afternoon.durationMin).toBe(55);
    const vol = computeWeeklyVolume(edited, plan.paces);
    // +6 min on Tue AM (5x6 -> 6x6) +3 min on Tue PM (8x3 -> 9x3) = +9 min Sub-T (108 -> 117)
    expect(vol.subTMinutes).toBe(117);
  });

  it('handles distance mode overrides across different runner abilities and preserves global WU/CD', () => {
    const fast = createPlan({
      ...fastInput,
      subTMode: 'distance',
      workoutSettings: { warmup: { minutes: 15 }, cooldown: { minutes: 10 } },
    });
    const slow = createPlan({
      ...slowInput,
      subTMode: 'distance',
      workoutSettings: { warmup: { minutes: 15 }, cooldown: { minutes: 10 } },
    });
    const ov: SessionOverrides = {
      '1': {
        kind: 'subT',
        reps: 3,
        repDistanceM: 3200,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
      },
    };
    const fastPlan = applySessionOverrides(
      applySubTModeToWeeklyPlan(
        buildAdaptedWeeklyPlan(7),
        fast.paces,
        'distance',
      ),
      ov,
      fast.paces,
    );
    const slowPlan = applySessionOverrides(
      applySubTModeToWeeklyPlan(
        buildAdaptedWeeklyPlan(6),
        slow.paces,
        'distance',
      ),
      ov,
      slow.paces,
    );
    const fastVol = computeWeeklyVolume(
      fastPlan,
      fast.paces,
      fast.input.workoutSettings,
    );
    const slowVol = computeWeeklyVolume(
      slowPlan,
      slow.paces,
      slow.input.workoutSettings,
    );
    // Slower runner takes significantly more Sub-T minutes for the same 3x3200m
    expect(slowVol.subTMinutes).toBeGreaterThan(fastVol.subTMinutes + 10);
  });

  it('encodes and decodes shareable URLs cleanly and validates storage inputs', () => {
    const overrides: SessionOverrides = {
      '0': { kind: 'easy', durationMin: 59 },
      '1': {
        kind: 'subT',
        reps: 3,
        repDurationMin: 11,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
      },
      '2p': { kind: 'easy', durationMin: 44 },
      '3': {
        kind: 'subT',
        reps: 5,
        repDistanceM: 2000,
        paceColumn: 'rep6min',
        recoverySeconds: 75,
      },
    };
    const encoded = encodeSessionOverrides(overrides);
    expect(encoded).toBe('0:e59,1:t3x11x90p10,2p:e44,3:d5x2000x75p6');
    expect(decodeSessionOverrides(encoded)).toEqual(overrides);

    const fullInput: UserInput = {
      ...fastInput,
      weeklyHours: 9.25,
      sessionOverrides: overrides,
    };
    expect(isValidUserInput(fullInput)).toBe(true);
    const decoded = decodePlanInput(
      new URLSearchParams(encodePlanInput(fullInput)),
    )!;
    expect(decoded.sessionOverrides).toEqual(overrides);
    expect(decoded.weeklyHours).toBe(9.25);

    // Rejects invalid / tampered overrides
    expect(decodeSessionOverrides('0:e5,1:t99x99x999p10,bad')).toBeUndefined();
    expect(
      isValidUserInput({
        ...fastInput,
        sessionOverrides: { '0': { kind: 'easy', durationMin: 2 } },
      }),
    ).toBe(false);
  });

  it('swaps override keys with days and prunes no-op overrides', () => {
    const base = buildAdaptedWeeklyPlan(7);
    const swapped = swapSessionOverrides(
      {
        '0': { kind: 'easy', durationMin: 65 },
        '1': {
          kind: 'subT',
          reps: 3,
          repDurationMin: 11,
          paceColumn: 'rep10min',
          recoverySeconds: 90,
        },
      },
      0,
      1,
    );
    expect(swapped?.['1']).toEqual({ kind: 'easy', durationMin: 65 });
    expect(swapped?.['0']).toMatchObject({ kind: 'subT', repDurationMin: 11 });

    // Override identical to base Monday (55 min) gets pruned to undefined
    expect(
      pruneSessionOverrides(base, {
        [makeSlotKey(0)]: { kind: 'easy', durationMin: 55 },
      }),
    ).toBeUndefined();
  });

  it('keeps exports (Intervals.icu, FIT, ZWO, ICS, CSV) consistent with overridden sessions', () => {
    const plan = createPlan(fastInput);
    const base = buildAdaptedWeeklyPlan(7);
    const edited = applySessionOverrides(
      base,
      {
        '0': { kind: 'easy', durationMin: 59 },
        '1': {
          kind: 'subT',
          reps: 3,
          repDurationMin: 11,
          paceColumn: 'rep10min',
          recoverySeconds: 75,
        },
      },
      plan.paces,
    );
    const sessions = buildWeeklySchedule(edited, plan.paces, {
      startDate: '2027-01-04',
      weeks: 1,
      unit: 'km',
      locale: 'en',
      copy: enExportCopy,
    });
    const mon = sessions.find((s) => s.dayOfWeek === 'monday')!;
    const tue = sessions.find((s) => s.dayOfWeek === 'tuesday')!;
    expect(mon.durationMin).toBe(59);
    expect(tue.title).toBe('3 × 11 min');
    expect(tue.workout?.recoverySec).toBe(75);

    const intervalsText = generateIntervalsIcuSchedule(
      sessions,
      'km',
      enExportCopy,
    );
    expect(intervalsText).toContain('Tuesday: 3 × 11 min');
    expect(intervalsText).toContain('Main Set 2x');
    expect(intervalsText).toContain('- 11m');
    expect(intervalsText).toContain('- 75s intensity=rest');
    expect(intervalsText).toContain('- 59m');

    expect(generateFitWorkout(tue.workout!).byteLength).toBeGreaterThan(100);
    expect(generateZwo(tue.workout!, 'km')).toContain('OnDuration="660"');
    expect(
      generateIcs(sessions, { unit: 'km', copy: enExportCopy, scope: '1w' }),
    ).toContain('3 × 11 min');
    expect(generateCsv(sessions, enExportCopy)).toContain('3 × 11 min');
  });

  it('isolates typed dated single Sub-T 3x10->3x11 (+3 min Sub-T) to the selected week while keeping X subT=0', () => {
    const plan = createPlan(fastInput);
    const base = buildAdaptedWeeklyPlan(7);
    const week1Dates = Array.from({ length: 7 }, (_, i) =>
      addDays('2027-01-04', i),
    );
    const week2Dates = Array.from({ length: 7 }, (_, i) =>
      addDays('2027-01-11', i),
    );
    const datedOverrides: DatedSessionOverrides = {
      [makeDatedSlotKey('2027-01-05')]: {
        kind: 'subT',
        reps: 3,
        repDurationMin: 11,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
      },
    };

    const week1 = applyDatedOverridesForWeek(
      base,
      datedOverrides,
      week1Dates,
      plan.paces,
    );
    const week2 = applyDatedOverridesForWeek(
      base,
      datedOverrides,
      week2Dates,
      plan.paces,
    );

    const w1Vol = computeWeeklyVolume(week1, plan.paces);
    const w2Vol = computeWeeklyVolume(week2, plan.paces);
    expect(w1Vol.subTMinutes).toBe(93); // 90 + 3 exact (NOT dropped to 0)
    expect(w2Vol.subTMinutes).toBe(90); // next week unaffected
    expect((week1.days[1] as SubTSession).repDurationMin).toBe(11);
    expect((week2.days[1] as SubTSession).repDurationMin).toBe(10);

    // Genuine X workout remains subTMinutes = 0
    const xVol = workoutVolume(makeXSession(plan.paces, 25), plan.paces);
    expect(xVol.subTMinutes).toBe(0);
    expect(xVol.workMinutes).toBeCloseTo(18.75, 2);
  });

  it('supports exact minute-level weekly targets below 9h (e.g. 6h 15m and 4h 45m)', () => {
    const plan615 = createPlan({ ...fastInput, weeklyHours: 6.25 });
    const week615 = buildAdaptedWeeklyPlan(6.25);
    const vol615 = computeWeeklyVolume(week615, plan615.paces);
    expect(week615.label).toBe('6h 15m');
    expect(vol615.totalMinutes).toBe(375);
    expect(vol615.subTMinutes).toBe(87);
    expect(vol615.subTPercent).toBeCloseTo(23.2, 1);

    const encoded = new URLSearchParams(
      encodePlanInput({ ...fastInput, weeklyHours: 6.25 }),
    );
    expect(decodePlanInput(encoded)?.weeklyHours).toBe(6.25);

    // 4h 45m on its default 6-day plan (Mon rest) distributes +15 min across Wed + Fri
    const week445 = buildAdaptedWeeklyPlan(4.75);
    const vol445 = computeWeeklyVolume(week445, plan615.paces);
    expect(week445.label).toBe('4h 45m');
    expect(vol445.totalMinutes).toBe(285);
    expect(week445.days[0].kind).toBe('rest');
  });

  it('persists 12h dated easy and AM/PM Sub-T edits only for selected week across URL, storage, and multi-week export', () => {
    const input12h: UserInput = {
      ...fastInput,
      weeklyHours: 12,
      doubleThreshold: true,
      xSession: true,
      datedOverrides: {
        [makeDatedSlotKey('2027-01-04', 'morning')]: {
          kind: 'easy',
          durationMin: 50,
        },
        [makeDatedSlotKey('2027-01-05', 'morning')]: {
          kind: 'subT',
          reps: 6,
          repDurationMin: 6,
          paceColumn: 'rep6min',
          recoverySeconds: 60,
        },
        [makeDatedSlotKey('2027-01-05', 'afternoon')]: {
          kind: 'subT',
          reps: 9,
          repDurationMin: 3,
          paceColumn: 'rep3min',
          recoverySeconds: 60,
        },
      },
    };
    expect(isValidUserInput(input12h)).toBe(true);
    expect(
      isValidUserInput({
        ...input12h,
        datedOverrides: { '2027-02-31': { kind: 'easy', durationMin: 50 } },
      }),
    ).toBe(false);

    const encoded = encodeDatedSessionOverrides(input12h.datedOverrides);
    expect(encoded).toBe(
      '2027-01-04a:e50,2027-01-05a:t6x6x60p6,2027-01-05p:t9x3x60p3',
    );
    expect(decodeDatedSessionOverrides(encoded)).toEqual(
      input12h.datedOverrides,
    );
    expect(decodeDatedSessionOverrides('2027-02-31:e50,bad')).toBeUndefined();

    const urlDecoded = decodePlanInput(
      new URLSearchParams(encodePlanInput(input12h)),
    )!;
    expect(urlDecoded.datedOverrides).toEqual(input12h.datedOverrides);

    const plan = createPlan(urlDecoded);
    const recurring = buildAdaptedWeeklyPlan(12, {
      doubleThreshold: true,
      xSession: true,
    });
    const pruned = pruneDatedSessionOverrides(
      recurring,
      urlDecoded.datedOverrides,
    );
    expect(pruned).toEqual(input12h.datedOverrides);

    const week1Dates = Array.from({ length: 7 }, (_, i) =>
      addDays('2027-01-04', i),
    );
    const week2Dates = Array.from({ length: 7 }, (_, i) =>
      addDays('2027-01-11', i),
    );
    expect(countDatedOverridesForWeek(pruned, week1Dates)).toBe(3);
    expect(countDatedOverridesForWeek(pruned, week2Dates)).toBe(0);

    const week1 = applyDatedOverridesForWeek(
      recurring,
      pruned,
      week1Dates,
      plan.paces,
    );
    const week2 = applyDatedOverridesForWeek(
      recurring,
      pruned,
      week2Dates,
      plan.paces,
    );
    const w1Vol = computeWeeklyVolume(week1, plan.paces);
    const w2Vol = computeWeeklyVolume(week2, plan.paces);
    // Week 1: Tue AM +6 min (5x6 -> 6x6), Tue PM +3 min (8x3 -> 9x3) -> 108 + 9 = 117 Sub-T
    expect(w1Vol.subTMinutes).toBe(117);
    expect(w1Vol.xMinutes).toBeCloseTo(18.75, 2);
    expect((week1.days[0] as DoubleDaySession).morning.durationMin).toBe(50);
    // Week 2: completely untouched
    expect(w2Vol.subTMinutes).toBe(108);
    expect(w2Vol.xMinutes).toBeCloseTo(18.75, 2);
    expect((week2.days[0] as DoubleDaySession).morning.durationMin).toBe(60);

    // 2-week calendar export applies dated overrides only to Week 1
    const twoWeeks = buildWeeklySchedule(recurring, plan.paces, {
      startDate: '2027-01-04',
      weeks: 2,
      datedOverrides: pruned,
      unit: 'km',
      locale: 'en',
      copy: enExportCopy,
    });
    const monW1Am = twoWeeks.find(
      (s) => s.date === '2027-01-04' && s.slot === 'AM',
    )!;
    const monW2Am = twoWeeks.find(
      (s) => s.date === '2027-01-11' && s.slot === 'AM',
    )!;
    const tueW1Am = twoWeeks.find(
      (s) => s.date === '2027-01-05' && s.slot === 'AM',
    )!;
    const tueW1Pm = twoWeeks.find(
      (s) => s.date === '2027-01-05' && s.slot === 'PM',
    )!;
    const tueW2Am = twoWeeks.find(
      (s) => s.date === '2027-01-12' && s.slot === 'AM',
    )!;
    const tueW2Pm = twoWeeks.find(
      (s) => s.date === '2027-01-12' && s.slot === 'PM',
    )!;
    expect(monW1Am.durationMin).toBe(50);
    expect(monW2Am.durationMin).toBe(60);
    expect(tueW1Am.title).toContain('6 × 6 min');
    expect(tueW1Pm.title).toContain('9 × 3 min');
    expect(tueW2Am.title).toContain('5 × 6 min');
    expect(tueW2Pm.title).toContain('8 × 3 min');
    expect(monW1Am.startHour).toBeUndefined();
    expect(tueW1Pm.startHour).toBeUndefined();

    const ics = generateIcs(twoWeeks, {
      unit: 'km',
      copy: enExportCopy,
      scope: '6w',
    });
    expect(ics).toContain('6 × 6 min');
    expect(ics).toContain('5 × 6 min');
    const csv = generateCsv(twoWeeks, enExportCopy);
    expect(csv).toContain(
      '1,12h 00m,2027-01-04,Monday,Easy,AM Easy run · 50 min',
    );
    expect(csv).toContain(
      '1,12h 00m,2027-01-05,Tuesday,Sub-Threshold,AM 6 × 6 min',
    );
    expect(csv).toContain(
      '1,12h 00m,2027-01-05,Tuesday,Sub-Threshold,PM 9 × 3 min',
    );
    expect(csv).toContain(
      '2,12h 00m,2027-01-11,Monday,Easy,AM Easy run · 60 min',
    );
    expect(csv).toContain(
      '2,12h 00m,2027-01-12,Tuesday,Sub-Threshold,AM 5 × 6 min',
    );
    expect(csv).toContain(
      '2,12h 00m,2027-01-12,Tuesday,Sub-Threshold,PM 8 × 3 min',
    );
  });
  it('joins a double easy day into one recurring easy run and restores AM/PM on reset', () => {
    const input: UserInput = {
      ...fastInput,
      weeklyHours: 12,
      doubleThreshold: true,
    };
    const plan = createPlan(input);
    const base = buildAdaptedWeeklyPlan(12, { doubleThreshold: true });
    const monday = base.days[0] as DoubleDaySession;
    expect(monday.kind).toBe('double');
    expect(monday.morning.durationMin).toBe(60);
    expect(monday.afternoon.durationMin).toBe(60);
    const baseVol = computeWeeklyVolume(base, plan.paces);

    const overrides: SessionOverrides = {
      '0': { kind: 'easy', durationMin: 120 },
    };
    const pruned = pruneSessionOverrides(base, overrides);
    expect(pruned).toEqual(overrides);
    const joined = applySessionOverrides(base, pruned, plan.paces);
    expect(joined.days[0]).toEqual({ kind: 'easy', durationMin: 120 });
    const joinedVol = computeWeeklyVolume(joined, plan.paces);
    expect(joinedVol.totalMinutes).toBe(baseVol.totalMinutes);
    expect(encodeSessionOverrides(overrides)).toBe('0:e120');

    const joinedInput: UserInput = { ...input, sessionOverrides: overrides };
    const params = new URLSearchParams(encodePlanInput(joinedInput));
    expect(params.get('ov')).toBe('0:e120');
    const decoded = decodePlanInput(params)!;
    expect(decoded.sessionOverrides).toEqual(overrides);
    expect(isValidUserInput(joinedInput)).toBe(true);

    const baseMondaySessions = buildWeeklySchedule(base, plan.paces, {
      startDate: '2027-01-04',
      weeks: 1,
      unit: 'km',
      locale: 'en',
      copy: enExportCopy,
    }).filter((s) => s.date === '2027-01-04');
    expect(baseMondaySessions.map((s) => s.slot)).toEqual(['AM', 'PM']);
    const joinedMondaySessions = buildWeeklySchedule(joined, plan.paces, {
      startDate: '2027-01-04',
      weeks: 1,
      unit: 'km',
      locale: 'en',
      copy: enExportCopy,
    }).filter((s) => s.date === '2027-01-04');
    expect(joinedMondaySessions).toHaveLength(1);
    expect(joinedMondaySessions[0].slot).toBeUndefined();
    expect(joinedMondaySessions[0].durationMin).toBe(120);

    // A day-level join prunes and wins over stale AM/PM keys on the same day.
    expect(
      pruneSessionOverrides(base, {
        '0': { kind: 'easy', durationMin: 120 },
        '0a': { kind: 'easy', durationMin: 45 },
        '0p': { kind: 'easy', durationMin: 50 },
      }),
    ).toEqual({ '0': { kind: 'easy', durationMin: 120 } });
    expect(
      applySessionOverrides(
        base,
        {
          '0': { kind: 'easy', durationMin: 120 },
          '0a': { kind: 'easy', durationMin: 70 },
          '0p': { kind: 'easy', durationMin: 50 },
        },
        plan.paces,
      ).days[0],
    ).toEqual({ kind: 'easy', durationMin: 120 });

    const resetOverrides: SessionOverrides = { ...overrides };
    delete resetOverrides['0'];
    const reset = applySessionOverrides(
      base,
      pruneSessionOverrides(base, resetOverrides),
      plan.paces,
    );
    expect(reset.days[0]).toEqual(base.days[0]);
  });

  it('joins a double easy day in dated mode only for that week and keeps multi-week exports isolated', () => {
    const input: UserInput = {
      ...fastInput,
      weeklyHours: 12,
      doubleThreshold: true,
      datedOverrides: {
        '2027-01-04': { kind: 'easy', durationMin: 120 },
      },
    };
    const plan = createPlan(input);
    const recurring = buildAdaptedWeeklyPlan(12, { doubleThreshold: true });
    const datedOverrides = input.datedOverrides!;
    const pruned = pruneDatedSessionOverrides(recurring, datedOverrides);
    expect(pruned).toEqual(datedOverrides);
    expect(encodeDatedSessionOverrides(pruned)).toBe('2027-01-04:e120');
    expect(decodeDatedSessionOverrides('2027-01-04:e120')).toEqual(
      datedOverrides,
    );

    const params = new URLSearchParams(encodePlanInput(input));
    expect(params.get('dov')).toBe('2027-01-04:e120');
    const decoded = decodePlanInput(params)!;
    expect(decoded.datedOverrides).toEqual(datedOverrides);
    expect(isValidUserInput(input)).toBe(true);

    const week1Dates = Array.from({ length: 7 }, (_, i) =>
      addDays('2027-01-04', i),
    );
    const week2Dates = Array.from({ length: 7 }, (_, i) =>
      addDays('2027-01-11', i),
    );
    const week1 = applyDatedOverridesForWeek(
      recurring,
      pruned,
      week1Dates,
      plan.paces,
    );
    const week2 = applyDatedOverridesForWeek(
      recurring,
      pruned,
      week2Dates,
      plan.paces,
    );
    expect(week1.days[0]).toEqual({ kind: 'easy', durationMin: 120 });
    expect(week2.days[0]).toEqual(recurring.days[0]);
    const week2Monday = week2.days[0] as DoubleDaySession;
    expect(week2Monday.morning.durationMin).toBe(60);
    expect(week2Monday.afternoon.durationMin).toBe(60);

    const twoWeeks = buildWeeklySchedule(recurring, plan.paces, {
      startDate: '2027-01-04',
      weeks: 2,
      datedOverrides: pruned,
      unit: 'km',
      locale: 'en',
      copy: enExportCopy,
    });
    const jan4 = twoWeeks.filter((s) => s.date === '2027-01-04');
    expect(jan4).toHaveLength(1);
    expect(jan4[0].slot).toBeUndefined();
    expect(jan4[0].durationMin).toBe(120);
    const jan11 = twoWeeks.filter((s) => s.date === '2027-01-11');
    expect(jan11.map((s) => s.slot)).toEqual(['AM', 'PM']);
    expect(jan11.map((s) => s.durationMin)).toEqual([60, 60]);
  });

  it('clamps a joined double easy day at MAX_EASY_OVERRIDE_MIN (240 min)', () => {
    const hugeDouble: DoubleDaySession = {
      kind: 'double',
      morning: { kind: 'easy', durationMin: 150 },
      afternoon: { kind: 'easy', durationMin: 150 },
    };
    expect(combineDoubleEasyMinutes(hugeDouble)).toBe(MAX_EASY_OVERRIDE_MIN);
    expect(combineDoubleEasyMinutes(hugeDouble)).toBe(240);
    expect(
      combineDoubleEasyMinutes({
        morning: { kind: 'easy', durationMin: 60 },
        afternoon: { kind: 'easy', durationMin: 60 },
      }),
    ).toBe(120);

    const base = buildAdaptedWeeklyPlan(12, { doubleThreshold: true });
    const plan = createPlan({
      ...fastInput,
      weeklyHours: 12,
      doubleThreshold: true,
    });
    const joinedOverride: SessionOverrides = {
      '0': { kind: 'easy', durationMin: combineDoubleEasyMinutes(hugeDouble) },
    };
    const joined = applySessionOverrides(base, joinedOverride, plan.paces);
    expect(joined.days[0]).toEqual({ kind: 'easy', durationMin: 240 });
    expect(encodeSessionOverrides(joinedOverride)).toBe('0:e240');
    expect(isValidSessionOverride({ kind: 'easy', durationMin: 241 })).toBe(
      false,
    );
  });
});

describe('inline Sub-T presets and builder handoff seam for #177', () => {
  it('converts every inline Sub-T preset to a valid shareable SubTSessionOverride', () => {
    expect(SUB_T_PRESETS.length).toBeGreaterThan(15);
    for (const preset of SUB_T_PRESETS) {
      const ov = subTPresetToOverride(preset);
      expect(isValidSessionOverride(ov), preset.id).toBe(true);
      const encoded = encodeSessionOverrides({ '1': ov });
      expect(decodeSessionOverrides(encoded)?.['1'], preset.id).toEqual(ov);
    }
  });

  it('prefills Workout Builder from the scheduled Sub-T session', () => {
    const plan = createPlan(fastInput);
    const tue = buildAdaptedWeeklyPlan(7).days[1] as SubTSession;
    const prefilled = sessionToBuilderWorkout(tue, plan.paces, 'km', 'en');
    expect(validWorkout(prefilled)).toBe(true);
    expect(prefilled.blocks[0].reps).toBe(3);
    expect(prefilled.blocks[0].steps[0].amount).toBe(10);

    const vol = workoutVolume(prefilled, plan.paces);
    expect(vol.workMinutes).toBeCloseTo(30, 1);
    expect(vol.totalMinutes).toBeCloseTo(61.5, 1);

    // Progressive 45/15 X session (default 18 reps = 13.5 min) stays out of subTMinutes
    const xVol = workoutVolume(makeXSession(plan.paces), plan.paces);
    expect(xVol.subTMinutes).toBe(0);
    expect(xVol.workMinutes).toBeCloseTo(13.5, 1);
  });

  it('preserves Bakken pace model and scaled X session alongside recurring overrides', () => {
    const input: UserInput = {
      ...fastInput,
      weeklyHours: 12,
      doubleThreshold: true,
      xSession: true,
      paceModel: 'bakken',
      sessionOverrides: {
        '1a': {
          kind: 'subT',
          reps: 6,
          repDurationMin: 6,
          recoverySeconds: 60,
          paceColumn: 'rep6min',
        },
        '0': { kind: 'easy', durationMin: 65 },
      },
    };
    const encoded = new URLSearchParams(encodePlanInput(input));
    // Doubles default to Bakken so redundant pm=bakken is omitted from the URL
    expect(encoded.has('pm')).toBe(false);
    expect(encoded.get('x')).toBe('1');
    expect(encoded.get('ov')).toBe('0:e65,1a:t6x6x60p6');

    const decoded = decodePlanInput(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded!.xSession).toBe(true);
    expect(decoded!.sessionOverrides).toEqual(input.sessionOverrides);

    const bakkenPlan = createPlan(decoded!);
    const nsmPlan = createPlan({ ...decoded!, paceModel: 'nsm' });
    expect(bakkenPlan.paces.model).toBe('bakken');
    expect(bakkenPlan.paces.rep6min).toBeGreaterThan(nsmPlan.paces.rep6min);

    const baseWeek = buildAdaptedWeeklyPlan(12, {
      doubleThreshold: true,
      xSession: true,
    });
    const edited = applySessionOverrides(
      baseWeek,
      decoded!.sessionOverrides,
      bakkenPlan.paces,
    );
    const summary = computeWeeklyVolume(edited, bakkenPlan.paces);
    // 108 base Sub-T + 6 min (Tue AM 5x6 -> 6x6) = 114 min Sub-T; 12h X = 25 x 45s = 18.75 min
    expect(summary.subTMinutes).toBe(114);
    expect(summary.xMinutes).toBeCloseTo(18.75, 2);
  });

  it('provides complete localized strings across all 7 locales', () => {
    const enKeys = Object.keys(sessionOverrideText.en).sort();
    for (const loc of locales) {
      expect(Object.keys(sessionOverrideText[loc]).sort()).toEqual(enKeys);
      for (const [k, v] of Object.entries(sessionOverrideText[loc])) {
        expect(v.trim(), `${loc}.${k}`).not.toBe('');
      }
    }
  });
});
