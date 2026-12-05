export interface MessageWindowItem {
  id: number | string;
}

function isServerMessage(message: MessageWindowItem) {
  return typeof message.id === "number";
}

export function latestWindowOverlaps<T extends MessageWindowItem>(cached: T[], latest: T[]) {
  const latestServerIds = new Set(
    latest.flatMap((message) => (typeof message.id === "number" ? [message.id] : [])),
  );
  return cached.some(
    (message) => typeof message.id === "number" && latestServerIds.has(message.id),
  );
}

/**
 * Reuse a cached tail only when the server's latest page overlaps it. Without
 * overlap there is no proof that the two sets are contiguous, so keeping both
 * would create an unreachable gap in the rendered timeline.
 */
export function latestWindowCandidates<T extends MessageWindowItem>(cached: T[], latest: T[]) {
  const reusableCached = latestWindowOverlaps(cached, latest)
    ? cached
    : cached.filter((message) => !isServerMessage(message));
  return [...reusableCached, ...latest];
}

export function latestWindowRepair<T extends MessageWindowItem>(current: T[], latest: T[]) {
  const currentIds = new Set(current.map(message => message.id));
  const missing = latest.filter(message => !currentIds.has(message.id));
  if (!missing.length || latestWindowOverlaps(current, latest)) return { missing, replace: false };

  const newestCurrentId = current.reduce((id, message) => typeof message.id === "number" ? Math.max(id, message.id) : id, 0);
  if (!newestCurrentId) return { missing, replace: false };
  // A disconnected window can replace the live tail only if it is entirely newer.
  return missing.every(message => typeof message.id === "number" && message.id > newestCurrentId)
    ? { missing, replace: true }
    : { missing: [], replace: false };
}

export function historyLoadCandidates<T extends MessageWindowItem>(loaded: T[], beforeRequest: T[], current: T[]) {
  const before = new Map(beforeRequest.map(message => [message.id, message]));
  const currentIds = new Set(current.map(message => message.id));
  return [
    ...loaded.filter(message => !before.has(message.id) || currentIds.has(message.id)),
    ...current.filter(message => !isServerMessage(message) || before.get(message.id) !== message),
  ];
}

export function shouldFollowLatestWindow(hasNewerMessages: boolean, isNearWindowEnd: boolean) {
  return !hasNewerMessages && isNearWindowEnd;
}
