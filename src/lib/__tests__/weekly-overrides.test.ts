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
  applySessionOverrides,
  computeEasyBalance4to1,
  decodeSessionOverrides,
  encodeSessionOverrides,
  isValidSessionOverride,
  makeSlotKey,
  pruneSessionOverrides,
  sessionToBuilderWorkout,
  SUB_T_PRESETS,
  subTPresetToOverride,
  swapSessionOverrides,
} from '../weekly-overrides';
import {
  buildWeeklySchedule,
  generateCsv,
  generateFitWorkout,
  generateIcs,
  generateIntervalsIcuSchedule,
  generateZwo,
} from '../workout-export';
import { locales } from '../../i18n/ui';
import { sessionOverrideText } from '../../i18n/session-overrides';
import type { SessionOverrides, UserInput } from '../../types';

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
        reps: 4,
        repDurationMin: 11,
        paceColumn: 'rep10min',
        recoverySeconds: 90,
      },
      '1p': {
        kind: 'subT',
        reps: 6,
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
    // +4 min on Tue AM +3 min on Tue PM = +7 min Sub-T (106 -> 113)
    expect(vol.subTMinutes).toBe(113);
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
    });
    const mon = sessions.find((s) => s.dayOfWeek === 'monday')!;
    const tue = sessions.find((s) => s.dayOfWeek === 'tuesday')!;
    expect(mon.durationMin).toBe(59);
    expect(tue.title).toBe('3 × 11 min');
    expect(tue.workout?.recoverySec).toBe(75);

    const intervalsText = generateIntervalsIcuSchedule(sessions, 'km', 'en');
    expect(intervalsText).toContain('Tuesday: 3 × 11 min');
    expect(intervalsText).toContain('Main Set 2x');
    expect(intervalsText).toContain('- 11m');
    expect(intervalsText).toContain('- 75s intensity=rest');
    expect(intervalsText).toContain('- 59m');

    expect(generateFitWorkout(tue.workout!).byteLength).toBeGreaterThan(100);
    expect(generateZwo(tue.workout!, 'km')).toContain('OnDuration="660"');
    expect(
      generateIcs(sessions, { unit: 'km', locale: 'en', scope: '1w' }),
    ).toContain('3 × 11 min');
    expect(generateCsv(sessions, 'en')).toContain('3 × 11 min');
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
    expect(encoded.get('pm')).toBe('bakken');
    expect(encoded.get('x')).toBe('1');
    expect(encoded.get('ov')).toBe('0:e65,1a:t6x6x60p6');

    const decoded = decodePlanInput(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded!.paceModel).toBe('bakken');
    expect(decoded!.xSession).toBe(true);
    expect(decoded!.sessionOverrides).toEqual(input.sessionOverrides);

    const bakkenPlan = createPlan(decoded!);
    const nsmPlan = createPlan({ ...decoded!, paceModel: 'nsm' });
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
    // 106 base Sub-T - 4 min (Tue AM 4x10 -> 6x6) = 102 min Sub-T; 12h X = 25 x 45s = 18.75 min
    expect(summary.subTMinutes).toBe(102);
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
