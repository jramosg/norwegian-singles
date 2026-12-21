import { afterEach, describe, expect, it, vi } from 'vitest';
import { engagementCopy } from '../../i18n/engagement';
import {
  NEWSLETTER,
  NEWSLETTER_TIMEOUT_MS,
  bindRetestSignup,
  buildNewsletterJsonpUrl,
  isMailerLiteEmailError,
  isValidEmail,
  resolvePlanUrl,
  retestDate,
  submitNewsletterJsonp,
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
      return null;
    },
  } as unknown as HTMLElement;

  bindRetestSignup(root);

  const submit = async () => {
    const preventDefault = vi.fn();
    await submitHandler?.({ preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
  };

  return { root, form, email, consent, button, status, submit };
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

  it('defines localized submitError copy for all 7 locales', () => {
    const locales = ['en', 'es', 'ko', 'de', 'fr', 'it', 'pt-BR'] as const;
    for (const locale of locales) {
      const reminder = engagementCopy[locale].reminder;
      expect(reminder.submitError.trim().length, locale).toBeGreaterThan(0);
      expect(reminder.submitError, locale).not.toBe(reminder.invalidEmail);
    }
  });

  it('encodes MailerLite JSONP query parameters and callback', () => {
    const raw = buildNewsletterJsonpUrl(
      {
        email: 'runner+test@example.com',
        locale: 'pt-BR',
        planUrl: 'https://norwegian-singles.app/pt-BR/plan?t5=20:00&h=6&u=km',
        retestDate: '2026-12-17',
      },
      '__cb_42',
    );
    const parsed = new URL(raw);
    expect(`${parsed.origin}${parsed.pathname}`).toBe(NEWSLETTER.action);
    expect(parsed.searchParams.get('ml-submit')).toBe('1');
    expect(parsed.searchParams.get('anticsrf')).toBe('true');
    expect(parsed.searchParams.get(NEWSLETTER.fields.email)).toBe(
      'runner+test@example.com',
    );
    expect(parsed.searchParams.get(NEWSLETTER.fields.locale)).toBe('pt-BR');
    expect(parsed.searchParams.get(NEWSLETTER.fields.planUrl)).toBe(
      'https://norwegian-singles.app/pt-BR/plan?t5=20:00&h=6&u=km',
    );
    expect(parsed.searchParams.get(NEWSLETTER.fields.retestDate)).toBe(
      '2026-12-17',
    );
    expect(parsed.searchParams.get('callback')).toBe('__cb_42');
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

interface MockScriptElement {
  async: boolean;
  src: string;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  removed: boolean;
  remove: ReturnType<typeof vi.fn>;
}

function stubJsonpBrowser(options?: {
  href?: string;
  origin?: string;
  pathname?: string;
  querySelector?: (selector: string) => unknown;
  fetch?: ReturnType<typeof vi.fn>;
  sendBeacon?: ReturnType<typeof vi.fn>;
  onAppendScript?: (
    script: MockScriptElement,
    win: Record<string, unknown>,
  ) => void;
}) {
  const sendBeaconMock = options?.sendBeacon ?? vi.fn().mockReturnValue(true);
  const appendedScripts: MockScriptElement[] = [];

  const win: Record<string, unknown> = {
    location: {
      href:
        options?.href ??
        'https://norwegian-singles.app/en/plan?d=5K&t=20:00&h=6&u=km',
      origin: options?.origin ?? 'https://norwegian-singles.app',
      pathname: options?.pathname ?? '/en/plan',
    },
  };

  const defaultOnAppend = (script: MockScriptElement) => {
    const cbName = new URL(script.src).searchParams.get('callback');
    if (cbName && typeof win[cbName] === 'function') {
      (win[cbName] as (payload: unknown) => void)({ success: true });
    }
  };

  const head = {
    appendChild: vi.fn((script: MockScriptElement) => {
      appendedScripts.push(script);
      (options?.onAppendScript ?? defaultOnAppend)(script, win);
      return script;
    }),
  };

  const createElement = vi.fn((tag: string) => {
    expect(tag).toBe('script');
    const script: MockScriptElement = {
      async: false,
      src: '',
      onload: null,
      onerror: null,
      removed: false,
      remove: vi.fn(() => {
        script.removed = true;
      }),
    };
    return script;
  });

  vi.stubGlobal('window', win);
  vi.stubGlobal('document', {
    head,
    createElement,
    querySelector: options?.querySelector ?? vi.fn().mockReturnValue(null),
  });
  vi.stubGlobal('navigator', { sendBeacon: sendBeaconMock });
  if (options?.fetch) {
    vi.stubGlobal('fetch', options.fetch);
  }

  return { win, head, createElement, appendedScripts, sendBeaconMock };
}

describe('submitNewsletterJsonp', () => {
  it('resolves payload, cleans up script and window callback, and generates unique callbacks', async () => {
    const seenCallbacks: string[] = [];
    const { win, appendedScripts } = stubJsonpBrowser({
      onAppendScript: (script, globalWin) => {
        const cbName = new URL(script.src).searchParams.get('callback')!;
        seenCallbacks.push(cbName);
        expect(typeof globalWin[cbName]).toBe('function');
        (globalWin[cbName] as (payload: unknown) => void)({ success: true });
      },
    });

    const fields = {
      email: 'runner@example.com',
      locale: 'en',
      planUrl: 'https://norwegian-singles.app/en/plan?t5=20:00&h=6&u=km',
      retestDate: '2026-12-17',
    };

    const first = await submitNewsletterJsonp(fields);
    const second = await submitNewsletterJsonp(fields);

    expect(first).toEqual({ success: true });
    expect(second).toEqual({ success: true });
    expect(seenCallbacks).toHaveLength(2);
    expect(seenCallbacks[0]).not.toBe(seenCallbacks[1]);
    expect(appendedScripts[0].removed).toBe(true);
    expect(appendedScripts[1].removed).toBe(true);
    expect(win[seenCallbacks[0]]).toBeUndefined();
    expect(win[seenCallbacks[1]]).toBeUndefined();
  });

  it('rejects and cleans up on script load error', async () => {
    const { win, appendedScripts } = stubJsonpBrowser({
      onAppendScript: (script) => {
        script.onerror?.();
      },
    });

    await expect(
      submitNewsletterJsonp({
        email: 'runner@example.com',
        locale: 'en',
        planUrl: 'https://norwegian-singles.app/en/',
        retestDate: '2026-12-17',
      }),
    ).rejects.toThrow(/failed to load/i);

    const cbName = new URL(appendedScripts[0].src).searchParams.get(
      'callback',
    )!;
    expect(appendedScripts[0].removed).toBe(true);
    expect(win[cbName]).toBeUndefined();
  });

  it('rejects and cleans up after the 10s timeout when callback never fires', async () => {
    vi.useFakeTimers();
    try {
      const { win, appendedScripts } = stubJsonpBrowser({
        onAppendScript: () => {
          // Simulate a blocked script where neither callback nor onerror runs.
        },
      });

      const pending = submitNewsletterJsonp({
        email: 'runner@example.com',
        locale: 'en',
        planUrl: 'https://norwegian-singles.app/en/',
        retestDate: '2026-12-17',
      });
      const assertion = expect(pending).rejects.toThrow(/timed out/i);

      await vi.advanceTimersByTimeAsync(NEWSLETTER_TIMEOUT_MS);
      await assertion;

      const cbName = new URL(appendedScripts[0].src).searchParams.get(
        'callback',
      )!;
      expect(appendedScripts[0].removed).toBe(true);
      expect(win[cbName]).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('bindRetestSignup', () => {
  it('toggles aria-invalid on validation errors and clears on edit or valid submit', async () => {
    const { appendedScripts } = stubJsonpBrowser();
    const { email, consent, status, submit } = createRetestFixture();

    email.value = 'not-an-email';
    await submit();
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(consent.getAttribute('aria-invalid')).toBeNull();
    expect(status.textContent).toBe('Enter a valid email address.');
    expect(status.classList.contains('is-error')).toBe(true);
    expect(email.focus).toHaveBeenCalledOnce();
    expect(appendedScripts).toHaveLength(0);

    email.value = 'runner@example.com';
    email.dispatch('input');
    expect(email.getAttribute('aria-invalid')).toBeNull();

    consent.checked = false;
    await submit();
    expect(email.getAttribute('aria-invalid')).toBeNull();
    expect(consent.getAttribute('aria-invalid')).toBe('true');
    expect(status.textContent).toBe('Tick the box to agree to the emails.');
    expect(consent.focus).toHaveBeenCalledOnce();
    expect(appendedScripts).toHaveLength(0);

    consent.checked = true;
    consent.dispatch('change');
    expect(consent.getAttribute('aria-invalid')).toBeNull();
  });

  it('succeeds when MailerLite returns success: true, resets form, re-enables button, and sends beacon', async () => {
    const { appendedScripts, sendBeaconMock } = stubJsonpBrowser({
      href: 'https://norwegian-singles.app/en/40-minute-10k-training-plan/',
      pathname: '/en/40-minute-10k-training-plan/',
    });
    const { form, button, status, submit } = createRetestFixture({
      placement: 'race-page',
      planUrl: '/en/plan?d=10K&t=40:00&h=6&u=km',
    });

    await submit();

    expect(appendedScripts).toHaveLength(1);
    const parsedUrl = new URL(appendedScripts[0].src);
    expect(`${parsedUrl.origin}${parsedUrl.pathname}`).toBe(NEWSLETTER.action);
    expect(parsedUrl.searchParams.get(NEWSLETTER.fields.email)).toBe(
      'runner@example.com',
    );
    expect(parsedUrl.searchParams.get(NEWSLETTER.fields.planUrl)).toBe(
      'https://norwegian-singles.app/en/plan?d=10K&t=40:00&h=6&u=km',
    );
    expect(parsedUrl.searchParams.get('callback')).toBeTruthy();
    expect(appendedScripts[0].removed).toBe(true);
    expect(form.reset).toHaveBeenCalledOnce();
    expect(button.disabled).toBe(false);
    expect(status.textContent).toBe(
      'Almost done: check your inbox and confirm your email.',
    );
    expect(status.classList.contains('is-error')).toBe(false);
    expect(sendBeaconMock).toHaveBeenCalledExactlyOnceWith(
      '/events/outbound?type=newsletter_confirmed&placement=race-page&item=retest-reminder&locale=en&path=%2Fen%2F40-minute-10k-training-plan%2F&delivery=verified',
    );
  });

  it('falls back to fetch when navigator.sendBeacon returns false without breaking the UI', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    const sendBeaconMock = vi.fn().mockReturnValue(false);
    stubJsonpBrowser({ fetch: fetchMock, sendBeacon: sendBeaconMock });
    const { form, button, status, submit } = createRetestFixture();

    await submit();

    expect(form.reset).toHaveBeenCalledOnce();
    expect(button.disabled).toBe(false);
    expect(status.textContent).toBe(
      'Almost done: check your inbox and confirm your email.',
    );
    expect(status.classList.contains('is-error')).toBe(false);
    expect(sendBeaconMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/events/outbound?type=newsletter_confirmed&placement=plan&item=retest-reminder&locale=en&path=%2Fen%2Fplan&delivery=verified',
      {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
      },
    );
  });

  it('maps MailerLite email validation errors back to invalidEmail without resetting or sending beacon', async () => {
    const { sendBeaconMock } = stubJsonpBrowser({
      onAppendScript: (script, win) => {
        const cbName = new URL(script.src).searchParams.get('callback')!;
        (win[cbName] as (payload: unknown) => void)({
          success: false,
          errors: {
            fields: {
              email: ['The email field must be a valid email address.'],
            },
          },
        });
      },
    });
    const { form, email, button, status, submit } = createRetestFixture();

    await submit();

    expect(form.reset).not.toHaveBeenCalled();
    expect(button.disabled).toBe(false);
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(email.focus).toHaveBeenCalledOnce();
    expect(status.textContent).toBe('Enter a valid email address.');
    expect(status.classList.contains('is-error')).toBe(true);
    expect(sendBeaconMock).not.toHaveBeenCalled();
  });

  it('shows submitError and re-enables button on non-email provider rejection', async () => {
    const { sendBeaconMock } = stubJsonpBrowser({
      onAppendScript: (script, win) => {
        const cbName = new URL(script.src).searchParams.get('callback')!;
        (win[cbName] as (payload: unknown) => void)({
          success: false,
          errors: { fields: { form: ['Too many attempts'] } },
        });
      },
    });
    const { form, button, status, submit } = createRetestFixture();

    await submit();

    expect(form.reset).not.toHaveBeenCalled();
    expect(button.disabled).toBe(false);
    expect(status.textContent).toBe(
      'Could not send your reminder request. Please try again.',
    );
    expect(status.classList.contains('is-error')).toBe(true);
    expect(sendBeaconMock).not.toHaveBeenCalled();
  });

  it('shows submitError (not invalidEmail) and re-enables button on JSONP script error', async () => {
    const { sendBeaconMock } = stubJsonpBrowser({
      onAppendScript: (script) => {
        script.onerror?.();
      },
    });
    const { form, button, status, submit } = createRetestFixture();

    await submit();

    expect(form.reset).not.toHaveBeenCalled();
    expect(button.disabled).toBe(false);
    expect(status.textContent).toBe(
      'Could not send your reminder request. Please try again.',
    );
    expect(status.textContent).not.toBe('Enter a valid email address.');
    expect(status.classList.contains('is-error')).toBe(true);
    expect(sendBeaconMock).not.toHaveBeenCalled();
  });

  it('shows submitError and re-enables button on JSONP timeout', async () => {
    vi.useFakeTimers();
    try {
      const { sendBeaconMock } = stubJsonpBrowser({
        onAppendScript: () => {
          // Blocked script: never invokes callback or onerror.
        },
      });
      const { form, button, status, submit } = createRetestFixture();

      const pending = submit();
      await vi.advanceTimersByTimeAsync(NEWSLETTER_TIMEOUT_MS);
      await pending;

      expect(form.reset).not.toHaveBeenCalled();
      expect(button.disabled).toBe(false);
      expect(status.textContent).toBe(
        'Could not send your reminder request. Please try again.',
      );
      expect(status.classList.contains('is-error')).toBe(true);
      expect(sendBeaconMock).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not show an error when navigator.sendBeacon throws after success', async () => {
    stubJsonpBrowser({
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

  it('resolves live VDOT plan link from planUrlSelector on submit', async () => {
    const { appendedScripts } = stubJsonpBrowser({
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

    const parsedUrl = new URL(appendedScripts[0].src);
    expect(parsedUrl.searchParams.get(NEWSLETTER.fields.planUrl)).toBe(
      'https://norwegian-singles.app/en/plan?d=5K&t=19:15&h=6&u=km',
    );
  });
});
