import {useLayoutEffect,useRef,type ReactNode,type RefObject} from 'react';
import {useI18n} from '../lib/language';
import './SquareFeedHeader.css';
import {useTabHeaderSurface} from '../lib/useTabHeaderSurface';

export function SquareFeedHeader({children,search,publish,publishAnchor,publishOpen,syncing,activeKey}:{children:ReactNode;search:ReactNode;publish?:()=>void;publishAnchor?:RefObject<HTMLButtonElement>;publishOpen?:boolean;syncing:boolean;activeKey:string}){
  const {t}=useI18n();
  const root=useRef<HTMLElement>(null);
  useTabHeaderSurface(root,activeKey);
  useLayoutEffect(()=>{const scroll=root.current?.querySelector<HTMLElement>('.square-workspace-tabs'),selected=scroll?.querySelector<HTMLElement>('[aria-selected="true"]');if(!scroll||!selected)return;const reveal=()=>{const parent=scroll.getBoundingClientRect(),child=(selected.closest<HTMLElement>('.square-feed-user-tab')??selected).getBoundingClientRect();const left=Math.max(0,Math.min(scroll.scrollWidth-scroll.clientWidth,scroll.scrollLeft+child.left+child.width/2-parent.left-parent.width/2));if(Math.abs(left-scroll.scrollLeft)>1)scroll.scrollTo({left,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})};reveal();const observer=new ResizeObserver(reveal);observer.observe(scroll);return()=>observer.disconnect()},[activeKey]);
  return <><header ref={root} className="square-feed-header tab-header-surface" aria-busy={syncing}>
    <div className="square-feed-header-side">{search}</div>
    <nav className="square-feed-header-channels" aria-label={t('square.title')}>{children}</nav>
    <div className="square-feed-header-side">{publish?<button ref={publishAnchor} className="square-feed-publish" aria-label={t('square.publish')}
      aria-haspopup="dialog" aria-expanded={publishOpen} aria-controls={publishOpen ? 'square-creation-popover' : undefined}
      title={publishOpen ? undefined : t('square.publish')} onClick={publish} type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 5.5 18.5 10.5M4 20l5-1 11-11a3.54 3.54 0 0 0-5-5L4 14zM4 20h16"/></svg></button>:null}</div>
  </header></>;
}
