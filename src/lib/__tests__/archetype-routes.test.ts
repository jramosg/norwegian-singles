import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { locales } from '../../i18n/ui';
import type { Locale } from '../../types';
import { getRacePages } from '../race-seo-pages';
import { getSeoPages, isVdotPage } from '../seo-pages';

const rootDir = new URL('../../../', import.meta.url).pathname;
const pagesDir = join(rootDir, 'src/pages');
const distDir = join(rootDir, 'dist');

const VDOT_ROUTE_FILES: Record<Locale, string> = {
  de: 'vdot-rechner.astro',
  en: 'vdot-calculator.astro',
  es: 'calculadora-vdot.astro',
  fr: 'calculateur-vdot.astro',
  it: 'calcolatore-vdot.astro',
  ko: 'vdot-calculator.astro',
  'pt-BR': 'calculadora-vdot.astro',
};

const RACE_ROUTE_SPECS: Record<
  Locale,
  { file: string; prefix?: string; suffix?: string }
> = {
  de: { file: '[race]-trainingspaces.astro', suffix: '-trainingspaces' },
  en: { file: '[race]-training-paces.astro', suffix: '-training-paces' },
  es: { file: 'ritmos-[race].astro', prefix: 'ritmos-' },
  fr: { file: 'allures-[race].astro', prefix: 'allures-' },
  it: { file: '[race]-ritmi-allenamento.astro', suffix: '-ritmi-allenamento' },
  ko: { file: '[race]-training-paces.astro', suffix: '-training-paces' },
  'pt-BR': { file: '[race]-ritmos-treino.astro', suffix: '-ritmos-treino' },
};

function readRoute(locale: Locale, filename: string): string {
  return readFileSync(join(pagesDir, locale, filename), 'utf8');
}

function walkHtmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return walkHtmlFiles(full);
    return full.endsWith('.html') ? [full] : [];
  });
}

function extractCssLinks(htmlPath: string): string[] {
  const html = readFileSync(htmlPath, 'utf8');
  return [...html.matchAll(/href="(\/_astro\/[^"]+\.css)"/g)].map(
    (match) => match[1],
  );
}

describe('archetype route splitting', () => {
  it('keeps [slug].astro restricted to LandingPage only in every locale', () => {
    for (const locale of locales) {
      const source = readRoute(locale, '[slug].astro');
      expect(source, `${locale}/[slug].astro`).toContain(
        "import LandingPage from '../../components/LandingPage.astro'",
      );
      expect(source, `${locale}/[slug].astro`).not.toMatch(
        /RaceInputPage\.astro|<RaceInputPage\b/,
      );
      expect(source, `${locale}/[slug].astro`).not.toMatch(
        /VdotPage\.astro|<VdotPage\b/,
      );
      expect(source, `${locale}/[slug].astro`).not.toContain('race-seo-pages');
      expect(source, `${locale}/[slug].astro`).toContain('!isVdotPage(');
    }
  });

  it('defines a dedicated static VDOT route per locale importing only VdotPage', () => {
    for (const locale of locales) {
      const vdotPages = getSeoPages(locale).filter((page) =>
        isVdotPage(locale, page.slug),
      );
      expect(vdotPages, `${locale} VDOT count`).toHaveLength(1);

      const expectedFile = `${vdotPages[0].slug}.astro`;
      expect(VDOT_ROUTE_FILES[locale], `${locale} VDOT route`).toBe(
        expectedFile,
      );

      const routePath = join(pagesDir, locale, expectedFile);
      expect(existsSync(routePath), routePath).toBe(true);

      const source = readFileSync(routePath, 'utf8');
      expect(source, `${locale}/${expectedFile}`).toContain(
        "import VdotPage from '../../components/VdotPage.astro'",
      );
      expect(source, `${locale}/${expectedFile}`).not.toContain('LandingPage');
      expect(source, `${locale}/${expectedFile}`).not.toContain(
        'RaceInputPage',
      );
    }
  });

  it('defines a dedicated partial-dynamic race route per locale importing only RaceInputPage', () => {
    for (const locale of locales) {
      const spec = RACE_ROUTE_SPECS[locale];
      const routePath = join(pagesDir, locale, spec.file);
      expect(existsSync(routePath), routePath).toBe(true);

      const source = readFileSync(routePath, 'utf8');
      expect(source, `${locale}/${spec.file}`).toContain(
        "import RaceInputPage from '../../components/RaceInputPage.astro'",
      );
      expect(source, `${locale}/${spec.file}`).not.toContain('LandingPage');
      expect(source, `${locale}/${spec.file}`).not.toContain('VdotPage');

      const racePages = getRacePages(locale);
      expect(racePages, `${locale} race pages`).toHaveLength(37);
      for (const page of racePages) {
        if (spec.prefix) {
          expect(page.slug.startsWith(spec.prefix), page.slug).toBe(true);
        }
        if (spec.suffix) {
          expect(page.slug.endsWith(spec.suffix), page.slug).toBe(true);
        }
      }
    }
  });

  it('partitions all 371 slug pages cleanly across archetypes with zero slug collisions', () => {
    let totalLanding = 0;
    let totalRace = 0;
    let totalVdot = 0;

    for (const locale of locales) {
      const seoPages = getSeoPages(locale);
      const vdotSlugs = seoPages
        .filter((page) => isVdotPage(locale, page.slug))
        .map((page) => page.slug);
      const landingSlugs = seoPages
        .filter((page) => !isVdotPage(locale, page.slug))
        .map((page) => page.slug);
      const raceSlugs = getRacePages(locale).map((page) => page.slug);

      const combined = [...vdotSlugs, ...landingSlugs, ...raceSlugs];
      expect(new Set(combined).size, `${locale} unique slugs`).toBe(
        combined.length,
      );

      totalVdot += vdotSlugs.length;
      totalLanding += landingSlugs.length;
      totalRace += raceSlugs.length;
    }

    expect(totalVdot).toBe(7);
    expect(totalLanding).toBe(105);
    expect(totalRace).toBe(259);
    expect(totalVdot + totalLanding + totalRace).toBe(371);
  });

  describe.skipIf(!existsSync(distDir))(
    'built dist/ output verification',
    () => {
      it('builds all 401 expected HTML paths and links zero cross-archetype CSS across all 371 slug pages', () => {
        const expectedPaths = new Set<string>(['404.html', 'index.html']);

        for (const locale of locales) {
          for (const staticPage of ['index', 'guides', 'plan', 'privacy']) {
            expectedPaths.add(
              staticPage === 'index'
                ? `${locale}/index.html`
                : `${locale}/${staticPage}/index.html`,
            );
          }
          for (const page of getSeoPages(locale)) {
            expectedPaths.add(`${locale}/${page.slug}/index.html`);
          }
          for (const page of getRacePages(locale)) {
            expectedPaths.add(`${locale}/${page.slug}/index.html`);
          }
        }

        const actualPaths = walkHtmlFiles(distDir)
          .map((file) => relative(distDir, file).replace(/\\/g, '/'))
          .sort();

        expect(actualPaths).toHaveLength(401);
        expect(actualPaths).toEqual([...expectedPaths].sort());

        const enIndexCss = extractCssLinks(join(distDir, 'en/index.html'));

        for (const locale of locales) {
          for (const page of getSeoPages(locale)) {
            const htmlPath = join(distDir, locale, page.slug, 'index.html');
            const cssLinks = extractCssLinks(htmlPath);

            if (isVdotPage(locale, page.slug)) {
              expect(cssLinks, htmlPath).toHaveLength(4);
              expect(
                cssLinks.some((href) => href.includes('VdotPage.')),
                htmlPath,
              ).toBe(true);
              expect(
                cssLinks.some((href) => href.includes('LandingPage.')),
                htmlPath,
              ).toBe(false);
              expect(
                cssLinks.some((href) => href.includes('RaceInputPage.')),
                htmlPath,
              ).toBe(false);
              expect(
                cssLinks.some((href) => href.includes('TrainingForm.')),
                htmlPath,
              ).toBe(false);
            } else {
              expect(cssLinks, htmlPath).toEqual(enIndexCss);
              expect(
                cssLinks.some((href) => href.includes('LandingPage.')),
                htmlPath,
              ).toBe(true);
              expect(
                cssLinks.some((href) => href.includes('RaceInputPage.')),
                htmlPath,
              ).toBe(false);
              expect(
                cssLinks.some((href) => href.includes('VdotPage.')),
                htmlPath,
              ).toBe(false);
            }
          }

          for (const page of getRacePages(locale)) {
            const htmlPath = join(distDir, locale, page.slug, 'index.html');
            const cssLinks = extractCssLinks(htmlPath);

            expect(
              cssLinks.some((href) => href.includes('RaceInputPage.')),
              htmlPath,
            ).toBe(true);
            expect(
              cssLinks.some((href) => href.includes('LandingPage.')),
              htmlPath,
            ).toBe(false);
            expect(
              cssLinks.some((href) => href.includes('VdotPage.')),
              htmlPath,
            ).toBe(false);
          }
        }
      });
    },
  );
});
