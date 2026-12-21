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
    let delivery: 'opaque' | 'verified' = 'opaque';
    try {
      // Embedded provider forms do not send CORS headers, so the response
      // is opaque. The provider confirms by email (double opt-in).
      const res = await fetch(NEWSLETTER.action, {
        method: 'POST',
        mode: 'no-cors',
        body,
      });
      if (res.type !== 'opaque' && !res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      delivery = res.type === 'opaque' ? 'opaque' : 'verified';
      form.reset();
      show(root.dataset.msgSuccess);
      succeeded = true;
    } catch {
      show(root.dataset.msgError, true);
    } finally {
      button.disabled = false;
    }

    if (succeeded) {
      try {
        // Opaque no-cors responses cannot confirm server acceptance, so log them
        // separately as attempts; only non-opaque HTTP 2xx responses are verified.
        const type =
          delivery === 'verified'
            ? 'newsletter_confirmed'
            : 'newsletter_attempt';
        sendBeaconWithFallback(
          `/events/outbound?${new URLSearchParams({
            type,
            placement: root.dataset.placement ?? 'unknown',
            item: 'retest-reminder',
            locale: root.dataset.locale ?? 'unknown',
            path: window.location.pathname,
            delivery,
          })}`,
        );
      } catch {
        // Ignore analytics beacon failures after a successful signup.
      }
    }
  });
}
