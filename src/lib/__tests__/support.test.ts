import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { locales, t } from '../../i18n/ui';
import { BUY_ME_A_COFFEE_BASE_URL, buildSupportUrl } from '../support';

describe('buildSupportUrl', () => {
  it('appends required UTM parameters for placement and locale across all locales', () => {
    const placements = [
      'header',
      'mobile-menu',
      'footer',
      'landing',
      'plan',
      'vdot-results',
      'books-plan',
      'plan-post-share',
      'plan-post-export',
    ];

    for (const locale of locales) {
      for (const placement of placements) {
        const href = buildSupportUrl(placement, locale);
        const parsed = new URL(href);
        expect(`${parsed.origin}${parsed.pathname}`).toBe(
          BUY_ME_A_COFFEE_BASE_URL,
        );
        expect(parsed.searchParams.get('utm_source')).toBe('norwegian-singles');
        expect(parsed.searchParams.get('utm_medium')).toBe('web');
        expect(parsed.searchParams.get('utm_campaign')).toBe(placement);
        expect(parsed.searchParams.get('utm_content')).toBe(locale);
      }
    }
  });
});

describe('localized support copy', () => {
  it('provides distinct placement-specific copy for plan, vdot-results, and landing across all seven locales', () => {
    for (const locale of locales) {
      const planMsg = t(locale, 'support.plan.message').trim();
      const planSub = t(locale, 'support.plan.sub').trim();
      const vdotMsg = t(locale, 'support.vdotResults.message').trim();
      const vdotSub = t(locale, 'support.vdotResults.sub').trim();
      const landingMsg = t(locale, 'support.landing.message').trim();
      const landingSub = t(locale, 'support.landing.sub').trim();
      const compact = t(locale, 'support.compactButton').trim();
      const postShare = t(locale, 'support.postSharePrompt').trim();
      const dismiss = t(locale, 'support.dismiss').trim();

      for (const value of [
        planMsg,
        planSub,
        vdotMsg,
        vdotSub,
        landingMsg,
        landingSub,
        compact,
        postShare,
        dismiss,
      ]) {
        expect(value, locale).not.toBe('');
      }

      expect(new Set([planMsg, vdotMsg, landingMsg]).size, locale).toBe(3);
      expect(new Set([planSub, vdotSub, landingSub]).size, locale).toBe(3);
    }
  });
});

describe('support prompt placements and attribution guardrails', () => {
  const componentFiles = [
    '../../components/PlanRevenue.astro',
    '../../components/SupportCard.astro',
    '../../components/Header.astro',
    '../../components/Footer.astro',
    '../../components/Recommendations.astro',
    '../../components/react/PlanViewer.tsx',
  ];

  it('never renders bare buymeacoffee.com links in components', () => {
    for (const relativePath of componentFiles) {
      const source = readFileSync(
        new URL(relativePath, import.meta.url),
        'utf8',
      );
      expect(source, relativePath).not.toContain(
        'href="https://buymeacoffee.com/jramosg"',
      );
      expect(source, relativePath).not.toContain(
        "href='https://buymeacoffee.com/jramosg'",
      );
    }
  });

  it('renders SupportCard first inside .plan-support in PlanRevenue.astro', () => {
    const source = readFileSync(
      new URL('../../components/PlanRevenue.astro', import.meta.url),
      'utf8',
    );
    const supportIdx = source.indexOf('<SupportCard');
    const gearIdx = source.indexOf('<GearStrip');
    const retestIdx = source.indexOf('<RetestSignup');
    expect(supportIdx).toBeGreaterThan(-1);
    expect(gearIdx).toBeGreaterThan(supportIdx);
    expect(retestIdx).toBeGreaterThan(gearIdx);
  });

  it('includes compact mobile header label and #mobile-menu support CTA in Header.astro', () => {
    const source = readFileSync(
      new URL('../../components/Header.astro', import.meta.url),
      'utf8',
    );
    expect(source).toContain('coffee-label-compact');
    expect(source).toContain("t('support.compactButton')");
    expect(source).toContain("buildSupportUrl('header', locale)");
    expect(source).toContain("buildSupportUrl('mobile-menu', locale)");
    expect(source).toContain('data-placement="mobile-menu"');
    expect(source).toContain('data-monetization="support"');
  });
});
