import {
  MONETIZATION_IMPRESSION_THRESHOLDS,
  isMonetizationEntryVisible,
  sendBeaconWithFallback,
} from './analytics';

const dismissed = 'nsm-truelabs-dismissed';
export const TRUELABS_DISMISS_TTL_MS = 30 * 86400 * 1000;

export function shouldShowTrueLabs() {
  try {
    const raw = localStorage.getItem(dismissed);
    if (!raw) return true;
    const expiresAt = Number(raw);
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      try {
        localStorage.removeItem?.(dismissed);
      } catch {
        // Ignore cleanup errors when storage is read-only.
      }
      return true;
    }
    return false;
  } catch {
    // Fail open when storage is unavailable or blocked.
    return true;
  }
}

export function dismissTrueLabs() {
  try {
    localStorage.setItem(
      dismissed,
      String(Date.now() + TRUELABS_DISMISS_TTL_MS),
    );
  } catch {
    // The card is still dismissed for the current page.
  }
}

// One impression per link per page, including cards restored from the back cache.
export function observeLinks(card: HTMLElement, locale: string) {
  if (typeof IntersectionObserver === 'undefined') return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const link = entry.target as HTMLAnchorElement;
        if (
          document.hidden ||
          card.hidden ||
          Boolean(card.closest?.('[hidden]')) ||
          Boolean(link.dataset.seen) ||
          !isMonetizationEntryVisible(entry)
        )
          continue;
        link.dataset.seen = '1';
        observer.unobserve(link);
        const placement = link.dataset.placement || 'unknown';
        const item = link.dataset.item || 'unknown';
        const rawPath =
          (typeof window !== 'undefined'
            ? window.location?.pathname
            : undefined) || '/';
        const path = rawPath.split(/[?#]/, 1)[0];
        const params = new URLSearchParams({
          event: 'monetization_impression',
          locale,
          path,
          detail: `block=truelabs,placement=${placement},item=${item}`,
        });
        sendBeaconWithFallback(`/events/funnel?${params.toString()}`);
      }
    },
    { threshold: MONETIZATION_IMPRESSION_THRESHOLDS },
  );
  function refresh() {
    observer.disconnect();
    if (!document.hidden) {
      card
        .querySelectorAll(
          'a[data-monetization="truelabs"][data-item]:not([data-seen])',
        )
        .forEach((link) => observer.observe(link));
    }
  }
  refresh();
  document.addEventListener('visibilitychange', refresh);
  return () => {
    document.removeEventListener('visibilitychange', refresh);
    observer.disconnect();
  };
}
