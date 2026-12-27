import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { locales } from '../../i18n/ui';
import { gear } from '../../lib/affiliate';

const planRevenueSource = readFileSync(
  new URL('../PlanRevenue.astro', import.meta.url),
  'utf8',
);
const recommendationsSource = readFileSync(
  new URL('../Recommendations.astro', import.meta.url),
  'utf8',
);

describe('Plan page revenue and Recommendations catalog', () => {
  it('omits GearStrip from PlanRevenue while keeping RetestSignup, SupportCard, and Recommendations', () => {
    expect(planRevenueSource).not.toContain('GearStrip');
    expect(planRevenueSource).not.toContain('plan-strip');
    expect(planRevenueSource).toContain(
      '<RetestSignup locale={locale} placement="plan" />',
    );
    expect(planRevenueSource).toContain(
      '<SupportCard locale={locale} placement="plan" />',
    );
    expect(planRevenueSource).toContain(
      '<Recommendations locale={locale} placement="plan" />',
    );
  });

  it('renders PlanRevenue without GearStrip on all localized plan pages', () => {
    for (const locale of locales) {
      const planPageSource = readFileSync(
        new URL(`../../pages/${locale}/plan.astro`, import.meta.url),
        'utf8',
      );
      expect(planPageSource, locale).toContain(
        '<PlanRevenue locale={locale} />',
      );
      expect(planPageSource, locale).not.toContain('GearStrip');
    }
  });

  it('keeps the full gear catalog in Recommendations including COROS PACE 4 and Polar H10', () => {
    expect(recommendationsSource).toContain(
      'const gearItems = gear.map((g) => ({ ...g, photo: productImage(g.cover) }));',
    );
    expect(recommendationsSource).not.toContain('featuredGearKeys');

    const titles = gear.map((item) => item.title);
    expect(titles).toContain('COROS PACE 4');
    expect(titles).toContain('Polar H10');
    expect(titles).toContain('COROS Heart Rate Monitor');
    expect(titles).toContain('Garmin HRM-200');
    expect(titles).toContain('Garmin Forerunner 165');

    for (const item of gear) {
      expect(recommendationsSource).toContain(item.key);
    }
  });
});
