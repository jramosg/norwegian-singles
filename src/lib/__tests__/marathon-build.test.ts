import { describe, it, expect } from 'vitest';
import {
  BOOK_PEAK_LONG_RUN_MIN,
  MARATHON_BUILD,
  MAX_LONG_RUN_MIN,
  buildMarathonPlan,
  findAdjacentMarathonQualityDays,
  formatBuildDistance,
  formatLocalISODate,
  getAvailableBuildWeeks,
  parseIsoDate,
  getBuildStartDate,
  getTargetPeakLongRunMin,
  getWeekStartDate,
  getCurrentBuildWeek,
  getWeeksToMarathon,
  getMarathonSpecificDurationMin,
} from '../marathon-build';
import {
  formatMarathonPaceNote,
  getMarathonBuildCopy,
  localizeMarathonBuildText,
  marathonBuildCopy,
} from '../../i18n/marathon-build';
import { locales } from '../../i18n/ui';

describe('MARATHON_BUILD structure', () => {
  it('has exactly 15 weeks', () => {
    expect(MARATHON_BUILD).toHaveLength(15);
  });

  it('week numbers run from 1 to 15', () => {
    for (let i = 0; i < 15; i++) {
      expect(MARATHON_BUILD[i].weekNumber).toBe(i + 1);
    }
  });

  it('every week has exactly 7 days', () => {
    for (const week of MARATHON_BUILD) {
      expect(week.days).toHaveLength(7);
    }
  });

  it('all 15 weeks have a label', () => {
    for (const week of MARATHON_BUILD) {
      expect(week.label.length).toBeGreaterThan(0);
    }
  });

  it('week 15 Sunday is the marathon race', () => {
    const sun = MARATHON_BUILD[14].days[6];
    expect(sun.kind).toBe('race');
    if (sun.kind === 'race') expect(sun.distanceM).toBe(42195);
  });
});

describe('Weeks 1–4 Base Build', () => {
  it('Monday is 60 min easy', () => {
    for (let i = 0; i < 4; i++) {
      const mon = MARATHON_BUILD[i].days[0];
      expect(mon.kind).toBe('easy');
      if (mon.kind === 'easy') expect(mon.durationMin).toBe(60);
    }
  });

  it('weeks 1, 3, 4 Tuesday is 3×3200m sub-T (rep10min)', () => {
    for (const i of [0, 2, 3]) {
      const tue = MARATHON_BUILD[i].days[1];
      expect(tue.kind).toBe('subT');
      if (tue.kind === 'subT') {
        expect(tue.reps).toBe(3);
        expect(tue.distanceM).toBe(3200);
        expect(tue.paceColumn).toBe('rep10min');
      }
    }
  });

  it('week 2 Tuesday is 4×3000m (atypical sub-T)', () => {
    const tue = MARATHON_BUILD[1].days[1];
    expect(tue.kind).toBe('subT');
    if (tue.kind === 'subT') {
      expect(tue.reps).toBe(4);
      expect(tue.distanceM).toBe(3000);
      expect(tue.atypical).toBe(true);
    }
  });

  it('Thursday is 6×1600m sub-T (rep6min) for weeks 1–4', () => {
    for (let i = 0; i < 4; i++) {
      const thu = MARATHON_BUILD[i].days[3];
      expect(thu.kind).toBe('subT');
      if (thu.kind === 'subT') {
        expect(thu.reps).toBe(6);
        expect(thu.distanceM).toBe(1600);
        expect(thu.paceColumn).toBe('rep6min');
      }
    }
  });

  it('Saturday is 10×1000m sub-T (rep3min) for weeks 1–4', () => {
    for (let i = 0; i < 4; i++) {
      const sat = MARATHON_BUILD[i].days[5];
      expect(sat.kind).toBe('subT');
      if (sat.kind === 'subT') {
        expect(sat.reps).toBe(10);
        expect(sat.distanceM).toBe(1000);
        expect(sat.paceColumn).toBe('rep3min');
      }
    }
  });

  it('long run increases 110→115→120→125', () => {
    const expected = [110, 115, 120, 125];
    for (let i = 0; i < 4; i++) {
      const sun = MARATHON_BUILD[i].days[6];
      expect(sun.kind).toBe('easy');
      if (sun.kind === 'easy') expect(sun.durationMin).toBe(expected[i]);
    }
  });
});

describe('Weeks 5–6 Parkrun', () => {
  it('Saturday is parkrun race for weeks 5 and 6', () => {
    for (const i of [4, 5]) {
      const sat = MARATHON_BUILD[i].days[5];
      expect(sat.kind).toBe('race');
      if (sat.kind === 'race') expect(sat.distanceM).toBe(5000);
    }
  });

  it('week 5 Tuesday is 3×5000m (atypical sub-T)', () => {
    const tue = MARATHON_BUILD[4].days[1];
    expect(tue.kind).toBe('subT');
    if (tue.kind === 'subT') {
      expect(tue.reps).toBe(3);
      expect(tue.distanceM).toBe(5000);
      expect(tue.atypical).toBe(true);
    }
  });

  it('week 6 Tuesday is 3×3200m (regular sub-T)', () => {
    const tue = MARATHON_BUILD[5].days[1];
    expect(tue.kind).toBe('subT');
    if (tue.kind === 'subT') {
      expect(tue.reps).toBe(3);
      expect(tue.distanceM).toBe(3200);
    }
  });

  it('parkrun days have an alternative note', () => {
    for (const i of [4, 5]) {
      const sat = MARATHON_BUILD[i].days[5];
      if (sat.kind === 'race') {
        expect(sat.alternativeNote).toBeTruthy();
      }
    }
  });
});

describe('Week 7 Key Session', () => {
  it('Thursday is same 3×3200m as Tuesday (not a double)', () => {
    const thu = MARATHON_BUILD[6].days[3];
    expect(thu.kind).toBe('subT');
    if (thu.kind === 'subT') {
      expect(thu.reps).toBe(3);
      expect(thu.distanceM).toBe(3200);
    }
  });

  it('Saturday is marathon-specific 3×5000m', () => {
    const sat = MARATHON_BUILD[6].days[5];
    expect(sat.kind).toBe('marathon_specific');
    if (sat.kind === 'marathon_specific') {
      expect(sat.reps).toBe(3);
      expect(sat.distanceM).toBe(5000);
    }
  });
});

describe('Week 8 Deload', () => {
  it('Sunday long run drops to 90 min', () => {
    const sun = MARATHON_BUILD[7].days[6];
    expect(sun.kind).toBe('easy');
    if (sun.kind === 'easy') expect(sun.durationMin).toBe(90);
  });

  it('Thursday is 10×1000m', () => {
    const thu = MARATHON_BUILD[7].days[3];
    expect(thu.kind).toBe('subT');
    if (thu.kind === 'subT') {
      expect(thu.reps).toBe(10);
      expect(thu.distanceM).toBe(1000);
    }
  });

  it('Saturday is marathon-specific 4×5000m', () => {
    const sat = MARATHON_BUILD[7].days[5];
    expect(sat.kind).toBe('marathon_specific');
    if (sat.kind === 'marathon_specific') {
      expect(sat.reps).toBe(4);
      expect(sat.distanceM).toBe(5000);
    }
  });
});

describe('Weeks 9–11 Peak Build', () => {
  it('week 10 Sunday is 10K race', () => {
    const sun = MARATHON_BUILD[9].days[6];
    expect(sun.kind).toBe('race');
    if (sun.kind === 'race') expect(sun.distanceM).toBe(10000);
  });

  it('weeks 10 and 11 Tuesday is 4×3000m atypical sub-T', () => {
    for (const i of [9, 10]) {
      const tue = MARATHON_BUILD[i].days[1];
      expect(tue.kind).toBe('subT');
      if (tue.kind === 'subT') {
        expect(tue.reps).toBe(4);
        expect(tue.distanceM).toBe(3000);
        expect(tue.atypical).toBe(true);
      }
    }
  });

  it('week 11 Saturday is marathon-specific 3×5000m', () => {
    const sat = MARATHON_BUILD[10].days[5];
    expect(sat.kind).toBe('marathon_specific');
    if (sat.kind === 'marathon_specific') {
      expect(sat.reps).toBe(3);
      expect(sat.distanceM).toBe(5000);
    }
  });

  it('peak long runs are 140 min (weeks 9, 11)', () => {
    for (const i of [8, 10]) {
      const sun = MARATHON_BUILD[i].days[6];
      expect(sun.kind).toBe('easy');
      if (sun.kind === 'easy') expect(sun.durationMin).toBe(140);
    }
  });
});

describe('Week 12 Half Marathon', () => {
  it('Sunday is half marathon race', () => {
    const sun = MARATHON_BUILD[11].days[6];
    expect(sun.kind).toBe('race');
    if (sun.kind === 'race') expect(sun.distanceM).toBe(21097);
  });

  it('Tuesday is 5×2000m sub-T', () => {
    const tue = MARATHON_BUILD[11].days[1];
    expect(tue.kind).toBe('subT');
    if (tue.kind === 'subT') {
      expect(tue.reps).toBe(5);
      expect(tue.distanceM).toBe(2000);
    }
  });

  it('Saturday is easy run (8 km, not sub-T)', () => {
    const sat = MARATHON_BUILD[11].days[5];
    expect(sat.kind).toBe('easy');
  });
});

describe('Week 13 MP Introduction', () => {
  it('Monday–Thursday are all easy runs', () => {
    for (const i of [0, 1, 2, 3]) {
      expect(MARATHON_BUILD[12].days[i].kind).toBe('easy');
    }
  });

  it('Friday is marathon-specific 5×5000m', () => {
    const fri = MARATHON_BUILD[12].days[4];
    expect(fri.kind).toBe('marathon_specific');
    if (fri.kind === 'marathon_specific') {
      expect(fri.reps).toBe(5);
      expect(fri.distanceM).toBe(5000);
    }
  });

  it('Saturday is easy 10 km', () => {
    const sat = MARATHON_BUILD[12].days[5];
    expect(sat.kind).toBe('easy');
  });

  it('Sunday is marathon-specific 10 km @ MP', () => {
    const sun = MARATHON_BUILD[12].days[6];
    expect(sun.kind).toBe('marathon_specific');
    if (sun.kind === 'marathon_specific') {
      expect(sun.distanceM).toBe(10000);
      expect(getMarathonSpecificDurationMin(sun, 241)).toBe(90);
      expect(getMarathonSpecificDurationMin(sun, 301)).toBe(100);
    }
  });
});

describe('Week 14 Race Prep', () => {
  it('Tuesday is marathon-specific 3×8000m progressive', () => {
    const tue = MARATHON_BUILD[13].days[1];
    expect(tue.kind).toBe('marathon_specific');
    if (tue.kind === 'marathon_specific') {
      expect(tue.reps).toBe(3);
      expect(tue.distanceM).toBe(8000);
    }
  });

  it('Sunday is marathon-specific 3×3000m @ goal MP', () => {
    const sun = MARATHON_BUILD[13].days[6];
    expect(sun.kind).toBe('marathon_specific');
    if (sun.kind === 'marathon_specific') {
      expect(sun.reps).toBe(3);
      expect(sun.distanceM).toBe(3000);
    }
  });
});

describe('Week 15 Taper', () => {
  it('Tuesday and Thursday are single 5000m sub-T', () => {
    for (const i of [1, 3]) {
      const day = MARATHON_BUILD[14].days[i];
      expect(day.kind).toBe('subT');
      if (day.kind === 'subT') {
        expect(day.reps).toBe(1);
        expect(day.distanceM).toBe(5000);
      }
    }
  });

  it('Saturday is a short easy run ≤ 30 min', () => {
    const sat = MARATHON_BUILD[14].days[5];
    expect(sat.kind).toBe('easy');
    if (sat.kind === 'easy') expect(sat.durationMin).toBeLessThanOrEqual(30);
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

describe('buildMarathonPlan & time-on-feet long-run scaling', () => {
  it('preserves the original 15-week book schedule verbatim by default', () => {
    const plan = buildMarathonPlan();
    expect(plan).toEqual(MARATHON_BUILD);
  });

  it('computes peak long runs matched to expected marathon time, floored at 140 min and capped at 180 min', () => {
    expect(getTargetPeakLongRunMin(undefined)).toBe(BOOK_PEAK_LONG_RUN_MIN);
    expect(getTargetPeakLongRunMin(0)).toBe(BOOK_PEAK_LONG_RUN_MIN);
    // ~2:15 marathon (192 s/km) -> floored at 140 min
    expect(getTargetPeakLongRunMin(192)).toBe(140);
    // ~2:20 marathon (199 s/km) -> 140 min
    expect(getTargetPeakLongRunMin(199)).toBe(140);
    // ~2:45 marathon (235 s/km -> 165.3 min) -> 165 min
    expect(getTargetPeakLongRunMin(235)).toBe(165);
    // ~3:00 marathon (256 s/km -> 180.0 min) -> 180 min
    expect(getTargetPeakLongRunMin(256)).toBe(MAX_LONG_RUN_MIN);
    // ~4:00 marathon (342 s/km -> 240.5 min) -> capped at 180 min
    expect(getTargetPeakLongRunMin(342)).toBe(MAX_LONG_RUN_MIN);
  });

  it('keeps the book schedule verbatim for fast (~2:20) runners', () => {
    const plan = buildMarathonPlan(undefined, {
      marathonPaceSecondsPerKm: 199,
    });
    expect(plan).toEqual(MARATHON_BUILD);
  });

  it('scales Sunday long runs smoothly up to 180 min (3 h) for 3:00+ runners while keeping Week 8 deload at 90 min', () => {
    const plan = buildMarathonPlan(undefined, {
      marathonPaceSecondsPerKm: 320, // ~3:45 marathon -> capped at 180 min
    });
    const longRuns = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10].map((w) => {
      const sun = plan[w].days[6];
      expect(sun.kind).toBe('easy');
      return sun.kind === 'easy' ? sun.durationMin : 0;
    });
    expect(longRuns).toEqual([110, 120, 135, 145, 155, 155, 170, 90, 180, 180]);

    // Sub-T, marathon-specific, weekday easy runs, and races remain unchanged from MARATHON_BUILD
    for (let w = 0; w < 15; w++) {
      for (let d = 0; d < 6; d++) {
        expect(plan[w].days[d]).toEqual(MARATHON_BUILD[w].days[d]);
      }
      if (MARATHON_BUILD[w].days[6].kind !== 'easy') {
        expect(plan[w].days[6]).toEqual(MARATHON_BUILD[w].days[6]);
      }
    }
  });

  it('maintains a monotonic non-decreasing build progression across paces', () => {
    for (const mp of [190, 213, 235, 256, 300, 360]) {
      const plan = buildMarathonPlan(undefined, {
        marathonPaceSecondsPerKm: mp,
      });
      const buildIndices = [0, 1, 2, 3, 4, 5, 6, 8, 10];
      const buildDurations = buildIndices.map((w) => {
        const sun = plan[w].days[6];
        return sun.kind === 'easy' ? sun.durationMin : 0;
      });
      for (let i = 1; i < buildDurations.length; i++) {
        expect(buildDurations[i]).toBeGreaterThanOrEqual(buildDurations[i - 1]);
      }
      expect(buildDurations.at(-1)).toBe(getTargetPeakLongRunMin(mp));
    }
  });

  it('slices shortened builds to the final N weeks renumbered 1..N with taper & MP prep preserved', () => {
    const plan6 = buildMarathonPlan(6, { marathonPaceSecondsPerKm: 320 });
    expect(plan6).toHaveLength(6);
    expect(plan6.map((w) => w.weekNumber)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(plan6[5].label).toBe('Taper & Race');
    expect(plan6[5].days[6].kind).toBe('race');
    expect(plan6[4].label).toBe('Race Prep');
    expect(plan6[3].label).toBe('MP Introduction');
    // Week 11 (now week 2 of 6) keeps its 180 min peak long run
    expect(plan6[1].days[6]).toEqual({ kind: 'easy', durationMin: 180 });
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
      expect(copy.subtitle('8 h/week', 15)).toContain('15');
      expect(copy.subtitle('8 h/week', 15)).toContain('8 h/week');
      expect(copy.startsOn('4 Jan')).toContain('4 Jan');
      expect(copy.lowVolumeNote('8 h/week', '6 h/week')).toContain('8 h/week');
      expect(copy.lowVolumeNote('8 h/week', '6 h/week')).toContain('6 h/week');
      expect(copy.longRunScalingNote(165)).toContain('165');
      expect(copy.longRunScalingNote(180)).toContain('180');
      expect(copy.shortenedBanner(6, '8 h/week')).toContain('6');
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
  it('preserves the tail of the plan for each shorter lead time and clears phantom post-HM recovery on 3-week builds', () => {
    for (const marathonPaceSecondsPerKm of [undefined, 235, 320]) {
      const options = { marathonPaceSecondsPerKm };
      const weeks = buildMarathonPlan(undefined, options);
      for (let n = 1; n < 15; n++) {
        const shortened = buildMarathonPlan(n, options);
        if (n === 3) {
          // 3-week build starts in Week 13 without a Week 12 half marathon:
          // Tuesday restores regular Sub-T instead of post-HM recovery, while
          // key MP sessions and Weeks 14-15 match the tail verbatim.
          expect(shortened[0].days[1].kind).toBe('subT');
          expect(shortened[0].days[4]).toEqual(weeks[12].days[4]);
          expect(shortened[0].days[6]).toEqual(weeks[12].days[6]);
          expect(shortened.slice(1)).toEqual(
            weeks.slice(-2).map((w, i) => ({ ...w, weekNumber: i + 2 })),
          );
        } else {
          expect(shortened).toEqual(
            weeks.slice(-n).map((w, i) => ({ ...w, weekNumber: i + 1 })),
          );
        }
      }
    }
  });
  it('includes the actual duration of MP work when slower than the template', () => {
    const day = MARATHON_BUILD[13].days[6];
    if (day.kind !== 'marathon_specific') throw Error('Expected MP workout');
    expect(getMarathonSpecificDurationMin(day, 420)).toBe(127);
  });
});

describe('buildMarathonPlan with custom ScheduleOptions', () => {
  it('preserves verbatim 8h book plan when default schedule options are passed', () => {
    const baseline = buildMarathonPlan();
    const explicitDefault = buildMarathonPlan(undefined, {
      runDays: 7,
      longRunDay: 'sunday',
      dayOrder: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(explicitDefault).toEqual(baseline);
    expect(explicitDefault).toEqual(MARATHON_BUILD);
  });

  it('adapts runDays (4, 5, 6, 7) across all 15 weeks by dropping weekday easy runs while preserving full long runs and quality sessions', () => {
    for (const runDays of [4, 5, 6, 7] as const) {
      const weeks = buildMarathonPlan(undefined, {
        runDays,
        marathonPaceSecondsPerKm: 320,
      });
      expect(weeks).toHaveLength(15);

      for (let w = 0; w < 15; w++) {
        const week = weeks[w];
        const activeDays = week.days.filter((d) => d.kind !== 'rest').length;
        expect(activeDays).toBe(runDays);

        // All Sub-T, marathon-specific, and race sessions from baseline are preserved
        const baseWeek = MARATHON_BUILD[w];
        expect(week.days.filter((d) => d.kind === 'subT').length).toBe(
          baseWeek.days.filter((d) => d.kind === 'subT').length,
        );
        expect(
          week.days.filter((d) => d.kind === 'marathon_specific').length,
        ).toBe(
          baseWeek.days.filter((d) => d.kind === 'marathon_specific').length,
        );
        expect(week.days.filter((d) => d.kind === 'race').length).toBe(
          baseWeek.days.filter((d) => d.kind === 'race').length,
        );
      }

      // Peak long runs stay at full 180 min even with rest days
      expect(weeks[8].days[6]).toEqual({ kind: 'easy', durationMin: 180 });
      expect(weeks[10].days[6]).toEqual({ kind: 'easy', durationMin: 180 });

      // Week 15 Sunday is always the Marathon race
      expect(weeks[14].days[6].kind).toBe('race');
    }
  });

  it('places long runs on Saturday for non-race weeks while pinning tune-up and marathon race days', () => {
    const weeks = buildMarathonPlan(undefined, {
      runDays: 5,
      longRunDay: 'saturday',
      marathonPaceSecondsPerKm: 320,
    });

    // Weeks 1-4: Saturday (5) is the pace-scaled long run, Sunday (6) is subT
    const expected = [110, 120, 135, 145];
    for (const idx of [0, 1, 2, 3]) {
      expect(weeks[idx].days[5]).toEqual({
        kind: 'easy',
        durationMin: expected[idx],
      });
      expect(weeks[idx].days[6].kind).toBe('subT');
    }

    // Weeks 5 & 6: Parkrun stays pinned on Saturday (5), long run stays on Sunday (6)
    for (const idx of [4, 5]) {
      expect(weeks[idx].days[5].kind).toBe('race');
      expect(weeks[idx].days[6]).toEqual({ kind: 'easy', durationMin: 155 });
    }

    // Weeks 10, 12, 15: 10K, Half, and Marathon races stay pinned on Sunday (6)
    for (const idx of [9, 11, 14]) {
      expect(weeks[idx].days[6].kind).toBe('race');
    }
  });

  it('applies custom dayOrder to non-race days while keeping all race days pinned', () => {
    // Swap Tue (1) <-> Wed (2) and attempt to swap Mon (0) <-> Sun (6)
    const dayOrder = [6, 2, 1, 3, 4, 5, 0];
    const weeks = buildMarathonPlan(undefined, { dayOrder });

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
    const defaultWeeks = buildMarathonPlan();
    for (const w of defaultWeeks) {
      expect(findAdjacentMarathonQualityDays(w.days)).toEqual([]);
    }

    // Swap Tue (1) and Wed (2) so Wed (2) and Thu (3) are both Sub-T
    const swappedWeeks = buildMarathonPlan(undefined, {
      dayOrder: [0, 2, 1, 3, 4, 5, 6],
    });
    expect(
      findAdjacentMarathonQualityDays(swappedWeeks[0].days),
    ).toContainEqual([2, 3]);
  });
});
