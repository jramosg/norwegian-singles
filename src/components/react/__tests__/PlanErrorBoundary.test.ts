import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Locale } from '../../../types';
import { getPlanErrorBoundaryCopy } from '../../../i18n/island-copy';
import PlanErrorBoundary from '../PlanErrorBoundary';

const ALL_LOCALES: Locale[] = ['en', 'es', 'ko', 'de', 'fr', 'it', 'pt-BR'];

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('PlanErrorBoundary', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('renders children when there is no error', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        PlanErrorBoundary,
        { locale: 'en', copy: getPlanErrorBoundaryCopy('en') },
        React.createElement('div', null, 'Healthy plan content'),
      ),
    );
    expect(html).toContain('Healthy plan content');
    expect(html).not.toContain('pv-error-card');
  });

  it('transitions to error state via getDerivedStateFromError', () => {
    expect(PlanErrorBoundary.getDerivedStateFromError()).toEqual({
      hasError: true,
    });
  });

  it.each(ALL_LOCALES)(
    'renders localized fallback card with reset link to /%s and no stack traces',
    (locale) => {
      const boundary = new PlanErrorBoundary({
        locale,
        copy: getPlanErrorBoundaryCopy(locale),
        children: React.createElement('div', null, 'Child'),
      });
      boundary.state = { hasError: true };

      const fallback = boundary.render();
      const html = renderToStaticMarkup(fallback as React.ReactElement);

      expect(html).toContain('role="alert"');
      expect(html).toContain(`href="/${locale}"`);
      expect(html).not.toContain('nsm-plan-v2');
      expect(html).not.toContain('Error:');
      expect(html).not.toContain('at ');
    },
  );

  it('clears nsm-plan-v2 when reset action is triggered', () => {
    localStorage.setItem('nsm-plan-v2', '{"broken":true}');
    const boundary = new PlanErrorBoundary({
      locale: 'en',
      copy: getPlanErrorBoundaryCopy('en'),
      children: React.createElement('div', null, 'Child'),
    });
    boundary.handleReset();
    expect(localStorage.getItem('nsm-plan-v2')).toBeNull();
  });
});
