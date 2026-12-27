import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import {
  defaultLocale,
  formatWeeklyPlanLabel,
  getLocaleFromPath,
  getPathInLocale,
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
import {
  getAlternateSeoPath,
  getSeoPageByEnglishSlug,
  getSeoPages,
} from '../../lib/seo-pages';
import { getRacePages } from '../../lib/race-seo-pages';
import type { Locale } from '../../types';
import { vdotCopy } from '../vdot-page';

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
  expect(formatWeeklyPlanLabel('6.5 h/week', 'ko')).toBe('6.5 시간/주');
});

describe('weekly volume summary localization across all 7 locales', () => {
  const summaryKeys = [
    'plan.summaryRegion',
    'plan.summaryWeeklyTime',
    'plan.summaryMinutes',
    'plan.summaryEstDistance',
    'plan.summaryAtTargetPaces',
    'plan.summarySubTQuality',
    'plan.summarySubTSub',
    'plan.summaryBarAria',
    'plan.summarySubTShare',
    'plan.summaryEasyShare',
  ] as const;

  it.each(locales)(
    'provides non-empty summary translations and matching placeholders for %s',
    (locale) => {
      const translations = getTranslations(locale) as Record<string, string>;
      const english = ui.en as Record<string, string>;
      for (const key of summaryKeys) {
        expect(translations[key], `${locale}:${key}`).toBeDefined();
        expect(translations[key].trim(), `${locale}:${key}`).not.toBe('');
        expect(placeholders(translations[key]), `${locale}:${key}`).toEqual(
          placeholders(english[key]),
        );
      }
    },
  );
});

describe('Sub-T mode toggle localization across all 7 locales', () => {
  const subTKeys = [
    'schedule.subTMode',
    'schedule.subTModeAria',
    'schedule.subTTime',
    'schedule.subTDistance',
  ] as const;

  it.each(locales)(
    'provides non-empty Sub-T mode toggle translations for %s',
    (locale) => {
      const translations = getTranslations(locale) as Record<string, string>;
      for (const key of subTKeys) {
        expect(translations[key], `${locale}:${key}`).toBeDefined();
        expect(translations[key].trim(), `${locale}:${key}`).not.toBe('');
      }
    },
  );
});

describe('pace range and treadmill localization across all 7 locales', () => {
  const paceModeKeys = [
    'plan.modeRoad',
    'plan.modeTreadmill',
    'plan.displayModeAria',
    'plan.treadmillLabel',
    'plan.roadLabel',
    'plan.paceRangeLabel',
    'plan.unitKmh',
    'plan.unitMph',
    'export.includesPaceRanges',
  ] as const;

  it.each(locales)(
    'provides non-empty pace range and treadmill translations for %s',
    (locale) => {
      const translations = getTranslations(locale) as Record<string, string>;
      for (const key of paceModeKeys) {
        expect(translations[key], `${locale}:${key}`).toBeDefined();
        expect(translations[key].trim(), `${locale}:${key}`).not.toBe('');
      }
      if (locale !== 'en') {
        expect(translations['plan.modeRoad']).not.toBe('Road');
        expect(translations['plan.modeTreadmill']).not.toBe('Treadmill');
        expect(translations['export.includesPaceRanges']).not.toBe(
          'Includes pace ranges',
        );
      }
    },
  );
});

describe('inline workout step chip localization across all 7 locales', () => {
  const stepKeys = [
    'plan.stepWarmup',
    'plan.stepMain',
    'plan.stepCooldown',
    'plan.stepRecoveryShort',
    'plan.stepWarmupShort',
    'plan.stepCooldownShort',
    'plan.stepBreakdownAria',
  ] as const;

  it.each(locales)(
    'provides non-empty step chip labels and matching placeholders for %s',
    (locale) => {
      const translations = getTranslations(locale) as Record<string, string>;
      const english = ui.en as Record<string, string>;
      for (const key of stepKeys) {
        expect(translations[key], `${locale}:${key}`).toBeDefined();
        expect(translations[key].trim(), `${locale}:${key}`).not.toBe('');
        expect(placeholders(translations[key]), `${locale}:${key}`).toEqual(
          placeholders(english[key]),
        );
      }
    },
  );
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

describe('untranslated English fallback guard', () => {
  const completeNonEnglishLocales = [
    'es',
    'ko',
    'de',
    'fr',
    'it',
    'pt-BR',
  ] as const;

  // Proper names, acronyms, and universal tokens legitimately identical to English across scripts.
  const universalEnglishAllowlist = new Set([
    'hero.title',
    'export.calendarName',
    'export.downloadFitZip',
    'export.downloadZwoZip',
    'plan.summarySubTShare',
    'form.timePlaceholder',
    'unit.km',
    'unit.mile',
    'plan.unitKmh',
    'plan.unitMph',
    'plan.mpShort',
    'distance.5K',
    'distance.10K',
    'schedule.subTMode',
  ]);

  // Language-specific cognates and abbreviations that legitimately match English.
  const localeCognateAllowlist: Record<
    (typeof completeNonEnglishLocales)[number],
    ReadonlySet<string>
  > = {
    es: new Set([
      'plan.morning',
      'plan.afternoon',
      'plan.summaryMinutes',
      'schedule.daysShort',
      'export.horizon',
      'session.test',
      'pace.unit',
      'taper.tab',
      'error',
    ]),
    ko: new Set(),
    de: new Set([
      'plan.summaryMinutes',
      'export.horizon',
      'nav.guides',
      'form.previewThreshold',
      'distance.42K',
      'session.threshold',
      'session.test',
      'pace.threshold',
      'pace.unit',
      'plan.block',
      'taper.tab',
      'race.name',
      'footer.toolsGuides',
    ]),
    fr: new Set([
      'plan.summaryMinutes',
      'export.phase',
      'export.date',
      'export.notes',
      'export.horizon',
      'nav.guides',
      'distance.42K',
      'session.test',
      'pace.unit',
      'race.date',
      'race.type',
      'intervals.type',
      'intervals.structure',
      'schedule.subTDistance',
    ]),
    it: new Set([
      'plan.summaryMinutes',
      'nav.home',
      'session.test',
      'pace.unit',
    ]),
    'pt-BR': new Set([
      'plan.summaryMinutes',
      'schedule.daysShort',
      'pace.unit',
    ]),
  };

  it.each(completeNonEnglishLocales)(
    'contains no untranslated English fallback strings in ui.%s',
    (locale) => {
      const translations = getTranslations(locale) as Record<string, string>;
      const allowlist = localeCognateAllowlist[locale];
      const untranslated = Object.entries(ui.en)
        .filter(
          ([key, english]) =>
            translations[key] === english &&
            !universalEnglishAllowlist.has(key) &&
            !allowlist.has(key),
        )
        .map(([key]) => key);

      expect(untranslated, `Unexpected English fallbacks in ${locale}`).toEqual(
        [],
      );
    },
  );

  it('defines appUiEs and appUiKo explicitly without spreading appUiEn', () => {
    const appUiSource = readFileSync(
      new URL('../app-ui.ts', import.meta.url),
      'utf8',
    );
    for (const exportName of ['appUiEs', 'appUiKo'] as const) {
      const block = appUiSource.match(
        new RegExp(
          `export const ${exportName}\\s*=\\s*\\{([\\s\\S]*?)\\}\\s*satisfies AppUi;`,
        ),
      );
      expect(block, exportName).not.toBeNull();
      expect(block![1], exportName).not.toContain('...appUiEn');
    }
  });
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

describe('navigation, footer, and guides hub localization across all 7 locales', () => {
  const navAndFooterKeys = [
    'nav.vdot',
    'nav.guides',
    'nav.main',
    'footer.toolsGuides',
    'footer.allGuides',
  ] as const;

  const footerSeoSlugs = [
    'vdot-calculator',
    'nsm-training-method',
    'norwegian-method-marathon-plan',
    'sub-threshold-pace-calculator',
  ] as const;

  it.each(locales)(
    'checks nav/footer keys, resolves footer SEO slugs, and maps /guides/ for %s',
    (locale) => {
      const translations = getTranslations(locale) as Record<string, string>;
      expect(Object.keys(translations).sort()).toEqual(
        Object.keys(ui.en).sort(),
      );
      for (const [key, english] of Object.entries(ui.en)) {
        expect(translations[key].trim(), `${locale}:${key}`).not.toBe('');
        expect(placeholders(translations[key]), `${locale}:${key}`).toEqual(
          placeholders(english),
        );
      }

      for (const key of navAndFooterKeys) {
        expect(translations[key]?.trim(), `${locale}:${key}`).toBeTruthy();
      }

      for (const slug of footerSeoSlugs) {
        const page = getSeoPageByEnglishSlug(locale, slug);
        expect(page, `${locale}:${slug}`).toBeDefined();
        expect(page!.slug.trim(), `${locale}:${slug}:slug`).toBeTruthy();
        expect(page!.h1.trim(), `${locale}:${slug}:h1`).toBeTruthy();
      }

      expect(getPathInLocale('/en/guides/', locale)).toBe(
        locale === 'en' ? '/en/guides/' : `/${locale}/guides`,
      );
    },
  );
});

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

describe('navigation, footer, and VDOT chart localization', () => {
  const navAndFooterSlugs = [
    'vdot-calculator',
    'nsm-training-method',
    'norwegian-method-marathon-plan',
    'sub-threshold-pace-calculator',
  ] as const;

  it.each(locales)(
    'resolves localized nav/footer links and VDOT chart controls for %s',
    (locale) => {
      const translations = getTranslations(locale) as Record<string, string>;
      expect(translations['nav.vdot']?.trim()).toBeTruthy();
      expect(translations['nav.guides']?.trim()).toBeTruthy();
      expect(translations['footer.toolsGuides']?.trim()).toBeTruthy();

      const copy = vdotCopy[locale];
      expect(copy.chartExpand.trim()).toBeTruthy();
      expect(copy.chartCollapse.trim()).toBeTruthy();
      expect(copy.chartShowingPreview.trim()).toBeTruthy();
      expect(copy.chartShowingAll.trim()).toBeTruthy();
      expect(copy.chartScrollHint.trim()).toBeTruthy();

      for (const slug of navAndFooterSlugs) {
        const page = getSeoPageByEnglishSlug(locale, slug);
        expect(page, `${locale}:${slug}`).toBeDefined();
        expect(page!.slug.trim()).toBeTruthy();
        expect(page!.h1.trim()).toBeTruthy();
      }
    },
  );
});

const notFoundSource = readFileSync(
  new URL('../../pages/404.astro', import.meta.url),
  'utf8',
);
const notFoundScript = notFoundSource.match(
  /<script\b[^>]*>([\s\S]*?)<\/script>/,
)?.[1];
if (!notFoundScript)
  throw new Error('The 404 page locale detection script is missing.');

const notFoundTranslations = Object.fromEntries(
  locales.map((locale) => [
    locale,
    {
      title: `404 (${locale})`,
      badge: `Error 404 (${locale})`,
      heading: `Heading (${locale})`,
      description: `Description (${locale})`,
      calculatorLabel: `Calculator (${locale})`,
      calculatorHref: `/${locale}/`,
      planLabel: `Plan (${locale})`,
      planHref: `/${locale}/plan/`,
      vdotLabel: `VDOT (${locale})`,
      vdotHref:
        getAlternateSeoPath('/en/vdot-calculator/', 'en', locale) ||
        '/en/vdot-calculator/',
    },
  ]),
);

function visitNotFound({
  pathname = '/missing',
  saved = null,
  languages = [],
  language = '',
  blocked = false,
}: {
  pathname?: string;
  saved?: string | null;
  languages?: string[];
  language?: string;
  blocked?: boolean;
} = {}) {
  const elements = new Map<
    string,
    {
      textContent: string;
      attrs: Record<string, string>;
      setAttribute: (k: string, v: string) => void;
    }
  >();
  for (const selector of [
    '[data-404-badge]',
    '[data-404-heading]',
    '[data-404-description]',
    '[data-404-calculator]',
    '[data-404-plan]',
    '[data-404-vdot]',
  ]) {
    const attrs: Record<string, string> = {};
    elements.set(selector, {
      textContent: '',
      attrs,
      setAttribute(k: string, v: string) {
        attrs[k] = v;
      },
    });
  }

  const doc = {
    documentElement: { lang: 'en', dataset: { locale: 'en' } },
    title: '',
    querySelector: (selector: string) => elements.get(selector) ?? null,
  };

  runInNewContext(notFoundScript!, {
    supportedLocales: locales,
    fallbackLocale: defaultLocale,
    translations: notFoundTranslations,
    document: doc,
    localStorage: {
      getItem() {
        if (blocked) throw new Error('Storage disabled');
        return saved;
      },
    },
    navigator: { languages, language },
    window: { location: { pathname } },
  });

  return {
    lang: doc.documentElement.lang,
    datasetLocale: doc.documentElement.dataset.locale,
    title: doc.title,
    badge: elements.get('[data-404-badge]')!.textContent,
    heading: elements.get('[data-404-heading]')!.textContent,
    description: elements.get('[data-404-description]')!.textContent,
    calculatorHref: elements.get('[data-404-calculator]')!.attrs.href,
    planHref: elements.get('[data-404-plan]')!.attrs.href,
    vdotHref: elements.get('[data-404-vdot]')!.attrs.href,
  };
}

describe('404 page locale detection', () => {
  it('resolves the locale from the first path segment across all locales', () => {
    for (const locale of locales) {
      const result = visitNotFound({
        pathname: `/${locale}/missing-route`,
        saved: 'en',
        languages: ['en-US'],
      });
      expect(result.lang).toBe(locale);
      expect(result.datasetLocale).toBe(locale);
      expect(result.heading).toBe(`Heading (${locale})`);
      expect(result.calculatorHref).toBe(`/${locale}/`);
      expect(result.planHref).toBe(`/${locale}/plan/`);
      expect(result.vdotHref).toBe(
        getAlternateSeoPath('/en/vdot-calculator/', 'en', locale),
      );
    }

    expect(visitNotFound({ pathname: '/pt-br/unknown' }).lang).toBe('pt-BR');
  });

  it('ignores non-locale path prefixes and prefers saved locale over browser settings', () => {
    expect(
      visitNotFound({
        pathname: '/plan',
        saved: 'es',
        languages: ['fr-FR'],
      }).lang,
    ).toBe('es');
    expect(
      visitNotFound({
        pathname: '/de-facto',
        saved: 'it',
        languages: ['de-DE'],
      }).lang,
    ).toBe('it');
  });

  it('falls back to browser languages when path and storage do not match', () => {
    expect(
      visitNotFound({
        pathname: '/unknown',
        saved: 'xx',
        languages: ['nl-NL', 'ko-KR', 'es-ES'],
      }).lang,
    ).toBe('ko');
    expect(
      visitNotFound({
        pathname: '/404.html',
        languages: ['pt-PT'],
      }).lang,
    ).toBe('pt-BR');
    expect(
      visitNotFound({
        pathname: '/unknown',
        language: 'de-AT',
      }).lang,
    ).toBe('de');
  });

  it('handles blocked storage and falls back to English when nothing matches', () => {
    expect(
      visitNotFound({
        pathname: '/unknown',
        blocked: true,
        languages: ['fr-CA'],
      }).lang,
    ).toBe('fr');
    expect(
      visitNotFound({
        pathname: '/unknown',
        blocked: true,
        languages: ['nl-NL'],
      }).lang,
    ).toBe('en');
    expect(visitNotFound({ pathname: '/unknown' }).lang).toBe('en');
  });
});

function listSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__') continue;
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listSourceFiles(fullPath));
    } else if (/\.(?:ts|tsx|astro)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('copy punctuation guard', () => {
  it('rejects em dashes, spaced en dashes, and curly quotes in src/i18n and src/components', () => {
    const srcRoot = fileURLToPath(new URL('../..', import.meta.url));
    const dirs = [join(srcRoot, 'i18n'), join(srcRoot, 'components')];
    const forbiddenPattern = /\u2014| \u2013 |[\u2018\u2019\u201c\u201d]/;
    const violations: string[] = [];

    for (const dir of dirs) {
      for (const filePath of listSourceFiles(dir)) {
        const lines = readFileSync(filePath, 'utf8').split('\n');
        lines.forEach((line, index) => {
          if (forbiddenPattern.test(line)) {
            violations.push(
              `${relative(srcRoot, filePath)}:${index + 1}: ${line.trim()}`,
            );
          }
        });
      }
    }

    expect(violations).toEqual([]);
  });
});
