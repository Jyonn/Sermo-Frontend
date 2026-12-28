import {useEffect,useRef,useState} from 'react';
import {api} from '../lib/api';
import {type Club,nextGame} from '../lib/club';
import {useI18n} from '../lib/language';
import type {ActivityCatalogItem} from '../types';
import {activityPresentation} from '../lib/activityPresentation';
import {ActivityCampaignCard} from './ActivityCampaignCard';
import './GameClub.css';

export function GameClub({scope,games,resume,onPlay}:{
  scope:string;games:ActivityCatalogItem[];resume:boolean;onPlay:(key:string)=>void
}){
  const {t,language}=useI18n();
  const [current,setCurrent]=useState<Club['current']>(null);
  const [selected,select]=useState('');
  const start=useRef<{x:number;y:number}|null>(null);
  const rail=useRef<HTMLDivElement>(null);
  const game=games.find(g=>g.key===selected)??games[0];
  const title=(g:{title:string;title_en?:string})=>language.startsWith('zh')?g.title:g.title_en||g.title;
  useEffect(()=>{
    if(!resume)return;
    let live=true,pending=false;
    const refresh=async()=>{
      if(document.hidden||pending)return;
      pending=true;
      try{
        const data=await api.club(scope);
        if(live)setCurrent(data.current);
      }catch{ /* Catalog access is independent of table recovery. */ }
      finally{pending=false;}
    };
    void refresh();
    const timer=setInterval(refresh,30000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
  },[scope,resume]);
  useEffect(()=>{
    rail.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  },[game?.key]);
  if(!game)return null;
  const step=(delta:number)=>select(nextGame(games.map(g=>g.key),game.key,delta));
  const mode=game.theme||game.original_key||game.key;
  const duel=mode==='number_duel'||mode==='number-duel-2026';
  const players=mode==='relay'||mode==='holdem'?t('relay.players'):t('club.players',{count:duel?2:mode==='landlord'?3:4});
  return <div className="game-club">
    {resume&&current&&<button type="button" className="club-return" onClick={()=>onPlay(current.key)}>
      <span className="material-symbols-outlined">sports_esports</span>
      <strong>{t('gc.resume')}</strong><span>{title(current)}</span>
      <span className="material-symbols-outlined">arrow_forward</span>
    </button>}
    <div className="club-stage" onTouchStart={e=>{
      const point=e.touches[0];
      start.current=e.touches.length===1?{x:point.clientX,y:point.clientY}:null;
    }} onTouchEnd={e=>{
      const from=start.current;
      start.current=null;
      if(!from)return;
      const point=e.changedTouches[0],dx=point.clientX-from.x;
      if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(point.clientY-from.y)*1.4){
        e.preventDefault();step(dx<0?1:-1);
      }
    }}>
      <ActivityCampaignCard key={game.key} activity={game} title={title(game)} showEdition={false}
        className={duel?'is-duel':''} eyebrow={players} hint={t('composer.gameLobby')}
        onClick={()=>onPlay(game.key)}/>
    </div>
    {games.length>1&&<div className="club-selector" ref={rail} role="group" aria-label={t('gc.game')}>
      {games.map(item=><button key={item.key} type="button" aria-pressed={game.key===item.key}
        onClick={()=>select(item.key)}>
        <span style={{backgroundImage:'url('+JSON.stringify(activityPresentation(item).artwork_url)+')'}}/>
        {title(item)}
      </button>)}
    </div>}
  </div>;
}
