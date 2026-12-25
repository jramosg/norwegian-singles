import { describe, it, expect } from 'vitest';
import {
  MARATHON_BUILD,
  buildMarathonPlan,
  findAdjacentMarathonQualityDays,
  formatBuildDistance,
  formatLocalISODate,
  getAvailableBuildWeeks,
  parseIsoDate,
  getBuildStartDate,
  getWeekStartDate,
  getCurrentBuildWeek,
  getWeeksToMarathon,
  getWeekDurationMin,
  getMarathonSpecificDurationMin,
} from '../marathon-build';
import { PLAN_HOURS } from '../training-plans';
import {
  formatMarathonPaceNote,
  getMarathonBuildCopy,
  localizeMarathonBuildText,
  marathonBuildCopy,
} from '../../i18n/marathon-build';
import { locales } from '../../i18n/ui';

describe('MARATHON_BUILD invariants', () => {
  it('defines 15 sequentially numbered weeks of 7 days with non-empty labels', () => {
    expect(MARATHON_BUILD).toHaveLength(15);
    MARATHON_BUILD.forEach((week, i) => {
      expect(week.weekNumber).toBe(i + 1);
      expect(week.days).toHaveLength(7);
      expect(week.label.trim().length).toBeGreaterThan(0);
    });
  });

  it('validates every session entry across all 15 weeks', () => {
    const validPaceColumns = new Set(['rep3min', 'rep6min', 'rep10min']);
    let subTCount = 0;
    let mpCount = 0;
    let tuneUpRaceCount = 0;

    for (const week of MARATHON_BUILD) {
      for (const day of week.days) {
        if (day.kind === 'easy') {
          expect(day.durationMin).toBeGreaterThan(0);
        } else if (day.kind === 'subT') {
          subTCount++;
          expect(day.reps).toBeGreaterThan(0);
          expect(day.distanceM).toBeGreaterThan(0);
          expect(day.recoverySeconds).toBeGreaterThanOrEqual(0);
          if (day.reps > 1) {
            expect(day.recoverySeconds).toBeGreaterThan(0);
          }
          expect(day.totalDurationMin).toBeGreaterThan(0);
          expect(validPaceColumns.has(day.paceColumn)).toBe(true);
        } else if (day.kind === 'marathon_specific') {
          mpCount++;
          expect(day.reps).toBeGreaterThan(0);
          expect(day.distanceM).toBeGreaterThan(0);
          expect(day.totalDurationMin).toBeGreaterThan(0);
        } else if (day.kind === 'race') {
          expect(day.distanceM).toBeGreaterThan(0);
          expect(day.raceName.trim().length).toBeGreaterThan(0);
          if (day.distanceM < 42195) {
            tuneUpRaceCount++;
          }
        }
      }
    }

    expect(subTCount).toBeGreaterThan(0);
    expect(mpCount).toBeGreaterThan(0);
    expect(tuneUpRaceCount).toBeGreaterThan(0);
  });

  it('ends with the 42,195 m marathon on Week 15 Sunday after a taper shakeout', () => {
    const raceWeek = MARATHON_BUILD[MARATHON_BUILD.length - 1];
    const saturday = raceWeek.days[5];
    const sunday = raceWeek.days[6];

    expect(saturday.kind).toBe('easy');
    if (saturday.kind === 'easy') {
      expect(saturday.durationMin).toBeLessThanOrEqual(30);
    }
    expect(sunday.kind).toBe('race');
    if (sunday.kind === 'race') {
      expect(sunday.distanceM).toBe(42195);
    }
  });

  it('scales marathon-specific session duration with marathon pace', () => {
    const mpDay = MARATHON_BUILD.flatMap((w) => w.days).find(
      (d) =>
        d.kind === 'marathon_specific' && d.warmupCooldownMin !== undefined,
    );
    expect(mpDay).toBeDefined();
    if (mpDay && mpDay.kind === 'marathon_specific') {
      expect(getMarathonSpecificDurationMin(mpDay, 241)).toBe(90);
      expect(getMarathonSpecificDurationMin(mpDay, 301)).toBe(100);
    }
  });
});

describe('Date helpers', () => {
  it('parseIsoDate parses valid YYYY-MM-DD in local calendar time', () => {
    const d = parseIsoDate('2026-10-18');
    expect(d).not.toBeNull();
    expect(d!.getFullYear()).toBe(2026);
    expect(d!.getMonth()).toBe(9); // October (0-indexed)
    expect(d!.getDate()).toBe(18);
    expect(d!.getDay()).toBe(0); // Sunday
    expect(d!.getHours()).toBe(0);
  });

  it('parseIsoDate accepts leap days and rejects invalid dates or formats', () => {
    const leap = parseIsoDate('2028-02-29');
    expect(leap).not.toBeNull();
    expect(leap!.getMonth()).toBe(1);
    expect(leap!.getDate()).toBe(29);

    for (const invalid of [
      '',
      'foo',
      '2026-02-29',
      '2026-02-30',
      '2026-04-31',
      '2026-13-01',
      '2026-00-10',
      '2026-10-18T00:00:00Z',
      '2026-1-5',
    ]) {
      expect(parseIsoDate(invalid), invalid).toBeNull();
    }
  });

  it('getBuildStartDate is 104 days before marathon', () => {
    const start = getBuildStartDate('2026-04-26');
    const marathon = parseIsoDate('2026-04-26');
    expect(start).not.toBeNull();
    expect(marathon).not.toBeNull();
    const diff = Math.round(
      (Date.UTC(
        marathon!.getFullYear(),
        marathon!.getMonth(),
        marathon!.getDate(),
      ) -
        Date.UTC(start!.getFullYear(), start!.getMonth(), start!.getDate())) /
        86_400_000,
    );
    expect(diff).toBe(104);
  });

  it('getBuildStartDate(2026-10-18) returns Monday 6 July 2026 and week 15 ends on Sunday 18 October 2026', () => {
    const start = getBuildStartDate('2026-10-18');
    expect(start).not.toBeNull();
    expect(start!.getFullYear()).toBe(2026);
    expect(start!.getMonth()).toBe(6); // July
    expect(start!.getDate()).toBe(6);
    expect(start!.getDay()).toBe(1); // Monday

    const w15 = getWeekStartDate('2026-10-18', 15);
    expect(w15).not.toBeNull();
    const w15End = new Date(w15!);
    w15End.setDate(w15End.getDate() + 6);
    expect(w15End.getFullYear()).toBe(2026);
    expect(w15End.getMonth()).toBe(9); // October
    expect(w15End.getDate()).toBe(18);
    expect(w15End.getDay()).toBe(0); // Sunday
  });

  it('week 1 start equals build start', () => {
    const w1 = getWeekStartDate('2026-04-26', 1);
    const start = getBuildStartDate('2026-04-26');
    expect(w1).not.toBeNull();
    expect(start).not.toBeNull();
    expect(w1!.getTime()).toBe(start!.getTime());
  });

  it('week 15 Sunday equals marathon date', () => {
    const w15 = getWeekStartDate('2026-04-26', 15);
    const marathon = parseIsoDate('2026-04-26');
    expect(w15).not.toBeNull();
    expect(marathon).not.toBeNull();
    w15!.setDate(w15!.getDate() + 6);
    expect(w15!.getTime()).toBe(marathon!.getTime());
  });

  it('returns null or 0 safely for invalid marathon dates', () => {
    expect(getBuildStartDate('foo')).toBeNull();
    expect(getBuildStartDate('2026-02-30')).toBeNull();
    expect(getWeekStartDate('foo', 1)).toBeNull();
    expect(getCurrentBuildWeek('foo')).toBeNull();
    expect(getWeeksToMarathon('foo')).toBe(0);
    expect(getWeeksToMarathon('2026-02-30')).toBe(0);
  });

  it('2026-10-11 parses as Sunday 11 October 2026 and Week 1 starts Monday 29 June 2026', () => {
    const marathon = parseIsoDate('2026-10-11');
    expect(marathon).not.toBeNull();
    expect(marathon!.getFullYear()).toBe(2026);
    expect(marathon!.getMonth()).toBe(9); // October (0-indexed)
    expect(marathon!.getDate()).toBe(11);
    expect(marathon!.getDay()).toBe(0); // Sunday

    const week1 = getBuildStartDate('2026-10-11');
    expect(week1).not.toBeNull();
    expect(week1!.getFullYear()).toBe(2026);
    expect(week1!.getMonth()).toBe(5); // June (0-indexed)
    expect(week1!.getDate()).toBe(29);
    expect(week1!.getDay()).toBe(1); // Monday
    expect(formatLocalISODate(week1!)).toBe('2026-06-29');
  });

  it('getCurrentBuildWeek returns null for past marathon', () => {
    expect(getCurrentBuildWeek('2020-01-01')).toBeNull();
  });

  it('getCurrentBuildWeek returns null if build not started', () => {
    const far = new Date();
    far.setFullYear(far.getFullYear() + 2);
    expect(getCurrentBuildWeek(formatLocalISODate(far))).toBeNull();
  });

  it('getWeeksToMarathon returns 0 for past date', () => {
    expect(getWeeksToMarathon('2020-01-01')).toBe(0);
  });

  it('getWeeksToMarathon returns > 0 for future date', () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 1);
    expect(getWeeksToMarathon(formatLocalISODate(future))).toBeGreaterThan(0);
  });

  it('getAvailableBuildWeeks returns 6 for a race 6 weeks away and 15 for 15+ weeks away', () => {
    const base = parseIsoDate('2026-05-03')!; // Sunday
    expect(getAvailableBuildWeeks('2026-06-14', base)).toBe(6); // 42 days
    expect(getAvailableBuildWeeks('2026-06-28', base)).toBe(8); // 56 days
    expect(getAvailableBuildWeeks('2026-10-11', base)).toBe(15); // 23 weeks
    expect(getAvailableBuildWeeks('2026-01-01', base)).toBe(15); // past
    expect(getAvailableBuildWeeks('foo', base)).toBe(15); // invalid
  });
});

describe('buildMarathonPlan volume scaling', () => {
  const longRunCaps: Record<number, number> = {
    4.5: 95,
    5.5: 105,
    6: 115,
    6.5: 120,
    7: 125,
    7.5: 135,
    8: 140,
    9: 140,
  };

  it('preserves the original 15-week book schedule verbatim at 8 h/week', () => {
    const plan = buildMarathonPlan(8);
    expect(plan).toEqual(MARATHON_BUILD);
  });

  it('keeps Monday as a rest day and totals 4.0–4.8 h/week on non-race weeks at 4.5 h/week', () => {
    const plan = buildMarathonPlan(4.5);
    expect(plan).toHaveLength(15);
    for (const week of plan) {
      expect(week.days[0].kind).toBe('rest');
      const hasRace = week.days.some((d) => d.kind === 'race');
      if (!hasRace) {
        const hours = getWeekDurationMin(week) / 60;
        expect(hours, `4.5h week ${week.weekNumber}`).toBeGreaterThanOrEqual(
          4.0,
        );
        expect(hours, `4.5h week ${week.weekNumber}`).toBeLessThanOrEqual(4.8);
      }
    }
  });

  it.each(PLAN_HOURS)(
    'keeps all non-race weeks within 15 percent of %s h/week and enforces safe long runs & no back-to-back quality days',
    (tier) => {
      const plan = buildMarathonPlan(tier);
      expect(plan).toHaveLength(15);
      const minHours = tier * 0.85;
      const maxHours = tier * 1.15;

      for (const week of plan) {
        const hasRace = week.days.some((d) => d.kind === 'race');
        const totalMin = getWeekDurationMin(week);
        if (!hasRace) {
          const hours = totalMin / 60;
          expect(
            hours,
            `tier ${tier} week ${week.weekNumber} (${hours.toFixed(2)}h)`,
          ).toBeGreaterThanOrEqual(minHours);
          expect(
            hours,
            `tier ${tier} week ${week.weekNumber} (${hours.toFixed(2)}h)`,
          ).toBeLessThanOrEqual(maxHours);
        }

        const sun = week.days[6];
        if (sun.kind === 'easy') {
          expect(
            sun.durationMin,
            `tier ${tier} week ${week.weekNumber} long run cap`,
          ).toBeLessThanOrEqual(longRunCaps[tier]);
          if (!hasRace) {
            expect(
              sun.durationMin / totalMin,
              `tier ${tier} week ${week.weekNumber} long run ratio`,
            ).toBeLessThanOrEqual(0.35 + 1e-6);
          }
        }

        // Never back-to-back quality (subT / marathon_specific) days
        for (let i = 0; i < week.days.length - 1; i++) {
          const a = week.days[i].kind;
          const b = week.days[i + 1].kind;
          const aQuality = a === 'subT' || a === 'marathon_specific';
          const bQuality = b === 'subT' || b === 'marathon_specific';
          expect(
            aQuality && bQuality,
            `tier ${tier} week ${week.weekNumber} days ${i}-${i + 1}`,
          ).toBe(false);
        }
      }
    },
  );

  it('slices shortened builds to the final N weeks renumbered 1..N with taper & MP prep preserved', () => {
    const plan6 = buildMarathonPlan(6, 6);
    expect(plan6).toHaveLength(6);
    expect(plan6.map((w) => w.weekNumber)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(plan6[5].label).toBe('Taper & Race');
    expect(plan6[5].days[6].kind).toBe('race');
    expect(plan6[4].label).toBe('Race Prep');
    expect(plan6[3].label).toBe('MP Introduction');

    const plan8 = buildMarathonPlan(4.5, 8);
    expect(plan8).toHaveLength(8);
    expect(plan8[0].days[0].kind).toBe('rest');
    expect(plan8[7].label).toBe('Taper & Race');
  });
});

describe('formatBuildDistance', () => {
  it('formats metric distances in km/m and compact K/m', () => {
    expect(formatBuildDistance(3200, 'km')).toBe('3.2 km');
    expect(formatBuildDistance(3200, 'km', true)).toBe('3.2K');
    expect(formatBuildDistance(1600, 'km')).toBe('1.6 km');
    expect(formatBuildDistance(1000, 'km')).toBe('1 km');
    expect(formatBuildDistance(1000, 'km', true)).toBe('1K');
    expect(formatBuildDistance(800, 'km')).toBe('800 m');
    expect(formatBuildDistance(800, 'km', true)).toBe('800m');
  });

  it('formats imperial distances in mi and compact mi', () => {
    expect(formatBuildDistance(3200, 'mile')).toBe('2 mi');
    expect(formatBuildDistance(3200, 'mile', true)).toBe('2mi');
    expect(formatBuildDistance(1600, 'mile')).toBe('1 mi');
    expect(formatBuildDistance(1600, 'mile', true)).toBe('1mi');
    expect(formatBuildDistance(1000, 'mile')).toBe('0.6 mi');
    expect(formatBuildDistance(1000, 'mile', true)).toBe('0.6mi');
    expect(formatBuildDistance(5000, 'mile')).toBe('3.1 mi');
    expect(formatBuildDistance(10000, 'mile')).toBe('6.2 mi');
  });
});

describe('marathon-build i18n coverage', () => {
  it('provides labels, paceNote translations, and UI copy for all 7 locales', () => {
    const enKeys = Object.keys(marathonBuildCopy.en).sort();
    const w13Sun = MARATHON_BUILD[12].days[6];
    expect(w13Sun.kind).toBe('marathon_specific');

    for (const locale of locales) {
      expect(Object.keys(marathonBuildCopy[locale]).sort()).toEqual(enKeys);
      for (const key of enKeys) {
        expect(localizeMarathonBuildText(key, locale).trim()).not.toBe('');
      }
      const copy = getMarathonBuildCopy(locale);
      expect(copy.title.trim()).not.toBe('');
      expect(copy.subtitle('6 h/week', 15)).toContain('15');
      expect(copy.originalSubtitle('8 h/week', 15)).toContain('8 h/week');
      expect(copy.startsScaled('4 Jan', '6 h/week')).toContain('4 Jan');
      expect(copy.volumeNote('6 h/week')).toContain('6 h/week');
      expect(copy.viewingOriginalNotice('8 h/week', '6 h/week')).toContain(
        '8 h/week',
      );
      expect(copy.viewOriginalPlan('8 h/week')).toContain('8 h/week');
      expect(copy.backToScaledPlan('6 h/week')).toContain('6 h/week');
      expect(copy.shortenedBanner(6, '6 h/week')).toContain('6');
      expect(copy.weekHoursPill(6.0).trim()).not.toBe('');

      if (w13Sun.kind === 'marathon_specific') {
        expect(formatMarathonPaceNote(w13Sun, 'km', locale)).toContain('10 km');
        expect(formatMarathonPaceNote(w13Sun, 'mile', locale)).toContain(
          '6.2 mi',
        );
      }
    }
  });
});

describe('stable build history', () => {
  it('keeps the original start when revisiting a Saturday race across DST', () => {
    const race = '2027-04-03';
    const weeks = getAvailableBuildWeeks(race, parseIsoDate('2027-02-20')!);
    expect(weeks).toBe(6);
    expect(formatLocalISODate(getBuildStartDate(race, weeks)!)).toBe(
      '2027-02-21',
    );
    expect(getCurrentBuildWeek(race, weeks, parseIsoDate('2027-03-28')!)).toBe(
      6,
    );
    expect(getCurrentBuildWeek(race, weeks, parseIsoDate(race)!)).toBe(6);
    expect(
      getCurrentBuildWeek(race, weeks, parseIsoDate('2027-04-04')!),
    ).toBeNull();
  });
  it.each(PLAN_HOURS)(
    'preserves the tail of every %s h plan for each shorter lead time',
    (tier) => {
      const weeks = buildMarathonPlan(tier);
      for (let n = 1; n < 15; n++) {
        expect(buildMarathonPlan(tier, n)).toEqual(
          weeks.slice(-n).map((w, i) => ({ ...w, weekNumber: i + 1 })),
        );
      }
    },
  );
  it('includes the actual duration of MP work when slower than the template', () => {
    const day = MARATHON_BUILD[13].days[6];
    if (day.kind !== 'marathon_specific') throw Error('Expected MP workout');
    expect(getMarathonSpecificDurationMin(day, 420)).toBe(127);
  });
});

describe('buildMarathonPlan with custom ScheduleOptions', () => {
  it('preserves verbatim 8h book plan when default schedule options are passed', () => {
    const baseline = buildMarathonPlan(8);
    const explicitDefault = buildMarathonPlan(8, undefined, {
      runDays: 7,
      longRunDay: 'sunday',
      dayOrder: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(explicitDefault).toEqual(baseline);
    expect(explicitDefault).toEqual(MARATHON_BUILD);
  });

  it.each(PLAN_HOURS)(
    'adapts runDays (4, 5, 6, 7) across all 15 weeks while keeping quality and races intact (%s h/week)',
    (tier) => {
      for (const runDays of [4, 5, 6, 7] as const) {
        const weeks = buildMarathonPlan(tier, undefined, { runDays });
        expect(weeks).toHaveLength(15);

        for (let w = 0; w < 15; w++) {
          const week = weeks[w];
          const activeDays = week.days.filter((d) => d.kind !== 'rest').length;
          expect(activeDays).toBe(runDays);

          // All marathon-specific and race sessions from baseline are preserved
          const baseWeek = MARATHON_BUILD[w];
          const baseMpCount = baseWeek.days.filter(
            (d) => d.kind === 'marathon_specific',
          ).length;
          const baseRaceCount = baseWeek.days.filter(
            (d) => d.kind === 'race',
          ).length;
          expect(
            week.days.filter((d) => d.kind === 'marathon_specific').length,
          ).toBe(baseMpCount);
          expect(week.days.filter((d) => d.kind === 'race').length).toBe(
            baseRaceCount,
          );
        }

        // Week 15 Sunday is always the Marathon race
        expect(weeks[14].days[6].kind).toBe('race');
      }
    },
  );

  it('adds a 30-minute easy run on Monday for 7-day 4.5h marathon plans', () => {
    const weeks = buildMarathonPlan(4.5, undefined, { runDays: 7 });
    for (const week of weeks) {
      expect(week.days[0].kind).toBe('easy');
    }
    // Week 15 taper Monday has no budget adjustment (has race), so Monday is exactly 30 min
    expect(weeks[14].days[0]).toEqual({ kind: 'easy', durationMin: 30 });
  });

  it('places long runs on Saturday for non-race weeks while pinning tune-up and marathon race days', () => {
    const weeks = buildMarathonPlan(6, undefined, {
      runDays: 5,
      longRunDay: 'saturday',
    });

    // Weeks 1-4: Saturday (5) is the long run, Sunday (6) is subT
    for (const idx of [0, 1, 2, 3]) {
      expect(weeks[idx].days[5].kind).toBe('easy');
      expect(weeks[idx].days[6].kind).toBe('subT');
      // Long run stays <= 35% of weekly total
      const total = getWeekDurationMin(weeks[idx]);
      const longMin =
        weeks[idx].days[5].kind === 'easy' ? weeks[idx].days[5].durationMin : 0;
      expect(longMin / total).toBeLessThanOrEqual(0.36);
    }

    // Weeks 5 & 6: Parkrun stays pinned on Saturday (5), long run stays on Sunday (6)
    for (const idx of [4, 5]) {
      expect(weeks[idx].days[5].kind).toBe('race');
      expect(weeks[idx].days[6].kind).toBe('easy');
    }

    // Weeks 10, 12, 15: 10K, Half, and Marathon races stay pinned on Sunday (6)
    for (const idx of [9, 11, 14]) {
      expect(weeks[idx].days[6].kind).toBe('race');
    }
  });

  it('applies custom dayOrder to non-race days while keeping all race days pinned', () => {
    // Swap Tue (1) <-> Wed (2) and attempt to swap Mon (0) <-> Sun (6)
    const dayOrder = [6, 2, 1, 3, 4, 5, 0];
    const weeks = buildMarathonPlan(6, undefined, { dayOrder });

    // Week 15 Marathon stays pinned on Sunday (6)
    expect(weeks[14].days[6].kind).toBe('race');
    // Week 10 & 12 tune-up races stay pinned on Sunday (6)
    expect(weeks[9].days[6].kind).toBe('race');
    expect(weeks[11].days[6].kind).toBe('race');
    // Week 5 & 6 Parkrun stays pinned on Saturday (5)
    expect(weeks[4].days[5].kind).toBe('race');
    expect(weeks[5].days[5].kind).toBe('race');

    // Week 1 (no race): Tue (1) and Wed (2) swapped so Wed has subT, Tue has easy
    expect(weeks[0].days[1].kind).toBe('easy');
    expect(weeks[0].days[2].kind).toBe('subT');
    // And Mon (0) <-> Sun (6) swapped on non-race week 1
    expect(weeks[0].days[0].kind).toBe('easy');
  });

  it('detects adjacent quality sessions via findAdjacentMarathonQualityDays', () => {
    const defaultWeeks = buildMarathonPlan(6);
    for (const w of defaultWeeks) {
      expect(findAdjacentMarathonQualityDays(w.days)).toEqual([]);
    }

    // Swap Tue (1) and Wed (2) so Wed (2) and Thu (3) are both Sub-T
    const swappedWeeks = buildMarathonPlan(6, undefined, {
      dayOrder: [0, 2, 1, 3, 4, 5, 6],
    });
    expect(
      findAdjacentMarathonQualityDays(swappedWeeks[0].days),
    ).toContainEqual([2, 3]);
  });
});
