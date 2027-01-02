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
  'book',
  'bakken',
  'marathon',
  'calculator',
];

describe('affiliate recommendations', () => {
  it('preserves the default catalog order when topic is omitted or default', () => {
    const omitted = getOrderedRecommendations();
    const explicitDefault = getOrderedRecommendations('default');

    expect(omitted.gear.map((item) => item.key)).toEqual(
      gear.map((item) => item.key),
    );
    expect(omitted.books.map((item) => item.key)).toEqual(
      books.map((item) => item.key),
    );
    expect(explicitDefault.gear.map((item) => item.key)).toEqual(
      gear.map((item) => item.key),
    );
    expect(explicitDefault.books.map((item) => item.key)).toEqual(
      books.map((item) => item.key),
    );
  });

  it('reorders gear and books per topic while preserving all 9 catalog items', () => {
    const expectedGearKeys = gear.map((item) => item.key).sort();
    const expectedBookKeys = books.map((item) => item.key).sort();

    for (const topic of allTopics) {
      const ordered = getOrderedRecommendations(topic);

      expect(ordered.gear).toHaveLength(7);
      expect(ordered.books).toHaveLength(2);
      expect(ordered.gear.length + ordered.books.length).toBe(9);
      expect(ordered.gear.map((item) => item.key).sort()).toEqual(
        expectedGearKeys,
      );
      expect(ordered.books.map((item) => item.key).sort()).toEqual(
        expectedBookKeys,
      );
    }

    expect(getOrderedRecommendations('bakken').books[0].key).toBe('bakken');
    expect(getOrderedRecommendations('bakken').gear[0].key).toBe('coros-pace4');

    expect(getOrderedRecommendations('book').books[0].key).toBe('nsm');
    expect(
      getOrderedRecommendations('book')
        .gear.slice(0, 2)
        .map((g) => g.key),
    ).toEqual(['polar-h10', 'coospo']);

    expect(
      getOrderedRecommendations('marathon')
        .gear.slice(0, 2)
        .map((g) => g.key),
    ).toEqual(['garmin-fr265', 'coros-pace4']);

    expect(
      getOrderedRecommendations('calculator')
        .gear.slice(0, 3)
        .map((g) => g.key),
    ).toEqual(['coros-pace4', 'garmin-fr265', 'garmin-fr165']);
  });

  it('does not mutate the exported gear or books arrays', () => {
    const initialGearOrder = gear.map((item) => item.key);
    const initialBookOrder = books.map((item) => item.key);

    const ordered = getOrderedRecommendations('bakken');
    ordered.gear.reverse();
    ordered.books.reverse();

    expect(gear.map((item) => item.key)).toEqual(initialGearOrder);
    expect(books.map((item) => item.key)).toEqual(initialBookOrder);
  });

  it('supports optional kindleLink for bakken while keeping nsm kindleLink intact', () => {
    const nsm = books.find((b) => b.key === 'nsm');
    const bakken = books.find((b) => b.key === 'bakken');

    expect(nsm?.link).toBeTruthy();
    expect(nsm?.kindleLink).toBeTruthy();

    expect(bakken?.link).toBeTruthy();
    expect(
      bakken?.kindleLink === undefined || typeof bakken.kindleLink === 'string',
    ).toBe(true);

    // Optional kindleLink can be supplied cleanly on the Book contract.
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
