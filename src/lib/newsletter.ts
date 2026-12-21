import { sendBeaconWithFallback } from './analytics';

/**
 * Retest-reminder signup, posted to an email provider's embedded form.
 *
 * Defaults follow MailerLite's embedded form fields. Paste the form's
 * action URL (e.g. https://assets.mailerlite.com/jsonp/<account>/forms/
 * <form>/subscribe) into `action`; while it is empty the signup is hidden.
 * The provider handles double opt-in, unsubscribes and the 6-week email.
 */
export const NEWSLETTER = {
  action:
    'https://assets.mailerlite.com/jsonp/2772369/forms/203325435304478081/subscribe',
  fields: {
    email: 'fields[email]',
    locale: 'fields[locale]',
    planUrl: 'fields[plan_url]',
    retestDate: 'fields[retest_date]',
  },
  extra: { 'ml-submit': '1', anticsrf: 'true' } as Record<string, string>,
} as const;

/** Days until the suggested retest (the method retests every ~6 weeks). */
export const RETEST_AFTER_DAYS = 42;

/** Maximum time to wait for MailerLite's JSONP callback before failing. */
export const NEWSLETTER_TIMEOUT_MS = 10_000;

export interface NewsletterSubscribeFields {
  email: string;
  locale: string;
  planUrl: string;
  retestDate: string;
}

export interface MailerLiteJsonpResponse {
  success?: boolean;
  errors?: {
    email?: unknown;
    fields?: Record<string, unknown>;
  };
}

let jsonpCallbackSeq = 0;

export function buildNewsletterJsonpUrl(
  fields: NewsletterSubscribeFields,
  callbackName: string,
  action: string = NEWSLETTER.action,
): string {
  const url = new URL(action);
  for (const [key, value] of Object.entries(NEWSLETTER.extra)) {
    url.searchParams.set(key, value);
  }
  url.searchParams.set(NEWSLETTER.fields.email, fields.email);
  url.searchParams.set(NEWSLETTER.fields.locale, fields.locale);
  url.searchParams.set(NEWSLETTER.fields.planUrl, fields.planUrl);
  url.searchParams.set(NEWSLETTER.fields.retestDate, fields.retestDate);
  url.searchParams.set('callback', callbackName);
  return url.toString();
}

function hasNonEmptyError(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.some((item) => hasNonEmptyError(item));
  return false;
}

export function isMailerLiteEmailError(
  response: MailerLiteJsonpResponse | null | undefined,
): boolean {
  if (!response || response.success === true || !response.errors) return false;
  const { errors } = response;
  return (
    hasNonEmptyError(errors.email) ||
    hasNonEmptyError(errors.fields?.email) ||
    hasNonEmptyError(errors.fields?.[NEWSLETTER.fields.email])
  );
}

export interface SubmitNewsletterJsonpOptions {
  action?: string;
  timeoutMs?: number;
}

export function submitNewsletterJsonp(
  fields: NewsletterSubscribeFields,
  options: SubmitNewsletterJsonpOptions = {},
): Promise<MailerLiteJsonpResponse> {
  const timeoutMs = options.timeoutMs ?? NEWSLETTER_TIMEOUT_MS;
  const callbackName = `__nsmMailerLiteCb_${Date.now()}_${++jsonpCallbackSeq}`;
  const url = buildNewsletterJsonpUrl(fields, callbackName, options.action);

  return new Promise<MailerLiteJsonpResponse>((resolve, reject) => {
    const parent =
      document.head ?? document.body ?? document.documentElement ?? null;
    if (!parent) {
      reject(new Error('No document container available for JSONP script'));
      return;
    }

    const globalWindow = window as unknown as Record<string, unknown>;
    const script = document.createElement('script');
    let settled = false;
    let timerId: ReturnType<typeof setTimeout> | undefined;

    const cleanup = () => {
      if (timerId !== undefined) {
        clearTimeout(timerId);
        timerId = undefined;
      }
      script.onload = null;
      script.onerror = null;
      script.remove?.();
      try {
        delete globalWindow[callbackName];
      } catch {
        globalWindow[callbackName] = undefined;
      }
    };

    const finishResolve = (payload: MailerLiteJsonpResponse) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(payload);
    };

    const finishReject = (error: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };

    globalWindow[callbackName] = (payload: unknown) => {
      const response =
        payload && typeof payload === 'object'
          ? (payload as MailerLiteJsonpResponse)
          : {};
      finishResolve(response);
    };

    script.async = true;
    script.src = url;
    script.onload = () => {
      if (!settled) {
        finishReject(new Error('Newsletter JSONP callback was not invoked'));
      }
    };
    script.onerror = () => {
      finishReject(new Error('Newsletter JSONP script failed to load'));
    };

    timerId = setTimeout(() => {
      finishReject(new Error('Newsletter JSONP request timed out'));
    }, timeoutMs);

    try {
      parent.appendChild(script);
    } catch (error) {
      finishReject(
        error instanceof Error
          ? error
          : new Error('Failed to append JSONP script'),
      );
    }
  });
}

export function retestDate(from: Date, days = RETEST_AFTER_DAYS): string {
  const date = new Date(from);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export interface ResolvePlanUrlOptions {
  planUrlSelector?: string;
  planUrl?: string;
  fallbackUrl: string;
  origin: string;
  querySelector?: (
    selector: string,
  ) => { href?: string; getAttribute?: (name: string) => string | null } | null;
}

function toAbsoluteUrl(raw: string | null | undefined, origin: string): string {
  const trimmed = raw?.trim();
  if (!trimmed) return '';
  try {
    return new URL(trimmed, origin).href;
  } catch {
    return '';
  }
}

export function resolvePlanUrl({
  planUrlSelector,
  planUrl,
  fallbackUrl,
  origin,
  querySelector,
}: ResolvePlanUrlOptions): string {
  const selector = planUrlSelector?.trim();
  if (selector && querySelector) {
    try {
      const link = querySelector(selector);
      const rawHref = link?.getAttribute?.('href') ?? link?.href;
      const resolved = toAbsoluteUrl(rawHref, origin);
      if (resolved) return resolved;
    } catch {
      // Ignore invalid selectors and fall through to static planUrl or fallbackUrl.
    }
  }

  const staticResolved = toAbsoluteUrl(planUrl, origin);
  if (staticResolved) return staticResolved;

  return fallbackUrl;
}

export function bindRetestSignup(root: HTMLElement): void {
  const form = root.querySelector<HTMLFormElement>('form');
  const status = root.querySelector<HTMLElement>('.retest-status');
  const email = form?.querySelector<HTMLInputElement>('[name=email]');
  const consent = form?.querySelector<HTMLInputElement>('[name=consent]');
  const button = form?.querySelector<HTMLButtonElement>('button');
  if (!form || !status || !email || !consent || !button) return;

  const show = (message = '', isError = false) => {
    status.textContent = message;
    status.classList.toggle('is-error', isError);
  };

  email.addEventListener('input', () => {
    email.removeAttribute('aria-invalid');
  });
  consent.addEventListener('change', () => {
    consent.removeAttribute('aria-invalid');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;

    if (!isValidEmail(email.value)) {
      email.setAttribute('aria-invalid', 'true');
      consent.removeAttribute('aria-invalid');
      show(root.dataset.msgEmail, true);
      email.focus();
      return;
    }
    if (!consent.checked) {
      email.removeAttribute('aria-invalid');
      consent.setAttribute('aria-invalid', 'true');
      show(root.dataset.msgConsent, true);
      consent.focus();
      return;
    }

    email.removeAttribute('aria-invalid');
    consent.removeAttribute('aria-invalid');

    const resolvedPlanUrl = resolvePlanUrl({
      planUrlSelector: root.dataset.planUrlSelector,
      planUrl: root.dataset.planUrl,
      fallbackUrl: window.location.href,
      origin: window.location.origin,
      querySelector: (selector) =>
        document.querySelector<HTMLAnchorElement>(selector),
    });

    button.disabled = true;
    show(root.dataset.msgSending);

    let succeeded = false;
    try {
      const response = await submitNewsletterJsonp({
        email: email.value.trim(),
        locale: root.dataset.locale ?? '',
        planUrl: resolvedPlanUrl,
        retestDate: retestDate(new Date()),
      });
      if (response?.success === true) {
        form.reset();
        show(root.dataset.msgSuccess);
        succeeded = true;
      } else if (isMailerLiteEmailError(response)) {
        email.setAttribute('aria-invalid', 'true');
        show(root.dataset.msgEmail, true);
        email.focus();
      } else {
        show(root.dataset.msgError, true);
      }
    } catch {
      show(root.dataset.msgError, true);
    } finally {
      button.disabled = false;
    }

    if (succeeded) {
      try {
        // JSONP callbacks verify `response.success === true` from the provider,
        // so successful signups are logged as confirmed with verified delivery.
        sendBeaconWithFallback(
          `/events/outbound?${new URLSearchParams({
            type: 'newsletter_confirmed',
            placement: root.dataset.placement ?? 'unknown',
            item: 'retest-reminder',
            locale: root.dataset.locale ?? 'unknown',
            path: window.location.pathname,
            delivery: 'verified',
          })}`,
        );
      } catch {
        // Ignore analytics beacon failures after a successful signup.
      }
    }
  });
}
