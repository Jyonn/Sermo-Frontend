import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

export type VirtualListAlignment = "start" | "center" | "end" | "nearest";

export interface VirtualDynamicListHandle {
  preserveVisibleAnchor: () => void;
  scrollToEnd: (behavior?: ScrollBehavior) => void;
  scrollToIndex: (index: number, alignment?: VirtualListAlignment, behavior?: ScrollBehavior) => boolean;
}

interface VirtualDynamicListProps<T> {
  className?: string;
  estimateSize: (item: T, index: number) => number;
  followEnd?: () => boolean;
  itemKey: (item: T) => string;
  itemClassName?: (item: T, index: number) => string | undefined;
  items: T[];
  overscan?: number;
  renderItem: (item: T, index: number) => ReactNode;
  rowGap?: number;
  scrollRef: RefObject<HTMLElement | null>;
}

interface VirtualLayoutItem {
  key: string;
  index: number;
  size: number;
  start: number;
  end: number;
}

interface PendingAnchor {
  key: string;
  offset: number;
  followEnd: boolean;
}

interface LayoutSnapshot {
  items: VirtualLayoutItem[];
  spacerOffset: number;
  totalSize: number;
}

const DEFAULT_OVERSCAN = 720;

function getElementScrollOffsetTop(scroller: HTMLElement, element: HTMLElement) {
  const scrollerRect = scroller.getBoundingClientRect();
  const elementRect = element.getBoundingClientRect();
  return scroller.scrollTop + elementRect.top - scrollerRect.top - scroller.clientTop;
}

function findFirstEndingAfter(layout: VirtualLayoutItem[], position: number) {
  let low = 0;
  let high = layout.length - 1;
  let result = layout.length;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (layout[middle].end >= position) {
      result = middle;
      high = middle - 1;
    } else {
      low = middle + 1;
    }
  }
  return result;
}

function findLastStartingBefore(layout: VirtualLayoutItem[], position: number) {
  let low = 0;
  let high = layout.length - 1;
  let result = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (layout[middle].start <= position) {
      result = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return result;
}

export const VirtualDynamicList = forwardRef(function VirtualDynamicList<T>(
  {
    className = "",
    estimateSize,
    followEnd,
    itemKey,
    itemClassName,
    items,
    overscan = DEFAULT_OVERSCAN,
    renderItem,
    rowGap = 0,
    scrollRef,
  }: VirtualDynamicListProps<T>,
  forwardedRef: React.ForwardedRef<VirtualDynamicListHandle>
) {
  const spacerRef = useRef<HTMLDivElement | null>(null);
  const measurementsRef = useRef(new Map<string, number>());
  const observersRef = useRef(new Map<string, ResizeObserver>());
  const rowRefCallbacksRef = useRef(new Map<string, (element: HTMLDivElement | null) => void>());
  const pendingAnchorRef = useRef<PendingAnchor | null>(null);
  const previousLayoutRef = useRef<LayoutSnapshot | null>(null);
  const measurementFrameRef = useRef<number | null>(null);
  const deferredMeasurementRef = useRef(false);
  const touchActiveRef = useRef(false);
  const scrollActiveRef = useRef(false);
  const scrollSettleTimerRef = useRef<number | null>(null);
  const flushDeferredMeasurementsRef = useRef<() => void>(() => undefined);
  const layoutRef = useRef<VirtualLayoutItem[]>([]);
  const estimateSizeRef = useRef(estimateSize);
  const followEndRef = useRef(followEnd);
  const itemKeyRef = useRef(itemKey);
  const measureElementRef = useRef<(key: string, element: HTMLDivElement | null) => void>(() => undefined);
  const [measurementVersion, setMeasurementVersion] = useState(0);
  const [viewport, setViewport] = useState({ height: 0, top: 0 });

  estimateSizeRef.current = estimateSize;
  followEndRef.current = followEnd;
  itemKeyRef.current = itemKey;

  const layout = useMemo(() => {
    let cursor = 0;
    const next = items.map((item, index) => {
      const key = itemKeyRef.current(item);
      const measured = measurementsRef.current.get(key);
      const size = Math.max(1, measured ?? estimateSizeRef.current(item, index));
      const row = { key, index, size, start: cursor, end: cursor + size };
      cursor = row.end + (index === items.length - 1 ? 0 : rowGap);
      return row;
    });
    return { items: next, totalSize: Math.max(0, cursor) };
  }, [items, measurementVersion, rowGap]);

  layoutRef.current = layout.items;

  const readViewport = () => {
    const scroller = scrollRef.current;
    const spacer = spacerRef.current;
    if (!scroller || !spacer) return { height: 0, top: 0 };
    return {
      height: scroller.clientHeight,
      top: Math.max(0, scroller.scrollTop - getElementScrollOffsetTop(scroller, spacer)),
    };
  };

  const updateViewport = () => {
    const next = readViewport();
    setViewport((current) => current.height === next.height && Math.abs(current.top - next.top) < 0.5 ? current : next);
  };

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const spacer = spacerRef.current;
    if (!scroller || !spacer) return;

    const pending = pendingAnchorRef.current;
    pendingAnchorRef.current = null;
    const previous = previousLayoutRef.current;
    const spacerOffset = getElementScrollOffsetTop(scroller, spacer);

    if (pending) {
      if (pending.followEnd) {
        scroller.scrollTop = scroller.scrollHeight;
      } else {
        const anchor = layout.items.find((item) => item.key === pending.key);
        if (anchor) scroller.scrollTop = spacerOffset + anchor.start + pending.offset;
      }
    } else if (previous?.items.length && layout.items.length && scroller.scrollTop >= previous.spacerOffset) {
      const previousViewportTop = Math.max(0, scroller.scrollTop - previous.spacerOffset);
      const previousAnchorIndex = Math.min(
        Math.max(0, findFirstEndingAfter(previous.items, previousViewportTop)),
        previous.items.length - 1
      );
      const wasAtEnd = previous.spacerOffset + previous.totalSize - scroller.scrollTop - scroller.clientHeight <= 3;

      if (wasAtEnd && followEndRef.current?.()) {
        scroller.scrollTop = scroller.scrollHeight;
      } else {
        for (let index = previousAnchorIndex; index < previous.items.length; index += 1) {
          const previousAnchor = previous.items[index];
          const nextAnchor = layout.items.find((item) => item.key === previousAnchor.key);
          if (!nextAnchor) continue;
          const anchorOffset = previousViewportTop - previousAnchor.start;
          const nextScrollTop = spacerOffset + nextAnchor.start + anchorOffset;
          if (Math.abs(nextScrollTop - scroller.scrollTop) >= 0.5) scroller.scrollTop = nextScrollTop;
          break;
        }
      }
    }

    previousLayoutRef.current = {
      items: layout.items,
      spacerOffset,
      totalSize: layout.totalSize,
    };
    updateViewport();
  }, [layout.items, layout.totalSize, scrollRef]);

  useEffect(() => {
    const validKeys = new Set(items.map((item) => itemKeyRef.current(item)));
    for (const key of measurementsRef.current.keys()) {
      if (!validKeys.has(key)) measurementsRef.current.delete(key);
    }
    for (const key of rowRefCallbacksRef.current.keys()) {
      if (!validKeys.has(key)) rowRefCallbacksRef.current.delete(key);
    }
  }, [items]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    let frame = 0;
    const scheduleViewport = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateViewport);
    };
    const clearScrollSettleTimer = () => {
      if (scrollSettleTimerRef.current === null) return;
      window.clearTimeout(scrollSettleTimerRef.current);
      scrollSettleTimerRef.current = null;
    };
    const pauseMeasurementCommit = () => {
      if (measurementFrameRef.current === null) return;
      cancelAnimationFrame(measurementFrameRef.current);
      measurementFrameRef.current = null;
      pendingAnchorRef.current = null;
      deferredMeasurementRef.current = true;
    };
    const settleScroll = () => {
      scrollSettleTimerRef.current = null;
      if (touchActiveRef.current) return;
      scrollActiveRef.current = false;
      flushDeferredMeasurementsRef.current();
    };
    const scheduleScrollSettle = (delay = 160) => {
      clearScrollSettleTimer();
      scrollSettleTimerRef.current = window.setTimeout(settleScroll, delay);
    };
    const handleScroll = () => {
      scrollActiveRef.current = true;
      pauseMeasurementCommit();
      scheduleViewport();
      scheduleScrollSettle();
    };
    const handleTouchStart = () => {
      touchActiveRef.current = true;
      scrollActiveRef.current = true;
      clearScrollSettleTimer();
      pauseMeasurementCommit();
    };
    const handleTouchEnd = () => {
      touchActiveRef.current = false;
      // Momentum scrolling keeps emitting scroll events and extends this timer.
      scheduleScrollSettle(180);
    };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(scheduleViewport);
    observer?.observe(scroller);
    scroller.addEventListener("scroll", handleScroll, { passive: true });
    scroller.addEventListener("touchstart", handleTouchStart, { passive: true });
    scroller.addEventListener("touchend", handleTouchEnd, { passive: true });
    scroller.addEventListener("touchcancel", handleTouchEnd, { passive: true });
    scheduleViewport();
    return () => {
      cancelAnimationFrame(frame);
      clearScrollSettleTimer();
      touchActiveRef.current = false;
      scrollActiveRef.current = false;
      observer?.disconnect();
      scroller.removeEventListener("scroll", handleScroll);
      scroller.removeEventListener("touchstart", handleTouchStart);
      scroller.removeEventListener("touchend", handleTouchEnd);
      scroller.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [scrollRef]);

  useEffect(() => () => {
    if (measurementFrameRef.current !== null) cancelAnimationFrame(measurementFrameRef.current);
    observersRef.current.forEach((observer) => observer.disconnect());
    observersRef.current.clear();
  }, []);

  const captureAnchor = (includeLeadingContent = false) => {
    if (pendingAnchorRef.current) return;
    const scroller = scrollRef.current;
    const spacer = spacerRef.current;
    if (!scroller || !spacer) return;
    // Controls, banners, or pinned content can live before the virtual list.
    const spacerOffset = getElementScrollOffsetTop(scroller, spacer);
    if (!includeLeadingContent && scroller.scrollTop < spacerOffset) return;
    const currentLayout = layoutRef.current;
    const viewportTop = scroller.scrollTop - spacerOffset;
    const anchorIndex = Math.min(
      Math.max(0, findFirstEndingAfter(currentLayout, viewportTop)),
      Math.max(0, currentLayout.length - 1)
    );
    const anchor = currentLayout[anchorIndex];
    if (!anchor) return;
    const nearEnd = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 3;
    pendingAnchorRef.current = {
      key: anchor.key,
      offset: viewportTop - anchor.start,
      followEnd: nearEnd && Boolean(followEndRef.current?.()),
    };
  };

  const scheduleMeasurementCommit = () => {
    if (touchActiveRef.current || scrollActiveRef.current) {
      deferredMeasurementRef.current = true;
      return;
    }
    if (measurementFrameRef.current !== null) return;
    measurementFrameRef.current = requestAnimationFrame(() => {
      measurementFrameRef.current = null;
      setMeasurementVersion((version) => version + 1);
    });
  };

  flushDeferredMeasurementsRef.current = () => {
    if (!deferredMeasurementRef.current || touchActiveRef.current || scrollActiveRef.current) return;
    deferredMeasurementRef.current = false;
    captureAnchor();
    scheduleMeasurementCommit();
  };

  const measureElement = (key: string, element: HTMLDivElement | null) => {
    observersRef.current.get(key)?.disconnect();
    observersRef.current.delete(key);
    if (!element || typeof ResizeObserver === "undefined") return;

    const commit = () => {
      const nextSize = Math.ceil(element.getBoundingClientRect().height);
      if (!nextSize || measurementsRef.current.get(key) === nextSize) return;
      const isScrolling = touchActiveRef.current || scrollActiveRef.current;
      if (!isScrolling) captureAnchor();
      measurementsRef.current.set(key, nextSize);
      if (isScrolling) deferredMeasurementRef.current = true;
      scheduleMeasurementCommit();
    };
    const observer = new ResizeObserver(commit);
    observer.observe(element);
    observersRef.current.set(key, observer);
    commit();
  };

  measureElementRef.current = measureElement;

  const getRowRef = (key: string) => {
    const current = rowRefCallbacksRef.current.get(key);
    if (current) return current;
    const callback = (element: HTMLDivElement | null) => measureElementRef.current(key, element);
    rowRefCallbacksRef.current.set(key, callback);
    return callback;
  };

  const scrollToIndex = (index: number, alignment: VirtualListAlignment = "center", behavior: ScrollBehavior = "auto") => {
    const scroller = scrollRef.current;
    const spacer = spacerRef.current;
    const item = layout.items[index];
    if (!scroller || !spacer || !item) return false;

    const viewportHeight = scroller.clientHeight;
    const scrollStyle = getComputedStyle(scroller);
    const topInset = Number.parseFloat(scrollStyle.scrollPaddingTop) || 0;
    const bottomInset = Number.parseFloat(scrollStyle.scrollPaddingBottom) || 0;
    const spacerOffset = getElementScrollOffsetTop(scroller, spacer);
    const itemTop = spacerOffset + item.start;
    const itemBottom = spacerOffset + item.end;
    const startTarget = itemTop - topInset;
    const endTarget = itemBottom - viewportHeight + bottomInset;
    let target = startTarget;
    if (alignment === "center") target = (startTarget + endTarget) / 2;
    if (alignment === "end") target = endTarget;
    if (alignment === "nearest") {
      if (startTarget >= scroller.scrollTop && endTarget <= scroller.scrollTop) return true;
      target = startTarget < scroller.scrollTop ? startTarget : endTarget;
    }
    const bounded = Math.max(0, Math.min(target, scroller.scrollHeight - viewportHeight));
    scroller.scrollTo({ top: bounded, behavior });
    setViewport({ height: viewportHeight, top: Math.max(0, bounded - spacerOffset) });
    return true;
  };

  useImperativeHandle(forwardedRef, () => ({
    preserveVisibleAnchor() {
      // Pagination controls can sit before the virtual spacer. Preserve the
      // first existing message even while that leading control is visible.
      captureAnchor(true);
    },
    scrollToEnd(behavior: ScrollBehavior = "auto") {
      const scroller = scrollRef.current;
      if (!scroller) return;
      scroller.scrollTo({ top: scroller.scrollHeight, behavior });
      updateViewport();
    },
    scrollToIndex,
  }), [layout.items, scrollRef]);

  const rangeStart = Math.max(0, viewport.top - overscan);
  const rangeEnd = viewport.top + viewport.height + overscan;
  const startIndex = layout.items.length ? Math.min(layout.items.length - 1, findFirstEndingAfter(layout.items, rangeStart)) : 0;
  const endIndex = layout.items.length ? Math.max(startIndex, findLastStartingBefore(layout.items, rangeEnd)) : -1;
  const visibleItems = endIndex >= startIndex ? layout.items.slice(startIndex, endIndex + 1) : [];

  return (
    <div
      aria-rowcount={items.length}
      className={`virtual-dynamic-list ${className}`.trim()}
      ref={spacerRef}
      role="rowgroup"
      style={{ height: layout.totalSize }}
    >
      {visibleItems.map((virtualItem) => {
        const item = items[virtualItem.index];
        return (
          <div
            aria-rowindex={virtualItem.index + 1}
            className={`virtual-dynamic-list-row ${itemClassName?.(item, virtualItem.index) ?? ""}`.trim()}
            data-virtual-index={virtualItem.index}
            key={virtualItem.key}
            ref={getRowRef(virtualItem.key)}
            role="row"
            style={{ transform: `translate3d(0, ${virtualItem.start}px, 0)` }}
          >
            {renderItem(item, virtualItem.index)}
          </div>
        );
      })}
    </div>
  );
}) as <T>(props: VirtualDynamicListProps<T> & { ref?: React.ForwardedRef<VirtualDynamicListHandle> }) => ReactNode;
