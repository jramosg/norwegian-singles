import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import TrueLabsCard from '../../components/react/TrueLabsCard';
import {
  TRUELABS_DISMISS_KEY,
  TRUELABS_DISMISS_TTL_MS,
  buildTrueLabsUrl,
  dismissTrueLabs,
  observeLinks,
  shouldShowTrueLabs,
  trueLabsCompanionCopy,
} from '../truelabs';

let storageData: Map<string, string>;

beforeEach(() => {
  storageData = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    setItem: (k: string, v: string) => storageData.set(k, v),
    getItem: (k: string) => storageData.get(k) ?? null,
    removeItem: (k: string) => storageData.delete(k),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('stays visible across visits until dismissed and expires after 30 days', () => {
  const start = 1_700_000_000_000;
  expect(shouldShowTrueLabs(start)).toBe(true);
  expect(dismissTrueLabs(start)).toBe(true);

  const stored = storageData.get(TRUELABS_DISMISS_KEY);
  expect(stored).toBe(String(start + TRUELABS_DISMISS_TTL_MS));

  // Hidden during the 30-day window
  expect(shouldShowTrueLabs(start + 1000)).toBe(false);
  expect(shouldShowTrueLabs(start + TRUELABS_DISMISS_TTL_MS - 1)).toBe(false);

  // Visible again once expired and stale key cleaned up
  expect(shouldShowTrueLabs(start + TRUELABS_DISMISS_TTL_MS)).toBe(true);
  expect(storageData.has(TRUELABS_DISMISS_KEY)).toBe(false);
});

it('treats legacy permanent "1" dismissal flags as expired', () => {
  storageData.set(TRUELABS_DISMISS_KEY, '1');
  expect(shouldShowTrueLabs(1_700_000_000_000)).toBe(true);
  expect(storageData.has(TRUELABS_DISMISS_KEY)).toBe(false);
});

it('fails open when storage is unavailable or throws', () => {
  vi.stubGlobal('localStorage', undefined);
  expect(shouldShowTrueLabs()).toBe(true);
  expect(dismissTrueLabs()).toBe(false);

  vi.stubGlobal('localStorage', {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
  });
  expect(shouldShowTrueLabs()).toBe(true);
  expect(dismissTrueLabs()).toBe(false);
});

const expectedLangBadge: Partial<Record<string, string>> = {
  it: 'In inglese',
  'pt-BR': 'Em inglês',
  fr: 'En anglais',
  de: 'Auf Englisch',
  ko: '영어',
};

it('builds referral URLs with UTM parameters and #nsm hash fragment', () => {
  const url = buildTrueLabsUrl({
    item: 'truehrv',
    locale: 'pt-BR',
    placement: 'footer',
  });
  const parsed = new URL(url);
  expect(parsed.origin).toBe('https://truelabs.jonramos.dev');
  expect(parsed.pathname).toBe('/en/');
  expect(parsed.searchParams.get('utm_source')).toBe('norwegian-singles');
  expect(parsed.searchParams.get('utm_medium')).toBe('referral');
  expect(parsed.searchParams.get('utm_campaign')).toBe('truelabs');
  expect(parsed.searchParams.get('utm_content')).toBe('footer.truehrv.pt-BR');
  expect(parsed.hash).toBe('#nsm=footer.truehrv.pt-BR');

  const esAlpha = buildTrueLabsUrl({
    item: 'truealpha1',
    locale: 'es',
    placement: 'recs-race-page',
  });
  const parsedEs = new URL(esAlpha);
  expect(parsedEs.pathname).toBe('/alpha1/es/');
  expect(parsedEs.searchParams.get('utm_content')).toBe(
    'recs-race-page.truealpha1.es',
  );
  expect(parsedEs.hash).toBe('#nsm=recs-race-page.truealpha1.es');
});

for (const locale of ['en', 'es', 'fr', 'it', 'pt-BR', 'de', 'ko'] as const) {
  it(`provides localized companion copy for ${locale}`, () => {
    const c = trueLabsCompanionCopy[locale];
    expect(c.recsLabel.trim()).not.toBe('');
    expect(c.footerLabel.trim()).not.toBe('');
    expect(c.recovery.trim()).not.toBe('');
    expect(c.easy.trim()).not.toBe('');
    expect(c.langNote).toBe(expectedLangBadge[locale]);
  });

  for (const placement of ['home', 'plan'] as const) {
    it(`renders distinct outbound links with UTM and #nsm on ${placement} in ${locale}`, () => {
      const html = renderToStaticMarkup(
        createElement(TrueLabsCard, { locale, placement }),
      );
      const lang = locale === 'es' ? 'es' : 'en';
      const expectedHrv = buildTrueLabsUrl({
        item: 'truehrv',
        locale,
        placement,
      }).replace(/&/g, '&amp;');
      const expectedAlpha = buildTrueLabsUrl({
        item: 'truealpha1',
        locale,
        placement,
      }).replace(/&/g, '&amp;');

      expect(html).not.toMatch(/<aside\b[^>]*\bhidden\b/);
      expect(html).not.toContain('data-preview="1"');
      expect(html).not.toContain('data-monetization-block');
      expect(html.match(/data-monetization="truelabs"/g)).toHaveLength(2);
      expect(html.match(new RegExp(`hrefLang="${lang}"`, 'g'))).toHaveLength(2);
      expect(html).toContain(`data-item="truehrv" href="${expectedHrv}"`);
      expect(html).toContain(`data-item="truealpha1" href="${expectedAlpha}"`);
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

it('counts each visible link once with sanitized path and sendBeacon', () => {
  const sendBeacon = vi.fn(() => true);
  const fetchMock = vi.fn();
  const link = { dataset: { placement: 'plan', item: 'truehrv' } };
  const doc = {
    hidden: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('window', { location: { pathname: '/es/plan/?rt=20:00#top' } });
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', { sendBeacon });
  vi.stubGlobal('fetch', fetchMock);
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
    '/events/outbound?type=truelabs_view&placement=plan&item=truehrv&locale=es&path=%2Fes%2Fplan%2F',
  );
  expect(fetchMock).not.toHaveBeenCalled();
  clean?.();
});

it('falls back to fetch with keepalive when sendBeacon fails or is absent', () => {
  const sendBeacon = vi.fn(() => false);
  const fetchMock = vi.fn(() => Promise.resolve(new Response(null)));
  const link = { dataset: { placement: 'home', item: 'truealpha1' } };
  const doc = {
    hidden: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('window', { location: { pathname: '/en/' } });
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
  notify([{ target: link, intersectionRatio: 0.75 }]);
  const expectedUrl =
    '/events/outbound?type=truelabs_view&placement=home&item=truealpha1&locale=en&path=%2Fen%2F';
  expect(sendBeacon).toHaveBeenCalledExactlyOnceWith(expectedUrl);
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(expectedUrl, {
    method: 'POST',
    keepalive: true,
    credentials: 'omit',
  });
  clean?.();
});

const layoutSource = readFileSync(
  new URL('../../layouts/Layout.astro', import.meta.url),
  'utf8',
);
const prePaintScriptMatch = layoutSource.match(
  /<script is:inline>\s*\/\/ Hide dismissed TrueLabs card[\s\S]*?<\/script>/,
);
if (!prePaintScriptMatch) {
  throw new Error(
    'Pre-paint TrueLabs dismissal script missing from Layout.astro',
  );
}
const prePaintScript = prePaintScriptMatch[0]
  .replace(/^<script is:inline>/, '')
  .replace(/<\/script>$/, '');

function runPrePaintScript({
  stored = null,
  blocked = false,
  now = 1_700_000_000_000,
}: {
  stored?: string | null;
  blocked?: boolean;
  now?: number;
}) {
  const dataset: Record<string, string | undefined> = {};
  runInNewContext(prePaintScript, {
    Date: { now: () => now },
    document: { documentElement: { dataset } },
    localStorage: {
      getItem() {
        if (blocked) throw new Error('Storage blocked');
        return stored;
      },
    },
  });
  return dataset.truelabsDismissed;
}

it('Layout.astro pre-paint script hides only for unexpired timestamps and fails open', () => {
  const now = 1_700_000_000_000;
  expect(
    runPrePaintScript({ stored: String(now + TRUELABS_DISMISS_TTL_MS), now }),
  ).toBe('1');
  expect(runPrePaintScript({ stored: String(now - 1), now })).toBeUndefined();
  expect(runPrePaintScript({ stored: '1', now })).toBeUndefined();
  expect(runPrePaintScript({ stored: null, now })).toBeUndefined();
  expect(runPrePaintScript({ blocked: true, now })).toBeUndefined();
});
