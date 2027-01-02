import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { useTranslations } from '../../../i18n/ui';
import { createPlan } from '../../../lib/plan-generator';
import { buildAdaptedWeeklyPlan } from '../../../lib/training-plans';
import {
  computeWeeklyVolume,
  formatVolumePercent,
} from '../../../lib/weekly-volume';
import type { Locale } from '../../../types';
import { encodePlanInput } from '../../../lib/plan-url';
import PlanViewer, {
  PlanShareStatus,
  WeeklySummaryBar,
  buildCanonicalPlanUrl,
  buildPostPrintShareStatus,
  normalizeRunDaysPreference,
} from '../PlanViewer';

const ALL_LOCALES: Locale[] = ['en', 'es', 'ko', 'de', 'fr', 'it', 'pt-BR'];

const samplePlan = createPlan({
  raceDistance: '5K',
  raceTime: '20:00',
  weeklyHours: 6,
  unit: 'km',
});

describe('PlanViewer summary bar', () => {
  it.each(ALL_LOCALES)(
    'renders role="img" with localized aria-label and gap styles for %s',
    (locale) => {
      const html = renderToStaticMarkup(
        createElement(PlanViewer, { locale, initialPlan: samplePlan }),
      );

      const t = useTranslations(locale);
      const weekly = buildAdaptedWeeklyPlan(samplePlan.input.weeklyHours, {});
      const summary = computeWeeklyVolume(weekly, samplePlan.paces);
      const subTPct = Number(summary.subTPercent.toFixed(1));
      const easyPct = Number((100 - subTPct).toFixed(1));
      const subTShare = t('plan.summarySubTShare').replace(
        '{percent}',
        formatVolumePercent(subTPct, locale),
      );
      const easyShare = t('plan.summaryEasyShare').replace(
        '{percent}',
        formatVolumePercent(easyPct, locale),
      );
      const expectedAriaLabel = `${t('plan.summaryBarAria')}: ${subTShare}, ${easyShare}`;

      expect(html).toContain(
        `class="pv-summary-bar" role="img" aria-label="${expectedAriaLabel}"`,
      );
      expect(html).not.toContain('role="progressbar"');
      expect(html).not.toContain('aria-valuemin');
      expect(html).not.toContain('aria-valuemax');
      expect(html).not.toContain('aria-valuenow');

      expect(html).toContain(
        `class="pv-summary-bar-subt" aria-hidden="true" style="flex:${subTPct} 1 0%"`,
      );
      expect(html).toContain(
        `class="pv-summary-bar-easy" aria-hidden="true" style="flex:${easyPct} 1 0%"`,
      );

      expect(html).toContain(
        `<div class="pv-summary-bar-labels"><span>${subTShare}</span><span>${easyShare}</span></div>`,
      );

      expect(html).toMatch(
        /\.pv-summary-bar\s*\{[^}]*gap:\s*2px;[^}]*background:\s*var\(--paper\);/s,
      );
      expect(html).toMatch(
        /@media\s*\(forced-colors:\s*active\)\s*\{\s*\.pv-summary-bar\s*\{\s*border:\s*1px solid CanvasText;\s*\}\s*\}/s,
      );
    },
  );

  it('omits the Sub-T segment when subTPct is 0 so no stray gap appears', () => {
    const html = renderToStaticMarkup(
      createElement(WeeklySummaryBar, {
        locale: 'en',
        subTPct: 0,
        easyPct: 100,
      }),
    );

    expect(html).toContain(
      'class="pv-summary-bar" role="img" aria-label="Sub-T vs Easy distribution: Sub-T 0.0%, Easy 100.0%"',
    );
    expect(html).not.toContain('pv-summary-bar-subt');
    expect(html).toContain(
      'class="pv-summary-bar-easy" aria-hidden="true" style="flex:100 1 0%"',
    );
  });

  it('omits the Easy segment when subTPct is 100 so no stray gap appears', () => {
    const html = renderToStaticMarkup(
      createElement(WeeklySummaryBar, {
        locale: 'en',
        subTPct: 100,
        easyPct: 0,
      }),
    );

    expect(html).toContain(
      'class="pv-summary-bar" role="img" aria-label="Sub-T vs Easy distribution: Sub-T 100.0%, Easy 0.0%"',
    );
    expect(html).toContain(
      'class="pv-summary-bar-subt" aria-hidden="true" style="flex:100 1 0%"',
    );
    expect(html).not.toContain('pv-summary-bar-easy');
  });
});

describe('PlanViewer print attribution footer and post-print support status', () => {
  it.each(ALL_LOCALES)(
    'renders localized print-only attribution footer with canonical plan URL and support link for %s',
    (locale) => {
      const html = renderToStaticMarkup(
        createElement(PlanViewer, { locale, initialPlan: samplePlan }),
      );
      const t = useTranslations(locale);
      const expectedQuery = encodePlanInput({
        ...samplePlan.input,
        unit: samplePlan.input.unit,
      });
      const expectedUrl = `norwegian-singles.app/${locale}/plan/?${expectedQuery}`;

      expect(html).toContain('<footer class="pv-print-footer">');
      expect(html).toContain('<strong>norwegian-singles.app</strong>');
      expect(html).toContain(t('print.footerTagline'));
      expect(html).toContain(t('print.supportLabel'));
      expect(html).toContain('<strong>buymeacoffee.com/jramosg</strong>');
      expect(html).toContain(t('print.retestLabel'));
      expect(html).toContain(
        `<span class="pv-print-footer-url">${expectedUrl.replaceAll('&', '&amp;')}</span>`,
      );

      // Hidden on screen, revealed in print with page-break protection and URL wrapping.
      expect(html).toMatch(/\.pv-print-footer\s*\{\s*display:\s*none;\s*\}/);
      expect(html).toMatch(
        /@media print\s*\{[\s\S]*?\.pv-share-status-wrap[\s\S]*?display:\s*none;[\s\S]*?\.pv-print-footer\s*\{[^}]*display:\s*block;[^}]*break-inside:\s*avoid;[^}]*page-break-inside:\s*avoid;/,
      );
      expect(html).toMatch(
        /\.pv-print-footer-url\s*\{[^}]*overflow-wrap:\s*anywhere;/,
      );
    },
  );

  it('builds a canonical plan URL from encodePlanInput without dev origins or transient hashes', () => {
    const complexPlan = createPlan({
      raceDistance: 'custom',
      customDistance: 15,
      customDistanceUnit: 'km',
      raceTime: '1:02:30',
      weeklyHours: 7.5,
      unit: 'mile',
      marathonDate: '2026-10-18',
      marathonWeeks: 15,
    });
    const url = buildCanonicalPlanUrl('de', complexPlan.input, 'mile');

    expect(url).toMatch(/^norwegian-singles\.app\/de\/plan\/\?/);
    expect(url).toContain('d=custom');
    expect(url).toContain('cd=15');
    expect(url).toContain('m=2026-10-18');
    expect(url).toContain('mw=15');
    expect(url).toContain('u=mile');
    expect(url).not.toContain('localhost');
    expect(url).not.toContain('#truelabs');
  });

  it.each(ALL_LOCALES)(
    'renders post-print gratitude and Buy Me a Coffee link with monetization attributes for %s',
    (locale) => {
      const t = useTranslations(locale);
      const status = buildPostPrintShareStatus(locale);
      const html = renderToStaticMarkup(
        createElement(PlanShareStatus, { status }),
      );

      expect(status.tone).toBe('success');
      expect(status.message).toBe(t('print.statusThanks'));
      expect(html).toContain('class="pv-share-status-wrap"');
      expect(html).toContain('role="status"');
      expect(html).toContain(t('print.statusThanks').replaceAll("'", '&#x27;'));
      expect(html).toContain('href="https://buymeacoffee.com/jramosg"');
      expect(html).toContain('data-monetization="support"');
      expect(html).toContain('data-placement="plan-print"');
      expect(html).toContain('data-item="buy-me-a-coffee"');
      expect(html).toContain(`>${t('support.floatingButton')}</a>`);
    },
  );
});

describe('normalizeRunDaysPreference', () => {
  it('preserves explicit 6-day selection on 4.5 h/week plans while keeping unset preferences unset', () => {
    // 4.5 h/week default is 6 days: unset stays unset (7-day marathon default),
    // but switching 5 -> 6 preserves explicit 6 so marathon stays on 6 days.
    expect(normalizeRunDaysPreference(undefined, 6)).toBeUndefined();
    expect(normalizeRunDaysPreference(5, 6)).toBe(5);
    expect(normalizeRunDaysPreference(6, 6)).toBe(6);

    // 5.5–9 h/week default is 7 days: 7 matches both weekly and marathon defaults.
    expect(normalizeRunDaysPreference(7, 7)).toBeUndefined();
    expect(normalizeRunDaysPreference(6, 7)).toBe(6);
  });
});
