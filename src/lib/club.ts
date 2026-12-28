export type Club = {current:{key:string;title:string;title_en:string}|null};

export function nextGame(keys:string[], selected:string, step:number){
  const index=Math.max(0,keys.indexOf(selected));
  return keys[(index+step+keys.length)%keys.length] ?? '';
}
