import { useLayoutEffect, useRef, useState, type RefObject, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useOverlayLayer } from "../lib/overlayLayer";

export function ComposerActionsPopover({ open, anchor, onClose, children, label, centered = false, fitViewport = false, preferBelow = false, autoFocusFirst, className = "", id, layered = false }: {
  open: boolean; anchor: RefObject<HTMLButtonElement | null>; onClose: () => void; children: ReactNode; label: string;
  centered?: boolean; fitViewport?: boolean; preferBelow?: boolean; autoFocusFirst?: boolean; className?: string; id?: string; layered?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useOverlayLayer(panel, open && layered);
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; });
  const [position, setPosition] = useState<{ left: number; bottom?: number; top?: number; maxHeight?: number; maxWidth?: number }>({ left: 0, bottom: 0 });
  useLayoutEffect(() => {
    if (!open) return;
    const firstAction = () => panel.current?.querySelector<HTMLButtonElement>("button:not(:disabled)");
    const update = () => {
      const rect = anchor.current?.getBoundingClientRect();
      const element = panel.current;
      if (rect && element) {
        const viewport = fitViewport ? window.visualViewport : null;
        const viewLeft = viewport?.offsetLeft ?? 0;
        const viewTop = viewport?.offsetTop ?? 0;
        const viewWidth = viewport?.width ?? window.innerWidth;
        const viewBottom = viewTop + (viewport?.height ?? window.innerHeight);
        const maxWidth = fitViewport ? Math.max(0, viewWidth - 24) : undefined;
        const width = Math.min(element.offsetWidth, maxWidth ?? element.offsetWidth);
        const edge = centered ? rect.left + (rect.width - width) / 2 : rect.right - width;
        const left = Math.max(viewLeft + 12, Math.min(viewLeft + viewWidth - width - 12, edge));
        const gap = fitViewport ? 6 : 12;
        const above = Math.min(rect.top, viewBottom) - viewTop - gap - 12;
        const below = viewBottom - Math.max(rect.bottom, viewTop) - gap - 12;
        const aboveFits = preferBelow
          ? fitViewport && element.scrollHeight > below && above > below
          : !fitViewport || element.scrollHeight <= above || above >= below;
        const bottom = aboveFits ? window.innerHeight - Math.min(rect.top, viewBottom) + gap : undefined;
        const top = aboveFits ? undefined : Math.max(rect.bottom, viewTop) + gap;
        const maxHeight = fitViewport ? Math.max(0, aboveFits ? above : below) : undefined;
        setPosition(previous => previous.left === left && previous.bottom === bottom && previous.top === top && previous.maxHeight === maxHeight && previous.maxWidth === maxWidth
          ? previous : { left, bottom, top, maxHeight, maxWidth });
      }
    };
    const outside = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node) && !anchor.current?.contains(event.target as Node)) close.current();
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        close.current();
        anchor.current?.focus();
      } else if (autoFocusFirst === false && event.key === "Tab" && !event.shiftKey && document.activeElement === panel.current) {
        const action = firstAction();
        if (!action) return;
        event.preventDefault();
        action.focus({ preventScroll: true });
      }
    };
    update();
    if ((autoFocusFirst ?? !centered) || anchor.current?.matches(":focus-visible")) {
      firstAction()?.focus({ preventScroll: true });
    } else if (autoFocusFirst === false) {
      panel.current?.focus({ preventScroll: true });
    }
    const observer = new ResizeObserver(update);
    if (panel.current) observer.observe(panel.current);
    if (anchor.current) observer.observe(anchor.current);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    const viewport = fitViewport ? window.visualViewport : null;
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      observer.disconnect();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keyboard);
    };
  }, [open, anchor, centered, fitViewport, preferBelow, autoFocusFirst]);
  return open ? createPortal(<div className={`composer-actions-popover${centered ? " is-centered" : ""} ${className}`.trim()} id={id} role="dialog" aria-label={label} tabIndex={autoFocusFirst === false ? -1 : undefined} ref={panel} style={position}>{children}</div>, document.body) : null;
}
