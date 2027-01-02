import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';
import { describe, expect, it, vi } from 'vitest';
import { locales } from '../../i18n/ui';
import { vdotCopy } from '../../i18n/vdot-page';
import { buildVdotChart } from '../../lib/vdot-report';
import { createScrollCueController } from '../../lib/vdot-scroll-cues';

const vdotPageSource = readFileSync(
  new URL('../VdotPage.astro', import.meta.url),
  'utf8',
);
const vdotCss = readFileSync(
  new URL('../../styles/vdot.css', import.meta.url),
  'utf8',
);

const scriptMatch = vdotPageSource.match(/<script\b[^>]*>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  throw new Error('VdotPage.astro script block is missing.');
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
  const dataset: Record<string, string> = {};

  return {
    attributes,
    classes,
    dataset,
    textContent: '',
    hidden: false,
    scrollWidth: 0,
    clientWidth: 0,
    scrollLeft: 0,
    scrollHeight: 0,
    clientHeight: 0,
    scrollTop: 0,
    getBoundingClientRect: vi.fn(() => ({ top: 0 })),
    scrollIntoView: vi.fn(),
    querySelector: vi.fn((_selector: string): unknown => null),
    getAttribute(name: string) {
      return attributes.get(name) ?? null;
    },
    setAttribute(name: string, value: string) {
      attributes.set(name, value);
    },
    classList: {
      contains(name: string) {
        return classes.has(name);
      },
      toggle(name: string, force?: boolean) {
        if (force === undefined) {
          if (classes.has(name)) {
            classes.delete(name);
            return false;
          }
          classes.add(name);
          return true;
        }
        if (force) {
          classes.add(name);
          return true;
        }
        classes.delete(name);
        return false;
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

interface SetupOptions {
  scrollWidth?: number;
  clientWidth?: number;
  scrollLeft?: number;
  scrollHeight?: number;
  clientHeight?: number;
  scrollTop?: number;
  cardTop?: number;
  reducedMotion?: boolean;
  unitMiChecked?: boolean;
}

function setupVdotChartScript(options: SetupOptions = {}) {
  const trackEvent = vi.fn();
  const card = createMockElement();
  card.getBoundingClientRect = vi.fn(() => ({
    top: options.cardTop ?? 120,
  }));

  const scroller = createMockElement();
  scroller.scrollWidth = options.scrollWidth ?? 736;
  scroller.clientWidth = options.clientWidth ?? 360;
  scroller.scrollLeft = options.scrollLeft ?? 0;
  scroller.scrollHeight = options.scrollHeight ?? 2000;
  scroller.clientHeight = options.clientHeight ?? 552;
  scroller.scrollTop = options.scrollTop ?? 0;

  const hint = createMockElement();

  const toggleBtn = createMockElement();
  toggleBtn.setAttribute('aria-expanded', 'false');
  toggleBtn.dataset.labelExpand = vdotCopy.en.chartExpand;
  toggleBtn.dataset.labelCollapse = vdotCopy.en.chartCollapse;

  const toggleLabel = createMockElement();
  toggleLabel.textContent = vdotCopy.en.chartExpand;

  const countEl = createMockElement();
  countEl.dataset.countCollapsed = vdotCopy.en.chartShowingPreview;
  countEl.dataset.countExpanded = vdotCopy.en.chartShowingAll;
  countEl.textContent = vdotCopy.en.chartShowingPreview;

  const unitMiInput = { checked: Boolean(options.unitMiChecked) };
  const chartPlanLink = createMockElement();
  chartPlanLink.dataset.raceDistance = '5K';
  chartPlanLink.dataset.unit = 'km';

  const selectors: Record<string, unknown> = {
    '[data-vdot-chart-card]': card,
    '[data-vdot-chart-scroll]': scroller,
    '[data-vdot-chart-hint]': hint,
    '[data-vdot-chart-toggle]': toggleBtn,
    '[data-vdot-chart-toggle-label]': toggleLabel,
    '[data-vdot-chart-count]': countEl,
    '#vdot-unit-mi': unitMiInput,
    '[data-vdot-chart-plan-link]': chartPlanLink,
  };

  const windowListeners = new Map<string, Listener[]>();
  const mockWindow = {
    matchMedia: vi.fn((query: string) => ({
      media: query,
      matches:
        query === '(prefers-reduced-motion: reduce)'
          ? Boolean(options.reducedMotion)
          : false,
    })),
    addEventListener(type: string, listener: Listener) {
      const list = windowListeners.get(type) ?? [];
      list.push(listener);
      windowListeners.set(type, list);
    },
    dispatch(type: string, event: Record<string, unknown> = {}) {
      for (const listener of windowListeners.get(type) ?? []) {
        listener(event);
      }
    },
  };

  const rafQueue: FrameRequestCallback[] = [];
  const requestAnimationFrame = vi.fn((cb: FrameRequestCallback) => {
    rafQueue.push(cb);
    return rafQueue.length;
  });

  const table = createMockElement();
  scroller.querySelector = vi.fn((selector: string) =>
    selector === 'table' ? table : null,
  );

  let resolveFonts!: () => void;
  const fontsReady = new Promise<void>((resolve) => {
    resolveFonts = resolve;
  });

  const resizeObserverInstances: {
    observe: ReturnType<typeof vi.fn>;
    callback: () => void;
  }[] = [];
  class MockResizeObserver {
    observe = vi.fn();
    callback: () => void;
    constructor(callback: () => void) {
      this.callback = callback;
      resizeObserverInstances.push(this);
    }
  }

  const mockDocument = {
    querySelector: (selector: string) => selectors[selector] ?? null,
    fonts: { ready: fontsReady },
  };

  runInNewContext(compiledScript, {
    document: mockDocument,
    window: mockWindow,
    requestAnimationFrame,
    ResizeObserver: MockResizeObserver,
    require: (specifier: string) => {
      if (specifier === '../lib/analytics') {
        return { trackEvent };
      }
      if (specifier === '../lib/vdot-scroll-cues') {
        return { createScrollCueController };
      }
      throw new Error(`Unexpected require in VdotPage script: ${specifier}`);
    },
    exports: {},
  });

  return {
    card,
    scroller,
    table,
    hint,
    toggleBtn,
    toggleLabel,
    countEl,
    unitMiInput,
    chartPlanLink,
    trackEvent,
    mockWindow,
    requestAnimationFrame,
    resolveFonts,
    resizeObserverInstances,
    flushAnimationFrames() {
      while (rafQueue.length > 0) {
        const cb = rafQueue.shift()!;
        cb(0);
      }
    },
  };
}

describe('VdotPage VDOT chart', () => {
  it('provides non-empty localized chart copy across all 7 locales', () => {
    const keys = [
      'chartExpand',
      'chartCollapse',
      'chartShowingPreview',
      'chartShowingAll',
      'chartScrollHint',
      'chartCtaPrompt',
    ] as const;

    for (const key of keys) {
      const english = vdotCopy.en[key];
      expect(english.trim(), `en.${key}`).not.toBe('');

      for (const locale of locales) {
        const value = vdotCopy[locale][key];
        expect(value.trim(), `${locale}.${key}`).not.toBe('');
        if (locale !== 'en') {
          expect(value, `${locale}.${key}`).not.toBe(english);
        }
      }
    }
  });

  it('keeps all 56 VDOT rows, accessible chart landmarks, and guides link', () => {
    expect(buildVdotChart()).toHaveLength(56);
    expect(vdotPageSource).toContain('vp-chart-toolbar');
    expect(vdotPageSource).toContain('vp-chart-card');
    expect(vdotPageSource).toContain('id="vdot-chart-scroll"');
    expect(vdotPageSource).toContain('role="region"');
    expect(vdotPageSource).toContain('aria-controls="vdot-chart-scroll"');
    expect(vdotPageSource).toContain('vp-chart-footer');
    expect(vdotPageSource).toContain('href={`/${locale}/guides/`}');
    expect(vdotPageSource).toContain("t('nav.guides')");
    expect(vdotCss).toContain('.vp-chart-card.is-expanded .vp-chart-scroll');
  });

  it('updates scroll cues and hint visibility on init, scroll, and resize', () => {
    const {
      card,
      scroller,
      hint,
      mockWindow,
      requestAnimationFrame,
      flushAnimationFrames,
    } = setupVdotChartScript({
      scrollWidth: 736,
      clientWidth: 360,
      scrollLeft: 0,
      scrollHeight: 2000,
      clientHeight: 552,
      scrollTop: 0,
    });

    // Initial state: overflows horizontally and vertically, at top-left
    expect(card.classList.contains('has-scroll-x')).toBe(true);
    expect(card.classList.contains('is-scrolled-x')).toBe(false);
    expect(card.classList.contains('has-scroll-right')).toBe(true);
    expect(card.classList.contains('is-at-bottom')).toBe(false);
    expect(hint.hidden).toBe(false);
    expect(requestAnimationFrame).not.toHaveBeenCalled();

    // Burst horizontal scroll events coalesce into one animation frame
    scroller.scrollLeft = 20;
    scroller.dispatch('scroll');
    scroller.scrollLeft = 40;
    scroller.dispatch('scroll');
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
    flushAnimationFrames();
    expect(card.classList.contains('has-scroll-x')).toBe(true);
    expect(card.classList.contains('is-scrolled-x')).toBe(true);
    expect(card.classList.contains('has-scroll-right')).toBe(true);

    // Scrolled all the way to the right and bottom
    scroller.scrollLeft = 376;
    scroller.scrollTop = 1448;
    scroller.dispatch('scroll');
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
    flushAnimationFrames();
    expect(card.classList.contains('is-scrolled-x')).toBe(true);
    expect(card.classList.contains('has-scroll-right')).toBe(false);
    expect(card.classList.contains('is-at-bottom')).toBe(true);

    // Resize so table fits completely without overflow
    scroller.scrollWidth = 736;
    scroller.clientWidth = 736;
    scroller.scrollLeft = 0;
    scroller.scrollHeight = 552;
    scroller.clientHeight = 552;
    scroller.scrollTop = 0;
    mockWindow.dispatch('resize');
    expect(requestAnimationFrame).toHaveBeenCalledTimes(3);
    flushAnimationFrames();

    expect(card.classList.contains('has-scroll-x')).toBe(false);
    expect(card.classList.contains('is-scrolled-x')).toBe(false);
    expect(card.classList.contains('has-scroll-right')).toBe(false);
    expect(card.classList.contains('is-at-bottom')).toBe(true);
    expect(hint.hidden).toBe(true);
  });

  it('toggles expanded state, aria-expanded, label, count, and schedules rAF', () => {
    const {
      card,
      scroller,
      toggleBtn,
      toggleLabel,
      countEl,
      requestAnimationFrame,
      flushAnimationFrames,
    } = setupVdotChartScript({
      scrollHeight: 2000,
      clientHeight: 552,
      scrollTop: 0,
    });

    // Expand
    toggleBtn.dispatch('click');
    expect(card.classList.contains('is-expanded')).toBe(true);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(toggleLabel.textContent).toBe(vdotCopy.en.chartCollapse);
    expect(countEl.textContent).toBe(vdotCopy.en.chartShowingAll);
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

    scroller.clientHeight = 2000;
    flushAnimationFrames();
    expect(card.classList.contains('is-at-bottom')).toBe(true);

    // Collapse
    scroller.clientHeight = 552;
    toggleBtn.dispatch('click');
    expect(card.classList.contains('is-expanded')).toBe(false);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(toggleLabel.textContent).toBe(vdotCopy.en.chartExpand);
    expect(countEl.textContent).toBe(vdotCopy.en.chartShowingPreview);
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);

    flushAnimationFrames();
    expect(card.classList.contains('is-at-bottom')).toBe(false);
  });

  it('scrolls card back into view on collapse only when its top is above viewport', () => {
    // 1. Collapsing with top < 0 and reduced motion off -> smooth scrollIntoView
    const smooth = setupVdotChartScript({
      cardTop: -240,
      reducedMotion: false,
    });
    smooth.toggleBtn.dispatch('click'); // expand
    expect(smooth.card.scrollIntoView).not.toHaveBeenCalled();

    smooth.toggleBtn.dispatch('click'); // collapse
    expect(smooth.card.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(smooth.card.scrollIntoView).toHaveBeenCalledWith({
      block: 'start',
      behavior: 'smooth',
    });

    // 2. Collapsing with top < 0 and prefers-reduced-motion: reduce -> auto scrollIntoView
    const reduced = setupVdotChartScript({
      cardTop: -120,
      reducedMotion: true,
    });
    reduced.toggleBtn.dispatch('click'); // expand
    reduced.toggleBtn.dispatch('click'); // collapse
    expect(reduced.card.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(reduced.card.scrollIntoView).toHaveBeenCalledWith({
      block: 'start',
      behavior: 'auto',
    });

    // 3. Collapsing with top >= 0 -> does not scrollIntoView
    const visible = setupVdotChartScript({ cardTop: 0, reducedMotion: false });
    visible.toggleBtn.dispatch('click'); // expand
    visible.toggleBtn.dispatch('click'); // collapse
    expect(visible.card.scrollIntoView).not.toHaveBeenCalled();
  });

  it('re-evaluates scroll cues and hint visibility after document.fonts.ready and ResizeObserver', async () => {
    const {
      card,
      scroller,
      table,
      hint,
      resolveFonts,
      resizeObserverInstances,
      flushAnimationFrames,
    } = setupVdotChartScript({
      scrollWidth: 736,
      clientWidth: 764,
      scrollHeight: 552,
      clientHeight: 552,
    });

    // Before fonts load, table appears to fit horizontally.
    expect(card.classList.contains('has-scroll-x')).toBe(false);
    expect(hint.hidden).toBe(true);
    expect(resizeObserverInstances).toHaveLength(1);
    expect(resizeObserverInstances[0].observe).toHaveBeenCalledWith(scroller);
    expect(resizeObserverInstances[0].observe).toHaveBeenCalledWith(table);

    // Web fonts settle and widen the table beyond clientWidth.
    scroller.scrollWidth = 774;
    resolveFonts();
    await Promise.resolve();
    await Promise.resolve();
    flushAnimationFrames();

    expect(card.classList.contains('has-scroll-x')).toBe(true);
    expect(card.classList.contains('has-scroll-right')).toBe(true);
    expect(hint.hidden).toBe(false);

    // ResizeObserver callback updates cues when container widens again.
    scroller.clientWidth = 864;
    resizeObserverInstances[0].callback();
    flushAnimationFrames();
    expect(card.classList.contains('has-scroll-x')).toBe(false);
    expect(hint.hidden).toBe(true);
  });

  it('orders SupportCard above RetestSignup and assigns distinct placements to every VDOT monetization surface', () => {
    const supportIndex = vdotPageSource.indexOf(
      '<SupportCard locale={locale} placement="vdot-results-support" />',
    );
    const retestIndex = vdotPageSource.indexOf('<RetestSignup');
    expect(supportIndex).toBeGreaterThan(-1);
    expect(retestIndex).toBeGreaterThan(-1);
    expect(supportIndex).toBeLessThan(retestIndex);

    expect(vdotPageSource).toContain('placement="vdot-results-support"');
    expect(vdotPageSource).toContain('placement="vdot-results-retest"');
    expect(vdotPageSource).toContain('data-placement="vdot-chart"');
    expect(vdotPageSource).toContain('placement="vdot-bottom-recs"');
    expect(vdotPageSource).not.toContain('placement="vdot-results"');
  });

  it('tracks vdot_chart_expand on expand only with active unit and tracks post-chart vdot_plan_click', () => {
    const { toggleBtn, unitMiInput, chartPlanLink, trackEvent } =
      setupVdotChartScript({ unitMiChecked: false });

    // Expanding in km emits vdot_chart_expand with unit=km
    toggleBtn.dispatch('click');
    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenLastCalledWith('vdot_chart_expand', {
      unit: 'km',
    });

    // Collapsing does not emit vdot_chart_expand
    toggleBtn.dispatch('click');
    expect(trackEvent).toHaveBeenCalledTimes(1);

    // Expanding after switching to mi emits unit=mile
    unitMiInput.checked = true;
    toggleBtn.dispatch('click');
    expect(trackEvent).toHaveBeenCalledTimes(2);
    expect(trackEvent).toHaveBeenLastCalledWith('vdot_chart_expand', {
      unit: 'mile',
    });

    // Clicking the synchronized post-chart plan CTA emits vdot_plan_click
    chartPlanLink.dataset.raceDistance = '10K';
    chartPlanLink.dataset.unit = 'mile';
    chartPlanLink.dispatch('click');
    expect(trackEvent).toHaveBeenCalledTimes(3);
    expect(trackEvent).toHaveBeenLastCalledWith('vdot_plan_click', {
      raceDistance: '10K',
      unit: 'mile',
      placement: 'vdot-chart',
    });
  });
});
