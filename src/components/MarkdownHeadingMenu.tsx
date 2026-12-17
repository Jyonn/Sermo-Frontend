import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '../lib/modalFocus';

type MenuProps = { anchor:RefObject<HTMLButtonElement|null>; label:string; onClose:()=>void };

export function MarkdownHeadingMenu({onSelect,...props}:MenuProps & {onSelect:(level:number)=>void}) {
  return <MarkdownToolMenu {...props} items={[1,2,3,4,5,6].map(level=>({
    label:<strong>{`H${level}`}</strong>, select:()=>onSelect(level),
  }))}/>;
}

export function MarkdownToolMenu({anchor,label,onClose,items,className=''}: MenuProps & {
  items: {label:ReactNode;select:()=>void}[]; className?:string;
}) {
  const panel=useRef<HTMLDivElement>(null);
  const close=useRef(onClose);
  close.current=onClose;
  const [position,setPosition]=useState({left:12,top:12});
  const keepInputFocus=Boolean(anchor.current?.closest('.v3-md-immersive'));
  useModalFocus(panel,true,onClose,{autoFocus:!keepInputFocus,restoreFocus:!keepInputFocus});
  useLayoutEffect(()=>{
    const place=()=>{
      const rect=anchor.current?.getBoundingClientRect(),box=panel.current?.getBoundingClientRect();
      if(!rect||!box)return;
      const view=window.visualViewport,left=view?.offsetLeft||0,top=view?.offsetTop||0;
      setPosition({left:Math.max(left+12,Math.min(left+(view?.width||innerWidth)-box.width-12,rect.left)),top:Math.max(top+12,Math.min(top+(view?.height||innerHeight)-box.height-12,rect.bottom+8))});
    };
    const outside=(event:PointerEvent)=>{
      if(!panel.current?.contains(event.target as Node)&&!anchor.current?.contains(event.target as Node))close.current();
    };
    place();
    if(!keepInputFocus)panel.current?.querySelector('button')?.focus({preventScroll:true});
    document.addEventListener('pointerdown',outside);
    window.addEventListener('resize',place);
    window.addEventListener('scroll',place,true);
    window.visualViewport?.addEventListener('resize',place);
    return()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);window.visualViewport?.removeEventListener('resize',place);};
  },[anchor,keepInputFocus]);
  return createPortal(<div ref={panel} className={`v3-heading-menu ${className}`} role="menu" aria-label={label} style={position} onKeyDown={event=>{
    const buttons=Array.from(panel.current?.querySelectorAll('button')||[]);
    const index=buttons.indexOf(document.activeElement as HTMLButtonElement);
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();anchor.current?.focus();}
    if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
      event.preventDefault();
      const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowDown'?1:buttons.length-1))%buttons.length;
      buttons[next]?.focus();
    }
  }}>{items.map(({label,select},i)=><button type="button" role="menuitem" key={i} onMouseDown={event=>{if(keepInputFocus)event.preventDefault();}} onClick={select}>{label}</button>)}</div>,anchor.current?.closest('[aria-modal="true"]')||document.body);
}
