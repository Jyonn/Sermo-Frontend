import type {LandlordMember} from './landlord';
export type Reservation = {action:'create';key:string;capacity:number;at:number}|{action:'cancel'|'leave'|'join';id:number};
export type Fixture = {id:number;key:string;at:number;host:LandlordMember;owner:boolean;capacity:number;players:LandlordMember[];waiting:number;position:number|null};
export type Club = {current:{key:string;title:string;title_en:string}|null;fixtures:Fixture[]};
type RecordLine = {games:number;wins:number;points:number|null};
export type Stats = {mine:RecordLine;weekly:Array<RecordLine & {member:LandlordMember}>;recent:Array<{at:number;points:number;won:boolean}>};
export function reservationState(row:Fixture){
  if(row.owner)return 'cancel';
  if(row.position!==null)return row.position<row.capacity?'leave':'unqueue';
  return row.players.length<row.capacity?'join':'queue';
}
export function localTime(ms:number){
  const date=new Date(ms);
  return new Date(ms-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
