import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const landingPageSource = readFileSync(
  new URL('../LandingPage.astro', import.meta.url),
  'utf8',
);

const raceInputPageSource = readFileSync(
  new URL('../RaceInputPage.astro', import.meta.url),
  'utf8',
);

const retestSignupSource = readFileSync(
  new URL('../RetestSignup.astro', import.meta.url),
  'utf8',
);

describe('SupportCard and RetestSignup ordering and wiring', () => {
  it('orders SupportCard above RetestSignup in LandingPage.astro and wires live + default plan URLs', () => {
    const supportIndex = landingPageSource.indexOf(
      '<SupportCard locale={locale} placement="landing" />',
    );
    const retestIndex = landingPageSource.indexOf('<RetestSignup');
    expect(supportIndex).toBeGreaterThan(-1);
    expect(retestIndex).toBeGreaterThan(-1);
    expect(supportIndex).toBeLessThan(retestIndex);

    expect(landingPageSource).toContain(
      "placement={isSeoLanding ? 'seo-article' : 'homepage'}",
    );
    expect(landingPageSource).toContain('planUrl={defaultPlanUrl}');
    expect(landingPageSource).toContain(
      'planUrlSelector="[data-live-preview-plan-link]"',
    );
  });

  it('orders SupportCard above RetestSignup in RaceInputPage.astro while preserving placements', () => {
    const supportIndex = raceInputPageSource.indexOf(
      '<SupportCard locale={locale} placement="race-page" />',
    );
    const retestIndex = raceInputPageSource.indexOf('<RetestSignup');
    expect(supportIndex).toBeGreaterThan(-1);
    expect(retestIndex).toBeGreaterThan(-1);
    expect(supportIndex).toBeLessThan(retestIndex);

    expect(raceInputPageSource).toContain('placement="race-page"');
    expect(raceInputPageSource).toContain('placement="race-seo"');
    expect(raceInputPageSource).toContain('planUrl={planUrl}');
  });

  it('renders a hidden post-confirmation Buy Me a Coffee cue in RetestSignup.astro with required monetization attributes', () => {
    expect(retestSignupSource).toContain('data-retest-confirmed-support');
    expect(retestSignupSource).toContain(
      'data-monetization-block="retest-confirmed-support"',
    );
    expect(retestSignupSource).toContain('data-placement="retest-confirmed"');
    expect(retestSignupSource).toContain('data-monetization="support"');
    expect(retestSignupSource).toContain('data-item="buy-me-a-coffee"');
    expect(retestSignupSource).toContain('rel="noopener noreferrer"');
    expect(retestSignupSource).toContain("t('support.floatingButton')");
    expect(retestSignupSource).toContain('copy.confirmedSupport');
    expect(retestSignupSource).toContain(
      '.retest-confirmed-support[hidden] {\n    display: none;',
    );
  });
});
