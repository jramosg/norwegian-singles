import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Locale } from '../../types';
import {
  AFFILIATE_DISCLOSURE,
  AMAZON_STOREFRONTS,
  DEFAULT_AMAZON_TAG,
  KOREA_RETAIL_CONFIG,
  books,
  gear,
  getAffiliateDisclosure,
  getAmazonTag,
  isValidAsin,
  resolveAffiliateLink,
  resolveAffiliateUrl,
  type AmazonLocale,
  type Book,
  type GearItem,
} from '../affiliate';

const ALL_LOCALES: Locale[] = ['en', 'es', 'ko', 'de', 'fr', 'it', 'pt-BR'];
const AMAZON_LOCALES: AmazonLocale[] = ['en', 'es', 'de', 'fr', 'it', 'pt-BR'];

describe('affiliate catalog metadata', () => {
  it('stores valid 10-character ASINs for all 7 gear items and 2 books (plus Kindle edition)', () => {
    expect(gear).toHaveLength(7);
    expect(books).toHaveLength(2);

    for (const item of gear) {
      expect(isValidAsin(item.asin), `${item.key} asin`).toBe(true);
      expect(item.searchQuery.trim().length).toBeGreaterThan(0);
    }

    for (const book of books) {
      expect(isValidAsin(book.asin), `${book.key} asin`).toBe(true);
      expect(book.searchQuery.trim().length).toBeGreaterThan(0);
      if (book.kindleAsin) {
        expect(isValidAsin(book.kindleAsin), `${book.key} kindleAsin`).toBe(
          true,
        );
      }
    }

    const nsm = books.find((b) => b.key === 'nsm');
    expect(nsm?.kindleAsin).toBeDefined();
    expect(isValidAsin(nsm!.kindleAsin!)).toBe(true);
  });

  it('contains zero hardcoded link.amazon short URLs in affiliate.ts', () => {
    const source = readFileSync(resolve('src/lib/affiliate.ts'), 'utf8');
    expect(source).not.toContain('link.amazon');
    expect(source).not.toContain('amzn.to');
  });
});

describe('regional Amazon storefront routing and tags', () => {
  const expectedDomains: Record<AmazonLocale, string> = {
    en: 'amazon.com',
    es: 'amazon.es',
    de: 'amazon.de',
    fr: 'amazon.fr',
    it: 'amazon.it',
    'pt-BR': 'amazon.com.br',
  };

  it('maps each Amazon locale to its regional domain', () => {
    for (const locale of AMAZON_LOCALES) {
      expect(AMAZON_STOREFRONTS[locale].domain).toBe(expectedDomains[locale]);
    }
  });

  it('falls back to the default Associate tag when regional env vars are unset or blank', () => {
    for (const locale of AMAZON_LOCALES) {
      expect(getAmazonTag(locale, {})).toBe(DEFAULT_AMAZON_TAG);
      expect(
        getAmazonTag(locale, { [AMAZON_STOREFRONTS[locale].envKey]: '   ' }),
      ).toBe(DEFAULT_AMAZON_TAG);
    }
  });

  it('attaches configured regional Associate tags when provided', () => {
    const env = {
      AMAZON_TAG_EN: 'ns-us-20',
      AMAZON_TAG_ES: 'ns-es-21',
      AMAZON_TAG_DE: 'ns-de-21',
      AMAZON_TAG_FR: 'ns-fr-21',
      AMAZON_TAG_IT: 'ns-it-21',
      AMAZON_TAG_PT_BR: 'ns-br-20',
    };

    const watch = gear[0];
    for (const locale of AMAZON_LOCALES) {
      const resolved = resolveAffiliateLink(watch, locale, { env });
      expect(resolved.store).toBe('amazon');
      expect(resolved.domain).toBe(expectedDomains[locale]);
      expect(resolved.tag).toBe(
        env[AMAZON_STOREFRONTS[locale].envKey as keyof typeof env],
      );
      expect(resolved.url).toBe(
        `https://www.${expectedDomains[locale]}/dp/${watch.asin}?tag=${resolved.tag}`,
      );
    }
  });

  it('resolves canonical /dp/{ASIN}?tag={tag} URLs for every product across all Amazon locales', () => {
    const allProducts = [...gear, ...books];
    for (const locale of AMAZON_LOCALES) {
      const expectedDomain = expectedDomains[locale];
      for (const product of allProducts) {
        const url = resolveAffiliateUrl(product, locale, { env: {} });
        expect(url).toBe(
          `https://www.${expectedDomain}/dp/${product.asin}?tag=${DEFAULT_AMAZON_TAG}`,
        );
      }

      const nsm = books.find((b) => b.key === 'nsm')!;
      const kindleUrl = resolveAffiliateUrl(nsm, locale, {
        edition: 'kindle',
        env: {},
      });
      expect(kindleUrl).toBe(
        `https://www.${expectedDomain}/dp/${nsm.kindleAsin}?tag=${DEFAULT_AMAZON_TAG}`,
      );
    }
  });

  it('honors per-locale ASIN overrides for both standard and Kindle editions', () => {
    const customGear: GearItem = {
      ...gear[0],
      localeAsins: { de: 'B0DECUSTOM' },
    };
    expect(resolveAffiliateUrl(customGear, 'de', { env: {} })).toBe(
      `https://www.amazon.de/dp/B0DECUSTOM?tag=${DEFAULT_AMAZON_TAG}`,
    );
    expect(resolveAffiliateUrl(customGear, 'fr', { env: {} })).toBe(
      `https://www.amazon.fr/dp/${customGear.asin}?tag=${DEFAULT_AMAZON_TAG}`,
    );

    const customBook: Book = {
      ...books[0],
      localeAsins: { es: 'B0ESBOOK01' },
      kindleLocaleAsins: { es: 'B0ESKNDL01' },
    };
    expect(resolveAffiliateUrl(customBook, 'es', { env: {} })).toBe(
      `https://www.amazon.es/dp/B0ESBOOK01?tag=${DEFAULT_AMAZON_TAG}`,
    );
    expect(
      resolveAffiliateUrl(customBook, 'es', { edition: 'kindle', env: {} }),
    ).toBe(`https://www.amazon.es/dp/B0ESKNDL01?tag=${DEFAULT_AMAZON_TAG}`);
  });
});

describe('Korean (ko) local retail fallback', () => {
  it('routes all 9 products and Kindle edition to the Korean retail search fallback', () => {
    const allProducts = [...gear, ...books];
    for (const product of allProducts) {
      const resolved = resolveAffiliateLink(product, 'ko');
      expect(resolved.store).toBe('korea-local');
      expect(resolved.domain).toBe(KOREA_RETAIL_CONFIG.domain);

      const parsed = new URL(resolved.url);
      expect(parsed.origin + parsed.pathname).toBe(
        KOREA_RETAIL_CONFIG.searchBaseUrl,
      );
      expect(parsed.searchParams.get(KOREA_RETAIL_CONFIG.searchParam)).toBe(
        product.searchQuery,
      );
      expect(resolved.url).not.toContain('amazon.');
    }

    const nsm = books.find((b) => b.key === 'nsm')!;
    const kindleResolved = resolveAffiliateLink(nsm, 'ko', {
      edition: 'kindle',
    });
    expect(kindleResolved.store).toBe('korea-local');
    const parsed = new URL(kindleResolved.url);
    expect(parsed.searchParams.get(KOREA_RETAIL_CONFIG.searchParam)).toBe(
      `${nsm.searchQuery} eBook`,
    );
  });

  it('prefers explicit per-item koUrl and koKindleUrl overrides when configured', () => {
    const customGear: GearItem = {
      ...gear[0],
      koUrl: 'https://www.coupang.com/vp/products/123456',
    };
    const gearResolved = resolveAffiliateLink(customGear, 'ko');
    expect(gearResolved.store).toBe('korea-local');
    expect(gearResolved.url).toBe('https://www.coupang.com/vp/products/123456');
    expect(gearResolved.domain).toBe('www.coupang.com');

    const customBook: Book = {
      ...books[0],
      koKindleUrl: 'https://www.yes24.com/Product/Goods/999999',
    };
    const kindleResolved = resolveAffiliateLink(customBook, 'ko', {
      edition: 'kindle',
    });
    expect(kindleResolved.url).toBe(
      'https://www.yes24.com/Product/Goods/999999',
    );
    expect(kindleResolved.domain).toBe('www.yes24.com');
  });
});

describe('localized Amazon Associates disclosures', () => {
  it('provides a complete non-empty disclosure for all 7 locales', () => {
    for (const locale of ALL_LOCALES) {
      const disclosure = getAffiliateDisclosure(locale);
      expect(disclosure).toBe(AFFILIATE_DISCLOSURE[locale]);
      expect(disclosure.length).toBeGreaterThan(20);
      expect(disclosure).toContain('Amazon');
    }
  });
});
