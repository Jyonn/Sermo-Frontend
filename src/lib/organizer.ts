import type {Chat} from '../types';

export function swipeAxis(dx:number,dy:number){
  if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx))return 'vertical';
  if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.4)return 'horizontal';
  return 'pending';
}

export function filterChats(chats:Chat[],view:'all'|'archived'){
  return chats.filter(chat=>!!chat.organizer?.archived===(view==='archived'))
    .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||Number(!!b.organizer?.priority)-Number(!!a.organizer?.priority)||b.lastActivity-a.lastActivity);
}
