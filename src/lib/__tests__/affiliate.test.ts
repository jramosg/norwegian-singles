import { describe, expect, it } from 'vitest';
import { locales } from '../../i18n/ui';
import { amazonDisclosure, hasAmazonStorefront } from '../affiliate';

describe('affiliate helpers', () => {
  it('gates Amazon storefronts by locale', () => {
    expect(hasAmazonStorefront('ko')).toBe(false);
    for (const locale of ['en', 'es', 'de', 'fr', 'it', 'pt-BR'] as const) {
      expect(hasAmazonStorefront(locale), locale).toBe(true);
    }
  });

  it('provides non-empty Amazon Associates disclosure copy for every locale', () => {
    for (const locale of locales) {
      expect(amazonDisclosure[locale].trim().length, locale).toBeGreaterThan(0);
    }
  });
});
