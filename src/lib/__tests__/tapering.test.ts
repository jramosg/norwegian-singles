import { describe, it, expect } from 'vitest';
import {
  getTaperPlan,
  getReverseTaperPlan,
  TAPER_5K,
  REVERSE_TAPER_5K,
  TAPER_10K,
  REVERSE_TAPER_10K,
  TAPER_HALF,
  REVERSE_TAPER_HALF,
  parseLocalISODate,
  formatLocalISODate,
  getDaysUntilRace,
  anchorTaperPlan,
  resolveTaperSession,
} from '../tapering';
import { WEEKLY_PLANS } from '../training-plans';

const ALL_PLANS = [
  TAPER_5K,
  REVERSE_TAPER_5K,
  TAPER_10K,
  REVERSE_TAPER_10K,
  TAPER_HALF,
  REVERSE_TAPER_HALF,
];

describe('taper plans have 7 days', () => {
  it.each(ALL_PLANS)('$name has 7 days', (plan) => {
    expect(plan.days).toHaveLength(7);
  });
});

describe('taper plans end with Race on Sunday', () => {
  it('TAPER_5K Sunday = Race', () => {
    expect(TAPER_5K.days[6].kind).toBe('race');
  });
  it('TAPER_10K Sunday = Race', () => {
    expect(TAPER_10K.days[6].kind).toBe('race');
  });
  it('TAPER_HALF Sunday = Race', () => {
    expect(TAPER_HALF.days[6].kind).toBe('race');
  });
});

describe('taper days have valid dayIndex (0–6)', () => {
  it.each(ALL_PLANS)('$name all dayIndex in 0–6', (plan) => {
    for (const day of plan.days) {
      expect(day.dayIndex).toBeGreaterThanOrEqual(0);
      expect(day.dayIndex).toBeLessThanOrEqual(6);
    }
  });
});

describe('easy_shorter days have a factor', () => {
  it.each(ALL_PLANS)(
    '$name easy_shorter days have factor between 0 and 1',
    (plan) => {
      for (const day of plan.days.filter((d) => d.kind === 'easy_shorter')) {
        expect(day.factor).toBeDefined();
        expect(day.factor!).toBeGreaterThan(0);
        expect(day.factor!).toBeLessThan(1);
      }
    },
  );
});

describe('getTaperPlan', () => {
  it('returns 5K taper for 5k', () => {
    expect(getTaperPlan('5k')).toBe(TAPER_5K);
  });
  it('returns 10K taper for 10k', () => {
    expect(getTaperPlan('10k')).toBe(TAPER_10K);
  });
  it('returns half taper for half', () => {
    expect(getTaperPlan('half')).toBe(TAPER_HALF);
  });
  it('returns half taper for marathon (fallback)', () => {
    expect(getTaperPlan('marathon')).toBe(TAPER_HALF);
  });
});

describe('getReverseTaperPlan', () => {
  it('returns 5K recovery for 5k', () => {
    expect(getReverseTaperPlan('5k')).toBe(REVERSE_TAPER_5K);
  });
  it('returns 10K recovery for 10k', () => {
    expect(getReverseTaperPlan('10k')).toBe(REVERSE_TAPER_10K);
  });
  it('returns HM recovery for half', () => {
    expect(getReverseTaperPlan('half')).toBe(REVERSE_TAPER_HALF);
  });
});

describe('timezone-safe local date helpers', () => {
  it('parses and formats YYYY-MM-DD without UTC midnight drift', () => {
    const d = parseLocalISODate('2026-05-17');
    expect(d).not.toBeNull();
    expect(d!.getFullYear()).toBe(2026);
    expect(d!.getMonth()).toBe(4);
    expect(d!.getDate()).toBe(17);
    expect(formatLocalISODate(d!)).toBe('2026-05-17');
  });

  it('rejects invalid calendar dates', () => {
    expect(parseLocalISODate('2026-02-31')).toBeNull();
    expect(parseLocalISODate('not-a-date')).toBeNull();
    expect(parseLocalISODate('')).toBeNull();
  });

  it('computes exact days until race across DST transitions', () => {
    // Crossing spring-forward (March) and fall-back (November)
    expect(getDaysUntilRace('2026-05-17', new Date(2026, 3, 17, 23, 30))).toBe(
      30,
    );
    expect(getDaysUntilRace('2026-03-15', new Date(2026, 2, 1, 0, 15))).toBe(
      14,
    );
    expect(getDaysUntilRace('2026-11-08', new Date(2026, 9, 25, 18, 0))).toBe(
      14,
    );
    expect(getDaysUntilRace('2026-05-17', new Date(2026, 4, 17, 12, 0))).toBe(
      0,
    );
    expect(getDaysUntilRace('2026-05-17', new Date(2026, 4, 20, 8, 0))).toBe(
      -3,
    );
  });
});

describe('anchorTaperPlan', () => {
  it('anchors a Sunday race to Monday–Sunday taper and Monday–Sunday recovery', () => {
    const today = new Date(2026, 3, 17); // April 17, 2026 -> 30 days before May 17
    const taper = anchorTaperPlan(TAPER_5K, '2026-05-17', 'taper', today);
    const recovery = anchorTaperPlan(
      REVERSE_TAPER_5K,
      '2026-05-17',
      'recovery',
      today,
    );

    expect(taper).not.toBeNull();
    expect(taper!.daysUntilRace).toBe(30);
    expect(taper!.startIsoDate).toBe('2026-05-11');
    expect(taper!.endIsoDate).toBe('2026-05-17');
    expect(taper!.days[0].weekdayKey).toBe('monday');
    expect(taper!.days[6].weekdayKey).toBe('sunday');
    expect(taper!.days[6].day.kind).toBe('race');

    expect(recovery).not.toBeNull();
    expect(recovery!.startIsoDate).toBe('2026-05-18');
    expect(recovery!.endIsoDate).toBe('2026-05-24');
    expect(recovery!.days[0].weekdayKey).toBe('monday');
    expect(recovery!.days[6].weekdayKey).toBe('sunday');
  });

  it('anchors a Saturday race and shifts all preceding taper and recovery days', () => {
    const today = new Date(2026, 4, 2); // May 2, 2026 -> 14 days before May 16
    const taper = anchorTaperPlan(TAPER_10K, '2026-05-16', 'taper', today);
    const recovery = anchorTaperPlan(
      REVERSE_TAPER_10K,
      '2026-05-16',
      'recovery',
      today,
    );

    expect(taper).not.toBeNull();
    expect(taper!.daysUntilRace).toBe(14);
    expect(taper!.startIsoDate).toBe('2026-05-10');
    expect(taper!.endIsoDate).toBe('2026-05-16');
    expect(taper!.days[0].weekdayKey).toBe('sunday');
    expect(taper!.days[5].weekdayKey).toBe('friday');
    expect(taper!.days[6].weekdayKey).toBe('saturday');
    expect(taper!.days[6].day.kind).toBe('race');

    expect(recovery).not.toBeNull();
    expect(recovery!.startIsoDate).toBe('2026-05-17');
    expect(recovery!.endIsoDate).toBe('2026-05-23');
    expect(recovery!.days[0].weekdayKey).toBe('sunday');
    expect(recovery!.days[6].weekdayKey).toBe('saturday');
  });

  it('handles year boundary rollovers cleanly', () => {
    const taper = anchorTaperPlan(
      TAPER_HALF,
      '2027-01-03',
      'taper',
      new Date(2026, 11, 20),
    );
    expect(taper!.startIsoDate).toBe('2026-12-28');
    expect(taper!.endIsoDate).toBe('2027-01-03');
  });
});

describe('resolveTaperSession', () => {
  it('preserves Monday Rest on the 4.5 h/week plan across 5K, 10K, and Half taper and recovery', () => {
    const plan45 = WEEKLY_PLANS[4.5];
    for (const taperPlan of ALL_PLANS) {
      const monday = taperPlan.days[0];
      expect(resolveTaperSession(monday, plan45)).toEqual({ kind: 'rest' });
    }
  });

  it('scales morning and afternoon durations on 9 h/week double-easy days', () => {
    const plan9 = WEEKLY_PLANS[9];

    // TAPER_5K Wednesday (dayIndex 2) is easy_normal -> 35/40 unchanged
    expect(resolveTaperSession(TAPER_5K.days[2], plan9)).toEqual({
      kind: 'double',
      morningMin: 35,
      afternoonMin: 40,
    });

    // TAPER_5K Friday (dayIndex 4) is easy_shorter factor 0.7 -> 25/28
    expect(resolveTaperSession(TAPER_5K.days[4], plan9)).toEqual({
      kind: 'double',
      morningMin: 25,
      afternoonMin: 28,
    });

    // REVERSE_TAPER_HALF Sunday (dayIndex 6) is easy_shorter factor 0.85 -> 90*0.85=77, 35*0.85=30
    expect(resolveTaperSession(REVERSE_TAPER_HALF.days[6], plan9)).toEqual({
      kind: 'double',
      morningMin: 77,
      afternoonMin: 30,
    });
  });
});
