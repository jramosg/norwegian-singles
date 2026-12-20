/**
 * Cookie-free client-side Amazon store router.
 *
 * Refines build-time Amazon links to the visitor's regional store using
 * `navigator.languages` and `Intl.DateTimeFormat().resolvedOptions().timeZone`
 * — only when that store has a configured Associate tag in `AMAZON_TAGS`.
 * No network request, third-party script, or cookie is used.
 */
import {
  AMAZON_TAGS,
  amazonUrl,
  books,
  gear,
  type AmazonStore,
} from './affiliate';

const REGION_STORES: Record<string, AmazonStore> = {
  US: 'us',
  CA: 'ca',
  GB: 'uk',
  IE: 'uk',
  AU: 'au',
  NZ: 'au',
  DE: 'de',
  AT: 'de',
  CH: 'de',
  FR: 'fr',
  IT: 'it',
  ES: 'es',
  BR: 'br',
};

const LANGUAGE_STORES: Record<string, AmazonStore> = {
  de: 'de',
  fr: 'fr',
  it: 'it',
  es: 'es',
};

const CANADA_TIMEZONES =
  /^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Regina|St_Johns|Moncton|Glace_Bay|Goose_Bay|Whitehorse|Yellowknife|Iqaluit|Dawson_Creek|Thunder_Bay)/;

const BRAZIL_TIMEZONES =
  /^America\/(Sao_Paulo|Fortaleza|Recife|Bahia|Belem|Manaus|Cuiaba|Porto_Velho|Rio_Branco|Araguaina|Maceio|Campo_Grande|Boa_Vista|Santarem|Noronha)/;

function storeFromTimeZone(timeZone: string): AmazonStore | null {
  if (!timeZone) return null;
  if (CANADA_TIMEZONES.test(timeZone)) return 'ca';
  if (BRAZIL_TIMEZONES.test(timeZone)) return 'br';
  if (timeZone.startsWith('America/')) return 'us';
  if (timeZone === 'Europe/London' || timeZone === 'Europe/Dublin') return 'uk';
  if (timeZone.startsWith('Australia/') || timeZone === 'Pacific/Auckland') {
    return 'au';
  }
  return null;
}

/**
 * Best guess of the visitor's regional Amazon store from browser language
 * and time zone, or `null` when unclear (including regions without a local
 * Amazon Associates Program such as South Korea).
 */
export function storeFor(
  languages: readonly string[],
  timeZone = '',
): AmazonStore | null {
  for (const language of languages) {
    const region = language.split('-')[1]?.toUpperCase();
    if (region && REGION_STORES[region]) return REGION_STORES[region];
  }
  const language = languages[0]?.split('-')[0]?.toLowerCase() ?? '';
  return LANGUAGE_STORES[language] ?? storeFromTimeZone(timeZone);
}

export interface LocalizeAmazonLinksOptions {
  languages?: readonly string[];
  timeZone?: string;
  tags?: Partial<Record<AmazonStore, string>>;
  root?: ParentNode;
}

/**
 * Refine every `a[data-amazon-asin]` link to the visitor's regional Amazon
 * store when that store has a configured Associate tag in `tags`.
 */
export function localizeAmazonLinks(
  options: LocalizeAmazonLinksOptions = {},
): AmazonStore | null {
  if (typeof document === 'undefined' && !options.root) return null;

  const languages =
    options.languages ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : []
      : []);
  const timeZone =
    options.timeZone ??
    (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
      } catch {
        return '';
      }
    })();
  const tags = options.tags ?? AMAZON_TAGS;

  const store = storeFor(languages, timeZone);
  if (!store || !tags[store]?.trim()) return null;

  const root = options.root ?? document;
  const products = [...gear, ...books];
  root
    .querySelectorAll<HTMLAnchorElement>('a[data-amazon-asin]')
    .forEach((link) => {
      const product = products.find((p) => p.asin === link.dataset.amazonAsin);
      if (!product) return;
      const kindle = link.dataset.amazonFormat === 'kindle';
      const url = amazonUrl(store, product, { kindle, tags });
      if (!url) return;
      link.href = url;
      link.dataset.store = store;
    });

  return store;
}
