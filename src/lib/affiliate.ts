/**
 * Locale-aware affiliate product registry.
 *
 * Every product stores a structured 10-character Amazon ASIN (with optional
 * per-locale overrides) instead of opaque SiteStripe short URLs. At build time
 * each locale resolves to its regional Amazon storefront with a configurable
 * Associate tag, while Korean (`ko`) pages route to a local Korean retail
 * fallback (Naver Shopping search or per-item override).
 */

import type { Locale } from '../types';
import type { IconName } from './icons';

export type AmazonLocale = Exclude<Locale, 'ko'>;

export const ASIN_PATTERN = /^[A-Z0-9]{10}$/;

export const DEFAULT_AMAZON_TAG = 'jramosg-20';

export interface AmazonStorefront {
  domain: string;
  envKey: string;
}

export const AMAZON_STOREFRONTS: Record<AmazonLocale, AmazonStorefront> = {
  en: { domain: 'amazon.com', envKey: 'AMAZON_TAG_EN' },
  es: { domain: 'amazon.es', envKey: 'AMAZON_TAG_ES' },
  de: { domain: 'amazon.de', envKey: 'AMAZON_TAG_DE' },
  fr: { domain: 'amazon.fr', envKey: 'AMAZON_TAG_FR' },
  it: { domain: 'amazon.it', envKey: 'AMAZON_TAG_IT' },
  'pt-BR': { domain: 'amazon.com.br', envKey: 'AMAZON_TAG_PT_BR' },
};

export const KOREA_RETAIL_CONFIG = {
  storeName: '네이버 쇼핑',
  domain: 'search.shopping.naver.com',
  searchBaseUrl: 'https://search.shopping.naver.com/search/all',
  searchParam: 'query',
} as const;

/**
 * Full localized Amazon Associates disclosure shared across
 * Recommendations.astro, GearStrip.astro, and BookCard.astro.
 */
export const AFFILIATE_DISCLOSURE: Record<Locale, string> = {
  en: 'As an Amazon Associate I earn from qualifying purchases. You pay the same price.',
  es: 'Como afiliado de Amazon, obtengo ingresos por compras que cumplen los requisitos. Tú pagas el mismo precio.',
  ko: 'Amazon Associates 활동을 통해 적격 구매에서 수수료를 받을 수 있으며 구매 가격은 동일합니다.',
  de: 'Als Amazon-Partner verdiene ich an qualifizierten Verkäufen. Du zahlst denselben Preis.',
  fr: 'En tant que Partenaire Amazon, je réalise un bénéfice sur les achats remplissant les conditions requises. Le prix reste identique pour toi.',
  it: 'In qualità di Affiliato Amazon ricevo un guadagno dagli acquisti idonei. Per te il prezzo non cambia.',
  'pt-BR':
    'Como associado da Amazon, recebo por compras qualificadas. Você paga o mesmo preço.',
};

export interface GearItem {
  key:
    | 'polar-h10'
    | 'coros-pace4'
    | 'garmin-fr265'
    | 'coospo'
    | 'coros'
    | 'garmin-hrm'
    | 'garmin-fr165';
  title: string;
  description: string;
  icon: IconName;
  /** Product photo in src/assets; items without one show their icon. */
  cover?: string;
  /** Canonical 10-character Amazon ASIN. */
  asin: string;
  /** Optional per-locale ASIN overrides for regional catalog differences. */
  localeAsins?: Partial<Record<AmazonLocale, string>>;
  /** Clean search query used for local retail fallbacks (e.g. Korea). */
  searchQuery: string;
  /** Optional direct local Korean retailer URL override. */
  koUrl?: string;
}

export interface Book {
  key: 'nsm' | 'bakken';
  title: string;
  author?: string;
  cover?: string;
  /** Canonical 10-character Amazon ASIN (or ISBN-10). */
  asin: string;
  /** Canonical 10-character Amazon ASIN for the Kindle edition, if available. */
  kindleAsin?: string;
  /** Optional per-locale ASIN overrides for the primary edition. */
  localeAsins?: Partial<Record<AmazonLocale, string>>;
  /** Optional per-locale ASIN overrides for the Kindle edition. */
  kindleLocaleAsins?: Partial<Record<AmazonLocale, string>>;
  /** Clean search query used for local retail fallbacks (e.g. Korea). */
  searchQuery: string;
  /** Optional direct local Korean retailer URL override. */
  koUrl?: string;
  /** Optional direct local Korean ebook URL override. */
  koKindleUrl?: string;
}

export type AffiliateProduct = GearItem | Book;

export interface ResolveAffiliateOptions {
  edition?: 'default' | 'kindle';
  env?: Record<string, string | undefined>;
}

export interface ResolvedAffiliateLink {
  url: string;
  store: 'amazon' | 'korea-local';
  domain: string;
  asin?: string;
  tag?: string;
}

export const gear: GearItem[] = [
  {
    key: 'polar-h10',
    title: 'Polar H10',
    description:
      'Reference chest strap for heart rate accuracy. Bluetooth + ANT+.',
    icon: 'heart-pulse',
    cover: '/polar-h10.jpg',
    asin: 'B07PM54P4N',
    searchQuery: 'Polar H10 심박계',
  },
  {
    key: 'coros-pace4',
    title: 'COROS PACE 4',
    description:
      'Ultralight GPS watch with AMOLED screen and long battery life.',
    icon: 'watch',
    cover: '/coros-pace4.jpg',
    asin: 'B0FYGTCX83',
    searchQuery: 'COROS PACE 4',
  },
  {
    key: 'garmin-fr265',
    title: 'Garmin Forerunner 265',
    description:
      'AMOLED GPS running watch with training readiness and structured workouts.',
    icon: 'watch',
    cover: '/garmin-fr265.jpg',
    asin: 'B0BS1T9J4Y',
    searchQuery: '가민 포러너 265',
  },
  {
    key: 'coospo',
    title: 'COOSPO HR Monitor',
    description:
      'Chest strap with Bluetooth + ANT+. Budget-friendly, accurate heart rate data for every session.',
    icon: 'heart-pulse',
    cover: '/coospo-hrm.jpg',
    asin: 'B0C6KD4Q7L',
    searchQuery: 'COOSPO 심박계',
  },
  {
    key: 'coros',
    title: 'COROS Heart Rate Monitor',
    description:
      'Advanced optical sensor, 80-day battery, auto-wear detection. Premium arm-band HR monitor.',
    icon: 'heart-pulse',
    cover: '/coros-hrm.jpg',
    asin: 'B0FPG31ZFQ',
    searchQuery: 'COROS 심박 암밴드',
  },
  {
    key: 'garmin-hrm',
    title: 'Garmin HRM-200',
    description:
      'Chest strap, water-resistant, washable band, up to 1 year battery. Precise HR for NSM training.',
    icon: 'heart-pulse',
    cover: '/garmin-hrm200.jpg',
    asin: 'B0DQ9KDKT2',
    searchQuery: '가민 HRM 200',
  },
  {
    key: 'garmin-fr165',
    title: 'Garmin Forerunner 165',
    description:
      'Lightweight GPS running watch with AMOLED display, real-time pace, distance and HR data.',
    icon: 'watch',
    cover: '/garmin-fr165.jpg',
    asin: 'B0CT3SGHXL',
    searchQuery: '가민 포러너 165',
  },
];

export const books: Book[] = [
  {
    key: 'nsm',
    title: 'Norwegian Singles Method',
    author: 'James Copeland',
    cover: '/book-nsm.jpg',
    asin: 'B0G4D8438Z',
    // Verified book ASIN; update if a dedicated Kindle-only ASIN is assigned.
    kindleAsin: 'B0G4D8438Z',
    searchQuery: 'Norwegian Singles Method James Copeland',
  },
  {
    key: 'bakken',
    title: 'The Norwegian Method Applied',
    author: 'Marius Bakken, MD',
    cover: '/book-bakken.jpg',
    asin: '8269471100',
    searchQuery: 'The Norwegian Method Applied Marius Bakken',
  },
];

export function isValidAsin(asin: string): boolean {
  return ASIN_PATTERN.test(asin);
}

export function getAffiliateDisclosure(locale: Locale): string {
  return AFFILIATE_DISCLOSURE[locale];
}

function readRuntimeEnv(): Record<string, string | undefined> {
  const importMetaEnv =
    typeof import.meta !== 'undefined' && 'env' in import.meta
      ? (import.meta.env as Record<string, string | undefined>)
      : {};
  const processEnv =
    typeof process !== 'undefined' && process.env
      ? (process.env as Record<string, string | undefined>)
      : {};
  return { ...importMetaEnv, ...processEnv };
}

/**
 * Resolve the Amazon Associate tag for a regional storefront from build-time
 * environment variables, falling back safely to `DEFAULT_AMAZON_TAG`.
 */
export function getAmazonTag(
  locale: AmazonLocale,
  env?: Record<string, string | undefined>,
): string {
  const { envKey } = AMAZON_STOREFRONTS[locale];
  const source = env ?? readRuntimeEnv();
  const configured = source[envKey]?.trim();
  return configured ? configured : DEFAULT_AMAZON_TAG;
}

function buildKoreaSearchUrl(query: string): string {
  const params = new URLSearchParams({
    [KOREA_RETAIL_CONFIG.searchParam]: query,
  });
  return `${KOREA_RETAIL_CONFIG.searchBaseUrl}?${params.toString()}`;
}

function isBook(item: AffiliateProduct): item is Book {
  return 'kindleAsin' in item || item.key === 'nsm' || item.key === 'bakken';
}

/**
 * Resolve a product and locale to a canonical regional Amazon URL or, for
 * Korean (`ko`), a configured local Korean retailer / search fallback URL.
 */
export function resolveAffiliateLink(
  item: AffiliateProduct,
  locale: Locale,
  options: ResolveAffiliateOptions = {},
): ResolvedAffiliateLink {
  const edition = options.edition ?? 'default';

  if (locale === 'ko') {
    const overrideUrl =
      edition === 'kindle' && isBook(item) ? item.koKindleUrl : item.koUrl;
    const url =
      overrideUrl ??
      buildKoreaSearchUrl(
        edition === 'kindle' ? `${item.searchQuery} eBook` : item.searchQuery,
      );
    let domain: string = KOREA_RETAIL_CONFIG.domain;
    try {
      domain = new URL(url).hostname;
    } catch {
      // Keep default Korean retail domain if a custom URL cannot be parsed.
    }
    return {
      url,
      store: 'korea-local',
      domain,
    };
  }

  const storefront = AMAZON_STOREFRONTS[locale];
  const asin =
    edition === 'kindle' && isBook(item)
      ? (item.kindleLocaleAsins?.[locale] ??
        item.kindleAsin ??
        item.localeAsins?.[locale] ??
        item.asin)
      : (item.localeAsins?.[locale] ?? item.asin);
  const tag = getAmazonTag(locale, options.env);
  const url = `https://www.${storefront.domain}/dp/${asin}?tag=${encodeURIComponent(tag)}`;

  return {
    url,
    store: 'amazon',
    domain: storefront.domain,
    asin,
    tag,
  };
}

export function resolveAffiliateUrl(
  item: AffiliateProduct,
  locale: Locale,
  options?: ResolveAffiliateOptions,
): string {
  return resolveAffiliateLink(item, locale, options).url;
}
