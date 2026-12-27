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
export type Together={since:number;entries:Memory[];chat:number|null;count?:number;first?:number;first_id?:number;
  counts:Record<string,number>;moments:Array<{id:number;category:string;at:number;text:string;thumbnail?:string}>};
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
