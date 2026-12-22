import {
  MONETIZATION_IMPRESSION_THRESHOLDS,
  isMonetizationEntryVisible,
  sendBeaconWithFallback,
} from './analytics';

const dismissed = 'nsm-truelabs-dismissed';

export function shouldShowTrueLabs() {
  try {
    return localStorage.getItem(dismissed) !== '1';
  } catch {
    // Don't repeatedly promote the apps if a dismissal can't be remembered.
    return false;
  }
}

export function dismissTrueLabs() {
  try {
    localStorage.setItem(dismissed, '1');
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
        .querySelectorAll('a[data-item]:not([data-seen])')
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
