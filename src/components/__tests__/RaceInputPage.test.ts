import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const raceInputPageSource = readFileSync(
  new URL('../RaceInputPage.astro', import.meta.url),
  'utf8',
);

const landingPageSource = readFileSync(
  new URL('../LandingPage.astro', import.meta.url),
  'utf8',
);

describe('RaceInputPage calculator hydration', () => {
  it('defers TrainingForm hydration with client:visible and 200px rootMargin', () => {
    const trainingFormMatch = raceInputPageSource.match(
      /<TrainingForm\b[\s\S]*?\/>/,
    );
    expect(trainingFormMatch).not.toBeNull();

    const trainingFormTag = trainingFormMatch![0];
    expect(trainingFormTag).toMatch(
      /client:visible=\{\{\s*rootMargin:\s*['"]200px['"]\s*,?\s*\}\}/,
    );
    expect(trainingFormTag).not.toContain('client:idle');
    expect(trainingFormTag).not.toContain('client:load');
    expect(trainingFormTag).not.toContain('client:only');
  });

  it('preserves TrainingForm props, calculator anchor link, and SupportCard', () => {
    const trainingFormMatch = raceInputPageSource.match(
      /<TrainingForm\b[\s\S]*?\/>/,
    );
    expect(trainingFormMatch).not.toBeNull();

    const trainingFormTag = trainingFormMatch![0];
    expect(trainingFormTag).toContain('locale={locale}');
    expect(trainingFormTag).toContain('initialValues={{');

    expect(raceInputPageSource).toContain('href="#calculator"');
    expect(raceInputPageSource).toContain('id="calculator"');
    expect(raceInputPageSource).toContain(
      '<SupportCard locale={locale} placement="race-page" />',
    );
  });

  it('keeps LandingPage TrainingForm hydrated with client:load', () => {
    const landingFormMatch = landingPageSource.match(
      /<TrainingForm\b[\s\S]*?\/>/,
    );
    expect(landingFormMatch).not.toBeNull();
    expect(landingFormMatch![0]).toContain('client:load');
  });
});
