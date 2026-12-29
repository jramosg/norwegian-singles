import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createPlan } from '../../../lib/plan-generator';
import {
  decodeMarathonOriginal,
  decodePlanTab,
  encodePlanInput,
} from '../../../lib/plan-url';
import { buildAdaptedWeeklyPlan } from '../../../lib/training-plans';
import CalendarExport from '../CalendarExport';
import CalendarExportOptions from '../CalendarExportOptions';

const samplePlan = createPlan({
  raceDistance: '5K',
  raceTime: '19:30',
  weeklyHours: 6,
  unit: 'km',
});

const weekly = buildAdaptedWeeklyPlan(samplePlan.input.weeklyHours, {});

describe('CalendarExport with inline Intervals.icu sync', () => {
  it('renders the inline Intervals.icu sync form with masked key, default Athlete ID 0, unchecked remember box, and preserved export formats', () => {
    const shellHtml = renderToStaticMarkup(
      createElement(CalendarExport, {
        locale: 'en',
        weekly,
        paces: samplePlan.paces,
        unit: 'km',
        input: samplePlan.input,
        tab: 'week',
        defaultOpen: true,
      }),
    );

    expect(shellHtml).toContain('<details class="calendar-export" open="">');

    const html = renderToStaticMarkup(
      createElement(CalendarExportOptions, {
        locale: 'en',
        weekly,
        paces: samplePlan.paces,
        unit: 'km',
        input: samplePlan.input,
        tab: 'week',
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

  it('exports the original 8 h/week marathon schedule when tab=marathon&mo=1 is hydrated', () => {
    const scaledPlan = createPlan({
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      runDays: 5,
      unit: 'km',
      marathonDate: '2027-04-18',
    });
    const params = new URLSearchParams(
      encodePlanInput(scaledPlan.input, {
        tab: 'marathon',
        marathonOriginal: true,
      }),
    );
    const tab = decodePlanTab(params, true);
    const marathonOriginal = decodeMarathonOriginal(
      params,
      true,
      scaledPlan.input.weeklyHours,
    );
    const scaledWeekly = buildAdaptedWeeklyPlan(scaledPlan.input.weeklyHours, {
      runDays: scaledPlan.input.runDays,
    });

    const scaledHtml = renderToStaticMarkup(
      createElement(CalendarExportOptions, {
        locale: 'en',
        weekly: scaledWeekly,
        paces: scaledPlan.paces,
        unit: 'km',
        input: scaledPlan.input,
        tab,
        marathonOriginal: false,
      }),
    );
    const originalHtml = renderToStaticMarkup(
      createElement(CalendarExportOptions, {
        locale: 'en',
        weekly: scaledWeekly,
        paces: scaledPlan.paces,
        unit: 'km',
        input: scaledPlan.input,
        tab,
        marathonOriginal,
      }),
    );

    expect(tab).toBe('marathon');
    expect(marathonOriginal).toBe(true);
    // 5 run days/week across 15 weeks (minus 5 race days) = 70 structured workouts,
    // vs 7 days/week (minus 5 race days) = 100 workouts in the original 8 h/week build.
    expect(scaledHtml).toContain('Sync 70 workouts');
    expect(originalHtml).toContain('Sync 100 workouts');
  });
});
