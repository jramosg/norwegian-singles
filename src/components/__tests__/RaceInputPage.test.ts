import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';
import { describe, expect, it } from 'vitest';
import { locales, useTranslations } from '../../i18n/ui';
import { resolvePlanUrl } from '../../lib/newsletter';
import {
  createRaceSeoStructuredData,
  getRacePage,
  getRacePages,
} from '../../lib/race-seo-pages';

const racePageSource = readFileSync(
  new URL('../RaceInputPage.astro', import.meta.url),
  'utf8',
);

const scriptMatch = racePageSource.match(/<script\b[^>]*>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  throw new Error('RaceInputPage.astro script block is missing.');
}

const compiledScript = transformSync(scriptMatch[1], {
  loader: 'ts',
  format: 'cjs',
  target: 'es2022',
}).code;

type Listener = (event?: Record<string, unknown>) => void;

function createMockRadio(checked: boolean) {
  const listeners = new Map<string, Listener[]>();
  return {
    checked,
    addEventListener(type: string, listener: Listener) {
      const list = listeners.get(type) ?? [];
      list.push(listener);
      listeners.set(type, list);
    },
    dispatch(type: string) {
      for (const listener of listeners.get(type) ?? []) {
        listener({});
      }
    },
  };
}

function setupRaceUnitScript(initialMiChecked = false) {
  const kmInput = createMockRadio(!initialMiChecked);
  const miInput = createMockRadio(initialMiChecked);
  const planUrlKm = '/en/plan?t5=20:00&h=6&u=km';
  const planUrlMi = '/en/plan?t5=20:00&h=6&u=mile';
  let currentHref = planUrlKm;

  const planLink = {
    dataset: {
      planUrlKm,
      planUrlMile: planUrlMi,
    },
    get href() {
      return currentHref;
    },
    getAttribute(name: string) {
      return name === 'href' ? currentHref : null;
    },
    setAttribute(name: string, value: string) {
      if (name === 'href') currentHref = value;
    },
  };

  const documentElement = {
    dataset: {} as Record<string, string>,
  };

  const dispatchedEvents: Array<{ type: string; detail: unknown }> = [];
  const windowListeners = new Map<string, Listener[]>();

  class MockCustomEvent {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init?.detail;
    }
  }

  const mockWindow = {
    addEventListener(type: string, listener: Listener) {
      const list = windowListeners.get(type) ?? [];
      list.push(listener);
      windowListeners.set(type, list);
    },
    dispatchEvent(event: MockCustomEvent) {
      dispatchedEvents.push({ type: event.type, detail: event.detail });
      return true;
    },
    trigger(type: string) {
      for (const listener of windowListeners.get(type) ?? []) {
        listener({});
      }
    },
  };

  const mockDocument = {
    documentElement,
    querySelectorAll(selector: string) {
      return selector === 'input[name="race-unit"]' ? [kmInput, miInput] : [];
    },
    querySelector(selector: string) {
      if (selector === '#race-unit-mi') return miInput;
      if (selector === '[data-race-plan-link]') return planLink;
      return null;
    },
  };

  runInNewContext(compiledScript, {
    document: mockDocument,
    window: mockWindow,
    CustomEvent: MockCustomEvent,
    exports: {},
  });

  return {
    kmInput,
    miInput,
    planLink,
    planUrlKm,
    planUrlMi,
    documentElement,
    dispatchedEvents,
    mockDocument,
    mockWindow,
  };
}

describe('RaceInputPage unit toggle & Guides breadcrumb', () => {
  it('precomputes both /km and /mi paces and dual intro spans across all 37 entries and 7 locales', () => {
    for (const locale of locales) {
      const pages = getRacePages(locale);
      expect(pages).toHaveLength(37);
      for (const page of pages) {
        expect(page.paceCard.rep3min).toMatch(/^\d+:\d{2}\/km$/);
        expect(page.paceCard.rep6min).toMatch(/^\d+:\d{2}\/km$/);
        expect(page.paceCard.rep10min).toMatch(/^\d+:\d{2}\/km$/);
        expect(page.paceCard.easy).toMatch(/^\d+:\d{2}\/km$/);

        expect(page.paceCard.rep3minMi).toMatch(/^\d+:\d{2}\/mi$/);
        expect(page.paceCard.rep6minMi).toMatch(/^\d+:\d{2}\/mi$/);
        expect(page.paceCard.rep10minMi).toMatch(/^\d+:\d{2}\/mi$/);
        expect(page.paceCard.easyMi).toMatch(/^\d+:\d{2}\/mi$/);

        expect(page.intro).toContain(
          `<span class="u-km">${page.paceCard.rep3min}</span><span class="u-mi">${page.paceCard.rep3minMi}</span>`,
        );
        expect(page.intro).toContain(
          `<span class="u-km">${page.paceCard.easy}</span><span class="u-mi">${page.paceCard.easyMi}</span>`,
        );
        // SEO description stays clean metric plain text
        expect(page.description).toContain('/km');
        expect(page.description).not.toContain('<span');
      }
    }

    const en5k20 = getRacePage('en', '5k-20-00-training-paces');
    expect(en5k20?.paceCard).toMatchObject({
      rep3min: '4:14/km',
      rep6min: '4:20/km',
      rep10min: '4:29/km',
      easy: '5:43/km',
      rep3minMi: '6:49/mi',
      rep6minMi: '6:58/mi',
      rep10minMi: '7:13/mi',
      easyMi: '9:12/mi',
    });
  });

  it('emits a 3-item BreadcrumbList JSON-LD with Home, Guides, and race page for every locale', () => {
    for (const locale of locales) {
      const page = getRacePages(locale)[0];
      const t = useTranslations(locale);
      const structuredData = createRaceSeoStructuredData(locale, page);
      const breadcrumb = structuredData[0] as {
        '@type': string;
        itemListElement: Array<{
          '@type': string;
          position: number;
          name: string;
          item: string;
        }>;
      };

      expect(breadcrumb['@type']).toBe('BreadcrumbList');
      expect(breadcrumb.itemListElement).toHaveLength(3);
      expect(breadcrumb.itemListElement[0]).toMatchObject({
        position: 1,
        item: `https://norwegian-singles.app/${locale}/`,
      });
      expect(breadcrumb.itemListElement[1]).toMatchObject({
        position: 2,
        name: t('nav.guides'),
        item: `https://norwegian-singles.app/${locale}/guides/`,
      });
      expect(breadcrumb.itemListElement[2]).toMatchObject({
        position: 3,
        name: page.h1,
        item: `https://norwegian-singles.app/${locale}/${page.slug}`,
      });
    }
  });

  it('renders Guides breadcrumb, km/mi radio toggle, RetestSignup selector, TrainingForm client:idle, and SupportCard', () => {
    const breadcrumbIdx = racePageSource.indexOf('class="race-breadcrumb"');
    const h1Idx = racePageSource.indexOf('<h1>{page.h1}</h1>');
    expect(breadcrumbIdx).toBeGreaterThan(-1);
    expect(h1Idx).toBeGreaterThan(breadcrumbIdx);

    expect(racePageSource).toContain('href={`/${locale}/guides/`}');
    expect(racePageSource).toContain("t('nav.guides')");
    expect(racePageSource).toContain('class="race-unit-switch"');
    expect(racePageSource).toContain('id="race-unit-km"');
    expect(racePageSource).toContain('id="race-unit-mi"');
    expect(racePageSource).toContain(
      '.race-page:has(#race-unit-mi:checked) :global(.u-km)',
    );
    expect(racePageSource).toContain('data-race-plan-link');
    expect(racePageSource).toContain('planUrlSelector="[data-race-plan-link]"');
    expect(racePageSource).toContain(
      '<SupportCard locale={locale} placement="race-page" />',
    );
    expect(racePageSource).toContain('client:idle');
  });

  it('syncs primary plan CTA, RetestSignup plan URL, and ns:unit-change event on unit toggle', () => {
    const {
      kmInput,
      miInput,
      planLink,
      planUrlKm,
      planUrlMi,
      documentElement,
      dispatchedEvents,
      mockDocument,
    } = setupRaceUnitScript(false);

    // Default state: metric km
    expect(planLink.getAttribute('href')).toBe(planUrlKm);
    expect(dispatchedEvents).toHaveLength(0);

    // Switch to mi
    kmInput.checked = false;
    miInput.checked = true;
    miInput.dispatch('change');

    expect(planLink.getAttribute('href')).toBe(planUrlMi);
    expect(documentElement.dataset.raceUnit).toBe('mile');
    expect(dispatchedEvents).toEqual([
      { type: 'ns:unit-change', detail: { unit: 'mile' } },
    ]);

    // RetestSignup resolves the live u=mile URL via [data-race-plan-link]
    const resolvedMi = resolvePlanUrl({
      planUrlSelector: '[data-race-plan-link]',
      planUrl: planUrlKm,
      fallbackUrl: 'https://norwegian-singles.app/en/5k-20-00-training-paces/',
      origin: 'https://norwegian-singles.app',
      querySelector: (selector) =>
        mockDocument.querySelector(selector) as {
          href?: string;
          getAttribute?: (name: string) => string | null;
        } | null,
    });
    expect(resolvedMi).toBe(`https://norwegian-singles.app${planUrlMi}`);

    // Switch back to km
    miInput.checked = false;
    kmInput.checked = true;
    kmInput.dispatch('change');

    expect(planLink.getAttribute('href')).toBe(planUrlKm);
    expect(documentElement.dataset.raceUnit).toBe('km');
    expect(dispatchedEvents[1]).toEqual({
      type: 'ns:unit-change',
      detail: { unit: 'km' },
    });
  });
});
