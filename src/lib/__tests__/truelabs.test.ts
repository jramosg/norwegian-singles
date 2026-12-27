import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import TrueLabsCard from '../../components/react/TrueLabsCard';
import { getTrueLabsCopy } from '../../i18n/island-copy';
import { MONETIZATION_IMPRESSION_THRESHOLDS } from '../analytics';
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
        createElement(TrueLabsCard, {
          locale,
          copy: getTrueLabsCopy(locale),
          placement,
        }),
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
      copy: getTrueLabsCopy('en'),
      placement: 'plan',
      preview: true,
    }),
  );
  expect(html).not.toMatch(/<aside\b[^>]*\bhidden\b/);
  expect(html).toContain('data-preview="1"');
  expect(html).not.toContain('data-monetization-block');
});

it('counts each visible link once on /events/funnel with path and without plan or visitor query params', () => {
  const sendBeacon = vi.fn(() => true);
  const link = { dataset: { placement: 'plan', item: 'truehrv' } };
  const doc = {
    hidden: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('window', {
    location: { pathname: '/es/plan/?t5=20:00#top' },
    innerWidth: 1280,
    innerHeight: 800,
  });
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', { sendBeacon });
  let notify: (entries: unknown[]) => void;
  let observerOptions: IntersectionObserverInit | undefined;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof notify, options?: IntersectionObserverInit) {
        notify = callback;
        observerOptions = options;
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
  expect(observerOptions).toEqual({
    threshold: MONETIZATION_IMPRESSION_THRESHOLDS,
  });
  const view = (intersectionRatio: number, isIntersecting = true) =>
    notify([
      {
        target: link,
        isIntersecting,
        intersectionRatio,
        boundingClientRect: { width: 320, height: 120 },
        intersectionRect: { width: 320, height: 120 * intersectionRatio },
        rootBounds: { width: 1280, height: 800 },
      },
    ]);
  view(0.4);
  doc.hidden = true;
  view(1);
  expect(sendBeacon).not.toHaveBeenCalled();
  doc.hidden = false;
  view(0.5);
  view(1);
  expect(sendBeacon).toHaveBeenCalledExactlyOnceWith(
    '/events/funnel?event=monetization_impression&locale=es&path=%2Fes%2Fplan%2F&detail=block%3Dtruelabs%2Cplacement%3Dplan%2Citem%3Dtruehrv',
  );
  clean?.();
});

it('uses tall-block viewport visibility fallback and falls back to fetch when sendBeacon returns false', () => {
  const sendBeacon = vi.fn(() => false);
  const fetchMock = vi.fn(() => Promise.resolve(new Response(null)));
  const link = { dataset: { placement: 'home', item: 'truealpha1' } };
  const doc = {
    hidden: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('window', {
    location: { pathname: '/en/' },
    innerWidth: 375,
    innerHeight: 667,
  });
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', { sendBeacon });
  vi.stubGlobal('fetch', fetchMock);
  let notify!: (entries: unknown[]) => void;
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
    'en',
  );

  // Tall mobile element: 100px visible is below 50% of 667px viewport -> skip
  notify([
    {
      target: link,
      isIntersecting: true,
      intersectionRatio: 0.05,
      boundingClientRect: { width: 343, height: 2000 },
      intersectionRect: { width: 343, height: 100 },
      rootBounds: { width: 375, height: 667 },
    },
  ]);
  expect(sendBeacon).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();

  // Tall mobile element: 360px visible (>= 50% of 667px viewport) -> fires via fallback fetch
  notify([
    {
      target: link,
      isIntersecting: true,
      intersectionRatio: 0.18,
      boundingClientRect: { width: 343, height: 2000 },
      intersectionRect: { width: 343, height: 360 },
      rootBounds: { width: 375, height: 667 },
    },
  ]);

  const expectedUrl =
    '/events/funnel?event=monetization_impression&locale=en&path=%2Fen%2F&detail=block%3Dtruelabs%2Cplacement%3Dhome%2Citem%3Dtruealpha1';
  expect(sendBeacon).toHaveBeenCalledExactlyOnceWith(expectedUrl);
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(expectedUrl, {
    method: 'POST',
    keepalive: true,
    credentials: 'omit',
  });
  clean?.();
});
