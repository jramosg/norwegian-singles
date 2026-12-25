import type { Locale } from '../types';

export const BUY_ME_A_COFFEE_BASE_URL = 'https://buymeacoffee.com/jramosg';

/**
 * Builds a Buy Me a Coffee support link with consistent UTM attribution
 * distinguishing placement (`utm_campaign`) and locale (`utm_content`).
 */
export function buildSupportUrl(placement: string, locale: Locale): string {
  const url = new URL(BUY_ME_A_COFFEE_BASE_URL);
  url.searchParams.set('utm_source', 'norwegian-singles');
  url.searchParams.set('utm_medium', 'web');
  url.searchParams.set('utm_campaign', placement);
  url.searchParams.set('utm_content', locale);
  return url.toString();
}
