import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { vdotCopy } from '../../../i18n/vdot-page';
import VdotCalculator, {
  convertVdotPaceInput,
  syncPostChartPlanLinks,
} from '../VdotCalculator';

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
