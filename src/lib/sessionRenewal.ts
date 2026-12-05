import type { AuthSession } from "../types";

function tokenClaims(token: string): { time?: number; expire?: number; jti?: string } {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload));
  } catch {
    return {};
  }
}

export function sameSessionAccount(left: AuthSession | null, right: AuthSession) {
  return left?.user.user_id === right.user.user_id && left.user.space_id === right.user.space_id;
}

export function needsSessionRenewal(session: AuthSession) {
  // The client reads the expiration only to schedule renewal. The API still authenticates every request.
  const { time, expire } = tokenClaims(session.accessToken);
  return typeof time === "number" && typeof expire === "number" && (time + expire) * 1000 <= Date.now() + 30_000;
}

type PendingRenewal = { tokenId: string; id: string };
const pendingRenewals = new Map<string, PendingRenewal>();

export function sessionRenewalId(session: AuthSession, create = true) {
  const tokenId = tokenClaims(session.refreshToken).jti;
  if (!tokenId) return undefined;
  const key = `sermo:session-renewal:${session.user.space_id}:${session.user.user_id}`;
  let pending = pendingRenewals.get(key);
  try {
    const stored: PendingRenewal | null = JSON.parse(localStorage.getItem(key) ?? "null");
    if (stored?.tokenId === tokenId && /^[a-f0-9]{32}$/.test(stored.id)) pending = stored;
  } catch { /* Use the in-memory operation if persistent storage is unavailable. */ }
  if (pending?.tokenId === tokenId) return pending.id;
  if (!create || !globalThis.crypto?.getRandomValues) return undefined;
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
  pendingRenewals.set(key, { tokenId, id });
  try { localStorage.setItem(key, JSON.stringify({ tokenId, id })); } catch { /* Renewal remains available in this tab. */ }
  return id;
}

export async function withRequestDeadline<T>(
  timeoutMs: number,
  request: (signal: AbortSignal) => Promise<T>,
  signal?: AbortSignal,
) {
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => controller.abort(new DOMException("Request timed out", "TimeoutError")), timeoutMs);
  try {
    return await request(controller.signal);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
