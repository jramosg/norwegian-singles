import { describe, expect, it, vi } from 'vitest';
import {
  createScrollCueController,
  type ScrollCueScroller,
} from '../vdot-scroll-cues';

interface MockGeometry {
  scrollWidth: number;
  clientWidth: number;
  scrollLeft: number;
  scrollHeight: number;
  clientHeight: number;
  scrollTop: number;
}

function createHarness(initial: MockGeometry, withHint = true) {
  const geom: MockGeometry = { ...initial };
  const readCounts = {
    scrollWidth: 0,
    clientWidth: 0,
    scrollLeft: 0,
    scrollHeight: 0,
    clientHeight: 0,
    scrollTop: 0,
  };

  const scroller: ScrollCueScroller = {
    get scrollWidth() {
      readCounts.scrollWidth += 1;
      return geom.scrollWidth;
    },
    get clientWidth() {
      readCounts.clientWidth += 1;
      return geom.clientWidth;
    },
    get scrollLeft() {
      readCounts.scrollLeft += 1;
      return geom.scrollLeft;
    },
    get scrollHeight() {
      readCounts.scrollHeight += 1;
      return geom.scrollHeight;
    },
    get clientHeight() {
      readCounts.clientHeight += 1;
      return geom.clientHeight;
    },
    get scrollTop() {
      readCounts.scrollTop += 1;
      return geom.scrollTop;
    },
  };

  const classes = new Map<string, boolean>();
  const toggle = vi.fn<(token: string, force?: boolean) => boolean>(
    (token, force) => {
      const next = force ?? !classes.get(token);
      classes.set(token, next);
      return next;
    },
  );
  const card = { classList: { toggle } };

  let hintHiddenValue = false;
  let hintWrites = 0;
  const hint = withHint
    ? {
        get hidden() {
          return hintHiddenValue;
        },
        set hidden(value: boolean) {
          hintWrites += 1;
          hintHiddenValue = value;
        },
      }
    : null;

  const pendingFrames: Array<() => void> = [];
  const scheduleFrame = vi.fn<(cb: () => void) => number>((cb) => {
    pendingFrames.push(cb);
    return pendingFrames.length;
  });

  const flushFrame = () => {
    const next = pendingFrames.shift();
    next?.();
  };

  const controller = createScrollCueController({
    card,
    scroller,
    hint,
    scheduleFrame,
  });

  return {
    geom,
    readCounts,
    classes,
    toggle,
    hint,
    get hintWrites() {
      return hintWrites;
    },
    get hintHidden() {
      return hintHiddenValue;
    },
    pendingFrames,
    scheduleFrame,
    flushFrame,
    controller,
  };
}

describe('createScrollCueController', () => {
  it('applies all initial cue states on first update, including false booleans', () => {
    const h = createHarness({
      scrollWidth: 360,
      clientWidth: 360,
      scrollLeft: 0,
      scrollHeight: 400,
      clientHeight: 400,
      scrollTop: 0,
    });

    h.controller.update();

    expect(h.toggle).toHaveBeenCalledTimes(4);
    expect(h.classes.get('has-scroll-x')).toBe(false);
    expect(h.classes.get('is-scrolled-x')).toBe(false);
    expect(h.classes.get('has-scroll-right')).toBe(false);
    expect(h.classes.get('is-at-bottom')).toBe(true);
    expect(h.hintWrites).toBe(1);
    expect(h.hintHidden).toBe(true);
  });

  it('reads scrollLeft only once per update', () => {
    const h = createHarness({
      scrollWidth: 736,
      clientWidth: 328,
      scrollLeft: 100,
      scrollHeight: 2000,
      clientHeight: 480,
      scrollTop: 0,
    });

    h.controller.update();

    expect(h.readCounts.scrollLeft).toBe(1);
    const totalReads = Object.values(h.readCounts).reduce((a, b) => a + b, 0);
    expect(totalReads).toBe(6);
  });

  it('coalesces burst scroll and resize calls into one animation frame', () => {
    const h = createHarness({
      scrollWidth: 736,
      clientWidth: 328,
      scrollLeft: 0,
      scrollHeight: 2000,
      clientHeight: 480,
      scrollTop: 0,
    });

    h.controller.update();
    h.toggle.mockClear();

    for (let i = 0; i < 20; i += 1) {
      h.geom.scrollLeft = i * 5;
      h.controller.schedule();
    }

    expect(h.scheduleFrame).toHaveBeenCalledTimes(1);
    expect(h.toggle).not.toHaveBeenCalled();

    h.flushFrame();

    expect(h.classes.get('is-scrolled-x')).toBe(true);
    expect(h.classes.get('has-scroll-right')).toBe(true);
    expect(h.toggle).toHaveBeenCalledTimes(1);

    // Scheduling after the frame executes queues a fresh frame.
    h.geom.scrollLeft = 408;
    h.controller.schedule();
    expect(h.scheduleFrame).toHaveBeenCalledTimes(2);

    h.flushFrame();
    expect(h.classes.get('has-scroll-right')).toBe(false);
    expect(h.toggle).toHaveBeenCalledTimes(2);
  });

  it('skips DOM writes when cue booleans are unchanged across horizontal scroll', () => {
    const h = createHarness({
      scrollWidth: 736,
      clientWidth: 328,
      scrollLeft: 0,
      scrollHeight: 2000,
      clientHeight: 480,
      scrollTop: 0,
    });

    // Initial load: hasScrollX=true, isScrolledX=false, hasScrollRight=true, isAtBottom=false
    h.controller.update();
    expect(h.toggle).toHaveBeenCalledTimes(4);
    expect(h.hintWrites).toBe(1);
    expect(h.hintHidden).toBe(false);

    h.toggle.mockClear();

    // Simulate 120 horizontal scroll steps from 0 -> maxScrollX -> 0, one frame per step.
    const maxScrollX = h.geom.scrollWidth - h.geom.clientWidth;
    for (let step = 1; step <= 60; step += 1) {
      h.geom.scrollLeft = Math.round((maxScrollX * step) / 60);
      h.controller.schedule();
      h.flushFrame();
    }
    for (let step = 59; step >= 0; step -= 1) {
      h.geom.scrollLeft = Math.round((maxScrollX * step) / 60);
      h.controller.schedule();
      h.flushFrame();
    }

    // Only 4 real boolean transitions occur across all 120 frames:
    // 1. isScrolledX: false -> true
    // 2. hasScrollRight: true -> false
    // 3. hasScrollRight: false -> true
    // 4. isScrolledX: true -> false
    expect(h.toggle).toHaveBeenCalledTimes(4);
    expect(h.hintWrites).toBe(1);
    expect(h.classes.get('has-scroll-x')).toBe(true);
    expect(h.classes.get('is-scrolled-x')).toBe(false);
    expect(h.classes.get('has-scroll-right')).toBe(true);
    expect(h.classes.get('is-at-bottom')).toBe(false);
  });

  it('updates is-at-bottom and hint.hidden on vertical scroll and resize transitions', () => {
    const h = createHarness({
      scrollWidth: 736,
      clientWidth: 328,
      scrollLeft: 0,
      scrollHeight: 2000,
      clientHeight: 480,
      scrollTop: 0,
    });

    h.controller.update();
    h.toggle.mockClear();

    // Scroll to bottom
    h.geom.scrollTop = 1520;
    h.controller.schedule();
    h.flushFrame();
    expect(h.classes.get('is-at-bottom')).toBe(true);
    expect(h.toggle).toHaveBeenCalledTimes(1);
    expect(h.toggle).toHaveBeenCalledWith('is-at-bottom', true);

    // Resize wider so horizontal scroll is no longer needed
    h.toggle.mockClear();
    h.geom.clientWidth = 800;
    h.controller.schedule();
    h.flushFrame();
    expect(h.classes.get('has-scroll-x')).toBe(false);
    expect(h.classes.get('has-scroll-right')).toBe(false);
    expect(h.hintHidden).toBe(true);
    expect(h.hintWrites).toBe(2);
    expect(h.toggle).toHaveBeenCalledTimes(2);
  });

  it('falls back to synchronous update when requestAnimationFrame is unavailable and handles null hint', () => {
    const prevRaf = globalThis.requestAnimationFrame;
    // @ts-expect-error testing non-browser environment without rAF
    delete globalThis.requestAnimationFrame;

    try {
      const toggle = vi.fn<(token: string, force?: boolean) => boolean>(
        () => true,
      );
      const geom = {
        scrollWidth: 700,
        clientWidth: 300,
        scrollLeft: 0,
        scrollHeight: 1000,
        clientHeight: 400,
        scrollTop: 0,
      };
      const controller = createScrollCueController({
        card: { classList: { toggle } },
        scroller: geom,
        hint: null,
      });

      controller.schedule();
      expect(toggle).toHaveBeenCalledTimes(4);

      toggle.mockClear();
      geom.scrollLeft = 50;
      controller.schedule();
      expect(toggle).toHaveBeenCalledTimes(1);
      expect(toggle).toHaveBeenCalledWith('is-scrolled-x', true);
    } finally {
      globalThis.requestAnimationFrame = prevRaf;
    }
  });
});
