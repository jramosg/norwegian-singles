export interface ScrollCueScroller {
  readonly scrollWidth: number;
  readonly clientWidth: number;
  readonly scrollLeft: number;
  readonly scrollHeight: number;
  readonly clientHeight: number;
  readonly scrollTop: number;
}

export interface ScrollCueCard {
  readonly classList: {
    toggle(token: string, force?: boolean): boolean;
  };
}

export interface ScrollCueHint {
  hidden: boolean | string;
}

export interface ScrollCueControllerOptions {
  card: ScrollCueCard;
  scroller: ScrollCueScroller;
  hint?: ScrollCueHint | null;
  scheduleFrame?: (callback: () => void) => unknown;
}

export interface ScrollCueController {
  update: () => void;
  schedule: () => void;
}

export function createScrollCueController({
  card,
  scroller,
  hint = null,
  scheduleFrame,
}: ScrollCueControllerOptions): ScrollCueController {
  let prevHasScrollX: boolean | null = null;
  let prevIsScrolledX: boolean | null = null;
  let prevHasScrollRight: boolean | null = null;
  let prevIsAtBottom: boolean | null = null;
  let framePending = false;

  const update = () => {
    const maxScrollX = scroller.scrollWidth - scroller.clientWidth;
    const scrollLeft = scroller.scrollLeft;
    const hasScrollX = maxScrollX > 2;
    const isScrolledX = scrollLeft > 2;
    const hasScrollRight = hasScrollX && scrollLeft < maxScrollX - 2;

    const maxScrollY = scroller.scrollHeight - scroller.clientHeight;
    const isAtBottom = maxScrollY <= 2 || scroller.scrollTop >= maxScrollY - 4;

    if (hasScrollX !== prevHasScrollX) {
      prevHasScrollX = hasScrollX;
      card.classList.toggle('has-scroll-x', hasScrollX);
      if (hint) {
        hint.hidden = !hasScrollX;
      }
    }

    if (isScrolledX !== prevIsScrolledX) {
      prevIsScrolledX = isScrolledX;
      card.classList.toggle('is-scrolled-x', isScrolledX);
    }

    if (hasScrollRight !== prevHasScrollRight) {
      prevHasScrollRight = hasScrollRight;
      card.classList.toggle('has-scroll-right', hasScrollRight);
    }

    if (isAtBottom !== prevIsAtBottom) {
      prevIsAtBottom = isAtBottom;
      card.classList.toggle('is-at-bottom', isAtBottom);
    }
  };

  const schedule = () => {
    if (framePending) return;

    const raf =
      scheduleFrame ??
      (typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame
        : null);

    if (!raf) {
      update();
      return;
    }

    framePending = true;
    raf(() => {
      framePending = false;
      update();
    });
  };

  return { update, schedule };
}
