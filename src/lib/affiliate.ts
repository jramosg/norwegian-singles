/**
 * Affiliate product catalog and regional Amazon store URL builders.
 *
 * Amazon Associates Operating Agreement Schedule 1 scopes qualifying
 * commissions to each regional store. Links are built directly on
 * `https://www.amazon.<tld>` (verified `/dp/<asin>` when available for
 * that store, or `/s?k=<query>` search otherwise) using only stores with
 * a configured tag in `AMAZON_TAGS`.
 *
 * Enrolling in each regional Associates Program and adding its real tag
 * to `AMAZON_TAGS` is a manual step outside code. Until a regional tag
 * is configured, links fall back cleanly to `PRIMARY_AMAZON_STORE` so no
 * broken or untagged URL is ever emitted.
 */

import type { Locale } from '../types';
import type { IconName } from './icons';

export type AmazonStore =
  'us' | 'es' | 'uk' | 'ca' | 'au' | 'de' | 'fr' | 'it' | 'br';

export const AMAZON_DOMAINS: Record<AmazonStore, string> = {
  us: 'amazon.com',
  es: 'amazon.es',
  uk: 'amazon.co.uk',
  ca: 'amazon.ca',
  au: 'amazon.com.au',
  de: 'amazon.de',
  fr: 'amazon.fr',
  it: 'amazon.it',
  br: 'amazon.com.br',
};

/**
 * Associates tags by regional Amazon store.
 *
 * Add each store's tag here after enrolling in its regional Amazon
 * Associates Program (e.g., `us: 'yourtag-20'`, `uk: 'yourtag-21'`).
 * Stores without a configured tag fall back to `PRIMARY_AMAZON_STORE`.
 */
export const AMAZON_TAGS: Partial<Record<AmazonStore, string>> = {
  es: 'jramosg-20',
};

/** Primary configured store used as fallback when a regional tag is absent. */
export const PRIMARY_AMAZON_STORE: AmazonStore = 'es';

/**
 * Build-time default Amazon store for each supported Astro locale.
 * South Korea has no local Amazon Associates Program, so `ko` explicitly
 * targets `us` (`amazon.com`), falling back to `PRIMARY_AMAZON_STORE`
 * until a US tag is configured.
 */
export const LOCALE_DEFAULT_STORE: Record<Locale, AmazonStore> = {
  en: 'us',
  es: 'es',
  ko: 'us',
  de: 'de',
  fr: 'fr',
  it: 'it',
  'pt-BR': 'br',
};

export interface AmazonProduct {
  key: string;
  /** Verified Amazon.es ASIN (used for direct `/dp/<asin>` on amazon.es). */
  asin: string;
  /** Optional verified ASINs for other regional stores. */
  asins?: Partial<Record<AmazonStore, string>>;
  /** Product search query used when a store has no verified ASIN. */
  search: string;
  /** Optional verified Kindle ASINs by store. */
  kindleAsins?: Partial<Record<AmazonStore, string>>;
  /** Optional custom Kindle search query. */
  kindleSearch?: string;
}

export interface GearItem extends AmazonProduct {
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
}

export interface Book extends AmazonProduct {
  key: 'nsm' | 'bakken';
  title: string;
  author?: string;
  cover?: string;
  hasKindle?: boolean;
}

export const gear: GearItem[] = [
  {
    key: 'polar-h10',
    title: 'Polar H10',
    description:
      'Reference chest strap for heart rate accuracy. Bluetooth + ANT+.',
    icon: 'heart-pulse',
    // amazon.es/dp/B07PM54P4N, verified 2026-11-05
    cover: '/polar-h10.jpg',
    asin: 'B07PM54P4N',
    search: 'Polar H10 heart rate monitor chest strap',
  },
  {
    key: 'coros-pace4',
    title: 'COROS PACE 4',
    description:
      'Ultralight GPS watch with AMOLED screen and long battery life.',
    icon: 'watch',
    // amazon.es/dp/B0FYGTCX83, verified 2026-11-05
    cover: '/coros-pace4.jpg',
    asin: 'B0FYGTCX83',
    search: 'COROS PACE 4 GPS running watch',
  },
  {
    key: 'garmin-fr265',
    title: 'Garmin Forerunner 265',
    description:
      'AMOLED GPS running watch with training readiness and structured workouts.',
    icon: 'watch',
    // amazon.es/dp/B0BS1T9J4Y, verified 2026-11-05
    cover: '/garmin-fr265.jpg',
    asin: 'B0BS1T9J4Y',
    search: 'Garmin Forerunner 265',
  },
  {
    key: 'coospo',
    title: 'COOSPO HR Monitor',
    description:
      'Chest strap with Bluetooth + ANT+. Budget-friendly, accurate heart rate data for every session.',
    icon: 'heart-pulse',
    cover: '/coospo-hrm.jpg',
    asin: 'B0C6KD4Q7L',
    search: 'COOSPO heart rate monitor chest strap',
  },
  {
    key: 'coros',
    title: 'COROS Heart Rate Monitor',
    description:
      'Advanced optical sensor, 80-day battery, auto-wear detection. Premium arm-band HR monitor.',
    icon: 'heart-pulse',
    cover: '/coros-hrm.jpg',
    asin: 'B0FPG31ZFQ',
    search: 'COROS heart rate monitor',
  },
  {
    key: 'garmin-hrm',
    title: 'Garmin HRM-200',
    description:
      'Chest strap, water-resistant, washable band, up to 1 year battery. Precise HR for NSM training.',
    icon: 'heart-pulse',
    cover: '/garmin-hrm200.jpg',
    asin: 'B0DQ9KDKT2',
    search: 'Garmin HRM 200',
  },
  {
    key: 'garmin-fr165',
    title: 'Garmin Forerunner 165',
    description:
      'Lightweight GPS running watch with AMOLED display, real-time pace, distance and HR data.',
    icon: 'watch',
    cover: '/garmin-fr165.jpg',
    asin: 'B0CT3SGHXL',
    search: 'Garmin Forerunner 165',
  },
];

export const books: Book[] = [
  {
    key: 'nsm',
    title: 'Norwegian Singles Method',
    author: 'James Copeland',
    cover: '/book-nsm.jpg',
    asin: 'B0G4D8438Z',
    search: 'NSM Subthreshold Running Kept Simple James Copeland',
    hasKindle: true,
  },
  {
    key: 'bakken',
    title: 'The Norwegian Method Applied',
    author: 'Marius Bakken, MD',
    cover: '/book-bakken.jpg',
    asin: '8269471100',
    search: 'The Norwegian Method Applied Marius Bakken',
  },
];

export interface AmazonUrlOptions {
  kindle?: boolean;
  tags?: Partial<Record<AmazonStore, string>>;
}

export function defaultStoreForLocale(locale: Locale): AmazonStore {
  return LOCALE_DEFAULT_STORE[locale];
}

export function resolveConfiguredStore(
  preferredStore: AmazonStore,
  tags: Partial<Record<AmazonStore, string>> = AMAZON_TAGS,
): AmazonStore {
  if (tags[preferredStore]?.trim()) {
    return preferredStore;
  }
  if (tags[PRIMARY_AMAZON_STORE]?.trim()) {
    return PRIMARY_AMAZON_STORE;
  }
  const configured = (Object.keys(tags) as AmazonStore[]).find((store) =>
    Boolean(tags[store]?.trim()),
  );
  return configured ?? PRIMARY_AMAZON_STORE;
}

/**
 * Build an explicit direct Amazon URL for `store`, or `null` when `store`
 * has no configured Associate tag in `tags`.
 *
 * Uses `/dp/<asin>?tag=<tag>` when a verified ASIN exists for that store
 * and format, or `/s?k=<query>&tag=<tag>` otherwise.
 */
export function amazonUrl(
  store: AmazonStore,
  product: Pick<
    AmazonProduct,
    'asin' | 'asins' | 'search' | 'kindleAsins' | 'kindleSearch'
  >,
  options: AmazonUrlOptions = {},
): string | null {
  const { kindle = false, tags = AMAZON_TAGS } = options;
  const tag = tags[store]?.trim();
  if (!tag) return null;

  const domain = AMAZON_DOMAINS[store];
  const verifiedAsin = kindle
    ? product.kindleAsins?.[store]
    : (product.asins?.[store] ?? (store === 'es' ? product.asin : undefined));

  if (verifiedAsin) {
    const params = new URLSearchParams({ tag });
    return `https://www.${domain}/dp/${verifiedAsin}?${params.toString()}`;
  }

  const query = kindle
    ? (product.kindleSearch ?? `${product.search} kindle`)
    : product.search;
  const params = new URLSearchParams({ k: query, tag });
  return `https://www.${domain}/s?${params.toString()}`;
}

export interface ResolvedAmazonLink {
  url: string;
  store: AmazonStore;
}

/**
 * Resolve a build-time Amazon URL and store code for `locale`, falling
 * back cleanly to the configured primary store when the locale's regional
 * Associate tag is not yet configured.
 */
export function resolveAmazonLink(
  locale: Locale,
  product: Pick<
    AmazonProduct,
    'asin' | 'asins' | 'search' | 'kindleAsins' | 'kindleSearch'
  >,
  options: AmazonUrlOptions = {},
): ResolvedAmazonLink {
  const { kindle = false, tags = AMAZON_TAGS } = options;
  const preferredStore = defaultStoreForLocale(locale);
  const store = resolveConfiguredStore(preferredStore, tags);
  const url = amazonUrl(store, product, { kindle, tags });
  if (!url) {
    throw new Error(
      `No Amazon Associate tag configured for store "${store}" or fallback "${PRIMARY_AMAZON_STORE}".`,
    );
  }
  return { url, store };
}
