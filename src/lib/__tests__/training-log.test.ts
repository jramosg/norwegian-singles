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
  getWeekAdherence,
  inputsMatch,
  parseAndValidateBackup,
  toggleMarathonWorkout,
  toggleWeekWorkout,
} from '../training-log';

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

    // Signed deltas show improvement
    const deltaKm = getRetestDelta(entries[0], entries[1], 'km');
    expect(deltaKm).not.toBeNull();
    expect(deltaKm!.fiveKDeltaSec).toBe(-32);
    expect(deltaKm!.subT10DeltaSec).toBeLessThan(0);
    expect(deltaKm!.improved).toBe(true);
    expect(formatSignedSecondsDelta(deltaKm!.fiveKDeltaSec)).toBe('−0:32');
    expect(formatSignedSecondsDelta(15)).toBe('+0:15');
    expect(formatSignedSecondsDelta(0)).toBe('0:00');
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
});
