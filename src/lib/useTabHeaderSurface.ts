import {useLayoutEffect, type RefObject} from 'react';

/** Shared elevation for ancestor scrollers and independently scrolling tab pages. */
export function useTabHeaderSurface(ref: RefObject<HTMLElement | null>, identity = '') {
  useLayoutEffect(() => {
    const header = ref.current;
    if (!header) return;
    const parent = header.parentElement;
    const scope = header.closest<HTMLElement>('.shell') ?? parent;
    const measure = () => parent?.style.setProperty('--tab-header-height', `${header.offsetHeight}px`);
    const size = new ResizeObserver(measure);
    measure();
    size.observe(header, {box:'border-box'});
    let ancestor = parent;
    while (ancestor && !/auto|scroll|overlay/.test(getComputedStyle(ancestor).overflowY)) ancestor = ancestor.parentElement;
    const preferred = header.classList.contains('square-feed-header')
      ? scope?.querySelector<HTMLElement>('.square-channel-page[aria-hidden="false"]')
      : parent?.querySelector<HTMLElement>(':scope > .chat-list-screen-body, :scope > .tab-page-body, .research-home-scroll');
    let scroller = preferred && /auto|scroll|overlay/.test(getComputedStyle(preferred).overflowY) ? preferred : ancestor;
    let frame = 0;
    const update = () => {
      frame = 0;
      header.style.setProperty('--tab-sticky-elevation', String(Math.min(1, Math.max(0, (scroller?.scrollTop ?? window.scrollY) / 64))));
    };
    const scroll = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (!scope?.contains(target) || target.closest('.side-drawer,.bottom-sheet,.confirm-dialog') || target.closest('[aria-hidden="true"]') || target.scrollHeight <= target.clientHeight) return;
        scroller = target;
      } else if (target !== document) return;
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    document.addEventListener('scroll', scroll, {capture:true, passive:true});
    return () => {
      size.disconnect();
      parent?.style.removeProperty('--tab-header-height');
      document.removeEventListener('scroll', scroll, true);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, identity]);
}
