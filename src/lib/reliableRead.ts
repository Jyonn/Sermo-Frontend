const retryable=new Set(['/chats/','/messages/','/messages/sync-v2','/messages/sync-v2/baseline',
  '/users/me/state-events','/users/me/state-events/baseline','/users/me','/square/statements','/friends/']);
export async function readWithRetry(path:string,method:string,send:()=>Promise<Response>,signal?:AbortSignal,delay=320){
  if(method!=='GET'||!retryable.has(path))return send();
  try{
    const first=await send();
    if(![502,503,504].includes(first.status)||first.headers.has('Retry-After'))return first;
    void first.body?.cancel().catch(()=>{});
  }catch(error){
    if(!(error instanceof TypeError)||signal?.aborted||globalThis.navigator?.onLine===false)throw error;
  }
  await new Promise(resolve=>setTimeout(resolve,delay));
  if(signal?.aborted)throw signal.reason;
  return send();
}
