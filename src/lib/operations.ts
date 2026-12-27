import {useSyncExternalStore} from 'react';

export type SwitchKey='outbox'|'resumable'|'organizer'|'relationships'|'favorites'|'club'|'inbox'|'profile'|'faults';
export type Switches=Partial<Record<SwitchKey,boolean>>;
export type SwitchRule={enabled:boolean;percent:number;spaces:number[];revision:number};
export type ClientFault={area:string;kind:string;browser:string;release:string;line:number;column:number;react:number};
export type Operations={
  health:Array<{route:string;count:number;errors:number;rejected:number;business:number;slow:number;p95:number|null}>;
  faults:Array<ClientFault & {count:number;last:number}>;
  switches:Record<SwitchKey,SwitchRule>;
};

const current=new Map<string,Switches>();
const listeners=new Set<()=>void>();
function subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn);};}
export function updateSwitches(scope:string,value?:Switches){
  if(!value || JSON.stringify(current.get(scope))===JSON.stringify(value))return;
  current.set(scope,value);
  listeners.forEach(fn=>fn());
}
export function allowed(scope:string|null,key:SwitchKey){
  return !!scope && current.get(scope)?.[key]!==false;
}
export function useSwitch(scope:string|null,key:SwitchKey){
  return useSyncExternalStore(subscribe,()=>allowed(scope,key));
}

export function faultFields(error:unknown,source:'render'|'promise'|'script'|'chunk',path:string,ua:string,version:string):ClientFault{
  const e=error instanceof Error?error:null;
  const loc=e?.stack?.match(/\.js:(\d+):(\d+)/);
  const kind=source==='script'?(['TypeError','RangeError','ReferenceError','SyntaxError'].includes(e?.name??'')?e!.name:'Error'):source;
  return {
    area:path.match(/\/(chat|square|contacts|research|menu|game)s?(?:\/|$)/)?.[1]??'other',kind,
    browser:/Chrome|Chromium/.test(ua)?'chromium':/Firefox/.test(ua)?'gecko':/AppleWebKit/.test(ua)?'webkit':'other',
    release:/^\d{4}\.\d{2}\.\d{2}\.\d{1,5}$/.test(version)?version:'dev',
    line:Number(loc?.[1]??0),column:Number(loc?.[2]??0),react:Number(e?.message.match(/Minified React error #(\d+)/)?.[1]??0),
  };
}
let last=0;
export function reportFault(error:unknown,source:'render'|'promise'|'script'|'chunk'){
  if(!navigator.onLine || Date.now()-last<15000 || (error instanceof Error && error.name==='AbortError'))return;
  last=Date.now();
  const fields=faultFields(error,source,location.pathname,navigator.userAgent,
    document.querySelector('meta[name="frienden-release"]')?.getAttribute('content')??'dev');
  void import('./api').then(({api})=>api.reportFault(fields)).catch(()=>{});
}
