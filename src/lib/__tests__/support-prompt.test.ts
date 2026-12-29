import { afterEach, describe, expect, it, vi } from 'vitest';
import { getTranslations, locales } from '../../i18n/ui';
import { blockToChannel } from '../../../scripts/funnel-report.mjs';
import {
  DISMISS_COOLDOWN_MS,
  initSupportPrompt,
  isExistingSupportCardVisible,
  isSupportPromptAction,
  isSupportPromptAllowed,
  markSupportPromptDismissed,
  markSupportPromptShown,
  markSupportPromptSupported,
  SHOW_DELAY_MS,
  SUPPORT_COOLDOWN_MS,
  SUPPORT_PROMPT_DISMISSED_KEY,
  SUPPORT_PROMPT_PLACEMENTS,
  SUPPORT_PROMPT_SESSION_KEY,
  SUPPORT_PROMPT_SUPPORTED_KEY,
  triggerSupportPrompt,
  type SupportPromptAction,
} from '../support-prompt';

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
  };
}

function createThrowingStorage(): Storage {
  const fail = () => {
    throw new Error('Storage disabled');
  };
  return {
    length: 0,
    clear: fail,
    getItem: fail,
    key: fail,
    removeItem: fail,
    setItem: fail,
  };
}

function createClassList() {
  const set = new Set<string>();
  return {
    add: (name: string) => set.add(name),
    remove: (name: string) => set.delete(name),
    contains: (name: string) => set.has(name),
  };
}

class FakeElement {
  dataset: Record<string, string | undefined> = {};
  hidden = false;
  textContent = '';
  classList = createClassList();
  private listeners = new Map<string, Set<EventListener>>();

  addEventListener(type: string, cb: EventListener) {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(cb);
  }

  removeEventListener(type: string, cb: EventListener) {
    this.listeners.get(type)?.delete(cb);
  }

  click() {
    for (const cb of this.listeners.get('click') ?? []) {
      cb({ type: 'click', button: 0, target: this } as unknown as Event);
    }
  }

  closest(selector: string): FakeElement | null {
    if (
      selector === '[data-monetization="support"]' &&
      this.dataset.monetization === 'support'
    ) {
      return this;
    }
    return null;
  }
}

describe('support prompt cooldowns and state', () => {
  it('recognizes all valid prompt actions and maps each to a distinct placement', () => {
    const actions = Object.keys(
      SUPPORT_PROMPT_PLACEMENTS,
    ) as SupportPromptAction[];
    expect(actions).toHaveLength(8);
    expect(new Set(Object.values(SUPPORT_PROMPT_PLACEMENTS)).size).toBe(
      actions.length,
    );
    for (const action of actions) {
      expect(isSupportPromptAction(action)).toBe(true);
      expect(SUPPORT_PROMPT_PLACEMENTS[action]).toMatch(/^post-/);
    }
    expect(isSupportPromptAction('unknown_action')).toBe(false);
    expect(isSupportPromptAction(null)).toBe(false);
  });

  it('enforces once-per-session, 7-day dismiss cooldown, and 30-day support cooldown', () => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    const t0 = 1_700_000_000_000;

    expect(isSupportPromptAllowed(t0, { local, session })).toBe(true);

    // Same-session cap
    markSupportPromptShown(session);
    expect(isSupportPromptAllowed(t0, { local, session })).toBe(false);

    // Fresh session, dismissed -> blocked for 7 days
    const session2 = createMemoryStorage();
    markSupportPromptDismissed(t0, local, session2);
    expect(local.getItem(SUPPORT_PROMPT_DISMISSED_KEY)).toBe(String(t0));
    expect(session2.getItem(SUPPORT_PROMPT_SESSION_KEY)).toBe('1');

    const session3 = createMemoryStorage();
    expect(
      isSupportPromptAllowed(t0 + DISMISS_COOLDOWN_MS - 1000, {
        local,
        session: session3,
      }),
    ).toBe(false);
    expect(
      isSupportPromptAllowed(t0 + DISMISS_COOLDOWN_MS, {
        local,
        session: session3,
      }),
    ).toBe(true);

    // Clicking support -> blocked for 30 days
    markSupportPromptSupported(t0, local, session3);
    expect(local.getItem(SUPPORT_PROMPT_SUPPORTED_KEY)).toBe(String(t0));

    const session4 = createMemoryStorage();
    expect(
      isSupportPromptAllowed(t0 + SUPPORT_COOLDOWN_MS - 1000, {
        local,
        session: session4,
      }),
    ).toBe(false);
    expect(
      isSupportPromptAllowed(t0 + SUPPORT_COOLDOWN_MS, {
        local,
        session: session4,
      }),
    ).toBe(true);
  });

  it('fails open when browser storage throws in private mode', () => {
    const throwing = createThrowingStorage();
    expect(
      isSupportPromptAllowed(Date.now(), {
        local: throwing,
        session: throwing,
      }),
    ).toBe(true);
    expect(() =>
      markSupportPromptDismissed(Date.now(), throwing, throwing),
    ).not.toThrow();
    expect(() =>
      markSupportPromptSupported(Date.now(), throwing, throwing),
    ).not.toThrow();
  });

  it('detects when a static SupportCard is already visible in the viewport', () => {
    const makeRoot = (
      cards: Array<{
        hidden?: boolean;
        closestHidden?: boolean;
        rect: { top: number; bottom: number; width: number; height: number };
      }>,
    ) =>
      ({
        querySelectorAll: () =>
          cards.map((c) => ({
            hidden: c.hidden ?? false,
            closest: (sel: string) =>
              sel === '[hidden]' && c.closestHidden ? {} : null,
            getBoundingClientRect: () => c.rect,
          })),
      }) as unknown as ParentNode;

    expect(
      isExistingSupportCardVisible(
        makeRoot([
          { rect: { top: 500, bottom: 650, width: 600, height: 150 } },
        ]),
        800,
      ),
    ).toBe(true);

    // Off-screen below the fold
    expect(
      isExistingSupportCardVisible(
        makeRoot([
          { rect: { top: 900, bottom: 1050, width: 600, height: 150 } },
        ]),
        800,
      ),
    ).toBe(false);

    // Hidden container (e.g. PlanRevenue before plan ready)
    expect(
      isExistingSupportCardVisible(
        makeRoot([
          {
            closestHidden: true,
            rect: { top: 500, bottom: 650, width: 600, height: 150 },
          },
        ]),
        800,
      ),
    ).toBe(false);
  });
});

describe('initSupportPrompt DOM lifecycle', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function setupDom(options?: {
    supportCardVisible?: boolean;
    reducedMotion?: boolean;
    throwingStorage?: boolean;
    supportCardInDom?: boolean;
  }) {
    const localStorage = options?.throwingStorage
      ? createThrowingStorage()
      : createMemoryStorage();
    const sessionStorage = options?.throwingStorage
      ? createThrowingStorage()
      : createMemoryStorage();
    const winListeners = new Map<string, Set<EventListener>>();
    const docListeners = new Map<string, Set<EventListener>>();
    const dispatched: string[] = [];
    let ioCallback: IntersectionObserverCallback | null = null;
    const supportCardEl = {
      hidden: false,
      closest: () => null,
      getBoundingClientRect: () => ({
        top: options?.supportCardVisible ? 400 : 1200,
        bottom: options?.supportCardVisible ? 560 : 1360,
        width: 640,
        height: 160,
      }),
    };

    class MockIntersectionObserver {
      constructor(cb: IntersectionObserverCallback) {
        ioCallback = cb;
      }
      observe() {}
      disconnect() {}
    }

    const win = {
      localStorage,
      sessionStorage,
      innerHeight: 800,
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      requestAnimationFrame: (cb: FrameRequestCallback) => {
        cb(0);
        return 1;
      },
      cancelAnimationFrame: () => {},
      matchMedia: () => ({ matches: options?.reducedMotion ?? true }),
      addEventListener: (type: string, cb: EventListener) => {
        let set = winListeners.get(type);
        if (!set) {
          set = new Set();
          winListeners.set(type, set);
        }
        set.add(cb);
      },
      removeEventListener: (type: string, cb: EventListener) => {
        winListeners.get(type)?.delete(cb);
      },
      dispatchEvent: (event: Event) => {
        dispatched.push(event.type);
        for (const cb of winListeners.get(event.type) ?? []) {
          cb(event);
        }
        return true;
      },
    };

    const doc = {
      addEventListener: (type: string, cb: EventListener) => {
        let set = docListeners.get(type);
        if (!set) {
          set = new Set();
          docListeners.set(type, set);
        }
        set.add(cb);
      },
      removeEventListener: (type: string, cb: EventListener) => {
        docListeners.get(type)?.delete(cb);
      },
      querySelectorAll: (selector: string) => {
        if (
          selector === '[data-monetization-block="support-card"]' &&
          (options?.supportCardVisible || options?.supportCardInDom)
        ) {
          return [supportCardEl];
        }
        return [];
      },
      fireKeyDown(key: string) {
        for (const cb of docListeners.get('keydown') ?? []) {
          cb({ key } as unknown as Event);
        }
      },
      fireClick(target: FakeElement) {
        for (const cb of docListeners.get('click') ?? []) {
          cb({ type: 'click', button: 0, target } as unknown as Event);
        }
      },
    };

    vi.stubGlobal('window', win);
    vi.stubGlobal('document', doc);
    vi.stubGlobal('Element', FakeElement);
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

    const titleEl = new FakeElement();
    const ctaLink = new FakeElement();
    ctaLink.dataset.monetization = 'support';
    const closeBtn = new FakeElement();

    const root = new FakeElement();
    root.hidden = true;
    root.dataset.titles = JSON.stringify({
      intervals_sync: 'Synced to Intervals.icu. Finding this useful?',
      calendar_download: 'Calendar downloaded. Finding this useful?',
      plan_share: 'Plan link ready. Finding this useful?',
    });
    (
      root as unknown as { querySelector: (sel: string) => FakeElement | null }
    ).querySelector = (sel: string) => {
      if (sel === '[data-support-prompt-title]') return titleEl;
      if (sel === '[data-support-prompt-cta]') return ctaLink;
      if (sel === '[data-support-prompt-close]') return closeBtn;
      return null;
    };

    const cleanup = initSupportPrompt(root as unknown as HTMLElement);
    return {
      root,
      titleEl,
      ctaLink,
      closeBtn,
      localStorage,
      sessionStorage,
      doc,
      dispatched,
      triggerSupportCardIntoView: () => {
        ioCallback?.(
          [
            {
              target: supportCardEl as unknown as Element,
              isIntersecting: true,
              intersectionRatio: 0.5,
            } as IntersectionObserverEntry,
          ],
          {} as IntersectionObserver,
        );
      },
      cleanup,
    };
  }

  it('reveals after a short beat, sets placement, refreshes impressions, and caps to once per session', () => {
    vi.useFakeTimers();
    const {
      root,
      titleEl,
      ctaLink,
      closeBtn,
      localStorage,
      dispatched,
      cleanup,
    } = setupDom();

    triggerSupportPrompt('intervals_sync');
    expect(root.hidden).toBe(true);

    vi.advanceTimersByTime(SHOW_DELAY_MS);
    expect(root.hidden).toBe(false);
    expect(root.classList.contains('is-open')).toBe(true);
    expect(titleEl.textContent).toBe(
      'Synced to Intervals.icu. Finding this useful?',
    );
    expect(root.dataset.placement).toBe('post-intervals-sync');
    expect(ctaLink.dataset.placement).toBe('post-intervals-sync');
    expect(dispatched).toContain('nsm:monetization-refresh');

    // Dismiss via close button
    closeBtn.click();
    expect(root.hidden).toBe(true);
    expect(localStorage.getItem(SUPPORT_PROMPT_DISMISSED_KEY)).toBeTruthy();

    // A second action in the same session does not re-open it
    triggerSupportPrompt('calendar_download');
    vi.advanceTimersByTime(SHOW_DELAY_MS);
    expect(root.hidden).toBe(true);

    cleanup();
  });

  it('dismisses on Escape key and records dismissal cooldown', () => {
    vi.useFakeTimers();
    const { root, doc, localStorage, cleanup } = setupDom();

    triggerSupportPrompt('calendar_download');
    vi.advanceTimersByTime(SHOW_DELAY_MS);
    expect(root.hidden).toBe(false);

    doc.fireKeyDown('Escape');
    expect(root.hidden).toBe(true);
    expect(localStorage.getItem(SUPPORT_PROMPT_DISMISSED_KEY)).toBeTruthy();

    cleanup();
  });

  it('closes and sets 30-day cooldown when any Buy Me a Coffee link is clicked', () => {
    vi.useFakeTimers();
    const { root, ctaLink, doc, localStorage, cleanup } = setupDom();

    triggerSupportPrompt('plan_share');
    vi.advanceTimersByTime(SHOW_DELAY_MS);
    expect(root.hidden).toBe(false);

    doc.fireClick(ctaLink);
    expect(root.hidden).toBe(true);
    expect(localStorage.getItem(SUPPORT_PROMPT_SUPPORTED_KEY)).toBeTruthy();

    cleanup();
  });

  it('skips showing when a static SupportCard is already visible on screen', () => {
    vi.useFakeTimers();
    const { root, cleanup } = setupDom({ supportCardVisible: true });

    triggerSupportPrompt('intervals_sync');
    vi.advanceTimersByTime(SHOW_DELAY_MS);
    expect(root.hidden).toBe(true);

    cleanup();
  });

  it('waits for exit transition before setting hidden when motion is enabled', () => {
    vi.useFakeTimers();
    const { root, closeBtn, cleanup } = setupDom({ reducedMotion: false });

    triggerSupportPrompt('intervals_sync');
    vi.advanceTimersByTime(SHOW_DELAY_MS);
    expect(root.hidden).toBe(false);
    expect(root.classList.contains('is-open')).toBe(true);

    closeBtn.click();
    expect(root.classList.contains('is-open')).toBe(false);
    expect(root.hidden).toBe(false);

    vi.advanceTimersByTime(240);
    expect(root.hidden).toBe(true);

    cleanup();
  });

  it('hides without recording a dismissal when a SupportCard scrolls into view', () => {
    vi.useFakeTimers();
    const { root, localStorage, triggerSupportCardIntoView, cleanup } =
      setupDom({ supportCardInDom: true });

    triggerSupportPrompt('intervals_sync');
    vi.advanceTimersByTime(SHOW_DELAY_MS);
    expect(root.hidden).toBe(false);

    triggerSupportCardIntoView();
    expect(root.hidden).toBe(true);
    expect(localStorage.getItem(SUPPORT_PROMPT_DISMISSED_KEY)).toBeNull();

    cleanup();
  });

  it('does not reopen on the same page after dismissal even when storage is blocked', () => {
    vi.useFakeTimers();
    const { root, closeBtn, cleanup } = setupDom({ throwingStorage: true });

    triggerSupportPrompt('intervals_sync');
    vi.advanceTimersByTime(SHOW_DELAY_MS);
    expect(root.hidden).toBe(false);

    closeBtn.click();
    expect(root.hidden).toBe(true);

    triggerSupportPrompt('calendar_download');
    vi.advanceTimersByTime(SHOW_DELAY_MS);
    expect(root.hidden).toBe(true);

    cleanup();
  });
});

describe('PostActionSupportPrompt localization and analytics channel', () => {
  it('registers post-action-support in the support channel of funnel-report', () => {
    expect(blockToChannel('post-action-support')).toBe('support');
  });

  it.each(locales)(
    'provides non-empty support prompt copy across all actions for %s',
    (locale) => {
      const t = getTranslations(locale) as Record<string, string>;
      const requiredKeys = [
        'supportPrompt.aria',
        'supportPrompt.dismiss',
        'supportPrompt.body',
        'supportPrompt.title.intervals_sync',
        'supportPrompt.title.calendar_download',
        'supportPrompt.title.workout_export',
        'supportPrompt.title.intervals_copy',
        'supportPrompt.title.plan_share',
        'supportPrompt.title.plan_image',
        'supportPrompt.title.plan_print',
        'supportPrompt.title.vdot_copy',
      ];
      for (const key of requiredKeys) {
        expect(t[key]?.trim(), `${locale}:${key}`).toBeTruthy();
      }
    },
  );
});
