import { afterEach, describe, expect, it, vi } from 'vitest';
import {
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

    expect(sendBeacon).toHaveBeenCalledTimes(6);
    expect(win.dataLayer).toHaveLength(6);
    expect(dispatched).toHaveLength(6);
    expect(dispatched[0].type).toBe('nsm:analytics');
  });

  it('sends /events/funnel beacons for live_preview_interact with action, tab, isLive, and seoPage', () => {
    const sendBeacon = vi.fn((_url: string) => true);
    const { win, dispatched } = mockBrowser({
      pathname: '/en/',
      locale: 'en',
      sendBeacon,
    });

    trackEvent('live_preview_interact', {
      locale: 'en',
      action: 'tab_switch',
      tab: 'vdot',
      isLive: true,
      seoPage: '/en/',
      raceTime: '20:00',
    });

    const url = sendBeacon.mock.calls.at(-1)?.[0] as string;
    expect(url).toMatch(/^\/events\/funnel\?/);

    const params = new URL(url, 'https://norwegian-singles.app').searchParams;
    expect(params.get('event')).toBe('live_preview_interact');
    expect(params.get('locale')).toBe('en');
    expect(params.get('path')).toBe('/en/');
    expect(params.get('detail')).toBe(
      'action=tab_switch,tab=vdot,isLive=true,seoPage=/en/',
    );
    expect(win.dataLayer).toHaveLength(1);
    expect(dispatched).toHaveLength(1);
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
});
