import { describe, it, expect } from 'vitest';
import {
  adaptTaperPlan,
  getTaperPlan,
  getReverseTaperPlan,
  TAPER_10K,
  REVERSE_TAPER_10K,
  TAPER_HALF,
  REVERSE_TAPER_HALF,
} from '../tapering';
import {
  PLAN_HOURS,
  buildAdaptedWeeklyPlan,
  getPlanByHours,
} from '../training-plans';

describe('taper plan invariants and lookups', () => {
  const allTaperPlans = [
    TAPER_10K,
    REVERSE_TAPER_10K,
    TAPER_HALF,
    REVERSE_TAPER_HALF,
  ];

  it.each(allTaperPlans)(
    '$name defines 7 days with valid indices and scaling factors',
    (plan) => {
      expect(plan.days).toHaveLength(7);
      expect(plan.days.map((d) => d.dayIndex)).toEqual([0, 1, 2, 3, 4, 5, 6]);
      for (const day of plan.days.filter((d) => d.kind === 'easy_shorter')) {
        expect(day.factor).toBeGreaterThan(0);
        expect(day.factor).toBeLessThan(1);
      }
    },
  );

  it('anchors pre-race tapers on Sunday race day and maps race types to plans', () => {
    expect(getTaperPlan('10k')).toBe(TAPER_10K);
    expect(getTaperPlan('half')).toBe(TAPER_HALF);
    expect(getTaperPlan('marathon')).toBe(TAPER_HALF);
    expect(getReverseTaperPlan('10k')).toBe(REVERSE_TAPER_10K);
    expect(getReverseTaperPlan('half')).toBe(REVERSE_TAPER_HALF);
    expect(TAPER_10K.days[6].kind).toBe('race');
    expect(TAPER_HALF.days[6].kind).toBe('race');
    expect(REVERSE_TAPER_10K.days.some((d) => d.kind === 'race')).toBe(false);
    expect(REVERSE_TAPER_HALF.days.some((d) => d.kind === 'race')).toBe(false);
  });
});

describe('adaptTaperPlan', () => {
  it.each(PLAN_HOURS)(
    'preserves rest days with zero phantom 30-min runs on 4-day and 5-day plans (%s h/week)',
    (tier) => {
      for (const runDays of [4, 5] as const) {
        const weekly = buildAdaptedWeeklyPlan(tier, { runDays });
        for (const taper of [
          TAPER_10K,
          REVERSE_TAPER_10K,
          TAPER_HALF,
          REVERSE_TAPER_HALF,
        ]) {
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

  it('keeps race day anchored on Sunday for TAPER_10K and TAPER_HALF when longRunDay is saturday', () => {
    const weekly = buildAdaptedWeeklyPlan(6, {
      runDays: 4,
      longRunDay: 'saturday',
    });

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
