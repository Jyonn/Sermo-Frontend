export type Hours={start:number;end:number;zone:string};
export type Routine={quiet:Partial<Hours>;last_login:number;current:boolean};
const accounts=new Map<string,Partial<Hours>>();
export function updateHours(scope:string,hours:Partial<Hours>){
  accounts.set(scope,hours);
  try{localStorage.setItem('frienden:quiet:'+scope,JSON.stringify(hours));}catch{}
}
export function newDevice(scope:string,routine?:Routine){
  if(!routine)return false;
  updateHours(scope,routine.quiet);
  try{
    const key='frienden:last-login:'+scope;
    const last=Number(localStorage.getItem(key)||0);
    if(last>=routine.last_login)return false;
    localStorage.setItem(key,String(routine.last_login));
    return !!last&&!routine.current;
  }catch{return false;}
}
export function withinHours({start,end,zone}:Partial<Hours>,now=new Date()){
  if(start==null||end==null||!zone)return false;
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).formatToParts(now);
  const minute=Number(parts.find(p=>p.type==='hour')?.value)*60+Number(parts.find(p=>p.type==='minute')?.value);
  return (minute-start+1440)%1440<(end-start+1440)%1440;
}
export function quiet(scope:string){
  try{return withinHours(accounts.get(scope)??JSON.parse(localStorage.getItem('frienden:quiet:'+scope)||'{}'));}catch{return false;}
}
export function notifyOnce(scope:string,event:string,play:()=>void){
  const key='frienden:sound:'+scope+':'+event.split(':')[0];
  const run=()=>{
    if(document.hidden||quiet(scope))return;
    try{
      if(localStorage.getItem(key)===event)return;
      localStorage.setItem(key,event);
    }catch{}
    play();
  };
  if(navigator.locks)void navigator.locks.request(key,run).catch(()=>{});
  else run();
}
