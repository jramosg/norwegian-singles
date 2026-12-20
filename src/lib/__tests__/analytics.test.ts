import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  observeMonetizationImpressions,
  sendBeaconWithFallback,
  trackEvent,
  type AnalyticsEvent,
} from '../analytics';

function mockBrowser(options?: {
  pathname?: string;
  locale?: string;
  sendBeacon?: ((url: string) => boolean) | undefined;
  fetchImpl?: ReturnType<typeof vi.fn>;
}) {
  const dispatched: CustomEvent[] = [];
  const win = {
    dataLayer: undefined as Record<string, unknown>[] | undefined,
    location: { pathname: options?.pathname ?? '/en/' },
    dispatchEvent: vi.fn((evt: Event) => {
      dispatched.push(evt as CustomEvent);
      return true;
    }),
  };

  vi.stubGlobal('window', win);
  vi.stubGlobal('document', {
    documentElement: {
      dataset: { locale: options?.locale ?? 'en' },
    },
  });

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

  return { win, dispatched, fetchMock };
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

  it('sends /events/funnel beacons for all 6 funnel events while preserving dataLayer and nsm:analytics', () => {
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

    expect(sendBeacon).toHaveBeenCalledTimes(7);
    expect(win.dataLayer).toHaveLength(7);
    expect(dispatched).toHaveLength(7);
    expect(dispatched[0].type).toBe('nsm:analytics');
  });

  it('does not double-beacon affiliate_click or support_click to /events/funnel', () => {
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

    expect(sendBeacon).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(win.dataLayer).toHaveLength(2);
    expect(dispatched).toHaveLength(2);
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

  it('observes monetization blocks at 50% visibility and beacons once per block', () => {
    const sendBeacon = vi.fn((_url: string) => true);
    mockBrowser({
      pathname: '/en/plan/',
      locale: 'en',
      sendBeacon,
    });

    const blocks = [
      {
        hidden: false,
        dataset: { monetizationBlock: 'gear-strip', placement: 'plan-strip' },
      },
      {
        hidden: false,
        dataset: { monetizationBlock: 'support-card', placement: 'plan' },
      },
      {
        hidden: false,
        dataset: { monetizationBlock: 'recommendations', placement: 'plan' },
      },
    ] as unknown as HTMLElement[];

    let visibilityHandler: (() => void) | undefined;
    const doc = {
      hidden: false,
      documentElement: { dataset: { locale: 'en' } },
      querySelectorAll: vi.fn(() =>
        blocks.filter((block) => !block.dataset.impressionSeen),
      ),
      addEventListener: vi.fn((type: string, cb: () => void) => {
        if (type === 'visibilitychange') visibilityHandler = cb;
      }),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('document', doc);

    let observerCallback:
      ((entries: Partial<IntersectionObserverEntry>[]) => void) | undefined;
    let observerOptions: IntersectionObserverInit | undefined;
    const observed = new Set<Element>();
    const unobserve = vi.fn((el: Element) => observed.delete(el));
    const disconnect = vi.fn(() => observed.clear());

    class MockIntersectionObserver {
      constructor(
        cb: (entries: Partial<IntersectionObserverEntry>[]) => void,
        options?: IntersectionObserverInit,
      ) {
        observerCallback = cb;
        observerOptions = options;
      }
      observe(el: Element) {
        observed.add(el);
      }
      unobserve = unobserve;
      disconnect = disconnect;
    }

    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

    const cleanup = observeMonetizationImpressions(
      doc as unknown as ParentNode,
    );

    expect(observerOptions).toEqual({ threshold: 0.5 });
    expect(observed.size).toBe(3);

    // Below 50% visibility should not trigger an impression.
    observerCallback?.([
      {
        target: blocks[0],
        isIntersecting: true,
        intersectionRatio: 0.49,
      },
    ]);
    expect(sendBeacon).not.toHaveBeenCalled();

    // Hidden tab should not trigger an impression.
    doc.hidden = true;
    observerCallback?.([
      {
        target: blocks[0],
        isIntersecting: true,
        intersectionRatio: 0.75,
      },
    ]);
    expect(sendBeacon).not.toHaveBeenCalled();

    // Becoming visible re-observes unseen blocks and fires once per block.
    doc.hidden = false;
    visibilityHandler?.();
    observerCallback?.([
      {
        target: blocks[0],
        isIntersecting: true,
        intersectionRatio: 0.5,
      },
      {
        target: blocks[1],
        isIntersecting: true,
        intersectionRatio: 0.8,
      },
    ]);
    expect(sendBeacon).toHaveBeenCalledTimes(2);
    expect(unobserve).toHaveBeenCalledTimes(2);

    const firstParams = new URL(
      sendBeacon.mock.calls[0][0],
      'https://norwegian-singles.app',
    ).searchParams;
    expect(firstParams.get('event')).toBe('monetization_impression');
    expect(firstParams.get('detail')).toBe(
      'block=gear-strip,placement=plan-strip',
    );

    const secondParams = new URL(
      sendBeacon.mock.calls[1][0],
      'https://norwegian-singles.app',
    ).searchParams;
    expect(secondParams.get('event')).toBe('monetization_impression');
    expect(secondParams.get('detail')).toBe(
      'block=support-card,placement=plan',
    );

    // Re-firing intersection for an already-seen block does not duplicate.
    observerCallback?.([
      {
        target: blocks[0],
        isIntersecting: true,
        intersectionRatio: 1,
      },
    ]);
    expect(sendBeacon).toHaveBeenCalledTimes(2);

    cleanup();
    expect(disconnect).toHaveBeenCalled();
    expect(doc.removeEventListener).toHaveBeenCalledWith(
      'visibilitychange',
      visibilityHandler,
    );
  });

  it('exits safely when IntersectionObserver is unavailable', () => {
    mockBrowser();
    vi.stubGlobal('IntersectionObserver', undefined);

    expect(() => observeMonetizationImpressions()).not.toThrow();
  });
});
