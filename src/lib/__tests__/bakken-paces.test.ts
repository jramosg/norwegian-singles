import { describe, expect, it, vi } from 'vitest';
import { getWorkoutExportCopy } from '../../i18n/island-copy';
import type { PaceRange, UserInput } from '../../types';
import {
  bakkenBandForDuration,
  getBakkenBands,
  midpointPace,
} from '../bakken-paces';
import { syncWorkoutsToIntervalsIcu } from '../intervals-icu';
import { computeLivePreview } from '../live-preview';
import { formatPaceRange, formatSpeedRange, parseTime } from '../paces';
import { createPlan } from '../plan-generator';
import { decodePlanInput, encodePlanInput } from '../plan-url';
import { TAPER_10K } from '../tapering';
import { applySubTModeToWeeklyPlan, getPlanByHours } from '../training-plans';
import { calculateVDOTRaw } from '../vdot';
import { computeVdotReportFromTime } from '../vdot-report';
import { parseBlocks } from '../workout-shorthand';
import {
  buildIntervalsIcuEvents,
  buildTaperSchedule,
  buildWeeklySchedule,
  generateCsv,
  generateZwo,
  getSessionStepBreakdown,
} from '../workout-export';
import browserFixtures from './fixtures/bakken-browser.json';

const fixtures = browserFixtures as [
  number,
  string,
  number[],
  number[],
  number[],
  number[],
  number[],
][];
const race: UserInput = {
  raceDistance: '10K',
  raceTime: '35:40',
  weeklyHours: 6,
  unit: 'km',
};
const book = createPlan(race);
const bakken = createPlan({ ...race, paceModel: 'bakken' });
const exportCopy = getWorkoutExportCopy('en');
const options = {
  startDate: '2027-01-04',
  unit: 'km',
  locale: 'en',
  copy: exportCopy,
} as const;
const rounded = (r: PaceRange) =>
  [r.minSecPerKm, r.maxSecPerKm].map(Math.round);

describe('Bakken browser observations', () => {
  it.each(fixtures)(
    '%s m in %s',
    (meters, time, easy, veryShort, short, medium, long) => {
      const bands = getBakkenBands(calculateVDOTRaw(meters, parseTime(time)!));
      expect(rounded(bands.easy)).toEqual(easy);
      expect(rounded(bands.veryShort)).toEqual(veryShort);
      expect(rounded(bands.short)).toEqual(short);
      expect(rounded(bands.medium)).toEqual(medium);
      expect(rounded(bands.long)).toEqual(long);
    },
  );

  it.each([
    [45, 'veryShort'],
    [59, 'veryShort'],
    [60, 'short'],
    [180, 'short'],
    [209, 'short'],
    [210, 'medium'],
    [240, 'medium'],
    [300, 'medium'],
    [360, 'medium'],
    [389, 'medium'],
    [390, 'long'],
    [480, 'long'],
    [600, 'long'],
    [720, 'long'],
  ] as const)('uses the %s-second band %s', (seconds, band) => {
    expect(bakkenBandForDuration(seconds)).toBe(band);
  });

  it('scales pace rather than speed and rounds only at display', () => {
    const bands = getBakkenBands(50, 400);
    expect(bands.long.minSecPerKm).toBe(424);
    expect(bands.long.maxSecPerKm).toBeCloseTo(436);
    const range = bakken.paces.ranges!.rep3min;
    expect(formatPaceRange(range, 'mile')).toBe('6:01–6:08');
    expect(formatSpeedRange(range, 'mile')).toBe('9.8–10.0');
    expect(formatSpeedRange(range)).toBe('15.7–16.1');
    expect(
      formatPaceRange(getBakkenBands(calculateVDOTRaw(10000, 2760)).easy),
    ).toBe('6:00–6:29');
  });
});

describe('training pace model', () => {
  it('keeps book defaults and fitness independent of the model', () => {
    expect(createPlan({ ...race, paceModel: 'nsm' }).paces).toEqual(book.paces);
    expect(bakken.paces.fiveKSeconds).toBe(book.paces.fiveKSeconds);
    expect(bakken.paces.marathonPace).toBe(book.paces.marathonPace);
    expect(bakken.paces.ranges).toMatchObject(
      computeVdotReportFromTime('10K', '35:40')!.bakkenRanges,
    );
    expect(computeLivePreview(bakken.input).vdot).toEqual(
      computeLivePreview(race).vdot,
    );
    expect(
      computeLivePreview(bakken.input).weekSessions.map((s) => s.pace),
    ).toEqual(['3:55–4:02', '3:49–3:55', '3:44–3:49', '4:44–5:07']);
  });

  it('uses the entered LT2 as the threshold anchor and preserves the 5K estimate', () => {
    const threshold: UserInput = {
      inputMode: 'threshold',
      thresholdPace: '6:10',
      thresholdPaceUnit: 'mile',
      unit: 'km',
      weeklyHours: 6,
    };
    const plan = createPlan({ ...threshold, paceModel: 'bakken' });
    expect(plan.paces.fiveKSeconds).toBe(
      createPlan(threshold).paces.fiveKSeconds,
    );
    expect(formatPaceRange(plan.paces.ranges!.rep3min, 'mile')).toBe(
      '6:14–6:21',
    );
  });

  it('round-trips the choice and opens old links with book paces', () => {
    const params = new URLSearchParams(encodePlanInput(bakken.input));
    expect(createPlan(decodePlanInput(params)!).paces).toEqual(bakken.paces);
    params.delete('pm');
    expect(createPlan(decodePlanInput(params)!).paces).toEqual(book.paces);
    params.set('pm', 'unknown');
    expect(createPlan(decodePlanInput(params)!).paces).toEqual(book.paces);
  });

  it('uses model targets for distances and the exported and synced schedule', async () => {
    const { paces } = bakken;
    const weekly = getPlanByHours(6);
    const settings = { warmup: { meters: 1500 }, cooldown: { minutes: 8 } };
    const plan = buildWeeklySchedule(weekly, paces, {
      ...options,
      weeks: 1,
      settings,
    });
    const workout = plan.find((s) => s.dayOfWeek === 'saturday')!.workout!;
    const session = weekly.days[5];
    if (session.kind !== 'subT') throw new Error('Expected Saturday reps');
    const steps = getSessionStepBreakdown(
      { kind: 'weekly_subT', session },
      paces,
      'km',
      exportCopy,
      'road',
      settings,
    );
    const easy = midpointPace(paces.ranges!.easy);
    expect(steps.distanceKm).toBeCloseTo(
      (session.reps * 180) / paces.rep3min +
        1.5 +
        (8 * 60 + (session.reps - 1) * session.recoverySeconds) / easy,
    );
    expect(
      workout.steps.filter((s) => s.kind !== 'work').map((s) => s.paceSecPerKm),
    ).toEqual([easy, easy, easy]);
    expect(generateCsv(plan, exportCopy)).toContain('3:44–3:49 min/km');
    expect(generateZwo(workout, 'km')).toContain('3:44–3:49/km');

    const distanceWeek = applySubTModeToWeeklyPlan(weekly, paces, 'distance');
    const distancePlan = buildWeeklySchedule(distanceWeek, paces, {
      ...options,
      weeks: 1,
    });
    expect(
      distancePlan.find((s) => s.dayOfWeek === 'saturday')?.workout,
    ).toMatchObject({
      repDistanceM: 1000,
      repPaceRange: paces.ranges!.rep3min,
    });

    const events = buildIntervalsIcuEvents(plan, options);
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify(events), { status: 200 }));
    await expect(
      syncWorkoutsToIntervalsIcu({
        athleteId: '0',
        apiKey: 'fixture-key',
        events,
        fetchImpl,
      }),
    ).resolves.toEqual({ ok: true, syncedCount: events.length });
    const sent = JSON.parse(String(fetchImpl.mock.calls[0][1]?.body));
    expect(sent[5].description).toContain(
      '- 3m 3:44-3:49/km Pace intensity=active',
    );
    expect(sent[5].description).toContain(
      '- 1.5km 4:44-5:07/km Pace intensity=warmup',
    );
    expect(sent[5].description).toContain(
      '- 8m 4:44-5:07/km Pace intensity=cooldown',
    );
  });

  it('keeps the prescribed 10K taper target and scheduled custom work pace', () => {
    const weekly = getPlanByHours(6);
    const taper = buildTaperSchedule(TAPER_10K, weekly, bakken.paces, options);
    expect(taper[3].workout?.repPaceRange).toEqual(book.paces.ranges!.rep6min);
    expect(taper[3].workout?.easyPaceRange).toEqual(bakken.paces.ranges!.easy);

    const blocks = parseBlocks('6x3min@3:30-1min', book.paces, 'km')!;
    const workout = { name: 'Manual target', warmup: 10, cooldown: 10, blocks };
    const schedule = (plan: typeof book) =>
      buildWeeklySchedule(weekly, plan.paces, {
        ...options,
        weeks: 1,
        replacements: { '2027-01-09': workout },
      });
    const bookWork = schedule(book)[5].workout!;
    const bakkenWork = schedule(bakken)[5].workout!;
    expect(bookWork.repPaceSecPerKm).toBe(210);
    expect(bakkenWork.repPaceSecPerKm).toBe(bookWork.repPaceSecPerKm);
    expect(bakkenWork.easyPaceSecPerKm).toBe(bakken.paces.easy);
  });
});
