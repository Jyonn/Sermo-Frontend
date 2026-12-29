export type Delivery = {
  id:string; scope:string; chatId:number; queuedAt:number; attempts:number;
  retryAt:number; paused?:boolean; sequence?:number; sendingUntil?:number;
};
export const CONFIRM_AFTER = 30 * 60_000;
export const EXPIRE_AFTER = 7 * 86400_000;

export function needsConfirmation(job:Delivery,now:number) {
  return job.paused || now - job.queuedAt >= CONFIRM_AFTER;
}

export function showDelivery(job:Delivery, now:number, online:boolean) {
  if (needsConfirmation(job,now)) return true;
  if (!online) return now-job.queuedAt >= 1500;
  return job.attempts > 0 ? now-job.queuedAt >= 8000 : now-job.queuedAt >= 30_000;
}

// Only the first outstanding message in each conversation is eligible.
export function readyDeliveries<T extends Delivery>(rows:T[],scope:string,now:number) {
  const first = new Map<number,T>();
  for (const row of rows) {
    if (row.scope !== scope) continue;
    const existing = first.get(row.chatId);
    if (!existing || (row.sequence ?? row.queuedAt) < (existing.sequence ?? existing.queuedAt)) first.set(row.chatId,row);
  }
  return [...first.values()].filter(job => !needsConfirmation(job,now) && job.retryAt <= now && (job.sendingUntil ?? 0) <= now);
}

export function backoff(job:Delivery,now:number,status?:number) {
  const attempts = job.attempts + 1;
  const transient = !status || status === 408 || status === 429 || status >= 500;
  return {attempts, paused:!transient || attempts >= 5, retryAt:now + Math.min(60_000,2000 * 2 ** (attempts - 1))};
}
