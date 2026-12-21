import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import TrueLabsCard from '../../components/react/TrueLabsCard';
import { dismissTrueLabs, observeLinks, shouldShowTrueLabs } from '../truelabs';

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

const expectedLangBadge: Partial<Record<string, string>> = {
  it: 'In inglese',
  'pt-BR': 'Em inglês',
  fr: 'En anglais',
  de: 'Auf Englisch',
  ko: '영어',
};

for (const locale of ['en', 'es', 'fr', 'it', 'pt-BR', 'de', 'ko'] as const) {
  for (const placement of ['home', 'plan'] as const) {
    it(`renders distinct outbound links on ${placement} in ${locale}`, () => {
      const html = renderToStaticMarkup(
        createElement(TrueLabsCard, { locale, placement }),
      );
      const lang = locale === 'es' ? 'es' : 'en';
      expect(html).not.toMatch(/<aside\b[^>]*\bhidden\b/);
      expect(html).not.toContain('data-preview="1"');
      expect(html).not.toContain('data-monetization-block');
      expect(html.match(/data-monetization="truelabs"/g)).toHaveLength(2);
      expect(html.match(new RegExp(`hrefLang="${lang}"`, 'g'))).toHaveLength(2);
      expect(html).toContain(
        `data-item="truehrv" href="https://truelabs.jonramos.dev/${lang}/#nsm=${placement}.truehrv.${locale}"`,
      );
      expect(html).toContain(
        `data-item="truealpha1" href="https://truelabs.jonramos.dev/alpha1/${lang}/#nsm=${placement}.truealpha1.${locale}"`,
      );
      expect(html.split(`data-placement="${placement}"`)).toHaveLength(3);
      expect(html.indexOf('data-item="truehrv"')).toBeLessThan(
        html.indexOf('<details'),
      );
      expect(html).toContain('DFA α1');
      expect(html).toContain('LT1');
      expect(html).toContain('NSM');

      const badge = expectedLangBadge[locale];
      if (badge) {
        expect(html.match(/class="true-labs-lang"/g)).toHaveLength(2);
        expect(
          html.split(`<span class="true-labs-lang">${badge}</span>`),
        ).toHaveLength(3);
      } else {
        expect(html).not.toContain('true-labs-lang');
      }
    });
  }
}

it('marks preview cards with data-preview="1" to override pre-paint hiding', () => {
  const html = renderToStaticMarkup(
    createElement(TrueLabsCard, {
      locale: 'en',
      placement: 'plan',
      preview: true,
    }),
  );
  expect(html).not.toMatch(/<aside\b[^>]*\bhidden\b/);
  expect(html).toContain('data-preview="1"');
  expect(html).not.toContain('data-monetization-block');
});

it('counts each visible link once without the plan or visitor details', () => {
  const sendBeacon = vi.fn();
  const link = { dataset: { placement: 'plan', item: 'truehrv' } };
  const doc = {
    hidden: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', { sendBeacon });
  let notify: (entries: unknown[]) => void;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof notify) {
        notify = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const clean = observeLinks(
    { querySelectorAll: () => [link] } as unknown as HTMLElement,
    'es',
  );
  const view = (intersectionRatio: number) =>
    notify([{ target: link, intersectionRatio }]);
  view(0.4);
  doc.hidden = true;
  view(1);
  expect(sendBeacon).not.toHaveBeenCalled();
  doc.hidden = false;
  view(0.5);
  view(1);
  expect(sendBeacon).toHaveBeenCalledExactlyOnceWith(
    '/events/outbound?type=truelabs_view&placement=plan&item=truehrv&locale=es',
  );
  clean?.();
});
