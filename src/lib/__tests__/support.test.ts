import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { locales } from '../../i18n/ui';
import {
  buildBuyMeACoffeeUrl,
  dismissGratitude,
  GRATITUDE_COPY,
  GRATITUDE_DISMISSED_KEY,
  GRATITUDE_PLACEMENT,
  isGratitudeDismissed,
} from '../support';

const originalWindow = globalThis.window;

afterEach(() => {
  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

describe('buildBuyMeACoffeeUrl', () => {
  it('appends consistent UTM parameters for placement and locale', () => {
    for (const locale of locales) {
      const url = new URL(buildBuyMeACoffeeUrl('plan-post-share', locale));
      expect(`${url.origin}${url.pathname}`).toBe(
        'https://buymeacoffee.com/jramosg',
      );
      expect(url.searchParams.get('utm_source')).toBe('norwegian-singles');
      expect(url.searchParams.get('utm_medium')).toBe('web');
      expect(url.searchParams.get('utm_campaign')).toBe('plan-post-share');
      expect(url.searchParams.get('utm_content')).toBe(locale);
    }
  });

  it('distinguishes placements in utm_campaign', () => {
    const placements = [
      'header',
      'mobile-menu',
      'footer',
      'plan',
      'landing',
      'books-plan',
      'vdot-chart',
      'live-preview',
      'plan-post-share',
      'plan-post-image',
    ];
    for (const placement of placements) {
      const url = new URL(buildBuyMeACoffeeUrl(placement, 'en'));
      expect(url.searchParams.get('utm_campaign')).toBe(placement);
    }
  });
});

describe('GRATITUDE_COPY and GRATITUDE_PLACEMENT', () => {
  it('provides distinct placements for share and image gratitude triggers', () => {
    expect(GRATITUDE_PLACEMENT.share).toBe('plan-post-share');
    expect(GRATITUDE_PLACEMENT.image).toBe('plan-post-image');
    expect(GRATITUDE_PLACEMENT.share).not.toBe(GRATITUDE_PLACEMENT.image);
  });

  it('provides non-empty contextual copy for all seven locales', () => {
    for (const locale of locales) {
      const copy = GRATITUDE_COPY[locale];
      expect(copy.share.trim(), `${locale}.share`).not.toBe('');
      expect(copy.image.trim(), `${locale}.image`).not.toBe('');
      expect(copy.dismiss.trim(), `${locale}.dismiss`).not.toBe('');
      expect(copy.share, locale).not.toBe(copy.image);
    }
  });
});

describe('gratitude session dismissal', () => {
  it('persists dismissal in sessionStorage for the current session', () => {
    const store = new Map<string, string>();
    (globalThis as { window?: unknown }).window = {
      sessionStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
    };

    expect(isGratitudeDismissed()).toBe(false);
    dismissGratitude();
    expect(store.get(GRATITUDE_DISMISSED_KEY)).toBe('1');
    expect(isGratitudeDismissed()).toBe(true);
  });

  it('handles blocked sessionStorage without throwing', () => {
    (globalThis as { window?: unknown }).window = {
      sessionStorage: {
        getItem: () => {
          throw new Error('Blocked');
        },
        setItem: () => {
          throw new Error('Blocked');
        },
      },
    };

    expect(isGratitudeDismissed()).toBe(false);
    expect(() => dismissGratitude()).not.toThrow();
  });
});

describe('sitewide Buy Me a Coffee links and PlanRevenue order', () => {
  const supportFiles = [
    '../../components/Header.astro',
    '../../components/Footer.astro',
    '../../components/SupportCard.astro',
    '../../components/Recommendations.astro',
    '../../components/VdotPage.astro',
    '../../components/react/LivePreview.tsx',
    '../../components/react/PlanViewer.tsx',
  ];

  it('uses buildBuyMeACoffeeUrl with no bare buymeacoffee hrefs remaining', () => {
    for (const relPath of supportFiles) {
      const source = readFileSync(new URL(relPath, import.meta.url), 'utf8');
      expect(source, relPath).toContain('buildBuyMeACoffeeUrl(');
      expect(source, relPath).not.toContain('https://buymeacoffee.com/jramosg');
      expect(source, relPath).toContain('data-monetization="support"');
      expect(source, relPath).toContain('data-item="buy-me-a-coffee"');
    }
  });

  it('only triggers PlanViewer gratitude on share and image export with distinct placements', () => {
    const planViewer = readFileSync(
      new URL('../../components/react/PlanViewer.tsx', import.meta.url),
      'utf8',
    );
    expect(planViewer).toContain("revealGratitude('share')");
    expect(planViewer).toContain("revealGratitude('image')");
    expect(planViewer).not.toContain("revealGratitude('tab')");
    expect(planViewer).toContain('GRATITUDE_PLACEMENT[gratitudeTrigger]');
    expect(planViewer).not.toContain('data-placement="plan-viewer"');
  });

  it('preserves GearStrip, RetestSignup, then SupportCard order in PlanRevenue.astro', () => {
    const planRevenue = readFileSync(
      new URL('../../components/PlanRevenue.astro', import.meta.url),
      'utf8',
    );
    const gearIdx = planRevenue.indexOf('<GearStrip');
    const retestIdx = planRevenue.indexOf('<RetestSignup');
    const supportIdx = planRevenue.indexOf('<SupportCard');
    expect(gearIdx).toBeGreaterThan(-1);
    expect(retestIdx).toBeGreaterThan(gearIdx);
    expect(supportIdx).toBeGreaterThan(retestIdx);
  });
});
