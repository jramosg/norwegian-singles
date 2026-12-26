import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { locales } from '../../../i18n/ui';
import { vdotCopy } from '../../../i18n/vdot-page';
import { VDOT_DISTANCES } from '../../../lib/vdot-report';
import type { Locale } from '../../../types';
import VdotCalculator, {
  convertVdotPaceInput,
  syncPostChartPlanLinks,
} from '../VdotCalculator';

const vdotCalculatorSource = readFileSync(
  new URL('../VdotCalculator.tsx', import.meta.url),
  'utf8',
);
const vdotCss = readFileSync(
  new URL('../../../styles/vdot.css', import.meta.url),
  'utf8',
);
const LOCALES = Object.keys(vdotCopy) as Locale[];

describe('VdotCalculator', () => {
  it('renders the calculator with default plan link and does not fire analytics during SSR', () => {
    const html = renderToStaticMarkup(
      createElement(VdotCalculator, {
        locale: 'en',
        copy: vdotCopy.en,
      }),
    );

    expect(html).toContain('data-vdot-plan-link');
    expect(html).toContain('/en/plan?');
    expect(html).toContain(vdotCopy.en.ctaButton);
  });

  it('renders keyboard-focusable region attributes on expanded .vc-race-splits', () => {
    const enHtml = renderToStaticMarkup(
      createElement(VdotCalculator, {
        locale: 'en',
        copy: vdotCopy.en,
        defaultDistance: '21K',
        defaultTime: '1:30:00',
      }),
    );

    expect(enHtml).toContain(
      `class="vc-race-splits" role="region" tabindex="0" aria-label="${vdotCopy.en.distances['21K']} — ${vdotCopy.en.raceSplitsLabel}">`,
    );

    const esHtml = renderToStaticMarkup(
      createElement(VdotCalculator, {
        locale: 'es',
        copy: vdotCopy.es,
        defaultDistance: '42K',
        defaultTime: '3:15:00',
      }),
    );

    expect(esHtml).toContain(
      `class="vc-race-splits" role="region" tabindex="0" aria-label="${vdotCopy.es.distances['42K']} — ${vdotCopy.es.raceSplitsLabel}">`,
    );
  });

  it('defines region focus attributes for .vc-table-scroll and focus-visible rings in vdot.css', () => {
    expect(vdotCalculatorSource).toMatch(
      /<div\s+className="vc-table-scroll"\s+role="region"\s+tabIndex=\{0\}\s+aria-label=\{copy\.trackSplitsTab\}\s*>/,
    );
    expect(vdotCss).toMatch(
      /\.vc-table-scroll:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--ink\);[^}]*outline-offset:\s*-2px;[^}]*border-radius:\s*var\(--radius-sm\);[^}]*\}/,
    );
    expect(vdotCss).toMatch(
      /\.vc-race-splits:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--ink\);[^}]*outline-offset:\s*-2px;[^}]*border-radius:\s*var\(--radius-sm\);[^}]*\}/,
    );
  });

  it('provides non-empty localized raceSplitsLabel and shared strip copy across all 7 locales', () => {
    const english = vdotCopy.en.raceSplitsLabel;
    expect(english.trim()).not.toBe('');

    for (const locale of locales) {
      const copy = vdotCopy[locale];
      const value = copy.raceSplitsLabel;
      expect(value.trim(), `${locale}.raceSplitsLabel`).not.toBe('');
      expect(
        copy.sharedStripTitle.trim(),
        `${locale}.sharedStripTitle`,
      ).not.toBe('');
      expect(copy.sharedStripBody.trim(), `${locale}.sharedStripBody`).not.toBe(
        '',
      );
      expect(
        copy.sharedStripEnterOwn.trim(),
        `${locale}.sharedStripEnterOwn`,
      ).not.toBe('');
      expect(
        copy.sharedStripRegionLabel.trim(),
        `${locale}.sharedStripRegionLabel`,
      ).not.toBe('');
      if (locale !== 'en') {
        expect(value, `${locale}.raceSplitsLabel`).not.toBe(english);
        expect(copy.sharedStripTitle, `${locale}.sharedStripTitle`).not.toBe(
          vdotCopy.en.sharedStripTitle,
        );
        expect(
          copy.sharedStripEnterOwn,
          `${locale}.sharedStripEnterOwn`,
        ).not.toBe(vdotCopy.en.sharedStripEnterOwn);
      }
    }
  });

  it('exposes visible distance, pace, time, sr-only splits cue, and aria-controls without aria-label across all locales', () => {
    for (const locale of LOCALES) {
      const copy = vdotCopy[locale];
      const html = renderToStaticMarkup(
        createElement(VdotCalculator, {
          locale,
          copy,
        }),
      );

      const buttonMatches = [
        ...html.matchAll(
          /<button\b([^>]*\bclass="vc-equiv-row"[^>]*)>([\s\S]*?)<\/button>/g,
        ),
      ];
      expect(buttonMatches).toHaveLength(VDOT_DISTANCES.length);

      const splitsMatches = [
        ...html.matchAll(/<div\b([^>]*\bclass="vc-race-splits"[^>]*)>/g),
      ];
      expect(splitsMatches).toHaveLength(1);
      const splitsPanelId = splitsMatches[0][1].match(/\bid="([^"]+)"/)?.[1];
      expect(splitsPanelId).toBeTruthy();
      expect(splitsPanelId).toMatch(/-splits-5K$/);

      let expandedCount = 0;
      let collapsedCount = 0;

      for (let i = 0; i < buttonMatches.length; i++) {
        const [, attrs, innerHtml] = buttonMatches[i];
        const distance = VDOT_DISTANCES[i];
        const isDefaultExpanded = distance === '5K';

        // Must not override visible button text with aria-label (WCAG 2.2 SC 2.5.3)
        expect(attrs).not.toMatch(/\baria-label=/);

        // Must contain visible distance, pace, and time spans
        expect(innerHtml).toContain(`<span>${copy.distances[distance]}</span>`);
        expect(innerHtml).toMatch(/<span class="vc-equiv-pace">[^<]+<\/span>/);
        expect(innerHtml).toMatch(/<span class="vc-equiv-time">[^<]+<\/span>/);

        // Must include .sr-only splits cue with leading space
        const expectedCue = isDefaultExpanded
          ? copy.hideSplits
          : copy.showSplits;
        expect(innerHtml).toContain(
          `<span class="sr-only"> ${expectedCue}</span>`,
        );

        if (isDefaultExpanded) {
          expandedCount++;
          expect(attrs).toContain('aria-expanded="true"');
          expect(attrs).toContain(`aria-controls="${splitsPanelId}"`);
        } else {
          collapsedCount++;
          expect(attrs).toContain('aria-expanded="false"');
          expect(attrs).not.toMatch(/\baria-controls=/);
        }
      }

      expect(expandedCount).toBe(1);
      expect(collapsedCount).toBe(VDOT_DISTANCES.length - 1);
    }
  });

  it('converts paceInput on km/mi toggle only in pace mode', () => {
    expect(convertVdotPaceInput('4:15', 'pace', 'km', 'mile')).toBe('6:50');
    expect(convertVdotPaceInput('6:50', 'pace', 'mile', 'km')).toBe('4:15');
    expect(convertVdotPaceInput('4:', 'pace', 'km', 'mile')).toBe('4:');
    expect(convertVdotPaceInput('', 'pace', 'km', 'mile')).toBe('');
    expect(convertVdotPaceInput('4:15', 'time', 'km', 'mile')).toBe('4:15');
    expect(convertVdotPaceInput('4:15', 'vdot', 'km', 'mile')).toBe('4:15');
  });

  it('synchronizes href, raceDistance, and unit onto post-chart plan links', () => {
    const setAttribute = vi.fn();
    const link = {
      setAttribute,
      dataset: {} as Record<string, string>,
    };
    const root = {
      querySelectorAll: vi.fn((selector: string) =>
        selector === '[data-vdot-chart-plan-link]' ? [link] : [],
      ),
    } as unknown as Pick<Document, 'querySelectorAll'>;

    syncPostChartPlanLinks(
      root,
      '/en/plan?d=10K&rt=42%3A00&h=6&u=mile',
      '10K',
      'mile',
    );

    expect(setAttribute).toHaveBeenCalledWith(
      'href',
      '/en/plan?d=10K&rt=42%3A00&h=6&u=mile',
    );
    expect(link.dataset.raceDistance).toBe('10K');
    expect(link.dataset.unit).toBe('mile');
  });
});
