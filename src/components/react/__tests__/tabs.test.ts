import { describe, expect, it } from 'vitest';
import { panelProps, tabProps, tabIndexForKey } from '../tabs';

describe('tab navigation', () => {
  it.each([
    ['ArrowRight', 2, 0],
    ['ArrowLeft', 0, 2],
    ['ArrowRight', 0, 1],
    ['ArrowLeft', 2, 1],
    ['Home', 1, 0],
    ['End', 1, 2],
    ['Tab', 1, null],
    ['ArrowDown', 0, null],
  ] as const)('handles %s from %i', (key, index, expected) => {
    expect(tabIndexForKey(key, index, 3)).toBe(expected);
  });

  it('keeps reciprocal IDs and a single tab stop when selection moves', () => {
    const names = ['week', 'paces', 'taper', 'marathon'];
    for (const active of names) {
      const tabs = names.map((name) => tabProps('plan', name, active));
      expect(tabs.filter((tab) => tab.tabIndex === 0)).toHaveLength(1);
      names.forEach((name, i) => {
        const tab = tabs[i];
        const panel = panelProps('plan', name, active);
        expect(tab['aria-controls']).toBe(panel.id);
        expect(panel['aria-labelledby']).toBe(tab.id);
        expect(panel.hidden).toBe(name !== active);
        expect(tab['aria-selected']).toBe(!panel.hidden);
        expect(tab.tabIndex).toBe(panel.hidden ? -1 : 0);
      });
    }
  });
});
