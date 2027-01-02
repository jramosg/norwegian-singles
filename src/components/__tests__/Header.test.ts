import { describe, expect, it, vi } from 'vitest';
import { loadAstroScript, runAstroScript } from '../../test-utils/astro-script';
import { createMockElement, type MockListener } from '../../test-utils/dom';

const compiledScript = loadAstroScript(
  new URL('../Header.astro', import.meta.url),
  { compile: true },
);

function setupHeaderScript() {
  const menuToggle = createMockElement();
  menuToggle.setAttribute('aria-expanded', 'false');
  const menuClose = createMockElement();
  const header = createMockElement();
  const navLink = createMockElement();
  const langLink = createMockElement();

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
  const mediaListeners: MockListener[] = [];
  const body = { style: { overflow: '' } };

  const elements: Record<string, unknown> = {
    'mobile-menu-toggle': menuToggle,
    'mobile-menu-close': menuClose,
    'mobile-menu': mobileMenu,
    'site-header': header,
  };

  const mockWindow = {
    scrollY: 0,
    location: { pathname: '/en' },
    addEventListener: vi.fn(),
    matchMedia: vi.fn((query: string) => ({
      media: query,
      matches: false,
      addEventListener(type: string, listener: MockListener) {
        if (type === 'change') mediaListeners.push(listener);
      },
    })),
  };

  const mockDocument = {
    body,
    documentElement: { dataset: { locale: 'en' } },
    getElementById: (id: string) => elements[id] ?? null,
    querySelectorAll: () => [],
    addEventListener: documentAddEventListener,
  };

  const trackEvent = vi.fn();

  runAstroScript(compiledScript, {
    document: mockDocument,
    window: mockWindow,
    require: (id: string) => {
      if (id === '../lib/analytics') {
        return { trackEvent };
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
