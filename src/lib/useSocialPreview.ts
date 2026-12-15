import {useCallback, useEffect, useRef, useState, useSyncExternalStore} from 'react';
import type {LinkPreviewDTO} from '../types';
import {api} from './api';
import {newestSocialPreview} from './socialSharePresentation';

const snapshots = new Map<string, LinkPreviewDTO>();
const listeners = new Map<string, Set<() => void>>();
const reads = new Map<string, Promise<LinkPreviewDTO>>();
const resolving = new Set<string>();

function publish(key: string, value: LinkPreviewDTO) {
  const latest = newestSocialPreview(snapshots.get(key) ?? null, value);
  if (!latest || latest === snapshots.get(key)) return;
  snapshots.delete(key);
  snapshots.set(key, latest);
  if (snapshots.size > 192) {
    for (const old of snapshots.keys()) {
      if (!listeners.has(old)) { snapshots.delete(old); break; }
    }
  }
  listeners.get(key)?.forEach(notify => notify());
}
function read(key: string, url: string, scope: string, id?: number) {
  const pending = reads.get(key);
  if (pending) return pending;
  const request = (id ? api.refreshExternalMedia(id, false, false, scope) : api.resolveExternalMedia(url, scope))
    .finally(() => reads.delete(key));
  reads.set(key, request);
  return request;
}

/** Share a single server job across visible copies of a card, scoped to the viewer. */
export function useSocialPreview(preview: LinkPreviewDTO | null, url: string, scope: string, visible: boolean, sending: boolean) {
  const key = `${scope}|${preview?.preview_id || url}`;
  const subscribe = useCallback((notify: () => void) => {
    const group = listeners.get(key) ?? new Set();
    listeners.set(key, group);
    group.add(notify);
    return () => {group.delete(notify); if (!group.size) listeners.delete(key);};
  }, [key]);
  const snapshot = useSyncExternalStore(subscribe, () => snapshots.get(key));
  useEffect(() => {
    if (scope && preview?.parse_revision && Number(preview.parse_revision) > Number(snapshots.get(key)?.parse_revision || 0)) {
      publish(key, preview);
    }
  }, [key, preview, scope]);
  const current = newestSocialPreview(preview, snapshot);
  const id = current?.preview_id;
  const waiting = current?.parsing || current?.status === 'pending' ||
    current?.parse_state === 'parsing' || current?.parse_state === 'refreshing';
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<LinkPreviewDTO['parse_error']>();
  const [clock, setClock] = useState(Date.now);
  const lock = useRef(false);
  const expiry = current?.media_expires_at;
  const needsRead = !current || !current.parse_revision || current.requires_parse;
  useEffect(() => {
    if (!visible || !expiry) return;
    const left = expiry * 1000 - Date.now();
    if (left <= 0) {if (clock < expiry * 1000) setClock(Date.now()); return;}
    const timer = setTimeout(() => setClock(Date.now()), Math.min(left + 10, 2_000_000_000));
    return () => clearTimeout(timer);
  }, [expiry, visible, clock]);

  useEffect(() => {
    if (!scope || !visible || sending || busy || (!waiting && !needsRead)) return;
    let cancelled = false, attempt = 0;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const next = await read(key, url, scope, id);
        if (cancelled) return;
        publish(key, next);
        if (!next.parsing && next.status !== 'pending') return;
      } catch {
        if (cancelled || !waiting) return;
      }
      timer = setTimeout(poll, Math.min(1500 + 400 * attempt++, 5000));
    };
    timer = setTimeout(poll, waiting ? 900 : 100);
    return () => {cancelled = true; clearTimeout(timer);};
  }, [visible, scope, sending, busy, waiting, needsRead, key, url, id]);

  const resolve = async () => {
    if (lock.current || resolving.has(key) || waiting || sending) return;
    lock.current = true;
    resolving.add(key);
    setBusy(true);
    setNotice(undefined);
    try {
      const ref = current?.preview_id && current.parse_revision ? current : await read(key, url, scope, id);
      if (!ref.preview_id) throw Error('unavailable');
      if (ref.parsing || (ref.parse_state === 'ready' && ref.parse_revision !== current?.parse_revision)) {
        publish(key, ref);
        return;
      }
      const next = await api.refreshExternalMedia(ref.preview_id, true, true, scope,
        {background: true, parse_revision: ref.parse_revision});
      if (next.parse_error && next.parse_error !== 'unavailable') setNotice(next.parse_error);
      else publish(key, next);
    } catch {
      setNotice('provider_unavailable');
    } finally {
      resolving.delete(key);
      lock.current = false;
      setBusy(false);
    }
  };
  return {current, busy: busy || sending, notice, resolve, now: Math.max(clock, Date.now())};
}
