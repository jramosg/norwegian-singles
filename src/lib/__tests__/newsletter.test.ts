import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { engagementCopy } from '../../i18n/engagement';
import {
  NEWSLETTER,
  bindRetestSignup,
  isMailerLiteEmailError,
  isValidEmail,
  resolvePlanUrl,
  retestDate,
} from '../newsletter';

interface MockInput {
  value: string;
  checked: boolean;
  attrs: Map<string, string>;
  listeners: Map<string, Array<(event?: unknown) => void>>;
  focus: ReturnType<typeof vi.fn>;
  setAttribute: (name: string, value: string) => void;
  removeAttribute: (name: string) => void;
  getAttribute: (name: string) => string | null;
  addEventListener: (type: string, cb: (event?: unknown) => void) => void;
  dispatch: (type: string) => void;
}

function createMockInput(
  initial: { value?: string; checked?: boolean } = {},
): MockInput {
  const attrs = new Map<string, string>();
  const listeners = new Map<string, Array<(event?: unknown) => void>>();
  return {
    value: initial.value ?? '',
    checked: initial.checked ?? false,
    attrs,
    listeners,
    focus: vi.fn(),
    setAttribute(name, value) {
      attrs.set(name, value);
    },
    removeAttribute(name) {
      attrs.delete(name);
    },
    getAttribute(name) {
      return attrs.get(name) ?? null;
    },
    addEventListener(type, cb) {
      const list = listeners.get(type) ?? [];
      list.push(cb);
      listeners.set(type, list);
    },
    dispatch(type) {
      for (const cb of listeners.get(type) ?? []) {
        cb();
      }
    },
  };
}

function createRetestFixture(
  datasetOverrides: Record<string, string | undefined> = {},
) {
  const email = createMockInput({ value: 'runner@example.com' });
  const consent = createMockInput({ checked: true });
  const button = { disabled: false };
  const classes = new Set<string>();
  const status = {
    textContent: '',
    classList: {
      toggle(name: string, force?: boolean) {
        if (force === undefined) {
          if (classes.has(name)) classes.delete(name);
          else classes.add(name);
        } else if (force) {
          classes.add(name);
        } else {
          classes.delete(name);
        }
      },
      contains(name: string) {
        return classes.has(name);
      },
    },
  };

  const support = { hidden: true };

  let submitHandler:
    | ((event: { preventDefault: () => void }) => Promise<void> | void)
    | undefined;
  const form = {
    reset: vi.fn(() => {
      email.value = '';
      consent.checked = false;
    }),
    querySelector(selector: string) {
      if (selector === '[name=email]') return email;
      if (selector === '[name=consent]') return consent;
      if (selector === 'button') return button;
      return null;
    },
    addEventListener(
      type: string,
      cb: (event: { preventDefault: () => void }) => Promise<void> | void,
    ) {
      if (type === 'submit') submitHandler = cb;
    },
  };

  const dataset: Record<string, string | undefined> = {
    locale: 'en',
    placement: 'plan',
    msgSending: 'Sending…',
    msgSuccess: 'Almost done: check your inbox and confirm your email.',
    msgEmail: 'Enter a valid email address.',
    msgConsent: 'Tick the box to agree to the emails.',
    msgError: 'Could not send your reminder request. Please try again.',
    ...datasetOverrides,
  };

  const root = {
    dataset,
    querySelector(selector: string) {
      if (selector === 'form') return form;
      if (selector === '.retest-status') return status;
      if (selector === '[data-retest-support]') return support;
      return null;
    },
  } as unknown as HTMLElement;

  bindRetestSignup(root);

  const submit = async () => {
    const preventDefault = vi.fn();
    await submitHandler?.({ preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
  };

  return { root, form, email, consent, button, status, support, submit };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('newsletter helpers', () => {
  it('schedules the retest six weeks out', () => {
    expect(retestDate(new Date('2026-11-05T12:00:00Z'))).toBe('2026-12-17');
  });

  it('accepts real addresses and rejects obvious typos', () => {
    expect(isValidEmail(' runner@example.com ')).toBe(true);
    for (const bad of ['', 'runner', 'runner@', 'runner@example', 'a b@c.de']) {
      expect(isValidEmail(bad), bad).toBe(false);
    }
  });

  it('defines localized submitError and post-signup support copy for all 7 locales', () => {
    const locales = ['en', 'es', 'ko', 'de', 'fr', 'it', 'pt-BR'] as const;
    for (const locale of locales) {
      const reminder = engagementCopy[locale].reminder;
      expect(reminder.submitError.trim().length, locale).toBeGreaterThan(0);
      expect(reminder.submitError, locale).not.toBe(reminder.invalidEmail);
      expect(reminder.supportPrompt.trim().length, locale).toBeGreaterThan(0);
      expect(reminder.supportButton.trim().length, locale).toBeGreaterThan(0);
    }
  });

  it('detects MailerLite email validation errors', () => {
    expect(
      isMailerLiteEmailError({
        success: false,
        errors: { fields: { email: ['The email field must be valid.'] } },
      }),
    ).toBe(true);
    expect(
      isMailerLiteEmailError({
        success: false,
        errors: { email: ['Invalid address'] },
      }),
    ).toBe(true);
    expect(isMailerLiteEmailError({ success: true })).toBe(false);
    expect(isMailerLiteEmailError({ success: false })).toBe(false);
    expect(
      isMailerLiteEmailError({
        success: false,
        errors: { fields: { locale: ['Invalid locale'] } },
      }),
    ).toBe(false);
  });
});

describe('resolvePlanUrl', () => {
  const origin = 'https://norwegian-singles.app';

  it('falls back to the current page URL on plan pages', () => {
    const fallbackUrl = 'https://norwegian-singles.app/en/plan?d=5K&t=20:00';
    expect(
      resolvePlanUrl({
        fallbackUrl,
        origin,
      }),
    ).toBe(fallbackUrl);
  });

  it('resolves a relative planUrl on race pages against the origin', () => {
    expect(
      resolvePlanUrl({
        planUrl: '/en/plan?d=10K&t=40:00&h=6&u=km',
        fallbackUrl:
          'https://norwegian-singles.app/en/40-minute-10k-training-plan/',
        origin,
      }),
    ).toBe('https://norwegian-singles.app/en/plan?d=10K&t=40:00&h=6&u=km');
  });

  it('prefers the live link matched by planUrlSelector on VDOT pages', () => {
    expect(
      resolvePlanUrl({
        planUrlSelector: '[data-vdot-plan-link]',
        planUrl: '/en/plan?fallback=1',
        fallbackUrl: 'https://norwegian-singles.app/en/vdot-calculator/',
        origin,
        querySelector: (selector) =>
          selector === '[data-vdot-plan-link]'
            ? { getAttribute: () => '/en/plan?d=5K&t=18:30&h=6&u=km' }
            : null,
      }),
    ).toBe('https://norwegian-singles.app/en/plan?d=5K&t=18:30&h=6&u=km');
  });

  it('resolves data-landing-plan-link attribute values on landing and SEO pages', () => {
    expect(
      resolvePlanUrl({
        planUrlSelector: '[data-landing-plan-link]',
        fallbackUrl: 'https://norwegian-singles.app/en/',
        origin,
        querySelector: (selector) =>
          selector === '[data-landing-plan-link]'
            ? {
                getAttribute: (name: string) =>
                  name === 'data-landing-plan-link'
                    ? '/en/plan?d=5K&rt=19%3A30&h=6&u=km'
                    : null,
              }
            : null,
      }),
    ).toBe('https://norwegian-singles.app/en/plan?d=5K&rt=19%3A30&h=6&u=km');
  });

  it('falls back cleanly when data-landing-plan-link is empty or missing', () => {
    const fallbackUrl = 'https://norwegian-singles.app/en/';
    expect(
      resolvePlanUrl({
        planUrlSelector: '[data-landing-plan-link]',
        fallbackUrl,
        origin,
        querySelector: () => ({ getAttribute: () => '' }),
      }),
    ).toBe(fallbackUrl);
  });

  it('falls back cleanly when planUrlSelector finds no element', () => {
    const fallbackUrl = 'https://norwegian-singles.app/en/vdot-calculator/';
    expect(
      resolvePlanUrl({
        planUrlSelector: '[data-vdot-plan-link]',
        fallbackUrl,
        origin,
        querySelector: () => null,
      }),
    ).toBe(fallbackUrl);
  });
});

describe('bindRetestSignup', () => {
  function createJsonResponse(
    body: unknown,
    init: { ok?: boolean; status?: number; type?: ResponseType } = {},
  ) {
    const status = init.status ?? 200;
    const ok = init.ok ?? (status >= 200 && status < 300);
    return {
      type: init.type ?? 'basic',
      ok,
      status,
      json: vi.fn().mockResolvedValue(body),
    };
  }

  function stubBrowser(options?: {
    href?: string;
    origin?: string;
    pathname?: string;
    querySelector?: (selector: string) => unknown;
    fetch?: ReturnType<typeof vi.fn>;
    sendBeacon?: ReturnType<typeof vi.fn>;
  }) {
    const fetchMock =
      options?.fetch ??
      vi.fn().mockResolvedValue(createJsonResponse({ success: true }));
    const sendBeaconMock = options?.sendBeacon ?? vi.fn().mockReturnValue(true);
    const dispatchEventMock = vi.fn().mockReturnValue(true);

    vi.stubGlobal('window', {
      location: {
        href:
          options?.href ??
          'https://norwegian-singles.app/en/plan?d=5K&t=20:00&h=6&u=km',
        origin: options?.origin ?? 'https://norwegian-singles.app',
        pathname: options?.pathname ?? '/en/plan',
      },
      dispatchEvent: dispatchEventMock,
    });
    vi.stubGlobal('document', {
      querySelector: options?.querySelector ?? vi.fn().mockReturnValue(null),
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('navigator', { sendBeacon: sendBeaconMock });

    return { fetchMock, sendBeaconMock, dispatchEventMock };
  }

  it('toggles aria-invalid on validation errors and clears on edit or valid submit', async () => {
    const { fetchMock, dispatchEventMock } = stubBrowser();
    const { email, consent, status, support, submit } = createRetestFixture();

    email.value = 'not-an-email';
    await submit();
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(consent.getAttribute('aria-invalid')).toBeNull();
    expect(status.textContent).toBe('Enter a valid email address.');
    expect(status.classList.contains('is-error')).toBe(true);
    expect(support.hidden).toBe(true);
    expect(dispatchEventMock).not.toHaveBeenCalled();
    expect(email.focus).toHaveBeenCalledOnce();
    expect(fetchMock).not.toHaveBeenCalled();

    email.value = 'runner@example.com';
    email.dispatch('input');
    expect(email.getAttribute('aria-invalid')).toBeNull();

    consent.checked = false;
    await submit();
    expect(email.getAttribute('aria-invalid')).toBeNull();
    expect(consent.getAttribute('aria-invalid')).toBe('true');
    expect(status.textContent).toBe('Tick the box to agree to the emails.');
    expect(support.hidden).toBe(true);
    expect(dispatchEventMock).not.toHaveBeenCalled();
    expect(consent.focus).toHaveBeenCalledOnce();
    expect(fetchMock).not.toHaveBeenCalled();

    consent.checked = true;
    consent.dispatch('change');
    expect(consent.getAttribute('aria-invalid')).toBeNull();
  });

  it('posts same-origin to /api/newsletter/subscribe without no-cors, resets form, reveals post-signup support CTA, dispatches nsm:monetization-refresh, and logs newsletter_confirmed on MailerLite acceptance', async () => {
    const { fetchMock, sendBeaconMock, dispatchEventMock } = stubBrowser({
      href: 'https://norwegian-singles.app/en/40-minute-10k-training-plan/',
      pathname: '/en/40-minute-10k-training-plan/',
    });
    const { form, button, status, support, submit } = createRetestFixture({
      placement: 'race-page',
      planUrl: '/en/plan?d=10K&t=40:00&h=6&u=km',
    });

    expect(support.hidden).toBe(true);
    await submit();

    expect(fetchMock).toHaveBeenCalledOnce();
    const [action, init] = fetchMock.mock.calls[0];
    expect(action).toBe('/api/newsletter/subscribe');
    expect(action).toBe(NEWSLETTER.action);
    expect(init.method).toBe('POST');
    expect(init.mode).toBeUndefined();
    const body = init.body as URLSearchParams;
    expect(body.get(NEWSLETTER.fields.email)).toBe('runner@example.com');
    expect(body.get(NEWSLETTER.fields.planUrl)).toBe(
      'https://norwegian-singles.app/en/plan?d=10K&t=40:00&h=6&u=km',
    );
    expect(form.reset).toHaveBeenCalledOnce();
    expect(button.disabled).toBe(false);
    expect(status.textContent).toBe(
      'Almost done: check your inbox and confirm your email.',
    );
    expect(status.classList.contains('is-error')).toBe(false);
    expect(support.hidden).toBe(false);
    expect(dispatchEventMock).toHaveBeenCalledOnce();
    expect(dispatchEventMock.mock.calls[0][0].type).toBe(
      'nsm:monetization-refresh',
    );
    expect(sendBeaconMock).toHaveBeenCalledExactlyOnceWith(
      '/events/outbound?type=newsletter_confirmed&placement=race-page&item=retest-reminder&locale=en&path=%2Fen%2F40-minute-10k-training-plan%2F&delivery=verified',
    );
  });

  it('maps MailerLite email validation errors back to invalidEmail without resetting, revealing CTA, or sending beacon', async () => {
    const { sendBeaconMock, dispatchEventMock } = stubBrowser({
      fetch: vi.fn().mockResolvedValue(
        createJsonResponse({
          success: false,
          errors: {
            fields: {
              email: ['The email field must be a valid email address.'],
            },
          },
        }),
      ),
    });
    const { form, email, button, status, support, submit } =
      createRetestFixture();

    await submit();

    expect(form.reset).not.toHaveBeenCalled();
    expect(email.value).toBe('runner@example.com');
    expect(button.disabled).toBe(false);
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(email.focus).toHaveBeenCalledOnce();
    expect(status.textContent).toBe('Enter a valid email address.');
    expect(status.classList.contains('is-error')).toBe(true);
    expect(support.hidden).toBe(true);
    expect(dispatchEventMock).not.toHaveBeenCalled();
    expect(sendBeaconMock).not.toHaveBeenCalled();
  });

  it('shows submitError, preserves email input, keeps CTA hidden, and emits no beacon when MailerLite returns HTTP 200 with non-email rejection', async () => {
    const { sendBeaconMock, dispatchEventMock } = stubBrowser({
      fetch: vi.fn().mockResolvedValue(
        createJsonResponse({
          success: false,
          errors: { fields: { form: ['Too many attempts'] } },
        }),
      ),
    });
    const { form, email, button, status, support, submit } =
      createRetestFixture();

    await submit();

    expect(form.reset).not.toHaveBeenCalled();
    expect(email.value).toBe('runner@example.com');
    expect(button.disabled).toBe(false);
    expect(status.textContent).toBe(
      'Could not send your reminder request. Please try again.',
    );
    expect(status.classList.contains('is-error')).toBe(true);
    expect(support.hidden).toBe(true);
    expect(dispatchEventMock).not.toHaveBeenCalled();
    expect(sendBeaconMock).not.toHaveBeenCalled();
  });

  it('falls back to fetch when navigator.sendBeacon returns false without breaking the UI', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse({ success: true }))
      .mockResolvedValueOnce({ ok: true, status: 204 });
    const sendBeaconMock = vi.fn().mockReturnValue(false);
    stubBrowser({ fetch: fetchMock, sendBeacon: sendBeaconMock });
    const { form, button, status, submit } = createRetestFixture();

    await submit();

    expect(form.reset).toHaveBeenCalledOnce();
    expect(button.disabled).toBe(false);
    expect(status.textContent).toBe(
      'Almost done: check your inbox and confirm your email.',
    );
    expect(status.classList.contains('is-error')).toBe(false);
    expect(sendBeaconMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/events/outbound?type=newsletter_confirmed&placement=plan&item=retest-reminder&locale=en&path=%2Fen%2Fplan&delivery=verified',
      {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
      },
    );
  });

  it('shows submitError (not invalidEmail), keeps CTA hidden, and re-enables button on network failure', async () => {
    const { sendBeaconMock, dispatchEventMock } = stubBrowser({
      fetch: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    });
    const { form, email, button, status, support, submit } =
      createRetestFixture();

    await submit();

    expect(form.reset).not.toHaveBeenCalled();
    expect(email.value).toBe('runner@example.com');
    expect(button.disabled).toBe(false);
    expect(status.textContent).toBe(
      'Could not send your reminder request. Please try again.',
    );
    expect(status.textContent).not.toBe('Enter a valid email address.');
    expect(status.classList.contains('is-error')).toBe(true);
    expect(support.hidden).toBe(true);
    expect(dispatchEventMock).not.toHaveBeenCalled();
    expect(sendBeaconMock).not.toHaveBeenCalled();
  });

  for (const statusCode of [400, 429, 502]) {
    it(`treats HTTP ${statusCode} proxy error as submitError, preserves email, keeps CTA hidden, and emits no beacon`, async () => {
      const { sendBeaconMock, dispatchEventMock } = stubBrowser({
        fetch: vi
          .fn()
          .mockResolvedValue(
            createJsonResponse({ success: false }, { status: statusCode }),
          ),
      });
      const { form, email, button, status, support, submit } =
        createRetestFixture();

      await submit();

      expect(form.reset).not.toHaveBeenCalled();
      expect(email.value).toBe('runner@example.com');
      expect(button.disabled).toBe(false);
      expect(status.textContent).toBe(
        'Could not send your reminder request. Please try again.',
      );
      expect(status.classList.contains('is-error')).toBe(true);
      expect(support.hidden).toBe(true);
      expect(dispatchEventMock).not.toHaveBeenCalled();
      expect(sendBeaconMock).not.toHaveBeenCalled();
    });
  }

  it('does not show an error when navigator.sendBeacon throws after success', async () => {
    stubBrowser({
      sendBeacon: vi.fn(() => {
        throw new Error('Blocked by extension');
      }),
    });
    const { form, button, status, submit } = createRetestFixture();

    await submit();

    expect(form.reset).toHaveBeenCalledOnce();
    expect(button.disabled).toBe(false);
    expect(status.textContent).toBe(
      'Almost done: check your inbox and confirm your email.',
    );
    expect(status.classList.contains('is-error')).toBe(false);
  });

  it('resolves live landing plan link from data-landing-plan-link on submit', async () => {
    const { fetchMock } = stubBrowser({
      href: 'https://norwegian-singles.app/en/',
      pathname: '/en/',
      querySelector: (selector) =>
        selector === '[data-landing-plan-link]'
          ? {
              getAttribute: (name: string) =>
                name === 'data-landing-plan-link'
                  ? '/en/plan?d=5K&rt=19%3A30&h=6&u=km'
                  : null,
            }
          : null,
    });
    const { submit } = createRetestFixture({
      placement: 'homepage',
      planUrlSelector: '[data-landing-plan-link]',
    });

    await submit();

    const [, init] = fetchMock.mock.calls[0];
    const body = init.body as URLSearchParams;
    expect(body.get(NEWSLETTER.fields.planUrl)).toBe(
      'https://norwegian-singles.app/en/plan?d=5K&rt=19%3A30&h=6&u=km',
    );
  });

  it('resolves live VDOT plan link from planUrlSelector on submit', async () => {
    const { fetchMock } = stubBrowser({
      href: 'https://norwegian-singles.app/en/vdot-calculator/',
      pathname: '/en/vdot-calculator/',
      querySelector: (selector) =>
        selector === '[data-vdot-plan-link]'
          ? { getAttribute: () => '/en/plan?d=5K&t=19:15&h=6&u=km' }
          : null,
    });
    const { submit } = createRetestFixture({
      placement: 'vdot-results',
      planUrlSelector: '[data-vdot-plan-link]',
    });

    await submit();

    const [, init] = fetchMock.mock.calls[0];
    const body = init.body as URLSearchParams;
    expect(body.get(NEWSLETTER.fields.planUrl)).toBe(
      'https://norwegian-singles.app/en/plan?d=5K&t=19:15&h=6&u=km',
    );
  });
});

describe('nginx newsletter proxy configuration', () => {
  const nginxConf = readFileSync(
    new URL('../../../nginx.conf', import.meta.url),
    'utf8',
  );

  it('proxies POST /api/newsletter/subscribe to MailerLite with SNI, rate limiting, no-store, and no PII body logging', () => {
    expect(nginxConf).toContain('location = /api/newsletter/subscribe');
    expect(nginxConf).toContain(
      'proxy_pass https://assets.mailerlite.com/jsonp/2772369/forms/203325435304478081/subscribe;',
    );
    expect(nginxConf).toContain('proxy_ssl_server_name on;');
    expect(nginxConf).toContain('if ($request_method != POST)');
    expect(nginxConf).toContain('return 405;');
    expect(nginxConf).toContain('limit_req_zone');
    expect(nginxConf).toContain('limit_req zone=newsletter_subscribe');
    expect(nginxConf).toContain('limit_req_status 429;');
    const proxyBlock = nginxConf.match(
      /location = \/api\/newsletter\/subscribe \{[\s\S]*?\n    \}/,
    )?.[0];
    expect(proxyBlock).toBeDefined();
    expect(proxyBlock).toContain('include /etc/nginx/security-headers.conf;');
    expect(proxyBlock).toContain('add_header Cache-Control "no-store" always;');
    expect(nginxConf).not.toContain('$request_body');
  });
});
