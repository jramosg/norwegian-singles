import { describe, expect, it } from 'vitest';
import {
  books,
  gear,
  getOrderedRecommendations,
  type Book,
  type RecommendationTopic,
} from '../affiliate';
import { engagementCopy } from '../../i18n/engagement';
import type { Locale } from '../../types';

const allLocales: Locale[] = ['en', 'es', 'ko', 'de', 'fr', 'it', 'pt-BR'];

const allTopics: RecommendationTopic[] = [
  'default',
  'books-nsm',
  'books-bakken',
  'watches',
  'hr',
];

describe('affiliate recommendations', () => {
  it('preserves the default 9-item catalog order when topic is omitted or default', () => {
    const defaultKeys = [
      ...gear.map((item) => item.key),
      ...books.map((item) => item.key),
    ];

    expect(getOrderedRecommendations().map((entry) => entry.item.key)).toEqual(
      defaultKeys,
    );
    expect(
      getOrderedRecommendations('default').map((entry) => entry.item.key),
    ).toEqual(defaultKeys);
  });

  it('reorders all 9 catalog items per topic without dropping or duplicating entries', () => {
    const expectedKeys = [
      ...gear.map((item) => item.key),
      ...books.map((item) => item.key),
    ].sort();

    for (const topic of allTopics) {
      const ordered = getOrderedRecommendations(topic);
      expect(ordered).toHaveLength(9);
      expect(ordered.map((entry) => entry.item.key).sort()).toEqual(
        expectedKeys,
      );
    }

    expect(
      getOrderedRecommendations('books-nsm')
        .slice(0, 2)
        .map((e) => e.item.key),
    ).toEqual(['nsm', 'bakken']);

    expect(
      getOrderedRecommendations('books-bakken')
        .slice(0, 2)
        .map((e) => e.item.key),
    ).toEqual(['bakken', 'nsm']);

    expect(
      getOrderedRecommendations('watches')
        .slice(0, 3)
        .map((e) => e.item.key),
    ).toEqual(['coros-pace4', 'garmin-fr265', 'garmin-fr165']);

    expect(
      getOrderedRecommendations('hr')
        .slice(0, 4)
        .map((e) => e.item.key),
    ).toEqual(['polar-h10', 'coospo', 'coros', 'garmin-hrm']);
  });

  it('does not mutate the exported gear or books arrays', () => {
    const initialGearOrder = gear.map((item) => item.key);
    const initialBookOrder = books.map((item) => item.key);

    const ordered = getOrderedRecommendations('books-bakken');
    ordered.reverse();

    expect(gear.map((item) => item.key)).toEqual(initialGearOrder);
    expect(books.map((item) => item.key)).toEqual(initialBookOrder);
  });

  it('omits kindleLink for bakken while keeping nsm kindleLink intact', () => {
    const nsm = books.find((b) => b.key === 'nsm');
    const bakken = books.find((b) => b.key === 'bakken');

    expect(nsm?.link).toBeTruthy();
    expect(nsm?.kindleLink).toBeTruthy();

    expect(bakken?.link).toBeTruthy();
    expect(bakken?.kindleLink).toBeUndefined();

    const bakkenWithKindle: Book = {
      ...bakken!,
      kindleLink: 'https://link.amazon/example-kindle',
    };
    expect(bakkenWithKindle.kindleLink).toBe(
      'https://link.amazon/example-kindle',
    );
  });

  it('defines localized nsm and bakken book copy for all 7 locales', () => {
    for (const locale of allLocales) {
      for (const bookKey of ['nsm', 'bakken'] as const) {
        const copy = engagementCopy[locale].books[bookKey];
        expect(copy.title.trim().length).toBeGreaterThan(0);
        expect(copy.text.trim().length).toBeGreaterThan(0);
        expect(copy.paperback.trim().length).toBeGreaterThan(0);
        expect(copy.kindle.trim().length).toBeGreaterThan(0);
        expect(copy.paid.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
