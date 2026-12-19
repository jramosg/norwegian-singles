import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import TrueLabsCard from '../../components/react/TrueLabsCard';
import { dismissTrueLabs, shouldShowTrueLabs } from '../truelabs';

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    setItem: data.set.bind(data),
    getItem: data.get.bind(data),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('stays visible across visits until dismissed on either page', () => {
  expect(shouldShowTrueLabs()).toBe(true);
  expect(shouldShowTrueLabs()).toBe(true);
  dismissTrueLabs();
  expect(shouldShowTrueLabs()).toBe(false);
});

it('keeps the plan usable without storage', () => {
  vi.stubGlobal('localStorage', undefined);
  expect(shouldShowTrueLabs()).toBe(false);
  dismissTrueLabs();
});

for (const locale of ['en', 'es', 'fr', 'it', 'pt-BR', 'de', 'ko'] as const) {
  for (const placement of ['home', 'plan'] as const) {
    it(`renders distinct outbound links on ${placement} in ${locale}`, () => {
      const html = renderToStaticMarkup(
        createElement(TrueLabsCard, { locale, placement }),
      );
      const lang = locale === 'es' ? 'es' : 'en';
      expect(html.match(/data-monetization="truelabs"/g)).toHaveLength(2);
      expect(html).toContain(
        `data-item="truehrv" href="https://truelabs.jonramos.dev/${lang}/"`,
      );
      expect(html).toContain(
        `data-item="truealpha1" href="https://truelabs.jonramos.dev/alpha1/${lang}/"`,
      );
      expect(html.split(`data-placement="${placement}"`)).toHaveLength(3);
      expect(html.indexOf('data-item="truehrv"')).toBeLessThan(
        html.indexOf('<details'),
      );
      expect(html).toContain('DFA α1');
      expect(html).toContain('LT1');
      expect(html).toContain('NSM');
    });
  }
}
