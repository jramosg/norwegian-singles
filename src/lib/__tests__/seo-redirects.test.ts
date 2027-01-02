import { describe, expect, it } from 'vitest';
import { locales } from '../../i18n/ui';
import {
  getAlternateSeoPath,
  getEnglishSlug,
  getSeoPage,
  getSeoPageByEnglishSlug,
  getSeoPages,
  getSeoRedirects,
  isVdotPage,
} from '../seo-pages';

const EXPECTED_REDIRECTS = [
  { from: '/en/nsa-pace-calculator/', to: '/en/nsm-calculator/' },
  { from: '/en/norwegian-singles-calculator/', to: '/en/nsm-calculator/' },
  {
    from: '/en/norwegian-singles-marathon-plan/',
    to: '/en/norwegian-method-marathon-plan/',
  },
  {
    from: '/en/sub-threshold-running-calculator/',
    to: '/en/sub-threshold-pace-calculator/',
  },
  {
    from: '/en/nsa-training-plan-generator/',
    to: '/en/norwegian-singles-training-plan/',
  },
  { from: '/en/jack-daniels-running-calculator/', to: '/en/vdot-calculator/' },
  { from: '/en/vdot-running-formula/', to: '/en/vdot-calculator/' },
  { from: '/it/calcolatore-ritmi-nsa/', to: '/it/calcolatore-nsm/' },
  { from: '/it/calcolatore-norwegian-singles/', to: '/it/calcolatore-nsm/' },
  {
    from: '/it/piano-maratona-norwegian-singles/',
    to: '/it/piano-maratona-metodo-norvegese/',
  },
  {
    from: '/it/calcolatore-corsa-sotto-soglia/',
    to: '/it/calcolatore-ritmi-sotto-soglia/',
  },
  {
    from: '/it/generatore-piano-allenamento-nsa/',
    to: '/it/piano-allenamento-norwegian-singles/',
  },
  { from: '/it/calcolatore-corsa-jack-daniels/', to: '/it/calcolatore-vdot/' },
  { from: '/it/formula-corsa-vdot/', to: '/it/calcolatore-vdot/' },
  { from: '/pt-BR/calculadora-ritmos-nsa/', to: '/pt-BR/calculadora-nsm/' },
  {
    from: '/pt-BR/calculadora-norwegian-singles/',
    to: '/pt-BR/calculadora-nsm/',
  },
  {
    from: '/pt-BR/plano-maratona-norwegian-singles/',
    to: '/pt-BR/plano-maratona-metodo-noruegues/',
  },
  {
    from: '/pt-BR/calculadora-corrida-sub-limiar/',
    to: '/pt-BR/calculadora-ritmo-sub-limiar/',
  },
  {
    from: '/pt-BR/gerador-plano-treino-nsa/',
    to: '/pt-BR/plano-treino-norwegian-singles/',
  },
  {
    from: '/pt-BR/calculadora-corrida-jack-daniels/',
    to: '/pt-BR/calculadora-vdot/',
  },
  { from: '/pt-BR/formula-corrida-vdot/', to: '/pt-BR/calculadora-vdot/' },
  { from: '/es/calculadora-ritmos-nsa/', to: '/es/calculadora-nsm/' },
  { from: '/es/calculadora-norwegian-singles/', to: '/es/calculadora-nsm/' },
  {
    from: '/es/plan-maraton-norwegian-singles/',
    to: '/es/plan-maraton-metodo-noruego/',
  },
  {
    from: '/es/calculadora-sub-umbral-running/',
    to: '/es/calculadora-ritmos-sub-umbral/',
  },
  {
    from: '/es/generador-plan-entrenamiento-nsa/',
    to: '/es/plan-entrenamiento-norwegian-singles/',
  },
  {
    from: '/es/calculadora-jack-daniels-running/',
    to: '/es/calculadora-vdot/',
  },
  { from: '/es/formula-vdot-running/', to: '/es/calculadora-vdot/' },
  { from: '/ko/nsa-pace-calculator/', to: '/ko/nsm-calculator/' },
  { from: '/ko/norwegian-singles-calculator/', to: '/ko/nsm-calculator/' },
  {
    from: '/ko/norwegian-singles-marathon-plan/',
    to: '/ko/norwegian-method-marathon-plan/',
  },
  {
    from: '/ko/sub-threshold-running-calculator/',
    to: '/ko/sub-threshold-pace-calculator/',
  },
  {
    from: '/ko/nsa-training-plan-generator/',
    to: '/ko/norwegian-singles-training-plan/',
  },
  { from: '/ko/jack-daniels-running-calculator/', to: '/ko/vdot-calculator/' },
  { from: '/ko/vdot-running-formula/', to: '/ko/vdot-calculator/' },
  { from: '/de/nsa-pace-rechner/', to: '/de/nsm-rechner/' },
  { from: '/de/norwegian-singles-rechner/', to: '/de/nsm-rechner/' },
  {
    from: '/de/norwegian-singles-marathonplan/',
    to: '/de/norwegische-methode-marathonplan/',
  },
  {
    from: '/de/sub-threshold-running-rechner/',
    to: '/de/sub-threshold-pace-rechner/',
  },
  {
    from: '/de/nsa-trainingsplan-generator/',
    to: '/de/norwegian-singles-trainingsplan/',
  },
  { from: '/de/jack-daniels-lauf-rechner/', to: '/de/vdot-rechner/' },
  { from: '/de/vdot-lauf-formel/', to: '/de/vdot-rechner/' },
  { from: '/fr/calculateur-allures-nsa/', to: '/fr/calculateur-nsm/' },
  { from: '/fr/calculateur-norwegian-singles/', to: '/fr/calculateur-nsm/' },
  {
    from: '/fr/plan-marathon-norwegian-singles/',
    to: '/fr/plan-marathon-methode-norvegienne/',
  },
  {
    from: '/fr/calculateur-running-sous-seuil/',
    to: '/fr/calculateur-allure-sous-seuil/',
  },
  {
    from: '/fr/generateur-plan-entrainement-nsa/',
    to: '/fr/plan-entrainement-norwegian-singles/',
  },
  {
    from: '/fr/calculateur-jack-daniels-running/',
    to: '/fr/calculateur-vdot/',
  },
  { from: '/fr/formule-vdot-running/', to: '/fr/calculateur-vdot/' },
];

describe('SEO redirects', () => {
  const redirects = getSeoRedirects();
  const live = new Set(
    locales.flatMap((locale) =>
      getSeoPages(locale).map((page) => `/${locale}/${page.slug}/`),
    ),
  );

  it('redirects the same seven duplicates in every locale', () => {
    expect(redirects).toHaveLength(7 * locales.length);
  });

  it('matches all 49 production redirect pairs exactly', () => {
    expect(redirects).toEqual(EXPECTED_REDIRECTS);
  });

  it('only points at live pages, so there are no chains', () => {
    for (const { from, to } of redirects) {
      expect(live.has(to), `${from} -> ${to}`).toBe(true);
      expect(live.has(from), from).toBe(false);
    }
  });

  it('keeps redirected slugs out of page lookups', () => {
    expect(getSeoPage('en', 'jack-daniels-running-calculator')).toBeUndefined();
    expect(getSeoPage('en', 'vdot-calculator')).toBeDefined();
  });

  it('resolves retired slugs to their live targets in helper lookups', () => {
    expect(getSeoPageByEnglishSlug('es', 'nsa-pace-calculator')?.slug).toBe(
      'calculadora-nsm',
    );
    expect(getAlternateSeoPath('/fr/formule-vdot-running/', 'fr', 'de')).toBe(
      '/de/vdot-rechner/',
    );
    expect(getEnglishSlug('it', 'calcolatore-corsa-jack-daniels')).toBe(
      'vdot-calculator',
    );
    expect(isVdotPage('en', 'vdot-calculator')).toBe(true);
    expect(isVdotPage('es', 'formula-vdot-running')).toBe(true);
    expect(isVdotPage('de', 'nsa-pace-rechner')).toBe(false);
  });

  it('never uses a redirected page as a language alternate', () => {
    const redirected = new Set(redirects.map((r) => r.from));
    for (const path of live) {
      const locale = path.split('/')[1] as (typeof locales)[number];
      for (const other of locales) {
        const alt = getAlternateSeoPath(path, locale, other);
        if (alt) expect(redirected.has(alt), `${path} -> ${alt}`).toBe(false);
      }
    }
  });
});

describe('SEO articles', () => {
  it('only exist for live pages and in every locale', async () => {
    const { seoArticles } = await import('../../i18n/seo-articles');
    const liveEn = new Set(getSeoPages('en').map((page) => page.slug));
    const keys = Object.keys(seoArticles.en);
    for (const key of keys) expect(liveEn.has(key), key).toBe(true);
    for (const locale of locales) {
      expect(Object.keys(seoArticles[locale]).sort()).toEqual(keys.sort());
    }
  });
});
