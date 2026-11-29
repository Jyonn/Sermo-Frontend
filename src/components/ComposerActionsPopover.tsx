import { useLayoutEffect, useRef, useState, type RefObject, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function ComposerActionsPopover({ open, anchor, onClose, children, label, centered = false, fitViewport = false, preferBelow = false, className = "", id }: {
  open: boolean; anchor: RefObject<HTMLButtonElement | null>; onClose: () => void; children: ReactNode; label: string;
  centered?: boolean; fitViewport?: boolean; preferBelow?: boolean; className?: string; id?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; });
  const [position, setPosition] = useState<{ left: number; bottom?: number; top?: number; maxHeight?: number }>({ left: 0, bottom: 0 });
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = anchor.current?.getBoundingClientRect();
      const element = panel.current;
      if (rect && element) {
        const width = element.offsetWidth;
        const edge = centered ? rect.left + (rect.width - width) / 2 : rect.right - width;
        const left = Math.max(12, Math.min(window.innerWidth - width - 12, edge));
        const gap = fitViewport ? 6 : 12;
        const above = rect.top - gap - 12;
        const below = window.innerHeight - rect.bottom - gap - 12;
        const aboveFits = preferBelow
          ? fitViewport && element.scrollHeight > below && above > below
          : !fitViewport || element.scrollHeight <= above || above >= below;
        const bottom = aboveFits ? window.innerHeight - rect.top + gap : undefined;
        const top = aboveFits ? undefined : rect.bottom + gap;
        const maxHeight = fitViewport ? Math.max(0, aboveFits ? above : below) : undefined;
        setPosition(previous => previous.left === left && previous.bottom === bottom && previous.top === top && previous.maxHeight === maxHeight
          ? previous : { left, bottom, top, maxHeight });
      }
    };
    const outside = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node) && !anchor.current?.contains(event.target as Node)) close.current();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close.current(); anchor.current?.focus(); }
    };
    update();
    if (!centered || anchor.current?.matches(":focus-visible")) {
      panel.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    }
    const observer = new ResizeObserver(update);
    if (panel.current) observer.observe(panel.current);
    if (anchor.current) observer.observe(anchor.current);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      observer.disconnect();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, anchor, centered, fitViewport, preferBelow]);
  return open ? createPortal(<div className={`composer-actions-popover${centered ? " is-centered" : ""} ${className}`.trim()} id={id} role="dialog" aria-label={label} ref={panel} style={position}>{children}</div>, document.body) : null;
}
