import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

interface InfoTooltipProps {
  /** Optional inline term displayed with a subtle dotted underline before the trigger. */
  label?: React.ReactNode;
  /** Plain-language explanation shown inside the popover. */
  content: string;
  /** Accessible label for the info trigger button. */
  ariaLabel: string;
}

const VIEWPORT_MARGIN = 12;

export function InfoTooltip({ label, content, ariaLabel }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [shiftX, setShiftX] = useState(0);
  const tooltipId = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setPinned(false);
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (
        wrapperRef.current &&
        target &&
        !wrapperRef.current.contains(target)
      ) {
        setPinned(false);
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, {
      passive: true,
    });

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !popoverRef.current || !buttonRef.current) {
      setShiftX(0);
      return;
    }

    const updatePosition = () => {
      if (!popoverRef.current || !buttonRef.current) return;
      const btnRect = buttonRef.current.getBoundingClientRect();
      const popWidth = popoverRef.current.offsetWidth;
      const vw = window.innerWidth;
      const idealLeft = btnRect.left + btnRect.width / 2 - popWidth / 2;
      const minLeft = VIEWPORT_MARGIN;
      const maxLeft = Math.max(
        VIEWPORT_MARGIN,
        vw - popWidth - VIEWPORT_MARGIN,
      );
      const clampedLeft = Math.min(Math.max(idealLeft, minLeft), maxLeft);
      setShiftX(Math.round(clampedLeft - idealLeft));
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [open]);

  const handleToggleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (pinned) {
      setPinned(false);
      setOpen(false);
    } else {
      setPinned(true);
      setOpen(true);
    }
  };

  const handleBlur = (event: React.FocusEvent<HTMLSpanElement>) => {
    const nextTarget = event.relatedTarget as Node | null;
    if (!pinned && (!nextTarget || !wrapperRef.current?.contains(nextTarget))) {
      setOpen(false);
    }
  };

  return (
    <span
      ref={wrapperRef}
      className="pv-tip"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!pinned) setOpen(false);
      }}
      onBlur={handleBlur}
    >
      {label !== undefined && <span className="pv-tip-term">{label}</span>}
      <button
        ref={buttonRef}
        type="button"
        className="pv-tip-btn"
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        aria-label={ariaLabel}
        onClick={handleToggleClick}
        onFocus={() => setOpen(true)}
      >
        i
      </button>
      {open && (
        <span
          ref={popoverRef}
          id={tooltipId}
          role="tooltip"
          className="pv-tip-popover"
          style={{ '--pv-tip-shift': `${shiftX}px` } as React.CSSProperties}
        >
          {content}
        </span>
      )}
    </span>
  );
}
