import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isMonetizationEntryVisible,
  MONETIZATION_IMPRESSION_THRESHOLDS,
  observeMonetizationImpressions,
  sendBeaconWithFallback,
  trackEvent,
  type AnalyticsEvent,
} from '../analytics';

type MockElement = {
  dataset: Record<string, string | undefined>;
  hidden: boolean;
  closest: (selector: string) => unknown;
};

function createMockElement(options?: {
  block?: string;
  placement?: string;
  hidden?: boolean;
  closestHidden?: boolean;
  closestTrueLabs?: boolean;
}): MockElement {
  return {
    dataset: {
      ...(options?.block !== undefined
        ? { monetizationBlock: options.block }
        : {}),
      ...(options?.placement !== undefined
        ? { placement: options.placement }
        : {}),
    },
    hidden: options?.hidden ?? false,
    closest: (selector: string) => {
      if (selector === '[hidden]' && options?.closestHidden) return {};
      if (selector === '.true-labs' && options?.closestTrueLabs) return {};
      return null;
    },
  };
}

function mockBrowser(options?: {
  pathname?: string;
  locale?: string;
  sendBeacon?: ((url: string) => boolean) | undefined;
  fetchImpl?: ReturnType<typeof vi.fn>;
  hidden?: boolean;
  innerWidth?: number;
  innerHeight?: number;
}) {
  const dispatched: CustomEvent[] = [];
  const winListeners = new Map<string, Set<EventListener>>();
  const docListeners = new Map<string, Set<EventListener>>();

  const win = {
    dataLayer: undefined as Record<string, unknown>[] | undefined,
    location: { pathname: options?.pathname ?? '/en/' },
    innerWidth: options?.innerWidth ?? 1280,
    innerHeight: options?.innerHeight ?? 800,
    addEventListener: vi.fn((type: string, cb: EventListener) => {
      let set = winListeners.get(type);
      if (!set) {
        set = new Set();
        winListeners.set(type, set);
      }
      set.add(cb);
    }),
    removeEventListener: vi.fn((type: string, cb: EventListener) => {
      winListeners.get(type)?.delete(cb);
    }),
    dispatchEvent: vi.fn((evt: Event) => {
      dispatched.push(evt as CustomEvent);
      for (const cb of winListeners.get(evt.type) ?? []) {
        cb(evt);
      }
      return true;
    }),
  };

  const doc = {
    hidden: options?.hidden ?? false,
    documentElement: {
      dataset: { locale: options?.locale ?? 'en' },
    },
    addEventListener: vi.fn((type: string, cb: EventListener) => {
      let set = docListeners.get(type);
      if (!set) {
        set = new Set();
        docListeners.set(type, set);
      }
      set.add(cb);
    }),
    removeEventListener: vi.fn((type: string, cb: EventListener) => {
      docListeners.get(type)?.delete(cb);
    }),
    dispatchEvent: (type: string) => {
      for (const cb of docListeners.get(type) ?? []) {
        cb({ type } as Event);
      }
    },
  };

  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);

  if (options && 'sendBeacon' in options) {
    vi.stubGlobal(
      'navigator',
      options.sendBeacon ? { sendBeacon: options.sendBeacon } : {},
    );
  } else {
    vi.stubGlobal('navigator', {
      sendBeacon: vi.fn(() => true),
    });
  }

  const fetchMock =
    options?.fetchImpl ?? vi.fn(() => Promise.resolve(new Response(null)));
  vi.stubGlobal('fetch', fetchMock);

  return { win, doc, dispatched, fetchMock, winListeners, docListeners };
}

function setupMockIntersectionObserver() {
  const observed = new Set<unknown>();
  const instances: Array<{
    callback: IntersectionObserverCallback;
    options?: IntersectionObserverInit;
    observe: ReturnType<typeof vi.fn>;
    unobserve: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    trigger: (entries: Partial<IntersectionObserverEntry>[]) => void;
  }> = [];

  class MockIntersectionObserver {
    callback: IntersectionObserverCallback;
    options?: IntersectionObserverInit;
    observe = vi.fn((target: Element) => {
      observed.add(target);
    });
    unobserve = vi.fn((target: Element) => {
      observed.delete(target);
    });
    disconnect = vi.fn(() => {
      observed.clear();
    });

    constructor(
      callback: IntersectionObserverCallback,
      options?: IntersectionObserverInit,
    ) {
      this.callback = callback;
      this.options = options;
      instances.push(this);
    }

    trigger = (entries: Partial<IntersectionObserverEntry>[]) => {
      this.callback(
        entries as IntersectionObserverEntry[],
        this as unknown as IntersectionObserver,
      );
    };
  }

  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  return { instances, observed };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('analytics', () => {
  it('exits safely during SSR when window is undefined', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    expect(() =>
      trackEvent('training_form_start', { locale: 'en', raceDistance: '5K' }),
    ).not.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends /events/funnel beacons for all 8 funnel events while preserving dataLayer and nsm:analytics', () => {
    const sendBeacon = vi.fn((_url: string) => true);
    const { win, dispatched } = mockBrowser({
      pathname: '/en/plan',
      locale: 'en',
      sendBeacon,
    });

    const cases: Array<{
      event: AnalyticsEvent;
      payload: Record<string, string | number | boolean | undefined>;
      expectedDetail: string;
    }> = [
      {
        event: 'training_form_start',
        payload: { locale: 'en', raceDistance: '5K', seoPage: 'home' },
        expectedDetail: 'raceDistance=5K,seoPage=home',
      },
      {
        event: 'training_plan_generate',
        payload: {
          locale: 'es',
          raceDistance: '10K',
          weeklyHours: 6,
          hasMarathonDate: false,
        },
        expectedDetail: 'raceDistance=10K,weeklyHours=6,hasMarathonDate=false',
      },
      {
        event: 'language_change',
        payload: { locale: 'en', to: 'de', path: '/en/?rt=20:00#private' },
        expectedDetail: 'to=de',
      },
      {
        event: 'plan_share',
        payload: { locale: 'fr', method: 'clipboard' },
        expectedDetail: 'method=clipboard',
      },
      {
        event: 'plan_export',
        payload: {
          locale: 'de',
          format: 'ics',
          scope: 'full',
          unit: 'km',
          email: 'ignored@example.com',
        },
        expectedDetail: 'format=ics,scope=full,unit=km',
      },
      {
        event: 'plan_print',
        payload: {
          locale: 'es',
          tab: 'week',
          weeklyHours: 6,
          email: 'private',
          raceTime: '20:00',
          method: 'private',
        },
        expectedDetail: 'tab=week,weeklyHours=6',
      },
      {
        event: 'plan_share_image',
        payload: { locale: 'ja', weeklyHours: 8 },
        expectedDetail: 'weeklyHours=8',
      },
      {
        event: 'monetization_impression',
        payload: {
          locale: 'en',
          block: 'support-card',
          placement: 'plan',
          email: 'ignored@example.com',
        },
        expectedDetail: 'block=support-card,placement=plan',
      },
    ];

    for (const { event, payload, expectedDetail } of cases) {
      trackEvent(event, payload);

      const url = sendBeacon.mock.calls.at(-1)?.[0] as string;
      expect(url).toMatch(/^\/events\/funnel\?/);

      const params = new URL(url, 'https://norwegian-singles.app').searchParams;
      expect(params.get('event')).toBe(event);
      expect(params.get('locale')).toBe(String(payload.locale));
      expect(params.get('path')).toBe(
        payload.path ? String(payload.path).split('?')[0] : '/en/plan',
      );
      expect(params.get('detail')).toBe(expectedDetail);
    }

    expect(sendBeacon).toHaveBeenCalledTimes(8);
    expect(win.dataLayer).toHaveLength(8);
    expect(dispatched).toHaveLength(8);
    expect(dispatched[0].type).toBe('nsm:analytics');
  });

  it('sends /events/funnel beacons for all 4 live-preview funnel events', () => {
    const sendBeacon = vi.fn((_url: string) => true);
    const { win, dispatched } = mockBrowser({
      pathname: '/en/',
      locale: 'en',
      sendBeacon,
    });

    const cases: Array<{
      event: AnalyticsEvent;
      payload: Record<string, string | number | boolean | undefined>;
      expectedDetail: string;
    }> = [
      {
        event: 'live_preview_compute',
        payload: {
          locale: 'en',
          raceDistance: '5K',
          weeklyHours: 6,
          unit: 'km',
          seoPage: '/en/',
        },
        expectedDetail: 'raceDistance=5K,weeklyHours=6,unit=km,seoPage=/en/',
      },
      {
        event: 'live_preview_tab_switch',
        payload: {
          locale: 'es',
          tab: 'vdot',
          subTab: 'equivalent',
          isSample: false,
          seoPage: '/es/',
        },
        expectedDetail:
          'tab=vdot,subTab=equivalent,isSample=false,seoPage=/es/',
      },
      {
        event: 'live_preview_unit_toggle',
        payload: {
          locale: 'de',
          unit: 'mile',
          isSample: true,
          seoPage: '/de/',
        },
        expectedDetail: 'unit=mile,isSample=true,seoPage=/de/',
      },
      {
        event: 'live_preview_cta_click',
        payload: {
          locale: 'fr',
          tab: 'nsa',
          seoPage: '/fr/',
        },
        expectedDetail: 'tab=nsa,seoPage=/fr/',
      },
    ];

    for (const { event, payload, expectedDetail } of cases) {
      trackEvent(event, payload);

      const url = sendBeacon.mock.calls.at(-1)?.[0] as string;
      expect(url).toMatch(/^\/events\/funnel\?/);

      const params = new URL(url, 'https://norwegian-singles.app').searchParams;
      expect(params.get('event')).toBe(event);
      expect(params.get('locale')).toBe(String(payload.locale));
      expect(params.get('detail')).toBe(expectedDetail);
    }

    expect(sendBeacon).toHaveBeenCalledTimes(4);
    expect(win.dataLayer).toHaveLength(4);
    expect(dispatched).toHaveLength(4);
  });

  it('sends /events/funnel beacons for VDOT funnel events and strips PII fields', () => {
    const sendBeacon = vi.fn((_url: string) => true);
    const { win, dispatched } = mockBrowser({
      pathname: '/en/vdot-calculator/',
      locale: 'en',
      sendBeacon,
    });

    const cases: Array<{
      event: AnalyticsEvent;
      payload: Record<string, string | number | boolean | undefined>;
      expectedDetail: string;
    }> = [
      {
        event: 'vdot_calculate',
        payload: {
          locale: 'en',
          raceDistance: '10K',
          unit: 'km',
          vdot: 52.3,
          email: 'runner@example.com',
        },
        expectedDetail: 'raceDistance=10K,unit=km,vdot=52.3',
      },
      {
        event: 'vdot_chart_expand',
        payload: {
          locale: 'de',
          unit: 'mile',
          email: 'runner@example.com',
        },
        expectedDetail: 'unit=mile',
      },
      {
        event: 'vdot_plan_click',
        payload: {
          locale: 'es',
          raceDistance: '21K',
          unit: 'km',
          placement: 'vdot-chart',
          email: 'runner@example.com',
        },
        expectedDetail: 'raceDistance=21K,unit=km,placement=vdot-chart',
      },
    ];

    for (const { event, payload, expectedDetail } of cases) {
      trackEvent(event, payload);

      const url = sendBeacon.mock.calls.at(-1)?.[0] as string;
      expect(url).toMatch(/^\/events\/funnel\?/);
      expect(url).not.toContain('runner@example.com');

      const params = new URL(url, 'https://norwegian-singles.app').searchParams;
      expect(params.get('event')).toBe(event);
      expect(params.get('locale')).toBe(String(payload.locale));
      expect(params.get('path')).toBe('/en/vdot-calculator/');
      expect(params.get('detail')).toBe(expectedDetail);
    }

    expect(sendBeacon).toHaveBeenCalledTimes(3);
    expect(win.dataLayer).toHaveLength(3);
    expect(dispatched).toHaveLength(3);
  });

  it('does not double-beacon affiliate_click, support_click, or truelabs_click to /events/funnel', () => {
    const sendBeacon = vi.fn(() => true);
    const { win, dispatched, fetchMock } = mockBrowser({ sendBeacon });

    trackEvent('affiliate_click', {
      locale: 'en',
      placement: 'vdot-results',
      item: 'polar-h10',
      path: '/en/vdot-calculator/',
    });
    trackEvent('support_click', {
      locale: 'en',
      placement: 'books-vdot-results',
      item: 'buy-me-a-coffee',
      path: '/en/vdot-calculator/',
    });
    trackEvent('truelabs_click', {
      locale: 'en',
      placement: 'plan',
      item: 'truelabs',
      path: '/en/plan/',
    });

    expect(sendBeacon).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(win.dataLayer).toHaveLength(3);
    expect(dispatched).toHaveLength(3);
  });

  it('uses navigator.sendBeacon when it succeeds without calling fetch', () => {
    const sendBeacon = vi.fn(() => true);
    const { fetchMock } = mockBrowser({ sendBeacon });

    sendBeaconWithFallback('/events/outbound?type=affiliate');

    expect(sendBeacon).toHaveBeenCalledWith('/events/outbound?type=affiliate');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('falls back to fetch with keepalive when sendBeacon returns false', () => {
    const sendBeacon = vi.fn(() => false);
    const { fetchMock } = mockBrowser({ sendBeacon });

    sendBeaconWithFallback('/events/funnel?event=plan_share');

    expect(sendBeacon).toHaveBeenCalledWith('/events/funnel?event=plan_share');
    expect(fetchMock).toHaveBeenCalledWith('/events/funnel?event=plan_share', {
      method: 'POST',
      keepalive: true,
      credentials: 'omit',
    });
  });

  it('falls back to fetch with keepalive when sendBeacon is unavailable and swallows rejections', async () => {
    const fetchMock = vi.fn(() => Promise.reject(new Error('blocked')));
    mockBrowser({ sendBeacon: undefined, fetchImpl: fetchMock });

    expect(() =>
      sendBeaconWithFallback('/events/funnel?event=language_change'),
    ).not.toThrow();

    expect(fetchMock).toHaveBeenCalledWith(
      '/events/funnel?event=language_change',
      {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
      },
    );

    // Flush microtasks to verify no unhandled rejection escapes.
    await Promise.resolve();
  });

  describe('isMonetizationEntryVisible', () => {
    it('evaluates normal blocks, collapsed blocks, and tall mobile blocks using rootBounds or window fallback', () => {
      expect(
        isMonetizationEntryVisible({
          isIntersecting: false,
          intersectionRatio: 0.9,
        }),
      ).toBe(false);

      expect(
        isMonetizationEntryVisible({
          isIntersecting: true,
          intersectionRatio: 1,
          boundingClientRect: { width: 0, height: 100 },
        }),
      ).toBe(false);

      expect(
        isMonetizationEntryVisible({
          isIntersecting: true,
          intersectionRatio: 0.49,
          boundingClientRect: { width: 375, height: 300 },
          intersectionRect: { width: 375, height: 147 },
          rootBounds: { width: 375, height: 667 },
        }),
      ).toBe(false);

      expect(
        isMonetizationEntryVisible({
          isIntersecting: true,
          intersectionRatio: 0.5,
        }),
      ).toBe(true);

      // Tall 2600px block in 667px mobile viewport: 100px visible is too little
      expect(
        isMonetizationEntryVisible({
          isIntersecting: true,
          intersectionRatio: 0.04,
          boundingClientRect: { width: 375, height: 2600 },
          intersectionRect: { width: 375, height: 100 },
          rootBounds: { width: 375, height: 667 },
        }),
      ).toBe(false);

      // Tall 2600px block in 667px mobile viewport: 360px (~54% of viewport) passes
      expect(
        isMonetizationEntryVisible({
          isIntersecting: true,
          intersectionRatio: 0.14,
          boundingClientRect: { width: 375, height: 2600 },
          intersectionRect: { width: 375, height: 360 },
          rootBounds: { width: 375, height: 667 },
        }),
      ).toBe(true);

      // Falls back to window.innerHeight / window.innerWidth when rootBounds is null
      mockBrowser({ innerWidth: 375, innerHeight: 667 });
      expect(
        isMonetizationEntryVisible({
          isIntersecting: true,
          intersectionRatio: 0.14,
          boundingClientRect: { width: 375, height: 2600 },
          intersectionRect: { width: 375, height: 360 },
          rootBounds: null,
        }),
      ).toBe(true);

      expect(
        isMonetizationEntryVisible({
          isIntersecting: true,
          intersectionRatio: 0.14,
          boundingClientRect: { width: 375, height: 2600 },
          intersectionRect: { width: 100, height: 360 },
          rootBounds: null,
        }),
      ).toBe(false);
    });
  });

  describe('observeMonetizationImpressions', () => {
    it('exits safely when IntersectionObserver is unavailable', () => {
      mockBrowser();
      vi.stubGlobal('IntersectionObserver', undefined);
      const root = {
        querySelectorAll: vi.fn(() => []),
      } as unknown as ParentNode;

      const cleanup = observeMonetizationImpressions(root);
      expect(() => cleanup()).not.toThrow();
    });

    it('observes normal blocks with MONETIZATION_IMPRESSION_THRESHOLDS, skips hidden tabs, dedupes, and cleans up', () => {
      const sendBeacon = vi.fn((_url: string) => true);
      const { doc, docListeners, winListeners } = mockBrowser({
        pathname: '/en/vdot-calculator/',
        locale: 'en',
        sendBeacon,
        hidden: true,
      });
      const { instances } = setupMockIntersectionObserver();

      const el = createMockElement({
        block: 'support-card',
        placement: 'vdot-results',
      });
      const root = {
        querySelectorAll: vi.fn(() => (el.dataset.impressionSeen ? [] : [el])),
      } as unknown as ParentNode;

      const cleanup = observeMonetizationImpressions(root);
      expect(instances).toHaveLength(1);
      expect(instances[0].options).toEqual({
        threshold: MONETIZATION_IMPRESSION_THRESHOLDS,
      });
      // Initial document.hidden = true skips observing
      expect(instances[0].observe).not.toHaveBeenCalled();

      // Reveal tab via visibilitychange
      doc.hidden = false;
      doc.dispatchEvent('visibilitychange');
      expect(instances[0].disconnect).toHaveBeenCalled();
      expect(instances[0].observe).toHaveBeenCalledWith(el);

      // Below 0.5 ratio does not fire
      instances[0].trigger([
        {
          target: el as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 0.4,
          boundingClientRect: { width: 300, height: 200 } as DOMRectReadOnly,
          intersectionRect: { width: 300, height: 80 } as DOMRectReadOnly,
          rootBounds: { width: 1280, height: 800 } as DOMRectReadOnly,
        },
      ]);
      expect(sendBeacon).not.toHaveBeenCalled();

      // Hidden tab ignores intersection
      doc.hidden = true;
      instances[0].trigger([
        {
          target: el as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 0.6,
        },
      ]);
      expect(sendBeacon).not.toHaveBeenCalled();

      // Visible tab + >= 0.5 fires once and unobserves
      doc.hidden = false;
      instances[0].trigger([
        {
          target: el as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 0.5,
        },
      ]);
      expect(sendBeacon).toHaveBeenCalledTimes(1);
      expect(el.dataset.impressionSeen).toBe('1');
      expect(instances[0].unobserve).toHaveBeenCalledWith(el);

      const params = new URL(
        sendBeacon.mock.calls[0][0],
        'https://norwegian-singles.app',
      ).searchParams;
      expect(params.get('event')).toBe('monetization_impression');
      expect(params.get('detail')).toBe(
        'block=support-card,placement=vdot-results',
      );

      // Re-intersection does not duplicate
      instances[0].trigger([
        {
          target: el as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 0.8,
        },
      ]);
      expect(sendBeacon).toHaveBeenCalledTimes(1);

      // Cleanup removes listeners and disconnects
      cleanup();
      expect(docListeners.get('visibilitychange')?.size ?? 0).toBe(0);
      expect(winListeners.get('nsm:plan-ready')?.size ?? 0).toBe(0);
      expect(instances[0].disconnect).toHaveBeenCalledTimes(3);
    });

    it('fires once for a tall mobile recommendations block when >= 50% of viewport height is visible', () => {
      const sendBeacon = vi.fn((_url: string) => true);
      mockBrowser({
        pathname: '/en/plan/',
        locale: 'en',
        sendBeacon,
        innerWidth: 375,
        innerHeight: 667,
      });
      const { instances } = setupMockIntersectionObserver();

      const el = createMockElement({
        block: 'recommendations',
        placement: 'plan',
      });
      const root = {
        querySelectorAll: vi.fn(() => (el.dataset.impressionSeen ? [] : [el])),
      } as unknown as ParentNode;

      const cleanup = observeMonetizationImpressions(root);

      // Only 100px visible -> does not fire
      instances[0].trigger([
        {
          target: el as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 0.04,
          boundingClientRect: { width: 375, height: 2600 } as DOMRectReadOnly,
          intersectionRect: { width: 375, height: 100 } as DOMRectReadOnly,
          rootBounds: { width: 375, height: 667 } as DOMRectReadOnly,
        },
      ]);
      expect(sendBeacon).not.toHaveBeenCalled();

      // 360px visible (~54% of 667px viewport) -> fires once despite ratio 0.14 < 0.5
      instances[0].trigger([
        {
          target: el as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 0.14,
          boundingClientRect: { width: 375, height: 2600 } as DOMRectReadOnly,
          intersectionRect: { width: 375, height: 360 } as DOMRectReadOnly,
          rootBounds: { width: 375, height: 667 } as DOMRectReadOnly,
        },
      ]);
      expect(sendBeacon).toHaveBeenCalledTimes(1);
      const params = new URL(
        sendBeacon.mock.calls[0][0],
        'https://norwegian-singles.app',
      ).searchParams;
      expect(params.get('detail')).toBe('block=recommendations,placement=plan');

      cleanup();
    });

    it('waits until hidden ancestor is revealed and refreshes on nsm:plan-ready', async () => {
      const sendBeacon = vi.fn(() => true);
      const { win } = mockBrowser({
        pathname: '/en/plan/',
        locale: 'en',
        sendBeacon,
      });
      const { instances } = setupMockIntersectionObserver();

      let closestHidden = true;
      const el: MockElement = {
        dataset: {
          monetizationBlock: 'recommendations',
          placement: 'plan',
        },
        hidden: false,
        closest: (selector: string) =>
          selector === '[hidden]' && closestHidden ? {} : null,
      };
      const root = {
        querySelectorAll: vi.fn(() => (el.dataset.impressionSeen ? [] : [el])),
      } as unknown as ParentNode;

      const cleanup = observeMonetizationImpressions(root);

      // While inside [hidden] ancestor, intersection does not fire
      instances[0].trigger([
        {
          target: el as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 0.75,
        },
      ]);
      expect(sendBeacon).not.toHaveBeenCalled();

      // Reveal ancestor and dispatch nsm:plan-ready
      closestHidden = false;
      win.dispatchEvent(new CustomEvent('nsm:plan-ready'));
      await Promise.resolve();

      expect(instances[0].disconnect).toHaveBeenCalled();
      expect(instances[0].observe).toHaveBeenCalledTimes(2);

      instances[0].trigger([
        {
          target: el as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 0.75,
        },
      ]);
      expect(sendBeacon).toHaveBeenCalledTimes(1);

      cleanup();
    });

    it('observes header-support Buy Me a Coffee button and emits monetization_impression once', () => {
      const sendBeacon = vi.fn((_url: string) => true);
      mockBrowser({
        pathname: '/en/plan/',
        locale: 'en',
        sendBeacon,
      });
      const { instances } = setupMockIntersectionObserver();

      const headerCoffee = createMockElement({
        block: 'header-support',
        placement: 'header',
      });
      const root = {
        querySelectorAll: vi.fn(() =>
          headerCoffee.dataset.impressionSeen ? [] : [headerCoffee],
        ),
      } as unknown as ParentNode;

      const cleanup = observeMonetizationImpressions(root);
      expect(instances).toHaveLength(1);
      expect(instances[0].observe).toHaveBeenCalledWith(headerCoffee);

      instances[0].trigger([
        {
          target: headerCoffee as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 1,
        },
      ]);

      expect(sendBeacon).toHaveBeenCalledTimes(1);
      const params = new URL(
        sendBeacon.mock.calls[0][0],
        'https://norwegian-singles.app',
      ).searchParams;
      expect(params.get('event')).toBe('monetization_impression');
      expect(params.get('locale')).toBe('en');
      expect(params.get('path')).toBe('/en/plan/');
      expect(params.get('detail')).toBe(
        'block=header-support,placement=header',
      );

      cleanup();
    });

    it('stays active when initial targets are empty and observes blocks added before nsm:monetization-refresh', async () => {
      const sendBeacon = vi.fn((_url: string) => true);
      const { win, winListeners, docListeners } = mockBrowser({
        pathname: '/en/5k-in-20-minutes/',
        locale: 'en',
        sendBeacon,
      });
      const { instances } = setupMockIntersectionObserver();

      let hydratedEl: MockElement | null = null;
      const root = {
        querySelectorAll: vi.fn(() =>
          hydratedEl && !hydratedEl.dataset.impressionSeen ? [hydratedEl] : [],
        ),
      } as unknown as ParentNode;

      const cleanup = observeMonetizationImpressions(root);
      expect(instances).toHaveLength(0);
      expect(winListeners.get('nsm:monetization-refresh')?.size).toBe(1);

      // Simulate client:idle hydration mounting LivePreview support block
      hydratedEl = createMockElement({
        block: 'live-preview-support',
        placement: 'live-preview',
      });
      win.dispatchEvent(new CustomEvent('nsm:monetization-refresh'));
      await Promise.resolve();

      expect(instances).toHaveLength(1);
      expect(instances[0].observe).toHaveBeenCalledWith(hydratedEl);

      instances[0].trigger([
        {
          target: hydratedEl as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 0.75,
        },
      ]);
      expect(sendBeacon).toHaveBeenCalledTimes(1);
      expect(hydratedEl.dataset.impressionSeen).toBe('1');

      const params = new URL(
        sendBeacon.mock.calls[0][0],
        'https://norwegian-singles.app',
      ).searchParams;
      expect(params.get('event')).toBe('monetization_impression');
      expect(params.get('detail')).toBe(
        'block=live-preview-support,placement=live-preview',
      );

      // Subsequent refresh does not duplicate the impression
      win.dispatchEvent(new CustomEvent('nsm:monetization-refresh'));
      await Promise.resolve();
      expect(sendBeacon).toHaveBeenCalledTimes(1);

      cleanup();
      expect(docListeners.get('visibilitychange')?.size ?? 0).toBe(0);
      expect(winListeners.get('nsm:plan-ready')?.size ?? 0).toBe(0);
      expect(winListeners.get('nsm:monetization-refresh')?.size ?? 0).toBe(0);
    });

    it('excludes TrueLabs blocks by data attribute or .true-labs ancestor', () => {
      const sendBeacon = vi.fn(() => true);
      mockBrowser({ sendBeacon });
      const { instances } = setupMockIntersectionObserver();

      const byAttr = createMockElement({
        block: 'truelabs',
        placement: 'plan',
      });
      const byAncestor = createMockElement({
        block: 'promo-card',
        placement: 'plan',
        closestTrueLabs: true,
      });
      const root = {
        querySelectorAll: vi.fn(() => [byAttr, byAncestor]),
      } as unknown as ParentNode;

      const cleanup = observeMonetizationImpressions(root);
      expect(instances).toHaveLength(0);
      expect(sendBeacon).not.toHaveBeenCalled();
      cleanup();
    });

    it('keeps listening when zero blocks exist on load and observes blocks added on nsm:monetization-refresh', async () => {
      const sendBeacon = vi.fn<(url: string) => boolean>(() => true);
      const { win, winListeners } = mockBrowser({
        pathname: '/en/plan/',
        locale: 'en',
        sendBeacon,
      });
      const { instances } = setupMockIntersectionObserver();

      const dynamicBlocks: MockElement[] = [];
      const root = {
        querySelectorAll: vi.fn(() =>
          dynamicBlocks.filter((el) => !el.dataset.impressionSeen),
        ),
      } as unknown as ParentNode;

      const cleanup = observeMonetizationImpressions(root);
      expect(instances).toHaveLength(0);
      expect(winListeners.get('nsm:monetization-refresh')?.size).toBe(1);

      // Dynamically mount export-gear block and dispatch refresh
      const gearEl = createMockElement({
        block: 'export-gear',
        placement: 'export-drawer',
      });
      dynamicBlocks.push(gearEl);
      win.dispatchEvent(new CustomEvent('nsm:monetization-refresh'));
      await Promise.resolve();

      expect(instances).toHaveLength(1);
      expect(instances[0].observe).toHaveBeenCalledWith(gearEl);

      instances[0].trigger([
        {
          target: gearEl as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 0.75,
        },
      ]);
      expect(sendBeacon).toHaveBeenCalledTimes(1);
      const gearParams = new URL(
        sendBeacon.mock.calls[0][0],
        'https://norwegian-singles.app',
      ).searchParams;
      expect(gearParams.get('event')).toBe('monetization_impression');
      expect(gearParams.get('detail')).toBe(
        'block=export-gear,placement=export-drawer',
      );

      // Dynamically mount export-support block and dispatch refresh
      const supportEl = createMockElement({
        block: 'export-support',
        placement: 'export-post-save',
      });
      dynamicBlocks.push(supportEl);
      win.dispatchEvent(new CustomEvent('nsm:monetization-refresh'));
      await Promise.resolve();

      expect(instances[0].observe).toHaveBeenCalledWith(supportEl);
      instances[0].trigger([
        {
          target: supportEl as unknown as Element,
          isIntersecting: true,
          intersectionRatio: 0.9,
        },
      ]);
      expect(sendBeacon).toHaveBeenCalledTimes(2);
      const supportParams = new URL(
        sendBeacon.mock.calls[1][0],
        'https://norwegian-singles.app',
      ).searchParams;
      expect(supportParams.get('detail')).toBe(
        'block=export-support,placement=export-post-save',
      );

      cleanup();
      expect(winListeners.get('nsm:monetization-refresh')?.size ?? 0).toBe(0);
    });

    it('emits export_drawer_open funnel beacon with tab detail', () => {
      const sendBeacon = vi.fn<(url: string) => boolean>(() => true);
      mockBrowser({
        pathname: '/en/plan/',
        locale: 'en',
        sendBeacon,
      });

      trackEvent('export_drawer_open', { tab: 'week', locale: 'en' });
      expect(sendBeacon).toHaveBeenCalledTimes(1);
      const params = new URL(
        sendBeacon.mock.calls[0][0],
        'https://norwegian-singles.app',
      ).searchParams;
      expect(params.get('event')).toBe('export_drawer_open');
      expect(params.get('locale')).toBe('en');
      expect(params.get('detail')).toBe('tab=week');
    });
  });
});
