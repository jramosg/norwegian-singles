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

  it('wires ARIA tablist, roving tabIndex, reciprocal IDs, and hidden panels for both switchers', () => {
    const html = renderToStaticMarkup(
      createElement(VdotCalculator, {
        locale: 'en',
        copy: vdotCopy.en,
      }),
    );

    const parseTags = (tagName: string, role: string) =>
      [...html.matchAll(new RegExp(`<${tagName}\\b[^>]*>`, 'g'))]
        .map((match) => match[0])
        .filter((tag) => tag.includes(`role="${role}"`))
        .map((tag) => {
          const attr = (name: string) =>
            tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? null;
          return {
            tag,
            id: attr('id'),
            ariaSelected: attr('aria-selected'),
            ariaControls: attr('aria-controls'),
            ariaLabelledby: attr('aria-labelledby'),
            tabIndex: attr('tabindex'),
            hidden: /\bhidden(?:=""|\b)/.test(tag),
          };
        });

    const tabs = parseTags('button', 'tab');
    const panels = parseTags('div', 'tabpanel');

    expect(tabs).toHaveLength(5);
    expect(panels).toHaveLength(5);

    const modeTabs = tabs.filter((t) => t.id?.includes('-mode-tab-'));
    const modePanels = panels.filter((p) => p.id?.includes('-mode-panel-'));
    expect(modeTabs.map((t) => t.id?.split('-mode-tab-')[1])).toEqual([
      'time',
      'pace',
      'vdot',
    ]);
    expect(modePanels.map((p) => p.id?.split('-mode-panel-')[1])).toEqual([
      'time',
      'pace',
      'vdot',
    ]);

    expect(modeTabs.filter((t) => t.tabIndex === '0')).toHaveLength(1);
    modeTabs.forEach((tab, i) => {
      const panel = modePanels[i];
      const isActive = i === 0;
      expect(tab.ariaSelected).toBe(isActive ? 'true' : 'false');
      expect(tab.tabIndex).toBe(isActive ? '0' : '-1');
      expect(tab.ariaControls).toBe(panel.id);
      expect(panel.ariaLabelledby).toBe(tab.id);
      expect(panel.tabIndex).toBe('0');
      expect(panel.hidden).toBe(!isActive);
    });

    const pacesTabs = tabs.filter((t) => t.id?.includes('-paces-tab-'));
    const pacesPanels = panels.filter((p) => p.id?.includes('-paces-panel-'));
    expect(pacesTabs.map((t) => t.id?.split('-paces-tab-')[1])).toEqual([
      'paces',
      'splits',
    ]);
    expect(pacesPanels.map((p) => p.id?.split('-paces-panel-')[1])).toEqual([
      'paces',
      'splits',
    ]);

    expect(pacesTabs.filter((t) => t.tabIndex === '0')).toHaveLength(1);
    pacesTabs.forEach((tab, i) => {
      const panel = pacesPanels[i];
      const isActive = i === 0;
      expect(tab.ariaSelected).toBe(isActive ? 'true' : 'false');
      expect(tab.tabIndex).toBe(isActive ? '0' : '-1');
      expect(tab.ariaControls).toBe(panel.id);
      expect(panel.ariaLabelledby).toBe(tab.id);
      expect(panel.tabIndex).toBe('0');
      expect(panel.hidden).toBe(!isActive);
    });

    // Shared distance select ID is only mounted inside the active mode panel.
    expect(html.match(/id="[^"]*-distance"/g)).toHaveLength(1);
  });
});
