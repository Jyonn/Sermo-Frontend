import type {Chat} from '../types';

export function filterChats(chats:Chat[],key:string,drafts:Map<number,string>,now:number){
  return chats.filter(chat=>{
    const prefs=chat.organizer;
    if(key==='archived')return !!prefs?.archived;
    if(key==='unread')return !!chat.unread;
    if(key==='mention')return chat.hasUnreadMention;
    if(key==='drafts')return !!drafts.get(chat.id);
    if(key==='priority')return prefs?.priority;
    if(key==='muted')return chat.notificationsMuted||(prefs?.snoozed_until??0)>now;
    if(key.startsWith('folder:'))return prefs?.folder===key.slice(7);
    return !prefs?.archived&&(key==='all'||chat.type===key);
  }).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||Number(!!b.organizer?.priority)-Number(!!a.organizer?.priority)||b.lastActivity-a.lastActivity);
}
