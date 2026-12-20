/**
 * Affiliate product data.
 *
 * Links are Amazon SiteStripe ("Obtener enlace") short links with tag
 * jramosg-20 (verified 2026-10-15). Amazon routes each visitor to their
 * own store: a link created on amazon.com resolves to amazon.es from
 * Spain (checked 2026-11-05), so one link per product is enough.
 */

import type { IconName } from './icons';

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
  link: string;
}

export type BookKey = Book['key'];

export type RecommendationTopic =
  'default' | 'book' | 'bakken' | 'marathon' | 'calculator';

export interface Book {
  key: 'nsm' | 'bakken';
  title: string;
  author?: string;
  cover?: string;
  link: string;
  kindleLink?: string;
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
    link: 'https://link.amazon/B0iKXSYWG',
  },
  {
    key: 'coros-pace4',
    title: 'COROS PACE 4',
    description:
      'Ultralight GPS watch with AMOLED screen and long battery life.',
    icon: 'watch',
    // amazon.es/dp/B0FYGTCX83, verified 2026-11-05
    cover: '/coros-pace4.jpg',
    link: 'https://link.amazon/B07HNDdLd',
  },
  {
    key: 'garmin-fr265',
    title: 'Garmin Forerunner 265',
    description:
      'AMOLED GPS running watch with training readiness and structured workouts.',
    icon: 'watch',
    // amazon.es/dp/B0BS1T9J4Y, verified 2026-11-05
    cover: '/garmin-fr265.jpg',
    link: 'https://link.amazon/B00HeGlMU',
  },
  {
    key: 'coospo',
    title: 'COOSPO HR Monitor',
    description:
      'Chest strap with Bluetooth + ANT+. Budget-friendly, accurate heart rate data for every session.',
    icon: 'heart-pulse',
    cover: '/coospo-hrm.jpg',
    link: 'https://link.amazon/B00o9vUjk',
  },
  {
    key: 'coros',
    title: 'COROS Heart Rate Monitor',
    description:
      'Advanced optical sensor, 80-day battery, auto-wear detection. Premium arm-band HR monitor.',
    icon: 'heart-pulse',
    cover: '/coros-hrm.jpg',
    link: 'https://link.amazon/B0f3Zd8yq',
  },
  {
    key: 'garmin-hrm',
    title: 'Garmin HRM-200',
    description:
      'Chest strap, water-resistant, washable band, up to 1 year battery. Precise HR for NSM training.',
    icon: 'heart-pulse',
    cover: '/garmin-hrm200.jpg',
    link: 'https://link.amazon/B0acBWizW',
  },
  {
    key: 'garmin-fr165',
    title: 'Garmin Forerunner 165',
    description:
      'Lightweight GPS running watch with AMOLED display, real-time pace, distance and HR data.',
    icon: 'watch',
    cover: '/garmin-fr165.jpg',
    link: 'https://link.amazon/B0dKyKxck',
  },
];

export const books: Book[] = [
  {
    key: 'nsm',
    title: 'Norwegian Singles Method',
    author: 'James Copeland',
    cover: '/book-nsm.jpg',
    link: 'https://link.amazon/B07Btl9Zx',
    kindleLink: 'https://link.amazon/B0ab0wFoF',
  },
  {
    key: 'bakken',
    title: 'The Norwegian Method Applied',
    author: 'Marius Bakken, MD',
    cover: '/book-bakken.jpg',
    link: 'https://link.amazon/B0hEe3cFw',
    // kindleLink is optional; omit until a verified Amazon SiteStripe link exists.
  },
];

const topicOrder: Record<
  RecommendationTopic,
  { gear: GearItem['key'][]; books: BookKey[] }
> = {
  default: {
    gear: [
      'polar-h10',
      'coros-pace4',
      'garmin-fr265',
      'coospo',
      'coros',
      'garmin-hrm',
      'garmin-fr165',
    ],
    books: ['nsm', 'bakken'],
  },
  book: {
    gear: [
      'polar-h10',
      'coospo',
      'coros-pace4',
      'coros',
      'garmin-hrm',
      'garmin-fr265',
      'garmin-fr165',
    ],
    books: ['nsm', 'bakken'],
  },
  bakken: {
    gear: [
      'coros-pace4',
      'polar-h10',
      'garmin-fr265',
      'coros',
      'garmin-hrm',
      'coospo',
      'garmin-fr165',
    ],
    books: ['bakken', 'nsm'],
  },
  marathon: {
    gear: [
      'garmin-fr265',
      'coros-pace4',
      'polar-h10',
      'garmin-fr165',
      'garmin-hrm',
      'coros',
      'coospo',
    ],
    books: ['nsm', 'bakken'],
  },
  calculator: {
    gear: [
      'coros-pace4',
      'garmin-fr265',
      'garmin-fr165',
      'polar-h10',
      'coospo',
      'coros',
      'garmin-hrm',
    ],
    books: ['nsm', 'bakken'],
  },
};

function orderByKeys<T extends { key: string }>(
  items: readonly T[],
  preferredKeys: readonly T['key'][],
): T[] {
  const byKey = new Map(items.map((item) => [item.key, item]));
  const ordered: T[] = [];
  const seen = new Set<string>();

  for (const key of preferredKeys) {
    const item = byKey.get(key);
    if (item && !seen.has(key)) {
      ordered.push(item);
      seen.add(key);
    }
  }

  for (const item of items) {
    if (!seen.has(item.key)) {
      ordered.push(item);
      seen.add(item.key);
    }
  }

  return ordered;
}

/**
 * Returns topic-ordered copies of the full gear and book catalogs
 * without mutating the exported arrays.
 */
export function getOrderedRecommendations(
  topic: RecommendationTopic = 'default',
): { gear: GearItem[]; books: Book[] } {
  const order = topicOrder[topic] ?? topicOrder.default;
  return {
    gear: orderByKeys(gear, order.gear),
    books: orderByKeys(books, order.books),
  };
}
