import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useTranslations } from '../../../i18n/ui';
import * as marathonBuildLib from '../../../lib/marathon-build';
import * as pacesLib from '../../../lib/paces';
import { createPlan } from '../../../lib/plan-generator';
import * as shareCardLib from '../../../lib/share-card';
import * as taperingLib from '../../../lib/tapering';
import * as trainingPlansLib from '../../../lib/training-plans';
import { buildAdaptedWeeklyPlan } from '../../../lib/training-plans';
import * as weeklyVolumeLib from '../../../lib/weekly-volume';
import {
  computeWeeklyVolume,
  formatVolumePercent,
} from '../../../lib/weekly-volume';
import * as workoutExportLib from '../../../lib/workout-export';
import type { Locale } from '../../../types';
import PlanViewer, {
  WeeklySummaryBar,
  normalizeRunDaysPreference,
} from '../PlanViewer';

const ALL_LOCALES: Locale[] = ['en', 'es', 'ko', 'de', 'fr', 'it', 'pt-BR'];

const samplePlan = createPlan({
  raceDistance: '5K',
  raceTime: '20:00',
  weeklyHours: 6,
  unit: 'km',
});

describe('PlanViewer summary bar', () => {
  it.each(ALL_LOCALES)(
    'renders role="img" with localized aria-label and gap styles for %s',
    (locale) => {
      const html = renderToStaticMarkup(
        createElement(PlanViewer, { locale, initialPlan: samplePlan }),
      );

      const t = useTranslations(locale);
      const weekly = buildAdaptedWeeklyPlan(samplePlan.input.weeklyHours, {});
      const summary = computeWeeklyVolume(weekly, samplePlan.paces);
      const subTPct = Number(summary.subTPercent.toFixed(1));
      const easyPct = Number((100 - subTPct).toFixed(1));
      const subTShare = t('plan.summarySubTShare').replace(
        '{percent}',
        formatVolumePercent(subTPct, locale),
      );
      const easyShare = t('plan.summaryEasyShare').replace(
        '{percent}',
        formatVolumePercent(easyPct, locale),
      );
      const expectedAriaLabel = `${t('plan.summaryBarAria')}: ${subTShare}, ${easyShare}`;

      expect(html).toContain(
        `class="pv-summary-bar" role="img" aria-label="${expectedAriaLabel}"`,
      );
      expect(html).not.toContain('role="progressbar"');
      expect(html).not.toContain('aria-valuemin');
      expect(html).not.toContain('aria-valuemax');
      expect(html).not.toContain('aria-valuenow');

      expect(html).toContain(
        `class="pv-summary-bar-subt" aria-hidden="true" style="flex:${subTPct} 1 0%"`,
      );
      expect(html).toContain(
        `class="pv-summary-bar-easy" aria-hidden="true" style="flex:${easyPct} 1 0%"`,
      );

      expect(html).toContain(
        `<div class="pv-summary-bar-labels"><span>${subTShare}</span><span>${easyShare}</span></div>`,
      );

      expect(html).toMatch(
        /\.pv-summary-bar\s*\{[^}]*gap:\s*2px;[^}]*background:\s*var\(--paper\);/s,
      );
      expect(html).toMatch(
        /@media\s*\(forced-colors:\s*active\)\s*\{\s*\.pv-summary-bar\s*\{\s*border:\s*1px solid CanvasText;\s*\}\s*\}/s,
      );
    },
  );

  it('omits the Sub-T segment when subTPct is 0 so no stray gap appears', () => {
    const html = renderToStaticMarkup(
      createElement(WeeklySummaryBar, {
        locale: 'en',
        subTPct: 0,
        easyPct: 100,
      }),
    );

    expect(html).toContain(
      'class="pv-summary-bar" role="img" aria-label="Sub-T vs Easy distribution: Sub-T 0.0%, Easy 100.0%"',
    );
    expect(html).not.toContain('pv-summary-bar-subt');
    expect(html).toContain(
      'class="pv-summary-bar-easy" aria-hidden="true" style="flex:100 1 0%"',
    );
  });

  it('omits the Easy segment when subTPct is 100 so no stray gap appears', () => {
    const html = renderToStaticMarkup(
      createElement(WeeklySummaryBar, {
        locale: 'en',
        subTPct: 100,
        easyPct: 0,
      }),
    );

    expect(html).toContain(
      'class="pv-summary-bar" role="img" aria-label="Sub-T vs Easy distribution: Sub-T 100.0%, Easy 0.0%"',
    );
    expect(html).toContain(
      'class="pv-summary-bar-subt" aria-hidden="true" style="flex:100 1 0%"',
    );
    expect(html).not.toContain('pv-summary-bar-easy');
  });
});

interface TestFiber {
  type: unknown;
  props: Record<string, unknown>;
  hooks: unknown[];
  memoizedProps?: Record<string, unknown>;
  memoizedOutput?: unknown;
  child: TestFiber | null;
  children: TestFiber[];
  parent: TestFiber | null;
  renderFn?: () => unknown;
}

interface HostNode {
  type: string;
  props: Record<string, unknown>;
  children: unknown;
}

function shallowEqualProps(
  a: Record<string, unknown> | undefined,
  b: Record<string, unknown> | undefined,
): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (
      !Object.prototype.hasOwnProperty.call(b, key) ||
      !Object.is(a[key], b[key])
    ) {
      return false;
    }
  }
  return true;
}

function mountReactTree(rootElement: React.ReactElement) {
  const internals = (
    React as unknown as {
      __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE: {
        H: unknown;
      };
    }
  ).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;

  let activeFiber: TestFiber | null = null;
  let hookIdx = 0;

  const rerenderSubtree = (fiber: TestFiber) => {
    if (!fiber.renderFn) return;
    const prevH = internals.H;
    internals.H = dispatcher;
    activeFiber = fiber;
    hookIdx = 0;
    let rendered: unknown;
    try {
      rendered = fiber.renderFn();
    } finally {
      internals.H = prevH;
      activeFiber = null;
    }
    const res = reconcile(rendered, fiber.child, fiber);
    fiber.child = res.fiber;
    fiber.memoizedOutput = res.node;
  };

  const dispatcher = {
    useState<T>(initial: T | (() => T)) {
      const fiber = activeFiber!;
      const idx = hookIdx++;
      if (fiber.hooks.length <= idx) {
        fiber.hooks.push(
          typeof initial === 'function' ? (initial as () => T)() : initial,
        );
      }
      const setState = (val: T | ((prev: T) => T)) => {
        const next =
          typeof val === 'function'
            ? (val as (prev: T) => T)(fiber.hooks[idx] as T)
            : val;
        if (!Object.is(fiber.hooks[idx], next)) {
          fiber.hooks[idx] = next;
          rerenderSubtree(fiber);
        }
      };
      return [fiber.hooks[idx] as T, setState] as const;
    },
    useMemo<T>(fn: () => T, deps?: unknown[]) {
      const fiber = activeFiber!;
      const idx = hookIdx++;
      const prev = fiber.hooks[idx] as
        { value: T; deps?: unknown[] } | undefined;
      if (
        prev &&
        deps &&
        prev.deps &&
        deps.length === prev.deps.length &&
        deps.every((d, i) => Object.is(d, prev.deps![i]))
      ) {
        return prev.value;
      }
      const value = fn();
      fiber.hooks[idx] = { value, deps };
      return value;
    },
    useCallback<T>(fn: T, deps?: unknown[]) {
      return dispatcher.useMemo(() => fn, deps);
    },
    useRef<T>(initial: T) {
      const fiber = activeFiber!;
      const idx = hookIdx++;
      if (fiber.hooks.length <= idx) {
        fiber.hooks.push({ current: initial });
      }
      return fiber.hooks[idx] as { current: T };
    },
    useId() {
      const fiber = activeFiber!;
      const idx = hookIdx++;
      if (fiber.hooks.length <= idx) {
        fiber.hooks.push(`:r${idx}:`);
      }
      return fiber.hooks[idx] as string;
    },
    useEffect() {},
    useLayoutEffect() {},
    useContext(ctx: { _currentValue: unknown }) {
      return ctx._currentValue;
    },
  };

  function reconcile(
    element: unknown,
    prevFiber: TestFiber | null,
    parent: TestFiber | null,
  ): { node: unknown; fiber: TestFiber | null } {
    if (
      element == null ||
      typeof element === 'boolean' ||
      typeof element === 'string' ||
      typeof element === 'number'
    ) {
      return { node: element, fiber: null };
    }
    if (Array.isArray(element)) {
      const prevChildren =
        prevFiber?.type === 'ARRAY' ? prevFiber.children : [];
      const nextChildren: TestFiber[] = [];
      const nodes = element.map((item, i) => {
        const res = reconcile(item, prevChildren[i] ?? null, parent);
        nextChildren.push(
          res.fiber ?? {
            type: 'PRIMITIVE',
            props: {},
            hooks: [],
            child: null,
            children: [],
            parent,
            memoizedOutput: res.node,
          },
        );
        return res.node;
      });
      const arrayFiber: TestFiber = {
        type: 'ARRAY',
        props: {},
        hooks: [],
        child: null,
        children: nextChildren,
        parent,
        memoizedOutput: nodes,
      };
      return { node: nodes, fiber: arrayFiber };
    }

    const el = element as {
      type: unknown;
      props: Record<string, unknown>;
    };
    const { type, props } = el;

    if (type === React.Fragment) {
      return reconcile(props?.children, prevFiber, parent);
    }

    if (
      typeof type === 'object' &&
      type !== null &&
      (type as { $$typeof?: symbol }).$$typeof === Symbol.for('react.memo')
    ) {
      const inner = (type as { type: (p: Record<string, unknown>) => unknown })
        .type;
      if (
        prevFiber &&
        prevFiber.type === inner &&
        shallowEqualProps(prevFiber.memoizedProps, props)
      ) {
        return { node: prevFiber.memoizedOutput, fiber: prevFiber };
      }
      const fiber: TestFiber =
        prevFiber && prevFiber.type === inner
          ? prevFiber
          : {
              type: inner,
              props,
              hooks: [],
              child: null,
              children: [],
              parent,
            };
      fiber.props = props;
      fiber.memoizedProps = props;
      fiber.renderFn = () => inner(fiber.props);
      rerenderSubtree(fiber);
      return { node: fiber.memoizedOutput, fiber };
    }

    if (typeof type === 'function') {
      const fn = type as {
        (p: Record<string, unknown>): unknown;
        prototype?: { isReactComponent?: unknown };
      };
      if (fn.prototype && fn.prototype.isReactComponent) {
        const ClassCtor = fn as unknown as new (p: Record<string, unknown>) => {
          render: () => unknown;
        };
        const inst = new ClassCtor(props);
        const fiber: TestFiber =
          prevFiber && prevFiber.type === type
            ? prevFiber
            : {
                type,
                props,
                hooks: [],
                child: null,
                children: [],
                parent,
              };
        fiber.props = props;
        const res = reconcile(inst.render(), fiber.child, fiber);
        fiber.child = res.fiber;
        fiber.memoizedOutput = res.node;
        return { node: res.node, fiber };
      }
      const fiber: TestFiber =
        prevFiber && prevFiber.type === type
          ? prevFiber
          : {
              type,
              props,
              hooks: [],
              child: null,
              children: [],
              parent,
            };
      fiber.props = props;
      fiber.renderFn = () => fn(fiber.props);
      rerenderSubtree(fiber);
      return { node: fiber.memoizedOutput, fiber };
    }

    // Host element
    const fiber: TestFiber =
      prevFiber && prevFiber.type === type
        ? prevFiber
        : {
            type,
            props,
            hooks: [],
            child: null,
            children: [],
            parent,
          };
    fiber.props = props;
    const res = reconcile(props?.children, fiber.child, fiber);
    fiber.child = res.fiber;
    const hostNode: HostNode = {
      type: String(type),
      props,
      children: res.node,
    };
    fiber.memoizedOutput = hostNode;
    return { node: hostNode, fiber };
  }

  const root = reconcile(rootElement, null, null);

  function collectNodes(
    fiber: TestFiber | null,
    out: HostNode[] = [],
  ): HostNode[] {
    if (!fiber) return out;
    if (
      typeof fiber.type === 'string' &&
      fiber.type !== 'ARRAY' &&
      fiber.type !== 'PRIMITIVE'
    ) {
      out.push({
        type: fiber.type,
        props: fiber.props,
        children: fiber.child?.memoizedOutput,
      });
    }
    if (fiber.child) collectNodes(fiber.child, out);
    for (const c of fiber.children) collectNodes(c, out);
    return out;
  }

  return {
    getNodes: () => collectNodes(root.fiber),
    findNode: (predicate: (node: HostNode) => boolean) =>
      collectNodes(root.fiber).find(predicate),
    findAll: (predicate: (node: HostNode) => boolean) =>
      collectNodes(root.fiber).filter(predicate),
  };
}

describe('PlanViewer memoization and transient UI state isolation', () => {
  const originalGlobals = new Map<string, PropertyDescriptor | undefined>();
  const stubGlobal = (name: string, value: unknown) => {
    if (!originalGlobals.has(name)) {
      originalGlobals.set(
        name,
        Object.getOwnPropertyDescriptor(globalThis, name),
      );
    }
    Object.defineProperty(globalThis, name, {
      value,
      configurable: true,
      writable: true,
    });
  };

  afterEach(() => {
    vi.restoreAllMocks();
    for (const [name, desc] of originalGlobals) {
      if (desc) {
        Object.defineProperty(globalThis, name, desc);
      } else {
        delete (globalThis as Record<string, unknown>)[name];
      }
    }
    originalGlobals.clear();
  });

  it('skips TaperTable computation while hidden, preserves panelProps ARIA, and avoids recomputations on transient UI updates', async () => {
    const marathonSamplePlan = createPlan({
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
      marathonDate: '2027-04-18',
    });

    const getRangesSpy = vi.spyOn(pacesLib, 'getTrainingPaceRanges');
    const buildWeeklySpy = vi.spyOn(trainingPlansLib, 'buildAdaptedWeeklyPlan');
    const applySubTSpy = vi.spyOn(
      trainingPlansLib,
      'applySubTModeToWeeklyPlan',
    );
    const computeVolSpy = vi.spyOn(weeklyVolumeLib, 'computeWeeklyVolume');
    const adjacentSpy = vi.spyOn(trainingPlansLib, 'findAdjacentSubTDays');
    const displayIndicesSpy = vi.spyOn(
      trainingPlansLib,
      'getDisplayDayIndices',
    );
    const stepBreakdownSpy = vi.spyOn(
      workoutExportLib,
      'getSessionStepBreakdown',
    );
    const adaptTaperSpy = vi.spyOn(taperingLib, 'adaptTaperPlan');
    const buildMarathonSpy = vi.spyOn(marathonBuildLib, 'buildMarathonPlan');

    // Mock browser APIs for share actions and URL sync
    stubGlobal('window', {
      location: {
        href: 'https://example.com/en/plan',
        hash: '',
        search: '',
        pathname: '/en/plan',
      },
      history: {
        replaceState: vi.fn(),
      },
      setTimeout: vi.fn(() => 1),
      clearTimeout: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
      print: vi.fn(),
    });
    stubGlobal('document', {
      querySelectorAll: vi.fn(() => []),
    });
    vi.spyOn(shareCardLib, 'sharePlanLink').mockResolvedValue('clipboard');
    vi.spyOn(shareCardLib, 'sharePlanCard').mockResolvedValue('downloaded');

    // Warm Intl.NumberFormat cache on initial mount, then spy on subsequent calls
    const tree = mountReactTree(
      createElement(PlanViewer, {
        locale: 'en',
        initialPlan: marathonSamplePlan,
      }),
    );

    // Taper panel is hidden on initial Week view -> 0 adaptTaperPlan calls, ARIA preserved
    expect(adaptTaperSpy).toHaveBeenCalledTimes(0);
    expect(buildMarathonSpy).toHaveBeenCalledTimes(0);
    const taperPanel = tree.findNode(
      (n) =>
        n.type === 'div' &&
        typeof n.props.className === 'string' &&
        n.props.className === 'pv-taper',
    );
    expect(taperPanel).toBeDefined();
    expect(taperPanel?.props.role).toBe('tabpanel');
    expect(taperPanel?.props.hidden).toBe(true);
    expect(typeof taperPanel?.props.id).toBe('string');
    expect(typeof taperPanel?.props['aria-labelledby']).toBe('string');

    // Clear initial mount counts and spy on Intl.NumberFormat
    const numberFormatSpy = vi.spyOn(Intl, 'NumberFormat');
    const resetSpies = () => {
      getRangesSpy.mockClear();
      buildWeeklySpy.mockClear();
      applySubTSpy.mockClear();
      computeVolSpy.mockClear();
      adjacentSpy.mockClear();
      displayIndicesSpy.mockClear();
      stepBreakdownSpy.mockClear();
      adaptTaperSpy.mockClear();
      buildMarathonSpy.mockClear();
      numberFormatSpy.mockClear();
    };
    resetSpies();

    // 1. Transient drag-and-drop updates (dragSourceDay, dragOverDay)
    const dayCards = tree.findAll(
      (n) =>
        n.type === 'div' &&
        typeof n.props.className === 'string' &&
        n.props.className.startsWith('pv-day '),
    );
    expect(dayCards.length).toBe(7);

    (dayCards[0].props.onDragStart as (e: unknown) => void)({
      dataTransfer: { effectAllowed: '', setData: vi.fn() },
    });
    (dayCards[1].props.onDragOver as (e: unknown) => void)({
      preventDefault: vi.fn(),
      dataTransfer: { dropEffect: '' },
    });
    (dayCards[2].props.onDragOver as (e: unknown) => void)({
      preventDefault: vi.fn(),
      dataTransfer: { dropEffect: '' },
    });
    (dayCards[2].props.onDragLeave as () => void)();
    (dayCards[0].props.onDragEnd as () => void)();

    expect(getRangesSpy).not.toHaveBeenCalled();
    expect(buildWeeklySpy).not.toHaveBeenCalled();
    expect(applySubTSpy).not.toHaveBeenCalled();
    expect(computeVolSpy).not.toHaveBeenCalled();
    expect(adjacentSpy).not.toHaveBeenCalled();
    expect(displayIndicesSpy).not.toHaveBeenCalled();
    expect(stepBreakdownSpy).not.toHaveBeenCalled();
    expect(adaptTaperSpy).not.toHaveBeenCalled();
    expect(numberFormatSpy).not.toHaveBeenCalled();

    // 2. Transient swap selection (swapSourceDay)
    const swapButtons = tree.findAll(
      (n) =>
        n.type === 'button' &&
        typeof n.props.className === 'string' &&
        n.props.className.startsWith('pv-swap-btn'),
    );
    expect(swapButtons.length).toBe(7);
    (swapButtons[0].props.onClick as () => void)();
    const selectedDay = tree.findNode(
      (n) =>
        n.type === 'div' &&
        typeof n.props.className === 'string' &&
        n.props.className.includes('is-swap-source'),
    );
    expect(selectedDay).toBeDefined();
    // Cancel swap
    const cancelBtn = tree.findNode(
      (n) =>
        n.type === 'button' &&
        typeof n.props.className === 'string' &&
        n.props.className.includes('is-selected'),
    );
    (cancelBtn!.props.onClick as () => void)();

    expect(getRangesSpy).not.toHaveBeenCalled();
    expect(buildWeeklySpy).not.toHaveBeenCalled();
    expect(applySubTSpy).not.toHaveBeenCalled();
    expect(computeVolSpy).not.toHaveBeenCalled();
    expect(adjacentSpy).not.toHaveBeenCalled();
    expect(displayIndicesSpy).not.toHaveBeenCalled();
    expect(stepBreakdownSpy).not.toHaveBeenCalled();
    expect(numberFormatSpy).not.toHaveBeenCalled();

    // 3. Transient share actions (copied, imgBusy, shareStatus)
    const shareBtn = tree.findNode(
      (n) => n.type === 'button' && n.props['aria-label'] === 'Share plan',
    );
    const shareImgBtn = tree.findNode(
      (n) => n.type === 'button' && n.props['aria-label'] === 'Share as image',
    );
    expect(shareBtn).toBeDefined();
    expect(shareImgBtn).toBeDefined();

    await (shareBtn!.props.onClick as () => Promise<void>)();
    await (shareImgBtn!.props.onClick as () => Promise<void>)();

    expect(getRangesSpy).not.toHaveBeenCalled();
    expect(buildWeeklySpy).not.toHaveBeenCalled();
    expect(applySubTSpy).not.toHaveBeenCalled();
    expect(computeVolSpy).not.toHaveBeenCalled();
    expect(adjacentSpy).not.toHaveBeenCalled();
    expect(displayIndicesSpy).not.toHaveBeenCalled();
    expect(stepBreakdownSpy).not.toHaveBeenCalled();
    expect(numberFormatSpy).not.toHaveBeenCalled();

    // 4. Tab switching between Week and Paces -> 0 recomputations
    const findTab = (name: string) =>
      tree.findNode(
        (n) =>
          n.type === 'button' &&
          n.props.role === 'tab' &&
          typeof n.props.id === 'string' &&
          n.props.id.endsWith(`-tab-${name}`),
      );

    (findTab('paces')!.props.onClick as () => void)();
    (findTab('week')!.props.onClick as () => void)();

    expect(getRangesSpy).not.toHaveBeenCalled();
    expect(buildWeeklySpy).not.toHaveBeenCalled();
    expect(applySubTSpy).not.toHaveBeenCalled();
    expect(computeVolSpy).not.toHaveBeenCalled();
    expect(adjacentSpy).not.toHaveBeenCalled();
    expect(displayIndicesSpy).not.toHaveBeenCalled();
    expect(stepBreakdownSpy).not.toHaveBeenCalled();
    expect(adaptTaperSpy).not.toHaveBeenCalled();
    expect(numberFormatSpy).not.toHaveBeenCalled();

    // 5. Switching to Taper tab mounts the 4 TaperTables on demand
    (findTab('taper')!.props.onClick as () => void)();
    expect(adaptTaperSpy).toHaveBeenCalledTimes(4);
    expect(buildWeeklySpy).not.toHaveBeenCalled();
    expect(computeVolSpy).not.toHaveBeenCalled();

    // 6. Switching to Marathon tab and toggling a week accordion does not recompute marathon plan or step breakdowns
    resetSpies();
    (findTab('marathon')!.props.onClick as () => void)();
    expect(buildMarathonSpy).toHaveBeenCalledTimes(1);
    expect(stepBreakdownSpy).toHaveBeenCalled();

    resetSpies();
    const weekHeaderBtn = tree.findNode(
      (n) => n.type === 'button' && n.props.className === 'mb-week-header',
    );
    expect(weekHeaderBtn).toBeDefined();
    (weekHeaderBtn!.props.onClick as () => void)();
    expect(buildMarathonSpy).not.toHaveBeenCalled();
    expect(getRangesSpy).not.toHaveBeenCalled();
    expect(stepBreakdownSpy).not.toHaveBeenCalled();

    // 7. Reactive input update (display mode road -> treadmill) recomputes step breakdowns immediately
    (findTab('week')!.props.onClick as () => void)();
    resetSpies();
    const treadmillBtn = tree.findNode(
      (n) =>
        n.type === 'button' &&
        typeof n.props.className === 'string' &&
        n.props.className.startsWith('unit-toggle-btn') &&
        n.props.children === 'Treadmill',
    );
    expect(treadmillBtn).toBeDefined();
    (treadmillBtn!.props.onClick as () => void)();
    expect(stepBreakdownSpy).toHaveBeenCalled();
    expect(buildWeeklySpy).not.toHaveBeenCalled();
    expect(computeVolSpy).not.toHaveBeenCalled();
  });
});

describe('normalizeRunDaysPreference', () => {
  it('preserves explicit 6-day selection on 4.5 h/week plans while keeping unset preferences unset', () => {
    // 4.5 h/week default is 6 days: unset stays unset (7-day marathon default),
    // but switching 5 -> 6 preserves explicit 6 so marathon stays on 6 days.
    expect(normalizeRunDaysPreference(undefined, 6)).toBeUndefined();
    expect(normalizeRunDaysPreference(5, 6)).toBe(5);
    expect(normalizeRunDaysPreference(6, 6)).toBe(6);

    // 5.5–9 h/week default is 7 days: 7 matches both weekly and marathon defaults.
    expect(normalizeRunDaysPreference(7, 7)).toBeUndefined();
    expect(normalizeRunDaysPreference(6, 7)).toBe(6);
  });
});
