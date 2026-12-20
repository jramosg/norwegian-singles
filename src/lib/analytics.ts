export type AnalyticsEvent =
  | 'training_form_start'
  | 'training_plan_generate'
  | 'language_change'
  | 'plan_share'
  | 'plan_share_image'
  | 'plan_print'
  | 'monetization_impression'
  | 'affiliate_click'
  | 'support_click'
  | 'truelabs_click';

type AnalyticsPayload = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    dataLayer?: AnalyticsPayload[];
  }
}

// Outbound events use /events/outbound exclusively.
const funnelFields = new Map<AnalyticsEvent, string[]>([
  ['training_form_start', ['raceDistance', 'seoPage']],
  [
    'training_plan_generate',
    ['raceDistance', 'weeklyHours', 'hasMarathonDate', 'seoPage'],
  ],
  ['language_change', ['to']],
  ['plan_share', ['method']],
  ['plan_share_image', ['weeklyHours']],
  ['plan_print', ['tab', 'weeklyHours']],
  ['monetization_impression', ['block', 'placement']],
]);

export function sendBeaconWithFallback(url: string): void {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.sendBeacon === 'function'
  ) {
    try {
      if (navigator.sendBeacon(url)) return;
    } catch {
      // Fall through to fetch keepalive when sendBeacon throws.
    }
  }

  if (typeof fetch !== 'function') return;

  try {
    void fetch(url, {
      method: 'POST',
      keepalive: true,
      credentials: 'omit',
    }).catch(() => {
      // Ignore blocked or failed analytics requests so navigation never breaks.
    });
  } catch {
    // Ignore synchronous fetch errors.
  }
}

export function trackEvent(
  event: AnalyticsEvent,
  payload: AnalyticsPayload = {},
): void {
  if (typeof window === 'undefined') return;

  const detail = { event, ...payload };
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(detail);
  window.dispatchEvent(new CustomEvent('nsm:analytics', { detail }));

  const fields = funnelFields.get(event);
  if (!fields) return;

  const locale =
    payload.locale !== undefined
      ? String(payload.locale)
      : (typeof document !== 'undefined'
          ? document.documentElement?.dataset?.locale
          : undefined) || 'unknown';
  const path =
    payload.path !== undefined
      ? String(payload.path)
      : window.location?.pathname || '/';

  const detailEntries = fields
    .filter((key) => payload[key] !== undefined)
    .map((key) => `${key}=${String(payload[key])}`);

  const params = new URLSearchParams({
    event,
    locale,
    path: path.split(/[?#]/, 1)[0],
  });
  if (detailEntries.length > 0) {
    params.set('detail', detailEntries.join(','));
  }

  sendBeaconWithFallback(`/events/funnel?${params.toString()}`);
}

export function observeMonetizationImpressions(
  root: ParentNode | null = typeof document !== 'undefined' ? document : null,
): () => void {
  if (
    !root ||
    typeof document === 'undefined' ||
    typeof IntersectionObserver === 'undefined'
  ) {
    return () => {};
  }

  const selector = '[data-monetization-block]:not([data-impression-seen])';
  if (root.querySelectorAll<HTMLElement>(selector).length === 0) {
    return () => {};
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        if (
          !entry.isIntersecting ||
          entry.intersectionRatio < 0.5 ||
          document.hidden ||
          el.hidden ||
          el.dataset.impressionSeen
        ) {
          continue;
        }

        el.dataset.impressionSeen = '1';
        observer.unobserve(el);

        trackEvent('monetization_impression', {
          block: el.dataset.monetizationBlock || 'unknown',
          placement: el.dataset.placement || 'unknown',
        });
      }
    },
    { threshold: 0.5 },
  );

  const refresh = () => {
    observer.disconnect();
    if (!document.hidden) {
      root
        .querySelectorAll<HTMLElement>(selector)
        .forEach((el) => observer.observe(el));
    }
  };

  refresh();
  document.addEventListener('visibilitychange', refresh);

  return () => {
    document.removeEventListener('visibilitychange', refresh);
    observer.disconnect();
  };
}
