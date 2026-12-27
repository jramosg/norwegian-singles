import { describe, it, expect } from 'vitest';
import {
  adaptAnchoredTaperPlan,
  adaptTaperPlan,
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
import {
  PLAN_HOURS,
  WEEKLY_PLANS,
  buildAdaptedWeeklyPlan,
  getPlanByHours,
} from '../training-plans';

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

describe('adaptTaperPlan', () => {
  it.each(PLAN_HOURS)(
    'preserves rest days with zero phantom 30-min runs on 4-day and 5-day plans (%s h/week)',
    (tier) => {
      for (const runDays of [4, 5] as const) {
        const weekly = buildAdaptedWeeklyPlan(tier, { runDays });
        for (const taper of ALL_PLANS) {
          const adapted = adaptTaperPlan(taper, weekly, { runDays });
          expect(adapted.days).toHaveLength(7);
          for (let i = 0; i < 7; i++) {
            const normal = weekly.days[i];
            const day = adapted.days[i];
            if (
              normal.kind === 'rest' &&
              day.kind !== 'race' &&
              day.kind !== 'subt_modified'
            ) {
              expect(day.resolvedKind).toBe('rest');
              expect(day.durationMin).toBe(0);
            }
          }
        }
      }
    },
  );

  it('keeps race day anchored on Sunday for TAPER_5K, TAPER_10K and TAPER_HALF when longRunDay is saturday', () => {
    const weekly = buildAdaptedWeeklyPlan(6, {
      runDays: 4,
      longRunDay: 'saturday',
    });

    const taper5k = adaptTaperPlan(TAPER_5K, weekly, {
      runDays: 4,
      longRunDay: 'saturday',
    });
    expect(taper5k.days[6].resolvedKind).toBe('race');

    const taper10k = adaptTaperPlan(TAPER_10K, weekly, {
      runDays: 4,
      longRunDay: 'saturday',
    });
    expect(taper10k.days[6].resolvedKind).toBe('race');
    expect(taper10k.days[0].resolvedKind).toBe('rest');
    expect(taper10k.days[4].resolvedKind).toBe('rest');
    expect(taper10k.days[5].resolvedKind).toBe('easy_shorter');
    expect(taper10k.days[5].durationMin).toBe(60); // 100 * 0.6

    const taperHalf = adaptTaperPlan(TAPER_HALF, weekly, {
      runDays: 4,
      longRunDay: 'saturday',
    });
    expect(taperHalf.days[6].resolvedKind).toBe('race');
  });

  it('swaps Saturday and Sunday on recovery tapers when longRunDay is saturday', () => {
    const weekly = buildAdaptedWeeklyPlan(6, {
      runDays: 4,
      longRunDay: 'saturday',
    });

    const rec10k = adaptTaperPlan(REVERSE_TAPER_10K, weekly, {
      runDays: 4,
      longRunDay: 'saturday',
    });
    // Sunday long run moved to Saturday (100 min), Saturday rest moved to Sunday
    expect(rec10k.days[5].resolvedKind).toBe('easy_normal');
    expect(rec10k.days[5].durationMin).toBe(100);
    expect(rec10k.days[6].resolvedKind).toBe('rest');

    const recHalf = adaptTaperPlan(REVERSE_TAPER_HALF, weekly, {
      runDays: 4,
      longRunDay: 'saturday',
    });
    expect(recHalf.days[5].resolvedKind).toBe('easy_shorter');
    expect(recHalf.days[5].durationMin).toBe(85); // 100 * 0.85
    expect(recHalf.days[6].resolvedKind).toBe('rest');
  });

  it('applies custom dayOrder to non-race days while keeping Sunday race anchored', () => {
    // Swap Tue (1) and Wed (2), and attempt to swap Mon (0) and Sun (6)
    const dayOrder = [6, 2, 1, 3, 4, 5, 0];
    const weekly = buildAdaptedWeeklyPlan(6, { dayOrder });

    const taper10k = adaptTaperPlan(TAPER_10K, weekly, { dayOrder });
    // Race remains pinned on Sunday (index 6)
    expect(taper10k.days[6].resolvedKind).toBe('race');
    // Tue/Wed swapped: Tue becomes easy_normal, Wed becomes subt_normal
    expect(taper10k.days[1].resolvedKind).toBe('easy_normal');
    expect(taper10k.days[2].resolvedKind).toBe('subt_normal');
    expect(taper10k.days[2].subTSession).toBeDefined();
  });

  it('resolves 5-day Saturday easy run on recovery taper subt_normal slot as easy_normal', () => {
    const weekly = buildAdaptedWeeklyPlan(6, { runDays: 5 });
    const rec = adaptTaperPlan(REVERSE_TAPER_10K, weekly, { runDays: 5 });
    expect(rec.days[0].resolvedKind).toBe('rest');
    expect(rec.days[4].resolvedKind).toBe('rest');
    expect(rec.days[5].resolvedKind).toBe('easy_normal');
    expect(rec.days[5].durationMin).toBe(45);
  });

  it('preserves scaled morning/afternoon splits on 9 h/week double-easy days', () => {
    const weekly = getPlanByHours(9);
    const adapted = adaptTaperPlan(TAPER_5K, weekly);
    expect(adapted.days[2].doubleMin).toEqual({
      morningMin: 35,
      afternoonMin: 40,
    });
    expect(adapted.days[4].doubleMin).toEqual({
      morningMin: 25,
      afternoonMin: 28,
    });
  });

  it('maintains default parity for standard 6h Monday-to-Sunday plans', () => {
    const weekly = getPlanByHours(6);
    const adapted = adaptTaperPlan(TAPER_10K, weekly);
    expect(adapted.days[0].resolvedKind).toBe('easy_normal');
    expect(adapted.days[0].durationMin).toBe(
      weekly.days[0].kind === 'easy' ? weekly.days[0].durationMin : 0,
    );
    expect(adapted.days[1].resolvedKind).toBe('subt_normal');
    expect(adapted.days[1].subTSession).toEqual(weekly.days[1]);
    expect(adapted.days[4].resolvedKind).toBe('easy_shorter');
    expect(adapted.days[4].durationMin).toBe(
      Math.round(
        (weekly.days[4].kind === 'easy' ? weekly.days[4].durationMin : 0) * 0.7,
      ),
    );
    expect(adapted.days[5].resolvedKind).toBe('easy_shorter');
    expect(adapted.days[5].durationMin).toBe(
      Math.round(
        (weekly.days[5].kind === 'subT' ? weekly.days[5].totalDurationMin : 0) *
          0.6,
      ),
    );
    expect(adapted.days[6].resolvedKind).toBe('race');
  });
});

describe('adaptAnchoredTaperPlan', () => {
  it('follows actual calendar weekdays for a Saturday race on 4.5 h/week', () => {
    const plan45 = WEEKLY_PLANS[4.5]; // Mon=rest, Sun=easy 60 min
    const anchored = anchorTaperPlan(
      TAPER_5K,
      '2026-05-16',
      'taper',
      new Date(2026, 4, 2),
    )!;
    const adapted = adaptAnchoredTaperPlan(anchored, plan45);

    // Row 0 is Sunday May 10 -> uses Sunday's 60 min easy run, NOT Monday Rest
    expect(anchored.days[0].weekdayKey).toBe('sunday');
    expect(adapted.days[0].day).toBe('Sunday');
    expect(adapted.days[0].resolvedKind).toBe('easy_normal');
    expect(adapted.days[0].durationMin).toBe(60);

    // Row 1 is Monday May 11 -> preserves Monday Rest from 4.5 h/week
    expect(anchored.days[1].weekdayKey).toBe('monday');
    expect(adapted.days[1].day).toBe('Monday');
    expect(adapted.days[1].resolvedKind).toBe('rest');
    expect(adapted.days[1].durationMin).toBe(0);

    // Row 6 is Saturday May 16 -> Race
    expect(anchored.days[6].weekdayKey).toBe('saturday');
    expect(adapted.days[6].day).toBe('Saturday');
    expect(adapted.days[6].resolvedKind).toBe('race');
  });

  it('preserves Sunday double-easy split on row 0 for a Saturday race on 9 h/week', () => {
    const plan9 = WEEKLY_PLANS[9]; // Sun=double 90/35
    const anchored = anchorTaperPlan(
      TAPER_10K,
      '2026-05-16',
      'taper',
      new Date(2026, 4, 2),
    )!;
    const adapted = adaptAnchoredTaperPlan(anchored, plan9);

    expect(adapted.days[0].day).toBe('Sunday');
    expect(adapted.days[0].resolvedKind).toBe('easy_normal');
    expect(adapted.days[0].doubleMin).toEqual({
      morningMin: 90,
      afternoonMin: 35,
    });
    expect(adapted.days[6].day).toBe('Saturday');
    expect(adapted.days[6].resolvedKind).toBe('race');
  });

  it('delegates to adaptTaperPlan with full ScheduleOptions parity for Sunday races', () => {
    const options = { runDays: 4 as const, longRunDay: 'saturday' as const };
    const weekly = buildAdaptedWeeklyPlan(6, options);
    const anchored = anchorTaperPlan(
      REVERSE_TAPER_10K,
      '2026-05-17',
      'recovery',
      new Date(2026, 4, 2),
    )!;

    expect(adaptAnchoredTaperPlan(anchored, weekly, options)).toEqual(
      adaptTaperPlan(REVERSE_TAPER_10K, weekly, options),
    );
  });
});
