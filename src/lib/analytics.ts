export type AnalyticsEvent =
  | 'training_form_start'
  | 'training_plan_generate'
  | 'live_preview_compute'
  | 'live_preview_tab_switch'
  | 'live_preview_unit_toggle'
  | 'live_preview_cta_click'
  | 'language_change'
  | 'plan_share'
  | 'plan_share_image'
  | 'plan_export'
  | 'plan_print'
  | 'plan_revisit'
  | 'plan_edit'
  | 'resume_banner_click'
  | 'retest_banner_action'
  | 'monetization_impression'
  | 'vdot_calculate'
  | 'vdot_chart_expand'
  | 'vdot_plan_click'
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
  ['live_preview_compute', ['raceDistance', 'weeklyHours', 'unit', 'seoPage']],
  ['live_preview_tab_switch', ['tab', 'subTab', 'isSample', 'seoPage']],
  ['live_preview_unit_toggle', ['unit', 'isSample', 'seoPage']],
  ['live_preview_cta_click', ['tab', 'seoPage']],
  ['language_change', ['to']],
  ['plan_share', ['method']],
  ['plan_share_image', ['weeklyHours']],
  ['plan_export', ['format', 'scope', 'unit']],
  ['plan_print', ['tab', 'weeklyHours']],
  ['plan_revisit', ['ageDaysBucket', 'retestDue']],
  ['plan_edit', ['editType']],
  ['resume_banner_click', ['action', 'retestDue', 'seoPage']],
  ['retest_banner_action', ['action', 'ageDaysBucket']],
  ['monetization_impression', ['block', 'placement']],
  ['vdot_calculate', ['raceDistance', 'unit', 'vdot']],
  ['vdot_chart_expand', ['unit']],
  ['vdot_plan_click', ['raceDistance', 'unit', 'placement']],
]);

export const MONETIZATION_IMPRESSION_THRESHOLDS = [
  0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45,
  0.5,
];

/**
 * Checks whether a monetization block satisfies the 50% visibility threshold,
 * falling back to 50% of viewport height for blocks taller than the viewport.
 */
export function isMonetizationEntryVisible(
  entry: Pick<
    IntersectionObserverEntry,
    'isIntersecting' | 'intersectionRatio'
  > & {
    boundingClientRect?: Pick<DOMRectReadOnly, 'width' | 'height'>;
    intersectionRect?: Pick<DOMRectReadOnly, 'width' | 'height'>;
    rootBounds?: Pick<DOMRectReadOnly, 'width' | 'height'> | null;
  },
): boolean {
  if (!entry.isIntersecting) return false;

  if (
    entry.boundingClientRect &&
    (entry.boundingClientRect.width <= 0 ||
      entry.boundingClientRect.height <= 0)
  ) {
    return false;
  }

  if (entry.intersectionRatio >= 0.5) return true;

  const visibleHeight = entry.intersectionRect?.height ?? 0;
  const viewportHeight =
    entry.rootBounds?.height ||
    (typeof window !== 'undefined' ? window.innerHeight || 0 : 0);

  if (
    visibleHeight <= 0 ||
    viewportHeight <= 0 ||
    visibleHeight < viewportHeight * 0.5
  ) {
    return false;
  }

  if (entry.boundingClientRect) {
    const viewportWidth =
      entry.rootBounds?.width ||
      (typeof window !== 'undefined' ? window.innerWidth || 0 : 0);
    if (
      viewportWidth > 0 &&
      (entry.intersectionRect?.width ?? 0) <
        Math.min(entry.boundingClientRect.width, viewportWidth) * 0.5
    ) {
      return false;
    }
  }

  return true;
}

function isExcludedMonetizationBlock(el: HTMLElement): boolean {
  return (
    el.dataset.monetizationBlock === 'truelabs' ||
    Boolean(el.closest?.('.true-labs'))
  );
}

function isElementHidden(el: HTMLElement): boolean {
  return Boolean(el.hidden || el.closest?.('[hidden]'));
}

/**
 * Observes monetization blocks and emits a single `monetization_impression`
 * event per visible block per page load.
 */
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
  let observer: IntersectionObserver | null = null;

  const ensureObserver = () => {
    if (observer) return observer;
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (
            document.hidden ||
            isElementHidden(el) ||
            isExcludedMonetizationBlock(el) ||
            el.dataset.impressionSeen ||
            !isMonetizationEntryVisible(entry)
          ) {
            continue;
          }

          el.dataset.impressionSeen = '1';
          observer?.unobserve(el);
          trackEvent('monetization_impression', {
            block: el.dataset.monetizationBlock || 'unknown',
            placement: el.dataset.placement || 'unknown',
          });
        }
      },
      { threshold: MONETIZATION_IMPRESSION_THRESHOLDS },
    );
    return observer;
  };

  const refresh = () => {
    const targets = Array.from(
      root.querySelectorAll<HTMLElement>(selector),
    ).filter((el) => !isExcludedMonetizationBlock(el));

    if (targets.length === 0) {
      observer?.disconnect();
      return;
    }

    const activeObserver = ensureObserver();
    activeObserver.disconnect();
    if (document.hidden) return;
    for (const el of targets) {
      activeObserver.observe(el);
    }
  };

  const scheduleRefresh = () => queueMicrotask(refresh);

  refresh();
  document.addEventListener('visibilitychange', refresh);
  if (typeof window !== 'undefined') {
    window.addEventListener?.('nsm:plan-ready', scheduleRefresh);
    window.addEventListener?.('nsm:monetization-refresh', scheduleRefresh);
  }

  return () => {
    document.removeEventListener('visibilitychange', refresh);
    if (typeof window !== 'undefined') {
      window.removeEventListener?.('nsm:plan-ready', scheduleRefresh);
      window.removeEventListener?.('nsm:monetization-refresh', scheduleRefresh);
    }
    observer?.disconnect();
  };
}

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
