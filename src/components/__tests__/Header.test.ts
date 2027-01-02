import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';
import { describe, expect, it, vi } from 'vitest';
import { locales, t, ui } from '../../i18n/ui';
import { extractPlanQueryParams } from '../../lib/plan-url';

const headerSource = readFileSync(
  new URL('../Header.astro', import.meta.url),
  'utf8',
);
const componentsCss = readFileSync(
  new URL('../../styles/components.css', import.meta.url),
  'utf8',
);

const scriptMatch = headerSource.match(/<script\b[^>]*>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  throw new Error('Header.astro script block is missing.');
}

const compiledScript = transformSync(scriptMatch[1], {
  loader: 'ts',
  format: 'cjs',
  target: 'es2022',
}).code;

type Listener = (event?: Record<string, unknown>) => void;

function createMockElement() {
  const listeners = new Map<string, Listener[]>();
  const attributes = new Map<string, string>();
  const classes = new Set<string>();

  return {
    attributes,
    classes,
    focus: vi.fn(),
    getAttribute(name: string) {
      return attributes.get(name) ?? null;
    },
    setAttribute(name: string, value: string) {
      attributes.set(name, value);
    },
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
    },
    addEventListener(type: string, listener: Listener) {
      const list = listeners.get(type) ?? [];
      list.push(listener);
      listeners.set(type, list);
    },
    dispatch(type: string, event: Record<string, unknown> = {}) {
      for (const listener of listeners.get(type) ?? []) {
        listener(event);
      }
    },
  };
}

function setupHeaderScript(options?: {
  pathname?: string;
  search?: string;
  langLinks?: Array<{ href: string; target: string }>;
}) {
  const menuToggle = createMockElement();
  menuToggle.setAttribute('aria-expanded', 'false');
  const menuClose = createMockElement();
  const header = createMockElement();
  const navLink = createMockElement();
  const langLink = createMockElement();
  const langTargets = (options?.langLinks ?? []).map((item) => {
    const el = Object.assign(createMockElement(), { href: item.href });
    el.setAttribute('data-lang-target', item.target);
    return el;
  });

  const mobileMenuBase = createMockElement();
  const mobileMenu = {
    ...mobileMenuBase,
    open: false,
    showModal: vi.fn(function (this: { open: boolean }) {
      if (this.open) {
        throw new Error('InvalidStateError: dialog is already open');
      }
      this.open = true;
    }),
    close: vi.fn(function (this: {
      open: boolean;
      dispatch: (t: string) => void;
    }) {
      if (!this.open) return;
      this.open = false;
      this.dispatch('close');
    }),
    querySelectorAll(selector: string) {
      return selector === 'a' ? [navLink, langLink] : [];
    },
  };

  const documentAddEventListener = vi.fn();
  const mediaListeners: Listener[] = [];
  const body = { style: { overflow: '' } };

  const elements: Record<string, unknown> = {
    'mobile-menu-toggle': menuToggle,
    'mobile-menu-close': menuClose,
    'mobile-menu': mobileMenu,
    'site-header': header,
  };

  const mockWindow = {
    scrollY: 0,
    location: {
      origin: 'https://example.org',
      pathname: options?.pathname ?? '/en',
      search: options?.search ?? '',
    },
    addEventListener: vi.fn(),
    matchMedia: vi.fn((query: string) => ({
      media: query,
      matches: false,
      addEventListener(type: string, listener: Listener) {
        if (type === 'change') mediaListeners.push(listener);
      },
    })),
  };

  const mockDocument = {
    body,
    documentElement: { dataset: { locale: 'en' } },
    getElementById: (id: string) => elements[id] ?? null,
    querySelectorAll: (selector: string) =>
      selector === '[data-lang-target]' ? langTargets : [],
    addEventListener: documentAddEventListener,
  };

  const trackEvent = vi.fn();

  runInNewContext(compiledScript, {
    URL,
    document: mockDocument,
    window: mockWindow,
    exports: {},
    require: (id: string) => {
      if (id === '../lib/analytics') {
        return { trackEvent };
      }
      if (id === '../lib/plan-url') {
        return { extractPlanQueryParams };
      }
      throw new Error(`Unexpected require in Header.astro script: ${id}`);
    },
  });

  return {
    menuToggle,
    menuClose,
    mobileMenu,
    navLink,
    langLink,
    langTargets,
    body,
    documentAddEventListener,
    triggerDesktopChange(matches: boolean) {
      for (const listener of mediaListeners) {
        listener({ matches });
      }
    },
  };
}

describe('Header mobile menu modal dialog', () => {
  it('provides localized nav.mobileMenu labels for all supported locales', () => {
    const english = t('en', 'nav.mobileMenu');
    expect(english.trim()).not.toBe('');

    for (const locale of locales) {
      const label = t(locale, 'nav.mobileMenu');
      expect(label.trim(), locale).not.toBe('');
      if (locale !== 'en') {
        expect(label, locale).not.toBe(english);
      }
    }
  });

  it('uses a native <dialog> element and removes duplicate global styles', () => {
    expect(headerSource).toMatch(
      /<dialog\s+class="mobile-menu"\s+id="mobile-menu"\s+aria-label=\{t\('nav\.mobileMenu'\)\}\s*>/,
    );
    expect(headerSource).not.toContain('<div class="mobile-menu"');
    expect(headerSource).not.toContain('visibility: hidden');
    expect(componentsCss).not.toContain('.mobile-menu');
  });

  it('opens with showModal(), locks scroll, focuses close button, and guards repeat opens', () => {
    const {
      menuToggle,
      menuClose,
      mobileMenu,
      body,
      documentAddEventListener,
    } = setupHeaderScript();

    expect(documentAddEventListener).not.toHaveBeenCalledWith(
      'keydown',
      expect.any(Function),
    );

    menuToggle.dispatch('click');

    expect(mobileMenu.showModal).toHaveBeenCalledTimes(1);
    expect(mobileMenu.open).toBe(true);
    expect(menuToggle.getAttribute('aria-expanded')).toBe('true');
    expect(body.style.overflow).toBe('hidden');
    expect(menuClose.focus).toHaveBeenCalledTimes(1);

    // Repeated click while open must not call showModal() again
    menuToggle.dispatch('click');
    expect(mobileMenu.showModal).toHaveBeenCalledTimes(1);
  });

  it('restores focus to toggle button when closed via close button or native Escape', () => {
    const { menuToggle, menuClose, mobileMenu, body } = setupHeaderScript();

    // Close via close button
    menuToggle.dispatch('click');
    menuClose.dispatch('click');

    expect(mobileMenu.close).toHaveBeenCalledTimes(1);
    expect(mobileMenu.open).toBe(false);
    expect(menuToggle.getAttribute('aria-expanded')).toBe('false');
    expect(body.style.overflow).toBe('');
    expect(menuToggle.focus).toHaveBeenCalledTimes(1);

    // Close via native Escape (browser closes dialog and fires close event)
    menuToggle.dispatch('click');
    mobileMenu.open = false;
    mobileMenu.dispatch('close');

    expect(menuToggle.getAttribute('aria-expanded')).toBe('false');
    expect(body.style.overflow).toBe('');
    expect(menuToggle.focus).toHaveBeenCalledTimes(2);
  });

  it('skips restoring focus when closed by activating a menu link', () => {
    const { menuToggle, mobileMenu, navLink, body } = setupHeaderScript();

    menuToggle.dispatch('click');
    navLink.dispatch('click');

    expect(mobileMenu.open).toBe(false);
    expect(menuToggle.getAttribute('aria-expanded')).toBe('false');
    expect(body.style.overflow).toBe('');
    expect(menuToggle.focus).not.toHaveBeenCalled();

    // Subsequent normal close should restore focus again
    menuToggle.dispatch('click');
    mobileMenu.open = false;
    mobileMenu.dispatch('close');
    expect(menuToggle.focus).toHaveBeenCalledTimes(1);
  });

  it('closes without restoring focus when viewport widens to desktop width', () => {
    const { menuToggle, mobileMenu, body, triggerDesktopChange } =
      setupHeaderScript();

    menuToggle.dispatch('click');
    triggerDesktopChange(true);

    expect(mobileMenu.open).toBe(false);
    expect(menuToggle.getAttribute('aria-expanded')).toBe('false');
    expect(body.style.overflow).toBe('');
    expect(menuToggle.focus).not.toHaveBeenCalled();
  });
});

describe('Header and footer navigation i18n and structure', () => {
  it('provides non-empty nav and footer guide keys across all 7 locales', () => {
    const requiredKeys = [
      'nav.home',
      'nav.plan',
      'nav.vdot',
      'nav.guides',
      'nav.main',
      'footer.toolsGuides',
      'footer.allGuides',
    ] as const;

    for (const locale of locales) {
      const localeDict = ui[locale] as Record<string, string>;
      for (const key of requiredKeys) {
        expect(localeDict[key]?.trim(), `${locale}:${key}`).toBeTruthy();
        expect(t(locale, key).trim(), `${locale}:${key}`).not.toBe('');
      }
    }
  });

  it('links Guides to /${locale}/guides/, sets aria-current, uses nav.main, and includes 4-tier desktop breakpoints', () => {
    expect(headerSource).toContain('href: `/${locale}/guides/`');
    expect(headerSource).not.toContain('nsm-training-method');
    expect(headerSource).toContain(
      "aria-current={item.currentPage ? 'page' : undefined}",
    );
    expect(headerSource).toContain("aria-label={t('nav.main')}");
    expect(headerSource).toContain('@media (min-width: 768px)');
    expect(headerSource).toContain('@media (min-width: 1024px)');
    expect(headerSource).toContain('@media (min-width: 1240px)');
  });

  it('marks the header Buy Me a Coffee link for monetization impression and click tracking', () => {
    expect(headerSource).toContain('class="coffee-link"');
    expect(headerSource).toContain('href="https://buymeacoffee.com/jramosg"');
    expect(headerSource).toContain('data-monetization="support"');
    expect(headerSource).toContain('data-monetization-block="header-support"');
    expect(headerSource).toContain('data-placement="header"');
    expect(headerSource).toContain('data-item="buy-me-a-coffee"');
  });

  it('copies only recognized plan query keys on language switch and preserves synced plan links', () => {
    const { langTargets } = setupHeaderScript({
      pathname: '/en/',
      search: '?d=5K&rt=20%3A00&h=6&u=mile&st=dist&other=secret&utm_source=x',
      langLinks: [
        { href: '/es/', target: 'es' },
        { href: '/de/?d=10K&rt=40%3A00&h=7&u=km', target: 'de' },
      ],
    });

    langTargets[0].dispatch('click');
    const esUrl = new URL(langTargets[0].href, 'https://example.org');
    expect(esUrl.pathname).toBe('/es/');
    expect(esUrl.searchParams.get('d')).toBe('5K');
    expect(esUrl.searchParams.get('rt')).toBe('20:00');
    expect(esUrl.searchParams.get('u')).toBe('mile');
    expect(esUrl.searchParams.get('st')).toBe('dist');
    expect(esUrl.searchParams.has('other')).toBe(false);
    expect(esUrl.searchParams.has('utm_source')).toBe(false);

    // Existing search (e.g. set by syncPlanLinks on plan pages) is left intact
    langTargets[1].dispatch('click');
    expect(langTargets[1].href).toBe('/de/?d=10K&rt=40%3A00&h=7&u=km');
  });

  it('does not append query params on language switch when none are recognized plan keys', () => {
    const { langTargets } = setupHeaderScript({
      pathname: '/en/',
      search: '?other=secret&utm_source=x',
      langLinks: [{ href: '/es/', target: 'es' }],
    });

    langTargets[0].dispatch('click');
    expect(langTargets[0].href).toBe('/es/');
  });
});
