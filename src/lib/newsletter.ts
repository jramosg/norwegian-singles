import { sendBeaconWithFallback } from './analytics';

/**
 * Retest-reminder signup, posted through the same-origin Nginx proxy
 * (`/api/newsletter/subscribe`) to MailerLite's embedded form endpoint.
 *
 * Defaults follow MailerLite's embedded form fields; while `action` is empty
 * the signup is hidden. The provider handles double opt-in, unsubscribes and
 * the 6-week email.
 */
export const NEWSLETTER = {
  action: '/api/newsletter/subscribe',
  fields: {
    email: 'fields[email]',
    locale: 'fields[locale]',
    planUrl: 'fields[plan_url]',
    retestDate: 'fields[retest_date]',
  },
  extra: { 'ml-submit': '1', anticsrf: 'true' } as Record<string, string>,
} as const;

export interface MailerLiteResponse {
  success?: boolean;
  errors?: {
    email?: unknown;
    fields?: Record<string, unknown>;
  };
}

function isMailerLiteAccepted(payload: unknown): boolean {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    (payload as { success?: unknown }).success === true
  );
}

function hasNonEmptyError(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.some((item) => hasNonEmptyError(item));
  return false;
}

export function isMailerLiteEmailError(payload: unknown): boolean {
  if (typeof payload !== 'object' || payload === null) return false;
  const response = payload as MailerLiteResponse;
  if (response.success === true || !response.errors) return false;
  const { errors } = response;
  return (
    hasNonEmptyError(errors.email) ||
    hasNonEmptyError(errors.fields?.email) ||
    hasNonEmptyError(errors.fields?.[NEWSLETTER.fields.email])
  );
}

/** Days until the suggested retest (the method retests every ~6 weeks). */
export const RETEST_AFTER_DAYS = 42;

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

export type NewsletterFailureCategory =
  'rate_limit' | 'upstream_5xx' | 'network';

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

    const body = new URLSearchParams(NEWSLETTER.extra);
    body.set(NEWSLETTER.fields.email, email.value.trim());
    body.set(NEWSLETTER.fields.locale, root.dataset.locale ?? '');
    body.set(NEWSLETTER.fields.planUrl, resolvedPlanUrl);
    body.set(NEWSLETTER.fields.retestDate, retestDate(new Date()));

    button.disabled = true;
    show(root.dataset.msgSending);

    let succeeded = false;
    let failureCategory: NewsletterFailureCategory | undefined;
    try {
      let res: Response | undefined;
      try {
        res = await fetch(NEWSLETTER.action, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
          },
          body,
        });
      } catch {
        failureCategory = 'network';
        show(root.dataset.msgError, true);
      }

      if (res) {
        if (res.status === 429) {
          failureCategory = 'rate_limit';
          show(root.dataset.msgRateLimit || root.dataset.msgError, true);
        } else if (res.status >= 500 && res.status < 600) {
          failureCategory = 'upstream_5xx';
          show(root.dataset.msgError, true);
        } else if (res.type === 'opaque' || !res.ok) {
          show(root.dataset.msgError, true);
        } else {
          const payload: unknown = await res.json();
          if (isMailerLiteAccepted(payload)) {
            form.reset();
            show(root.dataset.msgSuccess);
            succeeded = true;
          } else if (isMailerLiteEmailError(payload)) {
            email.setAttribute('aria-invalid', 'true');
            show(root.dataset.msgEmail, true);
            email.focus();
          } else {
            show(root.dataset.msgError, true);
          }
        }
      }
    } catch {
      show(root.dataset.msgError, true);
    } finally {
      button.disabled = false;
    }

    if (succeeded) {
      try {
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
    } else if (failureCategory) {
      try {
        const placement = root.dataset.placement ?? 'unknown';
        sendBeaconWithFallback(
          `/events/funnel?${new URLSearchParams({
            event: 'newsletter_error',
            locale: root.dataset.locale ?? 'unknown',
            path: window.location.pathname,
            detail: `placement=${placement},error=${failureCategory}`,
          })}`,
        );
      } catch {
        // Ignore analytics beacon failures after a failed signup.
      }
    }
  });
}
