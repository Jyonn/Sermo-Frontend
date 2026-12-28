export type InboxRow={kind:string;status:string;at:number;own:boolean;id:number;chat?:number;who?:string;
  title?:string;project?:number;task?:string};
export function inboxGroup(row:InboxRow){
  if(row.own)return 'own';
  return ['open','pending'].includes(row.status)?'todo':'done';
}
export type RefSource='chat'|'post';
export type Favorite={source:RefSource;id:number;tags:string[];note:string;available:boolean;saved_at:number;
  category?:string;text?:string;chat?:number};
export type Memory={id:number;kind:'date'|'task'|'note';title:string;done:boolean;mine:boolean;day:string};
export type Moment={id:number;category:'photo'|'place'|'music';at:number;text:string;thumbnail?:string;artist?:string;video?:boolean};
export function momentLabel(moment:Moment,fallback:string){
  const text=moment.text?.trim()||'';
  if(!/https?:\/\//i.test(text))return text||fallback;
  return text.match(/《([^》]+)》/)?.[1]||fallback;
}
export function friendshipDays(since:number,now=new Date()){
  const day=(date:Date)=>Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
  return Math.max(1,1+(day(now)-day(new Date(since*1000)))/86400000);
}
export type Together={since:number;entries:Memory[];chat:number|null;count?:number;first?:number;first_id?:number;
  counts:Record<string,number>;moments:Moment[]};
export function originalPath(chat:number,id:number){
  return '/app/chats/'+chat+'?locate='+id;
}
export function matchingFavorites(rows:Favorite[],category:string,search:string){
  const words=search.toLowerCase().split(/\s+/);
  return rows.filter(row=>{
    if(category!=='all'&&row.category!==category)return false;
    const text=[row.note,...row.tags,row.text??''].join(' ').toLowerCase();
    return words.every(word=>text.includes(word));
  });
}
