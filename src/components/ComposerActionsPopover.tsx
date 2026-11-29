import { useLayoutEffect, useRef, useState, type RefObject, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function ComposerActionsPopover({ open, anchor, onClose, children, label, centered = false }: {
  open: boolean; anchor: RefObject<HTMLButtonElement | null>; onClose: () => void; children: ReactNode; label: string; centered?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; });
  const [position, setPosition] = useState({ left: 0, bottom: 0 });
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = anchor.current?.getBoundingClientRect();
      const width = panel.current?.offsetWidth;
      if (rect && width) {
        const edge = centered ? rect.left + (rect.width - width) / 2 : rect.right - width;
        const left = Math.max(12, Math.min(window.innerWidth - width - 12, edge));
        const bottom = window.innerHeight - rect.top + 12;
        setPosition(previous => previous.left === left && previous.bottom === bottom ? previous : { left, bottom });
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
  }, [open, anchor, centered]);
  return open ? createPortal(<div className={`composer-actions-popover${centered ? " is-centered" : ""}`} role="dialog" aria-label={label} ref={panel} style={position}>{children}</div>, document.body) : null;
}
