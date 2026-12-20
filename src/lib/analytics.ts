export type AnalyticsEvent =
  | 'training_form_start'
  | 'training_plan_generate'
  | 'language_change'
  | 'plan_share'
  | 'plan_share_image'
  | 'plan_print'
  | 'affiliate_click'
  | 'support_click'
  | 'truelabs_click';

type AnalyticsPayload = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    dataLayer?: AnalyticsPayload[];
  }
}

const FUNNEL_EVENTS = new Set<AnalyticsEvent>([
  'training_form_start',
  'training_plan_generate',
  'language_change',
  'plan_share',
  'plan_share_image',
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

  if (!FUNNEL_EVENTS.has(event)) return;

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

  const detailEntries = Object.entries(payload)
    .filter(
      ([key, value]) =>
        key !== 'locale' && key !== 'path' && value !== undefined,
    )
    .map(([key, value]) => `${key}=${String(value)}`);

  const params = new URLSearchParams({
    event,
    locale,
    path,
  });
  if (detailEntries.length > 0) {
    params.set('detail', detailEntries.join(','));
  }

  sendBeaconWithFallback(`/events/funnel?${params.toString()}`);
}
