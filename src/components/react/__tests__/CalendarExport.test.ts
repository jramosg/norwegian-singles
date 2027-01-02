import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createPlan } from '../../../lib/plan-generator';
import { decodePlanTab, encodePlanInput } from '../../../lib/plan-url';
import { buildAdaptedWeeklyPlan } from '../../../lib/training-plans';
import { getPlanViewerCopy } from '../../../i18n/island-copy';
import CalendarExport from '../CalendarExport';

const samplePlan = createPlan({
  raceDistance: '5K',
  raceTime: '19:30',
  weeklyHours: 6,
  unit: 'km',
});

const weekly = buildAdaptedWeeklyPlan(samplePlan.input.weeklyHours, {});
const planCopy = getPlanViewerCopy('en');
const calendarCopy = {
  locale: 'en' as const,
  ui: planCopy.ui,
  marathonLabels: planCopy.marathonBuild.labels,
  mpSteadyTemplate: planCopy.marathonBuild.mpSteadyTemplate,
  marathonGoalPace: planCopy.marathonBuild.timed.goalPace,
  mpAbbr: planCopy.mpAbbr,
  workouts: planCopy.workouts,
};

describe('CalendarExport with inline Intervals.icu sync', () => {
  it('renders the inline Intervals.icu sync form with masked key, default Athlete ID 0, unchecked remember box, and preserved export formats', () => {
    const html = renderToStaticMarkup(
      createElement(CalendarExport, {
        locale: 'en',
        copy: calendarCopy,
        weekly,
        paces: samplePlan.paces,
        unit: 'km',
        input: samplePlan.input,
        tab: 'week',
        defaultOpen: true,
      }),
    );

    expect(html).toContain('Sync directly to Intervals.icu');
    expect(html).toContain('Athlete ID');
    expect(html).toContain('value="0"');
    expect(html).toContain('Personal API key');
    expect(html).toContain('type="password"');
    expect(html).toContain('Remember key in this browser');
    expect(html).not.toContain('checked=""');
    expect(html).toContain('https://intervals.icu/settings');
    expect(html).toContain('Ready to push 7 workouts');
    expect(html).toContain('Sync 7 workouts');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');

    // Preserved local export controls
    expect(html).toContain('Download calendar');
    expect(html).toContain('Other formats');
    expect(html).toContain('Copy full plan (Intervals.icu)');
    expect(html).toContain('Garmin / COROS (.fit ZIP)');
    expect(html).toContain('Zwift (.zwo ZIP)');
    expect(html).toContain('Spreadsheet (CSV)');
  });

  it('exports the original 8 h/week marathon schedule by default and honors explicit runDays when tab=marathon is hydrated', () => {
    const defaultPlan = createPlan({
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
      marathonDate: '2027-04-18',
    });
    const customDaysPlan = createPlan({
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      runDays: 5,
      unit: 'km',
      marathonDate: '2027-04-18',
    });
    const params = new URLSearchParams(
      encodePlanInput(defaultPlan.input, { tab: 'marathon' }),
    );
    const tab = decodePlanTab(params, true);

    const originalHtml = renderToStaticMarkup(
      createElement(CalendarExport, {
        locale: 'en',
        copy: calendarCopy,
        weekly: buildAdaptedWeeklyPlan(defaultPlan.input.weeklyHours, {}),
        paces: defaultPlan.paces,
        unit: 'km',
        input: defaultPlan.input,
        tab,
        defaultOpen: true,
      }),
    );
    const customDaysHtml = renderToStaticMarkup(
      createElement(CalendarExport, {
        locale: 'en',
        copy: calendarCopy,
        weekly: buildAdaptedWeeklyPlan(customDaysPlan.input.weeklyHours, {
          runDays: customDaysPlan.input.runDays,
        }),
        paces: customDaysPlan.paces,
        unit: 'km',
        input: customDaysPlan.input,
        tab,
        defaultOpen: true,
      }),
    );

    expect(tab).toBe('marathon');
    // 7 days/week across 15 weeks (minus 5 race days) = 100 workouts in the original build,
    // vs 5 run days/week (minus 5 race days) = 70 workouts when runDays is set to 5.
    expect(originalHtml).toContain('Sync 100 workouts');
    expect(customDaysHtml).toContain('Sync 70 workouts');
  });
});
