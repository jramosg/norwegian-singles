import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { useMemoryStorage } from '../../../test-utils/storage';
import type { Locale } from '../../../types';
import PlanErrorBoundary from '../PlanErrorBoundary';

const ALL_LOCALES: Locale[] = ['en', 'es', 'ko', 'de', 'fr', 'it', 'pt-BR'];

describe('PlanErrorBoundary', () => {
  useMemoryStorage();

  it('renders children when there is no error', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        PlanErrorBoundary,
        { locale: 'en' },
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
      children: React.createElement('div', null, 'Child'),
    });
    boundary.handleReset();
    expect(localStorage.getItem('nsm-plan-v2')).toBeNull();
  });
});
