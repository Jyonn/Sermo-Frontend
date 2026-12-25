import {useEffect, useRef, useState} from 'react';
import type {FriendActivities, MusicProviderDataDTO} from '../types';
import {api} from './api';
import {useInterfacePreferences} from './interfacePreferences';
import {usePageActive} from './pageActivity';

type Listener = (value: FriendActivities) => void;
type Watch = {listeners: Set<Listener>; value: FriendActivities; stop: () => void};
const watches = new Map<string, Watch>();
const empty: FriendActivities = {};

// The two responsive headers and a profile opened on top share one live request.
// Dispose on last unsubscribe. Activity details never go in the profile/tab cache.
function watch(key: string, scope: string, user: number): Watch {
  const listeners = new Set<Listener>();
  const controller = new AbortController();
  let timer: number;
  const entry: Watch = {listeners, value: empty, stop() {
    controller.abort();
    window.clearTimeout(timer);
    watches.delete(key);
  }};
  watches.set(key, entry);
  const refresh = async () => {
    const next = await api.friendActivities(user, scope, controller.signal).catch(() => empty);
    if (controller.signal.aborted) return;
    if (JSON.stringify(next) !== JSON.stringify(entry.value)) {
      entry.value = next ?? empty;
      listeners.forEach(listener => listener(entry.value));
    }
    timer = window.setTimeout(refresh, 15_000);
  };
  void refresh();
  return entry;
}

export function useFriendActivities(user?: number) {
  const {scope} = useInterfacePreferences();
  const active = usePageActive();
  const key = active && scope && user ? `${scope}:${user}` : null;
  const [snapshot, setSnapshot] = useState<{key: string; value: FriendActivities}>();
  useEffect(() => {
    if (!key || !scope || !user) {
      setSnapshot(undefined);
      return;
    }
    const entry = watches.get(key) ?? watch(key, scope, user);
    const receive = (value: FriendActivities) => setSnapshot({key, value});
    receive(entry.value);
    entry.listeners.add(receive);
    return () => {
      entry.listeners.delete(receive);
      if (!entry.listeners.size) entry.stop();
    };
  }, [key, user, scope]);
  return snapshot?.key === key ? snapshot.value : empty;
}

export function useListeningPresence(music: MusicProviderDataDTO | null) {
  const {scope, loaded, preferences} = useInterfacePreferences();
  const visible = loaded && preferences.show_music_status !== false && preferences.presence_mode !== 'invisible';
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (!scope || !music || !visible || !globalThis.crypto?.randomUUID) return;
    const playbackId = crypto.randomUUID();
    const {provider, song_id, title, artists, canonical_url} = music;
    const cover = provider !== 'pocklo_music' && music.cover_url?.startsWith('https://')
      ? music.cover_url.split(/[?#]/, 1)[0] : undefined;
    const track = {provider, song_id, title, artists, canonical_url, ...(cover ? {cover_url: cover} : {}),
      ...(music.share_url?.startsWith('https://') && music.share_url.length <= 2048 ? {share_url: music.share_url} : {})};
    const report = (playing: boolean) => {
      queue.current = queue.current.then(async () => {
        await api.setListening(scope, playbackId, playing ? track : null);
      }).catch(() => undefined);
    };
    report(true);
    const timer = window.setInterval(() => report(true), 20_000);
    return () => {
      window.clearInterval(timer);
      report(false);
    };
  }, [scope, visible, music]);
}
