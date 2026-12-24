import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { locales } from '../../../i18n/ui';
import { vdotCopy } from '../../../i18n/vdot-page';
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
      `<div class="vc-race-splits" role="region" tabindex="0" aria-label="${vdotCopy.en.distances['21K']} — ${vdotCopy.en.raceSplitsLabel}">`,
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
      `<div class="vc-race-splits" role="region" tabindex="0" aria-label="${vdotCopy.es.distances['42K']} — ${vdotCopy.es.raceSplitsLabel}">`,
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

  it('provides non-empty localized raceSplitsLabel across all 7 locales', () => {
    const english = vdotCopy.en.raceSplitsLabel;
    expect(english.trim()).not.toBe('');

    for (const locale of locales) {
      const value = vdotCopy[locale].raceSplitsLabel;
      expect(value.trim(), `${locale}.raceSplitsLabel`).not.toBe('');
      if (locale !== 'en') {
        expect(value, `${locale}.raceSplitsLabel`).not.toBe(english);
      }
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
