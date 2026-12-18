import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../lib/language';
import { showToast } from '../lib/toast';

type Side = 'start' | 'end';
type Handle = { x:number; y:number; height:number };
type Drag = { side:Side; root:Element; anchor:Range; dx:number; dy:number };

function selectionRoot(node:Node) {
  return (node instanceof Element ? node : node.parentElement)?.closest('[data-research-text]');
}

function caret(x:number, y:number) {
  const doc = document as Document & {
    caretPositionFromPoint?: (x:number, y:number)=>{offsetNode:Node;offset:number}|null;
  };
  const position = doc.caretPositionFromPoint?.(x,y);
  if (!position) return document.caretRangeFromPoint?.(x,y);
  const range = document.createRange();
  range.setStart(position.offsetNode,position.offset);
  range.collapse(true);
  return range;
}

// Keep native touch selection when available. Some webviews never create a
// selection on long press, so give them the same adjustable range as a mouse.
export function ResearchSelection() {
  const {t} = useI18n();
  const [manualTouch,setManualTouch] = useState(false);
  const [handles, setHandles] = useState<Partial<Record<Side,Handle>>>({});
  const dragging = useRef<Drag | null>(null);
  useEffect(() => {
    let touch = matchMedia('(pointer: coarse)').matches;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const selection = window.getSelection();
      const next: Partial<Record<Side,Handle>> = {};
      if (!touch && selection?.rangeCount && !selection.isCollapsed) {
        const range = selection.getRangeAt(0);
        const root = selectionRoot(range.commonAncestorContainer);
        if (root) {
          const rects = Array.from(range.getClientRects()).filter(r=>r.width && r.height);
          for (const side of ['start','end'] as const) {
            const start = side === 'start';
            const edge = range.cloneRange();
            edge.collapse(start);
            const point = edge.getClientRects()[0] || rects[start ? 0 : rects.length - 1];
            if (!point) continue;
            const x = start ? point.left : point.right;
            const y = point.top;
            const hit = document.elementFromPoint(x + (start ? 1 : -1), y + point.height/2);
            if (dragging.current || root.contains(hit) || hit?.closest('.research-selection-handle')) {
              next[side] = {x,y,height:point.height};
            }
          }
        }
      }
      setHandles(previous => !next.start && !next.end && !previous.start && !previous.end ? previous : next);
    };
    const schedule = () => { if (!frame) frame=requestAnimationFrame(measure); };
    let hold = 0;
    let pending: Touch | undefined;
    let suppressTap = false;
    const cancelHold = () => { clearTimeout(hold); pending=undefined; };
    const pointer = (e:globalThis.PointerEvent) => {
      if ((e.target as Element).closest('.research-selection-handle,.research-selection-copy')) return;
      touch = e.pointerType==='touch';
      setManualTouch(false);
      schedule();
    };
    const beginTouch = (event:TouchEvent) => {
      cancelHold();
      suppressTap = false;
      const root = selectionRoot(event.target as Node);
      if (!root || event.touches.length !== 1 || root.contains((event.target as Element).closest('a,button'))) return;
      const origin = pending = event.touches[0];
      hold = window.setTimeout(()=>{
        const selection = window.getSelection();
        if (!selection?.isCollapsed || !root.isConnected) return;
        const point = caret(origin.clientX,origin.clientY);
        const node = point?.startContainer;
        if (!point || !(node instanceof Text) || !root.contains(node) || !node.length) return;
        let offset = Math.min(point.startOffset,node.length-1);
        if (offset && /[\uDC00-\uDFFF]/.test(node.data[offset])) offset--;
        let end = offset + (node.data.codePointAt(offset)! > 0xffff ? 2 : 1);
        if (/\w/.test(node.data[offset])) {
          while (offset && /\w/.test(node.data[offset-1])) offset--;
          while (end<node.length && /\w/.test(node.data[end])) end++;
        }
        touch = false;
        suppressTap = true;
        selection.setBaseAndExtent(node,offset,node,end);
        setManualTouch(true);
        schedule();
      },550);
    };
    const moveTouch = (event:TouchEvent) => {
      if (pending && Math.hypot(event.touches[0].clientX-pending.clientX,event.touches[0].clientY-pending.clientY)>9) cancelHold();
    };
    const finishTouch = (event:TouchEvent) => {
      cancelHold();
      if (suppressTap && event.cancelable) event.preventDefault();
      suppressTap = false;
    };
    document.addEventListener('touchstart',beginTouch,{capture:true,passive:true});
    document.addEventListener('touchmove',moveTouch,{capture:true,passive:true});
    document.addEventListener('touchend',finishTouch,{capture:true,passive:false});
    document.addEventListener('touchcancel',cancelHold,true);
    document.addEventListener('pointerdown',pointer,true);
    document.addEventListener('selectionchange',schedule);
    window.addEventListener('scroll',schedule,true);
    window.addEventListener('resize',schedule);
    return () => {
      cancelAnimationFrame(frame);
      cancelHold();
      document.removeEventListener('touchstart',beginTouch,true);
      document.removeEventListener('touchmove',moveTouch,true);
      document.removeEventListener('touchend',finishTouch,true);
      document.removeEventListener('touchcancel',cancelHold,true);
      document.removeEventListener('pointerdown',pointer,true);
      document.removeEventListener('selectionchange',schedule);
      window.removeEventListener('scroll',schedule,true);
      window.removeEventListener('resize',schedule);
    };
  }, []);
  function start(event:PointerEvent<HTMLSpanElement>,side:Side,point:Handle) {
    const selection = window.getSelection();
    if (!selection?.rangeCount) return;
    event.preventDefault();
    const anchor = selection.getRangeAt(0).cloneRange();
    const root = selectionRoot(anchor.commonAncestorContainer);
    if (!root) return;
    anchor.collapse(side === 'end');
    dragging.current = {side,root,anchor,dx:point.x-event.clientX,dy:point.y+point.height/2-event.clientY};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event:PointerEvent<HTMLSpanElement>) {
    const drag = dragging.current;
    if (!drag) return;
    const {root,anchor,dx,dy,side} = drag;
    const point = caret(event.clientX+dx,event.clientY+dy);
    if (!point || !root.contains(point.startContainer)) return;
    const order = point.compareBoundaryPoints(Range.START_TO_START,anchor);
    if (side==='start' ? order>=0 : order<=0) return;
    window.getSelection()?.setBaseAndExtent(anchor.startContainer,anchor.startOffset,point.startContainer,point.startOffset);
  }
  async function copy() {
    const selected = window.getSelection();
    if (!selected || selected.isCollapsed) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(selected.toString());
      else if (!document.execCommand('copy')) throw Error();
      selected.removeAllRanges();
    } catch { showToast(t('common.copyFailed'),'error'); }
  }
  const menu = handles.start || handles.end;
  return createPortal(<>
    {manualTouch && menu && <button type="button" className="research-selection-copy"
      style={{left:Math.max(44,Math.min(innerWidth-44,menu.x)),top:menu.y>70 ? menu.y-60 : menu.y+menu.height+20}}
      onPointerDown={event=>event.preventDefault()} onClick={()=>void copy()}>{t('common.copy')}</button>}
    {(['start','end'] as const).map(side=>{
    const point = handles[side];
    return point && <span key={side} aria-hidden="true" className={'research-selection-handle is-'+side}
      style={{left:point.x,top:point.y,height:point.height}}
      onPointerDown={event=>start(event,side,point)} onPointerMove={move}
      onLostPointerCapture={()=>{dragging.current=null;}} />;
  })}</>,document.body);
}
