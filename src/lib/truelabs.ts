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
          entry.intersectionRatio < 0.5 ||
          document.hidden ||
          card.hidden ||
          link.dataset.seen
        )
          continue;
        link.dataset.seen = '1';
        observer.unobserve(link);
        const params = new URLSearchParams({
          type: 'truelabs_view',
          placement: link.dataset.placement!,
          item: link.dataset.item!,
          locale,
        });
        navigator.sendBeacon?.(`/events/outbound?${params}`);
      }
    },
    { threshold: 0.5 },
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
