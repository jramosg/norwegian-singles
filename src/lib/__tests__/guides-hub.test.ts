import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CALCULATOR_GUIDE_SLUGS,
  COMPARISON_GUIDE_SLUGS,
  METHOD_GUIDE_SLUGS,
  createGuidesHubStructuredData,
  getGuidesHubSections,
  guidesHubCopy,
} from '../../i18n/guides-hub';
import { locales } from '../../i18n/ui';
import { getSeoPages, getSeoRedirects } from '../seo-pages';

const ALL_EXPECTED_ENGLISH_SLUGS = [
  ...METHOD_GUIDE_SLUGS,
  ...CALCULATOR_GUIDE_SLUGS,
  ...COMPARISON_GUIDE_SLUGS,
];

describe('Guides Hub', () => {
  it('defines 16 unique English slugs across the 3 ordered tuples', () => {
    expect(METHOD_GUIDE_SLUGS).toHaveLength(5);
    expect(CALCULATOR_GUIDE_SLUGS).toHaveLength(8);
    expect(COMPARISON_GUIDE_SLUGS).toHaveLength(3);
    expect(new Set(ALL_EXPECTED_ENGLISH_SLUGS).size).toBe(16);
    expect(METHOD_GUIDE_SLUGS[0]).toBe('norwegian-method-recreational-runners');
    expect(CALCULATOR_GUIDE_SLUGS[0]).toBe('vdot-calculator');
  });

  it('resolves all 16 live SEO pages per locale with zero duplicates or redirects', () => {
    const redirectedPaths = new Set(getSeoRedirects().map((r) => r.from));

    for (const locale of locales) {
      const sections = getGuidesHubSections(locale);
      const items = [
        ...sections.methodGuides,
        ...sections.calculators,
        ...sections.comparisons,
      ];

      expect(items).toHaveLength(16);
      expect(sections.methodGuides[0].englishSlug).toBe(
        'norwegian-method-recreational-runners',
      );
      expect(sections.calculators[0].englishSlug).toBe('vdot-calculator');

      const resolvedSlugs = items.map((item) => item.slug);
      const liveSlugs = getSeoPages(locale).map((page) => page.slug);

      expect(new Set(resolvedSlugs).size).toBe(16);
      expect(new Set(resolvedSlugs)).toEqual(new Set(liveSlugs));

      for (const item of items) {
        expect(item.href).toBe(`/${locale}/${item.slug}/`);
        expect(redirectedPaths.has(item.href)).toBe(false);
        expect(item.h1.trim().length).toBeGreaterThan(0);
        expect(item.summary.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('has complete non-empty localized copy and all 16 summaries for every locale', () => {
    const stringFields = [
      'title',
      'description',
      'h1',
      'intro',
      'jumpNavLabel',
      'methodTitle',
      'methodIntro',
      'calculatorsTitle',
      'calculatorsIntro',
      'comparisonsTitle',
      'comparisonsIntro',
      'racePacesTitle',
      'racePacesIntro',
      'readGuideCta',
      'ctaTitle',
      'ctaText',
      'ctaPrimaryLabel',
      'ctaSecondaryLabel',
      'racePillSrSuffix',
    ] as const;

    for (const locale of locales) {
      const copy = guidesHubCopy[locale];
      for (const field of stringFields) {
        expect(copy[field].trim().length, `${locale}.${field}`).toBeGreaterThan(
          0,
        );
      }
      for (const dist of ['5K', '10K', 'HM', 'marathon'] as const) {
        expect(
          copy.raceGroupLabels[dist].trim().length,
          `${locale}.raceGroupLabels.${dist}`,
        ).toBeGreaterThan(0);
      }
      expect(Object.keys(copy.summaries).sort()).toEqual(
        [...ALL_EXPECTED_ENGLISH_SLUGS].sort(),
      );
      for (const slug of ALL_EXPECTED_ENGLISH_SLUGS) {
        expect(
          copy.summaries[slug].trim().length,
          `${locale}.summaries.${slug}`,
        ).toBeGreaterThan(0);
      }
    }
  });

  it('builds BreadcrumbList and CollectionPage structured data for every locale', () => {
    for (const locale of locales) {
      const data = createGuidesHubStructuredData(locale);
      expect(data).toHaveLength(2);

      const [breadcrumb, collection] = data as [
        {
          '@type': string;
          itemListElement: { position: number; name: string; item: string }[];
        },
        {
          '@type': string;
          name: string;
          description: string;
          url: string;
          inLanguage: string;
          mainEntity: {
            '@type': string;
            itemListElement: {
              '@type': string;
              position: number;
              name: string;
              url: string;
            }[];
          };
        },
      ];

      expect(breadcrumb['@type']).toBe('BreadcrumbList');
      expect(breadcrumb.itemListElement).toHaveLength(2);
      expect(breadcrumb.itemListElement[0].item).toBe(
        `https://norwegian-singles.app/${locale}/`,
      );
      expect(breadcrumb.itemListElement[1].item).toBe(
        `https://norwegian-singles.app/${locale}/guides/`,
      );

      expect(collection['@type']).toBe('CollectionPage');
      expect(collection.url).toBe(
        `https://norwegian-singles.app/${locale}/guides/`,
      );
      expect(collection.inLanguage).toBe(locale);
      expect(collection.name).toBe(guidesHubCopy[locale].h1);
      expect(collection.mainEntity['@type']).toBe('ItemList');
      expect(collection.mainEntity.itemListElement).toHaveLength(16);

      collection.mainEntity.itemListElement.forEach((entry, idx) => {
        expect(entry['@type']).toBe('ListItem');
        expect(entry.position).toBe(idx + 1);
        expect(
          entry.url.startsWith(`https://norwegian-singles.app/${locale}/`),
        ).toBe(true);
      });
    }
  });

  it('has all 7 localized route files passing the matching locale prop', () => {
    const pagesDir = resolve(process.cwd(), 'src/pages');

    for (const locale of locales) {
      const routePath = resolve(pagesDir, locale, 'guides.astro');
      expect(existsSync(routePath), routePath).toBe(true);
      const source = readFileSync(routePath, 'utf8');
      expect(source).toContain(`<GuidesPage locale="${locale}" />`);
    }
  });

  it('renders race pills in GuidesPage.astro as labeled lists with sr-only distance context', () => {
    const componentPath = resolve(
      process.cwd(),
      'src/components/GuidesPage.astro',
    );
    const source = readFileSync(componentPath, 'utf8');

    expect(source).toContain('<h3 id={`race-group-${key}`}>');
    expect(source).toContain('copy.raceGroupLabels[key]');
    expect(source).toContain('copy.racePillSrSuffix');
    expect(source).toMatch(
      /<ul[\s\S]*?class="gh-race-pills"[\s\S]*?role="list"[\s\S]*?aria-labelledby=\{`race-group-\$\{key\}`\}/,
    );
    expect(source).toMatch(
      /<li>[\s\S]*?<a[\s\S]*?class="gh-race-pill"[\s\S]*?\{page\.displayTime\}[\s\S]*?<span class="sr-only">[\s\S]*?<\/span>[\s\S]*?<\/a>[\s\S]*?<\/li>/,
    );
  });

  it('renders SupportCard, RetestSignup, and guides_cta_click tracking in GuidesPage.astro without the full Recommendations stack', () => {
    const componentPath = resolve(
      process.cwd(),
      'src/components/GuidesPage.astro',
    );
    const source = readFileSync(componentPath, 'utf8');

    expect(source).toMatch(
      /<SupportCard[\s\S]*?locale=\{locale\}[\s\S]*?placement="guides-support"[\s\S]*?\/>/,
    );
    expect(source).toMatch(
      /<RetestSignup[\s\S]*?locale=\{locale\}[\s\S]*?placement="guides-retest"[\s\S]*?\/>/,
    );
    expect(source).not.toContain('<Recommendations');
    expect(source).toContain('data-guides-cta="planner"');
    expect(source).toContain('data-guides-cta="vdot"');
    expect(source).toContain("trackEvent('guides_cta_click'");
    expect(source).toContain("placement: 'guides-cta'");

    const supportCardSource = readFileSync(
      resolve(process.cwd(), 'src/components/SupportCard.astro'),
      'utf8',
    );
    expect(supportCardSource).toContain(
      'data-monetization-block="support-card"',
    );
    expect(supportCardSource).toContain('data-monetization="support"');
    expect(supportCardSource).toContain('data-placement={placement}');

    const retestSignupSource = readFileSync(
      resolve(process.cwd(), 'src/components/RetestSignup.astro'),
      'utf8',
    );
    expect(retestSignupSource).toContain(
      'data-monetization-block="retest-signup"',
    );
    expect(retestSignupSource).toContain('data-placement={placement}');

    const recommendationsSource = readFileSync(
      resolve(process.cwd(), 'src/components/Recommendations.astro'),
      'utf8',
    );
    expect(recommendationsSource).toContain("'guides-recs'");
  });
});
