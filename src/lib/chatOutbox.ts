import {storeAttachment, restoreAttachment} from './outboxFile';
import {allowed} from './operations';
import {api, ApiError} from './api';
import {mapChatMessageDTO} from './chatMessageMapper';
import {emitChatSync} from './chatSync';
import {isGestureAccessSuppressed} from './gestureLock';
import {uploadMessageMedia, validateMessageMediaFile} from './messageUpload';
import {backoff, EXPIRE_AFTER, readyDeliveries, type Delivery} from './outboxPolicy';
import type {ChatMessageDTO, MessageExcerpt, MessageMediaKind} from '../types';

export type Outgoing = {
  scope:string; chatId:number; id:string; type:number; content:string;
  replyId?:number; mentions?:number[]; excerpt?:MessageExcerpt;
  media?:MessageMediaKind; duration?:number; resource?:number; filename?:string;
};
export type OutboxItem = Outgoing & Delivery & { missingFile?: boolean; rejection?: string };
export const OUTBOX_EVENT = 'frienden:outbox';
const changes = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(OUTBOX_EVENT) : null;
function changed(id?:string) {
  window.dispatchEvent(new CustomEvent(OUTBOX_EVENT,{detail:id}));
}
if (changes) changes.onmessage = event => changed(event.data);
function notify(id?:string) {
  changed(id);
  changes?.postMessage(id ?? null);
}

let opening:Promise<IDBDatabase>|undefined;
function open() {
  if (!opening) opening = new Promise<IDBDatabase>((resolve,reject) => {
    const request = indexedDB.open('frienden-chat-outbox',1);
    request.onupgradeneeded = () => {
      const jobs = request.result.createObjectStore('jobs',{keyPath:'sequence',autoIncrement:true});
      jobs.createIndex('scope','scope');
      jobs.createIndex('id','id',{unique:true});
      request.result.createObjectStore('files');
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {db.close(); opening=undefined;};
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => {opening=undefined;throw error;});
  return opening;
}

function result<T>(request:IDBRequest<T>) {
  return new Promise<T>((resolve,reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function write(action:(jobs:IDBObjectStore,files:IDBObjectStore)=>void) {
  const db = await open();
  return new Promise<void>((resolve,reject) => {
    const tx = db.transaction(['jobs','files'],'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    try {action(tx.objectStore('jobs'),tx.objectStore('files'));}
    catch (error) {tx.abort();reject(error);}
  });
}
export async function listOutbox(scope:string):Promise<OutboxItem[]> {
  const db = await open();
  return result(db.transaction('jobs').objectStore('jobs').index('scope').getAll(scope));
}
async function find(id:string):Promise<OutboxItem|undefined> {
  const db = await open();
  return result(db.transaction('jobs').objectStore('jobs').index('id').get(id));
}
async function update(job:OutboxItem, fields:Partial<OutboxItem>|null, unlessSending=false) {
  let accepted = false;
  await write((jobs,files) => {
    const request = jobs.get(job.sequence!);
    request.onsuccess = () => {
      if (request.result?.id !== job.id) return;
      if (unlessSending && request.result.sendingUntil > Date.now()) return;
      accepted = true;
      if (fields) jobs.put({...request.result,...fields});
      else jobs.delete(job.sequence!);
      if (!fields || fields.resource) files.delete(job.id);
    };
  });
  return accepted;
}

// The blob and its envelope commit atomically. No bearer tokens, anonymous
// identities, flash images or live transcript receipts belong in this store.
// Preserve selection order while image bytes are being read.
const enqueueing = new Map<string, Promise<boolean>>();
export function queueDelivery(data:Outgoing,file?:File) {
  const key = data.scope + ':' + data.chatId;
  const previous = enqueueing.get(key);
  const queued = (previous ?? Promise.resolve()).catch(()=>undefined).then(()=>enqueue(data,file))
    .finally(()=>{ if (enqueueing.get(key) === queued) enqueueing.delete(key); });
  enqueueing.set(key,queued);
  return queued;
}
async function enqueue(data:Outgoing,file?:File) {
  if(!allowed(data.scope,'outbox') && !await listOutbox(data.scope).then(rows=>rows.some(row=>row.chatId===data.chatId)).catch(()=>false))return false;
  if (file && data.media) validateMessageMediaFile(file,data.media);
  const job:OutboxItem = {...data,filename:file?.name ?? data.filename,queuedAt:Date.now(),attempts:0,retryAt:0};
  try {
    const attachment = file && await storeAttachment(file, data.media === 'image');
    await write((jobs,files) => {
      jobs.add(job);
      if (attachment) files.add(attachment,job.id);
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'ConstraintError') {
      const existing = await find(data.id);
      if (existing?.scope === data.scope && existing.chatId === data.chatId) return true;
    }
    // Private browsing/storage quota: let the existing foreground sender handle it.
    return false;
  }
  notify();
  return true;
}

export async function removeDelivery(scope:string,id:string) {
  const job = await find(id);
  if (!job || job.scope !== scope) return true;
  if (!await update(job,null,true)) return false;
  notify(id);
  return true;
}
export async function retryDelivery(job:OutboxItem) {
  await update(job,{queuedAt:Date.now(),paused:false,rejection:undefined,retryAt:0,attempts:0},true);
  notify();
}

async function send(job:OutboxItem,active:()=>boolean):Promise<ChatMessageDTO|undefined> {
  if (job.media && !job.resource) {
    const db = await open();
    const file = restoreAttachment(await result(db.transaction('files').objectStore('files').get(job.id)),job.filename);
    if (!active()) return;
    if (!file) {
      await update(job,{paused:true,missingFile:true});
      notify();
      return;
    }
    const upload = await uploadMessageMedia(file,job.media,progress=>{
      window.dispatchEvent(new CustomEvent('frienden:upload-progress',{detail:{scope:job.scope,id:job.id,progress:Math.min(.9,progress*.9)}}));
    },job.duration,job.scope,job.id);
    job.resource = upload.resource.resource_id;
    if (!await update(job,{resource:job.resource})) return;
  }
  if (!active() || !await update(job,{sendingUntil:Date.now()+60_000},true)) return;
  if (!active()) {
    await update(job,{sendingUntil:0});
    return;
  }
  return api.sendMessage(job.chatId,job.type,job.content,job.replyId,job.id,job.mentions,
    job.resource,undefined,job.scope,false,undefined,job.excerpt);
}

export function runOutbox(scope:string, userId:number) {
  let stopped = false, timer = 0, busy = false, dirty = false;
  const active = () => !stopped && navigator.onLine && !isGestureAccessSuppressed(scope);
  const inFlight = new Set<number>();
  const drain = async () => {
    if (!active()) return;
    const rows = await listOutbox(scope);
    for (const row of rows) {
      if (Date.now()-row.queuedAt >= EXPIRE_AFTER) await removeDelivery(scope,row.id);
    }
    const ready = readyDeliveries(rows,scope,Date.now());
    for (const row of ready) {
      if (!active() || inFlight.size >= 3) break;
      if (inFlight.has(row.chatId)) continue;
      inFlight.add(row.chatId);
      const deliver = async () => {
        const job = await find(row.id);
        if (!active() || !job || !readyDeliveries([job],scope,Date.now()).length) return;
        let sent = false;
        try {
          const created = await send(job,active);
          if (!created) return;
          sent = true;
          await update(job,null);
          const message = mapChatMessageDTO(created,userId);
          emitChatSync({scope,afterMessageId:0,items:[{chatId:job.chatId,message}],removed:[],chatStates:[]});
          notify();
        } catch (error) {
          await update(job,{sendingUntil:0,rejection:error instanceof ApiError ? error.message.slice(0,120) : undefined,...(active()?backoff(job,Date.now(),error instanceof ApiError ? error.status : undefined):{})});
          notify();
        } finally {
          if (job.media) window.dispatchEvent(new CustomEvent('frienden:upload-progress',{detail:{scope,id:job.id,progress:sent?1:null}}));
        }
      };
      // Never hold an account-wide lock during a slow file transfer.
      const transfer = navigator.locks
        ? navigator.locks.request('frienden:delivery:'+scope+':'+row.chatId, {ifAvailable:true}, lock=>lock ? deliver() : undefined)
        : deliver();
      void transfer.catch(()=>undefined).finally(()=>{inFlight.delete(row.chatId);});
    }
    return rows.length;
  };
  const wake = () => {
    if (stopped) return;
    if (busy) {dirty=true;return;}
    window.clearTimeout(timer);
    timer = window.setTimeout(async () => {
      busy=true;
      dirty=false;
      let pending:number|undefined;
      try {
        pending = await drain();
      } catch { pending=1; }
      finally {
        busy=false;
        if (!stopped && (dirty || pending || !active())) timer=window.setTimeout(wake,dirty ? 0 : 2000);
      }
    },40);
  };
  window.addEventListener(OUTBOX_EVENT,wake);
  window.addEventListener('online',wake);
  wake();
  return () => {
    stopped=true;
    clearTimeout(timer);
    window.removeEventListener(OUTBOX_EVENT,wake);
    window.removeEventListener('online',wake);
  };
}
