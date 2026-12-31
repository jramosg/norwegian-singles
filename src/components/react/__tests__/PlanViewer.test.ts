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
import PlanViewer, {
  SHARED_PREVIEW_COPY,
  SharedPreviewBanner,
  WeeklySummaryBar,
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

describe('PlanViewer SharedPreviewBanner', () => {
  it.each(ALL_LOCALES)(
    'renders localized preview banner with both actions when a saved plan exists for %s',
    (locale) => {
      const copy = SHARED_PREVIEW_COPY[locale];
      const html = renderToStaticMarkup(
        createElement(SharedPreviewBanner, {
          locale,
          hasSavedPlan: true,
          onPersonalize: () => {},
          onRestoreSaved: () => {},
        }),
      );

      const decodedHtml = html.replaceAll('&#x27;', "'");
      expect(decodedHtml).toContain('data-shared-preview-banner');
      expect(decodedHtml).toContain(copy.title);
      expect(decodedHtml).toContain(copy.bodyWithSaved);
      expect(decodedHtml).toContain(copy.personalizeCta);
      expect(decodedHtml).toContain(copy.keepSavedCta);
      expect(decodedHtml).toContain('data-shared-personalize');
      expect(decodedHtml).toContain('data-shared-restore');
      if (locale !== 'en') {
        expect(copy.title).not.toBe(SHARED_PREVIEW_COPY.en.title);
        expect(copy.personalizeCta).not.toBe(
          SHARED_PREVIEW_COPY.en.personalizeCta,
        );
        expect(copy.keepSavedCta).not.toBe(SHARED_PREVIEW_COPY.en.keepSavedCta);
      }
    },
  );

  it('omits the restore button when no saved plan exists', () => {
    const html = renderToStaticMarkup(
      createElement(SharedPreviewBanner, {
        locale: 'en',
        hasSavedPlan: false,
        onPersonalize: () => {},
      }),
    );

    expect(html).toContain(SHARED_PREVIEW_COPY.en.title);
    expect(html).toContain(SHARED_PREVIEW_COPY.en.bodyNew);
    expect(html).toContain(SHARED_PREVIEW_COPY.en.personalizeCta);
    expect(html).not.toContain(SHARED_PREVIEW_COPY.en.keepSavedCta);
    expect(html).not.toContain('data-shared-restore');
  });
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
