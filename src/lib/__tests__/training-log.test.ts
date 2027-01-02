import { describe, expect, it } from 'vitest';
import { createPlan } from '../plan-generator';
import { getPlanByHours } from '../training-plans';
import { MARATHON_BUILD } from '../marathon-build';
import {
  applyRetest,
  createBackupPayload,
  formatIsoWeekLabel,
  formatSignedSecondsDelta,
  getIsoWeekDateRange,
  getIsoWeekKey,
  getMarathonWeekAdherence,
  getRecentIsoWeekKeys,
  getRetestCycleStatus,
  getRetestDelta,
  getRetestHistoryEntries,
  getSessionDurationMin,
  getWeekAdherence,
  inputsMatch,
  mergeMatchingUrlPlan,
  mergePlanEdit,
  parseAndValidateBackup,
  toggleMarathonWorkout,
  toggleWeekWorkout,
} from '../training-log';
import { formatPace, KM_PER_MILE } from '../paces';

describe('ISO week utilities', () => {
  it('computes ISO week keys accurately including year boundaries', () => {
    expect(getIsoWeekKey(new Date(2026, 11, 14))).toBe('2026-W51'); // Dec 14, 2026 (Mon)
    expect(getIsoWeekKey(new Date(2026, 11, 20))).toBe('2026-W51'); // Dec 20, 2026 (Sun)
    expect(getIsoWeekKey(new Date(2026, 0, 1))).toBe('2026-W01'); // Jan 1, 2026 (Thu)
    expect(getIsoWeekKey(new Date(2025, 11, 29))).toBe('2026-W01'); // Dec 29, 2025 (Mon)
  });

  it('parses ISO week date ranges and rejects invalid W53 on 52-week years', () => {
    const range = getIsoWeekDateRange('2026-W51');
    expect(range).not.toBeNull();
    expect(range!.start.toISOString().slice(0, 10)).toBe('2026-12-14');
    expect(range!.end.toISOString().slice(0, 10)).toBe('2026-12-20');

    // 2026 has 53 ISO weeks (starts on Thursday); 2025 has only 52
    expect(getIsoWeekDateRange('2026-W53')).not.toBeNull();
    expect(getIsoWeekDateRange('2025-W53')).toBeNull();
    expect(getIsoWeekDateRange('bad')).toBeNull();
  });

  it('merges recent weeks with older logged weeks sorted descending', () => {
    const now = new Date(2026, 11, 18); // 2026-W51
    const keys = getRecentIsoWeekKeys(
      { weeks: { '2026-W47': [1, 3] }, marathonWeeks: {} },
      now,
      3,
      6,
    );
    expect(keys).toEqual(['2026-W51', '2026-W50', '2026-W49', '2026-W47']);
  });

  it('formats current, previous, and older week labels', () => {
    const now = new Date(2026, 11, 18); // 2026-W51
    const labels = {
      thisWeek: 'This week',
      lastWeek: 'Last week',
      weekOf: 'Week of {date}',
    };
    expect(formatIsoWeekLabel('2026-W51', 'en', labels, now)).toBe(
      'This week (Dec 14–20)',
    );
    expect(formatIsoWeekLabel('2026-W50', 'en', labels, now)).toBe(
      'Last week (Dec 7–13)',
    );
    expect(formatIsoWeekLabel('2026-W49', 'en', labels, now)).toBe(
      'Week of Nov 30',
    );
  });
});

describe('workout completion and adherence', () => {
  it('toggles ISO week and marathon workouts immutably', () => {
    let log = toggleWeekWorkout(undefined, '2026-W51', 3);
    log = toggleWeekWorkout(log, '2026-W51', 1);
    expect(log.weeks['2026-W51']).toEqual([1, 3]);

    // Toggling off removes the day and cleans up empty week entries
    log = toggleWeekWorkout(log, '2026-W51', 1);
    log = toggleWeekWorkout(log, '2026-W51', 3);
    expect(log.weeks['2026-W51']).toBeUndefined();

    log = toggleMarathonWorkout(log, 4, 2);
    log = toggleMarathonWorkout(log, 4, 6);
    expect(log.marathonWeeks['4']).toEqual([2, 6]);
  });

  it('computes weekly adherence counts, minutes, and percentage', () => {
    const weekly = getPlanByHours(6);
    const none = getWeekAdherence(weekly, []);
    expect(none.completedCount).toBe(0);
    expect(none.totalWorkouts).toBeGreaterThanOrEqual(6);
    expect(none.completedMinutes).toBe(0);
    expect(none.percent).toBe(0);

    const allDays = [0, 1, 2, 3, 4, 5, 6];
    const full = getWeekAdherence(weekly, allDays);
    expect(full.completedCount).toBe(full.totalWorkouts);
    expect(full.completedMinutes).toBe(full.totalMinutes);
    expect(full.percent).toBe(100);
  });

  it('computes marathon week adherence excluding rest days', () => {
    const week1 = MARATHON_BUILD[0];
    const stats = getMarathonWeekAdherence(week1, [1, 2]);
    expect(stats.completedCount).toBeGreaterThanOrEqual(1);
    expect(stats.totalWorkouts).toBeGreaterThan(0);
  });
});

describe('retest cycle, retest logging, and pace deltas', () => {
  it('tracks 42-day retest countdown and due state', () => {
    const plan = {
      ...createPlan({
        raceDistance: '5K',
        raceTime: '20:00',
        weeklyHours: 6,
        unit: 'km',
      }),
      createdAt: '2026-11-01T10:00:00.000Z',
    };

    const day18 = getRetestCycleStatus(
      plan,
      new Date('2026-11-19T12:00:00.000Z'),
    );
    expect(day18.elapsedDays).toBe(18);
    expect(day18.remainingDays).toBe(24);
    expect(day18.progressPercent).toBe(43);
    expect(day18.isDue).toBe(false);

    const day45 = getRetestCycleStatus(
      plan,
      new Date('2026-12-16T12:00:00.000Z'),
    );
    expect(day45.elapsedDays).toBe(42);
    expect(day45.remainingDays).toBe(0);
    expect(day45.progressPercent).toBe(100);
    expect(day45.isDue).toBe(true);
  });

  it('matches equivalent plan inputs across URL hydrations', () => {
    expect(
      inputsMatch(
        { raceDistance: '5K', raceTime: '20:00', weeklyHours: 6, unit: 'km' },
        { time5K: '20:00', weeklyHours: 6, unit: 'mile' },
      ),
    ).toBe(true);
    expect(
      inputsMatch(
        { raceDistance: '5K', raceTime: '20:00', weeklyHours: 6, unit: 'km' },
        { raceDistance: '5K', raceTime: '19:30', weeklyHours: 6, unit: 'km' },
      ),
    ).toBe(false);
    expect(
      inputsMatch(
        { raceDistance: '5K', raceTime: '20:00', weeklyHours: 6, unit: 'km' },
        { raceDistance: '5K', raceTime: '20:00', weeklyHours: 7, unit: 'km' },
      ),
    ).toBe(false);
  });

  it('applies a new retest while preserving createdAt and workoutLog, resetting cycle, and computing deltas', () => {
    const initial = {
      ...createPlan({
        raceDistance: '5K',
        raceTime: '20:32',
        weeklyHours: 6,
        unit: 'km',
      }),
      createdAt: '2026-10-21T08:00:00.000Z',
      workoutLog: { weeks: { '2026-W49': [1, 3, 5] }, marathonWeeks: {} },
    };

    const retestDate = new Date('2026-12-02T09:00:00.000Z');
    const updated = applyRetest(
      initial,
      { raceDistance: '5K', raceTime: '20:00' },
      retestDate,
    );

    // Original createdAt and workout log are preserved
    expect(updated.createdAt).toBe('2026-10-21T08:00:00.000Z');
    expect(updated.workoutLog).toEqual(initial.workoutLog);

    // Paces updated to faster 20:00 5K
    expect(updated.paces.fiveKSeconds).toBe(1200);
    expect(updated.paces.rep10min).toBeLessThan(initial.paces.rep10min);

    // History seeded with baseline + new entry (newest first)
    const entries = getRetestHistoryEntries(updated);
    expect(entries).toHaveLength(2);
    expect(entries[0].fiveKSeconds).toBe(1200);
    expect(entries[1].fiveKSeconds).toBe(1232);

    // Cycle resets to Day 0 / 42 remaining on the day of the retest
    const cycle = getRetestCycleStatus(updated, retestDate);
    expect(cycle.elapsedDays).toBe(0);
    expect(cycle.remainingDays).toBe(42);

    // Signed deltas show improvement and follow the active unit toggle
    const deltaKm = getRetestDelta(entries[0], entries[1], 'km');
    expect(deltaKm).not.toBeNull();
    expect(deltaKm!.fiveKDeltaSec).toBe(-32);
    expect(deltaKm!.subT10DeltaSec).toBeLessThan(0);
    expect(deltaKm!.improved).toBe(true);
    expect(formatSignedSecondsDelta(deltaKm!.fiveKDeltaSec)).toBe('−0:32');
    expect(formatSignedSecondsDelta(15)).toBe('+0:15');
    expect(formatSignedSecondsDelta(0)).toBe('0:00');

    const deltaMile = getRetestDelta(entries[0], entries[1], 'mile');
    expect(deltaMile).not.toBeNull();
    expect(deltaMile!.fiveKDeltaSec).toBe(-32);
    expect(deltaMile!.subT10DeltaSec).toBe(
      Math.round(entries[0].paces.rep10min * KM_PER_MILE) -
        Math.round(entries[1].paces.rep10min * KM_PER_MILE),
    );
    expect(Math.abs(deltaMile!.subT10DeltaSec)).toBeGreaterThan(
      Math.abs(deltaKm!.subT10DeltaSec),
    );
    expect(formatPace(entries[0].paces.rep10min, 'mile')).not.toBe(
      formatPace(entries[1].paces.rep10min, 'mile'),
    );
  });

  it('preserves threshold plans on retest without rewriting them into race plans', () => {
    const initial = {
      ...createPlan({
        inputMode: 'threshold',
        thresholdPace: '4:15',
        thresholdPaceUnit: 'km',
        weeklyHours: 6,
        unit: 'km',
        subTMode: 'distance',
        marathonDate: '2026-10-18',
        marathonWeeks: 12,
        runDays: 5,
      }),
      createdAt: '2026-10-21T08:00:00.000Z',
      workoutLog: { weeks: { '2026-W49': [1, 3, 5] }, marathonWeeks: {} },
    };

    const retestDate = new Date('2026-12-02T09:00:00.000Z');
    const updated = applyRetest(
      initial,
      {
        inputMode: 'threshold',
        thresholdPace: '4:05',
        thresholdPaceUnit: 'km',
      },
      retestDate,
    );

    expect(updated.input.inputMode).toBe('threshold');
    expect(updated.input.thresholdPace).toBe('4:05');
    expect(updated.input.thresholdPaceUnit).toBe('km');
    expect(updated.input.raceDistance).toBeUndefined();
    expect(updated.input.raceTime).toBeUndefined();
    expect(updated.input.subTMode).toBe('distance');
    expect(updated.input.marathonWeeks).toBe(12);
    expect(updated.input.runDays).toBe(5);
    expect(updated.createdAt).toBe(initial.createdAt);
    expect(updated.workoutLog).toEqual(initial.workoutLog);
    expect(updated.paces.fiveKSeconds).toBeLessThan(initial.paces.fiveKSeconds);

    const entries = getRetestHistoryEntries(updated);
    expect(entries).toHaveLength(2);
    expect(entries[0].inputMode).toBe('threshold');
    expect(entries[0].thresholdPace).toBe('4:05');
    expect(entries[1].inputMode).toBe('threshold');
    expect(entries[1].thresholdPace).toBe('4:15');

    // Round-trips threshold history through JSON backup
    const backup = createBackupPayload(updated, retestDate);
    const restored = parseAndValidateBackup(JSON.stringify(backup));
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.plan.input.inputMode).toBe('threshold');
      expect(restored.plan.input.thresholdPace).toBe('4:05');
      expect(restored.plan.retestHistory?.[0].thresholdPace).toBe('4:05');
    }
  });

  it('rejects invalid or out-of-range retest submissions', () => {
    const plan = createPlan({
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
    });
    expect(() =>
      applyRetest(plan, { raceDistance: '5K', raceTime: '' }),
    ).toThrow();
    expect(() =>
      applyRetest(plan, { raceDistance: '5K', raceTime: '5:00' }),
    ).toThrow();
    expect(() =>
      applyRetest(plan, {
        inputMode: 'threshold',
        thresholdPace: '',
        thresholdPaceUnit: 'km',
      }),
    ).toThrow();
    expect(() =>
      applyRetest(plan, {
        inputMode: 'threshold',
        thresholdPace: '1:00',
        thresholdPaceUnit: 'km',
      }),
    ).toThrow();
  });

  it('copies subTMode and marathonWeeks from a matching shared URL while preserving history', () => {
    const existing = {
      ...createPlan({
        raceDistance: '5K',
        raceTime: '20:00',
        weeklyHours: 6,
        unit: 'km',
        marathonDate: '2026-10-18',
        marathonWeeks: 15,
      }),
      createdAt: '2026-10-01T08:00:00.000Z',
      workoutLog: { weeks: { '2026-W50': [1, 3] }, marathonWeeks: {} },
      retestHistory: [
        {
          date: '2026-10-01T08:00:00.000Z',
          raceDistance: '5K' as const,
          raceTime: '20:00',
          fiveKSeconds: 1200,
          paces: createPlan({
            raceDistance: '5K',
            raceTime: '20:00',
            weeklyHours: 6,
            unit: 'km',
          }).paces,
        },
      ],
    };

    const { plan: merged, changed } = mergeMatchingUrlPlan(existing, {
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'mile',
      marathonDate: '2026-10-18',
      marathonWeeks: 12,
      subTMode: 'distance',
      runDays: 5,
    });

    expect(changed).toBe(true);
    expect(merged.input.subTMode).toBe('distance');
    expect(merged.input.marathonWeeks).toBe(12);
    expect(merged.input.unit).toBe('mile');
    expect(merged.input.runDays).toBe(5);
    expect(merged.createdAt).toBe(existing.createdAt);
    expect(merged.workoutLog).toEqual(existing.workoutLog);
    expect(merged.retestHistory).toEqual(existing.retestHistory);
  });

  it('preserves createdAt, workoutLog, retestHistory, and schedule across inline plan edits', () => {
    const existing = {
      ...createPlan({
        raceDistance: '5K',
        raceTime: '20:30',
        weeklyHours: 6,
        unit: 'km',
        runDays: 5,
        longRunDay: 'saturday',
        weekStart: 'sunday',
        dayOrder: [1, 0, 2, 3, 4, 5, 6],
        subTMode: 'distance',
      }),
      createdAt: '2026-09-15T08:00:00.000Z',
      workoutLog: { weeks: { '2026-W50': [1, 3, 5] }, marathonWeeks: {} },
      retestHistory: [
        {
          date: '2026-09-15T08:00:00.000Z',
          raceDistance: '5K' as const,
          raceTime: '20:30',
          fiveKSeconds: 1230,
          paces: createPlan({
            raceDistance: '5K',
            raceTime: '20:30',
            weeklyHours: 6,
            unit: 'km',
          }).paces,
        },
      ],
    };

    const edited = createPlan({
      inputMode: 'threshold',
      thresholdPace: '4:10',
      thresholdPaceUnit: 'km',
      weeklyHours: 7,
      unit: 'mile',
    });

    const merged = mergePlanEdit(existing, edited);
    expect(merged.createdAt).toBe(existing.createdAt);
    expect(merged.workoutLog).toEqual(existing.workoutLog);
    expect(merged.retestHistory).toEqual(existing.retestHistory);
    expect(merged.input.weeklyHours).toBe(7);
    expect(merged.input.unit).toBe('mile');
    expect(merged.input.inputMode).toBe('threshold');
    expect(merged.input.runDays).toBe(5);
    expect(merged.input.longRunDay).toBe('saturday');
    expect(merged.input.weekStart).toBe('sunday');
    expect(merged.input.dayOrder).toEqual([1, 0, 2, 3, 4, 5, 6]);
    expect(merged.input.subTMode).toBe('distance');
  });
});

describe('JSON backup export and import validation', () => {
  it('round-trips a complete plan with workoutLog and retestHistory', () => {
    const base = {
      ...createPlan({
        raceDistance: '5K',
        raceTime: '20:30',
        weeklyHours: 6,
        unit: 'km',
      }),
      createdAt: '2026-10-21T08:00:00.000Z',
      workoutLog: {
        weeks: { '2026-W50': [1, 2, 3, 5, 6], '2026-W51': [1, 3] },
        marathonWeeks: { '1': [1, 3] },
      },
    };
    const updated = applyRetest(
      base,
      { raceDistance: '5K', raceTime: '20:00' },
      new Date('2026-12-02T09:00:00.000Z'),
    );
    const payload = createBackupPayload(
      updated,
      new Date('2026-12-18T12:00:00.000Z'),
    );
    const result = parseAndValidateBackup(JSON.stringify(payload));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.plan.paces.fiveKSeconds).toBe(1200);
      expect(result.plan.workoutLog).toEqual(updated.workoutLog);
      expect(result.plan.retestHistory).toHaveLength(2);
    }
  });

  it('rejects malformed JSON, invalid schema, bad timestamps, and out-of-range numbers', () => {
    expect(parseAndValidateBackup('{not json')).toEqual({
      ok: false,
      errorCode: 'invalid_json',
    });

    expect(
      parseAndValidateBackup(JSON.stringify({ version: 2, plan: {} })),
    ).toEqual({
      ok: false,
      errorCode: 'invalid_schema',
    });

    const validPlan = createPlan({
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
    });

    // Invalid timestamp
    expect(
      parseAndValidateBackup(
        JSON.stringify({
          version: 1,
          exportedAt: 'not-a-date',
          plan: validPlan,
        }),
      ),
    ).toEqual({ ok: false, errorCode: 'invalid_timestamp' });

    // Out-of-range pace
    expect(
      parseAndValidateBackup(
        JSON.stringify({
          version: 1,
          exportedAt: '2026-12-18T12:00:00.000Z',
          plan: {
            ...validPlan,
            paces: { ...validPlan.paces, rep10min: 99999 },
          },
        }),
      ),
    ).toEqual({ ok: false, errorCode: 'invalid_range' });

    // Invalid ISO week key in workoutLog
    expect(
      parseAndValidateBackup(
        JSON.stringify({
          version: 1,
          exportedAt: '2026-12-18T12:00:00.000Z',
          plan: {
            ...validPlan,
            workoutLog: { weeks: { '2025-W53': [1] }, marathonWeeks: {} },
          },
        }),
      ),
    ).toEqual({ ok: false, errorCode: 'invalid_schema' });

    // Invalid day index in workoutLog
    expect(
      parseAndValidateBackup(
        JSON.stringify({
          version: 1,
          exportedAt: '2026-12-18T12:00:00.000Z',
          plan: {
            ...validPlan,
            workoutLog: { weeks: { '2026-W51': [9] }, marathonWeeks: {} },
          },
        }),
      ),
    ).toEqual({ ok: false, errorCode: 'invalid_schema' });
  });

  it('preserves doubleSubT durations, paceModel, doubleThreshold, and sessionOverrides across retest, edit, and backup', () => {
    const doubleSubTDay = {
      kind: 'doubleSubT' as const,
      morning: {
        kind: 'subT' as const,
        reps: 5,
        repDurationMin: 6,
        totalDurationMin: 55,
        paceColumn: 'rep6min' as const,
        recoverySeconds: 60,
      },
      afternoon: {
        kind: 'subT' as const,
        reps: 10,
        repDurationMin: 3,
        totalDurationMin: 60,
        paceColumn: 'rep3min' as const,
        recoverySeconds: 60,
      },
    };
    expect(getSessionDurationMin(doubleSubTDay)).toBe(115);

    const base = createPlan({
      raceDistance: '5K',
      raceTime: '18:00',
      weeklyHours: 10,
      doubleThreshold: true,
      xSession: true,
      paceModel: 'bakken',
      unit: 'km',
      sessionOverrides: { '0': { kind: 'easy', durationMin: 50 } },
    });
    const withLog = {
      ...base,
      workoutLog: { weeks: { '2026-W51': [0, 1] }, marathonWeeks: {} },
    };

    const retested = applyRetest(
      withLog,
      { raceDistance: '5K', raceTime: '17:45' },
      new Date('2026-12-20T10:00:00.000Z'),
    );
    expect(retested.input.doubleThreshold).toBe(true);
    expect(retested.input.xSession).toBe(true);
    expect(retested.input.paceModel).toBe('bakken');
    expect(retested.paces.model).toBe('bakken');
    expect(retested.input.sessionOverrides).toEqual({
      '0': { kind: 'easy', durationMin: 50 },
    });

    const edited = createPlan({
      raceDistance: '5K',
      raceTime: '17:30',
      weeklyHours: 10,
      doubleThreshold: true,
      xSession: true,
      paceModel: 'bakken',
      unit: 'km',
    });
    const mergedEdit = mergePlanEdit(retested, edited);
    expect(mergedEdit.createdAt).toBe(retested.createdAt);
    expect(mergedEdit.workoutLog).toEqual(retested.workoutLog);
    expect(mergedEdit.retestHistory).toEqual(retested.retestHistory);
    expect(mergedEdit.input.sessionOverrides).toEqual({
      '0': { kind: 'easy', durationMin: 50 },
    });

    const roundTrip = parseAndValidateBackup(
      JSON.stringify(createBackupPayload(mergedEdit)),
    );
    expect(roundTrip.ok).toBe(true);
    if (roundTrip.ok) {
      expect(roundTrip.plan.input.doubleThreshold).toBe(true);
      expect(roundTrip.plan.input.xSession).toBe(true);
      expect(roundTrip.plan.input.paceModel).toBe('bakken');
      expect(roundTrip.plan.paces.model).toBe('bakken');
      expect(roundTrip.plan.input.sessionOverrides).toEqual({
        '0': { kind: 'easy', durationMin: 50 },
      });
    }
  });

  it('preserves and validates marathonWorkoutMode across retest, edit, URL merge, and backup', () => {
    const base = createPlan({
      raceDistance: '5K',
      raceTime: '19:30',
      weeklyHours: 7,
      unit: 'km',
      marathonDate: '2027-06-06',
      marathonWorkoutMode: 'time',
    });

    const retested = applyRetest(
      base,
      { raceDistance: '5K', raceTime: '19:00' },
      new Date('2027-01-02T10:00:00.000Z'),
    );
    expect(retested.input.marathonWorkoutMode).toBe('time');

    const editedWithMarathon = createPlan({
      raceDistance: '5K',
      raceTime: '19:00',
      weeklyHours: 8,
      unit: 'km',
      marathonDate: '2027-06-06',
    });
    expect(
      mergePlanEdit(retested, editedWithMarathon).input.marathonWorkoutMode,
    ).toBe('time');

    const editedWithoutMarathon = createPlan({
      raceDistance: '5K',
      raceTime: '19:00',
      weeklyHours: 8,
      unit: 'km',
    });
    expect(
      mergePlanEdit(retested, editedWithoutMarathon).input.marathonWorkoutMode,
    ).toBeUndefined();

    const urlMerged = mergeMatchingUrlPlan(
      {
        ...base,
        input: { ...base.input, marathonWorkoutMode: undefined },
      },
      { ...base.input, marathonWorkoutMode: 'time' },
    );
    expect(urlMerged.changed).toBe(true);
    expect(urlMerged.plan.input.marathonWorkoutMode).toBe('time');

    const backup = parseAndValidateBackup(
      JSON.stringify(createBackupPayload(retested)),
    );
    expect(backup.ok).toBe(true);
    if (backup.ok) {
      expect(backup.plan.input.marathonWorkoutMode).toBe('time');
    }

    const orphanMode = parseAndValidateBackup(
      JSON.stringify(
        createBackupPayload({
          ...editedWithoutMarathon,
          input: {
            ...editedWithoutMarathon.input,
            marathonWorkoutMode: 'time',
          },
        }),
      ),
    );
    expect(orphanMode).toEqual({ ok: false, errorCode: 'invalid_schema' });
  });
});
