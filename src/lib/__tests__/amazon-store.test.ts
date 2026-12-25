import { describe, expect, it } from 'vitest';
import {
  AMAZON_DOMAINS,
  AMAZON_TAGS,
  LOCALE_DEFAULT_STORE,
  PRIMARY_AMAZON_STORE,
  amazonUrl,
  books,
  defaultStoreForLocale,
  gear,
  resolveAmazonLink,
  resolveConfiguredStore,
  type AmazonStore,
} from '../affiliate';
import { localizeAmazonLinks, storeFor } from '../amazon-store';
import { amazonDisclosure, getAmazonDisclosure } from '../../i18n/affiliate';
import { locales } from '../../i18n/ui';

describe('storeFor', () => {
  it('uses the region of the first language tag that has one', () => {
    expect(storeFor(['en-US'])).toBe('us');
    expect(storeFor(['en-GB', 'en'])).toBe('uk');
    expect(storeFor(['fr', 'fr-CA'])).toBe('ca');
    expect(storeFor(['de-AT'])).toBe('de');
    expect(storeFor(['pt-BR'])).toBe('br');
    expect(storeFor(['en-AU'])).toBe('au');
    expect(storeFor(['en-IE'])).toBe('uk');
  });

  it('falls back to the language, then the time zone', () => {
    expect(storeFor(['fr'])).toBe('fr');
    expect(storeFor(['de'])).toBe('de');
    expect(storeFor(['it'])).toBe('it');
    expect(storeFor(['es'])).toBe('es');
    expect(storeFor(['en'], 'America/Chicago')).toBe('us');
    expect(storeFor(['en'], 'America/Toronto')).toBe('ca');
    expect(storeFor(['en'], 'America/Sao_Paulo')).toBe('br');
    expect(storeFor(['en'], 'Europe/London')).toBe('uk');
    expect(storeFor(['en'], 'Europe/Dublin')).toBe('uk');
    expect(storeFor(['en'], 'Australia/Sydney')).toBe('au');
    expect(storeFor(['en'], 'Pacific/Auckland')).toBe('au');
  });

  it('returns null for South Korea and unmapped regions', () => {
    expect(storeFor(['ko'], 'Asia/Seoul')).toBeNull();
    expect(storeFor(['ko-KR'], 'Asia/Seoul')).toBeNull();
    expect(storeFor(['en'], 'Asia/Jakarta')).toBeNull();
  });
});

describe('locale default stores and configuration', () => {
  it('covers all required regional Amazon stores in AMAZON_DOMAINS', () => {
    const requiredStores: AmazonStore[] = [
      'us',
      'es',
      'uk',
      'ca',
      'au',
      'de',
      'fr',
      'it',
      'br',
    ];
    for (const store of requiredStores) {
      expect(AMAZON_DOMAINS[store]).toMatch(/^amazon\./);
    }
  });

  it('maps every Astro locale to a default store with explicit ko -> us fallback', () => {
    expect(LOCALE_DEFAULT_STORE).toEqual({
      en: 'us',
      es: 'es',
      ko: 'us',
      de: 'de',
      fr: 'fr',
      it: 'it',
      'pt-BR': 'br',
    });
    for (const locale of locales) {
      expect(defaultStoreForLocale(locale)).toBe(LOCALE_DEFAULT_STORE[locale]);
    }
  });

  it('falls back to the configured primary store when a regional tag is missing', () => {
    const onlyPrimary: Partial<Record<AmazonStore, string>> = {
      es: 'jramosg-20',
    };
    expect(resolveConfiguredStore('us', onlyPrimary)).toBe(
      PRIMARY_AMAZON_STORE,
    );
    expect(resolveConfiguredStore('br', onlyPrimary)).toBe(
      PRIMARY_AMAZON_STORE,
    );
    expect(resolveConfiguredStore('es', onlyPrimary)).toBe('es');
  });
});

describe('amazonUrl and resolveAmazonLink', () => {
  const watch = gear.find((g) => g.key === 'coros-pace4')!;
  const nsmBook = books.find((b) => b.key === 'nsm')!;

  it('has a valid ASIN and search query for every product', () => {
    for (const item of [...gear, ...books]) {
      expect(item.asin, item.key).toMatch(/^[A-Z0-9]{10}$/);
      expect(item.search.length, item.key).toBeGreaterThan(3);
    }
  });

  it('builds a direct /dp/<asin> URL when a store ASIN is verified', () => {
    const url = new URL(
      amazonUrl('es', watch, { tags: { es: 'jramosg-20' } })!,
    );
    expect(url.hostname).toBe('www.amazon.es');
    expect(url.pathname).toBe(`/dp/${watch.asin}`);
    expect(url.searchParams.get('tag')).toBe('jramosg-20');
  });

  it('builds a direct /dp/<asin> URL for another store when a verified regional ASIN is provided', () => {
    const url = new URL(
      amazonUrl(
        'us',
        { ...watch, asins: { us: 'B099999999' } },
        { tags: { us: 'us-tag-20' } },
      )!,
    );
    expect(url.hostname).toBe('www.amazon.com');
    expect(url.pathname).toBe('/dp/B099999999');
    expect(url.searchParams.get('tag')).toBe('us-tag-20');
  });

  it('builds a tagged search URL when no regional ASIN is verified', () => {
    const url = new URL(amazonUrl('de', watch, { tags: { de: 'de-tag-21' } })!);
    expect(url.hostname).toBe('www.amazon.de');
    expect(url.pathname).toBe('/s');
    expect(url.searchParams.get('k')).toBe(watch.search);
    expect(url.searchParams.get('tag')).toBe('de-tag-21');
  });

  it('returns null for stores without a configured tag', () => {
    expect(amazonUrl('uk', watch, { tags: { es: 'jramosg-20' } })).toBeNull();
    expect(amazonUrl('br', watch, { tags: { br: '   ' } })).toBeNull();
  });

  it('builds Kindle search URLs without reusing the paperback ASIN', () => {
    const esKindle = new URL(
      amazonUrl('es', nsmBook, {
        kindle: true,
        tags: { es: 'jramosg-20' },
      })!,
    );
    expect(esKindle.hostname).toBe('www.amazon.es');
    expect(esKindle.pathname).toBe('/s');
    expect(esKindle.searchParams.get('k')).toBe(`${nsmBook.search} kindle`);
    expect(esKindle.searchParams.get('tag')).toBe('jramosg-20');

    const usKindle = new URL(
      amazonUrl('us', nsmBook, {
        kindle: true,
        tags: { us: 'us-tag-20' },
      })!,
    );
    expect(usKindle.hostname).toBe('www.amazon.com');
    expect(usKindle.pathname).toBe('/s');
    expect(usKindle.searchParams.get('k')).toBe(`${nsmBook.search} kindle`);
    expect(usKindle.searchParams.get('tag')).toBe('us-tag-20');
  });

  it('routes ko to amazon.com when US tag is configured and falls back cleanly otherwise', () => {
    const withUsTag = resolveAmazonLink('ko', watch, {
      tags: { es: 'jramosg-20', us: 'us-tag-20' },
    });
    expect(withUsTag.store).toBe('us');
    const usUrl = new URL(withUsTag.url);
    expect(usUrl.hostname).toBe('www.amazon.com');
    expect(usUrl.searchParams.get('tag')).toBe('us-tag-20');

    const withoutUsTag = resolveAmazonLink('ko', watch, {
      tags: { es: 'jramosg-20' },
    });
    expect(withoutUsTag.store).toBe('es');
    const esUrl = new URL(withoutUsTag.url);
    expect(esUrl.hostname).toBe('www.amazon.es');
    expect(esUrl.searchParams.get('tag')).toBe('jramosg-20');
  });

  it('always emits tagged direct www.amazon.<tld> URLs for every locale and product with default AMAZON_TAGS', () => {
    for (const locale of locales) {
      for (const item of [...gear, ...books]) {
        const resolved = resolveAmazonLink(locale, item);
        const url = new URL(resolved.url);
        expect(url.hostname).toMatch(/^www\.amazon\./);
        expect(url.hostname).not.toBe('link.amazon');
        expect(url.searchParams.get('tag')).toBe(AMAZON_TAGS[resolved.store]);
      }
    }
  });
});

describe('localizeAmazonLinks', () => {
  const watch = gear.find((g) => g.key === 'coros-pace4')!;
  const nsmBook = books.find((b) => b.key === 'nsm')!;

  function makeFakeLink(attrs: {
    href: string;
    asin: string;
    store: string;
    format?: string;
  }) {
    return {
      href: attrs.href,
      dataset: {
        amazonAsin: attrs.asin,
        store: attrs.store,
        ...(attrs.format ? { amazonFormat: attrs.format } : {}),
      } as DOMStringMap,
    } as unknown as HTMLAnchorElement;
  }

  it('refines links and updates data-store when the detected store has a configured tag', () => {
    const watchLink = makeFakeLink({
      href: 'https://www.amazon.com/s?k=watch&tag=us-tag-20',
      asin: watch.asin,
      store: 'us',
    });
    const kindleLink = makeFakeLink({
      href: 'https://www.amazon.com/s?k=book+kindle&tag=us-tag-20',
      asin: nsmBook.asin,
      store: 'us',
      format: 'kindle',
    });
    const fakeRoot = {
      querySelectorAll: () => [watchLink, kindleLink],
    } as unknown as ParentNode;

    const store = localizeAmazonLinks({
      languages: ['en-GB', 'en'],
      timeZone: 'Europe/London',
      tags: { es: 'jramosg-20', us: 'us-tag-20', uk: 'uk-tag-21' },
      root: fakeRoot,
    });

    expect(store).toBe('uk');
    expect(watchLink.dataset.store).toBe('uk');
    expect(new URL(watchLink.href).hostname).toBe('www.amazon.co.uk');
    expect(new URL(watchLink.href).searchParams.get('tag')).toBe('uk-tag-21');

    expect(kindleLink.dataset.store).toBe('uk');
    const parsedKindle = new URL(kindleLink.href);
    expect(parsedKindle.hostname).toBe('www.amazon.co.uk');
    expect(parsedKindle.searchParams.get('k')).toBe(`${nsmBook.search} kindle`);
    expect(parsedKindle.searchParams.get('tag')).toBe('uk-tag-21');
  });

  it('leaves build-time links untouched when the detected store has no configured tag', () => {
    const initialHref = `https://www.amazon.es/dp/${watch.asin}?tag=jramosg-20`;
    const watchLink = makeFakeLink({
      href: initialHref,
      asin: watch.asin,
      store: 'es',
    });
    const fakeRoot = {
      querySelectorAll: () => [watchLink],
    } as unknown as ParentNode;

    const store = localizeAmazonLinks({
      languages: ['en-AU'],
      timeZone: 'Australia/Sydney',
      tags: { es: 'jramosg-20' },
      root: fakeRoot,
    });

    expect(store).toBeNull();
    expect(watchLink.href).toBe(initialHref);
    expect(watchLink.dataset.store).toBe('es');
  });
});

describe('Amazon Associate Section 5 disclosures', () => {
  it('provides a localized disclosure mentioning Amazon for all seven locales', () => {
    for (const locale of locales) {
      const text = getAmazonDisclosure(locale);
      expect(text).toBe(amazonDisclosure[locale]);
      expect(text.length).toBeGreaterThan(20);
      expect(text).toMatch(/Amazon/i);
    }
    expect(getAmazonDisclosure('en')).toContain(
      'As an Amazon Associate I earn from qualifying purchases.',
    );
  });
});
