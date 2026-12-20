import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import {
  defaultLocale,
  formatWeeklyPlanLabel,
  getLocaleFromPath,
  getTranslations,
  languageLabels,
  locales,
  t,
  ui,
} from '../ui';
import { appUi, appUiEn } from '../app-ui';
import {
  MARATHON_BUILD_KEYS,
  localizeMarathonBuildText,
  marathonBuildCopy,
} from '../marathon-build';
import { MARATHON_BUILD } from '../../lib/marathon-build';
import { getAlternateSeoPath, getSeoPages } from '../../lib/seo-pages';
import { getRacePages } from '../../lib/race-seo-pages';
import type { Locale } from '../../types';

const nonEnglishLocales = locales.filter(
  (locale): locale is Exclude<Locale, 'en'> => locale !== 'en',
);
const addedLocales = ['it', 'pt-BR'] as const;

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

describe.each(nonEnglishLocales)(
  '%s UI and marathon build coverage',
  (locale) => {
    it('provides every UI key with non-empty strings and preserves interpolation placeholders', () => {
      const translations = getTranslations(locale);
      expect(Object.keys(translations).sort()).toEqual(
        Object.keys(ui.en).sort(),
      );
      for (const [key, english] of Object.entries(ui.en)) {
        const localized = translations[key as keyof typeof ui.en];
        expect(localized.trim(), key).not.toBe('');
        expect(placeholders(localized), key).toEqual(placeholders(english));
      }
    });

    it('provides every appUi key with non-empty strings and matching placeholders', () => {
      const localizedAppUi = appUi[locale];
      expect(Object.keys(localizedAppUi).sort()).toEqual(
        Object.keys(appUiEn).sort(),
      );
      for (const [key, english] of Object.entries(appUiEn)) {
        const localized = localizedAppUi[key as keyof typeof appUiEn];
        expect(localized.trim(), key).not.toBe('');
        expect(placeholders(localized), key).toEqual(placeholders(english));
      }
    });

    it('provides complete, non-empty marathon build translations for every week label, race, and pace note', () => {
      const copy = marathonBuildCopy[locale];
      expect(Object.keys(copy).sort()).toEqual([...MARATHON_BUILD_KEYS].sort());
      for (const key of MARATHON_BUILD_KEYS) {
        expect(copy[key].trim(), key).not.toBe('');
        expect(localizeMarathonBuildText(key, locale)).toBe(copy[key]);
      }

      const planTexts = new Set<string>();
      for (const week of MARATHON_BUILD) {
        planTexts.add(week.label);
        for (const day of week.days) {
          if (day.kind === 'race') planTexts.add(day.raceName);
          if (day.kind === 'marathon_specific' && day.paceNote) {
            planTexts.add(day.paceNote);
          }
        }
      }
      for (const text of planTexts) {
        expect(copy[text as keyof typeof copy]?.trim(), text).toBeTruthy();
      }
    });
  },
);

describe.each(addedLocales)('%s SEO page coverage', (locale) => {
  it('maps every guide and race page to and from all supported languages', () => {
    const localizedPages = [...getSeoPages(locale), ...getRacePages(locale)];
    expect(localizedPages).toHaveLength(
      getSeoPages('en').length + getRacePages('en').length,
    );
    expect(new Set(localizedPages.map((page) => page.slug)).size).toBe(
      localizedPages.length,
    );
    for (const page of localizedPages) {
      const path = `/${locale}/${page.slug}/`;
      expect(getLocaleFromPath(path)).toBe(locale);
      for (const target of locales) {
        const alternate = getAlternateSeoPath(path, locale, target);
        expect(alternate, path).toBeDefined();
        expect(getAlternateSeoPath(alternate!, target, locale)).toBe(path);
      }
    }
  });

  it('keeps computed paces identical to the original race pages', () => {
    const english = getRacePages('en');
    for (const [index, page] of getRacePages(locale).entries()) {
      const { raceLabel, ...paces } = page.paceCard;
      const { raceLabel: englishLabel, ...englishPaces } =
        english[index].paceCard;
      expect(paces).toEqual(englishPaces);
      expect(raceLabel).not.toBe(englishLabel);
    }
  });
});

it('uses regional Portuguese metadata and localized decimal separators', () => {
  expect(languageLabels['pt-BR'].hreflang).toBe('pt-BR');
  expect(languageLabels['pt-BR'].og).toBe('pt_BR');
  expect(formatWeeklyPlanLabel('6.5 h/week', 'it')).toBe('6,5 h/settimana');
  expect(formatWeeklyPlanLabel('6.5 h/week', 'pt-BR')).toBe('6,5 h/semana');
});

it('provides localized marathon.print labels for all seven locales', () => {
  const expected: Record<(typeof locales)[number], string> = {
    en: 'Print',
    es: 'Imprimir',
    de: 'Drucken',
    fr: 'Imprimer',
    it: 'Stampa',
    'pt-BR': 'Imprimir',
    ko: '인쇄',
  };

  for (const locale of locales) {
    const label = t(locale, 'marathon.print');
    expect(label.trim(), locale).not.toBe('');
    expect(label, locale).toBe(expected[locale]);
  }
});

const rootSource = readFileSync(
  new URL('../../pages/index.astro', import.meta.url),
  'utf8',
);
const rootScript = rootSource.match(/<script\b[^>]*>([\s\S]*?)<\/script>/)?.[1];
if (!rootScript)
  throw new Error('The static homepage redirect script is missing.');

function visitRoot({
  saved = null,
  languages = [],
  language = '',
  blocked = false,
  search = '',
  hash = '',
}: {
  saved?: string | null;
  languages?: string[];
  language?: string;
  blocked?: boolean;
  search?: string;
  hash?: string;
} = {}) {
  const replace = vi.fn();
  runInNewContext(rootScript!, {
    supportedLocales: locales,
    fallbackLocale: defaultLocale,
    localStorage: {
      getItem() {
        if (blocked) throw new Error('Storage disabled');
        return saved;
      },
    },
    navigator: { languages, language },
    window: { location: { replace, search, hash } },
  });
  return replace;
}

describe('static homepage language selection', () => {
  it('prefers the saved choice over browser settings', () => {
    expect(
      visitRoot({ saved: 'it', languages: ['pt-BR'] }),
    ).toHaveBeenCalledWith('/it/');
  });

  it('matches browser languages in priority order, including regions', () => {
    expect(
      visitRoot({ languages: ['nl-NL', 'it-IT', 'pt-BR'] }),
    ).toHaveBeenCalledWith('/it/');
    expect(visitRoot({ languages: ['pt-br'] })).toHaveBeenCalledWith('/pt-BR/');
    expect(visitRoot({ languages: ['pt-PT'] })).toHaveBeenCalledWith('/pt-BR/');
  });

  it('ignores unsupported saved languages and handles blocked storage', () => {
    expect(
      visitRoot({ saved: 'xx', languages: ['pt-BR'] }),
    ).toHaveBeenCalledWith('/pt-BR/');
    expect(
      visitRoot({ blocked: true, languages: ['de-DE'] }),
    ).toHaveBeenCalledWith('/de/');
  });

  it('supports older browsers and falls back to English', () => {
    expect(visitRoot({ language: 'es-ES' })).toHaveBeenCalledWith('/es/');
    expect(visitRoot({ languages: ['nl-NL'] })).toHaveBeenCalledWith('/en/');
    expect(visitRoot()).toHaveBeenCalledWith('/en/');
  });

  it('preserves query strings and fragments', () => {
    expect(
      visitRoot({
        saved: 'pt-BR',
        search: '?utm_source=test',
        hash: '#calculator',
      }),
    ).toHaveBeenCalledWith('/pt-BR/?utm_source=test#calculator');
  });
});
