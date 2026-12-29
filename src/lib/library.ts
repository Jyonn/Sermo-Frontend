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
export type ChatDay = {day:string;total:number;mine:number};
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
export function chatPeriod(rows:ChatDay[],start:string,end:string){
  const byDay=new Map(rows.map(row=>[row.day,row]));
  const days:ChatDay[]=[];
  let peak=0,active=0,mine=0,total=0,scale=1;
  for(let at=Date.parse(start);at<=Date.parse(end);at+=86400000){
    const day=new Date(at).toISOString().slice(0,10);
    const row=byDay.get(day)??{day,mine:0,total:0};
    if(!days.length||row.total>=days[peak].total)peak=days.length;
    days.push(row);
    if(row.total)active++;
    mine+=row.mine;
    total+=row.total;
    scale=Math.max(scale,row.mine,row.total-row.mine);
  }
  return {days,peak,active,mine,total,scale};
}
export function chatMonth(rows:ChatDay[],month:string,since:string,today:string){
  const start=month+'-01';
  const next=new Date(start);
  next.setUTCMonth(next.getUTCMonth()+1);
  const end=new Date(next.getTime()-86400000).toISOString().slice(0,10);
  return chatPeriod(rows,start<since?since:start,end>today?today:end);
}
export function friendshipDays(since:number,now=new Date()){
  const day=(date:Date)=>Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
  return Math.max(1,1+(day(now)-day(new Date(since*1000)))/86400000);
}
export type Together={since:number;entries:Memory[];chat:number|null;count?:number;first?:number;first_id?:number;
  daily?:ChatDay[]};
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
