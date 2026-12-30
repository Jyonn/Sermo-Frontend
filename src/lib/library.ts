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
export type Counts=[number,number];
export type StatsPeriod='30'|'90'|'year'|'all';
export type ChatRecord={start:number;end:number;count:number};
export const formats=['text','sticker','photo','audio','video','other'] as const;
export type ChatStats={
  first:string;today:string;hours:Counts[];weekdays:Counts[];
  formats:Record<typeof formats[number],Counts>;
  openers:Record<'sessions'|'days'|'late'|'weekend',Counts>;
  longest:ChatRecord|null;busiest:ChatRecord|null;streak:number;nights:number;crossings:number;
  stickers:Record<'mine'|'peer'|'shared',{uri:string;count:number}[]>;
};
export function peakIndex(rows:Counts[]){
  return rows.reduce((best,[a,b],i)=>a+b>rows[best][0]+rows[best][1]?i:best,0);
}
export function averageWeek({first,today,weekdays}:ChatStats){
  const start=new Date(first);
  const offset=(start.getUTCDay()+6)%7;
  const length=1+(Date.parse(today)-start.getTime())/86400000;
  return weekdays.map(([a,b],i):Counts=>{
    const occurrences=Math.ceil((length-(i+7-offset)%7)/7);
    return occurrences>0?[a/occurrences,b/occurrences]:[0,0];
  });
}
export const shanghaiDay = (timestamp:number) => new Date(timestamp + 8*3600000).toISOString().slice(0,10);
export function anniversary(day:string,today:string){
  const year=Number(today.slice(0,4));
  const occurrence=(y:number)=>{
    const month=Number(day.slice(5,7));
    const last=new Date(Date.UTC(y,month,0)).getUTCDate();
    return y+day.slice(4,8)+String(Math.min(last,Number(day.slice(8)))).padStart(2,'0');
  };
  let next=day>=today?day:occurrence(year);
  if(next<today)next=occurrence(year+1);
  return {next,remaining:(Date.parse(next)-Date.parse(today))/86400000,years:Number(next.slice(0,4))-Number(day.slice(0,4))};
}
export function friendshipDays(since:number,now=new Date()){
  const day=(date:Date)=>Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
  return Math.max(1,1+(day(now)-day(new Date(since*1000)))/86400000);
}
export type Together={since:number;announces_dates?:boolean;entries:Memory[];chat:number|null;count?:number;first?:number;first_id?:number;
  hours?:Counts[];daily?:unknown[]};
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
