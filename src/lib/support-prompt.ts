export const BUY_ME_A_COFFEE_URL = 'https://buymeacoffee.com/jramosg';
export const SUPPORT_PROMPT_EVENT = 'nsm:support-prompt';

export const SUPPORT_PROMPT_SESSION_KEY = 'nsm-support-prompt-shown';
export const SUPPORT_PROMPT_DISMISSED_KEY = 'nsm-support-prompt-dismissed-at';
export const SUPPORT_PROMPT_SUPPORTED_KEY = 'nsm-support-prompt-supported-at';

/** Suppress re-prompting for 7 days after an explicit dismissal. */
export const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
/** Suppress re-prompting for 30 days after a Buy Me a Coffee click. */
export const SUPPORT_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
/** Brief beat after the triggering action so primary feedback lands first. */
export const SHOW_DELAY_MS = 350;

export type SupportPromptAction =
  | 'intervals_sync'
  | 'calendar_download'
  | 'workout_export'
  | 'intervals_copy'
  | 'plan_share'
  | 'plan_image'
  | 'plan_print'
  | 'vdot_copy';

export const SUPPORT_PROMPT_PLACEMENTS: Record<SupportPromptAction, string> = {
  intervals_sync: 'post-intervals-sync',
  calendar_download: 'post-calendar-download',
  workout_export: 'post-workout-export',
  intervals_copy: 'post-intervals-copy',
  plan_share: 'post-plan-share',
  plan_image: 'post-plan-image',
  plan_print: 'post-plan-print',
  vdot_copy: 'post-vdot-copy',
};

export interface SupportPromptEventDetail {
  action: SupportPromptAction;
}

interface StoragePair {
  local?: Storage | null;
  session?: Storage | null;
}

function getSafeStorage(
  kind: 'localStorage' | 'sessionStorage',
): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window[kind] ?? null;
  } catch {
    return null;
  }
}

function readTimestamp(storage: Storage | null, key: string): number | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeStorage(
  storage: Storage | null,
  key: string,
  value: string,
): void {
  if (!storage) return;
  try {
    storage.setItem(key, value);
  } catch {
    // Private browsing or quota errors must never block the UI.
  }
}

export function isSupportPromptAction(
  value: unknown,
): value is SupportPromptAction {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(SUPPORT_PROMPT_PLACEMENTS, value)
  );
}

/**
 * Checks whether the post-action support prompt is allowed to show right now.
 * Enforces once-per-session, 7-day dismissal cooldown, and 30-day post-click cooldown.
 */
export function isSupportPromptAllowed(
  now = Date.now(),
  storages?: StoragePair,
): boolean {
  const session =
    storages && 'session' in storages
      ? (storages.session ?? null)
      : getSafeStorage('sessionStorage');
  const local =
    storages && 'local' in storages
      ? (storages.local ?? null)
      : getSafeStorage('localStorage');

  try {
    if (session?.getItem(SUPPORT_PROMPT_SESSION_KEY) === '1') {
      return false;
    }
  } catch {
    // Ignore restricted sessionStorage.
  }

  const supportedAt = readTimestamp(local, SUPPORT_PROMPT_SUPPORTED_KEY);
  if (supportedAt !== null && now - supportedAt < SUPPORT_COOLDOWN_MS) {
    return false;
  }

  const dismissedAt = readTimestamp(local, SUPPORT_PROMPT_DISMISSED_KEY);
  if (dismissedAt !== null && now - dismissedAt < DISMISS_COOLDOWN_MS) {
    return false;
  }

  return true;
}

export function markSupportPromptShown(
  session: Storage | null = getSafeStorage('sessionStorage'),
): void {
  writeStorage(session, SUPPORT_PROMPT_SESSION_KEY, '1');
}

export function markSupportPromptDismissed(
  now = Date.now(),
  local: Storage | null = getSafeStorage('localStorage'),
  session: Storage | null = getSafeStorage('sessionStorage'),
): void {
  writeStorage(session, SUPPORT_PROMPT_SESSION_KEY, '1');
  writeStorage(local, SUPPORT_PROMPT_DISMISSED_KEY, String(now));
}

export function markSupportPromptSupported(
  now = Date.now(),
  local: Storage | null = getSafeStorage('localStorage'),
  session: Storage | null = getSafeStorage('sessionStorage'),
): void {
  writeStorage(session, SUPPORT_PROMPT_SESSION_KEY, '1');
  writeStorage(local, SUPPORT_PROMPT_SUPPORTED_KEY, String(now));
}

/**
 * Returns true when a static SupportCard is already prominently visible on screen,
 * so we never stack a floating coffee prompt on top of an on-screen coffee card.
 */
export function isExistingSupportCardVisible(
  root: ParentNode | null = typeof document !== 'undefined' ? document : null,
  viewportHeight = typeof window !== 'undefined' ? window.innerHeight || 0 : 0,
): boolean {
  if (!root || viewportHeight <= 0) return false;
  const cards = root.querySelectorAll<HTMLElement>(
    '[data-monetization-block="support-card"]',
  );
  for (const card of cards) {
    if (card.hidden || card.closest?.('[hidden]')) continue;
    const rect = card.getBoundingClientRect();
    if (rect.height <= 0 || rect.width <= 0) continue;
    const visibleTop = Math.max(0, rect.top);
    const visibleBottom = Math.min(viewportHeight, rect.bottom);
    const visibleHeight = Math.max(0, visibleBottom - visibleTop);
    if (visibleHeight / rect.height >= 0.4) {
      return true;
    }
  }
  return false;
}

/**
 * Emits a post-action value event so the layout-level support prompt can appear
 * once the user has completed a meaningful export, sync, share, or print action.
 */
export function triggerSupportPrompt(action: SupportPromptAction): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<SupportPromptEventDetail>(SUPPORT_PROMPT_EVENT, {
      detail: { action },
    }),
  );
}

/**
 * Binds the layout-level PostActionSupportPrompt element.
 * Handles event scheduling, cooldowns, Escape dismissal, and impression refresh.
 */
export function initSupportPrompt(root: HTMLElement): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const titleEl = root.querySelector<HTMLElement>(
    '[data-support-prompt-title]',
  );
  const ctaLink = root.querySelector<HTMLAnchorElement>(
    '[data-support-prompt-cta]',
  );
  const closeBtn = root.querySelector<HTMLButtonElement>(
    '[data-support-prompt-close]',
  );
  if (!titleEl || !ctaLink || !closeBtn) return () => {};

  let titles: Partial<Record<SupportPromptAction, string>> = {};
  try {
    titles = JSON.parse(root.dataset.titles || '{}') as Partial<
      Record<SupportPromptAction, string>
    >;
  } catch {
    titles = {};
  }

  let delayTimer: number | null = null;
  let hideTimer: number | null = null;
  let enterFrame1: number | null = null;
  let enterFrame2: number | null = null;
  let onHideTransitionEnd: ((event: TransitionEvent) => void) | null = null;
  let supportCardObserver: IntersectionObserver | null = null;
  let isOpen = false;
  let shownInMemory = false;

  const disconnectSupportCardObserver = () => {
    supportCardObserver?.disconnect();
    supportCardObserver = null;
  };

  const clearTimers = () => {
    if (delayTimer !== null) {
      window.clearTimeout(delayTimer);
      delayTimer = null;
    }
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (
      enterFrame1 !== null &&
      typeof window.cancelAnimationFrame === 'function'
    ) {
      window.cancelAnimationFrame(enterFrame1);
      enterFrame1 = null;
    }
    if (
      enterFrame2 !== null &&
      typeof window.cancelAnimationFrame === 'function'
    ) {
      window.cancelAnimationFrame(enterFrame2);
      enterFrame2 = null;
    }
    if (onHideTransitionEnd) {
      root.removeEventListener('transitionend', onHideTransitionEnd);
      onHideTransitionEnd = null;
    }
  };

  const hide = () => {
    clearTimers();
    disconnectSupportCardObserver();
    if (!isOpen && root.hidden) return;
    isOpen = false;
    root.classList.remove('is-open');
    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (reduced) {
      root.hidden = true;
      return;
    }
    const finishHide = () => {
      if (onHideTransitionEnd) {
        root.removeEventListener('transitionend', onHideTransitionEnd);
        onHideTransitionEnd = null;
      }
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
      if (!isOpen) {
        root.hidden = true;
      }
    };
    onHideTransitionEnd = (event: TransitionEvent) => {
      if (event.target === root && event.propertyName === 'opacity') {
        finishHide();
      }
    };
    root.addEventListener('transitionend', onHideTransitionEnd);
    hideTimer = window.setTimeout(finishHide, 240);
  };

  const observeSupportCards = () => {
    disconnectSupportCardObserver();
    if (typeof IntersectionObserver === 'undefined') return;
    const cards = document.querySelectorAll<HTMLElement>(
      '[data-monetization-block="support-card"]',
    );
    if (cards.length === 0) return;

    supportCardObserver = new IntersectionObserver(
      (entries) => {
        if (!isOpen) return;
        for (const entry of entries) {
          const card = entry.target as HTMLElement;
          if (
            !card.hidden &&
            !card.closest?.('[hidden]') &&
            entry.isIntersecting &&
            entry.intersectionRatio >= 0.4
          ) {
            hide();
            return;
          }
        }
      },
      { threshold: [0.4] },
    );
    for (const card of cards) {
      supportCardObserver.observe(card);
    }
  };

  const show = (action: SupportPromptAction) => {
    if (isOpen || shownInMemory) return;
    if (!isSupportPromptAllowed()) return;
    if (isExistingSupportCardVisible()) return;

    const placement = SUPPORT_PROMPT_PLACEMENTS[action];
    const title = titles[action];
    if (!title) return;

    shownInMemory = true;
    markSupportPromptShown();
    titleEl.textContent = title;
    root.dataset.placement = placement;
    ctaLink.dataset.placement = placement;
    delete root.dataset.impressionSeen;

    isOpen = true;
    root.classList.remove('is-open');
    root.hidden = false;
    observeSupportCards();

    const reveal = () => {
      enterFrame1 = null;
      enterFrame2 = null;
      if (!isOpen) return;
      root.classList.add('is-open');
      window.dispatchEvent(new CustomEvent('nsm:monetization-refresh'));
    };

    if (typeof window.requestAnimationFrame === 'function') {
      // Double-rAF guarantees the browser paints the initial off-state before transitioning in.
      enterFrame1 = window.requestAnimationFrame(() => {
        enterFrame1 = null;
        if (!isOpen) return;
        enterFrame2 = window.requestAnimationFrame(reveal);
      });
    } else {
      reveal();
    }
  };

  const onPromptEvent = (event: Event) => {
    const customEvent = event as CustomEvent<SupportPromptEventDetail>;
    const action = customEvent.detail?.action;
    if (!isSupportPromptAction(action)) return;
    if (isOpen || shownInMemory || !isSupportPromptAllowed()) return;

    if (delayTimer !== null) {
      window.clearTimeout(delayTimer);
    }
    delayTimer = window.setTimeout(() => {
      delayTimer = null;
      show(action);
    }, SHOW_DELAY_MS);
  };

  const onDismiss = () => {
    shownInMemory = true;
    markSupportPromptDismissed();
    hide();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && isOpen) {
      onDismiss();
    }
  };

  const onGlobalSupportClick = (event: MouseEvent) => {
    if (event.type === 'click' && event.button !== 0) return;
    if (event.type === 'auxclick' && event.button !== 1) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>(
      '[data-monetization="support"]',
    );
    if (!link) return;
    shownInMemory = true;
    markSupportPromptSupported();
    hide();
  };

  window.addEventListener(SUPPORT_PROMPT_EVENT, onPromptEvent);
  closeBtn.addEventListener('click', onDismiss);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('click', onGlobalSupportClick);
  document.addEventListener('auxclick', onGlobalSupportClick);

  return () => {
    clearTimers();
    disconnectSupportCardObserver();
    window.removeEventListener(SUPPORT_PROMPT_EVENT, onPromptEvent);
    closeBtn.removeEventListener('click', onDismiss);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('click', onGlobalSupportClick);
    document.removeEventListener('auxclick', onGlobalSupportClick);
  };
}
