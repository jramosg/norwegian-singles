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

describe('SupportCard and RetestSignup template ordering and wiring', () => {
  it('orders SupportCard above RetestSignup and wires data-landing-plan-link in LandingPage.astro', () => {
    const supportIndex = landingPageSource.indexOf(
      '<SupportCard locale={locale} placement="landing" />',
    );
    const retestIndex = landingPageSource.indexOf('<RetestSignup');

    expect(supportIndex).toBeGreaterThan(-1);
    expect(retestIndex).toBeGreaterThan(-1);
    expect(supportIndex).toBeLessThan(retestIndex);
    expect(landingPageSource).toContain(
      'planUrlSelector="[data-landing-plan-link]"',
    );
  });

  it('keeps the sample week uninterrupted and orders SupportCard above RetestSignup in RaceInputPage.astro', () => {
    const sampleWeekIndex = raceInputPageSource.indexOf('class="sample-week"');
    const supportIndex = raceInputPageSource.indexOf(
      '<SupportCard locale={locale} placement="race-page" />',
    );
    const retestIndex = raceInputPageSource.indexOf('<RetestSignup');

    expect(sampleWeekIndex).toBeGreaterThan(-1);
    expect(supportIndex).toBeGreaterThan(-1);
    expect(retestIndex).toBeGreaterThan(-1);
    expect(sampleWeekIndex).toBeLessThan(supportIndex);
    expect(supportIndex).toBeLessThan(retestIndex);
    expect(raceInputPageSource).toContain(
      '<RetestSignup locale={locale} placement="race-seo" planUrl={planUrl} />',
    );
  });

  it('tags the hidden post-signup Buy Me a Coffee block with required monetization and link attributes in RetestSignup.astro', () => {
    expect(retestSignupSource).toContain('data-retest-support');
    expect(retestSignupSource).toContain(
      'data-monetization-block="retest-post-signup-support"',
    );
    expect(retestSignupSource).toContain('data-placement={placement}');
    expect(retestSignupSource).toContain(
      'href="https://buymeacoffee.com/jramosg"',
    );
    expect(retestSignupSource).toContain('target="_blank"');
    expect(retestSignupSource).toContain('rel="noopener noreferrer"');
    expect(retestSignupSource).toContain('data-monetization="support"');
    expect(retestSignupSource).toContain('data-item="buy-me-a-coffee"');
  });
});
