import type {FriendActivities, LinkPreviewDTO, MusicProviderDataDTO} from '../types';
import {isPockloSong, SongError, songPresentation, type SongMetadata} from './pockloSong.ts';
import {pockloShareToken} from './pockloShare.ts';
import {letterSongId, letterTrackUrl} from './letterSoundtrack.ts';

export type FriendSong = NonNullable<FriendActivities['music']>;

export function libraryReference(music: FriendSong) {
  if (music.provider !== 'pocklo_music' || !music.song_id) return null;
  const ref: MusicProviderDataDTO = {
    provider: music.provider, song_id: music.song_id, title: music.title, artists: music.artists,
    canonical_url: music.url, schema: 'pocklo.song.v1', audio_url: '',
  };
  return isPockloSong(ref) ? ref : null;
}

// External activity identifies a page, never a transferable player session.
const identifiers = {
  netease_music: /^https:\/\/music\.163\.com\/#\/song\?id=(\d+)$/,
  qq_music: /^https:\/\/y\.qq\.com\/n\/ryqq\/songDetail\/([\w-]+)$/,
  kuwo_music: /^https:\/\/www\.kuwo\.cn\/play_detail\/(\d+)$/,
  kugou_music: /^https:\/\/www\.kugou\.com\/song\/#hash=([a-f0-9]{32})$/i,
  qishui_music: /^https:\/\/music\.douyin\.com\/qishui\/share\/track\?track_id=([\w-]+)$/,
  apple_music: /^https:\/\/music\.apple\.com\/[a-z]{2}\/song\/(\d+)$/,
};

export function friendSongInfo({provider, url, share_url, title, artists, cover_url, song_id, audio_url}: FriendSong): MusicProviderDataDTO {
  if (provider === 'frienden_music') {
    if (song_id !== letterSongId || url !== letterTrackUrl || audio_url !== letterTrackUrl) throw new SongError(503);
    return {provider, song_id, title, artists, cover_url, canonical_url: url, audio_url};
  }
  const id = provider === 'pocklo_music' ? pockloShareToken(url) : identifiers[provider]?.exec(url)?.[1];
  if (!id) throw new SongError(503);
  return {provider, song_id: id, title, artists, ...(cover_url ? {cover_url} : {}), canonical_url: url,
    ...(provider !== 'pocklo_music' && share_url?.startsWith('https://') ? {share_url} : {}), audio_url: ''};
}

export function friendSongPreview(status: FriendSong): LinkPreviewDTO | null {
  try {
    const track = libraryReference(status) ?? friendSongInfo(status);
    const provider_data = {...track, album: status.album, duration_ms: status.duration_ms};
    return {status: 'ready', url: track.share_url || track.canonical_url, provider_data};
  } catch (error) {
    if (error instanceof SongError) return null;
    throw error;
  }
}

export function sharedSong(info: MusicProviderDataDTO, song: SongMetadata): MusicProviderDataDTO {
  const reference = {...info, schema: song.schema, song_id: song.song_id, title: song.title, artists: song.artists};
  if (!isPockloSong(reference)) throw new SongError(503);
  if (!song.available) throw new SongError(410);
  return {...reference, ...songPresentation(song)};
}

const normal = (value: string) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const credits = (artists: string[]) => JSON.stringify(artists.map(normal).sort());

// Only remember files selected on this device and songs already played from
// the connected file library. Reopen shares through SongSession for fresh access.
export class ListeningLibrary {
  private tracks = new Map<string, MusicProviderDataDTO>();

  remember(track: MusicProviderDataDTO) {
    const shared = isPockloSong(track);
    if (!shared && !track.audio_url.startsWith('blob:')) return;
    const key = track.canonical_url;
    const previous = this.tracks.get(key);
    if (previous && previous.audio_url !== track.audio_url) this.remove(key);
    this.tracks.delete(key);
    this.tracks.set(key, shared ? {...track, cover_url: undefined, audio_url: '', lyrics: undefined} : track);
    if (this.tracks.size > 20) this.remove(this.tracks.keys().next().value!);
  }

  find(info: MusicProviderDataDTO) {
    const exact = this.tracks.get(info.canonical_url);
    if (exact || info.provider === 'pocklo_music' || !info.artists.length) return exact;
    const title = normal(info.title);
    const artists = credits(info.artists);
    const matches = [...this.tracks.values()].filter(track =>
      normal(track.title) === title && credits(track.artists) === artists);
    return matches.length === 1 ? matches[0] : undefined;
  }

  remove(key: string) {
    const url = this.tracks.get(key)?.audio_url;
    if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
    this.tracks.delete(key);
  }

  clear() {
    for (const key of this.tracks.keys()) this.remove(key);
  }
}
